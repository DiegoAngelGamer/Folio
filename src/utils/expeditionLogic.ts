import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { CardDefinition, OwnedCardInstance } from '../types/cards';

export type ExpeditionDifficulty = 'Reconocimiento' | 'Estándar' | 'Alto Riesgo' | 'Operación Élite';

export interface ExpeditionMapNode {
  id: string;
  label: string;
  x: number;
  y: number;
}

export interface SquadCardEntry {
  instance: OwnedCardInstance;
  def: CardDefinition;
}

export interface ExpeditionMissionRule {
  id: string;
  label: string;
  check: (squad: SquadCardEntry[]) => boolean;
}

export interface ExpeditionMissionDef {
  id: string;
  code: string;
  title: string;
  sector: string;
  briefing: string;
  isFree: boolean;
  difficulty: ExpeditionDifficulty;
  durationSec: number;
  minSquad: 3 | 4;
  maxSquad: 4;
  baseRewardCoins: number;
  bonusPerCardCoins: number;
  routeNodes: ExpeditionMapNode[];
  rules: ExpeditionMissionRule[];
  isSecretExclusive?: boolean;
  unlockMinCompleted?: number;
  rewardCardId?: string;
}

export interface ActiveExpedition {
  missionId: string;
  cardInstanceIds: string[];
  startedAt: number;
  endsAt: number;
  rewardCoins: number;
}

export interface ExpeditionBoardState {
  missionIds: string[];
  expiresAt: number;
  activeExpedition: ActiveExpedition | null;
  completedCount: number;
}

export interface SquadValidationResult {
  valid: boolean;
  sizeOk: boolean;
  sizeMessage: string;
  ruleResults: Array<{
    id: string;
    label: string;
    passed: boolean;
  }>;
}

export interface ExpeditionTelemetryEntry {
  id: string;
  stepPercent: number;
  timestampOffsetSec: number;
  tag: 'INICIO' | 'RUTA' | 'ENLACE' | 'HALLAZGO' | 'RETORNO';
  message: string;
}

const BOARD_ROTATION_MS = 12 * 60 * 1000; // 12 minutes automatic rotation

export function isExpeditionEligibleDef(def: CardDefinition | undefined): def is CardDefinition {
  return Boolean(
    def &&
      def.series !== 'Archivo Base' &&
      def.series !== 'Pokémon' &&
      def.series !== 'Balatro'
  );
}

export function formatMissionDuration(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) return `${secs}s`;
  if (secs === 0) return `${mins}m`;
  return `${mins}m ${secs}s`;
}

