import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins:[react(),{name:'apk-system-fonts',enforce:'pre',transform(source,id){
    if(id.endsWith('/src/styles.css'))return source.replace(/@import url\("https:\/\/fonts\.googleapis\.com\/[^"\n]+"\);/g,'');
  }}],
  build:{outDir:'dist-mobile',rollupOptions:{input:'index.apk.html'}},
});
