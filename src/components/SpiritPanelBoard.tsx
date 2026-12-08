import React, { useState } from 'react';
import { ELEMENT_META, SPIRITS } from '../data/spirits';
import {
  formatLandRef,
  getActiveElements,
  getCurrentCardPlaysLimit,
  getCurrentEnergyIncome,
  getSpiritPresence,
  getUnlockedInnateThresholds,
  meetsElementThreshold,
} from '../engine/helpers';
import type { ElementType, GameState, SpiritId } from '../types/game';
import { CardLocalizedText } from './CardLocalizedText';
import { useLocalization } from '../hooks/useLocalization';

interface SpiritPanelBoardProps {
  state: GameState;
  onConvertPresenceToBeast?: (landId: number, spiritIndex?: number) => void;
  onToggleGreenSacrifice?: (spiritIndex?: number) => void;
}

const LEFT_BOX_TOP_PCT: Record<SpiritId, number> = {
  earth: 67,
  lightning: 63,
  river: 64,
  fangs: 61,
  shadows: 66,
  green: 64,
  thunderspeaker: 52,
  bringer: 60,
  ocean: 65,
  keeper: 67,
};

// 실물 정령 보드(957x630) + 트랙 현신 디스크 + 정밀 한글판 보드 오버레이 컴포넌트
export const SpiritPanelBoard: React.FC<SpiritPanelBoardProps> = ({
  state,
  onConvertPresenceToBeast,
  onToggleGreenSacrifice,
}) => {
  const { koreanOverlay, toggleKoreanOverlay } = useLocalization();
  const [zoomed, setZoomed] = useState(false);
  const spiritState = state.spirit;
  const spiritDef = SPIRITS[spiritState.id];
  const energyIncome = getCurrentEnergyIncome(state);
  const cardLimit = getCurrentCardPlaysLimit(state);
  const activeEls = getActiveElements(state);

  const isPowerPhase = state.phase === 'fast_powers' || state.phase === 'slow_powers';
  const beastConvertibleLands =
    onConvertPresenceToBeast &&
    spiritState.id === 'fangs' &&
    !spiritState.convertedPresenceToBeastThisTurn &&
    isPowerPhase
      ? state.lands.filter(
          (l) =>
            getSpiritPresence(l, 'fangs') > 0 &&
            (l.terrain === 'jungle' || l.beasts > 0)
        )
      : [];

  const energyLabelTopPct = Math.max(
    18,
    ((spiritDef.energyTrackCoords[0].top - 34) / 630) * 100
  );
  const innateTopPct = ((spiritDef.playsTrackCoords[0].top + 94) / 630) * 100;
  const leftBoxTopPct = LEFT_BOX_TOP_PCT[spiritDef.id] ?? 63;

  const renderBoardWithDiscs = (isModal: boolean) => (
    <div
      className={`spirit-board-canvas ${isModal ? 'is-modal-board' : ''}`}
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio: '957 / 630',
        borderRadius: isModal ? '14px' : '10px',
        overflow: 'hidden',
        boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
        border: `1.5px solid ${spiritDef.themeColor}`,
        background: '#1e293b',
      }}
    >
      <img
        src={spiritDef.panelImage}
        alt={`${spiritDef.name} 정령 보드`}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: 'block',
          userSelect: 'none',
        }}
      />

      {/* 한글판 정령 보드 오버레이 (원본 아트·성장 아이콘·원형 트랙 그래픽은 유지하고 영문 텍스트 구역만 한글 조판) */}
      {koreanOverlay && (
        <>
          <div className="ko-spirit-growth-header">
            성장 ({spiritDef.id === 'green' ? '정글·습지 현신 + 3 중 1' : spiritDef.id === 'keeper' ? '핵심 조합 3 중 1' : '3 중 1 선택'})
          </div>

          <div
            className="ko-spirit-presence-header"
            style={{ top: `${energyLabelTopPct}%` }}
          >
            현신 트랙 (위: 에너지 수입 · 아래: 턴당 카드 사용 수)
          </div>

          <div
            className="ko-spirit-left-panel"
            style={{ top: `${leftBoxTopPct}%` }}
          >
            <div className="ko-spirit-name-banner">{spiritDef.name}</div>
            <div className="ko-spirit-special-box">
              <div className="ko-spirit-sec-heading">특수 규칙</div>
              {spiritDef.specialRules.map((sr, i) => (
                <div key={i} className="ko-spirit-special-item">
                  <div className="ko-spirit-special-title">{sr.title}</div>
                  <div className="ko-spirit-special-desc">
                    <CardLocalizedText text={sr.description} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div
            className="ko-spirit-innate-panel"
            style={{ top: `${innateTopPct}%` }}
          >
            <div className="ko-spirit-sec-heading" style={{ marginBottom: '2px' }}>
              타고난 능력 (원소 달성 시 무료 발동)
            </div>
            <div
              className={`ko-spirit-innate-grid ${
                spiritDef.innatePowers.length > 1 ? 'two-cols' : 'one-col'
              }`}
            >
              {spiritDef.innatePowers.map((innate) => {
                const unlocked = getUnlockedInnateThresholds(innate, activeEls);
                return (
                  <div key={innate.id} className="ko-spirit-innate-card">
                    <div className="ko-spirit-innate-head">
                      <img
                        src={
                          innate.speed === 'fast'
                            ? './assets/icons/fast.png'
                            : './assets/icons/slow.png'
                        }
                        alt={innate.speed}
                      />
                      <span className="ko-spirit-innate-name">{innate.name}</span>
                      <span className="ko-spirit-innate-range">
                        사거리{' '}
                        {innate.targetCondition.range < 0
                          ? '자신'
                          : innate.targetCondition.range}
                        {innate.targetCondition.requiresSacredSiteOrigin ? '(성지)' : ''}
                      </span>
                    </div>
                    <div className="ko-spirit-innate-tiers">
                      {innate.thresholds.map((t, idx) => {
                        const met = meetsElementThreshold(activeEls, t.elements);
                        const isBest = unlocked.includes(t);
                        return (
                          <div
                            key={idx}
                            className={`ko-spirit-innate-row ${
                              isBest ? 'is-best' : met ? 'is-met' : ''
                            }`}
                          >
                            <span className="ko-spirit-tier-els">
                              {(Object.entries(t.elements) as [ElementType, number][]).map(
                                ([el, need]) => (
                                  <span key={el} className="ko-el-badge">
                                    <strong>{need}</strong>
                                    <img
                                      src={ELEMENT_META[el].icon}
                                      alt={ELEMENT_META[el].label}
                                    />
                                  </span>
                                )
                              )}
                            </span>
                            <span className="ko-spirit-tier-text">
                              <CardLocalizedText
                                text={t.description.replace(/^[^:]+:\s*/, '')}
                              />
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* 상단 에너지 트랙 디스크 (트랙에서 아직 빠지지 않은 슬롯만 표시) */}
      {spiritDef.energyTrackCoords.map((coord, idx) => {
        const isRemoved = idx < spiritState.energyPresenceRemoved;
        const isCurrentActive = idx === spiritState.energyPresenceRemoved - 1;
        if (isRemoved) {
          return isCurrentActive ? (
            <div
              key={`e_${idx}`}
              title={`현재 드러난 에너지 수입: ${energyIncome}`}
              style={{
                position: 'absolute',
                left: `${(coord.left / 957) * 100}%`,
                top: `${(coord.top / 630) * 100}%`,
                width: `${(84 / 957) * 100}%`,
                height: `${(84 / 630) * 100}%`,
                borderRadius: '999px',
                border: '2.5px solid #facc15',
                boxShadow: '0 0 10px rgba(250,204,21,0.7)',
                pointerEvents: 'none',
                zIndex: 6,
              }}
            />
          ) : null;
        }
        return (
          <img
            key={`e_${idx}`}
            src={spiritDef.diskImage}
            alt="현신 디스크"
            title="에너지 트랙에 남아 있는 현신 (성장 시 보드로 이동해 아래 숫자를 해금)"
            style={{
              position: 'absolute',
              left: `${(coord.left / 957) * 100}%`,
              top: `${(coord.top / 630) * 100}%`,
              width: `${(88 / 957) * 100}%`,
              height: `${(88 / 630) * 100}%`,
              filter: 'drop-shadow(0 3px 5px rgba(0,0,0,0.75))',
              pointerEvents: 'none',
              zIndex: 6,
            }}
          />
        );
      })}

      {/* 하단 카드 사용 트랙 디스크 */}
      {spiritDef.playsTrackCoords.map((coord, idx) => {
        const isRemoved = idx < spiritState.playsPresenceRemoved;
        const isCurrentActive = idx === spiritState.playsPresenceRemoved - 1;
        if (isRemoved) {
          return isCurrentActive ? (
            <div
              key={`p_${idx}`}
              title={`현재 카드 사용 한도: ${cardLimit}장`}
              style={{
                position: 'absolute',
                left: `${(coord.left / 957) * 100}%`,
                top: `${(coord.top / 630) * 100}%`,
                width: `${(84 / 957) * 100}%`,
                height: `${(84 / 630) * 100}%`,
                borderRadius: '999px',
                border: '2.5px solid #38bdf8',
                boxShadow: '0 0 10px rgba(56,189,248,0.7)',
                pointerEvents: 'none',
                zIndex: 6,
              }}
            />
          ) : null;
        }
        return (
          <img
            key={`p_${idx}`}
            src={spiritDef.diskImage}
            alt="현신 디스크"
            title="카드 사용 트랙에 남아 있는 현신"
            style={{
              position: 'absolute',
              left: `${(coord.left / 957) * 100}%`,
              top: `${(coord.top / 630) * 100}%`,
              width: `${(88 / 957) * 100}%`,
              height: `${(88 / 630) * 100}%`,
              filter: 'drop-shadow(0 3px 5px rgba(0,0,0,0.75))',
              pointerEvents: 'none',
              zIndex: 6,
            }}
          />
        );
      })}

      {!isModal && (
        <button
          onClick={() => setZoomed(true)}
          className="zoom-badge-btn"
          title="실물 정령 보드 크게 보기"
        >
          🔍 크게 보기
        </button>
      )}
    </div>
  );

  return (
    <div className="panel-box compact-box">
      <div className="section-head" style={{ marginBottom: '6px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
          <img
            src={spiritDef.portraitImage}
            alt={spiritDef.name}
            style={{ width: '26px', height: '26px', borderRadius: '6px', objectFit: 'cover' }}
          />
          <span style={{ fontWeight: 800, color: '#fde047' }}>{spiritDef.name}</span>
        </div>
        <div style={{ display: 'flex', gap: '6px', fontSize: '11.5px', fontWeight: 700 }}>
          <span className="status-chip" style={{ color: '#fde047' }}>⚡ 수입 {energyIncome}</span>
          <span className="status-chip" style={{ color: '#7dd3fc' }}>🃏 한도 {cardLimit}장</span>
        </div>
      </div>

      {renderBoardWithDiscs(false)}

      {/* 한국어 특수 규칙 한 줄 요약 (항상 읽기 쉽게 하단에도 제공) */}
      <div className="spirit-board-caption">
        {spiritDef.specialRules.map((sr, i) => (
          <div key={i}>
            <strong style={{ color: '#fde047' }}>★ {sr.title}:</strong> {sr.description}
          </div>
        ))}
      </div>

      {/* 만연하는 푸른 수풀 전용: 숨 막히는 수풀 자동 방어 토글 */}
      {spiritState.id === 'green' && onToggleGreenSacrifice && (
        <div className="fangs-convert-bar" style={{ color: '#bbf7d0' }}>
          <span>🌿 숨 막히는 수풀(성지 현신 1개 희생해 위험 약탈·건설 자동 무효화):</span>
          <button
            onClick={() => onToggleGreenSacrifice(state.activeSpiritIndex)}
            className="mini-action-btn"
            style={{
              background:
                spiritState.preventRavageBuildWithGreenSacrifice !== false
                  ? '#15803d'
                  : '#334155',
            }}
          >
            {spiritState.preventRavageBuildWithGreenSacrifice !== false
              ? '✅ 자동 희생 켜짐'
              : '⬜ 자동 희생 꺼짐'}
          </button>
        </div>
      )}

      {/* 사나운 송곳니 전용 버튼 */}
      {beastConvertibleLands.length > 0 && onConvertPresenceToBeast && (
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

      {/* 확대 모달 */}
      {zoomed && (
        <div className="modal-backdrop" onClick={() => setZoomed(false)}>
          <div
            className="modal-card"
            style={{ maxWidth: '960px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <strong>{spiritDef.name} ({spiritDef.englishName})</strong>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  onClick={toggleKoreanOverlay}
                  className="mini-action-btn"
                  style={{ background: koreanOverlay ? '#0284c7' : '#334155' }}
                >
                  {koreanOverlay ? '🇺🇸 영문 원본 보기' : '🇰🇷 한글판 보기'}
                </button>
                <button onClick={() => setZoomed(false)} className="mini-action-btn">
                  닫기 ✕
                </button>
              </div>
            </div>
            {renderBoardWithDiscs(true)}
            <div style={{ marginTop: '10px', fontSize: '12.5px', color: '#cbd5e1' }}>
              <div>💡 <strong>초기 배치:</strong> {spiritDef.setupInstruction}</div>
              {spiritDef.specialRules.map((sr, idx) => (
                <div key={idx} style={{ marginTop: '4px' }}>
                  <strong style={{ color: '#fde047' }}>★ {sr.title}:</strong> {sr.description}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
