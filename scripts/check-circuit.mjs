import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import ngspice from '@o.z/ngspice-wasm';
import {runDeck} from '../circuit-simulator/src/engine.js';

// Load the same typed netlist compiler the workbench uses. Never accept raw decks.
const bundle = await build({
  entryPoints:[fileURLToPath(new URL('../circuit-simulator/src/circuit.ts',import.meta.url))],
  platform:'node',format:'esm',bundle:true,write:false
});
const {prepare}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
let input='';
process.stdin.setEncoding('utf8');
for await(const chunk of process.stdin)input+=chunk;
try {
  const net=JSON.parse(input);
  const {deck}=prepare(net);
  const rows=await runDeck(ngspice,deck);
  console.log(JSON.stringify({samples:rows.length}));
} catch(e) {
  console.log(JSON.stringify({error:String(e.message||'Invalid circuit').slice(0,450)}));
}
