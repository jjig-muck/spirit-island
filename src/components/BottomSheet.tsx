import React, { useState } from 'react';
import { ADVERSARIES } from '../data/adversaries';
import { TERRAIN_META } from '../data/boards';
import { POWER_CARDS } from '../data/cards';
import { ELEMENT_META, SPIRITS } from '../data/spirits';
import { countPiecesOnLand } from '../engine/gameEngine';
import {
  formatLandRef,
  getActiveElements,
  getCurrentCardPlaysLimit,
  getEffectiveDefend,
  getSpiritPresence,
  getTotalFastConversionAllowance,
  getUnlockedInnateThresholds,
  isMapTargetingInteraction,
  isSacredSite,
  matchesInvaderCard,
  meetsElementThreshold,
} from '../engine/helpers';
import { useLocalization } from '../hooks/useLocalization';
import type { GameState, PieceGroupType } from '../types/game';
import type { GameRecordsSummary } from '../utils/storage';
import type { HandCardEntry } from './BottomHandDock';
import {
  LocalizedBlightCardImg,
  LocalizedEventCardImg,
} from './LocalizedSpecialCard';
import { PowerCardTile } from './PowerCardTile';
import { SpiritPanelBoard } from './SpiritPanelBoard';

export type ActiveSheet =
  | null
  | { kind: 'card'; entry: HandCardEntry }
  | { kind: 'land'; landId: number }
  | { kind: 'spirit'; spiritIndex?: number }
  | { kind: 'invaders' }
  | { kind: 'log' }
  | { kind: 'menu' }
  | { kind: 'records' }
  | { kind: 'growth' };

interface BottomSheetProps {
  state: GameState;
  activeSheet: ActiveSheet;
  canUndo: boolean;
  fxOn: boolean;
  autoReveal: boolean;
  records: GameRecordsSummary;
  onClose: () => void;
  onUndo: () => void;
  onToggleFx: () => void;
  onToggleAutoReveal: () => void;
  onOpenSheet: (sheet: ActiveSheet) => void;
  onOpenRulebook: () => void;
  onOpenSetup: () => void;
  // 카드/능력/성장 핸들러
  onSelectGrowth: (growthId: string) => void;
  onTogglePlayCard: (cardId: string) => void;
  onToggleMakeFast: (cardId: string) => void;
  onActivatePower: (sourceType: 'card' | 'innate', sourceId: string, spiritIndex?: number) => void;
  onSkipCard: (cardId: string, spiritIndex?: number) => void;
  onConvertPresenceToBeast: (landId: number, spiritIndex?: number) => void;
  // 대기 인터랙션 핸들러
  onDrawDeckChoice: (deckType: 'minor' | 'major') => void;
  onPickDraftCard: (cardId: string) => void;
  onForgetCard: (cardId: string) => void;
  onSelectReclaimOne: (cardId: string) => void;
  onSelectTargetSpirit: (spiritIndex: number) => void;
  onApplyDamage: (targetType: 'explorer' | 'town' | 'city') => void;
  onFinishDamage: () => void;
  onApplyDahanCounter: (targetType: 'explorer' | 'town' | 'city') => void;
  onAutoDahanCounter: () => void;
  onApplyDestroy: (targetType: 'explorer' | 'town' | 'city') => void;
  onMovePushGather: (pt: PieceGroupType, otherLandId: number, followThunder: boolean) => void;
  onFinishPushGather: () => void;
  onApplyStrife: (targetType: 'explorer' | 'town' | 'city') => void;
  onSelectPowerChoice: (optionId: string) => void;
  onResolveGreenSacrifice: (sacrifice: boolean) => void;
  onResolveBlightChoice: (optionId: string) => void;
  onResolveEventChoice: (choiceId: string) => void;
  onSelectEventDiscardCard: (cardId: string) => void;
  onAdvanceEventStep: () => void;
}

const PIECE_LABELS: Record<PieceGroupType, string> = {
  explorer: '👤탐험가',
  town: '🏠마을',
  city: '🏰도시',
  dahan: '🛖다한',
  beasts: '🐾야수',
  wilds: '🌿덤불',
  disease: '🦠질병',
  strife: '⚔️투쟁',
};

