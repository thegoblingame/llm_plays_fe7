#!/usr/bin/env bash
# One fresh agent session per chapter, until the game is beaten, a session reports
# LOST or STUCK, a STOP file appears, or MAX_SESSIONS is reached.
#
#   usage:  playthroughs/run.sh [--agent claude|codex|PATH] [--runbook PATH] [--template PATH] [--end-guard] <chapter> [model] [effort]
#           e.g.  playthroughs/run.sh 13 fable medium
#                 playthroughs/run.sh --runbook vision_runbook.md 13 fable medium
#                 playthroughs/run.sh --runbook BAREBONES_VISION_RUNBOOK.md --template BAREBONES_STRATEGY_TEMPLATE.md 13 fable medium
#                 playthroughs/run.sh --agent codex --runbook VISION_RUNBOOK.md 13 gpt-6.3-astra high
#           --agent defaults to claude. Model defaults to fable for Claude and the CLI default
#           for Codex. Effort defaults to medium and must be supported by the chosen model.
#           For another harness, pass the path to an executable wrapper. It gets model and effort
#           as positional arguments, the prompt on stdin, and runs from the session directory.
#           FE7_MCP_CONFIG points to the per-session stdio MCP config (JSON).
#           FE7_ALLOWED_MCP_TOOLS is a space-separated mGBA allowlist (empty for all tools).
#           The wrapper must apply this allowlist in vision mode and write the final assistant
#           message to FE7_FINAL_MESSAGE. Its stdout and stderr are saved as the session transcript.
#           For overlay narration, emit Codex agent_message or Claude assistant JSONL records.
#           <chapter> is the chapter loaded in the emulator right now: a number (13), a gaiden
#           (7x, 19xx), "prologue" or "final". It is matched against the "### ..." headings of
#           the strategy template and written to run_state.json, with the story mode
#           (lyn / eliwood / hector) read from the loaded game over the bridge. When continuing a
#           playthrough that already has a run_state.json, pass "-" and the file is left alone.
#           --runbook is the runbook every session is given (default PLAYTHROUGH_RUNBOOK.md). A
#           relative PATH is tried from the current directory first, then from llm_plays_fe7/.
#           --template is the strategy template copied into a new playthrough folder as
#           CURRENT_RUN_STRATEGY.md (default PLAYTHROUGH_STRATEGY_TEMPLATE.md); same path rules
#           as --runbook. Ignored for a continued playthrough whose CURRENT_RUN_STRATEGY.md exists.
#   vision: a runbook whose file name contains "vision" (any case) makes a vision run. Its
#           sessions are shown only mgba_screenshot and mgba_press_sequence from the MCP server
#           and they start in
#           VISION_CWD (default ~/fe7_vision_cwd), outside the repo, so they do not load
#           llm_plays_fe7's CLAUDE.md or project memory, or stumble on RAM.md and the tool docs.
#           They still reach their playthrough folder by its absolute path. Claude also gets a
#           PostToolUse hook on mgba_press_sequence (playthroughs/turn_nudge.mjs) that, once per
#           player turn, reminds them to call stream_commentary. It
#           reads the overlay observer's file, so it only fires while the overlay is running.
#   commentary: a vision runbook that mentions stream_commentary also gets that tool, whichever
#           the agent. It passes the agent's words to the stream overlay and does nothing else:
#           no emulator call, nothing about the game in its reply. (Text written between tool
#           calls is not enough: on Fable 5.x and Opus 5.5+ the API returns only a summary of
#           it.) A vision runbook that does not mention it gets neither the tool nor the reminder.
#   end guard: --end-guard (off by default, vision runs only) keeps the agent from pressing its
#           way past the end of Lyn's tale and picking the next tale and difficulty for you. In
#           Lyn's tale from Chapter 10 on, the MCP server looks at the screen before every press;
#           the A that chooses Seize is the last one it sends. It then creates the lock file,
#           playthroughs/.locks/<playthrough>.txt, and while that file exists the agent's presses
#           go nowhere, in this session or a later one. This script sees the file, stops, and
#           leaves the game to you. Your own keyboard in mGBA is never locked. Delete the file
#           only to let an agent play on in the same playthrough with --end-guard. Harmless in
#           Eliwood's and Hector's tales, where it never triggers. See mcp-mgba/src/guard.ts.
#   lean:   a Claude vision session also runs with Claude Code's own overhead removed, which
#           was about 30K tokens re-read on every request:
#             - the runbook is the system prompt (--system-prompt-file) in place of Claude
#               Code's default one, and the piped-in message is only the session header
#               (tag, playthrough folder, date). Compaction summarises
#               messages, never the system prompt, so the runbook now survives it intact;
#             - the built-in tools are cut to VISION_TOOLS (default Read,Edit,Write,Grep), so
#               no Bash, web search or subagents;
#             - the two mGBA tools load at the start ("alwaysLoad" in the MCP config);
#             - skills and slash commands are off, and so is auto memory.
#           Codex and wrapper sessions are unchanged: they still get the header and the
#           runbook together on stdin.
#   compact: every Claude session runs with the auto-compact window pinned to
#           AUTOCOMPACT_WINDOW tokens (default 400000, minimum 100000). Claude Code summarises
#           the conversation a little below the window (about 365K for 400000) and carries on
#           in the same session. Left unpinned, the window depended on the model and the
#           Claude Code version: Opus sessions in November ran to about 965K before
#           compacting, which more than doubled the tokens re-read on every step.
#           A session plays its chapter until it is won, however many attempts that takes;
#           compaction is what keeps a long session in bounds.
#   stop:   touch playthroughs/STOP    (takes effect between sessions; delete it to resume)
#   lyn:    a run that started in Lyn mode stops by itself once Lyn's tale is done (Chapter 10,
#           The Distant Plains, won). See lyn_tale_done below.
#   end:    an Eliwood or Hector run stops by itself once the Final Chapter is won. See
#           game_beaten below.
#   env:    MAX_SESSIONS (default 45)  RETRY_WAIT seconds (default 900)  MAX_FAILS (default 6)
#           RETRY_WAIT_MAX seconds (default 14400). The wait after a session with no result line
#           doubles with each failure in a row (15m, 30m, 1h, 2h, 4h with the defaults), capped
#           at RETRY_WAIT_MAX, so a run that hits the usage limit outlasts the 5-hour window.
#           PLAYTHROUGH_DIR to continue an existing playthrough folder instead of starting a
#           new one (e.g. PLAYTHROUGH_DIR=playthroughs/2026-09-26_14-30).
#           QUOTA_WAIT=1 to check plan usage before each session and sleep until the 5-hour /
#           7-day window resets when either is at or above QUOTA_THRESHOLD (default 95). Off by
#           default; see playthroughs/quota.py.
#
# Every launch of this script is one PLAYTHROUGH, and gets its own folder named for the moment
# it started:  playthroughs/<YYYY-MM-DD_HH-MM>/   containing
#   CURRENT_RUN_STRATEGY.md   the run's strategy file: a copy of the strategy template (--template) made
#                  when the folder is created, read by every session and written to at the end of each
#   run_state.json the run's machine-readable state: current chapter, attempts at it, chapters
#                  completed. Created here, maintained by the sessions. (Who died and who was
#                  never recruited is read from game memory by overlay/observer.mjs instead.)
#   states/        save states, one per won chapter
#   sessions/      stream-json transcript and MCP config per session
#   screenshots/   every screenshot the agent takes. The MCP server names them when the agent
#                  gives no path: <tag>_<NNNN>[_<label>].png, numbered in the order taken
#                  (MGBA_SCREENSHOT_DIR and MGBA_SCREENSHOT_PREFIX, set per session below)
#   runs/          the fe7 tool log per session, playthrough-<date>-<tag>.jsonl
#   usage.tsv      token usage and cost per session
#
# Each session gets the runbook (PLAYTHROUGH_RUNBOOK.md unless --runbook says otherwise) on stdin with a one-line header naming its tag and
# its playthrough folder (a Claude vision session gets the runbook as its system prompt instead; see "lean:"), its own MCP config (so the fe7 tool log lands in that folder's runs/
# instead of the single file hardcoded in ~/.claude.json), and a fresh MCP server process.
#
# The session's last line must be PLAYTHROUGH_RESULT=WON (see the runbook).
# WON  -> next session.   LOST / STUCK -> halt for the human (older runbooks only).
# none -> the session died; wait (RETRY_WAIT, doubling per failure in a row) and start a fresh
#         session on the same chapter.
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"          # llm_plays_fe7
PT="$ROOT/playthroughs"
MCP_SERVER="$(cd "$ROOT/../mcp-mgba" && pwd)/dist/index.js"
# Paths handed to node must be Windows-style: Git Bash's /c/Users/... is read by node as C:\c\Users\...
winpath() { if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else printf '%s' "$1"; fi; }
# --runbook PATH / --template PATH (or =PATH) may appear anywhere; everything else stays positional.
RUNBOOK="$ROOT/PLAYTHROUGH_RUNBOOK.md"
TEMPLATE="$ROOT/PLAYTHROUGH_STRATEGY_TEMPLATE.md"
AGENT=claude
END_GUARD=0
USAGE="playthroughs/run.sh [--agent claude|codex|PATH] [--runbook PATH] [--template PATH] [--end-guard] <chapter> [model] [effort]"
args=()
while (( $# )); do
  case "$1" in
    -h|--help)   printf 'Usage: %s\n' "$USAGE"; exit 0 ;;
    --agent)     [[ $# -ge 2 ]] || { echo "ERROR: --agent needs a harness name or executable path" >&2; exit 1; }
                 AGENT="$2"; shift 2 ;;
    --agent=*)   AGENT="${1#--agent=}"; shift ;;
    --runbook)   [[ $# -ge 2 ]] || { echo "ERROR: --runbook needs a path" >&2; exit 1; }
                 RUNBOOK="$2"; shift 2 ;;
    --runbook=*) RUNBOOK="${1#--runbook=}"; shift ;;
    --template)   [[ $# -ge 2 ]] || { echo "ERROR: --template needs a path" >&2; exit 1; }
                  TEMPLATE="$2"; shift 2 ;;
    --template=*) TEMPLATE="${1#--template=}"; shift ;;
    --end-guard) END_GUARD=1; shift ;;
    *)           args+=("$1"); shift ;;
  esac
