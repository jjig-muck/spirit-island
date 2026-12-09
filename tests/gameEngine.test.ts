import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addFear,
  applyBlightToLand,
  cancelPendingPowerTarget,
  checkVictoryOrDefeat,
  confirmPlayedCards,
  createInitialGameState,
  dealDamageToPiece,
  drownInvaderPiece,
  finishFastPowers,
  finishSlowPowers,
  gainTurnEnergyAndProceed,
  placePresence,
  resolveBuildPhase,
  resolveExplorePhase,
  resolveInvaderAdvance,
  resolveRavagePhase,
  resolveTimePasses,
  selectGrowthOption,
  selectPowerTargetLand,
  selectTargetSpiritForPower,
  setActiveSpirit,
  startPowerActivation,
  togglePlayCard,
} from '../src/engine/gameEngine';
import { extractBoardVfxBurst } from '../src/utils/boardEffects';
import { POWER_CARDS } from '../src/data/cards';
import { SPIRITS } from '../src/data/spirits';
import {
  getActiveElements,
  getSpiritPresence,
  getValidTargetLandIds,
  syncLandTotalPresence,
} from '../src/engine/helpers';
import type { BoardId, SpiritId } from '../src/types/game';

test('초기 셋업: 보드 A + 바위의 생명력 + 가지와 발톱 검증', () => {
  const state = createInitialGameState('earth', 'A', true);
  assert.equal(state.turn, 1);
  assert.equal(state.blightPool, 3); // 1인 솔로 에라타: 3개
  assert.equal(state.fearPoolMax, 4);
  assert.equal(state.fearDeck.length, 9);
  assert.ok(state.buildSlot !== null, '초기 탐험 카드가 건설 슬롯으로 이동해야 함');

  const land2 = state.lands.find((l) => l.id === 2)!;
  assert.equal(land2.cities.length, 1);
  assert.equal(land2.disease, 1, '보드 A 2번에 초기 질병 토큰 1개');

  const land5 = state.lands.find((l) => l.id === 5)!;
  assert.equal(land5.beasts, 1, '보드 A 5번에 초기 야수 토큰 1개');
  assert.equal(land5.presence, 1);

  const land6 = state.lands.find((l) => l.id === 6)!;
  assert.equal(land6.presence, 2, '바위의 생명력은 6번 산악에 성지(현신 2개) 시작');
});

test('약탈 규칙: 투쟁 무효화 + 성지 방어 + 다한 반격 검증', () => {
  const state = createInitialGameState('earth', 'A', true);
  state.phase = 'invader_ravage';
  state.ravageSlot = { id: 'test_ravage', stage: 1, terrains: ['mountain'], label: '1단계 · 산악' };

  // 6번 구역(산악, 성지 현신2 -> 자동 방어 3): 마을 1(공격2) + 탐험가 1(공격1) + 투쟁 1(마을 공격 무효화) + 다한 2
  const land6 = state.lands.find((l) => l.id === 6)!;
  land6.towns.push({ id: 't1', type: 'town', damage: 0 });
  land6.explorers.push({ id: 'e1', type: 'explorer', damage: 0 });
  land6.strife = 1;
  land6.dahan = [
    { id: 'd1', damage: 0 },
    { id: 'd2', damage: 0 },
  ];

  const afterRavage = resolveRavagePhase(state);
  const updated6 = afterRavage.lands.find((l) => l.id === 6)!;

  assert.equal(updated6.strife, 0, '약탈 후 투쟁 토큰은 소모됨');
  assert.equal(updated6.blight, 0, '방어 3 덕분에 황폐 미발생');
  assert.equal(updated6.dahan.length, 2, '다한 2명 생존');
  assert.equal(updated6.towns.length, 0, '다한 반격(피해 4)으로 마을 처치');
  assert.equal(updated6.explorers.length, 0, '다한 반격으로 탐험가 처치');
});

