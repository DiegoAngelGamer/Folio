import type { RarityTier } from '../types/cards';

export type BalatroCardSoundKey =
  | 'negative'
  | 'holo1'
  | 'polychrome1'
  | 'foil1'
  | 'foil2'
  | 'generic1';

export type JimboSpeechClipKind = 'sonido' | 'voice';

export const JIMBO_SPEECH_URLS: Record<JimboSpeechClipKind, string> = {
  sonido: 'https://www.myinstants.com/media/sounds/balatro-sonido.mp3',
  voice: 'https://www.myinstants.com/media/sounds/jimbo-voice-balatro.mp3',
};

/**
 * Balatro pack card-reveal sound hierarchy (strictly best -> worst):
 * 1. Negative (Mítica)
 * 2. Holographic (Ultra Rara)
 * 3. Polychrome (Rara)
 * 4. Foil 1 / 2 (Especial)
 * 5. Generic (Estándar)
 */
export function getBalatroRevealSoundKey(
  tier: RarityTier,
  foilAlt = false
): BalatroCardSoundKey {
  switch (tier) {
    case 'Mítica':
      return 'negative';
    case 'Ultra Rara':
      return 'holo1';
    case 'Rara':
      return 'polychrome1';
    case 'Especial':
      return foilAlt ? 'foil2' : 'foil1';
    case 'Estándar':
    default:
      return 'generic1';
  }
}

export type UmamusumeCardSoundKey = 'umacard' | 'umarare';

/**
 * Umamusume card-reveal sound hierarchy:
 * - 'umarare' for rare+ finishes ('Rara' | 'Ultra Rara' | 'Mítica')
 * - 'umacard' for lower finishes ('Estándar' | 'Especial')
 */
export function getUmamusumeRevealSoundKey(tier: RarityTier): UmamusumeCardSoundKey {
  if (tier === 'Rara' || tier === 'Ultra Rara' || tier === 'Mítica') {
    return 'umarare';
  }
  return 'umacard';
}

export function getJimboLineAudioKind(lineIndex: number): JimboSpeechClipKind {
  return Math.max(0, Math.floor(lineIndex)) % 2 === 0 ? 'sonido' : 'voice';
}
