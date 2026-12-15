import { useEffect, useState, type ReactNode } from 'react';
import {
  Archive,
  ArrowLeftRight,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CloudLightning,
  CloudRain,
  Coins,
  Compass,
  Crown,
  Eye,
  Flame,
  Grid,
  HelpCircle,
  Layers,
  Lock,
  MapPin,
  PackageOpen,
  RotateCw,
  Scissors,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  Swords,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { PokemonStatColumn } from './PokemonStatColumn';
import { ChamferPanel, DiamondPips, TacticalButton } from './TacticalUI';
import {
  AUTO_HELP_SECTIONS,
  shouldAutoOpenSectionHelp,
  type HelpSectionId,
} from '../utils/alertLogic';

export { AUTO_HELP_SECTIONS, shouldAutoOpenSectionHelp, type HelpSectionId };

interface HelpStepSpec {
  number: string;
  title: string;
  description: string;
  icon: ReactNode;
  uiPreview: ReactNode;
}

interface HelpGuideSpec {
  badge: string;
  title: string;
  subtitle: string;
  steps: HelpStepSpec[];
  extraBanner?: ReactNode;
}

function getHelpGuide(section: HelpSectionId, balatroUnlocked = false): HelpGuideSpec {
  switch (section) {
    case 'album':
      return {
        badge: 'GUÍA · LIBRO DE COLECCIÓN',
        title: 'Cómo funciona el Libro de Colección',
        subtitle:
          'Archiva tus cartas por serie, optimiza sus rarezas para dorar cada funda y descubre las ediciones Lenticulares Prodigiosas.',
        steps: [
          {
            number: '01',
            title: 'Coloca tus cartas en las fundas (!)',
            description:
              'Cuando obtienes una carta nueva, su hueco muestra un aviso amarillo (!). Haz clic en la funda para elegir copia y archivarla; las cartas colocadas quedan protegidas.',
            icon: <BookOpen className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#F1F3F6] dark:bg-[#1A202B] border border-[#CBD2D9] dark:border-[#323A49] flex items-center justify-between gap-2">
                <div className="relative w-14 h-16 bg-[#DCDCE2] dark:bg-[#232934] border border-[#111316]/40 dark:border-[#FFE600]/60 flex items-center justify-center">
                  <span className="px-1.5 py-0.5 bg-[#111316] text-[#FFE600] text-[9px] font-mono-num font-bold">
                    Colocar
                  </span>
                  <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-[#FFE600] border border-[#111316] text-[#111316] font-mono-num text-[10px] font-bold flex items-center justify-center">
                    !
                  </span>
                </div>
                <ArrowRight className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
                <div className="flex-1 text-[11px] font-mono-num text-[#3F4652] dark:text-[#CBD2D9] space-y-1">
                  <div className="px-2 py-1 bg-white dark:bg-[#11151D] border border-[#CBD2D9] dark:border-[#2E3644] text-[#047857] dark:text-[#34D399] font-semibold">
                    ✓ Funda ocupada
                  </div>
                  <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                    + Recompensas de categoría y serie
                  </div>
                </div>
              </div>
            ),
          },
          {
            number: '02',
            title: 'Fundas doradas y secciones doradas (Óptimas)',
            description:
              'Cada carta tiene una rareza favorita (óptima). Si colocas esa copia exacta, la parte superior de su funda brilla en dorado. Si TODA la subsección está en su óptima, la página entera se vuelve dorada.',
            icon: <Crown className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div className="border border-[#B4BDC9] dark:border-[#3E4756] bg-[#EEF1F5] dark:bg-[#222834] overflow-hidden">
                    <div className="h-3 bg-[#CBD2D9] dark:bg-[#343D4B] border-b border-black/10" />
                    <div className="px-2 py-1.5 text-[10px] font-mono-num text-[#525866] dark:text-[#9AA3AF] text-center">
                      Normal (otra rareza)
                    </div>
                  </div>
                  <div className="border border-[#D97706] dark:border-[#FFE600] bg-gradient-to-b from-[#FFF3C4] to-[#FAF4DF] dark:from-[#3A2C0A] dark:to-[#201A0C] overflow-hidden">
                    <div className="h-3.5 bg-gradient-to-r from-[#B45309] via-[#FFE600] to-[#D97706] flex items-center justify-center text-[7px] font-mono-num font-bold tracking-widest text-[#451A03]">
                      ★ ÓPTIMA
                    </div>
                    <div className="px-2 py-1.5 text-[10px] font-mono-num text-[#92400E] dark:text-[#FFE600] font-semibold text-center">
                      Funda dorada
                    </div>
                  </div>
                </div>
                <div className="px-2.5 py-1.5 border border-[#D97706] dark:border-[#FFE600] bg-gradient-to-r from-[#FFFBEB] via-[#FEF3C7] to-[#FDE68A] dark:from-[#2B210B] dark:to-[#181207] flex items-center justify-between text-[10px] font-mono-num">
                  <span className="font-bold text-[#92400E] dark:text-[#FFE600]">
                    Subsección 100% óptima
                  </span>
                  <span className="font-bold text-[#B45309] dark:text-[#FFE600]">★ 4/4 óptimas</span>
                </div>
              </div>
            ),
          },
          {
            number: '03',
            title: 'Cuatro libros independientes y Vitrina 3D',
            description: balatroUnlocked
              ? 'Navega por separado entre el Libro Normal, el Libro Pokémon, el Libro Balatro (150 comodines) y el Libro Prodigioso con barra de salto rápido. En Vitrina 3D expón hasta 6 piezas en One-Touch o Toploader.'
              : 'Navega por separado entre el Libro Normal, el Libro Pokémon, el Libro ??? (sellado) y el Libro Prodigioso con barra de salto rápido. En Vitrina 3D expón hasta 6 piezas en One-Touch o Toploader.',
            icon: <Layers className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#121721] border border-[#2E3644] flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-num text-white">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 bg-[#FFE600] text-[#111316] font-bold">
                    Normal
                  </span>
                  <span className="px-2 py-0.5 bg-[#DC2626] text-white font-bold">
                    Pokémon
                  </span>
                  <span
                    className={`px-2 py-0.5 font-bold ${
                      balatroUnlocked
                        ? 'bg-[#9F1239] text-[#FACC15]'
                        : 'bg-[#1E293B] text-[#94A3B8] border border-white/15'
                    }`}
                  >
                    {balatroUnlocked ? 'Balatro' : '???'}
                  </span>
                  <span className="px-2 py-0.5 bg-white/10 text-[#67E8F9]">Prodigioso</span>
                </div>
                <span className="text-[#FFE600]">◆ Salto rápido</span>
              </div>
            ),
          },
        ],
        extraBanner: (
          <ChamferPanel
            variant="dark"
            cut="md"
            showMarks
            innerClassName="p-4 sm:p-5 space-y-3 border border-[#67E8F9]/55"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="w-6 h-6 flex items-center justify-center shrink-0"
                  style={{
                    background:
                      'linear-gradient(135deg, #F472B6, #FACC15, #34D399, #38BDF8, #A78BFA)',
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#111316]" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#67E8F9]">
                    Apartado especial · Edición Limitada
                  </p>
                  <h4 className="font-display text-base font-bold text-white">
                    ¿Qué son las Lenticulares Prodigiosas?
                  </h4>
                </div>
              </div>

              {/* Recreated Book Switcher Pill */}
              <div className="inline-flex items-center gap-1.5 text-[10px] font-mono-num">
                <span className="px-2 py-1 bg-white/10 text-[#CBD2D9] border border-white/15">
                  Libro Normal
                </span>
                <span className="px-2 py-1 bg-[#111316] text-white border border-[#67E8F9] inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[#67E8F9]" aria-hidden="true" />
                  Libro Prodigioso
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-[#E2E8F0]">
              <div className="p-2.5 bg-white/5 border border-white/10 space-y-1">
                <p className="font-semibold text-[#FFE600]">1. Exclusivas en Lenticular</p>
                <p className="text-[11px] text-[#CBD2D9] leading-relaxed">
                  Si una carta tiene edición Prodigiosa (como Firefly), su versión normal{' '}
                  <strong className="text-white">deja de salir en acabado Lenticular</strong> en los sobres; ese acabado pasa a ser único de la versión Prodigiosa.
                </p>
              </div>
              <div className="p-2.5 bg-white/5 border border-white/10 space-y-1">
                <p className="font-semibold text-[#67E8F9]">2. Sin serie ni recompensas</p>
                <p className="text-[11px] text-[#CBD2D9] leading-relaxed">
                  No existen en acabados inferiores, no pertenecen a ninguna categoría o serie y no otorgan monedas al completar el Libro Prodigioso.
                </p>
              </div>
              <div className="p-2.5 bg-white/5 border border-white/10 space-y-1">
                <p className="font-semibold text-[#34D399]">3. Sobres o Fusión Prodigiosa</p>
                <p className="text-[11px] text-[#CBD2D9] leading-relaxed">
                  Puedes conseguirlas por suerte al abrir sobres (Lenticular 3D) o fusionando{' '}
                  <strong className="text-white">22, 25 o 50 copias normales</strong> en Fusión Prodigiosa.
                </p>
              </div>
            </div>
          </ChamferPanel>
        ),
      };

    case 'market':
      return {
        badge: 'GUÍA · MERCADO DE REPETIDAS',
        title: 'Cómo vender cartas repetidas con seguridad',
        subtitle:
          'Convierte copias sobrantes en monedas sin riesgo de perder tu colección archivada ni tus series favoritas.',
        steps: [
          {
            number: '01',
            title: 'Siempre conservas al menos 1 copia',
            description:
              'El mercado solo lista ejemplares adicionales de una misma carta y acabado. Tu primera copia nunca aparece aquí para evitar ventas accidentales.',
            icon: <ShieldCheck className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#F1F3F6] dark:bg-[#1A202B] border border-[#CBD2D9] dark:border-[#323A49] flex items-center justify-between gap-2 text-[11px] font-mono-num">
                <span className="text-[#111316] dark:text-white font-semibold">3 copias totales</span>
                <span className="px-2 py-0.5 bg-[#047857]/15 text-[#047857] dark:text-[#34D399] border border-[#047857]/30">
                  1 guardada · 2 vendibles
                </span>
              </div>
            ),
          },
          {
            number: '02',
            title: 'Las piezas fijadas o con candado quedan protegidas',
            description:
              'Las cartas en el Libro, Vitrina 3D o Expedición quedan protegidas automáticamente. Además, puedes activar el candado en cualquier carta del mercado para que no se venda al pulsar «Vender todas».',
            icon: <Lock className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#121721] border border-[#2E3644] flex flex-wrap items-center gap-2 text-[10px] font-mono-num text-[#CBD2D9]">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-white/10 text-[#FFE600]">
                  <Lock className="w-3 h-3" aria-hidden="true" /> Libro
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-white/10 text-[#FFE600]">
                  <Lock className="w-3 h-3" aria-hidden="true" /> Vitrina 3D
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-white/10 text-[#FFE600]">
                  <Lock className="w-3 h-3" aria-hidden="true" /> Expedición
                </span>
              </div>
            ),
          },
          {
            number: '03',
            title: 'Vender solo Archivo Base vs Todas',
            description: balatroUnlocked
              ? 'Si no quieres vender repetidas de franquicias externas (Xenoblade, DDLC, Ace Attorney, HSR, Ado, Umamusume, BioShock, Warframe, Pokémon, Balatro), usa el filtro o botón «Vender solo Archivo Base».'
              : 'Si no quieres vender repetidas de franquicias externas (Xenoblade, DDLC, Ace Attorney, HSR, Ado, Umamusume, BioShock, Warframe, Pokémon), usa el filtro o botón «Vender solo Archivo Base».',
            icon: <Archive className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#F1F3F6] dark:bg-[#1A202B] border border-[#CBD2D9] dark:border-[#323A49] flex flex-wrap items-center gap-2 text-[10px] font-mono-num">
                <span className="px-2.5 py-1 bg-[#111316] text-white font-semibold inline-flex items-center gap-1">
                  <Archive className="w-3 h-3 text-[#FFE600]" aria-hidden="true" />
                  Vender solo Archivo Base
                </span>
                <span className="px-2.5 py-1 bg-[#FFE600] text-[#111316] font-bold inline-flex items-center gap-1">
                  <Coins className="w-3 h-3" aria-hidden="true" />
                  Vender todas
                </span>
              </div>
            ),
          },
        ],
      };

    case 'fusion':
      return {
        badge: 'GUÍA · TALLER DE FUSIÓN',
        title: 'Cómo forjar rarezas óptimas y Prodigiosas',
        subtitle:
          'El taller ofrece dos reactores: Fusión Óptica para mejorar acabados normales y Fusión Prodigiosa para crear Lenticulares limitadas.',
        steps: [
          {
            number: '01',
            title: 'Fusión Óptica (3 inferiores → 1 Óptima)',
            description:
              'Combina 3 copias libres con un acabado inferior al favorito de la carta para sintetizar directamente una copia en su rareza óptima.',
            icon: <Flame className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#121721] border border-[#2E3644] flex items-center justify-between gap-2 text-[10px] font-mono-num text-white">
                <div className="flex items-center gap-1">
                  <span className="px-1.5 py-1 bg-white/10 border border-white/20">C1</span>
                  <span className="px-1.5 py-1 bg-white/10 border border-white/20">C2</span>
                  <span className="px-1.5 py-1 bg-white/10 border border-white/20">C3</span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#FFE600]" aria-hidden="true" />
                <span className="px-2 py-1 bg-[#FFE600] text-[#111316] font-bold">
                  ★ Acabado Óptimo
                </span>
              </div>
            ),
          },
          {
            number: '02',
            title: 'Fusión Prodigiosa (22–50 normales o logros → Lenticular)',
            description:
              'Reúne 22, 25 o 50 copias libres de las versiones compatibles (Firefly, Silver Wolf, Siete de Marzo / Evernight, Monolito Basalto, Jade / Stalker o Warframe Prime), o alcanza los hitos de logros especiales para desbloquear su Lenticular Prodigiosa.',
            icon: <Sparkles className="w-4 h-4 text-[#67E8F9]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#0F131C] border border-[#67E8F9]/50 flex items-center justify-between gap-3">
                <div className="grid grid-cols-5 gap-1" aria-hidden="true">
                  {Array.from({ length: 25 }).map((_, i) => (
                    <span
                      key={i}
                      className="w-2 h-2 bg-[#38BDF8]/80"
                    />
                  ))}
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#67E8F9] shrink-0" aria-hidden="true" />
                <span className="px-2 py-1 text-[10px] font-mono-num font-bold bg-gradient-to-r from-[#F472B6] via-[#FACC15] to-[#38BDF8] text-[#111316]">
                  1× Lenticular Prodigiosa
                </span>
              </div>
            ),
          },
          {
            number: '03',
            title: 'Tus cartas fijadas nunca se consumen',
            description:
              'Las copias colocadas en el Libro, Vitrina 3D o Expedición se excluyen del crisol. Puedes marcar o desmarcar qué copias exactas quieres fusionar.',
            icon: <Lock className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#F1F3F6] dark:bg-[#1A202B] border border-[#CBD2D9] dark:border-[#323A49] flex items-center justify-between text-[11px] font-mono-num text-[#3F4652] dark:text-[#CBD2D9]">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
                  Solo copias libres elegibles
                </span>
                <span className="text-[#047857] dark:text-[#34D399] font-semibold">100% seguro</span>
              </div>
            ),
          },
        ],
      };

    case 'expedition':
      return {
        badge: 'GUÍA · ESCUADRÓN DE EXPEDICIÓN',
        title: 'Cómo desplegar expediciones y ganar monedas',
        subtitle:
          'Envía cartas de series externas en misiones cronometradas con mapa táctico para conseguir monedas extra.',
        steps: [
          {
            number: '01',
            title: 'Selecciona una ruta del tablón',
            description:
              'Cada sector ofrece duración y recompensa distintas. Puedes rotar las rutas disponibles si ninguna te convence antes de desplegar.',
            icon: <MapPin className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#121721] border border-[#2E3644] flex items-center justify-between gap-2 text-[10px] font-mono-num text-white">
                <div className="flex items-center gap-2">
                  <span className="px-1.5 py-0.5 bg-[#FFE600] text-[#111316] font-bold">OP-01</span>
                  <span>Ruta táctica</span>
                </div>
                <span className="text-[#FFE600]">+120–450 M.</span>
              </div>
            ),
          },
          {
            number: '02',
            title: 'Forma un escuadrón con series externas',
            description: balatroUnlocked
              ? 'Las cartas de Archivo Base, Pokémon y Balatro no pueden ir de expedición. Si asignas cartas de la serie recomendada y acabados altos, multiplicas la recompensa.'
              : 'Las cartas de Archivo Base y Pokémon no pueden ir de expedición. Si asignas cartas de la serie recomendada y acabados altos, multiplicas la recompensa.',
            icon: <Users className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#F1F3F6] dark:bg-[#1A202B] border border-[#CBD2D9] dark:border-[#323A49] flex items-center justify-between gap-2 text-[10px] font-mono-num">
                <div className="flex items-center gap-1">
                  <span className="px-2 py-1 bg-[#111316] text-white">Slot 1</span>
                  <span className="px-2 py-1 bg-[#111316] text-white">Slot 2</span>
                  <span className="px-2 py-1 bg-[#111316] text-white">Slot 3</span>
                </div>
                <span className="text-[#B45309] dark:text-[#FFE600] font-bold">× Sinergia de serie</span>
              </div>
            ),
          },
          {
            number: '03',
            title: 'Sigue el recorrido y extrae las monedas',
            description:
              'El reloj avanza en tiempo real incluso si cambias de pestaña o cierras la app. Cuando la ruta llega al nodo final, pulsa «Reclamar monedas».',
            icon: <Coins className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#0B0E14] border border-[#2D3542] flex items-center justify-between gap-3 text-[10px] font-mono-num text-white">
                <div className="flex-1 flex items-center gap-1.5">
                  <span className="w-2 h-2 bg-[#FFE600]" />
                  <span className="flex-1 h-0.5 bg-[#FFE600]/60" />
                  <span className="w-2.5 h-2.5 rotate-45 bg-[#38BDF8]" />
                  <span className="flex-1 h-0.5 bg-white/20" />
                  <span className="w-2 h-2 border border-[#FFE600]" />
                </div>
                <span className="px-2 py-0.5 bg-[#FFE600] text-[#111316] font-bold">
                  EXTRACCIÓN LISTA
                </span>
              </div>
            ),
          },
        ],
      };

    case 'packs':
      return {
        badge: 'GUÍA · MESA DE SOBRES',
        title: 'Cómo abrir sobres y descubrir rarezas',
        subtitle:
          'Elige tu sobre favorito, rasga el sello por cualquiera de los dos lados e inspecciona cada carta con física 3D.',
        steps: [
          {
            number: '01',
            title: 'Elige sobre y revisa probabilidades',
            description:
              'Cada sobre garantiza un nivel mínimo de acabado y concentra series específicas. También puedes reclamar tu racha diaria en la barra superior.',
            icon: <PackageOpen className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#14171D] border border-[#2E3644] flex items-center justify-between gap-2 text-[10px] font-mono-num text-white">
                <DiamondPips filled={4} total={5} tone="light" />
                <span className="text-[#FFE600]">Mínimo garantizado + Boost</span>
              </div>
            ),
          },
          {
            number: '02',
            title: 'Rasga por la izquierda o por la derecha',
            description:
              'Desliza el sello superior en cualquier dirección para romper el foil. Las cartas pesadas generan anticipación y brillo que sobresale del marco.',
            icon: <Scissors className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#121721] border border-dashed border-[#FFE600]/70 flex items-center justify-between text-[10px] font-mono-num text-[#FFE600]">
                <span>← Izquierda</span>
                <span>Línea de corte foil</span>
                <span>Derecha →</span>
              </div>
            ),
          },
          {
            number: '03',
            title: 'Voltea el mazo e inspecciona en 360°',
            description:
              'Desliza o haz clic sobre cada carta para revelarla. Si aparece un Pirate Token, te reembolsa íntegro el coste del sobre.',
            icon: <RotateCw className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#F1F3F6] dark:bg-[#1A202B] border border-[#CBD2D9] dark:border-[#323A49] flex items-center justify-between text-[10px] font-mono-num text-[#111316] dark:text-white">
                <span>5 cartas reveladas</span>
                <span className="px-2 py-0.5 bg-[#FFE600] text-[#111316] font-bold inline-flex items-center gap-1">
                  <Eye className="w-3 h-3" aria-hidden="true" /> Inspeccionar 360°
                </span>
              </div>
            ),
          },
        ],
      };

    case 'collection':
      return {
        badge: 'GUÍA · COLECCIÓN Y ARCHIVO',
        title: 'Explora cartas, acabados y logros',
        subtitle:
          'Consulta todas tus copias con su número de serie, prueba los 21 acabados en 3D y reclama monedas por logros.',
        steps: [
          {
            number: '01',
            title: 'Filtra por franquicia o rareza',
            description:
              'Usa los botones superiores en «Mis cartas» para aislar una franquicia concreta, cartas Prodigiosas o un nivel de rareza.',
            icon: <Grid className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#F1F3F6] dark:bg-[#1A202B] border border-[#CBD2D9] dark:border-[#323A49] flex flex-wrap gap-1.5 text-[10px] font-mono-num">
                <span className="px-2 py-0.5 bg-[#111316] text-[#FFE600] font-bold">Todas</span>
                <span className="px-2 py-0.5 bg-white dark:bg-[#232934] text-[#4B5262] dark:text-[#CBD2D9]">
                  BioShock
                </span>
                <span className="px-2 py-0.5 bg-white dark:bg-[#232934] text-[#4B5262] dark:text-[#CBD2D9]">
                  Prodigioso
                </span>
              </div>
            ),
          },
          {
            number: '02',
            title: 'Laboratorio de 21 rarezas',
            description:
              'En «Comodín» puedes inspeccionar cualquier acabado (Mate, Holo, Barniz Selectivo, Lenticular, etc.) en tiempo real.',
            icon: <Compass className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#121721] border border-[#2E3644] flex items-center justify-between text-[10px] font-mono-num text-white">
                <span>Inspector universal 360°</span>
                <span className="text-[#FFE600]">21 acabados</span>
              </div>
            ),
          },
          {
            number: '03',
            title: 'Reclama recompensas de logros (!)',
            description:
              'Cuando aparezca un punto (!) amarillo en «Estadísticas y Logros», entra para cobrar tus monedas acumuladas.',
            icon: <Award className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#F1F3F6] dark:bg-[#1A202B] border border-[#CBD2D9] dark:border-[#323A49] flex items-center justify-between text-[10px] font-mono-num">
                <span className="inline-flex items-center gap-1.5 text-[#111316] dark:text-white font-semibold">
                  <span className="w-4 h-4 rounded-full bg-[#FFE600] border border-[#111316] text-[#111316] font-bold inline-flex items-center justify-center">
                    !
                  </span>
                  Logro listo
                </span>
                <span className="px-2 py-0.5 bg-[#FFE600] text-[#111316] font-bold">Reclamar</span>
              </div>
            ),
          },
        ],
      };

    case 'trade':
      return {
        badge: 'GUÍA · INTERCAMBIO 1 A 1',
        title: 'Cómo intercambiar cartas en tiempo real',
        subtitle:
          'Abre una sala privada con código de 6 caracteres para negociar cartas libremente con otro coleccionista.',
        steps: [
          {
            number: '01',
            title: 'Crea una sala o únete por código',
            description:
              'El anfitrión genera un código de 6 letras/números y lo comparte con su compañero para conectar las dos mesas.',
            icon: <Users className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#121721] border border-[#2E3644] flex items-center justify-between text-[10px] font-mono-num text-white">
                <span className="px-2 py-0.5 bg-[#FFE600] text-[#111316] font-bold tracking-widest">
                  SALA · A7X9K2
                </span>
                <span className="text-[#34D399]">2/2 Conectados</span>
              </div>
            ),
          },
          {
            number: '02',
            title: 'Coloca hasta 5 cartas por mesa',
            description:
              'Elige cartas libres de tu colección (las fijadas en Libro, Vitrina o Expedición no se pueden ofrecer). Puedes inspeccionar las del rival en 360°.',
            icon: <ArrowLeftRight className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#F1F3F6] dark:bg-[#1A202B] border border-[#CBD2D9] dark:border-[#323A49] grid grid-cols-5 gap-1 text-center text-[9px] font-mono-num">
                {['T01', 'T02', 'T03', 'T04', 'T05'].map((slot, idx) => (
                  <span
                    key={slot}
                    className={`py-1 border ${
                      idx < 2
                        ? 'bg-[#111316] text-[#FFE600] border-[#FFE600]'
                        : 'bg-white dark:bg-[#232934] text-[#64748B] border-[#CBD2D9] dark:border-[#343D4B]'
                    }`}
                  >
                    {slot}
                  </span>
                ))}
              </div>
            ),
          },
          {
            number: '03',
            title: 'Doble confirmación segura',
            description:
              'Si cualquiera de los dos añade o retira una carta, las aceptaciones se reinician automáticamente antes de completar la transferencia.',
            icon: <Check className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#121721] border border-[#2E3644] flex items-center justify-between text-[10px] font-mono-num text-white">
                <span>Rival: ACEPTADO</span>
                <span className="px-2 py-0.5 bg-[#FFE600] text-[#111316] font-bold">
                  Aceptar intercambio
                </span>
              </div>
            ),
          },
        ],
      };

    case 'pokemon-arena':
      return getArenaHelpTabGuide('combat');

    case 'daglatro':
      return {
        badge: 'GUÍA · DAGLATRO ROGUELIKE',
        title: 'Cómo jugar a DAGlatro (8 Antes × 3 Blinds)',
        subtitle:
          'Combina manos de póker en inglés, ordena tus cartas y Comodines de izquierda a derecha y usa los Jokers que hayas conseguido en Sobres de Balatro.',
        steps: [
          {
            number: '01',
            title: 'Orden de evaluación estricto (Chips × Mult)',
            description:
              'Primero se fijan los Chips y Mult base de tu mano (High Card a Royal Flush), después puntúan las cartas de izquierda a derecha, luego las cartas en mano y por último los Comodines de izquierda a derecha.',
            icon: <Sparkles className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#121721] border border-[#2E3644] flex items-center justify-between gap-2 text-[11px] font-mono-num text-white">
                <span className="px-2 py-1 bg-[#0077CC] font-bold">Chips</span>
                <span className="text-[#F87171] font-bold">×</span>
                <span className="px-2 py-1 bg-[#D93829] font-bold">+Mult antes de XMult</span>
              </div>
            ),
          },
          {
            number: '02',
            title: 'Supera Small, Big y Boss Blinds',
            description:
              'Cada Ante consta de 3 Blinds con escalado oficial. Las Boss Blinds aplican restricciones únicas; Chicot y Luchador pueden desactivarlas.',
            icon: <Trophy className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#F1F3F6] dark:bg-[#1A202B] border border-[#CBD2D9] dark:border-[#323A49] grid grid-cols-3 gap-1.5 text-center text-[10px] font-mono-num">
                <span className="py-1 bg-white dark:bg-[#11151D] border border-[#CBD2D9] dark:border-[#2E3644] font-bold">
                  Small 1×
                </span>
                <span className="py-1 bg-white dark:bg-[#11151D] border border-[#CBD2D9] dark:border-[#2E3644] font-bold">
                  Big 1.5×
                </span>
                <span className="py-1 bg-[#111316] text-[#FFE600] border border-[#FFE600] font-bold">
                  Boss 2×+
                </span>
              </div>
            ),
          },
          {
            number: '03',
            title: 'Pool conectado al gacha (150 Comodines)',
            description:
              'Los Buffoon Packs y la Tienda de DAGlatro solo ofrecen Comodines que ya hayas conseguido abriendo Sobres de Balatro en el juego base.',
            icon: <Lock className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
            uiPreview: (
              <div className="p-2.5 bg-[#121721] border border-[#2E3644] flex items-center justify-between text-[10px] font-mono-num text-white">
                <span className="text-[#FFE600] font-bold">Sobres Balatro → Pool</span>
                <span className="text-[#34D399]">→ Buffoon Packs y Tienda</span>
              </div>
            ),
          },
        ],
      };
  }
}

