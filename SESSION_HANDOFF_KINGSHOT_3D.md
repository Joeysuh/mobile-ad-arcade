# Session Handoff — Kingshot 3D: Grand Defense Overhaul

## Quick Start in the New Session

Repository: `Joeysuh/mobile-ad-arcade`
Branch: `kingshot-3d-overhaul`

```bash
git fetch origin && git checkout kingshot-3d-overhaul && npm install
```

> **Note:** Earlier in the previous session, `gemini-4-neon-high` hit individual quota during the `/swarm` run. Use a model with available quota to finish the remaining ~10%.

---

## What Is Already Complete & Type-Checked (`tsc --noEmit` = 0 errors on all new 3D & meta files)

1. **Full 13-Game Arcade + Clash Royale 5-Tab Swipeable Hub**
   - 5-tab swipeable Arena Hub (`src/components/ClashRoyaleHub.tsx`, `src/components/clashHub.css`), featuring Shop / Hero / Battle (default) / Pass / Events, Trophy Road, and 4 Battle Chest slots.
   - Live 2.5D Hero Studio (`src/components/HeroStudio.tsx`, `src/engine/heroCustomization.ts`, `src/engine/heroRender.ts`) with 6 Mounts, 7 Headgear, 6 Weapons, 13 Armor Skins, 9 Trail Auras, 6 Battle Emotes, editable Commander Name, and real-time Power Rating.
   - Persistent progress v8 (`src/engine/storage.ts`) with automatic migration from v7–v1.
   - All 13 games present (`HeroSlash`, `RicochetSniper`, `HordeSurvivor`, `ArrowSwarm`, `ParkingJam`, `TowerDefense`, `SaveTheDoge`, `DropMerge`, `BridgeBlitz`, `MobCannon`, `TowerMath`, `PullThePin`, plus `Kingshot`).

2. **Three.js Dependencies (`package.json`, `package-lock.json`)**
   - `three` and `@types/three` (v0.188.0) are installed.

3. **3D Type Contract — `src/games/kingshot/ks3dTypes.ts` (909 lines)**
   - World space: right-handed Three.js coordinates, `X` in `[-16..16]` (`WORLD_MIN_X` / `WORLD_MAX_X`), `Z` in `[-22..22]` (`WORLD_MIN_Z` / `WORLD_MAX_Z`), playable clamp `±14.5` / `±19.5` (`PLAYABLE_MIN_X/MAX_X`, `PLAYABLE_MIN_Z/MAX_Z`), `Y=0` ground plane (`<0` river bed, `>0` terraces & flying altitude), North invasion gates near `-Z`, South Stronghold near `+Z` (`z=+11..+15`).
   - Core helpers/APIs: `screenToWorld(nx, ny)` (normalized `[0..1]` top-left viewport coords raycast to `y=0` → `WorldPos2D | null`), `worldToScreen(wx, wy, wz)` → `ProjectedPoint2D`, `Kingshot3DSceneApi`.
   - Complete types for 6 Biomes, 20 Chapters, 6 Plot/Building categories, 4 Tower branches + 6 Lv4/5 specs, 14 Rebel/Boss kinds, 6 Kingshot Heroes, 12 Dawn Royal Decrees, `Ks3DSnapshot`, `StrongholdRuntime`, `PlotRuntime`, `GovernorRuntime`, `HeroUnit`, `AllyUnit`, `RebelUnit`, `Projectile3D`, `GroundCoin3D`, `CoinArc3D`, `Meteor3D`, `Shockwave3D`, `FloatingPop3D`, `ChoiceModalState`, and `HudSnapshot`.

