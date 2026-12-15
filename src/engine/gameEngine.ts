import { ADVERSARIES, getAdversaryDifficulty } from '../data/adversaries';
import { BOARDS, TERRAIN_META, buildIslandLands } from '../data/boards';
import { MAJOR_CARD_IDS, MINOR_CARD_IDS, POWER_CARDS } from '../data/cards';
import {
  BLIGHT_CARDS,
  EVENT_CARDS,
  FEAR_CARDS,
  attachStrifeToLandPiece,
  createFearDeck,
  createInvaderDeck,
  getFearDeckTiers,
  nextPieceId,
  shuffle,
} from '../data/decks';
import { SPIRITS } from '../data/spirits';
import type {
  AdversaryId,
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
  getSpiritTotalBoardPresence,
  getTotalFastConversionAllowance,
  getUnlockedInnateThresholds,
  getValidTargetLandIds,
  isSacredSite,
  matchesInvaderCard,
  meetsElementThreshold,
  syncLandStrifeCount,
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
    growthPicksRemaining: spiritDef.growthPickCount ?? 1,
    pickedGrowthOptionIds: [],
    oceanPresenceByBoard: spiritId === 'ocean' ? {} : undefined,
    drownHealthPool: spiritId === 'ocean' ? 0 : undefined,
  };
}

// 지정 보드에 정령별 초기 현신 배치
function placeInitialPresenceForSpirit(
  lands: LandState[],
  targetBoardId: BoardId,
  spiritState: SpiritRuntimeState,
  useBranchAndClaw: boolean
): void {
  const spiritId = spiritState.id;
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
    // 원작 룰: 바다(Ocean) 공간에 현신 1개 + 1번 해안 구역에 현신 1개
    const coastalLands = boardLands.filter((l) => l.isCoastal);
    addPres(coastalLands[0] ?? boardLands[0], 1);
    spiritState.oceanPresenceByBoard = {
      ...(spiritState.oceanPresenceByBoard ?? {}),
      [targetBoardId]: (spiritState.oceanPresenceByBoard?.[targetBoardId] ?? 0) + 1,
    };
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

  const [tier1, tier2] = getFearDeckTiers(state.adversaryId, state.adversaryLevel);
  let terrorLevel: 1 | 2 | 3 = 1;
  if (fearCardsDrawnCount >= tier1 + tier2) terrorLevel = 3;
  else if (fearCardsDrawnCount >= tier1) terrorLevel = 2;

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

// 황폐 추가 (현신 파괴 + 원작 연쇄 구역 직접 선택 포함)
export function applyBlightToLand(
  state: GameState,
  landId: number,
  options: {
    depth?: number;
    autoCascade?: boolean;
    resumeRavage?: {
      queue: number[];
      currentLandId: number;
      dahanLostOnCurrent: number;
      remainingCounterDmg: number;
    };
  } = {}
): GameState {
  const depth = options.depth ?? 0;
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
        pendingInteraction: null,
        gameResult: {
          status: 'defeat',
          reason: '황폐한 섬의 황폐 토큰마저 모두 소진되어 섬이 완전히 파괴되었습니다.',
        },
      };
    }
  }

  nextState = checkVictoryOrDefeat(nextState);
  if (nextState.phase === 'game_over') return nextState;

  // 이미 황폐가 있던 구역이면 연쇄(Cascade) 발생 — 원작 룰상 플레이어가 인접 구역 직접 선택!
  if (hadBlightBefore && depth < 6 && land.adjacentIds.length > 0) {
    if (options.autoCascade || land.adjacentIds.length === 1) {
      const adjTarget =
        lands.find((l) => land.adjacentIds.includes(l.id) && l.blight === 0) ??
        lands.find((l) => land.adjacentIds.includes(l.id));
      if (adjTarget) {
        nextState = addLog(
          nextState,
          `황폐 연쇄(Cascade)! ${formatLandRef(land)}의 황폐가 인접한 ${formatLandRef(adjTarget)} 구역으로 번집니다.`,
          'danger'
        );
        return applyBlightToLand(nextState, adjTarget.id, {
          depth: depth + 1,
          autoCascade: options.autoCascade,
          resumeRavage: options.resumeRavage,
        });
      }
    } else {
      return {
        ...nextState,
        pendingInteraction: {
          type: 'select_blight_cascade',
          fromLandId: land.id,
          validLandIds: [...land.adjacentIds],
          depth,
          resumeRavage: options.resumeRavage,
        },
      };
    }
  }

  return nextState;
}

export function selectBlightCascadeLand(state: GameState, targetLandId: number): GameState {
  if (state.pendingInteraction?.type !== 'select_blight_cascade') return state;
  const { fromLandId, validLandIds, depth, resumeRavage } = state.pendingInteraction;
  if (!validLandIds.includes(targetLandId)) return state;

  const fromLand = state.lands.find((l) => l.id === fromLandId);
  const toLand = state.lands.find((l) => l.id === targetLandId);
  let next: GameState = { ...state, pendingInteraction: null };
  next = addLog(
    next,
    `황폐 연쇄(Cascade): ${fromLand ? formatLandRef(fromLand) : fromLandId} → ${toLand ? formatLandRef(toLand) : targetLandId} 구역을 선택했습니다.`,
    'danger'
  );

  next = applyBlightToLand(next, targetLandId, {
    depth: depth + 1,
    resumeRavage,
  });

  if (next.phase === 'game_over' || next.pendingInteraction) {
    return next;
  }

  if (resumeRavage) {
    const afterBlight = finishRavageLandAfterBlight(
      next,
      resumeRavage.currentLandId,
      resumeRavage.dahanLostOnCurrent,
      resumeRavage.remainingCounterDmg,
      resumeRavage.queue
    );
    if (afterBlight.phase === 'game_over' || afterBlight.pendingInteraction) {
      return afterBlight;
    }
    return processRavageQueue(afterBlight, resumeRavage.queue);
  }
  return next;
}

