// 정령섬 + 가지와 발톱 확장 핵심 게임 타입 정의

export type TerrainType = 'mountain' | 'wetland' | 'sands' | 'jungle';

export type ElementType =
  | 'sun'
  | 'moon'
  | 'fire'
  | 'air'
  | 'water'
  | 'earth'
  | 'plant'
  | 'animal';

export type PowerSpeed = 'fast' | 'slow';

export type BoardId = 'A' | 'B' | 'C' | 'D';

export type SpiritId =
  | 'earth'
  | 'lightning'
  | 'river'
  | 'shadows'
  | 'green'
  | 'thunderspeaker'
  | 'bringer'
  | 'ocean'
  | 'fangs'
  | 'keeper';

export type TokenType = 'beasts' | 'wilds' | 'disease' | 'strife';

export type InvaderType = 'explorer' | 'town' | 'city';

export type PieceGroupType = InvaderType | 'dahan' | TokenType;

// 침략자 개체 (누적 피해 및 개별 투쟁 토큰 추적을 위해 개체 목록으로 관리)
export interface InvaderPiece {
  id: string;
  type: InvaderType;
  damage: number; // 현재 턴 누적 피해 (시간 흐름 단계에 0으로 초기화)
  strife?: number; // 이 침략자에게 부착된 투쟁 토큰 수
}

// 적대국 정의
export type AdversaryId = 'none' | 'prussia' | 'sweden';

export interface AdversaryLevelRule {
  level: number;
  difficulty: number;
  title: string;
  description: string;
}

export interface AdversaryDefinition {
  id: AdversaryId;
  name: string;
  englishName: string;
  flagLabel: string;
  escalationTitle: string;
  escalationDescription: string;
  maxLevel: number;
  levels: AdversaryLevelRule[];
}

export interface DahanPiece {
  id: string;
  damage: number; // 현재 턴 누적 피해 (체력 2)
}

// 구역 상태
export interface LandState {
  id: number; // 1 ~ 8 (2보드 투핸드일 때 1 ~ 16)
  localNumber: number; // 보드 내 고유 구역 번호 (1 ~ 8)
  shortLabel: string; // 1보드: '1'~'8', 2보드: 'A1'~'A8', 'B1'~'B8'
  boardId: BoardId;
  terrain: TerrainType;
  isCoastal: boolean;
  adjacentIds: number[];
  // 보드 SVG 렌더링용 다각형 및 중심 좌표
  svgPath: string;
  center: { x: number; y: number };
  // 구역 내 배치된 말과 토큰
  explorers: InvaderPiece[];
  towns: InvaderPiece[];
  cities: InvaderPiece[];
  dahan: DahanPiece[];
  blight: number;
  presenceBySpirit: Partial<Record<SpiritId, number>>; // 정령별 현신 수
  presence: number; // 모든 정령 현신의 합계 (하위 호환 유지)
  // 가지와 발톱 4종 토큰
  beasts: number;
  wilds: number;
  disease: number;
  strife: number;
  // 턴 내 임시 상태
  defend: number;
  skipInvaderActions: boolean; // 완전한 고요의 해 등
  skipBuildThisTurn: boolean; // 건설자 사냥 등
}

export interface BoardDefinition {
  id: BoardId;
  name: string;
  description: string;
  image: string; // 실물 섬 보드 이미지 경로 (1200x803 기준)
  lands: {
    id: number;
    terrain: TerrainType;
    isCoastal: boolean;
    adjacentIds: number[];
    svgPath: string;
    center: { x: number; y: number };
    initialSetup: {
      city?: number;
      town?: number;
      explorer?: number;
      dahan?: number;
      blight?: number;
      // 가지와 발톱 초기 배치
      beasts?: number;
      disease?: number;
    };
  }[];
}

