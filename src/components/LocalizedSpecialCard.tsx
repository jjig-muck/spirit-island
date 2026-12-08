import React from 'react';
import type { BlightCard, EventCard, FearCard } from '../types/game';
import { CardLocalizedText } from './CardLocalizedText';
import { useLocalization } from '../hooks/useLocalization';

export const LocalizedFearCardImg: React.FC<{
  card: FearCard;
  terrorLevel: 1 | 2 | 3;
  className?: string;
  style?: React.CSSProperties;
}> = ({ card, terrorLevel, className, style }) => {
  const { koreanOverlay } = useLocalization();
  return (
    <div
      className={`special-card-frame ${className ?? ''}`}
      style={{ aspectRatio: '300 / 420', position: 'relative', ...style }}
    >
      <img
        src={card.image}
        alt={card.name}
        style={{ width: '100%', height: '100%', display: 'block', objectFit: 'cover' }}
      />
      {koreanOverlay && (
        <div className="ko-special-overlay">
          <div className="ko-fear-title">{card.name}</div>
          <div className="ko-fear-body">
            <div className={`ko-fear-tier ${terrorLevel === 1 ? 'active' : ''}`}>
              <strong>Ⅰ</strong> <CardLocalizedText text={card.level1} />
            </div>
            <div className={`ko-fear-tier ${terrorLevel === 2 ? 'active' : ''}`}>
              <strong>Ⅱ</strong> <CardLocalizedText text={card.level2} />
            </div>
            <div className={`ko-fear-tier ${terrorLevel === 3 ? 'active' : ''}`}>
              <strong>Ⅲ</strong> <CardLocalizedText text={card.level3} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const LocalizedEventCardImg: React.FC<{
  card: EventCard;
  className?: string;
}> = ({ card, className }) => {
  const { koreanOverlay } = useLocalization();
  return (
    <div
      className={`special-card-frame ${className ?? ''}`}
      style={{ aspectRatio: '300 / 420', position: 'relative' }}
    >
      <img
        src={card.image}
        alt={card.name}
        style={{ width: '100%', height: '100%', display: 'block', objectFit: 'cover' }}
      />
      {koreanOverlay && (
        <div className="ko-special-overlay">
          <div className="ko-event-title">{card.name}</div>
          <div className="ko-event-body">
            <div className="ko-event-story">{card.topDescription}</div>
            {card.choices.map((ch) => (
              <div key={ch.id} className="ko-event-choice">
                • <strong>{ch.label}</strong>
              </div>
            ))}
          </div>
          <div className="ko-event-bottom">
            <div>
              <strong>토큰:</strong> <CardLocalizedText text={card.tokenEffectDescription} />
            </div>
            <div>
              <strong>다한:</strong> <CardLocalizedText text={card.dahanEffectDescription} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const LocalizedBlightCardImg: React.FC<{
  card: BlightCard;
  isBlightedIsland: boolean;
  style?: React.CSSProperties;
}> = ({ card, isBlightedIsland, style }) => {
  const { koreanOverlay } = useLocalization();
  return (
    <div
      className="special-card-frame"
      style={{ aspectRatio: '300 / 420', position: 'relative', ...style }}
    >
      <img
        src={card.image}
        alt={card.name}
        style={{ width: '100%', height: '100%', display: 'block', objectFit: 'cover' }}
      />
      {koreanOverlay && (
        <div className="ko-special-overlay">
          <div className="ko-blight-header">
            {isBlightedIsland ? '황폐한 섬' : '역병 카드'}
          </div>
          <div className="ko-blight-sub">
            <div style={{ fontWeight: 800 }}>{card.name}</div>
            <div>{card.blightedEffectDescription}</div>
          </div>
          <div className="ko-blight-footer">
            플레이어 1인당 황폐 {card.blightPerPlayerOnFlip}개 · 바닥나면 패배
          </div>
        </div>
      )}
    </div>
  );
};
