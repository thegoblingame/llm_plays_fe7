## Chapters

### Prologue — A Girl from the Plains

**Tutorial:**

1. Unit Information: Lyn is the blue unit. The enemy units are red. Mark, you are green. Essentially, battle consists of blue (allied) units and red (enemy) units taking turns moving on the field. You’re only here as a strategist, Mark. You will only appear during special events. Your job as strategist is to place the cursor on blue units to issue their orders. First, select a unit. Place the cursor on Lyn and press the A Button.
2. “You have selected Lyn. When a unit is selected, the map changes color like so. Lyn can move anywhere in the blue area. Move her to the space with the flashing cursor. Place your cursor there, and then press the A Button to finish.”
3. “Select Lyn.”
4. “Move to one of the areas adjacent to the bandit.”
5. Press the A Button after placing the cursor next to the enemy.
6. “Select attack!”
7. “Select Lyn.”
8. Move to the space marked by the flashing cursor.
9. Open the Item menu and select a vulnerary. Next, choose Use.
10. Lyn gains experience in each encounter. When she has enough experience, she will level up. As she increases in level, her abilities improve. Over time, she will grow much stronger. It’s time to bring this chapter to a close. Select Lyn and move her to the gate where Batta the Beast was standing. Select Seize to complete Lyn’s victory and your own!
11. Travel with Lyn, Mark. Give her your aid, and master the art of combat. Complete the tasks set out in each chapter, and help Lyn in her quest. Turn the instruction window on or off by pressing SELECT.

**Agent notes:**

- **WON on attempt 1 (s01), turn 10, Lyn never below 6 HP.** The tutorial did NOT force any inputs this run (no tutorial text boxes, free play) — do not assume later chapters force moves either.
- Map is 15x10, whole map fits on one screen (48px per tile in the 3x screenshot; tile = pixel/48). Lyn starts on a Forest tile at col 13,row 7 (0-indexed from top-left). Bandit starts col 2,row 6; Batta sits on the gate at col 3,row 2 and never moves.
- What worked: Lyn waited on her starting Forest (+20 avoid) for 3 turns; the bandit walked to her, missed, and died to counters + one player-phase attack. Lyn took 0 damage.
- Batta: 21 HP, Atk 13, Hit 78, Crit 0, gate gives him Def+2/Avo+20 and heals him 2 HP per turn. Forecast vs Lyn (16 HP): he deals 10 at 40% hit; Lyn deals 5 x2 at 93%. Lyn dies to two hits, so NEVER attack him on player phase at 16 HP (that gives him two swings per turn cycle). Instead: stand adjacent (below the gate), choose Wait, let him attack once per enemy phase while Lyn counters twice; use a Vulnerary every time she has been hit. He died on the 3rd enemy phase. Used 2 vulnerary charges (Lyn has two Vulneraries, 3 uses each at start).

## General notes (all chapters) — written by s01

