import * as THREE from 'three';
import { FINISH_MAP } from '../data/finishes';
import type { CardDefinition, FinishId } from '../types/cards';
import {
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
  getCardSlabGeometry,
  getDieCutAcetateGeometry,
  getSantaHatGeometry,
  parseHexToSrgbTuple,
} from './card3dGeometry';
import {
  computeCoverUvRect,
  loadCardImage,
  prepareCardTextureSource,
  renderCardBaseCanvas,
  type CardImageQuality,
} from './cardCanvasTexture';
import {
  getCardBackCanvas,
  getCardOverlayCanvas,
  getImperialFiligreeCanvas,
  getSantaHatCanvas,
  getThermalSecretCanvas,
  getUvSecretCanvas,
  getVampiricFiligreeCanvas,
} from './cardOverlayCanvas';
import {
  CARD_ACETATE_FRAGMENT_SHADER,
  CARD_ACETATE_VERTEX_SHADER,
  CARD_VERTEX_SHADER,
  detectSoftwareGl,
  getCardFragmentShaderForFinish,
  getCardShaderVariantKey,
} from './cardShaderProgram';
import {
  FINISH_SHADER_INDEX,
  THEME_SHADER_INDEX,
  type ThermalNode,
} from './shaderMath';
import {
  detectHardwareAcceleration,
  isHardwareAccelerationResolved,
  seedHardwareAccelerationFromContext,
} from './hardwareAcceleration';

export interface PreviewRenderParams {
  card: CardDefinition;
  finishId: FinishId;
  serial?: number;
  pulledAt?: string;
  flipped?: boolean;
  activeLift?: number;
  pointerX: number; // 0..100
  pointerY: number; // 0..100
  tiltX: number;
  tiltY: number;
  uvLightActive?: boolean;
  lightsOffActive?: boolean;
  thermalPoint?: { x: number; y: number; heat: number };
  thermalNodes?: ThermalNode[];
  thermalActive?: boolean;
  timeSec?: number;
  resolutionScale?: number;
  imageQuality?: CardImageQuality;
}

// Fast bleed-scaled offscreen dimensions (1.42x bleed frustum -> ~338x472 and ~676x944 card pixels)
const SOFTWARE_PREVIEW_W = 360;
const SOFTWARE_PREVIEW_H = 502;
const BASE_PREVIEW_W = 480;
const BASE_PREVIEW_H = 670;
const HIGHRES_PREVIEW_W = 960;
const HIGHRES_PREVIEW_H = 1340;
const MAX_TEX_CACHE = 48;
const MAX_CHROME_TEX_CACHE = 72;
const MAX_SNAPSHOT_CACHE = 96;

function touchLru<K, V>(map: Map<K, V>, key: K, value: V): V {
  map.delete(key);
  map.set(key, value);
  return value;
}

function pruneQueueInPlace<T extends { cancelled: boolean }>(queue: T[]) {
  if (queue.length === 0) return;
  let write = 0;
  for (let read = 0; read < queue.length; read++) {
    if (!queue[read].cancelled) {
      queue[write++] = queue[read];
    }
  }
  queue.length = write;
}

interface TextureBundle {
  map: THREE.Texture;
  left?: THREE.Texture;
  right?: THREE.Texture;
  texelW: number;
  texelH: number;
  leftTexelW?: number;
  leftTexelH?: number;
  rightTexelW?: number;
  rightTexelH?: number;
  hasPhases: boolean;
}

function resolveRimHex(finishId: FinishId, lightsOff: boolean): string {
  if (finishId === 'oro-macizo') return '#FFD700';
  if (finishId === 'bajo-cero') return '#7DD3FC';
  if (finishId === 'nevada') return '#E0F2FE';
  if (finishId === 'navidena') return '#E11D48';
  if (finishId === 'fuegos-artificiales') return '#F59E0B';
  if (finishId === 'tallado-madera') return '#8B5A2B';
  if (finishId === 'corazones') return '#FB7185';
  if (finishId === 'lazo-carmesi') return '#E11D48';
  if (finishId === 'petalo-sakura') return '#F9A8D4';
  if (finishId === 'constelacion-duo') return '#38BDF8';
  if (finishId === 'terciopelo-vampirico') return '#FF4FA3';
  if (finishId === 'metallic-foil') return '#D97706';
  if (finishId === 'starlight') return '#EAB308';
  if (finishId === 'glow-in-dark' && lightsOff) return '#10B981';
  return FINISH_MAP[finishId].edgeColor;
}

class SharedCardShaderEngine {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private frontMat: THREE.ShaderMaterial | null = null;
  private frontMatCache = new Map<string, THREE.ShaderMaterial>();
  private backMat: THREE.ShaderMaterial | null = null;
  private edgeMat: THREE.ShaderMaterial | null = null;
  private acetateMat: THREE.ShaderMaterial | null = null;
  private santaHatMat: THREE.ShaderMaterial | null = null;
  private mesh: THREE.Mesh | null = null;
  private acetateMesh: THREE.Mesh | null = null;
  private santaHatMesh: THREE.Mesh | null = null;
  private santaHatTex: THREE.Texture | null = null;
  private placeholderTex: THREE.DataTexture | null = null;
  private transparentTex: THREE.DataTexture | null = null;
  private textureCache = new Map<string, TextureBundle>();
  private chromeTexCache = new Map<string, THREE.Texture>();
  private snapshotCache = new Map<string, HTMLCanvasElement>();
  private coldRenderQueue: Array<{
    cancelled: boolean;
    finishMode: number;
    themeMode: number;
    run: () => void;
    onFail?: () => void;
  }> = [];
  private deferredInitQueue: Array<{ cancelled: boolean; run: () => void; onFail?: () => void }> = [];
  private deferredInitScheduled = false;
  private firstPaintIdleReady = false;
  private coldDrainScheduled = false;
  private warmedShaderKeys = new Set<string>();
  private shaderWarmupPromises = new Map<string, Promise<void>>();
  private contextLost = false;
  private contextRestoredListeners = new Set<() => void>();
  private isSoftwareGl(): boolean {
    return detectSoftwareGl();
  }
  private curW = BASE_PREVIEW_W;
  private curH = BASE_PREVIEW_H;
  private failed = false;

