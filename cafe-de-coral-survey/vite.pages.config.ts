import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  root: fileURLToPath(new URL("./web", import.meta.url)),
  base: "/marketing-analytics/cafe-de-coral-survey/",
  publicDir: fileURLToPath(new URL("./public", import.meta.url)),
  plugins: [react()],
  build: {
    outDir: fileURLToPath(new URL("./pages-dist", import.meta.url)),
    emptyOutDir: true,
    rolldownOptions: { input: {
      survey: fileURLToPath(new URL("./web/index.html", import.meta.url)),
      researcher: fileURLToPath(new URL("./web/researcher.html", import.meta.url)),
    } },
  },
});
