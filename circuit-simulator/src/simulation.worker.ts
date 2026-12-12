import engineUrl from "@o.z/ngspice-wasm?url";
import { runDeck } from "./engine.js";
import { characteristics, type Curve } from "./bjt";
self.onmessage = async (e) => {
  try {
    const { default: create } = await import(/* @vite-ignore */ engineUrl);
    const { deck, q, load } = e.data;
    const rows = await runDeck(create, deck);
    let curves: Curve[] = [];
    if (q) {
      const fixture = characteristics(q, rows[0], load);
      const samples = await runDeck(create, fixture.deck);
      curves = fixture.ib.map((ib, i) => ({
        ib,
        points: samples.map((r: number[]) => [r[0], r[i + 1]]),
      }));
    }
    self.postMessage({ rows, curves });
  } catch (err) {
    self.postMessage({
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
