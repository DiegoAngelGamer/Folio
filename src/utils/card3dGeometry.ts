import * as THREE from 'three';

export const CARD_ASPECT = 63 / 88;
export const CARD_WORLD_H = 2.0;
export const CARD_WORLD_W = CARD_WORLD_H * CARD_ASPECT;
const CARD_WORLD_D = 0.024;
const CARD_BEVEL_SIZE = 0.007;
const CARD_BEVEL_THICKNESS = 0.0055;
export const BLEED_FACTOR = 1.42;
export const CAMERA_FOV_DEG = 34;

/**
 * Maps a back-face UV (whose X axis is horizontally mirrored relative to front)
 * back into front-face image UV space so front and back alpha silhouettes align 1:1.
 */
export function computeBackMaskUv(
  backUv: readonly [number, number],
  artUvRect: readonly [number, number, number, number]
): [number, number] {
  const frontU = 1 - backUv[0];
  const frontV = backUv[1];
  const u = Math.max(0.001, Math.min(0.999, frontU * artUvRect[0] + artUvRect[2]));
  const v = Math.max(0.001, Math.min(0.999, frontV * artUvRect[1] + artUvRect[3]));
  return [u, v];
}

export function computeCardCameraDistance(
  fovDeg = CAMERA_FOV_DEG,
  cardWorldH = CARD_WORLD_H,
  bleedFactor = BLEED_FACTOR
): number {
  const frustumH = cardWorldH * bleedFactor;
  const halfFovRad = (fovDeg * Math.PI) / 360;
  return (frustumH * 0.5) / Math.tan(halfFovRad);
}

/**
 * Computes PerspectiveCamera Z distance when filling a fixed-size stage container
 * so at zoom=1 the card height equals baseCardPixelH inside stagePixelH.
 */
export function computeStageCameraDistance(
  stagePixelH: number,
  baseCardPixelH: number,
  fovDeg = CAMERA_FOV_DEG,
  cardWorldH = CARD_WORLD_H
): number {
  const safeStageH = Math.max(1, stagePixelH);
  const safeCardH = Math.max(1, baseCardPixelH);
  return computeCardCameraDistance(fovDeg, cardWorldH, safeStageH / safeCardH);
}

export const CARD_CAMERA_Z = computeCardCameraDistance();

