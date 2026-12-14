import type {
  AdversaryId,
  BlightCard,
  EventCard,
  FearCard,
  GameState,
  InvaderCard,
  LandState,
  SpiritId,
  TerrainType,
} from '../types/game';
import { formatLandRef, getSpiritPresence, hasAnySacredSite, matchesInvaderCard } from '../engine/helpers';
import { TERRAIN_META } from './boards';

// 배열 셔플 유틸리티
export function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// 침략자 덱 생성 (기본: 1단계 3장, 2단계 4장, 3단계 5장 + 브란덴부르크-프로이센 레벨 반영)
export function createInvaderDeck(
  adversaryId: AdversaryId = 'none',
  adversaryLevel = 0
): InvaderCard[] {
  const terrains: TerrainType[] = ['mountain', 'wetland', 'sands', 'jungle'];

  const stage1Pool: InvaderCard[] = terrains.map((t) => ({
    id: `inv_s1_${t}`,
    stage: 1,
    terrains: [t],
    label: `1단계 · ${TERRAIN_META[t].label}`,
  }));

  const stage2Pool: InvaderCard[] = [
    ...terrains.map((t) => ({
      id: `inv_s2_${t}`,
      stage: 2 as const,
      terrains: [t],
      label: `2단계 · ${TERRAIN_META[t].label}`,
    })),
    {
      id: 'inv_s2_coastal',
      stage: 2,
      terrains: [],
      isCoastal: true,
      label: '2단계 · 해안가(Coastal)',
    },
  ];

  const stage3Pairs: [TerrainType, TerrainType][] = [
    ['jungle', 'wetland'],
    ['jungle', 'sands'],
    ['jungle', 'mountain'],
    ['sands', 'wetland'],
    ['sands', 'mountain'],
    ['wetland', 'mountain'],
  ];

  const stage3Pool: InvaderCard[] = stage3Pairs.map(([t1, t2]) => ({
    id: `inv_s3_${t1}_${t2}`,
    stage: 3,
    terrains: [t1, t2],
    label: `3단계 · ${TERRAIN_META[t1].label} / ${TERRAIN_META[t2].label}`,
  }));

  const s1 = shuffle(stage1Pool).slice(0, 3);
  const s2 = shuffle(stage2Pool).slice(0, 4);
  const s3 = shuffle(stage3Pool).slice(0, 5);

  // 브란덴부르크-프로이센 Lv2+: 3단계 1장을 1단계와 2단계 사이로 앞당기고, Lv3~6에서 카드 수 조절
  if (adversaryId === 'prussia' && adversaryLevel >= 2) {
    const earlyS3 = s3.shift()!;
    const s1Count =
      adversaryLevel >= 6 ? 0 : adversaryLevel >= 5 ? 1 : adversaryLevel >= 3 ? 2 : 3;
    const s2Count = adversaryLevel >= 4 ? 3 : 4;
    return [...s1.slice(0, s1Count), earlyS3, ...s2.slice(0, s2Count), ...s3];
  }

  return [...s1, ...s2, ...s3];
}

// 공포 덱 장수 및 레벨 구분 계산 (기본 3/3/3 = 9장, 프로이센 Lv3+: 3/4/3, 4/4/3, 4/4/4)
export function getFearDeckTiers(
  adversaryId: AdversaryId = 'none',
  adversaryLevel = 0
): [number, number, number] {
  if (adversaryId === 'prussia') {
    if (adversaryLevel >= 6) return [4, 4, 4];
    if (adversaryLevel >= 4) return [4, 4, 3];
    if (adversaryLevel >= 3) return [3, 4, 3];
  }
  return [3, 3, 3];
}

export function createFearDeck(
  adversaryId: AdversaryId = 'none',
  adversaryLevel = 0
): FearCard[] {
  const [t1, t2, t3] = getFearDeckTiers(adversaryId, adversaryLevel);
  const total = Math.min(FEAR_CARDS.length, t1 + t2 + t3);
  return shuffle(FEAR_CARDS).slice(0, total);
}

// 구역 투쟁 합계 동기화 & 개체별 투쟁 부착 헬퍼
export function syncStrifeCount(land: LandState): void {
  const sum =
    land.explorers.reduce((a, p) => a + (p.strife ?? 0), 0) +
    land.towns.reduce((a, p) => a + (p.strife ?? 0), 0) +
    land.cities.reduce((a, p) => a + (p.strife ?? 0), 0);
  land.strife = sum;
}

export function attachStrifeToLandPiece(
  land: LandState,
  preferredType?: 'city' | 'town' | 'explorer'
): boolean {
  const pools =
    preferredType === 'city'
      ? [land.cities, land.towns, land.explorers]
      : preferredType === 'town'
        ? [land.towns, land.cities, land.explorers]
        : preferredType === 'explorer'
          ? [land.explorers, land.towns, land.cities]
          : [land.cities, land.towns, land.explorers];

  for (const pool of pools) {
    if (pool.length === 0) continue;
    const clean = pool.find((p) => (p.strife ?? 0) === 0) ?? pool[0];
    clean.strife = (clean.strife ?? 0) + 1;
    syncStrifeCount(land);
    return true;
  }
  return false;
}

// 내부 헬퍼: 가장 침략자가 많은 구역 또는 조건에 맞는 구역 찾기
function cloneLands(lands: LandState[]): LandState[] {
  return lands.map((l) => ({
    ...l,
    adjacentIds: [...l.adjacentIds],
    presenceBySpirit: { ...l.presenceBySpirit },
    explorers: l.explorers.map((p) => ({ ...p })),
    towns: l.towns.map((p) => ({ ...p })),
    cities: l.cities.map((p) => ({ ...p })),
    dahan: l.dahan.map((d) => ({ ...d })),
  }));
}

function getTeamEnergy(s: GameState): number {
  if (!s.spirits || s.spirits.length === 0) return s.spirit.energy;
  return s.spirits.reduce((sum, sp) => sum + sp.energy, 0);
}

function spendTeamEnergy(s: GameState, amount: number): GameState {
  if (!s.spirits || s.spirits.length === 0) {
    return { ...s, spirit: { ...s.spirit, energy: Math.max(0, s.spirit.energy - amount) } };
  }
  const spirits = s.spirits.map((sp) => ({ ...sp }));
  let remaining = amount;
  const order = [
    s.activeSpiritIndex,
    ...spirits.map((_, idx) => idx).filter((idx) => idx !== s.activeSpiritIndex),
  ];
  for (const idx of order) {
    if (remaining <= 0) break;
    const take = Math.min(spirits[idx].energy, remaining);
    spirits[idx].energy -= take;
    remaining -= take;
  }
  return { ...s, spirits, spirit: spirits[s.activeSpiritIndex] };
}

function addTeamEnergy(s: GameState, amountEachOrSingle: number): GameState {
  if (!s.spirits || s.spirits.length === 0) {
    return { ...s, spirit: { ...s.spirit, energy: s.spirit.energy + amountEachOrSingle } };
  }
  const spirits = s.spirits.map((sp, idx) =>
    idx === s.activeSpiritIndex ? { ...sp, energy: sp.energy + amountEachOrSingle } : { ...sp }
  );
  return { ...s, spirits, spirit: spirits[s.activeSpiritIndex] };
}

function destroyPresenceOnLand(land: LandState): boolean {
  if (land.presence <= 0) return false;
  const entries = Object.entries(land.presenceBySpirit ?? {}) as [SpiritId, number][];
  const target = entries.find(([, cnt]) => cnt > 0);
  if (target) {
    land.presenceBySpirit[target[0]] = target[1] - 1;
    land.presence = Object.values(land.presenceBySpirit).reduce((a, v) => a + (v ?? 0), 0);
  } else {
    land.presence -= 1;
  }
  return true;
}

let pieceSeq = 1000;
export function nextPieceId(prefix: string): string {
  pieceSeq += 1;
  return `${prefix}_${pieceSeq}`;
}

export function destroyTopInvader(land: LandState, prefer: 'explorer' | 'town' | 'city'): boolean {
  let removed = false;
  if (prefer === 'city' && land.cities.length > 0) {
    land.cities.pop();
    removed = true;
  } else if ((prefer === 'town' || prefer === 'city') && land.towns.length > 0) {
    land.towns.pop();
    removed = true;
  } else if (land.explorers.length > 0) {
    land.explorers.pop();
    removed = true;
  } else if (land.towns.length > 0) {
    land.towns.pop();
    removed = true;
  } else if (land.cities.length > 0) {
    land.cities.pop();
    removed = true;
  }
  if (removed) syncStrifeCount(land);
  return removed;
}

