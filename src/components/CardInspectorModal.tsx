import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  ExternalLink,
  Eye,
  Flame,
  Lightbulb,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCw,
  Search,
  Smartphone,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { BOOK_SERIES, CARD_MAP, PRODIGIOUS_CARDS, WILDCARD_CARD } from '../data/catalog';
import { FINISHES, FINISH_MAP, LIMITED_FINISHES } from '../data/finishes';
import type { BookSeriesId, CardDefinition, FinishId, OwnedCardInstance } from '../types/cards';
import { useIsMobileViewport } from '../hooks/useIsMobileViewport';
import { usePerformanceMode } from '../hooks/usePerformanceMode';
import { haptics } from '../utils/haptics';
import {
  applyRubberBandTiltX,
  clampCameraPan,
  clampZoom,
  computeNextPinchZoom,
  computePinchDistance,
  computeWheelZoomStep,
  evaluateSwipeDismiss,
  getLenticularPhaseDetent,
  isDoubleTap,
  mapDeviceOrientationToTilt,
  MAX_INSPECTOR_ZOOM,
  MIN_INSPECTOR_ZOOM,
  stepOrbitSpring,
  type GyroCalibration,
  type InspectorOrbitState,
  type TapRecord,
} from '../utils/mobileTouchPhysics';
import {
  computeLenticularSweep,
  computeLenticularThreePhaseWeights,
} from '../utils/shaderMath';
import { isChristmasLimitedFinish } from '../utils/gameLogic';
import { soundEngine } from '../utils/soundEngine';
import { CollectibleCard } from './CollectibleCard';
import { DiamondPips, RegistrationMarks, TacticalButton } from './TacticalUI';

interface CardInspectorModalProps {
  instance: OwnedCardInstance | null;
  isWildcardMode?: boolean;
  ownedCardIds?: Set<string>;
  ownedFinishIds?: Set<string>;
  onClose: () => void;
  onChangeWildcardFinish?: (finishId: FinishId) => void;
  onWildcardFinishTested?: (finishId: FinishId) => void;
  onDeepInspect?: () => void;
  onLightFlickerMaster?: () => void;
  onForensicMode?: () => void;
  onFlipFidgetMaster?: () => void;
}

type GyroStatus = 'idle' | 'active' | 'denied' | 'unsupported';

