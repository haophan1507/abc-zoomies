// The page's build (`npm run app:build`) and its dev server (`npm run app:dev`), which hands /api
// and /media to the app's local server running beside it (`npm run app`).
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import type { ProxyOptions } from "vite";

// The app's default port; APP_PORT=4174 (etc.) when it printed another one because 4173 was taken.
const target = `http://127.0.0.1:${process.env.APP_PORT ?? 4173}`;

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
  plugins: [react()],
  build: { outDir: "dist", emptyOutDir: true },
  server: {
    host: "127.0.0.1",
    proxy: { "/api": toServer, "/media": toServer },
  },
});
