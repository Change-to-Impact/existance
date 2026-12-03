import { clamp, lerp, smoothstep, ROMAN_NUMERALS } from './utils/math.js';
import { CosmicAudio } from './audio/cosmicAudio.js';
import { createSpriteCache } from './cosmos/sprites.js';
import { createWorldData, spawnDreamBloom } from './cosmos/worldData.js';
import { getBlackHoleMetrics, renderCosmosFrame } from './cosmos/renderer.js';
import { BlackHoleWebGL } from './cosmos/blackHoleWebGL.js';
import { updateAndDrawGravityCursor } from './interaction/gravityCursor.js';

const canvas = document.getElementById('cosmos-canvas');
const ctx = canvas.getContext('2d', { alpha: false });

const blackholeCanvas = document.getElementById('blackhole-canvas');
const blackHoleGL = new BlackHoleWebGL(blackholeCanvas);

const cursorCanvas = document.getElementById('cursor-canvas');
const cursorCtx = cursorCanvas.getContext('2d', { alpha: true });

const cycleIndicator = document.getElementById('cycle-indicator');
const phaseIndicator = document.getElementById('phase-indicator');
const gravityTelemetry = document.getElementById('gravity-telemetry');
const soundToggle = document.getElementById('sound-toggle');
const soundLabel = document.getElementById('sound-label');
const scrollCue = document.getElementById('scroll-cue');
const gravityWhisper = document.getElementById('gravity-whisper');
const horizonSecondThought = document.getElementById('horizon-second-thought');
const progressLine = document.getElementById('progress-line');
const railItems = Array.from(document.querySelectorAll('.rail-item'));
const chapters = Array.from(document.querySelectorAll('.chapter-card')).map((el) => ({
  el,
  start: parseFloat(el.dataset.start),
  peak: parseFloat(el.dataset.peak),
  end: parseFloat(el.dataset.end)
}));

const enterDreamBtn = document.getElementById('enter-dream-btn');
const exitDreamBtn = document.getElementById('exit-dream-btn');
const restartCycleBtn = document.getElementById('restart-cycle-btn');
const dreamModeBar = document.getElementById('dream-mode-bar');

const PHASE_NAMES = [
  { max: 0.12, label: 'I · Das Nichts', idx: 0 },
  { max: 0.28, label: 'II · Sternenstaub', idx: 1 },
  { max: 0.45, label: 'III · Sonnen & Welten', idx: 2 },
  { max: 0.62, label: 'IV · Die Galaxie', idx: 3 },
  { max: 0.83, label: 'V · Das Schwarze Loch', idx: 4 },
  { max: 0.935, label: 'VI · Ereignishorizont', idx: 5 },
  { max: 1.01, label: 'VII · Neuer Traum', idx: 6 }
];

let W = window.innerWidth;
let H = window.innerHeight;
let DPR = Math.min(window.devicePixelRatio || 1, 2);

function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  cursorCanvas.width = Math.round(W * DPR);
  cursorCanvas.height = Math.round(H * DPR);
  cursorCanvas.style.width = `${W}px`;
  cursorCanvas.style.height = `${H}px`;
  cursorCtx.setTransform(DPR, 0, 0, DPR, 0, 0);

  blackHoleGL.resize(W, H, DPR);
}
resize();
window.addEventListener('resize', resize);

const sprites = createSpriteCache();
const world = createWorldData();
const audio = new CosmicAudio();

const isFinePointer = window.matchMedia('(pointer: fine)').matches;
if (isFinePointer) {
  document.body.classList.add('custom-cursor-active');
}

const pointer = {
  rawX: W * 0.5,
  rawY: H * 0.5,
  curX: W * 0.5,
  curY: H * 0.5,
  active: false,
  overUI: false,
  pull: 0,
  isCaptured: false,
  captureAngle: 0,
  releaseFlash: 0,
  isTouching: false
};

let parallaxX = 0;
let parallaxY = 0;
let targetProgress = 0;
let smoothProgress = 0;
let cycleCount = 1;
let dreamMode = false;

