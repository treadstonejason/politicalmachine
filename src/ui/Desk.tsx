/**
 * The President's desk: the hub. All art is original SVG.
 * Only the layout idea (a desk scene whose objects open the game's systems,
 * a round intercom in front of a window, a status card on the wall) is
 * inspired by the user's reference; nothing is copied from any existing game.
 */
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { useGame, useSim, content, type PanelId } from "./store";
import { USMap, partisanColor } from "./USMap";
import { stateApproval } from "../sim/opinion/blocs";
import { dateOfWeek } from "../sim/core/clock";
import { inSession } from "../sim/congress/legislature";
import { DEPT_INFO, secretaryOf } from "../sim/cabinet/cabinet";
import { tensionWord } from "../sim/foreign/world";
import { DEPTS } from "../sim/types";
import { pct } from "./format";
import { starPath } from "./panels/Paper";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

type Tip = { text: string; x: number; y: number } | null;

function Hot(props: { label: string; tip?: [number, number]; onActivate: () => void; children: ReactNode; className?: string; setTip: (t: Tip) => void }) {
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      props.onActivate();
    }
  };
  const show = () => props.tip && props.setTip({ text: props.label, x: props.tip[0], y: props.tip[1] });
  const hide = () => props.setTip(null);
  return (
    <g className={`hot ${props.className ?? ""}`} role="button" tabIndex={0} aria-label={props.label} onClick={props.onActivate} onKeyDown={onKey}
      onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}>
      {props.children}
    </g>
  );
}

function Badge(props: { x: number; y: number; text: string | number; color?: string }) {
  const t = String(props.text);
  const w = Math.max(26, t.length * 9 + 14);
  return (
    <g className="badge" pointerEvents="none">
      <rect x={props.x - w / 2} y={props.y - 13} width={w} height="26" rx="13" fill={props.color ?? "#9E2B25"} stroke="#F1ECDD" strokeWidth="2" />
      <text x={props.x} y={props.y + 5} textAnchor="middle" className="badge-text">{t}</text>
    </g>
  );
}

const INTERCOM: { id: PanelId; label: string; hint: string; red?: boolean }[] = [
  { id: "cabinet", label: "Cabinet", hint: "The Cabinet Room: ten departments and their secretaries" },
  { id: "congress", label: "Congress", hint: "Members, whip counts and phone calls" },
  { id: "legislation", label: "Bills", hint: "Draft, push, sign and veto legislation" },
  { id: "court", label: "Court", hint: "The Supreme Court and pending cases" },
  { id: "treasury", label: "Treasury", hint: "Budget, money and Treasury orders" },
  { id: "party", label: "Party", hint: "Machines, movements, factions and primaries" },
  { id: "press", label: "Press", hint: "Headlines and polls" },
  { id: "map", label: "States", hint: "The forty-eight states" },
  { id: "world", label: "World", hint: "Foreign affairs" },
  { id: "stats", label: "Stats", hint: "Statistics since the inauguration" },
  { id: "saves", label: "Files", hint: "Save and load", red: true },
  { id: "system", label: "Menu", hint: "Settings, help, title screen", red: true },
];

