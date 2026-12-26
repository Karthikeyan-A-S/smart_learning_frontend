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
    accent: '#d19442',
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
    accent: '#2b9e8a',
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
    title: 'Detect all 4 labels in one pass & save mask',
    method: 'CRAFT + PARSeq · RapidOCR',
    duration: 6,
    pipeOut: 'Texts + mask',
    accent: '#3b9dc2',
    story: [
      'CRAFT spots all 4 text regions across the whole paper in a single pass.',
      'PARSeq & RapidOCR decode V1, 5 V, D1, and convert 1 kΩ to 1000 Ω.',
      'Text coordinates are saved as a mask for Wire Trace while labels stay visible.'
    ],
    highlights: ['Single-pass CRAFT heatmap', '1 kΩ × 1,000 = 1000 Ω', 'Mask saved for Wire Trace'],
    detail:
      'In reference_ocr.py, CRAFT runs one forward pass over the full frame to propose all word boxes simultaneously, then PARSeq crops and recognizes each box and RapidOCR confirms SI units.'
  },
  {
    id: 'find-symbols',
    chapter: 1,
    shortLabel: 'YOLO26m',
    title: 'Single-shot detection & crop of all 4 parts',
    method: 'YOLO26m · 29 classes',
    duration: 6,
    pipeOut: '4 component crops',
    accent: '#4f8fe8',
    story: [
      'YOLO26m detects every component in one forward pass on the clean image.',
      'Tight boxes lock onto voltage, resistor, gnd, and diode simultaneously.',
      'All 4 components are cropped and sent forward to OrientationNet.'
    ],
    highlights: ['Single-pass detection', 'Crops: V1, R1, G1, D1', 'mAP50 93.96% · 29 classes'],
    detail:
      'YOLO26m runs a single forward pass on the full preprocessed frame (labels intact) and crops voltage (V1), resistor (R1), gnd (G1), and diode (D1) for OrientationNet V3.'
  },
  {
    id: 'orient-diode',
    chapter: 1,
    shortLabel: 'Orientation',
    title: 'Orient all 4 crops & assign pin roles',
    method: 'OrientationNet v3 · MobileNetV3',
    duration: 6.5,
    pipeOut: 'Oriented parts',
    accent: '#7679e0',
    story: [
      'OrientationNet inspects all 4 crops from YOLO26m.',
      'V1 locks Up (+ top), R1 locks Horizontal, G1 locks Down, and D1 locks Down.',
      'Terminal roles (a, b, k) are assigned—ensuring forward flow a → k.'
    ],
    highlights: ['V1: up · R1: horizontal', 'G1: down · D1: down (a → k)', '97.62% val accuracy'],
    detail:
      'Per orientation_v3/schema.json, voltage, gnd, and diode use 4 cardinal directions (right, down, left, up) and resistor uses 2 axes (horizontal, vertical). Validation accuracy 97.62% (1,393/1,427).'
  },
  {
    id: 'wire-trace',
    chapter: 2,
    shortLabel: 'Wire Trace',
    title: 'Invert to black bg, skeletonize & trace',
    method: 'OpenCV Binary Inv · skimage.skeletonize',
    duration: 12,
    pipeOut: 'Nodes N1, N2, GND',
    accent: '#8b7cf6',
    story: [
      'Preprocess for skeletonization: invert white bg + black ink to black bg + white foreground & mask text.',
      'Erase all 4 symbol bodies keeping 7 pin anchors, then thin white ink into a 1 px skeleton.',
      'Flood-fill the white skeleton into N1, N2, and GND (G1.a) and check crossings.'
    ],
    highlights: ['Black bg · White foreground', '1 px white skeleton', '7 pins → N1 · N2 · GND'],
    detail:
      'Before skeletonization, vision.ink() runs cv2.THRESH_BINARY_INV | Otsu and applies text_mask so wires become white (255) on a black (0) background. cut_symbols() saves all 7 pin contacts (including G1.a) before skeletonize() thins wires to 1 px and topology checks crossings.'
  },
  {
    id: 'build-netlist',
    chapter: 2,
    shortLabel: 'Netlist JSON',
    title: 'Assemble the structured Circuit v1 JSON',
    method: 'Circuit v1 · Netlist',
    duration: 9,
    pipeOut: 'Circuit v1 JSON',
    accent: '#2b9e8a',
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
    accent: '#8b7cf6',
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
    accent: '#2b9e8a',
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