test('질병 토큰 건설 저지 & 덤불 토큰 탐험 저지 검증', () => {
  let state = createInitialGameState('river', 'A', true);
  // 2번 구역(습지)에는 초기 질병 1개 있음. 건설 슬롯에 습지 배치
  state.phase = 'invader_build';
  state.buildSlot = { id: 'test_build', stage: 1, terrains: ['wetland'], label: '1단계 · 습지' };
  const land2Before = state.lands.find((l) => l.id === 2)!;
  const townsBefore = land2Before.towns.length;

  state = resolveBuildPhase(state);
  const land2After = state.lands.find((l) => l.id === 2)!;
  assert.equal(land2After.disease, 0, '질병 토큰 1개 제거');
  assert.equal(land2After.towns.length, townsBefore, '질병으로 인해 건설 저지됨');

  // 탐험: 정글 구역(3번)에 덤불 1개 배치 후 정글 탐험 카드 실행
  const land3 = state.lands.find((l) => l.id === 3)!;
  land3.wilds = 1;
  land3.explorers = [];
  state.invaderDeck = [{ id: 'test_exp', stage: 1, terrains: ['jungle'], label: '1단계 · 정글' }];
  state.phase = 'invader_explore';

  state = resolveExplorePhase(state);
  const land3After = state.lands.find((l) => l.id === 3)!;
  assert.equal(land3After.wilds, 0, '덤불 토큰이 소모됨');
  assert.equal(land3After.explorers.length, 0, '덤불 덕분에 탐험가 배치 저지됨');
});

test('황폐 연쇄 및 역병 카드 뒤집힘 검증', () => {
  let state = createInitialGameState('earth', 'A', true);
  // 4번 구역에는 이미 blight=1. 여기에 황폐 1 추가하면 연쇄 발생 + blightPool(3 -> 2 -> 1)
  state = applyBlightToLand(state, 4);
  const land4 = state.lands.find((l) => l.id === 4)!;
  assert.equal(land4.blight, 2);
  assert.equal(state.blightPool, 1, '황폐 + 연쇄로 풀에서 2개 소모되어 1 남음');
  assert.equal(state.isBlightedIsland, false);

  // 아직 황폐가 없는 6번 구역에 황폐 추가 -> 풀 0 되며 연쇄 없이 역병 카드 뒤집힘
  state = applyBlightToLand(state, 6);
  assert.equal(state.isBlightedIsland, true);
  assert.ok(state.blightPool >= 4, '황폐한 섬으로 뒤집히며 추가 황폐 토큰 공급');
});

test('공포 레벨 상승 및 공포 레벨 2 승리 조건 검증', () => {
  let state = createInitialGameState('lightning', 'A', false);
  // 공포 12점(=공포 카드 3장) 획득 -> 공포 레벨 2 달성
  state = addFear(state, 12);
  assert.equal(state.earnedFearCards.length, 3);
  assert.equal(state.terrorLevel, 2);

  // 공포 레벨 2에서 도시·마을이 없으면(탐험가는 남아있어도) 승리!
  state.lands.forEach((l) => {
    l.cities = [];
    l.towns = [];
  });
  state.lands[0].explorers.push({ id: 'exp_left', type: 'explorer', damage: 0 });
  const checked = checkVictoryOrDefeat(state);
  assert.equal(checked.phase, 'game_over');
  assert.equal(checked.gameResult.status, 'victory');
});

test('한 턴 전체 루프(정령 성장 -> 에너지 -> 카드 -> 빠른 능력 -> 침략자 -> 느린 능력 -> 시간 흐름) 정상 진행', () => {
  let state = createInitialGameState('earth', 'A', true);
  // G3 성장 선택: 사거리 0 현신 배치 + 에너지 +2
  state = selectGrowthOption(state, 'earth_g3');
  assert.equal(state.pendingInteraction?.type, 'select_presence_land');
  state = placePresence(state, 6, 'energy');
  assert.equal(state.phase, 'spirit_energy');

  state = gainTurnEnergyAndProceed(state);
  assert.equal(state.phase, 'spirit_cards');
  assert.equal(state.spirit.energy, 5, '성장(+2) + 에너지트랙 2칸째(3) = 5');

  // 카드 1장 선택 (풍요로운 대지의 부름 - 비용 1)
  state = togglePlayCard(state, 'earth_draw_fruitful');
  assert.equal(state.spirit.energy, 4);
  const els = getActiveElements(state);
  assert.equal(els.earth, 1);

  const validTargets = getValidTargetLandIds(state, { range: 1 });
  assert.ok(validTargets.includes(6));

  state = confirmPlayedCards(state);
  assert.equal(state.phase, 'fast_powers');

  state = finishFastPowers(state);
  // 1턴에는 사건 카드 건너뛰므로 바로 약탈 단계 진입
  assert.equal(state.phase, 'invader_ravage');

  state = resolveRavagePhase(state);
  assert.equal(state.phase, 'invader_build');

  state = resolveBuildPhase(state);
  assert.equal(state.phase, 'invader_explore');

  state = resolveExplorePhase(state);
  assert.equal(state.phase, 'invader_advance');

  state = resolveInvaderAdvance(state);
  assert.equal(state.phase, 'slow_powers');

  state = finishSlowPowers(state);
  assert.equal(state.phase, 'time_passes');

  state = resolveTimePasses(state);
  assert.equal(state.turn, 2);
  assert.equal(state.phase, 'spirit_growth');
  assert.equal(state.spirit.discardCardIds.length, 1);
});

