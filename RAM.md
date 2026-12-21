# FE7 RAM Map

Working memory map for **Fire Emblem: The Blazing Blade**, derived by live inspection
through `mcp-mgba` against a running mGBA instance.

Tooling: the forked bridge at `~/Desktop/repos/mcp-mgba` (branch
`feat/memory-search-and-input-sequence`), which adds in-emulator memory search, snapshot
/ diff, and batch input. See Method notes for the workflow these enable.

> **Version-specific.** All addresses below are for the **US** release —
> ROM title `FIREEMBLEME`, game code `AGB-AE7E`. They will not transfer to the JP or
> EU builds without re-deriving.

Every entry is tagged with how much it can be trusted:

| Tag | Meaning |
|-----|---------|
| **Confirmed** | Observed changing as predicted, or cross-validated against two independent sources |
| **Inferred** | Consistent with observation + known FE7 game data, but not directly proven |
| **Unverified** | Single observation, no corroboration — treat as a lead, not a fact |

---

## Memory map

| Structure | Address | Confidence |
|---|---|---|
| Play state (`gPlaySt`) | `0x0202BC00` | Confirmed |
| Cursor position (live) | `0x0202BBCC` | Confirmed |
| Roster mirror array — first entry | `0x020106DC` | Confirmed (purpose Unverified) |
| Last-acted-unit record | `0x0202BD48` | Inferred |
| Player unit array — first entry | `0x0202BD50` | Confirmed |
| Enemy unit array — first entry | `0x0202CEC0` | Confirmed |
| **Green / NPC array — first entry** | `0x0202DCD0` | Confirmed |
| **Gold** (u32) | `0x0202BC00` | Confirmed |
| Game mode byte | `0x02025080` | Unverified |
| Menu structs | **dynamic** — `0x020251E8` / `0x020252C0` / `0x02025470` seen | see Menus |
| **Combat forecast — `gBattleActor`** | `0x0203A3F0` | Confirmed |
| **Combat forecast — `gBattleTarget`** | `0x0203A470` | Confirmed |
| **Item / weapon data table (ROM)** | `0x08BE222C` | Confirmed |
| **Staff target-select proc** | **dynamic** — find by ROM script pointer `0x08B96998`; target at `+0x2C` | Confirmed |
| **Movement range grid** — row-pointer table | `0x03000440` (IWRAM) | Confirmed |
| Movement range grid — row data start / stride / row count | **PER CHAPTER — derive, never hardcode** | Confirmed |
| **Map size — `gBmMapSize`** (`u16 width`, `u16 height`) | `0x0202E3D8` | Confirmed |
| **Map layer pointer array** — 7 slots, `&table[2]` each | `0x0202E3DC` | Confirmed |
| **Terrain map — `gBmMapTerrain`** (pointer slot) | `0x0202E3E0` | Confirmed |
| **Unit occupancy map — `gBmMapUnit`** (pointer slot) | `0x0202E3DC` | Confirmed |

Unit structs are **72 bytes (`0x48`)** and packed contiguously.

**The player array begins exactly at `0x0202BD50` — Confirmed.** A byte-pattern search for
character pointers (`BD 08`) backwards from `0x0202BC00` finds nothing before `0x0202BD52`.
This **disproves** the earlier speculation that the true base was `0x0202BD08`.

**Addresses are identical across game modes.** Verified in Hector-mode Ch.22: `"Mark"` still
sits at `0x0202BC18`, and both unit arrays are at the same bases as in Lyn mode. The map in
this document transfers between modes.

### Counting live units cheaply

Every live unit has a character pointer `0x08BD....`, so its high half-word `BD 08` lands at
`slot + 2`. One search returns the population and confirms the stride in a single call:

```
search_memory(bytes=[0xBD, 0x08], address=0x0202BD50, length=4464)
```

Matches come back perfectly strided by `0x48` with no false positives, so the count is exact.
Observed in Ch.22 Hector mode: **29 player units, 35 enemy units.**

The player array has room for 62 slots before it reaches the enemy array at `0x0202CEC0`.

> **Compare the address LIST, not the count.** In Ch.22 the player count stayed at **29** across a
> turn in which one unit died and one reinforcement arrived — `0x0202C3CA` vanished from the list
> while `0x0202C57A` appeared. A stable count is *not* evidence that nothing spawned or died.
> Diff the returned addresses.

### The arrays are NOT strictly contiguous — holes appear mid-chapter — Confirmed

This file used to say the arrays are "packed contiguously, no gaps", and code written against
that assumption breaks. A unit leaving mid-chapter **zeroes its slot while later slots stay
populated**.

Observed live: on turn 2 the player array had an empty slot at index 23 (`0x0202C3CA` — the same
address that vanished in the Ch.22 observation above) while slots 24–29 still held units. A
decoder that stops at the first empty slot silently truncated the roster **30 → 23** and hid
Merlinus entirely, with no error.

**Scan every slot up to the array's bound and skip holes; never stop at the first empty one.**
The bound is where the next array starts (see the green-array section for all three).

Reinforcements do grow the arrays: the enemy array went **35 → 53** in a single enemy phase on
Ch.22 turn 2. Enemy roster indices for reinforcements ran `0xA4`+, so enemy indices are **not**
confined to `0x81`–`0x8F` as the earlier Lyn-mode sample suggested.

---

## Play state fields

| Offset | Address | Size | Field | Confidence |
|---|---|---|---|---|
| `0x05` | `0x0202BC05` | u8 | Vision range — `03` on fog maps (Dread Isle, Hector Ch.28), `00` without fog | Inferred |
| `0x06` | `0x0202BC06` | u8 | **Chapter index** — the game's own, not the on-screen number. See "Chapter index" | Confirmed |
| `0x07` | `0x0202BC07` | u8 | **Current phase / active faction** — see below | Confirmed |
| `0x08` | `0x0202BC08` | u8 | **Turn counter** | Confirmed |
| `0x0A` | `0x0202BC0A` | u8 | Cursor x, **lazily synced** — see Cursor section | Confirmed |
| `0x0B` | `0x0202BC0B` | u8 | Cursor y, **lazily synced** — see Cursor section | Confirmed |
| `0x0C` | `0x0202BC0C` | u8 | **Chapter state bits** — `0x40` **Hard mode**, `0x10` prep screen. See "Difficulty" | Confirmed (`0x40`, two saves) |
| `0x13` | `0x0202BC13` | u8 | **Game mode** — 1 Lyn, 2 Eliwood, 3 Hector. See "Game mode" | Confirmed (2 of 3 values) |
| `0x18` | `0x0202BC18` | char[] | Tactician name, ASCII, NUL-padded | Confirmed |

**Turn counter** was proven by diff: ending the turn changed only two bytes in the first
128 of the struct, and this one went `01` → `02`. Byte `0x09` stayed `00` throughout, so
it may be the high byte of a u16 — irrelevant in practice, since turn counts don't reach
255.

Re-confirmed in a second session on a freshly restarted chapter, using
`mgba_snapshot_memory` + `mgba_diff_memory` over this 128-byte struct: `01` → `02` again,
on the same offset. That run showed *three* changed bytes rather than two only because
the cursor had been moved in both axes beforehand, so `0x0B` moved as well as `0x0A`.

Tactician name read as `4D 61 72 6B` = `"Mark"` on the save under test. Independently
re-found by `mgba_search_memory(text="Mark", region="EWRAM")`, which returned
`0x0202BC18` plus a second copy at `0x02020160` (purpose of the second copy unknown).

### Phase / active faction — `0x0202BC07` — Confirmed

| Value | Phase |
|---|---|
| `0x00` | Player (blue) |
| `0x40` | NPC / green |
| `0x80` | Enemy (red) |

The **complete cycle** was observed by polling this one byte across a turn boundary in Ch.22:

```
0x00 player (turn 1)  ->  0x80 enemy  ->  0x40 green  ->  0x00 player (turn 2)
```

The turn counter at `+0x08` increments on the return to the player phase, not when the player
phase ends. **The green phase runs even with no green units on the map** — it flashed by in
Lyn Ch.1 too, which is what an earlier session mistook for a "transient flag."

These values line up with the roster-index convention already in this document (player `0x01+`,
enemy `0x81+`), i.e. faction base + index — good independent corroboration.

**This is the correct wait condition for automation.** Poll `0x0202BC07` until it reads `0x00`;
do not rely on the turn counter or on wall-clock delays. A "press end turn, then act" loop that
skips this will issue inputs during the enemy phase, where they are silently swallowed.

### Units refresh at the enemy-phase start, not the player-phase start

Hector's `+0x0C` had gone to `0x42` (spent). By the time the phase byte read `0x80`, it had
already cleared to `0x00`. So a player unit's has-acted flag is wiped when the *enemy* phase
begins — which is why sampling after a full turn transition never shows it set, and is exactly
what misled the earlier `+0x43/+0x45` conclusion.

### Gold — `0x0202BC00`, u32 (Confirmed 2026-10-14)

