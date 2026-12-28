# Stream overlay

Two strips down the edges of the Twitch stream, with the mGBA capture in the gap between
them. The left strip carries a feed of the agent's stated reasons for what it is doing, with a
milk carton (`public/milk.png`) in the bottom corner listing the units the agent failed to
recruit; the right strip carries the roster with levels and HP. A gravestone (`public/rip.png`)
sits bottom-middle over the game capture and lists the units that have died.

**The page only reads files.** `server.mjs` tails files and never touches the emulator, the MCP
server, the agent or the game. It cannot break a run; if it crashes, OBS shows a transparent
layer and the stream carries on.

**One helper reads the game.** `observer.mjs` connects to the mGBA bridge and reads memory once a
second: the chapter index, the mode, the phase and turn, and the player array, decoded by the same
code as `fe7_state`. It writes the roster, the dead, the unrecruited and the chapter to
`overlay/.observer/<playthrough folder>.json`, and the server prefers that file over everything
else. It only reads memory (no presses, no writes, no save states), and the bridge takes several
clients, so it runs beside the agent without disturbing it. It is what makes the overlay work in a
vision run, where the agent makes no `fe7_*` calls, and it takes the dead and unrecruited lists
away from the agent in tool runs too. The file is kept out of the playthrough folder on purpose:
the agent reads that folder, and in a vision run it must not find a list of who it should have
recruited.

In **Lyn mode** (mode byte 1) the observer writes the roster and the chapter only. Lyn's-tale
deaths do not carry into Eliwood or Hector mode and there is no recruit table for it, so the
stone and the carton stay empty there, and nothing from Lyn's tale goes into the death order or
the chapters the main story is judged by.

```
node overlay/server.mjs
```

The server starts the observer itself, relays its output with an `[observer]` prefix and
restarts it 5 s after it dies; the observer follows the server out when the server stops,
however it is stopped. `OVERLAY_OBSERVER=0` leaves it out, and a replay (`OVERLAY_RUNS_DIR`)
never starts it. Only one observer runs at a time (it holds 127.0.0.1:8779 as a lock, `OBSERVER_LOCK_PORT`): one started by
hand (`node overlay/observer.mjs`) makes the server's copy stand down, and the server checks
again every 30 s, so one always takes over when the other stops. With mGBA closed it just
retries; the page carries on either way.

Then point an OBS **Browser Source** at `http://localhost:8777`. Set `OVERLAY_PORT` to move
it. The same URL opens in a normal browser, which is the easy way to tune the CSS.

---

## Where each thing on screen comes from

