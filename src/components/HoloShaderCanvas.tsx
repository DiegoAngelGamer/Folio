import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { FINISH_MAP } from '../data/finishes';
import type { CardDefinition, FinishId } from '../types/cards';
import {
  BLEED_FACTOR,
  CAMERA_FOV_DEG,
  CARD_ASPECT,
  CARD_BACK_FRAGMENT_SHADER,
  CARD_BACK_VERTEX_SHADER,
  CARD_CAMERA_Z,
  CARD_EDGE_FRAGMENT_SHADER,
  CARD_EDGE_VERTEX_SHADER,
  CARD_SANTA_HAT_FRAGMENT_SHADER,
  CARD_SANTA_HAT_VERTEX_SHADER,
  CARD_WORLD_H,
  CARD_WORLD_W,
  computeStageCameraDistance,
  getCardSlabGeometry,
  getDieCutAcetateGeometry,
  getSantaHatGeometry,
  parseHexToSrgbTuple,
} from '../utils/card3dGeometry';
import {
  computeCoverUvRect,
  loadCardImage,
  prepareCardTextureSource,
  renderCardBaseCanvas,
  subscribeImageRetry,
  type CardImageQuality,
} from '../utils/cardCanvasTexture';
import {
  getCardBackCanvas,
  getCardOverlayCanvas,
  getImperialFiligreeCanvas,
  getSantaHatCanvas,
  getThermalSecretCanvas,
  getUvSecretCanvas,
  getVampiricFiligreeCanvas,
} from '../utils/cardOverlayCanvas';
import {
  CARD_ACETATE_FRAGMENT_SHADER,
  CARD_ACETATE_VERTEX_SHADER,
  CARD_VERTEX_SHADER,
  detectSoftwareGl,
  getCardFragmentShaderForFinish,
  getCardShaderVariantKey,
} from '../utils/cardShaderProgram';
import {
  FINISH_SHADER_INDEX,
  THEME_SHADER_INDEX,
  computeLenticularSweep,
  computeLenticularThreePhaseWeights,
  createLenticularAltState,
  dampValue,
  stepLenticularAltState,
  type LenticularAltState,
  type ThermalFieldState,
} from '../utils/shaderMath';
import { detectMobileViewport, resolveCardRenderBudget } from '../utils/mobileTouchPhysics';
import { detectHardwareAcceleration } from '../utils/hardwareAcceleration';
import { usePerformanceMode } from '../hooks/usePerformanceMode';

export interface LiveCardOptics {
  pointerX: number; // 0..100
  pointerY: number; // 0..100
  tiltX: number; // deg
  tiltY: number; // deg
  active?: number; // 0..1 hover lift
  thermal: ThermalFieldState;
  isHoveringThermal?: boolean;
}

interface HoloShaderCanvasProps {
  card: CardDefinition;
  finishId: FinishId;
  serial?: number;
  pulledAt?: string;
  flipped?: boolean;
  pointerX: number; // 0..100
  pointerY: number; // 0..100
  tiltX: number; // deg
  tiltY: number; // deg
  uvLightActive?: boolean;
  lightsOffActive?: boolean;
  thermalPoint?: { x: number; y: number; heat: number };
  thermalActive?: boolean;
  zoom?: number;
  panOffset?: { x: number; y: number };
  inspectorStageSize?: { width: number; height: number } | null;
  baseCardHeight?: number;
  imageQuality?: CardImageQuality;
  liveOpticsRef?: MutableRefObject<LiveCardOptics | null>;
  onRequestRenderReady?: (fn: (() => void) | null) => void;
  onReadyStateChange?: (ready: boolean) => void;
  onWebglError?: () => void;
}

function needsContinuousAnimation(
  finishMode: number,
  themeMode: number,
  uv: boolean,
  thermal: boolean,
  dark: boolean
): boolean {
  if (uv || thermal || dark) return true;
  return finishMode >= 9 && finishMode !== 18 ? true : themeMode > 0 && finishMode >= 7;
}

function resolveRimHex(
  finishId: FinishId,
  lightsOff: boolean,
  customTheme?: CardDefinition['customShaderTheme']
): string {
  if (finishId === 'lenticular' && customTheme === 'imperial-gold') return '#C89B4B';
  if (finishId === 'oro-macizo') return '#FFD700';
  if (finishId === 'bajo-cero') return '#7DD3FC';
  if (finishId === 'nevada') return '#E0F2FE';
  if (finishId === 'navidena') return '#E11D48';
  if (finishId === 'fuegos-artificiales') return '#F59E0B';
  if (finishId === 'tallado-madera') return '#8B5A2B';
  if (finishId === 'terciopelo-vampirico') return '#FF4FA3';
  if (finishId === 'metallic-foil') return '#D97706';
  if (finishId === 'starlight') return '#EAB308';
  if (finishId === 'glow-in-dark' && lightsOff) return '#10B981';
  return FINISH_MAP[finishId].edgeColor;
}

