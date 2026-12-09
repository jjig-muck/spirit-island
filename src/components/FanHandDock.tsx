import React, { useState } from 'react';
import { POWER_CARDS } from '../data/cards';
import { ELEMENT_META, SPIRITS } from '../data/spirits';
import {
  getActiveElements,
  getCurrentCardPlaysLimit,
  getEffectiveCardSpeed,
  getTotalFastConversionAllowance,
  getUnlockedInnateThresholds,
} from '../engine/helpers';
import { useLocalization } from '../hooks/useLocalization';
import type { CardTargetCondition, GameState, PowerCard } from '../types/game';
import { CardLocalizedText } from './CardLocalizedText';

interface FanHandDockProps {
  state: GameState;
  onTogglePlayCard: (cardId: string) => void;
  onToggleMakeFast: (cardId: string) => void;
  onActivatePower: (
    sourceType: 'card' | 'innate',
    sourceId: string,
    spiritIndex?: number
  ) => void;
  onSkipCard: (cardId: string, spiritIndex?: number) => void;
}

const TERRAIN_SHORT_KO: Record<string, string> = {
  mountain: '산악',
  wetland: '습지',
  sands: '사막',
  jungle: '정글',
};

function formatTargetKo(cond: CardTargetCondition): string {
  if (cond.targetSelf) return '정령';
  if (cond.requiredTargetTerrain && cond.requiredTargetTerrain.length > 0) {
    return cond.requiredTargetTerrain.map((t) => TERRAIN_SHORT_KO[t] ?? t).join('/');
  }
  if (cond.requiredTargetHas?.includes('coastal')) return '해안가';
  if (cond.requiredTargetHas?.includes('inland')) return '내륙';
  if (cond.requiredTargetHas?.includes('noBlight')) return '무황폐';
  if (cond.requiredTargetHas?.includes('blight')) return '황폐';
  if (cond.requiredTargetHas?.includes('dahan')) return '다한';
  if (cond.requiredTargetHas?.includes('beasts')) return '야수';
  if (cond.requiredTargetHas?.includes('wilds')) return '덤불';
  if (cond.requiredTargetHas?.includes('invader')) return '침략자';
  return '제한 없음';
}

interface DockCardItem {
  key: string;
  card: PowerCard;
  spiritIndex: number;
  spiritName: string;
  themeColor: string;
  isPlayed: boolean;
  isRunnable: boolean;
  isDimmed: boolean;
  effectiveSpeed: 'fast' | 'slow';
  canConvertFast: boolean;
  alreadyMadeFast: boolean;
  statusTag?: string;
}

