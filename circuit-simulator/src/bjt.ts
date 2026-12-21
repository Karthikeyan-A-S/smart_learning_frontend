import { modelLine, type Part } from "./circuit";
export type Load = { v: number; r: number };
export type Curve = { ib: number; points: number[][] };

// One test fixture with several ideal base drives swept at fixed base currents.
export function characteristics(q: Part, op: number[], load: Load | null) {
  const sign = q.k === "PNP" ? -1 : 1;
  const baseStep = Math.max(Math.abs(op[4]) / 2, 1e-6);
  const limit = Math.max(1, Math.abs(op[1]) * 1.15, Math.abs(load?.v ?? 0));
  const from = Math.min(0, op[1], sign * limit),
    to = Math.max(0, op[1], sign * limit);
  const ib = [0, 1, 2, 3, 4].map(
    (i) => i * baseStep * (Math.abs(op[4]) < 1e-18 ? sign : Math.sign(op[4])),
  );
  const names = ib.map((_, i) => "@q" + i + "[ic]");
  const deck = [
    "BJT output characteristics",
    "Vcurve c 0 0",
    modelLine(q),
    ...ib.flatMap((v, i) => [
      "I" + i + " 0 b" + i + " " + v,
      "Q" + i + " c b" + i + " 0 model" + q.id,
    ]),
    ".control",
    "set wr_singlescale",
    "save all " + names.join(" "),
    "dc Vcurve " + from + " " + to + " " + (to - from) / 120,
    "wrdata /trace.dat " + names.join(" "),
    "quit",
    ".endc",
    ".end",
  ].join("\n");
  return { deck, ib };
}
export function biasRegion(row: number[], p: Part) {
  const s = p.k === "PNP" ? -1 : 1;
  // A practical teaching threshold for significant forward junction bias.
  const be = s * row[2] >= 0.45,
    bc = s * (row[2] - row[1]) >= 0.45;
  return be
    ? bc
      ? "Saturation"
      : "Forward active"
    : bc
      ? "Reverse active"
      : "Cutoff";
}
