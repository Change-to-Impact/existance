import { clamp, lerp } from '../utils/math.js';
import { drawSprite } from '../cosmos/renderer.js';

/**
 * Simulates gravitational cursor attraction, Lense-Thirring frame-dragging swirl,
 * Event Horizon capture/escape hysteresis, and light-matter shedding into the singularity.
 */
export function updateAndDrawGravityCursor({
  ctx,
  W,
  H,
  dt,
  bh,
  pointer,
  bleedParticles,
  sprites,
  isFinePointer,
  dreamMode,
  smoothProgress,
  telemetryEl,
  whisperEl
}) {
  const gravActive = bh.gravityStrength > 0.04 && !pointer.overUI && !dreamMode;
  const influenceRadius = Math.min(W, H) * 0.62;
  const horizonR = Math.max(24, bh.radius);

  let targetX = pointer.rawX;
  let targetY = pointer.rawY;
  let pull = 0;

  if (pointer.active && gravActive) {
    const dx = bh.cx - pointer.rawX;
    const dy = bh.cy - pointer.rawY;
    const dist = Math.hypot(dx, dy);

    if (!pointer.isCaptured && dist < horizonR * 1.18) {
      pointer.isCaptured = true;
      pointer.captureAngle = Math.atan2(pointer.curY - bh.cy, pointer.curX - bh.cx);
    } else if (pointer.isCaptured && dist > horizonR * 2.15) {
      pointer.isCaptured = false;
      pointer.releaseFlash = 1.0;
    }

    if (pointer.isCaptured) {
      pull = 1.0;
      pointer.captureAngle += dt * 3.2;
      const orbitR = horizonR * 1.05;
      targetX = bh.cx + Math.cos(pointer.captureAngle) * orbitR;
      targetY = bh.cy + Math.sin(pointer.captureAngle) * orbitR * 0.94;
    } else if (dist < influenceRadius) {
      const prox = clamp(1 - (dist - horizonR) / Math.max(1, influenceRadius - horizonR), 0, 1);
      pull = Math.pow(prox, 1.65) * bh.gravityStrength;

      const pullStrength = pull * 0.86;
      const nx = dx / (dist || 1);
      const ny = dy / (dist || 1);
      const tx = -ny;
      const ty = nx;
      const swirlAmount = Math.sin(prox * Math.PI) * 34 * bh.gravityStrength;

      targetX = lerp(pointer.rawX, bh.cx - nx * horizonR * 1.05, pullStrength) + tx * swirlAmount;
      targetY = lerp(pointer.rawY, bh.cy - ny * horizonR * 1.05, pullStrength) + ty * swirlAmount;
    }
  } else {
    pointer.isCaptured = false;
    pull = 0;
  }

  const followSpeed = pointer.overUI ? 28 : pointer.isCaptured ? 16 : lerp(22, 9.5, pull);
  const factor = 1 - Math.exp(-followSpeed * dt);
  pointer.curX = lerp(pointer.curX, targetX, factor);
  pointer.curY = lerp(pointer.curY, targetY, factor);
  pointer.pull = lerp(pointer.pull, pull, 1 - Math.exp(-10 * dt));
  pointer.releaseFlash = Math.max(0, pointer.releaseFlash - dt * 2.4);

  // Light-matter particles torn off the cursor into the singularity
  if (pointer.active && pointer.pull > 0.12 && gravActive) {
    const emitChance = pointer.isCaptured ? 0.95 : pointer.pull * 0.78;
    if (Math.random() < emitChance) {
      const dx = bh.cx - pointer.curX;
      const dy = bh.cy - pointer.curY;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;
      bleedParticles.push({
        x: pointer.curX + (Math.random() - 0.5) * 6,
        y: pointer.curY + (Math.random() - 0.5) * 6,
        vx: nx * (65 + pointer.pull * 140) - ny * 75,
        vy: ny * (65 + pointer.pull * 140) + nx * 75,
        life: 1,
        decay: 0.75 + Math.random() * 0.65,
        size: 1.4 + Math.random() * 2.2,
        mode: 'gravity'
      });
    }
  }

  // Render bleed & dream trail particles
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = bleedParticles.length - 1; i >= 0; i--) {
    const bp = bleedParticles[i];
    bp.life -= bp.decay * dt;
    if (bp.life <= 0) {
      bleedParticles.splice(i, 1);
      continue;
    }

    if (bp.mode === 'gravity' && bh.visible > 0.1) {
      const dx = bh.cx - bp.x;
      const dy = bh.cy - bp.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < bh.radius * 0.96) {
        bleedParticles.splice(i, 1);
        continue;
      }
      const acc = 115000 / (dist * dist + 1400);
      bp.vx += (dx / dist) * acc * dt * 24 + (-dy / dist) * 28 * dt;
      bp.vy += (dy / dist) * acc * dt * 24 + (dx / dist) * 28 * dt;

      const px = bp.x;
      const py = bp.y;
      bp.x += bp.vx * dt;
      bp.y += bp.vy * dt;

      ctx.strokeStyle = `rgba(255, 224, 168, ${bp.life * 0.75})`;
      ctx.lineWidth = bp.size * 0.8;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(bp.x, bp.y);
      ctx.stroke();
    } else {
      bp.x += bp.vx * dt;
      bp.y += bp.vy * dt;
      bp.vx *= 0.97;
      bp.vy *= 0.97;
      drawSprite(ctx, sprites.dawnPearl, bp.x, bp.y, bp.size * 3.4, bp.life * 0.65);
    }
  }
  ctx.restore();

  // Telemetry & whisper feedback (only mutate DOM when text/state actually changes)
  if (bh.gravityStrength > 0.08 && !dreamMode) {
    telemetryEl.classList.add('visible');
    const nextTelemetry = pointer.isCaptured
      ? '1.00 c · ERFASST'
      : `Anziehung · ${(pointer.pull * 0.96).toFixed(2)} c`;
    if (telemetryEl.textContent !== nextTelemetry) {
      telemetryEl.textContent = nextTelemetry;
    }
  } else {
    telemetryEl.classList.remove('visible');
  }

  if (pointer.isCaptured && gravActive) {
    const msg = 'Vom Kraftfeld erfasst — ziehe weit zurück, um zu entkommen, oder gleite tiefer hinein.';
    if (whisperEl.textContent !== msg) whisperEl.textContent = msg;
    whisperEl.classList.add('visible');
  } else if (pointer.pull > 0.35 && gravActive) {
    const msg = 'Die Schwerkraft zieht an deinem Zeiger…';
    if (whisperEl.textContent !== msg) whisperEl.textContent = msg;
    whisperEl.classList.add('visible');
  } else {
    whisperEl.classList.remove('visible');
  }

  if (!pointer.active) return;
  if (!isFinePointer && !pointer.isTouching) return;

  ctx.save();

  const disp = Math.hypot(pointer.curX - pointer.rawX, pointer.curY - pointer.rawY);
  if (disp > 6 && gravActive) {
    ctx.strokeStyle = `rgba(242, 237, 228, ${clamp(pointer.pull * 0.36, 0.08, 0.36)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(pointer.rawX, pointer.rawY, 6, 0, Math.PI * 2);
    ctx.stroke();

    const midX = (pointer.rawX + pointer.curX) * 0.5;
    const midY = (pointer.rawY + pointer.curY) * 0.5;
    const perpX = -(pointer.curY - pointer.rawY) * 0.14;
    const perpY = (pointer.curX - pointer.rawX) * 0.14;

    const tetherGrad = ctx.createLinearGradient(pointer.rawX, pointer.rawY, pointer.curX, pointer.curY);
    tetherGrad.addColorStop(0, 'rgba(242, 237, 228, 0.14)');
    tetherGrad.addColorStop(1, pointer.isCaptured ? 'rgba(255, 226, 168, 0.78)' : 'rgba(240, 194, 126, 0.52)');
    ctx.strokeStyle = tetherGrad;
    ctx.lineWidth = pointer.isCaptured ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(pointer.rawX, pointer.rawY);
    ctx.quadraticCurveTo(midX + perpX, midY + perpY, pointer.curX, pointer.curY);
    ctx.stroke();
  }

  if (pointer.releaseFlash > 0.01) {
    ctx.strokeStyle = `rgba(255, 240, 210, ${pointer.releaseFlash * 0.6})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(pointer.curX, pointer.curY, 10 + (1 - pointer.releaseFlash) * 26, 0, Math.PI * 2);
    ctx.stroke();
  }

  const inDream = smoothProgress > 0.935 || dreamMode;
  const ringR = pointer.overUI ? 16 : inDream ? 12 : 9.5;
  ctx.save();
  ctx.translate(pointer.curX, pointer.curY);

  if (pointer.pull > 0.08 && gravActive) {
    const angleToBH = Math.atan2(bh.cy - pointer.curY, bh.cx - pointer.curX);
    ctx.rotate(angleToBH);
    ctx.scale(1 + pointer.pull * 0.95, 1 - pointer.pull * 0.34);
  }

  ctx.strokeStyle = pointer.isCaptured
    ? 'rgba(255, 232, 180, 0.92)'
    : inDream
      ? 'rgba(220, 242, 238, 0.72)'
      : 'rgba(246, 240, 230, 0.58)';
  ctx.lineWidth = pointer.overUI ? 1.4 : 1.1;
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = pointer.isCaptured ? '#ffe6b3' : '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, pointer.overUI ? 2.2 : 2.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}