export function Desk() {
  const s = useSim();
  const { open, nextWeek, briefing } = useGame();
  const [tip, setTip] = useState<Tip>(null);
  const date = dateOfWeek(s.week);
  const onDesk = Object.values(s.bills).filter((b) => b.stage === "president");
  const pending = s.decisions.length;
  const lastHeadline = [...s.log].reverse().find((l) => l.headline)?.headline ?? "NATION AWAITS NEW PRESIDENT";
  const troubled = DEPTS.filter((d) => { const sec = secretaryOf(s, d); return !sec || sec.loyalty < 0.3; }).length;
  const worldAlarm = s.world.tension > 0.55 && s.world.timeline.some((t) => s.week - t.week <= 2 && t.week > 0);
  const h = { setTip };

  return (
    <svg className="desk" viewBox="0 0 1600 900" role="img" aria-label="The President's desk in the Oval Office">
      <Defs />
      <Wall />
      <Window />

      {/* framed map of the states */}
      <Hot {...h} label="Map of the forty-eight states" tip={[250, 372]} onActivate={() => open("map")}>
        <g filter="url(#shadow)">
          <rect x="34" y="56" width="436" height="300" fill="url(#gilt)" />
          <rect x="44" y="66" width="416" height="280" fill="none" stroke="#6E5220" strokeWidth="2" />
          <rect x="52" y="74" width="400" height="264" fill="#E8E2D0" />
          <USMap x={66} y={86} width={372} height={226} fill={(c) => partisanColor(0.5 + (stateApproval(s.states[c]!, content) - 0.5) * 2.2)} />
          <text x="252" y="330" className="plate" textAnchor="middle">Approval of the President, by state</text>
        </g>
      </Hot>

      <StatusCard s={s} before={briefing?.before} onOpen={() => open("stats")} setTip={setTip} />

      <Intercom onPick={(id) => open(id)} setTip={setTip} sitting={inSession(s)} />

      {/* ---------- desk ---------- */}
      <DeskTop />

      {/* telephone → switchboard */}
      <Hot {...h} label="Telephone: the White House switchboard (Cabinet, Congress, party)" tip={[170, 560]} onActivate={() => open("phone")}>
        <Telephone />
        {troubled > 0 && <Badge x={268} y={600} text={troubled} />}
      </Hot>

      {/* card of numbered lines */}
      <Hot {...h} label="Telephone lines: press 1 to 0 to ring a department" tip={[190, 770]} onActivate={() => open("phone")}>
        <PhoneCard />
      </Hot>

      {/* banker's lamp (decor) */}
      <Lamp />

      {/* pen set → bills */}
      <Hot {...h} label={`Pen set: legislation${onDesk.length ? ` (${onDesk.length} awaiting your signature)` : ""}`} tip={[460, 700]} onActivate={() => open("legislation")}>
        <PenSet />
        {onDesk.length > 0 && <Badge x={530} y={735} text={`${onDesk.length} to sign`} />}
      </Hot>

      {/* newspaper → press */}
      <Hot {...h} label={`The Capital Ledger: ${lastHeadline}`} tip={[440, 800]} onActivate={() => open("press")}>
        <Newspaper headline={lastHeadline} />
      </Hot>

      {/* nameplate */}
      <g filter="url(#softshadow)">
        <path d="M 676 566 L 924 566 L 934 594 L 666 594 Z" fill="url(#brass)" />
        <text x="800" y="586" className="nameplate" textAnchor="middle">{s.protagonist.name}</text>
      </g>

      {/* dossier → decisions */}
      <Hot {...h} label={`Dossier: ${pending ? `${pending} matter${pending > 1 ? "s" : ""} awaiting your decision` : "nothing pending"}`} tip={[770, 612]} onActivate={() => open("dossier")}>
        <Dossier pending={pending} />
      </Hot>

      {/* globe → world */}
      <Hot {...h} label={`Globe: foreign affairs (world tension ${tensionWord(s.world.tension)})`} tip={[1045, 500]} onActivate={() => open("world")}>
        <Globe tension={s.world.tension} />
        {worldAlarm && <Badge x={1118} y={548} text="!" />}
      </Hot>

      {/* flip calendar → advance time */}
      <Hot {...h} label="Desk calendar: advance one week (Space)" tip={[1212, 622]} onActivate={() => nextWeek(1)} className="calendar">
        <Calendar month={MONTHS[date.getUTCMonth()]!} day={date.getUTCDate()} year={date.getUTCFullYear()} />
      </Hot>
      <Hot {...h} label="Advance four weeks" tip={[1212, 870]} onActivate={() => nextWeek(4)} className="month-link">
        <rect x="1150" y="828" width="124" height="28" fill="transparent" />
        <text x="1212" y="848" className="desk-label small" textAnchor="middle">or a month ›</text>
      </Hot>

      {/* cathedral radio → fireside & news */}
      <Hot {...h} label="Radio: fireside chats and the news" tip={[1366, 548]} onActivate={() => open("radio")}>
        <Radio ready={s.week - s.protagonist.lastFiresideWeek >= 6} />
      </Hot>

      {/* ticker → statistics */}
      <Hot {...h} label="Stock ticker: statistics" tip={[1520, 572]} onActivate={() => open("stats")}>
        <Ticker dow={s.economy.dow} />
      </Hot>

      {/* adding machine → treasury */}
      <Hot {...h} label="Adding machine: the Treasury ledger" tip={[1420, 778]} onActivate={() => open("treasury")}>
        <AddingMachine deficit={s.economy.outlays - s.economy.receipts} />
      </Hot>

      <rect width="1600" height="900" fill="url(#vignette)" pointerEvents="none" />

      {tip && <TipPlate {...tip} />}
    </svg>
  );
}

function TipPlate(props: { text: string; x: number; y: number }) {
  const w = Math.min(560, props.text.length * 8.6 + 28);
  const x = Math.max(8, Math.min(1592 - w, props.x - w / 2));
  return (
    <g pointerEvents="none" className="tip">
      <rect x={x} y={props.y - 18} width={w} height="30" rx="4" fill="#1C1A17" stroke="#B8913A" strokeWidth="1.5" opacity="0.94" />
      <text x={x + w / 2} y={props.y + 2} textAnchor="middle" className="tip-text">{props.text}</text>
    </g>
  );
}

// ---------------- scenery ----------------

