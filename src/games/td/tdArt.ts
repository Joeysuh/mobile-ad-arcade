import type { UnitSkinPalette } from '../../engine/shop';
import type { EnemyKind, Point, TDMapDef, TowerKind } from './tdTypes';
import { roundRectPath } from '../../engine/draw';

export interface BtdTowerDrawOpts {
  skin: UnitSkinPalette;
  goldTemple: boolean;
  buffed: boolean;
  lockedHeat?: number; // 0..1 for inferno glow
}

export interface BtdEnemyDrawOpts {
  frozen: boolean;
  slowed: boolean;
  burning: boolean;
  hitFlash: boolean;
  facingX: number; // >= 0 right, < 0 left
}

// ============================================================================
// CONSTANTS & DETERMINISTIC HELPERS
// ============================================================================

const ARENA_X = 0;
const ARENA_Y = 54;
const ARENA_W = 420;
const ARENA_H = 520;
const INK = '#1E1B2E';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function distToSegment(px: number, py: number, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  if (l2 < 0.0001) return Math.hypot(px - a.x, py - a.y);
  let t = ((px - a.x) * dx + (py - a.y) * dy) / l2;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(px - projX, py - projY);
}

function minDistToPaths(px: number, py: number, paths: Point[][]): number {
  let best = 1e9;
  for (let p = 0; p < paths.length; p++) {
    const pts = paths[p];
    for (let i = 0; i < pts.length - 1; i++) {
      const d = distToSegment(px, py, pts[i], pts[i + 1]);
      if (d < best) best = d;
    }
  }
  return best;
}

function minDistToPoints(px: number, py: number, pts: Point[]): number {
  let best = 1e9;
  for (let i = 0; i < pts.length; i++) {
    const d = Math.hypot(px - pts[i].x, py - pts[i].y);
    if (d < best) best = d;
  }
  return best;
}

// ============================================================================
// CACHED MAP SCENERY & ROAD ACCENTS
// ============================================================================

type PropKind =
  | 'tree'
  | 'bush'
  | 'boulder'
  | 'flower'
  | 'cactus'
  | 'mesaRock'
  | 'pine'
  | 'crystal'
  | 'pond'
  | 'obsidian'
  | 'lavaVent'
  | 'pillar'
  | 'runeTile';

interface SceneryProp {
  kind: PropKind;
  x: number;
  y: number;
  scale: number;
  variant: number;
  phase: number;
}

interface TerrainIsland {
  x: number;
  y: number;
  rx: number;
  ry: number;
  rot: number;
}

interface RoadStone {
  x: number;
  y: number;
  rx: number;
  ry: number;
  angle: number;
  shade: number;
}

interface RoadChevron {
  x: number;
  y: number;
  angle: number;
  dist: number;
}

interface MagmaCrack {
  pts: Point[];
  width: number;
}

interface CachedMapArt {
  islands: TerrainIsland[];
  props: SceneryProp[];
  stones: RoadStone[];
  chevrons: RoadChevron[];
  cracks: MagmaCrack[];
  spawns: Point[];
  citadels: Point[];
}

const mapArtCache = new Map<string, CachedMapArt>();

function getMapArtCache(map: TDMapDef): CachedMapArt {
  const key = `${map.level}:${map.theme}:${map.paths.length}:${map.pads.length}`;
  const existing = mapArtCache.get(key);
  if (existing) return existing;

  const rng = mulberry32(map.level * 104729 + map.pads.length * 7919 + 421);

  // Deduplicate spawn portals & citadel keeps
  const spawns: Point[] = [];
  const citadels: Point[] = [];
  for (const path of map.paths) {
    if (path.length === 0) continue;
    const start = path[0];
    if (!spawns.some((s) => Math.hypot(s.x - start.x, s.y - start.y) < 16)) {
      spawns.push(start);
    }
    const end = path[path.length - 1];
    if (!citadels.some((c) => Math.hypot(c.x - end.x, c.y - end.y) < 16)) {
      citadels.push(end);
    }
  }

  // Organic ground contour islands
  const islands: TerrainIsland[] = [];
  for (let i = 0; i < 12; i++) {
    islands.push({
      x: 20 + rng() * (ARENA_W - 40),
      y: ARENA_Y + 24 + rng() * (ARENA_H - 48),
      rx: 34 + rng() * 58,
      ry: 22 + rng() * 36,
      rot: (rng() - 0.5) * 1.1,
    });
  }

  // Volcano magma fissures (background texture)
  const cracks: MagmaCrack[] = [];
  if (map.theme === 'volcano') {
    for (let c = 0; c < 7; c++) {
      let cx = 24 + rng() * (ARENA_W - 48);
      let cy = ARENA_Y + 30 + rng() * (ARENA_H - 60);
      const pts: Point[] = [{ x: cx, y: cy }];
      let dir = rng() * Math.PI * 2;
      const segs = 4 + Math.floor(rng() * 3);
      for (let s = 0; s < segs; s++) {
        dir += (rng() - 0.5) * 1.15;
        const step = 22 + rng() * 26;
        cx = Math.max(10, Math.min(ARENA_W - 10, cx + Math.cos(dir) * step));
        cy = Math.max(ARENA_Y + 12, Math.min(ARENA_Y + ARENA_H - 12, cy + Math.sin(dir) * step));
        pts.push({ x: cx, y: cy });
      }
      cracks.push({ pts, width: 2.6 + rng() * 2.2 });
    }
  }

  // Road cobblestones & animated directional chevrons
  const stones: RoadStone[] = [];
  const chevrons: RoadChevron[] = [];
  for (const path of map.paths) {
    let totalDist = 0;
    let nextChevron = 36;
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i];
      const b = path[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      if (len < 1) continue;
      const ang = Math.atan2(dy, dx);
      const nx = -dy / len;
      const ny = dx / len;

      // Pebbles / cobblestones along road
      const count = Math.floor(len / 18);
      for (let k = 0; k < count; k++) {
        const t = (k + 0.25 + rng() * 0.5) / Math.max(1, count);
        const side = (rng() - 0.5) * 15;
        stones.push({
          x: a.x + dx * t + nx * side,
          y: a.y + dy * t + ny * side,
          rx: 2.5 + rng() * 3.2,
          ry: 1.8 + rng() * 2.1,
          angle: ang + (rng() - 0.5) * 0.4,
          shade: rng(),
        });
      }

      // Directional chevrons spaced evenly
      let segPos = nextChevron - totalDist;
      while (segPos < len - 18) {
        if (segPos > 16) {
          const t = segPos / len;
          chevrons.push({
            x: a.x + dx * t,
            y: a.y + dy * t,
            angle: ang,
            dist: totalDist + segPos,
          });
        }
        segPos += 56;
      }
      totalDist += len;
      nextChevron = Math.ceil(totalDist / 56) * 56;
    }
  }

  // Deterministic scenery props strictly outside roads, pads, spawns, citadels
  const props: SceneryProp[] = [];
  const bigCenters: Point[] = [];

  const themeBigKinds: Record<TDMapDef['theme'], PropKind[]> = {
    meadow: ['tree', 'tree', 'tree', 'boulder', 'bush'],
    desert: ['cactus', 'cactus', 'mesaRock', 'mesaRock', 'bush'],
    frost: ['pine', 'pine', 'crystal', 'crystal', 'pond'],
    volcano: ['obsidian', 'obsidian', 'lavaVent', 'boulder'],
    citadel: ['pillar', 'crystal', 'runeTile', 'runeTile'],
  };

  const themeSmallKinds: Record<TDMapDef['theme'], PropKind[]> = {
    meadow: ['flower', 'flower', 'bush'],
    desert: ['mesaRock', 'bush'],
    frost: ['crystal', 'boulder'],
    volcano: ['lavaVent', 'boulder'],
    citadel: ['runeTile', 'crystal'],
  };

  // Place large landmark props
  const bigCandidates = themeBigKinds[map.theme];
  for (let attempt = 0; attempt < 240 && props.length < 22; attempt++) {
    const px = 16 + rng() * (ARENA_W - 32);
    const py = ARENA_Y + 18 + rng() * (ARENA_H - 36);
    if (minDistToPaths(px, py, map.paths) < 33) continue;
    if (minDistToPoints(px, py, map.pads) < 35) continue;
    if (minDistToPoints(px, py, spawns) < 42) continue;
    if (minDistToPoints(px, py, citadels) < 46) continue;
    if (minDistToPoints(px, py, bigCenters) < 30) continue;

    const kind = bigCandidates[Math.floor(rng() * bigCandidates.length)];
    bigCenters.push({ x: px, y: py });
    props.push({
      kind,
      x: px,
      y: py,
      scale: 0.84 + rng() * 0.34,
      variant: Math.floor(rng() * 3),
      phase: rng() * Math.PI * 2,
    });
  }

  // Place smaller accent props (wildflowers, small runes, pebbles)
  const smallCandidates = themeSmallKinds[map.theme];
  for (let attempt = 0; attempt < 160 && props.length < 36; attempt++) {
    const px = 14 + rng() * (ARENA_W - 28);
    const py = ARENA_Y + 14 + rng() * (ARENA_H - 28);
    if (minDistToPaths(px, py, map.paths) < 25) continue;
    if (minDistToPoints(px, py, map.pads) < 28) continue;
    if (minDistToPoints(px, py, spawns) < 34) continue;
    if (minDistToPoints(px, py, citadels) < 38) continue;
    if (minDistToPoints(px, py, bigCenters) < 18) continue;

    const kind = smallCandidates[Math.floor(rng() * smallCandidates.length)];
    bigCenters.push({ x: px, y: py });
    props.push({
      kind,
      x: px,
      y: py,
      scale: 0.65 + rng() * 0.28,
      variant: Math.floor(rng() * 3),
      phase: rng() * Math.PI * 2,
    });
  }

  // Painter's sort by Y for crisp 2.5D depth
  props.sort((a, b) => a.y - b.y);

  const built: CachedMapArt = {
    islands,
    props,
    stones,
    chevrons,
    cracks,
    spawns,
    citadels,
  };
  mapArtCache.set(key, built);
  return built;
}

// ============================================================================
// SHARED BTD6 CARTOON DRAWING PRIMITIVES
// ============================================================================

function drawSoftShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha = 0.28
): void {
  ctx.fillStyle = `rgba(15, 23, 42, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawOctagonPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const px = cx + Math.cos(a) * rx;
    const py = cy + Math.sin(a) * ry;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawStarSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color = '#FFFBEB'
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : r * 0.32;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawGlossyEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  lookX = 0.25,
  lookY = 0,
  sclera = '#FFFFFF',
  pupil = '#111827'
): void {
  ctx.fillStyle = sclera;
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.1, r * 0.42);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = pupil;
  ctx.beginPath();
  ctx.arc(x + lookX * r * 0.36, y + lookY * r * 0.32, r * 0.56, 0, Math.PI * 2);
  ctx.fill();

  // Bright cartoon catchlight
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(x - r * 0.25, y - r * 0.28, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
}

function drawCuteOperatorBase(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  robeTop: string,
  robeDark: string,
  skinTone = '#FDBA74',
  earTone = '#FB923C'
): void {
  // Cute chunky shoulders / cape torso
  const bodyGrad = ctx.createLinearGradient(cx, cy, cx, cy + r * 1.45);
  bodyGrad.addColorStop(0, robeTop);
  bodyGrad.addColorStop(1, robeDark);
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.72, r * 0.92, r * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute round monkey/hero ears
  for (const dir of [-1, 1]) {
    ctx.fillStyle = earTone;
    ctx.beginPath();
    ctx.arc(cx + dir * r * 0.86, cy - r * 0.04, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FED7AA';
    ctx.beginPath();
    ctx.arc(cx + dir * r * 0.86, cy - r * 0.04, r * 0.17, 0, Math.PI * 2);
    ctx.fill();
  }

  // Round glossy cartoon head
  const headGrad = ctx.createRadialGradient(
    cx - r * 0.25,
    cy - r * 0.32,
    r * 0.12,
    cx,
    cy,
    r * 1.05
  );
  headGrad.addColorStop(0, '#FFEDD5');
  headGrad.addColorStop(0.55, skinTone);
  headGrad.addColorStop(1, earTone);
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rosy cheeks
  ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.48, cy + r * 0.22, r * 0.2, r * 0.12, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + r * 0.48, cy + r * 0.22, r * 0.2, r * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
}

// ============================================================================
// 1. TERRAIN, SCENERY PROPS, ROADS, PORTALS & CITADEL KEEP
// ============================================================================

interface ThemeColors {
  bgTop: string;
  bgMid: string;
  bgBot: string;
  islandFill: string;
  islandRim: string;
  roadRecess: string;
  roadBody: string;
  roadHighlight: string;
  stoneLight: string;
  stoneDark: string;
  chevron: string;
}

const THEME_PALETTES: Record<TDMapDef['theme'], ThemeColors> = {
  meadow: {
    bgTop: '#5CE676',
    bgMid: '#2ECC59',
    bgBot: '#1BA846',
    islandFill: 'rgba(134, 239, 172, 0.36)',
    islandRim: 'rgba(21, 128, 61, 0.22)',
    roadRecess: 'rgba(20, 83, 45, 0.38)',
    roadBody: '#E7C58A',
    roadHighlight: '#F6DFB1',
    stoneLight: '#FDECC8',
    stoneDark: '#C9A164',
    chevron: 'rgba(255, 251, 235, 0.72)',
  },
  desert: {
    bgTop: '#FCD34D',
    bgMid: '#F59E0B',
    bgBot: '#D97706',
    islandFill: 'rgba(254, 240, 138, 0.36)',
    islandRim: 'rgba(180, 83, 9, 0.26)',
    roadRecess: 'rgba(120, 53, 15, 0.38)',
    roadBody: '#C98A55',
    roadHighlight: '#E3AA74',
    stoneLight: '#F3C79B',
    stoneDark: '#9A5B2C',
    chevron: 'rgba(254, 249, 195, 0.72)',
  },
  frost: {
    bgTop: '#E0F2FE',
    bgMid: '#BAE6FD',
    bgBot: '#7DD3FC',
    islandFill: 'rgba(255, 255, 255, 0.56)',
    islandRim: 'rgba(14, 165, 233, 0.24)',
    roadRecess: 'rgba(3, 105, 161, 0.35)',
    roadBody: '#94A3B8',
    roadHighlight: '#CBD5E1',
    stoneLight: '#E2E8F0',
    stoneDark: '#64748B',
    chevron: 'rgba(224, 242, 254, 0.85)',
  },
  volcano: {
    bgTop: '#44403C',
    bgMid: '#292524',
    bgBot: '#1C1917',
    islandFill: 'rgba(87, 83, 78, 0.42)',
    islandRim: 'rgba(234, 88, 12, 0.22)',
    roadRecess: 'rgba(239, 68, 68, 0.36)',
    roadBody: '#57534E',
    roadHighlight: '#78716C',
    stoneLight: '#A8A29E',
    stoneDark: '#44403C',
    chevron: 'rgba(253, 186, 116, 0.82)',
  },
  citadel: {
    bgTop: '#312E81',
    bgMid: '#1E1B4B',
    bgBot: '#0F172A',
    islandFill: 'rgba(99, 102, 241, 0.2)',
    islandRim: 'rgba(168, 85, 247, 0.26)',
    roadRecess: 'rgba(126, 34, 206, 0.38)',
    roadBody: '#475569',
    roadHighlight: '#64748B',
    stoneLight: '#94A3B8',
    stoneDark: '#334155',
    chevron: 'rgba(216, 180, 254, 0.82)',
  },
};

function drawSceneryProp(
  ctx: CanvasRenderingContext2D,
  prop: SceneryProp,
  time: number
): void {
  const { x, y, scale: s, kind, variant, phase } = prop;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (kind) {
    case 'tree': {
      const sway = Math.sin(time * 1.6 + phase) * 1.3;
      drawSoftShadow(ctx, 2, 10, 15, 7, 0.28);
      // Chunky wood trunk
      ctx.fillStyle = '#92400E';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      roundRectPath(ctx, -4.5, -2, 9, 13, 3);
      ctx.fill();
      ctx.stroke();

      // 3-puff BTD6 layered canopy
      const c1 = variant === 0 ? '#15803D' : variant === 1 ? '#166534' : '#0F766E';
      const c2 = variant === 0 ? '#22C55E' : variant === 1 ? '#4ADE80' : '#14B8A6';
      const c3 = variant === 0 ? '#86EFAC' : variant === 1 ? '#BBF7D0' : '#5EEAD4';

      const puffs: Array<[number, number, number]> = [
        [-8 + sway * 0.6, -4, 10.5],
        [8 + sway * 0.6, -4, 10],
        [sway, -12, 12.5],
      ];
      // Outer dark ink silhouette pass
      ctx.fillStyle = INK;
      for (const [px, py, pr] of puffs) {
        ctx.beginPath();
        ctx.arc(px, py, pr + 2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Cel-shaded canopy puffs
      for (const [px, py, pr] of puffs) {
        const g = ctx.createRadialGradient(px - pr * 0.3, py - pr * 0.35, 1, px, py, pr);
        g.addColorStop(0, c3);
        g.addColorStop(0.55, c2);
        g.addColorStop(1, c1);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      // Glossy sunny foliage speck
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(-4 + sway, -17, 4.5, 2.3, -0.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'bush': {
      drawSoftShadow(ctx, 1, 5, 11, 5, 0.24);
      const puffs: Array<[number, number, number]> = [
        [-6, 0, 6.2],
        [6, 0.5, 5.8],
        [0, -4, 7.2],
      ];
      ctx.fillStyle = INK;
      for (const [px, py, pr] of puffs) {
        ctx.beginPath();
        ctx.arc(px, py, pr + 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const [px, py, pr] of puffs) {
        const g = ctx.createRadialGradient(px - 2, py - 2, 1, px, py, pr);
        g.addColorStop(0, '#86EFAC');
        g.addColorStop(0.6, '#22C55E');
        g.addColorStop(1, '#15803D');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      // Cute red berries
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.arc(-3, -3, 1.8, 0, Math.PI * 2);
      ctx.arc(4, -1, 1.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'flower': {
      const petalColor =
        variant === 0 ? '#FEF08A' : variant === 1 ? '#F472B6' : '#FFFFFF';
      const offsets: Array<[number, number]> = [
        [-5, 2],
        [5, 3],
        [0, -4],
      ];
      for (const [fx, fy] of offsets) {
        ctx.fillStyle = petalColor;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.1;
        for (let i = 0; i < 5; i++) {
          const a = (i * Math.PI * 2) / 5 + phase;
          ctx.beginPath();
          ctx.arc(fx + Math.cos(a) * 2.8, fy + Math.sin(a) * 2.8, 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(fx, fy, 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'boulder':
    case 'mesaRock': {
      drawSoftShadow(ctx, 1, 6, 12, 5.5, 0.28);
      const isDesert = kind === 'mesaRock';
      const g = ctx.createRadialGradient(-4, -5, 1.5, 0, 0, 12);
      if (isDesert) {
        g.addColorStop(0, '#FDBA74');
        g.addColorStop(0.6, '#C2410C');
        g.addColorStop(1, '#7C2D12');
      } else {
        g.addColorStop(0, '#CBD5E1');
        g.addColorStop(0.6, '#64748B');
        g.addColorStop(1, '#334155');
      }
      ctx.fillStyle = g;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-11, 4);
      ctx.quadraticCurveTo(-11, -7, -2, -9);
      ctx.quadraticCurveTo(9, -9, 11, 2);
      ctx.quadraticCurveTo(8, 7, -11, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Gloss ridge
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.beginPath();
      ctx.ellipse(-3, -4.5, 4, 1.8, -0.25, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cactus': {
      drawSoftShadow(ctx, 1, 10, 9, 4.5, 0.28);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      const g = ctx.createLinearGradient(-7, -14, 7, 8);
      g.addColorStop(0, '#4ADE80');
      g.addColorStop(0.6, '#16A34A');
      g.addColorStop(1, '#14532D');
      ctx.fillStyle = g;

      // Left arm
      roundRectPath(ctx, -12, -7, 6.5, 4.5, 2.2);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, -12, -13, 4.5, 9, 2.2);
      ctx.fill();
      ctx.stroke();

      // Right arm
      roundRectPath(ctx, 5, -4, 6.5, 4.5, 2.2);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, 7.5, -10, 4.5, 9, 2.2);
      ctx.fill();
      ctx.stroke();

      // Main trunk
      roundRectPath(ctx, -5, -16, 10, 25, 5);
      ctx.fill();
      ctx.stroke();

      // Cute pink desert blossom on top
      ctx.fillStyle = '#F472B6';
      ctx.beginPath();
      ctx.arc(0, -16.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'pine': {
      const sway = Math.sin(time * 1.4 + phase) * 1;
      drawSoftShadow(ctx, 2, 10, 12, 5.5, 0.26);
      ctx.fillStyle = '#78350F';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      roundRectPath(ctx, -3.5, 1, 7, 10, 2);
      ctx.fill();
      ctx.stroke();

      const layers: Array<[number, number, number]> = [
        [3, 13, 12],
        [-4, 11, 11],
        [-11, 8.5, 10],
      ];
      for (const [ly, hw, hh] of layers) {
        const g = ctx.createLinearGradient(0, ly - hh, 0, ly);
        g.addColorStop(0, '#E0F2FE');
        g.addColorStop(0.35, '#38BDF8');
        g.addColorStop(0.42, '#0F766E');
        g.addColorStop(1, '#115E59');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(sway, ly - hh);
        ctx.lineTo(hw, ly);
        ctx.lineTo(-hw, ly);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'crystal': {
      const pulse = 0.78 + 0.22 * Math.sin(time * 3 + phase);
      drawSoftShadow(ctx, 1, 7, 10, 4.5, 0.28);
      const isPurple = variant === 2;
      const topC = isPurple ? '#F0ABFC' : '#E0F2FE';
      const midC = isPurple ? '#A855F7' : '#38BDF8';
      const botC = isPurple ? '#581C87' : '#0369A1';

      const shards: Array<[number, number, number, number]> = [
        [-6, 4, -9, -7],
        [6, 4, 9, -6],
        [0, 5, 0, -14],
      ];
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      for (const [bx, by, tx, ty] of shards) {
        const g = ctx.createLinearGradient(tx, ty, bx, by);
        g.addColorStop(0, topC);
        g.addColorStop(0.55, midC);
        g.addColorStop(1, botC);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(bx + 4.5, by - 3);
        ctx.lineTo(bx, by + 2);
        ctx.lineTo(bx - 4.5, by - 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = pulse;
      drawStarSparkle(ctx, 0, -13, 4.5, '#FFFFFF');
      break;
    }

    case 'pond': {
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 10, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#BAE6FD';
      ctx.beginPath();
      ctx.ellipse(-2, -1, 13, 7, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Glossy diagonal ice sheen
      ctx.strokeStyle = 'rgba(255,255,255,0.78)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-7, -3);
      ctx.lineTo(1, 3);
      ctx.moveTo(2, -4);
      ctx.lineTo(7, 0);
      ctx.stroke();
      break;
    }

    case 'obsidian': {
      drawSoftShadow(ctx, 1, 7, 11, 5, 0.35);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      const g = ctx.createLinearGradient(0, -15, 0, 6);
      g.addColorStop(0, '#6366F1');
      g.addColorStop(0.35, '#334155');
      g.addColorStop(1, '#0F172A');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.lineTo(9, 4);
      ctx.lineTo(0, 7);
      ctx.lineTo(-9, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing ember vein
      ctx.strokeStyle = '#F97316';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(-2, -1);
      ctx.lineTo(2, 4);
      ctx.stroke();
      break;
    }

    case 'lavaVent': {
      const glow = 0.65 + 0.35 * Math.sin(time * 4.2 + phase);
      drawSoftShadow(ctx, 0, 5, 11, 5.5, 0.35);
      ctx.fillStyle = '#292524';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, 5);
      ctx.lineTo(-6, -5);
      ctx.lineTo(6, -5);
      ctx.lineTo(10, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bubbling magma crater
      ctx.fillStyle = `rgba(249, 115, 22, ${glow})`;
      ctx.beginPath();
      ctx.ellipse(0, -4.5, 5.5, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.ellipse(0, -4.5, 2.8, 1.3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Floating ember
      const rise = ((time * 18 + phase * 10) % 16);
      ctx.fillStyle = `rgba(253, 224, 71, ${1 - rise / 16})`;
      ctx.beginPath();
      ctx.arc(Math.sin(time * 4 + phase) * 3, -6 - rise, 1.7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'pillar': {
      drawSoftShadow(ctx, 2, 8, 10, 5, 0.36);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      const g = ctx.createLinearGradient(-7, -14, 7, 8);
      g.addColorStop(0, '#64748B');
      g.addColorStop(0.5, '#334155');
      g.addColorStop(1, '#1E293B');
      ctx.fillStyle = g;
      roundRectPath(ctx, -6, -12, 12, 19, 3);
      ctx.fill();
      ctx.stroke();

      // Top brazier crystal
      const pulse = 0.7 + 0.3 * Math.sin(time * 3.8 + phase);
      ctx.fillStyle = `rgba(192, 132, 252, ${pulse})`;
      ctx.beginPath();
      ctx.arc(0, -14, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F5D0FE';
      ctx.beginPath();
      ctx.arc(0, -14, 2.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'runeTile': {
      const pulse = 0.45 + 0.4 * Math.sin(time * 2.6 + phase);
      ctx.strokeStyle = `rgba(192, 132, 252, ${pulse})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.rect(-7, -7, 14, 14);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

function drawSpawnPortal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number
): void {
  ctx.save();
  ctx.translate(x, y);

  // Outer swirling crimson/violet aura
  const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 24);
  aura.addColorStop(0, 'rgba(244, 63, 94, 0.85)');
  aura.addColorStop(0.55, 'rgba(147, 51, 234, 0.5)');
  aura.addColorStop(1, 'rgba(147, 51, 234, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();

  // Dark carved stone portal ring
  ctx.fillStyle = '#312E81';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Deep vortex interior
  const coreGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, 13);
  coreGrad.addColorStop(0, '#FFF1F2');
  coreGrad.addColorStop(0.35, '#FB7185');
  coreGrad.addColorStop(0.75, '#9333EA');
  coreGrad.addColorStop(1, '#1E1B4B');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();

  // Rotating spiral arms
  ctx.save();
  ctx.rotate(time * 3.1);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.arc(3, 0, 6.5, 0, Math.PI * 0.95);
    ctx.stroke();
  }
  ctx.restore();

  // Floating embers around portal
  for (let i = 0; i < 4; i++) {
    const a = time * 2.3 + (i * Math.PI) / 2;
    const dist = 14 + Math.sin(time * 5 + i) * 3.5;
    ctx.fillStyle = i % 2 === 0 ? '#FDE047' : '#FDA4AF';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawCitadelKeep(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  citadelFlash: number,
  skin: UnitSkinPalette
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft castle shadow
  drawSoftShadow(ctx, 0, 14, 26, 11, 0.36);

  // Damage flash aura
  if (citadelFlash > 0.01) {
    ctx.fillStyle = `rgba(239, 68, 68, ${Math.min(0.65, citadelFlash * 0.65)})`;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main stone fortress body
  const wallGrad = ctx.createLinearGradient(-18, -14, 18, 16);
  wallGrad.addColorStop(0, '#F1F5F9');
  wallGrad.addColorStop(0.55, '#CBD5E1');
  wallGrad.addColorStop(1, '#64748B');
  ctx.fillStyle = wallGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  roundRectPath(ctx, -18, -10, 36, 25, 5);
  ctx.fill();
  ctx.stroke();

  // Battlement crenelations along top wall
  for (let i = -13; i <= 11; i += 8) {
    ctx.fillStyle = '#E2E8F0';
    roundRectPath(ctx, i - 2.5, -15, 5.5, 6, 1.5);
    ctx.fill();
    ctx.stroke();
  }

  // Arched reinforced oak gate
  const gateGrad = ctx.createLinearGradient(0, -1, 0, 15);
  gateGrad.addColorStop(0, '#92400E');
  gateGrad.addColorStop(1, '#451A03');
  ctx.fillStyle = gateGrad;
  ctx.beginPath();
  ctx.moveTo(-7.5, 15);
  ctx.lineTo(-7.5, 5);
  ctx.arc(0, 5, 7.5, Math.PI, 0, false);
  ctx.lineTo(7.5, 15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gate iron bars
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -2);
  ctx.lineTo(0, 15);
  ctx.moveTo(-7, 6);
  ctx.lineTo(7, 6);
  ctx.stroke();

  // Left & Right Corner Turrets
  for (const dir of [-1, 1]) {
    const tx = dir * 18;
    ctx.fillStyle = wallGrad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    roundRectPath(ctx, tx - 6.5, -12, 13, 27, 4);
    ctx.fill();
    ctx.stroke();

    // Conical roof tinted with unit skin
    const roofGrad = ctx.createLinearGradient(tx - 8, -26, tx + 8, -10);
    roofGrad.addColorStop(0, skin.body);
    roofGrad.addColorStop(1, skin.dark);
    ctx.fillStyle = roofGrad;
    ctx.beginPath();
    ctx.moveTo(tx, -27);
    ctx.lineTo(tx + 9.5, -11);
    ctx.lineTo(tx - 9.5, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Roof specular highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tx - 1, -24);
    ctx.lineTo(tx - 5, -13);
    ctx.stroke();

    // Animated waving pennant flag
    const wave = Math.sin(time * 6.5 + dir) * 2.5;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tx, -27);
    ctx.lineTo(tx, -35);
    ctx.stroke();

    ctx.fillStyle = skin.accent;
    ctx.beginPath();
    ctx.moveTo(tx, -35);
    ctx.quadraticCurveTo(tx + 6, -34 + wave, tx + 11, -32 + wave * 0.8);
    ctx.lineTo(tx, -29);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Royal shield crest above the gate
  ctx.fillStyle = skin.body;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(5.5, -8.5);
  ctx.lineTo(4.5, -2.5);
  ctx.lineTo(0, 0.5);
  ctx.lineTo(-4.5, -2.5);
  ctx.lineTo(-5.5, -8.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = skin.accent;
  ctx.beginPath();
  ctx.arc(0, -5.2, 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Hit flash white/red overlay
  if (citadelFlash > 0.05) {
    ctx.fillStyle = `rgba(254, 202, 202, ${Math.min(0.6, citadelFlash * 0.55)})`;
    roundRectPath(ctx, -25, -26, 50, 42, 10);
    ctx.fill();
  }

  ctx.restore();
}

export function drawBtdTerrain(
  ctx: CanvasRenderingContext2D,
  map: TDMapDef,
  time: number,
  citadelFlash: number,
  skin: UnitSkinPalette
): void {
  const pal = THEME_PALETTES[map.theme];
  const cache = getMapArtCache(map);

  ctx.save();
  // Clip strictly to playfield arena
  ctx.beginPath();
  ctx.rect(ARENA_X, ARENA_Y, ARENA_W, ARENA_H);
  ctx.clip();

  // 1. Rich themed base backdrop
  const bg = ctx.createLinearGradient(0, ARENA_Y, 0, ARENA_Y + ARENA_H);
  bg.addColorStop(0, pal.bgTop);
  bg.addColorStop(0.55, pal.bgMid);
  bg.addColorStop(1, pal.bgBot);
  ctx.fillStyle = bg;
  ctx.fillRect(ARENA_X, ARENA_Y, ARENA_W, ARENA_H);

  // Subtle theme-specific ground texture
  if (map.theme === 'citadel') {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= ARENA_W; gx += 35) {
      ctx.beginPath();
      ctx.moveTo(gx, ARENA_Y);
      ctx.lineTo(gx, ARENA_Y + ARENA_H);
      ctx.stroke();
    }
    for (let gy = ARENA_Y; gy <= ARENA_Y + ARENA_H; gy += 35) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(ARENA_W, gy);
      ctx.stroke();
    }
  } else if (map.theme === 'desert') {
    // Canyon dune striations
    ctx.strokeStyle = 'rgba(255, 251, 235, 0.16)';
    ctx.lineWidth = 3;
    for (let dy = ARENA_Y + 28; dy < ARENA_Y + ARENA_H; dy += 44) {
      ctx.beginPath();
      ctx.moveTo(0, dy);
      ctx.bezierCurveTo(140, dy - 16, 280, dy + 16, ARENA_W, dy - 6);
      ctx.stroke();
    }
  }

  // Organic sunlit contour islands
  for (const isl of cache.islands) {
    ctx.save();
    ctx.translate(isl.x, isl.y);
    ctx.rotate(isl.rot);
    ctx.fillStyle = pal.islandFill;
    ctx.strokeStyle = pal.islandRim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, isl.rx, isl.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Volcano pulsing molten magma fissures
  if (map.theme === 'volcano') {
    const magmaPulse = 0.65 + 0.35 * Math.sin(time * 2.8);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const crack of cache.cracks) {
      ctx.beginPath();
      crack.pts.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.42 * magmaPulse})`;
      ctx.lineWidth = crack.width + 6;
      ctx.stroke();
      ctx.strokeStyle = '#F97316';
      ctx.lineWidth = crack.width + 1.5;
      ctx.stroke();
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.85 * magmaPulse})`;
      ctx.lineWidth = Math.max(1.2, crack.width * 0.45);
      ctx.stroke();
    }
  }

  // 2. Chunky BTD6 multi-pass roads (seamless junctions across all paths)
  const strokeAllPaths = (color: string, width: number, offsetY = 0) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const path of map.paths) {
      if (path.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(path[0].x, path[0].y + offsetY);
      for (let i = 1; i < path.length; i++) {
        ctx.lineTo(path[i].x, path[i].y + offsetY);
      }
      ctx.stroke();
    }
  };

  strokeAllPaths(pal.roadRecess, 38, 2);
  strokeAllPaths(INK, 34, 0);
  strokeAllPaths(pal.roadBody, 29, 0);
  strokeAllPaths(pal.roadHighlight, 20, -1);

  // Subtle cobblestones / pebbles along road
  for (const st of cache.stones) {
    ctx.save();
    ctx.translate(st.x, st.y);
    ctx.rotate(st.angle);
    ctx.fillStyle = st.shade > 0.5 ? pal.stoneLight : pal.stoneDark;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, st.rx, st.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Animated glowing directional chevrons along the roads
  for (const ch of cache.chevrons) {
    const wave = 0.32 + 0.68 * Math.pow(0.5 + 0.5 * Math.sin(time * 4.5 - ch.dist * 0.045), 2);
    ctx.save();
    ctx.translate(ch.x, ch.y);
    ctx.rotate(ch.angle);
    ctx.strokeStyle = pal.chevron;
    ctx.globalAlpha = wave;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -5);
    ctx.lineTo(2.5, 0);
    ctx.lineTo(-4, 5);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Deterministic 2.5D Scenery Props
  for (const prop of cache.props) {
    drawSceneryProp(ctx, prop, time);
  }

  // 4. Swirling Dimensional Spawn Portals
  for (const sp of cache.spawns) {
    drawSpawnPortal(ctx, sp.x, sp.y, time);
  }

  // 5. Detailed BTD6 Citadel Keep(s)
  for (const end of cache.citadels) {
    drawCitadelKeep(ctx, end.x, end.y, time, citadelFlash, skin);
  }

  ctx.restore();
}

