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
uniform int uFinishMode;    // 0..21
uniform int uThemeMode;     // 0..11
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
    a = vec3(0.26, 0.72, 0.54);
    b = vec3(0.24, 0.26, 0.34);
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

  if (uFinishMode == 20 && uHasPhaseMaps > 0.5) {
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
    float foilAmt = mix(0.76, 0.48, smoothstep(0.54, 0.92, baseL));
    float themeMod = 0.0;
    if (uThemeMode == 5) {
      // Pneuma emerald Trinity hex-prism resonance
      float hexWave = pow(0.5 + 0.5 * sin((vUv.x * 2.0 + vUv.y) * 65.0) * cos((vUv.x * 2.0 - vUv.y) * 65.0), 6.0);
      themeMod = hexWave * (0.28 + 0.42 * beam);
    } else if (uThemeMode == 6) {
      // Rex & Pyra crimson-gold Aegis bond ray
      float coreDist = length((vUv - vec2(0.5, 0.54)) * vec2(1.0, 1.38));
      themeMod = (1.0 - smoothstep(0.0, 0.04, abs(coreDist - (0.28 + 0.06 * sin(uTime * 1.4))))) * 0.45;
    } else if (uThemeMode == 8 || uThemeMode == 9) {
      // Nihility horizon katana cross-arc
      float horizonCut = exp(-pow(((vUv.y - 0.52) - (vUv.x - 0.5) * 0.48 + tiltNorm.x * 0.18) * 18.0, 2.0));
      themeMod = horizonCut * (0.38 + 0.48 * beam);
    }
    vec3 starFoil = finalPrism * (0.28 + grid * (0.38 + 0.54 * beam) + beam * 0.32 + themeMod);
    col = blendColorDodge(base, starFoil, foilAmt) + finalPrism * stars * (0.45 + 0.55 * lumaProtect) * 0.78;
    float brightGlaze = smoothstep(0.32, 0.88, baseL);
    vec3 polyWave = cosineIridescence(vUv.x * 1.55 - vUv.y * 1.15 + dot(tiltNorm, vec2(1.05, 0.72)) + grid * 0.16, uThemeMode == 0 ? 0 : uThemeMode);
    vec3 polyTint = mix(vec3(1.0), clamp(mix(finalPrism, polyWave, 0.56) * 1.26 + 0.16, 0.28, 1.04), 0.56 + grid * 0.24 + beam * 0.20);
    col = mix(col, col * polyTint, brightGlaze * (0.60 + 0.28 * beam));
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
  }

  // Dedicated Nihility Monochrome + Blood-Red Rotation Resplendence (Black / White / Blood-Red, plus hidden prism colors at oblique angles and Pyra fire for theme 9)
  if ((uThemeMode == 8 || uThemeMode == 9) && uFinishMode >= 2 && uFinishMode != 13 && uFinishMode != 14 && uFinishMode != 15 && uFinishMode != 21) {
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
    a = vec3(0.28, 0.74, 0.56);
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