type ArenaHelpTabId = 'combat' | 'synergies' | 'cups' | 'pvp';

const ARENA_HELP_TABS: { id: ArenaHelpTabId; label: string }[] = [
  { id: 'combat', label: 'Combate y energía' },
  { id: 'synergies', label: 'Sinergias y rarezas' },
  { id: 'cups', label: 'Copas, climas y Torre' },
  { id: 'pvp', label: 'Salas 1v1 PvP' },
];

function getArenaHelpTabGuide(tab: ArenaHelpTabId): HelpGuideSpec {
  if (tab === 'combat') {
    return {
      badge: 'GUÍA ARENA PKM · APARTADO 1/4',
      title: 'Miniguía de Combate Táctico 3v3',
      subtitle:
        'Aprende a leer la barra de vida, gestionar tus puntos de energía (⚡) y anticipar la intención del rival.',
      steps: [
        {
          number: '01',
          title: 'Vida (PS), Estadísticas y Energía (⚡)',
          description:
            'Quien tiene más VEL ataca primero. ATQ aumenta el daño y DEF lo mitiga. Empiezas con 2–3⚡ y el máximo es 5⚡.',
          icon: <Zap className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
          uiPreview: (
            <div className="p-2.5 bg-[#121721] border border-[#2E3644] space-y-2 text-[10px] font-mono-num text-white">
              <div className="flex items-center justify-between">
                <span className="font-bold">Vida y Energía</span>
                <span className="px-1.5 py-0.5 bg-[#FFE600] text-[#111316] font-bold">⚡ 3/5</span>
              </div>
              <PokemonStatColumn
                hp={112}
                maxHp={140}
                atk={46}
                def={31}
                spd={52}
                tone="dark"
                compact
              />
            </div>
          ),
        },
        {
          number: '02',
          title: 'Tus 4 acciones en cada turno',
          description:
            'Usa Ataque Rápido (+1⚡) para cargar, Guardia (+2⚡) cuando veas que el rival prepara ataque fuerte, y tu Técnica Característica (-2/-3⚡) para rematar.',
          icon: <Swords className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
          uiPreview: (
            <div className="p-2 bg-[#121721] border border-[#2E3644] grid grid-cols-2 gap-1.5 text-[9px] font-mono-num">
              <span className="px-2 py-1 bg-[#DC2626] text-white font-bold">
                LUCHAR (+1⚡)
              </span>
              <span className="px-2 py-1 bg-[#FFE600] text-[#111316] font-bold">
                Estrella (-2/-3⚡)
              </span>
              <span className="px-2 py-1 bg-[#0284C7] text-white font-bold inline-flex items-center gap-1">
                <Shield className="w-2.5 h-2.5" aria-hidden="true" /> Guardia (+2⚡)
              </span>
              <span className="px-2 py-1 bg-[#16A34A] text-white font-bold">
                Relevo (+12 Esc.)
              </span>
            </div>
          ),
        },
        {
          number: '03',
          title: 'Contraataque, Relevo e Intención Rival',
          description:
            'En Solo puedes ver la intención del rival arriba. Hacer Relevo Táctico otorga +12 Escudo y +12% ATQ al Pokémon entrante.',
          icon: <Shield className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
          uiPreview: (
            <div className="p-2.5 bg-[#1C1216] border border-[#DC2626]/60 space-y-1.5 text-[10px] font-mono-num text-white">
              <div className="flex items-center justify-between">
                <span className="px-1.5 py-0.5 bg-[#DC2626] font-bold">INTENCIÓN RIVAL</span>
                <span className="text-[#FFE600]">Técnica Fuerte</span>
              </div>
              <div className="text-[9px] text-[#CBD2D9]">
                → Pulsa Guardia (+2⚡): mitigas 45% y contraatacas.
              </div>
            </div>
          ),
        },
      ],
      extraBanner: (
        <ChamferPanel variant="dark" cut="sm" showMarks innerClassName="p-4 space-y-2">
          <p className="font-mono-num text-[11px] uppercase tracking-wider text-[#FFE600]">
            Tabla rápida de efectividad elemental
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-[#CBD2D9]">
            <div className="p-2 bg-white/5 border border-white/10">
              <strong className="text-[#34D399]">Superefectivo (×1.35)</strong>: Fuego → Planta/Acero · Agua → Fuego/Tierra · Eléctrico → Agua · Tierra → Eléctrico/Fuego.
            </div>
            <div className="p-2 bg-white/5 border border-white/10">
              <strong className="text-[#FFE600]">Siniestro, Hada & Dragón</strong>: Siniestro → Psíquico · Hada → Dragón/Siniestro · Dragón → Dragón.
            </div>
            <div className="p-2 bg-white/5 border border-white/10">
              <strong className="text-[#F87171]">Resistido (×0.78)</strong>: Si pegas en desventaja, cambia con Relevo Táctico para darle la vuelta al cruce.
            </div>
          </div>
        </ChamferPanel>
      ),
    };
  }

  if (tab === 'synergies') {
    return {
      badge: 'GUÍA ARENA PKM · APARTADO 2/4',
      title: 'Rareza física, Óptimas y Sinergias de Equipo',
      subtitle:
        'Las copias más raras que saques en Sobres Pokémon luchan más fuerte y los tríos temáticos desbloquean bonos pasivos.',
      steps: [
        {
          number: '01',
          title: 'El acabado físico escala tus stats (hasta +28%)',
          description:
            'Una carta Holo, Starlight o Lenticular tiene más PS, ATQ, DEF y VEL que una Mate. El juego elige automáticamente tu mejor copia.',
          icon: <Sparkles className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
          uiPreview: (
            <div className="p-2.5 bg-[#121721] border border-[#2E3644] space-y-1 text-[10px] font-mono-num text-white">
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">Mate / Satén</span>
                <span>+0% a +2%</span>
              </div>
              <div className="flex justify-between text-[#67E8F9]">
                <span>Holo / Refractor</span>
                <span>+11% a +14%</span>
              </div>
              <div className="flex justify-between text-[#FFE600] font-bold">
                <span>Starlight / Lenticular</span>
                <span>+24% a +28%</span>
              </div>
            </div>
          ),
        },
        {
          number: '02',
          title: 'Bono ★ Armonía Óptima (+8% extra)',
          description:
            'Si la carta tiene su acabado favorito (★ Óptima), suma +8% extra a sus estadísticas y desbloquea la sinergia grupal si llevas 2 o más.',
          icon: <Crown className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
          uiPreview: (
            <div className="p-2.5 bg-[#FFFBEB] dark:bg-[#241E0A] border border-[#D97706] flex items-center justify-between text-[10px] font-mono-num">
              <span className="px-2 py-0.5 bg-[#FFE600] text-[#111316] font-bold">★ Óptima</span>
              <span className="font-bold text-[#92400E] dark:text-[#FFE600]">+8% Estadísticas</span>
            </div>
          ),
        },
        {
          number: '03',
          title: 'Sinergias de Escuadrón (3 cartas)',
          description:
            'Juntar Pokémon temáticos o de 3 tipos distintos otorga energía inicial extra (+1⚡), más ataque, velocidad o defensa automática.',
          icon: <Users className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
          uiPreview: (
            <div className="p-2 bg-[#121721] border border-[#2E3644] space-y-1 text-[9px] font-mono-num text-[#FFE600]">
              <div>◆ Camerino Pikachu → +1⚡ inicial y +15% VEL</div>
              <div>◆ Tríada Elemental (3 tipos) → +10% ATQ</div>
            </div>
          ),
        },
      ],
      extraBanner: (
        <ChamferPanel variant="dark" cut="sm" showMarks innerClassName="p-4 space-y-2.5">
          <p className="font-mono-num text-[11px] uppercase tracking-wider text-[#FFE600]">
            Las 7 Sinergias disponibles al formar equipo
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-[11px] text-[#CBD2D9]">
            <div className="p-2 bg-white/5 border border-white/10">
              <strong className="text-white">Camerino Pikachu</strong> (2+ Pikachus): +1⚡ inicial y +15% VEL.
            </div>
            <div className="p-2 bg-white/5 border border-white/10">
              <strong className="text-white">Vínculo Eeveelution</strong> (2+ Eevees): +14% ATQ y +10% VEL.
            </div>
            <div className="p-2 bg-white/5 border border-white/10">
              <strong className="text-white">Trío Primordial Hoenn</strong> (2+ Groudon/Kyogre/Rayquaza): +16% ATQ y +12% PS.
            </div>
            <div className="p-2 bg-white/5 border border-white/10">
              <strong className="text-white">Leyendas de Kanto 151</strong> (2+ Charizard/Gengar/Mew/etc.): +12% ATQ y +12% DEF.
            </div>
            <div className="p-2 bg-white/5 border border-white/10">
              <strong className="text-white">Corona Paldea & Toxinas</strong> (Clodsire/Mareanie/Tyranitar/etc.): +15% DEF y +10% PS.
            </div>
            <div className="p-2 bg-white/5 border border-white/10">
              <strong className="text-white">Tríada Elemental / Óptima</strong>: 3 tipos distintos (+10% ATQ) o 2+ Óptimas (+1⚡ y +8% stats).
            </div>
          </div>
        </ChamferPanel>
      ),
    };
  }

  if (tab === 'cups') {
    return {
      badge: 'GUÍA ARENA PKM · APARTADO 3/4',
      title: 'Copas Tácticas, Climas y Torre Infinita',
      subtitle:
        'Pon a prueba tu escuadrón contra 6 entrenadores temáticos o sube pisos infinitos por monedas crecientes.',
      steps: [
        {
          number: '01',
          title: 'Las 6 Copas Tácticas del Circuito',
          description:
            'Desde la Copa Kanto Inicial hasta la Cumbre Campeones. Cada copa otorga un gran bono de monedas la primera vez que la superas.',
          icon: <Trophy className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
          uiPreview: (
            <div className="p-2.5 bg-[#F1F3F6] dark:bg-[#1A202B] border border-[#CBD2D9] dark:border-[#323A49] space-y-1.5 text-[10px] font-mono-num">
              <div className="flex items-center justify-between">
                <span className="px-1.5 py-0.5 bg-[#111316] text-[#FFE600] font-bold">COPA 01</span>
                <DiamondPips filled={2} total={5} tone="dark" />
              </div>
              <div className="flex justify-between font-bold text-[#111316] dark:text-white">
                <span>Copa Kanto</span>
                <span className="text-[#B45309] dark:text-[#FFE600]">+145 monedas</span>
              </div>
            </div>
          ),
        },
        {
          number: '02',
          title: 'Climas que potencian tipos (+20%)',
          description:
            'Cada copa y piso tiene clima propio (o un ataque característico lo cambia durante 3 turnos) dando +20% de daño a ciertos tipos.',
          icon: <Sun className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
          uiPreview: (
            <div className="p-2 bg-[#121721] border border-[#2E3644] grid grid-cols-2 gap-1.5 text-[9px] font-mono-num text-white">
              <span className="inline-flex items-center gap-1">
                <Sun className="w-3 h-3 text-[#EA580C]" aria-hidden="true" /> Sol: Fuego/Planta
              </span>
              <span className="inline-flex items-center gap-1">
                <CloudRain className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" /> Lluvia: Agua/Tierra
              </span>
              <span className="inline-flex items-center gap-1">
                <CloudLightning className="w-3 h-3 text-[#FFE600]" aria-hidden="true" /> Eléc/Acero
              </span>
              <span className="inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#A78BFA]" aria-hidden="true" /> Cosmos: Psi/Drag
              </span>
            </div>
          ),
        },
        {
          number: '03',
          title: 'Torre Infinita sin techo',
          description:
            'Enfréntate a escuadrones aleatorios cada vez más fuertes. Cada piso superado registra tu récord personal y da más monedas.',
          icon: <Crown className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
          uiPreview: (
            <div className="p-2.5 bg-[#14171D] border border-[#FFE600]/60 flex items-center justify-between text-[10px] font-mono-num text-white">
              <span className="px-2 py-0.5 bg-[#FFE600] text-[#111316] font-bold">PISO 05</span>
              <span className="text-[#34D399] font-bold">Récord guardado</span>
            </div>
          ),
        },
      ],
      extraBanner: (
        <ChamferPanel variant="dark" cut="sm" showMarks innerClassName="p-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#CBD2D9]">
          <span>
            <strong className="text-[#FFE600]">Consejo del Prof. DAG:</strong> Si completas las 6 copas y mejoras tus acabados con Fusión Óptica o abriendo más Sobres Pokémon, podrás escalar pisos altos en la Torre sin sudar.
          </span>
        </ChamferPanel>
      ),
    };
  }

  return {
    badge: 'GUÍA ARENA PKM · APARTADO 4/4',
    title: 'Salas Privadas 1v1 contra Amigos',
    subtitle:
      'Duelos amistosos en tiempo real usando el sistema de salas por código. Tus cartas nunca se apuestan ni se pierden.',
    steps: [
      {
        number: '01',
        title: 'Crea sala o únete con código de 6 letras',
        description:
          'El anfitrión genera el código (ej. A7X9K2) y lo comparte. Los dos equipos se sincronizan al instante al conectar.',
        icon: <Users className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
        uiPreview: (
          <div className="p-2.5 bg-[#121721] border border-[#2E3644] flex items-center justify-between text-[10px] font-mono-num text-white">
            <span className="px-2 py-0.5 bg-[#FFE600] text-[#111316] font-bold tracking-widest">
              A7X9K2
            </span>
            <span className="text-[#34D399]">2/2 Listos</span>
          </div>
        ),
      },
      {
        number: '02',
        title: 'Órdenes simultáneas a ciegas',
        description:
          'Ambos jugadores eligen su jugada a la vez. Cuando los dos confirman, el turno se resuelve según velocidad (VEL) y prioridades.',
        icon: <Swords className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
        uiPreview: (
          <div className="p-2.5 bg-[#F1F3F6] dark:bg-[#1A202B] border border-[#CBD2D9] dark:border-[#323A49] flex items-center justify-between text-[10px] font-mono-num">
            <span className="text-[#047857] dark:text-[#34D399] font-bold">✓ Orden enviada</span>
            <span className="text-[#64748B]">Resuelve por VEL</span>
          </div>
        ),
      },
      {
        number: '03',
        title: 'Recompensas y revancha rápida',
        description:
          'Tanto ganar (+95 monedas) como participar (+35 monedas) premia ambos entrenadores, con botón directo de revancha.',
        icon: <Coins className="w-4 h-4 text-[#FFE600]" aria-hidden="true" />,
        uiPreview: (
          <div className="p-2.5 bg-[#121721] border border-[#2E3644] flex items-center justify-between text-[10px] font-mono-num text-white">
            <span className="text-[#FFE600] font-bold">Victoria +95 M.</span>
            <span className="px-2 py-0.5 bg-white/10">Revancha</span>
          </div>
        ),
      },
    ],
  };
}

interface SectionHelpModalProps {
  section: HelpSectionId | null;
  balatroUnlocked?: boolean;
  onClose: () => void;
}

export function SectionHelpModal({
  section,
  balatroUnlocked = false,
  onClose,
}: SectionHelpModalProps) {
  const [arenaTab, setArenaTab] = useState<ArenaHelpTabId>('combat');

  useEffect(() => {
    if (section === 'pokemon-arena') {
      setArenaTab('combat');
    }
  }, [section]);

  useEffect(() => {
    if (!section) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [section, onClose]);

  if (!section) return null;
  const guide =
    section === 'pokemon-arena'
      ? getArenaHelpTabGuide(arenaTab)
      : getHelpGuide(section, balatroUnlocked);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B0D11]/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="section-help-title"
      data-testid="section-help-modal"
      data-help-section={section}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl my-auto animate-tactical-enter">
        <ChamferPanel variant="light" cut="lg" showMarks innerClassName="overflow-hidden">
          {/* Dark Tactical Header */}
          <div className="bg-[#14171D] text-white px-5 py-4 sm:px-7 sm:py-5 border-b border-[#2D3440] flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#FFE600]">
                <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{guide.badge}</span>
              </div>
              <h2 id="section-help-title" className="font-display text-xl sm:text-2xl font-bold tracking-tight">
                {guide.title}
              </h2>
              <p className="text-xs sm:text-sm text-[#CBD2D9] max-w-2xl leading-relaxed">
                {guide.subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar ayuda"
              data-testid="help-modal-x-btn"
              className="w-9 h-9 bg-white/10 hover:bg-[#FFE600] text-white hover:text-[#111316] border border-white/20 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Interactive Sub-Tabs for Deep Arena PKM Help */}
          {section === 'pokemon-arena' && (
            <div className="px-5 sm:px-7 py-2.5 bg-[#1A1F29] border-b border-[#2D3440] flex flex-wrap items-center gap-1.5">
              {ARENA_HELP_TABS.map((t) => {
                const active = arenaTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setArenaTab(t.id)}
                    data-testid={`arena-help-tab-${t.id}`}
                    className={`px-3 py-1.5 text-xs font-mono-num font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#FFE600] text-[#111316]'
                        : 'bg-white/5 text-[#CBD2D9] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Step-by-Step Cards + Mini Recreated UI */}
          <div className="p-5 sm:p-7 space-y-5 max-h-[68vh] overflow-y-auto tactical-scroll">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {guide.steps.map((step) => (
                <div
                  key={step.number}
                  className="bg-[#FFFFFF] dark:bg-[#161B24] border border-[#CBD2D9] dark:border-[#2E3644] p-4 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-[11px] font-bold px-2 py-0.5 bg-[#111316] text-[#FFE600]">
                        PASO {step.number}
                      </span>
                      <span className="w-7 h-7 bg-[#14171D] border border-[#2E3644] flex items-center justify-center shrink-0">
                        {step.icon}
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-bold text-[#111316] dark:text-[#F8FAFC] leading-snug">
                      {step.title}
                    </h3>
                    <p className="text-xs text-[#525866] dark:text-[#9AA3AF] leading-relaxed">
                      {step.description}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#E5E9EE] dark:border-[#262E3B]">
                    {step.uiPreview}
                  </div>
                </div>
              ))}
            </div>

            {guide.extraBanner}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#DCE1E7] dark:border-[#2E3644]">
              <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
                Puedes volver a abrir esta guía cuando quieras desde el botón <strong className="text-[#111316] dark:text-[#FFE600]">Ayuda</strong> de cada apartado.
              </p>
              <TacticalButton
                type="button"
                variant="hazard"
                size="sm"
                onClick={onClose}
                data-testid="help-modal-close-btn"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Entendido</span>
              </TacticalButton>
            </div>
          </div>
        </ChamferPanel>
      </div>
    </div>
  );
}
