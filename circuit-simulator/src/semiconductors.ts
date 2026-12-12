import type { Part } from "./circuit";

export const deviceNames = {
  NMOS: "N-channel MOSFET",
  PMOS: "P-channel MOSFET",
  SCR: "SCR thyristor",
  SensitiveSCR: "Sensitive-gate SCR",
  Silicon: "Silicon diode",
  Schottky: "Schottky diode",
  Zener: "Zener diode",
  LED: "Red LED",
} as const;
export type DeviceKind = keyof typeof deviceNames;
export const deviceKinds = Object.keys(deviceNames) as DeviceKind[];
export const isDevice = (k: string): k is DeviceKind =>
  Object.hasOwn(deviceNames, k);
export const isMos = (k: string) => k === "NMOS" || k === "PMOS";
export const isScr = (k: string) => k === "SCR" || k === "SensitiveSCR";
export function devicePins(k: DeviceKind) {
  if (isMos(k)) return ["d", "g", "s"];
  return isScr(k) ? ["a", "g", "k"] : ["a", "k"];
}
export function devicePrefix(k: DeviceKind) {
  return isMos(k) ? "M" : isScr(k) ? "X" : "D";
}
export const deviceDefaults = {
  NMOS: 2,
  PMOS: 2,
  SCR: 1000,
  SensitiveSCR: 10000,
  Silicon: 1,
  Schottky: 1,
  Zener: 5.1,
  LED: 1,
};
export function parameter(k: DeviceKind) {
  if (isMos(k)) return ["Threshold magnitude", "V"];
  if (isScr(k)) return ["Gate–cathode shunt", "Ω"];
  if (k === "Zener") return ["Breakdown voltage", "V"];
  return ["Junction area multiplier", "×"];
}
const diodeModels = {
  Silicon: "IS=2n N=1.7 RS=0.6 CJO=4p TT=5n",
  Schottky: "IS=2u N=1.05 RS=0.3 CJO=15p",
  LED: "IS=1e-20 N=1.8 RS=8 CJO=10p",
};
export function deviceLines(p: Part, nets: string[]) {
  if (!isDevice(p.k)) throw Error("Unknown semiconductor");
  const [first, second, third] = nets,
    name = p.id,
    model = "model" + name,
    internal = "sense" + name;
  // A zero-volt source measures signed terminal current for every device model.
  const sense = "Vread" + name + " " + first + " " + internal + " 0";
  if (isMos(p.k))
    return [
      sense,
      [name, internal, second, third, third, model, "W=100u L=1u"].join(" "),
      ".model " +
        model +
        " " +
        p.k +
        " (LEVEL=1 VTO=" +
        (p.k === "PMOS" ? -p.value : p.value) +
        " KP=200u LAMBDA=0.015 CGSO=2e-10 CGDO=2e-10)",
    ];
  if (isScr(p.k))
    return [
      sense,
      [name, internal, second, third, model].join(" "),
      ".subckt " + model + " a g k",
      "Dblock a ap scrblock",
      ".model scrblock D(IS=1n RS=0.05)",
      "Qp g nb ap scrp",
      "Qn nb g k scrn",
      "Ra ap nb 1k",
      "Rg g k " + p.value,
      ".model scrp PNP(IS=1e-14 BF=15 CJE=20p CJC=8p TF=40n)",
      ".model scrn NPN(IS=1e-14 BF=25 CJE=20p CJC=8p TF=40n)",
      ".ends " + model,
    ];
  const spec =
    p.k === "Zener"
      ? "IS=1n N=1.4 RS=2 BV=" + p.value + " IBV=1m"
      : diodeModels[p.k as keyof typeof diodeModels];
  return [
    sense,
    [
      name,
      internal,
      second,
      model,
      "area=" + (p.k === "Zener" ? 1 : p.value),
    ].join(" "),
    ".model " + model + " D(" + spec + ")",
  ];
}
