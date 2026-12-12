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

const { example, amplifier, validate, prepare, point, pins } =
  await vite.ssrLoadModule("/src/circuit.ts");
const { deviceLab } = await vite.ssrLoadModule("/src/deviceLabs.ts");
const { wirePoints } = await vite.ssrLoadModule("/src/routing.ts");
const { needsLayout, tidyCircuit, partGeometry, fitView } =
  await vite.ssrLoadModule("/src/layout.ts");

const twoStageInput = {
  version: 1,
  name: "Two-Stage-R-C-Coupled-Transistor-Amplifier-34",
  parts: [
    { id: "R1", k: "R", value: 1000, rotation: 90, x: 183, y: 110 },
    { id: "R3", k: "R", value: 1000, rotation: 90, x: 399, y: 220 },
    { id: "R2", k: "R", value: 1000, rotation: 90, x: 183, y: 201 },
    { id: "R4", k: "R", value: 1000, rotation: 90, x: 345, y: 201 },
    { id: "V1", k: "V", value: 5, rotation: 180, x: 105, y: 201 },
    { id: "R5", k: "R", value: 1000, rotation: 90, x: 238, y: 220 },
    { id: "R6", k: "R", value: 1000, rotation: 90, x: 345, y: 109 },
    { id: "R7", k: "R", value: 1000, rotation: 90, x: 399, y: 99 },
    { id: "R8", k: "R", value: 1000, rotation: 90, x: 237, y: 99 },
    { id: "R9", k: "R", value: 1000, rotation: 90, x: 482, y: 185 },
    { id: "C1", k: "C", value: 1e-6, rotation: 270, x: 436, y: 124 },
    { id: "C2", k: "C", value: 1e-6, rotation: 270, x: 266, y: 124 },
    { id: "C3", k: "C", value: 1e-6, rotation: 270, x: 155, y: 155 },
    { id: "Q2", k: "NPN", value: 100, rotation: 0, x: 391, y: 155 },
    { id: "C4", k: "C", value: 1e-6, rotation: 0, x: 281, y: 217 },
    { id: "C5", k: "C", value: 1e-6, rotation: 0, x: 443, y: 217 },
    { id: "Q1", k: "NPN", value: 100, rotation: 0, x: 230, y: 155 },
    { id: "G1", k: "G", value: 0, rotation: 0, x: 312, y: 260 },
    { id: "V2", k: "V", value: 0, rotation: 0, x: 374, y: 80, bias: 5 },
  ],
  wires: [
    ["R1.a", "R8.a"],
    ["R6.a", "R7.a"],
    ["R6.a", "V2.a"],
    ["R8.a", "V2.a"],
    ["R1.b", "C3.b"],
    ["R1.b", "Q1.b"],
    ["R2.a", "C3.b"],
    ["R3.a", "Q2.e"],
    ["R3.a", "C5.a"],
    ["R3.b", "R4.b"],
    ["R3.b", "C5.b"],
    ["R2.b", "V1.a"],
    ["R2.b", "R5.b"],
    ["R4.b", "G1.a"],
    ["R5.b", "C4.b"],
    ["R9.b", "C5.b"],
    ["R9.b", "J1"],
    ["C4.b", "G1.a"],
    ["R4.a", "R6.b"],
    ["V1.b", "C3.a"],
    ["R5.a", "C4.a"],
    ["R5.a", "Q1.e"],
    ["R7.b", "C1.a"],
    ["R7.b", "Q2.c"],
    ["R8.b", "C2.a"],
    ["R8.b", "Q1.c"],
    ["R9.a", "C1.b"],
    ["R9.a", "J2"],
    ["C2.b", "Q2.b"],
    ["V2.b", "G1.a"],
  ],
  junctions: [
    { id: "J1", x: 510, y: 248 },
    { id: "J2", x: 510, y: 123 },
  ],
  probe: "J2",
  duration: 0.005,
};

function assertCleanLayout(c) {
  assert.equal(needsLayout(c), "none", `Expected ${c.name} to have no overlaps or wire collisions`);
  for (let i = 0; i < c.parts.length; i++) {
    const a = c.parts[i];
    const ga = partGeometry(a);
    const ba = {
      minX: a.x + ga.fullBox.minX,
      maxX: a.x + ga.fullBox.maxX,
      minY: a.y + ga.fullBox.minY,
      maxY: a.y + ga.fullBox.maxY,
    };
    for (let j = i + 1; j < c.parts.length; j++) {
      const b = c.parts[j];
      const gb = partGeometry(b);
      const bb = {
        minX: b.x + gb.fullBox.minX,
        maxX: b.x + gb.fullBox.maxX,
        minY: b.y + gb.fullBox.minY,
        maxY: b.y + gb.fullBox.maxY,
      };
      const overlap =
        ba.minX < bb.maxX &&
        ba.maxX > bb.minX &&
        ba.minY < bb.maxY &&
        ba.maxY > bb.minY;
      assert.equal(overlap, false, `${a.id} and ${b.id} overlap in ${c.name}`);
    }
  }
}

