import { useEffect, type RefObject } from 'react';

export type GlassPreset =
  | 'hero'
  | 'stat'
  | 'search'
  | 'sort'
  | 'pill'
  | 'card'
  | 'icon'
  | 'arrow'
  | 'toast';

interface GlassSpec {
  layer: number;
  radius: number;
  bezel: number;
  refraction: number;
  water: number;
  blur: number;
  tint: [number, number, number, number];
  opacityScale?: number;
}

export const BG_ZOOM = 1.26;
export const CITY_BG_URL = './assets/city-bg.jpg';

const PRESET_SPECS: Record<GlassPreset, GlassSpec> = {
  hero: {
    layer: 0,
    radius: 30,
    bezel: 30,
    refraction: 36,
    water: 3.8,
    blur: 8.2,
    tint: [0.03, 0.052, 0.105, 0.36],
  },
  stat: {
    layer: 1,
    radius: 20,
    bezel: 15,
    refraction: 20,
    water: 2.4,
    blur: 5.8,
    tint: [0.04, 0.068, 0.135, 0.30],
  },
  search: {
    layer: 0,
    radius: 999,
    bezel: 16,
    refraction: 24,
    water: 2.6,
    blur: 6.8,
    tint: [0.03, 0.056, 0.115, 0.34],
  },
  sort: {
    layer: 0,
    radius: 999,
    bezel: 12,
    refraction: 18,
    water: 2.2,
    blur: 5.6,
    tint: [0.036, 0.064, 0.125, 0.30],
  },
  pill: {
    layer: 0,
    radius: 999,
    bezel: 12,
    refraction: 18,
    water: 2.0,
    blur: 5.6,
    tint: [0.036, 0.064, 0.125, 0.26],
  },
  card: {
    layer: 0,
    radius: 28,
    bezel: 26,
    refraction: 30,
    water: 3.4,
    blur: 7.2,
    tint: [0.028, 0.05, 0.105, 0.36],
  },
  icon: {
    layer: 1,
    radius: 14,
    bezel: 12,
    refraction: 16,
    water: 1.8,
    blur: 4.9,
    tint: [0.045, 0.075, 0.145, 0.24],
  },
  arrow: {
    layer: 1,
    radius: 999,
    bezel: 9,
    refraction: 13,
    water: 1.5,
    blur: 4.1,
    tint: [0.04, 0.072, 0.145, 0.22],
  },
  toast: {
    layer: 2,
    radius: 999,
    bezel: 14,
    refraction: 22,
    water: 2.4,
    blur: 7.1,
    tint: [0.035, 0.068, 0.14, 0.32],
  },
};

