import type { CustomShaderTheme, FinishId } from '../types/cards';

export const FINISH_SHADER_INDEX: Record<FinishId, number> = {
  matte: 0,
  satin: 1,
  glossy: 2,
  linen: 3,
  debossed: 4,
  embossed: 5,
  'spot-uv': 6,
  'metallic-foil': 7,
  'reverse-holo': 8,
  holo: 9,
  refractor: 10,
  'cosmos-holo': 11,
  'cracked-ice': 12,
  'blacklight-uv': 13,
  thermochromic: 14,
  'glow-in-dark': 15,
  etched: 16,
  starlight: 17,
  'die-cut': 18,
  'ghost-rare': 19,
  lenticular: 20,
  'oro-macizo': 21,
  'bajo-cero': 22,
  nevada: 23,
  navidena: 24,
  'fuegos-artificiales': 25,
  'tallado-madera': 26,
  corazones: 27,
  'lazo-carmesi': 28,
  'petalo-sakura': 29,
  'constelacion-duo': 30,
  'terciopelo-vampirico': 31,
};

export const THEME_SHADER_INDEX: Record<CustomShaderTheme | 'default', number> = {
  default: 0,
  'ruby-fire': 1,
  'solar-light': 2,
  'aether-aqua': 3,
  'void-violet': 4,
  'emerald-aether': 5,
  'aegis-crimson': 6,
  'dual-aegis': 7,
  'nihility-crimson': 8,
  'nihility-fire': 9,
  'daglatro-violet-foil': 10,
  'daglatro-holographic': 11,
  'imperial-gold': 12,
  'festivo-especial': 13,
};

