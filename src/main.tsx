import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./ui/App";
import { content, useGame, type PanelId } from "./ui/store";
import { runScenario } from "./sim/autopilot";
import { advanceWeek } from "./sim/core/engine";
import "./ui/styles.css";

// Dev aids: ?autopilot=40 plays 40 weeks with the scripted player; #legislation opens a panel;
// ?screen=intro|desk|title jumps to a screen. Any of these skip the title screen.
const params = new URLSearchParams(location.search);
const auto = Number(params.get("autopilot") ?? 0);
if (auto > 0) {
  const g = useGame.getState();
  for (let i = 0; i < auto && !g.state.over; i++) {
    runScenario(g.state, content, "vigorous");
    advanceWeek(g.state, content);
  }
  useGame.setState({ rev: g.rev + 1 });
}
const hash = location.hash.slice(1);
if (hash) useGame.setState({ panel: hash as PanelId });
const screen = params.get("screen");
if (screen === "intro" || screen === "desk" || screen === "title") useGame.setState({ screen });
else if (auto > 0 || hash) useGame.setState({ screen: "desk" });
if (params.get("briefing") && auto > 0) useGame.getState().nextWeek(1);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
