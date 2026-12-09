// Compiles the Ink scenes in story/ (each scene is compiled with story/_globals.ink in front of it).
// Used by the Vite plugin (virtual:story), by tests, and by `npm run story` for writers.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Compiler, CompilerOptions } from "inkjs/full";

export interface CompiledScene {
  id: string;
  json: string;
  warnings: string[];
}

export class InkError extends Error {}

export function storyDir(root = process.cwd()): string {
  return join(root, "story");
}

export function sceneFiles(dir = storyDir()): string[] {
  return readdirSync(dir).filter((f) => f.endsWith(".ink") && !f.startsWith("_")).sort();
}

export function compileScene(dir: string, file: string): CompiledScene {
  const globals = readFileSync(join(dir, "_globals.ink"), "utf8");
  const body = readFileSync(join(dir, file), "utf8");
  // the globals go after the scene, so line numbers in error messages match the scene file
  const source = `${body}\n\n${globals}`;
  const errors: string[] = [];
  const warnings: string[] = [];
  const onMessage = (msg: string, type: number) => (type === 2 ? errors : warnings).push(msg);
  const compiler = new Compiler(source, new CompilerOptions(null, [], false, onMessage));
  let json = "";
  try {
    json = compiler.Compile().ToJson() ?? "";
  } catch {
    /* errors already collected */
  }
  if (errors.length || !json) throw new InkError(`${file}:\n  ${errors.join("\n  ") || "compilation failed"}`);
  return { id: file.replace(/\.ink$/, ""), json, warnings };
}

export function compileAll(dir = storyDir()): Record<string, CompiledScene> {
  const out: Record<string, CompiledScene> = {};
  for (const f of sceneFiles(dir)) {
    const c = compileScene(dir, f);
    out[c.id] = c;
  }
  return out;
}

// `npm run story`: compile everything and report
if (process.argv[1] && /ink-compile\.ts$/.test(process.argv[1])) {
  let bad = 0;
  for (const f of sceneFiles()) {
    try {
      const c = compileScene(storyDir(), f);
      console.log(`ok   ${f}${c.warnings.length ? `  (${c.warnings.length} warnings)` : ""}`);
      for (const w of c.warnings) console.log(`     ${w}`);
    } catch (e) {
      bad++;
      console.log(`FAIL ${(e as Error).message}`);
    }
  }
  process.exit(bad ? 1 : 0);
}
