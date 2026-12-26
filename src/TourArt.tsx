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
  currentMa = 0
}: SchematicProps) {
  const baseStroke = print ? INK : MINT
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
      <g opacity={1 - hideLabels} fill={print ? INK : '#f2f8ff'} stroke="none" textAnchor="middle" className="svg-label">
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

/* Stage 1: PDF Opening -> Flowchart Split -> Circuit Image Hand-off */
function ScenePdfSplit({ p }: { p: number }) {
  const openT = smooth(ramp(p, 0, 0.22))
  const splitT = smooth(ramp(p, 0.18, 0.56))
  const handoffT = smooth(ramp(p, 0.48, 0.88))
  const intoPipeT = smooth(ramp(p, 0.82, 0.98))

  // Circuit image physically lifts from page (215, 210) -> flowchart hub -> handoff capsule (710, 220) -> pipe (868, 220)
  const cardX = handoffT < 1 ? 156 + handoffT * 468 : 624 + intoPipeT * 185
  const cardY = handoffT < 1 ? 185 - Math.sin(handoffT * Math.PI) * 34 + handoffT * 10 : 195 + intoPipeT * 10
  const cardScale = 1 - intoPipeT * 0.48

  return (
    <g>
      {/* Left: Open Lab Manual Sheet */}
      <g transform={`translate(116 ${52 + (1 - openT) * 18})`}>
        {/* Back Cover */}
        <rect x="-8" y="8" width="212" height="332" rx="12" fill="#2a3d52" opacity={0.45 + 0.55 * openT} />
        {/* Page 1 */}
        <rect x="0" y="0" width="210" height="332" rx="10" fill={PAPER} />
        <text x="16" y="30" fill={INK} className="svg-doc-title">Diode characteristics</text>
        <text x="178" y="30" fill="#5e7286" fontSize="11" fontWeight="700">p. 1</text>

        {/* Aim block on sheet */}
        <rect x="14" y="42" width="182" height="44" rx="6" fill={GOLD} fillOpacity="0.18" stroke={GOLD} strokeWidth="1.5" />
        <path d="M24 58h140M24 72h104" stroke="#6d7e91" strokeWidth="5" strokeLinecap="round" />

        {/* Figure 1 block on sheet */}
        <rect
          x="14"
          y="96"
          width="182"
          height="136"
          rx="8"
          fill={handoffT > 0.05 ? '#dff7f0' : '#fff'}
          stroke={MINT}
          strokeWidth={handoffT > 0.05 ? 2.5 : 1.5}
          strokeDasharray={handoffT > 0.25 ? '5 4' : undefined}
        />
        <g transform="translate(22 102) scale(0.25)" opacity={handoffT > 0.2 ? 0.3 : 1}>
          <Schematic print />
        </g>
        <text x="105" y="224" textAnchor="middle" fill={INK} fontSize="11" fontWeight="700">
          Fig. 1 · Forward bias
        </text>

        {/* Table + Graph block on sheet */}
        <rect x="14" y="242" width="182" height="74" rx="6" fill="#edf1f7" stroke="#b6c3d0" strokeWidth="1.2" />
        <path d="M24 256h72v46H24z M24 272h72M24 287h72M60 256v46" stroke="#53687c" strokeWidth="1.4" fill="none" />
        <path d="M114 254v48h72 M118 296q42 0 58 -36" stroke="#53687c" strokeWidth="1.6" fill="none" />
      </g>

      {/* Flowchart Trunk from PDF to Split Node */}
      <path d="M326 220H372" stroke="#7890a8" strokeWidth="3" strokeDasharray="5 4" />
      <g transform="translate(414 220)">
        <polygon points="0,-32 42,0 0,32 -42,0" className="flow-diamond" />
        <text y="-2" textAnchor="middle" className="flow-diamond-text">SPLIT</text>
        <text y="11" textAnchor="middle" className="flow-diamond-sub">Page 1</text>
      </g>

      {/* Branch 1 (TOP): Aim & Procedure -> Up to Context Bus Pipe */}
      <path
        d="M414 188 V92 Q414 78 430 78 H555"
        fill="none"
        stroke={GOLD}
        strokeWidth="3.5"
        pathLength="1"
        strokeDasharray="1"
        strokeDashoffset={1 - splitT}
      />
      <g transform={`translate(560 40)`} opacity={ramp(splitT, 0.25, 0.7)}>
        <rect width="268" height="76" rx="12" className="flow-card flow-card-amber" />
        <text x="16" y="27" fill={GOLD} className="flow-card-kicker">1 · TEXT &amp; AIM BRANCH</text>
        <text x="16" y="49" className="flow-card-title">“Study forward diode current”</text>
        <text x="16" y="66" className="flow-card-sub">Sent via top Context Pipe → Lesson AI</text>
        {/* Pipe going up out of chamber */}
        <path d="M134 0V-26" stroke={GOLD} strokeWidth="6" />
        <polygon points="134,-33 127,-21 141,-21" fill={GOLD} />
      </g>

      {/* Branch 2 (MIDDLE): Figure 1 Circuit -> Handoff into Main Pipeline */}
      <path
        d="M456 220 H560"
        fill="none"
        stroke={MINT}
        strokeWidth="4"
        pathLength="1"
        strokeDasharray="1"
        strokeDashoffset={1 - splitT}
      />
      <rect
        x="560"
        y="156"
        width="268"
        height="128"
        rx="14"
        className="flow-card flow-card-mint"
        opacity={ramp(splitT, 0.15, 0.55)}
      />
      <text x="576" y="178" fill={MINT} className="flow-card-kicker" opacity={ramp(splitT, 0.2, 0.6)}>
        2 · CIRCUIT HANDOFF → PIPELINE
      </text>
      <path
        d="M828 220H866"
        stroke={MINT}
        strokeWidth="5"
        opacity={handoffT > 0.7 ? 1 : 0.25}
      />

      {/* Branch 3 (BOTTOM): Tables & Printed Curve -> Kept Separate */}
      <path
        d="M414 252 V348 Q414 362 430 362 H555"
        fill="none"
        stroke="#7b8fa6"
        strokeWidth="3"
        strokeDasharray="6 4"
        opacity={ramp(splitT, 0.2, 0.6)}
      />
      <g transform="translate(560 322)" opacity={ramp(splitT, 0.35, 0.8)}>
        <rect width="268" height="76" rx="12" className="flow-card flow-card-muted" />
        <text x="16" y="27" fill="#9fb2c7" className="flow-card-kicker">3 · TABLES &amp; PRINTED CURVE</text>
        <text x="16" y="49" className="flow-card-title">Observation Grid · Fig. 2</text>
        <text x="16" y="66" className="flow-card-sub">Parked separately (never wired as circuit)</text>
      </g>

      {/* Physically Flying Circuit Card handed off from Flowchart -> Output Pipe */}
      {handoffT > 0.02 && (
        <g transform={`translate(${cardX} ${cardY}) scale(${cardScale})`}>
          <rect x="-12" y="-12" width="194" height="114" rx="12" fill="#0d2331" stroke={MINT} strokeWidth="2.5" />
          <rect x="-6" y="-6" width="182" height="102" rx="8" fill={PAPER} />
          <g transform="translate(4 0) scale(0.26)">
            <Schematic print />
          </g>
          <rect x="28" y="88" width="114" height="20" rx="10" fill={MINT} />
          <text x="85" y="102" textAnchor="middle" fill="#08202a" fontSize="11" fontWeight="800">
            FIG. 1 → PIPE
          </text>
        </g>
      )}
    </g>
  )
}

/* Stage 2: OpenCV Laser Scan Deskew + Contrast + Denoise */
function SceneCleanScan({ p, wipe }: { p: number; wipe?: number }) {
  const activeWipe = wipe !== undefined ? wipe : smooth(ramp(p, 0.14, 0.86))
  const wipeX = 165 + activeWipe * 630
  const tilt = -6 * (1 - smooth(ramp(activeWipe, 0.15, 0.75)))

  return (
    <g>
      <defs>
        <clipPath id="scan-raw-clip">
          <rect x={wipeX} y="32" width={850 - wipeX} height="370" />
        </clipPath>
        <clipPath id="scan-clean-clip">
          <rect x="115" y="32" width={Math.max(0, wipeX - 115)} height="370" />
        </clipPath>
        <linearGradient id="laserGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={MINT} stopOpacity="0" />
          <stop offset="50%" stopColor={MINT} stopOpacity="0.45" />
          <stop offset="100%" stopColor={MINT} stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Raw Crooked & Speckled Scan (Right of Laser) */}
      <g clipPath="url(#scan-raw-clip)">
        <g transform="rotate(-6 480 220)">
          <rect x="180" y="54" width="600" height="328" rx="14" fill="#ece5d3" />
          <g transform="translate(220 74) scale(0.84)" opacity="0.42">
            <Schematic print />
          </g>
          {Array.from({ length: 72 }, (_, i) => (
            <circle
              key={i}
              cx={196 + ((i * 97) % 568)}
              cy={68 + ((i * 61) % 300)}
              r={1.4 + (i % 3) * 0.6}
              fill="#42515f"
              opacity="0.72"
            />
          ))}
        </g>
        <g transform="translate(690 76)">
          <rect x="-58" y="-13" width="116" height="24" rx="12" fill="#2a1f1a" stroke={GOLD} />
          <text y="3" textAnchor="middle" fill={GOLD} fontSize="11" fontWeight="700">RAW · TILT -6.2°</text>
        </g>
      </g>

      {/* Cleaned Deskewed High-Contrast Output (Left of Laser) */}
      <g clipPath="url(#scan-clean-clip)">
        <g transform={`rotate(${tilt * 0.15} 480 220)`}>
          <rect x="180" y="54" width="600" height="328" rx="14" className="clean-plate" />
          <g transform="translate(220 74) scale(0.84)">
            <Schematic />
          </g>
        </g>
        <g transform="translate(268 76)">
          <rect x="-66" y="-13" width="132" height="24" rx="12" fill="#092c27" stroke={MINT} />
          <text y="3" textAnchor="middle" fill={MINT} fontSize="11" fontWeight="700">CLEAN · ANGLE 0.0°</text>
        </g>
      </g>

      {/* Laser Beam Curtain */}
      <rect x={wipeX - 18} y="42" width="36" height="354" fill="url(#laserGrad)" />
      <line x1={wipeX} y1="42" x2={wipeX} y2="396" stroke={MINT} strokeWidth="3" />
      <circle cx={wipeX} cy="42" r="5" fill="#fff" />
      <circle cx={wipeX} cy="396" r="5" fill="#fff" />
    </g>
  )
}

