let cachedSoftwareGl: boolean | null = null;

export function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    cachedSoftwareGl = true;
  }
  return cachedSoftwareGl;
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
uniform int uFinishMode;    // 0..20
uniform int uThemeMode;     // 0..4
uniform float uUvActive;    // 0..1
uniform float uLightsOff;   // 0..1
uniform float uHasPhaseMaps;// 0..1
uniform vec4 uArtUv;        // (scaleX, scaleY, offsetX, offsetY)

vec2 artUv(vec2 uv) {
  return clamp(uv * uArtUv.xy + uArtUv.zw, 0.001, 0.999);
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

// Inigo Quilez thin-film cosine iridescence palette
vec3 cosineIridescence(float t, int theme) {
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

void main() {
  vec2 pUv = vec2(uPointer.x, 1.0 - uPointer.y);
  vec2 pointerTilt = (pUv - 0.5) * 0.55;
  vec2 tiltNorm = clamp(vec2(uTilt.y / 22.0, -uTilt.x / 22.0) + pointerTilt, -1.45, 1.45);
  vec2 cardPos = vUv * 2.0 - 1.0;

  vec3 base = sampleBaseSrgb(uMap, artUv(vUv));

  float thermalReveal = 0.0;

  if (uFinishMode == 20) {
    // 20: Lenticular 75-LPI optical micro-lenslet prism + razor-sharp kinetic artwork
    float phaseNorm = clamp(tiltNorm.x, -1.0, 1.0);
    float wLeft = clamp(-phaseNorm, 0.0, 1.0);
    float wRight = clamp(phaseNorm, 0.0, 1.0);
    float wCenter = clamp(1.0 - abs(phaseNorm), 0.0, 1.0);

    if (uHasPhaseMaps > 0.5) {
      vec3 cL = sampleBaseSrgb(uMapLeft, artUv(vUv));
      vec3 cC = base;
      vec3 cR = sampleBaseSrgb(uMapRight, artUv(vUv));
      base = cL * wLeft + cC * wCenter + cR * wRight;
    }

    // Crisp vertical optical ribs & iridescent dispersion shift on tilt (zero UV blur)
    float ribPhase = vUv.x * 235.0 + tiltNorm.x * 8.5;
    float ribSpec = pow(max(0.0, 0.5 + 0.5 * sin(ribPhase)), 10.0);
    float ribSweep = exp(-pow((vUv.x - (0.5 + tiltNorm.x * 0.42)) * 2.8, 2.0));
    vec3 lensDispersion = cosineIridescence(vUv.x * 0.65 + tiltNorm.x * 0.85 + sin(ribPhase) * 0.06, uThemeMode);
    base += lensDispersion * (0.06 + 0.16 * abs(phaseNorm)) * (0.28 + 0.72 * ribSpec) * (0.55 + 0.45 * ribSweep);
    base += vec3(0.95, 0.97, 1.0) * ribSpec * (0.05 + 0.08 * abs(phaseNorm));
  }

  if (uFinishMode == 19) {
    // 19: Ghost Rare / 3D silver-pearl engraving with razor-sharp detail + subtle depth aura on tilt
    vec2 off1 = tiltNorm * vec2(-0.014, 0.014);
    vec2 off2 = tiltNorm * vec2(-0.026, 0.026);
    float lum0 = luma(base);
    float lum1 = luma(sampleBaseSrgb(uMap, artUv(clamp(vUv + off1, 0.0, 1.0))));
    float lum2 = luma(sampleBaseSrgb(uMap, artUv(clamp(vUv + off2, 0.0, 1.0))));
    float aura = clamp(abs(lum2 - lum0) * 1.9 + abs(lum1 - lum0) * 0.9, 0.0, 1.0);
    vec3 pearl = cosineIridescence(lum0 * 0.65 + (vUv.x + vUv.y) * 0.38 + tiltNorm.x * 0.35, 0);
    vec3 silverPlate = mix(vec3(0.66, 0.70, 0.77) * (0.58 + lum0 * 0.64), vec3(0.97, 0.98, 1.0), aura * 0.85);
    base = mix(silverPlate, silverPlate * 0.56 + pearl * 0.52, 0.34);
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
    vec3 N_deboss = normalize(vec3(-artGrad * 3.8, 1.0));
    float cavity = dot(N_deboss, lightDir);
    float frameGroove = smoothstep(0.055, 0.065, minEdge) * (1.0 - smoothstep(0.072, 0.082, minEdge));
    float grooveLit = dot(normalize(vec3((vUv.x - 0.5) * 2.0, (vUv.y - 0.5) * 2.0, 0.6)), lightDir);
    col = base * (0.84 + 0.28 * cavity) - frameGroove * (0.28 - 0.22 * grooveLit);
  } else if (uFinishMode == 5) {
    vec3 N_emboss = normalize(vec3(artGrad * 4.2, 1.0));
    float relief = pow(max(dot(halfVec, N_emboss), 0.0), 22.0);
    float frameRidge = smoothstep(0.055, 0.065, minEdge) * (1.0 - smoothstep(0.072, 0.082, minEdge));
    col = base * (0.9 + 0.2 * dot(N_emboss, lightDir)) + vec3(0.55) * relief * artEdge + vec3(0.32) * frameRidge * max(0.0, dot(N_emboss, lightDir));
  } else if (uFinishMode == 6) {
    float drop = smoothstep(0.14, 0.125, length((vUv - vec2(0.5, 0.56)) * vec2(1.0, 1.38)))
               + smoothstep(0.06, 0.048, length((vUv - vec2(0.3, 0.68)) * vec2(1.0, 1.38)))
               + smoothstep(0.075, 0.06, length((vUv - vec2(0.71, 0.41)) * vec2(1.0, 1.38)));
    float spotMask = clamp(max(drop, max(borderMask * 0.8, smoothstep(0.58, 0.85, baseL) * artEdge)), 0.0, 1.0);
    float glossFlash = pow(max(dot(halfVec, normalize(vec3(artGrad * 1.8, 1.0))), 0.0), 56.0);
    float glareLine = exp(-pow((vUv.x - pUv.x) * 4.5 + (vUv.y - pUv.y) * 3.0, 2.0));
    col = mix(base * 0.94, base * 1.05 + vec3(0.85) * (glossFlash * 0.65 + glareLine * 0.24), spotMask);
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
    } else {
      vec3 rainbow = cosineIridescence(grating + moire * 0.14, 0);
      float sparkle = microGlitter(vUv, tiltNorm, 58.0, 0.66, 0.9);
      col = blendColorDodge(base, rainbow * (0.50 + beam * 0.52 + moire * 0.22), 0.70) + rainbow * sparkle * 0.70;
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
    vec3 galaxyDust = mix(vec3(0.16, 0.22, 0.55), nebColor, 0.75) * (galaxyBand * 0.50 + smoothstep(0.45, 0.85, neb1) * 0.32);

    vec2 swirlA = cosmosHoloSwirl(vUv + tiltNorm * 0.035, vec2(0.28, 0.72), 3.0, 1.0, tiltNorm);
    vec2 swirlB = cosmosHoloSwirl(vUv + tiltNorm * 0.048, vec2(0.74, 0.34), 3.0, -1.0, tiltNorm);
    vec3 swirlHueA = cosineIridescence(foilPhase + 0.18, 0);
    vec3 swirlHueB = cosineIridescence(foilPhase + 0.62, 0);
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
    vec3 starTint = mix(vec3(0.88, 0.95, 1.0), cosineIridescence(foilPhase + 0.4, 0), 0.55);

    vec3 totalCosmos = galaxyDust + swirlLight + planetBokeh + starTint * stars;
    vec3 cosmosBase = mix(base, base * vec3(0.80, 0.84, 0.95), 0.28);
    col = blendColorDodge(cosmosBase, totalCosmos, 0.82) + starTint * (swirlA.y + swirlB.y + stars * 0.50) * 0.32;
  } else if (uFinishMode == 12) {
    vec4 vor = voronoiGlass(vUv * vec2(1.0, 1.38), 7.6);
    float edgeLine = 1.0 - smoothstep(0.0, 0.038, vor.y);
    vec3 shardN = normalize(vec3((vor.z - 0.5) * 1.75, (vor.w - 0.5) * 1.75, 0.70));
    float shardSpec = pow(max(dot(halfVec, shardN), 0.0), 13.0);
    float shardDiffuse = clamp(dot(shardN, lightDir), 0.0, 1.0);
    vec3 shardHue = cosineIridescence(vor.z * 0.68 + shardDiffuse * 0.58 + tiltNorm.x * 0.4, uThemeMode == 0 ? 3 : uThemeMode);
    vec3 edgeChroma = cosineIridescence(vor.z + 0.25 + tiltNorm.y * 0.3, 0);
    vec3 iceFoil = shardHue * (shardDiffuse * 0.45 + shardSpec * 0.92) + mix(vec3(0.88, 0.98, 1.0), edgeChroma, 0.35) * edgeLine * 0.84;
    col = blendColorDodge(base, iceFoil, 0.76);
  } else if (uFinishMode == 13) {
    float dist = length((vUv - pUv) * vec2(1.0, 1.38));
    float cone = smoothstep(0.56, 0.06, dist);
    if (uUvActive > 0.5) {
      vec2 c = vUv - vec2(0.5, 0.52);
      float r = length(c * vec2(1.0, 1.38));
      float ang = atan(c.y, c.x);
      float ring = 1.0 - smoothstep(0.0, 0.008, abs(r - 0.28)) + (1.0 - smoothstep(0.0, 0.007, abs(r - 0.38)));
      float spokes = pow(abs(cos(ang * 6.0)), 28.0) * smoothstep(0.42, 0.14, r) * smoothstep(0.06, 0.12, r);
      float runeGlow = clamp((ring + spokes + artEdge * 0.75) * (0.45 + 0.55 * cone), 0.0, 1.0);
      vec3 uvDark = base * vec3(0.24, 0.14, 0.42) * (0.45 + 0.55 * cone);
      vec3 uvNeon = vec3(0.68, 0.44, 1.0) * runeGlow * 0.95 + vec3(0.25, 0.92, 0.98) * ring * cone * 0.7;
      col = uvDark + uvNeon;
    } else {
      col = base + vec3(0.18, 0.1, 0.35) * artEdge * 0.12 * fresnel;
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
    float peakNodeHeat = max(max(uThermal0.z, uThermal1.z), max(uThermal2.z, uThermal3.z));
    thermalReveal = uThermalActive > 0.5 ? 1.0 : clamp((max(peakNodeHeat, uHeat) - 0.16) / 0.36, 0.0, 1.0);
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
    vec3 hue = cosineIridescence(vUv.x * 0.7 + vUv.y * 0.6 + groove * 0.12 + tiltNorm.x * 0.45, uThemeMode == 0 ? 4 : uThemeMode);
    float grooveLine = 0.5 + 0.5 * groove;
    vec3 etchedFoil = hue * (0.35 + grooveLine * 0.42 + spec * 1.05);
    col = blendColorDodge(base, etchedFoil, 0.74);
  } else if (uFinishMode == 17) {
    // 17: STARLIGHT (Crisp diamond micro-mesh protecting luminous skin/faces + 8-point starbursts)
    float g0 = pow(0.5 + 0.5 * sin(vUv.x * 230.0), 20.0);
    float g90 = pow(0.5 + 0.5 * sin(vUv.y * 310.0), 20.0);
    float g45 = pow(0.5 + 0.5 * sin((vUv.x + vUv.y) * 180.0), 20.0);
    float gm45 = pow(0.5 + 0.5 * sin((vUv.x - vUv.y) * 180.0), 20.0);
    float grid = clamp(g0 + g90 + g45 + gm45, 0.0, 1.0);
    vec3 prism = cosineIridescence(vUv.x * 1.25 + vUv.y * 1.05 + dot(tiltNorm, vec2(0.85, 0.55)), uThemeMode == 0 ? 2 : uThemeMode);
    vec3 rainbowAccent = cosineIridescence(vUv.x * 1.6 - vUv.y * 0.9 + tiltNorm.x * 0.6, 0);
    vec3 finalPrism = mix(prism, rainbowAccent, 0.28);
    float stars = starGlint(vUv, tiltNorm, 15.0) * 0.95 + microGlitter(vUv, tiltNorm, 74.0, 0.56, 1.2) * 0.85;
    float beam = exp(-pow(distance(vUv, pUv) * 2.1, 2.0));
    float lumaProtect = 1.0 - smoothstep(0.48, 0.88, baseL) * 0.58;
    float foilAmt = mix(0.64, 0.24, smoothstep(0.52, 0.90, baseL));
    vec3 starFoil = finalPrism * (0.24 + grid * (0.34 + 0.52 * beam) + beam * 0.28);
    col = blendColorDodge(base, starFoil, foilAmt) + finalPrism * stars * (0.45 + 0.55 * lumaProtect) * 0.72;
  } else if (uFinishMode == 18) {
    float win1 = step(0.67, vUv.x) * step(vUv.x, 0.91) * step(0.77, vUv.y) * step(vUv.y, 0.89);
    float win2 = step(0.09, vUv.x) * step(vUv.x, 0.29) * step(0.20, vUv.y) * step(vUv.y, 0.30);
    float glassMask = max(win1, win2);
    float glassReflect = exp(-pow((vUv.x * 0.9 + vUv.y * 0.7 - (pUv.x * 0.9 + pUv.y * 0.7)) * 6.5, 2.0));
    col = mix(base + vec3(0.16) * glassReflect, mix(vec3(0.08, 0.09, 0.11), vec3(0.9, 0.96, 1.0), 0.25 + 0.65 * glassReflect), glassMask * 0.75);
  }

  if (uFinishMode >= 2 && uFinishMode != 13 && uFinishMode != 14 && uFinishMode != 15) {
    float rimGlint = fresnel * (0.07 + 0.12 * max(0.0, dot(vec2(tiltNorm.x, tiltNorm.y), normalize(cardPos + 0.001))));
    col += vec3(0.95, 0.97, 1.0) * max(0.0, rimGlint);
  }

  // Composite HiDPI thermal secret badge & sculpted frame / typography overlays directly inside 3D geometry
  if (uFinishMode == 14 && uHasSecret > 0.5 && thermalReveal > 0.01) {
    vec4 secSample = texture2D(uSecretMap, vUv, -0.4);
    vec3 secSrgb = linearToSrgb(secSample.rgb);
    col = mix(col, secSrgb, clamp(secSample.a * thermalReveal, 0.0, 1.0));
  }

  if (uHasOverlay > 0.5) {
    vec4 overSample = texture2D(uOverlayMap, vUv, -0.4);
    vec3 overSrgb = linearToSrgb(overSample.rgb);
    if (uLightsOff > 0.5 && uFinishMode != 15 && !(uFinishMode == 13 && uUvActive > 0.5)) {
      overSrgb *= 0.48;
    }
    col = mix(col, overSrgb, clamp(overSample.a, 0.0, 1.0));
  }

  // Soft highlight compression above 0.88 to keep bright faces & solar bursts crisp without hard clipping
  vec3 softCol = col - max(col - vec3(0.88), vec3(0.0)) * 0.32;
  gl_FragColor = vec4(srgbToLinear(clamp(softCol, 0.0, 1.0)), 1.0);
  #include <colorspace_fragment>
}
`;
