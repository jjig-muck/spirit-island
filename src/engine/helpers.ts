import { POWER_CARDS } from '../data/cards';
import { SPIRITS } from '../data/spirits';
import type {
  CardTargetCondition,
  ElementType,
  GameState,
  InnatePower,
  InnateThreshold,
  LandState,
  PowerCard,
  SpiritId,
  SpiritRuntimeState,
} from '../types/game';

export function cloneLands(lands: LandState[]): LandState[] {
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

// 특정 정령이 구역에 보유한 현신 개수 조회
export function getSpiritPresence(land: LandState, spiritId: SpiritId): number {
  if (land.presenceBySpirit) {
    return land.presenceBySpirit[spiritId] ?? 0;
  }
  return land.presence;
}

// 특정 정령이 보드 전체(육지 + 바다 공간)에 보유한 총 현신 개수
export function getSpiritTotalBoardPresence(
  lands: LandState[],
  spirit: SpiritRuntimeState
): number {
  const landSum = lands.reduce((acc, l) => acc + getSpiritPresence(l, spirit.id), 0);
  const oceanSum = Object.values(spirit.oceanPresenceByBoard ?? {}).reduce(
    (acc, v) => acc + (v ?? 0),
    0
  );
  return landSum + oceanSum;
}

// 구역 내 전체 현신 합계(presence)를 presenceBySpirit와 동기화
export function syncLandTotalPresence(land: LandState): void {
  land.presence = Object.values(land.presenceBySpirit).reduce(
    (acc, v) => acc + (v ?? 0),
    0
  );
}

// 구역 내 투쟁 토큰 합계를 개별 침략자 말(strife)과 동기화
export function syncLandStrifeCount(land: LandState): void {
  land.strife =
    land.explorers.reduce((a, p) => a + (p.strife ?? 0), 0) +
    land.towns.reduce((a, p) => a + (p.strife ?? 0), 0) +
    land.cities.reduce((a, p) => a + (p.strife ?? 0), 0);
}

// 구역 표기 포맷 (1보드: '6번', 2보드: 'A6' 또는 'B2')
export function formatLandRef(land: Pick<LandState, 'id' | 'shortLabel'>): string {
  const label = land.shortLabel || String(land.id);
  return /^\d+$/.test(label) ? `${label}번` : label;
}

// 구역이 특정 정령의 성지(Sacred Site)인지 판정 (강물의 쇄도는 습지의 현신 1개도 성지 취급)
export function isSacredSite(land: LandState, spiritId: SpiritId): boolean {
  const count = getSpiritPresence(land, spiritId);
  if (spiritId === 'river' && land.terrain === 'wetland' && count >= 1) {
    return true;
  }
  return count >= 2;
}

// 참여 중인 정령 중 어느 정령이라도 해당 구역에 성지를 갖고 있는지 확인
export function hasAnySacredSite(
  land: LandState,
  spiritsOrId: SpiritId | SpiritRuntimeState[]
): boolean {
  if (typeof spiritsOrId === 'string') {
    return isSacredSite(land, spiritsOrId);
  }
  return spiritsOrId.some((sp) => isSacredSite(land, sp.id));
}

// 현재 턴 활성 원소 계산 (사용한 카드 + 트랙에서 해금된 원소 + 보너스 원소)
export function getActiveElements(
  state: GameState,
  spiritIndex = state.activeSpiritIndex
): Record<ElementType, number> {
  const targetSpirit = state.spirits?.[spiritIndex] ?? state.spirit;
  const counts: Record<ElementType, number> = {
    sun: 0,
    moon: 0,
    fire: 0,
    air: 0,
    water: 0,
    earth: 0,
    plant: 0,
    animal: 0,
  };

  // 사용한 카드의 원소
  for (const cardId of targetSpirit.playedCardIds) {
    const card = POWER_CARDS[cardId];
    if (!card) continue;
    for (const el of card.elements) {
      counts[el] += 1;
    }
  }

  // 트랙 해금 원소
  const spiritDef = SPIRITS[targetSpirit.id];
  for (
    let i = 0;
    i <= targetSpirit.energyPresenceRemoved && i < spiritDef.energyTrack.length;
    i++
  ) {
    const el = spiritDef.energyTrack[i].element;
    if (el) counts[el] += 1;
  }
  for (
    let i = 0;
    i <= targetSpirit.playsPresenceRemoved && i < spiritDef.cardPlaysTrack.length;
    i++
  ) {
    const el = spiritDef.cardPlaysTrack[i].element;
    if (el) counts[el] += 1;
  }

  // 임시 보너스 원소
  for (const [k, v] of Object.entries(targetSpirit.bonusElements)) {
    if (v) counts[k as ElementType] += v;
  }

  return counts;
}

export function meetsElementThreshold(
  active: Record<ElementType, number>,
  req: Partial<Record<ElementType, number>>
): boolean {
  return (Object.entries(req) as [ElementType, number][]).every(
    ([el, need]) => (active[el] ?? 0) >= need
  );
}

// 타고난 능력의 달성된 임계치 목록 반환
export function getUnlockedInnateThresholds(
  innate: InnatePower,
  active: Record<ElementType, number>
): InnateThreshold[] {
  const met = innate.thresholds.filter((t) => meetsElementThreshold(active, t.elements));
  if (met.length === 0) return [];
  const hasReplace = met.some((t) => t.replacePrevious);
  if (hasReplace) {
    const lastReplaceIdx = met.map((t) => !!t.replacePrevious).lastIndexOf(true);
    return met.slice(lastReplaceIdx);
  }
  return met;
}

// 현재 턴 번개의 신속함 등으로 인해 빠르게 쓸 수 있는 느린 카드 슬롯 여유 계산
export function getTotalFastConversionAllowance(
  state: GameState,
  spiritIndex = state.activeSpiritIndex
): number {
  const targetSpirit = state.spirits?.[spiritIndex] ?? state.spirit;
  let allowance = targetSpirit.extraFastAllowance;
  if (targetSpirit.id === 'lightning') {
    const els = getActiveElements(state, spiritIndex);
    allowance += els.air;
  }
  return allowance;
}

// 카드의 실제 속도(빠름/느림) 판정
export function getEffectiveCardSpeed(
  state: GameState,
  card: PowerCard,
  spiritIndex = state.activeSpiritIndex
): 'fast' | 'slow' {
  if (card.speed === 'fast') return 'fast';
  const targetSpirit = state.spirits?.[spiritIndex] ?? state.spirit;
  if (targetSpirit.madeFastCardIds.includes(card.id)) return 'fast';
  return 'slow';
}

// 사거리 내 구역 탐색 (BFS)
export function getLandsWithinRange(
  lands: LandState[],
  originLandIds: number[],
  range: number
): Set<number> {
  if (range < 0) {
    return new Set(lands.map((l) => l.id));
  }
  const visited = new Set<number>(originLandIds);
  let frontier = [...originLandIds];
  for (let step = 0; step < range; step++) {
    const nextFrontier: number[] = [];
    for (const id of frontier) {
      const land = lands.find((l) => l.id === id);
      if (!land) continue;
      for (const adj of land.adjacentIds) {
        if (!visited.has(adj)) {
          visited.add(adj);
          nextFrontier.push(adj);
        }
      }
    }
    frontier = nextFrontier;
  }
  return visited;
}

function matchesLandTargetFilters(
  l: LandState,
  cond: CardTargetCondition
): boolean {
  if (cond.requiredTargetTerrain && !cond.requiredTargetTerrain.includes(l.terrain)) {
    return false;
  }
  if (cond.requiredTargetHas) {
    for (const req of cond.requiredTargetHas) {
      if (req === 'blight' && l.blight === 0) return false;
      if (req === 'noBlight' && l.blight > 0) return false;
      if (req === 'dahan' && l.dahan.length === 0) return false;
      if (
        req === 'invader' &&
        l.explorers.length + l.towns.length + l.cities.length === 0
      ) {
        return false;
      }
      if (req === 'beasts' && l.beasts === 0) return false;
      if (req === 'wilds' && l.wilds === 0) return false;
      if (req === 'coastal' && !l.isCoastal) return false;
      if (req === 'inland' && l.isCoastal) return false;
    }
  }
  return true;
}

// 능력 카드 / 타고난 능력의 기본 사거리 내 유효 목표 구역 계산 (정령별 자신의 현신 기준)
export function getNormalValidTargetLandIds(
  state: GameState,
  cond: CardTargetCondition,
  spiritIndex = state.activeSpiritIndex
): number[] {
  if (cond.targetSelf || cond.range < 0) {
    return state.lands.map((l) => l.id);
  }

  const targetSpirit = state.spirits?.[spiritIndex] ?? state.spirit;

  const originLands = state.lands.filter((l) => {
    if (cond.requiresSacredSiteOrigin) {
      if (!isSacredSite(l, targetSpirit.id)) return false;
    } else {
      if (getSpiritPresence(l, targetSpirit.id) < 1) return false;
    }
    if (cond.originTerrain && l.terrain !== cond.originTerrain) return false;
    return true;
  });

  // 바다 정령(Ocean): 바다 구역의 현신은 해당 보드의 모든 해안 구역과 인접(사거리 1)
  const inRange = getLandsWithinRange(
    state.lands,
    originLands.map((l) => l.id),
    cond.range
  );

  if (targetSpirit.id === 'ocean' && cond.range >= 1 && !cond.originTerrain) {
    const oceanCoastalOrigins: number[] = [];
    for (const [bid, cnt] of Object.entries(targetSpirit.oceanPresenceByBoard ?? {})) {
      const presCnt = cnt ?? 0;
      const qualifies = cond.requiresSacredSiteOrigin ? presCnt >= 2 : presCnt >= 1;
      if (!qualifies) continue;
      for (const l of state.lands) {
        if (l.boardId === bid && l.isCoastal) {
          oceanCoastalOrigins.push(l.id);
        }
      }
    }
    if (oceanCoastalOrigins.length > 0) {
      const fromOcean = getLandsWithinRange(state.lands, oceanCoastalOrigins, cond.range - 1);
      for (const id of fromOcean) inRange.add(id);
    }
  }

  if (inRange.size === 0) return [];

  return state.lands
    .filter((l) => inRange.has(l.id) && matchesLandTargetFilters(l, cond))
    .map((l) => l.id);
}

// 능력 카드 / 타고난 능력의 유효 목표 구역 계산 (그림자의 다한 사거리 확장 특수 규칙 포함)
export function getValidTargetLandIds(
  state: GameState,
  cond: CardTargetCondition,
  spiritIndex = state.activeSpiritIndex
): number[] {
  const normalIds = getNormalValidTargetLandIds(state, cond, spiritIndex);
  if (cond.targetSelf || cond.range < 0) return normalIds;

  const targetSpirit = state.spirits?.[spiritIndex] ?? state.spirit;
  if (targetSpirit.id === 'shadows' && targetSpirit.energy >= 1) {
    const idSet = new Set(normalIds);
    for (const l of state.lands) {
      if (l.dahan.length > 0 && matchesLandTargetFilters(l, cond)) {
        idSet.add(l.id);
      }
    }
    return Array.from(idSet);
  }

  return normalIds;
}

// 현재 드러난 에너지 수입 / 카드 사용 수 계산
export function getCurrentEnergyIncome(
  state: GameState,
  spiritIndex = state.activeSpiritIndex
): number {
  const targetSpirit = state.spirits?.[spiritIndex] ?? state.spirit;
  const track = SPIRITS[targetSpirit.id].energyTrack;
  const idx = Math.min(targetSpirit.energyPresenceRemoved, track.length - 1);
  return track[idx].value;
}

export function getCurrentCardPlaysLimit(
  state: GameState,
  spiritIndex = state.activeSpiritIndex
): number {
  const targetSpirit = state.spirits?.[spiritIndex] ?? state.spirit;
  const track = SPIRITS[targetSpirit.id].cardPlaysTrack;
  const idx = Math.min(targetSpirit.playsPresenceRemoved, track.length - 1);
  return track[idx].value + (targetSpirit.extraCardPlayBonus ?? 0);
}

// 바위의 생명력 등 자동 방어 포함 실효 방어력 계산
export function getEffectiveDefend(
  land: LandState,
  spiritsOrId: SpiritId | SpiritRuntimeState[]
): number {
  let defend = land.defend;
  const hasEarth =
    typeof spiritsOrId === 'string'
      ? spiritsOrId === 'earth'
      : spiritsOrId.some((sp) => sp.id === 'earth');

  if (hasEarth && isSacredSite(land, 'earth')) {
    defend += 3;
  }
  return defend;
}

// 침략자 카드와 구역이 일치하는지 확인
export function matchesInvaderCard(
  land: LandState,
  card: { terrains: string[]; isCoastal?: boolean }
): boolean {
  if (card.isCoastal) return land.isCoastal;
  return card.terrains.includes(land.terrain);
}

// 지도 터치가 필요한 인터랙션인지 판별 (지도 인터랙션은 시트가 가리지 않도록 하단 프롬프트로 처리)
export function isMapTargetingInteraction(interaction: GameState['pendingInteraction']): boolean {
  if (!interaction) return false;
  switch (interaction.type) {
    case 'select_power_target':
    case 'select_presence_land':
    case 'select_blight_cascade':
    case 'select_presence_destroy':
    case 'select_nightmare_push':
    case 'select_keeper_push':
    case 'select_ocean_tide':
    case 'select_fear_land':
      return true;
    case 'select_event_target':
      return interaction.mode === 'land';
    default:
      return false;
  }
}
