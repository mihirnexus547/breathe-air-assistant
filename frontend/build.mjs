import { build } from 'esbuild';
await build({entryPoints:['frontend/main.tsx'],bundle:true,minify:true,format:'esm',target:'es2020',outfile:'static/app.js',loader:{'.png':'file'},assetNames:'assets/[name]-[hash]',define:{'process.env.NODE_ENV':'"production"'}});
console.log('Dashboard built: static/app.js and static/app.css');
