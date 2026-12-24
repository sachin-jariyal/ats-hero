import { copyFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";

// GitHub project Pages serves this repo at https://sachin-jariyal.github.io/ats-hero/
const pagesBase = process.env.GITHUB_PAGES === "true" ? "/ats-hero/" : "/";

function serveSourceApp(): Plugin {
  return {
    name: "serve-source-app",
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const url = req.url ?? "";
        if (url === "/" || url.startsWith("/index.html") || url.startsWith("/?")) {
          req.url = url.replace(/^\/(?:index\.html)?/, "/app.html");
        }
        next();
      });
    },
  };
}

function emitPagesIndex(): Plugin {
  return {
    name: "emit-pages-index",
    closeBundle() {
      copyFileSync(resolve("dist/app.html"), resolve("dist/index.html"));
    },
  };
}

export default defineConfig({
  base: pagesBase,
  plugins: [serveSourceApp(), emitPagesIndex()],
  build: {
    rollupOptions: {
      input: "app.html",
    },
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
  },
});