function Defs() {
  return (
    <defs>
      <pattern id="damask" width="60" height="80" patternUnits="userSpaceOnUse">
        <rect width="60" height="80" fill="#36463A" />
        <path d="M30 10 C 40 22, 40 34, 30 40 C 20 34, 20 22, 30 10 Z M30 40 C 38 50, 38 62, 30 70 C 22 62, 22 50, 30 40 Z" fill="#3C4D40" />
        <circle cx="0" cy="40" r="3" fill="#3C4D40" /><circle cx="60" cy="40" r="3" fill="#3C4D40" />
      </pattern>
      <linearGradient id="walnut" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#6A4026" />
        <stop offset="0.45" stopColor="#55321D" />
        <stop offset="1" stopColor="#331C0F" />
      </linearGradient>
      <linearGradient id="wood-dark" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#4A2C19" />
        <stop offset="1" stopColor="#2C180C" />
      </linearGradient>
      <linearGradient id="brass" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#ECD38A" />
        <stop offset="0.5" stopColor="#B8913A" />
        <stop offset="1" stopColor="#7E5F22" />
      </linearGradient>
      <linearGradient id="gilt" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#D9B964" />
        <stop offset="0.3" stopColor="#A47F2E" />
        <stop offset="0.6" stopColor="#E3C877" />
        <stop offset="1" stopColor="#7A5A1E" />
      </linearGradient>
      <linearGradient id="leather" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2F4A3A" />
        <stop offset="1" stopColor="#1E3127" />
      </linearGradient>
      <linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#24324E" />
        <stop offset="0.55" stopColor="#6E6A80" />
        <stop offset="0.85" stopColor="#D49A62" />
        <stop offset="1" stopColor="#E7B57A" />
      </linearGradient>
      <linearGradient id="drape" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#4A1715" />
        <stop offset="0.25" stopColor="#7A2A24" />
        <stop offset="0.5" stopColor="#4F1A17" />
        <stop offset="0.75" stopColor="#7A2A24" />
        <stop offset="1" stopColor="#3E1311" />
      </linearGradient>
      <radialGradient id="bakelite" cx="0.4" cy="0.35" r="0.8">
        <stop offset="0" stopColor="#3A3631" />
        <stop offset="1" stopColor="#141210" />
      </radialGradient>
      <radialGradient id="porcelain" cx="0.38" cy="0.32" r="0.75">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset="0.7" stopColor="#E9E4D8" />
        <stop offset="1" stopColor="#B8B1A0" />
      </radialGradient>
      <radialGradient id="porcelain-hot" cx="0.38" cy="0.32" r="0.75">
        <stop offset="0" stopColor="#FFF7DE" />
        <stop offset="0.7" stopColor="#F3DFA6" />
        <stop offset="1" stopColor="#C9A658" />
      </radialGradient>
      <radialGradient id="ocean" cx="0.38" cy="0.35" r="0.8">
        <stop offset="0" stopColor="#D8C99A" />
        <stop offset="0.6" stopColor="#B4A16A" />
        <stop offset="1" stopColor="#6E5D33" />
      </radialGradient>
      <radialGradient id="lampglow" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#FFE6A8" stopOpacity="0.35" />
        <stop offset="1" stopColor="#FFE6A8" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="vignette" cx="0.5" cy="0.45" r="0.75">
        <stop offset="0.6" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.45" />
      </radialGradient>
      <filter id="shadow" x="-20%" y="-20%" width="140%" height="160%">
        <feDropShadow dx="4" dy="8" stdDeviation="6" floodColor="#000" floodOpacity="0.5" />
      </filter>
      <filter id="softshadow" x="-20%" y="-20%" width="140%" height="160%">
        <feDropShadow dx="2" dy="4" stdDeviation="3" floodColor="#000" floodOpacity="0.45" />
      </filter>
      <clipPath id="globeclip"><circle cx="1045" cy="618" r="82" /></clipPath>
      <clipPath id="windowclip"><rect x="560" y="44" width="480" height="430" /></clipPath>
    </defs>
  );
}

function Wall() {
  return (
    <g>
      <rect width="1600" height="550" fill="url(#damask)" />
      {/* crown molding */}
      <rect width="1600" height="22" fill="#E6DFCB" />
      <rect y="22" width="1600" height="6" fill="#B9B09A" />
      {/* pilasters */}
      {[8, 486, 1094, 1572].map((x) => <rect key={x} x={x} y="28" width="20" height="440" fill="#405244" stroke="#2C382F" />)}
      {/* wainscot */}
      <rect y="468" width="1600" height="82" fill="#2C382F" />
      <rect y="464" width="1600" height="6" fill="#E6DFCB" opacity="0.8" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={14 + i * 200} y="482" width="176" height="56" fill="none" stroke="#24302A" strokeWidth="3" />)}
    </g>
  );
}

function Window() {
  return (
    <g>
      <rect x="548" y="34" width="504" height="450" fill="#E6DFCB" />
      <g clipPath="url(#windowclip)">
        <rect x="560" y="44" width="480" height="430" fill="url(#dusk)" />
        {/* the obelisk across the Ellipse, and the treeline */}
        <path d="M 1004 200 L 1012 214 L 1012 430 L 996 430 L 996 214 Z" fill="#E9DCC4" opacity="0.85" />
        <path d="M 560 440 C 600 410, 640 430, 680 412 C 720 396, 760 428, 800 410 C 840 396, 900 426, 940 404 C 980 392, 1010 420, 1040 408 L 1040 474 L 560 474 Z" fill="#26301F" />
      </g>
      {/* muntins */}
      {[640, 720, 800, 880, 960].map((x) => <rect key={x} x={x - 3} y="44" width="6" height="430" fill="#E6DFCB" />)}
      {[150, 260, 370].map((y) => <rect key={y} x="560" y={y - 3} width="480" height="6" fill="#E6DFCB" />)}
      {/* drapes with gold tiebacks */}
      <path d="M 500 28 L 616 28 C 600 140, 590 260, 572 330 C 560 380, 580 430, 604 480 L 500 480 Z" fill="url(#drape)" />
      <path d="M 1100 28 L 984 28 C 1000 140, 1010 260, 1028 330 C 1040 380, 1020 430, 996 480 L 1100 480 Z" fill="url(#drape)" />
      <rect x="496" y="300" width="88" height="10" rx="5" fill="url(#brass)" />
      <rect x="1016" y="300" width="88" height="10" rx="5" fill="url(#brass)" />
      <rect x="486" y="22" width="628" height="14" rx="6" fill="url(#brass)" />
    </g>
  );
}

