import { useCallback, useEffect, useRef, useState } from 'react';
import { ADVERSARIES, getAdversaryDifficulty } from './data/adversaries';
import { BOARDS } from './data/boards';
import { POWER_CARDS } from './data/cards';
import { SPIRITS } from './data/spirits';
import { BottomHandDock } from './components/BottomHandDock';
import {
  BottomSheet,
  type ActiveSheet,
} from './components/BottomSheet';
import {
  CardRevealOverlay,
  type RevealPayload,
} from './components/CardRevealOverlay';
import { GameStage3D } from './components/GameStage3D';
import { IslandBoardSvg } from './components/IslandBoardSvg';
import { LocalizationProvider } from './components/LocalizationContext';
import { RulebookModal } from './components/RulebookModal';
import {
  formatLandRef,
  getCurrentCardPlaysLimit,
  isMapTargetingInteraction,
} from './engine/helpers';
import {
  advanceEventCardStep,
  applyAddStrifeChoice,
  applyDahanCounterDamage,
  applyDamageAllocation,
  applyDestroyChoice,
  autoResolveDahanCounterDamage,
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
  getPhaseGuide,
  getValidPresencePlacementLands,
  movePiecePushGather,
  pickDraftedPowerCard,
  placePresence,
  resolveBlightEffectChoice,
  resolveBlightedIslandStep,
  resolveBuildPhase,
  resolveEventChoice,
  resolveExplorePhase,
  resolveGreenSacrificeChoice,
  resolveInvaderAdvance,
  resolveNextFearCard,
  resolveRavagePhase,
  resolveTimePasses,
  selectBlightCascadeLand,
  selectEventTarget,
  selectFearTargetLand,
  selectGrowthOption,
  selectKeeperPushLand,
  selectNightmarePushLand,
  selectOceanTideMove,
  selectPowerBranchChoice,
  selectPowerTargetLand,
  selectPresenceDestroyLand,
  selectReclaimOneCard,
  selectTargetSpiritForPower,
  setActiveSpirit,
  skipRemainingPowerCard,
  startPowerActivation,
  toggleGreenSacrifice,
  toggleMakeCardFast,
  togglePlayCard,
} from './engine/gameEngine';
import type { AdversaryId, BoardId, GameState, SpiritId } from './types/game';
import {
  extractBoardVfxBurst,
  type BoardVfxBurst,
  type VfxActionHint,
} from './utils/boardEffects';
import {
  flyCardGhost,
  isFxEnabled,
  setFxEnabled,
  spawnLandImpactFx,
  spawnSpiritCastWave,
} from './utils/cardFx';
import {
  clearSavedGame,
  loadGameRecords,
  loadSavedGame,
  recordGameResult,
  saveGameState,
  type GameRecordsSummary,
  type SavedGameSummary,
} from './utils/storage';

const AUTO_REVEAL_KEY = 'si-auto-reveal';

