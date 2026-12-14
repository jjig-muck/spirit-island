import React, { useState } from 'react';
import { BOARDS, OCEAN_CENTER, TERRAIN_META } from '../data/boards';
import { SPIRITS } from '../data/spirits';
import {
  formatLandRef,
  getEffectiveDefend,
  getSpiritPresence,
  isMapTargetingInteraction,
  isSacredSite,
  matchesInvaderCard,
} from '../engine/helpers';
import type { GameState, LandState } from '../types/game';
import type { BoardVfxBurst } from '../utils/boardEffects';

interface IslandBoardSvgProps {
  state: GameState;
  validLandIds: number[];
  selectedLandId: number | null;
  vfxBurst?: BoardVfxBurst | null;
  onSelectLand: (landId: number) => void;
}

type BoardViewMode = 'all' | 'left' | 'right';

interface RenderedLandToken {
  img?: string;
  invertIcon?: boolean;
  emoji?: string;
  count: number;
  sacred?: boolean;
  bg: string;
  title: string;
}

const LEGEND_ITEMS: { icon: string; label: string; bg: string }[] = [
  { icon: './assets/icons/explorer.png', label: '탐험가(1)', bg: '#b45309' },
  { icon: './assets/icons/town.png', label: '마을(2)', bg: '#c2410c' },
  { icon: './assets/icons/city.png', label: '도시(3)', bg: '#991b1b' },
  { icon: './assets/icons/dahan.png', label: '다한(2)', bg: '#92400e' },
  { icon: './assets/icons/blight.png', label: '황폐', bg: '#6b21a8' },
  { icon: './assets/icons/beasts.png', label: '야수', bg: '#b45309' },
  { icon: './assets/icons/wilds.png', label: '덤불(탐험저지)', bg: '#15803d' },
  { icon: './assets/icons/disease.png', label: '질병(건설저지)', bg: '#4d7c0f' },
  { icon: './assets/icons/strife.png', label: '투쟁(공격무효)', bg: '#0369a1' },
];