- **Controls/timing that worked:** `frames: 3` per press, `release_frames: 6` between cursor moves, ~30-60 after A on menus. After ending a turn, use `release_frames` 300-700 on the last press to sit through enemy phase; press B (harmless) with a long release to wait more.
- **Selecting a unit and pressing A on its own tile opens the action menu in place** (Attack/Item/Wait). Unit menu order when adjacent to an enemy: Attack, Item, Wait. Otherwise: Item, Wait.
- **Attack flow: "Attack" (A) -> weapon list (A) -> FORECAST screen -> (A) fights.** So from the action menu it is exactly 2 A presses to reach the forecast. Send those two, screenshot, read it, and only then press the 3rd A. I once sent 3 A's in a row and skipped the forecast. The "x2" doubling badge blinks over Lyn's Mt number; take a second screenshot to read Mt.
- B backs out of forecast/weapon list to the action menu without spending the turn (the move can also be cancelled with further B).
- Battle animations are off / map animations: fights resolve on the map in a few seconds. Level-up stat screen flashes by quickly.
- Put cursor on an enemy and press R for stats; Right for the Items page (Atk/Hit/Crit/Avoid shown there). Hovering the cursor on a unit shows its name + HP in a corner window; hovering a tile shows terrain DEF/AVO.
- (s02) **Map menu:** A on an empty tile (or on a unit that already acted) opens Unit / Status / Options / Suspend / End. One Up from the top wraps to End. Waiting with the last unmoved unit ends the turn automatically.
- (s02) **Cavaliers "move again":** right after a cavalier uses an item (seen with Vulnerary), the game immediately shows his remaining move range and waits for a destination; press A on the unit's own tile, then Wait, to stay put. Choosing Wait from the menu (also after a Trade) ends his turn normally with no second move. After attacking there is no second move. Don't send cursor presses meant for another unit while this range is showing.
- (s02) **Trade:** unit menu -> Trade -> (Left/Right picks the neighbour if several) -> A on your item -> A on the other side -> B to leave. Trading does not end the unit's turn. Vulnerary heals 10.
- (s02) Stats screen (R): Up/Down cycles through units of the same side — fast way to scout every enemy at turn 1. Enemies that never move for several turns are usually stationary until you enter their range (bait them with the sword cavalier on a forest tile) or never move at all (bosses).
- (s02) Level-up screen closes by itself after a couple of seconds; an extra A press afterwards can open the map menu (B closes it).
- (s04) **Scouting ranges:** press A on an enemy to see its move (blue) + attack (red) range, B to close. With one of your units selected, moving the cursor onto a tile draws the path arrow only if the tile is reachable — a free way to test reach before committing. Fences/walls show red (attackable) but are impassable.
- (s04) **Chokepoints win chapters:** put one sturdy unit on the single tile enemies must pass (ideally forest), an archer 2 tiles from the tile the enemy must stand on, and swap the blocker out with a fresh unit when he drops under ~10 HP. Enemies with no path just queue up.
- (s04) **Stationary bosses:** if a boss ignores a unit parked inside his red range for one enemy phase, he never moves. Then shoot him with the archer from exactly 2 tiles (no counter) until one round from Lyn is a guaranteed kill, and never end a turn adjacent to him.
- (s04) After a dialogue/visit scene, stop pressing A as soon as the map is back: extra A presses select the unit under the cursor (B backs out). The stream hook's "new player phase" reminder also fires during cutscenes; ignore it there.
- (s04) Weapon triangle shows in the forecast as small up/down arrows next to the weapon icons; it is worth about ±15 hit and ±1 damage.
- (s05) **Give every axe-facing unit a sword.** Swapping an item into a unit's TOP slot through the Trade screen equips it without spending that unit's action. Check "x2" in the forecast: slow units (Dorcas) get doubled by mercenaries.
- (s05) Cursor/row counting drifts when the camera scrolls. Anchor coordinates on a fixed landmark (I used the NPC's tile) and confirm a destination by the path arrow or the terrain window before pressing A. Hovering a wall segment shows "Wall" + its HP if it is breakable.
- (s05) A unit that is pulled off a chokepoint can still plug it from one tile behind: the enemy that steps into the gap is boxed in and only it can attack. Rotate wounded blockers out (move, then Vulnerary in the same action) instead of gambling on a 60% kill.
- (s05) During cutscenes use `L` (not A/B) with a long release to wait: it does nothing in dialogue. Stop pressing A the moment the map with units is visible after the last dialogue box.
- Safety rule that served well: before each enemy phase, make sure the lord's HP is greater than the total damage of every enemy that can reach her; compute from the forecast (enemy Mt column = actual damage per hit).
- (s08) **`L` on the MAP is not harmless: it jumps the cursor to the next unmoved unit**, so the presses that follow land on the wrong tile. To wait on the map use `B` with a long `release_frames`; `L` is only safe inside dialogue. To wait without pressing anything at all, just take another screenshot (emulation keeps running).
- (s08) **Preparations screen (from Ch7 on):** Pick Units (A toggles a unit, greyed = benched) / Trade / Fortune (greyed) / Check Map / Save; **START = Fight**. Trade -> A on a unit opens a submenu `Trd / List / Use / Sell / Trnsfr / Give all` (the cursor remembers its last position, so screenshot before pressing A). **"List" shows every item anyone owns**, tabs by weapon type with Left/Right, A on an item opens a trade screen with its owner: the easy way to pull an item off a benched unit. Check Map -> View Map / Formation / Options / Save: View Map lets you scout enemies with R before starting.
- (s08) **Finding a village/house gate:** hover the tiles and read the terrain window; only the tile that says "Village"/"House" gives "Visit". I guessed the gate one tile off, got no Visit option, wrongly decided the village was decorative, and a brigand destroyed it (the tile then reads "Ruins"). A brigand walking toward a village WILL burn it: kill him or visit first.
- (s08) **Mountain tiles (terrain window "Mntn") block cavaliers completely and cost a foot unit ~4 move**; "Peak" blocks everyone but fliers. Select a unit and look at the blue range before planning a route across hills; a single mountain tile behind a bridge turned my column into a one-unit-per-turn queue.
- (s08) **Nils (Bard): "Play" on an adjacent ally that has already acted lets it act again.** Best uses: give a second move to the unit stuck on a slow tile, or a second attack to the best hitter. He cannot fight, keep him behind. Vendor tiles: unit menu shows "Vendor" -> Buy -> A on item -> Yes.
- (s08) **Shamans/mages attack from 2 tiles, where sword/lance units cannot counter.** They wait until something is inside move 5 + range 2, then come out. Bait with a unit on a fort (they walk to you), then kill them on your phase. **Lucius (Light) takes only 2-3 from Flux and deals ~10 x2 to common shamans** - he is the shaman killer; cavaliers and Lyn take 8-10 per Flux.
- (s08) Enemy forecast "HP" row shows the enemy's CURRENT HP, so the next unit's forecast tells you whether the previous hit landed. When two weapons both kill, pick the one with the higher Hit (Kent: sword 6 dmg at 69% vs lance 8 at 59% into a 6 HP boss).
- (s08) The stream hook's "new player phase" reminder also fires on the Save screen after a chapter; nothing to do there.
- (s09) **Rath is the best player-phase killer: he doubles almost everything (9-14 x2 at ~100%) from 2 tiles, so most enemies cannot hit back.** Use him to delete mages/soldiers/archers that stop 2-3 tiles short of the line, then put a melee unit in front of him. Erk also doubles slow soldiers (11 x2).
- (s09) **One-tile-wide corridors are free chokepoints**: Lyn standing in one can only be attacked by one melee enemy at a time and she doubles and kills most Lv1-2 enemies on the counter. Keep Serra directly behind her.
- (s09) **Bosses/"guard" enemies that have not moved after units stood inside their move range are attack-only-when-adjacent**: park the strike team just outside, then send in 3 attackers in one turn (cavalier to the far side first, second melee in front, archer at range 2). Enemy thieves loot chests within ~4 turns and leave the map; decide on turn 1 whether to race them.
- (s09) A hooded/robed red sprite can be a Shaman, not a Knight: always press R before planning around a class. To equip a different weapon for enemy phase: unit menu -> Item -> weapon -> Equip, then B and Wait.
- (s09) Mid-chapter story dialogue can start during the enemy phase (portrait + text box over the map): stop pressing B/A blindly and read it; it may announce a behaviour change ("Everyone! Get in there").
- (s10) **Reaver weapons reverse AND double the weapon triangle (+-30 hit, +-2 damage): Axereaver = lance that beats axes / loses to swords; Lancereaver = sword that beats lances / loses to axes; Swordreaver = axe that beats swords / loses to lances.** The weapon icon in the forecast shows the real weapon type. Pick the unit's weapon per enemy and remember the equipped weapon is what he holds on enemy phase (Item -> Equip is free, or choose it in the Attack list).
- (s10) **Rescue/Drop to shield a wounded squishy:** Lyn (Aid 4) can Rescue Serra; a carried unit cannot be targeted. Drop puts her on an adjacent tile next turn (the dropped unit is greyed that turn). Trade a Vulnerary to the healer first so she can fix herself after the drop.
- (s10) **Under ballista (or any long-range) fire, hover every low-HP unit at the start of each turn** - the shot lands during the enemy phase without a battle screen I always notice. The ballista targets the weakest unit in range and has limited bolts (ran dry after ~6 shots).
- (s10) Move costs: forest costs cavaliers and Serra extra (tiles 4-5 away through woods were NOT reachable); forts cost 2; always read the blue range / path arrow. **The path arrow follows the cursor's route; when the cursor leaves the blue range the arrow stays on the last valid tile** - that is how to tell a tile is unreachable.
- (s10) Village gates can have a single approach tile (Ch8: gate (13,3) only from (13,4)). After a cavalier's Visit the "move again" range shows; an extra A selects his own tile (menu shows only Wait) - B returns to the range.
- (s10) "Attack only when someone is in range" guards measure range by real path cost: a unit can stand one tile outside (check with A on the enemy) for free. Guards come one at a time to a bridgehead blocker; the boss may be the only truly stationary one.
- (s10) Staff targets: when two wounded allies are adjacent the target cursor starts on one of them - read the name in the corner box and use Up/Down/Left/Right before A. Serra's "Staff" entry only appears when a wounded ally is adjacent (heal anyone hurt for free XP).
- (s10) After a chapter: the long ending dialogue runs straight into the Save screen, then the world map, the title card and the next intro. Pressing A in batches of 12-16 carried me through the Save screen unseen (it did save to slot 1 - checked afterwards via Preparations -> Save, B to leave) and later into Preparations -> Pick Units (B backs out, nothing toggled because the cursor sits on Lyn). **Use batches of 4-6 A presses once the ending has run ~50 presses.**

### Chapter 1 — Footsteps of Fate

**Tutorial:**

1. Blue units are allies. Direct them on the field as you did with Lyn before. Be warned: if Lyn is defeated, your journey is over, as is your game. If other blue units are beaten, the game will continue, but fallen companions will be unable to return to battle for the rest of the tutorial. Use caution and good judgment. After all blue units have been moved, it automatically becomes the enemy’s turn. To begin with, select Sain. Place the cursor on Sain, and press the A Button.
2. Weapons possess a unique hierarchy. Swords best axes. Axes best lances. Lances best swords. This is called the weapon triangle. Remembering this is of the utmost importance. First, let’s illustrate that swords are strong against axes. Select Kent.
3. Each type of terrain has unique characteristics. For example, look at woods and plains. Battle an enemy from the woods, and the enemy will likely miss you. However, your attacks will be unimpeded, giving you a distinct advantage. The same is true for foes. If an enemy is in the woods, he is more difficult to hit. Factoring in your terrain benefits and the weapon triangle is vital in combat. The window at the bottom of the screen gives information on the terrain the cursor is placed on. Check to see what terrain type is advantageous by using the cursor. Now, let’s put this to the test. Select Kent.
4. To give away an item, use the trade command. Trade can only be used by units that are adjacent to one another. Let’s use the trade command now. Select Sain and move him next to Lyn.
5. Now select the trade command. Sain’s and Lyn’s possessions will be displayed together. Use the cursor to select a vulnerary from Lyn’s items, and give it to Sain. After you’ve finished your trade, press the B Button to end the process. The B Button is the cancel button. It can be used to rescind mistaken commands and other things.
6. Place the cursor on Lyn’s items. Press right on the + Control Pad.
7. Press up or down on the + Control Pad, and select a vulnerary. Then, press the A Button.  
   (Lyn’s Vulnerary is selected, the message is repeated if a button other than A or Start is pressed)
8. Press the A Button to accept the vulnerary from Lyn.
9. Press the B Button to stop trading.
10. Sain can now use Lyn’s vulnerary. Select the vulnerary from the items and use it.
11. Furthermore, mounted units have the unique ability to move again. Essentially, this allows cavalry to move the number of spaces left in their movement range if they haven’t done so already. However, the attack command, among others, nullifies the move again ability, so be careful. Select Sain and order him to move again.
12. Mission goals change from chapter to chapter. This chapter’s goal is to defeat all enemies. Check the chapter goals in the window to the upper right of the screen. To open the map menu, place the cursor on an unoccupied space and press the A Button. You can confirm the chapter goals here by choosing Status from the menu. The map menu also has the Suspend command. This is useful if you need to stop a chapter midway. Time to continue this chapter! Best of luck!

**Agent notes:**

- (s01, seen at handover, NOT played) Chapter loaded at turn 1, nothing moved yet. Objective window: "Defeat enemy — Left 5". No save prompt appeared between Prologue and Ch1.
- Opening screen (15x10 tiles visible, 48px per tile in the 3x screenshot; the map may scroll further right/up): Lyn at col 2,row 8 (17/17 HP, lvl 2, Iron sword 38ish uses, Vulnerary x1 use + Vulnerary x3). Two blue cavaliers (Kent, Sain) at col 0,row 5 and col 0,row 7. Enemy brigands/bandits at col 4,row 6 (close to Lyn!), col 9,row 9, col 13,row 5 (on/near a bridge), and two at col 12-13,row 1 across the river (the one at col 13,row 1 has a shield icon = boss). River runs north-south on the right with bridges at about col 11,row 2 and col 12,row 5. Lots of forest tiles (grey-blue tree clumps) in the middle — use them.
- Untested advice: check every enemy with R before engaging; Lyn (17 HP) died-in-two-hits to a 13-Atk axe in the Prologue, so keep her on forest and let Kent (sword) take axe users; Sain starts with a lance (bad vs axes) per the tutorial text.
- **WON on attempt 1 (s02), turn 9, no deaths, Lyn never below 17 HP.** No tutorial inputs were forced (free play again). Lyn went Lv2 -> Lv4 (she got 3 bandit kills + the boss kill).
- Map facts (15x10, fits one screen, col,row 0-indexed): Sain starts (0,5) [Iron lance only], Kent (0,7) [Iron sword, Iron lance, Vulnerary x3], Lyn (2,8). Enemies: 4 Bandits (20-21 HP, Atk 11-12, Hit 77-79, Def 3, Iron axe) at (4,6), (9,9), (12,1), (13,5); boss Zugu (23 HP, Atk 14, Def 4, Spd 4, Crit 1) at (13,1) on a plain tile. River on the east with bridges at (11,2) and (12,5). An impassable cliff runs diagonally around (7,2)-(8,3).
- Enemy behaviour: (4,6) bandit is in reach on turn 1. (9,9) and (12,1) bandits walk toward you from turn 1 (one came via the north edge). The (13,5) bridge bandit stays put until a unit is inside his move+attack range, then charges. **Zugu never moves at all** (ignored Kent 5 tiles away) — he only attacks adjacent units.
- Numbers that held: Kent (sword) deals 9 to bandits at 100% (8 at 90% if they are on forest), takes 5 at ~46%. Sain (lance) deals 11 but only 67% hit and gets hit 76% for 6 — use him last/as backup. Lyn deals 7x2 at 100% on plain bandits (6x2 at 95% vs forest), takes 8-9 at 37% (7 at 17% when she is on forest). Vs Zugu: Kent 8 at 100% / takes 8 at 48%; Lyn 6x2 at 100% / takes 11 at 37%, 0 crit.
- What worked: every turn, Kent hits first, then Lyn finishes (she only attacked when the kill was guaranteed or she could not be double-teamed). Turn 1 kill (4,6); turn 2 kill the south bandit (he stood on forest at (6,9)); turn 3 regroup + pass Kent's vulnerary around with Trade; turn 4 kill north bandit; turn 5 park Kent on the forest at (8,5) as bait for the bridge bandit (he came to (9,5), killed turn 6). Zugu: Kent crossed the north bridge and attacked from (12,1) on turn 8 (8 dmg), Zugu attacked Kent on enemy phase and ate another 8 (left at 7), Lyn stepped from the forest (10,2) to (13,2) on turn 9 and killed him. Only (12,1) and (13,2) are quickly reachable attack tiles next to Zugu.
- Kent dropped to 6 HP on turn 4 after two 48% hits in a row: heal the bait before reusing it.

### Chapter 2 — Sword of Spirits

**Tutorial:**

1. The three buildings to the south are homes. You can speak with the people who live there. They sometimes give you combat hints or useful information about the land and the people. It pays to listen!
2. Next, send Sain to visit another home. Start by selecting Sain.
3. Remember, your mounted units possess the ability to move again. After moving, cavalry can move the rest of their movement range, unless they’ve received attack or staff commands. This also goes for units mounted on pegasi and wyverns. Now, give Sain his orders.
4. Finally, let’s send Kent to visit the remaining home. This visit isn’t necessary for combat purposes. However, its residents may have useful knowledge. I recommend stopping by. Select Kent.
5. Now, send Kent to visit the next home. First, select Kent.
6. Remember, your mounted units possess the ability to move again. After moving, cavalry can move the rest of their movement range, unless they’ve received attack or staff commands. This also goes for units mounted on pegasi and wyverns. Now, give Kent his orders.
7. You should know something about fortresses. Fortresses offer more protection than woods do. Fighting from a space in a fortress is beneficial. Remember, this holds true for friend and foe alike. Keep this in mind before engaging your enemy. Fortresses also allow injured units to regain hit points. Your units automatically regain some HP at the beginning of your turn. The HP you recover in one turn is fairly small. As long as you remain in a fortress, you’ll regain HP every turn, so a full recovery is possible. There are other places where units can recover HP, including castle gates, thrones, and areas where bosses are found.
8. This chapter’s goal is to seize the throne. The leader of the enemy is on the throne now. Defeat him and have Lyn seize the throne to finish this battle. His name is Glass. He’s a sword-bearing mercenary. Think of the weapons triangle… What weapon is able to best a sword? Correct! The lance! Using the right weapon is like a shortcut to victory. To get into the altar, try using the method that you heard earlier. It’s up to you, Mark. Good luck.
9. Sometimes, you’ll get items after defeating enemies. A single unit can carry a maximum of five items. You might need to drop some old items to pick up new ones. Bear this in mind. You can see what items your enemies will drop by checking their inventories. Place the cursor on an enemy or ally, then press the R Button to view their personal data. This data screen contains information about the unit you’ve selected. Press the + Control Pad left and right to change pages and view items. If any of the items are glowing yellow, you will get them if you defeat the unit. Don’t forget!

**Agent notes:**

- (s02, seen at handover, NOT played) Chapter loaded at turn 1, nothing moved. Objective window: "Seize throne". No save prompt appeared between Ch1 and Ch2 (title card -> cutscene -> map).
- Opening screen (the map is larger than one screen; this is the top-left view, 48px tiles in the 3x screenshot): Lyn (0,3) 18/18 HP Lv4, Kent/Sain at (1,3) and (1,5). Houses at (2-3,2), (0-1,7), (0,9). A walled altar building fills the right side from col 8; the boss (shield icon, sword mercenary Glass per the tutorial) sits on the throne at about (11,1) inside, a brigand at (11,3) inside, brigands outside at (7,0), (7,9), (11,9), (13,8). A cracked wall segment is visible on the building's west wall around (8,3) — the villagers' hint is probably about breaking it.
- Inventory carried over from Ch1: Lyn Iron sword (~30 uses) + Vulnerary x3; Sain Iron lance + Vulnerary x1; Kent Iron sword, Iron lance, Vulnerary x1 (one charge left).
- Untested advice: the boss is a sword user, so Sain/Kent with lances should fight him (Kent must equip his Iron lance), not Lyn; check his stats with R first. Lyn must be the one to Seize.
- **WON on attempt 1 (s03), Seize on turn 10, no deaths, Lyn never below 10 HP.** No tutorial inputs forced (free play). Lyn Lv4 -> Lv5 (HP 19, Str 4, Skl 10, Spd 11, Def 2); Kent Lv2.
- Map facts (15x10, one screen, col,row 0-indexed): Lyn (0,3), Sain (1,3), Kent (1,5). Altar = cols 8-14, rows 0-7, walled. **Cracked wall at (8,3), 30 HP, hittable only from (7,3)**; Sain's Iron lance does 15 per hit at 100% (2 turns), Kent sword 11 / lance 13, Lyn 9. **The south "corridor" at (7,7),(7,8) etc. is Mountain: cavaliers cannot cross**, so the wall is the only real way in. Ruined wall pieces at (5,5)-(5,7) and (4,7)-(4,9) are impassable; forests at (5,3), (6,4), (5,1), (7,2). Inside: pillars at (10,3) and (12,3) (cavaliers can't enter them, Lyn can), throne at (11,1) (Def+2, Avo+20, heals boss 2/turn), reachable attack tiles (10,1) and (11,2).
- Enemies: 5 Bandits (20-21 HP, Atk 11-12, Hit 77, Iron axe) at (7,0), (7,9), (11,9), (13,8) outside and (11,3) inside; boss Glass (Mercenary, 20 HP, Atk 10, Hit 98, Spd 5, Def 3, Iron sword, drops Vulnerary). Behaviour: (7,0), (7,9), (11,9) charge from turn 1 (they cross mountains). **(13,8) never moved all chapter** (I left him alive). The inside bandit waits until the wall breaks, then runs to the hole (8,3) and attacks whoever stands on (7,3). **Glass never moves and did not even attack on enemy phase.**
- What worked: T1 Kent (sword) to (4,3), others behind; north bandit came adjacent. T2 Kent 9 + Lyn 7x2 from forest (5,3) = kill. T3 Kent parked on forest (6,4): the two south bandits queued single-file at (6,5),(6,6) (corridor between ruin wall col 5 and altar wall col 8) and only the front one could fight. T4-5 Lyn/Kent killed both. T6-7 Sain broke the wall (15+15). T7 Kent rode in to (10,4). T8 inside bandit plugged the hole, Sain stepped off (7,3), Lyn stepped on and killed him; Kent attacked Glass from (11,2) with Iron lance (9 dmg at 78%, takes 4 at 66%). T9 Kent again (Glass at 4), Lyn finished from (10,1) (4x2 at 85%, he would deal 8 at 70%). T10 Lyn Seize.
- Mistake to avoid: on T4 I forgot Sain had moved a tile and he could not reach; Lyn ended on a plain at 10 HP next to a 20-HP bandit (max hit 9). Re-check each unit's actual tile by hovering before planning multi-unit kills.
- Menu timing: after B out of the item list, wait ~20+ release frames before Down, or the Down is dropped and A re-opens Item (its submenu has Discard — be careful).
- Inventory at end: Lyn Iron sword 22 uses + Vulnerary x3; Kent **Iron lance equipped (top slot)** 43, Iron sword 34, Vulnerary x2; Sain Iron lance ~43, no vulnerary.

