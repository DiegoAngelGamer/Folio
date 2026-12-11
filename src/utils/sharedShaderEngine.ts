import * as THREE from 'three';
import type { CardDefinition, FinishId } from '../types/cards';
import {
  computeCoverUvRect,
  loadCardImage,
  prepareCardTextureSource,
  renderCardBaseCanvas,
} from './cardCanvasTexture';
import {
  CARD_FRAGMENT_SHADER,
  CARD_VERTEX_SHADER,
  detectSoftwareGl,
} from './cardShaderProgram';
import { FINISH_SHADER_INDEX, THEME_SHADER_INDEX, type ThermalNode } from './shaderMath';

export interface PreviewRenderParams {
  card: CardDefinition;
  finishId: FinishId;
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
}

const BASE_PREVIEW_W = 560;
const BASE_PREVIEW_H = 782;
const HIGHRES_PREVIEW_W = 896;
const HIGHRES_PREVIEW_H = 1252;
const MAX_TEX_CACHE = 40;
const MAX_SNAPSHOT_CACHE = 80;

interface TextureBundle {
  map: THREE.Texture;
  left?: THREE.Texture;
  right?: THREE.Texture;
  texelW: number;
  texelH: number;
  hasPhases: boolean;
}

class SharedCardShaderEngine {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.OrthographicCamera | null = null;
  private material: THREE.ShaderMaterial | null = null;
  private placeholderTex: THREE.DataTexture | null = null;
  private textureCache = new Map<string, TextureBundle>();
  private snapshotCache = new Map<string, HTMLCanvasElement>();
  private isSoftwareGl = false;
  private curW = BASE_PREVIEW_W;
  private curH = BASE_PREVIEW_H;
  private failed = false;

