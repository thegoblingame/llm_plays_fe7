#!/usr/bin/env node
/**
 * Overlay observer: reads the game's memory over the mGBA bridge and writes what the
 * overlay draws, so that no agent has to keep those lists by hand.
 *
 *   node overlay/server.mjs            starts it (see the README); or run it by hand:
 *   node overlay/observer.mjs
 *
 * Once a second it reads the chapter index, the mode, the phase and turn and the player
 * array, using the same decoding as fe7_state (mcp-mgba/dist/fe7.js). From that it
 * works out:
 *
 *   units        deployed, living player units with level and HP (the roster strip)
 *   dead         every player unit whose state flag bit 2 is set, in the order they fell
 *   unrecruited  recruits of chapters already cleared who never joined (the milk carton)
 *   chapter      the chapter being played, from the game's own chapter index
 *
 * and writes them to overlay/.observer/<playthrough folder name>.json, which server.mjs
 * reads. The file is deliberately NOT in the playthrough folder: the agent reads that
 * folder, and in a vision run it must not find a list of who it was supposed to recruit.
 *
 * In Lyn mode (mode byte 1) it writes the roster and chapter only: Lyn's-tale deaths do not carry into the
 * main story, so the dead and unrecruited lists are only kept in Eliwood and Hector mode.
 *
 * It only reads memory: no presses, no writes, no save states. The bridge takes more
 * than one client, so it runs beside the agent's MCP server without disturbing it.
 *
 * DEATHS. The game keeps a dead unit in the player array with state bit 2 (0x04) set.
 * Between chapters its HP is refilled, so HP 0 alone misses everyone who died in an
 * earlier chapter (seen live on a Ch.28 save: ch13 Erk at 23/23 with flags 0x0020000D).
 * Because the observer reads the array rather than keeping a tally, a lost attempt
 * undoes itself: Restart Chapter reloads the array and the fallen are alive again.
 *
 * RECRUITS. The data is overlay/recruits.json (OBSERVER_RECRUITS for another file),
 * hand-written per mode and chapter, read fresh whenever it changes. A recruit counts as
 * missed once the game has moved past its chapter (or past the chapter named in
 * `late_joins`) and no unit with that character's ID is anywhere in the player array,
 * dead or alive, deployed or not, unless the player has the other half of an
 * `only_one_of` pair. It is re-worked every poll, so someone who turns up late drops
 * off the carton again. Only chapters the observer has seen played (or that
 * run_state.json lists as done) are judged, so a gaiden that never happened costs
 * nothing. The file lives outside the playthrough folder, which the agent reads.
 *
 * Environment: MGBA_PORT (8765), OVERLAY_PLAYTHROUGH_DIR (else the newest playthrough
 * folder, re-checked every poll), OBSERVER_POLL_MS (1000), OBSERVER_RECRUITS,
 * OBSERVER_MCP_DIST (else ../mcp-mgba/dist next to llm_plays_fe7).
 */
import { readdir, readFile, writeFile, rename, mkdir, stat } from "node:fs/promises";
import { createServer } from "node:net";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(HERE); // llm_plays_fe7
const PLAYTHROUGHS_DIR = join(ROOT, "playthroughs");
const OUT_DIR = join(HERE, ".observer");
const DIST = resolve(process.env.OBSERVER_MCP_DIST ?? join(ROOT, "..", "mcp-mgba", "dist"));
const RECRUITS_FILE = process.env.OBSERVER_RECRUITS ?? join(HERE, "recruits.json");
const POLL_MS = Number(process.env.OBSERVER_POLL_MS || 1000);
const PORT = Number(process.env.MGBA_PORT || 8765);

const { MgbaClient } = await import(pathToFileURL(join(DIST, "mgba.js")).href);
const fe7 = await import(pathToFileURL(join(DIST, "fe7.js")).href);

// Chapter state bits (0x0202BC0C) bit 6: Hard mode. Read 0x40 on a Hector Hard Ch.11 save and
// 0x01 on a Hector Normal Ch.28 save once its map was up (RAM.md, "Difficulty"). 0x10 is the
// prep screen and comes and goes; this one stays put for the whole save.
const HARD_BIT = 0x40;
const DEAD_BIT = 0x04; // unit state +0x0C bit 2, FE8's US_DEAD; see the header
const LORDS = new Set([0x01, 0x02, 0x03, 0x2d]); // Eliwood, Hector, Lyn (tale), Lyn (main)
const MODES = { 1: "lyn", 2: "eliwood", 3: "hector" };

