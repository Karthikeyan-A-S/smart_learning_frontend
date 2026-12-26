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
    title: 'Split the PDF into text, circuits & graphs',
    method: 'PDF · Flowchart split',
    duration: 6.5,
    pipeOut: 'Circuit image',
    accent: '#ffcf70',
    story: [
      'Open Diode characteristics.pdf to page 1.',
      'The page splits cleanly into PDF Text, Circuit Images, and Graph Images.',
      'Circuit Images joins straight into the next pipeline stage.'
    ],
    highlights: ['PDF Text', 'Circuit Images → Pipeline', 'Graph Images'],
    detail:
      'Page geometry and captions separate PDF Text, Circuit Images, and Graph Images. The circuit diagram routes directly into the image pipeline while text aims follow the Context Pipe to lesson generation.'
  },
  {
    id: 'clean-scan',
    chapter: 1,
    shortLabel: 'Clean Scan',
    title: 'Preprocess the figure step by step',
    method: 'OpenCV · 4-step preprocessing',
    duration: 10.5,
    pipeOut: 'Clean paper',
    accent: '#63e6be',
    story: [
      'Convert the tilted crop to grayscale and stretch 1–99% intensity contrast.',
      'Connected components spot and erase isolated dust speckles on the paper.',
      'Hough line detection straightens skew to 0.0°—giving a crisp paper circuit.'
    ],
    highlights: ['Grayscale + Contrast', 'Speckle removal', 'Hough deskew → 0.0°'],
    detail:
      'Matches the real vision.prepare() pipeline: BGR→Grayscale, 1–99% percentile contrast stretching, connected-component 1 px speckle filtering, and HoughLinesP median-angle warpAffine deskew onto white paper.'
  },
  {
    id: 'read-labels',
    chapter: 1,
    shortLabel: 'OCR & Units',
    title: 'Read all 4 labels & save text mask',
    method: 'CRAFT + PARSeq · RapidOCR',
    duration: 6.5,
    pipeOut: 'Texts + mask',
    accent: '#ffd166',
    story: [
      'CRAFT locks onto V1, 5 V, R1 · 1 kΩ, and D1 on the clean paper image.',
      'PARSeq & RapidOCR decode all four labels and convert 1 kΩ to 1000 Ω.',
      'Text coordinates are saved as a mask for wire tracing while labels stay visible for YOLO.'
    ],
    highlights: ['4 targets: V1, 5 V, R1, D1', '1 kΩ × 1,000 = 1000 Ω', 'Mask saved for Wire Trace'],
    detail:
      'In backend pipeline.py, OCR runs on the preprocessed grayscale image alongside YOLO detection. Detected text polygons prepare text_mask for wire skeletonization later, keeping the grayscale drawing intact for component detection and orientation.'
  },
  {
    id: 'find-symbols',
    chapter: 1,
    shortLabel: 'YOLO26m',
    title: 'Detect & crop all 4 components',
    method: 'YOLO26m · 29 classes',
    duration: 7.5,
    pipeOut: '4 component crops',
    accent: '#70d6ff',
    story: [
      'YOLO26m scans the same clean paper image with labels intact.',
      'Tight boxes lock onto battery_plates, resistor, gnd, and diode.',
      'All 4 components are cropped and sent forward to OrientationNet.'
    ],
    highlights: ['Crops: V1, R1, G1, D1', 'Labels preserved on scan', 'mAP50 93.96% · 29 classes'],
    detail:
      'YOLO26m runs on the full preprocessed frame (29 trained classes, 93.96% validation mAP50) and crops every detected symbol—battery_plates, resistor, gnd, and diode—for OrientationNet V3.'
  },
  {
    id: 'orient-diode',
    chapter: 1,
    shortLabel: 'Orientation',
    title: 'Classify crop directions & diode polarity',
    method: 'OrientationNet v3 · MobileNetV3',
    duration: 8.5,
    pipeOut: 'Oriented parts',
    accent: '#ff8fa3',
    story: [
      'OrientationNet checks each of the 4 cropped components from YOLO26m.',
      'Directed parts check 4 cardinal directions (up, right, down, left); resistors check 2 axes.',
      'D1 locks Down (cathode k at bottom)—blocking reverse and conducting forward.'
    ],
    highlights: ['4 cardinal directions (↑ → ↓ ←)', '2 resistor axes (horiz / vert)', '97.62% val accuracy'],
    detail:
      'Per orientation_v3/schema.json, diode, gnd, and battery_plates each have 4 direction states (right, down, left, up), and resistor has 2 axis states (horizontal, vertical). Validation accuracy 97.62% (1,393/1,427).'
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