function Intercom(props: { onPick: (id: PanelId) => void; setTip: (t: Tip) => void; sitting: boolean }) {
  const cx = 800;
  const cy = 262;
  const R = 186;
  return (
    <g>
      <g filter="url(#shadow)">
        <circle cx={cx} cy={cy} r={R + 12} fill="url(#brass)" />
        <circle cx={cx} cy={cy} r={R} fill="url(#bakelite)" />
        <circle cx={cx} cy={cy} r={R - 70} fill="none" stroke="#B8913A" strokeOpacity="0.5" strokeWidth="2" />
        {/* center medallion */}
        <circle cx={cx} cy={cy} r="80" fill="url(#brass)" />
        <circle cx={cx} cy={cy} r="70" fill="#1F2B45" />
        {Array.from({ length: 48 }).map((_, i) => {
          const a = (i / 48) * Math.PI * 2;
          return <circle key={i} cx={cx + Math.cos(a) * 58} cy={cy + Math.sin(a) * 58} r="2" fill="#E2C576" />;
        })}
        <path d={starPath(cx, cy + 2, 34, 13)} fill="#E2C576" />
        <circle cx={cx} cy={cy} r="47" fill="none" stroke="#E2C576" strokeWidth="1" opacity="0.6" />
        {/* finger stop */}
        <path d={`M ${cx + R - 14} ${cy + 60} q 30 10 28 40`} stroke="url(#brass)" strokeWidth="8" fill="none" strokeLinecap="round" />
      </g>
      {/* name plate */}
      <g filter="url(#softshadow)">
        <rect x={cx - 120} y={cy + R + 2} width="240" height="26" rx="4" fill="url(#brass)" />
        <text x={cx} y={cy + R + 20} className="console-plate" textAnchor="middle">Executive intercom</text>
        <circle cx={cx + 106} cy={cy + R + 15} r="5" fill={props.sitting ? "#D9442E" : "#4B3A2A"} />
      </g>
      {INTERCOM.map((b, i) => {
        const a = -Math.PI / 2 + (i / INTERCOM.length) * Math.PI * 2 - Math.PI / INTERCOM.length * 0;
        const r = R - 40;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        return (
          <Hot key={b.id} label={`${b.label}: ${b.hint}`} tip={[x, y < cy ? y - 44 : y + 52]} setTip={props.setTip} onActivate={() => props.onPick(b.id)} className="intercom-key">
            <circle cx={x} cy={y + 3} r="33" fill="#000" opacity="0.4" />
            <circle cx={x} cy={y} r="33" className="key-face" />
            <text x={x} y={y + 5} textAnchor="middle" className={`key-label ${b.red ? "red" : ""}`}>{b.label}</text>
          </Hot>
        );
      })}
    </g>
  );
}