/**
 * The game's chapter index (0x0202BC06) in story order. Numbers follow the strategy
 * templates (Hector-mode numbering in the main story, as run_state.json headings do).
 * Indices 0x07-0x0B, 0x11-0x2E come from scripts/build_required_units.py; 0x00-0x06 and
 * 0x0C-0x10 are counted from them. The same map has the same index in both modes.
 */
const CHAPTERS = {
  0x00: ["Prologue", "A Girl from the Plains"],
  0x01: ["1", "Footsteps of Fate"],
  0x02: ["2", "Sword of Spirits"],
  0x03: ["3", "Band of Mercenaries"],
  0x04: ["4", "In Occupation's Shadow"],
  0x05: ["5", "Beyond the Borders"],
  0x06: ["6", "Blood of Pride"],
  0x07: ["7", "Siblings Abroad"],
  0x08: ["7x", "The Black Shadow"],
  0x09: ["8", "Vortex of Strategy"],
  0x0a: ["9", "A Grim Reunion"],
  0x0b: ["10", "The Distant Plains"],
  0x0c: ["11", "Taking Leave"],
  0x0d: ["11", "Another Journey"],
  0x0e: ["12", "Birds of a Feather"],
  0x0f: ["13", "In Search of Truth"],
  0x10: ["13x", "The Peddler Merlinus"],
  0x11: ["14", "False Friends"],
  0x12: ["15", "Talons Alight"],
  0x13: ["16", "Noble Lady of Caelin"],
  0x14: ["17", "Whereabouts Unknown"],
  0x15: ["17x", "The Port of Badon"],
  0x16: ["18", "Pirate Ship"],
  0x17: ["19", "The Dread Isle"],
  0x18: ["19x", "Imprisoner of Magic"],
  0x19: ["19xx", "A Glimpse in Time"],
  0x1a: ["20", "Dragon's Gate"],
  0x1b: ["21", "New Resolve"],
  0x1c: ["22", "Kinship's Bond"],
  0x1d: ["23", "Living Legend"],
  0x1e: ["23x", "Genesis"],
  0x1f: ["24", "Four-Fanged Offense", "lloyd"],
  0x20: ["24", "Four-Fanged Offense", "linus"],
  0x21: ["25", "Crazed Beast"],
  0x22: ["26", "Unfulfilled Heart"],
  0x23: ["27", "Pale Flower of Darkness", "kenneth"],
  0x24: ["27", "Pale Flower of Darkness", "jerme"],
  0x25: ["28", "Battle before Dawn"],
  0x26: ["28x", "Night of Farewells"],
  0x27: ["29", "Cog of Destiny"],
  0x28: ["30", "Valorous Roland"],
  0x29: ["30", "The Berserker"],
  0x2a: ["31", "Sands of Time"],
  0x2b: ["31x", "Battle Preparations"],
  0x2c: ["32", "Victory or Death"],
  0x2d: ["32x", "The Value of Life"],
  0x2e: ["Final", "Light"],
};
const MAX_INDEX = 0x2f; // Light has two parts; anything above this is not a chapter

const norm = (s) => String(s).toLowerCase().replace(/[^a-z]/g, "");
const hex2 = (n) => n.toString(16).toUpperCase().padStart(2, "0");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function chapterInfo(idx) {
  const c = CHAPTERS[idx];
  if (!c) return { index: idx, num: null, title: null };
  return { index: idx, num: c[0], title: c[1] + (c[2] ? ` (${c[2][0].toUpperCase()}${c[2].slice(1)})` : "") };
}

