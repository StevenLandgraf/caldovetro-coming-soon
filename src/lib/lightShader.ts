// "Das Licht geht an": the photo starts dark and cool; warm light flows in along the
// light beam (top-left → bottom-right). Bright areas catch it first, the front is noisy
// with a slight glass refraction, then a faint caustic shimmer stays on the highlights.

export const vertex = /* glsl */ `
attribute vec2 uv;
attribute vec2 position;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}
`

export const fragment = /* glsl */ `
precision highp float;
varying vec2 vUv;

uniform sampler2D tImage;
uniform vec2 uRes;       // canvas size (px)
uniform vec2 uImg;       // image size (px)
uniform vec2 uFocus;     // like CSS object-position (0..1)
uniform float uProgress; // 0 dark → 1 lit
uniform float uTime;
uniform vec2 uMouse;     // -1..1
uniform float uScroll;   // 0..1 while the hero scrolls away
uniform vec2 uPointer;   // cursor in screen space, top-down 0..1
uniform float uPointerOn;// 0..1, fades in while the cursor is over the hero
uniform vec4 uDrops[8];  // ripple trail: x, y, start time, strength

// ——— noise ———
vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(dot(hash2(i), f), dot(hash2(i + vec2(1, 0)), f - vec2(1, 0)), u.x),
             mix(dot(hash2(i + vec2(0, 1)), f - vec2(0, 1)), dot(hash2(i + vec2(1, 1)), f - vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}

// object-fit: cover with object-position focus; p is top-down (0,0 = top-left)
vec2 coverUv(vec2 p) {
  float rs = uRes.x / uRes.y, ri = uImg.x / uImg.y;
  vec2 scale = rs > ri ? vec2(1.0, ri / rs) : vec2(rs / ri, 1.0);
  return (p - 0.5) * scale + 0.5 + (uFocus - 0.5) * (1.0 - scale);
}
vec3 sampleImg(vec2 q) { return texture2D(tImage, vec2(q.x, 1.0 - q.y)).rgb; }

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

void main() {
  // Screen position, top-down: 0,0 = top-left
  vec2 sp = vec2(vUv.x, 1.0 - vUv.y);

  float aspect = uRes.x / uRes.y;

  // ——— Cursor: ripples left behind by the moving cursor (water through glass) ———
  vec2 rippleOff = vec2(0.0);
  float rippleLight = 0.0;
  for (int k = 0; k < 8; k++) {
    vec4 dr = uDrops[k];
    float age = uTime - dr.z;
    if (dr.w <= 0.0 || age < 0.0 || age > 3.2) continue;
    vec2 dv = (sp - dr.xy) * vec2(aspect, 1.0);
    float d = length(dv);
    float band = d - age * 0.3;                       // ring expands outwards
    float w = sin(band * 55.0) * exp(-band * band * 260.0) * exp(-age * 1.3) * dr.w;
    rippleOff += (d > 0.0001 ? dv / d : vec2(0.0)) * w;
    rippleLight += max(w, 0.0);
  }
  rippleOff.x /= aspect;

  // ——— Cursor: a soft glass lens that follows the pointer ———
  vec2 lv = (sp - uPointer) * vec2(aspect, 1.0);
  float ld = length(lv);
  float lens = (1.0 - smoothstep(0.0, 0.24, ld)) * uPointerOn;
  float lensRim = lens * (1.0 - lens) * 4.0;
  vec2 lensDir = ld > 0.0001 ? (lv / ld) / vec2(aspect, 1.0) : vec2(0.0);

  // Parallax + scroll zoom, always slightly over-scaled so edges never show
  float zoom = 1.035 + uScroll * 0.06;
  vec2 p = (sp - 0.5) / zoom + 0.5 + uMouse * vec2(-0.008, -0.006);
  p -= (sp - uPointer) * lens * 0.14;                // magnify under the lens
  p += rippleOff * 0.016;                            // ripple refraction
  vec2 iuv = coverUv(p);

  vec3 base = sampleImg(iuv);
  float L = luma(base);

  // Distance along the beam: 0 at top-left, 1 at bottom-right
  float along = dot(sp, normalize(vec2(1.0, 0.62))) / 1.18;

  // Light reaches bright areas first; noisy, slowly drifting edge
  float n = fbm(sp * vec2(5.0, 3.0) + vec2(uTime * 0.05, -uTime * 0.03));
  float front = along - L * 0.42 + n * 0.22;
  float t = mix(-0.55, 1.35, uProgress);
  float lit = 1.0 - smoothstep(t - 0.2, t + 0.02, front);
  // The cursor carries its own warm light: in the dark it works like a candle
  lit = max(lit, smoothstep(0.0, 0.9, lens) * 0.92);
  float edge = smoothstep(0.0, 0.5, lit) * (1.0 - smoothstep(0.5, 1.0, lit));

  // Glass refraction at the front
  vec2 g = vec2(noise(sp * 18.0 + uTime * 0.2), noise(sp * 18.0 - uTime * 0.2 + 7.3));
  vec2 q = iuv + g * 0.012 * edge;
  // Light bends a little more at the lens rim, like at a glass edge (warm only, no rainbow)
  vec3 refr = sampleImg(q + lensDir * lensRim * 0.006);

  // Dark, cool state
  vec3 dark = mix(vec3(luma(refr)), refr, 0.35) * vec3(0.55, 0.63, 0.78) * 0.2;
  // Warm, lit state (~2700 K): warm highlights, deep shadows stay black
  vec3 warm = refr * vec3(1.07, 1.0, 0.88);
  warm += vec3(0.85, 0.55, 0.2) * pow(luma(refr), 2.2) * 0.22;

  vec3 col = mix(dark, warm, lit);
  col += vec3(0.95, 0.62, 0.24) * edge * (0.12 + L * 0.5);   // amber rim on the front

  // Faint caustic shimmer on highlights once the light is on
  float c1 = noise(sp * vec2(26.0, 14.0) + vec2(uTime * 0.35, uTime * 0.18));
  float c2 = noise(sp * vec2(14.0, 30.0) - vec2(uTime * 0.22, uTime * 0.31));
  float caustic = pow(max(0.0, 1.0 - abs(c1 + c2) * 2.2), 6.0);
  col += vec3(1.0, 0.86, 0.6) * caustic * smoothstep(0.35, 0.85, L) * lit * 0.16;

  // Cursor light: lifts what it passes over, a faint halo and the ripple glints
  col *= 1.0 + lens * 0.3;
  col += vec3(1.0, 0.72, 0.38) * (pow(lens, 2.0) * 0.045 + lensRim * 0.04);
  col += vec3(1.0, 0.82, 0.55) * rippleLight * (0.18 + L * 0.5);

  // Scroll: sink back towards Nero
  col *= 1.0 - uScroll * 0.55;
  // Gentle vignette
  vec2 vq = vUv - 0.5;
  col *= 1.0 - dot(vq, vq) * 0.45;

  gl_FragColor = vec4(col, 1.0);
}
`
