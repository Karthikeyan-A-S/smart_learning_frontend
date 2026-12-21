import {
  mirrorScale, isBjt,
  pins,
  point,
  type Circuit,
  type Kind,
  type Part,
  type Wire,
} from "./circuit";
import { planBranches } from "./netBranches";
import { routeFromPoints, wirePoints, type Point, type WireRoute } from "./routing";
import { deviceNames, isDevice, devicePins } from "./semiconductors";

export type Box = { minX: number; minY: number; maxX: number; maxY: number };

export type LabelSpec = {
  x: number;
  y1: number;
  y2: number;
  anchor: "start" | "middle" | "end";
  box: Box;
};

export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 3;
export const VIEW_W = 660;
export const VIEW_H = 300;

const round10 = (v: number) => Math.round(v / 10) * 10;
const ceil10 = (v: number) => Math.ceil(v / 10) * 10;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function shiftBox(b: Box, dx: number, dy: number): Box {
  return {
    minX: b.minX + dx,
    minY: b.minY + dy,
    maxX: b.maxX + dx,
    maxY: b.maxY + dy,
  };
}

function unionBox(a: Box, b: Box): Box {
  return {
    minX: Math.min(a.minX, b.minX),
    minY: Math.min(a.minY, b.minY),
    maxX: Math.max(a.maxX, b.maxX),
    maxY: Math.max(a.maxY, b.maxY),
  };
}

function rotateBox(b: Box, deg: number): Box {
  const r = ((deg % 360) + 360) % 360;
  if (r === 90)
    return { minX: -b.maxY, maxX: -b.minY, minY: b.minX, maxY: b.maxX };
  if (r === 180)
    return { minX: -b.maxX, maxX: -b.minX, minY: -b.maxY, maxY: -b.minY };
  if (r === 270)
    return { minX: b.minY, maxX: b.maxY, minY: -b.maxX, maxY: -b.minX };
  return b;
}

function boxesOverlap(a: Box, b: Box, pad = 0): boolean {
  return (
    a.minX - pad < b.maxX &&
    a.maxX + pad > b.minX &&
    a.minY - pad < b.maxY &&
    a.maxY + pad > b.minY
  );
}

function pointInBox(p: Point, b: Box, pad = 0): boolean {
  return (
    p.x >= b.minX - pad &&
    p.x <= b.maxX + pad &&
    p.y >= b.minY - pad &&
    p.y <= b.maxY + pad
  );
}

function segmentHitsBox(a: Point, b: Point, box: Box): boolean {
  const minX = Math.min(a.x, b.x);
  const maxX = Math.max(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxY = Math.max(a.y, b.y);
  return maxX > box.minX && minX < box.maxX && maxY > box.minY && minY < box.maxY;
}

function isThreePin(k: Kind): boolean {
  return isBjt(k) || (isDevice(k) && devicePins(k).length===3);
}

/**
 * Local symbol bounding box, label placement spec, inner body box (for wire
 * collision checks), and combined footprint relative to `(p.x, p.y)`.
 */
export function partGeometry(p: Part): {
  symbolBox: Box;
  innerBox: Box;
  label: LabelSpec;
  fullBox: Box;
} {
  const r = ((p.rotation % 360) + 360) % 360;
  const horiz = r % 180 !== 0;

  if (p.k === "G") {
    const symbolBox: Box = { minX: -16, maxX: 16, minY: -4, maxY: 25 };
    const innerBox: Box = { minX: -14, maxX: 14, minY: 4, maxY: 23 };
    const labelBox: Box = { minX: -16, maxX: 16, minY: 25, maxY: 42 };
    return {
      symbolBox,
      innerBox,
      label: { x: 0, y1: 37, y2: 37, anchor: "middle", box: labelBox },
      fullBox: unionBox(symbolBox, labelBox),
    };
  }

  if (p.k === "R") {
    const isHoriz = r % 180 === 0;
    const symbolBox: Box = isHoriz
      ? { minX: -38, maxX: 38, minY: -10, maxY: 10 }
      : { minX: -10, maxX: 10, minY: -38, maxY: 38 };
    const innerBox: Box = isHoriz
      ? { minX: -28, maxX: 28, minY: -8, maxY: 8 }
      : { minX: -8, maxX: 8, minY: -28, maxY: 28 };
    const label: LabelSpec = isHoriz
      ? {
          x: 0,
          y1: -32,
          y2: -17,
          anchor: "middle",
          box: { minX: -30, maxX: 30, minY: -45, maxY: -13 },
        }
      : {
          x: 15,
          y1: -4,
          y2: 13,
          anchor: "start",
          box: { minX: 13, maxX: 68, minY: -17, maxY: 18 },
        };
    return {
      symbolBox,
      innerBox,
      label,
      fullBox: unionBox(symbolBox, label.box),
    };
  }

  if (p.k === "V" || p.k === "VM" || p.k === "AM") {
    const symbolBox: Box = horiz
      ? { minX: -38, maxX: 38, minY: -22, maxY: 22 }
      : { minX: -22, maxX: 22, minY: -38, maxY: 38 };
    const innerBox: Box = horiz
      ? { minX: -26, maxX: 26, minY: -20, maxY: 20 }
      : { minX: -20, maxX: 20, minY: -26, maxY: 26 };
    const label: LabelSpec = horiz
      ? {
          x: 0,
          y1: -39,
          y2: -24,
          anchor: "middle",
          box: { minX: -32, maxX: 32, minY: -52, maxY: -20 },
        }
      : {
          x: -27,
          y1: -4,
          y2: 13,
          anchor: "end",
          box: { minX: -86, maxX: -24, minY: -17, maxY: 18 },
        };
    return {
      symbolBox,
      innerBox,
      label,
      fullBox: unionBox(symbolBox, label.box),
    };
  }

  if (isThreePin(p.k)) {
    const reverse=mirrorScale(p).sx===-1;
    const symbolBox = rotateBox({ minX: reverse?-25:-38, maxX: reverse?38:25, minY: -38, maxY: 38 }, r);
    const innerBox = rotateBox({ minX: reverse?-22:-24, maxX: reverse?24:22, minY: -24, maxY: 24 }, r);
    const labelRotation=reverse?(r+180)%360:r;
    const label: LabelSpec =
      labelRotation === 180
        ? {
            x: -28,
            y1: -4,
            y2: 13,
            anchor: "end",
            box: { minX: -84, maxX: -25, minY: -17, maxY: 18 },
          }
        : labelRotation === 90
          ? {
              x: 0,
              y1: 31,
              y2: 47,
              anchor: "middle",
              box: { minX: -32, maxX: 32, minY: 22, maxY: 52 },
            }
          : labelRotation === 270
            ? {
                x: 0,
                y1: -44,
                y2: -28,
                anchor: "middle",
                box: { minX: -32, maxX: 32, minY: -54, maxY: -22 },
              }
            : {
                x: 28,
                y1: -4,
                y2: 13,
                anchor: "start",
                box: { minX: 25, maxX: 84, minY: -17, maxY: 18 },
              };
    return {
      symbolBox,
      innerBox,
      label,
      fullBox: unionBox(symbolBox, label.box),
    };
  }

  // Capacitor or 2-pin diode (Silicon, Schottky, Zener, LED)
  const led = p.k === "LED";
  const symbolBox = rotateBox(
    { minX: -16, maxX: led ? 23 : 16, minY: -38, maxY: 38 },
    r,
  );
  const innerBox = rotateBox(
    { minX: -14, maxX: led ? 20 : 14, minY: -26, maxY: 26 },
    r,
  );
  const label: LabelSpec = horiz
    ? {
        x: 0,
        y1: led ? -36 : -32,
        y2: led ? -21 : -17,
        anchor: "middle",
        box: {
          minX: -30,
          maxX: 30,
          minY: led ? -49 : -45,
          maxY: led ? -17 : -13,
        },
      }
    : {
        x: led ? 25 : 21,
        y1: -4,
        y2: 13,
        anchor: "start",
        box: {
          minX: led ? 22 : 18,
          maxX: 78,
          minY: -17,
          maxY: 18,
        },
      };
  return {
    symbolBox,
    innerBox,
    label,
    fullBox: unionBox(symbolBox, label.box),
  };
}

function layoutFullBox(p: Part): Box {
  const g = partGeometry(p);
  if (!isDevice(p.k)) return g.fullBox;
  const textW = Math.max(58, Math.ceil(deviceNames[p.k].length * 7.8));
  const { label } = g;
  const b =
    label.anchor === "start"
      ? { ...label.box, maxX: label.x + textW }
      : label.anchor === "end"
        ? { ...label.box, minX: label.x - textW }
        : {
            ...label.box,
            minX: -Math.ceil(textW / 2),
            maxX: Math.ceil(textW / 2),
          };
  return unionBox(g.symbolBox, b);
}

function terminalPos(c: Circuit, key: string): Point {
  const j = c.junctions?.find((x) => x.id === key);
  if (j) return { x: j.x, y: j.y };
  const [id, t] = key.split(".");
  const p = c.parts.find((x) => x.id === id)!;
  return point(p, t);
}

export function defaultHorizontalFirst(
  parts: Part[],
  w: Wire,
  startPt: Point,
  endPt: Point,
): boolean {
  const start = parts.find((p) => p.id === w[0].split(".")[0]);
  if (!start) return true;
  const horiz = (start.k === "R") === (start.rotation % 180 === 0);
  if (start.k === "G" || !w[0].includes(".")) return horiz;
  const sp = point(start, w[0].split(".")[1]);
  const dx = sp.x - start.x;
  const dy = sp.y - start.y;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return (endPt.x - startPt.x) * dx >= 0;
  }
  return (endPt.y - startPt.y) * dy < 0;
}