function StatusCard(props: { s: ReturnType<typeof useSim>; before?: import("./store").Snapshot; onOpen: () => void; setTip: (t: Tip) => void }) {
  const { s, before } = props;
  const e = s.economy;
  const date = dateOfWeek(s.week);
  const dems = Object.values(s.members).filter((m) => m.inOffice && m.party === "D");
  const unity = dems.reduce((t, m) => t + m.stance, 0) / Math.max(1, dems.length);
  const activeJ = Object.values(s.justices).filter((j) => j.active).length;
  const deficit = e.outlays - e.receipts;
  const d = (now: number, then: number | undefined, good: "up" | "down", th: number) => {
    if (then === undefined || Math.abs(now - then) < th) return null;
    const up = now > then;
    return { up, good: (good === "up") === up };
  };
  const cells: { icon: string; label: string; value: string; delta: ReturnType<typeof d> }[] = [
    { icon: "ballot", label: "Approval", value: pct(s.approval), delta: d(s.approval, before?.approval, "up", 0.003) },
    { icon: "man", label: "Jobless", value: `${e.unemployment.toFixed(1)}%`, delta: d(e.unemployment, before?.unemployment, "down", 0.05) },
    { icon: "factory", label: "Output", value: e.gdp.toFixed(0), delta: d(e.gdp, before?.gdp, "up", 0.1) },
    { icon: "chart", label: "Dow", value: e.dow.toFixed(0), delta: d(e.dow, before?.dow, "up", 0.5) },
    { icon: "dollar", label: "Deficit", value: `$${deficit.toFixed(1)}bn`, delta: d(deficit, before?.deficit, "down", 0.05) },
    { icon: "star", label: "Capital", value: s.protagonist.capital.toFixed(0), delta: d(s.protagonist.capital, before?.capital, "up", 0.5) },
    { icon: "flag", label: "Party", value: unity > 0.3 ? "solid" : unity > 0.1 ? "fraying" : "split", delta: null },
    { icon: "columns", label: "Court", value: `${activeJ} justices`, delta: null },
    { icon: "flame", label: "Unrest", value: s.escalation > 0.7 ? "dangerous" : s.escalation > 0.45 ? "rising" : "quiet", delta: d(s.escalation, before?.escalation, "down", 0.005) },
    { icon: "globe", label: "World", value: tensionWord(s.world.tension), delta: d(s.world.tension, before?.tension, "down", 0.005) },
  ];
  const X = 1130;
  const Y = 44;
  return (
    <Hot label="Status card: open the statistics" tip={[X + 220, Y + 438]} setTip={props.setTip} onActivate={props.onOpen}>
      <g filter="url(#shadow)">
        <rect x={X} y={Y} width="440" height="410" fill="url(#gilt)" />
        <rect x={X + 12} y={Y + 12} width="416" height="386" fill="#EFE8D4" />
        <rect x={X + 20} y={Y + 20} width="400" height="370" fill="none" stroke="#B7A982" />
      </g>
      <g className="status">
        <Icon kind="calendar" x={X + 46} y={Y + 50} />
        <text x={X + 70} y={Y + 57} className="st-date">{MONTHS[date.getUTCMonth()]} {date.getUTCDate()}, {date.getUTCFullYear()}</text>
        <text x={X + 408} y={Y + 57} textAnchor="end" className="st-small">week {s.week + 1}</text>
        <line x1={X + 30} x2={X + 410} y1={Y + 74} y2={Y + 74} stroke="#B7A982" />
        {cells.map((c, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const cx = X + 48 + col * 196;
          const cy = Y + 110 + row * 60;
          return (
            <g key={c.label}>
              <Icon kind={c.icon} x={cx} y={cy} />
              <text x={cx + 24} y={cy - 6} className="st-label">{c.label}</text>
              <text x={cx + 24} y={cy + 16} className="st-value">{c.value}</text>
              {c.delta && <text x={cx + 150} y={cy + 16} textAnchor="end" className={`st-delta ${c.delta.good ? "good" : "bad"}`}>{c.delta.up ? "▲" : "▼"}</text>}
            </g>
          );
        })}
      </g>
    </Hot>
  );
}

/** Small engraved icons for the status card. */
function Icon(props: { kind: string; x: number; y: number }) {
  const { x, y } = props;
  const ink = "#2A2620";
  const g = (children: ReactNode) => (
    <g>
      <circle cx={x} cy={y} r="17" fill="url(#brass)" />
      <circle cx={x} cy={y} r="14" fill="#F3EBD3" />
      <g stroke={ink} fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{children}</g>
    </g>
  );
  switch (props.kind) {
    case "calendar": return g(<><rect x={x - 7} y={y - 6} width="14" height="13" /><line x1={x - 7} x2={x + 7} y1={y - 2} y2={y - 2} /><line x1={x - 3} x2={x - 3} y1={y - 9} y2={y - 5} /><line x1={x + 3} x2={x + 3} y1={y - 9} y2={y - 5} /></>);
    case "ballot": return g(<><rect x={x - 7} y={y - 1} width="14" height="9" /><path d={`M ${x - 4} ${y - 6} l 3 4 l 6 -8`} /></>);
    case "man": return g(<><circle cx={x} cy={y - 5} r="3.5" /><path d={`M ${x - 7} ${y + 8} q 7 -12 14 0`} /></>);
    case "factory": return g(<path d={`M ${x - 8} ${y + 7} L ${x - 8} ${y - 1} L ${x - 3} ${y + 2} L ${x - 3} ${y - 1} L ${x + 2} ${y + 2} L ${x + 2} ${y - 8} L ${x + 6} ${y - 8} L ${x + 6} ${y + 7} Z`} />);
    case "chart": return g(<path d={`M ${x - 8} ${y + 5} L ${x - 3} ${y - 1} L ${x + 1} ${y + 2} L ${x + 8} ${y - 6} M ${x + 4} ${y - 6} L ${x + 8} ${y - 6} L ${x + 8} ${y - 2}`} />);
    case "dollar": return g(<><path d={`M ${x + 5} ${y - 5} q -5 -4 -9 0 q -3 4 4 5 q 7 1 4 5 q -4 4 -9 0`} /><line x1={x} x2={x} y1={y - 10} y2={y + 10} /></>);
    case "star": return <g><circle cx={x} cy={y} r="17" fill="url(#brass)" /><circle cx={x} cy={y} r="14" fill="#F3EBD3" /><path d={starPath(x, y + 1, 9, 3.6)} fill={ink} /></g>;
    case "flag": return g(<><line x1={x - 6} x2={x - 6} y1={y - 9} y2={y + 9} /><path d={`M ${x - 6} ${y - 8} L ${x + 8} ${y - 8} L ${x + 8} ${y + 1} L ${x - 6} ${y + 1}`} /><line x1={x - 6} x2={x + 8} y1={y - 4} y2={y - 4} /></>);
    case "columns": return g(<><path d={`M ${x - 9} ${y - 4} L ${x} ${y - 9} L ${x + 9} ${y - 4} Z`} /><line x1={x - 6} x2={x - 6} y1={y - 3} y2={y + 6} /><line x1={x} x2={x} y1={y - 3} y2={y + 6} /><line x1={x + 6} x2={x + 6} y1={y - 3} y2={y + 6} /><line x1={x - 9} x2={x + 9} y1={y + 8} y2={y + 8} /></>);
    case "flame": return g(<path d={`M ${x} ${y + 9} q -8 -2 -6 -9 q 2 -5 5 -9 q 0 5 3 6 q 2 -3 2 -5 q 6 6 3 12 q -2 5 -7 5 Z`} />);
    case "globe": return g(<><circle cx={x} cy={y} r="8" /><ellipse cx={x} cy={y} rx="3.5" ry="8" /><line x1={x - 8} x2={x + 8} y1={y} y2={y} /></>);
    default: return g(null);
  }
}