const VERTEX_SHADER = `#version 300 es
precision highp float;
in vec2 aUnitPos;
uniform vec2 uResolution;
uniform vec4 uRect;
out vec2 vLocalPos;
out vec2 vScreenPx;
void main() {
  vec2 halfSize = uRect.zw * 0.5;
  vec2 center = uRect.xy + halfSize;
  vec2 localPx = aUnitPos * (halfSize + vec2(2.0));
  vec2 screenPx = center + localPx;
  vec2 ndc = (screenPx / uResolution) * 2.0 - 1.0;
  ndc.y = -ndc.y;
  vLocalPos = localPx;
  vScreenPx = screenPx;
  gl_Position = vec4(ndc, 0.0, 1.0);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 vLocalPos;
in vec2 vScreenPx;
uniform sampler2D uCityTex;
uniform vec2 uResolution;
uniform vec2 uImageSize;
uniform vec2 uHalfSize;
uniform float uRadius;
uniform float uBezel;
uniform float uRefract;
uniform float uWater;
uniform float uBlur;
uniform float uTime;
uniform float uBgZoom;
uniform float uParallaxY;
uniform vec4 uTint;
uniform vec2 uMouseLocal;
uniform float uHover;
uniform float uFeatured;
uniform float uLayer;
uniform float uOpacity;
out vec4 fragColor;

float sdRoundedBox(vec2 p, vec2 b, float r) {
  float minHalf = min(b.x, b.y);
  float isCapsule = smoothstep(minHalf * 0.86, minHalf * 0.98, r);
  float effR = mix(min(r * 1.16, minHalf), r, isCapsule);
  vec2 q = abs(p) - b + vec2(effR);
  vec2 posQ = max(q, vec2(0.0001));
  float k = mix(2.65, 2.0, isCapsule);
  float cornerDist = (q.x > 0.0 || q.y > 0.0)
    ? pow(pow(posQ.x, k) + pow(posQ.y, k), 1.0 / k)
    : 0.0;
  return min(max(q.x, q.y), 0.0) + cornerDist - effR;
}

vec2 getOutwardNormal(vec2 p, vec2 b, float r) {
  float eps = min(1.5, min(b.x, b.y) * 0.35);
  float dx = sdRoundedBox(p + vec2(eps, 0.0), b, r) - sdRoundedBox(p - vec2(eps, 0.0), b, r);
  float dy = sdRoundedBox(p + vec2(0.0, eps), b, r) - sdRoundedBox(p - vec2(0.0, eps), b, r);
  vec2 g = vec2(dx, dy);
  float len = length(g);
  return len > 0.0001 ? g / len : vec2(0.0, -1.0);
}

vec2 screenPxToCityUv(vec2 px) {
  vec2 centered = (px - uResolution * 0.5 - vec2(0.0, uParallaxY)) / max(uBgZoom, 1.0) + uResolution * 0.5;
  vec2 suv = clamp(centered / uResolution, vec2(0.001), vec2(0.999));
  float viewAspect = uResolution.x / max(uResolution.y, 1.0);
  float imgAspect = uImageSize.x / max(uImageSize.y, 1.0);
  vec2 scale = viewAspect > imgAspect
    ? vec2(1.0, imgAspect / viewAspect)
    : vec2(viewAspect / imgAspect, 1.0);
  return (suv - 0.5) * scale + 0.5;
}

vec3 gradeCitySample(vec3 col, vec2 rawScreenPx) {
  vec2 suv = clamp(rawScreenPx / uResolution, vec2(0.0), vec2(1.0));
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(luma), col, 1.28);
  col = (col - 0.5) * 1.04 + 0.5;
  col *= 0.64;
  float topDark = mix(0.30, 0.24, smoothstep(0.0, 0.42, suv.y));
  float botDark = mix(topDark, 0.58, smoothstep(0.45, 1.0, suv.y));
  col *= (1.0 - botDark * 0.50);
  float cyanGlow = exp(-dot((suv - vec2(0.48, 0.30)) * vec2(1.1, 1.5), (suv - vec2(0.48, 0.30)) * vec2(1.1, 1.5)) * 3.8);
  float pinkGlow = exp(-dot((suv - vec2(0.92, 0.54)) * vec2(1.5, 1.8), (suv - vec2(0.92, 0.54)) * vec2(1.5, 1.8)) * 4.2);
  col += vec3(0.20, 0.85, 1.0) * cyanGlow * 0.06;
  col += vec3(1.0, 0.30, 0.62) * pinkGlow * 0.05;
  return max(col, 0.0);
}

vec3 sampleVogelBokeh(vec2 px, float radiusPx) {
  if (radiusPx < 0.35) {
    return gradeCitySample(texture(uCityTex, screenPxToCityUv(px)).rgb, px);
  }
  vec3 acc = vec3(0.0);
  float totalW = 0.0;
  const vec2 taps[16] = vec2[16](
    vec2( 0.177,  0.000), vec2(-0.228,  0.209), vec2( 0.035, -0.399), vec2( 0.339,  0.326),
    vec2(-0.521, -0.063), vec2( 0.324, -0.488), vec2( 0.144,  0.618), vec2(-0.596, -0.331),
    vec2( 0.708, -0.151), vec2(-0.408,  0.644), vec2(-0.159, -0.785), vec2( 0.685,  0.489),
    vec2(-0.842,  0.194), vec2( 0.481, -0.772), vec2( 0.258,  0.896), vec2(-0.742, -0.612)
  );
  acc += gradeCitySample(texture(uCityTex, screenPxToCityUv(px)).rgb, px) * 0.22;
  totalW += 0.22;
  for (int i = 0; i < 16; i++) {
    vec2 samplePx = px + taps[i] * radiusPx;
    float distSq = dot(taps[i], taps[i]);
    float w = exp(-distSq * 1.35);
    acc += gradeCitySample(texture(uCityTex, screenPxToCityUv(samplePx)).rgb, samplePx) * w;
    totalW += w;
  }
  return acc / totalW;
}

float smoothMeniscus(float t) {
  float x = clamp(1.0 - t, 0.0, 1.0);
  return pow(x, 2.15) * (0.72 + 0.38 * x);
}

vec2 computeWaterOffset(vec2 sp, float time, out float causticGlow) {
  float p1 = sp.x * 0.036 + sp.y * 0.021 + time * 1.02;
  float p2 = sp.x * -0.028 + sp.y * 0.041 - time * 0.80;
  float p3 = (sp.x - sp.y) * 0.022 + time * 0.60;
  float gx = cos(p1) * 0.56 - cos(p2) * 0.44 + cos(p3) * 0.30;
  float gy = cos(p1) * 0.34 + cos(p2) * 0.62 - cos(p3) * 0.30;
  float wavePeak = sin(p1) * sin(p2);
  causticGlow = max(0.0, wavePeak) * 0.52 + max(0.0, sin(p3)) * 0.22;
  return vec2(gx, gy);
}

void main() {
  float r = min(uRadius, min(uHalfSize.x, uHalfSize.y));
  float sd = sdRoundedBox(vLocalPos, uHalfSize, r);
  float mask = 1.0 - smoothstep(-0.7, 0.7, sd);
  if (mask <= 0.001 || uOpacity <= 0.001) discard;

  float distIn = max(0.0, -sd);
  float bezel = min(uBezel, min(uHalfSize.x, uHalfSize.y) * 0.84);
  float t = clamp(distIn / max(bezel, 1.0), 0.0, 1.0);
  vec2 outNormal = getOutwardNormal(vLocalPos, uHalfSize, r);
  vec2 inNormal = -outNormal;
  float edgeAngle = atan(inNormal.y, inNormal.x);
  float meniscus = smoothMeniscus(t);
  vec2 normPos = vLocalPos / max(uHalfSize, vec2(1.0));
  float radialSq = dot(normPos, normPos);
  vec2 domeZoom = -normPos * (0.048 * min(uHalfSize.x, uHalfSize.y) * (1.0 - 0.18 * radialSq));

  float waterCaustic = 0.0;
  vec2 waterDir = computeWaterOffset(vScreenPx, uTime, waterCaustic);
  float waterMask = smoothstep(0.0, 0.32, t) * 0.72 + 0.28;
  vec2 waterDisp = waterDir * (uWater * waterMask * (1.0 + 0.30 * uHover));

  vec2 ptrDelta = vLocalPos - uMouseLocal;
  float ptrDist = length(ptrDelta);
  float ptrEnvelope = exp(-ptrDist * ptrDist / 12000.0) * uHover;
  vec2 ptrUnit = ptrDist > 0.5 ? (ptrDelta / ptrDist) : vec2(0.0);
  float ringWave = sin(ptrDist * 0.13 - uTime * 4.2) * exp(-ptrDist * 0.016) * uHover;
  vec2 ptrWarp = -ptrUnit * (ptrEnvelope * 9.5) + ptrUnit * (ringWave * 3.6);

  vec2 dispPx =
    inNormal * (meniscus * uRefract * (1.0 + 0.12 * uHover)) +
    domeZoom +
    waterDisp +
    ptrWarp;

  float prismAmt = 0.16 * meniscus + 0.02;
  vec2 pxR = vScreenPx + dispPx * (1.0 - prismAmt);
  vec2 pxG = vScreenPx + dispPx;
  vec2 pxB = vScreenPx + dispPx * (1.0 + prismAmt);

  float effBlur = uBlur * (0.86 + 0.22 * meniscus);
  float rChan = sampleVogelBokeh(pxR, effBlur).r;
  float gChan = sampleVogelBokeh(pxG, effBlur).g;
  float bChan = sampleVogelBokeh(pxB, effBlur).b;
  vec3 refracted = vec3(rChan, gChan, bChan);

  float luma = dot(refracted, vec3(0.2126, 0.7152, 0.0722));
  refracted = mix(vec3(luma), refracted, 1.38);
  refracted += pow(max(refracted, 0.0), vec3(2.05)) * 0.22;

  float bodyTintAmt = mix(uTint.a * 0.55, uTint.a, smoothstep(0.0, 0.72, t));
  vec3 glassBody = mix(refracted, uTint.rgb, bodyTintAmt);

  float innerBevelShadow = exp(-pow((t - 0.22) / 0.14, 2.0)) * 0.08;
  glassBody *= (1.0 - innerBevelShadow);

  vec3 waterHighlight = vec3(0.68, 0.94, 1.0) * (waterCaustic * 0.026 * (0.65 + 0.35 * luma));

  float diagAxis = 0.5 + 0.5 * cos(2.0 * (edgeAngle + 2.35619));
  float topLeftBias = max(0.0, dot(inNormal, normalize(vec2(-0.68, -0.73))));
  float botRightBias = max(0.0, dot(inNormal, normalize(vec2(0.68, 0.73))));
  float outerHairline = smoothstep(1.85, 0.0, distIn);
  float bevelSheen = pow(1.0 - t, 2.8);

  vec3 primaryRim = vec3(0.95, 0.98, 1.0) * outerHairline * (0.14 + 0.52 * pow(topLeftBias, 1.6) + 0.24 * pow(botRightBias, 1.8) + 0.14 * diagAxis);
  vec3 softSpecular = vec3(0.90, 0.96, 1.0) * bevelSheen * (0.05 + 0.22 * pow(topLeftBias, 2.0));

  vec3 causticColor = mix(vec3(0.36, 0.90, 1.0), vec3(0.55, 0.78, 1.0), 0.35 + 0.38 * sin(normPos.x * 2.2 + normPos.y));
  float causticBand = exp(-pow((t - 0.11) / 0.10, 2.0));
  vec3 rimCaustic = causticColor * causticBand * (0.06 + 0.16 * diagAxis) * (1.0 + 0.35 * uFeatured);

  float topMeniscus = smoothstep(0.32, -1.0, normPos.y) * smoothstep(0.68, -0.82, normPos.x) * 0.052;
  vec3 ptrBloom = vec3(0.86, 0.96, 1.0) * (exp(-ptrDist * ptrDist / 16000.0) * uHover * 0.11);
  float capsuleLift = uLayer > 0.5 ? 0.04 : 0.0;

  vec3 finalCol =
    glassBody +
    waterHighlight +
    primaryRim +
    softSpecular +
    rimCaustic +
    ptrBloom +
    vec3(0.92, 0.97, 1.0) * topMeniscus +
    vec3(capsuleLift * 0.55, capsuleLift * 0.80, capsuleLift);

  fragColor = vec4(clamp(finalCol, 0.0, 1.0), mask * uOpacity);
}`;

