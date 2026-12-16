import path from "node:path";

import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import tailwindcss from "@tailwindcss/vite";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@filetag": path.resolve(__dirname, "./src"),
    },
  },
  plugins: [react(), tsconfigPaths(), tailwindcss()],
  server: {
    port: 5174,
    strictPort: true,
    proxy: {
      "/public/case-study-images/": {
        target: loadEnv(mode, process.cwd(), "").VITE_API_BASE_URL || "http://localhost:3006",
        changeOrigin: true,
      },
    },
  },
}));

