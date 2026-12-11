import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { FINISH_MAP } from '../data/finishes';
import type { CardDefinition, FinishId } from '../types/cards';
import { isCardImageReady } from '../utils/cardCanvasTexture';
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
  flipped?: boolean;
  uvLightActive?: boolean;
  lightsOffActive?: boolean;
  thermalActive?: boolean;
  interactiveTilt?: boolean;
  externalTilt?: { x: number; y: number };
  externalPointer?: { x: number; y: number };
  enableWebGL?: boolean;
  resolutionScale?: number;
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
  flipped = false,
  uvLightActive = false,
  lightsOffActive = false,
  thermalActive = false,
  interactiveTilt = true,
  externalTilt,
  externalPointer,
  enableWebGL = false,
  resolutionScale = 1,
  onClick,
  className = '',
}: CollectibleCardProps) {
  const [artReady, setArtReady] = useState(
    () => !card.imageUrl || isCardImageReady(card.imageUrl)
  );
  const cardRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const faceRef = useRef<HTMLDivElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const thermalSecretRef = useRef<HTMLDivElement>(null);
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
    thermal: createThermalFieldState(),
    isHoveringThermal: false,
  });

  const isTouchingThermalRef = useRef(false);
  const lastThermalSampleMsRef = useRef(0);
  const holoRequestRenderRef = useRef<(() => void) | null>(null);

  const handleRequestRenderReady = useCallback((fn: (() => void) | null) => {
    holoRequestRenderRef.current = fn;
  }, []);

  const propsRef = useRef({
    card,
    finishId,
    uvLightActive,
    lightsOffActive,
    thermalActive,
    enableWebGL,
    resolutionScale,
    flipped,
  });
  propsRef.current = {
    card,
    finishId,
    uvLightActive,
    lightsOffActive,
    thermalActive,
    enableWebGL,
    resolutionScale,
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

  const applyTransformAndShadow = (
    nx: number,
    ny: number,
    activeVal: number,
    extTilt?: { x: number; y: number }
  ) => {
    const root = cardRef.current;
    const inner = innerRef.current;
    const face = faceRef.current;
    if (!root || !inner) return;

    const optics = computePointerOptics(nx, ny, HOVER_MAX_TILT_DEG);
    const rx = extTilt ? extTilt.x : optics.rotX;
    const ry = extTilt ? extTilt.y : optics.rotY;
    const scale = extTilt ? 1 : 1 + activeVal * 0.048;
    const liftZ = extTilt ? 0 : activeVal * 14;

    root.style.setProperty('--px', `${optics.px.toFixed(2)}%`);
    root.style.setProperty('--py', `${optics.py.toFixed(2)}%`);
    root.style.setProperty('--bgx', `${optics.bgX.toFixed(2)}%`);
    root.style.setProperty('--bgy', `${optics.bgY.toFixed(2)}%`);
    root.style.setProperty('--from-center', optics.fromCenter.toFixed(3));
    root.style.setProperty('--ang', `${optics.angleDeg.toFixed(1)}deg`);
    root.style.setProperty('--active', activeVal.toFixed(3));

    inner.style.transform = `translate3d(0, 0, ${liftZ.toFixed(1)}px) scale3d(${scale.toFixed(
      4
    )}, ${scale.toFixed(4)}, 1) rotateX(${rx.toFixed(2)}deg) rotateY(${(
      ry + (propsRef.current.flipped ? 180 : 0)
    ).toFixed(2)}deg)`;

    if (face && !(propsRef.current.lightsOffActive && isGlowDark)) {
      const shX = (-ry * 0.85).toFixed(1);
      const shY = (rx * 0.85 + 6 + activeVal * 14).toFixed(1);
      const blur = (12 + activeVal * 26).toFixed(0);
      const alpha = (0.18 + activeVal * 0.24).toFixed(2);
      face.style.boxShadow = `${shX}px ${shY}px ${blur}px -6px rgba(0, 0, 0, ${alpha})`;
    }
  };

  // Reset thermal field when card or finish changes
  useEffect(() => {
    liveOpticsRef.current.thermal = createThermalFieldState();
    isTouchingThermalRef.current = false;
    lastThermalSampleMsRef.current = 0;
    if (thermalSecretRef.current) {
      const op = thermalActive ? 1 : 0;
      thermalSecretRef.current.style.opacity = String(op);
      thermalSecretRef.current.style.transform = `translate3d(0, ${thermalActive ? 0 : -4}px, 0)`;
    }
    holoRequestRenderRef.current?.();
  }, [card.id, finishId, thermalActive]);

  useEffect(() => {
    setArtReady(!card.imageUrl || isCardImageReady(card.imageUrl));
  }, [card.id, card.imageUrl]);

  // Initial / static & prop-change render for shared WebGL archive previews (exact parity with 360° Inspector)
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
    const isResting = !extTilt && !extPtr && !hasHeat;

    return sharedShaderEngine.renderToCanvas(
      canvas,
      {
        card,
        finishId,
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
      },
      isResting,
      () => setArtReady(true),
      () => setArtReady(true)
    );
  }, [
    enableWebGL,
    card,
    finishId,
    uvLightActive,
    lightsOffActive,
    thermalActive,
    resolutionScale,
    externalTilt?.x,
    externalTilt?.y,
    externalPointer?.x,
    externalPointer?.y,
  ]);

  // Sync external tilt / pointer (used by CardInspectorModal 360° stage, Showcase shelf, and Loupe)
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
    applyTransformAndShadow(nx, ny, 0.9, externalTilt);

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
    holoRequestRenderRef.current?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalTilt?.x, externalTilt?.y, externalPointer?.x, externalPointer?.y, flipped]);

  // Smooth 60fps imperative loop for interactive pointer tilt, thermochromic cooling, and shared-shader blits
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
        sp.curNx = dampValue(sp.curNx, sp.tgtNx, 13, dt);
        sp.curNy = dampValue(sp.curNy, sp.tgtNy, 13, dt);
        sp.curActive = dampValue(sp.curActive, sp.tgtActive, 11, dt);
        applyTransformAndShadow(sp.curNx, sp.curNy, sp.curActive);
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
      let maxHeat = 0;
      if (p.finishId === 'thermochromic') {
        const stepped = stepThermalField(
          liveOpticsRef.current.thermal,
          dt,
          isTouchingThermalRef.current
        );
        liveOpticsRef.current.thermal = stepped.state;
        hasActiveHeat = stepped.hasActiveHeat;
        maxHeat = stepped.maxHeat;
      }

      liveOpticsRef.current.pointerX = o.px;
      liveOpticsRef.current.pointerY = o.py;
      liveOpticsRef.current.tiltX = o.rotX;
      liveOpticsRef.current.tiltY = o.rotY;

      if (thermalSecretRef.current) {
        const badgeOpacity = p.thermalActive
          ? 1
          : maxHeat > 0.16
          ? Math.min(1, (maxHeat - 0.16) / 0.36)
          : 0;
        thermalSecretRef.current.style.opacity = badgeOpacity.toFixed(3);
        thermalSecretRef.current.style.transform = `translate3d(0, ${(
          (1 - badgeOpacity) *
          -4
        ).toFixed(1)}px, 0)`;
      }

      if (p.enableWebGL) {
        holoRequestRenderRef.current?.();
      } else if (previewCanvasRef.current) {
        const isRest =
          !extTilt &&
          !extPtr &&
          sp.tgtActive === 0 &&
          sp.curActive < 0.015 &&
          !hasActiveHeat &&
          !p.thermalActive;
        sharedShaderEngine.renderToCanvas(
          previewCanvasRef.current,
          {
            card: p.card,
            finishId: p.finishId,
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
          applyTransformAndShadow(0.5, 0.5, 0);
          liveOpticsRef.current.pointerX = 50;
          liveOpticsRef.current.pointerY = 50;
          liveOpticsRef.current.tiltX = 0;
          liveOpticsRef.current.tiltY = 0;
        }
        sp.rafId = 0;
        if (p.enableWebGL) {
          holoRequestRenderRef.current?.();
        } else if (previewCanvasRef.current) {
          const isRest = !extTilt && !extPtr && !p.thermalActive;
          sharedShaderEngine.renderToCanvas(
            previewCanvasRef.current,
            {
              card: p.card,
              finishId: p.finishId,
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

  const formattedSerial = `#${String(serial).padStart(4, '0')}`;
  const formattedDate = useMemo(() => {
    if (!pulledAt) return 'Archivo';
    try {
      return new Date(pulledAt).toLocaleDateString('es-ES', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return pulledAt.slice(0, 10);
    }
  }, [pulledAt]);

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={onClick}
      className={`card-perspective relative select-none hover:z-30 ${SIZE_CLASSES[size]} ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
      data-card-id={card.id}
      data-finish-id={finishId}
      data-art-ready={artReady ? 'true' : 'false'}
    >
      <div
        ref={innerRef}
        className="card-3d-inner relative w-full h-full"
        style={{
          transform: `rotateX(${tiltX}deg) rotateY(${tiltY + (flipped ? 180 : 0)}deg)`,
        }}
      >
        {/* FRONT FACE */}
        <div
          ref={faceRef}
          className={`card-face absolute inset-0 overflow-hidden bg-[#141416] border ${
            isDieCut ? 'card-die-cut-shape border-2 border-[#0B0B0C]' : 'rounded-[4px]'
          }`}
          style={{
            borderColor:
              finishId === 'metallic-foil'
                ? '#D97706'
                : finishId === 'starlight'
                ? '#EAB308'
                : finishId === 'glow-in-dark' && lightsOffActive
                ? '#10B981'
                : finish.edgeColor,
            boxShadow:
              lightsOffActive && isGlowDark
                ? '0 0 28px rgba(16, 185, 129, 0.55), inset 0 0 18px rgba(16, 185, 129, 0.4)'
                : '0 4px 12px -4px rgba(0, 0, 0, 0.18)',
          }}
        >
          {/* Base Art Fallback Layer (hidden until full-res decode completes) */}
          <div className={`absolute inset-0 transition-opacity duration-200 ${artReady ? 'opacity-100' : 'opacity-0'}`}>
            <CardArt
              card={card}
              finishId={finishId}
              tiltY={tiltY}
              lightsOff={lightsOffActive}
            />
          </div>

          {/* Unified WebGL Shader Output: Live dedicated WebGLRenderer (hero/360) OR Shared Offscreen WebGL blit (archive/album/market/loupe) */}
          {enableWebGL ? (
            <HoloShaderCanvas
              card={card}
              finishId={finishId}
              pointerX={lx}
              pointerY={ly}
              tiltX={tiltX}
              tiltY={tiltY}
              uvLightActive={uvLightActive}
              lightsOffActive={lightsOffActive}
              thermalActive={thermalActive}
              resolutionScale={resolutionScale}
              liveOpticsRef={liveOpticsRef}
              onRequestRenderReady={handleRequestRenderReady}
              onReadyStateChange={setArtReady}
            />
          ) : (
            <canvas
              ref={previewCanvasRef}
              aria-hidden="true"
              data-testid="holo-preview-canvas"
              className={`absolute inset-0 w-full h-full pointer-events-none z-10 block transition-opacity duration-200 ${
                artReady ? 'opacity-100' : 'opacity-0'
              }`}
            />
          )}

          {/* Crisp Architectural HD Loading Veil while full-resolution Safebooru artwork loads */}
          {card.imageUrl && !artReady && (
            <div
              data-testid="card-hd-loading"
              className="absolute inset-0 z-15 bg-[#121419] flex flex-col items-center justify-center p-4 text-center pointer-events-none select-none"
            >
              <div className="absolute inset-3 border border-white/12" aria-hidden="true" />
              <div
                aria-hidden="true"
                className="w-8 h-8 chamfer-sm border border-[#FFE600]/45 bg-[#1B1F27] flex items-center justify-center mb-2.5"
              >
                <Loader2 className="w-4 h-4 text-[#FFE600] animate-spin" />
              </div>
              <span className="font-mono-num text-[10px] tracking-[0.14em] uppercase text-[#E2E8F0]">
                Cargando HD
              </span>
            </div>
          )}

          {/* Bespoke Sculpted Xenoblade 3 Relief Frame */}
          {card.frameTheme && (
            <Xenoblade3Frame
              theme={card.frameTheme}
              finishId={finishId}
              accentHex={card.accentHex}
            />
          )}

          {/* Crisp Interactive UV / Thermal Secret Typography Overlays (Z-15 above Shader, hidden on purely visual cards) */}
          {!card.visualOnly && finishId === 'blacklight-uv' && uvLightActive && (
            <div className="absolute inset-0 z-15 pointer-events-none flex flex-col items-center justify-between p-4 pb-12 text-[#DDD6FE] font-mono-num">
              <div className="w-full flex justify-between text-[9px] tracking-widest border-b border-[#C4B5FD]/60 pb-1">
                <span>UV-365NM</span>
                <span>ACTIVA</span>
              </div>
              <div className="text-center px-3 py-2 border border-[#C4B5FD] bg-[#2E1065]/82 text-[10px] tracking-wider shadow-lg">
                {card.hiddenUvRune}
              </div>
              <div className="w-full h-2" />
            </div>
          )}

          {!card.visualOnly && finishId === 'thermochromic' && (
            <div
              ref={thermalSecretRef}
              aria-hidden="true"
              className="absolute inset-x-4 top-6 z-15 p-2 border border-[#FB923C]/85 bg-[#2A0E06]/88 text-[#FED7AA] font-mono-num text-[9px] tracking-wide text-center pointer-events-none transition-[opacity,transform] duration-150 will-change-transform"
              style={{
                opacity: thermalActive ? 1 : 0,
                transform: `translate3d(0, ${thermalActive ? 0 : -4}px, 0)`,
              }}
            >
              {card.thermalSecret}
            </div>
          )}

          {/* Die-Cut Transparent Acetate Windows */}
          {isDieCut && (
            <>
              <div
                aria-hidden="true"
                className="absolute top-[11%] right-[9%] w-[24%] h-[12%] border border-white/75 pointer-events-none z-20"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(255,255,255,0.48) 0%, rgba(255,255,255,0.08) 50%, rgba(224,242,254,0.34) 100%)',
                  boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.38)',
                }}
              />
              <div
                aria-hidden="true"
                className="absolute bottom-[20%] left-[9%] w-[20%] h-[10%] border border-white/75 pointer-events-none z-20"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(255,255,255,0.4) 0%, rgba(255,255,255,0.06) 100%)',
                  boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.38)',
                }}
              />
            </>
          )}

          {/* Card Typography Footer (Clean Museum Strip, Zero Pills; omitted on purely visual cards) */}
          {!card.visualOnly && (
            <div
              className="absolute inset-x-0 bottom-0 px-2.5 py-2 flex items-end justify-between gap-2 pointer-events-none z-20"
              style={{
                background:
                  'linear-gradient(to top, rgba(11,11,12,0.92) 0%, rgba(11,11,12,0.6) 70%, transparent 100%)',
              }}
            >
              <div className="min-w-0">
                <p className="text-[9.5px] font-medium text-white/80 truncate leading-tight">
                  {finish.name}
                </p>
                <h4
                  className="font-display text-[13px] font-semibold text-white truncate leading-tight"
                  style={
                    finishId === 'metallic-foil'
                      ? {
                          backgroundImage:
                            'linear-gradient(110deg, #FDE68A 0%, #F59E0B 45%, #FEF3C7 75%, #B45309 100%)',
                          WebkitBackgroundClip: 'text',
                          WebkitTextFillColor: 'transparent',
                        }
                      : undefined
                  }
                >
                  {card.title}
                </h4>
              </div>
              <span className="font-mono-num text-[9.5px] text-white/80 shrink-0">
                {formattedSerial}
              </span>
            </div>
          )}
        </div>

        {/* BACK FACE (Engraved Collector Reverse) */}
        <div
          className={`card-face-back absolute inset-0 overflow-hidden bg-[#111113] text-white border border-[#27272A] flex flex-col justify-between p-4 ${
            isDieCut ? 'card-die-cut-shape' : 'rounded-[4px]'
          }`}
        >
          {card.visualOnly ? (
            <div className="border border-white/15 h-full p-3 flex items-center justify-center relative">
              <svg
                viewBox="0 0 180 240"
                className="w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <rect x="10" y="10" width="160" height="220" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
                <circle cx="90" cy="120" r="56" fill="none" stroke={card.accentHex} strokeOpacity="0.45" strokeWidth="1.4" />
                <circle cx="90" cy="120" r="44" fill="none" stroke="#F4F4F5" strokeOpacity="0.28" strokeWidth="0.9" strokeDasharray="4 3" />
                <circle cx="76" cy="120" r="22" fill="none" stroke="#38BDF8" strokeOpacity="0.55" strokeWidth="1.6" />
                <circle cx="104" cy="120" r="22" fill="none" stroke="#F59E0B" strokeOpacity="0.55" strokeWidth="1.6" />
                <polygon points="90,94 106,120 90,146 74,120" fill={card.accentHex} fillOpacity="0.22" stroke="#F4F4F5" strokeOpacity="0.6" strokeWidth="1.1" />
                <circle cx="90" cy="120" r="4" fill="#FDE68A" fillOpacity="0.85" />
              </svg>
            </div>
          ) : (
            <div className="border border-white/15 h-full p-3 flex flex-col justify-between relative">
              <svg
                viewBox="0 0 180 240"
                className="absolute inset-0 w-full h-full opacity-20 pointer-events-none"
                aria-hidden="true"
              >
                <circle cx="90" cy="120" r="56" fill="none" stroke="#F4F4F5" strokeWidth="1" />
                <circle cx="90" cy="120" r="36" fill="none" stroke="#F4F4F5" strokeWidth="0.8" strokeDasharray="3 3" />
                <polygon points="90,54 134,120 90,186 46,120" fill="none" stroke="#F4F4F5" strokeWidth="1" />
              </svg>

              <div className="relative z-10 flex items-center justify-between text-[10px] text-white/65 font-mono-num">
                <span>FOLIO ARCHIVO</span>
                <span>{card.setNumber}</span>
              </div>

              <div className="relative z-10 text-center space-y-1">
                <p className="font-display text-base font-semibold tracking-tight text-white">
                  {card.title}
                </p>
                <p className="text-[11px] text-white/65">{finish.name}</p>
              </div>

              <div className="relative z-10 border-t border-white/15 pt-2 flex items-center justify-between text-[10px] font-mono-num text-white/70">
                <span>{formattedSerial}</span>
                <span>{formattedDate}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
