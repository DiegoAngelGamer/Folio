import { isPerformanceModeActive } from './hardwareAcceleration';

export function detectSoftwareGl(): boolean {
  return isPerformanceModeActive();
}

export const CARD_VERTEX_SHADER = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const CARD_FRAGMENT_SHADER = `
precision highp float;

varying vec2 vUv;

uniform sampler2D uMap;
uniform sampler2D uMapLeft;
uniform sampler2D uMapRight;
uniform sampler2D uOverlayMap;
uniform sampler2D uSecretMap;
uniform float uHasOverlay;
uniform float uHasSecret;
uniform vec2 uTexelSize;
uniform vec2 uPointer;      // 0..1 DOM X, DOM Y
uniform vec2 uTilt;         // deg (rotX, rotY)
uniform vec2 uThermalPos;   // 0..1 DOM X, DOM Y
uniform float uHeat;        // 0..1
uniform vec4 uThermal0;     // (x, y, heat, age)
uniform vec4 uThermal1;
uniform vec4 uThermal2;
uniform vec4 uThermal3;
uniform float uThermalActive; // 0..1 toggle
uniform float uTime;
uniform int uFinishMode;    // 0..26
uniform int uThemeMode;     // 0..13
uniform float uUvActive;    // 0..1
uniform float uLightsOff;   // 0..1
uniform float uHasPhaseMaps;// 0..1
uniform float uHasAlphaMask;// 0..1
uniform vec4 uArtUv;        // (scaleX, scaleY, offsetX, offsetY)
uniform vec4 uArtUvLeft;    // (scaleX, scaleY, offsetX, offsetY)
uniform vec4 uArtUvRight;   // (scaleX, scaleY, offsetX, offsetY)

vec2 artUv(vec2 uv) {
  return clamp(uv * uArtUv.xy + uArtUv.zw, 0.001, 0.999);
}

vec2 artUvLeft(vec2 uv) {
  return clamp(uv * uArtUvLeft.xy + uArtUvLeft.zw, 0.001, 0.999);
}

vec2 artUvRight(vec2 uv) {
  return clamp(uv * uArtUvRight.xy + uArtUvRight.zw, 0.001, 0.999);
}

vec3 linearToSrgb(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
}

vec3 srgbToLinear(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(2.2));
}

vec3 sampleBaseSrgb(sampler2D tex, vec2 uv) {
  return linearToSrgb(texture2D(tex, uv, -0.4).rgb);
}

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

float smax(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.0001), 0.0, 1.0);
  return mix(a, b, h) + k * h * (1.0 - h);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    v += amp * noise2(p);
    p = p * 2.03 + vec2(17.1, 31.7);
    amp *= 0.5;
  }
  return v;
}

// Strictly Obsidian Black, Blood-Red, and Stark White tri-tone palette for Nihility (theme 8)
vec3 nihilityTriTone(float t) {
  float p = fract(t);
  vec3 cBlack = vec3(0.015, 0.015, 0.020);
  vec3 cBlood = vec3(0.86, 0.025, 0.065);
  vec3 cWhite = vec3(0.98, 0.98, 1.00);
  if (p < 0.34) {
    return mix(cBlack, cBlood, smoothstep(0.06, 0.30, p));
  } else if (p < 0.68) {
    return mix(cBlood, cWhite, smoothstep(0.40, 0.64, p));
  }
  return mix(cWhite, cBlack, smoothstep(0.74, 0.96, p));
}

// Inigo Quilez thin-film cosine iridescence palette
vec3 cosineIridescence(float t, int theme) {
  if (theme == 8) {
    return nihilityTriTone(t);
  }
  if (theme == 9) {
    vec3 nCol = nihilityTriTone(t);
    vec3 fCol = clamp(vec3(0.68, 0.28, 0.16) + vec3(0.32, 0.34, 0.18) * cos(6.2831853 * (vec3(1.0, 1.0, 0.8) * t + vec3(0.0, 0.12, 0.25))), 0.0, 1.0);
    return mix(nCol, fCol, 0.45);
  }
  vec3 a = vec3(0.52, 0.52, 0.56);
  vec3 b = vec3(0.48, 0.48, 0.44);
  vec3 c = vec3(1.0, 1.0, 1.0);
  vec3 d = vec3(0.0, 0.33, 0.67);

  if (theme == 1) {
    a = vec3(0.68, 0.28, 0.16);
    b = vec3(0.32, 0.34, 0.18);
    c = vec3(1.0, 1.0, 0.8);
    d = vec3(0.0, 0.12, 0.25);
  } else if (theme == 2) {
    a = vec3(0.76, 0.68, 0.36);
    b = vec3(0.24, 0.28, 0.32);
    c = vec3(1.0, 1.0, 1.0);
    d = vec3(0.05, 0.12, 0.28);
  } else if (theme == 3) {
    a = vec3(0.34, 0.62, 0.78);
    b = vec3(0.34, 0.32, 0.22);
    c = vec3(1.0, 1.0, 0.9);
    d = vec3(0.48, 0.14, 0.05);
  } else if (theme == 4) {
    a = vec3(0.38, 0.22, 0.56);
    b = vec3(0.36, 0.26, 0.42);
    c = vec3(1.0, 0.9, 1.0);
    d = vec3(0.68, 0.45, 0.15);
  } else if (theme == 5) {
    // Refined jade / emerald / sea-glass curve — keeps rich green hue without Color Dodge blowout
    a = vec3(0.14, 0.42, 0.33);
    b = vec3(0.12, 0.20, 0.18);
    c = vec3(1.0, 1.0, 0.9);
    d = vec3(0.45, 0.12, 0.28);
  } else if (theme == 6) {
    a = vec3(0.74, 0.34, 0.20);
    b = vec3(0.26, 0.32, 0.22);
    c = vec3(1.0, 1.0, 0.85);
    d = vec3(0.02, 0.14, 0.30);
  } else if (theme == 7) {
    a = vec3(0.42, 0.62, 0.44);
    b = vec3(0.38, 0.30, 0.28);
    c = vec3(1.0, 1.0, 0.9);
    d = vec3(0.18, 0.05, 0.42);
  } else if (theme == 10) {
    a = vec3(0.34, 0.62, 0.78);
    b = vec3(0.34, 0.32, 0.22);
    c = vec3(1.0, 1.0, 0.9);
    d = vec3(0.48, 0.14, 0.05);
  } else if (theme == 11) {
    a = vec3(0.76, 0.76, 0.76);
    b = vec3(0.20, 0.20, 0.20);
    c = vec3(1.0, 1.0, 1.0);
    d = vec3(0.00, 0.33, 0.67);
  }
  return clamp(a + b * cos(6.2831853 * (c * t + d)), 0.0, 1.0);
}

// Physical Cholesteric Liquid Crystal (TLC) 5-stop spectral pitch curve (Red -> Amber -> Green -> Cyan -> Violet)
vec3 cholestericLiquidCrystal(float pitchT) {
  vec3 cRed = vec3(0.84, 0.14, 0.08);
  vec3 cAmber = vec3(0.98, 0.64, 0.09);
  vec3 cEmerald = vec3(0.11, 0.86, 0.44);
  vec3 cCyan = vec3(0.09, 0.72, 1.00);
  vec3 cViolet = vec3(0.60, 0.30, 0.98);

  vec3 col = mix(cRed, cAmber, smoothstep(0.10, 0.26, pitchT));
  col = mix(col, cEmerald, smoothstep(0.26, 0.42, pitchT));
  col = mix(col, cCyan, smoothstep(0.42, 0.57, pitchT));
  col = mix(col, cViolet, smoothstep(0.57, 0.74, pitchT));
  return col;
}

float evalThermalNode(vec2 uv, vec4 node, float time) {
  if (node.z <= 0.005) return 0.0;
  vec2 nodeUv = vec2(node.x, 1.0 - node.y);
  vec2 d = (uv - nodeUv) * vec2(1.0, 1.38);
  float warp = (fbm(uv * 11.5 + vec2(time * 0.12, -node.w * 0.28)) - 0.5) * 0.075;
  float radius = 0.075 + node.z * 0.21 + node.w * 0.055;
  float profile = smoothstep(radius + 0.14, max(0.01, radius - 0.09), length(d) + warp);
  return profile * (0.28 + 0.72 * node.z);
}

// Procedural micro-flake glitter reacting to view/tilt angle
float microGlitter(vec2 uv, vec2 tiltNorm, float scale, float threshold, float timeScale) {
  vec2 grid = uv * scale;
  vec2 cell = floor(grid);
  vec2 f = fract(grid) - 0.5;
  vec2 rnd = hash22(cell);
  vec2 centerOffset = (rnd - 0.5) * 0.62;
  float dist = length(f - centerOffset);
  float flake = smoothstep(0.34, 0.04, dist);

  vec3 flakeNormal = normalize(vec3(rnd.x * 2.0 - 1.0, rnd.y * 2.0 - 1.0, 0.55));
  vec3 lightVec = normalize(vec3(
    tiltNorm.x * 1.45 + sin(uTime * timeScale + rnd.x * 6.28) * 0.18,
    tiltNorm.y * 1.45 + cos(uTime * timeScale + rnd.y * 6.28) * 0.18,
    1.0
  ));
  float spec = pow(max(dot(flakeNormal, lightVec), 0.0), 14.0);
  float activeMask = step(threshold, hash12(cell + 19.3));
  return flake * spec * activeMask;
}

// Strict 3-color Yuletide palette (no rainbow): crimson red, pine green, champagne gold
vec3 yuletideTriColor(float t) {
  float p = fract(t);
  vec3 cCrimson = vec3(0.80, 0.06, 0.16);
  vec3 cPine = vec3(0.05, 0.38, 0.20);
  vec3 cChampagne = vec3(0.96, 0.81, 0.44);
  if (p < 0.3333) {
    return mix(cCrimson, cPine, smoothstep(0.05, 0.29, p));
  } else if (p < 0.6667) {
    return mix(cPine, cChampagne, smoothstep(0.38, 0.62, p));
  }
  return mix(cChampagne, cCrimson, smoothstep(0.71, 0.95, p));
}

// Tousled cascading metallic tinsel strand (espumillón) descending from top edge
vec2 evalTinselLayer(vec2 uv, vec2 tiltNorm, float count, float maxDrop, float seedOffset) {
  float sx = uv.x * count;
  float colId = floor(sx);
  float colHash = hash12(vec2(colId, seedOffset));
  float colHash2 = hash12(vec2(colId + 19.7, seedOffset + 4.3));

  // Center arch keeps portrait focal area clear while sides & top curtain cascade richly
  float centerArch = exp(-pow((uv.x - 0.5) * 2.35, 2.0));
  float drapeLen = mix(maxDrop, maxDrop * 0.46, centerArch) * (0.64 + 0.44 * colHash);
  float tipY = 0.965 - drapeLen;
  if (uv.y < tipY - 0.025 || uv.y > 0.97) return vec2(0.0);

  float colCenter = (colId + 0.5) / count;
  float dropDist = max(0.0, 0.965 - uv.y);
  float sway = sin(uv.y * 17.0 + colHash * 6.2831 + uTime * 0.45) * 0.007
             + tiltNorm.x * dropDist * 0.032;
  float dx = (uv.x - (colCenter + sway)) * count;

  // Taper slightly near bottom tip while keeping disheveled width along body
  float along = clamp((uv.y - tipY) / max(drapeLen, 0.05), 0.0, 1.0);
  float widthEnv = smoothstep(0.0, 0.14, along) * (0.85 + 0.30 * sin(uv.y * 42.0 + colHash2 * 6.28));
  float adx = abs(dx);

  // Splayed diagonal foil needles sticking outward from the central cord
  float bristlePhase = (uv.y * 108.0 - adx * 3.1 + colHash2 * 13.0) + sin(dx * 5.0 + colId) * 0.38;
  float bristles = pow(0.5 + 0.5 * sin(bristlePhase * 3.14159265), 3.4);
  float tousledJitter = 0.65 + 0.35 * noise2(vec2(uv.x * 95.0, uv.y * 135.0 + seedOffset));

  float coreStrand = exp(-adx * adx * 16.0);
  float fringe = smoothstep(0.62 * widthEnv, 0.08, adx) * bristles * tousledJitter;
  float strandMask = clamp(coreStrand * 0.72 + fringe * 1.15, 0.0, 1.0) * smoothstep(0.0, 0.12, along);

  // Color bucket index in [0, 1): crimson, fir green, or bright gold
  float colorPick = floor(mod(colId + floor(colHash * 3.0), 3.0));
  return vec2(strandMask, colorPick);
}

// Procedural double-shell chrysanthemum/peony firework with launch trail, shockwave ring, brocade crackle & atmospheric glow
vec4 evalFireworkBurst(
  vec2 uv,
  vec2 center,
  float phase,
  float scaleRadius,
  float rayCount,
  vec3 cCore,
  vec3 cTip,
  vec3 cInner,
  vec2 tiltNorm,
  float depthParallax
) {
  float rawLife = fract(phase);
  // Pre-burst rising comet trail window [0.0..0.11]
  if (rawLife < 0.11) {
    float ascendT = rawLife / 0.11;
    float invA = 1.0 - ascendT;
    vec2 launchStart = center - vec2(0.03 * sin(center.x * 17.0 + floor(phase) * 3.1), 0.36);
    vec2 rocketPos = mix(launchStart, center, 1.0 - invA * invA);
    vec2 rd = (uv - rocketPos - tiltNorm * depthParallax) * vec2(1.0, 1.38);
    float tailLen = 0.085;
    float inY = smoothstep(-tailLen, 0.0, rd.y) * smoothstep(0.012, -0.002, rd.y);
    float trail = exp(-abs(rd.x) * 140.0) * inY * smoothstep(0.0, 0.25, ascendT);
    float head = exp(-dot(rd, rd) * 1850.0);
    vec3 rocketCol = vec3(1.0, 0.90, 0.56) * (trail * 0.72 + head * 1.45) * (1.0 - smoothstep(0.82, 1.0, ascendT) * 0.25);
    return vec4(rocketCol, head * 0.18);
  }

  float life = (rawLife - 0.11) / 0.89;
  float activeFade = smoothstep(0.0, 0.055, life) * (1.0 - smoothstep(0.56, 0.98, life));
  if (activeFade <= 0.004) return vec4(0.0);

  vec2 rel = uv - center - tiltNorm * depthParallax;
  // Fast bounding-box reject before length()/atan()
  float maxR = scaleRadius * (0.14 + 0.88 * pow(max(0.0, life), 0.52));
  if (abs(rel.x) > maxR + 0.16 || abs(rel.y) > (maxR + 0.16) * 0.78 + 0.09 * scaleRadius) {
    return vec4(0.0);
  }

  vec2 d = rel * vec2(1.0, 1.38);
  float rUnbent = length(d);
  // Subtle ballistic gravity droop that increases cleanly with radius and age
  d.y += 0.105 * life * life * scaleRadius * (0.35 + 0.65 * clamp(rUnbent / max(scaleRadius, 0.05), 0.0, 1.2));

  float r = length(d);
  if (r > maxR + 0.12) return vec4(0.0);

  float ang = atan(d.y, d.x);
  float shellSeed = floor(phase) * 7.3 + center.x * 19.0 + center.y * 11.0;

  // Outer primary chrysanthemum / willow shell
  float sector = (ang + 3.14159265) / 6.2831853 * rayCount;
  float rayIdx = floor(sector);
  float rayFrac = fract(sector) - 0.5;
  float rayRand = hash12(vec2(rayIdx, shellSeed));
  float raySpeed = 0.74 + 0.40 * rayRand;
  float headR = maxR * raySpeed;

  float rayAngArg = rayFrac * 4.9;
  float rayAngWave = exp(-(rayAngArg * rayAngArg));
  float tailSpan = scaleRadius * (0.36 + 0.52 * life);
  float rNorm = clamp(r / max(headR, 0.01), 0.0, 1.0);
  float tailMask = smoothstep(headR + 0.012, headR - 0.002, r)
                 * smoothstep(max(0.0, headR - tailSpan), headR, r);
  float hdArg = (r - headR) * 82.0;
  float hhArg = (r - headR) * 28.0;
  float headDot = exp(-(hdArg * hdArg)) * rayAngWave;
  float headHalo = exp(-(hhArg * hhArg)) * rayAngWave;
  float tailStreak = tailMask * rayAngWave * (0.18 + 0.82 * rNorm * rNorm);

  // Inner contrasting peony core ring (offset angularly for dense spherical majesty)
  float innerCount = max(10.0, floor(rayCount * 0.62));
  float innerSector = (ang + 3.14159265 + 0.21) / 6.2831853 * innerCount;
  float innerIdx = floor(innerSector);
  float innerFrac = fract(innerSector) - 0.5;
  float innerSpeed = 0.46 + 0.16 * hash12(vec2(innerIdx + 17.0, shellSeed * 1.3));
  float innerR = maxR * innerSpeed;
  float innerAngArg = innerFrac * 5.2;
  float innerWave = exp(-(innerAngArg * innerAngArg));
  float ihArg = (r - innerR) * 90.0;
  float innerHead = exp(-(ihArg * ihArg)) * innerWave;
  float innerTail = smoothstep(innerR + 0.010, innerR - 0.002, r)
                  * smoothstep(max(0.0, innerR - scaleRadius * 0.28), innerR, r) * innerWave;
  float innerFade = 1.0 - smoothstep(0.42, 0.86, life);

  // Twinkling gold brocade crackle tips near the outer edge
  float crackleTick = floor(uTime * 13.0 + rayIdx * 1.7);
  float crackleGate = step(0.42, hash12(vec2(rayIdx + 31.0, crackleTick)));
  float crArg = (r - headR * (0.86 + 0.12 * rayRand)) * 64.0;
  float crackle = crackleGate
                * exp(-(crArg * crArg))
                * rayAngWave
                * smoothstep(0.26, 0.60, life)
                * (1.0 - smoothstep(0.84, 1.0, life));

  // Crisp luminous shockwave ring + central white-hot ignition burst
  float flashFade = 1.0 - smoothstep(0.0, 0.24, life);
  float centerFlash = exp(-rUnbent * rUnbent * 420.0) * flashFade * 1.55;
  float shockR = scaleRadius * (0.08 + 0.66 * life);
  float srArg = (rUnbent - shockR) * 44.0;
  float shockRing = exp(-(srArg * srArg)) * (1.0 - smoothstep(0.02, 0.34, life)) * 0.48;

  // Soft atmospheric bloom illuminating sky & artwork beneath burst
  float bloomFalloff = exp(-rUnbent * rUnbent / max(0.012, scaleRadius * scaleRadius * 0.68));
  float ambientBloom = bloomFalloff * (0.58 * flashFade + 0.42 * activeFade);

  vec3 outerCol = mix(cCore, cTip, smoothstep(0.18, 0.92, rNorm));
  vec3 total = outerCol * (tailStreak * 1.02 + headDot * 1.65 + headHalo * 0.38)
             + cInner * (innerHead * 1.35 + innerTail * 0.62) * innerFade
             + mix(cCore, vec3(1.0, 0.96, 0.84), 0.62) * (headDot * 0.72 + shockRing + crackle * 1.25)
             + vec3(1.0, 0.98, 0.92) * centerFlash
             + cCore * bloomFalloff * 0.19;

  return vec4(total * activeFade, ambientBloom * activeFade);
}

// 4-point anisotropic star glint
float starGlint(vec2 uv, vec2 tiltNorm, float scale) {
  vec2 grid = uv * scale;
  vec2 cell = floor(grid);
  vec2 f = fract(grid) - 0.5;
  vec2 rnd = hash22(cell + 41.7);
  if (rnd.x < 0.84) return 0.0;

  vec2 p = f - (rnd - 0.5) * 0.45;
  float pulse = 0.45 + 0.55 * sin(uTime * 2.2 + rnd.y * 12.0 + dot(tiltNorm, vec2(4.0, -3.0)));
  float crossBeam = exp(-abs(p.x) * 34.0 - abs(p.y) * 5.0) + exp(-abs(p.y) * 34.0 - abs(p.x) * 5.0);
  float core = exp(-dot(p, p) * 70.0);
  return clamp((crossBeam * 0.8 + core) * pulse, 0.0, 1.0);
}

// Iconic WotC / Neo-Cosmos logarithmic holographic galaxy swirl ("holo swirl")
vec2 cosmosHoloSwirl(vec2 uv, vec2 center, float arms, float spinDir, vec2 tiltNorm) {
  vec2 d = (uv - center) * vec2(1.0, 1.38);
  float r = length(d);
  float envelope = smoothstep(0.32, 0.02, r) * smoothstep(0.008, 0.038, r);
  if (envelope <= 0.001) return vec2(0.0);

  float ang = atan(d.y, d.x);
  float spiralPhase = ang * arms + spinDir * (log(r + 0.035) * 5.6 - tiltNorm.x * 1.4);
  float armWave = pow(max(0.0, sin(spiralPhase)), 4.0);

  // Crisp orbiting star-pearls beaded along the spiral arms
  float pearlGrid = sin(r * 78.0 - tiltNorm.y * 2.2) * 0.5 + 0.5;
  float pearls = pow(armWave, 1.5) * pow(pearlGrid, 5.0);
  float ribbon = armWave * 0.48;
  return vec2(ribbon * envelope, pearls * envelope);
}

// Voronoi shard tessellation for Cracked Ice / Shattered Glass
vec4 voronoiGlass(vec2 uv, float scale) {
  vec2 p = uv * scale;
  vec2 n = floor(p);
  vec2 f = fract(p);

  float f1 = 8.0;
  float f2 = 8.0;
  vec2 bestId = vec2(0.0);

  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash22(n + g);
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < f1) {
        f2 = f1;
        f1 = d;
        bestId = n + g;
      } else if (d < f2) {
        f2 = d;
      }
    }
  }
  float d1 = sqrt(f1);
  float d2 = sqrt(f2);
  vec2 idHash = hash22(bestId);
  return vec4(d1, d2 - d1, idHash.x, idHash.y);
}

// Analytical heart SDF (unit height ~1.0, pointing downward when y<0)
float sdHeartFoil(vec2 p) {
  p.x = abs(p.x);
  p.y += 0.36;
  if (p.y + p.x > 1.0) {
    vec2 q = p - vec2(0.25, 0.75);
    return sqrt(dot(q, q)) - 0.35355339;
  }
  vec2 a = p - vec2(0.0, 1.0);
  vec2 b = p - 0.5 * max(p.x + p.y, 0.0);
  return sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y);
}

// Soft sakura petal SDF with delicate top cleft notch
float sdSakuraPetal(vec2 p) {
  p.y *= 0.88;
  float taper = smoothstep(-0.62, 0.58, p.y);
  p.x /= max(0.32, 0.62 + 0.58 * taper);
  float base = length(p * vec2(1.0, 1.08)) - 0.44;
  float notch = 0.14 - length((p - vec2(0.0, 0.50)) * vec2(1.35, 1.05));
  return max(base, notch);
}

// Distance from point p to line segment a..b for luminous constellation threads
float sdStarSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}

// Parallax heart foil layer evaluator: returns vec3(fill, bevelRim, specular)
vec3 evalHeartLayer(vec2 uv, vec2 tiltNorm, float scale, float speed, float seed, float timeVal) {
  vec2 aspectUv = vec2(uv.x, uv.y * 1.38);
  aspectUv += tiltNorm * (0.012 + seed * 0.014);
  aspectUv.y -= timeVal * speed;
  vec2 grid = aspectUv * scale;
  vec2 cell = floor(grid);
  vec2 f = fract(grid) - 0.5;
  vec2 rnd = hash22(cell + vec2(seed * 17.3, seed * 31.7));
  if (rnd.x < 0.34) return vec3(0.0);

  vec2 jitter = (rnd - 0.5) * 0.34;
  float sway = sin(timeVal * (0.9 + rnd.y * 1.1) + rnd.x * 18.0) * 0.05;
  vec2 p = f - jitter - vec2(sway, 0.0);
  float ang = (rnd.x - 0.5) * 0.55 + sin(timeVal * 0.8 + rnd.y * 9.0) * 0.16;
  float ca = cos(ang);
  float sa = sin(ang);
  p = mat2(ca, -sa, sa, ca) * p;

  float sz = 0.24 + rnd.y * 0.22;
  float d = sdHeartFoil(p / sz) * sz;
  float fill = smoothstep(0.018, -0.018, d);
  float rimArg = (d + 0.014) * 52.0;
  float rim = exp(-(rimArg * rimArg));
  vec2 specOff = p - vec2(-sz * 0.22, sz * 0.24) + tiltNorm * 0.04;
  float spec = fill * exp(-dot(specOff, specOff) / max(0.002, sz * sz * 0.18));
  float twinkle = 0.65 + 0.35 * sin(timeVal * 2.1 + rnd.y * 24.0 + tiltNorm.x * 5.0);
  return vec3(fill, rim, spec) * twinkle;
}

// Parallax tumbling sakura petal layer: returns vec3(fill, shadeEdge, highlight)
vec3 evalPetalLayer(vec2 uv, vec2 tiltNorm, float scale, float speed, float seed, float timeVal) {
  vec2 aspectUv = vec2(uv.x, uv.y * 1.38);
  aspectUv += tiltNorm * (0.01 + seed * 0.016);
  aspectUv += vec2(-timeVal * speed * 0.72, timeVal * speed);
  vec2 grid = aspectUv * scale;
  vec2 cell = floor(grid);
  vec2 f = fract(grid) - 0.5;
  vec2 rnd = hash22(cell + vec2(seed * 43.1, seed * 19.3));
  if (rnd.x < 0.38) return vec3(0.0);

  vec2 jitter = (rnd - 0.5) * 0.38;
  float flutter = sin(timeVal * (1.2 + rnd.y * 1.3) + rnd.x * 20.0);
  vec2 p = f - jitter - vec2(flutter * 0.06, cos(timeVal * 0.9 + rnd.y * 11.0) * 0.04);
  float ang = rnd.y * 6.28318 + timeVal * (0.45 + rnd.x * 0.7);
  float ca = cos(ang);
  float sa = sin(ang);
  p = mat2(ca, -sa, sa, ca) * p;
  p.x *= 0.85 + 0.35 * abs(flutter);

  float sz = 0.22 + rnd.y * 0.20;
  float d = sdSakuraPetal(p / sz) * sz;
  float fill = smoothstep(0.02, -0.02, d);
  float edgeArg = (d + 0.015) * 44.0;
  float edge = exp(-(edgeArg * edgeArg));
  float vein = fill * smoothstep(-0.35, 0.45, p.y / max(sz, 0.001));
  return vec3(fill, edge, vein);
}

// Delicate fluttering bat silhouette layer for exclusive Vampiric Velvet finish
vec2 evalBatLayer(vec2 uv, vec2 tiltNorm, float scale, float speed, float seed, float timeVal) {
  vec2 aspectUv = vec2(uv.x, uv.y * 1.38);
  aspectUv += tiltNorm * (0.016 + seed * 0.018);
  aspectUv += vec2(sin(timeVal * 0.28 + seed * 2.1) * 0.024, -timeVal * speed);
  vec2 grid = aspectUv * scale;
  vec2 cell = floor(grid);
  vec2 f = fract(grid) - 0.5;
  vec2 rnd = hash22(cell + vec2(seed * 29.7, seed * 47.3));
  if (rnd.x < 0.54) return vec2(0.0);

  vec2 jitter = (rnd - 0.5) * 0.30;
  vec2 p = (f - jitter) / (0.16 + rnd.y * 0.14);
  float flap = sin(timeVal * (4.4 + rnd.y * 2.2) + rnd.x * 19.0);
  float ax = abs(p.x);
  // Sculpted scalloped bat wing silhouette
  float body = smoothstep(0.24, 0.10, length(vec2(p.x * 1.25, p.y * 0.92)));
  float ear = smoothstep(0.11, 0.04, length(vec2(ax - 0.11, p.y - 0.20)));
  float wingYTop = 0.26 * flap * smoothstep(0.05, 0.92, ax) + 0.16 * sin(ax * 2.2) - 0.04;
  float wingYBot = wingYTop - (0.34 - 0.16 * ax) + 0.09 * abs(sin(ax * 5.2));
  float wingMask = step(ax, 0.92) * smoothstep(0.06, 0.16, ax)
                 * smoothstep(wingYTop + 0.05, wingYTop - 0.05, p.y)
                 * smoothstep(wingYBot - 0.05, wingYBot + 0.05, p.y);
  float fill = clamp(max(max(body, ear), wingMask), 0.0, 1.0);
  float glow = smoothstep(1.15, 0.0, length(p)) * 0.25 * fill;
  return vec2(fill, glow);
}

// Color-dodge energy-preserving foil blend with highlight protection for luminous artwork
vec3 blendColorDodge(vec3 base, vec3 foil, float amount) {
  float lum = luma(base);
  float protect = 1.0 - smoothstep(0.54, 0.90, lum) * 0.58;
  vec3 dodged = base / max(vec3(0.15), 1.0 - clamp(foil * 0.72, 0.0, 0.85));
  vec3 screened = 1.0 - (1.0 - base) * (1.0 - clamp(foil * 0.58, 0.0, 0.86));
  vec3 mixed = mix(screened, clamp(dodged, 0.0, 1.08), 0.64 * protect);
  return mix(base, mixed, amount);
}

// Band-limited 5-tap Gaussian heightfield for smooth Sobel embossing/debossing without pixel tearing
float evalReliefHeight(vec2 uv) {
  vec2 auv = artUv(uv);
  vec2 stepUv = max(uTexelSize * 4.5, vec2(1.0 / 210.0));
  float c  = luma(sampleBaseSrgb(uMap, auv));
  float l1 = luma(sampleBaseSrgb(uMap, clamp(auv + vec2(-stepUv.x, 0.0), 0.001, 0.999)));
  float r1 = luma(sampleBaseSrgb(uMap, clamp(auv + vec2( stepUv.x, 0.0), 0.001, 0.999)));
  float d1 = luma(sampleBaseSrgb(uMap, clamp(auv + vec2(0.0, -stepUv.y), 0.001, 0.999)));
  float u1 = luma(sampleBaseSrgb(uMap, clamp(auv + vec2(0.0,  stepUv.y), 0.001, 0.999)));
  float gaussL = (c * 4.0 + (l1 + r1 + d1 + u1) * 2.0) / 12.0;
  vec2 centerD = (uv - vec2(0.5, 0.54)) * vec2(1.0, 1.24);
  float subjectDome = 1.0 - smoothstep(0.14, 0.72, length(centerD));
  return clamp(gaussL * 0.68 + subjectDome * 0.32, 0.0, 1.0);
}

float evalSobelTapHeight(vec2 uv) {
  float mipL = luma(linearToSrgb(texture2D(uMap, artUv(uv), 1.35).rgb));
  vec2 centerD = (uv - vec2(0.5, 0.54)) * vec2(1.0, 1.24);
  float subjectDome = 1.0 - smoothstep(0.14, 0.72, length(centerD));
  return clamp(mipL * 0.68 + subjectDome * 0.32, 0.0, 1.0);
}

// 8-tap mip-filtered Sobel tangent-space gradient from smooth structural heightfield
vec2 sampleSobelGradient(vec2 uv, float radiusScale) {
  vec2 s = max(uTexelSize * 4.0, vec2(1.0 / 210.0)) * radiusScale;
  float p00 = evalSobelTapHeight(clamp(uv + vec2(-s.x, -s.y), 0.002, 0.998));
  float p10 = evalSobelTapHeight(clamp(uv + vec2( 0.0, -s.y), 0.002, 0.998));
  float p20 = evalSobelTapHeight(clamp(uv + vec2( s.x, -s.y), 0.002, 0.998));
  float p01 = evalSobelTapHeight(clamp(uv + vec2(-s.x,  0.0), 0.002, 0.998));
  float p21 = evalSobelTapHeight(clamp(uv + vec2( s.x,  0.0), 0.002, 0.998));
  float p02 = evalSobelTapHeight(clamp(uv + vec2(-s.x,  s.y), 0.002, 0.998));
  float p12 = evalSobelTapHeight(clamp(uv + vec2( 0.0,  s.y), 0.002, 0.998));
  float p22 = evalSobelTapHeight(clamp(uv + vec2( s.x,  s.y), 0.002, 0.998));
  float dX = (p20 + 2.0 * p21 + p22) - (p00 + 2.0 * p01 + p02);
  float dY = (p02 + 2.0 * p12 + p22) - (p00 + 2.0 * p10 + p20);
  return vec2(dX, dY);
}

// High-build Spot UV clearcoat pattern: chamfered hairline frame, corner L-brackets,
// ghosted architectural diamond lattice watermark in quiet margins, and crest ring.
float evalSpotUvPattern(vec2 uv, float edgeMetric) {
  // 1. Raised chamfered perimeter varnish ribbon & crisp inner hairline fillet
  float outerFrame = smoothstep(0.056, 0.044, edgeMetric) * smoothstep(0.012, 0.022, edgeMetric);
  float innerHairline = smoothstep(0.088, 0.081, edgeMetric) * smoothstep(0.072, 0.078, edgeMetric);

  // 2. Precision corner L-brackets & registration pips
  vec2 cUv = min(uv, 1.0 - uv) * vec2(1.0, 1.38);
  float bracketBarH = smoothstep(0.018, 0.008, abs(cUv.y - 0.115)) * step(0.095, cUv.x) * step(cUv.x, 0.215);
  float bracketBarV = smoothstep(0.018, 0.008, abs(cUv.x - 0.095)) * step(0.115, cUv.y) * step(cUv.y, 0.235);
  float cornerBrackets = max(bracketBarH, bracketBarV);

  // 3. Ghosted architectural diamond lattice watermark (stronger around framing margin)
  vec2 cardGeo = (uv - vec2(0.5, 0.52)) * vec2(1.0, 1.38);
  float radialDist = length(cardGeo);
  float marginWeight = smoothstep(0.18, 0.52, radialDist) * step(0.16, uv.y);
  float diagA = 1.0 - smoothstep(0.0, 0.22, abs(sin((uv.x * 1.0 + uv.y * 1.38) * 32.0)));
  float diagB = 1.0 - smoothstep(0.0, 0.22, abs(sin((uv.x * 1.0 - uv.y * 1.38) * 32.0)));
  float lattice = max(diagA, diagB) * 0.62 * marginWeight;

  // 4. Precision optical seal ring framing central composition
  float crestRing = exp(-pow((radialDist - 0.34) * 34.0, 2.0)) * 0.78 * step(0.18, uv.y);

  return clamp(max(max(outerFrame, innerHairline * 0.90), max(cornerBrackets, max(lattice, crestRing))), 0.0, 1.0);
}

void main() {
  vec2 pUv = vec2(uPointer.x, 1.0 - uPointer.y);
  vec2 pointerTilt = (pUv - 0.5) * 0.55;
  vec2 tiltNorm = clamp(vec2(uTilt.y / 22.0, -uTilt.x / 22.0) + pointerTilt, -1.45, 1.45);
  vec2 cardPos = vUv * 2.0 - 1.0;

  vec2 baseArtUv = artUv(vUv);
  vec4 baseSample = texture2D(uMap, baseArtUv, -0.4);
  float maskContour = 0.0;
  if (uHasAlphaMask > 0.5) {
    if (baseSample.a < 0.14) {
      discard;
    }
    vec2 maskStep = max(uTexelSize * 2.2, vec2(1.0 / 320.0)) * uArtUv.xy;
    float aL = texture2D(uMap, clamp(baseArtUv - vec2(maskStep.x, 0.0), 0.001, 0.999), -0.4).a;
    float aR = texture2D(uMap, clamp(baseArtUv + vec2(maskStep.x, 0.0), 0.001, 0.999), -0.4).a;
    float aD = texture2D(uMap, clamp(baseArtUv - vec2(0.0, maskStep.y), 0.001, 0.999), -0.4).a;
    float aU = texture2D(uMap, clamp(baseArtUv + vec2(0.0, maskStep.y), 0.001, 0.999), -0.4).a;
    float minN = min(min(aL, aR), min(aD, aU));
    maskContour = 1.0 - smoothstep(0.14, 0.55, minN);
  }
  vec3 base = linearToSrgb(baseSample.rgb);

  // Wrapped lenticular optical sweep so full 360-degree inspector spins remain periodic & seamless
  float wrappedTiltY = mod(uTilt.y + 180.0, 360.0) - 180.0;
  float wrappedTiltX = mod(uTilt.x + 180.0, 360.0) - 180.0;
  vec2 lentTilt = clamp(vec2(sin(radians(wrappedTiltY)) * 2.1, -sin(radians(wrappedTiltX)) * 2.1) + pointerTilt, -1.35, 1.35);
  float lentSweep = clamp(lentTilt.x + (vUv.x - 0.5) * 0.42 + lentTilt.y * 0.14, -1.35, 1.35);
  float lentTransFront = clamp(1.0 - abs(abs(lentSweep) - 0.35) * 4.2, 0.0, 1.0);

  // Cylindrical PETG microlens array coordinates (58 vertical ribs across card width)
  float lentDensity = 58.0;
  float lentLocalX = fract(vUv.x * lentDensity) * 2.0 - 1.0;
  float lentStripPhase = clamp(lentSweep + lentLocalX * 0.13, -1.35, 1.35);
  float lentWLeft = smoothstep(-0.22, -0.48, lentStripPhase);
  float lentWRight = smoothstep(0.22, 0.48, lentStripPhase);
  float lentWCenter = clamp(1.0 - lentWLeft - lentWRight, 0.0, 1.0);
  float lentFlipCurtain = clamp(max(
    smoothstep(-0.56, -0.35, lentStripPhase) * (1.0 - smoothstep(-0.35, -0.14, lentStripPhase)),
    smoothstep(0.14, 0.35, lentStripPhase) * (1.0 - smoothstep(0.35, 0.56, lentStripPhase))
  ), 0.0, 1.0);

  // Oblique rotation windows (~26 deg yaw or diagonal pitch+yaw) where hidden prism colors emerge on Nihility cards
  float absSinY = abs(sin(radians(wrappedTiltY)));
  float absSinX = abs(sin(radians(wrappedTiltX)));
  float nihilityPrismWinA = exp(-pow((absSinY - 0.44) * 9.5, 2.0));
  float nihilityPrismWinB = exp(-pow((absSinX - 0.38) * 10.5, 2.0)) * smoothstep(0.18, 0.55, absSinY);
  float nihilityPrismAngle = clamp(max(nihilityPrismWinA, nihilityPrismWinB), 0.0, 1.0);

  if ((uFinishMode == 20 || uFinishMode == 31) && uHasPhaseMaps > 0.5) {
    // Multi-frame initial base sampling for gradient / luma metrics
    vec3 cL0 = lentWLeft > 0.01 ? sampleBaseSrgb(uMapLeft, artUvLeft(vUv)) : vec3(0.0);
    vec3 cC0 = lentWCenter > 0.01 ? base : vec3(0.0);
    vec3 cR0 = lentWRight > 0.01 ? sampleBaseSrgb(uMapRight, artUvRight(vUv)) : vec3(0.0);
    base = cL0 * lentWLeft + cC0 * lentWCenter + cR0 * lentWRight;
  }

  if (uFinishMode == 19) {
    // 19: Ghost Rare / 3D silver-pearl engraving with razor-sharp detail + subtle depth aura on tilt
    vec2 off1 = tiltNorm * vec2(-0.014, 0.014);
    vec2 off2 = tiltNorm * vec2(-0.026, 0.026);
    float lum0 = luma(base);
    float lum1 = luma(sampleBaseSrgb(uMap, artUv(clamp(vUv + off1, 0.0, 1.0))));
    float lum2 = luma(sampleBaseSrgb(uMap, artUv(clamp(vUv + off2, 0.0, 1.0))));
    float aura = clamp(abs(lum2 - lum0) * 1.9 + abs(lum1 - lum0) * 0.9, 0.0, 1.0);
    float pearlT = lum0 * 0.65 + (vUv.x + vUv.y) * 0.38 + tiltNorm.x * 0.35;
    vec3 pearl = (uThemeMode == 8 || uThemeMode == 9)
      ? mix(nihilityTriTone(pearlT), cosineIridescence(pearlT, uThemeMode == 9 ? 1 : 0), nihilityPrismAngle)
      : cosineIridescence(pearlT, 0);
    vec3 silverPlate = (uThemeMode == 8 || uThemeMode == 9)
      ? mix(vec3(0.06, 0.06, 0.08) + vec3(0.76, 0.76, 0.80) * pow(lum0, 1.15), vec3(0.98, 0.98, 1.0), aura * 0.90)
      : mix(vec3(0.66, 0.70, 0.77) * (0.58 + lum0 * 0.64), vec3(0.97, 0.98, 1.0), aura * 0.85);
    base = mix(silverPlate, silverPlate * 0.56 + pearl * 0.52, (uThemeMode == 8 || uThemeMode == 9) ? 0.38 : 0.34);
  }

  vec2 centerArtUv = artUv(vUv);
  vec2 gradStep = max(uTexelSize * 2.0, vec2(1.0 / 640.0));
  float baseL = luma(base);
  float lL = luma(sampleBaseSrgb(uMap, clamp(centerArtUv - vec2(gradStep.x, 0.0), 0.001, 0.999)));
  float lR = luma(sampleBaseSrgb(uMap, clamp(centerArtUv + vec2(gradStep.x, 0.0), 0.001, 0.999)));
  float lD = luma(sampleBaseSrgb(uMap, clamp(centerArtUv - vec2(0.0, gradStep.y), 0.001, 0.999)));
  float lU = luma(sampleBaseSrgb(uMap, clamp(centerArtUv + vec2(0.0, gradStep.y), 0.001, 0.999)));
  vec2 artGrad = vec2(lL - lR, lD - lU);
  float artEdge = clamp(length(artGrad) * 4.2, 0.0, 1.0);

  vec3 N = normalize(vec3(artGrad * 1.4, 1.0));
  vec3 lightDir = normalize(vec3((pUv - vUv) * 2.2 + tiltNorm * 0.65, 1.05));
  vec3 viewDir = normalize(vec3(-tiltNorm * 0.42, 1.0));
  vec3 halfVec = normalize(lightDir + viewDir);
  float fresnel = pow(1.0 - clamp(dot(N, viewDir), 0.0, 1.0), 2.6);

  vec2 edgeDist2 = min(vUv, 1.0 - vUv);
  float minEdge = min(edgeDist2.x, edgeDist2.y);
  float borderMask = 1.0 - smoothstep(0.055, 0.085, minEdge);
  float innerWindowMask = smoothstep(0.075, 0.095, minEdge) * step(0.16, vUv.y);

  if (uLightsOff > 0.5 && uFinishMode != 15) {
    base *= 0.34;
  }

  vec3 col = base;

  if (uFinishMode == 0) {
    float tooth = (noise2(vUv * 260.0) - 0.5) * 0.04;
    col = base * (0.95 + 0.07 * dot(N, lightDir)) + tooth;
  } else if (uFinishMode == 1) {
    float satin = pow(max(dot(halfVec, vec3(0.0, 0.0, 1.0)), 0.0), 9.0);
    col = base + vec3(0.14, 0.14, 0.15) * satin;
  } else if (uFinishMode == 2) {
    col = (base - 0.5) * 1.06 + 0.5;
    float streak = exp(-pow((vUv.x * 0.8 + vUv.y * 0.5 - (pUv.x * 0.8 + pUv.y * 0.5)) * 7.5, 2.0));
    float spec = pow(max(dot(halfVec, vec3(0.0, 0.0, 1.0)), 0.0), 42.0);
    col += vec3(1.0) * (streak * 0.22 + spec * 0.28);
  } else if (uFinishMode == 3) {
    float warp = sin(vUv.x * 360.0);
    float weft = cos(vUv.y * 360.0);
    vec3 N_linen = normalize(vec3(warp * 0.22, weft * 0.22, 1.0));
    float weaveLit = dot(N_linen, lightDir);
    float spec = pow(max(dot(halfVec, N_linen), 0.0), 18.0);
    col = base * (0.86 + 0.22 * weaveLit) + vec3(0.14) * spec;
  } else if (uFinishMode == 4) {
    // 4: BAJO RELIEVE (Aspect-Corrected Interior-Mapped Shadowbox + Inverted Sobel Deboss)
    vec2 winMin = vec2(0.062, 0.062);
    vec2 winMax = vec2(0.938, 0.938);
    vec2 qWin = max(winMin - vUv, vUv - winMax);
    float winSigned = max(qWin.x, qWin.y);
    float insideMask = 1.0 - smoothstep(-0.004, 0.004, winSigned);

    // Outer physical cardstock bezel with pressed bevel rim
    float rimGlow = smoothstep(0.009, 0.0, abs(winSigned));
    vec2 outerDir = normalize((vUv - vec2(0.5)) * vec2(1.0, 1.38) + 1e-4);
    float outerBevel = dot(normalize(vec3(outerDir * 0.58, 1.0)), lightDir);
    float outerTooth = (noise2(vUv * 240.0) - 0.5) * 0.025;
    vec3 outerCol = base * (0.88 + 0.14 * outerBevel) + outerTooth + vec3(0.15) * rimGlow * max(0.0, outerBevel);

    // Aspect-corrected Ray-Box Shadowbox tracing (true 63:88 proportions)
    vec2 boxAspect = vec2(1.0, 1.38);
    vec2 winUv = clamp((vUv - winMin) / (winMax - winMin), 0.0, 1.0);
    vec2 winC = (winUv * 2.0 - 1.0) * boxAspect;
    vec3 viewRay = normalize(vec3(
      -tiltNorm.x * 0.68 + winC.x * 0.18,
      -tiltNorm.y * 0.68 + winC.y * 0.18,
      -1.0
    ));

    float vaultDepth = 0.24;
    float tx = viewRay.x < -1e-4 ? (-boxAspect.x - winC.x) / viewRay.x : (viewRay.x > 1e-4 ? (boxAspect.x - winC.x) / viewRay.x : 1e4);
    float ty = viewRay.y < -1e-4 ? (-boxAspect.y - winC.y) / viewRay.y : (viewRay.y > 1e-4 ? (boxAspect.y - winC.y) / viewRay.y : 1e4);
    float tz = vaultDepth / max(-viewRay.z, 1e-4);
    float tHit = min(min(tx, ty), tz);
    vec3 hitPos = vec3(winC, 0.0) + viewRay * tHit;

    vec3 vaultCol;
    if (tHit < tz - 1e-4) {
      // Ray struck one of the 4 recessed interior matte-board bevel walls
      float wallDepth = clamp(-hitPos.z / vaultDepth, 0.0, 1.0);
      vec3 wallNormal = tx < ty
        ? vec3(viewRay.x < 0.0 ? 1.0 : -1.0, 0.0, 0.0)
        : vec3(0.0, viewRay.y < 0.0 ? 1.0 : -1.0, 0.0);
      float wallLit = max(0.18, dot(wallNormal, lightDir) * 0.72 + 0.38);
      float wallSteps = 0.90 + 0.10 * sin(wallDepth * 3.14159 * 6.0);
      float wallAO = 1.0 - wallDepth * 0.48;
      vec3 matTone = mix(vec3(0.12, 0.13, 0.17), base * 0.62, 0.48);
      float lipCatch = smoothstep(0.16, 0.0, wallDepth) * 0.14;
      vaultCol = matTone * wallLit * wallSteps * wallAO + vec3(0.24, 0.26, 0.30) * lipCatch;
    } else {
      // Recessed floor tucked behind the front frame (0.88x crop reveals hidden margins on tilt)
      vec2 floorWinUv = clamp((hitPos.xy / boxAspect) * 0.5 + 0.5, 0.0, 1.0);
      vec2 zoomedUv = (floorWinUv - 0.5) * 0.88 + 0.5;
      vec2 floorCardUv = clamp(mix(winMin, winMax, zoomedUv), 0.002, 0.998);

      // Clean inverted 8-tap Sobel normal (no POM tearing across lineart)
      vec2 debossGrad = sampleSobelGradient(floorCardUv, 1.0);
      vec3 N_deboss = normalize(vec3(debossGrad * 1.15, 1.0));
      float hCenter = evalReliefHeight(floorCardUv);

      vec3 floorArt = sampleBaseSrgb(uMap, artUv(floorCardUv));
      float debossLit = clamp(0.84 + 0.24 * dot(N_deboss, lightDir), 0.55, 1.14);
      float debossSpec = pow(max(dot(halfVec, N_deboss), 0.0), 22.0);
      float cavityShade = 0.86 + 0.16 * hCenter;

      // Directional soft shadow cast by overhanging front lip onto sunken cavity edges
      vec2 normHit = hitPos.xy / boxAspect;
      vec2 shadowCheck = clamp(normHit + lightDir.xy * 0.20, -1.5, 1.5);
      float lipEdgeDist = 1.0 - max(abs(shadowCheck.x), abs(shadowCheck.y));
      float lipShadow = smoothstep(-0.06, 0.22, lipEdgeDist);
      float nearWallAO = smoothstep(0.0, 0.12, 1.0 - max(abs(normHit.x), abs(normHit.y)));
      float totalShadow = mix(0.54, 1.0, lipShadow) * mix(0.78, 1.0, nearWallAO);

      vaultCol = floorArt * debossLit * cavityShade * totalShadow
               + vec3(0.95, 0.97, 1.0) * debossSpec * 0.10 * totalShadow;
    }

    col = mix(outerCol, vaultCol, insideMask);
  } else if (uFinishMode == 5) {
    // 5: RELIEVE (Sobel Tangent-Space Emboss Lighting + Sculpted Stepped Frame + Distortion-Free Pop)
    vec2 centerD = (vUv - vec2(0.5, 0.54)) * vec2(1.0, 1.24);
    float subjectMask = 1.0 - smoothstep(0.18, 0.72, length(centerD));
    // Ultra-subtle smooth foreground lift (max 0.0045 UV) without any lineart tearing
    vec2 parallaxUv = clamp(vUv + tiltNorm * (-0.0045 * subjectMask), 0.002, 0.998);
    vec3 cleanArt = sampleBaseSrgb(uMap, artUv(parallaxUv));

    // Smooth 8-tap Sobel normal for outward stamped relief lighting
    vec2 sobelGrad = sampleSobelGradient(parallaxUv, 1.05);
    vec3 N_emboss = normalize(vec3(-sobelGrad * 1.45, 1.0));
    float slopeCrest = clamp(length(sobelGrad) * 0.65, 0.0, 1.0);
    float hC = evalReliefHeight(parallaxUv);

    // Clean Blinn-Phong diffuse & specular ridge catch along raised contours
    float diffLit = clamp(0.88 + 0.26 * dot(N_emboss, lightDir), 0.64, 1.18);
    float reliefSpec = pow(max(dot(halfVec, N_emboss), 0.0), 26.0);

    // Gentle band-limited contact shadow on recessed low areas adjacent to raised dome
    vec2 shadowStep = normalize(lightDir.xy + vec2(1e-4)) * 0.016;
    float hUpSun = evalReliefHeight(clamp(parallaxUv + shadowStep, 0.002, 0.998));
    float softCast = 1.0 - clamp((hUpSun - hC) * 0.85, 0.0, 0.22) * (1.0 - smoothstep(0.42, 0.78, hC));

    // Tactile stepped physical border + raised inner fillet bevel
    float outerStep = smoothstep(0.044, 0.056, minEdge) * (1.0 - smoothstep(0.064, 0.076, minEdge));
    float innerFillet = smoothstep(0.078, 0.085, minEdge) * (1.0 - smoothstep(0.088, 0.095, minEdge));
    float ridgeMask = clamp(outerStep + innerFillet * 0.72, 0.0, 1.0);
    vec2 frameOutDir = normalize((vUv - vec2(0.5)) * vec2(1.0, 1.38) + 1e-4);
    float ridgeLit = dot(normalize(vec3(-frameOutDir * 0.9, 0.72)), lightDir);

    // Subtle paper grain on unraised background so embossed sheen pops clearly
    float matteGrain = (noise2(vUv * 240.0) - 0.5) * 0.025 * (1.0 - subjectMask * 0.6);
    float domeLift = mix(0.94, 1.05, smoothstep(0.25, 0.85, hC));

    col = cleanArt * diffLit * domeLift * softCast + matteGrain
        + vec3(1.0, 0.98, 0.94) * reliefSpec * (0.10 + 0.34 * slopeCrest)
        + vec3(0.95, 0.97, 1.0) * fresnel * smoothstep(0.40, 0.85, hC) * 0.14
        + vec3(0.32) * ridgeMask * max(0.0, ridgeLit)
        - vec3(0.22) * ridgeMask * max(0.0, -ridgeLit);
  } else if (uFinishMode == 6) {
    // 6: BARNIZ SELECTIVO (High-Build Scodix Spot UV Clearcoat over Velvet Soft-Touch Matte)
    // Pure math pattern + 2-tap analytical height gradient for crisp liquid meniscus edges (60fps, WebGL1/2 safe)
    float artSpot = clamp(
      smoothstep(0.24, 0.60, artEdge) * 0.66 + smoothstep(0.50, 0.86, baseL) * 0.88,
      0.0,
      1.0
    ) * smoothstep(0.14, 0.21, vUv.y);

    float patC = evalSpotUvPattern(vUv, minEdge);
    vec2 eps = vec2(0.0026, 0.0026 / 1.38);
    vec2 uvX = clamp(vUv + vec2(eps.x, 0.0), 0.001, 0.999);
    vec2 uvY = clamp(vUv + vec2(0.0, eps.y), 0.001, 0.999);
    vec2 edX = min(uvX, 1.0 - uvX);
    vec2 edY = min(uvY, 1.0 - uvY);
    float patX = evalSpotUvPattern(uvX, min(edX.x, edX.y));
    float patY = evalSpotUvPattern(uvY, min(edY.x, edY.y));

    float uvHeight = clamp(max(patC, artSpot), 0.0, 1.0);
    float spotMask = smoothstep(0.18, 0.46, uvHeight);
    float meniscus = smoothstep(0.10, 0.30, uvHeight) * (1.0 - smoothstep(0.44, 0.76, uvHeight));

    vec2 patGrad = vec2(patC - patX, patC - patY) * 16.0;
    vec2 totalGrad = patGrad * 0.85 + artGrad * 1.45;
    vec3 N_lacquer = normalize(vec3(totalGrad, 1.0));

    // Velvet soft-touch matte laminate base (calm micro-tooth, muted diffuse, zero glare)
    float matteTooth = (noise2(vUv * 320.0) - 0.5) * 0.030;
    vec3 matteCol = mix(vec3(baseL), base, 0.90) * (0.88 + 0.05 * dot(vec3(0.0, 0.0, 1.0), lightDir)) + matteTooth;

    // Raised optical resin micro-refraction & deep wet-ink saturation boost under clearcoat
    vec2 resinUv = clamp(vUv - totalGrad * 0.0011 * spotMask, 0.002, 0.998);
    vec3 resinSample = sampleBaseSrgb(uMap, artUv(resinUv));
    float resinL = luma(resinSample);
    vec3 wetCol = mix(vec3(resinL), resinSample, 1.15) * 1.06;

    // Dual studio softbox architectural reflection bands steered smoothly by card tilt
    vec3 R_lac = reflect(-viewDir, N_lacquer);
    float softboxA = smoothstep(0.24, 0.03, abs((R_lac.x * 0.84 + R_lac.y * 0.46) - (tiltNorm.x * 0.42 - tiltNorm.y * 0.24)))
                   * smoothstep(0.62, 0.14, abs(R_lac.y - 0.16));
    float softboxB = exp(-pow(((R_lac.x * 0.52 - R_lac.y * 0.80) + tiltNorm.x * 0.30 + 0.26) * 6.2, 2.0));

    // Physically-based GGX clearcoat microfacet lobe + Schlick Fresnel (F0 = 0.04)
    float ndhLac = max(dot(N_lacquer, halfVec), 0.0);
    float ndvLac = max(dot(N_lacquer, viewDir), 0.0);
    float a2 = 0.0019; // alpha = 0.044^2 for razor-crisp liquid UV specular
    float denom = ndhLac * ndhLac * (a2 - 1.0) + 1.0;
    float ggxD = a2 / max(3.14159 * denom * denom, 0.0005);
    float ggxSpec = clamp(ggxD * 0.016, 0.0, 1.35);
    float schlickF = 0.04 + 0.96 * pow(1.0 - ndvLac, 5.0);

    // Subtle micron contact shadow cast onto matte cardstock along down-light meniscus
    float rimShadow = clamp(dot(-patGrad, lightDir.xy), 0.0, 1.0) * meniscus * 0.20;

    vec3 varnished = wetCol
      + vec3(0.98, 0.99, 1.0) * (
          ggxSpec * 0.62
        + (softboxA * 0.30 + softboxB * 0.22) * (0.55 + schlickF * 3.4)
        + meniscus * pow(ndhLac, 18.0) * 0.38
      );

    col = mix(matteCol * (1.0 - rimShadow), varnished, spotMask);
  } else if (uFinishMode == 7) {
    float brush = noise2(vec2(vUv.x * 16.0, vUv.y * 220.0));
    vec3 gold = mix(vec3(0.72, 0.44, 0.08), vec3(1.0, 0.93, 0.62), clamp(0.45 + 0.55 * sin(vUv.x * 8.0 - tiltNorm.x * 4.0 + brush), 0.0, 1.0));
    vec3 silver = vec3(0.86, 0.9, 0.96);
    vec3 metalTint = mix(gold, silver, smoothstep(0.4, 0.9, vUv.y) * 0.35);
    float metalMask = clamp(max(borderMask, artEdge * 0.85 + smoothstep(0.6, 0.92, baseL) * 0.45), 0.0, 1.0);
    float spec = pow(max(dot(halfVec, normalize(vec3(artGrad * 2.0, 1.0))), 0.0), 26.0);
    float sparkle = microGlitter(vUv, tiltNorm, 52.0, 0.65, 0.8);
    col = mix(base, base * 0.38 + metalTint * (0.72 + spec * 0.62), metalMask * 0.76) + metalTint * sparkle * 0.72;
  } else if (uFinishMode == 8) {
    float holoMask = 1.0 - innerWindowMask;
    float grating = vUv.x * 1.6 + vUv.y * 1.1 + dot(tiltNorm, vec2(0.85, 0.55)) + sin(vUv.y * 60.0) * 0.03;
    vec3 rainbow = cosineIridescence(grating, uThemeMode);
    float beam = exp(-pow((vUv.x * 0.9 - vUv.y * 0.4 - tiltNorm.x * 0.55) * 4.0, 2.0));
    float scanline = 0.75 + 0.25 * sin((vUv.x - vUv.y) * 180.0);
    vec3 foil = rainbow * scanline * (0.62 + beam * 0.65);
    col = mix(base, blendColorDodge(base, foil, 0.80), holoMask);
  } else if (uFinishMode == 9) {
    float grating = dot(vUv, vec2(1.4, 1.15)) + dot(tiltNorm, vec2(0.95, 0.65));
    float moire = sin((vUv.x * 0.7 - vUv.y * 0.7) * 140.0 + tiltNorm.x * 4.0) * 0.5 + 0.5;
    float beam = exp(-pow((vUv.x * 0.75 + vUv.y * 0.55 - (pUv.x * 0.75 + pUv.y * 0.55)) * 3.8, 2.0));

    if (uThemeMode == 1) {
      float flameFlow = fbm(vec2(vUv.x * 5.2, vUv.y * 4.2 - uTime * 0.48)) + fbm(vUv * 9.0 - tiltNorm * 0.35) * 0.45;
      vec3 rubySpectrum = cosineIridescence(flameFlow * 0.85 + dot(tiltNorm, vec2(0.45, 0.35)), 1);
      float emberGlow = smoothstep(0.32, 0.88, baseL) * (0.55 + 0.45 * moire);
      float embers = microGlitter(vUv - vec2(0.0, uTime * 0.02), tiltNorm, 58.0, 0.52, 1.2);
      vec3 fireFoil = rubySpectrum * (0.58 + beam * 0.62 + emberGlow * 0.36);
      col = blendColorDodge(base, fireFoil, 0.68) + vec3(1.0, 0.58, 0.18) * embers * 1.05;
    } else if (uThemeMode == 2) {
      vec2 sunCenter = vec2(0.5, 0.78);
      float rayAngle = atan(vUv.y - sunCenter.y, vUv.x - sunCenter.x);
      float rays = pow(0.5 + 0.5 * sin(rayAngle * 14.0 + tiltNorm.x * 3.5), 2.5);
      vec3 solarSpectrum = cosineIridescence(grating * 0.85 + rays * 0.22, 2);
      float stars = starGlint(vUv, tiltNorm, 18.0) + microGlitter(vUv, tiltNorm, 68.0, 0.58, 1.0);
      float foilStrength = mix(0.64, 0.30, smoothstep(0.56, 0.90, baseL));
      col = blendColorDodge(base, solarSpectrum * (0.42 + rays * 0.40 + beam * 0.34), foilStrength)
          + vec3(1.0, 0.96, 0.82) * stars * 0.65;
    } else if (uThemeMode == 3) {
      float wave = sin(length((vUv - vec2(0.5, 0.48)) * vec2(1.0, 1.4)) * 24.0 - uTime * 1.4 - tiltNorm.x * 4.0) * 0.5 + 0.5;
      vec3 aqua = cosineIridescence(grating * 0.8 + wave * 0.2, 3);
      col = blendColorDodge(base, aqua * (0.48 + wave * 0.38 + beam * 0.52), 0.72) + vec3(0.7, 0.95, 1.0) * microGlitter(vUv, tiltNorm, 54.0, 0.68, 0.9) * 0.55;
    } else if (uThemeMode == 4) {
      float arc = pow(clamp(1.0 - abs(fbm(vUv * 7.2 + vec2(uTime * 0.2, 0.0)) - 0.5) * 7.5, 0.0, 1.0), 4.0);
      vec3 voidSpec = cosineIridescence(grating + arc * 0.4, 4);
      col = blendColorDodge(base, voidSpec * (0.52 + arc * 0.85 + beam * 0.44), 0.74) + vec3(0.82, 0.55, 1.0) * arc * 0.42;
    } else if (uThemeMode == 5) {
      // Crisp jade/emerald holographic sheen keeping full artwork legibility
      vec3 emeraldSpec = cosineIridescence(grating + moire * 0.12, 5);
      float sparkle = microGlitter(vUv, tiltNorm, 60.0, 0.64, 0.92);
      float lumaProtect = 1.0 - smoothstep(0.48, 0.90, baseL) * 0.46;
      vec3 emeraldFoil = emeraldSpec * (0.34 + beam * 0.46 + moire * 0.16);
      col = blendColorDodge(base, emeraldFoil, mix(0.62, 0.34, smoothstep(0.50, 0.90, baseL)));
      col += mix(emeraldSpec, vec3(0.76, 0.98, 0.90), 0.38) * sparkle * (0.42 + 0.44 * lumaProtect) * 0.56;
    } else if (uThemeMode == 8) {
      float slashCoord = vUv.x * 0.86 - vUv.y * 0.54 + tiltNorm.x * 0.55 - tiltNorm.y * 0.25;
      float slashPeak = exp(-pow((slashCoord - 0.12) * 8.5, 2.0));
      vec3 nihilitySpec = mix(nihilityTriTone(grating * 0.9 + moire * 0.16), cosineIridescence(grating + moire * 0.14, 0), nihilityPrismAngle);
      float bloodSparks = microGlitter(vUv, tiltNorm, 60.0, 0.60, 1.0);
      vec3 sparkHue = mix(vec3(0.92, 0.04, 0.09), vec3(0.98, 0.98, 1.0), step(0.55, moire));
      col = blendColorDodge(base, nihilitySpec * (0.48 + beam * 0.55 + slashPeak * 0.62), 0.72) + sparkHue * bloodSparks * 0.82;
    } else if (uThemeMode == 9) {
      float flameFlow = fbm(vec2(vUv.x * 5.2, vUv.y * 4.2 - uTime * 0.48)) + fbm(vUv * 9.0 - tiltNorm * 0.35) * 0.45;
      vec3 rubySpectrum = cosineIridescence(flameFlow * 0.85 + dot(tiltNorm, vec2(0.45, 0.35)), 1);
      float slashCoord = vUv.x * 0.86 - vUv.y * 0.54 + tiltNorm.x * 0.55 - tiltNorm.y * 0.25;
      float slashPeak = exp(-pow((slashCoord - 0.12) * 8.5, 2.0));
      vec3 nihilitySpec = mix(nihilityTriTone(grating * 0.9 + moire * 0.16), rubySpectrum, 0.44 + 0.32 * nihilityPrismAngle);
      float emberGlow = smoothstep(0.32, 0.88, baseL) * (0.55 + 0.45 * moire);
      float embers = microGlitter(vUv - vec2(0.0, uTime * 0.022), tiltNorm, 58.0, 0.52, 1.2);
      vec3 fireFoil = mix(nihilitySpec, rubySpectrum, 0.52) * (0.56 + beam * 0.62 + slashPeak * 0.55 + emberGlow * 0.34);
      col = blendColorDodge(base, fireFoil, 0.72) + vec3(1.0, 0.52, 0.16) * embers * 1.05;
    } else if (uThemeMode == 11) {
      // Balatro Holographic: Texturizado etched relief + fine CRT scanlines + radial pastel-rainbow color wheel
      float groove = sin(baseL * 38.0 + dot(vUv, vec2(46.0, -38.0)));
      float grooveLine = 0.5 + 0.5 * groove;
      float scanWave = sin(vUv.y * 240.0 + tiltNorm.y * 2.0);
      float scanline = 0.91 + 0.09 * scanWave;
      vec3 N_holo = normalize(vec3(artGrad * 2.3 + vec2(groove * 0.24, scanWave * 0.12), 1.0));
      float spec = pow(max(dot(halfVec, N_holo), 0.0), 22.0);

      vec2 centered = vUv - vec2(0.5);
      float wheelAngle = atan(centered.y, centered.x) / 6.2831853 + 0.5;
      float wheelPhase = fract(wheelAngle + tiltNorm.x * 0.12 - tiltNorm.y * 0.08 + uTime * 0.03 + groove * 0.03);
      float sheenBand = exp(-pow((fract(vUv.x * 0.78 - vUv.y * 0.42 + tiltNorm.x * 0.50 + tiltNorm.y * 0.20 + 0.32) - 0.5) * 4.2, 2.0));

      vec3 pastelWheel = cosineIridescence(wheelPhase, 11);
      vec3 tintedBase = mix(base, base * mix(vec3(0.95), pastelWheel, 0.48), 0.24);
      float brightPaper = smoothstep(0.55, 0.95, baseL);
      tintedBase *= (0.94 + 0.06 * grooveLine) * mix(1.0, scanline, 0.55 + 0.30 * brightPaper);

      vec3 etchedChroma = pastelWheel * (0.12 + grooveLine * 0.16 + spec * 0.46 + sheenBand * 0.20) * scanline;
      col = blendColorDodge(tintedBase, etchedChroma, 0.40);
      col += mix(pastelWheel, vec3(0.96), 0.30) * (spec * 0.11 + borderMask * 0.07 * fresnel);
    } else {
      vec3 rainbow = cosineIridescence(grating + moire * 0.16, 0);
      float sparkle = microGlitter(vUv, tiltNorm, 58.0, 0.64, 0.95);
      float brightMask = smoothstep(0.36, 0.90, baseL);
      vec3 holoGlaze = mix(vec3(1.0), clamp(rainbow * 1.22 + 0.14, 0.28, 1.04), 0.48 + moire * 0.24 + beam * 0.22);
      col = blendColorDodge(base, rainbow * (0.56 + beam * 0.56 + moire * 0.26), 0.78);
      col = mix(col, col * holoGlaze, brightMask * (0.52 + 0.30 * beam));
      col += rainbow * sparkle * 0.78;
    }
  } else if (uFinishMode == 10) {
    vec2 rotUv = vec2(vUv.x + vUv.y, vUv.x - vUv.y) * 10.0;
    float facet = abs(fract(rotUv.x) - 0.5) + abs(fract(rotUv.y) - 0.5);
    float facetFlash = smoothstep(0.65, 0.15, abs(facet - (0.5 + 0.35 * sin(tiltNorm.x * 3.5 + tiltNorm.y * 2.5))));
    float sweep = exp(-pow((vUv.x * 0.85 - vUv.y * 0.45 - tiltNorm.x * 0.65) * 4.5, 2.0));
    vec3 prizm = cosineIridescence(vUv.x * 0.9 + vUv.y * 0.6 + tiltNorm.x * 0.75 + facet * 0.22, uThemeMode);
    vec3 chrome = mix(vec3(0.85, 0.94, 1.0), prizm, 0.72);
    col = blendColorDodge(base, chrome * (0.40 + facetFlash * 0.45 + sweep * 0.65), 0.74);
    col += vec3(0.92, 0.98, 1.0) * sweep * 0.20;
  } else if (uFinishMode == 11) {
    float foilPhase = vUv.x * 1.15 + vUv.y * 0.9 + dot(tiltNorm, vec2(0.85, 0.55));
    float beam = exp(-pow((vUv.x * 0.72 + vUv.y * 0.55 - (pUv.x * 0.72 + pUv.y * 0.55)) * 2.5, 2.0));
    float neb1 = fbm(vUv * 3.2 + tiltNorm * 0.18 + vec2(uTime * 0.03, -uTime * 0.02));
    float neb2 = fbm(vUv * 6.4 - tiltNorm * 0.25 + vec2(11.3, 4.7));
    float galaxyBand = exp(-pow((vUv.y - 0.52 + (vUv.x - 0.5) * 0.42 + (neb1 - 0.5) * 0.28) * 3.4, 2.0));

    vec3 nebColor = cosineIridescence(neb1 * 0.75 + neb2 * 0.35 + tiltNorm.x * 0.45, uThemeMode == 0 ? 4 : uThemeMode);
    vec3 dustBase = (uThemeMode == 8 || uThemeMode == 9) ? vec3(0.18, 0.015, 0.035) : vec3(0.16, 0.22, 0.55);
    vec3 galaxyDust = mix(dustBase, nebColor, 0.75) * (galaxyBand * 0.50 + smoothstep(0.45, 0.85, neb1) * 0.32);

    vec2 swirlA = cosmosHoloSwirl(vUv + tiltNorm * 0.035, vec2(0.28, 0.72), 3.0, 1.0, tiltNorm);
    vec2 swirlB = cosmosHoloSwirl(vUv + tiltNorm * 0.048, vec2(0.74, 0.34), 3.0, -1.0, tiltNorm);
    vec3 swirlHueA = (uThemeMode == 8 || uThemeMode == 9)
      ? mix(nihilityTriTone(foilPhase + 0.18), cosineIridescence(foilPhase + 0.18, uThemeMode == 9 ? 1 : 0), nihilityPrismAngle)
      : cosineIridescence(foilPhase + 0.18, 0);
    vec3 swirlHueB = (uThemeMode == 8 || uThemeMode == 9)
      ? mix(nihilityTriTone(foilPhase + 0.62), cosineIridescence(foilPhase + 0.62, uThemeMode == 9 ? 1 : 0), nihilityPrismAngle)
      : cosineIridescence(foilPhase + 0.62, 0);
    vec3 swirlLight = swirlHueA * (swirlA.x * 0.66 + swirlA.y * 1.30) * (0.45 + 0.72 * beam)
                    + swirlHueB * (swirlB.x * 0.60 + swirlB.y * 1.20) * (0.45 + 0.72 * beam);

    vec3 planetBokeh = vec3(0.0);
    for (int layer = 0; layer < 3; layer++) {
      float fl = float(layer);
      float depth = 0.035 + fl * 0.034;
      vec2 layerUv = (vUv + tiltNorm * depth) * vec2(4.6 + fl * 2.8, 6.4 + fl * 3.9);
      vec2 cell = floor(layerUv);
      vec2 f = fract(layerUv) - 0.5;
      vec2 rnd = hash22(cell + fl * 23.1);
      if (rnd.x > 0.38) {
        float radius = 0.15 + rnd.y * 0.21;
        float d = length(f - (rnd - 0.5) * 0.34);
        float disc = smoothstep(radius, radius - 0.032, d);
        float rim = smoothstep(radius - 0.065, radius - 0.015, d) * smoothstep(radius + 0.015, radius - 0.015, d);
        float orbVis = 0.34 + 0.82 * beam;
        vec3 orbHue = cosineIridescence(rnd.x * 1.3 + rnd.y + foilPhase * 0.65 + fl * 0.24, uThemeMode);
        planetBokeh += orbHue * (disc * 0.30 + rim * 0.88) * orbVis * (0.68 - fl * 0.12);
      }
    }

    float stars = starGlint(vUv + tiltNorm * 0.025, tiltNorm, 14.0) * 1.1
                + microGlitter(vUv + tiltNorm * 0.018, tiltNorm, 76.0, 0.48, 1.25) * 0.85
                + microGlitter(vUv - tiltNorm * 0.024, tiltNorm, 114.0, 0.62, 1.5) * 0.75;
    vec3 starTint = (uThemeMode == 8 || uThemeMode == 9)
      ? mix(vec3(0.98, 0.98, 1.0), mix(vec3(0.88, 0.04, 0.08), cosineIridescence(foilPhase + 0.4, uThemeMode == 9 ? 1 : 0), nihilityPrismAngle), 0.55)
      : mix(vec3(0.88, 0.95, 1.0), cosineIridescence(foilPhase + 0.4, 0), 0.55);

    vec3 totalCosmos = galaxyDust + swirlLight + planetBokeh + starTint * stars;
    vec3 cosmosBase = (uThemeMode == 8 || uThemeMode == 9)
      ? mix(base, base * vec3(0.86, 0.76, 0.78), 0.28)
      : mix(base, base * vec3(0.80, 0.84, 0.95), 0.28);
    col = blendColorDodge(cosmosBase, totalCosmos, 0.82) + starTint * (swirlA.y + swirlB.y + stars * 0.50) * 0.32;
  } else if (uFinishMode == 12) {
    vec4 vor = voronoiGlass(vUv * vec2(1.0, 1.38), 7.6);
    float edgeLine = 1.0 - smoothstep(0.0, 0.038, vor.y);
    vec3 shardN = normalize(vec3((vor.z - 0.5) * 1.75, (vor.w - 0.5) * 1.75, 0.70));
    float shardSpec = pow(max(dot(halfVec, shardN), 0.0), 13.0);
    float shardDiffuse = clamp(dot(shardN, lightDir), 0.0, 1.0);
    vec3 shardHue = cosineIridescence(vor.z * 0.68 + shardDiffuse * 0.58 + tiltNorm.x * 0.4, uThemeMode == 0 ? 3 : uThemeMode);
    vec3 edgeChroma = (uThemeMode == 8 || uThemeMode == 9)
      ? mix(nihilityTriTone(vor.z + 0.25 + tiltNorm.y * 0.3), cosineIridescence(vor.z + 0.25 + tiltNorm.y * 0.3, uThemeMode == 9 ? 1 : 0), nihilityPrismAngle)
      : cosineIridescence(vor.z + 0.25 + tiltNorm.y * 0.3, 0);
    vec3 iceBaseEdge = (uThemeMode == 8 || uThemeMode == 9) ? vec3(0.96, 0.96, 0.98) : vec3(0.88, 0.98, 1.0);
    vec3 iceFoil = shardHue * (shardDiffuse * 0.45 + shardSpec * 0.92) + mix(iceBaseEdge, edgeChroma, 0.38) * edgeLine * 0.84;
    col = blendColorDodge(base, iceFoil, 0.76);
  } else if (uFinishMode == 13) {
    // 13: Blacklight 365nm UV Fluorescent Security Printing
    float dist = length((vUv - pUv) * vec2(1.0, 1.38));
    float cone = smoothstep(0.62, 0.05, dist);
    if (uUvActive > 0.5) {
      vec2 c = vUv - vec2(0.5, 0.50);
      float r = length(c * vec2(1.0, 1.38));
      float ang = atan(c.y, c.x);
      // Fine guilloché lathe-work waves hugging outer border & subtle filigree rings
      float lathe = pow(max(0.0, sin(r * 130.0 + sin(ang * 12.0) * 1.8)), 18.0) * borderMask;
      float ring = (1.0 - smoothstep(0.0, 0.0055, abs(r - 0.34))) * 0.55;
      float edgeFluoro = artEdge * (0.28 + 0.72 * cone);

      vec4 uvInk = uHasSecret > 0.5 ? texture2D(uSecretMap, vUv, -0.4) : vec4(0.0);
      vec3 uvInkSrgb = linearToSrgb(uvInk.rgb);
      float beamGain = 0.24 + 0.96 * cone;

      vec3 uvDark = base * vec3(0.27, 0.16, 0.48) * (0.44 + 0.62 * cone);
      vec3 uvNeon = vec3(0.62, 0.42, 1.0) * (edgeFluoro * 0.72 + lathe * 0.85)
                  + vec3(0.24, 0.92, 0.98) * ring * (0.30 + 0.70 * cone);
      vec3 securityGlow = uvInkSrgb * clamp(uvInk.a * beamGain * 1.18, 0.0, 1.2);
      col = uvDark + uvNeon + securityGlow;
    } else {
      col = base + vec3(0.18, 0.10, 0.36) * artEdge * 0.10 * fresnel;
    }
  } else if (uFinishMode == 14) {
    // 14: THERMOCHROMIC (Micro-Encapsulated Leuco Polymer + Cholesteric Liquid Crystal TLC Band)
    float trailHeat = 0.0;
    trailHeat = smax(trailHeat, evalThermalNode(vUv, uThermal0, uTime), 0.10);
    trailHeat = smax(trailHeat, evalThermalNode(vUv, uThermal1, uTime), 0.10);
    trailHeat = smax(trailHeat, evalThermalNode(vUv, uThermal2, uTime), 0.10);
    trailHeat = smax(trailHeat, evalThermalNode(vUv, uThermal3, uTime), 0.10);

    // Fallback compatibility when driven via legacy single point
    if (uHeat > 0.01 && uThermal0.z <= 0.005) {
      trailHeat = evalThermalNode(vUv, vec4(uThermalPos, uHeat, 0.0), uTime);
    }

    float toggleHeat = 0.0;
    if (uThermalActive > 0.5) {
      float radialDist = length((vUv - vec2(0.5, 0.52)) * vec2(0.95, 1.24));
      float convect = (fbm(vUv * 7.2 + vec2(sin(uTime * 0.55) * 0.25, cos(uTime * 0.4) * 0.25)) - 0.5) * 0.13;
      toggleHeat = clamp(1.06 - smoothstep(0.20, 0.90, radialDist + convect) * 0.74, 0.18, 0.98);
    }

    float T = clamp(max(trailHeat, toggleHeat), 0.0, 1.0);

    // Rich satin-matte leuco charcoal resting surface with latent embossed art relief
    float grain = (noise2(vUv * 240.0) - 0.5) * 0.032;
    vec3 coldN = normalize(vec3(artGrad * 1.15, 1.0));
    float coldSheen = pow(max(dot(halfVec, coldN), 0.0), 15.0);
    vec3 coldCoat = vec3(0.112, 0.116, 0.130) + grain;
    coldCoat += vec3(0.055, 0.058, 0.068) * (artEdge * 1.1 + baseL * 0.42);
    coldCoat += vec3(0.12, 0.115, 0.13) * coldSheen + vec3(0.24, 0.16, 0.10) * borderMask * fresnel * 0.35;

    // View-angle modulated cholesteric pitch across phase-transition zone
    float pitchT = clamp(T + dot(tiltNorm, vec2(0.055, 0.035)) * smoothstep(0.08, 0.24, T), 0.0, 1.0);
    vec3 tlcColor = cholestericLiquidCrystal(pitchT);
    float tlcBand = smoothstep(0.06, 0.22, T) * (1.0 - smoothstep(0.56, 0.82, T));
    float tlcShimmer = 0.78 + 0.32 * sin(T * 18.0 - tiltNorm.x * 3.5 + fbm(vUv * 16.0) * 2.5);
    float emberMotes = microGlitter(vUv + vec2(0.0, uTime * 0.018), tiltNorm, 64.0, 0.54, 1.15) * tlcBand;

    // Crystal-clear optical window revealing artwork with warm glossy resin luster
    float clearMask = smoothstep(0.38, 0.72, T);
    float hotSheen = pow(max(dot(halfVec, N), 0.0), 26.0);
    vec3 revealedArt = base + vec3(1.0, 0.88, 0.72) * (hotSheen * 0.14 + artEdge * 0.09) * clearMask;

    col = mix(coldCoat, revealedArt, clearMask);
    col += tlcColor * tlcBand * tlcShimmer * 0.86;
    col += mix(tlcColor, vec3(1.0, 0.85, 0.55), 0.4) * emberMotes * 0.85;

    if (uHasSecret > 0.5) {
      vec4 secSample = texture2D(uSecretMap, vUv, -0.4);
      float secAlpha = secSample.a;
      if (secAlpha > 0.004) {
        vec3 secSrgb = linearToSrgb(secSample.rgb);
        float secretReveal = smoothstep(0.14, 0.48, T);
        float inkBrightness = smoothstep(0.20, 0.62, luma(secSrgb));
        float crestBoost = tlcBand * (0.65 + 0.35 * tlcShimmer);
        vec3 warmGold = mix(vec3(1.0, 0.90, 0.70), tlcColor, 0.68);
        vec3 heatedInk = mix(secSrgb, warmGold, crestBoost * 0.76 * inkBrightness);
        heatedInk += vec3(1.0, 0.88, 0.62) * (hotSheen * 0.24 + emberMotes * 0.42) * secretReveal * inkBrightness;
        if (uLightsOff > 0.5) {
          heatedInk *= 0.72;
        }
        col = mix(col, clamp(heatedInk, 0.0, 1.0), clamp(secAlpha * secretReveal, 0.0, 1.0));
      }
    }
  } else if (uFinishMode == 15) {
    float charge = smoothstep(0.38, 0.9, baseL) + artEdge * 0.55 + borderMask * 0.5;
    if (uLightsOff > 0.5) {
      vec3 darkBase = base * vec3(0.08, 0.22, 0.16);
      vec3 phosphor = vec3(0.18, 0.94, 0.56) * clamp(charge, 0.0, 1.2) * (0.85 + 0.15 * sin(uTime * 1.8));
      col = darkBase + phosphor;
    } else {
      col = base + vec3(0.08, 0.25, 0.14) * borderMask * 0.15;
    }
  } else if (uFinishMode == 16) {
    float groove = sin(baseL * 42.0 + dot(vUv, vec2(55.0, -45.0)));
    float crossGroove = cos(dot(vUv, vec2(160.0, 160.0)));
    vec3 N_etched = normalize(vec3(artGrad * 2.6 + vec2(groove * 0.28, crossGroove * 0.18), 1.0));
    float spec = pow(max(dot(halfVec, N_etched), 0.0), 26.0);
    float grooveLine = 0.5 + 0.5 * groove;
    if (uThemeMode == 10) {
      float brushA = 0.5 + 0.5 * sin(dot(vUv, vec2(210.0, -145.0)) + baseL * 18.0);
      float brushB = 0.5 + 0.5 * cos(dot(vUv, vec2(125.0, 175.0)));
      float laminateGrain = mix(brushA, brushB, 0.42);
      vec3 N_lam = normalize(vec3(artGrad * 2.2 + vec2((brushA - 0.5) * 0.34, (brushB - 0.5) * 0.26), 1.0));
      float lamSpec = pow(max(dot(halfVec, N_lam), 0.0), 18.0);
      float sheenBand = exp(-pow((fract(vUv.x * 0.80 - vUv.y * 0.60 + tiltNorm.x * 0.52 + tiltNorm.y * 0.22 + 0.30) - 0.5) * 4.5, 2.0));
      vec3 aquaSpectrum = cosineIridescence(vUv.x * 0.55 + vUv.y * 0.45 + laminateGrain * 0.12 + tiltNorm.x * 0.38, 3);
      vec3 deepAquaSlate = vec3(0.08, 0.24, 0.33);
      vec3 laminatedAqua = mix(deepAquaSlate, aquaSpectrum, 0.48 + 0.36 * grooveLine);
      vec3 satinHighlight = mix(aquaSpectrum, vec3(0.76, 0.93, 0.97), 0.45);
      laminatedAqua = mix(laminatedAqua, satinHighlight, clamp(sheenBand * 0.38 + lamSpec * 0.46, 0.0, 0.72));
      float textureShade = 0.88 + 0.22 * laminateGrain + 0.08 * (grooveLine - 0.5);
      vec3 foilBase = mix(base, base * mix(vec3(0.56, 0.84, 0.92), vec3(0.78, 0.94, 0.98), baseL), 0.42);
      col = mix(foilBase * textureShade, laminatedAqua * textureShade, clamp(0.24 + sheenBand * 0.22 + lamSpec * 0.26 + grooveLine * 0.08, 0.22, 0.54));
      col = mix(col, satinHighlight, borderMask * (0.12 + 0.14 * fresnel));
    } else {
      vec3 hue = cosineIridescence(vUv.x * 0.7 + vUv.y * 0.6 + groove * 0.12 + tiltNorm.x * 0.45, uThemeMode == 0 ? 4 : uThemeMode);
      vec3 etchedFoil = hue * (0.35 + grooveLine * 0.42 + spec * 1.05);
      col = blendColorDodge(base, etchedFoil, 0.74);
    }
  } else if (uFinishMode == 17) {
    // 17: STARLIGHT (Crisp diamond micro-mesh protecting luminous skin/faces + themed Aegis resonance)
    float g0 = pow(0.5 + 0.5 * sin(vUv.x * 230.0), 20.0);
    float g90 = pow(0.5 + 0.5 * sin(vUv.y * 310.0), 20.0);
    float g45 = pow(0.5 + 0.5 * sin((vUv.x + vUv.y) * 180.0), 20.0);
    float gm45 = pow(0.5 + 0.5 * sin((vUv.x - vUv.y) * 180.0), 20.0);
    float grid = clamp(g0 + g90 + g45 + gm45, 0.0, 1.0);
    vec3 prism = cosineIridescence(vUv.x * 1.25 + vUv.y * 1.05 + dot(tiltNorm, vec2(0.85, 0.55)), uThemeMode == 0 ? 2 : uThemeMode);
    vec3 rainbowAccent = (uThemeMode == 8 || uThemeMode == 9)
      ? mix(
          nihilityTriTone(vUv.x * 1.6 - vUv.y * 0.9 + tiltNorm.x * 0.6),
          cosineIridescence(vUv.x * 1.6 - vUv.y * 0.9 + tiltNorm.x * 0.6, uThemeMode == 9 ? 1 : 0),
          uThemeMode == 9 ? (0.38 + 0.42 * nihilityPrismAngle) : nihilityPrismAngle
        )
      : cosineIridescence(vUv.x * 1.6 - vUv.y * 0.9 + tiltNorm.x * 0.6, 0);
    vec3 finalPrism = mix(prism, rainbowAccent, (uThemeMode == 8 || uThemeMode == 9) ? (0.14 + 0.46 * nihilityPrismAngle) : (uThemeMode >= 5 ? 0.18 : 0.28));
    float stars = starGlint(vUv, tiltNorm, 15.0) * 0.95 + microGlitter(vUv, tiltNorm, 74.0, 0.56, 1.2) * 0.85;
    float beam = exp(-pow(distance(vUv, pUv) * 2.1, 2.0));
    float lumaProtect = 1.0 - smoothstep(0.48, 0.88, baseL) * 0.45;
    float foilAmt = uThemeMode == 5
      ? mix(0.58, 0.30, smoothstep(0.46, 0.88, baseL))
      : mix(0.76, 0.48, smoothstep(0.54, 0.92, baseL));
    float themeMod = 0.0;
    if (uThemeMode == 5) {
      // Refined emerald Trinity hex-prism shimmer — jewel accents without washing out faces
      float hexWave = pow(0.5 + 0.5 * sin((vUv.x * 2.0 + vUv.y) * 65.0) * cos((vUv.x * 2.0 - vUv.y) * 65.0), 6.0);
      themeMod = hexWave * (0.12 + 0.20 * beam);
    } else if (uThemeMode == 6) {
      // Rex & Pyra crimson-gold Aegis bond ray
      float coreDist = length((vUv - vec2(0.5, 0.54)) * vec2(1.0, 1.38));
      themeMod = (1.0 - smoothstep(0.0, 0.04, abs(coreDist - (0.28 + 0.06 * sin(uTime * 1.4))))) * 0.45;
    } else if (uThemeMode == 8 || uThemeMode == 9) {
      // Nihility horizon katana cross-arc
      float horizonCut = exp(-pow(((vUv.y - 0.52) - (vUv.x - 0.5) * 0.48 + tiltNorm.x * 0.18) * 18.0, 2.0));
      themeMod = horizonCut * (0.38 + 0.48 * beam);
    }
    vec3 starFoil = finalPrism * (0.24 + grid * (0.34 + 0.46 * beam) + beam * 0.26 + themeMod);
    col = blendColorDodge(base, starFoil, foilAmt) + finalPrism * stars * (0.45 + 0.55 * lumaProtect) * (uThemeMode == 5 ? 0.58 : 0.78);
    float brightGlaze = smoothstep(0.32, 0.88, baseL);
    vec3 polyWave = cosineIridescence(vUv.x * 1.55 - vUv.y * 1.15 + dot(tiltNorm, vec2(1.05, 0.72)) + grid * 0.16, uThemeMode == 0 ? 0 : uThemeMode);
    vec3 polyTint = mix(vec3(1.0), clamp(mix(finalPrism, polyWave, 0.56) * 1.26 + 0.16, 0.28, 1.04), 0.56 + grid * 0.24 + beam * 0.20);
    col = mix(col, col * polyTint, brightGlaze * (uThemeMode == 5 ? (0.30 + 0.16 * beam) : (0.60 + 0.28 * beam)));
    if (uThemeMode == 9) {
      float uFlame = fbm(vec2(vUv.x * 5.4, vUv.y * 4.4 - uTime * 0.52)) + fbm(vUv * 9.2 - tiltNorm * 0.35) * 0.45;
      vec3 pyraHue = cosineIridescence(uFlame * 0.85 + dot(tiltNorm, vec2(0.45, 0.35)), 1);
      float risingEmbers = microGlitter(vUv - vec2(0.0, uTime * 0.026), tiltNorm, 56.0, 0.48, 1.25);
      float baseFireMask = smoothstep(0.65, 0.05, vUv.y) * 0.52 + 0.48;
      vec3 fireGlow = pyraHue * (0.42 + 0.54 * beam + 0.34 * uFlame) * baseFireMask;
      col = blendColorDodge(col, fireGlow, 0.46) + vec3(1.0, 0.52, 0.14) * risingEmbers * 0.95;
    }
  } else if (uFinishMode == 18) {
    // 18: DIE-CUT ARCHITECTURAL SHADOWBOX CARDSTOCK (Real 3D pierced apertures + spot-gloss varnish + beveled foil rim)
    float glossSweep = exp(-pow((vUv.x * 0.85 + vUv.y * 0.65 - (pUv.x * 0.85 + pUv.y * 0.65)) * 5.2, 2.0));
    float bevelSpec = pow(max(dot(halfVec, normalize(vec3(artGrad * 1.8, 1.0))), 0.0), 28.0);
    float rimGlitter = microGlitter(vUv, tiltNorm, 66.0, 0.64, 0.9) * borderMask;
    vec3 rimTheme = cosineIridescence(vUv.x * 0.8 + vUv.y * 0.5 + tiltNorm.x * 0.6, uThemeMode);
    vec3 rimGlow = mix(vec3(0.84, 0.92, 1.0), rimTheme, uThemeMode > 0 ? 0.68 : 0.28);
    col = base * (1.0 + bevelSpec * 0.14)
        + rimGlow * (glossSweep * 0.22 + borderMask * (0.14 + 0.24 * fresnel) + rimGlitter * 0.85);
  } else if (uFinishMode == 20 && uThemeMode == 12) {
    // 20 + 12: EISHIN FLASH LP — MUSEUM VITRINE & BAROQUE / ART DECO GOLD-FOIL STAMPING
    // Exclusive luxury lenticular architecture:
    //   Plane 0 (z = -1.0): Recessed backdrop with warm vignette & opposing cast shadow
    //   Plane 1 (z = -0.35): Gilded horological atelier chamber occluded behind subject
    //   Plane 2 (z = +0.45): Raised unobstructed portrait (natural color & crisp face!)
    //   Plane 3 (z = +0.88): Floating embossed gold-foil filigree + velvet matte obsidian bezel
    //                        with angle-gated anisotropic relief specular & whisper emerald inlays

    vec3 impBronze    = vec3(0.30, 0.19, 0.065);
    vec3 impAntique   = vec3(0.71, 0.53, 0.22);
    vec3 impChampagne = vec3(0.95, 0.87, 0.66);
    vec3 impIvory     = vec3(1.00, 0.98, 0.91);
    vec3 impObsidian  = vec3(0.044, 0.039, 0.052);
    vec3 impEmeraldDp = vec3(0.04, 0.20, 0.14);
    vec3 impEmerald   = vec3(0.24, 0.72, 0.53);

    // Finer 72-rib cylindrical PETG microlens array for silky museum optics (zero coarse stripes)
    float luxDensity = 72.0;
    float luxLocalX = fract(vUv.x * luxDensity) * 2.0 - 1.0;
    float luxDome = sqrt(max(0.08, 1.0 - luxLocalX * luxLocalX * 0.72));
    float luxGroove = smoothstep(0.86, 0.996, abs(luxLocalX));
    vec3 N_luxLens = normalize(vec3(luxLocalX * 0.58 + artGrad.x * 0.28, artGrad.y * 0.28, 0.88));
    float luxRibSpec = pow(max(dot(halfVec, N_luxLens), 0.0), 34.0);

    // Silky lens refraction & restrained micro-dispersion (zero saturated rainbow bleed)
    float luxMorph = sin(luxLocalX * 3.14159) * 0.010 * lentFlipCurtain;
    vec2 luxRefract = vec2(luxLocalX * (0.0022 + 0.008 * lentFlipCurtain) + luxMorph, 0.0);
    float luxDisp = (0.0004 + 0.0018 * max(lentTransFront, lentFlipCurtain)) * (0.3 + 0.7 * abs(luxLocalX));

    // Smooth central portrait dome mask (keeps face & eyes cleanly unobstructed in Plane 2)
    vec2 subjD = (vUv - vec2(0.5, 0.52)) * vec2(1.18, 0.86);
    float radSubj = 1.0 - smoothstep(0.22, 0.64, length(subjD));
    float winOpen = smoothstep(0.046, 0.095, minEdge);
    float subjPop = clamp(radSubj * winOpen, 0.0, 1.0);
    float fgMask = smoothstep(0.10, 0.66, subjPop);
    float rimHalo = smoothstep(0.06, 0.26, subjPop) * (1.0 - smoothstep(0.32, 0.64, subjPop));

    // Plane 0: Deep recessed background + opposing parallax cast shadow
    vec2 bgUv = clamp((vUv - 0.5) * 0.91 + 0.5 - lentTilt * 0.040 + luxRefract * 0.65, 0.002, 0.998);
    vec2 fgUv = clamp((vUv - 0.5) * 0.978 + 0.5 + lentTilt * 0.022 + luxRefract * 0.25, 0.002, 0.998);
    vec2 shadUv = clamp(vUv - lentTilt * 0.032 + vec2(0.012, -0.018), 0.002, 0.998);
    float shadDome = 1.0 - smoothstep(0.22, 0.64, length((shadUv - vec2(0.5, 0.52)) * vec2(1.18, 0.86)));
    float castShad = clamp(shadDome * (1.0 - subjPop * 0.76), 0.0, 1.0);

    // Plane 1: Subtle gilded horological guilloche chamber occluded behind foreground subject
    vec2 midUv = clamp(vUv - lentTilt * 0.020, 0.002, 0.998);
    vec2 midC = (midUv - vec2(0.5, 0.52)) * vec2(1.0, 1.38);
    float midR = length(midC);
    float midAng = atan(midC.y, midC.x);
    float watchRingA = (1.0 - smoothstep(0.0, 0.007, abs(midR - (0.41 + 0.008 * sin(uTime * 0.9)))))
                     * (0.35 + 0.65 * pow(0.5 + 0.5 * sin(midAng * 12.0 - uTime * 0.6), 2.0));
    float watchRingB = (1.0 - smoothstep(0.0, 0.005, abs(midR - 0.49)))
                     * (0.28 + 0.72 * pow(max(0.0, cos(midAng * 8.0 + uTime * 0.45)), 6.0));
    float tickMark = (1.0 - smoothstep(0.0, 0.012, abs(midR - 0.45)))
                   * pow(max(0.0, cos(midAng * 30.0)), 18.0) * 0.55;

    // 2 gentle planes of warm champagne dust motes drifting inside the recessed vitrine
    vec3 chamberDust = vec3(0.0);
    for (int pl = 0; pl < 2; pl++) {
      float fpl = float(pl);
      float pDepth = 0.022 + fpl * 0.024;
      vec2 dUv = (vUv - lentTilt * pDepth + vec2(sin(uTime * 0.22 + fpl * 1.7) * 0.010, uTime * (0.007 + fpl * 0.004)))
               * vec2(6.0 + fpl * 3.0, 8.2 + fpl * 4.0);
      vec2 dCell = floor(dUv);
      vec2 dF = fract(dUv) - 0.5;
      vec2 dRnd = hash22(dCell + fpl * 41.3);
      if (dRnd.x > 0.64) {
        vec2 off = dF - (dRnd - 0.5) * 0.34;
        float dist = length(off);
        float rad = 0.05 + dRnd.y * 0.055;
        float mote = smoothstep(rad, rad * 0.22, dist);
        float twinkle = 0.45 + 0.55 * sin(uTime * 1.4 + dRnd.x * 24.0 + lentTilt.x * 3.0);
        vec3 moteCol = dRnd.y > 0.88 ? mix(impChampagne, impEmerald, 0.42) : impChampagne;
        chamberDust += moteCol * mote * twinkle * (0.52 - fpl * 0.14);
      }
    }
    vec3 chamberOptics = impAntique * (watchRingA * 0.26 + watchRingB * 0.22 + tickMark * 0.25)
                       + chamberDust * 0.58;

    // Center Phase: Pure luxury depth window
    vec3 centerCol = base;
    if (lentWCenter > 0.005) {
      vec3 bgS = sampleBaseSrgb(uMap, artUv(bgUv));
      vec3 fgS = sampleBaseSrgb(uMap, artUv(fgUv));
      if (uLightsOff > 0.5) {
        bgS *= 0.32;
        fgS *= 0.32;
      }
      // Gentle recessed atmospheric depth while honoring natural artwork palette
      vec3 recBg = bgS * (0.86 - 0.26 * castShad);
      recBg = mix(recBg, recBg * vec3(0.95, 0.93, 0.90) + impObsidian * 0.18, 0.20);
      recBg += chamberOptics * (0.45 + 0.38 * (1.0 - subjPop));
      centerCol = mix(recBg, fgS, fgMask);
      centerCol += mix(impAntique, impChampagne, 0.55) * rimHalo * (0.14 + 0.16 * fresnel);
    }

    // Left & Right Phases: Brisk 3-phase bidirectional flip with warm silk curtain
    vec3 leftCol = base;
    vec3 rightCol = base;
    if (uHasPhaseMaps > 0.5) {
      if (lentWLeft > 0.005) {
        vec2 lUv = clamp((vUv - 0.5) * 0.978 + 0.5 + lentTilt * (0.020 * subjPop - 0.028 * (1.0 - subjPop)) + luxRefract * 0.45, 0.002, 0.998);
        vec3 sL = vec3(
          sampleBaseSrgb(uMapLeft, artUvLeft(clamp(lUv + vec2(luxDisp, 0.0), 0.002, 0.998))).r,
          sampleBaseSrgb(uMapLeft, artUvLeft(lUv)).g,
          sampleBaseSrgb(uMapLeft, artUvLeft(clamp(lUv - vec2(luxDisp, 0.0), 0.002, 0.998))).b
        );
        if (uLightsOff > 0.5) sL *= 0.32;
        leftCol = sL + chamberOptics * 0.22 * (1.0 - subjPop * 0.72);
      }
      if (lentWRight > 0.005) {
        vec2 rUv = clamp((vUv - 0.5) * 0.978 + 0.5 + lentTilt * (0.020 * subjPop - 0.028 * (1.0 - subjPop)) + luxRefract * 0.45, 0.002, 0.998);
        vec3 sR = vec3(
          sampleBaseSrgb(uMapRight, artUvRight(clamp(rUv + vec2(luxDisp, 0.0), 0.002, 0.998))).r,
          sampleBaseSrgb(uMapRight, artUvRight(rUv)).g,
          sampleBaseSrgb(uMapRight, artUvRight(clamp(rUv - vec2(luxDisp, 0.0), 0.002, 0.998))).b
        );
        if (uLightsOff > 0.5) sR *= 0.32;
        rightCol = sR + chamberOptics * 0.22 * (1.0 - subjPop * 0.72);
      }
      col = leftCol * lentWLeft + centerCol * lentWCenter + rightCol * lentWRight;
    } else {
      col = centerCol;
    }

    // Subtle silky champagne light veil sliding across the vitrine glass (replaces harsh rainbow!)
    float tiltMag = clamp(length(lentTilt) * 0.85, 0.0, 1.0);
    float diagCoord = vUv.x * 0.74 + vUv.y * 0.58;
    float ptrCoord = pUv.x * 0.74 + pUv.y * 0.58 + lentTilt.x * 0.22 + lentTilt.y * 0.10;
    float silkBandA = exp(-pow((diagCoord - ptrCoord) * 4.8, 2.0));
    float silkBandB = exp(-pow((diagCoord - ptrCoord + 0.28) * 11.0, 2.0));
    float edgeQuiet = 1.0 - 0.45 * subjPop; // Keep portrait crisp & readable!
    vec3 silkTint = mix(impAntique, impChampagne, 0.62);
    // Whisper of emerald only along oblique glancing reflection tail
    vec3 silkTail = mix(impChampagne, impEmerald, smoothstep(0.25, 0.85, abs(lentTilt.x)) * 0.26);

    col *= 1.0 - luxGroove * 0.032;
    col += mix(silkTint, silkTail, 0.38) * lentFlipCurtain * (0.20 + 0.16 * luxDome);
    col += silkTint * (silkBandA * 0.11 + silkBandB * 0.08 + luxRibSpec * 0.09) * edgeQuiet;

    // Gentle vignette receding into the velvet matte frame
    float innerShadow = 1.0 - (1.0 - smoothstep(0.045, 0.095, minEdge)) * 0.26;
    col *= innerShadow;

    // Rare champagne & whisper-emerald glints strictly around outer framing zone (never on face!)
    float faceClear = 1.0 - smoothstep(0.24, 0.52, 1.0 - length((vUv - vec2(0.5, 0.56)) * vec2(1.45, 1.15)));
    float fgGlint = starGlint(vUv + lentTilt * 0.032, lentTilt, 16.0) * (0.45 + 0.55 * tiltMag) * (0.28 + 0.72 * faceClear);
    float fgDust = microGlitter(vUv + lentTilt * 0.026 + vec2(0.0, uTime * 0.008), lentTilt, 84.0, 0.72, 1.15) * (0.25 + 0.75 * tiltMag) * (0.22 + 0.78 * faceClear);
    vec3 glintHue = mix(impChampagne, impEmerald, smoothstep(0.55, 0.92, abs(lentTilt.x)) * 0.28);
    col += glintHue * (fgGlint * 0.36 + fgDust * 0.32);

    // Plane 3: Floating Embossed Baroque / Art Deco Gold-Foil Stamping & Velvet Matte Bezel
    if (uHasSecret > 0.5) {
      // Pin outer border edge tightly while inner corner scrolls shift forward in parallax!
      float parPin = smoothstep(0.014, 0.068, minEdge);
      vec2 foilUv = clamp(vUv + lentTilt * (0.0075 * parPin), 0.001, 0.999);
      vec2 foilShadUv = clamp(foilUv - lentTilt * (0.0055 * parPin) - vec2(0.0035, -0.005), 0.001, 0.999);

      // Soft cast shadow dropped onto the recessed illustration beneath the floating gold filigree
      float dropFoil = texture2D(uSecretMap, foilShadUv, -0.2).r * parPin;
      col *= 1.0 - dropFoil * 0.38;

      vec4 filRaw = texture2D(uSecretMap, foilUv, -0.4);
      float foilMask = clamp(filRaw.r, 0.0, 1.0);
      float velvetMask = clamp(filRaw.g, 0.0, 1.0);

      // Velvet Matte Obsidian Frame (deep light-absorbing cotton-rag texture -> luxurious contrast!)
      if (velvetMask > 0.005) {
        float ragTooth = (noise2(vUv * 410.0) - 0.5) * 0.022 + (noise2(vUv * 120.0) - 0.5) * 0.015;
        float matteDiff = 0.72 + 0.28 * clamp(dot(vec3(0.0, 0.0, 1.0), lightDir), 0.0, 1.0);
        vec3 velvetCol = impObsidian * matteDiff + vec3(ragTooth);
        // Subtle warm bevel grazing bounce right where the matte meets the inner gold line
        float innerLip = smoothstep(0.044, 0.056, minEdge) * (1.0 - smoothstep(0.056, 0.072, minEdge));
        velvetCol += impBronze * innerLip * (0.18 + 0.28 * silkBandA);
        if (uLightsOff > 0.5) velvetCol *= 0.48;
        col = mix(col, velvetCol, velvetMask * (0.94 - foilMask * 0.94));
      }

      // Embossed Gold-Foil Stamping (finite-difference normal from B height channel!)
      if (foilMask > 0.008) {
        vec2 fStep = vec2(1.0 / 1024.0, 1.0 / 1430.0) * 1.85;
        float hL = texture2D(uSecretMap, clamp(foilUv - vec2(fStep.x, 0.0), 0.001, 0.999), -0.4).b;
        float hR = texture2D(uSecretMap, clamp(foilUv + vec2(fStep.x, 0.0), 0.001, 0.999), -0.4).b;
        float hD = texture2D(uSecretMap, clamp(foilUv - vec2(0.0, fStep.y), 0.001, 0.999), -0.4).b;
        float hU = texture2D(uSecretMap, clamp(foilUv + vec2(0.0, fStep.y), 0.001, 0.999), -0.4).b;
        vec2 hGrad = vec2(hL - hR, hD - hU);
        float microHammer = (fbm(foilUv * 30.0) - 0.5) * 0.14;
        float fineBrush = (noise2(vec2(foilUv.x * 260.0, foilUv.y * 28.0)) - 0.5) * 0.08;
        vec3 foilN = normalize(vec3(hGrad * 6.4 + vec2(microHammer + fineBrush, microHammer - fineBrush), 1.0));

        // Anisotropic stretched highlight aligned along the engraved filigree tangent
        vec2 rawT = length(hGrad) > 0.004 ? normalize(vec2(-hGrad.y, hGrad.x)) : vec2(0.707, 0.707);
        vec3 T_foil = normalize(vec3(rawT, 0.0));
        float TdotH = dot(T_foil, halfVec);
        float sinTH = sqrt(max(0.0, 1.0 - TdotH * TdotH));
        float anisoSpec = pow(sinTH, 18.0);

        float ndoth = max(dot(foilN, halfVec), 0.0);
        float fresFoil = pow(1.0 - clamp(dot(foilN, viewDir), 0.0, 1.0), 2.8);
        float reliefCatch = pow(ndoth, 72.0);
        float broadSheen = pow(ndoth, 12.0);

        // Angle-gated ignition: calm antique gold straight-on, razor-sharp specular fire on tilt!
        float angleFire = smoothstep(0.06, 0.42, tiltMag + 0.12 * abs(silkBandA));
        float foilSweep = exp(-pow((foilUv.x * 0.82 + foilUv.y * 0.56 - (pUv.x * 0.82 + pUv.y * 0.56 + lentTilt.x * 0.28)) * 5.2, 2.0));

        // Rich metallic gold-leaf gradient (antique bronze valleys -> warm 24k -> champagne crest)
        float goldShade = clamp(0.32 + 0.44 * max(dot(foilN, lightDir), 0.0) + 0.24 * broadSheen + 0.18 * foilSweep + microHammer * 0.35, 0.0, 1.0);
        vec3 goldCol = mix(impBronze, impAntique, smoothstep(0.08, 0.48, goldShade));
        goldCol = mix(goldCol, impChampagne, smoothstep(0.45, 0.88, goldShade));

        // Relief specular lines ignite cleanly at glancing / tilted angles
        float glintWave = reliefCatch * (0.35 + 1.45 * angleFire)
                        + anisoSpec * (0.14 + 0.46 * foilSweep) * angleFire
                        + foilSweep * 0.28;
        goldCol += impIvory * glintWave * 0.92;

        // Whisper-subtle emerald metallic glint strictly along steep oblique Fresnel bevels
        float emeraldGlint = smoothstep(0.52, 0.94, fresFoil) * smoothstep(0.18, 0.65, abs(lentTilt.x)) * (0.5 + 0.5 * foilSweep);
        goldCol = mix(goldCol, impEmerald * 1.15, emeraldGlint * 0.28);

        if (uLightsOff > 0.5) goldCol *= 0.56;
        col = mix(col, goldCol, smoothstep(0.06, 0.72, foilMask));
      }

      // Precision inlaid emerald jewel cabochons (4 corner rosettes + top/bottom seals + side clasps)
      vec2 mirPx = vec2(min(foilUv.x, 1.0 - foilUv.x) * 1024.0, min(foilUv.y, 1.0 - foilUv.y) * 1430.0);
      vec2 topBotPx = vec2(abs(foilUv.x - 0.5) * 1024.0, min(foilUv.y, 1.0 - foilUv.y) * 1430.0);
      vec2 sidePx = vec2(min(foilUv.x, 1.0 - foilUv.x) * 1024.0, abs(foilUv.y - 0.5) * 1430.0);

      float dCornerGem = (abs(mirPx.x - 46.0) + abs(mirPx.y - 46.0)) / 9.2;
      float dCrestGem  = (abs(topBotPx.x) / 13.0 + abs(topBotPx.y - 35.0) / 12.0);
      float dSideGem   = (abs(sidePx.x - 38.0) / 9.5 + abs(sidePx.y) / 9.5);
      float gemD = min(dCornerGem, min(dCrestGem, dSideGem));
      if (gemD < 1.0) {
        float facetAngle = 0.5 + 0.5 * sin((mirPx.x - mirPx.y) * 0.45 + lentTilt.x * 5.0 + lentTilt.y * 3.0);
        float gemSpark = pow(max(0.0, dot(halfVec, normalize(vec3(lentTilt * 0.45, 1.0)))), 36.0);
        vec3 gemCol = mix(impEmeraldDp, impEmerald, smoothstep(0.15, 0.95, 1.0 - gemD * 0.55) * (0.55 + 0.45 * facetAngle));
        gemCol += mix(impEmerald, impIvory, 0.72) * (gemSpark * 0.95 + pow(1.0 - gemD, 3.0) * 0.25);
        if (uLightsOff > 0.5) gemCol *= 0.55;
        col = mix(col, gemCol, smoothstep(1.0, 0.78, gemD));
      }
    }
  } else if (uFinishMode == 20) {
    // 20: BREAKTHROUGH LENTICULAR — 4-Pillar Optics:
    // (1) Brisk Interlaced Flip across cylindrical PETG microlenses
    // (2) True 3D Volumetric Parallax Window (foreground pop + recessed background + cast shadow)
    // (3) Continuous Animated Orbital Sequence occluded behind foreground
    // (4) Optical Zoom & Radial Lens Morphing across phase sweeps
    float lensDome = sqrt(max(0.05, 1.0 - lentLocalX * lentLocalX * 0.82));
    float grooveLine = smoothstep(0.82, 0.995, abs(lentLocalX));
    vec3 N_lens = normalize(vec3(lentLocalX * 0.78 + artGrad.x * 0.35, artGrad.y * 0.35, 0.82));
    float ribSpec = pow(max(dot(halfVec, N_lens), 0.0), 22.0);

    // Cylindrical optical lens refraction & morph distortion across transition curtain
    float morphStretch = sin(lentLocalX * 3.14159) * 0.018 * lentFlipCurtain;
    vec2 lensRefract = vec2(lentLocalX * (0.0036 + 0.014 * lentFlipCurtain) + morphStretch, 0.0);
    float dispOff = (0.0008 + 0.0046 * max(lentTransFront, lentFlipCurtain)) * (0.35 + 0.65 * abs(lentLocalX));

    // Smooth C1 volumetric foreground dome + outer window anchor
    vec2 subjDelta = (vUv - vec2(0.5, 0.50)) * vec2(1.16, 0.84);
    float radialSubj = 1.0 - smoothstep(0.20, 0.62, length(subjDelta));
    float winInterior = smoothstep(0.044, 0.095, minEdge);
    float subjectPop = clamp(radialSubj * winInterior, 0.0, 1.0);
    float fgCompositeMask = smoothstep(0.08, 0.66, subjectPop);
    float rimHaloBand = smoothstep(0.05, 0.24, subjectPop) * (1.0 - smoothstep(0.32, 0.66, subjectPop));

    // Deep recessed background plane (z = -1) + opposing raised foreground plane (z = +0.5)
    vec2 bgUv = clamp((vUv - 0.5) * 0.90 + 0.5 - lentTilt * 0.046 + lensRefract, 0.002, 0.998);
    vec2 fgUv = clamp((vUv - 0.5) * 0.975 + 0.5 + lentTilt * 0.026 + lensRefract * 0.4, 0.002, 0.998);

    // Parallax cast shadow projected from raised foreground onto deep background
    vec2 shadUv = clamp(vUv - lentTilt * 0.036 + vec2(0.014, -0.020), 0.002, 0.998);
    float shadDome = 1.0 - smoothstep(0.22, 0.64, length((shadUv - vec2(0.5, 0.50)) * vec2(1.16, 0.84)));
    float castShadow = clamp(shadDome * (1.0 - subjectPop * 0.72), 0.0, 1.0);

    // Mid-ground 3D Animated Kinetic Chamber (z = -0.35): occluded BEHIND raised foreground subject!
    vec2 midUv = clamp(vUv - lentTilt * 0.024, 0.002, 0.998);
    vec2 midC = (midUv - vec2(0.5, 0.52)) * vec2(1.0, 1.38);
    float midR = length(midC);
    float midAng = atan(midC.y, midC.x);
    float ringWaveA = (1.0 - smoothstep(0.0, 0.012, abs(midR - (0.39 + 0.015 * sin(uTime * 1.6))))) * (0.45 + 0.55 * sin(midAng * 6.0 - uTime * 2.1));
    float ringWaveB = (1.0 - smoothstep(0.0, 0.009, abs(midR - 0.47))) * pow(max(0.0, cos(midAng * 4.0 + uTime * 1.4)), 4.0);
    float orbitDotAngle = uTime * 1.55 + lentTilt.x * 1.4;
    vec2 satA = vec2(cos(orbitDotAngle), sin(orbitDotAngle) * 0.85) * 0.41;
    vec2 satB = vec2(cos(orbitDotAngle + 3.14159), sin(orbitDotAngle + 3.14159) * 0.85) * 0.41;
    float satGlow = exp(-length(midC - satA) * 26.0) + exp(-length(midC - satB) * 26.0);

    // 3-plane floating volumetric hex bokeh & prism dust inside recessed vault
    vec3 depthChamber = vec3(0.0);
    for (int plane = 0; plane < 3; plane++) {
      float fp = float(plane);
      float pDepth = 0.026 + fp * 0.028;
      vec2 pUvLayer = (vUv - lentTilt * pDepth + vec2(sin(uTime * 0.35 + fp) * 0.012, uTime * (0.012 + fp * 0.006)))
                    * vec2(4.5 + fp * 2.5, 6.2 + fp * 3.4);
      vec2 cell = floor(pUvLayer);
      vec2 f = fract(pUvLayer) - 0.5;
      vec2 rnd = hash22(cell + fp * 31.7);
      if (rnd.x > 0.44) {
        vec2 offsetF = f - (rnd - 0.5) * 0.32;
        float hexD = max(abs(offsetF.x) * 0.866 + abs(offsetF.y) * 0.5, abs(offsetF.y));
        float rad = 0.13 + rnd.y * 0.15;
        float facet = smoothstep(rad, rad - 0.032, hexD);
        float edgeCatch = smoothstep(rad - 0.052, rad - 0.012, hexD) * smoothstep(rad + 0.016, rad - 0.012, hexD);
        vec3 moteHue = uThemeMode == 8
          ? mix(nihilityTriTone(rnd.x * 1.4 + rnd.y + lentSweep * 0.5), cosineIridescence(rnd.x * 1.4 + rnd.y + lentSweep * 0.5, 0), nihilityPrismAngle)
          : cosineIridescence(rnd.x * 1.4 + rnd.y + lentSweep * 0.55 + fp * 0.25, uThemeMode);
        depthChamber += moteHue * (facet * 0.30 + edgeCatch * 0.88) * (0.78 - fp * 0.14);
      }
    }

    vec3 chamberHue = uThemeMode == 8
      ? mix(nihilityTriTone(midAng * 0.32 + uTime * 0.08 + lentSweep * 0.4), cosineIridescence(midAng * 0.32 + uTime * 0.08, 0), nihilityPrismAngle)
      : cosineIridescence(midAng * 0.32 + uTime * 0.08 + lentSweep * 0.4, uThemeMode);
    vec3 midGroundOptics = depthChamber * 0.85 + chamberHue * (max(0.0, ringWaveA) * 0.65 + ringWaveB * 0.72 + satGlow * 0.95);

    // Center Phase: Volumetric 3D Depth Window (opposing bg/fg parallax + sliding drop shadow + behind-subject kinetic halo)
    vec3 centerPhaseCol = base;
    if (lentWCenter > 0.005) {
      vec3 bgSample = sampleBaseSrgb(uMap, artUv(bgUv));
      vec3 fgSample = sampleBaseSrgb(uMap, artUv(fgUv));
      if (uLightsOff > 0.5) {
        bgSample *= 0.34;
        fgSample *= 0.34;
      }
      vec3 recessedBg = bgSample * (0.82 - 0.36 * castShadow);
      recessedBg = mix(recessedBg, recessedBg * vec3(0.84, 0.90, 1.06), 0.28);
      recessedBg += midGroundOptics * (0.48 + 0.42 * (1.0 - subjectPop));
      vec3 composited3D = mix(recessedBg, fgSample, fgCompositeMask);
      composited3D += chamberHue * rimHaloBand * (0.28 + 0.32 * fresnel);
      centerPhaseCol = composited3D;
    }

    // Left & Right Phases: Brisk Bidirectional Flip (alternate artwork when uHasPhaseMaps > 0.5, else Holo Alternate Design — no zoom)
    vec3 leftPhaseCol = base;
    vec3 rightPhaseCol = base;
    float lentWFlip = clamp(lentWLeft + lentWRight, 0.0, 1.0);
    if (uHasPhaseMaps > 0.5) {
      if (lentWLeft > 0.005) {
        vec2 lUv = clamp((vUv - 0.5) * 0.975 + 0.5 + lentTilt * (0.022 * subjectPop - 0.032 * (1.0 - subjectPop)) + lensRefract, 0.002, 0.998);
        vec3 sL = vec3(
          sampleBaseSrgb(uMapLeft, artUvLeft(clamp(lUv + vec2(dispOff, 0.0), 0.002, 0.998))).r,
          sampleBaseSrgb(uMapLeft, artUvLeft(lUv)).g,
          sampleBaseSrgb(uMapLeft, artUvLeft(clamp(lUv - vec2(dispOff, 0.0), 0.002, 0.998))).b
        );
        if (uLightsOff > 0.5) sL *= 0.34;
        leftPhaseCol = mix(sL + midGroundOptics * 0.32 * (1.0 - subjectPop * 0.65), sL, 0.35 * subjectPop);
      }
      if (lentWRight > 0.005) {
        vec2 rUv = clamp((vUv - 0.5) * 0.975 + 0.5 + lentTilt * (0.022 * subjectPop - 0.032 * (1.0 - subjectPop)) + lensRefract, 0.002, 0.998);
        vec3 sR = vec3(
          sampleBaseSrgb(uMapRight, artUvRight(clamp(rUv + vec2(dispOff, 0.0), 0.002, 0.998))).r,
          sampleBaseSrgb(uMapRight, artUvRight(rUv)).g,
          sampleBaseSrgb(uMapRight, artUvRight(clamp(rUv - vec2(dispOff, 0.0), 0.002, 0.998))).b
        );
        if (uLightsOff > 0.5) sR *= 0.34;
        rightPhaseCol = mix(sR + midGroundOptics * 0.32 * (1.0 - subjectPop * 0.65), sR, 0.35 * subjectPop);
      }
      col = leftPhaseCol * lentWLeft + centerPhaseCol * lentWCenter + rightPhaseCol * lentWRight;
    } else {
      vec3 altFlipCol = base;
      if (lentWFlip > 0.005) {
        vec2 fSubjUv = clamp((vUv - 0.5) * 0.975 + 0.5 + lentTilt * 0.026 + lensRefract * 0.45, 0.002, 0.998);
        vec3 subjArt = sampleBaseSrgb(uMap, artUv(fSubjUv));
        vec2 fBgUv = clamp((vUv - 0.5) * 0.90 + 0.5 - lentTilt * 0.044, 0.002, 0.998);
        vec3 bgArt = sampleBaseSrgb(uMap, artUv(fBgUv));
        if (uLightsOff > 0.5) {
          subjArt *= 0.34;
          bgArt *= 0.34;
        }
        float subjL = luma(subjArt);
        vec2 gStep = max(uTexelSize * 2.2, vec2(1.0 / 520.0));
        float gX = luma(sampleBaseSrgb(uMap, artUv(clamp(fSubjUv + vec2(gStep.x, 0.0), 0.002, 0.998))))
                 - luma(sampleBaseSrgb(uMap, artUv(clamp(fSubjUv - vec2(gStep.x, 0.0), 0.002, 0.998))));
        float gY = luma(sampleBaseSrgb(uMap, artUv(clamp(fSubjUv + vec2(0.0, gStep.y), 0.002, 0.998))))
                 - luma(sampleBaseSrgb(uMap, artUv(clamp(fSubjUv - vec2(0.0, gStep.y), 0.002, 0.998))));
        float edgeInk = clamp(length(vec2(gX, gY)) * 5.2, 0.0, 1.0);

        vec3 astralPalette = uThemeMode == 8
          ? mix(nihilityTriTone(vUv.x * 0.95 - vUv.y * 0.6 + lentSweep * 0.45), cosineIridescence(vUv.x * 0.95 - vUv.y * 0.6, 0), nihilityPrismAngle)
          : mix(cosineIridescence(vUv.x * 0.95 - vUv.y * 0.6 + lentSweep * 0.45, 3), cosineIridescence(vUv.y * 0.8 + uTime * 0.06, 4), 0.45);

        float blueprintGrid = max(
          pow(0.5 + 0.5 * sin((fBgUv.x * 44.0 + fBgUv.y * 44.0) * 1.4), 16.0),
          pow(0.5 + 0.5 * sin((fBgUv.x * 44.0 - fBgUv.y * 44.0) * 1.4), 16.0)
        );
        vec3 darkStage = mix(vec3(0.025, 0.032, 0.065), bgArt * 0.22, 0.45) + astralPalette * (blueprintGrid * 0.42 + 0.16) + midGroundOptics * 0.92;

        vec3 duotoneSubj = mix(vec3(0.05, 0.07, 0.14), vec3(0.92, 0.97, 1.0), smoothstep(0.18, 0.88, subjL));
        duotoneSubj = mix(duotoneSubj, subjArt, smoothstep(0.62, 0.92, subjL) * 0.48);
        vec3 holoSubj = duotoneSubj + astralPalette * (edgeInk * 0.95 + (1.0 - subjL) * 0.22);

        altFlipCol = mix(darkStage, holoSubj, fgCompositeMask) + astralPalette * rimHaloBand * 0.72;
      }
      col = centerPhaseCol * lentWCenter + altFlipCol * lentWFlip;
    }

    // Floating Foreground 4th Depth Plane (z = +0.85, sparkles & crystal motes IN FRONT of subject!)
    float fgStars = starGlint(vUv + lentTilt * 0.052, lentTilt, 14.0) * 0.95
                  + microGlitter(vUv + lentTilt * 0.044 + vec2(0.0, uTime * 0.015), lentTilt, 74.0, 0.52, 1.3) * 0.82;
    vec3 prismCurtain = uThemeMode == 8
      ? mix(nihilityTriTone(vUv.x * 1.65 + lentSweep * 1.35 + lensDome * 0.14), cosineIridescence(vUv.x * 1.65 + lentSweep * 1.35 + lensDome * 0.14, 0), nihilityPrismAngle)
      : cosineIridescence(vUv.x * 1.65 + lentSweep * 1.35 + lensDome * 0.14, 0);

    // Sweeping optical shutter flare + active transition rainbow dispersion edge
    float diagSweep = exp(-pow((vUv.x * 0.85 + vUv.y * 0.65 - (pUv.x * 0.85 + pUv.y * 0.65 + lentTilt.x * 0.18)) * 4.2, 2.0));
    float anamorphicFlare = exp(-pow((vUv.y - (0.5 + lentTilt.y * 0.25)) * 11.5, 2.0)) * (0.14 + 0.34 * max(lentTransFront, lentFlipCurtain) + 0.16 * diagSweep);

    // Physical PETG cylindrical lens ridge catch + dark inner chamber recess bevel
    float innerEdgeShadow = 1.0 - (1.0 - smoothstep(0.042, 0.072, minEdge)) * 0.24;
    float innerBevel = smoothstep(0.044, 0.054, minEdge) * (1.0 - smoothstep(0.064, 0.078, minEdge));
    vec3 bevelPrism = uThemeMode == 8
      ? mix(nihilityTriTone(vUv.x * 1.4 - vUv.y * 1.1 + lentSweep * 0.9), cosineIridescence(vUv.x * 1.4 - vUv.y * 1.1 + lentSweep * 0.9, 0), nihilityPrismAngle)
      : cosineIridescence(vUv.x * 1.4 - vUv.y * 1.1 + lentSweep * 0.9, 0);

    col *= innerEdgeShadow * (1.0 - grooveLine * 0.045);
    col += prismCurtain * lentFlipCurtain * (0.34 + 0.28 * lensDome);
    col += mix(vec3(0.97, 0.99, 1.0), prismCurtain, 0.35) * (ribSpec * 0.22 + anamorphicFlare * (0.52 + 0.48 * lensDome));
    col += mix(vec3(0.98, 0.98, 1.0), prismCurtain, 0.45) * fgStars * (0.48 + 0.40 * (lentWLeft + lentWRight));
    col += bevelPrism * innerBevel * (0.36 + 0.50 * fresnel + 0.32 * max(lentTransFront, lentFlipCurtain));
  } else if (uFinishMode == 21) {
    // 21: ORO MACIZO (Sculpted 24k Brushed & Hammered Bullion Gold — rich metallic texture + sharp detail on light/white art without glare)
    float macroL = luma(linearToSrgb(texture2D(uMap, centerArtUv, 1.85).rgb));
    float localDetail = clamp((baseL - macroL) * 2.4, -0.45, 0.35);

    // Dual-axis brushed metal grain + subtle hammered bullion relief
    float brushH = noise2(vec2(vUv.x * 22.0, vUv.y * 280.0)) - 0.5;
    float brushD = noise2(vec2((vUv.x + vUv.y) * 140.0, (vUv.x - vUv.y) * 26.0)) - 0.5;
    float hammered = (fbm(vUv * 18.0) - 0.5) * 0.22;
    vec2 metalGrain = vec2(brushH * 0.14 + brushD * 0.10, brushD * 0.14 - brushH * 0.08);
    vec3 goldN = normalize(vec3(artGrad * 2.75 + metalGrain, 1.0));

    float goldDiff = dot(goldN, lightDir);
    float fresGold = pow(1.0 - clamp(dot(goldN, viewDir), 0.0, 1.0), 2.2);

    // Shoulder compression keeps bright/white areas as rich burnished satin gold (~0.62..0.84) while carving dark creases deeply
    float tonalBody = mix(pow(clamp(baseL, 0.0, 1.0), 1.08), 0.62 + baseL * 0.22, smoothstep(0.55, 1.0, baseL));
    float carvedCrease = artEdge * (0.24 + 0.16 * smoothstep(0.45, 0.92, baseL));
    float goldL = clamp(
      tonalBody * 0.88 + localDetail * 0.42 + goldDiff * 0.18 + hammered * 0.16 - carvedCrease,
      0.03,
      1.04
    );

    vec3 gEspresso = vec3(0.16, 0.09, 0.012);
    vec3 gBronze   = vec3(0.44, 0.26, 0.028);
    vec3 gBullion  = vec3(0.76, 0.53, 0.068);
    vec3 gSatin24k = vec3(0.92, 0.72, 0.145);
    vec3 gCrest    = vec3(0.98, 0.84, 0.34);

    vec3 goldTone = mix(gEspresso, gBronze, smoothstep(0.04, 0.26, goldL));
    goldTone = mix(goldTone, gBullion, smoothstep(0.24, 0.54, goldL));
    goldTone = mix(goldTone, gSatin24k, smoothstep(0.52, 0.82, goldL));
    goldTone = mix(goldTone, gCrest, smoothstep(0.80, 1.04, goldL));

    float huePres = mix(0.14, 0.04, smoothstep(0.55, 0.95, baseL));
    goldTone = mix(goldTone, goldTone * mix(vec3(1.0), clamp(base * 1.15 + 0.12, 0.28, 1.12), 0.55), huePres);

    float sweepCoord = vUv.x * 0.80 + vUv.y * 0.58;
    float ptrCoord = pUv.x * 0.80 + pUv.y * 0.58 + tiltNorm.x * 0.26;
    float satinBand = exp(-pow((sweepCoord - ptrCoord) * 4.4, 2.0));
    float crispBand = exp(-pow((sweepCoord - ptrCoord - 0.19) * 11.5, 2.0));
    float microBrushing = 0.91 + 0.09 * sin(vUv.y * 340.0 + brushH * 6.0 + tiltNorm.x * 4.0);

    float broadSpec = pow(max(dot(halfVec, goldN), 0.0), 16.0);
    float sharpSpec = pow(max(dot(halfVec, goldN), 0.0), 48.0);
    float bevelCatch = artEdge * max(0.0, goldDiff) * (0.28 + 0.52 * broadSpec);
    float rimBevel = borderMask * (0.22 + 0.68 * fresGold);

    float goldDust = microGlitter(vUv, tiltNorm, 74.0, 0.68, 1.05) * 0.34;
    float goldSpark = starGlint(vUv + tiltNorm * 0.015, tiltNorm, 18.0) * 0.30;

    col = goldTone * microBrushing * (0.86 + 0.14 * satinBand - carvedCrease * 0.18);
    col += gSatin24k * (bevelCatch * 0.58 + crispBand * 0.20 + rimBevel * 0.26 + broadSpec * 0.18);
    col += gCrest * (sharpSpec * 0.34 + satinBand * 0.14 + goldDust + goldSpark);
    if (uLightsOff > 0.5) {
      col *= 0.38;
    }
  } else if (uFinishMode == 22) {
    // 22: BAJO CERO (Stereotypical Frozen Ice Block — icy blue/white slab facets, bright light reflections, clear silhouette & interior)
    vec2 slabOffset = tiltNorm * vec2(-0.018, 0.016) + (fbm(vUv * 7.5) - 0.5) * vec2(0.009, 0.009);
    vec2 iceUv = clamp(vUv + slabOffset, 0.002, 0.998);
    vec3 refractedArt = sampleBaseSrgb(uMap, artUv(iceUv));
    if (uLightsOff > 0.5) refractedArt *= 0.40;

    // Cool glacial color shift while keeping dark contours and character silhouette crystal clear
    float artLum = luma(refractedArt);
    vec3 iceShadow = vec3(0.09, 0.28, 0.48);
    vec3 iceMid    = vec3(0.42, 0.78, 0.96);
    vec3 iceWhite  = vec3(0.92, 0.98, 1.00);
    vec3 tintedArt = mix(refractedArt, refractedArt * vec3(0.76, 0.94, 1.12) + iceShadow * 0.22, 0.46);
    tintedArt = mix(tintedArt, iceMid * (0.35 + artLum * 0.75), 0.24);
    // Boost edge silhouette slightly inside the translucent ice
    tintedArt = mix(tintedArt, refractedArt * 0.75 + iceShadow * 0.15, artEdge * 0.32);

    // Chunky geometric ice cube facets & diagonal refractive planes
    vec4 vShardA = voronoiGlass(vUv + tiltNorm * 0.012, 4.6);
    vec4 vShardB = voronoiGlass(vUv * 1.18 - vec2(0.17, 0.31), 9.2);
    float iceCrack = exp(-vShardA.y * 26.0) * 0.78 + exp(-vShardB.y * 34.0) * 0.42;
    vec3 facetN = normalize(vec3(
      (vShardA.z - 0.5) * 0.45 + (vShardB.z - 0.5) * 0.25 + artGrad.x * 0.55,
      (vShardA.w - 0.5) * 0.45 + (vShardB.w - 0.5) * 0.25 + artGrad.y * 0.55,
      1.0
    ));
    float facetSpec = pow(max(dot(halfVec, facetN), 0.0), 28.0);
    float facetBroad = pow(max(dot(halfVec, facetN), 0.0), 7.0);

    // Stereotypical thick glossy ice block specular streaks (diagonal cartoon/crystal window gleams)
    float diagCoord = vUv.x * 0.78 + vUv.y * 0.62;
    float diagFocus = pUv.x * 0.78 + pUv.y * 0.62 + tiltNorm.x * 0.28 - tiltNorm.y * 0.12;
    float iceGlareMain = exp(-pow((diagCoord - diagFocus) * 8.5, 2.0));
    float iceGlareSub  = exp(-pow((diagCoord - diagFocus + 0.22) * 18.0, 2.0));
    float iceCubeEdgeBevel = smoothstep(0.085, 0.018, minEdge);
    float frostCrust = clamp(iceCubeEdgeBevel * (0.52 + 0.48 * fbm(vUv * 14.0)), 0.0, 1.0);
    float innerFrostRim = smoothstep(0.055, 0.032, minEdge) * smoothstep(0.010, 0.025, minEdge);

    float cryoSparkles = microGlitter(vUv, tiltNorm, 68.0, 0.64, 0.7) * 0.55
                       + starGlint(vUv + tiltNorm * 0.014, tiltNorm, 16.0) * 0.52;

    col = mix(tintedArt, mix(iceMid, iceWhite, 0.68), frostCrust * 0.46);
    col += iceMid * (facetBroad * 0.16 + iceCubeEdgeBevel * fresnel * 0.34);
    col += iceWhite * (iceCrack * 0.36 + facetSpec * 0.42 + iceGlareMain * 0.28 + iceGlareSub * 0.36 + innerFrostRim * 0.30 + cryoSparkles);
  } else if (uFinishMode == 23) {
    // 23: NEVADA (Falling Snow Inside Card + Soft Pastel Illustration Palette + Snowy Frost Details)
    float lum = baseL;
    // Soft dreamy pastel transformation preserving clean contrast & character clarity
    float maxC = max(base.r, max(base.g, base.b));
    float minC = min(base.r, min(base.g, base.b));
    vec3 softDesat = mix(vec3(lum), base, 0.58);
    vec3 pastelLift = softDesat * 0.74 + vec3(0.24, 0.22, 0.26);
    // Warm-cool winter pastel harmony (rosy peach highlights, lilac-sky shadows)
    vec3 pastelWash = mix(vec3(0.78, 0.86, 0.98), vec3(0.99, 0.84, 0.90), smoothstep(0.25, 0.85, lum));
    vec3 pastelArt = mix(pastelLift, pastelLift * pastelWash * 1.12, 0.44);
    // Keep soft pastel crispness in subtle edges
    pastelArt = mix(pastelArt, base * 0.45 + vec3(0.45, 0.42, 0.48), clamp((maxC - minC) * 0.18, 0.0, 0.22));
    if (uLightsOff > 0.5) pastelArt *= 0.46;

    // Accumulated snowy powder & frost detail along upper contours and card frame borders
    float contourFrost = clamp(artEdge * smoothstep(-0.35, 0.55, artGrad.y), 0.0, 1.0);
    float fineFrostNoise = fbm(vUv * 22.0);
    float topDrift = smoothstep(0.78, 0.98, vUv.y + (fineFrostNoise - 0.5) * 0.08);
    float bottomDrift = smoothstep(0.18, 0.01, vUv.y + (fineFrostNoise - 0.5) * 0.07);
    float borderFrost = smoothstep(0.068, 0.012, minEdge) * (0.45 + 0.55 * fineFrostNoise);
    float snowDetails = clamp(contourFrost * 0.45 + topDrift * 0.55 + bottomDrift * 0.52 + borderFrost * 0.58, 0.0, 0.92);

    // Three animated parallax layers of visibly falling snow inside the card
    float fallingSnow = 0.0;
    for (int layer = 0; layer < 3; layer++) {
      float fl = float(layer);
      float gridScale = 6.2 + fl * 5.2;
      float fallSpeed = 0.16 - fl * 0.032;
      float swayAmp = 0.22 - fl * 0.05;
      vec2 layerParallax = tiltNorm * (0.022 - fl * 0.007);
      // Increasing uv.y as uTime increases makes flakes descend smoothly from top to bottom
      vec2 snowUv = (vUv + layerParallax) * vec2(gridScale, gridScale * 1.38)
                  + vec2(sin(uTime * (0.9 + fl * 0.35) + vUv.y * 4.2 + fl) * swayAmp, uTime * fallSpeed * gridScale);
      vec2 cell = floor(snowUv);
      vec2 f = fract(snowUv) - 0.5;
      vec2 rnd = hash22(cell + fl * 53.1);
      if (rnd.x > 0.34) {
        vec2 flakePos = (rnd - 0.5) * 0.58 + vec2(sin(uTime * 1.6 + rnd.y * 12.0) * 0.08, 0.0);
        float d = length(f - flakePos);
        float radius = (0.14 - fl * 0.024) * (0.75 + 0.5 * rnd.y);
        float softFlake = smoothstep(radius + 0.05, max(0.01, radius * 0.25), d);
        float halo = exp(-d * 7.5) * 0.35;
        // Foreground crystal cross detail on largest flakes
        float crystalArm = fl < 0.5
          ? (exp(-abs(f.x - flakePos.x) * 26.0 - abs(f.y - flakePos.y) * 6.0) + exp(-abs(f.y - flakePos.y) * 26.0 - abs(f.x - flakePos.x) * 6.0)) * 0.45
          : 0.0;
        fallingSnow += (softFlake + halo + crystalArm) * (1.0 - fl * 0.18);
      }
    }

    float frostShimmer = microGlitter(vUv, tiltNorm, 60.0, 0.72, 0.8) * 0.32;
    vec3 snowColor = vec3(0.97, 0.99, 1.00);
    vec3 frostTint = vec3(0.84, 0.94, 1.00);

    col = mix(pastelArt, mix(frostTint, snowColor, 0.72), snowDetails * 0.56);
    col += snowColor * clamp(fallingSnow * 0.72 + frostShimmer, 0.0, 0.95);
    col += vec3(0.98, 0.86, 0.94) * fresnel * borderFrost * 0.25;
  } else if (uFinishMode == 24) {
    // 24: NAVIDEÑA — Standard variant has Starlight Cross-Hatch, Tinsel Garlands & Candy-Cane Frame.
    // Special variant (uThemeMode == 13, Miku & Teto Dec 25): "Festivo (Especial)" keeps ONLY
    // the 3D Santa hat and diagonal Candy-Cane Frame, replacing stars & garlands with a richly
    // crafted dual-tone brushed metallic crimson & emerald foil inspired by uFinishMode == 7.
    float aspectEdge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y) * 1.38);

    if (uThemeMode == 13) {
      // Anisotropic dual-axis brushed metal grain (horizontally swept foil + fine micro-satin tooth)
      float brushLong = noise2(vec2(vUv.x * 18.0 + tiltNorm.x * 0.4, vUv.y * 260.0));
      float brushCross = noise2(vec2(vUv.x * 190.0, vUv.y * 22.0 - tiltNorm.y * 0.35));
      float brush = brushLong * 0.72 + brushCross * 0.28;
      float hairlines = 0.5 + 0.5 * sin(vUv.y * 380.0 + brushLong * 3.8);

      // Diagonal dual-metal division gliding dynamically with viewing angle
      float foilFlow = sin((vUv.x * 2.35 - vUv.y * 1.55) * 3.14159265 + tiltNorm.x * 2.4 - tiltNorm.y * 1.4 + brush * 0.45);
      float metalBalance = smoothstep(-0.62, 0.62, foilFlow + sin(vUv.x * 5.2 + vUv.y * 2.8 - tiltNorm.x * 2.2) * 0.28);

      // Deep forged crimson & electric ruby metallic ramps (modeled after metallic-foil gold ramp)
      float redBand = clamp(0.42 + 0.58 * sin(vUv.x * 9.0 - vUv.y * 3.2 - tiltNorm.x * 4.4 + brush * 1.15), 0.0, 1.0);
      vec3 rubyDark = vec3(0.50, 0.04, 0.12);
      vec3 rubyMid  = vec3(0.86, 0.09, 0.22);
      vec3 rubyHot  = vec3(1.00, 0.42, 0.52);
      vec3 metalRed = mix(mix(rubyDark, rubyMid, smoothstep(0.0, 0.62, redBand)), rubyHot, smoothstep(0.58, 1.0, redBand));

      // Deep alpine pine & jewel emerald metallic ramps
      float greenBand = clamp(0.42 + 0.58 * sin(vUv.x * 8.4 + vUv.y * 4.1 + tiltNorm.x * 4.1 + brush * 1.15), 0.0, 1.0);
      vec3 emDark = vec3(0.02, 0.28, 0.16);
      vec3 emMid  = vec3(0.05, 0.64, 0.38);
      vec3 emHot  = vec3(0.32, 0.94, 0.66);
      vec3 metalGreen = mix(mix(emDark, emMid, smoothstep(0.0, 0.60, greenBand)), emHot, smoothstep(0.56, 1.0, greenBand));

      // Razor-thin brushed silver/pearl seam right where red & green alloy flows meet
      float alloySeam = exp(-pow((metalBalance - 0.5) * 8.5, 2.0));
      vec3 metalTint = mix(metalRed, metalGreen, metalBalance);
      metalTint = mix(metalTint, vec3(0.96, 0.98, 0.95), alloySeam * 0.28);

      // Modulate gently with brushed micro-streaks for genuine stamped foil tactility
      metalTint *= (0.86 + 0.22 * brush + 0.08 * hairlines);

      // Physical specular sheen & moving studio softbox gliding across the metallic card
      vec3 metalNormal = normalize(vec3(artGrad * 2.4 + vec2((brushLong - 0.5) * 0.16, (brushCross - 0.5) * 0.22), 1.0));
      float ndhMetal = max(dot(halfVec, metalNormal), 0.0);
      float spec = pow(ndhMetal, 28.0);
      float broadSheen = pow(ndhMetal, 6.0);
      float sweepPos = (vUv.x * 0.85 - vUv.y * 0.45) - (tiltNorm.x * 0.62 - tiltNorm.y * 0.28);
      float metallicSweep = exp(-pow(sweepPos * 3.8, 2.0));
      float secondarySweep = exp(-pow((sweepPos + 0.42) * 5.2, 2.0));

      // Masking modeled after uFinishMode == 7 (metallic-foil): hugs borders, crisp linework/edges & highlights
      // while protecting character skin/faces from turning muddy
      float lumaProtect = 1.0 - smoothstep(0.58, 0.92, baseL) * 0.36;
      float edgeMetal = clamp(max(borderMask * 1.15, artEdge * 1.10 + smoothstep(0.52, 0.90, baseL) * 0.48), 0.0, 1.0);
      float globalFoilWash = (0.14 + 0.16 * metallicSweep + 0.08 * secondarySweep) * lumaProtect;
      float metalMask = clamp(max(edgeMetal, globalFoilWash), 0.0, 1.0);

      // Layered metallic shading: preserve vibrant artwork underneath while stamping crisp crimson/emerald foil
      vec3 metalLit = base * 0.42 + metalTint * (0.76 + broadSheen * 0.28 + spec * 0.78 + metallicSweep * 0.42 + secondarySweep * 0.20);
      col = mix(base, metalLit, metalMask * 0.78);

      // Specular metallic highlight ridge along art contours and brushed sheen band
      col += mix(metalTint, vec3(1.0, 0.98, 0.95), 0.45) * (spec * edgeMetal * 0.54 + metallicSweep * fresnel * 0.24);

      // Fine ruby/emerald/pearl metallic micro-flake glitter (no star crosses!)
      float flakeA = microGlitter(vUv, tiltNorm, 62.0, 0.64, 0.9);
      float flakeB = microGlitter(vUv + vec2(0.17, 0.31), tiltNorm * 1.1, 88.0, 0.70, 1.1);
      vec3 flakeColA = mix(rubyHot, emHot, smoothstep(0.25, 0.75, metalBalance));
      vec3 flakeColB = mix(vec3(1.0, 0.96, 0.90), metalTint, 0.45);
      col += flakeColA * flakeA * 0.62 + flakeColB * flakeB * 0.48;

      // Delicate inner metallic rim aura separating the foil artwork from the candy-cane bevel
      float innerRimGlow = smoothstep(0.09, 0.044, aspectEdge) * smoothstep(0.040, 0.047, aspectEdge);
      col += metalTint * innerRimGlow * 0.32;
    } else {
      // 1. Starlight / Secret Rare fine cross-lines & crossed sparkles STRICTLY in crimson, pine green, champagne gold
      float g0 = pow(0.5 + 0.5 * sin(vUv.x * 235.0), 22.0);
      float g90 = pow(0.5 + 0.5 * sin(vUv.y * 320.0), 22.0);
      float g45 = pow(0.5 + 0.5 * sin((vUv.x + vUv.y * 1.38) * 165.0), 22.0);
      float gm45 = pow(0.5 + 0.5 * sin((vUv.x - vUv.y * 1.38) * 165.0), 22.0);
      float starGrid = clamp(g0 + g90 + g45 + gm45, 0.0, 1.0);

      vec2 rotUv = vec2(vUv.x * 0.7071 - vUv.y * 0.7071, vUv.x * 0.7071 + vUv.y * 0.7071);
      float starAxis = starGlint(vUv + tiltNorm * 0.015, tiltNorm, 13.0);
      float starDiag = starGlint(rotUv + tiltNorm * 0.012, tiltNorm, 13.0);
      float sparkleDust = microGlitter(vUv, tiltNorm, 78.0, 0.54, 1.15);
      float crossSparkles = clamp(starAxis * 0.92 + starDiag * 0.74, 0.0, 1.25);

      float triPhase = vUv.x * 1.35 + vUv.y * 0.95 + dot(tiltNorm, vec2(0.82, 0.52)) + starGrid * 0.14;
      vec3 starTone = yuletideTriColor(triPhase);
      vec3 sparkleTone = yuletideTriColor(triPhase + 0.34);
      float beam = exp(-pow(distance(vUv, pUv) * 2.15, 2.0));
      float lumaProtect = 1.0 - smoothstep(0.50, 0.88, baseL) * 0.44;
      float foilAmt = mix(0.76, 0.48, smoothstep(0.54, 0.92, baseL));

      vec3 starFoil = starTone * (0.24 + starGrid * (0.44 + 0.56 * beam) + beam * 0.30);
      col = blendColorDodge(base, starFoil, foilAmt);
      col += mix(sparkleTone, vec3(1.0, 0.97, 0.90), 0.36) * crossSparkles * (0.50 + 0.50 * lumaProtect) * 0.82;
      col += mix(starTone, vec3(1.0, 0.94, 0.78), 0.40) * sparkleDust * 0.68;

      // Glossy 3-tone glaze wave across bright highlights without introducing rainbow hues
      float brightGlaze = smoothstep(0.32, 0.88, baseL);
      vec3 triWaveTint = mix(vec3(1.0), clamp(mix(starTone, sparkleTone, 0.45) * 1.22 + 0.18, 0.30, 1.02), 0.46 + starGrid * 0.24 + beam * 0.18);
      col = mix(col, col * triWaveTint, brightGlaze * (0.44 + 0.24 * beam));

      // 2. Foil imitating fine, tousled metallic tinsel strands (espumillón) cascading from the top frame
      vec2 tinselA = evalTinselLayer(vUv, tiltNorm, 20.0, 0.44, 11.0);
      vec2 tinselB = evalTinselLayer(vUv + vec2(0.022, 0.0), tiltNorm, 27.0, 0.34, 37.0);
      vec3 cTinselCrimson = vec3(0.86, 0.07, 0.18);
      vec3 cTinselFir     = vec3(0.05, 0.46, 0.23);
      vec3 cTinselGold    = vec3(1.00, 0.84, 0.22);

      vec3 colA = tinselA.y < 0.5 ? cTinselCrimson : (tinselA.y < 1.5 ? cTinselFir : cTinselGold);
      vec3 colB = tinselB.y < 0.5 ? cTinselGold : (tinselB.y < 1.5 ? cTinselCrimson : cTinselFir);

      float strandSheen = pow(max(dot(halfVec, normalize(vec3(sin(vUv.x * 90.0) * 0.38, 0.25, 1.0))), 0.0), 12.0);
      float metallicSweep = exp(-pow((vUv.x * 0.9 - vUv.y * 0.4 - tiltNorm.x * 0.48) * 3.8, 2.0));
      float tinselMask = clamp(max(tinselA.x * 0.92, tinselB.x * 0.98), 0.0, 1.0);
      vec3 tinselHue = mix(colA, colB, smoothstep(0.18, 0.72, tinselB.x / max(tinselA.x + tinselB.x, 0.01)));
      vec3 tinselMetal = tinselHue * (0.72 + 0.55 * strandSheen + 0.46 * metallicSweep)
                       + vec3(1.0, 0.97, 0.88) * (strandSheen * 0.52 + metallicSweep * 0.24 * tinselMask);

      // Metallic foil blends strongly onto upper cascade while staying vibrant
      col = mix(col, max(col * 0.42, tinselMetal), tinselMask * 0.78);
      col += tinselHue * tinselMask * (strandSheen * 0.45 + 0.12);
    }

    // 3. Outer frame & bevels: Diagonal Raised Spot-Gloss Pattern in Shiny Red & Pearlescent White
    float frameOuterStop = 0.044;
    float frameRegion = 1.0 - smoothstep(frameOuterStop - 0.004, frameOuterStop + 0.005, aspectEdge);
    float innerShadow = smoothstep(frameOuterStop + 0.016, frameOuterStop, aspectEdge) * (1.0 - frameRegion);

    // Diagonal stripe wave (45 degrees in card visual aspect)
    float diagCoord = (vUv.x + vUv.y * 1.38) * 16.0;
    float stripeSin = sin(diagCoord * 3.14159265);
    float stripeRedMask = smoothstep(-0.14, 0.14, stripeSin);

    // Analytical raised bevel + alternating spot-gloss ridge dome for realistic varnish specular
    float bezelSlope = smoothstep(0.0, 0.011, aspectEdge) * smoothstep(frameOuterStop + 0.002, frameOuterStop - 0.012, aspectEdge);
    float edgeDirX = vUv.x < 0.5 ? 1.0 : -1.0;
    float edgeDirY = vUv.y < 0.5 ? 1.0 : -1.0;
    float edgeChoice = step(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y) * 1.38);
    vec2 bevelNormalXY = mix(vec2(0.0, edgeDirY), vec2(edgeDirX, 0.0), edgeChoice)
                       * (smoothstep(0.014, 0.0, aspectEdge) - smoothstep(frameOuterStop - 0.015, frameOuterStop, aspectEdge));
    float stripeHeightGrad = cos(diagCoord * 3.14159265) * 0.65;
    vec3 N_spotFrame = normalize(vec3(bevelNormalXY * 1.65 + vec2(stripeHeightGrad, stripeHeightGrad * 0.72) * 0.55, 1.0));

    vec3 R_frame = reflect(-viewDir, N_spotFrame);
    float frameSoftbox = smoothstep(0.28, 0.04, abs((R_frame.x * 0.84 + R_frame.y * 0.44) - (tiltNorm.x * 0.45 - tiltNorm.y * 0.25)));
    float ndhFrame = max(dot(N_spotFrame, halfVec), 0.0);
    float ndvFrame = max(dot(N_spotFrame, viewDir), 0.0);
    float ggxFrame = clamp((0.0024 / max(3.14159 * pow(ndhFrame * ndhFrame * (0.0024 - 1.0) + 1.0, 2.0), 0.0005)) * 0.018, 0.0, 1.45);
    float fresnelFrame = 0.04 + 0.96 * pow(1.0 - ndvFrame, 4.0);

    vec3 redGloss = vec3(0.88, 0.06, 0.15) * (0.86 + 0.22 * bezelSlope);
    float pearlPhase = vUv.x * 1.8 - vUv.y * 1.2 + dot(tiltNorm, vec2(0.9, 0.6));
    vec3 pearlSheen = mix(vec3(0.95, 0.96, 0.98), vec3(1.00, 0.92, 0.94), 0.5 + 0.5 * sin(pearlPhase * 4.5));
    vec3 pearlGloss = pearlSheen * (0.90 + 0.14 * bezelSlope);

    vec3 baseFrameCol = mix(pearlGloss, redGloss, stripeRedMask);
    vec3 spotFrameLit = baseFrameCol
      + vec3(1.0, 0.99, 0.97) * (ggxFrame * 0.68 + frameSoftbox * (0.34 + fresnelFrame * 0.45))
      + pearlSheen * (1.0 - stripeRedMask) * fresnelFrame * 0.18;

    // Fine champagne-gold chamfer wire right along the inner frame edge
    float innerGoldWire = exp(-pow((aspectEdge - (frameOuterStop - 0.001)) * 320.0, 2.0));
    spotFrameLit = mix(spotFrameLit, vec3(0.98, 0.83, 0.42), innerGoldWire * 0.88);

    // Subtle cast drop-shadow beneath the raised varnished bezel onto card body
    col *= (1.0 - innerShadow * 0.28);
    col = mix(col, spotFrameLit, frameRegion);
  } else if (uFinishMode == 25) {
    // 25: FUEGOS ARTIFICIALES — Grand Multi-Layer Pyrotechnic Festival over Midnight Velvet Foil
    vec2 cenVec = (vUv - vec2(0.5, 0.50)) * vec2(1.0, 1.38);
    float radial = length(cenVec);
    float nightVignette = smoothstep(0.12, 0.76, radial);

    // Subtle deep-indigo nocturnal sky gradient so colors pop like real fireworks while keeping artwork legible
    vec3 skyTint = mix(vec3(0.07, 0.08, 0.18), vec3(0.02, 0.03, 0.09), clamp(vUv.y * 0.8 + nightVignette * 0.5, 0.0, 1.0));
    float darkFactor = uLightsOff > 0.5 ? 0.52 : 0.76;
    vec3 duskArt = mix(base * darkFactor, base * vec3(0.46, 0.50, 0.74) + skyTint * 0.28, nightVignette * 0.62);

    // Gentle holographic foil sheen following tilt angle across the night-lacquered card
    float skySheen = pow(max(0.0, 1.0 - abs((vUv.x - 0.5) * 1.35 + (vUv.y - 0.5) * 0.55 - tiltNorm.x * 0.42)), 4.0);
    vec3 foilGlint = mix(vec3(0.98, 0.82, 0.42), vec3(0.56, 0.84, 1.0), clamp(vUv.x + tiltNorm.y * 0.35, 0.0, 1.0));
    float tiltIntensity = clamp(length(tiltNorm), 0.0, 1.0);
    duskArt += foilGlint * skySheen * (0.06 + 0.08 * tiltIntensity);

    // 6 staggered foreground & background shells with parallax depth & crisp early-outs
    vec4 b1 = evalFireworkBurst(
      vUv, vec2(0.50, 0.70), uTime * 0.30 + 0.08, 0.35, 28.0,
      vec3(1.00, 0.92, 0.46), vec3(1.00, 0.52, 0.14), vec3(1.00, 0.98, 0.82), tiltNorm, 0.028
    );
    vec4 b2 = evalFireworkBurst(
      vUv, vec2(0.24, 0.62), uTime * 0.35 + 0.34, 0.27, 22.0,
      vec3(1.00, 0.40, 0.58), vec3(0.96, 0.12, 0.34), vec3(1.00, 0.86, 0.44), tiltNorm, 0.016
    );
    vec4 b3 = evalFireworkBurst(
      vUv, vec2(0.77, 0.59), uTime * 0.33 + 0.62, 0.28, 24.0,
      vec3(0.52, 0.94, 1.00), vec3(0.16, 0.46, 1.00), vec3(0.94, 0.98, 1.00), tiltNorm, 0.018
    );
    vec4 b4 = evalFireworkBurst(
      vUv, vec2(0.32, 0.34), uTime * 0.31 + 0.84, 0.26, 20.0,
      vec3(0.98, 0.92, 0.38), vec3(0.12, 0.88, 0.52), vec3(0.68, 1.00, 0.78), tiltNorm, 0.014
    );
    vec4 b5 = evalFireworkBurst(
      vUv, vec2(0.70, 0.33), uTime * 0.37 + 0.19, 0.26, 22.0,
      vec3(0.98, 0.54, 1.00), vec3(0.62, 0.18, 0.96), vec3(1.00, 0.86, 0.36), tiltNorm, 0.022
    );
    vec4 b6 = evalFireworkBurst(
      vUv, vec2(0.50, 0.46), uTime * 0.28 + 0.51, 0.31, 26.0,
      vec3(1.00, 0.86, 0.34), vec3(0.98, 0.32, 0.42), vec3(0.62, 0.95, 1.00), tiltNorm, 0.032
    );

    vec3 pyrotechnics = b1.rgb + b2.rgb + b3.rgb + b4.rgb + b5.rgb + b6.rgb;
    float burstLight = clamp((b1.a + b2.a + b3.a + b4.a + b5.a + b6.a) * 0.58, 0.0, 1.0);

    // Dynamically illuminate the card artwork underneath whenever shells detonate!
    vec3 litArt = duskArt + base * burstLight * (uLightsOff > 0.5 ? 0.58 : 0.44);

    // Two-depth floating golden brocade embers & sparkling star dust
    float sparkFar = microGlitter(vUv + vec2(tiltNorm.x * 0.012, uTime * 0.016), tiltNorm, 68.0, 0.54, 1.25);
    float sparkNear = microGlitter(vUv + vec2(-tiltNorm.x * 0.022, -uTime * 0.024), tiltNorm, 42.0, 0.62, 1.55);
    float glintStars = starGlint(vUv, tiltNorm, 12.0);
    vec3 emberWarm = mix(vec3(1.0, 0.86, 0.34), vec3(1.0, 0.46, 0.68), 0.5 + 0.5 * sin(vUv.x * 8.0 + uTime * 1.1));
    vec3 emberCool = mix(vec3(0.62, 0.92, 1.0), vec3(1.0, 0.94, 0.62), 0.5 + 0.5 * cos(vUv.y * 7.0 - uTime * 0.9));

    // Jewel-toned golden-ruby-sapphire specular rim
    float nightRim = borderMask * (0.45 + 0.55 * fresnel);
    vec3 rimHue = mix(vec3(1.0, 0.84, 0.30), vec3(1.0, 0.38, 0.56), 0.5 + 0.5 * sin(vUv.x * 5.0 - vUv.y * 4.0 + tiltNorm.x * 2.6));
    float fwEdge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y) * 1.38);
    float innerEdgeArg = (fwEdge - 0.020) * 160.0;
    float innerEdgeGlow = exp(-(innerEdgeArg * innerEdgeArg)) * (0.35 + 0.55 * burstLight);

    // Gentle highlight rolloff so overlapping bursts stay rich, jewel-bright, and never clip muddy
    vec3 hdrPyro = pyrotechnics / (vec3(1.0) + pyrotechnics * 0.28);
    col = litArt
        + hdrPyro * 1.18
        + emberWarm * sparkFar * 0.55
        + emberCool * sparkNear * 0.72
        + vec3(1.0, 0.95, 0.82) * glintStars * 0.48
        + rimHue * (nightRim * 0.56 + innerEdgeGlow * 0.42);
  } else if (uFinishMode == 26) {
    // 26: TALLADO EN MADERA — Hand-Carved Walnut & Oak Relief with Pyrography & Beeswax Satin Sheen
    vec2 carveGrad = sampleSobelGradient(vUv, 1.35);
    float pore = noise2(vec2(vUv.x * 115.0, vUv.y * 14.0));
    float warp = fbm(vec2(vUv.x * 3.6 + 1.4, vUv.y * 5.2));
    float ringDist = length((vUv - vec2(0.54, 0.40)) * vec2(2.6, 0.85));
    float grainWave = sin((vUv.x * 19.0 + warp * 4.2 + ringDist * 6.5) * 3.14159);
    float fineRing = smoothstep(-0.65, 0.78, grainWave);
    float earlyLate = mix(fineRing, pore, 0.22);

    vec3 honeyOak = vec3(0.76, 0.54, 0.30);
    vec3 midChestnut = vec3(0.52, 0.31, 0.14);
    vec3 darkWalnut = vec3(0.24, 0.12, 0.05);
    vec3 woodAlbedo = mix(darkWalnut, mix(midChestnut, honeyOak, earlyLate), clamp(baseL * 0.78 + 0.26, 0.0, 1.0));

    // Subtle chisel gouge striations + tilted relief normal
    float gouge = sin((vUv.x * 38.0 - vUv.y * 22.0 + warp * 2.5) * 6.28318) * 0.5 + 0.5;
    vec2 grainSlope = vec2(cos((vUv.x * 19.0 + warp * 4.2) * 3.14159) * 0.22, (gouge - 0.5) * 0.12);
    vec3 woodN = normalize(vec3(-(carveGrad.x * 1.45 + grainSlope.x), -(carveGrad.y * 1.45 + grainSlope.y), 0.74));
    vec3 woodL = normalize(vec3(tiltNorm.x * 1.35 + 0.32, tiltNorm.y * 1.25 + 0.46, 0.82));
    vec3 woodH = normalize(woodL + vec3(0.0, 0.0, 1.0));
    float woodDiff = clamp(dot(woodN, woodL), 0.0, 1.0);
    float waxSpec = pow(clamp(dot(woodN, woodH), 0.0, 1.0), 22.0) * 0.28;

    // Harmonize subject art with warm burnt pyrography outlines & woodstained midtones
    vec3 stainedArt = mix(base * woodAlbedo * 1.45, woodAlbedo, 0.34);
    float pyroChar = smoothstep(0.18, 0.68, artEdge) * 0.72 + (1.0 - woodDiff) * 0.16;
    stainedArt = mix(stainedArt, vec3(0.11, 0.055, 0.02), clamp(pyroChar * 0.65, 0.0, 0.75));
    col = stainedArt * (0.74 + 0.48 * woodDiff) + vec3(1.0, 0.86, 0.64) * (waxSpec + waxSpec * fresnel);

    // Carved wooden outer moulding frame with diagonal miter joints & inner bevel
    float woodAspectEdge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y) * 1.38);
    float frameStop = 0.056;
    float woodFrame = smoothstep(frameStop, frameStop - 0.011, woodAspectEdge);
    float innerGroove = exp(-pow((woodAspectEdge - (frameStop + 0.002)) * 220.0, 2.0));
    float miterDiag = min(
      abs((vUv.x - 0.5) * 1.0 - (vUv.y - 0.5) * 1.38),
      abs((vUv.x - 0.5) * 1.0 + (vUv.y - 0.5) * 1.38)
    );
    float miterLine = smoothstep(0.008, 0.001, miterDiag) * woodFrame;
    float bevelWave = sin((woodAspectEdge / max(frameStop, 0.001)) * 3.14159);
    vec3 frameWood = mix(darkWalnut, mix(midChestnut, honeyOak, 0.35 + 0.45 * earlyLate), 0.32 + 0.68 * bevelWave);
    frameWood = mix(frameWood, vec3(0.10, 0.05, 0.02), miterLine * 0.62);
    frameWood += vec3(0.98, 0.80, 0.52) * (waxSpec * 1.25 + fresnel * bevelWave * 0.22);

    col = mix(col, vec3(0.12, 0.06, 0.025), innerGroove * 0.68);
    col = mix(col, frameWood, woodFrame);
    if (uLightsOff > 0.5) col *= 0.48;
  } else if (uFinishMode == 27) {
    // 27: CORAZONES DE AMISTAD (Upgraded!) — 3D Parallax Rose-Gold Heart Foil, Heartbeat Pulse & Pearlescent Sweep
    float hPulse = 0.5 + 0.5 * pow(0.5 + 0.5 * sin(uTime * 2.4), 4.0);
    float tiltMag = clamp(length(tiltNorm), 0.0, 1.3);

    // Three depth planes of embossed hearts floating smoothly upward with tilt parallax
    vec3 hBack = evalHeartLayer(vUv, tiltNorm, 3.1, 0.022, 1.0, uTime);
    vec3 hMid  = evalHeartLayer(vUv + vec2(0.17, 0.09), tiltNorm, 4.9, 0.036, 2.3, uTime);
    vec3 hFore = evalHeartLayer(vUv + vec2(0.41, 0.27), tiltNorm, 7.6, 0.052, 3.9, uTime);

    // Iridescent rose-gold / champagne / blush pearlescent foil sweep
    float hSweepCoord = vUv.x * 0.78 + vUv.y * 0.62 + tiltNorm.x * 0.42 - tiltNorm.y * 0.28;
    float hb1Arg = (fract(hSweepCoord * 0.9 + 0.3) - 0.5) * 4.8;
    float hb2Arg = (fract(hSweepCoord * 1.4 - 0.15) - 0.5) * 11.0;
    float hBand1 = exp(-(hb1Arg * hb1Arg));
    float hBand2 = exp(-(hb2Arg * hb2Arg));
    vec3 rosePearl = mix(
      vec3(0.99, 0.42, 0.58),
      mix(vec3(1.00, 0.84, 0.56), vec3(0.99, 0.72, 0.88), 0.5 + 0.5 * sin(hSweepCoord * 5.2 + uTime * 0.5)),
      0.48 + 0.32 * sin(vUv.y * 4.2 - tiltNorm.y * 2.5)
    );
    vec3 rubyGlow = vec3(0.98, 0.18, 0.42);
    vec3 champGold = vec3(1.00, 0.88, 0.58);

    // Keep character art crisp and luminous with gentle warm rose luster
    vec3 heartBase = base;
    if (uLightsOff > 0.5) {
      heartBase = base * 0.56 + vec3(0.16, 0.03, 0.08);
    }
    heartBase = blendColorDodge(heartBase, rosePearl * (0.20 + 0.26 * hBand1 + 0.18 * hBand2), 0.52);

    // Soft rose bokeh hearts + crisp mid-plane embossed hearts + sparkling foreground hearts
    vec3 hGlow = rubyGlow * hBack.x * (0.20 + 0.14 * hPulse)
               + mix(rosePearl, champGold, 0.38) * hBack.y * 0.28
               + mix(vec3(1.0, 0.56, 0.74), champGold, 0.24) * hMid.x * (0.26 + 0.16 * tiltMag)
               + champGold * hMid.y * (0.55 + 0.32 * hPulse)
               + vec3(1.0, 0.96, 0.94) * hMid.z * 0.72
               + vec3(1.0, 0.74, 0.84) * hFore.x * 0.22
               + vec3(1.0, 0.92, 0.78) * (hFore.y * 0.56 + hFore.z * 0.86);

    // Fine rose-champagne micro glitter & 4-point star sparkles
    float hGlitter = microGlitter(vUv, tiltNorm, 66.0, 0.54, 1.35);
    float hStars = starGlint(vUv + tiltNorm * 0.015, tiltNorm, 11.0);
    hGlow += mix(vec3(1.0, 0.72, 0.84), champGold, 0.5) * hGlitter * (0.48 + 0.24 * hPulse);
    hGlow += vec3(1.0, 0.95, 0.92) * hStars * (0.52 + 0.28 * hPulse);

    // Sculpted rose-gold filigree border with glowing heart accents at corners
    float hEdge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y) * 1.38);
    float hFrameOuter = smoothstep(0.044, 0.030, hEdge);
    float hInnerArg = (hEdge - 0.052) * 185.0;
    float hInnerLine = exp(-(hInnerArg * hInnerArg));
    float hCornerD = min(
      min(sdHeartFoil((vUv - vec2(0.08, 0.07)) / 0.055) * 0.055, sdHeartFoil((vUv - vec2(0.92, 0.07)) / 0.055) * 0.055),
      min(sdHeartFoil((vUv - vec2(0.08, 0.93)) / 0.055) * 0.055, sdHeartFoil((vUv - vec2(0.92, 0.93)) / 0.055) * 0.055)
    );
    float hCornerGem = smoothstep(0.008, -0.004, hCornerD);
    float hCornerHalo = exp(-max(0.0, hCornerD) * 58.0) * (0.38 + 0.32 * hPulse);

    vec3 hBezel = mix(vec3(0.86, 0.22, 0.44), champGold, 0.38 + 0.52 * hBand1);
    hBezel += vec3(1.0, 0.92, 0.88) * (fresnel * 0.48 + hBand2 * 0.32);

    col = heartBase + hGlow * (uLightsOff > 0.5 ? 1.15 : 0.92);
    col = mix(col, hBezel, hFrameOuter * 0.78);
    col += champGold * (hInnerLine * (0.48 + 0.36 * hPulse) + hCornerGem * 0.92);
    col += rubyGlow * hCornerHalo * 0.58;
  } else if (uFinishMode == 28) {
    // 28: LAZO CARMESÍ — Woven Satin Crimson & Champagne-Gold Silk Ribbons with Jacquard Sheen
    float ribSweep = vUv.x * 0.65 - vUv.y * 0.55 + tiltNorm.x * 0.24 - tiltNorm.y * 0.16;
    float jacquardA = abs(sin((vUv.x + vUv.y * 1.38) * 54.0));
    float jacquardB = abs(sin((vUv.x - vUv.y * 1.38) * 54.0));
    float jacquardWeave = smoothstep(0.65, 0.96, jacquardA * jacquardB);

    // Diagonal crossed satin ribbons with woven edge gold piping
    float rCoord1 = (vUv.x - 0.18) * 0.78 + (vUv.y - 0.22) * 0.62;
    float rCoord2 = (vUv.x - 0.82) * -0.78 + (vUv.y - 0.78) * 0.62;
    float rWidth1 = abs(rCoord1 - 0.16);
    float rWidth2 = abs(rCoord2 - 0.16);
    float ribMask1 = smoothstep(0.068, 0.056, rWidth1);
    float ribMask2 = smoothstep(0.068, 0.056, rWidth2);
    float re1Arg = (rWidth1 - 0.056) * 210.0;
    float re2Arg = (rWidth2 - 0.056) * 210.0;
    float ribEdge1 = exp(-(re1Arg * re1Arg));
    float ribEdge2 = exp(-(re2Arg * re2Arg));

    // Curved satin ribbon highlight shifting with pointer/tilt
    float ss1Arg = ((vUv.x - vUv.y * 0.45) - (0.5 + tiltNorm.x * 0.42)) * 4.5;
    float ss2Arg = ((vUv.x + vUv.y * 0.45) - (0.5 - tiltNorm.y * 0.42)) * 5.2;
    float silkSheen1 = exp(-(ss1Arg * ss1Arg));
    float silkSheen2 = exp(-(ss2Arg * ss2Arg));
    float threadGrain = sin((vUv.x - vUv.y) * 260.0) * 0.06 + 0.94;

    vec3 crimsonDeep = vec3(0.56, 0.05, 0.16);
    vec3 crimsonBright = vec3(0.92, 0.18, 0.34);
    vec3 satinGold = vec3(0.98, 0.84, 0.52);

    vec3 lacqBase = base;
    if (uLightsOff > 0.5) lacqBase *= 0.52;
    // Delicate jacquard silk reflection across the whole card surface
    lacqBase += mix(crimsonBright, satinGold, 0.38) * jacquardWeave * (0.06 + 0.14 * silkSheen1);

    // Translucent satin ribbons with metallic gold piping so art still shines underneath
    vec3 ribbonCol1 = mix(crimsonDeep, crimsonBright, 0.35 + 0.65 * silkSheen1) * threadGrain;
    vec3 ribbonCol2 = mix(crimsonDeep, vec3(0.88, 0.28, 0.42), 0.35 + 0.65 * silkSheen2) * threadGrain;

    col = mix(lacqBase, mix(lacqBase * 0.72 + ribbonCol1 * 0.55, ribbonCol1, 0.28), ribMask1 * 0.82);
    col = mix(col, mix(col * 0.74 + ribbonCol2 * 0.52, ribbonCol2, 0.26), ribMask2 * 0.78);
    col += satinGold * (ribEdge1 + ribEdge2) * (0.52 + 0.40 * fresnel + 0.28 * silkSheen1);

    // Fine velvet burgundy border with double gold stitch trim
    float lzEdge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y) * 1.38);
    float lzBorder = smoothstep(0.036, 0.024, lzEdge);
    float lzStArg = (lzEdge - 0.044) * 200.0;
    float lzStitch = exp(-(lzStArg * lzStArg));
    float lzGlArg = (fract(ribSweep * 1.1 + 0.4) - 0.5) * 9.0;
    float lzGlint = exp(-(lzGlArg * lzGlArg));
    float lzDust = microGlitter(vUv, tiltNorm, 58.0, 0.62, 0.9);
    col = mix(col, mix(crimsonDeep, crimsonBright, 0.3 + 0.5 * lzGlint), lzBorder * 0.84);
    col += satinGold * (lzStitch * 0.72 + lzDust * 0.44 + lzBorder * fresnel * 0.32);
  } else if (uFinishMode == 29) {
    // 29: BRISA DE PÉTALOS — Drifting Sakura Petals in 3 Parallax Planes with Dawn Mother-of-Pearl Sheen
    float pTiltMag = clamp(length(tiltNorm), 0.0, 1.3);
    vec3 pBack = evalPetalLayer(vUv, tiltNorm, 3.3, 0.028, 1.4, uTime);
    vec3 pMid  = evalPetalLayer(vUv + vec2(0.29, 0.14), tiltNorm, 5.2, 0.046, 2.8, uTime);
    vec3 pFore = evalPetalLayer(vUv + vec2(0.57, 0.41), tiltNorm, 7.8, 0.068, 4.2, uTime);

    // Warm dawn mother-of-pearl sheen shifting smoothly across blush, peach & soft lilac
    float dawnCoord = vUv.x * 0.72 + vUv.y * 0.58 + tiltNorm.x * 0.38 - tiltNorm.y * 0.24;
    float dawnWave = 0.5 + 0.5 * sin(dawnCoord * 4.4 + uTime * 0.4);
    vec3 pearlBlush = mix(vec3(1.00, 0.78, 0.88), vec3(1.00, 0.90, 0.84), dawnWave);
    vec3 sakuraDeep = vec3(0.96, 0.46, 0.66);
    vec3 lilacMist  = vec3(0.84, 0.76, 1.00);
    vec3 dawnSheen = mix(pearlBlush, lilacMist, smoothstep(0.15, 0.88, vUv.y) * 0.42);
    float skBandArg = (fract(dawnCoord * 0.82 + 0.25) - 0.5) * 4.2;
    float sheenBand = exp(-(skBandArg * skBandArg));

    vec3 skBase = base;
    if (uLightsOff > 0.5) skBase = base * 0.58 + vec3(0.11, 0.06, 0.10);
    skBase = blendColorDodge(skBase, dawnSheen * (0.16 + 0.24 * sheenBand), 0.46);

    vec3 petalLight = vec3(1.00, 0.93, 0.96);
    vec3 pGlow = mix(sakuraDeep, pearlBlush, 0.52) * pBack.x * 0.26
               + pearlBlush * pBack.y * 0.20
               + mix(sakuraDeep, petalLight, pMid.z * 0.75) * pMid.x * (0.36 + 0.16 * pTiltMag)
               + petalLight * pMid.y * 0.38
               + mix(pearlBlush, vec3(1.0), pFore.z) * pFore.x * 0.34
               + vec3(1.0, 0.98, 0.99) * pFore.y * 0.52;

    // Morning dew micro-glints & pearlescent breeze streak
    float dewSpark = microGlitter(vUv + vec2(-uTime * 0.015, uTime * 0.012), tiltNorm, 64.0, 0.56, 1.2);
    float dewStars = starGlint(vUv, tiltNorm, 12.0);
    pGlow += vec3(1.0, 0.96, 0.98) * (dewSpark * 0.48 + dewStars * 0.42);

    float skEdge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y) * 1.38);
    float skFrame = smoothstep(0.036, 0.024, skEdge);
    float skRimArg = (skEdge - 0.044) * 190.0;
    float skRimLine = exp(-(skRimArg * skRimArg));
    vec3 skFrameCol = mix(sakuraDeep, petalLight, 0.48 + 0.42 * sheenBand);

    col = skBase + pGlow * (uLightsOff > 0.5 ? 1.08 : 0.88);
    col = mix(col, skFrameCol, skFrame * 0.74);
    col += vec3(1.0, 0.96, 0.98) * (skRimLine * 0.45 + skFrame * fresnel * 0.38);
  } else if (uFinishMode == 30) {
    // 30: VÍNCULO ESTELAR — Twin Orbiting Constellations Connected by Luminous Cyan & Rose-Gold Star Threads
    vec2 cUv = vec2(vUv.x, vUv.y * 1.38);
    vec2 cCenter = vec2(0.5, 0.69);
    float cTiltMag = clamp(length(tiltNorm), 0.0, 1.3);

    // Subtle twilight indigo nebula tint (intensifies dramatically with lights off!)
    float nebula = fbm(vUv * 4.4 + tiltNorm * 0.16 + vec2(uTime * 0.03, -uTime * 0.02));
    vec3 indigoWash = mix(vec3(0.08, 0.16, 0.38), vec3(0.32, 0.12, 0.38), nebula);
    vec3 stBase = mix(base, base * 0.62 + indigoWash * 0.55, uLightsOff > 0.5 ? 0.62 : 0.22);

    vec3 cyanStar = vec3(0.42, 0.90, 1.00);
    vec3 goldStar = vec3(1.00, 0.86, 0.48);
    vec3 roseStar = vec3(1.00, 0.56, 0.80);

    // Orbit angle responds to both time and live card tilt
    float orbA = uTime * 0.18 + tiltNorm.x * 0.28;
    float orbB = -uTime * 0.16 + tiltNorm.y * 0.26;
    mat2 rotA = mat2(cos(orbA), -sin(orbA), sin(orbA), cos(orbA));
    mat2 rotB = mat2(cos(orbB), -sin(orbB), sin(orbB), cos(orbB));

    // Constellation A (Celestial Cyan) nodes
    vec2 a0 = cCenter + rotA * vec2(-0.24,  0.34);
    vec2 a1 = cCenter + rotA * vec2(-0.08,  0.22);
    vec2 a2 = cCenter + rotA * vec2(-0.20,  0.04);
    vec2 a3 = cCenter + rotA * vec2(-0.04, -0.14);
    vec2 a4 = cCenter + rotA * vec2(-0.26, -0.26);

    // Constellation B (Rose-Gold) nodes
    vec2 b0 = cCenter + rotB * vec2( 0.24, -0.34);
    vec2 b1 = cCenter + rotB * vec2( 0.08, -0.22);
    vec2 b2 = cCenter + rotB * vec2( 0.20, -0.04);
    vec2 b3 = cCenter + rotB * vec2( 0.04,  0.14);
    vec2 b4 = cCenter + rotB * vec2( 0.26,  0.26);

    // Parallax offset per constellation for rich depth
    vec2 pA = cUv + tiltNorm * 0.022;
    vec2 pB = cUv - tiltNorm * 0.022;

    float dLineA = min(
      min(sdStarSeg(pA, a0, a1), sdStarSeg(pA, a1, a2)),
      min(sdStarSeg(pA, a2, a3), sdStarSeg(pA, a3, a4))
    );
    float dLineB = min(
      min(sdStarSeg(pB, b0, b1), sdStarSeg(pB, b1, b2)),
      min(sdStarSeg(pB, b2, b3), sdStarSeg(pB, b3, b4))
    );
    // Bridge thread uniting the twin constellations at the center
    float dBridge = sdStarSeg(cUv, a2, b2);

    float lineA = exp(-dLineA * 220.0) + 0.22 * exp(-dLineA * 56.0);
    float lineB = exp(-dLineB * 220.0) + 0.22 * exp(-dLineB * 56.0);
    float bridgeGlow = exp(-dBridge * 170.0) + 0.34 * exp(-dBridge * 42.0);

    float dNodeA = min(
      min(length(pA - a0), length(pA - a1)),
      min(min(length(pA - a2), length(pA - a3)), length(pA - a4))
    );
    float dNodeB = min(
      min(length(pB - b0), length(pB - b1)),
      min(min(length(pB - b2), length(pB - b3)), length(pB - b4))
    );
    float nodeA = exp(-dNodeA * 105.0) + 0.35 * exp(-dNodeA * 32.0);
    float nodeB = exp(-dNodeB * 105.0) + 0.35 * exp(-dNodeB * 32.0);

    // Subtle concentric astrolabe halo ring around the nexus
    float nexusR = length(cUv - cCenter);
    float nexusPulse = 0.55 + 0.45 * sin(uTime * 2.1);
    float orb1Arg = (nexusR - 0.33) * 85.0;
    float orb2Arg = (nexusR - 0.19) * 110.0;
    float orbRing1 = exp(-(orb1Arg * orb1Arg)) * (0.28 + 0.22 * cTiltMag);
    float orbRing2 = exp(-(orb2Arg * orb2Arg)) * (0.22 + 0.18 * nexusPulse);

    float stDust = microGlitter(vUv, tiltNorm, 76.0, 0.54, 1.4);
    float stCross = starGlint(vUv + tiltNorm * 0.012, tiltNorm, 13.0);

    vec3 stGlow = cyanStar * (lineA * 0.62 + nodeA * 0.96 + orbRing1 * 0.45)
                + mix(goldStar, roseStar, 0.42) * (lineB * 0.62 + nodeB * 0.96 + orbRing2 * 0.45)
                + mix(cyanStar, goldStar, 0.5 + 0.5 * sin(uTime * 1.4)) * bridgeGlow * (0.48 + 0.32 * nexusPulse)
                + mix(cyanStar, goldStar, 0.55) * stDust * 0.58
                + vec3(1.0, 0.97, 0.90) * stCross * 0.68;

    float stEdge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y) * 1.38);
    float stFrame = smoothstep(0.040, 0.026, stEdge);
    float stInArg = (stEdge - 0.048) * 195.0;
    float stInner = exp(-(stInArg * stInArg));
    vec3 stBezel = mix(cyanStar, goldStar, 0.5 + 0.5 * sin(vUv.x * 5.0 - vUv.y * 4.0 + tiltNorm.x * 2.5));

    col = stBase + stGlow * (uLightsOff > 0.5 ? 1.32 : 0.88);
    col = mix(col, stBezel * (0.55 + 0.45 * fresnel), stFrame * 0.78);
    col += mix(vec3(1.0), stBezel, 0.45) * (stInner * (0.45 + 0.30 * nexusPulse));
  } else if (uFinishMode == 31) {
    // 31: TERCIOPELO VAMPÍRICO — Exclusive Bespoke Finish for Paolita's Draculaura Card
    // (1) Crushed obsidian-plum velvet base with anisotropic grazing sheen
    // (2) Real 3D normal-mapped embossed rose-gold & champagne gothic filigree (uSecretMap)
    // (3) Moonlit stained-glass rose/amethyst/silver iridescence sweep
    // (4) Parallax drifting SDF hearts + delicate fluttering bat silhouettes + soft heartbeat pulse
    float vTiltMag = clamp(length(tiltNorm), 0.0, 1.35);
    float heartbeat = pow(max(0.0, sin(uTime * 2.05)), 6.0) * 0.65 + pow(max(0.0, sin(uTime * 2.05 - 0.38)), 10.0) * 0.45;

    vec3 velvetObsidian = vec3(0.055, 0.020, 0.085);
    vec3 velvetPlum     = vec3(0.28, 0.045, 0.20);
    vec3 roseFoilDeep   = vec3(0.76, 0.24, 0.48);
    vec3 roseGold       = vec3(0.98, 0.74, 0.68);
    vec3 champagne      = vec3(0.98, 0.90, 0.78);
    vec3 hotPink        = vec3(1.00, 0.31, 0.64);
    vec3 moonlight      = vec3(0.94, 0.90, 1.00);
    vec3 amethyst       = vec3(0.62, 0.28, 0.92);

    // Crushed velvet micro-nap grain + anisotropic sheen that bends when tilted
    float nap = fbm(vUv * 18.0 + tiltNorm * 0.14) * 0.55 + fbm(vUv * 42.0 - vec2(0.0, 0.3)) * 0.45;
    float grazing = pow(1.0 - max(0.0, dot(N, viewDir)), 1.9);
    float sheenCoord = vUv.x * 0.78 - vUv.y * 0.54 + tiltNorm.x * 0.42 - tiltNorm.y * 0.26;
    float sheenBand = exp(-pow((fract(sheenCoord * 0.75 + 0.5) - 0.5) * 4.0, 2.0));
    vec3 velvetSheen = mix(velvetPlum, mix(hotPink, amethyst, smoothstep(0.1, 0.9, vUv.y)), 0.45 + 0.35 * nap);

    vec3 vBase = base;
    if (uHasPhaseMaps > 0.5) {
      // Cylindrical lenticular microlens refraction & 3-phase optical switching across the 3 Draculaura arts
      float vLensDome = sqrt(max(0.06, 1.0 - lentLocalX * lentLocalX * 0.78));
      float vMorphStretch = sin(lentLocalX * 3.14159) * 0.015 * lentFlipCurtain;
      vec2 vLensRefract = vec2(lentLocalX * (0.0028 + 0.012 * lentFlipCurtain) + vMorphStretch, 0.0);
      float vDispOff = (0.0007 + 0.0040 * max(lentTransFront, lentFlipCurtain)) * (0.35 + 0.65 * abs(lentLocalX));

      vec2 vSubjDelta = (vUv - vec2(0.5, 0.50)) * vec2(1.16, 0.84);
      float vRadialSubj = 1.0 - smoothstep(0.22, 0.64, length(vSubjDelta));
      float vSubjPop = clamp(vRadialSubj * smoothstep(0.045, 0.098, minEdge), 0.0, 1.0);
      float vFgMask = smoothstep(0.08, 0.68, vSubjPop);

      vec3 vCenter = base;
      if (lentWCenter > 0.005) {
        vec2 vBgUv = clamp((vUv - 0.5) * 0.92 + 0.5 - lentTilt * 0.036 + vLensRefract, 0.002, 0.998);
        vec2 vFgUv = clamp((vUv - 0.5) * 0.98 + 0.5 + lentTilt * 0.022 + vLensRefract * 0.4, 0.002, 0.998);
        vec3 vBgS = sampleBaseSrgb(uMap, artUv(vBgUv));
        vec3 vFgS = sampleBaseSrgb(uMap, artUv(vFgUv));
        vCenter = mix(vBgS * 0.90, vFgS, vFgMask);
      }

      vec3 vLeft = vCenter;
      vec3 vRight = vCenter;
      if (lentWLeft > 0.005) {
        vec2 lUv = clamp((vUv - 0.5) * 0.98 + 0.5 + lentTilt * (0.020 * vSubjPop - 0.028 * (1.0 - vSubjPop)) + vLensRefract * 0.5, 0.002, 0.998);
        vLeft = vec3(
          sampleBaseSrgb(uMapLeft, artUvLeft(clamp(lUv + vec2(vDispOff, 0.0), 0.002, 0.998))).r,
          sampleBaseSrgb(uMapLeft, artUvLeft(lUv)).g,
          sampleBaseSrgb(uMapLeft, artUvLeft(clamp(lUv - vec2(vDispOff, 0.0), 0.002, 0.998))).b
        );
      }
      if (lentWRight > 0.005) {
        vec2 rUv = clamp((vUv - 0.5) * 0.98 + 0.5 + lentTilt * (0.020 * vSubjPop - 0.028 * (1.0 - vSubjPop)) + vLensRefract * 0.5, 0.002, 0.998);
        vRight = vec3(
          sampleBaseSrgb(uMapRight, artUvRight(clamp(rUv + vec2(vDispOff, 0.0), 0.002, 0.998))).r,
          sampleBaseSrgb(uMapRight, artUvRight(rUv)).g,
          sampleBaseSrgb(uMapRight, artUvRight(clamp(rUv - vec2(vDispOff, 0.0), 0.002, 0.998))).b
        );
      }

      vBase = vLeft * lentWLeft + vCenter * lentWCenter + vRight * lentWRight;
      // Subtle vertical lenticular rib glint + rose-gold/magenta transition curtain
      float vRibSpec = pow(max(0.0, dot(halfVec, normalize(vec3(lentLocalX * 0.72, 0.0, 0.86)))), 20.0);
      vBase += mix(hotPink, champagne, vLensDome) * (vRibSpec * 0.075 + lentFlipCurtain * 0.14);
    }

    if (uLightsOff > 0.5) {
      vBase = vBase * 0.46 + mix(velvetObsidian, velvetPlum, 0.32 + 0.25 * heartbeat) * 0.65;
    } else {
      // Subtle cool moonlit top glow & plush plum-vignette framing so Draculaura's portrait pops
      float vig = smoothstep(0.32, 0.92, length((vUv - vec2(0.5, 0.56)) * vec2(1.05, 0.95)));
      vBase = mix(vBase, vBase * mix(vec3(1.0), vec3(0.64, 0.36, 0.62), 0.48), vig * 0.72);
    }

    // Moonlit stained-glass iridescence ribbon across mid-tones
    float prismWave = sin(sheenCoord * 4.8 + uTime * 0.25) * 0.5 + 0.5;
    vec3 stainTint = mix(mix(hotPink, moonlight, prismWave), amethyst, smoothstep(0.3, 0.95, vUv.x) * 0.38);
    vBase = blendColorDodge(vBase, stainTint * (0.09 + 0.20 * sheenBand), uLightsOff > 0.5 ? 0.58 : 0.36);

    // Floating parallax tiny ruby/rose-gold hearts & delicate fluttering bats near the margins
    float edgeSoftMask = smoothstep(0.16, 0.62, length((vUv - vec2(0.5, 0.58)) * vec2(1.22, 0.96)));
    vec3 hBack = evalHeartLayer(vUv + vec2(0.11, 0.23), tiltNorm, 3.8, 0.022, 1.8, uTime);
    vec3 hFore = evalHeartLayer(vUv + vec2(0.47, 0.61), tiltNorm, 6.2, 0.036, 3.4, uTime);
    vec2 batBack = evalBatLayer(vUv, tiltNorm, 4.4, 0.018, 2.2, uTime);
    vec2 batFore = evalBatLayer(vUv + vec2(0.38, 0.17), tiltNorm, 6.4, 0.028, 4.1, uTime);

    vec3 vOverlayGlow = mix(hotPink, roseGold, 0.45) * hBack.x * 0.20 * (0.35 + 0.65 * edgeSoftMask)
                      + champagne * hBack.y * 0.18 * (0.35 + 0.65 * edgeSoftMask)
                      + mix(hotPink, champagne, hFore.z * 0.72) * hFore.x * 0.24 * (0.45 + 0.55 * edgeSoftMask)
                      + moonlight * hFore.y * 0.22 * (0.45 + 0.55 * edgeSoftMask);

    // Soft rose-gold stardust & four-point star glints
    float vDust = microGlitter(vUv + vec2(0.0, uTime * 0.008), tiltNorm, 68.0, 0.58, 1.25);
    float vStars = starGlint(vUv + tiltNorm * 0.01, tiltNorm, 14.0);
    vOverlayGlow += mix(hotPink, champagne, 0.55) * (vDust * 0.46 + vStars * 0.52);

    col = vBase + vOverlayGlow * (uLightsOff > 0.5 ? 1.18 : 0.78);

    // Subtle shadowed fluttering bat silhouettes drifting gracefully over moonlit margins
    float batMask = clamp(batBack.x * 0.55 + batFore.x * 0.78, 0.0, 1.0) * (0.28 + 0.72 * edgeSoftMask);
    vec3 batCol = mix(velvetObsidian, mix(hotPink, amethyst, 0.4), grazing * 0.45 + heartbeat * 0.25);
    col = mix(col, batCol, batMask * (uLightsOff > 0.5 ? 0.58 : 0.42));
    col += hotPink * (batBack.y + batFore.y) * (0.26 + 0.40 * heartbeat) * edgeSoftMask;

    // Real 3D normal-mapped gothic filigree & crushed velvet matte border channel from uSecretMap
    if (uHasSecret > 0.5) {
      vec3 maskC = texture2D(uSecretMap, vUv).rgb;
      float foilM = smoothstep(0.18, 0.82, maskC.r);
      float velvetM = smoothstep(0.18, 0.82, maskC.g) * (1.0 - foilM);

      vec2 fStep = vec2(1.4 / 1024.0, 1.4 / 1430.0);
      float hL = texture2D(uSecretMap, clamp(vUv + vec2(-fStep.x, 0.0), 0.001, 0.999)).b;
      float hR = texture2D(uSecretMap, clamp(vUv + vec2( fStep.x, 0.0), 0.001, 0.999)).b;
      float hD = texture2D(uSecretMap, clamp(vUv + vec2(0.0, -fStep.y), 0.001, 0.999)).b;
      float hU = texture2D(uSecretMap, clamp(vUv + vec2(0.0,  fStep.y), 0.001, 0.999)).b;
      vec3 N_fil = normalize(vec3((hL - hR) * 4.4, (hD - hU) * 4.4, 1.0));

      float filDiff = max(0.0, dot(N_fil, lightDir));
      float filSpec = pow(max(0.0, dot(N_fil, halfVec)), 28.0);
      float sweepBand = exp(-pow((fract(sheenCoord * 1.12 + 0.15) - 0.5) * 7.2, 2.0));

      // Plush obsidian-plum velvet matte channel with soft magenta sheen on tilt
      vec3 channelVelvet = mix(velvetObsidian, velvetSheen, 0.24 + 0.44 * grazing * nap + 0.30 * sheenBand + 0.18 * heartbeat);
      col = mix(col, channelVelvet, velvetM * 0.92);

      // Embossed metallic rose-gold / champagne / hot-pink gothic filigree
      vec3 filCol = mix(roseFoilDeep, roseGold, 0.36 + 0.52 * filDiff + 0.25 * sheenBand);
      filCol = mix(filCol, champagne, sweepBand * 0.65);
      filCol += champagne * filSpec * 1.18 + hotPink * (0.20 * heartbeat + 0.26 * fresnel) * (0.5 + 0.5 * vTiltMag);
      if (uLightsOff > 0.5) {
        filCol = mix(filCol * 0.68, hotPink * 1.15 + champagne * 0.45, 0.32 + 0.38 * heartbeat);
      }
      col = mix(col, filCol, foilM * 0.96);
    }

    // Gentle glowing heart-magenta edge aura in dark mode or under UV light
    float vEdge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y) * 1.38);
    float vRimHalo = smoothstep(0.075, 0.0, vEdge);
    if (uLightsOff > 0.5) {
      col += mix(hotPink, amethyst, 0.35) * vRimHalo * (0.26 + 0.24 * heartbeat);
    }
    if (uUvActive > 0.5) {
      float uvHeart = smoothstep(0.03, -0.02, sdHeartFoil((vUv - vec2(0.5, 0.52)) * vec2(1.0, 1.38) * 3.1));
      col += mix(vec3(1.0, 0.20, 0.72), vec3(0.75, 0.35, 1.0), 0.5) * (uvHeart * 0.18 + vRimHalo * 0.42 + hFore.x * 0.48);
    }
  }

  // Dedicated Nihility Monochrome + Blood-Red Rotation Resplendence (Black / White / Blood-Red, plus hidden prism colors at oblique angles and Pyra fire for theme 9)
  if ((uThemeMode == 8 || uThemeMode == 9) && uFinishMode >= 2 && uFinishMode != 13 && uFinishMode != 14 && uFinishMode != 15 && uFinishMode < 21) {
    float rotEnergy = clamp(length(tiltNorm) * 0.92 + abs(lentTilt.x) * 0.38, 0.0, 1.25);
    float slashWave = vUv.x * 0.92 - vUv.y * 0.56 + lentTilt.x * 0.52 - lentTilt.y * 0.24;
    float slashDist = fract(slashWave * 0.85 + 0.5) - 0.5;
    float blackBand = exp(-pow((slashDist + 0.14) * 9.5, 2.0)) * clamp(0.28 + rotEnergy * 0.62, 0.0, 0.88);
    float whiteRazor = exp(-pow(slashDist * 24.0, 2.0)) * (0.22 + 0.78 * clamp(rotEnergy, 0.0, 1.0));
    float bloodSweep = exp(-pow((slashDist - 0.11) * 11.0, 2.0)) * (0.30 + 0.72 * clamp(rotEnergy, 0.0, 1.0));
    float crimsonSparks = microGlitter(vUv, tiltNorm, 64.0, 0.58, 1.1) * (0.45 + 0.55 * rotEnergy);
    float whiteStars = starGlint(vUv + tiltNorm * 0.015, tiltNorm, 16.0) * (0.35 + 0.65 * rotEnergy);

    // Obsidian black slash crush so true NEGRO contrast accompanies white & blood-red flashes
    col = mix(col, vec3(0.014, 0.014, 0.019), blackBand * 0.56 * (1.0 - smoothstep(0.55, 0.92, baseL) * 0.55));
    // Blood-red & stark white resplendent streaks
    col += vec3(0.88, 0.025, 0.068) * (bloodSweep * 0.68 + borderMask * fresnel * 0.55 + crimsonSparks * 0.78);
    col += vec3(0.98, 0.98, 1.00) * (whiteRazor * 0.62 + whiteStars * 0.74);

    if (uThemeMode == 9) {
      float pyraCurrent = fbm(vec2(vUv.x * 5.2, vUv.y * 4.4 - uTime * 0.55)) + fbm(vUv * 8.6 - tiltNorm * 0.3) * 0.42;
      float flameTongue = smoothstep(0.45, 0.92, pyraCurrent) * (0.45 + 0.55 * smoothstep(0.75, 0.08, vUv.y));
      float hotEmbers = microGlitter(vUv - vec2(0.0, uTime * 0.028), tiltNorm, 60.0, 0.54, 1.25) * (0.5 + 0.5 * rotEnergy);
      col += vec3(0.98, 0.34, 0.06) * (flameTongue * 0.38 + borderMask * fresnel * 0.35);
      col += vec3(1.0, 0.62, 0.16) * hotEmbers * 0.85;
    }

    // Hidden multi-color prism glint emerging only at specific oblique rotation angles
    if (nihilityPrismAngle > 0.02) {
      vec3 obliquePrism = cosineIridescence(vUv.x * 1.85 - vUv.y * 1.15 + wrappedTiltY * 0.055 + artEdge * 0.22, 0);
      float prismTrace = nihilityPrismAngle * (0.32 + 0.68 * max(slashDist > -0.25 ? exp(-pow(slashDist * 10.0, 2.0)) : 0.0, artEdge * 0.65 + borderMask * 0.75));
      col += obliquePrism * prismTrace * 0.68;
    }
  }

  if (uFinishMode >= 2 && uFinishMode != 13 && uFinishMode != 14 && uFinishMode != 15) {
    float rimGlint = fresnel * (0.07 + 0.12 * max(0.0, dot(vec2(tiltNorm.x, tiltNorm.y), normalize(cardPos + 0.001))));
    vec3 rimTone = uFinishMode == 21
      ? vec3(0.78, 0.58, 0.14)
      : uFinishMode == 22
      ? vec3(0.62, 0.90, 1.00)
      : uFinishMode == 23
      ? vec3(0.94, 0.91, 0.98)
      : uFinishMode == 24
      ? (uThemeMode == 13
          ? mix(vec3(0.96, 0.14, 0.28), vec3(0.16, 0.88, 0.56), 0.5 + 0.5 * sin(vUv.x * 4.5 - vUv.y * 3.5 + tiltNorm.x * 2.2))
          : vec3(0.95, 0.18, 0.28))
      : uFinishMode == 25
      ? vec3(0.99, 0.78, 0.26)
      : uFinishMode == 26
      ? vec3(0.76, 0.48, 0.22)
      : uFinishMode == 27
      ? mix(vec3(0.99, 0.42, 0.60), vec3(1.00, 0.86, 0.54), 0.5 + 0.5 * sin(vUv.y * 5.0 + uTime * 0.9))
      : uFinishMode == 28
      ? mix(vec3(0.90, 0.16, 0.34), vec3(0.98, 0.82, 0.48), 0.45)
      : uFinishMode == 29
      ? mix(vec3(1.00, 0.78, 0.88), vec3(0.88, 0.80, 1.00), 0.42)
      : uFinishMode == 30
      ? mix(vec3(0.42, 0.90, 1.00), vec3(1.00, 0.84, 0.46), 0.5 + 0.5 * sin(vUv.x * 5.0 - vUv.y * 4.0))
      : uFinishMode == 31
      ? mix(vec3(1.00, 0.31, 0.64), vec3(0.98, 0.84, 0.72), 0.5 + 0.5 * sin(vUv.y * 5.5 + uTime * 1.1))
      : (uFinishMode == 20 && uThemeMode == 12)
      ? mix(vec3(0.95, 0.84, 0.56), vec3(0.24, 0.70, 0.52), smoothstep(0.55, 0.96, fresnel) * 0.32)
      : (uThemeMode == 8 || uThemeMode == 9)
      ? mix(vec3(0.92, 0.04, 0.09), vec3(0.98, 0.98, 1.0), 0.45)
      : vec3(0.95, 0.97, 1.0);
    col += rimTone * max(0.0, rimGlint);
  }

  // Composite sculpted frame / typography overlays directly inside 3D geometry
  if (uHasOverlay > 0.5) {
    vec4 overSample = texture2D(uOverlayMap, vUv, -0.4);
    vec3 overSrgb = linearToSrgb(overSample.rgb);
    if (uLightsOff > 0.5 && uFinishMode != 15 && !(uFinishMode == 13 && uUvActive > 0.5)) {
      overSrgb *= 0.48;
    }
    col = mix(col, overSrgb, clamp(overSample.a, 0.0, 1.0));
  }

  if (uHasAlphaMask > 0.5 && maskContour > 0.01) {
    float edgeLit = 0.72 + 0.28 * max(dot(N, lightDir), 0.0);
    col = mix(col, col * 0.78 + vec3(0.22, 0.24, 0.29) * edgeLit, maskContour * 0.55);
  }

  // Soft highlight compression above 0.88 to keep bright faces & solar bursts crisp without hard clipping
  vec3 softCol = col - max(col - vec3(0.88), vec3(0.0)) * 0.32;
  gl_FragColor = vec4(srgbToLinear(clamp(softCol, 0.0, 1.0)), 1.0);
  #include <colorspace_fragment>
}
`;

