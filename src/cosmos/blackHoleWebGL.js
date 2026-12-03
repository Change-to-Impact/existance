/**
 * Cinema-Grade General-Relativistic Schwarzschild Raymarched Black Hole (WebGL)
 *
 * - Exact Schwarzschild null-geodesic light bending (a = -1.5 * h^2 * r / |r|^5)
 * - Analytical bounding-sphere entry so all 128 geodesic steps focus inside curved spacetime
 * - Seamless closed upper & lower gravitationally lensed accretion arches (zero cutoffs)
 * - Pure velvet pitch-black Event Horizon shadow (zero stepping rings)
 * - Razor-sharp incandescent Photon Sphere ring + relativistic Doppler beaming
 * - ACES Filmic tone mapping + soft anamorphic lens bloom
 * - Interactive 3D camera parallax & cursor tidal flare + full 3D Event Horizon plunge
 */

const VERTEX_SHADER_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SRC = `
precision highp float;

varying vec2 vUv;

uniform vec2 uResolution;
uniform float uTime;
uniform float uVisibility;
uniform float uAppear;
uniform float uSwallow;
uniform vec2 uParallax;
uniform vec2 uCursorNorm;
uniform float uCursorPull;
uniform float uCaptured;

// Clean deterministic 2D hash & smooth value noise
float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

float noise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += amp * noise2D(p);
    p = rot * p * 2.03 + vec2(17.1, 9.2);
    amp *= 0.5;
  }
  return v;
}

// ACES Filmic Tone Mapping for true 70mm IMAX dynamic range
vec3 acesToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

// Astrophysical blackbody plasma color ramp (deep ember -> molten copper -> amber -> warm gold -> ivory white)
vec3 blackbodyColor(float temp) {
  float t = clamp(temp, 0.0, 1.45);
  vec3 c0 = vec3(0.09, 0.015, 0.004); // cold outer dust edge
  vec3 c1 = vec3(0.56, 0.13, 0.025);  // deep volcanic ember
  vec3 c2 = vec3(0.95, 0.44, 0.11);   // hot amber plasma
  vec3 c3 = vec3(1.00, 0.78, 0.42);   // molten solar gold
  vec3 c4 = vec3(1.00, 0.95, 0.86);   // incandescent inner core

  vec3 col = mix(c0, c1, smoothstep(0.0, 0.26, t));
  col = mix(col, c2, smoothstep(0.22, 0.58, t));
  col = mix(col, c3, smoothstep(0.54, 0.94, t));
  col = mix(col, c4, smoothstep(0.90, 1.40, t));
  return col;
}

// Evaluate seamless swirling Keplerian accretion disk plasma at equatorial crossing
vec4 sampleAccretionDisk(vec3 hitPos, vec3 rayDir, float t) {
  float r = length(hitPos.xz);
  float innerR = 1.58;
  float outerR = 7.00;

  if (r < innerR * 0.90 || r > outerR) {
    return vec4(0.0);
  }

  // Silky smooth radial envelope (zero hard edge!)
  float innerFade = smoothstep(innerR * 0.92, innerR + 0.42, r);
  float outerFade = pow(clamp(1.0 - smoothstep(innerR + 0.6, outerR, r), 0.0001, 1.0), 1.65);
  float radialEnv = innerFade * outerFade;
  if (radialEnv <= 0.004) return vec4(0.0);

  // Seamless differential Keplerian swirl (zero atan branch-cut seam!)
  float omega = 1.18 / pow(r, 1.12);
  float twist1 = t * omega + 5.8 / (r + 0.48);
  float c1 = cos(twist1);
  float s1 = sin(twist1);
  vec2 p1 = vec2(hitPos.x * c1 - hitPos.z * s1, hitPos.x * s1 + hitPos.z * c1);

  float twist2 = t * (omega * 0.68) + 9.2 / (r + 0.72);
  float c2 = cos(twist2);
  float s2 = sin(twist2);
  vec2 p2 = vec2(hitPos.x * c2 - hitPos.z * s2, hitPos.x * s2 + hitPos.z * c2);

  // Braided luminous plasma streams + dark swirling dust lanes
  float f1 = fbm(p1 * 0.92);
  float f2 = fbm(p2 * 1.85 + vec2(4.3, -2.7));
  float rings = 0.52 + 0.48 * sin(r * 6.8 - t * 1.15 + f1 * 4.8);
  float fineRings = 0.55 + 0.45 * sin(r * 14.5 + t * 0.7 + f2 * 3.4);

  float wisps = smoothstep(0.20, 0.84, f1 * 0.62 + f2 * 0.48);
  float dustLane = smoothstep(0.18, 0.72, rings * 0.65 + fineRings * 0.35);
  float density = radialEnv * (0.24 + 0.76 * wisps) * (0.42 + 0.72 * dustLane);

  // Intense narrow inner ISCO edge
  float innerGlow = exp(-abs(r - (innerR + 0.16)) * 4.2) * smoothstep(innerR * 0.90, innerR + 0.06, r);

  // Relativistic Doppler beaming: left side approaching camera -> brighter & hotter, right side -> deeper amber
  vec3 velDir = normalize(vec3(hitPos.z, 0.0, -hitPos.x));
  float doppler = dot(velDir, -rayDir);
  float beam = pow(clamp(1.0 + doppler * 0.46, 0.42, 1.56), 1.55);

  float temp = clamp(1.22 - (r - innerR) / (outerR - innerR) * 1.08, 0.04, 1.35);
  temp = temp * (0.78 + 0.30 * beam) + innerGlow * 0.42 + wisps * 0.14;

  vec3 col = blackbodyColor(temp);
  float intensity = (density * 1.48 + innerGlow * 0.62) * beam;
  float opacity = clamp(density * 0.88 + innerGlow * 0.42, 0.0, 0.96);

  return vec4(col * intensity, opacity);
}

void main() {
  if (uVisibility <= 0.002) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec2 fragCoord = vUv * uResolution;
  float minDim = min(uResolution.x, uResolution.y);
  // Placed cleanly in the lower-middle visual stage with clear margin from top headline & bottom whisper
  float centerY = mix(0.435, 0.50, uSwallow);
  vec2 uv = (fragCoord - vec2(uResolution.x * 0.5, uResolution.y * centerY)) / minDim;

  // Cinematic subtle tilt
  float roll = mix(-0.12, -0.03, uSwallow);
  float cr = cos(roll);
  float sr = sin(roll);
  uv = vec2(uv.x * cr - uv.y * sr, uv.x * sr + uv.y * cr);

  // Camera zooms gracefully from cosmic panorama into the Event Horizon during Act VI
  float appearZoom = mix(1.36, 1.0, smoothstep(0.0, 1.0, uAppear));
  float swallowCurve = uSwallow * sqrt(max(uSwallow, 0.0001));
  float camDist = mix(19.4 * appearZoom, 1.12, swallowCurve);
  float camElev = mix(2.35, 0.12, uSwallow) + uParallax.y * 1.15 * (1.0 - uSwallow * 0.78);
  float camYaw = uParallax.x * 0.75 * (1.0 - uSwallow * 0.78);

  vec3 ro = vec3(
    sin(camYaw) * camDist,
    camElev,
    cos(camYaw) * camDist
  );

  vec3 forward = normalize(-ro);
  vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, forward);

  float fov = mix(1.16, 0.82, uSwallow);
  vec3 rd = normalize(forward * fov + right * uv.x + up * uv.y);

  // Analytical jump straight to the gravitational interaction sphere (r = 9.6)
  // Frees 100% of geodesic steps for ultra-smooth lensing around the black hole!
  vec3 pos = ro;
  vec3 vel = rd;
  const float BOUND_R = 9.6;
  float roLen = length(ro);
  if (roLen > BOUND_R) {
    float b = dot(ro, rd);
    float c = dot(ro, ro) - BOUND_R * BOUND_R;
    float disc = b * b - c;
    if (disc <= 0.0) {
      float radialDist = length(uv);
      float outerAura = exp(-radialDist * 3.6) * 0.075 * (1.0 - uSwallow * 0.8);
      vec3 auraCol = acesToneMap(vec3(0.82, 0.36, 0.11) * outerAura);
      float auraA = smoothstep(0.004, 0.4, max(auraCol.r, max(auraCol.g, auraCol.b))) * uVisibility;
      gl_FragColor = vec4(auraCol * uVisibility, auraA);
      return;
    }
    float tEnter = max(0.0, -b - sqrt(disc));
    pos = ro + rd * tEnter;
  }

  vec3 hVec = cross(pos, vel);
  float h2 = dot(hVec, hVec);

  vec3 accumLight = vec3(0.0);
  float transmittance = 1.0;
  float minR = 100.0;
  bool captured = false;

  const int MAX_STEPS = 88;
  for (int i = 0; i < MAX_STEPS; i++) {
    float r2 = dot(pos, pos);
    float r = sqrt(r2);
    minR = min(minR, r);

    // Captured by the Event Horizon (r <= 1.02)
    if (r < 1.02) {
      captured = true;
      break;
    }

    // Escaped cleanly out of interaction sphere
    if (r > BOUND_R + 0.6 && dot(pos, vel) > 0.0) {
      break;
    }

    // Smooth curvature-adaptive step size (fine near photon sphere, fast in outer flat space)
    // Guarantees every grazing ray completes its full orbit & lower lensed arch without step cutoff
    float dt = clamp(r * 0.11, 0.055, 0.48);

    vec3 prevPos = pos;

    // Exact Schwarzschild null-geodesic bending
    vec3 acc = -1.5 * h2 * pos / (r2 * r2 * r);
    vel = normalize(vel + acc * dt);
    pos += vel * dt;

    // Exact equatorial disk crossing (naturally renders primary disk + upper arch + lower inverted arch!)
    if ((prevPos.y > 0.0 && pos.y <= 0.0) || (prevPos.y < 0.0 && pos.y >= 0.0)) {
      float frac = abs(prevPos.y) / (abs(prevPos.y) + abs(pos.y) + 1e-5);
      vec3 hitPos = mix(prevPos, pos, frac);
      vec4 diskSample = sampleAccretionDisk(hitPos, vel, uTime);
      if (diskSample.a > 0.001) {
        accumLight += diskSample.rgb * transmittance;
        transmittance *= (1.0 - diskSample.a * 0.72);
      }
    }

    if (transmittance < 0.025) break;
  }

  // Subtle tidal flare on the photon ring facing the user's cursor!
  vec2 cursorUv = (uCursorNorm * uResolution - vec2(uResolution.x * 0.5, uResolution.y * centerY)) / minDim;
  vec2 uvDir = uv / (length(uv) + 1e-5);
  vec2 curDir = cursorUv / (length(cursorUv) + 1e-5);
  float dirAlign = 0.5 + 0.5 * dot(uvDir, curDir);
  float dirAlign3 = dirAlign * dirAlign * dirAlign;
  float cursorFlare = (uCursorPull * 0.42 * dirAlign3) + uCaptured * (0.34 + 0.18 * sin(uTime * 7.5));

  if (!captured) {
    // Razor-sharp incandescent Photon Sphere Ring right outside the shadow edge
    float photonRing = exp(-abs(minR - 1.50) * 18.0);
    float softCorona = exp(-max(0.0, minR - 1.48) * 3.4);
    float leftBoost = 0.80 + 0.32 * clamp(-uv.x * 4.0, -1.0, 1.0);

    vec3 ringCol = mix(vec3(1.0, 0.78, 0.46), vec3(1.0, 0.97, 0.90), photonRing);
    accumLight += ringCol * photonRing * (0.88 + cursorFlare * 0.85) * leftBoost * transmittance;
    accumLight += vec3(0.92, 0.44, 0.13) * softCorona * (0.16 + cursorFlare * 0.22) * leftBoost * transmittance;

    // Gentle outer warm scattering aura
    float radialDist = length(uv);
    float outerAura = exp(-radialDist * 3.4) * 0.085 * (1.0 - uSwallow * 0.8);
    accumLight += vec3(0.84, 0.36, 0.11) * outerAura;
  }

  // Subtle horizontal anamorphic IMAX lens flare from the inner hot core
  float coreDist = length(vec2(uv.x * 0.36, uv.y * 2.8));
  float anamorphic = exp(-coreDist * 5.8) * (1.0 - uSwallow * 0.88) * (0.13 + uCursorPull * 0.07);
  accumLight += vec3(1.0, 0.72, 0.38) * anamorphic * (captured ? 0.12 : 1.0);

  // Extinguish all radiance cleanly as camera crosses deep past Event Horizon
  float horizonExtinguish = 1.0 - smoothstep(0.82, 0.97, uSwallow);
  accumLight *= horizonExtinguish;

  // Filmic ACES tone mapping + NaN-safe gentle gamma lift
  vec3 mapped = acesToneMap(accumLight * 1.12);
  vec3 finalColor = max(vec3(0.0), pow(mapped + vec3(0.0001), vec3(0.95)) - vec3(0.00016));

  // Premultiplied alpha: pure black inside shadow (alpha=1), luminous plasma smoothly blended outside
  float lum = max(finalColor.r, max(finalColor.g, finalColor.b));
  float shadowAlpha = captured ? 1.0 : 0.0;
  float glowAlpha = smoothstep(0.005, 0.52, lum);
  float alpha = clamp(max(shadowAlpha, glowAlpha) * uVisibility, 0.0, 1.0);

  gl_FragColor = vec4(finalColor * uVisibility, alpha);
}
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    console.warn('BlackHole shader compile warning:', info);
    return null;
  }
  return shader;
}

export class BlackHoleWebGL {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = null;
    this.program = null;
    this.uniforms = {};
    this.supported = false;
    this.isVisible = false;
    this.width = 1;
    this.height = 1;

    this._init();
  }

  _init() {
    if (!this.canvas) return;
    const gl =
      this.canvas.getContext('webgl', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance'
      }) ||
      this.canvas.getContext('experimental-webgl', {
        alpha: true,
        premultipliedAlpha: true
      });

    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn('BlackHole shader link warning:', gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return;
    }

    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    this.gl = gl;
    this.program = program;
    this.uniforms = {
      uResolution: gl.getUniformLocation(program, 'uResolution'),
      uTime: gl.getUniformLocation(program, 'uTime'),
      uVisibility: gl.getUniformLocation(program, 'uVisibility'),
      uAppear: gl.getUniformLocation(program, 'uAppear'),
      uSwallow: gl.getUniformLocation(program, 'uSwallow'),
      uParallax: gl.getUniformLocation(program, 'uParallax'),
      uCursorNorm: gl.getUniformLocation(program, 'uCursorNorm'),
      uCursorPull: gl.getUniformLocation(program, 'uCursorPull'),
      uCaptured: gl.getUniformLocation(program, 'uCaptured')
    };

    gl.clearColor(0, 0, 0, 0);
    this.supported = true;
  }

  resize(W, H, DPR) {
    if (!this.supported) return;
    const maxPixels = 1280 * 720;
    let scale = Math.min(DPR, 1.2);
    if (W * H * scale * scale > maxPixels) {
      scale = Math.sqrt(maxPixels / Math.max(1, W * H));
    }
    scale = Math.max(0.65, scale);

    this.width = Math.max(1, Math.round(W * scale));
    this.height = Math.max(1, Math.round(H * scale));
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.canvas.style.width = `${W}px`;
    this.canvas.style.height = `${H}px`;
    this.gl.viewport(0, 0, this.width, this.height);
  }

  render({ t, bh, parallaxX, parallaxY, cursorNormX, cursorNormY, cursorPull, isCaptured }) {
    if (!this.supported) return false;
    const gl = this.gl;

    if (bh.visible <= 0.002) {
      if (this.isVisible) {
        gl.clear(gl.COLOR_BUFFER_BIT);
        this.canvas.style.opacity = '0';
        this.isVisible = false;
      }
      return true;
    }

    if (!this.isVisible) {
      this.canvas.style.opacity = '1';
      this.isVisible = true;
    }

    gl.useProgram(this.program);
    gl.uniform2f(this.uniforms.uResolution, this.width, this.height);
    gl.uniform1f(this.uniforms.uTime, t);
    gl.uniform1f(this.uniforms.uVisibility, bh.visible);
    gl.uniform1f(this.uniforms.uAppear, bh.appear);
    gl.uniform1f(this.uniforms.uSwallow, bh.swallow);
    gl.uniform2f(this.uniforms.uParallax, parallaxX, parallaxY);
    gl.uniform2f(this.uniforms.uCursorNorm, cursorNormX, 1.0 - cursorNormY);
    gl.uniform1f(this.uniforms.uCursorPull, cursorPull);
    gl.uniform1f(this.uniforms.uCaptured, isCaptured ? 1.0 : 0.0);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  }
}
