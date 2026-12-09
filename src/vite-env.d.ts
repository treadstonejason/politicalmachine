/// <reference types="vite/client" />

declare module "virtual:story" {
  /** scene id -> compiled Ink JSON (see scripts/vite-plugin-ink.ts) */
  const scenes: Record<string, string>;
  export default scenes;
}
