import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { FINISH_MAP } from '../data/finishes';
import type { CardDefinition, FinishId } from '../types/cards';
import { type CardImageQuality, isCardImageReady } from '../utils/cardCanvasTexture';
import { BLEED_FACTOR } from '../utils/card3dGeometry';
import { formatSerialLabel } from '../utils/cardOverlayCanvas';
import {
  computePointerOptics,
  createThermalFieldState,
  dampValue,
  injectThermalSample,
  stepThermalField,
} from '../utils/shaderMath';
import { sharedShaderEngine } from '../utils/sharedShaderEngine';
import { soundEngine } from '../utils/soundEngine';
import { CardArt } from './CardArt';
import { HoloShaderCanvas, type LiveCardOptics } from './HoloShaderCanvas';
import { Xenoblade3Frame } from './Xenoblade3Frame';

interface CollectibleCardProps {
  card: CardDefinition;
  finishId: FinishId;
  serial?: number;
  pulledAt?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  fluidSize?: boolean;
  flipped?: boolean;
  uvLightActive?: boolean;
  lightsOffActive?: boolean;
  thermalActive?: boolean;
  interactiveTilt?: boolean;
  externalTilt?: { x: number; y: number };
  externalPointer?: { x: number; y: number };
  enableWebGL?: boolean;
  resolutionScale?: number;
  zoom?: number;
  inspectorStageSize?: { width: number; height: number } | null;
  baseCardHeight?: number;
  highResArtwork?: boolean;
  onClick?: () => void;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CollectibleCardProps['size']>, string> = {
  sm: 'w-[140px] aspect-[63/88]',
  md: 'w-[196px] aspect-[63/88]',
  lg: 'w-[260px] aspect-[63/88]',
  xl: 'w-[310px] sm:w-[340px] aspect-[63/88]',
};

const HOVER_MAX_TILT_DEG = 26;

export function CollectibleCard({
  card,
  finishId,
  serial = 1,
  pulledAt,
  size = 'md',
  fluidSize = false,
  flipped = false,
  uvLightActive = false,
  lightsOffActive = false,
  thermalActive = false,
  interactiveTilt = true,
  externalTilt,
  externalPointer,
  enableWebGL = false,
  resolutionScale = 1,
  zoom = 1,
  inspectorStageSize = null,
  baseCardHeight = 363,
  highResArtwork = false,
  onClick,
  className = '',
}: CollectibleCardProps) {
  const [artReady, setArtReady] = useState(
    () => !card.imageUrl || isCardImageReady(card.imageUrl)
  );
  const [webglFailed, setWebglFailed] = useState(false);

  const cardRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const startMsRef = useRef<number>(performance.now());

  const springRef = useRef({
    curNx: 0.5,
    curNy: 0.5,
    tgtNx: 0.5,
    tgtNy: 0.5,
    curActive: 0,
    tgtActive: 0,
    rafId: 0,
    lastMs: 0,
  });

  const liveOpticsRef = useRef<LiveCardOptics>({
    pointerX: 50,
    pointerY: 50,
    tiltX: 0,
    tiltY: 0,
    active: 0,
    thermal: createThermalFieldState(),
    isHoveringThermal: false,
  });

  const isTouchingThermalRef = useRef(false);
  const lastThermalSampleMsRef = useRef(0);
  const holoRequestRenderRef = useRef<(() => void) | null>(null);

  const handleRequestRenderReady = useCallback((fn: (() => void) | null) => {
    holoRequestRenderRef.current = fn;
  }, []);

  const imageQuality: CardImageQuality = highResArtwork ? 'hd' : 'preview';

  const propsRef = useRef({
    card,
    finishId,
    serial,
    pulledAt,
    uvLightActive,
    lightsOffActive,
    thermalActive,
    enableWebGL,
    resolutionScale,
    imageQuality,
    flipped,
  });
  propsRef.current = {
    card,
    finishId,
    serial,
    pulledAt,
    uvLightActive,
    lightsOffActive,
    thermalActive,
    enableWebGL,
    resolutionScale,
    imageQuality,
    flipped,
  };

  const externalRef = useRef({
    tilt: externalTilt,
    pointer: externalPointer,
  });
  externalRef.current = {
    tilt: externalTilt,
    pointer: externalPointer,
  };

  const finish = FINISH_MAP[finishId];
  const isDieCut = finishId === 'die-cut';
  const isThermo = finishId === 'thermochromic';
  const isGlowDark = finishId === 'glow-in-dark';
  const formattedSerial = formatSerialLabel(serial);

  const applyShadowAndCssVars = (
    nx: number,
    ny: number,
    activeVal: number,
    extTilt?: { x: number; y: number }
  ) => {
    const root = cardRef.current;
    const shadow = shadowRef.current;
    if (!root) return;

    const optics = computePointerOptics(nx, ny, HOVER_MAX_TILT_DEG);
    const rx = extTilt ? extTilt.x : optics.rotX;
    const ry = extTilt ? extTilt.y : optics.rotY;

    root.style.setProperty('--px', `${optics.px.toFixed(2)}%`);
    root.style.setProperty('--py', `${optics.py.toFixed(2)}%`);
    root.style.setProperty('--from-center', optics.fromCenter.toFixed(3));
    root.style.setProperty('--ang', `${optics.angleDeg.toFixed(1)}deg`);
    root.style.setProperty('--active', activeVal.toFixed(3));

    if (shadow && !(propsRef.current.lightsOffActive && isGlowDark)) {
      const shX = (-ry * 0.65).toFixed(1);
      const shY = (rx * 0.65 + 6 + activeVal * 12).toFixed(1);
      const blur = (14 + activeVal * 24).toFixed(0);
      const faceCos = Math.max(
        0.18,
        Math.abs(Math.cos(((ry + (propsRef.current.flipped ? 180 : 0)) * Math.PI) / 180))
      );
      const alpha = ((0.16 + activeVal * 0.22) * faceCos).toFixed(2);
      shadow.style.boxShadow = `${shX}px ${shY}px ${blur}px -6px rgba(0, 0, 0, ${alpha})`;
    }
  };

  useEffect(() => {
    liveOpticsRef.current.thermal = createThermalFieldState();
    isTouchingThermalRef.current = false;
    lastThermalSampleMsRef.current = 0;
    holoRequestRenderRef.current?.();
  }, [card.id, finishId, thermalActive]);

  useEffect(() => {
    setArtReady(!card.imageUrl || isCardImageReady(card.imageUrl));
  }, [card.id, card.imageUrl]);

  // Initial / static & prop-change render for shared 3D WebGL archive previews
  useEffect(() => {
    if (enableWebGL) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;

    const extTilt = externalTilt;
    const extPtr = externalPointer;
    const px = extPtr
      ? extPtr.x
      : extTilt
      ? Math.max(5, Math.min(95, 50 + extTilt.y * 1.6))
      : 50;
    const py = extPtr
      ? extPtr.y
      : extTilt
      ? Math.max(5, Math.min(95, 50 - extTilt.x * 1.6))
      : 50;
    const rx = extTilt ? extTilt.x : 0;
    const ry = extTilt ? extTilt.y : 0;
    const hasHeat = liveOpticsRef.current.thermal.nodes.some((n) => n.heat > 0.008);
    const isResting = !extTilt && !extPtr && !hasHeat && !flipped;

    return sharedShaderEngine.renderToCanvas(
      canvas,
      {
        card,
        finishId,
        serial,
        pulledAt,
        flipped,
        activeLift: 0,
        pointerX: px,
        pointerY: py,
        tiltX: rx,
        tiltY: ry,
        uvLightActive,
        lightsOffActive,
        thermalNodes: liveOpticsRef.current.thermal.nodes,
        thermalActive,
        timeSec: 0.4,
        resolutionScale,
        imageQuality,
      },
      isResting,
      () => {
        setWebglFailed(false);
        setArtReady(true);
      },
      () => {
        setWebglFailed(true);
        setArtReady(true);
      }
    );
  }, [
    enableWebGL,
    card,
    finishId,
    serial,
    pulledAt,
    flipped,
    uvLightActive,
    lightsOffActive,
    thermalActive,
    resolutionScale,
    imageQuality,
    externalTilt?.x,
    externalTilt?.y,
    externalPointer?.x,
    externalPointer?.y,
  ]);

  // Sync external tilt / pointer (CardInspectorModal 360°, Showcase shelf, Loupe)
  useEffect(() => {
    if (!externalTilt && !externalPointer) return;
    const nx = externalPointer
      ? externalPointer.x / 100
      : externalTilt
      ? Math.max(0.05, Math.min(0.95, 0.5 + externalTilt.y / 55))
      : 0.5;
    const ny = externalPointer
      ? externalPointer.y / 100
      : externalTilt
      ? Math.max(0.05, Math.min(0.95, 0.5 - externalTilt.x / 55))
      : 0.5;
    applyShadowAndCssVars(nx, ny, 0.9, externalTilt);

    const px = externalPointer
      ? externalPointer.x
      : externalTilt
      ? Math.max(5, Math.min(95, 50 + externalTilt.y * 1.6))
      : 50;
    const py = externalPointer
      ? externalPointer.y
      : externalTilt
      ? Math.max(5, Math.min(95, 50 - externalTilt.x * 1.6))
      : 50;
    liveOpticsRef.current.pointerX = px;
    liveOpticsRef.current.pointerY = py;
    liveOpticsRef.current.tiltX = externalTilt ? externalTilt.x : 0;
    liveOpticsRef.current.tiltY = externalTilt ? externalTilt.y : 0;
    liveOpticsRef.current.active = 0;
    holoRequestRenderRef.current?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalTilt?.x, externalTilt?.y, externalPointer?.x, externalPointer?.y, flipped]);

  // Snappy 60fps spring loop driving 3D WebGL rotation, thermochromic cooling, and shared-shader blits
  const ensureSpringLoop = () => {
    const sp = springRef.current;
    if (sp.rafId) return;
    sp.lastMs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - sp.lastMs) * 0.001));
      sp.lastMs = now;

      const p = propsRef.current;
      const extTilt = externalRef.current.tilt;
      const extPtr = externalRef.current.pointer;

      if (!extTilt) {
        sp.curNx = dampValue(sp.curNx, sp.tgtNx, 24, dt);
        sp.curNy = dampValue(sp.curNy, sp.tgtNy, 24, dt);
        sp.curActive = dampValue(sp.curActive, sp.tgtActive, 18, dt);
        applyShadowAndCssVars(sp.curNx, sp.curNy, sp.curActive);
      }

      const o = extTilt
        ? {
            px: extPtr ? extPtr.x : Math.max(5, Math.min(95, 50 + extTilt.y * 1.6)),
            py: extPtr ? extPtr.y : Math.max(5, Math.min(95, 50 - extTilt.x * 1.6)),
            rotX: extTilt.x,
            rotY: extTilt.y,
          }
        : computePointerOptics(sp.curNx, sp.curNy, HOVER_MAX_TILT_DEG);

      let hasActiveHeat = false;
      if (p.finishId === 'thermochromic') {
        const stepped = stepThermalField(
          liveOpticsRef.current.thermal,
          dt,
          isTouchingThermalRef.current
        );
        liveOpticsRef.current.thermal = stepped.state;
        hasActiveHeat = stepped.hasActiveHeat;
      }

      const activeLift = extTilt ? 0 : sp.curActive;
      liveOpticsRef.current.pointerX = o.px;
      liveOpticsRef.current.pointerY = o.py;
      liveOpticsRef.current.tiltX = o.rotX;
      liveOpticsRef.current.tiltY = o.rotY;
      liveOpticsRef.current.active = activeLift;

      if (p.enableWebGL) {
        holoRequestRenderRef.current?.();
      } else if (previewCanvasRef.current) {
        const isRest =
          !extTilt &&
          !extPtr &&
          !p.flipped &&
          sp.tgtActive === 0 &&
          sp.curActive < 0.015 &&
          !hasActiveHeat &&
          !p.thermalActive;
        sharedShaderEngine.renderToCanvas(
          previewCanvasRef.current,
          {
            card: p.card,
            finishId: p.finishId,
            serial: p.serial,
            pulledAt: p.pulledAt,
            flipped: p.flipped,
            activeLift,
            pointerX: o.px,
            pointerY: o.py,
            tiltX: o.rotX,
            tiltY: o.rotY,
            uvLightActive: p.uvLightActive,
            lightsOffActive: p.lightsOffActive,
            thermalNodes: liveOpticsRef.current.thermal.nodes,
            thermalActive: p.thermalActive,
            timeSec: isRest ? 0.4 : (now - startMsRef.current) * 0.001,
            resolutionScale: p.resolutionScale,
            imageQuality: p.imageQuality,
          },
          isRest
        );
      }

      const springSettled = extTilt
        ? true
        : Math.abs(sp.curNx - sp.tgtNx) < 0.0012 &&
          Math.abs(sp.curNy - sp.tgtNy) < 0.0012 &&
          Math.abs(sp.curActive - sp.tgtActive) < 0.01;

      if (springSettled && !hasActiveHeat) {
        if (!extTilt && sp.tgtActive === 0) {
          applyShadowAndCssVars(0.5, 0.5, 0);
          liveOpticsRef.current.pointerX = 50;
          liveOpticsRef.current.pointerY = 50;
          liveOpticsRef.current.tiltX = 0;
          liveOpticsRef.current.tiltY = 0;
          liveOpticsRef.current.active = 0;
        }
        sp.rafId = 0;
        if (p.enableWebGL) {
          holoRequestRenderRef.current?.();
        } else if (previewCanvasRef.current) {
          const isRest = !extTilt && !extPtr && !p.flipped && !p.thermalActive;
          sharedShaderEngine.renderToCanvas(
            previewCanvasRef.current,
            {
              card: p.card,
              finishId: p.finishId,
              serial: p.serial,
              pulledAt: p.pulledAt,
              flipped: p.flipped,
              activeLift: 0,
              pointerX: extTilt || extPtr ? o.px : 50,
              pointerY: extTilt || extPtr ? o.py : 50,
              tiltX: extTilt ? o.rotX : 0,
              tiltY: extTilt ? o.rotY : 0,
              uvLightActive: p.uvLightActive,
              lightsOffActive: p.lightsOffActive,
              thermalNodes: liveOpticsRef.current.thermal.nodes,
              thermalActive: p.thermalActive,
              timeSec: 0.4,
              resolutionScale: p.resolutionScale,
              imageQuality: p.imageQuality,
            },
            isRest
          );
        }
        return;
      }

      sp.rafId = window.requestAnimationFrame(step);
    };

    sp.rafId = window.requestAnimationFrame(step);
  };

  useEffect(() => {
    return () => {
      if (springRef.current.rafId) {
        window.cancelAnimationFrame(springRef.current.rafId);
        springRef.current.rafId = 0;
      }
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const now = performance.now();

    if (isThermo) {
      const sampleDt = lastThermalSampleMsRef.current
        ? Math.min(0.08, Math.max(0.008, (now - lastThermalSampleMsRef.current) * 0.001))
        : 0.016;
      lastThermalSampleMsRef.current = now;
      isTouchingThermalRef.current = true;
      liveOpticsRef.current.thermal = injectThermalSample(
        liveOpticsRef.current.thermal,
        nx,
        ny,
        sampleDt
      );
      ensureSpringLoop();
    }

    if (interactiveTilt) {
      springRef.current.tgtNx = nx;
      springRef.current.tgtNy = ny;
      springRef.current.tgtActive = 1;
      ensureSpringLoop();
      soundEngine.playTextureBrush(finishId);
    } else if (isThermo) {
      soundEngine.playTextureBrush(finishId);
    }
  };

  const handlePointerLeave = () => {
    if (isThermo) {
      isTouchingThermalRef.current = false;
      lastThermalSampleMsRef.current = 0;
      ensureSpringLoop();
    }
    if (interactiveTilt) {
      springRef.current.tgtNx = 0.5;
      springRef.current.tgtNy = 0.5;
      springRef.current.tgtActive = 0;
      ensureSpringLoop();
    }
  };

  const tiltX = externalTilt ? externalTilt.x : 0;
  const tiltY = externalTilt ? externalTilt.y : 0;
  const lx = externalPointer
    ? externalPointer.x
    : externalTilt
    ? Math.max(5, Math.min(95, 50 + externalTilt.y * 1.6))
    : 50;
  const ly = externalPointer
    ? externalPointer.y
    : externalTilt
    ? Math.max(5, Math.min(95, 50 - externalTilt.x * 1.6))
    : 50;

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={onClick}
      className={`relative select-none hover:z-30 ${
        fluidSize ? 'w-full aspect-[63/88]' : SIZE_CLASSES[size]
      } ${onClick ? 'cursor-pointer' : ''} ${className}`}
      data-card-id={card.id}
      data-finish-id={finishId}
      data-art-ready={artReady ? 'true' : 'false'}
    >
      <span className="sr-only">
        {card.title} · {finish.name} {formattedSerial}
      </span>

      {/* Dynamic Soft Ambient Elevation Halo (hidden when fixed-stage camera handles zoom) */}
      {!inspectorStageSize && (
        <div
          ref={shadowRef}
          aria-hidden="true"
          className={`pointer-events-none absolute inset-[2px] z-0 ${
            isDieCut ? 'card-die-cut-shape' : 'rounded-[4px]'
          }`}
          style={{
            boxShadow:
              lightsOffActive && isGlowDark
                ? '0 0 28px rgba(16, 185, 129, 0.55)'
                : '0 6px 14px -6px rgba(0, 0, 0, 0.22)',
          }}
        />
      )}

      {/* Unified True-3D Beveled WebGL Card Surface */}
      {enableWebGL ? (
        <HoloShaderCanvas
          card={card}
          finishId={finishId}
          serial={serial}
          pulledAt={pulledAt}
          flipped={flipped}
          pointerX={lx}
          pointerY={ly}
          tiltX={tiltX}
          tiltY={tiltY}
          uvLightActive={uvLightActive}
          lightsOffActive={lightsOffActive}
          thermalActive={thermalActive}
          zoom={zoom}
          inspectorStageSize={inspectorStageSize}
          baseCardHeight={baseCardHeight}
          imageQuality={imageQuality}
          liveOpticsRef={liveOpticsRef}
          onRequestRenderReady={handleRequestRenderReady}
          onReadyStateChange={setArtReady}
        />
      ) : (
        <canvas
          ref={previewCanvasRef}
          aria-hidden="true"
          data-testid="holo-preview-canvas"
          className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-20 block transition-opacity duration-200 ${
            artReady ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            width: `${BLEED_FACTOR * 100}%`,
            height: `${BLEED_FACTOR * 100}%`,
          }}
        />
      )}

      {/* Fallback only if browser lacks WebGL */}
      {webglFailed && (
        <div
          className={`absolute inset-0 z-10 overflow-hidden bg-[#141416] border ${
            isDieCut ? 'card-die-cut-shape border-2 border-[#0B0B0C]' : 'rounded-[4px]'
          }`}
          style={{ borderColor: finish.edgeColor }}
        >
          <CardArt
            card={card}
            finishId={finishId}
            tiltY={tiltY}
            lightsOff={lightsOffActive}
          />
          {card.frameTheme && (
            <Xenoblade3Frame
              theme={card.frameTheme}
              finishId={finishId}
              accentHex={card.accentHex}
            />
          )}
        </div>
      )}

      {/* Architectural Loading Veil while preview artwork loads */}
      {card.imageUrl && !artReady && (
        <div
          data-testid="card-hd-loading"
          className={`absolute inset-0 z-30 bg-[#121419] flex flex-col items-center justify-center p-4 text-center pointer-events-none select-none border border-[#2A2F3A] ${
            isDieCut ? 'card-die-cut-shape' : 'rounded-[4px]'
          }`}
        >
          <div className="absolute inset-3 border border-white/12" aria-hidden="true" />
          <div
            aria-hidden="true"
            className="w-8 h-8 chamfer-sm border border-[#FFE600]/45 bg-[#1B1F27] flex items-center justify-center mb-2.5"
          >
            <Loader2 className="w-4 h-4 text-[#FFE600] animate-spin" />
          </div>
          <span className="font-mono-num text-[10px] tracking-[0.14em] uppercase text-[#E2E8F0]">
            Cargando
          </span>
        </div>
      )}
    </div>
  );
}
