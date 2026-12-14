import type { AdversaryDefinition, AdversaryId } from '../types/game';

// 공식 〈정령섬〉 적대국(Adversaries) 규칙 정의
export const ADVERSARIES: Record<AdversaryId, AdversaryDefinition> = {
  none: {
    id: 'none',
    name: '적대국 없음 (기본)',
    englishName: 'No Adversary',
    flagLabel: '기본',
    escalationTitle: '확대 규칙 없음',
    escalationDescription: '추가 적대국 규칙 없이 기본 침략자 덱(1단계 3장 · 2단계 4장 · 3단계 5장)으로 진행합니다.',
    maxLevel: 0,
    levels: [
      {
        level: 0,
        difficulty: 0,
        title: '기본 난이도 (0)',
        description: '처음 규칙을 익히기 좋은 표준 게임 설정입니다.',
      },
    ],
  },
  prussia: {
    id: 'prussia',
    name: '브란덴부르크-프로이센',
    englishName: 'Kingdom of Brandenburg-Prussia',
    flagLabel: '프로이센',
    escalationTitle: '영토 침범 (Land Rush)',
    escalationDescription:
      '2단계 침략자 카드 탐험 시, 도시나 마을이 없는 보드별 지정 구역 1곳에 마을 1개를 추가합니다.',
    maxLevel: 6,
    levels: [
      {
        level: 0,
        difficulty: 1,
        title: 'Lv.0 확대 (난이도 1)',
        description: '2단계 탐험 카드 공개 시 확대 규칙(Land Rush)이 적용됩니다.',
      },
      {
        level: 1,
        difficulty: 2,
        title: 'Lv.1 전초기지 (난이도 2)',
        description: '초기 셋업 시 각 보드 3번 구역에 마을 1개를 추가로 배치합니다.',
      },
      {
        level: 2,
        difficulty: 4,
        title: 'Lv.2 선제 강습 (난이도 4)',
        description: '침략자 덱 1단계 카드 3장 아래에 3단계 카드 1장을 앞당겨 배치합니다.',
      },
      {
        level: 3,
        difficulty: 6,
        title: 'Lv.3 총공세 I (난이도 6)',
        description: '1단계 카드 1장 제거 (덱: 1-1-3-2-2-2-2-3-3-3-3), 공포 덱 10장(3/4/3).',
      },
      {
        level: 4,
        difficulty: 7,
        title: 'Lv.4 총공세 II (난이도 7)',
        description: '2단계 카드 1장 제거 (덱: 1-1-3-2-2-2-3-3-3-3), 공포 덱 11장(4/4/3).',
      },
      {
        level: 5,
        difficulty: 9,
        title: 'Lv.5 총공세 III (난이도 9)',
        description: '1단계 카드 1장 추가 제거 (덱: 1-3-2-2-2-3-3-3-3), 공포 덱 11장(4/4/3).',
      },
      {
        level: 6,
        difficulty: 10,
        title: 'Lv.6 총력전 (난이도 10)',
        description: '1단계 카드를 전부 제거해 즉시 3단계로 시작합니다 (덱: 3-2-2-2-3-3-3-3), 공포 덱 12장(4/4/4).',
      },
    ],
  },
  sweden: {
    id: 'sweden',
    name: '스웨덴 왕국',
    englishName: 'Kingdom of Sweden',
    flagLabel: '스웨덴',
    escalationTitle: '왕실의 징발 (Swayed by the Invaders)',
    escalationDescription:
      '2단계 침략자 카드 탐험 후, 각 보드에서 침략자가 있는 구역 중 다한이 있는 곳의 다한 1명을 마을 1개로 교체합니다.',
    maxLevel: 3,
    levels: [
      {
        level: 0,
        difficulty: 1,
        title: 'Lv.0 확대 (난이도 1)',
        description: '2단계 탐험 시 다한 회유/징발 확대 규칙이 적용됩니다.',
      },
      {
        level: 1,
        difficulty: 2,
        title: 'Lv.1 무자비한 약탈 (난이도 2)',
        description: '약탈 시 땅에 가한 실피해가 6 이상이면 황폐 토큰을 2개 놓습니다(연쇄 유발!).',
      },
      {
        level: 2,
        difficulty: 3,
        title: 'Lv.2 광산 개척 (난이도 3)',
        description: '초기 셋업 시 각 보드 4번 구역에 도시 1개, 8번 구역에 마을 1개를 추가 배치합니다.',
      },
      {
        level: 3,
        difficulty: 5,
        title: 'Lv.3 정예 약탈군 (난이도 5)',
        description: '약탈 시 마을 공격력이 3, 도시 공격력이 5로 증가합니다!',
      },
    ],
  },
};

export function getAdversaryDifficulty(id: AdversaryId, level: number): number {
  const def = ADVERSARIES[id];
  if (!def) return 0;
  const clamped = Math.max(0, Math.min(def.maxLevel, level));
  return def.levels.find((l) => l.level === clamped)?.difficulty ?? 0;
}