| Panel | Source |
|---|---|
| Dead units (on the gravestone) | **With the observer:** every player unit whose state flag bit 2 (`0x04`) is set. The game keeps the dead in the array with that bit on and refills their HP between chapters, so `HP 0` alone would miss everyone who fell in an earlier chapter. Ordered as they fell (first seen first; on a new playthrough, seeded from `run_state.json`'s order). Read from the array, not tallied, so a lost attempt undoes itself: Restart Chapter reloads the array and the fallen are alive again. A change only lands once two reads in a row agree, so a read in the middle of a load cannot flash anyone onto the stone. |
| Unrecruited units (on the milk carton) | **With the observer:** `overlay/recruits.json` (`OBSERVER_RECRUITS` for another file), hand-written: per mode (`eliwood`, `hector`), one entry per chapter with its in-game `chapter` title and the `recruits` who can be missed for good there; optional `version` (`linus`/`lloyd`, `kenneth`/`jerme`) for a recruit on one map only (none means both), `only_one_of` for a pair where getting one rules out the other (missing both counts once, as the first named), and `late_joins` naming the chapter(s) by which a recruit actually turns up (`"Night of Farewells or Cog of Destiny"` waits for the later). Titles must match a chapter and names must be in `names.json`; anything that does not is reported on the observer's console and left out. Once the game has moved past a chapter, each of its recruits with no unit of that character ID anywhere in the player array goes on the carton. Recomputed every poll, so a late join takes them off again. Only chapters the observer saw played, or that `run_state.json`'s `completed` names, are judged, so a gaiden or map version that never happened costs nothing; a `completed` heading that could be either map version (24, 27) is not used. The file sits in `overlay/`, outside the vision agent's working folder. |
| Either list, without the observer | The `dead` and `unrecruited` lists of `run_state.json` at the top of the playthrough folder (`roster.json` for playthroughs from before 2026-09-30), names as strings. Agents no longer write them (the runbooks dropped that step once the observer existed), so this only matters for old playthroughs. Re-read every two seconds, so a hand edit shows up at once. Names resolve to portraits through `names.json`, falling back to `<name>.png`. Portraits only, no names. Two columns on the carton, two rows on the stone, both filled left to right in the order written, shrinking to fit like the roster does. |
| Milk carton, gravestone | `public/milk.png` and `public/rip.png`, drawn as backgrounds. Sized by `--milk-width` and `--rip-width` in `overlay.css`; the `--milk-grid-*` and `--rip-grid-*` variables say where on each image the tiles sit. |
| Status header (top of the right strip): `Chapter 28, Attempt 2` over `Hector Hard Mode` (`Prologue`, `Chapter 7x`, `Final Chapter`) | **Chapter**: the observer's reading of the game's chapter index while it is live, else the newest filename in `states/` of the playthrough folder; `chapter-override.txt` beats both. Main-story numbers follow the strategy templates (Hector-mode numbering). **Mode**: the observer (mode byte `0x0202BC13`), else `run_state.json`'s `mode`. **Difficulty**: the observer only (bit `0x40` of `0x0202BC0C`; RAM.md "Difficulty"), blank without it. **Attempt**: `run_state.json`'s `attempts`, shown only while its `current_chapter` names the chapter on screen, so the gap between the game loading the next chapter and the agent's handover does not show the old chapter's count; 0 is not shown. Any part that is unknown is left out, and the header hides when it has nothing. Two small lines in a panel of their own; the roster measures what is left of the column, so it shrinks its rows if it ever has to. |
| Roster: name, level, HP | **With the observer live** (file written in the last 10 s): its reading of the player array, deployed and alive, once a second; the log is then ignored for the roster. If it stops, the roster falls back to the logs. **Otherwise:** the `PLAYERS:` block of `fe7_state`, plus three narrower sources that keep the bars moving between full reads: the `wounded:` line and the `HP: player #N ... 15->10` deltas in `fe7_wait`, and `Self: HP 20/20` in an `fe7_act` result. |
| Reason feed | The `reason` parameter of `fe7_act`, `fe7_end_turn` and `fe7_prep_select_units` (set/start), which all require it and refuse to press anything without it. Last 10, newest at the bottom. **In a vision run** (no run log in the playthrough), the agent's own text between tool calls instead, tailed from the newest `sessions/sNN.jsonl` (each text block one line, cut at 280 characters; the final `PLAYTHROUGH_RESULT` message is skipped). Starting mid-session reads the last 8 MB of the transcript, since screenshots make up most of it. `OVERLAY_FEED=transcript` or `=log` forces one source. |
| Commentary bubbles (in the reason feed) | The `commentary` parameter of `fe7_end_turn` — the agent's thoughts on the chapter. How often it is required and how long it may be are set in `mcp-mgba/src/fe7.ts` (`COMMENTARY_EVERY`, `COMMENTARY_MAX`); the tool is the source of truth, so no number is repeated here. The MCP server writes each accepted one as its own `{"kind":"commentary","turn":N,"text":…}` record right after the call's record; the overlay reads only those, never the params, so a refused call never reaches the stream. Drawn as a gold speech bubble tagged with the turn, sharing the feed's 10-line window. **In a vision run**, the `text` of each `stream_commentary` call becomes the same bubble. `BAREBONES_VISION_RUNBOOK.md` asks for one at the start of every player turn, and `playthroughs/turn_nudge.mjs` reminds the agent when a new player phase begins; the tool itself does nothing (`mcp-mgba/src/commentary.ts`), and the server reads the call from the session transcript. A tool rather than plain text because Fable 5.x and Opus 5.5+ return text written between tool calls as a summary inside a `thinking` block. In a session without the tool those summaries are drawn as commentary; in one with it they are ordinary feed lines. The older form, a message starting `COMMENTARY:` (at the start of a line, upper case), still works. Bubbles are cut at 500 characters, with the turn taken from the observer; text before the marker in the same message stays an ordinary feed line, and lines read back from before the server started carry no turn. |

Everything is read from the newest `runs/playthrough-*.jsonl` in that playthrough folder, which the MCP server appends
to per call with `appendFile` — so each line hits disk the moment a tool returns. The server
re-scans every two seconds for a newer log, which is how it follows the chain onto the next
chapter when `run.sh` starts a new session.

Starting the overlay mid-chapter is fine: it replays the current log from the top, so the
panels come up populated rather than blank.

---

## Speech

Each new commentary bubble is read aloud by a free voice running on this PC. `speech.mjs` keeps
`tts/speak.py` running, which writes a WAV into `overlay/.speech/`; the page is told about it and
plays it. The bubble shows at once and the voice follows a few seconds later. Only commentary is
read, not the other feed lines, and nothing from before the server started.

- **Install:** `bash overlay/tts/setup.sh` (about 700 MB, git-ignored). Without it the overlay
  works as before, silently. `OVERLAY_TTS=0` turns speech off.
- **Change the voice:** edit `tts/voice.txt`. It is re-read for every line, so no restart.
  `kokoro:am_michael`, `kokoro:af_heart`, `kokoro:bm_george`, … or `piper:en_US-ryan-high`; other
  Piper voices go in `tts/models/`. To try one:
  `overlay/tts/.venv/Scripts/python overlay/tts/speak.py "Some text" out.wav kokoro:af_heart`
- **Fix a mispronounced name:** respell it in `tts/say_as.json`. Shorthand such as `Lv6`, `28/28`
  and `Ch.17` is expanded in `tts/speak.py`.
- **OBS:** tick "Control audio via OBS" on the Browser Source to get a volume slider in the mixer.
- **In a normal browser** the page is silent, so a preview tab does not double the stream's
  audio. Open `http://localhost:8777/?speak` and click the page once to hear it. `?mute` silences
  a copy inside OBS.

---

## Portraits

Drop PNGs into `public/portraits/`, named to match `names.json` (`lyn.png`, `kent.png`, …).
A file that is not there falls back to a placeholder tile, so you can add them one at a time.

Each one is drawn into a `--portrait-size` box with `object-fit: contain`: aspect ratio is
kept, nothing is cropped, and the files do **not** have to share dimensions. They did once
render at native size, which broke as soon as a portrait turned out to be 122x103 instead of
54x54 — that one row grew and pushed its HP bar off the edge of the strip. A transparent
background is still worth having; `lyn.png` is currently RGB with no alpha, which is fine
against a dark panel but will show its corners if the panel ever lightens.

### Names are keyed by character ID

Each PLAYERS line of `fe7_state` carries `chNN`, the unit's **character ID** — the index of its
entry in the ROM character table, `(charPtr - 0x08BDCE18) / 0x34`. It is the one identifier
that survives everything: promotion changes `clsNN` (Wallace went `cls14` → `cls16` in
Ch.10), and a death compacts the array so `rNN` shifts (`r02` was Sain in Ch.3 and Kent from
Ch.9 on). `names.json`'s `byChar` block maps every playable character's ID to a name and
portrait file, filled from the public FE7 character table and spot-checked against the ROM.

Two things worth knowing:

- **Some characters have two IDs**, one for Lyn's tale and one for the main game: Lyn is
  `03` and `2D`, Kent `17` and `2F`, Sain `18` and `30`, Wil `0D` and `2E`, Florina `1D` and
  `31`, Rath `1C` and `32`, and Nils gets a third (`29`) for the final chapter. All are listed.
- **Logs written before 2026-09-27 have no `chNN`.** For those the server falls back to the
  old `byClass` block, which is unique per character in Lyn's tale only, with `bySlot` as a
  per-slot override. Both blocks stay in `names.json` for that reason; nothing new needs adding
  to them.

A unit whose ID is missing from `byChar` shows up as `chNN` with a placeholder tile, which is
the cue to add it.

---

## Building and tuning it without a live run

Recorded chapters live in each playthrough folder's `runs/` (older ones in `archive/old_logs/`), which is better test data than anything faked.
`replay.mjs` feeds one through the same code path at whatever speed you like:

```
# terminal 1
OVERLAY_RUNS_DIR=overlay/.replay node overlay/server.mjs
# terminal 2
node overlay/replay.mjs                              # newest log, 20x
node overlay/replay.mjs playthroughs/<dir>/runs/....-s13.jsonl 50   # a specific log, faster
```

It writes into `overlay/.replay/` rather than a playthrough's `runs/`, so a rehearsal never leaves a fake run
log behind for the backlog triage to trip over.

---

## OBS

Canvas 1920×1080, two sources:

| Layer | Source | Notes |
|---|---|---|
| Top | Browser Source → `http://localhost:8777` | Width 1920, height 1080, positioned at 0,0 |
| Bottom | Window Capture → mGBA | Crop filter to trim the title bar and menu, then placed in the gap between the two strips |

Making the browser source the full canvas means page coordinates are stream coordinates: all
layout lives in the CSS and you never have to drag anything in OBS again.

**The capture has to sit exactly in the gap between the strips**, or it covers a panel. The
gap is `1920 - 2 * --col-width` wide. At the current 250px a side that is 1420x1080.

A GBA screen is 3:2, so filling 1080px of height wants 1620px of width, which does not fit in
1420. Worth knowing: **at `--col-width: 240px` the gap is exactly 1440x1080**, and a 1440x960
capture is a pixel-clean 6x GBA window — centre it vertically at y=60. Ten pixels narrower per
strip buys integer scaling, which is the difference between crisp sprites and shimmering ones.

Two settings worth knowing:

- **Uncheck "Shutdown source when not visible"**, or the overlay reconnects from scratch on
  every scene switch.
- **Check "Refresh browser when scene becomes active"** while you are editing the CSS.
  Chromium caches hard and you will otherwise swear your changes are not applying.

---

## Other knobs

- `chapter-override.txt` — create it next to `server.mjs` containing e.g.
  `10: The Distant Plains` and it wins over the filename-derived title. This is how you fix a
  slug that lost an apostrophe (`in-occupations-shadow` → `In Occupation's Shadow`), or set
  the chapter by hand if a session died before saving a state.
- `FEED_MAX` in `server.mjs` — how many reason lines stay on screen (10).
- `--col-width`, `--pad` and `--gap` at the top of `overlay.css` — the strip's width, its
  outer padding and the space between the three panels (50px).
- The roster is one column, sized by its contents, so it grows and shrinks with the number of
  units on the map. The feed sits just above the milk carton and grows upward.
- `--milk-width` and `--rip-width` — the two decorations, each keeping its own aspect ratio.
  The carton is the bottom item of the left strip, so the feed moves up with it.
- `--milk-grid-*` and `--rip-grid-*` — where the dead / unrecruited tiles sit on each image,
  as fractions of the image, so they follow the width knobs. Retune if the PNGs change.

### The roster scales itself to fit

The roster owns a whole column, so `fitRoster()` in `overlay.js` measures that column once per
render and shrinks the rows by exactly as much as it takes to fit the army — portrait and type
together, through `--portrait-size` and `--row-scale`.

Nothing shrinks while everything already fits. With 80px portraits that means no change up to
about eleven units; at eighteen it settles on 42px portraits at 0.6 scale, tested against a
synthetic roster. Two floors stop it going too far: `MIN_PORTRAIT` (24px) and `MIN_SCALE`
(0.6), below which the names stop being readable through Twitch's transcode. An army large
enough to hit those floors clips at the bottom rather than overflowing.

Because it measures rather than counts, the threshold moves on its own when you change
`--portrait-size` or the column width. Nothing to re-tune.
- `?preview` paints a dark backdrop with the game area marked, so the layout is visible in a
  normal browser — without it the page is light text on white. `/state` returns the current
  snapshot as JSON, and `?once` renders it without holding a stream open.
