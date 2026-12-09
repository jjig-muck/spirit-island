import { POWER_CARDS } from '../data/cards';
import { SPIRITS } from '../data/spirits';
import {
  formatLandRef,
  getEffectiveDefend,
  getSpiritPresence,
  isSacredSite,
} from '../engine/helpers';
import type {
  GamePhase,
  GameState,
  LandState,
  PowerSpeed,
  SpiritId,
} from '../types/game';

// 보드 상에서 시각적으로 강조할 말/토큰 변화 종류
export type PieceChangeKind =
  | 'explorer'
  | 'town'
  | 'city'
  | 'dahan'
  | 'blight'
  | 'presence'
  | 'beasts'
  | 'wilds'
  | 'disease'
  | 'strife'
  | 'defend'
  | 'blocked';

export interface LandTokenPulse {
  landId: number;
  kind: PieceChangeKind;
  delta: number;
  label: string;
  color: string;
  spiritId?: SpiritId;
  isMajor?: boolean;
}

export interface PieceMoveTrail {
  fromLandId: number;
  toLandId: number;
  kind: PieceChangeKind;
  label: string;
  color: string;
}

export interface SpiritCastEffect {
  spiritId: SpiritId;
  spiritName: string;
  powerName: string;
  speed: PowerSpeed;
  targetLandIds: number[];
  originLandId?: number;
  isInnate: boolean;
}

export interface VfxBannerInfo {
  kind: 'spirit_fast' | 'spirit_slow' | 'invader' | 'token';
  title: string;
  subtitle: string;
  accentColor: string;
  spiritId?: SpiritId;
}

export interface BoardVfxBurst {
  id: number;
  createdAt: number;
  pulses: LandTokenPulse[];
  trails: PieceMoveTrail[];
  spiritCast: SpiritCastEffect | null;
  banner: VfxBannerInfo | null;
}

export type VfxActionHint =
  | { type: 'power_target'; landId: number }
  | { type: 'convert_beast'; landId: number }
  | { type: 'spirit_target'; spiritIndex: number };

const PIECE_META: Record<
  PieceChangeKind,
  {
    icon: string;
    name: string;
    addColor: string;
    removeColor: string;
  }
> = {
  explorer: {
    icon: '🚩',
    name: '탐험가',
    addColor: '#fbbf24',
    removeColor: '#38bdf8',
  },
  town: {
    icon: '🏠',
    name: '마을',
    addColor: '#fb923c',
    removeColor: '#38bdf8',
  },
  city: {
    icon: '🏰',
    name: '도시',
    addColor: '#f87171',
    removeColor: '#facc15',
  },
  dahan: {
    icon: '⛺',
    name: '다한',
    addColor: '#f59e0b',
    removeColor: '#ef4444',
  },
  blight: {
    icon: '☠️',
    name: '황폐',
    addColor: '#c084fc',
    removeColor: '#4ade80',
  },
  presence: {
    icon: '✨',
    name: '현신',
    addColor: '#fde047',
    removeColor: '#94a3b8',
  },
  beasts: {
    icon: '🐾',
    name: '야수',
    addColor: '#fbbf24',
    removeColor: '#94a3b8',
  },
  wilds: {
    icon: '🌿',
    name: '덤불',
    addColor: '#4ade80',
    removeColor: '#94a3b8',
  },
  disease: {
    icon: '🦠',
    name: '질병',
    addColor: '#a3e635',
    removeColor: '#94a3b8',
  },
  strife: {
    icon: '⚔️',
    name: '투쟁',
    addColor: '#38bdf8',
    removeColor: '#94a3b8',
  },
  defend: {
    icon: '🛡️',
    name: '방어',
    addColor: '#2dd4bf',
    removeColor: '#64748b',
  },
  blocked: {
    icon: '🕊️',
    name: '침략 봉쇄',
    addColor: '#38bdf8',
    removeColor: '#64748b',
  },
};

const MOVABLE_KINDS: PieceChangeKind[] = [
  'explorer',
  'town',
  'city',
  'dahan',
  'beasts',
  'wilds',
  'disease',
  'strife',
];

