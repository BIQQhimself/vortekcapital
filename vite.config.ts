import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig({
  server: {
    host: "::",
    port: 12000,
    proxy: { "/api": { target: "http://127.0.0.1:12001", changeOrigin: false } },
  },
  preview: { host: "::", port: 12000 },
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  build: { outDir: "dist", sourcemap: false },
});