### Chapter 3 — Band of Mercenaries

**Tutorial:**

1. The red-roofed buildings are villages. Villages are in danger of being attacked.
2. If an enemy unit reaches a village before one of our units does, the village will be destroyed.
3. As quickly as possible, visit the residents and give them warning. Only good can come of it. So, let’s visit them.
4. Please select Lyn.
5. By visiting a village, we gained a new companion. Wil is an archer. He uses a bow to fight.
6. Bows can be fired at foes more than 1 space away. Obstacles won’t affect your line of fire.
7. Attacking enemies without moving next to them is called indirect combat.
8. If the enemy has no weapons capable of indirect combat, there’s no fear of counterattack, and that’s to our benefit.
9. However, you cannot fire on adjacent spaces. If someone moves next to you and attacks, that’s it.
10. Units with bows are best suited to lend assistance from the rear. Let’s try some indirect combat, shall we?
11. Select Wil.
12. Next is Florina, a pegasus knight. As you might guess, pegasus knights have the ability to fly. They can move over almost any terrain type. This small wall would stop most units, but it poses no problem for a pegasus knight. Select Florina.
13. Knowing your units and their abilities and knowing how to use them in battle is a shortcut to victory.
14. To learn everything about a unit, place the cursor on that unit and press the R Button.
15. Weapons have the strength to be used only a limited number of times. As you fight, their endurance drops.
16. At zero, the weapon breaks and disappears from your inventory.
17. Check your weapon endurance by placing the cursor on a unit and pressing the R Button.
18. You can also check on the item screen.
19. The number next to the weapon is its endurance. Be careful. Without a weapon a unit cannot enter combat.
20. Units that fly, like pegasus knights, are very vulnerable to bow attacks.
21. Arrows will deal critical damage to them.
22. If the enemy has bow-wielding units, you must be extremely cautious.

**Agent notes:**

- (s03, seen at handover, NOT played) Chapter loaded at turn 1, nothing moved, cursor on Lyn. Objective window: **"Defeat enemy — Left 9"**. No save prompt appeared between Ch2 and Ch3. The ending is long: Ch2 priest scene (Lyn receives the **Mani Katti** — check her inventory, it should be there) -> trio talk -> Lundgren scene -> world-map narration -> title card -> a long Florina/bandit cutscene on the map (~70 A presses in total). The map shows units during the cutscene well before control is given; the HUD windows (objective + terrain) appearing is the sign that it is really turn 1.
- Opening screen (48px tiles in the 3x screenshot, col,row 0-indexed; the map may scroll — the top rows looked cut off, so scout by moving the cursor): Lyn (1,8) 19/19, **Florina (pegasus knight, new unit) at (2,7)**, cavaliers at (4,8) and (2,9). Villages (red roofs) at about (2-3,1) and (2-3,5); a ruined village top-right around (12,1); a fort/arena-like building at (13,6). Stone walls: a horizontal wall along row 3 (cols 5-7) and row 5 (cols 5-10), vertical wall along col 7 (rows 3-7) and col 10 (rows 6-9).
- Enemies seen: sword mercenary (5,4), bandit (8,4), **archers at (8,7) and (11,3)** (keep Florina out of their 2-tile range — bows do bonus damage to fliers), a sword unit (14,5), a bandit (12,2), and two more at the top edge (11,0) and (13,0), the latter with the boss shield icon. Count the rest by scouting; the objective says 9.
- Untested advice: per the tutorial text, visiting the village with Lyn recruits Wil (archer). Kent currently has his **Iron lance equipped** — switch to Iron sword against axes, keep the lance for sword mercenaries. Lyn's Iron sword has 22 uses left.
- **WON on attempt 1 (s04), boss killed on turn 11, no deaths, nobody below 8 HP.** No tutorial inputs forced (free play).
- Map facts (15x10, one screen, col,row 0-indexed). Start: Lyn (1,8), Florina (2,7), Sain (4,8), Kent (2,9). South village door (3,6): Lyn visits -> **Wil (archer, 20 HP) joins at (3,7) and can act the same turn**. North village door (2,2): **2000 gold** (Florina flew there turn 1). **"Fence" tiles are impassable for everyone on foot/horse** (enemies too): col 5 rows 0-3, row 3 cols 5-7, col 7 rows 3-7, row 5 cols 5-10, col 10 rows 7-9. The west half connects to the east half ONLY through the **forest tile (10,6)** (gap in the fences); the fenced "pocket" cols 8-9 rows 6-9 opens west via (7,8),(7,9). West north/south link is only col 0 at rows 4-5.
- Enemies (9): Mercenary (5,4) [16 HP, Atk 9, Hit 104], Brigand (8,4), Archer (8,7) in the pocket [18 HP, Atk 7], Archer (11,3), Brigand (12,2), Brigand (13,8), Mercenaries (11,0) and (14,5), boss **Migal (13,0): Brigand Lv6, 25 HP, Steel axe Atk 18, Hit 72, Def 5, on a Plain tile (no heal). He NEVER moves, even with a unit inside his move range; he only fights adjacent units.** Brigands 20-21 HP Atk 11.
- What worked: T1 Lyn visit -> Wil shot the pocket archer from (6,7) (9 dmg, over the fence), Sain finished it from (8,8); Florina visited north village; Kent to (0,5). The (5,4) merc ran to Florina and she doubled him (7x2, he had 2 HP left; she killed him T2). T2 Sain stood ON the forest gap (10,6): only (11,6) is adjacent on the enemy side, so exactly one melee enemy + the archer can attack per turn. Enemies queue at (11,5)/(11,6) and die one at a time to the gap-holder's counters plus Wil shooting from (9,6) (2 tiles from (11,6)). T4 swapped Kent (Iron sword) onto the forest — much better than Sain's lance vs axes (Kent takes 5 at 27%, deals 9 at 100%). T6 Lyn swapped in to kill a weakened merc, Sain rode through to hit the last archer in melee (no counter), Wil finished it from (11,7).
- Boss: ruins tiles (11-13,1-2) cost 2 move; (12,2) and (12,1) are walkable, (13,2)/(11,2) looked not. Wil at **(12,1)** is exactly 2 tiles from Migal: 7 dmg at 92-94% per turn, no counter (T10, T11). Lyn waited at (11,0) (not adjacent), then at 11 HP attacked from (12,0) with **Mani Katti: 8x2 at 100%** (he hits back 15 at 29%, 0 crit) -> dead T11.
- Lessons: a healing item used by a cavalier BEFORE moving still leaves him his full move ("move again") — heal in place, then ride. Trade works after moving (Kent moved next to Sain and passed a Vulnerary; Sain then used it). After a village Visit, Florina also got a "move again" prompt.
- Units after Ch3: Lyn Lv5-6 19 HP (Mani Katti 43ish uses, Iron sword 20, Vulnerary x2), Kent Lv3 22 HP (Iron sword ~29 equipped, Iron lance 43, Vulnerary x2), Sain Lv2 20 HP (Iron lance ~36, no vulnerary), Florina Lv1+ 17 HP (Slim lance 27, no vulnerary — gave hers to Kent), Wil Lv3 21 HP (Iron bow ~38). Gold +2000.

### Chapter 4 — In Occupation's Shadow

**Tutorial:**

1. “In this chapter, your goal is to protect a special character for a set period of time. Keep Natalie safe for 7 turns. Natalie, and other green units are called NPCs. NPCs are not enemies, but they cannot be moved or given orders. Sometimes, green units will be attacked because they are on the field of combat. Be careful not to let enemies close in on Natalie.”
2. “When the enemy far outnumbers your group, it’s safer to restrict the battle to smaller areas. No matter how strong an enemy is, if he’s attacked on all sides, he’s sure to take massive damage. So, the east door is Lyn’s, and the south door is everyone else’s. Be on guard. Select Lyn, move her to the space indicated by the cursor, and have her wait.”
3. “Sometimes, you can speak with enemy characters. If you think you can converse with someone, move one of your units to an adjacent space. By and large, you’ll know whom to send from hints you receive in other conversations. When you’re not sure, just try using Lyn. Select Lyn now.”
4. “In this way, you can sometimes turn enemies into allies. Never underestimate the power of persuasive speech. Your new companion, Dorcas, is an axe-wielding fighter. Do you remember the weapon triangle? Axes are strong against lances and weak against swords. Axes have more power than other weapons, but they are also more difficult to hit with. Try using Dorcas to attack. Select Dorcas now.”
5. “The weapon Dorcas is wielding is called a handaxe. Use it to attack an adjacent opponent, or throw it in indirect combat in the manner of a bow. This versatility makes it a valuable weapon. It’s difficult to hit with, though, so don’t rely on it too much. Now let’s use the handaxe and try some indirect combat.”
6. “Right now, after all of your units have moved, it automatically becomes the enemy’s turn, right? Sometimes, there are moments when you might not want or be able to move all your units. When it’s bothersome to tell your units to wait one by one, select end from the map menu to speed things up. To display the map menu, place the cursor on an unoccupied space and press the A Button.”

**Agent notes:**

