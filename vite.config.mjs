import { resolve } from "node:path";
import { defineConfig, loadEnv } from "vite";
import { getCatalog } from "./server/archive.mjs";
import archive from "./api/archive.mjs";

export default defineConfig(({ mode }) => {
  process.env.VITE_FIREBASE_PROJECT_ID ??= loadEnv(mode, process.cwd()).VITE_FIREBASE_PROJECT_ID || "";
  function serveArchive(server) {
    server.middlewares.use("/api/archive", archive);
  }
  return {
    build: { rollupOptions: { input: { index: "index.html", dashboard: "dashboard.html" } } },
    server: { fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/data/*.json"] } },
    plugins: [{
      name: "pkm-archive",
      resolveId(id) { if (id === "virtual:archive-summary") return "\0archive-summary"; },
      load(id) {
        if (id === "\0archive-summary") {
          this.addWatchFile(resolve("data/pkm_archive.json"));
          this.addWatchFile(resolve("data/universitas.json"));
          return `export default ${JSON.stringify(getCatalog().summary)}`;
        }
      },
      configureServer: serveArchive,
      configurePreviewServer: serveArchive,
    }],
  };
});