export function App() {
  // 시작 설정 상태
  const [playMode, setPlayMode] = useState<'solo' | 'twoHanded'>('solo');
  const [setupSpirit1, setSetupSpirit1] = useState<SpiritId>('earth');
  const [setupSpirit2, setSetupSpirit2] = useState<SpiritId>('lightning');
  const [setupBoard, setSetupBoard] = useState<BoardId>('A');
  const [setupBoard2, setSetupBoard2] = useState<BoardId>('B');
  const [setupBranchClaw, setSetupBranchClaw] = useState<boolean>(true);
  const [setupAdversary, setSetupAdversary] = useState<AdversaryId>('none');
  const [setupAdvLevel, setSetupAdvLevel] = useState<number>(0);

  const [koreanOverlay, setKoreanOverlay] = useState<boolean>(true);
  const [viewLayout, setViewLayout] = useState<'stage3d' | 'classic2d'>('classic2d');
  const [inSetupScreen, setInSetupScreen] = useState<boolean>(true);

  const [state, setState] = useState<GameState>(() =>
    createInitialGameState('earth', 'A', true)
  );
  const stateRef = useRef<GameState>(state);
  const vfxCounterRef = useRef<number>(0);
  const revealCounterRef = useRef<number>(0);
  const [vfxBurst, setVfxBurst] = useState<BoardVfxBurst | null>(null);
  const [history, setHistory] = useState<GameState[]>([]);
  const [selectedLandId, setSelectedLandId] = useState<number | null>(null);
  const [showRulebook, setShowRulebook] = useState<boolean>(false);
  const [presenceTrackChoice, setPresenceTrackChoice] = useState<'energy' | 'plays'>('energy');
  const [oceanTideChoice, setOceanTideChoice] = useState<'to_coast' | 'to_ocean'>('to_coast');

  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);
  const [reveal, setReveal] = useState<RevealPayload | null>(null);
  const [fxOn, setFxOn] = useState<boolean>(() => isFxEnabled());
  const [autoReveal, setAutoReveal] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AUTO_REVEAL_KEY) !== '0';
    } catch {
      return true;
    }
  });
  const [records, setRecords] = useState<GameRecordsSummary>(() => loadGameRecords());
  const [savedSummary, setSavedSummary] = useState<SavedGameSummary | null>(() => {
    return loadSavedGame()?.summary ?? null;
  });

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

  const triggerDomFxFromBurst = useCallback((burst: BoardVfxBurst) => {
    if (typeof document === 'undefined') return;
    requestAnimationFrame(() => {
      if (burst.spiritCast) {
        for (const tid of burst.spiritCast.targetLandIds) {
          const el = document.querySelector<HTMLElement>(`[data-land-id="${tid}"]`);
          spawnSpiritCastWave(el, burst.spiritCast.spiritId, burst.spiritCast.speed);
        }
      }
      for (const p of burst.pulses.slice(0, 6)) {
        const el = document.querySelector<HTMLElement>(`[data-land-id="${p.landId}"]`);
        spawnLandImpactFx(el, p.label, p.color, Boolean(p.isMajor));
      }
    });
  }, []);

  // 상태 전이 실행, 자동 저장, 보드 FX, 대형 카드 리빌 트리거
  const commitState = useCallback((
    updater: (prev: GameState) => GameState,
    actionHint?: VfxActionHint
  ) => {
    const prev = stateRef.current;
    const next = updater(prev);
    if (next === prev) return;
    stateRef.current = next;
    setState(next);
    setHistory((h) => [...h.slice(-39), prev]);

    saveGameState(next);
    if (next.phase === 'game_over' && prev.phase !== 'game_over') {
      setRecords(recordGameResult(next));
      setSavedSummary(null);
    }

    // 1. 대형 카드 리빌 트리거 (역병 뒤집힘, 사건 카드 공개, 공포 카드 공개, 탐험 카드 공개)
    if (!prev.isBlightedIsland && next.isBlightedIsland) {
      revealCounterRef.current += 1;
      setReveal({
        id: revealCounterRef.current,
        kind: 'blight_flip',
        blightCard: next.blightCard,
        title: '☢️ 건강한 섬이 무너졌습니다! 역병 카드 공개',
        subtitle: `${next.blightCard.name} — ${next.blightCard.blightedEffectDescription}`,
      });
    } else if (
      next.phase === 'invader_event' &&
      prev.phase !== 'invader_event' &&
      next.pendingInteraction?.type === 'resolve_event_card'
    ) {
      revealCounterRef.current += 1;
      setReveal({
        id: revealCounterRef.current,
        kind: 'event',
        eventCard: next.pendingInteraction.eventCard,
        title: `🌿 사건 카드 공개 · ${next.pendingInteraction.eventCard.name}`,
        subtitle: next.pendingInteraction.eventCard.topDescription,
      });
    } else if (next.phase === 'invader_fear' && prev.phase !== 'invader_fear' && next.earnedFearCards[0]) {
      revealCounterRef.current += 1;
      const fc = next.earnedFearCards[0];
      const lvText =
        next.terrorLevel === 1 ? fc.level1 : next.terrorLevel === 2 ? fc.level2 : fc.level3;
      setReveal({
        id: revealCounterRef.current,
        kind: 'fear',
        fearCard: fc,
        terrorLevel: next.terrorLevel,
        title: `😱 공포 카드 공개 (공포 레벨 ${next.terrorLevel})`,
        subtitle: `${fc.name}: ${lvText}`,
      });
    } else if (next.exploreSlot && next.exploreSlot !== prev.exploreSlot) {
      revealCounterRef.current += 1;
      setReveal({
        id: revealCounterRef.current,
        kind: 'explore',
        invaderCard: next.exploreSlot,
        title: `🧭 침략자 탐험 카드 공개`,
        subtitle: `${next.exploreSlot.label}${next.exploreSlot.stage === 2 && next.adversaryId !== 'none' ? ` · ${ADVERSARIES[next.adversaryId].escalationTitle} 발동!` : ''}`,
      });
    }

    // 2. 보드 FX 추출 + DOM 충격파
    const burst = extractBoardVfxBurst(
      prev,
      next,
      vfxCounterRef.current + 1,
      actionHint
    );
    if (burst) {
      vfxCounterRef.current += 1;
      setVfxBurst(burst);
      triggerDomFxFromBurst(burst);
    }
  }, [triggerDomFxFromBurst]);

  const handleTogglePlayCardWithFx = (cardId: string) => {
    const card = POWER_CARDS[cardId];
    if (card && typeof document !== 'undefined') {
      const cardEl = document.querySelector<HTMLElement>(`[data-hand-card-id="${cardId}"]`);
      const boardEl = document.querySelector<HTMLElement>('.island-board-stage');
      if (cardEl && boardEl && !stateRef.current.spirit.playedCardIds.includes(cardId)) {
        flyCardGhost(cardEl, boardEl.getBoundingClientRect(), card.image);
      }
    }
    commitState((s) => togglePlayCard(s, cardId));
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    stateRef.current = prev;
    setState(prev);
    saveGameState(prev);
    setVfxBurst(null);
    setReveal(null);
  };

  const handleToggleFx = () => {
    const nextVal = !fxOn;
    setFxEnabled(nextVal);
    setFxOn(nextVal);
  };

  const handleToggleAutoReveal = () => {
    const nextVal = !autoReveal;
    setAutoReveal(nextVal);
    try {
      localStorage.setItem(AUTO_REVEAL_KEY, nextVal ? '1' : '0');
    } catch {
      /* 무시 */
    }
  };

  const resumeSavedGame = () => {
    const loaded = loadSavedGame();
    if (!loaded) {
      setSavedSummary(null);
      return;
    }
    stateRef.current = loaded.state;
    setState(loaded.state);
    setHistory([]);
    setVfxBurst(null);
    setSelectedLandId(null);
    setActiveSheet(null);
    setReveal(null);
    setInSetupScreen(false);
  };

  const startNewGame = () => {
    clearSavedGame();
    setSavedSummary(null);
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
      secondBoard,
      setupAdversary,
      setupAdvLevel
    );
    stateRef.current = initial;
    setState(initial);
    saveGameState(initial);
    setVfxBurst(null);
    setHistory([]);
    setSelectedLandId(null);
    setActiveSheet(null);
    setReveal(null);
    setInSetupScreen(false);
  };

  // ================= 초기 셋업 화면 =================
  if (inSetupScreen) {
    const canStartTwoHanded =
      playMode === 'solo' ||
      (setupSpirit1 !== setupSpirit2 && setupBoard !== setupBoard2);
    const advDef = ADVERSARIES[setupAdversary];

    return (
      <LocalizationProvider
        koreanOverlay={koreanOverlay}
        onToggle={() => setKoreanOverlay((v) => !v)}
      >
        <div className="setup-container">
          <div className="setup-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h1 style={{ margin: 0, fontSize: '21px', color: '#fde047' }}>
                  🏝️ 정령섬 + 가지와 발톱 (공식 룰 · 마딱 에디션)
                </h1>
                <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#cbd5e1' }}>
                  정령 10종, 실물 보드 A~D, 적대국(프로이센·스웨덴), 원작 공식 인터랙션 100% 완비
                </p>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {!isMobileViewport && (
                  <button
                    onClick={() =>
                      setViewLayout((v) => (v === 'stage3d' ? 'classic2d' : 'stage3d'))
                    }
                    className="hud-icon-btn"
                  >
                    {viewLayout === 'stage3d' ? '🎲 3D 디오라마' : '📋 2D 보드 뷰'}
                  </button>
                )}
                <button
                  onClick={() => setKoreanOverlay((v) => !v)}
                  className="hud-icon-btn"
                >
                  {koreanOverlay ? '🇰🇷 카드 한글판' : '🇺🇸 영문 원문'}
                </button>
                <button onClick={() => setShowRulebook(true)} className="hud-icon-btn">
                  📖 규칙 1분 요약
                </button>
              </div>
            </div>

            {savedSummary && (
              <div className="resume-banner">
                <div>
                  <strong style={{ color: '#fde047' }}>
                    ▶ 진행 중인 게임 이어하기 ({savedSummary.turn}턴)
                  </strong>
                  <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '2px' }}>
                    {savedSummary.spiritIds.map((id) => SPIRITS[id].name).join(' + ')} · 보드{' '}
                    {savedSummary.boardIds.join('+')}
                    {savedSummary.adversaryId !== 'none'
                      ? ` · ${ADVERSARIES[savedSummary.adversaryId].name} Lv.${savedSummary.adversaryLevel}`
                      : ''}
                  </div>
                </div>
                <button onClick={resumeSavedGame} className="action-primary-btn btn-sky">
                  이어하기 →
                </button>
              </div>
            )}

            {/* 1. 플레이 방식 선택 */}
            <h2 style={{ fontSize: '14px', color: '#7dd3fc', marginTop: '14px', marginBottom: '6px' }}>
              1. 플레이 방식
            </h2>
            <div className="mode-switch-grid">
              <button
                onClick={() => setPlayMode('solo')}
                className={`mode-btn ${playMode === 'solo' ? 'active' : ''}`}
              >
                <div style={{ fontWeight: 800, fontSize: '14px', color: '#fde047' }}>
                  🧘 1정령 솔로
                </div>
                <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '3px' }}>
                  보드 1개(A~D 중 선택)로 정령 1명을 조종합니다.
                </div>
              </button>
              <button
                onClick={() => setPlayMode('twoHanded')}
                className={`mode-btn ${playMode === 'twoHanded' ? 'active' : ''}`}
              >
                <div style={{ fontWeight: 800, fontSize: '14px', color: '#7dd3fc' }}>
                  🤝 2정령 투핸드
                </div>
                <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '3px' }}>
                  2보드 맞물림 16구역 섬에서 정령 2명의 협동 시너지를 구사합니다.
                </div>
              </button>
            </div>

            {/* 2. 정령 선택 */}
            {playMode === 'solo' ? (
              <>
                <h2 style={{ fontSize: '14px', color: '#7dd3fc', marginTop: '14px', marginBottom: '8px' }}>
                  2. 정령 선택 (총 10종)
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
                              style={{ width: '26px', height: '26px', borderRadius: '6px', objectFit: 'cover', flexShrink: 0 }}
                            />
                            <strong style={{ fontSize: '12.5px', color: '#fde047', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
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
                        <img src={sp.panelImage} alt={`${sp.name} 보드`} className="setup-spirit-thumb" />
                        <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>
                          난이도: {sp.complexity} {sid === 'earth' && '· 입문 추천'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginTop: '14px', marginBottom: '8px' }}>
                  <h2 style={{ fontSize: '14px', color: '#7dd3fc', margin: 0 }}>
                    2. 정령 2명 선택
                  </h2>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <button onClick={() => { setSetupSpirit1('earth'); setSetupSpirit2('lightning'); }} className="mini-action-btn">
                      ✨ 바위 + 번개
                    </button>
                    <button onClick={() => { setSetupSpirit1('river'); setSetupSpirit2('ocean'); }} className="mini-action-btn">
                      🌊 강물 + 바다
                    </button>
                    <button onClick={() => { setSetupSpirit1('thunderspeaker'); setSetupSpirit2('bringer'); }} className="mini-action-btn">
                      🦅 천둥 + 악몽
                    </button>
                    <button onClick={() => { setSetupSpirit1('fangs'); setSetupSpirit2('keeper'); }} className="mini-action-btn">
                      🌿 송곳니 + 수호자
                    </button>
                  </div>
                </div>
                <div className="mode-switch-grid">
                  {[0, 1].map((slot) => {
                    const selected = slot === 0 ? setupSpirit1 : setupSpirit2;
                    const other = slot === 0 ? setupSpirit2 : setupSpirit1;
                    const setter = slot === 0 ? setSetupSpirit1 : setSetupSpirit2;
                    return (
                      <div key={slot} className="panel-box">
                        <div style={{ fontSize: '12.5px', fontWeight: 700, color: slot === 0 ? '#fde047' : '#7dd3fc', marginBottom: '6px' }}>
                          정령 {slot + 1} (보드 {slot === 0 ? setupBoard : setupBoard2})
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '5px' }}>
                          {(Object.keys(SPIRITS) as SpiritId[]).map((sid) => {
                            const sp = SPIRITS[sid];
                            return (
                              <button
                                key={sid}
                                disabled={other === sid}
                                onClick={() => setter(sid)}
                                className={`choice-btn ${selected === sid ? 'active' : ''}`}
                                style={{ textAlign: 'left', display: 'flex', alignItems: 'center', gap: '6px', padding: '5px 8px' }}
                              >
                                <img src={sp.portraitImage} alt="" style={{ width: '20px', height: '20px', borderRadius: '4px', objectFit: 'cover' }} />
                                <span style={{ fontSize: '11.5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {sp.name}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* 3. 보드 · 확장 · 적대국 설정 */}
            <div className="mode-switch-grid" style={{ marginTop: '14px' }}>
              <div>
                <h2 style={{ fontSize: '14px', color: '#7dd3fc', margin: '0 0 6px' }}>3. 섬 보드 (A · B · C · D)</h2>
                {playMode === 'solo' ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '6px' }}>
                    {(['A', 'B', 'C', 'D'] as BoardId[]).map((bid) => (
                      <button
                        key={bid}
                        onClick={() => setSetupBoard(bid)}
                        className={`mode-btn ${setupBoard === bid ? 'active' : ''}`}
                        style={{ padding: '7px 9px' }}
                      >
                        <div style={{ fontWeight: 700, fontSize: '12.5px' }}>{BOARDS[bid].name}</div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="panel-box" style={{ fontSize: '12px', color: '#cbd5e1' }}>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '6px' }}>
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
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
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
                  </div>
                )}
              </div>

              <div>
                <h2 style={{ fontSize: '14px', color: '#7dd3fc', margin: '0 0 6px' }}>
                  4. 확장 & 적대국 (난이도 {getAdversaryDifficulty(setupAdversary, setupAdvLevel)})
                </h2>
                <button
                  onClick={() => setSetupBranchClaw((v) => !v)}
                  className={`mode-btn ${setupBranchClaw ? 'active' : ''}`}
                  style={{ width: '100%', padding: '8px 10px', marginBottom: '8px' }}
                >
                  <div style={{ fontWeight: 700, fontSize: '12.5px' }}>
                    {setupBranchClaw ? '✅ 가지와 발톱 확장 (사건·4대 토큰)' : '⬜ 기본판 규칙만 사용'}
                  </div>
                </button>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '6px' }}>
                  {(['none', 'prussia', 'sweden'] as AdversaryId[]).map((aid) => (
                    <button
                      key={aid}
                      onClick={() => {
                        setSetupAdversary(aid);
                        setSetupAdvLevel(0);
                      }}
                      className={`mini-action-btn ${setupAdversary === aid ? 'btn-purple-solid' : ''}`}
                    >
                      {ADVERSARIES[aid].flagLabel}
                    </button>
                  ))}
                </div>
                {setupAdversary !== 'none' && (
                  <div className="panel-box" style={{ fontSize: '11.5px', padding: '7px 9px' }}>
                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '5px' }}>
                      {advDef.levels.map((lv) => (
                        <button
                          key={lv.level}
                          onClick={() => setSetupAdvLevel(lv.level)}
                          className={`mini-action-btn ${setupAdvLevel === lv.level ? 'btn-purple-solid' : ''}`}
                        >
                          Lv.{lv.level}
                        </button>
                      ))}
                    </div>
                    <div style={{ color: '#e2e8f0' }}>
                      {advDef.levels.find((l) => l.level === setupAdvLevel)?.description}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                통산 전적: {records.wins}승 {records.losses}패
              </span>
              <button
                disabled={!canStartTwoHanded}
                onClick={startNewGame}
                className="action-primary-btn btn-sky"
                style={{ padding: '11px 22px', fontSize: '14.5px' }}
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

  // ================= 유효 타겟 계산 =================
  let validLandIds: number[] = [];
  const p = state.pendingInteraction;
  const effectiveOceanTideChoice: 'to_ocean' | 'to_coast' =
    p?.type === 'select_ocean_tide'
      ? p.direction === 'to_ocean'
        ? 'to_ocean'
        : p.direction === 'to_coast'
          ? 'to_coast'
          : oceanTideChoice === 'to_coast' && !p.canMoveFromOcean
            ? 'to_ocean'
            : oceanTideChoice
      : oceanTideChoice;

  if (p?.type === 'select_power_target') {
    validLandIds = p.validLandIds;
  } else if (p?.type === 'select_presence_land') {
    validLandIds = getValidPresencePlacementLands(
      state,
      p.range,
      p.requiredTerrain,
      p.requiresBeastOrTerrain,
      p.requiredTerrains,
      p.requiresNoBlight,
      p.requiresDahan,
      p.requiresDahanOrInvader,
      p.requiresCoastal,
      p.oceanOnly,
      p.requiresWildsOrPresence
    );
  } else if (
    p?.type === 'select_blight_cascade' ||
    p?.type === 'select_presence_destroy' ||
    p?.type === 'select_nightmare_push' ||
    p?.type === 'select_keeper_push' ||
    p?.type === 'select_fear_land'
  ) {
    validLandIds = p.validLandIds;
  } else if (p?.type === 'select_ocean_tide') {
    validLandIds =
      effectiveOceanTideChoice === 'to_ocean'
        ? state.lands
            .filter((l) => l.isCoastal && (l.presenceBySpirit.ocean ?? 0) > 0)
            .map((l) => l.id)
        : state.lands.filter((l) => l.isCoastal).map((l) => l.id);
  } else if (p?.type === 'select_event_target' && p.mode === 'land') {
    validLandIds = p.validLandIds ?? [];
  }

  // 지도 구역 클릭 통합 디스패처
  const handleLandClick = (landId: number) => {
    const cur = stateRef.current.pendingInteraction;
    if (cur?.type === 'select_power_target') {
      commitState((s) => selectPowerTargetLand(s, landId), {
        type: 'power_target',
        landId,
      });
      return;
    }
    if (cur?.type === 'select_presence_land') {
      commitState((s) => placePresence(s, landId, presenceTrackChoice));
      return;
    }
    if (cur?.type === 'select_blight_cascade') {
      commitState((s) => selectBlightCascadeLand(s, landId));
      return;
    }
    if (cur?.type === 'select_presence_destroy') {
      commitState((s) => selectPresenceDestroyLand(s, landId));
      return;
    }
    if (cur?.type === 'select_nightmare_push') {
      commitState((s) => selectNightmarePushLand(s, landId));
      return;
    }
    if (cur?.type === 'select_keeper_push') {
      commitState((s) => selectKeeperPushLand(s, landId, true));
      return;
    }
    if (cur?.type === 'select_ocean_tide') {
      const dir =
        cur.direction === 'to_ocean'
          ? 'to_ocean'
          : cur.direction === 'to_coast'
            ? 'to_coast'
            : oceanTideChoice === 'to_coast' && !cur.canMoveFromOcean
              ? 'to_ocean'
              : oceanTideChoice;
      commitState((s) => selectOceanTideMove(s, landId, dir));
      return;
    }
    if (cur?.type === 'select_fear_land') {
      commitState((s) => selectFearTargetLand(s, landId));
      return;
    }
    if (cur?.type === 'select_event_target' && cur.mode === 'land') {
      commitState((s) => selectEventTarget(s, landId));
      return;
    }
    if (landId > 0) {
      setSelectedLandId(landId);
      setActiveSheet({ kind: 'land', landId });
    }
  };

  // 데스크톱 + 3D 디오라마 모드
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
          onTogglePlayCard={handleTogglePlayCardWithFx}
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
        <BottomSheet
          state={state}
          activeSheet={activeSheet}
          canUndo={history.length > 0}
          fxOn={fxOn}
          autoReveal={autoReveal}
          records={records}
          onClose={() => setActiveSheet(null)}
          onUndo={handleUndo}
          onToggleFx={handleToggleFx}
          onToggleAutoReveal={handleToggleAutoReveal}
          onOpenSheet={setActiveSheet}
          onOpenRulebook={() => setShowRulebook(true)}
          onOpenSetup={() => setInSetupScreen(true)}
          onSelectGrowth={(gid) => commitState((s) => selectGrowthOption(s, gid))}
          onTogglePlayCard={handleTogglePlayCardWithFx}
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
          onDrawDeckChoice={(dt) => commitState((s) => drawPowerCardChoices(s, dt))}
          onPickDraftCard={(cid) => commitState((s) => pickDraftedPowerCard(s, cid))}
          onForgetCard={(cid) => commitState((s) => forgetCardForMajor(s, cid))}
          onSelectReclaimOne={(cid) => commitState((s) => selectReclaimOneCard(s, cid))}
          onSelectTargetSpirit={(idx) =>
            commitState((s) => selectTargetSpiritForPower(s, idx), {
              type: 'spirit_target',
              spiritIndex: idx,
            })
          }
          onApplyDamage={(t) => commitState((s) => applyDamageAllocation(s, t))}
          onFinishDamage={() => commitState(finishDamageAllocation)}
          onApplyDahanCounter={(t) => commitState((s) => applyDahanCounterDamage(s, t))}
          onAutoDahanCounter={() => commitState(autoResolveDahanCounterDamage)}
          onApplyDestroy={(t) => commitState((s) => applyDestroyChoice(s, t))}
          onMovePushGather={(pt, adj, ft) =>
            commitState((s) => movePiecePushGather(s, pt, adj, ft))
          }
          onFinishPushGather={() => commitState(finishPushGather)}
          onApplyStrife={(t) => commitState((s) => applyAddStrifeChoice(s, t))}
          onSelectPowerChoice={(oid) => commitState((s) => selectPowerBranchChoice(s, oid))}
          onResolveGreenSacrifice={(sac) =>
            commitState((s) => resolveGreenSacrificeChoice(s, sac))
          }
          onResolveBlightChoice={(oid) => commitState((s) => resolveBlightEffectChoice(s, oid))}
          onResolveEventChoice={(cid) => commitState((s) => resolveEventChoice(s, cid))}
          onSelectEventDiscardCard={(cid) => commitState((s) => selectEventTarget(s, cid))}
          onAdvanceEventStep={() => commitState(advanceEventCardStep)}
        />
        <CardRevealOverlay
          reveal={reveal}
          autoAdvance={autoReveal}
          onDismiss={() => setReveal(null)}
        />
        {showRulebook && <RulebookModal onClose={() => setShowRulebook(false)} />}
      </LocalizationProvider>
    );
  }

  // ================= 마딱 APK 스타일 5단 풀하이트 2D 메인 화면 =================
  const activeDef = SPIRITS[state.spirit.id];
  const cardLimit = getCurrentCardPlaysLimit(state);
  const guide = getPhaseGuide(
    state.phase,
    state.useBranchAndClaw,
    activeDef.name,
    state.spirits.length > 1
  );

  const stageLabelShort = (() => {
    if (state.phase.startsWith('spirit_')) return '1.정령';
    if (state.phase === 'fast_powers') return '2.빠름';
    if (state.phase.startsWith('invader_')) return '3.침략';
    if (state.phase === 'slow_powers') return '4.느림';
    if (state.phase === 'time_passes') return '5.정리';
    return '종료';
  })();

  const recentLogs = state.logs.slice(0, 2);

  // 하단 프롬프트 JSX 결정 (render 중 ref 추적 방지 위해 함수 래퍼 대신 직접 변수 사용)
  const handleStageCtaClick = () => {
    const cur = stateRef.current;
    switch (cur.phase) {
      case 'spirit_growth':
        if (!cur.spirit.selectedGrowthId) setActiveSheet({ kind: 'growth' });
        break;
      case 'spirit_energy':
        commitState(gainTurnEnergyAndProceed);
        break;
      case 'spirit_cards':
        commitState(confirmPlayedCards);
        break;
      case 'fast_powers':
        commitState(finishFastPowers);
        break;
      case 'invader_blighted':
        commitState(resolveBlightedIslandStep);
        break;
      case 'invader_fear':
        commitState(resolveNextFearCard);
        break;
      case 'invader_ravage':
        commitState(resolveRavagePhase);
        break;
      case 'invader_build':
        commitState(resolveBuildPhase);
        break;
      case 'invader_explore':
        commitState(resolveExplorePhase);
        break;
      case 'invader_advance':
        commitState(resolveInvaderAdvance);
        break;
      case 'slow_powers':
        commitState(finishSlowPowers);
        break;
      case 'time_passes':
        commitState(resolveTimePasses);
        break;
    }
  };

  let promptAreaNode: React.ReactNode;
  if (state.phase === 'game_over') {
    promptAreaNode = (
      <div className="si-prompt over">
        <div className="si-prompt-msg">
          <strong>
            {state.gameResult.status === 'victory' ? '🏆 정령의 승리!' : '💀 패배'}
          </strong>{' '}
          {state.gameResult.reason}
        </div>
        <div className="si-prompt-btns">
          <button onClick={() => setActiveSheet({ kind: 'log' })} className="si-btn sm">
            기록
          </button>
          <button onClick={() => setInSetupScreen(true)} className="si-btn sm pri">
            새 게임
          </button>
        </div>
      </div>
    );
  } else if (p && isMapTargetingInteraction(p)) {
    if (p.type === 'select_power_target') {
      promptAreaNode = (
        <div className="si-prompt targeting">
          <div className="si-prompt-msg">
            🎯 <strong>[{p.powerName}]</strong> 빛나는 구역을 지도에서 탭하세요
          </div>
          <div className="si-prompt-btns">
            <button
              onClick={() => commitState(cancelPendingPowerTarget)}
              className="si-btn sm"
            >
              취소
            </button>
          </div>
        </div>
      );
    } else if (p.type === 'select_presence_land') {
      const canEnergy = state.spirit.energyPresenceRemoved < activeDef.energyTrack.length - 1;
      const canPlays = state.spirit.playsPresenceRemoved < activeDef.cardPlaysTrack.length - 1;
      promptAreaNode = (
        <div className="si-prompt targeting">
          <div className="si-prompt-msg">
            🔵 <strong>[{activeDef.name}]</strong>{' '}
            {p.oceanOnly ? '바다 구역을 탭해 현신 배치' : '빛나는 구역을 탭해 현신 배치'}
          </div>
          <div className="si-prompt-btns">
            <button
              disabled={!canEnergy}
              onClick={() => setPresenceTrackChoice('energy')}
              className={`si-btn sm ${presenceTrackChoice === 'energy' ? 'pri' : ''}`}
            >
              ⚡에너지
            </button>
            <button
              disabled={!canPlays}
              onClick={() => setPresenceTrackChoice('plays')}
              className={`si-btn sm ${presenceTrackChoice === 'plays' ? 'pri' : ''}`}
            >
              🃏카드수
            </button>
          </div>
        </div>
      );
    } else if (p.type === 'select_ocean_tide') {
      promptAreaNode = (
        <div className="si-prompt targeting">
          <div className="si-prompt-msg">
            🌊 <strong>밀물/썰물:</strong> 이동할 해안 구역을 지도에서 탭하세요
          </div>
          {p.direction === 'either' && (
            <div className="si-prompt-btns">
              <button
                disabled={!p.canMoveFromOcean}
                onClick={() => setOceanTideChoice('to_coast')}
                className={`si-btn sm ${effectiveOceanTideChoice === 'to_coast' ? 'pri' : ''}`}
              >
                바다→해안
              </button>
              <button
                onClick={() => setOceanTideChoice('to_ocean')}
                className={`si-btn sm ${effectiveOceanTideChoice === 'to_ocean' ? 'pri' : ''}`}
              >
                해안→바다
              </button>
            </div>
          )}
        </div>
      );
    } else if (p.type === 'select_blight_cascade') {
      const fromL = state.lands.find((l) => l.id === p.fromLandId);
      promptAreaNode = (
        <div className="si-prompt danger">
          <div className="si-prompt-msg">
            ☠️ <strong>황폐 연쇄!</strong> {fromL ? formatLandRef(fromL) : ''} 인접 구역 중 황폐를 놓을 구역을 탭하세요
          </div>
        </div>
      );
    } else if (p.type === 'select_presence_destroy') {
      promptAreaNode = (
        <div className="si-prompt danger">
          <div className="si-prompt-msg">
            ⚠️ {p.reason} (남음: {p.remainingCount})
          </div>
        </div>
      );
    } else if (p.type === 'select_nightmare_push') {
      const fromL = state.lands.find((l) => l.id === p.fromLandId);
      promptAreaNode = (
        <div className="si-prompt targeting">
          <div className="si-prompt-msg">
            👁️ <strong>[악몽 밀어내기]</strong> {fromL ? formatLandRef(fromL) : ''}의{' '}
            {p.pieceType === 'explorer' ? '탐험가' : '마을'}를 밀어낼 인접 구역을 탭하세요
          </div>
        </div>
      );
    } else if (p.type === 'select_keeper_push') {
      const fromL = state.lands.find((l) => l.id === p.fromLandId);
      promptAreaNode = (
        <div className="si-prompt targeting">
          <div className="si-prompt-msg">
            🌿 <strong>[금지된 땅]</strong> {fromL ? formatLandRef(fromL) : ''} 성지의 다한 {p.remainingDahan}명을 밀어낼 구역을 탭하세요
          </div>
        </div>
      );
    } else if (p.type === 'select_fear_land') {
      promptAreaNode = (
        <div className="si-prompt targeting">
          <div className="si-prompt-msg">
            😱 <strong>[{p.fearCardName}]</strong> {p.prompt}
          </div>
        </div>
      );
    } else if (p.type === 'select_event_target') {
      promptAreaNode = (
        <div className="si-prompt targeting">
          <div className="si-prompt-msg">
            🌿 <strong>[{p.eventCard.name}]</strong> {p.prompt}
          </div>
        </div>
      );
    } else {
      promptAreaNode = null;
    }
  } else {
    let ctaLabel: string | null = null;
    let ctaTone: 'pri' | 'danger' = 'pri';
    switch (state.phase) {
      case 'spirit_growth':
        if (!state.spirit.selectedGrowthId) {
          ctaLabel = `🌱 성장 선택${activeDef.growthPickCount === 2 ? ` (${state.spirit.growthPicksRemaining}/2)` : ''}`;
        }
        break;
      case 'spirit_energy':
        ctaLabel = '⚡ 에너지 획득';
        break;
      case 'spirit_cards':
        ctaLabel = '🃏 카드 확정';
        break;
      case 'fast_powers':
        ctaLabel = '⚔️ 침략자 단계로';
        break;
      case 'invader_blighted':
        ctaLabel = '☢️ 역병 효과 실행';
        ctaTone = 'danger';
        break;
      case 'invader_fear':
        ctaLabel = `😱 공포 해결 (${state.earnedFearCards.length})`;
        break;
      case 'invader_ravage':
        ctaLabel = '🔥 약탈 실행';
        ctaTone = 'danger';
        break;
      case 'invader_build':
        ctaLabel = '🔨 건설 실행';
        break;
      case 'invader_explore':
        ctaLabel = '🧭 탐험 실행';
        break;
      case 'invader_advance':
        ctaLabel = '➡️ 느린 능력으로';
        break;
      case 'slow_powers':
        ctaLabel = '⏳ 시간 흐름으로';
        break;
      case 'time_passes':
        ctaLabel = `🌅 ${state.turn + 1}턴 시작`;
        break;
    }

    promptAreaNode = (
      <div className="si-prompt">
        <div className="si-prompt-msg">
          <span className="si-phase-tag">{guide.title}</span>
          <span className="si-prompt-sub">{guide.whatToDo}</span>
        </div>
        <div className="si-prompt-btns">
          <button
            type="button"
            onClick={() => setActiveSheet({ kind: 'spirit', spiritIndex: state.activeSpiritIndex })}
            className="si-spirit-chip-btn"
            style={{ borderColor: activeDef.themeColor }}
            title="정령 보드 · 트랙 · 타고난 능력 보기"
          >
            <img src={activeDef.portraitImage} alt="" />
            <span>⚡{state.spirit.energy} · 🃏{state.spirit.playedCardIds.length}/{cardLimit}</span>
          </button>
          {ctaLabel && (
            <button
              type="button"
              onClick={handleStageCtaClick}
              className={`si-btn sm ${ctaTone}`}
            >
              {ctaLabel}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <LocalizationProvider
      koreanOverlay={koreanOverlay}
      onToggle={() => setKoreanOverlay((v) => !v)}
    >
      <div className="si-shell">
        {/* 1. 초슬림 상단 바 */}
        <header className="si-top">
          <span className="si-rnd">
            {state.turn}T · {stageLabelShort}
          </span>

          <button
            type="button"
            onClick={() => setActiveSheet({ kind: 'invaders' })}
            className="si-top-chips"
            title="침략자 · 역병 · 공포 현황 보기"
          >
            <span className="si-chip fear">😱Lv{state.terrorLevel} ({state.fearPool}/{state.fearPoolMax})</span>
            <span className={`si-chip ${state.isBlightedIsland ? 'bad' : 'ok'}`}>
              {state.isBlightedIsland ? '☢️' : '🌱'}
              {state.blightPool}
            </span>
            <span className="si-chip inv">
              🔥{state.ravageSlot ? state.ravageSlot.label.replace(/^[123]단계 · /, '') : '-'} · 🔨
              {state.buildSlot ? state.buildSlot.label.replace(/^[123]단계 · /, '') : '-'}
            </span>
          </button>

          <span className="si-top-spacer" />

          <button
            type="button"
            disabled={history.length === 0}
            onClick={handleUndo}
            className="si-iconbtn"
            title="되돌리기"
          >
            ↶
          </button>
          {!isMobileViewport && (
            <button
              type="button"
              onClick={() => setViewLayout('stage3d')}
              className="si-iconbtn"
              title="3D 디오라마 뷰"
            >
              🎲
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveSheet({ kind: 'menu' })}
            className="si-iconbtn"
            title="메뉴"
          >
            ☰
          </button>
        </header>

        {/* 투핸드일 때만 1줄 정령 전환 바 */}
        {state.spirits.length > 1 && (
          <div className="si-spirit-strip">
            {state.spirits.map((sp, idx) => {
              const def = SPIRITS[sp.id];
              const active = idx === state.activeSpiritIndex;
              return (
                <button
                  key={sp.id}
                  type="button"
                  disabled={Boolean(state.pendingInteraction)}
                  onClick={() => commitState((s) => setActiveSpirit(s, idx))}
                  className={`si-sp-pill ${active ? 'active' : ''}`}
                  style={{ borderColor: active ? def.themeColor : undefined }}
                >
                  <img src={def.portraitImage} alt="" />
                  <span>{def.name}</span>
                  <strong>⚡{sp.energy}</strong>
                </button>
              );
            })}
          </div>
        )}

        {/* 2. 중앙 실물 섬 보드 */}
        <main className="si-board-zone">
          <IslandBoardSvg
            state={state}
            validLandIds={validLandIds}
            selectedLandId={selectedLandId}
            vfxBurst={vfxBurst}
            onSelectLand={handleLandClick}
          />
        </main>

        {/* 3. 2줄 색상 티커 (탭하면 전체 기록 시트) */}
        <button
          type="button"
          onClick={() => setActiveSheet({ kind: 'log' })}
          className="si-ticker"
          title="탭하여 전체 게임 기록 보기"
        >
          {recentLogs.map((l) => (
            <div key={l.id} className={`si-tline tone-${l.tone}`}>
              <i className="si-tdot" />
              <span>{l.message}</span>
            </div>
          ))}
        </button>

        {/* 4. 하단 고정 프롬프트 바 */}
        {promptAreaNode}

        {/* 5. 하단 엄지 손패 독 */}
        <BottomHandDock
          state={state}
          onInspectCard={(entry) => setActiveSheet({ kind: 'card', entry })}
          onActivateInnate={(sIdx, innateId) =>
            commitState((s) => startPowerActivation(s, 'innate', innateId, sIdx))
          }
        />

        {/* 마딱 스타일 바텀 시트 */}
        <BottomSheet
          state={state}
          activeSheet={activeSheet}
          canUndo={history.length > 0}
          fxOn={fxOn}
          autoReveal={autoReveal}
          records={records}
          onClose={() => setActiveSheet(null)}
          onUndo={handleUndo}
          onToggleFx={handleToggleFx}
          onToggleAutoReveal={handleToggleAutoReveal}
          onOpenSheet={setActiveSheet}
          onOpenRulebook={() => setShowRulebook(true)}
          onOpenSetup={() => setInSetupScreen(true)}
          onSelectGrowth={(gid) => commitState((s) => selectGrowthOption(s, gid))}
          onTogglePlayCard={handleTogglePlayCardWithFx}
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
          onDrawDeckChoice={(dt) => commitState((s) => drawPowerCardChoices(s, dt))}
          onPickDraftCard={(cid) => commitState((s) => pickDraftedPowerCard(s, cid))}
          onForgetCard={(cid) => commitState((s) => forgetCardForMajor(s, cid))}
          onSelectReclaimOne={(cid) => commitState((s) => selectReclaimOneCard(s, cid))}
          onSelectTargetSpirit={(idx) =>
            commitState((s) => selectTargetSpiritForPower(s, idx), {
              type: 'spirit_target',
              spiritIndex: idx,
            })
          }
          onApplyDamage={(t) => commitState((s) => applyDamageAllocation(s, t))}
          onFinishDamage={() => commitState(finishDamageAllocation)}
          onApplyDahanCounter={(t) => commitState((s) => applyDahanCounterDamage(s, t))}
          onAutoDahanCounter={() => commitState(autoResolveDahanCounterDamage)}
          onApplyDestroy={(t) => commitState((s) => applyDestroyChoice(s, t))}
          onMovePushGather={(pt, adj, ft) =>
            commitState((s) => movePiecePushGather(s, pt, adj, ft))
          }
          onFinishPushGather={() => commitState(finishPushGather)}
          onApplyStrife={(t) => commitState((s) => applyAddStrifeChoice(s, t))}
          onSelectPowerChoice={(oid) => commitState((s) => selectPowerBranchChoice(s, oid))}
          onResolveGreenSacrifice={(sac) =>
            commitState((s) => resolveGreenSacrificeChoice(s, sac))
          }
          onResolveBlightChoice={(oid) => commitState((s) => resolveBlightEffectChoice(s, oid))}
          onResolveEventChoice={(cid) => commitState((s) => resolveEventChoice(s, cid))}
          onSelectEventDiscardCard={(cid) => commitState((s) => selectEventTarget(s, cid))}
          onAdvanceEventStep={() => commitState(advanceEventCardStep)}
        />

        {/* 마딱 스타일 대형 카드 리빌 오버레이 */}
        <CardRevealOverlay
          reveal={reveal}
          autoAdvance={autoReveal}
          onDismiss={() => setReveal(null)}
        />

        {showRulebook && <RulebookModal onClose={() => setShowRulebook(false)} />}
      </div>
    </LocalizationProvider>
  );
}

export default App;