export const BottomSheet: React.FC<BottomSheetProps> = ({
  state,
  activeSheet,
  canUndo,
  fxOn,
  autoReveal,
  records,
  onClose,
  onUndo,
  onToggleFx,
  onToggleAutoReveal,
  onOpenSheet,
  onOpenRulebook,
  onOpenSetup,
  onSelectGrowth,
  onTogglePlayCard,
  onToggleMakeFast,
  onActivatePower,
  onSkipCard,
  onConvertPresenceToBeast,
  onDrawDeckChoice,
  onPickDraftCard,
  onForgetCard,
  onSelectReclaimOne,
  onSelectTargetSpirit,
  onApplyDamage,
  onFinishDamage,
  onApplyDahanCounter,
  onAutoDahanCounter,
  onApplyDestroy,
  onMovePushGather,
  onFinishPushGather,
  onApplyStrife,
  onSelectPowerChoice,
  onResolveGreenSacrifice,
  onResolveBlightChoice,
  onResolveEventChoice,
  onSelectEventDiscardCard,
  onAdvanceEventStep,
}) => {
  const { koreanOverlay, toggleKoreanOverlay } = useLocalization();
  const [followThunderspeaker, setFollowThunderspeaker] = useState(true);

  const pending = state.pendingInteraction;
  const hasBlockingSheet = Boolean(pending && !isMapTargetingInteraction(pending));

  if (!hasBlockingSheet && !activeSheet) return null;

  // ================= 1. 필수 인터랙션 시트 =================
  if (hasBlockingSheet && pending) {
    const spiritDef = SPIRITS[state.spirit.id];
    return (
      <div className="si-scrim" role="presentation">
        <div className="si-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
          <div className="si-sheet-grab" />

          {pending.type === 'draft_power_card' && (
            <>
              {pending.offeredCards.length === 0 ? (
                <>
                  <h3>🃏 [{spiritDef.name}] 능력 카드 1장 획득</h3>
                  <div className="si-sheet-sub">
                    4장을 뽑아 1장을 고릅니다. 주요 능력은 강력하지만 기존 카드 1장을 영구히 잊어야 합니다.
                  </div>
                  <div className="si-sheet-opts">
                    <button onClick={() => onDrawDeckChoice('minor')} className="si-btn pri">
                      보조 능력 카드 4장 뽑기
                    </button>
                    <button onClick={() => onDrawDeckChoice('major')} className="si-btn">
                      주요 능력 카드 4장 뽑기 (카드 1장 잊기)
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h3>
                    ✨ {pending.deckType === 'minor' ? '보조 능력' : '주요 능력'} 4장 중 1장 선택
                  </h3>
                  <div className="real-cards-grid" style={{ marginTop: '8px' }}>
                    {pending.offeredCards.map((c) => (
                      <PowerCardTile
                        key={c.id}
                        card={c}
                        footer={
                          <button
                            onClick={() => onPickDraftCard(c.id)}
                            className="choice-btn active"
                            style={{ width: '100%' }}
                          >
                            이 카드 선택
                          </button>
                        }
                      />
                    ))}
                  </div>
                </>
              )}
            </>
          )}

          {pending.type === 'forget_card_for_major' && (
            <>
              <h3>🔥 주요 능력 [{pending.acquiredCard.name}] 획득 — 잊을 카드 1장 선택</h3>
              <div className="si-sheet-sub">
                원작 룰에 따라 손패 · 버림 더미 · 사용 중인 카드 · 또는 방금 뽑은 카드 자체 중 1장을 게임에서 영구 제거합니다.
              </div>
              <div className="si-sheet-opts">
                {state.spirit.handCardIds.map((cid) => (
                  <button key={`fh_${cid}`} onClick={() => onForgetCard(cid)} className="si-btn">
                    [손패] {POWER_CARDS[cid]?.name ?? cid} 잊기
                  </button>
                ))}
                {state.spirit.discardCardIds.map((cid) => (
                  <button key={`fd_${cid}`} onClick={() => onForgetCard(cid)} className="si-btn">
                    [버린 더미] {POWER_CARDS[cid]?.name ?? cid} 잊기
                  </button>
                ))}
                {state.spirit.playedCardIds.map((cid) => (
                  <button key={`fp_${cid}`} onClick={() => onForgetCard(cid)} className="si-btn">
                    [사용 중] {POWER_CARDS[cid]?.name ?? cid} 잊기
                  </button>
                ))}
                <button
                  onClick={() => onForgetCard(pending.acquiredCard.id)}
                  className="si-btn danger"
                >
                  [새 카드 포기] {pending.acquiredCard.name} 잊기 (기존 카드 유지)
                </button>
              </div>
            </>
          )}

          {pending.type === 'select_reclaim_one' && (
            <>
              <h3>♻️ 버린 카드 1장 되찾기</h3>
              <div className="si-sheet-sub">손으로 되돌릴 카드 1장을 선택하세요.</div>
              <div className="real-cards-grid" style={{ marginTop: '8px' }}>
                {(state.spirits[pending.spiritIndex]?.discardCardIds ?? []).map((cid) => {
                  const card = POWER_CARDS[cid];
                  if (!card) return null;
                  return (
                    <PowerCardTile
                      key={`rec_${cid}`}
                      card={card}
                      footer={
                        <button
                          onClick={() => onSelectReclaimOne(cid)}
                          className="choice-btn active"
                          style={{ width: '100%' }}
                        >
                          이 카드 되찾기
                        </button>
                      }
                    />
                  );
                })}
              </div>
            </>
          )}

          {pending.type === 'select_target_spirit' && (
            <>
              <h3>🤝 [{pending.powerName}] — 대상 정령 선택</h3>
              <div className="si-sheet-sub">이 지원 능력의 효과를 받을 정령을 고르세요.</div>
              <div className="si-sheet-opts">
                {state.spirits.map((sp, idx) => {
                  const def = SPIRITS[sp.id];
                  return (
                    <button
                      key={sp.id}
                      onClick={() => onSelectTargetSpirit(idx)}
                      className="si-btn"
                      style={{ borderColor: def.themeColor }}
                    >
                      {idx + 1}. {def.name} (⚡{sp.energy} · 낸 카드 {sp.playedCardIds.length}장)
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {pending.type === 'resolve_damage_allocation' && (() => {
            const land = state.lands.find((l) => l.id === pending.landId);
            if (!land) return null;
            return (
              <>
                <h3>
                  💥 [{pending.powerName}] {formatLandRef(land)} 피해 배분 (남음: {pending.remainingDamage})
                </h3>
                <div className="si-sheet-sub">피해를 입힐 침략자 개체를 고르세요.</div>
                <div className="si-sheet-opts">
                  <button
                    disabled={land.explorers.length === 0}
                    onClick={() => onApplyDamage('explorer')}
                    className="si-btn"
                  >
                    👤 탐험가 ({land.explorers.length}체 · 남은 HP 1)
                  </button>
                  <button
                    disabled={land.towns.length === 0}
                    onClick={() => onApplyDamage('town')}
                    className="si-btn"
                  >
                    🏠 마을 ({land.towns.length}체 · 남은 HP {land.towns[0] ? 2 - land.towns[0].damage : '-'})
                  </button>
                  <button
                    disabled={land.cities.length === 0}
                    onClick={() => onApplyDamage('city')}
                    className="si-btn"
                  >
                    🏰 도시 ({land.cities.length}체 · 남은 HP {land.cities[0] ? 3 - land.cities[0].damage : '-'})
                  </button>
                  <button onClick={onFinishDamage} className="si-btn pri">
                    배분 완료
                  </button>
                </div>
              </>
            );
          })()}

          {pending.type === 'resolve_dahan_counter' && (() => {
            const land = state.lands.find((l) => l.id === pending.landId);
            if (!land) return null;
            return (
              <>
                <h3>
                  ⚔️ [다한 반격] {formatLandRef(land)} 피해 배분 (남음: {pending.remainingDamage})
                </h3>
                <div className="si-sheet-sub">
                  원작 룰: 살아남은 다한의 반격 피해를 원하는 침략자에게 직접 배분합니다.
                </div>
                <div className="si-sheet-opts">
                  {land.cities.length > 0 && (
                    <button onClick={() => onApplyDahanCounter('city')} className="si-btn">
                      🏰 도시 타격 ({land.cities.length}체 · 남은 HP {3 - land.cities[0].damage})
                    </button>
                  )}
                  {land.towns.length > 0 && (
                    <button onClick={() => onApplyDahanCounter('town')} className="si-btn">
                      🏠 마을 타격 ({land.towns.length}체 · 남은 HP {2 - land.towns[0].damage})
                    </button>
                  )}
                  {land.explorers.length > 0 && (
                    <button onClick={() => onApplyDahanCounter('explorer')} className="si-btn">
                      👤 탐험가 타격 ({land.explorers.length}체 · HP 1)
                    </button>
                  )}
                  <button onClick={onAutoDahanCounter} className="si-btn pri">
                    ⚡ 최적 자동 배분
                  </button>
                </div>
              </>
            );
          })()}

          {pending.type === 'resolve_destroy_choice' && (() => {
            const land = state.lands.find((l) => l.id === pending.landId);
            if (!land) return null;
            const verb = pending.isDrown ? '익사' : '파괴';
            return (
              <>
                <h3>
                  {pending.isDrown ? '🌊' : '💥'} [{pending.powerName}] {formatLandRef(land)} {verb} 대상 (남음: {pending.remainingCount})
                </h3>
                <div className="si-sheet-opts">
                  {land.explorers.length > 0 && (
                    <button onClick={() => onApplyDestroy('explorer')} className="si-btn">
                      👤 탐험가 {verb}{pending.isDrown ? ' (익사 체력+1)' : ''}
                    </button>
                  )}
                  {land.towns.length > 0 && (
                    <button onClick={() => onApplyDestroy('town')} className="si-btn">
                      🏠 마을 {verb} (공포+1{pending.isDrown ? ', 익사 체력+2' : ''})
                    </button>
                  )}
                  {pending.target === 'anyInvader' && land.cities.length > 0 && (
                    <button onClick={() => onApplyDestroy('city')} className="si-btn">
                      🏰 도시 {verb} (공포+2{pending.isDrown ? ', 익사 체력+3' : ''})
                    </button>
                  )}
                </div>
              </>
            );
          })()}

          {pending.type === 'resolve_add_strife' && (() => {
            const land = state.lands.find((l) => l.id === pending.landId);
            if (!land) return null;
            return (
              <>
                <h3>
                  ⚔️ [{pending.powerName}] {formatLandRef(land)} 투쟁(Strife) 부착 (남음: {pending.remainingCount})
                </h3>
                <div className="si-sheet-sub">
                  투쟁 토큰을 붙일 침략자 말을 선택하세요. 투쟁이 붙은 말은 다음 약탈 때 공격력 0이 됩니다.
                </div>
                <div className="si-sheet-opts">
                  {land.cities.length > 0 && (
                    <button onClick={() => onApplyStrife('city')} className="si-btn">
                      🏰 도시에 부착 ({land.cities.length}체 · 현재 투쟁 {land.cities.reduce((a, c) => a + (c.strife ?? 0), 0)})
                    </button>
                  )}
                  {land.towns.length > 0 && (
                    <button onClick={() => onApplyStrife('town')} className="si-btn">
                      🏠 마을에 부착 ({land.towns.length}체 · 현재 투쟁 {land.towns.reduce((a, t) => a + (t.strife ?? 0), 0)})
                    </button>
                  )}
                  {land.explorers.length > 0 && (
                    <button onClick={() => onApplyStrife('explorer')} className="si-btn">
                      👤 탐험가에 부착 ({land.explorers.length}체 · 현재 투쟁 {land.explorers.reduce((a, e) => a + (e.strife ?? 0), 0)})
                    </button>
                  )}
                </div>
              </>
            );
          })()}

          {pending.type === 'select_power_choice' && (
            <>
              <h3>🌿 [{pending.powerName}] 효과 선택</h3>
              <div className="si-sheet-sub">원하는 효과를 선택해 적용하세요.</div>
              <div className="si-sheet-opts">
                {pending.options.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => onSelectPowerChoice(opt.id)}
                    className="si-btn pri"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {pending.type === 'resolve_push_gather' && (() => {
            const land = state.lands.find((l) => l.id === pending.landId);
            if (!land) return null;
            const adjLands = state.lands.filter((l) => land.adjacentIds.includes(l.id));
            const hasThunder = state.spirits.some((sp) => sp.id === 'thunderspeaker');
            const movesDahan = pending.allowedTypes.includes('dahan');
            return (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <h3 style={{ margin: 0 }}>
                    🌊 [{pending.powerName}]{' '}
                    {pending.mode === 'push'
                      ? `${formatLandRef(land)}에서 밀어내기`
                      : `${formatLandRef(land)}로 모으기`}{' '}
                    (남음: {pending.remainingCount})
                  </h3>
                  <button onClick={onFinishPushGather} className="si-btn sm pri">
                    이동 완료
                  </button>
                </div>

                {hasThunder && movesDahan && (
                  <label className="si-check-row">
                    <input
                      type="checkbox"
                      checked={followThunderspeaker}
                      onChange={(e) => setFollowThunderspeaker(e.target.checked)}
                    />
                    <span>🦅 다한의 동맹: 다한 이동 시 천둥의 대변자 현신 1개 동행</span>
                  </label>
                )}

                {pending.mode === 'push' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
                    {pending.allowedTypes.map((pt) => {
                      const cnt = countPiecesOnLand(land, pt);
                      if (cnt === 0) return null;
                      const canDrownInOcean =
                        state.spirits.some((sp) => sp.id === 'ocean') &&
                        land.isCoastal &&
                        (pt === 'explorer' || pt === 'town' || pt === 'city');
                      return (
                        <div key={pt} className="si-push-group">
                          <div className="si-push-label">
                            {PIECE_LABELS[pt]} ({cnt}개)
                          </div>
                          <div className="interaction-row-btns">
                            {canDrownInOcean && (
                              <button
                                onClick={() => onMovePushGather(pt, -1, followThunderspeaker)}
                                className="mini-action-btn"
                                style={{ background: '#1d4ed8', borderColor: '#60a5fa' }}
                              >
                                🌊 바다로 익사!
                              </button>
                            )}
                            {adjLands.map((adj) => (
                              <button
                                key={adj.id}
                                onClick={() => onMovePushGather(pt, adj.id, followThunderspeaker)}
                                className="mini-action-btn"
                              >
                                → {formatLandRef(adj)} ({TERRAIN_META[adj.terrain].short})
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
                    {adjLands.map((adj) => {
                      const avail = pending.allowedTypes.filter((pt) => countPiecesOnLand(adj, pt) > 0);
                      if (avail.length === 0) return null;
                      return (
                        <div key={adj.id} className="si-push-group">
                          <div className="si-push-label">
                            {formatLandRef(adj)} ({TERRAIN_META[adj.terrain].short})
                          </div>
                          <div className="interaction-row-btns">
                            {avail.map((pt) => (
                              <button
                                key={pt}
                                onClick={() => onMovePushGather(pt, adj.id, followThunderspeaker)}
                                className="mini-action-btn"
                              >
                                {PIECE_LABELS[pt]} ({countPiecesOnLand(adj, pt)}) 가져오기
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            );
          })()}

          {pending.type === 'confirm_green_sacrifice' && (() => {
            const land = state.lands.find((l) => l.id === pending.landId);
            if (!land) return null;
            return (
              <>
                <h3>
                  🌿 [숨 막히는 수풀] {formatLandRef(land)}{' '}
                  {pending.actionKind === 'ravage' ? '약탈' : '건설'} 저지 여부
                </h3>
                <div className="si-sheet-sub">
                  이 성지 구역에서 만연하는 푸른 수풀 현신 1개를 파괴(희생)해 이번{' '}
                  {pending.actionKind === 'ravage'
                    ? `약탈(예상 실피해 ${pending.expectedDamage ?? 0})`
                    : '건설'}
                  을 완전히 건너뛰시겠습니까?
                </div>
                <div className="si-sheet-opts">
                  <button onClick={() => onResolveGreenSacrifice(true)} className="si-btn pri">
                    ✅ 현신 1개 희생 → {pending.actionKind === 'ravage' ? '약탈' : '건설'} 건너뛰기
                  </button>
                  <button onClick={() => onResolveGreenSacrifice(false)} className="si-btn">
                    그대로 진행 (현신 보존)
                  </button>
                </div>
              </>
            );
          })()}

          {pending.type === 'select_blight_effect_choice' && (
            <>
              <h3>☢️ 황폐한 섬 효과 — [{pending.blightCardName}]</h3>
              <div className="si-sheet-sub">{pending.prompt}</div>
              <div className="si-sheet-opts">
                {pending.options.map((opt) => (
                  <button
                    key={opt.id}
                    disabled={opt.disabled}
                    onClick={() => onResolveBlightChoice(opt.id)}
                    className="si-btn pri"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {pending.type === 'resolve_event_card' && (
            <>
              <h3>🌿 사건 카드: {pending.eventCard.name}</h3>
              <div className="event-layout-row" style={{ marginTop: '8px' }}>
                <LocalizedEventCardImg card={pending.eventCard} className="event-card-img" />
                <div style={{ flex: 1, minWidth: '210px' }}>
                  <div className="si-sheet-sub" style={{ color: '#fed7aa' }}>
                    {pending.eventCard.topDescription}
                  </div>
                  {pending.step === 'choice' && (
                    <div className="si-sheet-opts" style={{ marginTop: '8px' }}>
                      <div style={{ fontSize: '12px', fontWeight: 700, color: '#fde047' }}>
                        1단계: 선택지를 고르세요
                      </div>
                      {pending.eventCard.choices.map((c) => {
                        const ok = c.canAfford(state);
                        return (
                          <button
                            key={c.id}
                            disabled={!ok}
                            onClick={() => onResolveEventChoice(c.id)}
                            className={`si-btn ${ok ? 'pri' : ''}`}
                          >
                            <strong>{c.label}</strong> ({c.costDescription})
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {pending.step === 'token' && (
                    <div style={{ marginTop: '8px' }}>
                      <div style={{ fontSize: '12px', fontWeight: 700, color: '#fde047', marginBottom: '4px' }}>
                        2단계: 토큰 사건
                      </div>
                      <div style={{ fontSize: '13px', color: '#f1f5f9', marginBottom: '10px' }}>
                        {pending.eventCard.tokenEffectDescription}
                      </div>
                      <button onClick={onAdvanceEventStep} className="si-btn pri">
                        토큰 효과 적용 → 다한 사건
                      </button>
                    </div>
                  )}
                  {pending.step === 'dahan' && (
                    <div style={{ marginTop: '8px' }}>
                      <div style={{ fontSize: '12px', fontWeight: 700, color: '#fde047', marginBottom: '4px' }}>
                        3단계: 다한 사건
                      </div>
                      <div style={{ fontSize: '13px', color: '#f1f5f9', marginBottom: '10px' }}>
                        {pending.eventCard.dahanEffectDescription}
                      </div>
                      <button onClick={onAdvanceEventStep} className="si-btn pri">
                        다한 효과 적용 → 공포/약탈 단계
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {pending.type === 'select_event_target' && pending.mode === 'discard_card' && (
            <>
              <h3>🌿 [{pending.eventCard.name}] 버릴 손패 선택</h3>
              <div className="si-sheet-sub">{pending.prompt}</div>
              <div className="real-cards-grid" style={{ marginTop: '8px' }}>
                {state.spirits.flatMap((sp) =>
                  sp.handCardIds.map((cid) => {
                    const card = POWER_CARDS[cid];
                    if (!card) return null;
                    return (
                      <PowerCardTile
                        key={`evd_${sp.id}_${cid}`}
                        card={card}
                        footer={
                          <button
                            onClick={() => onSelectEventDiscardCard(cid)}
                            className="choice-btn active"
                            style={{ width: '100%' }}
                          >
                            이 카드 버리기
                          </button>
                        }
                      />
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  if (!activeSheet) return null;

  // ================= 2. 일반 조회/액션 바텀 시트 =================
  return (
    <div className="si-scrim" onClick={onClose} role="presentation">
      <div className="si-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="si-sheet-grab" />

        {activeSheet.kind === 'card' && (() => {
          const entry = activeSheet.entry;
          const card = entry.card;
          const isCardSelect = state.phase === 'spirit_cards';
          const isFast = state.phase === 'fast_powers';
          const isSlow = state.phase === 'slow_powers';
          const cardLimit = getCurrentCardPlaysLimit(state);
          const fastAllowance = getTotalFastConversionAllowance(state);
          const usedFast = state.spirit.madeFastCardIds.length;
          const canConvert =
            (isCardSelect || isFast) &&
            card.speed === 'slow' &&
            entry.isPlayed &&
            (state.spirit.madeFastCardIds.includes(card.id) || usedFast < fastAllowance);

          return (
            <>
              <div className="si-sheet-card-top">
                <div className="si-sheet-card-preview">
                  <PowerCardTile card={card} effectiveSpeed={entry.effectiveSpeed} />
                </div>
                <div className="si-sheet-card-meta">
                  <h3>{card.name}</h3>
                  <div className="si-sheet-sub">{card.englishName}</div>
                  <div className="si-chip-row">
                    <span className="si-chip">비용 {card.cost}</span>
                    <span className="si-chip">
                      {entry.effectiveSpeed === 'fast' ? '🕊️ 빠름' : '🐢 느림'}
                    </span>
                    <span className="si-chip">
                      {card.targetCondition.targetSelf
                        ? '정령 자신'
                        : `사거리 ${card.targetCondition.range}`}
                    </span>
                  </div>
                  <div className="si-elem-list">
                    {card.elements.map((el) => (
                      <span key={el} className="element-pill has-val">
                        <img src={ELEMENT_META[el].icon} alt={ELEMENT_META[el].label} className="el-icon-xs" />
                        <span>{ELEMENT_META[el].label}</span>
                      </span>
                    ))}
                  </div>
                  <div className="si-card-text">{card.description}</div>
                  {card.threshold && (
                    <div className="si-card-thresh">{card.threshold.description}</div>
                  )}
                  {card.ruleTip && <div className="si-card-tip">💡 {card.ruleTip}</div>}
                </div>
              </div>

              <div className="si-sheet-btnrow">
                {isCardSelect && (
                  <button
                    disabled={
                      !entry.isPlayed &&
                      (state.spirit.energy < card.cost ||
                        state.spirit.playedCardIds.length >= cardLimit)
                    }
                    onClick={() => {
                      onTogglePlayCard(card.id);
                      onClose();
                    }}
                    className="si-btn pri"
                  >
                    {entry.isPlayed ? '사용 취소' : `이번 턴 사용 (⚡${card.cost})`}
                  </button>
                )}
                {canConvert && (
                  <button
                    onClick={() => {
                      onToggleMakeFast(card.id);
                      onClose();
                    }}
                    className="si-btn"
                  >
                    {state.spirit.madeFastCardIds.includes(card.id)
                      ? '느림으로 복구'
                      : '⚡ 빠른 능력으로 전환'}
                  </button>
                )}
                {(isFast || isSlow) && entry.isRunnable && (
                  <>
                    <button
                      onClick={() => {
                        onActivatePower('card', card.id, entry.spiritIndex);
                        onClose();
                      }}
                      className="si-btn pri"
                    >
                      ✨ 능력 발동
                    </button>
                    <button
                      onClick={() => {
                        onSkipCard(card.id, entry.spiritIndex);
                        onClose();
                      }}
                      className="si-btn"
                    >
                      건너뛰기
                    </button>
                  </>
                )}
                <button onClick={toggleKoreanOverlay} className="si-btn">
                  {koreanOverlay ? '🇺🇸 영문 카드' : '🇰🇷 한글판'}
                </button>
                <button onClick={onClose} className="si-btn">
                  닫기
                </button>
              </div>
            </>
          );
        })()}

        {activeSheet.kind === 'land' && (() => {
          const land = state.lands.find((l) => l.id === activeSheet.landId);
          if (!land) return null;
          const meta = TERRAIN_META[land.terrain];
          const defend = getEffectiveDefend(land, state.spirits);
          const willRavage = state.ravageSlot ? matchesInvaderCard(land, state.ravageSlot) : false;
          const willBuild = state.buildSlot ? matchesInvaderCard(land, state.buildSlot) : false;
          const adjLabels = land.adjacentIds
            .map((id) => state.lands.find((l) => l.id === id))
            .filter(Boolean)
            .map((l) => formatLandRef(l!));
          const fangsIdx = state.spirits.findIndex((sp) => sp.id === 'fangs');
          const canFangsConvert =
            fangsIdx >= 0 &&
            (state.phase === 'fast_powers' || state.phase === 'slow_powers') &&
            !state.spirits[fangsIdx].convertedPresenceToBeastThisTurn &&
            getSpiritPresence(land, 'fangs') > 0 &&
            (land.terrain === 'jungle' || land.beasts > 0);

          return (
            <>
              <h3>
                🗺️ {formatLandRef(land)} {meta.label} {land.isCoastal ? '🌊(해안)' : '(내륙)'}
              </h3>
              <div className="si-sheet-sub">
                인접 구역: {adjLabels.join(', ')}
                {willRavage && ' · 🔥이번 턴 약탈'}
                {willBuild && ' · 🔨이번 턴 건설'}
                {land.skipInvaderActions && ' · 🚫행동 차단됨'}
              </div>
              <div className="si-land-stats">
                <span>👤 탐험가: {land.explorers.length} (투쟁 {land.explorers.reduce((a, p) => a + (p.strife ?? 0), 0)})</span>
                <span>🏠 마을: {land.towns.length} (피해 {land.towns.map((p) => p.damage).join('/') || 0}, 투쟁 {land.towns.reduce((a, p) => a + (p.strife ?? 0), 0)})</span>
                <span>🏰 도시: {land.cities.length} (피해 {land.cities.map((p) => p.damage).join('/') || 0}, 투쟁 {land.cities.reduce((a, p) => a + (p.strife ?? 0), 0)})</span>
                <span>🛖 다한: {land.dahan.length}</span>
                <span>☠️ 황폐: {land.blight}</span>
                <span>🛡️ 방어: {defend}</span>
                {state.spirits.map((sp) => {
                  const cnt = getSpiritPresence(land, sp.id);
                  if (cnt === 0) return null;
                  return (
                    <span key={sp.id}>
                      ✨ {SPIRITS[sp.id].name}: {cnt}개 {isSacredSite(land, sp.id) ? '(성지)' : ''}
                    </span>
                  );
                })}
                <span>🐾 야수: {land.beasts} · 🌿 덤불: {land.wilds} · 🦠 질병: {land.disease} · ⚔️ 투쟁: {land.strife}</span>
              </div>
              <div className="si-sheet-btnrow">
                {canFangsConvert && (
                  <button
                    onClick={() => {
                      onConvertPresenceToBeast(land.id, fangsIdx);
                      onClose();
                    }}
                    className="si-btn pri"
                  >
                    🐾 현신 1 → 야수 1 전환
                  </button>
                )}
                <button onClick={onClose} className="si-btn">
                  닫기
                </button>
              </div>
            </>
          );
        })()}

        {activeSheet.kind === 'growth' && (() => {
          const sp = state.spirit;
          const spiritDef = SPIRITS[sp.id];
          const remainingPicks = sp.growthPicksRemaining ?? 1;
          return (
            <>
              <h3>
                🌱 [{spiritDef.name}] 성장 선택
                {spiritDef.growthPickCount === 2 ? ` (남은 선택 ${remainingPicks}/2)` : ''}
              </h3>
              <div className="si-sheet-sub">
                {spiritDef.growthPickCount === 2
                  ? `${spiritDef.name}은(는) 4개의 성장 옵션 중 서로 다른 2개를 차례대로 골라 실행합니다.`
                  : '이번 턴 실행할 성장 옵션을 선택하세요.'}
              </div>
              <div className="si-sheet-opts">
                {spiritDef.growthOptions.map((g) => {
                  const alreadyPicked = sp.pickedGrowthOptionIds?.includes(g.id);
                  const lackEnergy = Boolean(g.minEnergyCost && sp.energy < g.minEnergyCost);
                  const disabled = Boolean(alreadyPicked || lackEnergy);
                  return (
                    <button
                      key={g.id}
                      disabled={disabled}
                      onClick={() => {
                        onSelectGrowth(g.id);
                        onClose();
                      }}
                      className={`si-btn ${!disabled ? 'pri' : ''}`}
                    >
                      <div>
                        <strong>{g.title}</strong>
                        {alreadyPicked && ' (이번 턴 완료)'}
                        {lackEnergy && ` (에너지 ${g.minEnergyCost} 필요)`}
                      </div>
                      <div style={{ fontSize: '12px', color: '#cbd5e1', fontWeight: 400, marginTop: '3px' }}>
                        {g.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          );
        })()}

        {activeSheet.kind === 'spirit' && (() => {
          const sIdx = activeSheet.spiritIndex ?? state.activeSpiritIndex;
          const sp = state.spirits[sIdx] ?? state.spirit;
          const def = SPIRITS[sp.id];
          const els = getActiveElements(state, sIdx);
          const isFast = state.phase === 'fast_powers';
          const isSlow = state.phase === 'slow_powers';
          return (
            <>
              <h3>
                {def.name} ({def.englishName})
              </h3>
              <div className="si-sheet-sub">
                ⚡ 보유 에너지 {sp.energy} · 🃏 카드 {sp.playedCardIds.length}/
                {getCurrentCardPlaysLimit(state, sIdx)} · 🗑️ 버린 더미 {sp.discardCardIds.length}장
                {sp.id === 'ocean' &&
                  ` · 🌊 익사 풀 ${(sp.drownHealthPool ?? 0)}/${state.spirits.length}`}
              </div>

              <div style={{ margin: '8px 0' }}>
                <SpiritPanelBoard
                  state={{
                    ...state,
                    activeSpiritIndex: sIdx,
                    spirit: sp,
                  }}
                />
              </div>

              <div className="si-elem-list" style={{ marginBottom: '8px' }}>
                {(Object.keys(ELEMENT_META) as (keyof typeof ELEMENT_META)[]).map((el) => (
                  <span key={el} className={`element-pill ${els[el] > 0 ? 'has-val' : ''}`}>
                    <img src={ELEMENT_META[el].icon} alt="" className="el-icon-xs" />
                    <span>{els[el]}</span>
                  </span>
                ))}
              </div>

              {def.innatePowers.map((innate) => {
                const unlocked = getUnlockedInnateThresholds(innate, els);
                const used = sp.usedInnateIds.includes(innate.id);
                const canUse =
                  unlocked.length > 0 &&
                  !used &&
                  !state.pendingInteraction &&
                  ((innate.speed === 'fast' && isFast) || (innate.speed === 'slow' && isSlow));
                return (
                  <div key={innate.id} className="innate-box" style={{ marginBottom: '8px' }}>
                    <div className="card-head-row">
                      <strong>
                        {innate.speed === 'fast' ? '🕊️ ' : '🐢 '}
                        {innate.name}
                      </strong>
                      <button
                        disabled={!canUse}
                        onClick={() => {
                          onActivatePower('innate', innate.id, sIdx);
                          onClose();
                        }}
                        className={`mini-action-btn ${canUse ? 'btn-purple-solid' : ''}`}
                      >
                        {used ? '사용 완료' : canUse ? '발동' : '조건 미달'}
                      </button>
                    </div>
                    {innate.thresholds.map((t, ti) => {
                      const met = meetsElementThreshold(els, t.elements);
                      return (
                        <div key={ti} className={`innate-tier ${met ? 'met' : ''}`}>
                          {met ? '✅ ' : '⬜ '}
                          {t.description}
                        </div>
                      );
                    })}
                  </div>
                );
              })}

              {sp.discardCardIds.length > 0 && (
                <div style={{ marginTop: '8px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#94a3b8', marginBottom: '4px' }}>
                    🗑️ 버린 더미 ({sp.discardCardIds.length}장)
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                    {sp.discardCardIds.map((cid) => (
                      <span key={cid} className="discard-chip">
                        {POWER_CARDS[cid]?.name ?? cid}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="si-sheet-btnrow">
                <button onClick={onClose} className="si-btn pri">
                  닫기
                </button>
              </div>
            </>
          );
        })()}

        {activeSheet.kind === 'invaders' && (() => {
          const adv = ADVERSARIES[state.adversaryId] ?? ADVERSARIES.none;
          const victoryText =
            state.terrorLevel === 1
              ? '모든 침략자(탐험가·마을·도시) 제거 시 승리'
              : state.terrorLevel === 2
                ? '모든 건물(마을·도시) 제거 시 승리'
                : '모든 도시만 제거 시 승리!';
          return (
            <>
              <h3>⚔️ 침략자 · 역병 · 공포 현황</h3>
              <div className="si-sheet-sub">
                🏆 공포 Lv.{state.terrorLevel}: {victoryText} · 공포 덱 {state.fearDeck.length}장 남음
              </div>
              <div className="si-land-stats" style={{ marginBottom: '10px' }}>
                <span>🔥 약탈 예정: {state.ravageSlot?.label ?? '없음'}</span>
                <span>🔨 건설 예정: {state.buildSlot?.label ?? '없음'}</span>
                <span>🧭 탐험 카드 잔여: {state.invaderDeck.length}장</span>
                <span>
                  🏴 적대국: {adv.name} {state.adversaryId !== 'none' ? `Lv.${state.adversaryLevel} (난이도 ${state.difficulty})` : ''}
                </span>
                {state.adversaryId !== 'none' && (
                  <span style={{ color: '#fda4af' }}>
                    📌 확대: {adv.escalationTitle} — {adv.escalationDescription}
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <LocalizedBlightCardImg
                  card={state.blightCard}
                  isBlightedIsland={state.isBlightedIsland}
                  style={{ width: '96px', flexShrink: 0, borderRadius: '8px', overflow: 'hidden' }}
                />
                <div style={{ fontSize: '12.5px', color: '#e2e8f0' }}>
                  <strong>
                    {state.isBlightedIsland ? '☢️ 황폐한 섬: ' : '🌱 역병 카드: '}
                    {state.blightCard.name}
                  </strong>
                  <div style={{ marginTop: '4px', color: '#cbd5e1' }}>
                    {state.isBlightedIsland
                      ? state.blightCard.blightedEffectDescription
                      : `건강한 섬 황폐(${state.blightPool}개 남음) 소진 시 뒤집히며, 매 턴 패널티가 발동합니다.`}
                  </div>
                </div>
              </div>
              <div className="si-sheet-btnrow">
                <button onClick={onClose} className="si-btn pri">
                  닫기
                </button>
              </div>
            </>
          );
        })()}

        {activeSheet.kind === 'log' && (
          <>
            <h3>📜 게임 기록 ({state.logs.length}건)</h3>
            <div className="si-sheet-sub">최신 순으로 표시됩니다.</div>
            <div className="si-log-list">
              {state.logs.map((l) => (
                <div key={l.id} className={`si-log-row tone-${l.tone}`}>
                  <span className="si-log-turn">{l.turn}T</span>
                  <div>
                    <div>{l.message}</div>
                    {l.detail && <div className="si-log-detail">{l.detail}</div>}
                  </div>
                </div>
              ))}
            </div>
            <div className="si-sheet-btnrow">
              <button onClick={onClose} className="si-btn pri">
                닫기
              </button>
            </div>
          </>
        )}

        {activeSheet.kind === 'records' && (
          <>
            <h3>🏆 정령섬 플레이 전적</h3>
            <div className="si-sheet-sub">
              통산 {records.wins}승 {records.losses}패 (이 기기에 자동 저장됩니다)
            </div>
            <div className="si-log-list">
              {records.history.length === 0 ? (
                <div style={{ fontSize: '13px', color: '#94a3b8' }}>아직 완료된 게임 기록이 없습니다.</div>
              ) : (
                records.history.map((h, idx) => (
                  <div key={idx} className={`si-log-row tone-${h.status === 'victory' ? 'good' : 'danger'}`}>
                    <span className="si-log-turn">{h.status === 'victory' ? '승리' : '패배'}</span>
                    <div>
                      <div>
                        {h.turn}턴 · {h.spiritIds.map((sid) => SPIRITS[sid].name).join(' + ')} (보드 {h.boardIds.join('+')})
                      </div>
                      <div className="si-log-detail">{h.reason}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="si-sheet-btnrow">
              <button onClick={onClose} className="si-btn pri">
                닫기
              </button>
            </div>
          </>
        )}

        {activeSheet.kind === 'menu' && (
          <>
            <h3>☰ 메뉴</h3>
            <div className="si-sheet-sub">진행 상태는 매 행동마다 이 기기에 자동 저장됩니다.</div>
            <div className="si-sheet-opts">
              <button
                disabled={!canUndo}
                onClick={() => {
                  onUndo();
                  onClose();
                }}
                className="si-btn"
              >
                ↶ 직전 행동 되돌리기
              </button>
              <button onClick={onToggleFx} className="si-btn">
                ✨ 카드·충격파 연출(FX): <strong>{fxOn ? '켜짐' : '꺼짐'}</strong>
              </button>
              <button onClick={onToggleAutoReveal} className="si-btn">
                🃏 공개 카드 자동 넘김: <strong>{autoReveal ? '켜짐' : '꺼짐'}</strong>
              </button>
              <button onClick={toggleKoreanOverlay} className="si-btn">
                🌐 카드 언어: <strong>{koreanOverlay ? '🇰🇷 한글판 오버레이' : '🇺🇸 영문 원문'}</strong>
              </button>
              <button
                onClick={() => {
                  onClose();
                  onOpenRulebook();
                }}
                className="si-btn"
              >
                📖 정령섬 핵심 규칙 1분 요약
              </button>
              <button onClick={() => onOpenSheet({ kind: 'invaders' })} className="si-btn">
                ⚔️ 침략자·역병·적대국 상세
              </button>
              <button onClick={() => onOpenSheet({ kind: 'records' })} className="si-btn">
                🏆 통산 전적 ({records.wins}승 {records.losses}패)
              </button>
              <button
                onClick={() => {
                  onClose();
                  onOpenSetup();
                }}
                className="si-btn danger"
              >
                🔄 새 게임 / 설정으로 나가기
              </button>
              <button onClick={onClose} className="si-btn pri">
                닫기
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
