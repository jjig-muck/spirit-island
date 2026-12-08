import React, { useState } from 'react';
import { TERRAIN_META } from '../data/boards';
import { SPIRITS } from '../data/spirits';
import {
  formatLandRef,
  getEffectiveDefend,
  getSpiritPresence,
  isSacredSite,
  matchesInvaderCard,
} from '../engine/helpers';
import type { GameState, LandState } from '../types/game';

interface IslandBoardSvgProps {
  state: GameState;
  validLandIds: number[];
  selectedLandId: number | null;
  onSelectLand: (landId: number) => void;
}

type BoardViewMode = 'all' | 'A' | 'B';

export const IslandBoardSvg: React.FC<IslandBoardSvgProps> = ({
  state,
  validLandIds,
  selectedLandId,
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
    ? '0 0 600 455'
    : boardView === 'A'
      ? '0 378 600 462'
      : boardView === 'B'
        ? '0 0 600 462'
        : '0 0 600 840';

  const renderLandTokens = (land: LandState) => {
    const defend = getEffectiveDefend(land, state.spirits);
    const items: { icon: string; count: number | string; bg: string; title: string }[] = [];

    // 참여 정령별로 현신 배지 분리 표시
    for (const sp of state.spirits) {
      const cnt = getSpiritPresence(land, sp.id);
      if (cnt > 0) {
        const sacred = isSacredSite(land, sp.id);
        const def = SPIRITS[sp.id];
        items.push({
          icon: sacred ? '✨' : '🔵',
          count: cnt,
          bg: def.themeColor,
          title: `${def.name} ${sacred ? '성지' : '현신'} ${cnt}개`,
        });
      }
    }

    if (land.dahan.length > 0) {
      items.push({ icon: '🛖', count: land.dahan.length, bg: '#92400e', title: `다한 ${land.dahan.length}명` });
    }
    if (land.cities.length > 0) {
      items.push({ icon: '🏰', count: land.cities.length, bg: '#dc2626', title: `도시 ${land.cities.length}개` });
    }
    if (land.towns.length > 0) {
      items.push({ icon: '🏠', count: land.towns.length, bg: '#ea580c', title: `마을 ${land.towns.length}개` });
    }
    if (land.explorers.length > 0) {
      items.push({ icon: '👤', count: land.explorers.length, bg: '#d97706', title: `탐험가 ${land.explorers.length}명` });
    }
    if (land.blight > 0) {
      items.push({ icon: '☢️', count: land.blight, bg: '#18181b', title: `황폐 ${land.blight}개` });
    }
    if (land.beasts > 0) {
      items.push({ icon: '🐾', count: land.beasts, bg: '#b45309', title: `야수 ${land.beasts}` });
    }
    if (land.wilds > 0) {
      items.push({ icon: '🌿', count: land.wilds, bg: '#15803d', title: `덤불 ${land.wilds}` });
    }
    if (land.disease > 0) {
      items.push({ icon: '🦠', count: land.disease, bg: '#65a30d', title: `질병 ${land.disease}` });
    }
    if (land.strife > 0) {
      items.push({ icon: '⚔️', count: land.strife, bg: '#0284c7', title: `투쟁 ${land.strife}` });
    }
    if (defend > 0) {
      items.push({ icon: '🛡️', count: defend, bg: '#0f766e', title: `방어 ${defend}` });
    }

    return items;
  };

  return (
    <div className="island-board-wrap">
      {/* 2보드 투핸드일 때 확대 뷰 전환 바 */}
      {isTwoBoards && (
        <div className="board-view-toolbar">
          <span style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 600 }}>
            🗺️ 지도 보기:
          </span>
          <div className="board-view-segments">
            {(
              [
                { id: 'all', label: '전체 섬 (A+B)' },
                { id: 'A', label: '보드 A 확대' },
                { id: 'B', label: '보드 B 확대' },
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
        style={{
          width: '100%',
          height: 'auto',
          borderRadius: '14px',
          border: '1px solid rgba(148,163,184,0.25)',
          background: 'linear-gradient(180deg, #0c3954 0%, #162b38 50%, #0c3954 100%)',
          boxShadow: 'inset 0 0 40px rgba(0,0,0,0.45)',
          display: 'block',
        }}
      >
        {/* 해양 배경 */}
        {!isTwoBoards ? (
          <>
            <path
              d="M 0,388 Q 150,375 300,390 T 600,386 L 600,455 L 0,455 Z"
              fill="#0a4a6e"
              opacity="0.92"
            />
            <text x="300" y="428" textAnchor="middle" fill="#bae6fd" fontSize="13.5" fontWeight="600" opacity="0.88">
              🌊 해양 (Ocean) — 1·2·3번 구역은 해안가입니다
            </text>
          </>
        ) : (
          <>
            {/* 북쪽 바다 (보드 B 해안) */}
            <path
              d="M 0,0 L 600,0 L 600,74 Q 450,86 300,72 T 0,76 Z"
              fill="#0a4a6e"
              opacity="0.92"
            />
            <text x="300" y="34" textAnchor="middle" fill="#bae6fd" fontSize="13" fontWeight="600" opacity="0.9">
              🌊 북쪽 해양 — 보드 B 해안 (B1 · B2 · B3)
            </text>
            {/* 남쪽 바다 (보드 A 해안) */}
            <path
              d="M 0,766 Q 150,754 300,768 T 600,764 L 600,840 L 0,840 Z"
              fill="#0a4a6e"
              opacity="0.92"
            />
            <text x="300" y="808" textAnchor="middle" fill="#bae6fd" fontSize="13" fontWeight="600" opacity="0.9">
              🌊 남쪽 해양 — 보드 A 해안 (A1 · A2 · A3)
            </text>
          </>
        )}

        {/* Layer 1: 모든 구역 지형 폴리곤 */}
        <g>
          {state.lands.map((land) => {
            const meta = TERRAIN_META[land.terrain];
            const isValid = validLandIds.includes(land.id);
            const isSelected = selectedLandId === land.id;
            const isHovered = hoveredLandId === land.id;
            const isAdjToFocus = focusLand?.adjacentIds.includes(land.id) ?? false;

            let strokeColor = meta.stroke;
            let strokeWidth = 2.5;
            let opacity = 1;

            if (isTargetingMode) {
              if (isValid) {
                strokeColor = '#facc15';
                strokeWidth = 4;
              } else {
                opacity = 0.42;
              }
            } else if (isSelected) {
              strokeColor = '#38bdf8';
              strokeWidth = 4;
            } else if (isAdjToFocus) {
              strokeColor = '#fbbf24';
              strokeWidth = 3;
            }

            return (
              <path
                key={`poly_${land.id}`}
                d={land.svgPath}
                fill={meta.fill}
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                onClick={() => {
                  if (!isTargetingMode || isValid) {
                    onSelectLand(land.id);
                  }
                }}
                onMouseEnter={() => setHoveredLandId(land.id)}
                onMouseLeave={() => setHoveredLandId(null)}
                style={{
                  cursor: isTargetingMode ? (isValid ? 'pointer' : 'not-allowed') : 'pointer',
                  opacity,
                  filter:
                    isHovered || isSelected || (isTargetingMode && isValid)
                      ? 'brightness(1.16)'
                      : 'brightness(0.95)',
                  transition: 'opacity 0.15s ease',
                }}
              />
            );
          })}
        </g>

        {/* 투핸드 보드 경계선 표시 */}
        {isTwoBoards && (
          <line
            x1="36"
            y1="420"
            x2="564"
            y2="420"
            stroke="#e2e8f0"
            strokeWidth="2"
            strokeDasharray="8 5"
            opacity="0.55"
            style={{ pointerEvents: 'none' }}
          />
        )}

        {/* Layer 2: 포커스(호버 또는 탭 선택) 구역과 인접 구역 연결선 */}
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
                  strokeWidth="2.2"
                  strokeDasharray="5 4"
                  opacity="0.75"
                />
              );
            })}
        </g>

        {/* Layer 3: 모든 구역 라벨 + 예고 태그 + 말/토큰 칩 (최상단 렌더링으로 잘림 완전 방지) */}
        <g style={{ pointerEvents: 'none' }}>
          {state.lands.map((land) => {
            const meta = TERRAIN_META[land.terrain];
            const willRavage = state.ravageSlot
              ? matchesInvaderCard(land, state.ravageSlot)
              : false;
            const willBuild = state.buildSlot
              ? matchesInvaderCard(land, state.buildSlot)
              : false;
            const tokens = renderLandTokens(land);

            return (
              <g key={`ui_${land.id}`} transform={`translate(${land.center.x}, ${land.center.y})`}>
                {/* 구역 이름표 + 약탈/건설 통합 미니 배지 */}
                <foreignObject x="-72" y="-36" width="144" height="24">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                      gap: '3px',
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '2px',
                        padding: '1px 7px',
                        borderRadius: '999px',
                        fontSize: '11px',
                        fontWeight: 700,
                        background: 'rgba(15, 23, 42, 0.85)',
                        color: '#f8fafc',
                        border: land.isCoastal
                          ? '1px solid #38bdf8'
                          : '1px solid rgba(255,255,255,0.22)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {land.shortLabel}. {meta.label}
                      {land.isCoastal ? '🌊' : ''}
                    </span>
                    {willRavage && (
                      <span
                        style={{
                          padding: '1px 5px',
                          borderRadius: '6px',
                          fontSize: '10px',
                          fontWeight: 800,
                          background: '#b91c1c',
                          color: '#fff',
                        }}
                      >
                        🔥약탈
                      </span>
                    )}
                    {willBuild && (
                      <span
                        style={{
                          padding: '1px 5px',
                          borderRadius: '6px',
                          fontSize: '10px',
                          fontWeight: 800,
                          background: '#c2410c',
                          color: '#fff',
                        }}
                      >
                        🔨건설
                      </span>
                    )}
                    {land.skipInvaderActions && (
                      <span
                        style={{
                          padding: '1px 5px',
                          borderRadius: '6px',
                          fontSize: '10px',
                          fontWeight: 800,
                          background: '#0369a1',
                          color: '#fff',
                        }}
                      >
                        🚫차단
                      </span>
                    )}
                  </div>
                </foreignObject>

                {/* 구역 내 말과 토큰 배지 */}
                <foreignObject x="-66" y="-10" width="132" height="58">
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'center',
                      gap: '3px',
                    }}
                  >
                    {tokens.map((t, idx) => (
                      <span
                        key={idx}
                        title={t.title}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '2px',
                          padding: '1px 5px',
                          borderRadius: '999px',
                          fontSize: '11px',
                          fontWeight: 700,
                          backgroundColor: t.bg,
                          color: '#fff',
                          boxShadow: '0 1px 3px rgba(0,0,0,0.45)',
                          border: '1px solid rgba(255,255,255,0.25)',
                        }}
                      >
                        <span>{t.icon}</span>
                        <span>{t.count}</span>
                      </span>
                    ))}
                  </div>
                </foreignObject>
              </g>
            );
          })}
        </g>
      </svg>

      {/* 하단 1줄 구역 정보 + 접이식 아이콘 안내 */}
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
          <span>💡 구역을 탭하거나 마우스를 올리면 인접 구역과 전투 수치가 표시됩니다.</span>
        )}
        <button
          onClick={() => setShowLegend((v) => !v)}
          className="tip-toggle-btn"
        >
          {showLegend ? '아이콘 닫기' : '? 아이콘 안내'}
        </button>
      </div>

      {showLegend && (
        <div className="board-legend-drawer">
          🔵현신 · ✨성지 · 🛖다한(체력2/반격2) · 👤탐험가(1) · 🏠마을(2) · 🏰도시(3) · ☢️황폐 · 🛡️방어 · 🐾야수 · 🌿덤불(탐험저지) · 🦠질병(건설저지) · ⚔️투쟁(공격무효)
        </div>
      )}
    </div>
  );
};
