import { useEffect } from "react";
import { Desk } from "./Desk";
import { useGame, useSim, type PanelId } from "./store";
import { CongressPanel, MemberPanel } from "./panels/CongressPanel";
import { LegislationPanel } from "./panels/LegislationPanel";
import { CourtPanel, DossierPanel, MapPanel, PartyPanel, PressPanel, RadioPanel, SystemPanel, TreasuryPanel } from "./panels/OtherPanels";
import { BriefingPanel, CabinetPanel, DepartmentPanel, PhonePanel, SavesPanel, WorldPanel } from "./panels/ExecutivePanels";
import { StatsPanel } from "./panels/StatsPanel";
import { IntroScreen, TitleScreen } from "./TitleScreen";
import { ScenePanel } from "./ScenePanel";
import { DEPTS } from "../sim/types";

const KEYS: Record<string, PanelId> = {
  c: "congress", l: "legislation", d: "dossier", m: "map", t: "treasury", r: "radio", p: "press", u: "court", a: "party",
  e: "stats", s: "stats", k: "cabinet", g: "world", b: "briefing", f: "saves", o: "phone",
};
const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];

export function App() {
  const s = useSim();
  const { panel, open, openDept, nextWeek, toast, clearToast, newGame, screen, setScreen, scene, playDueScene, rev } = useGame();

  // A due story scene opens over the desk (after the oath, after each week, after loading)
  useEffect(() => {
    if (screen === "desk" && !scene) playDueScene();
  }, [screen, rev, scene, playDueScene]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (screen !== "desk" || scene) return;
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape") open(panel ? null : "system");
      else if (e.key === " " && !panel) {
        e.preventDefault();
        nextWeek(1);
      } else if (DIGITS.includes(e.key)) openDept(DEPTS[DIGITS.indexOf(e.key)]!);
      else if (KEYS[e.key.toLowerCase()]) open(KEYS[e.key.toLowerCase()]!);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panel, open, openDept, nextWeek, screen, scene]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(clearToast, 3800);
    return () => clearTimeout(t);
  }, [toast, clearToast]);

  return (
    <main className="stage">
      {screen === "title" && <TitleScreen />}
      {screen === "intro" && <IntroScreen />}
      {screen === "desk" && (
        <>
          <Desk />
          {scene && <ScenePanel />}
          {panel === "congress" && <CongressPanel />}
          {panel === "member" && <MemberPanel />}
          {panel === "legislation" && <LegislationPanel />}
          {panel === "dossier" && <DossierPanel />}
          {panel === "map" && <MapPanel />}
          {panel === "treasury" && <TreasuryPanel />}
          {(panel === "ticker" || panel === "stats") && <StatsPanel />}
          {panel === "radio" && <RadioPanel />}
          {panel === "press" && <PressPanel />}
          {panel === "court" && <CourtPanel />}
          {panel === "party" && <PartyPanel />}
          {panel === "system" && <SystemPanel />}
          {panel === "cabinet" && <CabinetPanel />}
          {panel === "department" && <DepartmentPanel />}
          {panel === "phone" && <PhonePanel />}
          {panel === "world" && <WorldPanel />}
          {panel === "briefing" && <BriefingPanel />}
          {panel === "saves" && <SavesPanel />}
        </>
      )}
      {toast && (
        <div className={`telegram ${toast.ok ? "" : "bad"}`} role="status" onClick={clearToast}>
          <span className="telegram-head">Capital Telegraph ·</span> {toast.text.toUpperCase().replace(/\.$/, "")} STOP
        </div>
      )}
      {s.over && screen === "desk" && (
        <div className="overlay">
          <section className="paper endgame">
            <h1 className="memo-title">{s.over.reason}</h1>
            <p>Your term in this alternate America has ended. Every result came from the simulation: the votes, the courts, the voters.</p>
            <button className="btn primary" onClick={newGame}>Begin again in 1933</button>
            <button className="btn" onClick={() => setScreen("title")}>Title screen</button>
          </section>
        </div>
      )}
    </main>
  );
}