export interface CardTargetCondition {
  range: number; // 성지 또는 현신으로부터의 사거리 (-1이면 섬 전체/자신)
  requiresSacredSiteOrigin?: boolean; // 출발지가 성지여야 하는지
  originTerrain?: TerrainType; // 출발지 지형 제한 (예: 정글에서 출발)
  targetSelf?: boolean; // 정령 자신 대상 여부
  requiredTargetTerrain?: TerrainType[]; // 목표 구역 지형 제한
  requiredTargetHas?: ('blight' | 'noBlight' | 'dahan' | 'invader' | 'beasts' | 'wilds' | 'coastal' | 'inland')[];
}

export interface EffectChoiceOption {
  id: string;
  label: string;
  effects: EffectStep[];
}

export type EffectStep =
  | { type: 'fear'; amount: number }
  | { type: 'fearPerBeast'; amountPerBeast: number } // 구역 내 야수 1개당 공포
  | { type: 'damage'; amount: number } // 총 피해량 배분 또는 직접 타격
  | { type: 'damageAll'; amount: number } // 구역 내 모든 침략자에게 각각 피해
  | { type: 'damagePerBeast'; amountPerBeast: number } // 야수 1개당 피해
  | { type: 'damagePerDahan'; amountPerDahan: number } // 다한 1명당 피해
  | { type: 'damagePerWilds'; amountPerWilds: number } // 덤불 1개당 피해
  | { type: 'damagePerDahanTimesPresence' } // 다한 수 × 현신 수만큼 피해 (힘과 영광의 현현 등)
  | { type: 'destroy'; target: 'explorer' | 'town' | 'city' | 'townOrExplorer' | 'anyInvader'; count: number }
  | { type: 'destroyPerDahan'; target: 'explorer' | 'town' } // 다한 1명당 지정 침략자 1체 파괴
  | { type: 'drown'; target: 'explorer' | 'town' | 'city' | 'townOrExplorer' | 'anyInvader'; count: number } // 바다 정령 익사 (체력 풀 누적 후 에너지 획득)
  | { type: 'downgradeBuilding'; target: 'town' | 'city'; count: number } // 건물 강등 (도시→마을, 마을→탐험가)
  | { type: 'defend'; amount: number }
  | { type: 'defendPerDahan'; amount: number }
  | { type: 'addToken'; token: TokenType; count: number }
  | { type: 'removeBlight'; count: number }
  | { type: 'addDahan'; count: number }
  | { type: 'gainEnergy'; amount: number }
  | { type: 'gainEnergyPerPlayedCard'; soloAmount: number } // 자신이면 soloAmount, 타 정령이면 낸 카드 수만큼 에너지
  | { type: 'addExtraPresence'; range: number } // 능력 효과로 현신 1개 추가 배치
  | { type: 'push'; allowedTypes: PieceGroupType[]; maxCount: number }
  | { type: 'gather'; allowedTypes: PieceGroupType[]; maxCount: number }
  | { type: 'skipInvaders' }
  | { type: 'skipBuild' }
  | { type: 'makeSlowFast'; count: number }
  | { type: 'reclaimOne' }
  | { type: 'presenceToBeast'; count: number } // 현신 1개를 야수로 전환
  | { type: 'choice'; options: EffectChoiceOption[] } // A 또는 B 선택 효과
  | { type: 'conditionalIfDahanAtLeast'; minDahan: number; thenEffects: EffectStep[] }
  | { type: 'conditionalIfCoastal'; thenEffects: EffectStep[] }
  | { type: 'conditionalIfBeastPresent'; thenEffects: EffectStep[] }
  | { type: 'conditionalIfBlight'; hasBlight: boolean; thenEffects: EffectStep[]; elseEffects?: EffectStep[] }
  | { type: 'conditionalIfTerrain'; terrains: TerrainType[]; thenEffects: EffectStep[]; elseEffects?: EffectStep[] }
  | { type: 'conditionalIfDahanOutnumbersInvaders'; thenEffects: EffectStep[] };