// 공포 카드 풀 (12장 중 9~12장 사용, 단일 구역 대상 카드는 플레이어가 직접 구역 선택)
export const FEAR_CARDS: FearCard[] = [
  {
    id: 'fear_dahan_threaten',
    image: './assets/cards/fears/fear_dahan_threaten.webp',
    name: '다한의 위협',
    englishName: 'Dahan Threaten',
    level1: '다한이 있는 구역 1곳에서 방어 2를 얻습니다.',
    level2: '다한이 있는 모든 구역에서 방어 2를 얻습니다.',
    level3: '다한이 있는 모든 구역에서 방어 4를 얻습니다.',
    getSelectableLands: (level, state) => {
      if (level !== 1) return null;
      const validLandIds = state.lands.filter((l) => l.dahan.length > 0).map((l) => l.id);
      return validLandIds.length > 0
        ? { validLandIds, prompt: '다한이 있는 구역 1곳을 선택해 방어 +2를 부여하세요.' }
        : null;
    },
    resolveOnLand: (level, landId, state) => {
      const lands = cloneLands(state.lands);
      const t = lands.find((l) => l.id === landId);
      if (!t || level !== 1) return { nextState: state, summary: '효과 없음' };
      t.defend += 2;
      return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 구역에 방어 +2 적용.` };
    },
    resolve: (level, state) => {
      const lands = cloneLands(state.lands);
      const targets = lands.filter((l) => l.dahan.length > 0);
      if (targets.length === 0) return { nextState: state, summary: '다한이 있는 구역이 없어 효과가 없습니다.' };
      if (level === 1) {
        targets[0].defend += 2;
        return { nextState: { ...state, lands }, summary: `${formatLandRef(targets[0])} 구역에 방어 +2 적용.` };
      }
      const amt = level === 2 ? 2 : 4;
      targets.forEach((l) => (l.defend += amt));
      return { nextState: { ...state, lands }, summary: `다한이 있는 ${targets.length}개 구역에 방어 +${amt} 적용.` };
    },
  },
  {
    id: 'fear_frightful_storms',
    image: './assets/cards/fears/fear_frightful_storms.webp',
    name: '끔찍한 폭풍',
    englishName: 'Frightful Storms',
    level1: '해안 구역 1곳의 탐험가 1명을 파괴합니다.',
    level2: '모든 해안 구역에서 탐험가 최대 1명씩 파괴합니다.',
    level3: '모든 해안 구역에서 탐험가 1명과 마을 1개씩 파괴합니다.',
    getSelectableLands: (level, state) => {
      if (level !== 1) return null;
      const validLandIds = state.lands
        .filter((l) => l.isCoastal && l.explorers.length > 0)
        .map((l) => l.id);
      return validLandIds.length > 0
        ? { validLandIds, prompt: '탐험가 1명을 파괴할 해안 구역을 선택하세요.' }
        : null;
    },
    resolveOnLand: (_level, landId, state) => {
      const lands = cloneLands(state.lands);
      const t = lands.find((l) => l.id === landId);
      if (!t || t.explorers.length === 0) return { nextState: state, summary: '대상 탐험가가 없습니다.' };
      t.explorers.pop();
      syncStrifeCount(t);
      return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 해안 구역의 탐험가 1명을 파괴했습니다.` };
    },
    resolve: (level, state) => {
      const lands = cloneLands(state.lands);
      let removed = 0;
      for (const l of lands) {
        if (!l.isCoastal) continue;
        if (l.explorers.length > 0) {
          l.explorers.pop();
          removed += 1;
          syncStrifeCount(l);
          if (level === 1) break;
        }
        if (level === 3 && l.towns.length > 0) {
          l.towns.pop();
          removed += 1;
          syncStrifeCount(l);
        }
      }
      return { nextState: { ...state, lands }, summary: `해안 구역에서 침략자 ${removed}체를 제거했습니다.` };
    },
  },
  {
    id: 'fear_avoid_approach',
    image: './assets/cards/fears/fear_avoid_approach.webp',
    name: '접근을 꺼리다',
    englishName: 'Avoid the Dahan',
    level1: '다한이 2명 이상 있는 구역 1곳에서 이번 턴 방어 2를 얻습니다.',
    level2: '다한이 있는 모든 구역에서 이번 턴 방어 3을 얻습니다.',
    level3: '다한이 있는 모든 구역에서 침략자가 이번 턴 건설을 건너뜁니다.',
    getSelectableLands: (level, state) => {
      if (level !== 1) return null;
      const validLandIds = state.lands.filter((l) => l.dahan.length >= 2).map((l) => l.id);
      return validLandIds.length > 0
        ? { validLandIds, prompt: '방어 +2를 적용할 다한(2명+) 구역을 선택하세요.' }
        : null;
    },
    resolveOnLand: (_level, landId, state) => {
      const lands = cloneLands(state.lands);
      const t = lands.find((l) => l.id === landId);
      if (!t) return { nextState: state, summary: '효과 없음' };
      t.defend += 2;
      return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 구역에 방어 +2 적용.` };
    },
    resolve: (level, state) => {
      const lands = cloneLands(state.lands);
      let count = 0;
      for (const l of lands) {
        if (level === 1 && l.dahan.length >= 2) {
          l.defend += 2;
          count += 1;
          break;
        }
        if (level === 2 && l.dahan.length > 0) {
          l.defend += 3;
          count += 1;
        }
        if (level === 3 && l.dahan.length > 0) {
          l.skipBuildThisTurn = true;
          count += 1;
        }
      }
      return { nextState: { ...state, lands }, summary: `${count}개 구역에 공포 효과(방어/건설 저지)가 적용되었습니다.` };
    },
  },
  {
    id: 'fear_emigration',
    image: './assets/cards/fears/fear_emigration.webp',
    name: '본국으로 도주',
    englishName: 'Emigration Accelerates',
    level1: '약탈 예정이 아닌 구역의 탐험가 1명을 파괴합니다.',
    level2: '해안 구역 1곳의 마을 1개를 파괴합니다.',
    level3: '해안 구역 1곳의 도시 1개(또는 마을 1개)를 파괴합니다.',
    getSelectableLands: (level, state) => {
      const validLandIds = state.lands
        .filter((l) => {
          if (level === 1) {
            const isRavaging = state.ravageSlot ? matchesInvaderCard(l, state.ravageSlot) : false;
            return !isRavaging && l.explorers.length > 0;
          }
          if (level === 2) return l.isCoastal && l.towns.length > 0;
          return l.isCoastal && (l.cities.length > 0 || l.towns.length > 0);
        })
        .map((l) => l.id);
      if (validLandIds.length === 0) return null;
      return {
        validLandIds,
        prompt:
          level === 1
            ? '탐험가 1명을 제거할 구역을 선택하세요.'
            : level === 2
              ? '마을 1개를 파괴할 해안 구역을 선택하세요.'
              : '도시(또는 마을)를 파괴할 해안 구역을 선택하세요.',
      };
    },
    resolveOnLand: (level, landId, state) => {
      const lands = cloneLands(state.lands);
      const t = lands.find((l) => l.id === landId);
      if (!t) return { nextState: state, summary: '효과 없음' };
      if (level === 1 && t.explorers.length > 0) {
        t.explorers.pop();
        syncStrifeCount(t);
        return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 구역의 탐험가 1명을 제거했습니다.` };
      }
      if (level === 2 && t.towns.length > 0) {
        t.towns.pop();
        syncStrifeCount(t);
        return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 해안 구역의 마을 1개를 파괴했습니다.` };
      }
      if (t.cities.length > 0) {
        t.cities.pop();
        syncStrifeCount(t);
        return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 해안 구역의 도시 1개를 파괴했습니다.` };
      }
      if (t.towns.length > 0) {
        t.towns.pop();
        syncStrifeCount(t);
        return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 해안 구역의 마을 1개를 파괴했습니다.` };
      }
      return { nextState: state, summary: '적합한 대상이 없었습니다.' };
    },
    resolve: (level, state) => {
      const lands = cloneLands(state.lands);
      let msg = '적합한 대상이 없어 효과가 없었습니다.';
      if (level === 1) {
        const t = lands.find((l) => l.explorers.length > 0 && !(state.ravageSlot && matchesInvaderCard(l, state.ravageSlot)));
        if (t) {
          t.explorers.pop();
          syncStrifeCount(t);
          msg = `${formatLandRef(t)} 구역의 탐험가 1명을 제거했습니다.`;
        }
      } else if (level === 2) {
        const t = lands.find((l) => l.isCoastal && l.towns.length > 0);
        if (t) {
          t.towns.pop();
          syncStrifeCount(t);
          msg = `${formatLandRef(t)} 구역의 마을 1개를 파괴했습니다.`;
        }
      } else {
        const t = lands.find((l) => l.isCoastal && l.cities.length > 0) ?? lands.find((l) => l.isCoastal && l.towns.length > 0);
        if (t) {
          if (t.cities.length > 0) t.cities.pop();
          else t.towns.pop();
          syncStrifeCount(t);
          msg = `${formatLandRef(t)} 구역의 건물을 파괴했습니다.`;
        }
      }
      return { nextState: { ...state, lands }, summary: msg };
    },
  },
  {
    id: 'fear_screeching_beasts',
    image: './assets/cards/fears/fear_screeching_beasts.webp',
    name: '울부짖는 짐승들',
    englishName: 'Beasts Attack',
    level1: '야수 토큰이 있는 구역 1곳에서 탐험가 1명을 파괴합니다.',
    level2: '야수 토큰이 있는 모든 구역에서 침략자에게 피해 2를 줍니다.',
    level3: '야수 토큰이 있는 모든 구역에서 침략자에게 피해 3 및 투쟁 1개를 추가합니다.',
    getSelectableLands: (level, state) => {
      if (level !== 1) return null;
      const validLandIds = state.lands
        .filter((l) => l.beasts > 0 && l.explorers.length > 0)
        .map((l) => l.id);
      return validLandIds.length > 0
        ? { validLandIds, prompt: '야수로 탐험가 1명을 제거할 구역을 선택하세요.' }
        : null;
    },
    resolveOnLand: (_level, landId, state) => {
      const lands = cloneLands(state.lands);
      const t = lands.find((l) => l.id === landId);
      if (!t || t.explorers.length === 0) return { nextState: state, summary: '효과 없음' };
      t.explorers.pop();
      syncStrifeCount(t);
      return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 구역에서 야수가 탐험가 1명을 처치했습니다.` };
    },
    resolve: (level, state) => {
      const lands = cloneLands(state.lands);
      let affected = 0;
      for (const l of lands) {
        if (l.beasts <= 0) continue;
        if (level === 1 && l.explorers.length > 0) {
          l.explorers.pop();
          syncStrifeCount(l);
          affected += 1;
          break;
        }
        if (level >= 2 && (l.explorers.length + l.towns.length + l.cities.length > 0)) {
          if (level === 2) destroyTopInvader(l, 'town');
          else {
            destroyTopInvader(l, 'city');
            attachStrifeToLandPiece(l);
          }
          affected += 1;
        }
      }
      return { nextState: { ...state, lands }, summary: `야수 구역 ${affected}곳에서 침략자를 습격했습니다.` };
    },
  },
  {
    id: 'fear_strife_ranks',
    image: './assets/cards/fears/fear_strife_ranks.webp',
    name: '대열 속의 분열',
    englishName: 'Discord Among the Ranks',
    level1: '건물이 있는 구역 1곳에 투쟁(Strife) 1개를 추가합니다.',
    level2: '건물이 있는 구역 1곳에 투쟁 2개를 추가합니다.',
    level3: '침략자가 2체 이상 있는 모든 구역에 투쟁 1개씩 추가합니다.',
    getSelectableLands: (level, state) => {
      if (level === 3) return null;
      const validLandIds = state.lands
        .filter((l) => l.towns.length + l.cities.length > 0)
        .map((l) => l.id);
      return validLandIds.length > 0
        ? { validLandIds, prompt: `투쟁 ${level === 1 ? '1개' : '2개'}를 추가할 건물 구역을 선택하세요.` }
        : null;
    },
    resolveOnLand: (level, landId, state) => {
      const lands = cloneLands(state.lands);
      const t = lands.find((l) => l.id === landId);
      if (!t) return { nextState: state, summary: '효과 없음' };
      const cnt = level === 1 ? 1 : 2;
      for (let i = 0; i < cnt; i++) attachStrifeToLandPiece(t);
      return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 구역에 투쟁 토큰 ${cnt}개를 부착했습니다.` };
    },
    resolve: (level, state) => {
      const lands = cloneLands(state.lands);
      let added = 0;
      if (level === 1) {
        const t = lands.find((l) => l.towns.length + l.cities.length > 0);
        if (t && attachStrifeToLandPiece(t)) added = 1;
      } else if (level === 2) {
        const t = [...lands].find((l) => l.towns.length + l.cities.length > 0);
        if (t) {
          if (attachStrifeToLandPiece(t)) added += 1;
          if (attachStrifeToLandPiece(t)) added += 1;
        }
      } else {
        lands.forEach((l) => {
          if (l.explorers.length + l.towns.length + l.cities.length >= 2 && attachStrifeToLandPiece(l)) {
            added += 1;
          }
        });
      }
      return { nextState: { ...state, lands }, summary: `총 투쟁 토큰 ${added}개를 배치했습니다.` };
    },
  },
  {
    id: 'fear_isolation',
    image: './assets/cards/fears/fear_isolation.webp',
    name: '공포 속의 고립',
    englishName: 'Panic in the Outposts',
    level1: '탐험가만 있는 구역 1곳의 탐험가를 모두 파괴합니다.',
    level2: '모든 구역에서 방어 1을 얻습니다.',
    level3: '모든 구역에서 방어 2를 얻고, 탐험가 1명씩 제거합니다.',
    getSelectableLands: (level, state) => {
      if (level !== 1) return null;
      const validLandIds = state.lands
        .filter((l) => l.explorers.length > 0 && l.towns.length === 0 && l.cities.length === 0)
        .map((l) => l.id);
      return validLandIds.length > 0
        ? { validLandIds, prompt: '탐험가를 모두 파괴할 고립 구역을 선택하세요.' }
        : null;
    },
    resolveOnLand: (_level, landId, state) => {
      const lands = cloneLands(state.lands);
      const t = lands.find((l) => l.id === landId);
      if (!t) return { nextState: state, summary: '효과 없음' };
      const cnt = t.explorers.length;
      t.explorers = [];
      syncStrifeCount(t);
      return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 구역의 고립된 탐험가 ${cnt}명을 제거했습니다.` };
    },
    resolve: (level, state) => {
      const lands = cloneLands(state.lands);
      if (level === 1) {
        const t = lands.find((l) => l.explorers.length > 0 && l.towns.length === 0 && l.cities.length === 0);
        if (t) {
          const cnt = t.explorers.length;
          t.explorers = [];
          syncStrifeCount(t);
          return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 구역의 고립된 탐험가 ${cnt}명을 제거했습니다.` };
        }
        return { nextState: state, summary: '탐험가만 있는 구역이 없었습니다.' };
      }
      lands.forEach((l) => {
        l.defend += level === 2 ? 1 : 2;
        if (level === 3 && l.explorers.length > 0) {
          l.explorers.pop();
          syncStrifeCount(l);
        }
      });
      return { nextState: { ...state, lands }, summary: `모든 구역에 공포 효과(방어 +${level === 2 ? 1 : 2})를 적용했습니다.` };
    },
  },
  {
    id: 'fear_disease_spreads',
    image: './assets/cards/fears/fear_disease_spreads.webp',
    name: '전염병의 공포',
    englishName: 'Quarantine and Panic',
    level1: '질병 토큰이 있는 구역 1곳의 건설을 건너뜁니다(질병 제거 안 함).',
    level2: '질병 토큰이 없는 침략자 구역 1곳에 질병 1개를 추가합니다.',
    level3: '질병 토큰이 있는 모든 구역에서 마을 1개(또는 탐험가)를 파괴합니다.',
    getSelectableLands: (level, state) => {
      if (level === 1) {
        const validLandIds = state.lands.filter((l) => l.disease > 0).map((l) => l.id);
        return validLandIds.length > 0
          ? { validLandIds, prompt: '이번 턴 건설을 건너뛸 질병 구역을 선택하세요.' }
          : null;
      }
      if (level === 2) {
        const validLandIds = state.lands
          .filter((l) => l.disease === 0 && l.explorers.length + l.towns.length + l.cities.length > 0)
          .map((l) => l.id);
        return validLandIds.length > 0
          ? { validLandIds, prompt: '질병 토큰 1개를 추가할 침략자 구역을 선택하세요.' }
          : null;
      }
      return null;
    },
    resolveOnLand: (level, landId, state) => {
      const lands = cloneLands(state.lands);
      const t = lands.find((l) => l.id === landId);
      if (!t) return { nextState: state, summary: '효과 없음' };
      if (level === 1) {
        t.skipBuildThisTurn = true;
        return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 구역은 질병 공포로 이번 턴 건설을 건너뜁니다.` };
      }
      t.disease += 1;
      return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 구역에 질병 토큰 1개를 추가했습니다.` };
    },
    resolve: (level, state) => {
      const lands = cloneLands(state.lands);
      if (level === 1) {
        const t = lands.find((l) => l.disease > 0);
        if (t) {
          t.skipBuildThisTurn = true;
          return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 구역은 질병 공포로 이번 턴 건설을 건너뜁니다.` };
        }
        return { nextState: state, summary: '질병 토큰이 있는 구역이 없었습니다.' };
      }
      if (level === 2) {
        const t = [...lands].find((l) => l.disease === 0 && l.explorers.length + l.towns.length + l.cities.length > 0);
        if (t) {
          t.disease += 1;
          return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 구역에 질병 토큰 1개를 추가했습니다.` };
        }
        return { nextState: state, summary: '침략자가 있는 빈 구역이 없었습니다.' };
      }
      let killed = 0;
      lands.forEach((l) => {
        if (l.disease > 0 && destroyTopInvader(l, 'town')) killed += 1;
      });
      return { nextState: { ...state, lands }, summary: `질병이 퍼진 구역에서 침략자 ${killed}체를 파괴했습니다.` };
    },
  },
  {
    id: 'fear_overgrowth',
    image: './assets/cards/fears/fear_overgrowth.webp',
    name: '길 잃은 정찰대',
    englishName: 'Lost in the Wilds',
    level1: '덤불 토큰이 있는 구역 1곳의 탐험가 1명을 파괴합니다.',
    level2: '내륙 구역 1곳에 덤불(Wilds) 토큰 1개를 추가합니다.',
    level3: '덤불 토큰이 있는 모든 구역에서 이번 턴 약탈과 건설을 건너뜁니다.',
    getSelectableLands: (level, state) => {
      if (level === 1) {
        const validLandIds = state.lands
          .filter((l) => l.wilds > 0 && l.explorers.length > 0)
          .map((l) => l.id);
        return validLandIds.length > 0
          ? { validLandIds, prompt: '탐험가 1명을 제거할 덤불 구역을 선택하세요.' }
          : null;
      }
      if (level === 2) {
        const validLandIds = state.lands.filter((l) => !l.isCoastal).map((l) => l.id);
        return validLandIds.length > 0
          ? { validLandIds, prompt: '덤불(Wilds) 토큰 1개를 추가할 내륙 구역을 선택하세요.' }
          : null;
      }
      return null;
    },
    resolveOnLand: (level, landId, state) => {
      const lands = cloneLands(state.lands);
      const t = lands.find((l) => l.id === landId);
      if (!t) return { nextState: state, summary: '효과 없음' };
      if (level === 1 && t.explorers.length > 0) {
        t.explorers.pop();
        syncStrifeCount(t);
        return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 구역에서 길을 잃은 탐험가 1명을 제거했습니다.` };
      }
      t.wilds += 1;
      return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 내륙 구역에 덤불 토큰 1개를 추가했습니다.` };
    },
    resolve: (level, state) => {
      const lands = cloneLands(state.lands);
      if (level === 1) {
        const t = lands.find((l) => l.wilds > 0 && l.explorers.length > 0);
        if (t) {
          t.explorers.pop();
          syncStrifeCount(t);
          return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 구역에서 길을 잃은 탐험가 1명을 제거했습니다.` };
        }
        return { nextState: state, summary: '덤불 구역에 탐험가가 없었습니다.' };
      }
      if (level === 2) {
        const t = lands.find((l) => !l.isCoastal) ?? lands[0];
        t.wilds += 1;
        return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 내륙 구역에 덤불 토큰 1개를 추가했습니다.` };
      }
      let cnt = 0;
      lands.forEach((l) => {
        if (l.wilds > 0) {
          l.skipInvaderActions = true;
          cnt += 1;
        }
      });
      return { nextState: { ...state, lands }, summary: `덤불이 우거진 ${cnt}개 구역의 침략자 행동이 봉쇄되었습니다.` };
    },
  },
  {
    id: 'fear_belief_takes_root',
    image: './assets/cards/fears/fear_belief_takes_root.webp',
    name: '뿌리내리는 경외감',
    englishName: 'Belief Takes Root',
    level1: '성지 구역에서 방어 2를 얻습니다.',
    level2: '성지 구역과 인접 구역에서 방어 2를 얻습니다.',
    level3: '모든 성지 구역에서 마을 1개를 파괴합니다.',
    resolve: (level, state) => {
      const lands = cloneLands(state.lands);
      const sacred = lands.filter((l) => hasAnySacredSite(l, state.spirits ?? state.spirit.id));
      if (sacred.length === 0) return { nextState: state, summary: '성지가 없어 효과가 없었습니다.' };
      if (level === 1) {
        sacred.forEach((l) => (l.defend += 2));
        return { nextState: { ...state, lands }, summary: `성지 ${sacred.length}곳에 방어 +2.` };
      }
      if (level === 2) {
        const ids = new Set<number>();
        sacred.forEach((s) => {
          ids.add(s.id);
          s.adjacentIds.forEach((adj) => ids.add(adj));
        });
        lands.forEach((l) => {
          if (ids.has(l.id)) l.defend += 2;
        });
        return { nextState: { ...state, lands }, summary: `성지 및 인접 ${ids.size}개 구역에 방어 +2.` };
      }
      let kills = 0;
      sacred.forEach((s) => {
        if (s.towns.length > 0) {
          s.towns.pop();
          syncStrifeCount(s);
          kills += 1;
        }
      });
      return { nextState: { ...state, lands }, summary: `성지 주변에서 마을 ${kills}개를 무너뜨렸습니다.` };
    },
  },
  {
    id: 'fear_trade_suffers',
    image: './assets/cards/fears/fear_trade_suffers.webp',
    name: '교역로의 붕괴',
    englishName: 'Trade Suffers',
    level1: '해안 구역 1곳에서 방어 2를 얻습니다.',
    level2: '해안 구역 1곳의 이번 턴 건설을 건너뜁니다.',
    level3: '도시 1개를 마을 1개로 축소합니다.',
    getSelectableLands: (level, state) => {
      const validLandIds = state.lands
        .filter((l) => (level === 3 ? l.cities.length > 0 : l.isCoastal))
        .map((l) => l.id);
      if (validLandIds.length === 0) return null;
      return {
        validLandIds,
        prompt:
          level === 1
            ? '방어 +2를 적용할 해안 구역을 선택하세요.'
            : level === 2
              ? '이번 턴 건설을 건너뛸 해안 구역을 선택하세요.'
              : '도시 1개를 마을로 축소할 구역을 선택하세요.',
      };
    },
    resolveOnLand: (level, landId, state) => {
      const lands = cloneLands(state.lands);
      const t = lands.find((l) => l.id === landId);
      if (!t) return { nextState: state, summary: '효과 없음' };
      if (level === 1) {
        t.defend += 2;
        return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 해안 구역에 방어 +2.` };
      }
      if (level === 2) {
        t.skipBuildThisTurn = true;
        return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 해안 구역이 이번 턴 건설을 건너뜁니다.` };
      }
      if (t.cities.length > 0) {
        t.cities.pop();
        t.towns.push({ id: nextPieceId('town'), type: 'town', damage: 0 });
        syncStrifeCount(t);
        return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 구역의 도시 1개가 마을로 축소되었습니다.` };
      }
      return { nextState: state, summary: '도시가 없었습니다.' };
    },
    resolve: (level, state) => {
      const lands = cloneLands(state.lands);
      if (level === 1) {
        const t = lands.find((l) => l.isCoastal) ?? lands[0];
        t.defend += 2;
        return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 해안 구역에 방어 +2.` };
      }
      if (level === 2) {
        const t = lands.find((l) => l.isCoastal);
        if (t) t.skipBuildThisTurn = true;
        return { nextState: { ...state, lands }, summary: `${t ? formatLandRef(t) : ''} 해안 구역이 이번 턴 건설을 건너뜁니다.` };
      }
      const c = lands.find((l) => l.cities.length > 0);
      if (c) {
        c.cities.pop();
        c.towns.push({ id: nextPieceId('town'), type: 'town', damage: 0 });
        syncStrifeCount(c);
        return { nextState: { ...state, lands }, summary: `${formatLandRef(c)} 구역의 도시 1개가 마을로 축소되었습니다.` };
      }
      return { nextState: state, summary: '섬에 도시가 없었습니다.' };
    },
  },
  {
    id: 'fear_dahan_raid',
    image: './assets/cards/fears/fear_dahan_raid.webp',
    name: '다한의 기습',
    englishName: 'Dahan Raid',
    level1: '다한이 2명 이상 있는 구역 1곳에서 탐험가 1명을 파괴합니다.',
    level2: '다한이 있는 구역 1곳에서 마을 1개를 파괴합니다.',
    level3: '다한이 있는 모든 구역에서 다한 1명당 피해 1을 줍니다.',
    getSelectableLands: (level, state) => {
      if (level === 3) return null;
      const validLandIds = state.lands
        .filter((l) =>
          level === 1 ? l.dahan.length >= 2 && l.explorers.length > 0 : l.dahan.length > 0 && l.towns.length > 0
        )
        .map((l) => l.id);
      if (validLandIds.length === 0) return null;
      return {
        validLandIds,
        prompt: level === 1 ? '탐험가 1명을 파괴할 다한(2명+) 구역을 선택하세요.' : '마을 1개를 파괴할 다한 구역을 선택하세요.',
      };
    },
    resolveOnLand: (level, landId, state) => {
      const lands = cloneLands(state.lands);
      const t = lands.find((l) => l.id === landId);
      if (!t) return { nextState: state, summary: '효과 없음' };
      if (level === 1 && t.explorers.length > 0) {
        t.explorers.pop();
        syncStrifeCount(t);
        return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 구역에서 다한이 탐험가 1명을 처치했습니다.` };
      }
      if (t.towns.length > 0) {
        t.towns.pop();
        syncStrifeCount(t);
        return { nextState: { ...state, lands }, summary: `${formatLandRef(t)} 구역에서 다한이 마을 1개를 파괴했습니다.` };
      }
      return { nextState: state, summary: '효과 없음' };
    },
    resolve: (level, state) => {
      const lands = cloneLands(state.lands);
      let kills = 0;
      if (level === 1) {
        const t = lands.find((l) => l.dahan.length >= 2 && l.explorers.length > 0);
        if (t) {
          t.explorers.pop();
          syncStrifeCount(t);
          kills = 1;
        }
      } else if (level === 2) {
        const t = lands.find((l) => l.dahan.length > 0 && l.towns.length > 0);
        if (t) {
          t.towns.pop();
          syncStrifeCount(t);
          kills = 1;
        }
      } else {
        lands.forEach((l) => {
          if (l.dahan.length > 0) {
            let dmg = l.dahan.length;
            while (dmg > 0) {
              if (l.towns.length > 0 && dmg >= 2 - l.towns[0].damage) {
                dmg -= 2 - l.towns[0].damage;
                l.towns.shift();
                kills += 1;
              } else if (l.explorers.length > 0) {
                dmg -= 1;
                l.explorers.shift();
                kills += 1;
              } else if (l.cities.length > 0 && dmg >= 3 - l.cities[0].damage) {
                dmg -= 3 - l.cities[0].damage;
                l.cities.shift();
                kills += 1;
              } else if (l.cities.length > 0) {
                l.cities[0].damage += dmg;
                dmg = 0;
              } else if (l.towns.length > 0) {
                l.towns[0].damage += dmg;
                dmg = 0;
              } else {
                dmg = 0;
              }
            }
            syncStrifeCount(l);
          }
        });
      }
      return { nextState: { ...state, lands }, summary: `다한의 기습으로 침략자 ${kills}체를 처치했습니다.` };
    },
  },
];