export const CARD_ACETATE_VERTEX_SHADER = `
varying vec2 vUv;
varying vec3 vNormalView;
void main() {
  vUv = uv;
  vNormalView = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const CARD_ACETATE_FRAGMENT_SHADER = `
precision highp float;

varying vec2 vUv;
varying vec3 vNormalView;

uniform vec2 uPointer;
uniform vec2 uTilt;
uniform float uTime;
uniform int uThemeMode;
uniform float uLightsOff;

vec3 srgbToLinear(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(2.2));
}

vec3 acetateIridescence(float t, int theme) {
  vec3 a = vec3(0.56, 0.64, 0.72);
  vec3 b = vec3(0.32, 0.30, 0.28);
  vec3 c = vec3(1.0, 1.0, 1.0);
  vec3 d = vec3(0.10, 0.35, 0.62);
  if (theme == 7) {
    a = vec3(0.44, 0.68, 0.50);
    b = vec3(0.34, 0.26, 0.30);
    d = vec3(0.18, 0.06, 0.42);
  } else if (theme == 1 || theme == 6) {
    a = vec3(0.72, 0.36, 0.24);
    d = vec3(0.02, 0.14, 0.30);
  } else if (theme == 5) {
    a = vec3(0.18, 0.44, 0.35);
    b = vec3(0.14, 0.20, 0.18);
    d = vec3(0.45, 0.12, 0.28);
  } else if (theme == 8 || theme == 9) {
    a = vec3(0.48, 0.08, 0.10);
    b = vec3(0.46, 0.42, 0.44);
    d = vec3(0.00, 0.08, 0.12);
  }
  return clamp(a + b * cos(6.2831853 * (c * t + d)), 0.0, 1.0);
}