/* Stage 3: YOLO26m Radar Scan + Target Reticles */
function SceneYolo({ p }: { p: number }) {
  const radarX = 165 + ramp(p, 0.08, 0.78) * 630
  const boxes: readonly { x: number; y: number; w: number; h: number; label: string; tagX: number; tagY: number; at: number }[] = [
    { x: 248, y: 204, w: 94, h: 54, label: 'V1 · Battery', tagX: 295, tagY: 300, at: 0.22 },
    { x: 405, y: 118, w: 138, h: 54, label: 'R1 · Resistor', tagX: 474, tagY: 94, at: 0.46 },
    { x: 602, y: 194, w: 82, h: 74, label: 'D1 · Diode', tagX: 643, tagY: 292, at: 0.68 }
  ]
  const foundCount = boxes.filter(b => p >= b.at).length

  return (
    <g>
      <g transform="translate(220 74) scale(0.84)">
        <Schematic hideLabels={1} />
      </g>

      {/* Radar sweep line */}
      {p < 0.85 && (
        <g opacity={1 - ramp(p, 0.76, 0.85)}>
          <rect x={radarX - 24} y="48" width="48" height="334" fill={SKY} fillOpacity="0.1" />
          <line x1={radarX} y1="48" x2={radarX} y2="382" stroke={SKY} strokeWidth="2.5" strokeDasharray="6 4" />
        </g>
      )}

      {/* Detection Reticles */}
      {boxes.map((b, i) => {
        const t = easeOutBack(ramp(p, b.at, b.at + 0.14))
        if (t <= 0.02) return null
        const cx = b.x + b.w / 2
        const cy = b.y + b.h / 2
        const s = 1.25 - 0.25 * t
        return (
          <g key={b.label} opacity={Math.min(1, t * 1.4)}>
            <g transform={`translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})`}>
              <rect
                className="yolo-box"
                x={b.x}
                y={b.y}
                width={b.w}
                height={b.h}
                rx="8"
                stroke={GOLD}
                strokeWidth="2.4"
                fill={GOLD}
                fillOpacity="0.12"
              />
              {/* Corner ticks */}
              <path
                d={`M${b.x} ${b.y + 12}V${b.y}h12 M${b.x + b.w - 12} ${b.y}h12v12 M${b.x} ${b.y + b.h - 12}v12h12 M${b.x + b.w - 12} ${b.y + b.h}h12v-12`}
                stroke="#fff"
                strokeWidth="2.5"
                fill="none"
              />
            </g>
            <g transform={`translate(${b.tagX} ${b.tagY})`}>
              <rect x="-56" y="-12" width="112" height="24" rx="12" fill="#0d2133" stroke={GOLD} strokeWidth="1.6" />
              <text y="4" textAnchor="middle" fill={GOLD} fontSize="12" fontWeight="750">
                {b.label}
              </text>
            </g>
          </g>
        )
      })}

      {/* Telemetry pill */}
      <g transform="translate(734 42)">
        <rect x="-112" y="-14" width="224" height="28" rx="14" className="stage-hud-pill" />
        <text y="4" textAnchor="middle" fill={SKY} fontSize="11.5" fontWeight="750">
          YOLO26m · {foundCount}/3 LOCKED · 29 CLASSES
        </text>
      </g>
    </g>
  )
}

