import React from 'react'
import { example } from './diode'
import { scenes } from './tourScenes'

const MINT = '#63e6be'
const GOLD = '#ffcf70'
const LILAC = '#c7b5ff'
const SKY = '#70d6ff'
const ROSE = '#ff8fa3'
const PAPER = '#f6f2e7'
const INK = '#183044'

const WIRE_PATHS = ['M110 172V85H250', 'M390 85H520V158', 'M520 212V295H110V198']
const NODE_COLORS = [GOLD, LILAC, MINT]
const PINS: readonly [number, number][] = [
  [110, 172],
  [110, 198],
  [250, 85],
  [390, 85],
  [520, 158],
  [520, 212]
]

export const clamp = (v: number) => Math.max(0, Math.min(1, v))
export const ramp = (t: number, a: number, b: number) => clamp((t - a) / (b - a))
export const smooth = (t: number) => t * t * (3 - 2 * t)
const easeOutBack = (t: number) => {
  const c = 1.70158
  const x = clamp(t) - 1
  return 1 + (c + 1) * x * x * x + c * x * x
}

interface SchematicProps {
  print?: boolean
  nodes?: boolean
  nodeProgress?: number
  hideSymbols?: number
  hideLabels?: number
  showGround?: boolean
  ghostMode?: boolean
  wireWidth?: number
  v?: number
  r?: number
  highlight?: 'parts' | 'wires' | 'probe' | null
  currentMa?: number
  inkColor?: string
}

function Schematic({
  print = false,
  nodes = false,
  nodeProgress = 1,
  hideSymbols = 0,
  hideLabels = 0,
  showGround = false,
  ghostMode = false,
  wireWidth = 4,
  v = 5,
  r = 1000,
  highlight = null,
  currentMa = 0,
  inkColor = INK
}: SchematicProps) {
  const baseStroke = print ? inkColor : MINT
  const activeParts = highlight === 'parts'
  const activeWires = highlight === 'wires'
  const activeProbe = highlight === 'probe'

  return (
    <g stroke={baseStroke} strokeWidth={wireWidth} fill="none" strokeLinejoin="round" strokeLinecap="round">
      {/* Wires */}
      {WIRE_PATHS.map((d, i) => {
        const nodeT = clamp((nodeProgress * 3 - i) * 1.4)
        const dim = highlight && !activeWires ? 0.35 : 1
        return (
          <g key={d} opacity={dim}>
            <path d={d} stroke={nodes ? '#485a6f' : baseStroke} strokeWidth={wireWidth} />
            {nodes && nodeT > 0 && (
              <path
                d={d}
                stroke={NODE_COLORS[i]}
                strokeWidth={activeWires && i === 1 ? 6 : 4.5}
                pathLength="1"
                strokeDasharray="1"
                strokeDashoffset={1 - nodeT}
              />
            )}
          </g>
        )
      })}

      {/* Current flow for live simulation */}
      {currentMa > 0.02 && (
        <path
          d="M110 172V85H520V295H110V198"
          stroke={GOLD}
          strokeWidth="4.5"
          strokeDasharray="7 25"
          className="live-current-flow"
          style={{
            animationDuration: `${Math.max(0.28, Math.min(2.6, 2.2 / (0.35 + currentMa * 0.45)))}s`,
            opacity: Math.min(1, 0.35 + currentMa * 0.16)
          }}
        />
      )}

      {/* Component Symbols */}
      <g
        opacity={1 - hideSymbols * (ghostMode ? 0.78 : 1)}
        strokeDasharray={ghostMode && hideSymbols > 0.2 ? '4 4' : undefined}
        stroke={activeParts ? GOLD : baseStroke}
        strokeWidth={activeParts ? 4.8 : 4}
      >
        <path d="M75 172h70 M90 198h40 M250 85h15l10 -15 20 30 20 -30 20 30 20 -30 10 15H390 M490 158h60l-30 54z M488 212h64" />
      </g>

      {/* Ground Symbol */}
      {(showGround || !print) && (
        <path
          d="M315 295v20m-23 0h46m-38 9h30m-22 9h14"
          stroke={nodes ? MINT : baseStroke}
          opacity={showGround ? 1 : 0.85}
        />
      )}

      {/* Labels */}
      <g opacity={1 - hideLabels} fill={print ? inkColor : '#f2f8ff'} stroke="none" textAnchor="middle" className="svg-label">
        <text x="65" y="146">V1</text>
        <text x="65" y="232">{v} V</text>
        <text x="320" y="46" fill={activeParts ? GOLD : undefined}>R1 · {r >= 1000 ? `${r / 1000} kΩ` : `${r} Ω`}</text>
        <text x="582" y="192">D1</text>
      </g>

      {/* Node Badges */}
      {nodes &&
        NODE_COLORS.map((color, i) => {
          const shown = nodeProgress * 3 > i + 0.15
          if (!shown) return null
          const pos = ['translate(110 85)', 'translate(520 85)', 'translate(315 295)'][i]
          return (
            <g key={i} transform={pos} stroke="none" fill={color}>
              <circle r={activeWires && i === 1 ? 9 : 7} />
              <text y="-16" textAnchor="middle" className="svg-node-tag">
                {['N1', 'N2', 'GND'][i]}
              </text>
            </g>
          )
        })}

      {/* Probe indicator */}
      {activeProbe && (
        <g transform="translate(520 158)">
          <circle r="16" fill={MINT} fillOpacity="0.22" stroke={MINT} strokeWidth="2.5" />
          <circle r="6" fill={MINT} stroke="none" />
        </g>
      )}
    </g>
  )
}

