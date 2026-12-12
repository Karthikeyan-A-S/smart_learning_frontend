import { cp, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'vite';
const root = resolve('.generated/simulator');
await mkdir(root, { recursive: true });
await cp('./circuit-simulator/src', root+'/src', { recursive: true });
await cp('./circuit-simulator/index.html', root+'/index.html');
await build({root, configFile:false, base:'/simulator/', esbuild:{jsx:'automatic'}, worker:{format:'es'}, build:{outDir:resolve('public/simulator'),emptyOutDir:true}});
