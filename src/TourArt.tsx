import React from 'react'
import { example } from './diode'
import { scenes } from './tourScenes'

const MINT = '#2b9e8a'
const MINT_INK = '#0f766e'
const GOLD = '#d19442'
const GOLD_INK = '#a16207'
const LILAC = '#8b7cf6'
const LILAC_INK = '#6d28d9'
const INDIGO = '#7679e0'
const SKY = '#4f8fe8'
const SKY_INK = '#1d4ed8'
const ROSE = '#d96b84'
const PAPER = '#fbfaf6'
const INK = '#18181b'

const WIRE_PATHS = ['M110 172V85H250', 'M390 85H520V158', 'M520 212V295H110V198']
const NODE_COLORS = [GOLD, LILAC, MINT]
const PINS: readonly [number, number][] = [
  [110, 172],
  [110, 198],
  [250, 85],
  [390, 85],
  [520, 158],
  [520, 212],
  [315, 295]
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
  wireColor?: string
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
  inkColor = INK,
  wireColor
}: SchematicProps) {
  const baseStroke = print ? inkColor : wireColor ?? MINT
  const activeParts = highlight === 'parts'
  const activeWires = highlight === 'wires'
  const activeProbe = highlight === 'probe'

  return (
    <g stroke={baseStroke} strokeWidth={wireWidth} fill="none" strokeLinejoin="round" strokeLinecap="round">
      {/* Wires */}
      {WIRE_PATHS.map((d, i) => {
        const nodeT = clamp((nodeProgress * 3 - i) * 1.4)
        const dim = highlight && !activeWires ? 0.42 : 1
        return (
          <g key={d} opacity={dim}>
            <path d={d} stroke={wireColor ?? (nodes ? '#3b4e68' : baseStroke)} strokeWidth={wireWidth} />
            {nodes && nodeT > 0 && (
              <path
                d={d}
                stroke={NODE_COLORS[i]}
                strokeWidth={activeWires && i === 1 ? 5.6 : 4.2}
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
          strokeWidth="4.2"
          strokeDasharray="7 25"
          className="live-current-flow"
          style={{
            animationDuration: `${Math.max(0.28, Math.min(2.6, 2.2 / (0.35 + currentMa * 0.45)))}s`,
            opacity: Math.min(1, 0.38 + currentMa * 0.16)
          }}
        />
      )}

      {/* Component Symbols */}
      <g
        opacity={1 - hideSymbols * (ghostMode ? 0.76 : 1)}
        strokeDasharray={ghostMode && hideSymbols > 0.2 ? '4 4' : undefined}
        stroke={activeParts ? GOLD : baseStroke}
        strokeWidth={activeParts ? 4.6 : 4}
      >
        <path d="M75 172h70 M90 198h40 M250 85h15l10 -15 20 30 20 -30 20 30 20 -30 10 15H390 M490 158h60l-30 54z M488 212h64" />
      </g>

      {/* Ground Symbol */}
      {(showGround || !print) && (
        <path
          d="M315 295v20m-23 0h46m-38 9h30m-22 9h14"
          stroke={nodes && nodeProgress > 0.72 ? MINT : baseStroke}
          strokeDasharray={ghostMode && hideSymbols > 0.2 ? '4 4' : undefined}
          opacity={hideSymbols > 0 ? 1 - hideSymbols * (ghostMode ? 0.76 : 1) : showGround ? 1 : 0.88}
        />
      )}

      {/* Labels */}
      <g opacity={1 - hideLabels} fill={print ? inkColor : wireColor ?? '#eef4fb'} stroke="none" textAnchor="middle" className="svg-label">
        <text x="65" y="146">V1</text>
        <text x="65" y="232">{v} V</text>
        <text x="320" y="46" fill={activeParts ? GOLD : undefined}>
          R1 · {r >= 1000 ? `${r / 1000} kΩ` : `${r} Ω`}
        </text>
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
              <circle r={activeWires && i === 1 ? 8.5 : 6.5} />
              <text y="-16" textAnchor="middle" className="svg-node-tag">
                {['N1', 'N2', 'GND'][i]}
              </text>
            </g>
          )
        })}

      {/* Probe indicator */}
      {activeProbe && (
        <g transform="translate(520 158)">
          <circle r="15" fill={MINT} fillOpacity="0.22" stroke={MINT} strokeWidth="2.2" />
          <circle r="5.5" fill={MINT} stroke="none" />
        </g>
      )}
    </g>
  )
}

function PipeFrame({ step, progress, children }: { step: number; progress: number; children: React.ReactNode }) {
  const accent = scenes[step].accent
  const prevAccent = scenes[Math.max(0, step - 1)].accent
  const nextAccent = scenes[Math.min(scenes.length - 1, step + 1)].accent
  const hasIn = step > 0
  const hasOut = step < scenes.length - 1
  const enterT = ramp(progress, 0, 0.16)
  const exitT = ramp(progress, 0.82, 0.98)
  const packetInX = 12 + enterT * 84
  const packetOutX = 864 + exitT * 84

  return (
    <g>
      <defs>
        <linearGradient id="chamberGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" className="art-stop-chamber-a" />
          <stop offset="55%" className="art-stop-chamber-b" />
          <stop offset="100%" className="art-stop-chamber-c" />
        </linearGradient>
        <linearGradient id="cardSurfaceGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" className="art-stop-card-a" />
          <stop offset="100%" className="art-stop-card-b" />
        </linearGradient>
        <linearGradient id="pipeShellGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" className="art-stop-pipe-a" />
          <stop offset="50%" className="art-stop-pipe-b" />
          <stop offset="100%" className="art-stop-pipe-c" />
        </linearGradient>
        {/* Seamless Conduit Color Merge Gradients (userSpaceOnUse so horizontal/vertical lines never degenerate) */}
        <linearGradient id="pipeInBlend" gradientUnits="userSpaceOnUse" x1="0" y1="220" x2="104" y2="220">
          <stop offset="0%" stopColor={prevAccent} />
          <stop offset="100%" stopColor={accent} />
        </linearGradient>
        <linearGradient id="pipeOutBlend" gradientUnits="userSpaceOnUse" x1="856" y1="220" x2="960" y2="220">
          <stop offset="0%" stopColor={step === 0 ? MINT : accent} />
          <stop offset="100%" stopColor={nextAccent} />
        </linearGradient>
        <linearGradient id="chamberRimBlend" gradientUnits="userSpaceOnUse" x1="140" y1="17" x2="820" y2="17">
          <stop offset="0%" stopColor={prevAccent} stopOpacity="0.22" />
          <stop offset="50%" stopColor={accent} stopOpacity="0.42" />
          <stop offset="100%" stopColor={nextAccent} stopOpacity="0.22" />
        </linearGradient>
        <radialGradient id="stageSpotlight" cx="50%" cy="32%" r="68%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.06" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="stageLeftBloom" cx="0%" cy="50%" r="45%">
          <stop offset="0%" stopColor={prevAccent} stopOpacity="0.07" />
          <stop offset="100%" stopColor={prevAccent} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="stageRightBloom" cx="100%" cy="50%" r="45%">
          <stop offset="0%" stopColor={nextAccent} stopOpacity="0.07" />
          <stop offset="100%" stopColor={nextAccent} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="loupeGlass" cx="45%" cy="38%" r="62%">
          <stop offset="0%" stopColor="#162033" />
          <stop offset="100%" stopColor="#080c14" />
        </radialGradient>
        <filter id="paperShadow" x="-12%" y="-12%" width="128%" height="132%">
          <feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#0f172a" floodOpacity="0.14" />
        </filter>
      </defs>

      {/* Main Unified Studio Chamber (x: 104..856) */}
      <rect x="104" y="16" width="752" height="408" rx="22" fill="url(#chamberGrad)" filter="url(#paperShadow)" />
      <rect x="104" y="16" width="752" height="408" rx="22" fill="url(#stageSpotlight)" />
      {hasIn && <rect x="104" y="16" width="752" height="408" rx="22" fill="url(#stageLeftBloom)" />}
      {hasOut && <rect x="104" y="16" width="752" height="408" rx="22" fill="url(#stageRightBloom)" />}
      <rect x="104.5" y="16.5" width="751" height="407" rx="21.5" fill="none" className="art-chamber-rim" />
      <line x1="140" y1="17" x2="820" y2="17" stroke="url(#chamberRimBlend)" strokeWidth="1.5" />

      {/* Left Incoming Chromatic Conduit Coupling */}
      {hasIn && (
        <g>
          <rect x="0" y="212" width="104" height="16" fill="url(#pipeShellGrad)" />
          <line x1="0" y1="220" x2="104" y2="220" stroke="url(#pipeInBlend)" strokeOpacity="0.88" strokeWidth="4.4" />
          <line x1="4" y1="220" x2="96" y2="220" className="pipe-flow-dashes" stroke="#ffffff" strokeOpacity="0.72" strokeWidth="1.6" />
          <rect x="96" y="205" width="10" height="30" rx="4" className="art-flange" strokeWidth="1" />
          {enterT < 1 && (
            <g transform={`translate(${packetInX} 220)`}>
              <rect x="-10" y="-5" width="20" height="10" rx="5" fill={prevAccent} stroke="#ffffff" strokeOpacity="0.75" strokeWidth="0.9" />
              <circle r="2.4" fill="#ffffff" />
            </g>
          )}
        </g>
      )}

      {/* Right Outgoing Chromatic Conduit Coupling */}
      {hasOut && (
        <g>
          <rect x="856" y="212" width="104" height="16" fill="url(#pipeShellGrad)" />
          <line x1="856" y1="220" x2="960" y2="220" stroke="url(#pipeOutBlend)" strokeOpacity={exitT > 0 ? 0.95 : 0.72} strokeWidth="4.4" />
          <line
            x1="864"
            y1="220"
            x2="956"
            y2="220"
            className="pipe-flow-dashes"
            stroke="#ffffff"
            strokeOpacity={exitT > 0 ? 0.9 : 0.5}
            strokeWidth="1.6"
          />
          <rect x="854" y="205" width="10" height="30" rx="4" className="art-flange" strokeWidth="1" />
          {exitT > 0 && (
            <g transform={`translate(${packetOutX} 220)`}>
              <rect x="-10" y="-5" width="20" height="10" rx="5" fill={step === 0 ? MINT : accent} stroke="#ffffff" strokeOpacity="0.75" strokeWidth="0.9" />
              <circle r="2.4" fill="#ffffff" />
            </g>
          )}
          {/* Positioned cleanly over the right conduit without overlapping the chamber rim */}
          <g transform="translate(908 186)">
            <rect x="-50" y="-11" width="100" height="21" rx="10.5" className="art-pill-bg" strokeWidth="1" />
            <text y="3" textAnchor="middle" className="stage-pipe-tag art-pill-text">
              {scenes[step].pipeOut} →
            </text>
          </g>
        </g>
      )}

      {children}
    </g>
  )
}

