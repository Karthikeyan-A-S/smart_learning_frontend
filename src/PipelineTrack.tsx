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
      <svg className="pipe-spine-svg" viewBox={`0 0 ${TOTAL_W} 92`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs>
          <linearGradient id="pipeCoreGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ffcf70" />
            <stop offset="40%" stopColor="#63e6be" />
            <stop offset="75%" stopColor="#c7b5ff" />
            <stop offset="100%" stopColor="#63e6be" />
          </linearGradient>
          <filter id="pipeGlow" x="-20%" y="-40%" width="140%" height="180%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Top Context Bus Pipe: branches from PDF Split (0) over Vision/Wiring into Lesson AI (7) */}
        <path
          d={`M${NODE_X[0]} ${PIPE_Y - 11} V${BUS_Y + 8} Q${NODE_X[0]} ${BUS_Y} ${NODE_X[0] + 10} ${BUS_Y} H${NODE_X[7] - 10} Q${NODE_X[7]} ${BUS_Y} ${NODE_X[7]} ${BUS_Y + 8} V${PIPE_Y - 11}`}
          className="pipe-casing"
          strokeWidth="6"
          fill="none"
        />
        <path
          d={`M${NODE_X[0]} ${PIPE_Y - 11} V${BUS_Y + 8} Q${NODE_X[0]} ${BUS_Y} ${NODE_X[0] + 10} ${BUS_Y} H${NODE_X[7] - 10} Q${NODE_X[7]} ${BUS_Y} ${NODE_X[7]} ${BUS_Y + 8} V${PIPE_Y - 11}`}
          stroke="#ffcf70"
          strokeOpacity={step === 0 && progress < 0.35 ? 0.15 : 0.85}
          strokeWidth="2.4"
          fill="none"
          pathLength="1"
          strokeDasharray="1"
          strokeDashoffset={1 - busProgress}
        />
        <path
          d={`M${NODE_X[0] + 14} ${BUS_Y} H${NODE_X[7] - 14}`}
          className="pipe-flow-dashes"
          stroke="#ffcf70"
          strokeOpacity={step >= 1 && step <= 7 ? 0.8 : 0.2}
          strokeWidth="2"
          fill="none"
        />
        <rect x={NODE_X[3] - 46} y={BUS_Y - 10} width="164" height="20" rx="10" className="pipe-bus-pill" />
        <text x={NODE_X[3] + 36} y={BUS_Y + 4} textAnchor="middle" className="pipe-bus-label">
          CONTEXT PIPE · PDF AIM
        </text>

        {/* Main Horizontal Pipeline Conduits */}
        {NODE_X.slice(0, -1).map((x1, i) => {
          const x2 = NODE_X[i + 1]
          const done = i < step
          const transferring = i === step && handoff > 0
          const packetX = x1 + 14 + (x2 - x1 - 28) * handoff
          return (
            <g key={i}>
              {/* Outer pipe shell */}
              <line x1={x1} y1={PIPE_Y} x2={x2} y2={PIPE_Y} className="pipe-casing" strokeWidth="9" />
              {/* Inner glowing fill */}
              <line
                x1={x1}
                y1={PIPE_Y}
                x2={x2}
                y2={PIPE_Y}
                stroke={done ? 'url(#pipeCoreGrad)' : scenes[i].accent}
                strokeOpacity={done ? 0.92 : transferring ? 0.8 : 0.14}
                strokeWidth="3.5"
              />
              {/* Animated stream dashes inside active/completed pipes */}
              {(done || transferring) && (
                <line
                  x1={x1 + 14}
                  y1={PIPE_Y}
                  x2={x2 - 14}
                  y2={PIPE_Y}
                  className="pipe-flow-dashes"
                  stroke="#ffffff"
                  strokeOpacity={done ? 0.45 : 0.85}
                  strokeWidth="2"
                />
              )}
              {/* Pipe connector collars */}
              <rect x={x1 + 14} y={PIPE_Y - 6} width="5" height="12" rx="2" className="pipe-collar" />
              <rect x={x2 - 19} y={PIPE_Y - 6} width="5" height="12" rx="2" className="pipe-collar" />
              {/* Traveling packet during step handoff */}
              {transferring && (
                <g transform={`translate(${packetX} ${PIPE_Y})`} filter="url(#pipeGlow)">
                  <rect x="-8" y="-5" width="16" height="10" rx="5" fill={activeColor} />
                  <circle r="3" fill="#ffffff" />
                </g>
              )}
            </g>
          )
        })}

        {/* Station Rings */}
        {NODE_X.map((cx, i) => {
          const isDone = i < step
          const isActive = i === step
          return (
            <g key={scenes[i].id} transform={`translate(${cx} ${PIPE_Y})`}>
              {isActive && (
                <circle r="19" fill="none" stroke={scenes[i].accent} strokeWidth="2" strokeOpacity="0.45" className="pipe-pulse-ring" />
              )}
              <circle
                r={isActive ? 14 : 11}
                className={isActive ? 'pipe-node-active' : isDone ? 'pipe-node-done' : 'pipe-node-idle'}
                style={{ '--node-accent': scenes[i].accent } as React.CSSProperties}
              />
              <text y="4" textAnchor="middle" className="pipe-node-num">
                {isDone ? '✓' : i + 1}
              </text>
            </g>
          )
        })}
      </svg>

      {/* Accessible Interactive Node Labels aligned under SVG stations */}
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
              <span className="pipe-step-dot">{done ? <Check size={11} strokeWidth={3} /> : i + 1}</span>
              <span className="pipe-step-text">{s.shortLabel}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