**Confirmed by spend-and-diff** at an on-map armoury. Before the purchase the address held
`0x00019004` = **102404**, matching the shop's gold display exactly, and a 4-byte search of
EWRAM and IWRAM for that value returned this one address and nothing else. Buying a Slim
Lance (450G, sent to Merlinus because the buyer's inventory was full) moved it to
`0x00018E42` = **101954**, the on-screen total, and `diff_memory(predicate="decreased")`
showed it as the only address in EWRAM that dropped by the purchase price. Everything else in
the diff was proc, menu and text-buffer churn.

Two earlier readings corroborate: 7336 at Ch.22 prep and 7000 at Ch.7x prep, both the only
match in EWRAM at the time.

Read it as a 32-bit value: 102404 does not fit in 16 bits. (Inferred: the surrounding
`0x0202BBF0` page looks like the play-state struct, which would put gold at `+0x10`,
consistent with the decomp layout for the GBA FE engines.) The gold display is not drawn
on the Preparations screen, so a shop or the status screen is where a labelling check
has to happen.

---

## Cursor

**Confirmed.** Located by snapshotting EWRAM, pressing a direction, and diffing with
`predicate=increased`, then narrowing the stored candidate set across further moves.

| Address | Size | Field |
|---|---|---|
| `0x0202BBCC` | u16 | Cursor **x** (tile) |
| `0x0202BBCE` | u16 | Cursor **y** (tile) |
| `0x0202BBD4` | u16 | Cursor **x** in pixels (= tile × 16) |
| `0x0202BBD6` | u16 | Cursor **y** in pixels (= tile × 16) |
| `0x02025240` | u8 | Cursor x (mirror) |
| `0x02025241` | u8 | Cursor y (mirror) |

This is the **live** cursor — it updates immediately on a direction press. Prefer
`0x0202BBCC` / `0x0202BBCE`; the pixel pair right after it is a free cross-check
(`192, 144` at tile `(12, 9)`), which is how the identification was confirmed rather
than assumed.

Seven separate EWRAM locations mirror cursor x and all tracked correctly through four
moves, so the game keeps multiple copies:
`0x02025092`, `0x02025240`, `0x02025242`, `0x020252AC`, `0x020252AE`,
`0x0202BBCC`, `0x0202BBD0`.

> **Careful with `0x02025092`.** Its x tracks the cursor, but the byte *after* it
> (`0x02025093`) does **not** hold cursor y — it stayed `7` while the cursor moved to
> y=9. Don't assume an adjacent (x, y) pair just because x is right.

`0x02025090` / `0x02025091` held `(13, 7)` and stayed there while the cursor moved away,
so it tracks **Lyn / the hovered unit**, not cursor history. **Unverified.**

### Lazy sync into the play-state struct

`0x0202BC0A` / `0x0202BC0B` also hold the cursor position, but do **not** update live.
They held `(13, 7)` while the live cursor moved to `(12, 9)`, then snapped to `(12, 9)`
across the field-menu → end-turn transition.

The exact sync trigger is **not** pinned down — the observation spans opening the field
menu *and* ending the turn, so either could be responsible. Use `0x0202BBCC` when you
want the current cursor; treat the play-state copy as a stale snapshot.

### Map bounds

The cursor stops at **x = 14** in the opening Lyn-mode chapter — two Right presses from
x=13 land on 14, not 15. Worth knowing before treating a non-moving cursor as a dropped
input. Map height falls out of the movement grid's row-pointer table — see Movement range.

### The live cursor is a MENU-FOCUS detector — Confirmed

`0x0202BBCC` **does not move while a menu has focus.** A direction press is consumed by the
menu, so the map cursor holds still; with no menu, the same press walks the cursor. That makes
one read before and after a direction press a cheap, non-destructive test for "is a menu
open?", with no snapshot/diff and no risk of committing anything.

Verified on Lyn Ch.7 HM: with a unit's action menu up, `Up` navigated the menu and the cursor
stayed on the unit's tile; on a bare map the same press moved it one tile.

`src/fe7.ts` `commitWait()` relies on this. Its `Up` is *menu* navigation (the action menu
wraps, so one `Up` from the top reaches Wait, the last entry) — but fired at a bare map it
walks the cursor, and the `A` behind it then lands on the board, where empty ground opens the
**field menu whose last entry is End Turn**. That is a silent phase-ender with units unmoved.
So the press is verified rather than blind: press `Up`, re-read the cursor, and only send `A`
if the cursor held.

### Menu entries are named in the text buffer — Confirmed, but see the caveat

`0x0202A5B4` also names the **highlighted menu entry**, not just map contents. Observed on
Lyn Ch.7:

| State | Buffer reads |
|---|---|
| field menu just opened (A on empty ground) | `"End."` |
| a unit's action menu just opened | `"Wait"` |
| after backing out to the map | `"Defeat Heintz."` — the OBJECTIVE |

Two consequences.

**The objective IS readable from memory** (`"Defeat Heintz."`), so a `fe7_objective` tool needs
no new research — only a rule for when the buffer is showing it. It is state-dependent, not
absent; an earlier session caught `"Seize gate"` the same way at a turn boundary.

**⚠️ The field menu opens with End Turn ALREADY HIGHLIGHTED.** The buffer read `"End."` the
instant A was pressed on empty ground. So a single stray A on bare ground puts the phase one
press from ending. This was demonstrated accidentally, by a probe script whose cursor was not
where its author thought — which is exactly how the old `commitWait`/`awaitCommit` retry loops
behaved, only they did it dozens of presses at a time. It is the concrete justification for the
cursor-verification guard in `src/fe7.ts`.

### RESOLVED — the buffer holds the LAST entry RENDERED, not the highlighted one

Tested on Lyn Ch.7 with Lyn walked to `(5,4)`, adjacent to an enemy at `(5,5)`, so her action
menu genuinely contained Attack / Item / Wait. Stepping the highlight with six `Down` presses
left the buffer reading `"Wait"` every single time.

Three menus, three bottom entries:

| Menu | Buffer | Where that entry sits |
|---|---|---|
| field menu | `"End."` | last |
| action menu | `"Wait"` | last |
| item sub-menu | `"Discard."` | last |

The consistent model: `0x0202A5B4` is a **decode staging buffer** holding the most recently
decoded string. Painting a menu decodes its entries top to bottom, so the bottom one is what
remains. Moving a highlight inside the action menu re-renders no text, so nothing new lands and
the string never changes. Item and staff LISTS appear to "track" only because moving that
highlight redraws a description line, which is a genuine new decode.

**Consequences.**

1. **`menuFindEntry(pattern)` by reading labels is DEAD for the action menu.** You cannot learn
   where the highlight is from this buffer. Seize/Visit/Talk/Trade need either the menu's own
   index byte (which `locateMenu`/`menuGoTo` already read and verify) or the menu struct's
   entry-ID array, which is **not yet located — this is the next thing to find.**
2. **It does reliably name a menu's LAST entry**, which independently confirms the assumption
   behind the wrap-to-last-entry trick: Wait really is last on the action menu, End really is
   last on the field menu.
3. ⚠️ **It retro-corrects a claim made earlier the same day.** A Ch.1 `fe7_act(action:'item')`
   returned with the buffer reading `"Discard."`, and that was written up as "the retry loop
   walked the highlight onto Discard, one press from destroying a Vulnerary." **That reading was
   wrong.** `"Discard."` is simply the item sub-menu's bottom entry and says nothing about the
   highlight, which was most likely still on Use — the item did get used (HP 6 -> 16). A guard
   added to `src/fe7.ts` on the strength of it has been removed: it would have fired whenever the
   sub-menu was open, aborting legitimate item uses, while proving nothing.

### Identifying a menu entry WITHOUT pressing anything — Confirmed on two chapters

Since the text buffer only ever names a menu's LAST entry (above), entry identity has to come
from the menu structure itself. It can. Observed on Lyn Ch.7 HM with Lyn at `(5,4)`, adjacent to
an enemy at `(5,5)` and to an ally at `(5,3)`, giving a genuine 4-entry action menu
**Attack / Item / Trade / Wait**.

`fe7_unstick` reported the menu at `0x02024FCD` with 4 entries. Around it:

| Address | Holds |
|---|---|
| `0x02024FCC` | u8 **entry count** (`04`) |
| `0x02024FCD` | u8 **current index** (`00`, highlight on Attack) — the address unstick reports |
| `0x02024FA0` | array of u32 **pointers, one per entry, in menu order** |

Each entry pointer leads to a per-entry struct of stride `0x6C`, and **`+0x30` of that struct is
a ROM pointer that identifies the command**:

**The ROM command pointers — the stable identity, use these.** These five were the first
learned by observation; **all 27 are now known outright** — see *The complete command table*
below, which supersedes the "learn them one menu at a time" approach.

| Command | ROM pointer |
|---|---|
| Seize | `0x08B95314` |
| Attack | `0x08B95338` |
| Item | `0x08B9562C` |
| Trade | `0x08B95650` |
| Wait | `0x08B956BC` |

There is also a menu-definition pool in ROM at `0x08B95AAC`, stride `0x24`, with a text pointer
at `+0x08` — the same neighbourhood as the per-command pointers above.

**Why this matters.** It gives a read-only way to answer "which entry is this?", so a
`menuFindEntry` can locate Seize / Visit / Talk / Trade **without pressing A on anything it
cannot name** — which is what the "derive menu indices, do not scan" rule demands and what the
text buffer cannot deliver.

> ⚠️ **The EWRAM addresses above are per-instance and MUST NOT be hardcoded** — menus are
> allocated dynamically and stale copies survive at old addresses looking perfectly plausible.
> Locate the menu by behaviour (the `fe7_unstick` probe already does), then use the *offsets*.
> The stable, reusable part is the **ROM command pointers**, which should be identical across
> chapters and saves.

**Confirmed on a second chapter, 2026-08-28.** Lyn Ch.1, lord on the gate at `(3,2)`, menu
`[Seize, Item, Wait]` — 3 entries against Ch.7's 4. Both offsets held exactly: count at
`menuAddr - 1` read `03`, entry pointers at `menuAddr - 0x2D`.

The decisive control is **Wait**: it read `0x08B956BC` on BOTH chapters, from a different arena
slot in a differently-sized menu. Same command, same pointer. Meanwhile the EWRAM slot
`0x0202547C` held **Attack** on Ch.7 and **Wait** on Ch.1 — so the per-entry struct addresses are
recycled and mean nothing on their own. Identify by the ROM pointer, never by position or
address.

**This is what makes `fe7_act(action:'seize')` work**, and Lyn Ch.1 was completed with it on the
first attempt: the tool read the menu as `[seize, item, wait]`, moved the highlight to index 0,
pressed A once, and the chapter ended. Nothing was ever pressed on an entry the tool could not
name, which is what the "derive menu indices, do not scan" rule demands.

~~The same primitive should unlock **Visit, Door, Chest, Talk, Rescue and Drop** — each needs one
observation of its menu to learn its ROM pointer, after which it is a constant.~~
**Superseded 2026-09-08.** No observation is needed for any of them: the whole command table was
read out of ROM at once, names included. See the next section.

### The complete unit-action command table — `0x08B95314` — Confirmed (2026-09-08)

Every command a unit can ever be offered, in one ROM table. Base `0x08B95314`, stride `0x24`,
**exactly 27 entries**, terminated by an all-zero 28th.

#### Struct

| Offset | Type | Holds |
|---|---|---|
| `+0x00` | u32 | pointer to a **Shift-JIS Japanese name** (see below) |
| `+0x04` | u16 | text id |
| `+0x06` | u16 | text id |
| `+0x08` | u8 | flag — `0x04` on exactly six entries, see *Free actions* |
| `+0x09` | u8 | command id, sequential `0x4D`..`0x67` across the 27 |
| `+0x0C` | u32 | THUMB function pointer |
| `+0x14` | u32 | THUMB function pointer |
| `+0x1C`, `+0x20` | u32 | extra handlers — present on **only** Attack, Attack2 and Staff |

#### How the names were read — the text decoder was not needed

The text ids at `+0x04`/`+0x06` **cannot** be resolved with anything this project has: FE7 text is
compressed, and the only text access is the decode staging buffer at `0x0202A5B4`, which holds
whatever the game last *rendered*. That was tested and failed — patching Wait's `+0x04` and then
its `+0x06` to Seize's values and repainting the action menu left the buffer reading `"Wait"`
both times.

**`+0x00` points at plaintext Shift-JIS instead**, developer names left in the US ROM:

```
Wait   +0x00 -> 0x081C3EA0:  81 40 91 d2 8b 40 00   ->  待機   taiki    "standby"
Seize  +0x00 -> 0x081C3F94:  81 40 90 a7 88 b3 00   ->  制圧   seiatsu  "subjugate"
Attack +0x00 -> 0x081C3F8C:  81 40 8d 55 8c 82 00   ->  攻撃   kougeki  "attack"
```

Each is `0x8140` (a full-width space) followed by the name, NUL-terminated. Decode as `cp932`.
The strings sit in **descending** address order as the index rises, which is why the `+0x00`
pointers count downward; entries 1 and 2 share one pointer because they share a name.

#### The 27

`free` = `+0x08` is `0x04`. `sub` = has the `+0x1C`/`+0x20` handlers.

| # | ROM pointer | id | free | sub | Command | Japanese |
|---:|---|---|:--:|:--:|---|---|
| 0 | `0x08B95314` | `4D` | | | Seize | 制圧 *seiatsu* |
| 1 | `0x08B95338` | `4E` | | ● | Attack | 攻撃 *kougeki* |
| 2 | `0x08B9535C` | `4F` | | ● | Attack — second handler, purpose **Unverified** | 攻撃 |
| 3 | `0x08B95380` | `50` | | ● | Staff | 杖 *tsue* |
| 4 | `0x08B953A4` | `51` | ● | | Ride / mount a ballista | 乗る *noru* |
| 5 | `0x08B953C8` | `52` | ● | | Dismount | 降りる *oriru* |
| 6 | `0x08B953EC` | `53` | | | Play — Nils | 奏でる *kanaderu* |
| 7 | `0x08B95410` | `54` | | | Dance — Ninian | 踊る *odoru* |
| 8 | `0x08B95434` | `55` | | | Steal | 盗む *nusumu* |
| 9 | `0x08B95458` | `56` | | | Talk | 話す *hanasu* |
| 10 | `0x08B9547C` | `57` | | | Support | 支援 *shien* |
| 11 | `0x08B954A0` | `58` | | | Visit | 訪問 *houmon* |
| 12 | `0x08B954C4` | `59` | | | Chest | 宝箱 *takarabako* |
| 13 | `0x08B954E8` | `5A` | | | Door | 扉 *tobira* |
| 14 | `0x08B9550C` | `5B` | | | Armory | 武器屋 *bukiya* |
| 15 | `0x08B95530` | `5C` | | | Vendor | 道具屋 *douguya* |
| 16 | `0x08B95554` | `5D` | | | Secret Shop | 秘密店 *himitsumise* |
| 17 | `0x08B95578` | `5E` | | | Arena | 闘技場 *tougijou* |
| 18 | `0x08B9559C` | `5F` | | | Rescue | 救出 *kyuushutsu* |
| 19 | `0x08B955C0` | `60` | | | Drop | 降ろす *orosu* |
| 20 | `0x08B955E4` | `61` | ● | | Take | 引受け *hikiuke* |
| 21 | `0x08B95608` | `62` | ● | | Give | 引渡し *hikiwatashi* |
| 22 | `0x08B9562C` | `63` | | | Item | 持ち物 *mochimono* |
| 23 | `0x08B95650` | `64` | ● | | Trade | 交換 *koukan* |
| 24 | `0x08B95674` | `65` | ● | | Supply — convoy access | 輸送隊 *yusoutai* |
| 25 | `0x08B95698` | `66` | | | Status | 状況 *joukyou* |
| 26 | `0x08B956BC` | `67` | | | Wait | 待機 *taiki* |

#### Validation — seven for seven

The decode was never told what any entry should be, yet every pointer already established by
other means landed on the right name:

| Pointer | Known from | Decoded as |
|---|---|---|
| `0x08B95314` | this document, observed menu | Seize ✅ |
| `0x08B95338` | this document, observed menu | Attack ✅ |
| `0x08B9562C` | this document, observed menu | Item ✅ |
| `0x08B95650` | this document, observed menu | Trade ✅ |
| `0x08B956BC` | this document, two chapters | Wait ✅ |
| `0x08B954A0` | run log 2026-08-30, **guessed** "Visit" from a house tile | Visit ✅ |
| `0x08B9559C` | run log 2026-08-30, **guessed** "Rescue" from standing beside an ally | Rescue ✅ |

The last two matter most: both were context-only guesses recorded as unknown hex, and the ROM
confirmed both independently.

#### Free actions — `+0x08` = `0x04` (Inferred; one case Confirmed)

Six entries carry the flag: **Ride, Dismount, Take, Give, Trade, Supply**. Every one is an action
FE7 lets a unit perform *without ending its turn*, and **Trade** is independently Confirmed to
behave exactly that way (`src/fe7.ts` documents that after a trade `+0x0C` is still `0x01` and the
action menu reopens). The remaining five are untested — treat the flag as a strong hypothesis,
not a proven field.

#### Menu order follows table order — Confirmed

A live Ch.22 action menu read `[attack, rescue, item, trade, wait]`, whose table indices are
**1, 18, 22, 23, 26** — strictly ascending. This is what makes index derivation sound: given
which commands a menu contains, their positions are fully determined.

> **Better still, do not derive at all.** With every command nameable, the right move is to read
> the menu's entry pointers and *find* the command you want, as `fe7_act(action:'seize')` already
> does. The staff and item paths in `src/fe7.ts` still guess an index arithmetically
> (`hasAttack ? 1 : 0`, `count - 2 - hasTrade`), which is what failed in the 2026-09-01 run when a
> Monk's menu was misread. That guessing can now be deleted outright.

**Note on the neighbouring pool.** The `0x08B95AAC` / stride `0x24` / text-at-`+0x08` pool
mentioned above is a *different* structure from this one — this table ends at `0x08B956E0`. The
two should not be conflated.

### What the cursor readout contains — Confirmed

With the cursor free on the player phase, the text buffer at `0x0202A5B4` describes **whatever
is under the cursor**, and that is not always terrain. Observed on Lyn Ch.7:

| Cursor on | Buffer reads |
|---|---|
| empty plain | `"Plain."` |
| empty mountain | `"Mntn"` |
| a player unit | `"Lyn."` — the unit's NAME |
| an enemy unit | `"Black Fang"` — the faction |

So **terrain is only readable on EMPTY tiles**; a unit standing there masks it. This is what
`fe7_inspect` exposes, and why that tool returns the string verbatim instead of calling it a
terrain name. Note the buffer also carries objective text (`"Seize gate"`) and menu
descriptions, so the same read means different things in different states — always pair it with
the cursor position and the phase.

> **Caveat — the map edge gives a false "menu open".** At `y = 0`, `Up` is blocked by the
> boundary and the cursor holds still with no menu present, exactly as if one were open. The
> same applies to any direction pressed into an edge. Treat a non-moving cursor as
> *inconclusive* there, not as proof of focus — this is the same trap the "Map bounds" note
> above describes, in a different disguise.

---

## There are exactly three unit arrays

A single search for character pointers across all of EWRAM returns **93 matches in three
perfectly-strided groups** — which is a complete census, not a sample:

| Base | Slots (Ch.22 HM) | What it is |
|---|---|---|
| `0x020106DC` | 29 | **Roster mirror** — byte-identical to the player array at Preparations |
| `0x0202BD50` | 29 | Player array (live, per-chapter) |
| `0x0202CEC0` | 35 | Enemy array |

```
search_memory(bytes=[0xBD, 0x08], region="EWRAM")
```

### There IS a green / NPC array — `0x0202DCD0` — Confirmed (CORRECTION)

This file previously said no NPC array exists, based on a census that found 93 character
pointers all accounted for by three arrays. **That conclusion was wrong** — or rather, it was
correct for a chapter with no green units and got over-generalised. The caveat "re-check on a
map that actually has green units" was the right instinct and it has now been done.

On a chapter that *does* field green units, the same EWRAM census returns **103** pointers in
**four** strided groups. The fourth:

| Base | Slots | What |
|---|---|---|
| `0x0202DCD0` | 7 | **Green / NPC array** — same 72-byte struct, same layout |

Roster indices run **`0x41`–`0x47`** = faction base `0x40` + index, which lines up exactly with
the phase byte (`0x40` = green phase) and with the player `0x01+` / enemy `0x81+` convention.
That agreement across two independent encodings is what makes this Confirmed rather than a
guess.

Array bounds, each set by where the next array begins:

```
player 0x0202BD50 .. 0x0202CEC0  = 62 slots
enemy  0x0202CEC0 .. 0x0202DCD0  = 50 slots
green  0x0202DCD0 .. 0x0202E000  = 11 slots
```

**Green units act on their own during the green phase and fight the enemy.** Observed: an enemy
at `(4,10)` dropped from 30 to 15 HP with no player unit within ten tiles, and a green unit was
simultaneously damaged. If HP changes on units you never touched, the green phase did it.

### Why this mattered more than it looks

Green units are the reason a whole class of moves failed. **They occupy tiles, they appear in
the movement cost map as ordinary pass-through, and they are invisible if you only check the
player and enemy arrays.** A destination holding a green unit reads as reachable and unoccupied,
and then the game silently refuses it — indistinguishable from a dropped input.

Proven with a live control rather than inferred: with a green unit standing on `(10,1)`, a move
there reported "cost 1, unoccupied" and then did not happen — the identical signature to two
earlier failures at `(10,6)` and `(11,6)`. Those two tiles had also returned the terrain name
`"Ostia"`, which looked like a promising explanation and was a **red herring**; the terrain was
irrelevant and the green units were the cause.

> **A legal destination requires all three: `cost != 0xFF`, no unit of ANY of the three
> factions on the tile, and the game not refusing for some further reason.** Checking two of
> the three produces confident wrong answers.

### The roster mirror at `0x020106DC` — purpose Unverified

At Preparations it is byte-for-byte identical to `0x0202BD50`, including pointers, stats,
inventory, and the `x = 0xFF` benched markers.

Two plausible readings: it's the **persistent party list** that survives between chapters
(with `0x0202BD50` as the working copy), or it's a **chapter-start backup** for the
restart-chapter feature. Both predict identical contents at Preparations, so prep can't
distinguish them.

**Test run — it is a FROZEN chapter-start backup. Confirmed.** After Hector moved `(11,2) →
(12,2)` and chose Wait:

| | `+0x0C` flags | x |
|---|---|---|
| Mirror `0x020106E8` | `0x01` | 11 |
| Live `0x0202BD5C` | `0x42` | 12 |

The mirror kept the chapter-start values; a diff over its whole 2304-byte region reported
**zero** changes. So it does not track live state — consistent with backing the
restart-chapter / Suspend feature.

Practical use: it's a free "what did this unit look like at chapter start?" reference — handy
for computing damage taken or distance moved without keeping your own baseline.

---

## Decoded text lives in RAM as plain ASCII — `0x0202A5B4`

**This is the most useful discovery so far.** FE7 decompresses its text into a plain-ASCII
staging buffer, so terrain names, character names, and dialogue can all be **read directly from
memory** rather than inferred or screenshotted.

Strings are terminated by `0x00`, sometimes with a `0x1F` separator byte between them. A single
read of this region returned:

```
"Floor" 1F 00        <- terrain under the cursor
"Nils"  1F 00        <- character name (this chapter's defend target)
"tor!" 01
"We'll serve as your reinfo[rcements]"   <- dialogue
```

### Terrain under the cursor — `0x0202A5B4` — Confirmed

The first string in the buffer is the **terrain name of the tile under the cursor**, and it
updates live as the cursor moves. Verified by moving the cursor and re-reading:

| Cursor | String at `0x0202A5B4` |
|---|---|
| `(11, 3)` | `"Floor"` |
| `(11, 6)` | `"Floor"` |
| `(6, 6)` | `"Wall"` |

### It also yields unit names — Confirmed

Selecting Priscilla put `"Priscilla"` in the same buffer; backing out returned it to `"Floor"`
(the terrain she stands on). So this buffer answers **"who/what is here?"** by name.

That independently confirmed an inference made from raw stats alone: roster slot 10 (17 HP, Def 3,
Res 7, holding item `0x4B`) had been guessed to be a healer, and Priscilla is one.

**Practical consequence:** terrain can be queried by name, one read per tile, with no screenshot
and no need to locate the numeric tile array. To survey terrain, walk the cursor and read this
string. (**Superseded 2026-08-29** as the primary terrain source: the numeric terrain array
is now located at `0x0202E3E0` — see "The map layers". One read gets the whole board with no
cursor walk. This buffer remains the right tool for *naming* a tile and for identifying which
unit occupies it, and it was one of the oracles used to confirm the array.)

**It reads unit names too, which makes it a general "what is on this tile?" probe.** With the
cursor over Hector it returned `"Hector"`; over an empty wall tile, `"Wall"`. Two uses proven in
practice:

- **Pathing.** Hector could not move south from `(12,2)`; probing `(12,3)` returned `"Wall"` and
  `(11,3)` returned `"Floor"`, locating the gap in a wall line without any screenshot.
- **Identification.** Confirms which unit occupies a tile, so you can tell your own units from
  enemies without cross-referencing both arrays by coordinate.

Caveat: this is a **shared staging buffer**, not a dedicated terrain field. Other text passing
through it shifts the layout — an earlier read caught `"Turn"` at this offset during the
turn banner. So read it while the map cursor is idle, and sanity-check that the value looks like
a terrain name.

### Menu labels DO pass through this buffer — **partly wrong, see correction below**

Previously listed here as "worth pursuing, untested". It works: with the unit action menu open
and its highlight on the last entry, `0x0202A5B4` read `57 61 69 74 00` = **`"Wait"`**.

**This closes the last routine use for labeling screenshots.** The highlighted menu entry can be
read by name, so menu navigation no longer depends on the structural argument alone — you can
confirm what you are about to select *before* pressing `A`:

```
locate menu by diff  -> count / index
read 0x0202A5B4      -> the highlighted entry's label, as ASCII
```

Used exactly that way to commit a move: menu struct read `count=3, index=2`, and the text buffer
independently read `"Wait"`. Two unrelated sources agreeing on the same entry, which is a much
stronger guarantee than "Wait is always last" on its own.

#### Correction (2026-08-27): the buffer does NOT track the ACTION-menu highlight

It read `"Wait"` at index **2 of 4** and again at index **0 of 4** on the same menu. The earlier
agreement was a coincidence: `"Wait"` is simply the last label the menu drew, and the action
menu has no per-entry description panel to re-render. **Do not use this buffer to read the
action-menu highlight.**

It *does* track the highlight in lists that have a description panel, which is most of them:

| State | What `0x0202A5B4` holds |
|---|---|
| Action menu | `"Wait"`, always — the last label drawn. Useless |
| Item list / staff list | the highlighted item's **use-description**, updating per highlight (`"Restores HP."` = Heal, `"Restores some HP."` = Vulnerary) |
| Staff target select | `"Select a character to restore HP to."` |
| Rescue target select | `"…unit to rescue."` |
| Trade partner select | `"…unit to trade with."` (start often overwritten) |
| Trade screen, on open | the **partner's name** (`"Raven"`) |
| Trade screen, cursor moved | the **item name** under the cursor (`"Hand axe"`) |
| Refused action | `"There's no need for that."` (Vulnerary at full HP) |
| Level-up | the unit's name, then `"…increased."` |

Menu *labels themselves* are not in EWRAM at all: with the action menu open,
`search_memory(text="Staff")` and `text="Trade"` both returned **0 matches**. They are drawn
straight to VRAM as tiles.

---

## Telling whether the map cursor is under your control

`0x0202BBCC` and `0x0202BBD0` both hold cursor `(x, y)` and **agree while the map cursor is
live**. During dialogue, events, and nested UI they **diverge** — observed `(12,8)` vs `(11,2)`
while inputs were being swallowed, then snapping back into agreement once `B` unwound the state.

Useful as a cheap "can I drive the cursor right now?" probe. **Inferred** — it held across
several transitions but the mechanism isn't understood.

### `0x0202521B` — a real toggle, but NOT a general "modal open" flag

It reliably toggles `0 → 1 → 0`, but it does **not** mean what I first concluded. Observed:

| State | `0x0202521B` |
|---|---|
| Free cursor on the map | `0` |
| `Start` → objective window open | **`1`** |
| `A` on a unit → selection | **`1`** |
| **`A` on empty tile → field menu open** | **`0`** ← breaks the theory |

The field-menu case is decisive: `0x0202517C` read `count=5, index=1, state=1` (unambiguously
open, and `Down` moved its index instead of the cursor) while this flag sat at `0`.

**Do not use it as an "is map input live?" test.** Its actual semantics are unknown — it may
track a unit-info//full-screen panel rather than modality. Recorded as **Unverified**.

> This is the third time a promising single-mechanism theory has failed here (`0x0202BC0A`,
> `+0x43/+0x45`, now this). The pattern in all three: a flag behaved correctly across two or
> three samples, and the fourth sample broke it. Two confirmations is not enough when the
> hypothesis is about *semantics* rather than location.

### The cursor-agreement heuristic also fails

`0x0202BBCC` vs `0x0202BBD0` **agreed** at `(9,7)` while the field menu was open, so agreement
does not imply cursor control either. Demoted to a weak hint at best.

### What actually works: the input-signature probe

The only reliable test found so far. Snapshot the 8 KiB state region at `0x02024000`, press a
direction, and diff:

| Result | Meaning |
|---|---|
| **~41 changes including `0x0202BBCE`** | free cursor — the press moved the cursor |
| **~5 changes including an adjacent index/mirror pair** | a menu is open — the press moved its index |
| **~10 changes, no cursor bytes, no index pair** | input swallowed (event/dialogue/animation) |

Costs three calls, but it distinguishes all three states and simultaneously *locates* the live
menu when there is one.

---

## Unit sprite table — `~0x02039F28` onward (Inferred)

Found incidentally while hunting the movement range. An array of **12-byte records**:

```
+0x00  u32  pointer (into this same table region)
+0x04  u16  pixel x   (= tile x * 16)
+0x06  u16  pixel y   (= tile y * 16)
+0x08  u32  unknown
```

Example record: `58 9F 03 02 | A0 00 20 00 | 82 C0 00 01` — pixel `(160, 32)` = tile `(10,2)`,
which matched a real unit's position.

**This identifies unit `+0x3C`**, previously logged as "pointer, purpose unknown": it points at
that unit's record here. Lyn-mode Lyn's `+0x3C` held `0x02039F28`, and Ch.22 Hector's held the
same value — so the table base is stable across modes.

Also noted, unidentified: `0x0202E000` onward holds **80-byte records** with an incrementing
one-byte ID (`0x4D`, `0x4E`, `0x4F`, … at stride `0x50`).

---

## Movement range — FOUND, table at `0x03000440` in IWRAM — Confirmed

The game's own reachable-tile set, already accounting for terrain cost, class, and blocking
units. One read answers "can this unit reach that tile" for **every tile at once**, before
pressing anything.

### Layout

A table of 4-byte row pointers at `0x03000440`, immediately followed by the row data it
points at. **Only the table address is fixed.** The row count and the row stride are sized to
the map and are allocated fresh at map load, so they differ per chapter:

| Chapter | Rows | Stride | Data start | Data end (excl.) | Table terminator |
|---|---|---|---|---|---|
| Lyn Ch.1 HM "A Girl from the Plains" | 14 | `0x11` (17) | `0x03000478` | `0x03000566` | `0xFFFFFFFF` |
| Lyn Ch.7 HM "Siblings Abroad" | 18 | `0x16` (22) | `0x03000488` | `0x03000614` | `0x00000000` |
| Ch.22 Hector HM | 27 | `0x18` (24) | `0x030004AC` | `0x03000734` | not recorded |

> ⚠️ **Do not hardcode any row of that table.** `src/fe7.ts` originally hardcoded the Ch.22
> numbers (`0x030004AC`, stride 24, 27 rows) as universal constants. On Lyn Ch.1 that misread
> refused legal moves and made the chapter unwinnable; on Lyn Ch.7 the over-read landed in
> zeroed memory, where `0x00` decodes as *cost 0 = legal destination*, and the tool reported
> **319 tiles / 315 legal destinations against a true 39**. The two failure modes are opposite,
> so testing on one map tells you nothing about the next. Fixed 2026-08-28.

### Deriving the geometry — do this on every read

The table ends exactly where its own data begins. That single invariant gives you everything,
and it holds on all three maps above:

```
row_count = (read32(0x03000440) - 0x03000440) / 4     # 14, 18, 27
stride    =  read32(0x03000444) - read32(0x03000440)  # 17, 22, 24
row_base(y) = read32(0x03000440 + 4 * (y + 2))
addr(x, y)  = row_base(y) + x
```

**Never scan for a terminator.** Ch.1 ends the table with `0xFFFFFFFF` and Ch.7 ends it with
`0x00000000`, so no single sentinel works — derive the count from the first pointer instead.

Read exactly `row_count * stride` bytes and not one more. The data begins immediately after
the table, so **one `read_range` starting at `0x03000440` fetches the table and the whole grid
together** (756 bytes even on Ch.22, well under the 4096 cap) — the correct implementation
costs exactly the same one round trip the broken hardcoded one did.

**Map dimensions fall out of this table** — but the borders are NOT symmetric, and getting
this wrong costs legal moves:

```
playable width  = stride    - 2      # 2 trailing columns, no leading column
playable height = row_count - 4      # 2 LEADING rows (the y+2 offset) AND 2 trailing
```

| Chapter | stride / rows | Playable | Evidence |
|---|---|---|---|
| Lyn Ch.1 | 17 / 14 | 15 × 10 | cursor stops at `x = 14`; rows y=10,11 read `0xFF` in every grid decoded |
| Lyn Ch.7 | 22 / 18 | 20 × 14 | cursor stops at `x = 19` and at `y = 13`, confirmed from two separate columns |
| Ch.22 | 24 / 27 | 22 × 23 | formula only — not measured |

Both are **Inferred**. An earlier revision of this section said height = `row_count - 2`, which
is wrong: it was written from the top-border offset alone, before the bottom edge was probed.

> **Never bound array indexing by these.** Index with the RAW `row_count - 2` and `stride`
> straight off the table, and use the playable size only for reporting and for choosing a tile
> to stand on. A too-tight inference silently turns reachable tiles into `0xFF`, which is the
> Ch.1 chapter-ending bug reintroduced from the other direction. `src/fe7.ts` keeps them as
> separate fields (`indexRows`/`stride` vs `height`/`width`) for exactly this reason.

### Indexing — `col = x`, `row = y + 2`

The `+2` is **Confirmed** empirically, on all three maps above. Reading it as two top border
rows (`y = -2`, `y = -1`) is **Inferred** — it explains the offset and matches the usual
FE-GBA bordered-map allocation, but note the border is asymmetric: there is **no** left column
border, `col = x` exactly. Don't assume a symmetric border.

### Values

| Value | Meaning |
|---|---|
| `0x00` | the selected unit's own tile |
| `0x01`–`n` | **movement cost spent** to reach this tile |
| `0xFF` | **not reachable** — out of range *or* blocked by terrain/units, indistinguishable |

The maximum value present is ≤ the unit's Move.

> **`value != 0xFF` is NOT "I can stop here" — corrected.** This is the *pathfinding cost* map,
> not the legal-destination set. It includes tiles occupied by **other units**, which you may
> move *through* but not stop on.
>
> Proven with a same-moment control: with Legault at `(10,3)` selected, row `y=2` read
> `3 2 1 2 3 4` across cols 8–13 — and cols 9, 10, 12, 13 were occupied by four live allies
> (units at `(9,2)`, Eliwood `(10,2)`, Hector `(12,2)`, `(13,2)`). All four carried finite costs.
>
> **The correct legal-destination test is `value != 0xFF` AND no live unit at `(x, y)`** — check
> **all THREE** unit arrays by coordinate (player, enemy, **and green at `0x0202DCD0`**),
> remembering that a corpse (`+0x13 == 0`) does not block. Omitting the green array produces a
> tile that reads reachable-and-unoccupied and is then silently refused; see the green-array
> section. Even with all three checked, a refusal can still happen for reasons not yet mapped,
> so treat a failed move as informative rather than impossible.
>
> **Better, since 2026-08-29: use the unit occupancy map at `0x0202E3DC` instead.** One read
> per tile answers "occupied, and by whom" for all three factions at once, with no array
> scan and no way to forget the green units. See "The map layers".

Terrain cost is also visible in the grid, so don't assume Manhattan. Legault's row `y=6` read
`6 5 4 5 6` at cols 9–13 while plain Manhattan from `(10,3)` would give `3 4 3 4 5` — the direct
route down column 10 was blocked, forcing the path through column 11. **Read the value; never
recompute it as distance.**

### Confirmed on two units with different x *and* y — all on Ch.22 Hector HM

| Unit | Position | Origin (`0x00`) found at | Max value |
|---|---|---|---|
| Hector (roster 01) | `(12, 2)` | row 4, col 12 | 5 |
| Roster 08 (class `0x3C`) | `(10, 3)` | row 5, col 10 | 6 |

Both grids are pure Manhattan distance from the unit, truncated at Move, minus blocked tiles —
every one of ~30 populated cells checked out. Hector's grid, in game coordinates:

```
y=0        9,10,11,12,13 =  5  4  3  2  3
y=1      8,9,10,11,12,13 =  5  4  3  2  1  2
y=2      8,9,10,11,12,13 =  4  3  2  1  0  1   <- Hector at (12,2)
y=3           10,11      =  3  2      (12,3) is FF
y=4           10,11      =  4  3
y=5              11      =  4
y=6              11      =  5
```

> **Provenance:** every observation in this subsection is **Ch.22 Hector HM only**. It is
> rigorous along the axes it varied — two units, different x and y, ~30 cells, an independent
> cross-check — and it is precisely because it never varied the *map* that the Ch.22 stride was
> mistaken for a universal constant. The connectivity of these grids is what proves stride 24
> was genuinely right *there*: a wrong stride shears rows into diagonal streaks and throws the
> `0x00` origin off the map, which is exactly how the Ch.1 misread announced itself.

**Independent cross-validation.** This grid marks `(12,3)` unreachable while `(11,3)` costs 2 —
and an earlier session had probed those exact two tiles through the decoded text buffer and read
`"Wall"` and `"Floor"`. Two unrelated sources agreeing on the same two tiles is what upgrades
this from "plausible layout" to Confirmed.

It also **settles the old Hector-won't-move puzzle**: `(11,3)` was reachable at cost 2, so the
failed move was neither range nor terrain. Dropped/ignored input remains the only live
explanation.

### Trap: the buffer is NOT cleared on deselect — Confirmed

After `B` deselected the unit (`+0x0C` low byte back to `0x00`), the grid **still held that
unit's data**, on two successive reads seconds apart. It is zeroed at map init and thereafter
only ever overwritten by the next selection.

> **Gate every read of this grid on `+0x0C` bit 0 of the unit you think is selected.** Reading it
> while nothing is selected returns a stale, entirely plausible-looking map for whichever unit
> was picked up last — a silent wrong answer, not an obvious one.

### The map layers — SOLVED 2026-08-29. Seven of them, all statically addressed

**This supersedes the old "a second map layer exists, purpose unknown" note.** The movement
grid is one of **seven** identically-shaped map layers, and the game keeps a pointer to each
in a fixed 7-entry array. Terrain is layer 2.

#### The pointer array — `0x0202E3DC` — Confirmed

| Slot | GBAFE name | Points into | Contents on Ch.22 |
|---|---|---|---|
| `0x0202E3DC` | `gBmMapUnit` | table `0x0202E3F8` | **unit occupancy** — Confirmed |
| `0x0202E3E0` | `gBmMapTerrain` | table `0x0202EBB0` | **terrain IDs** — Confirmed |
| `0x0202E3E4` | `gBmMapMovement` | table `0x03000440` | movement cost — Confirmed (the grid documented above) |
| `0x0202E3E8` | `gBmMapRange` | table `0x03000BF8` | selected unit's attack-range overlay — Unverified |
| `0x0202E3EC` | `gBmMapFog` | table `0x0202F368` | uniformly `0x01` — Inferred (no fog on this map) |
| `0x0202E3F0` | `gBmMapHidden` | table `0x0202FB20` | all zeros — Unverified |
| `0x0202E3F4` | `gBmMapOther` | table `0x020302D8` | all zeros — Unverified (this is the old "second layer") |

The names come from the canonical GBAFE ordering. The first **three** are content-verified,
which is what makes the ordering itself trustworthy; the last three are named by position only.

Each slot holds `table + 8`, i.e. `&table[2]` — **the `+2` border row offset is already baked
in**, so you never touch it:

```
width   = read16(0x0202E3D8)          # gBmMapSize.width
height  = read16(0x0202E3DA)          # gBmMapSize.height
tile(layer, x, y) = read8( read32( read32(layer_slot) + 4*y ) + x )
```

Note the **double** indirection: dereference the slot to get the row-pointer array, *then*
index it. Reading `read32(slot + 4*y)` instead walks the pointer array itself and returns a
grid shifted by 9 rows — a plausible-looking wrong answer, and the one bug this cost.

#### Why these addresses are safe to hardcode — Confirmed

Unlike the row count and stride, the table bases are **ROM literals**, sitting together in the
map-init function's literal pool. Read straight out of the ROM file:

```
0x08018E44: 0x0202E3F8  unit table       0x08018E48: 0x0202E3DC  &gBmMapUnit
0x08018E4C: 0x0202E3D8  &gBmMapSize
0x08018E50: 0x0202EBB0  terrain table    0x08018E54: 0x0202E3E0  &gBmMapTerrain
0x08018E58: 0x03000440  movement table   0x08018E5C: 0x0202E3E4  &gBmMapMovement
0x08018E60: 0x03000BF8  range table      0x08018E64: 0x0202E3E8  &gBmMapRange
0x08018E68: 0x0202F368  fog table        0x08018E6C: 0x0202E3EC  &gBmMapFog
0x08018E70: 0x0202FB20  hidden table     0x08018E74: 0x0202E3F0  &gBmMapHidden
0x08018E78: 0x020302D8  other table      0x08018E7C: 0x0202E3F4  &gBmMapOther
```

They are compile-time constants, so they cannot vary per chapter — which is a stronger
guarantee than any two-map sample. **What still varies per chapter is the geometry**, and the
recipe above never uses it. The five EWRAM tables are spaced a fixed `0x7B8` apart.

> **Provenance.** The *addresses*, the *pointer-array convention* and *`gBmMapSize`* are
> **Confirmed on two maps**: Ch.22 "Kinship's Bond" Hector HM (22 × 23) and Lyn Ch.7
> "Siblings Abroad" (20 × 14), plus the ROM literal pool. They also survived a hard reset
> and a save-file reload.
>
> The *terrain-content* verification — the ten oracle-checked tiles, the causal write test,
> the ID → name sweep — is **Ch.22 only**. Ch.7's terrain array decodes as a coherent
> outdoor map in the same encoding (a contiguous `0x11`/`0x12` mountain range, `0x10` River
> with `0x13` Bridge tiles sitting inside it at (17,4), (13,5), (11,9), (13,12), `0x0A`
> Fort ×4, `0x05` House, `0x07` Vendor, `0x26` Cliff on a diagonal, and `0x03` Village at
> (17,2) on a chapter known to have a village).
>
> **Upgraded to Confirmed on Ch.7, 2026-08-29.** Five tiles oracle-checked against
> `fe7_inspect`, five distinct terrain types, none of which occurs in Ch.22's castle set:
> `(0,0)` `0x11`→"Mntn", `(2,3)` `0x0C`→"Forest", `(7,4)` `0x0A`→"Fort", `(10,4)` `0x10`→
> "River.", `(17,2)` `0x03`→"Village." — 5/5. So the encoding is now confirmed on two
> chapters and on outdoor terrain, not just castle interior.
>
> A sixth check demonstrates the layer's advantage over the cursor: the array reads `0x23`
> **Gate** at `(7,10)` while `fe7_inspect` there returns `"Heintz"`, the boss standing on it.
> **The terrain layer sees through units; the cursor readout cannot.** Note also that this is
> a "Defeat Heintz" chapter that still has a gate, so a Gate tile does NOT imply a Seize
> objective — read the objective separately.

#### Map dimensions are now a direct read — Confirmed on two maps

`gBmMapSize` at `0x0202E3D8` is `u16 width` then `u16 height`. This upgrades the old
**Inferred** dimension formulas to a **Confirmed** single read — keep the formulas as a
cross-check, prefer the read.

**Field order verified on two maps with opposite aspect ratios**, which is what makes it
safe. Ch.22 is taller than wide, Ch.7 is wider than tall; a swapped decode would have been
obvious on at least one of them:

| Chapter | bytes at `0x0202E3D8` | width | height | terrain table `stride-2` / `rows-4` | movement table |
|---|---|---|---|---|---|
| Ch.22 "Kinship's Bond" HM | `16 00 17 00` | 22 | 23 | 22 / 23 | 27 rows, stride 24 |
| Lyn Ch.7 "Siblings Abroad" | `14 00 0E 00` | 20 | 14 | 20 / 14 | 18 rows, stride 22 |

Both agree exactly with the movement-grid derivation and with this file's previously
recorded Ch.7 geometry. The bounds are also exactly right in both directions on Ch.7: the
two pad bytes ending each row are `00 00`, and row `y = height` — the first row past the
map — is entirely zero. Indexing with `gBmMapSize` reads all the real data and none of the
padding.

> **The pointer array is byte-identical on both chapters** (`0x0202E400`, `0x0202EBB8`,
> `0x03000448`, `0x03000C00`, `0x0202F370`, `0x0202FB28`, `0x020302E0`). Expected, since
> each slot is `&table[2]` — an offset of two *pointers*, independent of map size — but it
> means the static-base claim is now confirmed live on two differently-sized maps, not only
> from the ROM literal pool.

#### Terrain map — `0x0202E3E0` — Confirmed

Values are standard GBAFE terrain IDs, one byte per tile, valid range **`0x00`–`0x40`**.
Verification on Ch.22, four independent ways:

1. **Ten tiles, ten distinct terrain values, all matching `fe7_inspect`'s cursor readout**:
   `(18,0)=0x01 "Plain."`, `(0,8)=0x0C "Forest"`, `(12,2)=0x17 "Floor."`,
   `(12,3)=0x1A "Wall"`, `(15,11)=0x1B "Wall"`, `(13,7)=0x1D "Pillar"`,
   `(17,9)=0x1E "Door"`, `(4,17)=0x21 "Chest."`, `(11,5)=0x2D "Stairs"`,
   `(9,4)=0x3F "Brace."`.
2. **Against this file's own combat-forecast readings on the same chapter.** The forecast
   section records terrain `29` at `(8,7)` and terrain `23` at `(9,6)` and `(11,6)`; the
   array reads `0x1D`, `0x17`, `0x17` there. Two sessions, two unrelated mechanisms.
3. **Against `fe7_reachable`.** Every Wall (`0x1A`/`0x1B`) and Brace (`0x3F`) tile in range
   is `0xFF`; Floor / Plain / Stairs all cost 1 per step.
4. **Causally — write to it and the game obeys.** The decisive test:

```
write8(terrain(12,2), 0x0C)   # Forest onto a Floor tile
write8(terrain(11,3), 0x1A)   # Wall onto Hector's only route south
```
> then `fe7_inspect` reads `"Forest"` / `"Wall"`, `fe7_reachable(slot 0)` shows (12,2) go
> **cost 1 → 2**, (11,3) go **cost 2 → unreachable**, and (11,5) go **3 → 5** as the path
> detours. Restore with a state load. This proves it is the live array the pathfinder reads,
> not a render cache.

**The terrain array is mutable during a chapter — Unverified.** On Ch.22, `(10,4)` and
`(11,4)` read `0x1A` (Wall) at the Preparations screen and `0x17` (Floor) on turn 1, with
the rest of the grid identical. Something in the opening event opens that gap. Do not cache
the terrain map across turns.

#### Terrain ID → name — the complete table, Confirmed

Read out of the game by writing each ID into an empty tile and reading the cursor readout at
`0x0202A5B4`. Strings are verbatim, including the trailing separator dot the readout carries.

| ID | Name | ID | Name | ID | Name | ID | Name |
|---|---|---|---|---|---|---|---|
| `0x00` | `..` (none) | `0x11` | Mntn | `0x22` | Roof | `0x33` | Snag |
| `0x01` | Plain | `0x12` | Peak | `0x23` | Gate | `0x34` | Bridge |
| `0x02` | Road | `0x13` | Bridge | `0x24` | Church | `0x35` | Sky |
| `0x03` | Village | `0x14` | Bridge | `0x25` | Ruins | `0x36` | Deeps |
| `0x04` | Village | `0x15` | Sea | `0x26` | Cliff | `0x37` | Ruins |
| `0x05` | House | `0x16` | Lake | `0x27` | Ballista | `0x38` | Inn |
| `0x06` | Armory | `0x17` | **Floor** | `0x28` | Long B | `0x39` | Barrel |
| `0x07` | Vendor | `0x18` | Floor | `0x29` | Killer B | `0x3A` | Bone |
| `0x08` | Arena | `0x19` | Fence | `0x2A` | Flat | `0x3B` | Dark |
| `0x09` | C.Room | `0x1A` | **Wall** | `0x2B` | Wreck | `0x3C` | Water |
| `0x0A` | Fort | `0x1B` | Wall | `0x2C` | `..` (none) | `0x3D` | Gunnel |
| `0x0B` | Gate | `0x1C` | Rubble | `0x2D` | Stairs | `0x3E` | Deck |
| `0x0C` | **Forest** | `0x1D` | **Pillar** | `0x2E` | `..` (none) | `0x3F` | Brace |
| `0x0D` | Thicket | `0x1E` | Door | `0x2F` | Glacier | `0x40` | Mast |
| `0x0E` | Sand | `0x1F` | Throne | `0x30` | Arena | | |
| `0x0F` | Desert | `0x20` | Chest | `0x31` | Valley | | |
| `0x10` | River | `0x21` | Chest | `0x32` | Fence | | |

> **`0x41` and above are out of range.** `0x41` yields an empty string; `0x42` and beyond
> return garbage, hang the cursor readout, or **crash the game outright** (unit arrays fill
> with `cls-1` / HP 8/183 / coords (28,215), `gBmMapSize` reads `27649 x 18464`). If you
> write terrain IDs, clamp to `0x00`–`0x40` and save a state first.

#### Unit occupancy map — `0x0202E3DC` — Confirmed

`tile(x,y)` holds the **deployment ID** of the unit standing there, i.e. the unit struct's
`+0x0B` field: `0x01+` player, `0x41+` green, `0x81+` enemy, `0x00` empty.

Exhaustively cross-checked on Ch.22 turn 1: all **55** live units across the three arrays
appear at their own coordinates with a value equal to their `+0x0B`, and **zero** nonzero
cells have no live unit behind them. That makes it a strictly better occupancy test than
scanning three sparse arrays by coordinate — one read answers "is this tile occupied, and by
whom", including the green units that have silently broken moves before.

#### Range overlay — `0x0202E3E8` — Unverified

Populated when a unit is selected, with counts (1–7) over the tiles that unit can attack or
staff — the red/blue tile display. Selecting slot 10 (a staff user at `(9,6)`, Move 5)
produced a diamond of radius 6 centred on it. **Not cleared on deselect**, the same trap the
movement grid has. Whether the value is genuinely "number of covering attack positions" is
not established.

#### Tile-graphic map — `0x02032E90` — Unverified

Also a row-pointer table, but **24 rows of 44 bytes = 22 `u16` per row** — one 16-bit tile
graphic index per tile, not a terrain byte. Its base is likewise a ROM literal
(`0x08B932B4`). Row/column origin not established; do not assume the same `+2` convention.

#### Negative results — do not repeat

- `0x0202FB20` and `0x020302D8` are all zeros on Ch.22 turn 1; `0x020302D8` was already all
  zeros on Ch.7. `0x0202F368` is uniformly `0x01`. None of the three is terrain.
- `0x03000438` still holds a copy of `0x020302D8`, and `0x03000400`–`0x03000437` is still
  zeros. That IWRAM slot is a stale single cache, not the catalogue — the catalogue is
  `0x0202E3DC`.
- Searching the ROM for a flat `[terrainId] -> avoid` or `-> def` byte table **failed**.
  Filters keyed on `tbl[0x0C]==20 && tbl[0x1D]==20 && tbl[0x17]==0` (avoid) returned zero
  hits; the Def variant returned two, neither plausible. Either FE7 does not store these as
  flat per-ID arrays or the assumed bonus values are wrong. Read the bonuses from
  `BattleUnit +0x56/+0x57` instead.

#### How to re-find all of this in one minute

```
read32(0x0202E3DC .. 0x0202E3F4)   -> the 7 layer pointers
read16(0x0202E3D8), read16(0x0202E3DA) -> 22, 23 on Ch.22
p = read32(0x0202E3E0)             -> 0x0202EBB8 on Ch.22
read8(read32(p + 4*2) + 12)        -> 0x17 at (12,2), and fe7_inspect says "Floor."
read8(read32(p + 4*3) + 12)        -> 0x1A at (12,3), and fe7_inspect says "Wall"
```

### How it was found — noise cancellation

The earlier failure was measurement, not hypothesis. The recipe:

```
1. snapshot IWRAM as "base"          (nothing selected)
2. wait, then diff "base" -> store_as "noise"   <- this IS the noise floor
3. press A to select a unit
4. diff "base" exclude="noise"                  <- survivors are signal
```

| Measurement | Count |
|---|---|
| IWRAM bytes that churn while **idle** | **3402** of 32768 (~10%) |
| IWRAM changes on selection, raw | 4466 |
| IWRAM changes on selection, noise-cancelled | **1147** |
| EWRAM bytes that churn while idle | **9** |

The earlier session's "3580 changes on selection, IWRAM is hopeless" was **almost entirely the
idle noise floor**. The real signal was ~1100 addresses and the grid was contiguous and obvious
the moment the floor was subtracted. IWRAM is perfectly tractable with `exclude=`.

---

## Moving a unit — verified end-to-end procedure

Ran successfully start to finish: Legault `(10,3)` → `(11,6)`, a 4-cost move routed around a
blocked column. Every step is confirmed **by effect**, so a failure is attributable to the step
that failed rather than to the action as a whole.

```
 1. read 0x0202BC07                  -> must be 0x00 (player phase) or input is swallowed
 2. read unit +0x0C low byte         -> must be 0x00 (not yet acted) -- BASELINE, before input
 3. move cursor onto the unit, press A
 4. read unit +0x0C bit 0            -> 1 confirms selection landed
 5. read the movement grid row       -> row_ptr = read32(0x03000448 + 4*y); addr = row_ptr + x
    destination legal iff value != 0xFF AND no live unit on that tile
 6. move cursor to destination, verify 0x0202BBCC/0x0202BBCE
 7. press A
 8. read unit +0x10/+0x11            -> now the destination; action menu is open, +0x0C bit 0 still 1
 9. locate the action menu by diff (snapshot, press Up, diff -> adjacent index/mirror pair)
    count is at (index address - 1); Up from index 0 wraps to the last entry
10. read 0x0202A5B4                  -> confirm the highlighted label reads "Wait"
11. press A
12. read unit +0x0C low byte         -> 0x42 confirms the action committed
    read 0x0202BD48                  -> roster index of the unit + the tile it moved FROM
```

Observed at step 12: `+0x0C = 0x42`, position `(11,6)`, and `0x0202BD48` = `08 00 00 00 | 0A 00 |
03 00` — roster 8, origin `(10,3)`. The last-acted record stores the **origin**, as documented.

**Step 5 is the one that changes everything.** It converts "press A and see whether anything
happened" into a checkable prediction. The previous session's Hector failure was
undiagnosable precisely because it lacked this step — out of range, blocked path, and dropped
input all produced the same null result. With the grid read first, a move that fails despite a
non-`0xFF` destination is *necessarily* an input problem.

---

## Unit actions — staff, item, trade — verified end-to-end (2026-08-27)

Same standard as the move procedure above: every step confirmed by effect, so a failure is
attributable to the step that failed. Derived on Ch. (Hector mode) turn 5. Full working log:
`attempts/8.27.2026_staff_item_trade.md`.

### The action menu's entry order — Confirmed

FE7 builds the unit action menu by fixed priority and omits entries that don't apply, so the
**count tells you which entries are present** once you know the order. Probed entry by entry
with `A` … `B` on a 5-entry menu:

```
Attack, Staff, Rescue, Item, Trade, …, Wait   <- Wait is always LAST
```

| Unit / situation | Count | Entries |
|---|---|---|
| Lyn (11,4), no adjacent enemy, has items, adjacent allies | 3 | `Item`, `Trade`, `Wait` |
| Lucius (11,2), staff + one wounded adjacent ally | 4 | `Staff`, `Item`, `Trade`, `Wait` |
| Lucius (10,2), staff + green NPC and ally adjacent | 5 | `Staff`, …, `Item`, `Trade`, `Wait` |
| Hector (11,6), adjacent enemy + three adjacent allies | 5 | `Attack`, `Rescue`, `Item`, `Trade`, `Wait` |

Hector's menu was pinned directly: index 0 opened a weapon list of **count 3** (his three
usable axes, out of four carried items) = `Attack`; index 1 put `"…unit to rescue."` in the
ASCII buffer = `Rescue`; index 3 put `"…unit to trade with."` there and then the trade screen
= `Trade`. Indices 2 and 4 follow by elimination.

