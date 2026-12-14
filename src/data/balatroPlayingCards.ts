import type { Rank, Suit } from './daglatroCatalog';

const RAW_CARD_ASSETS = import.meta.glob('../assets/images/balatro-cards/*.png', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

const CARD_BY_FILENAME: Record<string, string> = {};
for (const [assetPath, url] of Object.entries(RAW_CARD_ASSETS)) {
  const slashIdx = assetPath.lastIndexOf('/');
  const fileName = slashIdx >= 0 ? assetPath.slice(slashIdx + 1) : assetPath;
  CARD_BY_FILENAME[fileName] = url;
}

const RANK_FILE_NAME: Record<Rank, string> = {
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: '10',
  11: 'Jack',
  12: 'Queen',
  13: 'King',
  14: 'Ace',
};

export const BALATRO_CARD_BACK_URL: string = CARD_BY_FILENAME['Red_Deck.png'] ?? '';

export const BALATRO_PLAYING_CARD_URLS: Record<Suit, Record<Rank, string>> = {
  Spades: Object.fromEntries(
    (Object.keys(RANK_FILE_NAME) as unknown as Rank[]).map((rank) => [
      rank,
      CARD_BY_FILENAME[`${RANK_FILE_NAME[rank]}_of_Spades.png`] ?? '',
    ])
  ) as Record<Rank, string>,
  Hearts: Object.fromEntries(
    (Object.keys(RANK_FILE_NAME) as unknown as Rank[]).map((rank) => [
      rank,
      CARD_BY_FILENAME[`${RANK_FILE_NAME[rank]}_of_Hearts.png`] ?? '',
    ])
  ) as Record<Rank, string>,
  Clubs: Object.fromEntries(
    (Object.keys(RANK_FILE_NAME) as unknown as Rank[]).map((rank) => [
      rank,
      CARD_BY_FILENAME[`${RANK_FILE_NAME[rank]}_of_Clubs.png`] ?? '',
    ])
  ) as Record<Rank, string>,
  Diamonds: Object.fromEntries(
    (Object.keys(RANK_FILE_NAME) as unknown as Rank[]).map((rank) => [
      rank,
      CARD_BY_FILENAME[`${RANK_FILE_NAME[rank]}_of_Diamonds.png`] ?? '',
    ])
  ) as Record<Rank, string>,
};

export function getPlayingCardImageUrl(suit: Suit, rank: Rank): string {
  return BALATRO_PLAYING_CARD_URLS[suit]?.[rank] ?? '';
}
