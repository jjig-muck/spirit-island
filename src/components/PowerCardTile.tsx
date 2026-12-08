import React, { useState } from 'react';
import { ELEMENT_META } from '../data/spirits';
import type { PowerCard } from '../types/game';

interface PowerCardTileProps {
  card: PowerCard;
  effectiveSpeed?: 'fast' | 'slow';
  spiritBadge?: { name: string; color: string };
  footer?: React.ReactNode;
  onCardClick?: () => void;
  highlightClass?: string;
}

// 실물 공식 카드 이미지 + 한국어 효과 캡션 + 원본 확대 모달 타일
export const PowerCardTile: React.FC<PowerCardTileProps> = ({
  card,
  effectiveSpeed,
  spiritBadge,
  footer,
  onCardClick,
  highlightClass = '',
}) => {
  const [zoomed, setZoomed] = useState(false);
  const speed = effectiveSpeed ?? card.speed;

  return (
    <>
      <div
        className={`real-card-tile ${highlightClass}`}
        onClick={onCardClick}
        style={{ cursor: onCardClick ? 'pointer' : undefined }}
      >
        <div className="real-card-art-wrap">
          <img
            src={card.image}
            alt={card.name}
            className="real-card-img"
            loading="lazy"
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setZoomed(true);
            }}
            className="card-zoom-btn"
            title="실물 카드 크게 보기"
          >
            🔍
          </button>
          {spiritBadge && (
            <span
              className="card-spirit-pill"
              style={{ backgroundColor: spiritBadge.color }}
            >
              {spiritBadge.name}
            </span>
          )}
        </div>

        <div className="real-card-body">
          <div className="real-card-title-row">
            <img
              src={speed === 'fast' ? './assets/icons/fast.png' : './assets/icons/slow.png'}
              alt={speed === 'fast' ? '빠름' : '느림'}
              className="speed-icon-img"
            />
            <strong className="real-card-name">{card.name}</strong>
            <span className="real-card-cost">⚡{card.cost}</span>
          </div>

          <div className="real-card-meta">
            <span className="real-card-elements">
              {card.elements.map((el, i) => (
                <img
                  key={`${el}_${i}`}
                  src={ELEMENT_META[el].icon}
                  alt={ELEMENT_META[el].label}
                  title={ELEMENT_META[el].label}
                  className="el-icon-xs"
                />
              ))}
            </span>
            <span>
              · 사거리 {card.targetCondition.range < 0 ? '자신' : card.targetCondition.range}
              {card.targetCondition.requiresSacredSiteOrigin ? '(성지)' : ''}
            </span>
          </div>

          <div className="real-card-desc">{card.description}</div>

          {card.threshold && (
            <div className="real-card-threshold">✦ {card.threshold.description}</div>
          )}

          {footer && (
            <div
              className="real-card-footer"
              onClick={(e) => e.stopPropagation()}
            >
              {footer}
            </div>
          )}
        </div>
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
              <button
                onClick={() => setZoomed(false)}
                className="mini-action-btn"
              >
                닫기 ✕
              </button>
            </div>
            <div className="card-zoom-grid">
              <img
                src={card.image}
                alt={card.englishName}
                className="card-zoom-full-img"
              />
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
                    · 사거리 {card.targetCondition.range < 0 ? '자신' : card.targetCondition.range}
                    {card.targetCondition.requiresSacredSiteOrigin ? ' (성지 출발)' : ''}
                  </span>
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
                  {card.description}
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
                    ✦ <strong>원소 임계치 보너스:</strong> {card.threshold.description}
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
