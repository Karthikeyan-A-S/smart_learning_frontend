import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";
import ngspice from "@o.z/ngspice-wasm";
import { runDeck } from "../src/engine.js";

const vite = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
after(() => vite.close());

const {
  amplifier,
  example,
  isMeter,
  kinds,
  makePart,
  names,
  pins,
  point,
  prefix,
  prepare,
  units,
  validate,
} = await vite.ssrLoadModule("/src/circuit.ts");
const { partGeometry, needsLayout, tidyCircuit } =
  await vite.ssrLoadModule("/src/layout.ts");

function seriesCircuit() {
  return validate({
    version: 1,
    name: "Series meter test",
    parts: [
      { ...makePart("V", 1, 100, 150), value: 10 },
      makePart("AM", 1, 200, 80),
      { ...makePart("R", 1, 320, 80), value: 1000 },
      { ...makePart("R", 2, 460, 150), value: 3000, rotation: 90 },
      makePart("VM", 1, 320, 160),
      makePart("VM", 2, 200, 160),
      makePart("G", 1, 280, 240),
    ],
    wires: [
      ["V1.a", "AM1.a"],
      ["AM1.b", "R1.a"],
      ["R1.b", "R2.a"],
      ["R2.b", "G1.a"],
      ["V1.b", "G1.a"],
      ["VM1.a", "R1.a"],
      ["VM1.b", "R1.b"],
      ["VM2.a", "AM1.a"],
      ["VM2.b", "AM1.b"],
    ],
    currents: ["VM1"],
    probe: "",
    duration: 0.005,
  });
}

function parallelCircuit() {
  return validate({
    version: 1,
    name: "Parallel meter test",
    parts: [
      { ...makePart("V", 1, 100, 150), value: 12 },
      makePart("AM", 1, 320, 100),
      makePart("AM", 2, 460, 100),
      makePart("AM", 3, 200, 80),
      { ...makePart("R", 1, 320, 190), value: 1000, rotation: 90 },
      { ...makePart("R", 2, 460, 190), value: 2000, rotation: 90 },
      makePart("VM", 1, 560, 150),
      makePart("G", 1, 320, 260),
    ],
    wires: [
      ["V1.a", "AM3.a"],
      ["AM3.b", "AM1.a"],
      ["AM3.b", "AM2.a"],
      ["AM1.b", "R1.a"],
      ["AM2.b", "R2.a"],
      ["R1.b", "G1.a"],
      ["R2.b", "G1.a"],
      ["V1.b", "G1.a"],
      ["VM1.a", "AM3.b"],
      ["VM1.b", "G1.a"],
    ],
    currents: ["VM1"],
    probe: "",
    duration: 0.005,
  });
}

function dividerCircuit({ swapVm = false, swapAm = false } = {}) {
  return validate({
    version: 1,
    name: "Voltage divider meter test",
    parts: [
      { ...makePart("V", 1, 100, 150), value: 9 },
      makePart("AM", 1, 200, 80),
      { ...makePart("R", 1, 320, 80), value: 2000 },
      { ...makePart("R", 2, 440, 160), value: 1000, rotation: 90 },
      makePart("VM", 1, 540, 160),
      makePart("VM", 2, 200, 160),
      makePart("G", 1, 280, 250),
    ],
    wires: [
      ["V1.a", swapAm ? "AM1.b" : "AM1.a"],
      [swapAm ? "AM1.a" : "AM1.b", "R1.a"],
      ["R1.b", "R2.a"],
      ["R2.b", "G1.a"],
      ["V1.b", "G1.a"],
      ["VM1.a", swapVm ? "R2.b" : "R2.a"],
      ["VM1.b", swapVm ? "R2.a" : "R2.b"],
      ["VM2.a", "AM1.a"],
      ["VM2.b", "AM1.b"],
    ],
    currents: ["VM1"],
    probe: "",
    duration: 0.005,
  });
}

