/** Title screen and the Inauguration Day briefing. All art is original SVG. */
import { useRef, useState } from "react";
import { content, useGame, useSim, VERSION_LABEL } from "./store";
import { Seal } from "./panels/Paper";
import { HowToPlay } from "./panels/OtherPanels";
import { DEPT_INFO, secretaryOf } from "../sim/cabinet/cabinet";
import { DEPTS } from "../sim/types";
import { pct } from "./format";

function Facade() {
  // A columned executive mansion at night, drawn from simple shapes.
  const cols = Array.from({ length: 8 });
  return (
    <svg viewBox="0 0 1600 900" className="title-art" aria-hidden preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0E1422" />
          <stop offset="0.7" stopColor="#1D2433" />
          <stop offset="1" stopColor="#2A2A2A" />
        </linearGradient>
        <linearGradient id="beam" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#F2E3B3" stopOpacity="0.25" />
          <stop offset="1" stopColor="#F2E3B3" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="windowglow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFD98A" stopOpacity="0.9" />
          <stop offset="1" stopColor="#FFD98A" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#night)" />
      {Array.from({ length: 70 }).map((_, i) => (
        <circle key={i} cx={(i * 397) % 1600} cy={(i * 131) % 420} r={i % 7 === 0 ? 1.6 : 0.9} fill="#E9E2CC" opacity={0.3 + ((i * 37) % 50) / 100} />
      ))}
      <g transform="translate(300 0)">
      <path d="M 560 900 L 380 0 L 470 0 Z" fill="url(#beam)" />
      <path d="M 1040 900 L 1230 0 L 1140 0 Z" fill="url(#beam)" />
      {/* lawn */}
      <path d="M -400 760 C 300 730, 1300 730, 2000 760 L 2000 900 L -400 900 Z" fill="#141A14" />
      {/* wings */}
      <rect x="380" y="470" width="840" height="270" fill="#D9D3C3" />
      <rect x="380" y="460" width="840" height="14" fill="#E9E4D6" />
      {Array.from({ length: 14 }).map((_, i) => {
        const x = 410 + i * 58;
        if (x > 640 && x < 940) return null;
        return (
          <g key={i}>
            <rect x={x} y="520" width="26" height="54" fill={i % 3 === 0 ? "#F2C66D" : "#2F3644"} />
            <rect x={x} y="620" width="26" height="54" fill={i % 4 === 1 ? "#F2C66D" : "#2F3644"} />
          </g>
        );
      })}
      {/* portico */}
      <path d="M 620 410 L 800 330 L 980 410 Z" fill="#E9E4D6" stroke="#BDB6A4" strokeWidth="3" />
      <rect x="610" y="410" width="380" height="22" fill="#E9E4D6" />
      {cols.map((_, i) => <rect key={i} x={636 + i * 46} y="432" width="16" height="300" fill="#F1ECDF" stroke="#C9C2B0" />)}
      <rect x="600" y="730" width="400" height="16" fill="#C9C2B0" />
      <rect x="770" y="600" width="60" height="130" fill="#F2C66D" />
      <circle cx="800" cy="640" r="120" fill="url(#windowglow)" opacity="0.35" />
      {/* flag */}
      <line x1="800" y1="330" x2="800" y2="250" stroke="#BDB6A4" strokeWidth="3" />
      <path d="M 800 252 L 846 258 L 800 272 Z" fill="#9E2B25" opacity="0.85" />
      </g>
    </svg>
  );
}

export function TitleScreen() {
  const { newGame, setScreen, listSlots, loadSlot, loadFromText } = useGame();
  const [mode, setMode] = useState<"menu" | "load" | "help" | "about">("menu");
  const slots = listSlots();
  const latest = [...slots].sort((a, b) => b.week - a.week)[0];
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <div className="title-screen">
      <Facade />
      <div className="title-card">
        <div className="title-ornament"><Seal size={64} color="#E2C576" /></div>
        <h1 className="game-title">Political Machine</h1>
        <div className="game-sub">A presidential simulation · March 1933 to November 1936</div>
        <div className="version-badge">{VERSION_LABEL}</div>
        {mode === "menu" && (
          <nav className="title-menu">
            {latest && <button className="tbtn" onClick={() => loadSlot(latest.slot)}>Continue <span>{latest.date}</span></button>}
            <button className="tbtn primary" onClick={newGame}>New administration</button>
            <button className="tbtn" onClick={() => setMode("load")}>Load a saved game</button>
            <button className="tbtn" onClick={() => setMode("help")}>How to play</button>
            <button className="tbtn" onClick={() => setMode("about")}>About this world</button>
            {import.meta.env.DEV && <button className="tbtn small" onClick={() => setScreen("desk")}>Skip to the desk (development)</button>}
          </nav>
        )}
        {mode === "load" && (
          <div className="title-sub">
            {slots.length === 0 && <p>No saved games in this browser yet.</p>}
            {slots.map((m) => (
              <button key={m.slot} className="tbtn" onClick={() => loadSlot(m.slot)}>{m.slot === "auto" ? "Autosave" : `Drawer ${m.slot}`} <span>{m.date}, approval {pct(m.approval)}</span></button>
            ))}
            <button className="tbtn" onClick={() => fileRef.current?.click()}>Open a save file…</button>
            <input ref={fileRef} type="file" accept="application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) loadFromText(await f.text()); }} />
            <button className="tbtn small" onClick={() => setMode("menu")}>Back</button>
          </div>
        )}
        {mode === "help" && (
          <div className="title-sub help"><HowToPlay /><button className="tbtn small" onClick={() => setMode("menu")}>Back</button></div>
        )}
        {mode === "about" && (
          <div className="title-sub help">
            <p>An alternate 1930s America. The forty-eight states, the census, the economy, the Constitution and the two great parties are real. Every person and organization is invented.</p>
            <p>Congress votes by a model fitted to real roll calls of 1933. The Court, the voters, the movements and the world all respond to what you do.</p>
            <p className="small">{VERSION_LABEL}. Engine, desk and Cabinet complete; the written story is in progress.</p>
            <button className="tbtn small" onClick={() => setMode("menu")}>Back</button>
          </div>
        )}
      </div>
    </div>
  );
}

