import type { PackSpec, PackTypeId } from '../types/cards';

export type PackCatalogCategoryId =
  | 'event'
  | 'base'
  | 'games'
  | 'novels'
  | 'creators'
  | 'cards';

export type PackCatalogFilterId = 'all' | PackCatalogCategoryId;

export interface PackCatalogTabDef {
  id: PackCatalogFilterId;
  label: string;
  colSpan?: 1 | 2;
}

export interface PackCatalogGroupDef {
  id: PackCatalogCategoryId;
  code: string;
  title: string;
}

export const PACK_CATALOG_GROUPS: readonly PackCatalogGroupDef[] = [
  { id: 'event', code: '01', title: 'Evento de Temporada' },
  { id: 'base', code: '02', title: 'Colección Base' },
  { id: 'games', code: '03', title: 'Videojuegos' },
  { id: 'novels', code: '04', title: 'Anime y Novelas' },
  { id: 'creators', code: '05', title: 'VTubers y Música' },
  { id: 'cards', code: '06', title: 'TCG y Cartas' },
] as const;

export const PACK_CATALOG_TABS: readonly PackCatalogTabDef[] = [
  { id: 'all', label: 'Todos' },
  { id: 'base', label: 'Base' },
  { id: 'games', label: 'Juegos' },
  { id: 'event', label: 'Evento' },
  { id: 'cards', label: 'Cartas' },
  { id: 'novels', label: 'Anime/VN' },
  { id: 'creators', label: 'VTubers y Música', colSpan: 2 },
] as const;

const PACK_CATEGORY_MAP: Record<PackTypeId, PackCatalogCategoryId> = {
  standard: 'base',
  collector: 'base',
  matematicas: 'base',
  aegis: 'games',
  hsr: 'games',
  warframe: 'games',
  ddlc: 'novels',
  'ace-attorney': 'novels',
  umamusume: 'novels',
  'fate-ubw': 'novels',
  jigokuraku: 'novels',
  vtubers: 'creators',
  ado: 'creators',
  pokemon: 'cards',
  balatro: 'cards',
  navideno: 'event',
  'navideno-poke-balatro': 'event',
};

export function getPackCatalogCategory(packId: PackTypeId): PackCatalogCategoryId {
  return PACK_CATEGORY_MAP[packId] ?? 'base';
}

export interface PackCatalogGroup {
  id: PackCatalogCategoryId;
  code: string;
  title: string;
  packs: PackSpec[];
}

export function buildPackCatalogGroups(
  allPacks: readonly PackSpec[],
  filter: PackCatalogFilterId
): PackCatalogGroup[] {
  const buckets = new Map<PackCatalogCategoryId, PackSpec[]>();
  for (const group of PACK_CATALOG_GROUPS) {
    buckets.set(group.id, []);
  }
  for (const pack of allPacks) {
    const cat = getPackCatalogCategory(pack.id);
    const list = buckets.get(cat);
    if (list) list.push(pack);
  }

  return PACK_CATALOG_GROUPS.filter((group) => filter === 'all' || group.id === filter)
    .map((group) => ({
      ...group,
      packs: buckets.get(group.id) ?? [],
    }))
    .filter((group) => group.packs.length > 0);
}
