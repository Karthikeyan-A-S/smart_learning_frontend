import {
  deviceNames,
  deviceDefaults,
  deviceKinds,
  devicePins,
  devicePrefix,
  deviceLines,
  isDevice,
  parameter,
  type DeviceKind,
} from "./semiconductors";
export type Kind = "R" | "C" | "V" | "G" | "NPN" | "PNP" | "VM" | "AM" | DeviceKind;
export const isMeter = (k: Kind): k is "VM" | "AM" => k === "VM" || k === "AM";
export const prefix = (k: Kind) =>
  isDevice(k) ? devicePrefix(k) : isBjt(k) ? "Q" : k;
export type Drive = "step" | "sine" | "square" | "trigger";
export const isBjt = (k: Kind) => k === "NPN" || k === "PNP";
export type Part = {
  id: string;
  k: Kind;
  x: number;
  y: number;
  value: number;
  rotation: number;
  mirrored?: boolean;
  bias?: number;
  drive?: Drive;
  frequency?: number;
};
import type { WireRoute } from "./routing";
export type Wire = [string, string, WireRoute?];
export type Circuit = {
  version: 1;
  name: string;
  parts: Part[];
  wires: Wire[];
  probe: string;
  duration: number;
  junctions?: { id: string; x: number; y: number }[];
  currents?: string[];
  sweep?: [number, number];
  acSource?: string;
  dcSource?: string;
  transistor?: string;
  dcRange?: [number, number];
};
export const kinds: Kind[] = [
  "R",
  "C",
  "V",
  "G",
  "NPN",
  "PNP",
  "VM",
  "AM",
  ...deviceKinds,
];
export const names = {
  ...deviceNames,
  R: "Resistor",
  C: "Capacitor",
  V: "Step source",
  G: "Ground",
  NPN: "NPN transistor",
  PNP: "PNP transistor",
  VM: "Voltmeter",
  AM: "Ammeter",
};
export const units: Record<string, string> = {
  ...Object.fromEntries(deviceKinds.map((k) => [k, parameter(k)[1]])),
  R: "Ω",
  C: "F",
  V: "V",
  G: "",
  NPN: "",
  PNP: "",
  VM: "V",
  AM: "A",
};
export const defaults = {
  ...deviceDefaults,
  R: 1000,
  C: 1e-6,
  V: 5,
  G: 0,
  NPN: 100,
  PNP: 100,
  VM: 0,
  AM: 0,
};
export function makePart(k: Kind, n: number, x: number, y: number): Part {
  return {
    id: prefix(k) + n,
    k,
    x,
    y,
    value: defaults[k],
    rotation: 0,
  };
}
export function amplifier(kind: "NPN" | "PNP"): Circuit {
  const sign = kind === "NPN" ? 1 : -1;
  return {
    version: 1,
    name: kind + " common-emitter amplifier",
    parts: [
      { ...makePart("V", 1, 120, 155), bias: sign * 1.4, value: 0 },
      { ...makePart("V", 2, 530, 155), bias: sign * 5, value: 0 },
      { ...makePart("R", 1, 220, 135), value: 100000 },
      { ...makePart("R", 2, 415, 65), value: 2000 },
      makePart(kind, 1, 325, 135),
      makePart("G", 1, 339, 235),
    ],
    wires: [
      ["V1.a", "R1.a"],
      ["R1.b", "Q1.b"],
      ["V2.a", "R2.b"],
      ["R2.a", "Q1.c"],
      ["Q1.e", "G1.a"],
      ["V1.b", "G1.a"],
      ["V2.b", "G1.a"],
    ],
    probe: "Q1.c",
    duration: 0.005,
    acSource: "V1",
    dcSource: "V1",
    transistor: "Q1",
    sweep: [1, 1e8],
    dcRange: [0, sign * 5],
  };
}
export function example(): Circuit {
  return {
    version: 1,
    name: "RC charging circuit",
    parts: [
      makePart("V", 1, 190, 150),
      makePart("R", 1, 330, 80),
      makePart("C", 1, 470, 150),
      makePart("G", 1, 330, 230),
    ],
    wires: [
      ["V1.a", "R1.a"],
      ["R1.b", "C1.a"],
      ["C1.b", "G1.a"],
      ["V1.b", "G1.a"],
    ],
    probe: "C1.a",
    duration: 0.005,
  };
}
export function fmt(n: number, u: string, d = 3) {
  if (!Number.isFinite(n)) return "—";
  const prefixes: [number, string][] = [
    [1e9, "G"],
    [1e6, "M"],
    [1e3, "k"],
    [1, ""],
    [1e-3, "m"],
    [1e-6, "µ"],
    [1e-9, "n"],
    [1e-12, "p"],
  ];
  const [s, p] =
    n === 0
      ? [1, ""]
      : (prefixes.find(([s]) => Math.abs(n) >= s) ?? prefixes.at(-1)!);
  return Number((n / Number(s)).toPrecision(d)) + " " + p + u;
}
export function pins(p: Part) {
  if (isDevice(p.k)) return devicePins(p.k);
  if (isBjt(p.k)) return ["c", "b", "e"];
  return p.k === "G" ? ["a"] : ["a", "b"];
}
export function mirrorScale(p: Part) {
  const active = p.mirrored && pins(p).length===3;
  const lateral = p.k==="SCR" || p.k==="SensitiveSCR";
  return {sx:active && lateral ? -1 : 1, sy:active && !lateral ? -1 : 1};
}
export function point(p: Part, t: string) {
  if (pins(p).length === 3) {
    const [top, side, low] = pins(p);
    const {sx,sy}=mirrorScale(p);
    const x = sx*(t === side ? -36 : 14),
      y = sy*(t === top ? -36 : t === low ? 36 : 0),
      a = (p.rotation * Math.PI) / 180;
    return {
      x: p.x + Math.round(x * Math.cos(a) - y * Math.sin(a)),
      y: p.y + Math.round(x * Math.sin(a) + y * Math.cos(a)),
    };
  }
  const d = p.k === "G" ? 0 : t === "a" ? -36 : 36;
  const a = ((p.rotation + (p.k === "R" ? 0 : 90)) * Math.PI) / 180;
  return {
    x: p.x + Math.round(d * Math.cos(a)),
    y: p.y + Math.round(d * Math.sin(a)),
  };
}
export function validate(raw: unknown): Circuit {
  const c = raw as Circuit;
  if (
    !c ||
    c.version !== 1 ||
    typeof c.name !== "string" ||
    c.name.length > 100 ||
    !Array.isArray(c.parts) ||
    c.parts.length > 100 ||
    !Array.isArray(c.wires) ||
    c.wires.length > 300 ||
    typeof c.probe !== "string" ||
    !Number.isFinite(c.duration) ||
    c.duration < 1e-9 ||
    c.duration > 100
  )
    throw Error("Invalid circuit document or simulation duration.");
  const ids = new Set<string>(),
    terminals = new Set<string>();
  for (const p of c.parts) {
    if (
      !p ||
      !kinds.includes(p.k) ||
      typeof p.id !== "string" ||
      !new RegExp("^" + prefix(p.k) + "[1-9][0-9]{0,4}$").test(p.id) ||
      (p.bias !== undefined && (p.k !== "V" || !Number.isFinite(p.bias))) ||
      (p.drive !== undefined &&
        (p.k !== "V" ||
          !["step", "sine", "square", "trigger"].includes(p.drive))) ||
      (p.frequency !== undefined &&
        (p.k !== "V" || !Number.isFinite(p.frequency) || p.frequency <= 0)) ||
      (p.k==="Switch" ? ![0,1].includes(p.value) :
       (isDevice(p.k) || isBjt(p.k)) && p.k!=="I" && p.value <= 0) ||
      (p.mirrored !== undefined && (typeof p.mirrored !== "boolean" || (p.mirrored && pins(p).length!==3))) ||
      ids.has(p.id) ||
      ![p.x, p.y, p.value].every(Number.isFinite) ||
      Math.abs(p.x) > 5000 ||
      Math.abs(p.y) > 5000 ||
      ![0, 90, 180, 270].includes(p.rotation) ||
      ((p.k === "R" || p.k === "C") && p.value <= 0)
    )
      throw Error("Invalid component, value, or duplicate identifier.");
    ids.add(p.id);
    pins(p).forEach((t) => terminals.add(p.id + "." + t));
  }
  for (const id of [c.acSource, c.dcSource])
    if (id !== undefined && !c.parts.some((p) => p.k === "V" && p.id === id))
      throw Error("Missing selected voltage source.");
  if (
    c.transistor !== undefined &&
    !c.parts.some((p) => isBjt(p.k) && p.id === c.transistor)
  )
    throw Error("Missing selected transistor.");
  if (
    c.dcRange !== undefined &&
    (!Array.isArray(c.dcRange) ||
      c.dcRange.length !== 2 ||
      !c.dcRange.every(Number.isFinite) ||
      c.dcRange[0] === c.dcRange[1])
  )
    throw Error("Choose distinct, finite DC sweep limits.");
  if (
    c.junctions !== undefined &&
    (!Array.isArray(c.junctions) || c.junctions.length > 300)
  )
    throw Error("Invalid junction list.");
  for (const j of c.junctions ?? []) {
    if (
      !j ||
      typeof j.id !== "string" ||
      !/^J[1-9]\d{0,4}$/.test(j.id) ||
      terminals.has(j.id) ||
      !Number.isFinite(j.x) ||
      !Number.isFinite(j.y)
    )
      throw Error("Invalid junction.");
    terminals.add(j.id);
  }
  if (
    c.currents !== undefined &&
    (!Array.isArray(c.currents) ||
      new Set(c.currents).size !== c.currents.length ||
      !c.currents.every((id) =>
        c.parts.some((p) => p.id === id && p.k !== "G"),
      ))
  )
    throw Error("Invalid current probe.");
  if (
    c.sweep !== undefined &&
    (!Array.isArray(c.sweep) ||
      c.sweep.length !== 2 ||
      !c.sweep.every(Number.isFinite) ||
      c.sweep[0] < 1e-6 ||
      c.sweep[1] > 1e12 ||
      c.sweep[0] >= c.sweep[1])
  )
    throw Error("Choose increasing sweep limits between 1 µHz and 1 THz.");
  for (const wire of c.wires) {
    if (
      !Array.isArray(wire) ||
      (wire.length !== 2 && wire.length !== 3) ||
      wire[0] === wire[1] ||
      !terminals.has(wire[0]) ||
      !terminals.has(wire[1])
    )
      throw Error("A wire refers to an invalid terminal.");
    if (wire.length === 3) {
      const route = wire[2];
      if (
        !route ||
        typeof route.horizontalFirst !== "boolean" ||
        !Array.isArray(route.tracks) ||
        route.tracks.length > 512 ||
        !route.tracks.every(Number.isFinite)
      )
        throw Error("Invalid wire route.");
    }
  }
  if (c.probe && !terminals.has(c.probe))
    throw Error("Probe terminal is missing.");
  return c;
}
export function prepare(
  c: Circuit,
  ac = false,
  analysis: "normal" | "op" | "dc" = "normal",
) {
  validate(c);
  const roots = new Map<string, string>();
  const root = (t: string): string => {
    let v = t;
    while (roots.has(v)) v = roots.get(v)!;
    return v;
  };
  const join = (a: string, b: string) => {
    const x = root(a),
      y = root(b);
    if (x !== y) roots.set(x, y);
  };
  const gs = c.parts.filter((p) => p.k === "G");
  if (!gs.length) throw Error("Add ground and wire it to the return path.");
  gs.forEach((p) => join(p.id + ".a", "0"));
  c.wires.forEach(([a, b]) => join(a, b));
  const netIds = new Map([[root("0"), "0"]]);
  const net = (t: string) => {
    const r = root(t);
    if (!netIds.has(r)) netIds.set(r, "n" + netIds.size);
    return netIds.get(r)!;
  };
  const src =
    c.parts.find((p) => p.id === c.acSource) ??
    c.parts.find((p) => p.k === "V") ?? c.parts.find(p=>p.k==="I");
  if (ac && src?.k==="I") throw Error("AC analysis needs a voltage drive.");
  if (!src) throw Error("Add a voltage or current source.");
  const attached = new Set(c.wires.flatMap(([a, b]) => [a, b]));
  const devices = c.parts.filter((p) => p.k !== "G");
  const edges = new Map<string, string[]>();
  for (const p of devices) {
    for (const t of pins(p))
      if (!attached.has(p.id + "." + t))
        throw Error("Connect the open terminal on " + p.id + ".");
    if (pins(p).length === 3) {
      const ns = pins(p).map((t) => net(p.id + "." + t));
      for (const n of ns)
        edges.set(n, [...(edges.get(n) ?? []), ...ns.filter((x) => x !== n)]);
      continue;
    }
    const a = net(p.id + ".a"),
      b = net(p.id + "." + pins(p)[1]);
    if (a === b) throw Error(p.id + " is shorted across the same net.");
    edges.set(a, [...(edges.get(a) ?? []), b]);
    edges.set(b, [...(edges.get(b) ?? []), a]);
  }
  const seen = new Set<string>();
  function visit(x: string) {
    if (seen.has(x)) return;
    seen.add(x);
    edges.get(x)?.forEach(visit);
  }
  visit("0");
  if ([...edges.keys()].some((x) => !seen.has(x)))
    throw Error("Connect each circuit to ground.");
  const voltmeters = devices.filter((p) => p.k === "VM");
  const ammeters = devices.filter((p) => p.k === "AM");
  const hasMeters = voltmeters.length > 0 || ammeters.length > 0;
  if (!c.probe && analysis === "normal") {
    if (ac ? voltmeters.length === 0 : !hasMeters)
      throw Error("Use the probe tool to select an output terminal.");
  }
  const probe = c.probe ? net(c.probe) : "0",
    input = net(src.id + ".a"),
    neg = net(src.id + ".b");
  const lines = devices.flatMap((p) =>
    isDevice(p.k)
      ? deviceLines(
          p,
          pins(p).map((t) => net(p.id + "." + t)),
        )
      : isBjt(p.k)
        ? [
            p.id,
            ...pins(p).map((t) => net(p.id + "." + t)),
            "model" + p.id,
          ].join(" ")
        : p.k === "VM"
          ? ["Rvm" + p.id + " " + net(p.id + ".a") + " " + net(p.id + ".b") + " 1e12"]
          : p.k === "AM"
            ? [
                "Vam" + p.id + " " + net(p.id + ".a") + " amsense" + p.id + " 0",
                "Ram" + p.id + " amsense" + p.id + " " + net(p.id + ".b") + " 1e-6",
              ]
            : [
                p.id,
                net(p.id + ".a"),
                net(p.id + ".b"),
                p.k === "V"
                  ? "DC " +
                    (p.bias ?? 0) +
                    " " +
                    (ac ? (p === src ? "AC 1 " : "AC 0 ") : "") +
                    (p.drive && p.drive !== "step"
                      ? periodicDrive(p)
                      : "PULSE(" +
                        (p.bias ?? 0) +
                        " " +
                        ((p.bias ?? 0) + p.value) +
                        " 0 " +
                        c.duration * 1e-8 +
                        " " +
                        c.duration * 1e-8 +
                        " " +
                        c.duration * 2 +
                        " " +
                        c.duration * 4 +
                        ")")
                  : p.value,
              ].join(" "),
  );
  const voltage = (n: string) => (n === "0" ? "0" : "v(" + n + ")");
  for (const p of devices.filter((p) => isBjt(p.k))) lines.push(modelLine(p));
  if (devices.some((p) => isBjt(p.k)))
    lines.push(".options reltol=1e-7 abstol=1e-14 vntol=1e-9");
  const currents = (c.currents ?? []).map((id) => {
    const p = devices.find((x) => x.id === id)!;
    if (isDevice(p.k)) return "i(vread" + id.toLowerCase() + ")";
    if (p.k === "V") return "i(" + id.toLowerCase() + ")";
    if (p.k === "AM") return "i(vam" + id.toLowerCase() + ")";
    if (p.k === "VM") return "@rvm" + id.toLowerCase() + "[i]";
    return "@" + id.toLowerCase() + (isBjt(p.k) ? "[ic]" : "[i]");
  });
  const vmLets = voltmeters.map(
    (p) =>
      "let vm_" +
      p.id.toLowerCase() +
      " = " +
      voltage(net(p.id + ".a")) +
      " - " +
      voltage(net(p.id + ".b")) +
      " + 0*time",
  );
  const vmVars = voltmeters.map((p) => "vm_" + p.id.toLowerCase());
  const amVars = ammeters.map((p) => "i(vam" + p.id.toLowerCase() + ")");
  const saveSignals = [...new Set([...currents, ...amVars])];
  const meterVars = [...vmVars, ...amVars];
  const wrSuffix = meterVars.length
    ? [...currents, ...meterVars].join(" ")
    : currents.join(" ");
  const acOut = c.probe
    ? voltage(probe) + " + 0*frequency"
    : voltmeters.length
      ? voltage(net(voltmeters[0].id + ".a")) +
        " - " +
        voltage(net(voltmeters[0].id + ".b")) +
        " + 0*frequency"
      : voltage(probe) + " + 0*frequency";
  const tranOut = c.probe
    ? voltage(probe) + " + 0*time"
    : voltmeters.length
      ? "vm_" + voltmeters[0].id.toLowerCase()
      : "0*time";
  const sweep = c.sweep ?? [1, 100000];
  let commands = ac
    ? [
        "ac dec 80 " + sweep.join(" "),
        "let h = (" +
          acOut +
          ") / (" +
          voltage(input) +
          " - " +
          voltage(neg) +
          ")",
        "let hr = real(h)",
        "let hi = imag(h)",
        "wrdata /trace.dat hr hi",
      ]
    : [
        "save all " + saveSignals.join(" "),
        "tran " + c.duration / 500 + " " + c.duration,
        "let inputv = " + voltage(input) + " - " + voltage(neg),
        ...vmLets,
        "let outputv = " + tranOut,
        "wrdata /trace.dat inputv outputv " + wrSuffix,
      ];
  if (analysis !== "normal") {
    const q =
      c.parts.find((p) => p.id === c.transistor) ??
      c.parts.find((p) => isBjt(p.k));
    if (!q) throw Error("Place a transistor to inspect its bias.");
    const dc = c.parts.find((p) => p.id === c.dcSource) ?? src;
    const [lo, hi] = c.dcRange ?? [0, dc.bias && dc.bias < 0 ? -5 : 5];
    const currents = ["ic", "ib", "ie"].map(
      (i) => "@" + q.id.toLowerCase() + "[" + i + "]",
    );
    const vn = (pin: string) => voltage(net(q.id + "." + pin));
    commands = [
      "save all " + currents.join(" "),
      analysis === "op"
        ? "op"
        : "dc " + dc.id + " " + lo + " " + hi + " " + (hi - lo) / 200,
      "let vce = " + vn("c") + " - " + vn("e"),
      "let vbe = " + vn("b") + " - " + vn("e"),
      "wrdata /trace.dat vce vbe " + currents.join(" "),
    ];
    const collector = net(q.id + ".c"),
      emitter = net(q.id + ".e");
    let load: { v: number; r: number } | null = null;
    // Follow only a unique collector path. A voltmeter draws negligible
    // current, while a series ammeter contributes its modeled shunt.
    if (emitter==="0" && collector!==emitter && net(q.id+".b")!==collector) {
      let node=collector, resistance=0, resistor=false;
      const visited=new Set<Part>([q]);
      while (node!=="0") {
        const next=devices.filter(p=>!visited.has(p) && p.k!=="VM" &&
          pins(p).some(t=>net(p.id+"."+t)===node));
        if (next.length!==1) break;
        const p=next[0];
        if (p.k!=="R" && p.k!=="AM" && p.k!=="V") break;
        const a=net(p.id+".a"), b=net(p.id+".b");
        const other=a===node?b:a;
        if (p.k==="V") {
          if (other==="0" && resistor) load={v:(a===node?1:-1)*(p.bias??0),r:resistance};
          break;
        }
        if (p.k==="R" && resistor) break;
        if (p.k==="R") resistor=true;
        resistance+=p.k==="AM"?1e-6:p.value;
        visited.add(p);
        node=other;
        if (node===net(q.id+".b") || node===collector) break;
      }
    }
    return {
      deck: [
        "Workbench " + analysis,
        ...lines,
        ".control",
        "set wr_singlescale",
        ...commands,
        "quit",
        ".endc",
        ".end",
      ].join("\n"),
      rc: null,
      load,
    };
  }
  const deck = [
    ac ? "Workbench AC sweep" : "Workbench transient",
    ...lines,
    ".control",
    "set wr_singlescale",
    ...commands,
    "quit",
    ".endc",
    ".end",
  ].join("\n");
  // Trace the series path by electrical net, independent of part order or orientation.
  const cap = devices.find((p) => p.k === "C");
  const resistors = devices.filter((p) => p.k === "R");
  const ends = (p: Part) => [net(p.id + ".a"), net(p.id + ".b")];
  if (
    !cap ||
    devices.length !== resistors.length + 2 ||
    neg !== "0" ||
    probe === input ||
    probe === "0" ||
    !ends(cap).includes(probe) ||
    !ends(cap).includes("0")
  )
    return { deck, rc: null };

  const remaining = new Set(resistors);
  let node = input,
    series = 0;
  while (node !== probe) {
    const next = [...remaining].filter((p) => ends(p).includes(node));
    if (node === "0" || next.length !== 1) return { deck, rc: null };
    const resistor = next[0];
    remaining.delete(resistor);
    series += resistor.value;
    const [a, b] = ends(resistor);
    node = node === a ? b : a;
  }

  let loadConductance = 0;
  for (const resistor of remaining) {
    const terminals = ends(resistor);
    if (!terminals.includes(probe) || !terminals.includes("0"))
      return { deck, rc: null };
    loadConductance += 1 / resistor.value;
  }
  const gain = 1 / (1 + series * loadConductance);
  const resistance = series * gain;
  return {
    deck,
    rc: {
      tau: resistance * cap.value,
      r: resistance,
      c: cap.value,
      v: src.value * gain,
      gain,
    },
  };
}

function periodicDrive(p: Part) {
  const bias = p.bias ?? 0,
    hz = p.frequency ?? 100,
    period = 1 / hz;
  if (p.drive === "sine") return "SIN(" + [bias, p.value, hz].join(" ") + ")";
  const trigger = p.drive === "trigger";
  return (
    "PULSE(" +
    [
      bias,
      bias + p.value,
      period * (trigger ? 0.15 : 0.1),
      period * 0.001,
      period * 0.001,
      period * (trigger ? 0.04 : 0.48),
      period,
    ].join(" ") +
    ")"
  );
}
export function modelLine(p: Part) {
  return (
    ".model model" +
    p.id +
    " " +
    p.k +
    " (IS=1e-14 BF=" +
    p.value +
    " BR=1 CJE=8p CJC=4p TF=0.3n)"
  );
}