export function CardInspectorModal({
  instance,
  isWildcardMode = false,
  ownedCardIds,
  ownedFinishIds,
  onClose,
  onChangeWildcardFinish,
  onWildcardFinishTested,
  onDeepInspect,
  onLightFlickerMaster,
  onForensicMode,
  onFlipFidgetMaster,
}: CardInspectorModalProps) {
  const isMobile = useIsMobileViewport();
  const isSoftwareMode = usePerformanceMode();
  const [rotY, setRotY] = useState(0);
  const [rotX, setRotX] = useState(0);
  const [stagePointer, setStagePointer] = useState({ x: 50, y: 50 });
  const [zoom, setZoom] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanDragging, setIsPanDragging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loupeActive, setLoupeActive] = useState(false);
  const [loupePos, setLoupePos] = useState({ x: 50, y: 50, visible: false });
  const [uvLight, setUvLight] = useState(false);
  const [lightsOff, setLightsOff] = useState(false);
  const [thermalActive, setThermalActive] = useState(false);
  const [autoSweep, setAutoSweep] = useState(false);
  const [gyroStatus, setGyroStatus] = useState<GyroStatus>('idle');
  const [previewCardId, setPreviewCardId] = useState<string>(WILDCARD_CARD.id);
  const [selectedSeriesId, setSelectedSeriesId] = useState<BookSeriesId>('xenoblade-2');
  const [cardSearch, setCardSearch] = useState('');
  const [activeFinishId, setActiveFinishId] = useState<FinishId>('lenticular');

  // Swipe-to-dismiss state (GPU translate3d)
  const [dismissY, setDismissY] = useState(0);
  const [isDismissDragging, setIsDismissDragging] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const orbitAreaRef = useRef<HTMLDivElement>(null);
  const [orbitStageSize, setOrbitStageSize] = useState<{ width: number; height: number } | null>(null);
  const panOffsetRef = useRef(panOffset);
  panOffsetRef.current = panOffset;

  // Unified physics, pointers, pinch, double-tap, gyro & lenticular detent refs
  const orbitPhysicsRef = useRef<InspectorOrbitState>({ rotX: 0, rotY: 0, velX: 0, velY: 0 });
  const orbitRafRef = useRef<number>(0);
  const lastOrbitMsRef = useRef<number>(0);

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const draggingRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    lastTime: number;
    baseRotY: number;
    baseRotX: number;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
    baseRotY: 0,
    baseRotX: 0,
  });

  const panDraggingRef = useRef<{
    active: boolean;
    pointerId: number | null;
    lastX: number;
    lastY: number;
  }>({
    active: false,
    pointerId: null,
    lastX: 0,
    lastY: 0,
  });

  const pinchRef = useRef<{
    active: boolean;
    initialDistance: number;
    initialZoom: number;
    hitLimitHaptic: boolean;
  }>({
    active: false,
    initialDistance: 0,
    initialZoom: 1,
    hitLimitHaptic: false,
  });

  const tapCandidateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startMs: number;
    maxMove: number;
  } | null>(null);
  const lastTapRef = useRef<TapRecord | null>(null);

  const dismissDragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startY: number;
    lastY: number;
    lastTime: number;
    velocityY: number;
  }>({
    active: false,
    pointerId: null,
    startY: 0,
    lastY: 0,
    lastTime: 0,
    velocityY: 0,
  });

  const gyroCalibRef = useRef<GyroCalibration | null>(null);
  const gyroTargetRef = useRef<{ rotX: number; rotY: number; pointerX: number; pointerY: number } | null>(null);
  const gyroResumeAtRef = useRef<number>(0);
  const lastLenticularDetentRef = useRef<-1 | 0 | 1>(0);
  const lightToggleCountRef = useRef(0);
  const flipCountRef = useRef(0);
  const stagePointerRef = useRef(stagePointer);
  stagePointerRef.current = stagePointer;
  const activeFinishRef = useRef(activeFinishId);
  activeFinishRef.current = activeFinishId;
  const christmasRotateAudioOnRef = useRef(false);
  const christmasRotateAudioFinishRef = useRef<FinishId | null>(null);
  const christmasRotateOwnerIdRef = useRef<string>(
    `inspector_${Math.random().toString(36).slice(2, 10)}`
  );
  const christmasDragLastMoveMsRef = useRef(0);

  const isLockedMysteryForAudio = Boolean(
    isWildcardMode && FINISH_MAP[activeFinishId]?.isSecret && !(ownedFinishIds?.has(activeFinishId))
  );
  const isChristmasAudioEligible = Boolean(
    (instance || isWildcardMode) && isChristmasLimitedFinish(activeFinishId) && !isLockedMysteryForAudio
  );
  const isChristmasAudioEligibleRef = useRef(isChristmasAudioEligible);
  isChristmasAudioEligibleRef.current = isChristmasAudioEligible;

  const setChristmasRotateAudio = useCallback((active: boolean) => {
    const finishId = activeFinishRef.current;
    const ownerId = christmasRotateOwnerIdRef.current;
    const shouldPlay = active && isChristmasAudioEligibleRef.current;
    if (shouldPlay) {
      if (christmasRotateAudioOnRef.current && christmasRotateAudioFinishRef.current === finishId) {
        return;
      }
      christmasRotateAudioOnRef.current = true;
      christmasRotateAudioFinishRef.current = finishId;
      soundEngine.startChristmasRotateLoop(finishId, ownerId);
    } else {
      if (!christmasRotateAudioOnRef.current && christmasRotateAudioFinishRef.current === null) {
        return;
      }
      christmasRotateAudioOnRef.current = false;
      christmasRotateAudioFinishRef.current = null;
      soundEngine.stopChristmasRotateLoop(ownerId);
    }
  }, []);

  const sessionKey = isWildcardMode ? 'wildcard' : instance?.instanceId ?? '';

  const checkLenticularDetent = useCallback((nextRotY: number, pointerXPercent: number) => {
    if (activeFinishRef.current !== 'lenticular') return;
    const detent = getLenticularPhaseDetent(nextRotY, pointerXPercent / 100);
    if (detent !== lastLenticularDetentRef.current) {
      lastLenticularDetentRef.current = detent;
      haptics.lenticularDetent();
    }
  }, []);

  const stopOrbitLoop = useCallback(() => {
    if (orbitRafRef.current) {
      window.cancelAnimationFrame(orbitRafRef.current);
      orbitRafRef.current = 0;
    }
    setChristmasRotateAudio(false);
  }, [setChristmasRotateAudio]);

  const ensureOrbitLoop = useCallback(() => {
    if (orbitRafRef.current) return;
    lastOrbitMsRef.current = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastOrbitMsRef.current) * 0.001));
      lastOrbitMsRef.current = now;

      const gyroAllowed =
        gyroStatus === 'active' &&
        !draggingRef.current.active &&
        !pinchRef.current.active &&
        !autoSweep &&
        now >= gyroResumeAtRef.current;

      const activeGyroTarget = gyroAllowed ? gyroTargetRef.current : null;
      const stepped = stepOrbitSpring(orbitPhysicsRef.current, dt, {
        isDragging: draggingRef.current.active,
        gyroTarget: activeGyroTarget ? { rotX: activeGyroTarget.rotX, rotY: activeGyroTarget.rotY } : null,
      });

      const prevX = orbitPhysicsRef.current.rotX;
      const prevY = orbitPhysicsRef.current.rotY;
      orbitPhysicsRef.current = stepped.state;
      setRotX(stepped.state.rotX);
      setRotY(stepped.state.rotY);

      if (activeGyroTarget) {
        setStagePointer((prev) => ({
          x: prev.x + (activeGyroTarget.pointerX - prev.x) * Math.min(1, dt * 11),
          y: prev.y + (activeGyroTarget.pointerY - prev.y) * Math.min(1, dt * 11),
        }));
      }

      const deltaTilt = Math.hypot(stepped.state.rotY - prevY, stepped.state.rotX - prevX);
      const speed = Math.hypot(stepped.state.velY, stepped.state.velX);
      const rotatingNow =
        (!draggingRef.current.active && (speed > 4.5 || deltaTilt > 0.04)) ||
        (draggingRef.current.active && now - christmasDragLastMoveMsRef.current < 130);
      setChristmasRotateAudio(rotatingNow);

      checkLenticularDetent(stepped.state.rotY, stagePointerRef.current.x);

      if (stepped.settled && !gyroAllowed) {
        orbitRafRef.current = 0;
        setChristmasRotateAudio(false);
        return;
      }

      orbitRafRef.current = window.requestAnimationFrame(tick);
    };

    orbitRafRef.current = window.requestAnimationFrame(tick);
  }, [autoSweep, gyroStatus, checkLenticularDetent, setChristmasRotateAudio]);

  // Reset session state on open / card change
  useEffect(() => {
    if (!sessionKey) return;
    stopOrbitLoop();
    orbitPhysicsRef.current = { rotX: 0, rotY: 0, velX: 0, velY: 0 };
    gyroCalibRef.current = null;
    gyroTargetRef.current = null;
    lastLenticularDetentRef.current = 0;
    lightToggleCountRef.current = 0;
    flipCountRef.current = 0;
    activePointersRef.current.clear();
    setRotY(0);
    setRotX(0);
    setStagePointer({ x: 50, y: 50 });
    setZoom(1);
    setPanOffset({ x: 0, y: 0 });
    setIsPanDragging(false);
    panDraggingRef.current = { active: false, pointerId: null, lastX: 0, lastY: 0 };
    setDismissY(0);
    setIsDismissDragging(false);
    setIsFullscreen(false);
    setLoupeActive(false);
    setUvLight(false);
    setLightsOff(false);
    setThermalActive(false);
    setAutoSweep(false);
    setGyroStatus('idle');
    setCardSearch('');
    if (isWildcardMode) {
      const initialFid = instance?.finishId ?? 'lenticular';
      setPreviewCardId(WILDCARD_CARD.id);
      setSelectedSeriesId('xenoblade-2');
      setActiveFinishId(initialFid);
      onWildcardFinishTested?.(initialFid);
    } else if (instance) {
      setPreviewCardId(instance.cardId);
      setActiveFinishId(instance.finishId);
    }
    return () => stopOrbitLoop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey, isWildcardMode]);

  // Lock body pull-to-refresh / overscroll while modal is active
  useEffect(() => {
    if (!instance && !isWildcardMode) return;
    const prevOverscroll = document.body.style.overscrollBehavior;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overscrollBehavior = 'none';
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overscrollBehavior = prevOverscroll;
      document.body.style.overflow = prevOverflow;
    };
  }, [instance, isWildcardMode]);

  useEffect(() => {
    if (uvLight && thermalActive && lightsOff) {
      onForensicMode?.();
    }
  }, [uvLight, thermalActive, lightsOff, onForensicMode]);

  // Stop rotation sound immediately if finish changes, becomes mystery, or modal unmounts
  useEffect(() => {
    if (!isChristmasAudioEligible) {
      setChristmasRotateAudio(false);
    }
    return () => {
      christmasRotateAudioOnRef.current = false;
      christmasRotateAudioFinishRef.current = null;
      soundEngine.stopChristmasRotateLoop(christmasRotateOwnerIdRef.current);
    };
  }, [isChristmasAudioEligible, activeFinishId, setChristmasRotateAudio]);

  // Smooth optical sweep for inspecting lenticular phases & foil refraction at full rAF FPS
  useEffect(() => {
    if (!autoSweep || (!instance && !isWildcardMode)) return;
    let rafId = 0;
    const startMs = performance.now();
    const tick = (now: number) => {
      const t = (now - startMs) * 0.001;
      const sweepY = Math.sin(t * 1.45) * 20;
      const sweepX = Math.cos(t * 0.9) * 4.5;
      const px = 50 + Math.sin(t * 1.45) * 26;
      const py = 50 - Math.cos(t * 0.9) * 14;
      orbitPhysicsRef.current = { rotX: sweepX, rotY: sweepY, velX: 0, velY: 0 };
      setRotY(sweepY);
      setRotX(sweepX);
      setStagePointer({ x: px, y: py });
      setChristmasRotateAudio(true);
      checkLenticularDetent(sweepY, px);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      setChristmasRotateAudio(false);
    };
  }, [autoSweep, instance, isWildcardMode, checkLenticularDetent, setChristmasRotateAudio]);

  // DeviceOrientationEvent gyroscope listener + Page Visibility pause/recalibration
  useEffect(() => {
    if (gyroStatus !== 'active' || (!instance && !isWildcardMode)) return;

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (document.hidden) return;
      if (typeof e.beta !== 'number' || typeof e.gamma !== 'number') return;

      if (!gyroCalibRef.current) {
        gyroCalibRef.current = {
          baselineBeta: e.beta,
          baselineGamma: e.gamma,
        };
      }

      const mapped = mapDeviceOrientationToTilt(e.beta, e.gamma, gyroCalibRef.current);
      if (mapped) {
        gyroTargetRef.current = mapped;
        ensureOrbitLoop();
      }
    };

    const handleVisibility = () => {
      if (!document.hidden) {
        gyroCalibRef.current = null;
      }
    };

    window.addEventListener('deviceorientation', handleOrientation, true);
    document.addEventListener('visibilitychange', handleVisibility);
    ensureOrbitLoop();

    return () => {
      window.removeEventListener('deviceorientation', handleOrientation, true);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [gyroStatus, instance, isWildcardMode, ensureOrbitLoop]);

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
      setZoom((prev) => {
        const nextZoom = computeWheelZoomStep(prev, normalizedDelta);
        if (
          nextZoom >= 4.5 &&
          (Math.abs(panOffsetRef.current.x) > 0.04 || Math.abs(panOffsetRef.current.y) > 0.04)
        ) {
          onDeepInspect?.();
        }
        return nextZoom;
      });
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [sessionKey, onDeepInspect]);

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
  const isFinishLockedMystery = Boolean(
    isWildcardMode && finishSpec.isSecret && !(ownedFinishIds?.has(activeFinishId))
  );
  const lockedFinishHint =
    finishSpec.limitedEvent === 'pirate'
      ? 'Conseguida en un evento pirata secreto.'
      : 'Exclusiva del Evento Navideño (18 dic – 6 ene).';

  // Responsive base height keeps 3D WebGL card unclipped on compact phones and fills fullscreen nicely
  const adaptiveBaseCardHeight =
    isFullscreen && orbitStageSize
      ? Math.max(300, Math.min(540, Math.round(orbitStageSize.height * 0.72)))
      : orbitStageSize && orbitStageSize.height < 360
      ? Math.max(240, Math.round(orbitStageSize.height * 0.84))
      : 363;

  const handleToggleGyro = async () => {
    if (gyroStatus === 'active') {
      haptics.effectToggle();
      soundEngine.playUiSwitch('toggle');
      setGyroStatus('idle');
      gyroCalibRef.current = null;
      gyroTargetRef.current = null;
      return;
    }

    if (typeof window === 'undefined' || typeof window.DeviceOrientationEvent === 'undefined') {
      setGyroStatus('unsupported');
      soundEngine.playUiSwitch('select');
      return;
    }

    setAutoSweep(false);
    const maybePermission = (
      DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      }
    ).requestPermission;

    if (typeof maybePermission === 'function') {
      try {
        const result = await maybePermission();
        if (result === 'granted') {
          gyroCalibRef.current = null;
          setGyroStatus('active');
          haptics.gyroCalibrate();
          soundEngine.playUiSwitch('confirm');
        } else {
          setGyroStatus('denied');
          soundEngine.playUiSwitch('select');
        }
      } catch {
        setGyroStatus('denied');
        soundEngine.playUiSwitch('select');
      }
      return;
    }

    gyroCalibRef.current = null;
    setGyroStatus('active');
    haptics.gyroCalibrate();
    soundEngine.playUiSwitch('confirm');
  };

  // Swipe-to-dismiss handlers (top handle / header / backdrop margin)
  const beginDismissDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (isFullscreen || activePointersRef.current.size > 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dismissDragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startY: e.clientY,
      lastY: e.clientY,
      lastTime: performance.now(),
      velocityY: 0,
    };
    setIsDismissDragging(true);
  };

  const moveDismissDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (!dismissDragRef.current.active || dismissDragRef.current.pointerId !== e.pointerId) return;
    const now = performance.now();
    const dt = Math.max(0.008, (now - dismissDragRef.current.lastTime) * 0.001);
    const dyFrame = e.clientY - dismissDragRef.current.lastY;
    dismissDragRef.current.velocityY = dismissDragRef.current.velocityY * 0.45 + (dyFrame / dt) * 0.55;
    dismissDragRef.current.lastY = e.clientY;
    dismissDragRef.current.lastTime = now;

    const totalDy = Math.max(0, e.clientY - dismissDragRef.current.startY);
    // Gentle rubber resistance even far down
    const curvedY = totalDy > 140 ? 140 + (totalDy - 140) * 0.45 : totalDy;
    setDismissY(curvedY);
  };

  const endDismissDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (!dismissDragRef.current.active || dismissDragRef.current.pointerId !== e.pointerId) return;
    const velocityY = dismissDragRef.current.velocityY;
    dismissDragRef.current.active = false;
    dismissDragRef.current.pointerId = null;
    setIsDismissDragging(false);

    const metrics = evaluateSwipeDismiss(dismissY, velocityY);
    if (metrics.shouldDismiss) {
      haptics.dismiss();
      soundEngine.playUiSwitch('tab');
      setDismissY(0);
      onClose();
    } else {
      setDismissY(0);
    }
  };

  // Orbit Stage Pointer Events: Left-click 360 inertia, Right-click hold camera pan, Pinch-to-Zoom, Double-Tap & Loupe
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Right-click hold (button 2): pan camera / card smoothly without opening browser context menu
    if (e.button === 2) {
      e.preventDefault();
      setAutoSweep(false);
      e.currentTarget.setPointerCapture(e.pointerId);
      panDraggingRef.current = {
        active: true,
        pointerId: e.pointerId,
        lastX: e.clientX,
        lastY: e.clientY,
      };
      setIsPanDragging(true);
      draggingRef.current.active = false;
      tapCandidateRef.current = null;
      return;
    }

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // 2-finger pinch-to-zoom engages cleanly
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      pinchRef.current = {
        active: true,
        initialDistance: computePinchDistance(pts[0], pts[1]),
        initialZoom: zoom,
        hitLimitHaptic: false,
      };
      draggingRef.current.active = false;
      tapCandidateRef.current = null;
      return;
    }

    if (loupeActive) {
      e.currentTarget.setPointerCapture(e.pointerId);
      const rect = e.currentTarget.getBoundingClientRect();
      const stagePx = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
      const stagePy = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
      setLoupePos({ x: stagePx, y: stagePy, visible: true });
      return;
    }

    // Outside the card boundary on non-fullscreen zoomed-out stage -> allow downward swipe-to-dismiss!
    if (!isFullscreen && zoom <= 1.05 && e.pointerType === 'touch') {
      const rect = e.currentTarget.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const cardHalfW = 135 * zoom;
      const cardHalfH = (adaptiveBaseCardHeight * 0.5) * zoom;
      const outsideCard =
        Math.abs(e.clientX - cx) > cardHalfW || Math.abs(e.clientY - cy) > cardHalfH;
      if (outsideCard) {
        beginDismissDrag(e);
        return;
      }
    }

    setAutoSweep(false);
    e.currentTarget.setPointerCapture(e.pointerId);
    const now = performance.now();

    tapCandidateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startMs: now,
      maxMove: 0,
    };

    draggingRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      lastTime: now,
      baseRotY: orbitPhysicsRef.current.rotY,
      baseRotX: orbitPhysicsRef.current.rotX,
    };
    orbitPhysicsRef.current.velX = 0;
    orbitPhysicsRef.current.velY = 0;
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (panDraggingRef.current.active && panDraggingRef.current.pointerId === e.pointerId) {
      const frameDx = e.clientX - panDraggingRef.current.lastX;
      const frameDy = e.clientY - panDraggingRef.current.lastY;
      panDraggingRef.current.lastX = e.clientX;
      panDraggingRef.current.lastY = e.clientY;
      const worldPerPx = 2.0 / Math.max(1, adaptiveBaseCardHeight * zoom);
      const nextPan = clampCameraPan(
        panOffsetRef.current.x - frameDx * worldPerPx,
        panOffsetRef.current.y + frameDy * worldPerPx,
        zoom
      );
      setPanOffset(nextPan);
      if (zoom >= 4.5 && (Math.abs(nextPan.x) > 0.04 || Math.abs(nextPan.y) > 0.04)) {
        onDeepInspect?.();
      }
      return;
    }

    if (dismissDragRef.current.active && dismissDragRef.current.pointerId === e.pointerId) {
      moveDismissDrag(e);
      return;
    }

    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Handle 2-finger pinch-to-zoom smoothly without breaking the 3D WebGL frame
    if (pinchRef.current.active && activePointersRef.current.size >= 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = computePinchDistance(pts[0], pts[1]);
      const nextZoom = computeNextPinchZoom(
        pinchRef.current.initialZoom,
        pinchRef.current.initialDistance,
        dist
      );
      if ((nextZoom <= MIN_INSPECTOR_ZOOM || nextZoom >= MAX_INSPECTOR_ZOOM) && !pinchRef.current.hitLimitHaptic) {
        pinchRef.current.hitLimitHaptic = true;
        haptics.tap();
      } else if (nextZoom > MIN_INSPECTOR_ZOOM + 0.02 && nextZoom < MAX_INSPECTOR_ZOOM - 0.02) {
        pinchRef.current.hitLimitHaptic = false;
      }
      setZoom(nextZoom);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const stagePx = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const stagePy = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));

    const worldPerPx = 2.0 / Math.max(1, adaptiveBaseCardHeight * zoom);
    const cx = rect.left + rect.width * 0.5 - panOffsetRef.current.x / worldPerPx;
    const cy = rect.top + rect.height * 0.5 + panOffsetRef.current.y / worldPerPx;
    const zoomedW = Math.round(adaptiveBaseCardHeight * (63 / 88)) * zoom;
    const zoomedH = adaptiveBaseCardHeight * zoom;
    const cardPx = Math.max(0, Math.min(100, 50 + ((e.clientX - cx) / zoomedW) * 100));
    const cardPy = Math.max(0, Math.min(100, 50 + ((e.clientY - cy) / zoomedH) * 100));

    setStagePointer({ x: cardPx, y: cardPy });

    if (loupeActive) {
      setLoupePos({ x: stagePx, y: stagePy, visible: true });
      return;
    }

    if (tapCandidateRef.current && tapCandidateRef.current.pointerId === e.pointerId) {
      const moveDist = Math.hypot(
        e.clientX - tapCandidateRef.current.startX,
        e.clientY - tapCandidateRef.current.startY
      );
      if (moveDist > tapCandidateRef.current.maxMove) {
        tapCandidateRef.current.maxMove = moveDist;
      }
    }

    if (!draggingRef.current.active || draggingRef.current.pointerId !== e.pointerId) return;

    const now = performance.now();
    const dt = Math.max(0.008, (now - draggingRef.current.lastTime) * 0.001);
    const frameDx = e.clientX - draggingRef.current.lastX;
    const frameDy = e.clientY - draggingRef.current.lastY;

    const instVelY = (frameDx * 0.58) / dt;
    const instVelX = (-frameDy * 0.36) / dt;
    orbitPhysicsRef.current.velY = orbitPhysicsRef.current.velY * 0.45 + instVelY * 0.55;
    orbitPhysicsRef.current.velX = orbitPhysicsRef.current.velX * 0.45 + instVelX * 0.55;

    draggingRef.current.lastX = e.clientX;
    draggingRef.current.lastY = e.clientY;
    draggingRef.current.lastTime = now;

    const dx = e.clientX - draggingRef.current.startX;
    const dy = e.clientY - draggingRef.current.startY;
    const nextRotY = draggingRef.current.baseRotY + dx * 0.58;
    const nextRotX = applyRubberBandTiltX(draggingRef.current.baseRotX - dy * 0.36);

    if (Math.abs(frameDx) > 0.25 || Math.abs(frameDy) > 0.25) {
      christmasDragLastMoveMsRef.current = now;
      setChristmasRotateAudio(true);
      ensureOrbitLoop();
    }

    orbitPhysicsRef.current.rotY = nextRotY;
    orbitPhysicsRef.current.rotX = nextRotX;
    setRotY(nextRotY);
    setRotX(nextRotX);
    checkLenticularDetent(nextRotY, cardPx);
  };

  const handleStagePointerUp = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (panDraggingRef.current.active && (!e || panDraggingRef.current.pointerId === e.pointerId)) {
      panDraggingRef.current = { active: false, pointerId: null, lastX: 0, lastY: 0 };
      setIsPanDragging(false);
      if (e) return;
    }

    if (e && dismissDragRef.current.active && dismissDragRef.current.pointerId === e.pointerId) {
      endDismissDrag(e);
      activePointersRef.current.delete(e.pointerId);
      return;
    }

    if (e) {
      activePointersRef.current.delete(e.pointerId);
    } else {
      activePointersRef.current.clear();
    }

    if (pinchRef.current.active && activePointersRef.current.size < 2) {
      pinchRef.current.active = false;
    }

    if (e && tapCandidateRef.current && tapCandidateRef.current.pointerId === e.pointerId) {
      const tap = tapCandidateRef.current;
      tapCandidateRef.current = null;
      const now = performance.now();
      if (tap.maxMove < 10 && now - tap.startMs < 260) {
        if (isDoubleTap(lastTapRef.current, now, e.clientX, e.clientY)) {
          lastTapRef.current = null;
          setZoom((prev) => (prev > 1.25 ? 1.0 : 2.2));
          haptics.zoomSnap();
          soundEngine.playUiSwitch('select');
          draggingRef.current.active = false;
          orbitPhysicsRef.current.velX = 0;
          orbitPhysicsRef.current.velY = 0;
          return;
        }
        lastTapRef.current = { timeMs: now, x: e.clientX, y: e.clientY };
      }
    }

    if (!draggingRef.current.active) return;
    draggingRef.current.active = false;
    draggingRef.current.pointerId = null;

    if (gyroStatus === 'active') {
      gyroResumeAtRef.current = performance.now() + 450;
    }

    // Clamp peak fling angular speed so inertia stays silky & controllable
    orbitPhysicsRef.current.velY = Math.max(-720, Math.min(720, orbitPhysicsRef.current.velY));
    orbitPhysicsRef.current.velX = Math.max(-220, Math.min(220, orbitPhysicsRef.current.velX));
    ensureOrbitLoop();
  };

  const handleFlip180 = () => {
    setAutoSweep(false);
    haptics.flip();
    soundEngine.playCardSnap();
    flipCountRef.current += 1;
    if (flipCountRef.current >= 6) {
      onFlipFidgetMaster?.();
    }
    const nextTargetY = Math.abs(orbitPhysicsRef.current.rotY % 360) > 90 && Math.abs(orbitPhysicsRef.current.rotY % 360) < 270 ? 0 : 180;
    orbitPhysicsRef.current.rotY = nextTargetY;
    orbitPhysicsRef.current.velX = 0;
    orbitPhysicsRef.current.velY = 0;
    setRotY(nextTargetY);
  };

  const handleToggleLightsOff = () => {
    haptics.effectToggle();
    soundEngine.playUiSwitch('toggle');
    lightToggleCountRef.current += 1;
    if (lightToggleCountRef.current >= 10) {
      onLightFlickerMaster?.();
    }
    setLightsOff((v) => !v);
  };

  const handleCenterCard = () => {
    setAutoSweep(false);
    haptics.tap();
    soundEngine.playUiSwitch('select');
    gyroCalibRef.current = null;
    orbitPhysicsRef.current = { rotX: 0, rotY: 0, velX: 0, velY: 0 };
    setRotX(0);
    setRotY(0);
    setZoom(1);
    setPanOffset({ x: 0, y: 0 });
    setStagePointer({ x: 50, y: 50 });
  };

  const handleJumpLenticularPhase = (phase: -1 | 0 | 1) => {
    setAutoSweep(false);
    haptics.lenticularDetent();
    const targetRotY = phase * 22;
    const targetPointerX = phase < 0 ? 22 : phase > 0 ? 78 : 50;
    lastLenticularDetentRef.current = phase;
    orbitPhysicsRef.current = { rotX: 0, rotY: targetRotY, velX: 0, velY: 0 };
    setRotX(0);
    setRotY(targetRotY);
    setStagePointer({ x: targetPointerX, y: 50 });
  };

  const handleSelectFinish = (fid: FinishId) => {
    haptics.tap();
    soundEngine.playCardSnap();
    if (fid === 'lenticular') {
      haptics.lenticularDetent();
      soundEngine.playLenticularShimmer();
    }
    setActiveFinishId(fid);
    onChangeWildcardFinish?.(fid);
    if (isWildcardMode) {
      onWildcardFinishTested?.(fid);
    }
  };

  const handleSelectPreviewCard = (choice: CardDefinition) => {
    setPreviewCardId(choice.id);
    if (choice.bookSeries) {
      setSelectedSeriesId(choice.bookSeries);
    }
    if (choice.defaultFinishId && choice.id !== WILDCARD_CARD.id) {
      handleSelectFinish(choice.defaultFinishId);
    } else {
      haptics.tap();
      soundEngine.playCardSnap();
    }
  };

  const seriesShortLabels: Record<BookSeriesId, string> = {
    'xenoblade-2': 'Xenoblade 2',
    'xenoblade-3': 'Xenoblade 3',
    ddlc: 'DDLC',
    'ace-attorney': 'Ace Attorney',
    'honkai-star-rail': 'Honkai: Star Rail',
    ado: 'Ado',
    umamusume: 'Umamusume',
    bioshock: 'BioShock',
    warframe: 'Warframe',
    pokemon: 'Pokémon',
    balatro: 'Balatro',
    matematicas: 'Matemáticas',
    'archivo-base': 'Archivo Base',
    especial: 'Especial',
  };

  const isVisibleCatalogCard = (card: CardDefinition | undefined): card is CardDefinition => {
    if (!card) return false;
    if (card.isSecret && !ownedCardIds?.has(card.id)) return false;
    return true;
  };

  const visibleBookSeries = BOOK_SERIES.filter((series) =>
    series.categories.some((cat) =>
      cat.cardIds.some((id) => isVisibleCatalogCard(CARD_MAP[id]))
    )
  );

  const normalizeText = (value: string) =>
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const normalizedSearch = normalizeText(cardSearch.trim());
  const activeSeriesSpec = visibleBookSeries.find((s) => s.id === selectedSeriesId) ?? visibleBookSeries[0];

  const previewGroups: Array<{ id: string; label: string; cards: CardDefinition[] }> = normalizedSearch
    ? (() => {
        const groups: Array<{ id: string; label: string; cards: CardDefinition[] }> = [];
        const wildcardHaystack = normalizeText(
          `${WILDCARD_CARD.setNumber} ${WILDCARD_CARD.title} ${WILDCARD_CARD.subtitle} ${WILDCARD_CARD.series}`
        );
        if (wildcardHaystack.includes(normalizedSearch)) {
          groups.push({
            id: 'wildcard',
            label: 'Calibración del estudio',
            cards: [WILDCARD_CARD],
          });
        }
        for (const series of visibleBookSeries) {
          for (const category of series.categories) {
            const matchedCards = category.cardIds
              .map((id) => CARD_MAP[id])
              .filter((card): card is CardDefinition => {
                if (!isVisibleCatalogCard(card)) return false;
                const haystack = normalizeText(
                  `${card.setNumber} ${card.title} ${card.subtitle} ${card.series} ${category.title}`
                );
                return haystack.includes(normalizedSearch);
              });
            if (matchedCards.length > 0) {
              groups.push({
                id: `${series.id}-${category.id}`,
                label: `${seriesShortLabels[series.id]} · ${category.title}`,
                cards: matchedCards,
              });
            }
          }
        }
        const matchedProdigious = PRODIGIOUS_CARDS.filter((card) => {
          if (!isVisibleCatalogCard(card)) return false;
          const haystack = normalizeText(
            `${card.setNumber} ${card.title} ${card.subtitle} ${card.series} prodigioso`
          );
          return haystack.includes(normalizedSearch);
        });
        if (matchedProdigious.length > 0) {
          groups.push({
            id: 'prodigious',
            label: 'Libro Prodigioso',
            cards: matchedProdigious,
          });
        }
        return groups;
      })()
    : activeSeriesSpec.categories
        .map((category) => ({
          id: category.id,
          label: category.title,
          cards: category.cardIds
            .map((id) => CARD_MAP[id])
            .filter((card): card is CardDefinition => isVisibleCatalogCard(card)),
        }))
        .filter((g) => g.cards.length > 0);

  const dismissMetrics = evaluateSwipeDismiss(dismissY, 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Inspector 360 de ${cardDef.title}`}
      className={`fixed inset-0 z-50 h-[100dvh] w-full overscroll-none flex items-end sm:items-center justify-center ${
        isFullscreen ? 'p-0 overflow-hidden' : 'p-0 sm:p-4 md:p-8 overflow-y-auto overscroll-y-contain'
      }`}
      style={{
        backgroundColor: `rgba(0, 0, 0, ${(0.9 * dismissMetrics.opacity).toFixed(3)})`,
        transition: isDismissDragging ? 'none' : 'background-color 220ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      data-testid="card-inspector-modal"
      data-fullscreen={isFullscreen ? 'true' : 'false'}
      data-zoom={zoom.toFixed(2)}
      data-pan-x={panOffset.x.toFixed(3)}
      data-pan-y={panOffset.y.toFixed(3)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        className={`animate-tactical-enter will-change-transform ${
          isFullscreen
            ? 'w-screen h-[100dvh]'
            : 'w-full max-w-6xl h-[100dvh] sm:h-auto sm:max-h-[92dvh] sm:p-[1px] sm:chamfer-lg bg-[#3B414D]'
        }`}
        style={{
          transform: `translate3d(0, ${dismissY}px, 0) scale3d(${dismissMetrics.scale}, ${dismissMetrics.scale}, 1)`,
          transition: isDismissDragging
            ? 'none'
            : 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div
          className={`bg-[#14171D] text-[#F8FAFC] grid grid-cols-1 overflow-y-auto lg:overflow-hidden overscroll-y-contain ${
            isFullscreen
              ? 'w-screen h-[100dvh]'
              : 'w-full h-full sm:chamfer-lg lg:grid-cols-12'
          }`}
        >
        {/* Left/Center 360° Stage */}
        <div
          ref={stageRef}
          data-testid="inspector-360-stage"
          onContextMenu={(e) => e.preventDefault()}
          className={`relative flex flex-col items-center justify-between transition-colors duration-300 ${
            isFullscreen
              ? 'col-span-1 fixed inset-0 w-screen h-[100dvh] p-0 overflow-hidden'
              : 'lg:col-span-7 min-h-[68dvh] lg:min-h-[560px] px-3 sm:px-6 py-3 sm:py-5 border-b lg:border-b-0 lg:border-r border-[#3B414D] safe-area-pt'
          } ${lightsOff ? 'bg-[#050608]' : 'bg-[#1A1D23]'}`}
          style={{
            backgroundImage: lightsOff
              ? 'none'
              : 'linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
        >
          <RegistrationMarks tone="light" />

          {/* Top Telemetry + Desktop Action Overlay (floating over stage in fullscreen so card canvas fills 100vw x 100dvh) */}
          <div
            className={
              isFullscreen
                ? 'pointer-events-none absolute top-0 inset-x-0 z-30 px-3 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] flex flex-col gap-2'
                : 'contents'
            }
          >
            {/* Top Telemetry & Mobile Swipe-to-Dismiss Handle */}
            <div
              onPointerDown={!isFullscreen ? beginDismissDrag : undefined}
              onPointerMove={!isFullscreen ? moveDismissDrag : undefined}
              onPointerUp={!isFullscreen ? endDismissDrag : undefined}
              onPointerCancel={!isFullscreen ? endDismissDrag : undefined}
              className={`${
                isFullscreen
                  ? 'pointer-events-auto bg-[#14171D]/85 border border-[#3B414D]/90 chamfer-sm px-3 py-1.5'
                  : 'order-1'
              } w-full relative z-20 flex flex-col gap-1.5 touch-none select-none`}
            >
              {!isFullscreen && (
                <div
                  data-testid="inspector-dismiss-handle"
                  className="flex lg:hidden items-center justify-center py-1 cursor-grab active:cursor-grabbing"
                  title="Desliza hacia abajo para cerrar"
                >
                  <span className="w-11 h-1.5 rounded-full bg-[#4B5563]" aria-hidden="true" />
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs min-w-0">
                  <span className="w-2 h-2 bg-[#FFE600] shrink-0" aria-hidden="true" />
                  <span className="hidden sm:block w-16 h-2.5 tactical-ruler-light" aria-hidden="true" />
                  <DiamondPips filled={3} total={5} tone="light" />
                  <span className="font-mono-num text-[#FFE600] shrink-0">
                    {Math.round(((rotY % 360) + 360) % 360)}°
                  </span>
                  {!isMobile && (
                    <span className="hidden xl:inline text-[10px] text-[#9AA3AF] truncate">
                      Clic der. mover cámara
                    </span>
                  )}
                  {gyroStatus === 'denied' && (
                    <span className="text-[10px] text-[#FCA5A5] truncate">Giroscopio bloqueado</span>
                  )}
                  {gyroStatus === 'unsupported' && (
                    <span className="text-[10px] text-[#9AA3AF] truncate">Sin sensor · Usa arrastre</span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isMobile && isFullscreen && (
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        soundEngine.playUiSwitch('select');
                        setIsFullscreen(false);
                      }}
                      data-testid="inspector-fullscreen-btn"
                      aria-pressed={true}
                      aria-label="Salir de pantalla completa"
                      className="chamfer-btn min-h-[40px] px-3 py-1.5 text-xs font-semibold bg-[#FFE600] text-[#111316] flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Salir</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      haptics.dismiss();
                      onClose();
                    }}
                    aria-label="Cerrar inspector"
                    className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center chamfer-sm bg-[#272D38] text-[#CBD2D9] hover:text-[#111316] hover:bg-[#FFE600] cursor-pointer transition-colors"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                  {isFullscreen && !isMobile && (
                    <button
                      type="button"
                      onClick={() => {
                        haptics.dismiss();
                        onClose();
                      }}
                      aria-label="Cerrar inspector"
                      className="hidden lg:flex min-h-[36px] min-w-[36px] items-center justify-center chamfer-sm bg-[#272D38] text-[#CBD2D9] hover:text-[#111316] hover:bg-[#FFE600] cursor-pointer transition-colors"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Primary 3D Manipulation Dock (Desktop Only) */}
            {!isMobile && (
            <div
              className={`${
                isFullscreen
                  ? 'pointer-events-auto w-fit max-w-full bg-[#14171D]/85 border border-[#3B414D]/90 chamfer-sm px-2 py-1.5'
                  : 'order-3 lg:order-2 w-full pb-1 lg:pb-0 lg:pt-1'
              } relative z-20 flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar touch-pan-x`}
            >
              <button
                type="button"
                onClick={handleFlip180}
                className="chamfer-btn min-h-[40px] lg:min-h-[32px] px-3 py-1.5 text-xs font-medium bg-[#272D38] hover:bg-[#363E4D] text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Voltear</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  haptics.effectToggle();
                  soundEngine.playUiSwitch('toggle');
                  setAutoSweep((v) => !v);
                }}
                aria-pressed={autoSweep}
                data-testid="inspector-autosweep-btn"
                className={`chamfer-btn min-h-[40px] lg:min-h-[32px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  autoSweep
                    ? 'bg-[#67E8F9] text-[#0F172A]'
                    : 'bg-[#272D38] hover:bg-[#363E4D] text-white'
                }`}
              >
                {autoSweep ? <Pause className="w-3.5 h-3.5" aria-hidden="true" /> : <Play className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>Barrido 3D</span>
              </button>
              <button
                type="button"
                onClick={() => void handleToggleGyro()}
                aria-pressed={gyroStatus === 'active'}
                data-testid="inspector-gyro-btn"
                className={`chamfer-btn min-h-[40px] lg:min-h-[32px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  gyroStatus === 'active'
                    ? 'bg-[#34D399] text-[#052E16]'
                    : 'bg-[#272D38] hover:bg-[#363E4D] text-white'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{gyroStatus === 'active' ? 'Giroscopio ON' : 'Giroscopio'}</span>
              </button>
              <button
                type="button"
                onClick={handleCenterCard}
                data-testid="inspector-center-btn"
                className="chamfer-btn min-h-[40px] lg:min-h-[32px] px-3 py-1.5 text-xs font-medium bg-[#272D38] hover:bg-[#363E4D] text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                Centrar
              </button>
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  soundEngine.playUiSwitch('select');
                  setIsFullscreen((v) => !v);
                }}
                data-testid="inspector-fullscreen-btn"
                aria-pressed={isFullscreen}
                aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa 360°'}
                className={`chamfer-btn min-h-[40px] lg:min-h-[32px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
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
            </div>
            )}
          </div>

          {/* 360° Interactive Orbit Area (full-screen bleed in fullscreen mode, never clipped by bars) */}
          <div
            ref={orbitAreaRef}
            data-testid="inspector-orbit-area"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={handleStagePointerUp}
            onPointerLeave={() => {
              if (!panDraggingRef.current.active) {
                handleStagePointerUp();
              }
              setLoupePos((p) => ({ ...p, visible: false }));
            }}
            className={`${
              isFullscreen
                ? 'absolute inset-0 w-full h-full z-10'
                : `order-2 lg:order-3 relative w-full ${
                    isMobile ? 'h-[clamp(320px,54dvh,470px)]' : 'h-[clamp(290px,46dvh,440px)]'
                  }`
            } flex items-center justify-center touch-none card-touch-guard overflow-hidden select-none ${
              isPanDragging
                ? 'cursor-move'
                : loupeActive
                ? 'cursor-crosshair'
                : 'cursor-grab active:cursor-grabbing'
            }`}
          >
            {(() => {
              const zoomedW = Math.round(260 * zoom);
              const zoomedH = Math.round(adaptiveBaseCardHeight * zoom);
              const loupeZoom = 2.2;
              const loupeCardW = Math.round(zoomedW * loupeZoom);
              const loupeCardH = Math.round(zoomedH * loupeZoom);
              const loupeLeft = Math.round(72 - (stagePointer.x / 100) * loupeCardW);
              const loupeTop = Math.round(72 - (stagePointer.y / 100) * loupeCardH);
              const allowFullHd = !isSoftwareMode && (!isMobile || isFullscreen);

              return (
                <>
                  {cardDef.isProdigious && !isSoftwareMode && !isFinishLockedMystery && (
                    <div
                      aria-hidden="true"
                      data-testid="prodigious-stage-aura"
                      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
                    >
                      {/* Outer slow-drifting pastel prism corona (strictly outside/behind the card) */}
                      <div
                        className="animate-prodigious-aura absolute top-1/2 left-1/2 w-[380px] h-[470px] rounded-full blur-3xl"
                        style={{
                          opacity: lightsOff ? 0.34 : 0.24,
                          marginLeft: `${(-rotY * 0.4).toFixed(1)}px`,
                          marginTop: `${(rotX * 0.4).toFixed(1)}px`,
                          background:
                            'conic-gradient(from 40deg at 50% 50%, rgba(56, 189, 248, 0.55), rgba(168, 85, 247, 0.5), rgba(244, 114, 182, 0.52), rgba(250, 204, 21, 0.42), rgba(52, 211, 153, 0.48), rgba(56, 189, 248, 0.55))',
                        }}
                      />
                      {/* Secondary soft spectral halo breathing around card silhouette */}
                      <div
                        className="animate-prodigious-pulse absolute top-1/2 left-1/2 w-[310px] h-[410px] rounded-full blur-2xl"
                        style={{
                          background:
                            'radial-gradient(circle at 30% 25%, rgba(103, 232, 249, 0.22), transparent 55%), radial-gradient(circle at 72% 72%, rgba(244, 114, 182, 0.22), transparent 56%), radial-gradient(circle at 50% 50%, rgba(250, 204, 21, 0.12), transparent 65%)',
                        }}
                      />
                    </div>
                  )}

                  <div className="relative z-10 w-[260px] h-[363px] shrink-0">
                    <CollectibleCard
                      card={cardDef}
                      finishId={activeFinishId}
                      serial={serial || 1}
                      pulledAt={pulledAt}
                      size="lg"
                      lockedMystery={isFinishLockedMystery}
                      interactiveTilt={false}
                      externalTilt={{ x: rotX, y: rotY }}
                      externalPointer={stagePointer}
                      enableWebGL={true}
                      zoom={zoom}
                      panOffset={panOffset}
                      inspectorStageSize={orbitStageSize}
                      baseCardHeight={adaptiveBaseCardHeight}
                      highResArtwork={allowFullHd}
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
                          lockedMystery={isFinishLockedMystery}
                          interactiveTilt={false}
                          externalTilt={{ x: rotX, y: rotY }}
                          externalPointer={stagePointer}
                          enableWebGL={false}
                          resolutionScale={isSoftwareMode ? 1.0 : 2.0}
                          highResArtwork={allowFullHd}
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

          {/* Mobile Non-Fullscreen: ONLY Shimmering "Inspeccionar" CTA at bottom of card stage */}
          {isMobile && !isFullscreen && (
            <div className="order-3 w-full pt-2 pb-1 relative z-20 flex flex-col items-center gap-1.5">
              <button
                type="button"
                data-testid="inspector-mobile-inspect-btn"
                onClick={() => {
                  haptics.lenticularDetent();
                  soundEngine.playLenticularShimmer();
                  setIsFullscreen(true);
                }}
                className="inspect-shimmer-btn chamfer-btn min-h-[48px] px-7 py-2.5 bg-gradient-to-r from-[#FFE600] via-[#FFF380] to-[#67E8F9] text-[#111316] font-display font-bold text-sm tracking-wide flex items-center justify-center gap-2.5 border border-white/70 cursor-pointer active:scale-[0.97] transition-transform"
              >
                <span aria-hidden="true" className="inspect-shimmer-sweep" />
                <Sparkles className="w-4 h-4 relative z-10 text-[#111316] animate-pulse" aria-hidden="true" />
                <span className="relative z-10">Inspeccionar</span>
                <Sparkles className="w-3.5 h-3.5 relative z-10 text-[#0F172A]/80" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Mobile Fullscreen: All 8 Inspection Buttons floating cleanly above full-bleed card */}
          {isMobile && isFullscreen && (
            <div className="pointer-events-none absolute bottom-0 inset-x-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div
                data-testid="inspector-mobile-fullscreen-controls"
                className="pointer-events-auto w-full p-2 bg-[#14171D]/88 border border-[#3B414D]/90 chamfer-sm grid grid-cols-4 gap-1.5"
              >
                <button
                  type="button"
                  onClick={handleFlip180}
                  className="chamfer-sm min-h-[48px] px-1.5 py-1.5 text-[10.5px] font-medium bg-[#272D38] active:bg-[#363E4D] text-white flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
                >
                  <RotateCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="leading-none">Voltear</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    haptics.effectToggle();
                    soundEngine.playUiSwitch('toggle');
                    setAutoSweep((v) => !v);
                  }}
                  aria-pressed={autoSweep}
                  data-testid="inspector-autosweep-btn"
                  className={`chamfer-sm min-h-[48px] px-1.5 py-1.5 text-[10.5px] font-medium flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                    autoSweep
                      ? 'bg-[#67E8F9] text-[#0F172A]'
                      : 'bg-[#272D38] active:bg-[#363E4D] text-white'
                  }`}
                >
                  {autoSweep ? <Pause className="w-4 h-4 shrink-0" aria-hidden="true" /> : <Play className="w-4 h-4 shrink-0" aria-hidden="true" />}
                  <span className="leading-none">Barrido</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleGyro()}
                  aria-pressed={gyroStatus === 'active'}
                  data-testid="inspector-gyro-btn"
                  className={`chamfer-sm min-h-[48px] px-1.5 py-1.5 text-[10.5px] font-medium flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                    gyroStatus === 'active'
                      ? 'bg-[#34D399] text-[#052E16]'
                      : 'bg-[#272D38] active:bg-[#363E4D] text-white'
                  }`}
                >
                  <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="leading-none">{gyroStatus === 'active' ? 'Giro ON' : 'Giroscopio'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCenterCard}
                  className="chamfer-sm min-h-[48px] px-1.5 py-1.5 text-[10.5px] font-medium bg-[#272D38] active:bg-[#363E4D] text-white flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
                >
                  <Crosshair className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="leading-none">Centrar</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    haptics.effectToggle();
                    soundEngine.playUiSwitch('toggle');
                    setLoupeActive((v) => !v);
                  }}
                  aria-pressed={loupeActive}
                  className={`chamfer-sm min-h-[48px] px-1.5 py-1.5 text-[10.5px] font-medium flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                    loupeActive
                      ? 'bg-[#FFE600] text-[#111316]'
                      : 'bg-[#272D38] text-[#E2E8F0] active:bg-[#363E4D]'
                  }`}
                >
                  <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="leading-none">Lupa</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    haptics.effectToggle();
                    soundEngine.playUiSwitch('toggle');
                    setUvLight((v) => !v);
                  }}
                  aria-pressed={uvLight}
                  className={`chamfer-sm min-h-[48px] px-1.5 py-1.5 text-[10.5px] font-medium flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                    uvLight
                      ? 'bg-[#7C3AED] text-white'
                      : 'bg-[#272D38] text-[#E2E8F0] active:bg-[#363E4D]'
                  }`}
                >
                  <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="leading-none">Luz UV</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    haptics.effectToggle();
                    soundEngine.playUiSwitch('toggle');
                    setThermalActive((v) => !v);
                  }}
                  aria-pressed={thermalActive}
                  className={`chamfer-sm min-h-[48px] px-1.5 py-1.5 text-[10.5px] font-medium flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                    thermalActive
                      ? 'bg-[#EA580C] text-white'
                      : 'bg-[#272D38] text-[#E2E8F0] active:bg-[#363E4D]'
                  }`}
                >
                  <Flame className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="leading-none">Calor</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleLightsOff}
                  aria-pressed={lightsOff}
                  className={`chamfer-sm min-h-[48px] px-1.5 py-1.5 text-[10.5px] font-medium flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                    lightsOff
                      ? 'bg-[#10B981] text-[#052E16]'
                      : 'bg-[#272D38] text-[#E2E8F0] active:bg-[#363E4D]'
                  }`}
                >
                  {lightsOff ? <Lightbulb className="w-4 h-4 shrink-0" aria-hidden="true" /> : <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />}
                  <span className="leading-none">{lightsOff ? 'Encender' : 'Apagar'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Desktop Bottom Environment Tools & Zoom (floating over stage in fullscreen) */}
          {!isMobile && (
          <div
            className={
              isFullscreen
                ? 'pointer-events-none absolute bottom-0 inset-x-0 z-30 px-3 sm:px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))]'
                : 'order-4 w-full relative z-20'
            }
          >
            <div
              className={`w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                isFullscreen
                  ? 'pointer-events-auto bg-[#14171D]/88 border border-[#3B414D]/90 chamfer-sm px-3 py-2'
                  : 'pt-3 border-t border-[#3B414D]'
              }`}
            >
              <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar touch-pan-x">
                <button
                  type="button"
                  onClick={() => {
                    haptics.effectToggle();
                    soundEngine.playUiSwitch('toggle');
                    setLoupeActive((v) => !v);
                  }}
                  aria-pressed={loupeActive}
                  className={`chamfer-btn min-h-[40px] lg:min-h-[32px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    loupeActive
                      ? 'bg-[#FFE600] text-[#111316]'
                      : 'bg-[#272D38] text-[#E2E8F0] hover:bg-[#363E4D]'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Lupa</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    haptics.effectToggle();
                    soundEngine.playUiSwitch('toggle');
                    setUvLight((v) => !v);
                  }}
                  aria-pressed={uvLight}
                  className={`chamfer-btn min-h-[40px] lg:min-h-[32px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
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
                  onClick={() => {
                    haptics.effectToggle();
                    soundEngine.playUiSwitch('toggle');
                    setThermalActive((v) => !v);
                  }}
                  aria-pressed={thermalActive}
                  className={`chamfer-btn min-h-[40px] lg:min-h-[32px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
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
                  onClick={handleToggleLightsOff}
                  aria-pressed={lightsOff}
                  className={`chamfer-btn min-h-[40px] lg:min-h-[32px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    lightsOff
                      ? 'bg-[#10B981] text-[#052E16]'
                      : 'bg-[#272D38] text-[#E2E8F0] hover:bg-[#363E4D]'
                  }`}
                >
                  {lightsOff ? <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" /> : <Sun className="w-3.5 h-3.5" aria-hidden="true" />}
                  <span>{lightsOff ? 'Encender luz' : 'Apagar luz'}</span>
                </button>
              </div>

              <label className="flex items-center justify-between sm:justify-end gap-2.5 text-xs text-[#9AA3AF] min-h-[36px]">
                <span>Zoom</span>
                <input
                  type="range"
                  min={MIN_INSPECTOR_ZOOM}
                  max={MAX_INSPECTOR_ZOOM}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => {
                    const nextZoom = clampZoom(Number(e.target.value));
                    setZoom(nextZoom);
                    if (
                      nextZoom >= 4.5 &&
                      (Math.abs(panOffsetRef.current.x) > 0.04 || Math.abs(panOffsetRef.current.y) > 0.04)
                    ) {
                      onDeepInspect?.();
                    }
                  }}
                  data-testid="inspector-zoom-slider"
                  className="flex-1 sm:flex-none sm:w-28 accent-[#FFE600] h-6"
                />
                <span className="font-mono-num text-[#FFE600] w-10 text-right" data-testid="inspector-zoom-value">
                  {zoom.toFixed(1)}x
                </span>
              </label>
            </div>
          </div>
          )}
        </div>

        {/* Right Details & Wildcard 21-Finish Selector */}
        {!isFullscreen && (
        <div className="lg:col-span-5 p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-6 lg:max-h-[90dvh] lg:overflow-y-auto overscroll-y-contain touch-pan-y bg-[#14171D]">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <p className="text-xs text-[#9AA3AF]">
                    {cardDef.isProdigious ? (
                      <span className="text-[#67E8F9] font-medium">Libro Prodigioso</span>
                    ) : (
                      cardDef.series
                    )}
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono-num">{cardDef.setNumber}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono-num text-[#FFE600]">#{String(serial || 1).padStart(4, '0')}</span>
                  </p>
                  <DiamondPips
                    filled={isFinishLockedMystery ? 0 : Math.min(5, Math.max(1, Math.ceil((finishSpec.order / 21) * 5)))}
                    total={5}
                    tone="light"
                  />
                </div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-white mt-1.5">
                  {cardDef.title}
                </h2>
                <p className="text-sm text-[#CBD2D9] mt-0.5">{cardDef.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  haptics.dismiss();
                  onClose();
                }}
                aria-label="Cerrar inspector"
                className="hidden lg:flex min-h-[40px] min-w-[40px] items-center justify-center chamfer-sm p-2 border border-[#3B414D] text-[#CBD2D9] hover:text-[#FFE600] hover:border-[#FFE600] cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="border-t border-[#2A2F3A] pt-4 space-y-3">
              <p className="text-sm text-[#9AA3AF] leading-relaxed">
                {cardDef.lore}
              </p>

              {cardDef.quote && (
                <blockquote
                  data-testid="card-description-quote"
                  className="border-l-2 border-[#F59E0B] bg-white/[0.03] px-3.5 py-2.5 space-y-1.5"
                >
                  <p className="text-xs italic text-[#CBD2D9] leading-relaxed">
                    “
                    {cardDef.quote.text
                      .split(/(\*\*[^*]+\*\*)/g)
                      .map((part, idx) =>
                        part.startsWith('**') && part.endsWith('**') ? (
                          <strong key={idx} className="font-semibold text-white not-italic">
                            {part.slice(2, -2)}
                          </strong>
                        ) : (
                          <React.Fragment key={idx}>{part}</React.Fragment>
                        )
                      )}
                    ”
                  </p>
                  {cardDef.quote.attribution && (
                    <footer className="text-[11px] font-mono-num text-[#FBBF24]">
                      — {cardDef.quote.attribution}
                    </footer>
                  )}
                </blockquote>
              )}

              {cardDef.descriptionLink && (
                <a
                  href={cardDef.descriptionLink.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="card-description-link"
                  className="inline-flex items-center gap-1.5 text-xs font-mono-num text-[#FFE600] hover:text-white underline underline-offset-4 transition-colors"
                >
                  <span>{cardDef.descriptionLink.label}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </a>
              )}

              {cardDef.isProdigious && (() => {
                const sourceCard = cardDef.prodigiousSourceCardId
                  ? CARD_MAP[cardDef.prodigiousSourceCardId]
                  : null;
                const sourceSetNumbers = (cardDef.prodigiousSourceCardIds ?? [])
                  .map((id) => CARD_MAP[id]?.setNumber)
                  .filter((code): code is string => Boolean(code));
                const multiSetCodes =
                  sourceSetNumbers.length > 10
                    ? `${sourceSetNumbers.length} cartas · ${sourceSetNumbers[0]}..${sourceSetNumbers[sourceSetNumbers.length - 1]}`
                    : sourceSetNumbers.join(', ');
                const materialText =
                  cardDef.prodigiousSourceCardIds && cardDef.prodigiousSourceCardIds.length > 1
                    ? `${cardDef.prodigiousSourceLabel ?? `Cualquier ${cardDef.title}`} (${multiSetCodes})`
                    : sourceCard
                    ? `${sourceCard.title} (${sourceCard.setNumber})`
                    : null;
                const requiredCopies = cardDef.prodigiousRequiredCopies ?? 25;
                const achievementTarget = cardDef.prodigiousAchievementTarget;
                return (
                  <div
                    data-testid="prodigious-inspector-signals"
                    className="relative overflow-hidden border border-[#67E8F9]/35 bg-[#0D111A]"
                  >
                    <div
                      aria-hidden="true"
                      className="h-[2px] w-full bg-gradient-to-r from-[#38BDF8] via-[#C084FC] via-[#F472B6] to-[#FACC15]"
                    />
                    <div className="p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono-num text-[11px] font-bold uppercase tracking-[0.1em] text-transparent bg-clip-text bg-gradient-to-r from-[#67E8F9] via-[#E879F9] to-[#FDE047]">
                          <Sparkles className="w-3.5 h-3.5 text-[#67E8F9] shrink-0" aria-hidden="true" />
                          <span>Edición Prodigiosa · Lenticular Única</span>
                        </span>
                        <span className="font-mono-num text-[10px] text-[#67E8F9]/80">
                          ✦ SINGULAR
                        </span>
                      </div>

                      <p className="text-xs text-[#CBD2D9] leading-relaxed">
                        Pieza del <strong>Libro Prodigioso</strong> sin categoría, serie ni acabado alternativo: el arte exclusivo de esta edición solo existe en <strong>Lenticular 3D</strong>.
                      </p>

                      {typeof achievementTarget === 'number' ? (
                        <div className="pt-1.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
                          <span className="text-[#94A3B8]">
                            Condición:{' '}
                            <strong className="text-white">Conseguir {achievementTarget} logros</strong>
                          </span>
                          <span className="text-[#67E8F9]">Sin fusión requerida</span>
                        </div>
                      ) : (
                        materialText && (
                          <div className="pt-1.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
                            <span className="text-[#94A3B8]">
                              Material válido:{' '}
                              <strong className="text-white">{materialText}</strong>
                            </span>
                            <span className="text-[#67E8F9]">Fusión: {requiredCopies}× copias</span>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Finish Metadata */}
            <div className="border-t border-[#2A2F3A] pt-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#9AA3AF]">Acabado</span>
                <span className="font-medium text-white">
                  {isFinishLockedMystery
                    ? '???'
                    : `${finishSpec.name} (${finishSpec.englishName})`}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#9AA3AF]">Categoría</span>
                <span className="text-[#FFE600] font-mono-num">
                  {isFinishLockedMystery ? 'Edición Limitada · ???' : finishSpec.tier}
                </span>
              </div>
              {!cardDef.isWildcard && (
                <div
                  className="flex items-center justify-between text-xs"
                  data-testid="inspector-favorite-rarity"
                >
                  <span className="text-[#9AA3AF]">Rareza predilecta</span>
                  <span
                    className={`font-medium ${
                      activeFinishId === cardDef.defaultFinishId ? 'text-[#FFE600]' : 'text-white'
                    }`}
                  >
                    {FINISH_MAP[cardDef.defaultFinishId].name}
                    {activeFinishId === cardDef.defaultFinishId ? ' ★' : ''}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#9AA3AF]">Valor de mercado</span>
                <span className="font-mono-num text-white">
                  {isFinishLockedMystery ? '???' : finishSpec.sellValue} monedas
                </span>
              </div>
              {pulledAt && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#9AA3AF]">Fecha de apertura</span>
                  <span className="font-mono-num text-white">
                    {new Date(pulledAt).toLocaleDateString('es-ES')}
                  </span>
                </div>
              )}
              <p className="text-xs text-[#9AA3AF] pt-1 leading-relaxed">
                {isFinishLockedMystery ? lockedFinishHint : finishSpec.description}
              </p>
              {activeFinishId === 'lenticular' && (() => {
                const sweep = computeLenticularSweep(rotY, 0.5, stagePointer.x / 100);
                const [wL, wC, wR] = computeLenticularThreePhaseWeights(sweep);
                const leftTitle = cardDef.lenticularPhaseUrls?.leftLabel ?? 'Flip Alternativo (←)';
                const centerTitle = cardDef.lenticularPhaseUrls?.centerLabel ?? 'Vista Principal 3D';
                const rightTitle = cardDef.lenticularPhaseUrls?.rightLabel ?? 'Flip Alternativo (→)';
                const activeLabel =
                  wL >= wC && wL >= wR
                    ? leftTitle
                    : wR >= wC && wR >= wL
                    ? rightTitle
                    : centerTitle;
                return (
                  <div className="pt-2 space-y-1.5" data-testid="lenticular-phase-readout">
                    <div className="flex items-center justify-between text-[11px] font-mono-num">
                      <span className="text-[#67E8F9]">Fase óptica activa</span>
                      <span className="text-white font-semibold truncate max-w-[60%] text-right">{activeLabel}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1 text-[10px] font-mono-num text-center">
                      <button
                        type="button"
                        onClick={() => handleJumpLenticularPhase(-1)}
                        className={`px-1.5 py-1.5 border cursor-pointer transition-colors ${wL > 0.35 ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#67E8F9]' : 'border-[#2A2F3A] text-[#9AA3AF] hover:border-[#38BDF8]/60 hover:text-white'}`}
                      >
                        Flip ← {Math.round(wL * 100)}%
                      </button>
                      <button
                        type="button"
                        onClick={() => handleJumpLenticularPhase(0)}
                        className={`px-1.5 py-1.5 border cursor-pointer transition-colors ${wC > 0.35 ? 'border-white/80 bg-white/15 text-white' : 'border-[#2A2F3A] text-[#9AA3AF] hover:border-white/50 hover:text-white'}`}
                      >
                        3D {Math.round(wC * 100)}%
                      </button>
                      <button
                        type="button"
                        onClick={() => handleJumpLenticularPhase(1)}
                        className={`px-1.5 py-1.5 border cursor-pointer transition-colors ${wR > 0.35 ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#67E8F9]' : 'border-[#2A2F3A] text-[#9AA3AF] hover:border-[#38BDF8]/60 hover:text-white'}`}
                      >
                        Flip → {Math.round(wR * 100)}%
                      </button>
                    </div>
                  </div>
                );
              })()}
              {activeFinishId === 'thermochromic' && (
                <p className="text-xs text-[#FDBA74] pt-1 leading-relaxed">
                  Desliza el dedo o cursor sobre la carta para trazar calor con inercia térmica o activa «Calor táctil» para revelar toda la lámina líquida.
                </p>
              )}
            </div>

            {/* Artist / Contribution Metadata */}
            {cardDef.artists && cardDef.artists.length > 0 && (
              <div
                className="border-t border-[#2A2F3A] pt-4 space-y-2"
                data-testid="inspector-artist-credits"
              >
                <div className="text-[11px] font-mono-num uppercase tracking-[0.08em] text-[#9AA3AF]">
                  {cardDef.artists.length > 1 ? 'Artistas y contribuciones' : 'Artista'}
                </div>
                <div className="space-y-1.5">
                  {cardDef.artists.map((artist, idx) => (
                    <div
                      key={`${artist.name}-${idx}`}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-white break-words">{artist.name}</span>
                        {(cardDef.artists.length > 1 || !artist.profileUrl) && artist.role && (
                          <span className="block text-[11px] text-[#9AA3AF]">{artist.role}</span>
                        )}
                      </div>
                      {artist.profileUrl ? (
                        <a
                          href={artist.profileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-mono-num text-[#FFE600] hover:text-white underline underline-offset-4 shrink-0"
                        >
                          <span>Perfil</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="text-[11px] font-mono-num text-[#9AA3AF] shrink-0">
                          Autor de Folio
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Wildcard Inspector Controls */}
            {isWildcardMode && (
              <div className="border-t border-[#2A2F3A] pt-4 space-y-4">
                <div className="space-y-2.5" data-testid="preview-card-organizer">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-baseline gap-2 min-w-0">
                      <p className="text-xs font-medium text-white shrink-0">Carta de prueba</p>
                      <span className="text-[11px] text-[#9AA3AF] font-mono-num truncate">
                        {cardDef.setNumber} · {cardDef.title}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectPreviewCard(WILDCARD_CARD)}
                      data-testid="preview-wildcard-btn"
                      className={`chamfer-sm min-h-[36px] px-2.5 py-1 text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        previewCardId === WILDCARD_CARD.id
                          ? 'bg-[#FFE600] text-[#111316] font-semibold'
                          : 'bg-[#222732] text-[#CBD2D9] hover:bg-[#323949] hover:text-white'
                      }`}
                    >
                      <span className="font-mono-num opacity-75 mr-1">{WILDCARD_CARD.setNumber}</span>
                      <span>Comodín</span>
                    </button>
                  </div>

                  <div className="relative">
                    <Search
                      className="w-3.5 h-3.5 text-[#9AA3AF] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={cardSearch}
                      onChange={(e) => setCardSearch(e.target.value)}
                      placeholder="Buscar personaje, serie o código..."
                      aria-label="Buscar carta de prueba"
                      data-testid="preview-card-search"
                      className="w-full min-h-[40px] chamfer-sm bg-[#0F1217] border border-[#2A2F3A] focus:border-[#FFE600] outline-none pl-8 pr-8 py-1.5 text-xs text-white placeholder:text-[#6B7280] transition-colors"
                    />
                    {cardSearch && (
                      <button
                        type="button"
                        onClick={() => setCardSearch('')}
                        aria-label="Limpiar búsqueda"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#9AA3AF] hover:text-white cursor-pointer p-1.5"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <div
                    role="tablist"
                    aria-label="Series de cartas de prueba"
                    className="flex flex-wrap gap-1 p-1 bg-[#0F1217] border border-[#2A2F3A] chamfer-sm"
                  >
                    {visibleBookSeries.map((series) => {
                      const count = series.categories.reduce(
                        (sum, cat) =>
                          sum + cat.cardIds.filter((id) => isVisibleCatalogCard(CARD_MAP[id])).length,
                        0
                      );
                      const isActive = !normalizedSearch && selectedSeriesId === series.id;
                      const containsSelected = series.categories.some((cat) =>
                        cat.cardIds.includes(previewCardId)
                      );
                      return (
                        <button
                          key={series.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          data-testid={`preview-series-tab-${series.id}`}
                          onClick={() => {
                            setCardSearch('');
                            setSelectedSeriesId(series.id);
                          }}
                          className={`chamfer-sm min-h-[34px] px-2.5 py-1 text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors flex items-center gap-1.5 ${
                            isActive
                              ? 'bg-[#FFE600] text-[#111316] font-semibold'
                              : containsSelected
                              ? 'bg-[#222732] text-[#FFE600] hover:bg-[#2E3544]'
                              : 'text-[#CBD2D9] hover:bg-[#1F242E] hover:text-white'
                          }`}
                        >
                          <span>{seriesShortLabels[series.id]}</span>
                          <span className={`font-mono-num text-[10px] ${isActive ? 'opacity-75' : 'opacity-55'}`}>
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="max-h-[228px] overflow-y-auto overscroll-y-contain pr-1 space-y-3" data-testid="preview-card-groups">
                    {previewGroups.length === 0 ? (
                      <p className="text-xs text-[#9AA3AF] py-4 text-center border border-dashed border-[#2A2F3A] chamfer-sm">
                        No hay cartas que coincidan con «{cardSearch.trim()}».
                      </p>
                    ) : (
                      previewGroups.map((group) => (
                        <div key={group.id} className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] text-[#9AA3AF] pb-1 border-b border-[#252A34]">
                            <span className="font-medium text-[#CBD2D9] truncate">{group.label}</span>
                            <span className="font-mono-num shrink-0 ml-2">{group.cards.length}</span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {group.cards.map((choice) => (
                              <button
                                key={choice.id}
                                type="button"
                                onClick={() => handleSelectPreviewCard(choice)}
                                title={`${choice.setNumber} · ${choice.title} — ${choice.subtitle}`}
                                className={`chamfer-sm min-h-[38px] px-2.5 py-1.5 text-left text-xs transition-colors flex items-center min-w-0 cursor-pointer ${
                                  previewCardId === choice.id
                                    ? 'bg-[#FFE600] text-[#111316] font-semibold'
                                    : 'bg-[#1F242E] text-[#CBD2D9] hover:bg-[#2B313F] hover:text-white'
                                }`}
                              >
                                <span className="font-mono-num opacity-70 mr-1.5 shrink-0 text-[11px]">
                                  {choice.setNumber}
                                </span>
                                <span className="truncate">{choice.title}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-white">Los 21 acabados disponibles</span>
                    <span className="font-mono-num text-[#FFE600]">
                      {!finishSpec.isSecret ? `${finishSpec.order}/21` : 'LIMITADA'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {FINISHES.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => handleSelectFinish(f.id)}
                        className={`chamfer-sm min-h-[38px] px-2.5 py-1.5 text-left text-xs transition-colors truncate cursor-pointer ${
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

                <div className="space-y-2 pt-2 border-t border-[#252A34]" data-testid="inspector-limited-editions">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-white">Ediciones Limitadas</span>
                    <span className="font-mono-num text-[#7DD3FC]">
                      {LIMITED_FINISHES.filter((f) => ownedFinishIds?.has(f.id)).length}/{LIMITED_FINISHES.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {LIMITED_FINISHES.map((f) => {
                      const unlocked = Boolean(ownedFinishIds?.has(f.id));
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => handleSelectFinish(f.id)}
                          className={`chamfer-sm min-h-[38px] px-2.5 py-1.5 text-left text-xs transition-colors truncate cursor-pointer ${
                            activeFinishId === f.id
                              ? unlocked
                                ? 'bg-[#FFE600] text-[#111316] font-semibold'
                                : 'bg-white text-[#050608] font-semibold'
                              : unlocked
                              ? 'bg-[#1F242E] text-[#CBD2D9] hover:bg-[#2B313F] hover:text-white'
                              : 'bg-[#090B0E] text-white/75 border border-white/15 hover:border-white/40 hover:text-white'
                          }`}
                        >
                          <span className="font-mono-num opacity-70 mr-1">
                            {unlocked ? 'LIM' : '??'}
                          </span>
                          <span>{unlocked ? f.name : '???'}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          <TacticalButton
            type="button"
            variant="hazard"
            onClick={() => {
              haptics.dismiss();
              onClose();
            }}
            className="w-full min-h-[46px]"
          >
            Volver al estudio
          </TacticalButton>
        </div>
        )}
        </div>
      </div>
    </div>
  );
}
