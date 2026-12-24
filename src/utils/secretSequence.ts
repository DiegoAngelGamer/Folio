export const SECRET_PRESENTATION_SEQUENCE = 'aigis';

/**
 * Feeds a single KeyboardEvent key into a rolling lowercase alphabetic buffer.
 * Spaces are ignored so both "aigis" and "a i g i s" match cleanly.
 */
export function advanceSecretKeyBuffer(
  currentBuffer: string,
  key: string,
  targetSequence: string = SECRET_PRESENTATION_SEQUENCE
): { nextBuffer: string; matched: boolean } {
  if (key === ' ') {
    return { nextBuffer: currentBuffer, matched: false };
  }
  if (!/^[a-z]$/i.test(key)) {
    return { nextBuffer: '', matched: false };
  }
  const next = (currentBuffer + key.toLowerCase()).slice(-targetSequence.length);
  if (next === targetSequence) {
    return { nextBuffer: '', matched: true };
  }
  return { nextBuffer: next, matched: false };
}