export const FanHandDock: React.FC<FanHandDockProps> = ({
  state,
  onTogglePlayCard,
  onToggleMakeFast,
  onActivatePower,
  onSkipCard,
}) => {
  const { koreanOverlay, toggleKoreanOverlay } = useLocalization();
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [inspectItem, setInspectItem] = useState<DockCardItem | null>(null);

  const isCardSelect = state.phase === 'spirit_cards';
  const isFastPhase = state.phase === 'fast_powers';
  const isSlowPhase = state.phase === 'slow_powers';
  const spiritDef = SPIRITS[state.spirit.id];
  const cardLimit = getCurrentCardPlaysLimit(state);
  const fastAllowance = getTotalFastConversionAllowance(state);
  const usedFastConversions = state.spirit.madeFastCardIds.length;

  // 실행 가능한 타고난 능력 칩 수집 (빠름/느림 단계)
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

  // 하단 부채꼴에 표시할 카드 목록 구성
  const dockItems: DockCardItem[] = [];

  if (isFastPhase || isSlowPhase) {
    state.spirits.forEach((sp, sIdx) => {
      const def = SPIRITS[sp.id];
      const pendingIds = isFastPhase ? sp.pendingFastCardIds : sp.pendingSlowCardIds;
      for (const cid of pendingIds) {
        const card = POWER_CARDS[cid];
        if (!card) continue;
        dockItems.push({
          key: `run_${sIdx}_${cid}`,
          card,
          spiritIndex: sIdx,
          spiritName: def.name,
          themeColor: def.themeColor,
          isPlayed: true,
          isRunnable: true,
          isDimmed: false,
          effectiveSpeed: isFastPhase ? 'fast' : 'slow',
          canConvertFast: false,
          alreadyMadeFast: false,
          statusTag: isFastPhase ? '🕊️ 빠른 발동 대기' : '🐢 느린 발동 대기',
        });
      }
    });

    // 빠른 단계에 느린 카드를 빠르게 전환할 여유가 있으면 현재 정령의 느린 카드도 노출
    if (isFastPhase && usedFastConversions < fastAllowance) {
      for (const cid of state.spirit.pendingSlowCardIds) {
        const card = POWER_CARDS[cid];
        if (!card) continue;
        dockItems.push({
          key: `conv_${state.activeSpiritIndex}_${cid}`,
          card,
          spiritIndex: state.activeSpiritIndex,
          spiritName: spiritDef.name,
          themeColor: spiritDef.themeColor,
          isPlayed: true,
          isRunnable: false,
          isDimmed: false,
          effectiveSpeed: 'slow',
          canConvertFast: true,
          alreadyMadeFast: false,
          statusTag: '⚡ 빠른 전환 가능',
        });
      }
    }
  }

  if (dockItems.length === 0) {
    // 사용 선택한 카드 + 손패 카드 표시
    for (const cid of state.spirit.playedCardIds) {
      const card = POWER_CARDS[cid];
      if (!card) continue;
      const effSpeed = getEffectiveCardSpeed(state, card);
      const madeFast = state.spirit.madeFastCardIds.includes(cid);
      const canConvert =
        isCardSelect &&
        card.speed === 'slow' &&
        (madeFast || usedFastConversions < fastAllowance);

      dockItems.push({
        key: `played_${cid}`,
        card,
        spiritIndex: state.activeSpiritIndex,
        spiritName: spiritDef.name,
        themeColor: spiritDef.themeColor,
        isPlayed: true,
        isRunnable: false,
        isDimmed: false,
        effectiveSpeed: effSpeed,
        canConvertFast: canConvert,
        alreadyMadeFast: madeFast,
        statusTag: '✅ 사용 선택',
      });
    }

    for (const cid of state.spirit.handCardIds) {
      const card = POWER_CARDS[cid];
      if (!card) continue;
      const affordable = state.spirit.energy >= card.cost;
      const limitReached = state.spirit.playedCardIds.length >= cardLimit;
      const dimmed = isCardSelect && (!affordable || limitReached);

      dockItems.push({
        key: `hand_${cid}`,
        card,
        spiritIndex: state.activeSpiritIndex,
        spiritName: spiritDef.name,
        themeColor: spiritDef.themeColor,
        isPlayed: false,
        isRunnable: false,
        isDimmed: dimmed,
        effectiveSpeed: card.speed,
        canConvertFast: false,
        alreadyMadeFast: false,
        statusTag: isCardSelect
          ? !affordable
            ? '에너지 부족'
            : limitReached
              ? '한도 도달'
              : undefined
          : undefined,
      });
    }
  }

  const total = dockItems.length;
  const maxSpreadDeg = Math.min(26, Math.max(8, total * 4.2));

  return (
    <>
      <div className="fan-hand-dock">
        {/* 실행 가능한 타고난 능력 퀵 바 */}
        {runnableInnates.length > 0 && (
          <div className="fan-innate-strip">
            {runnableInnates.map((inn) => (
              <button
                key={`${inn.spiritIndex}_${inn.innateId}`}
                disabled={Boolean(state.pendingInteraction)}
                onClick={() =>
                  onActivatePower('innate', inn.innateId, inn.spiritIndex)
                }
                className="fan-innate-pill"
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
                  ✨ {inn.name} 발동
                </span>
              </button>
            ))}
          </div>
        )}

        {/* 부채꼴 카드 아치 */}
        <div className="fan-cards-arc">
          {dockItems.map((item, idx) => {
            const norm = total <= 1 ? 0 : (idx / (total - 1)) * 2 - 1; // -1 ~ +1
            const angle = norm * (maxSpreadDeg * 0.5);
            const archY = Math.abs(norm) * Math.abs(norm) * 18;
            const isHovered = hoveredKey === item.key;

            const handlePrimaryClick = () => {
              if (state.pendingInteraction) {
                setInspectItem(item);
                return;
              }
              if (item.isRunnable) {
                onActivatePower('card', item.card.id, item.spiritIndex);
              } else if (isCardSelect && (!item.isDimmed || item.isPlayed)) {
                onTogglePlayCard(item.card.id);
              } else {
                setInspectItem(item);
              }
            };

            return (
              <div
                key={item.key}
                className={`fan-card-slot ${isHovered ? 'is-hovered' : ''} ${
                  item.isPlayed ? 'is-played' : ''
                } ${item.isRunnable ? `is-runnable speed-${item.effectiveSpeed}` : ''} ${
                  item.isDimmed ? 'is-dimmed' : ''
                }`}
                style={{
                  transform: isHovered
                    ? 'translateY(-38px) scale(1.22) rotate(0deg)'
                    : `translateY(${archY}px) rotate(${angle}deg)`,
                  zIndex: isHovered ? 60 : item.isRunnable ? 25 + idx : 10 + idx,
                }}
                onMouseEnter={() => setHoveredKey(item.key)}
                onMouseLeave={() => setHoveredKey(null)}
                onClick={handlePrimaryClick}
              >
                <div className="real-card-full-frame">
                  <img
                    src={item.card.image}
                    alt={item.card.name}
                    className="real-card-full-img"
                  />
                  {koreanOverlay && (
                    <>
                      <div className="ko-card-title-banner">
                        <span className="ko-card-title-text">{item.card.name}</span>
                      </div>
                      <div className="ko-card-meta-header">
                        <span>속도</span>
                        <span>사거리</span>
                        <span>대상</span>
                      </div>
                      {item.card.speed === 'slow' &&
                        item.effectiveSpeed === 'fast' && (
                          <div className="ko-card-speed-converted">
                            <img src="./assets/icons/fast.png" alt="빠름" />
                          </div>
                        )}
                      <div className="ko-card-target-box">
                        <span>{formatTargetKo(item.card.targetCondition)}</span>
                      </div>
                      <div className="ko-card-effect-box">
                        <div className="ko-card-effect-body">
                          <CardLocalizedText text={item.card.description} />
                        </div>
                        {item.card.threshold && (
                          <div className="ko-card-threshold-box">
                            <div className="ko-card-threshold-rule" />
                            <div className="ko-card-threshold-text">
                              <CardLocalizedText
                                text={item.card.threshold.description}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {item.statusTag && (
                    <span
                      className={`fan-status-badge ${
                        item.isRunnable ? 'run' : item.isPlayed ? 'played' : 'dim'
                      }`}
                    >
                      {item.statusTag}
                    </span>
                  )}

                  {state.spirits.length > 1 && item.isRunnable && (
                    <span
                      className="card-spirit-pill"
                      style={{ backgroundColor: item.themeColor }}
                    >
                      {item.spiritName.slice(0, 4)}
                    </span>
                  )}

                  <button
                    type="button"
                    className="card-zoom-btn"
                    title="카드 크게 보기 · 설명"
                    onClick={(e) => {
                      e.stopPropagation();
                      setInspectItem(item);
                    }}
                  >
                    🔍
                  </button>
                </div>

                {/* 호버 시 빠른 조작 버튼 바 */}
                {isHovered && (
                  <div
                    className="fan-hover-actions"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {item.isRunnable && !state.pendingInteraction && (
                      <>
                        <button
                          onClick={() =>
                            onActivatePower('card', item.card.id, item.spiritIndex)
                          }
                          className="fan-mini-btn primary"
                        >
                          발동
                        </button>
                        <button
                          onClick={() =>
                            onSkipCard(item.card.id, item.spiritIndex)
                          }
                          className="fan-mini-btn"
                        >
                          생략
                        </button>
                      </>
                    )}
                    {isCardSelect && !item.isDimmed && (
                      <button
                        onClick={() => onTogglePlayCard(item.card.id)}
                        className="fan-mini-btn primary"
                      >
                        {item.isPlayed ? '사용 취소' : '사용하기'}
                      </button>
                    )}
                    {item.canConvertFast && (
                      <button
                        onClick={() => onToggleMakeFast(item.card.id)}
                        className="fan-mini-btn amber"
                      >
                        {item.alreadyMadeFast ? '느리게' : '⚡빠르게'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 카드 인스펙터 확대 모달 */}
      {inspectItem && (
        <div
          className="modal-backdrop"
          onClick={() => setInspectItem(null)}
        >
          <div
            className="modal-card card-zoom-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <strong>
                {inspectItem.card.name} ({inspectItem.card.englishName})
              </strong>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  onClick={toggleKoreanOverlay}
                  className="mini-action-btn"
                  style={{ background: koreanOverlay ? '#0284c7' : '#334155' }}
                >
                  {koreanOverlay ? '🇺🇸 영문 원본' : '🇰🇷 한글판'}
                </button>
                <button
                  onClick={() => setInspectItem(null)}
                  className="mini-action-btn"
                >
                  닫기 ✕
                </button>
              </div>
            </div>

            <div className="card-zoom-grid">
              <div className="real-card-full-frame is-modal-frame">
                <img
                  src={inspectItem.card.image}
                  alt={inspectItem.card.englishName}
                  className="real-card-full-img"
                />
                {koreanOverlay && (
                  <>
                    <div className="ko-card-title-banner">
                      <span className="ko-card-title-text">
                        {inspectItem.card.name}
                      </span>
                    </div>
                    <div className="ko-card-meta-header">
                      <span>속도</span>
                      <span>사거리</span>
                      <span>대상</span>
                    </div>
                    <div className="ko-card-target-box">
                      <span>{formatTargetKo(inspectItem.card.targetCondition)}</span>
                    </div>
                    <div className="ko-card-effect-box">
                      <div className="ko-card-effect-body">
                        <CardLocalizedText text={inspectItem.card.description} />
                      </div>
                      {inspectItem.card.threshold && (
                        <div className="ko-card-threshold-box">
                          <div className="ko-card-threshold-rule" />
                          <div className="ko-card-threshold-text">
                            <CardLocalizedText
                              text={inspectItem.card.threshold.description}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              <div className="card-zoom-info">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <img
                    src={
                      inspectItem.effectiveSpeed === 'fast'
                        ? './assets/icons/fast.png'
                        : './assets/icons/slow.png'
                    }
                    alt=""
                    style={{ width: '20px', height: '20px' }}
                  />
                  <strong>
                    {inspectItem.effectiveSpeed === 'fast'
                      ? '빠른 능력 (Fast)'
                      : '느린 능력 (Slow)'}
                  </strong>
                  <span>· 비용 {inspectItem.card.cost}</span>
                  <span>
                    · 사거리{' '}
                    {inspectItem.card.targetCondition.range < 0
                      ? '자신/정령'
                      : inspectItem.card.targetCondition.range}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '5px', alignItems: 'center', marginTop: '8px' }}>
                  <span style={{ color: '#94a3b8', fontSize: '12px' }}>제공 원소:</span>
                  {inspectItem.card.elements.map((el, i) => (
                    <img
                      key={`${el}_${i}`}
                      src={ELEMENT_META[el].icon}
                      alt={ELEMENT_META[el].label}
                      style={{ width: '22px', height: '22px' }}
                    />
                  ))}
                </div>
                <div style={{ marginTop: '12px', fontSize: '14px', color: '#f8fafc', lineHeight: 1.6 }}>
                  <CardLocalizedText text={inspectItem.card.description} />
                </div>
                {inspectItem.card.threshold && (
                  <div
                    style={{
                      marginTop: '10px',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      background: 'rgba(236,72,153,0.16)',
                      border: '1px solid rgba(244,114,182,0.45)',
                      color: '#fbcfe8',
                      fontSize: '13px',
                    }}
                  >
                    ✦ <strong>원소 임계치 보너스:</strong>{' '}
                    <CardLocalizedText text={inspectItem.card.threshold.description} />
                  </div>
                )}
                {inspectItem.card.ruleTip && (
                  <div
                    style={{
                      marginTop: '10px',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      background: 'rgba(56,189,248,0.14)',
                      color: '#bae6fd',
                      fontSize: '12.5px',
                    }}
                  >
                    💡 <strong>규칙 팁:</strong> {inspectItem.card.ruleTip}
                  </div>
                )}

                <div style={{ marginTop: '14px', display: 'flex', gap: '8px' }}>
                  {isCardSelect && !inspectItem.isDimmed && (
                    <button
                      onClick={() => {
                        onTogglePlayCard(inspectItem.card.id);
                        setInspectItem(null);
                      }}
                      className="action-primary-btn btn-sky"
                    >
                      {inspectItem.isPlayed ? '사용 취소' : '이 카드 사용하기'}
                    </button>
                  )}
                  {inspectItem.isRunnable && !state.pendingInteraction && (
                    <button
                      onClick={() => {
                        onActivatePower(
                          'card',
                          inspectItem.card.id,
                          inspectItem.spiritIndex
                        );
                        setInspectItem(null);
                      }}
                      className="action-primary-btn btn-orange"
                    >
                      지금 능력 발동 →
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