interface RegisteredSurface {
  id: string;
  element: HTMLElement;
  layer: number;
  radius: number;
  bezel: number;
  refraction: number;
  water: number;
  blur: number;
  tint: [number, number, number, number];
  isFeatured: boolean;
  opacityScale: number;
}

interface PointerState {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  hover: number;
  targetHover: number;
}

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

class WebGLLiquidGlassRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private cityTex: WebGLTexture | null = null;
  private imageSize: [number, number] = [1920, 1080];
  private textureReady = false;
  private destroyed = false;
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private startMs = performance.now();
  private bgZoom = BG_ZOOM;
  private parallaxY = 0;
  private minLayer: number;
  private maxLayer: number;
  private markRootClass: boolean;
  private surfaces = new Map<string, RegisteredSurface>();
  private pointers = new Map<string, PointerState>();
  private rafId: number | null = null;
  private activeUntilMs = 0;
  private lastTickMs = performance.now();
  private uniforms: Record<string, WebGLUniformLocation | null> = {};

  constructor(
    canvas: HTMLCanvasElement,
    options: { minLayer: number; maxLayer: number; imageSrc: string; markRootClass: boolean },
  ) {
    this.canvas = canvas;
    this.minLayer = options.minLayer;
    this.maxLayer = options.maxLayer;
    this.markRootClass = options.markRootClass;
    this.initWebGL(options.imageSrc);
  }

  isAvailable(): boolean {
    return this.gl !== null && this.program !== null;
  }

  setBackgroundTransform(zoom: number, parallaxY: number): void {
    this.bgZoom = zoom;
    this.parallaxY = parallaxY;
  }

  private initWebGL(imageSrc: string): void {
    const gl = this.canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
      powerPreference: 'high-performance',
    });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }

    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    if (!vao || !vbo) return;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const aUnitPos = gl.getAttribLocation(program, 'aUnitPos');
    gl.enableVertexAttribArray(aUnitPos);
    gl.vertexAttribPointer(aUnitPos, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    const uniformNames = [
      'uCityTex',
      'uResolution',
      'uImageSize',
      'uRect',
      'uHalfSize',
      'uRadius',
      'uBezel',
      'uRefract',
      'uWater',
      'uBlur',
      'uTime',
      'uBgZoom',
      'uParallaxY',
      'uTint',
      'uMouseLocal',
      'uHover',
      'uFeatured',
      'uLayer',
      'uOpacity',
    ];
    for (const name of uniformNames) {
      this.uniforms[name] = gl.getUniformLocation(program, name);
    }

    this.gl = gl;
    this.program = program;
    this.vao = vao;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    if (imageSrc) {
      this.loadCityTexture(imageSrc);
    }
  }

  private loadCityTexture(src: string): void {
    if (!this.gl) return;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (this.destroyed || !this.gl) return;
      const gl = this.gl;
      const tex = gl.createTexture();
      if (!tex) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      this.cityTex = tex;
      this.imageSize = [img.naturalWidth || 1920, img.naturalHeight || 1080];
      this.textureReady = true;
      if (this.markRootClass) {
        document.documentElement.classList.add('lg-webgl-on');
      }
      this.wake(950);
    };
    img.src = src;
  }

  register(config: RegisteredSurface): void {
    this.surfaces.set(config.id, config);
    if (!this.pointers.has(config.id)) {
      this.pointers.set(config.id, {
        x: 0,
        y: 0,
        targetX: 0,
        targetY: 0,
        hover: 0,
        targetHover: 0,
      });
    }
    this.wake(900);
  }

  unregister(id: string): void {
    this.surfaces.delete(id);
    this.pointers.delete(id);
    this.wake(120);
  }

  setPointer(id: string, localX: number, localY: number, hovered: boolean): void {
    const existing = this.pointers.get(id);
    const hasFinite =
      Number.isFinite(localX) &&
      Number.isFinite(localY) &&
      Math.abs(localX) < 5000 &&
      Math.abs(localY) < 5000;

    if (!existing) {
      const initX = hasFinite ? localX : 0;
      const initY = hasFinite ? localY : 0;
      this.pointers.set(id, {
        x: initX,
        y: initY,
        targetX: initX,
        targetY: initY,
        hover: 0,
        targetHover: hovered ? 1 : 0,
      });
      this.wake(hovered ? 650 : 950);
      return;
    }

    if (hovered) {
      if (hasFinite) {
        if (existing.hover < 0.015) {
          existing.x = localX;
          existing.y = localY;
        }
        existing.targetX = localX;
        existing.targetY = localY;
      }
      existing.targetHover = 1;
      this.wake(650);
    } else {
      if (hasFinite) {
        existing.targetX = localX;
        existing.targetY = localY;
      }
      existing.targetHover = 0;
      this.wake(950);
    }
  }

  wake(durationMs = 300): void {
    if (this.destroyed || !this.isAvailable()) return;
    const now = performance.now();
    const until = now + durationMs;
    if (until > this.activeUntilMs) this.activeUntilMs = until;
    if (this.rafId === null) {
      this.lastTickMs = now;
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.markRootClass) {
      document.documentElement.classList.remove('lg-webgl-on');
    }
  }

  private resizeCanvasIfNeeded(): [number, number] {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const targetW = Math.max(1, Math.round(vw * dpr));
    const targetH = Math.max(1, Math.round(vh * dpr));
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    return [vw, vh];
  }

  private tick = (now: number): void => {
    this.rafId = null;
    if (this.destroyed) return;
    const dt = Math.min(Math.max((now - this.lastTickMs) * 0.001, 0.001), 0.05);
    this.lastTickMs = now;
    this.renderFrame(now);

    let needsMore = now < this.activeUntilMs;
    const posRate = 1 - Math.exp(-dt * 18.0);
    const hoverInRate = 1 - Math.exp(-dt * 11.5);
    const hoverOutRate = 1 - Math.exp(-dt * 4.6);

    for (const p of this.pointers.values()) {
      const dx = p.targetX - p.x;
      const dy = p.targetY - p.y;
      if (Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25) {
        p.x += dx * posRate;
        p.y += dy * posRate;
        needsMore = true;
      } else {
        p.x = p.targetX;
        p.y = p.targetY;
      }

      const diff = p.targetHover - p.hover;
      if (Math.abs(diff) > 0.002) {
        p.hover += diff * (diff > 0 ? hoverInRate : hoverOutRate);
        needsMore = true;
      } else {
        p.hover = p.targetHover;
      }
    }

    const animateWater =
      !this.reducedMotion &&
      !document.hidden &&
      this.surfaces.size > 0 &&
      this.textureReady;
    if (needsMore || animateWater) {
      this.rafId = requestAnimationFrame(this.tick);
    }
  };

  private renderFrame(now: number): void {
    const gl = this.gl;
    if (!gl || !this.program || !this.vao || !this.textureReady || !this.cityTex) return;

    const [vw, vh] = this.resizeCanvasIfNeeded();
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    const timeSec = this.reducedMotion ? 0 : (now - this.startMs) * 0.001;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.cityTex);
    gl.uniform1i(this.uniforms.uCityTex, 0);
    gl.uniform2f(this.uniforms.uResolution, vw, vh);
    gl.uniform2f(this.uniforms.uImageSize, this.imageSize[0], this.imageSize[1]);
    gl.uniform1f(this.uniforms.uTime, timeSec);
    gl.uniform1f(this.uniforms.uBgZoom, this.bgZoom);
    gl.uniform1f(this.uniforms.uParallaxY, this.parallaxY);

    const ordered = Array.from(this.surfaces.values())
      .filter((s) => s.layer >= this.minLayer && s.layer <= this.maxLayer)
      .sort((a, b) => a.layer - b.layer);

    for (const s of ordered) {
      const el = s.element;
      if (!el.isConnected) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      if (rect.bottom < -30 || rect.top > vh + 30) continue;

      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;

      let opacity = parseFloat(style.opacity);
      if (!Number.isFinite(opacity)) opacity = 1;
      opacity *= s.opacityScale;
      if (opacity <= 0.01) continue;

      const parsedRadius = parseFloat(style.borderTopLeftRadius);
      const radius =
        Number.isFinite(parsedRadius) && parsedRadius > 0 ? parsedRadius : s.radius;
      const ptr = this.pointers.get(s.id);

      gl.uniform4f(this.uniforms.uRect, rect.left, rect.top, rect.width, rect.height);
      gl.uniform2f(this.uniforms.uHalfSize, rect.width * 0.5, rect.height * 0.5);
      gl.uniform1f(this.uniforms.uRadius, radius);
      gl.uniform1f(this.uniforms.uBezel, s.bezel);
      gl.uniform1f(this.uniforms.uRefract, s.refraction);
      gl.uniform1f(this.uniforms.uWater, s.water);
      gl.uniform1f(this.uniforms.uBlur, s.blur);
      gl.uniform4f(this.uniforms.uTint, s.tint[0], s.tint[1], s.tint[2], s.tint[3]);
      gl.uniform2f(this.uniforms.uMouseLocal, ptr ? ptr.x : 0, ptr ? ptr.y : 0);
      gl.uniform1f(this.uniforms.uHover, ptr ? ptr.hover : 0);
      gl.uniform1f(this.uniforms.uFeatured, s.isFeatured ? 1 : 0);
      gl.uniform1f(this.uniforms.uLayer, s.layer > 0 ? 1 : 0);
      gl.uniform1f(this.uniforms.uOpacity, opacity);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    gl.bindVertexArray(null);
  }
}