function wirePathPoints(c: Circuit, w: Wire): Point[] {
  const a = terminalPos(c, w[0]);
  const b = terminalPos(c, w[1]);
  const route = w[2] ?? {
    horizontalFirst: defaultHorizontalFirst(c.parts, w, a, b),
    tracks: [],
  };
  return wirePoints(a, b, route);
}

/**
 * Tight visual bounding box around all parts, labels, junctions, probe tag,
 * and routed wire segments.
 */
export function circuitBounds(c: Circuit): Box | null {
  let box: Box | null = null;
  const add = (b: Box) => {
    box = box ? unionBox(box, b) : b;
  };
  for (const p of c.parts) add(shiftBox(layoutFullBox(p), p.x, p.y));
  for (const j of c.junctions ?? []) {
    if (c.wires.some((w) => w[0] === j.id || w[1] === j.id))
      add({ minX: j.x - 8, minY: j.y - 8, maxX: j.x + 8, maxY: j.y + 8 });
  }
  for (const w of c.wires) {
    for (const pt of wirePathPoints(c, w)) {
      add({ minX: pt.x - 4, minY: pt.y - 4, maxX: pt.x + 4, maxY: pt.y + 4 });
    }
  }
  if (c.probe) {
    try {
      const pt = terminalPos(c, c.probe);
      add({ minX: pt.x - 4, minY: pt.y - 22, maxX: pt.x + 64, maxY: pt.y + 4 });
    } catch {
      // ignore invalid probe
    }
  }
  return box;
}

/**
 * Compute zoom and pan so the entire schematic fits comfortably centered in the
 * edit pad. Returns `zoom = 1, pan = {x: 0, y: 0}` if it already fits cleanly.
 */
export function fitView(
  c: Circuit,
  viewW = VIEW_W,
  viewH = VIEW_H,
): { zoom: number; pan: Point } {
  const b = circuitBounds(c);
  if (!b) return { zoom: 1, pan: { x: 0, y: 0 } };
  if (
    b.minX >= 12 &&
    b.maxX <= viewW - 12 &&
    b.minY >= 10 &&
    b.maxY <= viewH - 10
  ) {
    return { zoom: 1, pan: { x: 0, y: 0 } };
  }
  const w = Math.max(1, b.maxX - b.minX);
  const h = Math.max(1, b.maxY - b.minY);
  const zoom = clamp(
    Math.min(1, (viewW - 44) / w, (viewH - 36) / h),
    MIN_ZOOM,
    1,
  );
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  return {
    zoom,
    pan: { x: zoom * (viewW / 2 - cx), y: zoom * (viewH / 2 - cy) },
  };
}

/**
 * Compute pan offset that centers the schematic in the viewport at the given zoom.
 */
export function centerPan(
  c: Circuit,
  zoom: number,
  viewW = VIEW_W,
  viewH = VIEW_H,
): Point {
  const b = circuitBounds(c);
  if (!b) return { x: 0, y: 0 };
  if (
    zoom === 1 &&
    b.minX >= 12 &&
    b.maxX <= viewW - 12 &&
    b.minY >= 10 &&
    b.maxY <= viewH - 10
  ) {
    return { x: 0, y: 0 };
  }
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  return { x: zoom * (viewW / 2 - cx), y: zoom * (viewH / 2 - cy) };
}

/**
 * Inspect whether an imported circuit needs full relayout, wire rerouting only,
 * or is already clean.
 */
export function needsLayout(c: Circuit): "none" | "routes" | "full" {
  if (c.parts.length === 0) return "none";

  const syms = c.parts.map((p) => shiftBox(partGeometry(p).symbolBox, p.x, p.y));
  const fulls = c.parts.map((p) => shiftBox(partGeometry(p).fullBox, p.x, p.y));

  for (let i = 0; i < c.parts.length; i++) {
    const a = c.parts[i];
    if (Math.abs(a.x) > 4500 || Math.abs(a.y) > 4500) return "full";
    for (let j = i + 1; j < c.parts.length; j++) {
      const b = c.parts[j];
      if (a.x === b.x && a.y === b.y) return "full";
      if (boxesOverlap(syms[i], syms[j], 4)) return "full";
      if (boxesOverlap(fulls[i], fulls[j], 2)) return "full";
    }
  }

  for (const j of c.junctions ?? []) {
    if (!c.wires.some((w) => w[0] === j.id || w[1] === j.id)) continue;
    for (let i = 0; i < c.parts.length; i++) {
      if (pointInBox(j, syms[i], 2)) return "full";
    }
  }

  // Check if disconnected pins are placed nearly on top of each other.
  const uf = buildNets(c);
  const allPins = c.parts.flatMap((p) =>
    pins(p).map((t) => ({
      key: p.id + "." + t,
      net: uf.net(p.id + "." + t),
      pt: point(p, t),
    })),
  );
  for (let i = 0; i < allPins.length; i++) {
    for (let j = i + 1; j < allPins.length; j++) {
      if (allPins[i].net !== allPins[j].net) {
        const d = Math.hypot(
          allPins[i].pt.x - allPins[j].pt.x,
          allPins[i].pt.y - allPins[j].pt.y,
        );
        if (d < 12) return "full";
      }
    }
  }

  const inners = c.parts.map((p) => shiftBox(partGeometry(p).innerBox, p.x, p.y));
  for (const w of c.wires) {
    const pts = wirePathPoints(c, w);
    for (let k = 1; k < pts.length; k++) {
      for (let i = 0; i < c.parts.length; i++) {
        if (segmentHitsBox(pts[k - 1], pts[k], inners[i])) return "routes";
      }
    }
  }

  return "none";
}

function buildNets(c: Circuit, joinGrounds = true) {
  const parent = new Map<string, string>();
  const find = (k: string): string => {
    let v = k;
    while (parent.has(v)) v = parent.get(v)!;
    return v;
  };
  const join = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  const gs = c.parts.filter((p) => p.k === "G");
  if (joinGrounds) for (const g of gs) join(g.id + ".a", "0");
  for (const [a, b] of c.wires) join(a, b);
  return {
    net: (t: string) => find(t),
    gndNet: gs.length ? find("0") : null,
  };
}

type NetTopology = {
  netOf: (key: string) => string;
  gndNet: string | null;
  vccNet: string | null;
  veeNet: string | null;
  dcSupplies: Set<string>;
  portJunctions: Set<string>;
  adj: Map<string, { neighbor: string; part: Part | null; myPin: string; theirPin: string }[]>;
  netCounts: Map<string, number>;
};