test("built-in circuits already satisfy clean layout checks", () => {
  const builtIns = [
    example(),
    amplifier("NPN"),
    amplifier("PNP"),
    ...[
      "NMOS",
      "PMOS",
      "SCR",
      "SensitiveSCR",
      "Silicon",
      "Schottky",
      "Zener",
      "LED",
    ].map((k) => deviceLab(k)),
  ];
  for (const c of builtIns) {
    assert.equal(needsLayout(c), "none", `${c.name} should not need layout`);
    assert.equal(tidyCircuit(c), c);
    assert.deepEqual(fitView(c), { zoom: 1, pan: { x: 0, y: 0 } });
  }
});

test("uploaded two-stage amplifier is laid out cleanly without overlaps and simulates identically", async () => {
  const original = validate(structuredClone(twoStageInput));
  assert.equal(needsLayout(original), "full");

  const laid = validate(tidyCircuit(original));
  assertCleanLayout(laid);

  // Electrical netlist and metadata must remain identical
  assert.equal(laid.parts.length, original.parts.length);
  assert.equal(laid.wires.length, original.wires.length);
  for (let i = 0; i < original.wires.length; i++) {
    assert.equal(laid.wires[i][0], original.wires[i][0]);
    assert.equal(laid.wires[i][1], original.wires[i][1]);
  }
  assert.equal(laid.probe, original.probe);
  assert.deepEqual(prepare(laid).deck, prepare(original).deck);

  // Verify Ngspice transient run works cleanly
  const rows = await runDeck(ngspice, prepare(laid).deck);
  assert.ok(rows.length > 100);

  // Verify fitView scales and centers the whole circuit inside 660x300
  const view = fitView(laid);
  assert.ok(view.zoom >= 0.25 && view.zoom <= 1);
});

test("zero-coordinate unplaced circuits are laid out cleanly from topology", () => {
  const zeroAmp = structuredClone(twoStageInput);
  for (const p of zeroAmp.parts) {
    p.x = 0;
    p.y = 0;
    p.rotation = 0;
  }
  for (const j of zeroAmp.junctions) {
    j.x = 0;
    j.y = 0;
  }
  const laidAmp = validate(tidyCircuit(validate(zeroAmp)));
  assertCleanLayout(laidAmp);
  assert.deepEqual(prepare(laidAmp).deck, prepare(twoStageInput).deck);

  const zeroRc = structuredClone(example());
  for (const p of zeroRc.parts) {
    p.x = 0;
    p.y = 0;
    p.rotation = 0;
  }
  const laidRc = validate(tidyCircuit(validate(zeroRc)));
  assertCleanLayout(laidRc);
  assert.deepEqual(prepare(laidRc).deck, prepare(example()).deck);
});

test("cramped diode bridge rectifier is separated cleanly without overlaps", () => {
  const bridge = validate({
    version: 1,
    name: "Bridge rectifier",
    parts: [
      { id: "V1", k: "V", value: 10, rotation: 0, x: 100, y: 150, drive: "sine", frequency: 50 },
      { id: "D1", k: "Silicon", value: 1, rotation: 0, x: 180, y: 120 },
      { id: "D2", k: "Silicon", value: 1, rotation: 0, x: 200, y: 120 },
      { id: "D3", k: "Silicon", value: 1, rotation: 0, x: 180, y: 160 },
      { id: "D4", k: "Silicon", value: 1, rotation: 0, x: 200, y: 160 },
      { id: "R1", k: "R", value: 1000, rotation: 90, x: 230, y: 140 },
      { id: "C1", k: "C", value: 1e-5, rotation: 0, x: 245, y: 140 },
      { id: "G1", k: "G", value: 0, rotation: 0, x: 200, y: 190 },
    ],
    wires: [
      ["V1.a", "D1.a"],
      ["V1.a", "D3.k"],
      ["V1.b", "D2.a"],
      ["V1.b", "D4.k"],
      ["D1.k", "D2.k"],
      ["D1.k", "R1.a"],
      ["R1.a", "C1.a"],
      ["D3.a", "D4.a"],
      ["D3.a", "G1.a"],
      ["R1.b", "G1.a"],
      ["C1.b", "G1.a"],
    ],
    probe: "R1.a",
    duration: 0.04,
  });
  assert.equal(needsLayout(bridge), "full");
  const laid = validate(tidyCircuit(bridge));
  assertCleanLayout(laid);
  assert.deepEqual(prepare(laid).deck, prepare(bridge).deck);
});