function PipeFrame({ step, progress, children }: { step: number; progress: number; children: React.ReactNode }) {
  const accent = scenes[step].accent
  const hasIn = step > 0
  const hasOut = step < scenes.length - 1
  const enterT = ramp(progress, 0, 0.16)
  const exitT = ramp(progress, 0.82, 0.98)
  const packetInX = 14 + enterT * 74
  const packetOutX = 872 + exitT * 72

  return (
    <g>
      {/* Main Chamber Backdrop */}
      <rect x="94" y="14" width="772" height="412" rx="18" className="stage-chamber" />
      <rect
        x="94"
        y="14"
        width="772"
        height="412"
        rx="18"
        fill="none"
        stroke={accent}
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />

      {/* Left Incoming Pipe */}
      {hasIn && (
        <g>
          <path d="M0 220H94" className="stage-pipe-shell" strokeWidth="18" />
          <path d="M0 220H94" stroke={scenes[step - 1].accent} strokeOpacity="0.65" strokeWidth="6" />
          <path d="M4 220H88" className="pipe-flow-dashes" stroke="#fff" strokeOpacity="0.7" strokeWidth="2.5" />
          <rect x="86" y="204" width="12" height="32" rx="4" className="stage-flange" />
          {enterT < 1 && (
            <g transform={`translate(${packetInX} 220)`}>
              <rect x="-12" y="-7" width="24" height="14" rx="7" fill={scenes[step - 1].accent} />
              <circle r="3.5" fill="#fff" />
            </g>
          )}
        </g>
      )}

      {/* Right Outgoing Pipe */}
      {hasOut && (
        <g>
          <path d="M866 220H960" className="stage-pipe-shell" strokeWidth="18" />
          <path d="M866 220H960" stroke={accent} strokeOpacity={exitT > 0 ? 0.85 : 0.35} strokeWidth="6" />
          <path
            d="M872 220H956"
            className="pipe-flow-dashes"
            stroke="#fff"
            strokeOpacity={exitT > 0 ? 0.9 : 0.35}
            strokeWidth="2.5"
          />
          <rect x="862" y="204" width="12" height="32" rx="4" className="stage-flange" />
          {exitT > 0 && (
            <g transform={`translate(${packetOutX} 220)`}>
              <rect x="-12" y="-7" width="24" height="14" rx="7" fill={accent} />
              <circle r="3.5" fill="#fff" />
            </g>
          )}
          <g transform="translate(902 186)">
            <rect x="-58" y="-12" width="116" height="22" rx="11" className="stage-pipe-pill" />
            <text y="3" textAnchor="middle" className="stage-pipe-tag" fill={accent}>
              {scenes[step].pipeOut} →
            </text>
          </g>
        </g>
      )}

      {children}
    </g>
  )
}

/* Stage 1: Fast PDF Split -> PDF Text / Circuit Images (into Pipeline) / Graph Images */
function ScenePdfSplit({ p }: { p: number }) {
  const openT = smooth(ramp(p, 0, 0.14))
  const splitT = smooth(ramp(p, 0.1, 0.42))
  const cardT = smooth(ramp(p, 0.24, 0.54))
  const pipeJoinT = smooth(ramp(p, 0.46, 0.85))

  return (
    <g>
      {/* Left: Open Lab Manual Page */}
      <g transform={`translate(114 ${52 + (1 - openT) * 14})`}>
        <rect x="-7" y="7" width="206" height="330" rx="12" fill="#2a3d52" opacity={0.45 + 0.55 * openT} />
        <rect x="0" y="0" width="206" height="330" rx="10" fill={PAPER} />
        <text x="16" y="28" fill={INK} className="svg-doc-title">Diode characteristics</text>
        <text x="174" y="28" fill="#5e7286" fontSize="11" fontWeight="700">p. 1</text>

        {/* 1. PDF Text region */}
        <rect x="14" y="40" width="178" height="46" rx="6" fill={GOLD} fillOpacity="0.2" stroke={GOLD} strokeWidth="1.5" />
        <path d="M24 56h136M24 70h102" stroke="#607387" strokeWidth="5" strokeLinecap="round" />

        {/* 2. Circuit diagram region */}
        <rect x="14" y="96" width="178" height="136" rx="8" fill="#e6faf4" stroke={MINT} strokeWidth="2" />
        <g transform="translate(20 102) scale(0.25)">
          <Schematic print />
        </g>
        <text x="103" y="222" textAnchor="middle" fill={INK} fontSize="11" fontWeight="750">
          Circuit diagram
        </text>

        {/* 3. Graph image region */}
        <rect x="14" y="242" width="178" height="72" rx="6" fill="#edf1f7" stroke="#98aabd" strokeWidth="1.4" />
        <path d="M36 254v48h134 M42 296q78 0 112 -38" stroke="#425970" strokeWidth="2.2" fill="none" />
      </g>

      {/* Trunk into Flowchart Split Node */}
      <path d="M320 220H366" stroke="#7c96b0" strokeWidth="3.5" />
      <g transform={`translate(408 220) scale(${0.85 + 0.15 * openT})`}>
        <polygon points="0,-30 42,0 0,30 -42,0" className="flow-diamond" />
        <text y="-2" textAnchor="middle" className="flow-diamond-text">SPLIT</text>
        <text y="11" textAnchor="middle" className="flow-diamond-sub">PDF</text>
      </g>

      {/* Branch 1 (TOP): PDF Text -> Up to Context Pipe */}
      <path
        d="M408 190 V88 Q408 74 424 74 H536"
        fill="none"
        stroke={GOLD}
        strokeWidth="3.5"
        pathLength="1"
        strokeDasharray="1"
        strokeDashoffset={1 - splitT}
      />
      <g transform={`translate(540 ${34 + (1 - cardT) * 8})`} opacity={0.15 + 0.85 * cardT}>
        <rect width="294" height="78" rx="12" className="flow-card flow-card-amber" />
        <rect x="14" y="16" width="54" height="46" rx="8" fill="#231f16" stroke={GOLD} strokeOpacity="0.6" />
        <path d="M24 30h34M24 41h28M24 52h20" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
        <text x="82" y="30" fill={GOLD} className="flow-card-kicker">1 · PDF TEXT</text>
        <text x="82" y="51" className="flow-card-title">Aim &amp; Instructions</text>
        <text x="82" y="67" className="flow-card-sub">Sent via Context Pipe ↗</text>
        <path d="M147 0V-20" stroke={GOLD} strokeWidth="5" />
        <polygon points="147,-27 141,-16 153,-16" fill={GOLD} />
      </g>

      {/* Branch 2 (CENTER): Circuit Images -> Circuit sits inside card & feeds directly into pipeline */}
      <path
        d="M450 220 H540"
        fill="none"
        stroke={MINT}
        strokeWidth="4.5"
        pathLength="1"
        strokeDasharray="1"
        strokeDashoffset={1 - splitT}
      />
      <g transform={`translate(540 ${146 + (1 - cardT) * 6})`} opacity={0.15 + 0.85 * cardT}>
        <rect width="294" height="148" rx="14" className="flow-card flow-card-mint" strokeWidth="2.2" />
        <text x="16" y="24" fill={MINT} className="flow-card-kicker">2 · CIRCUIT IMAGES → NEXT PIPELINE</text>
        {/* Circuit diagram directly inside the card on white paper */}
        <rect x="14" y="34" width="266" height="98" rx="10" fill="#ffffff" stroke={MINT} strokeWidth="1.6" />
        <g transform="translate(56 36) scale(0.29)">
          <Schematic print inkColor="#11263a" />
        </g>
      </g>

      {/* Direct Pipe Join from Circuit Images Card to Outgoing Pipeline Port */}
      <path d="M834 220H866" stroke="#1b3145" strokeWidth="14" />
      <path
        d="M834 220H866"
        stroke={MINT}
        strokeWidth="6"
        opacity={0.25 + 0.75 * pipeJoinT}
      />
      {pipeJoinT > 0.05 && (
        <path
          d="M834 220H866"
          className="pipe-flow-dashes"
          stroke="#ffffff"
          strokeWidth="2.5"
          strokeOpacity={pipeJoinT}
        />
      )}

      {/* Branch 3 (BOTTOM): Graph Images -> Kept Separate */}
      <path
        d="M408 250 V352 Q408 366 424 366 H536"
        fill="none"
        stroke="#7b93ab"
        strokeWidth="3.2"
        strokeDasharray="6 4"
        opacity={ramp(splitT, 0.15, 0.55)}
      />
      <g transform={`translate(540 ${324 + (1 - cardT) * 8})`} opacity={0.15 + 0.85 * cardT}>
        <rect width="294" height="78" rx="12" className="flow-card flow-card-muted" />
        <rect x="14" y="16" width="54" height="46" rx="8" fill="#101f2e" stroke="#627d96" />
        <path d="M23 24v30h36 M26 50q20 0 29 -22" stroke="#9bb2c9" strokeWidth="2.2" fill="none" />
        <text x="82" y="30" fill="#a8bed4" className="flow-card-kicker">3 · GRAPH IMAGES</text>
        <text x="82" y="51" className="flow-card-title">Printed Graphs</text>
        <text x="82" y="67" className="flow-card-sub">Kept separate for comparison</text>
      </g>
    </g>
  )
}