function DeskTop() {
  return (
    <g>
      <path d="M 0 550 L 1600 550 L 1600 900 L 0 900 Z" fill="url(#walnut)" />
      {Array.from({ length: 16 }).map((_, i) => (
        <path key={i} d={`M 0 ${572 + i * 21} C 380 ${560 + i * 21 + (i % 3) * 7}, 1120 ${584 + i * 21 - (i % 2) * 9}, 1600 ${570 + i * 21}`} stroke="#2E1A0E" strokeOpacity="0.32" fill="none" />
      ))}
      <rect y="546" width="1600" height="8" fill="url(#brass)" opacity="0.85" />
      {/* leather blotter with brass corners */}
      <rect x="566" y="604" width="470" height="300" fill="url(#leather)" stroke="#B8913A" strokeWidth="2" />
      <path d="M 566 604 l 30 0 l -30 30 Z M 1036 604 l -30 0 l 30 30 Z" fill="url(#brass)" />
      <ellipse cx="430" cy="680" rx="260" ry="150" fill="url(#lampglow)" pointerEvents="none" />
    </g>
  );
}

function Telephone() {
  return (
    <g filter="url(#shadow)">
      {/* cord */}
      <path d="M 120 736 C 60 760, 50 820, 110 836 C 150 846, 140 880, 90 900" stroke="#111" strokeWidth="6" fill="none" />
      {/* base */}
      <path d="M 92 744 L 268 744 L 246 640 L 114 640 Z" fill="url(#bakelite)" />
      <rect x="92" y="740" width="176" height="14" rx="4" fill="#0F0E0C" />
      {/* dial */}
      <circle cx="180" cy="700" r="40" fill="#0F0E0C" stroke="#4A453D" strokeWidth="2" />
      {Array.from({ length: 10 }).map((_, i) => {
        const a = -Math.PI * 0.95 + (i / 10) * Math.PI * 1.55;
        return <circle key={i} cx={180 + Math.cos(a) * 28} cy={700 + Math.sin(a) * 28} r="6.5" fill="#E8E1CC" stroke="#0F0E0C" />;
      })}
      <circle cx="180" cy="700" r="15" fill="#E8E1CC" />
      <text x="180" y="704" textAnchor="middle" className="dial-center">WH</text>
      {/* cradle and handset */}
      <path d="M 128 640 L 140 616 L 220 616 L 232 640 Z" fill="#1B1916" />
      <path d="M 82 604 C 90 574, 120 566, 140 590 L 220 590 C 240 566, 270 574, 278 604 L 262 612 C 252 598, 236 600, 226 612 L 134 612 C 124 600, 108 598, 98 612 Z" fill="url(#bakelite)" stroke="#3A352E" />
    </g>
  );
}

function PhoneCard() {
  return (
    <g transform="rotate(-3 190 832)" filter="url(#softshadow)">
      <rect x="58" y="772" width="276" height="120" fill="#F3E79B" />
      <rect x="58" y="772" width="276" height="14" fill="#E6D57A" />
      {DEPTS.map((d, i) => {
        const col = i < 5 ? 0 : 1;
        const row = i % 5;
        return <text key={d} x={68 + col * 128} y={804 + row * 18} className="card">{DEPT_INFO[d].line} – {DEPT_INFO[d].short}</text>;
      })}
    </g>
  );
}

function Lamp() {
  return (
    <g filter="url(#shadow)" pointerEvents="none">
      <rect x="402" y="652" width="76" height="12" rx="5" fill="url(#brass)" />
      <rect x="436" y="590" width="8" height="64" fill="url(#brass)" />
      <path d="M 376 600 C 376 572, 504 572, 504 600 L 504 606 L 376 606 Z" fill="#1F5A3C" stroke="#0F3220" />
      <path d="M 384 598 C 386 582, 494 582, 496 598" stroke="#8FC6A4" strokeOpacity="0.4" fill="none" strokeWidth="3" />
      <rect x="376" y="604" width="128" height="4" fill="url(#brass)" />
    </g>
  );
}

