import { useEffect, useRef, useState } from "react";
import { fmt } from "./circuit";

export type Rows = number[][];
export type Trace = {
  name: string;
  unit: string;
  color: string;
  dashed?: boolean;
};

export function cutoffHz(rows: Rows, passband: number) {
  const threshold = 20 * Math.log10(passband / Math.SQRT2);
  for (let i = 1; i < rows.length; i++) {
    const [f0, g0] = rows[i - 1],
      [f1, g1] = rows[i];
    if (g0 >= threshold && g1 <= threshold && g1 < g0)
      return f0 * Math.pow(f1 / f0, (threshold - g0) / (g1 - g0));
  }
  return null;
}

export default function Waveform({
  rows,
  traces,
  ac = false,
  marker = null,
}: {
  rows: Rows;
  traces: Trace[];
  ac?: boolean;
  marker?: number | null;
}) {
  const [hidden, setHidden] = useState<string[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [box, setBox] = useState({ w: 870, h: 190 });
  useEffect(() => {
    const el = svgRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 40 && r.height > 40) {
        setBox({ w: Math.round(r.width), h: Math.round(r.height) });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const visible = traces
    .map((trace, i) => ({ ...trace, column: i + 1 }))
    .filter((t) => !hidden.includes(t.name));
  const units = [...new Set(traces.map((t) => t.unit))];
  const ranges = units.map((unit) => {
    let min = 0,
      max = 0;
    for (const t of visible.filter((t) => t.unit === unit))
      for (const row of rows) {
        const v = row[t.column];
        if (Number.isFinite(v)) {
          min = Math.min(min, v);
          max = Math.max(max, v);
        }
      }
    return { unit, min, max: max === min ? min + 1 : max };
  });
  function label(v: number, u: string) {
    return Number.isFinite(v)
      ? u === "dB" || u === "°"
        ? Number(v.toFixed(2)) + " " + u
        : fmt(v, u)
      : "—";
  }
  const ticks = [0, 1, 2, 3, 4, 5];
  const maxChars = (r?: { unit: string; min: number; max: number }) =>
    r
      ? Math.max(
          ...ticks.map(
            (i) => label(r.min + (i / 5) * (r.max - r.min), r.unit).length,
          ),
        )
      : 0;
  const leftPad = ranges.length
    ? Math.min(138, Math.max(78, Math.ceil(maxChars(ranges[0]) * 7.5) + 18))
    : 28;
  const rightPad =
    ranges.length > 1
      ? Math.min(138, Math.max(78, Math.ceil(maxChars(ranges[1]) * 7.5) + 18))
      : 28;
  const left = leftPad;
  const right = Math.max(left + 80, box.w - rightPad);
  const top = 16;
  const bottom = Math.max(top + 48, box.h - 28);
  const start = ac ? rows[0][0] : 0,
    end = rows[rows.length - 1][0];
  const x = (v: number) =>
    left +
    (right - left) *
      (ac
        ? Math.log(v / start) / Math.log(end / start)
        : (v - start) / (end - start));
  const fromFraction = (t: number) =>
    ac ? start * Math.pow(end / start, t) : start + (end - start) * t;
  function ordinate(v: number, unit: string) {
    const r = ranges.find((r) => r.unit === unit)!;
    return bottom - ((bottom - top) * (v - r.min)) / (r.max - r.min);
  }
  const sample =
    cursor === null ? null : rows[Math.min(cursor, rows.length - 1)];
  return (
    <>
      <div className="chart-legend">
        <div>
          {traces.map((t) => (
            <button
              key={t.name}
              title={t.name}
              aria-pressed={!hidden.includes(t.name)}
              onClick={() =>
                setHidden(
                  hidden.includes(t.name)
                    ? hidden.filter((n) => n !== t.name)
                    : [...hidden, t.name],
                )
              }
            >
              <i
                className="line"
                style={{
                  color: t.color,
                  borderTopStyle: t.dashed ? "dashed" : "solid",
                }}
              />
              {t.name}
            </button>
          ))}
        </div>
      </div>
      <svg
        ref={svgRef}
        className="wave"
        viewBox={`0 0 ${box.w} ${box.h}`}
        role="slider"
        tabIndex={0}
        aria-label={ac ? "Frequency cursor" : "Waveform time cursor"}
        aria-valuemin={start}
        aria-valuemax={end}
        aria-valuenow={sample?.[0] ?? start}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            setCursor(
              Math.max(
                0,
                Math.min(
                  rows.length - 1,
                  (cursor ?? 0) + (e.key === "ArrowLeft" ? -1 : 1),
                ),
              ),
            );
          }
        }}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const f = Math.max(
            0,
            Math.min(
              1,
              (((e.clientX - rect.left) / rect.width) * box.w - left) /
                (right - left),
            ),
          );
          const v = fromFraction(f);
          let i = rows.findIndex((r) => r[0] >= v);
          if (i < 0) i = rows.length - 1;
          if (i > 0 && v - rows[i - 1][0] < rows[i][0] - v) i--;
          setCursor(i);
        }}
      >
        {ticks.map((i) => {
          const f = i / 5,
            xx = left + (right - left) * f,
            yy = bottom - (bottom - top) * f;
          return (
            <g key={i}>
              <path
                d={`M${left} ${yy}H${right} M${xx} ${top}V${bottom}`}
                className="chartgrid"
              />
              {ranges.map((r, j) => (
                <text
                  key={r.unit}
                  x={j ? right + 8 : left - 8}
                  y={yy + 4}
                  textAnchor={j ? "start" : "end"}
                >
                  {label(r.min + f * (r.max - r.min), r.unit)}
                </text>
              ))}
              <text x={xx} y={bottom + 18} textAnchor="middle">
                {fmt(fromFraction(f), ac ? "Hz" : "s")}
              </text>
            </g>
          );
        })}
        {visible.map((t) => {
          let continuous = false;
          const path = rows
            .map((r) => {
              if (!Number.isFinite(r[t.column])) {
                continuous = false;
                return "";
              }
              const cmd = continuous ? "L" : "M";
              continuous = true;
              return (
                cmd +
                x(r[0]).toFixed(2) +
                " " +
                ordinate(r[t.column], t.unit).toFixed(2)
              );
            })
            .join(" ");
          return (
            <path
              key={t.name}
              d={path}
              className="trace"
              style={{
                stroke: t.color,
                strokeDasharray: t.dashed ? "5 3" : undefined,
              }}
            />
          );
        })}
        {marker !== null && (
          <path
            d={`M${x(marker)} ${top}V${bottom}`}
            stroke="#ac680f"
            strokeWidth="2"
            strokeDasharray="5 3"
          />
        )}
        {sample && (
          <path
            d={`M${x(sample[0])} ${top}V${bottom}`}
            stroke="#63757b"
            strokeDasharray="2 3"
          />
        )}
      </svg>
      <div className="readout">
        {sample
          ? [
              fmt(sample[0], ac ? "Hz" : "s"),
              ...visible.map(
                (t) => t.name + " " + label(sample[t.column], t.unit),
              ),
            ].join(" · ")
          : "Move the cursor over the plot to measure."}
      </div>
    </>
  );
}