  public subscribeContextRestored(listener: () => void): () => void {
    this.contextRestoredListeners.add(listener);
    return () => {
      this.contextRestoredListeners.delete(listener);
    };
  }

  private handleContextLost() {
    this.contextLost = true;
    this.warmedShaderKeys.clear();
    this.shaderWarmupPromises.clear();
    while (this.coldRenderQueue.length > 0) {
      const next = this.coldRenderQueue.shift()!;
      if (!next.cancelled) next.onFail?.();
    }
    while (this.deferredInitQueue.length > 0) {
      const next = this.deferredInitQueue.shift()!;
      if (!next.cancelled) next.onFail?.();
    }
  }

  private handleContextRestored() {
    this.contextLost = false;
    this.warmedShaderKeys.clear();
    this.shaderWarmupPromises.clear();
    if (this.placeholderTex) this.placeholderTex.needsUpdate = true;
    if (this.transparentTex) this.transparentTex.needsUpdate = true;
    this.textureCache.forEach((bundle) => {
      bundle.map.needsUpdate = true;
      if (bundle.left) bundle.left.needsUpdate = true;
      if (bundle.right) bundle.right.needsUpdate = true;
    });
    this.chromeTexCache.forEach((tex) => {
      tex.needsUpdate = true;
    });
    this.frontMatCache.forEach((mat) => {
      mat.needsUpdate = true;
    });
    if (this.backMat) this.backMat.needsUpdate = true;
    if (this.edgeMat) this.edgeMat.needsUpdate = true;
    if (this.acetateMat) this.acetateMat.needsUpdate = true;
    if (this.santaHatTex) this.santaHatTex.needsUpdate = true;
    if (this.santaHatMat) this.santaHatMat.needsUpdate = true;
    this.contextRestoredListeners.forEach((listener) => listener());
  }

