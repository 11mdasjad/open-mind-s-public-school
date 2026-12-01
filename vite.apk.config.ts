import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins:[react(),{name:'apk-system-fonts',enforce:'pre',transform(source,id){
    if(id.endsWith('/src/styles.css'))return source.replace(/@import url\("https:\/\/fonts\.googleapis\.com\/[^"\n]+"\);/g,'');
  }}],
  // Apply to every CSS chunk, including lazy-loaded school modules. The public
  // website build uses its own config and retains its existing typography.
  css:{postcss:{plugins:[{
    postcssPlugin:'apk-readable-font-floor',
    Declaration(decl:{prop:string;value:string}){
      if(decl.prop==='font-size'&&/^[\d.]+px$/.test(decl.value)&&parseFloat(decl.value)<12)decl.value='12px';
      if(decl.prop==='font')decl.value=decl.value.replace(/\b([\d.]+)px(?=[/\s])/, (value,size)=>Number(size)<12?'12px':value);
    },
  }]}},
  build:{outDir:'dist-mobile',rollupOptions:{input:'index.apk.html'}},
});
