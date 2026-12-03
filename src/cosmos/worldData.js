import { clamp, createSeededRandom } from '../utils/math.js';

/**
 * Generates deterministic cosmic entities for all seven acts.
 */
export function createWorldData() {
  const rand = createSeededRandom(42197);

  // Deep Background Stars (subject to Einstein-ring gravitational lensing)
  const bgStars = [];
  for (let i = 0; i < 520; i++) {
    const tint = rand();
    bgStars.push({
      nx: rand(),
      ny: rand(),
      z: 0.2 + rand() * 0.8,
      size: 0.6 + Math.pow(rand(), 2.4) * 2.1,
      phase: rand() * Math.PI * 2,
      twinkleSpeed: 0.5 + rand() * 1.8,
      appearAt: 0.04 + rand() * 0.24,
      color: tint < 0.55 ? '#f5f0e6' : tint < 0.82 ? '#bfd7ee' : '#efd2a2'
    });
  }

  // Stardust Clouds (Act II -> condenses into newborn suns)
  const dustParticles = [];
  for (let i = 0; i < 340; i++) {
    dustParticles.push({
      angle: rand() * Math.PI * 2,
      radius: 0.08 + Math.pow(rand(), 0.7) * 0.58,
      size: 1.0 + rand() * 3.4,
      glowSize: 8 + rand() * 24,
      sprite: rand() < 0.5 ? 'warmGold' : rand() < 0.8 ? 'iceBlue' : 'alabaster',
      phase: rand() * Math.PI * 2,
      appearAt: 0.09 + rand() * 0.14
    });
  }

  // Planetary Systems (Act III)
  const solarSystems = [
    {
      cx: 0.5, cy: 0.52,
      sunRadius: 22,
      sunSprite: 'warmGold',
      tilt: 0.42,
      rotAngle: -0.18,
      planets: [
        { r: 58, size: 3.2, speed: 0.85, angle: 0.6, color: '#d4b896', hasRing: false },
        { r: 98, size: 4.8, speed: 0.54, angle: 2.4, color: '#9ab7cc', hasRing: false, moon: { r: 11, speed: 3.1 } },
        { r: 152, size: 7.4, speed: 0.34, angle: 4.1, color: '#d9a46c', hasRing: true },
        { r: 215, size: 4.2, speed: 0.21, angle: 1.2, color: '#c4cdd6', hasRing: false }
      ]
    },
    {
      cx: 0.22, cy: 0.36,
      sunRadius: 11,
      sunSprite: 'iceBlue',
      tilt: 0.52,
      rotAngle: 0.34,
      planets: [
        { r: 34, size: 2.3, speed: 1.05, angle: 1.1, color: '#c8d8e6', hasRing: false },
        { r: 62, size: 3.5, speed: 0.62, angle: 3.9, color: '#e2c59c', hasRing: true }
      ]
    },
    {
      cx: 0.80, cy: 0.64,
      sunRadius: 13,
      sunSprite: 'ember',
      tilt: 0.38,
      rotAngle: -0.45,
      planets: [
        { r: 40, size: 2.6, speed: 0.92, angle: 5.0, color: '#e0b384', hasRing: false },
        { r: 74, size: 4.4, speed: 0.48, angle: 2.0, color: '#a8bac8', hasRing: false }
      ]
    }
  ];

  // Logarithmic Spiral Galaxy Stars (Act IV -> spaghettified into Black Hole)
  const galaxyStars = [];
  const ARMS = 3;
  for (let i = 0; i < 1100; i++) {
    const arm = i % ARMS;
    const rNorm = Math.pow(rand(), 1.38);
    const baseAngle = (arm / ARMS) * Math.PI * 2;
    const spiralTwist = rNorm * 4.4;
    const scatter = (rand() - 0.5) * (0.45 + rNorm * 0.95);
    const theta = baseAngle + spiralTwist + scatter;
    const zOff = (rand() - 0.5) * 0.08 * (1 - rNorm * 0.6);

    const isCore = rNorm < 0.2;
    const colRand = rand();
    let sprite = 'alabaster';
    if (isCore || colRand < 0.42) sprite = 'warmGold';
    else if (colRand < 0.72) sprite = 'iceBlue';
    else if (colRand < 0.84) sprite = 'ember';

    galaxyStars.push({
      rNorm,
      theta,
      zOff,
      angularSpeed: 0.08 + 0.32 / (0.28 + rNorm),
      size: isCore ? 1.4 + rand() * 2.4 : 0.8 + Math.pow(rand(), 2) * 2.6,
      sprite,
      infallDelay: rand() * 0.65,
      infallSpeed: 0.7 + rand() * 0.9,
      brightness: 0.35 + rand() * 0.65
    });
  }

  // Relativistic Accretion Disk Plasma Filaments (Act V & VI)
  const diskParticles = [];
  for (let i = 0; i < 460; i++) {
    const rRatio = 1.12 + Math.pow(rand(), 1.65) * 2.85;
    diskParticles.push({
      rRatio,
      angle: rand() * Math.PI * 2,
      speed: 1.85 / Math.pow(rRatio, 1.25),
      arcLen: 0.14 + rand() * 0.34,
      thickness: 0.8 + (1 / rRatio) * 3.2 + rand() * 1.4,
      yJitter: (rand() - 0.5) * 0.12,
      heat: clamp(1.3 - (rRatio - 1.1) / 2.6 + (rand() - 0.5) * 0.25, 0, 1)
    });
  }

  // Beyond-Horizon White-Seed Filaments (Act VII)
  const dreamFilaments = [];
  for (let i = 0; i < 64; i++) {
    dreamFilaments.push({
      angle: (i / 64) * Math.PI * 2 + (rand() - 0.5) * 0.12,
      length: 0.12 + rand() * 0.34,
      speed: 0.15 + rand() * 0.35,
      phase: rand() * Math.PI * 2,
      hueShift: rand()
    });
  }

  return {
    bgStars,
    dustParticles,
    solarSystems,
    galaxyStars,
    diskParticles,
    dreamFilaments,
    dreamBlooms: [],
    bleedParticles: []
  };
}

export function spawnDreamBloom(world, x, y, onChime) {
  const count = 18 + Math.floor(Math.random() * 14);
  const particles = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
    const speed = 18 + Math.random() * 88;
    particles.push({
      angle: a,
      speed,
      dist: 0,
      size: 1.2 + Math.random() * 2.8,
      sprite: Math.random() < 0.55 ? 'dawnPearl' : 'champagne',
      orbitSpeed: (Math.random() - 0.5) * 0.55
    });
  }
  world.dreamBlooms.push({
    x,
    y,
    age: 0,
    maxAge: 7.5 + Math.random() * 4,
    ringRadius: 0,
    particles
  });
  if (world.dreamBlooms.length > 26) world.dreamBlooms.shift();
  if (onChime) onChime();
}
