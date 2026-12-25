import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  ExternalLink,
  Eye,
  EyeOff,
  Flame,
  Heart,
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
import { matchesSeriesFilter, parseSeriesSearchQuery } from '../utils/seriesSearch';
import { CardSearchInput } from './CardSearchInput';
import {
  applyRubberBandTiltX,
  clampCameraPan,
  clampZoom,
  computeBoundedTiltParallax,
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
import { isChristmasLimitedFinish, PAOLITA_GIFT_CARD_ID } from '../utils/gameLogic';
import { soundEngine } from '../utils/soundEngine';
import { CollectibleCard } from './CollectibleCard';
import { DiamondPips, RegistrationMarks, TacticalButton } from './TacticalUI';
import {
  ChristmasInspectorBackdrop,
  getChristmasInspectorBg,
  getChristmasInspectorRibbon,
} from './ChristmasInspectorBackdrop';

interface CardInspectorModalProps {
  instance: OwnedCardInstance | null;
  isWildcardMode?: boolean;
  ownedCardIds?: Set<string>;
  ownedFinishIds?: Set<string>;
  onClose: () => void;
  isFavorite?: boolean;
  onToggleFavorite?: (instanceId: string) => void;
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
  isFavorite = false,
  onToggleFavorite,
  onChangeWildcardFinish,
  onWildcardFinishTested,
  onDeepInspect,
  onLightFlickerMaster,
  onForensicMode,
  onFlipFidgetMaster,
}: CardInspectorModalProps) {
  const isMobile = useIsMobileViewport();
  const isSoftwareMode = usePerformanceMode();
  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : true
  );
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const syncTheme = () => setIsDarkTheme(root.classList.contains('dark'));
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);
  const [rotY, setRotY] = useState(0);
  const [rotX, setRotX] = useState(0);
  const [stagePointer, setStagePointer] = useState({ x: 50, y: 50 });
  const [zoom, setZoom] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanDragging, setIsPanDragging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isHudHidden, setIsHudHidden] = useState(false);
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
  const [quoteIndex, setQuoteIndex] = useState(0);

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
    if (
      activeFinishRef.current !== 'lenticular' &&
      activeFinishRef.current !== 'terciopelo-vampirico'
    ) {
      return;
    }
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
    setIsHudHidden(false);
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
    if (!isFullscreen) {
      setIsHudHidden(false);
    }
  }, [isFullscreen]);

  useEffect(() => {
    if (!instance && !isWildcardMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isFullscreen && isHudHidden) {
          setIsHudHidden(false);
        } else if (isFullscreen) {
          setIsFullscreen(false);
        } else {
          onClose();
        }
      } else if (
        (e.key === 'f' || e.key === 'F') &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        setIsFullscreen((prev) => !prev);
      } else if (
        (e.key === 'h' || e.key === 'H') &&
        isFullscreen &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        soundEngine.playUiSwitch('toggle');
        setIsHudHidden((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [instance, isWildcardMode, isFullscreen, isHudHidden, onClose]);

  useEffect(() => {
    setQuoteIndex(0);
  }, [sessionKey, previewCardId]);

  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  useEffect(() => {
    if (!sessionKey) return;
    const el = stageRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const normalizedDelta =
        e.deltaMode === 1 ? e.deltaY * 28 : e.deltaMode === 2 ? e.deltaY * 240 : e.deltaY;
      const nextZoom = computeWheelZoomStep(zoomRef.current, normalizedDelta);
      zoomRef.current = nextZoom;
      setZoom(nextZoom);
      if (
        nextZoom >= 4.5 &&
        (Math.abs(panOffsetRef.current.x) > 0.04 || Math.abs(panOffsetRef.current.y) > 0.04)
      ) {
        onDeepInspect?.();
      }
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
    const zoomedW = adaptiveBaseCardHeight * (63 / 88) * zoom;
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
    vtubers: 'VTubers',
    'fate-ubw': 'Fate: UBW',
    jigokuraku: "Hell's Paradise",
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

  const parsedCardSearch = parseSeriesSearchQuery(cardSearch);
  const normalizedSearch = normalizeText(parsedCardSearch.textQuery);
  const activeSeriesSpec = visibleBookSeries.find((s) => s.id === selectedSeriesId) ?? visibleBookSeries[0];
  const hasSearchOrSeries = Boolean(normalizedSearch || parsedCardSearch.seriesFilter);

  const previewGroups: Array<{ id: string; label: string; cards: CardDefinition[] }> = hasSearchOrSeries
    ? (() => {
        const groups: Array<{ id: string; label: string; cards: CardDefinition[] }> = [];
        if (!parsedCardSearch.seriesFilter) {
          const wildcardHaystack = normalizeText(
            `${WILDCARD_CARD.setNumber} ${WILDCARD_CARD.title} ${WILDCARD_CARD.subtitle} ${WILDCARD_CARD.series}`
          );
          if (normalizedSearch && wildcardHaystack.includes(normalizedSearch)) {
            groups.push({
              id: 'wildcard',
              label: 'Calibración del estudio',
              cards: [WILDCARD_CARD],
            });
          }
        }
        for (const series of visibleBookSeries) {
          for (const category of series.categories) {
            const matchedCards = category.cardIds
              .map((id) => CARD_MAP[id])
              .filter((card): card is CardDefinition => {
                if (!isVisibleCatalogCard(card)) return false;
                if (
                  parsedCardSearch.seriesFilter &&
                  !matchesSeriesFilter(card.series, parsedCardSearch.seriesFilter)
                ) {
                  return false;
                }
                if (!normalizedSearch) return true;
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
          if (
            parsedCardSearch.seriesFilter &&
            !matchesSeriesFilter(card.series, parsedCardSearch.seriesFilter)
          ) {
            return false;
          }
          if (!normalizedSearch) return true;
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
  const isChristmasShowcase = Boolean(
    !isFinishLockedMystery && isChristmasLimitedFinish(activeFinishId)
  );
  const isFestivoEspecial = Boolean(
    isChristmasShowcase &&
      activeFinishId === 'navidena' &&
      cardDef.customShaderTheme === 'festivo-especial'
  );
  const isChristmasDarkStage = isChristmasShowcase && !lightsOff;
  const isProdigiousShowcase = Boolean(
    cardDef.isProdigious && !isFinishLockedMystery && !isChristmasShowcase
  );
  const isDraculauraShowcase = isProdigiousShowcase && cardDef.id === PAOLITA_GIFT_CARD_ID;
  const isEishinCrown = isProdigiousShowcase && cardDef.id === 'prod-uma-eishin-flash';
  const isProdigiousLightStage =
    isProdigiousShowcase && !isDraculauraShowcase && !lightsOff && !isDarkTheme;
  const isProdigiousDarkStage =
    isProdigiousShowcase && !lightsOff && (isDraculauraShowcase || isDarkTheme);
  const isPastelLenticularStage = isProdigiousLightStage;
  const isLightPanel = isProdigiousLightStage;
  const christmasRibbonGradient = isChristmasShowcase
    ? getChristmasInspectorRibbon(activeFinishId, isFestivoEspecial)
    : '';
  const prismAngleDeg = Math.round(128 + rotY * 0.55 + (stagePointer.x - 50) * 0.35);
  const prismRibbonGradient = isDraculauraShowcase
    ? `linear-gradient(${prismAngleDeg}deg, #4C0D2F 0%, #FF4FA3 26%, #FFF1F7 48%, #E5C390 72%, #9D174D 100%)`
    : isEishinCrown
    ? `linear-gradient(${prismAngleDeg}deg, #8D692C 0%, #E5C67E 20%, #FFF8E7 38%, #B88A3B 58%, #347A5F 76%, #F3DFB0 100%)`
    : `linear-gradient(${prismAngleDeg}deg, #F472B6 0%, #FACC15 26%, #34D399 52%, #38BDF8 78%, #A78BFA 100%)`;
  const stageSurfaceBg = lightsOff
    ? '#03040A'
    : isChristmasShowcase
    ? '#04120F'
    : isDraculauraShowcase
    ? '#09040E'
    : isEishinCrown
    ? isProdigiousLightStage
      ? '#FBF7EE'
      : '#09080C'
    : isProdigiousLightStage
    ? '#F8F9FC'
    : isProdigiousDarkStage
    ? '#070914'
    : '#1A1D23';
  const stageSurfaceImage = lightsOff
    ? 'radial-gradient(ellipse at 50% 50%, rgba(15, 23, 42, 0.25) 0%, transparent 65%)'
    : isChristmasShowcase
    ? getChristmasInspectorBg(activeFinishId, isFestivoEspecial)
    : isDraculauraShowcase
    ? [
        `radial-gradient(ellipse 68% 58% at ${(20 + (stagePointer.x - 50) * 0.14).toFixed(1)}% ${(20 + (stagePointer.y - 50) * 0.1).toFixed(1)}%, rgba(255, 79, 163, 0.22) 0%, transparent 62%)`,
        `radial-gradient(ellipse 60% 54% at ${(82 - (stagePointer.x - 50) * 0.12).toFixed(1)}% ${(24 + (stagePointer.y - 50) * 0.1).toFixed(1)}%, rgba(168, 85, 247, 0.16) 0%, transparent 60%)`,
        `radial-gradient(ellipse 72% 58% at ${(74 - (stagePointer.x - 50) * 0.1).toFixed(1)}% 84%, rgba(229, 195, 144, 0.12) 0%, transparent 64%)`,
        `radial-gradient(circle at ${stagePointer.x.toFixed(1)}% ${stagePointer.y.toFixed(1)}%, rgba(255, 224, 242, 0.14) 0%, rgba(255, 79, 163, 0.06) 32%, transparent 60%)`,
        `linear-gradient(160deg, #07030C 0%, #12061A 52%, #1A081D 100%)`,
      ].join(', ')
    : isEishinCrown && isProdigiousLightStage
    ? [
        `radial-gradient(ellipse 68% 60% at ${(18 + (stagePointer.x - 50) * 0.14).toFixed(1)}% ${(22 + (stagePointer.y - 50) * 0.1).toFixed(1)}%, rgba(212, 175, 55, 0.18) 0%, transparent 62%)`,
        `radial-gradient(ellipse 60% 54% at ${(84 - (stagePointer.x - 50) * 0.12).toFixed(1)}% ${(20 + (stagePointer.y - 50) * 0.1).toFixed(1)}%, rgba(52, 122, 95, 0.09) 0%, transparent 58%)`,
        `radial-gradient(ellipse 74% 58% at ${(76 - (stagePointer.x - 50) * 0.1).toFixed(1)}% 86%, rgba(184, 138, 59, 0.22) 0%, transparent 64%)`,
        `radial-gradient(circle at ${stagePointer.x.toFixed(1)}% ${stagePointer.y.toFixed(1)}%, rgba(255, 250, 235, 0.90) 0%, rgba(243, 223, 176, 0.26) 30%, transparent 64%)`,
        `linear-gradient(155deg, #FFFDF7 0%, #F7F0E1 52%, #EFE6D4 100%)`,
      ].join(', ')
    : isEishinCrown && isProdigiousDarkStage
    ? [
        `radial-gradient(ellipse 68% 58% at ${(20 + (stagePointer.x - 50) * 0.14).toFixed(1)}% ${(20 + (stagePointer.y - 50) * 0.1).toFixed(1)}%, rgba(184, 138, 59, 0.18) 0%, transparent 62%)`,
        `radial-gradient(ellipse 64% 56% at ${(82 - (stagePointer.x - 50) * 0.12).toFixed(1)}% ${(24 + (stagePointer.y - 50) * 0.1).toFixed(1)}%, rgba(46, 128, 96, 0.11) 0%, transparent 60%)`,
        `radial-gradient(ellipse 72% 58% at ${(72 - (stagePointer.x - 50) * 0.1).toFixed(1)}% 84%, rgba(212, 175, 55, 0.16) 0%, transparent 64%)`,
        `radial-gradient(circle at ${stagePointer.x.toFixed(1)}% ${stagePointer.y.toFixed(1)}%, rgba(246, 228, 185, 0.14) 0%, rgba(184, 138, 59, 0.05) 30%, transparent 60%)`,
        `linear-gradient(160deg, #060509 0%, #0D0B12 52%, #131018 100%)`,
      ].join(', ')
    : isProdigiousLightStage
    ? [
        `radial-gradient(ellipse 68% 60% at ${(18 + (stagePointer.x - 50) * 0.16).toFixed(1)}% ${(20 + (stagePointer.y - 50) * 0.12).toFixed(1)}%, rgba(244, 114, 182, 0.22) 0%, transparent 62%)`,
        `radial-gradient(ellipse 64% 58% at ${(84 - (stagePointer.x - 50) * 0.14).toFixed(1)}% ${(24 + (stagePointer.y - 50) * 0.1).toFixed(1)}%, rgba(56, 189, 248, 0.23) 0%, transparent 60%)`,
        `radial-gradient(ellipse 72% 54% at ${(76 - (stagePointer.x - 50) * 0.1).toFixed(1)}% 86%, rgba(167, 139, 250, 0.22) 0%, transparent 62%)`,
        `radial-gradient(ellipse 56% 48% at 22% 84%, rgba(52, 211, 153, 0.15) 0%, transparent 58%)`,
        `radial-gradient(circle at ${stagePointer.x.toFixed(1)}% ${stagePointer.y.toFixed(1)}%, rgba(255, 253, 245, 0.82) 0%, rgba(255, 255, 255, 0.2) 32%, transparent 62%)`,
        `linear-gradient(155deg, #FCFCFE 0%, #F4F5FB 52%, #F6F2F9 100%)`,
      ].join(', ')
    : isProdigiousDarkStage
    ? [
        `radial-gradient(ellipse 66% 58% at ${(20 + (stagePointer.x - 50) * 0.16).toFixed(1)}% ${(18 + (stagePointer.y - 50) * 0.12).toFixed(1)}%, rgba(244, 114, 182, 0.20) 0%, transparent 62%)`,
        `radial-gradient(ellipse 64% 58% at ${(82 - (stagePointer.x - 50) * 0.14).toFixed(1)}% ${(24 + (stagePointer.y - 50) * 0.1).toFixed(1)}%, rgba(56, 189, 248, 0.24) 0%, transparent 60%)`,
        `radial-gradient(ellipse 72% 56% at ${(72 - (stagePointer.x - 50) * 0.1).toFixed(1)}% 86%, rgba(167, 139, 250, 0.24) 0%, transparent 64%)`,
        `radial-gradient(ellipse 52% 46% at 22% 86%, rgba(52, 211, 153, 0.13) 0%, transparent 58%)`,
        `radial-gradient(circle at ${stagePointer.x.toFixed(1)}% ${stagePointer.y.toFixed(1)}%, rgba(186, 230, 253, 0.14) 0%, rgba(167, 139, 250, 0.05) 30%, transparent 58%)`,
        `linear-gradient(160deg, #060812 0%, #0B0F1F 50%, #100C20 100%)`,
      ].join(', ')
    : 'linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)';

  const dockIdleBtnCls = isProdigiousLightStage
    ? 'bg-white/55 hover:bg-[#0F172A] text-[#0F172A] hover:text-white border border-[#94A3B8]/50 shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
    : isChristmasShowcase
    ? 'bg-[#0B221B]/58 hover:bg-[#14352B]/92 text-[#F8FAFC] border border-[#D4AF37]/28'
    : isDraculauraShowcase
    ? 'bg-[#1D0B24]/62 hover:bg-[#3A123E]/92 text-[#FDF2F8] hover:text-white border border-[#FF4FA3]/30'
    : isProdigiousDarkStage
    ? 'bg-[#121829]/56 hover:bg-[#1E2942]/92 text-[#E2E8F0] hover:text-white border border-white/14'
    : 'bg-[#232833]/62 hover:bg-[#363E4D]/92 text-white border border-white/10';

  const prismGlints = isDraculauraShowcase
    ? ([
        { top: '12%', left: '9%', size: 12, color: '#FF4FA3', dur: '4.2s', delay: '0s' },
        { top: '20%', right: '11%', size: 11, color: '#E5C390', dur: '4.9s', delay: '0.6s' },
        { top: '48%', left: '6%', size: 9, color: '#F9A8D4', dur: '5.5s', delay: '1.2s' },
        { top: '62%', right: '8%', size: 13, color: '#FF4FA3', dur: '4.6s', delay: '0.4s' },
        { bottom: '18%', left: '15%', size: 10, color: '#C084FC', dur: '5.2s', delay: '1.6s' },
        { bottom: '16%', right: '17%', size: 10, color: '#FFF1F7', dur: '4.8s', delay: '1.0s' },
      ] as const)
    : isEishinCrown
    ? ([
        { top: '13%', left: '10%', size: 11, color: '#E5C67E', dur: '4.6s', delay: '0s' },
        { top: '22%', right: '11%', size: 10, color: '#FFF7E4', dur: '5.2s', delay: '0.6s' },
        { top: '50%', left: '6%', size: 8, color: '#3D9975', dur: '5.9s', delay: '1.3s' },
        { top: '64%', right: '8%', size: 12, color: '#D4AF37', dur: '4.9s', delay: '0.4s' },
        { bottom: '18%', left: '15%', size: 9, color: '#F3DFB0', dur: '5.5s', delay: '1.7s' },
        { bottom: '17%', right: '17%', size: 9, color: '#3D9975', dur: '5.1s', delay: '1.0s' },
      ] as const)
    : ([
        { top: '14%', left: '11%', size: 12, color: '#F472B6', dur: '3.9s', delay: '0s' },
        { top: '20%', right: '13%', size: 10, color: '#38BDF8', dur: '4.6s', delay: '0.8s' },
        { top: '52%', left: '7%', size: 9, color: '#FACC15', dur: '5.1s', delay: '1.5s' },
        { top: '62%', right: '9%', size: 13, color: '#A78BFA', dur: '4.3s', delay: '0.4s' },
        { bottom: '20%', left: '17%', size: 10, color: '#34D399', dur: '4.8s', delay: '1.9s' },
        { bottom: '18%', right: '19%', size: 9, color: '#F472B6', dur: '4.1s', delay: '1.1s' },
      ] as const);

  const eishinPetals = [
    { top: '17%', left: '16%', w: 6, h: 6, dx: '10px', dy: '-14px', rot: '45deg', dur: '8.2s', delay: '0s', kind: 'dust' },
    { top: '28%', right: '16%', w: 5, h: 5, dx: '-9px', dy: '12px', rot: '45deg', dur: '9.4s', delay: '1.2s', kind: 'emerald' },
    { top: '72%', left: '14%', w: 6, h: 6, dx: '12px', dy: '-10px', rot: '45deg', dur: '9.8s', delay: '0.7s', kind: 'dust' },
    { bottom: '24%', right: '12%', w: 12, h: 12, dx: '-8px', dy: '-14px', rot: '0deg', dur: '8.6s', delay: '0.3s', kind: 'bokeh' },
    { top: '38%', left: '10%', w: 9, h: 9, dx: '10px', dy: '8px', rot: '0deg', dur: '7.4s', delay: '1.9s', kind: 'bokeh' },
    { top: '18%', right: '26%', w: 7, h: 7, dx: '-6px', dy: '10px', rot: '0deg', dur: '8.4s', delay: '2.4s', kind: 'emerald' },
  ] as const;

  const panelDividerCls = isLightPanel
    ? isEishinCrown
      ? 'border-[#DFD2BA]'
      : 'border-[#E2E8F0]'
    : isChristmasShowcase
    ? 'border-[#D4AF37]/24'
    : isDraculauraShowcase
    ? 'border-[#FF4FA3]/26'
    : isProdigiousDarkStage
    ? isEishinCrown
      ? 'border-[#C89B4B]/24'
      : 'border-[#1E293B]'
    : 'border-[#2A2F3A]';
  const panelMutedCls = isLightPanel ? 'text-[#5A524C]' : 'text-[#9AA3AF]';
  const panelTextCls = isLightPanel ? 'text-[#181512]' : 'text-white';
  const panelSubCls = isLightPanel ? 'text-[#3F3832]' : 'text-[#CBD2D9]';
  const panelAccentCls = isLightPanel
    ? isEishinCrown
      ? 'text-[#9A6B1A]'
      : 'text-[#0284C7]'
    : isChristmasShowcase
    ? 'text-[#FDE047]'
    : isDraculauraShowcase
    ? 'text-[#FF5CB2]'
    : isEishinCrown
    ? 'text-[#E5C67E]'
    : isProdigiousShowcase
    ? 'text-[#67E8F9]'
    : 'text-[#FFE600]';
  const panelHighlightCls = isLightPanel
    ? isEishinCrown
      ? 'text-[#1E6B50]'
      : 'text-[#BE185D]'
    : isChristmasShowcase
    ? 'text-[#34D399]'
    : isDraculauraShowcase
    ? 'text-[#F9A8D4]'
    : isEishinCrown
    ? 'text-[#52B88F]'
    : 'text-[#FFE600]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Inspector 360 de ${cardDef.title}`}
      className={`fixed inset-0 z-50 h-[100dvh] w-full overscroll-none flex items-end sm:items-center justify-center ${
        isFullscreen ? 'p-0 overflow-hidden' : 'p-0 sm:p-4 md:p-8 overflow-y-auto overscroll-y-contain'
      }`}
      style={{
        backgroundColor: isProdigiousLightStage
          ? `rgba(15, 23, 42, ${(0.56 * dismissMetrics.opacity).toFixed(3)})`
          : `rgba(0, 0, 0, ${(0.9 * dismissMetrics.opacity).toFixed(3)})`,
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
          backgroundImage:
            isChristmasShowcase && !isFullscreen
              ? christmasRibbonGradient
              : isProdigiousShowcase && !isFullscreen
              ? prismRibbonGradient
              : undefined,
          boxShadow:
            isChristmasShowcase && !isFullscreen
              ? isFestivoEspecial
                ? '0 26px 86px -22px rgba(225, 29, 72, 0.34), 0 0 68px -26px rgba(16, 185, 129, 0.36)'
                : '0 24px 80px -24px rgba(16, 185, 129, 0.30), 0 0 60px -26px rgba(212, 175, 55, 0.28)'
              : isProdigiousDarkStage && !isFullscreen
              ? '0 24px 80px -24px rgba(56, 189, 248, 0.28), 0 0 60px -28px rgba(167, 139, 250, 0.32)'
              : isProdigiousLightStage && !isFullscreen
              ? '0 28px 72px -24px rgba(71, 85, 105, 0.38), 0 0 40px -18px rgba(244, 114, 182, 0.25)'
              : undefined,
        }}
      >
        <div
          className={`${
            isLightPanel
              ? 'bg-[#FAFBFD] text-[#0F172A]'
              : isChristmasShowcase
              ? 'bg-[#081310] text-[#F8FAFC]'
              : isProdigiousDarkStage
              ? 'bg-[#0B0F1A] text-[#F8FAFC]'
              : 'bg-[#14171D] text-[#F8FAFC]'
          } grid grid-cols-1 overflow-y-auto lg:overflow-hidden overscroll-y-contain ${
            isFullscreen
              ? 'w-screen h-[100dvh]'
              : 'w-full h-full sm:chamfer-lg lg:grid-cols-12'
          }`}
        >
        {/* Left/Center 360° Stage */}
        <div
          ref={stageRef}
          data-testid="inspector-360-stage"
          data-pastel-stage={isPastelLenticularStage ? 'true' : 'false'}
          data-christmas-stage={isChristmasShowcase ? 'true' : 'false'}
          data-prodigious-theme={
            isEishinCrown
              ? lightsOff
                ? 'darkroom'
                : isDarkTheme
                ? 'eishin-midnight-crown'
                : 'eishin-ivory-crown'
              : isProdigiousShowcase
              ? lightsOff
                ? 'darkroom'
                : isDarkTheme
                ? 'dark-opal'
                : 'light-pearl'
              : 'standard'
          }
          onContextMenu={(e) => e.preventDefault()}
          className={`relative flex flex-col items-center justify-between transition-colors duration-300 overflow-hidden ${
            isFullscreen
              ? 'col-span-1 fixed inset-0 w-screen h-[100dvh] p-0 overflow-hidden'
              : `lg:col-span-7 min-h-[68dvh] lg:min-h-[560px] px-3 sm:px-6 py-3 sm:py-5 border-b lg:border-b-0 lg:border-r safe-area-pt ${
                  isProdigiousLightStage
                    ? 'border-[#CBD5E1]/90'
                    : isChristmasShowcase
                    ? 'border-[#D4AF37]/25'
                    : isProdigiousDarkStage
                    ? 'border-[#38BDF8]/25'
                    : 'border-[#3B414D]'
                }`
          }`}
          style={{
            backgroundColor: stageSurfaceBg,
            backgroundImage: stageSurfaceImage,
            backgroundSize: isProdigiousShowcase || isChristmasShowcase ? 'cover' : '44px 44px',
          }}
        >
          {/* Prismatic top & bottom optical ribbons for Prodigious cards */}
          {isProdigiousShowcase && !lightsOff && (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 inset-x-0 h-[2.5px] z-20"
                style={{
                  backgroundImage: prismRibbonGradient,
                  opacity: isProdigiousLightStage ? 0.92 : 0.88,
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 inset-x-0 h-[1.5px] z-20"
                style={{
                  backgroundImage: prismRibbonGradient,
                  opacity: isProdigiousLightStage ? 0.55 : 0.45,
                }}
              />
            </>
          )}

          {/* Fine optical lenticular lens micro-grating & delicate calibration grid */}
          {(isProdigiousLightStage || isProdigiousDarkStage) && (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-0"
                style={{
                  backgroundImage: isProdigiousLightStage
                    ? 'repeating-linear-gradient(112deg, rgba(15,23,42,0.022) 0px, rgba(15,23,42,0.022) 1px, transparent 1px, transparent 7px)'
                    : 'repeating-linear-gradient(112deg, rgba(255,255,255,0.028) 0px, rgba(255,255,255,0.028) 1px, transparent 1px, transparent 7px)',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-0"
                style={{
                  backgroundImage: isProdigiousLightStage
                    ? 'linear-gradient(to right, rgba(71,85,105,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(71,85,105,0.04) 1px, transparent 1px)'
                    : 'linear-gradient(to right, rgba(125,211,252,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(167,139,250,0.045) 1px, transparent 1px)',
                  backgroundSize: '48px 48px',
                }}
              />
            </>
          )}

          {/* Ornamental corner filigree brackets */}
          {(isProdigiousLightStage || isProdigiousDarkStage) && (
            <div aria-hidden="true" className="pointer-events-none select-none absolute inset-2.5 z-[1]">
              {(
                [
                  'top-0 left-0',
                  'top-0 right-0 -scale-x-100',
                  'bottom-0 left-0 -scale-y-100',
                  'bottom-0 right-0 -scale-x-100 -scale-y-100',
                ] as const
              ).map((pos, idx) => (
                <svg
                  key={idx}
                  viewBox="0 0 64 64"
                  fill="none"
                  className={`absolute ${pos} w-11 h-11 sm:w-14 sm:h-14 ${
                    isProdigiousLightStage ? 'opacity-78' : 'opacity-72'
                  }`}
                >
                  <path
                    d="M2 38 L2 8 L8 2 L38 2"
                    stroke={
                      isDraculauraShowcase
                        ? '#FF4FA3'
                        : isEishinCrown
                        ? '#C89B4B'
                        : isProdigiousLightStage
                        ? '#64748B'
                        : '#67E8F9'
                    }
                    strokeOpacity={isDraculauraShowcase || isEishinCrown ? 0.78 : isProdigiousLightStage ? 0.55 : 0.6}
                    strokeWidth={isDraculauraShowcase || isEishinCrown ? '1.35' : '1.2'}
                  />
                  <path
                    d="M7 26 C7 14 14 7 26 7"
                    stroke={
                      isDraculauraShowcase
                        ? '#E5C390'
                        : isEishinCrown
                        ? isProdigiousLightStage
                          ? '#9A6B1A'
                          : '#F3DFB0'
                        : idx % 2 === 0
                        ? '#F472B6'
                        : '#A78BFA'
                    }
                    strokeOpacity={isDraculauraShowcase || isEishinCrown ? 0.72 : 0.65}
                    strokeWidth="0.9"
                  />
                  <path
                    d="M11 4 L12.5 8 L16.5 9.5 L12.5 11 L11 15 L9.5 11 L5.5 9.5 L9.5 8 Z"
                    fill={
                      isDraculauraShowcase
                        ? idx % 2 === 0
                          ? '#FF4FA3'
                          : '#E5C390'
                        : isEishinCrown
                        ? idx % 2 === 0
                          ? '#D4AF37'
                          : '#347A5F'
                        : idx % 2 === 0
                        ? '#FACC15'
                        : '#38BDF8'
                    }
                    fillOpacity={isProdigiousLightStage ? 0.85 : 0.78}
                  />
                </svg>
              ))}
            </div>
          )}

          {/* Optical Astrolabe / Bespoke Eishin Flash Horological Watch Dial centered behind the card */}
          {(isProdigiousLightStage || isProdigiousDarkStage) && (
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-0 z-[1] flex items-center justify-center overflow-hidden"
            >
              {isDraculauraShowcase ? (
                <svg
                  viewBox="0 0 600 600"
                  data-testid="draculaura-rose-window"
                  className="w-[min(92vw,580px)] h-[min(92vw,580px)] will-change-transform"
                  style={{
                    transform: `scale(${(1 + (zoom - 1) * 0.08).toFixed(3)})`,
                    opacity: 0.62,
                  }}
                >
                  <defs>
                    <linearGradient id="drac-rose-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#FF4FA3" />
                      <stop offset="38%" stopColor="#FFF1F7" />
                      <stop offset="72%" stopColor="#C084FC" />
                      <stop offset="100%" stopColor="#E5C390" />
                    </linearGradient>
                  </defs>
                  <g className="animate-eishin-watch-orbit" style={{ transformOrigin: '300px 300px' }}>
                    <circle
                      cx="300"
                      cy="300"
                      r="272"
                      fill="none"
                      stroke="url(#drac-rose-grad)"
                      strokeWidth="1.25"
                      strokeOpacity="0.62"
                    />
                    <circle
                      cx="300"
                      cy="300"
                      r="254"
                      fill="none"
                      stroke="#FF4FA3"
                      strokeWidth="0.9"
                      strokeDasharray="4 9"
                      strokeOpacity="0.52"
                    />
                    {Array.from({ length: 12 }).map((_, i) => {
                      const deg = i * 30;
                      return (
                        <g key={i} transform={`rotate(${deg} 300 300)`}>
                          <path
                            d="M300 46 Q326 112 300 182 Q274 112 300 46 Z"
                            fill="none"
                            stroke="url(#drac-rose-grad)"
                            strokeWidth="0.9"
                            strokeOpacity="0.34"
                          />
                          <circle
                            cx="300"
                            cy="34"
                            r={i % 2 === 0 ? 3.2 : 1.9}
                            fill={i % 2 === 0 ? '#FF4FA3' : '#E5C390'}
                            fillOpacity="0.72"
                          />
                        </g>
                      );
                    })}
                  </g>
                  <g className="animate-eishin-watch-counter" style={{ transformOrigin: '300px 300px' }}>
                    <circle
                      cx="300"
                      cy="300"
                      r="204"
                      fill="none"
                      stroke="#E5C390"
                      strokeWidth="0.95"
                      strokeDasharray="12 8"
                      strokeOpacity="0.46"
                    />
                    <circle
                      cx="300"
                      cy="300"
                      r="172"
                      fill="none"
                      stroke="#FF4FA3"
                      strokeWidth="0.75"
                      strokeOpacity="0.34"
                    />
                    {[0, 90, 180, 270].map((deg) => (
                      <path
                        key={deg}
                        d="M300 116 c-5-8 -16-4.5 -14 3.8 c1.6 7.4 14 14.5 14 14.5 s12.4-7.1 14-14.5 c2-8.3 -9-11.8 -14-3.8z"
                        fill="#FF4FA3"
                        fillOpacity="0.42"
                        stroke="#FFF1F7"
                        strokeWidth="0.6"
                        strokeOpacity="0.55"
                        transform={`rotate(${deg} 300 300)`}
                      />
                    ))}
                  </g>
                </svg>
              ) : isEishinCrown ? (
                <svg
                  viewBox="0 0 600 600"
                  data-testid="eishin-horological-dial"
                  className="w-[min(92vw,580px)] h-[min(92vw,580px)] will-change-transform"
                  style={{
                    transform: `scale(${(1 + (zoom - 1) * 0.08).toFixed(3)})`,
                    opacity: isProdigiousLightStage ? 0.72 : 0.68,
                  }}
                >
                  <defs>
                    <linearGradient id="eishin-gold-ring" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#8D692C" />
                      <stop offset="28%" stopColor="#E5C67E" />
                      <stop offset="52%" stopColor="#FFF7E4" />
                      <stop offset="76%" stopColor="#B88A3B" />
                      <stop offset="100%" stopColor="#347A5F" />
                    </linearGradient>
                  </defs>
                  {/* Slow clockwise 60-minute precision haute-horlogerie bezel */}
                  <g className="animate-eishin-watch-orbit" style={{ transformOrigin: '300px 300px' }}>
                    <circle
                      cx="300"
                      cy="300"
                      r="268"
                      fill="none"
                      stroke="url(#eishin-gold-ring)"
                      strokeWidth="1.25"
                      strokeOpacity="0.82"
                    />
                    <circle
                      cx="300"
                      cy="300"
                      r="258"
                      fill="none"
                      stroke="#C89B4B"
                      strokeWidth="0.65"
                      strokeDasharray="2 6"
                      strokeOpacity="0.52"
                    />
                    {Array.from({ length: 60 }).map((_, i) => {
                      const isHour = i % 5 === 0;
                      const isCardinal = i % 15 === 0;
                      return (
                        <line
                          key={i}
                          x1="300"
                          y1={isCardinal ? 38 : isHour ? 44 : 49}
                          x2="300"
                          y2={56}
                          stroke={
                            isCardinal
                              ? '#D4AF37'
                              : isHour
                              ? isProdigiousLightStage
                                ? '#8D692C'
                                : '#E5C67E'
                              : isProdigiousLightStage
                              ? '#A89474'
                              : '#7E6B4F'
                          }
                          strokeWidth={isCardinal ? 2 : isHour ? 1.15 : 0.6}
                          strokeOpacity={isCardinal ? 0.92 : isHour ? 0.62 : 0.34}
                          transform={`rotate(${i * 6} 300 300)`}
                        />
                      );
                    })}
                    {[0, 90, 180, 270].map((deg) => (
                      <path
                        key={deg}
                        d="M300 22 L305 30 L300 38 L295 30 Z"
                        fill={deg === 0 || deg === 180 ? '#D4AF37' : '#2D7D5F'}
                        stroke="#FFF7E4"
                        strokeWidth="0.5"
                        strokeOpacity="0.65"
                        transform={`rotate(${deg} 300 300)`}
                      />
                    ))}
                  </g>
                  {/* Counter-rotating hairline inner guilloche compass */}
                  <g className="animate-eishin-watch-counter" style={{ transformOrigin: '300px 300px' }}>
                    <circle
                      cx="300"
                      cy="300"
                      r="222"
                      fill="none"
                      stroke="url(#eishin-gold-ring)"
                      strokeWidth="0.85"
                      strokeDasharray="10 8"
                      strokeOpacity="0.58"
                    />
                    <circle
                      cx="300"
                      cy="300"
                      r="198"
                      fill="none"
                      stroke="#C89B4B"
                      strokeWidth="0.65"
                      strokeOpacity="0.34"
                    />
                  </g>
                  {/* Refined antique gold watch hands poised near midnight */}
                  <g style={{ transformOrigin: '300px 300px' }}>
                    <line
                      x1="300"
                      y1="300"
                      x2="300"
                      y2="86"
                      stroke="#D4AF37"
                      strokeWidth="1.2"
                      strokeOpacity="0.42"
                      transform={`rotate(${(-6 + rotY * 0.14).toFixed(1)} 300 300)`}
                    />
                    <line
                      x1="300"
                      y1="300"
                      x2="300"
                      y2="132"
                      stroke="#E5C67E"
                      strokeWidth="0.85"
                      strokeOpacity="0.34"
                      transform={`rotate(${(24 - rotY * 0.1).toFixed(1)} 300 300)`}
                    />
                  </g>
                </svg>
              ) : (
                <svg
                  viewBox="0 0 560 560"
                  className="w-[min(90vw,540px)] h-[min(90vw,540px)] will-change-transform"
                  style={{
                    transform: `scale(${(1 + (zoom - 1) * 0.08).toFixed(3)})`,
                    opacity: isProdigiousLightStage ? 0.58 : 0.52,
                  }}
                >
                  <defs>
                    <linearGradient id="prod-astrolabe-prism" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#F472B6" />
                      <stop offset="28%" stopColor="#FACC15" />
                      <stop offset="52%" stopColor="#34D399" />
                      <stop offset="76%" stopColor="#38BDF8" />
                      <stop offset="100%" stopColor="#A78BFA" />
                    </linearGradient>
                  </defs>
                  {/* Slow-spinning outer calibration ring with 36 precision ticks */}
                  <g className="animate-astrolabe-orbit" style={{ transformOrigin: '280px 280px' }}>
                    <circle
                      cx="280"
                      cy="280"
                      r="242"
                      fill="none"
                      stroke="url(#prod-astrolabe-prism)"
                      strokeWidth="1.25"
                      strokeDasharray="6 10"
                    />
                    {Array.from({ length: 36 }).map((_, i) => {
                      const isCardinal = i % 9 === 0;
                      const isMajor = i % 3 === 0;
                      return (
                        <line
                          key={i}
                          x1="280"
                          y1={isCardinal ? 24 : isMajor ? 30 : 34}
                          x2="280"
                          y2={42}
                          stroke={
                            isCardinal
                              ? '#F472B6'
                              : isProdigiousLightStage
                              ? '#475569'
                              : '#67E8F9'
                          }
                          strokeWidth={isCardinal ? 1.8 : 0.9}
                          strokeOpacity={isCardinal ? 0.85 : isMajor ? 0.55 : 0.3}
                          transform={`rotate(${i * 10} 280 280)`}
                        />
                      );
                    })}
                    {[0, 90, 180, 270].map((deg) => (
                      <polygon
                        key={deg}
                        points="280,18 284,24 280,30 276,24"
                        fill={deg === 0 ? '#F472B6' : deg === 90 ? '#38BDF8' : deg === 180 ? '#A78BFA' : '#FACC15'}
                        transform={`rotate(${deg} 280 280)`}
                      />
                    ))}
                  </g>

                  {/* Static counter-tilted elliptical optical refraction orbits */}
                  <ellipse
                    cx="280"
                    cy="280"
                    rx="212"
                    ry="168"
                    fill="none"
                    stroke="url(#prod-astrolabe-prism)"
                    strokeWidth="1"
                    strokeOpacity={isProdigiousLightStage ? 0.6 : 0.55}
                    transform={`rotate(${(-18 + rotY * 0.25).toFixed(1)} 280 280)`}
                  />
                  <ellipse
                    cx="280"
                    cy="280"
                    rx="212"
                    ry="168"
                    fill="none"
                    stroke={isProdigiousLightStage ? '#64748B' : '#A78BFA'}
                    strokeWidth="0.75"
                    strokeDasharray="3 7"
                    strokeOpacity={isProdigiousLightStage ? 0.45 : 0.5}
                    transform={`rotate(${(24 - rotY * 0.2).toFixed(1)} 280 280)`}
                  />
                  <circle
                    cx="280"
                    cy="280"
                    r="190"
                    fill="none"
                    stroke={isProdigiousLightStage ? '#475569' : '#67E8F9'}
                    strokeOpacity={isProdigiousLightStage ? 0.22 : 0.25}
                    strokeWidth="0.8"
                  />
                </svg>
              )}
            </div>
          )}

          {/* Floating geometric prism star glints + Eishin sakura petals / champagne bokeh */}
          {(isProdigiousLightStage || isProdigiousDarkStage) && !isSoftwareMode && (
            <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 z-[2] overflow-hidden">
              {prismGlints.map((g, idx) => (
                <svg
                  key={idx}
                  viewBox="0 0 24 24"
                  width={g.size}
                  height={g.size}
                  className="animate-prism-glint absolute will-change-transform"
                  style={
                    {
                      top: 'top' in g ? g.top : undefined,
                      bottom: 'bottom' in g ? g.bottom : undefined,
                      left: 'left' in g ? g.left : undefined,
                      right: 'right' in g ? g.right : undefined,
                      '--glint-dur': g.dur,
                      '--glint-delay': g.delay,
                      filter: isProdigiousDarkStage
                        ? `drop-shadow(0 0 5px ${g.color})`
                        : `drop-shadow(0 1px 2px rgba(15,23,42,0.12))`,
                    } as React.CSSProperties
                  }
                >
                  <path
                    d="M12 1 L14.4 9.6 L23 12 L14.4 14.4 L12 23 L9.6 14.4 L1 12 L9.6 9.6 Z"
                    fill={g.color}
                  />
                </svg>
              ))}
              {isEishinCrown &&
                eishinPetals.map((p, idx) => (
                  <span
                    key={`mote-${idx}`}
                    className="animate-eishin-petal-drift absolute block will-change-transform"
                    style={
                      {
                        top: 'top' in p ? p.top : undefined,
                        bottom: 'bottom' in p ? p.bottom : undefined,
                        left: 'left' in p ? p.left : undefined,
                        right: 'right' in p ? p.right : undefined,
                        width: `${p.w}px`,
                        height: `${p.h}px`,
                        borderRadius: p.kind === 'bokeh' ? '9999px' : '1px',
                        background:
                          p.kind === 'emerald'
                            ? 'radial-gradient(circle, #8ADBC0 0%, #2D7D5F 58%, transparent 88%)'
                            : p.kind === 'dust'
                            ? 'linear-gradient(135deg, #FFF8E7, #D4AF37)'
                            : 'radial-gradient(circle, #FFF8E7 0%, #C89B4B 54%, transparent 82%)',
                        opacity: p.kind === 'bokeh' ? 0.42 : p.kind === 'emerald' ? 0.48 : 0.62,
                        '--petal-dx': p.dx,
                        '--petal-dy': p.dy,
                        '--petal-rot': p.rot,
                        '--petal-dur': p.dur,
                        '--petal-delay': p.delay,
                      } as React.CSSProperties
                    }
                  />
                ))}
            </div>
          )}

          {isChristmasShowcase && (
            <ChristmasInspectorBackdrop
              finishId={activeFinishId}
              isFestivoEspecial={isFestivoEspecial}
              lightsOff={lightsOff}
              isSoftwareMode={isSoftwareMode}
              rotX={rotX}
              rotY={rotY}
              zoom={zoom}
              pointerX={stagePointer.x}
              pointerY={stagePointer.y}
            />
          )}

          <RegistrationMarks tone={isProdigiousLightStage ? 'dark' : 'light'} />

          {/* Top Telemetry + Desktop Action Overlay (floating over full-bleed stage in both normal and fullscreen modes) */}
          <div
            aria-hidden={isFullscreen && isHudHidden}
            className={
              isFullscreen
                ? `pointer-events-none absolute top-0 inset-x-0 z-30 px-3 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] flex flex-col gap-2 transition-[opacity,transform] duration-200 ${
                    isHudHidden ? 'opacity-0 -translate-y-3 invisible' : 'opacity-100 translate-y-0'
                  }`
                : 'pointer-events-none relative z-30 w-full flex flex-col gap-2'
            }
          >
            {/* Top Telemetry & Mobile Swipe-to-Dismiss Handle (Redesigned architectural chamfer bar matching active stage theme) */}
            <div
              onPointerDown={!isFullscreen ? beginDismissDrag : undefined}
              onPointerMove={!isFullscreen ? moveDismissDrag : undefined}
              onPointerUp={!isFullscreen ? endDismissDrag : undefined}
              onPointerCancel={!isFullscreen ? endDismissDrag : undefined}
              className={`${
                isProdigiousLightStage
                  ? isEishinCrown
                    ? 'pointer-events-auto bg-[#FFFDF8]/52 backdrop-blur-md border border-[#C89B4B]/42 text-[#181512] shadow-[0_8px_24px_-14px_rgba(141,105,44,0.3)]'
                    : 'pointer-events-auto bg-white/50 backdrop-blur-md border border-[#CBD5E1]/75 text-[#0F172A] shadow-[0_8px_24px_-14px_rgba(15,23,42,0.22)]'
                  : isChristmasShowcase
                  ? 'pointer-events-auto bg-[#061A14]/48 backdrop-blur-md border border-[#D4AF37]/34 text-[#F8FAFC] shadow-[0_10px_28px_-14px_rgba(0,0,0,0.62)]'
                  : isProdigiousDarkStage
                  ? isDraculauraShowcase
                    ? 'pointer-events-auto bg-[#16071C]/56 backdrop-blur-md border border-[#FF4FA3]/36 text-[#FDF2F8] shadow-[0_10px_30px_-14px_rgba(255,79,163,0.32)]'
                    : isEishinCrown
                    ? 'pointer-events-auto bg-[#0E0B10]/52 backdrop-blur-md border border-[#D4AF37]/30 text-[#F8FAFC] shadow-[0_10px_28px_-14px_rgba(0,0,0,0.62)]'
                    : 'pointer-events-auto bg-[#080C17]/50 backdrop-blur-md border border-[#67E8F9]/26 text-[#F8FAFC] shadow-[0_10px_28px_-14px_rgba(0,0,0,0.62)]'
                  : 'pointer-events-auto bg-[#101319]/52 backdrop-blur-md border border-white/14 text-[#F8FAFC] shadow-[0_10px_26px_-16px_rgba(0,0,0,0.6)]'
              } w-full relative z-20 chamfer-sm overflow-hidden px-3 py-1.5 flex flex-col gap-1 touch-none select-none`}
            >
              {/* Subtle theme-matched 1px top accent hairline */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 inset-x-0 h-[1.5px]"
                style={{
                  backgroundImage: isChristmasShowcase
                    ? christmasRibbonGradient
                    : isProdigiousShowcase
                    ? prismRibbonGradient
                    : 'linear-gradient(90deg, rgba(255,230,0,0.85) 0%, rgba(255,230,0,0.35) 38%, rgba(255,255,255,0.08) 100%)',
                  opacity: lightsOff ? 0.45 : 0.9,
                }}
              />
              {!isFullscreen && (
                <div
                  data-testid="inspector-dismiss-handle"
                  className="flex lg:hidden items-center justify-center py-0.5 cursor-grab active:cursor-grabbing"
                  title="Desliza hacia abajo para cerrar"
                >
                  <span
                    className={`w-10 h-1 rounded-full ${
                      isProdigiousLightStage ? 'bg-[#64748B]/45' : 'bg-white/30'
                    }`}
                    aria-hidden="true"
                  />
                </div>
              )}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs min-w-0">
                  {isChristmasShowcase ? (
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rotate-45 shrink-0 ring-1 ring-white/40"
                      style={{ backgroundImage: christmasRibbonGradient }}
                    />
                  ) : isProdigiousShowcase ? (
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rotate-45 shrink-0 ring-1 ring-white/40"
                      style={{ backgroundImage: prismRibbonGradient }}
                    />
                  ) : (
                    <span
                      className="w-2 h-2 bg-[#FFE600] shrink-0 shadow-[0_0_8px_rgba(255,230,0,0.55)]"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={`hidden sm:block w-14 h-2 opacity-60 ${
                      isProdigiousLightStage ? 'tactical-ruler' : 'tactical-ruler-light'
                    }`}
                    aria-hidden="true"
                  />
                  <DiamondPips
                    filled={isProdigiousShowcase || isChristmasShowcase ? 5 : 3}
                    total={5}
                    tone={isProdigiousLightStage ? 'dark' : 'light'}
                  />
                  <span
                    className={`h-3 w-px shrink-0 ${
                      isProdigiousLightStage ? 'bg-[#0F172A]/15' : 'bg-white/15'
                    }`}
                    aria-hidden="true"
                  />
                  <span
                    className={`font-mono-num shrink-0 font-semibold tracking-tight ${
                      isProdigiousLightStage
                        ? isEishinCrown
                          ? 'text-[#8D692C]'
                          : 'text-[#0F172A]'
                        : isChristmasDarkStage
                        ? 'text-[#FDE047]'
                        : isProdigiousDarkStage
                        ? isDraculauraShowcase
                          ? 'text-[#FF5CB2]'
                          : isEishinCrown
                          ? 'text-[#E5C67E]'
                          : 'text-[#67E8F9]'
                        : 'text-[#FFE600]'
                    }`}
                  >
                    {Math.round(((rotY % 360) + 360) % 360)}°
                  </span>
                  {zoom > 1.04 && (
                    <span
                      className={`font-mono-num text-[11px] shrink-0 ${
                        isProdigiousLightStage ? 'text-[#334155]' : 'text-white/75'
                      }`}
                    >
                      · {zoom.toFixed(1)}x
                    </span>
                  )}
                  {isChristmasShowcase && (
                    <span
                      className={`hidden sm:inline font-display text-[11px] font-semibold tracking-wide truncate ${
                        isFestivoEspecial ? 'text-[#FDA4AF]' : 'text-[#A7F3D0]'
                      }`}
                    >
                      {isFestivoEspecial ? '· Festivo (Especial)' : '· Navidad 2026'}
                    </span>
                  )}
                  {isProdigiousShowcase && (
                    <span
                      className={`hidden sm:inline font-display text-[11px] font-semibold tracking-wide truncate ${
                        isDraculauraShowcase
                          ? 'text-[#F9A8D4]'
                          : isEishinCrown
                          ? isProdigiousLightStage
                            ? 'text-[#8D692C]'
                            : 'text-[#E5C67E]'
                          : isProdigiousLightStage
                          ? 'text-[#6D28D9]'
                          : 'text-[#C4B5FD]'
                      }`}
                    >
                      {isDraculauraShowcase
                        ? '· Terciopelo Vampírico'
                        : isEishinCrown
                        ? '· Corona Imperial'
                        : '· Edición Prodigiosa'}
                    </span>
                  )}
                  {!isMobile && !isChristmasShowcase && !isProdigiousShowcase && (
                    <span
                      className="hidden sm:inline text-[10.5px] tracking-wide text-white/60 truncate"
                    >
                      · Clic der. mover cámara
                    </span>
                  )}
                  {!isMobile && (isChristmasShowcase || isProdigiousShowcase) && (
                    <span
                      className={`hidden xl:inline text-[10px] truncate ${
                        isProdigiousLightStage ? 'text-[#475569]' : 'text-white/55'
                      }`}
                    >
                      · Clic der. mover cámara
                    </span>
                  )}
                  {gyroStatus === 'denied' && (
                    <span
                      className={`text-[10px] truncate ${
                        isProdigiousLightStage ? 'text-[#DC2626]' : 'text-[#FCA5A5]'
                      }`}
                    >
                      Giroscopio bloqueado
                    </span>
                  )}
                  {gyroStatus === 'unsupported' && (
                    <span
                      className={`text-[10px] truncate ${
                        isProdigiousLightStage ? 'text-[#475569]' : 'text-[#9AA3AF]'
                      }`}
                    >
                      Sin sensor · Usa arrastre
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!isWildcardMode && instance && onToggleFavorite && (
                    <button
                      type="button"
                      data-testid="inspector-favorite-btn-mobile"
                      aria-pressed={isFavorite}
                      aria-label={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
                      onClick={() => {
                        haptics.tap();
                        soundEngine.playCardSnap();
                        onToggleFavorite(instance.instanceId);
                      }}
                      className={`lg:hidden w-10 h-10 rounded-full flex items-center justify-center border transition-all cursor-pointer shrink-0 ${
                        isFavorite
                          ? 'bg-[#F43F5E] border-[#F43F5E] text-white shadow-[0_0_14px_rgba(244,63,94,0.55)] scale-105'
                          : isProdigiousLightStage
                          ? 'bg-white/90 border-[#CBD5E1] text-[#334155] hover:border-[#F43F5E] hover:text-[#F43F5E]'
                          : 'bg-[#272D38] border-white/15 text-[#CBD2D9] hover:border-[#F43F5E] hover:text-[#F43F5E]'
                      }`}
                    >
                      <Heart
                        className={`w-4.5 h-4.5 ${isFavorite ? 'fill-current' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  )}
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
                    className={`lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center chamfer-sm cursor-pointer transition-colors ${
                      isProdigiousLightStage
                        ? 'bg-white/90 text-[#0F172A] border border-[#CBD5E1] hover:bg-[#0F172A] hover:text-white'
                        : 'bg-[#272D38] text-[#CBD2D9] hover:text-[#111316] hover:bg-[#FFE600]'
                    }`}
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
                      className={`hidden lg:flex min-h-[36px] min-w-[36px] items-center justify-center chamfer-sm cursor-pointer transition-colors ${
                        isProdigiousLightStage
                          ? 'bg-white/90 text-[#0F172A] border border-[#CBD5E1] hover:bg-[#0F172A] hover:text-white'
                          : 'bg-[#272D38] text-[#CBD2D9] hover:text-[#111316] hover:bg-[#FFE600]'
                      }`}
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
                isProdigiousLightStage
                  ? 'pointer-events-auto w-fit max-w-full bg-white/42 backdrop-blur-md border border-[#CBD5E1]/65 chamfer-sm px-2 py-1.5 shadow-sm'
                  : isChristmasShowcase
                  ? 'pointer-events-auto w-fit max-w-full bg-[#061A14]/42 backdrop-blur-md border border-[#D4AF37]/26 chamfer-sm px-2 py-1.5'
                  : isProdigiousDarkStage
                  ? isDraculauraShowcase
                    ? 'pointer-events-auto w-fit max-w-full bg-[#16071C]/48 backdrop-blur-md border border-[#FF4FA3]/30 chamfer-sm px-2 py-1.5'
                    : 'pointer-events-auto w-fit max-w-full bg-[#0A0E1B]/42 backdrop-blur-md border border-[#67E8F9]/22 chamfer-sm px-2 py-1.5'
                  : 'pointer-events-auto w-fit max-w-full bg-[#101319]/42 backdrop-blur-md border border-white/14 chamfer-sm px-2 py-1.5'
              } relative z-20 flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar touch-pan-x`}
            >
              <button
                type="button"
                onClick={handleFlip180}
                className={`chamfer-btn min-h-[40px] lg:min-h-[32px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${dockIdleBtnCls}`}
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
                    ? 'bg-[#38BDF8] text-[#082F49] font-semibold'
                    : dockIdleBtnCls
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
                    ? 'bg-[#34D399] text-[#052E16] font-semibold'
                    : dockIdleBtnCls
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{gyroStatus === 'active' ? 'Giroscopio ON' : 'Giroscopio'}</span>
              </button>
              <button
                type="button"
                onClick={handleCenterCard}
                data-testid="inspector-center-btn"
                className={`chamfer-btn min-h-[40px] lg:min-h-[32px] px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${dockIdleBtnCls}`}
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
                    ? 'bg-[#FFE600] text-[#111316] font-semibold'
                    : dockIdleBtnCls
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
            className={`absolute inset-0 w-full h-full z-10 flex items-center justify-center touch-none card-touch-guard overflow-hidden select-none ${
              isPanDragging
                ? 'cursor-move'
                : loupeActive
                ? 'cursor-crosshair'
                : 'cursor-grab active:cursor-grabbing'
            }`}
          >
            {(() => {
              const loupeRadius = 72;
              const loupeFactor = 2.2;
              const stageW = orbitStageSize?.width || orbitAreaRef.current?.clientWidth || 600;
              const stageH = orbitStageSize?.height || orbitAreaRef.current?.clientHeight || 560;
              const realCardH = adaptiveBaseCardHeight * zoom;
              const realCardW = realCardH * (63 / 88);
              const worldPerPx = 2.0 / Math.max(1, realCardH);
              const cardCenterX = stageW * 0.5 - panOffset.x / worldPerPx;
              const cardCenterY = stageH * 0.5 + panOffset.y / worldPerPx;
              const cursorX = (loupePos.x / 100) * stageW;
              const cursorY = (loupePos.y / 100) * stageH;
              const loupeU = 0.5 + (cursorX - cardCenterX) / Math.max(1, realCardW);
              const loupeV = 0.5 + (cursorY - cardCenterY) / Math.max(1, realCardH);
              const baseLoupeW = 260;
              const baseLoupeH = 260 * (88 / 63);
              const loupeScale = (realCardW * loupeFactor) / baseLoupeW;
              const loupeTx = loupeRadius - loupeU * baseLoupeW * loupeScale;
              const loupeTy = loupeRadius - loupeV * baseLoupeH * loupeScale;
              const allowFullHd = !isSoftwareMode && (!isMobile || isFullscreen);

              return (
                <>
                  {isProdigiousShowcase && !isSoftwareMode && (
                    <div
                      aria-hidden="true"
                      data-testid="prodigious-stage-aura"
                      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
                    >
                      {/* Outer slow-drifting opal prism corona (GPU translate3d only) */}
                      <div
                        className="animate-prodigious-aura absolute top-1/2 left-1/2 w-[420px] h-[500px] rounded-full blur-3xl will-change-transform"
                        style={{
                          opacity: lightsOff ? 0.28 : isProdigiousLightStage ? 0.28 : 0.38,
                          transform: `translate3d(calc(-50% + ${(-computeBoundedTiltParallax(rotY, 20)).toFixed(1)}px), calc(-50% + ${computeBoundedTiltParallax(rotX, 16).toFixed(1)}px), 0)`,
                          background: isEishinCrown
                            ? 'conic-gradient(from 40deg at 50% 50%, rgba(184, 138, 59, 0.44), rgba(255, 247, 228, 0.24), rgba(45, 125, 95, 0.16), rgba(141, 105, 44, 0.34), rgba(229, 198, 126, 0.38), rgba(184, 138, 59, 0.44))'
                            : isProdigiousLightStage
                            ? 'conic-gradient(from 40deg at 50% 50%, rgba(244, 114, 182, 0.52), rgba(250, 204, 21, 0.28), rgba(52, 211, 153, 0.32), rgba(56, 189, 248, 0.52), rgba(167, 139, 250, 0.54), rgba(244, 114, 182, 0.52))'
                            : 'conic-gradient(from 40deg at 50% 50%, rgba(244, 114, 182, 0.48), rgba(250, 204, 21, 0.26), rgba(52, 211, 153, 0.34), rgba(56, 189, 248, 0.52), rgba(167, 139, 250, 0.52), rgba(244, 114, 182, 0.48))',
                        }}
                      />
                      {/* Secondary soft spectral halo breathing around card silhouette */}
                      <div
                        className="animate-prodigious-pulse absolute top-1/2 left-1/2 w-[340px] h-[440px] rounded-full blur-2xl will-change-transform"
                        style={{
                          background: isEishinCrown
                            ? 'radial-gradient(circle at 26% 24%, rgba(229, 198, 126, 0.26), transparent 56%), radial-gradient(circle at 74% 72%, rgba(184, 138, 59, 0.28), transparent 56%), radial-gradient(circle at 50% 50%, rgba(45, 125, 95, 0.14), transparent 66%)'
                            : isProdigiousLightStage
                            ? 'radial-gradient(circle at 28% 24%, rgba(56, 189, 248, 0.24), transparent 55%), radial-gradient(circle at 74% 72%, rgba(244, 114, 182, 0.22), transparent 56%), radial-gradient(circle at 50% 50%, rgba(167, 139, 250, 0.2), transparent 65%)'
                            : 'radial-gradient(circle at 28% 24%, rgba(103, 232, 249, 0.26), transparent 55%), radial-gradient(circle at 74% 72%, rgba(244, 114, 182, 0.24), transparent 56%), radial-gradient(circle at 50% 50%, rgba(167, 139, 250, 0.2), transparent 65%)',
                        }}
                      />
                      {/* Floating glass pedestal reflection directly beneath the card */}
                      <div
                        className="absolute top-1/2 left-1/2 w-[260px] h-[34px] rounded-full blur-xl will-change-transform"
                        style={{
                          transform: `translate3d(calc(-50% + ${computeBoundedTiltParallax(rotY, 22).toFixed(1)}px), 196px, 0)`,
                          background: isEishinCrown
                            ? 'radial-gradient(ellipse at center, rgba(212, 175, 55, 0.34) 0%, rgba(45, 125, 95, 0.12) 55%, transparent 78%)'
                            : isProdigiousLightStage
                            ? 'radial-gradient(ellipse at center, rgba(15, 23, 42, 0.22) 0%, rgba(167, 139, 250, 0.14) 55%, transparent 78%)'
                            : 'radial-gradient(ellipse at center, rgba(56, 189, 248, 0.34) 0%, rgba(167, 139, 250, 0.22) 55%, transparent 78%)',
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

                  {/* Virtual Loupe Overlay (Zoom/Pan-Locked Native-Pixel GPU Readout) */}
                  {loupeActive && loupePos.visible && (
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute w-36 h-36 rounded-full border-2 overflow-hidden shadow-[0_14px_38px_rgba(0,0,0,0.65)] z-30 ${
                        isChristmasShowcase
                          ? 'border-[#FDE047]/85'
                          : isProdigiousShowcase
                          ? 'border-[#67E8F9]/90'
                          : 'border-white/85'
                      }`}
                      style={{
                        left: `calc(${loupePos.x}% - ${loupeRadius}px)`,
                        top: `calc(${loupePos.y}% - ${loupeRadius}px)`,
                        backgroundColor: '#09090B',
                      }}
                    >
                      <div
                        className="absolute top-0 left-0 will-change-transform"
                        style={{
                          width: `${baseLoupeW}px`,
                          height: `${baseLoupeH}px`,
                          transformOrigin: '0 0',
                          transform: `translate3d(${loupeTx.toFixed(2)}px, ${loupeTy.toFixed(2)}px, 0) scale(${loupeScale.toFixed(4)})`,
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
                      {/* Subtle optical crosshair dot at exact magnified point */}
                      <span
                        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white/85 ring-1 ring-black/60"
                      />
                      <span
                        className="absolute bottom-2 left-1/2 -translate-x-1/2 font-mono-num text-[10px] font-semibold tracking-tight text-white/95 bg-black/55 px-1.5 py-0.5 rounded-full leading-none"
                      >
                        {(zoom * loupeFactor).toFixed(1)}x
                      </span>
                    </div>
                  )}
                </>
              );
            })()}
          </div>

          {/* Mobile Non-Fullscreen: ONLY Shimmering "Inspeccionar" CTA at bottom of card stage */}
          {isMobile && !isFullscreen && (
            <div className="pointer-events-none relative z-30 w-full pt-2 pb-1 mt-auto flex flex-col items-center gap-1.5">
              <button
                type="button"
                data-testid="inspector-mobile-inspect-btn"
                onClick={() => {
                  haptics.lenticularDetent();
                  soundEngine.playLenticularShimmer();
                  setIsFullscreen(true);
                }}
                className="pointer-events-auto inspect-shimmer-btn chamfer-btn min-h-[48px] px-7 py-2.5 bg-gradient-to-r from-[#FFE600] via-[#FFF380] to-[#67E8F9] text-[#111316] font-display font-bold text-sm tracking-wide flex items-center justify-center gap-2.5 border border-white/70 cursor-pointer active:scale-[0.97] transition-transform"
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
            <div
              aria-hidden={isHudHidden}
              className={`pointer-events-none absolute bottom-0 inset-x-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[opacity,transform] duration-200 ${
                isHudHidden ? 'opacity-0 translate-y-3 invisible' : 'opacity-100 translate-y-0'
              }`}
            >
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
            aria-hidden={isFullscreen && isHudHidden}
            className={
              isFullscreen
                ? `pointer-events-none absolute bottom-0 inset-x-0 z-30 px-3 sm:px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[opacity,transform] duration-200 ${
                    isHudHidden ? 'opacity-0 translate-y-3 invisible' : 'opacity-100 translate-y-0'
                  }`
                : 'pointer-events-none relative z-30 w-full mt-auto'
            }
          >
            <div
              className={`w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                isProdigiousLightStage
                  ? 'pointer-events-auto bg-white/44 backdrop-blur-md border border-[#CBD5E1]/70 chamfer-sm px-3 py-2 shadow-[0_8px_22px_-12px_rgba(71,85,105,0.22)]'
                  : isChristmasShowcase
                  ? 'pointer-events-auto bg-[#061A14]/42 backdrop-blur-md border border-[#D4AF37]/28 chamfer-sm px-3 py-2 shadow-[0_10px_28px_-14px_rgba(0,0,0,0.58)]'
                  : isProdigiousDarkStage
                  ? 'pointer-events-auto bg-[#0A0E1B]/42 backdrop-blur-md border border-[#67E8F9]/22 chamfer-sm px-3 py-2 shadow-[0_10px_28px_-14px_rgba(0,0,0,0.58)]'
                  : 'pointer-events-auto bg-[#101319]/42 backdrop-blur-md border border-white/14 chamfer-sm px-3 py-2 shadow-[0_10px_26px_-16px_rgba(0,0,0,0.58)]'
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
                      ? 'bg-[#FFE600] text-[#111316] font-semibold'
                      : dockIdleBtnCls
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
                      ? 'bg-[#7C3AED] text-white font-semibold'
                      : dockIdleBtnCls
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
                      ? 'bg-[#EA580C] text-white font-semibold'
                      : dockIdleBtnCls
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
                      ? 'bg-[#10B981] text-[#052E16] font-semibold'
                      : dockIdleBtnCls
                  }`}
                >
                  {lightsOff ? <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" /> : <Sun className="w-3.5 h-3.5" aria-hidden="true" />}
                  <span>{lightsOff ? 'Encender' : 'Apagar'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2.5">
                <label
                  className={`flex items-center justify-between sm:justify-end gap-2.5 text-xs min-h-[36px] flex-1 sm:flex-none ${
                    isProdigiousLightStage ? 'text-[#334155]' : 'text-[#9AA3AF]'
                  }`}
                >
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
                    className={`flex-1 sm:flex-none sm:w-28 h-6 ${
                      isProdigiousLightStage
                        ? 'accent-[#0284C7]'
                        : isChristmasShowcase
                        ? 'accent-[#FDE047]'
                        : isProdigiousDarkStage
                        ? 'accent-[#38BDF8]'
                        : 'accent-[#FFE600]'
                    }`}
                  />
                  <span
                    className={`font-mono-num font-semibold w-10 text-right ${
                      isProdigiousLightStage
                        ? 'text-[#0F172A]'
                        : isChristmasShowcase
                        ? 'text-[#FDE047]'
                        : isProdigiousDarkStage
                        ? 'text-[#67E8F9]'
                        : 'text-[#FFE600]'
                    }`}
                    data-testid="inspector-zoom-value"
                  >
                    {zoom.toFixed(1)}x
                  </span>
                </label>

                {isFullscreen && (
                  <button
                    type="button"
                    onClick={() => {
                      haptics.effectToggle();
                      soundEngine.playUiSwitch('toggle');
                      setIsHudHidden(true);
                    }}
                    data-testid="inspector-hide-hud-btn"
                    title="Ocultar interfaz (H)"
                    aria-label="Ocultar interfaz (tecla H)"
                    className={`chamfer-btn min-h-[40px] lg:min-h-[32px] px-2.5 py-1.5 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${dockIdleBtnCls}`}
                  >
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Ocultar</span>
                  </button>
                )}
              </div>
            </div>
          </div>
          )}

          {/* Subtle restore control when fullscreen HUD is hidden (also toggled via H key) */}
          {isFullscreen && isHudHidden && (
            <button
              type="button"
              onClick={() => {
                haptics.effectToggle();
                soundEngine.playUiSwitch('toggle');
                setIsHudHidden(false);
              }}
              data-testid="inspector-show-hud-btn"
              title="Mostrar interfaz (H)"
              aria-label="Mostrar interfaz (tecla H)"
              className={`absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-3 sm:right-6 z-40 chamfer-btn min-h-[34px] px-2.5 py-1 text-xs font-medium flex items-center gap-1.5 backdrop-blur-md opacity-40 hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer ${
                isProdigiousLightStage
                  ? 'bg-white/75 text-[#0F172A] border border-[#CBD5E1]'
                  : isChristmasShowcase
                  ? 'bg-[#061A14]/75 text-[#FDE047] border border-[#D4AF37]/40'
                  : 'bg-[#101319]/75 text-white border border-white/25'
              }`}
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="font-mono-num text-[11px]">H</span>
            </button>
          )}
        </div>

        {/* Right Details & Wildcard 21-Finish Selector */}
        {!isFullscreen && (
        <div
          className={`lg:col-span-5 p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-6 lg:max-h-[90dvh] lg:overflow-y-auto overscroll-y-contain touch-pan-y ${
            isLightPanel
              ? 'bg-[#FAFBFD] text-[#0F172A]'
              : isChristmasShowcase
              ? 'bg-[#081310] text-[#F8FAFC]'
              : isProdigiousDarkStage
              ? 'bg-[#0B0F1A] text-[#F8FAFC]'
              : 'bg-[#14171D]'
          }`}
        >
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <p className={`text-xs ${panelMutedCls}`}>
                    {cardDef.isProdigious ? (
                      <span className={`${panelAccentCls} font-semibold`}>Libro Prodigioso</span>
                    ) : (
                      cardDef.series
                    )}
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono-num">{cardDef.setNumber}</span>
                    <span aria-hidden="true"> · </span>
                    <span className={`font-mono-num font-medium ${panelHighlightCls}`}>
                      #{String(serial || 1).padStart(4, '0')}
                    </span>
                  </p>
                  <DiamondPips
                    filled={isFinishLockedMystery ? 0 : Math.min(5, Math.max(1, Math.ceil((finishSpec.order / 21) * 5)))}
                    total={5}
                    tone={isLightPanel ? 'dark' : 'light'}
                  />
                </div>
                <h2 className={`font-display text-2xl font-bold tracking-tight mt-1.5 ${panelTextCls}`}>
                  {cardDef.title}
                </h2>
                <p className={`text-sm mt-0.5 ${panelSubCls}`}>{cardDef.subtitle}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!isWildcardMode && instance && onToggleFavorite && (
                  <button
                    type="button"
                    data-testid="inspector-favorite-btn"
                    aria-pressed={isFavorite}
                    aria-label={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
                    title={isFavorite ? 'Quitar de tus cartas favoritas' : 'Marcar como carta favorita'}
                    onClick={() => {
                      haptics.tap();
                      soundEngine.playCardSnap();
                      onToggleFavorite(instance.instanceId);
                    }}
                    className={`hidden lg:flex w-10 h-10 rounded-full items-center justify-center border transition-all cursor-pointer shrink-0 ${
                      isFavorite
                        ? 'bg-[#F43F5E] border-[#F43F5E] text-white shadow-[0_0_16px_rgba(244,63,94,0.55)] scale-105'
                        : isLightPanel
                        ? 'bg-white border-[#CBD5E1] text-[#475569] hover:border-[#F43F5E] hover:text-[#F43F5E]'
                        : 'bg-[#1D222D] border-[#3B414D] text-[#CBD2D9] hover:border-[#F43F5E] hover:text-[#F43F5E]'
                    }`}
                  >
                    <Heart
                      className={`w-4.5 h-4.5 transition-transform ${isFavorite ? 'fill-current scale-110' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    haptics.dismiss();
                    onClose();
                  }}
                  aria-label="Cerrar inspector"
                  className={`hidden lg:flex min-h-[40px] min-w-[40px] items-center justify-center chamfer-sm p-2 border cursor-pointer transition-colors ${
                    isLightPanel
                      ? 'border-[#CBD5E1] text-[#334155] hover:text-[#0F172A] hover:border-[#0F172A] bg-white'
                      : 'border-[#3B414D] text-[#CBD2D9] hover:text-[#FFE600] hover:border-[#FFE600]'
                  }`}
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className={`border-t ${panelDividerCls} pt-4 space-y-3`}>
              <p className={`text-sm leading-relaxed ${panelMutedCls}`}>
                {cardDef.lore}
              </p>

              {(() => {
                const quoteList =
                  cardDef.quotes && cardDef.quotes.length > 0
                    ? cardDef.quotes
                    : cardDef.quote
                    ? [cardDef.quote]
                    : [];
                if (quoteList.length === 0) return null;
                const safeIdx = quoteIndex % quoteList.length;
                const activeQuote = quoteList[safeIdx];
                return (
                  <blockquote
                    data-testid="card-description-quote"
                    className={`border px-3.5 py-2.5 space-y-2 ${
                      isLightPanel
                        ? 'border-[#CBD5E1] bg-[#F1F5F9]/85'
                        : 'border-[#334155]/70 bg-white/[0.03]'
                    }`}
                  >
                    <p className={`text-xs italic leading-relaxed ${panelSubCls}`}>
                      “
                      {activeQuote.text
                        .split(/(\*\*[^*]+\*\*)/g)
                        .map((part, idx) =>
                          part.startsWith('**') && part.endsWith('**') ? (
                            <strong key={idx} className={`font-semibold not-italic ${panelTextCls}`}>
                              {part.slice(2, -2)}
                            </strong>
                          ) : (
                            <React.Fragment key={idx}>{part}</React.Fragment>
                          )
                        )}
                      ”
                    </p>
                    {(activeQuote.attribution || quoteList.length > 1) && (
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        {activeQuote.attribution ? (
                          <footer className={`text-[11px] font-mono-num ${isLightPanel ? 'text-[#B45309]' : 'text-[#FBBF24]'}`}>
                            — {activeQuote.attribution}
                          </footer>
                        ) : (
                          <span />
                        )}
                        {quoteList.length > 1 && (
                          <button
                            type="button"
                            data-testid="card-quote-next-btn"
                            onClick={() => {
                              haptics.tap();
                              setQuoteIndex((prev) => (prev + 1) % quoteList.length);
                            }}
                            className={`inline-flex shrink-0 items-center gap-1 border px-2 py-0.5 text-[10px] font-mono-num transition-colors cursor-pointer ${
                              isLightPanel
                                ? 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#0F172A] hover:text-[#0F172A]'
                                : 'border-[#334155] bg-[#161B24] text-[#CBD5E1] hover:border-[#FFE600] hover:text-[#FFE600]'
                            }`}
                          >
                            <RotateCw className="w-2.5 h-2.5" />
                            <span>
                              Otra cita ({safeIdx + 1}/{quoteList.length})
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                  </blockquote>
                );
              })()}

              {cardDef.descriptionLink && (
                <a
                  href={cardDef.descriptionLink.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="card-description-link"
                  className={`inline-flex items-center gap-1.5 text-xs font-mono-num underline underline-offset-4 transition-colors ${
                    isLightPanel ? 'text-[#0284C7] hover:text-[#0F172A]' : 'text-[#FFE600] hover:text-white'
                  }`}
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
                    className={`relative overflow-hidden border ${
                      isLightPanel
                        ? 'border-[#CBD5E1] bg-gradient-to-br from-[#FFFFFF] via-[#F8FAFC] to-[#F5F3FF]'
                        : 'border-[#67E8F9]/30 bg-[#0D1221]'
                    }`}
                  >
                    <div
                      aria-hidden="true"
                      className="h-[2.5px] w-full"
                      style={{ backgroundImage: prismRibbonGradient }}
                    />
                    <div className="p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 font-mono-num text-[11px] font-bold uppercase tracking-[0.08em] ${
                            isLightPanel
                              ? 'text-[#0F172A]'
                              : 'text-transparent bg-clip-text bg-gradient-to-r from-[#67E8F9] via-[#E879F9] to-[#FDE047]'
                          }`}
                        >
                          <Sparkles
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isLightPanel ? 'text-[#7C3AED]' : 'text-[#67E8F9]'
                            }`}
                            aria-hidden="true"
                          />
                          <span>Edición Prodigiosa · Lenticular Única</span>
                        </span>
                        <span
                          className={`font-mono-num text-[10px] font-semibold ${
                            isLightPanel ? 'text-[#BE185D]' : 'text-[#67E8F9]/85'
                          }`}
                        >
                          Singular
                        </span>
                      </div>

                      <p className={`text-xs leading-relaxed ${panelSubCls}`}>
                        Pieza del <strong>Libro Prodigioso</strong> sin categoría, serie ni acabado alternativo: el arte exclusivo de esta edición solo existe en <strong>Lenticular 3D</strong>.
                      </p>

                      {cardDef.prodigiousExpeditionExclusive ? (
                        <div
                          className={`pt-1.5 border-t flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num ${
                            isLightPanel ? 'border-[#EADFD0]' : 'border-[#F5C97B]/20'
                          }`}
                        >
                          <span className={panelMutedCls}>
                            Origen:{' '}
                            <strong className={panelTextCls}>Coordenada oculta del Archivo</strong>
                          </span>
                          <span className={panelAccentCls}>Exclusiva de expedición</span>
                        </div>
                      ) : typeof achievementTarget === 'number' ? (
                        <div
                          className={`pt-1.5 border-t flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num ${
                            isLightPanel ? 'border-[#E2E8F0]' : 'border-white/10'
                          }`}
                        >
                          <span className={panelMutedCls}>
                            Condición:{' '}
                            <strong className={panelTextCls}>Conseguir {achievementTarget} logros</strong>
                          </span>
                          <span className={panelAccentCls}>Sin fusión requerida</span>
                        </div>
                      ) : (
                        materialText && (
                          <div
                            className={`pt-1.5 border-t flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num ${
                              isLightPanel ? 'border-[#E2E8F0]' : 'border-white/10'
                            }`}
                          >
                            <span className={panelMutedCls}>
                              Material válido:{' '}
                              <strong className={panelTextCls}>{materialText}</strong>
                            </span>
                            <span className={panelAccentCls}>Fusión: {requiredCopies}× copias</span>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Finish Metadata */}
            <div className={`border-t ${panelDividerCls} pt-4 space-y-2`}>
              <div className="flex items-center justify-between text-xs">
                <span className={panelMutedCls}>Acabado</span>
                <span className={`font-medium ${panelTextCls}`}>
                  {isFinishLockedMystery
                    ? '???'
                    : `${finishSpec.name} (${finishSpec.englishName})`}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className={panelMutedCls}>Categoría</span>
                <span className={`${panelHighlightCls} font-mono-num font-semibold`}>
                  {isFinishLockedMystery ? 'Edición Limitada · ???' : finishSpec.tier}
                </span>
              </div>
              {!cardDef.isWildcard && (
                <div
                  className="flex items-center justify-between text-xs"
                  data-testid="inspector-favorite-rarity"
                >
                  <span className={panelMutedCls}>Rareza predilecta</span>
                  <span
                    className={`font-medium ${
                      activeFinishId === cardDef.defaultFinishId ? panelHighlightCls : panelTextCls
                    }`}
                  >
                    {FINISH_MAP[cardDef.defaultFinishId].name}
                    {activeFinishId === cardDef.defaultFinishId ? ' ★' : ''}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-xs">
                <span className={panelMutedCls}>Valor de mercado</span>
                <span className={`font-mono-num font-medium ${panelTextCls}`}>
                  {isFinishLockedMystery ? '???' : finishSpec.sellValue} monedas
                </span>
              </div>
              {pulledAt && (
                <div className="flex items-center justify-between text-xs">
                  <span className={panelMutedCls}>Fecha de apertura</span>
                  <span className={`font-mono-num ${panelTextCls}`}>
                    {new Date(pulledAt).toLocaleDateString('es-ES')}
                  </span>
                </div>
              )}
              <p className={`text-xs pt-1 leading-relaxed ${panelMutedCls}`}>
                {isFinishLockedMystery ? lockedFinishHint : finishSpec.description}
              </p>
              {(activeFinishId === 'lenticular' || activeFinishId === 'terciopelo-vampirico') && (() => {
                const isVampLent = activeFinishId === 'terciopelo-vampirico';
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
                      <span className={`${panelAccentCls} font-medium`}>Fase óptica activa</span>
                      <span className={`${panelTextCls} font-semibold truncate max-w-[60%] text-right`}>{activeLabel}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1 text-[10px] font-mono-num text-center">
                      <button
                        type="button"
                        onClick={() => handleJumpLenticularPhase(-1)}
                        className={`px-1.5 py-1.5 border cursor-pointer transition-colors ${
                          wL > 0.35
                            ? isVampLent
                              ? 'border-[#FF4FA3] bg-[#FF4FA3]/22 text-[#FBCFE8]'
                              : isLightPanel
                              ? 'border-[#0284C7] bg-[#E0F2FE] text-[#0369A1] font-semibold'
                              : 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#67E8F9]'
                            : isVampLent
                            ? 'border-[#FF4FA3]/30 text-[#E9D5FF] hover:border-[#FF4FA3] hover:text-white'
                            : isLightPanel
                            ? 'border-[#CBD5E1] text-[#475569] hover:border-[#0284C7] hover:text-[#0F172A]'
                            : 'border-[#2A2F3A] text-[#9AA3AF] hover:border-[#38BDF8]/60 hover:text-white'
                        }`}
                      >
                        Flip ← {Math.round(wL * 100)}%
                      </button>
                      <button
                        type="button"
                        onClick={() => handleJumpLenticularPhase(0)}
                        className={`px-1.5 py-1.5 border cursor-pointer transition-colors ${
                          wC > 0.35
                            ? isVampLent
                              ? 'border-[#E5C390] bg-[#E5C390]/20 text-[#FFF1F7]'
                              : isLightPanel
                              ? 'border-[#7C3AED] bg-[#EDE9FE] text-[#5B21B6] font-semibold'
                              : 'border-white/80 bg-white/15 text-white'
                            : isVampLent
                            ? 'border-[#FF4FA3]/30 text-[#E9D5FF] hover:border-[#E5C390] hover:text-white'
                            : isLightPanel
                            ? 'border-[#CBD5E1] text-[#475569] hover:border-[#7C3AED] hover:text-[#0F172A]'
                            : 'border-[#2A2F3A] text-[#9AA3AF] hover:border-white/50 hover:text-white'
                        }`}
                      >
                        3D {Math.round(wC * 100)}%
                      </button>
                      <button
                        type="button"
                        onClick={() => handleJumpLenticularPhase(1)}
                        className={`px-1.5 py-1.5 border cursor-pointer transition-colors ${
                          wR > 0.35
                            ? isVampLent
                              ? 'border-[#FF4FA3] bg-[#FF4FA3]/22 text-[#FBCFE8]'
                              : isLightPanel
                              ? 'border-[#0284C7] bg-[#E0F2FE] text-[#0369A1] font-semibold'
                              : 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#67E8F9]'
                            : isVampLent
                            ? 'border-[#FF4FA3]/30 text-[#E9D5FF] hover:border-[#FF4FA3] hover:text-white'
                            : isLightPanel
                            ? 'border-[#CBD5E1] text-[#475569] hover:border-[#0284C7] hover:text-[#0F172A]'
                            : 'border-[#2A2F3A] text-[#9AA3AF] hover:border-[#38BDF8]/60 hover:text-white'
                        }`}
                      >
                        Flip → {Math.round(wR * 100)}%
                      </button>
                    </div>
                  </div>
                );
              })()}
              {activeFinishId === 'thermochromic' && (
                <p className={`text-xs pt-1 leading-relaxed ${isLightPanel ? 'text-[#C2410C]' : 'text-[#FDBA74]'}`}>
                  Desliza el dedo o cursor sobre la carta para trazar calor con inercia térmica o activa «Calor táctil» para revelar toda la lámina líquida.
                </p>
              )}
            </div>

            {/* Artist / Contribution Metadata */}
            {cardDef.artists && cardDef.artists.length > 0 && (
              <div
                className={`border-t ${panelDividerCls} pt-4 space-y-2`}
                data-testid="inspector-artist-credits"
              >
                <div className={`text-[11px] font-mono-num uppercase tracking-[0.08em] ${panelMutedCls}`}>
                  {cardDef.artists.length > 1 ? 'Artistas y contribuciones' : 'Artista'}
                </div>
                <div className="space-y-1.5">
                  {cardDef.artists.map((artist, idx) => (
                    <div
                      key={`${artist.name}-${idx}`}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className={`font-medium break-words ${panelTextCls}`}>{artist.name}</span>
                        {(cardDef.artists.length > 1 || !artist.profileUrl) && artist.role && (
                          <span className={`block text-[11px] ${panelMutedCls}`}>{artist.role}</span>
                        )}
                      </div>
                      {artist.profileUrl ? (
                        <a
                          href={artist.profileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-1 text-[11px] font-mono-num underline underline-offset-4 shrink-0 ${
                            isLightPanel ? 'text-[#0284C7] hover:text-[#0F172A]' : 'text-[#FFE600] hover:text-white'
                          }`}
                        >
                          <span>Perfil</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className={`text-[11px] font-mono-num shrink-0 ${panelMutedCls}`}>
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

                  <CardSearchInput
                    value={cardSearch}
                    onChange={setCardSearch}
                    variant="dark"
                    placeholder="Buscar personaje, código o Serie:..."
                    ariaLabel="Buscar carta de prueba"
                    testId="preview-card-search"
                  />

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