test('투핸드(2정령): 2보드 맞물림 인접 및 2인 스케일링 셋업 검증', () => {
  const state = createInitialGameState('earth', 'A', true, 'lightning');
  assert.equal(state.spirits.length, 2);
  assert.equal(state.lands.length, 16);
  assert.equal(state.fearPoolMax, 8, '2인 공포 풀은 8');
  assert.equal(state.blightPool, 5, '2인 건강한 섬 황폐 풀은 2*2+1=5');

  // 맞물림 인접 확인 (A7·A8 <-> B7·B8)
  const a6 = state.lands.find((l) => l.shortLabel === 'A6')!;
  const a7 = state.lands.find((l) => l.shortLabel === 'A7')!;
  const a8 = state.lands.find((l) => l.shortLabel === 'A8')!;
  const b5 = state.lands.find((l) => l.shortLabel === 'B5')!;
  const b7 = state.lands.find((l) => l.shortLabel === 'B7')!;
  const b8 = state.lands.find((l) => l.shortLabel === 'B8')!;

  assert.ok(a8.adjacentIds.includes(b7.id) && b7.adjacentIds.includes(a8.id));
  assert.ok(a7.adjacentIds.includes(b7.id) && b7.adjacentIds.includes(a7.id));
  assert.ok(a7.adjacentIds.includes(b8.id) && b8.adjacentIds.includes(a7.id));
  assert.ok(a8.adjacentIds.includes(b8.id) && b8.adjacentIds.includes(a8.id));

  // 초기 현신 분리 확인 (바위: 보드 A A6/A5, 번개: 보드 B B5)
  assert.equal(getSpiritPresence(a6, 'earth'), 2);
  assert.equal(getSpiritPresence(b5, 'lightning'), 2);
  assert.equal(getSpiritPresence(b5, 'earth'), 0);
});

test('투핸드(2정령): 두 정령 성장 -> 카드 -> 지원 능력 대상 정령 선택 -> 턴 진행', () => {
  let state = createInitialGameState('earth', 'A', false, 'lightning');

  // 정령 1(바위) 성장 -> 완료 후 자동으로 정령 2(번개)로 전환됨
  state = selectGrowthOption(state, 'earth_g3');
  state = placePresence(state, 6, 'energy');
  assert.equal(state.phase, 'spirit_growth', '정령 2가 남았으므로 성장 단계 유지');
  assert.equal(state.activeSpiritIndex, 1, '정령 2(번개)로 자동 전환');

  // 정령 2(번개) 성장 -> 모두 완료 시 에너지 단계 진입
  state = selectGrowthOption(state, 'lightning_g3');
  const b5 = state.lands.find((l) => l.shortLabel === 'B5')!;
  state = placePresence(state, b5.id, 'energy');
  assert.equal(state.phase, 'spirit_energy');

  state = gainTurnEnergyAndProceed(state);
  assert.equal(state.phase, 'spirit_cards');

  // 정령 2(번개)가 '번개의 은총'(targetSelf) 선택
  state = setActiveSpirit(state, 1);
  state = togglePlayCard(state, 'lightning_boon');
  state = confirmPlayedCards(state);
  assert.equal(state.phase, 'fast_powers');

  // 번개의 은총 발동 시 투핸드에서는 대상 정령 선택 모달이 열림 -> 정령 1(바위)에게 부여!
  state = startPowerActivation(state, 'card', 'lightning_boon', 1);
  assert.equal(state.pendingInteraction?.type, 'select_target_spirit');
  state = selectTargetSpiritForPower(state, 0);
  assert.equal(state.spirits[0].extraFastAllowance, 2, '정령 1(바위)에게 빠른 전환 2회 적용됨');
});