let sharedBaseRenderer: WebGLLiquidGlassRenderer | null = null;
let glassSeq = 0;

export function syncBackgroundParallax(): void {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let parallaxY = 0;
  if (!reducedMotion) {
    const vh = window.innerHeight || 1;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
    const progress =
      maxScroll > 0 ? Math.max(0, Math.min(1, window.scrollY / maxScroll)) : 0.2;
    parallaxY = (0.5 - progress) * 2 * (vh * 0.095);
  }
  document.documentElement.style.setProperty('--bg-parallax-y', `${parallaxY.toFixed(2)}px`);
  sharedBaseRenderer?.setBackgroundTransform(BG_ZOOM, parallaxY);
}

export function wakeLiquidGlass(ms = 450): void {
  syncBackgroundParallax();
  sharedBaseRenderer?.wake(ms);
}

export function initLiquidGlassCanvas(canvas: HTMLCanvasElement): () => void {
  document.documentElement.style.setProperty('--city-image', `url("${CITY_BG_URL}")`);
  const reduceTransparency = window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
  if (reduceTransparency) {
    return () => {};
  }

  const renderer = new WebGLLiquidGlassRenderer(canvas, {
    minLayer: 0,
    maxLayer: 3,
    imageSrc: CITY_BG_URL,
    markRootClass: true,
  });

  if (renderer.isAvailable()) {
    sharedBaseRenderer = renderer;
    syncBackgroundParallax();
  }

  const onScroll = () => wakeLiquidGlass(240);
  const onResize = () => wakeLiquidGlass(240);
  const onVisibility = () => {
    if (!document.hidden) wakeLiquidGlass(240);
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);

  return () => {
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVisibility);
    renderer.destroy();
    if (sharedBaseRenderer === renderer) {
      sharedBaseRenderer = null;
    }
  };
}

