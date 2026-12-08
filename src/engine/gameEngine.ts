import { BOARDS, TERRAIN_META, buildIslandLands } from '../data/boards';
import { MAJOR_CARD_IDS, MINOR_CARD_IDS, POWER_CARDS } from '../data/cards';
import {
  BLIGHT_CARDS,
  EVENT_CARDS,
  FEAR_CARDS,
  createInvaderDeck,
  nextPieceId,
  shuffle,
} from '../data/decks';
import { SPIRITS } from '../data/spirits';
import type {
  BoardId,
  EffectStep,
  GameLogEntry,
  GamePhase,
  GameState,
  LandState,
  PieceGroupType,
  SpiritId,
  SpiritRuntimeState,
} from '../types/game';
import {
  cloneLands,
  formatLandRef,
  getActiveElements,
  getCurrentCardPlaysLimit,
  getCurrentEnergyIncome,
  getEffectiveCardSpeed,
  getEffectiveDefend,
  getLandsWithinRange,
  getNormalValidTargetLandIds,
  getSpiritPresence,
  getTotalFastConversionAllowance,
  getUnlockedInnateThresholds,
  getValidTargetLandIds,
  isSacredSite,
  matchesInvaderCard,
  meetsElementThreshold,
  syncLandTotalPresence,
} from './helpers';

let logSeq = 1;
function addLog(
  state: GameState,
  message: string,
  tone: GameLogEntry['tone'] = 'info',
  detail?: string
): GameState {
  logSeq += 1;
  const entry: GameLogEntry = {
    id: `log_${logSeq}`,
    turn: state.turn,
    phase: state.phase,
    message,
    detail,
    tone,
  };
  return { ...state, logs: [entry, ...state.logs].slice(0, 120) };
}

// 현재 포커스된 정령을 state.spirit과 selectedGrowthId에 동기화
export function syncActiveSpirit(state: GameState): GameState {
  const safeIdx = Math.min(Math.max(0, state.activeSpiritIndex), state.spirits.length - 1);
  const active = state.spirits[safeIdx];
  return {
    ...state,
    activeSpiritIndex: safeIdx,
    spirit: active,
    selectedGrowthId: active.selectedGrowthId,
  };
}

// 특정 인덱스의 정령 상태를 불변 업데이트하고 state.spirit과 동기화
function updateSpiritAt(
  state: GameState,
  spiritIndex: number,
  updater: (sp: SpiritRuntimeState) => SpiritRuntimeState
): GameState {
  const spirits = state.spirits.map((sp, idx) =>
    idx === spiritIndex ? updater(sp) : sp
  );
  return syncActiveSpirit({ ...state, spirits });
}

// UI에서 현재 조작 중인 정령 전환
export function setActiveSpirit(state: GameState, index: number): GameState {
  if (state.pendingInteraction) return state;
  if (index < 0 || index >= state.spirits.length) return state;
  return syncActiveSpirit({ ...state, activeSpiritIndex: index });
}

// 정령 초기 런타임 상태 생성
function createSpiritRuntime(spiritId: SpiritId): SpiritRuntimeState {
  const spiritDef = SPIRITS[spiritId];
  return {
    id: spiritId,
    energy: 0,
    energyPresenceRemoved: 0,
    playsPresenceRemoved: 0,
    handCardIds: [...spiritDef.uniqueCardIds],
    playedCardIds: [],
    discardCardIds: [],
    pendingFastCardIds: [],
    pendingSlowCardIds: [],
    usedInnateIds: [],
    extraFastAllowance: 0,
    extraCardPlayBonus: 0,
    madeFastCardIds: [],
    bonusElements: {},
    convertedPresenceToBeastThisTurn: false,
    preventRavageBuildWithGreenSacrifice: spiritId === 'green',
    growthCompleted: false,
    selectedGrowthId: null,
  };
}

// 지정 보드에 정령별 초기 현신 배치
function placeInitialPresenceForSpirit(
  lands: LandState[],
  targetBoardId: BoardId,
  spiritId: SpiritId,
  useBranchAndClaw: boolean
): void {
  const boardLands = lands.filter((l) => l.boardId === targetBoardId);

  const addPres = (land: LandState | undefined, count: number) => {
    if (!land) return;
    land.presenceBySpirit[spiritId] = (land.presenceBySpirit[spiritId] ?? 0) + count;
    syncLandTotalPresence(land);
  };

  if (spiritId === 'earth') {
    const highestMountain = [...boardLands].reverse().find((l) => l.terrain === 'mountain');
    addPres(highestMountain, 2);
    const land5 = boardLands.find((l) => l.localNumber === 5);
    addPres(land5, 1);
  } else if (spiritId === 'lightning') {
    const highestSands = [...boardLands].reverse().find((l) => l.terrain === 'sands');
    addPres(highestSands, 2);
  } else if (spiritId === 'river') {
    const highestWetland = [...boardLands].reverse().find((l) => l.terrain === 'wetland');
    addPres(highestWetland, 1);
  } else if (spiritId === 'fangs') {
    const jungles = boardLands.filter((l) => l.terrain === 'jungle');
    const highestJungle = jungles[jungles.length - 1];
    const lowestJungle = jungles[0];
    if (highestJungle) {
      addPres(highestJungle, 1);
      if (useBranchAndClaw) highestJungle.beasts += 1;
    }
    if (lowestJungle && lowestJungle.id !== highestJungle?.id) {
      addPres(lowestJungle, 1);
    }
  } else if (spiritId === 'shadows') {
    const highestJungle = [...boardLands].reverse().find((l) => l.terrain === 'jungle');
    addPres(highestJungle, 2);
    const land5 = boardLands.find((l) => l.localNumber === 5);
    addPres(land5, 1);
  } else if (spiritId === 'green') {
    const highestWetland = [...boardLands].reverse().find((l) => l.terrain === 'wetland');
    const lowestJungle = boardLands.find((l) => l.terrain === 'jungle');
    addPres(highestWetland, 1);
    addPres(lowestJungle, 1);
  } else if (spiritId === 'thunderspeaker') {
    const dahanLands = boardLands.filter((l) => l.dahan.length > 0);
    const firstDahan = dahanLands[0] ?? boardLands[0];
    const lastDahan = dahanLands[dahanLands.length - 1] ?? boardLands[boardLands.length - 1];
    addPres(lastDahan, 1);
    addPres(firstDahan, 1);
  } else if (spiritId === 'bringer') {
    const highestSands = [...boardLands].reverse().find((l) => l.terrain === 'sands');
    addPres(highestSands, 2);
  } else if (spiritId === 'ocean') {
    const coastalLands = boardLands.filter((l) => l.isCoastal);
    addPres(coastalLands[0] ?? boardLands[0], 1);
    addPres(coastalLands[coastalLands.length - 1] ?? boardLands[1], 1);
  } else if (spiritId === 'keeper') {
    const highestJungle = [...boardLands].reverse().find((l) => l.terrain === 'jungle');
    if (highestJungle) {
      addPres(highestJungle, 1);
      highestJungle.wilds += 1;
    }
  }
}

// 공포 추가 및 공포 카드 획득, 공포 레벨 갱신
export function addFear(state: GameState, amount: number): GameState {
  if (amount <= 0) return state;
  let fearPool = state.fearPool + amount;
  const fearDeck = [...state.fearDeck];
  const earnedFearCards = [...state.earnedFearCards];
  let fearCardsDrawnCount = state.fearCardsDrawnCount;
  let nextState = { ...state };

  while (fearPool >= state.fearPoolMax) {
    fearPool -= state.fearPoolMax;
    const card = fearDeck.shift();
    if (!card) {
      return {
        ...nextState,
        fearPool,
        fearDeck,
        earnedFearCards,
        fearCardsDrawnCount,
        terrorLevel: 3,
        phase: 'game_over',
        gameResult: {
          status: 'victory',
          reason: '공포 덱의 모든 카드를 소진하여 공포 승리를 달성했습니다!',
        },
      };
    }
    earnedFearCards.push(card);
    fearCardsDrawnCount += 1;
    nextState = addLog(
      nextState,
      `공포 카드 획득! [${card.name}] (침략자 단계에 해결)`,
      'good'
    );
  }

  let terrorLevel: 1 | 2 | 3 = 1;
  if (fearCardsDrawnCount >= 6) terrorLevel = 3;
  else if (fearCardsDrawnCount >= 3) terrorLevel = 2;

  if (terrorLevel > state.terrorLevel) {
    const condText =
      terrorLevel === 2
        ? '이제 섬의 모든 마을과 도시를 없애면 즉시 승리합니다!'
        : '이제 섬의 모든 도시만 없애면 즉시 승리합니다!';
    nextState = addLog(nextState, `공포 레벨 ${terrorLevel} 달성!`, 'good', condText);
  }

  return {
    ...nextState,
    fearPool,
    fearDeck,
    earnedFearCards,
    fearCardsDrawnCount,
    terrorLevel,
  };
}

// 황폐 추가 (현신 파괴 + 연쇄 포함, 투핸드 시 각 정령 현신 1개씩 파괴)
export function applyBlightToLand(
  state: GameState,
  landId: number,
  depth = 0
): GameState {
  const lands = cloneLands(state.lands);
  const land = lands.find((l) => l.id === landId);
  if (!land) return state;

  const hadBlightBefore = land.blight > 0;
  land.blight += 1;
  const blightPool = state.blightPool - 1;

  // 해당 구역에 현신을 가진 모든 정령마다 각자 현신 1개씩 파괴
  const destroyedSpiritNames: string[] = [];
  for (const sp of state.spirits) {
    const cnt = getSpiritPresence(land, sp.id);
    if (cnt > 0) {
      land.presenceBySpirit[sp.id] = cnt - 1;
      destroyedSpiritNames.push(SPIRITS[sp.id].name);
    }
  }
  syncLandTotalPresence(land);

  const presenceDestroyedMsg =
    destroyedSpiritNames.length > 0
      ? ` (현신 파괴: ${destroyedSpiritNames.join(', ')})`
      : '';

  let nextState: GameState = { ...state, lands, blightPool };
  nextState = addLog(
    nextState,
    `${formatLandRef(land)} ${TERRAIN_META[land.terrain].label}에 황폐 토큰 추가${presenceDestroyedMsg}`,
    'danger'
  );

  // 역병 카드 뒤집기 또는 패배 체크
  if (nextState.blightPool <= 0) {
    if (!nextState.isBlightedIsland) {
      const addedPool =
        nextState.blightCard.blightPerPlayerOnFlip * nextState.spirits.length;
      nextState = {
        ...nextState,
        isBlightedIsland: true,
        blightPool: addedPool,
      };
      nextState = addLog(
        nextState,
        `건강한 섬의 황폐가 바닥나 역병 카드 [${nextState.blightCard.name}]가 뒤집혔습니다!`,
        'danger',
        `새로운 황폐 토큰 ${addedPool}개가 공급되었으며, 매 턴 황폐한 섬 효과가 발동합니다.`
      );
    } else {
      return {
        ...nextState,
        phase: 'game_over',
        gameResult: {
          status: 'defeat',
          reason: '황폐한 섬의 황폐 토큰마저 모두 소진되어 섬이 완전히 파괴되었습니다.',
        },
      };
    }
  }

  // 이미 황폐가 있던 구역이면 연쇄(Cascade) 발생
  if (hadBlightBefore && depth < 4) {
    const adjTarget =
      lands.find((l) => land.adjacentIds.includes(l.id) && l.blight === 0) ??
      lands.find((l) => land.adjacentIds.includes(l.id));
    if (adjTarget) {
      nextState = addLog(
        nextState,
        `황폐 연쇄(Cascade)! ${formatLandRef(land)}의 황폐가 인접한 ${formatLandRef(adjTarget)} 구역으로 번집니다.`,
        'danger'
      );
      nextState = applyBlightToLand(nextState, adjTarget.id, depth + 1);
    }
  }

  return nextState;
}

