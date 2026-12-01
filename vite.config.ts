import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react(), {
    name: 'android-local-fonts',
    enforce: 'pre',
    transform(source, id) {
      // The APK uses system fonts so a slow font CDN cannot delay its login screen.
      if (process.env.VITE_MOBILE_APP === 'true' && id.endsWith('/src/styles.css')) {
        return source.replace(/@import url\("https:\/\/fonts\.googleapis\.com\/[^"\n]+"\);/g, '');
      }
    },
  }],
  server: { port: 5173, proxy: { "/api": "http://127.0.0.1:3001" } },
  build: { outDir: "dist" },
});