test("series circuit: AM1 reads 2.5 mA with <1 µV drop; VM1 reads 2.5 V with <1 nA draw", async () => {
  const c = seriesCircuit();
  const rows = await runDeck(ngspice, prepare(c).deck);
  const last = rows.at(-1);
  // [time, inputv, outputv, I(VM1), vm_vm1, vm_vm2, i(vamam1)]
  assert.equal(last.length, 7);
  assert.ok(Math.abs(last[3]) < 1e-9, `Expected VM1 current < 1e-9 A, got ${last[3]}`);
  assert.ok(Math.abs(last[4] - 2.5) < 1e-4, `Expected VM1 ~2.5 V, got ${last[4]}`);
  assert.ok(Math.abs(last[5]) < 1e-6, `Expected AM1 drop < 1e-6 V, got ${last[5]}`);
  assert.ok(Math.abs(last[6] - 0.0025) < 1e-6, `Expected AM1 ~2.5 mA, got ${last[6]}`);
  assert.ok(Math.abs(last[2] - last[4]) < 1e-12, "outputv defaults to first VM when probe is unset");
});

test("parallel circuit: branch AM1=12 mA, AM2=6 mA, total AM3=18 mA, VM1=12 V with <1 nA draw", async () => {
  const c = parallelCircuit();
  const rows = await runDeck(ngspice, prepare(c).deck);
  const last = rows.at(-1);
  // [time, inputv, outputv, I(VM1), vm_vm1, i(vamam1), i(vamam2), i(vamam3)]
  assert.equal(last.length, 8);
  assert.ok(Math.abs(last[3]) < 1e-9, `Expected VM1 current < 1e-9 A, got ${last[3]}`);
  assert.ok(Math.abs(last[4] - 12) < 1e-4, `Expected VM1 ~12 V, got ${last[4]}`);
  assert.ok(Math.abs(last[5] - 0.012) < 1e-5, `Expected AM1 ~12 mA, got ${last[5]}`);
  assert.ok(Math.abs(last[6] - 0.006) < 1e-5, `Expected AM2 ~6 mA, got ${last[6]}`);
  assert.ok(Math.abs(last[7] - 0.018) < 1e-5, `Expected AM3 ~18 mA, got ${last[7]}`);
  assert.ok(Math.abs(last[5] + last[6] - last[7]) < 1e-8);
});

test("voltage divider: VM1 reads 3.0 V (<1 nA draw), AM1 reads 3.0 mA (<1 µV drop)", async () => {
  const c = dividerCircuit();
  const rows = await runDeck(ngspice, prepare(c).deck);
  const last = rows.at(-1);
  // [time, inputv, outputv, I(VM1), vm_vm1, vm_vm2, i(vamam1)]
  assert.ok(Math.abs(last[3]) < 1e-9);
  assert.ok(Math.abs(last[4] - 3.0) < 1e-4);
  assert.ok(Math.abs(last[5]) < 1e-6);
  assert.ok(Math.abs(last[6] - 0.003) < 1e-6);
});

test("polarity reversal: swapping a/b negates VM and AM readings", async () => {
  const vmReversed = dividerCircuit({ swapVm: true });
  const vmRows = await runDeck(ngspice, prepare(vmReversed).deck);
  assert.ok(Math.abs(vmRows.at(-1)[4] + 3.0) < 1e-4);

  const amReversed = dividerCircuit({ swapAm: true });
  const amRows = await runDeck(ngspice, prepare(amReversed).deck);
  assert.ok(Math.abs(amRows.at(-1)[6] + 0.003) < 1e-6);
});

