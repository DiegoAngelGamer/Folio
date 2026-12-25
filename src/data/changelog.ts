import { ALL_COLLECTIBLE_CARDS } from './catalog';

export interface VersionChangeItem {
  category: 'Serie' | 'Carta' | 'Social' | 'Jugabilidad' | 'Sistema';
  text: string;
}

export type VersionBackdropTone = 'sapphire' | 'crimson' | 'aurora';

export interface VersionEntry {
  version: string;
  shortLabel: string;
  date: string;
  title: string;
  summary: string;
  featuredCardIds: string[];
  backdropUrl: string;
  backdropTone: VersionBackdropTone;
  changes: VersionChangeItem[];
}

export const VERSION_BACKDROP_V271_URL =
  'https://safebooru.org/images/611/1b0401748f345e5e4510f0ca99b359f7e9ab5c7c.jpg';
export const VERSION_BACKDROP_V27_URL =
  'https://safebooru.org/images/3859/e1745dcd50882a41d9e104d08a4a396efb8d2d6a.jpg';
export const VERSION_BACKDROP_V262_URL =
  'https://safebooru.org/images/1634/4338ed108c70605a5cc0ca66a47912795e78940b.jpg';
export const VERSION_BACKDROP_V25_URL =
  'https://safebooru.org/images/46/3b3985e20698350429e0cfedf69dc79ba191a2d1.jpg';
export const VERSION_BACKDROP_LEGACY_URL =
  'https://safebooru.org/images/1921/9965b90ccf5ca8f455fae7a6f10979c16491fa58.jpg';

export const LAST_SEEN_VERSION_STORAGE_KEY = 'folio.lastSeenVersion';

