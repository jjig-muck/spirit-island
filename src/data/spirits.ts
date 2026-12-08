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
        title: '현신 1 (사거리 1) + 능력 카드 1장',
        description: '사거리 1 이내 구역에 현신 1개를 배치하고, 새로운 능력 카드 1장을 획득합니다.',
        actions: [
          { type: 'addPresence', range: 1, label: '사거리 1 이내 현신 1개 배치' },
          { type: 'gainPower', label: '보조 또는 주요 능력 카드 1장 획득' },
        ],
      },
      {
        id: 'earth_g3',
        title: '현신 1 (사거리 0) + 에너지 +2',
        description: '현신이 있는 구역에 현신 1개(성지 구축 가능)를 배치하고 에너지 +2를 얻습니다.',
        actions: [
          { type: 'addPresence', range: 0, label: '사거리 0 구역에 현신 1개 배치' },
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
    growthOptions: [
      {
        id: 'fangs_g1',
        title: '되찾기 + 능력 카드 1장 + 에너지 +1',
        description: '버린 카드를 모두 되찾고, 능력 카드 1장을 획득하며, 에너지 +1을 얻습니다.',
        actions: [
          { type: 'reclaimAll', label: '버린 카드 모두 되찾기' },
          { type: 'gainPower', label: '능력 카드 1장 획득' },
          { type: 'gainEnergy', amount: 1, label: '에너지 +1' },
        ],
      },
      {
        id: 'fangs_g2',
        title: '현신 2개 (정글 사거리1 + 야수 있는 곳)',
        description: '정글 구역(사거리 1)에 현신 1개, 야수 토큰이 있는 구역(사거리 3)에 현신 1개를 배치합니다.',
        actions: [
          { type: 'addPresence', range: 1, requiredTerrain: 'jungle', label: '정글(사거리 1)에 현신 1개 배치' },
          { type: 'addPresence', range: 3, requiresBeastOrTerrain: 'jungle', label: '야수 있는 구역(또는 정글, 사거리 3)에 현신 1개 배치' },
        ],
      },
      {
        id: 'fangs_g3',
        title: '현신 1 (사거리 1) + 능력 카드 1장 + 에너지 +3',
        description: '사거리 1 이내에 현신 1개, 능력 카드 1장, 에너지 +3을 얻습니다.',
        actions: [
          { type: 'addPresence', range: 1, label: '사거리 1 이내 현신 1개 배치' },
          { type: 'gainPower', label: '능력 카드 1장 획득' },
          { type: 'gainEnergy', amount: 3, label: '에너지 +3' },
        ],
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
            effects: [{ type: 'fear', amount: 2 }],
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
};
