// ============================================================
// Shared header, appended to every scene when it is compiled.
// Variables here are carried from scene to scene (saved in GameState.story.vars).
// Functions marked EXTERNAL are provided by the game (src/story/runtime.ts).
// ============================================================

// ---- story variables shared by all scenes ----
VAR address_tone = ""      // "steady" | "war" | "bankers": the keynote of the inaugural address
VAR harriet_role = ""      // "eyes" | "hostess" | "office": what Harriet agreed to be
VAR marriage = 6           // 0 (estranged) .. 10 (close)
VAR harriet_voice = 2      // 0 (silent) .. 10 (a national figure in her own right)
VAR eli_doubt = 2          // 0 (serene) .. 10 (shaken)

// ---- reading the simulation ----
EXTERNAL approval()        // the President's approval, 0..100
EXTERNAL jobless()         // unemployment, percent
EXTERNAL week()            // weeks since the inauguration
EXTERNAL capital_now()     // political capital, 0..100
EXTERNAL law(provision)    // true if a provision is in force (see data/provisions.json)
EXTERNAL flagv(name)       // the value of a game flag, 0 if unset
EXTERNAL tension()         // world tension, 0..100
EXTERNAL sec(dept)         // the name of the serving secretary of a department, or "the acting secretary"
EXTERNAL sec_loyalty(dept) // that secretary's loyalty, 0..100

// ---- changing the simulation ----
EXTERNAL capital(n)               // add (or subtract) political capital
EXTERNAL shock(bloc, amount)      // nudge a voting bloc's mood: farmers, southern_whites, black_americans, workers, catholic_ethnics, jewish, middle_class, business
EXTERNAL faction(name, amount)    // nudge every member of Congress from a pre-1933 faction: bourbon, agrarian, machine, regular_d, progressive_r, old_guard, radical
EXTERNAL loyalty(dept, amount)    // nudge a cabinet secretary's loyalty (0..1 scale, so 0.1 is a lot)
EXTERNAL lean(axis, amount)       // move the President's own views: econ, race, foreign, culture (negative econ = more interventionist)
EXTERNAL setflag(name, amount)    // add to a game flag
EXTERNAL movement(id, amount)     // nudge a movement's stance toward the President (see data/world/movements.json ids)
EXTERNAL relation(nation, amount) // nudge relations with a foreign nation (see data/nations.json ids)
EXTERNAL escalate(amount)         // raise or lower national tension (0..1 scale)
EXTERNAL directive(id)            // issue a department directive (data/directives.json); returns true if it went through
EXTERNAL send_bill(title, provisions) // send Congress a bill; provisions is a comma-separated list of provision ids
EXTERNAL news(text, headline)     // print a story in the papers (headline may be "")
