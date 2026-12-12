import { defineConfig,loadEnv } from 'vite';
export default defineConfig(({mode})=>{
  const env=loadEnv(mode,process.cwd(),'');
  const proxy={'/api':{target:env.BACKEND_URL || 'http://127.0.0.1:8001',changeOrigin:true, rewrite:path=>path.replace(/^\/api/,'')}};
  return {esbuild:{jsx:'automatic'},worker:{format:'es'},server:{port:5175,strictPort:true,proxy},preview:{port:5175,strictPort:true,proxy}};
});
