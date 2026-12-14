import { POWER_CARDS } from '../data/cards';
import { BLIGHT_CARDS, EVENT_CARDS, FEAR_CARDS } from '../data/decks';
import type { AdversaryId, BoardId, GameState, PendingInteraction, SpiritId } from '../types/game';

const SAVE_KEY = 'si-save-v2';
const RECORDS_KEY = 'si-records-v1';

export interface SavedGameSummary {
  savedAt: number;
  turn: number;
  spiritIds: SpiritId[];
  boardIds: BoardId[];
  adversaryId: AdversaryId;
  adversaryLevel: number;
}

export interface GameRecordEntry {
  timestamp: number;
  status: 'victory' | 'defeat';
  turn: number;
  spiritIds: SpiritId[];
  boardIds: BoardId[];
  adversaryId: AdversaryId;
  adversaryLevel: number;
  difficulty: number;
  reason: string;
}

export interface GameRecordsSummary {
  wins: number;
  losses: number;
  history: GameRecordEntry[];
}

// 역병·사건·공포·능력 카드 메서드가 직렬화에서 소실되므로 ID 기반 복원(hydrate) 수행
function rehydratePendingInteraction(raw: unknown): PendingInteraction | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const type = obj.type as PendingInteraction['type'] | undefined;
  if (!type) return null;

  if (type === 'resolve_event_card' || type === 'select_event_target') {
    const ecRaw = obj.eventCard as { id?: string } | undefined;
    const realEv = EVENT_CARDS.find((c) => c.id === ecRaw?.id);
    if (!realEv) return null;
    return { ...obj, eventCard: realEv } as PendingInteraction;
  }

  if (type === 'select_fear_land') {
    const rem = Array.isArray(obj.remainingEarnedFearCards)
      ? obj.remainingEarnedFearCards
          .map((f: { id?: string }) => FEAR_CARDS.find((x) => x.id === f?.id))
          .filter(Boolean)
      : [];
    return { ...obj, remainingEarnedFearCards: rem } as PendingInteraction;
  }

  if (type === 'draft_power_card') {
    const offered = Array.isArray(obj.offeredCards)
      ? obj.offeredCards
          .map((c: { id?: string }) => (c?.id ? POWER_CARDS[c.id] : undefined))
          .filter(Boolean)
      : [];
    return { ...obj, offeredCards: offered } as PendingInteraction;
  }

  if (type === 'forget_card_for_major') {
    const acRaw = obj.acquiredCard as { id?: string } | undefined;
    const realAc = acRaw?.id ? POWER_CARDS[acRaw.id] : undefined;
    if (!realAc) return null;
    return { ...obj, acquiredCard: realAc } as PendingInteraction;
  }

  return obj as unknown as PendingInteraction;
}

export function dehydrateGameState(state: GameState): string {
  const compact = {
    ...state,
    blightCard: { id: state.blightCard.id },
    fearDeck: state.fearDeck.map((c) => ({ id: c.id })),
    earnedFearCards: state.earnedFearCards.map((c) => ({ id: c.id })),
    eventDeck: state.eventDeck.map((c) => ({ id: c.id })),
    eventDiscard: state.eventDiscard.map((c) => ({ id: c.id })),
  };
  return JSON.stringify(compact);
}

export function hydrateGameState(rawJson: string): GameState | null {
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || !Array.isArray(parsed.lands) || !Array.isArray(parsed.spirits)) {
      return null;
    }

    const blightId = parsed.blightCard?.id;
    const blightCard = BLIGHT_CARDS.find((b) => b.id === blightId) ?? BLIGHT_CARDS[0];

    const mapFear = (arr: unknown) =>
      Array.isArray(arr)
        ? arr
            .map((x: { id?: string }) => FEAR_CARDS.find((c) => c.id === x?.id))
            .filter((c): c is NonNullable<typeof c> => Boolean(c))
        : [];

    const mapEvent = (arr: unknown) =>
      Array.isArray(arr)
        ? arr
            .map((x: { id?: string }) => EVENT_CARDS.find((c) => c.id === x?.id))
            .filter((c): c is NonNullable<typeof c> => Boolean(c))
        : [];

    const activeIdx = Math.min(
      Math.max(0, Number(parsed.activeSpiritIndex) || 0),
      parsed.spirits.length - 1
    );

    return {
      ...parsed,
      adversaryId: parsed.adversaryId ?? 'none',
      adversaryLevel: parsed.adversaryLevel ?? 0,
      difficulty: parsed.difficulty ?? 0,
      blightCard,
      fearDeck: mapFear(parsed.fearDeck),
      earnedFearCards: mapFear(parsed.earnedFearCards),
      eventDeck: mapEvent(parsed.eventDeck),
      eventDiscard: mapEvent(parsed.eventDiscard),
      pendingInteraction: rehydratePendingInteraction(parsed.pendingInteraction),
      activeSpiritIndex: activeIdx,
      spirit: parsed.spirits[activeIdx],
    } as GameState;
  } catch {
    return null;
  }
}

export function saveGameState(state: GameState): void {
  if (typeof localStorage === 'undefined') return;
  try {
    if (state.phase === 'game_over') {
      localStorage.removeItem(SAVE_KEY);
      return;
    }
    const payload = {
      savedAt: Date.now(),
      data: JSON.parse(dehydrateGameState(state)),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    /* 용량 초과 등 무시 */
  }
}

export function loadSavedGame(): { state: GameState; summary: SavedGameSummary } | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const hydrated = hydrateGameState(JSON.stringify(parsed.data));
    if (!hydrated || hydrated.phase === 'game_over') return null;
    return {
      state: hydrated,
      summary: {
        savedAt: parsed.savedAt ?? Date.now(),
        turn: hydrated.turn,
        spiritIds: hydrated.spirits.map((s) => s.id),
        boardIds: hydrated.boardIds,
        adversaryId: hydrated.adversaryId,
        adversaryLevel: hydrated.adversaryLevel,
      },
    };
  } catch {
    return null;
  }
}

export function clearSavedGame(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* 무시 */
  }
}

export function loadGameRecords(): GameRecordsSummary {
  if (typeof localStorage === 'undefined') return { wins: 0, losses: 0, history: [] };
  try {
    const raw = localStorage.getItem(RECORDS_KEY);
    if (!raw) return { wins: 0, losses: 0, history: [] };
    const parsed = JSON.parse(raw);
    return {
      wins: Number(parsed.wins) || 0,
      losses: Number(parsed.losses) || 0,
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return { wins: 0, losses: 0, history: [] };
  }
}

export function recordGameResult(state: GameState): GameRecordsSummary {
  const prev = loadGameRecords();
  if (state.phase !== 'game_over' || state.gameResult.status === 'playing') return prev;
  const status = state.gameResult.status;
  const entry: GameRecordEntry = {
    timestamp: Date.now(),
    status,
    turn: state.turn,
    spiritIds: state.spirits.map((s) => s.id),
    boardIds: state.boardIds,
    adversaryId: state.adversaryId,
    adversaryLevel: state.adversaryLevel,
    difficulty: state.difficulty,
    reason: state.gameResult.reason,
  };
  const next: GameRecordsSummary = {
    wins: prev.wins + (status === 'victory' ? 1 : 0),
    losses: prev.losses + (status === 'defeat' ? 1 : 0),
    history: [entry, ...prev.history].slice(0, 50),
  };
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(RECORDS_KEY, JSON.stringify(next));
    } catch {
      /* 무시 */
    }
  }
  return next;
}