function formatDeltaLabel(kind: PieceChangeKind, delta: number): string {
  const meta = PIECE_META[kind];
  if (kind === 'blocked') {
    return `${meta.icon} 침략 봉쇄`;
  }
  if (kind === 'blight') {
    return delta > 0 ? `☠️ 황폐 +${delta}` : `✨ 황폐 정화 ${delta}`;
  }
  if ((kind === 'city' || kind === 'town' || kind === 'explorer') && delta < 0) {
    return `💥 ${meta.name} ${Math.abs(delta)} 격파`;
  }
  return delta > 0
    ? `${meta.icon} ${meta.name} +${delta}`
    : `${meta.icon} ${meta.name} ${delta}`;
}

function findNearestOriginLand(
  lands: LandState[],
  spiritId: SpiritId,
  targetLandId: number
): number | undefined {
  const target = lands.find((l) => l.id === targetLandId);
  if (!target) return undefined;

  const origins = lands.filter(
    (l) => l.id !== targetLandId && getSpiritPresence(l, spiritId) > 0
  );
  if (origins.length === 0) return undefined;

  let best = origins[0];
  let bestDist = Infinity;
  for (const o of origins) {
    const dist = Math.hypot(
      o.center.x - target.center.x,
      o.center.y - target.center.y
    );
    if (dist < bestDist) {
      bestDist = dist;
      best = o;
    }
  }
  return best.id;
}

function getSpiritPresenceLandIds(
  lands: LandState[],
  spiritId: SpiritId,
  limit = 3
): number[] {
  const sorted = lands
    .filter((l) => getSpiritPresence(l, spiritId) > 0)
    .sort((a, b) => getSpiritPresence(b, spiritId) - getSpiritPresence(a, spiritId))
    .slice(0, limit)
    .map((l) => l.id);

  if (sorted.length > 0) return sorted;
  return lands[0] ? [lands[0].id] : [];
}

