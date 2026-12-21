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
const { example, makePart, validate, prepare } =
  await vite.ssrLoadModule("/src/circuit.ts");
const { branchCircuit, hitWire } = await vite.ssrLoadModule("/src/branches.ts");
const { wirePoints } = await vite.ssrLoadModule("/src/routing.ts");
const { cutoffHz } = await vite.ssrLoadModule("/src/Waveform.tsx");
const { amplifier, point, pins } = await vite.ssrLoadModule("/src/circuit.ts");
const { deviceLab } = await vite.ssrLoadModule("/src/deviceLabs.ts");
const { characteristics, biasRegion } = await vite.ssrLoadModule("/src/bjt.ts");
for (const kind of [
  "NMOS",
  "PMOS",
  "SCR",
  "SensitiveSCR",
  "Silicon",
  "Schottky",
  "Zener",
  "LED",
]) {
  test(kind + " transient waveform and signed terminal current", async () => {
    const c = deviceLab(kind);
    assert.deepEqual(validate(JSON.parse(JSON.stringify(c))), c);
    const rows = await runDeck(ngspice, prepare(c).deck);
    const at = (t) =>
      rows.reduce((a, b) => (Math.abs(a[0] - t) < Math.abs(b[0] - t) ? a : b));
    const peak = at(0.0025),
      off = at(0.008),
      next = at(0.0125);
    assert.ok(Math.abs(peak[3] - next[3]) < 0.00005);
    if (kind.endsWith("SCR")) {
      assert.ok(Math.abs(at(0.001)[3]) < 1e-5);
      assert.ok(peak[1] < 0.01 && peak[3] > 0.02 && peak[2] < 1.5);
      assert.ok(Math.abs(off[3]) < 1e-5);
    } else if (kind === "NMOS" || kind === "PMOS") {
      const s = kind === "NMOS" ? 1 : -1;
      assert.ok(peak[3] * s > 0.004 && Math.abs(peak[2]) < 0.2);
      assert.ok(off[2] * s > 4.9 && Math.abs(off[3]) < 1e-6);
    } else if (kind === "Zener") {
      assert.ok(peak[2] > 5 && peak[2] < 5.4 && peak[3] < -0.003);
      assert.ok(off[2] > -1 && off[2] < 0);
    } else if (kind === "LED") {
      assert.ok(
        peak[2] > 1.6 &&
          peak[2] < 2.4 &&
          peak[3] > 0.002 &&
          Math.abs(off[3]) < 1e-6,
      );
    } else {
      assert.ok(peak[2] > (kind === "Schottky" ? 4.7 : 4) && peak[3] > 0.004);
      assert.ok(Math.abs(off[2]) < 0.01 && Math.abs(off[3]) < 1e-5);
    }
  });
}

for (const [kind, sign] of [
  ["NPN", 1],
  ["PNP", -1],
]) {
  test(
    kind + " operating point, load line, and simulated characteristic curves",
    async () => {
      const c = amplifier(kind);
      assert.deepEqual(validate(JSON.parse(JSON.stringify(c))), c);
      const q = c.parts.find((p) => p.k === kind);
      const { deck, load } = prepare(c, false, "op");
      const [op] = await runDeck(ngspice, deck);
      assert.ok(Math.abs(op[3] - sign * 0.000752) < 1e-6);
      assert.ok(Math.abs(op[3] + op[4] + op[5]) < 1e-10);
      assert.ok(Math.abs(op[1] - (load.v - load.r * op[3])) < 1e-6);
      assert.equal(biasRegion(op, q), "Forward active");
      const curves = characteristics(q, op, load);
      const points = await runDeck(ngspice, curves.deck);
      const near = points.reduce((a, b) =>
        Math.abs(b[0] - op[1]) < Math.abs(a[0] - op[1]) ? b : a,
      );
      assert.ok(Math.abs(near[3] - op[3]) < 1e-7);
      q.value = 50;
      const [changed] = await runDeck(ngspice, prepare(c, false, "op").deck);
      assert.ok(Math.abs(changed[3] / changed[4] - 50) < 0.1);
    },
  );
  test(
    kind + " sweeps either source and calculates AC at the applied bias",
    async () => {
      const c = amplifier(kind);
      const original = await runDeck(ngspice, prepare(c, true).deck);
      assert.ok(Math.abs(original[0][1] + 1.93352) < 0.001);
      for (const id of ["V1", "V2"]) {
        c.dcSource = id;
        const points = await runDeck(ngspice, prepare(c, false, "dc").deck);
        const point = points[100];
        assert.ok(Math.abs(point[0] - sign * 2.5) < 1e-8);
        const applied = structuredClone(c);
        const source = applied.parts.find((p) => p.id === id);
        source.bias = point[0];
        const [op] = await runDeck(ngspice, prepare(applied, false, "op").deck);
        assert.ok(Math.abs(op[3] - point[3]) < 1e-8);
        assert.equal(applied.acSource, "V1");
        applied.acSource = id;
        const [gain] = await runDeck(ngspice, prepare(applied, true).deck);
        source.bias += 0.0001;
        const [perturbed] = await runDeck(
          ngspice,
          prepare(applied, false, "op").deck,
        );
        assert.ok(Math.abs((perturbed[1] - op[1]) / 0.0001 - gain[1]) < 0.005);
      }
    },
  );
}

