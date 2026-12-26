import { prepare, type Circuit } from '../circuit-simulator/src/circuit'

export const example: Circuit = {
  "version": 1,
  "name": "Forward-biased silicon diode",
  "parts": [
    { "id": "V1", "k": "V", "value": 0, "bias": 5, "rotation": 0, "x": 190, "y": 150 },
    { "id": "R1", "k": "R", "value": 1000, "rotation": 0, "x": 330, "y": 80 },
    { "id": "D1", "k": "Silicon", "value": 1, "rotation": 0, "x": 470, "y": 150 },
    { "id": "G1", "k": "G", "value": 0, "rotation": 0, "x": 330, "y": 230 }
  ],
  "wires": [
    ["V1.a", "R1.a"],
    ["R1.b", "D1.a"],
    ["D1.k", "G1.a"],
    ["V1.b", "G1.a"]
  ],
  "probe": "D1.a",
  "duration": 0.005
}

// One sweep supplies every slider position. Only changing R1 requires a new solve.
export function sweep(resistance: number) {
  const circuit = { ...example, parts: example.parts.map(p => p.id === 'R1' ? {...p, value: resistance} : p) }
  const { deck } = prepare(circuit)
  if (!/^tran /m.test(deck)) throw Error('Expected a transient analysis')
  // The transient compiler broadcasts constants along time, which DC sweeps lack.
  return deck.replace(/^tran .+$/m, 'dc V1 0 5 0.05').replace(' + 0*time', '')
}