function PenSet() {
  return (
    <g filter="url(#shadow)">
      <path d="M 404 768 L 540 768 L 528 744 L 416 744 Z" fill="#2B2A28" />
      <rect x="404" y="766" width="136" height="8" fill="#141311" />
      <rect x="452" y="726" width="40" height="22" rx="3" fill="#8FA3A0" fillOpacity="0.6" stroke="#C9D3D0" />
      <rect x="460" y="730" width="24" height="14" fill="#111827" />
      <path d="M 432 744 L 410 668" stroke="#111" strokeWidth="7" strokeLinecap="round" />
      <path d="M 410 668 L 406 656" stroke="url(#brass)" strokeWidth="4" strokeLinecap="round" />
      <path d="M 512 744 L 536 670" stroke="#111" strokeWidth="7" strokeLinecap="round" />
      <path d="M 536 670 L 540 658" stroke="url(#brass)" strokeWidth="4" strokeLinecap="round" />
      <circle cx="432" cy="744" r="6" fill="url(#brass)" />
      <circle cx="512" cy="744" r="6" fill="url(#brass)" />
    </g>
  );
}

function Newspaper(props: { headline: string }) {
  return (
    <g transform="rotate(4 440 850)" filter="url(#shadow)">
      <rect x="330" y="796" width="224" height="112" fill="#E9E4D4" />
      <text x="442" y="820" className="masthead" textAnchor="middle">The Capital Ledger</text>
      <line x1="340" x2="544" y1="828" y2="828" stroke="#23262E" strokeWidth="1.5" />
      <line x1="340" x2="544" y1="831" y2="831" stroke="#23262E" strokeWidth="0.6" />
      <foreignObject x="340" y="834" width="204" height="56">
        <div className="headline-mini">{props.headline}</div>
      </foreignObject>
    </g>
  );
}

function Dossier(props: { pending: number }) {
  return (
    <g filter="url(#shadow)">
      {/* papers stacked underneath */}
      <g transform="rotate(2 770 760)">
        <rect x="612" y="632" width="320" height="236" fill="#E9E4D4" />
        <rect x="616" y="628" width="320" height="236" fill="#DCD5C2" />
      </g>
      <g transform="rotate(-2 770 760)">
        <path d="M 598 640 L 690 640 L 702 624 L 790 624 L 802 640 L 940 640 L 940 880 L 598 880 Z" fill="#C9A86A" />
        <rect x="614" y="654" width="310" height="212" fill="#D8BE85" />
        <rect x="614" y="654" width="310" height="212" fill="none" stroke="#9B7B3E" strokeDasharray="2 3" />
        <text x="769" y="694" className="dossier-title" textAnchor="middle">For the President</text>
        <text x="769" y="718" className="dossier-sub" textAnchor="middle">CONFIDENTIAL · EYES ONLY</text>
        <line x1="650" x2="888" y1="736" y2="736" stroke="#9B7B3E" />
        <line x1="650" x2="888" y1="760" y2="760" stroke="#9B7B3E" />
        {props.pending > 0 ? (
          <g transform="rotate(-9 769 812)" className="stamp">
            <rect x="672" y="790" width="194" height="44" fill="none" stroke="#9E2B25" strokeWidth="3.5" rx="4" />
            <text x="769" y="820" textAnchor="middle" className="stamp-text big">{props.pending} PENDING</text>
          </g>
        ) : <text x="769" y="818" className="dossier-sub" textAnchor="middle">Nothing pending</text>}
        <rect x="900" y="616" width="12" height="40" rx="3" fill="#B8B8B8" stroke="#777" />
      </g>
    </g>
  );
}

function Globe(props: { tension: number }) {
  const cx = 1045;
  const cy = 618;
  // Abstract, invented landmasses; not a real map
  return (
    <g filter="url(#shadow)">
      <path d={`M ${cx - 60} 800 L ${cx + 60} 800 L ${cx + 40} 780 L ${cx - 40} 780 Z`} fill="url(#wood-dark)" />
      <rect x={cx - 6} y={cy + 86} width="12" height="80" fill="url(#brass)" />
      <circle cx={cx} cy={cy} r="82" fill="url(#ocean)" />
      <g clipPath="url(#globeclip)" opacity="0.9">
        <path d={`M ${cx - 70} ${cy - 40} C ${cx - 40} ${cy - 70}, ${cx - 10} ${cy - 50}, ${cx - 20} ${cy - 20} C ${cx - 30} ${cy + 5}, ${cx - 10} ${cy + 20}, ${cx - 30} ${cy + 50} C ${cx - 50} ${cy + 40}, ${cx - 60} ${cy}, ${cx - 70} ${cy - 40} Z`} fill="#6E8A57" />
        <path d={`M ${cx + 10} ${cy - 60} C ${cx + 50} ${cy - 70}, ${cx + 80} ${cy - 40}, ${cx + 70} ${cy - 10} C ${cx + 50} ${cy}, ${cx + 40} ${cy + 30}, ${cx + 20} ${cy + 60} C ${cx + 5} ${cy + 30}, ${cx + 20} ${cy}, ${cx + 10} ${cy - 60} Z`} fill="#A7864D" />
        <path d={`M ${cx + 40} ${cy + 30} C ${cx + 60} ${cy + 20}, ${cx + 80} ${cy + 40}, ${cx + 64} ${cy + 64} C ${cx + 50} ${cy + 60}, ${cx + 40} ${cy + 50}, ${cx + 40} ${cy + 30} Z`} fill="#8E9E5E" />
        {[-50, -25, 0, 25, 50].map((dy) => <ellipse key={dy} cx={cx} cy={cy + dy} rx={Math.sqrt(82 * 82 - dy * dy)} ry="5" fill="none" stroke="#4A3B1C" strokeOpacity="0.35" />)}
        {[-0.6, -0.3, 0, 0.3, 0.6].map((k) => <ellipse key={k} cx={cx} cy={cy} rx={Math.abs(k) * 82 || 1} ry="82" fill="none" stroke="#4A3B1C" strokeOpacity="0.35" />)}
        <circle cx={cx} cy={cy} r="82" fill={`rgba(158,43,37,${Math.max(0, props.tension - 0.45) * 0.6})`} />
      </g>
      <circle cx={cx - 26} cy={cy - 30} r="30" fill="#FFF" opacity="0.12" />
      <path d={`M ${cx - 4} ${cy - 94} A 96 96 0 1 1 ${cx - 70} ${cy + 66}`} fill="none" stroke="url(#brass)" strokeWidth="7" />
    </g>
  );
}

