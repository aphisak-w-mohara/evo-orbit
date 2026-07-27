import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { viteSingleFile } from "vite-plugin-singlefile";

// Single self-contained index.html (JS + CSS inlined). Mirrors evo-roadmap-revamped.
export default defineConfig({
  plugins: [svelte(), viteSingleFile()],
  server: { port: 4610 },
  build: {
    target: "esnext",
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    reportCompressedSize: false,
  },
});
