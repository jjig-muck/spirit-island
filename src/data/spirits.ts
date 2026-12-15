import type { ElementType, SpiritDefinition, SpiritId } from '../types/game';

export const ELEMENT_META: Record<
  ElementType,
  { label: string; symbol: string; icon: string; color: string; bg: string }
> = {
  sun: { label: '태양', symbol: '☀️', icon: './assets/icons/sun.png', color: '#f59e0b', bg: '#fef3c7' },
  moon: { label: '달', symbol: '🌙', icon: './assets/icons/moon.png', color: '#818cf8', bg: '#e0e7ff' },
  fire: { label: '불', symbol: '🔥', icon: './assets/icons/fire.png', color: '#ef4444', bg: '#fee2e2' },
  air: { label: '바람', symbol: '💨', icon: './assets/icons/air.png', color: '#38bdf8', bg: '#e0f2fe' },
  water: { label: '물', symbol: '💧', icon: './assets/icons/water.png', color: '#3b82f6', bg: '#dbeafe' },
  earth: { label: '대지', symbol: '🪨', icon: './assets/icons/earth.png', color: '#a16207', bg: '#fef3c7' },
  plant: { label: '식물', symbol: '🌿', icon: './assets/icons/plant.png', color: '#22c55e', bg: '#dcfce7' },
  animal: { label: '동물', symbol: '🐾', icon: './assets/icons/animal.png', color: '#f97316', bg: '#ffedd5' },
};

