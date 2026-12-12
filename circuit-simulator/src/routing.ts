export type Point = { x: number; y: number };
// Each interior vertical segment stores its x, each horizontal segment its y.
// Endpoint coordinates always come from the live component terminals.
export type WireRoute = { horizontalFirst: boolean; tracks: number[] };

function simplify(points: Point[]): Point[] {
  const result: Point[] = [];
  for (const p of points) {
    const last = result.at(-1),
      before = result.at(-2);
    if (last && last.x === p.x && last.y === p.y) continue;
    if (
      before &&
      last &&
      ((before.x === last.x && last.x === p.x) ||
        (before.y === last.y && last.y === p.y))
    )
      result.pop();
    const tail = result.at(-1);
    if (!tail || tail.x !== p.x || tail.y !== p.y) result.push(p);
  }
  return result;
}

export function wirePoints(
  start: Point,
  end: Point,
  route: WireRoute,
): Point[] {
  const points = [start];
  let p = start,
    horizontal = route.horizontalFirst;
  for (const coordinate of route.tracks) {
    p = horizontal ? { x: coordinate, y: p.y } : { x: p.x, y: coordinate };
    points.push(p);
    horizontal = !horizontal;
  }
  points.push(horizontal ? { x: end.x, y: p.y } : { x: p.x, y: end.y }, end);
  return simplify(points);
}

export function moveSegment(
  points: Point[],
  index: number,
  delta: number,
): WireRoute {
  const moved = points.map((p) => ({ ...p }));
  const axis = points[index].y === points[index + 1].y ? "y" : "x";
  moved[index][axis] += delta;
  moved[index + 1][axis] += delta;
  return routeFromPoints([points[0], ...moved, points[points.length - 1]]);
}

export function routeFromPoints(points: Point[]): WireRoute {
  const path = simplify(points);
  return {
    horizontalFirst: path[0].y === path[1]?.y,
    tracks: path
      .slice(1, -2)
      .map((p, i) => (p.x === path[i + 2].x ? p.x : p.y)),
  };
}
