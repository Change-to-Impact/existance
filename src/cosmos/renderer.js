import { clamp, lerp, smoothstep } from '../utils/math.js';

export function getBlackHoleMetrics(p, W, H) {
  const appear = smoothstep(0.57, 0.72, p);
  const swallow = smoothstep(0.79, 0.895, p);
  const fadeOut = 1 - smoothstep(0.89, 0.925, p);
  const minDim = Math.min(W, H);

  const baseR = minDim * 0.165;
  const maxSwallowR = Math.hypot(W, H) * 0.78;
  const radius = lerp(baseR * appear, maxSwallowR, Math.pow(swallow, 2.0));

  const cx = W * 0.5;
  const cy = H * lerp(0.585, 0.5, swallow);
  const gravityStrength = smoothstep(0.59, 0.70, p) * (1 - smoothstep(0.855, 0.90, p));

  return {
    appear,
    swallow,
    fadeOut,
    visible: appear * fadeOut,
    radius,
    cx,
    cy,
    gravityStrength,
    einsteinR: radius * 1.48
  };
}

export function drawSprite(ctx, sprite, x, y, radius, alpha = 1) {
  if (alpha <= 0.005 || radius <= 0.2) return;
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
}

function applyLensing(x, y, bh) {
  if (bh.visible < 0.01 || bh.radius < 2) return { x, y, stretch: 1, occluded: false };
  const dx = x - bh.cx;
  const dy = y - bh.cy;
  const dist = Math.hypot(dx, dy);

  if (dist < bh.radius * 0.96) {
    return { x, y, stretch: 1, occluded: true };
  }

  const rE = bh.einsteinR;
  const deflect = (rE * rE * 0.42 * bh.visible) / (dist + bh.radius * 0.35);
  const nx = dx / (dist || 1);
  const ny = dy / (dist || 1);
  const stretch = 1 + clamp((rE / (dist + 1)) * 1.4 * bh.visible, 0, 2.8);

  return {
    x: x + nx * deflect,
    y: y + ny * deflect,
    stretch,
    angle: Math.atan2(dy, dx),
    occluded: false
  };
}

export function renderCosmosFrame({
  ctx,
  W,
  H,
  t,
  p,
  bh,
  world,
  sprites,
  pointer,
  dreamMode,
  useWebGLBlackHole = false
}) {
  // Deep obsidian background (subtle cool shift only in Act VII rebirth)
  if (p > 0.935) {
    const dT = smoothstep(0.935, 1.0, p);
    const rBg = Math.round(lerp(2, 5, dT));
    const gBg = Math.round(lerp(2, 9, dT));
    const bBg = Math.round(lerp(4, 11, dT));
    ctx.fillStyle = `rgb(${rBg},${gBg},${bBg})`;
  } else {
    ctx.fillStyle = '#020204';
  }
  ctx.fillRect(0, 0, W, H);

  drawBackgroundStars(ctx, W, H, t, p, bh, world.bgStars);
  drawQuantumVacuum(ctx, W, H, t, p, pointer);
  drawStardust(ctx, W, H, t, p, world.dustParticles, sprites, pointer);
  drawSolarSystems(ctx, W, H, t, p, world.solarSystems, sprites);
  drawGalaxy(ctx, W, H, t, p, bh, world.galaxyStars, sprites);
  if (!useWebGLBlackHole) {
    drawBlackHole(ctx, t, bh, world.diskParticles);
  }
  drawNewDream(ctx, W, H, t, p, world.dreamFilaments, world.dreamBlooms, sprites, dreamMode);
}

