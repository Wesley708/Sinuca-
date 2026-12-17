import * as THREE from 'three';

const BALL_COLORS: Record<number, { highlight: string; base: string; deep: string }> = {
  0: { highlight: '#FFFDF7', base: '#F5EFE0', deep: '#DDD4BE' },
  1: { highlight: '#FDE047', base: '#EAB308', deep: '#9A5B06' },
  2: { highlight: '#3B82F6', base: '#1D4ED8', deep: '#0F2766' },
  3: { highlight: '#F87171', base: '#DC2626', deep: '#7F1D1D' },
  4: { highlight: '#8B5CF6', base: '#6D28D9', deep: '#3B0764' },
  5: { highlight: '#FB923C', base: '#EA580C', deep: '#9A3412' },
  6: { highlight: '#22C55E', base: '#15803D', deep: '#064E3B' },
  7: { highlight: '#BE123C', base: '#881337', deep: '#450A0A' },
  8: { highlight: '#262B36', base: '#0C0E14', deep: '#030406' },
  9: { highlight: '#FDE047', base: '#EAB308', deep: '#9A5B06' },
  10: { highlight: '#3B82F6', base: '#1D4ED8', deep: '#0F2766' },
  11: { highlight: '#F87171', base: '#DC2626', deep: '#7F1D1D' },
  12: { highlight: '#8B5CF6', base: '#6D28D9', deep: '#3B0764' },
  13: { highlight: '#FB923C', base: '#EA580C', deep: '#9A3412' },
  14: { highlight: '#22C55E', base: '#15803D', deep: '#064E3B' },
  15: { highlight: '#BE123C', base: '#881337', deep: '#450A0A' },
};

function drawProCupSpot(
  ctx: CanvasRenderingContext2D,
  u: number,
  v: number,
  radiusPx: number,
  w: number,
  h: number,
) {
  const theta = v * Math.PI;
  const sinT = Math.max(0.28, Math.sin(theta));
  const rx = radiusPx / sinT;
  const ry = radiusPx;

  for (const offset of [-w, 0, w]) {
    const cx = u * w + offset;
    const cy = v * h;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx / ry, 1);

    // Subtle recessed pigment bleed halo
    const halo = ctx.createRadialGradient(0, 0, ry * 0.65, 0, 0, ry * 1.18);
    halo.addColorStop(0, 'rgba(153, 27, 27, 0.35)');
    halo.addColorStop(1, 'rgba(153, 27, 27, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, ry * 1.18, 0, Math.PI * 2);
    ctx.fill();

    // Rich crimson Pro-Cup spot
    const spotGrad = ctx.createRadialGradient(-ry * 0.2, -ry * 0.2, ry * 0.1, 0, 0, ry);
    spotGrad.addColorStop(0, '#DC2626');
    spotGrad.addColorStop(0.75, '#B91C1C');
    spotGrad.addColorStop(1, '#7F1D1D');
    ctx.fillStyle = spotGrad;
    ctx.beginPath();
    ctx.arc(0, 0, ry, 0, Math.PI * 2);
    ctx.fill();

    // Crisp Aramith inner ring accent
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.38)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, ry * 0.62, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }
}

