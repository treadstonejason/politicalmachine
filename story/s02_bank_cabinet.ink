// Scene: the first Cabinet meeting, inauguration night. DRAFT for co-writing.
// Plays right after the oath if no bank holiday has been proclaimed yet.

The Cabinet Room still smells of the last administration's cigars. Somebody has found only nine chairs for ten secretaries, and Dunleavy, the Postmaster General, is perched on the window seat with a notebook on his knee. # location: The Cabinet Room # time: March 4, 1933 · 11:15 at night

Fordyce, at Treasury, has the figures. He reads them in a flat voice, the way a doctor reads a chart he would rather not have.

FORDYCE: Gold is leaving the Federal Reserve Bank of New York at a rate of a hundred million dollars a day. By Monday the Reserve banks themselves may be unable to pay. We are, in plain terms, out of time.

VANDERVORT: Then close them. All of them. Tonight.

FORDYCE: On whose authority?

The Attorney General clears his throat. Shackleford has been waiting all evening for this.

SHACKLEFORD: The Trading with the Enemy Act of 1917, Mr. President. It lets the President regulate transactions in gold and currency in time of war. It has never been repealed. I am prepared to argue that it was never limited to war.

FORDYCE: You are prepared to argue it. I am the one who has to sign the circulars.

Everyone looks at the head of the table.

* [Proclaim a national bank holiday tonight, and call Congress for an emergency banking bill.]
    ~ directive("bank_holiday")
    ~ send_bill("Emergency Banking Bill", "bank_holiday")
    ~ loyalty("interior", 0.05)
    ~ loyalty("justice", 0.05)
    ELI: When the barn's on fire you don't send for the deed. Proclaim it, Morton. Every bank, every state, until the examiners say which ones are sound. And have a bill on the Hill by Thursday so nobody can say we did it alone.
    FORDYCE: The country will wake up on Monday without a bank to its name.
    ELI: The country woke up this morning without one, Garrett. Now it'll be because we said so, and that's the difference between a panic and a plan.
* [Proclaim the holiday, but leave Congress out of it for now.]
    ~ directive("bank_holiday")
    ~ loyalty("justice", 0.08)
    ~ loyalty("treasury", -0.04)
    ~ capital(2)
    ELI: Proclaim it. We'll tell Congress what we've done when they get here, and they can thank us or impeach us.
    Shackleford smiles. Fordyce writes something in his notebook and underlines it twice.
* [Wait. Let the governors keep their own banks shut, and see what Monday brings.]
    ~ loyalty("interior", -0.08)
    ~ loyalty("treasury", 0.05)
    ~ eli_doubt += 2
    ELI: Nine-tenths of the banks are already shut by the states. I won't stretch a wartime law on my first night in office if the governors can hold the line till Monday.
    VANDERVORT: And if they can't?
    ELI: Then on Monday you can tell me you told me so, Hollis. You'll enjoy that.
    Vandervort does not look as though he will enjoy it.
-

The meeting breaks up a little after one. Dunleavy is the last to leave. He pauses in the doorway with his hat in his hands.

DUNLEAVY: There are about forty thousand Democrats in this country who haven't had a federal job in twelve years, Mr. President. Each one of them has a wife who has been very patient. I only mention it.

ELI: I know you do, Frank. I'll want them working on Monday.

-> END
