import React, { useEffect, useRef, useState } from 'react';
import { Eye, Flame, Lightbulb, Maximize2, Minimize2, RotateCw, Search, Sun, X } from 'lucide-react';
import { CARD_MAP, WILDCARD_CARD, XENOBLADE3_CARDS, XENOBLADE_CARDS } from '../data/catalog';
import { FINISHES, FINISH_MAP } from '../data/finishes';
import type { CardDefinition, FinishId, OwnedCardInstance } from '../types/cards';
import { soundEngine } from '../utils/soundEngine';
import { CollectibleCard } from './CollectibleCard';
import { DiamondPips, RegistrationMarks, TacticalButton } from './TacticalUI';

interface CardInspectorModalProps {
  instance: OwnedCardInstance | null;
  isWildcardMode?: boolean;
  onClose: () => void;
  onChangeWildcardFinish?: (finishId: FinishId) => void;
}

export function CardInspectorModal({
  instance,
  isWildcardMode = false,
  onClose,
  onChangeWildcardFinish,
}: CardInspectorModalProps) {
  const [rotY, setRotY] = useState(0);
  const [rotX, setRotX] = useState(0);
  const [stagePointer, setStagePointer] = useState({ x: 50, y: 50 });
  const [zoom, setZoom] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loupeActive, setLoupeActive] = useState(false);
  const [loupePos, setLoupePos] = useState({ x: 50, y: 50, visible: false });
  const [uvLight, setUvLight] = useState(false);
  const [lightsOff, setLightsOff] = useState(false);
  const [thermalActive, setThermalActive] = useState(false);
  const [previewCardId, setPreviewCardId] = useState<string>(WILDCARD_CARD.id);
  const [activeFinishId, setActiveFinishId] = useState<FinishId>('lenticular');

  const stageRef = useRef<HTMLDivElement>(null);
  const orbitAreaRef = useRef<HTMLDivElement>(null);
  const [orbitStageSize, setOrbitStageSize] = useState<{ width: number; height: number } | null>(null);
  const draggingRef = useRef<{ active: boolean; startX: number; startY: number; baseRotY: number; baseRotX: number }>({
    active: false,
    startX: 0,
    startY: 0,
    baseRotY: 0,
    baseRotX: 0,
  });

  const sessionKey = isWildcardMode ? 'wildcard' : instance?.instanceId ?? '';

  useEffect(() => {
    if (!sessionKey) return;
    setRotY(0);
    setRotX(0);
    setZoom(1);
    setIsFullscreen(false);
    setLoupeActive(false);
    setUvLight(false);
    setLightsOff(false);
    setThermalActive(false);
    if (isWildcardMode) {
      setPreviewCardId(WILDCARD_CARD.id);
      setActiveFinishId(instance?.finishId ?? 'lenticular');
    } else if (instance) {
      setPreviewCardId(instance.cardId);
      setActiveFinishId(instance.finishId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey, isWildcardMode]);

  useEffect(() => {
    if (!instance && !isWildcardMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isFullscreen) {
          setIsFullscreen(false);
        } else {
          onClose();
        }
      } else if (
        (e.key === 'f' || e.key === 'F') &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        setIsFullscreen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [instance, isWildcardMode, isFullscreen, onClose]);

  useEffect(() => {
    if (!sessionKey) return;
    const el = stageRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const normalizedDelta =
        e.deltaMode === 1 ? e.deltaY * 28 : e.deltaMode === 2 ? e.deltaY * 240 : e.deltaY;
      const step = -normalizedDelta * 0.0022;
      setZoom((prev) => Math.max(0.8, Math.min(3.0, Number((prev + step).toFixed(3)))));
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [sessionKey]);

  useEffect(() => {
    if (!sessionKey) return;
    const el = orbitAreaRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 2 && h > 2) {
        setOrbitStageSize((prev) => (prev && prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [sessionKey, isFullscreen]);

  if (!instance && !isWildcardMode) return null;

  const cardDef: CardDefinition = CARD_MAP[previewCardId] ?? WILDCARD_CARD;
  const finishSpec = FINISH_MAP[activeFinishId];
  const serial = instance?.serial ?? 0;
  const pulledAt = instance?.pulledAt;

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (loupeActive) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      baseRotY: rotY,
      baseRotX: rotX,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const stagePx = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const stagePy = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));

    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const zoomedW = 260 * zoom;
    const zoomedH = 363 * zoom;
    const cardPx = Math.max(0, Math.min(100, 50 + ((e.clientX - cx) / zoomedW) * 100));
    const cardPy = Math.max(0, Math.min(100, 50 + ((e.clientY - cy) / zoomedH) * 100));

    setStagePointer({ x: cardPx, y: cardPy });
    if (loupeActive) {
      setLoupePos({ x: stagePx, y: stagePy, visible: true });
      return;
    }
    if (!draggingRef.current.active) return;
    const dx = e.clientX - draggingRef.current.startX;
    const dy = e.clientY - draggingRef.current.startY;
    setRotY(draggingRef.current.baseRotY + dx * 0.55);
    setRotX(Math.max(-35, Math.min(35, draggingRef.current.baseRotX - dy * 0.35)));
  };

  const handleStagePointerUp = () => {
    draggingRef.current.active = false;
  };

  const handleFlip180 = () => {
    soundEngine.playCardSnap();
    setRotY((prev) => (Math.abs(prev % 360) > 90 && Math.abs(prev % 360) < 270 ? 0 : 180));
  };

  const handleSelectFinish = (fid: FinishId) => {
    soundEngine.playCardSnap();
    setActiveFinishId(fid);
    onChangeWildcardFinish?.(fid);
  };

  const previewChoices: CardDefinition[] = [WILDCARD_CARD, ...XENOBLADE_CARDS, ...XENOBLADE3_CARDS];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Inspector 360 de ${cardDef.title}`}
      className={`fixed inset-0 z-50 bg-black/90 flex items-center justify-center ${
        isFullscreen ? 'p-0 overflow-hidden' : 'p-4 md:p-8 overflow-y-auto'
      }`}
      data-testid="card-inspector-modal"
      data-fullscreen={isFullscreen ? 'true' : 'false'}
      data-zoom={zoom.toFixed(2)}
    >
      <div
        className={`animate-tactical-enter ${
          isFullscreen ? 'w-screen h-screen' : 'w-full max-w-6xl p-[1px] chamfer-lg bg-[#3B414D]'
        }`}
      >
        <div
          className={`bg-[#14171D] text-[#F8FAFC] grid grid-cols-1 ${
            isFullscreen ? 'w-screen h-screen' : 'w-full h-full chamfer-lg lg:grid-cols-12'
          }`}
        >
        {/* Left/Center 360° Stage */}
        <div
          ref={stageRef}
          data-testid="inspector-360-stage"
          className={`relative flex flex-col items-center justify-center p-6 transition-colors duration-300 ${
            isFullscreen
              ? 'col-span-1 w-full h-screen min-h-screen'
              : 'lg:col-span-7 min-h-[460px] md:min-h-[560px] border-b lg:border-b-0 lg:border-r border-[#3B414D]'
          } ${lightsOff ? 'bg-[#050608]' : 'bg-[#1A1D23]'}`}
          style={{
            backgroundImage: lightsOff
              ? 'none'
              : 'linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
        >
          <RegistrationMarks tone="light" />
          {/* Top Stage Bar */}
          <div className="absolute top-4 inset-x-4 flex flex-wrap items-center justify-between gap-3 z-20">
            <div className="flex items-center gap-2.5 text-xs">
              <span className="w-2 h-2 bg-[#FFE600] shrink-0" aria-hidden="true" />
              <span className="hidden sm:block w-20 h-2.5 tactical-ruler-light" aria-hidden="true" />
              <DiamondPips filled={3} total={5} tone="light" />
              <span className="font-mono-num text-[#FFE600]">{Math.round(((rotY % 360) + 360) % 360)}°</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleFlip180}
                className="chamfer-btn px-3 py-1.5 text-xs font-medium bg-[#272D38] hover:bg-[#363E4D] text-white flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Voltear</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRotX(0);
                  setRotY(0);
                  setZoom(1);
                }}
                className="chamfer-btn px-3 py-1.5 text-xs font-medium bg-[#272D38] hover:bg-[#363E4D] text-white whitespace-nowrap cursor-pointer transition-colors"
              >
                Centrar
              </button>
              <button
                type="button"
                onClick={() => setIsFullscreen((v) => !v)}
                data-testid="inspector-fullscreen-btn"
                aria-pressed={isFullscreen}
                aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa 360°'}
                className={`chamfer-btn px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  isFullscreen
                    ? 'bg-[#FFE600] text-[#111316]'
                    : 'bg-[#272D38] hover:bg-[#FFE600] text-white hover:text-[#111316]'
                }`}
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{isFullscreen ? 'Salir' : 'Pantalla completa'}</span>
              </button>
              {isFullscreen && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Cerrar inspector"
                  className="chamfer-sm p-1.5 bg-[#272D38] text-[#CBD2D9] hover:text-[#111316] hover:bg-[#FFE600] cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* 360° Interactive Orbit Area */}
          <div
            ref={orbitAreaRef}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerLeave={() => {
              handleStagePointerUp();
              setLoupePos((p) => ({ ...p, visible: false }));
            }}
            className={`relative flex items-center justify-center w-full touch-none overflow-hidden ${
              isFullscreen ? 'flex-1 min-h-0' : 'h-[380px] md:h-[440px]'
            } ${loupeActive ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
          >
            {(() => {
              const zoomedW = Math.round(260 * zoom);
              const zoomedH = Math.round(363 * zoom);
              const loupeZoom = 2.2;
              const loupeCardW = Math.round(zoomedW * loupeZoom);
              const loupeCardH = Math.round(zoomedH * loupeZoom);
              const loupeLeft = Math.round(72 - (stagePointer.x / 100) * loupeCardW);
              const loupeTop = Math.round(72 - (stagePointer.y / 100) * loupeCardH);

              return (
                <>
                  <div className="relative w-[260px] h-[363px] shrink-0">
                    <CollectibleCard
                      card={cardDef}
                      finishId={activeFinishId}
                      serial={serial || 1}
                      pulledAt={pulledAt}
                      size="lg"
                      interactiveTilt={false}
                      externalTilt={{ x: rotX, y: rotY }}
                      externalPointer={stagePointer}
                      enableWebGL={true}
                      zoom={zoom}
                      inspectorStageSize={orbitStageSize}
                      baseCardHeight={363}
                      highResArtwork={true}
                      uvLightActive={uvLight}
                      lightsOffActive={lightsOff}
                      thermalActive={thermalActive}
                    />
                  </div>

                  {/* Virtual Loupe Overlay (Crisp Native-Pixel Magnified HD Readout) */}
                  {loupeActive && loupePos.visible && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute w-36 h-36 rounded-full border-2 border-white/85 overflow-hidden shadow-2xl z-30"
                      style={{
                        left: `calc(${loupePos.x}% - 72px)`,
                        top: `calc(${loupePos.y}% - 72px)`,
                        backgroundColor: '#09090B',
                      }}
                    >
                      <div
                        className="absolute"
                        style={{
                          width: `${loupeCardW}px`,
                          height: `${loupeCardH}px`,
                          left: `${loupeLeft}px`,
                          top: `${loupeTop}px`,
                        }}
                      >
                        <CollectibleCard
                          card={cardDef}
                          finishId={activeFinishId}
                          serial={serial || 1}
                          pulledAt={pulledAt}
                          size="lg"
                          fluidSize
                          interactiveTilt={false}
                          externalTilt={{ x: rotX, y: rotY }}
                          externalPointer={stagePointer}
                          enableWebGL={false}
                          resolutionScale={2.0}
                          highResArtwork={true}
                          uvLightActive={uvLight}
                          lightsOffActive={lightsOff}
                          thermalActive={thermalActive}
                        />
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>

          {/* Bottom Environment Tools */}
          <div className="w-full flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#3B414D] relative z-20">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setLoupeActive((v) => !v)}
                aria-pressed={loupeActive}
                className={`chamfer-btn px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  loupeActive
                    ? 'bg-[#FFE600] text-[#111316]'
                    : 'bg-[#272D38] text-[#E2E8F0] hover:bg-[#363E4D]'
                }`}
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lupa virtual</span>
              </button>
              <button
                type="button"
                onClick={() => setUvLight((v) => !v)}
                aria-pressed={uvLight}
                className={`chamfer-btn px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  uvLight
                    ? 'bg-[#7C3AED] text-white'
                    : 'bg-[#272D38] text-[#E2E8F0] hover:bg-[#363E4D]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Luz UV</span>
              </button>
              <button
                type="button"
                onClick={() => setThermalActive((v) => !v)}
                aria-pressed={thermalActive}
                className={`chamfer-btn px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  thermalActive
                    ? 'bg-[#EA580C] text-white'
                    : 'bg-[#272D38] text-[#E2E8F0] hover:bg-[#363E4D]'
                }`}
              >
                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Calor táctil</span>
              </button>
              <button
                type="button"
                onClick={() => setLightsOff((v) => !v)}
                aria-pressed={lightsOff}
                className={`chamfer-btn px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  lightsOff
                    ? 'bg-[#10B981] text-[#052E16]'
                    : 'bg-[#272D38] text-[#E2E8F0] hover:bg-[#363E4D]'
                }`}
              >
                {lightsOff ? <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" /> : <Sun className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>{lightsOff ? 'Encender luz' : 'Apagar luz'}</span>
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#9AA3AF]">
              <span>Zoom</span>
              <input
                type="range"
                min={0.8}
                max={3.0}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                data-testid="inspector-zoom-slider"
                className="w-24 accent-[#FFE600]"
              />
              <span className="font-mono-num text-[#FFE600] w-9 text-right" data-testid="inspector-zoom-value">
                {zoom.toFixed(1)}x
              </span>
            </label>
          </div>
        </div>

        {/* Right Details & Wildcard 21-Finish Selector */}
        {!isFullscreen && (
        <div className="lg:col-span-5 p-6 flex flex-col justify-between gap-6 max-h-[85vh] overflow-y-auto bg-[#14171D]">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <p className="text-xs text-[#9AA3AF]">
                    {cardDef.series}
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono-num">{cardDef.setNumber}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono-num text-[#FFE600]">#{String(serial || 1).padStart(4, '0')}</span>
                  </p>
                  <DiamondPips filled={Math.max(1, Math.ceil((finishSpec.order / 21) * 5))} total={5} tone="light" />
                </div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-white mt-1.5">
                  {cardDef.title}
                </h2>
                <p className="text-sm text-[#CBD2D9] mt-0.5">{cardDef.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar inspector"
                className="chamfer-sm p-2 border border-[#3B414D] text-[#CBD2D9] hover:text-[#FFE600] hover:border-[#FFE600] cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-sm text-[#9AA3AF] leading-relaxed border-t border-[#2A2F3A] pt-4">
              {cardDef.lore}
            </p>

            {/* Finish Metadata */}
            <div className="border-t border-[#2A2F3A] pt-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#9AA3AF]">Acabado</span>
                <span className="font-medium text-white">
                  {finishSpec.name} ({finishSpec.englishName})
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#9AA3AF]">Categoría</span>
                <span className="text-[#FFE600] font-mono-num">{finishSpec.tier}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#9AA3AF]">Valor de mercado</span>
                <span className="font-mono-num text-white">{finishSpec.sellValue} monedas</span>
              </div>
              {pulledAt && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#9AA3AF]">Fecha de apertura</span>
                  <span className="font-mono-num text-white">
                    {new Date(pulledAt).toLocaleDateString('es-ES')}
                  </span>
                </div>
              )}
              <p className="text-xs text-[#9AA3AF] pt-1 leading-relaxed">{finishSpec.description}</p>
              {activeFinishId === 'thermochromic' && (
                <p className="text-xs text-[#FDBA74] pt-1 leading-relaxed">
                  Desliza el cursor sobre la carta para trazar calor con inercia térmica o activa «Calor táctil» para revelar toda la lámina líquida.
                </p>
              )}
            </div>

            {/* Wildcard Inspector Controls */}
            {isWildcardMode && (
              <div className="border-t border-[#2A2F3A] pt-4 space-y-4">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-white">Carta de prueba</p>
                  <div className="flex flex-wrap gap-1.5">
                    {previewChoices.map((choice) => (
                      <button
                        key={choice.id}
                        type="button"
                        onClick={() => {
                          setPreviewCardId(choice.id);
                          if (choice.defaultFinishId && choice.id !== WILDCARD_CARD.id) {
                            handleSelectFinish(choice.defaultFinishId);
                          }
                        }}
                        className={`chamfer-sm px-2.5 py-1 text-xs whitespace-nowrap cursor-pointer transition-colors ${
                          previewCardId === choice.id
                            ? 'bg-[#FFE600] text-[#111316] font-semibold'
                            : 'bg-[#222732] text-[#CBD2D9] hover:bg-[#323949] hover:text-white'
                        }`}
                      >
                        {choice.title}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-white">Los 21 acabados disponibles</span>
                    <span className="font-mono-num text-[#FFE600]">{finishSpec.order}/21</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {FINISHES.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => handleSelectFinish(f.id)}
                        className={`chamfer-sm px-2.5 py-1.5 text-left text-xs transition-colors truncate cursor-pointer ${
                          activeFinishId === f.id
                            ? 'bg-[#FFE600] text-[#111316] font-semibold'
                            : 'bg-[#1F242E] text-[#CBD2D9] hover:bg-[#2B313F] hover:text-white'
                        }`}
                      >
                        <span className="font-mono-num opacity-70 mr-1">{String(f.order).padStart(2, '0')}</span>
                        <span>{f.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <TacticalButton type="button" variant="hazard" onClick={onClose} className="w-full">
            Volver al estudio
          </TacticalButton>
        </div>
        )}
        </div>
      </div>
    </div>
  );
}