// Signed distance to octagonal chamfered acetate window box in UV space
float windowBoxDist(vec2 uv, vec4 rect, float chamfer) {
  vec2 center = (rect.xy + rect.zw) * 0.5;
  vec2 halfSize = (rect.zw - rect.xy) * 0.5;
  vec2 q = abs(uv - center) - halfSize;
  float boxD = max(q.x, q.y);
  float chamD = (abs(uv.x - center.x) + abs(uv.y - center.y) * 0.72) - (halfSize.x + halfSize.y * 0.72 - chamfer);
  return max(boxD, chamD);
}

void main() {
  vec2 pUv = vec2(uPointer.x, 1.0 - uPointer.y);
  vec2 pointerTilt = (pUv - 0.5) * 0.55;
  vec2 tiltNorm = clamp(vec2(uTilt.y / 24.0, -uTilt.x / 24.0) + pointerTilt, -1.4, 1.4);

  vec3 N = normalize(vNormalView);
  vec3 viewDir = vec3(0.0, 0.0, 1.0);
  float fresnel = pow(1.0 - clamp(abs(dot(N, viewDir)), 0.0, 1.0), 2.4);

  // Diagonal optical specular reflection gliding across the polycarbonate sheet
  float sweepCoord = vUv.x * 0.85 + vUv.y * 0.60;
  float ptrCoord = pUv.x * 0.85 + pUv.y * 0.60 + tiltNorm.x * 0.28;
  float mainStreak = exp(-pow((sweepCoord - ptrCoord) * 7.5, 2.0));
  float secStreak = exp(-pow((sweepCoord - ptrCoord + 0.22) * 14.0, 2.0));

  // Fine etched technical reticle hairlines inside the 4 pierced portals
  float dTL = abs(windowBoxDist(vUv, vec4(0.068, 0.755, 0.228, 0.905), 0.022));
  float dTR = abs(windowBoxDist(vUv, vec4(0.772, 0.755, 0.932, 0.905), 0.022));
  float dBL = abs(windowBoxDist(vUv, vec4(0.068, 0.215, 0.238, 0.315), 0.018));
  float dBR = abs(windowBoxDist(vUv, vec4(0.762, 0.215, 0.932, 0.315), 0.018));
  float nearRim = min(min(dTL, dTR), min(dBL, dBR));
  float innerBevelGlow = smoothstep(0.016, 0.002, nearRim);
  float reticleLine = (1.0 - smoothstep(0.001, 0.0035, abs(nearRim - 0.011)));

  // Subtle etched diagonal optical grating inside the acetate
  float grating = pow(max(0.0, sin((vUv.x - vUv.y) * 190.0 + tiltNorm.x * 3.0)), 14.0) * 0.22;

  vec3 filmTint = acetateIridescence(sweepCoord * 0.9 + tiltNorm.x * 0.55 + uTime * 0.04, uThemeMode);
  vec3 glassColor = mix(vec3(0.76, 0.88, 0.96), filmTint, 0.42);
  vec3 col = glassColor * (0.28 + mainStreak * 0.75 + secStreak * 0.42 + innerBevelGlow * 0.48)
           + vec3(0.96, 0.99, 1.0) * (mainStreak * 0.55 + fresnel * 0.45 + reticleLine * 0.78 + grating);

  if (uLightsOff > 0.5) {
    col *= 0.35;
  }

  float alpha = clamp(
    0.20 + mainStreak * 0.42 + secStreak * 0.22 + innerBevelGlow * 0.28 + reticleLine * 0.45 + fresnel * 0.25,
    0.18,
    0.86
  );

  gl_FragColor = vec4(srgbToLinear(clamp(col, 0.0, 1.0)), alpha);
  #include <colorspace_fragment>
}
`;

interface ParsedHelperFn {
  name: string;
  text: string;
}

interface ParsedFinishBranch {
  finishMode: number;
  requiresImperialGold: boolean;
  body: string;
}

interface ParsedCardFragmentShader {
  preamble: string;
  helpers: ParsedHelperFn[];
  mainPrefix: string;
  lenticularPrePass: string;
  mainBetweenPrePasses: string;
  ghostPrePass: string;
  mainMid: string;
  branches: ParsedFinishBranch[];
  mainBeforeNihility: string;
  nihilityPostPass: string;
  mainSuffix: string;
}

function findMatchingBrace(source: string, openBraceIdx: number): number {
  let depth = 0;
  const len = source.length;
  for (let i = openBraceIdx; i < len; i++) {
    const ch = source[i];
    if (ch === '/' && source[i + 1] === '/') {
      i += 2;
      while (i < len && source[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && source[i + 1] === '*') {
      i += 2;
      while (i < len && !(source[i] === '*' && source[i + 1] === '/')) i++;
      i++;
      continue;
    }
    if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function parseCardFragmentShader(source: string): ParsedCardFragmentShader | null {
  const mainFnIdx = source.indexOf('void main() {');
  if (mainFnIdx < 0) return null;

  const headerSource = source.slice(0, mainFnIdx);
  const firstFnMatch = /\n(?:void|float|vec[234]|int|bool|mat[234])\s+[a-zA-Z_]\w*\s*\(/.exec(headerSource);
  if (!firstFnMatch) return null;

  const preamble = headerSource.slice(0, firstFnMatch.index).trimEnd();
  const helpersSource = headerSource.slice(firstFnMatch.index);
  const helpers: ParsedHelperFn[] = [];
  let cursor = 0;
  const fnHeaderRe = /(?:^|\n)\s*(?:void|float|vec[234]|int|bool|mat[234])\s+([a-zA-Z_]\w*)\s*\(/g;
  while (cursor < helpersSource.length) {
    fnHeaderRe.lastIndex = cursor;
    const m = fnHeaderRe.exec(helpersSource);
    if (!m) break;
    const openBrace = helpersSource.indexOf('{', m.index + m[0].length);
    if (openBrace < 0) break;
    const closeBrace = findMatchingBrace(helpersSource, openBrace);
    if (closeBrace < 0) return null;
    helpers.push({
      name: m[1],
      text: helpersSource.slice(m.index, closeBrace + 1).trim(),
    });
    cursor = closeBrace + 1;
  }

  const lentMarker = 'if ((uFinishMode == 20 || uFinishMode == 31) && uHasPhaseMaps > 0.5) {';
  const lentStart = source.indexOf(lentMarker, mainFnIdx);
  if (lentStart < 0) return null;
  const lentOpen = source.indexOf('{', lentStart);
  const lentClose = findMatchingBrace(source, lentOpen);
  if (lentClose < 0) return null;

  const ghostMarker = 'if (uFinishMode == 19) {';
  const ghostStart = source.indexOf(ghostMarker, lentClose + 1);
  if (ghostStart < 0) return null;
  const ghostOpen = source.indexOf('{', ghostStart);
  const ghostClose = findMatchingBrace(source, ghostOpen);
  if (ghostClose < 0) return null;

  const chainStartMarker = 'if (uFinishMode == 0) {';
  const chainStart = source.indexOf(chainStartMarker, ghostClose + 1);
  if (chainStart < 0) return null;

  const branches: ParsedFinishBranch[] = [];
  let chainCursor = chainStart;
  let chainEnd = chainStart;
  while (chainCursor < source.length) {
    const headerSlice = source.slice(chainCursor, chainCursor + 96);
    const branchMatch = /^(?:\}\s*)?(?:else\s+)?if\s*\(\s*uFinishMode\s*==\s*(\d+)(\s*&&\s*uThemeMode\s*==\s*12)?\s*\)\s*\{/.exec(
      headerSlice
    );
    if (!branchMatch) break;
    const openBrace = chainCursor + headerSlice.indexOf('{');
    const closeBrace = findMatchingBrace(source, openBrace);
    if (closeBrace < 0) return null;
    branches.push({
      finishMode: Number(branchMatch[1]),
      requiresImperialGold: Boolean(branchMatch[2]),
      body: source.slice(openBrace + 1, closeBrace),
    });
    chainEnd = closeBrace + 1;
    const afterMatch = /^\s*else\s+if\s*\(\s*uFinishMode\s*==/.exec(source.slice(closeBrace + 1, closeBrace + 64));
    if (!afterMatch) break;
    chainCursor = closeBrace;
  }

  if (branches.length < 25) return null;

  const nihMarker = 'if ((uThemeMode == 8 || uThemeMode == 9) && uFinishMode >= 2';
  const nihStart = source.indexOf(nihMarker, chainEnd);
  if (nihStart < 0) return null;
  const nihOpen = source.indexOf('{', nihStart);
  const nihClose = findMatchingBrace(source, nihOpen);
  if (nihClose < 0) return null;

  return {
    preamble,
    helpers,
    mainPrefix: source.slice(mainFnIdx, lentStart),
    lenticularPrePass: source.slice(lentStart, lentClose + 1),
    mainBetweenPrePasses: source.slice(lentClose + 1, ghostStart),
    ghostPrePass: source.slice(ghostStart, ghostClose + 1),
    mainMid: source.slice(ghostClose + 1, chainStart),
    branches,
    mainBeforeNihility: source.slice(chainEnd, nihStart),
    nihilityPostPass: source.slice(nihStart, nihClose + 1),
    mainSuffix: source.slice(nihClose + 1),
  };
}

let cachedParsedShader: ParsedCardFragmentShader | null | undefined;
const specializedShaderCache = new Map<string, string>();

function getParsedCardFragmentShader(): ParsedCardFragmentShader | null {
  if (cachedParsedShader === undefined) {
    cachedParsedShader = parseCardFragmentShader(CARD_FRAGMENT_SHADER);
  }
  return cachedParsedShader;
}

/**
 * Computes the minimal shader specialization key for a card finish + theme combination.
 * Keeping variants small allows ANGLE/D3D11/Metal to compile only the active effect
 * instead of the entire 32-finish uber-shader (avoiding GPU-process freezes/TDRs).
 */
export function getCardShaderVariantKey(finishMode: number, themeMode = 0): string {
  const fm = Math.max(0, Math.min(31, Math.round(finishMode)));
  if (fm === 20 && themeMode === 12) return '20:12';
  const isNihility =
    (themeMode === 8 || themeMode === 9) &&
    fm >= 2 &&
    fm !== 13 &&
    fm !== 14 &&
    fm !== 15 &&
    fm < 21;
  if (isNihility) return `${fm}:nih`;
  return `${fm}`;
}

/**
 * Returns a pixel-identical fragment shader specialized to a single finish mode
 * (with only its active pre/post-passes and transitively called helper functions).
 * Falls back to CARD_FRAGMENT_SHADER if parsing ever fails.
 */
export function getCardFragmentShaderForFinish(finishMode: number, themeMode = 0): string {
  const fm = Math.max(0, Math.min(31, Math.round(finishMode)));
  const key = getCardShaderVariantKey(fm, themeMode);
  const cached = specializedShaderCache.get(key);
  if (cached) return cached;

  const parsed = getParsedCardFragmentShader();
  if (!parsed) return CARD_FRAGMENT_SHADER;

  const includeLenticularPre = fm === 20 || fm === 31;
  const includeGhostPre = fm === 19;
  const isImperialGold = fm === 20 && themeMode === 12;
  const includeNihility =
    (themeMode === 8 || themeMode === 9) &&
    fm >= 2 &&
    fm !== 13 &&
    fm !== 14 &&
    fm !== 15 &&
    fm < 21;

  const matchedBranch = parsed.branches.find((b) =>
    fm === 20
      ? b.finishMode === 20 && b.requiresImperialGold === isImperialGold
      : b.finishMode === fm
  );

  const mainSource = [
    parsed.mainPrefix,
    includeLenticularPre ? parsed.lenticularPrePass : '',
    parsed.mainBetweenPrePasses,
    includeGhostPre ? parsed.ghostPrePass : '',
    parsed.mainMid,
    matchedBranch ? `{${matchedBranch.body}}` : '',
    parsed.mainBeforeNihility,
    includeNihility ? parsed.nihilityPostPass : '',
    parsed.mainSuffix,
  ].join('');

  // Transitively retain only helper functions reachable from mainSource
  const needed = new Set<string>();
  const queue: string[] = [mainSource];
  while (queue.length > 0) {
    const code = queue.pop()!;
    for (const h of parsed.helpers) {
      if (needed.has(h.name)) continue;
      const callRe = new RegExp(`\\b${h.name}\\s*\\(`);
      if (callRe.test(code)) {
        needed.add(h.name);
        queue.push(h.text);
      }
    }
  }

  const keptHelpers = parsed.helpers
    .filter((h) => needed.has(h.name))
    .map((h) => h.text)
    .join('\n\n');

  const result = `${parsed.preamble}\n\n${keptHelpers ? `${keptHelpers}\n\n` : ''}${mainSource}`;
  specializedShaderCache.set(key, result);
  return result;
}
