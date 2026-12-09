import { useEffect, useRef, useState } from 'react';
import { BOARDS } from './data/boards';
import { SPIRITS } from './data/spirits';
import { ActionBanner } from './components/ActionBanner';
import { GameStage3D } from './components/GameStage3D';
import { IslandBoardSvg } from './components/IslandBoardSvg';
import { InteractionPanel } from './components/InteractionPanel';
import { LocalizationProvider } from './components/LocalizationContext';
import { RulebookModal } from './components/RulebookModal';
import { SpiritBoardPanel } from './components/SpiritBoardPanel';
import { TopHudBar } from './components/TopHudBar';
import {
  extractBoardVfxBurst,
  type BoardVfxBurst,
  type VfxActionHint,
} from './utils/boardEffects';
import {
  advanceEventCardStep,
  applyDamageAllocation,
  applyDestroyChoice,
  cancelPendingPowerTarget,
  confirmPlayedCards,
  convertPresenceToBeast,
  createInitialGameState,
  drawPowerCardChoices,
  finishDamageAllocation,
  finishFastPowers,
  finishPushGather,
  finishSlowPowers,
  forgetCardForMajor,
  gainTurnEnergyAndProceed,
  getValidPresencePlacementLands,
  movePiecePushGather,
  pickDraftedPowerCard,
  placePresence,
  resolveBlightedIslandStep,
  resolveBuildPhase,
  resolveEventChoice,
  resolveExplorePhase,
  resolveInvaderAdvance,
  resolveNextFearCard,
  resolveRavagePhase,
  resolveTimePasses,
  selectGrowthOption,
  selectPowerTargetLand,
  selectTargetSpiritForPower,
  setActiveSpirit,
  skipRemainingPowerCard,
  startPowerActivation,
  toggleGreenSacrifice,
  toggleMakeCardFast,
  togglePlayCard,
} from './engine/gameEngine';
import type { BoardId, GameState, SpiritId } from './types/game';

type MobileTab = 'map' | 'spirit' | 'cards';