// 가지와 발톱 사건 카드 (10장)
export const EVENT_CARDS: EventCard[] = [
  {
    id: 'event_rising_interest',
    image: './assets/cards/events/event_rising_interest.webp',
    name: '섬에 대한 관심 고조',
    englishName: 'Rising Interest in the Island',
    topDescription: '침략자들이 섬의 자원을 노리고 몰려옵니다. 에너지나 원소로 막아내거나 침략자의 확장을 허용해야 합니다.',
    choices: [
      {
        id: 'pay_energy',
        label: '에너지 2 지불 (정령의 위엄 과시)',
        costDescription: '에너지 -2',
        canAfford: (s) => getTeamEnergy(s) >= 2,
        apply: (s) => ({
          nextState: spendTeamEnergy(s, 2),
          summary: '에너지 2를 지불해 침략자의 기세를 꺾었습니다.',
        }),
      },
      {
        id: 'allow_explorer',
        label: '해안 구역에 탐험가 1명 추가 허용',
        costDescription: '무료 (해안 구역 탐험가 +1)',
        canAfford: () => true,
        getPendingTarget: (s) => {
          const validLandIds = s.lands.filter((l) => l.isCoastal).map((l) => l.id);
          return validLandIds.length > 1
            ? { mode: 'land', validLandIds, prompt: '탐험가 1명을 추가할 해안 구역을 선택하세요.' }
            : null;
        },
        applyWithTarget: (s, targetId) => {
          const lands = cloneLands(s.lands);
          const coastal = lands.find((l) => l.id === Number(targetId)) ?? lands[0];
          coastal.explorers.push({ id: nextPieceId('exp'), type: 'explorer', damage: 0 });
          return {
            nextState: { ...s, lands },
            summary: `${formatLandRef(coastal)} 해안 구역에 탐험가 1명이 상륙했습니다.`,
          };
        },
        apply: (s) => {
          const lands = cloneLands(s.lands);
          const coastal = lands.find((l) => l.isCoastal) ?? lands[0];
          coastal.explorers.push({ id: nextPieceId('exp'), type: 'explorer', damage: 0 });
          return {
            nextState: { ...s, lands },
            summary: `${formatLandRef(coastal)} 해안 구역에 탐험가 1명이 상륙했습니다.`,
          };
        },
      },
    ],
    tokenEffectDescription: '야수 토큰이 있는 모든 구역에서 침략자 1명당(최대 야수 수) 공포 +1.',
    applyTokenEffect: (s) => {
      const beastLands = s.lands.filter((l) => l.beasts > 0 && l.explorers.length + l.towns.length + l.cities.length > 0);
      const gain = Math.min(3, beastLands.length);
      return {
        nextState: { ...s, fearPool: s.fearPool + gain },
        summary: gain > 0 ? `야수들의 위협으로 공포 +${gain}!` : '야수와 마주친 침략자가 없었습니다.',
      };
    },
    dahanEffectDescription: '다한이 2명 이상 모인 구역에서 방어 +1.',
    applyDahanEffect: (s) => {
      const lands = cloneLands(s.lands);
      let cnt = 0;
      lands.forEach((l) => {
        if (l.dahan.length >= 2) {
          l.defend += 1;
          cnt += 1;
        }
      });
      return { nextState: { ...s, lands }, summary: `다한 결집 구역 ${cnt}곳에 방어 +1.` };
    },
  },
  {
    id: 'event_new_species',
    image: './assets/cards/events/event_new_species.webp',
    name: '신종 생물의 발견',
    englishName: 'New Species Spread',
    topDescription: '섬 깊은 곳에서 낯설고 사나운 야생이 깨어납니다.',
    choices: [
      {
        id: 'add_wilds_for_energy',
        label: '에너지 1 지불 → 정글 구역 1곳에 덤불 1개 추가',
        costDescription: '에너지 -1',
        canAfford: (s) => getTeamEnergy(s) >= 1,
        getPendingTarget: (s) => {
          const validLandIds = s.lands.filter((l) => l.terrain === 'jungle').map((l) => l.id);
          return validLandIds.length > 1
            ? { mode: 'land', validLandIds, prompt: '덤불(Wilds) 1개를 추가할 정글 구역을 선택하세요.' }
            : null;
        },
        applyWithTarget: (s, targetId) => {
          const lands = cloneLands(s.lands);
          const j = lands.find((l) => l.id === Number(targetId)) ?? lands[0];
          j.wilds += 1;
          return {
            nextState: { ...spendTeamEnergy(s, 1), lands },
            summary: `${formatLandRef(j)} 구역에 덤불 토큰 1개를 배치했습니다.`,
          };
        },
        apply: (s) => {
          const lands = cloneLands(s.lands);
          const j = lands.find((l) => l.terrain === 'jungle') ?? lands[0];
          j.wilds += 1;
          return {
            nextState: { ...spendTeamEnergy(s, 1), lands },
            summary: `${formatLandRef(j)} 구역에 덤불 토큰 1개를 배치했습니다.`,
          };
        },
      },
      {
        id: 'gain_energy_event',
        label: '자연의 기운 흡수 (에너지 +1)',
        costDescription: '무료',
        canAfford: () => true,
        apply: (s) => ({
          nextState: addTeamEnergy(s, 1),
          summary: '에너지 +1을 얻었습니다.',
        }),
      },
    ],
    tokenEffectDescription: '야수가 있는 모든 구역에서 탐험가 1명씩 파괴!',
    applyTokenEffect: (s) => {
      const lands = cloneLands(s.lands);
      let killed = 0;
      lands.forEach((l) => {
        if (l.beasts > 0 && l.explorers.length > 0) {
          l.explorers.pop();
          killed += 1;
        }
      });
      return { nextState: { ...s, lands }, summary: `야수들이 탐험가 ${killed}명을 습격해 처치했습니다.` };
    },
    dahanEffectDescription: '성지가 있는 구역에 다한이 있다면 에너지 +1.',
    applyDahanEffect: (s) => {
      const has = s.lands.some((l) => l.presence >= 2 && l.dahan.length > 0);
      if (!has) return { nextState: s, summary: '성지에 다한이 없어 효과가 없었습니다.' };
      return {
        nextState: addTeamEnergy(s, 1),
        summary: '다한의 기도로 에너지 +1을 얻었습니다.',
      };
    },
  },
  {
    id: 'event_outpaced',
    image: './assets/cards/events/event_outpaced.webp',
    name: '거세지는 약탈의 물결',
    englishName: 'Outpaced by the Invaders',
    topDescription: '침략자들의 병참선이 길어지고 있습니다.',
    choices: [
      {
        id: 'discard_to_block',
        label: '손패 카드 1장 버리기 → 공포 +2',
        costDescription: '손패 1장 버림',
        canAfford: (s) => (s.spirits ?? [s.spirit]).some((sp) => sp.handCardIds.length > 0),
        getPendingTarget: (s) => {
          const totalHand = (s.spirits ?? [s.spirit]).reduce((acc, sp) => acc + sp.handCardIds.length, 0);
          return totalHand > 1
            ? { mode: 'discard_card', prompt: '공포 +2를 얻기 위해 버릴 손패 카드 1장을 선택하세요.' }
            : null;
        },
        applyWithTarget: (s, targetId) => {
          const cardId = String(targetId);
          const spirits = (s.spirits ?? [s.spirit]).map((sp) => {
            if (!sp.handCardIds.includes(cardId)) return { ...sp };
            return {
              ...sp,
              handCardIds: sp.handCardIds.filter((id) => id !== cardId),
              discardCardIds: [...sp.discardCardIds, cardId],
            };
          });
          const active = spirits[s.activeSpiritIndex] ?? spirits[0];
          return {
            nextState: { ...s, fearPool: s.fearPool + 2, spirits, spirit: active },
            summary: '선택한 손패 카드 1장을 버려 공포 +2를 얻었습니다.',
          };
        },
        apply: (s) => {
          const spirits = (s.spirits ?? [s.spirit]).map((sp) => ({ ...sp }));
          const holderIdx = spirits.findIndex((sp) => sp.handCardIds.length > 0);
          if (holderIdx >= 0) {
            const [first, ...rest] = spirits[holderIdx].handCardIds;
            spirits[holderIdx] = {
              ...spirits[holderIdx],
              handCardIds: rest,
              discardCardIds: [...spirits[holderIdx].discardCardIds, first],
            };
          }
          const active = spirits[s.activeSpiritIndex] ?? spirits[0];
          return {
            nextState: {
              ...s,
              fearPool: s.fearPool + 2,
              spirits,
              spirit: active,
            },
            summary: '손패 카드 1장을 소모해 공포 +2를 얻었습니다.',
          };
        },
      },
      {
        id: 'add_strife_event',
        label: '보급 부족으로 내분 발생 (도시/마을 구역에 투쟁 +1)',
        costDescription: '무료',
        canAfford: () => true,
        getPendingTarget: (s) => {
          const validLandIds = s.lands.filter((l) => l.cities.length + l.towns.length > 0).map((l) => l.id);
          return validLandIds.length > 1
            ? { mode: 'land', validLandIds, prompt: '투쟁(Strife) 1개를 추가할 건물 구역을 선택하세요.' }
            : null;
        },
        applyWithTarget: (s, targetId) => {
          const lands = cloneLands(s.lands);
          const t = lands.find((l) => l.id === Number(targetId)) ?? lands[0];
          attachStrifeToLandPiece(t);
          return { nextState: { ...s, lands }, summary: `${formatLandRef(t)} 구역에 투쟁 토큰 1개가 놓였습니다.` };
        },
        apply: (s) => {
          const lands = cloneLands(s.lands);
          const t = lands.find((l) => l.cities.length + l.towns.length > 0) ?? lands[0];
          attachStrifeToLandPiece(t);
          return { nextState: { ...s, lands }, summary: `${formatLandRef(t)} 구역에 투쟁 토큰 1개가 놓였습니다.` };
        },
      },
    ],
    tokenEffectDescription: '질병 토큰이 있는 구역에 침략자가 2체 이상 있으면 탐험가 1명 파괴.',
    applyTokenEffect: (s) => {
      const lands = cloneLands(s.lands);
      let cnt = 0;
      lands.forEach((l) => {
        if (l.disease > 0 && l.explorers.length > 0) {
          l.explorers.pop();
          cnt += 1;
        }
      });
      return { nextState: { ...s, lands }, summary: `질병으로 탐험가 ${cnt}명이 쓰러졌습니다.` };
    },
    dahanEffectDescription: '도시가 없는 구역의 다한들이 힘을 합쳐 방어 +2.',
    applyDahanEffect: (s) => {
      const lands = cloneLands(s.lands);
      let cnt = 0;
      lands.forEach((l) => {
        if (l.dahan.length > 0 && l.cities.length === 0) {
          l.defend += 2;
          cnt += 1;
        }
      });
      return { nextState: { ...s, lands }, summary: `${cnt}개 구역의 다한이 방어 +2를 얻었습니다.` };
    },
  },
  {
    id: 'event_years_of_little_rain',
    image: './assets/cards/events/event_years_of_little_rain.webp',
    name: '가뭄의 해',
    englishName: 'Years of Little Rain',
    topDescription: '비가 내리지 않아 메마른 땅에 불씨가 번집니다.',
    choices: [
      {
        id: 'pay_water_energy',
        label: '에너지 2 지불 → 황폐 없는 땅에 다한 1명 추가',
        costDescription: '에너지 -2',
        canAfford: (s) => getTeamEnergy(s) >= 2 && s.lands.some((l) => l.blight === 0),
        getPendingTarget: (s) => {
          const validLandIds = s.lands.filter((l) => l.blight === 0).map((l) => l.id);
          return validLandIds.length > 1
            ? { mode: 'land', validLandIds, prompt: '다한 1명을 추가할 황폐 없는 구역을 선택하세요.' }
            : null;
        },
        applyWithTarget: (s, targetId) => {
          const lands = cloneLands(s.lands);
          const t = lands.find((l) => l.id === Number(targetId)) ?? lands[0];
          t.dahan.push({ id: nextPieceId('dahan'), damage: 0 });
          return {
            nextState: { ...spendTeamEnergy(s, 2), lands },
            summary: `${formatLandRef(t)} 구역에 다한 1명이 태어났습니다.`,
          };
        },
        apply: (s) => {
          const lands = cloneLands(s.lands);
          const t = lands.find((l) => l.blight === 0) ?? lands[0];
          t.dahan.push({ id: nextPieceId('dahan'), damage: 0 });
          return {
            nextState: { ...spendTeamEnergy(s, 2), lands },
            summary: `${formatLandRef(t)} 구역에 다한 1명이 태어났습니다.`,
          };
        },
      },
      {
        id: 'dry_land',
        label: '가뭄 감내 (에너지 +1, 사막 구역에 탐험가 1명 추가)',
        costDescription: '무료',
        canAfford: () => true,
        apply: (s) => {
          const lands = cloneLands(s.lands);
          const sands = lands.find((l) => l.terrain === 'sands') ?? lands[0];
          sands.explorers.push({ id: nextPieceId('exp'), type: 'explorer', damage: 0 });
          return {
            nextState: { ...addTeamEnergy(s, 1), lands },
            summary: `에너지 +1, ${sands.shortLabel || sands.id} 사막 구역에 탐험가 1명이 나타났습니다.`,
          };
        },
      },
    ],
    tokenEffectDescription: '덤불(Wilds) 토큰이 있는 구역에 현신이 있다면 공포 +1.',
    applyTokenEffect: (s) => {
      const has = s.lands.some((l) => l.wilds > 0 && l.presence > 0);
      if (!has) return { nextState: s, summary: '해당 조건의 덤불 구역이 없었습니다.' };
      return { nextState: { ...s, fearPool: s.fearPool + 1 }, summary: '덤불과 정령의 조화로 공포 +1.' };
    },
    dahanEffectDescription: '다한이 가장 많은 구역에서 다한 1명이 인접 구역으로 이동할 수 있습니다(방어 +1).',
    applyDahanEffect: (s) => {
      const lands = cloneLands(s.lands);
      const t = lands.find((l) => l.dahan.length > 0);
      if (t) t.defend += 1;
      return { nextState: { ...s, lands }, summary: t ? `${t.id}번 구역 다한들이 경계를 서서 방어 +1.` : '다한 효과가 없습니다.' };
    },
  },
  {
    id: 'event_war_touches_shores',
    image: './assets/cards/events/event_war_touches_shores.webp',
    name: '해안에 닿은 전쟁의 그림자',
    englishName: "War Touches the Island's Shores",
    topDescription: '외부 대륙의 전운이 침략자들을 난폭하게 만듭니다.',
    choices: [
      {
        id: 'pay_3_stop',
        label: '에너지 3 지불 → 침략자 보급선 차단 (공포 +2)',
        costDescription: '에너지 -3',
        canAfford: (s) => getTeamEnergy(s) >= 3,
        apply: (s) => ({
          nextState: { ...spendTeamEnergy(s, 3), fearPool: s.fearPool + 2 },
          summary: '보급선을 끊어 공포 +2를 얻었습니다.',
        }),
      },
      {
        id: 'coastal_town',
        label: '해안 구역에 투쟁 1개 및 탐험가 1명 추가',
        costDescription: '무료',
        canAfford: () => true,
        apply: (s) => {
          const lands = cloneLands(s.lands);
          const c = lands.find((l) => l.isCoastal) ?? lands[0];
          c.strife += 1;
          c.explorers.push({ id: nextPieceId('exp'), type: 'explorer', damage: 0 });
          return { nextState: { ...s, lands }, summary: `${c.id}번 해안 구역에 탐험가 1명과 투쟁 1개가 추가되었습니다.` };
        },
      },
    ],
    tokenEffectDescription: '투쟁 토큰이 있는 구역마다 공포 +1.',
    applyTokenEffect: (s) => {
      const cnt = s.lands.filter((l) => l.strife > 0).length;
      return { nextState: { ...s, fearPool: s.fearPool + cnt }, summary: `침략자 내분으로 공포 +${cnt}!` };
    },
    dahanEffectDescription: '도시가 있는 구역의 다한들이 저항하여 방어 +2.',
    applyDahanEffect: (s) => {
      const lands = cloneLands(s.lands);
      let cnt = 0;
      lands.forEach((l) => {
        if (l.cities.length > 0 && l.dahan.length > 0) {
          l.defend += 2;
          cnt += 1;
        }
      });
      return { nextState: { ...s, lands }, summary: `도시 근처 ${cnt}개 구역에 다한 방어 +2.` };
    },
  },
  {
    id: 'event_farmers_seek_dahan',
    image: './assets/cards/events/event_farmers_seek_dahan.webp',
    name: '다한의 도움을 청하는 개척민',
    englishName: 'Farmers Seek the Dahan for Aid',
    topDescription: '고립된 개척지 주민들이 다한에게 평화를 청합니다.',
    choices: [
      {
        id: 'convert_town_to_dahan',
        label: '에너지 1 지불 → 다한이 있는 구역의 마을 1개를 다한 1명으로 교체',
        costDescription: '에너지 -1',
        canAfford: (s) => getTeamEnergy(s) >= 1 && s.lands.some((l) => l.dahan.length > 0 && l.towns.length > 0),
        getPendingTarget: (s) => {
          const validLandIds = s.lands.filter((l) => l.dahan.length > 0 && l.towns.length > 0).map((l) => l.id);
          return validLandIds.length > 1
            ? { mode: 'land', validLandIds, prompt: '마을 1개를 다한으로 교체할 구역을 선택하세요.' }
            : null;
        },
        applyWithTarget: (s, targetId) => {
          const lands = cloneLands(s.lands);
          const t = lands.find((l) => l.id === Number(targetId));
          if (t && t.towns.length > 0) {
            t.towns.pop();
            syncStrifeCount(t);
            t.dahan.push({ id: nextPieceId('dahan'), damage: 0 });
          }
          return {
            nextState: { ...spendTeamEnergy(s, 1), lands },
            summary: t ? `${formatLandRef(t)} 구역의 마을이 다한으로 귀화했습니다!` : '대상 구역이 없었습니다.',
          };
        },
        apply: (s) => {
          const lands = cloneLands(s.lands);
          const t = lands.find((l) => l.dahan.length > 0 && l.towns.length > 0);
          if (t) {
            t.towns.pop();
            syncStrifeCount(t);
            t.dahan.push({ id: nextPieceId('dahan'), damage: 0 });
          }
          return {
            nextState: { ...spendTeamEnergy(s, 1), lands },
            summary: t ? `${formatLandRef(t)} 구역의 마을이 다한으로 귀화했습니다!` : '대상 구역이 없었습니다.',
          };
        },
      },
      {
        id: 'reject_aid',
        label: '거절하고 경계 태세 (공포 +1)',
        costDescription: '무료',
        canAfford: () => true,
        apply: (s) => ({
          nextState: { ...s, fearPool: s.fearPool + 1 },
          summary: '경계를 강화해 공포 +1을 얻었습니다.',
        }),
      },
    ],
    tokenEffectDescription: '야수가 있는 정글 구역마다 야수 1개 추가(최대 1회).',
    applyTokenEffect: (s) => {
      const lands = cloneLands(s.lands);
      const t = lands.find((l) => l.terrain === 'jungle' && l.beasts > 0);
      if (t) {
        t.beasts += 1;
        return { nextState: { ...s, lands }, summary: `${t.id}번 정글에 야수 1개가 더 모였습니다.` };
      }
      return { nextState: s, summary: '야수가 있는 정글이 없었습니다.' };
    },
    dahanEffectDescription: '다한이 2명 이상 있는 구역에 투쟁 1개 추가(1곳).',
    applyDahanEffect: (s) => {
      const lands = cloneLands(s.lands);
      const t = lands.find((l) => l.dahan.length >= 2 && l.explorers.length + l.towns.length + l.cities.length > 0);
      if (t) {
        t.strife += 1;
        return { nextState: { ...s, lands }, summary: `${t.id}번 구역 침략자에게 투쟁 +1.` };
      }
      return { nextState: s, summary: '다한 인접 교전 지역이 없었습니다.' };
    },
  },
  {
    id: 'event_heavy_fog',
    image: './assets/cards/events/event_heavy_fog.webp',
    name: '짙은 안개가 섬을 감싸다',
    englishName: 'Heavy Fog',
    topDescription: '시야를 가리는 짙은 해무가 섬 전체를 뒤덮습니다.',
    choices: [
      {
        id: 'fog_defend',
        label: '에너지 1 지불 → 해안 구역 전체 방어 +2',
        costDescription: '에너지 -1',
        canAfford: (s) => getTeamEnergy(s) >= 1,
        apply: (s) => {
          const lands = cloneLands(s.lands);
          lands.forEach((l) => {
            if (l.isCoastal) l.defend += 2;
          });
          return {
            nextState: { ...spendTeamEnergy(s, 1), lands },
            summary: '안개 덕분에 모든 해안 구역이 방어 +2를 얻었습니다.',
          };
        },
      },
      {
        id: 'fog_free',
        label: '에너지 +1 획득 (내륙 1곳 탐험가 1명 방어)',
        costDescription: '무료',
        canAfford: () => true,
        apply: (s) => ({
          nextState: addTeamEnergy(s, 1),
          summary: '안개의 기운으로 에너지 +1.',
        }),
      },
    ],
    tokenEffectDescription: '덤불(Wilds) 토큰이 있는 구역에 탐험가가 있으면 1명 파괴.',
    applyTokenEffect: (s) => {
      const lands = cloneLands(s.lands);
      let cnt = 0;
      lands.forEach((l) => {
        if (l.wilds > 0 && l.explorers.length > 0) {
          l.explorers.pop();
          cnt += 1;
        }
      });
      return { nextState: { ...s, lands }, summary: `안개 낀 덤불에서 탐험가 ${cnt}명이 실종되었습니다.` };
    },
    dahanEffectDescription: '모든 다한 구역에서 피해 없는 평온 유지.',
    applyDahanEffect: (s) => ({ nextState: s, summary: '다한들이 안전하게 안개 속을 이동했습니다.' }),
  },
  {
    id: 'event_foreign_dignitaries',
    image: './assets/cards/events/event_foreign_dignitaries.webp',
    name: '이방인 고위 사절단 방문',
    englishName: 'Foreign Dignitaries',
    topDescription: '본국에서 파견된 사절단이 섬의 개척 현황을 시찰합니다.',
    choices: [
      {
        id: 'impress_with_fear',
        label: '투쟁 1개를 가장 큰 도시 구역에 추가 (에너지 -1)',
        costDescription: '에너지 -1',
        canAfford: (s) => getTeamEnergy(s) >= 1,
        apply: (s) => {
          const lands = cloneLands(s.lands);
          const t = lands.find((l) => l.cities.length > 0) ?? lands[0];
          t.strife += 1;
          return {
            nextState: { ...spendTeamEnergy(s, 1), lands },
            summary: `${t.shortLabel || t.id} 구역에 투쟁 1개를 추가했습니다.`,
          };
        },
      },
      {
        id: 'build_pressure',
        label: '사절단 방치 (공포 +1, 가장 큰 침략자 거점에 탐험가 +1)',
        costDescription: '무료',
        canAfford: () => true,
        apply: (s) => {
          const lands = cloneLands(s.lands);
          const t = lands.find((l) => l.cities.length > 0 || l.towns.length > 0) ?? lands[0];
          t.explorers.push({ id: nextPieceId('exp'), type: 'explorer', damage: 0 });
          return {
            nextState: { ...s, lands, fearPool: s.fearPool + 1 },
            summary: `공포 +1, ${t.id}번 구역에 탐험가 1명이 합류했습니다.`,
          };
        },
      },
    ],
    tokenEffectDescription: '질병 토큰이 있는 구역마다 공포 +1.',
    applyTokenEffect: (s) => {
      const cnt = s.lands.filter((l) => l.disease > 0).length;
      return { nextState: { ...s, fearPool: s.fearPool + cnt }, summary: `사절단이 질병을 목격해 공포 +${cnt}.` };
    },
    dahanEffectDescription: '성지가 있는 구역의 다한 1명당(최대 2) 방어 +1.',
    applyDahanEffect: (s) => {
      const lands = cloneLands(s.lands);
      lands.forEach((l) => {
        if (l.presence >= 2 && l.dahan.length > 0) l.defend += Math.min(2, l.dahan.length);
      });
      return { nextState: { ...s, lands }, summary: '성지를 지키는 다한들이 방어 태세를 갖췄습니다.' };
    },
  },
  {
    id: 'event_sacred_sites_flourish',
    image: './assets/cards/events/event_sacred_sites_flourish.webp',
    name: '성지의 영적 개화',
    englishName: 'Sacred Sites Under Threat',
    topDescription: '정령의 힘이 모인 성지 주변으로 마력이 공명합니다.',
    choices: [
      {
        id: 'channel_energy',
        label: '성지에서 에너지 +2 끌어모으기',
        costDescription: '무료 (성지 보유 시)',
        canAfford: (s) => s.lands.some((l) => hasAnySacredSite(l, s.spirits ?? s.spirit.id)),
        apply: (s) => ({
          nextState: addTeamEnergy(s, 2),
          summary: '성지로부터 에너지 +2를 얻었습니다.',
        }),
      },
      {
        id: 'heal_blight',
        label: '에너지 2 지불 → 황폐 1개 제거',
        costDescription: '에너지 -2',
        canAfford: (s) => getTeamEnergy(s) >= 2 && s.lands.some((l) => l.blight > 0),
        getPendingTarget: (s) => {
          const validLandIds = s.lands.filter((l) => l.blight > 0).map((l) => l.id);
          return validLandIds.length > 1
            ? { mode: 'land', validLandIds, prompt: '황폐 토큰 1개를 정화할 구역을 선택하세요.' }
            : null;
        },
        applyWithTarget: (s, targetId) => {
          const lands = cloneLands(s.lands);
          const b = lands.find((l) => l.id === Number(targetId) && l.blight > 0);
          let pool = s.blightPool;
          if (b) {
            b.blight -= 1;
            pool += 1;
          }
          return {
            nextState: { ...spendTeamEnergy(s, 2), lands, blightPool: pool },
            summary: b ? `${formatLandRef(b)} 구역의 황폐 1개를 정화했습니다.` : '제거할 황폐가 없습니다.',
          };
        },
        apply: (s) => {
          const lands = cloneLands(s.lands);
          const b = lands.find((l) => l.blight > 0);
          let pool = s.blightPool;
          if (b) {
            b.blight -= 1;
            pool += 1;
          }
          return {
            nextState: { ...spendTeamEnergy(s, 2), lands, blightPool: pool },
            summary: b ? `${formatLandRef(b)} 구역의 황폐 1개를 정화했습니다.` : '제거할 황폐가 없습니다.',
          };
        },
      },
    ],
    tokenEffectDescription: '야수가 있는 구역 1곳에서 방어 +2.',
    applyTokenEffect: (s) => {
      const lands = cloneLands(s.lands);
      const b = lands.find((l) => l.beasts > 0);
      if (b) b.defend += 2;
      return { nextState: { ...s, lands }, summary: b ? `${b.id}번 야수 구역 방어 +2.` : '야수 구역이 없었습니다.' };
    },
    dahanEffectDescription: '황폐가 없는 구역의 다한들은 이번 턴 방어 +1.',
    applyDahanEffect: (s) => {
      const lands = cloneLands(s.lands);
      let cnt = 0;
      lands.forEach((l) => {
        if (l.blight === 0 && l.dahan.length > 0) {
          l.defend += 1;
          cnt += 1;
        }
      });
      return { nextState: { ...s, lands }, summary: `청정한 ${cnt}개 구역 다한 방어 +1.` };
    },
  },
  {
    id: 'event_temporary_truce',
    image: './assets/cards/events/event_temporary_truce.webp',
    name: '일시적 휴전과 배신',
    englishName: 'Temporary Truce',
    topDescription: '침략자들 사이에 불신과 균열이 싹틉니다.',
    choices: [
      {
        id: 'pay_for_wilds',
        label: '에너지 1 지불 → 아무 구역(탐험가 있는 곳)에 덤불 1개 추가',
        costDescription: '에너지 -1',
        canAfford: (s) => getTeamEnergy(s) >= 1,
        apply: (s) => {
          const lands = cloneLands(s.lands);
          const t = lands.find((l) => l.explorers.length > 0) ?? lands[0];
          t.wilds += 1;
          return {
            nextState: { ...spendTeamEnergy(s, 1), lands },
            summary: `${t.shortLabel || t.id} 구역에 덤불 1개를 배치했습니다.`,
          };
        },
      },
      {
        id: 'fear_boost',
        label: '분열 조장 (공포 +1, 가장 침략자가 많은 곳에 투쟁 +1)',
        costDescription: '무료',
        canAfford: () => true,
        apply: (s) => {
          const lands = cloneLands(s.lands);
          const t = [...lands].sort((a, b) => b.cities.length * 3 + b.towns.length * 2 - (a.cities.length * 3 + a.towns.length * 2))[0];
          if (t) t.strife += 1;
          return {
            nextState: { ...s, lands, fearPool: s.fearPool + 1 },
            summary: `공포 +1, ${t?.id ?? ''}번 구역에 투쟁 1개를 추가했습니다.`,
          };
        },
      },
    ],
    tokenEffectDescription: '야수 또는 덤불이 2개 이상 모인 구역에서 공포 +1.',
    applyTokenEffect: (s) => {
      const cnt = s.lands.filter((l) => l.beasts + l.wilds >= 2).length;
      return { nextState: { ...s, fearPool: s.fearPool + cnt }, summary: cnt > 0 ? `야생의 위세로 공포 +${cnt}.` : '해당 구역이 없었습니다.' };
    },
    dahanEffectDescription: '현신과 함께 있는 다한이 방어 +1을 얻습니다.',
    applyDahanEffect: (s) => {
      const lands = cloneLands(s.lands);
      lands.forEach((l) => {
        if (l.presence > 0 && l.dahan.length > 0) l.defend += 1;
      });
      return { nextState: { ...s, lands }, summary: '정령과 함께하는 다한 구역에 방어 +1.' };
    },
  },
];

