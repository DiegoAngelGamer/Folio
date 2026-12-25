import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { PackSpec, RarityTier } from '../types/cards';
import { detectSoftwareGl } from '../utils/cardShaderProgram';
import {
  detectHardwareAcceleration,
  isPerformanceModeActive,
  subscribePerformanceMode,
} from '../utils/hardwareAcceleration';
import { clamp01, getPackBurstProfile } from '../utils/packPhysics';
import {
  renderPackBackCanvas,
  renderPackFrontCanvas,
  subscribePackTextureRefresh,
} from '../utils/packWrapperTexture';
import { dampValue } from '../utils/shaderMath';

interface Pack3DWrapperProps {
  pack: PackSpec;
  lightLeakColor: string;
  lightLeakSecondaryColor?: string;
  isPrismaticLeak?: boolean;
  rarityRank?: number; // 1..5
  topCardEdgeColor: string;
  rarityTier: RarityTier;
  tearProgress: number; // 0..100
  targetTiltX: number; // deg
  targetTiltY: number; // deg
  flipped: boolean;
  isTearingBurst: boolean;
  slitFlashT: number; // 0..1
  capFlyT: number; // 0..1
  wrapperDropT: number; // 0..1
  cardsRiseT: number; // 0..1
  hitstopActive: boolean;
  tremorIntensity: number; // 0..1
  tearDirection?: 1 | -1;
}

