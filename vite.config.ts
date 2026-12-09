import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { inkStory } from "./scripts/vite-plugin-ink.ts";

export default defineConfig({
  // relative asset paths, so the build works from any folder (GitHub Pages serves it under /<repo>/)
  base: "./",
  plugins: [react(), inkStory()],
  server: {
    watch: { ignored: ["**/Crisis.in.the.Kremlin*/**", "**/data/raw/**"] },
  },
  test: {
    globals: true,
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