function loadedCircuit() {
  const c = example();
  c.parts.push(makePart("R", 2, 550, 150));
  const top = [
    { x: 366, y: 80 },
    { x: 405, y: 80 },
    { x: 405, y: 100 },
    { x: 470, y: 100 },
    { x: 470, y: 114 },
  ];
  const output = hitWire(c.wires[1], top, { x: 440, y: 100 }, 3);
  const branched = branchCircuit(c, "R2.a", output);
  const lowerWire = branched.wires.find((w) => w[0] === "C1.b");
  return branchCircuit(
    branched,
    "R2.b",
    hitWire(
      lowerWire,
      [
        { x: 470, y: 186 },
        { x: 470, y: 230 },
        { x: 330, y: 230 },
      ],
      { x: 440, y: 230 },
      3,
    ),
  );
}

test("cutoff at R2.b after two series resistors", async () => {
  const c = example();
  c.parts[0].value = 19;
  c.parts.push(makePart("R", 2, 420, 80));
  c.wires.splice(1, 1, ["R1.b", "R2.a"], ["R2.b", "C1.a"]);
  c.probe = "R2.b";
  const { deck, rc } = prepare(c, true);
  assert.equal(rc.r, 2000);
  const samples = await runDeck(ngspice, deck);
  const gain = samples.map(([f, re, im]) => [
    f,
    20 * Math.log10(Math.hypot(re, im)),
  ]);
  assert.ok(Math.abs(cutoffHz(gain, rc.gain) - 79.5775) < 0.02);
});

test("branching preserves routed bends and splits only the chosen conductor", () => {
  const c = example(),
    w = c.wires[1],
    crossing = c.wires[0];
  const points = [
    { x: 366, y: 80 },
    { x: 405, y: 80 },
    { x: 405, y: 100 },
    { x: 470, y: 100 },
    { x: 470, y: 114 },
  ];
  const next = branchCircuit(
    c,
    "V1.a",
    hitWire(w, points, { x: 439, y: 101 }, 3),
  );
  assert.equal(c.wires.length, 4);
  assert.equal(next.wires.length, 6);
  assert.ok(next.wires.includes(crossing));
  const [j] = next.junctions;
  const half = next.wires.find((w) => w[0] === "R1.b" && w[1] === j.id);
  assert.deepEqual(wirePoints(points[0], { x: j.x, y: j.y }, half[2]), [
    ...points.slice(0, 3),
    { x: 439, y: 100 },
  ]);
});

test("both circuits survive JSON round trips and reproduce the transient and AC measurements", async () => {
  for (const loaded of [false, true]) {
    const original = loaded ? loadedCircuit() : example();
    if (loaded) original.currents = ["R1", "R2", "C1"];
    const c = validate(JSON.parse(JSON.stringify(original)));
    assert.deepEqual(c, original);
    const { deck, rc } = prepare(c);
    const rows = await runDeck(ngspice, deck);
    assert.ok(Math.abs(rows.at(-1)[2] - (loaded ? 2.49989 : 4.96631)) < 0.001);
    if (loaded) {
      assert.ok(rows.every((r) => Math.abs(r[3] - r[4] - r[5]) < 1e-8));
      assert.ok(Math.max(...rows.map((r) => r[5])) > 0.00499);
      assert.ok(Math.abs(rows.at(-1)[4] - 0.0025) < 1e-6);
    }
    const acRows = await runDeck(ngspice, prepare(c, true).deck);
    const plot = acRows.map(([f, re, im]) => [
      f,
      20 * Math.log10(Math.hypot(re, im)),
      (Math.atan2(im, re) * 180) / Math.PI,
    ]);
    const fc = cutoffHz(plot, rc.gain);
    assert.ok(Math.abs(fc - (loaded ? 318.31 : 159.155)) < 0.1);
    const nearest = plot.reduce((a, b) =>
      Math.abs(a[0] - fc) < Math.abs(b[0] - fc) ? a : b,
    );
    assert.ok(Math.abs(nearest[2] + 45) < 0.6);
    assert.equal(
      cutoffHz(
        plot.filter((row) => row[0] > 1000),
        rc.gain,
      ),
      null,
    );
    assert.deepEqual(prepare(c).deck, deck);
  }
});