function Calendar(props: { month: string; day: number; year: number }) {
  return (
    <g filter="url(#shadow)">
      <path d="M 1140 800 L 1284 800 L 1270 772 L 1154 772 Z" fill="url(#brass)" />
      <rect x="1150" y="636" width="124" height="138" fill="#F1ECDD" stroke="#9C8A62" />
      <rect x="1150" y="636" width="124" height="32" fill="#8A2E2A" />
      <text x="1212" y="658" className="cal-month" textAnchor="middle">{props.month}</text>
      <text x="1212" y="734" className="cal-day" textAnchor="middle">{props.day}</text>
      <text x="1212" y="762" className="cal-year" textAnchor="middle">{props.year}</text>
      <circle cx="1176" cy="636" r="5" fill="url(#brass)" />
      <circle cx="1248" cy="636" r="5" fill="url(#brass)" />
      <text x="1212" y="824" className="desk-label" textAnchor="middle">Next week ›</text>
    </g>
  );
}

function Radio(props: { ready: boolean }) {
  return (
    <g filter="url(#shadow)">
      <path d="M 1296 764 L 1296 640 C 1296 548, 1436 548, 1436 640 L 1436 764 Z" fill="url(#walnut)" stroke="#2A170B" strokeWidth="3" />
      <path d="M 1316 700 L 1316 646 C 1316 584, 1416 584, 1416 646 L 1416 700 Z" fill="#C8AE7E" />
      {[0, 1, 2, 3, 4].map((i) => <line key={i} x1={1328 + i * 19} y1="606" x2={1328 + i * 19} y2="700" stroke="#5E3821" strokeWidth="5" />)}
      <circle cx="1340" cy="734" r="10" fill="url(#brass)" />
      <circle cx="1392" cy="734" r="10" fill="url(#brass)" />
      <rect x="1354" y="726" width="24" height="14" fill="#F2D69A" opacity={props.ready ? 0.95 : 0.25} />
    </g>
  );
}

function Ticker(props: { dow: number }) {
  return (
    <g filter="url(#shadow)">
      <rect x="1456" y="726" width="128" height="34" fill="url(#walnut)" />
      <path d="M 1468 726 L 1468 652 C 1468 600, 1572 600, 1572 652 L 1572 726 Z" fill="#CFE1E0" fillOpacity="0.22" stroke="#E6EFEE" strokeOpacity="0.6" />
      <rect x="1492" y="668" width="56" height="48" fill="#1C1A17" />
      <circle cx="1520" cy="692" r="13" fill="url(#brass)" />
      <path d="M 1548 708 C 1596 730, 1590 780, 1540 790 C 1500 798, 1486 820, 1520 840" stroke="#EDE6D2" strokeWidth="12" fill="none" />
      <text x="1516" y="796" className="tape" transform="rotate(-8 1516 796)">{`DOW ${props.dow.toFixed(1)}`}</text>
    </g>
  );
}

function AddingMachine(props: { deficit: number }) {
  return (
    <g filter="url(#shadow)">
      <path d="M 1310 816 L 1500 816 L 1524 892 L 1286 892 Z" fill="#2B2824" />
      <rect x="1330" y="792" width="150" height="28" fill="#3A3631" />
      <rect x="1340" y="798" width="96" height="16" fill="#E9E2C8" />
      <text x="1388" y="811" textAnchor="middle" className="tape small">{`−${props.deficit.toFixed(1)} bn`}</text>
      {Array.from({ length: 27 }).map((_, i) => (
        <circle key={i} cx={1322 + (i % 9) * 20} cy={834 + Math.floor(i / 9) * 18} r="6.5" fill={i % 9 === 8 ? "#9E2B25" : "#E6E1D3"} />
      ))}
      <rect x="1490" y="774" width="10" height="46" fill="url(#brass)" />
      <circle cx="1495" cy="772" r="8" fill="#1C1A17" />
    </g>
  );
}