export function parseHexToSrgbTuple(hex: string): [number, number, number] {
  const clean = hex.trim().replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return [0.75, 0.78, 0.82];
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

export interface DieCutWindowRect {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  cu: number;
  cv: number;
}

/**
 * Shared normalized [0..1] UV coordinates (bottom-up V) for the 4 pierced die-cut
 * acetate portals so 3D geometry holes, overlay foil bezels, and acetate shaders stay pixel-locked.
 */
export const DIE_CUT_WINDOWS: DieCutWindowRect[] = [
  { u0: 0.068, v0: 0.755, u1: 0.228, v1: 0.905, cu: 0.026, cv: 0.020 }, // Top-Left Portal
  { u0: 0.772, v0: 0.755, u1: 0.932, v1: 0.905, cu: 0.026, cv: 0.020 }, // Top-Right Portal
  { u0: 0.068, v0: 0.215, u1: 0.238, v1: 0.315, cu: 0.022, cv: 0.017 }, // Lower-Left Sight Window
  { u0: 0.762, v0: 0.215, u1: 0.932, v1: 0.315, cu: 0.022, cv: 0.017 }, // Lower-Right Sight Window
];

function appendDieCutOuterPerimeter(
  shape: THREE.Shape,
  halfW: number,
  halfH: number
) {
  const cutX = CARD_WORLD_W * (16 / 260);
  const cutY = CARD_WORLD_H * (16 / 363);
  const notchY = CARD_WORLD_H * (22 / 363);
  const notchIn = CARD_WORLD_W * (8.5 / 260);
  const crownW = CARD_WORLD_W * (28 / 260);
  const crownDip = CARD_WORLD_H * (3.5 / 363);

  shape.moveTo(-halfW + cutX, halfH);
  shape.lineTo(-crownW, halfH);
  shape.lineTo(-crownW * 0.68, halfH - crownDip);
  shape.lineTo(crownW * 0.68, halfH - crownDip);
  shape.lineTo(crownW, halfH);
  shape.lineTo(halfW - cutX, halfH);
  shape.lineTo(halfW, halfH - cutY);
  shape.lineTo(halfW, notchY);
  shape.lineTo(halfW - notchIn, notchY * 0.38);
  shape.lineTo(halfW - notchIn, -notchY * 0.38);
  shape.lineTo(halfW, -notchY);
  shape.lineTo(halfW, -halfH + cutY);
  shape.lineTo(halfW - cutX, -halfH);
  shape.lineTo(crownW, -halfH);
  shape.lineTo(crownW * 0.68, -halfH + crownDip);
  shape.lineTo(-crownW * 0.68, -halfH + crownDip);
  shape.lineTo(-crownW, -halfH);
  shape.lineTo(-halfW + cutX, -halfH);
  shape.lineTo(-halfW, -halfH + cutY);
  shape.lineTo(-halfW, -notchY);
  shape.lineTo(-halfW + notchIn, -notchY * 0.38);
  shape.lineTo(-halfW + notchIn, notchY * 0.38);
  shape.lineTo(-halfW, notchY);
  shape.lineTo(-halfW, halfH - cutY);
  shape.closePath();
}

function createCardOutlineShape(isDieCut: boolean): THREE.Shape {
  const halfW = CARD_WORLD_W * 0.5 - CARD_BEVEL_SIZE;
  const halfH = CARD_WORLD_H * 0.5 - CARD_BEVEL_SIZE;
  const shape = new THREE.Shape();

  if (isDieCut) {
    appendDieCutOuterPerimeter(shape, halfW, halfH);

    // Pierced architectural aperture holes (CCW winding opposite CW outer contour)
    for (const w of DIE_CUT_WINDOWS) {
      const x0 = (w.u0 - 0.5) * CARD_WORLD_W;
      const x1 = (w.u1 - 0.5) * CARD_WORLD_W;
      const y0 = (w.v0 - 0.5) * CARD_WORLD_H;
      const y1 = (w.v1 - 0.5) * CARD_WORLD_H;
      const cx = w.cu * CARD_WORLD_W;
      const cy = w.cv * CARD_WORLD_H;

      const hole = new THREE.Path();
      hole.moveTo(x0 + cx, y0);
      hole.lineTo(x1 - cx, y0);
      hole.lineTo(x1, y0 + cy);
      hole.lineTo(x1, y1 - cy);
      hole.lineTo(x1 - cx, y1);
      hole.lineTo(x0 + cx, y1);
      hole.lineTo(x0, y1 - cy);
      hole.lineTo(x0, y0 + cy);
      hole.closePath();
      shape.holes.push(hole);
    }
    return shape;
  }

  // Standard 63:88 trading card with crisp 4px corner radius
  const r = CARD_WORLD_W * (4.2 / 260);
  shape.moveTo(-halfW + r, halfH);
  shape.lineTo(halfW - r, halfH);
  shape.quadraticCurveTo(halfW, halfH, halfW, halfH - r);
  shape.lineTo(halfW, -halfH + r);
  shape.quadraticCurveTo(halfW, -halfH, halfW - r, -halfH);
  shape.lineTo(-halfW + r, -halfH);
  shape.quadraticCurveTo(-halfW, -halfH, -halfW, -halfH + r);
  shape.lineTo(-halfW, halfH - r);
  shape.quadraticCurveTo(-halfW, halfH, -halfW + r, halfH);
  shape.closePath();
  return shape;
}

/**
 * Splits an extruded beveled card slab into 3 crisp material groups:
 * 0 -> Front Face (+Z, planar [0..1] UVs)
 * 1 -> Back Face (-Z, horizontally mirrored [0..1] UVs so text reads correctly when flipped 180deg)
 * 2 -> Beveled Metallic Rim Edge (outer perimeter + interior pierced aperture walls)
 */
export function buildCardSlabGeometry(isDieCut: boolean): THREE.BufferGeometry {
  const shape = createCardOutlineShape(isDieCut);
  const coreDepth = Math.max(0.004, CARD_WORLD_D - CARD_BEVEL_THICKNESS * 2);

  const extruded = new THREE.ExtrudeGeometry(shape, {
    depth: coreDepth,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: CARD_BEVEL_SIZE,
    bevelThickness: CARD_BEVEL_THICKNESS,
    curveSegments: 4,
  });

  // Center slab symmetrically along Z around 0
  extruded.translate(0, 0, -coreDepth * 0.5);
  extruded.computeVertexNormals();

  const geom = extruded.index ? extruded.toNonIndexed() : extruded;
  if (geom !== extruded) {
    extruded.dispose();
  }
  geom.computeVertexNormals();

  const posAttr = geom.getAttribute('position') as THREE.BufferAttribute;
  const normAttr = geom.getAttribute('normal') as THREE.BufferAttribute;
  const uvAttr = geom.getAttribute('uv') as THREE.BufferAttribute;
  const vertCount = posAttr.count;

  const frontTris: number[] = [];
  const backTris: number[] = [];
  const rimTris: number[] = [];

  for (let i = 0; i < vertCount; i += 3) {
    const avgNz = (normAttr.getZ(i) + normAttr.getZ(i + 1) + normAttr.getZ(i + 2)) / 3;
    if (avgNz > 0.62) {
      frontTris.push(i, i + 1, i + 2);
    } else if (avgNz < -0.62) {
      backTris.push(i, i + 1, i + 2);
    } else {
      rimTris.push(i, i + 1, i + 2);
    }
  }

  // Reorder attributes cleanly into 3 contiguous draw groups [front, back, rim]
  const orderedCount = frontTris.length + backTris.length + rimTris.length;
  const newPos = new Float32Array(orderedCount * 3);
  const newNorm = new Float32Array(orderedCount * 3);
  const newUv = new Float32Array(orderedCount * 2);

  const writeBucket = (indices: number[], offset: number, uvMode: 'front' | 'back' | 'rim'): number => {
    for (let k = 0; k < indices.length; k++) {
      const src = indices[k];
      const dst = offset + k;
      const x = posAttr.getX(src);
      const y = posAttr.getY(src);
      const z = posAttr.getZ(src);
      newPos[dst * 3] = x;
      newPos[dst * 3 + 1] = y;
      newPos[dst * 3 + 2] = z;

      newNorm[dst * 3] = normAttr.getX(src);
      newNorm[dst * 3 + 1] = normAttr.getY(src);
      newNorm[dst * 3 + 2] = normAttr.getZ(src);

      const uRaw = (x + CARD_WORLD_W * 0.5) / CARD_WORLD_W;
      const vRaw = (y + CARD_WORLD_H * 0.5) / CARD_WORLD_H;
      if (uvMode === 'front') {
        newUv[dst * 2] = Math.max(0, Math.min(1, uRaw));
        newUv[dst * 2 + 1] = Math.max(0, Math.min(1, vRaw));
      } else if (uvMode === 'back') {
        newUv[dst * 2] = Math.max(0, Math.min(1, 1 - uRaw));
        newUv[dst * 2 + 1] = Math.max(0, Math.min(1, vRaw));
      } else {
        newUv[dst * 2] = uvAttr ? uvAttr.getX(src) : uRaw;
        newUv[dst * 2 + 1] = Math.max(0, Math.min(1, vRaw));
      }
    }
    return offset + indices.length;
  };

  let cursor = 0;
  const frontStart = cursor;
  cursor = writeBucket(frontTris, cursor, 'front');
  const frontCount = cursor - frontStart;

  const backStart = cursor;
  cursor = writeBucket(backTris, cursor, 'back');
  const backCount = cursor - backStart;

  const rimStart = cursor;
  cursor = writeBucket(rimTris, cursor, 'rim');
  const rimCount = cursor - rimStart;

  geom.setAttribute('position', new THREE.BufferAttribute(newPos, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(newNorm, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(newUv, 2));
  geom.clearGroups();
  if (frontCount > 0) geom.addGroup(frontStart, frontCount, 0);
  if (backCount > 0) geom.addGroup(backStart, backCount, 1);
  if (rimCount > 0) geom.addGroup(rimStart, rimCount, 2);
  geom.computeBoundingSphere();

  return geom;
}

/**
 * Builds the recessed translucent optical acetate pane seated at z = 0 inside
 * the perforated die-cut cardstock core so depth-tested windows reveal true 3D parallax.
 */
export function buildDieCutAcetateGeometry(): THREE.BufferGeometry {
  const inset = 0.008;
  const halfW = CARD_WORLD_W * 0.5 - inset;
  const halfH = CARD_WORLD_H * 0.5 - inset;
  const paneShape = new THREE.Shape();
  appendDieCutOuterPerimeter(paneShape, halfW, halfH);

  const geom = new THREE.ShapeGeometry(paneShape, 2);
  const posAttr = geom.getAttribute('position') as THREE.BufferAttribute;
  const uvArr = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    uvArr[i * 2] = Math.max(0, Math.min(1, (x + CARD_WORLD_W * 0.5) / CARD_WORLD_W));
    uvArr[i * 2 + 1] = Math.max(0, Math.min(1, (y + CARD_WORLD_H * 0.5) / CARD_WORLD_H));
  }
  geom.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  geom.computeVertexNormals();
  geom.computeBoundingSphere();
  return geom;
}

const cachedSlabGeometries = new Map<'std' | 'die', THREE.BufferGeometry>();
let cachedAcetateGeometry: THREE.BufferGeometry | null = null;
let cachedSantaHatGeometry: THREE.BufferGeometry | null = null;

export function getCardSlabGeometry(isDieCut: boolean): THREE.BufferGeometry {
  const key = isDieCut ? 'die' : 'std';
  let geom = cachedSlabGeometries.get(key);
  if (!geom) {
    geom = buildCardSlabGeometry(isDieCut);
    cachedSlabGeometries.set(key, geom);
  }
  return geom;
}

export function getDieCutAcetateGeometry(): THREE.BufferGeometry {
  if (!cachedAcetateGeometry) {
    cachedAcetateGeometry = buildDieCutAcetateGeometry();
  }
  return cachedAcetateGeometry;
}

export function getSantaHatGeometry(): THREE.BufferGeometry {
  if (!cachedSantaHatGeometry) {
    cachedSantaHatGeometry = new THREE.PlaneGeometry(CARD_WORLD_W * 0.72, 0.45);
  }
  return cachedSantaHatGeometry;
}

export const CARD_BACK_VERTEX_SHADER = `
varying vec2 vUv;
varying vec3 vNormalView;
void main() {
  vUv = uv;
  vNormalView = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const CARD_BACK_FRAGMENT_SHADER = `
precision highp float;

varying vec2 vUv;
varying vec3 vNormalView;

uniform sampler2D uBackMap;
uniform sampler2D uMap;
uniform vec4 uArtUv;
uniform vec2 uTexelSize;
uniform float uHasAlphaMask;
uniform vec2 uTilt;
uniform float uLightsOff;

vec3 linearToSrgb(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
}

vec3 srgbToLinear(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(2.2));
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  float contourEdge = 0.0;
  if (uHasAlphaMask > 0.5) {
    vec2 frontUv = vec2(1.0 - vUv.x, vUv.y);
    vec2 maskUv = clamp(frontUv * uArtUv.xy + uArtUv.zw, 0.001, 0.999);
    float maskA = texture2D(uMap, maskUv, -0.4).a;
    if (maskA < 0.14) {
      discard;
    }
    vec2 stepUv = max(uTexelSize * 2.4, vec2(1.0 / 320.0)) * uArtUv.xy;
    float aL = texture2D(uMap, clamp(maskUv - vec2(stepUv.x, 0.0), 0.001, 0.999), -0.4).a;
    float aR = texture2D(uMap, clamp(maskUv + vec2(stepUv.x, 0.0), 0.001, 0.999), -0.4).a;
    float aD = texture2D(uMap, clamp(maskUv - vec2(0.0, stepUv.y), 0.001, 0.999), -0.4).a;
    float aU = texture2D(uMap, clamp(maskUv + vec2(0.0, stepUv.y), 0.001, 0.999), -0.4).a;
    float minN = min(min(aL, aR), min(aD, aU));
    contourEdge = 1.0 - smoothstep(0.14, 0.55, minN);
  }

  vec3 base = linearToSrgb(texture2D(uBackMap, vUv, -0.4).rgb);
  float grain = (hash12(floor(vUv * 420.0)) - 0.5) * 0.025;

  vec2 tiltNorm = clamp(vec2(uTilt.y / 28.0, -uTilt.x / 28.0), -1.5, 1.5);
  vec3 N = normalize(vNormalView);
  vec3 lightDir = normalize(vec3(tiltNorm.x * 0.8 + 0.25, tiltNorm.y * 0.8 + 0.35, 1.0));
  vec3 viewDir = vec3(0.0, 0.0, 1.0);
  vec3 halfVec = normalize(lightDir + viewDir);

  float spec = pow(max(dot(N, halfVec), 0.0), 22.0);
  float fresnel = pow(1.0 - clamp(abs(dot(N, viewDir)), 0.0, 1.0), 2.4);

  vec3 col = base + grain + vec3(0.18, 0.19, 0.22) * spec + vec3(0.24, 0.26, 0.30) * fresnel * 0.32;
  if (contourEdge > 0.01) {
    col = mix(col, vec3(0.28, 0.31, 0.38) + vec3(0.22) * spec, contourEdge * 0.72);
  }
  if (uLightsOff > 0.5) {
    col *= 0.45;
  }

  gl_FragColor = vec4(srgbToLinear(clamp(col, 0.0, 1.0)), 1.0);
  #include <colorspace_fragment>
}
`;

export const CARD_EDGE_VERTEX_SHADER = `
varying vec3 vNormalView;
varying vec2 vUv;
varying vec2 vCardUv;
void main() {
  vUv = uv;
  vCardUv = clamp((position.xy + vec2(0.71590909, 1.0)) / vec2(1.43181818, 2.0), 0.0, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const CARD_EDGE_FRAGMENT_SHADER = `
precision highp float;

varying vec3 vNormalView;
varying vec2 vUv;
varying vec2 vCardUv;

uniform sampler2D uMap;
uniform vec4 uArtUv;
uniform float uHasAlphaMask;
uniform vec3 uEdgeColor;
uniform float uLightsOff;
uniform float uGlowRim;

vec3 srgbToLinear(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(2.2));
}

void main() {
  if (uHasAlphaMask > 0.5) {
    vec2 maskUv = clamp(vCardUv * uArtUv.xy + uArtUv.zw, 0.001, 0.999);
    float maskA = texture2D(uMap, maskUv, -0.4).a;
    if (maskA < 0.14) {
      discard;
    }
  }

  vec3 N = normalize(vNormalView);
  vec3 lightDir = normalize(vec3(0.38, 0.52, 0.85));
  vec3 viewDir = vec3(0.0, 0.0, 1.0);
  vec3 halfVec = normalize(lightDir + viewDir);

  float diff = 0.42 + 0.58 * max(dot(N, lightDir), 0.0);
  float rimSpec = pow(max(dot(N, halfVec), 0.0), 18.0);
  float groove = 0.90 + 0.10 * sin(vUv.y * 140.0);

  vec3 col = uEdgeColor * diff * groove + mix(uEdgeColor, vec3(1.0), 0.65) * rimSpec * 0.58;
  if (uGlowRim > 0.5 && uLightsOff > 0.5) {
    col = mix(col, vec3(0.14, 0.92, 0.56), 0.82);
  } else if (uLightsOff > 0.5) {
    col *= 0.35;
  }

  gl_FragColor = vec4(srgbToLinear(clamp(col, 0.0, 1.0)), 1.0);
  #include <colorspace_fragment>
}
`;

export const CARD_SANTA_HAT_VERTEX_SHADER = `
varying vec2 vUv;
varying vec3 vNormalView;
void main() {
  vUv = uv;
  vNormalView = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const CARD_SANTA_HAT_FRAGMENT_SHADER = `
precision highp float;

varying vec2 vUv;
varying vec3 vNormalView;

uniform sampler2D uMap;
uniform vec2 uTilt;
uniform float uLightsOff;

vec3 linearToSrgb(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
}

vec3 srgbToLinear(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(2.2));
}

void main() {
  vec4 tex = texture2D(uMap, vUv, -0.4);
  if (tex.a < 0.04) {
    discard;
  }

  vec3 col = linearToSrgb(tex.rgb);
  vec2 tiltNorm = clamp(vec2(uTilt.y / 24.0, -uTilt.x / 24.0), -1.4, 1.4);
  vec3 N = normalize(vNormalView);
  vec3 lightDir = normalize(vec3(tiltNorm.x * 0.75 + 0.25, tiltNorm.y * 0.75 + 0.45, 1.0));
  vec3 halfVec = normalize(lightDir + vec3(0.0, 0.0, 1.0));

  float velvetSheen = pow(max(dot(N, halfVec), 0.0), 12.0);
  float rimSoft = pow(1.0 - clamp(abs(dot(N, vec3(0.0, 0.0, 1.0))), 0.0, 1.0), 2.0);
  col += vec3(1.0, 0.96, 0.90) * (velvetSheen * 0.14 + rimSoft * 0.16);

  if (uLightsOff > 0.5) {
    col *= 0.42;
  }

  gl_FragColor = vec4(srgbToLinear(clamp(col, 0.0, 1.0)), tex.a);
  #include <colorspace_fragment>
}
`;