function detectSpiritCast(
  prev: GameState,
  next: GameState,
  pulses: LandTokenPulse[],
  actionHint?: VfxActionHint
): SpiritCastEffect | null {
  // 1) 사나운 송곳니: 현신 1개를 야수로 전환
  if (actionHint?.type === 'convert_beast') {
    return {
      spiritId: 'fangs',
      spiritName: SPIRITS.fangs.name,
      powerName: '야성의 화신 (현신→야수)',
      speed: prev.phase === 'fast_powers' ? 'fast' : 'slow',
      targetLandIds: [actionHint.landId],
      isInnate: false,
    };
  }

  const wasPowerPhase =
    prev.phase === 'fast_powers' || prev.phase === 'slow_powers';
  const defaultSpeed: PowerSpeed =
    prev.phase === 'fast_powers' ? 'fast' : 'slow';

  // 2) 구역 선택 능력 시전 완료 (단순 취소 제외)
  if (
    prev.pendingInteraction?.type === 'select_power_target' &&
    next.pendingInteraction?.type !== 'select_power_target'
  ) {
    const { sourceType, sourceId, powerName } = prev.pendingInteraction;
    const prevSp = prev.spirit;
    const nextSp = next.spirits[prev.activeSpiritIndex] ?? next.spirit;
    const consumed =
      sourceType === 'card'
        ? !nextSp.pendingFastCardIds.includes(sourceId) &&
          !nextSp.pendingSlowCardIds.includes(sourceId) &&
          (prevSp.pendingFastCardIds.includes(sourceId) ||
            prevSp.pendingSlowCardIds.includes(sourceId))
        : !prevSp.usedInnateIds.includes(sourceId) &&
          nextSp.usedInnateIds.includes(sourceId);

    if (!consumed) return null;

    let targetLandId = actionHint?.type === 'power_target' ? actionHint.landId : 0;
    if (!targetLandId && pulses.length > 0) {
      targetLandId = pulses[0].landId;
    }
    if (!targetLandId && next.pendingInteraction) {
      if ('landId' in next.pendingInteraction) {
        targetLandId = next.pendingInteraction.landId;
      }
    }
    if (!targetLandId && prev.pendingInteraction.validLandIds.length > 0) {
      targetLandId = prev.pendingInteraction.validLandIds[0];
    }

    const targetLandIds = targetLandId ? [targetLandId] : [];
    const originLandId =
      targetLandId > 0
        ? findNearestOriginLand(prev.lands, prevSp.id, targetLandId)
        : undefined;

    return {
      spiritId: prevSp.id,
      spiritName: SPIRITS[prevSp.id].name,
      powerName,
      speed: defaultSpeed,
      targetLandIds,
      originLandId,
      isInnate: sourceType === 'innate',
    };
  }

  // 3) 투핸드 정령 대상 지원 능력 선택 완료
  if (
    prev.pendingInteraction?.type === 'select_target_spirit' &&
    next.pendingInteraction?.type !== 'select_target_spirit'
  ) {
    const caster = prev.spirit;
    const targetIdx =
      actionHint?.type === 'spirit_target'
        ? actionHint.spiritIndex
        : prev.activeSpiritIndex;
    const targetSp = next.spirits[targetIdx] ?? next.spirit;
    return {
      spiritId: caster.id,
      spiritName: SPIRITS[caster.id].name,
      powerName: prev.pendingInteraction.powerName,
      speed: defaultSpeed,
      targetLandIds: getSpiritPresenceLandIds(next.lands, targetSp.id, 3),
      isInnate: false,
    };
  }

  // 4) 솔로 모드 즉시 발동(targetSelf) 능력 감지
  if (wasPowerPhase && !prev.pendingInteraction) {
    for (let i = 0; i < prev.spirits.length; i++) {
      const pSp = prev.spirits[i];
      const nSp = next.spirits[i];
      if (!nSp) continue;

      const spentFast = pSp.pendingFastCardIds.find(
        (id) => !nSp.pendingFastCardIds.includes(id)
      );
      const spentSlow = pSp.pendingSlowCardIds.find(
        (id) => !nSp.pendingSlowCardIds.includes(id)
      );
      const cardId = spentFast ?? spentSlow;
      // 넘기기(skip)가 아닌 실제 발동인지 확인 (로그에 발동 기록이 생기거나 다음 인터랙션 진입)
      if (cardId && prev.logs[0]?.id !== next.logs[0]?.id) {
        const card = POWER_CARDS[cardId];
        if (card) {
          return {
            spiritId: pSp.id,
            spiritName: SPIRITS[pSp.id].name,
            powerName: card.name,
            speed: defaultSpeed,
            targetLandIds: getSpiritPresenceLandIds(next.lands, pSp.id, 3),
            isInnate: false,
          };
        }
      }

      const usedInnateId = nSp.usedInnateIds.find(
        (id) => !pSp.usedInnateIds.includes(id)
      );
      if (usedInnateId) {
        const innate = SPIRITS[pSp.id].innatePowers.find(
          (inn) => inn.id === usedInnateId
        );
        if (innate) {
          return {
            spiritId: pSp.id,
            spiritName: SPIRITS[pSp.id].name,
            powerName: innate.name,
            speed: innate.speed,
            targetLandIds: getSpiritPresenceLandIds(next.lands, pSp.id, 3),
            isInnate: true,
          };
        }
      }
    }
  }

  return null;
}

function isInvaderPhase(phase: GamePhase): boolean {
  return (
    phase === 'invader_blighted' ||
    phase === 'invader_event' ||
    phase === 'invader_fear' ||
    phase === 'invader_ravage' ||
    phase === 'invader_build' ||
    phase === 'invader_explore'
  );
}

function getInvaderPhaseBannerTitle(phase: GamePhase): string {
  switch (phase) {
    case 'invader_blighted':
      return '☠️ 황폐한 섬 효과 적용';
    case 'invader_event':
      return '🎴 사건 카드 효과';
    case 'invader_fear':
      return '😱 공포 카드 발동';
    case 'invader_ravage':
      return '🔥 침략자 약탈 결과';
    case 'invader_build':
      return '🔨 침략자 건설 완료';
    case 'invader_explore':
      return '🧭 침략자 탐험 완료';
    default:
      return '🛡️ 보드 상태 변화';
  }
}

