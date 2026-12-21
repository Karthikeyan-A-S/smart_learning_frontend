import tailwindcss from '@tailwindcss/vite';
import { defineConfig,loadEnv } from 'vite';
export default defineConfig(({mode})=>{
  const env=loadEnv(mode,process.cwd(),'');
  const proxy={'/api':{target:env.BACKEND_URL || 'http://127.0.0.1:8015',changeOrigin:false, rewrite:path=>path.replace(/^\/api/,'')}};
  return {plugins:[tailwindcss()],esbuild:{jsx:'automatic'},worker:{format:'es'},server:{port:5175,strictPort:true,proxy},preview:{port:5175,strictPort:true,proxy}};
});
