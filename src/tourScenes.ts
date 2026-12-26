export const chapters = ['Manual', 'Vision', 'Wiring', 'Lesson', 'Live lab'] as const

export interface SceneSpec {
  id: string
  chapter: number
  shortLabel: string
  title: string
  method: string
  duration: number
  pipeOut: string
  accent: string
  story: readonly [string, string, string]
  highlights: readonly [string, string, string]
  detail: string
}

export const scenes: readonly SceneSpec[] = [
  {
    id: 'pdf-split',
    chapter: 0,
    shortLabel: 'PDF Split',
    title: 'Open the manual & split the page',
    method: 'PDF · Flowchart analysis',
    duration: 11.5,
    pipeOut: 'Fig. 1 image',
    accent: '#ffcf70',
    story: [
      'Open Diode characteristics.pdf to page 1.',
      'A flowchart splits Aim text up to the Context Pipe and parks Tables separately.',
      'Figure 1 lifts off the chart and enters the main circuit pipeline.'
    ],
    highlights: ['Aim → Context Pipe', 'Table → Reference', 'Fig. 1 → Main Pipeline'],
    detail:
      'Page geometry and captions separate reading instructions, data tables, and circuit figures. The teaching aim travels directly along the Context Bus to lesson generation while Figure 1 enters image processing.'
  },
  {
    id: 'clean-scan',
    chapter: 1,
    shortLabel: 'Clean Scan',
    title: 'Straighten & clean the scanned figure',
    method: 'OpenCV · Preprocessing',
    duration: 8.5,
    pipeOut: 'Clean ink',
    accent: '#63e6be',
    story: [
      'A crooked, dusty scan arrives from the PDF pipe.',
      'A laser pass deskews the angle, stretches contrast, and clears specks.',
      'Crisp high-contrast conductors advance down the pipe.'
    ],
    highlights: ['Deskew -6° → 0°', 'Contrast stretch', 'Speckle removal'],
    detail:
      'Intensity percentiles guide contrast stretching, connected components remove isolated single-pixel dust, and dominant line segments estimate page skew while keeping the original scan available for review.'
  },
  {
    id: 'find-symbols',
    chapter: 1,
    shortLabel: 'YOLO26m',
    title: 'Detect every electronic component',
    method: 'YOLO26m · 29 classes',
    duration: 8.5,
    pipeOut: '3 symbol boxes',
    accent: '#70d6ff',
    story: [
      'YOLO26m sweeps the cleaned schematic in a single pass.',
      'Target reticles lock onto Battery V1, Resistor R1, and Diode D1.',
      'Each bounding box passes its component crop forward.'
    ],
    highlights: ['V1 · Battery', 'R1 · Resistor', 'D1 · Diode (mAP50 93.96%)'],
    detail:
      '29 trained component classes. Best validation checkpoint (epoch 4) reached 95.20% precision, 91.57% recall, 93.96% mAP50, and 82.98% mAP50–95 across validation detections.'
  },
  {
    id: 'read-labels',
    chapter: 1,
    shortLabel: 'OCR & Units',
    title: 'Read values, scale units & mask text',
    method: 'CRAFT + PARSeq · RapidOCR',
    duration: 9,
    pipeOut: '1000 Ω + mask',
    accent: '#ffd166',
    story: [
      'CRAFT spots text regions across the figure.',
      'PARSeq & RapidOCR decode labels and convert 1 kΩ to 1000 Ω.',
      'Text ink is masked out so letters can never turn into fake wires.'
    ],
    highlights: ['CRAFT text boxes', '1 kΩ × 1,000 = 1000 Ω', 'Text masked for tracing'],
    detail:
      'OCR runs alongside symbol detection to match designators and SI unit prefixes to nearby components. Masking text prevents characters like R1 or kΩ from bridging conductive paths.'
  },
  {
    id: 'orient-diode',
    chapter: 1,
    shortLabel: 'Polarity',
    title: 'Lock diode polarity & direction',
    method: 'OrientationNet v3 · MobileNetV3',
    duration: 8.5,
    pipeOut: 'a → k locked',
    accent: '#ff8fa3',
    story: [
      'OrientationNet checks 8 possible rotations for D1.',
      'The cathode bar (k) faces ground—reverse pulses get blocked.',
      'Forward current flows from anode (a) to cathode (k).'
    ],
    highlights: ['8 orientation states', '97.62% val accuracy', 'Anode a → Cathode k'],
    detail:
      'Supports 29 component types with up to 8 orientation states each (1,393/1,427 validation accuracy). Reversing anode and cathode flips the entire diode behavior.'
  },
  {
    id: 'wire-trace',
    chapter: 2,
    shortLabel: 'Wire Trace',
    title: 'Skeletonize wires, trace nodes & check crossings',
    method: 'scikit-image · Topology',
    duration: 12,
    pipeOut: 'Nodes N1, N2, GND',
    accent: '#c7b5ff',
    story: [
      'Mask symbol bodies while keeping 6 pin anchors, then erode wires to 1 px.',
      'Color flood-fill traces uninterrupted nets: N1, N2, and Ground.',
      'Check wire crossings: a dot welds two wires into one shared node.'
    ],
    highlights: ['1 px wire skeleton', 'Flood-fill N1 · N2 · GND', 'Bridge vs. Junction check'],
    detail:
      'Skeletonization thins thick ink while preserving connectivity. Bends stay on the same node, while each resistor or diode separates potentials. Teachers can verify or toggle crossing dots in Review.'
  },
  {
    id: 'build-netlist',
    chapter: 2,
    shortLabel: 'Netlist JSON',
    title: 'Assemble the structured Circuit v1 JSON',
    method: 'Circuit v1 · Netlist',
    duration: 9,
    pipeOut: 'Circuit v1 JSON',
    accent: '#74ebca',
    story: [
      'Detected parts and units stream into structured JSON objects.',
      'Pin pairs link V1.a → R1.a and R1.b → D1.a across node N2.',
      'Probe D1.a attaches—ready to compile into SPICE instructions.'
    ],
    highlights: ['parts: V1, R1, D1, G1', 'wires: pin-to-pin pairs', 'probe: D1.a'],
    detail:
      'The Circuit v1 file stores parts, ohms/volts, terminal connections, duration, and probe location. Hover any JSON line to inspect the matching element on the schematic.'
  },
  {
    id: 'lesson-ai',
    chapter: 3,
    shortLabel: 'Lesson AI',
    title: 'Pipes converge into a teacher-reviewed lesson',
    method: 'LLM · Gemini or GPT-OSS',
    duration: 11.5,
    pipeOut: 'Verified lesson',
    accent: '#b8b5ff',
    story: [
      'The Context Pipe carrying the PDF Aim merges with the Netlist Pipe!',
      'An LLM streams 8 structured lesson fields tied to real circuit controls.',
      'The teacher compares against Figure 1, edits, and publishes to the class.'
    ],
    highlights: ['Aim + Netlist merge', '8 JSON lesson fields', 'Teacher reviewed & published'],
    detail:
      'Defaults support Gemini 3.1 Flash Lite or GPT-OSS 120B via Groq (or teachers can author manually). Every generated prompt pairs manual objectives with verified simulator controls.'
  },
  {
    id: 'live-lab',
    chapter: 4,
    shortLabel: 'Live Lab',
    title: 'Simulate live with ngspice in your browser',
    method: 'Live ngspice · DC sweep',
    duration: 0,
    pipeOut: 'Interactive lab',
    accent: '#63e6be',
    story: [
      'Drag Supply V1 from 0 to 5 V and watch current wake up past the ~0.7 V knee.',
      'Double R1 resistance and see how the resistor limits series current.',
      'Real ngspice-wasm computes all 101 sweep points locally in a Web Worker.'
    ],
    highlights: ['101-point DC sweep', 'Live node voltages', 'Real Web Worker solver'],
    detail:
      'The circuit compiler translates Circuit v1 into a SPICE netlist and solves 0–5 V in 0.05 V steps locally inside your browser.'
  }
] as const