export const SPIRITS: Record<SpiritId, SpiritDefinition> = {
  earth: {
    id: 'earth',
    name: '바위의 생명력',
    englishName: 'Vital Strength of the Earth',
    complexity: '낮음',
    source: '기본판',
    themeColor: '#78716c',
    panelImage: './assets/spirits/earth.jpg',
    portraitImage: './assets/spirits/icon_earth.png',
    diskImage: './assets/tokens/disk_earth.png',
    energyTrackCoords: [
      { left: 447, top: 158 },
      { left: 513, top: 158 },
      { left: 582, top: 158 },
      { left: 649, top: 158 },
      { left: 719, top: 158 },
    ],
    playsTrackCoords: [
      { left: 445, top: 253 },
      { left: 515, top: 253 },
      { left: 580, top: 253 },
      { left: 650, top: 253 },
      { left: 720, top: 253 },
    ],
    summary:
      '성지(현신 2개 이상)마다 자동 방어 3을 부여해 다한과 땅을 지키는 입문자용 수비형 정령입니다.',
    specialRules: [
      {
        title: '대지의 원기 (Earth’s Vitality)',
        description:
          '당신의 성지(현신 2개 이상이 있는 구역)는 매 턴 자동으로 방어(Defend) 3을 얻습니다.',
      },
    ],
    setupInstruction:
      '가장 높은 번호의 산악 구역(6번)에 현신 2개(성지)를, 그리고 5번 구역에 현신 1개를 배치합니다.',
    energyTrack: [
      { value: 2 },
      { value: 3 },
      { value: 4 },
      { value: 6 },
      { value: 7 },
      { value: 8 },
    ],
    cardPlaysTrack: [
      { value: 1 },
      { value: 1 },
      { value: 2 },
      { value: 2 },
      { value: 3 },
      { value: 4 },
    ],
    growthOptions: [
      {
        id: 'earth_g1',
        title: '되찾기 + 현신 1 (사거리 2)',
        description: '버린 카드를 모두 손으로 되찾고, 사거리 2 이내 구역에 현신 1개를 배치합니다.',
        actions: [
          { type: 'reclaimAll', label: '버린 카드 모두 되찾기' },
          { type: 'addPresence', range: 2, label: '사거리 2 이내 현신 1개 배치' },
        ],
      },
      {
        id: 'earth_g2',
        title: '능력 카드 1장 + 현신 1 (사거리 0)',
        description: '새로운 능력 카드 1장을 획득하고, 내 현신이 있는 구역(사거리 0)에 현신 1개(성지 구축)를 배치합니다.',
        actions: [
          { type: 'gainPower', label: '보조 또는 주요 능력 카드 1장 획득' },
          { type: 'addPresence', range: 0, label: '사거리 0 구역에 현신 1개 배치' },
        ],
      },
      {
        id: 'earth_g3',
        title: '현신 1 (사거리 1) + 에너지 +2',
        description: '사거리 1 이내 구역에 현신 1개를 배치하고 에너지 +2를 얻습니다.',
        actions: [
          { type: 'addPresence', range: 1, label: '사거리 1 이내 현신 1개 배치' },
          { type: 'gainEnergy', amount: 2, label: '에너지 +2' },
        ],
      },
    ],
    uniqueCardIds: [
      'earth_draw_fruitful',
      'earth_guard_healing',
      'earth_perfect_stillness',
      'earth_rituals_destruction',
    ],
    innatePowers: [
      {
        id: 'earth_innate_strength',
        name: '대지의 힘 나누기',
        englishName: 'Gift of Strength',
        speed: 'fast',
        targetCondition: { range: -1, targetSelf: true },
        description: '원소 조건을 만족하면 이번 턴 느린 능력을 빠르게 쓰거나 버린 카드를 회수합니다.',
        thresholds: [
          {
            elements: { sun: 1, earth: 2, plant: 2 },
            description: '태양 1, 대지 2, 식물 2: 이번 턴 느린 능력 1개를 빠른 능력 단계에 사용 가능',
            effects: [{ type: 'makeSlowFast', count: 1 }],
          },
          {
            elements: { sun: 2, earth: 3, plant: 2 },
            description: '태양 2, 대지 3, 식물 2: 추가로 버린 카드 1장을 손으로 되찾기',
            effects: [{ type: 'reclaimOne' }],
          },
        ],
      },
    ],
  },

  lightning: {
    id: 'lightning',
    name: '번개의 신속한 일격',
    englishName: "Lightning's Swift Strike",
    complexity: '낮음',
    source: '기본판',
    themeColor: '#eab308',
    panelImage: './assets/spirits/lightning.jpg',
    portraitImage: './assets/spirits/icon_lightning.png',
    diskImage: './assets/tokens/disk_lightning.png',
    energyTrackCoords: [
      { left: 445, top: 156 },
      { left: 511, top: 156 },
      { left: 580, top: 156 },
      { left: 647, top: 156 },
      { left: 715, top: 156 },
      { left: 783, top: 156 },
      { left: 851, top: 156 },
    ],
    playsTrackCoords: [
      { left: 443, top: 253 },
      { left: 513, top: 253 },
      { left: 578, top: 253 },
      { left: 648, top: 253 },
    ],
    summary:
      '바람 원소를 모아 느린 파괴 능력을 빠른 능력으로 바꿔 치고 빠지는 폭발적 공격형 정령입니다.',
    specialRules: [
      {
        title: '신속함 (Swiftness of Lightning)',
        description:
          '이번 턴 확보한 바람 원소 1개마다, 느린(Slow) 능력 카드 1장을 빠른 능력 단계에 사용할 수 있습니다.',
      },
    ],
    setupInstruction: '가장 높은 번호의 사막 구역(보드 A: 7번 / 보드 B: 5번)에 현신 2개(성지)를 배치합니다.',
    energyTrack: [
      { value: 1 },
      { value: 1 },
      { value: 2 },
      { value: 2 },
      { value: 3 },
      { value: 4 },
      { value: 4 },
      { value: 5 },
    ],
    cardPlaysTrack: [
      { value: 2 },
      { value: 3 },
      { value: 4 },
      { value: 5 },
      { value: 6 },
    ],
    growthOptions: [
      {
        id: 'lightning_g1',
        title: '되찾기 + 능력 카드 1장 + 에너지 +1',
        description: '버린 카드를 모두 손으로 되찾고, 능력 카드 1장을 획득하며, 에너지 +1을 얻습니다.',
        actions: [
          { type: 'reclaimAll', label: '버린 카드 모두 되찾기' },
          { type: 'gainPower', label: '능력 카드 1장 획득' },
          { type: 'gainEnergy', amount: 1, label: '에너지 +1' },
        ],
      },
      {
        id: 'lightning_g2',
        title: '현신 2개 배치 (사거리 2 + 사거리 0)',
        description: '사거리 2 이내에 현신 1개, 사거리 0 구역에 현신 1개를 배치합니다.',
        actions: [
          { type: 'addPresence', range: 2, label: '사거리 2 이내 현신 1개 배치' },
          { type: 'addPresence', range: 0, label: '사거리 0 구역에 현신 1개 배치' },
        ],
      },
      {
        id: 'lightning_g3',
        title: '현신 1 (사거리 1) + 에너지 +3',
        description: '사거리 1 이내 구역에 현신 1개를 배치하고 에너지 +3을 얻습니다.',
        actions: [
          { type: 'addPresence', range: 1, label: '사거리 1 이내 현신 1개 배치' },
          { type: 'gainEnergy', amount: 3, label: '에너지 +3' },
        ],
      },
    ],
    uniqueCardIds: [
      'lightning_shatter_homesteads',
      'lightning_raging_storm',
      'lightning_boon',
      'lightning_harbingers',
    ],
    innatePowers: [
      {
        id: 'lightning_innate_destruction',
        name: '천둥의 파멸',
        englishName: 'Thundering Destruction',
        speed: 'slow',
        targetCondition: { range: 1, requiresSacredSiteOrigin: true },
        description: '불과 바람 원소가 모이면 성지 주변의 마을과 도시를 즉시 파괴합니다.',
        thresholds: [
          {
            elements: { fire: 3, air: 2 },
            description: '불 3, 바람 2: 마을 1개 파괴',
            effects: [{ type: 'destroy', target: 'town', count: 1 }],
            replacePrevious: true,
          },
          {
            elements: { fire: 4, air: 3 },
            description: '불 4, 바람 3: 대신 도시 1개(또는 마을 1개) 파괴 + 공포 1',
            effects: [
              { type: 'destroy', target: 'city', count: 1 },
              { type: 'fear', amount: 1 },
            ],
            replacePrevious: true,
          },
          {
            elements: { fire: 5, air: 4, water: 1 },
            description: '불 5, 바람 4, 물 1: 도시 1개 및 마을 1개 파괴 + 공포 2',
            effects: [
              { type: 'destroy', target: 'city', count: 1 },
              { type: 'destroy', target: 'town', count: 1 },
              { type: 'fear', amount: 2 },
            ],
            replacePrevious: true,
          },
        ],
      },
    ],
  },

  river: {
    id: 'river',
    name: '강물의 쇄도',
    englishName: 'River Surges in Sunlight',
    complexity: '낮음',
    source: '기본판',
    themeColor: '#0ea5e9',
    panelImage: './assets/spirits/river.jpg',
    portraitImage: './assets/spirits/icon_river.png',
    diskImage: './assets/tokens/disk_river.png',
    energyTrackCoords: [
      { left: 437, top: 158 },
      { left: 503, top: 158 },
      { left: 572, top: 158 },
      { left: 639, top: 158 },
      { left: 707, top: 158 },
      { left: 775, top: 158 },
    ],
    playsTrackCoords: [
      { left: 435, top: 253 },
      { left: 505, top: 253 },
      { left: 570, top: 253 },
      { left: 640, top: 253 },
      { left: 708, top: 253 },
      { left: 776, top: 253 },
    ],
    summary:
      '침략자를 밀어내어 건설과 약탈을 막고, 다한을 불려 강력한 대홍수로 휩쓸어버리는 제어형 정령입니다.',
    specialRules: [
      {
        title: '강물은 끊임없이 흐른다 (River’s Domain)',
        description: '습지(Wetland)에 놓인 당신의 현신은 1개만 있어도 성지(Sacred Site)로 취급됩니다.',
      },
    ],
    setupInstruction: '가장 높은 번호의 습지 구역(보드 A: 5번 / 보드 B: 6번)에 현신 1개를 배치합니다.',
    energyTrack: [
      { value: 1 },
      { value: 2 },
      { value: 2 },
      { value: 3 },
      { value: 4 },
      { value: 4 },
      { value: 5 },
    ],
    cardPlaysTrack: [
      { value: 1 },
      { value: 2 },
      { value: 2 },
      { value: 3, reclaimOne: true },
      { value: 3 },
      { value: 4 },
      { value: 5 },
    ],
    growthOptions: [
      {
        id: 'river_g1',
        title: '되찾기 + 능력 카드 1장 + 에너지 +1',
        description: '버린 카드를 모두 손으로 되찾고, 능력 카드 1장을 획득하며, 에너지 +1을 얻습니다.',
        actions: [
          { type: 'reclaimAll', label: '버린 카드 모두 되찾기' },
          { type: 'gainPower', label: '능력 카드 1장 획득' },
          { type: 'gainEnergy', amount: 1, label: '에너지 +1' },
        ],
      },
      {
        id: 'river_g2',
        title: '현신 2개 배치 (사거리 1 + 사거리 1)',
        description: '사거리 1 이내 구역에 현신 1개씩 총 2개를 배치합니다.',
        actions: [
          { type: 'addPresence', range: 1, label: '사거리 1 이내 현신 1개 배치' },
          { type: 'addPresence', range: 1, label: '사거리 1 이내 현신 1개 추가 배치' },
        ],
      },
      {
        id: 'river_g3',
        title: '현신 1 (사거리 2) + 능력 카드 1장',
        description: '사거리 2 이내 구역에 현신 1개를 배치하고, 새로운 능력 카드 1장을 획득합니다.',
        actions: [
          { type: 'addPresence', range: 2, label: '사거리 2 이내 현신 1개 배치' },
          { type: 'gainPower', label: '능력 카드 1장 획득' },
        ],
      },
    ],
    uniqueCardIds: [
      'river_bounty',
      'river_wash_away',
      'river_flash_floods',
      'river_boon_vigor',
    ],
    innatePowers: [
      {
        id: 'river_innate_flooding',
        name: '대홍수',
        englishName: 'Massive Flooding',
        speed: 'slow',
        targetCondition: { range: 1, requiresSacredSiteOrigin: true },
        description: '태양과 물 원소를 모아 성지 주변의 침략자를 밀어내거나 거대한 피해를 줍니다.',
        thresholds: [
          {
            elements: { sun: 1, water: 2 },
            description: '태양 1, 물 2: 탐험가/마을 1개 밀어내기',
            effects: [{ type: 'push', allowedTypes: ['explorer', 'town'], maxCount: 1 }],
            replacePrevious: true,
          },
          {
            elements: { sun: 2, water: 3 },
            description: '태양 2, 물 3: 대신 피해 2 및 탐험가/마을 최대 3개 밀어내기',
            effects: [
              { type: 'damage', amount: 2 },
              { type: 'push', allowedTypes: ['explorer', 'town'], maxCount: 3 },
            ],
            replacePrevious: true,
          },
          {
            elements: { sun: 3, water: 4, earth: 1 },
            description: '태양 3, 물 4, 대지 1: 대신 대상 구역의 모든 침략자에게 각각 피해 2!',
            effects: [{ type: 'damageAll', amount: 2 }],
            replacePrevious: true,
          },
        ],
      },
    ],
  },

  fangs: {
    id: 'fangs',
    name: '사나운 송곳니가 덤불에 숨어',
    englishName: 'Sharp Fangs Behind the Leaves',
    complexity: '보통',
    source: '가지와 발톱',
    themeColor: '#ea580c',
    panelImage: './assets/spirits/fangs.jpg',
    portraitImage: './assets/spirits/icon_fangs.png',
    diskImage: './assets/tokens/disk_fangs.png',
    energyTrackCoords: [
      { left: 447, top: 158 },
      { left: 513, top: 158 },
      { left: 582, top: 158 },
      { left: 649, top: 158 },
      { left: 719, top: 158 },
      { left: 789, top: 158 },
    ],
    playsTrackCoords: [
      { left: 445, top: 253 },
      { left: 515, top: 253 },
      { left: 580, top: 253 },
      { left: 650, top: 253 },
      { left: 720, top: 253 },
    ],
    summary:
      '가지와 발톱 확장의 대표 정령! 야수(Beasts) 토큰을 소환·이동시켜 침략자를 사냥하고 공포를 퍼뜨립니다.',
    specialRules: [
      {
        title: '포식자 부르기 (Call Forth Predators)',
        description:
          '빠른 능력 또는 느린 능력 단계에 턴당 1회, 야수 또는 정글이 있는 구역의 내 현신 1개를 야수(Beasts) 토큰 1개로 바꿀 수 있습니다.',
      },
      {
        title: '길들여지지 않은 야생',
        description:
          '이 정령의 타고난 능력은 야수 토큰이 모일수록 파괴력이 배가됩니다. 야수 토큰을 한 구역에 집중시키세요.',
      },
    ],
    setupInstruction:
      '가장 높은 번호의 정글 구역(8번)에 현신 1개와 야수 1개를 놓고, 가장 낮은 번호의 정글 구역에 현신 1개를 배치합니다.',
    energyTrack: [
      { value: 1 },
      { value: 1, element: 'animal' },
      { value: 1, element: 'plant' },
      { value: 2 },
      { value: 2, element: 'animal' },
      { value: 3 },
      { value: 4 },
    ],
    cardPlaysTrack: [
      { value: 2 },
      { value: 2 },
      { value: 3 },
      { value: 3 },
      { value: 4 },
      { value: 5 },
    ],
    growthPickCount: 2,
    growthOptions: [
      {
        id: 'fangs_g1',
        title: '① 에너지 -1 → 되찾기 + 능력 카드 1장',
        description: '4개 중 2개 선택 ①: 에너지 1을 지불하고 버린 카드를 모두 되찾은 뒤 능력 카드 1장을 획득합니다.',
        minEnergyCost: 1,
        actions: [
          { type: 'gainEnergy', amount: -1, label: '성장 비용 에너지 -1 지불' },
          { type: 'reclaimAll', label: '버린 카드 모두 되찾기' },
          { type: 'gainPower', label: '능력 카드 1장 획득' },
        ],
      },
      {
        id: 'fangs_g2',
        title: '② 정글/야수 구역 현신 1 (사거리 3)',
        description: '4개 중 2개 선택 ②: 사거리 3 이내 정글 또는 야수 토큰이 있는 구역에 현신 1개를 배치합니다.',
        actions: [
          {
            type: 'addPresence',
            range: 3,
            requiresBeastOrTerrain: 'jungle',
            label: '정글 또는 야수 구역(사거리 3)에 현신 1개 배치',
          },
        ],
      },
      {
        id: 'fangs_g3',
        title: '③ 능력 카드 1장 + 에너지 +1',
        description: '4개 중 2개 선택 ③: 능력 카드 1장을 획득하고 에너지 +1을 얻습니다.',
        actions: [
          { type: 'gainPower', label: '능력 카드 1장 획득' },
          { type: 'gainEnergy', amount: 1, label: '에너지 +1' },
        ],
      },
      {
        id: 'fangs_g4',
        title: '④ 에너지 +3',
        description: '4개 중 2개 선택 ④: 에너지 +3을 얻습니다.',
        actions: [{ type: 'gainEnergy', amount: 3, label: '에너지 +3' }],
      },
    ],
    uniqueCardIds: [
      'fangs_teeth_gleam',
      'fangs_prey_builders',
      'fangs_too_near_jungle',
      'fangs_terrifying_chase',
    ],
    innatePowers: [
      {
        id: 'fangs_innate_hunt',
        name: '무리 지어 사냥',
        englishName: 'Ranging Hunt',
        speed: 'fast',
        targetCondition: { range: 1 },
        description: '인접한 야수들을 모아 침략자를 덮치고 공포를 쌓습니다.',
        thresholds: [
          {
            elements: { animal: 2 },
            description: '동물 2: 인접 구역에서 야수 1개 모으기 + 구역 내 야수 1개당 피해 1',
            effects: [
              { type: 'gather', allowedTypes: ['beasts'], maxCount: 1 },
              { type: 'damagePerBeast', amountPerBeast: 1 },
            ],
            replacePrevious: false,
          },
          {
            elements: { plant: 1, animal: 3 },
            description: '식물 1, 동물 3: 추가로 구역 내 야수 1개당 공포 +1',
            effects: [{ type: 'fearPerBeast', amountPerBeast: 1 }],
            replacePrevious: false,
          },
        ],
      },
      {
        id: 'fangs_innate_frenzied',
        name: '야생의 습격',
        englishName: 'Frenzied Assault',
        speed: 'slow',
        targetCondition: { range: 1, requiredTargetHas: ['beasts'] },
        description: '달·불·동물 원소가 충족되면 야수 구역의 도시와 마을을 찢어버립니다.',
        thresholds: [
          {
            elements: { moon: 1, fire: 1, animal: 3 },
            description: '달 1, 불 1, 동물 3: 피해 4 및 공포 +2',
            effects: [
              { type: 'damage', amount: 4 },
              { type: 'fear', amount: 2 },
            ],
            replacePrevious: true,
          },
        ],
      },
    ],
  },

  shadows: {
    id: 'shadows',
    name: '불꽃처럼 일렁이는 그림자',
    englishName: 'Shadows Flicker Like Flame',
    complexity: '낮음',
    source: '기본판',
    themeColor: '#dc2626',
    panelImage: './assets/spirits/shadows.jpg',
    portraitImage: './assets/spirits/icon_shadows.png',
    diskImage: './assets/tokens/disk_shadows.png',
    energyTrackCoords: [
      { left: 447, top: 158 },
      { left: 513, top: 158 },
      { left: 582, top: 158 },
      { left: 649, top: 158 },
      { left: 717, top: 158 },
    ],
    playsTrackCoords: [
      { left: 445, top: 253 },
      { left: 515, top: 253 },
      { left: 580, top: 253 },
      { left: 650, top: 253 },
      { left: 718, top: 253 },
    ],
    summary:
      '다한이 있는 구역이라면 섬 어디든 에너지를 1 지불해 타격할 수 있는 공포 특화 정령입니다.',
    specialRules: [
      {
        title: '다한의 그림자 (Shadows of the Dahan)',
        description:
          '능력 카드나 타고난 능력을 사용할 때 사거리 밖이라도 다한(Dahan)이 있는 구역을 대상으로 지정할 수 있습니다. (발동 시 에너지 1 자동 소모)',
      },
    ],
    setupInstruction:
      '가장 높은 번호의 정글 구역(8번/6번)에 현신 2개(성지), 그리고 5번 구역에 현신 1개를 배치합니다.',
    energyTrack: [
      { value: 0 },
      { value: 1 },
      { value: 3 },
      { value: 4 },
      { value: 5 },
      { value: 6 },
    ],
    cardPlaysTrack: [
      { value: 1 },
      { value: 2 },
      { value: 3 },
      { value: 3 },
      { value: 4 },
      { value: 5 },
    ],
    growthOptions: [
      {
        id: 'shadows_g1',
        title: '되찾기 + 능력 카드 1장',
        description: '버린 카드를 모두 손으로 되찾고, 새로운 능력 카드 1장을 획득합니다.',
        actions: [
          { type: 'reclaimAll', label: '버린 카드 모두 되찾기' },
          { type: 'gainPower', label: '능력 카드 1장 획득' },
        ],
      },
      {
        id: 'shadows_g2',
        title: '능력 카드 1장 + 현신 1 (사거리 1)',
        description: '새 능력 카드 1장을 획득하고, 사거리 1 이내 구역에 현신 1개를 배치합니다.',
        actions: [
          { type: 'gainPower', label: '능력 카드 1장 획득' },
          { type: 'addPresence', range: 1, label: '사거리 1 이내 현신 1개 배치' },
        ],
      },
      {
        id: 'shadows_g3',
        title: '현신 1 (사거리 3) + 에너지 +3',
        description: '사거리 3 이내 먼 구역에 현신 1개를 배치하고 에너지 +3을 얻습니다.',
        actions: [
          { type: 'addPresence', range: 3, label: '사거리 3 이내 현신 1개 배치' },
          { type: 'gainEnergy', amount: 3, label: '에너지 +3' },
        ],
      },
    ],
    uniqueCardIds: [
      'shadows_concealing_shadows',
      'shadows_crops_wither',
      'shadows_favors_called_due',
      'shadows_mantle_of_dread',
    ],
    innatePowers: [
      {
        id: 'shadows_innate_darkness',
        name: '어둠이 방심한 자를 삼키다',
        englishName: 'Darkness Swallows the Unwary',
        speed: 'fast',
        targetCondition: { range: 1 },
        description: '달과 불 원소를 모아 탐험가를 암살하고 대량의 공포를 퍼뜨립니다.',
        thresholds: [
          {
            elements: { moon: 2, fire: 1 },
            description: '달 2, 불 1: 탐험가 1명 모으기',
            effects: [{ type: 'gather', allowedTypes: ['explorer'], maxCount: 1 }],
            replacePrevious: false,
          },
          {
            elements: { moon: 3, fire: 2 },
            description: '달 3, 불 2: 탐험가 최대 2명 파괴 + 공포 +2',
            effects: [
              { type: 'destroy', target: 'explorer', count: 2 },
              { type: 'fear', amount: 2 },
            ],
            replacePrevious: false,
          },
          {
            elements: { moon: 4, fire: 3, air: 2 },
            description: '달 4, 불 3, 바람 2: 추가로 피해 3 및 공포 +2',
            effects: [
              { type: 'damage', amount: 3 },
              { type: 'fear', amount: 2 },
            ],
            replacePrevious: false,
          },
        ],
      },
    ],
  },

  green: {
    id: 'green',
    name: '만연하는 푸른 수풀',
    englishName: 'A Spread of Rampant Green',
    complexity: '보통',
    source: '기본판',
    themeColor: '#16a34a',
    panelImage: './assets/spirits/green.jpg',
    portraitImage: './assets/spirits/icon_green.png',
    diskImage: './assets/tokens/disk_green.png',
    energyTrackCoords: [
      { left: 447, top: 163 },
      { left: 513, top: 163 },
      { left: 582, top: 163 },
      { left: 649, top: 163 },
      { left: 719, top: 163 },
      { left: 789, top: 163 },
    ],
    playsTrackCoords: [
      { left: 445, top: 258 },
      { left: 515, top: 258 },
      { left: 580, top: 258 },
      { left: 650, top: 258 },
      { left: 720, top: 258 },
    ],
    summary:
      '매 턴 자동으로 정글·습지에 현신을 불리며, 성지 현신 1개를 희생해 약탈과 건설 자체를 막아내는 최강급 제어·서포트 정령입니다.',
    specialRules: [
      {
        title: '숨 막히는 수풀 (Choke the Land with Green)',
        description:
          '성지(현신 2개+)가 있는 구역에서 침략자가 약탈(실피해 발생)이나 건설을 하려 할 때, 내 현신 1개를 파괴해 해당 행동을 완전히 취소할 수 있습니다.',
      },
    ],
    setupInstruction: '가장 높은 번호의 습지에 현신 1개, 가장 낮은 번호의 정글에 현신 1개를 배치합니다.',
    energyTrack: [
      { value: 0 },
      { value: 1 },
      { value: 1, element: 'plant' },
      { value: 2 },
      { value: 2 },
      { value: 2, element: 'plant' },
      { value: 3 },
    ],
    cardPlaysTrack: [
      { value: 1 },
      { value: 1 },
      { value: 2 },
      { value: 2 },
      { value: 3 },
      { value: 4 },
    ],
    growthOptions: [
      {
        id: 'green_g1',
        title: '필수 현신(정글/습지) + 되찾기 + 카드 1장',
        description: '정글·습지(사거리 2)에 현신 1개를 배치하고, 카드 모두 되찾기 + 새 능력 카드 1장을 얻습니다.',
        actions: [
          {
            type: 'addPresence',
            range: 2,
            requiredTerrains: ['jungle', 'wetland'],
            label: '정글 또는 습지(사거리 2)에 현신 1개 배치',
          },
          { type: 'reclaimAll', label: '버린 카드 모두 되찾기' },
          { type: 'gainPower', label: '능력 카드 1장 획득' },
        ],
      },
      {
        id: 'green_g2',
        title: '필수 현신 + 추가 현신 1(사거리1) + 카드 사용 +1',
        description: '정글·습지 현신 후 사거리 1 이내 현신 1개를 더 놓고, 이번 턴 카드 사용 한도 +1을 얻습니다.',
        actions: [
          {
            type: 'addPresence',
            range: 2,
            requiredTerrains: ['jungle', 'wetland'],
            label: '정글 또는 습지(사거리 2)에 현신 1개 배치',
          },
          { type: 'addPresence', range: 1, label: '사거리 1 이내 추가 현신 1개 배치' },
          { type: 'extraCardPlay', amount: 1, label: '이번 턴 카드 사용 +1' },
        ],
      },
      {
        id: 'green_g3',
        title: '필수 현신 + 능력 카드 1장 + 에너지 +3',
        description: '정글·습지(사거리 2) 현신 배치 후 새 능력 카드 1장과 에너지 +3을 얻습니다.',
        actions: [
          {
            type: 'addPresence',
            range: 2,
            requiredTerrains: ['jungle', 'wetland'],
            label: '정글 또는 습지(사거리 2)에 현신 1개 배치',
          },
          { type: 'gainPower', label: '능력 카드 1장 획득' },
          { type: 'gainEnergy', amount: 3, label: '에너지 +3' },
        ],
      },
    ],
    uniqueCardIds: [
      'green_fields_choked',
      'green_gift_proliferation',
      'green_overgrow_night',
      'green_stem_flow',
    ],
    innatePowers: [
      {
        id: 'green_innate_creepers',
        name: '벽돌을 가르는 덩굴',
        englishName: 'Creepers Tear Into Mortar',
        speed: 'slow',
        targetCondition: { range: 0 },
        description: '현신이 뿌리내린 구역의 건물을 덩굴로 조여 부숩니다.',
        thresholds: [
          {
            elements: { moon: 1, plant: 2 },
            description: '달 1, 식물 2: 피해 1',
            effects: [{ type: 'damage', amount: 1 }],
            replacePrevious: true,
          },
          {
            elements: { moon: 2, plant: 3 },
            description: '달 2, 식물 3: 대신 피해 2',
            effects: [{ type: 'damage', amount: 2 }],
            replacePrevious: true,
          },
          {
            elements: { moon: 3, plant: 4 },
            description: '달 3, 식물 4: 대신 피해 3',
            effects: [{ type: 'damage', amount: 3 }],
            replacePrevious: true,
          },
        ],
      },
      {
        id: 'green_innate_enveloping',
        name: '세상을 감싸는 신록',
        englishName: 'All-Enveloping Green',
        speed: 'fast',
        targetCondition: { range: 1, requiresSacredSiteOrigin: true },
        description: '성지 주변에 두꺼운 방어막을 치고 황폐까지 정화합니다.',
        thresholds: [
          {
            elements: { water: 1, plant: 3 },
            description: '물 1, 식물 3: 방어 2',
            effects: [{ type: 'defend', amount: 2 }],
            replacePrevious: true,
          },
          {
            elements: { water: 2, plant: 4 },
            description: '물 2, 식물 4: 대신 방어 4',
            effects: [{ type: 'defend', amount: 4 }],
            replacePrevious: true,
          },
          {
            elements: { water: 3, earth: 1, plant: 5 },
            description: '물 3, 대지 1, 식물 5: 방어 4 + 황폐 1개 제거',
            effects: [
              { type: 'defend', amount: 4 },
              { type: 'removeBlight', count: 1 },
            ],
            replacePrevious: true,
          },
        ],
      },
    ],
  },

  thunderspeaker: {
    id: 'thunderspeaker',
    name: '천둥의 대변자',
    englishName: 'Thunderspeaker',
    complexity: '보통',
    source: '기본판',
    themeColor: '#e2e8f0',
    panelImage: './assets/spirits/thunderspeaker.jpg',
    portraitImage: './assets/spirits/icon_thunderspeaker.png',
    diskImage: './assets/tokens/disk_thunderspeaker.png',
    energyTrackCoords: [
      { left: 443, top: 155 },
      { left: 512, top: 155 },
      { left: 583, top: 155 },
      { left: 650, top: 155 },
      { left: 719, top: 155 },
    ],
    playsTrackCoords: [
      { left: 444, top: 245 },
      { left: 513, top: 245 },
      { left: 583, top: 245 },
      { left: 650, top: 245 },
      { left: 719, top: 245 },
      { left: 787, top: 245 },
    ],
    summary:
      '다한 원주민과 생사를 함께하며, 다한이 이동할 때 현신이 따라가고 다한 군단을 이끌어 적을 섬멸하는 전투 지휘관 정령입니다.',
    specialRules: [
      {
        title: '다한의 동맹 (Ally of the Dahan)',
        description: '다한이 다른 구역으로 이동할 때 그곳의 내 현신 1개가 함께 이동합니다.',
      },
      {
        title: '승리를 향한 맹세 (Sworn to Victory)',
        description: '약탈로 다한이 파괴되면 사거리 1 이내의 내 현신도 파괴된 다한 수만큼 함께 파괴됩니다.',
      },
    ],
    setupInstruction: '다한이 있는 구역 2곳에 현신을 1개씩 배치합니다.',
    energyTrack: [
      { value: 1 },
      { value: 1, element: 'air' },
      { value: 2 },
      { value: 2, element: 'fire' },
      { value: 2, element: 'sun' },
      { value: 3 },
    ],
    cardPlaysTrack: [
      { value: 1 },
      { value: 2 },
      { value: 2 },
      { value: 3 },
      { value: 3, reclaimOne: true },
      { value: 3 },
      { value: 4 },
    ],
    growthOptions: [
      {
        id: 'thunder_g1',
        title: '되찾기 + 능력 카드 2장',
        description: '버린 카드를 모두 손으로 되찾고, 새로운 능력 카드를 2장이나 획득합니다!',
        actions: [
          { type: 'reclaimAll', label: '버린 카드 모두 되찾기' },
          { type: 'gainPower', label: '능력 카드 1장 획득' },
          { type: 'gainPower', label: '능력 카드 1장 추가 획득' },
        ],
      },
      {
        id: 'thunder_g2',
        title: '다한 구역 현신 2개 (사거리 2 + 사거리 1)',
        description: '다한이 있는 구역에 사거리 2와 사거리 1로 각각 현신 1개씩 배치합니다.',
        actions: [
          { type: 'addPresence', range: 2, requiresDahan: true, label: '다한 구역(사거리 2)에 현신 1개' },
          { type: 'addPresence', range: 1, requiresDahan: true, label: '다한 구역(사거리 1)에 현신 1개' },
        ],
      },
      {
        id: 'thunder_g3',
        title: '현신 1 (사거리 1) + 에너지 +4',
        description: '사거리 1 이내 구역에 현신 1개를 배치하고 에너지 +4를 얻습니다.',
        actions: [
          { type: 'addPresence', range: 1, label: '사거리 1 이내 현신 1개 배치' },
          { type: 'gainEnergy', amount: 4, label: '에너지 +4' },
        ],
      },
    ],
    uniqueCardIds: [
      'thunderspeaker_manifestation',
      'thunderspeaker_sudden_ambush',
      'thunderspeaker_voice_thunder',
      'thunderspeaker_words_warning',
    ],
    innatePowers: [
      {
        id: 'thunderspeaker_innate_gather',
        name: '전사들을 모으다',
        englishName: 'Gather the Warriors',
        speed: 'slow',
        targetCondition: { range: 1 },
        description: '동물·바람·태양 원소에 따라 다한 전사들을 대거 집결시키고 출격시킵니다.',
        thresholds: [
          {
            elements: { animal: 1 },
            description: '동물 1: 다한 최대 2명 모으기 및 다한 최대 2명 밀어내기',
            effects: [
              { type: 'gather', allowedTypes: ['dahan'], maxCount: 2 },
              { type: 'push', allowedTypes: ['dahan'], maxCount: 2 },
            ],
            replacePrevious: false,
          },
        ],
      },
      {
        id: 'thunderspeaker_innate_assault',
        name: '맹렬한 돌격을 이끌다',
        englishName: 'Lead the Furious Assault',
        speed: 'slow',
        targetCondition: { range: 0, requiredTargetHas: ['dahan'] },
        description: '모인 다한 전사들의 수에 비례하여 침략자 건물들을 직접 쳐부숩니다.',
        thresholds: [
          {
            elements: { sun: 2, fire: 1 },
            description: '태양 2, 불 1: 마을 1개 파괴',
            effects: [{ type: 'destroy', target: 'town', count: 1 }],
            replacePrevious: false,
          },
          {
            elements: { sun: 4, fire: 3 },
            description: '태양 4, 불 3: 추가로 도시 1개 파괴!',
            effects: [{ type: 'destroy', target: 'city', count: 1 }],
            replacePrevious: false,
          },
        ],
      },
    ],
  },

  bringer: {
    id: 'bringer',
    name: '악몽을 부르는 자',
    englishName: 'Bringer of Dreams and Nightmares',
    complexity: '높음',
    source: '기본판',
    themeColor: '#9333ea',
    panelImage: './assets/spirits/bringer.jpg',
    portraitImage: './assets/spirits/icon_bringer.png',
    diskImage: './assets/tokens/disk_bringer.png',
    energyTrackCoords: [
      { left: 452, top: 155 },
      { left: 522, top: 155 },
      { left: 592, top: 155 },
      { left: 662, top: 155 },
      { left: 732, top: 155 },
      { left: 802, top: 155 },
    ],
    playsTrackCoords: [
      { left: 452, top: 255 },
      { left: 522, top: 255 },
      { left: 592, top: 255 },
      { left: 662, top: 255 },
      { left: 732, top: 255 },
    ],
    summary:
      '침략자를 직접 죽이지 못하는 대신, 파괴에 준하는 악몽을 꾸게 만들어 엄청난 공포 카드를 휩쓸어 모으는 특수 정령입니다.',
    specialRules: [
      {
        title: '천 번의 죽음을 꿈꾸다 (To Dream a Thousand Deaths)',
        description:
          '당신의 능력으로 침략자를 파괴할 수 없습니다. 대신 파괴될 뻔한 탐험가는 밀어내고(공포 0), 마을은 공포 +2 후 밀어내며, 도시는 공포 +5를 즉시 생성합니다!',
      },
    ],
    setupInstruction: '가장 높은 번호의 사막 구역에 현신 2개(성지)를 배치합니다.',
    energyTrack: [
      { value: 2 },
      { value: 2, element: 'air' },
      { value: 3 },
      { value: 3, element: 'moon' },
      { value: 4 },
      { value: 4, element: 'moon' }, // 보드상 'Any' 슬롯은 주력 원소 달로 보정 지원
      { value: 5 },
    ],
    cardPlaysTrack: [
      { value: 2 },
      { value: 2 },
      { value: 2 },
      { value: 3 },
      { value: 3 },
      { value: 3, element: 'moon' },
    ],
    growthOptions: [
      {
        id: 'bringer_g1',
        title: '되찾기 + 능력 카드 1장',
        description: '버린 카드를 모두 손으로 되찾고, 새 능력 카드 1장을 획득합니다.',
        actions: [
          { type: 'reclaimAll', label: '버린 카드 모두 되찾기' },
          { type: 'gainPower', label: '능력 카드 1장 획득' },
        ],
      },
      {
        id: 'bringer_g2',
        title: '카드 1장 되찾기 + 현신 1 (사거리 0)',
        description: '버린 카드 1장을 되찾고, 내 현신이 있는 구역(사거리 0)에 현신 1개를 배치합니다.',
        actions: [
          { type: 'reclaimOne', label: '버린 카드 1장 되찾기' },
          { type: 'addPresence', range: 0, label: '사거리 0 구역에 현신 1개 배치' },
        ],
      },
      {
        id: 'bringer_g3',
        title: '능력 카드 1장 + 현신 1 (사거리 1)',
        description: '새 능력 카드 1장을 획득하고, 사거리 1 이내 구역에 현신 1개를 배치합니다.',
        actions: [
          { type: 'gainPower', label: '능력 카드 1장 획득' },
          { type: 'addPresence', range: 1, label: '사거리 1 이내 현신 1개 배치' },
        ],
      },
      {
        id: 'bringer_g4',
        title: '현신 1 (다한/침략자 사거리 4) + 에너지 +2',
        description: '다한이나 침략자가 있는 사거리 4 이내 구역에 현신 1개를 배치하고 에너지 +2를 얻습니다.',
        actions: [
          {
            type: 'addPresence',
            range: 4,
            requiresDahanOrInvader: true,
            label: '다한/침략자 구역(사거리 4)에 현신 1개',
          },
          { type: 'gainEnergy', amount: 2, label: '에너지 +2' },
        ],
      },
    ],
    uniqueCardIds: [
      'bringer_call_midnight',
      'bringer_dreams_dahan',
      'bringer_predatory_nightmares',
      'bringer_dread_apparitions',
    ],
    innatePowers: [
      {
        id: 'bringer_innate_dream',
        name: '정령들이여 꿈을 꾸어라',
        englishName: 'Spirits May Yet Dream',
        speed: 'fast',
        targetCondition: { range: -1, targetSelf: true },
        description: '꿈의 힘으로 정령에게 공포 기운과 원소 보너스를 불어넣습니다.',
        thresholds: [
          {
            elements: { moon: 2, air: 2 },
            description: '달 2, 바람 2: 공포 +1 및 에너지 +1',
            effects: [
              { type: 'fear', amount: 1 },
              { type: 'gainEnergy', amount: 1 },
            ],
            replacePrevious: false,
          },
        ],
      },
      {
        id: 'bringer_innate_terrors',
        name: '밤의 공포',
        englishName: 'Night Terrors',
        speed: 'fast',
        targetCondition: { range: 0, requiredTargetHas: ['invader'] },
        description: '현신이 자리 잡은 침략자 구역에 깊은 공포를 심습니다.',
        thresholds: [
          {
            elements: { moon: 1, air: 1 },
            description: '달 1, 바람 1: 공포 +1',
            effects: [{ type: 'fear', amount: 1 }],
            replacePrevious: false,
          },
          {
            elements: { moon: 2, air: 1, fire: 1 },
            description: '달 2, 바람 1, 불 1: 추가로 공포 +1',
            effects: [{ type: 'fear', amount: 1 }],
            replacePrevious: false,
          },
          {
            elements: { moon: 3, air: 2, fire: 1 },
            description: '달 3, 바람 2, 불 1: 추가로 공포 +1',
            effects: [{ type: 'fear', amount: 1 }],
            replacePrevious: false,
          },
        ],
      },
    ],
  },

  ocean: {
    id: 'ocean',
    name: '굶주린 바다의 손아귀',
    englishName: "Ocean's Hungry Grasp",
    complexity: '높음',
    source: '기본판',
    themeColor: '#2563eb',
    panelImage: './assets/spirits/ocean.jpg',
    portraitImage: './assets/spirits/icon_ocean.png',
    diskImage: './assets/tokens/disk_ocean.png',
    energyTrackCoords: [
      { left: 445, top: 233 },
      { left: 513, top: 233 },
      { left: 580, top: 233 },
      { left: 648, top: 233 },
      { left: 718, top: 233 },
      { left: 788, top: 233 },
    ],
    playsTrackCoords: [
      { left: 445, top: 318 },
      { left: 513, top: 318 },
      { left: 584, top: 318 },
      { left: 648, top: 318 },
      { left: 718, top: 318 },
    ],
    summary:
      '해안가만 활동할 수 있는 대신, 침략자를 바다로 익사(Drown)시켜 체력(÷플레이어 수)만큼 에너지를 흡수하는 압도적인 해안 수호자입니다.',
    specialRules: [
      {
        title: '바다 플레이 & 익사 (Ocean in Play & Drowning)',
        description:
          '현신은 바다(Ocean) 또는 해안 구역에만 둘 수 있습니다(바다에 현신이 있으면 그 보드의 모든 해안이 사거리 1). 침략자를 바다로 익사시키면 체력 합계 ÷ 플레이어 수만큼 에너지를 얻습니다!',
      },
    ],
    setupInstruction: '각 보드의 바다(Ocean) 구역에 현신 1개, 1번 해안 구역에 현신 1개를 배치합니다.',
    energyTrack: [
      { value: 0 },
      { value: 0, element: 'moon' },
      { value: 0, element: 'water' },
      { value: 1 },
      { value: 1, element: 'earth' },
      { value: 1, element: 'water' },
      { value: 2 },
    ],
    cardPlaysTrack: [
      { value: 1 },
      { value: 2 },
      { value: 2 },
      { value: 3 },
      { value: 4 },
      { value: 5 },
    ],
    growthOptions: [
      {
        id: 'ocean_g1',
        title: '되찾기 + 카드 1장 + 바다로 현신 모으기(썰물) + 에너지 +2',
        description:
          '버린 카드를 모두 되찾고, 능력 카드 1장을 획득하며, 해안 현신 1개를 바다로 되돌리고 에너지 +2를 얻습니다.',
        actions: [
          { type: 'reclaimAll', label: '버린 카드 모두 되찾기' },
          { type: 'gainPower', label: '능력 카드 1장 획득' },
          { type: 'moveOceanPresence', direction: 'to_ocean', label: '해안 현신 1개를 바다로 이동 (썰물)' },
          { type: 'gainEnergy', amount: 2, label: '에너지 +2' },
        ],
      },
      {
        id: 'ocean_g2',
        title: '바다 현신 2개 배치 + 에너지 +1',
        description:
          '바다 공간에 현신 2개를 배치하고 에너지 +1을 얻습니다.',
        actions: [
          { type: 'addOceanPresence', label: '바다에 현신 1개 배치 (1/2)' },
          { type: 'addOceanPresence', label: '바다에 현신 1개 추가 배치 (2/2)' },
          { type: 'gainEnergy', amount: 1, label: '에너지 +1' },
        ],
      },
      {
        id: 'ocean_g3',
        title: '카드 1장 + 해안 현신 1 (사거리 1) + 바다→해안(밀물)',
        description:
          '새 능력 카드 1장을 획득하고 해안 구역(사거리 1)에 현신 1개 배치 후 바다 현신 1개를 해안으로 밀어냅니다.',
        actions: [
          { type: 'gainPower', label: '능력 카드 1장 획득' },
          { type: 'addPresence', range: 1, requiresCoastal: true, label: '사거리 1 해안 구역에 현신 1개' },
          { type: 'moveOceanPresence', direction: 'to_coast', label: '바다 현신 1개를 해안으로 이동 (밀물)' },
        ],
      },
    ],
    uniqueCardIds: [
      'ocean_call_deeps',
      'ocean_grasping_tide',
      'ocean_swallow_land_dwellers',
      'ocean_tidal_boon',
    ],
    innatePowers: [
      {
        id: 'ocean_innate_ships',
        name: '배들을 산산조각 내다',
        englishName: 'Pound Ships to Splinters',
        speed: 'fast',
        targetCondition: { range: 0, requiredTargetHas: ['coastal'] },
        description: '폭풍우 치는 파도로 해안의 침략선들을 부숴 큰 공포를 줍니다.',
        thresholds: [
          {
            elements: { moon: 1, air: 1, water: 2 },
            description: '달 1, 바람 1, 물 2: 공포 +1',
            effects: [{ type: 'fear', amount: 1 }],
            replacePrevious: false,
          },
          {
            elements: { moon: 2, air: 1, water: 3 },
            description: '달 2, 바람 1, 물 3: 추가로 공포 +1',
            effects: [{ type: 'fear', amount: 1 }],
            replacePrevious: false,
          },
          {
            elements: { moon: 3, air: 2, water: 4 },
            description: '달 3, 바람 2, 물 4: 추가로 공포 +2',
            effects: [{ type: 'fear', amount: 2 }],
            replacePrevious: false,
          },
        ],
      },
      {
        id: 'ocean_innate_shore',
        name: '바다가 해안을 부수다',
        englishName: 'Ocean Breaks the Shore',
        speed: 'slow',
        targetCondition: { range: 0, requiredTargetHas: ['coastal'] },
        description: '해안 구역의 마을과 도시를 통째로 바닷속에 수장시킵니다.',
        thresholds: [
          {
            elements: { water: 2, earth: 1 },
            description: '물 2, 대지 1: 마을 1개 익사(에너지+2)',
            effects: [{ type: 'drown', target: 'town', count: 1 }],
            replacePrevious: true,
          },
          {
            elements: { water: 3, earth: 2 },
            description: '물 3, 대지 2: 대신 도시 1개 익사(에너지+3)',
            effects: [{ type: 'drown', target: 'city', count: 1 }],
            replacePrevious: true,
          },
          {
            elements: { water: 4, earth: 3 },
            description: '물 4, 대지 3: 추가로 마을/도시 1개 익사',
            effects: [
              { type: 'drown', target: 'city', count: 1 },
              { type: 'drown', target: 'town', count: 1 },
            ],
            replacePrevious: true,
          },
        ],
      },
    ],
  },

  keeper: {
    id: 'keeper',
    name: '금지된 야생의 수호자',
    englishName: 'Keeper of the Forbidden Wilds',
    complexity: '보통',
    source: '가지와 발톱',
    themeColor: '#db2777',
    panelImage: './assets/spirits/keeper.jpg',
    portraitImage: './assets/spirits/icon_keeper.png',
    diskImage: './assets/tokens/disk_keeper.png',
    energyTrackCoords: [
      { left: 445, top: 156 },
      { left: 511, top: 156 },
      { left: 580, top: 156 },
      { left: 647, top: 156 },
      { left: 715, top: 156 },
      { left: 783, top: 156 },
      { left: 851, top: 156 },
    ],
    playsTrackCoords: [
      { left: 443, top: 253 },
      { left: 513, top: 253 },
      { left: 578, top: 253 },
      { left: 648, top: 253 },
      { left: 718, top: 253 },
    ],
    summary:
      '압도적인 에너지 트랙 성장(최대 9!)과 덤불(Wilds) 토큰을 펼쳐 침략자의 발을 묶고 성지로 응징하는 가지와 발톱 확장 정령입니다.',
    specialRules: [
      {
        title: '금지된 땅 (Forbidden Ground)',
        description: '내 성지가 새롭게 세워질 때 그 구역의 다한들을 인접 구역으로 밀어내어 원주민조차 범접할 수 없는 숲을 만듭니다.',
      },
    ],
    setupInstruction: '가장 높은 번호의 정글 구역에 현신 1개와 덤불(Wilds) 토큰 1개를 배치합니다.',
    energyTrack: [
      { value: 2 },
      { value: 2, element: 'sun' },
      { value: 4 },
      { value: 5 },
      { value: 5, element: 'plant' },
      { value: 7 },
      { value: 8 },
      { value: 9 },
    ],
    cardPlaysTrack: [
      { value: 1 },
      { value: 2 },
      { value: 2 },
      { value: 3 },
      { value: 4 },
      { value: 5, reclaimOne: true },
    ],
    growthPickCount: 2,
    growthOptions: [
      {
        id: 'keeper_g1',
        title: '① 되찾기 + 에너지 +1',
        description: '4개 중 2개 선택 ①: 버린 카드를 모두 손으로 되찾고 에너지 +1을 얻습니다.',
        actions: [
          { type: 'reclaimAll', label: '버린 카드 모두 되찾기' },
          { type: 'gainEnergy', amount: 1, label: '에너지 +1' },
        ],
      },
      {
        id: 'keeper_g2',
        title: '② 능력 카드 1장 획득',
        description: '4개 중 2개 선택 ②: 보조 또는 주요 능력 카드 1장을 획득합니다.',
        actions: [{ type: 'gainPower', label: '능력 카드 1장 획득' }],
      },
      {
        id: 'keeper_g3',
        title: '③ 덤불/내 현신 구역 현신 1 (사거리 3) + 에너지 +1',
        description: '4개 중 2개 선택 ③: 덤불 또는 내 현신이 있는 구역(사거리 3)에 현신 1개를 배치하고 에너지 +1을 얻습니다.',
        actions: [
          {
            type: 'addPresence',
            range: 3,
            requiresWildsOrPresence: true,
            label: '덤불 또는 내 현신 구역(사거리 3)에 현신 1개 배치',
          },
          { type: 'gainEnergy', amount: 1, label: '에너지 +1' },
        ],
      },
      {
        id: 'keeper_g4',
        title: '④ 에너지 -3 → 무황폐 현신 1(사거리 3) + 카드 1장',
        description: '4개 중 2개 선택 ④: 에너지 3을 지불하고 황폐 없는 구역(사거리 3) 현신 1개 + 능력 카드 1장!',
        minEnergyCost: 3,
        actions: [
          { type: 'gainEnergy', amount: -3, label: '성장 비용 에너지 -3 지불' },
          {
            type: 'addPresence',
            range: 3,
            requiresNoBlight: true,
            label: '황폐 없는 구역(사거리 3)에 현신 1개 배치',
          },
          { type: 'gainPower', label: '능력 카드 1장 획득' },
        ],
      },
    ],
    uniqueCardIds: [
      'keeper_boon_growing_power',
      'keeper_regrow_roots',
      'keeper_sacrosanct_wilderness',
      'keeper_towering_wrath',
    ],
    innatePowers: [
      {
        id: 'keeper_innate_punish',
        name: '침입자들을 응징하다',
        englishName: 'Punish Those Who Trespass',
        speed: 'slow',
        targetCondition: { range: 0 },
        description: '성지 깊은 곳까지 발을 들인 침략자에게 숲의 강력한 응징을 내립니다.',
        thresholds: [
          {
            elements: { sun: 2, fire: 1, plant: 2 },
            description: '태양 2, 불 1, 식물 2: 피해 2',
            effects: [{ type: 'damage', amount: 2 }],
            replacePrevious: true,
          },
          {
            elements: { sun: 2, fire: 2, plant: 3 },
            description: '태양 2, 불 2, 식물 3: 대신 피해 4',
            effects: [{ type: 'damage', amount: 4 }],
            replacePrevious: true,
          },
        ],
      },
      {
        id: 'keeper_innate_wilds',
        name: '퍼져나가는 야생',
        englishName: 'Spreading Wilds',
        speed: 'slow',
        targetCondition: { range: 1, requiredTargetHas: ['noBlight'] },
        description: '황폐 없는 구역에서 탐험가를 몰아내고 덤불(Wilds)을 자라게 합니다.',
        thresholds: [
          {
            elements: { sun: 2 },
            description: '태양 2: 탐험가 1명 밀어내기',
            effects: [{ type: 'push', allowedTypes: ['explorer'], maxCount: 1 }],
            replacePrevious: false,
          },
          {
            elements: { plant: 1 },
            description: '식물 1: 덤불(Wilds) 토큰 1개 추가',
            effects: [{ type: 'addToken', token: 'wilds', count: 1 }],
            replacePrevious: false,
          },
        ],
      },
    ],
  },
};
