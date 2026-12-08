import React from 'react';
import { POWER_CARDS } from '../data/cards';
import { SPIRITS } from '../data/spirits';
import { countPiecesOnLand } from '../engine/gameEngine';
import { formatLandRef } from '../engine/helpers';
import type { GameState, PieceGroupType } from '../types/game';
import { LocalizedEventCardImg } from './LocalizedSpecialCard';
import { PowerCardTile } from './PowerCardTile';

interface InteractionPanelProps {
  state: GameState;
  validLandIds: number[];
  selectedTrack: 'energy' | 'plays';
  onChangeTrack: (track: 'energy' | 'plays') => void;
  onPlacePresence: (landId: number, track: 'energy' | 'plays') => void;
  onDrawDeckChoice: (deckType: 'minor' | 'major') => void;
  onPickDraftCard: (cardId: string) => void;
  onForgetCard: (cardId: string) => void;
  onSelectTargetSpirit: (spiritIndex: number) => void;
  onCancelPowerTarget: () => void;
  onApplyDamage: (targetType: 'explorer' | 'town' | 'city') => void;
  onFinishDamage: () => void;
  onApplyDestroy: (targetType: 'explorer' | 'town' | 'city') => void;
  onMovePushGather: (pieceType: PieceGroupType, otherLandId: number) => void;
  onFinishPushGather: () => void;
  onResolveEventChoice: (choiceId: string) => void;
  onAdvanceEventStep: () => void;
}