/* Stage 2: OpenCV 4-Step Preprocessing Sub-Pipeline on Paper */
function SceneCleanScan({ p, wipe }: { p: number; wipe?: number }) {
  const t = wipe !== undefined ? wipe : p
  const subStep = t < 0.24 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3

  const grayT = smooth(ramp(t, 0.04, 0.22))
  const contrastT = smooth(ramp(t, 0.24, 0.46))
  const denoisePing = ramp(t, 0.48, 0.6)
  const denoiseGone = smooth(ramp(t, 0.56, 0.72))
  const deskewT = smooth(ramp(t, 0.75, 0.94))

  const tilt = -6.2 * (1 - deskewT)
  // Smoothly shift aged cream paper (#e5decb) -> light gray (#e4e7eb) -> crisp white (#ffffff)
  const paperColor =
    contrastT > 0.1
      ? `rgb(${Math.round(228 + 27 * contrastT)}, ${Math.round(231 + 24 * contrastT)}, ${Math.round(235 + 20 * contrastT)})`
      : `rgb(${Math.round(229 - 1 * grayT)}, ${Math.round(222 + 9 * grayT)}, ${Math.round(203 + 32 * grayT)})`
  const inkOpacity = 0.36 + 0.64 * contrastT
  const inkColor = contrastT > 0.45 ? '#071522' : '#4a5a6a'
  const speckOpacity = (0.52 + 0.38 * contrastT) * (1 - denoiseGone)

  const subStages = ['1. Grayscale', '2. Contrast', '3. Denoise', '4. Deskew']
  const subX = [212, 390, 568, 746]
  const statusTexts = [
    '1/4 · cvtColor(BGR → GRAY) working frame',
    '2/4 · Percentile [1, 99] contrast stretch onto white paper',
    '3/4 · connectedComponentsWithStats removes isolated specks',
    deskewT > 0.85
      ? '4/4 · HoughLinesP + warpAffine → 0.0° clean paper circuit'
      : '4/4 · Measuring Hough line angle (-6.2°) & rotating level…'
  ]

  return (
    <g>
      {/* Top 4-Step Preprocessing Mini-Pipeline */}
      {subX.slice(0, -1).map((x1, i) => {
        const x2 = subX[i + 1]
        const done = i < subStep
        return (
          <g key={i}>
            <line x1={x1} y1="48" x2={x2} y2="48" stroke="#1b3248" strokeWidth="7" strokeLinecap="round" />
            <line
              x1={x1}
              y1="48"
              x2={x2}
              y2="48"
              stroke={MINT}
              strokeOpacity={done ? 0.9 : 0.18}
              strokeWidth="2.8"
            />
            {done && (
              <line x1={x1 + 12} y1="48" x2={x2 - 12} y2="48" className="pipe-flow-dashes" stroke="#fff" strokeWidth="1.8" />
            )}
          </g>
        )
      })}

      {subStages.map((label, i) => {
        const active = i === subStep
        const done = i < subStep
        return (
          <g key={label} transform={`translate(${subX[i]} 48)`}>
            <rect
              x="-60"
              y="-15"
              width="120"
              height="30"
              rx="15"
              fill={active ? MINT : done ? '#113a35' : '#0d1f30'}
              stroke={active || done ? MINT : '#365069'}
              strokeWidth="1.6"
            />
            <text
              y="4"
              textAnchor="middle"
              fill={active ? '#071b22' : done ? MINT : '#9db4ca'}
              fontSize="11.5"
              fontWeight="800"
            >
              {done ? `✓ ${label.slice(3)}` : label}
            </text>
          </g>
        )
      })}

      {/* Center Paper Circuit Sheet Undergoing All 4 Steps */}
      <g transform={`translate(480 242) rotate(${tilt}) translate(-480 -242)`}>
        <rect
          x="198"
          y="96"
          width="564"
          height="284"
          rx="14"
          fill={paperColor}
          stroke={deskewT > 0.85 ? MINT : '#8fa5b8'}
          strokeWidth={deskewT > 0.85 ? 2.6 : 1.5}
        />

        <g transform="translate(226 110) scale(0.79)" opacity={inkOpacity}>
          <Schematic print inkColor={inkColor} wireWidth={3.8 + 0.9 * contrastT} showGround />
        </g>

        {/* Dust Speckles (brighten during contrast, ping during denoise, vanish after) */}
        {speckOpacity > 0.02 &&
          Array.from({ length: 72 }, (_, i) => {
            const sx = 214 + ((i * 97) % 532)
            const sy = 110 + ((i * 61) % 256)
            return (
              <g key={i}>
                <circle cx={sx} cy={sy} r={1.4 + (i % 3) * 0.55} fill="#253545" opacity={speckOpacity} />
                {denoisePing > 0 && denoiseGone < 0.7 && i % 5 === 0 && (
                  <circle cx={sx} cy={sy} r={5.5} fill="none" stroke={ROSE} strokeWidth="1.2" opacity={denoisePing * (1 - denoiseGone)} />
                )}
              </g>
            )
          })}

        {/* Hough Line Angle Guides during Deskew */}
        {subStep === 3 && deskewT < 0.92 && (
          <g opacity={1 - ramp(deskewT, 0.7, 0.92)}>
            <line x1="230" y1="178" x2="730" y2="178" stroke={SKY} strokeWidth="1.6" strokeDasharray="6 4" />
            <line x1="230" y1="343" x2="730" y2="343" stroke={SKY} strokeWidth="1.6" strokeDasharray="6 4" />
            <rect x="615" y="108" width="132" height="24" rx="12" fill="#0d2236" stroke={SKY} />
            <text x="681" y="124" textAnchor="middle" fill={SKY} fontSize="11" fontWeight="800">
              ANGLE: {tilt.toFixed(1)}°
            </text>
          </g>
        )}
      </g>

      {/* Bottom Telemetry Bar */}
      <g transform="translate(480 404)">
        <rect x="-248" y="-14" width="496" height="26" rx="13" className="stage-hud-pill" />
        <text y="3" textAnchor="middle" fill={MINT} fontSize="11.5" fontWeight="750">
          {statusTexts[subStep]}
        </text>
      </g>
    </g>
  )
}