function analyzeTopology(c: Circuit): NetTopology {
  const { net, gndNet } = buildNets(c);
  const netCounts = new Map<string, number>();
  const bump = (n: string) => netCounts.set(n, (netCounts.get(n) ?? 0) + 1);
  for (const p of c.parts) {
    for (const t of pins(p)) bump(net(p.id + "." + t));
  }

  const vParts = c.parts.filter((p) => p.k === "V");
  const hasOtherSignalV = (candidate: Part) =>
    vParts.some(
      (v) =>
        v.id !== candidate.id &&
        (v.id === c.acSource ||
          v.drive !== undefined ||
          v.value !== 0 ||
          v.bias === undefined),
    );

  const dcSupplies = new Set<string>();
  let vccNet: string | null = null;
  let veeNet: string | null = null;

  if (vParts.length >= 2 && gndNet !== null) {
    for (const v of vParts) {
      const na = net(v.id + ".a");
      const nb = net(v.id + ".b");
      const otherNet = na === gndNet ? nb : nb === gndNet ? na : null;
      if (!otherNet) continue;
      const isPureDc = v.value === 0 && v.bias !== undefined;
      const isMultiRail =
        v.id !== c.acSource &&
        (netCounts.get(otherNet) ?? 0) >= 3 &&
        hasOtherSignalV(v);
      if (isPureDc || isMultiRail) {
        dcSupplies.add(v.id);
        const signed = (v.bias ?? v.value) * (na === gndNet ? -1 : 1);
        if (signed >= 0 && !vccNet) vccNet = otherNet;
        else if (signed < 0 && !veeNet) veeNet = otherNet;
      }
    }
  }

  // Degree of junctions
  const jDegree = new Map<string, number>();
  for (const [a, b] of c.wires) {
    jDegree.set(a, (jDegree.get(a) ?? 0) + 1);
    jDegree.set(b, (jDegree.get(b) ?? 0) + 1);
  }
  const portJunctions = new Set<string>();
  for (const j of c.junctions ?? []) {
    const deg = jDegree.get(j.id) ?? 0;
    if (deg === 1 || (deg > 0 && deg <= 2 && c.probe === j.id)) {
      portJunctions.add(j.id);
    }
  }

  // Direct wire adjacency per terminal
  const directAdj = new Map<string, string[]>();
  for (const [a, b] of c.wires) {
    directAdj.set(a, [...(directAdj.get(a) ?? []), b]);
    directAdj.set(b, [...(directAdj.get(b) ?? []), a]);
  }
  const partMap = new Map(c.parts.map((p) => [p.id, p]));
  const adj = new Map<
    string,
    { neighbor: string; part: Part | null; myPin: string; theirPin: string }[]
  >();
  for (const [k, list] of directAdj) {
    adj.set(
      k,
      list.map((n) => {
        const [nid, t] = n.split(".");
        return {
          neighbor: n,
          part: partMap.get(nid) ?? null,
          myPin: k,
          theirPin: t ?? "",
        };
      }),
    );
  }

  return {
    netOf: net,
    gndNet,
    vccNet,
    veeNet,
    dcSupplies,
    portJunctions,
    adj,
    netCounts,
  };
}

function rotationFor(k: Kind, horizontal: boolean, aFirst: boolean): number {
  if (k === "R") {
    return horizontal ? (aFirst ? 0 : 180) : aFirst ? 90 : 270;
  }
  return horizontal ? (aFirst ? 270 : 90) : aFirst ? 0 : 180;
}

function hasCoherentHints(c: Circuit): boolean {
  const nonG = c.parts.filter((p) => p.k !== "G");
  if (nonG.length <= 1) return false;
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  const seen = new Set<string>();
  for (const p of nonG) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
    seen.add(p.x + "," + p.y);
  }
  if (maxX - minX < 30 && maxY - minY < 30) return false;
  if (seen.size < Math.ceil(nonG.length * 0.7)) return false;
  return true;
}

type Item =
  | { kind: "part"; id: string; p: Part; hintX: number; hintY: number; anchorX: number; subDx: number }
  | { kind: "port"; id: string; j: { id: string; x: number; y: number }; hintX: number; hintY: number; anchorX: number; subDx: number };

function cluster1D(values: number[], tol: number): number[][] {
  const sorted = [...values].sort((a, b) => a - b);
  const groups: number[][] = [];
  for (const v of sorted) {
    const last = groups.at(-1);
    if (!last || v - last[last.length - 1] > tol) groups.push([v]);
    else last.push(v);
  }
  return groups;
}

function computeTopologicalHints(
  c: Circuit,
  topo: NetTopology,
): { parts: Part[]; ports: Map<string, Point> } {
  const parts = c.parts.map((p) => ({ ...p }));
  const partById = new Map(parts.map((p) => [p.id, p]));
  const rails = new Set<string>(
    [topo.gndNet, topo.vccNet, topo.veeNet].filter((x): x is string => x !== null),
  );

  // Build non-rail signal net graph to compute column depth from input sources.
  const inputs = parts.filter((p) => p.k === "V" && !topo.dcSupplies.has(p.id));
  const netDist = new Map<string, number>();
  const queue: string[] = [];

  for (const src of inputs) {
    for (const t of pins(src)) {
      const n = topo.netOf(src.id + "." + t);
      if (!rails.has(n) && !netDist.has(n)) {
        netDist.set(n, 1);
        queue.push(n);
      }
    }
  }
  if (!queue.length) {
    for (const p of parts) {
      if (p.k === "G" || topo.dcSupplies.has(p.id)) continue;
      for (const t of pins(p)) {
        const n = topo.netOf(p.id + "." + t);
        if (!rails.has(n)) {
          netDist.set(n, 1);
          queue.push(n);
          break;
        }
      }
      if (queue.length) break;
    }
  }

  // BFS across signal components (skipping rails)
  const netToParts = new Map<string, Part[]>();
  for (const p of parts) {
    if (p.k === "G" || topo.dcSupplies.has(p.id)) continue;
    for (const t of pins(p)) {
      const n = topo.netOf(p.id + "." + t);
      if (!rails.has(n)) {
        netToParts.set(n, [...(netToParts.get(n) ?? []), p]);
      }
    }
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const d = netDist.get(cur)!;
    for (const p of netToParts.get(cur) ?? []) {
      const pPins = pins(p);
      if (isThreePin(p.k)) {
        const [top, side, low] = pPins;
        const sideN = topo.netOf(p.id + "." + side);
        const topN = topo.netOf(p.id + "." + top);
        const lowN = topo.netOf(p.id + "." + low);
        if (sideN === cur) {
          for (const out of [topN, lowN]) {
            if (!rails.has(out) && !netDist.has(out)) {
              netDist.set(out, d + 2);
              queue.push(out);
            }
          }
        } else {
          for (const out of [sideN, topN, lowN]) {
            if (!rails.has(out) && !netDist.has(out)) {
              netDist.set(out, d + 1);
              queue.push(out);
            }
          }
        }
      } else {
        for (const t of pPins) {
          const n = topo.netOf(p.id + "." + t);
          if (!rails.has(n) && !netDist.has(n)) {
            netDist.set(n, d + 1);
            queue.push(n);
          }
        }
      }
    }
  }

  // Assign synthetic (x, y, rotation) hints from topological layer
  const colStep = 60;
  const colUsedRows = new Map<number, Set<number>>();
  const reserve = (col: number, row: number) => {
    while ((colUsedRows.get(col) ?? new Set<number>()).has(row)) col++;
    const s = colUsedRows.get(col) ?? new Set<number>();
    s.add(row);
    colUsedRows.set(col, s);
    return col;
  };

  // Place 3-pin devices first so bias/load components align around them.
  const threePinCol = new Map<string, number>();
  for (const p of parts) {
    if (!isThreePin(p.k)) continue;
    p.rotation = 0;
    const [, side] = pins(p);
    const dSide = netDist.get(topo.netOf(p.id + "." + side)) ?? 2;
    const col = reserve(dSide + 1, 155);
    threePinCol.set(p.id, col);
    p.x = 100 + col * colStep;
    p.y = 155;
  }

  for (const src of inputs) {
    const na = topo.netOf(src.id + ".a");
    const nb = topo.netOf(src.id + ".b");
    const aIsGnd = na === topo.gndNet;
    src.rotation = rotationFor("V", false, !aIsGnd);
    const col = reserve(0, 175);
    src.x = 100 + col * colStep;
    src.y = 175;
  }

  const rest = parts.filter(
    (p) => p.k !== "G" && !topo.dcSupplies.has(p.id) && !isThreePin(p.k) && p.k !== "V",
  );
  // Sort so series parts precede shunt parts
  for (const p of rest) {
    const [ta, tb] = pins(p);
    const na = topo.netOf(p.id + "." + ta);
    const nb = topo.netOf(p.id + "." + tb);
    const aRail = rails.has(na);
    const bRail = rails.has(nb);

    // Check direct connection to a 3-pin device's collector/emitter
    let attachedQ: Part | null = null;
    let attachedSide: "top" | "bot" | null = null;
    for (const [myT, myNet] of [
      [ta, na],
      [tb, nb],
    ] as const) {
      for (const q of parts.filter((x) => isThreePin(x.k))) {
        const [top, , low] = pins(q);
        if (topo.netOf(q.id + "." + top) === myNet && (aRail || bRail)) {
          attachedQ = q;
          attachedSide = "top";
        } else if (topo.netOf(q.id + "." + low) === myNet && (aRail || bRail)) {
          attachedQ = q;
          attachedSide = "bot";
        }
      }
      void myT;
    }

    if (attachedQ && attachedSide) {
      const qCol = threePinCol.get(attachedQ.id)!;
      const y = attachedSide === "top" ? 95 : 220;
      const col = reserve(qCol, y);
      const aTop = (attachedSide === "top" && na === topo.vccNet) || (attachedSide === "bot" && nb === topo.gndNet);
      p.rotation = rotationFor(p.k, false, aTop);
      p.x = 100 + col * colStep + (col === qCol ? 8 : 0);
      p.y = y;
      continue;
    }

    if (aRail || bRail) {
      // Vertical rail branch (divider, shunt cap, load resistor)
      const sigNet = aRail ? nb : na;
      const railNet = aRail ? na : nb;
      const d = netDist.get(sigNet) ?? 1;
      const isTop = railNet === topo.vccNet;
      const y = isTop ? 105 : 210;
      const col = reserve(d, y);
      const aTop = (isTop && na === railNet) || (!isTop && nb === railNet);
      p.rotation = rotationFor(p.k, false, aTop);
      p.x = 100 + col * colStep;
      p.y = y;
    } else {
      // Series component between two non-rail signal nets
      const da = netDist.get(na) ?? 1;
      const db = netDist.get(nb) ?? 1;
      const aLeft = da <= db;
      const colBase = Math.min(da, db);
      const y = Math.min(da, db) >= 2 && colBase % 2 === 0 ? 125 : 155;
      const col = reserve(colBase, y);
      p.rotation = rotationFor(p.k, true, aLeft);
      p.x = 100 + col * colStep;
      p.y = y;
    }
  }

  // Fallback for any non-input V not marked dcSupply
  for (const p of parts) {
    if (p.k === "V" && !topo.dcSupplies.has(p.id) && !inputs.includes(p)) {
      p.rotation = 0;
      const col = reserve(1, 155);
      p.x = 100 + col * colStep;
      p.y = 155;
    }
  }

  const ports = new Map<string, Point>();
  const maxX = Math.max(200, ...parts.map((p) => p.x));
  for (const j of c.junctions ?? []) {
    if (!topo.portJunctions.has(j.id)) continue;
    const n = topo.netOf(j.id);
    const y = n === topo.gndNet ? 250 : 125;
    ports.set(j.id, { x: maxX + 50, y });
  }

  void partById;
  return { parts, ports };
}