export interface PowerCard {
  id: string;
  name: string;
  englishName: string;
  image: string; // 공식 카드 이미지 경로
  category: 'unique' | 'minor' | 'major';
  cost: number;
  speed: PowerSpeed;
  elements: ElementType[];
  targetCondition: CardTargetCondition;
  description: string;
  ruleTip?: string; // 초보자를 위한 규칙 해설
  effects: EffectStep[];
  // 주요 능력 카드 원소 임계치 보너스
  threshold?: {
    elements: Partial<Record<ElementType, number>>;
    description: string;
    bonusEffects: EffectStep[];
  };
}

export interface InnateThreshold {
  elements: Partial<Record<ElementType, number>>;
  description: string;
  effects: EffectStep[];
  replacePrevious?: boolean; // "대신(Instead)" 단계인지 누적인지
}

export interface InnatePower {
  id: string;
  name: string;
  englishName: string;
  speed: PowerSpeed;
  targetCondition: CardTargetCondition;
  description: string;
  thresholds: InnateThreshold[];
}

export interface GrowthAction {
  type:
    | 'reclaimAll'
    | 'reclaimOne'
    | 'gainPower'
    | 'addPresence'
    | 'addOceanPresence' // 바다(Ocean) 구역에 현신 1개 배치
    | 'moveOceanPresence' // 바다 <-> 해안 간 현신 1개 이동 (밀물/썰물)
    | 'gainEnergy'
    | 'extraCardPlay';
  direction?: 'to_ocean' | 'to_coast' | 'either';
  range?: number;
  requiredTerrain?: TerrainType;
  requiredTerrains?: TerrainType[]; // 복수 지형 허용 (예: 정글 또는 습지)
  requiresBeastOrTerrain?: TerrainType;
  requiresNoBlight?: boolean; // 황폐 없는 구역 제한 (금지된 야생의 수호자)
  requiresWildsOrPresence?: boolean; // 덤불 또는 내 현신 구역 제한 (금지된 야생의 수호자 ③)
  requiresDahan?: boolean; // 다한이 있는 구역 제한 (천둥의 대변자)
  requiresDahanOrInvader?: boolean; // 다한 또는 침략자 구역 제한 (악몽을 부르는 자)
  requiresCoastal?: boolean; // 해안 구역 제한 (굶주린 바다의 손아귀)
  amount?: number;
  label: string;
}

export interface GrowthOption {
  id: string;
  title: string;
  description: string;
  minEnergyCost?: number; // 선택 시 최소 필요 에너지 (금지된 야생의 수호자 등)
  actions: GrowthAction[];
}

export interface TrackSlot {
  value: number;
  element?: ElementType;
  reclaimOne?: boolean; // 강물의 쇄도 4번째 카드 슬롯 등
}

export interface SpiritDefinition {
  id: SpiritId;
  name: string;
  englishName: string;
  complexity: '낮음' | '보통' | '높음';
  source: '기본판' | '가지와 발톱';
  summary: string;
  specialRules: {
    title: string;
    description: string;
  }[];
  setupInstruction: string;
  panelImage: string; // 실물 정령 보드 이미지 (957x630 기준)
  portraitImage: string; // 정령 초상화 아이콘
  diskImage: string; // 현신 나무 디스크 이미지
  energyTrackCoords: { left: number; top: number }[];
  playsTrackCoords: { left: number; top: number }[];
  energyTrack: TrackSlot[];
  cardPlaysTrack: TrackSlot[];
  growthPickCount?: number; // 기본 1, 금지된 야생의 수호자는 4개 중 2개 선택(2)
  growthOptions: GrowthOption[];
  uniqueCardIds: string[];
  innatePowers: InnatePower[];
  themeColor: string;
}

// 침략자 카드 (탐험/건설/약탈)
export interface InvaderCard {
  id: string;
  stage: 1 | 2 | 3;
  terrains: TerrainType[];
  isCoastal?: boolean; // 2단계 해안가 카드
  label: string;
}

// 공포 카드
export interface FearCard {
  id: string;
  name: string;
  englishName: string;
  image: string;
  level1: string;
  level2: string;
  level3: string;
  getSelectableLands?: (
    level: 1 | 2 | 3,
    state: GameState
  ) => { validLandIds: number[]; prompt: string } | null;
  resolveOnLand?: (
    level: 1 | 2 | 3,
    landId: number,
    state: GameState
  ) => { nextState: GameState; summary: string };
  resolve: (level: 1 | 2 | 3, state: GameState) => { nextState: GameState; summary: string };
}

