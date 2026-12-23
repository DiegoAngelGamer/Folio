import type { CollectorState } from '../types/cards';
import { isDaglatroUnlocked } from './gameLogic';
import { isPokemonArenaUnlocked } from './pokemonArenaLogic';

export interface FeatureUnlockSpec {
  id: string;
  label: string;
  isUnlocked: (state: CollectorState) => boolean;
}

/**
 * Central registry of unlockable studio features that trigger the
 * full-screen padlock-to-black + ASMR snap + wave distortion celebration
 * the first time the player unlocks them and returns to a free state.
 *
 * To add future unlockable features, append an entry here.
 */
export const FEATURE_UNLOCK_REGISTRY: readonly FeatureUnlockSpec[] = [
  {
    id: 'pokemon-arena',
    label: 'Arena PKM',
    isUnlocked: (state) => isPokemonArenaUnlocked(state.cards),
  },
  {
    id: 'daglatro',
    label: 'DAGlatro',
    isUnlocked: (state) => isDaglatroUnlocked(state),
  },
];

export interface PlayerIdleContext {
  entered: boolean;
  isPackOpening: boolean;
  isJimboOpen: boolean;
  hasInspectingCard: boolean;
  wildcardOpen: boolean;
  creditsOpen: boolean;
  versionOpen?: boolean;
  saveLoadOpen: boolean;
  hasActiveHelpSection: boolean;
  isTutorialFullscreen: boolean;
  isDaglatroMusicPromptPending: boolean;
}

export function isPlayerFreeForUnlock(ctx: PlayerIdleContext): boolean {
  return (
    ctx.entered &&
    !ctx.isPackOpening &&
    !ctx.isJimboOpen &&
    !ctx.hasInspectingCard &&
    !ctx.wildcardOpen &&
    !ctx.creditsOpen &&
    !ctx.versionOpen &&
    !ctx.saveLoadOpen &&
    !ctx.hasActiveHelpSection &&
    !ctx.isTutorialFullscreen &&
    !ctx.isDaglatroMusicPromptPending
  );
}

export function getPendingFeatureUnlocks(
  state: CollectorState,
  registry: readonly FeatureUnlockSpec[] = FEATURE_UNLOCK_REGISTRY
): FeatureUnlockSpec[] {
  const seen = new Set(state.seenFeatureUnlocks ?? []);
  return registry.filter((spec) => !seen.has(spec.id) && spec.isUnlocked(state));
}

export function markFeatureUnlockSeen(
  state: CollectorState,
  featureId: string
): CollectorState {
  const existing = state.seenFeatureUnlocks ?? [];
  if (existing.includes(featureId)) return state;
  return {
    ...state,
    seenFeatureUnlocks: [...existing, featureId],
  };
}