function layoutParts(c: Circuit): Circuit {
  const topo = analyzeTopology(c);
  const coherent = hasCoherentHints(c);
  const base = coherent
    ? {
        parts: c.parts.map((p) => ({ ...p })),
        ports: new Map(
          (c.junctions ?? [])
            .filter((j) => topo.portJunctions.has(j.id))
            .map((j) => [j.id, { x: j.x, y: j.y }]),
        ),
      }
    : computeTopologicalHints(c, topo);

  const partMap = new Map(base.parts.map((p) => [p.id, p]));
  const items: Item[] = [];

  // Pre-detect vertical top/bottom attachments to 3-pin devices so they share columns cleanly.
  const attachedQ = new Map<
    string,
    { q: Part; side: "top" | "bot"; subDx: number }
  >();
  for (const q of base.parts) {
    if (!isThreePin(q.k)) continue;
    const r = ((q.rotation % 360) + 360) % 360;
    if (r !== 0 && r !== 180) continue;
    const [topPin, , lowPin] = pins(q);
    const subDx = r === 0 ? 14 : -14;
    const topNet = topo.netOf(q.id + "." + topPin);
    const lowNet = topo.netOf(q.id + "." + lowPin);

    for (const p of base.parts) {
      if (
        p === q ||
        p.k === "G" ||
        isThreePin(p.k) ||
        topo.dcSupplies.has(p.id)
      )
        continue;
      const pPins = pins(p);
      if (pPins.length !== 2) continue;
      // Check vertical orientation for R vs others
      const pIsVert =
        p.k === "R" ? p.rotation % 180 !== 0 : p.rotation % 180 === 0;
      if (!pIsVert) continue;
      const pinX = q.x + subDx;
      if (Math.abs(p.x - pinX) > 26 && Math.abs(p.x - q.x) > 26) continue;
      const pNets = pPins.map((t) => topo.netOf(p.id + "." + t));
      if (pNets.includes(topNet) && p.y < q.y) {
        attachedQ.set(p.id, { q, side: "top", subDx });
      } else if (pNets.includes(lowNet) && p.y > q.y) {
        attachedQ.set(p.id, { q, side: "bot", subDx });
      }
    }
  }

  for (const p of base.parts) {
    if (p.k === "G" || topo.dcSupplies.has(p.id)) continue;
    const att = attachedQ.get(p.id);
    items.push({
      kind: "part",
      id: p.id,
      p,
      hintX: p.x,
      hintY: p.y,
      anchorX: att ? att.q.x : p.x,
      subDx: att ? att.subDx : 0,
    });
  }

  for (const j of c.junctions ?? []) {
    if (!topo.portJunctions.has(j.id)) continue;
    const pt = base.ports.get(j.id) ?? { x: j.x, y: j.y };
    items.push({
      kind: "port",
      id: j.id,
      j: { ...j },
      hintX: pt.x,
      hintY: pt.y,
      anchorX: pt.x,
      subDx: 0,
    });
  }

  items.sort((a, b) => a.anchorX - b.anchorX || a.hintY - b.hintY);

  // Group into vertical columns while separating overlapping vertical pairs.
  const columns: Item[][] = [];
  for (const item of items) {
    const col = columns.at(-1);
    if (!col) {
      columns.push([item]);
      continue;
    }
    const anchor = col[0].anchorX;
    const sameKindGroup = col[0].kind === item.kind;
    const closeX = Math.abs(item.anchorX - anchor) <= 28;
    const yCollision = col.some((other) => {
      if (Math.abs(other.hintY - item.hintY) >= 40) return false;
      const attA = other.kind === "part" ? attachedQ.get(other.id) : undefined;
      const attB = item.kind === "part" ? attachedQ.get(item.id) : undefined;
      return !(
        (attA && attA.q.id === item.id) ||
        (attB && attB.q.id === other.id)
      );
    });
    if (sameKindGroup && closeX && !yCollision) {
      col.push(item);
    } else {
      columns.push([item]);
    }
  }

  // Assign clean aligned Y coordinates per item based on schematic role and hint bands.
  const hasBjtStage = base.parts.some((p) => isThreePin(p.k));
  const itemPos = new Map<string, { x: number; y: number }>();

  if (hasBjtStage) {
    // Establish canonical amplifier/transistor horizontal bands.
    const qParts = base.parts.filter((p) => isThreePin(p.k));
    const qGroups = cluster1D(
      qParts.map((p) => p.y),
      35,
    );
    const qMeanY = qGroups.length ? qGroups[0].reduce((a, b) => a + b, 0) / qGroups[0].length : 155;

    const Y_TOP = 140;
    const Y_COUPLE = 200;
    const Y_MID = 260;
    const Y_BOT = 380;
    const Y_GND = 440;

    for (const col of columns) {
      col.sort((a, b) => a.hintY - b.hintY);
      for (const item of col) {
        if (item.kind === "port") {
          const n = topo.netOf(item.id);
          itemPos.set(item.id, {
            x: 0,
            y: n === topo.gndNet ? Y_GND : Y_COUPLE,
          });
          continue;
        }
        const p = item.p;
        if (isThreePin(p.k)) {
          const rowShift = Math.round((p.y - qMeanY) / 40) * 140;
          itemPos.set(item.id, { x: 0, y: Y_MID + rowShift });
          continue;
        }
        const att = attachedQ.get(p.id);
        if (att) {
          const qy =
            itemPos.get(att.q.id)?.y ??
            Y_MID + Math.round((att.q.y - qMeanY) / 40) * 140;
          itemPos.set(item.id, {
            x: 0,
            y: att.side === "top" ? qy - 120 : qy + 120,
          });
          continue;
        }

        const pNets = pins(p).map((t) => topo.netOf(p.id + "." + t));
        const touchesVcc = topo.vccNet !== null && pNets.includes(topo.vccNet);
        const touchesGnd = topo.gndNet !== null && pNets.includes(topo.gndNet);
        const touchesSideQ = qParts.some((q) => {
          const [, side] = pins(q);
          return pNets.includes(topo.netOf(q.id + "." + side));
        });
        const touchesTopQ = qParts.some((q) => {
          const [top] = pins(q);
          return pNets.includes(topo.netOf(q.id + "." + top));
        });
        const touchesBotQ = qParts.some((q) => {
          const [, , low] = pins(q);
          return pNets.includes(topo.netOf(q.id + "." + low));
        });

        let y = Y_MID;
        if (touchesVcc && !touchesGnd) {
          y = Y_TOP;
        } else if (touchesGnd && touchesTopQ) {
          y = round10((Y_COUPLE + Y_GND) / 2);
        } else if (touchesGnd && touchesBotQ) {
          y = Y_BOT;
        } else if (touchesGnd && p.k !== "V") {
          y = Y_BOT;
        } else if (touchesGnd && p.k === "V") {
          // Input source connected to ground on one side: position cleanly so top pin nears signal row
          y = Y_BOT;
        } else if (touchesTopQ && !touchesBotQ) {
          y = Y_COUPLE;
        } else if (touchesSideQ) {
          y = Y_MID;
        } else {
          y = item.hintY < qMeanY - 12 ? Y_COUPLE : item.hintY > qMeanY + 25 ? Y_BOT : Y_MID;
        }
        itemPos.set(item.id, { x: 0, y });
      }
    }
  } else {
    // General non-transistor circuit: cluster hint Y values into clean horizontal rails.
    const yClusters = cluster1D(
      items.map((it) => it.hintY),
      20,
    );
    const bandY = new Map<number, number>();
    let curY = 120;
    for (let idx = 0; idx < yClusters.length; idx++) {
      bandY.set(idx, curY);
      curY += 100;
    }
    for (const item of items) {
      const idx = yClusters.findIndex(
        (g) => item.hintY >= g[0] && item.hintY <= g[g.length - 1],
      );
      itemPos.set(item.id, { x: 0, y: bandY.get(Math.max(0, idx)) ?? 150 });
    }
  }

  // Enforce vertical clearance inside each column (and align horizontal neighbors where possible).
  for (const col of columns) {
    col.sort((a, b) => (itemPos.get(a.id)!.y - itemPos.get(b.id)!.y) || (a.hintY - b.hintY));
    for (let i = 1; i < col.length; i++) {
      const prev = col[i - 1];
      const curr = col[i];
      const py = itemPos.get(prev.id)!.y;
      const cy = itemPos.get(curr.id)!.y;
      const prevMax =
        py + (prev.kind === "part" ? layoutFullBox(prev.p).maxY : 12);
      const currMin =
        cy + (curr.kind === "part" ? layoutFullBox(curr.p).minY : -12);
      const minGap = 24;
      if (prevMax + minGap > currMin) {
        const shift = ceil10(prevMax + minGap - currMin);
        for (let k = i; k < col.length; k++) {
          itemPos.get(col[k].id)!.y += shift;
        }
      }
    }
  }

  // Compute horizontal X coordinate for each column from exact bounding widths.
  const colX: number[] = [];
  let cursorX = 80;
  for (let i = 0; i < columns.length; i++) {
    const col = columns[i];
    let leftExt = 16;
    let rightExt = 16;
    for (const item of col) {
      if (item.kind === "part") {
        const b = layoutFullBox(item.p);
        leftExt = Math.max(leftExt, -(item.subDx + b.minX));
        rightExt = Math.max(rightExt, item.subDx + b.maxX);
        if (c.probe.startsWith(item.id + ".")) {
          const pt = point({ ...item.p, x: item.subDx, y: 0 }, c.probe.split(".")[1]);
          rightExt = Math.max(rightExt, pt.x + 64);
        }
      } else {
        leftExt = Math.max(leftExt, 12);
        rightExt = Math.max(rightExt, c.probe === item.id ? 64 : 14);
      }
    }
    const x = ceil10(cursorX + leftExt);
    colX.push(x);
    for (const item of col) {
      const pos = itemPos.get(item.id)!;
      pos.x = x + item.subDx;
      if (item.kind === "part") {
        item.p.x = pos.x;
        item.p.y = pos.y;
      } else {
        item.j.x = pos.x;
        item.j.y = pos.y;
        base.ports.set(item.id, { x: pos.x, y: pos.y });
      }
    }
    const gutter = col[0].kind === "port" ? 36 : 30;
    cursorX = x + rightExt + gutter;
  }

  // Compute horizontal rail levels (top VCC rail and bottom GND rail).
  const corePlaced = base.parts.filter(
    (p) => p.k !== "G" && !topo.dcSupplies.has(p.id),
  );
  let topPinMin = Infinity;
  let botPinMax = -Infinity;
  for (const p of corePlaced) {
    for (const t of pins(p)) {
      const pt = point(p, t);
      const n = topo.netOf(p.id + "." + t);
      if (n === topo.vccNet) topPinMin = Math.min(topPinMin, pt.y);
      if (n === topo.gndNet) botPinMax = Math.max(botPinMax, pt.y);
    }
  }
  const allMinY = Math.min(...corePlaced.map((p) => p.y + layoutFullBox(p).minY));
  const allMaxY = Math.max(...corePlaced.map((p) => p.y + layoutFullBox(p).maxY));
  const topRailY = round10(
    (Number.isFinite(topPinMin) ? Math.min(topPinMin, allMinY) : allMinY) - 24,
  );
  const gndRailY = round10(
    (Number.isFinite(botPinMax) ? Math.max(botPinMax, allMaxY) : allMaxY) + 24,
  );

  // Align port junctions that sit on the GND rail to gndRailY.
  for (const item of items) {
    if (item.kind === "port" && topo.netOf(item.id) === topo.gndNet) {
      const pos = itemPos.get(item.id)!;
      pos.y = gndRailY;
      base.ports.set(item.id, { x: pos.x, y: gndRailY });
    }
  }

  // Place DC rail supply sources on clean rightmost supply column(s).
  const supplyParts = base.parts.filter((p) => topo.dcSupplies.has(p.id));
  for (const sup of supplyParts) {
    const b = layoutFullBox(sup);
    const supX = ceil10(cursorX + Math.max(24, -b.minX));
    sup.x = supX;
    sup.y = round10((topRailY + gndRailY) / 2);
    cursorX = supX + Math.max(24, b.maxX) + 32;
  }

  // Place Ground symbol(s) cleanly below gndRailY.
  const grounds = base.parts.filter((p) => p.k === "G");
  if (grounds.length) {
    const groundedXs = corePlaced
      .flatMap((p) =>
        pins(p)
          .filter((t) => topo.netOf(p.id + "." + t) === topo.gndNet)
          .map((t) => point(p, t).x),
      );
    const minGX = groundedXs.length ? Math.min(...groundedXs) : 100;
    const maxGX = groundedXs.length ? Math.max(...groundedXs) : 300;
    const midX = round10((minGX + maxGX) / 2);
    // Snap to closest grounded pin X near midpoint for a crisp vertical drop if available.
    const bestX =
      groundedXs.length
        ? groundedXs.reduce((a, b) =>
            Math.abs(b - midX) < Math.abs(a - midX) ? b : a,
          )
        : midX;
    grounds.forEach((g, idx) => {
      g.rotation = 0;
      g.x = round10(bestX + idx * 70);
      g.y = gndRailY + 20;
    });
  }

  // Reposition non-port internal junctions (if any) cleanly.
  const outJunctions = (c.junctions ?? []).map((j) => {
    const portPos = base.ports.get(j.id);
    if (portPos) return { ...j, x: portPos.x, y: portPos.y };
    const neighbors = (topo.adj.get(j.id) ?? []).map((edge) => {
      if (edge.part) {
        const placed = partMap.get(edge.part.id)!;
        return point(placed, edge.theirPin);
      }
      return base.ports.get(edge.neighbor) ?? { x: j.x, y: j.y };
    });
    if (!neighbors.length) return { ...j };
    const n = topo.netOf(j.id);
    const avgX = round10(
      neighbors.reduce((s, p) => s + p.x, 0) / neighbors.length,
    );
    const avgY =
      n === topo.gndNet
        ? gndRailY
        : n === topo.vccNet
          ? topRailY
          : round10(neighbors.reduce((s, p) => s + p.y, 0) / neighbors.length);
    return { ...j, x: avgX, y: avgY };
  });

  // Final pass: verify zero symbol/label overlaps across ALL placed parts (including G & supplies).
  const finalParts = resolveResidualOverlaps(base.parts, topo);

  return routeAllWires(
    {
      ...c,
      parts: finalParts,
      junctions: c.junctions ? outJunctions : undefined,
      wires: c.wires.map(([a, b]) => [a, b] as Wire),
    },
    topo,
    topRailY,
    gndRailY,
  );
}