export function createBallTexture(id: number, maxAnisotropy: number): THREE.CanvasTexture {
  const W = 2048;
  const H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const palette = BALL_COLORS[id] || { highlight: '#FFFFFF', base: '#F5EFE0', deep: '#DDD4BE' };
  const isStripe = id >= 9;

  // Warm phenolic ivory background with subtle pole shading for spherical richness
  const ivoryGrad = ctx.createLinearGradient(0, 0, 0, H);
  ivoryGrad.addColorStop(0, '#E8DFC9');
  ivoryGrad.addColorStop(0.18, '#FAF7EE');
  ivoryGrad.addColorStop(0.5, '#FFFDF8');
  ivoryGrad.addColorStop(0.82, '#FAF7EE');
  ivoryGrad.addColorStop(1, '#E8DFC9');

  if (id === 0) {
    ctx.fillStyle = ivoryGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle warm resin subsurface glow
    const warmCenter = ctx.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, W * 0.45);
    warmCenter.addColorStop(0, 'rgba(255, 252, 242, 0.35)');
    warmCenter.addColorStop(1, 'rgba(220, 206, 178, 0.08)');
    ctx.fillStyle = warmCenter;
    ctx.fillRect(0, 0, W, H);

    // 6 Pro-Cup spots (4 around equator + 2 mid-latitude)
    drawProCupSpot(ctx, 0.125, 0.5, 25, W, H);
    drawProCupSpot(ctx, 0.375, 0.5, 25, W, H);
    drawProCupSpot(ctx, 0.625, 0.5, 25, W, H);
    drawProCupSpot(ctx, 0.875, 0.5, 25, W, H);
    drawProCupSpot(ctx, 0.25, 0.22, 25, W, H);
    drawProCupSpot(ctx, 0.75, 0.78, 25, W, H);
  } else if (isStripe) {
    ctx.fillStyle = ivoryGrad;
    ctx.fillRect(0, 0, W, H);

    // Balanced tournament equatorial band with crisp phenolic transition
    const bandTop = 264;
    const bandH = 496;
    const bandGrad = ctx.createLinearGradient(0, bandTop, 0, bandTop + bandH);
    bandGrad.addColorStop(0, palette.deep);
    bandGrad.addColorStop(0.14, palette.base);
    bandGrad.addColorStop(0.5, palette.highlight);
    bandGrad.addColorStop(0.86, palette.base);
    bandGrad.addColorStop(1, palette.deep);

    ctx.fillStyle = bandGrad;
    ctx.fillRect(0, bandTop, W, bandH);

    // Delicate resin seam where pigment band meets ivory cap
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fillRect(0, bandTop, W, 4);
    ctx.fillRect(0, bandTop + bandH - 4, W, 4);

    ctx.fillStyle = 'rgba(255, 252, 244, 0.28)';
    ctx.fillRect(0, bandTop - 2, W, 2);
    ctx.fillRect(0, bandTop + bandH, W, 2);
  } else {
    const solidGrad = ctx.createLinearGradient(0, 0, 0, H);
    solidGrad.addColorStop(0, palette.deep);
    solidGrad.addColorStop(0.24, palette.base);
    solidGrad.addColorStop(0.5, palette.highlight);
    solidGrad.addColorStop(0.76, palette.base);
    solidGrad.addColorStop(1, palette.deep);
    ctx.fillStyle = solidGrad;
    ctx.fillRect(0, 0, W, H);
  }

  // Organic cast phenolic resin depth wisps (soft translucent blooms, zero harsh pixels)
  for (let i = 0; i < 18; i++) {
    const wx = ((i * 397 + id * 131) % W);
    const wy = ((i * 211 + id * 73) % H);
    const wr = 70 + (i % 5) * 35;
    const wisp = ctx.createRadialGradient(wx, wy, 4, wx, wy, wr);
    wisp.addColorStop(0, i % 2 === 0 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.035)');
    wisp.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = wisp;
    ctx.beginPath();
    ctx.arc(wx, wy, wr, 0, Math.PI * 2);
    ctx.fill();
  }

  if (id > 0) {
    // Authentic championship 2-medallion layout (180 deg apart on equator)
    for (const cx of [512, 1536]) {
      const cy = 512;
      const r = 132;

      // Soft inlaid resin bevel shadow around ivory medallion
      const bezelShadow = ctx.createRadialGradient(cx, cy + 3, r * 0.9, cx, cy + 3, r + 14);
      bezelShadow.addColorStop(0, 'rgba(0, 0, 0, 0.36)');
      bezelShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bezelShadow;
      ctx.beginPath();
      ctx.arc(cx, cy + 3, r + 14, 0, Math.PI * 2);
      ctx.fill();

      // Warm phenolic ivory number disk
      const medGrad = ctx.createRadialGradient(cx - 22, cy - 26, 16, cx, cy, r);
      medGrad.addColorStop(0, '#FFFFFF');
      medGrad.addColorStop(0.72, '#FAF6EA');
      medGrad.addColorStop(1, '#E6DEC9');
      ctx.fillStyle = medGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      // Outer championship ring
      ctx.strokeStyle = id === 8 ? '#D4A843' : '#111827';
      ctx.lineWidth = id === 8 ? 8 : 5.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 9, 0, Math.PI * 2);
      ctx.stroke();

      // Delicate inner accent hairline
      ctx.strokeStyle = id === 8 ? 'rgba(212, 168, 67, 0.42)' : 'rgba(17, 24, 39, 0.22)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 19, 0, Math.PI * 2);
      ctx.stroke();

      // Bold high-contrast numeral
      ctx.fillStyle = '#090D16';
      ctx.font = '800 144px Outfit, "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(id), cx, cy + 5);

      // Clean underline bar on 6 and 9
      if (id === 6 || id === 9) {
        ctx.fillRect(cx - 38, cy + 74, 76, 9);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createBallRoughnessTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // High-value grayscale base (paired with scalar roughness ~0.09) to avoid 8-bit banding
  ctx.fillStyle = 'rgb(168, 168, 168)';
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 36; i++) {
    const x = (i * 137) % W;
    const y = (i * 79) % H;
    const rad = 26 + (i % 4) * 18;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, rad);
    const tone = i % 2 === 0 ? 196 : 144;
    grad.addColorStop(0, `rgba(${tone}, ${tone}, ${tone}, 0.25)`);
    grad.addColorStop(1, `rgba(${tone}, ${tone}, ${tone}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createFeltTexture(
  baseHex: string,
  highlightHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const W = 1024;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(W * 0.5, H * 0.5, 45, W * 0.5, H * 0.5, 620);
  grad.addColorStop(0, highlightHex);
  grad.addColorStop(0.68, baseHex);
  grad.addColorStop(1, baseHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle ambient occlusion along all 4 cushion edges
  const tbShade = ctx.createLinearGradient(0, 0, 0, H);
  tbShade.addColorStop(0, 'rgba(0,0,0,0.34)');
  tbShade.addColorStop(0.055, 'rgba(0,0,0,0)');
  tbShade.addColorStop(0.945, 'rgba(0,0,0,0)');
  tbShade.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = tbShade;
  ctx.fillRect(0, 0, W, H);

  const lrShade = ctx.createLinearGradient(0, 0, W, 0);
  lrShade.addColorStop(0, 'rgba(0,0,0,0.32)');
  lrShade.addColorStop(0.035, 'rgba(0,0,0,0)');
  lrShade.addColorStop(0.965, 'rgba(0,0,0,0)');
  lrShade.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = lrShade;
  ctx.fillRect(0, 0, W, H);

  // Fine directional worsted wool weave
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let i = 0; i < 12000; i++) {
    const x = (i * 239) % W;
    const y = (i * 173 + Math.floor(i / 40) * 7) % H;
    ctx.fillRect(x, y, 2, 1);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.032)';
  for (let i = 0; i < 12000; i++) {
    const x = (i * 317 + 11) % W;
    const y = (i * 211 + 5) % H;
    ctx.fillRect(x, y, 2, 1);
  }

  // Faint center club crest watermark
  ctx.save();
  ctx.translate(W * 0.5, H * 0.5);
  ctx.strokeStyle = 'rgba(255,255,255,0.065)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 48, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-64, 0);
  ctx.lineTo(-52, 0);
  ctx.moveTo(52, 0);
  ctx.lineTo(64, 0);
  ctx.stroke();
  ctx.restore();

  // Headstring (baulk line) at x = 25%
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(256, 22);
  ctx.lineTo(256, 490);
  ctx.stroke();

  // Subtle D-zone arc on baulk side (classic club touch)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.13)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(256, 256, 72, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();

  // Headspot, center spot & footspot markers
  for (const [sx, r] of [
    [256, 5],
    [512, 3.5],
    [768, 5.5],
  ] as const) {
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.beginPath();
    ctx.arc(sx, 256, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createFeltBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = 'rgb(128, 128, 128)';
  ctx.fillRect(0, 0, S, S);

  // Fine cross-woven worsted wool nap micro-relief
  for (let i = 0; i < 9500; i++) {
    const x = (i * 197) % S;
    const y = (i * 131 + Math.floor(i / 32) * 5) % S;
    const bright = i % 2 === 0;
    ctx.fillStyle = bright ? 'rgba(220, 220, 220, 0.24)' : 'rgba(56, 56, 56, 0.24)';
    ctx.fillRect(x, y, bright ? 2 : 1, bright ? 1 : 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1.5);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createParticleGlowTexture(): THREE.CanvasTexture {
  const S = 64;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(S * 0.5, S * 0.5, 1, S * 0.5, S * 0.5, S * 0.5);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.32, 'rgba(255, 255, 255, 0.65)');
  grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createWoodTexture(railHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = railHex;
  ctx.fillRect(0, 0, S, S);

  // Rich organic wood grain cathedrals & fibers
  for (let y = 0; y < S; y += 1.5) {
    const wave = Math.sin(y * 0.048) * 0.55 + Math.cos(y * 0.16) * 0.45;
    const alpha = 0.055 + Math.abs(wave) * 0.06;
    ctx.fillStyle = wave > 0 ? `rgba(8, 4, 2, ${alpha})` : `rgba(255, 220, 175, ${alpha * 0.42})`;
    ctx.fillRect(0, y, S, 1.5);
  }

  // Fine horizontal wood pores & lacquer streaks
  for (let i = 0; i < 900; i++) {
    const x = (i * 151) % S;
    const y = (i * 89) % S;
    const len = 24 + (i % 96);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(0,0,0,0.1)' : 'rgba(255,225,185,0.045)';
    ctx.fillRect(x, y, len, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createLeatherTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181416';
  ctx.fillRect(0, 0, S, S);

  // Pebbled saddle leather grain
  for (let i = 0; i < 3600; i++) {
    const x = (i * 73) % S;
    const y = (i * 139) % S;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,245,230,0.055)' : 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.arc(x, y, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp gold/saddle-tan double-stitched seam
  ctx.strokeStyle = 'rgba(212, 168, 67, 0.48)';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([8, 5]);
  ctx.strokeRect(10, 10, S - 20, S - 20);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createPocketNetTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Transparent background so diamond openings let you see the balls inside the net
  ctx.clearRect(0, 0, W, H);

  // Upper mounting collar band tucked under slate pocket liner (y = 0 .. 18)
  ctx.fillStyle = '#1E1713';
  ctx.fillRect(0, 0, W, 18);
  ctx.strokeStyle = 'rgba(212, 168, 67, 0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.moveTo(0, 11);
  ctx.lineTo(W, 11);
  ctx.stroke();
  ctx.setLineDash([]);

  // Open braided diamond-mesh cord lattice (y = 16 .. 228)
  const netTop = 16;
  const netBottom = 228;
  const netH = netBottom - netTop;
  const step = 32;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, netTop, W, netH);
  ctx.clip();

  const drawLattice = (strokeStyle: string, lineWidth: number) => {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    for (let x = -W; x < W * 2; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, netTop);
      ctx.lineTo(x + netH, netBottom);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x + netH, netTop);
      ctx.lineTo(x, netBottom);
      ctx.stroke();
    }
  };

  drawLattice('#2B2219', 6.4);
  drawLattice('#CBBAA0', 4.0);
  drawLattice('#EDE3D2', 1.6);

  // Braided cord knots at diamond crossings
  for (let x = 0; x <= W; x += step) {
    for (let y = netTop; y <= netBottom; y += step) {
      ctx.fillStyle = '#2B2219';
      ctx.beginPath();
      ctx.arc(x, y, 3.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#E6D8C2';
      ctx.beginPath();
      ctx.arc(x, y, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Bottom woven drawstring cord gather & leather cinch pad (y = 226 .. 256)
  const cupGrad = ctx.createLinearGradient(0, 224, 0, H);
  cupGrad.addColorStop(0, '#B9A68B');
  cupGrad.addColorStop(0.32, '#4A3C2E');
  cupGrad.addColorStop(0.65, '#241B16');
  cupGrad.addColorStop(1, '#140F0C');
  ctx.fillStyle = cupGrad;
  ctx.fillRect(0, 226, W, H - 226);

  ctx.strokeStyle = '#EDE3D2';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 229);
  ctx.lineTo(W, 229);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createPocketAoTexture(): THREE.CanvasTexture {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  const half = S * 0.5;

  const grad = ctx.createRadialGradient(half, half, half * 0.58, half, half, half - 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createCueButtTexture(
  buttHex: string,
  accentHex: string,
  shaftHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const W = 1024;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Rich lacquered hardwood / dark composite base
  ctx.fillStyle = buttHex;
  ctx.fillRect(0, 0, W, H);

  // Organic wood burl / fine longitudinal grain streaks
  for (let x = 0; x < W; x += 2) {
    const wave = Math.sin(x * 0.045) * 0.04 + Math.cos(x * 0.13) * 0.025;
    ctx.fillStyle =
      x % 4 === 0
        ? `rgba(0, 0, 0, ${0.14 + Math.max(0, wave)})`
        : `rgba(255, 255, 255, ${0.03 + Math.max(0, -wave)})`;
    ctx.fillRect(x, 0, 1.5, H);
  }

  // 4 Tall Primary Spear Points + 4 Alternating Secondary Points
  const points = 4;
  for (let p = 0; p < points; p++) {
    const cx = ((p + 0.5) / points) * W;
    const halfBase = W / (points * 2.35);

    // Outer dark ebony shadow border
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.moveTo(cx - halfBase - 12, H);
    ctx.lineTo(cx, H * 0.11);
    ctx.lineTo(cx + halfBase + 12, H);
    ctx.closePath();
    ctx.fill();

    // Accent metallic veneer halo
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.moveTo(cx - halfBase - 6, H);
    ctx.lineTo(cx, H * 0.15);
    ctx.lineTo(cx + halfBase + 6, H);
    ctx.closePath();
    ctx.fill();

    // Inner contrasting flame wood / shaft tone splice
    ctx.fillStyle = shaftHex;
    ctx.beginPath();
    ctx.moveTo(cx - halfBase + 6, H);
    ctx.lineTo(cx, H * 0.24);
    ctx.lineTo(cx + halfBase - 6, H);
    ctx.closePath();
    ctx.fill();

    // Central dark core dart
    ctx.fillStyle = buttHex;
    ctx.beginPath();
    ctx.moveTo(cx - halfBase * 0.42, H);
    ctx.lineTo(cx, H * 0.44);
    ctx.lineTo(cx + halfBase * 0.42, H);
    ctx.closePath();
    ctx.fill();

    // Secondary short point between main points
    const sx = ((p + 1.0) / points) * W;
    const sHalf = halfBase * 0.48;
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.moveTo(sx - sHalf, H);
    ctx.lineTo(sx, H * 0.54);
    ctx.lineTo(sx + sHalf, H);
    ctx.closePath();
    ctx.fill();

    // Mother-of-pearl / gold inlaid diamond motif
    const dy = H * 0.66;
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.moveTo(cx, dy - 34);
    ctx.lineTo(cx + 16, dy);
    ctx.lineTo(cx, dy + 34);
    ctx.lineTo(cx - 16, dy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FBF7EA';
    ctx.beginPath();
    ctx.moveTo(cx, dy - 20);
    ctx.lineTo(cx + 9, dy);
    ctx.lineTo(cx, dy + 20);
    ctx.lineTo(cx - 9, dy);
    ctx.closePath();
    ctx.fill();
  }

  // Precision dashed checkering ringwork bands near ends
  for (const ry of [20, 36, H - 36, H - 20]) {
    ctx.fillStyle = '#0A0B0D';
    ctx.fillRect(0, ry - 6, W, 12);
    for (let dx = 0; dx < W; dx += 32) {
      ctx.fillStyle = accentHex;
      ctx.fillRect(dx + 2, ry - 4, 18, 8);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createCueWrapTexture(wrapHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = wrapHex;
  ctx.fillRect(0, 0, S, S);

  // Subtle cross-hatched leather grain & tight spiral cord bands
  for (let y = 0; y < S; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.3)';
    ctx.fillRect(0, y, S, 2);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1.2;
  for (let i = -S; i < S * 2; i += 14) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + S * 0.45, S);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + S * 0.45, 0);
    ctx.lineTo(i, S);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 8);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createCueShaftTexture(shaftHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = shaftHex;
  ctx.fillRect(0, 0, S, S);

  const lower = shaftHex.toLowerCase();
  if (lower === '#23272f') {
    // Authentic 2x2 diagonal carbon fiber twill weave
    for (let y = 0; y < S; y += 8) {
      for (let x = 0; x < S; x += 8) {
        const shift = ((x + y) / 8) % 2 === 0;
        ctx.fillStyle = shift ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.32)';
        ctx.fillRect(x, y, 7, 4);
        ctx.fillStyle = shift ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.05)';
        ctx.fillRect(x, y + 4, 7, 4);
      }
    }
  } else if (lower === '#d1d5db') {
    // Brushed aerospace titanium radial sheen
    for (let y = 0; y < S; y += 3) {
      const lum = y % 6 === 0 ? 0.08 : 0.04;
      ctx.fillStyle = y % 2 === 0 ? `rgba(255,255,255,${lum})` : `rgba(0,0,0,${lum})`;
      ctx.fillRect(0, y, S, 1.5);
    }
  } else {
    // AAA Canadian hardrock maple with fine flame/curl grain
    for (let x = 0; x < S; x += 3) {
      const a = 0.028 + Math.sin(x * 0.22) * 0.018;
      ctx.fillStyle = `rgba(115, 72, 32, ${a})`;
      ctx.fillRect(x, 0, 1.5, S);
    }
    for (let y = 0; y < S; y += 18) {
      const curl = 0.025 + Math.sin(y * 0.14) * 0.015;
      ctx.fillStyle = `rgba(140, 90, 42, ${curl})`;
      ctx.fillRect(0, y, S, 6);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createHardwoodFloorTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const S = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = S;
  colorCanvas.height = S;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = S;
  roughCanvas.height = S;
  const rCtx = roughCanvas.getContext('2d')!;

  cCtx.fillStyle = '#18120D';
  cCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#909090';
  rCtx.fillRect(0, 0, S, S);

  const rows = 8;
  const plankH = S / rows;
  const plankW = S / 2;

  for (let row = 0; row < rows; row++) {
    const offset = (row % 2) * (plankW * 0.5);
    for (let col = -1; col <= 2; col++) {
      const x = col * plankW + offset;
      const y = row * plankH;
      const toneShift = ((row * 7 + col * 13) & 7) - 3;
      const r = 34 + toneShift * 2;
      const g = 24 + toneShift * 1.5;
      const b = 17 + toneShift;
      cCtx.fillStyle = `rgb(${r},${g},${b})`;
      cCtx.fillRect(x + 1, y + 1, plankW - 2, plankH - 2);

      const roughVal = 140 + toneShift * 8;
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.fillRect(x + 1, y + 1, plankW - 2, plankH - 2);

      // Grain streaks per plank
      cCtx.fillStyle = 'rgba(0,0,0,0.16)';
      for (let s = 0; s < 10; s++) {
        cCtx.fillRect(x + 4, y + 4 + s * 6, plankW - 8, 1);
      }
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 9);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(9, 9);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

export function createRugTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 1024;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Deep club burgundy/slate woven field
  ctx.fillStyle = '#241418';
  ctx.fillRect(0, 0, W, H);

  // Outer cream & gold geometric border
  ctx.strokeStyle = '#9E7B3B';
  ctx.lineWidth = 10;
  ctx.strokeRect(22, 22, W - 44, H - 44);

  ctx.strokeStyle = '#3B1E25';
  ctx.lineWidth = 22;
  ctx.strokeRect(42, 42, W - 84, H - 84);

  ctx.strokeStyle = '#C9A45A';
  ctx.lineWidth = 3;
  ctx.strokeRect(58, 58, W - 116, H - 116);

  // Subtle woven diamond lattice
  ctx.strokeStyle = 'rgba(201, 164, 90, 0.08)';
  ctx.lineWidth = 1.5;
  for (let x = 70; x < W - 70; x += 36) {
    for (let y = 70; y < H - 70; y += 36) {
      ctx.beginPath();
      ctx.moveTo(x, y - 12);
      ctx.lineTo(x + 12, y);
      ctx.lineTo(x, y + 12);
      ctx.lineTo(x - 12, y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  // Subtle woven fabric noise
  for (let i = 0; i < 6000; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect((i * 199) % W, (i * 113) % H, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createNameplateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 128;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#9E7428');
  grad.addColorStop(0.5, '#E2BE68');
  grad.addColorStop(1, '#8C641E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#3B2809';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  // Corner screw dots
  ctx.fillStyle = '#3B2809';
  for (const [sx, sy] of [
    [24, 24],
    [W - 24, 24],
    [24, H - 24],
    [W - 24, H - 24],
  ]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#1E1405';
  ctx.font = 'bold 34px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SINUCA ROYALE', W * 0.5, H * 0.43);

  ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('CHAMPIONSHIP SERIES · PRO SLATE', W * 0.5, H * 0.72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createBallShadowTexture(): THREE.CanvasTexture {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  const half = S * 0.5;

  // Smooth multi-stop contact AO gradient with dense tangent core + soft penumbra
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half - 12);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.86)');
  grad.addColorStop(0.24, 'rgba(0, 0, 0, 0.56)');
  grad.addColorStop(0.52, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(0.8, 'rgba(0, 0, 0, 0.04)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Smooth elliptical table floor shadow reaching zero inside vertical bounds (r <= 122)
  ctx.save();
  ctx.translate(256, 128);
  ctx.scale(2.0, 1.0);
  const grad = ctx.createRadialGradient(0, 0, 14, 0, 0, 122);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(-128, -128, 256, 256);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createClubPosterTexture(
  variant: 0 | 1 | 2,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const W = 512;
  const H = 640;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const bgColors = ['#13251D', '#171C28', '#231618'] as const;
  ctx.fillStyle = bgColors[variant];
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#C9A45A';
  ctx.lineWidth = 8;
  ctx.strokeRect(24, 24, W - 48, H - 48);
  ctx.lineWidth = 2;
  ctx.strokeRect(38, 38, W - 76, H - 76);

  if (variant === 0) {
    ctx.fillStyle = '#0D0E12';
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 0.43, 118, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#D4A843';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#F7F4EA';
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 0.43, 52, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0D0E12';
    ctx.font = '800 58px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('8', W * 0.5, H * 0.435);

    ctx.fillStyle = '#E2BE68';
    ctx.font = '700 32px Outfit, sans-serif';
    ctx.fillText('COPA ROYALE', W * 0.5, H * 0.72);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('SALÃO OFICIAL · SÉRIE OURO', W * 0.5, H * 0.8);
  } else if (variant === 1) {
    ctx.save();
    ctx.translate(W * 0.5, H * 0.43);
    for (const rot of [-0.55, 0.55]) {
      ctx.save();
      ctx.rotate(rot);
      ctx.fillStyle = '#D4A843';
      ctx.fillRect(-7, -155, 14, 180);
      ctx.fillStyle = '#E6D2B2';
      ctx.fillRect(-4, 25, 8, 130);
      ctx.restore();
    }
    ctx.restore();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 34px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CLUBE PRIVÊ', W * 0.5, H * 0.74);
    ctx.fillStyle = '#D4A843';
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('EST. 1928 · MESA OFICIAL', W * 0.5, H * 0.82);
  } else {
    ctx.strokeStyle = '#D4A843';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(W * 0.5, H * 0.24);
    ctx.lineTo(W * 0.24, H * 0.58);
    ctx.lineTo(W * 0.76, H * 0.58);
    ctx.closePath();
    ctx.stroke();

    const ballColors = ['#EAB308', '#1D4ED8', '#DC2626', '#7C3AED', '#EA580C', '#15803D'];
    let idx = 0;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c <= r; c++) {
        const bx = W * 0.5 + (c - r * 0.5) * 44;
        const by = H * 0.36 + r * 38;
        ctx.fillStyle = ballColors[idx % ballColors.length];
        ctx.beginPath();
        ctx.arc(bx, by, 18, 0, Math.PI * 2);
        ctx.fill();
        idx++;
      }
    }

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 32px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TORNEIO MESTRES', W * 0.5, H * 0.74);
    ctx.fillStyle = '#D4A843';
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('BILHAR DE PRECISÃO', W * 0.5, H * 0.82);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createScoreboardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1E140E';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#C9A45A';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  ctx.fillStyle = '#E2BE68';
  ctx.font = '700 22px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PLACAR DO CLUBE', W * 0.5, 44);

  for (const [rowIdx, y] of [
    [0, 112],
    [1, 182],
  ] as const) {
    ctx.fillStyle = '#0D0E12';
    ctx.fillRect(42, y - 16, W - 84, 32);
    ctx.fillStyle = '#B89038';
    ctx.fillRect(50, y - 2, W - 100, 4);

    for (let i = 0; i < 8; i++) {
      const bx = i < 5 ? 74 + i * 28 : W - 74 - (7 - i) * 28;
      ctx.fillStyle = rowIdx === 0 ? '#D4A843' : '#E2E8F0';
      ctx.beginPath();
      ctx.arc(bx, y, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}