function updateTargetScroll() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  targetProgress = clamp(window.scrollY / maxScroll, 0, 1);
}
window.addEventListener('scroll', updateTargetScroll, { passive: true });
updateTargetScroll();

function isInteractiveTarget(target) {
  if (!target || !target.closest) return false;
  return Boolean(
    target.closest('button, a, #hud-header .hud-controls, #phase-rail, #dream-mode-bar, .rebirth-actions')
  );
}

window.addEventListener('pointermove', (e) => {
  pointer.rawX = e.clientX;
  pointer.rawY = e.clientY;
  pointer.active = true;
  pointer.overUI = isInteractiveTarget(e.target);

  if ((smoothProgress > 0.935 || dreamMode) && Math.random() < 0.28 && !pointer.overUI) {
    world.bleedParticles.push({
      x: e.clientX + (Math.random() - 0.5) * 10,
      y: e.clientY + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * 18,
      vy: (Math.random() - 0.5) * 18,
      life: 1,
      decay: 0.45 + Math.random() * 0.4,
      size: 1.2 + Math.random() * 2.2,
      mode: 'dream'
    });
  }
}, { passive: true });

window.addEventListener('pointerdown', (e) => {
  pointer.rawX = e.clientX;
  pointer.rawY = e.clientY;
  pointer.active = true;
  pointer.isTouching = e.pointerType === 'touch';
  pointer.overUI = isInteractiveTarget(e.target);

  if ((smoothProgress > 0.92 || dreamMode) && !pointer.overUI) {
    spawnDreamBloom(world, e.clientX, e.clientY, () => {
      audio.playChime(1 - clamp(e.clientY / H, 0, 1));
    });
  }
}, { passive: true });

window.addEventListener('pointerup', () => {
  pointer.isTouching = false;
}, { passive: true });

window.addEventListener('pointerleave', () => {
  pointer.active = false;
  pointer.isCaptured = false;
});

function toggleSound() {
  const on = audio.toggle();
  soundToggle.setAttribute('aria-pressed', String(on));
  soundLabel.textContent = on ? 'Klang an' : 'Klang';
  if (on) audio.playChime(0.45);
}
soundToggle.addEventListener('click', toggleSound);

window.addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') {
    toggleSound();
  } else if (e.key === 'Escape' && dreamMode) {
    setDreamMode(false);
  }
});

railItems.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (dreamMode) setDreamMode(false);
    const target = parseFloat(btn.dataset.target);
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: target * maxScroll, behavior: 'smooth' });
  });
});

function setDreamMode(active) {
  dreamMode = active;
  dreamModeBar.classList.toggle('active', active);
  if (active) {
    spawnDreamBloom(world, W * 0.5, H * 0.48, () => audio.playChime(0.62));
  }
}

enterDreamBtn.addEventListener('click', () => setDreamMode(true));
exitDreamBtn.addEventListener('click', () => setDreamMode(false));