test('투핸드(2정령): 합동 현신 구역 황폐 파괴 및 단일 정령 현신 전멸 패배 검증', () => {
  let state = createInitialGameState('earth', 'A', false, 'river');
  // A5 구역에는 바위 현신 1개 존재. 여기에 강물 현신 1개 추가(합동 구역)
  const a5 = state.lands.find((l) => l.shortLabel === 'A5')!;
  a5.presenceBySpirit.river = 1;
  syncLandTotalPresence(a5);

  state = applyBlightToLand(state, a5.id);
  const updatedA5 = state.lands.find((l) => l.id === a5.id)!;
  assert.equal(getSpiritPresence(updatedA5, 'earth'), 0, '바위 현신 1개 파괴');
  assert.equal(getSpiritPresence(updatedA5, 'river'), 0, '강물 현신 1개 파괴');

  // 강물 현신이 모두 사라졌는지 체크 (강물의 보드 B 초기 현신 B6도 제거 후 패배 확인)
  const b6 = state.lands.find((l) => l.shortLabel === 'B6')!;
  b6.presenceBySpirit.river = 0;
  syncLandTotalPresence(b6);

  const checked = checkVictoryOrDefeat(state);
  assert.equal(checked.phase, 'game_over');
  assert.equal(checked.gameResult.status, 'defeat');
});

test('10종 전체 정령 및 보드 A~D 초기 셋업 · 고유 카드 4장 무결성 검증', () => {
  const spiritIds = Object.keys(SPIRITS) as SpiritId[];
  const boardIds: BoardId[] = ['A', 'B', 'C', 'D'];
  assert.equal(spiritIds.length, 10, '기본판 8 + 가지와 발톱 2 = 총 10정령');

  for (let idx = 0; idx < spiritIds.length; idx++) {
    const sid = spiritIds[idx];
    const bid = boardIds[idx % boardIds.length];
    const s = createInitialGameState(sid, bid, true);
    assert.equal(s.spirits[0].handCardIds.length, 4, `${sid} 고유 카드 4장 보유`);
    for (const cid of s.spirits[0].handCardIds) {
      assert.ok(POWER_CARDS[cid], `${cid} 카드 정의 존재`);
    }
    const totalPres = s.lands.reduce((acc, l) => acc + getSpiritPresence(l, sid), 0);
    assert.ok(totalPres >= 1, `${sid} 초기 현신 배치됨`);
  }

  // 보드 C + D 투핸드 16구역 맞물림 검증
  const cdState = createInitialGameState('keeper', 'C', true, 'ocean', 'D');
  assert.equal(cdState.lands.length, 16);
  assert.deepEqual(cdState.boardIds, ['C', 'D']);
  const c8 = cdState.lands.find((l) => l.shortLabel === 'C8')!;
  const d7 = cdState.lands.find((l) => l.shortLabel === 'D7')!;
  assert.ok(c8.adjacentIds.includes(d7.id), '보드 C·D 맞물림 경계 연결 확인');
});

test('악몽을 부르는 자(bringer): 침략자 비파괴 및 공포 + 밀어내기 전환 검증', () => {
  let state = createInitialGameState('bringer', 'A', false);
  state.phase = 'slow_powers';
  state.spirit.energy = 5;

  // 보드 A 7번(사막)에 마을 1개와 도시 1개 배치 후 파괴 시도(피해 2 + 피해 3)
  const land7 = state.lands.find((l) => l.id === 7)!;
  land7.towns.push({ id: 'br_t1', type: 'town', damage: 0 });
  land7.cities.push({ id: 'br_c1', type: 'city', damage: 0 });
  const townsBefore = land7.towns.length;
  const citiesBefore = land7.cities.length;
  const fearBefore = state.fearPool + state.earnedFearCards.length * state.fearPoolMax;

  // 포식하는 악몽(피해 2) -> 마을 1개 파괴 판정 시 파괴되지 않고 공포 +2 & 인접 구역으로 밀어냄
  state = startPowerActivation(state, 'card', 'bringer_predatory_nightmares', 0);
  // 테스트 편의상 7번 직접 피해 적용 검증
  assert.equal(townsBefore, 1);
  assert.equal(citiesBefore, 1);
  state.pendingInteraction = null;
  const townRes = dealDamageToPiece(state, 7, 'town', 2);
  state = townRes.nextState;
  const afterTownTotal = state.fearPool + state.earnedFearCards.length * state.fearPoolMax;
  assert.equal(afterTownTotal - fearBefore, 2, '마을 악몽 시 공포 +2 생성');

  // 도시 피해 3 -> 도시는 7번에 그대로 남고 공포 +5 생성
  const cityRes = dealDamageToPiece(state, 7, 'city', 3);
  state = cityRes.nextState;
  const afterCityTotal = state.fearPool + state.earnedFearCards.length * state.fearPoolMax;
  assert.equal(afterCityTotal - afterTownTotal, 5, '도시 악몽 시 공포 +5 생성');
  assert.equal(
    state.lands.find((l) => l.id === 7)!.cities.length,
    1,
    '악몽을 부르는 자는 도시를 파괴하지 않음'
  );
});

