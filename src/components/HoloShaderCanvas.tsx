import { useEffect, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import type { CardDefinition, FinishId } from '../types/cards';
import {
  computeCoverUvRect,
  loadCardImage,
  prepareCardTextureSource,
  renderCardBaseCanvas,
} from '../utils/cardCanvasTexture';
import {
  CARD_FRAGMENT_SHADER,
  CARD_VERTEX_SHADER,
  detectSoftwareGl,
} from '../utils/cardShaderProgram';
import {
  FINISH_SHADER_INDEX,
  THEME_SHADER_INDEX,
  type ThermalFieldState,
} from '../utils/shaderMath';

export interface LiveCardOptics {
  pointerX: number; // 0..100
  pointerY: number; // 0..100
  tiltX: number; // deg
  tiltY: number; // deg
  thermal: ThermalFieldState;
  isHoveringThermal?: boolean;
}

interface HoloShaderCanvasProps {
  card: CardDefinition;
  finishId: FinishId;
  pointerX: number; // 0..100
  pointerY: number; // 0..100
  tiltX: number; // deg
  tiltY: number; // deg
  uvLightActive?: boolean;
  lightsOffActive?: boolean;
  thermalPoint?: { x: number; y: number; heat: number };
  thermalActive?: boolean;
  resolutionScale?: number;
  liveOpticsRef?: MutableRefObject<LiveCardOptics | null>;
  onRequestRenderReady?: (fn: (() => void) | null) => void;
  onReadyStateChange?: (ready: boolean) => void;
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

export function HoloShaderCanvas({
  card,
  finishId,
  pointerX,
  pointerY,
  tiltX,
  tiltY,
  uvLightActive = false,
  lightsOffActive = false,
  thermalPoint = { x: 50, y: 50, heat: 0 },
  thermalActive = false,
  resolutionScale = 1,
  liveOpticsRef,
  onRequestRenderReady,
  onReadyStateChange,
}: HoloShaderCanvasProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  const stateRef = useRef({
    pointerX,
    pointerY,
    tiltX,
    tiltY,
    uvLightActive,
    lightsOffActive,
    thermalPoint,
    thermalActive,
    finishMode: FINISH_SHADER_INDEX[finishId],
    themeMode: THEME_SHADER_INDEX[card.customShaderTheme ?? 'default'],
  });

  stateRef.current = {
    pointerX,
    pointerY,
    tiltX,
    tiltY,
    uvLightActive,
    lightsOffActive,
    thermalPoint,
    thermalActive,
    finishMode: FINISH_SHADER_INDEX[finishId],
    themeMode: THEME_SHADER_INDEX[card.customShaderTheme ?? 'default'],
  };

  const liveRefHolder = useRef(liveOpticsRef);
  liveRefHolder.current = liveOpticsRef;
  const readyCallbackRef = useRef(onRequestRenderReady);
  readyCallbackRef.current = onRequestRenderReady;
  const readyStateCallbackRef = useRef(onReadyStateChange);
  readyStateCallbackRef.current = onReadyStateChange;
  const resolutionScaleRef = useRef(resolutionScale);
  resolutionScaleRef.current = resolutionScale;

  const requestRenderRef = useRef<() => void>(() => {});
  const updateSizeRef = useRef<() => void>(() => {});
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const isSoftwareGlRef = useRef(false);
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ownedTexturesRef = useRef<THREE.Texture[]>([]);
  const readyCardIdRef = useRef<string>('');
  const notifiedReadyCardRef = useRef<string>('');
  const placeholderTexRef = useRef<THREE.DataTexture | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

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
      readyStateCallbackRef.current?.(true);
      return;
    }

    rendererRef.current = renderer;
    // Fragment shader handles sRGB artwork fidelity + soft highlight compression before colorspace_fragment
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
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const placeholderTex = new THREE.DataTexture(new Uint8Array([20, 20, 22, 255]), 1, 1);
    placeholderTex.needsUpdate = true;
    placeholderTexRef.current = placeholderTex;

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
        uFinishMode: { value: stateRef.current.finishMode },
        uThemeMode: { value: stateRef.current.themeMode },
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
    materialRef.current = material;

    const geometry = new THREE.PlaneGeometry(2, 2);
    const quad = new THREE.Mesh(geometry, material);
    scene.add(quad);

    const updateSize = () => {
      const baseDpr = isSoftwareGl ? 1 : Math.max(window.devicePixelRatio || 1, 1.5);
      const effectiveDpr = Math.min(
        isSoftwareGl ? 2 : 3.25,
        baseDpr * Math.max(1, resolutionScaleRef.current)
      );
      renderer.setPixelRatio(effectiveDpr);
      const w = Math.max(2, container.clientWidth);
      const h = Math.max(2, container.clientHeight);
      renderer.setSize(w, h, false);
    };
    updateSizeRef.current = updateSize;
    updateSize();

    const ro = new ResizeObserver(() => {
      updateSize();
      requestRender();
    });
    ro.observe(container);

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let renderBusy = false;
    let renderDirty = false;
    const startMs = performance.now();

    function syncUniforms(nowMs: number) {
      const s = stateRef.current;
      const live = liveRefHolder.current?.current ?? null;
      const px = live ? live.pointerX : s.pointerX;
      const py = live ? live.pointerY : s.pointerY;
      const tx = live ? live.tiltX : s.tiltX;
      const ty = live ? live.tiltY : s.tiltY;

      material.uniforms.uPointer.value.set(px / 100, py / 100);
      material.uniforms.uTilt.value.set(tx, ty);

      const n0 = live?.thermal.nodes[0] ?? {
        x: s.thermalPoint.x / 100,
        y: s.thermalPoint.y / 100,
        heat: s.thermalPoint.heat,
        age: 0,
      };
      const n1 = live?.thermal.nodes[1] ?? { x: 0.5, y: 0.5, heat: 0, age: 0 };
      const n2 = live?.thermal.nodes[2] ?? { x: 0.5, y: 0.5, heat: 0, age: 0 };
      const n3 = live?.thermal.nodes[3] ?? { x: 0.5, y: 0.5, heat: 0, age: 0 };

      material.uniforms.uThermal0.value.set(n0.x, n0.y, n0.heat, n0.age);
      material.uniforms.uThermal1.value.set(n1.x, n1.y, n1.heat, n1.age);
      material.uniforms.uThermal2.value.set(n2.x, n2.y, n2.heat, n2.age);
      material.uniforms.uThermal3.value.set(n3.x, n3.y, n3.heat, n3.age);
      material.uniforms.uThermalPos.value.set(n0.x, n0.y);
      material.uniforms.uHeat.value = s.thermalActive ? 1.0 : n0.heat;
      material.uniforms.uThermalActive.value = s.thermalActive ? 1.0 : 0.0;

      material.uniforms.uTime.value = (nowMs - startMs) * 0.001;
      material.uniforms.uFinishMode.value = s.finishMode;
      material.uniforms.uThemeMode.value = s.themeMode;
      material.uniforms.uUvActive.value = s.uvLightActive ? 1.0 : 0.0;
      material.uniforms.uLightsOff.value = s.lightsOffActive ? 1.0 : 0.0;
    }

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (status === gl.UNSIGNALED) {
            timerId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            timerId = window.setTimeout(cb, 80);
          }
        };
        timerId = window.setTimeout(poll, 5);
      } else {
        timerId = window.setTimeout(cb, 80);
      }
    }

    function drawFrame() {
      if (disposed) return;
      const now = performance.now();
      syncUniforms(now);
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

      const animActive = needsContinuousAnimation(
        s.finishMode,
        s.themeMode,
        s.uvLightActive,
        s.thermalActive || hasNodeHeat,
        s.lightsOffActive
      );

      const done = () => {
        renderBusy = false;
        if (disposed) return;
        if (renderDirty || animActive) {
          renderDirty = false;
          requestRender();
        }
      };

      if (isSoftwareGl) {
        afterDraw(done);
      } else if (animActive) {
        rafId = window.requestAnimationFrame(done);
      } else {
        done();
      }
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      rafId = window.requestAnimationFrame(drawFrame);
    }

    requestRenderRef.current = requestRender;
    readyCallbackRef.current?.(requestRender);
    requestRender();

    return () => {
      disposed = true;
      readyCallbackRef.current?.(null);
      updateSizeRef.current = () => {};
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      ro.disconnect();
      ownedTexturesRef.current.forEach((t) => t.dispose());
      ownedTexturesRef.current = [];
      placeholderTex.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
      rendererRef.current = null;
      canvasRef.current = null;
      placeholderTexRef.current = null;
      materialRef.current = null;
    };
  }, []);

  useEffect(() => {
    const material = materialRef.current;
    const renderer = rendererRef.current;
    if (!material || !renderer) return;
    let cancelled = false;

    const releaseOwned = () => {
      ownedTexturesRef.current.forEach((t) => t.dispose());
      ownedTexturesRef.current = [];
    };

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
    const maxTexDim = isSoftwareGlRef.current
      ? 2048
      : Math.min(2560, renderer.capabilities.maxTextureSize || 2560);

    const configureTexture = (tex: THREE.Texture) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = maxAniso;
      tex.needsUpdate = true;
    };

    if (card.imageUrl) {
      readyCardIdRef.current = '';
      notifiedReadyCardRef.current = '';
      readyStateCallbackRef.current?.(false);
      if (canvasRef.current) {
        canvasRef.current.style.opacity = '0';
        canvasRef.current.dataset.renderedCard = '';
      }
      if (placeholderTexRef.current) {
        material.uniforms.uMap.value = placeholderTexRef.current;
        material.uniforms.uMapLeft.value = placeholderTexRef.current;
        material.uniforms.uMapRight.value = placeholderTexRef.current;
      }

      return loadCardImage(
        card.imageUrl,
        (img) => {
          if (cancelled) return;
          const texSource = prepareCardTextureSource(img, maxTexDim);
          const texW =
            texSource instanceof HTMLCanvasElement ? texSource.width : img.naturalWidth || 512;
          const texH =
            texSource instanceof HTMLCanvasElement ? texSource.height : img.naturalHeight || 716;

          const tex = new THREE.Texture(texSource);
          configureTexture(tex);

          releaseOwned();
          ownedTexturesRef.current = [tex];
          material.uniforms.uMap.value = tex;
          material.uniforms.uMapLeft.value = tex;
          material.uniforms.uMapRight.value = tex;
          material.uniforms.uHasPhaseMaps.value = 0.0;
          material.uniforms.uTexelSize.value.set(1 / texW, 1 / texH);

          if (img.naturalWidth && img.naturalHeight) {
            const [sx, sy, ox, oy] = computeCoverUvRect(
              img.naturalWidth,
              img.naturalHeight,
              card.imagePosition,
              card.imageScale ?? 1
            );
            material.uniforms.uArtUv.value.set(sx, sy, ox, oy);
          } else {
            material.uniforms.uArtUv.value.set(1, 1, 0, 0);
          }
          readyCardIdRef.current = card.id;
          requestRenderRef.current();
        },
        () => {
          if (!cancelled) {
            readyStateCallbackRef.current?.(true);
          }
        }
      );
    } else {
      releaseOwned();
      const centerCanvas = renderCardBaseCanvas(card, finishId, 0, lightsOffActive);
      const centerTex = new THREE.CanvasTexture(centerCanvas);
      configureTexture(centerTex);

      const created: THREE.Texture[] = [centerTex];
      material.uniforms.uMap.value = centerTex;
      material.uniforms.uTexelSize.value.set(1 / centerCanvas.width, 1 / centerCanvas.height);
      material.uniforms.uArtUv.value.set(1, 1, 0, 0);

      if (finishId === 'lenticular') {
        const leftTex = new THREE.CanvasTexture(renderCardBaseCanvas(card, finishId, -1, lightsOffActive));
        const rightTex = new THREE.CanvasTexture(renderCardBaseCanvas(card, finishId, 1, lightsOffActive));
        configureTexture(leftTex);
        configureTexture(rightTex);
        created.push(leftTex, rightTex);
        material.uniforms.uMapLeft.value = leftTex;
        material.uniforms.uMapRight.value = rightTex;
        material.uniforms.uHasPhaseMaps.value = 1.0;
      } else {
        material.uniforms.uMapLeft.value = centerTex;
        material.uniforms.uMapRight.value = centerTex;
        material.uniforms.uHasPhaseMaps.value = 0.0;
      }

      ownedTexturesRef.current = created;
      readyCardIdRef.current = card.id;
      requestRenderRef.current();
    }

    return () => {
      cancelled = true;
    };
  }, [card, finishId, lightsOffActive]);

  useEffect(() => {
    updateSizeRef.current();
    requestRenderRef.current();
  }, [resolutionScale]);

  useEffect(() => {
    requestRenderRef.current();
  }, [
    finishId,
    pointerX,
    pointerY,
    tiltX,
    tiltY,
    uvLightActive,
    lightsOffActive,
    thermalPoint.x,
    thermalPoint.y,
    thermalPoint.heat,
    thermalActive,
  ]);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none z-10 overflow-hidden"
    />
  );
}
