#!/usr/bin/env node
/**
 * Stream overlay server for the FE7 playthrough.
 *
 * Reads files and writes nothing itself. From the NEWEST playthrough folder,
 * playthroughs/<YYYY-MM-DD_HH-MM>/ (folders sort by name):
 *   runs/playthrough-<date>-<tag>.jsonl     every fe7_* call, appended per call (tool runs)
 *   sessions/sNN.jsonl                      the agent's own text, the feed when there is no run log
 *   states/<s>_ch<N>_<slug>.ss              named for the chapter being played
 *   run_state.json                          dead / unrecruited, when no observer file exists
 * and from overlay/.observer/<playthrough>.json, which observer.mjs writes from game
 * memory: roster, dead, unrecruited and chapter, and it wins over all of the above.
 * OVERLAY_PLAYTHROUGH_DIR pins a specific playthrough folder instead of the newest.
 *
 * It is a pure reader. It cannot touch the emulator, the MCP server or the agent,
 * which is the point: a 40-minute chapter is not worth risking for an overlay. The
 * one process that talks to the emulator is observer.mjs, and it only reads memory.
 *
 *   node overlay/server.mjs          then point an OBS Browser Source at :8777
 *   OVERLAY_PORT=9000 node ...       to move it
 */
import { createServer } from "node:http";
import { readdir, readFile, stat, open } from "node:fs/promises";
import { existsSync } from "node:fs";
import { basename, dirname, join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { SPEECH_DIR, startSpeech } from "./speech.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(HERE); // llm_plays_fe7
const PLAYTHROUGHS_DIR = join(ROOT, "playthroughs");

// The playthrough folder being followed: OVERLAY_PLAYTHROUGH_DIR if set, else the newest
// dated folder under playthroughs/. Resolved on every call so an overlay left running
// follows a playthrough launched after it started. Only dated names count: any other
// folder there (states_for_testing/) sorts after the digits and would win otherwise.
async function playthroughDir() {
  if (process.env.OVERLAY_PLAYTHROUGH_DIR) return process.env.OVERLAY_PLAYTHROUGH_DIR;
  const entries = await readdir(PLAYTHROUGHS_DIR, { withFileTypes: true });
  const dirs = entries
    .filter((e) => e.isDirectory() && /^\d{4}-\d{2}-\d{2}_/.test(e.name))
    .map((e) => e.name)
    .sort();
  if (!dirs.length) throw new Error("no playthrough folders in " + PLAYTHROUGHS_DIR);
  return join(PLAYTHROUGHS_DIR, dirs[dirs.length - 1]);
}
// OVERLAY_RUNS_DIR points the tailer somewhere else; replay.mjs uses it so a
// rehearsal never drops a fake run log into a real playthrough's runs/.
async function runsDir() {
  return process.env.OVERLAY_RUNS_DIR ? process.env.OVERLAY_RUNS_DIR : join(await playthroughDir(), "runs");
}
async function statesDir() {
  return join(await playthroughDir(), "states");
}
const PUBLIC_DIR = join(HERE, "public");
const OVERRIDE_FILE = join(HERE, "chapter-override.txt");
const PORT = Number(process.env.OVERLAY_PORT || 8777);

const POLL_MS = 250; // how often to check the log for new bytes
const RESCAN_MS = 2000; // how often to look for a newer log file
const FEED_MAX = 10; // reason and commentary lines kept on screen

// ---------------------------------------------------------------- state

const state = {
  chapter: { num: null, title: null },
  units: [], // { slot, roster, charId, cls, name, portrait, level, hp, maxHp }
  feed: [], // { id, t, tool, text, kind: "reason" | "commentary", turn? }
  dead: [], // { name, portrait }  from roster.json, in the order written
  unrecruited: [], // { name, portrait }  ditto
  source: null, // which log file we are tailing
  lastEventAt: null, // ISO time of the newest log record seen
  mode: null, // "lyn" | "eliwood" | "hector": the observer, else run_state.json
  difficulty: null, // "normal" | "hard": the observer only
  attempt: null, // run_state.json's attempts, while it is about the chapter on screen
};

let names = { byChar: {}, byClass: {}, bySlot: {} };
let feedSeq = 0;
let live = false; // true once whatever was already on disk at startup has been read
let dirty = false;

async function loadNames() {
  try {
    const raw = JSON.parse(await readFile(join(HERE, "names.json"), "utf8"));
    names = { byChar: raw.byChar || {}, byClass: raw.byClass || {}, bySlot: raw.bySlot || {} };
  } catch (e) {
    console.warn("names.json unreadable, falling back to class IDs:", e.message);
  }
}

/**
 * Identity, in order of trust: character ID (chNN, printed by fe7_state since
 * 2026-09-27 -- stable across promotion and roster compaction), then a per-slot
 * override, then class ID (the pre-chNN scheme, kept so older logs still name
 * Lyn's-tale units). See names.json.
 */
function identify(slot, charId, cls) {
  return (
    (charId && names.byChar?.[charId]) ||
    names.bySlot?.[String(slot)] ||
    names.byClass?.[cls] || { name: charId ? "ch" + charId : "cls" + cls, portrait: null }
  );
}

// "#0 r01 ch2D cls02 Lv1 (0,0) HP18/24 ..." -- rNN and chNN are each optional:
// brief lines omit rNN, and logs from before 2026-09-27 have no chNN at all.
const UNIT_RE =
  /^\s*#(\d+)\s+(?:r([0-9A-Fa-f]{2})\s+)?(?:ch([0-9A-Fa-f]{2})\s+)?cls([0-9A-Fa-f]{2})(?:\s+Lv(\d+))?\s+\(\d+,\d+\)\s+(?:HP)?(\d+)\/(\d+)/;

/** The PLAYERS block of an fe7_state dump: a full, authoritative roster. */
function applyPlayersBlock(text) {
  const start = text.indexOf("PLAYERS:");
  if (start < 0) return false;
  const rest = text.slice(start + "PLAYERS:".length);
  const end = rest.search(/^(?:ENEMIES|GREEN):/m);
  const block = end < 0 ? rest : rest.slice(0, end);

  const units = [];
  for (const line of block.split("\n")) {
    const m = UNIT_RE.exec(line);
    if (!m) continue;
    const slot = Number(m[1]);
    const charId = m[3] ? m[3].toUpperCase() : null;
    const cls = m[4].toUpperCase();
    const prev = state.units.find((u) => u.slot === slot);
    const id = identify(slot, charId, cls);
    units.push({
      slot,
      roster: m[2] ? m[2].toUpperCase() : prev?.roster ?? null,
      charId,
      cls,
      name: id.name,
      portrait: id.portrait,
      // brief mode omits the level; keep the last one we knew rather than blanking it
      level: m[5] ? Number(m[5]) : prev?.level ?? null,
      hp: Number(m[6]),
      maxHp: Number(m[7]),
    });
  }
  if (!units.length) return false;
  state.units = units;
  return true;
}

/**
 * The summary block shared by fe7_wait and fe7_end_turn:
 *
 *   players 9 alive, FALLEN: #3 cls32; enemies 11; green 0
 *   wounded: #0 10/19, #22 5/18
 *
 * "wounded" lists every deployed survivor below full HP, so anyone alive and NOT
 * listed is at full, which makes this a complete refresh rather than a patch.
 */
function applySummary(text) {
  const head = /players\s+(\d+)\s+alive(?:,\s*FALLEN:\s*([^;\n]*))?;/.exec(text);
  if (!head) return false;

  const fallen = new Set();
  if (head[2]) for (const m of head[2].matchAll(/#(\d+)/g)) fallen.add(Number(m[1]));
  if (fallen.size) state.units = state.units.filter((u) => !fallen.has(u.slot));

  const wounded = /^wounded:\s*(.+)$/m.exec(text);
  const hurt = new Map();
  if (wounded) {
    for (const m of wounded[1].matchAll(/#(\d+)\s+(\d+)\/(\d+)/g)) {
      hurt.set(Number(m[1]), { hp: Number(m[2]), maxHp: Number(m[3]) });
    }
  }
  for (const u of state.units) {
    const h = hurt.get(u.slot);
    if (h) {
      u.hp = h.hp;
      u.maxHp = h.maxHp;
    } else {
      u.hp = u.maxHp;
    }
  }
  return true;
}

/** "HP: player #0 cls03 15->10 (-5)" inside a fe7_wait report. Enemies are skipped. */
function applyHpDeltas(text) {
  let hit = false;
  for (const m of text.matchAll(/player\s+#(\d+)\s+cls[0-9A-Fa-f]{2}\s+(\d+)->(\d+)/g)) {
    const u = state.units.find((x) => x.slot === Number(m[1]));
    if (u) {
      u.hp = Number(m[3]);
      hit = true;
    }
  }
  return hit;
}

/** "Unit #6 attacked from (4,10). ... Self: HP 20/20" -- the actor's HP after acting. */
function applyActSelf(text) {
  const m = /Unit\s+#(\d+)\b[\s\S]{0,400}?Self:\s*HP\s*(\d+)\/(\d+)/.exec(text);
  if (!m) return false;
  const u = state.units.find((x) => x.slot === Number(m[1]));
  if (!u) return false;
  u.hp = Number(m[2]);
  u.maxHp = Number(m[3]);
  return true;
}

function pushFeed(t, tool, text, kind = "reason", turn = null) {
  const clean = String(text).replace(/\s+/g, " ").trim();
  if (!clean) return;
  // A retried call repeats its reason, and a retried fe7_end_turn repeats its
  // commentary with the reason landing in between -- so look back a few lines.
  if (state.feed.slice(-3).some((f) => f.kind === kind && f.text === clean)) return;
  state.feed.push({ id: ++feedSeq, t, tool, text: clean, kind, turn });
  if (state.feed.length > FEED_MAX) state.feed.splice(0, state.feed.length - FEED_MAX);
  // Only lines that arrive while the overlay is running are read aloud, never the backlog.
  if (kind === "commentary" && live) speech.say(feedSeq, clean);
}

/** One line of the run log. Anything unrecognised is ignored on purpose. */
function ingest(rec) {
  if (!rec || typeof rec !== "object") return;
  if (rec.t) state.lastEventAt = rec.t;

  if (rec.params?.reason && (rec.tool === "fe7_act" || rec.tool === "fe7_end_turn" || rec.tool === "fe7_prep_select_units")) {
    pushFeed(rec.t, rec.tool, rec.params.reason);
    dirty = true;
  }

  // The agent's thoughts on the chapter, from fe7_end_turn's `commentary`. The MCP
  // server writes these as their own records, only for calls it accepted, right
  // after the call's own record -- so they land below the end-turn reason and stay
  // the newest line for the whole enemy phase. Never read from params: a refused
  // call carries commentary there too.
  if (rec.kind === "commentary" && typeof rec.text === "string") {
    pushFeed(rec.t, rec.tool, rec.text, "commentary", Number.isFinite(rec.turn) ? rec.turn : null);
    dirty = true;
  }

  // While the observer is live it owns the roster: it reads memory every second, and a
  // log replayed from the top would flash old HP over it.
  const result = typeof rec.result === "string" ? rec.result : null;
  if (result && !observerLive) {
    // A full roster wins; otherwise take whatever the result can tell us.
    if (applyPlayersBlock(result)) dirty = true;
    else if (applySummary(result)) dirty = true;
    if (applyHpDeltas(result)) dirty = true;
    if (applyActSelf(result)) dirty = true;
  }
}

// ---------------------------------------------------------------- chapter

function titleCase(slug) {
  const small = new Set(["of", "the", "a", "an", "in", "and", "to", "from"]);
  return slug
    .split("-")
    .filter(Boolean)
    .map((w, i) => (i > 0 && small.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

function setChapter(num, title) {
  if (state.chapter.num === num && state.chapter.title === title) return;
  state.chapter = { num, title };
  dirty = true;
}

/**
 * The newest save state names the chapter being played right now: the runbook has
 * the agent save only AFTER pressing into the next chapter, as
 * <session>_ch<N>_<slug>.ss. No OCR and no memory read, since RAM.md has no
 * chapter ID. chapter-override.txt ("10: The Distant Plains") wins if present,
 * which is how you fix a slug that lost an apostrophe.
 */
async function refreshChapter() {
  if (existsSync(OVERRIDE_FILE)) {
    try {
      const raw = (await readFile(OVERRIDE_FILE, "utf8")).trim();
      const m = /^([^:]+):\s*(.+)$/.exec(raw);
      if (m) {
        setChapter(m[1].trim(), m[2].trim());
        return;
      }
    } catch {
      /* fall through to the state files */
    }
  }
  if (observerLive) return; // the observer reads the game's own chapter index
  try {
    const STATES_DIR = await statesDir();
    const files = (await readdir(STATES_DIR)).filter((f) => f.endsWith(".ss"));
    if (!files.length) return;
    const stamped = await Promise.all(
      files.map(async (f) => ({ f, mtime: (await stat(join(STATES_DIR, f))).mtimeMs })),
    );
    stamped.sort((a, b) => b.mtime - a.mtime);
    // s12_ch10_the-distant-plains.ss -> 10 / The Distant Plains  (ch07x stays 7x)
    const m = /^s\d+_ch(\d+x?)_(.+)\.ss$/i.exec(stamped[0].f);
    if (m) setChapter(m[1].replace(/^0+(?=\d)/, ""), titleCase(m[2]));
  } catch {
    /* states/ may not exist yet on a fresh clone */
  }
}

// ---------------------------------------------------------------- run_state.json

/**
 * The two lists the agent maintains by hand at the end of each chapter:
 *
 *   { ..., "dead": ["Sain"], "unrecruited": ["Dorcas"] }
 *
 * in run_state.json at the top of the playthrough folder, next to
 * CURRENT_RUN_STRATEGY.md (the file also carries the current chapter and the
 * attempt count, which nothing here draws). Playthroughs from before 2026-09-30
 * kept the same two lists in roster.json; that is read when run_state.json is
 * absent. Names, not IDs: an unrecruited unit never appears in any tool output,
 * so a name is all the agent has for it. Each name is resolved to a portrait
 * through names.json; a name that is not there falls back to <name>.png so a
 * new character still works once the file is dropped in. Re-read on every
 * rescan, so an edit shows up within RESCAN_MS.
 */
let rosterRaw = null;

function portraitFor(name) {
  const key = name.toLowerCase();
  for (const table of [names.byChar, names.byClass]) {
    for (const entry of Object.values(table || {})) {
      if (entry?.name?.toLowerCase() === key && entry.portrait) return entry.portrait;
    }
  }
  return key.replace(/[^a-z0-9_-]/g, "") + ".png";
}

function rosterEntries(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const item of list) {
    const name = typeof item === "string" ? item : item?.name;
    if (!name || typeof name !== "string") continue;
    const portrait =
      typeof item === "object" && item?.portrait ? item.portrait : portraitFor(name.trim());
    out.push({ name: name.trim(), portrait });
  }
  return out;
}

async function refreshRoster() {
  if (observer) return; // the observer's lists win whenever it has written any
  let raw = null;
  let source = "run_state.json";
  for (source of ["run_state.json", "roster.json"]) {
    try {
      raw = await readFile(join(await playthroughDir(), source), "utf8");
      break;
    } catch {
      /* try the next name; with neither file both lists stay empty */
    }
  }
  if (raw === rosterRaw) return;
  rosterRaw = raw;
  let parsed = {};
  if (raw != null) {
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      console.warn(`${source} unreadable, keeping the last good lists:`, e.message);
      return;
    }
  }
  state.dead = rosterEntries(parsed.dead);
  state.unrecruited = rosterEntries(parsed.unrecruited);
  dirty = true;
}

// ---------------------------------------------------------------- observer

/**
 * overlay/observer.mjs reads the game's memory and writes
 * overlay/.observer/<playthrough folder name>.json once a second: the deployed roster,
 * the dead, the unrecruited and the chapter. When that file exists for the playthrough
 * being followed, its dead and unrecruited lists replace run_state.json's. While it is
 * fresh (written in the last OBSERVER_FRESH_MS) its roster and chapter replace the
 * log-derived ones too. If the observer stops, the roster falls back to the logs and
 * the two lists stay at the observer's last word.
 */
const OBSERVER_DIR = join(HERE, ".observer");
const OBSERVER_FRESH_MS = 10000;
let observer = null; // the last good parse, or null when there is no file
let observerLive = false;
let observerSig = null;

async function refreshObserver() {
  let raw;
  try {
    raw = await readFile(join(OBSERVER_DIR, basename(await playthroughDir()) + ".json"), "utf8");
  } catch {
    if (observer) {
      observer = null;
      observerLive = false;
      observerSig = null;
      rosterRaw = null; // make refreshRoster read run_state.json again
    }
    return;
  }
  let o;
  try {
    o = JSON.parse(raw);
  } catch {
    return; // caught mid-write; keep the last good copy
  }
  observer = o;
  const wasLive = observerLive;
  observerLive = Date.now() - Date.parse(o.updatedAt) < OBSERVER_FRESH_MS;
  if (wasLive !== observerLive) console.log(observerLive ? "observer live" : "observer stale; roster back on the logs");
  const sig = JSON.stringify([observerLive, o.units, o.dead, o.unrecruited, o.chapter, o.mode, o.difficulty]);
  if (sig === observerSig) return;
  observerSig = sig;
  state.dead = rosterEntries(o.dead);
  state.unrecruited = rosterEntries(o.unrecruited);
  if (observerLive) {
    state.units = Array.isArray(o.units) ? o.units : [];
    if (!existsSync(OVERRIDE_FILE) && o.chapter?.num) setChapter(o.chapter.num, o.chapter.title);
    state.mode = o.mode ?? state.mode;
    state.difficulty = o.difficulty ?? null;
  } else {
    state.difficulty = null; // only memory knows it; better blank than stale
  }
  dirty = true;
}

// ---------------------------------------------------------------- status header

/**
 * The attempt number, and the mode when no observer is live, from run_state.json.
 * `attempts` belongs to `current_chapter`, which the agent only moves on at its
 * handover, a little after the game has already loaded the next chapter. Until the two
 * agree the attempt is left blank, rather than showing the old chapter's count on the
 * new one. Chapters are compared by title, letters only, with any "(Lloyd)"-style
 * suffix dropped: "Chapter 28 — Battle before Dawn" matches "Battle before Dawn".
 */
const letters = (s) => String(s ?? "").toLowerCase().replace(/[^a-z]/g, "");

async function refreshRunState() {
  let rs = null;
  try {
    // A hand edit in Notepad can leave a byte-order mark, which JSON.parse refuses.
    rs = JSON.parse((await readFile(join(await playthroughDir(), "run_state.json"), "utf8")).replace(/^\uFEFF/, ""));
  } catch {
    /* missing or mid-write: keep what we had */
    return;
  }
  const title = letters(String(state.chapter.title ?? "").replace(/\s*\(.*$/, ""));
  const sameChapter = !title || letters(rs.current_chapter).includes(title);
  const attempt = Number.isInteger(rs.attempts) && rs.attempts > 0 && sameChapter ? rs.attempts : null;
  const mode = observerLive ? state.mode : typeof rs.mode === "string" ? rs.mode : null;
  if (attempt === state.attempt && mode === state.mode) return;
  state.attempt = attempt;
  state.mode = mode;
  dirty = true;
}

// ---------------------------------------------------------------- transcript feed

/**
 * Vision runs make no fe7_* calls, so there is no run log and no `reason` to show.
 * What they do have is the agent's running commentary: the text it writes between
 * tool calls ("Dart is on 17 HP with no Vulnerary... New plan: Oswin rescues Ninian").
 * run.sh streams each session to sessions/sNN.jsonl as it goes, so the newest one is
 * tailed and every assistant text block becomes a feed line. Used only while the
 * playthrough has no run log (OVERLAY_FEED=transcript or =log forces one or the other).
 * Starting mid-session reads just the last TRANSCRIPT_TAIL bytes: screenshots make
 * these files tens of megabytes.
 */
const FEED_MODE = process.env.OVERLAY_FEED || "auto";
const TRANSCRIPT_TAIL = 8 * 1024 * 1024;
const TRANSCRIPT_LINE_MAX = 280;
let transcript = null; // { path, offset, buffer, partial }
const seenText = new Set();

function useTranscript() {
  return FEED_MODE === "transcript" || (FEED_MODE === "auto" && !current);
}

async function newestTranscript() {
  try {
    const dir = join(await playthroughDir(), "sessions");
    const files = (await readdir(dir)).filter((f) => /^s\d+\.jsonl$/.test(f));
    if (!files.length) return null;
    files.sort((a, b) => Number(a.slice(1, -6)) - Number(b.slice(1, -6)));
    return join(dir, files[files.length - 1]);
  } catch {
    return null;
  }
}

/** One assistant text block -> one feed line, or null if it is not narration. */
function narrationLine(text) {
  if (/PLAYTHROUGH_RESULT/.test(text)) return null;
  let s = text
    .split(/\r?\n/)
    .map((l) => l.replace(/^[\s>*`_#-]*(?:(?:PLAN|ACTION)\b[*`_:]*)?\s*/, ""))
    .join(" ")
    .replace(/[*`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!s) return null;
  if (s.length > TRANSCRIPT_LINE_MAX) s = s.slice(0, TRANSCRIPT_LINE_MAX).replace(/\s+\S*$/, "") + "…";
  return s;
}

/**
 * The vision runbook asks for a stream_commentary call at the start of every player turn:
 * the agent's thoughts on the chapter for viewers, as fe7_end_turn's `commentary` was in
 * tool runs. The tool does nothing itself; its `text` is read here, from the call in the
 * transcript. Runs before 2026-12-28 wrote a message starting `COMMENTARY:` instead, which
 * is still understood. Either is drawn as a gold bubble tagged with
 * the turn, which comes from the observer (the transcript has no turn of its own) and is
 * left off for lines read back from before the server started. Upper case only, at the
 * start of a line, so prose that merely mentions commentary is not caught. Any text
 * before the marker in the same message is still an ordinary feed line.
 */
const COMMENTARY_RE = /^[\s>*`_#-]*COMMENTARY\b[*`_]*\s*:?[*`_]*\s*/m;
const COMMENTARY_MAX = 500; // the runbook's limit; anything longer is cut, not refused

function commentaryText(text) {
  let s = text.replace(/[*`]/g, "").replace(/\s+/g, " ").trim();
  if (s.length > COMMENTARY_MAX) s = s.slice(0, COMMENTARY_MAX).replace(/\s+\S*$/, "") + "…";
  return s;
}

function currentTurn() {
  if (transcript?.backlog || !observerLive) return null;
  const t = Number(observer?.turn);
  return Number.isFinite(t) && t > 0 ? t : null;
}

const COMMENTARY_TOOL_RE = /(?:^|__)stream_commentary$/;

/** A stream_commentary call, from either harness, becomes a gold bubble. */
function ingestCommentaryCall(id, args) {
  if (transcript) transcript.commentaryTool = true;
  if (typeof args?.text !== "string") return;
  const key = (id || "") + "\u0000commentary\u0000" + args.text;
  if (seenText.has(key)) return;
  if (seenText.size > 5000) seenText.clear();
  seenText.add(key);
  const c = commentaryText(args.text);
  if (!c) return;
  pushFeed(new Date().toISOString(), "stream_commentary", c, "commentary", currentTurn());
  dirty = true;
}

/**
 * On Fable 5.x and Opus 5.5 / 5.6, what the model writes between tool calls mostly comes back
 * as a `thinking` block with a one- or two-sentence summary in it, not as a text block (the
 * API calls these progress updates; its reasoning blocks arrive empty). They are notes for
 * the person watching and do not repeat the text blocks, so every one is shown.
 *
 * In a session that has the stream_commentary tool they are ordinary feed lines. In one that
 * does not, they are where its per-turn commentary ended up, about one a turn, so they are
 * drawn as commentary. Display only: nothing here goes back to the agent.
 */
function ingestThinking(msg, block) {
  const t = typeof block.thinking === "string" ? block.thinking.trim() : "";
  if (!t) return; // most blocks carry only a signature
  const key = (msg.id || "") + "\u0000thinking\u0000" + t;
  if (seenText.has(key)) return;
  if (seenText.size > 5000) seenText.clear();
  seenText.add(key);
  const now = new Date().toISOString();
  if (transcript?.commentaryTool) {
    const line = narrationLine(t);
    if (line) pushFeed(now, "thinking", line);
  } else {
    const c = commentaryText(t);
    if (c) pushFeed(now, "thinking", c, "commentary", currentTurn());
  }
  dirty = true;
}

function ingestTranscript(rec) {
  let msg;
  if (rec?.type === "system" && rec.subtype === "init") {
    // The session's own tool list says whether it has the commentary tool. A session joined
    // part-way through never shows this record; its first call to the tool settles it then.
    if (transcript && rec.tools?.some?.((n) => COMMENTARY_TOOL_RE.test(n))) transcript.commentaryTool = true;
    return;
  }
  if (rec?.type === "item.completed" && rec.item?.type === "mcp_tool_call") {
    if (COMMENTARY_TOOL_RE.test(rec.item.tool)) ingestCommentaryCall(rec.item.id, rec.item.arguments);
    return;
  }
  if (rec?.type === "assistant") {
    msg = rec.message || {};
  } else if (rec?.type === "item.completed" && rec.item?.type === "agent_message") {
    msg = { id: rec.item.id, content: [{ type: "text", text: rec.item.text }] };
  } else {
    return;
  }
  for (const block of msg.content || []) {
    if (block?.type === "thinking") {
      ingestThinking(msg, block);
      continue;
    }
    if (block?.type === "tool_use" && COMMENTARY_TOOL_RE.test(block.name)) {
      ingestCommentaryCall(block.id, block.input);
      continue;
    }
    if (block?.type !== "text" || typeof block.text !== "string") continue;
    const key = (msg.id || "") + "\u0000" + block.text;
    if (seenText.has(key)) continue;
    if (seenText.size > 5000) seenText.clear();
    seenText.add(key);
    const now = new Date().toISOString();
    const m = COMMENTARY_RE.exec(block.text);
    const line = narrationLine(m ? block.text.slice(0, m.index) : block.text);
    if (line) {
      pushFeed(now, "narration", line);
      dirty = true;
    }
    if (m) {
      const c = commentaryText(block.text.slice(m.index + m[0].length));
      if (c && !/PLAYTHROUGH_RESULT/.test(c)) {
        pushFeed(now, "narration", c, "commentary", currentTurn());
        dirty = true;
      }
    }
  }
}

async function pumpTranscript() {
  if (!useTranscript()) return;
  const newest = await newestTranscript();
  if (!newest) return;
  if (newest !== transcript?.path) {
    // The first file this process sees may be mid-session and huge: start near its end.
    // A later one is a new session, so read it whole.
    let offset = 0;
    if (!transcript) {
      try {
        offset = Math.max(0, (await stat(newest)).size - TRANSCRIPT_TAIL);
      } catch {
        return;
      }
    }
    console.log("narration from " + newest);
    transcript = { path: newest, offset, buffer: "", partial: offset > 0, backlog: offset > 0 };
  }
  let size;
  try {
    size = (await stat(transcript.path)).size;
  } catch {
    return;
  }
  if (size < transcript.offset) transcript.offset = 0;
  if (size === transcript.offset) return;
  const fh = await open(transcript.path, "r");
  try {
    const len = size - transcript.offset;
    const buf = Buffer.alloc(len);
    await fh.read(buf, 0, len, transcript.offset);
    transcript.offset = size;
    transcript.buffer += buf.toString("utf8");
  } finally {
    await fh.close();
  }
  const lines = transcript.buffer.split("\n");
  transcript.buffer = lines.pop() ?? "";
  if (transcript.partial) {
    lines.shift(); // started mid-line
    transcript.partial = false;
  }
  for (const line of lines) {
    try {
      ingestTranscript(JSON.parse(line));
    } catch {
      /* not JSON (stderr shares the file) */
    }
  }
  transcript.backlog = false; // from here on, lines arrive as they are written
}

// ---------------------------------------------------------------- tailing

let current = null; // { path, offset, buffer }

async function newestLog() {
  try {
    const RUNS_DIR = await runsDir();
    const files = (await readdir(RUNS_DIR)).filter((f) => /^playthrough-.*\.jsonl$/.test(f));
    if (!files.length) return null;
    const stamped = await Promise.all(
      files.map(async (f) => ({ f, mtime: (await stat(join(RUNS_DIR, f))).mtimeMs })),
    );
    stamped.sort((a, b) => b.mtime - a.mtime);
    return join(RUNS_DIR, stamped[0].f);
  } catch {
    return null;
  }
}

/**
 * Attach to a log and replay it from the top, so starting the overlay mid-chapter
 * shows the chapter already in progress rather than an empty panel.
 */
function attach(path) {
  console.log("tailing " + path);
  current = { path, offset: 0, buffer: "" };
  state.source = path;
  state.units = [];
  state.feed = [];
  observerSig = null; // a live observer puts the roster straight back
  dirty = true;
}

async function pump() {
  if (!current) return;
  let size;
  try {
    size = (await stat(current.path)).size;
  } catch {
    return;
  }

  if (size < current.offset) {
    current.offset = 0;
    current.buffer = "";
  }
  if (size === current.offset) return;

  const fh = await open(current.path, "r");
  try {
    const len = size - current.offset;
    const buf = Buffer.alloc(len);
    await fh.read(buf, 0, len, current.offset);
    current.offset = size;
    current.buffer += buf.toString("utf8");
  } finally {
    await fh.close();
  }

  const lines = current.buffer.split("\n");
  current.buffer = lines.pop() ?? ""; // keep the partial trailing line
  for (const line of lines) {
    const s = line.trim();
    if (!s) continue;
    try {
      ingest(JSON.parse(s));
    } catch {
      /* a half-flushed line; the next pass picks it up */
    }
  }
}

async function rescan() {
  const newest = await newestLog();
  if (newest && newest !== current?.path) attach(newest);
  await refreshObserver();
  await refreshChapter();
  await refreshRoster();
  await refreshRunState();
}

// ---------------------------------------------------------------- serving

const clients = new Set();

function broadcast() {
  const payload = "data: " + JSON.stringify(state) + "\n\n";
  for (const res of clients) {
    try {
      res.write(payload);
    } catch {
      clients.delete(res);
    }
  }
}

/**
 * Commentary read aloud (speech.mjs). Sent as its own `speak` event, not as part of the state,
 * so a page that connects or reconnects never plays something that has already been said.
 */
const speech = startSpeech((clip) => {
  for (const res of clients) res.write("event: speak\ndata: " + JSON.stringify(clip) + "\n\n");
});
process.on("exit", () => speech.stop());

const MIME = {
  ".wav": "audio/wav",
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");

  if (url.pathname === "/events") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    res.write("data: " + JSON.stringify(state) + "\n\n");
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }

  // One-shot snapshot. Handy for debugging, and it lets the page render without
  // holding a stream open, which is what ?once uses.
  if (url.pathname === "/state") {
    res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify(state));
    return;
  }

  // Everything else comes from public/. No traversal: resolve, then check the prefix.
  const rel = url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
  const root = rel.startsWith("/speech/") ? SPEECH_DIR : PUBLIC_DIR;
  const file = join(root, root === SPEECH_DIR ? rel.slice("/speech".length) : rel);
  if (!file.startsWith(root)) {
    res.writeHead(403).end("no");
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, {
      "Content-Type": MIME[extname(file).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(body);
  } catch {
    res.writeHead(404).end("not found");
  }
});

// ---------------------------------------------------------------- observer process

/**
 * Starts observer.mjs as a child so that running the overlay is one command. Its
 * output is relayed with an [observer] prefix, and it is restarted 5 s after it dies.
 * Skipped for a replay (OVERLAY_RUNS_DIR), where the game is not what is being shown,
 * and with OVERLAY_OBSERVER=0. If an observer is already running (started by hand),
 * the child exits with code 3 and the server checks again every 30 s, so one always
 * takes over when the other stops. The child is a separate process: if it crashes or
 * the bridge is down, the page carries on regardless.
 */
let observerChild = null;
let shuttingDown = false;
let observerWaiting = false;

function relay(stream, out) {
  let buf = "";
  stream.on("data", (d) => {
    buf += d;
    const lines = buf.split(/\r?\n/);
    buf = lines.pop() ?? "";
    for (const l of lines) out.write("[observer] " + l + "\n");
  });
}

function startObserver() {
  if (shuttingDown) return;
  const child = spawn(process.execPath, [join(HERE, "observer.mjs")], {
    stdio: ["pipe", "pipe", "pipe"],
    env: { ...process.env, OBSERVER_PARENT_PIPE: "1" },
  });
  observerChild = child;
  relay(child.stdout, process.stdout);
  relay(child.stderr, process.stderr);
  child.on("exit", (code, signal) => {
    observerChild = null;
    if (shuttingDown) return;
    if (code === 3) {
      if (!observerWaiting) console.log("[observer] one is already running outside the server; checking again every 30 s");
      observerWaiting = true;
      setTimeout(startObserver, 30000);
      return;
    }
    observerWaiting = false;
    console.warn(`[observer] exited (${signal ?? "code " + code}); restarting in 5 s`);
    setTimeout(startObserver, 5000);
  });
}

if (process.env.OVERLAY_OBSERVER !== "0" && !process.env.OVERLAY_RUNS_DIR) {
  startObserver();
  const stop = () => {
    shuttingDown = true;
    observerChild?.kill();
  };
  process.on("exit", stop);
  for (const sig of ["SIGINT", "SIGTERM", "SIGBREAK"]) process.on(sig, () => process.exit(0));
}

await loadNames();
await rescan();
await pump();
await pumpTranscript();
live = true;

setInterval(() => {
  pump().catch(() => {});
  pumpTranscript().catch(() => {});
}, POLL_MS);
setInterval(() => {
  refreshObserver().catch(() => {});
}, 1000);
setInterval(() => {
  rescan().catch(() => {});
}, RESCAN_MS);
setInterval(() => {
  if (dirty) {
    dirty = false;
    broadcast();
  }
}, POLL_MS);

server.listen(PORT, "127.0.0.1", async () => {
  console.log("overlay on http://localhost:" + PORT + "  (point an OBS Browser Source at it)");
  console.log("watching " + (await runsDir()));
});
