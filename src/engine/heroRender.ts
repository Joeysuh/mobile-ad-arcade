import { roundRectPath } from './draw';
import {
  HeroCustomizationLoadout,
  MountId,
  HeadgearId,
  WeaponId,
} from './heroCustomization';
import { TrailSkinPalette, UnitSkinPalette } from './shop';

export interface CustomGovernorDrawOpts {
  x: number;
  y: number;
  scale?: number;
  facingX: number;
  facingY: number;
  moving: boolean;
  elapsed: number;
  skin: UnitSkinPalette;
  trail?: TrailSkinPalette;
  custom?: HeroCustomizationLoadout;
  rapidActive?: boolean;
  emoteShout?: string | null;
  emoteIcon?: string | null;
  emoteAlpha?: number;
}

/**
 * Shared 2.5D Stylized Mounted Governor / Champion Renderer
 * Renders every customized Mount, Headgear, Weapon, Armor Skin, Trail Aura, and Battle Emote
 * identically in both the Hero Studio preview and live Kingshot gameplay!
 */
export function drawCustomGovernorSprite(
  ctx: CanvasRenderingContext2D,
  opts: CustomGovernorDrawOpts
): void {
  const {
    x,
    y,
    scale = 1,
    facingX,
    facingY,
    moving,
    elapsed,
    skin,
    trail,
    custom,
    rapidActive = false,
    emoteShout,
    emoteIcon,
    emoteAlpha = 0,
  } = opts;

  const mountId: MountId = custom?.mount.id ?? 'white-warhorse';
  const headgearId: HeadgearId = custom?.headgear.id ?? 'royal-crown';
  const weaponId: WeaponId = custom?.weapon.id ?? 'royal-bow';

  const bob = moving ? Math.abs(Math.sin(elapsed * 14)) * 3.5 : Math.sin(elapsed * 3.4) * 1.3;
  const dir = facingX < -0.1 ? -1 : 1;
  const aimAngle = Math.atan2(facingY, facingX);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Orbiting Trail Aura Sparks
  if (trail && trail.colors.length > 0) {
    for (let i = 0; i < 4; i++) {
      const a = elapsed * 2.6 + (i * Math.PI) / 2;
      const ox = Math.cos(a) * 19;
      const oy = Math.sin(a) * 9 + 4;
      ctx.fillStyle = trail.colors[i % trail.colors.length];
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(ox, oy, 2.2 + Math.sin(elapsed * 8 + i) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Selection / Rapid Fire Halo Ring
  ctx.strokeStyle = rapidActive ? '#FACC15' : skin.glow || 'rgba(56, 189, 248, 0.85)';
  ctx.lineWidth = rapidActive ? 3.2 : 2.1;
  ctx.beginPath();
  ctx.ellipse(0, 8, 17, 9, 0, 0, Math.PI * 2);
  ctx.stroke();

  if (rapidActive) {
    ctx.fillStyle = 'rgba(250, 204, 21, 0.2)';
    ctx.fill();
  }

  // Soft ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 9.5, 16, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, -bob);

  // --- MOUNT LAYER ---
  ctx.save();
  ctx.scale(dir, 1);
  drawMount(ctx, mountId, moving, elapsed, skin.body || '#2563EB');

  // --- CAPE LAYER ---
  const capeFlap = Math.sin(elapsed * 12) * 3.2;
  ctx.fillStyle = skin.cape || '#1D4ED8';
  ctx.beginPath();
  ctx.moveTo(-3, -11);
  ctx.lineTo(-15, -4 + capeFlap);
  ctx.lineTo(-12, 3 + capeFlap * 0.5);
  ctx.lineTo(-1, -4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // --- ARMOR TORSO ---
  ctx.fillStyle = skin.body || '#2563EB';
  roundRectPath(ctx, -5.5, -14.5, 11, 11.5, 3.2);
  ctx.fill();
  ctx.strokeStyle = skin.helmetTrim || '#0F172A';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Breastplate trim highlight
  ctx.fillStyle = skin.accent || '#FACC15';
  ctx.fillRect(-3.5, -12, 7, 2.2);

  // --- HEAD ---
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.arc(0, -18.5, 5.2, 0, Math.PI * 2);
  ctx.fill();
  // Eyes
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(1, -19.5, 1.5, 1.8);
  ctx.fillRect(3.4, -19.5, 1.5, 1.8);

  // --- HEADGEAR LAYER ---
  drawHeadgear(ctx, headgearId, elapsed, skin);

  ctx.restore(); // un-flip dir so weapon aims smoothly in 360°

  // --- WEAPON LAYER ---
  ctx.save();
  ctx.translate(0, -11);
  ctx.rotate(aimAngle);
  drawWeapon(ctx, weaponId, rapidActive, elapsed);
  ctx.restore();

  // --- CLASH ROYALE POP-UP EMOTE SPEECH BUBBLE ---
  if (emoteAlpha > 0.02 && (emoteIcon || emoteShout)) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, emoteAlpha);
    const popScale = 0.85 + Math.min(1, emoteAlpha * 1.4) * 0.2;
    ctx.translate(0, -44);
    ctx.scale(popScale, popScale);
    ctx.fillStyle = '#FFFFFF';
    roundRectPath(ctx, -28, -16, 56, 22, 10);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Bubble tail
    ctx.beginPath();
    ctx.moveTo(-4, 6);
    ctx.lineTo(0, 12);
    ctx.lineTo(5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.font = '900 11px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0F172A';
    ctx.fillText(`${emoteIcon || '👑'}`, 0, -5);
    ctx.restore();
  }

  ctx.restore();
}

function drawMount(
  ctx: CanvasRenderingContext2D,
  mountId: MountId,
  moving: boolean,
  elapsed: number,
  saddleColor: string
): void {
  const stride = moving ? Math.sin(elapsed * 16) * 5.2 : Math.sin(elapsed * 3) * 0.8;

  const palette = {
    'white-warhorse': { body: '#F8FAFC', stroke: '#475569', leg: '#E2E8F0', mane: '#CBD5E1', eye: '#0F172A' },
    'midnight-destrier': { body: '#1E293B', stroke: '#020617', leg: '#0F172A', mane: '#6366F1', eye: '#38BDF8' },
    'armored-charger': { body: '#CBD5E1', stroke: '#1E293B', leg: '#94A3B8', mane: '#2563EB', eye: '#FACC15' },
    'frost-direwolf': { body: '#E0F2FE', stroke: '#0369A1', leg: '#BAE6FD', mane: '#38BDF8', eye: '#0EA5E9' },
    'golden-lion': { body: '#F59E0B', stroke: '#78350F', leg: '#D97706', mane: '#B45309', eye: '#FEF08A' },
    'flame-pegasus': { body: '#FFF7ED', stroke: '#9A3412', leg: '#FDBA74', mane: '#F97316', eye: '#EF4444' },
  }[mountId];

  // Flame Pegasus animated solar wings behind body!
  if (mountId === 'flame-pegasus') {
    const flap = Math.sin(elapsed * 11) * 7;
    ctx.fillStyle = '#FB923C';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-2, -3);
    ctx.lineTo(-18, -14 + flap);
    ctx.lineTo(-14, -4 + flap * 0.6);
    ctx.lineTo(-18, 1 + flap * 0.5);
    ctx.lineTo(-2, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Legs
  ctx.strokeStyle = palette.leg;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-7, 2);
  ctx.lineTo(-9 - stride, 9.5);
  ctx.moveTo(6, 2);
  ctx.lineTo(8 + stride, 9.5);
  ctx.stroke();

  // Body
  ctx.fillStyle = palette.body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12.5, 7.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = palette.stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Lion mane or Direwolf ruff
  if (mountId === 'golden-lion' || mountId === 'frost-direwolf') {
    ctx.fillStyle = palette.mane;
    ctx.beginPath();
    ctx.arc(8.5, -4, mountId === 'golden-lion' ? 7.5 : 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Armored barding plates on Ironclad Charger
  if (mountId === 'armored-charger') {
    ctx.fillStyle = '#3B82F6';
    roundRectPath(ctx, -10, -5, 20, 7, 3);
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Head & Snout
  ctx.fillStyle = palette.body;
  ctx.beginPath();
  ctx.ellipse(11.5, -5.5, 5.8, 4.2, mountId === 'frost-direwolf' ? -0.1 : -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = palette.stroke;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Mount eye
  ctx.fillStyle = palette.eye;
  ctx.beginPath();
  ctx.arc(13, -6.5, 1.3, 0, Math.PI * 2);
  ctx.fill();

  // Saddle cloth
  ctx.fillStyle = saddleColor;
  ctx.fillRect(-5, -4.5, 10, 7);
}

function drawHeadgear(
  ctx: CanvasRenderingContext2D,
  id: HeadgearId,
  elapsed: number,
  skin: UnitSkinPalette
): void {
  if (id === 'royal-crown') {
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(-5.5, -21.5);
    ctx.lineTo(-4.5, -28);
    ctx.lineTo(0, -24.5);
    ctx.lineTo(4.5, -28);
    ctx.lineTo(5.5, -21.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  } else if (id === 'viking-horns') {
    ctx.fillStyle = '#64748B';
    ctx.beginPath();
    ctx.arc(0, -20.5, 5.8, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-5, -22);
    ctx.quadraticCurveTo(-11, -24, -9, -30);
    ctx.moveTo(5, -22);
    ctx.quadraticCurveTo(11, -24, 9, -30);
    ctx.stroke();
  } else if (id === 'spartan-crest') {
    ctx.fillStyle = '#D97706';
    ctx.beginPath();
    ctx.arc(0, -20, 5.8, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.ellipse(-1, -26.5, 7, 3.2, -0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'phantom-hood') {
    ctx.fillStyle = '#065F46';
    ctx.beginPath();
    ctx.moveTo(-7, -18);
    ctx.lineTo(-1, -28);
    ctx.lineTo(6, -19);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else if (id === 'cyber-visor') {
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(0, -20, 5.8, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    roundRectPath(ctx, -1, -21, 7, 3.5, 1.5);
    ctx.fill();
  } else if (id === 'dragon-horns') {
    ctx.fillStyle = '#7F1D1D';
    ctx.beginPath();
    ctx.arc(0, -20, 5.8, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#F97316';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-4, -22);
    ctx.lineTo(-10, -31);
    ctx.moveTo(4, -22);
    ctx.lineTo(10, -31);
    ctx.stroke();
  } else if (id === 'halo-diadem') {
    const hover = Math.sin(elapsed * 6) * 1.2;
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, -27.5 + hover, 7.5, 2.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  void skin;
}

function drawWeapon(
  ctx: CanvasRenderingContext2D,
  id: WeaponId,
  rapidActive: boolean,
  elapsed: number
): void {
  if (id === 'royal-bow') {
    ctx.strokeStyle = rapidActive ? '#FEF08A' : '#F59E0B';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(7, 0, 8.5, -1.1, 1.1);
    ctx.stroke();
  } else if (id === 'thunder-crossbow') {
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(2, -2, 13, 4);
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(11, -8);
    ctx.lineTo(14, 0);
    ctx.lineTo(11, 8);
    ctx.stroke();
  } else if (id === 'frost-halberd') {
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(16, 0);
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.moveTo(11, -7);
    ctx.lineTo(19, 0);
    ctx.lineTo(11, 5);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'flame-greatsword') {
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(3, -3.5);
    ctx.lineTo(19, 0);
    ctx.lineTo(3, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(1, -6, 3, 12);
  } else if (id === 'obsidian-katana') {
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(2, 1);
    ctx.quadraticCurveTo(11, -2, 19, -3);
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(1, -4, 2.5, 8);
  } else if (id === 'golden-scepter') {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(15, 0);
    ctx.stroke();
    const glow = 4.2 + Math.sin(elapsed * 8) * 0.7;
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(16, 0, glow, 0, Math.PI * 2);
    ctx.fill();
  }
}