for (const kind of ["JFET","PJFET"]) {
  test(kind+" conducts at zero bias and cuts off at reverse bias", async()=>{
    const c=deviceLab(kind);
    const rows=await runDeck(ngspice,prepare(c).deck);
    assert.ok(Math.max(...rows.map(r=>Math.abs(r[3])))>.001);
    assert.ok(Math.min(...rows.map(r=>Math.abs(r[3])))<.00001);
  });
}
for(const k of ["L","Rheostat","I","Switch","UJT","OpAmp"]){
  test(k+" compiles and runs",async()=>{
    const dev=makePart(k,1,200,125);
    const c={version:1,name:k,parts:[makePart("G",1,50,210),makePart("R",1,150,90),dev],
      duration:.005,probe:"R1.b",wires:[["R1.a","G1.a"]]};
    if(k!=="I")c.parts.push(makePart("V",1,100,90));
    if(k==="I")c.wires.push(["I1.a","G1.a"],["I1.b","R1.b"]);
    else {
      c.wires.push(["V1.b","G1.a"]);
      if(k==="UJT")c.wires.push(["V1.a","U1.b2"],["U1.b1","G1.a"],["U1.e","R1.b"]);
      else if(k==="OpAmp")c.wires.push(["V1.a","E1.plus"],["E1.minus","E1.out"],["E1.out","R1.b"]);
      else c.wires.push(["V1.a",dev.id+".a"],[dev.id+".b","R1.b"]);
    }
    const rows=await runDeck(ngspice,prepare(c).deck);
    assert.ok(rows.length>1);
    if(k==="I")assert.ok(Math.abs(rows.at(-1)[2]-1)<.001);
    if(k==="OpAmp")assert.ok(Math.abs(rows.at(-1)[2]-5)<.01);
  });
}

test("reflections move the SCR gate or swap vertical positions without changing nets", () => {
  for (const kind of ["SCR","SensitiveSCR","NPN","PNP","JFET","PJFET","NMOS","PMOS","UJT","OpAmp"]) {
    for (const rotation of [0,90,180,270]) {
      const p={...makePart(kind,1,200,200),rotation};
      const mirrored={...p,mirrored:true};
      const [top,side,low]=pins(p);
      if (kind.endsWith("SCR")) {
        assert.equal(point(mirrored,side).x+point(p,side).x,400);
        assert.equal(point(mirrored,side).y+point(p,side).y,400);
        assert.notDeepEqual(point(mirrored,side),point(p,side));
      } else {
        assert.deepEqual(point(mirrored,top),point(p,low));
        assert.deepEqual(point(mirrored,side),point(p,side));
      }
    }
  }
  const c=amplifier("NPN");
  const before=prepare(c,false,"op").deck;
  c.parts.find(p=>p.id==="Q1").mirrored=true;
  assert.equal(prepare(validate(JSON.parse(JSON.stringify(c))),false,"op").deck,before);
  c.parts[0].mirrored=true;
  assert.throws(()=>validate(c));
});

test("Q-point load line follows series ammeter and ignores voltmeter",async()=>{
  const c=amplifier("NPN");
  c.parts.push(makePart("AM",1,420,160),makePart("VM",1,440,250));
  c.wires.splice(3,1,["R2.a","AM1.a"],["AM1.b","Q1.c"],["VM1.a","Q1.c"],["VM1.b","G1.a"]);
  const {deck,load}=prepare(c,false,"op");
  const [op]=await runDeck(ngspice,deck);
  assert.equal(load.v,5);
  assert.ok(Math.abs(op[1]-(load.v-load.r*op[3]))<1e-6);
  c.parts.push(makePart("R",3,500,250));
  c.wires.push(["Q1.c","R3.a"],["G1.a","R3.b"]);
  assert.equal(prepare(c,false,"op").load,null);
});
