import { Check, Coins, Lock, Palette, Sparkles, Sun } from 'lucide-react';
import type { PlayerProfileState, ProfileLightingColorId } from '../types/cards';
import type { BookSeriesProgress } from '../utils/bookLogic';
import {
  buildProfileBackdropStyle,
  buildProfileLightingOverlayStyle,
  buildThemePanelBgSize,
  clampProfileLighting,
  isFrameUnlocked,
  isThemeUnlocked,
  PROFILE_FRAMES,
  PROFILE_LIGHTING_COLORS,
  PROFILE_THEMES,
  resolveProfileFrame,
  resolveProfilePanelStyle,
  resolveProfileTheme,
  type ProfilePanelStyle,
  type ProfileThemeCategory,
} from '../utils/profileCosmetics';
import { soundEngine } from '../utils/soundEngine';
import { ProfileThemeBackdrop } from './ProfileThemeBackdrop';
import { ProfileTitleTag } from './ProfileTitleTag';
import { ChamferPanel } from './TacticalUI';

interface ProfileThemesTabProps {
  profile: PlayerProfileState;
  coins: number;
  unlockedAchievements: string[];
  seriesProgress: Record<string, BookSeriesProgress>;
  onSelectTheme: (themeId: string) => void;
  onPurchaseTheme: (themeId: string) => void;
  onSelectFrame: (frameId: string) => void;
  onPurchaseFrame: (frameId: string) => void;
  onUpdateLighting: (next: {
    color?: ProfileLightingColorId;
    intensity?: number;
    vignette?: boolean;
  }) => void;
  onUpdatePanelStyle: (style: ProfilePanelStyle) => void;
}

const THEME_CATEGORY_LABELS: Record<ProfileThemeCategory, string> = {
  clasico: 'Clásicos y Materiales',
  serie: 'Temas de Series',
  especial: 'Especiales',
};

