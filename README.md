# LLM plays Fire Emblem 7

Getting a language model to play **Fire Emblem: The Blazing Blade** (US release, `AGB-AE7E`)
in the mGBA emulator — reading the game state out of RAM, deciding what to do, and driving
the controller.

**If you are a fresh session, read this file, then `BACKLOG.md`, then `RAM.md`.**
**If you are about to play the game, read `VICTORY_RUNBOOK.md` for one chapter, or `PLAYTHROUGH_RUNBOOK.md` for the whole-game run.**

---

## The two repos

The project lives in two directories, and this trips people up. They are separate for one
reason: `mcp-mgba` is a **fork of someone else's public project**, so it stays its own repo
and can still take upstream changes.

| Repo | What it is |
|---|---|
| `~/Desktop/repos/llm_plays_fe7` (**here**) | Knowledge and history. The RAM map, the backlog, working logs, run logs. No code that runs the game. |
| `~/Desktop/repos/mcp-mgba` | The machinery. A forked MCP server that talks to mGBA over a TCP bridge, plus `src/fe7.ts` — the Fire Emblem tool layer we wrote. |

Roughly: **this repo is what we know, that repo is what we can do.**

One more piece lives outside both — the `memory-investigator` subagent definition, at
`~/.claude/agents/memory-investigator.md`. It is user-level so it works from either repo.

---

## Files here

| File | What it is for |
|---|---|
| `SETUP.md` | Bare clone → a session that can play. Prerequisites, the build, MCP registration, loading the bridge. Only needed on a new machine. |
| `BACKLOG.md` | **Start here after this file.** The ranked list of what we cannot do yet, split into memory work and tool work. |
| `RAM.md` | The canonical memory map — addresses, struct layouts, formulas, and the method notes. ~1600 lines. Every claim is tagged Confirmed / Inferred / Unverified. |
| `attempts/` | Working logs, one per investigation. Historical; the conclusions have been folded into `RAM.md`. |
| `VICTORY_RUNBOOK.md` / `SCOUTING_RUNBOOK.md` | The playbooks for one chapter — beat it, or scout it for tool gaps. Read one before starting a run. |
| `PLAYTHROUGH_RUNBOOK.md` | The playbook for the whole-game run: one fresh session per chapter, driven by `playthroughs/run.sh`. |
| `PLAYTHROUGH_STRATEGY_TEMPLATE.md` | Human-written strategy for the whole-game run, with a section per chapter (recruits pre-filled, space for agent notes). `run.sh` copies it into each new playthrough folder as `CURRENT_RUN_STRATEGY.md`, the only memory that carries between sessions. Edit the template, not a run's copy. |
| `playthroughs/` | The loop script, and one dated folder per playthrough (`<YYYY-MM-DD_HH-MM>/`) holding its `CURRENT_RUN_STRATEGY.md`, `states/`, `screenshots/`, `sessions/`, `runs/` tool logs and `usage.tsv`. States are not committed. |
| `archive/` | Logs, screenshots, sessions and states from playthroughs before the per-folder layout. Historical. |
| `runs/` | JSONL logs from single-chapter runs — see the feedback loop below. Whole-game playthroughs log into their own folder's `runs/`. |
| `misc/` | Grant's scratch space. **Do not read it**; it is deliberately excluded (see `CLAUDE.md`). |

---

## How to actually run anything

Three things have to be true, and the second is the one people forget. If none of them are
true yet — a fresh machine, a fresh clone — start from `SETUP.md` instead.

1. **mGBA is running the ROM**, with `mcp-mgba/lua/bridge.lua` loaded via Tools > Scripting.
   The bridge listens on `127.0.0.1:8765`.
2. **The MCP config points at the fork** — `~/Desktop/repos/mcp-mgba/dist/index.js`, not a
   globally installed `mcp-mgba` (there isn't one; a bare `command: "mcp-mgba"` silently
   resolves to nothing and the session ends up with zero `mgba_*` tools).
3. **The build is current.** After editing `src/fe7.ts`, run `npm run build` **and restart
   Claude Code** — the MCP server is a subprocess spawned at session start, so a running
   session keeps using the old build and your changes appear to do nothing.

Editing `bridge.lua` additionally needs mGBA restarted (the old script holds port 8765, so a
second copy fails to bind). Prefer not to touch it — all orchestration lives in TypeScript
on purpose; see below.

---

## Running a vision playthrough

From this repo in Bash, with the starting chapter loaded in mGBA:

```bash
playthroughs/run.sh --agent codex --runbook VISION_RUNBOOK.md 13 gpt-6.3-astra high
```

The last two arguments select the model and reasoning effort. Omitting `--agent` selects
Claude Code. Use `PLAYTHROUGH_DIR=playthroughs/<folder>` and pass `-` in place of the
chapter to continue an existing playthrough. Codex uses its CLI login and session-local
MCP settings. The quota check and automatic turn commentary reminder are Claude-only.

