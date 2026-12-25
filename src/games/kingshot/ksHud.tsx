import React from 'react';
import type {
  ChoiceOption3D,
  FloatingPopKind,
  HudSkillState,
  HudSnapshot,
  PlotRuntime,
} from './ks3dTypes';
import './ksHud.css';

export interface ProjectedPlotTag {
  id: string;
  x: number;
  y: number;
  label: string;
  sublabel?: string;
  isStronghold?: boolean;
  affordable: boolean;
  maxed: boolean;
  selected: boolean;
  pourProgress: number;
}

export interface ProjectedUnitBar {
  id: string;
  x: number;
  y: number;
  hpPct: number;
  color: string;
  variant: 'rebel' | 'hero' | 'boss';
}

export interface ProjectedPop {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  scale: number;
  opacity: number;
  kind: FloatingPopKind;
}

export interface ProjectedShout {
  x: number;
  y: number;
  icon: string;
  shout: string;
}

export interface JoystickOverlayState {
  active: boolean;
  originX: number;
  originY: number;
  dx: number;
  dy: number;
}

export interface KsHudProps {
  hud: HudSnapshot;
  plotTags: ProjectedPlotTag[];
  unitBars: ProjectedUnitBar[];
  pops: ProjectedPop[];
  shout: ProjectedShout | null;
  joystick: JoystickOverlayState;
  strongholdShieldActive: boolean;
  onToggleEndless: () => void;
  onTriggerEmote: () => void;
  onToggleRally: () => void;
  onToggleZoom: () => void;
  onToggleSpeed: () => void;
  onCallWaveEarly: () => void;
  onTriggerSkill: (skill: 'multiShot' | 'stomp' | 'meteor' | 'aegis') => void;
  onSelectPlotTag: (plotId: string) => void;
  onActionSelectedPlot: () => void;
  onClearSelectedPlot: () => void;
  onSelectModalOption: (optionId: string) => void;
  onDismissModal: () => void;
  onRecoverWebGL: () => void;
}

function formatPlotTitle(plot: PlotRuntime): string {
  if (plot.category === 'tower') {
    if (plot.level === 0 || plot.towerBranch === 'none') return 'Empty Tower Pad';
    const branchMap: Record<string, string> = {
      arrow: 'Arrow Watchtower',
      cannon: 'Cannon Bastion',
      tesla: 'Tesla Spire',
      frost_obelisk: 'Frost Obelisk',
    };
    const specMap: Record<string, string> = {
      musketeer: 'Musketeer',
      ranger: 'Ranger',
      blazing: 'Blazing',
      cryo: 'Cryo',
      storm_coil: 'Storm Coil',
      glacier_spire: 'Glacier Spire',
    };
    const base = branchMap[plot.towerBranch] || 'Tower';
    const spec = plot.towerSpec !== 'none' ? ` • ${specMap[plot.towerSpec] || plot.towerSpec}` : '';
    return `${base} Lv.${plot.level}${spec}`;
  }
  if (plot.category === 'barracks') {
    if (plot.level === 0 || plot.barracksBranch === 'none') return 'Empty Barracks Pad';
    return `${plot.barracksBranch === 'cavalry' ? 'Cavalry' : 'Infantry'} Barracks Lv.${plot.level}`;
  }
  if (plot.category === 'mine') {
    return plot.level === 0 ? 'Gold Mine Vein' : `Gold Mine Lv.${plot.level}`;
  }
  if (plot.category === 'altar') {
    if (plot.level === 0) return 'Ancient Altar Pad';
    const name =
      plot.altarKind === 'frost'
        ? 'Frost Altar'
        : plot.altarKind === 'healing'
          ? 'Healing Altar'
          : 'Flame Altar';
    return `${name} Lv.${plot.level}`;
  }
  return 'Defense Plot';
}

