import type { BoardDefinition, BoardId, LandState } from '../types/game';

// 실제 보드게임 정령섬 표준(균형) 보드 A, B 데이터
// SVG 좌표계: viewBox="0 0 600 470" (하단 y=380~470은 해양(Ocean))
export const BOARDS: Record<'A' | 'B', BoardDefinition> = {
  A: {
    id: 'A',
    name: '보드 A (표준)',
    description:
      '기본판 대표 보드입니다. 중앙의 습지(5)가 사방과 맞닿아 있고, 내륙 산악(6)은 연결이 좁아 현신 배치가 중요합니다.',
    lands: [
      {
        id: 1,
        terrain: 'mountain',
        isCoastal: true,
        adjacentIds: [2, 4, 5, 6],
        svgPath: 'M 38,145 L 158,125 L 222,225 L 195,310 L 175,388 L 38,388 Z',
        center: { x: 122, y: 270 },
        initialSetup: {},
      },
      {
        id: 2,
        terrain: 'wetland',
        isCoastal: true,
        adjacentIds: [1, 3, 4, 5],
        svgPath: 'M 175,388 L 195,310 L 295,295 L 382,315 L 395,388 Z',
        center: { x: 288, y: 348 },
        initialSetup: { city: 1, dahan: 1, disease: 1 },
      },
      {
        id: 3,
        terrain: 'jungle',
        isCoastal: true,
        adjacentIds: [2, 4, 5],
        svgPath: 'M 395,388 L 382,315 L 448,268 L 562,272 L 562,388 Z',
        center: { x: 478, y: 336 },
        initialSetup: { dahan: 2 },
      },
      {
        id: 4,
        terrain: 'sands',
        isCoastal: false,
        adjacentIds: [1, 2, 3, 5, 8],
        svgPath: 'M 295,295 L 368,210 L 458,200 L 448,268 L 382,315 Z',
        center: { x: 388, y: 256 },
        initialSetup: { blight: 1 },
      },
      {
        id: 5,
        terrain: 'wetland',
        isCoastal: false,
        adjacentIds: [1, 2, 3, 4, 7, 8],
        svgPath: 'M 158,125 L 298,118 L 368,210 L 295,295 L 195,310 L 222,225 Z',
        center: { x: 262, y: 210 },
        initialSetup: { beasts: 1 }, // 가지와 발톱: 인쇄 아이콘이 없는 가장 낮은 번호 구역에 야수 1개
      },
      {
        id: 6,
        terrain: 'mountain',
        isCoastal: false,
        adjacentIds: [1, 7],
        svgPath: 'M 38,42 L 260,42 L 298,118 L 158,125 L 38,145 Z',
        center: { x: 155, y: 88 },
        initialSetup: { dahan: 1 },
      },
      {
        id: 7,
        terrain: 'sands',
        isCoastal: false,
        adjacentIds: [5, 6, 8],
        svgPath: 'M 260,42 L 562,42 L 562,155 L 442,165 L 368,210 L 298,118 Z',
        center: { x: 412, y: 112 },
        initialSetup: { dahan: 2 },
      },
      {
        id: 8,
        terrain: 'jungle',
        isCoastal: false,
        adjacentIds: [4, 5, 7],
        svgPath: 'M 442,165 L 562,155 L 562,272 L 448,268 L 458,200 L 368,210 Z',
        center: { x: 492, y: 215 },
        initialSetup: { town: 1 },
      },
    ],
  },
  B: {
    id: 'B',
    name: '보드 B (균형)',
    description:
      '해안 산악(2)에 도시가 있고 중앙 정글(4)이 거의 모든 구역과 연결되어 방어와 확장이 다이내믹합니다.',
    lands: [
      {
        id: 1,
        terrain: 'wetland',
        isCoastal: true,
        adjacentIds: [2, 4, 5],
        svgPath: 'M 38,150 L 165,135 L 210,238 L 185,388 L 38,388 Z',
        center: { x: 118, y: 278 },
        initialSetup: { dahan: 1 },
      },
      {
        id: 2,
        terrain: 'mountain',
        isCoastal: true,
        adjacentIds: [1, 3, 4, 5, 6],
        svgPath: 'M 185,388 L 210,238 L 308,268 L 392,295 L 398,388 Z',
        center: { x: 292, y: 334 },
        initialSetup: { city: 1, dahan: 1, disease: 1 },
      },
      {
        id: 3,
        terrain: 'sands',
        isCoastal: true,
        adjacentIds: [2, 4, 6],
        svgPath: 'M 398,388 L 392,295 L 465,255 L 562,258 L 562,388 Z',
        center: { x: 482, y: 332 },
        initialSetup: { dahan: 2 },
      },
      {
        id: 4,
        terrain: 'jungle',
        isCoastal: false,
        adjacentIds: [1, 2, 3, 5, 6, 7],
        svgPath: 'M 210,238 L 258,150 L 392,162 L 420,235 L 392,295 L 308,268 Z',
        center: { x: 325, y: 222 },
        initialSetup: { blight: 1 },
      },
      {
        id: 5,
        terrain: 'sands',
        isCoastal: false,
        adjacentIds: [1, 2, 4, 7, 8],
        svgPath: 'M 38,42 L 238,42 L 258,150 L 165,135 L 38,150 Z',
        center: { x: 148, y: 95 },
        initialSetup: { beasts: 1 },
      },
      {
        id: 6,
        terrain: 'wetland',
        isCoastal: false,
        adjacentIds: [2, 3, 4, 7, 8],
        svgPath: 'M 420,235 L 448,158 L 562,155 L 562,258 L 465,255 L 392,295 Z',
        center: { x: 488, y: 215 },
        initialSetup: { town: 1 },
      },
      {
        id: 7,
        terrain: 'mountain',
        isCoastal: false,
        adjacentIds: [4, 5, 6, 8],
        svgPath: 'M 238,42 L 428,42 L 448,158 L 392,162 L 258,150 Z',
        center: { x: 342, y: 102 },
        initialSetup: { dahan: 2 },
      },
      {
        id: 8,
        terrain: 'jungle',
        isCoastal: false,
        adjacentIds: [5, 6, 7],
        svgPath: 'M 428,42 L 562,42 L 562,155 L 448,158 Z',
        center: { x: 498, y: 98 },
        initialSetup: { dahan: 1 },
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

// SVG 경로 문자열의 모든 좌표 쌍에 변환 함수 적용
function transformSvgPath(
  path: string,
  transformPoint: (x: number, y: number) => { x: number; y: number }
): string {
  return path.replace(/(\d+(?:\.\d+)?),(\d+(?:\.\d+)?)/g, (_match, rawX, rawY) => {
    const pt = transformPoint(Number(rawX), Number(rawY));
    return `${pt.x},${pt.y}`;
  });
}

// 1보드 또는 2보드(투핸드 반대편 해안 맞물림) 섬 구역 생성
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

  // 2보드 투핸드 표준 반대편 해안(Opposite Shores) 배치:
  // - 남쪽 보드(boardIds[0]): 아래쪽 바다(y=766..840), 상단 경계 y=420 (y+378 평행이동)
  // - 북쪽 보드(boardIds[1]): 위쪽 바다(y=0..74), 하단 경계 y=420 (180도 회전: (600-x, 462-y))
  const southBoard = BOARDS[boardIds[0]];
  const northBoard = BOARDS[boardIds[1]];

  const southLands: LandState[] = southBoard.lands.map((def) => {
    const s = def.initialSetup;
    const transform = (x: number, y: number) => ({ x, y: y + 378 });
    return {
      id: def.id,
      localNumber: def.id,
      shortLabel: `${southBoard.id}${def.id}`,
      boardId: southBoard.id,
      terrain: def.terrain,
      isCoastal: def.isCoastal,
      adjacentIds: [...def.adjacentIds],
      svgPath: transformSvgPath(def.svgPath, transform),
      center: transform(def.center.x, def.center.y),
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

  const northLands: LandState[] = northBoard.lands.map((def) => {
    const s = def.initialSetup;
    const transform = (x: number, y: number) => ({ x: 600 - x, y: 462 - y });
    return {
      id: def.id + 8,
      localNumber: def.id,
      shortLabel: `${northBoard.id}${def.id}`,
      boardId: northBoard.id,
      terrain: def.terrain,
      isCoastal: def.isCoastal,
      adjacentIds: def.adjacentIds.map((adj) => adj + 8),
      svgPath: transformSvgPath(def.svgPath, transform),
      center: transform(def.center.x, def.center.y),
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

  const combined = [...southLands, ...northLands];

  // y=420 맞물림 경계선 보드 간 인접 연결 (양방향 대칭)
  const crossLinks: [number, number][] = [
    [6, 16], // A6 <-> B8
    [6, 15], // A6 <-> B7
    [7, 15], // A7 <-> B7
    [7, 13], // A7 <-> B5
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