// 승리 / 패배 조건 점검
export function checkVictoryOrDefeat(state: GameState): GameState {
  if (state.phase === 'game_over') return state;

  // 참여 중인 정령 중 어느 한 정령이라도 보드 위(육지+바다) 현신이 0개가 되면 패배
  for (const sp of state.spirits) {
    const myPresence = getSpiritTotalBoardPresence(state.lands, sp);
    if (myPresence === 0) {
      return {
        ...state,
        phase: 'game_over',
        pendingInteraction: null,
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

// 초기 게임 생성 (1정령 솔로 또는 2정령 투핸드 · 보드 A~D · 적대국 지원)
export function createInitialGameState(
  spiritId: SpiritId,
  boardId: BoardId,
  useBranchAndClaw: boolean,
  secondSpiritId?: SpiritId,
  secondBoardId?: BoardId,
  adversaryId: AdversaryId = 'none',
  adversaryLevel = 0
): GameState {
  const advDef = ADVERSARIES[adversaryId] ?? ADVERSARIES.none;
  const clampedLevel = Math.max(0, Math.min(advDef.maxLevel, adversaryLevel));
  const difficulty = getAdversaryDifficulty(adversaryId, clampedLevel);

  const isTwoHanded = Boolean(secondSpiritId && secondSpiritId !== spiritId);
  const resolvedSecondBoard: BoardId =
    secondBoardId && secondBoardId !== boardId
      ? secondBoardId
      : boardId === 'B'
        ? 'A'
        : 'B';
  const boardIds: BoardId[] = isTwoHanded ? [boardId, resolvedSecondBoard] : [boardId];
  const lands = buildIslandLands(boardIds, useBranchAndClaw);

  // 적대국 초기 보드 추가 배치
  if (adversaryId === 'prussia' && clampedLevel >= 1) {
    for (const bid of boardIds) {
      const land3 = lands.find((l) => l.boardId === bid && l.localNumber === 3);
      if (land3) land3.towns.push({ id: nextPieceId('town'), type: 'town', damage: 0 });
    }
  } else if (adversaryId === 'sweden' && clampedLevel >= 2) {
    for (const bid of boardIds) {
      const land4 = lands.find((l) => l.boardId === bid && l.localNumber === 4);
      const land8 = lands.find((l) => l.boardId === bid && l.localNumber === 8);
      if (land4) land4.cities.push({ id: nextPieceId('city'), type: 'city', damage: 0 });
      if (land8) land8.towns.push({ id: nextPieceId('town'), type: 'town', damage: 0 });
    }
  }

  const spirits: SpiritRuntimeState[] = isTwoHanded
    ? [createSpiritRuntime(spiritId), createSpiritRuntime(secondSpiritId!)]
    : [createSpiritRuntime(spiritId)];

  // 정령별 초기 현신 배치
  if (isTwoHanded) {
    placeInitialPresenceForSpirit(lands, boardIds[0], spirits[0], useBranchAndClaw);
    placeInitialPresenceForSpirit(lands, boardIds[1], spirits[1], useBranchAndClaw);
  } else {
    placeInitialPresenceForSpirit(lands, boardId, spirits[0], useBranchAndClaw);
  }

  const invaderDeck = createInvaderDeck(adversaryId, clampedLevel);
  const fearDeck = createFearDeck(adversaryId, clampedLevel);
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
    adversaryId,
    adversaryLevel: clampedLevel,
    difficulty,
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
  const advTag =
    adversaryId !== 'none' ? ` · 적대국: ${advDef.name} Lv.${clampedLevel}(난이도 ${difficulty})` : '';

  state = addLog(
    state,
    `${titleText}${useBranchAndClaw ? ' (가지와 발톱)' : ''}${advTag}`,
    'rule',
    initialExploreCard
      ? `초기 탐험 카드 [${initialExploreCard.label}] → ${exploreLogs.join(', ')}에 탐험가가 배치되고 건설 칸으로 이동했습니다.`
      : undefined
  );

  return state;
}

// ================= 1. 정령 단계: 성장 =================

export function selectGrowthOption(state: GameState, growthId: string): GameState {
  if (state.phase !== 'spirit_growth' || state.spirit.selectedGrowthId || state.pendingInteraction) {
    return state;
  }
  const spiritDef = SPIRITS[state.spirit.id];
  const option = spiritDef.growthOptions.find((g) => g.id === growthId);
  if (!option) return state;

  // 수호자(Keeper) 복수 선택: 이미 고른 옵션 재선택 금지 & 최소 비용 검사
  if (state.spirit.pickedGrowthOptionIds?.includes(growthId)) {
    return addLog(state, '같은 턴에 동일한 성장 옵션을 두 번 고를 수 없습니다.', 'warn');
  }
  if (option.minEnergyCost && state.spirit.energy < option.minEnergyCost) {
    return addLog(state, `에너지가 부족합니다. (필요: ${option.minEnergyCost}, 보유: ${state.spirit.energy})`, 'warn');
  }

  let next = addLog(
    state,
    `[${spiritDef.name}] 성장 선택: ${option.title}`,
    'info',
    option.description
  );
  next = updateSpiritAt(next, next.activeSpiritIndex, (sp) => ({
    ...sp,
    selectedGrowthId: growthId,
    pickedGrowthOptionIds: [...(sp.pickedGrowthOptionIds ?? []), growthId],
  }));
  next = {
    ...next,
    pendingGrowthActions: [...option.actions],
  };
  return processNextGrowthAction(next);
}

export function processNextGrowthAction(state: GameState): GameState {
  if (state.pendingGrowthActions.length === 0) {
    const remainingPicks = (state.spirit.growthPicksRemaining ?? 1) - 1;
    // 금지된 야생의 수호자 등 4개 중 2개를 고르는 정령: 첫 번째 선택 완료 후 두 번째 선택 대기
    if (remainingPicks > 0) {
      let next = updateSpiritAt(state, state.activeSpiritIndex, (sp) => ({
        ...sp,
        growthPicksRemaining: remainingPicks,
        selectedGrowthId: null,
      }));
      next = { ...next, pendingInteraction: null };
      next = addLog(
        next,
        `[${SPIRITS[next.spirit.id].name}] 첫 번째 성장 완료! 남은 성장 옵션 중 1개를 추가로 선택하세요.`,
        'rule'
      );
      return next;
    }

    // 현재 정령의 성장 완료 처리
    let next = updateSpiritAt(state, state.activeSpiritIndex, (sp) => ({
      ...sp,
      growthCompleted: true,
      growthPicksRemaining: 0,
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
    if (next.spirit.discardCardIds.length > 1) {
      return {
        ...next,
        pendingInteraction: {
          type: 'select_reclaim_one',
          spiritIndex: idx,
          remainingGrowthActions: rest,
        },
      };
    }
    if (next.spirit.discardCardIds.length === 1) {
      const [first] = next.spirit.discardCardIds;
      next = updateSpiritAt(next, idx, (sp) => ({
        ...sp,
        handCardIds: [...sp.handCardIds, first],
        discardCardIds: [],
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

  if (action.type === 'addOceanPresence') {
    return {
      ...next,
      pendingInteraction: {
        type: 'select_presence_land',
        range: 0,
        oceanOnly: true,
        remainingGrowthActions: rest,
      },
    };
  }

  if (action.type === 'moveOceanPresence') {
    const direction = action.direction ?? 'either';
    const coastalWithPresence = next.lands
      .filter((l) => l.isCoastal && getSpiritPresence(l, 'ocean') > 0)
      .map((l) => l.id);
    const totalOceanPresence = Object.values(next.spirit.oceanPresenceByBoard ?? {}).reduce(
      (a, b) => a + (b ?? 0),
      0
    );
    const coastalAll = next.lands.filter((l) => l.isCoastal).map((l) => l.id);

    const canToOcean =
      (direction === 'to_ocean' || direction === 'either') && coastalWithPresence.length > 0;
    const canToCoast =
      (direction === 'to_coast' || direction === 'either') && totalOceanPresence > 0;

    if (!canToOcean && !canToCoast) {
      next = addLog(next, `[${SPIRITS[next.spirit.id].name}] 이동할 바다/해안 현신이 없습니다.`, 'info');
      return processNextGrowthAction(next);
    }

    const validLandIds = canToCoast
      ? coastalAll
      : coastalWithPresence;

    return {
      ...next,
      pendingInteraction: {
        type: 'select_ocean_tide',
        direction,
        validLandIds,
        canMoveFromOcean: canToCoast,
        remainingGrowthActions: rest,
      },
    };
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
        requiresWildsOrPresence: action.requiresWildsOrPresence,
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

// 현신 배치 유효 구역 계산 (바다 정령 바다 공간 사거리 1 포함)
export function getValidPresencePlacementLands(
  state: GameState,
  range: number,
  requiredTerrain?: string,
  requiresBeastOrTerrain?: string,
  requiredTerrains?: string[],
  requiresNoBlight?: boolean,
  requiresDahan?: boolean,
  requiresDahanOrInvader?: boolean,
  requiresCoastal?: boolean,
  oceanOnly?: boolean,
  requiresWildsOrPresence?: boolean
): number[] {
  if (oceanOnly) {
    return state.boardIds.length > 1 ? [-1, -2] : [-1];
  }

  const myPresenceLands = state.lands
    .filter((l) => getSpiritPresence(l, state.spirit.id) > 0)
    .map((l) => l.id);
  const inRange = getLandsWithinRange(state.lands, myPresenceLands, range);

  // 바다 정령(ocean): 바다 구역 현신은 해당 보드의 해안 구역과 거리 1로 인접!
  const isOcean = state.spirit.id === 'ocean';
  if (isOcean && range >= 1) {
    const oceanCoastalOrigins: number[] = [];
    for (const [bid, cnt] of Object.entries(state.spirit.oceanPresenceByBoard ?? {})) {
      if ((cnt ?? 0) <= 0) continue;
      for (const l of state.lands) {
        if (l.boardId === bid && l.isCoastal) {
          oceanCoastalOrigins.push(l.id);
        }
      }
    }
    if (oceanCoastalOrigins.length > 0) {
      const fromOcean = getLandsWithinRange(state.lands, oceanCoastalOrigins, range - 1);
      for (const id of fromOcean) inRange.add(id);
    }
  }

  if (inRange.size === 0 && myPresenceLands.length === 0) {
    for (const l of state.lands) inRange.add(l.id);
  }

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
    if (requiresWildsOrPresence && l.wilds === 0 && getSpiritPresence(l, state.spirit.id) === 0) {
      return false;
    }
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

// 현신 배치 실행 (어느 트랙에서 꺼낼지 선택, landId < 0이면 바다 구역)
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

  const energyPresenceRemoved =
    actualTrack === 'energy'
      ? Math.min(state.spirit.energyPresenceRemoved + 1, spiritDef.energyTrack.length - 1)
      : state.spirit.energyPresenceRemoved;
  const playsPresenceRemoved =
    actualTrack === 'plays'
      ? Math.min(state.spirit.playsPresenceRemoved + 1, spiritDef.cardPlaysTrack.length - 1)
      : state.spirit.playsPresenceRemoved;

  const { remainingGrowthActions, remainingPowerEffects, oceanOnly } = state.pendingInteraction;

  // 바다 구역(Ocean space) 현신 배치
  if (landId < 0 || oceanOnly) {
    const boardIdx = landId === -2 && state.boardIds.length > 1 ? 1 : 0;
    const targetBid = state.boardIds[boardIdx] ?? state.boardId;
    let next: GameState = {
      ...state,
      pendingGrowthActions: remainingGrowthActions,
      pendingInteraction: null,
    };
    next = updateSpiritAt(next, next.activeSpiritIndex, (sp) => ({
      ...sp,
      energyPresenceRemoved,
      playsPresenceRemoved,
      oceanPresenceByBoard: {
        ...(sp.oceanPresenceByBoard ?? {}),
        [targetBid]: (sp.oceanPresenceByBoard?.[targetBid] ?? 0) + 1,
      },
    }));
    next = addLog(
      next,
      `[${spiritDef.name}] 보드 ${targetBid} 바다(Ocean) 구역에 현신 1개 배치 (${actualTrack === 'energy' ? '에너지 트랙' : '카드 사용 트랙'} 해금)`,
      'good'
    );
    return processNextGrowthAction(next);
  }

  const lands = cloneLands(state.lands);
  const land = lands.find((l) => l.id === landId);
  if (!land) return state;

  land.presenceBySpirit[spiritId] = (land.presenceBySpirit[spiritId] ?? 0) + 1;
  syncLandTotalPresence(land);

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

  // 강물의 쇄도 / 천둥의 대변자 / 수호자 트랙 보너스 해금: reclaimOne
  if (
    actualTrack === 'plays' &&
    spiritDef.cardPlaysTrack[playsPresenceRemoved]?.reclaimOne &&
    next.spirit.discardCardIds.length > 0
  ) {
    if (next.spirit.discardCardIds.length === 1) {
      const [rec] = next.spirit.discardCardIds;
      next = updateSpiritAt(next, next.activeSpiritIndex, (sp) => ({
        ...sp,
        handCardIds: [...sp.handCardIds, rec],
        discardCardIds: [],
      }));
      next = addLog(
        next,
        `트랙 보너스 해금: 버린 카드 1장(${POWER_CARDS[rec]?.name}) 되찾기!`,
        'good'
      );
    } else {
      return {
        ...next,
        pendingInteraction: {
          type: 'select_reclaim_one',
          spiritIndex: next.activeSpiritIndex,
          remainingGrowthActions,
          resumePower: remainingPowerEffects
            ? {
                powerName: remainingPowerEffects.powerName,
                landId,
                remainingEffects: remainingPowerEffects.effects,
              }
            : undefined,
        },
      };
    }
  }

  // 금지된 야생의 수호자 특수 규칙: 성지(현신 2개+) 형성 시 해당 구역의 다한을 인접 구역으로 밀어냄
  if (spiritId === 'keeper' && isSacredSite(land, 'keeper') && land.dahan.length > 0 && land.adjacentIds.length > 0) {
    if (land.adjacentIds.length === 1) {
      const pushTarget = lands.find((adj) => adj.id === land.adjacentIds[0]);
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
    } else {
      return {
        ...next,
        pendingInteraction: {
          type: 'select_keeper_push',
          fromLandId: land.id,
          remainingDahan: land.dahan.length,
          validLandIds: [...land.adjacentIds],
          remainingGrowthActions,
          remainingPowerEffects,
        },
      };
    }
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

// 금지된 야생의 수호자: 성지 다한 밀어내기 구역 선택 (1명씩 또는 남은 전체 이동)
export function selectKeeperPushLand(
  state: GameState,
  targetLandId: number,
  moveAll = true
): GameState {
  if (state.pendingInteraction?.type !== 'select_keeper_push') return state;
  const { fromLandId, validLandIds, remainingGrowthActions, remainingPowerEffects } =
    state.pendingInteraction;
  if (!validLandIds.includes(targetLandId)) return state;

  const lands = cloneLands(state.lands);
  const fromLand = lands.find((l) => l.id === fromLandId);
  const toLand = lands.find((l) => l.id === targetLandId);
  if (!fromLand || !toLand || fromLand.dahan.length === 0) return state;

  const count = moveAll ? fromLand.dahan.length : 1;
  for (let i = 0; i < count; i++) {
    const d = fromLand.dahan.pop();
    if (d) toLand.dahan.push(d);
  }

  let next: GameState = {
    ...state,
    lands,
    pendingGrowthActions: remainingGrowthActions,
  };
  next = addLog(
    next,
    `[금지된 땅] ${formatLandRef(fromLand)}의 다한 ${count}명을 ${formatLandRef(toLand)}으로 밀어냈습니다.`,
    'rule'
  );

  if (fromLand.dahan.length > 0) {
    return {
      ...next,
      pendingInteraction: {
        ...state.pendingInteraction,
        remainingDahan: fromLand.dahan.length,
      },
    };
  }

  next = { ...next, pendingInteraction: null };
  if (remainingPowerEffects) {
    return runEffectSteps(
      next,
      remainingPowerEffects.powerName,
      fromLandId,
      remainingPowerEffects.effects
    );
  }
  return processNextGrowthAction(next);
}

// 바다 정령(Ocean): 밀물(바다→해안) / 썰물(해안→바다) 현신 이동
export function selectOceanTideMove(
  state: GameState,
  coastalLandId: number,
  mode: 'to_ocean' | 'to_coast'
): GameState {
  if (state.pendingInteraction?.type !== 'select_ocean_tide') return state;
  const { validLandIds, remainingGrowthActions } = state.pendingInteraction;
  if (!validLandIds.includes(coastalLandId)) return state;

  const lands = cloneLands(state.lands);
  const coast = lands.find((l) => l.id === coastalLandId && l.isCoastal);
  if (!coast) return state;

  const oceanSp = state.spirit;
  const oceanMap = { ...(oceanSp.oceanPresenceByBoard ?? {}) };

  if (mode === 'to_ocean') {
    const cur = getSpiritPresence(coast, 'ocean');
    if (cur <= 0) return state;
    coast.presenceBySpirit.ocean = cur - 1;
    syncLandTotalPresence(coast);
    oceanMap[coast.boardId] = (oceanMap[coast.boardId] ?? 0) + 1;
  } else {
    // 우선 해당 보드의 바다에서 가져오고, 없으면 다른 보드의 바다에서 가져옴
    const srcBoard =
      (oceanMap[coast.boardId] ?? 0) > 0
        ? coast.boardId
        : state.boardIds.find((bid) => (oceanMap[bid] ?? 0) > 0);
    if (!srcBoard) return state;
    oceanMap[srcBoard] = (oceanMap[srcBoard] ?? 0) - 1;
    coast.presenceBySpirit.ocean = (coast.presenceBySpirit.ocean ?? 0) + 1;
    syncLandTotalPresence(coast);
  }

  let next: GameState = {
    ...state,
    lands,
    pendingGrowthActions: remainingGrowthActions,
    pendingInteraction: null,
  };
  next = updateSpiritAt(next, next.activeSpiritIndex, (sp) => ({
    ...sp,
    oceanPresenceByBoard: oceanMap,
  }));
  next = addLog(
    next,
    mode === 'to_ocean'
      ? `[썰물] ${formatLandRef(coast)}의 바다 현신 1개가 바다로 물러났습니다.`
      : `[밀물] 바다의 현신 1개가 ${formatLandRef(coast)} 해안으로 밀려들어왔습니다.`,
    'good'
  );
  return processNextGrowthAction(next);
}

// 버린 카드 1장 직접 선택 회수 (성장 / 트랙 보너스 / 카드 효과 공용)
export function selectReclaimOneCard(state: GameState, cardId: string): GameState {
  if (state.pendingInteraction?.type !== 'select_reclaim_one') return state;
  const { spiritIndex, remainingGrowthActions, resumePower } = state.pendingInteraction;
  const targetSp = state.spirits[spiritIndex];
  if (!targetSp || !targetSp.discardCardIds.includes(cardId)) return state;

  let next = updateSpiritAt(state, spiritIndex, (sp) => ({
    ...sp,
    handCardIds: [...sp.handCardIds, cardId],
    discardCardIds: sp.discardCardIds.filter((id) => id !== cardId),
  }));
  next = {
    ...next,
    pendingInteraction: null,
  };
  next = addLog(
    next,
    `[${SPIRITS[targetSp.id].name}] 버린 카드 [${POWER_CARDS[cardId]?.name ?? cardId}]을(를) 손으로 되찾았습니다!`,
    'good'
  );

  if (resumePower) {
    return runEffectSteps(
      next,
      resumePower.powerName,
      resumePower.landId,
      resumePower.remainingEffects
    );
  }

  if (remainingGrowthActions !== undefined) {
    next = { ...next, pendingGrowthActions: remainingGrowthActions };
    return processNextGrowthAction(next);
  }
  return next;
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
      next.spirit.handCardIds.length +
      next.spirit.discardCardIds.length +
      next.spirit.playedCardIds.length;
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

// 원작 룰: 손패, 버린 더미, 사용 중인 카드, 혹은 방금 뽑은 주요 능력 자체를 잊기 가능
export function forgetCardForMajor(state: GameState, forgetCardId: string): GameState {
  if (state.pendingInteraction?.type !== 'forget_card_for_major') return state;
  const { acquiredCard, remainingGrowthActions } = state.pendingInteraction;

  const forgotten = POWER_CARDS[forgetCardId];
  let next: GameState = state;

  if (forgetCardId === acquiredCard.id) {
    // 방금 뽑은 주요 능력 자체를 잊고 주요 버림 더미로 보냄
    next = {
      ...state,
      majorDiscardIds: [...state.majorDiscardIds, acquiredCard.id],
      pendingGrowthActions: remainingGrowthActions,
      pendingInteraction: null,
    };
    next = addLog(
      next,
      `[${SPIRITS[next.spirit.id].name}] 방금 고른 주요 능력 [${acquiredCard.name}] 자체를 잊어 기존 카드를 모두 유지했습니다.`,
      'info'
    );
    return processNextGrowthAction(next);
  }

  const newHand = state.spirit.handCardIds.filter((id) => id !== forgetCardId);
  const newDiscard = state.spirit.discardCardIds.filter((id) => id !== forgetCardId);
  const newPlayed = state.spirit.playedCardIds.filter((id) => id !== forgetCardId);
  const newPendingFast = state.spirit.pendingFastCardIds.filter((id) => id !== forgetCardId);
  const newPendingSlow = state.spirit.pendingSlowCardIds.filter((id) => id !== forgetCardId);
  const newMadeFast = state.spirit.madeFastCardIds.filter((id) => id !== forgetCardId);

  next = updateSpiritAt(state, state.activeSpiritIndex, (sp) => ({
    ...sp,
    handCardIds: [...newHand, acquiredCard.id],
    discardCardIds: newDiscard,
    playedCardIds: newPlayed,
    pendingFastCardIds: newPendingFast,
    pendingSlowCardIds: newPendingSlow,
    madeFastCardIds: newMadeFast,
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
  next = runEffectSteps(next, powerName, next.lands[0]?.id ?? 1, effects, prevIdx);
  if (next.pendingInteraction) return next;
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

// 악몽을 부르는 자(Bringer) 능력으로 침략자가 파괴될 때 대신 공포 + 밀어내기 전환 (원작: 인접 구역 직접 선택)
function convertDestroyToNightmare(
  state: GameState,
  landId: number,
  pieceType: 'explorer' | 'town' | 'city',
  pushContext?: {
    powerName?: string;
    remainingEffects?: EffectStep[];
    resumeDamageAllocation?: {
      powerName: string;
      landId: number;
      remainingDamage: number;
      remainingEffects: EffectStep[];
    };
    resumeDestroyChoice?: {
      powerName: string;
      landId: number;
      target: 'explorer' | 'town' | 'city' | 'townOrExplorer' | 'anyInvader';
      remainingCount: number;
      remainingEffects: EffectStep[];
    };
  }
): { nextState: GameState; fearEarned: number; needsPushSelection: boolean } {
  const lands = cloneLands(state.lands);
  const land = lands.find((l) => l.id === landId);
  if (!land) return { nextState: state, fearEarned: 0, needsPushSelection: false };

  let fearEarned = 0;
  let logMsg = '';
  let needsPushSelection = false;
  let next: GameState = { ...state, lands };

  if (pieceType === 'explorer' && land.explorers.length > 0) {
    if (land.adjacentIds.length > 1) {
      needsPushSelection = true;
    } else if (land.adjacentIds.length === 1) {
      const piece = land.explorers.shift()!;
      piece.damage = 0;
      const adj = lands.find((l) => l.id === land.adjacentIds[0]);
      if (adj) {
        adj.explorers.push(piece);
        syncLandStrifeCount(land);
        syncLandStrifeCount(adj);
        logMsg = `[천 번의 죽음을 꿈꾸다] ${formatLandRef(land)}의 탐험가를 파괴하는 대신 ${formatLandRef(adj)}으로 밀어냈습니다 (공포 +0).`;
      }
    }
  } else if (pieceType === 'town' && land.towns.length > 0) {
    fearEarned = 2;
    if (land.adjacentIds.length > 1) {
      land.towns[0].damage = 0;
      needsPushSelection = true;
      logMsg = `[천 번의 죽음을 꿈꾸다] ${formatLandRef(land)}의 마을 악몽으로 공포 +2 생성! 밀어낼 인접 구역을 선택하세요.`;
    } else if (land.adjacentIds.length === 1) {
      const piece = land.towns.shift()!;
      piece.damage = 0;
      const adj = lands.find((l) => l.id === land.adjacentIds[0]);
      if (adj) {
        adj.towns.push(piece);
        syncLandStrifeCount(land);
        syncLandStrifeCount(adj);
        logMsg = `[천 번의 죽음을 꿈꾸다] ${formatLandRef(land)}의 마을을 파괴하는 대신 공포 +2 생성 및 ${formatLandRef(adj)}으로 밀어냈습니다!`;
      }
    } else {
      land.towns[0].damage = 0;
      logMsg = `[천 번의 죽음을 꿈꾸다] ${formatLandRef(land)}의 마을 악몽으로 공포 +2 생성!`;
    }
  } else if (pieceType === 'city' && land.cities.length > 0) {
    // 원작 룰: 도시는 밀어내지 않고 그대로 남기며 공포 +5만 생성
    land.cities[0].damage = 0;
    fearEarned = 5;
    logMsg = `[천 번의 죽음을 꿈꾸다] ${formatLandRef(land)}의 도시를 파괴하는 대신 막대한 공포 +5를 생성했습니다!`;
  }

  next = { ...state, lands };
  if (fearEarned > 0) next = addFear(next, fearEarned);
  if (logMsg) next = addLog(next, logMsg, 'good');

  if (needsPushSelection && (pieceType === 'explorer' || pieceType === 'town') && next.phase !== 'game_over') {
    next = {
      ...next,
      pendingInteraction: {
        type: 'select_nightmare_push',
        fromLandId: landId,
        pieceType,
        validLandIds: [...land.adjacentIds],
        powerName: pushContext?.powerName,
        remainingEffects: pushContext?.remainingEffects,
        resumeDamageAllocation: pushContext?.resumeDamageAllocation,
        resumeDestroyChoice: pushContext?.resumeDestroyChoice,
      },
    };
  }
  return { nextState: next, fearEarned, needsPushSelection };
}

export function selectNightmarePushLand(state: GameState, targetLandId: number): GameState {
  if (state.pendingInteraction?.type !== 'select_nightmare_push') return state;
  const {
    fromLandId,
    pieceType,
    validLandIds,
    powerName,
    remainingEffects,
    resumeDamageAllocation,
    resumeDestroyChoice,
  } = state.pendingInteraction;
  if (!validLandIds.includes(targetLandId)) return state;

  const lands = cloneLands(state.lands);
  const fromLand = lands.find((l) => l.id === fromLandId);
  const toLand = lands.find((l) => l.id === targetLandId);
  if (!fromLand || !toLand) return state;

  if (pieceType === 'explorer' && fromLand.explorers.length > 0) {
    const piece = fromLand.explorers.shift()!;
    piece.damage = 0;
    toLand.explorers.push(piece);
  } else if (pieceType === 'town' && fromLand.towns.length > 0) {
    const piece = fromLand.towns.shift()!;
    piece.damage = 0;
    toLand.towns.push(piece);
  }
  syncLandStrifeCount(fromLand);
  syncLandStrifeCount(toLand);

  let next: GameState = { ...state, lands, pendingInteraction: null };
  next = addLog(
    next,
    `[천 번의 죽음을 꿈꾸다] ${formatLandRef(fromLand)}의 ${pieceType === 'explorer' ? '탐험가' : '마을'}을(를) ${formatLandRef(toLand)}으로 밀어냈습니다.`,
    'good'
  );

  if (resumeDamageAllocation) {
    const anyLeft = fromLand.explorers.length + fromLand.towns.length + fromLand.cities.length > 0;
    if (resumeDamageAllocation.remainingDamage > 0 && anyLeft) {
      return {
        ...next,
        pendingInteraction: {
          type: 'resolve_damage_allocation',
          ...resumeDamageAllocation,
        },
      };
    }
    return runEffectSteps(
      next,
      resumeDamageAllocation.powerName,
      resumeDamageAllocation.landId,
      resumeDamageAllocation.remainingEffects
    );
  }

  if (resumeDestroyChoice) {
    if (resumeDestroyChoice.remainingCount > 0) {
      return {
        ...next,
        pendingInteraction: {
          type: 'resolve_destroy_choice',
          ...resumeDestroyChoice,
        },
      };
    }
    return runEffectSteps(
      next,
      resumeDestroyChoice.powerName,
      fromLandId,
      resumeDestroyChoice.remainingEffects
    );
  }

  if (powerName && remainingEffects && remainingEffects.length > 0) {
    return runEffectSteps(next, powerName, fromLandId, remainingEffects);
  }
  return checkVictoryOrDefeat(next);
}

// 굶주린 바다의 손아귀 익사(Drown) 헬퍼: 파괴 + 공포 + 원작 공식(체력 합계 ÷ 플레이어 수 = 에너지)
export function drownInvaderPiece(
  state: GameState,
  landId: number,
  pieceType: 'explorer' | 'town' | 'city'
): { nextState: GameState; drowned: boolean; energyGain: number; healthAdded: number } {
  const lands = cloneLands(state.lands);
  const land = lands.find((l) => l.id === landId);
  if (!land) return { nextState: state, drowned: false, energyGain: 0, healthAdded: 0 };

  let fearGain = 0;
  let healthAdded = 0;

  if (pieceType === 'explorer' && land.explorers.length > 0) {
    land.explorers.pop();
    healthAdded = 1;
  } else if (pieceType === 'town' && land.towns.length > 0) {
    land.towns.pop();
    fearGain = 1;
    healthAdded = 2;
  } else if (pieceType === 'city' && land.cities.length > 0) {
    land.cities.pop();
    fearGain = 2;
    healthAdded = 3;
  } else {
    return { nextState: state, drowned: false, energyGain: 0, healthAdded: 0 };
  }
  syncLandStrifeCount(land);

  let next: GameState = { ...state, lands };
  const playerCount = Math.max(1, next.spirits.length);
  const oceanIdx = next.spirits.findIndex((sp) => sp.id === 'ocean');
  let energyGain = 0;

  if (oceanIdx >= 0 && healthAdded > 0) {
    const prevPool = next.spirits[oceanIdx].drownHealthPool ?? 0;
    const totalPool = prevPool + healthAdded;
    energyGain = Math.floor(totalPool / playerCount);
    const remainPool = totalPool % playerCount;

    next = updateSpiritAt(next, oceanIdx, (sp) => ({
      ...sp,
      energy: sp.energy + energyGain,
      drownHealthPool: remainPool,
    }));
  }
  if (fearGain > 0) next = addFear(next, fearGain);

  const label = pieceType === 'explorer' ? '탐험가' : pieceType === 'town' ? '마을' : '도시';
  const poolAfter = oceanIdx >= 0 ? next.spirits[oceanIdx].drownHealthPool ?? 0 : 0;
  const oceanMsg =
    oceanIdx >= 0
      ? energyGain > 0
        ? ` (바다 에너지 +${energyGain}${poolAfter > 0 ? `, 익사 풀 ${poolAfter}/${playerCount}` : ''})`
        : ` (익사 풀 ${poolAfter}/${playerCount} 누적)`
      : '';
  next = addLog(
    next,
    `[바다 익사] ${formatLandRef(land)}의 ${label} 1체를 바다에 수장시켰습니다!${oceanMsg}`,
    'good'
  );
  return { nextState: checkVictoryOrDefeat(next), drowned: true, energyGain, healthAdded };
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

  if (killed) syncLandStrifeCount(land);

  let next: GameState = { ...state, lands };
  if (fearEarned > 0) next = addFear(next, fearEarned);
  return { nextState: checkVictoryOrDefeat(next), killed, fearEarned };
}

// 효과 단계 순차 실행
export function runEffectSteps(
  state: GameState,
  powerName: string,
  landId: number,
  steps: EffectStep[],
  casterSpiritIndex = state.activeSpiritIndex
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
      case 'fearPerBeast': {
        const gain = land.beasts * step.amountPerBeast;
        if (gain > 0) {
          next = addFear(next, gain);
          next = addLog(next, `${landLabel} 구역 야수 ${land.beasts}개 → 공포 +${gain} 획득`, 'good');
        }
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
      case 'gainEnergyPerPlayedCard': {
        const isOtherSpirit = next.activeSpiritIndex !== casterSpiritIndex;
        const gain = isOtherSpirit ? Math.max(1, next.spirit.playedCardIds.length) : step.soloAmount;
        next = updateSpiritAt(next, next.activeSpiritIndex, (sp) => ({
          ...sp,
          energy: sp.energy + gain,
        }));
        next = addLog(
          next,
          `[${SPIRITS[next.spirit.id].name}] ${isOtherSpirit ? `사용 카드 ${next.spirit.playedCardIds.length}장 비례 ` : ''}에너지 +${gain} 획득`,
          'good'
        );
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
          syncLandStrifeCount(land);
          next = { ...next, lands };
          next = addLog(next, `${landLabel} 구역의 마을 1개를 탐험가 1명으로 약화시켰습니다.`, 'good');
          done = true;
        } else if (land.cities.length > 0) {
          land.cities.pop();
          land.towns.push({ id: nextPieceId('town'), type: 'town', damage: 0 });
          syncLandStrifeCount(land);
          next = { ...next, lands };
          next = addLog(next, `${landLabel} 구역의 도시 1개를 마을 1개로 약화시켰습니다.`, 'good');
          done = true;
        } else if (land.towns.length > 0) {
          land.towns.pop();
          land.explorers.push({ id: nextPieceId('exp'), type: 'explorer', damage: 0 });
          syncLandStrifeCount(land);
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
          (step.target === 'city' && land.cities.length > 0) ||
          (step.target === 'townOrExplorer' && land.towns.length + land.explorers.length > 0) ||
          (step.target === 'anyInvader' &&
            land.cities.length + land.towns.length + land.explorers.length > 0);
        if (!hasTarget) break;

        if (step.target === 'explorer' || step.target === 'town' || step.target === 'city') {
          for (let c = 0; c < step.count; c++) {
            const res = drownInvaderPiece(next, landId, step.target);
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
        if (step.token === 'strife') {
          const typesPresent = [
            land.explorers.length > 0 ? 'explorer' : null,
            land.towns.length > 0 ? 'town' : null,
            land.cities.length > 0 ? 'city' : null,
          ].filter(Boolean);
          if (typesPresent.length === 0) {
            next = addLog(next, `${landLabel} 구역에 투쟁을 부착할 침략자가 없습니다.`, 'info');
            break;
          }
          if (typesPresent.length > 1) {
            return {
              ...next,
              pendingInteraction: {
                type: 'resolve_add_strife',
                powerName,
                landId,
                remainingCount: step.count,
                remainingEffects: remaining,
              },
            };
          }
          for (let k = 0; k < step.count; k++) {
            attachStrifeToLandPiece(land);
          }
          next = { ...next, lands };
          next = addLog(next, `${landLabel} 구역 침략자에게 투쟁 토큰 ${step.count}개 부착`, 'good');
          break;
        }
        land[step.token] += step.count;
        next = { ...next, lands };
        const tLabel =
          step.token === 'beasts'
            ? '야수'
            : step.token === 'wilds'
              ? '덤불'
              : '질병';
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
        if (next.spirit.discardCardIds.length > 1) {
          return {
            ...next,
            pendingInteraction: {
              type: 'select_reclaim_one',
              spiritIndex: next.activeSpiritIndex,
              resumePower: { powerName, landId, remainingEffects: remaining },
            },
          };
        }
        if (next.spirit.discardCardIds.length === 1) {
          const [c] = next.spirit.discardCardIds;
          next = updateSpiritAt(next, next.activeSpiritIndex, (sp) => ({
            ...sp,
            handCardIds: [...sp.handCardIds, c],
            discardCardIds: [],
          }));
          next = addLog(next, `버린 카드 [${POWER_CARDS[c]?.name}] 되찾기`, 'good');
        }
        break;
      }
      case 'choice': {
        return {
          ...next,
          pendingInteraction: {
            type: 'select_power_choice',
            powerName,
            landId,
            options: step.options,
            remainingEffects: remaining,
          },
        };
      }
      case 'damageAll': {
        if (next.spirit.id === 'bringer') {
          const exps = land.explorers.filter((e) => e.damage + step.amount >= 1).length;
          const towns = land.towns.filter((t) => t.damage + step.amount >= 2).length;
          const cities = land.cities.filter((c) => c.damage + step.amount >= 3).length;
          for (let k = 0; k < cities; k++) next = convertDestroyToNightmare(next, landId, 'city').nextState;
          if (exps + towns > 0) {
            // 악몽 전체 피해: 남은 개체들 순차 밀어내기(다수면 선택)
            for (let k = 0; k < exps; k++) {
              const res = convertDestroyToNightmare(next, landId, 'explorer', { powerName, remainingEffects: remaining });
              next = res.nextState;
              if (res.needsPushSelection) return next;
            }
            for (let k = 0; k < towns; k++) {
              const res = convertDestroyToNightmare(next, landId, 'town', { powerName, remainingEffects: remaining });
              next = res.nextState;
              if (res.needsPushSelection) return next;
            }
          }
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
        syncLandStrifeCount(land);
        next = { ...next, lands };
        if (fearGain > 0) next = addFear(next, fearGain);
        next = addLog(next, `${landLabel} 구역의 모든 침략자에게 각각 피해 ${step.amount}!`, 'good');
        next = checkVictoryOrDefeat(next);
        break;
      }
      case 'damagePerDahan':
      case 'damagePerBeast':
      case 'damagePerWilds':
      case 'damagePerDahanTimesPresence':
      case 'damage': {
        const myPresence = getSpiritPresence(land, next.spirit.id);
        const dmg =
          step.type === 'damagePerBeast'
            ? land.beasts * step.amountPerBeast
            : step.type === 'damagePerDahan'
              ? land.dahan.length * step.amountPerDahan
              : step.type === 'damagePerWilds'
                ? land.wilds * step.amountPerWilds
                : step.type === 'damagePerDahanTimesPresence'
                  ? land.dahan.length * myPresence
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
      case 'destroyPerDahan': {
        const count = land.dahan.length;
        if (count <= 0) break;
        if (step.target === 'explorer') {
          const kills = Math.min(count, land.explorers.length);
          if (kills === 0) break;
          if (next.spirit.id === 'bringer') {
            for (let c = 0; c < kills; c++) {
              const res = convertDestroyToNightmare(next, landId, 'explorer', {
                powerName,
                remainingEffects: remaining,
              });
              next = res.nextState;
              if (res.needsPushSelection) return next;
            }
            break;
          }
          for (let c = 0; c < kills; c++) land.explorers.pop();
          syncLandStrifeCount(land);
          next = { ...next, lands };
          next = addLog(next, `${landLabel} 구역 다한 ${count}명이 탐험가 ${kills}명 처치!`, 'good');
          next = checkVictoryOrDefeat(next);
        } else {
          const kills = Math.min(count, land.towns.length);
          if (kills === 0) break;
          for (let c = 0; c < kills; c++) land.towns.pop();
          syncLandStrifeCount(land);
          next = { ...next, lands };
          next = addFear(next, kills);
          next = addLog(next, `${landLabel} 구역 마을 ${kills}개 파괴!`, 'good');
          next = checkVictoryOrDefeat(next);
        }
        break;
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
              const res = convertDestroyToNightmare(next, landId, step.target, {
                powerName,
                remainingEffects: remaining,
              });
              next = res.nextState;
              if (res.needsPushSelection) return next;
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
          syncLandStrifeCount(land);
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
          next = runEffectSteps(next, powerName, landId, step.thenEffects, casterSpiritIndex);
          if (next.pendingInteraction) return next;
        }
        break;
      }
      case 'conditionalIfCoastal': {
        if (land.isCoastal) {
          next = runEffectSteps(next, powerName, landId, step.thenEffects, casterSpiritIndex);
          if (next.pendingInteraction) return next;
        }
        break;
      }
      case 'conditionalIfBeastPresent': {
        if (land.beasts > 0) {
          next = runEffectSteps(next, powerName, landId, step.thenEffects, casterSpiritIndex);
          if (next.pendingInteraction) return next;
        }
        break;
      }
      case 'conditionalIfBlight': {
        const cond = step.hasBlight ? land.blight > 0 : land.blight === 0;
        const chosen = cond ? step.thenEffects : step.elseEffects ?? [];
        if (chosen.length > 0) {
          next = runEffectSteps(next, powerName, landId, chosen, casterSpiritIndex);
          if (next.pendingInteraction) return next;
        }
        break;
      }
      case 'conditionalIfTerrain': {
        const cond = step.terrains.includes(land.terrain);
        const chosen = cond ? step.thenEffects : step.elseEffects ?? [];
        if (chosen.length > 0) {
          next = runEffectSteps(next, powerName, landId, chosen, casterSpiritIndex);
          if (next.pendingInteraction) return next;
        }
        break;
      }
      case 'conditionalIfDahanOutnumbersInvaders': {
        const totalInv = land.explorers.length + land.towns.length + land.cities.length;
        if (totalInv > 0 && land.dahan.length > totalInv) {
          next = runEffectSteps(next, powerName, landId, step.thenEffects, casterSpiritIndex);
          if (next.pendingInteraction) return next;
        }
        break;
      }
      default:
        break;
    }
  }

  return checkVictoryOrDefeat(next);
}

// 능력 카드 분기(choice) 선택 처리
export function selectPowerBranchChoice(state: GameState, optionId: string): GameState {
  if (state.pendingInteraction?.type !== 'select_power_choice') return state;
  const { powerName, landId, options, remainingEffects } = state.pendingInteraction;
  const chosen = options.find((o) => o.id === optionId);
  if (!chosen) return state;

  let next: GameState = { ...state, pendingInteraction: null };
  next = addLog(next, `[${powerName}] 선택: ${chosen.label}`, 'info');
  next = runEffectSteps(next, powerName, landId, [...chosen.effects, ...remainingEffects]);
  return next;
}

// 투쟁(Strife) 토큰을 부착할 침략자 선택 처리
export function applyAddStrifeChoice(
  state: GameState,
  targetType: 'explorer' | 'town' | 'city'
): GameState {
  if (state.pendingInteraction?.type !== 'resolve_add_strife') return state;
  const { powerName, landId, remainingCount, remainingEffects } = state.pendingInteraction;
  const lands = cloneLands(state.lands);
  const land = lands.find((l) => l.id === landId);
  if (!land) return state;

  if (!attachStrifeToLandPiece(land, targetType)) return state;
  let next: GameState = { ...state, lands };
  const tLabel = targetType === 'explorer' ? '탐험가' : targetType === 'town' ? '마을' : '도시';
  next = addLog(next, `${formatLandRef(land)} 구역 ${tLabel}에게 투쟁 토큰 1개 부착`, 'good');

  const left = remainingCount - 1;
  const typesLeft = [
    land.explorers.length > 0,
    land.towns.length > 0,
    land.cities.length > 0,
  ].filter(Boolean).length;

  if (left <= 0 || typesLeft === 0) {
    next = { ...next, pendingInteraction: null };
    return runEffectSteps(next, powerName, landId, remainingEffects);
  }
  return {
    ...next,
    pendingInteraction: { ...state.pendingInteraction, remainingCount: left },
  };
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

  // 악몽(Bringer) 밀어내기 구역 선택이 방금 열렸다면 남은 피해 배분 컨텍스트를 첨부해 나중에 재개
  if (nextState.pendingInteraction?.type === 'select_nightmare_push') {
    const updatedLand = nextState.lands.find((l) => l.id === landId);
    const anyLeft =
      updatedLand &&
      updatedLand.explorers.length + updatedLand.towns.length + updatedLand.cities.length > 0;
    return {
      ...nextState,
      pendingInteraction: {
        ...nextState.pendingInteraction,
        resumeDamageAllocation: anyLeft
          ? {
              powerName,
              landId,
              remainingDamage: leftDmg,
              remainingEffects,
            }
          : undefined,
      },
    };
  }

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
  const left = remainingCount - 1;
  if (isDrown) {
    const res = drownInvaderPiece(state, landId, targetType);
    if (!res.drowned) return state;
    next = res.nextState;
  } else if (state.spirit.id === 'bringer') {
    const res = convertDestroyToNightmare(state, landId, targetType, {
      resumeDestroyChoice: {
        powerName,
        landId,
        target: state.pendingInteraction.target,
        remainingCount: left,
        remainingEffects,
      },
    });
    next = res.nextState;
    if (res.needsPushSelection) return next;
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
    syncLandStrifeCount(land);

    next = { ...state, lands };
    if (fearGain > 0) next = addFear(next, fearGain);
    next = checkVictoryOrDefeat(next);
  }

  if (next.phase === 'game_over') return next;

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
  otherLandId: number,
  followThunderspeaker = true
): GameState {
  if (state.pendingInteraction?.type !== 'resolve_push_gather') return state;
  const { mode, powerName, landId, remainingCount, remainingEffects } =
    state.pendingInteraction;

  // 바다 정령(Ocean) 특수 규칙: 해안 구역에서 침략자를 바다로 밀어내면 즉시 익사 + 에너지 풀 누적!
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
    syncLandStrifeCount(from);
    syncLandStrifeCount(to);
  } else if (pieceType === 'town') {
    const p = from.towns.pop();
    if (!p) return state;
    to.towns.push(p);
    syncLandStrifeCount(from);
    syncLandStrifeCount(to);
  } else if (pieceType === 'city') {
    const p = from.cities.pop();
    if (!p) return state;
    to.cities.push(p);
    syncLandStrifeCount(from);
    syncLandStrifeCount(to);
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
  // 천둥의 대변자 특수 규칙: 다한 이동 시 출발지에 있던 천둥의 대변자 현신 1개 동반 이동 (선택 가능)
  if (
    followThunderspeaker &&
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
  if (next.phase === 'game_over' || next.pendingInteraction) return next;
  return enterEventOrFearOrRavage(next);
}

// 역병 카드(황폐한 섬) 선택형 효과 해결
export function resolveBlightEffectChoice(state: GameState, optionId: string): GameState {
  if (state.pendingInteraction?.type !== 'select_blight_effect_choice') return state;
  let next: GameState = { ...state, pendingInteraction: null };

  if (optionId === 'lose_energy_1' || optionId === 'lose_energy_2') {
    const cost = optionId === 'lose_energy_1' ? 1 : 2;
    const spirits = next.spirits.map((sp) => ({ ...sp }));
    let remaining = cost;
    const order = [
      next.activeSpiritIndex,
      ...spirits.map((_, idx) => idx).filter((idx) => idx !== next.activeSpiritIndex),
    ];
    for (const idx of order) {
      if (remaining <= 0) break;
      const take = Math.min(spirits[idx].energy, remaining);
      spirits[idx].energy -= take;
      remaining -= take;
    }
    next = syncActiveSpirit({ ...next, spirits });
    next = addLog(next, `황폐한 섬 효과로 에너지 ${cost}을 잃었습니다.`, 'danger');
    return enterEventOrFearOrRavage(next);
  }

  if (optionId === 'destroy_presence_1') {
    const validIds = next.lands
      .filter((l) => getSpiritPresence(l, next.spirit.id) > 0 || l.presence > 0)
      .map((l) => l.id);
    if (validIds.length > 1) {
      return {
        ...next,
        pendingInteraction: {
          type: 'select_presence_destroy',
          spiritIndex: next.activeSpiritIndex,
          validLandIds: validIds,
          remainingCount: 1,
          reason: '황폐한 섬 효과: 파괴할 현신 구역을 선택하세요.',
        },
      };
    }
    const lands = cloneLands(next.lands);
    const t = lands.find((l) => l.id === validIds[0]);
    if (t) {
      const spKey = (Object.keys(t.presenceBySpirit) as SpiritId[]).find(
        (k) => (t.presenceBySpirit[k] ?? 0) > 0
      );
      if (spKey) t.presenceBySpirit[spKey] = (t.presenceBySpirit[spKey] ?? 1) - 1;
      syncLandTotalPresence(t);
      next = addLog({ ...next, lands }, `${formatLandRef(t)} 구역의 현신 1개가 파괴되었습니다.`, 'danger');
    }
    next = checkVictoryOrDefeat(next);
    if (next.phase === 'game_over') return next;
    return enterEventOrFearOrRavage(next);
  }

  if (optionId === 'forget_discard_1') {
    const spIdx = next.spirits.findIndex((sp) => sp.discardCardIds.length > 0);
    if (spIdx >= 0) {
      const lostId = next.spirits[spIdx].discardCardIds[0];
      next = updateSpiritAt(next, spIdx, (sp) => ({
        ...sp,
        discardCardIds: sp.discardCardIds.slice(1),
      }));
      next = addLog(
        next,
        `황폐한 섬 효과: 버린 카드 [${POWER_CARDS[lostId]?.name ?? lostId}]을(를) 영구히 잊었습니다.`,
        'danger'
      );
    }
    return enterEventOrFearOrRavage(next);
  }

  return enterEventOrFearOrRavage(next);
}

// 현신 파괴 구역 직접 선택 (역병 카드 / 천둥의 대변자 패널티 공용)
export function selectPresenceDestroyLand(state: GameState, landId: number): GameState {
  if (state.pendingInteraction?.type !== 'select_presence_destroy') return state;
  const { spiritIndex, validLandIds, remainingCount, resumeRavageQueue } = state.pendingInteraction;
  if (!validLandIds.includes(landId)) return state;

  const targetSp = state.spirits[spiritIndex];
  const lands = cloneLands(state.lands);
  const land = lands.find((l) => l.id === landId);
  if (!targetSp || !land) return state;

  const has = getSpiritPresence(land, targetSp.id);
  if (has > 0) {
    land.presenceBySpirit[targetSp.id] = has - 1;
  } else {
    const anyKey = (Object.keys(land.presenceBySpirit) as SpiritId[]).find(
      (k) => (land.presenceBySpirit[k] ?? 0) > 0
    );
    if (!anyKey) return state;
    land.presenceBySpirit[anyKey] = (land.presenceBySpirit[anyKey] ?? 1) - 1;
  }
  syncLandTotalPresence(land);

  let next: GameState = { ...state, lands };
  next = addLog(
    next,
    `[${SPIRITS[targetSp.id].name}] ${formatLandRef(land)} 구역의 현신 1개가 파괴되었습니다.`,
    'danger'
  );
  next = checkVictoryOrDefeat(next);
  if (next.phase === 'game_over') return next;

  const left = remainingCount - 1;
  const updatedValidIds = validLandIds.filter((id) => {
    const l = next.lands.find((x) => x.id === id);
    return l && getSpiritPresence(l, targetSp.id) > 0;
  });

  if (left > 0 && updatedValidIds.length > 0) {
    return {
      ...next,
      pendingInteraction: {
        ...state.pendingInteraction,
        validLandIds: updatedValidIds,
        remainingCount: left,
      },
    };
  }

  next = { ...next, pendingInteraction: null };
  if (resumeRavageQueue !== undefined) {
    return processRavageQueue(next, resumeRavageQueue);
  }
  if (next.phase === 'invader_blighted') {
    return enterEventOrFearOrRavage(next);
  }
  return next;
}

export function resolveEventChoice(state: GameState, choiceId: string): GameState {
  if (state.phase !== 'invader_event' || state.pendingInteraction?.type !== 'resolve_event_card') {
    return state;
  }
  const { eventCard, step } = state.pendingInteraction;
  if (step !== 'choice') return state;
  const choice = eventCard.choices.find((c) => c.id === choiceId);
  if (!choice || !choice.canAfford(state)) return state;

  const pendingTarget = choice.getPendingTarget?.(state);
  if (pendingTarget) {
    return {
      ...state,
      pendingInteraction: {
        type: 'select_event_target',
        eventCard,
        step: 'choice',
        choiceId,
        mode: pendingTarget.mode,
        validLandIds: pendingTarget.validLandIds,
        prompt: pendingTarget.prompt,
      },
    };
  }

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

export function selectEventTarget(state: GameState, targetId: number | string): GameState {
  if (state.phase !== 'invader_event' || state.pendingInteraction?.type !== 'select_event_target') {
    return state;
  }
  const { eventCard, choiceId, mode, validLandIds } = state.pendingInteraction;
  if (mode === 'land' && validLandIds && !validLandIds.includes(Number(targetId))) {
    return state;
  }
  const choice = eventCard.choices.find((c) => c.id === choiceId);
  if (!choice?.applyWithTarget) return state;

  const { nextState, summary } = choice.applyWithTarget(state, targetId);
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
  if (state.phase !== 'invader_fear' || state.pendingInteraction) return state;
  if (state.earnedFearCards.length === 0) {
    return { ...state, phase: 'invader_ravage' };
  }

  const [card, ...rest] = state.earnedFearCards;
  const selectable = card.getSelectableLands?.(state.terrorLevel, state);
  if (selectable && selectable.validLandIds.length > 1) {
    return {
      ...state,
      pendingInteraction: {
        type: 'select_fear_land',
        fearCardId: card.id,
        fearCardName: card.name,
        level: state.terrorLevel,
        prompt: selectable.prompt,
        validLandIds: selectable.validLandIds,
        remainingEarnedFearCards: rest,
      },
    };
  }

  const res =
    selectable && selectable.validLandIds.length === 1 && card.resolveOnLand
      ? card.resolveOnLand(state.terrorLevel, selectable.validLandIds[0], {
          ...state,
          earnedFearCards: rest,
        })
      : card.resolve(state.terrorLevel, {
          ...state,
          earnedFearCards: rest,
        });

  let next = addLog(
    res.nextState,
    `[공포 카드: ${card.name} (레벨 ${state.terrorLevel})] ${res.summary}`,
    'good'
  );
  next = checkVictoryOrDefeat(next);
  if (next.phase === 'game_over') return next;

  if (rest.length === 0) {
    return { ...next, phase: 'invader_ravage' };
  }
  return next;
}

export function selectFearTargetLand(state: GameState, landId: number): GameState {
  if (state.pendingInteraction?.type !== 'select_fear_land') return state;
  const { fearCardId, fearCardName, level, validLandIds, remainingEarnedFearCards } =
    state.pendingInteraction;
  if (!validLandIds.includes(landId)) return state;

  const card = FEAR_CARDS.find((c) => c.id === fearCardId);
  if (!card?.resolveOnLand) return state;

  const baseState: GameState = {
    ...state,
    earnedFearCards: remainingEarnedFearCards,
    pendingInteraction: null,
  };
  const { nextState, summary } = card.resolveOnLand(level, landId, baseState);
  let next = addLog(nextState, `[공포 카드: ${fearCardName} (레벨 ${level})] ${summary}`, 'good');
  next = checkVictoryOrDefeat(next);
  if (next.phase === 'game_over') return next;

  if (remainingEarnedFearCards.length === 0) {
    return { ...next, phase: 'invader_ravage' };
  }
  return next;
}

// 3-4. 약탈 (Ravage) 실행 — 동시 피해·푸른 수풀 구역별 선택·황폐 연쇄·다한 반격 배분·천둥 패널티
function computeLandRavageAttack(
  land: LandState,
  adversaryId: AdversaryId,
  adversaryLevel: number,
  consumeStrife: boolean
): { rawAttack: number; strifeUsed: number } {
  const townAtk = adversaryId === 'sweden' && adversaryLevel >= 3 ? 3 : 2;
  const cityAtk = adversaryId === 'sweden' && adversaryLevel >= 3 ? 5 : 3;

  const piecePool: { atk: number; strife: number; ref: { strife?: number } }[] = [
    ...land.cities.map((c) => ({ atk: cityAtk, strife: c.strife ?? 0, ref: c })),
    ...land.towns.map((t) => ({ atk: townAtk, strife: t.strife ?? 0, ref: t })),
    ...land.explorers.map((e) => ({ atk: 1, strife: e.strife ?? 0, ref: e })),
  ];

  // 개체별 투쟁 토큰 우선 적용
  let strifeUsed = 0;
  let totalAtk = 0;
  const unstrifedAtks: number[] = [];

  for (const item of piecePool) {
    if (item.strife > 0) {
      strifeUsed += 1;
      if (consumeStrife) item.ref.strife = item.strife - 1;
    } else {
      unstrifedAtks.push(item.atk);
    }
  }

  // 구형 land.strife 숫자만 직접 설정된 경우 하위 호환 차감
  const attachedTotal = piecePool.reduce((acc, p) => acc + p.strife, 0);
  let legacyStrife = Math.max(0, land.strife - attachedTotal);
  for (const atk of unstrifedAtks) {
    if (legacyStrife > 0) {
      legacyStrife -= 1;
      strifeUsed += 1;
    } else {
      totalAtk += atk;
    }
  }

  if (consumeStrife) {
    syncLandStrifeCount(land);
  }
  return { rawAttack: totalAtk, strifeUsed };
}

export function resolveRavagePhase(state: GameState): GameState {
  if (state.phase !== 'invader_ravage' || state.pendingInteraction) return state;

  if (!state.ravageSlot) {
    const next = addLog(state, '약탈 칸에 카드가 없어 약탈 단계를 건너뜁니다.', 'info');
    return { ...next, phase: 'invader_build' };
  }

  const queue = state.lands
    .filter((l) => matchesInvaderCard(l, state.ravageSlot!))
    .map((l) => l.id);
  return processRavageQueue(state, queue);
}

function processRavageQueue(state: GameState, queue: number[]): GameState {
  let next = state;
  const remainingQueue = [...queue];

  while (remainingQueue.length > 0) {
    if (next.phase === 'game_over') return next;
    const landId = remainingQueue.shift()!;
    const land = next.lands.find((x) => x.id === landId);
    if (!land) continue;

    if (land.skipInvaderActions) {
      next = addLog(next, `${formatLandRef(land)} 구역은 능력 효과로 약탈을 건너뛰었습니다.`, 'good');
      continue;
    }

    const totalInv = land.explorers.length + land.towns.length + land.cities.length;
    if (totalInv === 0) continue;

    const { rawAttack } = computeLandRavageAttack(land, next.adversaryId, next.adversaryLevel, false);
    const defend = getEffectiveDefend(land, next.spirits);
    const expectedNetDamage = Math.max(0, rawAttack - defend);

    // 만연하는 푸른 수풀(Green) 특수 규칙: 성지가 있고 실피해가 예상될 때 구역마다 희생 여부 선택
    const greenSp = next.spirits.find((sp) => sp.id === 'green');
    if (greenSp && isSacredSite(land, 'green') && expectedNetDamage > 0) {
      return {
        ...next,
        pendingInteraction: {
          type: 'confirm_green_sacrifice',
          actionKind: 'ravage',
          landId: land.id,
          expectedDamage: expectedNetDamage,
          remainingLandIds: remainingQueue,
        },
      };
    }

    const stepRes = executeSingleRavageLand(next, land.id, remainingQueue);
    if (stepRes.pendingInteraction || stepRes.phase === 'game_over') {
      return stepRes;
    }
    next = stepRes;
  }

  if (next.phase === 'game_over') return next;
  return { ...next, phase: 'invader_build', pendingInteraction: null };
}

function executeSingleRavageLand(
  state: GameState,
  landId: number,
  remainingQueue: number[]
): GameState {
  const lands = cloneLands(state.lands);
  const land = lands.find((x) => x.id === landId);
  if (!land) return state;

  const { rawAttack, strifeUsed } = computeLandRavageAttack(
    land,
    state.adversaryId,
    state.adversaryLevel,
    true
  );
  const defend = getEffectiveDefend(land, state.spirits);
  const netDamage = Math.max(0, rawAttack - defend);

  // 동시 해결 1: 다한에게 피해 적용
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
  const counterDmg = survivingDahan.length * 2;

  let next: GameState = { ...state, lands };
  next = addLog(
    next,
    `[약탈] ${formatLandRef(land)} ${TERRAIN_META[land.terrain].label}: 공격력 ${rawAttack}${strifeUsed > 0 ? `(투쟁 ${strifeUsed}개 무효화)` : ''} vs 방어 ${defend} → 실피해 ${netDamage}${dahanLost > 0 ? ` | 다한 ${dahanLost}명 희생` : ''}`,
    netDamage >= 2 ? 'warn' : 'info'
  );

  // 동시 해결 2: 땅 황폐 적용 (스웨덴 Lv1+: 실피해 6 이상이면 황폐 2개!)
  const blightCount =
    netDamage >= 2 ? (next.adversaryId === 'sweden' && next.adversaryLevel >= 1 && netDamage >= 6 ? 2 : 1) : 0;

  for (let b = 0; b < blightCount; b++) {
    next = applyBlightToLand(next, landId, {
      resumeRavage: {
        queue: remainingQueue,
        currentLandId: landId,
        dahanLostOnCurrent: dahanLost,
        remainingCounterDmg: counterDmg,
      },
    });
    if (next.phase === 'game_over' || next.pendingInteraction) {
      return next;
    }
  }

  return finishRavageLandAfterBlight(next, landId, dahanLost, counterDmg, remainingQueue);
}

function applyAutoCounterDamage(
  lands: LandState[],
  land: LandState,
  initialDmg: number
): { fearGain: number; kills: number } {
  let counterDmg = initialDmg;
  let kills = 0;
  let fearGain = 0;

  while (counterDmg > 0) {
    if (land.cities.length > 0 && counterDmg >= 3 - land.cities[0].damage) {
      counterDmg -= 3 - land.cities[0].damage;
      land.cities.shift();
      kills += 1;
      fearGain += 2;
    } else if (land.towns.length > 0 && counterDmg >= 2 - land.towns[0].damage) {
      counterDmg -= 2 - land.towns[0].damage;
      land.towns.shift();
      kills += 1;
      fearGain += 1;
    } else if (land.explorers.length > 0 && counterDmg >= 1 - land.explorers[0].damage) {
      counterDmg -= 1 - land.explorers[0].damage;
      land.explorers.shift();
      kills += 1;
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
  syncLandStrifeCount(land);
  void lands;
  return { fearGain, kills };
}

function finishRavageLandAfterBlight(
  state: GameState,
  landId: number,
  dahanLost: number,
  counterDmg: number,
  remainingQueue: number[]
): GameState {
  let next = state;
  const land = next.lands.find((l) => l.id === landId);
  if (!land) return next;

  // 다한 반격 해결
  const totalInv = land.explorers.length + land.towns.length + land.cities.length;
  if (counterDmg > 0 && totalInv > 0) {
    const totalHpLeft =
      land.explorers.reduce((a, p) => a + (1 - p.damage), 0) +
      land.towns.reduce((a, p) => a + (2 - p.damage), 0) +
      land.cities.reduce((a, p) => a + (3 - p.damage), 0);
    const kindCount = [
      land.explorers.length > 0,
      land.towns.length > 0,
      land.cities.length > 0,
    ].filter(Boolean).length;

    if (counterDmg >= totalHpLeft || kindCount === 1) {
      const mLands = cloneLands(next.lands);
      const mLand = mLands.find((l) => l.id === landId)!;
      const { fearGain, kills } = applyAutoCounterDamage(mLands, mLand, counterDmg);
      next = { ...next, lands: mLands };
      if (fearGain > 0) next = addFear(next, fearGain);
      next = addLog(
        next,
        `[다한 반격] ${formatLandRef(mLand)} 구역 살아남은 다한이 반격 피해 ${counterDmg} → ${kills}체 처치!`,
        'good'
      );
      next = checkVictoryOrDefeat(next);
      if (next.phase === 'game_over') return next;
    } else {
      return {
        ...next,
        pendingInteraction: {
          type: 'resolve_dahan_counter',
          landId,
          remainingDamage: counterDmg,
          remainingRavageQueue: remainingQueue,
          dahanLostOnCurrent: dahanLost,
        },
      };
    }
  }

  return resolveThunderspeakerDahanLoss(next, landId, dahanLost, remainingQueue);
}

function resolveThunderspeakerDahanLoss(
  state: GameState,
  landId: number,
  dahanLost: number,
  remainingQueue: number[]
): GameState {
  let next = state;
  if (dahanLost > 0) {
    const thunderIdx = next.spirits.findIndex((sp) => sp.id === 'thunderspeaker');
    if (thunderIdx >= 0) {
      const centerT = next.lands.find((x) => x.id === landId);
      if (centerT) {
        const candidateIds = [centerT.id, ...centerT.adjacentIds].filter((id) => {
          const l = next.lands.find((x) => x.id === id);
          return l && getSpiritPresence(l, 'thunderspeaker') > 0;
        });
        const totalInRange = candidateIds.reduce((sum, id) => {
          const l = next.lands.find((x) => x.id === id);
          return sum + (l ? getSpiritPresence(l, 'thunderspeaker') : 0);
        }, 0);

        if (candidateIds.length > 1 && dahanLost < totalInRange) {
          return {
            ...next,
            pendingInteraction: {
              type: 'select_presence_destroy',
              spiritIndex: thunderIdx,
              validLandIds: candidateIds,
              remainingCount: dahanLost,
              reason: `[승리를 향한 맹세] ${formatLandRef(centerT)} 다한 ${dahanLost}명 희생 → 파괴할 천둥 현신을 선택하세요.`,
              resumeRavageQueue: remainingQueue,
            },
          };
        }

        const tLands = cloneLands(next.lands);
        let toDestroy = dahanLost;
        let destroyedCnt = 0;
        for (const cid of candidateIds) {
          if (toDestroy <= 0) break;
          const cand = tLands.find((x) => x.id === cid);
          if (!cand) continue;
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
            `[승리를 향한 맹세] ${formatLandRef(centerT)}에서 다한 ${dahanLost}명이 희생되어 천둥의 대변자 현신 ${destroyedCnt}개가 함께 파괴되었습니다.`,
            'danger'
          );
        }
      }
    }
  }
  return checkVictoryOrDefeat(next);
}

// 약탈 시 다한 반격 피해 플레이어 직접 배분
export function applyDahanCounterDamage(
  state: GameState,
  targetType: 'explorer' | 'town' | 'city'
): GameState {
  if (state.pendingInteraction?.type !== 'resolve_dahan_counter') return state;
  const { landId, remainingDamage, remainingRavageQueue, dahanLostOnCurrent } =
    state.pendingInteraction;
  const lands = cloneLands(state.lands);
  const land = lands.find((l) => l.id === landId);
  if (!land) return state;

  const hpNeeded = targetType === 'explorer' ? 1 : targetType === 'town' ? 2 : 3;
  const arr =
    targetType === 'explorer'
      ? land.explorers
      : targetType === 'town'
        ? land.towns
        : land.cities;
  if (arr.length === 0) return state;

  const deal = Math.min(remainingDamage, hpNeeded - arr[0].damage);
  arr[0].damage += deal;
  let killed = false;
  let fearGain = 0;
  if (arr[0].damage >= hpNeeded) {
    arr.shift();
    killed = true;
    if (targetType === 'town') fearGain = 1;
    if (targetType === 'city') fearGain = 2;
    syncLandStrifeCount(land);
  }

  let next: GameState = { ...state, lands };
  if (fearGain > 0) next = addFear(next, fearGain);
  next = addLog(
    next,
    `[다한 반격] ${formatLandRef(land)} ${targetType === 'explorer' ? '탐험가' : targetType === 'town' ? '마을' : '도시'}에게 피해 ${deal}${killed ? ' → 파괴!' : ''}`,
    killed ? 'good' : 'info'
  );
  next = checkVictoryOrDefeat(next);
  if (next.phase === 'game_over') return next;

  const leftDmg = remainingDamage - deal;
  const updatedLand = next.lands.find((l) => l.id === landId);
  const anyLeft =
    updatedLand &&
    updatedLand.explorers.length + updatedLand.towns.length + updatedLand.cities.length > 0;

  if (leftDmg <= 0 || !anyLeft) {
    next = { ...next, pendingInteraction: null };
    const afterThunder = resolveThunderspeakerDahanLoss(next, landId, dahanLostOnCurrent, remainingRavageQueue);
    if (afterThunder.phase === 'game_over' || afterThunder.pendingInteraction) return afterThunder;
    return processRavageQueue(afterThunder, remainingRavageQueue);
  }

  return {
    ...next,
    pendingInteraction: {
      ...state.pendingInteraction,
      remainingDamage: leftDmg,
    },
  };
}

export function autoResolveDahanCounterDamage(state: GameState): GameState {
  if (state.pendingInteraction?.type !== 'resolve_dahan_counter') return state;
  const { landId, remainingDamage, remainingRavageQueue, dahanLostOnCurrent } =
    state.pendingInteraction;
  const lands = cloneLands(state.lands);
  const land = lands.find((l) => l.id === landId);
  if (!land) return state;

  const { fearGain, kills } = applyAutoCounterDamage(lands, land, remainingDamage);
  let next: GameState = { ...state, lands, pendingInteraction: null };
  if (fearGain > 0) next = addFear(next, fearGain);
  next = addLog(
    next,
    `[다한 반격 자동 배분] ${formatLandRef(land)} 침략자 ${kills}체 처치!`,
    'good'
  );
  next = checkVictoryOrDefeat(next);
  if (next.phase === 'game_over') return next;

  const afterThunder = resolveThunderspeakerDahanLoss(next, landId, dahanLostOnCurrent, remainingRavageQueue);
  if (afterThunder.phase === 'game_over' || afterThunder.pendingInteraction) return afterThunder;
  return processRavageQueue(afterThunder, remainingRavageQueue);
}

// 만연하는 푸른 수풀(Green) 구역별 희생 여부 확인 처리
export function resolveGreenSacrificeChoice(state: GameState, sacrifice: boolean): GameState {
  if (state.pendingInteraction?.type !== 'confirm_green_sacrifice') return state;
  const { actionKind, landId, remainingLandIds } = state.pendingInteraction;
  let next: GameState = { ...state, pendingInteraction: null };

  if (sacrifice) {
    const lands = cloneLands(next.lands);
    const land = lands.find((l) => l.id === landId);
    if (land) {
      land.presenceBySpirit.green = Math.max(0, getSpiritPresence(land, 'green') - 1);
      syncLandTotalPresence(land);
      next = addLog(
        { ...next, lands },
        `[숨 막히는 수풀] ${formatLandRef(land)}의 수풀 현신 1개를 희생하여 ${actionKind === 'ravage' ? '약탈' : '건설'}을 완전히 저지했습니다!`,
        'good'
      );
      next = checkVictoryOrDefeat(next);
      if (next.phase === 'game_over') return next;
    }
    return actionKind === 'ravage'
      ? processRavageQueue(next, remainingLandIds)
      : processBuildQueue(next, remainingLandIds);
  }

  // 희생하지 않고 해당 구역 약탈/건설 진행
  if (actionKind === 'ravage') {
    const stepRes = executeSingleRavageLand(next, landId, remainingLandIds);
    if (stepRes.pendingInteraction || stepRes.phase === 'game_over') return stepRes;
    return processRavageQueue(stepRes, remainingLandIds);
  } else {
    const stepRes = executeSingleBuildLand(next, landId);
    return processBuildQueue(stepRes, remainingLandIds);
  }
}

// 3-5. 건설 (Build) 실행
export function resolveBuildPhase(state: GameState): GameState {
  if (state.phase !== 'invader_build' || state.pendingInteraction) return state;

  if (!state.buildSlot) {
    const next = addLog(state, '건설 칸에 카드가 없어 건설 단계를 건너뜁니다.', 'info');
    return { ...next, phase: 'invader_explore' };
  }

  const queue = state.lands
    .filter((l) => matchesInvaderCard(l, state.buildSlot!))
    .map((l) => l.id);
  return processBuildQueue(state, queue);
}

function processBuildQueue(state: GameState, queue: number[]): GameState {
  let next = state;
  const remainingQueue = [...queue];

  while (remainingQueue.length > 0) {
    const landId = remainingQueue.shift()!;
    const land = next.lands.find((x) => x.id === landId);
    if (!land) continue;
    if (land.skipInvaderActions || land.skipBuildThisTurn) {
      next = addLog(next, `[건설] ${formatLandRef(land)} 구역은 능력으로 건설이 차단되었습니다.`, 'good');
      continue;
    }

    const totalInv = land.explorers.length + land.towns.length + land.cities.length;
    if (totalInv === 0) continue;

    // 질병 토큰은 푸른 수풀 희생보다 먼저 판정하거나 수풀 희생을 물을 필요가 없음
    if (land.disease > 0) {
      next = executeSingleBuildLand(next, landId);
      continue;
    }

    const greenSp = next.spirits.find((sp) => sp.id === 'green');
    if (greenSp && isSacredSite(land, 'green')) {
      return {
        ...next,
        pendingInteraction: {
          type: 'confirm_green_sacrifice',
          actionKind: 'build',
          landId: land.id,
          remainingLandIds: remainingQueue,
        },
      };
    }

    next = executeSingleBuildLand(next, landId);
  }

  return { ...next, phase: 'invader_explore', pendingInteraction: null };
}

function executeSingleBuildLand(state: GameState, landId: number): GameState {
  const lands = cloneLands(state.lands);
  const land = lands.find((l) => l.id === landId);
  if (!land) return state;

  if (land.disease > 0) {
    land.disease -= 1;
    return addLog(
      { ...state, lands },
      `[건설 · ${state.buildSlot?.label ?? ''}] ${formatLandRef(land)}: 질병 토큰이 건설 저지 및 제거!`,
      'good'
    );
  }

  if (land.towns.length > land.cities.length) {
    land.cities.push({ id: nextPieceId('city'), type: 'city', damage: 0 });
    return addLog(
      { ...state, lands },
      `[건설 · ${state.buildSlot?.label ?? ''}] ${formatLandRef(land)}: 도시 건설!`,
      'warn'
    );
  }

  land.towns.push({ id: nextPieceId('town'), type: 'town', damage: 0 });
  return addLog(
    { ...state, lands },
    `[건설 · ${state.buildSlot?.label ?? ''}] ${formatLandRef(land)}: 마을 건설!`,
    'warn'
  );
}

// 3-6. 탐험 (Explore) 실행 + 적대국 2단계 확대(Escalation) 규칙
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

  // 적대국 2단계 확대 규칙(Escalation)
  const escalationLogs: string[] = [];
  if (card.stage === 2 && state.adversaryId !== 'none') {
    if (state.adversaryId === 'prussia') {
      for (const bid of state.boardIds) {
        const target = lands.find(
          (l) => l.boardId === bid && l.towns.length === 0 && l.cities.length === 0
        );
        if (target) {
          target.towns.push({ id: nextPieceId('town'), type: 'town', damage: 0 });
          escalationLogs.push(`${formatLandRef(target)}(프로이센 확대: 마을 +1)`);
        }
      }
    } else if (state.adversaryId === 'sweden') {
      for (const bid of state.boardIds) {
        const target = lands.find(
          (l) =>
            l.boardId === bid &&
            l.dahan.length > 0 &&
            l.explorers.length + l.towns.length + l.cities.length > 0
        );
        if (target) {
          target.dahan.pop();
          target.towns.push({ id: nextPieceId('town'), type: 'town', damage: 0 });
          escalationLogs.push(`${formatLandRef(target)}(스웨덴 확대: 다한1→마을1)`);
        }
      }
    }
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
  if (escalationLogs.length > 0) {
    next = addLog(
      next,
      `[적대국 확대(${ADVERSARIES[state.adversaryId].escalationTitle})] ${escalationLogs.join(', ')}`,
      'danger'
    );
  }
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
    growthPicksRemaining: SPIRITS[sp.id].growthPickCount ?? 1,
    pickedGrowthOptionIds: [],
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
        whatToDo: `${spiritPrefix}성장 옵션 중 1개를 골라 실행하세요.${isTwoHanded ? ' (정령 둘 다 성장을 마쳐야 다음 단계로 넘어갑니다)' : ''}`,
        boardgameRuleTip:
          '실제 보드게임에서는 매 턴 시작 시 성장 옵션을 골라 현신을 보드 위에 놓거나(트랙 숫자/원소 해금), 버린 카드를 되찾고 새 능력 카드를 뽑습니다.',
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
