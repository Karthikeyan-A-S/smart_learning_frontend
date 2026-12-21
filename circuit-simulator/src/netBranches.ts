import type { Point } from "./routing";

export type Contact = Point & { id: string; ground?: boolean; exit?: Point | null };
type Branch = { from: string; to: string; points: Point[] };
type Plan = { branches: Branch[]; taps: Contact[]; cost: number };

// Each invocation sees exactly one electrical net. A geometric intersection
// with another net can never introduce a connection.
export function planBranches(pins: Contact[], gap: number,
  penalty: (a: Point,b: Point)=>number = ()=>0): Plan | undefined {
  if (pins.length < 2) return;
  let best: Plan | undefined;
  for (const along of ["x","y"] as const) {
    const across = along==="x" ? "y" : "x";
    const ordered = [...pins].sort((a,b)=>a[along]-b[along]);
    if (ordered[0][along]===ordered.at(-1)![along]) continue;
    const ground = pins.find(p=>p.ground);
    const coords = pins.map(p=>p[across]).sort((a,b)=>a-b);
    const levels = new Set([coords[Math.floor(coords.length/2)], coords[0], coords.at(-1)!]);
    if (ground && along==="x") levels.add(ground.y-gap);
    if (pins.length<=12) for (const n of coords) levels.add(n);
    for (const level of levels) {
      const taps: Contact[] = [], branches: Branch[] = [];
      let cost = ground ? (along==="x" && level===ground.y-gap ? 0 : 8*gap) : 0;
      // Keep the return rail clear of pins so a branch dot remains distinct.
      if (ground && along==="x" && pins.some(p=>!p.ground && Math.abs(p.y-level)<gap))
        cost+=gap*pins.length;
      let previous: Contact | undefined;
      let bend: Point | undefined;
      const add = (a:Contact,b:Contact,...via:Point[]) => {
        const points = [a,...via,b];
        for (let i=1;i<points.length;i++) {
          const u=points[i-1],v=points[i];
          cost+=Math.abs(u.x-v.x)+Math.abs(u.y-v.y)+penalty(u,v);
        }
        for (const [p,q] of [[a,points[1]],[b,points.at(-2)!]] as const) {
          if (!p.exit) continue;
          const dot=(q.x-p.x)*p.exit.x+(q.y-p.y)*p.exit.y;
          if (dot<0) cost=Infinity;
          if (dot===0) cost+=gap*3;
        }
        branches.push({from:a.id,to:b.id,points});
      };
      for (let i=0;i<ordered.length;) {
        const start=i, at=ordered[i][along];
        while (i<ordered.length && ordered[i][along]===at) i++;
        const group=ordered.slice(start,i);
        const on=group.filter(p=>p[across]===level);
        const drops=group.filter(p=>p[across]!==level);
        // Two pins on the same side of one tap would retrace a segment.
        if (on.length>1 || new Set(drops.map(p=>Math.sign(p[across]-level))).size!==drops.length) {
          cost=Infinity; break;
        }
        const pos=along==="x" ? {x:at,y:level} : {x:level,y:at};
        const end=start===0 || i===ordered.length;
        let node=on[0];
        const corner=!node && end && drops.length===1;
        if (corner) node=drops[0];
        else if (!node) {
          node={...pos,id:"@"+taps.length};
          taps.push(node);
        }
        if (previous) {
          add(previous,node,...(bend?[bend]:[]),...(corner?[pos]:[]));
        }
        if (!corner) for (const pin of drops) add(pin,node);
        previous=node;
        bend=corner?pos:undefined;
      }
      if (Number.isFinite(cost) && branches.length===pins.length+taps.length-1 &&
          (!best || cost<best.cost)) best={branches,taps,cost};
    }
  }
  return best;
}
