export interface XmasRadioTrack {
  id: string;
  title: string;
  artist: string;
  videoId: string;
  backupVideoId?: string;
  accentHex: string;
  secondaryHex: string;
}

export interface RectBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Dec 25 XMAS RADIO playlist:
 * - First 6 tracks preserve the exact BOTTOM-to-TOP order from the user's screenshot.
 * - Followed by Last Christmas (Wham!) and iconic holiday classics.
 */
export const XMAS_RADIO_PLAYLIST: readonly XmasRadioTrack[] = [
  {
    id: 'wonderful-time',
    title: "It's the Most Wonderful Time of the Year",
    artist: 'Andy Williams',
    videoId: 'xOA9MmWihro',
    backupVideoId: 'qDes0bbqXr8',
    accentHex: '#DC2626',
    secondaryHex: '#FDE047',
  },
  {
    id: 'beginning-to-look',
    title: "It's Beginning to Look a Lot Like Christmas",
    artist: 'Michael Bublé',
    videoId: 'QJ5DOWPGxwg',
    backupVideoId: '0bhsXykXxfg',
    accentHex: '#0EA5E9',
    secondaryHex: '#E0F2FE',
  },
  {
    id: 'rockin-around',
    title: "Rockin' Around The Christmas Tree",
    artist: 'Brenda Lee',
    videoId: 'TFsZy9t-qDc',
    accentHex: '#059669',
    secondaryHex: '#FB7185',
  },
  {
    id: 'let-it-snow',
    title: 'Let It Snow! Let It Snow! Let It Snow!',
    artist: 'Dean Martin',
    videoId: 'Rnil5LyK_B0',
    accentHex: '#38BDF8',
    secondaryHex: '#F8FAFC',
  },
  {
    id: 'santa-claus-coming',
    title: 'Santa Claus Is Coming To Town',
    artist: 'Frank Sinatra',
    videoId: '8Q94C9FRRpM',
    backupVideoId: 'LjHcZ7e3XVA',
    accentHex: '#BE123C',
    secondaryHex: '#F59E0B',
  },
  {
    id: 'jingle-bell-rock',
    title: 'Jingle Bell Rock',
    artist: 'Bobby Helms',
    videoId: 'Z0ajuTaHBtM',
    backupVideoId: 'ZnDmmiiFSUU',
    accentHex: '#EF4444',
    secondaryHex: '#34D399',
  },
  {
    id: 'last-christmas',
    title: 'Last Christmas',
    artist: 'Wham!',
    videoId: 'E8gmARGvPlI',
    backupVideoId: 'zRwbMRN6Wf0',
    accentHex: '#E11D48',
    secondaryHex: '#FFFFFF',
  },
  {
    id: 'all-i-want-for-christmas',
    title: 'All I Want for Christmas Is You',
    artist: 'Mariah Carey',
    videoId: 'yXQViqx6GMY',
    backupVideoId: 'aAkMkVFwAoo',
    accentHex: '#F43F5E',
    secondaryHex: '#FDE047',
  },
  {
    id: 'feliz-navidad',
    title: 'Feliz Navidad',
    artist: 'José Feliciano',
    videoId: 'N8NcQzMQN_U',
    accentHex: '#F59E0B',
    secondaryHex: '#EF4444',
  },
  {
    id: 'white-christmas',
    title: 'White Christmas',
    artist: 'Bing Crosby',
    videoId: 'v5ryZdpEHqM',
    backupVideoId: 'IOkyBqGw2Wg',
    accentHex: '#E2E8F0',
    secondaryHex: '#7DD3FC',
  },
  {
    id: 'sleigh-ride',
    title: 'Sleigh Ride',
    artist: 'The Ronettes',
    videoId: 'DkXIJe8CaIc',
    accentHex: '#10B981',
    secondaryHex: '#FDE68A',
  },
  {
    id: 'have-yourself-merry',
    title: 'Have Yourself a Merry Little Christmas',
    artist: 'Frank Sinatra',
    videoId: '-tJtsKngXJU',
    accentHex: '#D97706',
    secondaryHex: '#FEF3C7',
  },
  {
    id: 'underneath-the-tree',
    title: 'Underneath the Tree',
    artist: 'Kelly Clarkson',
    videoId: 'EM2Fnp_qnE8',
    accentHex: '#16A34A',
    secondaryHex: '#FB7185',
  },
  {
    id: 'holly-jolly-christmas',
    title: 'A Holly Jolly Christmas',
    artist: 'Michael Bublé',
    videoId: 'Dkq3LD-4pmM',
    accentHex: '#22C55E',
    secondaryHex: '#FACC15',
  },
] as const;

export function getNextTrackIndex(currentIndex: number, length = XMAS_RADIO_PLAYLIST.length): number {
  if (length <= 0) return 0;
  return ((currentIndex + 1) % length + length) % length;
}

export function getPrevTrackIndex(currentIndex: number, length = XMAS_RADIO_PLAYLIST.length): number {
  if (length <= 0) return 0;
  return ((currentIndex - 1) % length + length) % length;
}

/**
 * Picks a random track index different from `currentIndex` whenever `length > 1`.
 */
export function getRandomTrackIndex(
  currentIndex: number,
  length = XMAS_RADIO_PLAYLIST.length,
  randomFn: () => number = Math.random
): number {
  if (length <= 1) return 0;
  const normalizedCurrent = ((Math.trunc(currentIndex) % length) + length) % length;
  const raw = Math.max(0, Math.min(0.999999999, randomFn()));
  const offset = 1 + Math.floor(raw * (length - 1));
  return (normalizedCurrent + offset) % length;
}

export function formatTrackTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function distanceToRect(px: number, py: number, rect: RectBounds): number {
  const dx = px < rect.left ? rect.left - px : px > rect.right ? px - rect.right : 0;
  const dy = py < rect.top ? rect.top - py : py > rect.bottom ? py - rect.bottom : 0;
  return Math.hypot(dx, dy);
}

/**
 * Returns true ONLY when the pointer has moved strictly further than `marginPx`
 * away from EVERY supplied bounding rect (trigger button + player popover).
 */
export function isPointerFarFromRects(
  px: number,
  py: number,
  rects: readonly (RectBounds | null | undefined)[],
  marginPx = 96
): boolean {
  let hasRect = false;
  let minDistance = Infinity;
  for (const rect of rects) {
    if (!rect) continue;
    hasRect = true;
    const dist = distanceToRect(px, py, rect);
    if (dist < minDistance) {
      minDistance = dist;
    }
  }
  if (!hasRect) return true;
  return minDistance > marginPx;
}
