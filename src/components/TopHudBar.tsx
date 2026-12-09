import React, { useState } from 'react';
import { SPIRITS } from '../data/spirits';
import { getCurrentCardPlaysLimit } from '../engine/helpers';
import type { GamePhase, GameState } from '../types/game';
import { useLocalization } from '../hooks/useLocalization';
import { LocalizedBlightCardImg } from './LocalizedSpecialCard';

interface TopHudBarProps {
  state: GameState;
  canUndo: boolean;
  onUndo: () => void;
  onOpenRulebook: () => void;
  onOpenSetup: () => void;
  onSwitchSpirit: (index: number) => void;
  onSwitchTo3D?: () => void;
}

const MAJOR_STAGES: { label: string; phases: GamePhase[] }[] = [
  { label: '1.정령', phases: ['spirit_growth', 'spirit_energy', 'spirit_cards'] },
  { label: '2.빠름', phases: ['fast_powers'] },
  {
    label: '3.침략',
    phases: [
      'invader_blighted',
      'invader_event',
      'invader_fear',
      'invader_ravage',
      'invader_build',
      'invader_explore',
      'invader_advance',
    ],
  },
  { label: '4.느림', phases: ['slow_powers'] },
  { label: '5.정리', phases: ['time_passes'] },
];

export const TopHudBar: React.FC<TopHudBarProps> = ({
  state,
  canUndo,
  onUndo,
  onOpenRulebook,
  onOpenSetup,
  onSwitchSpirit,
  onSwitchTo3D,
}) => {
  const [showDetails, setShowDetails] = useState(false);
  const { koreanOverlay, toggleKoreanOverlay } = useLocalization();

  const victoryRuleText =
    state.terrorLevel === 1
      ? '모든 침략자(탐험가·마을·도시) 제거 시 승리'
      : state.terrorLevel === 2
        ? '모든 건물(마을·도시) 제거 시 승리'
        : '모든 도시만 제거 시 승리!';

  const shortInvLabel = (label?: string) => {
    if (!label) return '없음';
    return label.replace(/^[123]단계 · /, '');
  };

  return (
    <header className="top-hud">
      {/* 1줄: 턴, 5대 단계, 유틸 버튼 */}
      <div className="hud-row-main">
        <div className="hud-title-group">
          <strong style={{ color: '#fde047', fontSize: '15px', whiteSpace: 'nowrap' }}>
            🏝️ {state.turn}턴
          </strong>
          <div className="hud-stage-pills">
            {MAJOR_STAGES.map((st) => {
              const active = st.phases.includes(state.phase);
              return (
                <span
                  key={st.label}
                  className={`stage-pill ${active ? 'active' : ''}`}
                >
                  {st.label}
                </span>
              );
            })}
          </div>
        </div>

        <div className="hud-actions">
          {onSwitchTo3D && (
            <button
              onClick={onSwitchTo3D}
              className="hud-icon-btn"
              style={{
                background: 'rgba(15, 118, 110, 0.35)',
                borderColor: '#2dd4bf',
                color: '#99f6e4',
              }}
              title="풀스크린 3D 디오라마 뷰로 전환"
            >
              🎲 <span className="hide-xs">3D 모드</span>
            </button>
          )}
          <button
            onClick={toggleKoreanOverlay}
            className="hud-icon-btn"
            style={{
              background: koreanOverlay ? 'rgba(2, 132, 199, 0.35)' : undefined,
              borderColor: koreanOverlay ? '#38bdf8' : undefined,
            }}
            title="카드·정령 보드 한글판 오버레이 전환"
          >
            {koreanOverlay ? '🇰🇷' : '🇺🇸'}{' '}
            <span className="hide-xs">{koreanOverlay ? '한글판' : '원문'}</span>
          </button>
          <button
            disabled={!canUndo}
            onClick={onUndo}
            className="hud-icon-btn"
            title="직전 행동 되돌리기"
          >
            ↩️ <span className="hide-xs">되돌리기</span>
          </button>
          <button
            onClick={onOpenRulebook}
            className="hud-icon-btn"
            title="핵심 규칙 요약서"
          >
            📖 <span className="hide-xs">규칙</span>
          </button>
          <button
            onClick={onOpenSetup}
            className="hud-icon-btn"
            title="새 게임 설정"
          >
            🔄 <span className="hide-xs">새게임</span>
          </button>
        </div>
      </div>

      {/* 2줄: 핵심 상태 칩 스트립 (공식 아이콘 적용) */}
      <div className="hud-chip-strip">
        <span className="status-chip chip-fear">
          <img src="./assets/icons/fear.png" alt="공포" className="chip-icon" />
          Lv.{state.terrorLevel} ({state.fearPool}/{state.fearPoolMax})
          {state.earnedFearCards.length > 0 && ` · 카드${state.earnedFearCards.length}`}
        </span>
        <span className={`status-chip ${state.isBlightedIsland ? 'chip-danger' : 'chip-safe'}`}>
          <img src="./assets/icons/blight.png" alt="황폐" className="chip-icon" />
          {state.isBlightedIsland ? '황폐섬' : '건강섬'} {state.blightPool}
        </span>
        <span className={`status-chip ${state.phase === 'invader_ravage' ? 'chip-hot' : ''}`}>
          🔥약탈: {shortInvLabel(state.ravageSlot?.label)}
        </span>
        <span className={`status-chip ${state.phase === 'invader_build' ? 'chip-hot' : ''}`}>
          🔨건설: {shortInvLabel(state.buildSlot?.label)}
        </span>
        <span className={`status-chip ${state.phase === 'invader_explore' ? 'chip-hot' : ''}`}>
          🧭탐험: {state.invaderDeck[0] ? `${state.invaderDeck[0].stage}단계` : '없음'}
        </span>
        <button
          onClick={() => setShowDetails((v) => !v)}
          className="status-chip chip-toggle"
        >
          {showDetails ? '▴ 접기' : '▾ 상세'}
        </button>
      </div>

      {/* 접이식 상세 정보 (실물 역병 카드 포함) */}
      {showDetails && (
        <div className="hud-details-drawer">
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <LocalizedBlightCardImg
              card={state.blightCard}
              isBlightedIsland={state.isBlightedIsland}
              style={{
                width: '82px',
                borderRadius: '6px',
                border: '1px solid rgba(148,163,184,0.3)',
                overflow: 'hidden',
                flexShrink: 0,
              }}
            />
            <div style={{ flex: 1, minWidth: '200px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div>
                <strong>🏆 승리 조건 (공포 Lv.{state.terrorLevel}):</strong> {victoryRuleText} · 공포 덱{' '}
                {state.fearDeck.length}장 남음 (대기 {state.earnedFearCards.length}장)
              </div>
              <div>
                <strong>{state.isBlightedIsland ? '☢️ 역병 카드' : '🌱 역병 카드'}:</strong>{' '}
                {state.blightCard.name} —{' '}
                {state.isBlightedIsland
                  ? state.blightCard.blightedEffectDescription
                  : '건강한 섬 황폐 소진 시 뒤집히며 매 턴 패널티가 적용됩니다.'}
              </div>
              <div>
                <strong>📦 덱 잔여:</strong> 침략자 덱 {state.invaderDeck.length}장
                {state.useBranchAndClaw ? ` · 사건 덱 ${state.eventDeck.length}장` : ' · 기본판 모드'}
                {state.boardIds.length > 1
                  ? ` · 보드 ${state.boardIds.join(' + ')} (투핸드)`
                  : ` · 보드 ${state.boardId}`}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3줄: 정령 스위처 (실제 정령 초상화 적용) */}
      <div className="spirit-switcher-bar">
        {state.spirits.map((sp, idx) => {
          const def = SPIRITS[sp.id];
          const isActive = idx === state.activeSpiritIndex;
          const cardLimit = getCurrentCardPlaysLimit(state, idx);
          const pendingCnt =
            state.phase === 'fast_powers'
              ? sp.pendingFastCardIds.length
              : state.phase === 'slow_powers'
                ? sp.pendingSlowCardIds.length
                : 0;
          const needsGrowth = state.phase === 'spirit_growth' && !sp.growthCompleted;

          return (
            <button
              key={sp.id}
              disabled={Boolean(state.pendingInteraction)}
              onClick={() => onSwitchSpirit(idx)}
              className={`spirit-switch-btn ${isActive ? 'active' : ''}`}
              style={{
                borderColor: isActive ? def.themeColor : undefined,
              }}
            >
              <img
                src={def.portraitImage}
                alt={def.name}
                style={{ width: '22px', height: '22px', borderRadius: '5px', objectFit: 'cover', flexShrink: 0 }}
              />
              <span className="spirit-switch-name">
                {state.spirits.length > 1 ? `${idx + 1}. ` : ''}
                {def.name}
              </span>
              <span className="spirit-switch-stats">
                ⚡{sp.energy} · 🃏{sp.playedCardIds.length}/{cardLimit}
              </span>
              {needsGrowth && <span className="badge-mini badge-warn">성장</span>}
              {pendingCnt > 0 && <span className="badge-mini badge-info">대기{pendingCnt}</span>}
            </button>
          );
        })}
      </div>
    </header>
  );
};
