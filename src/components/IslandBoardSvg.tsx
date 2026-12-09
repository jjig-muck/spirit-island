import React, { useState } from 'react';
import { BOARDS, TERRAIN_META } from '../data/boards';
import { SPIRITS } from '../data/spirits';
import {
  formatLandRef,
  getEffectiveDefend,
  getSpiritPresence,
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

  const isTargetingMode =
    state.pendingInteraction?.type === 'select_power_target' ||
    state.pendingInteraction?.type === 'select_presence_land';

  const viewBox = !isTwoBoards
    ? '0 0 1200 803'
    : boardView === 'left'
      ? '0 0 1200 803'
      : boardView === 'right'
        ? '700 27 1200 803'
        : '0 0 1900 830';

  // 각 구역에 올릴 공식 아이콘 토큰 목록
  const renderLandTokens = (land: LandState) => {
    const defend = getEffectiveDefend(land, state.spirits);
    const items: {
      img?: string;
      emoji?: string;
      count: number;
      sacred?: boolean;
      bg: string;
      title: string;
    }[] = [];

    for (const sp of state.spirits) {
      const cnt = getSpiritPresence(land, sp.id);
      if (cnt > 0) {
        const sacred = isSacredSite(land, sp.id);
        const def = SPIRITS[sp.id];
        items.push({
          img: def.diskImage,
          sacred,
          count: cnt,
          bg: 'rgba(15, 23, 42, 0.85)',
          title: `${def.name} ${sacred ? '성지' : '현신'} ${cnt}개`,
        });
      }
    }

    if (land.dahan.length > 0) {
      items.push({
        img: './assets/icons/dahan.png',
        count: land.dahan.length,
        bg: 'rgba(120, 53, 15, 0.88)',
        title: `다한 ${land.dahan.length}명 (체력2/반격2)`,
      });
    }
    if (land.cities.length > 0) {
      items.push({
        img: './assets/icons/city.png',
        count: land.cities.length,
        bg: 'rgba(153, 27, 27, 0.9)',
        title: `도시 ${land.cities.length}개 (체력3/공격3)`,
      });
    }
    if (land.towns.length > 0) {
      items.push({
        img: './assets/icons/town.png',
        count: land.towns.length,
        bg: 'rgba(194, 65, 12, 0.9)',
        title: `마을 ${land.towns.length}개 (체력2/공격2)`,
      });
    }
    if (land.explorers.length > 0) {
      items.push({
        img: './assets/icons/explorer.png',
        count: land.explorers.length,
        bg: 'rgba(180, 83, 9, 0.9)',
        title: `탐험가 ${land.explorers.length}명 (체력1/공격1)`,
      });
    }
    if (land.blight > 0) {
      items.push({
        img: './assets/icons/blight.png',
        count: land.blight,
        bg: 'rgba(24, 24, 27, 0.92)',
        title: `황폐 ${land.blight}개`,
      });
    }
    if (land.beasts > 0) {
      items.push({
        img: './assets/icons/beasts.png',
        count: land.beasts,
        bg: 'rgba(146, 64, 14, 0.9)',
        title: `야수 ${land.beasts}`,
      });
    }
    if (land.wilds > 0) {
      items.push({
        img: './assets/icons/wilds.png',
        count: land.wilds,
        bg: 'rgba(21, 128, 61, 0.9)',
        title: `덤불 ${land.wilds} (탐험 저지)`,
      });
    }
    if (land.disease > 0) {
      items.push({
        img: './assets/icons/disease.png',
        count: land.disease,
        bg: 'rgba(77, 124, 15, 0.9)',
        title: `질병 ${land.disease} (건설 저지)`,
      });
    }
    if (land.strife > 0) {
      items.push({
        img: './assets/icons/strife.png',
        count: land.strife,
        bg: 'rgba(3, 105, 161, 0.9)',
        title: `투쟁 ${land.strife} (약탈 공격 무효)`,
      });
    }
    if (defend > 0) {
      items.push({
        emoji: '🛡️',
        count: defend,
        bg: 'rgba(15, 118, 110, 0.92)',
        title: `방어 ${defend}`,
      });
    }

    return items;
  };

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

      <svg
        viewBox={viewBox}
        className="real-island-svg"
        style={{
          width: '100%',
          height: 'auto',
          borderRadius: '14px',
          border: '1px solid rgba(148,163,184,0.28)',
          background:
            'radial-gradient(circle at 35% 45%, #164e63 0%, #0c354b 55%, #071e2b 100%)',
          boxShadow: 'inset 0 0 50px rgba(0,0,0,0.6)',
          display: 'block',
          overflow: 'hidden',
        }}
      >
        {/* Layer 1: 실물 섬 보드 PNG 타일 */}
        {!isTwoBoards ? (
          <image
            href={BOARDS[state.boardId].image}
            x="0"
            y="0"
            width="1200"
            height="803"
            preserveAspectRatio="none"
          />
        ) : (
          <>
            <image
              href={BOARDS[state.boardIds[0]].image}
              x="0"
              y="0"
              width="1200"
              height="803"
              preserveAspectRatio="none"
            />
            <image
              href={BOARDS[state.boardIds[1]].image}
              x="0"
              y="0"
              width="1200"
              height="803"
              preserveAspectRatio="none"
              transform="translate(700, 27) rotate(180, 600, 401.5)"
            />
          </>
        )}

        {/* Layer 2: 포커스된 구역과 인접 구역 연결선 */}
        <g style={{ pointerEvents: 'none' }}>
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
        </g>

        {/* Layer 3: 구역 히트 영역 + 번호/예고 배지 + 공식 말/토큰 클러스터 */}
        <g>
          {state.lands.map((land) => {
            const meta = TERRAIN_META[land.terrain];
            const isValid = validLandIds.includes(land.id);
            const isSelected = selectedLandId === land.id;
            const isHovered = hoveredLandId === land.id;
            const isAdjToFocus = focusLand?.adjacentIds.includes(land.id) ?? false;

            const willRavage = state.ravageSlot
              ? matchesInvaderCard(land, state.ravageSlot)
              : false;
            const willBuild = state.buildSlot
              ? matchesInvaderCard(land, state.buildSlot)
              : false;

            const tokens = renderLandTokens(land);

            let ringStroke = 'transparent';
            let ringFill = 'rgba(15, 23, 42, 0.01)';
            let ringDash: string | undefined = undefined;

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

            return (
              <g
                key={`land_${land.id}`}
                transform={`translate(${land.center.x}, ${land.center.y})`}
                onClick={() => {
                  if (!isTargetingMode || isValid) {
                    onSelectLand(land.id);
                  }
                }}
                onMouseEnter={() => setHoveredLandId(land.id)}
                onMouseLeave={() => setHoveredLandId(null)}
                style={{
                  cursor: isTargetingMode ? (isValid ? 'pointer' : 'not-allowed') : 'pointer',
                  opacity: isTargetingMode && !isValid ? 0.52 : 1,
                }}
              >
                {/* 클릭 및 하이라이트 영역 */}
                <circle
                  cx="0"
                  cy="4"
                  r="88"
                  fill={ringFill}
                  stroke={ringStroke}
                  strokeWidth="5"
                  strokeDasharray={ringDash}
                />

                {/* 구역 이름표 + 약탈/건설/차단 배지 (iOS Safari 호환 순수 SVG 렌더링) */}
                {(() => {
                  const landLabel = `${land.shortLabel}·${meta.short}${land.isCoastal ? '🌊' : ''}`;
                  const labelW = Math.max(82, landLabel.length * 14 + 26);
                  const statusBadges: { text: string; bg: string }[] = [];
                  if (willRavage) statusBadges.push({ text: '🔥약탈', bg: '#dc2626' });
                  if (willBuild) statusBadges.push({ text: '🔨건설', bg: '#ea580c' });
                  if (land.skipInvaderActions) {
                    statusBadges.push({ text: '🚫차단', bg: '#0284c7' });
                  }

                  const badgeW = 66;
                  const gap = 5;
                  const totalW =
                    labelW +
                    (statusBadges.length > 0
                      ? statusBadges.length * (badgeW + gap)
                      : 0);
                  let curX = -totalW / 2;

                  return (
                    <g style={{ pointerEvents: 'none' }}>
                      <rect
                        x={curX}
                        y={-72}
                        width={labelW}
                        height={32}
                        rx={16}
                        fill="rgba(15, 23, 42, 0.9)"
                        stroke={land.isCoastal ? '#38bdf8' : 'rgba(255,255,255,0.34)'}
                        strokeWidth={land.isCoastal ? 2 : 1.5}
                      />
                      <text
                        x={curX + labelW / 2}
                        y={-55.5}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="#f8fafc"
                        fontSize="17"
                        fontWeight="800"
                      >
                        {landLabel}
                      </text>
                      {statusBadges.map((b, bIdx) => {
                        curX += (bIdx === 0 ? labelW : badgeW) + gap;
                        return (
                          <g key={`sb-${bIdx}`}>
                            <rect
                              x={curX}
                              y={-70}
                              width={badgeW}
                              height={28}
                              rx={8}
                              fill={b.bg}
                            />
                            <text
                              x={curX + badgeW / 2}
                              y={-55.5}
                              textAnchor="middle"
                              dominantBaseline="central"
                              fill="#ffffff"
                              fontSize="14.5"
                              fontWeight="800"
                            >
                              {b.text}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  );
                })()}

                {/* 공식 말·토큰 아이콘 클러스터 (iOS Safari 호환 순수 SVG 렌더링) */}
                {(() => {
                  const maxPerRow = 3;
                  const gapX = 6;
                  const pillH = 32;
                  const rows: typeof tokens[] = [];
                  for (let i = 0; i < tokens.length; i += maxPerRow) {
                    rows.push(tokens.slice(i, i + maxPerRow));
                  }

                  return (
                    <g style={{ pointerEvents: 'none' }}>
                      {rows.map((row, rowIdx) => {
                        const rowWidths = row.map((t) => (t.count >= 10 ? 68 : 62));
                        const totalRowW =
                          rowWidths.reduce((acc, w) => acc + w, 0) +
                          Math.max(0, row.length - 1) * gapX;
                        let px = -totalRowW / 2;
                        const py = -28 + rowIdx * 38;

                        return (
                          <g key={`trow-${rowIdx}`}>
                            {row.map((t, idx) => {
                              const pillW = rowWidths[idx];
                              const xPos = px;
                              px += pillW + gapX;
                              return (
                                <g key={`tok-${rowIdx}-${idx}`}>
                                  <title>{t.title}</title>
                                  <rect
                                    x={xPos}
                                    y={py}
                                    width={pillW}
                                    height={pillH}
                                    rx={16}
                                    fill={t.bg}
                                    stroke={
                                      t.sacred ? '#facc15' : 'rgba(255,255,255,0.42)'
                                    }
                                    strokeWidth={t.sacred ? 2.5 : 1.5}
                                  />
                                  {t.img ? (
                                    <>
                                      <image
                                        href={t.img}
                                        x={xPos + 8}
                                        y={py + 4}
                                        width="24"
                                        height="24"
                                        preserveAspectRatio="xMidYMid meet"
                                      />
                                      {t.sacred && (
                                        <image
                                          href="./assets/icons/sacred_site.png"
                                          x={xPos + 20}
                                          y={py + 15}
                                          width="14"
                                          height="14"
                                          preserveAspectRatio="xMidYMid meet"
                                        />
                                      )}
                                    </>
                                  ) : (
                                    <text
                                      x={xPos + 20}
                                      y={py + 17}
                                      textAnchor="middle"
                                      dominantBaseline="central"
                                      fontSize="17"
                                    >
                                      {t.emoji}
                                    </text>
                                  )}
                                  <text
                                    x={xPos + pillW - 15}
                                    y={py + 17}
                                    textAnchor="middle"
                                    dominantBaseline="central"
                                    fill="#ffffff"
                                    fontSize="17"
                                    fontWeight="800"
                                  >
                                    {t.count}
                                  </text>
                                </g>
                              );
                            })}
                          </g>
                        );
                      })}
                    </g>
                  );
                })()}
              </g>
            );
          })}
        </g>

        {/* Layer 5: 실시간 행동·토큰·정령 능력 VFX 오버레이 */}
        {vfxBurst && (
          <g key={vfxBurst.id} style={{ pointerEvents: 'none' }}>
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
                const cast = vfxBurst.spiritCast;
                const color = SPIRITS[cast.spiritId].themeColor;
                return (
                  <g
                    key={`cast-${tid}`}
                    transform={`translate(${land.center.x}, ${land.center.y})`}
                  >
                    <circle
                      cx="0"
                      cy="0"
                      r="74"
                      fill="none"
                      stroke={color}
                      strokeWidth="7"
                      className="svg-vfx-ring"
                    />
                    <g className="svg-vfx-float">
                      <rect
                        x="-96"
                        y="-108"
                        width="192"
                        height="30"
                        rx="15"
                        fill="rgba(15, 23, 42, 0.94)"
                        stroke={color}
                        strokeWidth="2.5"
                      />
                      <text
                        x="0"
                        y="-88"
                        textAnchor="middle"
                        fill="#f8fafc"
                        fontSize="14"
                        fontWeight="800"
                      >
                        {cast.speed === 'fast' ? '⚡' : '🐢'} {cast.powerName}
                      </text>
                    </g>
                  </g>
                );
              })}

            {vfxBurst.pulses.map((pulse, idx) => {
              const land = state.lands.find((l) => l.id === pulse.landId);
              if (!land) return null;
              const stackY =
                vfxBurst.pulses
                  .slice(0, idx)
                  .filter((p) => p.landId === pulse.landId).length * 28;
              return (
                <g
                  key={`pulse-${idx}`}
                  transform={`translate(${land.center.x}, ${land.center.y})`}
                >
                  <circle
                    cx="0"
                    cy="0"
                    r="64"
                    fill="none"
                    stroke={pulse.color}
                    strokeWidth="6"
                    className="svg-vfx-ring"
                  />
                  <g className="svg-vfx-float">
                    <rect
                      x="-74"
                      y={-52 - stackY}
                      width="148"
                      height="26"
                      rx="13"
                      fill="rgba(9, 17, 31, 0.94)"
                      stroke={pulse.color}
                      strokeWidth="2"
                    />
                    <text
                      x="0"
                      y={-35 - stackY}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="13.5"
                      fontWeight="800"
                    >
                      {pulse.label}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        )}
      </svg>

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
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <LegendItem icon="./assets/icons/explorer.png" label="탐험가(1)" />
            <LegendItem icon="./assets/icons/town.png" label="마을(2)" />
            <LegendItem icon="./assets/icons/city.png" label="도시(3)" />
            <LegendItem icon="./assets/icons/dahan.png" label="다한(2)" />
            <LegendItem icon="./assets/icons/blight.png" label="황폐" />
            <LegendItem icon="./assets/icons/beasts.png" label="야수" />
            <LegendItem icon="./assets/icons/wilds.png" label="덤불(탐험저지)" />
            <LegendItem icon="./assets/icons/disease.png" label="질병(건설저지)" />
            <LegendItem icon="./assets/icons/strife.png" label="투쟁(공격무효)" />
          </div>
        </div>
      )}
    </div>
  );
};

const LegendItem: React.FC<{ icon: string; label: string }> = ({ icon, label }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
    <img src={icon} alt={label} style={{ width: '16px', height: '16px', objectFit: 'contain' }} />
    <span>{label}</span>
  </span>
);