// 역병 카드 풀 (건강한 섬 -> 황폐한 섬 전환 시 효과 · 플레이어 직접 선택 지원)
export const BLIGHT_CARDS: BlightCard[] = [
  {
    id: 'blight_back_against_wall',
    image: './assets/cards/blights/blight_back_against_wall.webp',
    name: '벼랑 끝의 저항',
    englishName: 'Back Against the Wall',
    blightPerPlayerOnFlip: 5,
    blightedEffectDescription:
      '황폐한 섬 상태: 매 턴 침략자 단계 시작 시 에너지 1 또는 현신 1개를 잃습니다.',
    onTurnBlightedEffect: (s) => {
      const canEnergy = getTeamEnergy(s) >= 1;
      const presenceLands = s.lands.filter((l) => getSpiritPresence(l, s.spirit.id) > 0 || l.presence > 0);
      if (canEnergy && presenceLands.length > 0) {
        return {
          nextState: {
            ...s,
            pendingInteraction: {
              type: 'select_blight_effect_choice',
              blightCardName: '벼랑 끝의 저항',
              prompt: '황폐한 섬 효과: 에너지 1을 잃거나 보드 위 현신 1개를 파괴해야 합니다.',
              options: [
                { id: 'lose_energy_1', label: '⚡ 에너지 1 지불하기' },
                { id: 'destroy_presence_1', label: '✨ 현신 1개 파괴하기' },
              ],
            },
          },
          summary: '황폐한 섬 효과(벼랑 끝의 저항) 선택을 기다립니다.',
        };
      }
      if (canEnergy) {
        return {
          nextState: spendTeamEnergy(s, 1),
          summary: '황폐한 섬 효과(벼랑 끝의 저항): 에너지 1을 잃었습니다.',
        };
      }
      const lands = cloneLands(s.lands);
      const p = lands.find((l) => l.presence > 0);
      if (p) destroyPresenceOnLand(p);
      return {
        nextState: { ...s, lands },
        summary: p
          ? `황폐한 섬 효과: 에너지가 부족해 ${formatLandRef(p)} 구역 현신 1개가 파괴되었습니다.`
          : '황폐한 섬 효과: 잃을 에너지와 현신이 없습니다.',
      };
    },
  },
  {
    id: 'blight_downward_spiral',
    image: './assets/cards/blights/blight_downward_spiral.webp',
    name: '하강 나선',
    englishName: 'Downward Spiral',
    blightPerPlayerOnFlip: 5,
    blightedEffectDescription:
      '황폐한 섬 상태: 매 턴 침략자 단계 시작 시 보드 위 당신의 현신 1개를 파괴합니다.',
    onTurnBlightedEffect: (s) => {
      const spId = s.spirit.id;
      const validIds = s.lands.filter((l) => getSpiritPresence(l, spId) > 0).map((l) => l.id);
      if (validIds.length > 1) {
        return {
          nextState: {
            ...s,
            pendingInteraction: {
              type: 'select_presence_destroy',
              spiritIndex: s.activeSpiritIndex,
              validLandIds: validIds,
              remainingCount: 1,
              reason: '황폐한 섬 효과(하강 나선): 파괴할 현신 구역을 선택하세요.',
            },
          },
          summary: '황폐한 섬 효과(하강 나선): 파괴할 현신 구역을 선택하세요.',
        };
      }
      const lands = cloneLands(s.lands);
      const p = lands.find((l) => getSpiritPresence(l, spId) > 0) ?? lands.find((l) => l.presence > 0);
      if (p) destroyPresenceOnLand(p);
      return {
        nextState: { ...s, lands },
        summary: p
          ? `황폐한 섬 효과(하강 나선): ${formatLandRef(p)} 구역의 현신 1개가 파괴되었습니다.`
          : '황폐한 섬 효과: 파괴할 현신이 없습니다.',
      };
    },
  },
  {
    id: 'blight_memory_fades',
    image: './assets/cards/blights/blight_memory_fades.webp',
    name: '희미해지는 기억',
    englishName: 'Memory Fades to Dust',
    blightPerPlayerOnFlip: 4,
    blightedEffectDescription:
      '황폐한 섬 상태: 매 턴 침략자 단계 시작 시 버린 카드 1장을 영구 제거(잊기)하거나 에너지 2를 잃습니다.',
    onTurnBlightedEffect: (s) => {
      const canEnergy = getTeamEnergy(s) >= 2;
      const hasDiscard = (s.spirits ?? [s.spirit]).some((sp) => sp.discardCardIds.length > 0);
      if (canEnergy && hasDiscard) {
        return {
          nextState: {
            ...s,
            pendingInteraction: {
              type: 'select_blight_effect_choice',
              blightCardName: '희미해지는 기억',
              prompt: '황폐한 섬 효과: 에너지 2를 잃거나 버린 카드 1장을 영구히 잊어야 합니다.',
              options: [
                { id: 'lose_energy_2', label: '⚡ 에너지 2 지불하기' },
                { id: 'forget_discard_1', label: '🔥 버린 카드 1장 잊기' },
              ],
            },
          },
          summary: '황폐한 섬 효과(희미해지는 기억) 선택을 기다립니다.',
        };
      }
      if (canEnergy) {
        return {
          nextState: spendTeamEnergy(s, 2),
          summary: '황폐한 섬 효과(희미해지는 기억): 에너지 2를 잃었습니다.',
        };
      }
      const spirits = (s.spirits ?? [s.spirit]).map((sp) => ({ ...sp }));
      const idx = spirits.findIndex((sp) => sp.discardCardIds.length > 0);
      if (idx >= 0) {
        const [, ...rest] = spirits[idx].discardCardIds;
        spirits[idx].discardCardIds = rest;
        const active = spirits[s.activeSpiritIndex] ?? spirits[0];
        return {
          nextState: { ...s, spirits, spirit: active },
          summary: '황폐한 섬 효과(희미해지는 기억): 버린 카드 1장을 영구히 잊었습니다.',
        };
      }
      return { nextState: s, summary: '황폐한 섬 효과(희미해지는 기억): 잃을 에너지/버린 카드가 없습니다.' };
    },
  },
];
