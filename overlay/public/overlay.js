/*
 * Renders whatever the server last knew. Deliberately dumb: no state of its own
 * beyond "what did I draw last time", so a reconnect repaints correctly.
 *
 * EventSource reconnects on its own, and we keep the last painted frame on
 * screen when the connection drops. A frozen panel reads as fine on stream; a
 * panel that blanks reads as broken.
 */

const el = {
  roster: document.getElementById("roster"),
  feed: document.getElementById("feed"),
  status: document.getElementById("status"),
  statusChapter: document.getElementById("status-chapter"),
  statusRun: document.getElementById("status-run"),
  unrecruited: document.getElementById("unrecruited"),
  dead: document.getElementById("dead"),
  milk: document.getElementById("milk"),
  rip: document.getElementById("rip"),
};

// ------------------------------------------------------------ decorations

/*
 * milk.png and rip.png are drawn at their own pixel size and shape, read from the
 * files when the page loads, so resizing one in an image editor is all it takes
 * (then refresh the page, or the OBS source). The CSS still caps each to its space
 * (the carton to its strip, the stone to the gap between the strips), and the shape
 * holds when the cap bites. --milk-width / --rip-width and the CSS aspect ratios are
 * only what is used if a file cannot be read.
 */
function sizeDecoration(box, file, widthVar, tiles, axis) {
  const img = new Image();
  img.onload = () => {
    document.documentElement.style.setProperty(widthVar, img.naturalWidth + "px");
    box.style.aspectRatio = img.naturalWidth + " / " + img.naturalHeight;
    fitTiles(tiles, tiles.children.length, axis); // the tile box just changed size
  };
  img.src = file + "?v=" + Date.now(); // never a cached copy of an edited file
}

// ------------------------------------------------------------ roster

function hpClass(ratio) {
  if (ratio <= 0.25) return "bad";
  if (ratio <= 0.5) return "warn";
  return "";
}

function portraitNode(unit) {
  if (unit.portrait) {
    const img = document.createElement("img");
    img.className = "portrait";
    img.src = "/portraits/" + unit.portrait;
    img.alt = unit.name;
    // No portrait file yet: fall back rather than showing a broken image.
    img.addEventListener(
      "error",
      () => img.replaceWith(placeholderNode(unit)),
      { once: true },
    );
    return img;
  }
  return placeholderNode(unit);
}

function placeholderNode(unit) {
  const div = document.createElement("div");
  div.className = "portrait placeholder";
  const named = unit.name && !/^(?:cls|ch)[0-9A-F]{2}$/.test(unit.name);
  div.textContent = named ? unit.name.slice(0, 2) : unit.charId || unit.cls;
  div.title = (unit.charId ? "ch" + unit.charId + " " : "") + "cls" + unit.cls;
  return div;
}

/*
 * Shrink the rows just enough that the whole army fits the column.
 *
 * The roster owns a fixed-height column, so its height does not depend on what
 * we put in it and there is no feedback loop: measure once after rendering,
 * work out how much room each row may have, and scale the portrait and the type
 * to match. Nothing shrinks while the army still fits -- with 80px portraits
 * that means no change until about twelve units, and the threshold moves on its
 * own if --portrait-size changes.
 */
const MIN_PORTRAIT = 24; // below this a face is not worth drawing
const MIN_SCALE = 0.6; // below this the names stop being readable on stream

function fitRoster(count) {
  if (!count) return;
  const cs = getComputedStyle(el.roster);
  const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  const gap = parseFloat(cs.rowGap) || 0;
  const avail = el.roster.clientHeight - padY - gap * (count - 1);
  if (!(avail > 0)) return;

  const base =
    parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue("--portrait-size"),
    ) || 80;

  // .unit's own vertical padding, which every row pays on top of its content.
  const rowPad = 6;
  const perRow = avail / count - rowPad;

  const portrait = Math.max(MIN_PORTRAIT, Math.min(base, Math.floor(perRow)));
  const scale = Math.max(MIN_SCALE, Math.min(1, portrait / base));

  el.roster.style.setProperty("--portrait-size", portrait + "px");
  el.roster.style.setProperty("--row-scale", scale.toFixed(3));
}