export interface PointerOptics {
  px: number; // 0..100
  py: number; // 0..100
  rotX: number; // deg
  rotY: number; // deg
  fromCenter: number; // 0..1
  fromLeft: number; // 0..1
  fromTop: number; // 0..1
  bgX: number; // 0..100 (parallax background pos)
  bgY: number; // 0..100
  angleDeg: number; // 0..360 light angle
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function dampValue(current: number, target: number, lambda: number, dt: number): number {
  if (dt <= 0) return current;
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/**
 * Computes physically grounded pointer optical variables inspired by pokemon-cards-css
 * with bounded rotational tilt and parallax gradient coordinates.
 */
export function computePointerOptics(normX: number, normY: number, maxTiltDeg = 26): PointerOptics {
  const x = clamp(normX, 0, 1);
  const y = clamp(normY, 0, 1);
  const dx = (x - 0.5) * 2; // -1..1
  const dy = (y - 0.5) * 2; // -1..1

  const fromCenter = clamp(Math.hypot(dx, dy) / Math.SQRT2, 0, 1);
  const rotY = dx * maxTiltDeg || 0;
  const rotX = -dy * maxTiltDeg || 0;

  // Background shift amplifies slightly slower around center like real diffraction foil
  const bgX = 50 + dx * 36;
  const bgY = 50 + dy * 36;
  const angleDeg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;

  return {
    px: x * 100,
    py: y * 100,
    rotX,
    rotY,
    fromCenter,
    fromLeft: x,
    fromTop: y,
    bgX,
    bgY,
    angleDeg,
  };
}

/**
 * Inigo Quilez cosine thin-film iridescence palette matching the WebGL fragment shader.
 */
export function sampleCosineIridescence(
  t: number,
  theme?: CustomShaderTheme
): [number, number, number] {
  const tau = Math.PI * 2;
  let a: [number, number, number] = [0.52, 0.52, 0.56];
  let b: [number, number, number] = [0.48, 0.48, 0.44];
  let c: [number, number, number] = [1.0, 1.0, 1.0];
  let d: [number, number, number] = [0.0, 0.33, 0.67];

  if (theme === 'ruby-fire') {
    a = [0.68, 0.28, 0.16];
    b = [0.32, 0.34, 0.18];
    c = [1.0, 1.0, 0.8];
    d = [0.0, 0.12, 0.25];
  } else if (theme === 'solar-light') {
    a = [0.76, 0.68, 0.36];
    b = [0.24, 0.28, 0.32];
    c = [1.0, 1.0, 1.0];
    d = [0.05, 0.12, 0.28];
  } else if (theme === 'aether-aqua') {
    a = [0.34, 0.62, 0.78];
    b = [0.34, 0.32, 0.22];
    c = [1.0, 1.0, 0.9];
    d = [0.48, 0.14, 0.05];
  } else if (theme === 'void-violet') {
    a = [0.38, 0.22, 0.56];
    b = [0.36, 0.26, 0.42];
    c = [1.0, 0.9, 1.0];
    d = [0.68, 0.45, 0.15];
  } else if (theme === 'emerald-aether') {
    a = [0.14, 0.42, 0.33];
    b = [0.12, 0.20, 0.18];
    c = [1.0, 1.0, 0.9];
    d = [0.45, 0.12, 0.28];
  } else if (theme === 'aegis-crimson') {
    a = [0.74, 0.34, 0.20];
    b = [0.26, 0.32, 0.22];
    c = [1.0, 1.0, 0.85];
    d = [0.02, 0.14, 0.30];
  } else if (theme === 'dual-aegis') {
    a = [0.42, 0.62, 0.44];
    b = [0.38, 0.30, 0.28];
    c = [1.0, 1.0, 0.9];
    d = [0.18, 0.05, 0.42];
  } else if (theme === 'nihility-crimson') {
    const p = ((t % 1) + 1) % 1;
    const cBlack: [number, number, number] = [0.015, 0.015, 0.02];
    const cBlood: [number, number, number] = [0.86, 0.025, 0.065];
    const cWhite: [number, number, number] = [0.98, 0.98, 1.0];
    let rgb: [number, number, number];
    if (p < 0.34) {
      const k = smoothstep(0.06, 0.3, p);
      rgb = [
        cBlack[0] + (cBlood[0] - cBlack[0]) * k,
        cBlack[1] + (cBlood[1] - cBlack[1]) * k,
        cBlack[2] + (cBlood[2] - cBlack[2]) * k,
      ];
    } else if (p < 0.68) {
      const k = smoothstep(0.4, 0.64, p);
      rgb = [
        cBlood[0] + (cWhite[0] - cBlood[0]) * k,
        cBlood[1] + (cWhite[1] - cBlood[1]) * k,
        cBlood[2] + (cWhite[2] - cBlood[2]) * k,
      ];
    } else {
      const k = smoothstep(0.74, 0.96, p);
      rgb = [
        cWhite[0] + (cBlack[0] - cWhite[0]) * k,
        cWhite[1] + (cBlack[1] - cWhite[1]) * k,
        cWhite[2] + (cBlack[2] - cWhite[2]) * k,
      ];
    }
    return [
      Math.round(clamp(rgb[0], 0, 1) * 255),
      Math.round(clamp(rgb[1], 0, 1) * 255),
      Math.round(clamp(rgb[2], 0, 1) * 255),
    ];
  } else if (theme === 'nihility-fire') {
    const nihility = sampleCosineIridescence(t, 'nihility-crimson');
    const pyra = sampleCosineIridescence(t, 'ruby-fire');
    return [
      Math.round(clamp(nihility[0] * 0.55 + pyra[0] * 0.45, 0, 255)),
      Math.round(clamp(nihility[1] * 0.55 + pyra[1] * 0.45, 0, 255)),
      Math.round(clamp(nihility[2] * 0.55 + pyra[2] * 0.45, 0, 255)),
    ];
  } else if (theme === 'daglatro-violet-foil') {
    a = [0.34, 0.62, 0.78];
    b = [0.34, 0.32, 0.22];
    c = [1.0, 1.0, 0.9];
    d = [0.48, 0.14, 0.05];
  } else if (theme === 'daglatro-holographic') {
    a = [0.76, 0.76, 0.76];
    b = [0.20, 0.20, 0.20];
    c = [1.0, 1.0, 1.0];
    d = [0.00, 0.33, 0.67];
  } else if (theme === 'imperial-gold') {
    // Noble antique-gold, champagne silk, and subtle warm bronze (zero rainbow)
    a = [0.80, 0.66, 0.39];
    b = [0.18, 0.19, 0.22];
    c = [1.0, 0.96, 0.85];
    d = [0.02, 0.06, 0.14];
  }

  return [0, 1, 2].map((i) => {
    const v = a[i] + b[i] * Math.cos(tau * (c[i] * t + d[i]));
    return Math.round(clamp(v, 0, 1) * 255);
  }) as [number, number, number];
}

export function computeLenticularPhaseWeights(tiltY: number): [number, number, number] {
  // Maps -24..+24 deg smoothly across 3 phases: Left (-1), Center (0), Right (+1)
  const norm = clamp(tiltY / 18, -1, 1);
  const left = clamp(-norm, 0, 1);
  const right = clamp(norm, 0, 1);
  const center = clamp(1 - Math.abs(norm), 0, 1);
  return [left, center, right];
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function wrapAngleDeg(deg: number): number {
  const wrapped = ((((deg + 180) % 360) + 360) % 360) - 180;
  return wrapped === -180 ? 180 : wrapped;
}

/**
 * Computes perspective-sweep lenticular viewing coordinate (-1.35..+1.35)
 * wrapping full 360° orbits naturally via sin(theta) + finite-distance perspective across X.
 */
export function computeLenticularSweep(
  tiltYDeg: number,
  cardNormX = 0.5,
  pointerXNorm = 0.5
): number {
  const wrappedRad = (wrapAngleDeg(tiltYDeg) * Math.PI) / 180;
  const angleDrive = Math.sin(wrappedRad) * 2.1;
  const pointerDrive = (clamp(pointerXNorm, 0, 1) - 0.5) * 0.55;
  const perspectiveCurtain = (clamp(cardNormX, 0, 1) - 0.5) * 0.42;
  return clamp(angleDrive + pointerDrive + perspectiveCurtain, -1.35, 1.35);
}

/**
 * Returns spectral RGB dispersion intensity (0..1) peaking right along the brisk lenticular flip curtains.
 */
export function computeLenticularChromaticDispersion(sweep: number): number {
  const distFromBoundary = Math.abs(Math.abs(sweep) - 0.35);
  return clamp(1 - distFromBoundary * 4.2, 0, 1);
}

/**
 * Normalized 3-phase optical weights [leftFlip, centerDepth, rightZoomMorph] summing to 1.
 */
export function computeLenticularThreePhaseWeights(sweep: number): [number, number, number] {
  const left = smoothstep(-0.22, -0.48, sweep);
  const right = smoothstep(0.22, 0.48, sweep);
  const center = clamp(1 - left - right, 0, 1);
  return [left, center, right];
}

export function isHighEnergyFinish(finishId: FinishId): boolean {
  const idx = FINISH_SHADER_INDEX[finishId];
  return idx >= 7 && idx !== 18;
}

const THERMAL_NODE_COUNT = 4;

export interface ThermalNode {
  x: number; // 0..1
  y: number; // 0..1
  heat: number; // 0..1
  age: number; // seconds since last boost
}

export interface ThermalFieldState {
  nodes: ThermalNode[];
  lastX: number;
  lastY: number;
  hasMoved: boolean;
}

export function createThermalFieldState(): ThermalFieldState {
  return {
    nodes: Array.from({ length: THERMAL_NODE_COUNT }, () => ({
      x: 0.5,
      y: 0.5,
      heat: 0,
      age: 0,
    })),
    lastX: 0.5,
    lastY: 0.5,
    hasMoved: false,
  };
}

export function injectThermalSample(
  state: ThermalFieldState,
  normX: number,
  normY: number,
  dt: number
): ThermalFieldState {
  const x = clamp(normX, 0, 1);
  const y = clamp(normY, 0, 1);
  const safeDt = Math.max(0.001, Math.min(0.08, dt));
  const nodes = state.nodes.map((n) => ({ ...n }));

  if (!state.hasMoved) {
    nodes[0] = {
      x,
      y,
      heat: clamp(nodes[0].heat + 0.38, 0.42, 0.96),
      age: 0,
    };
    return { nodes, lastX: x, lastY: y, hasMoved: true };
  }

  const dist = Math.hypot(x - state.lastX, y - state.lastY);
  if (dist > 0.055) {
    // Emit trailing thermal node into buffer so heat ribbons trail smoothly behind finger/cursor
    for (let i = nodes.length - 1; i > 0; i--) {
      nodes[i] = { ...nodes[i - 1] };
    }
    nodes[0] = {
      x,
      y,
      heat: clamp(Math.max(nodes[1].heat * 0.92, 0.58) + safeDt * 2.2, 0, 1),
      age: 0,
    };
    return { nodes, lastX: x, lastY: y, hasMoved: true };
  }

  // Smoothly conduct heat into current tip node without teleporting
  nodes[0] = {
    x: dampValue(nodes[0].x, x, 24, safeDt),
    y: dampValue(nodes[0].y, y, 24, safeDt),
    heat: clamp(nodes[0].heat + safeDt * 2.8, 0, 1),
    age: Math.max(0, nodes[0].age - safeDt * 2.0),
  };

  return { nodes, lastX: state.lastX, lastY: state.lastY, hasMoved: true };
}

export function stepThermalField(
  state: ThermalFieldState,
  dt: number,
  isTouching: boolean
): { state: ThermalFieldState; maxHeat: number; hasActiveHeat: boolean } {
  const safeDt = Math.max(0, Math.min(0.08, dt));
  let maxHeat = 0;

  const nodes = state.nodes.map((node, index) => {
    if (node.heat <= 0.004) {
      return { ...node, heat: 0, age: 0 };
    }
    // Lead node cools gently while hovering, trails cool progressively for organic thermal fade
    const coolRate = isTouching && index === 0 ? 0.35 : 0.72 + index * 0.14;
    const nextHeat = node.heat * Math.exp(-coolRate * safeDt);
    const cleanedHeat = nextHeat < 0.008 ? 0 : clamp(nextHeat, 0, 1);
    const nextAge = cleanedHeat > 0 ? Math.min(2.5, node.age + safeDt) : 0;
    if (cleanedHeat > maxHeat) maxHeat = cleanedHeat;
    return {
      x: node.x,
      y: node.y,
      heat: cleanedHeat,
      age: nextAge,
    };
  });

  return {
    state: {
      nodes,
      lastX: state.lastX,
      lastY: state.lastY,
      hasMoved: isTouching ? state.hasMoved : false,
    },
    maxHeat,
    hasActiveHeat: maxHeat > 0.008,
  };
}

/**
 * Spatial reveal curve (0..1) for thermochromic secret filigree & inscription
 * driven by local per-fragment heat `T` from the mouse/touch trail or convection toggle.
 */
export function computeThermalSecretReveal(localHeat: number): number {
  return smoothstep(0.14, 0.48, clamp(localHeat, 0, 1));
}

export interface LenticularAltState {
  useLeftAlt: boolean;
  useRightAlt: boolean;
  sawLeft: boolean;
  sawRight: boolean;
}

export function createLenticularAltState(
  leftChance = 0,
  rightChance = 0,
  rng: () => number = Math.random
): LenticularAltState {
  const safeLeft = clamp(leftChance, 0, 1);
  const safeRight = clamp(rightChance, 0, 1);
  return {
    useLeftAlt: safeLeft > 0 && rng() < safeLeft,
    useRightAlt: safeRight > 0 && rng() < safeRight,
    sawLeft: false,
    sawRight: false,
  };
}

/**
 * Updates alternate left/right lenticular photo selection without mid-fade popping:
 * marks a side as viewed once weight crosses 0.25, and re-rolls its variant only after
 * the view returns fully out of that side (weight <= 0.02).
 */
export function stepLenticularAltState(
  state: LenticularAltState,
  leftWeight: number,
  rightWeight: number,
  leftChance: number,
  rightChance: number,
  rng: () => number = Math.random
): { state: LenticularAltState; leftChanged: boolean; rightChanged: boolean } {
  let { useLeftAlt, useRightAlt, sawLeft, sawRight } = state;
  let leftChanged = false;
  let rightChanged = false;

  const safeLeftChance = clamp(leftChance, 0, 1);
  const safeRightChance = clamp(rightChance, 0, 1);

  if (leftWeight >= 0.25) {
    sawLeft = true;
  } else if (sawLeft && leftWeight <= 0.02) {
    sawLeft = false;
    const nextLeft = safeLeftChance > 0 && rng() < safeLeftChance;
    if (nextLeft !== useLeftAlt) {
      useLeftAlt = nextLeft;
      leftChanged = true;
    }
  }

  if (rightWeight >= 0.25) {
    sawRight = true;
  } else if (sawRight && rightWeight <= 0.02) {
    sawRight = false;
    const nextRight = safeRightChance > 0 && rng() < safeRightChance;
    if (nextRight !== useRightAlt) {
      useRightAlt = nextRight;
      rightChanged = true;
    }
  }

  return {
    state: { useLeftAlt, useRightAlt, sawLeft, sawRight },
    leftChanged,
    rightChanged,
  };
}