export const IslandBoardSvg: React.FC<IslandBoardSvgProps> = ({
  state,
  validLandIds,
  selectedLandId,
  vfxBurst,
  onSelectLand,
}) => {
  const [hoveredLandId, setHoveredLandId] = useState<number | null>(null);
  const [boardView, setBoardView] = useState<BoardViewMode>('all');
  const [showLegend, setShowLegend] = useState(false);

  const isTwoBoards = state.boardIds.length > 1;
  const focusLandId = hoveredLandId ?? selectedLandId;
  const focusLand = state.lands.find((l) => l.id === focusLandId) ?? null;
  const oceanSpirit = state.spirits.find((sp) => sp.id === 'ocean');

  const isTargetingMode = isMapTargetingInteraction(state.pendingInteraction);

  // 뷰포트 좌표 계산 (1보드 또는 확대/전체)
  const vp = !isTwoBoards || boardView === 'left'
    ? { vbX: 0, vbY: 0, vbW: 1200, vbH: 803 }
    : boardView === 'right'
      ? { vbX: 700, vbY: 27, vbW: 1200, vbH: 803 }
      : { vbX: 0, vbY: 0, vbW: 1900, vbH: 830 };

  const viewBox = `${vp.vbX} ${vp.vbY} ${vp.vbW} ${vp.vbH}`;

  // 각 구역에 올릴 공식 아이콘 토큰 목록
  const renderLandTokens = (land: LandState): RenderedLandToken[] => {
    const defend = getEffectiveDefend(land, state.spirits);
    const items: RenderedLandToken[] = [];

    for (const sp of state.spirits) {
      const cnt = getSpiritPresence(land, sp.id);
      if (cnt > 0) {
        const sacred = isSacredSite(land, sp.id);
        const def = SPIRITS[sp.id];
        items.push({
          img: def.diskImage,
          invertIcon: false,
          sacred,
          count: cnt,
          bg: 'rgba(15, 23, 42, 0.9)',
          title: `${def.name} ${sacred ? '성지' : '현신'} ${cnt}개`,
        });
      }
    }

    if (land.dahan.length > 0) {
      items.push({
        img: './assets/icons/dahan.png',
        invertIcon: true,
        count: land.dahan.length,
        bg: 'rgba(146, 64, 14, 0.92)',
        title: `다한 ${land.dahan.length}명 (체력2/반격2)`,
      });
    }
    if (land.cities.length > 0) {
      items.push({
        img: './assets/icons/city.png',
        invertIcon: true,
        count: land.cities.length,
        bg: 'rgba(153, 27, 27, 0.94)',
        title: `도시 ${land.cities.length}개 (체력3/공격3)`,
      });
    }
    if (land.towns.length > 0) {
      items.push({
        img: './assets/icons/town.png',
        invertIcon: true,
        count: land.towns.length,
        bg: 'rgba(194, 65, 12, 0.94)',
        title: `마을 ${land.towns.length}개 (체력2/공격2)`,
      });
    }
    if (land.explorers.length > 0) {
      items.push({
        img: './assets/icons/explorer.png',
        invertIcon: true,
        count: land.explorers.length,
        bg: 'rgba(180, 83, 9, 0.94)',
        title: `탐험가 ${land.explorers.length}명 (체력1/공격1)`,
      });
    }
    if (land.blight > 0) {
      items.push({
        img: './assets/icons/blight.png',
        invertIcon: true,
        count: land.blight,
        bg: 'rgba(107, 33, 168, 0.94)',
        title: `황폐 ${land.blight}개`,
      });
    }
    if (land.beasts > 0) {
      items.push({
        img: './assets/icons/beasts.png',
        invertIcon: true,
        count: land.beasts,
        bg: 'rgba(146, 64, 14, 0.94)',
        title: `야수 ${land.beasts}`,
      });
    }
    if (land.wilds > 0) {
      items.push({
        img: './assets/icons/wilds.png',
        invertIcon: true,
        count: land.wilds,
        bg: 'rgba(21, 128, 61, 0.94)',
        title: `덤불 ${land.wilds} (탐험 저지)`,
      });
    }
    if (land.disease > 0) {
      items.push({
        img: './assets/icons/disease.png',
        invertIcon: true,
        count: land.disease,
        bg: 'rgba(77, 124, 15, 0.94)',
        title: `질병 ${land.disease} (건설 저지)`,
      });
    }
    if (land.strife > 0) {
      items.push({
        img: './assets/icons/strife.png',
        invertIcon: true,
        count: land.strife,
        bg: 'rgba(3, 105, 161, 0.94)',
        title: `투쟁 ${land.strife} (약탈 공격 무효)`,
      });
    }
    if (defend > 0) {
      items.push({
        emoji: '🛡️',
        count: defend,
        bg: 'rgba(15, 118, 110, 0.94)',
        title: `방어 ${defend}`,
      });
    }

    return items;
  };

  const toPctX = (x: number) => ((x - vp.vbX) / vp.vbW) * 100;
  const toPctY = (y: number) => ((y - vp.vbY) / vp.vbH) * 100;

  return (
    <div className="island-board-wrap">
      {isTwoBoards && (
        <div className="board-view-toolbar">
          <span style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 600 }}>
            🗺️ 실물 보드 보기:
          </span>
          <div className="board-view-segments">
            {(
              [
                { id: 'all', label: `전체 섬 (${state.boardIds.join('+')})` },
                { id: 'left', label: `보드 ${state.boardIds[0]} 확대` },
                { id: 'right', label: `보드 ${state.boardIds[1]} 확대` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => setBoardView(opt.id)}
                className={`view-seg-btn ${boardView === opt.id ? 'active' : ''}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* iOS Safari SVG 좌표 이탈 방지를 위해 이미지·UI는 표준 HTML 레이어로, 선·원만 순수 벡터 SVG로 분리 */}
      <div
        className={`island-board-stage ${isTwoBoards && boardView === 'all' ? 'is-two-boards' : ''}`}
        style={{ aspectRatio: `${vp.vbW} / ${vp.vbH}` }}
      >
        {/* Layer 1: 실물 섬 보드 PNG 타일 (표준 HTML <img>) */}
        {!isTwoBoards ? (
          <img
            src={BOARDS[state.boardId].image}
            alt={`정령섬 보드 ${state.boardId}`}
            className="island-board-img"
            draggable={false}
            style={{
              left: `${toPctX(0)}%`,
              top: `${toPctY(0)}%`,
              width: `${(1200 / vp.vbW) * 100}%`,
              height: `${(803 / vp.vbH) * 100}%`,
            }}
          />
        ) : (
          <>
            <img
              src={BOARDS[state.boardIds[0]].image}
              alt={`정령섬 보드 ${state.boardIds[0]}`}
              className="island-board-img"
              draggable={false}
              style={{
                left: `${toPctX(0)}%`,
                top: `${toPctY(0)}%`,
                width: `${(1200 / vp.vbW) * 100}%`,
                height: `${(803 / vp.vbH) * 100}%`,
              }}
            />
            <img
              src={BOARDS[state.boardIds[1]].image}
              alt={`정령섬 보드 ${state.boardIds[1]}`}
              className="island-board-img"
              draggable={false}
              style={{
                left: `${toPctX(700)}%`,
                top: `${toPctY(27)}%`,
                width: `${(1200 / vp.vbW) * 100}%`,
                height: `${(803 / vp.vbH) * 100}%`,
                transform: 'rotate(180deg)',
              }}
            />
          </>
        )}

        {/* Layer 2: 인접선 · 하이라이트 링 · VFX 궤적 전용 순수 벡터 SVG */}
        <svg
          viewBox={viewBox}
          className="island-vector-overlay"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {/* 포커스 구역 인접 연결선 */}
          {focusLand &&
            focusLand.adjacentIds.map((adjId) => {
              const adj = state.lands.find((l) => l.id === adjId);
              if (!adj) return null;
              return (
                <line
                  key={`adj_${focusLand.id}_${adj.id}`}
                  x1={focusLand.center.x}
                  y1={focusLand.center.y}
                  x2={adj.center.x}
                  y2={adj.center.y}
                  stroke="#fde047"
                  strokeWidth="4.5"
                  strokeDasharray="10 7"
                  opacity="0.88"
                />
              );
            })}

          {/* 구역 선택/타겟/인접 링 */}
          {state.lands.map((land) => {
            const isValid = validLandIds.includes(land.id);
            const isSelected = selectedLandId === land.id;
            const isHovered = hoveredLandId === land.id;
            const isAdjToFocus = focusLand?.adjacentIds.includes(land.id) ?? false;

            let ringStroke = 'transparent';
            let ringFill = 'transparent';
            let ringDash: string | undefined;

            if (isTargetingMode) {
              if (isValid) {
                ringStroke = '#facc15';
                ringFill = 'rgba(250, 204, 21, 0.22)';
                ringDash = '8 5';
              } else {
                ringFill = 'rgba(2, 6, 23, 0.48)';
              }
            } else if (isSelected) {
              ringStroke = '#38bdf8';
              ringFill = 'rgba(56, 189, 248, 0.16)';
            } else if (isAdjToFocus) {
              ringStroke = '#fbbf24';
              ringDash = '6 5';
            } else if (isHovered) {
              ringStroke = 'rgba(255, 255, 255, 0.65)';
              ringFill = 'rgba(255, 255, 255, 0.1)';
            }

            if (ringStroke === 'transparent' && ringFill === 'transparent') {
              return null;
            }

            return (
              <circle
                key={`ring_${land.id}`}
                cx={land.center.x}
                cy={land.center.y + 4}
                r="86"
                fill={ringFill}
                stroke={ringStroke}
                strokeWidth="5"
                strokeDasharray={ringDash}
              />
            );
          })}

          {/* 실시간 VFX 이동 궤적 & 확산 파동 링 */}
          {vfxBurst && (
            <g key={`vec_${vfxBurst.id}`}>
              {vfxBurst.trails.map((trail, idx) => {
                const fromL = state.lands.find((l) => l.id === trail.fromLandId);
                const toL = state.lands.find((l) => l.id === trail.toLandId);
                if (!fromL || !toL) return null;
                const midX = (fromL.center.x + toL.center.x) / 2;
                const midY = (fromL.center.y + toL.center.y) / 2 - 42;
                return (
                  <path
                    key={`trail-${idx}`}
                    d={`M ${fromL.center.x} ${fromL.center.y} Q ${midX} ${midY} ${toL.center.x} ${toL.center.y}`}
                    fill="none"
                    stroke={trail.color}
                    strokeWidth="6"
                    strokeDasharray="12 8"
                    strokeLinecap="round"
                    className="svg-vfx-trail"
                  />
                );
              })}

              {vfxBurst.spiritCast &&
                vfxBurst.spiritCast.targetLandIds.map((tid) => {
                  const land = state.lands.find((l) => l.id === tid);
                  if (!land || !vfxBurst.spiritCast) return null;
                  const color = SPIRITS[vfxBurst.spiritCast.spiritId].themeColor;
                  return (
                    <circle
                      key={`cast-ring-${tid}`}
                      cx={land.center.x}
                      cy={land.center.y}
                      r="74"
                      fill="none"
                      stroke={color}
                      strokeWidth="7"
                      className="svg-vfx-ring"
                    />
                  );
                })}

              {vfxBurst.pulses.map((pulse, idx) => {
                const land = state.lands.find((l) => l.id === pulse.landId);
                if (!land) return null;
                return (
                  <circle
                    key={`pulse-ring-${idx}`}
                    cx={land.center.x}
                    cy={land.center.y}
                    r="64"
                    fill="none"
                    stroke={pulse.color}
                    strokeWidth="6"
                    className="svg-vfx-ring"
                  />
                );
              })}
            </g>
          )}
        </svg>

        {/* Layer 3: 구역 클릭 히트 영역 + 이름표 + 말·토큰 배지 + 바다(Ocean) 공간 */}
        <div className="island-lands-overlay">
          {oceanSpirit &&
            state.boardIds.map((bid, bIdx) => {
              const oceanId = bIdx === 1 ? -2 : -1;
              const center = bIdx === 1 ? OCEAN_CENTER.right : OCEAN_CENTER.single;
              const leftPct = toPctX(center.x);
              const topPct = toPctY(center.y);
              if (leftPct < -8 || leftPct > 108) return null;
              const presCnt = oceanSpirit.oceanPresenceByBoard?.[bid] ?? 0;
              const isValidOcean = validLandIds.includes(oceanId);
              const pool = oceanSpirit.drownHealthPool ?? 0;
              return (
                <button
                  key={`ocean_${bid}`}
                  type="button"
                  data-land-id={oceanId}
                  aria-label={`보드 ${bid} 바다 구역`}
                  aria-disabled={isTargetingMode && !isValidOcean}
                  onClick={() => {
                    if (!isTargetingMode || isValidOcean) {
                      onSelectLand(oceanId);
                    }
                  }}
                  className={`island-ocean-node ${
                    isTargetingMode
                      ? isValidOcean
                        ? 'is-valid-target cand'
                        : 'is-dimmed-target'
                      : ''
                  }`}
                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                >
                  <span className="ocean-badge-title">🌊 바다 ({bid})</span>
                  <div className="ocean-badge-meta">
                    <span className={`land-token-pill ${presCnt >= 2 ? 'sacred' : ''}`} style={{ backgroundColor: 'rgba(15, 23, 42, 0.92)' }}>
                      <img src={SPIRITS.ocean.diskImage} alt="" className="board-token-icon" />
                      <span className="land-token-count">{presCnt}</span>
                    </span>
                    {bIdx === 0 && pool > 0 && (
                      <span className="ocean-pool-chip">💧{pool}/{state.spirits.length}</span>
                    )}
                  </div>
                </button>
              );
            })}

          {state.lands.map((land) => {
            const leftPct = toPctX(land.center.x);
            const topPct = toPctY(land.center.y);
            if (leftPct < -8 || leftPct > 108) return null;

            const meta = TERRAIN_META[land.terrain];
            const isValid = validLandIds.includes(land.id);
            const isSelected = selectedLandId === land.id;

            const willRavage = state.ravageSlot
              ? matchesInvaderCard(land, state.ravageSlot)
              : false;
            const willBuild = state.buildSlot
              ? matchesInvaderCard(land, state.buildSlot)
              : false;

            const tokens = renderLandTokens(land);

            return (
              <button
                key={`land_${land.id}`}
                type="button"
                data-land-id={land.id}
                aria-label={`${formatLandRef(land)} ${meta.label}`}
                aria-disabled={isTargetingMode && !isValid}
                onClick={() => {
                  if (!isTargetingMode || isValid) {
                    onSelectLand(land.id);
                  }
                }}
                onMouseEnter={() => setHoveredLandId(land.id)}
                onMouseLeave={() => setHoveredLandId(null)}
                className={`island-land-node ${
                  isTargetingMode
                    ? isValid
                      ? 'is-valid-target cand'
                      : 'is-dimmed-target'
                    : isSelected
                      ? 'is-selected'
                      : ''
                }`}
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                }}
              >
                <div className="land-label-row">
                  <span className={`land-name-pill ${land.isCoastal ? 'coastal' : ''}`}>
                    {land.shortLabel}·{meta.short}
                    {land.isCoastal ? '🌊' : ''}
                  </span>
                  {willRavage && <span className="land-status-pill ravage">🔥약탈</span>}
                  {willBuild && <span className="land-status-pill build">🔨건설</span>}
                  {land.skipInvaderActions && (
                    <span className="land-status-pill blocked">🚫차단</span>
                  )}
                </div>

                {tokens.length > 0 && (
                  <div className="land-tokens-grid">
                    {tokens.map((t, idx) => (
                      <span
                        key={idx}
                        title={t.title}
                        className={`land-token-pill ${t.sacred ? 'sacred' : ''}`}
                        style={{ backgroundColor: t.bg }}
                      >
                        {t.img ? (
                          <span className="land-token-icon-wrap">
                            <img
                              src={t.img}
                              alt=""
                              className={`board-token-icon ${t.invertIcon ? 'is-inverted' : ''}`}
                            />
                            {t.sacred && (
                              <img
                                src="./assets/icons/sacred_site.png"
                                alt="성지"
                                className="board-sacred-mark"
                              />
                            )}
                          </span>
                        ) : (
                          <span>{t.emoji}</span>
                        )}
                        <span className="land-token-count">{t.count}</span>
                      </span>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Layer 4: 실시간 행동·토큰·정령 능력 VFX 떠오르는 텍스트 배지 */}
        {vfxBurst && (
          <div key={`vfx_html_${vfxBurst.id}`} className="island-vfx-layer">
            {vfxBurst.spiritCast &&
              vfxBurst.spiritCast.targetLandIds.map((tid) => {
                const land = state.lands.find((l) => l.id === tid);
                if (!land || !vfxBurst.spiritCast) return null;
                const cast = vfxBurst.spiritCast;
                const leftPct = toPctX(land.center.x);
                const topPct = toPctY(land.center.y);
                if (leftPct < -8 || leftPct > 108) return null;
                const color = SPIRITS[cast.spiritId].themeColor;
                return (
                  <div
                    key={`cast_badge_${tid}`}
                    className="land-vfx-anchor"
                    style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                  >
                    <div
                      className="land-vfx-badge svg-vfx-float is-cast"
                      style={{ borderColor: color }}
                    >
                      {cast.speed === 'fast' ? '⚡' : '🐢'} {cast.powerName}
                    </div>
                  </div>
                );
              })}

            {vfxBurst.pulses.map((pulse, idx) => {
              const land = state.lands.find((l) => l.id === pulse.landId);
              if (!land) return null;
              const leftPct = toPctX(land.center.x);
              const topPct = toPctY(land.center.y);
              if (leftPct < -8 || leftPct > 108) return null;
              const stackIdx = vfxBurst.pulses
                .slice(0, idx)
                .filter((p) => p.landId === pulse.landId).length;
              return (
                <div
                  key={`pulse_badge_${idx}`}
                  className="land-vfx-anchor"
                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                >
                  <div
                    className="land-vfx-badge svg-vfx-float"
                    style={{
                      borderColor: pulse.color,
                      marginTop: `${-stackIdx * 24}px`,
                    }}
                  >
                    {pulse.label}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 하단 1줄 구역 정보 + 아이콘 안내 */}
      <div className="board-footer-bar">
        {focusLand ? (
          <span>
            <strong style={{ color: '#fde047' }}>
              {formatLandRef(focusLand)} {TERRAIN_META[focusLand.terrain].label}
              {focusLand.isCoastal ? '(해안)' : '(내륙)'}
            </strong>
            {' · '}인접:{' '}
            {focusLand.adjacentIds
              .map((id) => {
                const adj = state.lands.find((l) => l.id === id);
                return adj ? adj.shortLabel : id;
              })
              .join(', ')}
            {' · '}공격{' '}
            {focusLand.explorers.length +
              focusLand.towns.length * 2 +
              focusLand.cities.length * 3}{' '}
            vs 방어 {getEffectiveDefend(focusLand, state.spirits)}
          </span>
        ) : (
          <span>💡 실물 보드 구역을 탭하면 인접 구역과 전투 수치가 표시됩니다.</span>
        )}
        <button
          onClick={() => setShowLegend((v) => !v)}
          className="tip-toggle-btn"
        >
          {showLegend ? '아이콘 닫기' : '? 말/토큰 안내'}
        </button>
      </div>

      {showLegend && (
        <div className="board-legend-drawer">
          <div className="legend-chips-grid">
            {LEGEND_ITEMS.map((item) => (
              <LegendItem
                key={item.label}
                icon={item.icon}
                label={item.label}
                bg={item.bg}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const LegendItem: React.FC<{ icon: string; label: string; bg: string }> = ({
  icon,
  label,
  bg,
}) => (
  <span className="legend-chip">
    <span className="legend-icon-badge" style={{ backgroundColor: bg }}>
      <img src={icon} alt={label} className="legend-icon-img" />
    </span>
    <span>{label}</span>
  </span>
);