export function ProfileThemesTab({
  profile,
  coins,
  unlockedAchievements,
  seriesProgress,
  onSelectTheme,
  onPurchaseTheme,
  onSelectFrame,
  onPurchaseFrame,
  onUpdateLighting,
  onUpdatePanelStyle,
}: ProfileThemesTabProps) {
  const activeTheme = resolveProfileTheme(profile.profileThemeId);
  const activeFrame = resolveProfileFrame(profile.profileFrameId);
  const lighting = clampProfileLighting(profile.profileLighting);
  const panelStyle = resolveProfilePanelStyle(profile.profilePanelStyle);

  return (
    <div className="p-4 sm:p-6 space-y-5" data-testid="profile-themes-tab-panel">
      {/* Live Theme + Frame + Lighting Preview */}
      <div
        className="relative overflow-hidden chamfer-lg p-5 sm:p-6 transition-all"
        style={{
          ...buildProfileBackdropStyle(activeTheme),
          border: activeFrame.borderCss,
          boxShadow: activeFrame.boxShadow,
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={buildProfileLightingOverlayStyle(lighting)}
        />
        <ProfileThemeBackdrop
          themeId={activeTheme.id}
          accentHex={activeTheme.accentHex}
          isDarkTone={activeTheme.isDarkTone}
          density="preview"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1.5"
          style={{ background: activeTheme.accentBarCss }}
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span
              className={`font-mono-num text-[10px] uppercase tracking-[0.16em] ${
                activeTheme.isDarkTone ? 'text-white/75' : 'text-[#475569]'
              }`}
            >
              VISTA PREVIA · {activeTheme.name} · Marco {activeFrame.name}
            </span>
            <h3
              className={`font-display text-2xl font-bold ${
                activeTheme.isDarkTone ? 'text-white' : 'text-[#111316]'
              }`}
            >
              {profile.username}
            </h3>
            {profile.equippedTitleId && (
              <ProfileTitleTag titleId={profile.equippedTitleId} size="sm" />
            )}
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 chamfer-sm bg-black/65 border border-[#FFE600]/60 text-[#FFE600] font-mono-num text-sm font-bold">
            <Coins className="w-4 h-4" aria-hidden="true" />
            <span>{coins.toLocaleString('es-ES')} monedas</span>
          </div>
        </div>
      </div>

      {/* Panel Surface Style Selector: Classic neutral vs Theme-adapted contrasted backdrop */}
      <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
            <div>
              <h4 className="font-display text-sm font-bold">Estilo de las tarjetas internas</h4>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Elige si las cajas del perfil usan fondo neutro o una versión con contraste del tema.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            data-testid="panel-style-classic-btn"
            aria-pressed={panelStyle === 'classic'}
            onClick={() => {
              soundEngine.playUiSwitch('select');
              onUpdatePanelStyle('classic');
            }}
            className={`profile-theme-inner-card text-left p-3 chamfer-sm border flex items-center gap-3 transition-all cursor-pointer ${
              panelStyle === 'classic'
                ? 'border-[#111316] dark:border-[#FFE600] ring-2 ring-[#FFE600]/65 bg-white dark:bg-[#151D2B]'
                : 'border-[#CBD5E1] dark:border-[#2A3446] bg-white/75 dark:bg-[#151D2B]/70 hover:border-[#FFE600]/70'
            }`}
          >
            <div
              aria-hidden="true"
              className="w-12 h-10 shrink-0 chamfer-sm border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#161A22] flex flex-col justify-center gap-1 p-1.5"
            >
              <span className="h-1.5 w-3/4 rounded-full bg-[#111316]/70 dark:bg-white/70" />
              <span className="h-1.5 w-1/2 rounded-full bg-[#94A3B8]/60" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-xs font-bold">Clásico</span>
                {panelStyle === 'classic' && (
                  <Check className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
                )}
              </div>
              <p className="text-[10.5px] text-[#64748B] dark:text-[#94A3B8] leading-snug mt-0.5">
                Fondo limpio sincronizado con modo claro u oscuro.
              </p>
            </div>
          </button>

          <button
            type="button"
            data-testid="panel-style-theme-btn"
            aria-pressed={panelStyle === 'theme'}
            onClick={() => {
              soundEngine.playUiSwitch('select');
              onUpdatePanelStyle('theme');
            }}
            className={`profile-theme-inner-card text-left p-3 chamfer-sm border flex items-center gap-3 transition-all cursor-pointer ${
              panelStyle === 'theme'
                ? 'border-[#111316] dark:border-[#FFE600] ring-2 ring-[#FFE600]/65 bg-white dark:bg-[#151D2B]'
                : 'border-[#CBD5E1] dark:border-[#2A3446] bg-white/75 dark:bg-[#151D2B]/70 hover:border-[#FFE600]/70'
            }`}
          >
            <div
              aria-hidden="true"
              className="w-12 h-10 shrink-0 chamfer-sm border flex flex-col justify-center gap-1 p-1.5"
              style={{
                borderColor: activeTheme.borderHex,
                backgroundImage: activeTheme.isDarkTone
                  ? `linear-gradient(160deg, rgba(6,9,16,0.56) 0%, rgba(10,14,24,0.72) 100%), ${activeTheme.backdropCss}`
                  : `linear-gradient(160deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.5) 100%), ${activeTheme.backdropCss}`,
                backgroundSize: buildThemePanelBgSize(activeTheme),
              }}
            >
              <span
                className={`h-1.5 w-3/4 rounded-full ${
                  activeTheme.isDarkTone ? 'bg-white/85' : 'bg-[#111316]/80'
                }`}
              />
              <span
                className="h-1.5 w-1/2 rounded-full"
                style={{ backgroundColor: activeTheme.accentHex }}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-xs font-bold">Adaptar al tema</span>
                {panelStyle === 'theme' && (
                  <Check className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
                )}
              </div>
              <p className="text-[10.5px] text-[#64748B] dark:text-[#94A3B8] leading-snug mt-0.5">
                Usa el fondo del tema con contraste para mejor lectura.
              </p>
            </div>
          </button>
        </div>
      </ChamferPanel>

      {/* Adjustable Lighting */}
      <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-[#DCE2EA] dark:border-[#283244] pb-2">
          <div className="flex items-center gap-2">
            <Sun className="w-4 h-4 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
            <h4 className="font-display text-sm font-bold">Iluminación del perfil</h4>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiSwitch('toggle');
              onUpdateLighting({ vignette: !lighting.vignette });
            }}
            className={`px-2.5 py-1 chamfer-sm text-[11px] font-mono-num font-bold border transition-colors cursor-pointer ${
              lighting.vignette
                ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] border-[#111316]'
                : 'bg-white dark:bg-[#161E2E] text-[#475569] dark:text-[#CBD5E1] border-[#CBD5E1] dark:border-[#334155]'
            }`}
          >
            Viñeta: {lighting.vignette ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          <div className="space-y-2">
            <span className="font-mono-num text-[10px] uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
              Color del foco
            </span>
            <div className="flex flex-wrap gap-2">
              {PROFILE_LIGHTING_COLORS.map((preset) => {
                const active = lighting.color === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playUiSwitch('select');
                      onUpdateLighting({ color: preset.id });
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 chamfer-sm border text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] border-[#111316] dark:border-[#FFE600]'
                        : 'bg-white dark:bg-[#151D2B] border-[#CBD5E1] dark:border-[#2E384A] hover:border-[#111316] dark:hover:border-[#FFE600]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-black/30 shrink-0"
                      style={{ backgroundColor: preset.swatchHex }}
                      aria-hidden="true"
                    />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono-num text-[10px] uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                Intensidad
              </span>
              <span className="font-mono-num text-xs font-bold">{lighting.intensity}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={lighting.intensity}
              onChange={(e) => onUpdateLighting({ intensity: Number(e.target.value) })}
              className="w-full accent-[#111316] dark:accent-[#FFE600] cursor-pointer"
            />
          </div>
        </div>
      </ChamferPanel>

      {/* Themes Shop */}
      <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-4 sm:p-5 space-y-4">
        <div className="border-b border-[#DCE2EA] dark:border-[#283244] pb-2 flex items-center gap-2">
          <Palette className="w-4 h-4 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
          <div>
            <h4 className="font-display text-base font-bold">Fondos y temas del perfil</h4>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Personaliza la atmósfera de tu expediente público. Los temas de series requieren completar su serie en el Libro.
            </p>
          </div>
        </div>

        <div className="space-y-5">
          {(['clasico', 'serie', 'especial'] as ProfileThemeCategory[]).map((cat) => {
            const list = PROFILE_THEMES.filter((t) => t.category === cat);
            return (
              <div key={cat} className="space-y-2.5">
                <h5 className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                  {THEME_CATEGORY_LABELS[cat]}
                </h5>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {list.map((theme) => {
                    const unlocked = isThemeUnlocked(
                      theme,
                      profile.unlockedThemeIds,
                      unlockedAchievements
                    );
                    const equipped = activeTheme.id === theme.id;
                    const reqSeriesIds = theme.requiredBookSeriesIds ?? [];
                    const reqEntries = reqSeriesIds
                      .map((id) => seriesProgress[id])
                      .filter((entry): entry is BookSeriesProgress => Boolean(entry));
                    const seriesComplete =
                      reqSeriesIds.length === 0 ||
                      reqSeriesIds.every((id) => Boolean(seriesProgress[id]?.complete));
                    const reqPlaced = reqEntries.reduce((sum, e) => sum + e.placed, 0);
                    const reqTotal = reqEntries.reduce((sum, e) => sum + e.total, 0);
                    const reqPct = reqTotal > 0 ? Math.min(100, Math.round((reqPlaced / reqTotal) * 100)) : 0;
                    const reqLabel =
                      reqEntries.length > 0
                        ? reqEntries.map((e) => e.title).join(' y ')
                        : 'la serie';
                    const canAfford = coins >= theme.cost;
                    const canBuy = seriesComplete && canAfford;

                    return (
                      <div
                        key={theme.id}
                        data-testid={`profile-theme-card-${theme.id}`}
                        className={`chamfer-sm overflow-hidden border transition-all flex flex-col ${
                          equipped
                            ? 'border-[#111316] dark:border-[#FFE600] ring-2 ring-[#FFE600]/60'
                            : 'border-[#CBD5E1] dark:border-[#2A3446]'
                        }`}
                      >
                        <div
                          className="h-16 relative overflow-hidden flex items-end p-2.5"
                          style={buildProfileBackdropStyle(theme)}
                        >
                          <ProfileThemeBackdrop
                            themeId={theme.id}
                            accentHex={theme.accentHex}
                            isDarkTone={theme.isDarkTone}
                            density="compact"
                          />
                          <div
                            aria-hidden="true"
                            className="absolute inset-x-0 top-0 h-1"
                            style={{ background: theme.accentBarCss }}
                          />
                          <span
                            className={`relative z-10 font-display text-sm font-bold leading-tight drop-shadow ${
                              theme.isDarkTone ? 'text-white' : 'text-[#111316]'
                            }`}
                          >
                            {theme.name}
                          </span>
                        </div>
                        <div className="profile-theme-inner-card p-2.5 bg-white dark:bg-[#151D2B] flex-1 flex flex-col justify-between gap-2.5">
                          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                            {theme.description}
                          </p>
                          {equipped ? (
                            <div className="inline-flex items-center justify-center gap-1.5 py-1.5 chamfer-sm bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] text-[11px] font-bold">
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Equipado</span>
                            </div>
                          ) : unlocked ? (
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playUiSwitch('select');
                                onSelectTheme(theme.id);
                              }}
                              className="w-full py-1.5 chamfer-sm border border-[#111316] dark:border-[#475569] hover:bg-[#FFE600] hover:text-[#111316] hover:border-[#111316] text-[11px] font-bold transition-colors cursor-pointer"
                            >
                              Usar tema
                            </button>
                          ) : (
                            <div className="space-y-1.5">
                              {!seriesComplete && reqTotal > 0 && (
                                <div className="space-y-1 p-1.5 chamfer-sm bg-slate-100 dark:bg-[#0F141F] border border-[#CBD5E1] dark:border-[#283244]">
                                  <div className="flex items-center justify-between gap-1 text-[9.5px] font-mono-num">
                                    <span className="truncate font-bold text-[#475569] dark:text-[#CBD5E1]">
                                      Libro: {reqLabel}
                                    </span>
                                    <span className="shrink-0 font-bold text-[#B45309] dark:text-[#FFE600]">
                                      {reqPlaced}/{reqTotal}
                                    </span>
                                  </div>
                                  <div className="h-1.5 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                                    <div
                                      className="h-full rounded-full transition-all"
                                      style={{
                                        width: `${reqPct}%`,
                                        backgroundColor: theme.accentHex,
                                      }}
                                    />
                                  </div>
                                </div>
                              )}
                              <button
                                type="button"
                                disabled={!canBuy}
                                onClick={() => {
                                  if (!canBuy) return;
                                  soundEngine.playCardSnap();
                                  onPurchaseTheme(theme.id);
                                }}
                                data-testid={`buy-theme-${theme.id}`}
                                className={`w-full inline-flex items-center justify-center gap-1.5 py-1.5 chamfer-sm text-[11px] font-bold transition-colors ${
                                  canBuy
                                    ? 'bg-[#FFE600] text-[#111316] border border-[#111316] hover:brightness-105 cursor-pointer'
                                    : 'bg-[#E2E8F0] dark:bg-[#1E2532] text-[#64748B] cursor-not-allowed'
                                }`}
                              >
                                {canBuy ? (
                                  <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                                ) : (
                                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                                )}
                                <span>
                                  {!seriesComplete
                                    ? `Completa la serie (${reqPlaced}/${reqTotal})`
                                    : `${theme.cost.toLocaleString('es-ES')} monedas`}
                                </span>
                              </button>
                              {!seriesComplete && (
                                <p className="text-[9.5px] font-mono-num text-center text-[#64748B] dark:text-[#94A3B8]">
                                  Precio al desbloquear: {theme.cost.toLocaleString('es-ES')} monedas
                                </p>
                              )}
                              {seriesComplete && theme.achievementUnlockHint && (
                                <p className="text-[9.5px] font-mono-num text-center text-[#64748B] dark:text-[#94A3B8]">
                                  {theme.achievementUnlockHint}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </ChamferPanel>

      {/* Frames Shop */}
      <ChamferPanel variant="light" cut="md" showMarks innerClassName="p-4 sm:p-5 space-y-4">
        <div className="border-b border-[#DCE2EA] dark:border-[#283244] pb-2 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#B45309] dark:text-[#FFE600]" aria-hidden="true" />
          <div>
            <h4 className="font-display text-base font-bold">Marcos del perfil</h4>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Bordes especiales y halos luminosos que rodean tu perfil público (1.000 – 22.000 monedas).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PROFILE_FRAMES.map((frame) => {
            const unlocked = isFrameUnlocked(frame, profile.unlockedFrameIds);
            const equipped = activeFrame.id === frame.id;
            const canAfford = coins >= frame.cost;

            return (
              <div
                key={frame.id}
                data-testid={`profile-frame-card-${frame.id}`}
                className="profile-theme-inner-card p-3 chamfer-sm bg-white dark:bg-[#151D2B] flex flex-col justify-between gap-2.5"
                style={{
                  border: frame.borderCss,
                  boxShadow: equipped ? frame.boxShadow : undefined,
                }}
              >
                <div className="space-y-1">
                  <div className="font-display text-sm font-bold">{frame.name}</div>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                    {frame.description}
                  </p>
                </div>

                {equipped ? (
                  <div className="inline-flex items-center justify-center gap-1 py-1.5 chamfer-sm bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] text-[11px] font-bold">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Equipado</span>
                  </div>
                ) : unlocked ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiSwitch('select');
                      onSelectFrame(frame.id);
                    }}
                    className="w-full py-1.5 chamfer-sm border border-[#111316] dark:border-[#475569] hover:bg-[#FFE600] hover:text-[#111316] text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    Equipar marco
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => {
                      soundEngine.playCardSnap();
                      onPurchaseFrame(frame.id);
                    }}
                    data-testid={`buy-frame-${frame.id}`}
                    className={`w-full inline-flex items-center justify-center gap-1 py-1.5 chamfer-sm text-[11px] font-bold transition-colors ${
                      canAfford
                        ? 'bg-[#FFE600] text-[#111316] border border-[#111316] hover:brightness-105 cursor-pointer'
                        : 'bg-[#E2E8F0] dark:bg-[#1E2532] text-[#64748B] cursor-not-allowed'
                    }`}
                  >
                    {canAfford ? (
                      <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{frame.cost.toLocaleString('es-ES')}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </ChamferPanel>
    </div>
  );
}
