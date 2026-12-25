import {
  drawGlossyPill as engineDrawGlossyPill,
  drawOutlinedText as engineDrawOutlinedText,
  roundRectPath,
} from '../../engine/draw';

function drawGlossyPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  c1: string,
  c2: string
) {
  engineDrawGlossyPill(ctx, x, y, w, h, Math.min(12, h / 2), c2, c1);
}

function drawOutlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: { font?: string; fill?: string; stroke?: string; strokeWidth?: number }
) {
  const m = opts.font?.match(/(\d+(?:\.\d+)?)px/);
  const size = m ? parseFloat(m[1]) : 11;
  engineDrawOutlinedText(
    ctx,
    text,
    x,
    y,
    size,
    opts.fill ?? '#FFFFFF',
    opts.stroke ?? '#0F172A',
    opts.strokeWidth ?? 3
  );
}
import { HeroCustomizationLoadout } from '../../engine/heroCustomization';
import { drawCustomGovernorSprite } from '../../engine/heroRender';
import { TrailSkinPalette, UnitSkinPalette } from '../../engine/shop';
import { GAME_H, GAME_W } from '../../engine/types';
import {
  BarracksBranch,
  ChapterDef,
  HERO_DEFS,
  HeroId,
  PlotCategory,
  Point,
  REBEL_STATS,
  RebelKind,
  TowerBranch,
  TowerSpec,
} from './ksData';

export interface PlotRuntime {
  id: string;
  category: PlotCategory;
  x: number;
  y: number;
  altarKind?: 'flame' | 'frost';
  level: number; // 0 = unbuilt, 1..4
  towerBranch: TowerBranch;
  towerSpec: TowerSpec;
  barracksBranch: BarracksBranch;
  investedGold: number;
  nextCost: number;
  buildBounce: number; // 0..1 squash/stretch timer
  fireCd: number;
  aimAngle: number;
  recoil: number;
  slowedTimer: number; // Alchemist debuff
  mineTimer: number;
}

export interface CoinArc {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  t: number; // 0..1
}

export interface GroundCoin {
  id: number;
  x: number;
  y: number;
  value: number;
  age: number;
  vx: number;
  vy: number;
  magnet: boolean;
}

export interface AllyUnit {
  id: number;
  plotId: string;
  kind: 'infantry' | 'cavalry';
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  hp: number;
  maxHp: number;
  atkCd: number;
  hitFlash: number;
  facing: number;
  walkPhase: number;
}

export interface HeroUnit {
  id: HeroId;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  respawnTimer: number;
  atkCd: number;
  skillCd: number;
  hitFlash: number;
  facing: number;
  walkPhase: number;
  castFlash: number;
}

export interface RebelUnit {
  id: number;
  kind: RebelKind;
  routeIdx: number;
  wpIdx: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  dmg: number;
  r: number;
  flying: boolean;
  atkCd: number;
  hitFlash: number;
  slowTimer: number;
  stunTimer: number;
  burnTimer: number;
  walkPhase: number;
  facing: number;
  skillCd: number;
  engagedById: number | null;
}

export interface KsProjectile {
  x: number;
  y: number;
  sx: number;
  sy: number;
  vx: number;
  vy: number;
  dmg: number;
  kind: 'arrow' | 'musket' | 'cannon' | 'blazing' | 'frost' | 'spear' | 'boulder' | 'flask' | 'javelin' | 'heal';
  fromEnemy: boolean;
  splashR: number;
  slowSec: number;
  burnSec: number;
  pierce: number;
  life: number;
  maxLife: number;
  hitIds: Set<number>;
}

export interface ChoiceOption {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  tagColor: string;
  accent: string;
  iconKind:
    | 'arrow'
    | 'cannon'
    | 'musketeer'
    | 'ranger'
    | 'blazing'
    | 'frost'
    | 'infantry'
    | 'cavalry'
    | 'quinn'
    | 'howard'
    | 'gordon'
    | 'chenko'
    | 'rapid_fire'
    | 'second_wind'
    | 'royal_stomp';
}

export interface ChoiceModalState {
  kind: 'tower_branch' | 'tower_spec' | 'barracks_branch' | 'hero_recruit' | 'gov_skill';
  plotId?: string;
  title: string;
  subtitle: string;
  options: ChoiceOption[];
}

export interface MeteorVfx {
  tx: number;
  ty: number;
  t: number; // 0..1
  kind: 'flame' | 'frost';
  detonated: boolean;
}

export interface ShockwaveVfx {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  alpha: number;
}

export interface RenderHudInfo {
  chapter: ChapterDef;
  waveIdx: number;
  totalWaves: number;
  betweenWaveTimer: number;
  inWave: boolean;
  gold: number;
  baseHp: number;
  baseMaxHp: number;
  baseLevel: number;
  kills: number;
  elapsed: number;
  rapidFireCd: number;
  rapidFireMaxCd: number;
  rapidFireActive: number;
  rapidFireUnlocked: boolean;
  stompCd: number;
  stompMaxCd: number;
  stompUnlocked: boolean;
  altarCd: number;
  altarMaxCd: number;
  altarKind: 'flame' | 'frost' | null;
  barrageCount: number;
  heroes: HeroUnit[];
  hasBoss: RebelUnit | null;
  bannerText: string;
  bannerTimer: number;
  emoteIcon: string;
  emoteCd: number;
  emoteMoraleActive: boolean;
}

// Button geometry exported so Kingshot.tsx and ksDraw.ts stay 100% aligned
export const SKILL_BTN_1 = { x: 10, y: 672, w: 128, h: 58 };
export const SKILL_BTN_2 = { x: 146, y: 672, w: 128, h: 58 };
export const SKILL_BTN_3 = { x: 282, y: 672, w: 128, h: 58 };
export const CALL_WAVE_BTN = { x: 288, y: 94, w: 122, h: 28 };
export const EMOTE_BTN = { x: 10, y: 94, w: 68, h: 28 };

export function getChoiceCardRects(count: number): Array<{ x: number; y: number; w: number; h: number }> {
  const cardW = count === 2 ? 176 : 122;
  const cardH = 194;
  const gap = count === 2 ? 14 : 8;
  const totalW = count * cardW + (count - 1) * gap;
  const startX = (GAME_W - totalW) / 2;
  const y = 258;
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push({ x: startX + i * (cardW + gap), y, w: cardW, h: cardH });
  }
  return out;
}

// ============================================================
// 1. TERRAIN, RIVER, BRIDGES, ROADS & SCENERY
// ============================================================