> **Do not hardcode an index.** Derive it from the count plus the order above, then *verify by
> effect* before committing — the count changes with adjacency and terrain, and the 5-entry
> Lucius case has an unidentified extra entry (see Open questions).

### Identifying a submenu once you press `A`

All of `Attack` / `Staff` / `Item` / `Rescue` / `Trade` are recoverable with `B`. Only `Wait`
commits. Distinguishing signatures, all read from memory:

| Entry | Signature after `A` |
|---|---|
| `Attack` | new menu, count = number of **equippable weapons** |
| `Staff` | new menu, count = number of **staves** (weapon type 4) in inventory; ASCII holds that staff's use-description |
| `Item` | new menu, count = number of **items**; index == inventory slot index exactly |
| `Rescue` | no menu; ASCII contains `"unit to rescue."` |
| `Trade` | no menu; ASCII contains `"unit to trade with."` |

### Staff use

```
 1. 0x0202BC07 == 0x00                         player phase
 2. unit +0x0C low byte == 0x00                BASELINE, before any input
 3. cursor onto the unit, A                    -> +0x0C bit 0 == 1
 4. read movement grid, move, A                -> +0x10/+0x11 == destination
 5. locate the action menu by diff             -> count; index 0 is Staff when count says so
 6. A                                          -> ASCII 0x0202A5B4 reads the staff's
                                                  use-description ("Restores HP." for Heal)
 7. navigate the staff list (count == staves), A
                                               -> ASCII reads
                                                  "Select a character to restore HP to."
 8. read the target pointer (below); Left/Right to cycle; re-read to confirm
 9. A                                          -> target +0x13 rises
10. press A until unit +0x0C bit 1 sets        -> a LEVEL-UP screen can block here
11. confirm: staff uses -1, staff moved to inventory slot 0, weapon rank +2
```

