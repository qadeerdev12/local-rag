import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // Forward /api/* to the Express server so we don't need CORS.
    proxy: { "/api": "http://127.0.0.1:3001" },
  },
});