export function registerGlassElement(
  targetEl: HTMLElement,
  options: { preset: GlassPreset; isFeatured?: boolean; trackPointer?: boolean },
): () => void {
  const renderer = sharedBaseRenderer;
  if (!renderer) return () => {};

  const spec = PRESET_SPECS[options.preset];
  const id = `lg-${++glassSeq}`;

  renderer.register({
    id,
    element: targetEl,
    layer: spec.layer,
    radius: spec.radius,
    bezel: spec.bezel,
    refraction: spec.refraction,
    water: spec.water,
    blur: spec.blur,
    tint: spec.tint,
    isFeatured: options.isFeatured ?? false,
    opacityScale: spec.opacityScale ?? 1,
  });

  let ro: ResizeObserver | null = null;
  if ('ResizeObserver' in window) {
    ro = new ResizeObserver(() => wakeLiquidGlass(200));
    ro.observe(targetEl);
  }

  const onEnter = (e: PointerEvent) => {
    const rect = targetEl.getBoundingClientRect();
    renderer.setPointer(
      id,
      e.clientX - (rect.left + rect.width * 0.5),
      e.clientY - (rect.top + rect.height * 0.5),
      true,
    );
    wakeLiquidGlass(650);
  };

  const onLeave = (e: PointerEvent) => {
    const rect = targetEl.getBoundingClientRect();
    renderer.setPointer(
      id,
      e.clientX - (rect.left + rect.width * 0.5),
      e.clientY - (rect.top + rect.height * 0.5),
      false,
    );
    wakeLiquidGlass(950);
  };

  const onMove = (e: PointerEvent) => {
    const rect = targetEl.getBoundingClientRect();
    renderer.setPointer(
      id,
      e.clientX - (rect.left + rect.width * 0.5),
      e.clientY - (rect.top + rect.height * 0.5),
      true,
    );
  };

  targetEl.addEventListener('pointerenter', onEnter, { passive: true });
  targetEl.addEventListener('pointerleave', onLeave, { passive: true });
  if (options.trackPointer) {
    targetEl.addEventListener('pointermove', onMove, { passive: true });
  }

  return () => {
    ro?.disconnect();
    targetEl.removeEventListener('pointerenter', onEnter);
    targetEl.removeEventListener('pointerleave', onLeave);
    if (options.trackPointer) {
      targetEl.removeEventListener('pointermove', onMove);
    }
    renderer.unregister(id);
  };
}

export function useLiquidGlass<T extends HTMLElement>(
  ref: RefObject<T | null>,
  preset: GlassPreset,
  options?: { isFeatured?: boolean; trackPointer?: boolean; active?: boolean },
): void {
  const isFeatured = options?.isFeatured ?? false;
  const trackPointer = options?.trackPointer ?? false;
  const active = options?.active ?? true;

  useEffect(() => {
    const el = ref.current;
    if (!el || !active) return;
    // Defer slightly if WebGL canvas mounts in the same commit
    let cleanup: (() => void) | undefined;
    const raf = requestAnimationFrame(() => {
      cleanup = registerGlassElement(el, { preset, isFeatured, trackPointer });
      wakeLiquidGlass(450);
    });
    return () => {
      cancelAnimationFrame(raf);
      cleanup?.();
    };
  }, [ref, preset, isFeatured, trackPointer, active]);
}