**Heal amount = 10 + the user's Str/Mag.** Predicted-then-observed twice: Bartre `4 → 27` and
a second unit `10 → 33`, both with Lucius at Str 13.

**Green / NPC units are valid staff targets** — Confirmed; the initial highlight at (10,2) was
`0x0202DCD0`, slot 0 of the green array.

### Item use (Vulnerary)

Self-targeted; there is **no target-select step**.

```
action menu -> Item -> item list (index == inventory slot) -> A
  -> item sub-menu, count 3, index 0 = "Use"
  -> A
```

Confirmed by a 4 KiB diff over `0x0202BB00`:

```
unit +0x0C  0x01 -> 0x02      spent
unit +0x13  10   -> 20        Vulnerary restores a FLAT 10, not Str-scaled
unit +0x25  2    -> 1         uses, decremented IN PLACE (no inventory reorder)
```

**A full-HP control was run.** With the user at 27/27 the menu counts were identical (3 / 4 / 3)
and index 0 was still `Use`, but pressing `A` changed **nothing** in the 4 KiB unit window and
the ASCII buffer read `"There's no need for that."`. So the sub-menu shape does not tell you
whether the item is usable — **verify the effect**, and treat an unchanged `+0x13` plus that
string as a refusal.

### Trade

`Trade` does **not** consume the action: after `B` exits the trade screen the unit's `+0x0C` is
still `0x01` and the action menu re-opens, so you can trade *and then* attack or wait.

Partner selection behaves like staff targeting — `Left`/`Right` cycle, and the highlighted
partner is readable (below). Opening the screen puts the **partner's name** in the ASCII buffer
(`"Raven"`), which is a free cross-check.

Trade screen driving. The two cursor fields sit inside a dynamically-allocated struct, so
locate them by diff (`Down` moves the row byte; `Left`/`Right` moves the column byte):

```
column byte   0 = the acting unit, 1 = the partner
row byte      0-based row within the current column, wraps
A on an acting-unit item  -> auto-jumps to column 1
A on a partner item       -> auto-jumps to column 0, row = first empty slot
Left/Right                -> switch column; a no-op if already there
```

Confirmed cross-unit transfer, predicted before pressing:

```
before   Hector  1F 0B | 28 0B | 3E 23 | 28 06 | 00 00
         Raven   0D 0F | 28 14 | 28 14 | 00 00 | 00 00
after    Hector  1F 0B | 28 0B | 3E 23 | 28 06 | 28 14
         Raven   0D 0F | 28 14 | 00 00 | 00 00 | 00 00
```

The donor's list **compacts**; the receiver's item lands in its first empty slot. The change is
already committed in the unit structs before `B` is pressed. **The only trustworthy check is
reading both units' 10-byte inventory blocks at `+0x1E` before and after.**

### Target readback — how to know which unit is highlighted

`gBattleTarget` is **not** the answer for staves: during staff target select
`0x0203A474` (its class pointer, the documented staleness gate) reads `0`, correctly reporting
the pair as stale. It *is* populated once the staff resolves, so it works as an after-the-fact
record, not a pre-commit readback.

**(a) Signature lookup — staff target select only, Confirmed.** The proc that runs staff
targeting has ROM script pointer `0x08B96998` at its `+0x00`, and the highlighted target's
unit-struct pointer at `+0x2C`:

```
search_memory(bytes=[0x98,0x69,0xB9,0x08], region="EWRAM", align=4)
    -> exactly 1 match while in staff target select
    -> exactly 0 matches otherwise            <- so it doubles as the state gate
target_unit = read32(match + 0x2C)
```

Samples: proc at `0x02025338` → `0x0202BEB8` (Bartre); proc at `0x0202511C` → `0x0202DCD0`
(green NPC), then `0x0202BF00` after one `Right`. The **proc address is dynamic** — search for
the signature, never hardcode.

**(b) Diff lookup — general, Confirmed on three different selection states.** In *any*
unit-target selection, one 4-byte EWRAM slot holds the highlighted unit's struct address and it
is what moves on a direction press:

```
snapshot_memory(address=0x02024000, length=8192)
press Right
diff_memory(predicate="changed", width=4)
   -> the entry whose before/after are both 0x0202xxxx unit-struct addresses is the highlight
```

Located `0x02025148` (staff target), `0x02024F2C` (trade partner) and `0x020251B4` (rescue
target) this way. This is the readback `fe7_act(action:"attack")` has been missing, and it
generalises to attack target cycling.

> **Trap, already sprung once.** `0x020253D0` — the trade proc's `+0x28` — holds the
> **initial** partner and then goes stale. It stayed on Raven across three `Right` presses
> while the real highlight moved to two other units. Location is not semantics; use (b).

### The target list — one mechanism behind every unit/tile prompt — Confirmed (2026-10-01)

Method (b) above works but needs two targets to produce a delta, and says nothing about who
the *other* candidates are. The game keeps the whole answer in a fixed place. Found on Lyn
Ch.8 by opening Play with one target and searching EWRAM for the bytes `[x, y, uid]` of the
only possible target: exactly one hit.

| Address | Holds |
|---|---|
| `0x0203DCF8` | the **target list**: 64 entries × 12 bytes |
| `0x0203DFF8` | u32 **count** of valid entries (directly after the list) |

```
entry  +0x00  s8   x
       +0x01  s8   y
       +0x02  u8   uid — the unit's +0x0B byte (player 0x01+, green 0x41+, enemy 0x81+); 0 for a TILE target
       +0x03  u8   extra
       +0x04  u32  next   <- Right / Down goes here
       +0x08  u32  prev   <- Left / Up goes here
```

The links form a ring, and **the ring, not the array order, is the cycle order** (a 3-entry
Trade list read `[0]→[2]→[1]→[0]`). The list is scratch space: every menu-usability check
rebuilds it, so entries past `count` are stale and the list alone does not prove a prompt is up.

**What makes it live is the selection proc.** While any target prompt has focus, exactly one
proc in the UI arena carries ROM script pointer `0x08B9A92C` at `+0x00`:

```
search_memory(bytes=[0x2C,0xA9,0xB9,0x08], region="EWRAM", align=4)
    -> exactly 1 match while a target prompt is on screen, 0 otherwise   <- the state gate
proc +0x2C  u32  ROM pointer to the prompt's handler table — identifies WHICH prompt
proc +0x30  u32  pointer to the highlighted target-list entry
```

Handler-table pointers observed (stride `0x20`; the rest are not yet read):

| Prompt | `+0x2C` | Targets |
|---|---|---|
| Play (and Dance) | `0x08B95B98` | adjacent allies that have already acted |
| Steal | `0x08B95BF8` | adjacent enemies with something stealable |
| Trade | `0x08B95C78` | adjacent player units |
| Take | `0x08B95CD8` | adjacent allies carrying someone |
| Drop | `0x08B95CF8` | **tiles** (uid 0) |
| Rescue | `0x08B95D18` | adjacent allies light enough to carry |

`fe7_act` uses this for talk, dance/play, rescue, drop, take, give, trade, steal and support:
it reads the list, refuses a target that is not in it (and prints who is), cycles with `Right`
until `+0x30` points at the wanted entry, and only then presses `A`.

> **The live cursor does NOT move in a target prompt.** `0x0202BBCC` stays on the acting unit
> while the on-screen hand jumps between targets — the prompt draws its own cursor. This is
> why the first `fe7_trade` concluded Trade "opens the trade screen directly": it was looking
> for the cursor on an ally, and the buffer read an item name (the partner's inventory window,
> which the prompt paints). Trade has a partner prompt like everything else.

### Rescue pairs, canto and free actions — the `+0x0C` bits — Confirmed (2026-10-01)

| Low byte of `+0x0C` | Meaning |
|---|---|
| `0x01` | selected / hidden. Also set **permanently** on a carried unit. |
| `0x02` | spent |
| `0x10` | **carrying** someone; `+0x1B` is the passenger's uid |
| `0x20` | **being carried**; `+0x1B` is the carrier's uid; x,y follow the carrier |
| `0x40` | has moved. With `0x02` clear and `0x01` set (`0x41`, `0x51`) the unit is in **canto** |

Observed sequence, Rath (nomad) rescuing Lyn then Lucius taking and dropping her:

```
Rath   0x00 -> 0x01 (selected) -> 0x51 after Rescue (canto, carrying), +0x1B = 01 -> 0x52 after the canto Wait
Lyn    0x00 -> 0x21, +0x1B = 05, position = Rath's
Lucius 0x01 -> 0x11 after Take (+0x1B = 01), menu reopens -> 0x02 after Drop
Lyn    0x23 while carried by Lucius -> 0x02 on the tile she was dropped on (spent this turn)
```

**Canto.** After Rescue, Drop, Talk, Visit and the like a mounted unit is handed its leftover
Move: the range repaints, `A` on a tile opens a ONE-entry menu `[Wait]`, and `A` commits.
`B` does nothing there. A one-entry menu cannot be found by `locateMenu` (no index to move),
which is fine — there is nothing to choose.

**Free actions end on `B`.** After Take, Give or Trade the action menu reopens with the
command removed (Trade is offered once per unit per turn; Give is not offered after a Take).
The unit can still attack, drop, use an item or wait, **but it cannot move, and `B` on that
menu ends its turn** (foot unit: `0x11 -> 0x12`) or drops a mounted unit into canto (`0x41`).
A free action that changed nothing (trade screen opened and closed) leaves `B` unwinding normally.

### The trade screen — proc `0x08B942F8` — Confirmed (2026-10-01)

```
search_memory(bytes=[0xF8,0x42,0xB9,0x08], region="EWRAM", align=4)  -> the trade proc, only while the screen is up
+0x2C  u32  acting unit's struct   (column 0)
+0x30  u32  partner's struct       (column 1)
+0x34  u8[6] + u8[6]   which rows hold an item, per column
+0x41  u8   cursor column      +0x42  u8  cursor row
+0x43  u8   picked column      +0x44  u8  picked row      +0x45  u8  1 while an item is picked up
```

`A` on an item picks it up and jumps the cursor to the other column's first empty row; `A`
again puts it down there. Moving the cursor onto an item first makes the second `A` a swap.
Both unit structs are rewritten the moment the second `A` lands; `B` then leaves the screen.
A child proc (script `0x08B942E0`) mirrors the two cursor bytes at the same offsets.

### Steal, the ring sub-menu, Support — Confirmed (2026-10-01)

- **Steal** opens the target prompt, then a list of the enemy's **whole** inventory in
  inventory order, highlight on entry 0. `A` on a weapon, tome or staff raises a help box
  ("Weapons, magic, and staves can't be stolen.") that swallows input until dismissed. `A` on
  an item (type byte > 7 in the item table) steals it: it leaves the enemy's struct and lands
  in the thief's first empty slot. Not offered at all to a thief carrying five items.
- **Dance/Play with a ring.** If the dancer carries any of `0x7C` Filla's Might, `0x7D` Ninis's
  Grace, `0x7E` Thor's Ire, `0x7F` Set's Litany, the menu entry opens a sub-menu before the
  target prompt: entry 0 is the plain Dance/Play, then one entry per ring in inventory order.
  A ring spends one use and does not clear the target's spent flag. Tested by writing two
  rings into Nils's inventory. The Dance command itself (`0x08B95410`) was tested by writing
  the Dancer class pointer (`0x08BE165C`, class `0x40`) onto Nils — a real Ninian is still to do.
- **Support.** `+0x32..+0x38` are the seven support counters, in the order of the character's
  ROM support list (char struct `+0x2C` → 7 partner IDs, 7 starting values, 7 growths, count);
  `+0x39` has one bit per partner whose conversation has been seen. The Support entry appears
  when a counter sits exactly at its cap (`0x50` for C). The conversation moves it to `0x51`
  and sets the bit, on both units. Tested by writing `0x50` into Matthew's and Hector's counters.

### Visit, Door, Chest — the confirm signals — Confirmed (2026-10-01)

| Command | Where the unit stands | What changes |
|---|---|---|
| Visit (village) | on the tile | terrain `0x03` → `0x04` (closed); unit spent; a recruit appears in the player array |
| Visit (house `0x05`) | on the tile | nothing on the map; unit spent |
| Door | next to the door | door tile `0x1E` → floor `0x17`; one key/lockpick use |
| Chest | on the tile | terrain `0x21` (closed) → `0x20` (open); the item lands in the inventory; one use |

### A level-up blocks the spent flag — Confirmed

After the second heal, `+0x0C` stayed at `0x01` and the staff uses stayed unchanged across two
consecutive reads. The ASCII buffer read `"Lucius"` and `"…increased."` — a level-up screen was
up. Three `A` presses later the action committed: level `2 → 3`, exp `99 → 4`, Skl `+1`, staff
uses `6 → 5`, `+0x0C → 0x02`.

**Poll `+0x0C` bit 1 and keep pressing `A` until it sets.** A single post-action read is not
enough, and this will hit any action that grants experience.


---

## Menus

Every menu shares one struct layout:

```
+0x00  u8  entry count
+0x01  u8  highlight index (0-based, WRAPS)
+0x02  u8  index mirror
+0x03  u8  state -- 0x01 seen while open, 0x05 after dismissal (UNRELIABLE, see below)
```

**Indices wrap.** Up from index 0 on the 5-entry field menu lands on 4. This is what makes
`["A", "Up", "A"]` a structurally safe end-turn: from the top entry, one Up can only reach
`Unit` or `End`, never `Suspend`. Verified from memory.

### Menus are allocated dynamically — do NOT hardcode the address

Observed slots: `0x020251E8`, `0x020252C0`, `0x02025470`, and — in one 2026-08-27 session, for
the **action menu alone** — `0x0202532C`, `0x02024F60`, `0x020256F8`, `0x020250A4`. The *same*
logical menu appears in a different slot almost every time. Sub-menus and item lists shared the
same arena (`0x02025548`, `0x020255B4`, `0x020256F8` all seen).

`+0x03` is **not** a trustworthy open/closed test, and it fails in *both* directions:
`0x020251E8` read `0x05` while its menu was demonstrably live, and the item sub-menu read
`03 01 01 00` — state `0x00` — while it was the menu accepting input.

Stale copies survive. `0x020252C0` still held a plausible-looking `03 00 00 05` sub-menu while
the live sub-menu was at `0x020256F8`. Reading the address you used last time gives a
believable wrong answer, not an obvious one.

**Locate the live menu by behaviour instead** (3 calls, always correct):

```
snapshot_memory(address=0x02024000, length=8192)   # the UI arena; EWRAM-wide also works
press Down
diff_memory(predicate="changed", width=1)
   -> index byte + its mirror appear as an adjacent pair
   -> entry count is at (index address - 1)
```

> **Diff twice.** `press_sequence` returns when the input queue drains, not when the game has
> settled. The first diff after a press routinely catches a mid-transition frame — 30-70
> changes of sprite/OAM churn with no index pair in sight. Re-running the *same* diff a moment
> later returned the settled 4-7 changes with the pair obvious. This burned three lookups
> before it was recognised.

**Idle noise floor for the 8 KiB window at `0x02024000` is ~5 bytes**: `0x02024C84`,
`0x02024C8A`, `0x02024C8B`, plus one 16-bit counter whose address moves with allocation
(`0x02025154/55`, `0x02025010/11`, `0x020253DC/DD` all observed). Everything else in a
post-direction-press diff is signal.

Also useful as a cross-check: the highlight is drawn as tile rows near `0x020235A4` /
`0x02023624` with stride `0x80`, so a menu move shows up there too.

### Known menu contents

| Menu | Entries | Order |
|---|---|---|
| Field menu (cursor on empty tile) | 5 | `Unit`, `Status`, `Options`, **`Suspend`**, `End` |
| Unit action menu (Lyn, no adjacent enemy) | 2 | `Item`, `Wait` |
| Item list | = item count | the unit's inventory slots, **index == slot index** |
| Staff list | = staff count | only items of weapon type 4, in inventory order |
| Attack weapon list | = wieldable weapons | inventory order, wieldable only (Confirmed 2026-09-16: Eliwood 01,03,09 -> entries 0,1,2; Marcus 5 weapons -> 5 entries). **Picking an entry re-equips it at once and B does not undo it** — a cancelled forecast left the picked weapon in slot 0. The loaded weapon is confirmed at target select from `gBattleActor+0x4A`; `fe7_act`/`fe7_forecast` `weapon_slot` walk the list on that signal. A weapon with no target in range IS left off the list (Confirmed 2026-09-16: Hector at range 2 was offered only the Hand Axe), and a filtered list can have ONE entry, which `locateMenu` cannot detect — the weapon path then presses one A and confirms by effect. |
| Item sub-menu (after picking an item) | 3 | `Use`/`Equip`, …, and `Discard` last |
| **Preparations menu** | 5 | `Pick Units`, `Trade`, `Fortune`, `Check Map`, `Save` |

Full action-menu ordering (`Attack, Staff, Rescue, Item, Trade, …, Wait`) and the per-entry
signatures are in **Unit actions — staff, item, trade**, above.

### The Preparations menu uses a DIFFERENT layout

Not every menu follows the in-map struct. The prep menu stores:

```
0x0202543A  u8  highlight index
0x0202543B  u8  entry count (5)
```

Count comes **after** index here, the reverse of in-map menus. Verified by stepping the index
`0 → 1 → 2` and back to `1`, with the count byte holding steady at `5`.

Takeaway: **don't assume the layout — find the index by diff and then look at neighbours in
both directions** to work out where the count lives.

Action-menu and item-list labels **Confirmed** by labeling screenshot. Entry count varies with
context — expect a third action-menu entry (`Attack`) when an enemy is in range. FE7 orders the
action menu by priority with `Wait` always last, so **index = count-1 is reliably `Wait`**.

---

## Game mode byte — `0x02025080` (Unverified)

| Value | Meaning |
|---|---|
| `0x01` | map, cursor free *or* unit selected |
| `0x1A` | unit action in progress (after confirming a move) |
| `0x00` | seen with byte `+0x01 = 0x02` while a submenu was open |

Selecting a unit does **not** change this byte — use unit `+0x0C` bit 0 for that. Useful as a
cheap "did the game state move at all?" probe, but too coarse to identify a specific screen.

---

## Unit struct

Offsets are relative to the start of each 72-byte entry.