function renderSkillButton(
  keyName: 'multiShot' | 'stomp' | 'meteor' | 'aegis',
  skill: HudSkillState,
  onClick: () => void
) {
  const isActive = (skill.activeTimer ?? 0) > 0;
  const isCooling = skill.unlocked && !isActive && skill.cd > 0.05;
  const cdPct =
    skill.maxCd > 0 ? Math.min(100, Math.max(0, (skill.cd / skill.maxCd) * 100)) : 0;

  let cls = 'ks-skill-btn';
  if (!skill.unlocked) cls += ' locked';
  else if (isActive) cls += ' active';
  else if (skill.ready) cls += ' ready';
  else cls += ' cooling';

  return (
    <button
      key={keyName}
      type="button"
      className={cls}
      disabled={!skill.unlocked || (!skill.ready && !isActive)}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      data-testid={`ks-skill-${keyName}`}
      aria-label={`${skill.label} [${skill.hotkey}]`}
    >
      <span className="ks-skill-key">{skill.hotkey}</span>
      {skill.charges !== undefined && skill.charges > 0 && (
        <span className="ks-skill-charge">×{skill.charges}</span>
      )}
      {isCooling && <div className="ks-skill-cd-mask" style={{ height: `${cdPct}%` }} />}
      <span className="ks-skill-icon">{skill.unlocked ? skill.icon : '🔒'}</span>
      <span className="ks-skill-label">
        {isActive ? `${Math.ceil(skill.activeTimer ?? 0)}s` : skill.label}
      </span>
      {isCooling && <span className="ks-skill-cd-text">{Math.ceil(skill.cd)}s</span>}
    </button>
  );
}