function renderRoster(units) {
  el.roster.replaceChildren();

  if (!units || !units.length) {
    el.roster.style.removeProperty("--portrait-size");
    el.roster.style.removeProperty("--row-scale");
    const p = document.createElement("div");
    p.className = "empty";
    p.textContent = "waiting for the next fe7_state…";
    el.roster.append(p);
    return;
  }

  for (const u of units) {
    const row = document.createElement("div");
    row.className = "unit";

    const body = document.createElement("div");
    body.className = "unit-body";

    const name = document.createElement("span");
    name.className = "unit-name";
    name.textContent = u.name;

    const lv = document.createElement("span");
    lv.className = "unit-lv";
    lv.textContent = u.level == null ? "" : "Lv " + u.level;

    const track = document.createElement("div");
    track.className = "hp-track";

    const ratio = u.maxHp > 0 ? Math.max(0, Math.min(1, u.hp / u.maxHp)) : 0;
    const fill = document.createElement("div");
    fill.className = "hp-fill " + hpClass(ratio);
    fill.style.width = (ratio * 100).toFixed(1) + "%";

    const num = document.createElement("span");
    num.className = "hp-num";
    num.textContent = u.hp + "/" + u.maxHp;

    track.append(fill, num);

    body.append(name, lv, track);
    row.append(portraitNode(u), body);
    el.roster.append(row);
  }

  fitRoster(units.length);
}

// ------------------------------------------------------------ feed

let drawnIds = [];

function renderFeed(feed) {
  const items = feed || [];
  const ids = items.map((f) => f.id);
  // Repainting identical content would restart the arrival animation every push.
  if (ids.length === drawnIds.length && ids.every((v, i) => v === drawnIds[i]))
    return;
  drawnIds = ids;

  el.feed.replaceChildren();
  items.forEach((f, i) => {
    const age = items.length - 1 - i;
    const div = document.createElement("div");
    div.className = "line age-" + Math.min(age, 9);
    if (age === 0) div.classList.add("newest");
    if (f.kind === "commentary") {
      // The agent's own thoughts, not a reason: a bubble with a turn tag.
      div.classList.add("commentary");
      const tag = document.createElement("div");
      tag.className = "commentary-tag";
      tag.textContent = f.turn != null ? "Turn " + f.turn + " · thoughts" : "thoughts";
      const body = document.createElement("div");
      body.className = "commentary-text";
      body.textContent = f.text;
      div.append(tag, body);
    } else {
      if (f.tool === "fe7_end_turn") div.classList.add("end-turn");
      div.textContent = f.text;
    }
    el.feed.append(div);
  });
}

// ------------------------------------------------------------ tiles

/*
 * The dead and unrecruited lists, drawn as portrait-only tiles (no names) on
 * the two images. The container is a fixed box (a fraction of its image), so as with
 * the roster there is no feedback loop: render, measure once, shrink to fit.
 *
 * "cols": two fixed columns, rows grow (the milk carton).
 * "rows": two fixed rows, columns grow (the gravestone). CSS grid fills row by
 *         row only when it knows the column count, so that is set here.
 */
const MIN_TILE = 16;

function fitTiles(container, count, axis) {
  container.style.removeProperty("--portrait-size");
  container.style.removeProperty("--row-scale");
  if (axis === "rows") container.style.gridTemplateColumns = "";
  if (!count) return;

  const cs = getComputedStyle(container);
  const rowGap = parseFloat(cs.rowGap) || 0;
  const colGap = parseFloat(cs.columnGap) || 0;
  const W = container.clientWidth;
  const H = container.clientHeight;
  if (!(W > 0 && H > 0)) return;

  let cols, rows;
  if (axis === "rows") {
    rows = 2;
    cols = Math.ceil(count / 2);
    container.style.gridTemplateColumns = "repeat(" + cols + ", minmax(0, 1fr))";
  } else {
    cols = 2;
    rows = Math.ceil(count / 2);
  }
  const cellW = (W - colGap * (cols - 1)) / cols;
  const cellH = (H - rowGap * (rows - 1)) / rows;

  const base =
    parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue("--portrait-size"),
    ) || 54;

  // The portrait must fit the cell in both directions.
  const portrait = Math.max(MIN_TILE, Math.floor(Math.min(base, cellW, cellH)));
  const scale = Math.max(MIN_SCALE, Math.min(1, portrait / base));
  container.style.setProperty("--portrait-size", portrait + "px");
  container.style.setProperty("--row-scale", scale.toFixed(3));
}

