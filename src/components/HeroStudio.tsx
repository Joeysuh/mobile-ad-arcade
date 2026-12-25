import React, { useEffect, useRef, useState } from 'react';
import { audio } from '../engine/audio';
import { setupHiDpiCanvas } from '../engine/draw';
import {
  CustomPartDef,
  EMOTE_ITEMS,
  EmoteId,
  HEADGEAR_ITEMS,
  HeadgearId,
  HeroCustomizationLoadout,
  MOUNT_ITEMS,
  MountId,
  RARITY_COLORS,
  WEAPON_ITEMS,
  WeaponId,
} from '../engine/heroCustomization';
import { drawCustomGovernorSprite } from '../engine/heroRender';
import { TRAIL_SKINS, TrailSkinPalette, UNIT_SKINS, UnitSkinPalette } from '../engine/shop';
import { ArcadeProgress } from '../engine/storage';

interface HeroPreviewCanvasProps {
  width: number;
  height: number;
  scale?: number;
  skin: UnitSkinPalette;
  trail: TrailSkinPalette;
  custom: HeroCustomizationLoadout;
  facingDir?: number;
  emotePulse?: number;
  interactive?: boolean;
  onTapHero?: () => void;
}

export const HeroPreviewCanvas: React.FC<HeroPreviewCanvasProps> = ({
  width,
  height,
  scale = 2.4,
  skin,
  trail,
  custom,
  facingDir = 1,
  emotePulse = 0,
  interactive = false,
  onTapHero,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ skin, trail, custom, facingDir, emotePulse });
  propsRef.current = { skin, trail, custom, facingDir, emotePulse };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = setupHiDpiCanvas(canvas, width, height);
    if (!ctx) return;

    let raf = 0;
    const start = performance.now();

    const frame = (now: number) => {
      const elapsed = (now - start) / 1000;
      const cur = propsRef.current;

      ctx.clearRect(0, 0, width, height);

      // Royal Stone Arena Pedestal under hero
      const cx = width / 2;
      const cy = height * 0.64;

      const glowGrad = ctx.createRadialGradient(cx, cy - 8, 6, cx, cy, width * 0.42);
      glowGrad.addColorStop(0, `${cur.skin.glow}44`);
      glowGrad.addColorStop(1, 'rgba(15,23,42,0)');
      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, 0, width, height);

      // Pedestal disc
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 16, width * 0.34, height * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 12, width * 0.29, height * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();

      const emoteAge = cur.emotePulse > 0 ? Math.max(0, 2.2 - (now - cur.emotePulse) / 1000) : 0;

      drawCustomGovernorSprite(ctx, {
        x: cx,
        y: cy + 2,
        scale,
        facingX: cur.facingDir,
        facingY: -0.18,
        moving: true,
        elapsed,
        skin: cur.skin,
        trail: cur.trail,
        custom: cur.custom,
        rapidActive: emoteAge > 0.2,
        emoteIcon: cur.custom.emote.icon,
        emoteShout: cur.custom.emote.shout,
        emoteAlpha: Math.min(1, emoteAge),
      });

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [width, height, scale]);

  return (
    <canvas
      ref={canvasRef}
      onClick={interactive ? onTapHero : undefined}
      style={{
        width,
        height,
        display: 'block',
        cursor: interactive ? 'pointer' : 'default',
      }}
    />
  );
};

type CustomCategory = 'headgear' | 'weapon' | 'mount' | 'armor' | 'trail' | 'emote';

interface HeroStudioProps {
  progress: ArcadeProgress;
  skin: UnitSkinPalette;
  trail: TrailSkinPalette;
  custom: HeroCustomizationLoadout;
  onRename: (name: string) => void;
  onSelectHeadgear: (id: HeadgearId) => void;
  onSelectWeapon: (id: WeaponId) => void;
  onSelectMount: (id: MountId) => void;
  onSelectEmote: (id: EmoteId) => void;
  onSelectUnitSkin: (id: string) => void;
  onSelectTrailSkin: (id: string) => void;
  onLaunchKingshot: () => void;
}