done
set -- "${args[@]+"${args[@]}"}"
[[ $# -ge 1 && $# -le 3 && -n "$1" ]] || { printf 'Usage: %s\n' "$USAGE" >&2; exit 1; }
case "$AGENT" in
  claude|codex)
    command -v "$AGENT" >/dev/null || { echo "ERROR: $AGENT was not found on PATH" >&2; exit 1; } ;;
  *)
    [[ -f "$AGENT" && -x "$AGENT" ]] || { echo "ERROR: agent wrapper '$AGENT' is not an executable file" >&2; exit 1; }
    AGENT="$(cd "$(dirname "$AGENT")" && pwd)/$(basename "$AGENT")" ;;
esac
# Resolve the runbook to an absolute path now, before anything changes directory.
if [[ ! -f "$RUNBOOK" && "$RUNBOOK" != /* && -f "$ROOT/$RUNBOOK" ]]; then RUNBOOK="$ROOT/$RUNBOOK"; fi
[[ -f "$RUNBOOK" ]] || { echo "ERROR: runbook $RUNBOOK not found" >&2; exit 1; }
RUNBOOK="$(cd "$(dirname "$RUNBOOK")" && pwd)/$(basename "$RUNBOOK")"
# Same for the strategy template.
if [[ ! -f "$TEMPLATE" && "$TEMPLATE" != /* && -f "$ROOT/$TEMPLATE" ]]; then TEMPLATE="$ROOT/$TEMPLATE"; fi
[[ -f "$TEMPLATE" ]] || { echo "ERROR: strategy template $TEMPLATE not found" >&2; exit 1; }
TEMPLATE="$(cd "$(dirname "$TEMPLATE")" && pwd)/$(basename "$TEMPLATE")"
# A vision run (see "vision:" above) is recognised by the runbook's file name.
VISION=0
case "$(basename "$RUNBOOK" | tr '[:upper:]' '[:lower:]')" in *vision*) VISION=1 ;; esac
VISION_KEEP="mgba_screenshot mgba_press_sequence"
# Does the runbook ask for stream commentary? (See "commentary:" in the header.) The MCP
# server offers stream_commentary only when MGBA_STREAM_COMMENTARY is 1.
COMMENTARY=0
if (( VISION )) && grep -q 'stream_commentary' "$RUNBOOK"; then COMMENTARY=1; VISION_KEEP+=" stream_commentary"; fi
export MGBA_STREAM_COMMENTARY="$COMMENTARY"
# The guard watches mgba_press_sequence only. A tool run can seize through fe7_act, which it
# would not see, so refuse rather than promise a protection that is not there.
if (( END_GUARD && ! VISION )); then echo "ERROR: --end-guard works in vision runs only (fe7_act can seize without it noticing)." >&2; exit 1; fi
# The auto-compact window for Claude sessions, in tokens (see "compact:" in the header).
AUTOCOMPACT_WINDOW="${AUTOCOMPACT_WINDOW:-400000}"
[[ "$AUTOCOMPACT_WINDOW" =~ ^[1-9][0-9]*$ ]] && (( AUTOCOMPACT_WINDOW >= 100000 )) || { echo "ERROR: AUTOCOMPACT_WINDOW must be a whole number of tokens, at least 100000, not '$AUTOCOMPACT_WINDOW'" >&2; exit 1; }
CHAPTER_ARG="${1:-}"
MODEL="${2:-}"
if [[ "$AGENT" == claude ]]; then MODEL="${MODEL:-fable}"; fi
EFFORT="${3:-medium}"
MAX_SESSIONS="${MAX_SESSIONS:-45}"
RETRY_WAIT="${RETRY_WAIT:-900}"
RETRY_WAIT_MAX="${RETRY_WAIT_MAX:-14400}"
MAX_FAILS="${MAX_FAILS:-6}"
QUOTA_WAIT="${QUOTA_WAIT:-0}"

# The Python 3 interpreter: `python` on Windows, `python3` on macOS. Windows can also have a
# `python3` stub that only opens the Store, so run each candidate rather than trust that it exists.
PYTHON=""
for candidate in python python3; do
  if "$candidate" -c 'import sys; sys.exit(sys.version_info[0] != 3)' >/dev/null 2>&1; then PYTHON="$candidate"; break; fi
done
[[ -n "$PYTHON" ]] || { echo "ERROR: no working Python 3 found (tried python, python3)" >&2; exit 1; }

# Optional quota gate. With QUOTA_WAIT=1, ask playthroughs/quota.py before each session and
# sleep as long as it says. If the check itself fails, say so and carry on rather than stall.
wait_for_quota() {
  [[ "$AGENT" == claude && "$QUOTA_WAIT" == "1" ]] || return 0
  while :; do
    local verdict
    verdict=$("$PYTHON" "$PT/quota.py") || { echo "quota check failed; starting the session anyway."; return 0; }
    case "$verdict" in
      ok) return 0 ;;
      wait\ *) local secs=${verdict#wait }; echo "Quota above threshold. Sleeping ${secs}s until the window resets."; sleep "$secs" ;;
      *) echo "quota.py said '$verdict'; starting the session anyway."; return 0 ;;
    esac
  done
}

# Token usage of one session, read from the last "result" record of its stream-json transcript.
# Prints: input cache_write cache_read output thinking cost_usd turns duration_s  (all-zero if absent).
session_usage() {
  if [[ "$AGENT" == codex ]]; then
    "$PYTHON" - "$1" "$2" <<'EOF'
import json, sys
usage = {}
turns = 0
with open(sys.argv[1], encoding="utf-8", errors="replace") as transcript:
    for line in transcript:
        try:
            event = json.loads(line)
        except json.JSONDecodeError:
            continue
        if isinstance(event, dict) and event.get("type") == "turn.completed":
            usage = event.get("usage") or {}
            turns += 1
cached = usage.get("cached_input_tokens", 0)
print(usage.get("input_tokens", 0) - cached, usage.get("cache_write_input_tokens", 0),
      cached, usage.get("output_tokens", 0),
      usage.get("reasoning_output_tokens", 0), 0, turns, sys.argv[2])
EOF
    return
  fi
  if [[ "$AGENT" != claude ]]; then
    echo "0 0 0 0 0 0 0 $2"
    return
  fi
  local rec; rec=$(grep '"type":"result"' "$1" 2>/dev/null | tail -1)
  [[ -n "$rec" ]] || { echo "0 0 0 0 0 0 0 0"; return; }
  if command -v jq >/dev/null 2>&1; then
    printf '%s' "$rec" | jq -r '[ .usage.input_tokens // 0, .usage.cache_creation_input_tokens // 0,
      .usage.cache_read_input_tokens // 0, .usage.output_tokens // 0,
      .usage.output_tokens_details.thinking_tokens // 0, .total_cost_usd // 0,
      .num_turns // 0, ((.duration_ms // 0) / 1000 | floor) ] | @sh' | tr -d "'"
  else
    printf '%s' "$rec" | "$PYTHON" -c 'import sys,json; d=json.loads(sys.stdin.read()); u=d.get("usage",{})
print(u.get("input_tokens",0), u.get("cache_creation_input_tokens",0), u.get("cache_read_input_tokens",0),
      u.get("output_tokens",0), u.get("output_tokens_details",{}).get("thinking_tokens",0),
      d.get("total_cost_usd",0), d.get("num_turns",0), int(d.get("duration_ms",0)//1000))'
  fi
}

# `attempts` from run_state.json, or nothing if the file is missing or does not parse.
read_attempts() {
  "$PYTHON" -c 'import json,sys; a=json.load(open(sys.argv[1],encoding="utf-8-sig")).get("attempts"); print(a if isinstance(a,int) else "")' \
    "$1" 2>/dev/null
}

[[ -f "$MCP_SERVER" ]] || { echo "ERROR: $MCP_SERVER not found — run npm run build in mcp-mgba" >&2; exit 1; }
# Every tool the MCP server offers, one name per line, asked of the server itself over stdio
# (initialize, then tools/list) so a tool added to mcp-mgba later is caught without editing
# this script. Prints nothing if the server does not answer within 15 seconds.
list_mcp_tools() {
  node --input-type=module -e '
import { spawn } from "node:child_process";
const p = spawn("node", [process.argv[1]], { stdio: ["pipe", "pipe", "ignore"] });
setTimeout(() => { p.kill(); process.exit(2); }, 15000).unref();
let buf = "";
p.stdout.on("data", (d) => {
  buf += d;
  for (const line of buf.split("\n")) {
    let m; try { m = JSON.parse(line); } catch { continue; }
    if (m.id === 2) { console.log(m.result.tools.map((t) => t.name).join("\n")); p.kill(); process.exit(0); }
  }
});
const send = (m) => p.stdin.write(JSON.stringify(m) + "\n");
send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "run.sh", version: "1" } } });
send({ jsonrpc: "2.0", method: "notifications/initialized" });
send({ jsonrpc: "2.0", id: 2, method: "tools/list" });
' "$(winpath "$MCP_SERVER")" 2>/dev/null | tr -d '\r'
}

# Vision runs: block every MCP tool but the kept ones (VISION_KEEP), and start sessions outside the repo.
# Fails closed: if the server's tools cannot be listed, or the kept ones are missing, stop here
# rather than start a session that can see everything.
DISALLOW_ARGS=()
SETTINGS_ARGS=()
# Claude vision sessions only (see "lean:" in the header): the runbook as the system prompt,
# a short built-in tool list, no skills or slash commands.
LEAN=0
LEAN_ARGS=()
VISION_TOOLS="${VISION_TOOLS:-Read,Edit,Write,Grep}"
SESSION_CWD="$ROOT"
if (( VISION )); then
  all_tools=$(list_mcp_tools)
  [[ -n "$all_tools" ]] || { echo "ERROR: vision run, but could not list the MCP server's tools ($MCP_SERVER); refusing to start sessions without the tool block." >&2; exit 1; }
  for keep in $VISION_KEEP; do
    grep -qx "$keep" <<< "$all_tools" || { echo "ERROR: vision run, but the MCP server has no $keep tool." >&2; exit 1; }
  done
  if [[ "$AGENT" == claude ]]; then
    blocked=$(grep -vxF -f <(tr ' ' '\n' <<< "$VISION_KEEP") <<< "$all_tools" | sed 's/^/mcp__mgba__/' | paste -sd, -)
    if [[ -n "$blocked" ]]; then DISALLOW_ARGS=(--disallowedTools "$blocked"); fi
    LEAN=1
    LEAN_ARGS=(--system-prompt-file "$(winpath "$RUNBOOK")" --tools "$VISION_TOOLS" --disable-slash-commands)
    # Pass the commentary reminder as per-session settings.
    NUDGE_HOOK="$PT/turn_nudge.mjs"
    if (( ! COMMENTARY )); then
      :
    elif [[ -f "$NUDGE_HOOK" ]]; then
      SETTINGS_ARGS=(--settings "$(printf '{"hooks":{"PostToolUse":[{"matcher":"mcp__mgba__mgba_press_sequence","hooks":[{"type":"command","command":"node %s"}]}]}}' "$(winpath "$NUDGE_HOOK")")")
    else
      echo "warning: $NUDGE_HOOK not found; vision sessions get no commentary reminders." >&2
    fi
  fi
  SESSION_CWD="${VISION_CWD:-$HOME/fe7_vision_cwd}"
  mkdir -p "$SESSION_CWD"
  SESSION_CWD="$(cd "$SESSION_CWD" && pwd)"
  case "$SESSION_CWD/" in "$ROOT/"*|"$(cd "$ROOT/.." && pwd)/"*)
    echo "ERROR: VISION_CWD=$SESSION_CWD is inside $(cd "$ROOT/.." && pwd); it must be outside the repos." >&2; exit 1 ;;
  esac
fi

run_agent() {
  case "$AGENT" in
    claude)
      # run_agent runs in a subshell, so this export ends with the session. Auto memory is a
      # folder Claude Code keeps per working directory and loads into every session started
      # there: a channel between sessions, and between playthroughs, that the runbook rules out.
      if (( LEAN )); then export CLAUDE_CODE_DISABLE_AUTO_MEMORY=1; fi
      # Pin the auto-compact window, so every model compacts at the same context size.
      export CLAUDE_CODE_AUTO_COMPACT_WINDOW="$AUTOCOMPACT_WINDOW"
      NUDGE_OBSERVER_FILE="$(winpath "$ROOT/overlay/.observer/$(basename "$RUN").json")" \
      NUDGE_STATE_FILE="$(winpath "$ROOT/overlay/.observer/$(basename "$RUN").nudge.json")" \
      claude -p --model "$MODEL" --effort "$EFFORT" --dangerously-skip-permissions \
        --mcp-config "$cfg" --strict-mcp-config \
        "${DISALLOW_ARGS[@]+"${DISALLOW_ARGS[@]}"}" \
        "${LEAN_ARGS[@]+"${LEAN_ARGS[@]}"}" \
        "${SETTINGS_ARGS[@]+"${SETTINGS_ARGS[@]}"}" --output-format stream-json --verbose
      ;;
    codex)
      local -a codex_args
      codex_args=()
      if [[ -n "$MODEL" ]]; then codex_args+=(--model "$MODEL"); fi
      if [[ "${OS:-}" == Windows_NT ]]; then codex_args+=(-c 'windows.sandbox="unelevated"'); fi
      if (( VISION )); then
        codex_args+=(-c "mcp_servers.mgba.enabled_tools=[\"${VISION_KEEP// /\",\"}\"]"
                    -c project_doc_max_bytes=0 -c 'web_search="disabled"')
      fi
      # The config values already contain native paths. Keep Git Bash from rewriting them.
      MSYS2_ARG_CONV_EXCL='*' codex exec --ignore-user-config --skip-git-repo-check \
        --add-dir "$(winpath "$RUN")" --json --color never \
        --output-last-message "$(winpath "$final_message")" \
        -c 'default_permissions=":workspace"' \
        -c 'approval_policy="never"' \
        -c "model_reasoning_effort=$EFFORT" \
        -c 'mcp_servers.mgba.command="node"' \
        -c 'mcp_servers.mgba.default_tools_approval_mode="approve"' \
        -c "mcp_servers.mgba.args=[\"$(winpath "$MCP_SERVER")\"]" \
        -c "mcp_servers.mgba.env.FE7_RUN_LOG=\"$(winpath "$runlog")\"" \
        -c "mcp_servers.mgba.env.MGBA_SCREENSHOT_DIR=\"$(winpath "$RUN/screenshots")\"" \
        -c "mcp_servers.mgba.env.MGBA_SCREENSHOT_PREFIX=\"${tag}_\"" \
        -c "mcp_servers.mgba.env.MGBA_STREAM_COMMENTARY=\"$COMMENTARY\"" \
        -c "mcp_servers.mgba.env.MGBA_END_GUARD=\"$END_GUARD\"" \
        -c "mcp_servers.mgba.env.MGBA_INPUT_LOCK_FILE=\"${LOCK_FILE:+$(winpath "$LOCK_FILE")}\"" \
        -c 'mcp_servers.mgba.env_vars=["MGBA_PORT","MGBA_HOST","FE7_KNOWLEDGE_DIR","FE7_REQUIRED_UNITS"]' \
        "${codex_args[@]+"${codex_args[@]}"}" -
      ;;
    *)
      local allowed_tools=""
      if (( VISION )); then allowed_tools="$VISION_KEEP"; fi
      FE7_MCP_CONFIG="$(winpath "$cfg")" FE7_ALLOWED_MCP_TOOLS="$allowed_tools" \
      FE7_FINAL_MESSAGE="$(winpath "$final_message")" "$AGENT" "$MODEL" "$EFFORT"
      ;;
  esac
}

# The story mode of the game loaded in the emulator, read from the game itself: gPlaySt+0x13
# (0x0202BC13; 1 Lyn, 2 Eliwood, 3 Hector — RAM.md "Game mode"), over the mGBA bridge
# (MGBA_PORT, default 8765). Prints lyn / eliwood / hector, or nothing if the bridge cannot be
# reached or the byte is not 1-3.
read_game_mode() {
  local v
  v=$(node --input-type=module -e '
import { pathToFileURL } from "node:url";
const { MgbaClient } = await import(pathToFileURL(process.argv[1]).href);
setTimeout(() => process.exit(2), 10000).unref();
const m = new MgbaClient("127.0.0.1", Number(process.env.MGBA_PORT ?? 8765));
try { console.log(await m.call("read8", { address: 0x0202bc13 })); } finally { m.disconnect(); }
' "$(winpath "$(dirname "$MCP_SERVER")/mgba.js")" 2>/dev/null)
  case "$v" in 1) echo lyn ;; 2) echo eliwood ;; 3) echo hector ;; esac
}

# The game's chapter index and mode byte (0x0202BC06 and 0x0202BC13), as "INDEX MODE" in
# decimal, or nothing if the bridge cannot be reached.
read_game_place() {
  node --input-type=module -e '
import { pathToFileURL } from "node:url";
const { MgbaClient } = await import(pathToFileURL(process.argv[1]).href);
setTimeout(() => process.exit(2), 10000).unref();
const m = new MgbaClient("127.0.0.1", Number(process.env.MGBA_PORT ?? 8765));
try { const b = await m.call("read_range", { address: 0x0202bc06, length: 14 }); console.log(b[0], b[13]); } finally { m.disconnect(); }
' "$(winpath "$(dirname "$MCP_SERVER")/mgba.js")" 2>/dev/null
}

# Lyn's tale ends with Chapter 10, The Distant Plains (chapter index 0x0B). The game then asks
# whether to carry on into Eliwood's tale, and a session started after that has nothing to
# play: on 2026-10-16 twelve sessions in a row woke up, found nothing, and the loop spun until
# MAX_FAILS. So a run that started in Lyn mode (run_state.json "mode": "lyn") stops once Lyn's
# tale is done. Either signal is enough:
#   - the game: the mode byte has left Lyn (the main story has begun), or the chapter index is
#     past 0x0B while still in Lyn mode;
#   - run_state.json: Chapter 10 is in `completed`, written by the session that won it.
# The second covers the "continue playing?" screen, where the game may not show either byte.
# Prints the reason when Lyn's tale is done, nothing otherwise (or for any other mode).
lyn_tale_done() {
  local rs rs_mode rs_ch10 place idx gmode
  rs=$("$PYTHON" -c '
import json, sys
s = json.load(open(sys.argv[1], encoding="utf-8-sig"))
done = any("distant plains" in str(c.get("chapter", "")).lower() for c in s.get("completed") or [] if isinstance(c, dict))
print(s.get("mode", ""), 1 if done else 0)' "$STATE_JSON" 2>/dev/null) || return 0
  read -r rs_mode rs_ch10 <<< "$rs"
  [[ "$rs_mode" == "lyn" ]] || return 0
  place=$(read_game_place)
  read -r idx gmode <<< "$place"
  if [[ "$gmode" == 2 || "$gmode" == 3 ]]; then echo "the game has left Lyn mode (mode byte $gmode)"; return 0; fi
  if [[ "$gmode" == 1 && -n "$idx" ]] && (( idx > 0x0B )); then echo "the game is past Chapter 10 (chapter index $idx)"; return 0; fi
  if [[ "$rs_ch10" == 1 ]]; then echo "run_state.json lists Chapter 10, The Distant Plains, as completed"; return 0; fi
}

# Eliwood's and Hector's stories end with the Final Chapter, and no chapter loads after it. On
# 2026-12-23 fifteen sessions in a row started on a beaten game, each reported WON, and the loop
# ran to MAX_SESSIONS. Prints the reason when run_state.json says the game is beaten (the Final
# Chapter is in `completed`), nothing otherwise.
game_beaten() {
  "$PYTHON" -c '
import json, sys
s = json.load(open(sys.argv[1], encoding="utf-8-sig"))
if any(str(c.get("chapter", "")).strip().lower().startswith("final chapter") for c in s.get("completed") or [] if isinstance(c, dict)):
    print("run_state.json lists the Final Chapter as completed")' "$STATE_JSON" 2>/dev/null | tr -d '\r'
}

# Succeeds when run_state.json names the Final Chapter as the one being played.
on_final_chapter() {
  "$PYTHON" -c '
import json, sys
s = json.load(open(sys.argv[1], encoding="utf-8-sig"))
sys.exit(0 if str(s.get("current_chapter", "")).strip().lower().startswith("final chapter") else 1)' "$STATE_JSON" 2>/dev/null
}

# Resolve a chapter argument to the exact "### ..." heading in the template. Prints the heading.
# (The template's "## Lyn mode" / "## Hector mode" sections only split the chapter list by
# number, so they say nothing about which mode the loaded save is in; read_game_mode does that.)
resolve_chapter() {
  local want chapter
  chapter=$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]')   # not ${1,,}: macOS ships bash 3.2
  case "$chapter" in
    prologue) want='^### prologue ' ;;
    final)    want='^### final chapter ' ;;
    *)        want="^### chapter $chapter " ;;
  esac
  # The template may carry CRLF line endings; strip the CR before matching.
  awk -v pat="$want" '
    { sub(/\r$/, "") }
    tolower($0) ~ pat { sub(/^### /, ""); print; exit }
  ' "$TEMPLATE"
}
# The playthrough folder: a new one per launch, named for the start time, unless the human
# points PLAYTHROUGH_DIR at an existing one to continue it.
if [[ -n "${PLAYTHROUGH_DIR:-}" ]]; then
  RUN="$(cd "$PLAYTHROUGH_DIR" 2>/dev/null && pwd)" || { echo "ERROR: PLAYTHROUGH_DIR=$PLAYTHROUGH_DIR does not exist" >&2; exit 1; }
else
  RUN="$PT/$(date +%F_%H-%M)"
fi
mkdir -p "$RUN/states" "$RUN/sessions" "$RUN/screenshots" "$RUN/runs"
# The end guard's lock (see "end guard:" in the header). One per playthrough, and outside the
# playthrough folder, which the agent may write to. Empty when the guard is off.
LOCK_FILE=""
if (( END_GUARD )); then mkdir -p "$PT/.locks"; LOCK_FILE="$PT/.locks/$(basename "$RUN").txt"; fi
# If the lock is closed, say so and succeed.
input_locked() {
  [[ -n "$LOCK_FILE" && -f "$LOCK_FILE" ]] || return 1
  echo "End guard: the agent's controls are locked. $(tr -d '\r' < "$LOCK_FILE" | head -1)"
  echo "The game is yours: play on in mGBA with your own keyboard. Lock file: $(winpath "$LOCK_FILE")"
}
# The run's strategy file: a fresh copy of the template for a new playthrough, left alone when continuing one.
if [[ -f "$RUN/CURRENT_RUN_STRATEGY.md" ]]; then
  echo "note: $RUN/CURRENT_RUN_STRATEGY.md already exists; keeping it (template not copied)."
else
  cp "$TEMPLATE" "$RUN/CURRENT_RUN_STRATEGY.md"
fi
# The run's state file. Written once here with the chapter the human says is loaded; from
# then on the sessions own it (attempts, completed).
STATE_JSON="$RUN/run_state.json"
if [[ -f "$STATE_JSON" ]]; then
  [[ "$CHAPTER_ARG" == "-" ]] || echo "note: $STATE_JSON already exists; ignoring chapter argument '$CHAPTER_ARG'."
else
  [[ "$CHAPTER_ARG" != "-" ]] || { echo "ERROR: no run_state.json in $RUN; name the chapter that is loaded." >&2; exit 1; }
  heading=$(resolve_chapter "$CHAPTER_ARG")
  [[ -n "$heading" ]] || { echo "ERROR: no '### Chapter $CHAPTER_ARG — ...' heading in $TEMPLATE" >&2; exit 1; }
  mode=$(read_game_mode)
  [[ -n "$mode" ]] || { echo "ERROR: could not read the game mode from the emulator (0x0202BC13 over the bridge on port ${MGBA_PORT:-8765}). Is mGBA running with the bridge script and the chapter loaded?" >&2; exit 1; }
  "$PYTHON" - "$STATE_JSON" "$mode" "$heading" <<'EOF'
import json, sys
path, mode, heading = sys.argv[1:4]
state = {"mode": mode, "current_chapter": heading, "attempts": 0, "completed": []}
with open(path, "w", encoding="utf-8") as f:
    json.dump(state, f, ensure_ascii=False, indent=2); f.write("\n")
EOF
  echo "--- run_state.json: $mode mode, starting at '$heading'"
fi
# Record this launch's model, effort and agent, replacing any earlier values,
# so a continued playthrough shows what it is running on now. Everything else is kept as is.
"$PYTHON" - "$STATE_JSON" "${MODEL:-default}" "$EFFORT" "$(basename "$AGENT")" <<'EOF' || echo "warning: could not write model/effort into $STATE_JSON; it was left as it was."
import json, sys
path, model, effort, agent = sys.argv[1:5]
with open(path, encoding="utf-8-sig") as f:
    old = json.load(f)
state = {"model": model, "effort": effort, "agent": agent}
state.update((k, v) for k, v in old.items() if k not in state)
with open(path, "w", encoding="utf-8") as f:
    json.dump(state, f, ensure_ascii=False, indent=2); f.write("\n")
EOF
echo "--- playthrough folder: $RUN"
echo "--- runbook: $RUNBOOK"
echo "--- strategy template: $TEMPLATE"
echo "--- agent: $AGENT"
if [[ "$AGENT" == claude ]]; then echo "--- auto-compact window: $AUTOCOMPACT_WINDOW tokens"; fi
if [[ "$AGENT" != claude && "$QUOTA_WAIT" == 1 ]]; then
  echo "--- QUOTA_WAIT applies to Claude sessions"
fi
if (( VISION )); then
  echo "--- vision run: mGBA tool allowlist is $VISION_KEEP; sessions start in $SESSION_CWD"
fi
if (( END_GUARD )); then echo "--- end guard: on; the agent's controls lock once it seizes in Chapter 10 of Lyn's tale"; fi

# Continue numbering from the last session on disk, so a restarted loop does not reuse tags.
n=$(ls "$RUN/sessions" 2>/dev/null | grep -oE '^s[0-9]+' | sed 's/^s//' | sort -n | tail -1)
n=${n:-0}
fails=0
USAGE_TSV="$RUN/usage.tsv"
[[ -f "$USAGE_TSV" ]] || printf 'date\ttag\tresult\tinput\tcache_write\tcache_read\toutput\tthinking\tcost_usd\tturns\tduration_s\n' > "$USAGE_TSV"
tot_in=0 tot_cw=0 tot_cr=0 tot_out=0 tot_cost=0

while :; do
  if [[ -f "$PT/STOP" ]]; then echo "STOP file present; halting."; break; fi
  if input_locked; then break; fi
  lyn_why=$(lyn_tale_done)
  if [[ -n "$lyn_why" ]]; then
    echo "Lyn's tale is complete: $lyn_why. Halting; start Eliwood or Hector mode by hand."
    break
  fi
  beaten_why=$(game_beaten)
  if [[ -n "$beaten_why" ]]; then
    echo "The game is beaten: $beaten_why. Halting."
    break
  fi
  n=$((n + 1))
  if (( n > MAX_SESSIONS )); then echo "Reached MAX_SESSIONS=$MAX_SESSIONS; halting."; break; fi

  wait_for_quota
  tag=$(printf 's%02d' "$n")
  today=$(date +%F)
  runlog="$RUN/runs/playthrough-${today}-${tag}.jsonl"
  cfg="$RUN/sessions/${tag}.mcp.json"
  transcript="$RUN/sessions/${tag}.jsonl"
  final_message="$RUN/sessions/${tag}.final.txt"

  # Lean sessions load the server's tools at the start ("alwaysLoad"), so the model does not
  # have to look them up with a tool search, then again after every compaction.
  always_load=""
  if (( LEAN )); then always_load=',"alwaysLoad":true'; fi
  # MGBA_SCREENSHOT_DIR / _PREFIX: where the server saves a screenshot the agent gave no path
  # for, and what its file name starts with. The agent then never has to type the folder.
  printf '{"mcpServers":{"mgba":{"type":"stdio","command":"node","args":["%s"],"env":{"FE7_RUN_LOG":"%s","MGBA_SCREENSHOT_DIR":"%s","MGBA_SCREENSHOT_PREFIX":"%s_","MGBA_STREAM_COMMENTARY":"%s","MGBA_END_GUARD":"%s","MGBA_INPUT_LOCK_FILE":"%s"}%s}}}\n' \
    "$(winpath "$MCP_SERVER")" "$(winpath "$runlog")" "$(winpath "$RUN/screenshots")" "$tag" "$COMMENTARY" \
    "$END_GUARD" "${LOCK_FILE:+$(winpath "$LOCK_FILE")}" "$always_load" > "$cfg"

  attempts_before=$(read_attempts "$STATE_JSON")
  final_before=0
  if on_final_chapter; then final_before=1; fi
  echo "--- $(date '+%F %T') | $tag starting (model=${MODEL:-default} effort=$EFFORT attempts=${attempts_before:-?})"
  started=$SECONDS
  {
    printf 'You are session %s of the whole-game playthrough. Your session tag is %s. Your playthrough folder is %s (it already exists, with CURRENT_RUN_STRATEGY.md, run_state.json, states/, sessions/, screenshots/ and runs/ inside).' "$tag" "$tag" "$(winpath "$RUN")"
    if (( LEAN )); then
      # The runbook is the system prompt (LEAN_ARGS), where compaction cannot summarise it
      # away. The date is here because the replaced default prompt was what supplied it.
      printf ' Today is %s. The runbook is your system prompt; follow it.\n' "$today"
    else
      printf ' The runbook follows; read all of it and follow it.\n\n'
      if [[ "$AGENT" == codex ]]; then
        printf 'Use absolute paths for the files in your playthrough folder.\n\n'
      fi
      cat "$RUNBOOK"
    fi
  } | (
    cd "$SESSION_CWD" && run_agent
  ) > "$transcript" 2>&1
  rc=$?

  # Only the final message counts. Codex and wrappers save it separately from their event stream.
  result=""
  if [[ "$AGENT" == claude ]]; then
    # The result must be on a line of its own: a session that died wrote "I am not writing the
    # PLAYTHROUGH_RESULT=WON line" and was counted as a win. Not necessarily the last line,
    # because a signature may follow it.
    result=$(grep '"type":"result"' "$transcript" | tail -1 |
      "$PYTHON" -c 'import json,sys; sys.stdout.buffer.write((json.loads(sys.stdin.buffer.read()).get("result") or "").encode("utf-8"))' 2>/dev/null | tr -d '\r' |
      sed -nE 's/^[[:space:]*`]*PLAYTHROUGH_RESULT=(WON|LOST|STUCK)[[:space:]*`]*$/\1/p' | tail -1)
  elif (( rc == 0 )) && [[ -f "$final_message" ]]; then
    result=$(awk 'NF {sub(/\r$/, ""); last=$0} END {print last}' "$final_message" |
      sed -nE 's/^[[:space:]]*PLAYTHROUGH_RESULT=(WON|LOST|STUCK)[[:space:]]*$/\1/p')
  fi
  echo "--- $(date '+%F %T') | $tag finished  exit=$rc  result=${result:-none}"

  read -r u_in u_cw u_cr u_out u_think u_cost u_turns u_secs <<< "$(session_usage "$transcript" "$((SECONDS - started))")"
  tot_in=$((tot_in + u_in)); tot_cw=$((tot_cw + u_cw)); tot_cr=$((tot_cr + u_cr)); tot_out=$((tot_out + u_out))
  tot_cost=$(awk -v a="$tot_cost" -v b="$u_cost" 'BEGIN{printf "%.4f", a+b}')
  printf -- '--- %s tokens: input=%s cache_write=%s cache_read=%s output=%s (thinking=%s)  cost=$%s  turns=%s  %ss\n' \
    "$tag" "$u_in" "$u_cw" "$u_cr" "$u_out" "$u_think" "$u_cost" "$u_turns" "$u_secs"
  printf -- '--- run total: input=%s cache_write=%s cache_read=%s output=%s  cost=$%s\n' \
    "$tot_in" "$tot_cw" "$tot_cr" "$tot_out" "$tot_cost"
  printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$(date '+%F %T')" "$tag" "${result:-none}" \
    "$u_in" "$u_cw" "$u_cr" "$u_out" "$u_think" "$u_cost" "$u_turns" "$u_secs" >> "$USAGE_TSV"

  # Whatever the session reported, a closed lock means the agent is done here: do not wait and retry.
  if input_locked; then break; fi

  case "${result:-none}" in
    WON)
      fails=0
      # Covers a session that won the Final Chapter without adding it to `completed`.
      if (( final_before )); then echo "The game is beaten: $tag won the Final Chapter. Halting."; break; fi ;;
    LOST|STUCK)
      echo "Session $tag reported $result. Halting for the human. See $RUN/run_state.json, $RUN/CURRENT_RUN_STRATEGY.md and $transcript."
      break ;;
    *)
      fails=$((fails + 1))
      if (( fails >= MAX_FAILS )); then
        echo "$fails sessions in a row ended without a result line. Halting. Last transcript: $transcript"
        break
      fi
      # Double the wait for each failure in a row: 1x, 2x, 4x, ... RETRY_WAIT, capped.
      wait_s=$(( RETRY_WAIT << (fails - 1) ))
      (( wait_s <= RETRY_WAIT_MAX )) || wait_s=$RETRY_WAIT_MAX
      echo "No result line (exit $rc). Waiting ${wait_s}s, then starting a fresh session on the same chapter ($fails/$MAX_FAILS)."
      sleep "$wait_s" ;;
  esac
done
