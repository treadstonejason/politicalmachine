// The story scene view: an Ink scene played over the darkened desk.
// Left: a location card (place, time, who is in the room). Right: the scene as a running manuscript.
import { useEffect, useRef } from "react";
import { useGame } from "./store";
import { SCENE_BY_ID } from "../story/scenes";
import { Seal } from "./panels/Paper";

const NAMES: Record<string, string> = {
  ELI: "The President",
  HARRIET: "Harriet Vance",
  FORDYCE: "Sec. Fordyce, Treasury",
  VANDERVORT: "Sec. Vandervort, Interior",
  SHACKLEFORD: "Atty. Gen. Shackleford",
  DUNLEAVY: "Postmaster Gen. Dunleavy",
};

export function ScenePanel() {
  const { scene, chooseScene, closeScene } = useGame();
  const end = useRef<HTMLDivElement>(null);
  const n = scene?.lines.length ?? 0;

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [n, scene?.done]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!scene) return;
      if (scene.done && (e.key === "Enter" || e.key === " " || e.key === "Escape")) {
        e.preventDefault();
        closeScene();
        return;
      }
      const i = Number(e.key) - 1;
      if (Number.isInteger(i) && i >= 0 && i < scene.choices.length) chooseScene(i);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [scene, n, chooseScene, closeScene]);

  if (!scene) return null;
  const def = SCENE_BY_ID[scene.id];
  const present = [...new Set(scene.lines.filter((l) => l.speaker).map((l) => l.speaker!))];

  return (
    <div className="scene-overlay" role="dialog" aria-label={def?.title ?? "Scene"}>
      <aside className="scene-card">
        <Seal size={54} color="#e2c576" />
        <div className="scene-kicker">{def?.title ?? "Scene"}</div>
        <h2 className="scene-place">{scene.header.location ?? "Washington"}</h2>
        {scene.header.time && <div className="scene-time">{scene.header.time}</div>}
        {present.length > 0 && (
          <div className="scene-present">
            <div className="scene-present-h">Present</div>
            {present.map((p) => (
              <div key={p}>{NAMES[p] ?? titleCase(p)}</div>
            ))}
          </div>
        )}
      </aside>
      <section className="scene-sheet">
        <div className="scene-text">
          {scene.lines.map((l, i) =>
            l.kind === "speech" ? (
              <p key={i} className="scene-speech">
                <span className="scene-speaker">{l.speaker === "ELI" ? "Eli" : titleCase(l.speaker!)}</span>
                {l.text}
              </p>
            ) : l.kind === "choice-made" ? (
              <p key={i} className="scene-made">{l.text}</p>
            ) : (
              <p key={i} className="scene-prose">{l.text}</p>
            ),
          )}
        </div>
        <div className="scene-choices" ref={end}>
          {scene.done ? (
            <button className="scene-choice scene-end" onClick={closeScene}>
              <span className="scene-num">⏎</span>Return to the desk
            </button>
          ) : (
            scene.choices.map((c) => (
              <button key={c.index} className="scene-choice" onClick={() => chooseScene(c.index)}>
                <span className="scene-num">{c.index + 1}</span>
                {c.text}
              </button>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

function titleCase(s: string): string {
  return s.toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase());
}
