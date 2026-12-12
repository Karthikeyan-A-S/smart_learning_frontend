import type { Circuit, Wire } from "./circuit";
import { routeFromPoints, type Point } from "./routing";

export type WireHit = {
  wire: Wire;
  points: Point[];
  segment: number;
  point: Point;
};

export function hitWire(
  wire: Wire,
  points: Point[],
  cursor: Point,
  tolerance: number,
): WireHit | null {
  let best: WireHit | null = null,
    distance = tolerance;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    const clamp = (v: number, min: number, max: number) =>
      Math.max(Math.min(min, max), Math.min(Math.max(min, max), v));
    const point = {
      x: clamp(cursor.x, a.x, b.x),
      y: clamp(cursor.y, a.y, b.y),
    };
    const d = Math.hypot(cursor.x - point.x, cursor.y - point.y);
    if (d <= distance) {
      best = { wire, points, segment: i - 1, point };
      distance = d;
    }
  }
  return best;
}

export function branchCircuit(c: Circuit, from: string, hit: WireHit): Circuit {
  const { wire, points, segment, point } = hit;
  const junctions = c.junctions ?? [];
  const ends = [points[0], points[points.length - 1]];
  const endpoint = ends.findIndex((p) => p.x === point.x && p.y === point.y);
  if (endpoint >= 0) {
    const to = wire[endpoint] as string;
    if (
      from === to ||
      c.wires.some(
        ([a, b]) => (a === from && b === to) || (a === to && b === from),
      )
    )
      return c;
    return { ...c, wires: [...c.wires, [from, to]] };
  }
  let n = 1;
  while (junctions.some((j) => j.id === "J" + n)) n++;
  const id = "J" + n;
  const halves: Wire[] = [
    [wire[0], id, routeFromPoints([...points.slice(0, segment + 1), point])],
    [id, wire[1], routeFromPoints([point, ...points.slice(segment + 1)])],
  ];
  return {
    ...c,
    junctions: [...junctions, { id, ...point }],
    wires: [...c.wires.flatMap((w) => (w === wire ? halves : [w])), [from, id]],
  };
}