export function App() {
  // 시작 설정 상태
  const [playMode, setPlayMode] = useState<'solo' | 'twoHanded'>('solo');
  const [setupSpirit1, setSetupSpirit1] = useState<SpiritId>('earth');
  const [setupSpirit2, setSetupSpirit2] = useState<SpiritId>('lightning');
  const [setupBoard, setSetupBoard] = useState<BoardId>('A');
  const [setupBoard2, setSetupBoard2] = useState<BoardId>('B');
  const [setupBranchClaw, setSetupBranchClaw] = useState<boolean>(true);
  const [koreanOverlay, setKoreanOverlay] = useState<boolean>(true);
  const [viewLayout, setViewLayout] = useState<'stage3d' | 'classic2d'>('stage3d');
  const [inSetupScreen, setInSetupScreen] = useState<boolean>(true);

  const [state, setState] = useState<GameState>(() =>
    createInitialGameState('earth', 'A', true)
  );
  const stateRef = useRef<GameState>(state);
  const vfxCounterRef = useRef<number>(0);
  const [vfxBurst, setVfxBurst] = useState<BoardVfxBurst | null>(null);
  const [history, setHistory] = useState<GameState[]>([]);
  const [selectedLandId, setSelectedLandId] = useState<number | null>(null);
  const [showRulebook, setShowRulebook] = useState<boolean>(false);
  const [presenceTrackChoice, setPresenceTrackChoice] = useState<'energy' | 'plays'>('energy');
  const [mobileTab, setMobileTab] = useState<MobileTab>('map');
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 900 : false
  );

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const handleResize = () => setIsMobileViewport(window.innerWidth <= 900);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // 상태 전이 실행 및 보드 VFX 추출 (모바일 자동 탭 전환 포함)
  const commitState = (
    updater: (prev: GameState) => GameState,
    actionHint?: VfxActionHint
  ) => {
    const prev = stateRef.current;
    const next = updater(prev);
    if (next === prev) return;
    stateRef.current = next;
    setState(next);
    setHistory((h) => [...h.slice(-39), prev]);

    const t = next.pendingInteraction?.type;
    if (t === 'select_power_target' || t === 'select_presence_land') {
      setMobileTab('map');
    }

    const burst = extractBoardVfxBurst(
      prev,
      next,
      vfxCounterRef.current + 1,
      actionHint
    );
    if (burst) {
      vfxCounterRef.current += 1;
      setVfxBurst(burst);
    }
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    stateRef.current = prev;
    setState(prev);
    setVfxBurst(null);
  };

  const startNewGame = () => {
    const second = playMode === 'twoHanded' ? setupSpirit2 : undefined;
    const secondBoard =
      playMode === 'twoHanded'
        ? setupBoard2 !== setupBoard
          ? setupBoard2
          : setupBoard === 'B'
            ? 'A'
            : 'B'
        : undefined;
    const initial = createInitialGameState(
      setupSpirit1,
      setupBoard,
      setupBranchClaw,
      second,
      secondBoard
    );
    stateRef.current = initial;
    setState(initial);
    setVfxBurst(null);
    setHistory([]);
    setSelectedLandId(null);
    setMobileTab('map');
    setInSetupScreen(false);
  };

  // ================= 초기 셋업 화면 =================
  if (inSetupScreen) {
    const canStartTwoHanded =
      playMode === 'solo' ||
      (setupSpirit1 !== setupSpirit2 && setupBoard !== setupBoard2);

    return (
      <LocalizationProvider
        koreanOverlay={koreanOverlay}
        onToggle={() => setKoreanOverlay((v) => !v)}
      >
        <div className="setup-container">
          <div className="setup-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h1 style={{ margin: 0, fontSize: '22px', color: '#fde047' }}>
                  🏝️ 정령섬 + 가지와 발톱 (전 정령 10종 · 보드 A~D)
                </h1>
                <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#cbd5e1' }}>
                  기본판 정령 8종 + 가지와 발톱 정령 2종, 섬 보드 A~D, 카드·정령 보드 한글판 이미지까지 완비했습니다.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {!isMobileViewport && (
                  <button
                    onClick={() =>
                      setViewLayout((v) => (v === 'stage3d' ? 'classic2d' : 'stage3d'))
                    }
                    className="hud-icon-btn"
                    style={{
                      background:
                        viewLayout === 'stage3d'
                          ? 'rgba(15, 118, 110, 0.38)'
                          : undefined,
                      borderColor: viewLayout === 'stage3d' ? '#2dd4bf' : undefined,
                    }}
                  >
                    {viewLayout === 'stage3d' ? '🎲 3D 디오라마 모드' : '📋 클래식 2D 모드'}
                  </button>
                )}
                <button
                  onClick={() => setKoreanOverlay((v) => !v)}
                  className="hud-icon-btn"
                  style={{
                    background: koreanOverlay ? 'rgba(2, 132, 199, 0.35)' : undefined,
                    borderColor: koreanOverlay ? '#38bdf8' : undefined,
                  }}
                >
                  {koreanOverlay ? '🇰🇷 카드 한글판' : '🇺🇸 영문 원문'}
                </button>
                <button onClick={() => setShowRulebook(true)} className="hud-icon-btn">
                  📖 핵심 규칙 1분 요약
                </button>
              </div>
            </div>

            {/* 1. 플레이 방식 선택 */}
            <h2 style={{ fontSize: '14.5px', color: '#7dd3fc', marginTop: '18px', marginBottom: '6px' }}>
              1. 플레이 방식 선택
            </h2>
            <div className="mode-switch-grid">
              <button
                onClick={() => setPlayMode('solo')}
                className={`mode-btn ${playMode === 'solo' ? 'active' : ''}`}
              >
                <div style={{ fontWeight: 800, fontSize: '14px', color: '#fde047' }}>
                  🧘 1정령 솔로 (입문 추천)
                </div>
                <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '3px' }}>
                  보드 1개(A~D 중 선택)로 정령 1명을 조종하며 기본 턴 흐름을 빠르게 익힙니다.
                </div>
              </button>
              <button
                onClick={() => setPlayMode('twoHanded')}
                className={`mode-btn ${playMode === 'twoHanded' ? 'active' : ''}`}
              >
                <div style={{ fontWeight: 800, fontSize: '14px', color: '#7dd3fc' }}>
                  🤝 2정령 투핸드 (정령 2개 동시 조종)
                </div>
                <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '3px' }}>
                  보드 2개가 맞물린 16구역 섬에서 정령 2명의 시너지와 협동 능력을 체험합니다.
                </div>
              </button>
            </div>

            {/* 2. 정령 선택 */}
            {playMode === 'solo' ? (
              <>
                <h2 style={{ fontSize: '14.5px', color: '#7dd3fc', marginTop: '16px', marginBottom: '8px' }}>
                  2. 정령 선택 (총 10종: 기본판 8 + 가지와 발톱 2)
                </h2>
                <div className="spirits-setup-grid">
                  {(Object.keys(SPIRITS) as SpiritId[]).map((sid) => {
                    const sp = SPIRITS[sid];
                    const active = setupSpirit1 === sid;
                    return (
                      <button
                        key={sid}
                        onClick={() => setSetupSpirit1(sid)}
                        className={`mode-btn ${active ? 'active' : ''}`}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                            <img
                              src={sp.portraitImage}
                              alt={sp.name}
                              style={{ width: '28px', height: '28px', borderRadius: '6px', objectFit: 'cover', flexShrink: 0 }}
                            />
                            <strong style={{ fontSize: '13px', color: '#fde047', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {sp.name}
                            </strong>
                          </div>
                          <span
                            style={{
                              fontSize: '10px',
                              padding: '2px 6px',
                              borderRadius: '999px',
                              background: sp.source === '가지와 발톱' ? '#c2410c' : '#334155',
                              whiteSpace: 'nowrap',
                              flexShrink: 0,
                            }}
                          >
                            {sp.source}
                          </span>
                        </div>
                        <img
                          src={sp.panelImage}
                          alt={`${sp.name} 보드`}
                          className="setup-spirit-thumb"
                        />
                        <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>
                          난이도: {sp.complexity} {sid === 'earth' && '· 입문 추천'}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#e2e8f0', marginTop: '4px' }}>
                          {sp.summary}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginTop: '16px', marginBottom: '8px' }}>
                  <h2 style={{ fontSize: '14.5px', color: '#7dd3fc', margin: 0 }}>
                    2. 정령 2명 선택 (서로 다른 정령)
                  </h2>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <button
                      onClick={() => {
                        setSetupSpirit1('earth');
                        setSetupSpirit2('lightning');
                      }}
                      className="mini-action-btn"
                    >
                      ✨ 입문 정석 (바위 + 번개)
                    </button>
                    <button
                      onClick={() => {
                        setSetupSpirit1('river');
                        setSetupSpirit2('ocean');
                      }}
                      className="mini-action-btn"
                    >
                      🌊 해안 수장 (강물 + 바다)
                    </button>
                    <button
                      onClick={() => {
                        setSetupSpirit1('thunderspeaker');
                        setSetupSpirit2('bringer');
                      }}
                      className="mini-action-btn"
                    >
                      🦅 다한·공포 (천둥 + 악몽)
                    </button>
                    <button
                      onClick={() => {
                        setSetupSpirit1('fangs');
                        setSetupSpirit2('keeper');
                      }}
                      className="mini-action-btn"
                    >
                      🌿 야생 확장 (송곳니 + 수호자)
                    </button>
                  </div>
                </div>

                <div className="mode-switch-grid">
                  <div className="panel-box">
                    <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#fde047', marginBottom: '6px' }}>
                      정령 1 (보드 {setupBoard} 시작)
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: '5px' }}>
                      {(Object.keys(SPIRITS) as SpiritId[]).map((sid) => {
                        const sp = SPIRITS[sid];
                        return (
                          <button
                            key={sid}
                            disabled={setupSpirit2 === sid}
                            onClick={() => setSetupSpirit1(sid)}
                            className={`choice-btn ${setupSpirit1 === sid ? 'active' : ''}`}
                            style={{ textAlign: 'left', display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 8px' }}
                          >
                            <img
                              src={sp.portraitImage}
                              alt={sp.name}
                              style={{ width: '22px', height: '22px', borderRadius: '5px', objectFit: 'cover', flexShrink: 0 }}
                            />
                            <span style={{ fontSize: '11.5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {sp.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="panel-box">
                    <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#7dd3fc', marginBottom: '6px' }}>
                      정령 2 (보드 {setupBoard2} 시작)
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: '5px' }}>
                      {(Object.keys(SPIRITS) as SpiritId[]).map((sid) => {
                        const sp = SPIRITS[sid];
                        return (
                          <button
                            key={sid}
                            disabled={setupSpirit1 === sid}
                            onClick={() => setSetupSpirit2(sid)}
                            className={`choice-btn ${setupSpirit2 === sid ? 'active' : ''}`}
                            style={{ textAlign: 'left', display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 8px' }}
                          >
                            <img
                              src={sp.portraitImage}
                              alt={sp.name}
                              style={{ width: '22px', height: '22px', borderRadius: '5px', objectFit: 'cover', flexShrink: 0 }}
                            />
                            <span style={{ fontSize: '11.5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {sp.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* 3. 보드 & 확장 설정 */}
            <div className="mode-switch-grid" style={{ marginTop: '14px' }}>
              <div>
                <h2 style={{ fontSize: '14.5px', color: '#7dd3fc', margin: '0 0 6px' }}>3. 섬 보드 (A · B · C · D)</h2>
                {playMode === 'solo' ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '7px' }}>
                    {(['A', 'B', 'C', 'D'] as BoardId[]).map((bid) => (
                      <button
                        key={bid}
                        onClick={() => setSetupBoard(bid)}
                        className={`mode-btn ${setupBoard === bid ? 'active' : ''}`}
                        style={{ padding: '8px 10px' }}
                      >
                        <div style={{ fontWeight: 700, fontSize: '13px' }}>{BOARDS[bid].name}</div>
                        <div style={{ fontSize: '11px', color: '#cbd5e1', marginTop: '2px' }}>
                          {BOARDS[bid].description}
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="panel-box" style={{ fontSize: '12px', color: '#cbd5e1' }}>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '6px' }}>
                      <span>정령 1 보드:</span>
                      {(['A', 'B', 'C', 'D'] as BoardId[]).map((bid) => (
                        <button
                          key={`b1_${bid}`}
                          disabled={setupBoard2 === bid}
                          onClick={() => setSetupBoard(bid)}
                          className={`mini-action-btn ${setupBoard === bid ? 'btn-purple-solid' : ''}`}
                        >
                          {bid}
                        </button>
                      ))}
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                      <span>정령 2 보드:</span>
                      {(['A', 'B', 'C', 'D'] as BoardId[]).map((bid) => (
                        <button
                          key={`b2_${bid}`}
                          disabled={setupBoard === bid}
                          onClick={() => setSetupBoard2(bid)}
                          className={`mini-action-btn ${setupBoard2 === bid ? 'btn-purple-solid' : ''}`}
                        >
                          {bid}
                        </button>
                      ))}
                    </div>
                    <div style={{ marginTop: '6px', color: '#86efac' }}>
                      선택된 2보드: <strong>보드 {setupBoard} + 보드 {setupBoard2}</strong> (공포 풀 8, 황폐 풀 5)
                    </div>
                  </div>
                )}
              </div>

              <div>
                <h2 style={{ fontSize: '14.5px', color: '#7dd3fc', margin: '0 0 6px' }}>
                  4. [가지와 발톱] 확장
                </h2>
                <button
                  onClick={() => setSetupBranchClaw((v) => !v)}
                  className={`mode-btn ${setupBranchClaw ? 'active' : ''}`}
                  style={{ width: '100%' }}
                >
                  <div style={{ fontWeight: 700, fontSize: '13px' }}>
                    {setupBranchClaw ? '✅ 가지와 발톱 확장 포함 (권장)' : '⬜ 기본판 규칙만 사용'}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#cbd5e1', marginTop: '3px' }}>
                    {setupBranchClaw
                      ? '사건 덱 + 4대 토큰(🐾야수 · 🌿덤불 · 🦠질병 · ⚔️투쟁) 활성화'
                      : '기본판의 침략자·공포·역병 규칙만 먼저 연습합니다.'}
                  </div>
                </button>
              </div>
            </div>

            <div style={{ marginTop: '18px', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                disabled={!canStartTwoHanded}
                onClick={startNewGame}
                className="action-primary-btn btn-sky"
                style={{ padding: '12px 24px', fontSize: '15px' }}
              >
                게임 시작하기 →
              </button>
            </div>
          </div>
          {showRulebook && <RulebookModal onClose={() => setShowRulebook(false)} />}
        </div>
      </LocalizationProvider>
    );
  }

  // ================= 메인 게임 화면 =================
  let validLandIds: number[] = [];
  if (state.pendingInteraction?.type === 'select_power_target') {
    validLandIds = state.pendingInteraction.validLandIds;
  } else if (state.pendingInteraction?.type === 'select_presence_land') {
    validLandIds = getValidPresencePlacementLands(
      state,
      state.pendingInteraction.range,
      state.pendingInteraction.requiredTerrain,
      state.pendingInteraction.requiresBeastOrTerrain,
      state.pendingInteraction.requiredTerrains,
      state.pendingInteraction.requiresNoBlight,
      state.pendingInteraction.requiresDahan,
      state.pendingInteraction.requiresDahanOrInvader,
      state.pendingInteraction.requiresCoastal
    );
  }

  const handleLandClick = (landId: number) => {
    if (state.pendingInteraction?.type === 'select_power_target') {
      commitState((s) => selectPowerTargetLand(s, landId), {
        type: 'power_target',
        landId,
      });
      return;
    }
    if (state.pendingInteraction?.type === 'select_presence_land') {
      commitState((s) => placePresence(s, landId, presenceTrackChoice));
      return;
    }
    setSelectedLandId(landId);
  };

  // 모바일 하단 탭 배지용: 현재 단계 대기 중인 총 능력 개수
  const totalPendingPowers = state.spirits.reduce((sum, sp) => {
    if (state.phase === 'fast_powers') return sum + sp.pendingFastCardIds.length;
    if (state.phase === 'slow_powers') return sum + sp.pendingSlowCardIds.length;
    return sum;
  }, 0);

  // 데스크톱 + 3D 디오라마 모드일 때 풀스크린 3D 스테이지 렌더링
  if (!isMobileViewport && viewLayout === 'stage3d') {
    return (
      <LocalizationProvider
        koreanOverlay={koreanOverlay}
        onToggle={() => setKoreanOverlay((v) => !v)}
      >
        <GameStage3D
          state={state}
          validLandIds={validLandIds}
          selectedLandId={selectedLandId}
          vfxBurst={vfxBurst}
          canUndo={history.length > 0}
          selectedTrack={presenceTrackChoice}
          onLandClick={handleLandClick}
          onUndo={handleUndo}
          onOpenRulebook={() => setShowRulebook(true)}
          onOpenSetup={() => setInSetupScreen(true)}
          onSwitchToClassic2D={() => setViewLayout('classic2d')}
          onSwitchSpirit={(idx) => commitState((s) => setActiveSpirit(s, idx))}
          onSelectGrowth={(gid) => commitState((s) => selectGrowthOption(s, gid))}
          onGainEnergy={() => commitState(gainTurnEnergyAndProceed)}
          onConfirmCards={() => commitState(confirmPlayedCards)}
          onFinishFast={() => commitState(finishFastPowers)}
          onResolveBlighted={() => commitState(resolveBlightedIslandStep)}
          onResolveFear={() => commitState(resolveNextFearCard)}
          onResolveRavage={() => commitState(resolveRavagePhase)}
          onResolveBuild={() => commitState(resolveBuildPhase)}
          onResolveExplore={() => commitState(resolveExplorePhase)}
          onResolveAdvance={() => commitState(resolveInvaderAdvance)}
          onFinishSlow={() => commitState(finishSlowPowers)}
          onResolveTimePasses={() => commitState(resolveTimePasses)}
          onChangeTrack={setPresenceTrackChoice}
          onPlacePresence={(landId, track) =>
            commitState((s) => placePresence(s, landId, track))
          }
          onDrawDeckChoice={(deckType) =>
            commitState((s) => drawPowerCardChoices(s, deckType))
          }
          onPickDraftCard={(cardId) =>
            commitState((s) => pickDraftedPowerCard(s, cardId))
          }
          onForgetCard={(cardId) =>
            commitState((s) => forgetCardForMajor(s, cardId))
          }
          onSelectTargetSpirit={(idx) =>
            commitState((s) => selectTargetSpiritForPower(s, idx), {
              type: 'spirit_target',
              spiritIndex: idx,
            })
          }
          onCancelPowerTarget={() => commitState(cancelPendingPowerTarget)}
          onApplyDamage={(t) => commitState((s) => applyDamageAllocation(s, t))}
          onFinishDamage={() => commitState(finishDamageAllocation)}
          onApplyDestroy={(t) => commitState((s) => applyDestroyChoice(s, t))}
          onMovePushGather={(pt, adj) =>
            commitState((s) => movePiecePushGather(s, pt, adj))
          }
          onFinishPushGather={() => commitState(finishPushGather)}
          onResolveEventChoice={(cid) =>
            commitState((s) => resolveEventChoice(s, cid))
          }
          onAdvanceEventStep={() => commitState(advanceEventCardStep)}
          onTogglePlayCard={(cid) => commitState((s) => togglePlayCard(s, cid))}
          onToggleMakeFast={(cid) => commitState((s) => toggleMakeCardFast(s, cid))}
          onActivatePower={(st, sid, sIdx) =>
            commitState((s) => startPowerActivation(s, st, sid, sIdx))
          }
          onSkipCard={(cid, sIdx) =>
            commitState((s) => skipRemainingPowerCard(s, cid, sIdx))
          }
          onConvertPresenceToBeast={(lid, sIdx) =>
            commitState((s) => convertPresenceToBeast(s, lid, sIdx), {
              type: 'convert_beast',
              landId: lid,
            })
          }
          onToggleGreenSacrifice={(sIdx) =>
            commitState((s) => toggleGreenSacrifice(s, sIdx))
          }
        />
        {showRulebook && <RulebookModal onClose={() => setShowRulebook(false)} />}
      </LocalizationProvider>
    );
  }

  return (
    <LocalizationProvider
      koreanOverlay={koreanOverlay}
      onToggle={() => setKoreanOverlay((v) => !v)}
    >
      <div className="app-shell">
        <TopHudBar
          state={state}
          canUndo={history.length > 0}
          onUndo={handleUndo}
          onOpenRulebook={() => setShowRulebook(true)}
          onOpenSetup={() => setInSetupScreen(true)}
          onSwitchSpirit={(idx) => commitState((s) => setActiveSpirit(s, idx))}
          onSwitchTo3D={
            !isMobileViewport ? () => setViewLayout('stage3d') : undefined
          }
        />

        {state.phase === 'game_over' && (
          <div
            className={`game-over-banner ${
              state.gameResult.status === 'victory' ? 'victory' : 'defeat'
            }`}
          >
            <div>
              <div style={{ fontSize: '18px', fontWeight: 800 }}>
                {state.gameResult.status === 'victory'
                  ? '🏆 정령의 승리!'
                  : '💀 섬이 정복당했습니다 (패배)'}
              </div>
              <div style={{ fontSize: '13.5px', color: '#f1f5f9', marginTop: '3px' }}>
                {state.gameResult.reason}
              </div>
            </div>
            <button onClick={() => setInSetupScreen(true)} className="action-primary-btn btn-sky">
              다시 도전하기
            </button>
          </div>
        )}

        <ActionBanner
          state={state}
          onSelectGrowth={(gid) => commitState((s) => selectGrowthOption(s, gid))}
          onGainEnergy={() => commitState(gainTurnEnergyAndProceed)}
          onConfirmCards={() => commitState(confirmPlayedCards)}
          onFinishFast={() => commitState(finishFastPowers)}
          onResolveBlighted={() => commitState(resolveBlightedIslandStep)}
          onResolveFear={() => commitState(resolveNextFearCard)}
          onResolveRavage={() => commitState(resolveRavagePhase)}
          onResolveBuild={() => commitState(resolveBuildPhase)}
          onResolveExplore={() => commitState(resolveExplorePhase)}
          onResolveAdvance={() => commitState(resolveInvaderAdvance)}
          onFinishSlow={() => commitState(finishSlowPowers)}
          onResolveTimePasses={() => commitState(resolveTimePasses)}
          onOpenCardsTabOnMobile={() => setMobileTab('cards')}
        />

        <InteractionPanel
          state={state}
          validLandIds={validLandIds}
          selectedTrack={presenceTrackChoice}
          onChangeTrack={setPresenceTrackChoice}
          onPlacePresence={(landId, track) => commitState((s) => placePresence(s, landId, track))}
          onDrawDeckChoice={(deckType) => commitState((s) => drawPowerCardChoices(s, deckType))}
          onPickDraftCard={(cardId) => commitState((s) => pickDraftedPowerCard(s, cardId))}
          onForgetCard={(cardId) => commitState((s) => forgetCardForMajor(s, cardId))}
          onSelectTargetSpirit={(idx) =>
            commitState((s) => selectTargetSpiritForPower(s, idx), {
              type: 'spirit_target',
              spiritIndex: idx,
            })
          }
          onCancelPowerTarget={() => commitState(cancelPendingPowerTarget)}
          onApplyDamage={(t) => commitState((s) => applyDamageAllocation(s, t))}
          onFinishDamage={() => commitState(finishDamageAllocation)}
          onApplyDestroy={(t) => commitState((s) => applyDestroyChoice(s, t))}
          onMovePushGather={(pt, adj) => commitState((s) => movePiecePushGather(s, pt, adj))}
          onFinishPushGather={() => commitState(finishPushGather)}
          onResolveEventChoice={(cid) => commitState((s) => resolveEventChoice(s, cid))}
          onAdvanceEventStep={() => commitState(advanceEventCardStep)}
        />

        {/* 메인 2열 보드 그리드 (모바일에서는 선택된 탭만 표시) */}
        <div className="main-board-grid">
          <div className={mobileTab !== 'map' ? 'hide-on-mobile-pane' : ''}>
            <IslandBoardSvg
              state={state}
              validLandIds={validLandIds}
              selectedLandId={selectedLandId}
              vfxBurst={vfxBurst}
              onSelectLand={handleLandClick}
            />
          </div>

          <div className={mobileTab === 'map' ? 'hide-on-mobile-pane' : ''}>
            <SpiritBoardPanel
              state={state}
              mobilePane={
                isMobileViewport && mobileTab !== 'map' ? mobileTab : undefined
              }
              onTogglePlayCard={(cid) => commitState((s) => togglePlayCard(s, cid))}
              onToggleMakeFast={(cid) => commitState((s) => toggleMakeCardFast(s, cid))}
              onActivatePower={(st, sid, sIdx) =>
                commitState((s) => startPowerActivation(s, st, sid, sIdx))
              }
              onSkipCard={(cid, sIdx) => commitState((s) => skipRemainingPowerCard(s, cid, sIdx))}
              onConvertPresenceToBeast={(lid, sIdx) =>
                commitState((s) => convertPresenceToBeast(s, lid, sIdx), {
                  type: 'convert_beast',
                  landId: lid,
                })
              }
              onToggleGreenSacrifice={(sIdx) =>
                commitState((s) => toggleGreenSacrifice(s, sIdx))
              }
            />
          </div>
        </div>

        {/* 모바일 하단 고정 3탭 네비게이션 */}
        <nav className="mobile-bottom-nav">
          <button
            onClick={() => setMobileTab('map')}
            className={`mobile-nav-btn ${mobileTab === 'map' ? 'active' : ''}`}
          >
            🗺️ 섬 보드
          </button>
          <button
            onClick={() => setMobileTab('spirit')}
            className={`mobile-nav-btn ${mobileTab === 'spirit' ? 'active' : ''}`}
          >
            🖼️ 정령 보드
          </button>
          <button
            onClick={() => setMobileTab('cards')}
            className={`mobile-nav-btn ${mobileTab === 'cards' ? 'active' : ''}`}
          >
            🃏 카드·기록
            {totalPendingPowers > 0 && (
              <span className="badge-mini badge-info">{totalPendingPowers}</span>
            )}
          </button>
        </nav>

        {showRulebook && <RulebookModal onClose={() => setShowRulebook(false)} />}
      </div>
    </LocalizationProvider>
  );
}

export default App;