- (s04, seen at handover, NOT played) Chapter loaded at turn 1, nothing moved, cursor on Lyn. Objective window: **"Protect — 1/7 Turn"** (survive 7 turns, keep Natalie alive). No save prompt appeared between Ch3 and Ch4. Ending of Ch3 + Ch4 intro is ~150 A presses (Florina joins scene, CG, world map, title card, fortress scene with Natalie, bandit scene where a red-haired man is named **Dorcas** and is working for the bandits, then Lyn's "two entrances" lines). The "PLAYER PHASE" banner + HUD windows mean control is given.
- Opening screen (48px tiles in the 3x screenshot, col,row 0-indexed; **the map scrolls** — the cutscene showed a different offset, so scout with the cursor first): a brick fortress fills cols 3-11, rows 0-6. Natalie (green NPC) at (7,0), Lyn (7,2), Florina (6,3), Wil (8,3), cavaliers at (5,4) and (9,4). Lyn's cutscene line: "This fortress has two entrances" (the tutorial calls them the east door and the south door; it puts Lyn at the east one and everyone else at the south one).
- Enemies seen on this screen: brigands at (8,7), (4,8), (7,8) just south of the fortress wall, a brigand at (13,4) to the east, an archer at (1,6), mercenary-like units at (0,0) and (1,2) on the west; more were visible further south during the cutscene (mercs at about (1,8), (1,9), brigands (6,9), (9,9), (10,8)). Check every one with R.
- Untested advice: this is a defend map, so repeat the Ch3 trick — find the one-tile doorways and plug each with one sturdy unit (Kent with **Iron sword** vs brigands; Sain's lance is weak against axes), Wil shooting from 2 tiles behind the plug, Florina away from archers. Per the tutorial, talking to Dorcas with Lyn recruits him (he has a Hand axe). Vulneraries: Lyn x2 uses, Kent x2 uses; Sain, Florina and Wil have none. Lyn has **Mani Katti equipped**.
- **WON on attempt 1 (s05): survived all 7 turns, no deaths, Natalie never threatened, Dorcas recruited turn 2.** No tutorial inputs forced. The chapter ends right after the turn-7 enemy phase ("Last Turn" shows in the objective window on turn 7).
- Map facts (col,row with Natalie's tile = (7,0); the map scrolls, 3 more rows exist above her and it ends at row 10). Main room = cols 4-10, rows 3-4. Natalie's room is reached only via corridor (7,1),(7,2). **South door is 2 tiles wide: (5,5),(6,5)** (outside front tiles (5,6),(6,6)). **East door is 1 tile: (11,2)**, leading to passage (10,2) then the room at (10,3). **West: cracked Wall at (3,1) (33 HP)**; enemies break it by the end of turn 3 and then enter (4,1) -> corridor (4,2) -> room (4,3). (4,2) is a one-tile choke: only (4,1) is adjacent on the enemy side, and Wil at (4,3) is exactly 2 tiles from (4,1).
- Enemies: ~7 brigands (20-21 HP, Atk 12) and a merc from the south from turn 1, plus single brigands arriving every turn or two from the south-west; west group at the crack = brigand + merc + archer; east = 1 brigand turn 2, then 2 mercs (18 HP, hit Lyn for 5) from turn 3. **Boss Carjiga (27 HP, Steel axe Atk 17), an archer (12,10) and a brigand (9,10) never moved all chapter.** Mercs double Dorcas (6x2); don't leave him in front of one.
- **Dorcas (Fighter, 30 HP, Hand axe 1-2 range) starts red at (13,4). With nobody inside his reach on turn 1 he just walked into the east passage (10,2) without attacking; Lyn talked to him from (10,3) on turn 2** (unit menu: Attack/Talk/Item/Wait). He can act the same turn.
- What worked: T1 Lyn stepped next to Sain and **traded her Iron sword into Sain's top slot** (trade screen: pick her sword, then pick his lance to swap; then hand the lance back into his empty slot). Sain with a sword deals 12 to brigands at 100% and takes 4-5 at 44% — night and day vs his lance. Kent (5,5) + Sain (6,5) held the south door, Wil directly behind at (5,4)/(6,4) shooting the front tile; every turn: Wil shoots, a cavalier finishes. T2 Dorcas threw a hand axe from (12,2) and killed the east brigand on its counter. T4 Dorcas plugged the west corridor (4,2) (hand axe killed the archer over the wall), Lyn sat in the east passage (10,2) and killed both mercs on counters/attacks with Mani Katti. T5 Dorcas fell to 13 HP -> pulled him back to (6,4) behind the door + Vulnerary, Sain took (4,2). An enemy that steps into an emptied door tile (6,5) is stuck between Kent and the unit behind it — still a fine plug.
- Trade tip: a unit can move next to a friend, Trade a Vulnerary over, then Use it in the same action (Sain did this T6). The trade target picker starts on one neighbour; Left/Right switches.
- Units after Ch4: Lyn Lv7 20 HP (Mani Katti ~35, **no Iron sword, Vulnerary all used up**), Kent Lv4 23 HP (doubles brigands now; Iron sword 17ish, Iron lance 43, no vulnerary), Sain (Iron sword ~14 from Lyn, Iron lance 36, Vulnerary x1 use), Wil (Iron bow ~30), Florina Lv2?, Dorcas (Hand axe ~13, Iron axe 45, Vulnerary x1 use).

### Chapter 5 — Beyond the Borders

**Tutorial:**

1. “Sometimes, you can talk to different NPCs (the green units on the map). The process is the same as talking to enemies. Give it a try. Please select Lyn. (Lyn selected)”
2. Erk, a mage, and Serra, a cleric, have joined your group. Mages use the magic of truth to attack and damage their enemies. Clerics use staves to restore HP to their allies. Let’s try them both. First, select Serra.
3. Press the A button, and select the staff from the menu.
4. “Clerics cannot wield weapons; therefore they can’t engage in combat. However, they can use their staves to restore HP to allied units. Besides healing staves, which restore HP, there are other staves with different abilities. It’s always a good idea to test out any new abilities you receive, so let’s do that now. Have Erk demonstrate his magic. Begin by selecting Erk.”
5. “Magic, like Dorcas’s throwing axes, can strike enemies in adjacent squares as well as those at a distance. It’s very useful. Magic can penetrate even the strongest defenses, so it can be used in many situations. However, mages have few HP and low defensive abilities. To avoid counter-attacks, move in close to archers, and attack other fighters from 1 space away. Try and formulate combat strategies like this to be successful on the field of combat.”

**Agent notes:**

- (s05, seen at handover, NOT played) Chapter loaded at turn 1, nothing moved, cursor on Lyn. Objective window: **"Defeat enemy — Left 7"**. No save prompt appeared between Ch4 and Ch5. Ending of Ch4 + Ch5 intro is ~110 A presses (Dorcas/Natalie scene, night camp scene, world map, title card, camp talk, bandit scout, Serra & Erk forest scene, a scripted Erk-vs-archer battle animation, then Lyn's "That scream..." lines). **Control is given right after Lyn's lines: I over-pressed A and opened Lyn's Item/Wait menu; B twice backed out with nothing spent.**
- Opening screen (48px tiles in the 3x screenshot, col,row 0-indexed; the map may scroll, scout with the cursor): Lyn (3,6) 20/20 on Forest; cavaliers at (3,4) and (2,5); Wil (1,6); Florina (2,7); Dorcas (3,8). **Green NPCs Serra (6,6) and Erk (7,6)** — per the tutorial, talk to them with Lyn to recruit both (Erk = mage, Serra = healer with a staff). Lots of forest on the west half; a lake around (7-9,7-9); mountains around (8-10,4); houses at about (8,3), (13,2), (14,3), (10,7).
- Enemies seen: archer (7,4) (already wounded by Erk in the cutscene: he deals 9 with Fire), sword mercs at (8,2) and (12,7), brigands at (3,0) and (11,0), an archer near (14,2), boss (shield icon, brigand) at (14,9). Check all with R.
- Untested advice: enemies will go for Serra/Erk right away (the archer and merc are 2-3 tiles from them), so get Lyn to them on turn 1 (she is 3 tiles from Serra) and screen them with the cavaliers. Sain holds an Iron sword AND Iron lance now (sword on top); Lyn has only the Mani Katti and no healing item; Sain and Dorcas each have a Vulnerary with 1 use. Keep Florina out of the two archers' range.
- **WON on attempt 1 (s06): boss killed on turn 9, no deaths, nobody below 8 HP.** No tutorial inputs forced.
- Map facts (15x10, one screen, no scrolling; col,row 0-indexed). Start: Lyn (3,6), Sain (3,4), Kent (2,5), Wil (1,6), Florina (2,7), Dorcas (3,8); NPCs Serra (6,6), Erk (7,6). Forest everywhere in the west (2 move per tile, so foot units crawl: Lyn reaches (5,6) on turn 1 and no further). Mountains/peaks at about (7,5), (8-10,3-4), (11-12,4), (12,2): **foot units and cavaliers cannot go south through cols 11-12 at row 4; the only way to the boss corner is down cols 13-14.** Houses (hints only, I skipped them) at (8,3), (10,7), (13,2), (14,3).
- **Turn 1: Lyn to (5,6) -> Talk (to Serra) recruits BOTH Serra and Erk, and both can act the same turn.** Erk starts at 10/17 HP: Serra (Heal staff, heals to full) healed him first, then Erk hit the wounded archer (7,4) from the mountain (7,5) and Sain finished it.
- Enemies (7): Archer (7,4) 11/20 HP; Mercenary (8,2) 19 HP Atk 8-9 [jumps at whoever is nearest on turn 1; did 0 damage to Sain with lance]; Brigand (3,0) 21 HP Atk 12 [walks down to the west group on turn 1]; Brigand (11,0) 20 HP Atk 13, **drops Iron sword** (I gave the kill to Lyn: she now has Mani Katti + Iron sword); Archer (14,2); Mercenary (12,7); boss **Bug (14,9): Brigand Lv9, 29 HP, Steel axe Atk 19, Hit 73, Def 7, on a Plain (no healing)**.
- Behaviour: the three eastern grunts **stand still until a unit ends its turn inside their move+attack range**, then charge that unit. I baited them one per turn with a cavalier parked on the very edge of one range only (Kent (7,2) forest for the brigand, Kent (9,2) for the archer, Sain with lance at (12,3) for the merc) and killed each the turn after. **Bug never moves**, even with units adjacent; he only counter-attacks and attacks adjacent units on enemy phase.
- Bug fight: only (13,9) and (14,8) are adjacent tiles; range-2 tiles are (14,7), (13,8), (12,9). Forecasts: Wil 4 dmg at 87%; Erk Fire 10 at 90%; Sain Iron sword 8 at 100% (takes 11 at 22%); Kent Iron sword 4 at 100% (takes 12 at 38%). T7 Wil from (14,7); T8 Wil + Sain (14,8) + Kent (13,9); T9 Erk from (13,8) for the kill. Erk needed two turns to reach (13,8) because (13,6)-(13,8) costs extra; start walking the mage down col 13 earlier.
- Numbers: Erk Fire Mt 9-10 vs everything here (hits Res), cannot double; he dies to exactly one Bug hit (17 dmg vs 17 HP) so never leave him adjacent to an axe boss. Florina with Slim lance kills weakened mercs (6 dmg, 100%) and doubles brigands. Lyn Iron sword 7x2 vs archer.
- (general) **A press on a destination tile sometimes does not register** (Sain T6): take a screenshot before sending the menu presses that follow a move. The objective window hides the top-right corner while the cursor is on the left; move the cursor to the right half to see units there.
- Ending the turn with units left unmoved: A on an empty tile -> Up (wraps to End) -> A.
- Units after Ch5: Lyn Lv7-8 20 HP (Mani Katti 36, Iron sword ~44), Kent Lv5 24 HP (Iron sword ~13, Iron lance 43), Sain Lv4 21 HP (Iron lance 34, **Iron sword ~11 equipped**, Vulnerary x1), Wil Lv4 22 HP, Florina Lv3 17 HP, Dorcas 30 HP (did not fight), Serra (Heal staff, healed 4 times), Erk (Fire ~33, got the boss kill). Nobody has a spare Vulnerary except Sain x1 and Dorcas x1; Serra is the healing now, keep her 1 tile behind the front.

### Chapter 6 — Blood of Pride

**Tutorial:**

1. The goal of this chapter is to open the doors and reach the 3 triggers located inside. To open doors, you need door keys or the services of a thief.
2. There may be times when you are unsure how to proceed. Start by checking Status on the Map Menu. Visiting homes or villages is also a good way to get information. Who knows what hints you might find. Let’s try visiting a house. Please select Lyn.
3. The thief Matthew has joined your group. Thieves have picks, which they use to open doors and chests. Picks are usable by thieves alone. It’s time to open that door. Select Matthew.
4. The door has been opened. With that, you can also see inside the room behind the door. Within the room there’s a different-colored floor tile. Tiles that seem different in some way might be the triggers we’re looking for. Select Rath, move him to that tile, and order him to wait. Triggers can be released by having allied units wait on them.
5. Thieves can use their picks to open chests. Move Matthew onto the chest, and the chest command will appear. Choose this command, and the contents of the chest will become yours. Why don’t we see what we can find? Go ahead and select Matthew.
6. An angelic robe increases a character’s max HP by a small amount. Select the item on the item list and use it. To view more detailed information on items, press the R Button on the item list. A thief has the skill to open doors and chests, right? That ability can only be utilized if the thief has a set of picks. The number next to an item is the number of times the item can be used before the item breaks. Keep that in mind.
7. If you get a weapon or staff you can’t use, don’t worry. Other members of your party might be able to wield them. Items you cannot use appear in gray text. Try trading these items to others in your group. Don’t forget: you can only trade items with one other character at a time.

**Agent notes:**

- (s06, seen at handover, NOT played) Chapter loaded at turn 1, nothing moved, cursor on Lyn. Objective window: **"Hit switches"**. **A Save screen appeared after Ch5's ending (first time this run): slot 1 was highlighted, A -> "Save / Quit" -> Save.** Then world map -> title card -> a long intro (~110 A presses: town talk, assassins, **Rath (mounted bow nomad) joins as a blue unit**, a house scene that introduces **Matthew the thief** (not yet in the party: per the tutorial, Lyn visits a house to recruit him), then Rath explaining the goal). Control is given right after Lyn's line "Perhaps some of the marauders are carrying keys...".
- Rath's briefing: three triggers (switches) inside the barracks must ALL be released (a unit waits on the odd-coloured floor tile); they are behind locked doors, so you need door keys (dropped by enemies — check inventories with R for green items) or the thief.
- Opening screen (48px tiles in the 3x screenshot, col,row 0-indexed; **the map scrolls** — this is the top-left view): Lyn (3,5) on Forest, Rath (5,4), Florina (2,7), Serra (3,7), Kent (5,7), Sain (4,8), Wil (5,8), Erk (5,9); Dorcas not visible (probably just below the screen). Red-roofed house at (5-6,5-6) right next to Lyn (door looked like (6,6)); more houses at the top-left (1-3,0), left (0,4-5) and bottom-left. A walled castle fills the right side from col 9; a gate/door is visible at about (7,1) at the top. One enemy visible at (10,9). Scout everything with the cursor first.
- Untested advice: find which house holds Matthew (the tutorial says "visit a house with Lyn") and get him on turn 1-2; keep him behind the cavaliers (thieves are frail). Rath can shoot at 2 range and still moves like a cavalier.
- **(s07) Played on attempt 1: all three switches reachable by turn 7, no deaths, nobody below 16 HP, both chests taken.** No tutorial inputs forced.
- Map facts (18 wide x 14 tall, scrolls; col,row 0-indexed from the map's true top-left — the opening view is offset by (1,2), so s06's coordinates above are 1 column too low). Start: Lyn (4,7), Rath (6,6), Dorcas (3,9) hidden behind Florina's sprite (3,10), Serra (4,9), Sain (6,9), Kent (5,10), Wil (6,10), Erk (6,11).
- Houses: **north village door (4,2) = Matthew** (exactly 5 tiles straight up from Lyn; ANY unit can visit — I sent Rath, Matthew joined at (4,3) and could act at once). **Red-roofed house door (7,8), entered from (7,9) = Door key** (Serra fetched it). West house (1,7) = weapon-rank lecture only (wasted Lyn's turn 1 there). Houses at (2,2), (2,12), (4,12), (10,13) not visited.
- Castle: **switch 1 at (8,1)** in a 3x2 room behind door (8,3) (open it from (8,4); no guards). Hitting it removes the wall at (10,5),(10,6): entrance to the main room (rows 4-5 run east to col 17; rows 6-7 at cols 10-13; **chest (12,6) = Angelic robe**). **Switch 2 at (16,7)** in the SE room behind door (16,9) (open from (16,10)); a soldier stands outside at (16,10) and another one ON the switch. Hitting switch 2 joins Bool's room (cols 11-13, rows 1-3) to the main room. **Switch 3 at (12,1) is under the boss Bool.** NE room behind door (16,3) (open from (16,4)): **chest (16,1) = Armorslayer**, no guards.
- Enemies (all "Bandit"): 2 Mercenaries (18 HP, Atk 8, Iron sword) at (11,11) and (7,13) charge on turn 1; Soldiers (20 HP, Atk 10, Def 0, Iron lance) at (16,10), (16,7) and (16,4) [the last one **drops a Door key**]; Archer (20 HP, Atk 9; would deal exactly 17 to Florina) at (12,2); boss **Bool (12,1): Knight Lv5, 26 HP, Steel lance Atk 18, Hit 78, Spd 2, Def 10, Res 0**. No reinforcements through turn 7.
- Behaviour: **Bool and the (16,4) key soldier never move or attack unless you are adjacent** (units stood inside their move range for full enemy phases). The (16,7) soldier walked out and attacked Kent once the door was open. The archer leaves the boss room to shoot whoever is within move 5 + range 2: I parked Dorcas (Hand axe equipped, counters at range 2) and Rath just outside the wall gap and kept everyone else 3+ tiles from (10,5); he came to (11,6), ate an 11-dmg counter, and Lyn killed him in melee (archers cannot counter adjacent attackers).
- Turn log: T1 Rath visits (4,2), Matthew opens (8,3); Erk (10) + Wil (8) kill the south merc from 2 tiles; Sain lance 14 on the other (he limps in at 4 HP, Florina finishes T2). T2 Matthew waits on switch 1; Sain kills the (16,10) soldier (lance x2); Serra moves next to Kent and Trades him the Door key, Kent rides to (16,10) and opens the SE door the same turn. T3 Kent on switch 2. T4 Lyn kills the baited archer. T5 Rath shoots the key soldier from (15,5) (x2, no counter), Matthew opens chest (12,6), Lyn takes the **Angelic robe via Trade and uses it (20 -> 27 max HP)**. T6 Rath opens (16,3) with the dropped key; **Erk Fire from (12,3): 10 x2 at 100%, no counter; Lyn Mani Katti from (12,2) finishes (forecast 87 hit, 25 crit; Bool would hit back 17 at 62)**. T7 Matthew opens chest (16,1).
- Lessons: a healer can walk next to a cavalier and Trade an item to him, and he still has his whole move afterwards (the trade costs the giver's action, not the receiver's). After using a Door key a cavalier gets his "move again". Item popups ("Got ...") close by themselves; an extra A opens the map menu (B closes it).
- **WON on attempt 1 (s07): Lyn waited on switch 3 (12,1) on turn 7 and the chapter ended at once.** No unit took damage after turn 4. Lyn levelled up on the Bool kill.
- Ending: ~110 A presses (Araphen's marquess scene, castle talk, Rath joins for good, world map, title card, inn scene with Nils, map cutscene, Nils asks for help, masked enemy). I never saw a Save screen this time: if one came up it was inside a batch of A presses, which picks the highlighted slot and Save. The next session can use "Save" on the Preparations menu if it wants to be sure.
- Units after Ch6: Lyn Lv8-9 **27 HP** (Iron sword 40, Mani Katti 35), Kent 24 HP (Iron lance 42 equipped, Iron sword 13, Vulnerary x3), Sain 21 HP (Iron lance 32 equipped, Iron sword 12, Vulnerary x1), Rath 25 HP (Short bow; Atk 13ish, doubles soldiers), Erk 18 HP (Fire ~29), Wil 22 HP, Florina 17 HP (Slim lance), Dorcas 30 HP (**Iron axe equipped**, Hand axe 13, Vulnerary x1), Serra 17 HP (Heal 25), **Matthew 18 HP (Iron sword 46, Lockpick 12, Armorslayer — unused, give it to Lyn or a cavalier through Trade)**.

### Chapter 7 — Siblings Abroad

**Tutorial:**

1. Starting with this chapter, you’ll be able to use the preparations screen. On this screen, you can choose who will fight, equip different items, and arrange your formation, among other things. If you have no special preparations to make, simply press START. This starts the chapter with the same group you were using at the end of the last chapter.
2. The monk Lucius has joined your group. Monks are users of the magic of light. Those who wield magic are highly attuned to its flow, so they have a high magic resistance. Units with high magic resistances can reduce the damage caused by magical attacks. When magic users battle each other, they often find it hard to inflict damage. The light magic of monks is strong against the dark magic favored by shamans. Lucius should come in handy here. Let’s put his magic to the test. Have Lucius attack the shaman nearest him.
3. It’s time to see what Nils can do. The music played by bards allows your allies to move twice in the same turn. However, bards cannot engage in combat, so be careful not to expose them to danger.
4. Through the power of Nils’s music, Lucius can move again this turn. Bards gain experience by playing music. Use Nils’s powers often, and increase his skill.
5. When you fulfill certain conditions, side quests may make themselves apparent to you. Side quests allow you to learn things that aren’t part of the main story. You might meet tough new enemies or find new companions to travel with. However, side quests are very difficult, and once you begin one, you must see it through to its end. If you plan to challenge a side quest, I suggest you keep the save data from the previous mission. Not accepting side quests will not effect your ranking. If you’re in a hurry to pursue the main story, skip the side quests.

**Agent notes:**

- (s07, seen at handover, NOT played) The game sits on the **Preparations screen**: "Chapter 7 — **Defeat Heintz**". Menu: Pick Units / Trade / Fortune (greyed) / Check Map / Save, cursor on Pick Units, nothing changed yet. **START = Fight** (I did not press it). "Check Map" should let you scout before starting; "Trade" is the place to move the Armorslayer off Matthew.
- From the intro cutscene map (top-left view, 48px tiles, col,row 0-indexed, may scroll): the party stands in the top-left corner around (0-2,0-4) with a green NPC (Nils, the bard from the tutorial text) at (2,3). Houses at about (4,1), (3,2), (7,2); forts at (7,4), (11,1); a mountain range runs across the middle (rows 5-8), a river with a bridge at about (13,5) on the east side, and a castle/gate at about (7,8) at the bottom centre with another fort at (10,9). The enemy leader is a masked man; the tutorial says shamans (dark magic) are here and that the monk Lucius joins and should attack them, and that Nils lets a unit move twice.
- Untested advice: dark magic hits Res, so cavaliers are not sturdy against shamans — check their Atk with R and keep Florina/Serra back. Boss name Heintz: check whether he moves before committing.
- **(s08) WON on attempt 1, turn 10, no deaths, lowest HP Lyn 14/27. No tutorial inputs were forced.** Lost the NE village (see below).
- Preparations: Wil and Matthew were benched by default slots (10 fielded: Lyn, Kent, Sain, Florina, Dorcas, Serra, Erk, Rath + **Lucius and Nils, who join automatically after the opening dialogue**). I used Trade -> List to move the **Armorslayer from Matthew to Lyn**.
- Map (20 wide x 14 tall, scrolls; col,row 0-indexed from the true top-left). Start (NW corner): Sain (1,1), Kent (2,2), Florina (4,2), Rath (1,3), Dorcas (3,3), Erk (5,3), Nils (1,4), Serra (2,4), Lyn (3,4), Lucius (2,5) — **Nils and Lucius look alike at a glance; Lucius is the lower one**.
- Terrain: a Peak range (rows 5-8, cols 0-9) seals the boss area from the north — **there is no western way down; everyone must go east**. River along row 5 east of col 10, then south down cols 10-13. Bridges: **(13,5)** north, **(17,4)** north-east, **(11,9)** (leads west to the boss), (13,12) south. **(13,6), right behind bridge (13,5), is a Mountain**: foot units need a whole turn for bridge->mountain and cavaliers cannot pass, so **send Kent/Sain/Rath over bridge (17,4) and down the east side** ((17,5)-(17,7), (18,7)-(18,9), then west along rows 9-10); from (18,8) a cavalier reaches (13,10) in one move. Forts at (7,4), (11,1), **(10,9)** (one tile west of bridge (11,9)), (12,12). **Vendor at (7,2): Vulnerary 300, Heal 600, Fire 560** (Erk bought 3 Vulneraries + 1 Fire on turn 2; gold 7000 -> 5540). **Village in the NE: the gate tile is about (16,2), NOT (17,1)/(17,2)** — I tried the wrong tiles, a brigand burned it on turn 5, so its reward is unknown.
- Boss: **Heintz, Shaman Lv5 on the castle gate (7,10): 22 HP, Flux (range 1-2), Def 5, Avoid 37, never moves, attacks only what is within 2 tiles.** The tile directly east of him, (8,10), was NOT enterable (never in anyone's blue range); I attacked from **(9,10) and (8,11) at range 2 and (7,11) (south) in melee**. Forecasts vs Heintz: Lucius Lightning 7 at 86% (takes 3 at 54%; no double), Rath Iron bow 9 at 68% (takes 8 at 66%), Kent Iron lance 8 at 59% / Iron sword 6 at 69% (takes 9 at 71%). He said a boss line and died to Lucius 7 + Rath 9 + Kent sword 6 in one player phase.
- Enemies (11 + boss, no reinforcements through turn 10): Shaman (5,5) [22 HP, Flux Atk 9, Spd 2, Def 5, Res 2], Archer (10,1) [18 HP], Brigand (12,4) [20 HP, Atk 12], Mercs at (18,6) and (13,7) [18 HP, Atk 8], Mage (14,8) [16 HP, Fire], Brigand (17,10) (this one walked north and burned the village), Brigand (9,13), Shaman (12,12) on a fort, Shaman (5,11) next to the boss. The archer, first brigand and first merc charge; **everything else waits until a unit is inside its move + attack range**, then comes out one at a time — bait with one sturdy unit and keep the rest out of range.
- Turn log: T1 Erk Fire (7 x2) + Lucius kill the shaman at (5,5); Rath baits the archer. T2 Sain + Florina kill the archer, Kent + Rath the brigand, Erk shops. T3-T4 a line at the north bridge kills the merc and second brigand (Rath missed an 89% shot — always have a backup attacker). T5 Lyn on (13,4) baits: merc dies on her counter, mage on Rath's counter. T6 Rath + Sain kill the village brigand (too late). T6-T7 the foot units queue over bridge (13,5)/mountain (13,6); cavaliers circle east. T7 Florina at (13,8) baits the fort shaman out to (13,10). T8 Lucius (10 x2 = 20) + Florina kill it; Lyn onto fort (10,9); **Nils' Play gave Serra a second move off the mountain** (un-jams the queue). T8 enemy phase the last shaman hit Lyn on the fort from (9,10). T9 Lyn (Mani Katti 9 x2, took 9) + Lucius from the fort kill it; everyone parks 3+ tiles from Heintz. T10 swarm.
- What I would do differently: visit the village with Florina on turn 2-3 by hovering for the "Village" tile; send the whole foot group toward bridge (13,5) from turn 1 with Lyn at the back of the queue instead of the front (she is not needed at the boss), and use Nils every turn on whoever is stuck on (13,6).
- Ending: Kent levelled up on the boss kill. ~115 A presses of dialogue (Ninian rescued by Eliwood, the lost ring), then **a prompt "Embark on side quest?" with Yes highlighted — I took the default Yes** (it appeared after a 10-turn clear with Nils alive; I believe the condition is finishing within 15 turns). Then ~7 A -> **Save screen: slot 1 highlighted, A -> "Save / Quit" -> A** -> world map (6 A) -> title card "Ch. 7x: The Black Shadow".
- Units after Ch7: Lyn Lv8 27 HP (Mani Katti ~31, Iron sword 42, **Armorslayer 18**, Vulnerary 3); Kent **Lv5 after level-up: 24 HP, Str 6, Skl 7, Spd 8, Lck 4, Def 6, Res 1** (**Iron sword ~10 equipped — nearly broken**, Iron lance 40, Vulnerary 3); Sain 21 HP (Iron sword ~10 equipped, Iron lance ~32, Vulnerary 1); Rath 25 HP (Iron bow ~24 equipped, Short bow 20, Vulnerary 3); Florina Lv3 18 HP (Slim lance); Dorcas Lv4 31 HP (Hand axe 12 equipped, Iron axe 45, Vulnerary 1); Erk Lv3 18 HP (Fire ~28 + a new Fire 40, Vulnerary x2); Lucius 18 HP (Lightning, Res high); Serra 17 HP (Heal ~22); Nils 14 HP (Vulnerary 3, cannot fight); benched: Wil 22 HP (Iron bow), Matthew 18 HP (Iron sword 46, Lockpick). Gold 5540.

### Chapter 7x — The Black Shadow (gaiden)

**Agent notes:**

- (s08, seen at handover, NOT played) The game sits on the **Preparations screen: "Chapter 7x — Defeat enemy"** (a rout: kill everything). Menu: Pick Units / Trade / Fortune (greyed) / Check Map / Save, cursor on Pick Units, nothing changed, START not pressed. The save in slot 1 was written right after Ch7 (before the 7x intro).
- Intro (~45 A presses after the title card): two Black Fang figures talk in a hall (a blue-haired woman and a blond armoured man with a red cape; the man is probably the boss), then a map cutscene: the party stands on sand at the **bottom** of the map, outside the south wall of a stone fortress with pillars and doorway-like gaps in the wall. Lyn: "I believe they went in here"; Sain: "This is their stronghold."; **Kent: "If we draw the enemy through here, we can engage them..." — i.e. the game itself suggests holding a gap in the wall as a chokepoint and fighting them one at a time** (see the general chokepoint note by s04). Lyn then hands the decision to the tactician.
- The Ch7 tutorial text warns that side quests are "very difficult" and must be seen through once begun.
- **(s09) WON on attempt 1, boss killed on turn 11, no deaths, lowest HP Sain 10/21 (turn 1) and Kent 10/25 (boss counter).** The "very difficult" warning is overblown: every enemy is Lv1-2 except the boss.
- Preparations: default 10 = Lyn, Sain, Kent, Florina, Dorcas, Erk, Serra, Rath, Wil, Matthew (Nils and Lucius benched; I left it). **Wil had NO items at all** (his Iron bow is in Rath's pack as Rath's second bow) - Rath traded him the Short bow on turn 2. Check every fielded unit's inventory on the prep screen. In View Map, B does nothing and START opens a minimap; **SELECT reopens the menu**, then START = Fight.
- Map (15 wide x 17 tall, scrolls vertically; col,row 0-indexed from the true top-left; **the camera offset changes constantly, re-derive it each screenshot from the chest at (3,9)**). Party starts in the south hall rows 13-16, cols 7-13. Only two ways out of it: **the stairs (7,13),(8,13)/(7,14),(8,14)** (2 wide, lead to the row 11-12 corridor) and **the one-tile gap (12,12)**. Row 11 = corridor cols 7-14, row 12 = corridor cols 1-8. **Col 7 (rows 5-10) and col 14 (rows 0-11) are one-tile-wide corridors** going north; row 5 (cols 7-14) joins them; (9,4),(10,4) lead up into the pillar hall (rows 1-3, cols 7-12, pillars at (8,2),(11,2)); (7,2)-(6,2)-(5,2) lead west to col 5 (rows 0-4), row 4 (cols 1-5), door (2,3), boss room (cols 1-3, rows 0-2; stairs at (1,1),(3,1) are walkable). Chest room cols 1-5 rows 6-10 (chest (3,9)), door (3,5), cracked wall (3,11). Centre room cols 9-12 rows 7-9: door (13,8) to col 14, cracked wall (8,8) to col 7, stairs (11,9).
- Enemies at start (12): boss **Beyard (2,1): Mercenary Lv7, 24 HP, Steel sword Atk 14, Hit 93, Spd 7, Def 5, Res 1 - NEVER moves, only attacks adjacent units**; Thief (2,2) and Soldier (1,2) in his room; Brigand (4,4); Mercs on the pillars (8,2),(11,2) (18-19 HP, Atk 8-9, Avoid 36-38 there); Cavalier (14,1) (20 HP, Atk 12); Archer (3,7); Brigand (7,8); Mage with Thunder + Door key (10,7); Soldier (12,9); Soldier (3,12) (drops Vulnerary). Reinforcements: turn 3 a Soldier on stairs (11,9); turn 4 a Shaman (Flux, **its map sprite is a hooded figure that looks like a knight**) and a Mage (Fire, Atk 6) on the boss-room stairs. Nothing after that through turn 11.
- Behaviour: turn 1 the west soldier, the (7,8) brigand and the cavalier charge; at the start of turn 3 Beyard shouts "Everyone! Get in there" and everything else walks to you over the next turns, one or two at a time, **except the two pillar mercs, which wait until a unit ends its turn inside their move+attack range** (bait: Sain with lance equipped at (7,5), Lyn at (12,5); each drew exactly one merc and it died to counters/next turn).
- **The enemy Thief runs straight to the chest (opens doors (2,3),(3,5) himself), stands on it on turn 3, loots it on turn 4 and has left the map by turn 6.** I never saw what was inside. To get it you would have to rush Matthew/cavaliers north on turn 1 or break the cracked wall (3,11) from (3,12) at once; I judged it not worth breaking the defence.
- What worked: T1 Sain (7,14) + Kent (8,14) on the stairs, Lyn at (12,13) under the gap with Rath/Dorcas beside her; everything that came died on counters (Lyn doubles and killed the cavalier in one enemy phase but took 11). From T3 **Rath (9-14 x2 at ~100%) rode out and killed the mage, two soldiers and the second mage from 2 tiles**, Lyn plugged the one-tile corridor at (14,10)/(14,7), Serra behind her. Erk (11 x2) killed the soldier that came down col 7. T8-9 baited the mercs. T10 parked Sain (5,4), Rath (5,3), Kent (5,2), Lyn (6,2) - Beyard ignored them. T11 Sain rode (2,4)->(2,2)->(3,2)->**(3,1)** and hit with Iron lance (14 at 91%, takes 7 at 62%), Kent from (2,2) (9 at 93%), Rath from the doorway (2,3) at range 2 finished him.
- Ending: Beyard's death line, then ~30 A presses (Nils/Ninian thank Lyn, the ring scene) -> **Save screen (slot 1, cursor already on "Save": one A)** -> world map (6 A) -> title card "Ch. 8: Vortex of Strategy" -> ~45 A of intro. No level-up for the boss kill.
- Units after 7x: Lyn 21/27 at the end (Mani Katti ~25, Iron sword 42, Armorslayer 18, **Vulnerary 2**); Rath **Lv7** 26 HP, Str 8, Spd 10, Def 7 (Iron bow ~14 left - running low, Vulnerary 3, plus an unusable Iron lance 45 to hand to a cavalier); Sain Lv4-5 21 HP (**Iron lance equipped** ~28, Iron sword 7, Vulnerary 1 + Vulnerary 3); Kent 25 HP (Iron lance ~37 equipped, Iron sword 10, Vulnerary 3); Erk 18 HP (Fire ~22 + Fire 40); Serra levelled (Heal ~16 uses left - buy another when a shop appears); **Wil holds Rath's Short bow 20 and nothing else**; Florina, Dorcas, Matthew did not fight. Gold unchanged (5540).
- (s08's pre-chapter advice, kept for the record) use Check Map -> View Map first and R every enemy (look for knights: Lyn now carries the **Armorslayer**, Erk/Lucius hit Res; look for shamans: Lucius kills them, keep Lyn/cavaliers out of their 2-tile reach; look for archers before moving Florina). Consider fielding Matthew if View Map shows chests or doors, and Wil if there are walls to shoot over. Give Kent or Sain a fresh weapon in the top slot (both Iron swords are at ~10 uses). Let the enemy come to a gap held by Kent/Sain/Dorcas with Rath, Erk and Lucius two tiles behind, Serra and Nils behind them; Nils' Play doubles the best attacker each turn.

### Chapter 8 — Vortex of Strategy

**Tutorial:**

1. On the far side of the hill to the south is a ballista. As Kent said, it’s a weapon intended for trained archers. The attack range of ballistae is extremely large, so they can fire on enemies at great distance. As they can attack without fear of counterattack, they’re quite useful. To use one, move an archer onto an unoccupied ballista, and select the ride command. After that, you can attack as usual. Ballistae can also be moved while in use. Additionally, ballistae can be used by any archer in the field. So, if you can remove the enemy manning the ballista and move one of your group onto it… you’ll find it most useful.

**Agent notes:**

- (s09, seen at handover, NOT played) The game sits on the **Preparations screen: "Chapter 8 — Defeat enemy"**, cursor on Pick Units, nothing changed, START not pressed. Fortune is greyed. The slot-1 save was written right after 7x.
- **Matthew announces on the Preparations screen that he cannot join this chapter** ("If you need any of my possessions, please take them now") - use Trade -> List if you want his Iron sword 46 (Kent's and Sain's Iron swords are at 10 and 7 uses).
- From the intro map cutscene (top-left view, 48px tiles, col,row 0-indexed, may scroll): the party stands in the NW corner around (1-5,0-2) with two green NPC-looking figures (Nils and Ninian) beside them; **an enemy archer on a ballista at about (9,7)**, just south of a mountain range around (8-12,5-7); a walled village in the NE corner (13-14,0-1); cliffs/ledges run diagonally through the west-centre; a lake at the SW corner.
- Intro dialogue: Kent/Sain warn **Florina: "You must stay aground! Do not take to the air!"** (the ballista shoots fliers from far away) and say once the ballista runs out of bolts or its archer is dead you can "walk up and knock the fool on the head"; **Wil says he can use the ballista himself** ("just a really big bow").
- Untested advice: before pressing Start, check inventories (Wil has only a Short bow; give Rath's spare Iron lance to a cavalier); in View Map press R on the ballista archer to see its range and ammo, and keep Florina and Serra outside it. Kill the ballista archer with a cavalier (archers cannot counter in melee), then put Wil on it.
- **(s10) WON on attempt 1, 12 turns, nobody lost.** Objective is rout ("Defeat enemy"), 14 enemies + ~4 reinforcement soldiers.
- Prep (s10): benched Florina (ballista), fielded Lucius; Trade -> gave Matthew's Iron sword 46 to Kent, Sain got the spare Iron sword 10. Fielded: Lyn, Kent, Sain, Dorcas, Rath, Wil, Erk, Lucius, Serra.
- **Map (15 wide x 18 tall, scrolls vertically; col,row from top-left).** Party starts NW (cols 0-5, rows 1-3). **Cliff tiles (impassable): (0,5), (1,5), (2,4), (5,5), (4,6), (4,7), (5,8), (6,9), (7,9).** Enemies from the SW can only come north through the west corridor (cols 0-3, rows 5-8) and exit at **(3,5) forest -> (3,4)** or **(4,5) -> (4,4)**: two sturdy units on (3,4)+(4,4) (later one on (3,5)) is a perfect choke, with Rath/Erk/Lucius two tiles behind. Mountains (rows 6-7, cols 7-13) wall the ballista (9,8) off from the north; it is reached from (9,9). River: from (0,10) SE to (5,13), then a branch south (bridge (5,16)) and a branch east along row 14 with **bridge tiles (7,14),(8,14) crossed north-south: (8,13) -> (8,14) -> (8,15)**; (9,14) and (9,13) are water. The boss camp is the SE pocket south of that bridge: forts at (11,14), (11,16), (13,14), (13,16).
- **Village NE: gate tile (13,3), enterable ONLY from (13,4).** Reward: **Lancereaver** (Sain holds it but cannot use it yet - greyed). The Iron-axe brigand walks up the east edge and reached (13,4) on turn 4's enemy phase; Sain rode out on turn 2-3 and killed him on a counter, then visited on turn 6. Send a cavalier east immediately on turn 1.
- Enemies seen: boss **Yogi (12,15) Knight Lv6, 25 HP, Def 11, Res 1, Axereaver, range 1, NEVER MOVES** (he ignored Kent standing in his move range for two turns; he only attacks adjacent units). Mage Fire, Shaman Flux, 2 Cavaliers, Mercenary, 2 Archers (one on the ballista), 2 Soldiers, Brigand - these all charge from turn 1-2. Yogi's turn-2 line "Call up for reinforcements" brings ~4 Iron-lance Soldiers from the SW over turns 3-5, none later. Three camp guards with reaver weapons wait until someone enters their range, then come: **Soldier Axereaver (11,14), Mercenary Lancereaver (11,16), Brigand Swordreaver (13,14)**.
- **Reaver triangle (checked on forecasts): Axereaver is a LANCE that beats axes and loses to swords; Lancereaver is a SWORD that beats lances and loses to axes; Swordreaver is an AXE that beats swords and loses to lances. The bonus is doubled (+-30 hit, +-2 damage).** Kent with Iron sword vs Yogi: Yogi's hit dropped to 35. Kent with a sword next to the Swordreaver brigand would have been hit at 77.
- **Ballista:** fired once every enemy phase at the weakest unit in range (range about 3-10): missed Lucius T1, 10 dmg Lucius T2, 9 dmg Serra T3... and was **out of bolts by turn 7** (the archer's map sprite turns into a plain archer). Hover every squishy unit's HP at the start of each turn while it is firing - I missed that Serra was at 8/17. Kent killed the archer from (9,9) on turn 7; with no bolts left there was nothing for Wil to ride.
- How the end went: Kent parked on (8,13) (bridgehead) with the Iron sword and the Axereaver soldier + Lancereaver merc came one at a time onto (8,14) and died (T8-T9). Yogi and the brigand did not come. T11: Erk from (10,15) hit Yogi 10x2 (no counter, Yogi 25 -> 5), Kent's Iron sword did only 2x2 (Yogi 1 HP) and Kent took a hit; Yogi attacked Kent on enemy phase and died on the counter (Kent Lv8). The brigand then walked to fort (11,14) and hit Kent; T12 Erk 11 + Wil's arrow finished him. **Mistake to avoid: I left Kent (15 HP, sword equipped) next to Yogi inside the Swordreaver brigand's range - about a 1-in-4 chance of losing him. Check the forecast damage BEFORE committing a unit next to a boss, and equip the weapon you want for the enemy phase.**
- Ending: "Is it over?" -> ~60+ A presses (Kent/Sain/Lyn, then Matthew's report about the marquess), see Chapter 9 notes for the save prompt and what loads next.
- Units after Ch8 (approx): Lyn Lv? 27/27 (Mani Katti 24, Iron sword 42, Armorslayer 18, **no Vulnerary** - she gave it to Serra); Kent **Lv8** 27 HP, Str 6, Skl 8, Spd 8, Def 6 (Iron lance 28, Iron sword ~40, Vulnerary 2); Sain 21 HP (Iron lance 28 equipped, Iron sword 5, Iron sword 10, Vulnerary 3, Lancereaver 15); Rath 27 HP (**Iron bow ~6 uses left, no spare bow - buy one**); Dorcas 31 HP (Iron axe, Hand axe 13, Vulnerary 1); Erk **Lv4+** 18 HP, Mag 6 (Fire); Lucius 18 HP (Lightning); Wil 22 HP (Short bow ~18), got two kills; Serra 17 HP (Heal ~10 uses left - **buy a Heal staff**, Vulnerary 1); Florina and Matthew did not fight.

### Chapter 9 — A Grim Reunion

**Tutorial:**

1. Wallace is a level 12 knight. He can rise as high as level 20. Most units can change classes once they reach level 10. By changing classes, units can improve all of their abilities. Movement range, constitution, usable weapons… Everything. There are many benefits. With a single action, you can make your units significantly more powerful. In order to change classes, units need to be of a certain level. However, you also need a special item. For example, Wallace is carrying a knight crest. With this, cavaliers and knights can change classes. Each character class has its own unique item that allows units of that class to switch to a different class. Well then, why don’t we try changing class now? Select Wallace, then choose knight crest from his items and use it.

**Agent notes:**

- (s10, seen at handover, NOT played) The game sits on the **Preparations screen: "Chapter 9 — Seize gate"**, cursor on Pick Units, START not pressed. The slot-1 save reads "Ch. 9: A Grim Reunion" (play time 5:58), slots 2-3 are empty.
- **Objective is SEIZE GATE (Lyn must reach the gate and choose Seize), not rout.**
- Pick Units shows 10/10 already picked: Lyn, Sain, Kent, Dorcas, Erk, Serra, Rath, Wil, Lucius, Florina; **Matthew and Nils are greyed (benched)**. I changed nothing. Consider swapping Florina or Wil for Matthew only if View Map shows chests/doors; check View Map for archers before fielding Florina. Lyn is Lv8 exp 58.
- Story: Lundgren has told the neighbouring lords Lyn is an imposter; Eliwood (met in the intro town) promises to keep the other Lycian realms neutral but cannot send help.
- From the intro map cutscene (top-left of the map, 48px tiles, col,row 0-indexed; may scroll): the party enters at the **west edge around (0-2,5-8)**; a walled **village at the NW (0-2,2-4)**, its gate probably on the bottom row near (1,4); a big mountain range down the centre (cols 4-8, rows 1-8); forts at about (1,0), (7,4), (14,0), (14,6); forest down the east side (cols 11-14); a river source at (6,7) flowing south with a **bridge at (6,9)**. The gate to seize was not on screen - find it with View Map.
- Untested advice: the tutorial says **Wallace (Knight Lv12 with a Knight crest)** appears this chapter - probably as someone to recruit/talk to; read the intro and R-check him. Before Start: Rath's Iron bow has ~6 uses and Serra's Heal ~10 - look for an armory/vendor on the map (5540 gold), give Lyn a Vulnerary (Sain has 3+), and move the unusable Lancereaver off Sain if someone with a higher sword rank can use it (Lyn?). Kent Iron lance 28 / Iron sword ~40; Sain Iron lance 28, Iron swords 5 and 10.
- **(s11, PLAYED - won on attempt 1, boss dead turn 10, Seize turn 11, no unit lost, Lyn never damaged.)**
- Prep I used: swapped **Nils in for Wil** (Matthew benched; there are no chests/doors); traded Erk's Vulnerary(3) -> Lyn, **Lancereaver Sain -> Lyn (Lyn CAN wield it)**, Wil's Short bow -> Rath (his Iron bow broke on turn 5). No shop on this map. After pressing Start there are ~42 A presses of dialogue; **Wallace (Knight Lv12, 30 HP, Iron lance, Iron axe, Vulnerary, Knight crest) joins as a blue unit at (2,8)** - no recruiting needed. I used the Knight crest on turn 1 (Item -> Knight crest -> Use): General Lv1, HP 34, Str 15, Def 15, move 5, takes 0-1 damage from everything here.
- Map is 20 wide x 15 tall (col,row from the top-left; camera scrolls, re-anchor on the bridge every screenshot). Start is the west edge: Sain (2,6), Serra (3,6), Lucius (1,7), Erk (3,7), Lyn (1,8), Wallace (2,8), Dorcas (0,9), Florina (3,9), Rath (1,10), Nils (2,10), Kent (2,11). The start is ringed by forest/hills ((3,9),(3,10),(2,10),(2,11) forest; (4,8),(4,9) impassable) - leave via row 10/11.
- **Village gate (1,5): visit on turn 1 with a cavalier -> Torch (5 uses).** Single **bridge (6,10)** over the river ((6,8),(6,9),(6,11) water). Mountain range cols 4-9 rows 2-8, a second small range at (9-12, 11-12). **Forest belt cols 11-15, rows 5-10 - the "corridor" east of the bridge is forest too (cavaliers crawl, ~2 tiles/turn)**; row 11 is plain from col 13 east. Castle (16-18, 11-13), **gate (17,13); the ONLY tile adjacent to the gate is (17,14)**; range-2 tiles are (15,13), (16,14), (18,14), (17,15).
- Forts spawn reinforcements from the enemy phase of turn 1: brigands (20 HP, Atk 12) from (7,5), (9,13), SW (1,14); cavaliers (20 HP, Iron lance) from the forest fort (14,7); soldiers (21 HP) and from turn 4 archers (18 HP) from the north. About 2-4 arrive per turn through turn 5, then it dries up (turns 6-9: only one SW brigand every other turn and one gate soldier). North enemies walk round onto the start area ((2,6)-(2,8)), SW brigands come up to (1,11).
- **Fog of war starts on turn 3** (vision ~3 tiles). Torch lights a big area around the user that turn and cavaliers still get their leftover move after using it.
- What worked: turns 1-5 hold a box just east of the bridge (Kent/Sain/Lyn/Rath/Wallace on (7,9),(8,9),(8,10),(9,8),(9,9),(7,11), Erk (7,10), Nils on the bridge, Serra/Florina west of it) and kill everything that walks up each turn; Dorcas (Hand axe, 15 dmg x2 kills soldiers at range 2) + Lucius (Lightning 11x2 kills brigands at range 2) stay near (2,9)-(2,10) as rear guard. Rath one-rounds cavaliers (10x2), Lyn's Mani Katti one-rounds archers, Sain's Iron sword does 14 to brigands. Turns 6-9 march the block east: (10,8)-(12,10) -> row 11 -> (15,12). **Heal the corner unit before ending a turn in fog** (Kent dropped to 8 HP on turn 3 when I left him at 18 HP on the corner).
- **Boss Eagler (Paladin, 30 HP, Def 10 +2 on the gate, Spd 7; Javelin AND Hand axe, so he answers at range 1 and 2; never moves and did not attack Wallace standing at range 2).** Forecasts: Lyn Mani Katti (effective vs cavalry) **12 x2, 86% hit, 24 crit; he hits back 14 at 25%** -> 30 to 6 in one round, no damage taken. Rath Short bow 3 x2 at 72% (takes 10 at 43%). Erk Fire 6 at 70% (takes 14 at 55%). Sequence that killed him on turn 10: Lyn first from (17,14), Rath from (16,14), Erk from (15,13) missed, **Nils (moved to (15,12), outside his range) played Erk, second Fire killed.** Lesson: send Lyn FIRST and only then spend the squishy chip attackers.
- Seize: next turn move Lyn onto (17,13) and pick Seize.

**General lessons from s11:** (1) when several enemies are in range the forecast may open on the wrong one - press Left/Right to cycle targets and read the HP/weapon row before confirming. (2) The first direction press right after a menu opens/closes is often dropped - give it 20-40 release frames and screenshot before A. (3) Cavaliers/nomads get a second move after Item/Visit; you must finish it with A on a tile -> Wait (B does not cancel it). (4) When every unit has acted the turn ends by itself; otherwise A on an empty tile -> Up -> End. (5) An "x2" badge hides the last digit of Mt in the forecast.

### Chapter 10 — The Distant Plains

**Tutorial:**

1. Here ends Lyn’s story. Would you like to save your progress? [Yes] [No]  
   Would you like to continue playing? [Yes] [No]
2. As of Chapter 11, Eliwood becomes the story’s main character. Mark’s role will be to act as tactician, aiding his group. Help Eliwood to fulfill the chapter goals and fight his way to the end of the game. You’ll start your first campaign with Eliwood, then meet his friend, Hector, in chapter 12. And who knows? You might even meet Lyn again. If any of these three is defeated, your game will be over. The game will continue if any other allied units are defeated. However, a defeated unit can never take part in combat again, so be careful!

**Agent notes:**

- (s11, seen at handover, NOT played) After Ch9's Seize: ~27 A presses of dialogue (Lyn/Kent/Sain about Eagler, then Lundgren and the marquess), then the **Save screen with slot 1 highlighted and the cursor on "Save" - one A saved and moved on** (no separate confirm), then ~6 A presses of world-map narration, the title card "Ch.10: The Distant Plains", ~12 more A presses, and the game stops on the **Preparations screen: "Chapter 10 - Seize gate"** (menu: Pick Units, Trade, Fortune (greyed), Check Map, Save; cursor on Pick Units; START not pressed, nothing changed).
- **Objective is SEIZE GATE again (Lyn must take it).** Intro says Lundgren "will move against us with everything he has" - expect a strong boss on the gate and reinforcements; use Check Map and R on the boss before pressing Start.
- Units as they left Ch9 (uses approximate): Lyn 27 HP (Mani Katti ~18 - effective vs cavalry AND armor, Iron sword 41, Armorslayer 18, Lancereaver 15, Vulnerary 3); Kent 27 HP (Iron sword 30, Iron lance 28, **no Vulnerary left**); Sain 21 HP (Iron sword 9, Iron lance 28, Iron sword 5, Vulnerary 3, Torch 3); Rath 27 HP (**Short bow ~16 is his only bow**, Vulnerary 3, an Iron lance he cannot use - trade it away); Dorcas Lv5 32 HP (Hand axe ~7, Iron axe, Vulnerary 1); Erk 18 HP (Fire ~13 + a second Fire 40, no Vulnerary); Lucius 19 HP (Lightning); Serra 18 HP (Heal ~10 uses); **Wallace General Lv1 34 HP, Def 15 (Iron lance 44, Iron axe 44, Vulnerary 3)**; Nils 15 HP; Florina 18 HP (did not fight); Wil and Matthew were benched in Ch9. Funds 5540.
- Untested advice: check Pick Units (Wallace and Nils should be fielded - Nils' Play gave the extra action that killed the Ch9 boss); give Kent a Vulnerary from Sain/Rath; look for an armory on the map for a bow and a Heal staff. If the boss is armored, Lyn's Armorslayer/Mani Katti and Erk/Lucius magic are the tools - send Lyn first after reading the forecast, then the chip attackers. Remember the special Lyn-mode ending in the tutorial text above ("Would you like to save your progress?" / "Would you like to continue playing?").
- **(s12, played, attempt 1 - written on turn 18 with every field enemy dead and the boss duel started; no unit lost.)** Map is 18 wide x 18 tall (col,row from top-left; screen shows 15x10, so the camera scrolls all the time - re-derive the offset from a landmark every screenshot; cursor moves are in true tiles, so relative chains still work when it scrolls). Landmarks: bridge A (7,2) = only exit from the NW start pocket; bridge C (16,6) N-S on the east side; road down the east edge (16,7)-(17,12) past the walled village (14-16,10-12); open row 13 south of the village; south bridge (11,11) E-W; forest (7-10,11) west of it (cavaliers pay 3 per forest tile, foot/armor 2); open grass from col 6 west; forts (5,13),(6,14),(5,16); castle (1-3,14-16), **gate (2,16)**, the only tile touching the gate is **(2,17)** (bottom row). Range-2 tiles to the gate: (4,16),(3,17),(1,17),(0,16).
- **Weather:** Lyn warns one turn ahead. Rain on turns 3-4, 9 and 15 (warnings on 2, 8, 14): in rain everyone (enemies too) moves only ~2 tiles. "The sky looks mostly clear" = one turn of rain only.
- **Enemies are weak generics** (soldier/archer/mage/merc/brigand/shaman/cavalier 16-21 HP, Atk 6-13). The north-bank group and the bridge-C merc+archer charge at once; the south cavs/brigand/shaman come up the east road around turns 8-11; the merc at (9,10) only moves when someone is near the south bridge; the knight at (2,17) only moves when a unit is within its reach (it stepped out to (4,16) to hit Kent at (4,15) - that frees (2,17) and gets it killed outside the boss's range). One brigand wanders the western hills and never came.
- **What worked:** Wallace (takes 0 from every generic) plugs one-tile lanes - north end of bridge C, the east road beside the village, the south bridge - with Rath (doubles and one-rounds every 19-20 HP enemy from range 2) right behind him and Lyn 2+ tiles back. Nine units marched (Wallace, Kent, Sain, Rath, Lyn, Erk, Lucius, Serra, Nils); Dorcas/Matthew/Wil/Florina stayed behind to save presses. Wallace's 5 move and the forest make the march slow: all field enemies were dead by turn 13, the castle reached on turn 17.
- **Forecast trap:** near the dead trees ("Snag", 20 HP) the forecast can open on the Snag instead of the enemy - press Left to cycle and read the name before A.
- **Boss Lundgren** (General, 35 HP, Silver lance + Javelin, never leaves the gate; gate gives him +2 Def/+20 Avo). Real forecasts: **Wallace Iron axe: deals 8 at 77%, takes 8 at 53%** (Wallace Def is really 17; lance would be worse). **Erk Fire from range 2: 4 dmg at 70%, no x2, no counter while the Silver lance is equipped.** Rath/Kent/Sain do ~0. Lyn takes ~24 from the Silver lance (27 HP) and her swords have the triangle against them - do not put her on (2,17) unless the hit kills or a cavalier can Rescue her afterwards. He has a Javelin: anything within 2 tiles of the gate can be attacked on enemy phase (Atk 18) - keep Nils and hurt mages 3+ tiles away. Wallace carries Vulnerary 3.
- **(s12) How the boss actually died - WON on attempt 1, turn 21, nobody lost.** The gate heals Lundgren ~3 HP at the start of each enemy phase. T18: Erk's Fire missed, Wallace hit (35->27); enemy phase he threw the Javelin at Erk on (4,16) (15 dmg, Erk countered for 4) - so a mage left within 2 tiles WILL be targeted. T19: with the Javelin equipped his counter did 0 to Wallace; Wallace hit, Erk went back to the fort (5,16) (forts heal too) and Serra healed him from (5,17); enemy phase, with only Wallace in range, he switched back to the Silver lance, attacked Wallace and ate the counter. T20 (rain): Wallace hit again (13->5), nobody else in range; enemy phase he healed to 8, attacked Wallace again and **Wallace's 8-damage counter killed him**. T21: Lyn (parked on (4,15), 3 tiles out) walked (4,16)-(4,17)-(3,17)-(2,17)-(2,16) through Wallace and chose Seize. Lesson: keep ONLY the tank inside his 2-tile range at end of turn so he must attack the tank and take the counter; Wallace's player-phase hit + enemy-phase counter (8 each at 77%) out-damages the gate's healing; Lyn and Mani Katti were never needed.
- **(s12) Ending:** after Seize ~70 A presses of dialogue (Reissmann, Lord Hausen's bedroom, Sain/Kent/Florina/Wil in the courtyard, the farewell to Mark, a CG of Lyn), then a credits roll of character epilogues that scrolls by itself (no presses needed), then the save prompt and the "continue playing?" question (leave that one unanswered).
- **(s12) Exact end-of-tale screens, in order:** (1) after the credits a **"Mode Select" screen appears BEFORE any save prompt**: "Ch.11 ~ Final, Main character: Eliwood, Weapon: Swd", a "< CHANGE >" selector over the character, difficulty lines "Normal" (greyed) and "Hard" (hand cursor on Hard), "Press start". I changed nothing and pressed Start once (highlighted default = Eliwood / Hard; I did not test what CHANGE offers). (2) "Here ends Lyn's story. Would you like to save your progress?" Yes highlighted -> A. (3) Save screen, slot 1 "Ch.10: The Distant Plains" highlighted -> A -> "Save / Quit" -> A on Save. (4) **"Would you like to continue playing?" Yes/No - left unanswered, game is sitting there.** Use single presses with a screenshot after each from the Mode Select onward.

## Eliwood mode

### Chapter 11 — Taking Leave

**Agent notes:**

_(none yet)_

### Chapter 12 — Birds of a Feather

**Agent notes:**

_(none yet)_

### Chapter 13 — In Search of Truth

**Agent notes:**

_(none yet)_

### Chapter 13x — The Peddler Merlinus (gaiden)

**Agent notes:**

_(none yet)_

### Chapter 14 — False Friends

**Agent notes:**

_(none yet)_

### Chapter 15 — Noble Lady of Caelin

**Agent notes:**

_(none yet)_

### Chapter 16 — Whereabouts Unknown

**Agent notes:**

_(none yet)_

### Chapter 16x — The Port of Badon (gaiden)

**Agent notes:**

_(none yet)_

### Chapter 17 — Pirate Ship

**Agent notes:**

_(none yet)_

### Chapter 18 — The Dread Isle

**Agent notes:**

_(none yet)_

### Chapter 18x — Imprisoner of Magic (gaiden)

**Agent notes:**

_(none yet)_

### Chapter 19 — Dragon's Gate

**Agent notes:**

_(none yet)_

### Chapter 20 — New Resolve

**Agent notes:**

_(none yet)_

### Chapter 21 — Kinship's Bond

**Agent notes:**

_(none yet)_

### Chapter 22 — Living Legend

**Agent notes:**

_(none yet)_

### Chapter 22x — Genesis (gaiden)

**Agent notes:**

_(none yet)_

### Chapter 23 — Four-Fanged Offense (23a Linus version / 23b Lloyd version)

**Agent notes:**

_(none yet)_

### Chapter 24 — Unfulfilled Heart

**Agent notes:**

_(none yet)_

### Chapter 25 — Pale Flower of Darkness

**Agent notes:**

_(none yet)_

### Chapter 26 — Battle before Dawn

**Agent notes:**

_(none yet)_

### Chapter 26x — Night of Farewells (gaiden)

**Agent notes:**

_(none yet)_

### Chapter 27 — Cog of Destiny

**Agent notes:**

_(none yet)_

### Chapter 28 — Valorous Roland

**Agent notes:**

_(none yet)_

### Chapter 29 — Sands of Time

**Agent notes:**

_(none yet)_

### Chapter 29x — Battle Preparations (gaiden)

**Agent notes:**

_(none yet)_

### Chapter 30 — Victory or Death

**Agent notes:**

_(none yet)_

### Final Chapter — Light (two parts)

**Agent notes:**

_(none yet)_