4. **3D World, Units, Heroes & Decrees Data — `src/games/kingshot/ksData.ts` (3,112 lines)**
   - `BIOMES` / `BIOME_LIST`: 6 3D biomes (`meadow`, `river`, `autumn`, `frost`, `volcanic`, `imperium`).
   - `CHAPTERS` (20 handcrafted 3D chapters) + `getChapterById`, `getBiomeForChapter`.
   - `REBEL_STATS` (14 rebel & boss kinds: `vanguard`, `wolf`, `shieldbearer`, `cavalry`, `spear`, `fire_archer`, `airborne`, `wyvern`, `ram`, `catapult`, `boss_captain`, `boss_alchemist`, `boss_annihilator`, `boss_cesares`) + `BOSS_TITLES`.
   - `HERO_DEFS` / `HERO_ORDER`: 6 Kingshot Heroes (`quinn`, `howard`, `gordon`, `chenko`, `jabel`, `saul`).
   - `TOWER_BRANCHES` (`arrow`, `cannon`, `tesla`, `frost_obelisk`), `TOWER_SPECS` (`musketeer`, `ranger`, `blazing`, `cryo`, `storm_coil`, `glacier_spire`), `getSpecsForBranch`.
   - `BARRACKS_BRANCHES` (`infantry`, `cavalry`), `ALTAR_DEFS` (`flame`, `frost`, `healing`).
   - `ROYAL_DECREES`, `ROYAL_DECREE_MAP`, `rollRoyalDecrees`: 12 Dawn Royal Decree roguelite cards.
   - Upgrade & level constants: `STRONGHOLD_MAX_LEVEL` (5), `TOWER_MAX_LEVEL` (5), `BARRACKS_MAX_LEVEL` (4), `MINE_MAX_LEVEL` (4), `ALTAR_MAX_LEVEL` (3), `STRONGHOLD_UPGRADE_COSTS`, `STRONGHOLD_LEVEL_HP_BONUS`, `STRONGHOLD_HERO_SLOTS`, `TOWER_UPGRADE_COSTS`, `TOWER_LEVEL_DMG_MULT`, `TOWER_LEVEL_RANGE_BONUS`, `BARRACKS_UPGRADE_COSTS`, `BARRACKS_MAX_SOLDIERS`, `MINE_UPGRADE_COSTS`, `MINE_INCOME_PER_TICK`, `MINE_TICK_INTERVAL`, `ALTAR_UPGRADE_COSTS`, `ALTAR_BUILD_COST`.
   - Endless Siege helpers: `getEndlessStatScale(waveNumber)`, `generateEndlessWave(...)`.

5. **Three.js WebGL 3D Engine — `src/games/kingshot/ksScene3d.ts` (4,339 lines)**
   - `export class Kingshot3DScene implements Kingshot3DSceneApi`
   - Constructor: `new Kingshot3DScene(canvas: HTMLCanvasElement, initialWidth?: number, initialHeight?: number)`
   - Methods: `resize(w, h)`, `loadChapter(chapter)`, `syncAndRender(snapshot, dt)`, `setZoom(level)`, `screenToWorld(nx, ny)`, `worldToScreen(wx, wy, wz)`, `dispose()`.
   - Full `PCFSoftShadowMap` shadows, biome sky/fog/weather, river water textures & bridges, evolving Lv1–5 Stronghold, 4 tower families + specs, mounted custom Governor (mount/headgear/weapon/armor/trail), 6 Heroes, soldiers, 14 Rebel/Boss meshes, flying coins/projectiles/meteors/shockwaves, and pooled object cleanup.