```
0x00  u32   character data pointer  -> ROM (0x08xxxxxx)
0x04  u32   class data pointer      -> ROM (0x08xxxxxx)
0x08  u8    level
0x09  u8    exp            (0xFF on enemies = does not accrue exp)
0x0A  u8    unknown        (0x00 in all observations)
0x0B  u8    roster index   (player 0x01+, enemy 0x81+)
0x0C  u32   state flags    (0x00400000 base; bit 0 = unit is selected/in motion)
0x10  u8    x position
0x11  u8    y position
0x12  u8    max HP
0x13  u8    current HP
0x14  u8    Str
0x15  u8    Skl
0x16  u8    Spd
0x17  u8    Def
0x18  u8    Res
0x19  u8    Lck
0x1A  u8    unknown        (zero in all observations)
0x1B  u8    rescue partner uid (carrier <-> passenger); 0 if none — see "Rescue pairs"
0x1C  u8[2] unknown        (zeros in all observations)
0x1E  u16[5] inventory     -> 5 slots, see encoding below
0x28  u8[8] weapon ranks   -> inferred, see below
0x32  u8[7] support counters, in ROM support-list order
0x39  u8    support bits   -> one per partner whose conversation has been seen
0x3C  u32   pointer        -> this unit's sprite record (see Sprite table)
0x43  u8    unknown, persists across phases -- NOT has-acted (see below)
0x45  u8    unknown, companion to 0x43
```

### "Has acted" lives in the `+0x0C` flags — Confirmed

**Low byte of `+0x0C` = `0x42` (bits 1 and 6) once a unit has acted this phase.**

Observed in Ch.22 Hector mode with a same-moment control inside the same array, which is what
makes this solid:

| Unit | `+0x0C` low byte | State |
|---|---|---|
| Eliwood | `0x00` | has not acted |
| Hector (just chose Wait) | `0x42` | spent |

Bit 0 (`0x01`) is transient and means **selected / in motion** — it sets when you pick the unit
up and clears when the action resolves.

> **Read the baseline before you press anything.** I twice mis-set the baseline by reading
> `+0x0C` *after* an input and concluded bit 0 was already set for deployed units. It wasn't —
> at the start of a player phase the low byte is `0x00`.

### `+0x43` / `+0x45` — NOT has-acted (corrected)

An earlier session recorded these as the has-acted marker, "Confirmed for enemies." **That was
wrong**, and the correction matters because it was the more confident-looking entry.

Disproof: after Hector moved and chose Wait, his entire `+0x40..+0x47` range read **all zeros**
while his `+0x0C` flags went to `0x42`. A spent player unit does not set these bytes.

Why the original evidence misled: the enemy sample was taken *after* the enemy phase had
finished and the player phase begun — by which point the real has-acted flags had already been
**cleared**. `+0x43`/`+0x45` were still set, so they looked like the marker. In fact they are
something that **survives a phase change**, which has-acted by definition does not.

What they actually are is unresolved. "Has moved from its starting tile" is a candidate worth
testing, since Brigand A (which never moved) also had them set — which would rule that out too.
Treat as unknown.

### Last-acted-unit record — `0x0202BD48` — Confirmed

Sits 8 bytes *before* the player unit array.

```
0x0202BD48  u32  roster index of the unit that last acted  (0x01 Lyn -> 0x82 Brigand B)
0x0202BD4C  u16  x of the tile it acted FROM
0x0202BD4E  u16  y of the tile it acted FROM
```

It stores the **origin**, not the destination (Brigand B moved to `(7,6)` but this read
`(2,6)`), which suggests it backs the move-undo feature.

**Upgraded from Inferred to Confirmed** by a move made deliberately to test it: Legault
(roster `0x08`) moved `(10,3)` → `(11,6)` and chose Wait, after which this record read
`08 00 00 00 | 0A 00 | 03 00` — his roster index and his *origin*, on a move whose start and
end tiles were both known in advance. The earlier reading was an after-the-fact interpretation
of an enemy move; this one was a prediction that held.

**Confidence: Confirmed** for `0x00`–`0x19` and the inventory block. The stat offsets
were validated two independent ways — Lyn's values match her canonical level-1 bases
exactly (16 HP / 4 Str / 7 Skl / 9 Spd / 2 Def / 0 Res / 5 Lck), *and* the HP fields
matched the 16/16 shown on screen. Two independent confirmations landing on the same
offsets is what separates this from pattern-matching noise.

### Deployment: `x = 0xFF` means benched — Confirmed

The player array holds the **entire recruited roster**, deployed and benched alike, with no
gaps. Undeployed units are marked by **`+0x10` (x) = `0xFF`**.

In Ch.22 Hector mode: slots 0–10 carried real coordinates (their map start positions) and
slots 11–28 all read `x = 0xFF`. So "who is deployed" is simply `x != 0xFF`, and the roster
never needs a separate list.

Deployment also shows in the state flags at `+0x0C`:

| `+0x0C` value | Meaning |
|---|---|
| `0x00200001` | deployed |
| `0x00200009` | benched (bit 3 set) |
| `0x0020000D` | benched, plus bit 2 |
| `0x04210009` | benched, extra high bits — seen on 3 units, one with Str 0 / Skl 0 (a dancer/bard) |
| `0x00000008` | one unit with Str 0, no items, `exp = 0xFF` |

**`x != 0xFF` does NOT prove a unit is on the map — Confirmed** (2026-09-29, Hector Ch.13).
The ten Lyn's-tale units (Lyn, Sain, Kent, Florina, Wil, Erk, Nils, Lucius, Rath, Wallace)
sat in player slots 13–20, 23 and 25 with real-looking coordinates — Nils on the same tile as
an enemy — no items, and `+0x0C = 0x00010009`. The ten units actually on the map all read
`+0x0C = 0x00000000`. The coordinates are left over from an earlier map. `fe7_state` now
requires `x != 0xFF` **and** bits 3 and 16 both clear. Bit 16 (`0x00010000`) = "away from the
party" is Inferred from this one observation.

**Bit 3 (`0x08`) = not deployed** is the reliable part (Inferred). The high half-word differs
between modes (`0x0040....` in Lyn mode, `0x0020....` here), so it is **not** an allegiance
field — do not use it to tell friend from foe. Use which array the unit is in for that.

### Detecting a live slot

Empty slots are fully zeroed **except** they retain a stale roster index byte at `0x0B`.
So don't test liveness on `0x0B`. Test the character data pointer at `0x00` — a live
unit always has a nonzero `0x08xxxxxx` value there.

### Inventory encoding

Each of the 5 slots is a u16, little-endian:

```
low byte  = item ID
high byte = uses remaining
```

Example — Lyn's slot 1 read `01 2E` → item `0x01`, `0x2E` (46) uses.

### Weapon ranks — `+0x28` — Confirmed

An identical value `0x1F` (31 = E rank worth of weapon exp) appeared at `0x28` on Lyn
and at `0x2A` on both brigands — consistent with an 8-byte rank array ordered
sword / lance / axe / bow / staff / anima / light / dark.

**Upgraded from Inferred to Confirmed** by watching it move: a unit that fought during an enemy
phase had `+0x28` go `181 → 184` (+3 weapon exp) in the same diff that showed it lose HP and
weapon uses. Weapon experience accruing exactly when a weapon is used is the behaviour this
field must have.

### What one round of combat changes

Read off a single unit that was attacked during an enemy phase:

| Offset | Change | Meaning |
|---|---|---|
| `+0x13` | 28 → 19 | current HP — 9 damage taken |
| `+0x09` | 0 → 6 | experience gained |
| `+0x1F` | 20 → 18 | weapon uses (high byte of the item u16), −2 |
| `+0x28` | 181 → 184 | weapon rank exp, +3 |

All four in one narrow diff, which makes this the cheapest way to detect "did combat happen and
what did it cost."

### Unit death

Observed on a unit killed during an enemy phase:

```
+0x13  current HP  -> 0
+0x0C  flags       -> 0x05
+0x32..+0x36       -> zeroed  (inventory tail)
+0x3C  pointer     -> zeroed
```

The character pointer at `+0x00` was **not** immediately cleared, so `+0x00` alone does not detect
death — test `+0x13 == 0`.

### `+0x46` — likely a distance/threat metric (Unverified)

When 18 enemy reinforcements spawned, `+0x46` **decreased on roughly a dozen player units at
once** (`15→12`, `14→12`, `16→14`, …). A field that moves on nearly every unit the instant enemies
appear closer looks like cached distance-to-nearest-enemy or a threat value. Worth confirming —
it would be directly useful for AI decisions.

---

## Combat forecast — FOUND, `0x0203A3F0` / `0x0203A470` — Confirmed

The derived combat stats (Atk / Hit / Crit / Avoid / AS) are **not computed at draw time** —
FE7 keeps two 128-byte `BattleUnit` structs, one per combatant, and the forecast panel is
just a rendering of them. Both are static globals, present at the same addresses across
save-state reloads and across both units tested.

| Struct | Address | What |
|---|---|---|
| `gBattleActor` | `0x0203A3F0` | the attacking unit |
| `gBattleTarget` | `0x0203A470` | the unit being attacked |

Size is `0x80` (128) bytes each, and they are adjacent.

### How to re-find them in one call

Each struct **begins with a copy of the 72-byte unit struct**, so the character pointer is
at `+0x00`. Searching EWRAM for a unit's character pointer therefore returns its live array
slot *and* its battle copy:

```
search_memory(bytes=[0xE8,0xCE,0xBD,0x08], region="EWRAM", align=4)
  -> 0x202BFD8  (live player slot 9)   0x203A3F0  (gBattleActor)
```

This is how they were located, and it is the robust way to re-derive them if a future
build or chapter moves them. Do **not** hunt for the numbers themselves.

### Layout

Offsets `0x00`–`0x47` are the ordinary unit struct, with three differences from the live copy:

| Offset | In the battle copy |
|---|---|
| `+0x13` current HP | **projected post-battle HP** — see the projection section below |
| `+0x1A` | **total Con** (the live unit reads `0` here) |
| `+0x1D` | **total Mov** (the live unit reads `0` here) |
| `+0x1E` inventory | reordered so the **equipped weapon is slot 0** |

`+0x1A` / `+0x1D` are worth knowing on their own — Con and Mov are not otherwise readable
from the live unit struct. Observed: Hero Con 9 / Mov 6, Mage Con 6 / Mov 5, Lord (Hector)
Con 13 / Mov 5, Armour Con 13 / Mov 4.

Offsets `0x48`–`0x7F` are the battle fields. All the stat fields are **u16**:

| Offset | Actor addr | Target addr | Field |
|---|---|---|---|
| `+0x48` | `0x0203A438` | `0x0203A4B8` | u16 weapon **after** the projected battle (low = item ID, high = uses) |
| `+0x4A` | `0x0203A43A` | `0x0203A4BA` | u16 weapon **before** (low = item ID, high = uses) |
| `+0x50` | `0x0203A440` | `0x0203A4C0` | u8 weapon **type** — 0 sword, 1 lance, 2 axe, 3 bow, 4 staff, 5 anima, 6 light, 7 dark |
| `+0x53` | `0x0203A443` | `0x0203A4C3` | s8 weapon-triangle **HIT** bonus |
| `+0x54` | `0x0203A444` | `0x0203A4C4` | s8 weapon-triangle **DMG** bonus |
| `+0x55` | `0x0203A445` | `0x0203A4C5` | u8 **terrain ID** of the tile this unit stands on |
| `+0x56` | `0x0203A446` | `0x0203A4C6` | u8 terrain **DEF** bonus |
| `+0x57` | `0x0203A447` | `0x0203A4C7` | u8 terrain **AVO** bonus |
| `+0x5A` | `0x0203A44A` | `0x0203A4CA` | **ATK** |
| `+0x5C` | `0x0203A44C` | `0x0203A4CC` | **DEF** — Def *or* Res, picked by the **opponent's** weapon type |
| `+0x5E` | `0x0203A44E` | `0x0203A4CE` | **AS** (attack speed) |
| `+0x60` | `0x0203A450` | `0x0203A4D0` | **HIT** |
| `+0x62` | `0x0203A452` | `0x0203A4D2` | **AVO** |
| `+0x64` | `0x0203A454` | `0x0203A4D4` | **effective HIT** — this is the number on screen |
| `+0x66` | `0x0203A456` | `0x0203A4D6` | **CRIT** |
| `+0x68` | `0x0203A458` | `0x0203A4D8` | **DODGE** (critical avoid) |
| `+0x6A` | `0x0203A45A` | `0x0203A4DA` | **effective CRIT** — this is the number on screen |
| `+0x70` | `0x0203A460` | `0x0203A4E0` | u8 level at battle start |
| `+0x71` | `0x0203A461` | `0x0203A4E1` | u8 exp at battle start |
| `+0x72` | `0x0203A462` | `0x0203A4E2` | u8 HP at battle start |

`+0x4C`, `+0x4D`, `+0x52` carry small values (`1`/`3`/`1`) whose meaning was not pinned
down. `+0x7B` / `+0x7C` also move during a forecast. Treat all of these as unknown.

**Displayed damage is not stored** — it is `my ATK − opponent DEF`, computed at draw time.
Both commits in this session confirmed it against real HP loss.

### The formulas — Confirmed

Every one of these was verified by *predicting the value first* and then reading it, and
then again by writing a stat and predicting how the field would move. Integer division
truncates.

```
ATK   = Str (or Mag) + weapon Mt + triangleDmg + supportAtk
DEF   = (opponent's weapon is magic ? Res : Def) + terrainDef + supportDef
AS    = Spd - max(0, weapon Wt - Con)
HIT   = weapon Hit + Skl*2 + Lck/2 + triangleHit + supportHit
AVO   = AS*2 + Lck + terrainAvo + supportAvo
CRIT  = weapon Crit + Skl/2 + supportCrit
DODGE = Lck + supportDdg

effHIT  = HIT - opponent AVO,   clamped to [0, 100]
effCRIT = CRIT - opponent DODGE, floor 0        <- when this unit is the ATTACKER
effCRIT = CRIT - opponent DODGE - 4, floor 0    <- when this unit is the DEFENDER
```

> **The defender's effective crit carries a constant `-4`.** This is not a mistake and not
> a one-off: it held across six readings spanning two attackers, three weapons, and
> changing values on both sides — including one where the attacker's DODGE was changed from
> 3 to 0 (defender effCRIT went 1 → 4) and one where the defender's CRIT was raised to 25
> against DODGE 9 (effCRIT = 12 = 25 − 9 − 4). The attacker never gets the `-4`.
>
> **Where the 4 comes from is unknown.** It is *not* a support bonus (supports land in
> `DODGE` itself, see below) and not terrain. It is also **not established whether the rule
> is "defender" or "enemy"** — every sample was a player unit attacking an enemy, so the
> two readings are indistinguishable. Testing it needs a forecast where an enemy is the
> actor, i.e. during the enemy phase.
>
> Practical consequence: **read `+0x6A`, do not recompute it.**

### Support bonuses are folded in — Confirmed by a live control

Recomputing these stats from base stats will silently disagree for any unit standing near
allies. Hector at `(11,6)` read DEF 15 / AVO 31 / CRIT 8 / DODGE 9 while his base formulas
give 14 / 26 / 6 / 4 — `+1 Def, +5 Avo, +2 Crit, +5 Ddg`, with ATK and HIT unaffected.

Proven, not assumed: writing `x = 20` into the five player units within three tiles and
re-entering the forecast dropped every one of those fields to **exactly** the base-formula
value. Raven, who had no allies in support range, matched the bare formulas from the start.

**So `+0x5A`–`+0x6A` are the game's own numbers, and they are the only trustworthy source.**
The formulas above are for sanity-checking a read, not for replacing it.

### Terrain is folded in too — Confirmed

The enemy mage at `(8,7)` carried terrain ID `29` with `terrainDef = 1`, `terrainAvo = 20`
at `+0x56` / `+0x57`, and its DEF and AVO were exactly base `+1` and `+20`. Terrain ID `23`
(the tiles at `(9,6)` and `(11,6)`) gives `0` / `0`.

This makes `+0x55` a **second, independent read of the terrain ID** for two tiles at once.

> **Both readings were re-confirmed against the terrain array on 2026-08-29** (same chapter):
> `(8,7)` is `0x1D` and `(9,6)` / `(11,6)` are `0x17`. And the ID → name table is now fully
> enumerated — `29` = `0x1D` is a **Pillar**, not a forest. The guess from bonuses alone was
> wrong; see "The map layers → Terrain ID → name".

### Weapon triangle — Confirmed, including reaver weapons

Hector (Iron Axe) vs an enemy holding an **Axereaver** read `+0x53 = 0xE2` (−30 hit) and
`+0x54 = 0xFE` (−2 dmg) on Hector, and `+30` / `+2` on the enemy — the reaver's reversed,
doubled triangle, exactly. A plain axe-vs-anima matchup read `0` / `0` on both sides.

### The two ways a defender's block can read "no attack" — Confirmed (Ch.7x, Ch.8)

Both were seen live and they mean different things:

| Signal | Meaning |
|---|---|
| effective hit / crit at `+0x64` / `+0x6A` read `0xFF` | the game never computed this side — it has **no weapon usable at the combat range** (a sword at range 2, a bow at range 1, nothing at all). Its whole block is leftovers. |
| numbers valid, weapon uses unchanged (0 blows), `+0x13` projected HP = 0 | the side is real but the all-hits projection **killed it before its swing**. It counters exactly when the attacker's first blow misses. |
| numbers valid, 0 blows, projected HP > 0 | leftovers — not seen live, kept as the fallback verdict |

Erk vs a merc at (10,3)→(11,2) was the first case (a diagonal is range 2); Kent vs a 1 HP
brigand at range 1 was the second (hit 70%, 0 blows, projected 0).

### Displayed hit is not the real hit — the 2-RN rule

A blow lands when the integer average of two rolls in 0–99 is below the displayed hit, so
`P(hit) = #{(r1,r2): r1 + r2 < 2h} / 10000`. Closed form, k = 2h − 1: pairs with sum ≤ k
number (k+1)(k+2)/2 for k ≤ 99 and 10000 − (199−k)(200−k)/2 above. Displayed 50 → 50.5%,
70 → 81.7%, 80 → 91.8%, 85 → 95.4%, 30 → 18.3%. Crit is one roll, so displayed = true.
`fe7_forecast` prints both. This is arithmetic on the on-screen number, not a read of the
RNG state.

### `+0x13` is a projection, NOT a prediction — Confirmed, and this matters

At target select, both `+0x13` fields hold post-battle HP and both weapon-uses counts have
been decremented. It is very tempting to read this as an outcome oracle. **It is not.**

It is a deterministic **"every blow connects, no criticals"** projection:

- It is byte-identical across a `B` → `A` round trip out of and back into target select
  (a 512-byte diff over the whole pair returned **0 changes**).
- Setting the target's Lck to 90 drove the actor's `effHIT` to **0** — and the projection
  *still* showed the target at 0 HP. A 0%-to-hit attacker cannot roll two hits.

Two attacks were committed to check it against reality, and both diverged:

| | projection | actual |
|---|---|---|
| Raven → mage | Raven 26→16, mage 22→**0** | Raven 26→16, mage 22→**22** (both swings missed) |
| Hector → armour | Hector 14→7, enemy 15→**0** | Hector 14→7, enemy 15→**4** (one of two swings missed) |

The *attacker's* HP matched both times only because the single enemy counter happened to
connect both times. Do not read that as reliability.

**What it is genuinely good for:** `uses(+0x4A) − uses(+0x48)` is the **number of attacks
that side will make**, which is the doubling indicator. Verified on five samples including
a negative one (Raven with a Tomahawk, AS 4 vs AS 7, showed 1 attack; with a Hand Axe,
AS 16 vs AS 7, showed 2). And `+0x13` answers *"can this kill at all?"* — if the projection
does not reach 0, no sequence of rolls will.

### Target readback — solved

`gBattleTarget` identifies the enemy currently under the target cursor, by its own copy of
the unit struct: `+0x0B` roster index, `+0x10`/`+0x11` tile. Reading `0x0203A47B` and
`0x0203A480`/`0x0203A481` at target select returned `0x91` and `(8,7)` — the correct enemy.
This is the readback `fe7_act(action:"attack")` has been missing.

**Not demonstrated: that it updates as you cycle targets with Left/Right.** No board
position with two valid targets was available, and manufacturing one by writing an enemy's
coordinates failed (see negative results). The mechanism makes updating near-certain, but
it is **Unverified** and should be checked the first time two targets are genuinely in range.

### Gating a read — the structs go stale, they are not cleared

The pair persists after you back out, holding a mixture of old and scratch values, exactly
like the movement grid does. Backing out to the weapon list **zeroes `gBattleTarget +0x04`**
(the class pointer) and overwrites some of the target's stat fields with the *actor's*
weapon-preview numbers.

```
gate: read32(0x0203A474)  (gBattleTarget +0x04, class pointer)
      nonzero and 0x08xxxxxx  ->  a target is selected, the pair is live
      zero                    ->  stale, do not read
```

Cross-check available for free: at target select the ASCII buffer at `0x0202A5B4` holds
**the target's equipped weapon name** ("Thunder", "Axereaver" both observed).

### Reproduction recipe

From the saved board (turn 5, player phase, Raven = player slot 9 at `(9,6)` with his
action menu open, enemy slot 16 = a Mage at `(8,7)` holding Thunder):

```
press_sequence(["A","A"], frames=4, release_frames=40)   # Attack -> weapon -> target select
read_range(0x0203A3F0, 256)
```

Expected, exactly:

```
gBattleActor  (Raven, Hand Axe Mt7/Hit60/Wt12/Crit0, Str13 Skl19 Spd19 Def9 Res5 Lck3 Con9)
  ATK 20   DEF 5    AS 16   HIT 99   AVO 35   effHIT 65   CRIT 9   DODGE 3   effCRIT 9
gBattleTarget (Mage, Thunder Mt8/Hit80/Wt6/Crit5, Str7 Skl7 Spd7 Def3 Res8 Lck0 Con6, forest)
  ATK 15   DEF 4    AS 7    HIT 94   AVO 34   effHIT 59   CRIT 8   DODGE 0   effCRIT 1
```

Note `DEF 5` on the actor — that is Raven's **Res**, because the mage attacks with magic;
his Def of 9 is not used. Back out with `B`; **a third `A` commits the attack.**

The whole pair is reproducible from a cold read in about three calls.

---

## Known IDs

Class and character IDs were read directly from the ROM structs (offset `0x04` of each);
the **names** attached to them are inferred from game knowledge.