export function HoloShaderCanvas({
  card,
  finishId,
  serial = 1,
  pulledAt,
  flipped = false,
  pointerX,
  pointerY,
  tiltX,
  tiltY,
  uvLightActive = false,
  lightsOffActive = false,
  thermalPoint = { x: 50, y: 50, heat: 0 },
  thermalActive = false,
  zoom = 1,
  panOffset = { x: 0, y: 0 },
  inspectorStageSize = null,
  baseCardHeight = 363,
  imageQuality = 'preview',
  liveOpticsRef,
  onRequestRenderReady,
  onReadyStateChange,
  onWebglError,
}: HoloShaderCanvasProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  const stateRef = useRef({
    pointerX,
    pointerY,
    tiltX,
    tiltY,
    flipped,
    zoom,
    panX: panOffset.x,
    panY: panOffset.y,
    inspectorStageSize,
    baseCardHeight,
    imageQuality,
    uvLightActive,
    lightsOffActive,
    thermalPoint,
    thermalActive,
    finishId,
    finishMode: FINISH_SHADER_INDEX[finishId],
    themeMode: THEME_SHADER_INDEX[card.customShaderTheme ?? 'default'],
    isBalatro: card.series === 'Balatro',
  });

  stateRef.current = {
    pointerX,
    pointerY,
    tiltX,
    tiltY,
    flipped,
    zoom,
    panX: panOffset.x,
    panY: panOffset.y,
    inspectorStageSize,
    baseCardHeight,
    imageQuality,
    uvLightActive,
    lightsOffActive,
    thermalPoint,
    thermalActive,
    finishId,
    finishMode: FINISH_SHADER_INDEX[finishId],
    themeMode: THEME_SHADER_INDEX[card.customShaderTheme ?? 'default'],
    isBalatro: card.series === 'Balatro',
  };

  const liveRefHolder = useRef(liveOpticsRef);
  liveRefHolder.current = liveOpticsRef;
  const readyCallbackRef = useRef(onRequestRenderReady);
  readyCallbackRef.current = onRequestRenderReady;
  const readyStateCallbackRef = useRef(onReadyStateChange);
  readyStateCallbackRef.current = onReadyStateChange;
  const webglErrorCallbackRef = useRef(onWebglError);
  webglErrorCallbackRef.current = onWebglError;

  const performanceMode = usePerformanceMode();
  const requestRenderRef = useRef<() => void>(() => {});
  const updateSizeRef = useRef<() => void>(() => {});
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const isSoftwareGlRef = useRef(performanceMode);
  isSoftwareGlRef.current = performanceMode;
  const frontMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const activeVariantKeyRef = useRef<string>('');
  const backMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const edgeMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const acetateMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const santaHatMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const cardMeshRef = useRef<THREE.Mesh | null>(null);
  const acetateMeshRef = useRef<THREE.Mesh | null>(null);
  const santaHatMeshRef = useRef<THREE.Mesh | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ownedArtTexturesRef = useRef<THREE.Texture[]>([]);
  const ownedChromeTexturesRef = useRef<THREE.Texture[]>([]);
  const backTexRef = useRef<THREE.Texture | null>(null);
  const ensureBackTexRef = useRef<() => void>(() => {});
  const [artRetryEpoch, setArtRetryEpoch] = useState(0);
  const readyCardIdRef = useRef<string>('');
  const notifiedReadyCardRef = useRef<string>('');
  const placeholderTexRef = useRef<THREE.DataTexture | null>(null);
  const transparentTexRef = useRef<THREE.DataTexture | null>(null);
  const lenticularAltRef = useRef<{
    leftTex: THREE.Texture | null;
    leftRect: [number, number, number, number];
    leftAltTex: THREE.Texture | null;
    leftAltRect: [number, number, number, number];
    leftAltChance: number;
    rightTex: THREE.Texture | null;
    rightRect: [number, number, number, number];
    rightAltTex: THREE.Texture | null;
    rightAltRect: [number, number, number, number];
    rightAltChance: number;
    altState: LenticularAltState;
  }>({
    leftTex: null,
    leftRect: [1, 1, 0, 0],
    leftAltTex: null,
    leftAltRect: [1, 1, 0, 0],
    leftAltChance: 0,
    rightTex: null,
    rightRect: [1, 1, 0, 0],
    rightAltTex: null,
    rightAltRect: [1, 1, 0, 0],
    rightAltChance: 0,
    altState: { useLeftAlt: false, useRightAlt: false, sawLeft: false, sawRight: false },
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const hwStatus = detectHardwareAcceleration();
    if (!hwStatus.accelerated) {
      webglErrorCallbackRef.current?.();
      readyStateCallbackRef.current?.(true);
      return;
    }
    const isSoftwareGl = detectSoftwareGl();
    isSoftwareGlRef.current = isSoftwareGl;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      webglErrorCallbackRef.current?.();
      readyStateCallbackRef.current?.(true);
      return;
    }

    rendererRef.current = renderer;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.dataset.testid = 'holo-webgl-canvas';
    canvasRef.current = canvas;
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, CARD_ASPECT, 0.1, 40);
    camera.position.set(0, 0, CARD_CAMERA_Z);
    camera.lookAt(0, 0, 0);

    const placeholderTex = new THREE.DataTexture(new Uint8Array([20, 20, 22, 255]), 1, 1);
    placeholderTex.needsUpdate = true;
    placeholderTexRef.current = placeholderTex;

    const transparentTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    transparentTex.needsUpdate = true;
    transparentTexRef.current = transparentTex;

    const initialVariantKey = getCardShaderVariantKey(
      stateRef.current.finishMode,
      stateRef.current.themeMode
    );
    const frontMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: placeholderTex },
        uMapLeft: { value: placeholderTex },
        uMapRight: { value: placeholderTex },
        uOverlayMap: { value: transparentTex },
        uSecretMap: { value: transparentTex },
        uHasOverlay: { value: 0 },
        uHasSecret: { value: 0 },
        uTexelSize: { value: new THREE.Vector2(1 / 512, 1 / 716) },
        uPointer: { value: new THREE.Vector2(0.5, 0.5) },
        uTilt: { value: new THREE.Vector2(0, 0) },
        uThermalPos: { value: new THREE.Vector2(0.5, 0.5) },
        uHeat: { value: 0 },
        uThermal0: { value: new THREE.Vector4(0.5, 0.5, 0, 0) },
        uThermal1: { value: new THREE.Vector4(0.5, 0.5, 0, 0) },
        uThermal2: { value: new THREE.Vector4(0.5, 0.5, 0, 0) },
        uThermal3: { value: new THREE.Vector4(0.5, 0.5, 0, 0) },
        uThermalActive: { value: 0 },
        uTime: { value: 0 },
        uFinishMode: { value: stateRef.current.finishMode },
        uThemeMode: { value: stateRef.current.themeMode },
        uUvActive: { value: 0 },
        uLightsOff: { value: 0 },
        uHasPhaseMaps: { value: 0 },
        uHasAlphaMask: { value: 0 },
        uArtUv: { value: new THREE.Vector4(1, 1, 0, 0) },
        uArtUvLeft: { value: new THREE.Vector4(1, 1, 0, 0) },
        uArtUvRight: { value: new THREE.Vector4(1, 1, 0, 0) },
      },
      vertexShader: CARD_VERTEX_SHADER,
      fragmentShader: getCardFragmentShaderForFinish(
        stateRef.current.finishMode,
        stateRef.current.themeMode
      ),
      side: THREE.FrontSide,
    });
    frontMatRef.current = frontMat;
    activeVariantKeyRef.current = initialVariantKey;

    const backMat = new THREE.ShaderMaterial({
      uniforms: {
        uBackMap: { value: placeholderTex },
        uMap: { value: placeholderTex },
        uArtUv: { value: new THREE.Vector4(1, 1, 0, 0) },
        uTexelSize: { value: new THREE.Vector2(1 / 512, 1 / 716) },
        uHasAlphaMask: { value: 0 },
        uTilt: { value: new THREE.Vector2(0, 0) },
        uLightsOff: { value: 0 },
      },
      vertexShader: CARD_BACK_VERTEX_SHADER,
      fragmentShader: CARD_BACK_FRAGMENT_SHADER,
      side: THREE.FrontSide,
    });
    backMatRef.current = backMat;

    const [er, eg, eb] = parseHexToSrgbTuple(
      resolveRimHex(
        stateRef.current.finishId,
        stateRef.current.lightsOffActive,
        card.customShaderTheme
      )
    );
    const edgeMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: placeholderTex },
        uArtUv: { value: new THREE.Vector4(1, 1, 0, 0) },
        uHasAlphaMask: { value: 0 },
        uEdgeColor: { value: new THREE.Vector3(er, eg, eb) },
        uLightsOff: { value: 0 },
        uGlowRim: { value: 0 },
      },
      vertexShader: CARD_EDGE_VERTEX_SHADER,
      fragmentShader: CARD_EDGE_FRAGMENT_SHADER,
      side: THREE.DoubleSide,
    });
    edgeMatRef.current = edgeMat;

    const acetateMat = new THREE.ShaderMaterial({
      uniforms: {
        uPointer: { value: new THREE.Vector2(0.5, 0.5) },
        uTilt: { value: new THREE.Vector2(0, 0) },
        uTime: { value: 0 },
        uThemeMode: { value: stateRef.current.themeMode },
        uLightsOff: { value: 0 },
      },
      vertexShader: CARD_ACETATE_VERTEX_SHADER,
      fragmentShader: CARD_ACETATE_FRAGMENT_SHADER,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    acetateMatRef.current = acetateMat;

    const santaHatTex = new THREE.CanvasTexture(getSantaHatCanvas());
    santaHatTex.colorSpace = THREE.SRGBColorSpace;
    santaHatTex.wrapS = THREE.ClampToEdgeWrapping;
    santaHatTex.wrapT = THREE.ClampToEdgeWrapping;
    santaHatTex.minFilter = THREE.LinearFilter;
    santaHatTex.magFilter = THREE.LinearFilter;
    santaHatTex.needsUpdate = true;

    const santaHatMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: santaHatTex },
        uTilt: { value: new THREE.Vector2(0, 0) },
        uLightsOff: { value: 0 },
      },
      vertexShader: CARD_SANTA_HAT_VERTEX_SHADER,
      fragmentShader: CARD_SANTA_HAT_FRAGMENT_SHADER,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    santaHatMatRef.current = santaHatMat;

    const initialDieCut = stateRef.current.finishId === 'die-cut' && !stateRef.current.isBalatro;
    const mesh = new THREE.Mesh(
      getCardSlabGeometry(initialDieCut),
      [frontMat, backMat, edgeMat]
    );
    mesh.rotation.order = 'XYZ';
    cardMeshRef.current = mesh;

    const acetateMesh = new THREE.Mesh(getDieCutAcetateGeometry(), acetateMat);
    acetateMesh.renderOrder = 2;
    acetateMesh.visible = initialDieCut;
    acetateMeshRef.current = acetateMesh;
    mesh.add(acetateMesh);

    const santaHatMesh = new THREE.Mesh(getSantaHatGeometry(), santaHatMat);
    santaHatMesh.position.set(CARD_WORLD_W * 0.015, CARD_WORLD_H * 0.5 + 0.135, 0.021);
    santaHatMesh.renderOrder = 3;
    santaHatMesh.visible = stateRef.current.finishMode === 24;
    santaHatMeshRef.current = santaHatMesh;
    mesh.add(santaHatMesh);

    scene.add(mesh);

    let disposed = false;
    let contextLost = false;
    let rafId = 0;
    let renderBusy = false;
    let renderDirty = false;
    const startMs = performance.now();
    let lastFrameMs = startMs;
    let curRotX = stateRef.current.tiltX;
    let curRotY = stateRef.current.tiltY + (stateRef.current.flipped ? 180 : 0);
    let lastAppliedZoom = -1;
    let lastAppliedPanX = 0;
    let lastAppliedPanY = 0;
    let curW = 0;
    let curH = 0;
    let curDpr = 0;

    function syncCameraProjection(w: number, h: number) {
      const s = stateRef.current;
      if (s.inspectorStageSize && w > 2 && h > 2) {
        camera.aspect = w / h;
        camera.position.set(s.panX, s.panY, computeStageCameraDistance(h, s.baseCardHeight));
        camera.lookAt(s.panX, s.panY, 0);
        camera.zoom = s.zoom;
      } else {
        camera.aspect = CARD_ASPECT;
        camera.position.set(s.panX, s.panY, CARD_CAMERA_Z);
        camera.lookAt(s.panX, s.panY, 0);
        camera.zoom = s.zoom;
      }
      camera.updateProjectionMatrix();
      lastAppliedZoom = s.zoom;
      lastAppliedPanX = s.panX;
      lastAppliedPanY = s.panY;
    }

    function ensureActiveFrontMat(finishMode: number, themeMode: number): THREE.ShaderMaterial {
      const currentMat = frontMatRef.current!;
      const nextKey = getCardShaderVariantKey(finishMode, themeMode);
      if (activeVariantKeyRef.current === nextKey) return currentMat;
      const nextMat = new THREE.ShaderMaterial({
        uniforms: currentMat.uniforms,
        vertexShader: CARD_VERTEX_SHADER,
        fragmentShader: getCardFragmentShaderForFinish(finishMode, themeMode),
        side: THREE.FrontSide,
      });
      nextMat.uniforms = currentMat.uniforms;
      mesh.material = [nextMat, backMat, edgeMat];
      frontMatRef.current = nextMat;
      activeVariantKeyRef.current = nextKey;
      currentMat.dispose();
      return nextMat;
    }

    function syncUniformsAndPose(nowMs: number): boolean {
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) * 0.001));
      lastFrameMs = nowMs;

      const s = stateRef.current;
      const activeFrontMat = ensureActiveFrontMat(s.finishMode, s.themeMode);
      const live = liveRefHolder.current?.current ?? null;
      const px = live ? live.pointerX : s.pointerX;
      const py = live ? live.pointerY : s.pointerY;
      const tx = live ? live.tiltX : s.tiltX;
      const ty = live ? live.tiltY : s.tiltY;
      const activeLift = live?.active ?? 0;

      if (
        (Math.abs(lastAppliedZoom - s.zoom) > 0.0005 ||
          Math.abs(lastAppliedPanX - s.panX) > 0.0001 ||
          Math.abs(lastAppliedPanY - s.panY) > 0.0001) &&
        curW > 0 &&
        curH > 0
      ) {
        syncCameraProjection(curW, curH);
      }

      const targetRotX = tx;
      const targetRotY = ty + (s.flipped ? 180 : 0);
      const jumpDist = Math.abs(targetRotY - curRotY) + Math.abs(targetRotX - curRotX);

      if (jumpDist > 16) {
        curRotX = dampValue(curRotX, targetRotX, 16, dt);
        curRotY = dampValue(curRotY, targetRotY, 16, dt);
      } else {
        curRotX = targetRotX;
        curRotY = targetRotY;
      }

      const poseTransitioning =
        Math.abs(targetRotX - curRotX) > 0.08 || Math.abs(targetRotY - curRotY) > 0.08;

      // Negate X so Three.js right-handed +X aligns cleanly with natural downward cursor drag & hover tilt
      mesh.rotation.set(
        THREE.MathUtils.degToRad(-curRotX),
        THREE.MathUtils.degToRad(curRotY),
        0
      );
      const hoverScale = 1 + activeLift * 0.048;
      mesh.scale.set(hoverScale, hoverScale, hoverScale);
      mesh.position.z = activeLift * 0.08;

      activeFrontMat.uniforms.uPointer.value.set(px / 100, py / 100);
      activeFrontMat.uniforms.uTilt.value.set(curRotX, curRotY);

      if (s.finishMode === 20 || s.finishMode === 31) {
        const alt = lenticularAltRef.current;
        if (alt.leftAltTex || alt.rightAltTex) {
          const sweep = computeLenticularSweep(curRotY, 0.5, px / 100);
          const [wL, , wR] = computeLenticularThreePhaseWeights(sweep);
          const stepped = stepLenticularAltState(
            alt.altState,
            wL,
            wR,
            alt.leftAltTex ? alt.leftAltChance : 0,
            alt.rightAltTex ? alt.rightAltChance : 0
          );
          alt.altState = stepped.state;
          if (stepped.leftChanged && alt.leftTex) {
            const nextTex = stepped.state.useLeftAlt && alt.leftAltTex ? alt.leftAltTex : alt.leftTex;
            const nextRect = stepped.state.useLeftAlt && alt.leftAltTex ? alt.leftAltRect : alt.leftRect;
            activeFrontMat.uniforms.uMapLeft.value = nextTex;
            activeFrontMat.uniforms.uArtUvLeft.value.set(...nextRect);
          }
          if (stepped.rightChanged && alt.rightTex) {
            const nextTex = stepped.state.useRightAlt && alt.rightAltTex ? alt.rightAltTex : alt.rightTex;
            const nextRect = stepped.state.useRightAlt && alt.rightAltTex ? alt.rightAltRect : alt.rightRect;
            activeFrontMat.uniforms.uMapRight.value = nextTex;
            activeFrontMat.uniforms.uArtUvRight.value.set(...nextRect);
          }
        }
      }

      const n0 = live?.thermal.nodes[0] ?? {
        x: s.thermalPoint.x / 100,
        y: s.thermalPoint.y / 100,
        heat: s.thermalPoint.heat,
        age: 0,
      };
      const n1 = live?.thermal.nodes[1] ?? { x: 0.5, y: 0.5, heat: 0, age: 0 };
      const n2 = live?.thermal.nodes[2] ?? { x: 0.5, y: 0.5, heat: 0, age: 0 };
      const n3 = live?.thermal.nodes[3] ?? { x: 0.5, y: 0.5, heat: 0, age: 0 };

      activeFrontMat.uniforms.uThermal0.value.set(n0.x, n0.y, n0.heat, n0.age);
      activeFrontMat.uniforms.uThermal1.value.set(n1.x, n1.y, n1.heat, n1.age);
      activeFrontMat.uniforms.uThermal2.value.set(n2.x, n2.y, n2.heat, n2.age);
      activeFrontMat.uniforms.uThermal3.value.set(n3.x, n3.y, n3.heat, n3.age);
      activeFrontMat.uniforms.uThermalPos.value.set(n0.x, n0.y);
      activeFrontMat.uniforms.uHeat.value = s.thermalActive ? 1.0 : n0.heat;
      activeFrontMat.uniforms.uThermalActive.value = s.thermalActive ? 1.0 : 0.0;

      activeFrontMat.uniforms.uTime.value = (nowMs - startMs) * 0.001;
      activeFrontMat.uniforms.uFinishMode.value = s.finishMode;
      activeFrontMat.uniforms.uThemeMode.value = s.themeMode;
      activeFrontMat.uniforms.uUvActive.value = s.uvLightActive ? 1.0 : 0.0;
      activeFrontMat.uniforms.uLightsOff.value = s.lightsOffActive ? 1.0 : 0.0;

      if (s.flipped || Math.abs(curRotY) > 65) {
        ensureBackTexRef.current();
      }
      backMat.uniforms.uTilt.value.set(curRotX, curRotY);
      backMat.uniforms.uLightsOff.value = s.lightsOffActive ? 1.0 : 0.0;

      const [r, g, b] = parseHexToSrgbTuple(resolveRimHex(s.finishId, s.lightsOffActive));
      edgeMat.uniforms.uEdgeColor.value.set(r, g, b);
      edgeMat.uniforms.uLightsOff.value = s.lightsOffActive ? 1.0 : 0.0;
      edgeMat.uniforms.uGlowRim.value = s.finishMode === 15 ? 1.0 : 0.0;

      acetateMesh.visible = s.finishMode === 18 && !s.isBalatro;
      acetateMat.uniforms.uPointer.value.set(px / 100, py / 100);
      acetateMat.uniforms.uTilt.value.set(curRotX, curRotY);
      acetateMat.uniforms.uTime.value = (nowMs - startMs) * 0.001;
      acetateMat.uniforms.uThemeMode.value = s.themeMode;
      acetateMat.uniforms.uLightsOff.value = s.lightsOffActive ? 1.0 : 0.0;

      santaHatMesh.visible = s.finishMode === 24;
      santaHatMat.uniforms.uTilt.value.set(curRotX, curRotY);
      santaHatMat.uniforms.uLightsOff.value = s.lightsOffActive ? 1.0 : 0.0;

      return poseTransitioning;
    }

    const updateSize = () => {
      if (disposed || contextLost) return;
      const s = stateRef.current;
      const stageSize = s.inspectorStageSize;
      const w = Math.max(2, stageSize ? stageSize.width : container.clientWidth);
      const h = Math.max(2, stageSize ? stageSize.height : container.clientHeight);
      const isMobile = detectMobileViewport();
      const budget = resolveCardRenderBudget({
        isMobile,
        highResRequested: s.imageQuality === 'hd',
        isFullscreen: s.imageQuality === 'hd',
        isSoftwareGl: isSoftwareGlRef.current,
      });
      const nativeDpr = Math.min(window.devicePixelRatio || 1, budget.maxDpr);
      if (w === curW && h === curH && nativeDpr === curDpr) return;
      curW = w;
      curH = h;
      curDpr = nativeDpr;
      renderer.setPixelRatio(nativeDpr);
      renderer.setSize(w, h, false);
      syncCameraProjection(w, h);
      // Draw immediately in the same frame so resize never shows a blank backbuffer flash
      syncUniformsAndPose(performance.now());
      renderer.render(scene, camera);
    };
    updateSizeRef.current = updateSize;
    updateSize();

    const ro = new ResizeObserver(() => {
      updateSize();
      requestRender();
    });
    ro.observe(container);

    function drawFrame() {
      if (disposed || contextLost) {
        renderBusy = false;
        return;
      }
      if (typeof document !== 'undefined' && document.hidden) {
        renderBusy = false;
        renderDirty = true;
        return;
      }
      const now = performance.now();
      const poseTransitioning = syncUniformsAndPose(now);
      renderer.render(scene, camera);
      if (readyCardIdRef.current) {
        canvas.style.opacity = '1';
        canvas.dataset.renderedCard = readyCardIdRef.current;
        if (notifiedReadyCardRef.current !== readyCardIdRef.current) {
          notifiedReadyCardRef.current = readyCardIdRef.current;
          readyStateCallbackRef.current?.(true);
        }
      }

      const s = stateRef.current;
      const live = liveRefHolder.current?.current ?? null;
      const hasNodeHeat =
        Boolean(live?.thermal.nodes.some((n) => n.heat > 0.008)) ||
        s.thermalPoint.heat > 0.008;

      const isSwNow = isSoftwareGlRef.current;
      const animActive = isSwNow
        ? poseTransitioning || s.thermalActive || hasNodeHeat
        : poseTransitioning ||
          needsContinuousAnimation(
            s.finishMode,
            s.themeMode,
            s.uvLightActive,
            s.thermalActive || hasNodeHeat,
            s.lightsOffActive
          );

      renderBusy = false;
      if (!disposed && !contextLost && (renderDirty || animActive)) {
        renderDirty = false;
        requestRender();
      }
    }

    function requestRender() {
      if (disposed || contextLost) return;
      if (typeof document !== 'undefined' && document.hidden) {
        renderDirty = true;
        return;
      }
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      rafId = window.requestAnimationFrame(drawFrame);
    }

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      contextLost = true;
      renderBusy = false;
      window.cancelAnimationFrame(rafId);
    };

    const onContextRestored = () => {
      if (disposed) return;
      contextLost = false;
      placeholderTex.needsUpdate = true;
      transparentTex.needsUpdate = true;
      ownedArtTexturesRef.current.forEach((t) => {
        t.needsUpdate = true;
      });
      ownedChromeTexturesRef.current.forEach((t) => {
        t.needsUpdate = true;
      });
      if (backTexRef.current) backTexRef.current.needsUpdate = true;
      if (frontMatRef.current) frontMatRef.current.needsUpdate = true;
      backMat.needsUpdate = true;
      edgeMat.needsUpdate = true;
      acetateMat.needsUpdate = true;
      santaHatTex.needsUpdate = true;
      santaHatMat.needsUpdate = true;
      requestRender();
    };

    const onVisibilityChange = () => {
      if (!disposed && !contextLost && typeof document !== 'undefined' && !document.hidden) {
        lastFrameMs = performance.now();
        requestRender();
      }
    };

    canvas.addEventListener('webglcontextlost', onContextLost, false);
    canvas.addEventListener('webglcontextrestored', onContextRestored, false);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }

    requestRenderRef.current = requestRender;
    readyCallbackRef.current?.(requestRender);
    requestRender();

    return () => {
      disposed = true;
      readyCallbackRef.current?.(null);
      updateSizeRef.current = () => {};
      window.cancelAnimationFrame(rafId);
      canvas.removeEventListener('webglcontextlost', onContextLost, false);
      canvas.removeEventListener('webglcontextrestored', onContextRestored, false);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      ro.disconnect();
      ownedArtTexturesRef.current.forEach((t) => t.dispose());
      ownedArtTexturesRef.current = [];
      ownedChromeTexturesRef.current.forEach((t) => t.dispose());
      ownedChromeTexturesRef.current = [];
      backTexRef.current?.dispose();
      backTexRef.current = null;
      ensureBackTexRef.current = () => {};
      placeholderTex.dispose();
      transparentTex.dispose();
      frontMatRef.current?.dispose();
      backMat.dispose();
      edgeMat.dispose();
      acetateMat.dispose();
      santaHatTex.dispose();
      santaHatMat.dispose();
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {
        // Ignore if context already lost
      }
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
      rendererRef.current = null;
      canvasRef.current = null;
      placeholderTexRef.current = null;
      transparentTexRef.current = null;
      frontMatRef.current = null;
      activeVariantKeyRef.current = '';
      backMatRef.current = null;
      edgeMatRef.current = null;
      acetateMatRef.current = null;
      santaHatMatRef.current = null;
      cardMeshRef.current = null;
      acetateMeshRef.current = null;
      santaHatMeshRef.current = null;
    };
  }, []);

  // Sync beveled geometry & HiDPI overlay/back textures
  useEffect(() => {
    const frontMat = frontMatRef.current;
    const backMat = backMatRef.current;
    const renderer = rendererRef.current;
    const mesh = cardMeshRef.current;
    if (!frontMat || !backMat || !renderer || !mesh) return;

    const isDieCutSlab = finishId === 'die-cut' && card.series !== 'Balatro';
    mesh.geometry = getCardSlabGeometry(isDieCutSlab);
    if (acetateMeshRef.current) {
      acetateMeshRef.current.visible = isDieCutSlab;
    }

    const isSw = isSoftwareGlRef.current;
    const maxAniso = isSw ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy() || 1);
    const configureUiTex = (tex: THREE.Texture) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.generateMipmaps = !isSw;
      tex.minFilter = isSw ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = maxAniso;
      tex.needsUpdate = true;
    };

    const overlayCanvas = getCardOverlayCanvas(card, finishId, serial, {
      uvLightActive,
      lightsOffActive,
    });
    const overlayTex = new THREE.CanvasTexture(overlayCanvas);
    configureUiTex(overlayTex);

    const prevBackTex = backTexRef.current;
    backTexRef.current = null;
    prevBackTex?.dispose();
    if (placeholderTexRef.current) {
      backMat.uniforms.uBackMap.value = placeholderTexRef.current;
    }

    let backPrepared = false;
    const ensureBackTexture = () => {
      if (backPrepared) return;
      backPrepared = true;
      const backCanvas = getCardBackCanvas(card, finishId, serial, pulledAt);
      const backTex = new THREE.CanvasTexture(backCanvas);
      configureUiTex(backTex);
      backTexRef.current = backTex;
      backMat.uniforms.uBackMap.value = backTex;
    };
    ensureBackTexRef.current = ensureBackTexture;
    if (stateRef.current.flipped || Math.abs(stateRef.current.tiltY) > 65) {
      ensureBackTexture();
    }

    const createdChrome: THREE.Texture[] = [overlayTex];
    frontMat.uniforms.uOverlayMap.value = overlayTex;
    frontMat.uniforms.uHasOverlay.value = 1.0;

    if (finishId === 'thermochromic' && !card.visualOnly && card.thermalSecret) {
      const secretTex = new THREE.CanvasTexture(getThermalSecretCanvas(card));
      configureUiTex(secretTex);
      createdChrome.push(secretTex);
      frontMat.uniforms.uSecretMap.value = secretTex;
      frontMat.uniforms.uHasSecret.value = 1.0;
    } else if (finishId === 'blacklight-uv') {
      const uvTex = new THREE.CanvasTexture(getUvSecretCanvas(card));
      configureUiTex(uvTex);
      createdChrome.push(uvTex);
      frontMat.uniforms.uSecretMap.value = uvTex;
      frontMat.uniforms.uHasSecret.value = 1.0;
    } else if (finishId === 'lenticular' && card.customShaderTheme === 'imperial-gold') {
      const filigreeTex = new THREE.CanvasTexture(getImperialFiligreeCanvas());
      filigreeTex.colorSpace = THREE.NoColorSpace;
      filigreeTex.wrapS = THREE.ClampToEdgeWrapping;
      filigreeTex.wrapT = THREE.ClampToEdgeWrapping;
      filigreeTex.generateMipmaps = !isSw;
      filigreeTex.minFilter = isSw ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
      filigreeTex.magFilter = THREE.LinearFilter;
      filigreeTex.anisotropy = maxAniso;
      filigreeTex.needsUpdate = true;
      createdChrome.push(filigreeTex);
      frontMat.uniforms.uSecretMap.value = filigreeTex;
      frontMat.uniforms.uHasSecret.value = 1.0;
    } else if (finishId === 'terciopelo-vampirico') {
      const vampTex = new THREE.CanvasTexture(getVampiricFiligreeCanvas());
      vampTex.colorSpace = THREE.NoColorSpace;
      vampTex.wrapS = THREE.ClampToEdgeWrapping;
      vampTex.wrapT = THREE.ClampToEdgeWrapping;
      vampTex.generateMipmaps = !isSw;
      vampTex.minFilter = isSw ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
      vampTex.magFilter = THREE.LinearFilter;
      vampTex.anisotropy = maxAniso;
      vampTex.needsUpdate = true;
      createdChrome.push(vampTex);
      frontMat.uniforms.uSecretMap.value = vampTex;
      frontMat.uniforms.uHasSecret.value = 1.0;
    } else if (transparentTexRef.current) {
      frontMat.uniforms.uSecretMap.value = transparentTexRef.current;
      frontMat.uniforms.uHasSecret.value = 0.0;
    }

    const prevChrome = ownedChromeTexturesRef.current;
    ownedChromeTexturesRef.current = createdChrome;
    prevChrome.forEach((t) => t.dispose());

    requestRenderRef.current();
  }, [card, finishId, serial, pulledAt, uvLightActive, lightsOffActive]);

  const loadedArtSpecRef = useRef<string>('');

  // Sync card artwork with two-tier loading (fast w=680 preview default; instant preview + live HD upgrade in 360° Inspector)
  useEffect(() => {
    const frontMat = frontMatRef.current;
    const backMat = backMatRef.current;
    const edgeMat = edgeMatRef.current;
    const renderer = rendererRef.current;
    if (!frontMat || !renderer) return;
    let cancelled = false;

    const releaseArt = () => {
      ownedArtTexturesRef.current.forEach((t) => t.dispose());
      ownedArtTexturesRef.current = [];
    };

    const isSw = isSoftwareGlRef.current;
    const maxAniso = isSw ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy() || 1);
    const isMobile = detectMobileViewport();
    const budget = resolveCardRenderBudget({
      isMobile,
      highResRequested: imageQuality === 'hd',
      isFullscreen: imageQuality === 'hd',
      isSoftwareGl: isSw,
    });
    const effectiveQuality = budget.imageQuality;
    const maxTexDim = Math.min(
      budget.maxTextureDim,
      renderer.capabilities.maxTextureSize || budget.maxTextureDim
    );

    const configureTexture = (tex: THREE.Texture) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.generateMipmaps = !isSw;
      tex.minFilter = isSw ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = maxAniso;
      tex.needsUpdate = true;
    };

    if (card.imageUrl) {
      const phaseUrls =
        finishId === 'lenticular' || finishId === 'terciopelo-vampirico'
          ? card.lenticularPhaseUrls
          : undefined;
      const leftPhaseUrl = phaseUrls?.left || undefined;
      const rightPhaseUrl = phaseUrls?.right || undefined;
      const leftAltUrl = phaseUrls?.leftAlt || undefined;
      const rightAltUrl = phaseUrls?.rightAlt || undefined;
      const leftAltChance = phaseUrls?.leftAltChance ?? 0;
      const rightAltChance = phaseUrls?.rightAltChance ?? 0;
      const artSpec = `${card.id}|${card.imageUrl}|${leftPhaseUrl ?? ''}|${rightPhaseUrl ?? ''}|${leftAltUrl ?? ''}|${rightAltUrl ?? ''}|${effectiveQuality}`;
      if (loadedArtSpecRef.current === artSpec && ownedArtTexturesRef.current.length > 0) {
        return;
      }

      const cardChanged = readyCardIdRef.current !== card.id;
      if (cardChanged) {
        readyCardIdRef.current = '';
        notifiedReadyCardRef.current = '';
        readyStateCallbackRef.current?.(false);
        if (canvasRef.current) {
          canvasRef.current.style.opacity = '0';
          canvasRef.current.dataset.renderedCard = '';
        }
        frontMat.uniforms.uHasAlphaMask.value = 0;
        if (backMat) backMat.uniforms.uHasAlphaMask.value = 0;
        if (edgeMat) edgeMat.uniforms.uHasAlphaMask.value = 0;
        if (placeholderTexRef.current) {
          frontMat.uniforms.uMap.value = placeholderTexRef.current;
          frontMat.uniforms.uMapLeft.value = placeholderTexRef.current;
          frontMat.uniforms.uMapRight.value = placeholderTexRef.current;
          if (backMat) backMat.uniforms.uMap.value = placeholderTexRef.current;
          if (edgeMat) edgeMat.uniforms.uMap.value = placeholderTexRef.current;
        }
      }

      const cancels: Array<() => void> = [];
      const activeBatchTextures = new Set<THREE.Texture>();
      let centerRect: [number, number, number, number] = [1, 1, 0, 0];
      let mainTex: THREE.Texture | null = null;
      let mainTexW = 512;
      let mainTexH = 716;
      let leftTex: THREE.Texture | null = null;
      let leftRect: [number, number, number, number] = [1, 1, 0, 0];
      let leftAltTex: THREE.Texture | null = null;
      let leftAltRect: [number, number, number, number] = [1, 1, 0, 0];
      let rightTex: THREE.Texture | null = null;
      let rightRect: [number, number, number, number] = [1, 1, 0, 0];
      let rightAltTex: THREE.Texture | null = null;
      let rightAltRect: [number, number, number, number] = [1, 1, 0, 0];
      let altState = createLenticularAltState(
        leftAltUrl ? leftAltChance : 0,
        rightAltUrl ? rightAltChance : 0
      );

      const commitBatch = () => {
        if (cancelled || !mainTex) return;
        const nextList = [mainTex, leftTex, leftAltTex, rightTex, rightAltTex].filter(
          (t): t is THREE.Texture => Boolean(t)
        );
        ownedArtTexturesRef.current.forEach((t) => {
          if (!activeBatchTextures.has(t)) t.dispose();
        });
        ownedArtTexturesRef.current = nextList;
        loadedArtSpecRef.current = artSpec;

        const useAlphaMask = card.series === 'Balatro' ? 1.0 : 0.0;
        frontMat.uniforms.uMap.value = mainTex;
        frontMat.uniforms.uTexelSize.value.set(1 / mainTexW, 1 / mainTexH);
        frontMat.uniforms.uArtUv.value.set(...centerRect);
        frontMat.uniforms.uHasAlphaMask.value = useAlphaMask;

        if (backMat) {
          backMat.uniforms.uMap.value = mainTex;
          backMat.uniforms.uTexelSize.value.set(1 / mainTexW, 1 / mainTexH);
          backMat.uniforms.uArtUv.value.set(...centerRect);
          backMat.uniforms.uHasAlphaMask.value = useAlphaMask;
        }
        if (edgeMat) {
          edgeMat.uniforms.uMap.value = mainTex;
          edgeMat.uniforms.uArtUv.value.set(...centerRect);
          edgeMat.uniforms.uHasAlphaMask.value = useAlphaMask;
        }

        const activeLeftTex = altState.useLeftAlt && leftAltTex ? leftAltTex : leftTex;
        const activeLeftRect = altState.useLeftAlt && leftAltTex ? leftAltRect : leftRect;
        if (activeLeftTex) {
          frontMat.uniforms.uMapLeft.value = activeLeftTex;
          frontMat.uniforms.uArtUvLeft.value.set(...activeLeftRect);
        } else {
          frontMat.uniforms.uMapLeft.value = mainTex;
          frontMat.uniforms.uArtUvLeft.value.set(...centerRect);
        }

        const activeRightTex = altState.useRightAlt && rightAltTex ? rightAltTex : rightTex;
        const activeRightRect = altState.useRightAlt && rightAltTex ? rightAltRect : rightRect;
        if (activeRightTex) {
          frontMat.uniforms.uMapRight.value = activeRightTex;
          frontMat.uniforms.uArtUvRight.value.set(...activeRightRect);
        } else {
          frontMat.uniforms.uMapRight.value = mainTex;
          frontMat.uniforms.uArtUvRight.value.set(...centerRect);
        }

        lenticularAltRef.current = {
          leftTex,
          leftRect,
          leftAltTex,
          leftAltRect,
          leftAltChance,
          rightTex,
          rightRect,
          rightAltTex,
          rightAltRect,
          rightAltChance,
          altState,
        };

        frontMat.uniforms.uHasPhaseMaps.value = activeLeftTex || activeRightTex ? 1.0 : 0.0;
        readyCardIdRef.current = card.id;
        requestRenderRef.current();
      };

      cancels.push(
        loadCardImage(
          card.imageUrl,
          (img) => {
            if (cancelled) return;
            const texSource = prepareCardTextureSource(img, maxTexDim);
            mainTexW =
              texSource instanceof HTMLCanvasElement ? texSource.width : img.naturalWidth || 512;
            mainTexH =
              texSource instanceof HTMLCanvasElement ? texSource.height : img.naturalHeight || 716;

            const tex = new THREE.Texture(texSource);
            configureTexture(tex);
            activeBatchTextures.add(tex);
            mainTex = tex;

            centerRect =
              img.naturalWidth && img.naturalHeight
                ? computeCoverUvRect(
                    img.naturalWidth,
                    img.naturalHeight,
                    card.imagePosition,
                    card.imageScale ?? 1
                  )
                : [1, 1, 0, 0];

            commitBatch();
          },
          () => {
            if (!cancelled) {
              readyStateCallbackRef.current?.(true);
            }
          },
          effectiveQuality
        )
      );

      if (leftPhaseUrl) {
        cancels.push(
          loadCardImage(
            leftPhaseUrl,
            (lImg) => {
              if (cancelled) return;
              const lSource = prepareCardTextureSource(lImg, maxTexDim);
              const lTex = new THREE.Texture(lSource);
              configureTexture(lTex);
              activeBatchTextures.add(lTex);
              leftTex = lTex;
              leftRect =
                lImg.naturalWidth && lImg.naturalHeight
                  ? computeCoverUvRect(
                      lImg.naturalWidth,
                      lImg.naturalHeight,
                      phaseUrls?.leftPosition ?? card.imagePosition,
                      phaseUrls?.leftScale ?? card.imageScale ?? 1
                    )
                  : [1, 1, 0, 0];
              if (!rightPhaseUrl || rightPhaseUrl === leftPhaseUrl) {
                rightTex = lTex;
                rightRect =
                  lImg.naturalWidth && lImg.naturalHeight
                    ? computeCoverUvRect(
                        lImg.naturalWidth,
                        lImg.naturalHeight,
                        phaseUrls?.rightPosition ?? phaseUrls?.leftPosition ?? card.imagePosition,
                        phaseUrls?.rightScale ?? phaseUrls?.leftScale ?? card.imageScale ?? 1
                      )
                    : [1, 1, 0, 0];
              }
              commitBatch();
            },
            undefined,
            effectiveQuality
          )
        );
      }

      if (rightPhaseUrl && rightPhaseUrl !== leftPhaseUrl) {
        cancels.push(
          loadCardImage(
            rightPhaseUrl,
            (rImg) => {
              if (cancelled) return;
              const rSource = prepareCardTextureSource(rImg, maxTexDim);
              const rTex = new THREE.Texture(rSource);
              configureTexture(rTex);
              activeBatchTextures.add(rTex);
              rightTex = rTex;
              rightRect =
                rImg.naturalWidth && rImg.naturalHeight
                  ? computeCoverUvRect(
                      rImg.naturalWidth,
                      rImg.naturalHeight,
                      phaseUrls?.rightPosition ?? card.imagePosition,
                      phaseUrls?.rightScale ?? card.imageScale ?? 1
                    )
                  : [1, 1, 0, 0];
              if (!leftPhaseUrl) {
                leftTex = rTex;
                leftRect = rightRect;
              }
              commitBatch();
            },
            undefined,
            effectiveQuality
          )
        );
      }

      if (leftAltUrl) {
        cancels.push(
          loadCardImage(
            leftAltUrl,
            (laImg) => {
              if (cancelled) return;
              const laSource = prepareCardTextureSource(laImg, maxTexDim);
              const laTex = new THREE.Texture(laSource);
              configureTexture(laTex);
              activeBatchTextures.add(laTex);
              leftAltTex = laTex;
              leftAltRect =
                laImg.naturalWidth && laImg.naturalHeight
                  ? computeCoverUvRect(
                      laImg.naturalWidth,
                      laImg.naturalHeight,
                      phaseUrls?.leftAltPosition ?? phaseUrls?.leftPosition ?? card.imagePosition,
                      phaseUrls?.leftAltScale ?? phaseUrls?.leftScale ?? card.imageScale ?? 1
                    )
                  : [1, 1, 0, 0];
              commitBatch();
            },
            undefined,
            effectiveQuality
          )
        );
      }

      if (rightAltUrl) {
        cancels.push(
          loadCardImage(
            rightAltUrl,
            (raImg) => {
              if (cancelled) return;
              const raSource = prepareCardTextureSource(raImg, maxTexDim);
              const raTex = new THREE.Texture(raSource);
              configureTexture(raTex);
              activeBatchTextures.add(raTex);
              rightAltTex = raTex;
              rightAltRect =
                raImg.naturalWidth && raImg.naturalHeight
                  ? computeCoverUvRect(
                      raImg.naturalWidth,
                      raImg.naturalHeight,
                      phaseUrls?.rightAltPosition ?? phaseUrls?.rightPosition ?? card.imagePosition,
                      phaseUrls?.rightAltScale ?? phaseUrls?.rightScale ?? card.imageScale ?? 1
                    )
                  : [1, 1, 0, 0];
              commitBatch();
            },
            undefined,
            effectiveQuality
          )
        );
      }

      return () => {
        cancelled = true;
        cancels.forEach((fn) => fn());
        activeBatchTextures.forEach((t) => {
          if (!ownedArtTexturesRef.current.includes(t)) {
            t.dispose();
          }
        });
      };
    } else {
      loadedArtSpecRef.current = '';
      lenticularAltRef.current = {
        leftTex: null,
        leftRect: [1, 1, 0, 0],
        leftAltTex: null,
        leftAltRect: [1, 1, 0, 0],
        leftAltChance: 0,
        rightTex: null,
        rightRect: [1, 1, 0, 0],
        rightAltTex: null,
        rightAltRect: [1, 1, 0, 0],
        rightAltChance: 0,
        altState: { useLeftAlt: false, useRightAlt: false, sawLeft: false, sawRight: false },
      };
      releaseArt();
      const maxVecWForGpu = Math.floor(maxTexDim * (512 / 716));
      const vecW = Math.max(
        512,
        effectiveQuality === 'hd' ? Math.min(1792, maxVecWForGpu) : Math.min(640, maxVecWForGpu)
      );
      const vecH = Math.round(vecW * (716 / 512));
      const centerCanvas = renderCardBaseCanvas(card, finishId, 0, lightsOffActive, vecW, vecH);
      const centerTex = new THREE.CanvasTexture(centerCanvas);
      configureTexture(centerTex);

      const created: THREE.Texture[] = [centerTex];
      frontMat.uniforms.uMap.value = centerTex;
      frontMat.uniforms.uTexelSize.value.set(1 / centerCanvas.width, 1 / centerCanvas.height);
      frontMat.uniforms.uArtUv.value.set(1, 1, 0, 0);
      frontMat.uniforms.uArtUvLeft.value.set(1, 1, 0, 0);
      frontMat.uniforms.uArtUvRight.value.set(1, 1, 0, 0);
      frontMat.uniforms.uHasAlphaMask.value = 0.0;
      if (backMat) backMat.uniforms.uHasAlphaMask.value = 0.0;
      if (edgeMat) edgeMat.uniforms.uHasAlphaMask.value = 0.0;

      if (finishId === 'lenticular') {
        const leftTex = new THREE.CanvasTexture(
          renderCardBaseCanvas(card, finishId, -1, lightsOffActive, vecW, vecH)
        );
        const rightTex = new THREE.CanvasTexture(
          renderCardBaseCanvas(card, finishId, 1, lightsOffActive, vecW, vecH)
        );
        configureTexture(leftTex);
        configureTexture(rightTex);
        created.push(leftTex, rightTex);
        frontMat.uniforms.uMapLeft.value = leftTex;
        frontMat.uniforms.uMapRight.value = rightTex;
        frontMat.uniforms.uHasPhaseMaps.value = 1.0;
      } else {
        frontMat.uniforms.uMapLeft.value = centerTex;
        frontMat.uniforms.uMapRight.value = centerTex;
        frontMat.uniforms.uHasPhaseMaps.value = 0.0;
      }

      ownedArtTexturesRef.current = created;
      readyCardIdRef.current = card.id;
      requestRenderRef.current();
    }

    return () => {
      cancelled = true;
    };
  }, [card, finishId, lightsOffActive, imageQuality, performanceMode, artRetryEpoch]);

  useEffect(() => {
    return subscribeImageRetry(() => {
      if (card.imageUrl && readyCardIdRef.current !== card.id) {
        loadedArtSpecRef.current = '';
        setArtRetryEpoch((n) => n + 1);
      }
    });
  }, [card.id, card.imageUrl]);

  useEffect(() => {
    updateSizeRef.current();
    requestRenderRef.current();
  }, [inspectorStageSize?.width, inspectorStageSize?.height, baseCardHeight, imageQuality, performanceMode]);

  useEffect(() => {
    requestRenderRef.current();
  }, [
    finishId,
    pointerX,
    pointerY,
    tiltX,
    tiltY,
    flipped,
    zoom,
    panOffset.x,
    panOffset.y,
    uvLightActive,
    lightsOffActive,
    thermalPoint.x,
    thermalPoint.y,
    thermalPoint.heat,
    thermalActive,
  ]);

  const wrapperStyle = inspectorStageSize
    ? {
        width: `${inspectorStageSize.width}px`,
        height: `${inspectorStageSize.height}px`,
      }
    : {
        width: `${BLEED_FACTOR * 100}%`,
        height: `${BLEED_FACTOR * 100}%`,
      };

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-20"
      style={wrapperStyle}
    />
  );
}