const FOIL_VERTEX_SHADER = `
  uniform float uTime;
  uniform float uTearProgress;
  uniform float uTearDir;
  uniform float uIsCap;
  uniform float uIsBack;
  uniform float uCapFly;
  uniform float uTremor;
  uniform vec2 uPointer;

  varying vec2 vUv;
  varying vec3 vNormalDir;
  varying vec3 vViewPos;
  varying float vCrease;
  varying float vTearLocal;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Normalize body vs cap UV Y (body: 0..0.80, cap: 0.80..1.0)
    float u = uv.x;
    float v = uv.y;

    // Heat-crimped top & bottom pinches
    float bottomCrimp = smoothstep(0.085, 0.0, v);
    float topCrimp = smoothstep(0.915, 1.0, v);
    float crimpMask = max(bottomCrimp, topCrimp);

    // Inflated pillow profile across width & height
    float sinX = pow(max(0.001, sin(clamp(u, 0.0, 1.0) * 3.14159265)), 0.72);
    float sinY = pow(max(0.001, sin(clamp((v - 0.065) / 0.87, 0.0, 1.0) * 3.14159265)), 0.58);
    float pocketMask = smoothstep(0.06, 0.14, u) * smoothstep(0.94, 0.86, u)
                     * smoothstep(0.07, 0.14, v) * smoothstep(0.84, 0.76, v);
    float pillow = (sinX * sinY * 0.21 + 0.048 * pocketMask) * (1.0 - crimpMask);

    // Diagonal foil tension wrinkles & strictly outward heat-seal crimp ribs (zero front/back intersection)
    float tensionA = sin(u * 19.0 + v * 12.0) * 0.009 * (1.0 - sinX * 0.65);
    float tensionB = cos(u * 15.0 - v * 16.0) * 0.007 * (1.0 - sinY * 0.55);
    float crimpRibs = (0.011 + abs(sin(u * 130.0)) * 0.007) * crimpMask;
    float backSeamRidge = exp(-pow((u - 0.5) * 32.0, 2.0)) * 0.012 * (1.0 - crimpMask) * step(0.5, uIsBack) * (1.0 - uIsCap);
    float crease = tensionA + tensionB;
    vCrease = crease + crimpRibs * 0.65 + backSeamRidge * 0.4;

    float sideSign = uIsBack > 0.5 ? -1.0 : 1.0;
    pos.z += (0.008 + pillow + crease + crimpRibs + backSeamRidge) * sideSign;

    // Progressive tear curl along seam using oriented X so either left-to-right or right-to-left tears peel cleanly
    float rawSeamX = clamp((pos.x / 2.12) + 0.5, 0.0, 1.0);
    float seamX = uTearDir < 0.0 ? (1.0 - rawSeamX) : rawSeamX;
    float tearSweep = clamp((uTearProgress * 1.24 - seamX) * 3.1, 0.0, 1.0);
    vTearLocal = tearSweep;

    if (uIsCap > 0.5) {
      float capV = clamp((v - 0.80) / 0.20, 0.0, 1.0);
      float curlAngle = tearSweep * 1.95 * capV;
      // Curl upper tear strip forward/backward and curl upward like real aluminized foil
      pos.y += sin(curlAngle) * 0.22 * tearSweep + tearSweep * 0.14 * capV;
      pos.z += (1.0 - cos(curlAngle)) * 0.34 * sideSign + tearSweep * 0.18 * capV * sideSign;
      pos.x += (u - 0.5) * 0.03 * tearSweep;
      // Subtle crinkle vibration while tearing
      float crinkle = (hash(vec2(floor(u * 24.0), floor(uTime * 18.0))) - 0.5) * 0.025 * tearSweep * (1.0 - uCapFly);
      pos.z += crinkle;

      // Launch torn cap upward & spin in tear direction during burst phase
      if (uCapFly > 0.001) {
        float fly = uCapFly;
        pos.y += fly * 2.55;
        pos.x += fly * 0.42 * uTearDir;
        pos.z += fly * 0.65 * sideSign;
        float spin = fly * 2.4;
        float cy = pos.y - 1.15;
        float cz = pos.z;
        pos.y = 1.15 + cy * cos(spin) - cz * sin(spin);
        pos.z = cy * sin(spin) + cz * cos(spin);
      }
    } else {
      // Lower body lip slightly parts open at the tear line as foil peels away
      float lipZone = smoothstep(0.68, 0.80, v);
      pos.z += lipZone * tearSweep * 0.14 * sideSign;
      pos.y -= lipZone * tearSweep * 0.02;
    }

    // Subtle vibration tremor on heavy pulls
    if (uTremor > 0.001) {
      pos.x += sin(uTime * 54.0) * 0.018 * uTremor;
      pos.y += cos(uTime * 47.0) * 0.012 * uTremor;
    }

    // Compute analytic finite-difference surface normal perturbation from pillow + crease
    vec3 perturbedNormal = normalize(normal + vec3(
      -cos(u * 3.14159265) * 0.36 * sideSign - cos(u * 19.0 + v * 12.0) * 0.22,
      -cos(clamp((v - 0.06) / 0.88, 0.0, 1.0) * 3.14159265) * 0.24 * sideSign,
      0.0
    ));

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalDir = normalize(normalMatrix * perturbedNormal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FOIL_FRAGMENT_SHADER = `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform float uTearProgress;
  uniform float uTearDir;
  uniform float uAlpha;
  uniform float uIsCap;
  uniform float uIsBack;
  uniform vec3 uLeakColor;
  uniform vec3 uLeakColor2;
  uniform float uIsPrismatic;
  uniform float uRarityIntensity;
  uniform vec2 uPointer;

  varying vec2 vUv;
  varying vec3 vNormalDir;
  varying vec3 vViewPos;
  varying float vCrease;
  varying float vTearLocal;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    vec3 N = normalize(vNormalDir);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(vViewPos);

    // Studio key light + pointer-steered anisotropic sweep light
    vec3 lightDir = normalize(vec3(
      (uPointer.x - 0.5) * 2.2 + 0.35,
      (uPointer.y - 0.5) * -1.8 + 0.55,
      1.15
    ));
    vec3 H = normalize(lightDir + V);
    float ndl = max(dot(N, lightDir), 0.0);
    float ndh = max(dot(N, H), 0.0);
    float ndv = max(dot(N, V), 0.0);

    // Anisotropic brushed metal sheen along horizontal wrap direction
    float anisoStreak = pow(ndh, 14.0) * 0.45 + pow(ndh, 52.0) * 0.65;
    float brushedGrain = sin(vUv.x * 380.0) * 0.03 + vCrease * 9.5;
    float fresnel = pow(1.0 - ndv, 3.2);

    // Subtle thin-film holographic edge glint on metallic foil
    vec3 prismTint = 0.5 + 0.5 * cos(6.28318 * (vUv.x * 1.4 + vUv.y * 0.8 + ndv * 0.7 + vec3(0.0, 0.33, 0.67)));

    vec3 baseCol = tex.rgb * (0.64 + ndl * 0.54);
    vec3 specular = vec3(1.0, 0.99, 0.97) * (anisoStreak + clamp(brushedGrain, -0.05, 0.14));
    vec3 rimCol = mix(vec3(0.88, 0.91, 0.96), prismTint, 0.36) * fresnel * 0.45;

    vec3 finalCol = baseCol + specular * (0.55 + tex.r * 0.35) + rimCol;

    // Internal volumetric light leak bleeding onto the tear lip scaled by max pack rarity
    float distFromSeam = abs(vUv.y - 0.80);
    float rawFrontX = uIsBack > 0.5 ? 1.0 - vUv.x : vUv.x;
    float cutX = uTearDir < 0.0 ? (1.0 - rawFrontX) : rawFrontX;
    vec3 prismSeam = 0.56 + 0.44 * cos(6.28318 * (cutX * 1.9 - uTime * 0.85 + vec3(0.0, 0.33, 0.67)));
    vec3 activeLeakCol = uIsPrismatic > 0.5
      ? prismSeam
      : mix(uLeakColor, uLeakColor2, clamp(sin(cutX * 6.28318 + uTime * 1.4) * 0.5 + 0.5, 0.0, 1.0));

    float seamGlow = exp(-distFromSeam * 28.0) * vTearLocal * clamp((uTearProgress - 0.08) * 1.4, 0.0, 1.0);
    finalCol += activeLeakCol * seamGlow * (0.95 + uRarityIntensity * 0.58);

    // Crisp metallic white-hot rim right along the active tear point (oriented left->right or right->left)
    float activeCutPos = uTearProgress * 1.1;
    float tearSpark = exp(-abs(cutX - activeCutPos) * 24.0) * exp(-distFromSeam * 42.0) * step(0.04, uTearProgress) * step(uTearProgress, 0.96);
    finalCol += mix(vec3(1.0), activeLeakCol, 0.55) * tearSpark * (1.35 + uRarityIntensity * 0.55);

    gl_FragColor = vec4(finalCol, tex.a * uAlpha);
  }