// 승리 / 패배 조건 점검
export function checkVictoryOrDefeat(state: GameState): GameState {
  if (state.phase === 'game_over') return state;

  // 참여 중인 정령 중 어느 한 정령이라도 보드 위 현신이 0개가 되면 패배
  for (const sp of state.spirits) {
    const myPresence = state.lands.reduce(
      (acc, l) => acc + getSpiritPresence(l, sp.id),
      0
    );
    if (myPresence === 0) {
      return {
        ...state,
        phase: 'game_over',
        gameResult: {
          status: 'defeat',
          reason: `[${SPIRITS[sp.id].name}]의 모든 현신이 파괴되어 섬에서 사라졌습니다.`,
        },
      };
    }
  }

  const totalExplorers = state.lands.reduce((acc, l) => acc + l.explorers.length, 0);
  const totalTowns = state.lands.reduce((acc, l) => acc + l.towns.length, 0);
  const totalCities = state.lands.reduce((acc, l) => acc + l.cities.length, 0);

  if (state.terrorLevel === 1 && totalExplorers + totalTowns + totalCities === 0) {
    return {
      ...state,
      phase: 'game_over',
      gameResult: {
        status: 'victory',
        reason: '공포 레벨 1에서 섬의 모든 침략자(탐험가·마을·도시)를 몰아내어 승리했습니다!',
      },
    };
  }
  if (state.terrorLevel === 2 && totalTowns + totalCities === 0) {
    return {
      ...state,
      phase: 'game_over',
      gameResult: {
        status: 'victory',
        reason: '공포 레벨 2에서 섬의 모든 마을과 도시를 파괴하여 승리했습니다!',
      },
    };
  }
  if (state.terrorLevel === 3 && totalCities === 0) {
    return {
      ...state,
      phase: 'game_over',
      gameResult: {
        status: 'victory',
        reason: '공포 레벨 3에서 섬의 모든 도시를 파괴하여 승리했습니다!',
      },
    };
  }

  return state;
}

// 초기 게임 생성 (1정령 솔로 또는 2정령 투핸드 · 보드 A~D 자유 조합 지원)
export function createInitialGameState(
  spiritId: SpiritId,
  boardId: BoardId,
  useBranchAndClaw: boolean,
  secondSpiritId?: SpiritId,
  secondBoardId?: BoardId
): GameState {
  const isTwoHanded = Boolean(secondSpiritId && secondSpiritId !== spiritId);
  const resolvedSecondBoard: BoardId =
    secondBoardId && secondBoardId !== boardId
      ? secondBoardId
      : boardId === 'B'
        ? 'A'
        : 'B';
  const boardIds: BoardId[] = isTwoHanded ? [boardId, resolvedSecondBoard] : [boardId];
  const lands = buildIslandLands(boardIds, useBranchAndClaw);

  const spirits: SpiritRuntimeState[] = isTwoHanded
    ? [createSpiritRuntime(spiritId), createSpiritRuntime(secondSpiritId!)]
    : [createSpiritRuntime(spiritId)];

  // 정령별 초기 현신 배치
  if (isTwoHanded) {
    placeInitialPresenceForSpirit(lands, boardIds[0], spiritId, useBranchAndClaw);
    placeInitialPresenceForSpirit(lands, boardIds[1], secondSpiritId!, useBranchAndClaw);
  } else {
    placeInitialPresenceForSpirit(lands, boardId, spiritId, useBranchAndClaw);
  }

  const invaderDeck = createInvaderDeck();
  const fearDeck = shuffle(FEAR_CARDS).slice(0, 9);
  const blightCard = shuffle(BLIGHT_CARDS)[0];
  const eventDeck = useBranchAndClaw ? shuffle(EVENT_CARDS) : [];

  // 초기 탐험 카드 1장 뽑아서 실행하고 건설 칸에 배치
  const initialExploreCard = invaderDeck.shift() ?? null;
  const exploreLogs: string[] = [];
  if (initialExploreCard) {
    for (const land of lands) {
      if (!matchesInvaderCard(land, initialExploreCard)) continue;
      const hasSource =
        land.isCoastal ||
        land.towns.length > 0 ||
        land.cities.length > 0 ||
        land.adjacentIds.some((adjId) => {
          const adj = lands.find((x) => x.id === adjId);
          return adj && (adj.towns.length > 0 || adj.cities.length > 0);
        });
      if (hasSource) {
        if (land.wilds > 0) {
          land.wilds -= 1;
          exploreLogs.push(`${formatLandRef(land)}(덤불 저지)`);
        } else {
          land.explorers.push({ id: nextPieceId('exp'), type: 'explorer', damage: 0 });
          exploreLogs.push(`${formatLandRef(land)}(${TERRAIN_META[land.terrain].label})`);
        }
      }
    }
  }

  const playerCount = spirits.length;
  let state: GameState = {
    turn: 1,
    phase: 'spirit_growth',
    boardId,
    boardIds,
    useBranchAndClaw,
    lands,
    spirits,
    activeSpiritIndex: 0,
    spirit: spirits[0],
    invaderDeck,
    exploreSlot: null,
    buildSlot: initialExploreCard,
    ravageSlot: null,
    fearPool: 0,
    fearPoolMax: 4 * playerCount,
    earnedFearCards: [],
    fearDeck,
    fearCardsDrawnCount: 0,
    terrorLevel: 1,
    blightPool: 2 * playerCount + 1, // 공식 에라타 반영 (1인: 3, 2인: 5)
    isBlightedIsland: false,
    blightCard,
    minorDeckIds: shuffle(MINOR_CARD_IDS),
    minorDiscardIds: [],
    majorDeckIds: shuffle(MAJOR_CARD_IDS),
    majorDiscardIds: [],
    eventDeck,
    eventDiscard: [],
    selectedGrowthId: null,
    pendingGrowthActions: [],
    pendingInteraction: null,
    invaderSubStepIndex: 0,
    gameResult: { status: 'playing', reason: '' },
    logs: [],
  };

  const titleText = isTwoHanded
    ? `2정령 투핸드 시작! [${SPIRITS[spiritId].name}(보드 ${boardIds[0]}) & ${SPIRITS[secondSpiritId!].name}(보드 ${boardIds[1]})]`
    : `게임 시작! [${SPIRITS[spiritId].name}] × ${BOARDS[boardId].name}`;

  state = addLog(
    state,
    `${titleText}${useBranchAndClaw ? ' (가지와 발톱 포함)' : ''}`,
    'rule',
    initialExploreCard
      ? `초기 탐험 카드 [${initialExploreCard.label}] → ${exploreLogs.join(', ')}에 탐험가가 배치되고 건설 칸으로 이동했습니다.`
      : undefined
  );

  return state;
}

// ================= 1. 정령 단계: 성장 =================

export function selectGrowthOption(state: GameState, growthId: string): GameState {
  if (state.phase !== 'spirit_growth' || state.spirit.selectedGrowthId) return state;
  const spiritDef = SPIRITS[state.spirit.id];
  const option = spiritDef.growthOptions.find((g) => g.id === growthId);
  if (!option) return state;

  let next = addLog(
    state,
    `[${spiritDef.name}] 성장 선택: ${option.title}`,
    'info',
    option.description
  );
  next = updateSpiritAt(next, next.activeSpiritIndex, (sp) => ({
    ...sp,
    selectedGrowthId: growthId,
  }));
  next = {
    ...next,
    pendingGrowthActions: [...option.actions],
  };
  return processNextGrowthAction(next);
}

export function processNextGrowthAction(state: GameState): GameState {
  if (state.pendingGrowthActions.length === 0) {
    // 현재 정령의 성장 완료 처리
    let next = updateSpiritAt(state, state.activeSpiritIndex, (sp) => ({
      ...sp,
      growthCompleted: true,
    }));
    next = { ...next, pendingInteraction: null };

    // 아직 성장하지 않은 다른 정령이 있으면 자동 전환
    const nextIncompleteIdx = next.spirits.findIndex((sp) => !sp.growthCompleted);
    if (nextIncompleteIdx >= 0) {
      next = syncActiveSpirit({ ...next, activeSpiritIndex: nextIncompleteIdx });
      next = addLog(
        next,
        `[${SPIRITS[next.spirit.id].name}] 차례: 성장을 선택하세요.`,
        'rule'
      );
      return next;
    }

    // 모든 정령 성장 완료 -> 에너지 단계 진입
    return syncActiveSpirit({
      ...next,
      activeSpiritIndex: 0,
      phase: 'spirit_energy',
      pendingInteraction: null,
    });
  }

  const [action, ...rest] = state.pendingGrowthActions;
  let next: GameState = { ...state, pendingGrowthActions: rest };
  const idx = next.activeSpiritIndex;

  if (action.type === 'reclaimAll') {
    const reclaimed = [...next.spirit.discardCardIds];
    next = updateSpiritAt(next, idx, (sp) => ({
      ...sp,
      handCardIds: [...sp.handCardIds, ...reclaimed],
      discardCardIds: [],
    }));
    next = addLog(
      next,
      `[${SPIRITS[next.spirit.id].name}] 버린 카드 ${reclaimed.length}장을 모두 손으로 되찾았습니다.`,
      'good'
    );
    return processNextGrowthAction(next);
  }

  if (action.type === 'reclaimOne') {
    if (next.spirit.discardCardIds.length > 0) {
      const [first, ...others] = next.spirit.discardCardIds;
      next = updateSpiritAt(next, idx, (sp) => ({
        ...sp,
        handCardIds: [...sp.handCardIds, first],
        discardCardIds: others,
      }));
      next = addLog(
        next,
        `[${SPIRITS[next.spirit.id].name}] 버린 카드 1장(${POWER_CARDS[first]?.name ?? ''}) 되찾기`,
        'good'
      );
    }
    return processNextGrowthAction(next);
  }

  if (action.type === 'gainEnergy') {
    const amt = action.amount ?? 1;
    next = updateSpiritAt(next, idx, (sp) => ({
      ...sp,
      energy: Math.max(0, sp.energy + amt),
    }));
    next = addLog(
      next,
      amt >= 0
        ? `[${SPIRITS[next.spirit.id].name}] 성장 효과로 에너지 +${amt} 획득!`
        : `[${SPIRITS[next.spirit.id].name}] 성장 비용 정산으로 에너지 ${amt} 변동`,
      amt >= 0 ? 'good' : 'info'
    );
    return processNextGrowthAction(next);
  }

  if (action.type === 'extraCardPlay') {
    const amt = action.amount ?? 1;
    next = updateSpiritAt(next, idx, (sp) => ({
      ...sp,
      extraCardPlayBonus: (sp.extraCardPlayBonus ?? 0) + amt,
    }));
    next = addLog(
      next,
      `[${SPIRITS[next.spirit.id].name}] 성장 효과로 이번 턴 카드 사용 한도 +${amt}!`,
      'good'
    );
    return processNextGrowthAction(next);
  }

  if (action.type === 'addPresence') {
    next = {
      ...next,
      pendingInteraction: {
        type: 'select_presence_land',
        range: action.range ?? 1,
        requiredTerrain: action.requiredTerrain,
        requiredTerrains: action.requiredTerrains,
        requiresBeastOrTerrain: action.requiresBeastOrTerrain,
        requiresNoBlight: action.requiresNoBlight,
        requiresDahan: action.requiresDahan,
        requiresDahanOrInvader: action.requiresDahanOrInvader,
        requiresCoastal: action.requiresCoastal,
        remainingGrowthActions: rest,
      },
    };
    return next;
  }

  if (action.type === 'gainPower') {
    next = {
      ...next,
      pendingInteraction: {
        type: 'draft_power_card',
        deckType: 'minor',
        offeredCards: [],
        remainingGrowthActions: rest,
      },
    };
    return next;
  }

  return processNextGrowthAction(next);
}