function buildBanner(
  prev: GameState,
  next: GameState,
  pulses: LandTokenPulse[],
  spiritCast: SpiritCastEffect | null
): VfxBannerInfo | null {
  if (spiritCast) {
    const targetNames = spiritCast.targetLandIds
      .map((id) => next.lands.find((l) => l.id === id))
      .filter((l): l is LandState => Boolean(l))
      .map((l) => formatLandRef(l));
    const speedTag = spiritCast.speed === 'fast' ? '⚡ 빠른 능력' : '🐢 느린 능력';
    const def = SPIRITS[spiritCast.spiritId];
    return {
      kind: spiritCast.speed === 'fast' ? 'spirit_fast' : 'spirit_slow',
      title: `${speedTag} · ${spiritCast.spiritName}`,
      subtitle:
        targetNames.length > 0
          ? `${spiritCast.powerName} → ${targetNames.join(', ')}`
          : spiritCast.powerName,
      accentColor: def.themeColor,
      spiritId: spiritCast.spiritId,
    };
  }

  if (pulses.length === 0) return null;

  // 구역별 대표 변화 요약 (최대 4곳)
  const grouped = new Map<number, LandTokenPulse[]>();
  for (const p of pulses) {
    const list = grouped.get(p.landId) ?? [];
    list.push(p);
    grouped.set(p.landId, list);
  }

  const chunks: string[] = [];
  for (const [landId, landPulses] of grouped.entries()) {
    if (chunks.length >= 4) break;
    const land = next.lands.find((l) => l.id === landId);
    const ref = land ? formatLandRef(land) : `${landId}번`;
    const main = landPulses.find((p) => p.delta > 0) ?? landPulses[0];
    chunks.push(`${ref}(${main.label})`);
  }
  const extraCount = grouped.size - chunks.length;
  const subtitle =
    extraCount > 0 ? `${chunks.join(', ')} 외 ${extraCount}곳` : chunks.join(', ');

  if (isInvaderPhase(prev.phase)) {
    const hasHazard = pulses.some(
      (p) =>
        (p.kind === 'blight' && p.delta > 0) ||
        (p.kind === 'city' && p.delta > 0) ||
        (p.kind === 'town' && p.delta > 0)
    );
    return {
      kind: 'invader',
      title: getInvaderPhaseBannerTitle(prev.phase),
      subtitle,
      accentColor: hasHazard ? '#f97316' : '#fbbf24',
    };
  }

  // 정령 현신/토큰 배치 요약
  const presencePulse = pulses.find((p) => p.kind === 'presence' && p.delta > 0);
  if (presencePulse && presencePulse.spiritId) {
    const def = SPIRITS[presencePulse.spiritId];
    return {
      kind: 'token',
      title: `${presencePulse.label} · ${def.name}`,
      subtitle,
      accentColor: def.themeColor,
      spiritId: presencePulse.spiritId,
    };
  }

  return {
    kind: 'token',
    title: '✨ 말·토큰 배치 변화',
    subtitle,
    accentColor: pulses[0].color,
  };
}