/** "Chapter 24 — Four-Fanged Offense (24a ...)" -> the indices it can be. */
function indicesForHeading(heading) {
  const title = String(heading).split(/\s+—\s+/).slice(1).join(" — ").replace(/\s*\(.*$/, "");
  if (!title) return [];
  const want = norm(title);
  return Object.entries(CHAPTERS).filter(([, c]) => norm(c[1]) === want).map(([i]) => Number(i));
}

// ---------------------------------------------------------------- names

let byChar = {}; // "2D" -> { name, portrait }
async function loadNames() {
  try {
    byChar = JSON.parse(await readFile(join(HERE, "names.json"), "utf8")).byChar ?? {};
  } catch (e) {
    console.warn("names.json unreadable; units will show as chNN:", e.message);
  }
}
const nameOf = (id) => byChar[hex2(id)] ?? { name: "ch" + hex2(id), portrait: null };
/** Every character ID whose name is `name` (Lyn, Kent, Wil, ... have two). */
const idsFor = (name) =>
  Object.entries(byChar).filter(([, v]) => norm(v?.name) === norm(name)).map(([k]) => parseInt(k, 16));
function displayFor(name) {
  const id = idsFor(name)[0];
  if (id != null) return nameOf(id);
  const pretty = name.charAt(0).toUpperCase() + name.slice(1);
  return { name: pretty, portrait: norm(name) + ".png" };
}

// ---------------------------------------------------------------- recruits

let recruits = []; // { mode, index, name, oneOf: [names], lateIdx: number|null }
let recruitsMtime = 0;

/** "Four-Fanged Offense" (+ version "linus") -> the chapter indices it names. */
function indicesForTitle(title, version) {
  const want = norm(title);
  return Object.entries(CHAPTERS)
    .filter(([, c]) => norm(c[1]) === want && (!version || c[2] === String(version).toLowerCase()))
    .map(([i]) => Number(i));
}

/**
 * overlay/recruits.json, hand-written: per mode, per chapter (by in-game title), the
 * units who can be missed for good there. See the README for the shape. Anything that
 * does not resolve (a title with no chapter index, a name not in names.json) is
 * reported on the console and left out rather than guessed at.
 */
function parseRecruits(raw) {
  const data = JSON.parse(raw);
  const out = [];
  const problems = [];
  for (const mode of ["eliwood", "hector"]) {
    for (const entry of data[mode] ?? []) {
      const indices = indicesForTitle(entry.chapter ?? "", entry.version);
      // No "version" on a split chapter (24, 27) means the recruit is on both maps.
      if (!indices.length) {
        problems.push(`${mode} "${entry.chapter}"${entry.version ? ` (${entry.version})` : ""}: no chapter with that title`);
        continue;
      }
      for (const name of entry.recruits ?? []) {
        if (!idsFor(name).length) {
          problems.push(`${mode} "${entry.chapter}": ${name} is not in names.json`);
          continue;
        }
        let lateIdx = null;
        const late = entry.late_joins?.[name];
        if (late) {
          // "Night of Farewells or Cog of Destiny": judge once the last of them is over.
          const ix = String(late).split(/\s+or\s+/i).flatMap((t) => indicesForTitle(t));
          if (ix.length) lateIdx = Math.max(...ix);
          else problems.push(`${mode} "${entry.chapter}": late_joins ${name} -> "${late}" names no chapter`);
        }
        const oneOf = (entry.only_one_of ?? []).some((n) => norm(n) === norm(name)) ? entry.only_one_of : [];
        for (const index of indices) out.push({ mode, index, name, oneOf, lateIdx });
      }
    }
  }
  return { out, problems };
}

async function refreshRecruits() {
  try {
    const m = (await stat(RECRUITS_FILE)).mtimeMs;
    if (m === recruitsMtime) return;
    recruitsMtime = m;
    const { out, problems } = parseRecruits(await readFile(RECRUITS_FILE, "utf8"));
    recruits = out;
    console.log(`recruits: ${recruits.length} from ${RECRUITS_FILE}`);
    for (const p of problems) console.warn("  recruits.json: " + p);
  } catch (e) {
    if (recruitsMtime !== -1) console.warn("recruits.json unreadable; the carton stays empty:", e.message);
    recruitsMtime = -1;
    recruits = [];
  }
}

/** Recruits of every cleared chapter who are nowhere in the player array. */
function missedRecruits(seen, current, mode, rosterIds) {
  const has = (name) => idsFor(name).some((id) => rosterIds.has(id));
  const out = [];
  for (const r of [...recruits].sort((a, b) => a.index - b.index)) {
    if (r.mode !== mode || !seen.has(r.index) || r.index >= current) continue;
    if (r.lateIdx != null && current <= r.lateIdx) continue; // may still join
    if (has(r.name)) continue;
    // only_one_of: having the other one is not a miss, and missing both counts once
    // (as the first named), since only one of them could ever have joined.
    if (r.oneOf.length && (r.oneOf.some(has) || norm(r.oneOf[0]) !== norm(r.name))) continue;
    if (out.some((o) => norm(o.name) === norm(r.name))) continue;
    out.push({ ...displayFor(r.name), chapter: chapterInfo(r.index).num });
  }
  return out;
}

// ---------------------------------------------------------------- playthrough + output

async function playthroughDir() {
  if (process.env.OVERLAY_PLAYTHROUGH_DIR) return resolve(process.env.OVERLAY_PLAYTHROUGH_DIR);
  const entries = await readdir(PLAYTHROUGHS_DIR, { withFileTypes: true });
  const dirs = entries.filter((e) => e.isDirectory() && /^\d{4}-\d{2}-\d{2}_/.test(e.name)).map((e) => e.name).sort();
  if (!dirs.length) throw new Error("no playthrough folders in " + PLAYTHROUGHS_DIR);
  return join(PLAYTHROUGHS_DIR, dirs[dirs.length - 1]);
}

/** What survives a restart of the observer: which chapters were seen, and death order. */
let memo = null; // { dir, out, seen: Set<number>, deadOrder: number[] }

async function bindPlaythrough(dir) {
  const out = join(OUT_DIR, basename(dir) + ".json");
  const seen = new Set();
  let deadOrder = [];
  let seededDead = [];
  try {
    const prev = JSON.parse(await readFile(out, "utf8"));
    for (const h of prev.chaptersSeen ?? []) seen.add(parseInt(h, 16));
    deadOrder = (prev.deadOrder ?? []).map((h) => parseInt(h, 16));
  } catch {
    /* first time for this playthrough */
  }
  // run_state.json names the chapters already finished, which covers any the observer
  // was not running for. A heading that fits two indices (24, 27) is skipped: guessing
  // the wrong variant would put the other variant's recruit on the carton.
  try {
    const rs = JSON.parse(await readFile(join(dir, "run_state.json"), "utf8"));
    for (const c of rs.completed ?? []) {
      const ix = indicesForHeading(c?.chapter ?? "");
      if (ix.length === 1) seen.add(ix[0]);
    }
    seededDead = Array.isArray(rs.dead) ? rs.dead.filter((n) => typeof n === "string") : [];
  } catch {
    /* no run_state.json, or not readable: nothing to seed */
  }
  memo = { dir, out, seen, deadOrder, seededDead };
  console.log(`playthrough ${basename(dir)} -> ${out} (chapters seen: ${[...seen].map(hex2).join(" ") || "none"})`);
}

async function writeOut(payload) {
  await mkdir(OUT_DIR, { recursive: true });
  const body = JSON.stringify(payload, null, 2) + "\n";
  const tmp = memo.out + ".tmp";
  try {
    await writeFile(tmp, body, "utf8");
    await rename(tmp, memo.out);
  } catch {
    // Windows refuses the rename while the server has the file open; write in place
    // instead. The server keeps its last good copy if it catches a half-written one.
    await writeFile(memo.out, body, "utf8").catch(() => {});
  }
}

// ---------------------------------------------------------------- polling

let client = null;
let lastKey = null; // structural key of the previous good read, for the two-read check
let bridgeDown = false;
let lynMode = null; // last mode seen was Lyn (true) or not (false); null before the first read

async function readGame() {
  if (!client) client = new MgbaClient("127.0.0.1", PORT, { rpcTimeoutMs: 5000, connectTimeoutMs: 3000 });
  // gPlaySt+0x06..+0x0C: chapter index, phase, turn (u16), cursor x/y, chapter state bits
  const head = await client.call("read_range", { address: fe7.CHAPTER_INDEX_ADDR, length: 7 });
  const mode = await client.call("read8", { address: fe7.GAME_MODE_ADDR });
  const players = await fe7.readArray(client, fe7.A.playerArray);
  const hard = (head[6] & HARD_BIT) !== 0;
  return { index: head[0], phase: head[1], turn: head[2], mode, hard, players };
}

/** Title screens, cutscenes and loads leave the arrays empty or half-written. */
function sane(g) {
  return MODES[g.mode] && g.index <= MAX_INDEX && g.players.some((u) => LORDS.has(u.charId));
}

async function poll() {
  const dir = await playthroughDir();
  if (memo?.dir !== dir) await bindPlaythrough(dir);
  await refreshRecruits();

  let g;
  try {
    g = await readGame();
    if (bridgeDown) console.log("bridge back");
    bridgeDown = false;
  } catch (e) {
    if (!bridgeDown) console.warn(`bridge read failed on port ${PORT} (${e.message}); retrying`);
    bridgeDown = true;
    // Keep the client: it reopens a dropped connection by itself on the next call. Reconnecting
    // on every error leaked a socket inside mGBA each time (bridge.lua now releases them), and
    // at about 1,000 of them mGBA segfaulted (2026-12-21, twice, 20 minutes into a run).
    return;
  }
  // Lyn's tale gets the roster and the chapter only. Its deaths do not carry into Eliwood
  // or Hector mode (the cast rejoins whole) and it has no recruit table, so the stone and
  // the carton stay empty, and nothing from it goes into the death order or the chapters
  // seen that the main story is judged by.
  const lyn = g.mode === 1;
  if (lyn !== lynMode) {
    console.log(lyn ? "Lyn mode: roster and chapter only; no dead or unrecruited" : `${MODES[g.mode] ?? "mode " + g.mode}: observing everything`);
    lynMode = lyn;
  }
  if (!sane(g)) return;

  const isDead = (u) => (u.flags & DEAD_BIT) !== 0 || u.hp === 0;
  const deadNow = g.players.filter(isDead).map((u) => u.charId);
  const rosterIds = new Set(g.players.map((u) => u.charId));
  // Who is dead, who is in the party and which chapter it is only change once two reads
  // in a row agree, so a read that lands mid-load cannot flash a unit onto the stone.
  const key = JSON.stringify([g.mode, g.index, [...deadNow].sort(), [...rosterIds].sort()]);
  const settled = key === lastKey;
  lastKey = key;
  if (!settled) return;

  // Death order: keep the known order, drop the revived (a restarted chapter), append the
  // newly fallen. On first sight of a playthrough, order by run_state.json's list.
  let order = [];
  if (!lyn) {
    memo.seen.add(g.index);
    const deadSet = new Set(deadNow);
    order = memo.deadOrder.filter((id) => deadSet.has(id));
    const fresh = deadNow.filter((id) => !order.includes(id));
    if (!memo.deadOrder.length && memo.seededDead.length) {
      const rank = (id) => {
        const i = memo.seededDead.findIndex((n) => norm(n) === norm(nameOf(id).name));
        return i < 0 ? Infinity : i;
      };
      fresh.sort((a, b) => rank(a) - rank(b));
    }
    order = order.concat(fresh);
    if (fresh.length) for (const id of fresh) console.log(`fallen: ${nameOf(id).name} (ch${hex2(id)})`);
    memo.deadOrder = order;
  }

  const mode = MODES[g.mode];
  const units = g.players
    .filter((u) => u.deployed && !isDead(u))
    .map((u) => ({
      slot: u.slot,
      roster: hex2(u.roster),
      charId: hex2(u.charId),
      cls: hex2(u.classId & 0xff),
      ...nameOf(u.charId),
      level: u.level,
      hp: u.hp,
      maxHp: u.maxHp,
    }));

  await writeOut({
    _about: "Written by overlay/observer.mjs from game memory once a second; read by overlay/server.mjs. Do not edit: the next poll overwrites it.",
    playthrough: basename(memo.dir),
    updatedAt: new Date().toISOString(),
    mode,
    difficulty: g.hard ? "hard" : "normal",
    phase: g.phase,
    turn: g.turn,
    chapter: chapterInfo(g.index),
    units,
    dead: order.map((id) => ({ charId: hex2(id), ...nameOf(id) })),
    unrecruited: lyn ? [] : missedRecruits(memo.seen, g.index, mode, rosterIds),
    chaptersSeen: [...memo.seen].sort((a, b) => a - b).map((i) => "0x" + hex2(i)),
    deadOrder: memo.deadOrder.map(hex2),
  });
}

// One observer at a time: server.mjs starts one, and a second started by hand would
// fight it over the same file. The lock is a listening socket on 127.0.0.1, not a pid
// file: the OS frees the port the moment the process dies, however it dies, where a pid
// file outlives a hard kill and Windows soon hands its pid to some other process. Exit
// code 3 tells server.mjs to wait rather than restart.
const LOCK_PORT = Number(process.env.OBSERVER_LOCK_PORT || 8779);
await new Promise((resolve) => {
  const lock = createServer();
  lock.once("error", (e) => {
    if (e.code !== "EADDRINUSE") throw e;
    console.log(`another observer holds the lock (port ${LOCK_PORT}); exiting`);
    process.exit(3);
  });
  lock.listen(LOCK_PORT, "127.0.0.1", () => {
    lock.unref(); // the lock never keeps the process alive by itself
    resolve();
  });
});
for (const sig of ["SIGINT", "SIGTERM", "SIGBREAK"]) process.on(sig, () => process.exit(0));
// Started by server.mjs: its end of stdin closes when the server dies, however it dies
// (a hard kill skips the server's exit handler), so follow it out.
if (process.env.OBSERVER_PARENT_PIPE) {
  process.stdin.on("end", () => process.exit(0));
  process.stdin.on("error", () => process.exit(0));
  process.stdin.resume();
}

await loadNames();
console.log(`observer: bridge 127.0.0.1:${PORT}, poll ${POLL_MS}ms, writing to ${OUT_DIR}`);
for (;;) {
  const t = Date.now();
  await poll().catch((e) => console.warn("poll failed:", e.message));
  await sleep(Math.max(100, POLL_MS - (Date.now() - t)));
}
