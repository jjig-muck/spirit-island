import React from 'react';
import { POWER_CARDS } from '../data/cards';
import { SPIRITS } from '../data/spirits';
import {
  getActiveElements,
  getCurrentCardPlaysLimit,
  getEffectiveCardSpeed,
  getTotalFastConversionAllowance,
  getUnlockedInnateThresholds,
} from '../engine/helpers';
import { useLocalization } from '../hooks/useLocalization';
import type { GameState, PowerCard } from '../types/game';

export interface HandCardEntry {
  key: string;
  card: PowerCard;
  spiritIndex: number;
  spiritName: string;
  themeColor: string;
  isPlayed: boolean;
  isRunnable: boolean;
  isDisabled: boolean;
  effectiveSpeed: 'fast' | 'slow';
  convertedFast: boolean;
  badgeText?: string;
}

interface BottomHandDockProps {
  state: GameState;
  onInspectCard: (entry: HandCardEntry) => void;
  onActivateInnate: (spiritIndex: number, innateId: string) => void;
}

export const BottomHandDock: React.FC<BottomHandDockProps> = ({
  state,
  onInspectCard,
  onActivateInnate,
}) => {
  const { koreanOverlay } = useLocalization();
  const isCardSelect = state.phase === 'spirit_cards';
  const isFastPhase = state.phase === 'fast_powers';
  const isSlowPhase = state.phase === 'slow_powers';

  const spiritDef = SPIRITS[state.spirit.id];
  const cardLimit = getCurrentCardPlaysLimit(state);
  const fastAllowance = getTotalFastConversionAllowance(state);
  const usedFastConversions = state.spirit.madeFastCardIds.length;

  // 해금된 타고난 능력 수집
  const runnableInnates: {
    spiritIndex: number;
    spiritName: string;
    themeColor: string;
    innateId: string;
    name: string;
    speed: 'fast' | 'slow';
  }[] = [];

  if (isFastPhase || isSlowPhase) {
    state.spirits.forEach((sp, sIdx) => {
      const def = SPIRITS[sp.id];
      const els = getActiveElements(state, sIdx);
      for (const innate of def.innatePowers) {
        const matchSpeed =
          (innate.speed === 'fast' && isFastPhase) ||
          (innate.speed === 'slow' && isSlowPhase);
        if (!matchSpeed || sp.usedInnateIds.includes(innate.id)) continue;
        if (getUnlockedInnateThresholds(innate, els).length === 0) continue;
        runnableInnates.push({
          spiritIndex: sIdx,
          spiritName: def.name,
          themeColor: def.themeColor,
          innateId: innate.id,
          name: innate.name,
          speed: innate.speed,
        });
      }
    });
  }

  const entries: HandCardEntry[] = [];

  if (isFastPhase || isSlowPhase) {
    // 1) 지금 발동 대기 중인 카드 (황금 상승 .can)
    state.spirits.forEach((sp, sIdx) => {
      const def = SPIRITS[sp.id];
      const pendingIds = isFastPhase ? sp.pendingFastCardIds : sp.pendingSlowCardIds;
      for (const cid of pendingIds) {
        const card = POWER_CARDS[cid];
        if (!card) continue;
        const convertedFast = isFastPhase && card.speed === 'slow';
        entries.push({
          key: `run_${sIdx}_${cid}`,
          card,
          spiritIndex: sIdx,
          spiritName: def.name,
          themeColor: def.themeColor,
          isPlayed: true,
          isRunnable: true,
          isDisabled: false,
          effectiveSpeed: isFastPhase ? 'fast' : 'slow',
          convertedFast,
          badgeText: isFastPhase ? '발동' : '느림',
        });
      }
    });

    // 2) 빠른 단계에서 느림→빠름 전환 여유가 있으면 느린 카드도 표시
    if (isFastPhase && usedFastConversions < fastAllowance) {
      for (const cid of state.spirit.pendingSlowCardIds) {
        const card = POWER_CARDS[cid];
        if (!card) continue;
        entries.push({
          key: `conv_${state.activeSpiritIndex}_${cid}`,
          card,
          spiritIndex: state.activeSpiritIndex,
          spiritName: spiritDef.name,
          themeColor: spiritDef.themeColor,
          isPlayed: true,
          isRunnable: false,
          isDisabled: false,
          effectiveSpeed: 'slow',
          convertedFast: false,
          badgeText: '전환',
        });
      }
    }

    // 3) 이미 발동했거나 대기 없는 경우에도 현재 정령 손패 참고용 표시
    if (entries.length === 0) {
      for (const cid of state.spirit.handCardIds) {
        const card = POWER_CARDS[cid];
        if (!card) continue;
        entries.push({
          key: `ref_${cid}`,
          card,
          spiritIndex: state.activeSpiritIndex,
          spiritName: spiritDef.name,
          themeColor: spiritDef.themeColor,
          isPlayed: false,
          isRunnable: false,
          isDisabled: true,
          effectiveSpeed: card.speed,
          convertedFast: false,
        });
      }
    }
  } else {
    // 카드 선택 / 일반 단계: 이번 턴 사용 선택한 카드 먼저, 그다음 손패
    for (const cid of state.spirit.playedCardIds) {
      const card = POWER_CARDS[cid];
      if (!card) continue;
      const effSpeed = getEffectiveCardSpeed(state, card);
      entries.push({
        key: `played_${cid}`,
        card,
        spiritIndex: state.activeSpiritIndex,
        spiritName: spiritDef.name,
        themeColor: spiritDef.themeColor,
        isPlayed: true,
        isRunnable: false,
        isDisabled: false,
        effectiveSpeed: effSpeed,
        convertedFast: card.speed === 'slow' && effSpeed === 'fast',
        badgeText: '사용',
      });
    }
    for (const cid of state.spirit.handCardIds) {
      const card = POWER_CARDS[cid];
      if (!card) continue;
      const affordable = state.spirit.energy >= card.cost;
      const limitReached = state.spirit.playedCardIds.length >= cardLimit;
      const dimmed = isCardSelect && (!affordable || limitReached);
      entries.push({
        key: `hand_${cid}`,
        card,
        spiritIndex: state.activeSpiritIndex,
        spiritName: spiritDef.name,
        themeColor: spiritDef.themeColor,
        isPlayed: false,
        isRunnable: false,
        isDisabled: dimmed,
        effectiveSpeed: card.speed,
        convertedFast: false,
        badgeText: isCardSelect && !affordable ? '부족' : undefined,
      });
    }
  }

  return (
    <div className="si-hand-dock">
      {runnableInnates.length > 0 && (
        <div className="si-innate-quick-row">
          {runnableInnates.map((inn) => (
            <button
              key={`${inn.spiritIndex}_${inn.innateId}`}
              type="button"
              disabled={Boolean(state.pendingInteraction)}
              onClick={() => onActivateInnate(inn.spiritIndex, inn.innateId)}
              className="si-innate-quick-btn"
              style={{ borderColor: inn.themeColor }}
            >
              <img
                src={
                  inn.speed === 'fast'
                    ? './assets/icons/fast.png'
                    : './assets/icons/slow.png'
                }
                alt=""
              />
              <span>
                {state.spirits.length > 1 ? `[${inn.spiritName.slice(0, 3)}] ` : ''}
                ✨ {inn.name}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="si-hand" role="list" aria-label="손패 카드">
        {entries.length === 0 ? (
          <div className="si-hand-empty">손에 남은 능력 카드가 없습니다 (성장 시 되찾기 가능)</div>
        ) : (
          entries.map((entry) => {
            const canAct =
              !state.pendingInteraction &&
              (entry.isRunnable || (isCardSelect && (!entry.isDisabled || entry.isPlayed)));

            return (
              <button
                key={entry.key}
                type="button"
                data-hand-card-id={entry.card.id}
                onClick={() => onInspectCard(entry)}
                className={`si-hcard ${canAct ? 'can' : ''} ${
                  entry.isPlayed ? 'selected' : ''
                } ${entry.isDisabled ? 'dim' : ''}`}
                title={`${entry.card.name} (비용 ${entry.card.cost})`}
              >
                <img src={entry.card.image} alt={entry.card.name} loading="lazy" />

                {/* 좌상단 비용 · 속도 미니 배지 */}
                <span className={`si-hcard-cost ${entry.effectiveSpeed}`}>
                  {entry.card.cost}
                  {entry.effectiveSpeed === 'fast' ? '⚡' : '🐢'}
                </span>

                {entry.badgeText && (
                  <span
                    className={`si-hcard-tag ${
                      entry.isPlayed ? 'played' : entry.isDisabled ? 'warn' : ''
                    }`}
                  >
                    {entry.badgeText}
                  </span>
                )}

                {state.spirits.length > 1 && entry.isRunnable && (
                  <span
                    className="si-hcard-spirit"
                    style={{ background: entry.themeColor }}
                  >
                    {entry.spiritName.slice(0, 2)}
                  </span>
                )}

                {koreanOverlay && (
                  <span className="si-hcard-name">{entry.card.name}</span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
