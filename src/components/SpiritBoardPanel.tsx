import React, { useState } from 'react';
import { POWER_CARDS } from '../data/cards';
import { ELEMENT_META, SPIRITS } from '../data/spirits';
import {
  formatLandRef,
  getActiveElements,
  getCurrentCardPlaysLimit,
  getCurrentEnergyIncome,
  getEffectiveCardSpeed,
  getSpiritPresence,
  getTotalFastConversionAllowance,
  getUnlockedInnateThresholds,
  meetsElementThreshold,
} from '../engine/helpers';
import type { ElementType, GameState } from '../types/game';

interface SpiritBoardPanelProps {
  state: GameState;
  mobilePane?: 'cards' | 'info';
  onTogglePlayCard: (cardId: string) => void;
  onToggleMakeFast: (cardId: string) => void;
  onActivatePower: (sourceType: 'card' | 'innate', sourceId: string, spiritIndex?: number) => void;
  onSkipCard: (cardId: string, spiritIndex?: number) => void;
  onConvertPresenceToBeast: (landId: number, spiritIndex?: number) => void;
}

export const SpiritBoardPanel: React.FC<SpiritBoardPanelProps> = ({
  state,
  mobilePane,
  onTogglePlayCard,
  onToggleMakeFast,
  onActivatePower,
  onSkipCard,
  onConvertPresenceToBeast,
}) => {
  const [innerTab, setInnerTab] = useState<'cards' | 'spirit' | 'logs'>('cards');
  const [infoSubTab, setInfoSubTab] = useState<'spirit' | 'logs'>('spirit');
  const [openTipCardId, setOpenTipCardId] = useState<string | null>(null);

  // 모바일 뷰일 때 하단 네비게이션('cards' vs 'info')과 탭을 자연스럽게 연결
  const activeTab =
    mobilePane === 'cards'
      ? 'cards'
      : mobilePane === 'info'
        ? infoSubTab
        : innerTab;
  const spiritDef = SPIRITS[state.spirit.id];
  const activeElements = getActiveElements(state);
  const energyIncome = getCurrentEnergyIncome(state);
  const cardLimit = getCurrentCardPlaysLimit(state);
  const fastAllowance = getTotalFastConversionAllowance(state);
  const usedFastConversions = state.spirit.madeFastCardIds.length;

  const isCardSelectPhase = state.phase === 'spirit_cards';
  const isFastPhase = state.phase === 'fast_powers';
  const isSlowPhase = state.phase === 'slow_powers';

  // 빠른/느린 능력 단계에 모든 참여 정령의 즉시 발동 가능한 능력 모음
  const runnableAbilities: {
    spiritIndex: number;
    spiritName: string;
    themeColor: string;
    sourceType: 'card' | 'innate';
    sourceId: string;
    title: string;
    description: string;
    speed: 'fast' | 'slow';
  }[] = [];

  if (isFastPhase || isSlowPhase) {
    state.spirits.forEach((sp, sIdx) => {
      const def = SPIRITS[sp.id];
      const pendingIds = isFastPhase ? sp.pendingFastCardIds : sp.pendingSlowCardIds;
      for (const cid of pendingIds) {
        const card = POWER_CARDS[cid];
        if (!card) continue;
        runnableAbilities.push({
          spiritIndex: sIdx,
          spiritName: def.name,
          themeColor: def.themeColor,
          sourceType: 'card',
          sourceId: cid,
          title: card.name,
          description: card.description,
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
        runnableAbilities.push({
          spiritIndex: sIdx,
          spiritName: def.name,
          themeColor: def.themeColor,
          sourceType: 'innate',
          sourceId: innate.id,
          title: `타고난: ${innate.name}`,
          description: unlocked.map((u) => u.description).join(' / '),
          speed: innate.speed,
        });
      }
    });
  }

  // 사나운 송곳니: 현신 -> 야수 전환 가능 구역
  const beastConvertibleLands =
    state.spirit.id === 'fangs' &&
    !state.spirit.convertedPresenceToBeastThisTurn &&
    (isFastPhase || isSlowPhase)
      ? state.lands.filter(
          (l) =>
            getSpiritPresence(l, 'fangs') > 0 &&
            (l.terrain === 'jungle' || l.beasts > 0)
        )
      : [];

  return (
    <div className="spirit-panel-shell">
      {/* 데스크톱: 3단 탭 헤더 / 모바일 info 탭: 2단 서브 탭 */}
      {mobilePane !== 'cards' && (
        <div
          className="panel-tab-bar"
          style={
            mobilePane === 'info'
              ? { gridTemplateColumns: 'repeat(2, 1fr)' }
              : undefined
          }
        >
          {mobilePane !== 'info' && (
            <button
              onClick={() => setInnerTab('cards')}
              className={`panel-tab-btn ${activeTab === 'cards' ? 'active' : ''}`}
            >
              🃏 카드·능력
              {runnableAbilities.length > 0 && (
                <span className="badge-mini badge-info">{runnableAbilities.length}</span>
              )}
            </button>
          )}
          <button
            onClick={() =>
              mobilePane === 'info' ? setInfoSubTab('spirit') : setInnerTab('spirit')
            }
            className={`panel-tab-btn ${activeTab === 'spirit' ? 'active' : ''}`}
          >
            📊 트랙·정령
          </button>
          <button
            onClick={() =>
              mobilePane === 'info' ? setInfoSubTab('logs') : setInnerTab('logs')
            }
            className={`panel-tab-btn ${activeTab === 'logs' ? 'active' : ''}`}
          >
            📜 기록 ({state.logs.length})
          </button>
        </div>
      )}

      {/* ================= 탭 1: 카드 · 능력 ================= */}
      {activeTab === 'cards' && (
        <div className="tab-content-stack">
          {/* 컴팩트 활성 원소 바 */}
          <div className="panel-box compact-box">
            <div className="element-mini-strip">
              <span className="mini-label">원소:</span>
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
                    {meta.symbol}
                    {count}
                  </span>
                );
              })}
            </div>

            {beastConvertibleLands.length > 0 && (
              <div className="fangs-convert-bar">
                <span>🐾 포식자 부르기 (현신→야수):</span>
                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                  {beastConvertibleLands.map((l) => (
                    <button
                      key={l.id}
                      onClick={() => onConvertPresenceToBeast(l.id, state.activeSpiritIndex)}
                      className="mini-action-btn"
                      style={{ background: '#ea580c' }}
                    >
                      {formatLandRef(l)} 전환
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 빠른/느린 능력 단계: 실행 대기 능력 모음 (투핸드 통합 표시) */}
          {(isFastPhase || isSlowPhase) && (
            <div className="panel-box highlight-box">
              <div className="section-head">
                <span>
                  ⚡ 지금 발동 가능한 {isFastPhase ? '빠른 능력 (🕊️)' : '느린 능력 (🐢)'}
                </span>
                <span className="mini-label">{runnableAbilities.length}개 남음</span>
              </div>
              {runnableAbilities.length === 0 ? (
                <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                  이번 단계에 실행할 능력이 없습니다. 위 액션 배너에서 다음 단계로 넘어가세요.
                </div>
              ) : (
                <div className="cards-grid">
                  {runnableAbilities.map((ab) => (
                    <div
                      key={`${ab.spiritIndex}_${ab.sourceType}_${ab.sourceId}`}
                      className="power-card-item runnable"
                      style={{ borderLeft: `3px solid ${ab.themeColor}` }}
                    >
                      <div className="card-head-row">
                        <strong style={{ fontSize: '12.5px' }}>
                          {ab.speed === 'fast' ? '🕊️' : '🐢'} {ab.title}
                        </strong>
                        {state.spirits.length > 1 && (
                          <span className="spirit-tag" style={{ background: ab.themeColor }}>
                            {ab.spiritName.slice(0, 4)}
                          </span>
                        )}
                      </div>
                      <div className="card-desc">{ab.description}</div>
                      <div className="card-btn-row">
                        <button
                          disabled={Boolean(state.pendingInteraction)}
                          onClick={() =>
                            onActivatePower(ab.sourceType, ab.sourceId, ab.spiritIndex)
                          }
                          className="choice-btn active"
                          style={{ flex: 1 }}
                        >
                          능력 실행
                        </button>
                        {ab.sourceType === 'card' && (
                          <button
                            disabled={Boolean(state.pendingInteraction)}
                            onClick={() => onSkipCard(ab.sourceId, ab.spiritIndex)}
                            className="mini-action-btn"
                          >
                            건너뜀
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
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
              <div className="cards-grid">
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
                    <div
                      key={cardId}
                      className={`power-card-item ${effSpeed === 'fast' ? 'is-fast' : 'is-slow'} ${isDone ? 'is-done' : ''}`}
                    >
                      <div className="card-head-row">
                        <strong style={{ fontSize: '12.5px' }}>
                          {effSpeed === 'fast' ? '🕊️' : '🐢'} {card.name}
                        </strong>
                        <span className="cost-badge">비용 {card.cost}</span>
                      </div>
                      <div className="card-meta">
                        {card.elements.map((e) => ELEMENT_META[e].symbol).join('')} · 사거리{' '}
                        {card.targetCondition.range < 0 ? '자신' : card.targetCondition.range}
                        {card.targetCondition.requiresSacredSiteOrigin ? '(성지)' : ''}
                      </div>
                      <div className="card-desc">{card.description}</div>
                      <div className="card-btn-row">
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
                          <span style={{ fontSize: '11px', color: '#86efac' }}>✓ 완료</span>
                        )}
                      </div>
                    </div>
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
            <div className="cards-grid">
              {state.spirit.handCardIds.map((cardId) => {
                const card = POWER_CARDS[cardId];
                if (!card) return null;
                const affordable = state.spirit.energy >= card.cost;
                const canSelect =
                  isCardSelectPhase &&
                  affordable &&
                  state.spirit.playedCardIds.length < cardLimit;

                return (
                  <div key={cardId} className="power-card-item">
                    <div className="card-head-row">
                      <strong style={{ fontSize: '12.5px' }}>
                        {card.speed === 'fast' ? '🕊️' : '🐢'} {card.name}
                      </strong>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {card.ruleTip && (
                          <button
                            onClick={() =>
                              setOpenTipCardId(openTipCardId === cardId ? null : cardId)
                            }
                            className="tip-dot-btn"
                            title="규칙 팁 보기"
                          >
                            ?
                          </button>
                        )}
                        <span className={`cost-badge ${affordable ? '' : 'unaffordable'}`}>
                          {card.cost}
                        </span>
                      </div>
                    </div>
                    <div className="card-meta">
                      {card.elements.map((e) => ELEMENT_META[e].symbol).join('')} · 사거리{' '}
                      {card.targetCondition.range < 0 ? '자신' : card.targetCondition.range}
                      {card.targetCondition.requiresSacredSiteOrigin ? '(성지)' : ''}
                      {card.category === 'major' && (
                        <span style={{ color: '#f472b6', fontWeight: 700 }}> [주요]</span>
                      )}
                    </div>
                    <div className="card-desc">{card.description}</div>
                    {card.threshold && (
                      <div style={{ fontSize: '11px', color: '#f9a8d4', marginTop: '3px' }}>
                        ✦ {card.threshold.description}
                      </div>
                    )}
                    {openTipCardId === cardId && card.ruleTip && (
                      <div className="card-rule-tip">💡 {card.ruleTip}</div>
                    )}
                    {isCardSelectPhase && (
                      <button
                        disabled={!canSelect}
                        onClick={() => onTogglePlayCard(cardId)}
                        className={`choice-btn ${canSelect ? 'active' : ''}`}
                        style={{ marginTop: '6px', width: '100%' }}
                      >
                        {affordable
                          ? state.spirit.playedCardIds.length >= cardLimit
                            ? `사용 한도(${cardLimit}장) 도달`
                            : '이번 턴 사용하기'
                          : '에너지 부족'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================= 탭 2: 트랙 · 정령 ================= */}
      {activeTab === 'spirit' && (
        <div className="tab-content-stack">
          {/* 정령 요약 & 특수 규칙 */}
          <div className="panel-box">
            <div style={{ fontSize: '15px', fontWeight: 800, color: '#fde047' }}>
              {spiritDef.name}{' '}
              <span style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 500 }}>
                ({spiritDef.source} · {spiritDef.complexity})
              </span>
            </div>
            <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '3px' }}>
              {spiritDef.summary}
            </div>
            <div
              style={{
                marginTop: '8px',
                padding: '8px 10px',
                borderRadius: '8px',
                background: 'rgba(30,41,59,0.75)',
                borderLeft: `3px solid ${spiritDef.themeColor}`,
              }}
            >
              {spiritDef.specialRules.map((sr, i) => (
                <div key={i} style={{ fontSize: '12px', color: '#e2e8f0' }}>
                  <strong style={{ color: '#fde047' }}>★ {sr.title}:</strong> {sr.description}
                </div>
              ))}
            </div>
          </div>

          {/* 현신 트랙 */}
          <div className="panel-box">
            <div className="section-head">
              <span>📊 현신 트랙 (턴마다 수입 증가)</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px' }}>
              <div className="track-row">
                <span className="track-label" style={{ color: '#fde047' }}>
                  ⚡ 에너지 ({energyIncome}):
                </span>
                <div className="track-slots">
                  {spiritDef.energyTrack.map((slot, idx) => {
                    const revealed = idx <= state.spirit.energyPresenceRemoved;
                    return (
                      <div
                        key={idx}
                        className={`track-slot ${revealed ? 'revealed-energy' : ''} ${
                          idx === state.spirit.energyPresenceRemoved ? 'current-energy' : ''
                        }`}
                      >
                        {revealed ? (
                          <>
                            {slot.value}
                            {slot.element ? ELEMENT_META[slot.element].symbol : ''}
                          </>
                        ) : (
                          '🔵'
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="track-row">
                <span className="track-label" style={{ color: '#7dd3fc' }}>
                  🃏 카드 수 ({cardLimit}):
                </span>
                <div className="track-slots">
                  {spiritDef.cardPlaysTrack.map((slot, idx) => {
                    const revealed = idx <= state.spirit.playsPresenceRemoved;
                    return (
                      <div
                        key={idx}
                        className={`track-slot ${revealed ? 'revealed-plays' : ''} ${
                          idx === state.spirit.playsPresenceRemoved ? 'current-plays' : ''
                        }`}
                      >
                        {revealed ? (
                          <>
                            {slot.value}
                            {slot.element ? ELEMENT_META[slot.element].symbol : ''}
                            {slot.reclaimOne ? '♻️' : ''}
                          </>
                        ) : (
                          '🔵'
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* 타고난 능력 전체 표 */}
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
                      <strong style={{ fontSize: '12.5px' }}>
                        {innate.speed === 'fast' ? '🕊️ [빠름]' : '🐢 [느림]'} {innate.name}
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

          {/* 버린 더미 확인 */}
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
      )}

      {/* ================= 탭 3: 진행 기록 ================= */}
      {activeTab === 'logs' && (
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
      )}
    </div>
  );
};