function resolveResidualOverlaps(parts: Part[], topo: NetTopology): Part[] {
  const placed = parts.map((p) => ({ ...p }));
  for (let pass = 0; pass < 8; pass++) {
    let changed = false;
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        const ba = shiftBox(layoutFullBox(a), a.x, a.y);
        const bb = shiftBox(layoutFullBox(b), b.x, b.y);
        if (!boxesOverlap(ba, bb, 8)) continue;
        changed = true;
        // Prefer pushing grounds down, supplies right, or lesser-aligned part right/down
        if (b.k === "G") {
          b.y = ceil10(ba.maxY + 14 - layoutFullBox(b).minY);
        } else if (a.k === "G") {
          a.y = ceil10(bb.maxY + 14 - layoutFullBox(a).minY);
        } else if (topo.dcSupplies.has(b.id) || a.x <= b.x) {
          b.x = ceil10(ba.maxX + 20 - layoutFullBox(b).minX);
        } else {
          a.x = ceil10(bb.maxX + 20 - layoutFullBox(a).minX);
        }
      }
    }
    if (!changed) break;
  }
  return placed;
}

type GridWireMeta = {
  wire: Wire;
  start: Point;
  end: Point;
  net: string;
  exitA: "H" | "V" | null;
  exitB: "H" | "V" | null;
  len: number;
};