// 현신 배치 유효 구역 계산 (현재 정령의 현신 및 특수 제약 기준)
export function getValidPresencePlacementLands(
  state: GameState,
  range: number,
  requiredTerrain?: string,
  requiresBeastOrTerrain?: string,
  requiredTerrains?: string[],
  requiresNoBlight?: boolean,
  requiresDahan?: boolean,
  requiresDahanOrInvader?: boolean,
  requiresCoastal?: boolean
): number[] {
  const myPresenceLands = state.lands
    .filter((l) => getSpiritPresence(l, state.spirit.id) > 0)
    .map((l) => l.id);
  const baseIds = myPresenceLands.length > 0 ? myPresenceLands : state.lands.map((l) => l.id);
  const inRange = getLandsWithinRange(state.lands, baseIds, range);

  const isOcean = state.spirit.id === 'ocean';

  const filtered = state.lands.filter((l) => {
    if (!inRange.has(l.id)) return false;
    if ((isOcean || requiresCoastal) && !l.isCoastal) return false;
    if (requiredTerrain && l.terrain !== requiredTerrain) return false;
    if (requiredTerrains && requiredTerrains.length > 0 && !requiredTerrains.includes(l.terrain)) {
      return false;
    }
    if (requiresBeastOrTerrain && l.beasts === 0 && l.terrain !== requiresBeastOrTerrain) {
      return false;
    }
    if (requiresNoBlight && l.blight > 0) return false;
    if (requiresDahan && l.dahan.length === 0) return false;
    if (
      requiresDahanOrInvader &&
      l.dahan.length === 0 &&
      l.explorers.length + l.towns.length + l.cities.length === 0
    ) {
      return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    if (isOcean) {
      const coastalFallback = state.lands.filter((l) => l.isCoastal).map((l) => l.id);
      if (coastalFallback.length > 0) return coastalFallback;
    }
    return Array.from(inRange);
  }
  return filtered.map((l) => l.id);
}

// 현신 배치 실행 (어느 트랙에서 꺼낼지 선택)
export function placePresence(
  state: GameState,
  landId: number,
  track: 'energy' | 'plays'
): GameState {
  if (state.pendingInteraction?.type !== 'select_presence_land') return state;
  const spiritId = state.spirit.id;
  const spiritDef = SPIRITS[spiritId];

  const canEnergy = state.spirit.energyPresenceRemoved < spiritDef.energyTrack.length - 1;
  const canPlays = state.spirit.playsPresenceRemoved < spiritDef.cardPlaysTrack.length - 1;
  const actualTrack =
    track === 'energy' && !canEnergy && canPlays
      ? 'plays'
      : track === 'plays' && !canPlays && canEnergy
        ? 'energy'
        : track;

  const lands = cloneLands(state.lands);
  const land = lands.find((l) => l.id === landId);
  if (!land) return state;

  land.presenceBySpirit[spiritId] = (land.presenceBySpirit[spiritId] ?? 0) + 1;
  syncLandTotalPresence(land);

  const energyPresenceRemoved =
    actualTrack === 'energy'
      ? Math.min(state.spirit.energyPresenceRemoved + 1, spiritDef.energyTrack.length - 1)
      : state.spirit.energyPresenceRemoved;
  const playsPresenceRemoved =
    actualTrack === 'plays'
      ? Math.min(state.spirit.playsPresenceRemoved + 1, spiritDef.cardPlaysTrack.length - 1)
      : state.spirit.playsPresenceRemoved;

  const { remainingGrowthActions, remainingPowerEffects } = state.pendingInteraction;
  let next: GameState = {
    ...state,
    lands,
    pendingGrowthActions: remainingGrowthActions,
    pendingInteraction: null,
  };
  next = updateSpiritAt(next, next.activeSpiritIndex, (sp) => ({
    ...sp,
    energyPresenceRemoved,
    playsPresenceRemoved,
  }));

  next = addLog(
    next,
    `[${spiritDef.name}] ${formatLandRef(land)} ${TERRAIN_META[land.terrain].label}에 현신 1개 배치 (${actualTrack === 'energy' ? '에너지 트랙' : '카드 사용 트랙'} 해금)`,
    'good'
  );

  // 금지된 야생의 수호자 특수 규칙: 성지(현신 2개+) 형성 시 해당 구역의 다한을 인접 구역으로 밀어냄
  if (spiritId === 'keeper' && isSacredSite(land, 'keeper') && land.dahan.length > 0) {
    const pushTarget =
      lands.find((adj) => land.adjacentIds.includes(adj.id) && !isSacredSite(adj, 'keeper')) ??
      lands.find((adj) => land.adjacentIds.includes(adj.id));
    if (pushTarget) {
      const movedCount = land.dahan.length;
      pushTarget.dahan.push(...land.dahan);
      land.dahan = [];
      next = addLog(
        { ...next, lands },
        `[금지된 땅] ${formatLandRef(land)}에 수호자의 성지가 세워져 다한 ${movedCount}명이 ${formatLandRef(pushTarget)}으로 밀려났습니다.`,
        'rule'
      );
    }
  }

  // 강물의 쇄도 / 천둥의 대변자 / 수호자 트랙 보너스 해금: reclaimOne
  if (
    actualTrack === 'plays' &&
    spiritDef.cardPlaysTrack[playsPresenceRemoved]?.reclaimOne &&
    next.spirit.discardCardIds.length > 0
  ) {
    const [rec, ...restDisc] = next.spirit.discardCardIds;
    next = updateSpiritAt(next, next.activeSpiritIndex, (sp) => ({
      ...sp,
      handCardIds: [...sp.handCardIds, rec],
      discardCardIds: restDisc,
    }));
    next = addLog(
      next,
      `트랙 보너스 해금: 버린 카드 1장(${POWER_CARDS[rec]?.name}) 되찾기!`,
      'good'
    );
  }

  if (remainingPowerEffects) {
    return runEffectSteps(
      next,
      remainingPowerEffects.powerName,
      landId,
      remainingPowerEffects.effects
    );
  }

  return processNextGrowthAction(next);
}

// 능력 카드 4장 뽑기 시작
export function drawPowerCardChoices(
  state: GameState,
  deckType: 'minor' | 'major'
): GameState {
  if (state.pendingInteraction?.type !== 'draft_power_card') return state;

  let deckIds = deckType === 'minor' ? [...state.minorDeckIds] : [...state.majorDeckIds];
  let discardIds = deckType === 'minor' ? [...state.minorDiscardIds] : [...state.majorDiscardIds];

  if (deckIds.length < 4) {
    deckIds = [...deckIds, ...shuffle(discardIds)];
    discardIds = [];
  }

  const drawnIds = deckIds.slice(0, 4);
  const restDeck = deckIds.slice(4);
  const offeredCards = drawnIds.map((id) => POWER_CARDS[id]).filter(Boolean);

  return {
    ...state,
    minorDeckIds: deckType === 'minor' ? restDeck : state.minorDeckIds,
    minorDiscardIds: deckType === 'minor' ? discardIds : state.minorDiscardIds,
    majorDeckIds: deckType === 'major' ? restDeck : state.majorDeckIds,
    majorDiscardIds: deckType === 'major' ? discardIds : state.majorDiscardIds,
    pendingInteraction: {
      ...state.pendingInteraction,
      deckType,
      offeredCards,
    },
  };
}

export function pickDraftedPowerCard(state: GameState, cardId: string): GameState {
  if (state.pendingInteraction?.type !== 'draft_power_card') return state;
  const { deckType, offeredCards, remainingGrowthActions } = state.pendingInteraction;
  const picked = offeredCards.find((c) => c.id === cardId);
  if (!picked) return state;

  const rejectedIds = offeredCards.filter((c) => c.id !== cardId).map((c) => c.id);
  let next: GameState = {
    ...state,
    minorDiscardIds:
      deckType === 'minor' ? [...state.minorDiscardIds, ...rejectedIds] : state.minorDiscardIds,
    majorDiscardIds:
      deckType === 'major' ? [...state.majorDiscardIds, ...rejectedIds] : state.majorDiscardIds,
  };

  if (deckType === 'major') {
    const availableToForget =
      next.spirit.handCardIds.length + next.spirit.discardCardIds.length;
    if (availableToForget > 0) {
      return {
        ...next,
        pendingInteraction: {
          type: 'forget_card_for_major',
          acquiredCard: picked,
          remainingGrowthActions,
        },
      };
    }
  }

  next = updateSpiritAt(next, next.activeSpiritIndex, (sp) => ({
    ...sp,
    handCardIds: [...sp.handCardIds, picked.id],
  }));
  next = {
    ...next,
    pendingGrowthActions: remainingGrowthActions,
    pendingInteraction: null,
  };
  next = addLog(next, `[${SPIRITS[next.spirit.id].name}] 새 능력 카드 획득: [${picked.name}]`, 'good');
  return processNextGrowthAction(next);
}

export function forgetCardForMajor(state: GameState, forgetCardId: string): GameState {
  if (state.pendingInteraction?.type !== 'forget_card_for_major') return state;
  const { acquiredCard, remainingGrowthActions } = state.pendingInteraction;

  const newHand = state.spirit.handCardIds.filter((id) => id !== forgetCardId);
  const newDiscard = state.spirit.discardCardIds.filter((id) => id !== forgetCardId);
  const forgotten = POWER_CARDS[forgetCardId];

  let next = updateSpiritAt(state, state.activeSpiritIndex, (sp) => ({
    ...sp,
    handCardIds: [...newHand, acquiredCard.id],
    discardCardIds: newDiscard,
  }));
  next = {
    ...next,
    pendingGrowthActions: remainingGrowthActions,
    pendingInteraction: null,
  };
  next = addLog(
    next,
    `[${SPIRITS[next.spirit.id].name}] [${forgotten?.name ?? forgetCardId}]을(를) 잊고 주요 능력 [${acquiredCard.name}] 획득!`,
    'good'
  );
  return processNextGrowthAction(next);
}

// ================= 1-2. 에너지 획득 & 1-3. 카드 선택 =================

export function gainTurnEnergyAndProceed(state: GameState): GameState {
  if (state.phase !== 'spirit_energy') return state;

  const summaryParts: string[] = [];
  const spirits = state.spirits.map((sp, idx) => {
    const income = getCurrentEnergyIncome(state, idx);
    const updated = { ...sp, energy: sp.energy + income };
    summaryParts.push(`${SPIRITS[sp.id].name} +${income}(보유 ${updated.energy})`);
    return updated;
  });

  let next = syncActiveSpirit({
    ...state,
    phase: 'spirit_cards',
    spirits,
  });
  next = addLog(next, `에너지 트랙 수입: ${summaryParts.join(' / ')}`, 'info');
  return next;
}

export function togglePlayCard(state: GameState, cardId: string): GameState {
  if (state.phase !== 'spirit_cards') return state;
  const card = POWER_CARDS[cardId];
  if (!card) return state;

  const idx = state.activeSpiritIndex;
  const sp = state.spirit;
  const isPlayed = sp.playedCardIds.includes(cardId);

  if (isPlayed) {
    return updateSpiritAt(state, idx, (curr) => ({
      ...curr,
      energy: curr.energy + card.cost,
      handCardIds: [...curr.handCardIds, cardId],
      playedCardIds: curr.playedCardIds.filter((id) => id !== cardId),
      madeFastCardIds: curr.madeFastCardIds.filter((id) => id !== cardId),
    }));
  }

  const limit = getCurrentCardPlaysLimit(state, idx);
  if (sp.playedCardIds.length >= limit) {
    return addLog(state, `이번 턴 최대 카드 사용 횟수(${limit}장)에 도달했습니다.`, 'warn');
  }
  if (sp.energy < card.cost) {
    return addLog(state, `에너지가 부족합니다. (필요: ${card.cost}, 보유: ${sp.energy})`, 'warn');
  }

  return updateSpiritAt(state, idx, (curr) => ({
    ...curr,
    energy: curr.energy - card.cost,
    handCardIds: curr.handCardIds.filter((id) => id !== cardId),
    playedCardIds: [...curr.playedCardIds, cardId],
  }));
}

export function toggleMakeCardFast(state: GameState, cardId: string): GameState {
  if (state.phase !== 'spirit_cards' && state.phase !== 'fast_powers') return state;
  const card = POWER_CARDS[cardId];
  if (!card || card.speed === 'fast') return state;

  const idx = state.activeSpiritIndex;
  const sp = state.spirit;
  const alreadyFast = sp.madeFastCardIds.includes(cardId);

  if (alreadyFast) {
    return updateSpiritAt(state, idx, (curr) => ({
      ...curr,
      madeFastCardIds: curr.madeFastCardIds.filter((id) => id !== cardId),
      pendingFastCardIds: curr.pendingFastCardIds.filter((id) => id !== cardId),
      pendingSlowCardIds:
        state.phase === 'fast_powers' && curr.pendingFastCardIds.includes(cardId)
          ? [...curr.pendingSlowCardIds, cardId]
          : curr.pendingSlowCardIds,
    }));
  }

  const allowance = getTotalFastConversionAllowance(state, idx);
  if (sp.madeFastCardIds.length >= allowance) {
    return addLog(state, '느린 능력을 빠르게 전환할 수 있는 횟수가 모두 사용되었습니다.', 'warn');
  }

  return updateSpiritAt(state, idx, (curr) => ({
    ...curr,
    madeFastCardIds: [...curr.madeFastCardIds, cardId],
    pendingSlowCardIds: curr.pendingSlowCardIds.filter((id) => id !== cardId),
    pendingFastCardIds:
      state.phase === 'fast_powers' && curr.pendingSlowCardIds.includes(cardId)
        ? [...curr.pendingFastCardIds, cardId]
        : curr.pendingFastCardIds,
  }));
}

export function confirmPlayedCards(state: GameState): GameState {
  if (state.phase !== 'spirit_cards') return state;

  const summaryParts: string[] = [];
  const spirits = state.spirits.map((sp, idx) => {
    const fastIds: string[] = [];
    const slowIds: string[] = [];
    for (const id of sp.playedCardIds) {
      const card = POWER_CARDS[id];
      if (!card) continue;
      if (getEffectiveCardSpeed(state, card, idx) === 'fast') {
        fastIds.push(id);
      } else {
        slowIds.push(id);
      }
    }
    summaryParts.push(
      `${SPIRITS[sp.id].name}: ${sp.playedCardIds.length}장(빠름 ${fastIds.length}/느림 ${slowIds.length})`
    );
    return {
      ...sp,
      pendingFastCardIds: fastIds,
      pendingSlowCardIds: slowIds,
    };
  });

  // 빠른 능력이 있는 첫 번째 정령에 포커스 맞추기
  const firstFastIdx = spirits.findIndex((sp) => sp.pendingFastCardIds.length > 0);
  let next = syncActiveSpirit({
    ...state,
    phase: 'fast_powers',
    spirits,
    activeSpiritIndex: firstFastIdx >= 0 ? firstFastIdx : 0,
  });

  next = addLog(next, `카드 사용 확정 (${summaryParts.join(' · ')})`, 'info');
  return next;
}

// ================= 2 & 4. 빠른/느린 능력 실행 =================

// 만연하는 푸른 수풀 특수 규칙 토글 (숨 막히는 수풀 자동 방어 켜기/끄기)
export function toggleGreenSacrifice(
  state: GameState,
  spiritIndex = state.activeSpiritIndex
): GameState {
  const sp = state.spirits[spiritIndex];
  if (!sp || sp.id !== 'green') return state;
  const nextVal = !(sp.preventRavageBuildWithGreenSacrifice ?? true);
  let next = updateSpiritAt(state, spiritIndex, (curr) => ({
    ...curr,
    preventRavageBuildWithGreenSacrifice: nextVal,
  }));
  next = addLog(
    next,
    `[숨 막히는 수풀] 성지 현신 1개 희생 자동 방어를 ${nextVal ? '활성화' : '비활성화'}했습니다.`,
    'rule'
  );
  return next;
}

// 사나운 송곳니 특수 규칙: 현신 1개를 야수 1개로 전환
export function convertPresenceToBeast(
  state: GameState,
  landId: number,
  spiritIndex = state.activeSpiritIndex
): GameState {
  const sp = state.spirits[spiritIndex];
  if (!sp || sp.id !== 'fangs' || sp.convertedPresenceToBeastThisTurn) {
    return state;
  }
  if (state.phase !== 'fast_powers' && state.phase !== 'slow_powers') return state;
  const lands = cloneLands(state.lands);
  const land = lands.find((l) => l.id === landId);
  const fangsPresence = land ? getSpiritPresence(land, 'fangs') : 0;
  if (!land || fangsPresence === 0 || (land.terrain !== 'jungle' && land.beasts === 0)) {
    return state;
  }

  land.presenceBySpirit.fangs = fangsPresence - 1;
  syncLandTotalPresence(land);
  land.beasts += 1;

  let next = updateSpiritAt({ ...state, lands }, spiritIndex, (curr) => ({
    ...curr,
    convertedPresenceToBeastThisTurn: true,
  }));
  next = addLog(
    next,
    `[포식자 부르기] ${formatLandRef(land)}의 현신 1개를 야수(Beasts) 토큰 1개로 전환했습니다.`,
    'good'
  );
  return checkVictoryOrDefeat(next);
}

export function startPowerActivation(
  state: GameState,
  sourceType: 'card' | 'innate',
  sourceId: string,
  spiritIndex = state.activeSpiritIndex
): GameState {
  if (state.pendingInteraction) return state;
  if (state.phase !== 'fast_powers' && state.phase !== 'slow_powers') return state;

  // 지정 정령으로 포커스 전환
  const focusedState =
    spiritIndex !== state.activeSpiritIndex
      ? syncActiveSpirit({ ...state, activeSpiritIndex: spiritIndex })
      : state;

  const isFastPhase = focusedState.phase === 'fast_powers';
  const activeEls = getActiveElements(focusedState);

  if (sourceType === 'card') {
    const card = POWER_CARDS[sourceId];
    if (!card) return focusedState;

    let effects = [...card.effects];
    if (card.threshold && meetsElementThreshold(activeEls, card.threshold.elements)) {
      effects = [...effects, ...card.threshold.bonusEffects];
    }

    if (card.targetCondition.targetSelf) {
      if (focusedState.spirits.length > 1) {
        let next = markPowerUsed(focusedState, 'card', sourceId);
        return {
          ...next,
          pendingInteraction: {
            type: 'select_target_spirit',
            powerName: card.name,
            effects,
          },
        };
      }
      return executePowerOnLand(
        focusedState,
        'card',
        sourceId,
        card.name,
        focusedState.lands[0]?.id ?? 1,
        effects
      );
    }

    const validIds = getValidTargetLandIds(focusedState, card.targetCondition);
    const normalIds = getNormalValidTargetLandIds(focusedState, card.targetCondition);
    if (validIds.length === 0) {
      return addLog(
        focusedState,
        `[${card.name}]의 사거리/조건에 맞는 유효 구역이 없습니다.`,
        'warn'
      );
    }

    return {
      ...focusedState,
      pendingInteraction: {
        type: 'select_power_target',
        sourceType: 'card',
        sourceId,
        powerName: card.name,
        targetCondition: card.targetCondition,
        effects,
        validLandIds: validIds,
        costsEnergy: focusedState.spirit.id === 'shadows',
        normalValidLandIds: normalIds,
      },
    };
  }

  // 타고난 능력
  const spiritDef = SPIRITS[focusedState.spirit.id];
  const innate = spiritDef.innatePowers.find((i) => i.id === sourceId);
  if (!innate) return focusedState;
  if (innate.speed === 'fast' && !isFastPhase) return focusedState;
  if (innate.speed === 'slow' && isFastPhase) return focusedState;

  const unlocked = getUnlockedInnateThresholds(innate, activeEls);
  if (unlocked.length === 0) return focusedState;

  const effects = unlocked.flatMap((t) => t.effects);

  if (innate.targetCondition.targetSelf) {
    if (focusedState.spirits.length > 1) {
      let next = markPowerUsed(focusedState, 'innate', sourceId);
      return {
        ...next,
        pendingInteraction: {
          type: 'select_target_spirit',
          powerName: innate.name,
          effects,
        },
      };
    }
    return executePowerOnLand(
      focusedState,
      'innate',
      sourceId,
      innate.name,
      focusedState.lands[0]?.id ?? 1,
      effects
    );
  }

  const validIds = getValidTargetLandIds(focusedState, innate.targetCondition);
  const normalIds = getNormalValidTargetLandIds(focusedState, innate.targetCondition);
  if (validIds.length === 0) {
    return addLog(
      focusedState,
      `타고난 능력 [${innate.name}]의 유효 대상 구역이 없습니다.`,
      'warn'
    );
  }

  return {
    ...focusedState,
    pendingInteraction: {
      type: 'select_power_target',
      sourceType: 'innate',
      sourceId,
      powerName: innate.name,
      targetCondition: innate.targetCondition,
      effects,
      validLandIds: validIds,
      costsEnergy: focusedState.spirit.id === 'shadows',
      normalValidLandIds: normalIds,
    },
  };
}

// 투핸드 모드: 정령 대상 지원 능력(targetSelf)의 대상 정령 선택
export function selectTargetSpiritForPower(
  state: GameState,
  targetSpiritIndex: number
): GameState {
  if (state.pendingInteraction?.type !== 'select_target_spirit') return state;
  if (targetSpiritIndex < 0 || targetSpiritIndex >= state.spirits.length) return state;

  const { powerName, effects } = state.pendingInteraction;
  const prevIdx = state.activeSpiritIndex;

  let next = syncActiveSpirit({
    ...state,
    activeSpiritIndex: targetSpiritIndex,
    pendingInteraction: null,
  });
  next = addLog(
    next,
    `[${powerName}] 발동 → [${SPIRITS[next.spirit.id].name}]에게 적용`,
    'good'
  );
  next = runEffectSteps(next, powerName, next.lands[0]?.id ?? 1, effects);
  return syncActiveSpirit({ ...next, activeSpiritIndex: prevIdx });
}

export function cancelPendingPowerTarget(state: GameState): GameState {
  if (state.pendingInteraction?.type !== 'select_power_target') return state;
  return { ...state, pendingInteraction: null };
}

export function skipRemainingPowerCard(
  state: GameState,
  cardId: string,
  spiritIndex = state.activeSpiritIndex
): GameState {
  return updateSpiritAt(state, spiritIndex, (sp) => ({
    ...sp,
    pendingFastCardIds: sp.pendingFastCardIds.filter((id) => id !== cardId),
    pendingSlowCardIds: sp.pendingSlowCardIds.filter((id) => id !== cardId),
  }));
}

export function selectPowerTargetLand(state: GameState, landId: number): GameState {
  if (state.pendingInteraction?.type !== 'select_power_target') return state;
  if (!state.pendingInteraction.validLandIds.includes(landId)) return state;

  const {
    sourceType,
    sourceId,
    powerName,
    effects,
    costsEnergy,
    normalValidLandIds,
  } = state.pendingInteraction;

  let baseState = state;
  // 불꽃처럼 일렁이는 그림자 특수 규칙: 기본 사거리 밖의 다한 구역을 지정하면 에너지 1 소모
  if (
    costsEnergy &&
    normalValidLandIds &&
    !normalValidLandIds.includes(landId) &&
    state.spirit.energy >= 1
  ) {
    baseState = updateSpiritAt(state, state.activeSpiritIndex, (sp) => ({
      ...sp,
      energy: sp.energy - 1,
    }));
    const tLand = baseState.lands.find((l) => l.id === landId);
    baseState = addLog(
      baseState,
      `[다한의 그림자] 사거리 외 다한 구역(${tLand ? formatLandRef(tLand) : landId}) 타격으로 에너지 1을 지불했습니다.`,
      'rule'
    );
  }

  return executePowerOnLand(baseState, sourceType, sourceId, powerName, landId, effects);
}

function markPowerUsed(
  state: GameState,
  sourceType: 'card' | 'innate',
  sourceId: string
): GameState {
  if (sourceType === 'card') {
    return updateSpiritAt(state, state.activeSpiritIndex, (sp) => ({
      ...sp,
      pendingFastCardIds: sp.pendingFastCardIds.filter((id) => id !== sourceId),
      pendingSlowCardIds: sp.pendingSlowCardIds.filter((id) => id !== sourceId),
    }));
  }
  return updateSpiritAt(state, state.activeSpiritIndex, (sp) => ({
    ...sp,
    usedInnateIds: [...sp.usedInnateIds, sourceId],
  }));
}

function executePowerOnLand(
  state: GameState,
  sourceType: 'card' | 'innate',
  sourceId: string,
  powerName: string,
  landId: number,
  effects: EffectStep[]
): GameState {
  let next = markPowerUsed(state, sourceType, sourceId);
  next = { ...next, pendingInteraction: null };
  const targetLand = next.lands.find((l) => l.id === landId);
  next = addLog(
    next,
    `[${powerName}] 발동 (${targetLand ? formatLandRef(targetLand) : landId} 구역 대상)`,
    'info'
  );
  return runEffectSteps(next, powerName, landId, effects);
}

// 악몽을 부르는 자(Bringer) 능력으로 침략자가 파괴될 때 대신 공포 + 밀어내기 전환
function convertDestroyToNightmare(
  state: GameState,
  landId: number,
  pieceType: 'explorer' | 'town' | 'city'
): { nextState: GameState; fearEarned: number } {
  const lands = cloneLands(state.lands);
  const land = lands.find((l) => l.id === landId);
  if (!land) return { nextState: state, fearEarned: 0 };

  const adjPushTarget =
    lands
      .filter((adj) => land.adjacentIds.includes(adj.id))
      .sort(
        (a, b) =>
          a.explorers.length +
          a.towns.length +
          a.cities.length -
          (b.explorers.length + b.towns.length + b.cities.length)
      )[0] ?? null;

  let fearEarned = 0;
  let logMsg = '';

  if (pieceType === 'explorer' && land.explorers.length > 0) {
    const piece = land.explorers.shift()!;
    piece.damage = 0;
    if (adjPushTarget) {
      adjPushTarget.explorers.push(piece);
      logMsg = `[천 번의 죽음을 꿈꾸다] ${formatLandRef(land)}의 탐험가를 파괴하는 대신 ${formatLandRef(adjPushTarget)}으로 밀어냈습니다 (공포 +0).`;
    } else {
      land.explorers.push(piece);
    }
  } else if (pieceType === 'town' && land.towns.length > 0) {
    const piece = land.towns.shift()!;
    piece.damage = 0;
    fearEarned = 2;
    if (adjPushTarget) {
      adjPushTarget.towns.push(piece);
      logMsg = `[천 번의 죽음을 꿈꾸다] ${formatLandRef(land)}의 마을을 파괴하는 대신 공포 +2 생성 및 ${formatLandRef(adjPushTarget)}으로 밀어냈습니다!`;
    } else {
      land.towns.push(piece);
      logMsg = `[천 번의 죽음을 꿈꾸다] ${formatLandRef(land)}의 마을 악몽으로 공포 +2 생성!`;
    }
  } else if (pieceType === 'city' && land.cities.length > 0) {
    land.cities[0].damage = 0;
    fearEarned = 5;
    logMsg = `[천 번의 죽음을 꿈꾸다] ${formatLandRef(land)}의 도시를 파괴하는 대신 막대한 공포 +5를 생성했습니다!`;
  }

  let next: GameState = { ...state, lands };
  if (fearEarned > 0) next = addFear(next, fearEarned);
  if (logMsg) next = addLog(next, logMsg, 'good');
  return { nextState: next, fearEarned };
}

// 굶주린 바다의 손아귀 익사(Drown) 헬퍼: 파괴 + 공포 + 체력만큼 바다 정령에게 에너지 지급
export function drownInvaderPiece(
  state: GameState,
  landId: number,
  pieceType: 'explorer' | 'town' | 'city'
): { nextState: GameState; drowned: boolean; energyGain: number } {
  const lands = cloneLands(state.lands);
  const land = lands.find((l) => l.id === landId);
  if (!land) return { nextState: state, drowned: false, energyGain: 0 };

  let fearGain = 0;
  let energyGain = 0;

  if (pieceType === 'explorer' && land.explorers.length > 0) {
    land.explorers.pop();
    energyGain = 1;
  } else if (pieceType === 'town' && land.towns.length > 0) {
    land.towns.pop();
    fearGain = 1;
    energyGain = 2;
  } else if (pieceType === 'city' && land.cities.length > 0) {
    land.cities.pop();
    fearGain = 2;
    energyGain = 3;
  } else {
    return { nextState: state, drowned: false, energyGain: 0 };
  }

  let next: GameState = { ...state, lands };
  const oceanIdx = next.spirits.findIndex((sp) => sp.id === 'ocean');
  if (oceanIdx >= 0 && energyGain > 0) {
    next = updateSpiritAt(next, oceanIdx, (sp) => ({
      ...sp,
      energy: sp.energy + energyGain,
    }));
  }
  if (fearGain > 0) next = addFear(next, fearGain);

  const label = pieceType === 'explorer' ? '탐험가' : pieceType === 'town' ? '마을' : '도시';
  next = addLog(
    next,
    `[바다 익사] ${formatLandRef(land)}의 ${label} 1체를 바다에 수장시켰습니다!${oceanIdx >= 0 ? ` (바다 정령 에너지 +${energyGain})` : ''}`,
    'good'
  );
  return { nextState: checkVictoryOrDefeat(next), drowned: true, energyGain };
}

// 구역 내 침략자 피해 적용 헬퍼 (체력: 탐험가1, 마을2, 도시3)
export function dealDamageToPiece(
  state: GameState,
  landId: number,
  pieceType: 'explorer' | 'town' | 'city',
  dmg: number
): { nextState: GameState; killed: boolean; fearEarned: number } {
  const isBringerPower = state.spirit.id === 'bringer';
  const lands = cloneLands(state.lands);
  const land = lands.find((l) => l.id === landId);
  if (!land) return { nextState: state, killed: false, fearEarned: 0 };

  let fearEarned = 0;
  let killed = false;

  if (pieceType === 'explorer' && land.explorers.length > 0) {
    if (isBringerPower && land.explorers[0].damage + dmg >= 1) {
      const res = convertDestroyToNightmare(state, landId, 'explorer');
      return { nextState: res.nextState, killed: true, fearEarned: res.fearEarned };
    }
    land.explorers[0].damage += dmg;
    if (land.explorers[0].damage >= 1) {
      land.explorers.shift();
      killed = true;
    }
  } else if (pieceType === 'town' && land.towns.length > 0) {
    if (isBringerPower && land.towns[0].damage + dmg >= 2) {
      const res = convertDestroyToNightmare(state, landId, 'town');
      return { nextState: res.nextState, killed: true, fearEarned: res.fearEarned };
    }
    land.towns[0].damage += dmg;
    if (land.towns[0].damage >= 2) {
      land.towns.shift();
      killed = true;
      fearEarned = 1;
    }
  } else if (pieceType === 'city' && land.cities.length > 0) {
    if (isBringerPower && land.cities[0].damage + dmg >= 3) {
      const res = convertDestroyToNightmare(state, landId, 'city');
      return { nextState: res.nextState, killed: true, fearEarned: res.fearEarned };
    }
    land.cities[0].damage += dmg;
    if (land.cities[0].damage >= 3) {
      land.cities.shift();
      killed = true;
      fearEarned = 2;
    }
  }

  let next: GameState = { ...state, lands };
  if (fearEarned > 0) next = addFear(next, fearEarned);
  return { nextState: checkVictoryOrDefeat(next), killed, fearEarned };
}

// 효과 단계 순차 실행
export function runEffectSteps(
  state: GameState,
  powerName: string,
  landId: number,
  steps: EffectStep[]
): GameState {
  let next = state;

  for (let i = 0; i < steps.length; i++) {
    if (next.phase === 'game_over') return next;
    const step = steps[i];
    const remaining = steps.slice(i + 1);
    const lands = cloneLands(next.lands);
    const land = lands.find((l) => l.id === landId);
    if (!land) return next;
    const landLabel = formatLandRef(land);

    switch (step.type) {
      case 'fear': {
        next = addFear(next, step.amount);
        next = addLog(next, `공포 +${step.amount} 획득`, 'good');
        break;
      }
      case 'defend': {
        land.defend += step.amount;
        next = { ...next, lands };
        next = addLog(
          next,
          `${landLabel} 구역에 방어 +${step.amount} (총 방어: ${getEffectiveDefend(land, next.spirits)})`,
          'good'
        );
        break;
      }
      case 'defendPerDahan': {
        const gain = land.dahan.length * step.amount;
        land.defend += gain;
        next = { ...next, lands };
        next = addLog(next, `${landLabel} 구역 다한 방어 +${gain}`, 'good');
        break;
      }
      case 'gainEnergy': {
        next = updateSpiritAt(next, next.activeSpiritIndex, (sp) => ({
          ...sp,
          energy: Math.max(0, sp.energy + step.amount),
        }));
        next = addLog(next, `[${SPIRITS[next.spirit.id].name}] 에너지 +${step.amount} 획득`, 'good');
        break;
      }
      case 'addExtraPresence': {
        return {
          ...next,
          pendingInteraction: {
            type: 'select_presence_land',
            range: step.range,
            requiresCoastal: next.spirit.id === 'ocean',
            remainingGrowthActions: [],
            remainingPowerEffects:
              remaining.length > 0 ? { powerName, effects: remaining } : undefined,
          },
        };
      }
      case 'downgradeBuilding': {
        let done = false;
        if (step.target === 'town' && land.towns.length > 0) {
          land.towns.pop();
          land.explorers.push({ id: nextPieceId('exp'), type: 'explorer', damage: 0 });
          next = { ...next, lands };
          next = addLog(next, `${landLabel} 구역의 마을 1개를 탐험가 1명으로 약화시켰습니다.`, 'good');
          done = true;
        } else if (land.cities.length > 0) {
          land.cities.pop();
          land.towns.push({ id: nextPieceId('town'), type: 'town', damage: 0 });
          next = { ...next, lands };
          next = addLog(next, `${landLabel} 구역의 도시 1개를 마을 1개로 약화시켰습니다.`, 'good');
          done = true;
        } else if (land.towns.length > 0) {
          land.towns.pop();
          land.explorers.push({ id: nextPieceId('exp'), type: 'explorer', damage: 0 });
          next = { ...next, lands };
          next = addLog(next, `${landLabel} 구역의 마을 1개를 탐험가 1명으로 약화시켰습니다.`, 'good');
          done = true;
        }
        if (!done) {
          next = addLog(next, `${landLabel} 구역에 약화시킬 마을/도시가 없습니다.`, 'info');
        }
        break;
      }
      case 'drown': {
        const hasTarget =
          (step.target === 'explorer' && land.explorers.length > 0) ||
          (step.target === 'town' && land.towns.length > 0) ||
          (step.target === 'townOrExplorer' && land.towns.length + land.explorers.length > 0) ||
          (step.target === 'anyInvader' &&
            land.cities.length + land.towns.length + land.explorers.length > 0);
        if (!hasTarget) break;

        if (step.target === 'explorer') {
          for (let c = 0; c < step.count; c++) {
            const res = drownInvaderPiece(next, landId, 'explorer');
            next = res.nextState;
          }
        } else if (step.target === 'town') {
          for (let c = 0; c < step.count; c++) {
            const res = drownInvaderPiece(next, landId, 'town');
            next = res.nextState;
          }
        } else if (step.target === 'city') {
          for (let c = 0; c < step.count; c++) {
            const res = drownInvaderPiece(next, landId, 'city');
            next = res.nextState;
          }
        } else {
          return {
            ...next,
            pendingInteraction: {
              type: 'resolve_destroy_choice',
              powerName,
              landId,
              target: step.target,
              remainingCount: step.count,
              remainingEffects: remaining,
              isDrown: true,
            },
          };
        }
        break;
      }
      case 'addToken': {
        land[step.token] += step.count;
        next = { ...next, lands };
        const tLabel =
          step.token === 'beasts'
            ? '야수'
            : step.token === 'wilds'
              ? '덤불'
              : step.token === 'disease'
                ? '질병'
                : '투쟁';
        next = addLog(next, `${landLabel} 구역에 ${tLabel} 토큰 ${step.count}개 배치`, 'good');
        break;
      }
      case 'removeBlight': {
        if (land.blight > 0) {
          const rm = Math.min(step.count, land.blight);
          land.blight -= rm;
          next = { ...next, lands, blightPool: next.blightPool + rm };
          next = addLog(next, `${landLabel} 구역의 황폐 ${rm}개를 정화했습니다!`, 'good');
        }
        break;
      }
      case 'addDahan': {
        for (let d = 0; d < step.count; d++) {
          land.dahan.push({ id: nextPieceId('dahan'), damage: 0 });
        }
        next = { ...next, lands };
        next = addLog(next, `${landLabel} 구역에 다한 ${step.count}명 합류`, 'good');
        break;
      }
      case 'skipInvaders': {
        land.skipInvaderActions = true;
        next = { ...next, lands };
        next = addLog(next, `${landLabel} 구역은 이번 턴 모든 침략자 행동을 건너뜁니다!`, 'good');
        break;
      }
      case 'skipBuild': {
        land.skipBuildThisTurn = true;
        next = { ...next, lands };
        next = addLog(next, `${landLabel} 구역은 이번 턴 건설을 건너뜁니다.`, 'good');
        break;
      }
      case 'makeSlowFast': {
        next = updateSpiritAt(next, next.activeSpiritIndex, (sp) => ({
          ...sp,
          extraFastAllowance: sp.extraFastAllowance + step.count,
        }));
        next = addLog(
          next,
          `[${SPIRITS[next.spirit.id].name}] 이번 턴 느린 능력 최대 ${step.count}개를 빠른 능력으로 전환 가능!`,
          'good'
        );
        break;
      }
      case 'reclaimOne': {
        if (next.spirit.discardCardIds.length > 0) {
          const [c, ...others] = next.spirit.discardCardIds;
          next = updateSpiritAt(next, next.activeSpiritIndex, (sp) => ({
            ...sp,
            handCardIds: [...sp.handCardIds, c],
            discardCardIds: others,
          }));
          next = addLog(next, `버린 카드 [${POWER_CARDS[c]?.name}] 되찾기`, 'good');
        }
        break;
      }
      case 'damageAll': {
        if (next.spirit.id === 'bringer') {
          // 악몽을 부르는 자: 전체 피해도 파괴되는 침략자마다 악몽 공포 + 밀어내기로 전환
          const exps = land.explorers.filter((e) => e.damage + step.amount >= 1).length;
          const towns = land.towns.filter((t) => t.damage + step.amount >= 2).length;
          const cities = land.cities.filter((c) => c.damage + step.amount >= 3).length;
          for (let k = 0; k < exps; k++) next = convertDestroyToNightmare(next, landId, 'explorer').nextState;
          for (let k = 0; k < towns; k++) next = convertDestroyToNightmare(next, landId, 'town').nextState;
          for (let k = 0; k < cities; k++) next = convertDestroyToNightmare(next, landId, 'city').nextState;
          break;
        }
        let fearGain = 0;
        const expLeft = [];
        for (const e of land.explorers) {
          if (e.damage + step.amount < 1) expLeft.push({ ...e, damage: e.damage + step.amount });
        }
        const townLeft = [];
        for (const t of land.towns) {
          if (t.damage + step.amount >= 2) fearGain += 1;
          else townLeft.push({ ...t, damage: t.damage + step.amount });
        }
        const cityLeft = [];
        for (const c of land.cities) {
          if (c.damage + step.amount >= 3) fearGain += 2;
          else cityLeft.push({ ...c, damage: c.damage + step.amount });
        }
        land.explorers = expLeft;
        land.towns = townLeft;
        land.cities = cityLeft;
        next = { ...next, lands };
        if (fearGain > 0) next = addFear(next, fearGain);
        next = addLog(next, `${landLabel} 구역의 모든 침략자에게 각각 피해 ${step.amount}!`, 'good');
        next = checkVictoryOrDefeat(next);
        break;
      }
      case 'damagePerDahan':
      case 'damagePerBeast':
      case 'damage': {
        const dmg =
          step.type === 'damagePerBeast'
            ? land.beasts * step.amountPerBeast
            : step.type === 'damagePerDahan'
              ? land.dahan.length * step.amountPerDahan
              : step.amount;
        if (dmg <= 0) break;
        const totalInv = land.explorers.length + land.towns.length + land.cities.length;
        if (totalInv === 0) break;

        return {
          ...next,
          pendingInteraction: {
            type: 'resolve_damage_allocation',
            powerName,
            landId,
            remainingDamage: dmg,
            remainingEffects: remaining,
          },
        };
      }
      case 'destroy': {
        const hasTarget =
          (step.target === 'explorer' && land.explorers.length > 0) ||
          (step.target === 'town' && land.towns.length > 0) ||
          (step.target === 'city' && land.cities.length > 0) ||
          (step.target === 'townOrExplorer' &&
            land.towns.length + land.explorers.length > 0) ||
          (step.target === 'anyInvader' &&
            land.cities.length + land.towns.length + land.explorers.length > 0);
        if (!hasTarget) break;

        if (step.target === 'explorer' || step.target === 'town' || step.target === 'city') {
          if (next.spirit.id === 'bringer') {
            for (let c = 0; c < step.count; c++) {
              next = convertDestroyToNightmare(next, landId, step.target).nextState;
            }
            break;
          }
          let destroyed = 0;
          let fearGain = 0;
          for (let c = 0; c < step.count; c++) {
            if (step.target === 'explorer' && land.explorers.length > 0) {
              land.explorers.pop();
              destroyed += 1;
            } else if (step.target === 'town' && land.towns.length > 0) {
              land.towns.pop();
              destroyed += 1;
              fearGain += 1;
            } else if (step.target === 'city' && land.cities.length > 0) {
              land.cities.pop();
              destroyed += 1;
              fearGain += 2;
            }
          }
          next = { ...next, lands };
          if (fearGain > 0) next = addFear(next, fearGain);
          if (destroyed > 0) {
            const nameMap = { explorer: '탐험가', town: '마을', city: '도시' };
            next = addLog(
              next,
              `${landLabel} 구역 ${nameMap[step.target]} ${destroyed}개 파괴!`,
              'good'
            );
            next = checkVictoryOrDefeat(next);
          }
        } else {
          return {
            ...next,
            pendingInteraction: {
              type: 'resolve_destroy_choice',
              powerName,
              landId,
              target: step.target,
              remainingCount: step.count,
              remainingEffects: remaining,
            },
          };
        }
        break;
      }
      case 'push':
      case 'gather': {
        const hasMovable =
          step.type === 'push'
            ? step.allowedTypes.some((t) => countPiecesOnLand(land, t) > 0)
            : land.adjacentIds.some((adjId) => {
                const adj = lands.find((x) => x.id === adjId);
                return adj && step.allowedTypes.some((t) => countPiecesOnLand(adj, t) > 0);
              });
        if (!hasMovable) break;
        return {
          ...next,
          pendingInteraction: {
            type: 'resolve_push_gather',
            mode: step.type,
            powerName,
            landId,
            allowedTypes: step.allowedTypes,
            remainingCount: step.maxCount,
            remainingEffects: remaining,
          },
        };
      }
      case 'conditionalIfDahanAtLeast': {
        if (land.dahan.length >= step.minDahan) {
          next = runEffectSteps(next, powerName, landId, step.thenEffects);
        }
        break;
      }
      case 'conditionalIfCoastal': {
        if (land.isCoastal) {
          next = runEffectSteps(next, powerName, landId, step.thenEffects);
        }
        break;
      }
      case 'conditionalIfBeastPresent': {
        if (land.beasts > 0) {
          next = runEffectSteps(next, powerName, landId, step.thenEffects);
        }
        break;
      }
      default:
        break;
    }
  }

  return checkVictoryOrDefeat(next);
}

export function countPiecesOnLand(land: LandState, type: PieceGroupType): number {
  if (type === 'explorer') return land.explorers.length;
  if (type === 'town') return land.towns.length;
  if (type === 'city') return land.cities.length;
  if (type === 'dahan') return land.dahan.length;
  return land[type];
}

// 피해 배분 상호작용 처리
export function applyDamageAllocation(
  state: GameState,
  targetType: 'explorer' | 'town' | 'city',
  applyAllRemaining = false
): GameState {
  if (state.pendingInteraction?.type !== 'resolve_damage_allocation') return state;
  const { powerName, landId, remainingDamage, remainingEffects } = state.pendingInteraction;

  const land = state.lands.find((l) => l.id === landId);
  if (!land) return state;

  const hpNeeded = targetType === 'explorer' ? 1 : targetType === 'town' ? 2 : 3;
  const pieceArr =
    targetType === 'explorer'
      ? land.explorers
      : targetType === 'town'
        ? land.towns
        : land.cities;
  if (pieceArr.length === 0) return state;

  const currentHpLeft = hpNeeded - pieceArr[0].damage;
  const dmgToDeal = applyAllRemaining
    ? Math.min(remainingDamage, currentHpLeft)
    : Math.min(remainingDamage, currentHpLeft);

  const { nextState, killed } = dealDamageToPiece(state, landId, targetType, dmgToDeal);
  const leftDmg = remainingDamage - dmgToDeal;

  const updatedLand = nextState.lands.find((l) => l.id === landId);
  const anyLeft =
    updatedLand &&
    updatedLand.explorers.length + updatedLand.towns.length + updatedLand.cities.length > 0;

  let next = addLog(
    nextState,
    `${formatLandRef(land)} 구역 ${targetType === 'explorer' ? '탐험가' : targetType === 'town' ? '마을' : '도시'}에게 피해 ${dmgToDeal}${killed ? ' → 파괴!' : ''}`,
    killed ? 'good' : 'info'
  );

  if (next.phase === 'game_over') return next;

  if (leftDmg <= 0 || !anyLeft) {
    next = { ...next, pendingInteraction: null };
    return runEffectSteps(next, powerName, landId, remainingEffects);
  }

  return {
    ...next,
    pendingInteraction: {
      ...state.pendingInteraction,
      remainingDamage: leftDmg,
    },
  };
}

export function finishDamageAllocation(state: GameState): GameState {
  if (state.pendingInteraction?.type !== 'resolve_damage_allocation') return state;
  const { powerName, landId, remainingEffects } = state.pendingInteraction;
  const next = { ...state, pendingInteraction: null };
  return runEffectSteps(next, powerName, landId, remainingEffects);
}

// 파괴(또는 익사) 대상 선택 처리
export function applyDestroyChoice(
  state: GameState,
  targetType: 'explorer' | 'town' | 'city'
): GameState {
  if (state.pendingInteraction?.type !== 'resolve_destroy_choice') return state;
  const { powerName, landId, remainingCount, remainingEffects, isDrown } =
    state.pendingInteraction;

  let next = state;
  if (isDrown) {
    const res = drownInvaderPiece(state, landId, targetType);
    if (!res.drowned) return state;
    next = res.nextState;
  } else if (state.spirit.id === 'bringer') {
    const res = convertDestroyToNightmare(state, landId, targetType);
    next = res.nextState;
  } else {
    const lands = cloneLands(state.lands);
    const land = lands.find((l) => l.id === landId);
    if (!land) return state;

    let fearGain = 0;
    if (targetType === 'explorer' && land.explorers.length > 0) land.explorers.pop();
    else if (targetType === 'town' && land.towns.length > 0) {
      land.towns.pop();
      fearGain = 1;
    } else if (targetType === 'city' && land.cities.length > 0) {
      land.cities.pop();
      fearGain = 2;
    } else return state;

    next = { ...state, lands };
    if (fearGain > 0) next = addFear(next, fearGain);
    next = checkVictoryOrDefeat(next);
  }

  if (next.phase === 'game_over') return next;

  const left = remainingCount - 1;
  if (left <= 0) {
    next = { ...next, pendingInteraction: null };
    return runEffectSteps(next, powerName, landId, remainingEffects);
  }
  return {
    ...next,
    pendingInteraction: { ...state.pendingInteraction, remainingCount: left },
  };
}

// 밀어내기 / 모으기 이동 실행 (otherLandId === -1이면 바다 정령 해안 구역에서 바다로 익사!)
export function movePiecePushGather(
  state: GameState,
  pieceType: PieceGroupType,
  otherLandId: number
): GameState {
  if (state.pendingInteraction?.type !== 'resolve_push_gather') return state;
  const { mode, powerName, landId, remainingCount, remainingEffects } =
    state.pendingInteraction;

  // 바다 정령(Ocean) 특수 규칙: 해안 구역에서 침략자를 바다로 밀어내면 즉시 익사 + 에너지 획득!
  if (
    mode === 'push' &&
    otherLandId === -1 &&
    (pieceType === 'explorer' || pieceType === 'town' || pieceType === 'city')
  ) {
    const hasOcean = state.spirits.some((sp) => sp.id === 'ocean');
    const center = state.lands.find((l) => l.id === landId);
    if (hasOcean && center?.isCoastal) {
      const res = drownInvaderPiece(state, landId, pieceType);
      if (!res.drowned) return state;
      let next = res.nextState;
      const left = remainingCount - 1;
      if (left <= 0) {
        next = { ...next, pendingInteraction: null };
        return runEffectSteps(next, powerName, landId, remainingEffects);
      }
      return {
        ...next,
        pendingInteraction: { ...state.pendingInteraction, remainingCount: left },
      };
    }
  }

  const lands = cloneLands(state.lands);
  const centerLand = lands.find((l) => l.id === landId);
  const otherLand = lands.find((l) => l.id === otherLandId);
  if (!centerLand || !otherLand || !centerLand.adjacentIds.includes(otherLandId)) return state;

  const from = mode === 'push' ? centerLand : otherLand;
  const to = mode === 'push' ? otherLand : centerLand;

  if (pieceType === 'explorer') {
    const p = from.explorers.pop();
    if (!p) return state;
    to.explorers.push(p);
  } else if (pieceType === 'town') {
    const p = from.towns.pop();
    if (!p) return state;
    to.towns.push(p);
  } else if (pieceType === 'city') {
    const p = from.cities.pop();
    if (!p) return state;
    to.cities.push(p);
  } else if (pieceType === 'dahan') {
    const p = from.dahan.pop();
    if (!p) return state;
    to.dahan.push(p);
  } else {
    if (from[pieceType] <= 0) return state;
    from[pieceType] -= 1;
    to[pieceType] += 1;
  }

  let thunderFollowed = false;
  // 천둥의 대변자 특수 규칙: 다한 이동 시 출발지에 있던 천둥의 대변자 현신 1개 동반 이동
  if (
    pieceType === 'dahan' &&
    state.spirits.some((sp) => sp.id === 'thunderspeaker') &&
    getSpiritPresence(from, 'thunderspeaker') > 0
  ) {
    from.presenceBySpirit.thunderspeaker = getSpiritPresence(from, 'thunderspeaker') - 1;
    to.presenceBySpirit.thunderspeaker = getSpiritPresence(to, 'thunderspeaker') + 1;
    syncLandTotalPresence(from);
    syncLandTotalPresence(to);
    thunderFollowed = true;
  }

  let next: GameState = { ...state, lands };
  next = addLog(
    next,
    `${formatLandRef(from)} → ${formatLandRef(to)} 구역으로 ${pieceTypeLabel(pieceType)} 1개 이동${thunderFollowed ? ' (천둥의 대변자 현신 1개 동행)' : ''}`,
    'info'
  );

  const left = remainingCount - 1;
  if (left <= 0) {
    next = { ...next, pendingInteraction: null };
    return runEffectSteps(next, powerName, landId, remainingEffects);
  }

  return {
    ...next,
    pendingInteraction: { ...state.pendingInteraction, remainingCount: left },
  };
}

export function finishPushGather(state: GameState): GameState {
  if (state.pendingInteraction?.type !== 'resolve_push_gather') return state;
  const { powerName, landId, remainingEffects } = state.pendingInteraction;
  const next = { ...state, pendingInteraction: null };
  return runEffectSteps(next, powerName, landId, remainingEffects);
}

function pieceTypeLabel(t: PieceGroupType): string {
  switch (t) {
    case 'explorer':
      return '탐험가';
    case 'town':
      return '마을';
    case 'city':
      return '도시';
    case 'dahan':
      return '다한';
    case 'beasts':
      return '야수';
    case 'wilds':
      return '덤불';
    case 'disease':
      return '질병';
    case 'strife':
      return '투쟁';
  }
}

// ================= 3. 침략자 단계 & 단계 전진 =================

export function finishFastPowers(state: GameState): GameState {
  if (state.phase !== 'fast_powers') return state;
  if (state.isBlightedIsland) {
    return { ...state, phase: 'invader_blighted' };
  }
  return enterEventOrFearOrRavage(state);
}

function enterEventOrFearOrRavage(state: GameState): GameState {
  if (state.useBranchAndClaw && state.eventDeck.length > 0) {
    if (state.turn === 1) {
      const [discarded, ...rest] = state.eventDeck;
      const next = {
        ...state,
        eventDeck: rest,
        eventDiscard: [...state.eventDiscard, discarded],
      };
      const logged = addLog(
        next,
        `1턴 사건 규칙(가지와 발톱): 1턴 첫 침략자 단계에는 사건 카드 [${discarded.name}]를 해결하지 않고 버립니다.`,
        'rule'
      );
      return enterFearOrRavage(logged);
    }
    const [card, ...rest] = state.eventDeck;
    const deck = rest.length === 0 ? shuffle([...state.eventDiscard, card]) : rest;
    return {
      ...state,
      phase: 'invader_event',
      eventDeck: deck,
      eventDiscard: rest.length === 0 ? [] : [...state.eventDiscard, card],
      pendingInteraction: {
        type: 'resolve_event_card',
        eventCard: card,
        step: 'choice',
      },
    };
  }
  return enterFearOrRavage(state);
}

function enterFearOrRavage(state: GameState): GameState {
  if (state.earnedFearCards.length > 0) {
    return { ...state, phase: 'invader_fear', pendingInteraction: null };
  }
  return { ...state, phase: 'invader_ravage', pendingInteraction: null };
}

export function resolveBlightedIslandStep(state: GameState): GameState {
  if (state.phase !== 'invader_blighted') return state;
  const { nextState, summary } = state.blightCard.onTurnBlightedEffect(state);
  let next = addLog(syncActiveSpirit(nextState), summary, 'danger');
  next = checkVictoryOrDefeat(next);
  if (next.phase === 'game_over') return next;
  return enterEventOrFearOrRavage(next);
}

export function resolveEventChoice(state: GameState, choiceId: string): GameState {
  if (state.phase !== 'invader_event' || state.pendingInteraction?.type !== 'resolve_event_card') {
    return state;
  }
  const { eventCard, step } = state.pendingInteraction;
  if (step !== 'choice') return state;
  const choice = eventCard.choices.find((c) => c.id === choiceId);
  if (!choice || !choice.canAfford(state)) return state;

  const { nextState, summary } = choice.apply(state);
  let next = addLog(syncActiveSpirit(nextState), `[사건: ${eventCard.name}] ${summary}`, 'info');
  next = checkVictoryOrDefeat(next);
  if (next.phase === 'game_over') return next;

  return {
    ...next,
    pendingInteraction: {
      type: 'resolve_event_card',
      eventCard,
      step: 'token',
    },
  };
}

export function advanceEventCardStep(state: GameState): GameState {
  if (state.phase !== 'invader_event' || state.pendingInteraction?.type !== 'resolve_event_card') {
    return state;
  }
  const { eventCard, step } = state.pendingInteraction;

  if (step === 'token') {
    const { nextState, summary } = eventCard.applyTokenEffect(state);
    let next = addLog(syncActiveSpirit(nextState), `[사건 토큰 효과] ${summary}`, 'info');
    next = checkVictoryOrDefeat(next);
    if (next.phase === 'game_over') return next;
    return {
      ...next,
      pendingInteraction: {
        type: 'resolve_event_card',
        eventCard,
        step: 'dahan',
      },
    };
  }

  if (step === 'dahan') {
    const { nextState, summary } = eventCard.applyDahanEffect(state);
    let next = addLog(syncActiveSpirit(nextState), `[사건 다한 효과] ${summary}`, 'info');
    next = checkVictoryOrDefeat(next);
    if (next.phase === 'game_over') return next;
    return enterFearOrRavage({ ...next, pendingInteraction: null });
  }

  return state;
}

export function resolveNextFearCard(state: GameState): GameState {
  if (state.phase !== 'invader_fear') return state;
  if (state.earnedFearCards.length === 0) {
    return { ...state, phase: 'invader_ravage' };
  }

  const [card, ...rest] = state.earnedFearCards;
  const { nextState, summary } = card.resolve(state.terrorLevel, {
    ...state,
    earnedFearCards: rest,
  });

  let next = addLog(
    nextState,
    `[공포 카드: ${card.name} (레벨 ${state.terrorLevel})] ${summary}`,
    'good'
  );
  next = checkVictoryOrDefeat(next);
  if (next.phase === 'game_over') return next;

  if (rest.length === 0) {
    return { ...next, phase: 'invader_ravage' };
  }
  return next;
}

// 3-4. 약탈 (Ravage) 실행
export function resolveRavagePhase(state: GameState): GameState {
  if (state.phase !== 'invader_ravage') return state;

  if (!state.ravageSlot) {
    const next = addLog(state, '약탈 칸에 카드가 없어 약탈 단계를 건너뜁니다.', 'info');
    return { ...next, phase: 'invader_build' };
  }

  let next = { ...state };
  const targetLands = next.lands.filter((l) => matchesInvaderCard(l, next.ravageSlot!));

  for (const lSnapshot of targetLands) {
    if (next.phase === 'game_over') return next;
    const lands = cloneLands(next.lands);
    const land = lands.find((x) => x.id === lSnapshot.id);
    if (!land) continue;

    if (land.skipInvaderActions) {
      next = addLog(next, `${formatLandRef(land)} 구역은 능력 효과로 약탈을 건너뛰었습니다.`, 'good');
      continue;
    }

    const totalInv = land.explorers.length + land.towns.length + land.cities.length;
    if (totalInv === 0) continue;

    const attackers: number[] = [
      ...land.cities.map(() => 3),
      ...land.towns.map(() => 2),
      ...land.explorers.map(() => 1),
    ];
    let strifeUsed = 0;
    while (land.strife > 0 && attackers.length > 0) {
      attackers.shift();
      land.strife -= 1;
      strifeUsed += 1;
    }

    const rawAttack = attackers.reduce((a, b) => a + b, 0);
    const defend = getEffectiveDefend(land, next.spirits);
    const netDamage = Math.max(0, rawAttack - defend);

    // 만연하는 푸른 수풀(Green) 특수 규칙: 성지가 있으면 현신 1개 희생하여 위험한 약탈 건너뛰기
    const greenSp = next.spirits.find((sp) => sp.id === 'green');
    if (
      greenSp &&
      greenSp.preventRavageBuildWithGreenSacrifice !== false &&
      isSacredSite(land, 'green') &&
      netDamage >= 2
    ) {
      land.presenceBySpirit.green = getSpiritPresence(land, 'green') - 1;
      syncLandTotalPresence(land);
      next = addLog(
        { ...next, lands },
        `[숨 막히는 수풀] ${formatLandRef(land)}의 수풀 현신 1개를 희생하여 약탈(예상 피해 ${netDamage})을 완전히 무효화했습니다!`,
        'good'
      );
      continue;
    }

    let dahanLost = 0;
    let dmgLeftForDahan = netDamage;
    const survivingDahan = [];
    for (const d of land.dahan) {
      if (dmgLeftForDahan > 0) {
        const take = Math.min(2 - d.damage, dmgLeftForDahan);
        dmgLeftForDahan -= take;
        if (d.damage + take >= 2) {
          dahanLost += 1;
        } else {
          survivingDahan.push({ ...d, damage: d.damage + take });
        }
      } else {
        survivingDahan.push(d);
      }
    }
    land.dahan = survivingDahan;

    let counterDmg = survivingDahan.length * 2;
    let counterKills = 0;
    let fearFromCounter = 0;

    while (counterDmg > 0) {
      if (land.cities.length > 0 && counterDmg >= 3 - land.cities[0].damage) {
        const need = 3 - land.cities[0].damage;
        counterDmg -= need;
        land.cities.shift();
        counterKills += 1;
        fearFromCounter += 2;
      } else if (land.towns.length > 0 && counterDmg >= 2 - land.towns[0].damage) {
        const need = 2 - land.towns[0].damage;
        counterDmg -= need;
        land.towns.shift();
        counterKills += 1;
        fearFromCounter += 1;
      } else if (land.explorers.length > 0 && counterDmg >= 1 - land.explorers[0].damage) {
        const need = 1 - land.explorers[0].damage;
        counterDmg -= need;
        land.explorers.shift();
        counterKills += 1;
      } else if (land.cities.length > 0) {
        land.cities[0].damage += counterDmg;
        counterDmg = 0;
      } else if (land.towns.length > 0) {
        land.towns[0].damage += counterDmg;
        counterDmg = 0;
      } else {
        counterDmg = 0;
      }
    }

    next = { ...next, lands };
    if (fearFromCounter > 0) next = addFear(next, fearFromCounter);

    const detail = [
      `공격력 ${rawAttack}${strifeUsed > 0 ? `(투쟁 ${strifeUsed}개로 약화)` : ''} vs 방어 ${defend} → 실피해 ${netDamage}`,
      dahanLost > 0 ? `다한 ${dahanLost}명 희생` : null,
      survivingDahan.length > 0
        ? `다한 ${survivingDahan.length}명 반격(피해 ${survivingDahan.length * 2}, 처치 ${counterKills}체)`
        : null,
    ]
      .filter(Boolean)
      .join(' | ');

    next = addLog(
      next,
      `[약탈] ${formatLandRef(land)} ${TERRAIN_META[land.terrain].label}: ${detail}`,
      netDamage >= 2 ? 'warn' : 'info'
    );

    if (netDamage >= 2) {
      next = applyBlightToLand(next, land.id);
    }

    // 천둥의 대변자(Thunderspeaker) 특수 규칙: 약탈로 다한이 파괴되면 사거리 1 이내의 현신 파괴
    if (dahanLost > 0 && next.spirits.some((sp) => sp.id === 'thunderspeaker')) {
      const tLands = cloneLands(next.lands);
      const centerT = tLands.find((x) => x.id === land.id);
      if (centerT) {
        let toDestroy = dahanLost;
        const candidates = [
          centerT,
          ...tLands.filter((adj) => centerT.adjacentIds.includes(adj.id)),
        ];
        let destroyedCnt = 0;
        for (const cand of candidates) {
          if (toDestroy <= 0) break;
          const has = getSpiritPresence(cand, 'thunderspeaker');
          if (has > 0) {
            const take = Math.min(has, toDestroy);
            cand.presenceBySpirit.thunderspeaker = has - take;
            syncLandTotalPresence(cand);
            toDestroy -= take;
            destroyedCnt += take;
          }
        }
        if (destroyedCnt > 0) {
          next = addLog(
            { ...next, lands: tLands },
            `[승리를 향한 맹세] ${formatLandRef(land)}에서 다한 ${dahanLost}명이 희생되어 천둥의 대변자 현신 ${destroyedCnt}개가 함께 파괴되었습니다.`,
            'danger'
          );
        }
      }
    }

    next = checkVictoryOrDefeat(next);
  }

  if (next.phase === 'game_over') return next;
  return { ...next, phase: 'invader_build' };
}

// 3-5. 건설 (Build) 실행
export function resolveBuildPhase(state: GameState): GameState {
  if (state.phase !== 'invader_build') return state;

  if (!state.buildSlot) {
    const next = addLog(state, '건설 칸에 카드가 없어 건설 단계를 건너뜁니다.', 'info');
    return { ...next, phase: 'invader_explore' };
  }

  const lands = cloneLands(state.lands);
  const builtLogs: string[] = [];

  for (const land of lands) {
    if (!matchesInvaderCard(land, state.buildSlot)) continue;
    if (land.skipInvaderActions || land.skipBuildThisTurn) {
      builtLogs.push(`${formatLandRef(land)}(능력으로 건설 차단)`);
      continue;
    }

    const totalInv = land.explorers.length + land.towns.length + land.cities.length;
    if (totalInv === 0) continue;

    // 만연하는 푸른 수풀(Green) 특수 규칙: 성지가 있으면 현신 1개 희생하여 건설 건너뛰기
    const greenSp = state.spirits.find((sp) => sp.id === 'green');
    if (
      greenSp &&
      greenSp.preventRavageBuildWithGreenSacrifice !== false &&
      isSacredSite(land, 'green')
    ) {
      land.presenceBySpirit.green = getSpiritPresence(land, 'green') - 1;
      syncLandTotalPresence(land);
      builtLogs.push(`${formatLandRef(land)}(숨 막히는 수풀 현신 희생으로 건설 저지!)`);
      continue;
    }

    if (land.disease > 0) {
      land.disease -= 1;
      builtLogs.push(`${formatLandRef(land)}(질병 토큰이 건설 저지 및 제거!)`);
      continue;
    }

    if (land.towns.length > land.cities.length) {
      land.cities.push({ id: nextPieceId('city'), type: 'city', damage: 0 });
      builtLogs.push(`${formatLandRef(land)}(도시 건설)`);
    } else {
      land.towns.push({ id: nextPieceId('town'), type: 'town', damage: 0 });
      builtLogs.push(`${formatLandRef(land)}(마을 건설)`);
    }
  }

  let next: GameState = { ...state, lands, phase: 'invader_explore' };
  next = addLog(
    next,
    `[건설 · ${state.buildSlot.label}] ${builtLogs.length > 0 ? builtLogs.join(', ') : '건설 조건을 만족한 구역 없음'}`,
    builtLogs.length > 0 ? 'warn' : 'info'
  );
  return next;
}

// 3-6. 탐험 (Explore) 실행
export function resolveExplorePhase(state: GameState): GameState {
  if (state.phase !== 'invader_explore') return state;

  const invaderDeck = [...state.invaderDeck];
  const card = invaderDeck.shift();
  if (!card) {
    return {
      ...state,
      phase: 'game_over',
      gameResult: {
        status: 'defeat',
        reason: '침략자 덱의 모든 카드가 소진되도록 침략자를 물리치지 못했습니다.',
      },
    };
  }

  const lands = cloneLands(state.lands);
  const exploreLogs: string[] = [];

  for (const land of lands) {
    if (!matchesInvaderCard(land, card)) continue;
    if (land.skipInvaderActions) {
      exploreLogs.push(`${formatLandRef(land)}(능력으로 탐험 차단)`);
      continue;
    }

    const hasSource =
      land.isCoastal ||
      land.towns.length > 0 ||
      land.cities.length > 0 ||
      land.adjacentIds.some((adjId) => {
        const adj = lands.find((x) => x.id === adjId);
        return adj && (adj.towns.length > 0 || adj.cities.length > 0);
      });

    if (!hasSource) continue;

    if (land.wilds > 0) {
      land.wilds -= 1;
      exploreLogs.push(`${formatLandRef(land)}(덤불 토큰이 탐험 저지 및 제거!)`);
      continue;
    }

    land.explorers.push({ id: nextPieceId('exp'), type: 'explorer', damage: 0 });
    exploreLogs.push(`${formatLandRef(land)}(탐험가 +1)`);
  }

  let next: GameState = {
    ...state,
    lands,
    invaderDeck,
    exploreSlot: card,
    phase: 'invader_advance',
  };
  next = addLog(
    next,
    `[탐험 · ${card.label}] ${exploreLogs.length > 0 ? exploreLogs.join(', ') : '탐험 경로 없음'}`,
    'info'
  );
  return next;
}

// 3-7. 침략자 카드 전진
export function resolveInvaderAdvance(state: GameState): GameState {
  if (state.phase !== 'invader_advance') return state;

  const firstSlowIdx = state.spirits.findIndex((sp) => sp.pendingSlowCardIds.length > 0);
  let next = syncActiveSpirit({
    ...state,
    ravageSlot: state.buildSlot,
    buildSlot: state.exploreSlot,
    exploreSlot: null,
    phase: 'slow_powers',
    activeSpiritIndex: firstSlowIdx >= 0 ? firstSlowIdx : 0,
  });
  next = addLog(
    next,
    '침략자 카드 전진: 건설→약탈, 탐험→건설 칸으로 이동했습니다. 이제 느린 능력 단계입니다.',
    'rule'
  );
  return next;
}

// ================= 4. 느린 능력 종료 -> 5. 시간 흐름 =================

export function finishSlowPowers(state: GameState): GameState {
  if (state.phase !== 'slow_powers') return state;
  return { ...state, phase: 'time_passes' };
}

export function resolveTimePasses(state: GameState): GameState {
  if (state.phase !== 'time_passes') return state;

  const lands = cloneLands(state.lands);
  lands.forEach((l) => {
    l.defend = 0;
    l.skipInvaderActions = false;
    l.skipBuildThisTurn = false;
    l.explorers.forEach((p) => (p.damage = 0));
    l.towns.forEach((p) => (p.damage = 0));
    l.cities.forEach((p) => (p.damage = 0));
    l.dahan.forEach((d) => (d.damage = 0));
  });

  const spirits: SpiritRuntimeState[] = state.spirits.map((sp) => ({
    ...sp,
    discardCardIds: [...sp.discardCardIds, ...sp.playedCardIds],
    playedCardIds: [],
    pendingFastCardIds: [],
    pendingSlowCardIds: [],
    usedInnateIds: [],
    extraFastAllowance: 0,
    extraCardPlayBonus: 0,
    madeFastCardIds: [],
    bonusElements: {},
    convertedPresenceToBeastThisTurn: false,
    growthCompleted: false,
    selectedGrowthId: null,
  }));

  const nextTurn = state.turn + 1;
  let next = syncActiveSpirit({
    ...state,
    turn: nextTurn,
    phase: 'spirit_growth',
    lands,
    spirits,
    activeSpiritIndex: 0,
    pendingGrowthActions: [],
    pendingInteraction: null,
  });

  next = addLog(
    next,
    `--- ${state.turn}턴 종료 (시간 흐름: 피해/방어 초기화, 사용 카드 정리) → ${nextTurn}턴 시작 ---`,
    'rule'
  );
  return checkVictoryOrDefeat(next);
}

// 학습용 단계 안내 가이드 생성기
export function getPhaseGuide(
  phase: GamePhase,
  useBranchAndClaw: boolean,
  activeSpiritName?: string,
  isTwoHanded = false
): {
  title: string;
  whatToDo: string;
  boardgameRuleTip: string;
} {
  const spiritPrefix = isTwoHanded && activeSpiritName ? `[${activeSpiritName}] ` : '';
  switch (phase) {
    case 'spirit_growth':
      return {
        title: '1-1. 정령 단계 — 성장 (Growth)',
        whatToDo: `${spiritPrefix}성장 옵션 3개 중 1개를 골라 실행하세요.${isTwoHanded ? ' (정령 둘 다 성장을 마쳐야 다음 단계로 넘어갑니다)' : ''}`,
        boardgameRuleTip:
          '실제 보드게임에서는 매 턴 시작 시 성장 1개를 골라 현신을 보드 위에 놓거나(트랙 숫자/원소 해금), 버린 카드를 되찾고 새 능력 카드를 뽑습니다.',
      };
    case 'spirit_energy':
      return {
        title: '1-2. 정령 단계 — 에너지 획득',
        whatToDo: isTwoHanded
          ? '두 정령의 에너지 트랙 수입을 받고 카드 선택으로 넘어가세요.'
          : '[에너지 획득 → 카드 선택]을 눌러 이번 턴 수입을 받으세요.',
        boardgameRuleTip:
          '상단 현신 트랙에서 현신이 빠져나가 드러난 숫자 중 가장 큰 값을 얻습니다.',
      };
    case 'spirit_cards':
      return {
        title: '1-3. 정령 단계 — 능력 카드 선택',
        whatToDo: isTwoHanded
          ? '정령 스위처로 두 정령을 오가며 이번 턴 낼 카드를 고른 뒤 [카드 사용 확정]을 누르세요.'
          : '이번 턴 사용할 카드를 고른 뒤 [카드 사용 확정]을 누르세요.',
        boardgameRuleTip:
          '하단 카드 사용 트랙의 숫자만큼만 낼 수 있으며, 선택한 카드들의 원소가 모여 타고난 능력을 해금합니다!',
      };
    case 'fast_powers':
      return {
        title: '2. 빠른 능력 단계 (🕊️)',
        whatToDo: '빠른 능력과 해금된 빠른 타고난 능력을 원하는 순서로 발동한 뒤 [침략자 단계로]를 누르세요.',
        boardgameRuleTip:
          '침략자가 행동하기 전에 먼저 터지는 능력입니다. 방어, 약탈/건설 방해, 침략자 밀어내기에 쓰입니다.',
      };
    case 'invader_blighted':
      return {
        title: '3-1. 침략자 단계 — 황폐한 섬 효과',
        whatToDo: '역병 카드의 패널티 효과를 확인하고 실행하세요.',
        boardgameRuleTip: '건강한 섬의 황폐가 모두 떨어져 역병 카드가 뒤집혔다면 매 턴 패널티가 발동합니다.',
      };
    case 'invader_event':
      return {
        title: '3-2. 침략자 단계 — 사건 카드 (가지와 발톱)',
        whatToDo: '사건 카드의 선택지 → 토큰 효과 → 다한 효과를 순서대로 해결하세요.',
        boardgameRuleTip: useBranchAndClaw
          ? '1턴은 생략하고 2턴부터 매 턴 사건 카드 1장을 뽑아 예측할 수 없는 변수를 처리합니다.'
          : '사건 카드 단계입니다.',
      };
    case 'invader_fear':
      return {
        title: '3-3. 침략자 단계 — 공포 카드 해결',
        whatToDo: '획득한 공포 카드를 현재 공포 레벨에 맞춰 해결하세요.',
        boardgameRuleTip:
          '공포 카드가 쌓여 공포 레벨(1→2→3)이 오를수록 승리 조건이 쉬워지며, 공포 카드 효과도 강해집니다.',
      };
    case 'invader_ravage':
      return {
        title: '3-4. 침략자 단계 — 약탈 (Ravage)',
        whatToDo: '[약탈 실행]을 눌러 약탈 칸 지형에서 벌어지는 전투를 확인하세요.',
        boardgameRuleTip:
          '탐험가(1)+마을(2)+도시(3) 공격력에서 방어를 뺀 피해가 2 이상이면 황폐가 놓이고, 살아남은 다한은 1명당 피해 2로 반격합니다.',
      };
    case 'invader_build':
      return {
        title: '3-5. 침략자 단계 — 건설 (Build)',
        whatToDo: '[건설 실행]을 눌러 건설 칸 지형에 마을/도시가 세워지는 것을 확인하세요.',
        boardgameRuleTip:
          '침략자가 1명이라도 있으면 건물을 짓습니다. 질병 토큰이 있으면 건설 대신 질병 토큰이 제거됩니다!',
      };
    case 'invader_explore':
      return {
        title: '3-6. 침략자 단계 — 탐험 (Explore)',
        whatToDo: '[탐험 실행]을 눌러 새 침략자 카드를 뽑고 탐험가가 상륙하는 것을 확인하세요.',
        boardgameRuleTip:
          '해안가이거나 건물이 있거나 건물에 인접한 구역에만 탐험가가 들어옵니다. 덤불 토큰이 있으면 탐험 대신 덤불이 제거됩니다!',
      };
    case 'invader_advance':
      return {
        title: '3-7. 침략자 단계 — 카드 밀기',
        whatToDo: '[카드 전진 → 느린 능력]을 누르면 탐험 지역이 다음 턴 건설 지역이 됩니다.',
        boardgameRuleTip:
          '이번 턴 탐험한 땅은 다음 턴에 건설하고, 그 다음 턴에 약탈합니다.',
      };
    case 'slow_powers':
      return {
        title: '4. 느린 능력 단계 (🐢)',
        whatToDo: '남은 느린 능력과 느린 타고난 능력을 실행하고 [시간 흐름]을 누르세요.',
        boardgameRuleTip: '느린 능력은 침략자 행동이 끝난 뒤에 발동합니다.',
      };
    case 'time_passes':
      return {
        title: '5. 시간 흐름 (Time Passes)',
        whatToDo: '[다음 턴 시작]을 누르면 피해/방어가 초기화되고 사용한 카드가 버린 더미로 갑니다.',
        boardgameRuleTip: '한 턴 동안 쌓았던 모든 피해와 방어는 턴이 끝나면 사라집니다.',
      };
    case 'game_over':
      return {
        title: '게임 종료',
        whatToDo: '승리 또는 패배 결과를 확인하고 새 게임을 시작할 수 있습니다.',
        boardgameRuleTip: '다시 플레이하면서 다른 정령 조합이나 보드도 체험해 보세요!',
      };
  }
}