`;

const LEAK_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const LEAK_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uTearProgress;
  uniform float uTearDir;
  uniform float uFlash;
  uniform vec3 uLeakColor;
  uniform vec3 uLeakColor2;
  uniform float uIsPrismatic;
  uniform float uRarityIntensity;
  varying vec2 vUv;

  void main() {
    // Orient coordinate along tear direction (left->right or right->left)
    float seamUvX = uTearDir < 0.0 ? (1.0 - vUv.x) : vUv.x;
    // Physical pack width (2.12 / 7.20) maps to 0.353 .. 0.647 inside this generous glow plane
    float packStart = 0.353;
    float packEnd = 0.647;
    float activeEnd = mix(packStart, packEnd, clamp(uTearProgress * 1.06, 0.0, 1.0));

    float xSlit = smoothstep(packStart - 0.028, packStart + 0.022, seamUvX)
                * (1.0 - smoothstep(activeEnd - 0.04, activeEnd + 0.032, seamUvX));
    float xHalo = smoothstep(0.04, 0.32, seamUvX)
                * (1.0 - smoothstep(activeEnd + 0.06, 0.96, seamUvX));
    if (uFlash > 0.01) {
      float mixF = clamp(uFlash * 1.75, 0.0, 1.0);
      float fullSlit = smoothstep(0.24, 0.38, vUv.x) * smoothstep(0.76, 0.62, vUv.x);
      float fullHalo = smoothstep(0.04, 0.34, vUv.x) * smoothstep(0.96, 0.66, vUv.x);
      xSlit = mix(xSlit, fullSlit, mixF);
      xHalo = mix(xHalo, fullHalo, mixF);
    }

    // Seam sits at vUv.y = 0.445 of the 7.2 x 6.4 plane (giving plenty of overhead bloom room)
    float dy = (vUv.y - 0.445) * 2.0;
    float dx = (vUv.x - 0.5) * 2.0;
    float rad = length(vec2(dx * 0.92, dy));

    float slitCore = exp(-abs(dy) * (24.0 - min(11.0, uFlash * 10.5))) * xSlit;
    float rayOriginX = mix(packStart + 0.04, 0.5, clamp(uTearProgress * 0.85 + uFlash, 0.0, 1.0));
    float rayAngle = atan(dy * 0.58, seamUvX - rayOriginX);
    float rayFreq = uIsPrismatic > 0.5 ? 18.0 : (8.0 + uRarityIntensity * 6.0);
    float rays = 0.62 + 0.38 * sin(rayAngle * rayFreq + uTime * 3.1) * cos(rayAngle * (rayFreq * 0.5) - uTime * 2.1);

    float radialHalo = exp(-rad * rad * (5.2 - min(3.2, uFlash * 2.2))) * rays * xHalo;
    float outerMist = exp(-rad * (2.8 - min(1.4, uFlash * 0.98))) * (0.45 + 0.55 * rays);

    // Guarantee smooth falloff to exact 0.000 before reaching any plane edge (zero box clip)
    float edgeFade = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x)
                   * smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.76, vUv.y);

    float rarityBoost = mix(0.45, 1.48, clamp((uRarityIntensity - 0.4) / 1.1, 0.0, 1.0));
    float power = (clamp((uTearProgress - 0.06) * 1.35, 0.0, 1.0) * 0.92 * rarityBoost) + uFlash * 1.95;

    vec3 baseMix = mix(uLeakColor, uLeakColor2, clamp(rays * 0.65 + (1.0 - slitCore) * 0.35, 0.0, 1.0));
    vec3 prismRainbow = 0.55 + 0.45 * cos(6.28318 * (rayAngle * 0.48 + rad * 0.85 - uTime * 0.7 + vec3(0.0, 0.33, 0.67)));
    vec3 chosenLeak = uIsPrismatic > 0.5 ? prismRainbow : baseMix;

    vec3 col = mix(chosenLeak, vec3(1.0), clamp(slitCore * 0.72 + uFlash * 0.38, 0.0, 1.0));
    float alpha = clamp((slitCore * 1.15 + radialHalo * 0.88 + outerMist * 0.46) * power * edgeFade, 0.0, 1.0);

    gl_FragColor = vec4(col, alpha);
  }
`;

const PARTICLE_VERTEX_SHADER = `
  attribute float aSize;
  attribute float aAlpha;
  attribute float aPhase;
  varying float vAlpha;
  varying float vPhase;

  void main() {
    vAlpha = aAlpha;
    vPhase = aPhase;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (275.0 / max(1.0, -mvPos.z));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const PARTICLE_FRAGMENT_SHADER = `
  uniform vec3 uColor;
  uniform vec3 uColor2;
  uniform float uIsPrismatic;
  uniform float uTime;
  varying float vAlpha;
  varying float vPhase;

  void main() {
    vec2 p = gl_PointCoord - vec2(0.5);
    float d = length(p);
    if (d > 0.5) discard;
    // Crisp 4-point star glint + core
    float star = exp(-abs(p.x) * 10.0) * exp(-abs(p.y) * 2.6) + exp(-abs(p.y) * 10.0) * exp(-abs(p.x) * 2.6);
    float core = smoothstep(0.45, 0.0, d);
    float twinkle = 0.65 + 0.35 * sin(uTime * 11.0 + vPhase);
    vec3 prismCol = 0.55 + 0.45 * cos(6.28318 * (vPhase * 0.35 + uTime * 0.55 + vec3(0.0, 0.33, 0.67)));
    vec3 tierCol = mix(uColor, uColor2, 0.5 + 0.5 * sin(vPhase * 2.3));
    vec3 col = mix(uIsPrismatic > 0.5 ? prismCol : tierCol, vec3(1.0), core * 0.65);
    gl_FragColor = vec4(col, clamp((core * 0.8 + star * 0.78) * vAlpha * twinkle, 0.0, 1.0));
  }