export function drawBattlefieldTerrain(
  ctx: CanvasRenderingContext2D,
  chapter: ChapterDef,
  elapsed: number,
  nightTint: number
): void {
  const b = chapter.biome;

  // Base sunlit meadow gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 0, GAME_H);
  bgGrad.addColorStop(0, b.grassTop);
  bgGrad.addColorStop(0.55, b.grassMid);
  bgGrad.addColorStop(1, b.grassBot);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, GAME_W, GAME_H);

  // Subtle sunlit hill contour patches (isometric diorama feel)
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.beginPath();
  ctx.ellipse(90, 210, 120, 62, -0.2, 0, Math.PI * 2);
  ctx.ellipse(330, 440, 130, 74, 0.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(0,0,0,0.07)';
  ctx.beginPath();
  ctx.ellipse(340, 185, 110, 52, 0.15, 0, Math.PI * 2);
  ctx.ellipse(95, 535, 130, 68, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Bottom cliff terrace wall below the Stronghold plateau
  ctx.fillStyle = b.cliffFace;
  ctx.fillRect(0, 636, GAME_W, 104);
  ctx.fillStyle = b.cliffDark;
  ctx.fillRect(0, 650, GAME_W, 90);
  // Stylized grass overhang lip along y=636
  ctx.fillStyle = b.grassBot;
  ctx.beginPath();
  ctx.moveTo(0, 636);
  for (let x = 0; x <= GAME_W; x += 28) {
    ctx.quadraticCurveTo(x + 14, 646 + Math.sin(x * 0.2) * 3, x + 28, 636);
  }
  ctx.lineTo(GAME_W, 624);
  ctx.lineTo(0, 624);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Optional sparkling river
  if (chapter.river && chapter.river.length >= 2 && b.water) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Riverbank soil shadow
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.35)';
    ctx.lineWidth = 42;
    tracePolyline(ctx, chapter.river);
    ctx.stroke();

    // Water body
    ctx.strokeStyle = b.water;
    ctx.lineWidth = 34;
    tracePolyline(ctx, chapter.river);
    ctx.stroke();

    // Animated glistening ripples
    ctx.strokeStyle = b.waterFoam || '#BAE6FD';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([12, 20]);
    ctx.lineDashOffset = -elapsed * 26;
    tracePolyline(ctx, chapter.river);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Winding dirt/cobblestone roads (3-layer 2.5D depth)
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const route of chapter.routes) {
    // Drop-edge shadow
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 42;
    ctx.save();
    ctx.translate(0, 3);
    tracePolyline(ctx, route);
    ctx.stroke();
    ctx.restore();

    // Outer earthen curb
    ctx.strokeStyle = b.roadOuter;
    ctx.lineWidth = 38;
    tracePolyline(ctx, route);
    ctx.stroke();

    // Inner sunlit dirt road
    ctx.strokeStyle = b.roadInner;
    ctx.lineWidth = 28;
    tracePolyline(ctx, route);
    ctx.stroke();

    // Subtle cobblestone / wagon track dashes
    ctx.strokeStyle = 'rgba(255,248,225,0.22)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 14]);
    tracePolyline(ctx, route);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // Wooden Bridges wherever a route crosses the river
  if (chapter.river && chapter.river.length >= 2) {
    const riverY = chapter.river.reduce((s, p) => s + p.y, 0) / chapter.river.length;
    for (const route of chapter.routes) {
      for (let i = 0; i < route.length - 1; i++) {
        const a = route[i];
        const c = route[i + 1];
        if ((a.y <= riverY && c.y >= riverY) || (c.y <= riverY && a.y >= riverY)) {
          const t = Math.abs(c.y - a.y) < 1 ? 0.5 : (riverY - a.y) / (c.y - a.y);
          const bx = a.x + (c.x - a.x) * t;
          drawWoodenBridge(ctx, bx, riverY);
        }
      }
    }
  }

  // Rebel Spawn Gate Banners at start of each route
  for (let i = 0; i < chapter.routes.length; i++) {
    const p = chapter.routes[i][0];
    drawRebelSpawnGate(ctx, p.x, p.y, elapsed + i);
  }

  // Subtle decorative grass blades
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 24; i++) {
    const gx = ((i * 79 + chapter.id * 37) % 380) + 20;
    const gy = ((i * 113 + chapter.id * 51) % 490) + 115;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 2, gy - 5);
    ctx.moveTo(gx + 3, gy);
    ctx.lineTo(gx + 5, gy - 4);
    ctx.stroke();
  }
  ctx.restore();

  // Scenery (trees, rocks, banners)
  for (const s of chapter.scenery) {
    if (s.kind === 'pine') drawPineTree(ctx, s.x, s.y, s.scale, b, elapsed);
    else if (s.kind === 'rock') drawBoulder(ctx, s.x, s.y, s.scale, b.snowCap);
    else if (s.kind === 'banner') drawRoyalPennant(ctx, s.x, s.y, elapsed, '#2563EB');
  }

  // Dramatic warm dusk/boss lighting overlay
  if (nightTint > 0.01) {
    ctx.fillStyle = `rgba(15, 23, 52, ${nightTint * 0.32})`;
    ctx.fillRect(0, 0, GAME_W, GAME_H);
  }
}

function tracePolyline(ctx: CanvasRenderingContext2D, pts: Point[]): void {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
}

function drawWoodenBridge(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  // Shadow on water
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(-20, -18, 44, 42);
  // Planks
  ctx.fillStyle = '#925B2F';
  ctx.fillRect(-19, -20, 38, 40);
  ctx.strokeStyle = '#5C3415';
  ctx.lineWidth = 1.4;
  for (let py = -16; py <= 16; py += 6) {
    ctx.beginPath();
    ctx.moveTo(-19, py);
    ctx.lineTo(19, py);
    ctx.stroke();
  }
  // Side timber railings
  ctx.fillStyle = '#B4763E';
  ctx.fillRect(-22, -22, 5, 44);
  ctx.fillRect(17, -22, 5, 44);
  ctx.fillStyle = '#451A03';
  ctx.fillRect(-23, -22, 7, 5);
  ctx.fillRect(16, -22, 7, 5);
  ctx.fillRect(-23, 17, 7, 5);
  ctx.fillRect(16, 17, 7, 5);
  ctx.restore();
}

