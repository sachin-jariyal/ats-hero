import { defineConfig } from "vite";

// GitHub project Pages serves this repo at https://sachin-jariyal.github.io/ats-hero/
const pagesBase = process.env.GITHUB_PAGES === "true" ? "/ats-hero/" : "/";

export default defineConfig({
  base: pagesBase,
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
  },
});