export function IntroScreen() {
  const s = useSim();
  const setScreen = useGame((g) => g.setScreen);
  const members = Object.values(s.members).filter((m) => m.inOffice);
  const house = members.filter((m) => m.chamber === "house");
  const senate = members.filter((m) => m.chamber === "senate");
  const n = (ms: typeof members, p: string) => ms.filter((m) => m.party === p).length;
  const strict = Object.values(s.justices).filter((j) => j.active && (j.doctrine.commerce + j.doctrine.contract + j.doctrine.delegation + j.doctrine.taxing) / 4 > 0.6).length;
  return (
    <div className="intro-screen">
      <section className="paper wide intro-paper" aria-label="Inauguration Day briefing">
        <div className="file-tab">Eyes only</div>
        <header className="letterhead">
          <Seal />
          <div className="lh-text"><div className="lh-house">The White House</div><div className="lh-city">Washington</div></div>
          <div className="lh-meta">March 4, 1933</div>
        </header>
        <div className="memo-head">
          <div className="memo-kind">Memorandum for the President</div>
          <div className="memo-line"><span>Subject:</span> <strong>The state of the nation on Inauguration Day</strong></div>
        </div>
        <div className="intro-grid">
          <div>
            <p className="lead-para">Mr. President: you take the oath at noon in a country that has stopped working.</p>
            <ul className="plain intro-facts">
              <li><strong>One worker in four</strong> has no job. In some cities it is one in two.</li>
              <li><strong>The banks are closed</strong> or restricted in most of the forty-eight states. Depositors are lining up in the cities that are still open.</li>
              <li><strong>Farm prices</strong> are less than half what they were in 1929. Farmers are stopping foreclosure sales at gunpoint.</li>
              <li><strong>Congress</strong> is yours, for now: {n(house, "D")} Democrats to {n(house, "R")} Republicans in the House, {n(senate, "D")} to {n(senate, "R")} in the Senate. Many of those Democrats are Southern conservatives who owe you nothing.</li>
              <li><strong>The Supreme Court</strong> has nine justices; {strict} of them are firm believers in strict limits on federal power.</li>
              <li><strong>Abroad,</strong> Japan holds Manchuria and a new dictator rules Germany.</li>
            </ul>
            <h2>What is expected of you</h2>
            <p>Hold the Congress in the midterm elections of November 1934, and win re-election on <strong>November 3, 1936</strong>. How you get there is up to you.</p>
            <h2>Your first days</h2>
            <ol className="intro-steps">
              <li>The banks cannot wait. Open the <strong>Treasury</strong> line on the telephone or the intercom.</li>
              <li>Congress meets in special session on March 9. Draft your first bills with the <strong>pen</strong>.</li>
              <li>Turn the <strong>calendar</strong> to advance time. Read the dossier each week.</li>
            </ol>
          </div>
          <div>
            {s.protagonist.bio && (
              <>
                <h2>You</h2>
                <p className="small"><strong>{s.protagonist.name}</strong>{s.protagonist.born ? `, ${1933 - s.protagonist.born}` : ""}. {s.protagonist.bio}</p>
              </>
            )}
            {s.protagonist.spouse && (
              <p className="small"><strong>{s.protagonist.spouse.name}</strong>, {1933 - s.protagonist.spouse.born}. {s.protagonist.spouse.bio}</p>
            )}
            <h2>Your Cabinet, confirmed this morning</h2>
            <table className="ledger compact">
              <tbody>
                {DEPTS.map((d) => {
                  const sec = secretaryOf(s, d);
                  return <tr key={d}><th>{DEPT_INFO[d].title}</th><td>{sec?.name}<div className="small">{sec?.party}-{sec?.state}</div></td></tr>;
                })}
              </tbody>
            </table>
            <p className="small">{content.world.cabinet.filter((c) => c.status === "serving" && c.party === "R").length} of your secretaries are progressive Republicans. Not every Democrat has forgiven you.</p>
          </div>
        </div>
        <div className="intro-actions">
          <button className="btn primary big" onClick={() => setScreen("desk")}>Take the oath of office</button>
        </div>
      </section>
    </div>
  );
}
