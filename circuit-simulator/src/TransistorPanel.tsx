import { useState } from "react";
import { fmt, isBjt, type Circuit, type Part } from "./circuit";
import { biasRegion, type Curve, type Load } from "./bjt";

type Line = { points: number[][]; color: string; dashed?: boolean };
const colors = ["#9aaab3", "#67a5a0", "#197e76", "#4675a9", "#526195"];
function Plot({
  lines,
  dot,
  xLabel,
  yLabel,
  onPick,
}: {
  lines: Line[];
  dot: number[] | null;
  xLabel: string;
  yLabel: string;
  onPick?: (x: number) => void;
}) {
  const xs = lines.flatMap((l) => l.points.map((p) => p[0])),
    ys = lines.flatMap((l) => l.points.map((p) => p[1]));
  const x0 = Math.min(0, ...xs, dot?.[0] ?? 0),
    x1 = Math.max(0, ...xs, dot?.[0] ?? 0);
  const y0 = Math.min(0, ...ys, dot?.[1] ?? 0),
    y1 = Math.max(0, ...ys, dot?.[1] ?? 0);
  const x = (v: number) => 82 + ((v - x0) / (x1 - x0 || 1)) * 505,
    y = (v: number) => 177 - ((v - y0) / (y1 - y0 || 1)) * 145;
  return (
    <svg
      className="bjt-plot"
      viewBox="0 0 620 222"
      role="img"
      aria-label={yLabel + " versus " + xLabel}
      onClick={(e) => {
        const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
          e.currentTarget.getScreenCTM()!.inverse(),
        );
        onPick?.(x0 + ((pt.x - 82) / 505) * (x1 - x0));
      }}
    >
      <text x="10" y="17">
        {yLabel}
      </text>
      <text x="335" y="216" textAnchor="middle">
        {xLabel}
      </text>
      {[0, 1, 2, 3, 4].map((i) => {
        const f = i / 4,
          xx = 82 + 505 * f,
          yy = 177 - 145 * f;
        return (
          <g key={i}>
            <path className="chartgrid" d={`M82 ${yy}H587 M${xx} 32V177`} />
            <text textAnchor="middle" x={xx} y="196">
              {fmt(x0 + f * (x1 - x0), "V")}
            </text>
            <text textAnchor="end" x="74" y={yy + 4}>
              {fmt(y0 + f * (y1 - y0), "A")}
            </text>
          </g>
        );
      })}
      {lines.map((l, i) => (
        <polyline
          key={i}
          points={l.points.map((p) => x(p[0]) + "," + y(p[1])).join(" ")}
          fill="none"
          stroke={l.color}
          strokeWidth="2"
          strokeDasharray={l.dashed ? "6 4" : undefined}
        />
      ))}
      {dot && (
        <g aria-label={onPick?"Selected sweep sample":"Q-point"}>
          <title>{onPick?"Sweep sample":"Q-point"} · {fmt(dot[0],"V")} · {fmt(dot[1],"A")}</title>
          <path
            d={`M82 ${y(dot[1])}H${x(dot[0])}V177`}
            fill="none"
            stroke="#8c55a3"
            strokeDasharray="3 3"
          />
          <circle
            cx={x(dot[0])}
            cy={y(dot[1])}
            r="6"
            fill="#8045a4"
            stroke="white"
            strokeWidth="2"
          />
        </g>
      )}
    </svg>
  );
}
function Readings({ row, q }: { row: number[]; q: Part }) {
  const [, vce, vbe, ic, ib, ie] = row;
  return (
    <section className="bias-readings">
      <h3>
        {q.id} · {biasRegion(row, q)}
      </h3>
      <dl>
        {[
          ["VCE", fmt(vce, "V")],
          ["IC", fmt(ic, "A")],
          ["IB", fmt(ib, "A")],
          ["IE", fmt(ie, "A")],
          ["VBE", fmt(vbe, "V")],
          ["VCB", fmt(vce - vbe, "V")],
          ["Device power", fmt(vce * ic + vbe * ib, "W")],
          ["Nominal β", String(q.value)],
          [
            "Measured IC / IB",
            Math.abs(ib) > 1e-9 ? Number((ic / ib).toPrecision(4)) : "—",
          ],
        ].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <small>
        Terminal currents are positive into the device. Region estimates use
        0.45 V of forward junction bias.
      </small>
    </section>
  );
}
export default function TransistorPanel({
  c,
  edit,
  q,
  rows,
  curves,
  load,
  dc,
  status,
}: {
  c: Circuit;
  edit: (c: Circuit) => void;
  q: Part;
  rows: number[][];
  curves: Curve[];
  load: Load | null;
  dc: boolean;
  status: string;
}) {
  const [magnitude, setMagnitude] = useState(false),
    [sample, selectSample] = useState<number | null>(null);
  const sources = c.parts.filter((p) => p.k === "V"),
    source = sources.find((p) => p.id === c.dcSource) ?? sources[0];
  const range = c.dcRange ?? [0, source?.bias && source.bias < 0 ? -5 : 5];
  const index = sample === null ? null : Math.min(rows.length - 1, sample);
  const row = dc ? (index === null ? undefined : rows[index]) : rows[0]?.map(v=>Math.abs(v)<1e-18?0:v);
  const steps=sources.filter(p=>(!p.drive || p.drive==="step") && p.value!==0 && !p.bias);
  const xy = (x: number, y: number) =>
    magnitude ? [Math.abs(x), Math.abs(y)] : [x, y];
  const lines: Line[] = dc
    ? [{ points: rows.map((r) => [r[0], r[3]]), color: colors[2] }]
    : curves.map((g, i) => ({
        points: g.points.map((p) => xy(p[0], p[1])),
        color: colors[i],
      }));
  if (!dc && load)
    lines.push({
      points: [xy(0, load.v / load.r), xy(load.v, 0)],
      color: "#bf7118",
      dashed: true,
    });
  return (
    <section className="bjt-panel">
      <div className="bias-controls">
        <label>
          Transistor{" "}
          <select
            value={q.id}
            onChange={(e) => edit({ ...c, transistor: e.target.value })}
          >
            {c.parts
              .filter((p) => isBjt(p.k))
              .map((p) => (
                <option key={p.id}>{p.id}</option>
              ))}
          </select>
        </label>
        {!dc && steps.length>0 && <>
          <span>{steps.map(p=>p.id).join(", ")} at 0 V DC. Step amplitudes only affect waveforms.</span>
          <button className="secondary" title="Move these step amplitudes to DC bias and set their amplitudes to zero"
            onClick={()=>edit({...c,parts:c.parts.map(p=>steps.includes(p)?{...p,bias:p.value,value:0}:p)})}>
            Convert steps to DC
          </button>
        </>}
        {dc ? (
          <>
            <label>
              Sweep source{" "}
              <select
                value={source?.id ?? ""}
                onChange={(e) => {
                  const v = sources.find((p) => p.id === e.target.value)!;
                  edit({
                    ...c,
                    dcSource: v.id,
                    dcRange: [0, (v.bias || 1) * 2],
                  });
                  selectSample(null);
                }}
              >
                {sources.map((p) => (
                  <option key={p.id}>{p.id}</option>
                ))}
              </select>
            </label>
            {["Start (V)", "Stop (V)"].map((name, i) => (
              <label key={name}>
                {name}{" "}
                <input
                  aria-label={name}
                  type="number"
                  step="any"
                  defaultValue={range[i]}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                  onBlur={(e) => {
                    const v = e.target.valueAsNumber;
                    if (
                      Number.isFinite(v) &&
                      v !== range[1 - i] &&
                      v !== range[i]
                    ) {
                      const next: [number, number] = [range[0], range[1]];
                      next[i] = v;
                      edit({ ...c, dcRange: next });
                    } else e.target.value = String(range[i]);
                  }}
                />
              </label>
            ))}
          </>
        ) : (
          <label>
            <input
              type="checkbox"
              checked={magnitude}
              onChange={(e) => setMagnitude(e.target.checked)}
            />{" "}
            Magnitude axes
          </label>
        )}
      </div>
      {rows.length ? (
        <div className="bias-grid">
          <div>
            <Plot
              lines={lines}
              dot={row ? (dc ? [row[0], row[3]] : xy(row[1], row[3])) : null}
              xLabel={
                dc
                  ? (source?.id ?? "Source") + " sweep (V)"
                  : magnitude
                    ? "|VCE| (V)"
                    : "VCE (V)"
              }
              yLabel={magnitude && !dc ? "|IC| (A)" : "IC (A)"}
              onPick={
                dc
                  ? (v) => {
                      let i = 0;
                      rows.forEach((r, j) => {
                        if (Math.abs(r[0] - v) < Math.abs(rows[i][0] - v))
                          i = j;
                      });
                      selectSample(i);
                    }
                  : undefined
              }
            />
            {dc ? (
              <div className="bias-preview">
                <label>
                  Preview sweep point{" "}
                  <input
                    type="range"
                    min={0}
                    max={rows.length - 1}
                    value={index ?? 0}
                    onChange={(e) => selectSample(Number(e.target.value))}
                  />
                </label>
                <span>
                  {row ? fmt(row[0], "V") : "Select a point on the curve"}
                </span>
                <button
                  className="secondary"
                  disabled={!row}
                  onClick={() =>
                    row &&
                    source &&
                    edit({
                      ...c,
                      parts: c.parts.map((p) =>
                        p.id === source.id ? { ...p, bias: row[0] } : p,
                      ),
                    })
                  }
                >
                  Use this bias
                </button>
              </div>
            ) : (
              <div className="curve-key">
                {row && <strong style={{color:"#713694"}}>Q · VCE {fmt(row[1],"V")} · IC {fmt(row[3],"A")}</strong>}
                {curves.map((g, i) => (
                  <span key={i}>
                    <i style={{ background: colors[i] }} />
                    IB {fmt(g.ib, "A")}
                  </span>
                ))}
                <span>
                  {load
                    ? "Dashed line · DC load line"
                    : "Load line available for a grounded emitter with a single collector resistor to a DC supply."}
                </span>
              </div>
            )}
          </div>
          {row ? (
            <Readings q={q} row={row} />
          ) : (
            <p className="properties">
              Select a DC sweep point to preview its operating region.
            </p>
          )}
        </div>
      ) : (
        <div className="empty">{status}</div>
      )}
    </section>
  );
}
