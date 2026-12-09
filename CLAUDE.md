# Political Machine — CLAUDE.md

A Suzerain-style presidential political simulator set in an **alternate 1930s America**, with a much deeper simulation underneath. You play a fixed, hand-written President from inauguration (4 March 1933) to the 1936 election.

## Non-negotiable design rules
1. **Real system, fictional people.** The 48 states, 1930 Census figures, the economy, the Constitution, Congress/Court procedure, and the Democratic and Republican parties are real. **Every person and organization is invented.** Never add real historical names (see `BLOCKLIST` in `src/sim/gen/names.ts`). Events refer to *roles* ("the Louisiana senator", "the radio priest"), never to real people.
2. **No anachronistic factions.** Starting data may only reflect what existed before March 1933 (Bourbons, agrarians, urban machine "wets", progressive Republicans, Old Guard, radicals). Factions built around the President's program (e.g. "New Compact Loyalists") must **emerge** from play (`src/sim/factions/cluster.ts`).
3. **One fixed canon world.** `data/world/*.json` was generated once (`npm run gen:world`, seed 1933) and is now canon and hand-editable. Don't regenerate it (`--force`) without the user's OK: that wipes hand edits.
4. **Tone:** grounded, but able to escalate (court packing, martial law, a third party, impeachment).
5. **Determinism:** all randomness goes through `Rng` (`src/sim/core/rng.ts`), whose state lives in `GameState.rngState`. Same seed + same actions ⇒ identical state hash. Never use `Math.random()` in `src/sim`.
6. **Sim core is pure TS.** `src/sim/**` must not import React or the DOM; it runs headless in Node (tests, scripts).
7. **Reference material:** the user's `Crisis.in.the.Kremlin.v11.02.18/` folder and `maxresdefault.jpg` are **layout and structure inspiration only** for the desk-hub UI. The folder is a compiled Unity build: never decompile, extract, copy or ship anything from it. Borrow ideas only (a cabinet of ministers with loyalty and competence, numbered phone lines to departments, a globe for foreign affairs, a stats screen, a per-turn report, a title menu). They are git-ignored.
8. **Real countries, fictional leaders.** Foreign nations are real (`data/nations.json`); foreign leaders appear by role only ("the German chancellor").

