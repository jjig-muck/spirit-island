import React, { useState } from 'react';
import { ELEMENT_META } from '../data/spirits';
import type { CardTargetCondition, PowerCard } from '../types/game';
import { CardLocalizedText } from './CardLocalizedText';
import { useLocalization } from '../hooks/useLocalization';

interface PowerCardTileProps {
  card: PowerCard;
  effectiveSpeed?: 'fast' | 'slow';
  spiritBadge?: { name: string; color: string };
  footer?: React.ReactNode;
  onCardClick?: () => void;
  highlightClass?: string;
}

const TERRAIN_SHORT_KO: Record<string, string> = {
  mountain: '산악',
  wetland: '습지',
  sands: '사막',
  jungle: '정글',
};

function formatTargetLandKo(cond: CardTargetCondition): string {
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

// 실물 공식 카드 전체 이미지 + 정밀 한글판 오버레이 레이어 + 확대 모달 타일
export const PowerCardTile: React.FC<PowerCardTileProps> = ({
  card,
  effectiveSpeed,
  spiritBadge,
  footer,
  onCardClick,
  highlightClass = '',
}) => {
  const { koreanOverlay, toggleKoreanOverlay } = useLocalization();
  const [zoomed, setZoomed] = useState(false);
  const speed = effectiveSpeed ?? card.speed;
  const targetLabelKo = formatTargetLandKo(card.targetCondition);
  const convertedFast = card.speed === 'slow' && speed === 'fast';

  const renderCardVisual = (isZoomModal: boolean) => (
    <div
      className={`real-card-full-frame ${isZoomModal ? 'is-modal-frame' : ''}`}
    >
      <img
        src={card.image}
        alt={card.name}
        className="real-card-full-img"
        loading={isZoomModal ? 'eager' : 'lazy'}
      />

      {/* 한글판 오버레이: 비용 원(좌상단), 8원소 기둥(좌측), 중앙 일러스트, 속도/사거리 아이콘은 원본 그대로 유지 */}
      {koreanOverlay && (
        <>
          <div className="ko-card-title-banner">
            <span className="ko-card-title-text">{card.name}</span>
          </div>

          <div className="ko-card-meta-header">
            <span>속도</span>
            <span>사거리</span>
            <span>대상</span>
          </div>

          {convertedFast && (
            <div className="ko-card-speed-converted" title="특수 효과로 빠른 능력으로 전환됨">
              <img src="./assets/icons/fast.png" alt="빠름" />
            </div>
          )}

          <div className="ko-card-target-box">
            <span>{targetLabelKo}</span>
          </div>

          <div className="ko-card-effect-box">
            <div className="ko-card-effect-body">
              <CardLocalizedText text={card.description} />
            </div>
            {card.threshold && (
              <div className="ko-card-threshold-box">
                <div className="ko-card-threshold-rule" />
                <div className="ko-card-threshold-text">
                  <CardLocalizedText text={card.threshold.description} />
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {!isZoomModal && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setZoomed(true);
          }}
          className="card-zoom-btn"
          title="카드 크게 보기 · 규칙 팁"
        >
          🔍
        </button>
      )}

      {spiritBadge && !isZoomModal && (
        <span
          className="card-spirit-pill"
          style={{ backgroundColor: spiritBadge.color }}
        >
          {spiritBadge.name}
        </span>
      )}
    </div>
  );

  return (
    <>
      <div
        className={`real-card-tile ${highlightClass}`}
        onClick={onCardClick}
        style={{ cursor: onCardClick ? 'pointer' : undefined }}
      >
        {renderCardVisual(false)}

        {footer && (
          <div
            className="real-card-footer-wrap"
            onClick={(e) => e.stopPropagation()}
          >
            {footer}
          </div>
        )}
      </div>

      {/* 고화질 실물 카드 확대 모달 */}
      {zoomed && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            e.stopPropagation();
            setZoomed(false);
          }}
        >
          <div
            className="modal-card card-zoom-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <strong>
                {card.name} ({card.englishName})
              </strong>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  onClick={toggleKoreanOverlay}
                  className="mini-action-btn"
                  style={{ background: koreanOverlay ? '#0284c7' : '#334155' }}
                >
                  {koreanOverlay ? '🇺🇸 영문 원본 보기' : '🇰🇷 한글판 보기'}
                </button>
                <button
                  onClick={() => setZoomed(false)}
                  className="mini-action-btn"
                >
                  닫기 ✕
                </button>
              </div>
            </div>
            <div className="card-zoom-grid">
              {renderCardVisual(true)}
              <div className="card-zoom-info">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <img
                    src={speed === 'fast' ? './assets/icons/fast.png' : './assets/icons/slow.png'}
                    alt={speed}
                    style={{ width: '20px', height: '20px' }}
                  />
                  <strong>{speed === 'fast' ? '빠른 능력 (Fast)' : '느린 능력 (Slow)'}</strong>
                  <span>· 비용 {card.cost}</span>
                  <span>
                    · 사거리 {card.targetCondition.range < 0 ? '자신/정령' : card.targetCondition.range}
                    {card.targetCondition.requiresSacredSiteOrigin ? ' (성지 출발)' : ''}
                  </span>
                  <span>· 대상: {targetLabelKo}</span>
                </div>
                <div style={{ display: 'flex', gap: '5px', alignItems: 'center', marginTop: '8px' }}>
                  <span style={{ color: '#94a3b8', fontSize: '12px' }}>제공 원소:</span>
                  {card.elements.map((el, i) => (
                    <img
                      key={`${el}_${i}`}
                      src={ELEMENT_META[el].icon}
                      alt={ELEMENT_META[el].label}
                      style={{ width: '22px', height: '22px' }}
                    />
                  ))}
                </div>
                <div style={{ marginTop: '12px', fontSize: '14px', color: '#f8fafc', lineHeight: 1.6 }}>
                  <CardLocalizedText text={card.description} />
                </div>
                {card.threshold && (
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
                    <CardLocalizedText text={card.threshold.description} />
                  </div>
                )}
                {card.ruleTip && (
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
                    💡 <strong>규칙 팁:</strong> {card.ruleTip}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