export const HeroStudio: React.FC<HeroStudioProps> = ({
  progress,
  skin,
  trail,
  custom,
  onRename,
  onSelectHeadgear,
  onSelectWeapon,
  onSelectMount,
  onSelectEmote,
  onSelectUnitSkin,
  onSelectTrailSkin,
  onLaunchKingshot,
}) => {
  const [cat, setCat] = useState<CustomCategory>('mount');
  const [facingDir, setFacingDir] = useState(1);
  const [emotePulse, setEmotePulse] = useState(0);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(progress.playerName);

  const triggerEmotePreview = () => {
    audio.unlock();
    audio.playGatePositive();
    setEmotePulse(performance.now());
  };

  const renderPartCards = <T extends string>(
    items: CustomPartDef<T>[],
    owned: string[],
    equippedId: string,
    onPick: (id: T) => void
  ) => (
    <div className="cr-custom-grid">
      {items.map((item) => {
        const isOwned = owned.includes(item.id);
        const isEquipped = equippedId === item.id;
        const rar = RARITY_COLORS[item.rarity];
        const canAfford =
          (item.priceCoins ? progress.coins >= item.priceCoins : true) &&
          (item.priceGems ? progress.gems >= item.priceGems : true);
        return (
          <button
            key={item.id}
            type="button"
            className={`cr-part-card ${isEquipped ? 'equipped' : ''} ${!isOwned && !canAfford ? 'locked' : ''}`}
            style={{
              borderColor: isEquipped ? '#FACC15' : rar.border,
              background: isEquipped
                ? 'linear-gradient(180deg, rgba(250,204,21,0.22), rgba(15,23,42,0.92))'
                : `linear-gradient(180deg, ${rar.bg}, rgba(15,23,42,0.9))`,
            }}
            onClick={() => onPick(item.id)}
          >
            <div className="cr-part-top">
              <span className="cr-rarity-pill" style={{ background: rar.border }}>
                {rar.label}
              </span>
              <span
                className="cr-swatch-dot"
                style={{
                  background: `linear-gradient(135deg, ${item.accent}, ${item.secondary})`,
                }}
              />
            </div>
            <div className="cr-part-name">{item.name}</div>
            <div className="cr-part-stats">
              {item.atkBonusPct ? <span>⚔️+{item.atkBonusPct}%</span> : null}
              {item.hpBonus ? <span>❤️+{item.hpBonus}</span> : null}
              {item.speedBonusPct ? <span>👟+{item.speedBonusPct}%</span> : null}
              {item.critBonusPct ? <span>🎯+{item.critBonusPct}%</span> : null}
            </div>
            <div className="cr-part-cta">
              {isEquipped
                ? '✓ EQUIPPED'
                : isOwned
                  ? 'EQUIP'
                  : item.priceGems
                    ? `💎 ${item.priceGems}`
                    : `🪙 ${item.priceCoins}`}
            </div>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="cr-hero-studio">
      {/* Live 2.5D Interactive Pedestal Stage */}
      <div className="cr-hero-stage">
        <div className="cr-hero-stage-header">
          {editingName ? (
            <form
              className="cr-name-form"
              onSubmit={(e) => {
                e.preventDefault();
                onRename(draftName.trim() || 'Governor');
                setEditingName(false);
              }}
            >
              <input
                className="cr-name-input"
                maxLength={14}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                autoFocus
              />
              <button type="submit" className="cr-mini-pill gold">
                SAVE
              </button>
            </form>
          ) : (
            <button
              type="button"
              className="cr-name-badge"
              onClick={() => {
                setDraftName(progress.playerName);
                setEditingName(true);
              }}
              title="Tap to rename your Governor"
            >
              <span>👑 {custom.playerName}</span>
              <span className="cr-edit-ic">✏️</span>
            </button>
          )}
          <div className="cr-power-chip">⚡ PWR {custom.powerRating}</div>
        </div>

        <div className="cr-stage-canvas-row">
          <HeroPreviewCanvas
            width={180}
            height={146}
            scale={2.55}
            skin={skin}
            trail={trail}
            custom={custom}
            facingDir={facingDir}
            emotePulse={emotePulse}
            interactive
            onTapHero={triggerEmotePreview}
          />
          <div className="cr-stage-stats-col">
            <div className="cr-stat-line">
              <span>⚔️ ATK</span>
              <strong>+{custom.atkBonusPct}%</strong>
            </div>
            <div className="cr-stat-line">
              <span>❤️ HP</span>
              <strong>+{custom.hpBonus}</strong>
            </div>
            <div className="cr-stat-line">
              <span>👟 SPD</span>
              <strong>+{custom.speedBonusPct}%</strong>
            </div>
            <div className="cr-stat-line">
              <span>🎯 CRIT</span>
              <strong>+{custom.critBonusPct}%</strong>
            </div>
            <div className="cr-stage-btns">
              <button
                type="button"
                className="cr-mini-pill"
                onClick={() => {
                  audio.playPop(true);
                  setFacingDir((d) => -d);
                }}
              >
                🔄 FLIP
              </button>
              <button type="button" className="cr-mini-pill gold" onClick={triggerEmotePreview}>
                {custom.emote.icon} EMOTE
              </button>
            </div>
          </div>
        </div>

        <div className="cr-equipped-strip">
          <span>👑 {custom.headgear.name}</span>
          <span>• ⚔️ {custom.weapon.name}</span>
          <span>• 🐴 {custom.mount.name}</span>
        </div>
      </div>

      {/* Category Switcher Pills */}
      <div className="cr-subtab-bar">
        {(
          [
            { id: 'mount', label: '🐴 MOUNT' },
            { id: 'headgear', label: '👑 HELM' },
            { id: 'weapon', label: '⚔️ WEAPON' },
            { id: 'armor', label: '🛡️ ARMOR' },
            { id: 'trail', label: '✨ TRAIL' },
            { id: 'emote', label: '🎭 EMOTE' },
          ] as Array<{ id: CustomCategory; label: string }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            className={`cr-subtab-btn ${cat === t.id ? 'active' : ''}`}
            onClick={() => {
              audio.unlock();
              audio.playPop(true);
              setCat(t.id);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Customization Grid */}
      {cat === 'headgear' &&
        renderPartCards(HEADGEAR_ITEMS, progress.ownedHeadgear, progress.equippedHeadgear, onSelectHeadgear)}
      {cat === 'weapon' &&
        renderPartCards(WEAPON_ITEMS, progress.ownedWeapons, progress.equippedWeapon, onSelectWeapon)}
      {cat === 'mount' &&
        renderPartCards(MOUNT_ITEMS, progress.ownedMounts, progress.equippedMount, onSelectMount)}

      {cat === 'armor' && (
        <div className="cr-custom-grid">
          {UNIT_SKINS.map((s) => {
            const owned = progress.ownedSkins.includes(s.id);
            const equipped = progress.equippedUnitSkin === s.id;
            const vipBlocked = (s.requiresVip && !progress.isVip) || (s.requiresWhale && !progress.isWhale);
            return (
              <button
                key={s.id}
                type="button"
                className={`cr-part-card ${equipped ? 'equipped' : ''}`}
                style={{
                  borderColor: equipped ? '#FACC15' : s.glow,
                  background: `linear-gradient(160deg, ${s.dark}dd, rgba(15,23,42,0.95))`,
                }}
                onClick={() => onSelectUnitSkin(s.id)}
              >
                <div className="cr-part-top">
                  <span className="cr-rarity-pill" style={{ background: s.body }}>
                    {s.badge || 'SKIN'}
                  </span>
                  <span className="cr-swatch-dot" style={{ background: s.glow }} />
                </div>
                <div className="cr-part-name">{s.name}</div>
                <div className="cr-part-desc">{s.tagline}</div>
                <div className="cr-part-cta">
                  {equipped
                    ? '✓ EQUIPPED'
                    : owned
                      ? 'EQUIP'
                      : vipBlocked
                        ? '👑 VIP ONLY'
                        : s.priceGems
                          ? `💎 ${s.priceGems}`
                          : `🪙 ${s.priceCoins}`}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {cat === 'trail' && (
        <div className="cr-custom-grid">
          {TRAIL_SKINS.map((t) => {
            const owned = progress.ownedTrails.includes(t.id);
            const equipped = progress.equippedTrailSkin === t.id;
            return (
              <button
                key={t.id}
                type="button"
                className={`cr-part-card ${equipped ? 'equipped' : ''}`}
                style={{
                  borderColor: equipped ? '#FACC15' : t.primary,
                  background: 'rgba(15,23,42,0.88)',
                }}
                onClick={() => onSelectTrailSkin(t.id)}
              >
                <div className="cr-part-top">
                  <span className="cr-rarity-pill" style={{ background: t.primary }}>
                    AURA
                  </span>
                  <div style={{ display: 'flex', gap: 3 }}>
                    {t.colors.slice(0, 3).map((c, idx) => (
                      <span key={idx} className="cr-swatch-dot" style={{ background: c }} />
                    ))}
                  </div>
                </div>
                <div className="cr-part-name">{t.name}</div>
                <div className="cr-part-desc">{t.tagline}</div>
                <div className="cr-part-cta">
                  {equipped
                    ? '✓ EQUIPPED'
                    : owned
                      ? 'EQUIP'
                      : t.requiresVip && !progress.isVip
                        ? '👑 VIP'
                        : t.priceGems
                          ? `💎 ${t.priceGems}`
                          : `🪙 ${t.priceCoins}`}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {cat === 'emote' && (
        <div className="cr-custom-grid">
          {EMOTE_ITEMS.map((em) => {
            const owned = progress.ownedEmotes.includes(em.id);
            const equipped = progress.equippedEmote === em.id;
            const rar = RARITY_COLORS[em.rarity];
            return (
              <button
                key={em.id}
                type="button"
                className={`cr-part-card ${equipped ? 'equipped' : ''}`}
                style={{
                  borderColor: equipped ? '#FACC15' : rar.border,
                  background: `linear-gradient(180deg, ${em.bg}55, rgba(15,23,42,0.92))`,
                }}
                onClick={() => {
                  onSelectEmote(em.id);
                  if (owned) triggerEmotePreview();
                }}
              >
                <div className="cr-emote-big">{em.icon}</div>
                <div className="cr-part-name">{em.name}</div>
                <div className="cr-part-desc">“{em.shout}”</div>
                <div className="cr-part-cta">
                  {equipped
                    ? '✓ EQUIPPED'
                    : owned
                      ? 'EQUIP'
                      : em.priceGems
                        ? `💎 ${em.priceGems}`
                        : `🪙 ${em.priceCoins}`}
                </div>
              </button>
            );
          })}
        </div>
      )}

      <button type="button" className="cr-battle-launch-btn" onClick={onLaunchKingshot}>
        ⚔️ TEST HERO IN KINGSHOT NOW!
      </button>
    </div>
  );
};
