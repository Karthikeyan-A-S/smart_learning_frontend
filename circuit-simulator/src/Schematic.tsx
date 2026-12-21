import { useEffect, useRef, useState } from "react";
import { isDevice, isMos, isScr, deviceNames } from "./semiconductors";
import {
  Circuit,
  Kind,
  Part,
  Wire,
  point,
  pins,
  fmt,
  units,
  mirrorScale, isBjt,
  isMeter,
  kinds,
} from "./circuit";
import { moveSegment, wirePoints, type Point, type WireRoute } from "./routing";
import { branchCircuit, hitWire, type WireHit } from "./branches";
import {
  MAX_ZOOM,
  MIN_ZOOM,
  VIEW_H,
  VIEW_W,
  defaultHorizontalFirst,
  partGeometry,
} from "./layout";
function sourceValueLabel(p: Part) {
  if (p.bias === undefined) return fmt(p.value, "V");
  if (p.bias !== 0 && p.value !== 0)
    return `${fmt(p.bias, "V")} DC + ${fmt(p.value, "V")}`;
  if (p.value !== 0) return fmt(p.value, "V");
  return `${fmt(p.bias, "V")} DC`;
}
export function SymbolShape({
  kind,
  closed = false,
  rotation = 0,
}: {
  kind: Kind;
  closed?: boolean;
  rotation?: number;
}) {
  return (
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {kind==="JFET" || kind==="PJFET" ? <>
        <path d="M14 -36V-14H0V14H14V36 M-36 0H0"/>
        <path fill="currentColor" d={kind==="JFET"?"M-2 0l-8 -4v8Z":"M-12 0l8 -4v8Z"}/>
      </> : kind==="UJT" ? <path d="M14 -36V-14H0V14H14V36 M-36 0H-16L0 10M-9 10H0L-4 2"/>
      : kind==="OpAmp" ? <path d="M-36 0H-20L12 -20V20L-20 0 M14 -36V-11H12 M14 36V11H12 M0 -9H7 M0 9H7 M3.5 5.5V12.5"/>
      : kind==="L" ? <path d="M0 -36V-20 a5 5 0 0 1 0 10 a5 5 0 0 1 0 10 a5 5 0 0 1 0 10 a5 5 0 0 1 0 10 V36"/>
      : kind==="I" ? <><circle r="18"/><path d="M0 -36V-18 M0 18V36 M0 -11V11 L-5 4 M0 11L5 4"/></>
      : kind==="Switch" ? <><path d={closed?"M0 -36V36":"M0 -36V-12 M0 36V12 L-15 -10"}/><circle cy="-12" r="2"/><circle cy="12" r="2"/></>
      : kind==="Rheostat" ? <path d="M0 -36V-21l-6 3 12 6 -12 6 12 6 -12 6 12 6 -12 6 6 3V36 M-15 14L15 -14H6 M15 -14V-5"/>
      : isMos(kind) ? (
        <>
          <path d="M-36 0H-10 M-10 -14V14 M-4 -15v8m0 4v6m0 4v8 M-4 -12H14V-36 M-4 12H14V36 M14 12V0H2" />
          <path
            fill="currentColor"
            d={kind === "NMOS" ? "M0 0l7 -4v8Z" : "M12 0l-7 -4v8Z"}
          />
        </>
      ) : isScr(kind) ? (
        <path d="M14 -36V-12 M2 -12H26L14 9Z M2 9H26 M14 9V36 M7 9L-6 0H-36" />
      ) : isDevice(kind) ? (
        <>
          <path d="M0 -36V-12 M-12 -12H12L0 8Z M-12 8H12 M0 8V36" />
          {kind === "Zener" && <path d="M-12 8v-5m24 5v5" />}
          {kind === "Schottky" && <path d="M-12 8v-6h4m20 6v6h-4" />}
          {kind === "LED" && (
            <path d="M11 -8l10 -10m-5 0h5v5m-7 11l10 -10m-5 0h5v5" />
          )}
        </>
      ) : isBjt(kind) ? (
        <>
          <circle r="23" />
          <path d="M-36 0H-8 M-8 -15V15 M-8 -8L14 -23V-36 M-8 8L14 23V36" />
          <path
            fill="currentColor"
            strokeWidth="1"
            d={kind === "NPN" ? "M12 22L3 20L7 14Z" : "M-3 11L6 13L2 19Z"}
          />
        </>
      ) : kind === "R" ? (
        <path d="M-36 0h10l4 -7 7 14 7 -14 7 14 7 -14 7 14 7 -14 4 7h12" />
      ) : kind === "C" ? (
        <path d="M0 -36v30m-14 0h28m-28 12h28M0 6v30" />
      ) : kind === "G" ? (
        <path d="M0 0v10m-14 0h28m-23 6h18m-13 6h8" />
      ) : isMeter(kind) ? (
        <>
          <path d="M0 -36v16m0 40v16" />
          <circle r="20" />
          <path strokeWidth="1.8" d="M6 -27h5m-2.5 -2.5v5M6 27h5" />
          <text
            x="0"
            y="5.5"
            textAnchor="middle"
            fill="currentColor"
            stroke="none"
            fontSize="16"
            fontWeight="700"
            fontFamily="var(--mono)"
            transform={rotation ? `rotate(${-rotation})` : undefined}
          >
            {kind === "VM" ? "V" : "A"}
          </text>
        </>
      ) : (
        <>
          <path d="M0 -36v16m0 40v16" />
          <circle r="20" />
          <path d="M-5 -7H5m-5 -5v10m-4 12h8" />
        </>
      )}
    </g>
  );
}
type Props = {
  c: Circuit;
  sel: string;
  tool: string;
  zoom: number;
  pan: Point;
  onViewChange: (zoom: number, pan: Point) => void;
  choose: (id: string) => void;
  edit: (next: Circuit) => void;
  add: (k: Kind, x: number, y: number) => void;
  setTool: (t: string) => void;
  message: (s: string) => void;
  readings?: Record<string, number>;
};
export default function Schematic({
  c,
  sel,
  tool,
  zoom,
  pan,
  onViewChange,
  choose,
  edit,
  add,
  setTool,
  message,
  readings,
}: Props) {
  const svg = useRef<SVGSVGElement>(null),
    stage = useRef<SVGGElement>(null);
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  const viewChangeRef = useRef(onViewChange);
  zoomRef.current = zoom;
  panRef.current = pan;
  viewChangeRef.current = onViewChange;
  const [drag, setDrag] = useState<{
    id: string;
    x: number;
    y: number;
    dx: number;
    dy: number;
  } | null>(null);
  const [first, setFirst] = useState("");
  const [targetWire, setTargetWire] = useState("");
  const [choices, setChoices] = useState<WireHit[]>([]);
  const [routing, setRouting] = useState<{
    wire: Wire;
    points: Point[];
    segment: number;
    origin: Point;
    delta: number;
  } | null>(null);
  const activeWire = c.wires.find(([a, b]) => a + "-" + b === targetWire);
  function saveRoute(wire: Wire, route: WireRoute) {
    if (route.tracks.length > 512) {
      message("This wire has reached its bend limit.");
      return;
    }
    edit({
      ...c,
      wires: c.wires.map((w) => (w === wire ? [w[0], w[1], route] : w)),
    });
  }
  function dragOffset(x: number, y: number) {
    if (!routing) return 0;
    const { points, segment, origin } = routing;
    const axis = points[segment].y === points[segment + 1].y ? "y" : "x";
    return Math.round((coord(x, y)[axis] - origin[axis]) / 10) * 10;
  }
  const panning = useRef<{
    x: number;
    y: number;
    px: number;
    py: number;
  } | null>(null);
  useEffect(() => {
    setFirst("");
    setChoices([]);
  }, [tool, c]);
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const ctm = el.getScreenCTM();
      if (!ctm) return;
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
        ctm.inverse(),
      );
      const curZoom = zoomRef.current;
      const curPan = panRef.current;
      const rawDy =
        e.deltaMode === 1
          ? e.deltaY * 16
          : e.deltaMode === 2
            ? e.deltaY * 240
            : e.deltaY;
      const dy = Math.max(-300, Math.min(300, rawDy));
      if (!dy) return;
      const nextZoom = Math.max(
        MIN_ZOOM,
        Math.min(MAX_ZOOM, curZoom * Math.exp(-dy * 0.0012)),
      );
      if (nextZoom === curZoom) return;
      const ratio = nextZoom / curZoom;
      const cx = VIEW_W / 2;
      const cy = VIEW_H / 2;
      const nextPan = {
        x: p.x - cx - ratio * (p.x - cx - curPan.x),
        y: p.y - cy - ratio * (p.y - cy - curPan.y),
      };
      zoomRef.current = nextZoom;
      panRef.current = nextPan;
      viewChangeRef.current(nextZoom, nextPan);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);
  const coord = (x: number, y: number, local = true) => {
    const q = new DOMPoint(x, y);
    return q.matrixTransform(
      (local ? stage.current : svg.current)!.getScreenCTM()!.inverse(),
    );
  };
  const shown = c.parts.map((p) =>
    drag?.id === p.id ? { ...p, x: drag.x, y: drag.y } : p,
  );
  function terminal(key: string) {
    if (tool === "probe") {
      edit({ ...c, probe: key });
      setTool("select");
      return;
    }
    if (tool !== "wire") {
      choose(key.split(".")[0]);
      return;
    }
    if (!first) {
      setFirst(key);
      message("Choose a terminal or click the wire to branch from.");
      return;
    }
    if (
      first !== key &&
      !c.wires.some((a) => a.includes(key) && a.includes(first))
    )
      edit({ ...c, wires: [...c.wires, [first, key]] });
    setFirst("");
    message("Wire tool ready.");
  }
  const pos = (key: string) => {
    const junction = c.junctions?.find((j) => j.id === key);
    if (junction) return junction;
    const [id, t] = key.split(".");
    return point(
      shown.find((p) => p.id === id)!,
      t,
    );
  };
  function wirePath(w: Wire) {
    const a = pos(w[0]);
    const b = pos(w[1]);
    const route =
      routing?.wire === w && routing.delta
        ? moveSegment(routing.points, routing.segment, routing.delta)
        : (w[2] ?? {
            horizontalFirst: defaultHorizontalFirst(shown, w, a, b),
            tracks: [],
          });
    return wirePoints(a, b, route);
  }
  function finishBranch(hit: WireHit) {
    edit(branchCircuit(c, first, hit));
    setChoices([]);
    setFirst("");
  }
  function targetBranch(clientX: number, clientY: number) {
    const cursor = coord(clientX, clientY);
    const hits = c.wires
      .map((w) => hitWire(w, wirePath(w), cursor, 7))
      .filter((h): h is WireHit => h !== null);
    if (hits.length === 1) finishBranch(hits[0]);
    else setChoices(hits);
  }
  function dropAt(k: Kind, x: number, y: number) {
    const q = coord(x, y);
    add(k, Math.round(q.x / 10) * 10, Math.round(q.y / 10) * 10);
  }
  return (
    <>
      {tool === "route" && (
        <select
          className="wire-picker"
          aria-label="Wire to adjust"
          value={activeWire ? targetWire : ""}
          onChange={(e) => setTargetWire(e.target.value)}
        >
          <option value="">All wires</option>
          {c.wires.map(([a, b]) => (
            <option key={a + "-" + b} value={a + "-" + b}>
              {a} ↔ {b}
            </option>
          ))}
        </select>
      )}
      {choices.length > 1 && (
        <select
          className="wire-picker"
          aria-label="Choose branch wire"
          value=""
          onChange={(e) => finishBranch(choices[Number(e.target.value)])}
        >
          <option disabled value="">
            Choose the wire to join
          </option>
          {choices.map((h, i) => (
            <option key={i} value={i}>
              {h.wire[0]} ↔ {h.wire[1]}
            </option>
          ))}
        </select>
      )}
      <svg
        className={"schematic " + tool}
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        ref={svg}
        role="img"
        aria-label="Interactive circuit schematic"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const k = e.dataTransfer.getData("part") as Kind;
          if (kinds.includes(k)) dropAt(k, e.clientX, e.clientY);
        }}
        onPointerDown={(e) => {
          if (tool === "pan" || e.button === 1) {
            if (e.button === 1) e.preventDefault();
            const q = coord(e.clientX, e.clientY, false);
            panning.current = { ...q.toJSON(), px: pan.x, py: pan.y };
            e.currentTarget.setPointerCapture(e.pointerId);
          }
        }}
        onPointerMove={(e) => {
          if (routing) {
            setRouting({ ...routing, delta: dragOffset(e.clientX, e.clientY) });
            return;
          }
          if (panning.current) {
            const q = coord(e.clientX, e.clientY, false),
              a = panning.current;
            const nextPan = { x: a.px + q.x - a.x, y: a.py + q.y - a.y };
            panRef.current = nextPan;
            onViewChange(zoomRef.current, nextPan);
          }
          if (!drag) return;
          const q = coord(e.clientX, e.clientY);
          setDrag({
            ...drag,
            x: Math.round((q.x - drag.dx) / 10) * 10,
            y: Math.round((q.y - drag.dy) / 10) * 10,
          });
        }}
        onPointerUp={(e) => {
          if (routing) {
            const delta = dragOffset(e.clientX, e.clientY);
            if (delta)
              saveRoute(
                routing.wire,
                moveSegment(routing.points, routing.segment, delta),
              );
            setRouting(null);
            return;
          }
          panning.current = null;
          if (!drag) return;
          const old = c.parts.find((p) => p.id === drag.id)!;
          if (old.x !== drag.x || old.y !== drag.y)
            edit({ ...c, parts: shown });
          setDrag(null);
        }}
        onPointerCancel={() => {
          setRouting(null);
          setDrag(null);
          panning.current = null;
        }}
      >
        <g
          ref={stage}
          transform={`translate(${VIEW_W / 2 + pan.x} ${VIEW_H / 2 + pan.y}) scale(${zoom}) translate(${-VIEW_W / 2} ${-VIEW_H / 2})`}
        >
          {c.wires.map((wire) => {
            const [a, b] = wire;
            const points = wirePath(wire);
            const d = points
              .map((p, i) => (i ? "L" : "M") + p.x + " " + p.y)
              .join(" ");
            const adjustable =
              tool === "select" ||
              (tool === "route" && (!activeWire || activeWire === wire));
            return (
              <g key={a + "-" + b}>
                <path
                  d={d}
                  className={
                    "conductor" +
                    (tool === "route" && activeWire && wire !== activeWire
                      ? " muted-wire"
                      : "")
                  }
                />
                {tool === "wire" && first && (
                  <path
                    className="wirehit"
                    d={d}
                    aria-label={"Branch to " + a + " ↔ " + b}
                    onClick={(e) => targetBranch(e.clientX, e.clientY)}
                  >
                    <title>
                      Branch to {a} ↔ {b}
                    </title>
                  </path>
                )}
                {adjustable &&
                  points.slice(1).map((end, i) => {
                    const begin = points[i],
                      horizontal = begin.y === end.y;
                    return (
                      <g key={i} className="wire-segment">
                        {tool === "route" && (
                          <circle
                            className="wire-grip"
                            r="3.5"
                            cx={(begin.x + end.x) / 2}
                            cy={(begin.y + end.y) / 2}
                          />
                        )}
                        <line
                          x1={begin.x}
                          y1={begin.y}
                          x2={end.x}
                          y2={end.y}
                          className={
                            "segment-hit " +
                            (horizontal ? "horizontal" : "vertical")
                          }
                          aria-label={a + " to " + b + ", segment " + (i + 1)}
                          tabIndex={tool === "route" ? 0 : undefined}
                          onKeyDown={(e) => {
                            const minus = horizontal ? "ArrowUp" : "ArrowLeft",
                              plus = horizontal ? "ArrowDown" : "ArrowRight";
                            if (e.key !== minus && e.key !== plus) return;
                            e.preventDefault();
                            saveRoute(
                              wire,
                              moveSegment(
                                points,
                                i,
                                e.key === minus ? -10 : 10,
                              ),
                            );
                          }}
                          onPointerDown={(e) => {
                            if (e.button !== 0) return;
                            e.stopPropagation();
                            svg.current!.setPointerCapture(e.pointerId);
                            setRouting({
                              wire,
                              points,
                              segment: i,
                              origin: coord(e.clientX, e.clientY),
                              delta: 0,
                            });
                          }}
                        />
                      </g>
                    );
                  })}
                {tool === "erase" && (
                  <path
                    d={d}
                    className="wirehit"
                    onClick={() =>
                      edit({
                        ...c,
                        wires: c.wires.filter((w) => w[0] !== a || w[1] !== b),
                      })
                    }
                  />
                )}
              </g>
            );
          })}
          {c.junctions
            ?.filter((j) => c.wires.some((w) => w[0] === j.id || w[1] === j.id))
            .map((j) => (
              <g key={j.id} className="pin" onClick={() => terminal(j.id)}>
                <title>{j.id}</title>
                <circle cx={j.x} cy={j.y} r="7" fill="transparent" />
                <circle cx={j.x} cy={j.y} r="4" fill="#186957" />
              </g>
            ))}
          {shown.map((p) => (
            <g key={p.id} transform={`translate(${p.x} ${p.y})`}>
              <g
                transform={`rotate(${p.rotation}) scale(${mirrorScale(p).sx} ${mirrorScale(p).sy})`}
                className={"part " + (sel === p.id ? "selected" : "")}
                onPointerDown={(e) => {
                  if (tool === "current" && p.k !== "G") {
                    choose(p.id);
                    if (!c.currents?.includes(p.id))
                      edit({ ...c, currents: [...(c.currents ?? []), p.id] });
                    return;
                  }
                  if (tool !== "select") return;
                  e.stopPropagation();
                  choose(p.id);
                  svg.current!.setPointerCapture(e.pointerId);
                  const q = coord(e.clientX, e.clientY);
                  setDrag({
                    id: p.id,
                    x: p.x,
                    y: p.y,
                    dx: q.x - p.x,
                    dy: q.y - p.y,
                  });
                }}
              >
                <rect
                  className="part-hit"
                  x={p.k === "R" ? -39 : -23}
                  y={p.k === "G" ? -4 : p.k === "R" ? -16 : -34}
                  width={p.k === "R" ? 78 : 46}
                  height={p.k === "G" ? 32 : p.k === "R" ? 32 : 68}
                  rx="5"
                />
                <SymbolShape kind={p.k} closed={p.k==="Switch" && p.value===1} rotation={p.rotation} />
              </g>
              {(() => {
                const { label } = partGeometry(p);
                return (
                  <>
                    <text
                      className="designator"
                      textAnchor={label.anchor}
                      x={label.x}
                      y={label.y1}
                    >
                      {p.k === "G" ? "GND" : p.id}
                      {c.currents?.includes(p.id) ? " Ⓘ" : ""}
                    </text>
                    {p.k !== "G" && (
                      <text
                        className={
                          "partvalue" +
                          (isMeter(p.k) &&
                          readings &&
                          p.id in readings &&
                          Number.isFinite(readings[p.id])
                            ? " meter-value"
                            : "")
                        }
                        textAnchor={label.anchor}
                        x={label.x}
                        y={label.y2}
                      >
                        {isDevice(p.k)
                          ? p.k==="Switch" ? (p.value?"Closed":"Open") : ["L","I","Rheostat"].includes(p.k) ? fmt(p.value,units[p.k]) : deviceNames[p.k]
                          : isBjt(p.k)
                            ? "β " + p.value
                            : p.k === "V"
                              ? sourceValueLabel(p)
                              : isMeter(p.k)
                                ? readings &&
                                  p.id in readings &&
                                  Number.isFinite(readings[p.id])
                                  ? fmt(readings[p.id], units[p.k])
                                  : "—"
                                : fmt(p.value, units[p.k])}
                      </text>
                    )}
                  </>
                );
              })()}
            </g>
          ))}
          {shown.flatMap((p) =>
            pins(p).map((t) => {
              const pt = point(p, t),
                key = p.id + "." + t,
                showLabel =
                  isDevice(p.k) ||
                  isBjt(p.k) ||
                  (isMeter(p.k) &&
                    (sel === p.id ||
                      tool === "wire" ||
                      tool === "probe" ||
                      tool === "current")) ||
                  tool === "current" ||
                  c.currents?.includes(p.id);
              return (
                <g key={key}>
                  <g
                    aria-label={"Terminal " + key}
                    transform={`translate(${pt.x} ${pt.y})`}
                    onClick={() => terminal(key)}
                    className={
                      "pin" +
                      (first === key && tool === "wire" ? " pin-active" : "") +
                      (key === c.probe ? " pin-probed" : "")
                    }
                  >
                    <circle r="10" fill="transparent" />
                    <circle
                      className="pin-ring"
                      r={tool === "wire" || tool === "probe" ? 8 : 5.5}
                      fill="none"
                      stroke="transparent"
                      pointerEvents="none"
                    />
                    <circle
                      className="pin-dot"
                      r={tool === "wire" || tool === "probe" ? 4.5 : 2.8}
                      fill={
                        first === key && tool === "wire" ? "#e39819" : "#27786f"
                      }
                    />
                  </g>
                  {(showLabel || key === c.probe) && (
                    <g
                      transform={`translate(${pt.x} ${pt.y})`}
                      pointerEvents="none"
                    >
                      {showLabel && (
                        <text x="6" y="-5" className="terminal-label">
                          {isMeter(p.k) ? (t === "a" ? "a (+)" : "b (−)") : t}
                        </text>
                      )}
                      {key === c.probe && (
                        <>
                          <path d="M0 0l15 -13h9" fill="none" stroke="#198673" />
                          <text x="27" y="-9" className="probe-tag">
                            Vout
                          </text>
                        </>
                      )}
                    </g>
                  )}
                </g>
              );
            }),
          )}
        </g>
      </svg>
    </>
  );
}
