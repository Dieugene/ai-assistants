import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: process.env.VITE_API_TARGET ?? "http://localhost:8000",
        changeOrigin: true,
        ws: false,
        // SSE-friendly: do not buffer responses. Vite/http-proxy streams by default,
        // but we explicitly disable transforms and keep-alive behavior is OK.
        configure: (proxy) => {
          proxy.on("proxyRes", (proxyRes) => {
            // Remove any buffering hints; not strictly required but explicit.
            delete proxyRes.headers["content-length"];
          });
        },
      },
    },
  },
});
