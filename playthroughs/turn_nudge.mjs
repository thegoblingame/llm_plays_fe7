#!/usr/bin/env node
/**
 * PostToolUse hook for vision sessions: once per player turn, reminds the agent to call
 * stream_commentary, the tool that puts its thoughts on the stream overlay.
 *
 * run.sh installs it (vision runs whose runbook asks for stream_commentary) on mcp__mgba__mgba_press_sequence. After each press
 * it reads the overlay observer's file (overlay/.observer/<playthrough>.json, written from
 * game memory once a second). The first time it sees a player phase whose chapter/turn it
 * has not reminded about yet, it adds one line to the model's context. Every other time it
 * prints nothing.
 *
 * What the agent learns from it: only that a new player phase has begun, which the game's
 * own "Player Phase" banner shows anyway. The line carries no turn number, HP or anything
 * else from memory.
 *
 * Environment (set by run.sh):
 *   NUDGE_OBSERVER_FILE  the observer file for this playthrough
 *   NUDGE_STATE_FILE     where the last reminded chapter/turn is kept (outside the
 *                        playthrough folder, like the observer file)
 * Without a fresh observer file (overlay not running, mGBA closed) it stays silent. Any
 * error also means silence: a reminder is never worth breaking a session over.
 */
import { readFileSync, writeFileSync } from "node:fs";

const OBSERVER_FILE = process.env.NUDGE_OBSERVER_FILE;
const STATE_FILE = process.env.NUDGE_STATE_FILE;
const FRESH_MS = 15000; // the observer writes every second; older means it is not running
const PLAYER_PHASE = 0x00;

const MESSAGE =
  "A new player phase has begun. Before you move anything this turn, call " +
  "stream_commentary (see \"Commentary for the stream\" in the runbook).";

function main() {
  if (!OBSERVER_FILE || !STATE_FILE) return;
  const o = JSON.parse(readFileSync(OBSERVER_FILE, "utf8").replace(/^﻿/, ""));
  if (!(Date.now() - Date.parse(o.updatedAt) < FRESH_MS)) return;
  if (o.phase !== PLAYER_PHASE || !(Number(o.turn) > 0)) return;
  const key = `${o.chapter?.index ?? "?"}:${o.turn}`;
  let last = null;
  try {
    last = JSON.parse(readFileSync(STATE_FILE, "utf8")).key;
  } catch {
    /* first reminder of the run */
  }
  if (last === key) return;
  writeFileSync(STATE_FILE, JSON.stringify({ key, at: new Date().toISOString() }) + "\n");
  process.stdout.write(
    JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: MESSAGE } }),
  );
}

try {
  main();
} catch {
  /* silent */
}
process.exit(0);