restartCycleBtn.addEventListener('click', () => {
  setDreamMode(false);
  cycleCount++;
  const roman = ROMAN_NUMERALS[(cycleCount - 1) % ROMAN_NUMERALS.length] || String(cycleCount);
  cycleIndicator.textContent = `Zyklus ${roman}`;
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

function updateStoryUI(p) {
  progressLine.style.width = `${(p * 100).toFixed(2)}%`;
  scrollCue.style.opacity = String(clamp(1 - p * 18, 0, 1));

  let activePhase = PHASE_NAMES[0];
  for (let i = 0; i < PHASE_NAMES.length; i++) {
    if (p <= PHASE_NAMES[i].max) {
      activePhase = PHASE_NAMES[i];
      break;
    }
  }
  if (phaseIndicator.textContent !== activePhase.label) {
    phaseIndicator.textContent = activePhase.label;
  }
  railItems.forEach((btn, idx) => {
    btn.classList.toggle('active', idx === activePhase.idx);
  });

  for (let i = 0; i < chapters.length; i++) {
    const ch = chapters[i];
    let opacity = 0;
    if (!dreamMode) {
      if (p >= ch.start && p <= ch.end) {
        opacity = p <= ch.peak
          ? smoothstep(ch.start, ch.peak, p)
          : 1 - smoothstep(ch.peak, ch.end, p);
      }
      if (i === chapters.length - 1 && p >= ch.peak) opacity = 1;
      if (i === 0 && p <= ch.peak) opacity = 1;
    }

    ch.el.style.opacity = opacity.toFixed(3);
    const yShift = (1 - opacity) * 18 * (p > ch.peak ? -1 : 1);
    ch.el.style.transform = `translate3d(0, ${yShift.toFixed(1)}px, 0)`;
    ch.el.classList.toggle('interactive-ready', i === chapters.length - 1 && opacity > 0.6 && !dreamMode);
  }

  const secondThoughtVis = smoothstep(0.888, 0.912, p) * (1 - smoothstep(0.922, 0.94, p));
  horizonSecondThought.style.opacity = secondThoughtVis.toFixed(2);
}

let lastTime = performance.now();
let elapsed = 0;

function tick(now) {
  const dt = clamp((now - lastTime) / 1000, 0, 0.05);
  lastTime = now;
  elapsed += dt;

  const smoothFactor = 1 - Math.exp(-7.5 * dt);
  smoothProgress = lerp(smoothProgress, targetProgress, smoothFactor);
  if (Math.abs(targetProgress - smoothProgress) < 0.0001) {
    smoothProgress = targetProgress;
  }

  // Smooth 3D camera parallax following pointer position for immense spatial depth
  const targetPX = pointer.active ? (pointer.rawX / Math.max(1, W) - 0.5) * 2 : 0;
  const targetPY = pointer.active ? (pointer.rawY / Math.max(1, H) - 0.5) * 2 : 0;
  const pFactor = 1 - Math.exp(-3.2 * dt);
  parallaxX = lerp(parallaxX, targetPX, pFactor);
  parallaxY = lerp(parallaxY, targetPY, pFactor);

  for (let i = 0; i < world.dreamBlooms.length; i++) {
    const b = world.dreamBlooms[i];
    b.age += dt;
    b.ringRadius += dt * 44;
    for (let j = 0; j < b.particles.length; j++) {
      const bp = b.particles[j];
      bp.dist += bp.speed * dt * Math.exp(-b.age * 0.42);
      bp.angle += bp.orbitSpeed * dt;
    }
  }

  const effectiveP = dreamMode ? 1.0 : smoothProgress;
  const bh = getBlackHoleMetrics(effectiveP, W, H);

  // Layer 1: Background stars, stardust, solar systems, spiral galaxy, Act VII rebirth
  renderCosmosFrame({
    ctx,
    W,
    H,
    t: elapsed,
    p: effectiveP,
    bh,
    world,
    sprites,
    pointer,
    dreamMode,
    useWebGLBlackHole: blackHoleGL.supported
  });

  // Layer 2: True GPU-raymarched Schwarzschild Black Hole
  if (blackHoleGL.supported) {
    blackHoleGL.render({
      t: elapsed,
      bh,
      parallaxX,
      parallaxY,
      cursorNormX: pointer.curX / Math.max(1, W),
      cursorNormY: pointer.curY / Math.max(1, H),
      cursorPull: pointer.pull,
      isCaptured: pointer.isCaptured
    });
  }

  // Layer 3: Foreground gravitational cursor, tension tether & light-matter bleed sparks
  cursorCtx.clearRect(0, 0, W, H);
  updateAndDrawGravityCursor({
    ctx: cursorCtx,
    W,
    H,
    dt,
    bh,
    pointer,
    bleedParticles: world.bleedParticles,
    sprites,
    isFinePointer,
    dreamMode,
    smoothProgress: effectiveP,
    telemetryEl: gravityTelemetry,
    whisperEl: gravityWhisper
  });

  updateStoryUI(effectiveP);
  audio.update(effectiveP, pointer.pull, pointer.isCaptured);

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