function drawBackgroundStars(ctx, W, H, t, p, bh, bgStars) {
  const horizonBlackout = 1 - smoothstep(0.84, 0.895, p);
  const dreamStars = smoothstep(0.94, 0.99, p) * 0.65;
  const globalVis = Math.max(horizonBlackout, dreamStars);
  if (globalVis <= 0.01) return;

  ctx.save();
  for (let i = 0; i < bgStars.length; i++) {
    const s = bgStars[i];
    const birth = smoothstep(s.appearAt, s.appearAt + 0.14, p);
    if (birth <= 0.01 && dreamStars <= 0.01) continue;

    const x = s.nx * W;
    const y = (((s.ny - p * 0.22 * s.z) % 1) + 1) % 1 * H;

    const lensed = applyLensing(x, y, bh);
    if (lensed.occluded) continue;

    const twinkle = 0.68 + 0.32 * Math.sin(t * s.twinkleSpeed + s.phase);
    const alpha = Math.max(birth * horizonBlackout, dreamStars * 0.85) * twinkle * (0.35 + s.z * 0.65);

    ctx.globalAlpha = clamp(alpha, 0, 0.95);
    ctx.fillStyle = dreamStars > horizonBlackout ? '#e5f0ee' : s.color;

    if (lensed.stretch > 1.25) {
      ctx.save();
      ctx.translate(lensed.x, lensed.y);
      ctx.rotate(lensed.angle + Math.PI / 2);
      ctx.beginPath();
      ctx.ellipse(0, 0, s.size * lensed.stretch * 1.4, s.size * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(lensed.x, lensed.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawQuantumVacuum(ctx, W, H, t, p, pointer) {
  const vis = 1 - smoothstep(0.06, 0.16, p);
  if (vis <= 0.01) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const breathe = 0.5 + 0.5 * Math.sin(t * 0.8);
  const r = Math.min(W, H) * (0.28 + breathe * 0.05);
  const grad = ctx.createRadialGradient(W * 0.5, H * 0.5, 0, W * 0.5, H * 0.5, r);
  grad.addColorStop(0, `rgba(235, 222, 198, ${0.032 * vis})`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  if (pointer.active) {
    const pr = 110;
    const pGrad = ctx.createRadialGradient(pointer.curX, pointer.curY, 0, pointer.curX, pointer.curY, pr);
    pGrad.addColorStop(0, `rgba(240, 228, 208, ${0.045 * vis})`);
    pGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pGrad;
    ctx.fillRect(pointer.curX - pr, pointer.curY - pr, pr * 2, pr * 2);
  }
  ctx.restore();
}

function drawStardust(ctx, W, H, t, p, dustParticles, sprites, pointer) {
  const fadeIn = smoothstep(0.09, 0.20, p);
  const fadeOut = 1 - smoothstep(0.36, 0.52, p);
  const vis = fadeIn * fadeOut;
  if (vis <= 0.01) return;

  const condense = smoothstep(0.22, 0.38, p);
  const minDim = Math.min(W, H);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const nebulaGrad = ctx.createRadialGradient(W * 0.46, H * 0.52, 0, W * 0.46, H * 0.52, minDim * 0.55);
  nebulaGrad.addColorStop(0, `rgba(215, 162, 102, ${0.075 * vis})`);
  nebulaGrad.addColorStop(0.5, `rgba(116, 152, 188, ${0.035 * vis})`);
  nebulaGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = nebulaGrad;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < dustParticles.length; i++) {
    const d = dustParticles[i];
    const localAppear = smoothstep(d.appearAt, d.appearAt + 0.1, p);
    if (localAppear <= 0.01) continue;

    const swirlAngle = d.angle + t * 0.06 + condense * 1.15;
    const curRadius = d.radius * minDim * (1 - condense * 0.55);
    let x = W * 0.5 + Math.cos(swirlAngle) * curRadius * 1.18;
    let y = H * 0.52 + Math.sin(swirlAngle) * curRadius * 0.78;

    if (pointer.active) {
      const dx = x - pointer.curX;
      const dy = y - pointer.curY;
      const dist = Math.hypot(dx, dy);
      if (dist < 150 && dist > 1) {
        const push = (1 - dist / 150) * 18;
        x += (dx / dist) * push;
        y += (dy / dist) * push;
      }
    }

    const pulse = 0.65 + 0.35 * Math.sin(t * 1.4 + d.phase);
    const a = vis * localAppear * pulse * 0.62;
    drawSprite(ctx, sprites[d.sprite], x, y, d.glowSize * (0.65 + condense * 0.35), a * 0.55);
    drawSprite(ctx, sprites.alabaster, x, y, d.size * 1.5, a);
  }
  ctx.restore();
}

function drawSolarSystems(ctx, W, H, t, p, solarSystems, sprites) {
  const fadeIn = smoothstep(0.25, 0.35, p);
  const fadeOut = 1 - smoothstep(0.44, 0.55, p);
  const vis = fadeIn * fadeOut;
  if (vis <= 0.01) return;

  const zoomOut = lerp(0.86, 0.35, smoothstep(0.38, 0.55, p));
  const scaleBase = (Math.min(W, H) / 760) * (0.8 + fadeIn * 0.2) * (zoomOut / 0.86);

  ctx.save();
  for (let sIdx = 0; sIdx < solarSystems.length; sIdx++) {
    const sys = solarSystems[sIdx];
    const sx = lerp(W * 0.5, sys.cx * W, 1 - smoothstep(0.42, 0.55, p) * 0.6);
    const sy = lerp(H * 0.52, sys.cy * H, 1 - smoothstep(0.42, 0.55, p) * 0.6);

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(sys.rotAngle);

    ctx.strokeStyle = `rgba(242, 232, 214, ${0.12 * vis})`;
    ctx.lineWidth = 1;
    for (let pIdx = 0; pIdx < sys.planets.length; pIdx++) {
      const pl = sys.planets[pIdx];
      const rx = pl.r * scaleBase;
      const ry = rx * sys.tilt;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const computedPlanets = sys.planets.map((pl) => {
      const a = pl.angle + t * pl.speed;
      const rx = pl.r * scaleBase;
      const ry = rx * sys.tilt;
      return {
        pl,
        px: Math.cos(a) * rx,
        py: Math.sin(a) * ry,
        depth: Math.sin(a)
      };
    });

    const drawPlanet = ({ pl, px, py, depth }) => {
      const r = Math.max(1.8, pl.size * scaleBase * (0.9 + depth * 0.14));

      if (pl.hasRing) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.22);
        ctx.strokeStyle = `rgba(235, 210, 168, ${0.42 * vis})`;
        ctx.lineWidth = Math.max(1.2, r * 0.28);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 2.15, r * 0.62, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const lightAngle = Math.atan2(-py, -px);
      const grad = ctx.createRadialGradient(
        px + Math.cos(lightAngle) * r * 0.35,
        py + Math.sin(lightAngle) * r * 0.35,
        r * 0.1,
        px,
        py,
        r
      );
      grad.addColorStop(0, pl.color);
      grad.addColorStop(0.65, '#3b3733');
      grad.addColorStop(1, '#09090b');

      ctx.globalAlpha = vis;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();

      if (pl.hasRing) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.22);
        ctx.strokeStyle = `rgba(242, 222, 184, ${0.65 * vis})`;
        ctx.lineWidth = Math.max(1.2, r * 0.28);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 2.15, r * 0.62, 0, 0, Math.PI);
        ctx.stroke();
        ctx.restore();
      }

      if (pl.moon) {
        const ma = t * pl.moon.speed;
        const mx = px + Math.cos(ma) * pl.moon.r * scaleBase;
        const my = py + Math.sin(ma) * pl.moon.r * scaleBase * 0.5;
        ctx.fillStyle = `rgba(232, 228, 220, ${0.8 * vis})`;
        ctx.beginPath();
        ctx.arc(mx, my, Math.max(1, 1.5 * scaleBase), 0, Math.PI * 2);
        ctx.fill();
      }
    };

    computedPlanets.filter((d) => d.depth < 0).forEach(drawPlanet);

    const sunR = sys.sunRadius * scaleBase * (1 + 0.04 * Math.sin(t * 2.4 + sIdx));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawSprite(ctx, sprites[sys.sunSprite], 0, 0, sunR * 5.2, vis * 0.62);
    drawSprite(ctx, sprites[sys.sunSprite], 0, 0, sunR * 2.3, vis * 0.92);
    drawSprite(ctx, sprites.alabaster, 0, 0, sunR * 1.05, vis);
    ctx.restore();

    computedPlanets.filter((d) => d.depth >= 0).forEach(drawPlanet);

    ctx.restore();
  }
  ctx.restore();
}

function drawGalaxy(ctx, W, H, t, p, bh, galaxyStars, sprites) {
  const fadeIn = smoothstep(0.41, 0.52, p);
  const fadeOut = 1 - smoothstep(0.76, 0.87, p);
  const vis = fadeIn * fadeOut;
  if (vis <= 0.01) return;

  const tidalPull = smoothstep(0.58, 0.82, p);
  const minDim = Math.min(W, H);
  const galaxyRadius = minDim * lerp(0.44, 0.34, tidalPull);
  const tiltY = lerp(0.56, 0.44, tidalPull);
  const tiltRot = lerp(-0.24, -0.1, tidalPull);

  const cx = lerp(W * 0.5, bh.cx, tidalPull);
  const cy = lerp(H * 0.52, bh.cy, tidalPull);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const coreVis = vis * (1 - smoothstep(0.59, 0.70, p));
  if (coreVis > 0.01) {
    drawSprite(ctx, sprites.warmGold, cx, cy, galaxyRadius * 0.52, coreVis * 0.48);
    drawSprite(ctx, sprites.alabaster, cx, cy, galaxyRadius * 0.18, coreVis * 0.55);
  }

  const cosR = Math.cos(tiltRot);
  const sinR = Math.sin(tiltRot);

  for (let i = 0; i < galaxyStars.length; i++) {
    const s = galaxyStars[i];
    const localInfall = clamp((tidalPull - s.infallDelay * 0.45) * s.infallSpeed * 1.45, 0, 1.2);
    const easedInfall = localInfall * localInfall;
    const r = s.rNorm * galaxyRadius * Math.max(0, 1 - easedInfall * 0.96);

    if (bh.visible > 0.2 && r < bh.radius * 0.98) continue;

    const ang = s.theta + t * s.angularSpeed + easedInfall * 4.2;
    const lx = Math.cos(ang) * r;
    const ly = Math.sin(ang) * r * tiltY + s.zOff * galaxyRadius * (1 - tidalPull * 0.7);

    const sx = cx + lx * cosR - ly * sinR;
    const sy = cy + lx * sinR + ly * cosR;

    const starAlpha = vis * s.brightness * (1 - clamp((easedInfall - 0.85) * 4, 0, 1));
    if (starAlpha <= 0.01) continue;

    if (easedInfall > 0.28 && bh.visible > 0.15) {
      const dx = cx - sx;
      const dy = cy - sy;
      const streakLen = Math.min(34, easedInfall * 22 * (1 + 1 / (r * 0.02 + 0.5)));
      const dist = Math.hypot(dx, dy) || 1;
      ctx.globalAlpha = clamp(starAlpha * 0.85, 0, 1);
      ctx.strokeStyle = easedInfall > 0.65 ? '#ffdca6' : '#f2e8d8';
      ctx.lineWidth = Math.max(0.8, s.size * 0.75);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (dx / dist) * streakLen, sy + (dy / dist) * streakLen);
      ctx.stroke();
    } else {
      drawSprite(ctx, sprites[s.sprite], sx, sy, s.size * 3.4, starAlpha * 0.78);
    }
  }
  ctx.restore();
}

function drawBlackHole(ctx, t, bh, diskParticles) {
  if (bh.visible <= 0.01 || bh.radius < 2) return;

  const { cx, cy, radius: R, visible: vis, swallow } = bh;
  const diskTilt = 0.24;
  const diskRot = -0.11;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(diskRot);

  // Outer warm gravitational aura
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const auraR = R * 4.4;
  const auraGrad = ctx.createRadialGradient(0, 0, R * 0.9, 0, 0, auraR);
  auraGrad.addColorStop(0, `rgba(246, 178, 96, ${0.32 * vis * (1 - swallow * 0.6)})`);
  auraGrad.addColorStop(0.28, `rgba(196, 94, 34, ${0.14 * vis * (1 - swallow * 0.6)})`);
  auraGrad.addColorStop(0.65, `rgba(92, 32, 12, ${0.04 * vis})`);
  auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.arc(0, 0, auraR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const getDiskStroke = (heat, doppler, alphaScale) => {
    const boost = clamp(0.55 + doppler * 0.85, 0.28, 1.5);
    const rCol = Math.round(lerp(182, 255, clamp(heat * boost, 0, 1)));
    const gCol = Math.round(lerp(66, 242, clamp(Math.pow(heat, 1.2) * boost, 0, 1)));
    const bCol = Math.round(lerp(22, 210, clamp(Math.pow(heat, 2.3) * boost, 0, 1)));
    const a = clamp(alphaScale * boost * vis, 0, 0.95);
    return `rgba(${rCol},${gCol},${bCol},${a})`;
  };

  // Seamless parametric back-disk Einstein lensing (arches cleanly over/under shadow)
  const mapLensedBack = (angle, r, isUpper) => {
    const s = Math.sin(angle);
    const c = Math.cos(angle);
    const absBack = -s;
    const polarLift = isUpper
      ? R * 1.08 + (r - R) * 0.56
      : R * 1.03 + (r - R) * 0.36;
    return {
      x: c * r,
      y: (isUpper ? -1 : 1) * Math.pow(absBack, 0.82) * polarLift,
      absBack
    };
  };

  // Gravitationally Lensed Back-Disk Arches
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < diskParticles.length; i++) {
    const dp = diskParticles[i];
    const a = (dp.angle + t * dp.speed) % (Math.PI * 2);
    if (Math.sin(a) >= 0) continue;

    const r = dp.rRatio * R;
    const a2 = Math.min(Math.PI * 2 - 0.001, a + dp.arcLen * 0.85);
    const doppler = (1 - Math.cos(a)) * 0.5;

    const u1 = mapLensedBack(a, r, true);
    const u2 = mapLensedBack(a2, r, true);
    ctx.strokeStyle = getDiskStroke(dp.heat, doppler, 0.38 * (0.25 + u1.absBack * 0.75));
    ctx.lineWidth = Math.max(0.85, dp.thickness * (R / 88) * 1.12);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(u1.x, u1.y);
    ctx.lineTo(u2.x, u2.y);
    ctx.stroke();

    const l1 = mapLensedBack(a, r, false);
    const l2 = mapLensedBack(a2, r, false);
    ctx.strokeStyle = getDiskStroke(dp.heat * 0.86, doppler, 0.24 * (0.2 + l1.absBack * 0.8));
    ctx.lineWidth = Math.max(0.65, dp.thickness * (R / 88) * 0.88);
    ctx.beginPath();
    ctx.moveTo(l1.x, l1.y);
    ctx.lineTo(l2.x, l2.y);
    ctx.stroke();
  }
  ctx.restore();

  // Continuous Lensed Halo Glow
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const haloGrad = ctx.createRadialGradient(-R * 0.16, 0, R * 0.92, 0, 0, R * 1.72);
  haloGrad.addColorStop(0, 'rgba(0,0,0,0)');
  haloGrad.addColorStop(0.14, `rgba(255, 232, 192, ${0.46 * vis})`);
  haloGrad.addColorStop(0.36, `rgba(232, 134, 52, ${0.24 * vis})`);
  haloGrad.addColorStop(0.72, `rgba(148, 52, 16, ${0.08 * vis})`);
  haloGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = haloGrad;
  ctx.beginPath();
  ctx.arc(0, 0, R * 1.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Pitch-Black Schwarzschild Event Horizon Shadow
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();

  // Razor-Thin Incandescent Photon Ring
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const photonGrad = ctx.createLinearGradient(-R, 0, R, 0);
  photonGrad.addColorStop(0, `rgba(255, 250, 238, ${0.95 * vis})`);
  photonGrad.addColorStop(0.5, `rgba(246, 206, 146, ${0.72 * vis})`);
  photonGrad.addColorStop(1, `rgba(218, 122, 52, ${0.46 * vis})`);
  ctx.strokeStyle = photonGrad;
  ctx.lineWidth = Math.max(1.4, R * 0.026);
  ctx.beginPath();
  ctx.arc(0, 0, R * 1.018, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = `rgba(255, 246, 224, ${0.32 * vis})`;
  ctx.lineWidth = Math.max(0.8, R * 0.01);
  ctx.beginPath();
  ctx.arc(0, 0, R * 1.06, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Front Accretion Disk sweeping across the Shadow
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const frontGrad = ctx.createLinearGradient(-R * 3.4, 0, R * 3.4, 0);
  frontGrad.addColorStop(0, 'rgba(130,42,14,0)');
  frontGrad.addColorStop(0.24, `rgba(235, 142, 58, ${0.34 * vis})`);
  frontGrad.addColorStop(0.38, `rgba(255, 244, 218, ${0.72 * vis})`);
  frontGrad.addColorStop(0.5, `rgba(255, 228, 178, ${0.55 * vis})`);
  frontGrad.addColorStop(0.68, `rgba(212, 108, 38, ${0.3 * vis})`);
  frontGrad.addColorStop(1, 'rgba(100,28,10,0)');

  ctx.fillStyle = frontGrad;
  ctx.beginPath();
  ctx.ellipse(0, R * 0.06, R * 3.25, R * 0.23, 0, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < diskParticles.length; i++) {
    const dp = diskParticles[i];
    const a = (dp.angle + t * dp.speed) % (Math.PI * 2);
    if (Math.sin(a) < 0) continue;

    const r = dp.rRatio * R;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r * diskTilt + dp.yJitter * R;
    const doppler = (1 - Math.cos(a)) * 0.5;
    const x2 = Math.cos(a + dp.arcLen) * r;
    const y2 = Math.sin(a + dp.arcLen) * r * diskTilt + dp.yJitter * R;

    ctx.strokeStyle = getDiskStroke(dp.heat, doppler, 0.56);
    ctx.lineWidth = Math.max(0.9, dp.thickness * (R / 86));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}

function drawNewDream(ctx, W, H, t, p, dreamFilaments, dreamBlooms, sprites, dreamMode) {
  const vis = dreamMode ? 1 : smoothstep(0.928, 0.988, p);
  if (vis <= 0.005) return;

  const cx = W * 0.5;
  const cy = H * (dreamMode ? 0.5 : 0.44);
  const minDim = Math.min(W, H);
  const breathe = 1 + 0.06 * Math.sin(t * 1.15);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const baseR = minDim * (0.28 + vis * 0.24) * breathe;
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, baseR);
  grad.addColorStop(0, `rgba(255, 253, 248, ${0.28 * vis})`);
  grad.addColorStop(0.24, `rgba(222, 240, 236, ${0.14 * vis})`);
  grad.addColorStop(0.55, `rgba(236, 214, 174, ${0.06 * vis})`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < dreamFilaments.length; i++) {
    const f = dreamFilaments[i];
    const a = f.angle + Math.sin(t * 0.35 + f.phase) * 0.14 + t * 0.04;
    const len = f.length * minDim * vis * (0.85 + 0.18 * Math.sin(t * f.speed + f.phase));

    const x1 = cx + Math.cos(a) * 14;
    const y1 = cy + Math.sin(a) * 14;
    const ctrlA = a + 0.25 * Math.sin(t * 0.6 + f.phase);
    const cpx = cx + Math.cos(ctrlA) * len * 0.58;
    const cpy = cy + Math.sin(ctrlA) * len * 0.58;
    const x2 = cx + Math.cos(a + 0.12) * len;
    const y2 = cy + Math.sin(a + 0.12) * len;

    const fGrad = ctx.createLinearGradient(x1, y1, x2, y2);
    fGrad.addColorStop(0, `rgba(255, 253, 246, ${0.36 * vis})`);
    fGrad.addColorStop(
      0.55,
      f.hueShift > 0.5
        ? `rgba(206, 234, 230, ${0.16 * vis})`
        : `rgba(244, 224, 186, ${0.16 * vis})`
    );
    fGrad.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.strokeStyle = fGrad;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cpx, cpy, x2, y2);
    ctx.stroke();

    drawSprite(ctx, f.hueShift > 0.5 ? sprites.dawnPearl : sprites.champagne, x2, y2, 4.5 * vis, 0.55 * vis);
  }

  for (let rIdx = 0; rIdx < 3; rIdx++) {
    const phase = (t * 0.22 + rIdx / 3) % 1;
    const ringR = phase * minDim * 0.36 * vis;
    const ringAlpha = Math.sin(phase * Math.PI) * 0.22 * vis;
    ctx.strokeStyle = `rgba(232, 242, 240, ${ringAlpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawSprite(ctx, sprites.dawnPearl, cx, cy, 42 * vis * breathe, 0.72 * vis);
  drawSprite(ctx, sprites.alabaster, cx, cy, 16 * vis * breathe, 0.96 * vis);

  for (let bIdx = dreamBlooms.length - 1; bIdx >= 0; bIdx--) {
    const b = dreamBlooms[bIdx];
    const lifeFrac = b.age / b.maxAge;
    if (lifeFrac >= 1) {
      dreamBlooms.splice(bIdx, 1);
      continue;
    }
    const alpha = Math.sin(clamp(lifeFrac, 0, 1) * Math.PI) * vis;

    ctx.strokeStyle = `rgba(234, 244, 240, ${alpha * 0.32})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    drawSprite(ctx, sprites.champagne, b.x, b.y, (28 + b.age * 6) * (1 - lifeFrac * 0.5), alpha * 0.65);

    for (let j = 0; j < b.particles.length; j++) {
      const bp = b.particles[j];
      const px = b.x + Math.cos(bp.angle) * bp.dist;
      const py = b.y + Math.sin(bp.angle) * bp.dist;
      drawSprite(ctx, sprites[bp.sprite], px, py, bp.size * 3.8, alpha * 0.85);
    }
  }

  ctx.restore();
}
