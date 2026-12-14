import React, { useEffect, useRef, useState } from 'react';
import { TERRAIN_META } from '../data/boards';
import type { BlightCard, EventCard, FearCard, InvaderCard } from '../types/game';
import {
  LocalizedBlightCardImg,
  LocalizedEventCardImg,
  LocalizedFearCardImg,
} from './LocalizedSpecialCard';

export type RevealPayload =
  | { id: number; kind: 'event'; eventCard: EventCard; title: string; subtitle?: string }
  | { id: number; kind: 'fear'; fearCard: FearCard; terrorLevel: 1 | 2 | 3; title: string; subtitle?: string }
  | { id: number; kind: 'blight_flip'; blightCard: BlightCard; title: string; subtitle: string }
  | { id: number; kind: 'explore'; invaderCard: InvaderCard; title: string; subtitle: string };

interface CardRevealOverlayProps {
  reveal: RevealPayload | null;
  autoAdvance: boolean;
  onDismiss: () => void;
}

const AUTO_MS = 3800;

const TERRAIN_COLOR: Record<string, string> = {
  mountain: '#64748b',
  wetland: '#0e7490',
  sands: '#d97706',
  jungle: '#15803d',
};

const CardRevealInner: React.FC<{
  reveal: RevealPayload;
  autoAdvance: boolean;
  onDismiss: () => void;
}> = ({ reveal, autoAdvance, onDismiss }) => {
  const [held, setHeld] = useState(false);
  const [progress, setProgress] = useState(1);
  const elapsedRef = useRef(0);
  const lastTickRef = useRef<number | null>(null);
  const heldRef = useRef(false);

  useEffect(() => {
    heldRef.current = held;
  }, [held]);

  useEffect(() => {
    elapsedRef.current = 0;
    lastTickRef.current = performance.now();

    if (!autoAdvance) return;

    let rafId = 0;
    const step = (now: number) => {
      if (lastTickRef.current !== null && !heldRef.current) {
        elapsedRef.current += now - lastTickRef.current;
      }
      lastTickRef.current = now;
      const leftRatio = Math.max(0, 1 - elapsedRef.current / AUTO_MS);
      setProgress(leftRatio);
      if (elapsedRef.current >= AUTO_MS) {
        onDismiss();
        return;
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [reveal.id, autoAdvance, onDismiss]);

  const isDanger = reveal.kind === 'blight_flip' || reveal.kind === 'explore';

  return (
    <div
      className={`si-reveal ${held ? 'held' : ''}`}
      onPointerDown={() => setHeld(true)}
      onPointerUp={() => setHeld(false)}
      onPointerCancel={() => setHeld(false)}
      onPointerLeave={() => setHeld(false)}
      role="dialog"
      aria-modal="true"
    >
      <div className={`si-reveal-ttl ${isDanger ? 'danger' : 'gold'}`}>{reveal.title}</div>

      <div className="si-reveal-card-wrap">
        {reveal.kind === 'event' && (
          <LocalizedEventCardImg card={reveal.eventCard} className="si-reveal-card-img" />
        )}
        {reveal.kind === 'fear' && (
          <LocalizedFearCardImg
            card={reveal.fearCard}
            terrorLevel={reveal.terrorLevel}
            className="si-reveal-card-img"
          />
        )}
        {reveal.kind === 'blight_flip' && (
          <LocalizedBlightCardImg
            card={reveal.blightCard}
            isBlightedIsland={true}
            style={{ width: '100%' }}
          />
        )}
        {reveal.kind === 'explore' && (
          <div className="si-invader-reveal-card">
            <div className="si-inv-stage">STAGE {reveal.invaderCard.stage}</div>
            <div className="si-inv-terrains">
              {reveal.invaderCard.isCoastal ? (
                <div className="si-inv-terrain-band" style={{ background: '#0369a1' }}>
                  🌊 해안가 (Coastal)
                </div>
              ) : (
                reveal.invaderCard.terrains.map((t) => (
                  <div
                    key={t}
                    className="si-inv-terrain-band"
                    style={{ background: TERRAIN_COLOR[t] ?? '#475569' }}
                  >
                    {TERRAIN_META[t].label}
                  </div>
                ))
              )}
            </div>
            <div className="si-inv-label">{reveal.invaderCard.label}</div>
          </div>
        )}
      </div>

      {reveal.subtitle && <div className="si-reveal-sub">{reveal.subtitle}</div>}

      <button
        type="button"
        className="si-reveal-btn"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onDismiss}
      >
        {autoAdvance && (
          <span
            className="si-reveal-bar"
            style={{ transform: `scaleX(${progress})` }}
            aria-hidden="true"
          />
        )}
        <span className="si-reveal-btn-label">계속</span>
      </button>

      {autoAdvance && (
        <div className="si-reveal-hint">
          {held ? '⏸ 일시정지 중 · 손을 떼면 이어집니다' : '길게 누르고 있으면 멈춥니다'}
        </div>
      )}
    </div>
  );
};

export const CardRevealOverlay: React.FC<CardRevealOverlayProps> = ({
  reveal,
  autoAdvance,
  onDismiss,
}) => {
  if (!reveal) return null;
  return (
    <CardRevealInner
      key={reveal.id}
      reveal={reveal}
      autoAdvance={autoAdvance}
      onDismiss={onDismiss}
    />
  );
};