Add `--end-guard` to a Lyn-mode run to stop the agent at the end of Chapter 10: once it chooses
Seize, its button presses are cut off and the loop halts, so the "which tale next" and
difficulty screens are left for you. Your own keyboard in mGBA keeps working.

For another coding harness, pass `--agent ./path/to/executable-wrapper`. The wrapper receives
the model and effort as arguments and the runbook prompt on stdin. It configures the supplied
`FE7_MCP_CONFIG`, applies `FE7_ALLOWED_MCP_TOOLS` (space-separated, empty for all tools),
and writes the final assistant message to `FE7_FINAL_MESSAGE`. The last line of that message
controls the loop. See the header in `playthroughs/run.sh` for the transcript format.

## The tools

Defined in `mcp-mgba/src/fe7.ts`. They take tile coordinates and slot numbers, and every one
of them confirms its effect by reading memory rather than assuming a button press landed.

| Tool | Does |
|---|---|
| `fe7_state` | The whole battlefield in one call — turn, phase, cursor, every unit with position, HP, stats, items. |
| `fe7_reachable` | A unit's legal destinations, drawn as a cost map with occupancy marked. |
| `fe7_act` | One unit's entire turn: select, walk, and commit one of eleven actions — `wait` / `attack` / `staff` / `item` / `seize` are confirmed by effect; `visit` / `door` / `chest` / `ride` / `dismount` / `status` press A and report the before/after delta. Doubles as a menu probe. |
| `fe7_terrain` | The whole board's terrain in one call, with a `find` pattern to locate gates, villages and forts. |
| `fe7_threat` | The enemy danger map: how many enemies can attack each tile next phase, and which ones threaten each of your units. Pure read; `verify: slot` cross-checks one enemy against the game's grid. |
| `fe7_forecast` | Both sides' damage, blows, hit and crit for an attack you have **not** committed to. Unwinds cleanly. `weapon_slot` picks the weapon, and the game re-equips it even so. |
| `fe7_unstick` | Why the game appears frozen and what to press. Returns a screenshot. Call it first when confused. |
| `fe7_note` | Record something the tools could not do. See the feedback loop. |
| `fe7_end_turn` / `fe7_wait` | End the player phase, then wait through the enemy phase in resumable chunks. |
| `fe7_inventory_full` | Answer the inventory-full prompt (a drop picked up by a unit holding 5 items) that halts the game; the other tools stop and print the list when it is up. |

**Why the logic is in TypeScript and not Lua:** `bridge.lua`'s handlers run inside mGBA's
frame callback, so a Lua handler that waited for frames would stop frames advancing —
instant deadlock. Node is a separate process and can press, poll memory, and press again.

---

## The feedback loop

The point of a playthrough is to find out what the tool layer cannot do. That list is
recorded as it happens, in two channels, because they catch different things:

- **Every `fe7_*` call and result is logged automatically** to `runs/<date>.jsonl`. This
  catches tools *failing*.
- **`fe7_note` is called deliberately.** This catches tools *missing* — which automatic
  logging structurally cannot see, because a tool that does not exist never errors. The
  player just quietly never tries it, and the log looks clean.

Afterwards: triage the JSONL into `BACKLOG.md`, implement, run again.

---

## Standing rules

These are not style preferences; each one was learned the expensive way.

**Read game state from memory, never from screenshots.** Screenshots invite misreading
pixels; memory values are checkable and cross-validatable. The one sanctioned exception is
`fe7_unstick`, which uses a screenshot to identify *what is displayed* — dialogue text, the
objective — never to infer game state.

**Losing is fine.** Unit deaths are expected and inevitable. Softlocks, corrupted state and
destructive experiments are all explicitly permitted — Grant keeps a full backup. Never
hedge or ask permission around damaging the save. The goal is understanding, not winning.

**Correctness over speed.** There is ample time and token budget. A ~4 minute enemy phase is
the floor and is fine — battle animations are already off. Do not suggest turning them off.

**Location is not semantics.** The single most expensive mistake in this project's history,
made at least five times: establishing *where* a value lives by diffing, then asserting
*what it means* without a separate test. Each wrong claim survived two or three samples and
broke on the fourth. Confirm by effect, and get a second, different data point before
tagging anything Confirmed.

**Convert hex with a shell one-liner.** Reading the wrong address because of mental
hex-to-decimal arithmetic has happened four times. It always looks like a plausible result.

---

## Where the project is

**Still in the testing phase.** Chapters are played to exercise the tools, not to progress a
campaign, so the current chapter and turn change constantly and are not recorded here. Grant
states the chapter and turn in the prompt that starts a session; if he has not, `fe7_state`
reports both, and turn 0 with a prep phase means the Preparations screen is up.

The RAM map is in good shape: unit structs, all three unit arrays (player, enemy, and the
green/NPC array), the movement grid, the combat forecast, the ROM item and class tables, the
seven map layers and the Preparations screen are all Confirmed. Playthroughs now run end to
end (Lyn 7x was completed 2026-09-10 with no deaths); the work is triaging what each run's
notes say the tools still cannot do.