function exitAxis(c: Circuit, key: string): "H" | "V" | null {
  if (!key.includes(".")) return null;
  const [id, t] = key.split(".");
  const p = c.parts.find((x) => x.id === id);
  if (!p || p.k === "G") return null;
  const pt = point(p, t);
  const dx = Math.abs(pt.x - p.x);
  const dy = Math.abs(pt.y - p.y);
  return dx >= dy ? "H" : "V";
}

function exitSign(c: Circuit, key: string): Point | null {
  if (!key.includes(".")) return null;
  const [id, t] = key.split(".");
  const p = c.parts.find((x) => x.id === id);
  if (!p || p.k === "G") return null;
  const pt = point(p, t);
  const dx = pt.x - p.x;
  const dy = pt.y - p.y;
  if (Math.abs(dx) >= Math.abs(dy)) return { x: Math.sign(dx), y: 0 };
  return { x: 0, y: Math.sign(dy) };
}

function pointsClearBoxes(pts: Point[], boxes: Box[]): boolean {
  for (let i = 1; i < pts.length; i++) {
    for (const b of boxes) {
      if (segmentHitsBox(pts[i - 1], pts[i], b)) return false;
    }
  }
  return true;
}

function routeAllWires(
  c: Circuit,
  topo?: NetTopology,
  topRailY?: number,
  gndRailY?: number,
): Circuit {
  const analysis = topo ?? analyzeTopology(c);
  const innerBoxes = c.parts.map((p) => ({
    id: p.id,
    inner: shiftBox(partGeometry(p).innerBox, p.x, p.y),
    label: shiftBox(layoutFullBox(p), p.x, p.y),
  }));

  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const p of c.parts) {
    const b = shiftBox(layoutFullBox(p), p.x, p.y);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }
  for (const j of c.junctions ?? []) {
    minX = Math.min(minX, j.x);
    minY = Math.min(minY, j.y);
    maxX = Math.max(maxX, j.x);
    maxY = Math.max(maxY, j.y);
  }
  const boundMinX = floor10(minX - 60);
  const boundMaxX = ceil10(maxX + 60);
  const boundMinY = floor10(minY - 60);
  const boundMaxY = ceil10(maxY + 60);

  const metas: GridWireMeta[] = c.wires.map((wire) => {
    const start = terminalPos(c, wire[0]);
    const end = terminalPos(c, wire[1]);
    return {
      wire,
      start,
      end,
      net: analysis.netOf(wire[0]),
      exitA: exitAxis(c, wire[0]),
      exitB: exitAxis(c, wire[1]),
      len: Math.abs(start.x - end.x) + Math.abs(start.y - end.y),
    };
  });

  // Route short/signal wires before long rail wires so signal pins stay crisp.
  const order = metas
    .map((m, i) => ({ m, i }))
    .sort((a, b) => {
      const aRail =
        a.m.net === analysis.gndNet ||
        a.m.net === analysis.vccNet ||
        a.m.net === analysis.veeNet;
      const bRail =
        b.m.net === analysis.gndNet ||
        b.m.net === analysis.vccNet ||
        b.m.net === analysis.veeNet;
      if (aRail !== bRail) return aRail ? 1 : -1;
      return a.m.len - b.m.len;
    });

  const placedSegments: { net: string; a: Point; b: Point }[] = [];
  const routes = new Array<WireRoute>(c.wires.length);

  for (const { m, i } of order) {
    const partA = m.wire[0].split(".")[0];
    const partB = m.wire[1].split(".")[0];
    const obstacles = innerBoxes.map((b) =>
      b.id === partA || b.id === partB
        ? b.inner
        : {
            minX: b.inner.minX - 4,
            minY: b.inner.minY - 4,
            maxX: b.inner.maxX + 4,
            maxY: b.inner.maxY + 4,
          },
    );
    const labelObstacles = innerBoxes
      .filter((b) => b.id !== partA && b.id !== partB)
      .map((b) => b.label);

    const route = findBestWireRoute(
      c,
      m,
      analysis,
      obstacles,
      labelObstacles,
      placedSegments,
      boundMinX,
      boundMaxX,
      boundMinY,
      boundMaxY,
      topRailY,
      gndRailY,
    );
    routes[i] = route;
    const pts = wirePoints(m.start, m.end, route);
    for (let k = 1; k < pts.length; k++) {
      placedSegments.push({ net: m.net, a: pts[k - 1], b: pts[k] });
    }
  }

  return {
    ...c,
    wires: c.wires.map(([a, b], i) => [a, b, routes[i]] as Wire),
  };
}

function floor10(v: number) {
  return Math.floor(v / 10) * 10;
}

function scorePath(
  c: Circuit,
  m: GridWireMeta,
  pts: Point[],
  labelObstacles: Box[],
  placedSegments: { net: string; a: Point; b: Point }[],
): number {
  let score = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    score += Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    for (const lb of labelObstacles) {
      if (segmentHitsBox(a, b, lb)) score += 350;
    }
    for (const seg of placedSegments) {
      const sameNet = seg.net === m.net;
      const h1 = a.y === b.y;
      const h2 = seg.a.y === seg.b.y;
      if (h1 === h2) {
        if (h1 && a.y === seg.a.y) {
          const ov =
            Math.min(Math.max(a.x, b.x), Math.max(seg.a.x, seg.b.x)) -
            Math.max(Math.min(a.x, b.x), Math.min(seg.a.x, seg.b.x));
          if (ov > 0) score += sameNet ? -ov * 0.25 : 900 + ov * 4;
        } else if (!h1 && a.x === seg.a.x) {
          const ov =
            Math.min(Math.max(a.y, b.y), Math.max(seg.a.y, seg.b.y)) -
            Math.max(Math.min(a.y, b.y), Math.min(seg.a.y, seg.b.y));
          if (ov > 0) score += sameNet ? -ov * 0.25 : 900 + ov * 4;
        }
      } else if (!sameNet) {
        const horiz = h1 ? [a, b] : [seg.a, seg.b];
        const vert = h1 ? [seg.a, seg.b] : [a, b];
        const hx1 = Math.min(horiz[0].x, horiz[1].x);
        const hx2 = Math.max(horiz[0].x, horiz[1].x);
        const vy1 = Math.min(vert[0].y, vert[1].y);
        const vy2 = Math.max(vert[0].y, vert[1].y);
        if (
          vert[0].x > hx1 &&
          vert[0].x < hx2 &&
          horiz[0].y > vy1 &&
          horiz[0].y < vy2
        ) {
          score += 40;
        }
      }
    }
  }
  // Penalize bends
  score += Math.max(0, pts.length - 2) * 35;

  // Prefer exiting/entering pins outward rather than turning immediately inward
  if (pts.length >= 2) {
    const sA = exitSign(c, m.wire[0]);
    if (sA) {
      const dx = Math.sign(pts[1].x - pts[0].x);
      const dy = Math.sign(pts[1].y - pts[0].y);
      if (dx === -sA.x && dy === -sA.y) score += 160;
      else if (dx !== sA.x || dy !== sA.y) score += 20;
    }
    const sB = exitSign(c, m.wire[1]);
    if (sB) {
      const n = pts.length;
      const dx = Math.sign(pts[n - 2].x - pts[n - 1].x);
      const dy = Math.sign(pts[n - 2].y - pts[n - 1].y);
      if (dx === -sB.x && dy === -sB.y) score += 160;
      else if (dx !== sB.x || dy !== sB.y) score += 20;
    }
  }
  return score;
}