// 사건 카드 (가지와 발톱)
export interface EventChoice {
  id: string;
  label: string;
  costDescription: string;
  canAfford: (state: GameState) => boolean;
  getPendingTarget?: (
    state: GameState
  ) => { mode: 'land' | 'discard_card'; validLandIds?: number[]; prompt: string } | null;
  applyWithTarget?: (
    state: GameState,
    targetId: number | string
  ) => { nextState: GameState; summary: string };
  apply: (state: GameState) => { nextState: GameState; summary: string };
}

export interface EventCard {
  id: string;
  name: string;
  englishName: string;
  image: string;
  topDescription: string;
  choices: EventChoice[];
  tokenEffectDescription: string;
  applyTokenEffect: (state: GameState) => { nextState: GameState; summary: string };
  dahanEffectDescription: string;
  applyDahanEffect: (state: GameState) => { nextState: GameState; summary: string };
}

// 역병 카드
export interface BlightCard {
  id: string;
  name: string;
  englishName: string;
  image: string;
  blightedEffectDescription: string;
  blightPerPlayerOnFlip: number; // 뒤집힐 때 추가되는 황폐 토큰 (1인당)
  onTurnBlightedEffect: (state: GameState) => { nextState: GameState; summary: string };
}

export type GamePhase =
  | 'spirit_growth' // 1-1. 성장 선택 및 실행
  | 'spirit_energy' // 1-2. 에너지 획득 (자동/확인)
  | 'spirit_cards' // 1-3. 카드 선택 및 비용 지불
  | 'fast_powers' // 2. 빠른 능력 실행
  | 'invader_blighted' // 3-1. 황폐한 섬 효과
  | 'invader_event' // 3-2. 사건 카드 해결 (가지와 발톱)
  | 'invader_fear' // 3-3. 공포 카드 해결
  | 'invader_ravage' // 3-4. 약탈
  | 'invader_build' // 3-5. 건설
  | 'invader_explore' // 3-6. 탐험
  | 'invader_advance' // 3-7. 침략자 카드 전진
  | 'slow_powers' // 4. 느린 능력 실행
  | 'time_passes' // 5. 시간 흐름
  | 'game_over'; // 승리 또는 패배

export interface GameLogEntry {
  id: string;
  turn: number;
  phase: GamePhase;
  message: string;
  detail?: string;
  tone: 'info' | 'good' | 'warn' | 'danger' | 'rule';
}

