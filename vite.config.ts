import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:3000",
        // HonoのCSRF検証でOriginと一致するよう、ブラウザのHostを維持する。
        changeOrigin: false,
      },
    },
  },
});
