import React, { useState } from 'react';
import { SPIRITS } from '../data/spirits';
import { getPhaseGuide } from '../engine/gameEngine';
import type { GameState } from '../types/game';
import { LocalizedFearCardImg } from './LocalizedSpecialCard';

interface ActionBannerProps {
  state: GameState;
  onSelectGrowth: (growthId: string) => void;
  onGainEnergy: () => void;
  onConfirmCards: () => void;
  onFinishFast: () => void;
  onResolveBlighted: () => void;
  onResolveFear: () => void;
  onResolveRavage: () => void;
  onResolveBuild: () => void;
  onResolveExplore: () => void;
  onResolveAdvance: () => void;
  onFinishSlow: () => void;
  onResolveTimePasses: () => void;
  onOpenCardsTabOnMobile?: () => void;
}

export const ActionBanner: React.FC<ActionBannerProps> = ({
  state,
  onSelectGrowth,
  onGainEnergy,
  onConfirmCards,
  onFinishFast,
  onResolveBlighted,
  onResolveFear,
  onResolveRavage,
  onResolveBuild,
  onResolveExplore,
  onResolveAdvance,
  onFinishSlow,
  onResolveTimePasses,
  onOpenCardsTabOnMobile,
}) => {
  const [showTip, setShowTip] = useState(false);

  if (state.phase === 'game_over') return null;

  const spiritDef = SPIRITS[state.spirit.id];
  const isTwoHanded = state.spirits.length > 1;
  const guide = getPhaseGuide(
    state.phase,
    state.useBranchAndClaw,
    spiritDef.name,
    isTwoHanded
  );

  // 현재 정령이 아직 성장을 고르지 않았을 때만 성장 3옵션 표시
  const showGrowthButtons =
    state.phase === 'spirit_growth' &&
    !state.spirit.selectedGrowthId &&
    !state.pendingInteraction;

  const renderPrimaryButton = () => {
    if (state.pendingInteraction) return null;

    switch (state.phase) {
      case 'spirit_energy':
        return (
          <button onClick={onGainEnergy} className="action-primary-btn btn-amber">
            ⚡ 에너지 획득 → 카드 선택
          </button>
        );
      case 'spirit_cards':
        return (
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {onOpenCardsTabOnMobile && (
              <button
                onClick={onOpenCardsTabOnMobile}
                className="action-primary-btn btn-slate show-mobile-only"
              >
                🃏 손패 보기 ({state.spirit.handCardIds.length})
              </button>
            )}
            <button onClick={onConfirmCards} className="action-primary-btn btn-sky">
              🃏 카드 확정 → 빠른 능력
            </button>
          </div>
        );
      case 'fast_powers':
        return (
          <button onClick={onFinishFast} className="action-primary-btn btn-orange">
            ⚔️ 빠른 능력 끝 → 침략자
          </button>
        );
      case 'invader_blighted':
        return (
          <button onClick={onResolveBlighted} className="action-primary-btn btn-red">
            ☢️ 황폐한 섬 효과 실행
          </button>
        );
      case 'invader_fear': {
        const nextFear = state.earnedFearCards[0];
        return (
          <button onClick={onResolveFear} className="action-primary-btn btn-purple">
            😱 [{nextFear?.name}] 해결 ({state.earnedFearCards.length}장)
          </button>
        );
      }
      case 'invader_ravage':
        return (
          <button onClick={onResolveRavage} className="action-primary-btn btn-red">
            🔥 약탈 실행
          </button>
        );
      case 'invader_build':
        return (
          <button onClick={onResolveBuild} className="action-primary-btn btn-orange">
            🔨 건설 실행
          </button>
        );
      case 'invader_explore':
        return (
          <button onClick={onResolveExplore} className="action-primary-btn btn-amber">
            🧭 탐험 실행
          </button>
        );
      case 'invader_advance':
        return (
          <button onClick={onResolveAdvance} className="action-primary-btn btn-teal">
            ➡️ 카드 전진 → 느린 능력
          </button>
        );
      case 'slow_powers':
        return (
          <button onClick={onFinishSlow} className="action-primary-btn btn-sky">
            ⏳ 느린 능력 끝 → 시간 흐름
          </button>
        );
      case 'time_passes':
        return (
          <button onClick={onResolveTimePasses} className="action-primary-btn btn-green">
            🌅 {state.turn + 1}턴 시작
          </button>
        );
      default:
        return null;
    }
  };

  return (
    <section className="action-banner">
      <div className="action-banner-top">
        <div className="action-banner-text">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span className="action-banner-title">{guide.title}</span>
            <button
              onClick={() => setShowTip((v) => !v)}
              className="tip-toggle-btn"
            >
              {showTip ? '룰 팁 닫기' : '? 룰 팁'}
            </button>
          </div>
          <div className="action-banner-desc">{guide.whatToDo}</div>
        </div>
        <div className="action-banner-cta">{renderPrimaryButton()}</div>
      </div>

      {showTip && (
        <div className="action-banner-tip">
          📘 <strong>실제 보드게임 원리:</strong> {guide.boardgameRuleTip}
        </div>
      )}

      {/* 공포 카드 효과 미리보기 (invader_fear 단계일 때 한글화된 실물 공포 카드 이미지 포함) */}
      {state.phase === 'invader_fear' && state.earnedFearCards[0] && (
        <div className="fear-preview-strip" style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <LocalizedFearCardImg
            card={state.earnedFearCards[0]}
            terrorLevel={state.terrorLevel}
            style={{ width: '92px', borderRadius: '6px', border: '1px solid #c084fc', flexShrink: 0, overflow: 'hidden' }}
          />
          <div>
            <div>
              <strong>😱 {state.earnedFearCards[0].name} (공포 레벨 {state.terrorLevel})</strong>
            </div>
            <div style={{ marginTop: '3px' }}>
              {state.terrorLevel === 1 && state.earnedFearCards[0].level1}
              {state.terrorLevel === 2 && state.earnedFearCards[0].level2}
              {state.terrorLevel === 3 && state.earnedFearCards[0].level3}
            </div>
          </div>
        </div>
      )}

      {/* 성장 선택 버튼 (성장 단계에만 동적으로 표시, 선택 후 사라짐) */}
      {showGrowthButtons && (
        <div className="growth-inline-grid">
          {spiritDef.growthOptions.map((g) => (
            <button
              key={g.id}
              onClick={() => onSelectGrowth(g.id)}
              className="growth-choice-card"
            >
              <div className="growth-choice-title">{g.title}</div>
              <div className="growth-choice-desc">{g.description}</div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
};
