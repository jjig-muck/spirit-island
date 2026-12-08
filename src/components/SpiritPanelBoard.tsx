import React, { useState } from 'react';
import { SPIRITS } from '../data/spirits';
import {
  formatLandRef,
  getCurrentCardPlaysLimit,
  getCurrentEnergyIncome,
  getSpiritPresence,
} from '../engine/helpers';
import type { GameState } from '../types/game';

interface SpiritPanelBoardProps {
  state: GameState;
  onConvertPresenceToBeast?: (landId: number, spiritIndex?: number) => void;
}

// 실물 정령 보드(957x630) + 트랙 위 실제 현신 디스크 오버레이 컴포넌트
export const SpiritPanelBoard: React.FC<SpiritPanelBoardProps> = ({
  state,
  onConvertPresenceToBeast,
}) => {
  const [zoomed, setZoomed] = useState(false);
  const spiritState = state.spirit;
  const spiritDef = SPIRITS[spiritState.id];
  const energyIncome = getCurrentEnergyIncome(state);
  const cardLimit = getCurrentCardPlaysLimit(state);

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

  const renderBoardWithDiscs = (isModal: boolean) => (
    <div
      className="spirit-board-canvas"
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

      {/* 한국어 특수 규칙 한 줄 요약 */}
      <div className="spirit-board-caption">
        {spiritDef.specialRules.map((sr, i) => (
          <div key={i}>
            <strong style={{ color: '#fde047' }}>★ {sr.title}:</strong> {sr.description}
          </div>
        ))}
      </div>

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
              <button onClick={() => setZoomed(false)} className="mini-action-btn">
                닫기 ✕
              </button>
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