/* Stage 3: YOLO26m Radar Scan + Tight Target Reticles (4 classes including Ground) */
function SceneYolo({ p }: { p: number }) {
  const radarX = 160 + ramp(p, 0.06, 0.72) * 635
  // Exact bounding boxes mapped to <g transform="translate(220 74) scale(0.84)">
  const boxes: readonly {
    x: number
    y: number
    w: number
    h: number
    label: string
    tagX: number
    tagY: number
    at: number
    color: string
  }[] = [
    { x: 272, y: 207, w: 81, h: 45, label: 'V1 · Battery', tagX: 204, tagY: 229, at: 0.18, color: '#d97706' },
    { x: 433, y: 123, w: 112, h: 45, label: 'R1 · Resistor', tagX: 489, tagY: 94, at: 0.36, color: '#0284c7' },
    { x: 456, y: 322, w: 57, h: 41, label: 'G1 · Ground', tagX: 582, tagY: 344, at: 0.39, color: '#0d9488' },
    { x: 620, y: 197, w: 74, h: 65, label: 'D1 · Diode', tagX: 754, tagY: 229, at: 0.56, color: '#7c3aed' }
  ]
  const foundCount = boxes.filter(b => p >= b.at).length

  return (
    <g>
      {/* Clean Paper Sheet from Stage 2 */}
      <rect x="138" y="56" width="684" height="330" rx="14" fill="#ffffff" stroke={SKY} strokeWidth="2" />

      <g transform="translate(220 74) scale(0.84)">
        <Schematic print inkColor="#071522" wireWidth={4.4} hideLabels={1} showGround />
      </g>

      {/* Radar sweep line */}
      {p < 0.8 && (
        <g opacity={1 - ramp(p, 0.72, 0.8)}>
          <rect x={radarX - 20} y="62" width="40" height="318" fill={SKY} fillOpacity="0.16" />
          <line x1={radarX} y1="62" x2={radarX} y2="380" stroke="#0284c7" strokeWidth="2.5" strokeDasharray="6 4" />
        </g>
      )}

      {/* Tight Detection Bounding Boxes */}
      {boxes.map(b => {
        const t = easeOutBack(ramp(p, b.at, b.at + 0.12))
        if (t <= 0.02) return null
        const cx = b.x + b.w / 2
        const cy = b.y + b.h / 2
        const s = 1.2 - 0.2 * t
        return (
          <g key={b.label} opacity={Math.min(1, t * 1.4)}>
            <g transform={`translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})`}>
              <rect
                className="yolo-box"
                x={b.x}
                y={b.y}
                width={b.w}
                height={b.h}
                rx="5"
                stroke={b.color}
                strokeWidth="2.4"
                fill={b.color}
                fillOpacity="0.13"
              />
              {/* Crisp corner ticks */}
              <path
                d={`M${b.x} ${b.y + 9}V${b.y}h9 M${b.x + b.w - 9} ${b.y}h9v9 M${b.x} ${b.y + b.h - 9}v9h9 M${b.x + b.w - 9} ${b.y + b.h}h9v-9`}
                stroke="#0f172a"
                strokeWidth="2.2"
                fill="none"
              />
            </g>
            <g transform={`translate(${b.tagX} ${b.tagY})`}>
              <rect x="-52" y="-12" width="104" height="24" rx="12" fill="#0d1e2e" stroke={b.color} strokeWidth="1.8" />
              <text y="4" textAnchor="middle" fill="#ffffff" fontSize="11.5" fontWeight="750">
                {b.label}
              </text>
            </g>
          </g>
        )
      })}

      {/* Telemetry pill */}
      <g transform="translate(702 36)">
        <rect x="-118" y="-14" width="236" height="26" rx="13" className="stage-hud-pill" />
        <text y="3" textAnchor="middle" fill={SKY} fontSize="11" fontWeight="800">
          YOLO26m · {foundCount}/4 LOCKED · 29 CLASSES
        </text>
      </g>
    </g>
  )
}

