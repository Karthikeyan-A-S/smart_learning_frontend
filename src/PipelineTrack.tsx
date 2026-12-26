import React from 'react'
import { Check } from 'lucide-react'
import { scenes } from './tourScenes'

interface Props {
  step: number
  progress: number
  onSelect: (index: number) => void
}

const NODE_X = scenes.map((_, i) => 52 + i * 112)
const TOTAL_W = 1000
const PIPE_Y = 58
const BUS_Y = 18

export default function PipelineTrack({ step, progress, onSelect }: Props) {
  const handoff = step < scenes.length - 1 ? Math.max(0, Math.min(1, (progress - 0.72) / 0.28)) : 0
  const busProgress = step === 0 ? Math.max(0, Math.min(1, (progress - 0.35) / 0.65)) * 0.14 : step >= 7 ? 1 : 0.14 + (step / 7) * 0.86
  const activeColor = scenes[step].accent

  return (
    <div className="pipe-spine" role="region" aria-label="Pipeline flow progress">
      <svg className="pipe-spine-svg" viewBox={`0 0 ${TOTAL_W} 88`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs>
          <linearGradient id="pipeCoreGrad" gradientUnits="userSpaceOnUse" x1={NODE_X[0]} y1="0" x2={NODE_X[8]} y2="0">
            <stop offset="0%" stopColor="#e5a94e" />
            <stop offset="14%" stopColor="#2dd4bf" />
            <stop offset="28%" stopColor="#22d3ee" />
            <stop offset="42%" stopColor="#38bdf8" />
            <stop offset="56%" stopColor="#818cf8" />
            <stop offset="70%" stopColor="#a78bfa" />
            <stop offset="84%" stopColor="#2dd4bf" />
            <stop offset="100%" stopColor="#2dd4bf" />
          </linearGradient>
          <linearGradient id="pipeShellV" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" className="art-stop-pipe-a" />
            <stop offset="50%" className="art-stop-pipe-b" />
            <stop offset="100%" className="art-stop-pipe-c" />
          </linearGradient>
          <filter id="pipeGlow" x="-30%" y="-60%" width="160%" height="220%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Overhead Context Bus Conduit: Stage 1 -> Stage 8 */}
        <path
          d={`M${NODE_X[0]} ${PIPE_Y - 11} V${BUS_Y + 8} Q${NODE_X[0]} ${BUS_Y} ${NODE_X[0] + 10} ${BUS_Y} H${NODE_X[7] - 10} Q${NODE_X[7]} ${BUS_Y} ${NODE_X[7]} ${BUS_Y + 8} V${PIPE_Y - 11}`}
          className="pipe-casing"
          strokeWidth="4.5"
          fill="none"
        />
        <path
          d={`M${NODE_X[0]} ${PIPE_Y - 11} V${BUS_Y + 8} Q${NODE_X[0]} ${BUS_Y} ${NODE_X[0] + 10} ${BUS_Y} H${NODE_X[7] - 10} Q${NODE_X[7]} ${BUS_Y} ${NODE_X[7]} ${BUS_Y + 8} V${PIPE_Y - 11}`}
          stroke="#e5a94e"
          strokeOpacity={step === 0 && progress < 0.35 ? 0.16 : 0.85}
          strokeWidth="1.9"
          fill="none"
          pathLength="1"
          strokeDasharray="1"
          strokeDashoffset={1 - busProgress}
        />
        <path
          d={`M${NODE_X[0] + 14} ${BUS_Y} H${NODE_X[7] - 14}`}
          className="pipe-flow-dashes"
          stroke="#fde68a"
          strokeOpacity={step >= 1 && step <= 7 ? 0.75 : 0.18}
          strokeWidth="1.5"
          fill="none"
        />
        <rect x={NODE_X[3] - 48} y={BUS_Y - 9} width="168" height="18" rx="9" className="pipe-bus-pill" />
        <text x={NODE_X[3] + 36} y={BUS_Y + 3.5} textAnchor="middle" className="pipe-bus-label">
          CONTEXT PIPE · PDF AIM
        </text>

        {/* Main Horizontal Fiber-Optic Conduits */}
        {NODE_X.slice(0, -1).map((x1, i) => {
          const x2 = NODE_X[i + 1]
          const done = i < step
          const transferring = i === step && handoff > 0
          const packetX = x1 + 14 + (x2 - x1 - 28) * handoff
          return (
            <g key={i}>
              <line x1={x1} y1={PIPE_Y} x2={x2} y2={PIPE_Y} className="pipe-casing" strokeWidth="7" />
              <line
                x1={x1}
                y1={PIPE_Y}
                x2={x2}
                y2={PIPE_Y}
                stroke="url(#pipeCoreGrad)"
                strokeOpacity={done ? 0.92 : transferring ? 0.86 : 0.18}
                strokeWidth="2.8"
              />
              {(done || transferring) && (
                <line
                  x1={x1 + 14}
                  y1={PIPE_Y}
                  x2={x2 - 14}
                  y2={PIPE_Y}
                  className="pipe-flow-dashes"
                  stroke="#ffffff"
                  strokeOpacity={done ? 0.45 : 0.9}
                  strokeWidth="1.6"
                />
              )}
              {transferring && (
                <g transform={`translate(${packetX} ${PIPE_Y})`} filter="url(#pipeGlow)">
                  <rect x="-8" y="-4" width="16" height="8" rx="4" fill={activeColor} />
                  <circle r="2.5" fill="#ffffff" />
                </g>
              )}
            </g>
          )
        })}

        {/* Sleek Station Nodes */}
        {NODE_X.map((cx, i) => {
          const isDone = i < step
          const isActive = i === step
          return (
            <g key={scenes[i].id} transform={`translate(${cx} ${PIPE_Y})`}>
              {isActive && (
                <circle r="18" fill="none" stroke={scenes[i].accent} strokeWidth="1.5" strokeOpacity="0.45" className="pipe-pulse-ring" />
              )}
              <circle
                r={isActive ? 13 : 10}
                className={isActive ? 'pipe-node-active' : isDone ? 'pipe-node-done' : 'pipe-node-idle'}
                style={{ '--node-accent': scenes[i].accent } as React.CSSProperties}
              />
              <text y="3.5" textAnchor="middle" className="pipe-node-num">
                {isDone ? '✓' : i + 1}
              </text>
            </g>
          )
        })}
      </svg>

      {/* Station Pills */}
      <div className="pipe-labels" role="tablist" aria-label="Pipeline stages">
        {scenes.map((s, i) => {
          const active = i === step
          const done = i < step
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-current={active ? 'step' : undefined}
              className={`pipe-step-btn${active ? ' is-active' : ''}${done ? ' is-done' : ''}`}
              style={{ '--node-accent': s.accent } as React.CSSProperties}
              onClick={() => onSelect(i)}
            >
              <span className="pipe-step-dot">{done ? <Check size={10} strokeWidth={3} /> : i + 1}</span>
              <span className="pipe-step-text">{s.shortLabel}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