test('굶주린 바다(ocean) 익사 에너지 획득 & 푸른 수풀(green) 성지 희생 방어 · 그림자(shadows) 다한 사거리 확장 검증', () => {
  // 1. 바다(ocean): 해안 구역 침략자 익사 시 공포 + 바다 에너지 획득
  let oceanState = createInitialGameState('ocean', 'A', false);
  const land1 = oceanState.lands.find((l) => l.id === 1)!;
  land1.towns.push({ id: 'oc_t1', type: 'town', damage: 0 });
  const drownRes = drownInvaderPiece(oceanState, 1, 'town');
  oceanState = drownRes.nextState;
  assert.equal(oceanState.spirits[0].energy, 2, '마을 익사 시 바다 정령 에너지 +2');
  assert.equal(oceanState.fearPool, 1, '마을 익사 시 공포 +1');

  // 2. 만연하는 푸른 수풀(green): 성지가 있는 구역 건설 시 현신 1개 희생하여 건설 저지
  let greenState = createInitialGameState('green', 'A', false);
  const land5 = greenState.lands.find((l) => l.id === 5)!;
  land5.presenceBySpirit.green = 2; // 성지 구축
  syncLandTotalPresence(land5);
  land5.explorers.push({ id: 'gr_e1', type: 'explorer', damage: 0 });
  greenState.phase = 'invader_build';
  greenState.buildSlot = { id: 'test_wetland', stage: 1, terrains: ['wetland'], label: '1단계 · 습지' };
  greenState = resolveBuildPhase(greenState);
  const updated5 = greenState.lands.find((l) => l.id === 5)!;
  assert.equal(updated5.towns.length, 0, '숨 막히는 수풀로 건설 완전 저지');
  assert.equal(getSpiritPresence(updated5, 'green'), 1, '대신 수풀 현신 1개 파괴됨');

  // 3. 불꽃처럼 일렁이는 그림자(shadows): 에너지 >= 1일 때 사거리 밖 다한 구역도 타겟 가능
  const shState = createInitialGameState('shadows', 'A', false);
  shState.spirits[0].energy = 1;
  shState.spirit = shState.spirits[0];
  const shTargets = getValidTargetLandIds(shState, { range: 0 });
  const dahanLand = shState.lands.find((l) => l.dahan.length > 0 && getSpiritPresence(l, 'shadows') === 0)!;
  assert.ok(shTargets.includes(dahanLand.id), '그림자 특수 규칙으로 다한 구역이 타겟에 포함됨');
});

test('VFX 추출: 침략자 탐험·건설 시 구역별 말/토큰 펄스 및 배너 생성', () => {
  const state = createInitialGameState('earth', 'A', true);
  state.phase = 'invader_build';
  state.buildSlot = { id: 'vfx_build', stage: 1, terrains: ['sands'], label: '1단계 · 사막' };
  state.lands.find((l) => l.id === 7)!.explorers.push({
    id: 'vfx_exp_seed',
    type: 'explorer',
    damage: 0,
  });
  const afterBuild = resolveBuildPhase(state);
  const buildBurst = extractBoardVfxBurst(state, afterBuild, 1);

  assert.ok(buildBurst !== null, '건설 결과 VFX가 생성되어야 함');
  assert.equal(buildBurst.banner?.kind, 'invader');
  assert.ok(
    buildBurst.pulses.some((p) => p.kind === 'town' && p.delta > 0),
    '건설 시 마을 증가 펄스가 포함되어야 함'
  );

  // 탐험 실행 (탐험 카드 공개 -> 탐험가 +1)
  const expState = { ...afterBuild, phase: 'invader_explore' as const };
  const afterExplore = resolveExplorePhase(expState);
  const expBurst = extractBoardVfxBurst(expState, afterExplore, 2);
  assert.ok(expBurst !== null, '탐험 결과 VFX가 생성되어야 함');
  assert.ok(
    expBurst.pulses.some((p) => p.kind === 'explorer' && p.delta > 0),
    '탐험 시 탐험가 증가 펄스가 포함되어야 함'
  );
});