/* Stage 4: Fast 4-Target OCR (V1, 5 V, R1 · 1 kΩ, D1) + Unit Scaling + White Text Mask */
function SceneOcr({ p }: { p: number }) {
  const sweepT = smooth(ramp(p, 0.04, 0.28))
  const decodeT = smooth(ramp(p, 0.22, 0.56))
  const scaleT = smooth(ramp(p, 0.42, 0.64))
  const maskT = smooth(ramp(p, 0.72, 0.94))
  const sweepX = 122 + sweepT * 422

  // Exact bounding boxes mapped to <g transform="translate(120 84) scale(0.68)">
  const regions = [
    { x: 146, y: 167, w: 36, h: 23, raw: 'V1', title: 'Source ID', decoded: 'Battery V1', color: '#d97706' },
    { x: 144, y: 225, w: 40, h: 23, raw: '5 V', title: 'Supply Value', decoded: 'Bias = 5.0 V', color: '#0284c7' },
    {
      x: 294,
      y: 98,
      w: 88,
      h: 24,
      raw: decodeT > 0.45 ? '1 kΩ' : '1 hΩ',
      title: 'SI Prefix × 1,000',
      decoded: scaleT > 0.5 ? 'R1 = 1000 Ω' : 'R1 = 1 kΩ',
      color: '#0d9488'
    },
    { x: 498, y: 198, w: 36, h: 23, raw: 'D1', title: 'Diode ID', decoded: 'Silicon D1', color: '#7c3aed' }
  ]

  return (
    <g>
      {/* Left: Clean White Paper from Stage 3 */}
      <rect x="108" y="64" width="440" height="312" rx="14" fill="#ffffff" stroke={GOLD} strokeWidth="2" />

      <g transform="translate(120 84) scale(0.68)">
        <Schematic print inkColor="#071522" wireWidth={4.4} hideLabels={maskT} showGround />
      </g>

      {/* Fast single-pass CRAFT horizontal sweep across the whole sheet */}
      {p < 0.34 && (
        <g opacity={1 - ramp(p, 0.26, 0.34)}>
          <rect x={sweepX - 18} y="70" width="36" height="300" fill={GOLD} fillOpacity="0.18" />
          <line x1={sweepX} y1="70" x2={sweepX} y2="370" stroke="#d97706" strokeWidth="2.5" />
        </g>
      )}

      {/* All 4 tightly-fitted text bounding boxes */}
      {regions.map(rg => {
        const boxCenter = rg.x + rg.w / 2
        const hit = sweepX >= boxCenter || p >= 0.26
        if (!hit) return null
        return (
          <g key={rg.title} opacity={1 - maskT * 0.4}>
            <rect
              className="ocr-box"
              x={rg.x}
              y={rg.y}
              width={rg.w}
              height={rg.h}
              rx="4"
              fill={maskT > 0.3 ? '#ffffff' : rg.color}
              fillOpacity={maskT > 0.3 ? maskT : 0.16}
              stroke={rg.color}
              strokeWidth="2"
              strokeDasharray={maskT > 0.3 ? '3 3' : undefined}
            />
          </g>
        )
      })}

      {/* Right Panel: 4 Parallel OCR Decoder Tiles */}
      <g transform="translate(566 44)">
        <text x="0" y="14" fill={GOLD} fontSize="11.5" fontWeight="800" letterSpacing="1.1">
          CRAFT + PARSEQ · 4 TEXT TARGETS
        </text>
        {regions.map((rg, i) => {
          const cardT = smooth(ramp(decodeT, i * 0.12, i * 0.12 + 0.55))
          return (
            <g key={rg.title} transform={`translate(${(1 - cardT) * 18} ${28 + i * 74})`} opacity={0.25 + cardT * 0.75}>
              <rect width="280" height="62" rx="11" className="flow-card" stroke={rg.color} strokeOpacity="0.6" />
              <rect x="10" y="12" width="68" height="38" rx="8" fill="#091521" stroke={rg.color} strokeOpacity="0.7" />
              <text x="44" y="36" textAnchor="middle" fill={GOLD} fontFamily="monospace" fontSize="14.5" fontWeight="800">
                {rg.raw}
              </text>
              <path d="M86 31h18" stroke={MINT} strokeWidth="2.4" />
              <polygon points="110,31 101,26 101,36" fill={MINT} />
              <text x="118" y="26" fill={MINT} fontSize="10" fontWeight="800">
                {rg.title.toUpperCase()}
              </text>
              <text x="118" y="45" className="flow-card-title" fontSize="14">
                {rg.decoded}
              </text>
            </g>
          )
        })}

        {/* Text Mask Output Pill */}
        <g transform="translate(0 326)" opacity={0.35 + maskT * 0.65}>
          <rect width="280" height="34" rx="10" fill={maskT > 0.5 ? '#0d312c' : '#102030'} stroke={MINT} strokeWidth="1.6" />
          <text x="140" y="21" textAnchor="middle" fill={MINT} fontSize="11.5" fontWeight="800">
            {maskT > 0.5 ? 'TEXT MASKED WHITE ✓ (No fake wires)' : 'Preparing text mask for wire trace…'}
          </text>
        </g>
      </g>
    </g>
  )
}

/* Stage 5: OrientationNet 8-state Compass + Forward/Reverse Diode Pulse Test */
function ScenePolarity({ p }: { p: number }) {
  const lockT = smooth(ramp(p, 0.1, 0.42))
  const revT = ramp(p, 0.42, 0.68)
  const fwdT = ramp(p, 0.68, 0.94)
  const activeSlice = Math.min(4, Math.floor(lockT * 5))
  const angles = [0, 45, 90, 135, 180, 225, 270, 315]
  const diodeAngle = [0, 45, 90, 135, 180][activeSlice]

  return (
    <g>
      {/* Left: Zoomed Diode with Polarity Pulse Test */}
      <g transform="translate(130 42)">
        <rect width="340" height="356" rx="16" className="sub-panel" />
        <text x="20" y="30" fill={ROSE} fontSize="12" fontWeight="800" letterSpacing="1">
          LIVE POLARITY TEST · D1
        </text>
        {/* Magnified D1 */}
        <g transform="translate(170 185)">
          <line x1="0" y1="-115" x2="0" y2="-42" stroke={MINT} strokeWidth="5" />
          <line x1="0" y1="42" x2="0" y2="115" stroke={MINT} strokeWidth="5" />
          <polygon points="-44,-42 44,-42 0,42" fill={fwdT > 0.35 ? MINT : 'none'} fillOpacity={fwdT > 0.35 ? 0.25 : 0} stroke={MINT} strokeWidth="5" />
          <line x1="-46" y1="42" x2="46" y2="42" stroke={GOLD} strokeWidth="7" strokeLinecap="round" />

          {/* Pin Labels */}
          <text x="64" y="-32" fill={MINT} fontSize="15" fontWeight="750">Anode · a</text>
          <text x="64" y="48" fill={GOLD} fontSize="15" fontWeight="750">Cathode · k</text>

          {/* Reverse Pulse Test (Blocked at cathode bar) */}
          {revT > 0 && revT < 1 && (
            <g>
              {(() => {
                const y = revT < 0.5 ? 110 - revT * 2 * 60 : 50 + (revT - 0.5) * 2 * 55
                return <circle cx="0" cy={y} r="9" fill={ROSE} stroke="#fff" strokeWidth="2" />
              })()}
              <rect x="-132" y="64" width="108" height="26" rx="8" fill="#3a1622" stroke={ROSE} />
              <text x="-78" y="81" textAnchor="middle" fill={ROSE} fontSize="11.5" fontWeight="800">BLOCKED (k→a)</text>
            </g>
          )}

          {/* Forward Pulse Test (Conducts a -> k) */}
          {fwdT > 0 && (
            <g>
              <circle cx="0" cy={-110 + (fwdT % 1) * 220} r="9" fill={MINT} stroke="#fff" strokeWidth="2" />
              <rect x="-142" y="-12" width="118" height="26" rx="8" fill="#0d312b" stroke={MINT} />
              <text x="-83" y="5" textAnchor="middle" fill={MINT} fontSize="11.5" fontWeight="800">FORWARD ✓ (a→k)</text>
            </g>
          )}
        </g>
      </g>

      {/* Right: 8-State Orientation Compass Wheel */}
      <g transform="translate(668 220)">
        <circle r="134" fill="none" stroke="#364a60" strokeWidth="2" strokeDasharray="6 6" />
        <circle r="92" fill="none" stroke={ROSE} strokeOpacity="0.3" strokeWidth="2" />
        {angles.map((deg, idx) => {
          const rad = ((deg - 90) * Math.PI) / 180
          const tx = Math.cos(rad) * 134
          const ty = Math.sin(rad) * 134
          const isMatch = deg === 180 && lockT > 0.85
          const isScanning = idx === activeSlice && lockT <= 0.85
          return (
            <g key={deg} transform={`translate(${tx} ${ty})`}>
              <circle
                r={isMatch ? 18 : 13}
                fill={isMatch ? MINT : isScanning ? GOLD : '#132334'}
                stroke={isMatch ? '#fff' : isScanning ? GOLD : '#4c6278'}
                strokeWidth="2"
              />
              <text
                y="4"
                textAnchor="middle"
                fill={isMatch || isScanning ? '#091821' : '#a7bacd'}
                fontSize="10"
                fontWeight="800"
              >
                {deg}°
              </text>
            </g>
          )
        })}

        {/* Rotating Probe Diode in center */}
        <g transform={`rotate(${diodeAngle})`}>
          <polygon points="-24,26 24,26 0,-22" fill={lockT > 0.85 ? MINT : GOLD} fillOpacity="0.24" stroke={lockT > 0.85 ? MINT : GOLD} strokeWidth="3.5" />
          <line x1="-26" y1="-22" x2="26" y2="-22" stroke={lockT > 0.85 ? MINT : GOLD} strokeWidth="5" />
        </g>

        <text y="-164" textAnchor="middle" fill={ROSE} fontSize="12" fontWeight="800" letterSpacing="1">
          ORIENTATIONNET V3 · 8 STATES
        </text>
        <text y="178" textAnchor="middle" fill={lockT > 0.85 ? MINT : GOLD} fontSize="13" fontWeight="750">
          {lockT > 0.85 ? 'LOCKED: Cathode ↓ (97.62% val accuracy)' : 'Testing 8 valid rotations…'}
        </text>
      </g>
    </g>
  )
}

