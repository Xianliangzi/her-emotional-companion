import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { createJimengMiddleware } from "./server/jimengMiddleware.js";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "jimeng-api-middleware",
      configureServer(server) {
        server.middlewares.use(
          createJimengMiddleware({ root: process.cwd() }),
        );
      },
    },
  ],
  server: {
    host: "127.0.0.1",
  },
  preview: {
    host: "127.0.0.1",
  },
});