### Class data struct

```
0x00  u16  name text ID
0x02  u16  description text ID
0x04  u8   class ID
```

**Class ID is computable from the pointer — no ROM read needed.** Class structs are `0x54`
(84) bytes apart:

```
class ID = (class_ptr - 0x08BE015C) / 0x54
```

**Confirmed** by back-testing against a value derived independently in an earlier session: the
Lyn-mode Brigand pointer `0x08BE1410` yields exactly `0x39`, matching the Brigand ID already
in this document. Division came out exact on every pointer tested, which is itself evidence
the base and stride are right.

| Class ID | Class | Class pointer | Confidence |
|---|---|---|---|
| `0x01` | Lord (Eliwood) | `0x08BE01B0` | Inferred |
| `0x02` | Lord (Lyn) | `0x08BE0204` | Inferred |
| `0x03` | Lord (Hector) | `0x08BE0258` | Inferred |
| `0x12` | — (heavy armour: HP 40, Def 17) | `0x08BE0744` | Unverified |
| `0x2A` | — (promoted: HP 36, Str/Skl 20) | `0x08BE0F24` | Unverified |
| `0x39` | Brigand | `0x08BE1410` | Inferred |

The three Lord IDs cross-validate nicely: slots 0/1/2 of the Ch.22 roster compute to classes
3/1/2 and carry roster indices 1/2/3, which is exactly Hector / Eliwood / Lyn in a Hector-mode
file.

### Character data struct

```
0x00  u16  name text ID
0x02  u16  description text ID
0x04  u8   character ID
0x05  u8   default class ID
0x06  u8   portrait ID
```

**Struct stride is `0x34` (52 bytes) — Confirmed.** Originally inferred from two brigands
sitting `0x34` apart; re-confirmed across a 29-unit roster in Ch.22, where consecutive
character pointers were consistently `0x34`-aligned.

**`char ID = (char_ptr - 0x08BDCE18) / 0x34` — Confirmed** (2026-09-27). Read straight from
ROM: for entries `0x00`–`0x07` and `0x2C`–`0x2F`, the struct's own ID byte at `+0x04` equals
its table index every time. `fe7_state` prints it as `chNN` on every unit line — PLAYERS,
ENEMIES and GREEN (the last two since 2026-09-29, so a recruitable enemy can be told from
the generics of its class).

The earlier "contradiction" (Lyn's-tale Lyn at `0x08BDCEB4` → `0x03`, but Ch.22 Lyn at
`0x08BDD73C` → `0x2D`) was the first explanation: **FE7 stores two character entries for
Lyn**, `0x03` for her own tale and `0x2D` for the main game. Both have name text ID `0x04DE`,
class `0x02` and portrait ID `0x16`. The same doubling applies to Kent (`0x17`/`0x2F`), Sain
(`0x18`/`0x30`), Wil (`0x0D`/`0x2E`), Florina (`0x1D`/`0x31`) and Rath (`0x1C`/`0x32`), and
Nils has a third entry (`0x29`) for the final chapter. The full playable list is in
`overlay/names.json`.

| Character ID | Who | Confidence |
|---|---|---|
| `0x03` | Lyn (Lyn's tale) | Confirmed (name visible on screen) |
| `0x2D` | Lyn (main game) | Confirmed (Ch.22, only unit with class `0x02`) |
| `0x0D` Wil, `0x10` Lucius, `0x1C` Rath, `0x1D` Florina, `0x23` Matthew, `0x26` Nils, `0x2C` Wallace | Lyn's tale party | Confirmed (live Ch.10 read, each matches its unique class) |
| everything else in `overlay/names.json` | playable cast | Inferred from the public FE7 character table |
| `0x20` | Heath | Confirmed (live read 2026-09-29: enemy slot 35, the unit under the cursor at (0,15), pointer `0x08BDD498`) |
| `0x87`, `0x88` | Generic brigands | Unverified |

### The item table — `0x08BE222C` in ROM — Confirmed

Every weapon's Mt / Hit / Wt / Crit / range / durability is readable straight out of ROM,
which is what makes the combat forecast *predictable* rather than merely readable.

```
entry(itemID) = 0x08BE222C + 0x24 * itemID        (36-byte entries, item 0 is a null entry)
```

| Offset | Size | Field |
|---|---|---|
| `0x00` | u16 | name text ID |
| `0x02` | u16 | description text ID |
| `0x04` | u16 | use-description text ID |
| `0x06` | u8 | **item ID** (redundant, good for validating the base) |
| `0x07` | u8 | **weapon type** — 0 sword, 1 lance, 2 axe, 3 bow, 4 staff, 5 anima, 6 light, 7 dark, **9 = consumable / non-weapon item**; bit 7 set = ballista |
| `0x08` | u32 | attribute flags |
| `0x14` | u8 | **max uses** |
| `0x15` | u8 | **Mt** |
| `0x16` | u8 | **Hit** |
| `0x17` | u8 | **Wt** |
| `0x18` | u8 | **Crit** |
| `0x19` | u8 | **range**, packed — **high nibble = min, low nibble = max** |
| `0x1A` | u16 | cost per use |

Found by searching ROM for Iron Sword's stat block, which is unique:

```
search_memory(bytes=[0x2E,0x05,0x5A,0x05,0x00,0x11,0x0A,0x00],
              address=0x08000000, length=16777216)   -> exactly 1 match, 0x08BE2264
entry base = 0x08BE2264 - 0x14 = 0x08BE2250 = entry(1)
```

**Confirmed** by decoding five consecutive entries and matching all of them against known
FE7 values: Iron Sword 5/90/5/46, Slim Sword 3/100/2/30, Steel Sword 8/75/10/30,
Silver Sword 13/80/8/20, Iron Blade 9/70/12/35. The range nibble order was settled by the
ballista entries (`0x34`–`0x36`), which read `0x3A` = 3–10.

Item IDs confirmed this session by reading the name out of `0x0202A5B4` while the item was
equipped in a forecast:

| ID | Item | Mt | Hit | Wt | Crit | Range | Uses |
|---|---|---|---|---|---|---|---|
| `0x01` | Iron Sword | 5 | 90 | 5 | 0 | 1 | 46 |
| `0x0D` | (sword) | 9 | 75 | 7 | 30 | 1 | 20 |
| `0x1E` | **Axereaver** | 10 | 70 | 11 | 5 | 1 | 15 |
| `0x1F` | **Iron Axe** | 8 | 75 | 10 | 0 | 1 | 45 |
| `0x28` | **Hand Axe** | 7 | 60 | 12 | 0 | 1–2 | 20 |
| `0x29` | Tomahawk (A rank) | 13 | 65 | 14 | 0 | 1–2 | 15 |
| `0x38` | **Thunder** | 8 | 80 | 6 | 5 | 1–2 | 35 |

`0x1F` was previously **Inferred** as Iron Axe from two brigands; the ROM entry matches
FE7's Iron Axe exactly, so it is now **Confirmed**. `0x1E`, `0x28` and `0x38` were named
directly from the text buffer during a forecast.

#### The offsets above are correct — re-verified 2026-08-27

A later session suspected the block was off by one (uses at `+0x15` rather than `+0x14`). It is
not; the table as written is right. Four more entries were decoded and every field, **including
the `+0x1A` cost-per-use**, matches canonical FE7:

| ID | Item | type | uses `+0x14` | Mt | Hit | Wt | Crit | range `+0x19` | g/use `+0x1A` |
|---|---|---|---|---|---|---|---|---|---|
| `0x28` | Hand Axe | 2 axe | 20 | 7 | 60 | 12 | 0 | `0x12` 1–2 | 15 |
| `0x3E` | **Lightning** | 6 light | 35 | 4 | 95 | 6 | 5 | `0x12` 1–2 | 18 |
| `0x4A` | **Heal** | 4 staff | 30 | 0 | 100 | 2 | 0 | `0x11` 1–1 | 20 |
| `0x6B` | Vulnerary | **9** | 3 | 0 | 0 | 0 | 0 | `0x11` | 100 |

`uses × cost` reproduces the shop price in every case (Hand Axe 300, Lightning 630, Heal 600,
Vulnerary 300), which is an independent check on the whole block's alignment.

**Filtering by `+0x07` is how you build the staff list and the attack weapon list** — the
in-game staff list contains exactly the type-4 entries of the unit's inventory, in inventory
order. Confirmed: Lucius carried `0x3E` (type 6) and `0x4A` (type 4), and his staff list had
count 1.

### Item IDs

| Item ID | Item | Max uses | Confidence |
|---|---|---|---|
| `0x01` | Iron Sword | 46 | **Confirmed** |
| `0x6B` | Vulnerary | 3 | **Confirmed** |
| `0x1F` | Iron Axe | 45 | Inferred |
| `0x3E` | **Lightning** (light tome) | 35 | **Confirmed** — ROM stats + price match |
| `0x4A` | **Heal** (staff) | 30 | **Confirmed** — ROM stats + price match, and using it healed `10 + Mag` |

`0x01` and `0x6B` were upgraded from Inferred to Confirmed by a labeling screenshot of Lyn's
item list, which rendered them as "Iron sword 46 / Vulnerary 3 / Vulnerary 3" — matching the
IDs and durabilities already read from her inventory block.

`0x1F` (Iron Axe) is now **Confirmed** — see the item table section immediately above; its
ROM entry reads 8 Mt / 75 Hit / 10 Wt / 45 uses, which is FE7's Iron Axe exactly.

> **Prefer the ROM item table to this list.** It is complete, authoritative, and one read
> away. This table is only a convenience index of IDs seen in play.

---

## Worked example

The state these offsets were derived against — useful as a regression fixture.

**Lyn** — `0x0202BD50`, char `0x03`, class `0x02`, at `(13, 7)`
Lv 1, HP 16/16, Str 4, Skl 7, Spd 9, Def 2, Res 0, Lck 5
Inventory: Iron Sword (46), Vulnerary (3), Vulnerary (3)

**Brigand A** — `0x0202CEC0`, class `0x39`, at `(3, 2)`
Lv 2, HP 21/21, Str 5, Skl 1, Spd 3, Def 3, Res 0, Lck 2 — Iron Axe (45)

**Brigand B** — `0x0202CF08`, class `0x39`, at `(2, 6)`
Lv 1, HP 20/20, Str 5, Skl 1, Spd 2, Def 3, Res 0, Lck 0 — Iron Axe (45)

Lyn was the only unit in the player array; every other slot was zeroed. Objective was
"Seize gate", tactician "Mark", early Lyn-mode chapter.

---

## Corrected findings

- **`0x0202BC0A` IS the cursor position** — this file previously recorded the opposite,
  and that entry was wrong.

  The original reasoning: it read `(13, 7)` while Lyn stood at `(13, 7)`, which looked
  like a coincidence; moving the cursor two tiles right didn't change it; and it later
  went `13` → `14` exactly when the turn advanced, suggesting an event counter.

  What actually happened is two separate effects stacking:

  1. The field **does not update live** — it syncs only across a menu/turn transition,
     which is why cursor movement appeared to leave it untouched.
  2. The value that "disproved" it was misread. Two Right presses from x=13 were expected
     to give 15, and 14 was treated as a mismatch — but **the map edge is x=14**, so the
     cursor was blocked and 14 was correct all along.

  So a stale-looking field plus an unrecognised map boundary produced a confident wrong
  conclusion. The real lesson isn't the original "one sample isn't a match" — it's that
  **a failed prediction has at least two explanations** (the hypothesis is wrong, or the
  prediction was), and ruling out the second needs its own check.

  Re-derived and confirmed in the follow-up session; see the Cursor section.

---

## Open questions

- ~~**Objective text**~~ — **RESOLVED by screenshot, 2026-08-27.** The status window renders
  the objective and the turn limit directly: this chapter reads **"Defend Nils"** with
  **"5 / 11 Turn"**. So it is a DEFEND map on an 11-turn limit, not a rout — which changes
  how it should be played. Still not located in RAM as ASCII (the text buffer never held it),
  so this is a rendering-only find; locating the encoding is still open, but the gameplay
  question it was blocking is answered

- ~~Gold~~ — **RESOLVED 2026-10-14: `0x0202BC00`, u32**, by spend-and-diff at an armoury. See "Gold".
- ~~Chapter / map ID~~ — **RESOLVED 2026-11-08: `0x0202BC06`**, see "Chapter index".
- ~~**Terrain / map tile array**~~ — **RESOLVED 2026-08-29: `0x0202E3E0`**, one of seven
  statically-addressed map layers catalogued at `0x0202E3DC`. Found exactly by the suggested
  method — a shape sweep of IWRAM + EWRAM for evenly-spaced row-pointer tables — which
  returned 8 hits and no noise. See "The map layers". Follow-ups that are now cheap and still
  open: what `gBmMapHidden` / `gBmMapOther` are for (both all-zero here), confirming
  `gBmMapFog` on an actual fog-of-war chapter, and what event mutates the terrain array
  between Preparations and turn 1
- ~~**True map dimensions**~~ — **RESOLVED TWICE. 2026-08-29: read them directly from
  `gBmMapSize` at `0x0202E3D8` (`u16 width`, `u16 height`) — Confirmed, and it agrees exactly
  with the older derivation below, which is now a cross-check rather than the source.**
  2026-08-28: they fall out of the movement grid's row-pointer table. width = `stride - 2`, height = `row_count - 4` (borders are asymmetric —
  2 leading rows AND 2 trailing, but no leading column). Ch.1 = 15×10, Ch.7 = 20×14,
  Ch.22 = 22×23 by formula. Both Inferred; the raw stride and row count are Confirmed. See
  Movement range for the evidence and for why indexing must not use these
- ~~**Derived combat stats** (Atk / Crit / Hit / Avoid)~~ — **RESOLVED: the `BattleUnit`
  pair at `0x0203A3F0` / `0x0203A470`.** See the Combat forecast section. Three follow-ups
  remain open:
  - **Where the defender's `-4` effective-crit constant comes from**, and whether the rule
    is "defender" or "enemy" — every sample was a player attacking an enemy, so the two are
    indistinguishable. Needs a forecast captured during the **enemy phase**
  - **Whether `gBattleTarget` updates as Left/Right cycle targets.** Near-certain but
    undemonstrated for *attack*. For **staff** targeting the equivalent question is now
    **resolved**: the highlighted target pointer does update on `Right`, and the general
    diff-based locator in "Unit actions" finds it for attack targeting too
  - **`+0x4C` / `+0x4D` / `+0x52` / `+0x7B` / `+0x7C`** in the `BattleUnit` tail
- **Whether weapon durability is consumed on a miss.** Two committed battles say **no** —
  Raven missed every swing and his Hand Axe stayed at 20/20 uses, while Hector landed one
  of two swings and spent exactly 1. This contradicts the usual understanding of FE7 and
  rests on 2 observations; treat as **Inferred** and re-test
- ~~**Terrain ID → name mapping**~~ — **RESOLVED 2026-08-29, all 65 entries `0x00`–`0x40`.**
  See "The map layers → Terrain ID → name". Note the correction: `29` is **Pillar**, not
  forest. What is still missing is the numeric **terrain bonus** table (avoid / def / res /
  heal) as a lookup — a ROM search for it failed, so read the bonuses per-tile from
  `BattleUnit +0x56/+0x57`
- Whether `+0x43` vs `+0x45` encode different things (moved vs acted?), and confirming either
  on a *player* unit