/* Stage 6: Wire Skeletonization + Flood-Fill Nodes + Crossing Check */
function SceneWireTrace({ p, joinDot }: { p: number; joinDot?: boolean }) {
  const erodeT = smooth(ramp(p, 0.08, 0.36))
  const floodT = smooth(ramp(p, 0.36, 0.72))
  const joined = joinDot !== undefined ? joinDot : p > 0.76
  const wireThickness = 15 * (1 - erodeT) + 2

  return (
    <g>
      {/* Left: Skeletonization + Node Flood Fill */}
      <g transform="translate(115 60) scale(0.76)">
        <Schematic
          hideLabels={1}
          hideSymbols={ramp(p, 0.02, 0.14)}
          ghostMode
          wireWidth={wireThickness}
          nodes={floodT > 0.02}
          nodeProgress={floodT}
          showGround={floodT > 0.65}
        />
        {/* 6 Pin Anchors always kept */}
        {PINS.map(([x, y], i) => (
          <circle key={i} className="pin-anchor" cx={x} cy={y} r="6.5" fill={GOLD} stroke="#0b1724" strokeWidth="2.5" />
        ))}
      </g>

      {/* Status pill below schematic */}
      <g transform="translate(335 378)">
        <rect x="-150" y="-15" width="300" height="30" rx="15" className="stage-hud-pill" />
        <text y="4" textAnchor="middle" fill={LILAC} fontSize="12.5" fontWeight="750">
          {floodT < 0.05 ? '1. Erode thick ink → 1 px skeleton' : '2. Flood-fill pins → N1, N2, GND'}
        </text>
      </g>

      {/* Right: Interactive Crossing Check Magnifier */}
      <g transform="translate(570 46)">
        <rect width="272" height="346" rx="16" className="sub-panel" />
        <text x="136" y="30" textAnchor="middle" fill={LILAC} fontSize="12" fontWeight="800" letterSpacing="1">
          3 · CROSSING REVIEW
        </text>
        <g transform="translate(136 176)">
          <circle r="92" fill="#09131e" stroke={joined ? MINT : GOLD} strokeWidth="2.5" />
          {/* Vertical Wire */}
          <path d="M0 -72V72" stroke={MINT} strokeWidth="6" strokeLinecap="round" />
          {/* Horizontal Wire: bridges with arch if unjoined, straight if joined */}
          {joined ? (
            <path d="M-72 0H72" stroke={MINT} strokeWidth="6" strokeLinecap="round" />
          ) : (
            <path d="M-72 0H-18 C-14 -22 14 -22 18 0 H72" stroke={GOLD} strokeWidth="6" fill="none" strokeLinecap="round" />
          )}

          {/* Animated test pulses showing isolation vs merge */}
          <circle cx={-66 + ((p * 260) % 132)} cy={joined ? 0 : Math.abs(-66 + ((p * 260) % 132)) < 18 ? -16 : 0} r="5.5" fill={joined ? MINT : GOLD} />
          <circle cx="0" cy={-66 + ((p * 220 + 60) % 132)} r="5.5" fill={MINT} />

          {/* Junction Dot or Dashed Missing Ring */}
          {joined ? (
            <>
              <circle r="16" fill={MINT} fillOpacity="0.28" />
              <circle r="10" fill={MINT} stroke="#fff" strokeWidth="2" />
            </>
          ) : (
            <circle r="24" fill="none" stroke={GOLD} strokeWidth="2" strokeDasharray="5 4" />
          )}
        </g>
        <text x="136" y="302" textAnchor="middle" fill={joined ? MINT : GOLD} fontSize="14" fontWeight="800">
          {joined ? 'Junction Dot → 1 Merged Node' : 'Bridge Hop → 2 Separate Nodes'}
        </text>
        <text x="136" y="324" textAnchor="middle" fill="#9eb2c7" fontSize="11.5">
          {joined ? 'Both wires share potential' : 'Signals cross without mixing'}
        </text>
      </g>
    </g>
  )
}