export const KsHud: React.FC<KsHudProps> = ({
  hud,
  plotTags,
  unitBars,
  pops,
  shout,
  joystick,
  strongholdShieldActive,
  onToggleEndless,
  onTriggerEmote,
  onToggleRally,
  onToggleZoom,
  onToggleSpeed,
  onCallWaveEarly,
  onTriggerSkill,
  onSelectPlotTag,
  onActionSelectedPlot,
  onClearSelectedPlot,
  onSelectModalOption,
  onDismissModal,
  onRecoverWebGL,
}) => {
  const baseHpPct = hud.baseMaxHp > 0 ? Math.max(0, Math.min(100, (hud.baseHp / hud.baseMaxHp) * 100)) : 0;
  const baseHpClass = baseHpPct <= 30 ? 'danger' : baseHpPct <= 60 ? 'warn' : '';
  const govHpPct = hud.govMaxHp > 0 ? Math.max(0, Math.min(100, (hud.govHp / hud.govMaxHp) * 100)) : 0;

  const isDecreeModal = hud.modal?.kind === 'royal_decree';
  const modalCanDismiss =
    hud.modal != null &&
    hud.modal.kind !== 'royal_decree' &&
    hud.modal.kind !== 'hero_recruit';
  const modalCols =
    hud.modal && !isDecreeModal && hud.modal.options.length >= 2 ? 'cols-2' : 'cols-1';

  return (
    <div className="ks-hud-root" data-testid="ks-hud-root">
      {/* 1. World-projected 3D-to-2D labels */}
      <div className="ks-world-layer">
        {unitBars.map((bar) => (
          <div
            key={bar.id}
            className={`ks-unit-hp ${bar.variant}`}
            style={{ left: `${bar.x}px`, top: `${bar.y}px` }}
          >
            <div
              className="ks-unit-hp-fill"
              style={{ width: `${Math.max(0, Math.min(100, bar.hpPct * 100))}%`, background: bar.color }}
            />
          </div>
        ))}

        {plotTags.map((tag) => {
          let cls = 'ks-plot-tag';
          if (tag.isStronghold) cls += ' stronghold';
          if (tag.maxed) cls += ' maxed';
          else if (tag.affordable) cls += ' affordable';
          if (tag.selected) cls += ' selected';
          return (
            <button
              key={tag.id}
              type="button"
              className={cls}
              style={{ left: `${tag.x}px`, top: `${tag.y}px` }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectPlotTag(tag.id);
              }}
              data-testid={`ks-plot-tag-${tag.id}`}
            >
              <span className="ks-plot-tag-row">{tag.label}</span>
              {tag.sublabel && <span style={{ fontSize: 8.5, color: '#cbd5e1' }}>{tag.sublabel}</span>}
              {tag.pourProgress > 0.01 && !tag.maxed && (
                <div className="ks-plot-pour-track">
                  <div
                    className="ks-plot-pour-fill"
                    style={{ width: `${Math.min(100, Math.round(tag.pourProgress * 100))}%` }}
                  />
                </div>
              )}
            </button>
          );
        })}

        {pops.map((p) => (
          <div
            key={p.id}
            className={`ks-float-pop ${p.kind}`}
            style={{
              left: `${p.x}px`,
              top: `${p.y}px`,
              color: p.color,
              opacity: p.opacity,
              transform: `translate(-50%, -50%) scale(${p.scale.toFixed(2)})`,
            }}
          >
            {p.text}
          </div>
        ))}

        {shout && (
          <div
            className="ks-shout-bubble"
            style={{ left: `${shout.x}px`, top: `${shout.y}px` }}
          >
            <span>{shout.icon}</span>
            <span>{shout.shout}</span>
          </div>
        )}
      </div>

      {/* 2. Top Stack (strictly at top: 40px so y >= 38px clears .game-badge-float) */}
      <div className="ks-top-stack">
        <div className="ks-top-bar">
          <div className="ks-pill-group">
            <div className="ks-glass-pill ks-gold-pill" data-testid="ks-gold-pill">
              <span>🪙</span>
              <span>{Math.floor(hud.gold)}</span>
            </div>
            <div
              className={`ks-glass-pill ks-base-pill ${strongholdShieldActive ? 'shielded' : ''}`}
              data-testid="ks-base-pill"
            >
              <span>{strongholdShieldActive ? '🛡️' : '🏰'}</span>
              <div className="ks-base-hp-wrap">
                <span className="ks-base-hp-text">
                  Lv.{hud.baseLevel} • {Math.max(0, Math.ceil(hud.baseHp))}
                </span>
                <div className="ks-base-hp-bar">
                  <div
                    className={`ks-base-hp-fill ${baseHpClass}`}
                    style={{ width: `${baseHpPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="ks-pill-group">
            <div className="ks-glass-pill ks-wave-pill" data-testid="ks-wave-pill">
              <span>⚔️</span>
              <span>
                {hud.endlessMode
                  ? `∞ W${hud.endlessWave}`
                  : `W${hud.waveNumber}/${hud.totalWaves}`}
              </span>
            </div>
            <button
              type="button"
              className={`ks-endless-btn ${hud.endlessMode ? 'active' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                onToggleEndless();
              }}
              data-testid="ks-endless-toggle"
              title="Toggle Endless Siege Mode"
            >
              <span>∞</span>
              <span>{hud.endlessMode ? 'ON' : 'ENDLESS'}</span>
            </button>
          </div>
        </div>

        {/* Utility row: Emote [E], Rally [T] | Zoom, Speed */}
        <div className="ks-util-row">
          <div className="ks-pill-group">
            <button
              type="button"
              className={`ks-util-btn ${
                hud.emote.activeTimer > 0
                  ? 'emote-active'
                  : hud.emote.ready
                    ? 'emote-ready'
                    : ''
              }`}
              onClick={(e) => {
                e.stopPropagation();
                onTriggerEmote();
              }}
              data-testid="ks-emote-btn"
              title="Trigger Emote Morale Surge (+25% ATK SPD)"
            >
              <span>{hud.emote.icon}</span>
              <span>
                {hud.emote.activeTimer > 0
                  ? `MORALE ${Math.ceil(hud.emote.activeTimer)}s`
                  : hud.emote.ready
                    ? 'MORALE'
                    : `${Math.ceil(hud.emote.cd)}s`}
              </span>
              <span className="ks-hotkey-chip">E</span>
            </button>

            <button
              type="button"
              className={`ks-util-btn ${
                hud.rallyMode === 'follow' ? 'rally-follow' : 'rally-guard'
              }`}
              onClick={(e) => {
                e.stopPropagation();
                onToggleRally();
              }}
              data-testid="ks-rally-btn"
              title="Toggle Hero & Troop Stance (Guard vs Follow)"
            >
              <span>{hud.rallyMode === 'follow' ? '⚔️' : '🛡️'}</span>
              <span>{hud.rallyMode === 'follow' ? 'FOLLOW' : 'GUARD'}</span>
              <span className="ks-hotkey-chip">T</span>
            </button>
          </div>

          <div className="ks-pill-group">
            <button
              type="button"
              className={`ks-util-btn ${hud.cameraZoom > 1.05 ? 'zoom-in' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                onToggleZoom();
              }}
              data-testid="ks-zoom-btn"
              title="Toggle Camera Zoom"
            >
              <span>🔍</span>
              <span>{hud.cameraZoom > 1.05 ? '1.3×' : '1×'}</span>
            </button>

            <button
              type="button"
              className={`ks-util-btn ${hud.gameSpeed > 1 ? 'speed-fast' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                onToggleSpeed();
              }}
              data-testid="ks-speed-btn"
              title="Cycle Game Speed"
            >
              <span>⚡</span>
              <span>{hud.gameSpeed}×</span>
            </button>
          </div>
        </div>

        {/* Recruited Heroes & Active Royal Decrees */}
        {(hud.recruitedHeroes.length > 0 || hud.activeDecrees.length > 0) && (
          <div className="ks-roster-strip">
            <div className="ks-hero-chips">
              {hud.recruitedHeroes.map((h) => (
                <span
                  key={h.heroId}
                  className={`ks-hero-chip ${h.alive ? '' : 'dead'}`}
                  title={`${h.name} (${Math.round(h.hpPct * 100)}% HP)`}
                >
                  <span className="ks-hero-dot" style={{ background: h.accent }} />
                  <span>{h.name}</span>
                </span>
              ))}
            </div>
            <div className="ks-decree-chips">
              {hud.activeDecrees.slice(0, 5).map((d) => (
                <span key={d.id} className="ks-decree-chip" title={d.name}>
                  <span>{d.icon}</span>
                  {d.stacks > 1 && <span>×{d.stacks}</span>}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Active Boss HP Bar */}
        {hud.activeBoss && (
          <div className="ks-boss-bar-wrap" data-testid="ks-boss-bar">
            <div className="ks-boss-header">
              <span>
                💀 <span className="ks-boss-title">{hud.activeBoss.name}</span> —{' '}
                {hud.activeBoss.title}
              </span>
              <span>
                {Math.max(0, Math.ceil(hud.activeBoss.hp))} / {Math.ceil(hud.activeBoss.maxHp)}
              </span>
            </div>
            <div className="ks-boss-track">
              <div
                className="ks-boss-fill"
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, (hud.activeBoss.hp / Math.max(1, hud.activeBoss.maxHp)) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Between-Wave Call Early + Threat Info */}
        {!hud.inWave && hud.phase === 'playing' && !hud.modal && hud.canCallWaveEarly && (
          <div className="ks-wave-call-wrap">
            <button
              type="button"
              className="ks-call-wave-btn"
              onClick={(e) => {
                e.stopPropagation();
                onCallWaveEarly();
              }}
              data-testid="ks-call-wave-btn"
            >
              <span>⚔️ CALL WAVE {hud.endlessMode ? hud.endlessWave + 1 : hud.waveNumber + 1}</span>
              <span>(+{hud.earlyCallBonus}🪙 • {Math.ceil(hud.betweenWaveTimer)}s)</span>
            </button>
            <div className="ks-threat-row">
              {hud.hasAirborneWarning && <span className="ks-threat-tag air">🦇 AIRBORNE</span>}
              {hud.hasSiegeWarning && <span className="ks-threat-tag siege">💣 SIEGE</span>}
              {hud.threatSummary && !hud.hasAirborneWarning && !hud.hasSiegeWarning && (
                <span className="ks-threat-tag">{hud.threatSummary}</span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 3. Dramatic Event Banner */}
      {hud.bannerTimer > 0 && hud.bannerText && (
        <div className="ks-banner" data-testid="ks-banner">
          {hud.bannerText}
        </div>
      )}

      {/* 4. Virtual Joystick Visual */}
      {joystick.active && (
        <div
          className="ks-joystick-ring"
          style={{ left: `${joystick.originX}px`, top: `${joystick.originY}px` }}
        >
          <div
            className="ks-joystick-knob"
            style={{ transform: `translate(${joystick.dx}px, ${joystick.dy}px)` }}
          />
        </div>
      )}

      {/* 5. Selected Plot Quick Action Card */}
      {hud.selectedPlot && !hud.modal && (
        <div className="ks-selected-card" data-testid="ks-selected-card">
          <div className="ks-selected-info">
            <span className="ks-selected-title">{formatPlotTitle(hud.selectedPlot)}</span>
            <span className="ks-selected-sub">
              {hud.selectedPlot.level >= hud.selectedPlot.maxLevel
                ? 'MAX LEVEL ★'
                : `Stand to pour or tap to ${hud.selectedPlot.level === 0 ? 'build' : 'upgrade'}`}
            </span>
          </div>
          {hud.selectedPlot.level < hud.selectedPlot.maxLevel && (
            <button
              type="button"
              className="ks-selected-action"
              disabled={hud.gold < Math.max(0, hud.selectedPlot.nextCost - hud.selectedPlot.invested)}
              onClick={(e) => {
                e.stopPropagation();
                onActionSelectedPlot();
              }}
              data-testid="ks-selected-action-btn"
            >
              {hud.selectedPlot.level === 0 ? 'BUILD' : 'UPGRADE'} 🪙
              {Math.max(0, hud.selectedPlot.nextCost - hud.selectedPlot.invested)}
            </button>
          )}
          <button
            type="button"
            className="ks-selected-close"
            onClick={(e) => {
              e.stopPropagation();
              onClearSelectedPlot();
            }}
            aria-label="Close plot card"
          >
            ✕
          </button>
        </div>
      )}

      {/* 6. Bottom Dock: Governor Strip + Tactical 4-Skill Bar */}
      <div className="ks-bottom-dock">
        <div className="ks-gov-strip">
          <div className="ks-gov-hp-pill">
            <span>{hud.govAlive ? '👑' : '💀'}</span>
            {hud.govAlive ? (
              <>
                <div className="ks-gov-hp-track">
                  <div className="ks-gov-hp-fill" style={{ width: `${govHpPct}%` }} />
                </div>
                <span>
                  {Math.ceil(hud.govHp)}/{Math.ceil(hud.govMaxHp)}
                </span>
              </>
            ) : (
              <span>Respawn {Math.ceil(hud.govRespawnTimer)}s</span>
            )}
          </div>

          {hud.govBlockedCount > 0 && hud.govAlive && (
            <div className="ks-clump-pill">
              🛡️ TANK CLUMP ×{hud.govBlockedCount}
            </div>
          )}
        </div>

        <div className="ks-skill-bar" data-testid="ks-skill-bar">
          {renderSkillButton('multiShot', hud.skills.multiShot, () =>
            onTriggerSkill('multiShot')
          )}
          {renderSkillButton('stomp', hud.skills.stomp, () => onTriggerSkill('stomp'))}
          {renderSkillButton('meteor', hud.skills.meteor, () => onTriggerSkill('meteor'))}
          {renderSkillButton('aegis', hud.skills.aegis, () => onTriggerSkill('aegis'))}
        </div>
      </div>

      {/* 7. Interactive Choice Modal (4-Tower Picker, Spec, Barracks, Altar, Hero, Dawn Decree) */}
      {hud.modal && (
        <div
          className="ks-modal-backdrop"
          data-testid={`ks-modal-${hud.modal.kind}`}
          onClick={(e) => {
            e.stopPropagation();
            if (modalCanDismiss) onDismissModal();
          }}
        >
          <div
            className={`ks-modal-panel ${isDecreeModal ? 'decree-mode' : ''}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ks-modal-head">
              <div>
                <div className="ks-modal-title">{hud.modal.title}</div>
                <div className="ks-modal-sub">{hud.modal.subtitle}</div>
              </div>
              {modalCanDismiss && (
                <button
                  type="button"
                  className="ks-modal-close"
                  onClick={onDismissModal}
                  aria-label="Close modal"
                >
                  ✕
                </button>
              )}
            </div>

            <div className={`ks-modal-grid ${modalCols}`}>
              {hud.modal.options.map((opt: ChoiceOption3D) => {
                const rarityCls = opt.rarity ? `rarity-${opt.rarity}` : '';
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={opt.disabled}
                    className={`ks-choice-card ${isDecreeModal ? 'decree-card' : ''} ${rarityCls}`}
                    style={{
                      borderColor: isDecreeModal ? undefined : opt.accent,
                    }}
                    onClick={() => onSelectModalOption(opt.id)}
                    data-testid={`ks-modal-opt-${opt.id}`}
                  >
                    {isDecreeModal ? (
                      <>
                        <div className="ks-choice-icon-wrap">{opt.icon}</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="ks-choice-top">
                            <span className="ks-choice-name">{opt.title}</span>
                            {opt.badge && (
                              <span
                                className="ks-choice-badge"
                                style={{ background: opt.accent }}
                              >
                                {opt.badge}
                              </span>
                            )}
                          </div>
                          <div className="ks-choice-desc">{opt.subtitle}</div>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="ks-choice-top">
                          <span style={{ fontSize: 20, lineHeight: 1 }}>{opt.icon}</span>
                          {opt.badge && (
                            <span
                              className="ks-choice-badge"
                              style={{ background: opt.accent }}
                            >
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        <div className="ks-choice-name">{opt.title}</div>
                        <div className="ks-choice-desc">{opt.subtitle}</div>
                        {opt.cost !== undefined && opt.cost > 0 && (
                          <div className="ks-choice-cost">🪙 {opt.cost}</div>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 8. Graceful WebGL Context Loss Recovery */}
      {hud.webglLost && (
        <div className="ks-webgl-lost" data-testid="ks-webgl-lost">
          <div style={{ fontSize: 34 }}>🛡️</div>
          <div style={{ fontSize: 15, fontWeight: 900, color: '#fde047' }}>
            3D Battlefield Context Paused
          </div>
          <div style={{ fontSize: 11.5, color: '#cbd5e1', maxWidth: 260 }}>
            WebGL graphics context was interrupted. Tap below to restore the 3D scene without losing
            your wave!
          </div>
          <button type="button" className="ks-webgl-lost-btn" onClick={onRecoverWebGL}>
            RESTORE 3D VIEW 🔄
          </button>
        </div>
      )}
    </div>
  );
};