- Purpose of the second `"Mark"` copy at `0x02020160`
- Exact sync trigger for the play-state cursor copy at `0x0202BC0A`
- Unit-state bit `0x1000` at `+0x0C` = DROPS LAST ITEM on death (Confirmed 2026-09-17: the longbow archer that drops read 0x1000, a non-dropper 0; 0x400000 marked units that had acted). Killing such a unit with a 5-item unit halts the game on a 6-entry item list (the unit's items in order, the drop last; A sends the highlighted entry to Merlinus at once, no confirm). The prompt text is NOT in the text buffer — detect it as an open menu with count = items+1 via `locateMenu`, receiver/dropper from the battle structs. `fe7_inventory_full` answers it.
- Meaning of the remaining `0x00400000` state flag bits at unit `+0x0C` (bit 0 is known:
  selected/in motion)
- The menu allocator — which slot a given menu lands in, and why it varies between runs
- **The 5th entry of Lucius's action menu at (10,2)** — count went 4 → 5 when a green NPC
  became adjacent. `Talk` and `Rescue` are both plausible; not probed because his action had
  already been spent. Matters only if a tool derives indices from the count
- **Whether green / NPC units can be traded with.** They *can* be staff-targeted (Confirmed);
  the trade probe only ever had blue candidates
- **What the `Attack` weapon list does with a weapon the unit cannot wield.** Hector's list had
  count 3 against 4 carried items, which is consistent with "equippable only", but the rule was
  not tested against rank restrictions
- **The trade-screen cursor struct.** The column and row bytes were located by diff and their
  semantics confirmed by effect, but the enclosing struct was not decoded — no count field was
  found next to either byte, so the row count has to come from the inventory, not the UI
- ~~Whether a separate NPC / green-unit array exists~~ — **RESOLVED: it does, at `0x0202DCD0`.**
  See the green-array section.
- What else besides occupancy and `0xFF` can make the game refuse a destination that the cost
  map says is reachable. Green units accounted for every case observed so far, but that is not
  proof there is no other cause

---

## Method notes

- **Dump all of RAM to disk in one call and analyse it locally.** `bridge.lua` drains its
  whole request buffer every frame, so `read_range` calls can be **pipelined**. A Node script
  that fires 8 + 64 of them with `Promise.all` dumps IWRAM (32 KiB) *and* EWRAM (256 KiB) in
  **0.2 s wall-clock** — against ~15 minutes doing it one MCP call at a time. This is what
  made the map-layer sweep practical, and it should be the default opening move for any
  structural hunt: dump, then grep/scan the files with ordinary tooling.

  ```js
  import { MgbaClient } from "~/Desktop/repos/mcp-mgba/dist/mgba.js";
  const m = new MgbaClient("127.0.0.1", 8765);
  const proms = [];
  for (let off = 0; off < 0x40000; off += 4096)
    proms.push(m.call("read_range", { address: 0x02000000 + off, length: 4096 }));
  const ewram = Buffer.concat((await Promise.all(proms)).map(Buffer.from));
  ```

- **Search the ROM as a file, not through the emulator.** `Fire Emblem (USA, Australia).gba`
  is on disk. Scanning it for a 32-bit literal instantly answers "is this RAM address a
  compile-time global or a runtime allocation?" — which is exactly the question that decides
  whether an address is safe to hardcode across chapters. The seven map-layer bases were all
  found sitting together in one literal pool this way, which settled their per-chapter
  stability more convincingly than a second map would have.

- **Search and diff run inside the emulator now.** The forked `mcp-mgba`
  (`~/Desktop/repos/mcp-mgba`, branch `feat/memory-search-and-input-sequence`) adds
  `mgba_search_memory`, `mgba_snapshot_memory`, `mgba_diff_memory`, and
  `mgba_press_sequence`. An EWRAM sweep is one call instead of 64, and there's no
  4096-byte cap because only the matching addresses cross the wire.

- **The narrowing loop is what actually finds things.** This is how the cursor was
  located, start to finish:

  1. `mgba_snapshot_memory(name="cur0", region="EWRAM")`
  2. `mgba_press_sequence(["Right"])`
  3. `mgba_diff_memory(name="cur0", predicate="increased", width=1, store_as="curA")`
     → 41 hits, of which 7 read `13 → 14`
  4. Move again, then `mgba_search_memory(value=<new value>, width=1, candidates="curA")`
     to intersect by value

  `store_as` keeps the full candidate set inside mGBA, so a first pass matching thousands
  of addresses costs nothing to carry forward. `predicate="increased"` is far more
  selective than `"changed"` and is usually the right first filter.

- **Beware the "adjacent pair" heuristic.** In-map menus store index and mirror side by side,
  so an adjacent pair of bytes that both changed looks like a strong signal. It produced a
  false positive on the Preparations screen: `0x02024F16`/`0x02024F17` both "increased to 2"
  and looked exactly like an index+mirror, but they are the **high bytes of a pointer**
  (`0x020254E8`) that happened to move. The reliable filter is **consistency across two
  successive steps** — press Down twice and keep only addresses that read 1 then 2. That left
  the single correct answer.

- **A unique value makes a labeling screenshot unambiguous.** Before labeling a candidate,
  search EWRAM for its value. If exactly one address holds it, a screenshot showing that number
  can only be referring to that address, so the label carries no ambiguity. If many addresses
  hold it, a screenshot proves nothing about *which* one.

- **Measure the noise floor before believing a diff count.** In a hot region, "N changes on
  action X" is meaningless until you know how many bytes change when you do *nothing*. IWRAM
  churns **3402 of its 32768 bytes** while the game sits idle on the map; EWRAM churns **9**.
  So an IWRAM diff reporting ~3500 changes is reporting *approximately nothing*. Snapshot, wait,
  diff with `store_as` to capture the floor, then diff again after the real action with
  `exclude=` naming it. This is what finally produced the movement grid after four failed hunts.

- **You don't need `advance_frames` to let time pass.** This build has no `pause`, so the
  emulator free-runs between tool calls and each round-trip is already tens of frames. Use
  `advance_frames` only for frame-precise timing — it costs a round-trip *per frame* here, so a
  120-frame call takes over two minutes, while simply issuing the next call gives you a
  perfectly good noise window for free.

- **Narrow the region when you can guess the struct.** Diffing the 128-byte play-state
  struct across a turn returned 3 changes. Diffing all of EWRAM across the same turn
  returned 4073, nearly all dialogue and tile buffers around `0x02004000`. EWRAM-wide is
  for when you have no idea where to look.

- **Timing trap: a turn is not over when the input finishes.** `mgba_press_sequence`
  waits for the *input queue* to drain, not for the game to respond. Diffing immediately
  after an end-turn showed the turn counter unchanged — the enemy phase was still running.
  It only incremented on a later read. Any automation that acts on a post-turn diff must
  wait for the game to settle, not just for the buttons to land. (Finding the phase
  indicator would make this checkable instead of a guess — see Open questions.)

- **Predict the value, then search for it.** The strongest single move available, and the
  one that found the combat forecast. Weapon stats are in ROM and unit stats are in RAM, so
  Atk / Hit / Crit / AS can all be *computed* before you look — an address holding a number
  you derived from first principles is far better evidence than an address that merely
  changed. Every forecast field here was confirmed that way, and then re-confirmed by
  writing a stat and predicting how the field would move.

- **A struct that starts with a copy of another struct is findable for free.** The
  `BattleUnit` pair was located in one call by searching EWRAM for a unit's character
  pointer: the live slot and the battle copy both came back. Before running a diff, ask
  whether the thing you want *embeds* something you can already address.

- **"It reproduces exactly" is not "it is correct."** The forecast's projected HP was
  byte-identical across a menu round trip, which made it look like a reliable outcome
  oracle. It is a deterministic all-hits projection, and both committed attacks diverged
  from it. Determinism only rules out randomness; it says nothing about meaning. The test
  that settled it was forcing the attacker's hit rate to 0 and watching the projection
  still kill the target.

- **A struct you cannot address can still be found by what moves in it.** Every unit-target
  selection state (staff target, trade partner, rescue target) keeps the highlighted unit's
  struct pointer in a dynamically-allocated slot. Snapshot `0x02024000`+8192, press `Right`,
  diff `width=4`, and take the entry whose before *and* after are both `0x0202xxxx` unit
  addresses. Three different selection states, three correct hits, no hardcoded address.

- **Confirm from memory, not from the screen.** Screenshots invite misreading pixels.
  Everything here was cross-validated against memory instead: Lyn's stats match her
  canonical level-1 bases on the same offsets that hold her on-screen HP; the cursor's
  pixel coordinates equal its tile coordinates × 16; seven independent mirrors agreed
  through four moves. Two independent things landing on the same offsets is what turns a
  plausible offset into a confirmed one.

- **Capabilities on this mGBA build** (via `mgba_get_info`): `pause`, `unpause`, and
  `frameAdvance` are **missing**, so reads come from a running emulator and are not atomic
  snapshots — fine for turn-based states, be wary mid-animation. `runFrame` and `step`
  *are* present, and the bridge falls back to them, so `mgba_advance_frames` still works.

- **Save state before anything destructive.** `mgba_save_state` to an explicit *path*
  rather than a numbered slot avoids clobbering your own saves.

- **Menu navigation blind is safe by structure, not by luck.** In the field menu,
  **Suspend** sits directly above **End** — picking it save-quits the chapter. The menu
  wraps, so a single **Up** from the top entry (`Unit`) can only ever land on `Unit` or
  `End`, never `Suspend`. `["A", "Up", "A"]` from an empty tile is therefore a verified-safe
  end-turn, and was used as such. Confirm the outcome by reading the turn counter
  afterwards rather than by looking at the screen.

- **Open `A` on an empty tile, not on a unit.** `A` over a unit selects it for movement;
  over empty ground it opens the field menu. Check the unit arrays for occupancy first —
  cheaper and more reliable than assuming.

---

# The Preparations screen — mapped 2026-09-10

**Everything in this section was measured on Chapter 7x ("The Black Shadow"), Lyn mode,
US release, 12-unit roster, 10-unit deployment cap, map 15×17.** Where a claim was
cross-checked against an earlier session's Ch.22 Hector-mode note that is said explicitly.
Nothing here has been re-run on a second chapter unless stated, and the prep screen's
structures are all *dynamically allocated procs*, so every address below must be located
by behaviour, never hardcoded.

## Detecting that Preparations is up — `phase == 0x40 && turn == 0` — Confirmed

`0x0202BC07` (phase) reads `0x40` at Preparations, the same value as the green/NPC phase,
so phase alone does not identify prep. `0x0202BC08` (turn) reads **0** at Preparations and
is ≥ 1 from the moment the chapter starts, so the **pair** is the discriminator.

Observed on Ch.7x; the same pair (`0x40`, turn 0) was reported by `fe7_state` at Ch.22
Hector-mode Preparations, so this is two chapters and two modes.

## Leaving prep — the exact Start transition — Confirmed (Ch.7x)

Recipe: on the prep menu press `Start` (hold 6 frames), then poll `0x0202BC00`+16.

| | before | ~0.5 s | ~1.5 s and after |
|---|---|---|---|
| `0x0202BC07` phase | `0x40` | `0x40` | **`0x00`** (player phase) |
| `0x0202BC08` turn | `0` | `0` | **`1`** |
| `0x0202BC0A/0B` cursor copy | `07 0B` | — | `0C 0E` (jumps to the lord) |
| `0x0202BC0C` | `0x50` | — | `0x40` |

So a tool must poll for **`phase == 0x00 && turn == 1`**, not merely for the press to drain.
It settled between 0.5 s and 1.5 s in three runs. An EWRAM-wide diff across the transition
reports ~11 000 changed bytes, almost all tile/sprite buffers — do not diff wide here.

## The prep menu — a DIFFERENT struct from in-map menus — Confirmed (Ch.7x)

```
MI+0x00  u8       highlight index (0-based, WRAPS: Up from 0 -> 4, Down from 4 -> 0)
MI+0x01  u8       entry count (5 here)
MI+0x02  u8       0xFF   (constant in every read)
MI+0x03  u8       0x00
MI+0x0E  u32[cnt] pointers to the per-entry procs, IN MENU ORDER
```

**There is NO index mirror**, so `fe7.ts`'s `locateMenu()` — which requires an adjacent
byte pair showing the identical before/after transition — **cannot find this menu**. That
is a structural fact, not a tuning problem: `fe7_prep_select_units` needs its own locator.

`MI` was `0x020250DA` on Ch.7x and RAM.md's earlier Ch.22 note put the same menu at
`0x0202543A`, so it is allocated per instance like every other FE7 menu. RAM.md's older
Ch.22 note said "count comes after index"; that is reconfirmed here, and `+0x02 = 0xFF` and
the entry-pointer array at `+0x0E` are new.

### Locating it by behaviour — Confirmed, 1 hit out of 262 144 bytes

```
dump EWRAM -> A
press Down, settle ~300 ms, dump -> B
press Down, settle ~300 ms, dump -> C
keep every offset with B[i] == A[i]+1 and C[i] == B[i]+1
```

On Ch.7x this returned **exactly one address**, `0x020250DA`, on two separate runs from the
same save state. Count is then `MI+1`. (Do not filter on "starts at 0": the highlight was on
index **1** when Preparations opened, not 0.)

### Identifying the entries — the help text tracks the highlight — Confirmed (Ch.7x)

Unlike the in-map action menu (where `0x0202A5B4` only ever holds the LAST entry rendered),
the prep menu writes the **highlighted entry's help text** into the ASCII buffer at
`0x0202A5B4` every time the highlight moves. Read it after each Up/Down:

| index | help text (first line) | entry |
|---|---|---|
| 0 | `Select which units to field this battle. The number is limited,` | Pick Units |
| 1 | `Manage your units' items. Item names that appear in gray canno` | Trade |
| 2 | `This command cannot be used at this time.` | Fortune — **disabled on Ch.7x** |
| 3 | `View the map. Check the number and type of enemies. Also, check` | Check Map |
| 4 | `Save any changed information.` | Save |

Index 0 → Pick Units is **Confirmed by effect** (pressed A, the Pick Units screen opened).
The rest are Confirmed only in the sense that the game itself printed the description.

**The help text is not a safe identifier for a disabled entry** — a greyed-out entry reads
`This command cannot be used at this time.` and loses its identity. Use the entry procs for
that.

### The entry procs — stable ROM identity — Unverified (one chapter, one allocation)

Each pointer in `MI+0x0E` points to a proc whose `+0x00` and `+0x04` are both `0x08CC415C`
(the shared proc script), linked prev/next at `+0x1C`/`+0x20` in menu order, with:

```
entry+0x2C  u32  ROM code pointer — distinct per entry, the closest thing to an identity
entry+0x34  u16  label text id
```

| index | entry | `+0x2C` | `+0x34` |
|---|---|---|---|
| 0 | Pick Units | `0x0808DB95` | `0x113D` |
| 1 | Trade | `0x0808DBA9` | `0x113E` |
| 2 | Fortune (disabled) | `0x0808DBBD` | `0x1146` |
| 3 | Check Map | `0x0808DC89` | `0x1141` |
| 4 | Save | `0x0808DBE5` | `0x1140` |

Reproduced byte-identical across two loads of the same save state. **Not** cross-checked on
another chapter, and not confirmed by pressing A on each entry, so treat the mapping as
Unverified. The `+0x34` ids being a near-contiguous run (`113D, 113E, —, 1141, 1140`) with
the disabled entry the odd one out is corroborating but not proof.

Note these are NOT the 27-entry unit-action command table at `0x08B95314`; that table is
not involved in the prep menu at all, and `menuEntryCmds()`'s `-0x2D` pointer array and
`+0x30` command offset do not apply here.

## Pick Units — Confirmed (Ch.7x), including by writing

Open it with A on prep-menu index 0. Its cursor is found with the same two-step trick, but
**press Down and look for a step of +2**, because the list is two columns wide:

```
dump, press Down, dump, press Down, dump
keep offsets where B == A+2 and C == B+2
```

Ch.7x returned exactly two addresses, `0x02025658` and `0x0202565A` — a u16 index and its
u16 mirror, 2 bytes apart (the in-map menus' mirror is 1 byte apart; this one is not).

```
CUR-0x03  u8   units currently deployed
CUR-0x02  u8   DEPLOYMENT CAP for this chapter  (10 on Ch.7x)
CUR-0x01  u8   0x01
CUR+0x00  u16  cursor index  == PLAYER ARRAY SLOT
CUR+0x02  u16  index mirror
```

Ch.7x: `CUR = 0x02025658`, so count `0x02025655`, cap `0x02025656`.

- **Geometry: 2 columns.** `Left`/`Right` = ∓1, `Up`/`Down` = ∓2, and it **clamps**, it does
  not wrap: Right was inert at index 11 (right column) and Left was inert at index 8 (left
  column). Even index = left column, `row = index >> 1`.
- **Index == player array slot.** Confirmed by effect: with the cursor on index 6 (help text
  named Erk), one A press changed `0x0202BF0C` — which is `0x0202BD50 + 6*0x48 + 0x0C`, slot
  6's state-flag byte — from `0x01` to `0x0B`, and nothing else in the unit arrays moved.
- **The highlighted unit's name is in the ASCII buffer** at `0x0202A5B4` (`"Wil, bow"`,
  `"Nils, rary"`, `"Lucius, ng"` — name, then a truncated weapon/rank field).

### Deploy / bench is a per-unit FLAG, not an index list — Confirmed by writing

There is no deployment list anywhere. It is unit `+0x0C` bit 1 and bit 3:

| `+0x0C` | meaning |
|---|---|
| `0x00200001` | deployed |
| `0x0020000B` | benched (bits 1 and 3 set — one A press flips both) |
| `0x00000008` / `0x00000009` | flagged deployed but **no start position was free** — see below |

One A press on a deployed unit: `0x00200001 -> 0x0020000B`, deployed count 10 → 9.
One A press on a benched unit: `0x0020000B -> 0x00200001`, count 9 → 10.

**The cap is enforced at the toggle.** At 10/10, A on a benched unit is a complete no-op:
count stayed `0x0A`, the flag stayed `0x0020000B`, nothing else changed.

**`CUR-0x02` really is the cap — Confirmed by writing.** From a 10/10 state, writing `12`
to `0x02025656` made two further A presses succeed, taking the count to 11 then 12 with
both units' flags going to `0x00200001`. The cap is a genuine gate, not a display.

**`x = 0xFF` is NOT the deploy state at Preparations.** During Pick Units the flag flips
immediately but `+0x10` (x) does **not** move: a unit benched in the UI keeps its map x, and
a unit deployed in the UI keeps `x = 0xFF`, right up until you leave prep. `fe7_state`'s
`deployed = (x != 0xFF)` test therefore reports the *stale* answer for anything toggled this
session. On the map, after the chapter starts, the two agree again. RAM.md's existing
"x = 0xFF means benched" entry is correct for a live chapter and wrong inside Preparations.

### Proof by writing, no UI at all — Confirmed

From a fresh prep state (slots 0–9 deployed, 10 Nils and 11 Lucius benched):

```
write32 0x0202BD50 + 9*0x48 + 0x0C = 0x0020000B   (bench Matthew)
write32 0x0202BD50 + 11*0x48 + 0x0C = 0x00200001  (deploy Lucius)
press Start, wait for phase 0x00 / turn 1
```

Result: **Lucius is on the map at (11,13)** — Matthew's old tile — and Matthew reads
`x = 0xFF`, flags `0x00200009`. Nothing but those two flag words was written. The flag alone
drives deployment.

### THE ARRAY IS RE-SORTED WHEN YOU LEAVE PREP — Confirmed, and it matters

Leaving Pick Units (B) **and** starting the chapter (Start) both compact the player array so
that **deployed units occupy the low slots in their existing relative order and benched units
are pushed to the end**. `+0x0B` (the "roster index" byte) is **renumbered to match the new
slot order**, so `+0x0B` is a position-in-array field, not a stable character identity — the
only stable identity is the character-data pointer at `+0x00`.

Observed (Ch.7x), benching Dorcas (slot 5) and Erk (slot 6) via the UI:

| | before B | after B | after Start |
|---|---|---|---|
| slot 5 | Dorcas, benched | Serra `(9,16)` | Serra `(9,16)` |
| slot 8 | Rath | Nils `(255,9)`, deployed | Nils `(12,16)` |
| slot 9 | Matthew | Lucius `(255,4)`, deployed | Lucius `(8,15)` |
| slot 10 | Nils, benched-flag | Dorcas `(12,16)` | Dorcas `(255,16)` |

Any `fe7_prep_select_units` tool that hands slot numbers back to the caller must re-read the array after
leaving prep. Slot numbers taken from `fe7_state` **before** prep are not valid after it.

Two more things fall out of the same table:

- **Benching sets x to `0xFF` and leaves y alone.** Dorcas went `(12,16) -> (255,16)`. That
  explains the otherwise-odd y values on benched units seen at Ch.22.
- **A newly deployed unit inherits a freed start tile.** Nils and Lucius, both `x = 0xFF` in
  prep, came out at `(12,16)` and `(8,15)` — exactly the tiles Dorcas and Erk vacated. The
  chapter's start-position list has a fixed number of slots and deployed units fill them.

### Over-deploying past the cap — Confirmed

With the cap byte forced to 12 and all 12 units flagged deployed, leaving Pick Units made the
game **silently drop the two units with no start tile**: Nils and Lucius went to
`+0x0C = 0x00000008` (note the high half-word `0x0020` **cleared**, unlike a normal bench's
`0x0020000B`) and then `0x00000009` after Start, both still `x = 0xFF`. So the 10 real start
positions are the hard limit and the cap byte is only the UI's copy of it.

This is direct evidence for the open question about the `0x0020....` half-word: it is not
allegiance and not "benched", it tracks something like "holds a deployment slot in this
chapter". Still Inferred.

### Where the cap number comes from — NOT FOUND

`CUR-0x02` is the only address proven to hold it, and that address is inside a proc that only
exists while Pick Units is open. **The ROM table it is read from was not located.**
`cap == number of player start positions in the chapter's unit-placement list` is consistent
with everything observed (10 positions, cap 10, extras silently dropped) but is **Inferred**
and untested.

Practical consequence for a tool: read the cap from `pickUnitsCursor - 2` with Pick Units
open. There is currently **no known way to read the deployment cap without opening Pick
Units**, and no known static address for it. Do not hardcode 10.

Note also that `fe7_state`'s `players deployed 10/12` denominator is `players.length`, the
**array population**, which coincidentally equalled the roster size here and has nothing to
do with the cap.

## The full roster — it is the player array, there is no second table — Confirmed (Ch.7x)

The player array at `0x0202BD50` holds every recruited unit, benched included, 12 of 12 here
(`0x08BD....` character pointer at `+0x00` present in slots 0–11, empty from 12 on). Pick
Units' cursor indexes it directly. The mirror at `0x020106DC` is the frozen chapter-start
backup already documented and is byte-identical at prep; it is not the roster source.

## Prep Trade — the first stage is a UNIT picker, 3 columns — Confirmed (Ch.7x)

Prep-menu index 1, A. The screen that opens is a **unit grid**, not an item screen:

```
PT+0x00  u8   cursor index == PLAYER ARRAY SLOT   (Ch.7x: 0x02025655)
PT+0x17  u32  pointer to the highlighted unit's struct  (Ch.7x: 0x0202566C)
```

- `Right` from index 6 moved the index to 7 **and** the pointer `0x0202BF00 -> 0x0202BF48`,
  which is player slot 6 → slot 7. That pointer is the reliable readback; the index byte
  alone was ambiguous.
- **3 columns**, and it clamps: Right was inert at index 2. So `row = slot / 3`,
  `col = slot % 3`.
- Benched units are included — the screen opened with Lucius (benched) highlighted.
- The ASCII buffer is **misleading here**: it frequently holds an item name
  (`"Iron lance"`, `"Armorslayer"`, `"Pure water"`) rather than the highlighted unit's name,
  because the rows render each unit's inventory. Do not identify the highlight from it; use
  `PT+0x17`.

The stage *after* picking a unit was not explored, so **whether the prep trade screen reuses
the battle trade screen's row/column cursor shape is still unanswered.** What is answered is
that prep Trade has an extra unit-selection stage in front of it that `fe7Trade` has no
equivalent of.

## Negative results — do not repeat these

- **The convoy / supply item list was NOT found.** Three approaches failed:
  (1) scanning all of EWRAM for runs of plausible `id | uses<<8` u16 pairs — drowned in
  graphics data, the top hits were 300-entry runs inside tile buffers around `0x02022380`;
  (2) dumping the persistent-looking regions around the roster mirror (`0x02010680`,
  `0x02010FDC`–`0x02011200`) and the play-state page (`0x0202BC00`–`0x0202BD50`) — all zero
  or unrelated; (3) walking the prep Trade screen hoping the item grid *was* the convoy — it
  is a unit grid. The approach that should work next is a **narrow diff across an actual
  transfer**: get into the second stage of prep Trade (or a map `supply` command next to
  Merlinus), move one item, and diff. That was not reached.
- **Gold was still Unverified at this point** (since Confirmed, 2026-10-14 — see "Gold").
  `0x0202BC00` read `0x00001B58` = **7000** at Ch.7x prep, a
  second plausible value after Ch.22's 7336, but Ch.7x has no shop, no arena and a disabled
  Fortune, so no spend-and-diff was possible. Two plausible values on two chapters is
  corroboration of a *kind* and is not proof. The decisive test is still a purchase.
- **Chapter / map ID** was not looked for.

## Reproduction recipes

Prep menu, from a Preparations screen:
```
dump EWRAM; press Down; settle 300ms; dump; press Down; settle 300ms; dump
-> exactly one byte steps +1 twice: that is MI (0x020250DA on Ch.7x)
read MI+1 -> 5 (count); read MI+0x0E as 5 u32s -> the entry procs
navigate with Up/Down, reading 0x0202A5B4 after each move for the help text
```

Pick Units, from the prep menu:
```
navigate MI to 0; press A; settle ~1.2s
dump; press Down; dump; press Down; dump
-> two bytes step +2 twice, 2 apart: the low one is CUR (0x02025658 on Ch.7x)
deployed = read8(CUR-3), cap = read8(CUR-2), slot = read16(CUR)
toggle with A; verify by re-reading 0x0202BD50 + slot*0x48 + 0x0C (0x01 <-> 0x0B)
```

Deployment by writing, no UI:
```
# The FULL +0x0C word is NOT a cross-chapter constant (see the Ch.31x note below).
# The reliable signal is BIT 3 (0x08) of +0x0C: clear = deployed, set = benched.
# Preserve the rest of the word; a UI toggle just XORs bits 1 and 3 (0x0A).
deploy: read32 +0x0C, clear bits 1+3  (e.g. 0x0020000B -> 0x00200001 / 0x0000000B -> 0x00000001)
bench : read32 +0x0C, set   bits 1+3  (e.g. 0x00000001 -> 0x0000000B)
press Start; poll until 0x0202BC07 == 0x00 and 0x0202BC08 == 1
re-read the whole array — it has been re-sorted and +0x0B renumbered
```

---

## Pick Units / deployment — re-verified on Ch.31x "Battle Before Dawn", Hector Hard Mode — 2026-10-14

**Everything above was Ch.7x only; this subsection re-runs it on a second chapter and mode
(Ch.31x, Hector HM, 40-unit roster, deploy cap 10, prep screen). Where 31x agrees it upgrades
the Ch.7x claim; where it differs it is called out.** The game was kept on the prep top menu
throughout and restored from a save state afterwards — the chapter was NOT started, so the
Start-transition half of the formation claim is still inherited from Ch.7x, not re-proven here.

### The deployed/benched flag is NOT a fixed 32-bit value — use BIT 3 — Confirmed (two chapters)

The single reliable signal across both chapters is **bit 3 (`0x08`) of unit `+0x0C`: clear =
deployed, set = benched.** The full word is chapter-dependent:

| | Ch.7x deployed | Ch.7x benched | Ch.31x deployed | Ch.31x benched (default) | Ch.31x benched (UI toggle) |
|---|---|---|---|---|---|
| `+0x0C` | `0x00200001` | `0x0020000B` | `0x00000001` | `0x00200009` | `0x0000000B` |

So the high half-word `0x0020` is present on Ch.7x deployed units but ABSENT on Ch.31x deployed
units, and the low nibble of a benched unit is `0x9` when benched at map-load but `0xB` when
benched by a UI A-press (bit 1 differs). Reading the word as a literal constant (`== 0x00200001`)
is what RAM.md's older Ch.7x recipe did and it would misclassify every Ch.31x unit. Observed
oddities on 31x consistent with the existing high-bit note: slot 18 `0x00000008` (bit 3 set, bit
0 clear — the "deployed-flag but no start slot" pattern), slots 17/35 `0x04210009`, slot 34
`0x02200009`. Bit 3 was correct for every one of the 40 slots.

### Toggling writes STRAIGHT into the player array, immediately — Confirmed (Ch.31x)

There is no separate "selected to deploy" list or toggle byte. One A press on the highlighted
unit:

- **flips `+0x0C` bits 1 and 3 together (XOR `0x0A`) that same frame.** Ch.31x slot 6 (Lucius):
  deployed `0x00000001` -> A -> benched `0x0000000B` -> A -> `0x00000001`, fully reversible.
  Deploying a default-benched unit clears bit 3: slot 10 (Eliwood) `0x00200009` -> `0x00200001`.
- **does NOT change `+0x10` (x).** A unit benched in the UI keeps its map x; a unit deployed in
  the UI keeps `x = 0xFF`. Re-confirms the Ch.7x finding on 31x (benched Lucius kept x=8, deployed
  Eliwood kept x=0xFF).
- **decrements / increments the UI deployed-count byte** (CUR-3) immediately on a successful toggle.

### The Pick Units list cursor — located by the +2 two-step, dynamic address — Confirmed (Ch.31x)

Same shape as Ch.7x, DIFFERENT address (proc is allocated per instance — never hardcode):

```
CUR-0x03  u8   units currently deployed   (Ch.31x: 0x02025289 = 0x0A = 10)
CUR-0x02  u8   DEPLOYMENT CAP               (Ch.31x: 0x0202528A = 0x0A = 10)
CUR+0x00  u16  cursor index == PLAYER ARRAY SLOT   (Ch.31x: 0x0202528C)
CUR+0x02  u16  index mirror                        (Ch.31x: 0x0202528E)
```
(CUR-0x01 read `0x04` on 31x, not the `0x01` seen on Ch.7x — not a constant, ignore it.)

Located by: snapshot the narrow region `0x02025000..0x02025900` (2304 B, far less noisy than
EWRAM-wide), press Down, diff `increased` width 1 refresh, press Down, diff again — the index and
its mirror are the adjacent u16 pair that steps **+2 twice** (2-column grid). On 31x this returned
`0x0202528C`/`0x0202528E` cleanly. Geometry: Up/Down = ∓2, Left/Right = ∓1, clamps (no wrap).
`index == player array slot` confirmed two ways: the ASCII buffer at `0x0202A5B4` named the
highlighted unit (index 6 -> "Lucius" = slot 6, 0 -> "Hector", 9 -> "Jaffar", 10 -> "Eliwood"),
and an A at index 6 flipped exactly `0x0202BD50 + 6*0x48 + 0x0C` and nothing else in the arrays.

### Deploy cap = 10 for Ch.31x, and it is a genuine gate — Confirmed

`CUR-2` = `0x0A`. At 10/10, A on a benched unit / re-deploy is a no-op (observed). Cap's static
ROM source still NOT found; only readable with Pick Units open (unchanged from Ch.7x).

### Lord lock — the main character is un-deselectable via the UI — Confirmed (Ch.31x)

Slot 0 = Hector (lord, cptr `0x08BDCE80`). With the cursor on him and 10/10 deployed, A was a
**complete no-op**: `+0x0C` stayed `0x00000001`, count stayed `0x0A`, ASCII buffer unchanged. The
UI refuses to bench the lord. A memory-write tool must keep the lord's bit 3 clear itself — the
lock lives in the UI proc, not in the array.

### Direct-write feasibility — viable, but ONLY with Pick Units CLOSED — Confirmed (Ch.31x)

Writing `+0x0C` directly while Pick Units is **open** persists in the array and the proc does read
the live flag to decide toggle direction, **but the UI deployed-count at CUR-3 is a separate tally
that does NOT recompute from the array** — the two desync. Demonstrated: direct-wrote slot 6 to
`0x0B` (benched); CUR-3 stayed `0x0A` (10) across a cursor move; then A on that slot (proc saw
benched, tried to deploy, stale counter == cap 10) was a NO-OP, **stranding the unit benched with
no UI way back**. So:

- **Direct-write deployment is authoritative at Start** (proven on Ch.7x with no UI at all) — set
  bit 3 of `+0x0C` per unit, respecting cap (<=10) and the lord yourself.
- **Do it from the prep TOP menu (Pick Units closed), never under the open screen**, or the proc
  counter desyncs and can strand units / miscount against the cap.

### Leave-Pick-Units (B) re-sorts the array; tiles finalize at Start — Confirmed (Ch.31x)

Pressing B (back to prep menu, chapter NOT started) compacts the array exactly as Ch.7x: deployed
units to the low slots in relative order, benched pushed down, `+0x0B` renumbered to match. Ch.31x:
after benching Jaffar (slot 9) and deploying Eliwood (slot 10) in the UI then pressing B, Eliwood
(cptr `0x08BDCE4C`) moved up to slot 9 and Jaffar (cptr `0x08BDD568`) down to slot 10. **Only the
character-data pointer `+0x00` is a stable identity.**

**Coordinate reassignment does NOT happen at B.** After B, newly-deployed Eliwood still read
`x = 0xFF` and newly-benched Jaffar still held its old tile `(3,5)`. The x/formation assignment
finalizes at the **Start** transition (inherited from Ch.7x; not re-run here). So the "deployed
unit inherits a freed start tile" step is a Start-time action, not a B-time one.

### Formation start tiles for Ch.31x — the 10 default-deployed tiles (Confirmed read)

The chapter's start-position list is realized as the deployed units' `+0x10/+0x11`. Ch.31x default
deployment (slots 0-9): `(4,2) (10,4) (7,8) (2,7) (1,6) (9,5) (8,9) (3,3) (9,4) (3,5)`. The
underlying ROM/RAM start-position table was NOT located (same gap as Ch.7x).

### Reproduction recipe (Ch.31x values; addresses that are dynamic are flagged)

```
prep check: 0x0202BC07==0x40 && 0x0202BC08==0
enter Pick Units: A on prep menu (highlight already on Pick Units; help text at 0x0202A5B4
  reads "Select which units to field this battle...")
locate cursor: snapshot 0x02025000 len 2304; Down; diff increased w1 refresh; Down; diff increased
  -> adjacent u16 pair stepping +2 twice == CUR (0x0202528C on 31x), mirror CUR+2
read: deployed=u8[CUR-3], cap=u8[CUR-2], slot=u16[CUR]
toggle by UI: A, verify 0x0202BD50 + slot*0x48 + 0x0C bit 3 flips and CUR-3 changes
lord lock: cursor on slot 0 (Hector), A -> no-op
direct write (DO NOT while Pick Units open): from top menu, set/clear bit 3 of +0x0C
leave: B -> array re-sorted, +0x0B renumbered, x finalized only at Start
```

## Ch.28 Hector mode (index `0x25`) — 2026-11-08, and what `fe7_prep_select_units` is built on

Third chapter for the prep mechanics, 29-unit roster, cap 14. Everything below was run from
`playthroughs/states_for_testing/28_hector_normal_tool.ss2`, which is at the prep top menu.

### Chapter index — `0x0202BC06` — Confirmed (consistency + structure)

FE8's `PlaySt` with its 8 bytes of timers removed lines up field for field: gold `+0x00`,
vision range `+0x05`, **chapter index `+0x06`**, phase `+0x07`, turn `+0x08`. Read across
eight save states from three playthroughs:

| State | mode byte | `0x0202BC06` |
|---|---|---|
| The Dread Isle (objective "Defeat Uhai") — Grant's Ch.17 prep, and two playthrough states of the same game | 2 Eliwood | `0x17` ×3 |
| `28_hector_normal_tool.ss2` (prep, Hector greyed) | 3 Hector | `0x25` |
| A run.sh-28 state at turn 2, and `28_eliwood_normal_tool.ss2` | 2 Eliwood | `0x25`, `0x25` |
| Cog of Destiny (a playthrough's `s01_ch29_cog-of-destiny.ss`) | 2 Eliwood | `0x27` |
| `30_hector_normal_tool.ss2` | 3 Hector | `0x29` |
| `18_eliwood_normal_tool.ss2` | 2 Eliwood | `0x16` |

**The same map has the same index in both modes** — `0x25` reads in an Eliwood-mode and a
Hector-mode save alike. Only the on-screen number differs. The labels in this table come from
the mode byte (see "Game mode"), NOT from `run_state.json`: the 2026-11-08 and 2026-11-01
playthroughs say `"mode": "hector"` while their saves read mode 2, and the 2026-11-08 one is
byte-identical in `gPlaySt` to a prep screen where the game greys Eliwood, not Hector.

Same chapter, same value, every time; story order, rising values. It is the game's internal
index, NOT the on-screen chapter number (gaiden chapters take indices of their own, so the
two drift apart, and the on-screen number differs by mode while the index does not). `fe7_prep_select_units status` prints it, and `required_units.json` is
keyed by it.

### Difficulty — `0x0202BC0C` bit 6 (`0x40`) — Confirmed (bit + deployment limit agree)

`0x0202BC0C` is FE8's `PlaySt.chapterStateBits` (+0x14 there, less the same 8 timer bytes),
and as in FE8 bit 6 is Hard mode. Found 2026-11-27 by loading seven saves and diffing
`gPlaySt`, then settled by one more read:

| Save | Where | `0x0202BC0C` |
|---|---|---|
| `hector_ch11_hardmode.ss2` (Grant: Hector **Hard**) | on the map, turn 1 | `40` |
| `28_hector_normal_tool.ss2` (Hector **Normal**) | prep screen | `11` |
| the same save, after Start → Merlinus Yes → map | on the map, turn 1 | `01` |
| `30_hector_normal_tool.ss2`, `s11_ch20_dragons-gate.ss2`, `s16_ch32_victory-or-death.ss2` | prep screen | `11` |
| `18_eliwood_normal_tool.ss2`, `28_eliwood_normal_tool.ss2` | on the map | `40` |

So `0x10` is the prep screen (it drops when the chapter starts) and `0x40` is difficulty.

**The last row is Hard mode, whatever the file names say** — checked 2026-11-27 against the
game's own deployment limit, which does not go through this byte. Battle before Dawn (index
`0x25`) fields 14 on Normal and 10 on Hard in both modes (`deployment_source.json`).
`28_hector_normal_tool.ss2` (no `0x40`) fields 14. A practice run from
`28_eliwood_normal_tool.ss2` (`0x41` on the map) fielded **10** — Eliwood, Hector, Marcus,
Rebecca, Hawkeye, Oswin, Bartre, Matthew, Dart, Louise — with four healthy units (Pent, Lyn,
Florina, Wil) left on the bench, which only a cap of 10 explains. So that save is Hard and
misnamed, and `18_eliwood_normal_tool.ss2`, which carries the same bit, almost certainly is
too (not checked independently). `overlay/observer.mjs` reads it
for the stream overlay's status header.

### The Pick Units list is NOT the player array — CORRECTS "index == slot"

The list showed 22 entries for a 29-unit array. Left out: Merlinus (`0x00000008`), the five
bit-2 units (`0x0020000D`: Erk, Dorcas, Serra, Lowen, Dart) and Nils (`0x04210009`). The
left column read Hector, Lyn, Oswin, Canas, Ninian, Hawkeye, Louise, Sain, Rebecca, Guy, Kent
— so list index 18 is Guy, who is array slot 19. **"cursor index == player array slot"
(Ch.7x, Ch.31x) only holds while no excluded unit sits below the cursor.** A UI-driven tool
would have to map list index to slot; `fe7_prep_select_units` writes flags and never uses the list.

### A bit-2 unit written to "deployed" is not placed — Confirmed by effect

Erk `0x0020000D` → write `0x00200005` (bits 1+3 cleared), press Start: Erk stayed at
`x = 0xFF`, the game counted 13 deployed, not 14. So the game does not revive or field a
bit-2 unit, and the write is merely wasted. Bit 2 is FE8's `US_DEAD`; these five units are
consistent with having died, but that is **Inferred** — no death was observed.

### Merlinus — his own prompt and his own tile — Confirmed

Start from the top menu brings up **"Deploy Merlinus? Yes / No"** (cursor on Yes) whenever
he is in the party, **including at a full 14/14**. Answering Yes placed him at `(19,6)`, a
tile that is not one of the 14 start tiles, so he never takes a slot from anyone. He is
never in the Pick Units list. The question lands in the text buffer while the box is still
opening, and **an A sent on first sight is swallowed** — wait ~0.8 s. After the box draws,
"Yes" and "No" are written over the buffer NUL-terminated, so a NUL-stopping read sees only
`"No"`; the question survives in the raw bytes after the NUL.

### Start tiles can be counted without opening Pick Units — Inferred, matched 14/14

A toggle never moves `+0x10` (x): units holding a start tile keep it until Start. So the
number of listable units with `x != 0xFF` is the number of start tiles. On Ch.28 that gave
14, the game's own cap. Untested when the roster is smaller than the tile count (the count
is then the roster, which is also the most you could deploy).