export function formatTelemetryOffset(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `+${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const EXPEDITION_MISSION_POOL: ExpeditionMissionDef[] = [
  // ---- LIBRE (UNRESTRICTED) MISSIONS (1 is ALWAYS present on the 3-mission board) ----
  {
    id: 'free-perimeter',
    code: 'OP-L01',
    title: 'Patrulla de Perímetro',
    sector: 'Sector A-01 · Borde del Archivo',
    briefing: 'Reconocimiento rápido sin restricciones de serie ni acabado.',
    isFree: true,
    difficulty: 'Reconocimiento',
    durationSec: 120,
    minSquad: 3,
    maxSquad: 4,
    baseRewardCoins: 150,
    bonusPerCardCoins: 35,
    routeNodes: [
      { id: 'base', label: 'Base Folio', x: 14, y: 74 },
      { id: 'n1', label: 'Puesto Alfa', x: 38, y: 42 },
      { id: 'n2', label: 'Mirador Sur', x: 66, y: 58 },
      { id: 'n3', label: 'Baliza 01', x: 86, y: 26 },
    ],
    rules: [],
  },
  {
    id: 'free-convoy',
    code: 'OP-L02',
    title: 'Escolta de Convoy',
    sector: 'Corredor Central · Ruta Táctica',
    briefing: 'Despliegue abierto de medio recorrido para cualquier escuadrón operativo.',
    isFree: true,
    difficulty: 'Estándar',
    durationSec: 210,
    minSquad: 3,
    maxSquad: 4,
    baseRewardCoins: 230,
    bonusPerCardCoins: 45,
    routeNodes: [
      { id: 'base', label: 'Base Folio', x: 12, y: 30 },
      { id: 'n1', label: 'Puente Cero', x: 36, y: 66 },
      { id: 'n2', label: 'Nudo Ferroviario', x: 64, y: 32 },
      { id: 'n3', label: 'Depósito Este', x: 88, y: 68 },
    ],
    rules: [],
  },
  {
    id: 'free-deep-sweep',
    code: 'OP-L03',
    title: 'Incursión Zona Gris',
    sector: 'Sector K-09 · Cámara Profunda',
    briefing: 'Expedición larga de escuadrón completo (4 cartas) sin restricciones de origen.',
    isFree: true,
    difficulty: 'Alto Riesgo',
    durationSec: 360,
    minSquad: 4,
    maxSquad: 4,
    baseRewardCoins: 380,
    bonusPerCardCoins: 60,
    routeNodes: [
      { id: 'base', label: 'Base Folio', x: 14, y: 80 },
      { id: 'n1', label: 'Falla Norte', x: 32, y: 24 },
      { id: 'n2', label: 'Subestación K', x: 62, y: 70 },
      { id: 'n3', label: 'Núcleo Gris', x: 86, y: 22 },
    ],
    rules: [],
  },
  {
    id: 'free-night-relay',
    code: 'OP-L04',
    title: 'Relevo Nocturno',
    sector: 'Sector B-04 · Red de Repetidores',
    briefing: 'Misión libre equilibrada con retorno estable de suministros.',
    isFree: true,
    difficulty: 'Estándar',
    durationSec: 180,
    minSquad: 3,
    maxSquad: 4,
    baseRewardCoins: 195,
    bonusPerCardCoins: 40,
    routeNodes: [
      { id: 'base', label: 'Base Folio', x: 16, y: 50 },
      { id: 'n1', label: 'Antena Oeste', x: 42, y: 22 },
      { id: 'n2', label: 'Enlace Central', x: 66, y: 74 },
      { id: 'n3', label: 'Torre Umbra', x: 86, y: 46 },
    ],
    rules: [],
  },

  // ---- RESTRICTED TACTICAL MISSIONS ----
  {
    id: 'req-xb2',
    code: 'OP-X2',
    title: 'Ruta del Árbol del Mundo',
    sector: 'Mar de Nubes · Nivel Orbital',
    briefing: 'Requiere un enlace activo con la serie Xenoblade 2.',
    isFree: false,
    difficulty: 'Alto Riesgo',
    durationSec: 300,
    minSquad: 3,
    maxSquad: 4,
    baseRewardCoins: 340,
    bonusPerCardCoins: 55,
    routeNodes: [
      { id: 'base', label: 'Puerto Argentum', x: 12, y: 72 },
      { id: 'n1', label: 'Gormott', x: 38, y: 48 },
      { id: 'n2', label: 'Acantilados Morytha', x: 64, y: 66 },
      { id: 'n3', label: 'Elysium', x: 88, y: 20 },
    ],
    rules: [
      {
        id: 'has-xb2',
        label: 'Requiere al menos 1 carta de Xenoblade 2',
        check: (squad) => squad.some((e) => e.def.bookSeries === 'xenoblade-2'),
      },
    ],
  },
  {
    id: 'req-xb3',
    code: 'OP-X3',
    title: 'Sendero de Aionios',
    sector: 'Región de Cadensia · Fuerte',
    briefing: 'Requiere un enlace activo con la serie Xenoblade 3.',
    isFree: false,
    difficulty: 'Alto Riesgo',
    durationSec: 330,
    minSquad: 3,
    maxSquad: 4,
    baseRewardCoins: 360,
    bonusPerCardCoins: 55,
    routeNodes: [
      { id: 'base', label: 'Colonia 9', x: 14, y: 28 },
      { id: 'n1', label: 'Valle Pentelas', x: 40, y: 64 },
      { id: 'n2', label: 'Espada de Origen', x: 68, y: 36 },
      { id: 'n3', label: 'Origen', x: 88, y: 54 },
    ],
    rules: [
      {
        id: 'has-xb3',
        label: 'Requiere al menos 1 carta de Xenoblade 3',
        check: (squad) => squad.some((e) => e.def.bookSeries === 'xenoblade-3'),
      },
    ],
  },
  {
    id: 'req-ddlc',
    code: 'OP-DL',
    title: 'Bitácora del Club Literario',
    sector: 'Ala Este · Aula 2B',
    briefing: 'Requiere al menos una carta de Doki Doki Literature Club.',
    isFree: false,
    difficulty: 'Estándar',
    durationSec: 195,
    minSquad: 3,
    maxSquad: 4,
    baseRewardCoins: 245,
    bonusPerCardCoins: 45,
    routeNodes: [
      { id: 'base', label: 'Patio Central', x: 14, y: 66 },
      { id: 'n1', label: 'Pasillo 2F', x: 40, y: 34 },
      { id: 'n2', label: 'Sala del Club', x: 66, y: 52 },
      { id: 'n3', label: 'Archivo Oculto', x: 88, y: 26 },
    ],
    rules: [
      {
        id: 'has-ddlc',
        label: 'Requiere al menos 1 carta de DDLC',
        check: (squad) => squad.some((e) => e.def.bookSeries === 'ddlc'),
      },
    ],
  },
  {
    id: 'req-aa',
    code: 'OP-AA',
    title: 'Diligencia del Tribunal',
    sector: 'Distrito Judicial · Sala Nº 4',
    briefing: 'Requiere al menos una carta de la serie Ace Attorney.',
    isFree: false,
    difficulty: 'Estándar',
    durationSec: 225,
    minSquad: 3,
    maxSquad: 4,
    baseRewardCoins: 265,
    bonusPerCardCoins: 48,
    routeNodes: [
      { id: 'base', label: 'Agencia Wright', x: 14, y: 34 },
      { id: 'n1', label: 'Fiscalía', x: 40, y: 70 },
      { id: 'n2', label: 'Sala de Pruebas', x: 68, y: 30 },
      { id: 'n3', label: 'Estrado Supremo', x: 88, y: 62 },
    ],
    rules: [
      {
        id: 'has-aa',
        label: 'Requiere al menos 1 carta de Ace Attorney',
        check: (squad) => squad.some((e) => e.def.bookSeries === 'ace-attorney'),
      },
    ],
  },
  {
    id: 'req-cosmos',
    code: 'OP-CM',
    title: 'Cartografía Estelar',
    sector: 'Órbita Baja · Observatorio',
    briefing: 'Los sensores estelares exigen una lámina Cosmos Holo en el equipo.',
    isFree: false,
    difficulty: 'Operación Élite',
    durationSec: 420,
    minSquad: 3,
    maxSquad: 4,
    baseRewardCoins: 480,
    bonusPerCardCoins: 65,
    routeNodes: [
      { id: 'base', label: 'Plataforma Cero', x: 12, y: 74 },
      { id: 'n1', label: 'Cinturón Óptico', x: 36, y: 24 },
      { id: 'n2', label: 'Nébula Delta', x: 64, y: 58 },
      { id: 'n3', label: 'Zenit Astral', x: 88, y: 22 },
    ],
    rules: [
      {
        id: 'has-cosmos',
        label: 'Requiere al menos 1 carta Cosmos Holo',
        check: (squad) => squad.some((e) => e.instance.finishId === 'cosmos-holo'),
      },
    ],
  },
  {
    id: 'req-all-linen',
    code: 'OP-LN',
    title: 'Protocolo Tejido de Lino',
    sector: 'Taller Textil · Galería 07',
    briefing: 'Operación de camuflaje: todo el escuadrón debe ser de acabado Lino.',
    isFree: false,
    difficulty: 'Operación Élite',
    durationSec: 450,
    minSquad: 3,
    maxSquad: 4,
    baseRewardCoins: 520,
    bonusPerCardCoins: 70,
    routeNodes: [
      { id: 'base', label: 'Telar Base', x: 16, y: 42 },
      { id: 'n1', label: 'Bóveda Textil', x: 40, y: 70 },
      { id: 'n2', label: 'Pasarela Sur', x: 68, y: 28 },
      { id: 'n3', label: 'Cámara de Lino', x: 86, y: 54 },
    ],
    rules: [
      {
        id: 'all-linen',
        label: 'Todo el equipo debe tener acabado Lino',
        check: (squad) => squad.length > 0 && squad.every((e) => e.instance.finishId === 'linen'),
      },
    ],
  },
  {
    id: 'req-xb-alliance',
    code: 'OP-XA',
    title: 'Pacto de Alrest y Aionios',
    sector: 'Nexo Bitemporal · Sector IX',
    briefing: 'Operación conjunta que enlaza unidades de Xenoblade 2 y Xenoblade 3.',
    isFree: false,
    difficulty: 'Alto Riesgo',
    durationSec: 345,
    minSquad: 3,
    maxSquad: 4,
    baseRewardCoins: 390,
    bonusPerCardCoins: 60,
    routeNodes: [
      { id: 'base', label: 'Fuerte Argentum', x: 14, y: 70 },
      { id: 'n1', label: 'Puente Mor Ardain', x: 42, y: 38 },
      { id: 'n2', label: 'Falla de Cadensia', x: 66, y: 66 },
      { id: 'n3', label: 'Terminal Ouroboros', x: 88, y: 32 },
    ],
    rules: [
      {
        id: 'xb2-and-xb3',
        label: 'Requiere al menos 1 carta de Xenoblade 2 y 1 de Xenoblade 3',
        check: (squad) =>
          squad.some((e) => e.def.bookSeries === 'xenoblade-2') &&
          squad.some((e) => e.def.bookSeries === 'xenoblade-3'),
      },
    ],
  },
  {
    id: 'req-rare-plus',
    code: 'OP-RR',
    title: 'Escolta de Alta Refractoría',
    sector: 'Zona Prismática · Nivel 3',
    briefing: 'Se necesitan al menos 2 piezas de categoría Rara o superior.',
    isFree: false,
    difficulty: 'Alto Riesgo',
    durationSec: 315,
    minSquad: 3,
    maxSquad: 4,
    baseRewardCoins: 355,
    bonusPerCardCoins: 55,
    routeNodes: [
      { id: 'base', label: 'Acceso Prisma', x: 14, y: 32 },
      { id: 'n1', label: 'Espejo Norte', x: 38, y: 68 },
      { id: 'n2', label: 'Cruce Refráctil', x: 66, y: 24 },
      { id: 'n3', label: 'Sello Solar', x: 88, y: 60 },
    ],
    rules: [
      {
        id: 'two-rare-plus',
        label: 'Requiere al menos 2 cartas de categoría Rara o superior',
        check: (squad) =>
          squad.filter((e) => (FINISH_MAP[e.instance.finishId]?.order ?? 0) >= 9).length >= 2,
      },
    ],
  },
  {
    id: 'req-unique-finishes',
    code: 'OP-MX',
    title: 'Mosaico de 21 Acabados',
    sector: 'Laboratorio Óptico · Sector B',
    briefing: 'Cada carta desplegada debe aportar un acabado diferente sin repetir.',
    isFree: false,
    difficulty: 'Estándar',
    durationSec: 240,
    minSquad: 3,
    maxSquad: 4,
    baseRewardCoins: 280,
    bonusPerCardCoins: 50,
    routeNodes: [
      { id: 'base', label: 'Mesa de Corte', x: 12, y: 56 },
      { id: 'n1', label: 'Prensa UV', x: 38, y: 24 },
      { id: 'n2', label: 'Banco Láser', x: 66, y: 74 },
      { id: 'n3', label: 'Cámara Óptica', x: 88, y: 42 },
    ],
    rules: [
      {
        id: 'unique-finishes',
        label: 'Todos los acabados del escuadrón deben ser distintos',
        check: (squad) => new Set(squad.map((e) => e.instance.finishId)).size === squad.length,
      },
    ],
  },
  {
    id: 'req-multiseries',
    code: 'OP-AL',
    title: 'Alianza Multiserie',
    sector: 'Nexo Transdimensional',
    briefing: 'Combina fuerzas de al menos 2 series externas distintas.',
    isFree: false,
    difficulty: 'Reconocimiento',
    durationSec: 150,
    minSquad: 3,
    maxSquad: 4,
    baseRewardCoins: 185,
    bonusPerCardCoins: 40,
    routeNodes: [
      { id: 'base', label: 'Puerta Cero', x: 14, y: 62 },
      { id: 'n1', label: 'Nodo Mixto', x: 40, y: 28 },
      { id: 'n2', label: 'Puente Nexo', x: 68, y: 66 },
      { id: 'n3', label: 'Faro Central', x: 86, y: 30 },
    ],
    rules: [
      {
        id: 'two-series',
        label: 'Requiere al menos 2 series distintas en el equipo',
        check: (squad) => new Set(squad.map((e) => e.def.series)).size >= 2,
      },
    ],
  },
  {
    id: 'req-favorite-seal',
    code: 'OP-PR',
    title: 'Resonancia Predilecta',
    sector: 'Santuario del Sello ★',
    briefing: 'Incluye una carta obtenida con su acabado óptimo predilecto.',
    isFree: false,
    difficulty: 'Operación Élite',
    durationSec: 480,
    minSquad: 3,
    maxSquad: 4,
    baseRewardCoins: 540,
    bonusPerCardCoins: 75,
    routeNodes: [
      { id: 'base', label: 'Pórtico Folio', x: 14, y: 76 },
      { id: 'n1', label: 'Altar Cromático', x: 38, y: 38 },
      { id: 'n2', label: 'Paso Dorado', x: 64, y: 54 },
      { id: 'n3', label: 'Bóveda ★', x: 88, y: 24 },
    ],
    rules: [
      {
        id: 'has-favorite',
        label: 'Requiere al menos 1 carta con su rareza predilecta ★',
        check: (squad) => squad.some((e) => e.instance.finishId === e.def.defaultFinishId),
      },
    ],
  },
  {
    id: 'req-relief',
    code: 'OP-RL',
    title: 'Topografía en Relieve',
    sector: 'Cañón Táctil · Tramo IV',
    briefing: 'Despliega al menos una pieza de Bajo relieve o Relieve físico.',
    isFree: false,
    difficulty: 'Alto Riesgo',
    durationSec: 285,
    minSquad: 3,
    maxSquad: 4,
    baseRewardCoins: 330,
    bonusPerCardCoins: 52,
    routeNodes: [
      { id: 'base', label: 'Campamento Base', x: 14, y: 34 },
      { id: 'n1', label: 'Escarpado Sur', x: 38, y: 72 },
      { id: 'n2', label: 'Cresta Metálica', x: 64, y: 28 },
      { id: 'n3', label: 'Cota Máxima', x: 88, y: 48 },
    ],
    rules: [
      {
        id: 'has-relief',
        label: 'Requiere al menos 1 carta en Bajo relieve o Relieve',
        check: (squad) =>
          squad.some(
            (e) => e.instance.finishId === 'debossed' || e.instance.finishId === 'embossed'
          ),
      },
    ],
  },
  {
    id: 'req-hsr',
    code: 'OP-HS',
    title: 'Salto del Expreso Astral',
    sector: 'Colonipenal · Sueño Dorado',
    briefing: 'Requiere al menos una carta de la serie Honkai: Star Rail.',
    isFree: false,
    difficulty: 'Estándar',
    durationSec: 235,
    minSquad: 3,
    maxSquad: 4,
    baseRewardCoins: 275,
    bonusPerCardCoins: 50,
    routeNodes: [
      { id: 'base', label: 'Vagón Salón', x: 14, y: 68 },
      { id: 'n1', label: 'Hotel Ensueño', x: 38, y: 36 },
      { id: 'n2', label: 'Hora Dorada', x: 66, y: 64 },
      { id: 'n3', label: 'Gran Teatro', x: 88, y: 26 },
    ],
    rules: [
      {
        id: 'has-hsr',
        label: 'Requiere al menos 1 carta de Honkai: Star Rail',
        check: (squad) => squad.some((e) => e.def.bookSeries === 'honkai-star-rail'),
      },
    ],
  },
  {
    id: 'req-hsr-amphoreus',
    code: 'OP-AM',
    title: 'Travesía de Amphoreus',
    sector: 'Amphoreus · Pórtico del Alba',
    briefing: 'Requiere 2 cartas de Honkai: Star Rail o 1 carta HSR con acabado Starlight / Texturizado.',
    isFree: false,
    difficulty: 'Operación Élite',
    durationSec: 440,
    minSquad: 3,
    maxSquad: 4,
    baseRewardCoins: 510,
    bonusPerCardCoins: 72,
    routeNodes: [
      { id: 'base', label: 'Vórtice Génesis', x: 12, y: 30 },
      { id: 'n1', label: 'Okhema Solar', x: 38, y: 66 },
      { id: 'n2', label: 'Río Estigio', x: 66, y: 28 },
      { id: 'n3', label: 'Núcleo Titan', x: 88, y: 54 },
    ],
    rules: [
      {
        id: 'hsr-amphoreus',
        label: 'Requiere 2 cartas HSR o 1 HSR en Starlight/Texturizado',
        check: (squad) => {
          const hsrCards = squad.filter((e) => e.def.bookSeries === 'honkai-star-rail');
          return (
            hsrCards.length >= 2 ||
            hsrCards.some(
              (e) => e.instance.finishId === 'starlight' || e.instance.finishId === 'etched'
            )
          );
        },
      },
    ],
  },
  {
    id: 'req-ado',
    code: 'OP-AD',
    title: 'Gira de la Rosa Azul',
    sector: 'Estadio Nocturno · Escenario 06',
    briefing: 'Requiere al menos una carta de la serie Ado en el escuadrón.',
    isFree: false,
    difficulty: 'Alto Riesgo',
    durationSec: 270,
    minSquad: 3,
    maxSquad: 4,
    baseRewardCoins: 325,
    bonusPerCardCoins: 55,
    routeNodes: [
      { id: 'base', label: 'Camerino', x: 14, y: 66 },
      { id: 'n1', label: 'Jaula de Focos', x: 38, y: 34 },
      { id: 'n2', label: 'Pasarela Azul', x: 66, y: 62 },
      { id: 'n3', label: 'Estadio Central', x: 88, y: 24 },
    ],
    rules: [
      {
        id: 'has-ado',
        label: 'Requiere al menos 1 carta de Ado',
        check: (squad) => squad.some((e) => e.def.bookSeries === 'ado'),
      },
    ],
  },
  {
    id: 'req-uma',
    code: 'OP-UM',
    title: 'Clásico de Hipódromo Fuchu',
    sector: 'Academia Tracen · Pista Césped',
    briefing: 'Requiere al menos una carta de soporte oficial Umamusume en el escuadrón.',
    isFree: false,
    difficulty: 'Estándar',
    durationSec: 225,
    minSquad: 3,
    maxSquad: 4,
    baseRewardCoins: 275,
    bonusPerCardCoins: 50,
    routeNodes: [
      { id: 'base', label: 'Puerta de Salida', x: 14, y: 66 },
      { id: 'n1', label: 'Curva 02', x: 38, y: 30 },
      { id: 'n2', label: 'Recta Opuesta', x: 66, y: 64 },
      { id: 'n3', label: 'Meta Fuchu', x: 88, y: 26 },
    ],
    rules: [
      {
        id: 'has-umamusume',
        label: 'Requiere al menos 1 carta de Umamusume',
        check: (squad) => squad.some((e) => e.def.bookSeries === 'umamusume'),
      },
    ],
  },
  {
    id: 'req-uma-triple',
    code: 'OP-TC',
    title: 'Copa Triple Corona',
    sector: 'Circuito G1 · Gran Premio de Tracen',
    briefing: 'Requiere 2 cartas de Umamusume o 1 carta Umamusume en acabado Starlight / Texturizado / Ghost.',
    isFree: false,
    difficulty: 'Operación Élite',
    durationSec: 430,
    minSquad: 3,
    maxSquad: 4,
    baseRewardCoins: 515,
    bonusPerCardCoins: 72,
    routeNodes: [
      { id: 'base', label: 'Paddock Tracen', x: 14, y: 74 },
      { id: 'n1', label: 'Satsuki Sho', x: 38, y: 34 },
      { id: 'n2', label: 'Derby Japonés', x: 64, y: 62 },
      { id: 'n3', label: 'Kikuka Sho', x: 88, y: 22 },
    ],
    rules: [
      {
        id: 'uma-triple-crown',
        label: 'Requiere 2 Umamusume o 1 Umamusume en Starlight/Texturizado/Ghost',
        check: (squad) => {
          const umaCards = squad.filter((e) => e.def.bookSeries === 'umamusume');
          return (
            umaCards.length >= 2 ||
            umaCards.some(
              (e) =>
                e.instance.finishId === 'starlight' ||
                e.instance.finishId === 'etched' ||
                e.instance.finishId === 'ghost-rare'
            )
          );
        },
      },
    ],
  },
];

export const SECRET_EISHIN_EXPEDITION_ID = 'secret-eishin-flash';
export const SECRET_EISHIN_MIN_COMPLETED = 10;
export const SECRET_EISHIN_ROLL_CHANCE = 0.25;

export const SECRET_EXPEDITION_MISSIONS: ExpeditionMissionDef[] = [
  {
    id: SECRET_EISHIN_EXPEDITION_ID,
    code: 'OP-∞',
    title: 'Vals de Medianoche',
    sector: 'Paddock de Cristal · Coordenada Oculta',
    briefing:
      'Una frecuencia silenciosa apareció sin aviso en el borde del radar: cuatro luces de ámbar y un compás exacto entre pétalos de sakura. Ningún protocolo ordinario registra esta ruta.',
    isFree: false,
    difficulty: 'Operación Élite',
    durationSec: 480,
    minSquad: 4,
    maxSquad: 4,
    baseRewardCoins: 420,
    bonusPerCardCoins: 45,
    isSecretExclusive: true,
    unlockMinCompleted: SECRET_EISHIN_MIN_COMPLETED,
    rewardCardId: 'prod-uma-eishin-flash',
    routeNodes: [
      { id: 'n1', label: 'Arco de Marfil', x: 12, y: 74 },
      { id: 'n2', label: 'Banco de Sakura', x: 38, y: 42 },
      { id: 'n3', label: 'Noria de Ámbar', x: 66, y: 62 },
      { id: 'n4', label: 'Salón de Seda', x: 88, y: 24 },
    ],
    rules: [
      {
        id: 'secret-uma-escort',
        label: 'Al menos 1 carta de Umamusume',
        check: (squad) => squad.some((e) => e.def.bookSeries === 'umamusume'),
      },
      {
        id: 'secret-high-grade',
        label: 'Al menos 2 cartas Rara o superior',
        check: (squad) => squad.filter((e) => FINISH_MAP[e.instance.finishId].order >= 6).length >= 2,
      },
    ],
  },
];

export const EXPEDITION_MISSION_MAP: Record<string, ExpeditionMissionDef> = [
  ...EXPEDITION_MISSION_POOL,
  ...SECRET_EXPEDITION_MISSIONS,
].reduce(
  (acc, m) => {
    acc[m.id] = m;
    return acc;
  },
  {} as Record<string, ExpeditionMissionDef>
);

export interface ExpeditionMilestoneProgress {
  current: number;
  target: number;
  remaining: number;
  progress01: number;
  unlocked: boolean;
  showCounter: boolean;
}

/**
 * Pure progress snapshot toward the 10-expedition threshold without exposing
 * any reward or character identifiers in UI layers.
 */
export function getExpeditionMilestoneProgress(
  completedCount: number,
  ownedCardIds?: ReadonlySet<string>
): ExpeditionMilestoneProgress {
  const target = SECRET_EISHIN_MIN_COMPLETED;
  const safeCount = Math.max(0, Math.floor(Number.isFinite(completedCount) ? completedCount : 0));
  const current = Math.min(target, safeCount);
  const remaining = Math.max(0, target - safeCount);
  const unlocked = safeCount >= target;
  const rewardCardId = EXPEDITION_MISSION_MAP[SECRET_EISHIN_EXPEDITION_ID]?.rewardCardId;
  const alreadyOwned = Boolean(rewardCardId && ownedCardIds?.has(rewardCardId));
  return {
    current,
    target,
    remaining,
    progress01: target > 0 ? current / target : 1,
    unlocked,
    showCounter: !alreadyOwned,
  };
}

export interface MissionBoardGenerationOptions {
  completedCount?: number;
  ownedCardIds?: ReadonlySet<string>;
}

function pickRandom<T>(list: T[], rng: () => number): T {
  return list[Math.floor(rng() * list.length)];
}

/**
 * Generates exactly 3 mission options:
 * - Slot 0 is ALWAYS a free (unrestricted) mission.
 * - Slots 1 & 2 are 2 distinct restricted missions from the broader pool.
 * - After 10 completed expeditions, secret exclusive routes can silently replace Slot 2.
 */
export function generateMissionBoard(
  previousMissionIds: string[] = [],
  nowMs = Date.now(),
  rng: () => number = Math.random,
  options?: MissionBoardGenerationOptions
): Pick<ExpeditionBoardState, 'missionIds' | 'expiresAt'> {
  const prevSet = new Set(previousMissionIds);
  const freePool = EXPEDITION_MISSION_POOL.filter((m) => m.isFree);
  const freeCandidates = freePool.filter((m) => !prevSet.has(m.id));
  const chosenFree = pickRandom(freeCandidates.length > 0 ? freeCandidates : freePool, rng);

  const restrictedPool = EXPEDITION_MISSION_POOL.filter((m) => !m.isFree);
  const freshRestricted = restrictedPool.filter((m) => !prevSet.has(m.id));
  const firstPool = freshRestricted.length >= 2 ? freshRestricted : restrictedPool;
  const chosenR1 = pickRandom(firstPool, rng);

  let chosenR2: ExpeditionMissionDef | null = null;
  const completedCount = options?.completedCount ?? 0;
  const ownedCardIds = options?.ownedCardIds;
  const eligibleSecrets = SECRET_EXPEDITION_MISSIONS.filter(
    (m) =>
      completedCount >= (m.unlockMinCompleted ?? SECRET_EISHIN_MIN_COMPLETED) &&
      (!m.rewardCardId || !ownedCardIds?.has(m.rewardCardId)) &&
      !prevSet.has(m.id)
  );
  if (eligibleSecrets.length > 0 && rng() < SECRET_EISHIN_ROLL_CHANCE) {
    chosenR2 = pickRandom(eligibleSecrets, rng);
  }

  if (!chosenR2) {
    const secondPool = firstPool.filter((m) => m.id !== chosenR1.id);
    const fallbackSecond = restrictedPool.filter((m) => m.id !== chosenR1.id);
    chosenR2 = pickRandom(secondPool.length > 0 ? secondPool : fallbackSecond, rng);
  }

  return {
    missionIds: [chosenFree.id, chosenR1.id, chosenR2.id],
    expiresAt: nowMs + BOARD_ROTATION_MS,
  };
}

export function createInitialExpeditionState(
  nowMs = Date.now(),
  rng: () => number = Math.random
): ExpeditionBoardState {
  const board = generateMissionBoard([], nowMs, rng);
  return {
    missionIds: board.missionIds,
    expiresAt: board.expiresAt,
    activeExpedition: null,
    completedCount: 0,
  };
}

export function sanitizeExpeditionBoardState(
  board: ExpeditionBoardState,
  nowMs = Date.now()
): ExpeditionBoardState {
  const validMissions = board.missionIds.filter((id) => Boolean(EXPEDITION_MISSION_MAP[id]));
  const hasFreeSlot = validMissions.some((id) => EXPEDITION_MISSION_MAP[id]?.isFree);
  const needsBoardRefresh = validMissions.length !== 3 || !hasFreeSlot;

  const activeValid =
    board.activeExpedition && EXPEDITION_MISSION_MAP[board.activeExpedition.missionId]
      ? board.activeExpedition
      : null;

  if (!needsBoardRefresh && activeValid === board.activeExpedition) {
    return board;
  }

  const nextBoard = needsBoardRefresh
    ? generateMissionBoard(validMissions, nowMs)
    : { missionIds: board.missionIds, expiresAt: board.expiresAt };

  return {
    missionIds: nextBoard.missionIds,
    expiresAt: nextBoard.expiresAt,
    activeExpedition: activeValid,
    completedCount: board.completedCount ?? 0,
  };
}

export function validateSquadForMission(
  missionId: string,
  selectedCards: OwnedCardInstance[]
): SquadValidationResult {
  const mission = EXPEDITION_MISSION_MAP[missionId];
  if (!mission) {
    return {
      valid: false,
      sizeOk: false,
      sizeMessage: 'Misión no encontrada.',
      ruleResults: [],
    };
  }

  const uniqueInstances = Array.from(
    new Map(selectedCards.map((c) => [c.instanceId, c])).values()
  );
  const entries: SquadCardEntry[] = uniqueInstances
    .map((instance) => {
      const def = CARD_MAP[instance.cardId];
      return def ? { instance, def } : null;
    })
    .filter((x): x is SquadCardEntry => x !== null);

  const count = entries.length;
  const sizeOk = count >= mission.minSquad && count <= mission.maxSquad;
  const sizeMessage =
    mission.minSquad === mission.maxSquad
      ? `Escuadrón requerido: ${mission.minSquad} cartas (${count}/${mission.minSquad})`
      : `Escuadrón requerido: ${mission.minSquad}–${mission.maxSquad} cartas (${count}/${mission.maxSquad})`;

  const hasDisallowedBaseCard = entries.some((e) => !isExpeditionEligibleDef(e.def));

  const ruleResults = [
    ...(hasDisallowedBaseCard
      ? [
          {
            id: 'no-archivo-base',
            label: 'Solo se permiten cartas externas que no sean Archivo Base ni Pokémon',
            passed: false,
          },
        ]
      : []),
    ...mission.rules.map((rule) => ({
      id: rule.id,
      label: rule.label,
      passed: sizeOk ? rule.check(entries) : count > 0 && rule.check(entries),
    })),
  ];

  return {
    valid: sizeOk && !hasDisallowedBaseCard && ruleResults.every((r) => r.passed),
    sizeOk,
    sizeMessage,
    ruleResults,
  };
}

export function calculateExpeditionReward(
  missionId: string,
  squad: OwnedCardInstance[]
): number {
  const mission = EXPEDITION_MISSION_MAP[missionId];
  if (!mission) return 0;
  const extraCards = Math.max(0, squad.length - mission.minSquad);
  const avgFinishOrder =
    squad.length > 0
      ? squad.reduce((sum, c) => sum + (FINISH_MAP[c.finishId]?.order ?? 1), 0) / squad.length
      : 1;
  const finishBonus = Math.round(avgFinishOrder * 2);
  return mission.baseRewardCoins + extraCards * mission.bonusPerCardCoins + finishBonus;
}

export interface RouteTraceResult {
  point: { x: number; y: number };
  lastCheckpointIndex: number;
  lastCheckpoint: { x: number; y: number };
  completedNodes: ExpeditionMapNode[];
  activeSegment: {
    from: { x: number; y: number };
    to: { x: number; y: number };
  };
}

/**
 * Computes the current squad position and anchors the active progress line
 * strictly to the LAST checkpoint passed (`lastCheckpointIndex`), rather than
 * keeping it anchored to the starting node once checkpoint 1+ is passed.
 */
export function getRouteTrace(
  nodes: ExpeditionMapNode[],
  progress01: number
): RouteTraceResult {
  if (nodes.length === 0) {
    const fallback = { x: 50, y: 50 };
    return {
      point: fallback,
      lastCheckpointIndex: 0,
      lastCheckpoint: fallback,
      completedNodes: [],
      activeSegment: { from: fallback, to: fallback },
    };
  }

  const clamped = Math.max(0, Math.min(1, progress01));
  if (nodes.length === 1 || clamped <= 0) {
    const start = { x: nodes[0].x, y: nodes[0].y };
    return {
      point: start,
      lastCheckpointIndex: 0,
      lastCheckpoint: start,
      completedNodes: [nodes[0]],
      activeSegment: { from: start, to: start },
    };
  }

  if (clamped >= 1) {
    const prev = nodes[nodes.length - 2];
    const last = nodes[nodes.length - 1];
    return {
      point: { x: last.x, y: last.y },
      lastCheckpointIndex: nodes.length - 1,
      lastCheckpoint: { x: prev.x, y: prev.y },
      completedNodes: [...nodes],
      activeSegment: {
        from: { x: prev.x, y: prev.y },
        to: { x: last.x, y: last.y },
      },
    };
  }

  const scaled = clamped * (nodes.length - 1);
  const idx = Math.min(nodes.length - 2, Math.floor(scaled));
  const localT = scaled - idx;
  const a = nodes[idx];
  const b = nodes[idx + 1];
  const point = {
    x: a.x + (b.x - a.x) * localT,
    y: a.y + (b.y - a.y) * localT,
  };
  const lastCheckpoint = { x: a.x, y: a.y };

  return {
    point,
    lastCheckpointIndex: idx,
    lastCheckpoint,
    completedNodes: nodes.slice(0, idx + 1),
    activeSegment: {
      from: lastCheckpoint,
      to: point,
    },
  };
}

export function getExpeditionTelemetryEvents(
  mission: ExpeditionMissionDef,
  squad: OwnedCardInstance[],
  progress01: number
): ExpeditionTelemetryEntry[] {
  const clamped = Math.max(0, Math.min(1, progress01));
  const titles = squad.map((c) => CARD_MAP[c.cardId]?.title ?? c.cardId);
  const lead = titles[0] ?? 'Operador 01';
  const wing = titles[1] ?? lead;
  const support = titles[2] ?? wing;
  const anchor = titles[3] ?? support;
  const leadFinish = squad[0] ? FINISH_MAP[squad[0].finishId]?.name ?? 'Estándar' : 'Estándar';

  const n0 = mission.routeNodes[0]?.label ?? 'Base';
  const n1 = mission.routeNodes[1]?.label ?? 'Sector I';
  const n2 = mission.routeNodes[2]?.label ?? 'Sector II';
  const n3 = mission.routeNodes[3]?.label ?? 'Objetivo';

  const timeline: ExpeditionTelemetryEntry[] = [
    {
      id: 't-0',
      stepPercent: 0,
      timestampOffsetSec: 0,
      tag: 'INICIO',
      message: `Despliegue confirmado desde ${n0} con ${squad.length} cartas (${titles.join(', ')}).`,
    },
    {
      id: 't-20',
      stepPercent: 20,
      timestampOffsetSec: Math.round(mission.durationSec * 0.2),
      tag: 'RUTA',
      message: `${lead} [${leadFinish}] abre marcha hacia ${n1}; enlace táctico estable.`,
    },
    {
      id: 't-45',
      stepPercent: 45,
      timestampOffsetSec: Math.round(mission.durationSec * 0.45),
      tag: 'ENLACE',
      message: `Punto de control ${n2} superado. ${wing} y ${support} sincronizan lectura espectral.`,
    },
    {
      id: 't-72',
      stepPercent: 72,
      timestampOffsetSec: Math.round(mission.durationSec * 0.72),
      tag: 'HALLAZGO',
      message: `Aproximación a ${n3}: ${anchor} asegura cápsula de monedas del Archivo.`,
    },
    {
      id: 't-100',
      stepPercent: 100,
      timestampOffsetSec: mission.durationSec,
      tag: 'RETORNO',
      message: `Extracción completada en ${n3}. Escuadrón de vuelta en base listo para cobro.`,
    },
  ];

  const pct = clamped * 100;
  return timeline.filter((entry) => pct >= entry.stepPercent);
}

/**
 * Selects the highest-reward eligible squad satisfying all constraints of `missionId`.
 * Maximizes squad size (up to `maxSquad`) and total finish order (which directly drives coin reward).
 * Returns null if the player's available cards cannot satisfy the mission rules.
 */
export function autoSelectBestSquad(
  missionId: string,
  availableCards: OwnedCardInstance[]
): OwnedCardInstance[] | null {
  const mission = EXPEDITION_MISSION_MAP[missionId];
  if (!mission) return null;

  const uniqueMap = new Map<string, OwnedCardInstance>();
  for (const card of availableCards) {
    if (!isExpeditionEligibleDef(CARD_MAP[card.cardId])) continue;
    if (!uniqueMap.has(card.instanceId)) uniqueMap.set(card.instanceId, card);
  }
  const eligible = Array.from(uniqueMap.values()).sort(
    (a, b) =>
      (FINISH_MAP[b.finishId]?.order ?? 0) - (FINISH_MAP[a.finishId]?.order ?? 0) ||
      a.serial - b.serial
  );

  if (eligible.length < mission.minSquad) return null;

  const ruleIds = new Set(mission.rules.map((r) => r.id));

  if (mission.isFree || mission.rules.length === 0) {
    return eligible.slice(0, Math.min(mission.maxSquad, eligible.length));
  }

  if (ruleIds.size === 1 && ruleIds.has('all-linen')) {
    const linen = eligible.filter((c) => c.finishId === 'linen');
    if (linen.length < mission.minSquad) return null;
    return linen.slice(0, Math.min(mission.maxSquad, linen.length));
  }

  if (ruleIds.size === 1 && ruleIds.has('unique-finishes')) {
    const picked: OwnedCardInstance[] = [];
    const seen = new Set<string>();
    for (const c of eligible) {
      if (seen.has(c.finishId)) continue;
      seen.add(c.finishId);
      picked.push(c);
      if (picked.length === mission.maxSquad) break;
    }
    return picked.length >= mission.minSquad ? picked : null;
  }

  const candidateMap = new Map<string, OwnedCardInstance>();
  const addTop = (list: OwnedCardInstance[], limit: number) => {
    for (let i = 0; i < Math.min(limit, list.length); i++) {
      candidateMap.set(list[i].instanceId, list[i]);
    }
  };

  addTop(eligible, 6);

  const seenFinish = new Set<string>();
  const distinctFinishTop: OwnedCardInstance[] = [];
  for (const c of eligible) {
    if (!seenFinish.has(c.finishId)) {
      seenFinish.add(c.finishId);
      distinctFinishTop.push(c);
    }
  }
  addTop(distinctFinishTop, 6);

  if (ruleIds.has('all-linen')) {
    addTop(eligible.filter((c) => c.finishId === 'linen'), mission.maxSquad);
  }
  if (ruleIds.has('has-cosmos')) {
    addTop(eligible.filter((c) => c.finishId === 'cosmos-holo'), 2);
  }
  if (ruleIds.has('has-relief')) {
    addTop(
      eligible.filter((c) => c.finishId === 'debossed' || c.finishId === 'embossed'),
      2
    );
  }
  if (ruleIds.has('has-favorite')) {
    addTop(
      eligible.filter((c) => c.finishId === CARD_MAP[c.cardId]?.defaultFinishId),
      2
    );
  }
  if (ruleIds.has('two-rare-plus')) {
    addTop(
      eligible.filter((c) => (FINISH_MAP[c.finishId]?.order ?? 0) >= 9),
      4
    );
  }

  const bySeries = new Map<string, OwnedCardInstance[]>();
  for (const c of eligible) {
    const key = CARD_MAP[c.cardId]?.bookSeries ?? CARD_MAP[c.cardId]?.series ?? 'other';
    const arr = bySeries.get(key) ?? [];
    arr.push(c);
    bySeries.set(key, arr);
  }
  for (const [seriesKey, list] of bySeries.entries()) {
    addTop(list, 2);
    if (seriesKey === 'honkai-star-rail') {
      addTop(
        list.filter((c) => c.finishId === 'starlight' || c.finishId === 'etched'),
        1
      );
    }
    if (seriesKey === 'umamusume') {
      addTop(
        list.filter(
          (c) =>
            c.finishId === 'starlight' ||
            c.finishId === 'etched' ||
            c.finishId === 'ghost-rare'
        ),
        1
      );
    }
  }

  const candidates = Array.from(candidateMap.values()).sort(
    (a, b) =>
      (FINISH_MAP[b.finishId]?.order ?? 0) - (FINISH_MAP[a.finishId]?.order ?? 0) ||
      a.serial - b.serial
  );
  const orders = candidates.map((c) => FINISH_MAP[c.finishId]?.order ?? 0);

  const maxRemainingSum = (startIdx: number, need: number): number => {
    let sum = 0;
    for (let i = startIdx; i < startIdx + need && i < orders.length; i++) {
      sum += orders[i];
    }
    return sum;
  };

  for (
    let targetSize = Math.min(mission.maxSquad, candidates.length);
    targetSize >= mission.minSquad;
    targetSize--
  ) {
    let bestSquad: OwnedCardInstance[] | null = null;
    let bestOrderSum = -1;
    let nodesVisited = 0;
    const NODE_BUDGET = 25000;
    const current: OwnedCardInstance[] = [];

    const search = (startIdx: number, currentSum: number) => {
      if (nodesVisited++ > NODE_BUDGET) return;
      const need = targetSize - current.length;
      if (need === 0) {
        if (currentSum <= bestOrderSum) return;
        if (validateSquadForMission(missionId, current).valid) {
          bestOrderSum = currentSum;
          bestSquad = [...current];
        }
        return;
      }
      if (candidates.length - startIdx < need) return;
      if (currentSum + maxRemainingSum(startIdx, need) <= bestOrderSum) return;

      for (let i = startIdx; i <= candidates.length - need; i++) {
        current.push(candidates[i]);
        search(i + 1, currentSum + orders[i]);
        current.pop();
        if (nodesVisited > NODE_BUDGET) return;
      }
    };

    search(0, 0);
    if (bestSquad) return bestSquad;
  }

  return null;
}