export const FOLIO_CHANGELOG: readonly VersionEntry[] = [
  {
    version: 'v2.7.1',
    shortLabel: 'v2.7.1',
    date: '25 dic 2026',
    title: 'Especial de Navidad, XMAS RADIO y Fluidez Total',
    summary:
      '¡Feliz Navidad! Celebramos el 25 de diciembre con regalo especial de Miku y Teto en acabado Festivo (Especial), pantalla de título transformada, XMAS RADIO ampliada con modo aleatorio, inspector 360 rediseñado a pantalla completa y una gran optimización de carga y rendimiento.',
    featuredCardIds: ['esp-miku-teto-navidad'],
    backdropUrl: VERSION_BACKDROP_V271_URL,
    backdropTone: 'aurora',
    changes: [
      {
        category: 'Carta',
        text: 'Aviso navideño con efecto sonoro el 25 de diciembre y carta especial de Hatsune Miku y Kasane Teto con variante exclusiva Festivo (Especial) metalizada en rojo y verde, marco de caramelo y sombrerito de Papá Noel.',
      },
      {
        category: 'Sistema',
        text: 'Transformación especial de la pantalla de título por el día de Navidad y nuevo botón XMAS RADIO brillante con reproductor desplegable, 14 clásicos (incluyendo Last Christmas de Wham!) y modo aleatorio con historial.',
      },
      {
        category: 'Jugabilidad',
        text: 'El inspector 360 se llena de magia en cartas de Navidad 2026 con escenario animado de nieve, guirnaldas y fuegos artificiales según el acabado.',
      },
      {
        category: 'Sistema',
        text: 'Visor 360 expandido a todo el marco también fuera de pantalla completa, barras de controles semitransparentes, barra superior rediseñada, lupa precisa al hacer zoom o desplazar, círculos rotatorios centrados y tecla H / botón Ocultar para esconder la interfaz en pantalla completa.',
      },
      {
        category: 'Sistema',
        text: 'Optimización profunda de carga, caché y gestión WebGL (peticiones concurrentes, liberación de contextos y guardado diferido) para navegar y abrir cartas con total fluidez sin perder calidad visual.',
      },
    ],
  },
  {
    version: 'v2.7.0',
    shortLabel: 'v2.7',
    date: '24 dic 2026',
    title: "Hell's Paradise y Nuevos Filtros",
    summary:
      "Llega la colección completa de Hell's Paradise (Jigokuraku), el nuevo sistema de Sellos de Amistad con Sellado de cartas en Fusión, Corazones de Amistad renovado con 3 acabados exclusivos nuevos y el nuevo menú de filtrado y ordenación en Colección.",
    featuredCardIds: ['hsr-the-herta', 'jigo-gabimaru-e', 'jigo-sagiri'],
    backdropUrl: VERSION_BACKDROP_V27_URL,
    backdropTone: 'aurora',
    changes: [
      {
        category: 'Serie',
        text: "Nueva serie Hell's Paradise / Jigokuraku (21 cartas) con su propio sobre dedicado, subcategoría de la familia Yamada Asaemon (incluyendo a Sagiri y Tensa) y todos los Inmortales de Shinsenkyo.",
      },
      {
        category: 'Social',
        text: 'Rediseñado el acabado Corazones de Amistad con corazones 3D en paralaje, bisel de oro rosa y pulso luminoso; se añaden 3 acabados exclusivos de misiones de amistad (Lazo Carmesí, Brisa de Pétalos y Vínculo Estelar). Ahora las misiones entregan Sellos y Fusión estrena «Sellado de cartas» (con su propia ayuda) para estampar la carta y sustituir su acabado previo en directo con ondas luminosas.',
      },
      {
        category: 'Carta',
        text: 'Nueva variante Gabimaru (E) con efecto Termocrómico y arte actualizado para Tensa, Gabimaru, Shion, Mei, Nurugai y Fuchi.',
      },
      {
        category: 'Sistema',
        text: 'Colección estrena menú de filtrado en pestañas desplegables de varias columnas (Serie, Rareza y Acabado) con selección múltiple, Lenticular siempre primero y casilla «No mostrar acabados de evento».',
      },
      {
        category: 'Social',
        text: 'Corregido el orden de los mensajes del chat entre jugadores cuando había desfase horario o mensajes en el mismo instante.',
      },
      {
        category: 'Jugabilidad',
        text: 'Reducida fuertemente la probabilidad de aparición del token al abrir sobres.',
      },
      {
        category: 'Sistema',
        text: 'Botón «Ver fondo» disponible en el menú de versión para admirar la ilustración completa de cada etapa sin recortes.',
      },
    ],
  },
  {
    version: 'v2.6.2',
    shortLabel: 'v2.6.2',
    date: '23 dic 2026',
    title: 'Red Social, Sobres Compartidos y Filtros',
    summary:
      'Descubre amigos de amigos en Recomendados, reacciona con emojis en el chat, mira qué cartas le han salido a tu amigo al abrir tu sobre diario y filtra directamente Fate: UBW, VTubers y Matemáticas.',
    featuredCardIds: ['ddlc-yuri', 'ddlc-yuri-e'],
    backdropUrl: VERSION_BACKDROP_V262_URL,
    backdropTone: 'aurora',
    changes: [
      {
        category: 'Social',
        text: 'Recomendados ahora incluye amigos de tus amigos; puedes activar o desactivar tu visibilidad en esa red desde Ajustes.',
      },
      {
        category: 'Social',
        text: 'Reacciona con emojis a cualquier mensaje del chat o haz doble clic sobre la burbuja para lanzar un ❤️ directo.',
      },
      {
        category: 'Social',
        text: 'Cuando tu amigo abre tu sobre diario, la ventanita del regalo en el chat muestra las 3 cartas exactas que le tocaron.',
      },
      {
        category: 'Sistema',
        text: 'Corregidos los filtros de Colección y Mesa de Intercambio para incluir directamente Fate: UBW, VTubers y Matemáticas.',
      },
    ],
  },
  {
    version: 'v2.6.1',
    shortLabel: 'v2.6.1',
    date: '23 dic 2026',
    title: 'Vivarium Prodigiosa y Arte Único',
    summary:
      'Vivarium asciende a edición Prodigiosa lenticular con fanart específico en ambos giros y 26 canciones de Ado estrenan arte propio.',
    featuredCardIds: ['prod-ado-vivarium', 'ado-cover-charles'],
    backdropUrl: VERSION_BACKDROP_V25_URL,
    backdropTone: 'sapphire',
    changes: [
      {
        category: 'Carta',
        text: 'Vivarium ahora es Prodigiosa lenticular (PRD-14) con su portada oficial al centro y dos artes alternativos de Vivarium al inclinar la carta.',
      },
      {
        category: 'Serie',
        text: 'Las 7 pistas restantes de Kyōgen (Freedom, Fireworks, Domestic de Violence, Lucky Bruto, KokoroToIuNaNoFukakai, Motherland y Kagakushu) estrenan arte individual.',
      },
      {
        category: 'Serie',
        text: 'Uta no Uta (ADO-30 a ADO-34), Zanmu (Nukegara y 0) y las 12 canciones de Utattemita 1 y 2 abandonan las portadas repetidas de álbum.',
      },
    ],
  },
  {
    version: 'v2.6.0',
    shortLabel: 'v2.6',
    date: '23 dic 2026',
    title: 'Discografía de Ado',
    summary:
      'La serie de Ado crece de 12 a 90 cartas con portadas oficiales organizadas por álbumes, singles y covers.',
    featuredCardIds: ['ado-single-vivarium', 'ado-cover-charles'],
    backdropUrl: VERSION_BACKDROP_V25_URL,
    backdropTone: 'sapphire',
    changes: [
      {
        category: 'Serie',
        text: 'Seis nuevas subcategorías: Kyōgen, Uta no Uta, Zanmu, Singles y Era Reciente, Utattemita y Charles y Covers Icónicos.',
      },
      {
        category: 'Carta',
        text: 'Vivarium llega como carta lenticular normal con transición de Kigeki al Estadio Nacional en Shinzou.',
      },
      {
        category: 'Carta',
        text: 'Charles encabeza los covers icónicos en edición especial Starlight con cita propia y créditos a Balloon y Tatsuya Kitani.',
      },
      {
        category: 'Sistema',
        text: 'Carga directa y rápida de portadas oficiales en alta resolución, nuevas recompensas de álbum y logro actualizado a 90 cartas.',
      },
    ],
  },
  {
    version: 'v2.5.0',
    shortLabel: 'v2.5',
    date: '22 dic 2026',
    title: 'Amigos recomendados y conexión',
    summary:
      'Mejora en el descubrimiento de amigos para detectar jugadores que ya te habían añadido.',
    featuredCardIds: ['ado-patient-a'],
    backdropUrl: VERSION_BACKDROP_V25_URL,
    backdropTone: 'sapphire',
    changes: [
      {
        category: 'Social',
        text: 'Recuperación automática de amistades existentes en la pestaña Recomendados.',
      },
      {
        category: 'Social',
        text: 'Botón de actualización manual e hidratación automática de perfiles e insignias.',
      },
      {
        category: 'Sistema',
        text: 'Sincronización más limpia de invitaciones, regalos y mensajes entre dispositivos.',
      },
    ],
  },
  {
    version: 'v2.4.0',
    shortLabel: 'v2.4',
    date: '21 dic 2026',
    title: 'Fate: Unlimited Blade Works',
    summary:
      'Nueva serie de Fate: UBW con Jokers legendarios, sinergias completas en DAGlatro y balance de cartas en llamas.',
    featuredCardIds: ['prod-ubw-clash', 'ubw-rin'],
    backdropUrl: VERSION_BACKDROP_LEGACY_URL,
    backdropTone: 'crimson',
    changes: [
      {
        category: 'Serie',
        text: 'Masters, Servants y Fantasmas Nobles disponibles en su propio sobre dedicado.',
      },
      {
        category: 'Jugabilidad',
        text: 'Jokers de Fate: UBW integrados y probados en sinergias con descripciones e insignias.',
      },
      {
        category: 'Jugabilidad',
        text: 'Rebalance de cartas en llamas y nueva carta prodigiosa lenticular.',
      },
    ],
  },
];

export const FOLIO_CURRENT_VERSION: string = FOLIO_CHANGELOG[0].version;

/**
 * Computes a stable signature combining the latest declared version and the
 * collectible card count so adding new cards OR bumping the version automatically
 * lights up the VERSIÓN button in gold until the player opens the changelog.
 */
export function getCurrentUpdateToken(
  version: string = FOLIO_CURRENT_VERSION,
  catalogCount: number = ALL_COLLECTIBLE_CARDS.length
): string {
  return `${version}:${catalogCount}`;
}

export function readLastSeenUpdateToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(LAST_SEEN_VERSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function hasUnseenVersionUpdate(
  seenToken: string | null,
  currentToken: string = getCurrentUpdateToken()
): boolean {
  return seenToken !== currentToken;
}

export function markCurrentVersionSeen(
  currentToken: string = getCurrentUpdateToken()
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAST_SEEN_VERSION_STORAGE_KEY, currentToken);
  } catch {
    // Ignore storage quota or private browsing errors
  }
}