/* Stage 4: CRAFT + PARSeq + Unit Normalization + Text Mask */
function SceneOcr({ p }: { p: number }) {
  const maskT = smooth(ramp(p, 0.74, 0.94))
  const scaleT = smooth(ramp(p, 0.56, 0.74))
  const glyphReady = p > 0.44
  const regions = [
    { x: 142, y: 152, w: 46, h: 32, raw: 'V1', decoded: 'Source ID: V1', at: 0.12 },
    { x: 142, y: 222, w: 48, h: 32, raw: '5 V', decoded: 'Supply: 5.0 V', at: 0.28 },
    { x: 266, y: 66, w: 130, h: 32, raw: glyphReady ? '1 kΩ' : '1 hΩ', decoded: scaleT > 0.6 ? '1000 Ω (×1,000)' : '1 kΩ', at: 0.42 }
  ]

  return (
    <g>
      <g transform="translate(118 76) scale(0.76)">
        <Schematic hideLabels={maskT} />
      </g>

      {/* CRAFT Highlight Polygons */}
      {regions.map((rg, i) => {
        const active = p >= rg.at
        const scan = clamp((p - rg.at) / 0.14)
        if (!active) return null
        return (
          <g key={rg.raw} opacity={1 - maskT * 0.75}>
            <rect
              x={rg.x}
              y={rg.y}
              width={rg.w}
              height={rg.h}
              rx="6"
              fill={GOLD}
              fillOpacity="0.16"
              stroke={GOLD}
              strokeWidth="2"
            />
            {scan < 1 && (
              <line
                x1={rg.x}
                y1={rg.y + rg.h * scan}
                x2={rg.x + rg.w}
                y2={rg.y + rg.h * scan}
                stroke="#fff"
                strokeWidth="2"
              />
            )}
          </g>
        )
      })}

      {/* Right Panel: Decoder Chips */}
      <g transform="translate(565 56)">
        <text x="0" y="14" fill={GOLD} fontSize="12" fontWeight="800" letterSpacing="1.2">
          CRAFT → PARSEQ → UNIT SCALING
        </text>
        {regions.map((rg, i) => {
          const cardT = smooth(ramp(p, rg.at, rg.at + 0.14))
          return (
            <g key={i} transform={`translate(${(1 - cardT) * 26} ${36 + i * 90})`} opacity={0.22 + cardT * 0.78}>
              <rect width="272" height="74" rx="12" className="flow-card" />
              <rect x="12" y="15" width="76" height="44" rx="8" fill="#091521" stroke={GOLD} strokeOpacity="0.55" />
              <text x="50" y="43" textAnchor="middle" fill={GOLD} fontFamily="monospace" fontSize="16" fontWeight="750">
                {rg.raw}
              </text>
              <path d="M96 37h20" stroke={MINT} strokeWidth="2.5" />
              <polygon points="122,37 113,32 113,42" fill={MINT} />
              <text x="132" y="33" fill={MINT} fontSize="11" fontWeight="750">
                {i === 2 ? 'SI PREFIX × 1,000' : 'DECODED LABEL'}
              </text>
              <text x="132" y="54" className="flow-card-title" fontSize="15">
                {rg.decoded}
              </text>
            </g>
          )
        })}

        {/* Text Mask Badge */}
        <g transform={`translate(0 ${316 - maskT * 10})`} opacity={maskT}>
          <rect width="272" height="36" rx="10" fill="#0d292a" stroke={MINT} strokeWidth="1.6" />
          <text x="136" y="23" textAnchor="middle" fill={MINT} fontSize="12.5" fontWeight="750">
            TEXT MASKED ✓ (Letters won&apos;t short wires)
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
