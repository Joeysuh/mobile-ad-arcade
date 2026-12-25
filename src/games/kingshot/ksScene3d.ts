// True 3D Three.js WebGL Medieval Battlefield Renderer for Kingshot 3D: Grand Defense
// Owned by @scene-3d. Implements Kingshot3DSceneApi from ks3dTypes.ts.

import * as THREE from 'three';
import type {
  AltarKind,
  AllyUnit,
  BarracksBranch,
  Biome3DDef,
  BiomeId,
  Bridge3DDef,
  Chapter3DDef,
  CoinArc3D,
  GovernorRuntime,
  GroundCoin3D,
  HeroCustomizationLoadout,
  HeroId,
  HeroUnit,
  InvasionGate3DDef,
  Kingshot3DSceneApi,
  Ks3DSnapshot,
  Meteor3D,
  PlotRuntime,
  ProjectedPoint2D,
  Projectile3D,
  RebelKind,
  RebelUnit,
  Scenery3DDef,
  Shockwave3D,
  StrongholdRuntime,
  Terrace3DDef,
  TowerBranch,
  TowerSpec,
  TrailSkinPalette,
  UnitSkinPalette,
  WeatherKind,
  WorldPoint,
  WorldPos2D,
} from './ks3dTypes';
import { WORLD_HALF_X, WORLD_HALF_Z } from './ks3dTypes';

// ============================================================================
// 1. Default Palettes & Visual Metadata
// ============================================================================

const DEFAULT_BIOMES: Record<BiomeId, Biome3DDef> = {
  meadow: {
    id: 'meadow',
    name: 'Sunmeadow',
    skyTop: '#38BDF8',
    skyHorizon: '#BAE6FD',
    fogColor: '#C7E8F9',
    fogNear: 55,
    fogFar: 130,
    sunColor: '#FFF4D6',
    sunIntensity: 1.75,
    ambientColor: '#D6ECFF',
    ambientIntensity: 0.65,
    hemiSkyColor: '#93C5FD',
    hemiGroundColor: '#5C4A33',
    grassMain: '#5EA844',
    grassAccent: '#78C257',
    cliffColor: '#8B6B4A',
    cliffDark: '#59422D',
    roadMain: '#C9B38C',
    roadBorder: '#8D7757',
    treeFoliage: '#2F7D32',
    treeFoliageDark: '#1E5622',
    treeTrunk: '#6B4423',
    rockColor: '#8A939E',
    waterColor: '#2596BE',
    waterFoamColor: '#E0F7FA',
    weather: 'pollen',
    weatherColor: '#FEF08A',
    nightSkyColor: '#1E293B',
    nightFogColor: '#27354F',
    nightSunColor: '#93C5FD',
  },
  river: {
    id: 'river',
    name: 'Timberbridge',
    skyTop: '#0284C7',
    skyHorizon: '#BAE6FD',
    fogColor: '#B8DFF5',
    fogNear: 55,
    fogFar: 130,
    sunColor: '#FFF7E0',
    sunIntensity: 1.7,
    ambientColor: '#CDE8FF',
    ambientIntensity: 0.65,
    hemiSkyColor: '#7DD3FC',
    hemiGroundColor: '#4E5338',
    grassMain: '#4F9E4C',
    grassAccent: '#69B863',
    cliffColor: '#7C654B',
    cliffDark: '#4D3C2B',
    roadMain: '#C7B698',
    roadBorder: '#887A61',
    treeFoliage: '#287233',
    treeFoliageDark: '#1B4E23',
    treeTrunk: '#634022',
    rockColor: '#7D8B97',
    waterColor: '#1D84B5',
    waterFoamColor: '#E0F2FE',
    weather: 'mist',
    weatherColor: '#E0F2FE',
    nightSkyColor: '#172554',
    nightFogColor: '#1E3A5F',
    nightSunColor: '#7DD3FC',
  },
  autumn: {
    id: 'autumn',
    name: 'Autumn Ridge',
    skyTop: '#D97706',
    skyHorizon: '#FDE68A',
    fogColor: '#F3D5A5',
    fogNear: 52,
    fogFar: 125,
    sunColor: '#FFD599',
    sunIntensity: 1.7,
    ambientColor: '#FFE4BA',
    ambientIntensity: 0.65,
    hemiSkyColor: '#FDBA74',
    hemiGroundColor: '#6B4226',
    grassMain: '#9A8B3C',
    grassAccent: '#B7A245',
    cliffColor: '#7E5438',
    cliffDark: '#4E3220',
    roadMain: '#C3A47B',
    roadBorder: '#876B4B',
    treeFoliage: '#D95D24',
    treeFoliageDark: '#9A3412',
    treeTrunk: '#5C3A21',
    rockColor: '#7C746E',
    waterColor: '#2B6CB0',
    waterFoamColor: '#FEF3C7',
    weather: 'leaves',
    weatherColor: '#F97316',
    nightSkyColor: '#2C1826',
    nightFogColor: '#3D2234',
    nightSunColor: '#FDBA74',
  },
  frost: {
    id: 'frost',
    name: 'Frostpine Glacier',
    skyTop: '#3B82F6',
    skyHorizon: '#DBEAFE',
    fogColor: '#D6E8FA',
    fogNear: 50,
    fogFar: 125,
    sunColor: '#EFF6FF',
    sunIntensity: 1.65,
    ambientColor: '#DBEAFE',
    ambientIntensity: 0.72,
    hemiSkyColor: '#BFDBFE',
    hemiGroundColor: '#64748B',
    grassMain: '#DCE9F5',
    grassAccent: '#F1F7FD',
    cliffColor: '#64748B',
    cliffDark: '#334155',
    roadMain: '#94A3B8',
    roadBorder: '#64748B',
    treeFoliage: '#2F6B60',
    treeFoliageDark: '#1C4740',
    treeTrunk: '#4F3B2C',
    rockColor: '#94A3B8',
    waterColor: '#38BDF8',
    waterFoamColor: '#F8FAFC',
    snowCap: true,
    weather: 'snow',
    weatherColor: '#FFFFFF',
    nightSkyColor: '#0F172A',
    nightFogColor: '#1E293B',
    nightSunColor: '#93C5FD',
  },
  volcanic: {
    id: 'volcanic',
    name: 'Crimson Gorge',
    skyTop: '#7F1D1D',
    skyHorizon: '#FB923C',
    fogColor: '#8A3B2D',
    fogNear: 48,
    fogFar: 118,
    sunColor: '#FDBA74',
    sunIntensity: 1.6,
    ambientColor: '#FCA5A5',
    ambientIntensity: 0.58,
    hemiSkyColor: '#F97316',
    hemiGroundColor: '#2E1A16',
    grassMain: '#4B3E3B',
    grassAccent: '#634A42',
    cliffColor: '#3A2C2A',
    cliffDark: '#201716',
    roadMain: '#70605B',
    roadBorder: '#473A36',
    treeFoliage: '#991B1B',
    treeFoliageDark: '#450A0A',
    treeTrunk: '#2D211F',
    rockColor: '#443C3C',
    waterColor: '#EA580C',
    waterFoamColor: '#FDE047',
    lavaGlow: '#F97316',
    weather: 'embers',
    weatherColor: '#FB923C',
    nightSkyColor: '#1C0B0E',
    nightFogColor: '#361317',
    nightSunColor: '#FB923C',
  },
  imperium: {
    id: 'imperium',
    name: 'Obsidian Imperium',
    skyTop: '#312E81',
    skyHorizon: '#C084FC',
    fogColor: '#4C3B78',
    fogNear: 50,
    fogFar: 122,
    sunColor: '#FDE68A',
    sunIntensity: 1.65,
    ambientColor: '#DDD6FE',
    ambientIntensity: 0.65,
    hemiSkyColor: '#A78BFA',
    hemiGroundColor: '#2E2342',
    grassMain: '#474259',
    grassAccent: '#5C5470',
    cliffColor: '#2E293B',
    cliffDark: '#1A1624',
    roadMain: '#8A7F9B',
    roadBorder: '#C5A059',
    treeFoliage: '#5B21B6',
    treeFoliageDark: '#3B0764',
    treeTrunk: '#2E2238',
    rockColor: '#524B63',
    waterColor: '#6D28D9',
    waterFoamColor: '#F5D0FE',
    lavaGlow: '#A855F7',
    weather: 'arcane',
    weatherColor: '#E879F9',
    nightSkyColor: '#120C24',
    nightFogColor: '#241842',
    nightSunColor: '#C084FC',
  },
};

interface HeroVisualStyle {
  armor: string;
  cloak: string;
  accent: string;
  skin: string;
  weapon: 'bow' | 'shield_sword' | 'staff' | 'lance' | 'twin_blades' | 'cannon_hammer';
}

const HERO_STYLES: Record<HeroId, HeroVisualStyle> = {
  quinn: { armor: '#15803D', cloak: '#166534', accent: '#FACC15', skin: '#F5CBA7', weapon: 'bow' },
  howard: { armor: '#2563EB', cloak: '#1E3A8A', accent: '#E2E8F0', skin: '#F0C4A0', weapon: 'shield_sword' },
  gordon: { armor: '#7E22CE', cloak: '#4C1D95', accent: '#38BDF8', skin: '#EBC2A4', weapon: 'staff' },
  chenko: { armor: '#DC2626', cloak: '#991B1B', accent: '#FDE047', skin: '#F2C6A0', weapon: 'lance' },
  jabel: { armor: '#0F766E', cloak: '#134E4A', accent: '#2DD4BF', skin: '#D9A077', weapon: 'twin_blades' },
  saul: { armor: '#B45309', cloak: '#78350F', accent: '#FDBA74', skin: '#ECC09B', weapon: 'cannon_hammer' },
};

const DEFAULT_SKIN: UnitSkinPalette = {
  id: 'royal-blue',
  name: 'Royal Guard',
  tagline: 'Classic',
  body: '#2563EB',
  dark: '#1E3A8A',
  accent: '#FACC15',
  cape: '#DC2626',
  glow: '#60A5FA',
  helmetTrim: '#FDE047',
};

const DEFAULT_TRAIL: TrailSkinPalette = {
  id: 'gold-spark',
  name: 'Royal Dust',
  tagline: 'Spark',
  colors: ['#FACC15', '#FDE047', '#38BDF8'],
  primary: '#FACC15',
};

// ============================================================================
// 2. Procedural Canvas Texture Helpers
// ============================================================================

