function createGlowSprite(innerColor, midColor, outerColor, size = 128) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const half = size / 2;
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.22, midColor);
  grad.addColorStop(0.6, outerColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

export function createSpriteCache() {
  return {
    warmGold: createGlowSprite('rgba(255,250,238,1)', 'rgba(244,209,148,0.65)', 'rgba(218,136,64,0.14)'),
    iceBlue: createGlowSprite('rgba(248,252,255,1)', 'rgba(182,212,240,0.6)', 'rgba(110,158,205,0.12)'),
    ember: createGlowSprite('rgba(255,242,214,1)', 'rgba(236,134,54,0.7)', 'rgba(154,50,18,0.15)'),
    alabaster: createGlowSprite('rgba(255,255,255,1)', 'rgba(240,236,226,0.55)', 'rgba(200,194,184,0.08)'),
    dawnPearl: createGlowSprite('rgba(255,255,255,1)', 'rgba(218,240,236,0.62)', 'rgba(165,212,208,0.14)'),
    champagne: createGlowSprite('rgba(255,252,244,1)', 'rgba(246,226,184,0.58)', 'rgba(214,180,126,0.1)')
  };
}