## Division of work
Claude writes the code. The user and Claude co-write the story (scenes, protagonist, key characters).
**Protagonist (decided by the user):** Elias Hartwell "Eli" Vance, a self-made Midwest governor (Ohio; harness-maker's son, county prosecutor), a warm, folksy optimist. The personal storyline is **a formidable spouse**: Harriet Ames Vance, a labor reporter turned campaign manager, more radical and sharper than he is. Their bios in `data/world/protagonist.json` and all scenes in `story/` are Claude's DRAFTS for the user to revise.

## Commands
```
npm install
npm run dev                 # UI (Vite)
npm test                    # Vitest
npm run typecheck
npm run sim -- --weeks 200 --scenario vigorous|passive [--seed N] [--quiet]
npm run calibrate           # refit vote weights from data/raw/HS073_*.csv (Voteview)
npm run story               # compile every Ink scene in story/ and report errors (for writers)
npm run gen:world           # (canon exists; refuses without --force)
```
Voteview raw data (git-ignored) is downloaded with:
`https://voteview.com/static/data/out/{members,rollcalls,votes}/HS073_{members,rollcalls,votes}.csv` into `data/raw/`.

## Deploy
Live at **https://treadstonejason.github.io/politicalmachine/** (public repo github.com/treadstonejason/politicalmachine). Every push to `main` runs `.github/workflows/pages.yml`: `npm ci` → `npm test` → `npm run build` → GitHub Pages. `vite.config.ts` uses `base: "./"` so the build works under `/politicalmachine/`. The `gh` CLI is at `C:/Program Files/GitHub CLI/gh.exe` (may not be on the bash PATH). The reference game, `maxresdefault.jpg` and `data/raw/` are git-ignored and must never be committed.

## Architecture
```
data/                 static content (zod-validated in src/sim/core/content.ts)
  states.json         48 states: 1930 census, House seats (1930 apportionment), 1932 Dem share
  blocs.json          8 voter blocs: lever preferences, economic sensitivities, 1932 lean
  provisions.json     bill provisions: levers, ideological shift, constitutional risk
  directives.json     department directives (executive actions without Congress), declarative effects
  nations.json        9 foreign powers: regime, export share, starting relations
  calibration.json    vote-model weights (fitted, 86.5% held-out accuracy on real 1933 roll calls)
  congress73_shape.json  anonymous ideology/seat distributions of the real 73rd Congress
  world/              FIXED fictional canon (members, justices, governors, bosses, movements, protagonist, history, cabinet)
                      cabinet.json: 10 serving secretaries + 2 candidates per department (hand-written, alpha 2)
story/                Ink scenes (co-written). _globals.ink = shared VARs + EXTERNAL hooks into the sim, appended to each scene
  s01_oath.ink …      one file per scene; when each plays is set in src/story/scenes.ts
scripts/              calibrate-votes.ts, generate-world.ts, run-sim.ts, ink-compile.ts, vite-plugin-ink.ts (import "virtual:story")
src/sim/              simulation core (pure TS)
  types.ts            all state types; GameState is plain JSON
  core/               rng, clock (weekly; week 0 = 4 Mar 1933), content, state, engine (tick), actions (player), save, log
  policy/levers.ts    laws act ONLY through levers (recomputed each tick from active, non-struck provisions)
  economy/model.ts    banks → money → prices; confidence/credit/money/fiscal → growth; Okun → unemployment
  opinion/            blocs per state (sat −1..1), approval, vote share, straw polls (biased) → scientific polls (late 1935)
  congress/           voteModel (spatial + district + party + President + favors + crisis), legislature (bill lifecycle), agenda (AI bills)
  court/              challenges, doctrine-based rulings, vacancies, nominations, confirmation
  elections/          primaries/purges, House/Senate/governors, 1936 Electoral College (531 EV)
  factions/           monthly k-means → dynamically named factions
  actors/ai.ts        movements, bosses, member stance drift, escalation
  events/events.ts    role-based events + PendingDecisions (default = first option on expiry); EVENTS = core + cabinet + world
  cabinet/cabinet.ts  departments, secretaries (competence/loyalty), appoint/dismiss/confirm, directives, timed levers
  foreign/world.ts    world tension, relations, exports; dated WORLD_EVENTS (1933–36), foreign leaders by role only
  autopilot.ts        scripted passive/vigorous players for headless runs and tests
  gen/                runtime generation of new fictional people (names, places, members)
src/ui/               React UI: title screen → inauguration briefing → desk-scene hub
  store.ts            screens, panels, weekly briefing snapshots, save slots (auto/1/2/3, key politicalmachine.v2.*)
  Desk.tsx            1600×900 SVG desk: window+drapes, 12-key round intercom, status card, phone, dossier, globe, calendar…
  TitleScreen.tsx     title menu and Inauguration Day memo
  panels/             Paper (memo sheet), Congress, Legislation, Other (dossier, map, treasury, radio, press, court, party, menu),
                      ExecutivePanels (cabinet room, department, switchboard, world, briefing, saves), StatsPanel (tabs),
                      Charts (party hemicycle with party/attitude/wing views, Court bench, doctrine vote grid)
  ScenePanel.tsx      story scene view over the desk: location card + manuscript + numbered choices (keys 1–9, Enter)
src/story/            scenes.ts (scene schedule: week window + condition, in order), runtime.ts (SceneRunner: binds the EXTERNAL hooks, parses "NAME: line" speech and # location / # time tags, saves vars to GameState.story)
tests/                Vitest (sim.test.ts, story.test.ts: every scene plays down every branch, random walks, vars persist)
```

### Key models
- **Vote:** `logit P(yea) = Σ_axis w_a · d_a · (x_a − (sq_a + d_a/2)) + district + party + president + favors + crisis + relations + conviction`. `d` = the bill's ideological shift; `sq` = the current policy status quo (`state.policy`), which moves 22% of each enacted shift. So the further policy moves left, the harder the next bill becomes, and the conservative coalition emerges on its own.
- **Tick order:** laws → levers → Congress agenda + lifecycle → world → economy → opinion → actors → cabinet → events → Court → elections → factions (monthly) → capital/patronage → clock.
- **Cabinet:** each department's effect is `competence − 0.6` (an average secretary changes nothing; vacant = acting 0.35). Treasury/Commerce → confidence, Agriculture → farm-price lift, Interior/War → relief jobs, Labor → strikes, Justice → Court strike odds, Post → patronage inflow, State → relations. Loyalty drifts toward agreement with `0.5·President.econ + 0.5·policy.econ`; <0.3 leaks, <0.2 resignation decision.
- **Directives:** issued with action `directive` (legacy `executiveOrder` maps onto them); last use in `flags["eo:<id>"]`; temporary lever effects in `state.timed`.
- **World:** tension drifts up slowly and jumps on dated events; exports index (1929 = 100, base 50) from tariffs, gold, relations and tension feeds growth (+0.012·gap) and farm prices.
- **Story layer:** Ink scenes compile at build time (Vite plugin) into `virtual:story`. A scene plays once, when it is due (`dueScene`), over the desk; scenes chain on the same day. Story effects go through EXTERNAL hooks only (capital, shock, faction, loyalty, lean, setflag, movement, relation, escalate, directive, send_bill, news). Shared story variables (marriage, harriet_voice, harriet_role, eli_doubt, address_tone) live in `GameState.story.vars`. Headless sims ignore the story.
- **Ideology axes:** econ (−interventionist … +laissez-faire), race (−civil rights … +states' rights), foreign (−internationalist … +isolationist), culture (−dry/rural … +wet/urban).

## Status / milestones
- M0 scaffold ✅
- M1 vote model + fictional world ✅
- M2 economy + opinion ✅ (calibration in progress)
- M3 bill lifecycle ✅
- M4 Court ✅
- M5 elections/factions/actors ✅ (first pass)
- M6 desk UI ✅ (first pass)
- **Alpha 2 ✅ (v0.2.0):** Cabinet & departments with directives, foreign affairs (globe), weekly morning report, statistics screen, title screen + inauguration briefing, save slots + monthly autosave, redesigned desk. `SAVE_VERSION = 2` (alpha 1 saves are rejected).
- **Story layer, first pass ✅:** inkjs runtime, 4 draft scenes (inauguration, first Cabinet, Harriet's terms, the coal country), seat charts. `SAVE_VERSION = 3` (v2 saves migrate: the opening scenes are marked as seen).
- Next: co-write more scenes (Harriet's arc through 1936, fireside chats, Cabinet characters; the cabinet in `data/world/cabinet.json` is still a placeholder), art pass.

## Known tuning items
- Approval reads high (~70–75%) in the vigorous run; elections use a separate, calibrated vote link (`SAT_TO_VOTE`), so results are fine.
- Passive run: approval stays ~48% despite collapse (bloc baselines are partisan). Consider an "inaction" penalty.
- The 1930 census figures in `data/states.json` are approximations from memory; refine from NHGIS.

## UI dev aids
- `?autopilot=40` plays 40 weeks with the scripted player on load; `#legislation` (or any PanelId) opens a panel; `?screen=title|intro|desk` jumps to a screen; `&briefing=1` (with autopilot) advances one more week to show the morning report. With no params the game starts at the title screen.
- Keys: Space next week, C L D K G M T S R P U A B F, digits 1–0 = departments, Esc closes / opens the menu.
- **Editing on Windows:** never rewrite files with PowerShell 5.1 `Get-Content`/`Set-Content` (it garbles UTF-8 such as – → ·). Use the Edit tool or Node.
- Screenshots: `npx vite build && npx vite preview --port 4173`, then headless Edge `--screenshot`.

## Calibration targets (vigorous scenario ≈ history)
Unemployment ~25% → mid-teens by 1936; approval ~55–65%; 1934 midterm holds or gains seats (~310–330 D House); 1936 two-party Dem ≈ 58–63%. Passive scenario: deep depression, approval collapse, likely defeat in 1936.

## Conventions
- TypeScript strict, `noUncheckedIndexedAccess`. Scripts import with `.ts` extensions; `src` imports are extensionless.
- Round stored floats (`round()` in util.ts) so saves and hashes stay stable.
- New content goes in `data/*.json` (validated), not hard-coded, except event logic (TS until the Ink layer exists).