`;

const MAX_PARTICLES = 280;

export function Pack3DWrapperCanvas(props: Pack3DWrapperProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  const texturesRef = useRef<{
    front: THREE.CanvasTexture | null;
    back: THREE.CanvasTexture | null;
    packId: string;
  }>({ front: null, back: null, packId: '' });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let isPerfMode = detectSoftwareGl();
    const width = Math.max(260, container.clientWidth || 340);
    const height = Math.max(360, container.clientHeight || 460);

    const hwStatus = detectHardwareAcceleration();
    const isHwDisabled = !hwStatus.accelerated;
    let renderer: THREE.WebGLRenderer;
    try {
      if (isHwDisabled) {
        throw new Error('hw-accel-disabled');
      }
      renderer = new THREE.WebGLRenderer({
        antialias: !isPerfMode,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      const fallbackCanvas = document.createElement('canvas');
      fallbackCanvas.width = 480;
      fallbackCanvas.height = 680;
      fallbackCanvas.style.width = '100%';
      fallbackCanvas.style.height = '100%';
      fallbackCanvas.style.objectFit = 'contain';
      fallbackCanvas.setAttribute('data-testid', 'pack-2d-fallback-canvas');
      container.innerHTML = '';
      container.appendChild(fallbackCanvas);
      const paint2d = () => {
        const p = propsRef.current;
        const src = p.flipped ? renderPackBackCanvas(p.pack) : renderPackFrontCanvas(p.pack);
        const ctx = fallbackCanvas.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, fallbackCanvas.width, fallbackCanvas.height);
        ctx.globalAlpha = 1 - clamp01(p.wrapperDropT * 1.15);
        ctx.drawImage(src, 110, 120, 260, 400);
        const leakAmt = clamp01((p.tearProgress - 8) / 82) + (p.isTearingBurst ? p.slitFlashT * 0.8 : 0);
        if (leakAmt > 0.02) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(0.95, leakAmt);
          const seamY = 198;
          const grad = ctx.createRadialGradient(240, seamY, 8, 240, seamY, 190);
          grad.addColorStop(0, '#FFFFFF');
          grad.addColorStop(0.28, p.lightLeakColor);
          grad.addColorStop(0.65, p.lightLeakSecondaryColor ?? p.lightLeakColor);
          grad.addColorStop(1, 'transparent');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, fallbackCanvas.width, fallbackCanvas.height);
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      };
      let fallbackRaf = 0;
      let stopped = false;
      const loop2d = () => {
        if (stopped) return;
        paint2d();
        fallbackRaf = window.requestAnimationFrame(loop2d);
      };
      loop2d();
      return () => {
        stopped = true;
        window.cancelAnimationFrame(fallbackRaf);
      };
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(isPerfMode ? 0.75 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.setAttribute('data-testid', 'pack-3d-canvas');
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const BLEED_SCALE = 1.72;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 45);
    camera.position.set(0, 0, 6.5 * BLEED_SCALE);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const wrapperGroup = new THREE.Group();
    rootGroup.add(wrapperGroup);

    const configurePackTex = (canvas: HTMLCanvasElement) => {
      const maxAniso = isPerfMode ? 1 : renderer.capabilities.getMaxAnisotropy();
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = !isPerfMode;
      tex.minFilter = isPerfMode ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
      tex.anisotropy = maxAniso;
      tex.needsUpdate = true;
      return tex;
    };

    // Build textures lazily: front immediately, back on demand when flipped/rotated
    const createPackFrontTexture = (pack: PackSpec) => configurePackTex(renderPackFrontCanvas(pack));
    const createPackBackTexture = (pack: PackSpec) => configurePackTex(renderPackBackCanvas(pack));

    const initFrontTex = createPackFrontTexture(propsRef.current.pack);
    const shouldInitBack =
      propsRef.current.flipped || Math.abs(propsRef.current.targetTiltY) > 55;
    const initBackTex = shouldInitBack ? createPackBackTexture(propsRef.current.pack) : null;
    texturesRef.current = {
      front: initFrontTex,
      back: initBackTex,
      packId: propsRef.current.pack.id,
    };

    // Helper to remap PlaneGeometry UV.y range so front & cap share the exact seamless wrapper texture
    const createSubPlane = (
      w: number,
      h: number,
      segW: number,
      segH: number,
      vMin: number,
      vMax: number
    ) => {
      const geo = new THREE.PlaneGeometry(w, h, segW, segH);
      const uvAttr = geo.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uvAttr.count; i++) {
        const origV = uvAttr.getY(i);
        uvAttr.setY(i, vMin + origV * (vMax - vMin));
      }
      uvAttr.needsUpdate = true;
      return geo;
    };

    const packW = 2.12;
    const totalH = 3.12;
    const seamFrac = 0.8;
    const bodyH = totalH * seamFrac;
    const capH = totalH * (1 - seamFrac);
    const bodyCenterY = -totalH / 2 + bodyH / 2;
    const capCenterY = totalH / 2 - capH / 2;

    const leakColor = new THREE.Color(propsRef.current.lightLeakColor);
    const leakColor2 = new THREE.Color(
      propsRef.current.lightLeakSecondaryColor || propsRef.current.lightLeakColor
    );

    const makeFoilMaterial = (
      tex: THREE.Texture,
      isCap: number,
      isBack: number
    ) =>
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: tex },
          uTime: { value: 0 },
          uTearProgress: { value: 0 },
          uTearDir: { value: 1 },
          uIsCap: { value: isCap },
          uIsBack: { value: isBack },
          uCapFly: { value: 0 },
          uTremor: { value: 0 },
          uAlpha: { value: 1 },
          uLeakColor: { value: leakColor.clone() },
          uLeakColor2: { value: leakColor2.clone() },
          uIsPrismatic: { value: propsRef.current.isPrismaticLeak ? 1 : 0 },
          uRarityIntensity: { value: 0.4 + ((propsRef.current.rarityRank ?? 1) - 1) * 0.28 },
          uPointer: { value: new THREE.Vector2(0.5, 0.5) },
        },
        vertexShader: FOIL_VERTEX_SHADER,
        fragmentShader: FOIL_FRAGMENT_SHADER,
        transparent: false,
        depthWrite: true,
        depthTest: true,
        side: THREE.DoubleSide,
      });

    const bodySegW = isPerfMode ? 22 : 42;
    const bodySegH = isPerfMode ? 24 : 46;
    const capSegH = isPerfMode ? 6 : 12;

    // Lower body front & back
    const bodyFrontGeo = createSubPlane(packW, bodyH, bodySegW, bodySegH, 0, seamFrac);
    const bodyBackGeo = createSubPlane(packW, bodyH, bodySegW, bodySegH, 0, seamFrac);
    bodyBackGeo.rotateY(Math.PI);

    const bodyFrontMat = makeFoilMaterial(initFrontTex, 0, 0);
    const bodyBackMat = makeFoilMaterial(initBackTex ?? initFrontTex, 0, 1);

    const bodyFrontMesh = new THREE.Mesh(bodyFrontGeo, bodyFrontMat);
    bodyFrontMesh.position.y = bodyCenterY;

    const bodyBackMesh = new THREE.Mesh(bodyBackGeo, bodyBackMat);
    bodyBackMesh.position.y = bodyCenterY;

    // Upper tear cap front & back
    const capFrontGeo = createSubPlane(packW, capH, bodySegW, capSegH, seamFrac, 1.0);
    const capBackGeo = createSubPlane(packW, capH, bodySegW, capSegH, seamFrac, 1.0);
    capBackGeo.rotateY(Math.PI);

    const capFrontMat = makeFoilMaterial(initFrontTex, 1, 0);
    const capBackMat = makeFoilMaterial(initBackTex ?? initFrontTex, 1, 1);

    const capFrontMesh = new THREE.Mesh(capFrontGeo, capFrontMat);
    capFrontMesh.position.y = capCenterY;

    const capBackMesh = new THREE.Mesh(capBackGeo, capBackMat);
    capBackMesh.position.y = capCenterY;

    wrapperGroup.add(bodyFrontMesh, bodyBackMesh, capFrontMesh, capBackMesh);

    // Internal sealed 5-card stack neatly enclosed inside the inflated foil pouch
    const deckCanvas = document.createElement('canvas');
    deckCanvas.width = 384;
    deckCanvas.height = 536;
    const dCtx = deckCanvas.getContext('2d')!;
    const dGrad = dCtx.createLinearGradient(0, 0, 384, 536);
    dGrad.addColorStop(0, '#1C1C21');
    dGrad.addColorStop(0.5, '#111114');
    dGrad.addColorStop(1, '#1E1E24');
    dCtx.fillStyle = dGrad;
    dCtx.fillRect(0, 0, 384, 536);
    dCtx.strokeStyle = 'rgba(255,255,255,0.42)';
    dCtx.lineWidth = 3;
    dCtx.strokeRect(20, 20, 344, 496);
    dCtx.strokeStyle = 'rgba(255,255,255,0.16)';
    dCtx.lineWidth = 1.5;
    dCtx.strokeRect(32, 32, 320, 472);
    // Architectural center diamond crest
    dCtx.strokeStyle = 'rgba(255,255,255,0.68)';
    dCtx.lineWidth = 2.5;
    dCtx.beginPath();
    dCtx.moveTo(192, 168);
    dCtx.lineTo(256, 268);
    dCtx.lineTo(192, 368);
    dCtx.lineTo(128, 268);
    dCtx.closePath();
    dCtx.stroke();
    dCtx.fillStyle = 'rgba(255,255,255,0.72)';
    dCtx.beginPath();
    dCtx.arc(192, 268, 10, 0, Math.PI * 2);
    dCtx.fill();
    dCtx.fillStyle = 'rgba(255,255,255,0.55)';
    dCtx.font = '600 16px "IBM Plex Mono", monospace';
    dCtx.textAlign = 'center';
    dCtx.fillText('FOLIO ARCHIVO', 192, 464);

    const deckBackTex = new THREE.CanvasTexture(deckCanvas);
    deckBackTex.colorSpace = THREE.SRGBColorSpace;
    deckBackTex.generateMipmaps = !isPerfMode;
    deckBackTex.minFilter = isPerfMode ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
    deckBackTex.anisotropy = isPerfMode ? 1 : renderer.capabilities.getMaxAnisotropy();

    const cardsGroup = new THREE.Group();
    const deckGeo = new THREE.BoxGeometry(1.42, 1.84, 0.032);
    const deckEdgeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(propsRef.current.topCardEdgeColor || '#E4E4E7'),
    });
    const deckFaceMat = new THREE.MeshBasicMaterial({
      map: deckBackTex,
    });
    const deckMesh = new THREE.Mesh(deckGeo, [
      deckEdgeMat,
      deckEdgeMat,
      deckEdgeMat,
      deckEdgeMat,
      deckFaceMat,
      deckFaceMat,
    ]);
    cardsGroup.position.set(0, bodyCenterY - 0.02, 0);
    cardsGroup.visible = false;
    cardsGroup.add(deckMesh);
    rootGroup.add(cardsGroup);

    // Oversized volumetric light leak plane at tear seam (zero edge cutoff)
    const seamWorldY = -totalH / 2 + totalH * seamFrac;
    const leakGeo = new THREE.PlaneGeometry(7.2, 6.4);
    const leakMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uTearProgress: { value: 0 },
        uTearDir: { value: 1 },
        uFlash: { value: 0 },
        uLeakColor: { value: leakColor.clone() },
        uLeakColor2: { value: leakColor2.clone() },
        uIsPrismatic: { value: propsRef.current.isPrismaticLeak ? 1 : 0 },
        uRarityIntensity: { value: 0.4 + ((propsRef.current.rarityRank ?? 1) - 1) * 0.28 },
      },
      vertexShader: LEAK_VERTEX_SHADER,
      fragmentShader: LEAK_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const leakMesh = new THREE.Mesh(leakGeo, leakMat);
    leakMesh.position.set(0, seamWorldY + 0.35, 0.16);
    leakMesh.renderOrder = 8;
    leakMesh.visible = false;
    rootGroup.add(leakMesh);

    // Three.js 3D Particle Burst along tear seam
    const particleGeo = new THREE.BufferGeometry();
    const pPositions = new Float32Array(MAX_PARTICLES * 3);
    const pSizes = new Float32Array(MAX_PARTICLES);
    const pAlphas = new Float32Array(MAX_PARTICLES);
    const pPhases = new Float32Array(MAX_PARTICLES);
    const pVelocities = new Float32Array(MAX_PARTICLES * 3);

    const seedParticles = (speedMult: number) => {
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const u = (Math.random() - 0.5) * 2.0;
        pPositions[i * 3] = u * 1.02;
        pPositions[i * 3 + 1] = seamWorldY + (Math.random() - 0.5) * 0.08;
        pPositions[i * 3 + 2] = (Math.random() - 0.5) * 0.25 + 0.08;

        const angle = (Math.random() - 0.5) * 1.9;
        const speed = (1.1 + Math.random() * 2.5) * speedMult;
        pVelocities[i * 3] = (u * 0.8 + Math.sin(angle) * 0.8) * speed;
        pVelocities[i * 3 + 1] = (0.75 + Math.random() * 1.55) * speed;
        pVelocities[i * 3 + 2] = (Math.random() - 0.2) * 1.4 * speed;

        pSizes[i] = 0.09 + Math.random() * 0.16;
        pAlphas[i] = 1.0;
        pPhases[i] = Math.random() * Math.PI * 2;
      }
      particleGeo.attributes.position.needsUpdate = true;
      particleGeo.attributes.aAlpha.needsUpdate = true;
    };

    particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    particleGeo.setAttribute('aSize', new THREE.BufferAttribute(pSizes, 1));
    particleGeo.setAttribute('aAlpha', new THREE.BufferAttribute(pAlphas, 1));
    particleGeo.setAttribute('aPhase', new THREE.BufferAttribute(pPhases, 1));
    particleGeo.setDrawRange(0, 0);

    const particleMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: leakColor.clone() },
        uColor2: { value: leakColor2.clone() },
        uIsPrismatic: { value: propsRef.current.isPrismaticLeak ? 1 : 0 },
        uTime: { value: 0 },
      },
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const particlesMesh = new THREE.Points(particleGeo, particleMat);
    particlesMesh.frustumCulled = false;
    particlesMesh.renderOrder = 9;
    rootGroup.add(particlesMesh);

    const allFoilMats = [bodyFrontMat, bodyBackMat, capFrontMat, capBackMat];
    const _colorHelper = new THREE.Color();

    // Smooth kinematic state
    let curRotX = 0;
    let curRotY = 0;
    let curPointerX = 0.5;
    let curPointerY = 0.5;
    let burstSeeded = false;
    let prevTime = performance.now();
    let elapsedTotal = 0;
    let frameId = 0;
    let disposed = false;
    let contextLost = false;

    const tick = () => {
      if (disposed || contextLost) return;
      if (typeof document !== 'undefined' && document.hidden) {
        frameId = 0;
        return;
      }
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      elapsedTotal += dt;

      const p = propsRef.current;

      // Refresh procedural pack textures if user switches pack
      if (texturesRef.current.packId !== p.pack.id) {
        const nextFront = createPackFrontTexture(p.pack);
        texturesRef.current.front?.dispose();
        texturesRef.current.back?.dispose();
        texturesRef.current = {
          front: nextFront,
          back: null,
          packId: p.pack.id,
        };
        bodyFrontMat.uniforms.uMap.value = nextFront;
        capFrontMat.uniforms.uMap.value = nextFront;
        bodyBackMat.uniforms.uMap.value = nextFront;
        capBackMat.uniforms.uMap.value = nextFront;
      }

      if (
        !texturesRef.current.back &&
        (p.flipped || Math.abs(THREE.MathUtils.radToDeg(curRotY)) > 55)
      ) {
        const nextBack = createPackBackTexture(p.pack);
        texturesRef.current.back = nextBack;
        bodyBackMat.uniforms.uMap.value = nextBack;
        capBackMat.uniforms.uMap.value = nextBack;
      }

      // Sync rarity leak & edge colors cleanly without allocating
      const isPrismVal = p.isPrismaticLeak ? 1 : 0;
      const rarityIntensityVal = 0.4 + ((p.rarityRank ?? 1) - 1) * 0.28;
      _colorHelper.set(p.lightLeakColor);
      leakMat.uniforms.uLeakColor.value.copy(_colorHelper);
      particleMat.uniforms.uColor.value.copy(_colorHelper);
      allFoilMats.forEach((m) => m.uniforms.uLeakColor.value.copy(_colorHelper));

      _colorHelper.set(p.lightLeakSecondaryColor || p.lightLeakColor);
      leakMat.uniforms.uLeakColor2.value.copy(_colorHelper);
      particleMat.uniforms.uColor2.value.copy(_colorHelper);
      allFoilMats.forEach((m) => {
        m.uniforms.uLeakColor2.value.copy(_colorHelper);
        m.uniforms.uIsPrismatic.value = isPrismVal;
        m.uniforms.uRarityIntensity.value = rarityIntensityVal;
      });
      leakMat.uniforms.uIsPrismatic.value = isPrismVal;
      leakMat.uniforms.uRarityIntensity.value = rarityIntensityVal;
      particleMat.uniforms.uIsPrismatic.value = isPrismVal;
      deckEdgeMat.color.set(p.topCardEdgeColor || '#E4E4E7');

      // Smooth damped rotation + subtle breathing float
      const targetYRad = THREE.MathUtils.degToRad(p.targetTiltY + (p.flipped ? 180 : 0));
      const targetXRad = THREE.MathUtils.degToRad(p.targetTiltX);
      curRotX = dampValue(curRotX, targetXRad, 11, dt);
      curRotY = dampValue(curRotY, targetYRad, 11, dt);
      curPointerX = dampValue(curPointerX, clamp01(0.5 + p.targetTiltY / 44), 12, dt);
      curPointerY = dampValue(curPointerY, clamp01(0.5 - p.targetTiltX / 44), 12, dt);

      const floatY = p.isTearingBurst ? 0 : Math.sin(elapsedTotal * 1.9) * 0.032;
      rootGroup.position.y = floatY;
      rootGroup.rotation.x = curRotX;
      rootGroup.rotation.y = curRotY;

      // Update uniforms across front/back/cap
      const tearNorm = clamp01(p.tearProgress / 100);
      const tearDirVal = p.tearDirection === -1 ? -1 : 1;
      const wrapperOpacity = 1 - clamp01(p.wrapperDropT * 1.15);
      const capOpacity = 1 - clamp01(p.capFlyT * 1.2);

      allFoilMats.forEach((mat) => {
        mat.uniforms.uTime.value = elapsedTotal;
        mat.uniforms.uTearProgress.value = tearNorm;
        mat.uniforms.uTearDir.value = tearDirVal;
        mat.uniforms.uCapFly.value = p.capFlyT;
        mat.uniforms.uTremor.value = p.hitstopActive ? 1.3 : p.tremorIntensity;
        mat.uniforms.uPointer.value.set(curPointerX, curPointerY);
      });

      bodyFrontMat.uniforms.uAlpha.value = wrapperOpacity;
      bodyBackMat.uniforms.uAlpha.value = wrapperOpacity;
      const bodyTransparent = wrapperOpacity < 0.995;
      if (bodyFrontMat.transparent !== bodyTransparent) {
        bodyFrontMat.transparent = bodyTransparent;
        bodyBackMat.transparent = bodyTransparent;
        bodyFrontMat.needsUpdate = true;
        bodyBackMat.needsUpdate = true;
      }
      capFrontMat.uniforms.uAlpha.value = capOpacity;
      capBackMat.uniforms.uAlpha.value = capOpacity;
      const capTransparent = capOpacity < 0.995;
      if (capFrontMat.transparent !== capTransparent) {
        capFrontMat.transparent = capTransparent;
        capBackMat.transparent = capTransparent;
        capFrontMat.needsUpdate = true;
        capBackMat.needsUpdate = true;
      }

      // Reveal internal 5-card deck only once the tear passes 28% or burst begins
      const deckRevealed = tearNorm > 0.28 || p.isTearingBurst || p.cardsRiseT > 0.001;
      cardsGroup.visible = deckRevealed;
      leakMesh.visible = tearNorm > 0.02 || p.isTearingBurst;

      // Drop lower wrapper while internal 5-card stack rises cleanly to meet Stage 3
      wrapperGroup.position.y = -p.wrapperDropT * 1.95;
      wrapperGroup.rotation.x = p.wrapperDropT * 0.18;

      const peekOffset = tearNorm > 0.3 ? clamp01((tearNorm - 0.3) / 0.7) * 0.14 : 0;
      cardsGroup.position.y = bodyCenterY - 0.06 + peekOffset + p.cardsRiseT * 0.56;
      const deckScale = 1 + p.cardsRiseT * 0.12;
      cardsGroup.scale.set(deckScale, deckScale, 1);

      // Slit light leak + burst flash
      const burstProfile = getPackBurstProfile(p.rarityTier, Boolean(p.isPrismaticLeak));
      const flashVal = p.isTearingBurst
        ? Math.sin(clamp01(p.slitFlashT) * Math.PI) * burstProfile.lightRayScale
        : 0;
      leakMat.uniforms.uTime.value = elapsedTotal;
      leakMat.uniforms.uTearProgress.value = tearNorm;
      leakMat.uniforms.uTearDir.value = tearDirVal;
      leakMat.uniforms.uFlash.value = flashVal;

      // Trigger and simulate 3D particle burst when tear snaps
      const activeCount = isPerfMode
        ? Math.min(burstProfile.particleCount, 54)
        : burstProfile.particleCount;
      if (p.isTearingBurst && !p.hitstopActive) {
        if (!burstSeeded) {
          burstSeeded = true;
          seedParticles(burstProfile.burstSpeed);
          particleGeo.setDrawRange(0, activeCount);
        }
        const posAttr = particleGeo.attributes.position as THREE.BufferAttribute;
        const alphaAttr = particleGeo.attributes.aAlpha as THREE.BufferAttribute;
        for (let i = 0; i < activeCount; i++) {
          pVelocities[i * 3] *= 1 - dt * 1.45;
          pVelocities[i * 3 + 1] -= 3.1 * dt;
          pVelocities[i * 3 + 2] *= 1 - dt * 1.45;

          pPositions[i * 3] += pVelocities[i * 3] * dt;
          pPositions[i * 3 + 1] += pVelocities[i * 3 + 1] * dt;
          pPositions[i * 3 + 2] += pVelocities[i * 3 + 2] * dt;

          pAlphas[i] = Math.max(0, pAlphas[i] - dt * 1.25);
        }
        posAttr.needsUpdate = true;
        alphaAttr.needsUpdate = true;
      } else if (!p.isTearingBurst && burstSeeded) {
        burstSeeded = false;
        particleGeo.setDrawRange(0, 0);
      }

      particleMat.uniforms.uTime.value = elapsedTotal;
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(tick);
    };

    const resumeLoop = () => {
      if (disposed || contextLost) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      if (!frameId) {
        prevTime = performance.now();
        frameId = requestAnimationFrame(tick);
      }
    };

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      contextLost = true;
      cancelAnimationFrame(frameId);
      frameId = 0;
    };

    const onContextRestored = () => {
      if (disposed) return;
      contextLost = false;
      if (texturesRef.current.front) texturesRef.current.front.needsUpdate = true;
      if (texturesRef.current.back) texturesRef.current.back.needsUpdate = true;
      deckBackTex.needsUpdate = true;
      allFoilMats.forEach((m) => {
        m.needsUpdate = true;
      });
      leakMat.needsUpdate = true;
      particleMat.needsUpdate = true;
      resumeLoop();
    };

    const onVisibilityChange = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        resumeLoop();
      }
    };

    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }

    tick();

    const unsubPerf = subscribePerformanceMode(() => {
      isPerfMode = isPerformanceModeActive();
      const w = Math.max(260, container.clientWidth || 340);
      const h = Math.max(360, container.clientHeight || 460);
      renderer.setPixelRatio(isPerfMode ? 0.75 : Math.min(window.devicePixelRatio, 2));
      renderer.setSize(w, h, false);
    });

    const unsubTexRefresh = subscribePackTextureRefresh(() => {
      if (texturesRef.current.front) {
        texturesRef.current.front.needsUpdate = true;
      }
    });

    const handleResize = () => {
      if (disposed || !container) return;
      const w = Math.max(260, container.clientWidth || 340);
      const h = Math.max(360, container.clientHeight || 460);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      unsubPerf();
      unsubTexRefresh();
      cancelAnimationFrame(frameId);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost, false);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored, false);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      window.removeEventListener('resize', handleResize);
      texturesRef.current.front?.dispose();
      texturesRef.current.back?.dispose();
      deckBackTex.dispose();
      bodyFrontGeo.dispose();
      bodyBackGeo.dispose();
      capFrontGeo.dispose();
      capBackGeo.dispose();
      deckGeo.dispose();
      leakGeo.dispose();
      particleGeo.dispose();
      allFoilMats.forEach((m) => m.dispose());
      deckEdgeMat.dispose();
      deckFaceMat.dispose();
      leakMat.dispose();
      particleMat.dispose();
      renderer.dispose();
    };
  }, []);

  return <div ref={mountRef} className="w-full h-full relative" />;
}