function findBestWireRoute(
  c: Circuit,
  m: GridWireMeta,
  analysis: NetTopology,
  obstacles: Box[],
  labelObstacles: Box[],
  placedSegments: { net: string; a: Point; b: Point }[],
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  topRailY?: number,
  gndRailY?: number,
): WireRoute {
  const candidates: WireRoute[] = [];

  // Shared bus candidate for rail nets (produces crisp aligned horizontal buses).
  if (m.net === analysis.gndNet && gndRailY !== undefined) {
    const pts = wirePoints(m.start, m.end, {
      horizontalFirst: false,
      tracks: [gndRailY],
    });
    if (pointsClearBoxes(pts, obstacles)) {
      return { horizontalFirst: false, tracks: [gndRailY] };
    }
  }
  if (m.net === analysis.vccNet && topRailY !== undefined) {
    const pts = wirePoints(m.start, m.end, {
      horizontalFirst: false,
      tracks: [topRailY],
    });
    if (pointsClearBoxes(pts, obstacles)) {
      return { horizontalFirst: false, tracks: [topRailY] };
    }
  }

  // 0/1-bend candidates
  candidates.push({ horizontalFirst: m.exitA !== "V", tracks: [] });
  candidates.push({ horizontalFirst: m.exitA === "V", tracks: [] });

  // 2-bend Z candidates
  const midX = round10((m.start.x + m.end.x) / 2);
  const midY = round10((m.start.y + m.end.y) / 2);
  for (const x of [midX, round10(m.start.x + 20), round10(m.start.x - 20), round10(m.end.x + 20), round10(m.end.x - 20)]) {
    candidates.push({ horizontalFirst: true, tracks: [x] });
  }
  for (const y of [midY, round10(m.start.y + 20), round10(m.start.y - 20), round10(m.end.y + 20), round10(m.end.y - 20)]) {
    candidates.push({ horizontalFirst: false, tracks: [y] });
  }

  let best: { route: WireRoute; score: number } | null = null;
  for (const cand of candidates) {
    const pts = wirePoints(m.start, m.end, cand);
    if (!pointsClearBoxes(pts, obstacles)) continue;
    const sc = scorePath(c, m, pts, labelObstacles, placedSegments);
    if (!best || sc < best.score) best = { route: cand, score: sc };
  }

  if (best && best.score < m.len + 260) {
    return best.route;
  }

  // Fallback to pin-augmented orthogonal A* around all symbols & labels.
  const astarPts = astarRoute(
    m,
    obstacles,
    labelObstacles,
    placedSegments,
    minX,
    maxX,
    minY,
    maxY,
  );
  if (astarPts && astarPts.length >= 2) {
    return routeFromPoints(astarPts);
  }
  return best?.route ?? { horizontalFirst: m.exitA !== "V", tracks: [] };
}

function astarRoute(
  m: GridWireMeta,
  obstacles: Box[],
  labelObstacles: Box[],
  placedSegments: { net: string; a: Point; b: Point }[],
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
): Point[] | null {
  const winMinX = Math.max(minX, floor10(Math.min(m.start.x, m.end.x) - 240));
  const winMaxX = Math.min(maxX, ceil10(Math.max(m.start.x, m.end.x) + 240));
  const winMinY = Math.max(minY, floor10(Math.min(m.start.y, m.end.y) - 240));
  const winMaxY = Math.min(maxY, ceil10(Math.max(m.start.y, m.end.y) + 240));
  const xSet = new Set<number>([m.start.x, m.end.x]);
  const ySet = new Set<number>([m.start.y, m.end.y]);
  for (let x = winMinX; x <= winMaxX; x += 10) xSet.add(x);
  for (let y = winMinY; y <= winMaxY; y += 10) ySet.add(y);
  const xs = [...xSet].sort((a, b) => a - b);
  const ys = [...ySet].sort((a, b) => a - b);

  const nx = xs.length;
  const ny = ys.length;
  const sx = xs.indexOf(m.start.x);
  const sy = ys.indexOf(m.start.y);
  const gx = xs.indexOf(m.end.x);
  const gy = ys.indexOf(m.end.y);
  if (sx < 0 || sy < 0 || gx < 0 || gy < 0) return null;

  // State index: ((yi * nx + xi) << 1) | dir (0 = horizontal incoming, 1 = vertical incoming)
  const total = nx * ny * 2;
  const gScore = new Float64Array(total).fill(Infinity);
  const parent = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);

  // Min-heap of [f, state]
  const heapF: number[] = [];
  const heapS: number[] = [];
  const push = (f: number, s: number) => {
    let i = heapF.length;
    heapF.push(f);
    heapS.push(s);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapF[p] <= heapF[i]) break;
      [heapF[p], heapF[i]] = [heapF[i], heapF[p]];
      [heapS[p], heapS[i]] = [heapS[i], heapS[p]];
      i = p;
    }
  };
  const pop = (): number => {
    const top = heapS[0];
    const lf = heapF.pop()!;
    const ls = heapS.pop()!;
    if (heapF.length) {
      heapF[0] = lf;
      heapS[0] = ls;
      let i = 0;
      const n = heapF.length;
      while (true) {
        let best = i;
        const l = 2 * i + 1;
        const r = l + 1;
        if (l < n && heapF[l] < heapF[best]) best = l;
        if (r < n && heapF[r] < heapF[best]) best = r;
        if (best === i) break;
        [heapF[i], heapF[best]] = [heapF[best], heapF[i]];
        [heapS[i], heapS[best]] = [heapS[best], heapS[i]];
        i = best;
      }
    }
    return top;
  };

  const startState0 = (sy * nx + sx) << 1;
  const startState1 = startState0 | 1;
  const h0 = Math.abs(m.start.x - m.end.x) + Math.abs(m.start.y - m.end.y);
  gScore[startState0] = m.exitA === "V" ? 25 : 0;
  gScore[startState1] = m.exitA === "H" ? 25 : 0;
  push(gScore[startState0] + h0, startState0);
  push(gScore[startState1] + h0, startState1);

  const dirs: [number, number, number][] = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 1],
    [0, -1, 1],
  ];

  let goalState = -1;
  let steps = 0;
  const maxSteps = 25000;

  while (heapF.length && steps++ < maxSteps) {
    const cur = pop();
    if (closed[cur]) continue;
    closed[cur] = 1;

    const dir = cur & 1;
    const cell = cur >> 1;
    const xi = cell % nx;
    const yi = (cell / nx) | 0;
    if (xi === gx && yi === gy) {
      goalState = cur;
      break;
    }

    const pA: Point = { x: xs[xi], y: ys[yi] };
    for (const [dx, dy, ndir] of dirs) {
      const nxi = xi + dx;
      const nyi = yi + dy;
      if (nxi < 0 || nxi >= nx || nyi < 0 || nyi >= ny) continue;
      const pB: Point = { x: xs[nxi], y: ys[nyi] };
      if (!pointsClearBoxes([pA, pB], obstacles)) continue;

      let stepCost = Math.abs(pB.x - pA.x) + Math.abs(pB.y - pA.y);
      if (ndir !== dir) stepCost += 35;

      for (const lb of labelObstacles) {
        if (segmentHitsBox(pA, pB, lb)) stepCost += 200;
      }
      for (const seg of placedSegments) {
        const sameNet = seg.net === m.net;
        const sh = seg.a.y === seg.b.y;
        const nh = ndir === 0;
        if (sh === nh) {
          if (nh && pA.y === seg.a.y) {
            const ov =
              Math.min(Math.max(pA.x, pB.x), Math.max(seg.a.x, seg.b.x)) -
              Math.max(Math.min(pA.x, pB.x), Math.min(seg.a.x, seg.b.x));
            if (ov > 0) stepCost += sameNet ? 0 : 400;
          } else if (!nh && pA.x === seg.a.x) {
            const ov =
              Math.min(Math.max(pA.y, pB.y), Math.max(seg.a.y, seg.b.y)) -
              Math.max(Math.min(pA.y, pB.y), Math.min(seg.a.y, seg.b.y));
            if (ov > 0) stepCost += sameNet ? 0 : 400;
          }
        } else if (!sameNet) {
          const horiz = nh ? [pA, pB] : [seg.a, seg.b];
          const vert = nh ? [seg.a, seg.b] : [pA, pB];
          if (
            vert[0].x > Math.min(horiz[0].x, horiz[1].x) &&
            vert[0].x < Math.max(horiz[0].x, horiz[1].x) &&
            horiz[0].y > Math.min(vert[0].y, vert[1].y) &&
            horiz[0].y < Math.max(vert[0].y, vert[1].y)
          ) {
            stepCost += 25;
          }
        }
      }

      const nextState = ((nyi * nx + nxi) << 1) | ndir;
      if (closed[nextState]) continue;
      const ng = gScore[cur] + stepCost;
      if (ng < gScore[nextState]) {
        gScore[nextState] = ng;
        parent[nextState] = cur;
        const h = Math.abs(pB.x - m.end.x) + Math.abs(pB.y - m.end.y);
        push(ng + h, nextState);
      }
    }
  }

  if (goalState < 0) return null;
  const rev: Point[] = [];
  let cur = goalState;
  while (cur >= 0) {
    const cell = cur >> 1;
    const xi = cell % nx;
    const yi = (cell / nx) | 0;
    rev.push({ x: xs[xi], y: ys[yi] });
    cur = parent[cur];
  }
  return rev.reverse();
}