// 현재 대기 중인 인터랙션 (구역 선택, 밀어내기/모으기, 카드 4장 중 1장 고르기, 주요 능력 잊기 및 원작 선택 인터랙션)
export type PendingInteraction =
  | {
      type: 'select_presence_land';
      range: number;
      requiredTerrain?: TerrainType;
      requiredTerrains?: TerrainType[];
      requiresBeastOrTerrain?: TerrainType;
      requiresNoBlight?: boolean;
      requiresWildsOrPresence?: boolean;
      requiresDahan?: boolean;
      requiresDahanOrInvader?: boolean;
      requiresCoastal?: boolean;
      oceanOnly?: boolean; // 바다 구역(Board -1/-2) 전용 배치
      remainingGrowthActions: GrowthAction[];
      remainingPowerEffects?: { powerName: string; effects: EffectStep[] };
    }
  | {
      type: 'draft_power_card';
      deckType: 'minor' | 'major';
      offeredCards: PowerCard[];
      remainingGrowthActions: GrowthAction[];
    }
  | {
      type: 'forget_card_for_major';
      acquiredCard: PowerCard;
      remainingGrowthActions: GrowthAction[];
    }
  | {
      type: 'select_power_target';
      sourceType: 'card' | 'innate';
      sourceId: string;
      powerName: string;
      targetCondition: CardTargetCondition;
      effects: EffectStep[];
      validLandIds: number[];
      costsEnergy?: boolean; // 그림자 특수 규칙(다한 구역 에너지 1 소모) 여부 체크용
      normalValidLandIds?: number[];
    }
  | {
      type: 'select_target_spirit';
      powerName: string;
      effects: EffectStep[];
    }
  | {
      type: 'resolve_push_gather';
      mode: 'push' | 'gather';
      powerName: string;
      landId: number; // 기준 구역
      allowedTypes: PieceGroupType[];
      remainingCount: number;
      remainingEffects: EffectStep[];
    }
  | {
      type: 'resolve_damage_allocation';
      powerName: string;
      landId: number;
      remainingDamage: number;
      remainingEffects: EffectStep[];
    }
  | {
      type: 'resolve_destroy_choice';
      powerName: string;
      landId: number;
      target: 'explorer' | 'town' | 'city' | 'townOrExplorer' | 'anyInvader';
      remainingCount: number;
      remainingEffects: EffectStep[];
      isDrown?: boolean;
    }
  | {
      type: 'resolve_event_card';
      eventCard: EventCard;
      step: 'choice' | 'token' | 'dahan';
    }
  | {
      type: 'select_blight_cascade';
      fromLandId: number;
      validLandIds: number[];
      depth: number;
      resumeRavage?: {
        queue: number[];
        currentLandId: number;
        dahanLostOnCurrent: number;
        remainingCounterDmg: number;
      };
    }
  | {
      type: 'confirm_green_sacrifice';
      actionKind: 'ravage' | 'build';
      landId: number;
      expectedDamage?: number;
      remainingLandIds: number[];
    }
  | {
      type: 'select_presence_destroy';
      spiritIndex: number;
      validLandIds: number[];
      remainingCount: number;
      reason: string;
      resumeRavageQueue?: number[];
      resumePhase?: GamePhase;
    }
  | {
      type: 'resolve_add_strife';
      powerName: string;
      landId: number;
      remainingCount: number;
      remainingEffects: EffectStep[];
    }
  | {
      type: 'select_nightmare_push';
      fromLandId: number;
      pieceType: 'explorer' | 'town';
      validLandIds: number[];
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
  | {
      type: 'select_reclaim_one';
      spiritIndex: number;
      remainingGrowthActions?: GrowthAction[];
      resumePower?: {
        powerName: string;
        landId: number;
        remainingEffects: EffectStep[];
      };
    }
  | {
      type: 'select_keeper_push';
      fromLandId: number;
      remainingDahan: number;
      validLandIds: number[];
      remainingGrowthActions: GrowthAction[];
      remainingPowerEffects?: { powerName: string; effects: EffectStep[] };
    }
  | {
      type: 'select_ocean_tide';
      direction: 'to_ocean' | 'to_coast' | 'either';
      validLandIds: number[];
      canMoveFromOcean: boolean;
      remainingGrowthActions: GrowthAction[];
    }
  | {
      type: 'select_fear_land';
      fearCardId: string;
      fearCardName: string;
      level: 1 | 2 | 3;
      prompt: string;
      validLandIds: number[];
      remainingEarnedFearCards: FearCard[];
    }
  | {
      type: 'select_power_choice';
      powerName: string;
      landId: number;
      options: EffectChoiceOption[];
      remainingEffects: EffectStep[];
    }
  | {
      type: 'select_blight_effect_choice';
      blightCardName: string;
      prompt: string;
      options: { id: string; label: string; disabled?: boolean }[];
    }
  | {
      type: 'resolve_dahan_counter';
      landId: number;
      remainingDamage: number;
      remainingRavageQueue: number[];
      dahanLostOnCurrent: number;
    }
  | {
      type: 'select_event_target';
      eventCard: EventCard;
      step: 'choice' | 'token' | 'dahan';
      choiceId: string;
      mode: 'land' | 'discard_card';
      validLandIds?: number[];
      prompt: string;
    };

export interface SpiritRuntimeState {
  id: SpiritId;
  energy: number;
  // 트랙에서 보드 위로 꺼낸 현신 수 (0부터 시작, 트랙에서 드러난 값 계산용)
  energyPresenceRemoved: number;
  playsPresenceRemoved: number;
  handCardIds: string[];
  playedCardIds: string[];
  discardCardIds: string[];
  // 이번 턴 아직 실행하지 않은 능력
  pendingFastCardIds: string[];
  pendingSlowCardIds: string[];
  usedInnateIds: string[];
  // 특수 규칙 임시 버프
  extraFastAllowance: number; // 번개의 은총 등으로 느린 카드를 빠르게 돌릴 수 있는 수
  extraCardPlayBonus?: number; // 만연하는 푸른 수풀 +1 카드 사용 등
  madeFastCardIds: string[]; // 빠른 능력으로 전환된 카드 ID 목록
  bonusElements: Partial<Record<ElementType, number>>; // 사건 등으로 얻은 임시 원소
  convertedPresenceToBeastThisTurn: boolean; // 사나운 송곳니 특수 규칙
  preventRavageBuildWithGreenSacrifice?: boolean; // 만연하는 푸른 수풀 현신 희생 자동 방어
  growthCompleted: boolean; // 이번 턴 성장 완료 여부 (투핸드 지원)
  selectedGrowthId: string | null; // 이번 턴 선택한 성장 ID
  growthPicksRemaining?: number; // 수호자(Keeper) 등 1턴 다중 성장 남은 선택 수
  pickedGrowthOptionIds?: string[]; // 이번 턴 이미 고른 성장 옵션 ID 목록
  oceanPresenceByBoard?: Partial<Record<BoardId, number>>; // 바다 정령의 보드별 바다 구역 현신 수
  drownHealthPool?: number; // 바다 정령 익사 침략자 누적 체력 (플레이어 수당 에너지 1 교환)
}

export interface GameState {
  turn: number;
  phase: GamePhase;
  boardId: BoardId;
  boardIds: BoardId[]; // 1보드: ['A'] 또는 ['B'], 2보드 투핸드: ['A', 'B']
  useBranchAndClaw: boolean;
  adversaryId: AdversaryId;
  adversaryLevel: number;
  difficulty: number;
  lands: LandState[];
  spirits: SpiritRuntimeState[]; // 1정령(길이 1) 또는 2정령 투핸드(길이 2)
  activeSpiritIndex: number; // 현재 포커스된 정령 인덱스
  spirit: SpiritRuntimeState; // spirits[activeSpiritIndex]와 항상 동기화 (하위 호환용)
  // 침략자 보드
  invaderDeck: InvaderCard[];
  exploreSlot: InvaderCard | null;
  buildSlot: InvaderCard | null;
  ravageSlot: InvaderCard | null;
  // 공포
  fearPool: number; // 현재 쌓인 공포 (1인 기준 4 되면 공포 카드 획득)
  fearPoolMax: number; // 4
  earnedFearCards: FearCard[]; // 아직 해결 대기 중인 획득 공포 카드
  fearDeck: FearCard[];
  fearCardsDrawnCount: number; // 레벨 계산용 (총 9장 중 3장씩 1/2/3 구분)
  terrorLevel: 1 | 2 | 3;
  // 역병 카드
  blightPool: number; // 건강한 섬: 3 (에라타 반영 2*1+1)
  isBlightedIsland: boolean;
  blightCard: BlightCard;
  // 덱
  minorDeckIds: string[];
  minorDiscardIds: string[];
  majorDeckIds: string[];
  majorDiscardIds: string[];
  eventDeck: EventCard[];
  eventDiscard: EventCard[];
  // 성장 단계 진행 추적
  selectedGrowthId: string | null;
  pendingGrowthActions: GrowthAction[];
  pendingInteraction: PendingInteraction | null;
  // 침략자 단계 세부 스텝 추적 (공포/약탈/건설/탐험 확인용)
  invaderSubStepIndex: number;
  // 결과 및 로그
  gameResult: { status: 'playing' | 'victory' | 'defeat'; reason: string };
  logs: GameLogEntry[];
}
