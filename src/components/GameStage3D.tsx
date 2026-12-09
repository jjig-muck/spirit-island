import React, { useState } from 'react';
import { TERRAIN_META } from '../data/boards';
import { ELEMENT_META, SPIRITS } from '../data/spirits';
import { getPhaseGuide } from '../engine/gameEngine';
import {
  formatLandRef,
  getActiveElements,
  getCurrentCardPlaysLimit,
  getCurrentEnergyIncome,
  getEffectiveDefend,
  getSpiritPresence,
  getUnlockedInnateThresholds,
} from '../engine/helpers';
import { useLocalization } from '../hooks/useLocalization';
import type { ElementType, GamePhase, GameState, PieceGroupType } from '../types/game';
import type { BoardVfxBurst } from '../utils/boardEffects';
import { FanHandDock } from './FanHandDock';
import { InteractionPanel } from './InteractionPanel';
import {
  IslandBoard3D,
  type Camera3DFocus,
  type Camera3DMode,
} from './IslandBoard3D';
import {
  LocalizedBlightCardImg,
  LocalizedFearCardImg,
} from './LocalizedSpecialCard';
import { SpiritPanelBoard } from './SpiritPanelBoard';

interface GameStage3DProps {
  state: GameState;
  validLandIds: number[];
  selectedLandId: number | null;
  vfxBurst?: BoardVfxBurst | null;
  canUndo: boolean;
  selectedTrack: 'energy' | 'plays';
  onLandClick: (landId: number) => void;
  onUndo: () => void;
  onOpenRulebook: () => void;
  onOpenSetup: () => void;
  onSwitchToClassic2D: () => void;
  onSwitchSpirit: (index: number) => void;
  onSelectGrowth: (growthId: string) => void;
  onGainEnergy: () => void;
  onConfirmCards: () => void;
  onFinishFast: () => void;
  onResolveBlighted: () => void;
  onResolveFear: () => void;
  onResolveRavage: () => void;
  onResolveBuild: () => void;
  onResolveExplore: () => void;
  onResolveAdvance: () => void;
  onFinishSlow: () => void;
  onResolveTimePasses: () => void;
  onChangeTrack: (track: 'energy' | 'plays') => void;
  onPlacePresence: (landId: number, track: 'energy' | 'plays') => void;
  onDrawDeckChoice: (deckType: 'minor' | 'major') => void;
  onPickDraftCard: (cardId: string) => void;
  onForgetCard: (cardId: string) => void;
  onSelectTargetSpirit: (spiritIndex: number) => void;
  onCancelPowerTarget: () => void;
  onApplyDamage: (targetType: 'explorer' | 'town' | 'city') => void;
  onFinishDamage: () => void;
  onApplyDestroy: (targetType: 'explorer' | 'town' | 'city') => void;
  onMovePushGather: (pieceType: PieceGroupType, otherLandId: number) => void;
  onFinishPushGather: () => void;
  onResolveEventChoice: (choiceId: string) => void;
  onAdvanceEventStep: () => void;
  onTogglePlayCard: (cardId: string) => void;
  onToggleMakeFast: (cardId: string) => void;
  onActivatePower: (
    sourceType: 'card' | 'innate',
    sourceId: string,
    spiritIndex?: number
  ) => void;
  onSkipCard: (cardId: string, spiritIndex?: number) => void;
  onConvertPresenceToBeast: (landId: number, spiritIndex?: number) => void;
  onToggleGreenSacrifice: (spiritIndex?: number) => void;
}

const MAJOR_STAGES: { label: string; phases: GamePhase[] }[] = [
  { label: '1.정령', phases: ['spirit_growth', 'spirit_energy', 'spirit_cards'] },
  { label: '2.빠름', phases: ['fast_powers'] },
  {
    label: '3.침략',
    phases: [
      'invader_blighted',
      'invader_event',
      'invader_fear',
      'invader_ravage',
      'invader_build',
      'invader_explore',
      'invader_advance',
    ],
  },
  { label: '4.느림', phases: ['slow_powers'] },
  { label: '5.정리', phases: ['time_passes'] },
];