/**
 * Cleanly arrange parts and route wires for an uploaded circuit if it has
 * overlapping symbols/labels or wires cutting through symbols.
 */
export function tidyCircuit(c: Circuit): Circuit {
  const mode = needsLayout(c);
  if (mode === "none") return c;
  if (mode === "routes") return routeAllWires(c);
  return layoutParts(c);
}


// Only auto-arrange imported, unrouted diagrams. Preserve manual tracks.
export function displayCircuit(c: Circuit): Circuit {
  if (c.wires.some(w=>w[2])) return c;
  return splitBranches(spaceImport(c));
}

function spaceImport(c: Circuit): Circuit {
  let moved = false;
  // Open space between crowded rows or columns, keeping aligned terminals together.
  const parts = c.parts.map(p=>({...p}));
  const junctions = c.junctions?.map(j=>({...j}));
  const nodes = [...parts, ...(junctions ?? [])];
  for (let i=0; i<parts.length; i++) {
    for (const b of parts.slice(i+1)) {
      const a = parts[i];
      const A = shiftBox(layoutFullBox(a),a.x,a.y);
      const B = shiftBox(layoutFullBox(b),b.x,b.y);
      if (!boxesOverlap(A,B,10)) continue;
      const axis = Math.abs(a.x-b.x) >= Math.abs(a.y-b.y) ? "x" : "y";
      if (a[axis]===b[axis]) return tidyCircuit(c);
      const [lo,hi] = a[axis]<b[axis] ? [A,B] : [B,A];
      const shift = ceil10(16+(axis==="x" ? lo.maxX-hi.minX : lo.maxY-hi.minY));
      moved = true;
      const middle = (a[axis]+b[axis])/2;
      for (const n of nodes) if (n[axis]>middle) n[axis]+=shift;
    }
  }
  if (!moved) return tidyCircuit(c);
  const spaced = {...c,parts,junctions};
  return needsLayout(spaced)==="full" ? tidyCircuit(c) : routeAllWires(spaced);
}


// Convert a pin-to-pin tree into one editable trunk per net after spacing.
// Existing junctions and manually drawn routes already express user intent.
function splitBranches(c: Circuit): Circuit {
  const {net} = buildNets(c,false);
  const groups = new Map<string,Wire[]>();
  for (const wire of c.wires) {
    const key=net(wire[0]);
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key)!.push(wire);
  }
  const junctions=[...(c.junctions??[])];
  const ids=new Set(junctions.map(j=>j.id));
  const wires: Wire[]=[];
  const boxes=c.parts.map(p=>shiftBox(partGeometry(p).innerBox,p.x,p.y));
  const occupied=new Map<string,Point[][]>();
  for (const [key,group] of groups) occupied.set(key,group.map(w=>wirePathPoints(c,w)));
  let next=1, extra=0;
  for (const [key,group] of groups) {
    const keys=[...new Set(group.flatMap(([a,b])=>[a,b]))];
    if (keys.length<3 || keys.some(k=>!k.includes(".")) || group.length!==keys.length-1) {
      wires.push(...group); continue;
    }
    const contacts=keys.map(id=>({
      id,...terminalPos(c,id),exit:exitSign(c,id),
      ground:c.parts.some(p=>p.k==="G" && id===p.id+".a")
    }));
    // Snap a nearby ground symbol to the vertical drop so all four arms
    // share a single tap. Never snap an unrelated terminal into the net.
    const ground=contacts.find(p=>p.ground);
    const candidates=ground ? contacts.filter(p=>!p.ground && p.exit?.y===1 &&
      p.y<ground.y-16 && Math.abs(ground.x-p.x)<=16) : [];
    const aligned=candidates.length===1 ? candidates[0] : undefined;
    if (ground && aligned) ground.x=aligned.x;
    const foreign=[...occupied].filter(([k])=>k!==key).flatMap(([,paths])=>paths);
    const plan=planBranches(contacts,16,(a,b)=>{
      if (boxes.some(box=>segmentHitsBox(a,b,box))) return Infinity;
      let score=0;
      for (const path of foreign) for (let i=1;i<path.length;i++) {
        const u=path[i-1],v=path[i];
        const dx=Math.min(Math.max(a.x,b.x),Math.max(u.x,v.x))-Math.max(Math.min(a.x,b.x),Math.min(u.x,v.x));
        const dy=Math.min(Math.max(a.y,b.y),Math.max(u.y,v.y))-Math.max(Math.min(a.y,b.y),Math.min(u.y,v.y));
        if (dx<0 || dy<0) continue;
        // Reject shared tracks and apparent T joins. A true pass-through
        // crossing is allowed but has a higher cost than a clear path.
        if (dx>0 || dy>0 || [a,b].some(p=>p.x>=Math.min(u.x,v.x) && p.x<=Math.max(u.x,v.x)
            && p.y>=Math.min(u.y,v.y) && p.y<=Math.max(u.y,v.y))) return Infinity;
        score+=80;
      }
      return score;
    });
    if (!plan || c.wires.length+extra+plan.taps.length>300 || junctions.length+plan.taps.length>300) {
      wires.push(...group); continue;
    }
    occupied.set(key,plan.branches.map(edge=>edge.points));
    if (ground && aligned) {
      c={...c,parts:c.parts.map(p=>p.id+".a"===ground.id ? {...p,x:ground.x} : p)};
    }
    const names=new Map<string,string>();
    for (const tap of plan.taps) {
      while (ids.has("J"+next)) next++;
      const id="J"+next++;
      ids.add(id);
      names.set(tap.id,id);
      junctions.push({id,x:tap.x,y:tap.y});
    }
    extra+=plan.taps.length;
    for (const edge of plan.branches) {
      wires.push([names.get(edge.from)??edge.from,names.get(edge.to)??edge.to,routeFromPoints(edge.points)]);
    }
  }
  return {...c,wires,junctions};
}


// A reflection changes pin positions, never their electrical identities.
export function mirrorPart(c: Circuit,id: string): Circuit {
  const part=c.parts.find(p=>p.id===id);
  if (!part || !isThreePin(part.k)) return c;
  const reflected={...part,mirrored:!part.mirrored};
  const next={...c,parts:c.parts.map(p=>p===part?reflected:p)};
  const moved=new Set(pins(part).filter(t=>{
    const a=point(part,t), b=point(reflected,t);
    return a.x!==b.x || a.y!==b.y;
  }).map(t=>id+"."+t));
  if (!c.wires.some(([a,b])=>moved.has(a)||moved.has(b))) return next;
  const routed=routeAllWires(next);
  return {...next,wires:c.wires.map((w,i)=>moved.has(w[0])||moved.has(w[1])?routed.wires[i]:w)};
}