// 이전 상태와 다음 상태의 차이를 분석해 3D/2D 보드 시각 효과 정보 추출
export function extractBoardVfxBurst(
  prev: GameState,
  next: GameState,
  burstId: number,
  actionHint?: VfxActionHint
): BoardVfxBurst | null {
  if (prev === next) return null;
  if (
    prev.boardId !== next.boardId ||
    prev.boardIds.length !== next.boardIds.length ||
    prev.lands.length !== next.lands.length
  ) {
    return null;
  }

  const pulses: LandTokenPulse[] = [];
  const prevMap = new Map<number, LandState>();
  for (const l of prev.lands) prevMap.set(l.id, l);

  for (const nLand of next.lands) {
    const pLand = prevMap.get(nLand.id);
    if (!pLand) continue;

    // 1) 정령별 현신 변화 감지 (성지 완성 여부 구분)
    for (const sp of next.spirits) {
      const before = getSpiritPresence(pLand, sp.id);
      const after = getSpiritPresence(nLand, sp.id);
      const diff = after - before;
      if (diff !== 0) {
        const madeSacred =
          !isSacredSite(pLand, sp.id) && isSacredSite(nLand, sp.id);
        const def = SPIRITS[sp.id];
        pulses.push({
          landId: nLand.id,
          kind: 'presence',
          delta: diff,
          label: madeSacred
            ? '🏛️ 성지 완성!'
            : formatDeltaLabel('presence', diff),
          color: madeSacred ? '#facc15' : def.themeColor,
          spiritId: sp.id,
          isMajor: madeSacred || diff > 0,
        });
      }
    }

    // 2) 일반 말·토큰 수량 변화 감지
    const numericPairs: {
      kind: PieceChangeKind;
      before: number;
      after: number;
    }[] = [
      {
        kind: 'explorer',
        before: pLand.explorers.length,
        after: nLand.explorers.length,
      },
      { kind: 'town', before: pLand.towns.length, after: nLand.towns.length },
      { kind: 'city', before: pLand.cities.length, after: nLand.cities.length },
      { kind: 'dahan', before: pLand.dahan.length, after: nLand.dahan.length },
      { kind: 'blight', before: pLand.blight, after: nLand.blight },
      { kind: 'beasts', before: pLand.beasts, after: nLand.beasts },
      { kind: 'wilds', before: pLand.wilds, after: nLand.wilds },
      { kind: 'disease', before: pLand.disease, after: nLand.disease },
      { kind: 'strife', before: pLand.strife, after: nLand.strife },
    ];

    // 시간 흐름 단계의 일괄 방어 초기화는 시각 노이즈 방지를 위해 제외
    if (prev.phase !== 'time_passes') {
      numericPairs.push({
        kind: 'defend',
        before: getEffectiveDefend(pLand, prev.spirits),
        after: getEffectiveDefend(nLand, next.spirits),
      });
    }

    for (const pair of numericPairs) {
      const diff = pair.after - pair.before;
      if (diff === 0) continue;
      const meta = PIECE_META[pair.kind];
      const isMajor =
        (pair.kind === 'blight' && diff > 0) ||
        (pair.kind === 'city' && diff !== 0) ||
        (pair.kind === 'town' && diff < 0);
      pulses.push({
        landId: nLand.id,
        kind: pair.kind,
        delta: diff,
        label: formatDeltaLabel(pair.kind, diff),
        color: diff > 0 ? meta.addColor : meta.removeColor,
        isMajor,
      });
    }

    // 3) 침략자 봉쇄/건설 스킵 상태 부여 감지
    const wasBlocked = pLand.skipInvaderActions || pLand.skipBuildThisTurn;
    const isBlocked = nLand.skipInvaderActions || nLand.skipBuildThisTurn;
    if (!wasBlocked && isBlocked && prev.phase !== 'time_passes') {
      pulses.push({
        landId: nLand.id,
        kind: 'blocked',
        delta: 1,
        label: formatDeltaLabel('blocked', 1),
        color: PIECE_META.blocked.addColor,
      });
    }
  }

  // 4) 인접 이동 궤적(밀어내기 / 모으기) 추론
  const trails: PieceMoveTrail[] = [];
  for (const kind of MOVABLE_KINDS) {
    const sources = pulses.filter((p) => p.kind === kind && p.delta < 0);
    const dests = pulses.filter((p) => p.kind === kind && p.delta > 0);
    if (sources.length === 0 || dests.length === 0) continue;

    for (const dest of dests) {
      const destLand = next.lands.find((l) => l.id === dest.landId);
      if (!destLand) continue;
      const adjSource = sources.find((s) =>
        destLand.adjacentIds.includes(s.landId)
      );
      if (adjSource) {
        trails.push({
          fromLandId: adjSource.landId,
          toLandId: dest.landId,
          kind,
          label: PIECE_META[kind].name,
          color: PIECE_META[kind].addColor,
        });
      }
    }
  }

  // 5) 정령 빠른/느린 능력 시전 감지
  const spiritCast = detectSpiritCast(prev, next, pulses, actionHint);

  if (pulses.length === 0 && trails.length === 0 && !spiritCast) {
    return null;
  }

  const banner = buildBanner(prev, next, pulses, spiritCast);

  return {
    id: burstId,
    createdAt: Date.now(),
    pulses,
    trails,
    spiritCast,
    banner,
  };
}