/* Stage 7: Schematic -> JSON Netlist Tether Assembly */
function SceneNetlist({ p, activeGroup, onHover }: { p: number; activeGroup: 'parts' | 'wires' | 'probe' | null; onHover?: (g: 'parts' | 'wires' | 'probe' | null) => void }) {
  const stepHighlight = activeGroup || (p < 0.34 ? 'parts' : p < 0.7 ? 'wires' : 'probe')
  const partT = smooth(ramp(p, 0.06, 0.28))
  const wireT = smooth(ramp(p, 0.34, 0.62))
  const probeT = smooth(ramp(p, 0.66, 0.88))

  return (
    <g>
      {/* Left: Compact Colored Schematic */}
      <g transform="translate(106 86) scale(0.62)">
        <Schematic nodes nodeProgress={1} showGround highlight={stepHighlight} />
      </g>

      {/* Curved Data Tether Beams */}
      {stepHighlight === 'parts' && (
        <path d="M304 139 C390 120 420 126 490 128" fill="none" stroke={GOLD} strokeWidth="2.5" strokeDasharray="5 4" />
      )}
      {stepHighlight === 'wires' && (
        <path d="M428 139 C450 185 462 215 490 226" fill="none" stroke={LILAC} strokeWidth="2.5" strokeDasharray="5 4" />
      )}
      {stepHighlight === 'probe' && (
        <path d="M428 184 C455 245 465 305 490 318" fill="none" stroke={MINT} strokeWidth="2.5" strokeDasharray="5 4" />
      )}

      {/* Right: JSON Netlist Card */}
      <g transform="translate(490 48)">
        <rect width="356" height="342" rx="16" fill="#07111d" stroke="#2f455c" strokeWidth="1.6" />
        <rect width="356" height="36" rx="16" fill="#0e1e30" />
        <text x="18" y="23" fill="#9fb5cb" fontFamily="monospace" fontSize="12" fontWeight="700">circuit.v1.json</text>

        {/* Parts Block */}
        <g
          opacity={0.25 + partT * 0.75}
          onMouseEnter={() => onHover?.('parts')}
          onMouseLeave={() => onHover?.(null)}
          style={{ cursor: 'pointer' }}
        >
          <rect
            x="14"
            y="48"
            width="328"
            height="86"
            rx="10"
            fill={stepHighlight === 'parts' ? '#1c2b3b' : '#0b1826'}
            stroke={stepHighlight === 'parts' ? GOLD : 'transparent'}
            strokeWidth="1.6"
          />
          <text x="26" y="72" fill={GOLD} fontFamily="monospace" fontSize="13">&quot;parts&quot;: [</text>
          <text x="38" y="94" fill="#d8e6f3" fontFamily="monospace" fontSize="12.5">{`{ "id": "V1", "k": "V", "bias": 5 },`}</text>
          <text x="38" y="114" fill="#d8e6f3" fontFamily="monospace" fontSize="12.5">{`{ "id": "R1", "k": "R", "value": 1000 }`}</text>
        </g>

        {/* Wires Block */}
        <g
          opacity={0.25 + wireT * 0.75}
          onMouseEnter={() => onHover?.('wires')}
          onMouseLeave={() => onHover?.(null)}
          style={{ cursor: 'pointer' }}
        >
          <rect
            x="14"
            y="144"
            width="328"
            height="98"
            rx="10"
            fill={stepHighlight === 'wires' ? '#201e3c' : '#0b1826'}
            stroke={stepHighlight === 'wires' ? LILAC : 'transparent'}
            strokeWidth="1.6"
          />
          <text x="26" y="168" fill={LILAC} fontFamily="monospace" fontSize="13">&quot;wires&quot;: [</text>
          <text x="38" y="190" fill="#d8e6f3" fontFamily="monospace" fontSize="12.5">{JSON.stringify(example.wires.slice(0, 2)).slice(1, -1)},</text>
          <text x="38" y="210" fill="#d8e6f3" fontFamily="monospace" fontSize="12.5">{JSON.stringify(example.wires.slice(2)).slice(1, -1)}</text>
          <text x="26" y="230" fill={LILAC} fontFamily="monospace" fontSize="13">],</text>
        </g>

        {/* Probe Block */}
        <g
          opacity={0.25 + probeT * 0.75}
          onMouseEnter={() => onHover?.('probe')}
          onMouseLeave={() => onHover?.(null)}
          style={{ cursor: 'pointer' }}
        >
          <rect
            x="14"
            y="252"
            width="328"
            height="68"
            rx="10"
            fill={stepHighlight === 'probe' ? '#0e2d2d' : '#0b1826'}
            stroke={stepHighlight === 'probe' ? MINT : 'transparent'}
            strokeWidth="1.6"
          />
          <text x="26" y="280" fill={MINT} fontFamily="monospace" fontSize="13">{`"probe": "D1.a",`}</text>
          <text x="26" y="302" fill="#9fb5cb" fontFamily="monospace" fontSize="12.5">{`"duration": 0.005`}</text>
        </g>
      </g>
    </g>
  )
}

/* Stage 8: Pipes Converge (Context Pipe + Netlist Pipe) -> Streaming Lesson + Teacher Stamp */
function SceneLessonConverge({ p }: { p: number }) {
  const mergeT = smooth(ramp(p, 0.05, 0.34))
  const streamT = clamp((p - 0.3) / 0.44)
  const publishT = smooth(ramp(p, 0.72, 0.92))
  const promptQ = 'How does D1 current change as V1 increases?'
  const typedQ = promptQ.slice(0, Math.ceil(promptQ.length * Math.min(1, streamT * 1.3)))

  return (
    <g>
      {/* Top Context Bus Pipe dropping in from top ceiling */}
      <path d="M210 14 V162" stroke="#223549" strokeWidth="14" />
      <path d="M210 14 V162" stroke={GOLD} strokeOpacity="0.85" strokeWidth="5" />
      <path d="M210 18 V158" className="pipe-flow-dashes" stroke="#fff" strokeOpacity="0.7" strokeWidth="2" />
      <g transform="translate(210 66)">
        <rect x="-86" y="-22" width="172" height="44" rx="10" fill="#231f16" stroke={GOLD} strokeWidth="1.6" />
        <text y="-3" textAnchor="middle" fill={GOLD} fontSize="10.5" fontWeight="800">CONTEXT PIPE (FROM STEP 1)</text>
        <text y="13" textAnchor="middle" fill="#fff" fontSize="11.5" fontWeight="650">Aim: Forward current</text>
      </g>

      {/* Left Main Pipe carrying Circuit v1 JSON */}
      <g transform="translate(210 282)">
        <rect x="-86" y="-22" width="172" height="44" rx="10" fill="#0d2529" stroke={MINT} strokeWidth="1.6" />
        <text y="-3" textAnchor="middle" fill={MINT} fontSize="10.5" fontWeight="800">MAIN PIPE (FROM STEP 7)</text>
        <text y="13" textAnchor="middle" fill="#fff" fontSize="11.5" fontWeight="650">Controls: V1, R1, D1</text>
      </g>
      <path d="M94 220 H148 Q166 220 176 238 L194 260" fill="none" stroke={MINT} strokeWidth="4" />

      {/* Y-Junction Merge Mixer */}
      <path d="M210 162 V196 M210 260 V228" stroke={LILAC} strokeWidth="5" />
      <g transform={`translate(210 212) scale(${0.85 + 0.2 * mergeT})`}>
        <circle r="30" fill="#1b1838" stroke={LILAC} strokeWidth="3" />
        <text y="-2" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="800">LLM</text>
        <text y="11" textAnchor="middle" fill={LILAC} fontSize="9.5" fontWeight="700">MERGE</text>
      </g>

      {/* Stream Bridge from Mixer to Lesson Card */}
      <path d="M240 212 H348" stroke={LILAC} strokeWidth="5" strokeOpacity={0.3 + 0.7 * mergeT} />
      <path d="M246 212 H342" className="pipe-flow-dashes" stroke="#fff" strokeWidth="2.5" opacity={streamT > 0 ? 0.9 : 0.2} />

      {/* Right: Live Lesson Card Preview */}
      <g transform="translate(348 38)">
        <rect width="496" height="364" rx="16" className="lesson-card-surface" stroke={publishT > 0.5 ? MINT : LILAC} strokeWidth="2" />
        <text x="24" y="34" fill={LILAC} fontSize="11.5" fontWeight="800" letterSpacing="1.2">
          GEMINI / GPT-OSS · 8 STRUCTURED FIELDS
        </text>
        <path d="M24 48H472" stroke="#53687f" strokeOpacity="0.45" />

        {/* Field 1: Opening Question */}
        <text x="24" y="76" fill={GOLD} fontSize="12" fontWeight="750">opening_question</text>
        <rect x="24" y="86" width="448" height="44" rx="8" className="lesson-field-bg" />
        <text x="36" y="113" className="lesson-field-text" fontSize="15">
          {typedQ}{streamT > 0 && streamT < 0.85 ? '▏' : ''}
        </text>

        {/* Field 2 & 3: Action & Prediction */}
        <g opacity={ramp(streamT, 0.35, 0.75)}>
          <text x="24" y="162" fill={MINT} fontSize="12" fontWeight="750">action</text>
          <rect x="24" y="172" width="448" height="42" rx="8" className="lesson-field-bg" />
          <text x="36" y="198" className="lesson-field-text" fontSize="14.5">
            Increase V1 in small steps and observe D1 current.
          </text>

          <text x="24" y="242" fill={SKY} fontSize="12" fontWeight="750">prediction</text>
          <rect x="24" y="252" width="448" height="42" rx="8" className="lesson-field-bg" />
          <text x="36" y="278" className="lesson-field-text" fontSize="14.5">
            Predict what happens if R1 doubles from 1 kΩ to 2 kΩ.
          </text>
        </g>

        {/* Teacher Review & Publish Stamp */}
        <g transform={`translate(24 ${322 - publishT * 12})`} opacity={publishT}>
          <rect width="448" height="42" rx="10" fill="#0d3129" stroke={MINT} strokeWidth="1.8" />
          <text x="18" y="26" fill="#fff" fontSize="13" fontWeight="700">
            Teacher Review: Verified against Figure 1
          </text>
          <rect x="330" y="8" width="106" height="26" rx="13" fill={MINT} />
          <text x="383" y="25" textAnchor="middle" fill="#06201b" fontSize="11.5" fontWeight="850">
            PUBLISHED ✓
          </text>
        </g>
      </g>
    </g>
  )
}

export interface TourArtProps {
  step: number
  progress: number
  v?: number
  r?: number
  vd?: number
  ma?: number
  scanWipe?: number
  joinDot?: boolean
  netlistGroup?: 'parts' | 'wires' | 'probe' | null
  onNetlistHover?: (g: 'parts' | 'wires' | 'probe' | null) => void
}

export default function TourArt({
  step,
  progress,
  v = 5,
  r = 1000,
  vd,
  ma = 0,
  scanWipe,
  joinDot,
  netlistGroup = null,
  onNetlistHover
}: TourArtProps) {
  if (step === 8) {
    const vDropR = Math.max(0, v - (vd ?? 0))
    const diodeGlow = clamp(((vd ?? 0) - 0.48) / 0.28)
    return (
      <svg className="tour-art tour-art-live" viewBox="0 0 640 305" aria-hidden="true">
        <defs>
          <radialGradient id="diodeGlowGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={MINT} stopOpacity={0.55 * diodeGlow} />
            <stop offset="100%" stopColor={MINT} stopOpacity="0" />
          </radialGradient>
        </defs>
        {diodeGlow > 0.05 && <circle cx="520" cy="185" r="64" fill="url(#diodeGlowGrad)" />}
        <Schematic v={v} r={r} currentMa={ma} showGround />
        {/* Live Calculated Drop Pills on Schematic */}
        {vd !== undefined && (
          <g>
            <g transform="translate(320 120)">
              <rect x="-56" y="-12" width="112" height="22" rx="11" fill="#132535" stroke={GOLD} strokeWidth="1.4" />
              <text y="3" textAnchor="middle" fill={GOLD} fontSize="11.5" fontWeight="750">
                V_R1 = {vDropR.toFixed(2)} V
              </text>
            </g>
            <g transform="translate(432 185)">
              <rect x="-56" y="-12" width="112" height="22" rx="11" fill="#0d2a27" stroke={MINT} strokeWidth="1.4" />
              <text y="3" textAnchor="middle" fill={MINT} fontSize="11.5" fontWeight="750">
                V_D1 = {Math.abs(vd).toFixed(3)} V
              </text>
            </g>
          </g>
        )}
      </svg>
    )
  }

  return (
    <svg className="tour-art" viewBox="0 0 960 440" aria-hidden="true">
      <PipeFrame step={step} progress={progress}>
        {step === 0 && <ScenePdfSplit p={progress} />}
        {step === 1 && <SceneCleanScan p={progress} wipe={scanWipe} />}
        {step === 2 && <SceneYolo p={progress} />}
        {step === 3 && <SceneOcr p={progress} />}
        {step === 4 && <ScenePolarity p={progress} />}
        {step === 5 && <SceneWireTrace p={progress} joinDot={joinDot} />}
        {step === 6 && <SceneNetlist p={progress} activeGroup={netlistGroup} onHover={onNetlistHover} />}
        {step === 7 && <SceneLessonConverge p={progress} />}
      </PipeFrame>
    </svg>
  )
}