export const InteractionPanel: React.FC<InteractionPanelProps> = ({
  state,
  validLandIds,
  selectedTrack,
  onChangeTrack,
  onPlacePresence,
  onDrawDeckChoice,
  onPickDraftCard,
  onForgetCard,
  onSelectTargetSpirit,
  onCancelPowerTarget,
  onApplyDamage,
  onFinishDamage,
  onApplyDestroy,
  onMovePushGather,
  onFinishPushGather,
  onResolveEventChoice,
  onAdvanceEventStep,
}) => {
  const interaction = state.pendingInteraction;
  if (!interaction) return null;

  const spiritDef = SPIRITS[state.spirit.id];

  // 1. 현신 배치 트랙 선택 + 유효 구역 버튼/지도 탭 안내
  if (interaction.type === 'select_presence_land') {
    const canEnergy = state.spirit.energyPresenceRemoved < spiritDef.energyTrack.length - 1;
    const canPlays = state.spirit.playsPresenceRemoved < spiritDef.cardPlaysTrack.length - 1;
    const validLands = state.lands.filter((l) => validLandIds.includes(l.id));

    return (
      <div className="interaction-card border-sky">
        <div className="interaction-title">
          🔵 [{spiritDef.name}] 현신 배치 — 노란색 구역을 탭하거나 아래에서 고르세요
        </div>
        <div className="interaction-row-btns">
          <button
            disabled={!canEnergy}
            onClick={() => onChangeTrack('energy')}
            className={`choice-btn ${selectedTrack === 'energy' ? 'active' : ''}`}
          >
            ⚡ 에너지 트랙 {!canEnergy && '(최대)'}
          </button>
          <button
            disabled={!canPlays}
            onClick={() => onChangeTrack('plays')}
            className={`choice-btn ${selectedTrack === 'plays' ? 'active' : ''}`}
          >
            🃏 카드 수 트랙 {!canPlays && '(최대)'}
          </button>
        </div>
        <div className="interaction-hint">
          선택됨: <strong>{selectedTrack === 'energy' ? '⚡ 에너지 트랙' : '🃏 카드 수 트랙'}</strong> · 유효 구역 바로 배치:
        </div>
        <div className="interaction-row-btns">
          {validLands.map((l) => (
            <button
              key={l.id}
              onClick={() => onPlacePresence(l.id, selectedTrack)}
              className="mini-action-btn"
            >
              {formatLandRef(l)} 배치
            </button>
          ))}
        </div>
      </div>
    );
  }

  // 2. 능력 카드 4장 중 1장 획득
  if (interaction.type === 'draft_power_card') {
    if (interaction.offeredCards.length === 0) {
      return (
        <div className="interaction-card border-purple">
          <div className="interaction-title">🃏 [{spiritDef.name}] 능력 카드 획득</div>
          <div className="interaction-sub">
            4장을 뽑아 1장을 고릅니다. (주요 능력은 강력하지만 기존 카드 1장을 영구히 잊어야 합니다.)
          </div>
          <div className="interaction-row-btns">
            <button onClick={() => onDrawDeckChoice('minor')} className="choice-btn active">
              보조 능력 4장 뽑기
            </button>
            <button onClick={() => onDrawDeckChoice('major')} className="choice-btn">
              주요 능력 4장 뽑기 (카드 1장 잊기)
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="interaction-card border-purple">
        <div className="interaction-title">
          ✨ {interaction.deckType === 'minor' ? '보조 능력' : '주요 능력'} 4장 중 1장 선택
        </div>
        <div className="real-cards-grid" style={{ marginTop: '8px' }}>
          {interaction.offeredCards.map((c) => (
            <PowerCardTile
              key={c.id}
              card={c}
              footer={
                <button
                  onClick={() => onPickDraftCard(c.id)}
                  className="choice-btn active"
                  style={{ width: '100%' }}
                >
                  이 카드 선택하기
                </button>
              }
            />
          ))}
        </div>
      </div>
    );
  }

  // 3. 주요 능력 획득 시 기존 카드 1장 잊기
  if (interaction.type === 'forget_card_for_major') {
    const allForgettable = [...state.spirit.handCardIds, ...state.spirit.discardCardIds];
    return (
      <div className="interaction-card border-pink">
        <div className="interaction-title">
          🔥 주요 능력 [{interaction.acquiredCard.name}] 획득 — 잊을 카드 1장 선택
        </div>
        <div className="interaction-sub">
          손패 또는 버린 카드 중 1장을 게임에서 영구 제거해야 합니다.
        </div>
        <div className="interaction-row-btns">
          {allForgettable.map((cid) => (
            <button key={cid} onClick={() => onForgetCard(cid)} className="mini-action-btn">
              {POWER_CARDS[cid]?.name ?? cid} 잊기
            </button>
          ))}
        </div>
      </div>
    );
  }

  // 4. 투핸드 지원 능력: 대상 정령 선택
  if (interaction.type === 'select_target_spirit') {
    return (
      <div className="interaction-card border-sky">
        <div className="interaction-title">
          🤝 [{interaction.powerName}] — 효과를 받을 정령을 선택하세요
        </div>
        <div className="interaction-row-btns" style={{ marginTop: '8px' }}>
          {state.spirits.map((sp, idx) => {
            const def = SPIRITS[sp.id];
            return (
              <button
                key={sp.id}
                onClick={() => onSelectTargetSpirit(idx)}
                className="choice-btn active"
                style={{ borderColor: def.themeColor }}
              >
                {idx + 1}. {def.name} (⚡{sp.energy})
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // 5. 능력 목표 구역 선택
  if (interaction.type === 'select_power_target') {
    const validLabels = state.lands
      .filter((l) => interaction.validLandIds.includes(l.id))
      .map((l) => formatLandRef(l));
    return (
      <div className="interaction-card border-gold">
        <div className="interaction-header-row">
          <div className="interaction-title">
            🎯 [{interaction.powerName}] — 목표 구역을 지도에서 탭하세요
          </div>
          <button onClick={onCancelPowerTarget} className="mini-action-btn">
            취소
          </button>
        </div>
        <div className="interaction-hint" style={{ color: '#fef08a' }}>
          유효 구역: {validLabels.join(', ')}
        </div>
      </div>
    );
  }

  // 6. 피해 배분 UI
  if (interaction.type === 'resolve_damage_allocation') {
    const land = state.lands.find((l) => l.id === interaction.landId);
    if (!land) return null;

    return (
      <div className="interaction-card border-red">
        <div className="interaction-header-row">
          <div className="interaction-title">
            💥 [{interaction.powerName}] {formatLandRef(land)} 피해 배분 (남음: {interaction.remainingDamage})
          </div>
          <button onClick={onFinishDamage} className="mini-action-btn">
            완료
          </button>
        </div>
        <div className="interaction-row-btns" style={{ marginTop: '8px' }}>
          <button
            disabled={land.explorers.length === 0}
            onClick={() => onApplyDamage('explorer')}
            className="choice-btn"
          >
            👤 탐험가 ({land.explorers.length})
          </button>
          <button
            disabled={land.towns.length === 0}
            onClick={() => onApplyDamage('town')}
            className="choice-btn"
          >
            🏠 마을 ({land.towns.length} · HP {land.towns[0] ? 2 - land.towns[0].damage : '-'})
          </button>
          <button
            disabled={land.cities.length === 0}
            onClick={() => onApplyDamage('city')}
            className="choice-btn"
          >
            🏰 도시 ({land.cities.length} · HP {land.cities[0] ? 3 - land.cities[0].damage : '-'})
          </button>
        </div>
      </div>
    );
  }

  // 7. 파괴(또는 바다 익사) 대상 선택
  if (interaction.type === 'resolve_destroy_choice') {
    const land = state.lands.find((l) => l.id === interaction.landId);
    if (!land) return null;
    const verb = interaction.isDrown ? '익사' : '파괴';
    return (
      <div className="interaction-card border-red">
        <div className="interaction-title">
          {interaction.isDrown ? '🌊' : '💥'} [{interaction.powerName}] {formatLandRef(land)} {verb} 대상 (남음: {interaction.remainingCount})
        </div>
        <div className="interaction-row-btns" style={{ marginTop: '8px' }}>
          {land.explorers.length > 0 && (
            <button onClick={() => onApplyDestroy('explorer')} className="choice-btn">
              👤 탐험가 {verb}{interaction.isDrown ? ' (에너지+1)' : ''}
            </button>
          )}
          {land.towns.length > 0 && (
            <button onClick={() => onApplyDestroy('town')} className="choice-btn">
              🏠 마을 {verb} (공포+1{interaction.isDrown ? ', 에너지+2' : ''})
            </button>
          )}
          {interaction.target === 'anyInvader' && land.cities.length > 0 && (
            <button onClick={() => onApplyDestroy('city')} className="choice-btn">
              🏰 도시 {verb} (공포+2{interaction.isDrown ? ', 에너지+3' : ''})
            </button>
          )}
        </div>
      </div>
    );
  }

  // 8. 밀어내기 / 모으기 UI
  if (interaction.type === 'resolve_push_gather') {
    const land = state.lands.find((l) => l.id === interaction.landId);
    if (!land) return null;
    const adjLands = state.lands.filter((l) => land.adjacentIds.includes(l.id));
    const labels: Record<PieceGroupType, string> = {
      explorer: '👤탐험가',
      town: '🏠마을',
      city: '🏰도시',
      dahan: '🛖다한',
      beasts: '🐾야수',
      wilds: '🌿덤불',
      disease: '🦠질병',
      strife: '⚔️투쟁',
    };

    return (
      <div className="interaction-card border-sky">
        <div className="interaction-header-row">
          <div className="interaction-title">
            🌊 [{interaction.powerName}]{' '}
            {interaction.mode === 'push'
              ? `${formatLandRef(land)}에서 밀어내기`
              : `${formatLandRef(land)}로 모으기`}{' '}
            (남음: {interaction.remainingCount})
          </div>
          <button onClick={onFinishPushGather} className="choice-btn active">
            이동 완료
          </button>
        </div>

        {interaction.mode === 'push' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' }}>
            {interaction.allowedTypes.map((pt) => {
              const cnt = countPiecesOnLand(land, pt);
              if (cnt === 0) return null;
              const canDrownInOcean =
                state.spirits.some((sp) => sp.id === 'ocean') &&
                land.isCoastal &&
                (pt === 'explorer' || pt === 'town' || pt === 'city');
              return (
                <div key={pt} className="interaction-row-btns" style={{ alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', fontWeight: 700, minWidth: '85px' }}>
                    {labels[pt]} ({cnt}):
                  </span>
                  {canDrownInOcean && (
                    <button
                      onClick={() => onMovePushGather(pt, -1)}
                      className="mini-action-btn"
                      style={{ background: '#1d4ed8', borderColor: '#60a5fa' }}
                    >
                      🌊 바다로 익사!
                    </button>
                  )}
                  {adjLands.map((adj) => (
                    <button
                      key={adj.id}
                      onClick={() => onMovePushGather(pt, adj.id)}
                      className="mini-action-btn"
                    >
                      → {formatLandRef(adj)}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' }}>
            {adjLands.map((adj) => {
              const available = interaction.allowedTypes.filter(
                (pt) => countPiecesOnLand(adj, pt) > 0
              );
              if (available.length === 0) return null;
              return (
                <div key={adj.id} className="interaction-row-btns" style={{ alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', fontWeight: 700, minWidth: '75px' }}>
                    {formatLandRef(adj)}:
                  </span>
                  {available.map((pt) => (
                    <button
                      key={pt}
                      onClick={() => onMovePushGather(pt, adj.id)}
                      className="mini-action-btn"
                    >
                      {labels[pt]} ({countPiecesOnLand(adj, pt)}) 가져오기
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // 9. 가지와 발톱 사건 카드 해결 (한글화된 실물 사건 카드 이미지 포함)
  if (interaction.type === 'resolve_event_card') {
    const { eventCard, step } = interaction;
    return (
      <div className="interaction-card border-orange">
        <div className="event-layout-row">
          <LocalizedEventCardImg
            card={eventCard}
            className="event-card-img"
          />
          <div style={{ flex: 1, minWidth: '220px' }}>
            <div className="interaction-title">🌿 사건 카드: {eventCard.name}</div>
            <div className="interaction-sub" style={{ color: '#fed7aa' }}>
              {eventCard.topDescription}
            </div>

            {step === 'choice' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#fde047' }}>
                  1단계: 선택지를 고르세요
                </div>
                {eventCard.choices.map((c) => {
                  const ok = c.canAfford(state);
                  return (
                    <button
                      key={c.id}
                      disabled={!ok}
                      onClick={() => onResolveEventChoice(c.id)}
                      className={`choice-btn ${ok ? 'active' : ''}`}
                      style={{ textAlign: 'left' }}
                    >
                      <strong>{c.label}</strong>{' '}
                      <span style={{ color: '#cbd5e1', fontWeight: 400 }}>({c.costDescription})</span>
                    </button>
                  );
                })}
              </div>
            )}

            {step === 'token' && (
              <div style={{ marginTop: '8px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#fde047', marginBottom: '4px' }}>
                  2단계: 토큰 사건
                </div>
                <div style={{ fontSize: '12.5px', color: '#f1f5f9', marginBottom: '8px' }}>
                  {eventCard.tokenEffectDescription}
                </div>
                <button onClick={onAdvanceEventStep} className="choice-btn active">
                  토큰 효과 적용 → 다한 사건
                </button>
              </div>
            )}

            {step === 'dahan' && (
              <div style={{ marginTop: '8px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#fde047', marginBottom: '4px' }}>
                  3단계: 다한 사건
                </div>
                <div style={{ fontSize: '12.5px', color: '#f1f5f9', marginBottom: '8px' }}>
                  {eventCard.dahanEffectDescription}
                </div>
                <button onClick={onAdvanceEventStep} className="choice-btn active">
                  다한 효과 적용 → 다음 단계
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
};
