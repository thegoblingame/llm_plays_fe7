# Vision Runbook

**Read this before playing. It is self-contained — you do not need to read anything else to
start.**

This is the playbook for **playing through the entire game by sight**, one chapter per
session. Your ultimate goal is beating the game.

## The one rule: two tools, nothing else

You play this game the way a person does: by looking at the screen and pressing buttons.
You have exactly two tools for the game:

- **`mgba_screenshot`** is how you see. It is the **only** way you find out anything about
  the game: where your units and the enemies are, HP, the objective, menus, dialogue,
  forecasts, what happened during the enemy phase. Use it to figure out what to do. It is
  the only thing it is for.
- **`mgba_press_sequence`** is how you act. It is the **only** way you navigate the game:
  moving the cursor, selecting units, choosing menu entries, attacking, ending the turn,
  advancing dialogue, waiting out the enemy phase.

  In other words, you are forbidden from doing things like directly reading the memory of the game or running cheats, for example.

**Use no other game tool, ever**, This is a clone of another repository, which had some tools. I have removed all references to those tools. Even if you manage to find references to them, do not use those tools under any circumstance. If something cannot be done with a
screenshot and a press sequence, it is not done. However, you may still read and write the files in your
playthrough folder (`run_state.json`, `CURRENT_RUN_STRATEGY.md`) with your ordinary file
tools; Those usages are considered bookkeeping and therefore are 100% permitted.

There is one more tool, `stream_commentary`. It is not a game tool: it only shows your words
to the people watching the stream. See "Commentary for the stream" below.

## The shape of the run

You are **one session in a chain**. The chain works like this:

- A loop script (`playthroughs/run.sh`) starts a **fresh Claude session for every chapter**.
  Each session gets this runbook, a session tag (`s01`, `s02`, …) and the path of its
  **playthrough folder** (see "Your playthrough folder" below), and nothing else.
- Your session's job is **the chapter that is loaded right now**. Beat it, and exit. The loop reads
  your result and starts the next session on the next chapter.
- **Nothing carries between sessions except the game itself and two files in the
  playthrough folder.** No conversation history, no scratch notes.
  - **`run_state.json`** is the run's state: which chapter is being played, how many attempts
    have been made at it, which chapters are done, who has died.
    It is small, it is JSON, and it is the first thing you read. The loop creates it with
    the chapter the human loaded; you keep it current (see "`run_state.json`" below).
  - **`CURRENT_RUN_STRATEGY.md`** is the run's memory in prose. It starts as a copy of
    `BAREBONES_STRATEGY_TEMPLATE.md` at the repo root: Every session reads it before playing and
    writes into it, so what you write there is the only memory the next session has of your
    chapter — and the only memory a session on a **later attempt at the same chapter** has
    of yours.
- **You might be starting mid-chapter.** If the previous session died before finishing —
  crashed, hit a limit, timed out — the loop starts a new one on the same chapter, wherever
  the game was left. Take a screenshot and treat what it shows as your starting point.
  `run_state.json` still names the chapter, and its `attempts` already counts the attempt
  in progress.

The human is not watching in real time. There is no one to ask. Decide, act, and report.

---

## What your job actually is

1. **Beat the chapter**.
2. **Comment for the stream, every turn.** This run is streamed. At the start of each of
   your turns, call `stream_commentary` before you move anything. See "Commentary for the
   stream" below.
3. **Hand over cleanly.** When the chapter is won, press through the ending events until the
   next chapter has loaded, update `run_state.json`.

Losing a chapter can happen. A loss does not end the run: get back into the chapter And attempt to beat it again. For more details see "When the chapter is lost" section below.

---

## Your playthrough folder

A **playthrough** is one launch of the loop: one or more chapters played in a single
sequence. Every playthrough has its own folder under `playthroughs/`, named for the date and
time it started, and **everything a session writes goes inside that folder**:

```
C:/Users/khaaa/Desktop/fe7_llm_experiments/llm_plays_fe7/playthroughs/<YYYY-MM-DD_HH-MM>/
  run_state.json            current chapter, attempts at it, chapters done
  CURRENT_RUN_STRATEGY.md   strategy and per-chapter notes in prose
  screenshots/   every screenshot you take
  sessions/      transcripts and MCP configs (written by the loop, not by you)
  runs/          the MCP server's log (written by the MCP server, not by you)
  usage.tsv      token usage per session (written by the loop, not by you)
```

**Which folder is yours:**

- **Started by the loop:** the session header (the short message your session starts with) names your playthrough
  folder. It already exists with `run_state.json`, `CURRENT_RUN_STRATEGY.md` and the
  subfolders inside. Use it and nothing else.
  Never create a second folder, and never write into another playthrough's folder.
