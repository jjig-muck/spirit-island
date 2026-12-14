import type { BoardDefinition, BoardId, LandState } from '../types/game';

// 실제 보드게임 정령섬 표준(균형) 보드 A, B, C, D 데이터
// 실물 보드 이미지 기준 해상도: 1200 x 803 (투핸드 2보드: viewBox 0 0 1900 830)
export const OCEAN_CENTER = {
  single: { x: 145, y: 315 },
  right: { x: 700 + (1200 - 145), y: 27 + (803 - 315) },
};

// 각 보드의 남동쪽 내륙 맞물림 경계 구역 (2보드 180도 회전 맞물림용)
export const BOARD_SE_LAND: Record<BoardId, number> = {
  A: 5,
  B: 4,
  C: 4,
  D: 6,
};

export const BOARDS: Record<BoardId, BoardDefinition> = {
  A: {
    id: 'A',
    name: '보드 A (표준)',
    image: './assets/boards/board_A.png',
    description:
      '기본판 대표 보드입니다. 중앙의 습지(5)가 사방과 맞닿아 있고, 해안 산악(1)에 야수가 배치됩니다.',
    lands: [
      {
        id: 1,
        terrain: 'mountain',
        isCoastal: true,
        adjacentIds: [2, 4, 5, 6],
        svgPath: '',
        center: { x: 455, y: 250 },
        initialSetup: { beasts: 1 },
      },
      {
        id: 2,
        terrain: 'wetland',
        isCoastal: true,
        adjacentIds: [1, 3, 4],
        svgPath: '',
        center: { x: 255, y: 420 },
        initialSetup: { city: 1, dahan: 1, disease: 1 },
      },
      {
        id: 3,
        terrain: 'jungle',
        isCoastal: true,
        adjacentIds: [2, 4],
        svgPath: '',
        center: { x: 165, y: 675 },
        initialSetup: { dahan: 2 },
      },
      {
        id: 4,
        terrain: 'sands',
        isCoastal: false,
        adjacentIds: [1, 2, 3, 5],
        svgPath: '',
        center: { x: 490, y: 560 },
        initialSetup: { blight: 1 },
      },
      {
        id: 5,
        terrain: 'wetland',
        isCoastal: false,
        adjacentIds: [1, 4, 6, 7, 8],
        svgPath: '',
        center: { x: 675, y: 480 },
        initialSetup: {},
      },
      {
        id: 6,
        terrain: 'mountain',
        isCoastal: false,
        adjacentIds: [1, 5, 8],
        svgPath: '',
        center: { x: 680, y: 210 },
        initialSetup: { dahan: 1 },
      },
      {
        id: 7,
        terrain: 'sands',
        isCoastal: false,
        adjacentIds: [5, 8],
        svgPath: '',
        center: { x: 845, y: 575 },
        initialSetup: { dahan: 2 },
      },
      {
        id: 8,
        terrain: 'jungle',
        isCoastal: false,
        adjacentIds: [5, 6, 7],
        svgPath: '',
        center: { x: 960, y: 160 },
        initialSetup: { town: 1 },
      },
    ],
  },
  B: {
    id: 'B',
    name: '보드 B (균형)',
    image: './assets/boards/board_B.png',
    description:
      '해안 산악(2)에 도시와 질병이 있고 중앙 정글(4)이 사방과 연결되어 방어와 확장이 다이내믹합니다.',
    lands: [
      {
        id: 1,
        terrain: 'wetland',
        isCoastal: true,
        adjacentIds: [2, 4, 5, 6],
        svgPath: '',
        center: { x: 465, y: 200 },
        initialSetup: { dahan: 1 },
      },
      {
        id: 2,
        terrain: 'mountain',
        isCoastal: true,
        adjacentIds: [1, 3, 4],
        svgPath: '',
        center: { x: 295, y: 425 },
        initialSetup: { city: 1, disease: 1 },
      },
      {
        id: 3,
        terrain: 'sands',
        isCoastal: true,
        adjacentIds: [2, 4],
        svgPath: '',
        center: { x: 235, y: 685 },
        initialSetup: { dahan: 2 },
      },
      {
        id: 4,
        terrain: 'jungle',
        isCoastal: false,
        adjacentIds: [1, 2, 3, 5, 7],
        svgPath: '',
        center: { x: 515, y: 535 },
        initialSetup: { blight: 1 },
      },
      {
        id: 5,
        terrain: 'sands',
        isCoastal: false,
        adjacentIds: [1, 4, 6, 7],
        svgPath: '',
        center: { x: 665, y: 360 },
        initialSetup: { beasts: 1 },
      },
      {
        id: 6,
        terrain: 'wetland',
        isCoastal: false,
        adjacentIds: [1, 5, 7, 8],
        svgPath: '',
        center: { x: 745, y: 200 },
        initialSetup: { town: 1 },
      },
      {
        id: 7,
        terrain: 'mountain',
        isCoastal: false,
        adjacentIds: [4, 5, 6, 8],
        svgPath: '',
        center: { x: 825, y: 575 },
        initialSetup: { dahan: 1 },
      },
      {
        id: 8,
        terrain: 'jungle',
        isCoastal: false,
        adjacentIds: [6, 7],
        svgPath: '',
        center: { x: 950, y: 160 },
        initialSetup: { dahan: 2 },
      },
    ],
  },
  C: {
    id: 'C',
    name: '보드 C (균형)',
    image: './assets/boards/board_C.png',
    description:
      '해안 사막(2)에 도시가, 중앙 습지(5)에 황폐와 다한 2명이 배치됩니다. 다한이 해안·내륙 곳곳에 흩어져 있어 이동 시너지가 중요합니다.',
    lands: [
      {
        id: 1,
        terrain: 'jungle',
        isCoastal: true,
        adjacentIds: [2, 5, 6],
        svgPath: '',
        center: { x: 420, y: 200 },
        initialSetup: { dahan: 1 },
      },
      {
        id: 2,
        terrain: 'sands',
        isCoastal: true,
        adjacentIds: [1, 3, 5],
        svgPath: '',
        center: { x: 295, y: 470 },
        initialSetup: { city: 1, disease: 1 },
      },
      {
        id: 3,
        terrain: 'mountain',
        isCoastal: true,
        adjacentIds: [2, 4],
        svgPath: '',
        center: { x: 165, y: 690 },
        initialSetup: { dahan: 2 },
      },
      {
        id: 4,
        terrain: 'jungle',
        isCoastal: false,
        adjacentIds: [3, 5, 7],
        svgPath: '',
        center: { x: 585, y: 655 },
        initialSetup: { beasts: 1 },
      },
      {
        id: 5,
        terrain: 'wetland',
        isCoastal: false,
        adjacentIds: [1, 2, 4, 6, 7],
        svgPath: '',
        center: { x: 600, y: 430 },
        initialSetup: { dahan: 2, blight: 1 },
      },
      {
        id: 6,
        terrain: 'sands',
        isCoastal: false,
        adjacentIds: [1, 5, 7, 8],
        svgPath: '',
        center: { x: 720, y: 195 },
        initialSetup: { dahan: 1 },
      },
      {
        id: 7,
        terrain: 'mountain',
        isCoastal: false,
        adjacentIds: [4, 5, 6, 8],
        svgPath: '',
        center: { x: 840, y: 435 },
        initialSetup: { town: 1 },
      },
      {
        id: 8,
        terrain: 'wetland',
        isCoastal: false,
        adjacentIds: [6, 7],
        svgPath: '',
        center: { x: 1005, y: 185 },
        initialSetup: {},
      },
    ],
  },
  D: {
    id: 'D',
    name: '보드 D (균형)',
    image: './assets/boards/board_D.png',
    description:
      '넓은 해안 습지(1)와 해안 정글(2)이 북·서쪽을 감싸며, 내륙 산악(5)과 사막(7)을 축으로 대륙 깊숙이 침략자가 침투하는 보드입니다.',
    lands: [
      {
        id: 1,
        terrain: 'wetland',
        isCoastal: true,
        adjacentIds: [2, 5, 7, 8],
        svgPath: '',
        center: { x: 560, y: 155 },
        initialSetup: { dahan: 2 },
      },
      {
        id: 2,
        terrain: 'jungle',
        isCoastal: true,
        adjacentIds: [1, 3, 4, 5],
        svgPath: '',
        center: { x: 325, y: 420 },
        initialSetup: { city: 1, dahan: 1, disease: 1 },
      },
      {
        id: 3,
        terrain: 'wetland',
        isCoastal: true,
        adjacentIds: [2, 4],
        svgPath: '',
        center: { x: 155, y: 665 },
        initialSetup: { beasts: 1 },
      },
      {
        id: 4,
        terrain: 'sands',
        isCoastal: false,
        adjacentIds: [2, 3, 5, 6],
        svgPath: '',
        center: { x: 455, y: 650 },
        initialSetup: {},
      },
      {
        id: 5,
        terrain: 'mountain',
        isCoastal: false,
        adjacentIds: [1, 2, 4, 6, 7],
        svgPath: '',
        center: { x: 605, y: 345 },
        initialSetup: { dahan: 1, blight: 1 },
      },
      {
        id: 6,
        terrain: 'jungle',
        isCoastal: false,
        adjacentIds: [4, 5, 7],
        svgPath: '',
        center: { x: 715, y: 600 },
        initialSetup: {},
      },
      {
        id: 7,
        terrain: 'sands',
        isCoastal: false,
        adjacentIds: [1, 5, 6, 8],
        svgPath: '',
        center: { x: 905, y: 410 },
        initialSetup: { town: 1, dahan: 2 },
      },
      {
        id: 8,
        terrain: 'mountain',
        isCoastal: false,
        adjacentIds: [1, 7],
        svgPath: '',
        center: { x: 1030, y: 175 },
        initialSetup: {},
      },
    ],
  },
};