### Direct write, end to end — Confirmed by effect (Ch.28)

Bench Pent and Louise, deploy Harken (`0x00200009 → 0x00200001`), Start: Harken stood on
Louise's old tile `(13,5)`; Pent and Louise went to `x = 0xFF`. Deployed units read
`0x00200000` after Start (bit 0 clears), benched `0x00200009`.

### The prep top menu differs per chapter

Ch.28: Pick Units, Items ("Manage your units' items. If Merlinus is in your party…"), a
battle-info entry ("Valuable battle information can be viewed here…"), Check Map, Save.
Ch.7x had Trade and Fortune instead. Opening Pick Units overwrites the buffer's start with
its "Pick" header, so the top menu is recognisable by its help-text prefix and Pick Units
is not mistaken for it.

### Game mode — `0x0202BC13` — Confirmed for Eliwood (2) and Hector (3)

FE8 keeps `chapterModeIndex` at `PlaySt+0x1B`; less the same 8 timer bytes that is `+0x13`.
It reads **2** in every Eliwood-labelled save and **3** in every Hector-labelled one, and
each value matches the lord the game greys in Pick Units: Eliwood on a mode-2 Dread Isle,
Hector on a mode-3 Ch.28. Lyn mode (1) is untested. `fe7_prep_select_units` prints it and
uses it to choose the per-mode list in `required_units.json`.

### Forced units — the game's lock is a green name, nothing readable found

Only Hector's name was green on Ch.28 (Hector mode); Eliwood and Lyn were benchable. On the
Dread Isle in Eliwood mode only Eliwood was green; Hector and Lyn were benchable. So the
**same index locks different units in different modes**, and the lock follows the mode's lord. Eliwood alone carried
bit 13 (`0x00202001`), which is therefore NOT the lock. No flag marking a forced unit was
found, which is why `fe7_prep_select_units` takes the list from `required_units.json`.

### Chapter-index sequence and the deployment-limit cross-check — 2026-11-08

`required_units.json` is generated from `deployment_source.json` (one row per chapter, mode
and difficulty, by name) by `scripts/build_required_units.py`, which holds the name → index
table. The table counts FE7's single chapter sequence: Lyn's tale `0x00`–`0x0B` (7x at
`0x08`), then `0x0C` Taking Leave, `0x0D` Another Journey, … `0x16` Pirate Ship, `0x17` Dread
Isle, … `0x25` Battle Before Dawn, `0x26` Night of Farewells, `0x27` Cog of Destiny, `0x28`
Valorous Roland, `0x29` The Berserker, … `0x2E` Light — each mode-exclusive chapter in its own
slot, shared maps once. Four indices were read from saves, and on all four prep screens the
counted start tiles also equalled one of the source's limits for that chapter:

| Index | Chapter | Start tiles counted | Source limit (normal, hard) |
|---|---|---|---|
| `0x17` | Dread Isle (Eliwood) | 12 | 12, 12 |
| `0x25` | Battle Before Dawn (Hector) | 14 | 14, 10 |
| `0x27` | Cog of Destiny (Eliwood) | 10 | 15, 10 |
| `0x29` | The Berserker (Hector) | 3 | 3, 2 |

The Berserker's 3 is distinctive, so the counting is right at least up to there. The pairs
whose ORDER within the sequence is a guess (Lloyd/Linus `0x1F`/`0x20`, Kenneth/Jerme
`0x23`/`0x24`) have different normal-mode limits, so the same check tells them apart.

## The Dread Isle (index `0x17`, Eliwood mode) — `fe7_prep_select_units` end to end, 2026-11-08

From Grant's Ch.17 prep (mGBA slot 1). 20-unit roster, cap 12, fog (vision byte 3).

- **Inferred start tiles = 12 = the game's "12/12".** Second chapter it has matched.
- **The list again excluded exactly the units the tool calls not deployable**: Merlinus
  (`0x08`) and Rath, Nils, Wallace (`0x04210009`, bit 16 — away). The 16 listed were the
  tool's 12 deployed + 4 benched, in array order.
- **Pick Units opened AFTER direct writes is coherent with them**: Kent and Florina (written
  deployed) blue, Lowen and Lyn (written benched) grey, count 12/12, "0 more units". The
  desync recorded on Ch.31x is only for writes made while the screen is open.
- **A story unit joins at Start**: Dart (`ch33`) was in no prep slot and appeared at slot 20,
  `(8,6)`, on every start. A start report must not call such a unit a mistake.
- **Merlinus via the prompt stood at `(1,9)`**, his own tile here as on Ch.28.
- **A sub-screen shows the top menu's help text for ~250 ms after opening** (A on Items read
  "Manage your…" before the first unit name replaced it). One matching read is not proof of
  the top menu; the tool reads twice, 300 ms apart, before writing or pressing Start, and the
  second read caught it when A and a `set` were sent back to back.

# Enemy movement range — computable from ROM, no input needed — mapped 2026-09-10

**Measured on Chapter 8 ("Vortex of Strategy"), Lyn mode, turn 1, map 15×18, 14 enemies and
9 player units.** Question asked: can a tool give every enemy's threat range without selecting
each one? Answer: yes, by flood fill from two ROM tables, and it was checked against the
game's own grid for all 14 enemies.

## The class struct carries Move and the terrain-cost table — Confirmed by effect

Class struct = `0x54` bytes at the unit's `+0x04` class pointer (RAM.md's existing formula).

```
class+0x12  u8      Move
class+0x38  u32[3]  pointers to three terrain-cost tables (normal / rain / snow, by GBAFE
                    convention — only [0] was used here and only [0] is Confirmed)
```

Cost table: **indexed directly by terrain ID**, one `u8` per terrain, `0xFF` = impassable.
`+0x12` gave Lord 5, Cavalier 7, Pegasus 7, Nomad 7, Thief 6, Knight (`cls14`) 4, and 5 for
Archer / Fighter / Mage / Cleric / Soldier / Brigand / Mercenary / Shaman. The Pegasus table
reads 1 for every terrain on the map, the Brigand table crosses Peak (`0x12`) at 4 and Mountain
(`0x11`) at 3, the Cavalier and Nomad tables make Mountain impassable and Forest 3, foot classes
pay Forest 2 / Fort 2 / Mountain 4 / River `0xFF` (Lord and Brigand: River 5). Pointer values
seen: `0x08BE3888` Lord, `0x08BE38C9` Archer/Soldier/Merc, `0x08BE3A90` Mage/Cleric/Shaman,
`0x08BE3B12` Cavalier, `0x08BE3B94` Nomad, `0x08BE3C16` Pegasus, `0x08BE39CD` Brigand,
`0x08BE390A` Knight, `0x08BE394B` Fighter.

## Pressing A on an ENEMY populates the same movement grid — Confirmed

Cursor onto the enemy, `A`, and the row-pointer table at `0x03000440` fills with that enemy's
cost map, cost 0 on its own tile, exactly as for a player unit. `B` backs out. Player units
block it; other enemies are pass-through. **Cost: 1.5–5.1 s per enemy, 34.6 s for 14**, almost
all of it cursor walking. A 40-enemy map would need ~100 s, so a game-driven tool must be
resumable. Nothing about it is hard, it is just slow.

## Flood fill reproduces the game's grid — 13 of 14 enemies exact, one tile unexplained

Dijkstra over the terrain layer with the class cost table, budget = Move, player and green
tiles blocked, enemy tiles pass-through, matched the game's grid **tile for tile** for 13
enemies (about 470 tiles compared, costs included, not just reachability).

The one disagreement: archer E#3 at `(9,8)`, Move 5. Its grid reads `(10,8) = 1` and
`(11,8) = 0xFF`; `(11,8)` is Mountain `0x11`, cost 4 for the class, unoccupied in `gBmMapUnit`,
so the fill gives it 5 = Move and the game refuses it. This is NOT a general "exact budget"
rule: archer E#10 at `(11,10)`, same class and table, was **granted** `(11,8)` at cost 5 from
`(11,9) = 1` in the same run, and `(12,9)` (also Mountain) at 5. Both grids were re-read after
a fresh selection and a 300 ms settle and did not change. **Cause unknown.** Open for the
memory-investigator; the practical consequence is small — the fill over-claims reach, which
is the safe direction for a danger map — but a tool that reports "the game's grid" must read
it, not compute it.

## The range layer at `0x03000BF8` is NOT a simple attack overlay — still Unverified

Read after selecting each enemy, it held small integers (`0x00`–`0x0B`, even `0x1C`) spread
over far more tiles than the unit could reach, e.g. 135 tiles of value 1 for an archer with
20 reachable tiles. It looks like a distance or ordering field, not "red tile / not red tile".
Do not use it for threat range; compute attack tiles from the movement set plus the weapon's
range nibbles at item `+0x19`.
