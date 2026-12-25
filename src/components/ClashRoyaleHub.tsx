import React, { useRef, useState } from 'react';
import { audio } from '../engine/audio';
import { GAME_CATALOG } from '../engine/catalog';
import {
  EmoteId,
  HeadgearId,
  HeroCustomizationLoadout,
  MountId,
  TROPHY_MILESTONES,
  WeaponId,
  getArenaForTrophies,
} from '../engine/heroCustomization';
import {
  ACHIEVEMENTS,
  CABINET_THEMES,
  CONSUMABLES,
  GAME_UPGRADES,
  TrailSkinPalette,
  UnitSkinPalette,
  VipTierInfo,
} from '../engine/shop';
import { ArcadeProgress } from '../engine/storage';
import { Difficulty, GameCategory, GameId } from '../engine/types';
import { HeroPreviewCanvas, HeroStudio } from './HeroStudio';
import { ShopTab } from './ShopModal';
import './clashHub.css';

const DIFF_META: Record<Difficulty, { label: string; bonus: string }> = {
  normal: { label: 'NORMAL', bonus: '1×' },
  hard: { label: 'HARD', bonus: '1.5×' },
  insane: { label: 'INSANE', bonus: '2.2×' },
  nightmare: { label: '💀 NM', bonus: '3.2×' },
  mythic: { label: '🔥 MYTHIC', bonus: '5×' },
};

const TOTAL_ARCADE_LEVELS = GAME_CATALOG.reduce((sum, g) => sum + g.maxLevel, 0);

interface ClashRoyaleHubProps {
  progress: ArcadeProgress;
  unitSkin: UnitSkinPalette;
  trailSkin: TrailSkinPalette;
  heroCustom: HeroCustomizationLoadout;
  vipInfo: VipTierInfo;
  totalCompleted: number;
  hasFreeSpinToday: boolean;
  shopBadgeCount: number;
  lootToast: string | null;
  isAchievementUnlocked: (id: string) => boolean;
  onLaunchGame: (id: GameId) => void;
  onSetDifficulty: (d: Difficulty) => void;
  onToggleSound: () => void;
  onOpenShopModal: (tab: ShopTab) => void;
  onOpenChestSlot: (slotIndex: number) => void;
  onClaimTrophyMilestone: (trophies: number) => void;
  onClaimAchievement: (id: string, track: 'free' | 'premium') => void;
  onClaimDailyChest: () => void;
  onBuyUpgrade: (id: string) => void;
  onBuyConsumable: (id: string) => void;
  onSelectTheme: (id: string) => void;
  onOpenFakeAd: () => void;
  onRename: (name: string) => void;
  onSelectHeadgear: (id: HeadgearId) => void;
  onSelectWeapon: (id: WeaponId) => void;
  onSelectMount: (id: MountId) => void;
  onSelectEmote: (id: EmoteId) => void;
  onSelectUnitSkin: (id: string) => void;
  onSelectTrailSkin: (id: string) => void;
}

