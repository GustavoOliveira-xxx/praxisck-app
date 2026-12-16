import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const aqui = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// Interface do Praxis CK. Reaproveita os módulos visuais de ../shared
// (emblema, ícones, fundo, personagem), os mesmos da landing.
export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  resolve: { alias: { three: aqui("./node_modules/three/build/three.module.js") } },
  server: { port: 1420, strictPort: true, fs: { allow: [aqui("."), aqui("../shared"), aqui("../content")] } },
  build: { target: "es2022", chunkSizeWarningLimit: 4000, sourcemap: false },
  worker: { format: "es" },
});
