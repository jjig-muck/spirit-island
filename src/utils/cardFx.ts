import { SPIRITS } from '../data/spirits';
import type { PowerSpeed, SpiritId } from '../types/game';

// 마딱 APK(fx.js) 패턴: Web Animations API 기반 비차단(non-blocking) 카드 비행 & 충격파 연출 엔진
const FX_STORAGE_KEY = 'si-fx-on';

let fxEnabled = true;
try {
  fxEnabled = localStorage.getItem(FX_STORAGE_KEY) !== '0';
} catch {
  fxEnabled = true;
}

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function isFxEnabled(): boolean {
  return fxEnabled && !reducedMotion();
}

export function setFxEnabled(on: boolean): void {
  fxEnabled = on;
  try {
    localStorage.setItem(FX_STORAGE_KEY, on ? '1' : '0');
  } catch {
    /* 저장 실패 무시 */
  }
}

function getFxLayer(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  let layer = document.getElementById('si-fx-layer');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'si-fx-layer';
    document.body.appendChild(layer);
  }
  return layer;
}

// 카드가 손패/드래프트에서 보드나 버림 더미로 날아가는 고스트 비행 애니메이션
export function flyCardGhost(
  fromEl: HTMLElement | null,
  toRect: DOMRect | { left: number; top: number; width: number; height: number },
  imgSrc: string,
  opts: { dur?: number; tiltDeg?: number } = {}
): void {
  if (!isFxEnabled() || !fromEl || typeof document === 'undefined') return;
  const layer = getFxLayer();
  if (!layer) return;

  const fromRect = fromEl.getBoundingClientRect();
  if (fromRect.width <= 0 || fromRect.height <= 0) return;

  const ghost = document.createElement('img');
  ghost.src = imgSrc;
  ghost.alt = '';
  ghost.className = 'si-fx-ghost';
  ghost.style.left = `${fromRect.left}px`;
  ghost.style.top = `${fromRect.top}px`;
  ghost.style.width = `${fromRect.width}px`;
  ghost.style.height = `${fromRect.height}px`;
  layer.appendChild(ghost);

  const dx = toRect.left + toRect.width / 2 - (fromRect.left + fromRect.width / 2);
  const dy = toRect.top + toRect.height / 2 - (fromRect.top + fromRect.height / 2);
  const scale = Math.max(0.45, Math.min(1.4, toRect.width / fromRect.width));
  const tilt = opts.tiltDeg ?? 8;

  const anim = ghost.animate(
    [
      { transform: 'translate(0, 0) scale(1) rotate(0deg)', opacity: 0.96 },
      {
        transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 26}px) scale(${scale * 1.12}) rotate(${tilt}deg)`,
        opacity: 1,
        offset: 0.55,
      },
      {
        transform: `translate(${dx}px, ${dy}px) scale(${scale * 0.72}) rotate(${-tilt * 0.4}deg)`,
        opacity: 0,
      },
    ],
    {
      duration: opts.dur ?? 460,
      easing: 'cubic-bezier(0.22, 0.85, 0.36, 1)',
      fill: 'forwards',
    }
  );
  anim.onfinish = () => ghost.remove();
  anim.oncancel = () => ghost.remove();
}

// 보드 구역 위 피해/방어/황폐/공포/토큰 충격파 + 떠오르는 텍스트 팝업
export function spawnLandImpactFx(
  landEl: HTMLElement | null,
  label: string,
  color: string,
  isMajor = false
): void {
  if (!isFxEnabled() || !landEl || typeof document === 'undefined') return;
  const layer = getFxLayer();
  if (!layer) return;

  const rect = landEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  const ring = document.createElement('div');
  ring.className = 'si-fx-ring';
  ring.style.left = `${cx}px`;
  ring.style.top = `${cy}px`;
  ring.style.borderColor = color;
  layer.appendChild(ring);

  const ringAnim = ring.animate(
    [
      { transform: 'translate(-50%, -50%) scale(0.35)', opacity: 0.95 },
      {
        transform: `translate(-50%, -50%) scale(${isMajor ? 2.0 : 1.5})`,
        opacity: 0,
      },
    ],
    { duration: isMajor ? 720 : 540, easing: 'ease-out', fill: 'forwards' }
  );
  ringAnim.onfinish = () => ring.remove();
  ringAnim.oncancel = () => ring.remove();

  const pop = document.createElement('div');
  pop.className = `si-fx-pop ${isMajor ? 'major' : ''}`;
  pop.style.left = `${cx}px`;
  pop.style.top = `${cy}px`;
  pop.style.borderColor = color;
  pop.textContent = label;
  layer.appendChild(pop);

  const popAnim = pop.animate(
    [
      { transform: 'translate(-50%, -25%) scale(0.75)', opacity: 0 },
      { transform: 'translate(-50%, -85%) scale(1.06)', opacity: 1, offset: 0.25 },
      { transform: 'translate(-50%, -145%) scale(0.98)', opacity: 0 },
    ],
    { duration: isMajor ? 1200 : 950, easing: 'cubic-bezier(0.22, 0.85, 0.36, 1)', fill: 'forwards' }
  );
  popAnim.onfinish = () => pop.remove();
  popAnim.oncancel = () => pop.remove();
}

// 정령 빠른/느린 능력 시전 파동
export function spawnSpiritCastWave(
  landEl: HTMLElement | null,
  spiritId: SpiritId,
  speed: PowerSpeed
): void {
  if (!isFxEnabled() || !landEl || typeof document === 'undefined') return;
  const layer = getFxLayer();
  if (!layer) return;

  const rect = landEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const color = SPIRITS[spiritId].themeColor;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  const wave = document.createElement('div');
  wave.className = `si-fx-wave ${speed}`;
  wave.style.left = `${cx}px`;
  wave.style.top = `${cy}px`;
  wave.style.borderColor = color;
  wave.style.boxShadow = `0 0 24px ${color}`;
  layer.appendChild(wave);

  const anim = wave.animate(
    [
      { transform: 'translate(-50%, -50%) scale(0.4)', opacity: 0.98 },
      {
        transform: `translate(-50%, -50%) scale(${speed === 'fast' ? 2.1 : 2.35})`,
        opacity: 0,
      },
    ],
    {
      duration: speed === 'fast' ? 620 : 880,
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
      fill: 'forwards',
    }
  );
  anim.onfinish = () => wave.remove();
  anim.oncancel = () => wave.remove();
}