export const GameStage3D: React.FC<GameStage3DProps> = (props) => {
  const { state, validLandIds, selectedLandId, vfxBurst } = props;
  const { koreanOverlay, toggleKoreanOverlay } = useLocalization();

  const [cameraMode, setCameraMode] = useState<Camera3DMode>('3d');
  const [boardFocus, setBoardFocus] = useState<Camera3DFocus>('all');
  const [resetSignal, setResetSignal] = useState(0);
  const [hoveredLandId, setHoveredLandId] = useState<number | null>(null);
  const [showSpiritModal, setShowSpiritModal] = useState(false);
  const [showBlightPopover, setShowBlightPopover] = useState(false);
  const [showLogDrawer, setShowLogDrawer] = useState(false);

  const spiritDef = SPIRITS[state.spirit.id];
  const energyIncome = getCurrentEnergyIncome(state);
  const cardLimit = getCurrentCardPlaysLimit(state);
  const activeEls = getActiveElements(state);
  const isTwoBoards = state.boardIds.length > 1;
  const isPowerPhase =
    state.phase === 'fast_powers' || state.phase === 'slow_powers';

  const focusLand =
    state.lands.find((l) => l.id === (hoveredLandId ?? selectedLandId)) ?? null;

  const guide = getPhaseGuide(
    state.phase,
    state.useBranchAndClaw,
    spiritDef.name,
    state.spirits.length > 1
  );

  const shortInvLabel = (label?: string) =>
    label ? label.replace(/^[123]단계 · /, '') : '없음';

  const fearRatio =
    state.fearPoolMax > 0
      ? Math.min(1, state.fearPool / state.fearPoolMax)
      : 0;
  const ringCircumference = 2 * Math.PI * 40;
  const fearDashOffset = ringCircumference * (1 - fearRatio);

  const beastConvertibleLands =
    state.spirit.id === 'fangs' &&
    !state.spirit.convertedPresenceToBeastThisTurn &&
    isPowerPhase
      ? state.lands.filter(
          (l) =>
            getSpiritPresence(l, 'fangs') > 0 &&
            (l.terrain === 'jungle' || l.beasts > 0)
        )
      : [];

  const renderPrimaryOrbButton = () => {
    if (state.phase === 'game_over') return null;
    if (state.pendingInteraction) {
      return (
        <div className="orb-waiting-pill">
          🎯 중앙 안내 창에서 선택을 진행하세요
        </div>
      );
    }

    switch (state.phase) {
      case 'spirit_growth':
        return (
          <div className="orb-waiting-pill">
            🌱 중앙에서 성장 옵션을 고르세요
          </div>
        );
      case 'spirit_energy':
        return (
          <button
            onClick={props.onGainEnergy}
            className="orb-action-btn orb-amber"
          >
            <span className="orb-emoji">⚡</span>
            <span className="orb-main">에너지 획득</span>
            <span className="orb-sub">카드 선택으로</span>
          </button>
        );
      case 'spirit_cards':
        return (
          <button
            onClick={props.onConfirmCards}
            className="orb-action-btn orb-sky"
          >
            <span className="orb-emoji">🃏</span>
            <span className="orb-main">카드 확정</span>
            <span className="orb-sub">빠른 능력으로</span>
          </button>
        );
      case 'fast_powers':
        return (
          <button
            onClick={props.onFinishFast}
            className="orb-action-btn orb-orange"
          >
            <span className="orb-emoji">⚔️</span>
            <span className="orb-main">빠름 종료</span>
            <span className="orb-sub">침략자 단계로</span>
          </button>
        );
      case 'invader_blighted':
        return (
          <button
            onClick={props.onResolveBlighted}
            className="orb-action-btn orb-red"
          >
            <span className="orb-emoji">☢️</span>
            <span className="orb-main">역병 효과</span>
            <span className="orb-sub">적용하기</span>
          </button>
        );
      case 'invader_fear':
        return (
          <button
            onClick={props.onResolveFear}
            className="orb-action-btn orb-purple"
          >
            <span className="orb-emoji">😱</span>
            <span className="orb-main">공포 해결</span>
            <span className="orb-sub">{state.earnedFearCards.length}장 남음</span>
          </button>
        );
      case 'invader_ravage':
        return (
          <button
            onClick={props.onResolveRavage}
            className="orb-action-btn orb-red"
          >
            <span className="orb-emoji">🔥</span>
            <span className="orb-main">약탈 실행</span>
            <span className="orb-sub">{shortInvLabel(state.ravageSlot?.label)}</span>
          </button>
        );
      case 'invader_build':
        return (
          <button
            onClick={props.onResolveBuild}
            className="orb-action-btn orb-orange"
          >
            <span className="orb-emoji">🔨</span>
            <span className="orb-main">건설 실행</span>
            <span className="orb-sub">{shortInvLabel(state.buildSlot?.label)}</span>
          </button>
        );
      case 'invader_explore':
        return (
          <button
            onClick={props.onResolveExplore}
            className="orb-action-btn orb-amber"
          >
            <span className="orb-emoji">🧭</span>
            <span className="orb-main">탐험 실행</span>
            <span className="orb-sub">카드 공개</span>
          </button>
        );
      case 'invader_advance':
        return (
          <button
            onClick={props.onResolveAdvance}
            className="orb-action-btn orb-teal"
          >
            <span className="orb-emoji">➡️</span>
            <span className="orb-main">카드 전진</span>
            <span className="orb-sub">느린 능력으로</span>
          </button>
        );
      case 'slow_powers':
        return (
          <button
            onClick={props.onFinishSlow}
            className="orb-action-btn orb-sky"
          >
            <span className="orb-emoji">⏳</span>
            <span className="orb-main">느림 종료</span>
            <span className="orb-sub">시간 흐름</span>
          </button>
        );
      case 'time_passes':
        return (
          <button
            onClick={props.onResolveTimePasses}
            className="orb-action-btn orb-green"
          >
            <span className="orb-emoji">🌅</span>
            <span className="orb-main">{state.turn + 1}턴 시작</span>
            <span className="orb-sub">턴 정리</span>
          </button>
        );
      default:
        return null;
    }
  };

  return (
    <div className="stage-3d-shell">
      {/* 풀스크린 3D WebGL 캔버스 */}
      <IslandBoard3D
        state={state}
        validLandIds={validLandIds}
        selectedLandId={selectedLandId}
        hoveredLandId={hoveredLandId}
        cameraMode={cameraMode}
        boardFocus={boardFocus}
        resetSignal={resetSignal}
        vfxBurst={vfxBurst}
        onSelectLand={props.onLandClick}
        onHoverLand={setHoveredLandId}
      />

      {/* 최상단 플로팅 HUD 바 */}
      <header className="stage3d-top-bar">
        <div className="stage3d-top-left">
          <span className="stage3d-turn-badge">🏝️ {state.turn}턴</span>
          <div className="hud-stage-pills">
            {MAJOR_STAGES.map((st) => (
              <span
                key={st.label}
                className={`stage-pill ${st.phases.includes(state.phase) ? 'active' : ''}`}
              >
                {st.label}
              </span>
            ))}
          </div>
          <span
            className={`status-chip ${state.phase === 'invader_ravage' ? 'chip-hot' : ''}`}
          >
            🔥{shortInvLabel(state.ravageSlot?.label)}
          </span>
          <span
            className={`status-chip ${state.phase === 'invader_build' ? 'chip-hot' : ''}`}
          >
            🔨{shortInvLabel(state.buildSlot?.label)}
          </span>
          <span
            className={`status-chip ${state.phase === 'invader_explore' ? 'chip-hot' : ''}`}
          >
            🧭{state.invaderDeck[0] ? `${state.invaderDeck[0].stage}단계` : '끝'}
          </span>
        </div>

        <div className="stage3d-top-right">
          {/* 3D ↔ 2D 탑다운 카메라 모드 전환 */}
          <div className="board-view-segments">
            <button
              onClick={() => setCameraMode('3d')}
              className={`view-seg-btn ${cameraMode === '3d' ? 'active' : ''}`}
              title="사선 원근 3D 디오라마 뷰"
            >
              🎲 3D 디오라마
            </button>
            <button
              onClick={() => setCameraMode('topdown')}
              className={`view-seg-btn ${cameraMode === 'topdown' ? 'active' : ''}`}
              title="수직 전술 탑다운 뷰"
            >
              🗺️ 2D 탑다운
            </button>
          </div>

          <button
            onClick={props.onSwitchToClassic2D}
            className="hud-icon-btn"
            title="기존 2D 분할 보드 화면으로 전환"
          >
            📋 클래식 2D
          </button>
          <button
            onClick={toggleKoreanOverlay}
            className="hud-icon-btn"
            style={{
              background: koreanOverlay ? 'rgba(2, 132, 199, 0.38)' : undefined,
              borderColor: koreanOverlay ? '#38bdf8' : undefined,
            }}
          >
            {koreanOverlay ? '🇰🇷 한글판' : '🇺🇸 원문'}
          </button>
          <button
            disabled={!props.canUndo}
            onClick={props.onUndo}
            className="hud-icon-btn"
            title="직전 행동 되돌리기"
          >
            ↩️
          </button>
          <button
            onClick={props.onOpenRulebook}
            className="hud-icon-btn"
            title="규칙 요약서"
          >
            📖
          </button>
          <button
            onClick={props.onOpenSetup}
            className="hud-icon-btn"
            title="새 게임 설정"
          >
            🔄
          </button>
        </div>
      </header>

      {/* 좌측 정령 상태 & 능력 패널 (고대 목재·금속 룬 프레임) */}
      <aside className="stage3d-left-panel ornate-panel">
        {state.spirits.length > 1 && (
          <div className="stage3d-spirit-tabs">
            {state.spirits.map((sp, idx) => {
              const def = SPIRITS[sp.id];
              const active = idx === state.activeSpiritIndex;
              return (
                <button
                  key={sp.id}
                  disabled={Boolean(state.pendingInteraction)}
                  onClick={() => props.onSwitchSpirit(idx)}
                  className={`stage3d-spirit-tab ${active ? 'active' : ''}`}
                  style={{ borderColor: active ? def.themeColor : undefined }}
                >
                  <img src={def.portraitImage} alt={def.name} />
                  <span>{def.name}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="stage3d-portrait-row">
          <div
            className="stage3d-portrait-frame"
            style={{ borderColor: spiritDef.themeColor }}
          >
            <img src={spiritDef.portraitImage} alt={spiritDef.name} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="stage3d-spirit-name">{spiritDef.name}</div>
            <div className="stage3d-stat-badges">
              <span className="stat-badge gold">
                ⚡ {state.spirit.energy} <small>(+{energyIncome})</small>
              </span>
              <span className="stat-badge sky">
                🃏 {state.spirit.playedCardIds.length}/{cardLimit}
              </span>
            </div>
          </div>
        </div>

        {/* 활성 원소 8종 */}
        <div className="stage3d-elements-grid">
          {(Object.keys(ELEMENT_META) as ElementType[]).map((el) => {
            const cnt = activeEls[el];
            const meta = ELEMENT_META[el];
            return (
              <div
                key={el}
                className={`stage3d-el-cell ${cnt > 0 ? 'has-val' : ''}`}
                title={`${meta.label}: ${cnt}`}
                style={{ borderColor: cnt > 0 ? meta.color : undefined }}
              >
                <img src={meta.icon} alt={meta.label} />
                <span>{cnt}</span>
              </div>
            );
          })}
        </div>

        {/* 타고난 능력 상태 요약 */}
        <div className="stage3d-innate-list">
          {spiritDef.innatePowers.map((inn) => {
            const unlocked = getUnlockedInnateThresholds(inn, activeEls);
            const used = state.spirit.usedInnateIds.includes(inn.id);
            const canUse =
              unlocked.length > 0 &&
              !used &&
              !state.pendingInteraction &&
              ((inn.speed === 'fast' && state.phase === 'fast_powers') ||
                (inn.speed === 'slow' && state.phase === 'slow_powers'));

            return (
              <div key={inn.id} className="stage3d-innate-row">
                <img
                  src={
                    inn.speed === 'fast'
                      ? './assets/icons/fast.png'
                      : './assets/icons/slow.png'
                  }
                  alt=""
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="stage3d-innate-name">{inn.name}</div>
                  <div className="stage3d-innate-sub">
                    {unlocked.length > 0
                      ? `${unlocked.length}단계 해금`
                      : inn.thresholds
                          .map((t) =>
                            Object.entries(t.elements)
                              .map(([e, n]) => `${ELEMENT_META[e as ElementType].label}${n}`)
                              .join('·')
                          )[0]}
                  </div>
                </div>
                {canUse && (
                  <button
                    onClick={() =>
                      props.onActivatePower('innate', inn.id, state.activeSpiritIndex)
                    }
                    className="mini-action-btn btn-purple-solid"
                  >
                    발동
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* 특수 규칙 퀵 조작 */}
        {state.spirit.id === 'green' && (
          <button
            onClick={() => props.onToggleGreenSacrifice(state.activeSpiritIndex)}
            className="mini-action-btn"
            style={{
              width: '100%',
              background:
                state.spirit.preventRavageBuildWithGreenSacrifice !== false
                  ? '#15803d'
                  : '#334155',
            }}
          >
            🌿 수풀 희생 방어:{' '}
            {state.spirit.preventRavageBuildWithGreenSacrifice !== false
              ? '켜짐'
              : '꺼짐'}
          </button>
        )}

        {beastConvertibleLands.length > 0 && (
          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
            {beastConvertibleLands.map((l) => (
              <button
                key={l.id}
                onClick={() =>
                  props.onConvertPresenceToBeast(l.id, state.activeSpiritIndex)
                }
                className="mini-action-btn"
                style={{ background: '#c2410c', fontSize: '11px' }}
              >
                🐾 {formatLandRef(l)} 현신→야수
              </button>
            ))}
          </div>
        )}

        <button
          onClick={() => setShowSpiritModal(true)}
          className="stage3d-open-board-btn"
        >
          🖼️ 정령 보드·특수 규칙 크게 보기
        </button>
      </aside>

      {/* 우측 상단 — 정령섬 공포·역병 원형 아스트롤라베 위젯 */}
      <aside className="stage3d-right-top">
        <div
          className="astrolabe-widget ornate-panel"
          onClick={() => setShowBlightPopover((v) => !v)}
          title="클릭하여 역병 카드 및 승리 조건 상세 확인"
          style={{ cursor: 'pointer' }}
        >
          <div className="astrolabe-title">SPIRIT REALM</div>
          <div className="astrolabe-rings">
            <svg viewBox="0 0 110 110" className="astrolabe-svg">
              <circle
                cx="55"
                cy="55"
                r="49"
                fill="rgba(10, 20, 28, 0.88)"
                stroke="rgba(217, 169, 78, 0.45)"
                strokeWidth="1.5"
                strokeDasharray="6 4"
                className="ring-spin-slow"
              />
              <circle
                cx="55"
                cy="55"
                r="40"
                fill="none"
                stroke="rgba(148, 163, 184, 0.2)"
                strokeWidth="6"
              />
              <circle
                cx="55"
                cy="55"
                r="40"
                fill="none"
                stroke="#a855f7"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={fearDashOffset}
                transform="rotate(-90 55 55)"
              />
            </svg>
            <div className="astrolabe-center">
              <img src="./assets/icons/fear.png" alt="공포" />
              <strong>Lv.{state.terrorLevel}</strong>
              <span>
                {state.fearPool}/{state.fearPoolMax}
              </span>
            </div>
          </div>

          <div className="astrolabe-stats-row">
            <span className="astro-chip fear">
              공포카드 {state.earnedFearCards.length}대기
            </span>
            <span
              className={`astro-chip ${state.isBlightedIsland ? 'danger' : 'safe'}`}
            >
              {state.isBlightedIsland ? '☢️황폐' : '🌱건강'} {state.blightPool}
            </span>
          </div>
        </div>

        {showBlightPopover && (
          <div className="stage3d-blight-popover ornate-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <strong style={{ color: '#fde047', fontSize: '12px' }}>
                역병 카드 & 승리 조건
              </strong>
              <button
                onClick={() => setShowBlightPopover(false)}
                className="mini-action-btn"
              >
                ✕
              </button>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <LocalizedBlightCardImg
                card={state.blightCard}
                isBlightedIsland={state.isBlightedIsland}
                style={{ width: '74px', borderRadius: '6px', flexShrink: 0 }}
              />
              <div style={{ fontSize: '11.5px', color: '#e2e8f0', lineHeight: 1.45 }}>
                <div>
                  <strong>공포 Lv.{state.terrorLevel}:</strong>{' '}
                  {state.terrorLevel === 1
                    ? '모든 침략자 제거 시 승리'
                    : state.terrorLevel === 2
                      ? '모든 마을·도시 제거 시 승리'
                      : '모든 도시 제거 시 승리'}
                </div>
                <div style={{ marginTop: '4px', color: '#fca5a5' }}>
                  {state.blightCard.name}:{' '}
                  {state.blightCard.blightedEffectDescription}
                </div>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* 중앙 상단 플로팅 컨텍스트 (단계 가이드 / 성장 선택 / 공포 미리보기 / 인터랙션 모달) */}
      <section className="stage3d-center-overlay">
        {vfxBurst?.banner && (
          <div
            key={vfxBurst.id}
            className={`vfx-callout-banner kind-${vfxBurst.banner.kind}`}
            style={{
              borderColor: vfxBurst.banner.accentColor,
              boxShadow: `0 12px 30px rgba(0, 0, 0, 0.65), 0 0 22px ${vfxBurst.banner.accentColor}55`,
            }}
          >
            {vfxBurst.banner.spiritId && (
              <img
                src={SPIRITS[vfxBurst.banner.spiritId].portraitImage}
                alt=""
                className="vfx-callout-portrait"
              />
            )}
            <div className="vfx-callout-text">
              <div className="vfx-callout-title">{vfxBurst.banner.title}</div>
              <div className="vfx-callout-sub">{vfxBurst.banner.subtitle}</div>
            </div>
          </div>
        )}

        {state.phase === 'game_over' && (
          <div
            className={`game-over-banner ${
              state.gameResult.status === 'victory' ? 'victory' : 'defeat'
            }`}
            style={{ pointerEvents: 'auto' }}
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
            <button onClick={props.onOpenSetup} className="action-primary-btn btn-sky">
              다시 도전하기
            </button>
          </div>
        )}

        {state.phase !== 'game_over' && !state.pendingInteraction && (
          <div className="stage3d-phase-banner">
            <strong style={{ color: '#38bdf8' }}>{guide.title}</strong>
            <span> — {guide.whatToDo}</span>
          </div>
        )}

        {state.phase === 'invader_fear' && state.earnedFearCards[0] && (
          <div
            className="fear-preview-strip"
            style={{
              display: 'flex',
              gap: '10px',
              alignItems: 'center',
              pointerEvents: 'auto',
            }}
          >
            <LocalizedFearCardImg
              card={state.earnedFearCards[0]}
              terrorLevel={state.terrorLevel}
              style={{
                width: '86px',
                borderRadius: '6px',
                border: '1px solid #c084fc',
                flexShrink: 0,
              }}
            />
            <div>
              <strong>
                😱 {state.earnedFearCards[0].name} (공포 Lv.{state.terrorLevel})
              </strong>
              <div style={{ marginTop: '2px', fontSize: '12px' }}>
                {state.terrorLevel === 1 && state.earnedFearCards[0].level1}
                {state.terrorLevel === 2 && state.earnedFearCards[0].level2}
                {state.terrorLevel === 3 && state.earnedFearCards[0].level3}
              </div>
            </div>
          </div>
        )}

        {state.phase === 'spirit_growth' &&
          !state.spirit.selectedGrowthId &&
          !state.pendingInteraction && (
            <div
              className="growth-inline-grid"
              style={{ pointerEvents: 'auto', marginTop: '4px' }}
            >
              {spiritDef.growthOptions.map((g) => (
                <button
                  key={g.id}
                  onClick={() => props.onSelectGrowth(g.id)}
                  className="growth-choice-card"
                >
                  <div className="growth-choice-title">{g.title}</div>
                  <div className="growth-choice-desc">{g.description}</div>
                </button>
              ))}
            </div>
          )}

        {state.pendingInteraction && (
          <div style={{ pointerEvents: 'auto', marginTop: '4px' }}>
            <InteractionPanel
              state={state}
              validLandIds={validLandIds}
              selectedTrack={props.selectedTrack}
              onChangeTrack={props.onChangeTrack}
              onPlacePresence={props.onPlacePresence}
              onDrawDeckChoice={props.onDrawDeckChoice}
              onPickDraftCard={props.onPickDraftCard}
              onForgetCard={props.onForgetCard}
              onSelectTargetSpirit={props.onSelectTargetSpirit}
              onCancelPowerTarget={props.onCancelPowerTarget}
              onApplyDamage={props.onApplyDamage}
              onFinishDamage={props.onFinishDamage}
              onApplyDestroy={props.onApplyDestroy}
              onMovePushGather={props.onMovePushGather}
              onFinishPushGather={props.onFinishPushGather}
              onResolveEventChoice={props.onResolveEventChoice}
              onAdvanceEventStep={props.onAdvanceEventStep}
            />
          </div>
        )}
      </section>

      {/* 우측 하단 — 원형 룬 메인 액션 버튼 & 시점/로그 컨트롤 */}
      <aside className="stage3d-right-bottom">
        {/* 최신 로그 토스트 2줄 */}
        {state.logs.length > 0 && (
          <div className="stage3d-toast-stack">
            {state.logs.slice(0, 2).map((log) => (
              <div key={log.id} className={`stage3d-toast tone-${log.tone}`}>
                <strong>[{log.turn}턴]</strong> {log.message}
              </div>
            ))}
          </div>
        )}

        {/* 선택·호버 구역 전투 요약 */}
        {focusLand && (
          <div className="stage3d-land-readout">
            <strong style={{ color: '#fde047' }}>
              {formatLandRef(focusLand)} {TERRAIN_META[focusLand.terrain].label}
            </strong>
            <span>
              {' · '}공격{' '}
              {focusLand.explorers.length +
                focusLand.towns.length * 2 +
                focusLand.cities.length * 3}{' '}
              vs 방어 {getEffectiveDefend(focusLand, state.spirits)}
            </span>
          </div>
        )}

        <div className="stage3d-orb-controls-row">
          <div className="stage3d-aux-btns">
            <button
              onClick={() => setResetSignal((n) => n + 1)}
              className="aux-round-btn"
              title="카메라 시점 초기화"
            >
              🎯 시점
            </button>
            <button
              onClick={() => setShowLogDrawer((v) => !v)}
              className={`aux-round-btn ${showLogDrawer ? 'active' : ''}`}
              title="전체 진행 기록 보기"
            >
              📜 기록({state.logs.length})
            </button>
            {isTwoBoards && (
              <div className="board-view-segments">
                <button
                  onClick={() => setBoardFocus('all')}
                  className={`view-seg-btn ${boardFocus === 'all' ? 'active' : ''}`}
                >
                  전체
                </button>
                <button
                  onClick={() => setBoardFocus('left')}
                  className={`view-seg-btn ${boardFocus === 'left' ? 'active' : ''}`}
                >
                  {state.boardIds[0]}
                </button>
                <button
                  onClick={() => setBoardFocus('right')}
                  className={`view-seg-btn ${boardFocus === 'right' ? 'active' : ''}`}
                >
                  {state.boardIds[1]}
                </button>
              </div>
            )}
          </div>

          {renderPrimaryOrbButton()}
        </div>

        {showLogDrawer && (
          <div className="stage3d-log-popover ornate-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <strong style={{ color: '#7dd3fc', fontSize: '12.5px' }}>
                📜 진행 기록
              </strong>
              <button
                onClick={() => setShowLogDrawer(false)}
                className="mini-action-btn"
              >
                ✕
              </button>
            </div>
            <div className="logs-scroll-list" style={{ maxHeight: '220px' }}>
              {state.logs.map((log) => (
                <div key={log.id} className={`log-row tone-${log.tone}`}>
                  <strong>[{log.turn}턴]</strong> {log.message}
                  {log.detail && <div className="log-detail">↳ {log.detail}</div>}
                </div>
              ))}
            </div>
          </div>
        )}
      </aside>

      {/* 하단 중앙 — 부채꼴 한글판 손패 독 */}
      <FanHandDock
        state={state}
        onTogglePlayCard={props.onTogglePlayCard}
        onToggleMakeFast={props.onToggleMakeFast}
        onActivatePower={props.onActivatePower}
        onSkipCard={props.onSkipCard}
      />

      {/* 실물 정령 보드 크게 보기 모달 (트랙 디스크 & 한글판 보드) */}
      {showSpiritModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowSpiritModal(false)}
        >
          <div
            className="modal-card"
            style={{ maxWidth: '940px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <strong>
                {spiritDef.name} ({spiritDef.englishName}) — 현신 트랙 & 보드
              </strong>
              <button
                onClick={() => setShowSpiritModal(false)}
                className="mini-action-btn"
              >
                닫기 ✕
              </button>
            </div>
            <SpiritPanelBoard
              state={state}
              onConvertPresenceToBeast={props.onConvertPresenceToBeast}
              onToggleGreenSacrifice={props.onToggleGreenSacrifice}
            />
          </div>
        </div>
      )}
    </div>
  );
};