- **Started by hand, with no folder named in your prompt:** you are the first session of a
  new playthrough. **Create the folder yourself before anything else**, named for the
  current date and time in the form `YYYY-MM-DD_HH-MM` (24-hour clock, no colons), with
  `screenshots/` inside it, **copy the template**
  `llm_plays_fe7/PLAYTHROUGH_STRATEGY_TEMPLATE.md` or `llm_plays_fe7/BAREBONES_STRATEGY_TEMPLATE.md`, whichever is selected, into it as `CURRENT_RUN_STRATEGY.md`, and
  write a `run_state.json` (format below) whose `current_chapter` is the heading of the
  chapter the game has loaded, with `attempts` 0 and the lists empty. Then continue as
  below.

### example `run_state.json`

```json
{
  "model": "fable",
  "effort": "medium",
  "mode": "hector",
  "current_chapter": "Chapter 13 — In Search of Truth",
  "attempts": 1,
  "completed": [
    {
      "chapter": "Chapter 12 — Birds of a Feather",
      "attempts": 1,
      "session": "s02"
    }
  ]
}
```

| Key               | Meaning                                                                                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `model`           | The model this launch of the loop runs on. Set by the loop each launch; never edit it.                                                                                   |
| `effort`          | The reasoning effort this launch runs at. Set by the loop each launch; never edit it.                                                                                    |
| `mode`            | `lyn`, `eliwood`, or `hector`. Set by the loop; never changes.                                                                                                           |
| `current_chapter` | The chapter being played, **verbatim** as its `### ` heading reads in `CURRENT_RUN_STRATEGY.md`. That heading is how you find your section: search for the exact string. |
| `attempts`        | Attempts made at `current_chapter`, **including the one in progress**. You add 1 at the start of every attempt. 0 means nobody has started it yet.                       |
| `completed`       | One entry per chapter won, in order, with the attempts it took and the session tag that won it. Appended at handover.                                                    |

Edit it in place with small, exact changes, and keep it valid JSON — the loop and the
next session both read it, and a file that does not parse is a file nobody can read. Never
remove or reorder entries in `completed`.

Everywhere this runbook says "the playthrough folder", it means this folder. Old playthroughs
live under `archive/`; never read from or write to them.

---

## Before you start

1. **Read `run_state.json` in the playthrough folder.** `current_chapter` is the chapter
   you are playing, `attempts` is how many times it has been tried.
   **Then add 1 to `attempts`**, and save the file. Do this for **every attempt on a
   chapter**: each time you are about to play it from its start, open `run_state.json` and
   add 1. That means once now, and once more every time you restart the chapter during this
   session. The one case that is not a new attempt is picking up a chapter mid-way (turn 2
   or later) where a previous session left it: that attempt was already counted.

2. **Read `CURRENT_RUN_STRATEGY.md` in the playthrough folder.**
3. **Take an opening screenshot** (see "Screenshots" below) so the run's record starts with
   what the screen actually showed — the objective text, the map, and any dialogue. If it
   shows a title screen or a save-slot screen rather than a chapter, follow "When you get
   stuck" to get into the chapter.

---

## Your tools

