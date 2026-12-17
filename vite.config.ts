import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "./",
  server: { host: true, port: 5173, proxy: { "/api": "http://127.0.0.1:8788" } },
  preview: { proxy: { "/api": "http://127.0.0.1:8788" } },
  build: { target: "es2022", chunkSizeWarningLimit: 2000 },
});
