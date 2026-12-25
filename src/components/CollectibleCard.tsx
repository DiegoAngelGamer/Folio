import React, { memo, useCallback, useEffect, useId, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { FINISH_MAP } from '../data/finishes';
import type { CardDefinition, FinishId } from '../types/cards';
import {
  type CardImageQuality,
  isCardImageReady,
  subscribeImageRetry,
} from '../utils/cardCanvasTexture';
import { BLEED_FACTOR } from '../utils/card3dGeometry';
import { formatSerialLabel } from '../utils/cardOverlayCanvas';
import {
  computePointerOptics,
  createThermalFieldState,
  dampValue,
  injectThermalSample,
  stepThermalField,
} from '../utils/shaderMath';
import { isChristmasLimitedFinish } from '../utils/gameLogic';
import { sharedShaderEngine } from '../utils/sharedShaderEngine';
import { soundEngine } from '../utils/soundEngine';
import { useIsMobileViewport } from '../hooks/useIsMobileViewport';
import {
  useHardwareAccelerationResolved,
  useHardwareAccelerationStatus,
  usePerformanceMode,
} from '../hooks/usePerformanceMode';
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
  panOffset?: { x: number; y: number };
  inspectorStageSize?: { width: number; height: number } | null;
  baseCardHeight?: number;
  highResArtwork?: boolean;
  eager?: boolean;
  lockedMystery?: boolean;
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
const DEFAULT_PAN_OFFSET = { x: 0, y: 0 };

export const CollectibleCard = memo(function CollectibleCard({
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
  panOffset = DEFAULT_PAN_OFFSET,
  inspectorStageSize = null,
  baseCardHeight = 363,
  highResArtwork = false,
  eager = false,
  lockedMystery = false,
  onClick,
  className = '',
}: CollectibleCardProps) {
  const isMobile = useIsMobileViewport();
  const hwResolved = useHardwareAccelerationResolved();
  const hwAccel = useHardwareAccelerationStatus();
  const isSoftwareMode = usePerformanceMode();
  const canUseWebGL = hwResolved && hwAccel.accelerated;
  const effectiveEnableWebGL =
    !lockedMystery &&
    enableWebGL &&
    canUseWebGL &&
    (!isSoftwareMode || Boolean(inspectorStageSize));
  const allowHdArtwork = highResArtwork && !isSoftwareMode;

  const shouldLazyObserve = !inspectorStageSize && !allowHdArtwork && !eager;
  const [inViewportRange, setInViewportRange] = useState<boolean>(
    () => !shouldLazyObserve || typeof IntersectionObserver === 'undefined'
  );
  const [artReady, setArtReady] = useState(
    () => !card.imageUrl || isCardImageReady(card.imageUrl)
  );
  const [webglFailed, setWebglFailed] = useState(false);
  const [renderEpoch, setRenderEpoch] = useState(0);
  const show2dFallback = hwResolved && (!canUseWebGL || webglFailed);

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
  const prevExternalPtrRef = useRef<{ x: number; y: number } | null>(null);
  const externalThermalIdleRef = useRef<number | null>(null);
  const holoRequestRenderRef = useRef<(() => void) | null>(null);

  const handleRequestRenderReady = useCallback((fn: (() => void) | null) => {
    holoRequestRenderRef.current = fn;
  }, []);

  const handleCardArtReady = useCallback((ready: boolean) => {
    if (ready) setArtReady(true);
  }, []);

  const handleWebglError = useCallback(() => {
    setWebglFailed(true);
  }, []);

  const imageQuality: CardImageQuality = allowHdArtwork ? 'hd' : 'preview';
  const effectiveResolutionScale = isSoftwareMode
    ? Math.min(resolutionScale, 1)
    : isMobile && !allowHdArtwork
    ? Math.min(resolutionScale, 1)
    : resolutionScale;

  const propsRef = useRef({
    card,
    finishId,
    serial,
    pulledAt,
    uvLightActive,
    lightsOffActive,
    thermalActive,
    enableWebGL: effectiveEnableWebGL,
    resolutionScale: effectiveResolutionScale,
    imageQuality,
    flipped,
    lockedMystery,
    interactiveTilt,
  });
  propsRef.current = {
    card,
    finishId,
    serial,
    pulledAt,
    uvLightActive,
    lightsOffActive,
    thermalActive,
    enableWebGL: effectiveEnableWebGL,
    resolutionScale: effectiveResolutionScale,
    imageQuality,
    flipped,
    lockedMystery,
    interactiveTilt,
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
  const isShapeAdaptive = card.series === 'Balatro';
  const isDieCut = finishId === 'die-cut' && !isShapeAdaptive;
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
    prevExternalPtrRef.current = null;
    if (externalThermalIdleRef.current !== null) {
      window.clearTimeout(externalThermalIdleRef.current);
      externalThermalIdleRef.current = null;
    }
    holoRequestRenderRef.current?.();
  }, [card.id, finishId, thermalActive]);

  useEffect(() => {
    if (!shouldLazyObserve) {
      setInViewportRange(true);
      return;
    }
    if (inViewportRange) return;
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInViewportRange(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInViewportRange(true);
          observer.disconnect();
        }
      },
      { rootMargin: '220px 0px', threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldLazyObserve, inViewportRange]);

  useEffect(() => {
    setArtReady(!card.imageUrl || isCardImageReady(card.imageUrl));
  }, [card.id, card.imageUrl]);

  useEffect(() => {
    const unsubContext = sharedShaderEngine.subscribeContextRestored(() => {
      if (canUseWebGL) {
        setWebglFailed(false);
        setRenderEpoch((n) => n + 1);
      }
    });
    const unsubRetry = subscribeImageRetry(() => {
      if (canUseWebGL) {
        setWebglFailed(false);
      }
      setArtReady(!card.imageUrl || isCardImageReady(card.imageUrl));
      setRenderEpoch((n) => n + 1);
    });
    return () => {
      unsubContext();
      unsubRetry();
    };
  }, [canUseWebGL, card.imageUrl]);

  // Initial / static & prop-change render for shared 3D WebGL archive previews (deferred until near viewport & HW verified)
  useEffect(() => {
    if (lockedMystery || effectiveEnableWebGL || !inViewportRange || !hwResolved) return;
    if (!canUseWebGL) {
      setWebglFailed(true);
      return;
    }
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
        resolutionScale: effectiveResolutionScale,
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
    lockedMystery,
    effectiveEnableWebGL,
    hwResolved,
    canUseWebGL,
    inViewportRange,
    card,
    finishId,
    serial,
    pulledAt,
    flipped,
    uvLightActive,
    lightsOffActive,
    thermalActive,
    effectiveResolutionScale,
    imageQuality,
    externalTilt?.x,
    externalTilt?.y,
    externalPointer?.x,
    externalPointer?.y,
    renderEpoch,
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

    if (isThermo && externalPointer) {
      const prev = prevExternalPtrRef.current;
      const insideCard = nx > 0.005 && nx < 0.995 && ny > 0.005 && ny < 0.995;
      if (!prev) {
        prevExternalPtrRef.current = { x: externalPointer.x, y: externalPointer.y };
      } else {
        const movedDist = Math.hypot(externalPointer.x - prev.x, externalPointer.y - prev.y);
        if (movedDist > 0.15 && insideCard) {
          prevExternalPtrRef.current = { x: externalPointer.x, y: externalPointer.y };
          const now = performance.now();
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
          if (externalThermalIdleRef.current !== null) {
            window.clearTimeout(externalThermalIdleRef.current);
          }
          externalThermalIdleRef.current = window.setTimeout(() => {
            externalThermalIdleRef.current = null;
            isTouchingThermalRef.current = false;
            lastThermalSampleMsRef.current = 0;
            ensureSpringLoop();
          }, 220);
        } else if (!insideCard) {
          isTouchingThermalRef.current = false;
        }
      }
    }

    holoRequestRenderRef.current?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalTilt?.x, externalTilt?.y, externalPointer?.x, externalPointer?.y, flipped]);

  const christmasRotateOwnerId = useId();
  const christmasRotSoundRef = useRef(false);
  const christmasRotFinishRef = useRef<FinishId | null>(null);
  const syncChristmasRotSound = useCallback(
    (active: boolean) => {
      const p = propsRef.current;
      const allowed =
        active &&
        !p.lockedMystery &&
        Boolean(p.interactiveTilt) &&
        !externalRef.current.tilt &&
        isChristmasLimitedFinish(p.finishId);
      if (allowed) {
        if (christmasRotSoundRef.current && christmasRotFinishRef.current === p.finishId) {
          return;
        }
        christmasRotSoundRef.current = true;
        christmasRotFinishRef.current = p.finishId;
        soundEngine.startChristmasRotateLoop(p.finishId, christmasRotateOwnerId);
      } else {
        if (!christmasRotSoundRef.current && christmasRotFinishRef.current === null) {
          return;
        }
        christmasRotSoundRef.current = false;
        christmasRotFinishRef.current = null;
        soundEngine.stopChristmasRotateLoop(christmasRotateOwnerId);
      }
    },
    [christmasRotateOwnerId]
  );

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
        const springMoveDelta = Math.hypot(sp.curNx - sp.tgtNx, sp.curNy - sp.tgtNy);
        syncChristmasRotSound(springMoveDelta > 0.012);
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

      if (p.lockedMystery) {
        // Locked mystery cards keep pure black face without WebGL shader blits
      } else if (p.enableWebGL) {
        holoRequestRenderRef.current?.();
      } else if (previewCanvasRef.current && canUseWebGL) {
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
        syncChristmasRotSound(false);
        if (!extTilt && sp.tgtActive === 0) {
          applyShadowAndCssVars(0.5, 0.5, 0);
          liveOpticsRef.current.pointerX = 50;
          liveOpticsRef.current.pointerY = 50;
          liveOpticsRef.current.tiltX = 0;
          liveOpticsRef.current.tiltY = 0;
          liveOpticsRef.current.active = 0;
        }
        sp.rafId = 0;
        if (p.lockedMystery) {
          return;
        }
        if (p.enableWebGL) {
          holoRequestRenderRef.current?.();
        } else if (previewCanvasRef.current && canUseWebGL) {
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
      syncChristmasRotSound(false);
      if (springRef.current.rafId) {
        window.cancelAnimationFrame(springRef.current.rafId);
        springRef.current.rafId = 0;
      }
      if (externalThermalIdleRef.current !== null) {
        window.clearTimeout(externalThermalIdleRef.current);
        externalThermalIdleRef.current = null;
      }
    };
  }, [syncChristmasRotSound]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const now = performance.now();

    if (isThermo && !externalPointer) {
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
      soundEngine.playTextureBrush(finishId, nx * 2 - 1);
    } else if (isThermo) {
      soundEngine.playTextureBrush(finishId, nx * 2 - 1);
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
      className={`relative select-none card-touch-guard hover:z-30 ${
        inspectorStageSize ? 'touch-none' : 'touch-pan-y'
      } ${
        fluidSize ? 'w-full aspect-[63/88]' : SIZE_CLASSES[size]
      } ${onClick ? 'cursor-pointer' : ''} ${className}`}
      data-card-id={card.id}
      data-finish-id={finishId}
      data-art-ready={inViewportRange && artReady ? 'true' : 'false'}
      data-lazy-pending={!inViewportRange ? 'true' : 'false'}
    >
      <span className="sr-only">
        {lockedMystery
          ? 'Edición limitada por descubrir · ???'
          : `${card.title} · ${finish.name} ${formattedSerial}`}
      </span>

      {/* Dynamic Soft Ambient Elevation Halo (hidden when fixed-stage camera handles zoom or shape-adaptive cutouts) */}
      {!inspectorStageSize && !isShapeAdaptive && (
        <div
          ref={shadowRef}
          aria-hidden="true"
          className={`pointer-events-none absolute inset-[2px] z-0 ${
            isDieCut ? 'card-die-cut-shape' : 'rounded-[4px]'
          }`}
          style={{
            boxShadow:
              lightsOffActive && isGlowDark && !lockedMystery
                ? '0 0 28px rgba(16, 185, 129, 0.55)'
                : card.id === 'prod-uma-eishin-flash' && !lockedMystery
                ? '0 14px 32px -8px rgba(10, 8, 14, 0.58), 0 0 22px -6px rgba(196, 154, 72, 0.46), 0 0 12px -6px rgba(45, 138, 104, 0.24)'
                : '0 6px 14px -6px rgba(0, 0, 0, 0.22)',
          }}
        />
      )}

      {lockedMystery ? (
        <div
          data-testid="locked-mystery-card"
          className="absolute inset-0 z-20 overflow-hidden rounded-[4px] bg-[#050608] border border-white/25 flex items-center justify-center pointer-events-none select-none"
        >
          <div
            aria-hidden="true"
            className="absolute inset-[6%] rounded-[2px] border border-white/12"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-90"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.24) 0%, rgba(255, 255, 255, 0.07) 36%, rgba(5, 6, 8, 0) 70%)',
            }}
          />
          <span
            className={`relative z-10 font-display font-bold tracking-[0.14em] text-white animate-pulse ${
              size === 'sm' ? 'text-2xl' : size === 'md' ? 'text-3xl' : 'text-4xl'
            }`}
            style={{
              textShadow:
                '0 0 10px rgba(255, 255, 255, 0.95), 0 0 24px rgba(255, 255, 255, 0.65)',
            }}
          >
            ???
          </span>
        </div>
      ) : (
        <>
          {/* Lightweight Architectural Shell before entering scroll margin, or Unified 3D Surface when near viewport */}
          {!inViewportRange || !hwResolved ? (
            <div
              aria-hidden="true"
              className={`absolute inset-0 z-10 overflow-hidden bg-[#14171D] border border-[#2A2F3A] flex flex-col justify-between p-3 pointer-events-none ${
                isDieCut ? 'card-die-cut-shape' : 'rounded-[4px]'
              }`}
            >
              <div className="flex items-center justify-between text-[9px] font-mono-num text-[#64748B]">
                <span>{card.setNumber}</span>
                <span>{formattedSerial}</span>
              </div>
              <div className="h-px w-full bg-white/10" />
              <p className="text-[10px] font-display font-medium text-[#94A3B8] truncate">
                {card.title}
              </p>
            </div>
          ) : effectiveEnableWebGL ? (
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
              panOffset={panOffset}
              inspectorStageSize={inspectorStageSize}
              baseCardHeight={baseCardHeight}
              imageQuality={imageQuality}
              liveOpticsRef={liveOpticsRef}
              onRequestRenderReady={handleRequestRenderReady}
              onReadyStateChange={setArtReady}
              onWebglError={handleWebglError}
            />
          ) : !show2dFallback ? (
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
          ) : null}

          {/* Instant 2D Fallback (no WebGL or hardware acceleration disabled) */}
          {inViewportRange && show2dFallback && (
            <div
              className="absolute inset-0 z-10 pointer-events-none"
              style={
                inspectorStageSize || externalTilt
                  ? {
                      transform: `perspective(900px) translate3d(${(panOffset.x * 110).toFixed(1)}px, ${(-panOffset.y * 110).toFixed(1)}px, 0) scale(${zoom.toFixed(3)}) rotateX(${tiltX.toFixed(2)}deg) rotateY(${(tiltY + (flipped ? 180 : 0)).toFixed(2)}deg)`,
                      transformStyle: 'preserve-3d',
                    }
                  : undefined
              }
            >
              <div
                className={`absolute inset-0 z-10 overflow-hidden ${
                  isShapeAdaptive
                    ? 'bg-transparent border-0'
                    : finishId === 'navidena'
                    ? 'bg-[#141416] p-[4px] rounded-[4px]'
                    : finishId === 'corazones' ||
                      finishId === 'lazo-carmesi' ||
                      finishId === 'petalo-sakura' ||
                      finishId === 'constelacion-duo' ||
                      finishId === 'terciopelo-vampirico'
                    ? 'bg-[#141416] p-[3px] rounded-[4px]'
                    : `bg-[#141416] border ${isDieCut ? 'card-die-cut-shape border-2 border-[#0B0B0C]' : 'rounded-[4px]'}`
                }`}
                style={
                  isShapeAdaptive
                    ? undefined
                    : finishId === 'navidena'
                    ? {
                        background:
                          'repeating-linear-gradient(135deg, #DC2626 0 10px, #F8FAFC 10px 20px)',
                      }
                    : finishId === 'corazones'
                    ? {
                        background:
                          'linear-gradient(135deg, #FB7185 0%, #FDE047 38%, #F472B6 72%, #E11D48 100%)',
                        boxShadow: '0 0 16px rgba(244, 63, 94, 0.45)',
                      }
                    : finishId === 'lazo-carmesi'
                    ? {
                        background:
                          'linear-gradient(135deg, #9F1239 0%, #FCD34D 45%, #E11D48 75%, #881337 100%)',
                        boxShadow: '0 0 14px rgba(190, 18, 60, 0.42)',
                      }
                    : finishId === 'petalo-sakura'
                    ? {
                        background:
                          'linear-gradient(135deg, #FCE7F3 0%, #F472B6 48%, #E9D5FF 100%)',
                        boxShadow: '0 0 14px rgba(244, 114, 182, 0.42)',
                      }
                    : finishId === 'constelacion-duo'
                    ? {
                        background:
                          'linear-gradient(135deg, #38BDF8 0%, #FDE047 50%, #F472B6 100%)',
                        boxShadow: '0 0 18px rgba(56, 189, 248, 0.48)',
                      }
                    : finishId === 'terciopelo-vampirico'
                    ? {
                        background:
                          'linear-gradient(135deg, #FF4FA3 0%, #2D0B28 32%, #E5C390 52%, #19081B 74%, #EC4899 100%)',
                        boxShadow: '0 0 22px rgba(255, 79, 163, 0.50)',
                      }
                    : { borderColor: finish.edgeColor }
                }
              >
                <div className="relative w-full h-full overflow-hidden rounded-[2px]">
                  <CardArt
                    card={card}
                    finishId={finishId}
                    tiltY={tiltY}
                    lightsOff={lightsOffActive}
                    onReadyChange={handleCardArtReady}
                  />
                  {finishId === 'corazones' && !flipped && !lockedMystery && (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 200 280"
                      className="pointer-events-none absolute inset-0 w-full h-full z-20 opacity-90"
                    >
                      <defs>
                        <linearGradient id="folioHeartShine" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#FFF1F2" stopOpacity="0.95" />
                          <stop offset="55%" stopColor="#FB7185" stopOpacity="0.88" />
                          <stop offset="100%" stopColor="#FDE047" stopOpacity="0.85" />
                        </linearGradient>
                      </defs>
                      <g fill="url(#folioHeartShine)">
                        <path d="M36 46 c-6-10 -20-6 -18 5 c2 10 18 18 18 18 s16-8 18-18 c2-11 -12-15 -18-5z" opacity="0.82" />
                        <path d="M168 62 c-4-7 -14-4 -12 4 c1 7 12 12 12 12 s11-5 12-12 c2-8 -8-11 -12-4z" opacity="0.78" />
                        <path d="M150 176 c-5-8 -16-5 -14 4 c2 8 14 14 14 14 s12-6 14-14 c2-9 -9-12 -14-4z" opacity="0.8" />
                        <path d="M44 214 c-4-6 -12-4 -11 3 c1 6 11 11 11 11 s10-5 11-11 c1-7 -7-9 -11-3z" opacity="0.74" />
                        <path d="M108 32 c-3-5 -10-3 -9 3 c1 5 9 9 9 9 s8-4 9-9 c1-6 -6-8 -9-3z" opacity="0.7" />
                        <circle cx="72" cy="112" r="2.2" fill="#FFFBEB" opacity="0.85" />
                        <circle cx="136" cy="128" r="1.8" fill="#FFF1F2" opacity="0.9" />
                        <circle cx="96" cy="240" r="2" fill="#FEF08A" opacity="0.8" />
                      </g>
                    </svg>
                  )}
                  {finishId === 'terciopelo-vampirico' && !flipped && !lockedMystery && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-20"
                    >
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            'radial-gradient(ellipse at 50% 44%, transparent 48%, rgba(24, 6, 30, 0.62) 100%)',
                        }}
                      />
                      <svg viewBox="0 0 200 280" className="absolute inset-0 w-full h-full opacity-90">
                        <defs>
                          <linearGradient id="vampRoseGold2d" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#FFF1F7" />
                            <stop offset="48%" stopColor="#FF5CB2" />
                            <stop offset="100%" stopColor="#E5C390" />
                          </linearGradient>
                        </defs>
                        <rect
                          x="6"
                          y="6"
                          width="188"
                          height="268"
                          rx="6"
                          fill="none"
                          stroke="url(#vampRoseGold2d)"
                          strokeWidth="1.6"
                        />
                        <rect
                          x="10"
                          y="10"
                          width="180"
                          height="260"
                          rx="4"
                          fill="none"
                          stroke="#FF4FA3"
                          strokeOpacity="0.48"
                          strokeWidth="0.8"
                          strokeDasharray="3 4"
                        />
                        <path
                          d="M100 10 c-3.5-5.5 -11-3.2 -10 2.6 c1.2 5.4 10 10.4 10 10.4 s8.8-5 10-10.4 c1-5.8 -6.5-8.1 -10-2.6z"
                          fill="url(#vampRoseGold2d)"
                        />
                        <path
                          d="M84 14 c5-4 9-2 11 1 c-4 0 -7 1 -9 3 c-1-1 -2-2 -2-4z M116 14 c-5-4 -9-2 -11 1 c4 0 7 1 9 3 c1-1 2-2 2-4z"
                          fill="#F9A8D4"
                          opacity="0.9"
                        />
                        <path
                          d="M18 26 c3-3 6-2 7 0 c-2 0 -4 1 -5 2 z M182 26 c-3-3 -6-2 -7 0 c2 0 4 1 5 2 z"
                          fill="#E5C390"
                          opacity="0.85"
                        />
                      </svg>
                    </div>
                  )}
                  {card.frameTheme && (
                    <Xenoblade3Frame
                      theme={card.frameTheme}
                      finishId={finishId}
                      accentHex={card.accentHex}
                    />
                  )}
                </div>
              </div>
              {finishId === 'navidena' && !flipped && !lockedMystery && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 220 120"
                  className="pointer-events-none absolute -top-[17%] left-[12%] w-[76%] z-30 drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)]"
                >
                  <path
                    d="M36 92 C44 44 76 14 118 12 C154 10 176 30 188 64 C176 66 164 58 152 50 C142 64 152 84 172 92 Z"
                    fill="#DC2626"
                    stroke="#991B1B"
                    strokeWidth="3"
                  />
                  <path d="M38 90 Q104 82 172 90" stroke="#FACC15" strokeWidth="3" fill="none" />
                  <circle cx="192" cy="68" r="13" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
                  <rect x="30" y="84" width="146" height="22" rx="11" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
                </svg>
              )}
              {card.id === 'prod-uma-eishin-flash' && !flipped && !lockedMystery && !inspectorStageSize && (
                <div
                  aria-hidden="true"
                  data-testid="eishin-crown-frame"
                  className="pointer-events-none absolute -inset-[2px] z-30 rounded-[6px]"
                >
                  {/* Animated antique-gold, champagne silk & whisper-emerald rim */}
                  <div className="eishin-crown-shimmer-ring absolute inset-0 rounded-[6px] p-[1.5px]" />
                  {/* Inner obsidian velvet channel + razor-fine gilded bevel */}
                  <div className="absolute inset-[2px] rounded-[4px] border border-[#0E0C12]/90" />
                  <div className="absolute inset-[4px] rounded-[3px] border border-[#E5C67E]/65" />
                  {/* Four baroque / Art Deco corner clasps with micro emerald cabochon */}
                  {(
                    [
                      'top-[1px] left-[1px]',
                      'top-[1px] right-[1px] -scale-x-100',
                      'bottom-[1px] left-[1px] -scale-y-100',
                      'bottom-[1px] right-[1px] -scale-x-100 -scale-y-100',
                    ] as const
                  ).map((pos, idx) => (
                    <svg
                      key={idx}
                      viewBox="0 0 28 28"
                      fill="none"
                      className={`absolute ${pos} ${
                        size === 'sm' ? 'w-4 h-4' : 'w-6 h-6'
                      } drop-shadow-[0_1px_3px_rgba(9,8,12,0.75)]`}
                    >
                      <path d="M2 18 L2 5 L5 2 L18 2" stroke="#D4AF37" strokeWidth="1.45" />
                      <path d="M5 13 C5 8.5 8.5 5 13 5" stroke="#F6E4B9" strokeOpacity="0.88" strokeWidth="0.9" />
                      <path d="M5.2 2.2 L7.6 5.2 L5.2 8.2 L2.2 5.2 Z" fill="#174A38" stroke="#E5C67E" strokeWidth="0.9" />
                    </svg>
                  ))}
                  {/* Micro top-center imperial seal with inlaid emerald diamond */}
                  <svg
                    viewBox="0 0 40 14"
                    fill="none"
                    className={`absolute left-1/2 -translate-x-1/2 ${
                      size === 'sm' ? '-top-[4px] w-8 h-3' : '-top-[5px] w-10 h-3.5'
                    } drop-shadow-[0_1px_3px_rgba(9,8,12,0.8)]`}
                  >
                    <path d="M1 7 H13 M27 7 H39" stroke="#D4AF37" strokeWidth="0.95" strokeOpacity="0.92" />
                    <path d="M20 1 L25 7 L20 13 L15 7 Z" fill="#0B0A0F" stroke="#D4AF37" strokeWidth="1.2" />
                    <path d="M20 3.6 L22.2 7 L20 10.4 L17.8 7 Z" fill="#2B8A66" stroke="#F6E4B9" strokeWidth="0.45" />
                  </svg>
                </div>
              )}
              {finishId !== 'matte' && !flipped && !lockedMystery && (
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 z-20 ${
                    isDieCut ? 'card-die-cut-shape' : 'rounded-[4px]'
                  }`}
                  style={{
                    background:
                      'radial-gradient(circle at var(--px, 50%) var(--py, 50%), rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.08) 28%, transparent 62%)',
                    opacity: 'calc(0.28 + var(--active, 0) * 0.58)',
                    mixBlendMode: 'soft-light',
                  }}
                />
              )}
            </div>
          )}

          {/* Architectural Loading Veil while preview artwork loads */}
          {inViewportRange && card.imageUrl && !artReady && (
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
        </>
      )}
    </div>
  );
});
