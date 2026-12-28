/**
 * Reads the agent's commentary aloud. server.mjs calls say() for each new commentary bubble;
 * tts/speak.py (a child process, kept running so the model loads once) writes a WAV into
 * overlay/.speech/, and onReady gets its URL to pass to the page, which plays it.
 *
 * Optional in every way: without tts/.venv (see tts/setup.sh), with OVERLAY_TTS=0, or if the
 * child keeps dying, the overlay is simply silent.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const SPEECH_DIR = join(HERE, ".speech");
const SLOTS = 12; // WAV files are reused in turn, so the folder never grows
const MAX_WAITING = 2; // older unspoken lines are dropped: late commentary is worse than none
const MAX_CRASHES = 3;

const python = ["Scripts/python.exe", "bin/python"].map((p) => join(HERE, "tts", ".venv", p)).find(existsSync);

export function startSpeech(onReady) {
  if (process.env.OVERLAY_TTS === "0") return { say() {}, stop() {} };
  if (!python) {
    console.log("speech off: no voices installed (bash overlay/tts/setup.sh)");
    return { say() {}, stop() {} };
  }
  mkdirSync(SPEECH_DIR, { recursive: true });
  let child = null;
  let busy = null; // the job the child is working on
  let crashes = 0;
  let stopped = false;
  const waiting = [];

  function launch() {
    child = spawn(python, [join(HERE, "tts", "speak.py")], { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
    let buf = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (d) => {
      buf += d;
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const l of lines) finished(JSON.parse(l));
    });
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (d) => process.stderr.write("[speech] " + d));
    child.stdin.on("error", () => {}); // the exit handler deals with a dead child
    child.on("error", (e) => console.warn("[speech] could not start: " + e.message));
    child.on("close", (code) => {
      child = null;
      busy = null;
      if (stopped) return;
      crashes++;
      console.warn(`[speech] stopped (code ${code})` + (crashes >= MAX_CRASHES ? "; giving up, the overlay stays silent" : ""));
      next();
    });
  }

  function next() {
    if (stopped || busy || !waiting.length || crashes >= MAX_CRASHES) return;
    if (!child) launch();
    busy = waiting.shift();
    child.stdin.write(JSON.stringify({ id: busy.id, text: busy.text, out: join(SPEECH_DIR, busy.id % SLOTS + ".wav") }) + "\n");
  }

  function finished(reply) {
    const job = busy;
    busy = null;
    if (reply.ok) {
      crashes = 0;
      console.log(`[speech] line ${reply.id}: ${reply.seconds}s of audio, ready in ${((Date.now() - job.at) / 1000).toFixed(1)}s`);
      onReady({ id: reply.id, url: `/speech/${reply.id % SLOTS}.wav?v=${reply.id}-${job.at}` });
    } else {
      console.warn("[speech] " + reply.error);
    }
    next();
  }

  return {
    say(id, text) {
      waiting.push({ id, text, at: Date.now() });
      while (waiting.length > MAX_WAITING) waiting.shift();
      next();
    },
    stop() {
      stopped = true;
      child?.kill();
    },
  };
}