function drawRebelSpawnGate(ctx: CanvasRenderingContext2D, x: number, y: number, elapsed: number): void {
  ctx.save();
  ctx.translate(x, y);
  // Pulsing red danger ring on road
  const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.5);
  ctx.fillStyle = `rgba(220, 38, 38, ${0.18 + pulse * 0.16})`;
  ctx.beginPath();
  ctx.ellipse(0, 2, 22 + pulse * 4, 12 + pulse * 2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Two crossed crimson war banners
  for (const side of [-16, 16]) {
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(side, 6);
    ctx.lineTo(side, -16);
    ctx.stroke();
    const wave = Math.sin(elapsed * 6 + side) * 2.5;
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(side, -16);
    ctx.lineTo(side + (side < 0 ? -12 : 12), -12 + wave);
    ctx.lineTo(side, -6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawPineTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  b: ChapterDef['biome'],
  elapsed: number
): void {
  const sway = Math.sin(elapsed * 1.8 + x * 0.05) * 1.4;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Soft elliptical drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(3, 5, 16, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Trunk
  ctx.fillStyle = '#6B4226';
  ctx.fillRect(-3.5, -4, 7, 10);

  // 3 stacked stylized pine cones
  const layers = [
    { y: -3, w: 17, h: 15, col: b.treeDark },
    { y: -12, w: 14, h: 14, col: b.treeMid },
    { y: -21, w: 10, h: 13, col: b.treeTop },
  ];
  for (const l of layers) {
    ctx.fillStyle = l.col;
    ctx.beginPath();
    ctx.moveTo(sway * 0.6, l.y - l.h);
    ctx.lineTo(-l.w, l.y);
    ctx.lineTo(l.w, l.y);
    ctx.closePath();
    ctx.fill();
  }

  if (b.snowCap) {
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(sway * 0.6, -34);
    ctx.lineTo(-6, -24);
    ctx.lineTo(6, -24);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawBoulder(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, snow?: boolean): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(2, 5, 16, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#64748B';
  ctx.beginPath();
  ctx.moveTo(-14, 4);
  ctx.lineTo(-10, -8);
  ctx.lineTo(3, -11);
  ctx.lineTo(14, -3);
  ctx.lineTo(12, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = snow ? '#F1F5F9' : '#94A3B8';
  ctx.beginPath();
  ctx.moveTo(-10, -8);
  ctx.lineTo(3, -11);
  ctx.lineTo(8, -4);
  ctx.lineTo(-4, -2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRoyalPennant(ctx: CanvasRenderingContext2D, x: number, y: number, elapsed: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.lineTo(0, -18);
  ctx.stroke();
  const flap = Math.sin(elapsed * 5 + x) * 2.5;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(14, -14 + flap);
  ctx.lineTo(0, -8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(0, -19, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ============================================================
// 2. 3D-EXTRUDED MEDIEVAL BUILDINGS & PLOTS
// ============================================================

export function drawStronghold(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  level: number,
  hp: number,
  maxHp: number,
  invested: number,
  nextCost: number,
  canAfford: boolean,
  standingOn: boolean,
  elapsed: number,
  bounce: number
): void {
  ctx.save();
  ctx.translate(x, y);

  // Upgrade interaction pad ring in front of the Stronghold
  if (level < 4 && nextCost > 0) {
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 5);
    const padY = 26;
    ctx.save();
    ctx.translate(0, padY);
    ctx.fillStyle = standingOn
      ? 'rgba(250, 204, 21, 0.42)'
      : canAfford
        ? `rgba(250, 204, 21, ${0.22 + pulse * 0.14})`
        : 'rgba(15, 23, 42, 0.34)';
    ctx.strokeStyle = canAfford ? '#FACC15' : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Progress arc
    const ratio = Math.min(1, invested / Math.max(1, nextCost));
    if (ratio > 0) {
      ctx.strokeStyle = '#22C55E';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 13, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();
    }

    const rem = Math.max(0, nextCost - invested);
    const label = level === 1 ? `HERO ${rem}` : level === 2 ? `SKILL ${rem}` : level === 3 ? `HERO2 ${rem}` : `STOMP ${rem}`;
    drawCostBadge(ctx, 0, 18, rem, label, canAfford);
    ctx.restore();
  }

  // Squash & stretch pop when upgraded
  const s = bounce > 0 ? 1 + Math.sin(bounce * Math.PI) * 0.18 : 1;
  ctx.scale(s, 2 - s);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 46, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  if (level <= 1) {
    // LV 1: MAKESHIFT PALISADE BASE
    // Timber courtyard base
    ctx.fillStyle = '#925B2F';
    roundRectPath(ctx, -34, -14, 68, 28, 8);
    ctx.fill();
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Wooden palisade stakes around perimeter
    for (let sx = -30; sx <= 30; sx += 10) {
      ctx.fillStyle = sx % 20 === 0 ? '#A16207' : '#854D0E';
      ctx.fillRect(sx - 3.5, -24, 7, 22);
      ctx.beginPath();
      ctx.moveTo(sx - 3.5, -24);
      ctx.lineTo(sx, -30);
      ctx.lineTo(sx + 3.5, -24);
      ctx.fill();
    }

    // Central pitched wooden hall + blue roof
    ctx.fillStyle = '#D6D3D1';
    ctx.fillRect(-18, -28, 36, 24);
    ctx.fillStyle = '#2563EB';
    ctx.beginPath();
    ctx.moveTo(-24, -26);
    ctx.lineTo(0, -44);
    ctx.lineTo(24, -26);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1E3A8A';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Arched timber gate
    ctx.fillStyle = '#451A03';
    ctx.beginPath();
    ctx.arc(0, -4, 7, Math.PI, 0);
    ctx.lineTo(7, 8);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fill();
  } else {
    // LV 2-4: WOODEN STRONGHOLD → STONE KEEP → GRAND CITADEL
    const isStone = level >= 3;
    const isGrand = level >= 4;
    const wallColor = isGrand ? '#F1F5F9' : isStone ? '#CBD5E1' : '#B47B47';
    const wallShade = isGrand ? '#CBD5E1' : isStone ? '#94A3B8' : '#7C4A21';
    const roofColor = isGrand ? '#1D4ED8' : '#2563EB';
    const trimColor = isGrand ? '#FACC15' : '#60A5FA';

    // Outer Curtain Wall
    ctx.fillStyle = wallShade;
    roundRectPath(ctx, -38, -14, 76, 28, 6);
    ctx.fill();
    ctx.fillStyle = wallColor;
    roundRectPath(ctx, -36, -18, 72, 24, 5);
    ctx.fill();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Twin corner watch-turrets
    for (const tx of [-30, 30]) {
      ctx.fillStyle = wallShade;
      ctx.fillRect(tx - 9, -34, 18, 38);
      ctx.fillStyle = wallColor;
      ctx.fillRect(tx - 8, -36, 15, 36);
      // Conical royal blue turret roof
      ctx.fillStyle = roofColor;
      ctx.beginPath();
      ctx.moveTo(tx - 11, -35);
      ctx.lineTo(tx, -52);
      ctx.lineTo(tx + 11, -35);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Tall Central Keep Tower
    ctx.fillStyle = wallColor;
    ctx.fillRect(-18, -46, 36, 44);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-18, -46, 36, 44);

    // Pitched main keep roof
    ctx.fillStyle = roofColor;
    ctx.beginPath();
    ctx.moveTo(-23, -44);
    ctx.lineTo(0, -66);
    ctx.lineTo(23, -44);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glowing hearth window & oak portcullis gate
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(-5, -34, 10, 10);
    ctx.fillStyle = '#3B1E08';
    ctx.beginPath();
    ctx.arc(0, -3, 9, Math.PI, 0);
    ctx.lineTo(9, 10);
    ctx.lineTo(-9, 10);
    ctx.closePath();
    ctx.fill();

    // Golden Crown emblem on Grand Citadel
    if (isGrand) {
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-8, -68);
      ctx.lineTo(-5, -76);
      ctx.lineTo(0, -71);
      ctx.lineTo(5, -76);
      ctx.lineTo(8, -68);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Fluttering Royal Flag on top
  drawRoyalPennant(ctx, 0, level <= 1 ? -40 : -60, elapsed, '#2563EB');

  // Level badge pill on Stronghold
  ctx.fillStyle = '#0F172A';
  roundRectPath(ctx, -22, -16, 44, 14, 7);
  ctx.fill();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  drawOutlinedText(ctx, `TC LV.${level}`, 0, -9, {
    font: '900 9px system-ui',
    fill: '#FEF08A',
    stroke: '#0F172A',
    strokeWidth: 2,
  });

  // Compact Base HP bar right beneath castle if damaged
  if (hp < maxHp) {
    const ratio = Math.max(0, hp / Math.max(1, maxHp));
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    roundRectPath(ctx, -28, 12, 56, 7, 3);
    ctx.fill();
    ctx.fillStyle = ratio > 0.8 ? '#22C55E' : ratio > 0.4 ? '#F59E0B' : '#EF4444';
    roundRectPath(ctx, -27, 13, 54 * ratio, 5, 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawPlot(
  ctx: CanvasRenderingContext2D,
  plot: PlotRuntime,
  canAfford: boolean,
  standingOn: boolean,
  elapsed: number
): void {
  ctx.save();
  ctx.translate(plot.x, plot.y);

  // Subtle firing range preview when Governor stands on a built tower
  if (standingOn && plot.category === 'tower' && plot.level > 0) {
    const range = getTowerVisualRange(plot);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.09)';
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, range, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Ground pad ring (for building or upgrading)
  const maxLv = plot.category === 'tower' ? 4 : plot.category === 'altar' ? 1 : 3;
  if (plot.level < maxLv && plot.nextCost > 0) {
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.5 + plot.x);
    ctx.fillStyle = standingOn
      ? 'rgba(250, 204, 21, 0.36)'
      : canAfford
        ? `rgba(255, 255, 255, ${0.18 + pulse * 0.14})`
        : 'rgba(15, 23, 42, 0.28)';
    ctx.strokeStyle = standingOn
      ? '#FACC15'
      : canAfford
        ? '#FEF08A'
        : 'rgba(255,255,255,0.42)';
    ctx.lineWidth = standingOn ? 3 : 2;
    ctx.beginPath();
    ctx.ellipse(0, 4, 24, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Coin-pour circular progress meter
    const ratio = Math.min(1, plot.investedGold / Math.max(1, plot.nextCost));
    if (ratio > 0) {
      ctx.strokeStyle = '#22C55E';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 4, 24, 15, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();
    }
  }

  // Squash/stretch build pop
  const bScale = plot.buildBounce > 0 ? 1 + Math.sin(plot.buildBounce * Math.PI) * 0.24 : 1;
  ctx.save();
  ctx.scale(bScale, 2 - bScale);

  if (plot.level === 0) {
    // EMPTY BLUEPRINT PLOT (stylized wooden sign & foundation)
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 5, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4 corner stakes
    ctx.fillStyle = '#92400E';
    for (const [sx, sy] of [
      [-14, -4],
      [14, -4],
      [-14, 10],
      [14, 10],
    ]) {
      ctx.fillRect(sx - 2, sy - 6, 4, 8);
    }

    // Center blueprint emblem (crisp vector silhouette, no emoji)
    ctx.fillStyle = canAfford ? '#FEF08A' : '#E2E8F0';
    if (plot.category === 'tower') {
      // Mini castle turret icon
      ctx.fillRect(-7, -7, 14, 13);
      ctx.fillRect(-9, -11, 5, 5);
      ctx.fillRect(-2.5, -11, 5, 5);
      ctx.fillRect(4, -11, 5, 5);
    } else if (plot.category === 'barracks') {
      // Shield icon
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(9, -6);
      ctx.lineTo(7, 4);
      ctx.lineTo(0, 9);
      ctx.lineTo(-7, 4);
      ctx.lineTo(-9, -6);
      ctx.closePath();
      ctx.fill();
    } else if (plot.category === 'mine') {
      // Gold ore crystal
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(9, -2);
      ctx.lineTo(5, 7);
      ctx.lineTo(-5, 7);
      ctx.lineTo(-9, -2);
      ctx.closePath();
      ctx.fill();
    } else if (plot.category === 'altar') {
      ctx.fillStyle = plot.altarKind === 'frost' ? '#38BDF8' : '#FB923C';
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 9);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
    }
  } else if (plot.category === 'tower') {
    if (plot.towerBranch === 'cannon') {
      drawCannonTower(ctx, plot, elapsed);
    } else {
      drawArrowTower(ctx, plot, elapsed);
    }
  } else if (plot.category === 'barracks') {
    drawBarracksBuilding(ctx, plot, elapsed);
  } else if (plot.category === 'mine') {
    drawGoldMineBuilding(ctx, plot, elapsed);
  } else if (plot.category === 'altar') {
    drawAltarBuilding(ctx, plot, elapsed);
  }

  ctx.restore();

  // Alchemist poison-slow debuff aura on tower
  if (plot.slowedTimer > 0) {
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -12, 22 + Math.sin(elapsed * 8) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Level stars & remaining cost tag below plot
  if (plot.level > 0) {
    const starCount = plot.level;
    const starY = -36 - (plot.level >= 3 ? 6 : 0);
    for (let i = 0; i < starCount; i++) {
      const sx = (i - (starCount - 1) / 2) * 8;
      ctx.fillStyle = plot.level === 4 ? '#38BDF8' : '#FACC15';
      ctx.beginPath();
      ctx.arc(sx, starY, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  if (plot.level < maxLv && plot.nextCost > 0) {
    const rem = Math.max(0, plot.nextCost - plot.investedGold);
    const label =
      plot.level === 0
        ? plot.category === 'tower'
          ? `TOWER ${rem}`
          : plot.category === 'barracks'
            ? `TROOPS ${rem}`
            : plot.category === 'mine'
              ? `MINE ${rem}`
              : plot.altarKind === 'frost'
                ? `FROST ${rem}`
                : `FLAME ${rem}`
        : plot.level === 3 && plot.category === 'tower'
          ? `SPEC ${rem}`
          : `UPG ${rem}`;
    drawCostBadge(ctx, 0, 22, rem, label, canAfford);
  }

  ctx.restore();
}

function getTowerVisualRange(plot: PlotRuntime): number {
  if (plot.towerBranch === 'cannon') {
    return 118 + plot.level * 12;
  }
  if (plot.towerSpec === 'musketeer') return 188;
  return 136 + plot.level * 14;
}

function drawArrowTower(ctx: CanvasRenderingContext2D, plot: PlotRuntime, elapsed: number): void {
  const lv = plot.level;
  const spec = plot.towerSpec;

  // Drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.26)';
  ctx.beginPath();
  ctx.ellipse(0, 7, 20, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Base tower shaft (wood at lv1, stone at lv2+)
  const stone = lv >= 2;
  ctx.fillStyle = stone ? '#94A3B8' : '#925B2F';
  ctx.beginPath();
  ctx.moveTo(-13, 6);
  ctx.lineTo(-10, -22);
  ctx.lineTo(10, -22);
  ctx.lineTo(13, 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Light left facet for 3D depth
  ctx.fillStyle = stone ? '#CBD5E1' : '#B4763E';
  ctx.beginPath();
  ctx.moveTo(-12, 5);
  ctx.lineTo(-9.5, -21);
  ctx.lineTo(0, -21);
  ctx.lineTo(-1, 5);
  ctx.closePath();
  ctx.fill();

  // Battlement balcony
  ctx.fillStyle = stone ? '#64748B' : '#78350F';
  roundRectPath(ctx, -16, -26, 32, 8, 3);
  ctx.fill();
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Miniature Royal Archer / Musketeer on top!
  ctx.save();
  ctx.translate(0, -28);
  // Cloak & hood
  ctx.fillStyle = spec === 'ranger' ? '#16A34A' : spec === 'musketeer' ? '#D97706' : '#2563EB';
  ctx.beginPath();
  ctx.arc(0, -3, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.arc(0, -8, 3.8, 0, Math.PI * 2);
  ctx.fill();

  // Rotating bow or musket barrel
  ctx.rotate(plot.aimAngle);
  const kick = plot.recoil * 4;
  if (spec === 'musketeer') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(-2 - kick, -2, 16, 4);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(10 - kick, -2.5, 4, 5);
  } else {
    ctx.strokeStyle = spec === 'ranger' ? '#4ADE80' : '#F59E0B';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(4 - kick, 0, 7, -1.1, 1.1);
    ctx.stroke();
  }
  ctx.restore();

  // Pitched roof canopy on Lv3+
  if (lv >= 3) {
    ctx.fillStyle = spec === 'ranger' ? '#15803D' : spec === 'musketeer' ? '#B45309' : '#1D4ED8';
    ctx.beginPath();
    ctx.moveTo(-17, -34);
    ctx.lineTo(0, -48 - Math.sin(elapsed * 2) * 0.5);
    ctx.lineTo(17, -34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

function drawCannonTower(ctx: CanvasRenderingContext2D, plot: PlotRuntime, elapsed: number): void {
  const lv = plot.level;
  const spec = plot.towerSpec;

  // Drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 7, 22, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Heavy octagonal bastion base
  const baseCol = spec === 'frost' ? '#7DD3FC' : spec === 'blazing' ? '#7F1D1D' : '#64748B';
  const topCol = spec === 'frost' ? '#BAE6FD' : spec === 'blazing' ? '#DC2626' : '#94A3B8';
  ctx.fillStyle = baseCol;
  roundRectPath(ctx, -17, -16, 34, 24, 6);
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Upper turret deck
  ctx.fillStyle = topCol;
  ctx.beginPath();
  ctx.ellipse(0, -16, 16, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rotating iron/brass cannon barrel
  ctx.save();
  ctx.translate(0, -18);
  ctx.rotate(plot.aimAngle);
  const kick = plot.recoil * 5;
  ctx.fillStyle = spec === 'frost' ? '#0284C7' : spec === 'blazing' ? '#292524' : '#1E293B';
  roundRectPath(ctx, -7 - kick, -5.5, 22, 11, 3);
  ctx.fill();
  // Brass / glowing muzzle bands
  ctx.fillStyle =
    spec === 'frost'
      ? '#E0F2FE'
      : spec === 'blazing'
        ? `rgba(251, 146, 60, ${0.7 + 0.3 * Math.sin(elapsed * 10)})`
        : '#F59E0B';
  ctx.fillRect(10 - kick, -6, 4.5, 12);
  ctx.fillRect(-4 - kick, -5.5, 3, 11);
  ctx.restore();

  // Stacked cannonballs next to base
  if (lv >= 2) {
    ctx.fillStyle = spec === 'frost' ? '#38BDF8' : '#1E293B';
    ctx.beginPath();
    ctx.arc(-11, 4, 3.2, 0, Math.PI * 2);
    ctx.arc(-6, 4, 3.2, 0, Math.PI * 2);
    ctx.arc(-8.5, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBarracksBuilding(ctx: CanvasRenderingContext2D, plot: PlotRuntime, elapsed: number): void {
  const isCav = plot.barracksBranch === 'cavalry';
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 7, 22, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pavilion tent base
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(-16, -12, 32, 18);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-16, -12, 32, 18);

  // Striped Medieval Tent Canopy
  const stripe = isCav ? '#7C3AED' : '#2563EB';
  ctx.fillStyle = stripe;
  ctx.beginPath();
  ctx.moveTo(-20, -10);
  ctx.lineTo(0, -30);
  ctx.lineTo(20, -10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.moveTo(-8, -10);
  ctx.lineTo(0, -30);
  ctx.lineTo(8, -10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-20, -10);
  ctx.lineTo(0, -30);
  ctx.lineTo(20, -10);
  ctx.closePath();
  ctx.stroke();

  // Doorway
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.moveTo(-6, 6);
  ctx.lineTo(0, -6);
  ctx.lineTo(6, 6);
  ctx.closePath();
  ctx.fill();

  // Emblem pennant on peak
  drawRoyalPennant(ctx, 0, -28, elapsed, stripe);
}

function drawGoldMineBuilding(ctx: CanvasRenderingContext2D, plot: PlotRuntime, elapsed: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 7, 23, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rocky hillside mound
  ctx.fillStyle = '#78716C';
  ctx.beginPath();
  ctx.arc(0, 2, 19, Math.PI, 0);
  ctx.lineTo(19, 6);
  ctx.lineTo(-19, 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#292524';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Timber mine shaft entrance
  ctx.fillStyle = '#1C1917';
  ctx.fillRect(-9, -8, 18, 14);
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 3;
  ctx.strokeRect(-10, -9, 20, 15);

  // Gleaming animated gold nuggets!
  const glint = 0.65 + 0.35 * Math.sin(elapsed * 6);
  ctx.fillStyle = `rgba(250, 204, 21, ${glint})`;
  ctx.beginPath();
  ctx.arc(-11, -9, 3.5, 0, Math.PI * 2);
  ctx.arc(11, -6, 4, 0, Math.PI * 2);
  ctx.arc(0, 3, 4.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawAltarBuilding(ctx: CanvasRenderingContext2D, plot: PlotRuntime, elapsed: number): void {
  const isFrost = plot.altarKind === 'frost';
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 20, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stone altar plinth
  ctx.fillStyle = '#475569';
  roundRectPath(ctx, -14, -8, 28, 14, 4);
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Hovering elemental crystal/flame
  const bob = Math.sin(elapsed * 4.5) * 3;
  ctx.fillStyle = isFrost ? '#38BDF8' : '#F97316';
  ctx.beginPath();
  ctx.moveTo(0, -28 + bob);
  ctx.lineTo(10, -14 + bob);
  ctx.lineTo(0, -4 + bob);
  ctx.lineTo(-10, -14 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = isFrost ? '#E0F2FE' : '#FEF08A';
  ctx.beginPath();
  ctx.arc(0, -15 + bob, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawCostBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  _rem: number,
  text: string,
  canAfford: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  const w = Math.max(54, text.length * 6.4 + 14);
  ctx.fillStyle = canAfford ? 'rgba(15, 23, 42, 0.9)' : 'rgba(15, 23, 42, 0.68)';
  roundRectPath(ctx, -w / 2, -8, w, 16, 8);
  ctx.fill();
  ctx.strokeStyle = canAfford ? '#FACC15' : '#64748B';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Mini gold coin dot
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(-w / 2 + 8, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  drawOutlinedText(ctx, text, 5, 0.5, {
    font: '900 8.5px system-ui',
    fill: canAfford ? '#FEF08A' : '#CBD5E1',
    stroke: '#0F172A',
    strokeWidth: 2,
  });
  ctx.restore();
}

// ============================================================
// 3. GOVERNOR, HEROES, SOLDIERS & REBEL UNITS (ZERO EMOJIS!)
// ============================================================

export function drawAmbientWeather(
  ctx: CanvasRenderingContext2D,
  chapter: ChapterDef,
  elapsed: number
): void {
  ctx.save();
  const isSnow = Boolean(chapter.biome.snowCap);
  const isAutumn = chapter.biome.treeTop === '#D97706';
  const isCanyon = chapter.biome.grassTop === '#C2854B' || chapter.id === 10;

  for (let i = 0; i < 18; i++) {
    const seed = i * 97.3 + chapter.id * 19;
    const speedY = isSnow ? 26 : isCanyon ? -22 : 16;
    const x = ((seed * 3.1 + Math.sin(elapsed * 1.4 + i) * 18 + elapsed * (isSnow ? 12 : 9)) % (GAME_W + 20)) - 10;
    const rawY = (seed * 7.7 + elapsed * speedY) % (GAME_H - 120);
    const y = (rawY < 0 ? rawY + (GAME_H - 120) : rawY) + 92;

    if (isSnow) {
      ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
      ctx.beginPath();
      ctx.arc(x, y, 1.8 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    } else if (isCanyon) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(251, 146, 60, 0.65)' : 'rgba(250, 204, 21, 0.55)';
      ctx.beginPath();
      ctx.arc(x, y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (isAutumn) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(245, 158, 11, 0.72)' : 'rgba(234, 88, 12, 0.68)';
      ctx.beginPath();
      ctx.ellipse(x, y, 3.2, 1.6, elapsed * 2 + i, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(254, 249, 195, 0.48)';
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawGovernor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facingX: number,
  facingY: number,
  moving: boolean,
  hp: number,
  maxHp: number,
  rapidActive: boolean,
  skin: UnitSkinPalette,
  elapsed: number,
  respawnTimer: number,
  trail?: TrailSkinPalette,
  custom?: HeroCustomizationLoadout,
  emoteTimer = 0
): void {
  if (respawnTimer > 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    drawOutlinedText(ctx, `${respawnTimer.toFixed(1)}s`, 0, 1, {
      font: '900 10px system-ui',
      fill: '#FACC15',
      stroke: '#0F172A',
      strokeWidth: 2.5,
    });
    ctx.restore();
    return;
  }

  drawCustomGovernorSprite(ctx, {
    x,
    y,
    scale: 1,
    facingX,
    facingY,
    moving,
    elapsed,
    skin,
    trail,
    custom,
    rapidActive,
    emoteIcon: custom?.emote.icon ?? '👑',
    emoteShout: custom?.emote.shout ?? 'FOR THE CROWN!',
    emoteAlpha: Math.min(1, emoteTimer),
  });

  // Governor HP bar above crown (essential for Governor Tank Trick!)
  if (hp < maxHp) {
    const r = Math.max(0, hp / Math.max(1, maxHp));
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    roundRectPath(ctx, x - 16, y - 34, 32, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = r > 0.45 ? '#22C55E' : '#EF4444';
    roundRectPath(ctx, x - 15, y - 33, 30 * r, 3, 1.5);
    ctx.fill();
  }
}

export function drawHeroUnit(ctx: CanvasRenderingContext2D, h: HeroUnit, elapsed: number): void {
  const def = HERO_DEFS[h.id];
  if (h.respawnTimer > 0) return;
  const bob = Math.abs(Math.sin(h.walkPhase)) * 2.5;

  ctx.save();
  ctx.translate(h.x, h.y);

  // Hero golden aura ring
  ctx.strokeStyle = def.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 6, 13, 7, 0, 0, Math.PI * 2);
  ctx.stroke();

  if (h.castFlash > 0) {
    ctx.fillStyle = `${def.accent}44`;
    ctx.beginPath();
    ctx.arc(0, -4, 24 * (1 - h.castFlash * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(0, -bob);
  // Cloak + Armor body
  ctx.fillStyle = h.hitFlash > 0 ? '#FFFFFF' : def.cloak;
  roundRectPath(ctx, -7, -11, 14, 14, 4);
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Head
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.arc(0, -15, 5, 0, Math.PI * 2);
  ctx.fill();

  // Class signature gear
  if (h.id === 'howard') {
    // Giant Steel Kite Shield
    ctx.fillStyle = '#3B82F6';
    ctx.beginPath();
    ctx.moveTo(6, -12);
    ctx.lineTo(13, -9);
    ctx.lineTo(12, 2);
    ctx.lineTo(6, 5);
    ctx.lineTo(2, 1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  } else if (h.id === 'quinn') {
    // Emerald Hood & Bow
    ctx.fillStyle = '#15803D';
    ctx.beginPath();
    ctx.arc(0, -16, 5.5, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#4ADE80';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(7, -6, 7, -1.1, 1.1);
    ctx.stroke();
  } else if (h.id === 'gordon') {
    // Glowing Emerald Healing Lantern
    const glow = 0.65 + 0.35 * Math.sin(elapsed * 7);
    ctx.fillStyle = `rgba(52, 211, 153, ${glow})`;
    ctx.beginPath();
    ctx.arc(9, -6, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(7.5, -7, 3, 2);
    ctx.fillRect(8.5, -8, 1, 4);
  } else if (h.id === 'chenko') {
    // Purple Plumed Helm & Long Lance
    ctx.strokeStyle = '#E9D5FF';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.lineTo(14, -14);
    ctx.stroke();
  }

  // Name & HP bar
  drawOutlinedText(ctx, def.name.toUpperCase(), 0, -25, {
    font: '900 8px system-ui',
    fill: '#FEF08A',
    stroke: '#0F172A',
    strokeWidth: 2,
  });

  if (h.hp < h.maxHp) {
    const r = Math.max(0, h.hp / h.maxHp);
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.fillRect(-12, 9, 24, 3.5);
    ctx.fillStyle = '#22C55E';
    ctx.fillRect(-12, 9, 24 * r, 3.5);
  }
  ctx.restore();
}

export function drawAllyUnit(ctx: CanvasRenderingContext2D, u: AllyUnit): void {
  const bob = Math.abs(Math.sin(u.walkPhase)) * 2;
  ctx.save();
  ctx.translate(u.x, u.y);

  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 5, 8, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, -bob);
  if (u.kind === 'cavalry') {
    // Mini brown steed + purple/blue lancer
    ctx.fillStyle = '#92400E';
    ctx.beginPath();
    ctx.ellipse(0, 1, 8, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = u.hitFlash > 0 ? '#FFFFFF' : '#7C3AED';
    roundRectPath(ctx, -4, -9, 8, 9, 3);
    ctx.fill();
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.arc(0, -12, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Blue Shield Infantry Footman
    ctx.fillStyle = u.hitFlash > 0 ? '#FFFFFF' : '#2563EB';
    roundRectPath(ctx, -5, -7, 10, 10, 3);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    // Steel helm
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.arc(0, -10, 4, 0, Math.PI * 2);
    ctx.fill();
    // Round kite shield
    ctx.fillStyle = '#60A5FA';
    ctx.beginPath();
    ctx.arc(5, -2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1E3A8A';
    ctx.stroke();
  }

  if (u.hp < u.maxHp) {
    const r = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = 'rgba(15,23,42,0.8)';
    ctx.fillRect(-8, 7, 16, 2.5);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(-8, 7, 16 * r, 2.5);
  }
  ctx.restore();
}

export function drawRebelUnit(ctx: CanvasRenderingContext2D, r: RebelUnit, elapsed: number): void {
  const stats = REBEL_STATS[r.kind];
  const bob = Math.abs(Math.sin(r.walkPhase)) * (r.flying ? 4 : 2.2);
  const flyLift = r.flying ? 18 + Math.sin(elapsed * 7 + r.id) * 4 : 0;

  ctx.save();
  ctx.translate(r.x, r.y);

  // Ground drop shadow (clearly separates Airborne flyers from ground units!)
  ctx.fillStyle = r.flying ? 'rgba(0,0,0,0.22)' : 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 6, r.r * 0.9, r.r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, -bob - flyLift);

  const bodyFill =
    r.hitFlash > 0
      ? '#FFFFFF'
      : r.slowTimer > 0
        ? '#38BDF8'
        : stats.accent;

  if (r.kind === 'airborne') {
    // Winged Bat Rider!
    const flap = Math.sin(elapsed * 18 + r.id) * 8;
    ctx.fillStyle = r.hitFlash > 0 ? '#FFFFFF' : '#581C87';
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(-16, -8 + flap);
    ctx.lineTo(-10, 4);
    ctx.lineTo(0, 0);
    ctx.lineTo(10, 4);
    ctx.lineTo(16, -8 + flap);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = bodyFill;
    ctx.beginPath();
    ctx.arc(0, -2, 6, 0, Math.PI * 2);
    ctx.fill();
    // Glowing yellow eyes
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(-3, -4, 2, 2);
    ctx.fillRect(1, -4, 2, 2);
  } else if (r.kind === 'wolf') {
    // Fast Timber Wolf
    ctx.fillStyle = bodyFill;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(8 * r.facing, -3, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(9 * r.facing, -4, 2, 2);
  } else if (r.kind === 'cavalry') {
    // Red Rebel Cavalry
    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.ellipse(0, 1, 11, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bodyFill;
    roundRectPath(ctx, -5, -11, 10, 10, 3);
    ctx.fill();
    ctx.fillStyle = '#FCA5A5';
    ctx.beginPath();
    ctx.arc(0, -14, 4, 0, Math.PI * 2);
    ctx.fill();
    // Crimson lance
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, -5);
    ctx.lineTo(14 * r.facing, -8);
    ctx.stroke();
  } else if (r.kind === 'ram') {
    // Wheeled Covered Wooden Battering Ram
    ctx.fillStyle = '#451A03';
    ctx.beginPath();
    ctx.arc(-9, 5, 4, 0, Math.PI * 2);
    ctx.arc(9, 5, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = r.hitFlash > 0 ? '#FFFFFF' : '#92400E';
    ctx.beginPath();
    ctx.moveTo(-16, 4);
    ctx.lineTo(-10, -12);
    ctx.lineTo(10, -12);
    ctx.lineTo(16, 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1C1917';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Iron ram head
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(-5, 0, 10, 6);
  } else if (r.kind === 'catapult') {
    // Wheeled Siege Catapult
    ctx.fillStyle = '#78350F';
    ctx.fillRect(-13, -4, 26, 9);
    ctx.fillStyle = '#1C1917';
    ctx.beginPath();
    ctx.arc(-9, 5, 4.5, 0, Math.PI * 2);
    ctx.arc(9, 5, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // Throwing arm + glowing firestone
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(0, -16);
    ctx.stroke();
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(0, -17, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (stats.isBoss) {
    // GIANT REBEL BOSS SILHOUETTE
    const sc = 1.25;
    ctx.save();
    ctx.scale(sc, sc);
    // Dark spiked armor cloak
    ctx.fillStyle = bodyFill;
    roundRectPath(ctx, -11, -15, 22, 20, 6);
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Boss Head + Horns / Crown
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(0, -19, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    // Horned warhelm
    ctx.beginPath();
    ctx.moveTo(-7, -21);
    ctx.lineTo(-12, -29);
    ctx.lineTo(-4, -24);
    ctx.moveTo(7, -21);
    ctx.lineTo(12, -29);
    ctx.lineTo(4, -24);
    ctx.fill();
    // Glowing eyes
    ctx.fillStyle = stats.bossSkill === 'alchemist' ? '#E879F9' : '#EF4444';
    ctx.fillRect(-4, -20, 3, 2);
    ctx.fillRect(1, -20, 3, 2);
    ctx.restore();
  } else {
    // Rebel Vanguard / Spearthrower
    ctx.fillStyle = bodyFill;
    roundRectPath(ctx, -6, -9, 12, 12, 3);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Head + Red bandana
    ctx.fillStyle = '#FDBA74';
    ctx.beginPath();
    ctx.arc(0, -12, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#991B1B';
    ctx.fillRect(-4.5, -15, 9, 3);
    // Axe or Spear
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(6, -2);
    ctx.lineTo(10, -13);
    ctx.stroke();
  }

  // Burn flames / Stun stars
  if (r.burnTimer > 0) {
    ctx.fillStyle = 'rgba(251, 146, 60, 0.85)';
    ctx.beginPath();
    ctx.arc(Math.sin(elapsed * 20) * 3, -10, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (r.stunTimer > 0) {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, -20, 8, 3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Unit HP Bar
  if (r.hp < r.maxHp || stats.isBoss) {
    const bw = stats.isBoss ? 38 : 18;
    const by = stats.isBoss ? -38 : -20;
    const ratio = Math.max(0, r.hp / r.maxHp);
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.fillRect(-bw / 2, by, bw, 4);
    ctx.fillStyle = stats.isBoss ? '#F59E0B' : '#EF4444';
    ctx.fillRect(-bw / 2, by, bw * ratio, 4);
  }

  ctx.restore();
}

// ============================================================
// 4. COINS, PROJECTILES & VFX
// ============================================================

export function drawGroundCoin(ctx: CanvasRenderingContext2D, c: GroundCoin, elapsed: number): void {
  const bob = Math.sin(elapsed * 6 + c.id) * 1.8;
  ctx.save();
  ctx.translate(c.x, c.y + bob);
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 5 - bob, 7, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Stacked gold coins look!
  ctx.fillStyle = '#B45309';
  ctx.beginPath();
  ctx.ellipse(0, 1.5, 6.5, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.ellipse(0, -1, 6.5, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

export function drawCoinArc(ctx: CanvasRenderingContext2D, arc: CoinArc): void {
  const t = arc.t;
  const x = arc.sx + (arc.tx - arc.sx) * t;
  const y = arc.sy + (arc.ty - arc.sy) * t - Math.sin(t * Math.PI) * 34;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

export function drawProjectile(ctx: CanvasRenderingContext2D, p: KsProjectile): void {
  ctx.save();
  const ang = Math.atan2(p.vy, p.vx);
  ctx.translate(p.x, p.y);
  ctx.rotate(ang);

  if (p.kind === 'cannon' || p.kind === 'blazing' || p.kind === 'frost' || p.kind === 'boulder') {
    const r = p.kind === 'boulder' ? 6.5 : 5;
    ctx.fillStyle =
      p.kind === 'frost'
        ? '#38BDF8'
        : p.kind === 'blazing'
          ? '#F97316'
          : p.kind === 'boulder'
            ? '#78716C'
            : '#1E293B';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    if (p.kind === 'blazing' || p.kind === 'frost') {
      ctx.fillStyle = p.kind === 'frost' ? '#E0F2FE' : '#FEF08A';
      ctx.beginPath();
      ctx.arc(-4, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (p.kind === 'flask') {
    ctx.fillStyle = '#A855F7';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F0ABFC';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (p.kind === 'musket') {
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(-10, -2, 16, 4);
  } else {
    // Feathered arrow / javelin / spear
    ctx.strokeStyle = p.fromEnemy ? '#FCA5A5' : p.kind === 'javelin' ? '#E9D5FF' : '#FEF08A';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(6, 0);
    ctx.stroke();
    ctx.fillStyle = p.fromEnemy ? '#EF4444' : '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(3, -3);
    ctx.lineTo(3, 3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawMeteorAndShockwaves(
  ctx: CanvasRenderingContext2D,
  meteors: MeteorVfx[],
  waves: ShockwaveVfx[]
): void {
  for (const w of waves) {
    ctx.save();
    ctx.strokeStyle = w.color;
    ctx.globalAlpha = Math.max(0, w.alpha);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const m of meteors) {
    const isFrost = m.kind === 'frost';
    // Target warning reticle on ground
    ctx.save();
    ctx.strokeStyle = isFrost ? '#38BDF8' : '#F97316';
    ctx.fillStyle = isFrost ? 'rgba(56,189,248,0.18)' : 'rgba(249,115,22,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(m.tx, m.ty, 36 * (0.4 + 0.6 * m.t), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Falling comet/shard
    const curX = m.tx + (1 - m.t) * 60;
    const curY = m.ty - (1 - m.t) * 260;
    ctx.fillStyle = isFrost ? '#BAE6FD' : '#FEF08A';
    ctx.beginPath();
    ctx.arc(curX, curY, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isFrost ? '#0284C7' : '#EA580C';
    ctx.beginPath();
    ctx.arc(curX, curY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ============================================================
// 5. AUTHENTIC KINGSHOT TOP HUD (y >= 38) + 3-CHEST BAR + BOTTOM SKILLS
// ============================================================

export function drawKingshotHud(ctx: CanvasRenderingContext2D, hud: RenderHudInfo): void {
  // Keep top HUD strictly below .game-badge-float (y >= 38) — ZERO OVERLAP!

  // Left Pill: Gold Counter
  drawGlossyPill(ctx, 10, 38, 102, 26, '#92400E', '#D97706');
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(24, 51, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawOutlinedText(ctx, `${hud.gold}`, 66, 52, {
    font: '900 13px system-ui',
    fill: '#FEF9C3',
    stroke: '#451A03',
    strokeWidth: 2.5,
  });

  // Center Pill: Wave Progress
  drawGlossyPill(ctx, 118, 38, 162, 26, '#1E293B', '#334155');
  const waveText = hud.inWave
    ? `WAVE ${hud.waveIdx + 1}/${hud.totalWaves}`
    : `NEXT WAVE ${Math.ceil(hud.betweenWaveTimer)}s`;
  drawOutlinedText(ctx, waveText, 199, 52, {
    font: '900 11.5px system-ui',
    fill: hud.inWave ? '#FDE047' : '#38BDF8',
    stroke: '#0F172A',
    strokeWidth: 2.5,
  });

  // Right Pill: Threat Counter Badge (Airborne Alert!)
  drawGlossyPill(
    ctx,
    286,
    38,
    124,
    26,
    hud.chapter.hasAirborne ? '#581C87' : '#7F1D1D',
    hud.chapter.hasAirborne ? '#9333EA' : '#DC2626'
  );
  drawOutlinedText(ctx, hud.chapter.hasAirborne ? 'AIR + GROUND' : 'GROUND RAID', 348, 52, {
    font: '900 9.5px system-ui',
    fill: '#FFFFFF',
    stroke: '#0F172A',
    strokeWidth: 2,
  });

  // Stronghold HP Bar + 3 Challenge Reward Chest Markers (Win / 40% / 80%) at y=68..88
  const barX = 14;
  const barY = 70;
  const barW = GAME_W - 28;
  const barH = 16;
  const hpRatio = Math.max(0, Math.min(1, hud.baseHp / Math.max(1, hud.baseMaxHp)));

  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  roundRectPath(ctx, barX, barY, barW, barH, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  const hpGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  if (hpRatio >= 0.8) {
    hpGrad.addColorStop(0, '#16A34A');
    hpGrad.addColorStop(1, '#4ADE80');
  } else if (hpRatio >= 0.4) {
    hpGrad.addColorStop(0, '#D97706');
    hpGrad.addColorStop(1, '#FACC15');
  } else {
    hpGrad.addColorStop(0, '#991B1B');
    hpGrad.addColorStop(1, '#EF4444');
  }
  ctx.fillStyle = hpGrad;
  roundRectPath(ctx, barX + 2, barY + 2, Math.max(0, (barW - 4) * hpRatio), barH - 4, 6);
  ctx.fill();

  // 3 Challenge Chest threshold ticks (0%, 40%, 80%)
  for (const [pct, label] of [
    [0.4, '40%'],
    [0.8, '80%'],
  ] as const) {
    const tx = barX + barW * pct;
    const earned = hpRatio >= pct;
    ctx.strokeStyle = earned ? '#FEF08A' : 'rgba(148,163,184,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx, barY);
    ctx.lineTo(tx, barY + barH);
    ctx.stroke();

    // Mini Treasure Chest icon sitting cleanly on tick mark without overlapping center text
    ctx.fillStyle = earned ? '#F59E0B' : '#475569';
    roundRectPath(ctx, tx - 5.5, barY - 7, 11, 8, 2);
    ctx.fill();
    ctx.strokeStyle = earned ? '#FEF08A' : '#94A3B8';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(tx - 1, barY - 4, 2, 2.5);
    void label;
  }

  drawOutlinedText(
    ctx,
    `BASE ${Math.ceil(hud.baseHp)}/${hud.baseMaxHp} (${Math.round(hpRatio * 100)}%)`,
    GAME_W / 2,
    barY + 9,
    {
      font: '900 9.5px system-ui',
      fill: '#FFFFFF',
      stroke: '#0F172A',
      strokeWidth: 2.6,
    }
  );

  // Interactive Clash Royale Battle Emote Rally Button at top-left (y=94)
  drawGlossyPill(
    ctx,
    EMOTE_BTN.x,
    EMOTE_BTN.y,
    EMOTE_BTN.w,
    EMOTE_BTN.h,
    hud.emoteMoraleActive ? '#15803D' : hud.emoteCd > 0 ? '#334155' : '#1D4ED8',
    hud.emoteMoraleActive ? '#22C55E' : hud.emoteCd > 0 ? '#475569' : '#3B82F6'
  );
  drawOutlinedText(
    ctx,
    hud.emoteCd > 0 ? `${hud.emoteIcon} ${Math.ceil(hud.emoteCd)}s` : `${hud.emoteIcon} [E]`,
    EMOTE_BTN.x + EMOTE_BTN.w / 2,
    EMOTE_BTN.y + 15,
    {
      font: '900 10px system-ui',
      fill: '#FEF08A',
      stroke: '#0F172A',
      strokeWidth: 2.2,
    }
  );

  // Between-wave "CALL WAVE NOW (+GOLD)" button
  if (!hud.inWave && hud.waveIdx < hud.totalWaves) {
    drawGlossyPill(ctx, CALL_WAVE_BTN.x, CALL_WAVE_BTN.y, CALL_WAVE_BTN.w, CALL_WAVE_BTN.h, '#B45309', '#F59E0B');
    drawOutlinedText(ctx, 'CALL WAVE +10', CALL_WAVE_BTN.x + CALL_WAVE_BTN.w / 2, CALL_WAVE_BTN.y + 15, {
      font: '900 10px system-ui',
      fill: '#FFFBEB',
      stroke: '#451A03',
      strokeWidth: 2.2,
    });
  }

  // Active Boss HP Banner at y=94
  if (hud.hasBoss) {
    const b = hud.hasBoss;
    const stats = REBEL_STATS[b.kind];
    const bw = 240;
    const bx = (GAME_W - bw) / 2;
    const by = 94;
    ctx.fillStyle = 'rgba(15,23,42,0.88)';
    roundRectPath(ctx, bx, by, bw, 22, 8);
    ctx.fill();
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    const br = Math.max(0, b.hp / b.maxHp);
    ctx.fillStyle = '#DC2626';
    roundRectPath(ctx, bx + 2, by + 2, (bw - 4) * br, 18, 6);
    ctx.fill();
    drawOutlinedText(ctx, `${stats.name}  ${Math.ceil(b.hp)}`, GAME_W / 2, by + 11.5, {
      font: '900 10px system-ui',
      fill: '#FEF08A',
      stroke: '#0F172A',
      strokeWidth: 2.4,
    });
  }

  // Dramatic center announcement banner (Wave Start / Hero Recruited / Boss Incoming)
  if (hud.bannerTimer > 0 && hud.bannerText) {
    const a = Math.min(1, hud.bannerTimer * 2);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    roundRectPath(ctx, 48, 132, GAME_W - 96, 32, 12);
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2;
    ctx.stroke();
    drawOutlinedText(ctx, hud.bannerText, GAME_W / 2, 149, {
      font: '900 12px system-ui',
      fill: '#FEF08A',
      stroke: '#0F172A',
      strokeWidth: 3,
    });
    ctx.restore();
  }

  // Recruited Hero Squad Roster Pills right above bottom skill bar (y=642..664)
  if (hud.heroes.length > 0) {
    const pillW = 114;
    const gap = 8;
    const total = hud.heroes.length * pillW + (hud.heroes.length - 1) * gap;
    const sx = (GAME_W - total) / 2;
    hud.heroes.forEach((h, i) => {
      const def = HERO_DEFS[h.id];
      const px = sx + i * (pillW + gap);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      roundRectPath(ctx, px, 642, pillW, 22, 10);
      ctx.fill();
      ctx.strokeStyle = def.accent;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // HP mini bar inside pill
      const r = h.respawnTimer > 0 ? 0 : Math.max(0, h.hp / h.maxHp);
      ctx.fillStyle = `${def.accent}44`;
      roundRectPath(ctx, px + 2, 644, (pillW - 4) * r, 18, 8);
      ctx.fill();
      drawOutlinedText(
        ctx,
        h.respawnTimer > 0 ? `${def.name} ${h.respawnTimer.toFixed(0)}s` : `${def.name.toUpperCase()} • ${def.role.split(' ')[0]}`,
        px + pillW / 2,
        654,
        {
          font: '900 8.5px system-ui',
          fill: '#FFFFFF',
          stroke: '#0F172A',
          strokeWidth: 2,
        }
      );
    });
  }

  // Bottom 3 Kingshot Governor Active Skill Cards (y=672..730)
  drawSkillCard(
    ctx,
    SKILL_BTN_1,
    hud.rapidFireUnlocked ? 'MULTI-SHOT' : 'RAPID BOW',
    hud.rapidFireActive > 0 ? 'ACTIVE!' : hud.rapidFireCd > 0 ? `${Math.ceil(hud.rapidFireCd)}s` : 'READY [SPC]',
    hud.rapidFireActive > 0 ? 1 : 1 - hud.rapidFireCd / Math.max(1, hud.rapidFireMaxCd),
    '#D97706',
    '#F59E0B',
    hud.rapidFireActive > 0
  );

  drawSkillCard(
    ctx,
    SKILL_BTN_2,
    hud.stompUnlocked ? 'ROYAL STOMP' : 'WAR SLAM',
    hud.stompCd > 0 ? `${Math.ceil(hud.stompCd)}s` : 'READY [F]',
    1 - hud.stompCd / Math.max(1, hud.stompMaxCd),
    '#1D4ED8',
    '#3B82F6',
    false
  );

  const hasAltar = hud.altarKind !== null;
  const b3Title = hasAltar
    ? hud.altarKind === 'frost'
      ? 'FROZEN EARTH'
      : 'METEOR STRIKE'
    : `BARRAGE (${hud.barrageCount})`;
  const b3Ready = hasAltar ? hud.altarCd <= 0 : hud.barrageCount > 0;
  const b3Sub = hasAltar
    ? hud.altarCd > 0
      ? `${Math.ceil(hud.altarCd)}s`
      : 'READY [Q]'
    : hud.barrageCount > 0
      ? 'TAP / [Q]'
      : 'BUILD ALTAR';
  drawSkillCard(
    ctx,
    SKILL_BTN_3,
    b3Title,
    b3Sub,
    hasAltar ? 1 - hud.altarCd / Math.max(1, hud.altarMaxCd) : b3Ready ? 1 : 0.2,
    hud.altarKind === 'frost' ? '#0369A1' : '#B91C1C',
    hud.altarKind === 'frost' ? '#0EA5E9' : '#EF4444',
    false
  );
}

function drawSkillCard(
  ctx: CanvasRenderingContext2D,
  rect: { x: number; y: number; w: number; h: number },
  title: string,
  sub: string,
  chargeRatio: number,
  c1: string,
  c2: string,
  glow: boolean
): void {
  const ready = chargeRatio >= 0.99;
  ctx.save();
  ctx.fillStyle = '#0F172A';
  roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();

  // Fill bar
  const fillH = Math.max(0, Math.min(1, chargeRatio)) * (rect.h - 4);
  const grad = ctx.createLinearGradient(rect.x, rect.y + rect.h, rect.x, rect.y);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);
  ctx.save();
  roundRectPath(ctx, rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4, 10);
  ctx.clip();
  ctx.fillStyle = grad;
  ctx.globalAlpha = ready ? 0.92 : 0.35;
  ctx.fillRect(rect.x + 2, rect.y + rect.h - 2 - fillH, rect.w - 4, fillH);
  ctx.restore();

  ctx.strokeStyle = glow ? '#FEF08A' : ready ? '#FACC15' : '#475569';
  ctx.lineWidth = glow ? 3 : ready ? 2 : 1.4;
  roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.stroke();

  drawOutlinedText(ctx, title, rect.x + rect.w / 2, rect.y + 22, {
    font: '900 10.5px system-ui',
    fill: '#FFFFFF',
    stroke: '#0F172A',
    strokeWidth: 2.5,
  });
  drawOutlinedText(ctx, sub, rect.x + rect.w / 2, rect.y + 42, {
    font: '800 9.5px system-ui',
    fill: ready ? '#FEF08A' : '#CBD5E1',
    stroke: '#0F172A',
    strokeWidth: 2,
  });
  ctx.restore();
}

// ============================================================
// 6. AUTHENTIC KINGSHOT SELECT BUILDING / HERO / SPEC POPUP
// ============================================================

export function drawChoiceModal(ctx: CanvasRenderingContext2D, modal: ChoiceModalState): void {
  ctx.save();
  ctx.fillStyle = 'rgba(9, 14, 28, 0.72)';
  ctx.fillRect(0, 0, GAME_W, GAME_H);

  // Ornate royal header banner
  ctx.fillStyle = '#1E293B';
  roundRectPath(ctx, 28, 178, GAME_W - 56, 62, 16);
  ctx.fill();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  drawOutlinedText(ctx, modal.title, GAME_W / 2, 200, {
    font: '900 15px system-ui',
    fill: '#FEF08A',
    stroke: '#0F172A',
    strokeWidth: 3,
  });
  drawOutlinedText(ctx, modal.subtitle, GAME_W / 2, 224, {
    font: '700 10.5px system-ui',
    fill: '#CBD5E1',
    stroke: '#0F172A',
    strokeWidth: 2,
  });

  const rects = getChoiceCardRects(modal.options.length);
  modal.options.forEach((opt, idx) => {
    const r = rects[idx];
    // Card background
    const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    g.addColorStop(0, '#1E293B');
    g.addColorStop(1, '#0F172A');
    ctx.fillStyle = g;
    roundRectPath(ctx, r.x, r.y, r.w, r.h, 16);
    ctx.fill();
    ctx.strokeStyle = opt.accent;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Top tag pill
    ctx.fillStyle = opt.tagColor;
    roundRectPath(ctx, r.x + 12, r.y + 10, r.w - 24, 20, 10);
    ctx.fill();
    drawOutlinedText(ctx, opt.tag, r.x + r.w / 2, r.y + 20.5, {
      font: '900 9px system-ui',
      fill: '#FFFFFF',
      stroke: '#0F172A',
      strokeWidth: 2,
    });

    // Illustrated Vector Portrait / Tower Icon
    drawChoiceEmblem(ctx, r.x + r.w / 2, r.y + 68, opt.iconKind, opt.accent);

    // Title
    drawOutlinedText(ctx, opt.title, r.x + r.w / 2, r.y + 112, {
      font: '900 12px system-ui',
      fill: '#FFFFFF',
      stroke: '#0F172A',
      strokeWidth: 2.5,
    });

    // Crisp pixel-measured word-wrap (up to 3 lines strictly inside card width)
    ctx.font = modal.options.length === 3 ? '700 8.5px system-ui' : '700 9.5px system-ui';
    ctx.fillStyle = '#CBD5E1';
    ctx.textAlign = 'center';
    const maxTextW = r.w - 14;
    const words = opt.subtitle.split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width <= maxTextW) {
        cur = test;
      } else {
        if (cur) lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    const maxLines = lines.slice(0, 3);
    maxLines.forEach((line, li) => {
      ctx.fillText(line, r.x + r.w / 2, r.y + 129 + li * 11.5);
    });

    // Select button pill
    drawGlossyPill(ctx, r.x + 16, r.y + r.h - 36, r.w - 32, 26, '#15803D', '#22C55E');
    drawOutlinedText(ctx, `SELECT [${idx + 1}]`, r.x + r.w / 2, r.y + r.h - 22, {
      font: '900 10px system-ui',
      fill: '#FFFFFF',
      stroke: '#052E16',
      strokeWidth: 2,
    });
  });

  const keyHint =
    modal.options.length === 3
      ? 'Tap a card or press [1] / [2] / [3] to recruit!'
      : 'Tap a card or press [1] / [2] to deploy!';
  drawOutlinedText(ctx, keyHint, GAME_W / 2, 474, {
    font: '800 11px system-ui',
    fill: '#FEF08A',
    stroke: '#0F172A',
    strokeWidth: 2.5,
  });
  ctx.restore();
}

function drawChoiceEmblem(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: ChoiceOption['iconKind'],
  accent: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = `${accent}2A`;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  if (kind === 'arrow' || kind === 'ranger' || kind === 'musketeer' || kind === 'rapid_fire') {
    // Crossed bow / musket emblem
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-4, 0, 14, -1.1, 1.1);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(14, 0);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(9, -5);
    ctx.lineTo(9, 5);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'cannon' || kind === 'blazing' || kind === 'frost') {
    ctx.fillStyle = kind === 'frost' ? '#38BDF8' : kind === 'blazing' ? '#F97316' : '#CBD5E1';
    roundRectPath(ctx, -15, -7, 26, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(6, -8, 5, 16);
  } else if (kind === 'infantry' || kind === 'howard') {
    ctx.fillStyle = '#3B82F6';
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(13, -9);
    ctx.lineTo(10, 8);
    ctx.lineTo(0, 15);
    ctx.lineTo(-10, 8);
    ctx.lineTo(-13, -9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (kind === 'gordon' || kind === 'second_wind') {
    ctx.fillStyle = '#22C55E';
    ctx.fillRect(-5, -14, 10, 28);
    ctx.fillRect(-14, -5, 28, 10);
  } else {
    // Star/Lance crest (Quinn / Chenko / Cavalry / Stomp)
    ctx.fillStyle = accent;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rad = i % 2 === 0 ? 15 : 7;
      const a = (i * Math.PI) / 4 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