function renderTiles(container, list, axis) {
  container.replaceChildren();
  const items = list || [];
  for (const u of items) {
    const tile = document.createElement("div");
    tile.className = "tile";
    tile.append(portraitNode(u));
    container.append(tile);
  }
  fitTiles(container, items.length, axis);
}

// ------------------------------------------------------------ wiring

// ------------------------------------------------------------ status

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

/*
 * Two small lines above the roster:
 *   Chapter 28, Attempt 2
 *   Hector Hard Mode
 * Any part the server does not know is left out ("Chapter 28", "Hector Mode"); with
 * nothing at all the header hides. The prologue and the final chapter keep their names.
 * At this size a long first line ("Final Chapter, Attempt 1") is wider than the strip,
 * so it wraps, and "Attempt N" is one unbreakable piece so it moves down whole.
 */
function renderStatus(state) {
  const n = (state.chapter || {}).num;
  const name = !n ? "" : /^\d/.test(n) ? "Chapter " + n : n === "Final" ? "Final Chapter" : n;
  const attempt = state.attempt ? "Attempt " + state.attempt : "";
  const chapter = [name, attempt].filter(Boolean).join(", ");
  const run = state.mode ? [cap(state.mode), cap(state.difficulty), "Mode"].filter(Boolean).join(" ") : "";
  const keep = document.createElement("span");
  keep.className = "nowrap";
  keep.textContent = attempt;
  el.statusChapter.replaceChildren(name && attempt ? name + ", " : name, keep);
  el.statusRun.textContent = run;
  el.statusChapter.hidden = !chapter;
  el.statusRun.hidden = !run;
  el.status.hidden = !chapter && !run;
}

function render(state) {
  // The header first: the roster measures what is left of its column.
  renderStatus(state);
  renderRoster(state.units);
  renderFeed(state.feed);
  renderTiles(el.unrecruited, state.unrecruited, "cols");
  renderTiles(el.dead, state.dead, "rows");
}

// ------------------------------------------------------------ speech

/*
 * Commentary read aloud, one clip at a time. Only the copy of this page inside OBS plays it
 * (OBS defines window.obsstudio), so a preview tab does not talk over the stream. ?speak
 * makes any browser play it, after one click on the page; ?mute silences OBS's copy.
 */
const speaks = !location.search.includes("mute") && (Boolean(window.obsstudio) || location.search.includes("speak"));
const clips = [];
const player = new Audio();
let playing = false;

function playNext() {
  if (playing || !clips.length) return;
  playing = true;
  player.src = clips.shift();
  player.play().catch((err) => {
    if (err.name === "NotAllowedError") console.warn("click the page once to allow sound");
    clipDone(); // a clip that will not play must not hold up the ones after it
  });
}
function clipDone() {
  playing = false;
  playNext();
}
player.addEventListener("ended", clipDone);

function connect() {
  const src = new EventSource("/events");
  src.addEventListener("speak", (e) => {
    if (!speaks) return;
    clips.push(JSON.parse(e.data).url);
    if (clips.length > 2) clips.shift(); // fell behind: skip to the recent ones
    playNext();
  });
  src.addEventListener("message", (e) => {
    try {
      render(JSON.parse(e.data));
    } catch (err) {
      console.error("bad frame", err);
    }
  });
  // EventSource retries by itself; the last painted frame stays up meanwhile.
  src.addEventListener("error", () => {});
}

// ?preview paints a dark backdrop so the layout is visible outside OBS.
if (location.search.includes("preview")) document.body.classList.add("preview");

sizeDecoration(el.milk, "/milk.png", "--milk-width", el.unrecruited, "cols");
sizeDecoration(el.rip, "/rip.png", "--rip-width", el.dead, "rows");

// ?once renders a single snapshot and holds no connection, so a headless
// screenshot terminates instead of waiting on the stream forever.
if (location.search.includes("once")) {
  fetch("/state")
    .then((r) => r.json())
    .then(render)
    .catch((e) => console.error(e));
} else {
  connect();
}