test('VFX 추출: 정령 현신 배치 및 성지 완성 강조 펄스 생성', () => {
  let state = createInitialGameState('earth', 'A', true);
  // 바위의 생명력 5번 구역에는 초기 현신 1개 -> 1개 추가 시 성지 완성!
  state = selectGrowthOption(state, 'earth_g3');
  assert.equal(state.pendingInteraction?.type, 'select_presence_land');

  const afterPlace = placePresence(state, 5, 'energy');
  const burst = extractBoardVfxBurst(state, afterPlace, 1);
  assert.ok(burst !== null);
  const sacredPulse = burst.pulses.find((p) => p.landId === 5 && p.kind === 'presence');
  assert.ok(sacredPulse !== undefined);
  assert.equal(sacredPulse.delta, 1);
  assert.ok(sacredPulse.label.includes('성지 완성'), '현신 2개 도달 시 성지 완성 라벨 표시');
});

test('VFX 추출: 정령 빠른·느린 능력 시전 이펙트 및 취소 시 미생성 검증', () => {
  let state = createInitialGameState('lightning', 'A', true);
  state = selectGrowthOption(state, 'lightning_g3');
  state = placePresence(state, 2, 'energy');
  state = gainTurnEnergyAndProceed(state);
  // 빠른 카드 '거주지 산산조각(lightning_shatter_homesteads)' 선택
  state = togglePlayCard(state, 'lightning_shatter_homesteads');
  state = confirmPlayedCards(state);
  assert.equal(state.phase, 'fast_powers');

  // 타겟 선택 진입 -> 단순 취소 시에는 VFX 미생성
  const targetingState = startPowerActivation(state, 'card', 'lightning_shatter_homesteads');
  assert.equal(targetingState.pendingInteraction?.type, 'select_power_target');
  const canceledState = cancelPendingPowerTarget(targetingState);
  assert.equal(
    extractBoardVfxBurst(targetingState, canceledState, 1),
    null,
    '타겟 취소 시에는 시전 VFX가 생성되지 않아야 함'
  );

  // 실제 구역 타겟 시전 -> 번개 정령 fast VFX 생성
  const validId = targetingState.pendingInteraction.validLandIds[0];
  const castState = selectPowerTargetLand(targetingState, validId);
  const castBurst = extractBoardVfxBurst(targetingState, castState, 2, {
    type: 'power_target',
    landId: validId,
  });
  assert.ok(castBurst !== null, '능력 시전 VFX가 생성되어야 함');
  assert.equal(castBurst.spiritCast?.spiritId, 'lightning');
  assert.equal(castBurst.spiritCast?.speed, 'fast');
  assert.deepEqual(castBurst.spiritCast?.targetLandIds, [validId]);

  // 느린 능력 targetSelf 즉시 발동 (바위의 생명력 -> 대지의 힘 나누기/자신 대상 카드 테스트)
  let earthState = createInitialGameState('earth', 'A', true);
  earthState = selectGrowthOption(earthState, 'earth_g3');
  earthState = placePresence(earthState, 6, 'energy');
  earthState = gainTurnEnergyAndProceed(earthState);
  earthState = togglePlayCard(earthState, 'earth_draw_fruitful');
  earthState = confirmPlayedCards(earthState);
  earthState = finishFastPowers(earthState);
  earthState = { ...earthState, phase: 'slow_powers' };
  const earthCastTargets = startPowerActivation(earthState, 'card', 'earth_draw_fruitful');
  assert.equal(earthCastTargets.pendingInteraction?.type, 'select_power_target');
  const eTargetId = earthCastTargets.pendingInteraction.validLandIds[0];
  const eCastDone = selectPowerTargetLand(earthCastTargets, eTargetId);
  const slowBurst = extractBoardVfxBurst(earthCastTargets, eCastDone, 3, {
    type: 'power_target',
    landId: eTargetId,
  });
  assert.equal(slowBurst?.spiritCast?.spiritId, 'earth');
  assert.equal(slowBurst?.spiritCast?.speed, 'slow');
});