// ============================================================================
// 2. BUILD PAD
// ============================================================================

export function drawBtdPad(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  selected: boolean,
  placeMode: boolean,
  affordable: boolean,
  time: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft elliptical drop shadow
  drawSoftShadow(ctx, 0, 5, 20.5, 13.5, 0.32);

  // 3D beveled stone pedestal base
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  drawOctagonPath(ctx, 0, 2.5, 19.5, 15.5);
  ctx.fill();
  ctx.stroke();

  // Sunlit top stone slab
  const topGrad = ctx.createLinearGradient(0, -14, 0, 14);
  if (placeMode && affordable) {
    topGrad.addColorStop(0, '#DCFCE7');
    topGrad.addColorStop(0.55, '#86EFAC');
    topGrad.addColorStop(1, '#22C55E');
  } else if (selected) {
    topGrad.addColorStop(0, '#FEF9C3');
    topGrad.addColorStop(0.6, '#FDE047');
    topGrad.addColorStop(1, '#CA8A04');
  } else {
    topGrad.addColorStop(0, '#F1F5F9');
    topGrad.addColorStop(0.6, '#CBD5E1');
    topGrad.addColorStop(1, '#94A3B8');
  }
  ctx.fillStyle = topGrad;
  drawOctagonPath(ctx, 0, -1.2, 18.5, 14.5);
  ctx.fill();
  ctx.stroke();

  // Inner carved socket recess
  ctx.fillStyle = 'rgba(30, 27, 46, 0.14)';
  ctx.beginPath();
  ctx.ellipse(0, -0.8, 12.2, 9.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle carved cross-hairs inside pad
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-6, -1);
  ctx.lineTo(6, -1);
  ctx.moveTo(0, -5.5);
  ctx.lineTo(0, 3.5);
  ctx.stroke();

  // Selection ring
  if (selected) {
    const pulse = 1 + Math.sin(time * 6) * 0.06;
    ctx.save();
    ctx.scale(pulse, pulse);
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, -0.5, 23, 18, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Place-mode affordance indicator
  if (placeMode) {
    const bob = Math.sin(time * 6.2) * 2.2;
    if (affordable) {
      const pulse = 0.6 + 0.4 * Math.sin(time * 7);
      ctx.strokeStyle = `rgba(74, 222, 128, ${pulse})`;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(0, -1, 22.5, 17.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Cute floating glossy '+' badge
      ctx.fillStyle = '#22C55E';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -3 + bob, 8.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-4, -3 + bob);
      ctx.lineTo(4, -3 + bob);
      ctx.moveTo(0, -7 + bob);
      ctx.lineTo(0, 1 + bob);
      ctx.stroke();
    } else {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -1, 21.5, 16.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();
}

// ============================================================================
// 3. BTD6-STYLE EVOLVING TOWERS (TIER 0 -> 1 -> 2)
// ============================================================================

function drawTowerPedestal(
  ctx: CanvasRenderingContext2D,
  kind: TowerKind,
  tier: 0 | 1 | 2,
  time: number,
  opts: BtdTowerDrawOpts
): void {
  drawSoftShadow(ctx, 0, 7, 21.5, 13.5, 0.34);

  let sideColor = '#475569';
  let topLight = '#CBD5E1';
  let topDark = '#94A3B8';
  let gemColor = opts.skin.accent;

  if (opts.goldTemple) {
    sideColor = '#B45309';
    topLight = '#FEF9C3';
    topDark = '#F59E0B';
    gemColor = '#FFFFFF';
  } else if (kind === 'archer') {
    sideColor = tier === 0 ? '#78350F' : tier === 1 ? '#475569' : '#065F46';
    topLight = tier === 0 ? '#D97706' : tier === 1 ? '#CBD5E1' : '#34D399';
    topDark = tier === 0 ? '#92400E' : tier === 1 ? '#64748B' : '#047857';
    gemColor = '#4ADE80';
  } else if (kind === 'mortar') {
    sideColor = tier === 2 ? '#7C2D12' : '#334155';
    topLight = tier === 2 ? '#FB923C' : '#94A3B8';
    topDark = tier === 2 ? '#9A3412' : '#475569';
    gemColor = '#F97316';
  } else if (kind === 'frost') {
    sideColor = '#0369A1';
    topLight = '#E0F2FE';
    topDark = '#38BDF8';
    gemColor = '#BAE6FD';
  } else if (kind === 'tesla') {
    sideColor = '#4C1D95';
    topLight = '#C4B5FD';
    topDark = '#6D28D9';
    gemColor = '#22D3EE';
  } else if (kind === 'inferno') {
    sideColor = '#7F1D1D';
    topLight = tier === 2 ? '#FEF08A' : '#FCA5A5';
    topDark = tier === 2 ? '#D97706' : '#B91C1C';
    gemColor = '#FDE047';
  } else if (kind === 'banner') {
    sideColor = tier === 0 ? '#78350F' : '#B45309';
    topLight = tier === 0 ? '#FDE68A' : '#FEF08A';
    topDark = tier === 0 ? '#B45309' : '#EAB308';
    gemColor = '#FACC15';
  }

  // Gold temple radiant floor halo
  if (opts.goldTemple) {
    const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, 26);
    aura.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
    aura.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3D Octagonal Pedestal Bevel
  ctx.fillStyle = sideColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  drawOctagonPath(ctx, 0, 4.5, 20, 14.5);
  ctx.fill();
  ctx.stroke();

  const topG = ctx.createLinearGradient(0, -14, 0, 14);
  topG.addColorStop(0, topLight);
  topG.addColorStop(1, topDark);
  ctx.fillStyle = topG;
  drawOctagonPath(ctx, 0, 0.5, 19, 13.5);
  ctx.fill();
  ctx.stroke();

  // Glossy rim highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 12.5, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();

  // Tier 1 / Tier 2 decorative corner gems on front bevel
  if (tier >= 1) {
    const positions = tier === 1 ? [-6, 6] : [-9, 0, 9];
    for (const gx of positions) {
      ctx.fillStyle = gemColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(gx, 11.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Gold temple twinkling glints
  if (opts.goldTemple) {
    const sp = 0.5 + 0.5 * Math.sin(time * 5.2);
    drawStarSparkle(ctx, -14, -6, 3.2 * (0.7 + sp * 0.4));
    drawStarSparkle(ctx, 14, 5, 2.8 * (1.1 - sp * 0.4));
  }
}

function drawArcherTower(
  ctx: CanvasRenderingContext2D,
  tier: 0 | 1 | 2,
  angle: number,
  recoil: number,
  time: number,
  opts: BtdTowerDrawOpts
): void {
  const bob = Math.sin(time * 4.5) * 0.8;
  const primary = opts.goldTemple ? '#FACC15' : opts.skin.body;
  const primaryDark = opts.goldTemple ? '#B45309' : opts.skin.dark;
  const trim = opts.goldTemple ? '#FEF08A' : opts.skin.accent;

  // Quiver on pedestal edge
  ctx.fillStyle = '#78350F';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  roundRectPath(ctx, -15, -3, 6, 10, 2);
  ctx.fill();
  ctx.stroke();
  // Feathers peeking out
  ctx.fillStyle = tier === 2 ? '#22D3EE' : '#4ADE80';
  ctx.beginPath();
  ctx.arc(-13, -4.5, 2.4, 0, Math.PI * 2);
  ctx.arc(-10.5, -4, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Rotating Crossbow / Ballista Weapon
  ctx.save();
  ctx.translate(0, -4);
  ctx.rotate(angle);
  const kick = -recoil * 5.5;
  ctx.translate(kick, 0);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;

  // Bow limbs
  const limbSpan = tier === 0 ? 13 : tier === 1 ? 15.5 : 17.5;
  if (tier === 0) {
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(4, -limbSpan);
    ctx.quadraticCurveTo(13, 0, 4, limbSpan);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  } else if (tier === 1) {
    // Twin steel repeater limbs
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(3, -limbSpan);
    ctx.quadraticCurveTo(15, 0, 3, limbSpan);
    ctx.stroke();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(6, -limbSpan + 3);
    ctx.quadraticCurveTo(13, 0, 6, limbSpan - 3);
    ctx.stroke();
  } else {
    // Tier 2 Plasma Grandmaster Ballista
    ctx.shadowColor = '#22D3EE';
    ctx.shadowBlur = 8;
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(2, -limbSpan);
    ctx.quadraticCurveTo(17, 0, 2, limbSpan);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ECFEFF';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Bowstring
  ctx.strokeStyle = tier === 2 ? '#67E8F9' : '#F8FAFC';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(3, -limbSpan);
  ctx.lineTo(-4 + recoil * 4, 0);
  ctx.lineTo(3, limbSpan);
  ctx.stroke();

  // Crossbow stock rail
  ctx.fillStyle = tier === 0 ? '#B45309' : tier === 1 ? '#475569' : '#0F172A';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  roundRectPath(ctx, -6, -3.2, 22, 6.4, 2.5);
  ctx.fill();
  ctx.stroke();

  // Loaded Bolt
  ctx.strokeStyle = tier === 2 ? '#67E8F9' : '#FEF08A';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-2, 0);
  ctx.lineTo(19, 0);
  ctx.stroke();

  // Bolt arrowhead
  ctx.fillStyle = tier === 2 ? '#FFFFFF' : '#E2E8F0';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(23, 0);
  ctx.lineTo(16, -3.5);
  ctx.lineTo(16, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Cute Chunky Ranger Operator
  const lookX = Math.cos(angle);
  const lookY = Math.sin(angle);
  drawCuteOperatorBase(ctx, 0, -9 + bob, 8.2, primary, primaryDark);
  drawGlossyEye(
    ctx,
    -2.9,
    -8.5 + bob,
    2.4,
    lookX,
    lookY,
    tier === 2 ? '#ECFEFF' : '#FFFFFF',
    tier === 2 ? '#0891B2' : '#111827'
  );
  drawGlossyEye(
    ctx,
    2.9,
    -8.5 + bob,
    2.4,
    lookX,
    lookY,
    tier === 2 ? '#ECFEFF' : '#FFFFFF',
    tier === 2 ? '#0891B2' : '#111827'
  );

  // Tier-evolving Headgear
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  if (tier === 0) {
    // Cute pointed forest/skin ranger hood
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(-8.5, -10 + bob);
    ctx.quadraticCurveTo(0, -23 + bob, 8.5, -10 + bob);
    ctx.quadraticCurveTo(0, -13.5 + bob, -8.5, -10 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (tier === 1) {
    // Steel Ranger Helm with crest feather
    const hg = ctx.createLinearGradient(-8, -18, 8, -9);
    hg.addColorStop(0, '#E2E8F0');
    hg.addColorStop(1, '#64748B');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(0, -10.5 + bob, 8.2, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Plume
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.ellipse(0, -19 + bob, 4.5, 2.5, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Tier 2 Grandmaster Golden Crown + Emerald Gem
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(-7.5, -12 + bob);
    ctx.lineTo(-8.5, -20.5 + bob);
    ctx.lineTo(-3, -16 + bob);
    ctx.lineTo(0, -22.5 + bob);
    ctx.lineTo(3, -16 + bob);
    ctx.lineTo(8.5, -20.5 + bob);
    ctx.lineTo(7.5, -12 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#22D3EE';
    ctx.beginPath();
    ctx.arc(0, -15.5 + bob, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMortarTower(
  ctx: CanvasRenderingContext2D,
  tier: 0 | 1 | 2,
  angle: number,
  recoil: number,
  time: number,
  opts: BtdTowerDrawOpts
): void {
  const bob = Math.sin(time * 4.2 + 1) * 0.7;
  const primary = opts.goldTemple ? '#FACC15' : opts.skin.body;
  const primaryDark = opts.goldTemple ? '#B45309' : opts.skin.dark;

  // Stacked cannonballs / ammo crate on left
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  const ballColor = tier === 2 ? '#F97316' : '#334155';
  for (const [bx, by] of [
    [-13, 3],
    [-8.5, 4],
    [-11, -0.5],
  ]) {
    ctx.fillStyle = ballColor;
    ctx.beginPath();
    ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Rotating Artillery Cannon
  ctx.save();
  ctx.translate(2, -3);
  ctx.rotate(angle);
  const kick = -recoil * 7;
  ctx.translate(kick, 0);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;

  if (tier === 0) {
    // Stubby cast-iron cannon
    const cg = ctx.createLinearGradient(0, -8, 0, 8);
    cg.addColorStop(0, '#64748B');
    cg.addColorStop(0.5, '#334155');
    cg.addColorStop(1, '#0F172A');
    ctx.fillStyle = cg;
    roundRectPath(ctx, -10, -7, 25, 14, 5);
    ctx.fill();
    ctx.stroke();

    // Flared muzzle rim
    ctx.fillStyle = '#475569';
    roundRectPath(ctx, 12, -8.5, 5.5, 17, 2.5);
    ctx.fill();
    ctx.stroke();

    // Specular shine
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    roundRectPath(ctx, -6, -5, 15, 3, 1.5);
    ctx.fill();
  } else if (tier === 1) {
    // Brass-banded Twin-Barrel Howitzer
    for (const oy of [-5.2, 5.2]) {
      const cg = ctx.createLinearGradient(0, oy - 4, 0, oy + 4);
      cg.addColorStop(0, '#94A3B8');
      cg.addColorStop(1, '#1E293B');
      ctx.fillStyle = cg;
      roundRectPath(ctx, -9, oy - 4, 26, 8, 3);
      ctx.fill();
      ctx.stroke();
    }
    // Brass binding collar
    ctx.fillStyle = '#F59E0B';
    roundRectPath(ctx, 3, -9.5, 6, 19, 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Tier 2 Volcanic Skull-Crested Mega-Artillery
    const cg = ctx.createLinearGradient(0, -10, 0, 10);
    cg.addColorStop(0, '#44403C');
    cg.addColorStop(0.5, '#1C1917');
    cg.addColorStop(1, '#0C0A09');
    ctx.fillStyle = cg;
    roundRectPath(ctx, -11, -9.5, 29, 19, 6);
    ctx.fill();
    ctx.stroke();

    // Glowing magma barrel rings
    const glow = 0.7 + 0.3 * Math.sin(time * 7);
    ctx.fillStyle = `rgba(249, 115, 22, ${glow})`;
    roundRectPath(ctx, 5, -10, 4.2, 20, 1.5);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, 13.5, -10.8, 5, 21.6, 2);
    ctx.fill();
    ctx.stroke();

    // White skull crest on breech
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(-2, 0, 4.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(-0.8, -1.4, 1.1, 0, Math.PI * 2);
    ctx.arc(-0.8, 1.4, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sizzling fuse spark at back
  const sparkR = 2.4 + Math.sin(time * 18) * 0.9;
  drawStarSparkle(ctx, -12, 0, sparkR * 1.6, '#FEF08A');
  ctx.restore();

  // Cute Goggled Demolition Operator perched above-left
  drawCuteOperatorBase(ctx, -7, -11 + bob, 6.8, primary, primaryDark);
  // Big aviator goggles
  ctx.fillStyle = '#38BDF8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-9.5, -11.5 + bob, 3.1, 0, Math.PI * 2);
  ctx.arc(-4.5, -11.5 + bob, 3.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Goggle shine
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-10.5, -12.5 + bob, 1.1, 0, Math.PI * 2);
  ctx.arc(-5.5, -12.5 + bob, 1.1, 0, Math.PI * 2);
  ctx.fill();

  // Blast helmet
  ctx.fillStyle = tier === 2 ? '#DC2626' : '#F97316';
  ctx.beginPath();
  ctx.arc(-7, -13.5 + bob, 6.8, Math.PI, 0, false);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawFrostTower(
  ctx: CanvasRenderingContext2D,
  tier: 0 | 1 | 2,
  angle: number,
  recoil: number,
  time: number,
  opts: BtdTowerDrawOpts
): void {
  const bob = Math.sin(time * 3.8) * 1.1;
  const robeTop = opts.goldTemple ? '#FEF08A' : '#38BDF8';
  const robeDark = opts.goldTemple ? '#D97706' : '#0369A1';

  // Tier 2 Aurora Obelisk behind mage
  if (tier === 2) {
    const aura = ctx.createRadialGradient(0, -10, 4, 0, -10, 24);
    aura.addColorStop(0, 'rgba(186, 230, 253, 0.72)');
    aura.addColorStop(0.6, 'rgba(56, 189, 248, 0.28)');
    aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -10, 24, 0, Math.PI * 2);
    ctx.fill();

    // Tall diamond aurora obelisk
    const og = ctx.createLinearGradient(0, -34, 0, 2);
    og.addColorStop(0, '#FFFFFF');
    og.addColorStop(0.45, '#7DD3FC');
    og.addColorStop(1, '#0284C7');
    ctx.fillStyle = og;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -34 + bob * 0.5);
    ctx.lineTo(10, -12);
    ctx.lineTo(7, 3);
    ctx.lineTo(-7, 3);
    ctx.lineTo(-10, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Cute Cryo Mage Operator
  const lookX = Math.cos(angle);
  const lookY = Math.sin(angle);
  drawCuteOperatorBase(ctx, 0, -7 + bob, 7.6, robeTop, robeDark, '#FED7AA', '#FDBA74');
  drawGlossyEye(ctx, -2.6, -6.5 + bob, 2.2, lookX, lookY, '#E0F2FE', '#0369A1');
  drawGlossyEye(ctx, 2.6, -6.5 + bob, 2.2, lookX, lookY, '#E0F2FE', '#0369A1');

  // Pointy Wizard Hat
  const hatGrad = ctx.createLinearGradient(-10, -24, 10, -10);
  hatGrad.addColorStop(0, opts.goldTemple ? '#FEF08A' : '#7DD3FC');
  hatGrad.addColorStop(1, opts.goldTemple ? '#B45309' : '#0284C7');
  ctx.fillStyle = hatGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  // Hat brim
  ctx.beginPath();
  ctx.ellipse(0, -11.5 + bob, 11.5, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Pointy cone
  ctx.beginPath();
  ctx.moveTo(-7.5, -12 + bob);
  ctx.quadraticCurveTo(2, -26 + bob, 5, -24.5 + bob);
  ctx.quadraticCurveTo(3, -17 + bob, 7.5, -12 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Aimed Cryo Wand / Staff
  ctx.save();
  ctx.translate(0, -4);
  ctx.rotate(angle);
  ctx.translate(8 - recoil * 3, 5);
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(8, 0);
  ctx.stroke();
  ctx.fillStyle = '#E0F2FE';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(9, -4);
  ctx.lineTo(5, 0);
  ctx.lineTo(9, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Orbiting Ice Shards (tier 1: 2 shards, tier 2: 3 diamond crystals)
  const shardCount = tier === 0 ? 0 : tier === 1 ? 2 : 3;
  for (let i = 0; i < shardCount; i++) {
    const a = time * (tier === 2 ? 3.2 : 2.2) + (i * Math.PI * 2) / shardCount;
    const ox = Math.cos(a) * (tier === 2 ? 17 : 14);
    const oy = -7 + Math.sin(a) * 8;
    ctx.fillStyle = tier === 2 ? '#FFFFFF' : '#BAE6FD';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ox, oy - 5.5);
    ctx.lineTo(ox + 3.6, oy);
    ctx.lineTo(ox, oy + 5.5);
    ctx.lineTo(ox - 3.6, oy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawTeslaTower(
  ctx: CanvasRenderingContext2D,
  tier: 0 | 1 | 2,
  angle: number,
  recoil: number,
  time: number,
  opts: BtdTowerDrawOpts
): void {
  const bob = Math.sin(time * 5.2) * 0.8;
  const primary = opts.goldTemple ? '#FACC15' : opts.skin.body;
  const primaryDark = opts.goldTemple ? '#B45309' : opts.skin.dark;

  // Helper to draw a copper Tesla coil
  const drawCoil = (cx: number, cy: number, h: number, orbR: number) => {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    // Ceramic mast
    ctx.fillStyle = '#475569';
    roundRectPath(ctx, cx - 3.5, cy - h, 7, h, 2);
    ctx.fill();
    ctx.stroke();

    // Copper coil rings
    const rings = tier === 2 ? 4 : 3;
    for (let r = 0; r < rings; r++) {
      const ry = cy - 4 - (r * (h - 8)) / Math.max(1, rings - 1);
      ctx.fillStyle = opts.goldTemple ? '#FACC15' : '#F97316';
      roundRectPath(ctx, cx - 6, ry - 1.8, 12, 3.6, 1.8);
      ctx.fill();
      ctx.stroke();
    }

    // Glowing plasma orb
    const pulse = 1 + recoil * 0.35 + Math.sin(time * 10 + cx) * 0.08;
    const og = ctx.createRadialGradient(
      cx - orbR * 0.3,
      cy - h - orbR * 0.3,
      1,
      cx,
      cy - h,
      orbR * pulse
    );
    og.addColorStop(0, '#FFFFFF');
    og.addColorStop(0.45, '#67E8F9');
    og.addColorStop(1, '#9333EA');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(cx, cy - h, orbR * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };

  if (tier === 0) {
    drawCoil(5, 2, 18, 5.5);
  } else if (tier === 1) {
    drawCoil(-8, 1, 17, 5);
    drawCoil(9, 1, 17, 5);
    // Snapping electric arc between the two coils
    ctx.strokeStyle = '#67E8F9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -16);
    ctx.lineTo(-2, -19 + Math.sin(time * 28) * 3);
    ctx.lineTo(3, -13 + Math.cos(time * 24) * 3);
    ctx.lineTo(9, -16);
    ctx.stroke();
  } else {
    // Tier 2 Super-Tesla Spire + Rotating Electric Halo
    drawCoil(0, 2, 24, 7.2);
    ctx.save();
    ctx.translate(0, -22);
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 6, Math.sin(time * 2.5) * 0.35, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 3; i++) {
      const a = time * 5.2 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 15;
      const sy = Math.sin(a) * 6;
      drawStarSparkle(ctx, sx, sy, 3.8, '#67E8F9');
    }
    ctx.restore();
  }

  // Cute Spiky-Haired Mad-Scientist Engineer
  const ex = tier === 0 ? -7 : 0;
  const ey = tier === 0 ? -5 + bob : -1 + bob;
  drawCuteOperatorBase(ctx, ex, ey, 6.4, primary, primaryDark);

  // Wild spiky electric hair
  ctx.fillStyle = '#E2E8F0';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(ex - 6, ey - 3);
  ctx.lineTo(ex - 7, ey - 10);
  ctx.lineTo(ex - 2, ey - 7);
  ctx.lineTo(ex, ey - 12);
  ctx.lineTo(ex + 3, ey - 7);
  ctx.lineTo(ex + 7.5, ey - 9.5);
  ctx.lineTo(ex + 6, ey - 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Oversized glowing cyan welding goggles
  const lookX = Math.cos(angle) * 0.5;
  ctx.fillStyle = '#22D3EE';
  ctx.beginPath();
  ctx.arc(ex - 2.5 + lookX, ey - 0.5, 2.7, 0, Math.PI * 2);
  ctx.arc(ex + 2.5 + lookX, ey - 0.5, 2.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(ex - 3.3 + lookX, ey - 1.3, 0.95, 0, Math.PI * 2);
  ctx.arc(ex + 1.7 + lookX, ey - 1.3, 0.95, 0, Math.PI * 2);
  ctx.fill();
}

function drawInfernoTower(
  ctx: CanvasRenderingContext2D,
  tier: 0 | 1 | 2,
  time: number,
  opts: BtdTowerDrawOpts
): void {
  const heat = Math.max(0, Math.min(1, opts.lockedHeat ?? 0));
  const pulse = 1 + Math.sin(time * (6 + heat * 12)) * (0.08 + heat * 0.08);

  // Heat corona glow
  const glowR = 16 + tier * 5 + heat * 12;
  const aura = ctx.createRadialGradient(0, -12, 2, 0, -12, glowR);
  aura.addColorStop(0, heat > 0.5 ? 'rgba(255, 255, 255, 0.92)' : 'rgba(254, 240, 138, 0.85)');
  aura.addColorStop(0.45, 'rgba(249, 115, 22, 0.55)');
  aura.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -12, glowR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;

  if (tier === 0) {
    // Iron prongs cradling a hovering magma crystal
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(-10, 4);
    ctx.lineTo(-12, -10);
    ctx.lineTo(-7, -14);
    ctx.lineTo(-6, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(10, 4);
    ctx.lineTo(12, -10);
    ctx.lineTo(7, -14);
    ctx.lineTo(6, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const cg = ctx.createRadialGradient(-2, -15, 1, 0, -12, 10 * pulse);
    cg.addColorStop(0, '#FFFFFF');
    cg.addColorStop(0.45, '#FDE047');
    cg.addColorStop(1, '#DC2626');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(0, -23 * pulse);
    ctx.lineTo(7.5 * pulse, -12);
    ctx.lineTo(0, -2);
    ctx.lineTo(-7.5 * pulse, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (tier === 1) {
    // Gilded rotating Sun-Disk Reflector
    ctx.save();
    ctx.translate(0, -13);
    ctx.rotate(time * (1.8 + heat * 4.5));
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = i % 2 === 0 ? '#FACC15' : '#FB923C';
      ctx.beginPath();
      ctx.moveTo(0, -15.5);
      ctx.lineTo(3.6, -7);
      ctx.lineTo(-3.6, -7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Cute Solar Priest + glowing core
    drawCuteOperatorBase(ctx, 0, -6, 6.2, '#F59E0B', '#B45309');
    ctx.fillStyle = heat > 0.4 ? '#FFFFFF' : '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, -13, 6.5 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Tier 2 TRUE SUN TEMPLE AVATAR
    // Stepped golden pyramid base
    const pg = ctx.createLinearGradient(-15, -6, 15, 6);
    pg.addColorStop(0, '#FEF08A');
    pg.addColorStop(0.5, '#F59E0B');
    pg.addColorStop(1, '#B45309');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(-14, 5);
    ctx.lineTo(-9, -6);
    ctx.lineTo(9, -6);
    ctx.lineTo(14, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Counter-rotating golden halo rings
    ctx.save();
    ctx.translate(0, -15);
    ctx.rotate(time * (2.5 + heat * 5));
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 10; i++) {
      ctx.rotate((Math.PI * 2) / 10);
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(15 + heat * 4, 0);
      ctx.stroke();
    }
    ctx.restore();

    // Radiant Sun Avatar Head with glowing white-gold eyes
    const hover = Math.sin(time * 5) * 1.4;
    const sg = ctx.createRadialGradient(-2, -18 + hover, 1, 0, -15 + hover, 9.5 * pulse);
    sg.addColorStop(0, '#FFFFFF');
    sg.addColorStop(0.55, '#FDE047');
    sg.addColorStop(1, '#EA580C');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, -15 + hover, 8.8 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing sun-god eyes
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(-3, -15.5 + hover, 2.2, 1.4, 0.2, 0, Math.PI * 2);
    ctx.ellipse(3, -15.5 + hover, 2.2, 1.4, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBannerTower(
  ctx: CanvasRenderingContext2D,
  tier: 0 | 1 | 2,
  time: number,
  opts: BtdTowerDrawOpts
): void {
  const wave = Math.sin(time * 6) * 2.4;
  const drumBeat = Math.abs(Math.sin(time * 9));
  const bannerColor = opts.goldTemple ? '#FACC15' : opts.skin.body;
  const bannerTrim = opts.goldTemple ? '#FFFBEB' : opts.skin.accent;

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;

  // Vault / Treasure Chest on right
  if (tier === 0) {
    // Wooden treasure chest
    ctx.fillStyle = '#B45309';
    roundRectPath(ctx, -1, -6, 15, 11, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    roundRectPath(ctx, -1, -2, 15, 3, 1);
    ctx.fill();
    ctx.stroke();
  } else {
    // Stone / Marble Gold Bank Vault
    const vg = ctx.createLinearGradient(-2, -15, 16, 6);
    vg.addColorStop(0, tier === 2 ? '#FEF08A' : '#E2E8F0');
    vg.addColorStop(1, tier === 2 ? '#D97706' : '#64748B');
    ctx.fillStyle = vg;
    roundRectPath(ctx, -2, -13, 17, 18, 3.5);
    ctx.fill();
    ctx.stroke();

    // Vault door wheel
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(6.5, -3.5, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Stacked gold ingots on roof
    ctx.fillStyle = '#FDE047';
    roundRectPath(ctx, 0, -17, 7, 4, 1);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, 7, -17, 7, 4, 1);
    ctx.fill();
    ctx.stroke();
    if (tier === 2) {
      roundRectPath(ctx, 3.5, -20.5, 7, 4, 1);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Waving Royal Banner Pole
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-11, 6);
  ctx.lineTo(-11, -24);
  ctx.stroke();

  // Pennant flag
  ctx.fillStyle = bannerColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-11, -23);
  ctx.quadraticCurveTo(-2, -25 + wave, 6, -21 + wave);
  ctx.lineTo(2, -16 + wave * 0.7);
  ctx.lineTo(6, -12 + wave);
  ctx.quadraticCurveTo(-2, -14 + wave * 0.5, -11, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Star emblem on flag
  drawStarSparkle(ctx, -4, -17.5 + wave * 0.4, 3.5, bannerTrim);

  // Cute Little War Drummer Hero
  drawCuteOperatorBase(
    ctx,
    -7,
    -3 - drumBeat * 1.4,
    5.8,
    bannerColor,
    opts.goldTemple ? '#B45309' : opts.skin.dark
  );
  drawGlossyEye(ctx, -9, -3.2 - drumBeat * 1.4, 1.8, 0.3, 0);
  drawGlossyEye(ctx, -5, -3.2 - drumBeat * 1.4, 1.8, 0.3, 0);

  // Little war drum in front
  ctx.fillStyle = '#DC2626';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  roundRectPath(ctx, -11.5, 1.5, 9, 6.5, 2.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FEF3C7';
  ctx.beginPath();
  ctx.ellipse(-7, 2, 4.4, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tier 2 Floating Spinning Golden Crown Aura
  if (tier === 2) {
    const hover = Math.sin(time * 4.8) * 1.8;
    const cy = -28 + hover;
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-6.5, cy + 5);
    ctx.lineTo(-8, cy - 3);
    ctx.lineTo(-2.5, cy + 1);
    ctx.lineTo(0, cy - 5);
    ctx.lineTo(2.5, cy + 1);
    ctx.lineTo(8, cy - 3);
    ctx.lineTo(6.5, cy + 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawStarSparkle(ctx, 0, cy - 6, 3.8, '#FFFFFF');
  }
}

function drawBuffIndicator(ctx: CanvasRenderingContext2D, time: number): void {
  // Subtle golden ground boost ring
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 2, 22, 15.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 3 floating upward golden chevron arrows
  for (let i = 0; i < 3; i++) {
    const cycle = (time * 1.3 + i * 0.33) % 1;
    const ax = (i - 1) * 14;
    const ay = 2 - cycle * 24;
    const alpha = Math.sin(cycle * Math.PI);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ax - 3.5, ay + 2);
    ctx.lineTo(ax, ay - 2.2);
    ctx.lineTo(ax + 3.5, ay + 2);
    ctx.stroke();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  }
}

export function drawBtdTower(
  ctx: CanvasRenderingContext2D,
  kind: TowerKind,
  tier: 0 | 1 | 2,
  x: number,
  y: number,
  angle: number,
  recoil: number,
  time: number,
  opts: BtdTowerDrawOpts
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  drawTowerPedestal(ctx, kind, tier, time, opts);

  switch (kind) {
    case 'archer':
      drawArcherTower(ctx, tier, angle, recoil, time, opts);
      break;
    case 'mortar':
      drawMortarTower(ctx, tier, angle, recoil, time, opts);
      break;
    case 'frost':
      drawFrostTower(ctx, tier, angle, recoil, time, opts);
      break;
    case 'tesla':
      drawTeslaTower(ctx, tier, angle, recoil, time, opts);
      break;
    case 'inferno':
      drawInfernoTower(ctx, tier, time, opts);
      break;
    case 'banner':
      drawBannerTower(ctx, tier, time, opts);
      break;
  }

  if (opts.buffed) {
    drawBuffIndicator(ctx, time);
  }

  ctx.restore();
}

// ============================================================================
// 4. BUILD DOCK TOWER ICON
// ============================================================================

export function drawBtdTowerIcon(
  ctx: CanvasRenderingContext2D,
  kind: TowerKind,
  x: number,
  y: number,
  scale: number,
  skin: UnitSkinPalette,
  goldTemple: boolean
): void {
  ctx.save();
  ctx.translate(x, y + 3 * scale);
  ctx.scale(scale, scale);
  drawBtdTower(ctx, kind, 1, 0, 0, -Math.PI * 0.18, 0, 0, {
    skin,
    goldTemple,
    buffed: false,
    lockedHeat: 0.45,
  });
  ctx.restore();
}

// ============================================================================
// 5. EXPRESSIVE BTD6-STYLE MONSTERS & BOSSES
// ============================================================================

function drawEnemyStatusOverlays(
  ctx: CanvasRenderingContext2D,
  r: number,
  time: number,
  opts: BtdEnemyDrawOpts
): void {
  // Slowed: icy cyan rim + drifting snowflakes
  if (opts.slowed && !opts.frozen) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -r * 0.1, r * 1.16, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 3; i++) {
      const a = time * 2.8 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * (r * 1.1);
      const sy = -r * 0.2 + Math.sin(a) * (r * 0.7);
      drawStarSparkle(ctx, sx, sy, 3.2, '#E0F2FE');
    }
  }

  // Frozen: translucent gleaming 3D Ice Cube
  if (opts.frozen) {
    const s = r * 1.18;
    ctx.save();
    const iceGrad = ctx.createLinearGradient(-s, -s * 1.1, s, s);
    iceGrad.addColorStop(0, 'rgba(224, 242, 254, 0.72)');
    iceGrad.addColorStop(0.5, 'rgba(125, 211, 252, 0.48)');
    iceGrad.addColorStop(1, 'rgba(2, 132, 199, 0.62)');
    ctx.fillStyle = iceGrad;
    ctx.strokeStyle = '#0369A1';
    ctx.lineWidth = 2;
    roundRectPath(ctx, -s, -s * 1.1, s * 2, s * 1.95, 5);
    ctx.fill();
    ctx.stroke();

    // Top 3D ice bevel highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    roundRectPath(ctx, -s + 3, -s * 1.1 + 3, s * 2 - 6, s * 0.55, 3);
    ctx.fill();

    // Diagonal glass sheen streaks
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-s * 0.6, s * 0.35);
    ctx.lineTo(s * 0.15, -s * 0.65);
    ctx.moveTo(0, s * 0.45);
    ctx.lineTo(s * 0.55, -s * 0.35);
    ctx.stroke();
    ctx.restore();
  }

  // Burning: dancing cartoon flame tongues
  if (opts.burning) {
    for (let i = -1; i <= 1; i++) {
      const fx = i * r * 0.48;
      const flicker = Math.sin(time * 18 + i * 2.1) * 2.5;
      const fh = r * 0.62 + flicker * 0.5;
      const fy = -r * 0.72;
      ctx.fillStyle = '#F97316';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(fx - 3.6, fy + 2);
      ctx.quadraticCurveTo(fx - 4, fy - fh * 0.6, fx + flicker * 0.35, fy - fh);
      ctx.quadraticCurveTo(fx + 4, fy - fh * 0.6, fx + 3.6, fy + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(fx - 1.8, fy + 1);
      ctx.quadraticCurveTo(fx, fy - fh * 0.65, fx + 1.8, fy + 1);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Hit Flash: crisp bright white impact flash
  if (opts.hitFlash) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.arc(0, -r * 0.15, r * 1.05, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawBtdEnemy(
  ctx: CanvasRenderingContext2D,
  kind: EnemyKind,
  x: number,
  y: number,
  radius: number,
  hpRatio: number,
  time: number,
  opts: BtdEnemyDrawOpts
): void {
  const dir = opts.facingX < 0 ? -1 : 1;
  const speedFreq =
    kind === 'rat' ? 16 : kind === 'rider' ? 14 : kind === 'golem' || kind === 'boss_titan' ? 6.5 : 10;
  const phase = x * 0.05 + y * 0.03;
  const hopRaw = opts.frozen ? 0 : Math.abs(Math.sin(time * speedFreq + phase));
  const hopY = -hopRaw * Math.min(5, radius * 0.28);
  const scaleX = opts.frozen ? 1 : 1 + (0.5 - hopRaw) * 0.1;
  const scaleY = opts.frozen ? 1 : 1 + (hopRaw - 0.5) * 0.12;

  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Ground drop shadow (shrinks slightly when hopping)
  drawSoftShadow(
    ctx,
    0,
    radius * 0.78,
    radius * (0.92 - hopRaw * 0.12),
    radius * 0.42,
    0.32
  );

  // Squash-and-stretch bouncy transform + facing flip
  ctx.save();
  ctx.translate(0, hopY);
  ctx.scale(dir * scaleX, scaleY);
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.8, Math.min(2.4, radius * 0.14));

  const r = radius;

  switch (kind) {
    case 'goblin': {
      // Pointy green ears
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 0.3);
      ctx.lineTo(-r * 1.45, -r * 0.65);
      ctx.lineTo(-r * 0.5, r * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Chunky green body/head
      const g = ctx.createRadialGradient(-r * 0.25, -r * 0.35, 1, 0, 0, r * 1.1);
      g.addColorStop(0, '#86EFAC');
      g.addColorStop(0.55, '#22C55E');
      g.addColorStop(1, '#15803D');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -r * 0.05, r * 0.92, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Red bandanna across forehead
      ctx.fillStyle = '#EF4444';
      roundRectPath(ctx, -r * 0.85, -r * 0.68, r * 1.7, r * 0.36, 3);
      ctx.fill();
      ctx.stroke();
      // Trailing bandanna knot
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, -r * 0.5);
      ctx.lineTo(-r * 1.35, -r * 0.25);
      ctx.lineTo(-r * 1.15, -r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Mischievous yellow eyes
      drawGlossyEye(ctx, r * 0.22, -r * 0.1, r * 0.27, 0.35, 0, '#FEF08A', '#111827');
      drawGlossyEye(ctx, -r * 0.26, -r * 0.1, r * 0.24, 0.35, 0, '#FEF08A', '#111827');

      // Tiny wooden club swinging in front
      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.ellipse(r * 0.85, r * 0.1, r * 0.26, r * 0.52, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'grunt': {
      // Chunky broad Orc Grunt torso & head
      const g = ctx.createRadialGradient(-r * 0.2, -r * 0.3, 1.5, 0, 0, r * 1.15);
      g.addColorStop(0, '#BEF264');
      g.addColorStop(0.55, '#65A30D');
      g.addColorStop(1, '#365314');
      ctx.fillStyle = g;
      roundRectPath(ctx, -r * 0.92, -r * 0.9, r * 1.84, r * 1.75, r * 0.65);
      ctx.fill();
      ctx.stroke();

      // Spiked steel shoulder pad
      ctx.fillStyle = '#64748B';
      ctx.beginPath();
      ctx.arc(-r * 0.65, r * 0.1, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, -r * 0.15);
      ctx.lineTo(-r * 1.25, -r * 0.45);
      ctx.lineTo(-r * 0.6, -r * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Small horns
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, -r * 0.82);
      ctx.lineTo(-r * 0.65, -r * 1.25);
      ctx.lineTo(-r * 0.1, -r * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.4, -r * 0.82);
      ctx.lineTo(r * 0.65, -r * 1.25);
      ctx.lineTo(r * 0.1, -r * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Angry eyes + underbite tusks
      drawGlossyEye(ctx, r * 0.28, -r * 0.22, r * 0.22, 0.3, 0, '#FEF08A', '#7F1D1D');
      drawGlossyEye(ctx, -r * 0.22, -r * 0.22, r * 0.22, 0.3, 0, '#FEF08A', '#7F1D1D');
      // Mean furrowed brow
      ctx.beginPath();
      ctx.moveTo(-r * 0.48, -r * 0.48);
      ctx.lineTo(r * 0.05, -r * 0.34);
      ctx.lineTo(r * 0.55, -r * 0.48);
      ctx.stroke();
      // White tusks
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-r * 0.15, r * 0.35);
      ctx.lineTo(-r * 0.05, r * 0.08);
      ctx.lineTo(r * 0.1, r * 0.35);
      ctx.moveTo(r * 0.3, r * 0.35);
      ctx.lineTo(r * 0.42, r * 0.08);
      ctx.lineTo(r * 0.52, r * 0.35);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'knight': {
      // Heavy silver-armored Shield Knight
      const armor = ctx.createLinearGradient(-r, -r, r, r);
      armor.addColorStop(0, '#F8FAFC');
      armor.addColorStop(0.5, '#94A3B8');
      armor.addColorStop(1, '#334155');

      // Red helmet plume
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.ellipse(-r * 0.2, -r * 1.02, r * 0.55, r * 0.26, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Great helm & armored torso
      ctx.fillStyle = armor;
      roundRectPath(ctx, -r * 0.82, -r * 0.9, r * 1.56, r * 1.72, r * 0.5);
      ctx.fill();
      ctx.stroke();

      // Visor slit
      ctx.fillStyle = '#0F172A';
      roundRectPath(ctx, -r * 0.25, -r * 0.38, r * 0.9, r * 0.24, 2);
      ctx.fill();

      // Gleaming Kite Shield held in front
      const sg = ctx.createLinearGradient(0, -r * 0.5, r * 1.2, r * 0.9);
      sg.addColorStop(0, '#F1F5F9');
      sg.addColorStop(0.55, '#CBD5E1');
      sg.addColorStop(1, '#475569');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(r * 0.15, -r * 0.52);
      ctx.lineTo(r * 1.12, -r * 0.42);
      ctx.lineTo(r * 1.02, r * 0.42);
      ctx.lineTo(r * 0.58, r * 0.88);
      ctx.lineTo(r * 0.12, r * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Shield emblem stripe
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(r * 0.62, -r * 0.32);
      ctx.lineTo(r * 0.62, r * 0.62);
      ctx.moveTo(r * 0.28, r * 0.1);
      ctx.lineTo(r * 0.94, r * 0.1);
      ctx.stroke();

      // Visible armor crack lines when hpRatio < 0.55!
      if (hpRatio < 0.55) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(r * 0.22, -r * 0.2);
        ctx.lineTo(r * 0.55, r * 0.05);
        ctx.lineTo(r * 0.42, r * 0.32);
        ctx.lineTo(r * 0.82, r * 0.52);
        ctx.moveTo(-r * 0.5, -r * 0.65);
        ctx.lineTo(-r * 0.2, -r * 0.4);
        ctx.stroke();
      }
      break;
    }

    case 'rat': {
      // Wiggly animated pink tail
      const wag = Math.sin(time * 22 + phase) * 3.2;
      ctx.strokeStyle = '#F472B6';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, r * 0.2);
      ctx.quadraticCurveTo(-r * 1.5, -r * 0.2 + wag, -r * 1.9, r * 0.1 - wag * 0.5);
      ctx.stroke();

      // Zippy purple-grey rodent body
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.7;
      const rg = ctx.createRadialGradient(-r * 0.1, -r * 0.2, 1, 0, 0, r * 1.2);
      rg.addColorStop(0, '#A78BFA');
      rg.addColorStop(0.55, '#64748B');
      rg.addColorStop(1, '#334155');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.12, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Big round pink-lined ears
      ctx.fillStyle = '#64748B';
      ctx.beginPath();
      ctx.arc(-r * 0.15, -r * 0.72, r * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F9A8D4';
      ctx.beginPath();
      ctx.arc(-r * 0.12, -r * 0.72, r * 0.24, 0, Math.PI * 2);
      ctx.fill();

      // Pink snout & beady red eye
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.arc(r * 1.05, r * 0.04, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(r * 0.52, -r * 0.18, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'shaman': {
      // Hooded purple mystic cloak
      const cg = ctx.createLinearGradient(0, -r, 0, r);
      cg.addColorStop(0, '#A855F7');
      cg.addColorStop(1, '#4C1D95');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.05);
      ctx.quadraticCurveTo(r * 0.95, -r * 0.3, r * 0.85, r * 0.85);
      ctx.lineTo(-r * 0.85, r * 0.85);
      ctx.quadraticCurveTo(-r * 0.95, -r * 0.3, 0, -r * 1.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Feathered tribal mask
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.ellipse(-r * 0.3, -r * 1.15, r * 0.18, r * 0.42, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2DD4BF';
      ctx.beginPath();
      ctx.ellipse(r * 0.25, -r * 1.15, r * 0.18, r * 0.42, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FEF3C7';
      roundRectPath(ctx, -r * 0.48, -r * 0.62, r * 0.96, r * 0.82, 4);
      ctx.fill();
      ctx.stroke();

      // Glowing emerald eyes
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(-r * 0.16, -r * 0.25, r * 0.16, 0, Math.PI * 2);
      ctx.arc(r * 0.22, -r * 0.25, r * 0.16, 0, Math.PI * 2);
      ctx.fill();

      // Glowing emerald healing staff
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(r * 0.88, r * 0.78);
      ctx.lineTo(r * 0.95, -r * 0.72);
      ctx.stroke();

      const healPulse = 1 + Math.sin(time * 7) * 0.2;
      ctx.fillStyle = '#4ADE80';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(r * 0.95, -r * 0.85, r * 0.34 * healPulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'rider': {
      // Streaming red war-banner trailing behind
      const wave = Math.sin(time * 14) * 3;
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, -r * 1.25);
      ctx.quadraticCurveTo(-r * 1.2, -r * 1.35 + wave, -r * 1.75, -r * 0.95 + wave);
      ctx.lineTo(-r * 0.45, -r * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Fierce leaping Warg wolf body
      const wg = ctx.createLinearGradient(0, -r * 0.3, 0, r * 0.8);
      wg.addColorStop(0, '#94A3B8');
      wg.addColorStop(1, '#334155');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.22, r * 1.08, r * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Warg snarling head & pointed ears
      ctx.beginPath();
      ctx.arc(r * 0.85, -r * 0.02, r * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(r * 1.02, -r * 0.14, r * 0.14, 0, Math.PI * 2);
      ctx.fill();

      // Hunched rider on top
      ctx.fillStyle = '#FB923C';
      ctx.beginPath();
      ctx.arc(-r * 0.08, -r * 0.55, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawGlossyEye(ctx, r * 0.1, -r * 0.6, r * 0.16, 0.4, 0, '#FEF08A', '#111827');
      break;
    }

    case 'golem': {
      // Massive craggy faceted Stone Golem
      const gg = ctx.createRadialGradient(-r * 0.25, -r * 0.35, 2, 0, 0, r * 1.2);
      gg.addColorStop(0, '#A8A29E');
      gg.addColorStop(0.55, '#57534E');
      gg.addColorStop(1, '#292524');
      ctx.fillStyle = gg;

      // Broad angular granite shoulders
      ctx.beginPath();
      ctx.moveTo(-r * 0.98, r * 0.1);
      ctx.lineTo(-r * 0.86, -r * 0.72);
      ctx.lineTo(-r * 0.25, -r * 0.98);
      ctx.lineTo(r * 0.45, -r * 0.92);
      ctx.lineTo(r * 0.98, -r * 0.48);
      ctx.lineTo(r * 0.92, r * 0.45);
      ctx.lineTo(r * 0.42, r * 0.88);
      ctx.lineTo(-r * 0.55, r * 0.86);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Moss patch on shoulder
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.ellipse(-r * 0.38, -r * 0.78, r * 0.38, r * 0.18, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing amber rune eyes & chest core
      const glow = 0.75 + 0.25 * Math.sin(time * 5);
      ctx.fillStyle = `rgba(251, 191, 36, ${glow})`;
      ctx.beginPath();
      ctx.arc(-r * 0.22, -r * 0.22, r * 0.18, 0, Math.PI * 2);
      ctx.arc(r * 0.34, -r * 0.22, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      // Chest diamond rune
      ctx.beginPath();
      ctx.moveTo(r * 0.06, r * 0.08);
      ctx.lineTo(r * 0.28, r * 0.34);
      ctx.lineTo(r * 0.06, r * 0.6);
      ctx.lineTo(-r * 0.16, r * 0.34);
      ctx.closePath();
      ctx.fill();

      // Granite crack lines as HP drops
      if (hpRatio < 0.7) {
        ctx.strokeStyle = '#1C1917';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(-r * 0.7, -r * 0.2);
        ctx.lineTo(-r * 0.2, r * 0.12);
        ctx.lineTo(-r * 0.45, r * 0.55);
        if (hpRatio < 0.4) {
          ctx.moveTo(r * 0.72, -r * 0.1);
          ctx.lineTo(r * 0.32, r * 0.25);
        }
        ctx.stroke();
      }
      break;
    }

    case 'boss_ogre': {
      // Towering Crimson Ogre Warlord
      const og = ctx.createRadialGradient(-r * 0.25, -r * 0.35, 3, 0, 0, r * 1.25);
      og.addColorStop(0, '#F87171');
      og.addColorStop(0.55, '#DC2626');
      og.addColorStop(1, '#7F1D1D');
      ctx.fillStyle = og;
      roundRectPath(ctx, -r * 0.95, -r * 0.92, r * 1.9, r * 1.78, r * 0.62);
      ctx.fill();
      ctx.stroke();

      // Massive spiked steel pauldrons
      for (const sx of [-r * 0.85, r * 0.85]) {
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.arc(sx, -r * 0.05, r * 0.44, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.moveTo(sx, -r * 0.38);
        ctx.lineTo(sx + Math.sign(sx) * r * 0.35, -r * 0.75);
        ctx.lineTo(sx - Math.sign(sx) * r * 0.15, -r * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Iron jawplate & huge tusks
      ctx.fillStyle = '#334155';
      roundRectPath(ctx, -r * 0.58, r * 0.18, r * 1.16, r * 0.52, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.moveTo(-r * 0.38, r * 0.25);
      ctx.lineTo(-r * 0.48, -r * 0.12);
      ctx.lineTo(-r * 0.16, r * 0.22);
      ctx.moveTo(r * 0.38, r * 0.25);
      ctx.lineTo(r * 0.48, -r * 0.12);
      ctx.lineTo(r * 0.16, r * 0.22);
      ctx.fill();
      ctx.stroke();

      // Furious glowing yellow eyes
      drawGlossyEye(ctx, -r * 0.26, -r * 0.28, r * 0.21, 0.35, 0, '#FDE047', '#7F1D1D');
      drawGlossyEye(ctx, r * 0.32, -r * 0.28, r * 0.21, 0.35, 0, '#FDE047', '#7F1D1D');

      // Jagged Warlord Gold Crown
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, -r * 0.78);
      ctx.lineTo(-r * 0.62, -r * 1.28);
      ctx.lineTo(-r * 0.2, -r * 0.96);
      ctx.lineTo(0, -r * 1.38);
      ctx.lineTo(r * 0.2, -r * 0.96);
      ctx.lineTo(r * 0.62, -r * 1.28);
      ctx.lineTo(r * 0.55, -r * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Huge swinging double-bladed war-axe
      const swing = Math.sin(time * 5.5) * 0.25;
      ctx.save();
      ctx.translate(r * 0.95, r * 0.2);
      ctx.rotate(swing);
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.6);
      ctx.lineTo(0, -r * 0.85);
      ctx.stroke();
      ctx.fillStyle = '#CBD5E1';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.75);
      ctx.quadraticCurveTo(r * 0.58, -r * 0.95, r * 0.5, -r * 0.25);
      ctx.lineTo(0, -r * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'boss_drake': {
      // Animated flapping translucent crystalline ice wings!
      const flap = Math.sin(time * 9.5) * 0.42;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(-r * 0.1, -r * 0.1);
        ctx.rotate(side * (0.45 + flap));
        const wg = ctx.createLinearGradient(0, 0, -r * 1.4, -r * 1.1);
        wg.addColorStop(0, 'rgba(224, 242, 254, 0.85)');
        wg.addColorStop(0.55, 'rgba(56, 189, 248, 0.72)');
        wg.addColorStop(1, 'rgba(2, 132, 199, 0.8)');
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-r * 0.55, -r * 1.35 * side);
        ctx.lineTo(-r * 1.38, -r * 0.85 * side);
        ctx.lineTo(-r * 0.9, -r * 0.2 * side);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Sweeping spiked crystal tail
      ctx.fillStyle = '#0284C7';
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, r * 0.18);
      ctx.quadraticCurveTo(-r * 1.45, r * 0.55, -r * 1.75, -r * 0.05);
      ctx.lineTo(-r * 1.15, -r * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Armored sapphire dragon body
      const dg = ctx.createRadialGradient(0, -r * 0.25, 3, 0, 0, r * 1.15);
      dg.addColorStop(0, '#7DD3FC');
      dg.addColorStop(0.55, '#0EA5E9');
      dg.addColorStop(1, '#0C4A6E');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.96, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Horned dragon snout
      ctx.fillStyle = '#38BDF8';
      roundRectPath(ctx, r * 0.35, -r * 0.45, r * 0.82, r * 0.65, r * 0.28);
      ctx.fill();
      ctx.stroke();

      // Crystalline ice horns
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath();
      ctx.moveTo(r * 0.35, -r * 0.42);
      ctx.lineTo(-r * 0.1, -r * 1.05);
      ctx.lineTo(r * 0.62, -r * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Fierce glowing cyan eye
      drawGlossyEye(ctx, r * 0.62, -r * 0.18, r * 0.2, 0.35, 0, '#FFFFFF', '#0284C7');
      break;
    }

    case 'boss_titan': {
      // Colossal Obsidian Titan with pulsing molten lava veins!
      const magma = 0.65 + 0.35 * Math.sin(time * 5.2);
      const tg = ctx.createRadialGradient(-r * 0.2, -r * 0.3, 3, 0, 0, r * 1.25);
      tg.addColorStop(0, '#475569');
      tg.addColorStop(0.45, '#1E1B4B');
      tg.addColorStop(1, '#09090B');
      ctx.fillStyle = tg;

      // Hulking angular basalt colossus silhouette
      ctx.beginPath();
      ctx.moveTo(-r * 1.02, r * 0.2);
      ctx.lineTo(-r * 0.92, -r * 0.72);
      ctx.lineTo(-r * 0.42, -r * 1.02);
      ctx.lineTo(r * 0.42, -r * 1.02);
      ctx.lineTo(r * 0.92, -r * 0.72);
      ctx.lineTo(r * 1.02, r * 0.2);
      ctx.lineTo(r * 0.62, r * 0.9);
      ctx.lineTo(-r * 0.62, r * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Massive fiery-knuckled obsidian gauntlets
      for (const gx of [-r * 0.98, r * 0.98]) {
        ctx.fillStyle = '#1E1B4B';
        ctx.beginPath();
        ctx.arc(gx, r * 0.32, r * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = `rgba(249, 115, 22, ${magma})`;
        ctx.beginPath();
        ctx.arc(gx, r * 0.32, r * 0.17, 0, Math.PI * 2);
        ctx.fill();
      }

      // Pulsing molten magma veins spider-webbing across armor
      ctx.strokeStyle = `rgba(249, 115, 22, ${magma})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.55);
      ctx.lineTo(-r * 0.25, -r * 0.08);
      ctx.lineTo(0, r * 0.25);
      ctx.lineTo(r * 0.28, -r * 0.08);
      ctx.lineTo(r * 0.72, -r * 0.55);
      ctx.moveTo(0, r * 0.25);
      ctx.lineTo(-r * 0.38, r * 0.68);
      ctx.moveTo(0, r * 0.25);
      ctx.lineTo(r * 0.38, r * 0.68);
      ctx.stroke();

      // Blazing furnace chest core
      const core = ctx.createRadialGradient(0, r * 0.22, 1, 0, r * 0.22, r * 0.38);
      core.addColorStop(0, '#FFFFFF');
      core.addColorStop(0.45, '#FDE047');
      core.addColorStop(1, '#DC2626');
      ctx.fillStyle = core;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, r * 0.22, r * 0.32 * (0.94 + magma * 0.1), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Horned fiery obsidian crown
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, -r * 0.85);
      ctx.lineTo(-r * 0.82, -r * 1.42);
      ctx.lineTo(-r * 0.22, -r * 1.02);
      ctx.lineTo(0, -r * 1.48);
      ctx.lineTo(r * 0.22, -r * 1.02);
      ctx.lineTo(r * 0.82, -r * 1.42);
      ctx.lineTo(r * 0.62, -r * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Blazing white-orange eyes
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, -r * 0.42, r * 0.2, r * 0.12, 0.25, 0, Math.PI * 2);
      ctx.ellipse(r * 0.28, -r * 0.42, r * 0.2, r * 0.12, -0.25, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore(); // end squash/facing transform

  // Layered status overlays (drawn upright in world space)
  drawEnemyStatusOverlays(ctx, radius, time, opts);

  ctx.restore();
}
