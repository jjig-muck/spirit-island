import React, { useState } from 'react';
import { POWER_CARDS } from '../data/cards';
import { ELEMENT_META, SPIRITS } from '../data/spirits';
import {
  getActiveElements,
  getCurrentCardPlaysLimit,
  getEffectiveCardSpeed,
  getTotalFastConversionAllowance,
  getUnlockedInnateThresholds,
  meetsElementThreshold,
} from '../engine/helpers';
import type { ElementType, GameState } from '../types/game';
import { PowerCardTile } from './PowerCardTile';
import { SpiritPanelBoard } from './SpiritPanelBoard';

interface SpiritBoardPanelProps {
  state: GameState;
  mobilePane?: 'spirit' | 'cards';
  onTogglePlayCard: (cardId: string) => void;
  onToggleMakeFast: (cardId: string) => void;
  onActivatePower: (sourceType: 'card' | 'innate', sourceId: string, spiritIndex?: number) => void;
  onSkipCard: (cardId: string, spiritIndex?: number) => void;
  onConvertPresenceToBeast: (landId: number, spiritIndex?: number) => void;
  onToggleGreenSacrifice: (spiritIndex?: number) => void;
}

export const SpiritBoardPanel: React.FC<SpiritBoardPanelProps> = ({
  state,
  mobilePane,
  onTogglePlayCard,
  onToggleMakeFast,
  onActivatePower,
  onSkipCard,
  onConvertPresenceToBeast,
  onToggleGreenSacrifice,
}) => {
  const [desktopTab, setDesktopTab] = useState<'cards' | 'lore' | 'logs'>('cards');
  const [mobileCardsSubTab, setMobileCardsSubTab] = useState<'cards' | 'logs'>('cards');

  const spiritDef = SPIRITS[state.spirit.id];
  const activeElements = getActiveElements(state);
  const cardLimit = getCurrentCardPlaysLimit(state);
  const fastAllowance = getTotalFastConversionAllowance(state);
  const usedFastConversions = state.spirit.madeFastCardIds.length;

  const isCardSelectPhase = state.phase === 'spirit_cards';
  const isFastPhase = state.phase === 'fast_powers';
  const isSlowPhase = state.phase === 'slow_powers';

  // 빠른/느린 능력 단계에서 발동 가능한 모든 정령의 카드/타고난 능력 수집
  const runnableCards: {
    spiritIndex: number;
    spiritName: string;
    themeColor: string;
    cardId: string;
    speed: 'fast' | 'slow';
  }[] = [];

  const runnableInnates: {
    spiritIndex: number;
    spiritName: string;
    themeColor: string;
    innateId: string;
    name: string;
    description: string;
    speed: 'fast' | 'slow';
  }[] = [];

  if (isFastPhase || isSlowPhase) {
    state.spirits.forEach((sp, sIdx) => {
      const def = SPIRITS[sp.id];
      const pendingIds = isFastPhase ? sp.pendingFastCardIds : sp.pendingSlowCardIds;
      for (const cid of pendingIds) {
        if (!POWER_CARDS[cid]) continue;
        runnableCards.push({
          spiritIndex: sIdx,
          spiritName: def.name,
          themeColor: def.themeColor,
          cardId: cid,
          speed: isFastPhase ? 'fast' : 'slow',
        });
      }

      const els = getActiveElements(state, sIdx);
      for (const innate of def.innatePowers) {
        const matchSpeed =
          (innate.speed === 'fast' && isFastPhase) ||
          (innate.speed === 'slow' && isSlowPhase);
        if (!matchSpeed || sp.usedInnateIds.includes(innate.id)) continue;
        const unlocked = getUnlockedInnateThresholds(innate, els);
        if (unlocked.length === 0) continue;
        runnableInnates.push({
          spiritIndex: sIdx,
          spiritName: def.name,
          themeColor: def.themeColor,
          innateId: innate.id,
          name: innate.name,
          description: unlocked.map((u) => u.description).join(' / '),
          speed: innate.speed,
        });
      }
    });
  }

  const totalRunnableCount = runnableCards.length + runnableInnates.length;

  const renderElementStrip = () => (
    <div className="panel-box compact-box">
      <div className="element-mini-strip">
        <span className="mini-label">활성 원소:</span>
        {(Object.keys(ELEMENT_META) as ElementType[]).map((el) => {
          const count = activeElements[el];
          const meta = ELEMENT_META[el];
          return (
            <span
              key={el}
              className={`element-pill ${count > 0 ? 'has-val' : ''}`}
              style={{ borderColor: count > 0 ? meta.color : undefined }}
              title={`${meta.label} ${count}`}
            >
              <img src={meta.icon} alt={meta.label} className="el-icon-xs" />
              <span>{count}</span>
            </span>
          );
        })}
      </div>
    </div>
  );

  const renderLoreAndInnates = () => (
    <div className="tab-content-stack">
      <div className="panel-box">
        <div className="section-head">
          <span>✨ 타고난 능력 (원소 달성 시 무료 발동)</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {spiritDef.innatePowers.map((innate) => {
            const unlocked = getUnlockedInnateThresholds(innate, activeElements);
            const alreadyUsed = state.spirit.usedInnateIds.includes(innate.id);
            const canUseNow =
              unlocked.length > 0 &&
              !alreadyUsed &&
              !state.pendingInteraction &&
              ((innate.speed === 'fast' && isFastPhase) ||
                (innate.speed === 'slow' && isSlowPhase));

            return (
              <div key={innate.id} className="innate-box">
                <div className="card-head-row">
                  <strong style={{ fontSize: '12.5px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <img
                      src={innate.speed === 'fast' ? './assets/icons/fast.png' : './assets/icons/slow.png'}
                      alt={innate.speed}
                      className="speed-icon-img"
                    />
                    {innate.name}
                  </strong>
                  <button
                    disabled={!canUseNow}
                    onClick={() =>
                      onActivatePower('innate', innate.id, state.activeSpiritIndex)
                    }
                    className={`mini-action-btn ${canUseNow ? 'btn-purple-solid' : ''}`}
                  >
                    {alreadyUsed ? '완료' : canUseNow ? '발동' : unlocked.length > 0 ? '대기' : '부족'}
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '5px' }}>
                  {innate.thresholds.map((t, idx) => {
                    const met = meetsElementThreshold(activeElements, t.elements);
                    return (
                      <div key={idx} className={`innate-tier ${met ? 'met' : ''}`}>
                        {met ? '✅ ' : '⬜ '}
                        {t.description}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {state.spirit.discardCardIds.length > 0 && (
        <div className="panel-box">
          <div className="section-head">
            <span>🗑️ 버린 더미 ({state.spirit.discardCardIds.length}장)</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
            {state.spirit.discardCardIds.map((cid) => (
              <span key={cid} className="discard-chip">
                {POWER_CARDS[cid]?.name ?? cid}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const renderCardsSection = () => (
    <div className="tab-content-stack">
      {renderElementStrip()}

      {/* 빠른/느린 능력 단계: 실행 가능한 능력 카드 & 타고난 능력 */}
      {(isFastPhase || isSlowPhase) && (
        <div className="panel-box highlight-box">
          <div className="section-head">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <img
                src={isFastPhase ? './assets/icons/fast.png' : './assets/icons/slow.png'}
                alt=""
                className="speed-icon-img"
              />
              지금 발동 가능한 {isFastPhase ? '빠른 능력' : '느린 능력'}
            </span>
            <span className="mini-label">{totalRunnableCount}개 남음</span>
          </div>

          {totalRunnableCount === 0 ? (
            <div style={{ fontSize: '12px', color: '#94a3b8' }}>
              이번 단계에 실행할 능력이 없습니다. 위 액션 배너에서 다음 단계로 넘어가세요.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {runnableInnates.map((inn) => (
                <div
                  key={`${inn.spiritIndex}_${inn.innateId}`}
                  className="innate-runnable-row"
                  style={{ borderLeft: `3px solid ${inn.themeColor}` }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#e9d5ff' }}>
                      ✨ [{inn.spiritName}] 타고난 능력: {inn.name}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#cbd5e1', marginTop: '2px' }}>
                      {inn.description}
                    </div>
                  </div>
                  <button
                    disabled={Boolean(state.pendingInteraction)}
                    onClick={() =>
                      onActivatePower('innate', inn.innateId, inn.spiritIndex)
                    }
                    className="choice-btn active"
                  >
                    발동
                  </button>
                </div>
              ))}

              {runnableCards.length > 0 && (
                <div className="real-cards-grid">
                  {runnableCards.map((rc) => {
                    const card = POWER_CARDS[rc.cardId];
                    if (!card) return null;
                    return (
                      <PowerCardTile
                        key={`${rc.spiritIndex}_${rc.cardId}`}
                        card={card}
                        effectiveSpeed={rc.speed}
                        highlightClass={rc.speed === 'fast' ? 'is-fast' : 'is-slow'}
                        spiritBadge={
                          state.spirits.length > 1
                            ? { name: rc.spiritName.slice(0, 4), color: rc.themeColor }
                            : undefined
                        }
                        footer={
                          <div style={{ display: 'flex', gap: '5px' }}>
                            <button
                              disabled={Boolean(state.pendingInteraction)}
                              onClick={() =>
                                onActivatePower('card', rc.cardId, rc.spiritIndex)
                              }
                              className="choice-btn active"
                              style={{ flex: 1 }}
                            >
                              능력 실행
                            </button>
                            <button
                              disabled={Boolean(state.pendingInteraction)}
                              onClick={() => onSkipCard(rc.cardId, rc.spiritIndex)}
                              className="mini-action-btn"
                            >
                              건너뜀
                            </button>
                          </div>
                        }
                      />
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 현재 정령의 이번 턴 사용 선택 카드 */}
      {state.spirit.playedCardIds.length > 0 && (
        <div className="panel-box">
          <div className="section-head">
            <span>
              ✅ [{spiritDef.name}] 이번 턴 사용 ({state.spirit.playedCardIds.length}/{cardLimit})
            </span>
            {fastAllowance > 0 && (
              <span style={{ fontSize: '11.5px', color: '#fde047' }}>
                ⚡ 빠른 전환: {usedFastConversions}/{fastAllowance}
              </span>
            )}
          </div>
          <div className="real-cards-grid">
            {state.spirit.playedCardIds.map((cardId) => {
              const card = POWER_CARDS[cardId];
              if (!card) return null;
              const effSpeed = getEffectiveCardSpeed(state, card);
              const isPendingFast = state.spirit.pendingFastCardIds.includes(cardId);
              const isPendingSlow = state.spirit.pendingSlowCardIds.includes(cardId);
              const isDone = !isCardSelectPhase && !isPendingFast && !isPendingSlow;
              const canConvertFast =
                (isCardSelectPhase || isFastPhase) &&
                card.speed === 'slow' &&
                (state.spirit.madeFastCardIds.includes(cardId) ||
                  usedFastConversions < fastAllowance) &&
                (isCardSelectPhase || isPendingSlow || state.spirit.madeFastCardIds.includes(cardId));

              return (
                <PowerCardTile
                  key={cardId}
                  card={card}
                  effectiveSpeed={effSpeed}
                  highlightClass={`${effSpeed === 'fast' ? 'is-fast' : 'is-slow'} ${isDone ? 'is-done' : ''}`}
                  footer={
                    <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', alignItems: 'center' }}>
                      {isCardSelectPhase && (
                        <button
                          onClick={() => onTogglePlayCard(cardId)}
                          className="mini-action-btn"
                        >
                          사용 취소
                        </button>
                      )}
                      {canConvertFast && (
                        <button
                          onClick={() => onToggleMakeFast(cardId)}
                          className="mini-action-btn"
                          style={{ background: '#ca8a04' }}
                        >
                          {state.spirit.madeFastCardIds.includes(cardId)
                            ? '느리게 되돌림'
                            : '⚡ 빠르게'}
                        </button>
                      )}
                      {isDone && (
                        <span style={{ fontSize: '11.5px', color: '#86efac', fontWeight: 700 }}>
                          ✓ 처리 완료
                        </span>
                      )}
                    </div>
                  }
                />
              );
            })}
          </div>
        </div>
      )}

      {/* 손패 카드 */}
      <div className="panel-box">
        <div className="section-head">
          <span>
            🃏 [{spiritDef.name}] 손패 ({state.spirit.handCardIds.length}장)
          </span>
          <span className="mini-label">
            버린 더미 {state.spirit.discardCardIds.length}장
          </span>
        </div>
        <div className="real-cards-grid">
          {state.spirit.handCardIds.map((cardId) => {
            const card = POWER_CARDS[cardId];
            if (!card) return null;
            const affordable = state.spirit.energy >= card.cost;
            const canSelect =
              isCardSelectPhase &&
              affordable &&
              state.spirit.playedCardIds.length < cardLimit;

            return (
              <PowerCardTile
                key={cardId}
                card={card}
                footer={
                  isCardSelectPhase ? (
                    <button
                      disabled={!canSelect}
                      onClick={() => onTogglePlayCard(cardId)}
                      className={`choice-btn ${canSelect ? 'active' : ''}`}
                      style={{ width: '100%' }}
                    >
                      {affordable
                        ? state.spirit.playedCardIds.length >= cardLimit
                          ? `사용 한도(${cardLimit}장) 도달`
                          : '이번 턴 사용하기'
                        : '에너지 부족'}
                    </button>
                  ) : null
                }
              />
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderLogs = () => (
    <div className="panel-box">
      <div className="section-head">
        <span>📜 게임 진행 기록 (규칙 계산 확인)</span>
      </div>
      <div className="logs-scroll-list">
        {state.logs.map((log) => (
          <div key={log.id} className={`log-row tone-${log.tone}`}>
            <strong>[{log.turn}턴]</strong> {log.message}
            {log.detail && <div className="log-detail">↳ {log.detail}</div>}
          </div>
        ))}
      </div>
    </div>
  );

  // 모바일 뷰: 'spirit' (실물 정령 보드 + 해설) vs 'cards' (카드 + 기록)
  if (mobilePane === 'spirit') {
    return (
      <div className="spirit-panel-shell">
        <SpiritPanelBoard
          state={state}
          onConvertPresenceToBeast={onConvertPresenceToBeast}
          onToggleGreenSacrifice={onToggleGreenSacrifice}
        />
        {renderElementStrip()}
        {renderLoreAndInnates()}
      </div>
    );
  }

  if (mobilePane === 'cards') {
    return (
      <div className="spirit-panel-shell">
        <div className="panel-tab-bar" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
          <button
            onClick={() => setMobileCardsSubTab('cards')}
            className={`panel-tab-btn ${mobileCardsSubTab === 'cards' ? 'active' : ''}`}
          >
            🃏 능력 카드
            {totalRunnableCount > 0 && (
              <span className="badge-mini badge-info">{totalRunnableCount}</span>
            )}
          </button>
          <button
            onClick={() => setMobileCardsSubTab('logs')}
            className={`panel-tab-btn ${mobileCardsSubTab === 'logs' ? 'active' : ''}`}
          >
            📜 기록 ({state.logs.length})
          </button>
        </div>
        {mobileCardsSubTab === 'cards' ? renderCardsSection() : renderLogs()}
      </div>
    );
  }

  // 데스크톱 뷰: 상단에 실물 정령 보드 상시 노출 + 하단에 3탭
  return (
    <div className="spirit-panel-shell">
      <SpiritPanelBoard
        state={state}
        onConvertPresenceToBeast={onConvertPresenceToBeast}
        onToggleGreenSacrifice={onToggleGreenSacrifice}
      />

      <div className="panel-tab-bar">
        <button
          onClick={() => setDesktopTab('cards')}
          className={`panel-tab-btn ${desktopTab === 'cards' ? 'active' : ''}`}
        >
          🃏 능력 카드
          {totalRunnableCount > 0 && (
            <span className="badge-mini badge-info">{totalRunnableCount}</span>
          )}
        </button>
        <button
          onClick={() => setDesktopTab('lore')}
          className={`panel-tab-btn ${desktopTab === 'lore' ? 'active' : ''}`}
        >
          🇰🇷 정령 해설·타고난 능력
        </button>
        <button
          onClick={() => setDesktopTab('logs')}
          className={`panel-tab-btn ${desktopTab === 'logs' ? 'active' : ''}`}
        >
          📜 기록 ({state.logs.length})
        </button>
      </div>

      {desktopTab === 'cards' && renderCardsSection()}
      {desktopTab === 'lore' && renderLoreAndInnates()}
      {desktopTab === 'logs' && renderLogs()}
    </div>
  );
};