  private ensureInitialized(): boolean {
    if (this.failed) return false;
    if (this.renderer && this.scene && this.camera && this.material) return true;

    try {
      const isSw = detectSoftwareGl();
      this.isSoftwareGl = isSw;
      const renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSw,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.setPixelRatio(1);
      renderer.setSize(BASE_PREVIEW_W, BASE_PREVIEW_H, false);
      this.curW = BASE_PREVIEW_W;
      this.curH = BASE_PREVIEW_H;

      const placeholderTex = new THREE.DataTexture(new Uint8Array([20, 20, 22, 255]), 1, 1);
      placeholderTex.needsUpdate = true;

      const material = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: placeholderTex },
          uMapLeft: { value: placeholderTex },
          uMapRight: { value: placeholderTex },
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
          uFinishMode: { value: 0 },
          uThemeMode: { value: 0 },
          uUvActive: { value: 0 },
          uLightsOff: { value: 0 },
          uHasPhaseMaps: { value: 0 },
          uArtUv: { value: new THREE.Vector4(1, 1, 0, 0) },
        },
        vertexShader: CARD_VERTEX_SHADER,
        fragmentShader: CARD_FRAGMENT_SHADER,
        depthTest: false,
        depthWrite: false,
      });

      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;
      this.material = material;
      this.placeholderTex = placeholderTex;
      return true;
    } catch {
      this.failed = true;
      return false;
    }
  }

  private getTargetDimensions(resolutionScale?: number): [number, number] {
    if (resolutionScale && resolutionScale > 1.35) {
      return [HIGHRES_PREVIEW_W, HIGHRES_PREVIEW_H];
    }
    return [BASE_PREVIEW_W, BASE_PREVIEW_H];
  }

  private evictTextureIfNeeded() {
    if (this.textureCache.size <= MAX_TEX_CACHE) return;
    const firstKey = this.textureCache.keys().next().value;
    if (!firstKey) return;
    const bundle = this.textureCache.get(firstKey);
    if (bundle) {
      bundle.map.dispose();
      bundle.left?.dispose();
      bundle.right?.dispose();
      this.textureCache.delete(firstKey);
    }
  }

  private configureTexture(tex: THREE.Texture) {
    const maxAniso = this.renderer
      ? Math.min(8, this.renderer.capabilities.getMaxAnisotropy() || 1)
      : 1;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
  }

  private getOrBuildSvgBundle(card: CardDefinition, finishId: FinishId, lightsOff: boolean): TextureBundle {
    const isLent = finishId === 'lenticular';
    const isGlow = finishId === 'glow-in-dark' && lightsOff;
    const key = `${card.id}|${isLent ? 'lent' : 'std'}|${isGlow ? 'glow' : 'lit'}`;
    const existing = this.textureCache.get(key);
    if (existing) return existing;

    const cCenter = renderCardBaseCanvas(card, finishId, 0, lightsOff);
    const tCenter = new THREE.CanvasTexture(cCenter);
    this.configureTexture(tCenter);

    let bundle: TextureBundle = {
      map: tCenter,
      texelW: cCenter.width,
      texelH: cCenter.height,
      hasPhases: false,
    };

    if (isLent) {
      const cL = renderCardBaseCanvas(card, finishId, -1, lightsOff);
      const cR = renderCardBaseCanvas(card, finishId, 1, lightsOff);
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

    this.textureCache.set(key, bundle);
    this.evictTextureIfNeeded();
    return bundle;
  }

  private drawWithBundle(
    target: HTMLCanvasElement,
    bundle: TextureBundle,
    params: PreviewRenderParams,
    renderW: number,
    renderH: number
  ) {
    if (!this.renderer || !this.scene || !this.camera || !this.material) return;
    if (this.curW !== renderW || this.curH !== renderH) {
      this.renderer.setSize(renderW, renderH, false);
      this.curW = renderW;
      this.curH = renderH;
    }

    const m = this.material;
    m.uniforms.uMap.value = bundle.map;
    m.uniforms.uMapLeft.value = bundle.left ?? bundle.map;
    m.uniforms.uMapRight.value = bundle.right ?? bundle.map;
    m.uniforms.uTexelSize.value.set(1 / bundle.texelW, 1 / bundle.texelH);
    m.uniforms.uHasPhaseMaps.value = bundle.hasPhases ? 1.0 : 0.0;
    if (params.card.imageUrl) {
      const [sx, sy, ox, oy] = computeCoverUvRect(
        bundle.texelW,
        bundle.texelH,
        params.card.imagePosition,
        params.card.imageScale ?? 1
      );
      m.uniforms.uArtUv.value.set(sx, sy, ox, oy);
    } else {
      m.uniforms.uArtUv.value.set(1, 1, 0, 0);
    }

    m.uniforms.uPointer.value.set(params.pointerX / 100, params.pointerY / 100);
    m.uniforms.uTilt.value.set(params.tiltX, params.tiltY);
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
    m.uniforms.uUvActive.value = params.uvLightActive ? 1.0 : 0.0;
    m.uniforms.uLightsOff.value = params.lightsOffActive ? 1.0 : 0.0;

    this.renderer.render(this.scene, this.camera);

    if (target.width !== renderW || target.height !== renderH) {
      target.width = renderW;
      target.height = renderH;
    }
    const ctx = target.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.clearRect(0, 0, renderW, renderH);
      ctx.drawImage(this.renderer.domElement, 0, 0, renderW, renderH);
    }
  }

  /**
   * Renders a resting or live-tilted frame of any card + finish onto a 2D canvas
   * using the single shared offscreen WebGL context (high-definition & faithful to 360° Inspector).
   */
  public renderToCanvas(
    target: HTMLCanvasElement,
    params: PreviewRenderParams,
    isRestingSnapshot: boolean,
    onReady?: () => void,
    onError?: () => void
  ): () => void {
    if (!this.ensureInitialized() || !this.renderer) {
      onError?.();
      return () => {};
    }

    const [renderW, renderH] = this.getTargetDimensions(params.resolutionScale);

    const snapKey = isRestingSnapshot
      ? `${params.card.id}|${params.finishId}|${Boolean(params.uvLightActive)}|${Boolean(
          params.lightsOffActive
        )}|${Boolean(params.thermalActive)}|${renderW}`
      : '';

    if (isRestingSnapshot && snapKey) {
      const cachedSnap = this.snapshotCache.get(snapKey);
      if (cachedSnap) {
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
      if (!isRestingSnapshot || !snapKey) return;
      const snap = document.createElement('canvas');
      snap.width = renderW;
      snap.height = renderH;
      const sctx = snap.getContext('2d');
      if (sctx) {
        sctx.imageSmoothingEnabled = true;
        sctx.imageSmoothingQuality = 'high';
        sctx.drawImage(target, 0, 0, renderW, renderH);
        this.snapshotCache.set(snapKey, snap);
        if (this.snapshotCache.size > MAX_SNAPSHOT_CACHE) {
          const oldest = this.snapshotCache.keys().next().value;
          if (oldest) this.snapshotCache.delete(oldest);
        }
      }
    };

    if (params.card.imageUrl) {
      const imgKey = `img:${params.card.imageUrl}`;
      const existing = this.textureCache.get(imgKey);
      if (existing) {
        this.drawWithBundle(target, existing, params, renderW, renderH);
        saveSnapshot();
        onReady?.();
        return () => {};
      }
      const clearCtx = target.getContext('2d');
      clearCtx?.clearRect(0, 0, target.width, target.height);

      const maxTexDim = this.isSoftwareGl
        ? 2048
        : Math.min(2560, this.renderer.capabilities.maxTextureSize || 2560);

      return loadCardImage(
        params.card.imageUrl,
        (img) => {
          const texSource = prepareCardTextureSource(img, maxTexDim);
          const texW =
            texSource instanceof HTMLCanvasElement ? texSource.width : img.naturalWidth || 512;
          const texH =
            texSource instanceof HTMLCanvasElement ? texSource.height : img.naturalHeight || 716;
          const tex = new THREE.Texture(texSource);
          this.configureTexture(tex);
          const bundle: TextureBundle = {
            map: tex,
            texelW: texW,
            texelH: texH,
            hasPhases: false,
          };
          this.textureCache.set(imgKey, bundle);
          this.evictTextureIfNeeded();
          this.drawWithBundle(target, bundle, params, renderW, renderH);
          saveSnapshot();
          onReady?.();
        },
        () => {
          onError?.();
        }
      );
    }

    const bundle = this.getOrBuildSvgBundle(
      params.card,
      params.finishId,
      Boolean(params.lightsOffActive)
    );
    this.drawWithBundle(target, bundle, params, renderW, renderH);
    saveSnapshot();
    onReady?.();
    return () => {};
  }
}

export const sharedShaderEngine = new SharedCardShaderEngine();
