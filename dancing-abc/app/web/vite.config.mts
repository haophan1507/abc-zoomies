// The page's build (`npm run app:build`) and its dev server (`npm run app:dev`), which hands /api
// and /media to the app's local server running beside it (`npm run app`).
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import type { ProxyOptions } from "vite";
import { writeWordIndex } from "../../scripts/lib/words.mjs";

// The preview imports the list of the word pictures, made on this machine (git ignores it).
writeWordIndex();

// The app's default port; APP_PORT=4174 (etc.) when it printed another one because 4173 was taken,
// or the ABC_PORT of a trial instance.
const target = `http://127.0.0.1:${process.env.ABC_PORT ?? process.env.APP_PORT ?? 4173}`;

// The local server answers only requests that carry its own Host and Origin. changeOrigin sets the
// Host; the Origin is rewritten only when it is the dev page's own, so a request another site makes
// through this proxy still reaches the server with a foreign Origin and gets its 403.
const toServer: ProxyOptions = {
  target,
  changeOrigin: true,
  configure(proxy) {
    proxy.on("proxyReq", (out, req) => {
      const origin = req.headers.origin;
      if (origin !== undefined && origin === `http://${req.headers.host}`) out.setHeader("origin", target);
    });
    // When the server stops mid-response (the event stream), drop the page's side too, so the
    // page notices as it would without the proxy.
    proxy.on("proxyRes", (proxyRes, _req, res) => {
      proxyRes.on("close", () => {
        if (!proxyRes.complete) res.destroy();
      });
    });
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // the kit (src/ui), for the page and the formats' review screens alike; the same alias is in tsconfig.json
  resolve: { alias: { "@/ui": path.resolve(import.meta.dirname, "..", "..", "src", "ui") } },
  // The video's pictures, fonts and songs: served from the project's public/ by the dev server, and
  // by the app's server after a build (not copied into dist/, it is tens of MB).
  publicDir: "../../public",
  // The preview's chunk (the formats, letter sets and three.js) is large but loaded only when a preview opens.
  build: {
    // ABC_DIST (relative to dancing-abc/): a trial instance's own build.
    outDir: process.env.ABC_DIST ? path.resolve(import.meta.dirname, "..", "..", process.env.ABC_DIST) : "dist",
    emptyOutDir: true,
    copyPublicDir: false,
    chunkSizeWarningLimit: 2500,
  },
  server: {
    host: "127.0.0.1",
    proxy: { "/api": toServer, "/media": toServer },
  },
});