test("AC sweep and BJT OP/DC analyses succeed with VM and AM present", async () => {
  // AC sweep with probe and without probe (using VM)
  const rcWithMeters = example();
  rcWithMeters.parts.push(makePart("VM", 1, 560, 150), makePart("AM", 1, 250, 80));
  rcWithMeters.wires.splice(0, 1, ["V1.a", "AM1.a"], ["AM1.b", "R1.a"]);
  rcWithMeters.wires.push(["VM1.a", "C1.a"], ["VM1.b", "G1.a"]);

  const acWithProbe = await runDeck(ngspice, prepare(rcWithMeters, true).deck);
  assert.ok(acWithProbe.length > 50);
  assert.equal(acWithProbe[0].length, 3);

  const acNoProbe = { ...rcWithMeters, probe: "" };
  const acFromVm = await runDeck(ngspice, prepare(acNoProbe, true).deck);
  assert.equal(acFromVm.length, acWithProbe.length);
  assert.ok(Math.abs(acFromVm[0][1] - acWithProbe[0][1]) < 1e-9);

  // AC sweep with only AM and no probe or VM must still prompt for probe
  const amOnly = example();
  amOnly.probe = "";
  amOnly.parts.push(makePart("AM", 1, 250, 80));
  amOnly.wires.splice(0, 1, ["V1.a", "AM1.a"], ["AM1.b", "R1.a"]);
  assert.throws(
    () => prepare(amOnly, true),
    /Use the probe tool to select an output terminal\./,
  );
  // Transient with only AM and no probe succeeds using 0*time
  const amOnlyTranDeck = prepare(amOnly, false).deck;
  assert.match(amOnlyTranDeck, /^let outputv = 0\*time$/m);
  const amOnlyTranRows = await runDeck(ngspice, amOnlyTranDeck);
  assert.ok(amOnlyTranRows.length > 100);
  assert.equal(amOnlyTranRows.at(-1)[2], 0);

  // BJT OP & DC analyses with VM and AM present
  const npn = amplifier("NPN");
  npn.parts.push(makePart("VM", 1, 490, 90), makePart("AM", 1, 470, 65));
  npn.wires.splice(2, 1, ["V2.a", "AM1.a"], ["AM1.b", "R2.b"]);
  npn.wires.push(["VM1.a", "R2.b"], ["VM1.b", "R2.a"]);

  const opDeck = prepare(npn, false, "op").deck;
  assert.ok(!/vm_vm1/i.test(opDeck));
  const [op] = await runDeck(ngspice, opDeck);
  assert.equal(op.length, 6);
  assert.ok(Math.abs(op[3] - 0.000752) < 1e-5);

  const dcDeck = prepare(npn, false, "dc").deck;
  const dcRows = await runDeck(ngspice, dcDeck);
  assert.equal(dcRows.length, 201);
  assert.equal(dcRows[0].length, 6);
});

