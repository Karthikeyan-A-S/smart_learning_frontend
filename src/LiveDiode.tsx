import React, { useEffect, useState } from 'react'
import { sweep } from './diode'
import TourArt from './TourArt'

export default function LiveDiode() {
  const [r, setR] = useState(1000)
  const [index, setIndex] = useState(100)
  const [attempt, retry] = useState(0)
  const [result, setResult] = useState<{ r: number; rows?: number[][]; error?: boolean }>()

  useEffect(() => {
    let worker: Worker | undefined
    const fail = () => {
      worker?.terminate()
      setResult({ r, error: true })
    }
    const timer = setTimeout(() => {
      try {
        worker = new Worker(new URL('../circuit-simulator/src/simulation.worker.ts', import.meta.url), {
          type: 'module'
        })
        worker.onerror = fail
        worker.onmessage = ({ data }) => {
          clearTimeout(timeout)
          worker?.terminate()
          if (
            data.rows?.length !== 101 ||
            !data.rows.every((row: number[], i: number) => Number.isFinite(row[2]) && Math.abs(row[1] - i / 20) < 0.00001)
          ) {
            return fail()
          }
          setResult({ r, rows: data.rows })
        }
        worker.postMessage({ deck: sweep(r) })
      } catch {
        fail()
      }
    }, 120)
    const timeout = setTimeout(fail, 25000)
    return () => {
      clearTimeout(timer)
      clearTimeout(timeout)
      worker?.terminate()
    }
  }, [r, attempt])

  const rows = result?.r === r ? result.rows : undefined
  const v = index / 20
  const current = (row: number[]) => Math.max(0, ((row[1] - row[2]) * 1000) / r)
  const max = rows ? Math.ceil(current(rows[100])) : 1
  const x = (row: number[]) => 66 + row[2] * 660
  const y = (row: number[]) => 172 - (current(row) * 140) / max
  const point = rows?.[index]
  const ma = point ? current(point) : 0
  const vd = point ? Math.abs(point[2]) : undefined
  const kneeX = 66 + 0.7 * 660

  return (
    <div className="tour-demo">
      <div className="tour-demo-schematic">
        <TourArt step={8} progress={1} v={v} r={r} vd={vd} ma={ma} />
        <div className="tour-readout" role="status">
          {point ? (
            <>
              <span>D1 &nbsp; {Math.abs(point[2]).toFixed(3)} V</span>
              <strong>{ma.toFixed(3)} mA</strong>
              <span>R1 &nbsp; {Math.max(0, v - Math.abs(point[2])).toFixed(2)} V</span>
            </>
          ) : result?.r === r && result.error ? (
            <button
              type="button"
              onClick={() => {
                setResult(undefined)
                retry(attempt + 1)
              }}
            >
              Solver unavailable · Retry
            </button>
          ) : (
            'Solving 101 DC sweep points with ngspice…'
          )}
        </div>
      </div>

      <div className="tour-demo-plot">
        {rows && point ? (
          <svg viewBox="0 0 620 225" role="img" aria-label="Simulated current in milliamps versus diode voltage">
            <defs>
              <linearGradient id="curveFill" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0.01" />
              </linearGradient>
              <filter id="curveGlow" x="-8%" y="-20%" width="116%" height="140%">
                <feGaussianBlur stdDeviation="2.5" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <path d="M66 32H594M66 102H594" stroke="rgba(148,163,184,0.18)" strokeDasharray="4 6" />
            {/* 0.7V Silicon Knee Marker */}
            <line x1={kneeX} y1="24" x2={kneeX} y2="172" stroke="#f5b963" strokeOpacity="0.45" strokeDasharray="4 4" />
            <text x={kneeX + 5} y="38" fill="#f5b963" fontSize="13" fontWeight="700">~0.7 V knee</text>

            <path d="M66 22V172H594" stroke="rgba(148,163,184,0.48)" fill="none" />
            <g fill="#cbd5e1" fontSize="17">
              <text x="4" y="36">{max} mA</text>
              <text x="45" y="182">0</text>
              <text x="232" y="210">Diode voltage (V_D1)</text>
              <text x="545" y="206">0.8 V</text>
            </g>

            {/* Area + I-V Curve */}
            <polygon
              points={`66,172 ${rows.map(row => `${x(row)},${y(row)}`).join(' ')} ${x(rows[100])},172`}
              fill="url(#curveFill)"
            />
            <polyline
              points={rows.map(row => `${x(row)},${y(row)}`).join(' ')}
              stroke="#2dd4bf"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              filter="url(#curveGlow)"
              fill="none"
            />

            {/* Crosshairs + Active Operating Point */}
            <line x1={x(point)} y1={y(point)} x2={x(point)} y2="172" stroke="#f5b963" strokeOpacity="0.52" strokeDasharray="3 3" />
            <line x1="66" y1={y(point)} x2={x(point)} y2={y(point)} stroke="#f5b963" strokeOpacity="0.52" strokeDasharray="3 3" />
            <circle cx={x(point)} cy={y(point)} r="13" fill="#f5b963" fillOpacity="0.18" />
            <circle cx={x(point)} cy={y(point)} r="7.5" fill="#f5b963" stroke="#f8fafc" strokeWidth="2.2" />
          </svg>
        ) : (
          <div className="tour-plot-placeholder">Computing diode I–V curve…</div>
        )}

        <div className="tour-sliders">
          <label>
            Supply V1 <b>{v.toFixed(2)} V</b>
            <input
              aria-label="Supply voltage"
              type="range"
              min="0"
              max="100"
              value={index}
              aria-valuetext={`${v} volts`}
              onChange={e => setIndex(+e.target.value)}
            />
          </label>
          <label>
            Resistance R1 <b>{r} Ω</b>
            <input
              aria-label="Resistance"
              type="range"
              min="500"
              max="3000"
              step="100"
              value={r}
              onChange={e => {
                setResult(undefined)
                setR(+e.target.value)
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => {
              setR(1000)
              setIndex(100)
            }}
          >
            Reset values
          </button>
        </div>
      </div>
    </div>
  )
}
