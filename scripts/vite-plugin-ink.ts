// Vite plugin: `import scenes from "virtual:story"` gives { [sceneId]: compiled Ink JSON }.
// Scenes recompile when any file in story/ changes.
import type { Plugin } from "vite";
import { join } from "node:path";
import { compileAll, sceneFiles, storyDir } from "./ink-compile.ts";

const ID = "virtual:story";
const RESOLVED = "\0virtual:story";

export function inkStory(): Plugin {
  return {
    name: "ink-story",
    resolveId(id) {
      return id === ID ? RESOLVED : null;
    },
    load(id) {
      if (id !== RESOLVED) return null;
      const dir = storyDir();
      this.addWatchFile(join(dir, "_globals.ink"));
      for (const f of sceneFiles(dir)) this.addWatchFile(join(dir, f));
      const all = compileAll(dir);
      for (const c of Object.values(all)) for (const w of c.warnings) this.warn(w);
      const map = Object.fromEntries(Object.values(all).map((c) => [c.id, c.json]));
      return `export default ${JSON.stringify(map)};`;
    },
    handleHotUpdate(ctx) {
      if (/[\\/]story[\\/][^\\/]+\.ink$/.test(ctx.file)) {
        const mod = ctx.server.moduleGraph.getModuleById(RESOLVED);
        if (mod) {
          ctx.server.moduleGraph.invalidateModule(mod);
          ctx.server.ws.send({ type: "full-reload" });
        }
        return [];
      }
    },
  };
}