  private ensureAcetateResources(): THREE.Mesh | null {
    if (this.acetateMesh && this.acetateMat) return this.acetateMesh;
    if (!this.mesh) return null;
    const acetateMat = new THREE.ShaderMaterial({
      uniforms: {
        uPointer: { value: new THREE.Vector2(0.5, 0.5) },
        uTilt: { value: new THREE.Vector2(0, 0) },
        uTime: { value: 0 },
        uThemeMode: { value: 0 },
        uLightsOff: { value: 0 },
      },
      vertexShader: CARD_ACETATE_VERTEX_SHADER,
      fragmentShader: CARD_ACETATE_FRAGMENT_SHADER,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const acetateMesh = new THREE.Mesh(getDieCutAcetateGeometry(), acetateMat);
    acetateMesh.renderOrder = 2;
    acetateMesh.visible = false;
    this.mesh.add(acetateMesh);
    this.acetateMat = acetateMat;
    this.acetateMesh = acetateMesh;
    return acetateMesh;
  }

  private ensureSantaHatResources(): THREE.Mesh | null {
    if (this.santaHatMesh && this.santaHatMat) return this.santaHatMesh;
    if (!this.mesh) return null;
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
    const santaHatMesh = new THREE.Mesh(getSantaHatGeometry(), santaHatMat);
    santaHatMesh.position.set(CARD_WORLD_W * 0.015, CARD_WORLD_H * 0.5 + 0.135, 0.021);
    santaHatMesh.renderOrder = 3;
    santaHatMesh.visible = false;
    this.mesh.add(santaHatMesh);
    this.santaHatTex = santaHatTex;
    this.santaHatMat = santaHatMat;
    this.santaHatMesh = santaHatMesh;
    return santaHatMesh;
  }

  private getOrCreateFrontMat(
    finishMode: number,
    themeMode: number
  ): { key: string; mat: THREE.ShaderMaterial } {
    const key = getCardShaderVariantKey(finishMode, themeMode);
    const existing = this.frontMatCache.get(key);
    if (existing) {
      return { key, mat: existing };
    }
    const placeholderTex = this.placeholderTex!;
    const transparentTex = this.transparentTex!;
    const mat = new THREE.ShaderMaterial({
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
        uFinishMode: { value: finishMode },
        uThemeMode: { value: themeMode },
        uUvActive: { value: 0 },
        uLightsOff: { value: 0 },
        uHasPhaseMaps: { value: 0 },
        uHasAlphaMask: { value: 0 },
        uArtUv: { value: new THREE.Vector4(1, 1, 0, 0) },
        uArtUvLeft: { value: new THREE.Vector4(1, 1, 0, 0) },
        uArtUvRight: { value: new THREE.Vector4(1, 1, 0, 0) },
      },
      vertexShader: CARD_VERTEX_SHADER,
      fragmentShader: getCardFragmentShaderForFinish(finishMode, themeMode),
      side: THREE.FrontSide,
    });
    this.frontMatCache.set(key, mat);
    return { key, mat };
  }

  private ensureInitialized(): boolean {
    if (this.failed) return false;
    if (
      this.renderer &&
      this.scene &&
      this.camera &&
      this.backMat &&
      this.edgeMat &&
      this.mesh
    ) {
      if (this.renderer.getContext().isContextLost()) {
        this.handleContextLost();
        return false;
      }
      return !this.contextLost;
    }

    try {
      const hwStatus = detectHardwareAcceleration();
      if (!hwStatus.accelerated) {
        this.failed = true;
        return false;
      }
      const renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: false,
        powerPreference: 'default',
      });
      seedHardwareAccelerationFromContext(renderer.getContext());
      const resolvedSw = this.isSoftwareGl();
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(1);
      const initW = resolvedSw ? SOFTWARE_PREVIEW_W : BASE_PREVIEW_W;
      const initH = resolvedSw ? SOFTWARE_PREVIEW_H : BASE_PREVIEW_H;
      renderer.setSize(initW, initH, false);
      this.curW = initW;
      this.curH = initH;

      const placeholderTex = new THREE.DataTexture(new Uint8Array([20, 20, 22, 255]), 1, 1);
      placeholderTex.needsUpdate = true;

      const transparentTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
      transparentTex.needsUpdate = true;

      this.placeholderTex = placeholderTex;
      this.transparentTex = transparentTex;

      const { mat: initialFrontMat } = this.getOrCreateFrontMat(0, 0);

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

      const edgeMat = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: placeholderTex },
          uArtUv: { value: new THREE.Vector4(1, 1, 0, 0) },
          uHasAlphaMask: { value: 0 },
          uEdgeColor: { value: new THREE.Vector3(0.8, 0.82, 0.85) },
          uLightsOff: { value: 0 },
          uGlowRim: { value: 0 },
        },
        vertexShader: CARD_EDGE_VERTEX_SHADER,
        fragmentShader: CARD_EDGE_FRAGMENT_SHADER,
        side: THREE.DoubleSide,
      });

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, CARD_ASPECT, 0.1, 30);
      camera.position.set(0, 0, CARD_CAMERA_Z);
      camera.lookAt(0, 0, 0);

      const mesh = new THREE.Mesh(getCardSlabGeometry(false), [initialFrontMat, backMat, edgeMat]);
      mesh.rotation.order = 'XYZ';

      scene.add(mesh);

      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;
      this.frontMat = initialFrontMat;
      this.backMat = backMat;
      this.edgeMat = edgeMat;
      this.mesh = mesh;
      this.firstPaintIdleReady = true;

      renderer.domElement.addEventListener(
        'webglcontextlost',
        (ev) => {
          ev.preventDefault();
          this.handleContextLost();
        },
        false
      );
      renderer.domElement.addEventListener(
        'webglcontextrestored',
        () => {
          this.handleContextRestored();
        },
        false
      );
      return true;
    } catch {
      this.failed = true;
      return false;
    }
  }

  private scheduleDeferredInit(job: { cancelled: boolean; run: () => void; onFail?: () => void }) {
    if (this.deferredInitQueue.length > 16) {
      pruneQueueInPlace(this.deferredInitQueue);
    }
    this.deferredInitQueue.push(job);
    if (this.deferredInitScheduled || typeof window === 'undefined') return;
    this.deferredInitScheduled = true;

    const flush = () => {
      this.deferredInitScheduled = false;
      this.firstPaintIdleReady = true;
      const pending = this.deferredInitQueue.splice(0, this.deferredInitQueue.length);
      if (!pending.some((item) => !item.cancelled)) return;
      if (!this.ensureInitialized()) {
        pending.forEach((item) => {
          if (!item.cancelled) item.onFail?.();
        });
        return;
      }
      pending.forEach((item) => {
        if (!item.cancelled) item.run();
      });
    };

    const scheduleIdle = () => {
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(flush, { timeout: 650 });
      } else {
        window.setTimeout(flush, 80);
      }
    };

    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(scheduleIdle);
      });
    } else {
      window.setTimeout(flush, 60);
    }
  }

  private scheduleColdDrainNextFrame() {
    if (this.coldDrainScheduled || this.coldRenderQueue.length === 0) return;
    this.coldDrainScheduled = true;
    const raf =
      typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function'
        ? window.requestAnimationFrame.bind(window)
        : (cb: FrameRequestCallback) => setTimeout(() => cb(performance.now()), 0);
    raf(() => {
      this.coldDrainScheduled = false;
      this.drainColdRenderQueue();
    });
  }

  private ensureShadersWarmed(
    finishMode: number,
    themeMode: number,
    onReady: () => void
  ): boolean {
    if (
      !this.renderer ||
      !this.scene ||
      !this.camera ||
      !this.mesh ||
      !this.backMat ||
      !this.edgeMat ||
      this.contextLost
    ) {
      return false;
    }
    const { key, mat } = this.getOrCreateFrontMat(finishMode, themeMode);
    if (this.warmedShaderKeys.has(key)) return true;
    let warmupPromise = this.shaderWarmupPromises.get(key);
    if (!warmupPromise) {
      const renderer = this.renderer;
      const scene = this.scene;
      const camera = this.camera;
      if (typeof renderer.compileAsync === 'function') {
        this.frontMat = mat;
        this.mesh.material = [mat, this.backMat, this.edgeMat];
        warmupPromise = renderer
          .compileAsync(scene, camera)
          .then(() => {
            this.warmedShaderKeys.add(key);
            this.shaderWarmupPromises.delete(key);
          })
          .catch(() => {
            this.warmedShaderKeys.add(key);
            this.shaderWarmupPromises.delete(key);
          });
        this.shaderWarmupPromises.set(key, warmupPromise);
      } else {
        this.warmedShaderKeys.add(key);
        return true;
      }
    }
    void warmupPromise.then(() => {
      if (!this.contextLost) onReady();
    });
    return false;
  }

  private scheduleColdRender(job: {
    cancelled: boolean;
    finishMode: number;
    themeMode: number;
    run: () => void;
    onFail?: () => void;
  }) {
    if (this.coldRenderQueue.length > 24) {
      pruneQueueInPlace(this.coldRenderQueue);
    }
    this.coldRenderQueue.push(job);
    this.scheduleColdDrainNextFrame();
  }

  private drainColdRenderQueue() {
    if (this.contextLost) return;
    pruneQueueInPlace(this.coldRenderQueue);
    if (this.coldRenderQueue.length === 0) return;
    const head = this.coldRenderQueue[0];
    if (
      !this.ensureShadersWarmed(head.finishMode, head.themeMode, () => {
        this.scheduleColdDrainNextFrame();
      })
    ) {
      return;
    }
    const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let executed = 0;
    while (this.coldRenderQueue.length > 0) {
      if (this.contextLost) break;
      const peek = this.coldRenderQueue[0];
      if (peek.cancelled) {
        this.coldRenderQueue.shift();
        continue;
      }
      const nextKey = getCardShaderVariantKey(peek.finishMode, peek.themeMode);
      if (!this.warmedShaderKeys.has(nextKey)) {
        this.ensureShadersWarmed(peek.finishMode, peek.themeMode, () => {
          this.scheduleColdDrainNextFrame();
        });
        return;
      }
      const next = this.coldRenderQueue.shift()!;
      next.run();
      executed++;
      const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - start;
      if (executed >= 1 && elapsed > 3.5) {
        break;
      }
    }
    if (this.coldRenderQueue.length > 0 && !this.coldDrainScheduled && !this.contextLost) {
      this.scheduleColdDrainNextFrame();
    }
  }

  private getTargetDimensions(resolutionScale?: number): [number, number] {
    if (this.isSoftwareGl()) {
      return [SOFTWARE_PREVIEW_W, SOFTWARE_PREVIEW_H];
    }
    if (resolutionScale && resolutionScale > 1.35) {
      return [HIGHRES_PREVIEW_W, HIGHRES_PREVIEW_H];
    }
    return [BASE_PREVIEW_W, BASE_PREVIEW_H];
  }

  private evictTextureIfNeeded(protectedKey?: string) {
    while (this.textureCache.size > MAX_TEX_CACHE) {
      let evictKey: string | undefined;
      for (const candidateKey of this.textureCache.keys()) {
        if (candidateKey !== protectedKey) {
          evictKey = candidateKey;
          break;
        }
      }
      if (!evictKey) break;
      const bundle = this.textureCache.get(evictKey);
      this.textureCache.delete(evictKey);
      if (bundle) {
        bundle.map.dispose();
        bundle.left?.dispose();
        bundle.right?.dispose();
      }
    }
  }

  private evictChromeIfNeeded(protectedKey?: string) {
    while (this.chromeTexCache.size > MAX_CHROME_TEX_CACHE) {
      let evictKey: string | undefined;
      for (const candidateKey of this.chromeTexCache.keys()) {
        if (candidateKey !== protectedKey) {
          evictKey = candidateKey;
          break;
        }
      }
      if (!evictKey) break;
      const tex = this.chromeTexCache.get(evictKey);
      this.chromeTexCache.delete(evictKey);
      if (tex) {
        tex.dispose();
      }
    }
  }

  private configureTexture(tex: THREE.Texture) {
    const isSw = this.isSoftwareGl();
    const maxAniso =
      isSw || !this.renderer
        ? 1
        : Math.min(4, this.renderer.capabilities.getMaxAnisotropy() || 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = !isSw;
    tex.minFilter = isSw ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
  }

  private getOrBuildChromeTexture(key: string, buildCanvas: () => HTMLCanvasElement): THREE.Texture {
    const existing = this.chromeTexCache.get(key);
    if (existing) return touchLru(this.chromeTexCache, key, existing);
    const tex = new THREE.CanvasTexture(buildCanvas());
    this.configureTexture(tex);
    touchLru(this.chromeTexCache, key, tex);
    this.evictChromeIfNeeded(key);
    return tex;
  }

  private getOrBuildSvgBundle(
    card: CardDefinition,
    finishId: FinishId,
    lightsOff: boolean,
    isHiRes = false
  ): TextureBundle {
    const isLent = finishId === 'lenticular';
    const isGlow = finishId === 'glow-in-dark' && lightsOff;
    const key = `${card.id}|${isLent ? 'lent' : 'std'}|${isGlow ? 'glow' : 'lit'}|${isHiRes ? 'hd' : 'sd'}`;
    const existing = this.textureCache.get(key);
    if (existing) return touchLru(this.textureCache, key, existing);

    const targetW = isHiRes ? 1024 : 512;
    const targetH = isHiRes ? 1432 : 716;
    const cCenter = renderCardBaseCanvas(card, finishId, 0, lightsOff, targetW, targetH);
    const tCenter = new THREE.CanvasTexture(cCenter);
    this.configureTexture(tCenter);

    let bundle: TextureBundle = {
      map: tCenter,
      texelW: cCenter.width,
      texelH: cCenter.height,
      hasPhases: false,
    };

    if (isLent) {
      const cL = renderCardBaseCanvas(card, finishId, -1, lightsOff, targetW, targetH);
      const cR = renderCardBaseCanvas(card, finishId, 1, lightsOff, targetW, targetH);
      const tL = new THREE.CanvasTexture(cL);
      const tR = new THREE.CanvasTexture(cR);
      this.configureTexture(tL);
      this.configureTexture(tR);
      bundle = {
        ...bundle,
        left: tL,
        right: tR,
        hasPhases: true,
      };
    }

    touchLru(this.textureCache, key, bundle);
    this.evictTextureIfNeeded(key);
    return bundle;
  }

  private drawWithBundle(
    target: HTMLCanvasElement,
    bundle: TextureBundle,
    params: PreviewRenderParams,
    renderW: number,
    renderH: number
  ): boolean {
    if (
      !this.renderer ||
      !this.scene ||
      !this.camera ||
      !this.frontMat ||
      !this.backMat ||
      !this.edgeMat ||
      !this.mesh ||
      this.contextLost
    ) {
      return false;
    }
    if (this.renderer.getContext().isContextLost()) {
      this.handleContextLost();
      return false;
    }
    if (this.curW !== renderW || this.curH !== renderH) {
      this.renderer.setSize(renderW, renderH, false);
      this.curW = renderW;
      this.curH = renderH;
    }

    const serial = params.serial ?? 1;
    const uv = Boolean(params.uvLightActive);
    const dark = Boolean(params.lightsOffActive);

    const isDieCutSlab = params.finishId === 'die-cut' && params.card.series !== 'Balatro';
    this.mesh.geometry = getCardSlabGeometry(isDieCutSlab);
    const acetateMesh = isDieCutSlab ? this.ensureAcetateResources() : this.acetateMesh;
    if (acetateMesh) acetateMesh.visible = isDieCutSlab;
    const isSantaHat = params.finishId === 'navidena';
    const santaHatMesh = isSantaHat ? this.ensureSantaHatResources() : this.santaHatMesh;
    if (santaHatMesh) santaHatMesh.visible = isSantaHat;
    const rotY = params.tiltY + (params.flipped ? 180 : 0);
    const activeLift = params.activeLift ?? 0;
    this.mesh.rotation.set(
      THREE.MathUtils.degToRad(-params.tiltX),
      THREE.MathUtils.degToRad(rotY),
      0
    );
    const hoverScale = 1 + activeLift * 0.048;
    this.mesh.scale.set(hoverScale, hoverScale, hoverScale);
    this.mesh.position.z = activeLift * 0.08;

    const finishMode = FINISH_SHADER_INDEX[params.finishId];
    const themeMode = THEME_SHADER_INDEX[params.card.customShaderTheme ?? 'default'];
    const { key: shaderKey, mat: m } = this.getOrCreateFrontMat(finishMode, themeMode);
    if (this.frontMat !== m) {
      this.frontMat = m;
      this.mesh.material = [m, this.backMat, this.edgeMat];
    }
    m.uniforms.uMap.value = bundle.map;
    m.uniforms.uMapLeft.value = bundle.left ?? bundle.map;
    m.uniforms.uMapRight.value = bundle.right ?? bundle.map;
    m.uniforms.uTexelSize.value.set(1 / bundle.texelW, 1 / bundle.texelH);
    m.uniforms.uHasPhaseMaps.value = bundle.hasPhases ? 1.0 : 0.0;

    const overlayKey = `ov:${params.card.id}|${params.finishId}|${serial}|${uv ? 1 : 0}|${dark ? 1 : 0}`;
    m.uniforms.uOverlayMap.value = this.getOrBuildChromeTexture(overlayKey, () =>
      getCardOverlayCanvas(params.card, params.finishId, serial, {
        uvLightActive: uv,
        lightsOffActive: dark,
      })
    );
    m.uniforms.uHasOverlay.value = 1.0;

    if (
      params.finishId === 'thermochromic' &&
      !params.card.visualOnly &&
      params.card.thermalSecret
    ) {
      const secKey = `thermalsec:${params.card.id}|${params.card.thermalSecret}`;
      m.uniforms.uSecretMap.value = this.getOrBuildChromeTexture(secKey, () =>
        getThermalSecretCanvas(params.card)
      );
      m.uniforms.uHasSecret.value = 1.0;
    } else if (params.finishId === 'blacklight-uv') {
      const uvKey = `uvsec:${params.card.id}`;
      m.uniforms.uSecretMap.value = this.getOrBuildChromeTexture(uvKey, () =>
        getUvSecretCanvas(params.card)
      );
      m.uniforms.uHasSecret.value = 1.0;
    } else if (
      params.finishId === 'lenticular' &&
      params.card.customShaderTheme === 'imperial-gold'
    ) {
      const filKey = 'imperial-filigree-v1';
      m.uniforms.uSecretMap.value = this.getOrBuildChromeTexture(filKey, () =>
        getImperialFiligreeCanvas()
      );
      m.uniforms.uSecretMap.value.colorSpace = THREE.NoColorSpace;
      m.uniforms.uSecretMap.value.needsUpdate = true;
      m.uniforms.uHasSecret.value = 1.0;
    } else if (params.finishId === 'terciopelo-vampirico') {
      const vampKey = 'vampiric-filigree-v1';
      m.uniforms.uSecretMap.value = this.getOrBuildChromeTexture(vampKey, () =>
        getVampiricFiligreeCanvas()
      );
      m.uniforms.uSecretMap.value.colorSpace = THREE.NoColorSpace;
      m.uniforms.uSecretMap.value.needsUpdate = true;
      m.uniforms.uHasSecret.value = 1.0;
    } else if (this.transparentTex) {
      m.uniforms.uSecretMap.value = this.transparentTex;
      m.uniforms.uHasSecret.value = 0.0;
    }

    const needsBackFace = Boolean(params.flipped) || Math.abs(params.tiltY) > 65;
    if (needsBackFace) {
      const backKey = `bk:${params.card.id}|${params.finishId}|${serial}|${params.pulledAt ?? ''}`;
      this.backMat.uniforms.uBackMap.value = this.getOrBuildChromeTexture(backKey, () =>
        getCardBackCanvas(params.card, params.finishId, serial, params.pulledAt)
      );
    } else if (this.placeholderTex) {
      this.backMat.uniforms.uBackMap.value = this.placeholderTex;
    }
    this.backMat.uniforms.uTilt.value.set(params.tiltX, rotY);
    this.backMat.uniforms.uLightsOff.value = dark ? 1.0 : 0.0;

    const [er, eg, eb] = parseHexToSrgbTuple(resolveRimHex(params.finishId, dark));
    this.edgeMat.uniforms.uEdgeColor.value.set(er, eg, eb);
    this.edgeMat.uniforms.uLightsOff.value = dark ? 1.0 : 0.0;
    this.edgeMat.uniforms.uGlowRim.value = params.finishId === 'glow-in-dark' ? 1.0 : 0.0;

    if (params.card.imageUrl) {
      const [sx, sy, ox, oy] = computeCoverUvRect(
        bundle.texelW,
        bundle.texelH,
        params.card.imagePosition,
        params.card.imageScale ?? 1
      );
      m.uniforms.uArtUv.value.set(sx, sy, ox, oy);
      if (bundle.left && bundle.leftTexelW && bundle.leftTexelH) {
        const [lsx, lsy, lox, loy] = computeCoverUvRect(
          bundle.leftTexelW,
          bundle.leftTexelH,
          params.card.lenticularPhaseUrls?.leftPosition ?? params.card.imagePosition,
          params.card.lenticularPhaseUrls?.leftScale ?? params.card.imageScale ?? 1
        );
        m.uniforms.uArtUvLeft.value.set(lsx, lsy, lox, loy);
      } else {
        m.uniforms.uArtUvLeft.value.set(sx, sy, ox, oy);
      }
      if (bundle.right && bundle.rightTexelW && bundle.rightTexelH) {
        const [rsx, rsy, rox, roy] = computeCoverUvRect(
          bundle.rightTexelW,
          bundle.rightTexelH,
          params.card.lenticularPhaseUrls?.rightPosition ?? params.card.imagePosition,
          params.card.lenticularPhaseUrls?.rightScale ?? params.card.imageScale ?? 1
        );
        m.uniforms.uArtUvRight.value.set(rsx, rsy, rox, roy);
      } else {
        m.uniforms.uArtUvRight.value.set(sx, sy, ox, oy);
      }
    } else {
      m.uniforms.uArtUv.value.set(1, 1, 0, 0);
      m.uniforms.uArtUvLeft.value.set(1, 1, 0, 0);
      m.uniforms.uArtUvRight.value.set(1, 1, 0, 0);
    }

    const useAlphaMask = params.card.series === 'Balatro' && Boolean(params.card.imageUrl) ? 1.0 : 0.0;
    m.uniforms.uHasAlphaMask.value = useAlphaMask;
    this.backMat.uniforms.uMap.value = bundle.map;
    this.backMat.uniforms.uTexelSize.value.set(1 / bundle.texelW, 1 / bundle.texelH);
    this.backMat.uniforms.uArtUv.value.copy(m.uniforms.uArtUv.value);
    this.backMat.uniforms.uHasAlphaMask.value = useAlphaMask;
    this.edgeMat.uniforms.uMap.value = bundle.map;
    this.edgeMat.uniforms.uArtUv.value.copy(m.uniforms.uArtUv.value);
    this.edgeMat.uniforms.uHasAlphaMask.value = useAlphaMask;

    m.uniforms.uPointer.value.set(params.pointerX / 100, params.pointerY / 100);
    m.uniforms.uTilt.value.set(params.tiltX, rotY);
    const tp = params.thermalPoint ?? { x: 50, y: 50, heat: 0 };
    const nodes = params.thermalNodes;
    const n0 = nodes?.[0] ?? { x: tp.x / 100, y: tp.y / 100, heat: tp.heat, age: 0 };
    const n1 = nodes?.[1] ?? { x: 0.5, y: 0.5, heat: 0, age: 0 };
    const n2 = nodes?.[2] ?? { x: 0.5, y: 0.5, heat: 0, age: 0 };
    const n3 = nodes?.[3] ?? { x: 0.5, y: 0.5, heat: 0, age: 0 };
    m.uniforms.uThermal0.value.set(n0.x, n0.y, n0.heat, n0.age);
    m.uniforms.uThermal1.value.set(n1.x, n1.y, n1.heat, n1.age);
    m.uniforms.uThermal2.value.set(n2.x, n2.y, n2.heat, n2.age);
    m.uniforms.uThermal3.value.set(n3.x, n3.y, n3.heat, n3.age);
    m.uniforms.uThermalPos.value.set(n0.x, n0.y);
    m.uniforms.uHeat.value = params.thermalActive ? 1.0 : n0.heat;
    m.uniforms.uThermalActive.value = params.thermalActive ? 1.0 : 0.0;
    m.uniforms.uTime.value = params.timeSec ?? 0.35;
    m.uniforms.uFinishMode.value = FINISH_SHADER_INDEX[params.finishId];
    m.uniforms.uThemeMode.value = THEME_SHADER_INDEX[params.card.customShaderTheme ?? 'default'];
    m.uniforms.uUvActive.value = uv ? 1.0 : 0.0;
    m.uniforms.uLightsOff.value = dark ? 1.0 : 0.0;

    if (isDieCutSlab && this.acetateMat) {
      this.acetateMat.uniforms.uPointer.value.set(params.pointerX / 100, params.pointerY / 100);
      this.acetateMat.uniforms.uTilt.value.set(params.tiltX, rotY);
      this.acetateMat.uniforms.uTime.value = params.timeSec ?? 0.35;
      this.acetateMat.uniforms.uThemeMode.value =
        THEME_SHADER_INDEX[params.card.customShaderTheme ?? 'default'];
      this.acetateMat.uniforms.uLightsOff.value = dark ? 1.0 : 0.0;
    }

    if (isSantaHat && this.santaHatMat) {
      this.santaHatMat.uniforms.uTilt.value.set(params.tiltX, rotY);
      this.santaHatMat.uniforms.uLightsOff.value = dark ? 1.0 : 0.0;
    }

    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.warmedShaderKeys.add(shaderKey);

    if (this.renderer.getContext().isContextLost()) {
      this.handleContextLost();
      return false;
    }

    if (target.width !== renderW || target.height !== renderH) {
      target.width = renderW;
      target.height = renderH;
    }
    const ctx = target.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = this.isSoftwareGl() ? 'low' : 'high';
      ctx.clearRect(0, 0, renderW, renderH);
      ctx.drawImage(this.renderer.domElement, 0, 0, renderW, renderH);
    }
    return true;
  }

  /**
   * Renders a resting or live-tilted 3D beveled frame of any card + finish onto a 2D bleed canvas
   * using the single shared offscreen WebGL context with true 3D perspective & anisotropy.
   */
  public renderToCanvas(
    target: HTMLCanvasElement,
    params: PreviewRenderParams,
    isRestingSnapshot: boolean,
    onReady?: () => void,
    onError?: () => void
  ): () => void {
    // Fast-path cached resting snapshots without touching WebGL initialization
    const serial = params.serial ?? 1;
    const canCacheRest =
      isRestingSnapshot &&
      !params.flipped &&
      Math.abs(params.tiltX) < 0.01 &&
      Math.abs(params.tiltY) < 0.01;
    const [preRenderW, preRenderH] = this.getTargetDimensions(params.resolutionScale);
    const preSnapKey = canCacheRest
      ? `${params.card.id}|${params.finishId}|${serial}|${Boolean(params.uvLightActive)}|${Boolean(
          params.lightsOffActive
        )}|${Boolean(params.thermalActive)}|${preRenderW}`
      : '';
    if (canCacheRest && preSnapKey) {
      const cachedSnap = this.snapshotCache.get(preSnapKey);
      if (cachedSnap) {
        touchLru(this.snapshotCache, preSnapKey, cachedSnap);
        if (target.width !== preRenderW || target.height !== preRenderH) {
          target.width = preRenderW;
          target.height = preRenderH;
        }
        const ctx = target.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.clearRect(0, 0, preRenderW, preRenderH);
          ctx.drawImage(cachedSnap, 0, 0, preRenderW, preRenderH);
        }
        onReady?.();
        return () => {};
      }
    }

    // Defer cold WebGL renderer creation until hardware acceleration is probed after first paint
    if (
      !this.renderer &&
      !this.failed &&
      (!this.firstPaintIdleReady || !isHardwareAccelerationResolved()) &&
      (isRestingSnapshot || !isHardwareAccelerationResolved())
    ) {
      let innerCancel: (() => void) | null = null;
      const deferredJob = {
        cancelled: false,
        onFail: () => onError?.(),
        run: () => {
          innerCancel = this.renderToCanvas(target, params, isRestingSnapshot, onReady, onError);
        },
      };
      this.scheduleDeferredInit(deferredJob);
      return () => {
        deferredJob.cancelled = true;
        innerCancel?.();
      };
    }

    if (!this.ensureInitialized() || !this.renderer) {
      onError?.();
      return () => {};
    }

    const [renderW, renderH] = this.getTargetDimensions(params.resolutionScale);
    const snapKey = canCacheRest
      ? `${params.card.id}|${params.finishId}|${serial}|${Boolean(params.uvLightActive)}|${Boolean(
          params.lightsOffActive
        )}|${Boolean(params.thermalActive)}|${renderW}`
      : '';

    if (canCacheRest && snapKey && renderW !== preRenderW) {
      const cachedSnap = this.snapshotCache.get(snapKey);
      if (cachedSnap) {
        touchLru(this.snapshotCache, snapKey, cachedSnap);
        if (target.width !== renderW || target.height !== renderH) {
          target.width = renderW;
          target.height = renderH;
        }
        const ctx = target.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.clearRect(0, 0, renderW, renderH);
          ctx.drawImage(cachedSnap, 0, 0, renderW, renderH);
        }
        onReady?.();
        return () => {};
      }
    }

    const saveSnapshot = () => {
      if (!canCacheRest || !snapKey) return;
      const snap = document.createElement('canvas');
      snap.width = renderW;
      snap.height = renderH;
      const sctx = snap.getContext('2d');
      if (sctx) {
        sctx.imageSmoothingEnabled = true;
        sctx.imageSmoothingQuality = 'high';
        sctx.drawImage(target, 0, 0, renderW, renderH);
        touchLru(this.snapshotCache, snapKey, snap);
        while (this.snapshotCache.size > MAX_SNAPSHOT_CACHE) {
          const oldest = this.snapshotCache.keys().next().value;
          if (!oldest) break;
          this.snapshotCache.delete(oldest);
        }
      }
    };

    const finishMode = FINISH_SHADER_INDEX[params.finishId];
    const themeMode = THEME_SHADER_INDEX[params.card.customShaderTheme ?? 'default'];
    const variantKey = getCardShaderVariantKey(finishMode, themeMode);
    const variantWarmed = this.warmedShaderKeys.has(variantKey);

    if (params.card.imageUrl) {
      const isSw = this.isSoftwareGl();
      const quality: CardImageQuality = isSw
        ? 'preview'
        : params.imageQuality ?? 'preview';
      const phaseUrls =
        params.finishId === 'lenticular' || params.finishId === 'terciopelo-vampirico'
          ? params.card.lenticularPhaseUrls
          : undefined;
      const leftPhaseUrl = phaseUrls?.left || undefined;
      const rightPhaseUrl = phaseUrls?.right || undefined;
      const phaseSuffix = leftPhaseUrl || rightPhaseUrl ? `|L:${leftPhaseUrl ?? ''}|R:${rightPhaseUrl ?? ''}` : '';
      const hdImgKey = `img:hd:${params.card.imageUrl}${phaseSuffix}`;
      const prevImgKey = `img:preview:${params.card.imageUrl}${phaseSuffix}`;
      const existingKey =
        quality === 'hd' && this.textureCache.has(hdImgKey)
          ? hdImgKey
          : quality === 'preview' && this.textureCache.has(prevImgKey)
          ? prevImgKey
          : undefined;
      const existing = existingKey ? this.textureCache.get(existingKey) : undefined;

      if (existing && existingKey) {
        touchLru(this.textureCache, existingKey, existing);
        if (isRestingSnapshot || !variantWarmed) {
          const job = {
            cancelled: false,
            finishMode,
            themeMode,
            onFail: () => onError?.(),
            run: () => {
              const ok = this.drawWithBundle(target, existing, params, renderW, renderH);
              if (ok) {
                saveSnapshot();
                onReady?.();
              } else {
                onError?.();
              }
            },
          };
          this.scheduleColdRender(job);
          return () => {
            job.cancelled = true;
          };
        }
        const ok = this.drawWithBundle(target, existing, params, renderW, renderH);
        if (ok) {
          saveSnapshot();
          onReady?.();
        } else {
          onError?.();
        }
        return () => {};
      }

      if (quality === 'hd' && variantWarmed) {
        const existingPreview = this.textureCache.get(prevImgKey);
        if (existingPreview) {
          if (this.drawWithBundle(target, existingPreview, params, renderW, renderH)) {
            onReady?.();
          }
        }
      } else {
        const clearCtx = target.getContext('2d');
        clearCtx?.clearRect(0, 0, target.width, target.height);
      }

      const maxTexDim = isSw
        ? 680
        : quality === 'hd'
        ? Math.min(2560, this.renderer.capabilities.maxTextureSize || 2560)
        : 1024;

      const cancels: Array<() => void> = [];
      let cancelled = false;
      let cachedBundle = false;
      let mainLoaded = false;
      let mainTex: THREE.Texture | null = null;
      let mainW = 512;
      let mainH = 716;
      let isHdLoaded = false;
      let leftTex: THREE.Texture | undefined;
      let leftW: number | undefined;
      let leftH: number | undefined;
      let rightTex: THREE.Texture | undefined;
      let rightW: number | undefined;
      let rightH: number | undefined;
      let activeJob: { cancelled: boolean; run: () => void; onFail?: () => void } | null = null;

      const emitBundle = (shouldCacheSnapshot: boolean) => {
        if (cancelled || !mainLoaded || !mainTex) return;
        const bundle: TextureBundle = {
          map: mainTex,
          left: leftTex,
          right: rightTex,
          texelW: mainW,
          texelH: mainH,
          leftTexelW: leftW,
          leftTexelH: leftH,
          rightTexelW: rightW,
          rightTexelH: rightH,
          hasPhases: Boolean(leftTex || rightTex),
        };
        if (shouldCacheSnapshot) {
          const cacheSlotKey =
            quality === 'hd' && isHdLoaded
              ? hdImgKey
              : `img:${quality}:${params.card.imageUrl}${phaseSuffix}`;
          touchLru(this.textureCache, cacheSlotKey, bundle);
          cachedBundle = true;
          this.evictTextureIfNeeded(cacheSlotKey);
        }
        if (isRestingSnapshot || !this.warmedShaderKeys.has(variantKey) || this.coldRenderQueue.length > 0) {
          if (activeJob) activeJob.cancelled = true;
          const job = {
            cancelled: false,
            finishMode,
            themeMode,
            onFail: () => onError?.(),
            run: () => {
              if (cancelled) return;
              const ok = this.drawWithBundle(target, bundle, params, renderW, renderH);
              if (ok) {
                if (shouldCacheSnapshot) saveSnapshot();
                onReady?.();
              } else {
                onError?.();
              }
            },
          };
          activeJob = job;
          this.scheduleColdRender(job);
        } else {
          const ok = this.drawWithBundle(target, bundle, params, renderW, renderH);
          if (ok) {
            if (shouldCacheSnapshot) saveSnapshot();
            onReady?.();
          } else {
            onError?.();
          }
        }
      };

      const checkAllLoaded = () =>
        mainLoaded &&
        (!leftPhaseUrl || Boolean(leftTex)) &&
        (!rightPhaseUrl || rightPhaseUrl === leftPhaseUrl || Boolean(rightTex));

      cancels.push(
        loadCardImage(
          params.card.imageUrl,
          (img) => {
            if (cancelled) return;
            isHdLoaded = img.naturalWidth > 1024 || img.naturalHeight > 1024;
            const texSource = prepareCardTextureSource(img, maxTexDim);
            if (cancelled) return;
            mainW = texSource instanceof HTMLCanvasElement ? texSource.width : img.naturalWidth || 512;
            mainH = texSource instanceof HTMLCanvasElement ? texSource.height : img.naturalHeight || 716;
            const tex = new THREE.Texture(texSource);
            this.configureTexture(tex);
            mainTex = tex;
            mainLoaded = true;
            emitBundle(checkAllLoaded());
          },
          () => {
            if (!cancelled) onError?.();
          },
          quality
        )
      );

      if (leftPhaseUrl) {
        cancels.push(
          loadCardImage(
            leftPhaseUrl,
            (lImg) => {
              if (cancelled) return;
              const lSource = prepareCardTextureSource(lImg, maxTexDim);
              if (cancelled) return;
              leftW = lSource instanceof HTMLCanvasElement ? lSource.width : lImg.naturalWidth || 512;
              leftH = lSource instanceof HTMLCanvasElement ? lSource.height : lImg.naturalHeight || 716;
              const tex = new THREE.Texture(lSource);
              this.configureTexture(tex);
              leftTex = tex;
              if (!rightPhaseUrl || rightPhaseUrl === leftPhaseUrl) {
                rightTex = tex;
                rightW = leftW;
                rightH = leftH;
              }
              if (mainLoaded) emitBundle(checkAllLoaded());
            },
            undefined,
            quality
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
              if (cancelled) return;
              rightW = rSource instanceof HTMLCanvasElement ? rSource.width : rImg.naturalWidth || 512;
              rightH = rSource instanceof HTMLCanvasElement ? rSource.height : rImg.naturalHeight || 716;
              const tex = new THREE.Texture(rSource);
              this.configureTexture(tex);
              rightTex = tex;
              if (!leftPhaseUrl) {
                leftTex = tex;
                leftW = rightW;
                leftH = rightH;
              }
              if (mainLoaded) emitBundle(checkAllLoaded());
            },
            undefined,
            quality
          )
        );
      }

      return () => {
        cancelled = true;
        if (activeJob) activeJob.cancelled = true;
        cancels.forEach((fn) => fn());
        if (!cachedBundle) {
          mainTex?.dispose();
          leftTex?.dispose();
          if (rightTex && rightTex !== leftTex) rightTex.dispose();
          mainTex = null;
          leftTex = undefined;
          rightTex = undefined;
        }
      };
    }

    const isHiRes =
      !this.isSoftwareGl() &&
      ((params.resolutionScale ?? 1) > 1.35 || params.imageQuality === 'hd');
    const bundle = this.getOrBuildSvgBundle(
      params.card,
      params.finishId,
      Boolean(params.lightsOffActive),
      isHiRes
    );
    if (isRestingSnapshot || !variantWarmed) {
      const job = {
        cancelled: false,
        finishMode,
        themeMode,
        onFail: () => onError?.(),
        run: () => {
          const ok = this.drawWithBundle(target, bundle, params, renderW, renderH);
          if (ok) {
            saveSnapshot();
            onReady?.();
          } else {
            onError?.();
          }
        },
      };
      this.scheduleColdRender(job);
      return () => {
        job.cancelled = true;
      };
    }
    if (this.drawWithBundle(target, bundle, params, renderW, renderH)) {
      saveSnapshot();
      onReady?.();
    } else {
      onError?.();
    }
    return () => {};
  }
}

export const sharedShaderEngine = new SharedCardShaderEngine();