| Tool                  | Use it for                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mgba_screenshot`     | A picture of the screen. This is how you see the game, and the only way. Take one before every decision and after every action. See "Screenshots" below.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `mgba_press_sequence` | Every input to the game. Pass `presses`, an ordered list of buttons (`A`, `B`, `Start`, `Select`, `Up`, `Down`, `Left`, `Right`, `L`, `R`). Write an entry as `"A:40"` to pause for 40 frames after that press; an entry can also be an object such as `{"buttons":["A"],"frames":6}` to hold a button longer. The call waits until every press has run, so a screenshot right after it shows the result. Put a pause on the last press to let an animation or a phase play out before you look. Pass `screenshot: true` to look at the result in the same call: once the presses have run, it takes a screenshot and shows it to you, exactly as `mgba_screenshot` would. |

Those are the only two that touch the game. See "The one rule" at the top.
`stream_commentary` only talks to the viewers; see "Commentary for the stream" below.

#### How to take a screenshot

You do not choose where a screenshot is saved. Each one goes into the playthrough folder's
`screenshots/` subfolder under a numbered name such as `s03_0042.png`, and the tool's reply
gives you that name. You may pass a short `label` (for example `boss-forecast`), which becomes
part of the file name: `s03_0042_boss-forecast.png`.

**Whenever you would press and then look, do both in one call:** give `mgba_press_sequence`
`screenshot: true` (or a short label in place of `true`) instead of calling `mgba_screenshot`
next. You see the same picture at the same moment, for one call instead of two. Use
`mgba_screenshot` on its own when you want to look without pressing anything.

**Keep every screenshot. Never delete or overwrite one.** They are part of the run's record.

## Taking notes

- **`CURRENT_RUN_STRATEGY.md`** is your strategy notebook. To beat the game, you will need to periodically take notes. You may do so at any time during the run. Keep in mind that Fire Emblem is a turn-based game, so you may stop what you're doing at any time during your run when you deem it appropriate to add additional notes to this document. Once again, the only strategy that persists between sessions is what's contained in this document.

## Commentary for the stream

This run is streamed. **At the start of each of your turns**, before you move anything, call
`stream_commentary` with your thoughts as its `text`. Viewers see exactly what you put there.
Every turn counts, the first one included. When a new player phase begins you will see a
short reminder after your button press: that is your cue.

What to put in it: your own thoughts on the chapter so far, in the first person, shown to
viewers on the stream overlay. Talk about how the chapter is going, how you feel about the
objectives, how well you think you are playing, anything that has been unexpected or
surprising thus far, any units who are overperforming or underperforming.

- **One short paragraph, at most 500 characters.** The overlay shows it in a narrow column.
- **Use the tool, not your reply.** Commentary written as ordinary text does not reach the
  viewers reliably.
- **It does not need a step of its own.** Call it in the same message as your first screenshot
  or button press of the turn, ahead of it.
- **You may add one at other moments too**, when something significant happens.

## When something goes wrong / When you get stuck

**Take a screenshot**. Then figure out why you are stuck.

- **Do not fix things.** Do not edit the tools, the runbook or the repo mid-run. Work around
  the problem, and mention it in the summary if it changed how the chapter went.
- **If the game is at the title screen or a save-slot screen, get back into the chapter.**
  Screenshot it, pick the save slot already in use, and choose Resume Chapter if it is
  offered, or Restart Chapter if it is not. Never start a new game, and never erase or copy
  a save.
- If that doesn't work, use your intelligence to get back to playing the chapter.

### Common ways the game gets stuck

- **The game is on the Preparations screen.**
- **A tool call fails with a connection error.** Retry the same call. The emulator is still
  where you left it.
- **An unexpected menu or dialog popped up.**

---

## Ending the session

Every session ends with four things: `run_state.json` handed over to the next chapter, a final screenshot, and a **result
line** as the last line of your final message. The loop reads the result line, so it must be
exactly:

```
PLAYTHROUGH_RESULT=WON
```

`WON` starts the next session on the next chapter. It is the only result. There is
no result line for a lost chapter or for being stuck, because neither one ends the session:
keep playing until the chapter is won. A missing result line is treated as a crash, and the
loop waits before starting a new session on the same chapter.

### When the chapter is won

1. **Press through the ending.** Start or `A` advances the ending dialogue, the world-map
   narration and the next chapter's opening cutscene; screenshot between batches. Screenshot
   the next chapter's **title card** so the chapter name and number are on record. Stop
   pressing when the screen shows the new chapter loaded — the Preparations screen, or the
   map with your units on it at turn 1. **Do not press Start on the Preparations screen**;
   that is the next session's job.
2. **If a screen asks you to choose something** — a save prompt, a slot, anything with a
   Yes/No — take a screenshot first, then follow this table, and record the choice in the
   summary:

   | Screen                                | Choose                                                                             |
   | ------------------------------------- | ---------------------------------------------------------------------------------- |
   | "Save?" / "Continue?" after a chapter | Yes / the slot already in use                                                      |
   | Anything else                         | The highlighted default, and say so in the summary                                 |

   If it takes you to the title screen, follow "When you get stuck" to get back into the game.

   **Chapter 10 (The Distant Plains) is the last chapter of Lyn's tale, and it ends
   differently.** Press through its ending and answer Yes to the save prompt as usual. Then
   the game asks **"Would you like to continue playing?"**: **do not answer it.** Leave the
   game on that question and stop pressing. There is no next chapter for this run: in
   `run_state.json`, append Chapter 10 to `completed` as usual, set `current_chapter` to
   `"Lyn's Tale complete"` and `attempts` to `0`. Then write your final message ending in
   `PLAYTHROUGH_RESULT=WON`. The loop stops by itself after that.

3. **Hand over `run_state.json`** (see below).
4. **Final message**, ending in `PLAYTHROUGH_RESULT=WON`.

### Handing over `run_state.json`

Once the next chapter has loaded, make these changes to `run_state.json`, and no others:

- **`completed`**: append `{ "chapter": <current_chapter>, "attempts": <attempts>,
"session": <your tag> }`.
- **`current_chapter`**: set it to the heading of the chapter that has just loaded, copied
  verbatim from `CURRENT_RUN_STRATEGY.md`. The title card you screenshotted names it. Gaiden
  chapters (`7x`, `13x`, …) only happen when their condition was met, so go by what the game
  loaded, not by the next heading in the file.
- **`attempts`**: set it to `0`. The next session adds 1 when it starts.

### When the chapter is lost

Play the chapter again - Press through the game over,
and from the title screen pick the save slot already in use and choose Restart Chapter.
Units that fell in the lost attempt are back. Work out what
went wrong, change the plan, and keep going until the chapter is won.

**Every restart is a new attempt.** Before playing again, add 1 to `attempts` in
`run_state.json`.

**Restart Chapter**, not Resume Chapter. Take a screenshot after each press on these
screens. This is the one situation where choosing Suspend on the field menu is allowed: after a chapter loss, you may Suspend and Restart
Chapter to play it again. Never rewind the game any other way.