export const ClashRoyaleHub: React.FC<ClashRoyaleHubProps> = ({
  progress,
  unitSkin,
  trailSkin,
  heroCustom,
  vipInfo,
  totalCompleted,
  hasFreeSpinToday,
  shopBadgeCount,
  lootToast,
  isAchievementUnlocked,
  onLaunchGame,
  onSetDifficulty,
  onToggleSound,
  onOpenShopModal,
  onOpenChestSlot,
  onClaimTrophyMilestone,
  onClaimAchievement,
  onClaimDailyChest,
  onBuyUpgrade,
  onBuyConsumable,
  onSelectTheme,
  onOpenFakeAd,
  onRename,
  onSelectHeadgear,
  onSelectWeapon,
  onSelectMount,
  onSelectEmote,
  onSelectUnitSkin,
  onSelectTrailSkin,
}) => {
  // 0 = SHOP, 1 = HERO, 2 = BATTLE (Default!), 3 = PASS, 4 = EVENTS
  const [activeTab, setActiveTab] = useState<number>(2);
  const [dragDx, setDragDx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [hubCategory, setHubCategory] = useState<'all' | GameCategory>('all');

  const swipeStartRef = useRef<{ x: number; y: number; locked: 'none' | 'horiz' | 'vert' } | null>(
    null
  );

  const arenaInfo = getArenaForTrophies(progress.trophies);
  const arenaSpan = arenaInfo.next
    ? Math.max(1, arenaInfo.next.minTrophies - arenaInfo.current.minTrophies)
    : 1;
  const arenaPct = arenaInfo.next
    ? Math.min(100, Math.round(((progress.trophies - arenaInfo.current.minTrophies) / arenaSpan) * 100))
    : 100;

  const kingLevel = Math.min(50, 1 + Math.floor(totalCompleted / 2) + Math.floor(progress.trophies / 120));

  const claimableTrophiesCount = TROPHY_MILESTONES.filter(
    (m) => progress.trophies >= m.trophies && !progress.claimedTrophyMilestones.includes(m.trophies)
  ).length;

  const claimableAchCount = ACHIEVEMENTS.reduce((acc, ach) => {
    if (!isAchievementUnlocked(ach.id)) return acc;
    if (!progress.claimedAchievements.includes(ach.id)) acc += 1;
    if (progress.hasBattlePass && !progress.claimedPremiumPass.includes(ach.id)) acc += 1;
    return acc;
  }, 0);

  const readyChestsCount = progress.chestSlots.filter(Boolean).length;

  const switchTab = (idx: number) => {
    const clamped = Math.max(0, Math.min(4, idx));
    if (clamped !== activeTab) {
      audio.unlock();
      audio.playPop(true);
      setActiveTab(clamped);
    }
  };

  // Smooth Clash Royale horizontal swipe navigation (respects vertical scroll!)
  const onPointerDown = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('input, button, select, textarea')) return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY, locked: 'none' };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const s = swipeStartRef.current;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (s.locked === 'none') {
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.35) {
        s.locked = 'horiz';
        setIsDragging(true);
      } else if (Math.abs(dy) > 12) {
        s.locked = 'vert';
        return;
      }
    }
    if (s.locked === 'horiz') {
      // Soft resistance at outer edges
      const resistance =
        (activeTab === 0 && dx > 0) || (activeTab === 4 && dx < 0) ? 0.3 : 1;
      setDragDx(dx * resistance);
    }
  };

  const onPointerUp = () => {
    const s = swipeStartRef.current;
    swipeStartRef.current = null;
    if (s?.locked === 'horiz') {
      if (dragDx < -55 && activeTab < 4) switchTab(activeTab + 1);
      else if (dragDx > 55 && activeTab > 0) switchTab(activeTab - 1);
    }
    setIsDragging(false);
    setDragDx(0);
  };

  const kingshotUpgrades = GAME_UPGRADES.filter((u) => u.gameId === 'kingshot');
  const globalUpgrades = GAME_UPGRADES.filter((u) => u.gameId === 'global');
  const kingshotConsumables = CONSUMABLES.filter((c) => c.gameId === 'kingshot');
  const otherConsumables = CONSUMABLES.filter((c) => c.gameId !== 'kingshot').slice(0, 4);
  const featuredConsumables = [...kingshotConsumables, ...otherConsumables];

  return (
    <div className="cr-hub-root">
      {/* Persistent Supercell-Style Top Currency & Trophy Bar */}
      <div className="cr-topbar">
        <button
          type="button"
          className="cr-player-chip"
          onClick={() => switchTab(3)}
          title="View Trophy Road & Royal Pass"
        >
          <div className="cr-king-lvl">{kingLevel}</div>
          <div className="cr-player-meta">
            <span className="cr-player-name">{heroCustom.playerName}</span>
            <span className="cr-player-trophies">
              🏆 {progress.trophies} • {vipInfo.tier > 0 ? vipInfo.name : `A${arenaInfo.current.arena}`}
            </span>
          </div>
        </button>

        <div className="cr-currencies">
          <button
            type="button"
            className="cr-curr-pill coins"
            onClick={() => switchTab(0)}
            title="Open Shop"
          >
            🪙 {progress.coins.toLocaleString()}
          </button>
          <button
            type="button"
            className="cr-curr-pill gems"
            onClick={() => onOpenShopModal('vault')}
            title="Open Gem Vault"
          >
            💎 {progress.gems.toLocaleString()}
          </button>
          <button
            type="button"
            className="icon-btn"
            style={{ width: 30, height: 30, fontSize: 13 }}
            onClick={onToggleSound}
            aria-label="Toggle sound"
          >
            {progress.soundEnabled ? '🔊' : '🔇'}
          </button>
        </div>
      </div>

      {lootToast && <div className="cr-loot-toast">{lootToast}</div>}

      {/* Swipeable 5-Tab Horizontal Carousel */}
      <div
        className="cr-swipe-viewport"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div
          className={`cr-swipe-track ${isDragging ? 'dragging' : ''}`}
          style={{
            transform:
              dragDx === 0
                ? `translateX(${-activeTab * 100}%)`
                : `translate3d(calc(${-activeTab * 100}% + ${dragDx}px), 0, 0)`,
          }}
        >
          {/* ================= TAB 0: SHOP ================= */}
          <div className="cr-tab-pane">
            <div className="cr-section-head">
              <h3>🛒 ROYAL ARMORY &amp; DAILY DEALS</h3>
              <span>Swipe → Hero</span>
            </div>

            <div className="cr-card-panel">
              <div className="hub-promo-row" style={{ marginBottom: 8 }}>
                <button
                  type="button"
                  className="hub-promo-btn daily"
                  onClick={() => {
                    if (!progress.dailyChestClaimed) onClaimDailyChest();
                    else onOpenShopModal('vault');
                  }}
                >
                  <span>{progress.dailyChestClaimed ? '🐷' : '🎁'}</span>
                  <span>
                    {progress.dailyChestClaimed
                      ? `PIGGY ${progress.piggyGems}💎`
                      : 'CLAIM DAILY!'}
                  </span>
                </button>
                <button
                  type="button"
                  className="hub-promo-btn flash"
                  onClick={() => onOpenShopModal('vault')}
                >
                  <span>🔥</span>
                  <span>999% VAULT</span>
                </button>
                <button
                  type="button"
                  className="hub-promo-btn spin"
                  onClick={onOpenFakeAd}
                >
                  <span>📺</span>
                  <span>+50💎 AD</span>
                </button>
              </div>
              <button
                type="button"
                className="cr-battle-launch-btn"
                style={{
                  background: 'linear-gradient(180deg, #f59e0b, #b45309)',
                  borderColor: '#fef08a',
                  boxShadow: '0 4px 0 #78350f',
                }}
                onClick={() => onOpenShopModal('vault')}
              >
                💎 OPEN FULL GEM VAULT, VIP &amp; PACKS
              </button>
            </div>

            <div className="cr-section-head">
              <h3>👑 KINGSHOT 3D ROYAL UPGRADES ({kingshotUpgrades.length})</h3>
              <span>Max LV 5 each</span>
            </div>
            <div className="cr-custom-grid" style={{ marginBottom: 10 }}>
              {kingshotUpgrades.map((u) => {
                const lvl = progress.upgrades[u.id] || 0;
                const maxed = lvl >= u.maxLevel;
                const cCost = u.costsCoins?.[lvl] || 0;
                const gCost = u.costsGems?.[lvl] || 0;
                return (
                  <button
                    key={u.id}
                    type="button"
                    className={`cr-part-card ${maxed ? 'equipped' : ''}`}
                    style={{
                      borderColor: maxed ? '#4ade80' : '#f59e0b',
                      background: 'rgba(15,23,42,0.92)',
                    }}
                    onClick={() => onBuyUpgrade(u.id)}
                  >
                    <div className="cr-part-top">
                      <span style={{ fontSize: 18 }}>{u.icon}</span>
                      <span
                        className="cr-rarity-pill"
                        style={{ background: maxed ? '#22c55e' : '#f59e0b' }}
                      >
                        LV {lvl}/{u.maxLevel}
                      </span>
                    </div>
                    <div className="cr-part-name">{u.name}</div>
                    <div className="cr-part-desc">{u.description}</div>
                    <div className="cr-part-cta">
                      {maxed ? '✓ MAXED' : gCost ? `💎 ${gCost}` : `🪙 ${cCost}`}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="cr-section-head">
              <h3>⚡ GLOBAL ARCADE PERKS</h3>
              <span>All 13 games</span>
            </div>
            <div className="cr-custom-grid" style={{ marginBottom: 10 }}>
              {globalUpgrades.map((u) => {
                const lvl = progress.upgrades[u.id] || 0;
                const maxed = lvl >= u.maxLevel;
                const cCost = u.costsCoins?.[lvl] || 0;
                const gCost = u.costsGems?.[lvl] || 0;
                return (
                  <button
                    key={u.id}
                    type="button"
                    className={`cr-part-card ${maxed ? 'equipped' : ''}`}
                    style={{
                      borderColor: maxed ? '#4ade80' : '#38bdf8',
                      background: 'rgba(15,23,42,0.9)',
                    }}
                    onClick={() => onBuyUpgrade(u.id)}
                  >
                    <div className="cr-part-top">
                      <span style={{ fontSize: 18 }}>{u.icon}</span>
                      <span className="cr-rarity-pill" style={{ background: '#38bdf8' }}>
                        LV {lvl}/{u.maxLevel}
                      </span>
                    </div>
                    <div className="cr-part-name">{u.name}</div>
                    <div className="cr-part-desc">{u.description}</div>
                    <div className="cr-part-cta">
                      {maxed ? '✓ MAXED' : gCost ? `💎 ${gCost}` : `🪙 ${cCost}`}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="cr-section-head">
              <h3>💣 BATTLE CONSUMABLES</h3>
              <span>Kingshot 3D + Arcade</span>
            </div>
            <div className="cr-custom-grid" style={{ marginBottom: 10 }}>
              {featuredConsumables.map((c) => {
                const qty = progress.consumables[c.id] || 0;
                const isKs = c.gameId === 'kingshot';
                return (
                  <button
                    key={c.id}
                    type="button"
                    className="cr-part-card"
                    style={{
                      borderColor: isKs ? '#facc15' : '#f59e0b',
                      background: isKs
                        ? 'linear-gradient(180deg, rgba(120,53,15,0.45), rgba(15,23,42,0.92))'
                        : 'rgba(15,23,42,0.88)',
                    }}
                    onClick={() => onBuyConsumable(c.id)}
                  >
                    <div className="cr-part-top">
                      <span style={{ fontSize: 18 }}>{c.icon}</span>
                      <span
                        className="cr-rarity-pill"
                        style={{ background: isKs ? '#f59e0b' : '#facc15' }}
                      >
                        OWN: {qty}
                      </span>
                    </div>
                    <div className="cr-part-name">
                      {c.name} (×{c.packSize})
                    </div>
                    <div className="cr-part-desc">{c.description}</div>
                    <div className="cr-part-cta">
                      {c.priceGems ? `💎 ${c.priceGems}` : `🪙 ${c.priceCoins}`}
                    </div>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="cr-battle-launch-btn"
              style={{
                background: 'linear-gradient(180deg, #0284c7, #1e3a8a)',
                borderColor: '#7dd3fc',
                boxShadow: '0 4px 0 #0c4a6e',
              }}
              onClick={() => onOpenShopModal('boosts')}
            >
              ⚡ VIEW ALL 13 GAMES&apos; UPGRADES &amp; BOOSTS
            </button>
          </div>

          {/* ================= TAB 1: HERO CUSTOMIZATION STUDIO ================= */}
          <div className="cr-tab-pane">
            <HeroStudio
              progress={progress}
              skin={unitSkin}
              trail={trailSkin}
              custom={heroCustom}
              onRename={onRename}
              onSelectHeadgear={onSelectHeadgear}
              onSelectWeapon={onSelectWeapon}
              onSelectMount={onSelectMount}
              onSelectEmote={onSelectEmote}
              onSelectUnitSkin={onSelectUnitSkin}
              onSelectTrailSkin={onSelectTrailSkin}
              onLaunchKingshot={() => onLaunchGame('kingshot')}
            />
          </div>

          {/* ================= TAB 2: BATTLE ARENA (DEFAULT HOME) ================= */}
          <div className="cr-tab-pane">
            {/* Clash Royale Featured Arena Banner with Live Custom Hero */}
            <div
              className="cr-arena-banner"
              style={{
                background: `linear-gradient(135deg, ${arenaInfo.current.accentFrom} 0%, ${arenaInfo.current.accentTo} 100%)`,
              }}
            >
              <div className="cr-arena-top">
                <div className="cr-arena-info">
                  <div className="cr-arena-kicker">
                    ARENA {arenaInfo.current.arena} • {arenaInfo.current.icon} SEASON LIVE
                  </div>
                  <h2 className="cr-arena-title">{arenaInfo.current.name}</h2>
                  <div className="cr-arena-progress-bar">
                    <div className="cr-arena-progress-fill" style={{ width: `${arenaPct}%` }} />
                  </div>
                  <div className="cr-arena-sub">
                    🏆 {progress.trophies}
                    {arenaInfo.next
                      ? ` / ${arenaInfo.next.minTrophies} → ${arenaInfo.next.name}`
                      : ' • MAX LEGEND ARENA!'}
                  </div>
                  <div className="cr-arena-sub" style={{ color: '#fef08a', marginTop: 2 }}>
                    ⚡ Hero PWR {heroCustom.powerRating} • {heroCustom.mount.name}
                  </div>
                </div>

                <div
                  className="cr-arena-hero-box"
                  onClick={() => switchTab(1)}
                  title="Tap to customize your Governor!"
                >
                  <HeroPreviewCanvas
                    width={96}
                    height={92}
                    scale={1.48}
                    skin={unitSkin}
                    trail={trailSkin}
                    custom={heroCustom}
                  />
                </div>
              </div>

              <div className="cr-big-battle-row">
                <button
                  type="button"
                  className="cr-big-battle-btn"
                  onClick={() => onLaunchGame('kingshot')}
                >
                  ⚔️ BATTLE: KINGSHOT 3D!
                </button>
                <button
                  type="button"
                  className="cr-hero-quick-btn"
                  onClick={() => switchTab(1)}
                >
                  🛡️ HERO
                </button>
              </div>
            </div>

            {/* 4 Clash Royale Chest Slots */}
            <div className="cr-section-head" style={{ marginTop: 2, marginBottom: 5 }}>
              <h3>🧰 BATTLE CHEST SLOTS ({readyChestsCount}/4)</h3>
              <span>Win games to fill!</span>
            </div>
            <div className="cr-chest-row">
              {progress.chestSlots.map((chest, idx) =>
                chest ? (
                  <button
                    key={chest.id}
                    type="button"
                    className="cr-chest-slot filled"
                    style={{
                      background: `linear-gradient(180deg, ${chest.colorTo}, ${chest.colorFrom})`,
                    }}
                    onClick={() => onOpenChestSlot(idx)}
                  >
                    <span className="cr-chest-icon">{chest.icon}</span>
                    <span>{chest.name.replace(' Chest', '')}</span>
                    <span className="cr-chest-open-tag">TAP OPEN!</span>
                  </button>
                ) : (
                  <div key={`empty-${idx}`} className="cr-chest-slot">
                    <span style={{ fontSize: 16, opacity: 0.4 }}>🔒</span>
                    <span>EMPTY</span>
                  </div>
                )
              )}
            </div>

            {/* 5-Tier Difficulty Selector */}
            <div className="difficulty-bar" role="group" aria-label="Difficulty" style={{ marginBottom: 8 }}>
              {(['normal', 'hard', 'insane', 'nightmare', 'mythic'] as Difficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={progress.difficulty === d}
                  className={`diff-pill ${d} ${progress.difficulty === d ? 'active' : ''}`}
                  onClick={() => onSetDifficulty(d)}
                >
                  <span>{DIFF_META[d].label}</span>
                  <span className="diff-bonus">{DIFF_META[d].bonus} 🪙</span>
                </button>
              ))}
            </div>

            {/* Genre Filter Bar */}
            <div className="hub-cat-bar" role="group" aria-label="Filter games by genre" style={{ padding: 0, marginBottom: 8 }}>
              {(
                [
                  { id: 'all', label: `ALL (${GAME_CATALOG.length})` },
                  { id: 'action', label: '⚡ ACTION' },
                  { id: 'puzzle', label: '🧠 PUZZLE' },
                  { id: 'strategy', label: '🏰 STRATEGY' },
                ] as Array<{ id: 'all' | GameCategory; label: string }>
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={hubCategory === cat.id}
                  className={`hub-cat-pill ${hubCategory === cat.id ? 'active' : ''}`}
                  onClick={() => {
                    audio.unlock();
                    audio.playPop(true);
                    setHubCategory(cat.id);
                  }}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* All 13 Playable Arcade Game Cards */}
            <div className="game-grid" style={{ padding: 0 }}>
              {GAME_CATALOG.filter((g) => hubCategory === 'all' || g.category === hubCategory).map(
                (game) => {
                  const completed = (progress.completedLevels[game.id] || []).length;
                  const unlocked = progress.unlockedLevels[game.id] || 1;
                  const best = progress.highScores[game.id] || 0;
                  return (
                    <button
                      key={game.id}
                      type="button"
                      className={`game-card ${game.featured ? 'featured' : ''}`}
                      style={{
                        background: `linear-gradient(135deg, ${game.accentFrom} 0%, ${game.accentTo} 100%)`,
                      }}
                      onClick={() => onLaunchGame(game.id)}
                    >
                      <div className="game-card-icon">{game.icon}</div>
                      <div className="game-card-body">
                        <span className="game-card-tag">{game.adTagline}</span>
                        <h2 className="game-card-title">{game.title}</h2>
                        <p className="game-card-desc">{game.subtitle}</p>
                        <div className="game-card-meta">
                          <span>
                            LVL {unlocked}/{game.maxLevel}
                          </span>
                          <span>
                            • ⭐ {completed}/{game.maxLevel}
                          </span>
                          {best > 0 && <span>• BEST {best.toLocaleString()}</span>}
                        </div>
                      </div>
                      <div className="play-pill">PLAY</div>
                    </button>
                  );
                }
              )}
            </div>
          </div>

          {/* ================= TAB 3: TROPHY ROAD & ROYAL PASS ================= */}
          <div className="cr-tab-pane">
            <div className="cr-section-head">
              <h3>🏆 TROPHY ROAD ({progress.trophies} 🏆)</h3>
              <span>Win stages for Trophies!</span>
            </div>

            {TROPHY_MILESTONES.map((m) => {
              const unlocked = progress.trophies >= m.trophies;
              const claimed = progress.claimedTrophyMilestones.includes(m.trophies);
              return (
                <div
                  key={m.trophies}
                  className={`cr-trophy-row ${unlocked && !claimed ? 'ready' : ''} ${claimed ? 'claimed' : ''}`}
                >
                  <div className="cr-trophy-ic">{m.icon}</div>
                  <div className="cr-trophy-body">
                    <div className="cr-trophy-title">
                      {m.trophies} 🏆 — {m.title}
                    </div>
                    <div className="cr-trophy-sub">
                      +{m.coins}🪙 +{m.gems}💎
                      {m.tickets ? ` +${m.tickets}🎟️` : ''}
                      {m.unlockHeadgear ? ' + FREE HELM!' : ''}
                      {m.unlockMount ? ' + FREE MOUNT!' : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`cr-claim-btn ${!unlocked || claimed ? 'disabled' : ''}`}
                    disabled={!unlocked || claimed}
                    onClick={() => onClaimTrophyMilestone(m.trophies)}
                  >
                    {claimed ? '✓ DONE' : unlocked ? 'CLAIM' : `${m.trophies}🏆`}
                  </button>
                </div>
              );
            })}

            <div className="cr-section-head" style={{ marginTop: 12 }}>
              <h3>🎖️ ROYAL PASS MILESTONES</h3>
              <span>⭐ {totalCompleted}/{TOTAL_ARCADE_LEVELS} cleared</span>
            </div>

            {ACHIEVEMENTS.slice(0, 8).map((ach) => {
              const unlocked = isAchievementUnlocked(ach.id);
              const claimed = progress.claimedAchievements.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`cr-trophy-row ${unlocked && !claimed ? 'ready' : ''} ${claimed ? 'claimed' : ''}`}
                >
                  <div className="cr-trophy-ic">{ach.icon}</div>
                  <div className="cr-trophy-body">
                    <div className="cr-trophy-title">{ach.title}</div>
                    <div className="cr-trophy-sub">
                      {ach.desc} • +{ach.rewardCoins}🪙 +{ach.rewardGems}💎
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`cr-claim-btn ${!unlocked || claimed ? 'disabled' : ''}`}
                    disabled={!unlocked || claimed}
                    onClick={() => onClaimAchievement(ach.id, 'free')}
                  >
                    {claimed ? '✓ DONE' : unlocked ? 'CLAIM' : 'LOCKED'}
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              className="cr-battle-launch-btn"
              style={{
                background: 'linear-gradient(180deg, #7c3aed, #5b21b6)',
                borderColor: '#d8b4fe',
                boxShadow: '0 4px 0 #3b0764',
              }}
              onClick={() => onOpenShopModal('pass')}
            >
              👑 VIEW ALL {ACHIEVEMENTS.length} ROYAL PASS TIERS
            </button>
          </div>

          {/* ================= TAB 4: EVENTS, GACHA & THEMES ================= */}
          <div className="cr-tab-pane">
            <div className="cr-section-head">
              <h3>🎰 LUCKY WHEEL &amp; GACHA EVENTS</h3>
              <span>{progress.tickets} 🎟️ Keys</span>
            </div>

            <div className="cr-card-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 900, color: '#fef08a' }}>
                    🎡 DAILY LUCKY WHEEL &amp; MYTHIC VAULT
                  </div>
                  <div style={{ fontSize: 11, color: '#cbd5e1' }}>
                    {hasFreeSpinToday
                      ? 'Your FREE daily spin is waiting!'
                      : `Gacha Pity: ${progress.gachaPity}/5 toward Guaranteed Mythic Skin!`}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="cr-battle-launch-btn"
                style={{
                  background: 'linear-gradient(180deg, #ec4899, #be185d)',
                  borderColor: '#fbcfe8',
                  boxShadow: '0 4px 0 #831843',
                }}
                onClick={() => onOpenShopModal('gacha')}
              >
                🎰 {hasFreeSpinToday ? 'SPIN FREE WHEEL NOW!' : 'OPEN GACHA CRATES & WHEEL'}
              </button>
            </div>

            <div className="cr-section-head">
              <h3>🎨 CABINET ARENA THEMES</h3>
              <span>Customize your shell</span>
            </div>
            <div className="cr-custom-grid" style={{ marginBottom: 12 }}>
              {CABINET_THEMES.map((th) => {
                const owned = progress.ownedThemes.includes(th.id);
                const equipped = progress.equippedTheme === th.id;
                return (
                  <button
                    key={th.id}
                    type="button"
                    className={`cr-part-card ${equipped ? 'equipped' : ''}`}
                    style={{
                      background: `linear-gradient(135deg, ${th.previewFrom}, ${th.previewTo})`,
                      borderColor: equipped ? '#facc15' : 'rgba(255,255,255,0.35)',
                    }}
                    onClick={() => onSelectTheme(th.id)}
                  >
                    <div className="cr-part-name">{th.name}</div>
                    <div className="cr-part-desc">{th.tagline}</div>
                    <div className="cr-part-cta">
                      {equipped
                        ? '✓ ACTIVE'
                        : owned
                          ? 'EQUIP'
                          : th.requiresVip && !progress.isVip
                            ? '👑 VIP'
                            : th.priceGems
                              ? `💎 ${th.priceGems}`
                              : `🪙 ${th.priceCoins}`}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="cr-card-panel">
              <div style={{ fontSize: 12, fontWeight: 900, color: '#fef08a', marginBottom: 6 }}>
                📊 COMMANDER CAREER STATS
              </div>
              <div className="cr-custom-grid">
                <div className="cr-stat-line">
                  <span>🏆 Total Wins</span>
                  <strong>{progress.totalWins}</strong>
                </div>
                <div className="cr-stat-line">
                  <span>⭐ Levels Cleared</span>
                  <strong>
                    {totalCompleted}/{TOTAL_ARCADE_LEVELS}
                  </strong>
                </div>
                <div className="cr-stat-line">
                  <span>🎰 Spins &amp; Crates</span>
                  <strong>{progress.totalSpins + progress.totalCratesOpened}</strong>
                </div>
                <div className="cr-stat-line">
                  <span>⚡ Hero Power</span>
                  <strong>{heroCustom.powerRating}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Chunky Clash Royale 5-Tab Bottom Navigation Dock */}
      <nav className="cr-bottom-nav" aria-label="Main arcade navigation">
        {[
          { idx: 0, icon: '🛒', label: 'SHOP', badge: !progress.dailyChestClaimed ? 1 : 0 },
          { idx: 1, icon: '🛡️', label: 'HERO', badge: 0 },
          { idx: 2, icon: '⚔️', label: 'BATTLE', badge: readyChestsCount },
          { idx: 3, icon: '🏆', label: 'PASS', badge: claimableTrophiesCount + claimableAchCount },
          { idx: 4, icon: '🎰', label: 'EVENTS', badge: hasFreeSpinToday ? 1 : shopBadgeCount > 0 ? 0 : 0 },
        ].map((tab) => (
          <button
            key={tab.idx}
            type="button"
            className={`cr-nav-tab ${activeTab === tab.idx ? 'active' : ''}`}
            onClick={() => switchTab(tab.idx)}
            aria-current={activeTab === tab.idx ? 'page' : undefined}
          >
            <span className="cr-nav-ic">{tab.icon}</span>
            <span>{tab.label}</span>
            {tab.badge > 0 && <span className="cr-nav-pip">{tab.badge}</span>}
          </button>
        ))}
      </nav>
    </div>
  );
};