function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createGrassTexture(biome: Biome3DDef): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = biome.grassMain;
    ctx.fillRect(0, 0, size, size);
    const rng = seededRand(biome.id.length * 1337 + 42);
    // Soft organic patches
    for (let i = 0; i < 95; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 10 + rng() * 26;
      ctx.fillStyle = i % 3 === 0 ? biome.grassAccent : biome.grassMain;
      ctx.globalAlpha = 0.28 + rng() * 0.25;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fine blades / cracks / flagstones
    ctx.globalAlpha = 0.22;
    if (biome.id === 'imperium') {
      ctx.strokeStyle = '#9E8CB8';
      ctx.lineWidth = 2;
      for (let gx = 0; gx < size; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, size);
        ctx.stroke();
      }
      for (let gy = 0; gy < size; gy += 32) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(size, gy);
        ctx.stroke();
      }
    } else if (biome.id === 'volcanic') {
      ctx.strokeStyle = '#EA580C';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 18; i++) {
        const x = rng() * size;
        const y = rng() * size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rng() - 0.5) * 34, y + (rng() - 0.5) * 34);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = biome.grassAccent;
      ctx.lineWidth = 2;
      for (let i = 0; i < 240; i++) {
        const x = rng() * size;
        const y = rng() * size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rng() - 0.5) * 5, y - 4 - rng() * 5);
        ctx.stroke();
      }
    }
    // Tiny flowers or snow sparkles
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 36; i++) {
      const x = rng() * size;
      const y = rng() * size;
      ctx.fillStyle =
        biome.id === 'frost'
          ? '#FFFFFF'
          : biome.id === 'autumn'
            ? '#F97316'
            : biome.id === 'volcanic'
              ? '#FB923C'
              : biome.id === 'imperium'
                ? '#E879F9'
                : i % 2 === 0
                  ? '#FEF08A'
                  : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(x, y, 1.5 + rng() * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoadTexture(biome: Biome3DDef): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Boost contrast so roads read as crisp sunlit golden/royal highways in every biome
    const roadFill =
      biome.id === 'frost'
        ? '#C8B08A'
        : biome.id === 'volcanic'
          ? '#C89468'
          : biome.id === 'imperium'
            ? '#B5A189'
            : '#E5C687';
    const borderFill =
      biome.id === 'frost'
        ? '#7D6A52'
        : biome.id === 'volcanic'
          ? '#6E4630'
          : biome.id === 'imperium'
            ? '#C5A059'
            : '#9F7A46';

    ctx.fillStyle = borderFill;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = roadFill;
    ctx.fillRect(10, 0, w - 20, h);

    // Subtle sunlit center highlight along the medieval highway
    const roadGrad = ctx.createLinearGradient(10, 0, w - 10, 0);
    roadGrad.addColorStop(0, 'rgba(0,0,0,0.12)');
    roadGrad.addColorStop(0.5, 'rgba(255,248,214,0.22)');
    roadGrad.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = roadGrad;
    ctx.fillRect(10, 0, w - 20, h);

    const rng = seededRand(9012);
    // Recessed cobblestone pavers with warm sunlit highlights
    for (let row = 0; row < 16; row++) {
      const y = row * 16;
      const offset = (row % 2) * 10;
      for (let col = 0; col < 5; col++) {
        const x = 14 + col * 20 + offset - 6;
        if (x < 10 || x > w - 26) continue;
        const shade = rng() > 0.45 ? 'rgba(255,250,224,0.22)' : 'rgba(60,36,12,0.14)';
        ctx.fillStyle = shade;
        ctx.beginPath();
        ctx.roundRect(x, y + 2, 16, 12, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(52,32,12,0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    // Crisp curb shadow + golden edge highlight
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(9, 0, 2, h);
    ctx.fillRect(w - 11, 0, 2, h);
    ctx.fillStyle = 'rgba(255,243,196,0.32)';
    ctx.fillRect(11, 0, 2, h);
    ctx.fillRect(w - 13, 0, 2, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWaterTexture(biome: Biome3DDef): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = biome.waterColor || '#1D84B5';
    ctx.fillRect(0, 0, size, size);
    const foam = biome.waterFoamColor || '#E0F2FE';
    const rng = seededRand(4411);
    for (let i = 0; i < 42; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const len = 18 + rng() * 44;
      ctx.strokeStyle = foam;
      ctx.globalAlpha = 0.24 + rng() * 0.28;
      ctx.lineWidth = 2 + rng() * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len * 0.5, y + (rng() - 0.5) * 8, x + len, y);
      ctx.stroke();
    }
    // Edge foam strips
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = foam;
    ctx.fillRect(0, 0, 12, size);
    ctx.fillRect(size - 12, 0, 12, size);
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyTexture(topHex: string, horizonHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, topHex);
    grad.addColorStop(0.7, horizonHex);
    grad.addColorStop(1, horizonHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Radial Coin-Pour Progress Ring Shader (zero allocations per frame!)
function createPourRingMaterial(colorHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uHighlight: { value: 0 },
      uBaseColor: { value: new THREE.Color(colorHex) },
      uFillColor: { value: new THREE.Color('#FACC15') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uProgress;
      uniform float uTime;
      uniform float uHighlight;
      uniform vec3 uBaseColor;
      uniform vec3 uFillColor;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r < 0.56 || r > 1.0) discard;
        float angle = atan(p.y, p.x); // -PI..PI
        float normA = fract((angle + 1.5707963) / 6.2831853);
        float pulse = 0.78 + 0.22 * sin(uTime * 4.2);
        // Dashed outer blueprint ring
        float dash = step(0.35, fract(normA * 18.0 + uTime * 0.25));
        float outerRing = smoothstep(0.76, 0.80, r) * (1.0 - smoothstep(0.95, 1.0, r));
        float innerFill = smoothstep(0.58, 0.62, r) * (1.0 - smoothstep(0.92, 0.96, r));
        vec3 col = uBaseColor;
        float alpha = outerRing * (0.35 + 0.45 * dash) * (0.75 + 0.4 * uHighlight) * pulse;
        if (uProgress > 0.005 && normA <= uProgress) {
          col = mix(uFillColor, vec3(1.0, 0.98, 0.8), 0.35 * sin(uTime * 8.0) + 0.25);
          alpha = max(alpha, innerFill * 0.95);
        } else if (uHighlight > 0.1) {
          float innerGlow = smoothstep(0.56, 0.74, r) * (1.0 - smoothstep(0.74, 0.95, r));
          alpha = max(alpha, innerGlow * 0.42 * uHighlight * pulse);
        }
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
      }
    `,
  });
}

// ============================================================================
// 3. Shared Geometries & Disposal Helpers
// ============================================================================

function disposeObject3D(
  obj: THREE.Object3D,
  skipGeoms?: Set<THREE.BufferGeometry>,
  skipMats?: Set<THREE.Material>
): void {
  const seenGeoms = new Set<THREE.BufferGeometry>();
  const seenMats = new Set<THREE.Material>();
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (
      mesh.geometry &&
      !seenGeoms.has(mesh.geometry) &&
      (!skipGeoms || !skipGeoms.has(mesh.geometry))
    ) {
      seenGeoms.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      for (const m of mat) {
        if (m && !seenMats.has(m) && (!skipMats || !skipMats.has(m))) {
          seenMats.add(m);
          disposeMaterial(m);
        }
      }
    } else if (mat && !seenMats.has(mat) && (!skipMats || !skipMats.has(mat))) {
      seenMats.add(mat);
      disposeMaterial(mat);
    }
  });
}

function disposeMaterial(mat: THREE.Material): void {
  const std = mat as THREE.MeshStandardMaterial;
  if (std.map) std.map.dispose();
  if (std.emissiveMap) std.emissiveMap.dispose();
  mat.dispose();
}

function makeRibbonGeometry(
  points: WorldPoint[],
  width: number,
  yOffset: number,
  uvRepeatPerUnit = 0.28
): THREE.BufferGeometry {
  if (!points || points.length < 2) return new THREE.BufferGeometry();
  // Deduplicate near-coincident points so CatmullRomCurve3 never generates NaN tangents
  const vecs: THREE.Vector3[] = [];
  for (const p of points) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
    const v = new THREE.Vector3(p.x, (Number.isFinite(p.y) ? (p.y as number) : 0) + yOffset, p.z);
    if (vecs.length === 0 || vecs[vecs.length - 1].distanceToSquared(v) > 0.0025) {
      vecs.push(v);
    }
  }
  if (vecs.length < 2) return new THREE.BufferGeometry();

  // Smooth subdivision using CatmullRomCurve3 for graceful medieval curves
  const curve = new THREE.CatmullRomCurve3(vecs, false, 'catmullrom', 0.35);
  const totalLen = curve.getLength();
  if (!Number.isFinite(totalLen) || totalLen < 1e-4) return new THREE.BufferGeometry();
  const segments = Math.max(8, Math.min(84, Math.round(totalLen * 1.5)));
  const sampled = curve.getPoints(segments);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let accumLen = 0;
  const halfW = width * 0.5;
  const dir = new THREE.Vector3();
  const perp = new THREE.Vector3();

  for (let i = 0; i < sampled.length; i++) {
    const curr = sampled[i];
    if (i > 0) accumLen += curr.distanceTo(sampled[i - 1]);
    if (i === 0) {
      dir.subVectors(sampled[1], curr);
    } else if (i === sampled.length - 1) {
      dir.subVectors(curr, sampled[i - 1]);
    } else {
      dir.subVectors(sampled[i + 1], sampled[i - 1]);
    }
    dir.y = 0;
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
    dir.normalize();
    perp.set(-dir.z, 0, dir.x).multiplyScalar(halfW);

    positions.push(curr.x - perp.x, curr.y, curr.z - perp.z);
    positions.push(curr.x + perp.x, curr.y, curr.z + perp.z);
    const v = accumLen * uvRepeatPerUnit;
    uvs.push(0, v, 1, v);

    if (i < sampled.length - 1) {
      const base = i * 2;
      // Winding ordered so face normals point +Y upward toward the top-down camera
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

// ============================================================================
// 4. Visual Wrapper Interfaces
// ============================================================================

interface PlotVisual {
  root: THREE.Group;
  buildingGroup: THREE.Group;
  turretPivot: THREE.Object3D | null;
  recoilPart: THREE.Object3D | null;
  spinPart: THREE.Object3D | null;
  mineCart: THREE.Object3D | null;
  bannerPart: THREE.Object3D | null;
  pourMat: THREE.ShaderMaterial;
  pourMesh: THREE.Mesh;
  standTorus: THREE.Mesh;
  rallyMarker: THREE.Group;
  cacheKey: string;
  buildBounce: number;
}

interface StrongholdVisual {
  root: THREE.Group;
  meshGroup: THREE.Group;
  beaconPart: THREE.Object3D | null;
  crownPart: THREE.Object3D | null;
  flagParts: THREE.Object3D[];
  shieldDome: THREE.Mesh;
  pourMat: THREE.ShaderMaterial;
  pourMesh: THREE.Mesh;
  standTorus: THREE.Mesh;
  cachedLevel: number;
}

interface GovernorVisual {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  mountLegs: THREE.Object3D[];
  wings: THREE.Object3D[];
  tail: THREE.Object3D | null;
  cape: THREE.Object3D | null;
  weaponArm: THREE.Object3D | null;
  halo: THREE.Object3D | null;
  aegisDome: THREE.Mesh;
  rapidRing: THREE.Mesh;
  moraleRing: THREE.Mesh;
  groundRing: THREE.Mesh;
  trailParticles: THREE.Mesh[];
  trailPhases: number[];
  customKey: string;
}

interface UnitVisual {
  root: THREE.Group;
  body: THREE.Group;
  legs: THREE.Object3D[];
  wings: THREE.Object3D[];
  arm: THREE.Object3D | null;
  shadowDisc: THREE.Object3D | null;
  auraRing: THREE.Mesh | null;
  hpGroup: THREE.Group | null;
  hpBg: THREE.Mesh | null;
  hpFill: THREE.Mesh | null;
  burnMesh: THREE.Mesh | null;
  stunMesh: THREE.Group | null;
  bodyMaterials: THREE.MeshStandardMaterial[];
  baseColors: THREE.Color[];
  baseEmissives: THREE.Color[];
  baseEmissiveIntensities: number[];
  kindKey: string;
}

interface LightningBeamSegment {
  core: THREE.Mesh;
  glow: THREE.Mesh;
}

interface ProjectileVisual {
  root: THREE.Group;
  kind: string;
  lightningBeams?: LightningBeamSegment[];
  lightningNodes?: THREE.Mesh[];
}

interface MeteorVisual {
  root: THREE.Group;
  rock: THREE.Mesh;
  tail: THREE.Mesh;
  targetRing: THREE.Mesh;
  kind: string;
}

interface ShockwaveVisual {
  root: THREE.Group;
  torus: THREE.Mesh;
  disc: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  discMat: THREE.MeshBasicMaterial;
}

interface GroundCoinVisual {
  root: THREE.Group;
  stackSize: number;
}

interface SceneryAnimatedItem {
  obj: THREE.Object3D;
  kind: 'sway' | 'flame' | 'crystal' | 'banner';
  baseRotZ: number;
  baseY: number;
  phase: number;
}

// ============================================================================
// 5. Kingshot3DScene Implementation
// ============================================================================

export class Kingshot3DScene implements Kingshot3DSceneApi {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;

  private viewportW: number;
  private viewportH: number;
  private zoomTarget = 1.0;
  private zoomCurrent = 1.0;
  private lookAtCurrent = new THREE.Vector3(0, 0, -0.25);
  private cameraShakeOffset = new THREE.Vector3();

  // Lighting & Atmosphere
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private ambientLight: THREE.AmbientLight;
  private torchLight: THREE.PointLight;
  private skyTex: THREE.CanvasTexture | null = null;
  private nightSkyTex: THREE.CanvasTexture | null = null;
  private fog: THREE.Fog;
  private currentBiome: Biome3DDef = DEFAULT_BIOMES.meadow;
  private currentNightFactor = 0;

  // Root groups
  private worldGroup = new THREE.Group();
  private dynamicGroup = new THREE.Group();
  private fxGroup = new THREE.Group();

  // Animated environment handles
  private waterTextures: THREE.CanvasTexture[] = [];
  private animatedScenery: SceneryAnimatedItem[] = [];
  private weatherPoints: THREE.Points | null = null;
  private weatherPositions: Float32Array | null = null;
  private weatherKind: WeatherKind = 'pollen';

  // Persistent / Pooled Runtime Visuals
  private strongholdVisual: StrongholdVisual | null = null;
  private governorVisual: GovernorVisual | null = null;
  private plotVisuals = new Map<string, PlotVisual>();
  private heroVisuals = new Map<number, UnitVisual>();
  private allyVisuals = new Map<number, UnitVisual>();
  private rebelVisuals = new Map<number, UnitVisual>();
  private projectileVisuals = new Map<number, ProjectileVisual>();
  private groundCoinVisuals = new Map<number, GroundCoinVisual>();
  private coinArcMeshes = new Map<number, THREE.Mesh>();
  private meteorVisuals = new Map<number, MeteorVisual>();
  private shockwaveVisuals = new Map<number, ShockwaveVisual>();

  // Reusable shared geometries & materials (protected from per-entity disposal!)
  private sharedCoinGeo: THREE.CylinderGeometry;
  private sharedCoinMat: THREE.MeshStandardMaterial;
  private sharedHpBgGeo: THREE.PlaneGeometry;
  private sharedHpFillGeo: THREE.PlaneGeometry;
  private sharedHpBgMat: THREE.MeshBasicMaterial;
  private sharedShadowGeo: THREE.CircleGeometry;
  private sharedShadowMat: THREE.MeshBasicMaterial;
  private sharedShadowRingGeo: THREE.RingGeometry;
  private sharedShadowRingMat: THREE.MeshBasicMaterial;
  private sharedBeamGeo: THREE.CylinderGeometry;
  private sharedBeamGlowGeo: THREE.CylinderGeometry;
  private sharedSparkNodeGeo: THREE.OctahedronGeometry;
  private sharedLightningCoreMat: THREE.MeshBasicMaterial;
  private sharedLightningGlowMat: THREE.MeshBasicMaterial;
  private sharedGeoms: Set<THREE.BufferGeometry>;
  private sharedMats: Set<THREE.Material>;

  // Math scratch objects (zero GC in render loop)
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private tmpVec2 = new THREE.Vector2();
  private tmpVec3 = new THREE.Vector3();
  private tmpVec3B = new THREE.Vector3();
  private tmpVec3C = new THREE.Vector3();
  private tmpUp = new THREE.Vector3(0, 1, 0);
  private tmpQuat = new THREE.Quaternion();
  private tmpColorA = new THREE.Color();
  private tmpColorB = new THREE.Color();
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, initialWidth?: number, initialHeight?: number) {
    this.canvas = canvas;
    this.viewportW = Math.max(2, Math.round(initialWidth || canvas.clientWidth || canvas.width || 420));
    this.viewportH = Math.max(2, Math.round(initialHeight || canvas.clientHeight || canvas.height || 740));

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.viewportW, this.viewportH, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.fog = new THREE.Fog(DEFAULT_BIOMES.meadow.fogColor, 76, 170);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(48, this.viewportW / this.viewportH, 0.5, 220);

    // Rich warm sunlit medieval lighting rig
    this.ambientLight = new THREE.AmbientLight('#D6ECFF', 0.68);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight('#93C5FD', '#5C4A33', 0.84);
    this.hemiLight.position.set(0, 34, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#FFF4D6', 1.85);
    this.sunLight.position.set(18, 34, 22);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 110;
    this.sunLight.shadow.camera.left = -30;
    this.sunLight.shadow.camera.right = 30;
    this.sunLight.shadow.camera.top = 32;
    this.sunLight.shadow.camera.bottom = -32;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight('#BAE6FD', 0.56);
    this.rimLight.position.set(-20, 20, -24);
    this.scene.add(this.rimLight);

    this.torchLight = new THREE.PointLight('#FB923C', 0.65, 28, 1.4);
    this.torchLight.position.set(0, 4.8, 14.5);
    this.scene.add(this.torchLight);

    this.scene.add(this.worldGroup);
    this.scene.add(this.dynamicGroup);
    this.scene.add(this.fxGroup);

    // Shared geometries & materials
    this.sharedCoinGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.12, 14);
    this.sharedCoinMat = new THREE.MeshStandardMaterial({
      color: '#FDE047',
      emissive: '#D97706',
      emissiveIntensity: 0.45,
      metalness: 0.78,
      roughness: 0.2,
    });
    this.sharedHpBgGeo = new THREE.PlaneGeometry(1.3, 0.18);
    this.sharedHpFillGeo = new THREE.PlaneGeometry(1.24, 0.12);
    this.sharedHpBgMat = new THREE.MeshBasicMaterial({
      color: '#0F172A',
      transparent: true,
      opacity: 0.82,
      depthTest: false,
    });
    this.sharedShadowGeo = new THREE.CircleGeometry(1.0, 18);
    this.sharedShadowGeo.rotateX(-Math.PI / 2);
    this.sharedShadowMat = new THREE.MeshBasicMaterial({
      color: '#050814',
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.sharedShadowRingGeo = new THREE.RingGeometry(0.95, 1.18, 20);
    this.sharedShadowRingGeo.rotateX(-Math.PI / 2);
    this.sharedShadowRingMat = new THREE.MeshBasicMaterial({
      color: '#EF4444',
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.sharedBeamGeo = new THREE.CylinderGeometry(0.065, 0.065, 1.0, 6, 1, true);
    this.sharedBeamGlowGeo = new THREE.CylinderGeometry(0.18, 0.18, 1.0, 6, 1, true);
    this.sharedSparkNodeGeo = new THREE.OctahedronGeometry(0.24, 0);
    this.sharedLightningCoreMat = new THREE.MeshBasicMaterial({
      color: '#F0F9FF',
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });
    this.sharedLightningGlowMat = new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.sharedGeoms = new Set<THREE.BufferGeometry>([
      this.sharedCoinGeo,
      this.sharedHpBgGeo,
      this.sharedHpFillGeo,
      this.sharedShadowGeo,
      this.sharedShadowRingGeo,
      this.sharedBeamGeo,
      this.sharedBeamGlowGeo,
      this.sharedSparkNodeGeo,
    ]);
    this.sharedMats = new Set<THREE.Material>([
      this.sharedCoinMat,
      this.sharedHpBgMat,
      this.sharedShadowMat,
      this.sharedShadowRingMat,
      this.sharedLightningCoreMat,
      this.sharedLightningGlowMat,
    ]);

    this.applyBiomeAtmosphere(DEFAULT_BIOMES.meadow, 0);
    this.updateCameraPose(0, -0.25, 1.0);
  }

  // ==========================================================================
  // Public API
  // ==========================================================================

  public resize(width: number, height: number): void {
    if (this.disposed) return;
    if (!Number.isFinite(width) || !Number.isFinite(height) || width < 2 || height < 2) return;
    const nextW = Math.max(2, Math.round(width));
    const nextH = Math.max(2, Math.round(height));
    this.viewportW = nextW;
    this.viewportH = nextH;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.viewportW, this.viewportH, false);
    this.camera.aspect = this.viewportW / this.viewportH;
    this.camera.updateProjectionMatrix();
    this.updateCameraPose(this.lookAtCurrent.x, this.lookAtCurrent.z, this.zoomCurrent);
  }

  public setZoom(level: number): void {
    if (!Number.isFinite(level)) return;
    this.zoomTarget = Math.max(0.8, Math.min(1.85, level));
  }

  public screenToWorld(nx: number, ny: number): WorldPos2D | null {
    if (this.disposed || !Number.isFinite(nx) || !Number.isFinite(ny)) return null;
    this.camera.updateMatrixWorld();
    this.tmpVec2.set(nx * 2 - 1, 1 - ny * 2);
    this.raycaster.setFromCamera(this.tmpVec2, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this.tmpVec3);
    if (!hit || !Number.isFinite(hit.x) || !Number.isFinite(hit.z)) return null;
    return { x: hit.x, z: hit.z };
  }

  public worldToScreen(wx: number, wy: number, wz: number): ProjectedPoint2D {
    if (
      this.disposed ||
      !Number.isFinite(wx) ||
      !Number.isFinite(wy) ||
      !Number.isFinite(wz)
    ) {
      return { x: 0, y: 0, visible: false };
    }
    this.camera.updateMatrixWorld();
    this.tmpVec3.set(wx, wy, wz).project(this.camera);
    const visible =
      Number.isFinite(this.tmpVec3.x) &&
      Number.isFinite(this.tmpVec3.y) &&
      this.tmpVec3.z >= -1 &&
      this.tmpVec3.z <= 1;
    return {
      x: (this.tmpVec3.x * 0.5 + 0.5) * this.viewportW,
      y: (-this.tmpVec3.y * 0.5 + 0.5) * this.viewportH,
      visible,
    };
  }

  public loadChapter(chapter: Chapter3DDef, biome?: Biome3DDef): void {
    if (this.disposed) return;
    const resolvedBiome = biome || DEFAULT_BIOMES[chapter.biomeId] || DEFAULT_BIOMES.meadow;
    this.currentBiome = resolvedBiome;
    this.currentNightFactor = 0;

    // Clear previous world geometry & animated scenery
    this.clearWorldGroup();
    this.clearDynamicEntities();

    this.applyBiomeAtmosphere(resolvedBiome, 0);

    // 1. Valley / Ocean / Magma abyss plane far below the cliff plateau
    const abyssColor =
      resolvedBiome.id === 'volcanic'
        ? '#B91C1C'
        : resolvedBiome.id === 'imperium'
          ? '#1E1B4B'
          : resolvedBiome.waterColor || '#1D74A8';
    const abyssGeo = new THREE.PlaneGeometry(220, 220);
    abyssGeo.rotateX(-Math.PI / 2);
    const abyssMat = new THREE.MeshStandardMaterial({
      color: abyssColor,
      emissive: resolvedBiome.lavaGlow || '#000000',
      emissiveIntensity: resolvedBiome.lavaGlow ? 0.55 : 0,
      roughness: 0.45,
      metalness: 0.25,
    });
    const abyssMesh = new THREE.Mesh(abyssGeo, abyssMat);
    abyssMesh.position.y = -4.6;
    this.worldGroup.add(abyssMesh);

    // 2. Sculpted 3D Grassy Cliff Plateau + Beveled Earthen Cliff Skirt
    this.buildPlateau(resolvedBiome);

    // 3. Optional Raised Terraces
    if (chapter.terraces && chapter.terraces.length > 0) {
      for (const terrace of chapter.terraces) {
        this.buildTerrace(terrace, resolvedBiome);
      }
    }

    // 4. Optional Glistening 3D River & Timber Bridges
    if (chapter.river && chapter.river.length >= 2) {
      this.buildRiver(chapter.river, chapter.riverWidth ?? 2.8, resolvedBiome);
    }
    if (chapter.bridges && chapter.bridges.length > 0) {
      for (const bridge of chapter.bridges) {
        this.buildBridge(bridge, resolvedBiome);
      }
    }

    // 5. Raised 3D Cobblestone / Golden Road Ribbons
    this.buildRoads(chapter.routes || [], resolvedBiome);

    // 6. Crimson Fluttering Rebel Invasion Gates
    const gates: InvasionGate3DDef[] =
      chapter.invasionGates && chapter.invasionGates.length > 0
        ? chapter.invasionGates
        : (chapter.routes || [])
            .filter((r) => r && r.length >= 2)
            .map((r, routeIdx) => {
              const p0 = r[0];
              const p1 = r[1];
              const rotY = Math.atan2(p1.x - p0.x, p1.z - p0.z);
              return { x: p0.x, z: p0.z, y: p0.y ?? 0, rotY, routeIdx };
            });
    for (const gate of gates) {
      this.buildInvasionGate(gate);
    }

    // 7. Decorative 3D Scenery (pines, autumn trees, rocks, crystals, braziers, banners, pillars)
    const scenery = chapter.scenery || [];
    for (let i = 0; i < scenery.length; i++) {
      this.buildSceneryProp(scenery[i], resolvedBiome, i);
    }

    // 8. Biome Weather Particles
    this.buildWeatherSystem(resolvedBiome);

    // Reset camera smoothly onto new chapter center & focus torch light near Stronghold
    this.lookAtCurrent.set(0, 0, -0.25);
    this.updateCameraPose(0, -0.25, this.zoomCurrent);
    this.torchLight.position.set(chapter.stronghold.x, 5.2, chapter.stronghold.z);
  }

  public syncAndRender(snapshot: Ks3DSnapshot, dt: number): void {
    if (this.disposed) return;
    const safeDt = Math.max(0.001, Math.min(0.1, Number.isFinite(dt) && dt > 0 ? dt : 0.016));
    const t = Number.isFinite(snapshot.elapsed) ? snapshot.elapsed : 0;

    // Smooth zoom & atmospheric dusk/night transition
    if (
      Number.isFinite(snapshot.cameraZoom) &&
      snapshot.cameraZoom > 0 &&
      Math.abs(snapshot.cameraZoom - this.zoomTarget) > 0.001
    ) {
      this.zoomTarget = Math.max(0.8, Math.min(1.85, snapshot.cameraZoom));
    }
    this.zoomCurrent += (this.zoomTarget - this.zoomCurrent) * Math.min(1, safeDt * 6.5);

    const targetNight = Math.max(0, Math.min(1, snapshot.nightFactor || 0));
    if (Math.abs(targetNight - this.currentNightFactor) > 0.002) {
      this.currentNightFactor += (targetNight - this.currentNightFactor) * Math.min(1, safeDt * 3.0);
      this.applyBiomeAtmosphere(this.currentBiome, this.currentNightFactor);
    }

    // Camera gentle tracking + shake
    const gov = snapshot.governor;
    const govX = Number.isFinite(gov.x) ? gov.x : 0;
    const govZ = Number.isFinite(gov.z) ? gov.z : 0;
    const trackStrength =
      this.zoomCurrent > 1.05 ? Math.min(0.55, (this.zoomCurrent - 1.0) * 1.45) : 0.055;
    const desiredTargetX = Math.max(-5.8, Math.min(5.8, govX * trackStrength));
    const desiredTargetZ = Math.max(-6.5, Math.min(5.8, -0.25 + govZ * trackStrength * 0.65));
    this.lookAtCurrent.x += (desiredTargetX - this.lookAtCurrent.x) * Math.min(1, safeDt * 5.0);
    this.lookAtCurrent.z += (desiredTargetZ - this.lookAtCurrent.z) * Math.min(1, safeDt * 5.0);

    const shake = Math.max(0, Math.min(1, snapshot.cameraShake || 0));
    if (shake > 0.005) {
      this.cameraShakeOffset.set(
        (Math.sin(t * 62) * 0.6 + (Math.random() - 0.5) * 0.8) * shake * 0.9,
        Math.cos(t * 53) * 0.5 * shake * 0.45,
        Math.sin(t * 47) * 0.5 * shake * 0.7
      );
    } else {
      this.cameraShakeOffset.set(0, 0, 0);
    }
    this.updateCameraPose(this.lookAtCurrent.x, this.lookAtCurrent.z, this.zoomCurrent);

    // Animate water ribbons, swaying trees, flickering braziers, and weather particles
    this.animateEnvironment(t, safeDt);

    // Sync runtime entities
    this.syncStronghold(snapshot.stronghold, t);
    this.syncPlots(snapshot.plots, t, safeDt);
    this.syncGovernor(
      snapshot.governor,
      snapshot.heroCustom || snapshot.loadout?.heroCustom,
      snapshot.unitSkin || snapshot.loadout?.unitSkin || DEFAULT_SKIN,
      snapshot.trailSkin || snapshot.loadout?.trailSkin || DEFAULT_TRAIL,
      t,
      safeDt
    );
    this.syncHeroes(snapshot.heroes, t);
    this.syncAllies(snapshot.allies, t);
    this.syncRebels(snapshot.rebels, t);
    this.syncProjectiles(snapshot.projectiles, t);
    this.syncGroundCoins(snapshot.groundCoins, t);
    this.syncCoinArcs(snapshot.coinArcs, t);
    this.syncMeteors(snapshot.meteors, t);
    this.syncShockwaves(snapshot.shockwaves);

    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clearWorldGroup();
    this.clearDynamicEntities();
    if (this.skyTex) this.skyTex.dispose();
    if (this.nightSkyTex) this.nightSkyTex.dispose();
    for (const g of this.sharedGeoms) g.dispose();
    for (const m of this.sharedMats) m.dispose();
    this.renderer.dispose();
  }

  // ==========================================================================
  // Camera & Atmosphere
  // ==========================================================================

  private updateCameraPose(targetX: number, targetZ: number, zoom: number): void {
    const safeZoom = Math.max(0.75, Math.min(1.85, Number.isFinite(zoom) ? zoom : 1.0));
    const safeAspect = Math.max(0.42, this.viewportW / Math.max(1, this.viewportH));
    // Guarantee all outer plots (X in [-14..14]) and Stronghold/Gates fit cleanly inside portrait mobile
    const halfFovTan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const fitWidthDist = 16.4 / (halfFovTan * safeAspect);
    const baseDist = Math.max(50.0, fitWidthDist) / safeZoom;

    // Dramatic 3/4 medieval isometric pitch (sweeps even lower on 1.3x zoom for cinematic closeups)
    const pitchRad = THREE.MathUtils.degToRad(53.0 - (safeZoom - 1.0) * 14);
    const camY = Math.sin(pitchRad) * baseDist;
    const camZOffset = Math.cos(pitchRad) * baseDist;

    this.camera.position.set(
      targetX + this.cameraShakeOffset.x,
      camY + this.cameraShakeOffset.y,
      targetZ + camZOffset + this.cameraShakeOffset.z
    );
    this.camera.lookAt(
      targetX + this.cameraShakeOffset.x * 0.4,
      0,
      targetZ + this.cameraShakeOffset.z * 0.4
    );
    this.camera.updateMatrixWorld();
  }

  private applyBiomeAtmosphere(biome: Biome3DDef, nightFactor: number): void {
    const n = Math.max(0, Math.min(1, nightFactor));
    // Sky gradient backdrop
    this.tmpColorA.set(biome.skyTop).lerp(this.tmpColorB.set(biome.nightSkyColor), n);
    const skyTopHex = `#${this.tmpColorA.getHexString()}`;
    this.tmpColorA.set(biome.skyHorizon).lerp(this.tmpColorB.set(biome.nightFogColor), n);
    const skyHorizonHex = `#${this.tmpColorA.getHexString()}`;
    if (this.skyTex) this.skyTex.dispose();
    this.skyTex = createSkyTexture(skyTopHex, skyHorizonHex);
    this.scene.background = this.skyTex;

    // Keep the entire playable plateau (camera dist ~54..78) razor-sharp and fog-free;
    // gently apply atmospheric fog only to the distant abyss & far horizon!
    this.fog.color.set(biome.fogColor).lerp(this.tmpColorB.set(biome.nightFogColor), n);
    const dayFogNear = Math.max(biome.fogNear, 86);
    const fogNear = THREE.MathUtils.lerp(dayFogNear, Math.max(74, dayFogNear - 12), n);
    const fogFar = Math.max(biome.fogFar, fogNear + 96);
    this.fog.near = fogNear;
    this.fog.far = fogFar;

    // Warm sunlit directional key + crisp sky fill
    this.sunLight.color.set(biome.sunColor).lerp(this.tmpColorB.set(biome.nightSunColor), n);
    this.sunLight.intensity = THREE.MathUtils.lerp(Math.max(1.75, biome.sunIntensity * 1.05), 0.78, n);

    this.ambientLight.color.set(biome.ambientColor).lerp(this.tmpColorB.set('#334155'), n * 0.62);
    this.ambientLight.intensity = THREE.MathUtils.lerp(Math.max(0.62, biome.ambientIntensity), 0.44, n);

    this.hemiLight.color.set(biome.hemiSkyColor).lerp(this.tmpColorB.set('#1E293B'), n * 0.68);
    this.hemiLight.groundColor.set(biome.hemiGroundColor);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.84, 0.46, n);

    this.rimLight.color.set(biome.hemiSkyColor).lerp(this.tmpColorB.set('#60A5FA'), 0.35);
    this.rimLight.intensity = THREE.MathUtils.lerp(0.56, 0.38, n);

    // Warm Stronghold & brazier torchlight intensifies dramatically on boss night waves!
    this.torchLight.intensity = THREE.MathUtils.lerp(0.68, 3.4, n);
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(1.16, 1.0, n);
  }

  // ==========================================================================
  // World Building (Plateau, Terraces, River, Bridges, Roads, Gates, Scenery)
  // ==========================================================================

  private buildPlateau(biome: Biome3DDef): void {
    const w = WORLD_HALF_X * 2 + 2.4;
    const d = WORLD_HALF_Z * 2 + 2.4;

    const grassTex = createGrassTexture(biome);
    const topMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.9,
      metalness: 0.02,
    });
    const cliffMat = new THREE.MeshStandardMaterial({
      color: biome.cliffColor,
      roughness: 0.92,
      metalness: 0.04,
    });
    const cliffDarkMat = new THREE.MeshStandardMaterial({
      color: biome.cliffDark,
      roughness: 0.95,
    });

    // Main grassy plateau cap (y = -0.35 .. 0)
    const capGeo = new THREE.BoxGeometry(w, 0.7, d);
    const capMesh = new THREE.Mesh(capGeo, [
      cliffMat,
      cliffMat,
      topMat,
      cliffDarkMat,
      cliffMat,
      cliffMat,
    ]);
    capMesh.position.y = -0.35;
    capMesh.receiveShadow = true;
    this.worldGroup.add(capMesh);

    // Beveled earthen cliff skirt tapering beneath the plateau
    const skirtGeo = new THREE.BoxGeometry(w + 1.2, 2.2, d + 1.2);
    const skirtMesh = new THREE.Mesh(skirtGeo, cliffMat);
    skirtMesh.position.y = -1.8;
    skirtMesh.receiveShadow = true;
    this.worldGroup.add(skirtMesh);

    const deepSkirtGeo = new THREE.BoxGeometry(w + 2.8, 2.6, d + 2.8);
    const deepSkirtMesh = new THREE.Mesh(deepSkirtGeo, cliffDarkMat);
    deepSkirtMesh.position.y = -3.8;
    this.worldGroup.add(deepSkirtMesh);

    // Perimeter rocky cliff buttresses for a hand-sculpted island silhouette
    const rng = seededRand(biome.id.charCodeAt(0) * 313 + 77);
    const rockGeo = new THREE.DodecahedronGeometry(1.4, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: biome.rockColor, roughness: 0.88 });
    const perimCount = 26;
    for (let i = 0; i < perimCount; i++) {
      const side = i % 4;
      const u = (rng() - 0.5) * 2;
      let rx = 0;
      let rz = 0;
      if (side === 0) {
        rx = -w * 0.52;
        rz = u * (d * 0.48);
      } else if (side === 1) {
        rx = w * 0.52;
        rz = u * (d * 0.48);
      } else if (side === 2) {
        rx = u * (w * 0.48);
        rz = -d * 0.52;
      } else {
        rx = u * (w * 0.48);
        rz = d * 0.52;
      }
      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.position.set(rx, -1.25 - rng() * 0.9, rz);
      rock.scale.set(0.9 + rng() * 0.9, 1.1 + rng() * 1.1, 0.9 + rng() * 0.9);
      rock.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      this.worldGroup.add(rock);
    }
  }

  private buildTerrace(terrace: Terrace3DDef, biome: Biome3DDef): void {
    const h = Math.max(0.25, terrace.height);
    const topMat = new THREE.MeshStandardMaterial({
      color: biome.grassAccent,
      roughness: 0.88,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      color: biome.cliffColor,
      roughness: 0.92,
    });
    const group = new THREE.Group();
    group.position.set(terrace.x, 0, terrace.z);

    if (terrace.shape === 'circle' || terrace.shape === 'hex') {
      const rad = Math.max(terrace.width, terrace.depth) * 0.5;
      const segs = terrace.shape === 'hex' ? 6 : 20;
      const bodyGeo = new THREE.CylinderGeometry(rad * 0.95, rad * 1.08, h, segs);
      const body = new THREE.Mesh(bodyGeo, [wallMat, topMat, wallMat]);
      body.position.y = h * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);
    } else {
      const bodyGeo = new THREE.BoxGeometry(terrace.width, h, terrace.depth);
      const body = new THREE.Mesh(bodyGeo, [wallMat, wallMat, topMat, wallMat, wallMat, wallMat]);
      body.position.y = h * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);
    }
    this.worldGroup.add(group);
  }

  private buildRiver(riverPoints: WorldPoint[], width: number, biome: Biome3DDef): void {
    // Riverbank earthen bed
    const bankGeo = makeRibbonGeometry(riverPoints, width + 1.15, 0.025, 0.2);
    const bankMat = new THREE.MeshStandardMaterial({
      color: biome.cliffDark,
      roughness: 0.95,
    });
    const bankMesh = new THREE.Mesh(bankGeo, bankMat);
    bankMesh.receiveShadow = true;
    this.worldGroup.add(bankMesh);

    // Glistening animated 3D water surface
    const waterTex = createWaterTexture(biome);
    this.waterTextures.push(waterTex);
    const waterGeo = makeRibbonGeometry(riverPoints, width, 0.045, 0.22);
    const waterMat = new THREE.MeshStandardMaterial({
      map: waterTex,
      color: biome.waterColor || '#2596BE',
      emissive: biome.lavaGlow || '#0C4A6E',
      emissiveIntensity: biome.lavaGlow ? 0.65 : 0.22,
      roughness: 0.2,
      metalness: 0.34,
      transparent: true,
      opacity: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.receiveShadow = true;
    this.worldGroup.add(waterMesh);
  }

  private buildBridge(bridge: Bridge3DDef, biome: Biome3DDef): void {
    const g = new THREE.Group();
    g.position.set(bridge.x, bridge.y ?? 0, bridge.z);
    g.rotation.y = bridge.rotY;

    const timberMat = new THREE.MeshStandardMaterial({ color: '#8B5A2B', roughness: 0.85 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#5C3A21', roughness: 0.9 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: biome.rockColor, roughness: 0.9 });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: '#FDE047',
      emissive: '#F59E0B',
      emissiveIntensity: 1.4,
    });

    const len = bridge.length;
    const wid = bridge.width;

    // Arched plank deck
    const plankCount = Math.max(6, Math.round(len * 2.2));
    for (let i = 0; i < plankCount; i++) {
      const f = i / (plankCount - 1) - 0.5;
      const archY = 0.24 + Math.cos(f * Math.PI) * 0.22;
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(wid, 0.14, (len / plankCount) * 0.88),
        i % 2 === 0 ? timberMat : darkWoodMat
      );
      plank.position.set(0, archY, f * len);
      plank.castShadow = true;
      plank.receiveShadow = true;
      g.add(plank);
    }

    // Side rails & stone abutment posts
    for (const side of [-1, 1]) {
      const rx = side * (wid * 0.5 + 0.08);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, len + 0.3), darkWoodMat);
      rail.position.set(rx, 0.85, 0);
      rail.castShadow = true;
      g.add(rail);

      for (const endZ of [-len * 0.48, 0, len * 0.48]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.05, 0.26), stoneMat);
        post.position.set(rx, 0.52, endZ);
        post.castShadow = true;
        g.add(post);
        if (endZ !== 0) {
          const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), lanternMat);
          lantern.position.set(rx, 1.18, endZ);
          g.add(lantern);
        }
      }
    }

    this.worldGroup.add(g);
  }

  private buildRoads(routes: WorldPoint[][], biome: Biome3DDef): void {
    const roadTex = createRoadTexture(biome);
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.84,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    for (const route of routes) {
      if (!route || route.length < 2) continue;
      const geom = makeRibbonGeometry(route, 2.45, 0.075, 0.28);
      if (!geom.getAttribute('position')) {
        geom.dispose();
        continue;
      }
      const mesh = new THREE.Mesh(geom, roadMat);
      mesh.receiveShadow = true;
      this.worldGroup.add(mesh);
    }
  }

  private buildInvasionGate(gate: InvasionGate3DDef): void {
    const g = new THREE.Group();
    g.position.set(gate.x, gate.y ?? 0, gate.z);
    g.rotation.y = gate.rotY;

    const ironMat = new THREE.MeshStandardMaterial({ color: '#27272A', roughness: 0.55, metalness: 0.6 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#44403C', roughness: 0.88 });
    const crimsonMat = new THREE.MeshStandardMaterial({
      color: '#DC2626',
      emissive: '#7F1D1D',
      emissiveIntensity: 0.35,
      side: THREE.DoubleSide,
    });
    const flameMat = new THREE.MeshStandardMaterial({
      color: '#FDE047',
      emissive: '#F97316',
      emissiveIntensity: 1.8,
    });

    // Twin spiked obsidian-stone war pillars
    for (const side of [-1, 1]) {
      const px = side * 1.45;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.9, 0.75), stoneMat);
      pillar.position.set(px, 1.45, 0);
      pillar.castShadow = true;
      g.add(pillar);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.28, 0.92), ironMat);
      cap.position.set(px, 2.95, 0);
      g.add(cap);

      // Flaming brazier atop each gate pillar
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.18, 0.25, 8), ironMat);
      bowl.position.set(px, 3.2, 0);
      g.add(bowl);

      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.65, 6), flameMat);
      flame.position.set(px, 3.55, 0);
      g.add(flame);
      this.animatedScenery.push({
        obj: flame,
        kind: 'flame',
        baseRotZ: 0,
        baseY: 3.55,
        phase: gate.routeIdx * 1.7 + side,
      });

      // Fluttering crimson rebel banner
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 1.45), crimsonMat);
      banner.position.set(px, 1.9, 0.42);
      g.add(banner);
      this.animatedScenery.push({
        obj: banner,
        kind: 'banner',
        baseRotZ: 0,
        baseY: 1.9,
        phase: gate.routeIdx * 2.1 + side,
      });
    }

    // Spiked crossbar lintel
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.55, 0.65), ironMat);
    lintel.position.set(0, 2.75, 0);
    lintel.castShadow = true;
    g.add(lintel);

    for (let s = -1.2; s <= 1.21; s += 0.6) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.55, 5), ironMat);
      spike.position.set(s, 3.25, 0);
      g.add(spike);
    }

    // Glowing dark portal threshold ring on ground
    const portalMat = new THREE.MeshBasicMaterial({
      color: '#EF4444',
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    const portal = new THREE.Mesh(new THREE.RingGeometry(0.65, 1.35, 18), portalMat);
    portal.rotation.x = -Math.PI / 2;
    portal.position.y = 0.08;
    g.add(portal);

    this.worldGroup.add(g);
  }

  private buildSceneryProp(prop: Scenery3DDef, biome: Biome3DDef, idx: number): void {
    const g = new THREE.Group();
    g.position.set(prop.x, prop.y ?? 0, prop.z);
    g.rotation.y = prop.rotY ?? (idx * 1.618) % (Math.PI * 2);
    const s = prop.scale || 1;
    g.scale.setScalar(s);

    const trunkMat = new THREE.MeshStandardMaterial({ color: biome.treeTrunk, roughness: 0.92 });
    const leafMat = new THREE.MeshStandardMaterial({ color: biome.treeFoliage, roughness: 0.85 });
    const leafDarkMat = new THREE.MeshStandardMaterial({ color: biome.treeFoliageDark, roughness: 0.88 });
    const rockMat = new THREE.MeshStandardMaterial({ color: biome.rockColor, roughness: 0.9 });

    if (prop.kind === 'pine') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.25, 0.9, 6), trunkMat);
      trunk.position.y = 0.45;
      trunk.castShadow = true;
      g.add(trunk);

      const canopy = new THREE.Group();
      canopy.position.y = 0.7;
      const tiers = [
        { y: 0.65, r: 0.95, h: 1.35, mat: leafDarkMat },
        { y: 1.45, r: 0.76, h: 1.2, mat: leafMat },
        { y: 2.15, r: 0.52, h: 1.0, mat: biome.snowCap ? new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.7 }) : leafMat },
      ];
      for (const tier of tiers) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(tier.r, tier.h, 7), tier.mat);
        cone.position.y = tier.y;
        cone.castShadow = true;
        canopy.add(cone);
      }
      g.add(canopy);
      this.animatedScenery.push({ obj: canopy, kind: 'sway', baseRotZ: 0, baseY: 0.7, phase: idx * 0.73 });
    } else if (prop.kind === 'autumn_tree') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.3, 6), trunkMat);
      trunk.position.y = 0.65;
      trunk.castShadow = true;
      g.add(trunk);

      const crown = new THREE.Group();
      crown.position.y = 1.4;
      const puffs = [
        { x: 0, y: 0.45, z: 0, r: 0.88, m: leafMat },
        { x: 0.5, y: 0.2, z: 0.3, r: 0.62, m: leafDarkMat },
        { x: -0.45, y: 0.25, z: -0.25, r: 0.65, m: leafMat },
      ];
      for (const p of puffs) {
        const blob = new THREE.Mesh(new THREE.DodecahedronGeometry(p.r, 0), p.m);
        blob.position.set(p.x, p.y, p.z);
        blob.castShadow = true;
        crown.add(blob);
      }
      g.add(crown);
      this.animatedScenery.push({ obj: crown, kind: 'sway', baseRotZ: 0, baseY: 1.4, phase: idx * 0.91 });
    } else if (prop.kind === 'dead_tree') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 2.0, 6), trunkMat);
      trunk.position.y = 1.0;
      trunk.rotation.z = 0.08;
      trunk.castShadow = true;
      g.add(trunk);
      for (const side of [-1, 1]) {
        const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 1.1, 5), trunkMat);
        branch.position.set(side * 0.42, 1.55, 0);
        branch.rotation.z = -side * 0.7;
        g.add(branch);
      }
    } else if (prop.kind === 'rock') {
      const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), rockMat);
      mainRock.scale.set(1.2, 0.78, 1.0);
      mainRock.position.y = 0.36;
      mainRock.castShadow = true;
      mainRock.receiveShadow = true;
      g.add(mainRock);
      const sideRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), rockMat);
      sideRock.position.set(0.62, 0.22, 0.3);
      sideRock.castShadow = true;
      g.add(sideRock);
    } else if (prop.kind === 'crystal') {
      const cColor =
        biome.id === 'frost'
          ? '#38BDF8'
          : biome.id === 'volcanic'
            ? '#F97316'
            : biome.id === 'imperium'
              ? '#C084FC'
              : '#34D399';
      const cMat = new THREE.MeshStandardMaterial({
        color: cColor,
        emissive: cColor,
        emissiveIntensity: 0.55,
        roughness: 0.18,
        metalness: 0.3,
        transparent: true,
        opacity: 0.88,
      });
      const mainC = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), cMat);
      mainC.scale.set(0.75, 1.85, 0.75);
      mainC.position.y = 0.95;
      mainC.castShadow = true;
      g.add(mainC);
      const subC = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), cMat);
      subC.scale.set(0.7, 1.5, 0.7);
      subC.position.set(0.45, 0.55, 0.25);
      subC.rotation.z = -0.35;
      g.add(subC);
      this.animatedScenery.push({ obj: mainC, kind: 'crystal', baseRotZ: 0, baseY: 0.95, phase: idx * 1.1 });
    } else if (prop.kind === 'brazier') {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.85, 8), rockMat);
      ped.position.y = 0.42;
      ped.castShadow = true;
      g.add(ped);
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.25, 0.25, 8),
        new THREE.MeshStandardMaterial({ color: '#27272A', metalness: 0.6, roughness: 0.5 })
      );
      bowl.position.y = 0.95;
      g.add(bowl);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.75, 6),
        new THREE.MeshStandardMaterial({
          color: '#FEF08A',
          emissive: '#F97316',
          emissiveIntensity: 1.9,
        })
      );
      flame.position.y = 1.38;
      g.add(flame);
      this.animatedScenery.push({ obj: flame, kind: 'flame', baseRotZ: 0, baseY: 1.38, phase: idx * 0.97 });
    } else if (prop.kind === 'banner') {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.5, 6), trunkMat);
      pole.position.y = 1.25;
      pole.castShadow = true;
      g.add(pole);
      const flag = new THREE.Mesh(
        new THREE.PlaneGeometry(0.85, 0.52),
        new THREE.MeshStandardMaterial({
          color: '#2563EB',
          emissive: '#1D4ED8',
          emissiveIntensity: 0.25,
          side: THREE.DoubleSide,
        })
      );
      flag.position.set(0.45, 2.1, 0);
      g.add(flag);
      this.animatedScenery.push({ obj: flag, kind: 'banner', baseRotZ: 0, baseY: 2.1, phase: idx * 0.65 });
    } else if (prop.kind === 'ruin_pillar') {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 2.0, 8), rockMat);
      col.position.y = 1.0;
      col.castShadow = true;
      g.add(col);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.25, 0.95), rockMat);
      cap.position.y = 2.05;
      g.add(cap);
    }

    this.worldGroup.add(g);
  }

  private buildWeatherSystem(biome: Biome3DDef): void {
    this.weatherKind = biome.weather;
    const count = 160;
    const positions = new Float32Array(count * 3);
    const rng = seededRand(biome.id.length * 991 + 7);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rng() - 0.5) * 38;
      positions[i * 3 + 1] = 0.5 + rng() * 14;
      positions[i * 3 + 2] = (rng() - 0.5) * 48;
    }
    this.weatherPositions = positions;
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: biome.weatherColor,
      size: biome.weather === 'snow' ? 0.34 : biome.weather === 'leaves' ? 0.42 : 0.28,
      transparent: true,
      opacity: biome.weather === 'mist' ? 0.35 : 0.78,
      depthWrite: false,
    });
    this.weatherPoints = new THREE.Points(geom, mat);
    this.worldGroup.add(this.weatherPoints);
  }

  private animateEnvironment(t: number, dt: number): void {
    // Scroll river ripples
    for (const tex of this.waterTextures) {
      tex.offset.y -= dt * 0.42;
      tex.offset.x = Math.sin(t * 0.6) * 0.05;
    }
    // Sway trees, flicker flames, levitate crystals, flutter banners
    for (const item of this.animatedScenery) {
      if (item.kind === 'sway') {
        item.obj.rotation.z = item.baseRotZ + Math.sin(t * 1.65 + item.phase) * 0.055;
        item.obj.rotation.x = Math.cos(t * 1.2 + item.phase) * 0.03;
      } else if (item.kind === 'flame') {
        const flick = 0.85 + Math.sin(t * 13 + item.phase) * 0.18 + Math.cos(t * 19 + item.phase) * 0.1;
        item.obj.scale.set(0.9 + (flick - 0.85) * 0.5, flick * 1.15, 0.9 + (flick - 0.85) * 0.5);
      } else if (item.kind === 'crystal') {
        item.obj.rotation.y = t * 0.9 + item.phase;
        item.obj.position.y = item.baseY + Math.sin(t * 2.2 + item.phase) * 0.12;
      } else if (item.kind === 'banner') {
        item.obj.rotation.y = Math.sin(t * 4.5 + item.phase) * 0.28;
      }
    }
    // Weather particles
    if (this.weatherPoints && this.weatherPositions) {
      const pos = this.weatherPositions;
      const count = pos.length / 3;
      const rising = this.weatherKind === 'embers' || this.weatherKind === 'arcane';
      const fallSpeed =
        this.weatherKind === 'snow'
          ? 2.2
          : this.weatherKind === 'leaves'
            ? 1.8
            : rising
              ? -1.6
              : 0.6;
      for (let i = 0; i < count; i++) {
        const ix = i * 3;
        pos[ix] += Math.sin(t * 0.9 + i) * dt * (this.weatherKind === 'leaves' ? 1.8 : 0.7);
        pos[ix + 1] -= fallSpeed * dt;
        pos[ix + 2] += dt * (this.weatherKind === 'snow' ? 0.6 : 0.3);
        if (pos[ix + 1] < 0.3) pos[ix + 1] = 14.5;
        if (pos[ix + 1] > 15.0) pos[ix + 1] = 0.5;
        if (pos[ix] > 20) pos[ix] = -20;
        if (pos[ix] < -20) pos[ix] = 20;
        if (pos[ix + 2] > 24) pos[ix + 2] = -24;
      }
      const attr = this.weatherPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      attr.needsUpdate = true;
    }
  }

  // ==========================================================================
  // 6. Evolving 3D Stronghold (Lv1 -> Lv5)
  // ==========================================================================

  private syncStronghold(sh: StrongholdRuntime, t: number): void {
    if (!this.strongholdVisual) {
      const root = new THREE.Group();
      const meshGroup = new THREE.Group();
      root.add(meshGroup);

      // Golden Aegis protective dome
      const shieldDome = new THREE.Mesh(
        new THREE.SphereGeometry(3.4, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
        new THREE.MeshBasicMaterial({
          color: '#FACC15',
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      shieldDome.visible = false;
      root.add(shieldDome);

      // Coin-pour progress ring on ground around Stronghold
      const pourMat = createPourRingMaterial('#38BDF8');
      const pourMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 6.8), pourMat);
      pourMesh.rotation.x = -Math.PI / 2;
      pourMesh.position.y = 0.09;
      root.add(pourMesh);

      const standTorus = new THREE.Mesh(
        new THREE.TorusGeometry(3.15, 0.11, 10, 36),
        new THREE.MeshStandardMaterial({
          color: '#FACC15',
          emissive: '#F59E0B',
          emissiveIntensity: 0.85,
          metalness: 0.7,
          roughness: 0.25,
        })
      );
      standTorus.rotation.x = Math.PI / 2;
      standTorus.position.y = 0.2;
      standTorus.visible = false;
      root.add(standTorus);

      this.dynamicGroup.add(root);
      this.strongholdVisual = {
        root,
        meshGroup,
        beaconPart: null,
        crownPart: null,
        flagParts: [],
        shieldDome,
        pourMat,
        pourMesh,
        standTorus,
        cachedLevel: -1,
      };
    }

    const vis = this.strongholdVisual;
    vis.root.position.set(sh.x, sh.y, sh.z);

    if (vis.cachedLevel !== sh.level) {
      this.rebuildStrongholdMesh(vis, sh.level);
      vis.cachedLevel = sh.level;
    }

    // Springy upgrade bounce + hit shake
    const b = Math.max(0, sh.bounce || 0);
    const scaleY = 1 + Math.sin(b * Math.PI) * 0.22;
    const scaleXZ = 1 - Math.sin(b * Math.PI) * 0.08;
    vis.meshGroup.scale.set(scaleXZ, scaleY, scaleXZ);

    // Hit flash tint on beacon/flags or subtle rock
    if (sh.hitFlash > 0) {
      vis.meshGroup.position.x = Math.sin(t * 55) * 0.14 * sh.hitFlash;
    } else {
      vis.meshGroup.position.x = 0;
    }

    // Animate flags, Lv5 floating crown & beacon
    for (let i = 0; i < vis.flagParts.length; i++) {
      vis.flagParts[i].rotation.y = Math.sin(t * 4.8 + i * 1.3) * 0.3;
    }
    if (vis.crownPart) {
      vis.crownPart.rotation.y = t * 1.3;
      vis.crownPart.position.y = 6.35 + Math.sin(t * 2.5) * 0.22;
    }
    if (vis.beaconPart) {
      vis.beaconPart.rotation.y = -t * 1.1;
      const pulse = 0.92 + Math.sin(t * 3.5) * 0.12;
      vis.beaconPart.scale.set(pulse, 1, pulse);
    }

    // Golden Aegis Shield Dome
    vis.shieldDome.visible = sh.shieldTimer > 0;
    if (vis.shieldDome.visible) {
      vis.shieldDome.rotation.y = t * 0.6;
      const mat = vis.shieldDome.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.22 + Math.sin(t * 6) * 0.08;
    }

    // Pour ring
    const canUpgrade = sh.level < sh.maxLevel;
    vis.pourMesh.visible = canUpgrade;
    if (canUpgrade) {
      vis.pourMat.uniforms.uProgress.value = sh.pourProgress;
      vis.pourMat.uniforms.uTime.value = t;
      vis.pourMat.uniforms.uHighlight.value = sh.isGovernorStanding ? 1.0 : 0.2;
    }
    vis.standTorus.visible = canUpgrade && (sh.isGovernorStanding || sh.pourProgress > 0.01);
    if (vis.standTorus.visible) {
      vis.standTorus.position.y = 0.2 + Math.sin(t * 5) * 0.08;
    }
  }

  private rebuildStrongholdMesh(vis: StrongholdVisual, level: number): void {
    disposeObject3D(vis.meshGroup, this.sharedGeoms, this.sharedMats);
    vis.meshGroup.clear();
    vis.flagParts = [];
    vis.crownPart = null;
    vis.beaconPart = null;

    const g = vis.meshGroup;
    const woodMat = new THREE.MeshStandardMaterial({ color: '#8B5A2B', roughness: 0.85 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#5C3A21', roughness: 0.9 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.78 });
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.85 });
    const obsidianMat = new THREE.MeshStandardMaterial({ color: '#1E1B4B', roughness: 0.45, metalness: 0.55 });
    const roofBlueMat = new THREE.MeshStandardMaterial({
      color: '#2563EB',
      emissive: '#1D4ED8',
      emissiveIntensity: 0.22,
      roughness: 0.48,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#FACC15',
      emissive: '#B45309',
      emissiveIntensity: 0.35,
      metalness: 0.78,
      roughness: 0.22,
    });
    const gateMat = new THREE.MeshStandardMaterial({ color: '#3F2716', roughness: 0.88 });

    const addFlag = (x: number, y: number, z: number, color: string) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.35, 6), goldMat);
      pole.position.set(x, y + 0.65, z);
      g.add(pole);
      const flag = new THREE.Mesh(
        new THREE.PlaneGeometry(0.85, 0.48),
        new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.6 })
      );
      flag.position.set(x + 0.42, y + 1.05, z);
      g.add(flag);
      vis.flagParts.push(flag);
    };

    // Stone courtyard plinth
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(2.85, 3.15, 0.4, 12),
      level >= 5 ? obsidianMat : darkStoneMat
    );
    plinth.position.y = 0.2;
    plinth.receiveShadow = true;
    g.add(plinth);

    if (level <= 1) {
      // Lv1: Makeshift Palisade Fort
      const wallCount = 14;
      for (let i = 0; i < wallCount; i++) {
        const a = (i / wallCount) * Math.PI * 2;
        // Leave front gate opening toward -Z (facing north where rebels approach)
        if (Math.abs(Math.sin(a)) < 0.35 && Math.cos(a) < -0.5) continue;
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.85, 6), woodMat);
        log.position.set(Math.sin(a) * 2.15, 1.1, Math.cos(a) * 2.15);
        log.castShadow = true;
        g.add(log);
      }
      const watch = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.9, 1.8), darkWoodMat);
      watch.position.set(0, 1.35, 0.25);
      watch.castShadow = true;
      g.add(watch);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.15, 4), roofBlueMat);
      roof.position.set(0, 2.85, 0.25);
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      g.add(roof);
      addFlag(0, 3.3, 0.25, '#2563EB');
    } else if (level === 2) {
      // Lv2: Wooden Keep
      const keep = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.5, 2.8), woodMat);
      keep.position.set(0, 1.65, 0);
      keep.castShadow = true;
      g.add(keep);
      const gate = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.35, 0.3), gateMat);
      gate.position.set(0, 1.05, -1.38);
      g.add(gate);
      for (const sx of [-1.55, 1.55]) {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.1, 0.95), darkWoodMat);
        tower.position.set(sx, 1.95, -1.15);
        tower.castShadow = true;
        g.add(tower);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.82, 0.95, 4), roofBlueMat);
        cap.position.set(sx, 3.95, -1.15);
        cap.rotation.y = Math.PI / 4;
        g.add(cap);
      }
      const mainRoof = new THREE.Mesh(new THREE.ConeGeometry(2.35, 1.4, 4), roofBlueMat);
      mainRoof.position.set(0, 3.6, 0.1);
      mainRoof.rotation.y = Math.PI / 4;
      mainRoof.castShadow = true;
      g.add(mainRoof);
      addFlag(0, 4.2, 0.1, '#2563EB');
    } else if (level === 3) {
      // Lv3: Stone Castle with twin turrets
      const wall = new THREE.Mesh(new THREE.BoxGeometry(3.9, 2.5, 3.2), stoneMat);
      wall.position.set(0, 1.65, 0);
      wall.castShadow = true;
      g.add(wall);
      const keep = new THREE.Mesh(new THREE.BoxGeometry(2.3, 3.5, 2.2), stoneMat);
      keep.position.set(0, 2.2, 0.2);
      keep.castShadow = true;
      g.add(keep);
      const gate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.5, 0.32), gateMat);
      gate.position.set(0, 1.15, -1.58);
      g.add(gate);
      // Crenellations
      for (let bx = -1.6; bx <= 1.61; bx += 0.8) {
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.35), darkStoneMat);
        merlon.position.set(bx, 3.1, -1.5);
        g.add(merlon);
      }
      for (const sx of [-1.95, 1.95]) {
        const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 3.8, 10), stoneMat);
        turret.position.set(sx, 2.25, -1.25);
        turret.castShadow = true;
        g.add(turret);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.88, 1.4, 10), roofBlueMat);
        cone.position.set(sx, 4.85, -1.25);
        cone.castShadow = true;
        g.add(cone);
        addFlag(sx, 5.4, -1.25, '#3B82F6');
      }
      const centerRoof = new THREE.Mesh(new THREE.ConeGeometry(1.65, 1.5, 6), roofBlueMat);
      centerRoof.position.set(0, 4.7, 0.2);
      centerRoof.castShadow = true;
      g.add(centerRoof);
      addFlag(0, 5.3, 0.2, '#FACC15');
    } else if (level === 4) {
      // Lv4: Grand Gilded Citadel
      const baseWall = new THREE.Mesh(new THREE.BoxGeometry(4.3, 2.8, 3.5), stoneMat);
      baseWall.position.set(0, 1.75, 0);
      baseWall.castShadow = true;
      g.add(baseWall);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.26, 3.65), goldMat);
      trim.position.set(0, 3.15, 0);
      g.add(trim);
      const spire = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.4, 2.3), stoneMat);
      spire.position.set(0, 2.6, 0.15);
      spire.castShadow = true;
      g.add(spire);
      const gateArch = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.75, 0.36), goldMat);
      gateArch.position.set(0, 1.25, -1.72);
      g.add(gateArch);
      const gateDoor = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.5, 0.4), gateMat);
      gateDoor.position.set(0, 1.15, -1.75);
      g.add(gateDoor);
      // 4 gilded corner turrets
      for (const sx of [-2.05, 2.05]) {
        for (const sz of [-1.45, 1.45]) {
          const tCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.74, 4.2, 10), stoneMat);
          tCyl.position.set(sx, 2.45, sz);
          tCyl.castShadow = true;
          g.add(tCyl);
          const tBand = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.09, 6, 12), goldMat);
          tBand.rotation.x = Math.PI / 2;
          tBand.position.set(sx, 4.35, sz);
          g.add(tBand);
          const tCone = new THREE.Mesh(new THREE.ConeGeometry(0.82, 1.45, 10), roofBlueMat);
          tCone.position.set(sx, 5.25, sz);
          g.add(tCone);
        }
      }
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.35, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), goldMat);
      dome.position.set(0, 4.8, 0.15);
      g.add(dome);
      addFlag(-2.05, 5.8, -1.45, '#2563EB');
      addFlag(2.05, 5.8, -1.45, '#2563EB');
      addFlag(0, 6.0, 0.15, '#FACC15');
    } else {
      // Lv5: Imperium Fortress with glowing beacon & levitating golden crown!
      const base = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.0, 3.8), obsidianMat);
      base.position.set(0, 1.85, 0);
      base.castShadow = true;
      g.add(base);
      const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(4.78, 0.3, 3.98), goldMat);
      goldTrim.position.set(0, 3.35, 0);
      g.add(goldTrim);
      const citadel = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.95, 4.8, 8), obsidianMat);
      citadel.position.set(0, 2.8, 0.1);
      citadel.castShadow = true;
      g.add(citadel);
      // 4 Imperial winged towers
      for (const sx of [-2.2, 2.2]) {
        for (const sz of [-1.55, 1.55]) {
          const t = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.76, 4.8, 8), obsidianMat);
          t.position.set(sx, 2.75, sz);
          t.castShadow = true;
          g.add(t);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(0.84, 1.6, 8), goldMat);
          cap.position.set(sx, 5.9, sz);
          g.add(cap);
        }
      }
      // Radiant Imperial Sky Beacon
      const beaconMat = new THREE.MeshBasicMaterial({
        color: '#38BDF8',
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.68, 7.5, 12, 1, true), beaconMat);
      beacon.position.set(0, 8.2, 0.1);
      g.add(beacon);
      vis.beaconPart = beacon;

      // Floating Spinning Golden Crown Monument
      const crownGroup = new THREE.Group();
      crownGroup.position.set(0, 6.35, 0.1);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.18, 8, 20), goldMat);
      band.rotation.x = Math.PI / 2;
      crownGroup.add(band);
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const prong = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.65, 5), goldMat);
        prong.position.set(Math.cos(ang) * 0.92, 0.42, Math.sin(ang) * 0.92);
        crownGroup.add(prong);
      }
      const coreGem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.55, 0),
        new THREE.MeshStandardMaterial({
          color: '#38BDF8',
          emissive: '#38BDF8',
          emissiveIntensity: 1.4,
        })
      );
      crownGroup.add(coreGem);
      g.add(crownGroup);
      vis.crownPart = crownGroup;

      addFlag(-2.2, 6.5, -1.55, '#FACC15');
      addFlag(2.2, 6.5, -1.55, '#FACC15');
    }
  }

  // ==========================================================================
  // 7. Buildable Plots, Blueprints & 4 Tower Families + Barracks/Mine/Altars
  // ==========================================================================

  private syncPlots(plots: PlotRuntime[], t: number, dt: number): void {
    const activeIds = new Set<string>();
    for (const plot of plots) {
      activeIds.add(plot.id);
      let vis = this.plotVisuals.get(plot.id);
      if (!vis) {
        vis = this.createPlotVisual(plot);
        this.plotVisuals.set(plot.id, vis);
        this.dynamicGroup.add(vis.root);
      }
      vis.root.position.set(plot.x, plot.y, plot.z);

      const key = `${plot.category}|${plot.level}|${plot.towerBranch}|${plot.towerSpec}|${plot.barracksBranch}|${plot.altarKind || ''}`;
      if (vis.cacheKey !== key) {
        const wasBuilt = vis.cacheKey !== '';
        this.rebuildPlotBuilding(vis, plot);
        vis.cacheKey = key;
        if (wasBuilt && plot.level > 0) {
          vis.buildBounce = 1.0;
        }
      }

      // Springy pop-in bounce when newly constructed or upgraded
      if (vis.buildBounce > 0.005) {
        vis.buildBounce = Math.max(0, vis.buildBounce - dt * 2.8);
        const sY = 1 + Math.sin(vis.buildBounce * Math.PI) * 0.28;
        const sXZ = 1 - Math.sin(vis.buildBounce * Math.PI) * 0.1;
        vis.buildingGroup.scale.set(sXZ, sY, sXZ);
      } else {
        vis.buildingGroup.scale.set(1, 1, 1);
      }

      // Pour progress ring & selection highlight
      const canPour = plot.level < plot.maxLevel;
      vis.pourMesh.visible = canPour || plot.isSelected;
      vis.pourMat.uniforms.uProgress.value = canPour ? plot.pourProgress : 0;
      vis.pourMat.uniforms.uTime.value = t + plot.pulsePhase;
      vis.pourMat.uniforms.uHighlight.value = plot.isSelected ? 1.0 : plot.isGovernorStanding ? 0.85 : plot.level === 0 ? 0.5 : 0.08;

      vis.standTorus.visible = (canPour && (plot.isGovernorStanding || plot.pourProgress > 0.01)) || plot.isSelected;
      if (vis.standTorus.visible) {
        vis.standTorus.position.y = 0.16 + Math.sin(t * 5.2 + plot.pulsePhase) * 0.07;
        const s = 1 + Math.sin(t * 4.5 + plot.pulsePhase) * 0.04;
        vis.standTorus.scale.set(s, s, 1);
      }

      // Animate turret yaw & recoil
      if (vis.turretPivot) {
        vis.turretPivot.rotation.y = plot.turretYaw;
      }
      if (vis.recoilPart) {
        vis.recoilPart.position.z = -plot.recoil * 0.38;
      }
      // Levitating spinning crystals / tesla coils / empty blueprint holograms
      if (vis.spinPart) {
        vis.spinPart.rotation.y = t * (plot.level === 0 ? 1.4 : 2.2) + plot.pulsePhase;
        vis.spinPart.position.y = (vis.spinPart.userData.baseY as number || 2.0) + Math.sin(t * 3.0 + plot.pulsePhase) * 0.15;
      }
      // Animated gold mine ore cart
      if (vis.mineCart) {
        vis.mineCart.position.z = 0.7 + Math.sin(t * 1.9 + plot.pulsePhase) * 0.45;
      }
      // Fluttering barracks banner
      if (vis.bannerPart) {
        vis.bannerPart.rotation.y = Math.sin(t * 4.2 + plot.pulsePhase) * 0.25;
      }
      // Barracks rally flag
      if (plot.category === 'barracks' && plot.level > 0) {
        vis.rallyMarker.visible = true;
        vis.rallyMarker.position.set(plot.rallyX - plot.x, 0.05, plot.rallyZ - plot.z);
        vis.rallyMarker.rotation.y = t * 1.2;
      } else {
        vis.rallyMarker.visible = false;
      }
    }

    // Remove stale plots if chapter changed
    for (const [id, vis] of this.plotVisuals.entries()) {
      if (!activeIds.has(id)) {
        this.dynamicGroup.remove(vis.root);
        disposeObject3D(vis.root, this.sharedGeoms, this.sharedMats);
        this.plotVisuals.delete(id);
      }
    }
  }

  private createPlotVisual(plot: PlotRuntime): PlotVisual {
    const root = new THREE.Group();
    const buildingGroup = new THREE.Group();
    root.add(buildingGroup);

    const ringColor =
      plot.category === 'tower'
        ? '#38BDF8'
        : plot.category === 'barracks'
          ? '#60A5FA'
          : plot.category === 'mine'
            ? '#FACC15'
            : '#C084FC';

    const pourMat = createPourRingMaterial(ringColor);
    const pourMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.85, 3.85), pourMat);
    pourMesh.rotation.x = -Math.PI / 2;
    pourMesh.position.y = 0.09;
    root.add(pourMesh);

    const standTorus = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.08, 8, 28),
      new THREE.MeshStandardMaterial({
        color: '#FACC15',
        emissive: '#F59E0B',
        emissiveIntensity: 0.9,
        metalness: 0.7,
        roughness: 0.22,
      })
    );
    standTorus.rotation.x = Math.PI / 2;
    standTorus.position.y = 0.16;
    standTorus.visible = false;
    root.add(standTorus);

    // Subtle glowing rally point marker for Barracks
    const rallyMarker = new THREE.Group();
    const rRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.62, 16),
      new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.6, side: THREE.DoubleSide })
    );
    rRing.rotation.x = -Math.PI / 2;
    rallyMarker.add(rRing);
    const rPin = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.55, 5),
      new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#0284C7', emissiveIntensity: 0.8 })
    );
    rPin.position.y = 0.4;
    rPin.rotation.x = Math.PI;
    rallyMarker.add(rPin);
    rallyMarker.visible = false;
    root.add(rallyMarker);

    return {
      root,
      buildingGroup,
      turretPivot: null,
      recoilPart: null,
      spinPart: null,
      mineCart: null,
      bannerPart: null,
      pourMat,
      pourMesh,
      standTorus,
      rallyMarker,
      cacheKey: '',
      buildBounce: 0,
    };
  }

  private rebuildPlotBuilding(vis: PlotVisual, plot: PlotRuntime): void {
    disposeObject3D(vis.buildingGroup, this.sharedGeoms, this.sharedMats);
    vis.buildingGroup.clear();
    vis.turretPivot = null;
    vis.recoilPart = null;
    vis.spinPart = null;
    vis.mineCart = null;
    vis.bannerPart = null;

    const g = vis.buildingGroup;
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.8 });
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.86 });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#9A6331', roughness: 0.84 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#FACC15',
      emissive: '#B45309',
      emissiveIntensity: 0.28,
      metalness: 0.78,
      roughness: 0.25,
    });
    const royalBlueMat = new THREE.MeshStandardMaterial({ color: '#2563EB', roughness: 0.55 });
    const ironMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.72, roughness: 0.35 });

    // Stone foundation pad
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(1.42, 1.58, 0.22, 8),
      plot.level === 0 ? darkStoneMat : stoneMat
    );
    pad.position.y = 0.11;
    pad.receiveShadow = true;
    g.add(pad);

    // Level 0: Empty Glowing Blueprint Pad!
    if (plot.level === 0) {
      const holoColor =
        plot.category === 'tower'
          ? '#38BDF8'
          : plot.category === 'barracks'
            ? '#60A5FA'
            : plot.category === 'mine'
              ? '#FACC15'
              : '#C084FC';
      const holoMat = new THREE.MeshStandardMaterial({
        color: holoColor,
        emissive: holoColor,
        emissiveIntensity: 0.85,
        transparent: true,
        opacity: 0.55,
        roughness: 0.2,
      });
      const holo = new THREE.Group();
      if (plot.category === 'tower') {
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 0.95, 6), holoMat);
        holo.add(spire);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.55, 6), holoMat);
        cap.position.y = 0.72;
        holo.add(cap);
      } else if (plot.category === 'barracks') {
        const tent = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.9, 4), holoMat);
        holo.add(tent);
      } else if (plot.category === 'mine') {
        const nugget = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 0), holoMat);
        holo.add(nugget);
      } else {
        const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), holoMat);
        prism.scale.set(0.8, 1.45, 0.8);
        holo.add(prism);
      }
      holo.position.y = 0.85;
      holo.userData.baseY = 0.85;
      g.add(holo);
      vis.spinPart = holo;
      return;
    }

    const lv = plot.level;

    // ------------------------------------------------------------------------
    // TOWER PLOT (4 Families + Lv4/Lv5 Specializations)
    // ------------------------------------------------------------------------
    if (plot.category === 'tower') {
      const branch: TowerBranch = plot.towerBranch === 'none' ? 'arrow' : plot.towerBranch;
      const spec: TowerSpec = plot.towerSpec;

      if (branch === 'arrow') {
        const h = 1.65 + lv * 0.42;
        const bodyMat = lv >= 3 ? stoneMat : woodMat;
        const towerBody = new THREE.Mesh(new THREE.BoxGeometry(1.45, h, 1.45), bodyMat);
        towerBody.position.y = 0.2 + h * 0.5;
        towerBody.castShadow = true;
        towerBody.receiveShadow = true;
        g.add(towerBody);

        // Battlement parapet
        const deckY = 0.22 + h;
        const deck = new THREE.Mesh(
          new THREE.BoxGeometry(1.85, 0.26, 1.85),
          spec === 'ranger' ? new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.6 }) : lv >= 4 ? goldMat : darkStoneMat
        );
        deck.position.y = deckY;
        deck.castShadow = true;
        g.add(deck);

        // Corner merlons
        for (const sx of [-0.78, 0.78]) {
          for (const sz of [-0.78, 0.78]) {
            const m = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.28), bodyMat);
            m.position.set(sx, deckY + 0.26, sz);
            g.add(m);
          }
        }

        // Rotating 3D Archer / Musketeer / Ranger on battlement
        const pivot = new THREE.Group();
        pivot.position.set(0, deckY + 0.14, 0);
        const tunicColor =
          spec === 'musketeer' ? '#DC2626' : spec === 'ranger' ? '#10B981' : '#2563EB';
        const torso = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.3, 0.65, 8),
          new THREE.MeshStandardMaterial({ color: tunicColor, roughness: 0.65 })
        );
        torso.position.y = 0.38;
        pivot.add(torso);
        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.21, 10, 8),
          new THREE.MeshStandardMaterial({ color: '#F5CBA7', roughness: 0.7 })
        );
        head.position.y = 0.85;
        pivot.add(head);
        const helm = new THREE.Mesh(
          new THREE.ConeGeometry(0.26, 0.32, 8),
          spec === 'musketeer' ? ironMat : spec === 'ranger' ? new THREE.MeshStandardMaterial({ color: '#065F46' }) : royalBlueMat
        );
        helm.position.y = 1.05;
        pivot.add(helm);

        const weaponGroup = new THREE.Group();
        weaponGroup.position.set(0.2, 0.55, 0.28);
        if (spec === 'musketeer') {
          const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.05, 8), goldMat);
          barrel.rotation.x = Math.PI / 2;
          barrel.position.z = 0.45;
          weaponGroup.add(barrel);
        } else {
          const bow = new THREE.Mesh(
            new THREE.TorusGeometry(0.36, 0.05, 6, 12, Math.PI),
            spec === 'ranger' ? new THREE.MeshStandardMaterial({ color: '#34D399', emissive: '#10B981', emissiveIntensity: 0.6 }) : woodMat
          );
          bow.rotation.y = Math.PI / 2;
          bow.position.z = 0.2;
          weaponGroup.add(bow);
        }
        pivot.add(weaponGroup);
        g.add(pivot);
        vis.turretPivot = pivot;
        vis.recoilPart = weaponGroup;
      } else if (branch === 'cannon') {
        const h = 1.35 + lv * 0.32;
        const baseColor =
          spec === 'blazing'
            ? new THREE.MeshStandardMaterial({ color: '#451A03', roughness: 0.75 })
            : spec === 'cryo'
              ? new THREE.MeshStandardMaterial({ color: '#1E3A8A', roughness: 0.55 })
              : stoneMat;
        const bastion = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.32, h, 8), baseColor);
        bastion.position.y = 0.2 + h * 0.5;
        bastion.castShadow = true;
        g.add(bastion);

        const deckY = 0.22 + h;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.14, 8, 16), lv >= 4 ? goldMat : ironMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = deckY;
        g.add(ring);

        // Rotating & recoiling brass/iron cannon
        const pivot = new THREE.Group();
        pivot.position.set(0, deckY + 0.32, 0);

        const carriage = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.85), woodMat);
        pivot.add(carriage);

        const recoilHolder = new THREE.Group();
        const barrelMat =
          spec === 'blazing'
            ? new THREE.MeshStandardMaterial({ color: '#EA580C', emissive: '#9A3412', emissiveIntensity: 0.65, metalness: 0.7, roughness: 0.3 })
            : spec === 'cryo'
              ? new THREE.MeshStandardMaterial({ color: '#7DD3FC', emissive: '#0284C7', emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.25 })
              : lv >= 3
                ? goldMat
                : ironMat;
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.45, 10), barrelMat);
        barrel.rotation.x = Math.PI / 2 - 0.12;
        barrel.position.set(0, 0.26, 0.42);
        barrel.castShadow = true;
        recoilHolder.add(barrel);

        const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.06, 6, 12), goldMat);
        muzzleRing.position.set(0, 0.35, 1.12);
        recoilHolder.add(muzzleRing);

        pivot.add(recoilHolder);
        g.add(pivot);
        vis.turretPivot = pivot;
        vis.recoilPart = recoilHolder;
      } else if (branch === 'tesla') {
        const h = 1.6 + lv * 0.4;
        const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 1.08, h, 8), darkStoneMat);
        spireBase.position.y = 0.2 + h * 0.5;
        spireBase.castShadow = true;
        g.add(spireBase);

        const copperMat = new THREE.MeshStandardMaterial({
          color: '#D97706',
          metalness: 0.82,
          roughness: 0.24,
        });
        const plasmaMat = new THREE.MeshStandardMaterial({
          color: '#7DD3FC',
          emissive: '#38BDF8',
          emissiveIntensity: 1.7,
          roughness: 0.15,
        });

        // Copper induction coils
        const coilCount = Math.min(4, 2 + Math.floor(lv / 2));
        for (let c = 0; c < coilCount; c++) {
          const torus = new THREE.Mesh(new THREE.TorusGeometry(0.75 - c * 0.1, 0.1, 8, 16), copperMat);
          torus.rotation.x = Math.PI / 2;
          torus.position.y = 0.85 + c * 0.52;
          g.add(torus);
        }

        const topY = 0.75 + h;
        const orbGroup = new THREE.Group();
        orbGroup.position.y = topY;
        orbGroup.userData.baseY = topY;
        const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(spec === 'storm_coil' ? 0.56 : 0.44, 1), plasmaMat);
        orbGroup.add(orb);
        const arcRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.78, 0.06, 6, 18),
          new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.88 })
        );
        arcRing.rotation.x = 0.65;
        orbGroup.add(arcRing);
        if (spec === 'storm_coil') {
          const arcRing2 = new THREE.Mesh(
            new THREE.TorusGeometry(0.9, 0.06, 6, 18),
            new THREE.MeshBasicMaterial({ color: '#A5F3FC', transparent: true, opacity: 0.88 })
          );
          arcRing2.rotation.y = 0.8;
          arcRing2.rotation.x = -0.6;
          orbGroup.add(arcRing2);
        }
        g.add(orbGroup);

        // Glowing electric ground aura around Tesla Spire pad
        const teslaHalo = new THREE.Mesh(
          new THREE.RingGeometry(1.18, 1.56, 22),
          new THREE.MeshBasicMaterial({
            color: '#38BDF8',
            transparent: true,
            opacity: 0.52,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        teslaHalo.rotation.x = -Math.PI / 2;
        teslaHalo.position.y = 0.24;
        g.add(teslaHalo);
        vis.spinPart = orbGroup;
      } else {
        // frost_obelisk: Nordic stone dais + icy frost aura + levitating spinning glacier crystal!
        const dais = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 1.0, 6), stoneMat);
        dais.position.y = 0.7;
        dais.castShadow = true;
        g.add(dais);

        const frostAura = new THREE.Mesh(
          new THREE.RingGeometry(1.15, 1.68, 24),
          new THREE.MeshBasicMaterial({
            color: '#67E8F9',
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        frostAura.rotation.x = -Math.PI / 2;
        frostAura.position.y = 0.24;
        g.add(frostAura);

        const iceMat = new THREE.MeshStandardMaterial({
          color: '#E0F2FE',
          emissive: '#38BDF8',
          emissiveIntensity: 1.15,
          roughness: 0.1,
          metalness: 0.28,
          transparent: true,
          opacity: 0.92,
        });

        const crystalY = 2.2 + lv * 0.24;
        const crystalGroup = new THREE.Group();
        crystalGroup.position.y = crystalY;
        crystalGroup.userData.baseY = crystalY;
        const mainCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.66 + lv * 0.05, 0), iceMat);
        mainCrystal.scale.set(0.8, 1.8, 0.8);
        mainCrystal.castShadow = true;
        crystalGroup.add(mainCrystal);

        // Orbiting frost shards + icy halo ring
        const shardCount = spec === 'glacier_spire' ? 4 : 3;
        for (let k = 0; k < shardCount; k++) {
          const a = (k / shardCount) * Math.PI * 2;
          const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), iceMat);
          shard.position.set(Math.cos(a) * 0.95, -0.08, Math.sin(a) * 0.95);
          shard.scale.set(0.7, 1.55, 0.7);
          crystalGroup.add(shard);
        }
        const frostRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.88, 0.05, 6, 20),
          new THREE.MeshBasicMaterial({ color: '#A5F3FC', transparent: true, opacity: 0.8 })
        );
        frostRing.rotation.x = Math.PI / 2;
        crystalGroup.add(frostRing);
        g.add(crystalGroup);
        vis.spinPart = crystalGroup;
      }
      return;
    }

    // ------------------------------------------------------------------------
    // BARRACKS PAVILION (Infantry vs Cavalry)
    // ------------------------------------------------------------------------
    if (plot.category === 'barracks') {
      const isCav: boolean = (plot.barracksBranch as BarracksBranch) === 'cavalry';
      const tentMat = new THREE.MeshStandardMaterial({
        color: isCav ? '#1D4ED8' : '#2563EB',
        roughness: 0.65,
      });
      const stripeMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.7 });

      if (lv >= 3) {
        // Stone Garrison Hall
        const hall = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.5, 1.75), stoneMat);
        hall.position.y = 0.95;
        hall.castShadow = true;
        g.add(hall);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.72, 1.15, 4), tentMat);
        roof.position.y = 2.25;
        roof.rotation.y = Math.PI / 4;
        roof.castShadow = true;
        g.add(roof);
      } else {
        // Striped Medieval War Pavilion
        const base = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.15, 0.95, 8), stripeMat);
        base.position.y = 0.68;
        base.castShadow = true;
        g.add(base);
        const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.32, 1.15, 8), tentMat);
        canopy.position.y = 1.7;
        canopy.castShadow = true;
        g.add(canopy);
      }

      // Emblem flag atop barracks
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.1, 6), goldMat);
      pole.position.y = lv >= 3 ? 3.2 : 2.65;
      g.add(pole);
      const flag = new THREE.Mesh(
        new THREE.PlaneGeometry(0.85, 0.48),
        new THREE.MeshStandardMaterial({
          color: isCav ? '#FACC15' : '#38BDF8',
          side: THREE.DoubleSide,
        })
      );
      flag.position.set(0.42, lv >= 3 ? 3.5 : 2.95, 0);
      g.add(flag);
      vis.bannerPart = flag;
      return;
    }

    // ------------------------------------------------------------------------
    // GOLD MINE (Rocky Shaft + Gleaming Ore Cart)
    // ------------------------------------------------------------------------
    if (plot.category === 'mine') {
      const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(1.18, 0), darkStoneMat);
      mound.scale.set(1.15, 0.85 + lv * 0.1, 1.0);
      mound.position.set(0, 0.82, -0.2);
      mound.castShadow = true;
      g.add(mound);

      // Timber shaft frame
      for (const sx of [-0.52, 0.52]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.18), woodMat);
        post.position.set(sx, 0.78, 0.55);
        g.add(post);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.2, 0.22), woodMat);
      beam.position.set(0, 1.38, 0.55);
      g.add(beam);

      // Embedded golden ore veins
      for (let i = 0; i < 3 + lv; i++) {
        const a = (i / (3 + lv)) * Math.PI * 2;
        const ore = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), goldMat);
        ore.position.set(Math.cos(a) * 0.85, 0.75 + (i % 2) * 0.45, -0.2 + Math.sin(a) * 0.65);
        g.add(ore);
      }

      // Animated gleaming ore cart on rails
      const cart = new THREE.Group();
      const tub = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.36, 0.78), ironMat);
      tub.position.y = 0.34;
      cart.add(tub);
      const pile = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), goldMat);
      pile.position.y = 0.56;
      cart.add(pile);
      cart.position.set(0, 0.05, 0.85);
      g.add(cart);
      vis.mineCart = cart;
      return;
    }

    // ------------------------------------------------------------------------
    // ELEMENTAL ALTAR (Flame / Frost / Healing Crystal Pedestal)
    // ------------------------------------------------------------------------
    const altarKind: AltarKind = plot.altarKind || 'flame';
    const altarColor =
      altarKind === 'flame' ? '#F97316' : altarKind === 'frost' ? '#38BDF8' : '#34D399';
    const altarEmissive =
      altarKind === 'flame' ? '#EA580C' : altarKind === 'frost' ? '#0284C7' : '#059669';

    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.05, 1.05, 6), stoneMat);
    pedestal.position.y = 0.65;
    pedestal.castShadow = true;
    g.add(pedestal);

    const crystalMat = new THREE.MeshStandardMaterial({
      color: altarColor,
      emissive: altarEmissive,
      emissiveIntensity: 1.2,
      roughness: 0.15,
      metalness: 0.3,
    });
    const crystalGroup = new THREE.Group();
    crystalGroup.position.y = 2.05;
    crystalGroup.userData.baseY = 2.05;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), crystalMat);
    gem.scale.set(0.85, 1.65, 0.85);
    crystalGroup.add(gem);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.06, 6, 20),
      new THREE.MeshBasicMaterial({ color: altarColor, transparent: true, opacity: 0.8 })
    );
    halo.rotation.x = Math.PI / 2;
    crystalGroup.add(halo);
    g.add(crystalGroup);
    vis.spinPart = crystalGroup;
  }

  // ==========================================================================
  // 8. Mounted Custom Governor (6 Mounts, 7 Headgears, 6 Weapons, Skin & Trail)
  // ==========================================================================

  private syncGovernor(
    gov: GovernorRuntime,
    heroCustom: HeroCustomizationLoadout | undefined,
    skin: UnitSkinPalette,
    trail: TrailSkinPalette,
    t: number,
    dt: number
  ): void {
    const mountId = heroCustom?.mount.id || 'white-warhorse';
    const headgearId = heroCustom?.headgear.id || 'royal-crown';
    const weaponId = heroCustom?.weapon.id || 'royal-bow';
    const customKey = `${mountId}|${headgearId}|${weaponId}|${skin.id}|${trail.id}`;

    if (!this.governorVisual) {
      const root = new THREE.Group();
      const bodyGroup = new THREE.Group();
      root.add(bodyGroup);

      // Ground royal presence ring
      const groundRing = new THREE.Mesh(
        new THREE.RingGeometry(0.92, 1.18, 28),
        new THREE.MeshBasicMaterial({
          color: skin.glow || '#38BDF8',
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      groundRing.rotation.x = -Math.PI / 2;
      groundRing.position.y = 0.09;
      root.add(groundRing);

      const aegisDome = new THREE.Mesh(
        new THREE.SphereGeometry(1.48, 18, 14),
        new THREE.MeshBasicMaterial({
          color: '#FACC15',
          transparent: true,
          opacity: 0.3,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      aegisDome.position.y = 1.1;
      aegisDome.visible = false;
      root.add(aegisDome);

      const rapidRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.25, 0.08, 8, 24),
        new THREE.MeshBasicMaterial({ color: '#FACC15', transparent: true, opacity: 0.85 })
      );
      rapidRing.rotation.x = Math.PI / 2;
      rapidRing.position.y = 0.45;
      rapidRing.visible = false;
      root.add(rapidRing);

      const moraleRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.5, 0.09, 8, 24),
        new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.78 })
      );
      moraleRing.rotation.x = Math.PI / 2;
      moraleRing.position.y = 0.22;
      moraleRing.visible = false;
      root.add(moraleRing);

      // Orbiting 3D trail particles
      const trailParticles: THREE.Mesh[] = [];
      const trailPhases: number[] = [];
      const pGeo = new THREE.OctahedronGeometry(0.15, 0);
      for (let i = 0; i < 8; i++) {
        const col = trail.colors[i % trail.colors.length] || trail.primary || '#FACC15';
        const pm = new THREE.Mesh(
          pGeo,
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 })
        );
        root.add(pm);
        trailParticles.push(pm);
        trailPhases.push((i / 8) * Math.PI * 2);
      }

      this.dynamicGroup.add(root);
      this.governorVisual = {
        root,
        bodyGroup,
        mountLegs: [],
        wings: [],
        tail: null,
        cape: null,
        weaponArm: null,
        halo: null,
        aegisDome,
        rapidRing,
        moraleRing,
        groundRing,
        trailParticles,
        trailPhases,
        customKey: '',
      };
    }

    const vis = this.governorVisual;
    if (vis.customKey !== customKey) {
      this.rebuildGovernorMesh(vis, mountId, headgearId, weaponId, skin, trail);
      vis.customKey = customKey;
    }

    vis.root.visible = gov.alive;
    if (!gov.alive) return;

    vis.root.position.set(gov.x, gov.y, gov.z);
    vis.bodyGroup.rotation.y = gov.rotY;

    // Galloping bob & leg animation
    const gallopAmp = gov.moving ? 0.58 * Math.max(0.4, gov.speedRatio) : 0.06;
    const gallopPhase = gov.moving ? gov.walkPhase * 2.2 : t * 2.4;
    vis.bodyGroup.position.y = gov.moving
      ? Math.abs(Math.sin(gallopPhase)) * 0.16
      : Math.sin(t * 2.8) * 0.03;

    // Stomp jump boost
    if (gov.stompAnim > 0) {
      vis.bodyGroup.position.y += Math.sin(gov.stompAnim * Math.PI) * 0.85;
    }

    for (let i = 0; i < vis.mountLegs.length; i++) {
      const sign = i % 2 === 0 ? 1 : -1;
      const offset = i < 2 ? 0 : Math.PI * 0.7;
      vis.mountLegs[i].rotation.x = Math.sin(gallopPhase + offset) * gallopAmp * sign;
    }

    // Flapping Pegasus wings!
    for (let i = 0; i < vis.wings.length; i++) {
      const side = i === 0 ? -1 : 1;
      vis.wings[i].rotation.z = side * (0.25 + Math.sin(t * 7.5) * 0.55);
    }

    if (vis.tail) {
      vis.tail.rotation.x = 0.35 + Math.sin(t * 6.0) * 0.22;
    }
    if (vis.cape) {
      vis.cape.rotation.x = (gov.moving ? 0.52 : 0.18) + Math.sin(t * 7.2) * 0.15;
    }
    if (vis.weaponArm) {
      vis.weaponArm.rotation.x = -0.25 - Math.sin(gov.atkAnim * Math.PI) * 1.1;
    }
    if (vis.halo) {
      vis.halo.rotation.z = t * 2.2;
    }

    // Skill Auras
    vis.aegisDome.visible = gov.aegisTimer > 0;
    if (vis.aegisDome.visible) {
      vis.aegisDome.rotation.y += dt * 1.4;
    }
    vis.rapidRing.visible = gov.rapidFireActive > 0;
    if (vis.rapidRing.visible) {
      vis.rapidRing.rotation.z = t * 5.0;
      vis.rapidRing.position.y = 0.5 + Math.sin(t * 8) * 0.15;
    }
    vis.moraleRing.visible = gov.emoteMoraleTimer > 0;
    if (vis.moraleRing.visible) {
      const s = 1 + Math.sin(t * 6) * 0.15;
      vis.moraleRing.scale.set(s, s, 1);
    }

    // Orbiting aura when idle, streaming glowing wake behind the mount while galloping!
    const orbitRad = gov.moving ? 0.92 : 0.95;
    const backX = -Math.sin(gov.rotY);
    const backZ = -Math.cos(gov.rotY);
    for (let i = 0; i < vis.trailParticles.length; i++) {
      const p = vis.trailParticles[i];
      if (gov.moving) {
        const phase = (t * 2.8 + i / vis.trailParticles.length) % 1;
        const spread = Math.sin(t * 9 + i * 2.1) * 0.42;
        const dist = 0.55 + phase * 1.95;
        p.position.set(
          backX * dist - backZ * spread,
          0.35 + (1 - phase) * 0.48 + Math.sin(phase * Math.PI) * 0.2,
          backZ * dist + backX * spread
        );
        p.rotation.y = t * 5 + i;
        p.scale.setScalar((1 - phase * 0.65) * 1.25);
      } else {
        const a = t * 1.9 + vis.trailPhases[i];
        p.position.set(
          Math.cos(a) * orbitRad,
          0.42 + Math.sin(a * 2) * 0.24,
          Math.sin(a) * orbitRad
        );
        p.rotation.y = a;
        p.scale.setScalar(0.8);
      }
    }
  }

  private rebuildGovernorMesh(
    vis: GovernorVisual,
    mountId: string,
    headgearId: string,
    weaponId: string,
    skin: UnitSkinPalette,
    trail: TrailSkinPalette
  ): void {
    disposeObject3D(vis.bodyGroup, this.sharedGeoms, this.sharedMats);
    vis.bodyGroup.clear();
    vis.bodyGroup.scale.setScalar(1.16);
    vis.mountLegs = [];
    vis.wings = [];
    vis.tail = null;
    vis.cape = null;
    vis.weaponArm = null;
    vis.halo = null;

    // Update trail colors
    for (let i = 0; i < vis.trailParticles.length; i++) {
      const col = trail.colors[i % trail.colors.length] || trail.primary || '#FACC15';
      (vis.trailParticles[i].material as THREE.MeshBasicMaterial).color.set(col);
    }
    (vis.groundRing.material as THREE.MeshBasicMaterial).color.set(skin.glow || '#38BDF8');

    const g = vis.bodyGroup;

    // 1. Build 3D Mount
    const isWolf = mountId === 'frost-direwolf';
    const isLion = mountId === 'golden-lion';
    const isPegasus = mountId === 'flame-pegasus';
    const isArmored = mountId === 'armored-charger';
    const isMidnight = mountId === 'midnight-destrier';

    const mountPrimary =
      isMidnight
        ? '#1E293B'
        : isArmored
          ? '#CBD5E1'
          : isWolf
            ? '#BAE6FD'
            : isLion
              ? '#F59E0B'
              : isPegasus
                ? '#FB923C'
                : '#F8FAFC';
    const mountSecondary =
      isMidnight
        ? '#0F172A'
        : isArmored
          ? '#2563EB'
          : isWolf
            ? '#0284C7'
            : isLion
              ? '#92400E'
              : isPegasus
                ? '#DC2626'
                : '#94A3B8';

    const mountMat = new THREE.MeshStandardMaterial({
      color: mountPrimary,
      roughness: isArmored ? 0.32 : 0.65,
      metalness: isArmored ? 0.7 : 0.1,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: mountSecondary,
      emissive: isPegasus ? '#EA580C' : isMidnight ? '#6D28D9' : '#000000',
      emissiveIntensity: isPegasus ? 0.5 : isMidnight ? 0.35 : 0,
      roughness: 0.45,
      metalness: 0.35,
    });

    // Torso
    const bodyHeight = isWolf ? 0.72 : 0.88;
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(isLion ? 0.82 : 0.7, isWolf ? 0.5 : 0.6, 1.48),
      mountMat
    );
    torso.position.set(0, bodyHeight, 0);
    torso.castShadow = true;
    g.add(torso);

    // Saddle / Barding
    const saddle = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.28, 0.84),
      new THREE.MeshStandardMaterial({ color: skin.body, roughness: 0.55 })
    );
    saddle.position.set(0, bodyHeight + 0.18, -0.05);
    g.add(saddle);

    // Neck & Head
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.65, 0.42), mountMat);
    neck.position.set(0, bodyHeight + 0.32, 0.68);
    neck.rotation.x = isWolf ? 0.55 : 0.32;
    g.add(neck);

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(isLion ? 0.56 : 0.42, 0.4, isWolf ? 0.68 : 0.58),
      mountMat
    );
    head.position.set(0, bodyHeight + (isWolf ? 0.46 : 0.62), 0.96);
    head.castShadow = true;
    g.add(head);

    // Mount-specific iconic features
    if (isLion) {
      const mane = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.18, 7, 12), trimMat);
      mane.position.set(0, bodyHeight + 0.54, 0.78);
      g.add(mane);
    } else if (isWolf) {
      for (const sx of [-0.15, 0.15]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 4), trimMat);
        ear.position.set(sx, bodyHeight + 0.76, 0.88);
        g.add(ear);
      }
      const frostMane = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.7, 5), trimMat);
      frostMane.rotation.x = -0.6;
      frostMane.position.set(0, bodyHeight + 0.35, 0.5);
      g.add(frostMane);
    } else if (isPegasus) {
      // Flapping 3D Fire Wings!
      const wingMat = new THREE.MeshStandardMaterial({
        color: '#FDE047',
        emissive: '#F97316',
        emissiveIntensity: 0.85,
        side: THREE.DoubleSide,
      });
      for (const side of [-1, 1]) {
        const wingPivot = new THREE.Group();
        wingPivot.position.set(side * 0.38, bodyHeight + 0.2, 0.1);
        const wingMain = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.58), wingMat);
        wingMain.position.set(side * 0.58, 0.15, -0.08);
        wingPivot.add(wingMain);
        const wingTip = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.75, 4), trimMat);
        wingTip.rotation.z = -side * Math.PI * 0.5;
        wingTip.position.set(side * 1.25, 0.18, -0.15);
        wingPivot.add(wingTip);
        g.add(wingPivot);
        vis.wings.push(wingPivot);
      }
    } else if (isMidnight) {
      // Glowing cyan/violet steed eyes
      const eyeMat = new THREE.MeshBasicMaterial({ color: '#38BDF8' });
      for (const sx of [-0.16, 0.16]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), eyeMat);
        eye.position.set(sx, bodyHeight + 0.68, 1.18);
        g.add(eye);
      }
    }

    // 4 Animated Galloping Legs
    const legCoords = [
      [-0.26, 0.5],
      [0.26, 0.5],
      [-0.26, -0.52],
      [0.26, -0.52],
    ];
    for (const [lx, lz] of legCoords) {
      const legPivot = new THREE.Group();
      legPivot.position.set(lx, bodyHeight - 0.18, lz);
      const legMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, bodyHeight - 0.1, 0.2), mountMat);
      legMesh.position.y = -(bodyHeight - 0.1) * 0.5;
      legMesh.castShadow = true;
      legPivot.add(legMesh);
      g.add(legPivot);
      vis.mountLegs.push(legPivot);
    }

    // Tail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, bodyHeight + 0.08, -0.74);
    const tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.65, 5), trimMat);
    tailMesh.position.set(0, -0.22, -0.15);
    tailMesh.rotation.x = 0.6;
    tailPivot.add(tailMesh);
    g.add(tailPivot);
    vis.tail = tailPivot;

    // 2. Rider (Governor wearing UnitSkinPalette)
    const riderY = bodyHeight + 0.34;
    const armorMat = new THREE.MeshStandardMaterial({
      color: skin.body,
      roughness: 0.45,
      metalness: 0.35,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: skin.accent,
      emissive: skin.accent,
      emissiveIntensity: 0.25,
      metalness: 0.72,
      roughness: 0.25,
    });
    const capeMat = new THREE.MeshStandardMaterial({
      color: skin.cape,
      roughness: 0.75,
      side: THREE.DoubleSide,
    });

    const riderTorso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.42), armorMat);
    riderTorso.position.set(0, riderY + 0.32, -0.05);
    riderTorso.castShadow = true;
    g.add(riderTorso);

    // Shoulder pauldrons
    for (const sx of [-0.34, 0.34]) {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), accentMat);
      pauldron.position.set(sx, riderY + 0.52, -0.05);
      g.add(pauldron);
    }

    // Flowing Cape
    const capePivot = new THREE.Group();
    capePivot.position.set(0, riderY + 0.58, -0.26);
    const capeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.85, 0.06), capeMat);
    capeMesh.position.set(0, -0.42, -0.05);
    capePivot.add(capeMesh);
    g.add(capePivot);
    vis.cape = capePivot;

    // Head
    const riderHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#F5CBA7', roughness: 0.72 })
    );
    riderHead.position.set(0, riderY + 0.82, -0.02);
    riderHead.castShadow = true;
    g.add(riderHead);

    // 3. 7 Distinct 3D Headgears
    const hgY = riderY + 0.98;
    const hgGroup = new THREE.Group();
    hgGroup.position.set(0, hgY, -0.02);
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#FACC15',
      emissive: '#B45309',
      emissiveIntensity: 0.35,
      metalness: 0.82,
      roughness: 0.2,
    });

    if (headgearId === 'royal-crown') {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.24, 0.16, 10), goldMat);
      hgGroup.add(band);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const p = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 4), goldMat);
        p.position.set(Math.cos(a) * 0.21, 0.16, Math.sin(a) * 0.21);
        hgGroup.add(p);
      }
    } else if (headgearId === 'viking-horns') {
      const helm = new THREE.Mesh(
        new THREE.SphereGeometry(0.27, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6),
        new THREE.MeshStandardMaterial({ color: '#64748B', metalness: 0.7, roughness: 0.35 })
      );
      helm.position.y = -0.08;
      hgGroup.add(helm);
      const hornMat = new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.4 });
      for (const sx of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.45, 6), hornMat);
        horn.position.set(sx * 0.3, 0.12, 0);
        horn.rotation.z = -sx * 0.95;
        hgGroup.add(horn);
      }
    } else if (headgearId === 'spartan-crest') {
      const helm = new THREE.Mesh(
        new THREE.SphereGeometry(0.27, 10, 8),
        new THREE.MeshStandardMaterial({ color: '#D97706', metalness: 0.75, roughness: 0.3 })
      );
      helm.position.y = -0.1;
      hgGroup.add(helm);
      const crest = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.3, 0.62),
        new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.6 })
      );
      crest.position.set(0, 0.18, -0.04);
      hgGroup.add(crest);
    } else if (headgearId === 'phantom-hood') {
      const cowl = new THREE.Mesh(
        new THREE.ConeGeometry(0.36, 0.58, 7),
        new THREE.MeshStandardMaterial({ color: '#064E3B', roughness: 0.8 })
      );
      cowl.position.set(0, 0.08, -0.06);
      cowl.rotation.x = -0.25;
      hgGroup.add(cowl);
    } else if (headgearId === 'cyber-visor') {
      const helm = new THREE.Mesh(
        new THREE.SphereGeometry(0.27, 10, 8),
        new THREE.MeshStandardMaterial({ color: '#1E3A8A', metalness: 0.7, roughness: 0.25 })
      );
      helm.position.y = -0.1;
      hgGroup.add(helm);
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.14, 0.28),
        new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#38BDF8', emissiveIntensity: 1.6 })
      );
      visor.position.set(0, -0.08, 0.16);
      hgGroup.add(visor);
    } else if (headgearId === 'dragon-horns') {
      const crown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.27, 0.25, 0.18, 8),
        new THREE.MeshStandardMaterial({ color: '#450A0A', metalness: 0.6, roughness: 0.35 })
      );
      hgGroup.add(crown);
      const dHornMat = new THREE.MeshStandardMaterial({
        color: '#F97316',
        emissive: '#EA580C',
        emissiveIntensity: 0.8,
      });
      for (const sx of [-1, 1]) {
        const h1 = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.58, 6), dHornMat);
        h1.position.set(sx * 0.28, 0.22, -0.08);
        h1.rotation.z = -sx * 0.65;
        h1.rotation.x = -0.45;
        hgGroup.add(h1);
      }
    } else {
      // halo-diadem
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.36, 0.06, 8, 20),
        new THREE.MeshStandardMaterial({
          color: '#FEF08A',
          emissive: '#FACC15',
          emissiveIntensity: 1.5,
        })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 0.24;
      hgGroup.add(halo);
      vis.halo = halo;
    }
    g.add(hgGroup);

    // 4. 6 Distinct 3D Weapons
    const armPivot = new THREE.Group();
    armPivot.position.set(0.38, riderY + 0.45, 0.06);
    if (weaponId === 'royal-bow') {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.055, 6, 14, Math.PI), goldMat);
      bow.rotation.y = Math.PI / 2;
      bow.position.z = 0.32;
      armPivot.add(bow);
    } else if (weaponId === 'thunder-crossbow') {
      const stock = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.14, 0.85),
        new THREE.MeshStandardMaterial({ color: '#0369A1', metalness: 0.7 })
      );
      stock.position.z = 0.35;
      armPivot.add(stock);
      const limbs = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.08, 0.12),
        new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#38BDF8', emissiveIntensity: 1.0 })
      );
      limbs.position.z = 0.62;
      armPivot.add(limbs);
    } else if (weaponId === 'frost-halberd') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 1.65, 6), accentMat);
      shaft.position.set(0, 0.35, 0.25);
      shaft.rotation.x = 0.45;
      armPivot.add(shaft);
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.52, 0.36),
        new THREE.MeshStandardMaterial({ color: '#7DD3FC', emissive: '#0284C7', emissiveIntensity: 0.9 })
      );
      blade.position.set(0, 0.95, 0.56);
      armPivot.add(blade);
    } else if (weaponId === 'flame-greatsword') {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 1.35, 0.24),
        new THREE.MeshStandardMaterial({ color: '#F97316', emissive: '#EA580C', emissiveIntensity: 1.1 })
      );
      blade.position.set(0, 0.55, 0.32);
      blade.rotation.x = 0.5;
      armPivot.add(blade);
    } else if (weaponId === 'obsidian-katana') {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 1.38, 0.14),
        new THREE.MeshStandardMaterial({ color: '#C084FC', emissive: '#7E22CE', emissiveIntensity: 0.95 })
      );
      blade.position.set(0, 0.56, 0.32);
      blade.rotation.x = 0.45;
      armPivot.add(blade);
    } else {
      // golden-scepter
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.45, 6), goldMat);
      staff.position.set(0, 0.38, 0.26);
      staff.rotation.x = 0.38;
      armPivot.add(staff);
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshStandardMaterial({ color: '#FEF08A', emissive: '#FACC15', emissiveIntensity: 1.4 })
      );
      orb.position.set(0, 1.0, 0.54);
      armPivot.add(orb);
    }
    g.add(armPivot);
    vis.weaponArm = armPivot;
  }

  // ==========================================================================
  // 9. 6 Distinct 3D Heroes, 3D Blue Soldiers & 14 3D Rebel/Boss Meshes
  // ==========================================================================

  private syncHeroes(heroes: HeroUnit[], t: number): void {
    const aliveIds = new Set<number>();
    for (const h of heroes) {
      aliveIds.add(h.id);
      let vis = this.heroVisuals.get(h.id);
      if (!vis || vis.kindKey !== h.heroId) {
        if (vis) {
          this.dynamicGroup.remove(vis.root);
          disposeObject3D(vis.root, this.sharedGeoms, this.sharedMats);
        }
        vis = this.createHeroVisual(h.heroId);
        this.heroVisuals.set(h.id, vis);
        this.dynamicGroup.add(vis.root);
      }
      vis.root.visible = h.alive;
      if (!h.alive) continue;

      vis.root.position.set(h.x, h.y, h.z);
      vis.body.rotation.y = h.rotY;
      vis.body.position.y = Math.abs(Math.sin(h.walkPhase * 2.0)) * 0.12;
      if (vis.arm) {
        vis.arm.rotation.x = -0.2 - Math.sin(h.atkAnim * Math.PI) * 1.15;
      }
      if (vis.auraRing) {
        const pulse = h.abilityAnim > 0 ? 1.45 : 1 + Math.sin(t * 4 + h.id) * 0.08;
        vis.auraRing.scale.set(pulse, pulse, 1);
      }
      this.updateUnitHpAndFlash(vis, h.hp, h.maxHp, h.hitFlash, 0, 0, 0, t);
    }
    this.pruneMap(this.heroVisuals, aliveIds);
  }

  private createHeroVisual(heroId: HeroId): UnitVisual {
    const style = HERO_STYLES[heroId] || HERO_STYLES.howard;
    const root = new THREE.Group();
    const body = new THREE.Group();
    body.scale.setScalar(1.18);
    root.add(body);

    const armorMat = new THREE.MeshStandardMaterial({
      color: style.armor,
      emissive: style.armor,
      emissiveIntensity: 0.14,
      roughness: 0.42,
      metalness: 0.35,
    });
    const cloakMat = new THREE.MeshStandardMaterial({ color: style.cloak, roughness: 0.78 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: style.accent,
      emissive: style.accent,
      emissiveIntensity: 0.38,
      metalness: 0.65,
      roughness: 0.24,
    });
    const skinMat = new THREE.MeshStandardMaterial({ color: style.skin, roughness: 0.72 });

    // Champion golden ring beneath Hero
    const auraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 0.96, 22),
      new THREE.MeshBasicMaterial({ color: style.accent, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    );
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.y = 0.09;
    root.add(auraRing);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.88, 8), armorMat);
    torso.position.y = 0.68;
    torso.castShadow = true;
    body.add(torso);

    const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.78, 0.1), cloakMat);
    cloak.position.set(0, 0.62, -0.32);
    cloak.rotation.x = 0.22;
    body.add(cloak);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), skinMat);
    head.position.y = 1.32;
    head.castShadow = true;
    body.add(head);

    const helm = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.38, 7), accentMat);
    helm.position.y = 1.56;
    body.add(helm);

    const arm = new THREE.Group();
    arm.position.set(0.42, 0.9, 0.08);
    if (style.weapon === 'bow') {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.055, 6, 12, Math.PI), accentMat);
      bow.rotation.y = Math.PI / 2;
      bow.position.z = 0.25;
      arm.add(bow);
    } else if (style.weapon === 'shield_sword') {
      const sword = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.18), accentMat);
      sword.position.set(0, 0.35, 0.25);
      sword.rotation.x = 0.5;
      arm.add(sword);
      const shield = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.68, 0.52), armorMat);
      shield.position.set(-0.82, -0.05, 0.28);
      arm.add(shield);
    } else if (style.weapon === 'staff') {
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.5, 6), cloakMat);
      staff.position.set(0, 0.35, 0.2);
      arm.add(staff);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), accentMat);
      orb.position.set(0, 1.15, 0.2);
      arm.add(orb);
    } else if (style.weapon === 'lance') {
      const lance = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.65, 6), accentMat);
      lance.rotation.x = Math.PI / 2 - 0.2;
      lance.position.set(0, 0.1, 0.62);
      arm.add(lance);
    } else if (style.weapon === 'twin_blades') {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.82, 0.15), accentMat);
      b1.position.set(0, 0.25, 0.28);
      b1.rotation.x = 0.6;
      arm.add(b1);
      const b2 = b1.clone();
      b2.position.x = -0.84;
      arm.add(b2);
    } else {
      // cannon_hammer
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 6), cloakMat);
      handle.position.set(0, 0.32, 0.22);
      handle.rotation.x = 0.4;
      arm.add(handle);
      const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.36, 0.56), accentMat);
      hammerHead.position.set(0, 0.82, 0.44);
      arm.add(hammerHead);
    }
    body.add(arm);

    const { hpGroup, hpBg, hpFill } = this.attachHealthBar(root, 2.3, '#22C55E');
    const bodyMaterials = [armorMat, accentMat];

    return {
      root,
      body,
      legs: [],
      wings: [],
      arm,
      shadowDisc: null,
      auraRing,
      hpGroup,
      hpBg,
      hpFill,
      burnMesh: null,
      stunMesh: null,
      bodyMaterials,
      baseColors: bodyMaterials.map((m) => m.color.clone()),
      baseEmissives: bodyMaterials.map((m) => m.emissive.clone()),
      baseEmissiveIntensities: bodyMaterials.map((m) => m.emissiveIntensity),
      kindKey: heroId,
    };
  }

  private syncAllies(allies: AllyUnit[], t: number): void {
    const aliveIds = new Set<number>();
    for (const a of allies) {
      aliveIds.add(a.id);
      let vis = this.allyVisuals.get(a.id);
      const k = `${a.kind}|${a.level}`;
      if (!vis || vis.kindKey !== k) {
        if (vis) {
          this.dynamicGroup.remove(vis.root);
          disposeObject3D(vis.root, this.sharedGeoms, this.sharedMats);
        }
        vis = this.createAllyVisual(a.kind, a.level);
        this.allyVisuals.set(a.id, vis);
        this.dynamicGroup.add(vis.root);
      }
      vis.root.position.set(a.x, a.y, a.z);
      vis.body.rotation.y = a.rotY;
      vis.body.position.y = Math.abs(Math.sin(a.walkPhase * 2.2)) * 0.1;
      if (vis.arm) {
        vis.arm.rotation.x = -0.15 - Math.sin(a.atkAnim * Math.PI) * 1.05;
      }
      this.updateUnitHpAndFlash(vis, a.hp, a.maxHp, a.hitFlash, 0, 0, 0, t);
    }
    this.pruneMap(this.allyVisuals, aliveIds);
  }

  private createAllyVisual(kind: 'infantry' | 'cavalry', level: number): UnitVisual {
    const root = new THREE.Group();
    const body = new THREE.Group();
    body.scale.setScalar(1.15);
    root.add(body);

    const tunicMat = new THREE.MeshStandardMaterial({
      color: '#2563EB',
      emissive: '#1D4ED8',
      emissiveIntensity: 0.22,
      roughness: 0.48,
    });
    const steelMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', metalness: 0.72, roughness: 0.28 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#FACC15',
      emissive: '#B45309',
      emissiveIntensity: 0.25,
      metalness: 0.78,
      roughness: 0.24,
    });

    // Subtle Royal Blue ally footing ring for instant team readability
    const allyRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.58, 16),
      new THREE.MeshBasicMaterial({
        color: '#38BDF8',
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    allyRing.rotation.x = -Math.PI / 2;
    allyRing.position.y = 0.08;
    root.add(allyRing);

    let riderY = 0;
    if (kind === 'cavalry') {
      const horseMat = new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.65 });
      const horse = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.44, 1.08), horseMat);
      horse.position.set(0, 0.56, 0);
      horse.castShadow = true;
      body.add(horse);
      const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.45), horseMat);
      hHead.position.set(0, 0.92, 0.58);
      body.add(hHead);
      riderY = 0.48;
    }

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.64, 7), tunicMat);
    torso.position.y = riderY + 0.48;
    torso.castShadow = true;
    body.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 6), level >= 3 ? goldMat : steelMat);
    head.position.y = riderY + 0.94;
    body.add(head);

    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.36), level >= 3 ? goldMat : tunicMat);
    shield.position.set(-0.3, riderY + 0.52, 0.22);
    body.add(shield);

    const arm = new THREE.Group();
    arm.position.set(0.3, riderY + 0.62, 0.06);
    const weapon = new THREE.Mesh(
      kind === 'cavalry' ? new THREE.ConeGeometry(0.08, 1.25, 5) : new THREE.BoxGeometry(0.08, 0.68, 0.14),
      steelMat
    );
    if (kind === 'cavalry') {
      weapon.rotation.x = Math.PI / 2 - 0.15;
      weapon.position.z = 0.52;
    } else {
      weapon.position.set(0, 0.26, 0.22);
      weapon.rotation.x = 0.45;
    }
    arm.add(weapon);
    body.add(arm);

    const { hpGroup, hpBg, hpFill } = this.attachHealthBar(root, (riderY + 1.45) * 1.15, '#38BDF8');
    const bodyMaterials = [tunicMat, steelMat];

    return {
      root,
      body,
      legs: [],
      wings: [],
      arm,
      shadowDisc: null,
      auraRing: null,
      hpGroup,
      hpBg,
      hpFill,
      burnMesh: null,
      stunMesh: null,
      bodyMaterials,
      baseColors: bodyMaterials.map((m) => m.color.clone()),
      baseEmissives: bodyMaterials.map((m) => m.emissive.clone()),
      baseEmissiveIntensities: bodyMaterials.map((m) => m.emissiveIntensity),
      kindKey: `${kind}|${level}`,
    };
  }

  private syncRebels(rebels: RebelUnit[], t: number): void {
    const aliveIds = new Set<number>();
    for (const r of rebels) {
      aliveIds.add(r.id);
      let vis = this.rebelVisuals.get(r.id);
      if (!vis || vis.kindKey !== r.kind) {
        if (vis) {
          this.dynamicGroup.remove(vis.root);
          disposeObject3D(vis.root, this.sharedGeoms, this.sharedMats);
        }
        vis = this.createRebelVisual(r.kind);
        this.rebelVisuals.set(r.id, vis);
        this.dynamicGroup.add(vis.root);
      }

      const hoverY = r.flying ? Math.max(2.4, r.y) + Math.sin(t * 4.5 + r.id) * 0.24 : r.y;
      vis.root.position.set(r.x, 0, r.z);
      vis.body.position.y = hoverY + (r.flying ? 0 : Math.abs(Math.sin(r.walkPhase * 2.2)) * 0.1);
      vis.body.rotation.y = r.rotY;

      // Ground shadow disc + crimson threat ring directly beneath flying Bat Riders & Wyverns
      if (vis.shadowDisc) {
        vis.shadowDisc.visible = r.flying;
        vis.shadowDisc.position.y = 0.08;
      }

      // Wing flapping for Bat Riders & Wyverns
      for (let i = 0; i < vis.wings.length; i++) {
        const side = i === 0 ? -1 : 1;
        vis.wings[i].rotation.z = side * (0.2 + Math.sin(r.wingPhase * 2.0 + t * 9.5) * 0.65);
      }
      // Wolf / cavalry legs or siege wheels
      for (let i = 0; i < vis.legs.length; i++) {
        const sign = i % 2 === 0 ? 1 : -1;
        vis.legs[i].rotation.x = Math.sin(r.walkPhase * 2.5) * 0.55 * sign;
      }
      // Attack swing / catapult throw
      if (vis.arm) {
        vis.arm.rotation.x = -0.2 - Math.sin(r.atkAnim * Math.PI) * 1.15;
      }
      // Boss pulsing dark aura ring
      if (vis.auraRing) {
        vis.auraRing.rotation.z = t * 1.6;
        const s = 1 + Math.sin(t * 4.2) * 0.12;
        vis.auraRing.scale.set(s, s, 1);
      }

      this.updateUnitHpAndFlash(
        vis,
        r.hp,
        r.maxHp,
        r.hitFlash,
        r.slowTimer,
        r.burnTimer,
        r.stunTimer,
        t,
        hoverY
      );
    }
    this.pruneMap(this.rebelVisuals, aliveIds);
  }

  private createRebelVisual(kind: RebelKind): UnitVisual {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const legs: THREE.Object3D[] = [];
    const wings: THREE.Object3D[] = [];
    let arm: THREE.Object3D | null = null;
    let shadowDisc: THREE.Object3D | null = null;
    let auraRing: THREE.Mesh | null = null;

    const isBoss =
      kind === 'boss_captain' ||
      kind === 'boss_alchemist' ||
      kind === 'boss_annihilator' ||
      kind === 'boss_cesares';
    const isFlying = kind === 'airborne' || kind === 'wyvern';
    const isSiege = kind === 'ram' || kind === 'catapult';
    if (!isBoss && !isSiege) {
      body.scale.setScalar(1.16);
    }

    const crimsonMat = new THREE.MeshStandardMaterial({
      color: '#DC2626',
      emissive: '#7F1D1D',
      emissiveIntensity: 0.24,
      roughness: 0.55,
    });
    const darkIronMat = new THREE.MeshStandardMaterial({ color: '#27272A', metalness: 0.65, roughness: 0.4 });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#6B4226', roughness: 0.88 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#FACC15', metalness: 0.78, roughness: 0.25 });
    const bodyMaterials: THREE.MeshStandardMaterial[] = [crimsonMat, darkIronMat];

    let barHeight = 1.85;

    if (kind === 'wolf') {
      const furMat = new THREE.MeshStandardMaterial({ color: '#3F3F46', roughness: 0.85 });
      bodyMaterials.push(furMat);
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 1.05), furMat);
      torso.position.y = 0.45;
      torso.castShadow = true;
      body.add(torso);
      const snout = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.46, 5), furMat);
      snout.rotation.x = Math.PI / 2;
      snout.position.set(0, 0.56, 0.65);
      body.add(snout);
      const eyeMat = new THREE.MeshBasicMaterial({ color: '#EF4444' });
      for (const sx of [-0.12, 0.12]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 5, 5), eyeMat);
        eye.position.set(sx, 0.62, 0.64);
        body.add(eye);
      }
      for (const [lx, lz] of [[-0.18, 0.34], [0.18, 0.34], [-0.18, -0.34], [0.18, -0.34]]) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.14), furMat);
        l.position.set(lx, 0.22, lz);
        body.add(l);
        legs.push(l);
      }
      barHeight = 1.3;
    } else if (kind === 'airborne' || kind === 'wyvern') {
      const isWyv = kind === 'wyvern';
      const sc = isWyv ? 1.45 : 1.05;
      const batMat = new THREE.MeshStandardMaterial({
        color: isWyv ? '#991B1B' : '#4338CA',
        emissive: isWyv ? '#7F1D1D' : '#312E81',
        emissiveIntensity: 0.42,
        roughness: 0.52,
      });
      bodyMaterials.push(batMat);

      const torso = new THREE.Mesh(new THREE.SphereGeometry(0.38 * sc, 10, 8), batMat);
      torso.scale.set(0.9, 0.8, 1.55);
      torso.castShadow = true;
      body.add(torso);

      const snout = new THREE.Mesh(new THREE.ConeGeometry(0.2 * sc, 0.55 * sc, 6), crimsonMat);
      snout.rotation.x = Math.PI / 2;
      snout.position.z = 0.68 * sc;
      body.add(snout);

      // Wide flapping leathery wings
      const wingMat = new THREE.MeshStandardMaterial({
        color: isWyv ? '#EF4444' : '#7C3AED',
        emissive: isWyv ? '#7F1D1D' : '#4C1D95',
        emissiveIntensity: 0.25,
        roughness: 0.6,
        side: THREE.DoubleSide,
      });
      bodyMaterials.push(wingMat);
      for (const side of [-1, 1]) {
        const wPivot = new THREE.Group();
        wPivot.position.set(side * 0.3 * sc, 0.08, 0);
        const wPlate = new THREE.Mesh(new THREE.BoxGeometry(1.2 * sc, 0.06, 0.65 * sc), wingMat);
        wPlate.position.set(side * 0.58 * sc, 0, -0.08);
        wPivot.add(wPlate);
        body.add(wPivot);
        wings.push(wPivot);
      }

      if (!isWyv) {
        // Bat rider perched on back
        const rider = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.45, 6), crimsonMat);
        rider.position.y = 0.44;
        body.add(rider);
      }

      // Ground drop-shadow disc + crimson airborne threat ring so players instantly read altitude!
      const shadowGroup = new THREE.Group();
      const darkDisc = new THREE.Mesh(this.sharedShadowGeo, this.sharedShadowMat);
      const threatRing = new THREE.Mesh(this.sharedShadowRingGeo, this.sharedShadowRingMat);
      threatRing.position.y = 0.01;
      shadowGroup.add(darkDisc);
      shadowGroup.add(threatRing);
      shadowGroup.scale.setScalar(isWyv ? 1.4 : 0.95);
      shadowDisc = shadowGroup;
      root.add(shadowDisc);
      barHeight = 1.45 * sc;
    } else if (kind === 'ram' || kind === 'catapult') {
      // Heavy Rolling Siege Engine
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.85, 1.85), woodMat);
      frame.position.y = 0.68;
      frame.castShadow = true;
      body.add(frame);

      if (kind === 'ram') {
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.18, 0.78, 4), darkIronMat);
        roof.position.y = 1.48;
        roof.rotation.y = Math.PI / 4;
        body.add(roof);
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 2.35, 8), darkIronMat);
        log.rotation.x = Math.PI / 2;
        log.position.set(0, 0.62, 0.28);
        body.add(log);
        arm = log;
      } else {
        const throwPivot = new THREE.Group();
        throwPivot.position.set(0, 1.0, -0.2);
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.45, 0.22), woodMat);
        beam.position.set(0, 0.65, -0.25);
        beam.rotation.x = -0.55;
        throwPivot.add(beam);
        const boulder = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.32, 0),
          new THREE.MeshStandardMaterial({ color: '#EA580C', emissive: '#9A3412', emissiveIntensity: 0.7 })
        );
        boulder.position.set(0, 1.18, -0.65);
        throwPivot.add(boulder);
        body.add(throwPivot);
        arm = throwPivot;
      }

      // 4 Rolling Timber Wheels
      const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.16, 10);
      wheelGeo.rotateZ(Math.PI / 2);
      for (const [wx, wz] of [[-0.72, 0.58], [0.72, 0.58], [-0.72, -0.58], [0.72, -0.58]]) {
        const w = new THREE.Mesh(wheelGeo, darkIronMat);
        w.position.set(wx, 0.34, wz);
        body.add(w);
        legs.push(w);
      }
      barHeight = 2.25;
    } else if (kind === 'cavalry') {
      const horseMat = new THREE.MeshStandardMaterial({ color: '#292524', roughness: 0.75 });
      bodyMaterials.push(horseMat);
      const horse = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 1.18), horseMat);
      horse.position.y = 0.58;
      horse.castShadow = true;
      body.add(horse);
      const rider = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.65, 7), crimsonMat);
      rider.position.y = 1.08;
      body.add(rider);
      const helm = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.36, 6), darkIronMat);
      helm.position.y = 1.56;
      body.add(helm);
      const pike = new THREE.Group();
      pike.position.set(0.32, 1.12, 0.1);
      const shaft = new THREE.Mesh(new THREE.ConeGeometry(0.08, 1.35, 5), darkIronMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = 0.58;
      pike.add(shaft);
      body.add(pike);
      arm = pike;
      barHeight = 2.05;
    } else if (isBoss) {
      // 4 Giant Horned Bosses with Glowing Auras!
      const bossColor =
        kind === 'boss_alchemist'
          ? '#10B981'
          : kind === 'boss_annihilator'
            ? '#F97316'
            : kind === 'boss_cesares'
              ? '#FACC15'
              : '#EF4444';
      const bossBodyMat = new THREE.MeshStandardMaterial({
        color:
          kind === 'boss_alchemist'
            ? '#065F46'
            : kind === 'boss_annihilator'
              ? '#1C1917'
              : kind === 'boss_cesares'
                ? '#7F1D1D'
                : '#991B1B',
        emissive: bossColor,
        emissiveIntensity: 0.25,
        metalness: 0.55,
        roughness: 0.38,
      });
      const glowMat = new THREE.MeshStandardMaterial({
        color: bossColor,
        emissive: bossColor,
        emissiveIntensity: 1.2,
      });
      bodyMaterials.push(bossBodyMat, glowMat);

      // Pulsing boss ground aura ring
      auraRing = new THREE.Mesh(
        new THREE.RingGeometry(1.35, 1.78, 28),
        new THREE.MeshBasicMaterial({ color: bossColor, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
      );
      auraRing.rotation.x = -Math.PI / 2;
      auraRing.position.y = 0.09;
      root.add(auraRing);

      const torso = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.65, 1.1), bossBodyMat);
      torso.position.y = 1.38;
      torso.castShadow = true;
      body.add(torso);

      // Huge spiked pauldrons
      for (const sx of [-0.95, 0.95]) {
        const p = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), kind === 'boss_cesares' ? goldMat : darkIronMat);
        p.position.set(sx, 1.98, 0);
        body.add(p);
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 5), glowMat);
        sp.position.set(sx * 1.1, 2.38, 0);
        sp.rotation.z = -Math.sign(sx) * 0.45;
        body.add(sp);
      }

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.72), darkIronMat);
      head.position.y = 2.55;
      head.castShadow = true;
      body.add(head);

      // Glowing Boss Eyes & Giant Curved Horns
      for (const sx of [-0.18, 0.18]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), glowMat);
        eye.position.set(sx, 2.58, 0.36);
        body.add(eye);
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 6), kind === 'boss_cesares' ? goldMat : glowMat);
        horn.position.set(sx * 2.5, 3.05, 0);
        horn.rotation.z = -Math.sign(sx) * 0.72;
        body.add(horn);
      }

      // Boss Signature Weapon
      const bossArm = new THREE.Group();
      bossArm.position.set(0.95, 1.65, 0.25);
      const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.35, 6), darkIronMat);
      haft.position.set(0, 0.4, 0.35);
      haft.rotation.x = 0.45;
      bossArm.add(haft);
      const weaponHead = new THREE.Mesh(
        kind === 'boss_alchemist'
          ? new THREE.OctahedronGeometry(0.48, 0)
          : new THREE.BoxGeometry(0.28, 0.82, 0.78),
        glowMat
      );
      weaponHead.position.set(0, 1.32, 0.85);
      bossArm.add(weaponHead);
      body.add(bossArm);
      arm = bossArm;
      barHeight = 3.65;
    } else {
      // Ground humanoid rebels: vanguard, shieldbearer, spear, fire_archer
      const isShield = kind === 'shieldbearer';
      const isArcher = kind === 'fire_archer';
      const isSpear = kind === 'spear';
      const scale = isShield ? 1.24 : 1.0;

      const torso = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26 * scale, 0.32 * scale, 0.72 * scale, 7),
        isShield ? darkIronMat : crimsonMat
      );
      torso.position.y = 0.52 * scale;
      torso.castShadow = true;
      body.add(torso);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.21 * scale, 8, 6), darkIronMat);
      head.position.y = 1.02 * scale;
      body.add(head);

      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.24 * scale, 0.3 * scale, 5), crimsonMat);
      horn.position.y = 1.24 * scale;
      body.add(horn);

      if (isShield) {
        const towerShield = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.05, 0.16), darkIronMat);
        towerShield.position.set(0, 0.68, 0.45);
        towerShield.castShadow = true;
        body.add(towerShield);
      }

      const wArm = new THREE.Group();
      wArm.position.set(0.32 * scale, 0.7 * scale, 0.08);
      if (isArcher) {
        const bow = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 6, 10, Math.PI), woodMat);
        bow.rotation.y = Math.PI / 2;
        bow.position.z = 0.22;
        wArm.add(bow);
        const ember = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 6, 6),
          new THREE.MeshBasicMaterial({ color: '#FB923C' })
        );
        ember.position.z = 0.42;
        wArm.add(ember);
      } else if (isSpear) {
        const spear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 1.35, 5), darkIronMat);
        spear.rotation.x = Math.PI / 2 - 0.18;
        spear.position.z = 0.48;
        wArm.add(spear);
      } else {
        const axe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.24), darkIronMat);
        axe.position.set(0, 0.25, 0.22);
        axe.rotation.x = 0.5;
        wArm.add(axe);
      }
      body.add(wArm);
      arm = wArm;
      barHeight = 1.62 * scale;
    }

    // Status VFX: Burn flame & Stun ring
    const burnMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.35, 0.75, 6),
      new THREE.MeshBasicMaterial({ color: '#FB923C', transparent: true, opacity: 0.78 })
    );
    burnMesh.position.y = barHeight * 0.55;
    burnMesh.visible = false;
    body.add(burnMesh);

    const stunMesh = new THREE.Group();
    stunMesh.position.y = barHeight - 0.15;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.12, 0),
        new THREE.MeshBasicMaterial({ color: '#FACC15' })
      );
      star.position.set(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
      stunMesh.add(star);
    }
    stunMesh.visible = false;
    body.add(stunMesh);

    const { hpGroup, hpBg, hpFill } = isBoss
      ? { hpGroup: null, hpBg: null, hpFill: null }
      : this.attachHealthBar(root, barHeight * (isSiege ? 1.0 : 1.15), '#EF4444');

    return {
      root,
      body,
      legs,
      wings,
      arm,
      shadowDisc,
      auraRing,
      hpGroup,
      hpBg,
      hpFill,
      burnMesh,
      stunMesh,
      bodyMaterials,
      baseColors: bodyMaterials.map((m) => m.color.clone()),
      baseEmissives: bodyMaterials.map((m) => m.emissive.clone()),
      baseEmissiveIntensities: bodyMaterials.map((m) => m.emissiveIntensity),
      kindKey: kind,
    };
  }

  private attachHealthBar(
    root: THREE.Group,
    y: number,
    colorHex: string
  ): { hpGroup: THREE.Group; hpBg: THREE.Mesh; hpFill: THREE.Mesh } {
    const hpGroup = new THREE.Group();
    hpGroup.position.set(0, y, 0);
    hpGroup.userData.baseY = y;
    hpGroup.visible = false;

    const hpBg = new THREE.Mesh(this.sharedHpBgGeo, this.sharedHpBgMat);
    hpBg.renderOrder = 20;
    hpGroup.add(hpBg);

    const hpFill = new THREE.Mesh(
      this.sharedHpFillGeo,
      new THREE.MeshBasicMaterial({ color: colorHex, depthTest: false })
    );
    hpFill.position.set(0, 0, 0.01);
    hpFill.renderOrder = 21;
    hpGroup.add(hpFill);

    root.add(hpGroup);
    return { hpGroup, hpBg, hpFill };
  }

  private updateUnitHpAndFlash(
    vis: UnitVisual,
    hp: number,
    maxHp: number,
    hitFlash: number,
    slowTimer: number,
    burnTimer: number,
    stunTimer: number,
    t: number,
    yOffset = 0
  ): void {
    // Hit flash & frost tint (preserving each unit's original emissive accents/eyes/weapons!)
    for (let i = 0; i < vis.bodyMaterials.length; i++) {
      const m = vis.bodyMaterials[i];
      const base = vis.baseColors[i];
      if (hitFlash > 0.05) {
        m.color.copy(base).lerp(this.tmpColorA.set('#FFFFFF'), Math.min(1, hitFlash));
        m.emissive.set('#FFFFFF');
        m.emissiveIntensity = Math.max(vis.baseEmissiveIntensities[i], hitFlash * 0.78);
      } else if (slowTimer > 0) {
        m.color.copy(base).lerp(this.tmpColorA.set('#7DD3FC'), 0.62);
        m.emissive.set('#0284C7');
        m.emissiveIntensity = Math.max(vis.baseEmissiveIntensities[i], 0.45);
      } else {
        m.color.copy(base);
        m.emissive.copy(vis.baseEmissives[i]);
        m.emissiveIntensity = vis.baseEmissiveIntensities[i];
      }
    }

    if (vis.burnMesh) {
      vis.burnMesh.visible = burnTimer > 0;
      if (vis.burnMesh.visible) {
        vis.burnMesh.scale.y = 0.8 + Math.sin(t * 18) * 0.25;
      }
    }
    if (vis.stunMesh) {
      vis.stunMesh.visible = stunTimer > 0;
      if (vis.stunMesh.visible) {
        vis.stunMesh.rotation.y = t * 6.5;
      }
    }

    // Left-aligned billboard health bar only when damaged
    if (vis.hpGroup && vis.hpFill) {
      const pct = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
      const show = pct > 0 && pct < 0.995;
      vis.hpGroup.visible = show;
      if (show) {
        const baseBarY = (vis.hpGroup.userData.baseY as number | undefined) ?? vis.hpGroup.position.y;
        vis.hpGroup.position.y = baseBarY + yOffset;
        vis.hpGroup.quaternion.copy(this.camera.quaternion);
        const clamped = Math.max(0.02, pct);
        vis.hpFill.scale.x = clamped;
        vis.hpFill.position.x = -(1 - clamped) * 0.62;
      }
    }
  }

  // ==========================================================================
  // 10. 3D Effects: Projectiles, Coins, Coin-Pour Arcs, Meteors, Shockwaves
  // ==========================================================================

  private syncProjectiles(projectiles: Projectile3D[], t: number): void {
    const activeIds = new Set<number>();
    for (const p of projectiles) {
      activeIds.add(p.id);
      let vis = this.projectileVisuals.get(p.id);
      if (!vis || vis.kind !== p.kind) {
        if (vis) {
          this.fxGroup.remove(vis.root);
          disposeObject3D(vis.root, this.sharedGeoms, this.sharedMats);
        }
        vis = this.createProjectileVisual(p);
        this.projectileVisuals.set(p.id, vis);
        this.fxGroup.add(vis.root);
      }

      if (p.kind === 'lightning' && vis.lightningBeams && vis.lightningNodes) {
        this.updateLightningBeams(vis.lightningBeams, vis.lightningNodes, p, t);
      } else if (Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)) {
        vis.root.position.set(p.x, p.y, p.z);
        if (
          Number.isFinite(p.vx) &&
          Number.isFinite(p.vy) &&
          Number.isFinite(p.vz) &&
          p.vx * p.vx + p.vy * p.vy + p.vz * p.vz > 0.001
        ) {
          this.tmpVec3.set(p.x + p.vx, p.y + p.vy, p.z + p.vz);
          vis.root.lookAt(this.tmpVec3);
        }
      }
    }

    for (const [id, vis] of this.projectileVisuals.entries()) {
      if (!activeIds.has(id)) {
        this.fxGroup.remove(vis.root);
        disposeObject3D(vis.root, this.sharedGeoms, this.sharedMats);
        this.projectileVisuals.delete(id);
      }
    }
  }

  private createProjectileVisual(p: Projectile3D): ProjectileVisual {
    const root = new THREE.Group();
    const col = p.color || '#FACC15';

    if (p.kind === 'lightning') {
      // Thick blazing 3D electric beam cylinders + plasma spark impact nodes (visible on ALL GPUs!)
      const maxSegs = 20;
      const maxNodes = 6;
      const lightningBeams: LightningBeamSegment[] = [];
      const lightningNodes: THREE.Mesh[] = [];

      for (let i = 0; i < maxSegs; i++) {
        const core = new THREE.Mesh(this.sharedBeamGeo, this.sharedLightningCoreMat);
        const glow = new THREE.Mesh(this.sharedBeamGlowGeo, this.sharedLightningGlowMat);
        core.visible = false;
        glow.visible = false;
        root.add(core);
        root.add(glow);
        lightningBeams.push({ core, glow });
      }
      for (let i = 0; i < maxNodes; i++) {
        const node = new THREE.Mesh(this.sharedSparkNodeGeo, this.sharedLightningCoreMat);
        node.visible = false;
        root.add(node);
        lightningNodes.push(node);
      }
      return { root, kind: p.kind, lightningBeams, lightningNodes };
    }

    if (
      p.kind === 'cannonball' ||
      p.kind === 'blazing_shell' ||
      p.kind === 'cryo_shell' ||
      p.kind === 'boulder' ||
      p.kind === 'heal_orb' ||
      p.kind === 'alchemist_flask'
    ) {
      const r = Math.max(0.22, p.radius || 0.3);
      const isGlowing = p.kind !== 'cannonball' && p.kind !== 'boulder';
      const mesh = new THREE.Mesh(
        p.kind === 'boulder' ? new THREE.DodecahedronGeometry(r * 1.15, 0) : new THREE.SphereGeometry(r, 10, 8),
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: isGlowing ? col : '#1E293B',
          emissiveIntensity: isGlowing ? 1.25 : 0.12,
          roughness: 0.32,
          metalness: p.kind === 'cannonball' ? 0.72 : 0.15,
        })
      );
      mesh.castShadow = true;
      root.add(mesh);
    } else if (p.kind === 'frost_shard') {
      const shard = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.86, 5),
        new THREE.MeshStandardMaterial({
          color: '#E0F2FE',
          emissive: '#38BDF8',
          emissiveIntensity: 1.35,
        })
      );
      shard.rotation.x = Math.PI / 2;
      root.add(shard);
    } else {
      // Arrows, muskets, javelins, governor shots
      const isBright =
        p.kind === 'musket' ||
        p.kind === 'fire_arrow' ||
        p.kind === 'governor_shot' ||
        p.kind === 'rebel_fire_arrow';
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(
          0.052,
          0.052,
          p.kind === 'javelin' || p.kind === 'rebel_spear' ? 1.2 : 0.9,
          5
        ),
        new THREE.MeshBasicMaterial({ color: isBright ? col : '#FEF08A' })
      );
      shaft.rotation.x = Math.PI / 2;
      root.add(shaft);
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.26, 5),
        new THREE.MeshBasicMaterial({ color: col })
      );
      tip.rotation.x = Math.PI / 2;
      tip.position.z = 0.48;
      root.add(tip);
    }

    return { root, kind: p.kind };
  }

  private updateLightningBeams(
    beams: LightningBeamSegment[],
    nodes: THREE.Mesh[],
    p: Projectile3D,
    t: number
  ): void {
    const rawPts =
      p.chainPoints && p.chainPoints.length >= 2
        ? p.chainPoints
        : [
            { x: p.startX, y: p.startY, z: p.startZ },
            { x: p.targetX, y: p.targetY, z: p.targetZ },
          ];

    let beamIdx = 0;
    const stepsPerHop = 3;
    const pulse = 0.85 + Math.sin(t * 58 + p.id) * 0.28;

    for (let i = 0; i < rawPts.length - 1; i++) {
      const a = rawPts[i];
      const b = rawPts[i + 1];
      if (
        !Number.isFinite(a.x) ||
        !Number.isFinite(a.y) ||
        !Number.isFinite(a.z) ||
        !Number.isFinite(b.x) ||
        !Number.isFinite(b.y) ||
        !Number.isFinite(b.z)
      ) {
        continue;
      }

      for (let s = 0; s < stepsPerHop; s++) {
        if (beamIdx >= beams.length) break;
        const f0 = s / stepsPerHop;
        const f1 = (s + 1) / stepsPerHop;
        const j0 = s === 0 ? 0 : 0.34;
        const j1 = s + 1 === stepsPerHop ? 0 : 0.34;

        this.tmpVec3.set(
          THREE.MathUtils.lerp(a.x, b.x, f0) + Math.sin(t * 48 + i * 7 + s * 13) * j0,
          THREE.MathUtils.lerp(a.y, b.y, f0) + Math.cos(t * 53 + i * 5 + s * 11) * j0,
          THREE.MathUtils.lerp(a.z, b.z, f0) + Math.sin(t * 41 + i * 9 + s * 17) * j0
        );
        this.tmpVec3B.set(
          THREE.MathUtils.lerp(a.x, b.x, f1) + Math.sin(t * 48 + i * 7 + (s + 1) * 13) * j1,
          THREE.MathUtils.lerp(a.y, b.y, f1) + Math.cos(t * 53 + i * 5 + (s + 1) * 11) * j1,
          THREE.MathUtils.lerp(a.z, b.z, f1) + Math.sin(t * 41 + i * 9 + (s + 1) * 17) * j1
        );

        this.tmpVec3C.subVectors(this.tmpVec3B, this.tmpVec3);
        const segLen = this.tmpVec3C.length();
        if (segLen < 0.01) continue;

        const seg = beams[beamIdx++];
        seg.core.visible = true;
        seg.glow.visible = true;

        // Midpoint & cylinder orientation along segment direction
        seg.core.position.addVectors(this.tmpVec3, this.tmpVec3B).multiplyScalar(0.5);
        seg.glow.position.copy(seg.core.position);

        this.tmpVec3C.divideScalar(segLen);
        this.tmpQuat.setFromUnitVectors(this.tmpUp, this.tmpVec3C);
        seg.core.quaternion.copy(this.tmpQuat);
        seg.glow.quaternion.copy(this.tmpQuat);

        seg.core.scale.set(pulse, segLen, pulse);
        seg.glow.scale.set(pulse * 1.15, segLen, pulse * 1.15);
      }
    }

    for (let i = beamIdx; i < beams.length; i++) {
      beams[i].core.visible = false;
      beams[i].glow.visible = false;
    }

    // Blazing electric spark nodes at each chain jump target
    for (let i = 0; i < nodes.length; i++) {
      if (i < rawPts.length && Number.isFinite(rawPts[i].x)) {
        const pt = rawPts[i];
        const node = nodes[i];
        node.visible = true;
        node.position.set(pt.x, pt.y, pt.z);
        node.rotation.set(t * 14 + i, t * 18 + i, 0);
        node.scale.setScalar((i === 0 ? 0.9 : 1.2) * pulse);
      } else {
        nodes[i].visible = false;
      }
    }
  }

  private syncGroundCoins(coins: GroundCoin3D[], t: number): void {
    const activeIds = new Set<number>();
    for (const c of coins) {
      activeIds.add(c.id);
      let vis = this.groundCoinVisuals.get(c.id);
      const stack = Math.max(1, Math.min(3, c.stackSize || 1));
      if (!vis || vis.stackSize !== stack) {
        if (vis) {
          this.fxGroup.remove(vis.root);
          disposeObject3D(vis.root, this.sharedGeoms, this.sharedMats);
        }
        const root = new THREE.Group();
        for (let i = 0; i < stack; i++) {
          const disc = new THREE.Mesh(this.sharedCoinGeo, this.sharedCoinMat);
          disc.rotation.x = Math.PI / 2;
          disc.position.y = 0.36 + i * 0.15;
          disc.position.x = (i - (stack - 1) * 0.5) * 0.11;
          root.add(disc);
        }
        vis = { root, stackSize: stack };
        this.groundCoinVisuals.set(c.id, vis);
        this.fxGroup.add(root);
      }
      if (Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.z)) {
        vis.root.position.set(c.x, c.y + Math.sin(t * 5 + c.id) * 0.12, c.z);
        vis.root.rotation.y = t * 3.8 + c.id;
      }
    }

    for (const [id, vis] of this.groundCoinVisuals.entries()) {
      if (!activeIds.has(id)) {
        this.fxGroup.remove(vis.root);
        disposeObject3D(vis.root, this.sharedGeoms, this.sharedMats);
        this.groundCoinVisuals.delete(id);
      }
    }
  }

  private syncCoinArcs(arcs: CoinArc3D[], t: number): void {
    const activeIds = new Set<number>();
    for (const arc of arcs) {
      activeIds.add(arc.id);
      let mesh = this.coinArcMeshes.get(arc.id);
      if (!mesh) {
        mesh = new THREE.Mesh(this.sharedCoinGeo, this.sharedCoinMat);
        this.coinArcMeshes.set(arc.id, mesh);
        this.fxGroup.add(mesh);
      }
      const p = Math.max(0, Math.min(1, Number.isFinite(arc.progress) ? arc.progress : 0));
      const x = THREE.MathUtils.lerp(arc.startX, arc.endX, p);
      const z = THREE.MathUtils.lerp(arc.startZ, arc.endZ, p);
      const baseY = THREE.MathUtils.lerp(arc.startY, arc.endY, p);
      const parabola = 4 * p * (1 - p) * (arc.arcHeight || 2.8);
      if (Number.isFinite(x) && Number.isFinite(baseY) && Number.isFinite(z)) {
        mesh.position.set(x, baseY + parabola, z);
        mesh.rotation.x = t * 11 + arc.id;
        mesh.rotation.y = t * 8;
      }
    }
    for (const [id, mesh] of this.coinArcMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.fxGroup.remove(mesh);
        this.coinArcMeshes.delete(id);
      }
    }
  }

  private syncMeteors(meteors: Meteor3D[], t: number): void {
    const activeIds = new Set<number>();
    for (const m of meteors) {
      activeIds.add(m.id);
      let vis = this.meteorVisuals.get(m.id);
      if (!vis || vis.kind !== m.kind) {
        if (vis) {
          this.fxGroup.remove(vis.root);
          disposeObject3D(vis.root, this.sharedGeoms, this.sharedMats);
        }
        const root = new THREE.Group();
        const col = m.kind === 'frost' ? '#38BDF8' : m.kind === 'arcane' ? '#C084FC' : '#F97316';
        const rock = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.8, 0),
          new THREE.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: 1.6,
            roughness: 0.35,
          })
        );
        root.add(rock);

        const tail = new THREE.Mesh(
          new THREE.ConeGeometry(0.72, 3.4, 8),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6 })
        );
        tail.position.y = 1.6;
        root.add(tail);

        const targetRing = new THREE.Mesh(
          new THREE.RingGeometry(Math.max(0.5, m.radius * 0.7), Math.max(0.9, m.radius), 24),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
        );
        targetRing.rotation.x = -Math.PI / 2;
        root.add(targetRing);

        vis = { root, rock, tail, targetRing, kind: m.kind };
        this.meteorVisuals.set(m.id, vis);
        this.fxGroup.add(root);
      }

      if (Number.isFinite(m.x) && Number.isFinite(m.y) && Number.isFinite(m.z)) {
        vis.rock.position.set(m.x, m.y, m.z);
        vis.rock.rotation.set(t * 5, t * 7, 0);
        vis.tail.position.set(m.x, m.y + 1.65, m.z);
        vis.targetRing.position.set(m.targetX, 0.1, m.targetZ);
        const pulse = 0.85 + Math.sin(t * 14) * 0.15;
        vis.targetRing.scale.set(pulse, pulse, 1);
      }
    }

    for (const [id, vis] of this.meteorVisuals.entries()) {
      if (!activeIds.has(id)) {
        this.fxGroup.remove(vis.root);
        disposeObject3D(vis.root, this.sharedGeoms, this.sharedMats);
        this.meteorVisuals.delete(id);
      }
    }
  }

  private syncShockwaves(shockwaves: Shockwave3D[]): void {
    const activeIds = new Set<number>();
    for (const sw of shockwaves) {
      activeIds.add(sw.id);
      let vis = this.shockwaveVisuals.get(sw.id);
      if (!vis) {
        const root = new THREE.Group();
        const mat = new THREE.MeshBasicMaterial({
          color: sw.color || '#FACC15',
          transparent: true,
          opacity: 0.88,
          depthWrite: false,
        });
        const torus = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.12, 8, 28), mat);
        torus.rotation.x = Math.PI / 2;
        root.add(torus);

        const discMat = new THREE.MeshBasicMaterial({
          color: sw.color || '#FACC15',
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const disc = new THREE.Mesh(new THREE.CircleGeometry(1.0, 24), discMat);
        disc.rotation.x = -Math.PI / 2;
        root.add(disc);

        vis = { root, torus, disc, mat, discMat };
        this.shockwaveVisuals.set(sw.id, vis);
        this.fxGroup.add(root);
      }

      const r = Math.max(0.2, Number.isFinite(sw.radius) ? sw.radius : 0.5);
      const alpha = Math.max(0, 1 - (Number.isFinite(sw.progress) ? sw.progress : 0));
      if (Number.isFinite(sw.x) && Number.isFinite(sw.z)) {
        vis.root.position.set(sw.x, Math.max(0.12, Number.isFinite(sw.y) ? sw.y : 0.12), sw.z);
        vis.torus.scale.set(r, r, 1);
        vis.disc.scale.set(r, r, 1);
        vis.mat.color.set(sw.color || '#FACC15');
        vis.mat.opacity = alpha * 0.9;
        vis.discMat.color.set(sw.color || '#FACC15');
        vis.discMat.opacity = alpha * 0.3;
      }
    }

    for (const [id, vis] of this.shockwaveVisuals.entries()) {
      if (!activeIds.has(id)) {
        this.fxGroup.remove(vis.root);
        disposeObject3D(vis.root, this.sharedGeoms, this.sharedMats);
        this.shockwaveVisuals.delete(id);
      }
    }
  }

  // ==========================================================================
  // Cleanup Utilities
  // ==========================================================================

  private pruneMap(map: Map<number, UnitVisual>, aliveIds: Set<number>): void {
    for (const [id, vis] of map.entries()) {
      if (!aliveIds.has(id)) {
        this.dynamicGroup.remove(vis.root);
        disposeObject3D(vis.root, this.sharedGeoms, this.sharedMats);
        map.delete(id);
      }
    }
  }

  private clearWorldGroup(): void {
    disposeObject3D(this.worldGroup, this.sharedGeoms, this.sharedMats);
    this.worldGroup.clear();
    this.waterTextures = [];
    this.animatedScenery = [];
    this.weatherPoints = null;
    this.weatherPositions = null;
  }

  private clearDynamicEntities(): void {
    if (this.strongholdVisual) {
      this.dynamicGroup.remove(this.strongholdVisual.root);
      disposeObject3D(this.strongholdVisual.root, this.sharedGeoms, this.sharedMats);
      this.strongholdVisual = null;
    }
    if (this.governorVisual) {
      this.dynamicGroup.remove(this.governorVisual.root);
      disposeObject3D(this.governorVisual.root, this.sharedGeoms, this.sharedMats);
      this.governorVisual = null;
    }
    for (const vis of this.plotVisuals.values()) {
      this.dynamicGroup.remove(vis.root);
      disposeObject3D(vis.root, this.sharedGeoms, this.sharedMats);
    }
    this.plotVisuals.clear();

    for (const map of [this.heroVisuals, this.allyVisuals, this.rebelVisuals]) {
      for (const vis of map.values()) {
        this.dynamicGroup.remove(vis.root);
        disposeObject3D(vis.root, this.sharedGeoms, this.sharedMats);
      }
      map.clear();
    }

    for (const vis of this.projectileVisuals.values()) {
      this.fxGroup.remove(vis.root);
      disposeObject3D(vis.root, this.sharedGeoms, this.sharedMats);
    }
    this.projectileVisuals.clear();

    for (const vis of this.groundCoinVisuals.values()) {
      this.fxGroup.remove(vis.root);
      disposeObject3D(vis.root, this.sharedGeoms, this.sharedMats);
    }
    this.groundCoinVisuals.clear();

    for (const mesh of this.coinArcMeshes.values()) {
      this.fxGroup.remove(mesh);
    }
    this.coinArcMeshes.clear();

    for (const vis of this.meteorVisuals.values()) {
      this.fxGroup.remove(vis.root);
      disposeObject3D(vis.root, this.sharedGeoms, this.sharedMats);
    }
    this.meteorVisuals.clear();

    for (const vis of this.shockwaveVisuals.values()) {
      this.fxGroup.remove(vis.root);
      disposeObject3D(vis.root, this.sharedGeoms, this.sharedMats);
    }
    this.shockwaveVisuals.clear();
  }
}