export const TERRAIN_META: Record<
  'mountain' | 'wetland' | 'sands' | 'jungle',
  { label: string; fill: string; stroke: string; badgeBg: string; short: string }
> = {
  mountain: {
    label: '산악',
    fill: '#6c6874',
    stroke: '#46434d',
    badgeBg: '#57534e',
    short: '산',
  },
  wetland: {
    label: '습지',
    fill: '#3d7d80',
    stroke: '#265356',
    badgeBg: '#0f766e',
    short: '습',
  },
  sands: {
    label: '사막',
    fill: '#c7a461',
    stroke: '#8b6f39',
    badgeBg: '#b45309',
    short: '사',
  },
  jungle: {
    label: '정글',
    fill: '#3e7b47',
    stroke: '#25502c',
    badgeBg: '#15803d',
    short: '정',
  },
};

let setupPieceSeq = 1;
function createSetupPieceId(prefix: string): string {
  setupPieceSeq += 1;
  return `setup_${prefix}_${setupPieceSeq}`;
}

// 1보드 또는 2보드(투핸드 실물 맞물림) 섬 구역 생성
export function buildIslandLands(
  boardIds: BoardId[],
  useBranchAndClaw: boolean
): LandState[] {
  if (boardIds.length <= 1) {
    const bid = boardIds[0] ?? 'A';
    const board = BOARDS[bid];
    return board.lands.map((def) => {
      const s = def.initialSetup;
      return {
        id: def.id,
        localNumber: def.id,
        shortLabel: String(def.id),
        boardId: bid,
        terrain: def.terrain,
        isCoastal: def.isCoastal,
        adjacentIds: [...def.adjacentIds],
        svgPath: def.svgPath,
        center: { ...def.center },
        explorers: Array.from({ length: s.explorer ?? 0 }, () => ({
          id: createSetupPieceId('exp'),
          type: 'explorer' as const,
          damage: 0,
        })),
        towns: Array.from({ length: s.town ?? 0 }, () => ({
          id: createSetupPieceId('town'),
          type: 'town' as const,
          damage: 0,
        })),
        cities: Array.from({ length: s.city ?? 0 }, () => ({
          id: createSetupPieceId('city'),
          type: 'city' as const,
          damage: 0,
        })),
        dahan: Array.from({ length: s.dahan ?? 0 }, () => ({
          id: createSetupPieceId('dahan'),
          damage: 0,
        })),
        blight: s.blight ?? 0,
        presenceBySpirit: {},
        presence: 0,
        beasts: useBranchAndClaw ? s.beasts ?? 0 : 0,
        wilds: 0,
        disease: useBranchAndClaw ? s.disease ?? 0 : 0,
        strife: 0,
        defend: 0,
        skipInvaderActions: false,
        skipBuildThisTurn: false,
      };
    });
  }

  // 2보드 투핸드 실물 맞물림:
  // - 좌측 보드 A: (0, 0), 1200x803
  // - 우측 보드 B: 180도 회전 후 offsetX = 700, offsetY = 27 위치 (중심 변환: (700 + 1200 - x, 27 + 803 - y))
  const leftBoard = BOARDS[boardIds[0]];
  const rightBoard = BOARDS[boardIds[1]];

  const leftLands: LandState[] = leftBoard.lands.map((def) => {
    const s = def.initialSetup;
    return {
      id: def.id,
      localNumber: def.id,
      shortLabel: `${leftBoard.id}${def.id}`,
      boardId: leftBoard.id,
      terrain: def.terrain,
      isCoastal: def.isCoastal,
      adjacentIds: [...def.adjacentIds],
      svgPath: '',
      center: { ...def.center },
      explorers: Array.from({ length: s.explorer ?? 0 }, () => ({
        id: createSetupPieceId('exp'),
        type: 'explorer' as const,
        damage: 0,
      })),
      towns: Array.from({ length: s.town ?? 0 }, () => ({
        id: createSetupPieceId('town'),
        type: 'town' as const,
        damage: 0,
      })),
      cities: Array.from({ length: s.city ?? 0 }, () => ({
        id: createSetupPieceId('city'),
        type: 'city' as const,
        damage: 0,
      })),
      dahan: Array.from({ length: s.dahan ?? 0 }, () => ({
        id: createSetupPieceId('dahan'),
        damage: 0,
      })),
      blight: s.blight ?? 0,
      presenceBySpirit: {},
      presence: 0,
      beasts: useBranchAndClaw ? s.beasts ?? 0 : 0,
      wilds: 0,
      disease: useBranchAndClaw ? s.disease ?? 0 : 0,
      strife: 0,
      defend: 0,
      skipInvaderActions: false,
      skipBuildThisTurn: false,
    };
  });

  const rightLands: LandState[] = rightBoard.lands.map((def) => {
    const s = def.initialSetup;
    return {
      id: def.id + 8,
      localNumber: def.id,
      shortLabel: `${rightBoard.id}${def.id}`,
      boardId: rightBoard.id,
      terrain: def.terrain,
      isCoastal: def.isCoastal,
      adjacentIds: def.adjacentIds.map((adj) => adj + 8),
      svgPath: '',
      center: {
        x: 700 + (1200 - def.center.x),
        y: 27 + (803 - def.center.y),
      },
      explorers: Array.from({ length: s.explorer ?? 0 }, () => ({
        id: createSetupPieceId('exp'),
        type: 'explorer' as const,
        damage: 0,
      })),
      towns: Array.from({ length: s.town ?? 0 }, () => ({
        id: createSetupPieceId('town'),
        type: 'town' as const,
        damage: 0,
      })),
      cities: Array.from({ length: s.city ?? 0 }, () => ({
        id: createSetupPieceId('city'),
        type: 'city' as const,
        damage: 0,
      })),
      dahan: Array.from({ length: s.dahan ?? 0 }, () => ({
        id: createSetupPieceId('dahan'),
        damage: 0,
      })),
      blight: s.blight ?? 0,
      presenceBySpirit: {},
      presence: 0,
      beasts: useBranchAndClaw ? s.beasts ?? 0 : 0,
      wilds: 0,
      disease: useBranchAndClaw ? s.disease ?? 0 : 0,
      strife: 0,
      defend: 0,
      skipInvaderActions: false,
      skipBuildThisTurn: false,
    };
  });

  const combined = [...leftLands, ...rightLands];

  // 맞물림 경계선 보드 간 인접 연결 (해안 대칭 맞물림)
  const leftSe = BOARD_SE_LAND[leftBoard.id];
  const rightSe = BOARD_SE_LAND[rightBoard.id] + 8;
  const crossLinks: [number, number][] = [
    [8, 15], // 좌측 8 <-> 우측 7
    [8, rightSe], // 좌측 8 <-> 우측 SE
    [7, 15], // 좌측 7 <-> 우측 7
    [7, 16], // 좌측 7 <-> 우측 8
    [8, 16], // 좌측 8 <-> 우측 8
    [leftSe, 16], // 좌측 SE <-> 우측 8
  ];

  for (const [idA, idB] of crossLinks) {
    const landA = combined.find((l) => l.id === idA);
    const landB = combined.find((l) => l.id === idB);
    if (landA && landB) {
      if (!landA.adjacentIds.includes(idB)) landA.adjacentIds.push(idB);
      if (!landB.adjacentIds.includes(idA)) landB.adjacentIds.push(idA);
    }
  }

  return combined;
}