test("VM/AM coexist with c.currents probes and preserve zero-change deck without meters", async () => {
  // Zero-change invariant when no meters exist
  const baseDeck = prepare(example()).deck;
  assert.ok(!/Rvm|Vam|Ram|vm_|i\(vam/i.test(baseDeck));

  // Coexistence with R1, V1, AM1, VM1 in c.currents
  const c = validate({
    version: 1,
    name: "Coexistence test",
    parts: [
      { ...makePart("V", 1, 100, 150), value: 10 },
      makePart("AM", 1, 200, 80),
      { ...makePart("R", 1, 320, 80), value: 2000 },
      makePart("VM", 1, 320, 160),
      makePart("G", 1, 260, 240),
    ],
    wires: [
      ["V1.a", "AM1.a"],
      ["AM1.b", "R1.a"],
      ["R1.b", "G1.a"],
      ["V1.b", "G1.a"],
      ["VM1.a", "R1.a"],
      ["VM1.b", "R1.b"],
    ],
    currents: ["R1", "V1", "AM1", "VM1"],
    probe: "R1.a",
    duration: 0.005,
  });

  const { deck } = prepare(c);
  assert.match(deck, /@rvmvm1\[i\]/);
  assert.ok(!/i\(rvmvm1\)/.test(deck));
  assert.match(
    deck,
    /^wrdata \/trace\.dat inputv outputv @r1\[i\] i\(v1\) i\(vamam1\) @rvmvm1\[i\] vm_vm1 i\(vamam1\)$/m,
  );

  const rows = await runDeck(ngspice, deck);
  const last = rows.at(-1);
  // [time, inputv, outputv, I(R1), I(V1), I(AM1), I(VM1), vm_vm1, i(vamam1)]
  assert.equal(last.length, 9);
  assert.ok(Math.abs(last[3] - 0.005) < 1e-6); // I(R1)
  assert.ok(Math.abs(last[5] - last[8]) < 1e-12); // I(AM1) probe == AM1 meter
  assert.ok(Math.abs(last[5] - 0.005) < 1e-6);
  assert.ok(Math.abs(last[6]) < 1e-9); // I(VM1)
  assert.ok(Math.abs(last[7] - 10) < 1e-4); // vm_vm1
});

test("meter metadata, rotation, layout, JSON round-trip, deletion cleanup, and error handling", () => {
  assert.ok(kinds.includes("VM") && kinds.includes("AM"));
  assert.equal(isMeter("VM"), true);
  assert.equal(isMeter("AM"), true);
  assert.equal(isMeter("V"), false);
  assert.equal(prefix("VM"), "VM");
  assert.equal(prefix("AM"), "AM");
  assert.equal(names.VM, "Voltmeter");
  assert.equal(names.AM, "Ammeter");
  assert.equal(units.VM, "V");
  assert.equal(units.AM, "A");

  const vm = makePart("VM", 1, 200, 150);
  const am = makePart("AM", 1, 300, 150);
  assert.deepEqual(pins(vm), ["a", "b"]);
  assert.deepEqual(pins(am), ["a", "b"]);
  assert.deepEqual(point(vm, "a"), { x: 200, y: 114 });
  assert.deepEqual(point(vm, "b"), { x: 200, y: 186 });

  const expectedPoints = {
    0: { a: { x: 200, y: 114 }, b: { x: 200, y: 186 } },
    90: { a: { x: 236, y: 150 }, b: { x: 164, y: 150 } },
    180: { a: { x: 200, y: 186 }, b: { x: 200, y: 114 } },
    270: { a: { x: 164, y: 150 }, b: { x: 236, y: 150 } },
  };
  for (const rot of [0, 90, 180, 270]) {
    const rotated = { ...vm, rotation: rot };
    assert.deepEqual(point(rotated, "a"), expectedPoints[rot].a);
    assert.deepEqual(point(rotated, "b"), expectedPoints[rot].b);
    assert.deepEqual(
      partGeometry(rotated),
      partGeometry({ ...makePart("V", 1, 200, 150), rotation: rot }),
    );
  }

  // JSON round-trip & layout tidying
  const c = seriesCircuit();
  const roundTripped = validate(JSON.parse(JSON.stringify(c)));
  assert.deepEqual(roundTripped, c);
  const laid = tidyCircuit(c);
  assert.equal(needsLayout(laid), "none");

  // Deletion cleanup mirrors UI remove()
  const targetId = "VM1";
  const prefixDot = targetId + ".";
  const afterDelete = validate({
    ...c,
    parts: c.parts.filter((p) => p.id !== targetId),
    currents: (c.currents ?? []).filter((id) => id !== targetId),
    wires: c.wires.filter(
      ([a, b]) => !a.startsWith(prefixDot) && !b.startsWith(prefixDot),
    ),
    probe: c.probe.startsWith(prefixDot) ? "" : c.probe,
  });
  assert.ok(!afterDelete.parts.some((p) => p.id === "VM1"));
  assert.ok(!afterDelete.currents.includes("VM1"));
  assert.ok(!afterDelete.wires.some(([a, b]) => a.startsWith("VM1.") || b.startsWith("VM1.")));

  // Open terminal error
  const openVm = example();
  openVm.parts.push(makePart("VM", 1, 560, 150));
  openVm.wires.push(["VM1.a", "C1.a"]);
  assert.throws(() => prepare(openVm), /Connect the open terminal on VM1\./);

  const openAm = example();
  openAm.parts.push(makePart("AM", 1, 560, 150));
  assert.throws(() => prepare(openAm), /Connect the open terminal on AM1\./);

  // Same-net short error
  const shortVm = example();
  shortVm.parts.push(makePart("VM", 1, 560, 150));
  shortVm.wires.push(["VM1.a", "C1.a"], ["VM1.b", "C1.a"]);
  assert.throws(() => prepare(shortVm), /VM1 is shorted across the same net\./);

  const shortAm = example();
  shortAm.parts.push(makePart("AM", 1, 560, 150));
  shortAm.wires.push(["AM1.a", "G1.a"], ["AM1.b", "G1.a"]);
  assert.throws(() => prepare(shortAm), /AM1 is shorted across the same net\./);

  // No-probe without meters still throws
  const noProbe = example();
  noProbe.probe = "";
  assert.throws(
    () => prepare(noProbe),
    /Use the probe tool to select an output terminal\./,
  );
});