6. **Overlay HUD & Styling — `src/games/kingshot/ksHud.tsx` (692 lines) & `src/games/kingshot/ksHud.css` (1,179 lines)**
   - `export const KsHud: React.FC<KsHudProps>` with `ProjectedPlotTag`, `ProjectedUnitBar`, `ProjectedPop`, `ProjectedShout`, `JoystickOverlayState`.
   - Includes top bar strictly below `y=38px` (avoids colliding with `App.tsx`'s `.game-badge-float`), Endless Mode toggle, Emote (`[E]`), Rally (`[T]`), Camera Zoom, Speed (`1×/1.5×`), Call Wave Early, 4 bottom skill buttons (`multiShot`, `stomp`, `meteor`, `aegis`), build/hero/decree choice modals, and WebGL context recovery button.

7. **Meta-Progression (`src/engine/types.ts`, `src/engine/catalog.ts`, `src/engine/shop.ts`, `src/engine/storage.ts`, `src/components/ClashRoyaleHub.tsx`, `src/App.tsx`, `src/styles.css`)**
   - 5th extreme difficulty tier `'mythic'` (`🔥 MYTHIC`, `difficultyMultiplier` = `3.15`, `difficultyRewardMult` = `5.0`, `difficultyStarRank` = `5`, `+110` trophies on win, `mythic` CSS badges/pills/dots).
   - `kingshot` catalog entry updated to **`Kingshot 3D: Grand Defense`**, `maxLevel: 20`.
   - 6 permanent Kingshot upgrades: `ks-gold`, `ks-bow`, `ks-masonry`, `ks-towers`, `ks-heroes`, `ks-mastery`.
   - 2 Kingshot consumables: `ks-barrage` (Meteor Barrage) and `ks-aegis` (Golden Aegis Shield, 2 free starter charges in `storage.ts`).
   - 2 new achievements: `ach-kingshot-ch5`, `ach-kingshot-mythic` (wired in `App.tsx`).

---

## Exact Remaining Work (~10% Left)

1. **Rewrite `src/games/Kingshot.tsx`** to wire `Kingshot3DScene` + `KsHud` + `ksData.ts` + `ks3dTypes.ts` together:
   - Run the 3D simulation loop in `X/Z` world coordinates (not the old 2D canvas coords).
   - Stand-to-pour-gold + tap-plot build/upgrade.
   - 4 tower branches (`arrow`, `cannon`, `tesla`, `frost_obelisk`) upgrading Lv1→Lv5 with Lv4/5 specs.
   - Infantry vs Cavalry Barracks, Gold Mines, and Flame/Frost/Healing Altars.
   - Stronghold Lv1→Lv5 recruiting up to 3 of 6 Kingshot Heroes (`quinn`, `howard`, `gordon`, `chenko`, `jabel`, `saul`).
   - Dawn Royal Decree 3-card roguelite draft between waves (tactical slow-mo/pause).
   - Endless Siege mode toggle (`generateEndlessWave`, `getEndlessStatScale`).
   - Governor Tank Trick + custom Hero stats (`ATK%`, `HP`, `SPD%`, `CRIT%`) + permanent shop upgrades (`ks-gold`, `ks-bow`, `ks-masonry`, `ks-towers`, `ks-heroes`, `ks-mastery`) + consumables (`ks-barrage`, `ks-aegis`).
   - Controls: virtual joystick + WASD/Arrows, `[E]` Emote Morale Surge, **`[T]` Rally Toggle (DO NOT bind `R` — `App.tsx` binds `R` to restart level!)**, `[SPACE]` Multi-Shot, `[F]` Royal Stomp, `[Q]` Meteor/Altar, `[G]` Golden Aegis Shield, Camera Zoom (`1×/1.3×`), Game Speed (`1×/1.5×`).
   - Full `paused` prop support, `onHudChange`, `onWin` (with 3-Chest Base HP bonus), `onLose`, `onConsumeItem`, `restartSignal`, and WebGL context-lost recovery.
2. **Delete obsolete `src/games/kingshot/ksDraw.ts`** (old 2D canvas renderer causing the only remaining `tsc --noEmit` errors alongside the old `src/games/Kingshot.tsx`).
3. **Run `npm run build` (`tsc -b && vite build`)** and fix any type or runtime errors until 0 errors.
4. **Start live Vite HMR dev server** (`npm run dev -- --host 0.0.0.0 --port 5173 --strictPort`, `IsDaemon: true`) and create/refresh the `REAL AD GAMES Preview.url.json` card (`http://localhost:5173`) — keep it running and accessible at all times.
5. **Verify live in headless Playwright** (quick PNG screenshots only — **NO video recording** — inspect with `view_file`):
   - Real Three.js 3D terrain, evolving Stronghold, Governor on custom Mount, plots, crisp non-overlapping HUD (`y >= 38`, zero collision with `.game-badge-float`).
   - Open Tower modal (4 towers: Arrow, Cannon, Tesla, Frost), build a 3D tower with coin-pour, start Wave 1, fire Multi-Shot (`Space`), War Stomp (`F`), Emote (`E`), Endless Mode toggle, Camera Zoom, and verify 0 JS console/page errors (ignoring external Google Fonts cert error if any).
6. **Merge & push to `main`** once `npm run build` and live WebGL QA pass cleanly (user already approved pushing to GitHub after Kingshot 3D is finished).

---

## Deferred Secondary Task (Do NOT Run Yet)

- Earlier the user connected `google-cloud-agy-remote-beta` (`04jjsuh@gmail.com`) and asked to deploy to Cloud Run.
- Starter Tier provisioning is paused awaiting explicit user acceptance of the 2 ToS URLs (`--auto-accept-tos-ids=gmp-demo-api-key,firebase,firebase_b2b`).
- Do **not** run `gcloud alpha express projects create` until the user explicitly confirms acceptance.

---

## User Preferences to Respect

- **Do NOT record demo videos** ("stop recording demo").
- **Always keep a live Vite HMR preview running (`http://localhost:5173`)** with a pinned `.url.json` Preview card so changes auto-update for the user.