/* Stage 1: Smooth Color-Merged PDF Flowchart Split -> Text (Gold Context) / Circuit (Mint Main Pipe) / Graphs */
function ScenePdfSplit({ p }: { p: number }) {
  const openT = smooth(ramp(p, 0, 0.14))
  const splitT = smooth(ramp(p, 0.1, 0.42))
  const cardT = smooth(ramp(p, 0.24, 0.54))
  const pipeJoinT = smooth(ramp(p, 0.46, 0.85))

  return (
    <g>
      <defs>
        <linearGradient id="splitTrunkGrad" gradientUnits="userSpaceOnUse" x1="316" y1="220" x2="358" y2="220">
          <stop offset="0%" stopColor="#64748b" />
          <stop offset="100%" stopColor={MINT} />
        </linearGradient>
        <linearGradient id="splitTopGrad" gradientUnits="userSpaceOnUse" x1="400" y1="191" x2="514" y2="75">
          <stop offset="0%" stopColor={MINT} />
          <stop offset="100%" stopColor={GOLD} />
        </linearGradient>
        <linearGradient id="splitMidGrad" gradientUnits="userSpaceOnUse" x1="442" y1="220" x2="518" y2="220">
          <stop offset="0%" stopColor={MINT} />
          <stop offset="100%" stopColor={MINT} />
        </linearGradient>
        <linearGradient id="splitExitGrad" gradientUnits="userSpaceOnUse" x1="818" y1="220" x2="856" y2="220">
          <stop offset="0%" stopColor={MINT} />
          <stop offset="100%" stopColor="#2b9e8a" />
        </linearGradient>
        <linearGradient id="splitBotGrad" gradientUnits="userSpaceOnUse" x1="400" y1="249" x2="514" y2="364">
          <stop offset="0%" stopColor={MINT} stopOpacity="0.65" />
          <stop offset="100%" stopColor="#64748b" stopOpacity="0.85" />
        </linearGradient>
      </defs>

      {/* Left: Archival Lab Manual Page */}
      <g transform={`translate(124 ${54 + (1 - openT) * 14})`} filter="url(#paperShadow)">
        <rect x="-5" y="6" width="192" height="330" rx="12" fill="#cbd5e1" opacity={0.35 + 0.45 * openT} />
        <rect x="0" y="0" width="192" height="330" rx="11" fill={PAPER} stroke="rgba(15,23,42,0.08)" />
        <text x="14" y="27" fill={INK} className="svg-doc-title">Diode characteristics</text>
        <text x="160" y="27" fill="#64748b" fontSize="11" fontWeight="650">p. 1</text>

        {/* 1. PDF Text region (Warm Brass tint) */}
        <rect x="13" y="42" width="166" height="44" rx="8" fill={GOLD} fillOpacity="0.14" stroke={GOLD} strokeOpacity="0.58" strokeWidth="1.2" />
        <path d="M23 58h128M23 72h96" stroke="#64748b" strokeWidth="4.2" strokeLinecap="round" />

        {/* 2. Circuit diagram region (Viridian Sage tint) */}
        <rect x="13" y="96" width="166" height="136" rx="9" fill="#f0faf7" stroke={MINT} strokeOpacity="0.72" strokeWidth="1.3" />
        <g transform="translate(18 102) scale(0.235)">
          <Schematic print />
        </g>
        <text x="96" y="222" textAnchor="middle" fill={INK} fontSize="10.5" fontWeight="700">
          Circuit diagram
        </text>

        {/* 3. Graph image region */}
        <rect x="13" y="242" width="166" height="72" rx="8" fill="#f1f5f9" stroke="#94a3b8" strokeOpacity="0.42" strokeWidth="1.1" />
        <path d="M34 254v48h124 M40 296q72 0 102 -38" stroke="#475569" strokeWidth="2.1" fill="none" />
      </g>

      {/* Connector 1: Explicit Solid + Flowing Trunk from PDF Page Box (316,220) -> SPLIT Diamond (358,220) */}
      <path d="M316 220 H358" stroke="url(#splitTrunkGrad)" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M318 220 H354" className="pipe-flow-dashes" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="1.6" />
      <circle cx="316" cy="220" r="4" fill="#64748b" stroke="#ffffff" strokeWidth="1.2" />
      <polygon points="357,220 350,215.5 350,224.5" fill={MINT} />

      <g transform={`translate(400 220) scale(${0.86 + 0.14 * openT})`} filter="url(#paperShadow)">
        <polygon points="0,-33 47,0 0,33 -47,0" fill={MINT} fillOpacity="0.09" />
        <polygon points="0,-28 41,0 0,28 -41,0" fill="url(#cardSurfaceGrad)" stroke={MINT} strokeWidth="1.6" />
        <text y="-2" textAnchor="middle" className="art-ink" fontSize="11" fontWeight="760" letterSpacing="0.8">SPLIT</text>
        <text y="11" textAnchor="middle" className="art-mint" fontSize="9.5" fontWeight="700">PDF</text>
      </g>

      {/* Branch 1 (TOP): Color-Merged Cubic Curve Viridian -> Brass -> Context Pipe */}
      <path
        d="M400 192 C400 94, 424 75, 514 75"
        fill="none"
        stroke="url(#splitTopGrad)"
        strokeOpacity="0.9"
        strokeWidth="3"
        strokeLinecap="round"
        pathLength="1"
        strokeDasharray="1"
        strokeDashoffset={1 - splitT}
      />
      <g transform={`translate(518 ${35 + (1 - cardT) * 8})`} opacity={0.18 + 0.82 * cardT} filter="url(#paperShadow)">
        <rect width="300" height="78" rx="14" fill="url(#cardSurfaceGrad)" className="art-card-rim" />
        <rect x="0" y="14" width="3.5" height="50" rx="1.75" fill={GOLD} />
        <rect x="16" y="16" width="52" height="46" rx="10" fill={GOLD} fillOpacity="0.14" stroke={GOLD} strokeOpacity="0.48" />
        <path d="M26 30h32M26 41h26M26 52h18" stroke={GOLD_INK} strokeWidth="2.4" strokeLinecap="round" />
        <text x="82" y="30" className="flow-card-kicker art-gold">1 · PDF TEXT</text>
        <text x="82" y="51" className="flow-card-title art-ink">Aim &amp; Instructions</text>
        <text x="82" y="67" className="flow-card-sub art-muted">Routed to Context Pipe ↗</text>
        <path d="M150 0V-18" stroke={GOLD} strokeWidth="3.2" />
        <polygon points="150,-23 144,-14 156,-14" fill={GOLD} />
      </g>

      {/* Connector 2: Crisp Flowing Line from SPLIT Diamond (441,220) -> 2 · CIRCUIT IMAGES (518,220) */}
      <path
        d="M441 220 H518"
        fill="none"
        stroke="url(#splitMidGrad)"
        strokeWidth="3.8"
        pathLength="1"
        strokeDasharray="1"
        strokeDashoffset={1 - splitT}
      />
      {splitT > 0.25 && (
        <path d="M445 220 H512" className="pipe-flow-dashes" stroke="#ffffff" strokeOpacity="0.72" strokeWidth="1.6" />
      )}
      <circle cx="442" cy="220" r="3.5" fill={MINT} />
      <polygon points="517,220 510,215.5 510,224.5" fill={MINT} opacity={0.25 + 0.75 * splitT} />

      <g transform={`translate(518 ${146 + (1 - cardT) * 6})`} opacity={0.18 + 0.82 * cardT} filter="url(#paperShadow)">
        <rect width="300" height="148" rx="15" fill="url(#cardSurfaceGrad)" stroke={MINT} strokeOpacity="0.52" strokeWidth="1.4" />
        <text x="16" y="24" className="flow-card-kicker art-mint">2 · CIRCUIT IMAGES → NEXT PIPELINE</text>
        <rect x="14" y="34" width="272" height="100" rx="10" fill="#ffffff" stroke="rgba(15,23,42,0.08)" />
        <g transform="translate(60 36) scale(0.295)">
          <Schematic print inkColor="#0f172a" />
        </g>
      </g>

      {/* Direct Color-Merged Pipe Join from Circuit Card (818) -> Outgoing Conduit (856) */}
      <rect x="818" y="213" width="38" height="14" fill="url(#pipeShellGrad)" />
      <line x1="818" y1="220" x2="856" y2="220" stroke="url(#splitExitGrad)" strokeWidth="4.4" opacity={0.38 + 0.62 * pipeJoinT} />
      {pipeJoinT > 0.05 && (
        <line x1="820" y1="220" x2="854" y2="220" className="pipe-flow-dashes" stroke="#ffffff" strokeWidth="1.7" strokeOpacity={pipeJoinT} />
      )}

      {/* Branch 3 (BOTTOM): Smooth Dashed Blend -> Graph Images */}
      <path
        d="M400 249 C400 346, 424 364, 514 364"
        fill="none"
        stroke="url(#splitBotGrad)"
        strokeWidth="2.4"
        strokeDasharray="5 4"
        opacity={ramp(splitT, 0.15, 0.55)}
      />
      <g transform={`translate(518 ${324 + (1 - cardT) * 8})`} opacity={0.18 + 0.82 * cardT} filter="url(#paperShadow)">
        <rect width="300" height="78" rx="14" fill="url(#cardSurfaceGrad)" className="art-card-rim" />
        <rect x="16" y="16" width="52" height="46" rx="10" className="art-well" />
        <path d="M25 24v30h34 M28 50q18 0 27 -22" stroke="#64748b" strokeWidth="2.2" fill="none" />
        <text x="82" y="30" className="flow-card-kicker art-subtle">3 · GRAPH IMAGES</text>
        <text x="82" y="51" className="flow-card-title art-ink">Printed Graphs</text>
        <text x="82" y="67" className="flow-card-sub art-muted">Kept separate for comparison</text>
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
  const paperColor =
    contrastT > 0.1
      ? `rgb(${Math.round(234 + 21 * contrastT)}, ${Math.round(235 + 20 * contrastT)}, ${Math.round(238 + 17 * contrastT)})`
      : `rgb(${Math.round(236 - 2 * grayT)}, ${Math.round(228 + 8 * grayT)}, ${Math.round(212 + 24 * grayT)})`
  const inkOpacity = 0.36 + 0.64 * contrastT
  const inkColor = contrastT > 0.45 ? '#0f172a' : '#475569'
  const speckOpacity = (0.5 + 0.38 * contrastT) * (1 - denoiseGone)

  const subStages = ['1. Grayscale', '2. Contrast', '3. Denoise', '4. Deskew']
  const subX = [212, 391, 569, 748]
  const statusTexts = [
    '1/4 · cvtColor(BGR → GRAY) working frame',
    '2/4 · Percentile [1, 99] contrast stretch onto white paper',
    '3/4 · connectedComponentsWithStats removes isolated specks',
    deskewT > 0.85
      ? '4/4 · HoughLinesP + warpAffine → 0.0° clean paper circuit'
      : '4/4 · Measuring Hough angle (-6.2°) & rotating level…'
  ]

  return (
    <g>
      {/* Top 4-Step Preprocessing Sub-Conduit */}
      {subX.slice(0, -1).map((x1, i) => {
        const x2 = subX[i + 1]
        const done = i < subStep
        return (
          <g key={i}>
            <line x1={x1} y1="48" x2={x2} y2="48" className="pipe-casing" strokeWidth="5" />
            <line x1={x1} y1="48" x2={x2} y2="48" stroke={MINT} strokeOpacity={done ? 0.9 : 0.16} strokeWidth="2.4" />
            {done && (
              <line x1={x1 + 12} y1="48" x2={x2 - 12} y2="48" className="pipe-flow-dashes" stroke="#fff" strokeWidth="1.5" />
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
              x="-58"
              y="-15"
              width="116"
              height="30"
              rx="15"
              fill={active ? MINT : done ? 'url(#cardSurfaceGrad)' : 'url(#cardSurfaceGrad)'}
              stroke={active || done ? MINT : '#94a3b8'}
              strokeOpacity={active || done ? 0.85 : 0.3}
              strokeWidth="1.2"
            />
            <text
              y="4"
              textAnchor="middle"
              className={active ? undefined : done ? 'art-mint' : 'art-subtle'}
              fill={active ? '#06151c' : undefined}
              fontSize="11.5"
              fontWeight="740"
            >
              {done ? `✓ ${label.slice(3)}` : label}
            </text>
          </g>
        )
      })}

      {/* Center Paper Sheet Undergoing All 4 Steps */}
      <g transform={`translate(480 242) rotate(${tilt}) translate(-480 -242)`} filter="url(#paperShadow)">
        <rect
          x="202"
          y="96"
          width="556"
          height="282"
          rx="15"
          fill={paperColor}
          stroke={deskewT > 0.85 ? MINT : '#94a3b8'}
          strokeOpacity={deskewT > 0.85 ? 0.65 : 0.38}
          strokeWidth="1.6"
        />

        <g transform="translate(230 110) scale(0.78)" opacity={inkOpacity}>
          <Schematic print inkColor={inkColor} wireWidth={3.8 + 0.8 * contrastT} showGround />
        </g>

        {speckOpacity > 0.02 &&
          Array.from({ length: 72 }, (_, i) => {
            const sx = 218 + ((i * 97) % 524)
            const sy = 110 + ((i * 61) % 252)
            return (
              <g key={i}>
                <circle cx={sx} cy={sy} r={1.4 + (i % 3) * 0.55} fill="#334155" opacity={speckOpacity} />
                {denoisePing > 0 && denoiseGone < 0.7 && i % 5 === 0 && (
                  <circle cx={sx} cy={sy} r={5.5} fill="none" stroke={ROSE} strokeWidth="1.2" opacity={denoisePing * (1 - denoiseGone)} />
                )}
              </g>
            )
          })}

        {subStep === 3 && deskewT < 0.92 && (
          <g opacity={1 - ramp(deskewT, 0.7, 0.92)}>
            <line x1="234" y1="178" x2="726" y2="178" stroke={SKY} strokeWidth="1.5" strokeDasharray="6 4" />
            <line x1="234" y1="343" x2="726" y2="343" stroke={SKY} strokeWidth="1.5" strokeDasharray="6 4" />
            <rect x="611" y="108" width="132" height="24" rx="12" fill="#0f172a" stroke={SKY} strokeOpacity="0.65" />
            <text x="677" y="124" textAnchor="middle" fill={SKY} fontSize="11" fontWeight="750">
              Angle: {tilt.toFixed(1)}°
            </text>
          </g>
        )}
      </g>

      {/* Bottom Telemetry Bar */}
      <g transform="translate(480 403)">
        <rect x="-248" y="-14" width="496" height="26" rx="13" className="art-pill-bg" />
        <text y="3" textAnchor="middle" className="art-mint" fontSize="11.5" fontWeight="680">
          {statusTexts[subStep]}
        </text>
      </g>
    </g>
  )
}

/* Stage 3: Single-Pass CRAFT Heatmap + Parallel PARSeq/RapidOCR Decoding */
function SceneOcr({ p }: { p: number }) {
  const pulseT = smooth(ramp(p, 0.04, 0.24))
  const decodeT = smooth(ramp(p, 0.2, 0.56))
  const scaleT = smooth(ramp(p, 0.42, 0.64))
  const maskT = smooth(ramp(p, 0.72, 0.94))

  const regions = [
    { x: 158, y: 169, w: 35, h: 22, raw: 'V1', title: 'Source ID', decoded: 'Voltage V1', color: '#d97706', cls: 'art-gold' },
    { x: 156, y: 225, w: 39, h: 22, raw: '5 V', title: 'Supply Value', decoded: 'Bias = 5.0 V', color: '#0284c7', cls: 'art-sky' },
    {
      x: 300,
      y: 102,
      w: 84,
      h: 23,
      raw: decodeT > 0.45 ? '1 kΩ' : '1 hΩ',
      title: 'SI Prefix × 1,000',
      decoded: scaleT > 0.5 ? 'R1 = 1000 Ω' : 'R1 = 1 kΩ',
      color: '#0d9488',
      cls: 'art-mint'
    },
    { x: 496, y: 199, w: 35, h: 22, raw: 'D1', title: 'Diode ID', decoded: 'Silicon D1', color: '#7c3aed', cls: 'art-lilac' }
  ]

  return (
    <g>
      <rect x="122" y="62" width="414" height="314" rx="15" fill="#ffffff" stroke="rgba(15,23,42,0.08)" filter="url(#paperShadow)" />

      <g transform="translate(132 88) scale(0.655)">
        <Schematic print inkColor="#0f172a" wireWidth={4.4} showGround />
      </g>

      {p < 0.3 && (
        <rect x="128" y="68" width="402" height="302" rx="11" fill={GOLD} fillOpacity={0.12 * Math.sin(pulseT * Math.PI)} />
      )}

      {regions.map(rg => {
        const t = easeOutBack(ramp(p, 0.08, 0.24))
        if (t <= 0.02) return null
        const cx = rg.x + rg.w / 2
        const cy = rg.y + rg.h / 2
        const s = 1.14 - 0.14 * t
        return (
          <g key={rg.title} transform={`translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})`} opacity={Math.min(1, t * 1.4)}>
            <rect
              className="ocr-box"
              x={rg.x}
              y={rg.y}
              width={rg.w}
              height={rg.h}
              rx="4"
              fill={rg.color}
              fillOpacity="0.16"
              stroke={rg.color}
              strokeWidth="1.8"
              strokeDasharray={maskT > 0.35 ? '3 2' : undefined}
            />
          </g>
        )
      })}

      {/* Right Panel: 4 Parallel OCR Decoder Cards */}
      <g transform="translate(556 44)">
        <text x="0" y="14" className="art-gold" fontSize="11" fontWeight="760" letterSpacing="0.85">
          CRAFT + PARSEQ · SINGLE-PASS OCR
        </text>
        {regions.map((rg, i) => {
          const cardT = smooth(ramp(decodeT, 0, 0.6))
          return (
            <g key={rg.title} transform={`translate(${(1 - cardT) * 12} ${28 + i * 74})`} opacity={0.3 + cardT * 0.7} filter="url(#paperShadow)">
              <rect width="280" height="62" rx="13" fill="url(#cardSurfaceGrad)" className="art-card-rim" />
              <rect x="0" y="12" width="3.5" height="38" rx="1.75" fill={rg.color} />
              <rect x="12" y="12" width="68" height="38" rx="9" className="art-well" stroke={rg.color} strokeOpacity="0.45" />
              <text x="46" y="36" textAnchor="middle" className={rg.cls} fontFamily="monospace" fontSize="14" fontWeight="750">
                {rg.raw}
              </text>
              <path d="M88 31h16" stroke={MINT} strokeWidth="2" />
              <polygon points="109,31 101,27 101,35" fill={MINT} />
              <text x="118" y="26" className="art-mint" fontSize="10" fontWeight="750">
                {rg.title.toUpperCase()}
              </text>
              <text x="118" y="45" className="flow-card-title art-ink" fontSize="13.5">
                {rg.decoded}
              </text>
            </g>
          )
        })}

        <g transform="translate(0 326)" opacity={0.4 + maskT * 0.6}>
          <rect width="280" height="34" rx="10" className="art-pill-bg" stroke={MINT} strokeOpacity={maskT > 0.5 ? 0.65 : 0.25} />
          <text x="140" y="21" textAnchor="middle" className="art-mint" fontSize="11" fontWeight="700">
            {maskT > 0.5 ? 'Text mask saved ✓ (Used in Wire Trace)' : 'Preparing text mask for Wire Trace…'}
          </text>
        </g>
      </g>
    </g>
  )
}

/* Stage 4: YOLO26m Single-Shot Detection (Labels Intact) + Crop All 4 Components */
function SceneYolo({ p }: { p: number }) {
  const pulseT = smooth(ramp(p, 0.04, 0.24))
  const boxT = easeOutBack(ramp(p, 0.1, 0.26))
  const boxes: readonly {
    x: number
    y: number
    w: number
    h: number
    label: string
    cls: string
    artCls: string
    tagX: number
    tagY: number
    color: string
    sym: string
  }[] = [
    { x: 208, y: 196, w: 66, h: 37, label: 'V1 · voltage', cls: 'voltage', artCls: 'art-gold', tagX: 318, tagY: 215, color: '#d97706', sym: 'bat' },
    { x: 342, y: 124, w: 94, h: 39, label: 'R1 · resistor', cls: 'resistor', artCls: 'art-sky', tagX: 389, tagY: 181, color: '#0284c7', sym: 'res' },
    { x: 363, y: 288, w: 46, h: 38, label: 'G1 · gnd', cls: 'gnd', artCls: 'art-mint', tagX: 458, tagY: 312, color: '#0d9488', sym: 'gnd' },
    { x: 500, y: 186, w: 61, h: 55, label: 'D1 · diode', cls: 'diode', artCls: 'art-lilac', tagX: 448, tagY: 215, color: '#7c3aed', sym: 'dio' }
  ]
  const foundCount = boxT > 0.1 ? 4 : 0

  return (
    <g>
      <rect x="122" y="60" width="474" height="318" rx="15" fill="#ffffff" stroke="rgba(15,23,42,0.08)" filter="url(#paperShadow)" />

      <g transform="translate(162 84) scale(0.71)">
        <Schematic print inkColor="#0f172a" wireWidth={4.4} showGround />
      </g>

      {p < 0.28 && (
        <rect x="128" y="66" width="462" height="306" rx="11" fill={SKY} fillOpacity={0.12 * Math.sin(pulseT * Math.PI)} />
      )}

      {boxT > 0.02 &&
        boxes.map(b => {
          const cx = b.x + b.w / 2
          const cy = b.y + b.h / 2
          const s = 1.14 - 0.14 * boxT
          return (
            <g key={b.label} opacity={Math.min(1, boxT * 1.4)}>
              <g transform={`translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})`}>
                <rect
                  className="yolo-box"
                  x={b.x}
                  y={b.y}
                  width={b.w}
                  height={b.h}
                  rx="5"
                  stroke={b.color}
                  strokeWidth="1.9"
                  fill={b.color}
                  fillOpacity="0.12"
                />
                <path
                  d={`M${b.x} ${b.y + 8}V${b.y}h8 M${b.x + b.w - 8} ${b.y}h8v8 M${b.x} ${b.y + b.h - 8}v8h8 M${b.x + b.w - 8} ${b.y + b.h}h8v-8`}
                  stroke="#0f172a"
                  strokeWidth="1.8"
                  fill="none"
                />
              </g>
              <g transform={`translate(${b.tagX} ${b.tagY})`}>
                <rect x="-43" y="-11" width="86" height="22" rx="11" fill="#0f172a" stroke={b.color} strokeWidth="1.3" />
                <text y="3.5" textAnchor="middle" fill="#f8fafc" fontSize="10.2" fontWeight="700">
                  {b.label}
                </text>
              </g>
            </g>
          )
        })}

      {/* Right Crop Tray */}
      <g transform="translate(612 44)">
        <text x="0" y="14" className="art-sky" fontSize="11" fontWeight="760" letterSpacing="0.85">
          CROPPED FOR ORIENTATION ({foundCount}/4)
        </text>
        {boxes.map((b, i) => {
          const cropT = smooth(ramp(p, 0.28 + i * 0.06, 0.44 + i * 0.06))
          return (
            <g key={b.cls} transform={`translate(${(1 - cropT) * 14} ${28 + i * 74})`} opacity={0.22 + 0.78 * cropT} filter="url(#paperShadow)">
              <rect width="224" height="62" rx="13" fill="url(#cardSurfaceGrad)" className="art-card-rim" />
              <rect x="10" y="9" width="52" height="44" rx="9" fill="#ffffff" stroke={b.color} strokeOpacity="0.65" strokeWidth="1.3" />
              <g stroke="#0f172a" strokeWidth="2.3" fill="none" strokeLinecap="round" strokeLinejoin="round">
                {b.sym === 'bat' && <path d="M21 25h30 M26 37h20 M36 15v10 M36 37v10" />}
                {b.sym === 'res' && <path d="M16 31h6l3 -8 6 16 6 -16 6 16 3 -8h6" />}
                {b.sym === 'gnd' && <path d="M36 17v11 M23 28h26 M27 34h18 M31 40h10" />}
                {b.sym === 'dio' && <path d="M36 14v8 M25 22h22l-11 16z M24 38h24 M36 38v10" />}
              </g>
              <text x="72" y="27" className={b.artCls} fontSize="9.5" fontWeight="750">
                CROP {i + 1} · {b.cls.toUpperCase()}
              </text>
              <text x="72" y="45" className="flow-card-title art-ink" fontSize="12.5">
                → OrientationNet
              </text>
            </g>
          )
        })}

        <g transform="translate(0 326)" opacity={0.45 + 0.55 * ramp(p, 0.45, 0.72)}>
          <rect width="224" height="34" rx="10" className="art-pill-bg" stroke={SKY} strokeOpacity="0.4" />
          <text x="112" y="21" textAnchor="middle" className="art-sky" fontSize="10.5" fontWeight="700">
            YOLO26m · Single pass · 93.96% mAP50
          </text>
        </g>
      </g>
    </g>
  )
}

/* Stage 5: 2x2 Elevated Studio Grid of All 4 Crops */
function ScenePolarity({ p }: { p: number }) {
  const pulseT = ramp(p, 0.35, 0.96)
  const crops = [
    {
      x: 124,
      y: 62,
      name: 'V1 · voltage',
      state: 'direction: up',
      pins: 'Pin a (+) top · Pin b (−) bottom',
      sub: '4 directions · battery_plates → voltage',
      color: GOLD,
      sym: 'bat',
      at: 0.08
    },
    {
      x: 490,
      y: 62,
      name: 'R1 · resistor',
      state: 'axis: horizontal',
      pins: 'Pins a ↔ b (non-polarized)',
      sub: '2 axes (horizontal / vertical)',
      color: SKY,
      sym: 'res',
      at: 0.22
    },
    {
      x: 124,
      y: 236,
      name: 'G1 · gnd',
      state: 'direction: down',
      pins: 'Pin a = 0 V reference (top)',
      sub: '4 directions (up / right / down / left)',
      color: MINT,
      sym: 'gnd',
      at: 0.36
    },
    {
      x: 490,
      y: 236,
      name: 'D1 · diode',
      state: 'direction: down',
      pins: 'Anode a (top) → Cathode k (bar)',
      sub: 'Forward a → k ✓ · Reverse blocked',
      color: INDIGO,
      sym: 'dio',
      at: 0.48
    }
  ] as const

  return (
    <g>
      <text x="124" y="44" className="art-lilac" fontSize="11.5" fontWeight="760" letterSpacing="0.95">
        ORIENTATIONNET V3 · 4 CROPPED COMPONENTS
      </text>

      {crops.map(c => {
        const done = p >= c.at + 0.14
        const reveal = smooth(ramp(p, c.at, c.at + 0.18))
        return (
          <g key={c.name} transform={`translate(${c.x} ${c.y})`} filter="url(#paperShadow)">
            <rect
              width="346"
              height="156"
              rx="16"
              fill="url(#cardSurfaceGrad)"
              stroke={done ? c.color : 'rgba(148,163,184,0.22)'}
              strokeOpacity={done ? 0.55 : 0.6}
              strokeWidth="1.3"
            />
            <rect x="0" y="24" width="3.5" height="108" rx="1.75" fill={c.color} opacity={done ? 0.95 : 0.35} />

            {/* Tactile White Paper Crop */}
            <rect x="16" y="16" width="104" height="124" rx="11" fill="#ffffff" stroke="rgba(15,23,42,0.08)" />
            <g stroke="#0f172a" strokeWidth="3.1" fill="none" strokeLinecap="round" strokeLinejoin="round">
              {c.sym === 'bat' && (
                <>
                  <path d="M68 30v34 M41 64h54 M51 86h34 M68 86v36" />
                  <text x="75" y="48" fill={GOLD_INK} stroke="none" fontSize="11.5" fontWeight="800">+ a</text>
                  <text x="75" y="112" fill="#475569" stroke="none" fontSize="11.5" fontWeight="800">− b</text>
                  <text x="26" y="44" fill={GOLD_INK} stroke="none" fontSize="13.5" fontWeight="900">↑</text>
                </>
              )}
              {c.sym === 'res' && (
                <>
                  <path d="M23 78h14l6 -16 12 32 12 -32 12 32 6 -16h16" />
                  <text x="31" y="54" fill={SKY_INK} stroke="none" fontSize="12" fontWeight="800">a</text>
                  <text x="97" y="54" fill={SKY_INK} stroke="none" fontSize="12" fontWeight="800">b</text>
                  <text x="68" y="122" textAnchor="middle" fill={SKY_INK} stroke="none" fontSize="12.5" fontWeight="750">← horiz →</text>
                </>
              )}
              {c.sym === 'gnd' && (
                <>
                  <path d="M68 38v28 M38 66h60 M46 80h44 M55 94h26" />
                  <text x="80" y="48" fill={MINT_INK} stroke="none" fontSize="11.5" fontWeight="800">a (0V)</text>
                  <text x="68" y="122" textAnchor="middle" fill={MINT_INK} stroke="none" fontSize="13.5" fontWeight="900">↓</text>
                </>
              )}
              {c.sym === 'dio' && (
                <>
                  <path d="M68 28v24 M44 52h48l-24 40z M42 92h52 M68 92v32" />
                  <text x="81" y="42" fill={MINT_INK} stroke="none" fontSize="12" fontWeight="800">a</text>
                  <text x="83" y="114" fill={GOLD_INK} stroke="none" fontSize="12" fontWeight="800">k</text>
                  {pulseT > 0 && (
                    <circle cx="68" cy={30 + ((pulseT * 1.4) % 1) * 92} r="5.2" fill={MINT} stroke="#071522" strokeWidth="1.5" />
                  )}
                </>
              )}
            </g>

            {/* Details */}
            <text x="136" y="40" className="art-ink" fontSize="15.5" fontWeight="740">
              {c.name}
            </text>

            <rect
              x="136"
              y="54"
              width="192"
              height="26"
              rx="13"
              fill={done ? '#0d9488' : 'url(#cardSurfaceGrad)'}
              fillOpacity={done ? 0.14 : 1}
              stroke={done ? MINT : 'rgba(148,163,184,0.35)'}
              opacity={0.45 + 0.55 * reveal}
            />
            <text x="232" y="71" textAnchor="middle" className={done ? 'art-mint' : 'art-muted'} fontSize="11.5" fontWeight="750">
              {done ? `✓ ${c.state}` : 'Classifying crop…'}
            </text>

            <text x="136" y="104" className="art-ink" fontSize="12" fontWeight="650">
              {c.pins}
            </text>
            <text x="136" y="128" className="art-muted" fontSize="10.5" fontWeight="550">
              {c.sub}
            </text>
          </g>
        )
      })}
    </g>
  )
}

/* Stage 6: Preprocess (Invert White→Black bg + White fg & Mask Text) → Cut Symbols + 1px Skeleton → 7-Pin Flood-Fill + Loupe */
function SceneWireTrace({ p, joinDot }: { p: number; joinDot?: boolean }) {
  const invertT = smooth(ramp(p, 0.04, 0.22))
  const maskT = smooth(ramp(p, 0.06, 0.22))
  const cutT = ramp(p, 0.22, 0.34)
  const erodeT = smooth(ramp(p, 0.28, 0.5))
  const floodT = smooth(ramp(p, 0.48, 0.8))
  const joined = joinDot !== undefined ? joinDot : p > 0.76

  // Preprocess color inversion: White paper (#ffffff) + Black ink (#18181b) -> Black binary mask (#06080d) + White foreground (#ffffff)
  const bgValR = Math.round(255 - 249 * invertT)
  const bgValG = Math.round(255 - 247 * invertT)
  const bgValB = Math.round(255 - 242 * invertT)
  const fgValR = Math.round(24 + 231 * invertT)
  const fgValG = Math.round(24 + 231 * invertT)
  const fgValB = Math.round(27 + 228 * invertT)
  const maskBg = `rgb(${bgValR}, ${bgValG}, ${bgValB})`
  const maskFg = `rgb(${fgValR}, ${fgValG}, ${fgValB})`

  const wireThickness = 11 * (1 - erodeT) + 2
  const phaseLabel =
    p < 0.25
      ? 'Preprocess: Invert white bg → black bg + white ink (text masked)'
      : p < 0.54
        ? 'Skeletonize: Cut 4 symbols (7 pins) → thin white ink to 1 px'
        : 'Trace: Flood-fill 1 px white skeleton (incl. G1.a) → N1, N2, GND'
  const stageBadge = invertT < 0.5 ? 'WHITE BG · BLACK INK' : p < 0.54 ? 'BLACK BG · WHITE 1px' : 'BLACK BG + NODES'

  return (
    <g>
      {/* Left: Card + Inverting Binary Mask Viewport */}
      <g filter="url(#paperShadow)">
        <rect x="122" y="42" width="428" height="354" rx="16" fill="url(#cardSurfaceGrad)" className="art-card-rim" />
        <text x="138" y="66" className="art-lilac" fontSize="10.5" fontWeight="760" letterSpacing="0.8">
          PREPROCESS &amp; SKELETONIZE
        </text>
        <rect x="376" y="52" width="160" height="20" rx="10" fill={invertT > 0.4 ? '#090c12' : '#f4f4f5'} stroke={LILAC} strokeOpacity="0.45" />
        <text x="456" y="65.5" textAnchor="middle" fill={invertT > 0.4 ? '#ffffff' : '#18181b'} fontSize="8.8" fontWeight="740" letterSpacing="0.3">
          {stageBadge}
        </text>
        <rect x="136" y="78" width="400" height="270" rx="12" fill={maskBg} stroke="rgba(148,163,184,0.28)" strokeWidth="1.2" />
      </g>

      <g transform="translate(132 76) scale(0.71)">
        <Schematic
          hideLabels={maskT}
          hideSymbols={cutT}
          ghostMode
          wireColor={maskFg}
          inkColor={maskFg}
          wireWidth={wireThickness}
          nodes={floodT > 0.02}
          nodeProgress={floodT}
          showGround
        />
        {/* 7 Precision Pin Anchors preserved around erased symbol bodies (including Ground G1.a) */}
        {PINS.map(([x, y], i) => (
          <g key={i} opacity={Math.max(0.15, cutT)}>
            <circle className="pin-anchor" cx={x} cy={y} r="7" fill={GOLD} stroke="#07090e" strokeWidth="2.4" />
            <circle cx={x} cy={y} r="2.2" fill="#07090e" />
          </g>
        ))}
        {floodT > 0.78 && (
          <circle cx="315" cy="295" r={10 + (floodT - 0.78) * 32} fill="none" stroke={MINT} strokeOpacity={Math.max(0, 1 - (floodT - 0.78) * 4.5)} strokeWidth="2" />
        )}
      </g>

      <g transform="translate(336 372)">
        <rect x="-192" y="-13" width="384" height="26" rx="13" className="art-pill-bg" />
        <text y="4" textAnchor="middle" className="art-lilac" fontSize="10.8" fontWeight="700">
          {phaseLabel}
        </text>
      </g>

      {/* Right: Optical Inspection Loupe */}
      <g transform="translate(566 42)" filter="url(#paperShadow)">
        <rect width="272" height="354" rx="16" fill="url(#cardSurfaceGrad)" className="art-card-rim" />
        <text x="136" y="28" textAnchor="middle" className="art-lilac" fontSize="11" fontWeight="760" letterSpacing="0.9">
          3 · CROSSING INSPECTION LOUPE
        </text>
        <g transform="translate(136 174)">
          <circle r="97" fill="none" stroke="rgba(148,163,184,0.28)" strokeWidth="1.4" />
          <circle r="90" fill="url(#loupeGlass)" stroke={joined ? MINT : GOLD} strokeOpacity="0.82" strokeWidth="2" />
          {Array.from({ length: 12 }, (_, idx) => {
            const ang = (idx * 30 * Math.PI) / 180
            return (
              <line
                key={idx}
                x1={Math.cos(ang) * 85}
                y1={Math.sin(ang) * 85}
                x2={Math.cos(ang) * 89}
                y2={Math.sin(ang) * 89}
                stroke="#64748b"
                strokeWidth="1.4"
              />
            )
          })}

          <path d="M0 -68V68" stroke={MINT} strokeWidth="5" strokeLinecap="round" />
          {joined ? (
            <path d="M-68 0H68" stroke={MINT} strokeWidth="5" strokeLinecap="round" />
          ) : (
            <path d="M-68 0H-18 C-14 -22 14 -22 18 0 H68" stroke={GOLD} strokeWidth="5" fill="none" strokeLinecap="round" />
          )}

          <circle
            cx={-62 + ((p * 250) % 124)}
            cy={joined ? 0 : Math.abs(-62 + ((p * 250) % 124)) < 18 ? -16 : 0}
            r="4.8"
            fill={joined ? MINT : GOLD}
            stroke="#ffffff"
            strokeOpacity="0.8"
            strokeWidth="1.1"
          />
          <circle cx="0" cy={-62 + ((p * 210 + 55) % 124)} r="4.8" fill={MINT} stroke="#ffffff" strokeOpacity="0.8" strokeWidth="1.1" />

          {joined ? (
            <>
              <circle r="15" fill={MINT} fillOpacity="0.2" />
              <circle r="8.5" fill={MINT} stroke="#ffffff" strokeWidth="1.8" />
            </>
          ) : (
            <circle r="22" fill="none" stroke={GOLD} strokeOpacity="0.65" strokeWidth="1.6" strokeDasharray="4 4" />
          )}
        </g>
        <text x="136" y="302" textAnchor="middle" className={joined ? 'art-mint' : 'art-gold'} fontSize="13.5" fontWeight="750">
          {joined ? 'Junction Dot → 1 Merged Node' : 'Bridge Hop → 2 Separate Nodes'}
        </text>
        <text x="136" y="324" textAnchor="middle" className="art-muted" fontSize="11.5">
          {joined ? 'Both conductors share potential' : 'Signals cross cleanly without mixing'}
        </text>
      </g>
    </g>
  )
}

/* Stage 7: Optical Telemetry Schematic -> Frosted Sonoma JSON Netlist Card */
function SceneNetlist({ p, activeGroup, onHover }: { p: number; activeGroup: 'parts' | 'wires' | 'probe' | null; onHover?: (g: 'parts' | 'wires' | 'probe' | null) => void }) {
  const stepHighlight = activeGroup || (p < 0.34 ? 'parts' : p < 0.7 ? 'wires' : 'probe')
  const partT = smooth(ramp(p, 0.06, 0.28))
  const wireT = smooth(ramp(p, 0.34, 0.62))
  const probeT = smooth(ramp(p, 0.66, 0.88))

  return (
    <g>
      {/* Left Optical Schematic Viewport */}
      <rect x="122" y="46" width="346" height="346" rx="16" fill="#0b1220" stroke="rgba(148,163,184,0.22)" filter="url(#paperShadow)" />
      <g transform="translate(102 108) scale(0.58)">
        <Schematic nodes nodeProgress={1} showGround highlight={stepHighlight} />
      </g>

      {stepHighlight === 'parts' && (
        <path d="M288 157 C380 132 420 132 482 135" fill="none" stroke={GOLD} strokeWidth="2.2" strokeDasharray="5 4" />
      )}
      {stepHighlight === 'wires' && (
        <path d="M404 157 C435 190 452 222 482 237" fill="none" stroke={LILAC} strokeWidth="2.2" strokeDasharray="5 4" />
      )}
      {stepHighlight === 'probe' && (
        <path d="M404 200 C435 256 452 310 482 330" fill="none" stroke={MINT} strokeWidth="2.2" strokeDasharray="5 4" />
      )}

      <g transform="translate(482 46)" filter="url(#paperShadow)">
        <rect width="356" height="346" rx="16" fill="#09101c" stroke="rgba(148,163,184,0.22)" />
        <rect width="356" height="34" rx="16" fill="#111a2b" />
        <circle cx="20" cy="17" r="4.5" fill={ROSE} opacity="0.88" />
        <circle cx="34" cy="17" r="4.5" fill={GOLD} opacity="0.88" />
        <circle cx="48" cy="17" r="4.5" fill={MINT} opacity="0.88" />
        <text x="68" y="21" fill="#94a3b8" fontFamily="monospace" fontSize="11.5" fontWeight="650">circuit.v1.json</text>

        <g
          opacity={0.55 + partT * 0.45}
          onMouseEnter={() => onHover?.('parts')}
          onMouseLeave={() => onHover?.(null)}
          style={{ cursor: 'pointer' }}
        >
          <rect
            x="14"
            y="46"
            width="328"
            height="86"
            rx="10"
            fill={stepHighlight === 'parts' ? '#172336' : '#0d1523'}
            stroke={stepHighlight === 'parts' ? GOLD : '#ffffff'}
            strokeOpacity={stepHighlight === 'parts' ? 0.65 : 0.06}
          />
          <text x="26" y="70" fill={GOLD} fontFamily="monospace" fontSize="13">&quot;parts&quot;: [</text>
          <text x="38" y="92" fill="#e2e8f0" fontFamily="monospace" fontSize="12.2">{`{ "id": "V1", "k": "V", "bias": 5 },`}</text>
          <text x="38" y="112" fill="#e2e8f0" fontFamily="monospace" fontSize="12.2">{`{ "id": "R1", "k": "R", "value": 1000 }`}</text>
        </g>

        <g
          opacity={0.55 + wireT * 0.45}
          onMouseEnter={() => onHover?.('wires')}
          onMouseLeave={() => onHover?.(null)}
          style={{ cursor: 'pointer' }}
        >
          <rect
            x="14"
            y="142"
            width="328"
            height="98"
            rx="10"
            fill={stepHighlight === 'wires' ? '#1b1d36' : '#0d1523'}
            stroke={stepHighlight === 'wires' ? LILAC : '#ffffff'}
            strokeOpacity={stepHighlight === 'wires' ? 0.65 : 0.06}
          />
          <text x="26" y="166" fill={LILAC} fontFamily="monospace" fontSize="13">&quot;wires&quot;: [</text>
          <text x="38" y="188" fill="#e2e8f0" fontFamily="monospace" fontSize="12.2">{JSON.stringify(example.wires.slice(0, 2)).slice(1, -1)},</text>
          <text x="38" y="208" fill="#e2e8f0" fontFamily="monospace" fontSize="12.2">{JSON.stringify(example.wires.slice(2)).slice(1, -1)}</text>
          <text x="26" y="228" fill={LILAC} fontFamily="monospace" fontSize="13">],</text>
        </g>

        <g
          opacity={0.55 + probeT * 0.45}
          onMouseEnter={() => onHover?.('probe')}
          onMouseLeave={() => onHover?.(null)}
          style={{ cursor: 'pointer' }}
        >
          <rect
            x="14"
            y="250"
            width="328"
            height="68"
            rx="10"
            fill={stepHighlight === 'probe' ? '#0e282a' : '#0d1523'}
            stroke={stepHighlight === 'probe' ? MINT : '#ffffff'}
            strokeOpacity={stepHighlight === 'probe' ? 0.65 : 0.06}
          />
          <text x="26" y="278" fill={MINT} fontFamily="monospace" fontSize="13">{`"probe": "D1.a",`}</text>
          <text x="26" y="300" fill="#94a3b8" fontFamily="monospace" fontSize="12.2">{`"duration": 0.005`}</text>
        </g>
      </g>
    </g>
  )
}

/* Stage 8: Pipes Converge (Gold + Mint -> Iris) -> Streaming Lesson + Teacher Stamp */
function SceneLessonConverge({ p }: { p: number }) {
  const mergeT = smooth(ramp(p, 0.05, 0.34))
  const streamT = clamp((p - 0.3) / 0.44)
  const publishT = smooth(ramp(p, 0.72, 0.92))
  const promptQ = 'How does D1 current change as V1 increases?'
  const typedQ = promptQ.slice(0, Math.ceil(promptQ.length * Math.min(1, streamT * 1.3)))

  return (
    <g>
      <defs>
        <linearGradient id="mergeTopVert" gradientUnits="userSpaceOnUse" x1="214" y1="16" x2="214" y2="196">
          <stop offset="0%" stopColor={GOLD} />
          <stop offset="100%" stopColor={LILAC} />
        </linearGradient>
        <linearGradient id="mergeBotVert" gradientUnits="userSpaceOnUse" x1="214" y1="262" x2="214" y2="228">
          <stop offset="0%" stopColor={MINT} />
          <stop offset="100%" stopColor={LILAC} />
        </linearGradient>
      </defs>

      <path d="M214 16 V164" stroke="url(#pipeShellGrad)" strokeWidth="13" />
      <path d="M214 16 V164" stroke="url(#mergeTopVert)" strokeOpacity="0.88" strokeWidth="4" />
      <path d="M214 20 V160" className="pipe-flow-dashes" stroke="#fff" strokeOpacity="0.72" strokeWidth="1.8" />
      <g transform="translate(214 66)" filter="url(#paperShadow)">
        <rect x="-88" y="-22" width="176" height="44" rx="12" fill="url(#cardSurfaceGrad)" stroke={GOLD} strokeOpacity="0.58" />
        <text y="-3" textAnchor="middle" className="art-gold" fontSize="10" fontWeight="760">CONTEXT PIPE (FROM STEP 1)</text>
        <text y="13" textAnchor="middle" className="art-ink" fontSize="11.5" fontWeight="650">Aim: Forward current</text>
      </g>

      <path d="M104 220 H148 Q166 220 176 238 L196 262" fill="none" stroke={MINT} strokeWidth="3.5" />
      <g transform="translate(214 282)" filter="url(#paperShadow)">
        <rect x="-88" y="-22" width="176" height="44" rx="12" fill="url(#cardSurfaceGrad)" stroke={MINT} strokeOpacity="0.58" />
        <text y="-3" textAnchor="middle" className="art-mint" fontSize="10" fontWeight="760">MAIN PIPE (FROM STEP 7)</text>
        <text y="13" textAnchor="middle" className="art-ink" fontSize="11.5" fontWeight="650">Controls: V1, R1, D1</text>
      </g>

      <path d="M214 164 V196" stroke="url(#mergeTopVert)" strokeWidth="4" />
      <path d="M214 260 V228" stroke="url(#mergeBotVert)" strokeWidth="4" />
      <g transform={`translate(214 212) scale(${0.88 + 0.16 * mergeT})`}>
        <circle r="35" fill={LILAC} fillOpacity="0.12" />
        <circle r="29" fill="#18162c" stroke={LILAC} strokeWidth="2" />
        <text y="-2" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="750">LLM</text>
        <text y="11" textAnchor="middle" fill={LILAC} fontSize="9.5" fontWeight="700">MERGE</text>
      </g>

      <path d="M244 212 H346" stroke={LILAC} strokeWidth="4" strokeOpacity={0.3 + 0.7 * mergeT} />
      <path d="M250 212 H340" className="pipe-flow-dashes" stroke="#fff" strokeWidth="2" opacity={streamT > 0 ? 0.9 : 0.2} />

      <g transform="translate(346 38)" filter="url(#paperShadow)">
        <rect width="492" height="364" rx="16" fill="url(#cardSurfaceGrad)" stroke={publishT > 0.5 ? MINT : LILAC} strokeOpacity="0.48" strokeWidth="1.4" />
        <text x="24" y="34" className="art-lilac" fontSize="11" fontWeight="760" letterSpacing="0.95">
          GEMINI / GPT-OSS · 8 STRUCTURED FIELDS
        </text>
        <path d="M24 48H468" stroke="rgba(148,163,184,0.22)" />

        <text x="24" y="76" className="art-gold" fontSize="11.5" fontWeight="720">opening_question</text>
        <rect x="24" y="86" width="444" height="44" rx="9" className="art-well" />
        <text x="36" y="113" className="art-ink" fontSize="14.5" fontWeight="560">
          {typedQ}{streamT > 0 && streamT < 0.85 ? '▏' : ''}
        </text>

        <g opacity={ramp(streamT, 0.35, 0.75)}>
          <text x="24" y="162" className="art-mint" fontSize="11.5" fontWeight="720">action</text>
          <rect x="24" y="172" width="444" height="42" rx="9" className="art-well" />
          <text x="36" y="198" className="art-ink" fontSize="14" fontWeight="560">
            Increase V1 in small steps and observe D1 current.
          </text>

          <text x="24" y="242" className="art-sky" fontSize="11.5" fontWeight="720">prediction</text>
          <rect x="24" y="252" width="444" height="42" rx="9" className="art-well" />
          <text x="36" y="278" className="art-ink" fontSize="14" fontWeight="560">
            Predict what happens if R1 doubles from 1 kΩ to 2 kΩ.
          </text>
        </g>

        <g transform={`translate(24 ${322 - publishT * 12})`} opacity={publishT}>
          <rect width="444" height="42" rx="11" fill="#0d9488" fillOpacity="0.16" stroke={MINT} strokeOpacity="0.65" />
          <text x="18" y="26" className="art-ink" fontSize="13" fontWeight="650">
            Teacher Review: Verified against Figure 1
          </text>
          <rect x="326" y="8" width="106" height="26" rx="13" fill={MINT} />
          <text x="379" y="25" textAnchor="middle" fill="#06191a" fontSize="11" fontWeight="800">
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
      <svg className="tour-art tour-art-live" viewBox="0 18 640 330" aria-hidden="true">
        <defs>
          <radialGradient id="diodeGlowGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={MINT} stopOpacity={0.55 * diodeGlow} />
            <stop offset="100%" stopColor={MINT} stopOpacity="0" />
          </radialGradient>
        </defs>
        {diodeGlow > 0.05 && <circle cx="520" cy="185" r="64" fill="url(#diodeGlowGrad)" />}
        <Schematic v={v} r={r} currentMa={ma} showGround />
        <text x="348" y="325" fill={MINT} fontSize="13.5" fontWeight="740">GND · 0 V</text>
        {vd !== undefined && (
          <g>
            <g transform="translate(320 120)">
              <rect x="-56" y="-12" width="112" height="22" rx="11" fill="#0e1726" stroke={GOLD} strokeOpacity="0.7" />
              <text y="3" textAnchor="middle" fill={GOLD} fontSize="11.5" fontWeight="750">
                V_R1 = {vDropR.toFixed(2)} V
              </text>
            </g>
            <g transform="translate(432 185)">
              <rect x="-56" y="-12" width="112" height="22" rx="11" fill="#0d2628" stroke={MINT} strokeOpacity="0.7" />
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
        {step === 2 && <SceneOcr p={progress} />}
        {step === 3 && <SceneYolo p={progress} />}
        {step === 4 && <ScenePolarity p={progress} />}
        {step === 5 && <SceneWireTrace p={progress} joinDot={joinDot} />}
        {step === 6 && <SceneNetlist p={progress} activeGroup={netlistGroup} onHover={onNetlistHover} />}
        {step === 7 && <SceneLessonConverge p={progress} />}
      </PipeFrame>
    </svg>
  )
}
