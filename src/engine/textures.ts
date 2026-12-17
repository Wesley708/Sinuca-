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
  // Render at 1024x512 (4x less VRAM & upload cost) while keeping exact layout and razor-sharp numerals
  const canvas = document.createElement('canvas');
  canvas.width = W / 2;
  canvas.height = H / 2;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.5, 0.5);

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

  // Fine cross-woven worsted wool nap micro-relief (batched by fillStyle to avoid CSS parser churn)
  ctx.fillStyle = 'rgba(220, 220, 220, 0.24)';
  for (let i = 0; i < 9500; i += 2) {
    const x = (i * 197) % S;
    const y = (i * 131 + Math.floor(i / 32) * 5) % S;
    ctx.fillRect(x, y, 2, 1);
  }
  ctx.fillStyle = 'rgba(56, 56, 56, 0.24)';
  for (let i = 1; i < 9500; i += 2) {
    const x = (i * 197) % S;
    const y = (i * 131 + Math.floor(i / 32) * 5) % S;
    ctx.fillRect(x, y, 1, 2);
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

  // Pebbled saddle leather grain (batched into two compound path fills instead of 3,600)
  ctx.fillStyle = 'rgba(255,245,230,0.055)';
  ctx.beginPath();
  for (let i = 0; i < 3600; i += 2) {
    const x = (i * 73) % S;
    const y = (i * 139) % S;
    ctx.moveTo(x + 1.5, y);
    ctx.arc(x, y, 1.5, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  for (let i = 1; i < 3600; i += 2) {
    const x = (i * 73) % S;
    const y = (i * 139) % S;
    ctx.moveTo(x + 1.5, y);
    ctx.arc(x, y, 1.5, 0, Math.PI * 2);
  }
  ctx.fill();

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
    // Authentic 2x2 diagonal carbon fiber twill weave (batched by fillStyle)
    const passes: [string, boolean, number][] = [
      ['rgba(255,255,255,0.09)', true, 0],
      ['rgba(0,0,0,0.32)', false, 0],
      ['rgba(0,0,0,0.18)', true, 4],
      ['rgba(255,255,255,0.05)', false, 4],
    ];
    for (const [style, wantEven, yOff] of passes) {
      ctx.fillStyle = style;
      for (let y = 0; y < S; y += 8) {
        for (let x = 0; x < S; x += 8) {
          if ((((x + y) / 8) % 2 === 0) === wantEven) {
            ctx.fillRect(x, y + yOff, 7, 4);
          }
        }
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
  rCtx.fillStyle = '#E2E2E2';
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

      const roughVal = 224 + toneShift * 4;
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

  // Subtle woven fabric noise (batched by fillStyle)
  ctx.fillStyle = 'rgba(255,255,255,0.02)';
  for (let i = 0; i < 6000; i += 2) {
    ctx.fillRect((i * 199) % W, (i * 113) % H, 2, 2);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let i = 1; i < 6000; i += 2) {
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

  // 1. Deep ambient occlusion shadow under main table body (apron & bed)
  ctx.save();
  ctx.translate(256, 128);
  ctx.scale(1.9, 1.0);
  const grad = ctx.createRadialGradient(0, 0, 18, 0, 0, 118);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.94)');
  grad.addColorStop(0.38, 'rgba(0, 0, 0, 0.82)');
  grad.addColorStop(0.72, 'rgba(0, 0, 0, 0.38)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(-134, -128, 268, 256);
  ctx.restore();

  // 2. Focused dark contact shadow discs under the 4 turned table legs
  // Table legs are at x = ±1.11, z = ±0.565 over a 3.6m x 2.2m contact plane
  const legCoords = [
    [98, 62],
    [414, 62],
    [98, 194],
    [414, 194],
  ];
  for (const [lx, lz] of legCoords) {
    const legGrad = ctx.createRadialGradient(lx, lz, 3, lx, lz, 36);
    legGrad.addColorStop(0, 'rgba(0, 0, 0, 0.96)');
    legGrad.addColorStop(0.35, 'rgba(0, 0, 0, 0.82)');
    legGrad.addColorStop(0.7, 'rgba(0, 0, 0, 0.35)');
    legGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = legGrad;
    ctx.beginPath();
    ctx.arc(lx, lz, 36, 0, Math.PI * 2);
    ctx.fill();
  }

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

function drawShamrock(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.rotate(-Math.PI / 2 + (i - 1) * ((Math.PI * 2) / 3));
    ctx.beginPath();
    ctx.arc(size * 0.42, -size * 0.18, size * 0.36, 0, Math.PI * 2);
    ctx.arc(size * 0.42, size * 0.18, size * 0.36, 0, Math.PI * 2);
    ctx.moveTo(0, 0);
    ctx.lineTo(size * 0.42, -size * 0.38);
    ctx.lineTo(size * 0.42, size * 0.38);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, size * 0.1);
  ctx.quadraticCurveTo(size * 0.08, size * 0.72, -size * 0.18, size * 1.05);
  ctx.stroke();
  ctx.restore();
}

export function createWidePlankFloorTexture(maxAnisotropy: number): {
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

  // Deep beveled seam background
  cCtx.fillStyle = '#140A05';
  cCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#EAEAEA';
  rCtx.fillRect(0, 0, S, S);

  const rows = 4;
  const plankH = S / rows;
  const plankW = S;
  const rowOffsets = [0, 0.38, 0.71, 0.19];

  for (let row = 0; row < rows; row++) {
    const offset = rowOffsets[row] * plankW;
    for (let col = -1; col <= 1; col++) {
      const x = col * plankW + offset;
      const y = row * plankH;
      const hash = Math.abs(row * 17 + col * 31) % 7;
      const shift = hash - 3;

      // Warm aged Irish oak / dark chestnut (lifted slightly so it reads rich under ACES tone mapping)
      const r = 88 + shift * 5;
      const g = 52 + shift * 3;
      const b = 27 + shift * 2;
      cCtx.fillStyle = `rgb(${r},${g},${b})`;
      cCtx.fillRect(x + 2, y + 2, plankW - 4, plankH - 4);

      // Subtle warm highlight bevel on top edge & shadow along bottom edge
      cCtx.fillStyle = 'rgba(255, 210, 155, 0.08)';
      cCtx.fillRect(x + 2, y + 2, plankW - 4, 2);
      cCtx.fillStyle = 'rgba(10, 4, 1, 0.24)';
      cCtx.fillRect(x + 2, y + plankH - 5, plankW - 4, 3);

      // Matte-oiled roughness per plank
      const rv = 226 + shift * 4;
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x + 2, y + 2, plankW - 4, plankH - 4);

      // Organic horizontal grain fibers (batched by tone)
      cCtx.fillStyle = 'rgba(18, 8, 3, 0.18)';
      for (let s = 0; s < 18; s++) {
        const gy = y + 6 + s * 6.5 + Math.sin(s * 1.4 + row * 2) * 1.6;
        cCtx.fillRect(x + 4, gy, plankW - 8, s % 3 === 0 ? 1.8 : 1);
      }
      cCtx.fillStyle = 'rgba(235, 178, 118, 0.065)';
      for (let s = 0; s < 9; s++) {
        const gy = y + 10 + s * 12.5;
        cCtx.fillRect(x + 12, gy, plankW - 24, 1.4);
      }

      // Subtle wood knot on alternating planks
      if ((row + Math.abs(col)) % 2 === 0) {
        const kx = x + plankW * (0.28 + ((row * 19) % 45) / 100);
        const ky = y + plankH * (0.34 + ((hash * 13) % 32) / 100);
        cCtx.fillStyle = 'rgba(22, 10, 4, 0.42)';
        cCtx.beginPath();
        cCtx.ellipse(kx, ky, 13, 5.5, 0.08, 0, Math.PI * 2);
        cCtx.fill();
        cCtx.strokeStyle = 'rgba(28, 13, 5, 0.25)';
        cCtx.lineWidth = 1.4;
        cCtx.beginPath();
        cCtx.ellipse(kx, ky, 22, 8.5, 0.05, 0, Math.PI * 2);
        cCtx.stroke();
      }

      // Traditional timber dowel pegs near plank butt joints
      cCtx.fillStyle = 'rgba(16, 7, 3, 0.55)';
      for (const px of [x + 14, x + plankW - 14]) {
        for (const py of [y + 24, y + plankH - 24]) {
          cCtx.beginPath();
          cCtx.arc(px, py, 2.8, 0, Math.PI * 2);
          cCtx.fill();
        }
      }
    }
  }

  // Across a 24x24m floor: ~2.4m long x ~0.375m wide authentic pub planks
  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(10, 16);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(10, 16);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

export function createMossPlasterTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2E5037';
  ctx.fillRect(0, 0, S, S);

  // Soft aged lime-plaster mottling (wrapped across tile edges)
  const blotches: [string, number][] = [
    ['rgba(26, 52, 34, 0.16)', 34],
    ['rgba(72, 108, 76, 0.12)', 28],
    ['rgba(82, 92, 54, 0.08)', 24],
  ];
  for (let b = 0; b < 36; b++) {
    const [color, rad] = blotches[b % blotches.length];
    const bx = (b * 79) % S;
    const by = (b * 131) % S;
    const r = rad + (b % 18);
    ctx.fillStyle = color;
    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        if (bx + ox + r < 0 || bx + ox - r > S || by + oy + r < 0 || by + oy - r > S) continue;
        ctx.beginPath();
        ctx.arc(bx + ox, by + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Fine matte plaster speckles
  ctx.fillStyle = 'rgba(0, 0, 0, 0.07)';
  for (let i = 0; i < 650; i++) {
    ctx.fillRect((i * 53) % S, (i * 97) % S, 2, 1.5);
  }
  ctx.fillStyle = 'rgba(225, 240, 215, 0.035)';
  for (let i = 0; i < 400; i++) {
    ctx.fillRect((i * 83) % S, (i * 47) % S, 1.5, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 2);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createBrownLeatherTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#6B391C';
  ctx.fillRect(0, 0, S, S);

  // Subtle warm cognac patina clouds
  for (let i = 0; i < 18; i++) {
    const x = (i * 89) % S;
    const y = (i * 61) % S;
    const r = 32 + (i % 24);
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(155, 92, 48, 0.22)' : 'rgba(42, 18, 7, 0.22)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine pebbled saddle leather grain (batched paths)
  ctx.fillStyle = 'rgba(255, 224, 188, 0.06)';
  ctx.beginPath();
  for (let i = 0; i < 1800; i += 2) {
    const x = (i * 73) % S;
    const y = (i * 139) % S;
    ctx.moveTo(x + 1.4, y);
    ctx.arc(x, y, 1.4, 0, Math.PI * 2);
  }
  ctx.fill();

  ctx.fillStyle = 'rgba(22, 9, 3, 0.22)';
  ctx.beginPath();
  for (let i = 1; i < 1800; i += 2) {
    const x = (i * 73) % S;
    const y = (i * 139) % S;
    ctx.moveTo(x + 1.3, y);
    ctx.arc(x, y, 1.3, 0, Math.PI * 2);
  }
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createTuftedLeatherTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const S = 256;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = S;
  cCanvas.height = S;
  const ctx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = S;
  bCanvas.height = S;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#6A381C';
  ctx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#A8A8A8';
  bCtx.fillRect(0, 0, S, S);

  const cell = 64;
  const half = cell * 0.5;

  // Puffy diamond cushion highlights
  for (let gy = -half; gy <= S + half; gy += half) {
    const row = Math.round(gy / half);
    const xOff = (Math.abs(row) % 2) * half;
    for (let gx = -cell; gx <= S + cell; gx += cell) {
      const cx = gx + xOff;
      const cy = gy;
      const grad = ctx.createRadialGradient(cx, cy - 4, 2, cx, cy, half * 0.92);
      grad.addColorStop(0, 'rgba(168, 102, 54, 0.36)');
      grad.addColorStop(0.65, 'rgba(106, 56, 28, 0.0)');
      grad.addColorStop(1, 'rgba(32, 13, 5, 0.42)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, half * 0.92, 0, Math.PI * 2);
      ctx.fill();

      const bGrad = bCtx.createRadialGradient(cx, cy, 2, cx, cy, half * 0.9);
      bGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      bGrad.addColorStop(1, 'rgba(40, 40, 40, 0.85)');
      bCtx.fillStyle = bGrad;
      bCtx.beginPath();
      bCtx.arc(cx, cy, half * 0.9, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  // Diagonal tuft crease folds
  ctx.strokeStyle = 'rgba(28, 11, 4, 0.58)';
  ctx.lineWidth = 2.4;
  bCtx.strokeStyle = '#202020';
  bCtx.lineWidth = 3;
  for (let i = -S; i <= S * 2; i += cell) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + S, S);
    ctx.moveTo(i, S);
    ctx.lineTo(i + S, 0);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(i, 0);
    bCtx.lineTo(i + S, S);
    bCtx.moveTo(i, S);
    bCtx.lineTo(i + S, 0);
    bCtx.stroke();
  }

  // Recessed leather tuft buttons at intersections
  for (let gy = 0; gy <= S; gy += half) {
    const row = Math.round(gy / half);
    const xOff = (Math.abs(row) % 2) * half;
    for (let gx = -half; gx <= S + half; gx += cell) {
      const bx = gx + xOff;
      ctx.fillStyle = '#261006';
      ctx.beginPath();
      ctx.arc(bx, gy, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8C522B';
      ctx.beginPath();
      ctx.arc(bx - 1, gy - 1, 2.6, 0, Math.PI * 2);
      ctx.fill();

      bCtx.fillStyle = '#080808';
      bCtx.beginPath();
      bCtx.arc(bx, gy, 5.8, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3.4, 1.15);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3.4, 1.15);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createIrishPubRugTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Deep emerald Irish wool base
  ctx.fillStyle = '#173824';
  ctx.fillRect(0, 0, W, H);

  // Tartan bands (oxblood burgundy & dark forest-charcoal)
  const step = 64;
  ctx.fillStyle = 'rgba(92, 24, 24, 0.56)';
  for (let x = 20; x < W - 20; x += step) ctx.fillRect(x, 18, 22, H - 36);
  for (let y = 20; y < H - 20; y += step) ctx.fillRect(18, y, W - 36, 20);

  ctx.fillStyle = 'rgba(12, 24, 18, 0.5)';
  for (let x = 50; x < W - 20; x += step) ctx.fillRect(x, 18, 12, H - 36);
  for (let y = 48; y < H - 20; y += step) ctx.fillRect(18, y, W - 36, 12);

  // Crisp antique-gold tartan overcheck lines
  ctx.fillStyle = 'rgba(212, 168, 67, 0.58)';
  for (let x = 30; x < W - 20; x += step) ctx.fillRect(x, 18, 2.5, H - 36);
  for (let y = 29; y < H - 20; y += step) ctx.fillRect(18, y, W - 36, 2.5);

  // Outer burgundy & gold woven border
  ctx.strokeStyle = '#3B1514';
  ctx.lineWidth = 24;
  ctx.strokeRect(12, 12, W - 24, H - 24);
  ctx.strokeStyle = '#C99A3E';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(22, 22, W - 44, H - 44);

  // Subtle woven fabric horizontal grain
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  for (let y = 0; y < H; y += 3) {
    ctx.fillRect(0, y, W, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createIrishPubPosterTexture(
  variant: 0 | 1 | 2,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const W = 512;
  const H = 640;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const bgColors = ['#183825', '#1C1410', '#E8D8B8'];
  ctx.fillStyle = bgColors[variant];
  ctx.fillRect(0, 0, W, H);

  // Vintage double border
  const borderCol = variant === 2 ? '#3A1F10' : '#D4A843';
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 8;
  ctx.strokeRect(22, 22, W - 44, H - 44);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  ctx.textAlign = 'center';

  if (variant === 0) {
    // Classic Irish Public House shamrock poster
    ctx.strokeStyle = 'rgba(212, 168, 67, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 0.42, 118, 0, Math.PI * 2);
    ctx.stroke();
    drawShamrock(ctx, W * 0.5, H * 0.41, 78, '#D4A843');

    ctx.fillStyle = '#F7EBD0';
    ctx.font = '700 42px Outfit, sans-serif';
    ctx.fillText("O'MALLEY'S", W * 0.5, H * 0.72);
    ctx.fillStyle = '#D4A843';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('PUBLIC HOUSE · DUBLIN', W * 0.5, H * 0.79);
    ctx.fillStyle = '#C9D8C5';
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('EST. 1894', W * 0.5, H * 0.86);
  } else if (variant === 1) {
    // Dublin Dry Stout pint poster
    ctx.fillStyle = '#2A1D15';
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 0.4, 130, 0, Math.PI * 2);
    ctx.fill();

    // Tulip pint glass silhouette
    ctx.fillStyle = '#0D0907';
    ctx.beginPath();
    ctx.moveTo(W * 0.39, H * 0.25);
    ctx.quadraticCurveTo(W * 0.36, H * 0.36, W * 0.41, H * 0.56);
    ctx.lineTo(W * 0.59, H * 0.56);
    ctx.quadraticCurveTo(W * 0.64, H * 0.36, W * 0.61, H * 0.25);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#D4A843';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Creamy foam head
    ctx.fillStyle = '#F5E6C4';
    ctx.fillRect(W * 0.395, H * 0.25, W * 0.21, 34);

    // Subtle ruby highlight inside stout
    ctx.fillStyle = 'rgba(180, 83, 9, 0.32)';
    ctx.fillRect(W * 0.44, H * 0.36, 12, 95);

    ctx.fillStyle = '#F5E6C4';
    ctx.font = '700 40px Outfit, sans-serif';
    ctx.fillText('DUBLIN STOUT', W * 0.5, H * 0.72);
    ctx.fillStyle = '#D4A843';
    ctx.font = '600 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('CHOPE ESCURO · NA PRESSÃO', W * 0.5, H * 0.8);
  } else {
    // Vintage cream Irish Whiskey Reserve poster
    ctx.fillStyle = '#1E3D29';
    ctx.beginPath();
    ctx.moveTo(W * 0.5, H * 0.2);
    ctx.lineTo(W * 0.74, H * 0.41);
    ctx.lineTo(W * 0.5, H * 0.62);
    ctx.lineTo(W * 0.26, H * 0.41);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#B8892E';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#E8D8B8';
    ctx.font = '700 54px Outfit, sans-serif';
    ctx.fillText('XII', W * 0.5, H * 0.43);
    ctx.fillStyle = '#D4A843';
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('AGED IN OAK', W * 0.5, H * 0.49);

    ctx.fillStyle = '#2B160B';
    ctx.font = '700 38px Outfit, sans-serif';
    ctx.fillText('IRISH WHISKEY', W * 0.5, H * 0.73);
    ctx.fillStyle = '#6B3410';
    ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('TRIPLE DISTILLED RESERVE', W * 0.5, H * 0.81);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createDartboardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const S = 256;
  const cx = S * 0.5;
  const cy = S * 0.5;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#141414';
  ctx.fillRect(0, 0, S, S);

  const nums = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  const step = (Math.PI * 2) / 20;
  const rOuter = 96;
  const rDoubleIn = 88;
  const rTrebleOut = 60;
  const rTrebleIn = 52;

  for (let i = 0; i < 20; i++) {
    const a0 = -Math.PI / 2 + (i - 0.5) * step;
    const a1 = a0 + step;
    const isEven = i % 2 === 0;

    // Outer double ring
    ctx.fillStyle = isEven ? '#B91C1C' : '#15803D';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, rOuter, a0, a1);
    ctx.closePath();
    ctx.fill();

    // Outer single
    ctx.fillStyle = isEven ? '#181818' : '#E9DEC5';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, rDoubleIn, a0, a1);
    ctx.closePath();
    ctx.fill();

    // Treble ring
    ctx.fillStyle = isEven ? '#B91C1C' : '#15803D';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, rTrebleOut, a0, a1);
    ctx.closePath();
    ctx.fill();

    // Inner single
    ctx.fillStyle = isEven ? '#181818' : '#E9DEC5';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, rTrebleIn, a0, a1);
    ctx.closePath();
    ctx.fill();

    // Radial wire
    ctx.strokeStyle = 'rgba(212, 185, 120, 0.72)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a0) * rOuter, cy + Math.sin(a0) * rOuter);
    ctx.stroke();

    // Outer ring number
    const mid = (a0 + a1) * 0.5;
    ctx.fillStyle = '#F5EEDC';
    ctx.font = '700 13px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(nums[i]), cx + Math.cos(mid) * 111, cy + Math.sin(mid) * 111);
  }

  // Bullseye
  ctx.fillStyle = '#15803D';
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#B91C1C';
  ctx.beginPath();
  ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createPubSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 128;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#173623';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#D4A843';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, W - 32, H - 32);

  drawShamrock(ctx, 56, 62, 20, '#D4A843');
  drawShamrock(ctx, W - 56, 62, 20, '#D4A843');

  ctx.textAlign = 'center';
  ctx.fillStyle = '#F7E7BE';
  ctx.font = '700 32px Outfit, sans-serif';
  ctx.fillText('THE SHAMROCK PINT', W * 0.5, 62);
  ctx.fillStyle = '#D4A843';
  ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('IRISH PUB & BILLIARDS · EST. 1894', W * 0.5, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createTiffanyShadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 256;
  const H = 128;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const cols = 12;
  const cw = W / cols;

  // Top amber-gold band, mid emerald-glass band, lower warm honey border
  for (let c = 0; c < cols; c++) {
    const x = c * cw;
    ctx.fillStyle = c % 2 === 0 ? '#D99B38' : '#E6B450';
    ctx.fillRect(x, 0, cw, 38);

    ctx.fillStyle = c % 2 === 0 ? '#145A38' : '#1B6E46';
    ctx.fillRect(x, 38, cw, 58);

    ctx.fillStyle = c % 2 === 0 ? '#C97A22' : '#E0A13B';
    ctx.fillRect(x, 96, cw, 32);

    // Warm ruby/amber diamond accent inside emerald row
    if (c % 2 === 0) {
      ctx.fillStyle = '#B84A24';
      ctx.beginPath();
      ctx.moveTo(x + cw * 0.5, 50);
      ctx.lineTo(x + cw * 0.82, 67);
      ctx.lineTo(x + cw * 0.5, 84);
      ctx.lineTo(x + cw * 0.18, 67);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Dark lead cames
  ctx.strokeStyle = '#18120D';
  ctx.lineWidth = 3;
  for (let c = 0; c <= cols; c++) {
    ctx.beginPath();
    ctx.moveTo(c * cw, 0);
    ctx.lineTo(c * cw, H);
    ctx.stroke();
  }
  for (const y of [38, 96, 124]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createExposedBrickTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const S = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = S;
  cCanvas.height = S;
  const ctx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = S;
  bCanvas.height = S;
  const bCtx = bCanvas.getContext('2d')!;

  // Warm sandy aged mortar background
  ctx.fillStyle = '#B8A58E';
  ctx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#383838';
  bCtx.fillRect(0, 0, S, S);

  const rows = 12;
  const cols = 6;
  const rowH = S / rows;
  const colW = S / cols;
  const gap = 4;

  const palette: [number, number, number][] = [
    [156, 72, 48],
    [142, 62, 42],
    [168, 86, 56],
    [130, 56, 38],
    [162, 78, 52],
    [118, 54, 40],
  ];

  for (let r = 0; r < rows; r++) {
    const xOff = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + xOff + gap * 0.5;
      const by = r * rowH + gap * 0.5;
      const bw = colW - gap;
      const bh = rowH - gap;
      const hash = Math.abs(r * 23 + (c + 2) * 41);
      const [br, bg, bb] = palette[hash % palette.length];
      const jitter = (hash % 5) * 4 - 8;

      ctx.fillStyle = `rgb(${br + jitter},${bg + jitter},${bb + Math.round(jitter * 0.6)})`;
      ctx.fillRect(bx, by, bw, bh);

      // Subtle warm highlight & lower kiln shadow on each brick
      ctx.fillStyle = 'rgba(255, 224, 190, 0.09)';
      ctx.fillRect(bx, by, bw, 3);
      ctx.fillStyle = 'rgba(35, 14, 8, 0.22)';
      ctx.fillRect(bx, by + bh - 4, bw, 4);

      const bv = 175 + ((hash % 4) - 1) * 14;
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
    }
  }

  // Batched weathered clay speckles across bricks
  ctx.fillStyle = 'rgba(40, 18, 10, 0.16)';
  for (let i = 0; i < 900; i++) {
    ctx.fillRect((i * 71) % S, (i * 113) % S, 3, 2);
  }
  ctx.fillStyle = 'rgba(230, 200, 165, 0.09)';
  for (let i = 0; i < 500; i++) {
    ctx.fillRect((i * 97) % S, (i * 61) % S, 2, 2);
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(5.5, 1.5);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(5.5, 1.5);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createBotecoTileTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  // Soft grey cement grout
  ctx.fillStyle = '#AFA89B';
  ctx.fillRect(0, 0, S, S);

  const count = 8;
  const step = S / count;

  for (let r = 0; r < count; r++) {
    const isTopBorder = r === 0;
    const isAccentRow = r === 1;
    for (let c = 0; c < count; c++) {
      const x = c * step;
      const y = r * step;
      const shade = ((r * 5 + c * 11) % 3) * 3 - 3;

      // Off-white glazed ceramic tile base
      ctx.fillStyle = `rgb(${232 + shade},${226 + shade},${212 + shade})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);

      if (isTopBorder) {
        // Classic retro cobalt-blue top border tile with diamond center
        ctx.fillStyle = '#1E5278';
        ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
        ctx.strokeStyle = '#E8DFCA';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 8, y + 8, step - 16, step - 16);
        ctx.fillStyle = '#E8DFCA';
        ctx.beginPath();
        ctx.moveTo(x + step * 0.5, y + 14);
        ctx.lineTo(x + step - 14, y + step * 0.5);
        ctx.lineTo(x + step * 0.5, y + step - 14);
        ctx.lineTo(x + 14, y + step * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#D49B1A';
        ctx.beginPath();
        ctx.arc(x + step * 0.5, y + step * 0.5, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (isAccentRow && (c + r) % 2 === 0) {
        // Subtle blue-green diamond dot beneath the decorative frieze
        ctx.fillStyle = '#25607A';
        ctx.beginPath();
        ctx.moveTo(x + step * 0.5, y + 20);
        ctx.lineTo(x + step - 20, y + step * 0.5);
        ctx.lineTo(x + step * 0.5, y + step - 20);
        ctx.lineTo(x + 20, y + step * 0.5);
        ctx.closePath();
        ctx.fill();
      }

      // Soft ceramic glaze sheen on top edge
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(x + 3, y + 3, step - 6, 4);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
      ctx.fillRect(x + 3, y + step - 6, step - 6, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(6, 1);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createHydraulicTileFloorTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const S = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = S;
  cCanvas.height = S;
  const ctx = cCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = S;
  rCanvas.height = S;
  const rCtx = rCanvas.getContext('2d')!;

  // Grout background
  ctx.fillStyle = '#6E655A';
  ctx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#DFDFDF';
  rCtx.fillRect(0, 0, S, S);

  const cells = 2;
  const tile = S / cells;
  const half = tile * 0.5;

  for (let gy = 0; gy < cells; gy++) {
    for (let gx = 0; gx < cells; gx++) {
      const ox = gx * tile;
      const oy = gy * tile;
      const cx = ox + half;
      const cy = oy + half;

      // Warm cream hydraulic cement body
      ctx.fillStyle = '#D8CBB2';
      ctx.fillRect(ox + 3, oy + 3, tile - 6, tile - 6);

      // Matte hydraulic cement surface in roughness map
      const rv = (gx + gy) % 2 === 0 ? 228 : 236;
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(ox + 3, oy + 3, tile - 6, tile - 6);

      // Outer charcoal-teal hairline frame
      ctx.strokeStyle = '#2B3A3B';
      ctx.lineWidth = 4;
      ctx.strokeRect(ox + 12, oy + 12, tile - 24, tile - 24);

      // Quarter-circle corner arcs (form full circles across 4 adjoining tiles)
      const corners: [number, number][] = [
        [ox + 3, oy + 3],
        [ox + tile - 3, oy + 3],
        [ox + tile - 3, oy + tile - 3],
        [ox + 3, oy + tile - 3],
      ];
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox + 3, oy + 3, tile - 6, tile - 6);
      ctx.clip();
      for (const [px, py] of corners) {
        ctx.fillStyle = '#235347';
        ctx.beginPath();
        ctx.arc(px, py, 44, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#C9963B';
        ctx.beginPath();
        ctx.arc(px, py, 20, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Central terracotta & boteco-green 8-point rosette star
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        ctx.fillStyle = '#9E4330';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(22, -32, 0, -82);
        ctx.quadraticCurveTo(-22, -32, 0, 0);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
        ctx.fillStyle = '#265345';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(16, -24, 0, -64);
        ctx.quadraticCurveTo(-16, -24, 0, 0);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#E6D9BE';
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#C9963B';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Subtle foot-traffic patina
  ctx.fillStyle = 'rgba(42, 30, 20, 0.06)';
  for (let i = 0; i < 700; i++) {
    ctx.fillRect((i * 83) % S, (i * 127) % S, 3, 2);
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(24, 24);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(24, 24);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

export function createBotecoMatTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Simple rustic woven sisal/jute mat with dark olive-brown trim
  ctx.fillStyle = '#5C4A36';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(225, 198, 155, 0.14)';
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1.5);
  ctx.fillStyle = 'rgba(28, 18, 10, 0.2)';
  for (let x = 0; x < W; x += 6) ctx.fillRect(x, 0, 1.5, H);

  ctx.strokeStyle = '#2A231B';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, W - 22, H - 22);
  ctx.strokeStyle = '#8F7759';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(26, 26, W - 52, H - 52);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createBotecoPosterTexture(
  variant: 0 | 1 | 2,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const W = 512;
  const H = 640;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const bgs = ['#EAB308', '#EFE2C2', '#14532D'];
  ctx.fillStyle = bgs[variant];
  ctx.fillRect(0, 0, W, H);

  const border = variant === 0 ? '#991B1B' : variant === 1 ? '#17403A' : '#F3D26B';
  ctx.strokeStyle = border;
  ctx.lineWidth = 14;
  ctx.strokeRect(20, 20, W - 40, H - 40);
  ctx.lineWidth = 3;
  ctx.strokeRect(40, 40, W - 80, H - 80);

  // Corner enamel-tin rivets
  ctx.fillStyle = '#3B2F26';
  for (const rx of [32, W - 32]) {
    for (const ry of [32, H - 32]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.textAlign = 'center';

  if (variant === 0) {
    // "CERVEJA ESTUPIDAMENTE GELADA" retro yellow/red tin sign
    ctx.fillStyle = '#991B1B';
    ctx.fillRect(52, 68, W - 104, 62);
    ctx.fillStyle = '#FEF3C7';
    ctx.font = '700 32px Outfit, sans-serif';
    ctx.fillText('AQUI TEM', W * 0.5, 110);

    // Classic copo americano silhouette
    ctx.fillStyle = '#D97706';
    ctx.beginPath();
    ctx.moveTo(W * 0.37, H * 0.3);
    ctx.lineTo(W * 0.42, H * 0.58);
    ctx.lineTo(W * 0.58, H * 0.58);
    ctx.lineTo(W * 0.63, H * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#FFFDF5';
    ctx.fillRect(W * 0.372, H * 0.28, W * 0.256, 38);

    ctx.fillStyle = '#7F1D1D';
    ctx.font = '700 44px Outfit, sans-serif';
    ctx.fillText('CERVEJA', W * 0.5, H * 0.72);
    ctx.fillStyle = '#1E293B';
    ctx.font = '700 28px Outfit, sans-serif';
    ctx.fillText('ESTUPIDAMENTE', W * 0.5, H * 0.79);
    ctx.fillStyle = '#991B1B';
    ctx.font = '700 42px Outfit, sans-serif';
    ctx.fillText('GELADA!', W * 0.5, H * 0.87);
  } else if (variant === 1) {
    // "FIADO SÓ AMANHÃ" classic Brazilian bar plaque
    ctx.fillStyle = '#A8241C';
    ctx.beginPath();
    ctx.ellipse(W * 0.5, H * 0.26, 150, 54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FAF0D7';
    ctx.font = '700 32px Outfit, sans-serif';
    ctx.fillText('AVISO', W * 0.5, H * 0.28);

    ctx.fillStyle = '#17403A';
    ctx.font = '700 66px Outfit, sans-serif';
    ctx.fillText('FIADO', W * 0.5, H * 0.49);
    ctx.fillStyle = '#A8241C';
    ctx.font = '700 40px Outfit, sans-serif';
    ctx.fillText('SÓ', W * 0.5, H * 0.58);
    ctx.fillStyle = '#17403A';
    ctx.font = '700 58px Outfit, sans-serif';
    ctx.fillText('AMANHÃ', W * 0.5, H * 0.69);

    ctx.fillStyle = '#5C4A36';
    ctx.fillRect(110, H * 0.75, W - 220, 4);
    ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('GRATO · A GERÊNCIA', W * 0.5, H * 0.83);
  } else {
    // "SINUCA · MESA OFICIAL" retro green/gold tin sign
    ctx.fillStyle = '#0B120E';
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 0.37, 88, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F3D26B';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = '#FAF0D7';
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 0.37, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0B120E';
    ctx.font = '700 56px Outfit, sans-serif';
    ctx.fillText('8', W * 0.5, H * 0.4);

    ctx.fillStyle = '#FAF0D7';
    ctx.font = '700 44px Outfit, sans-serif';
    ctx.fillText('SINUCA', W * 0.5, H * 0.67);
    ctx.fillStyle = '#F3D26B';
    ctx.font = '700 28px Outfit, sans-serif';
    ctx.fillText('MESA OFICIAL', W * 0.5, H * 0.74);
    ctx.fillStyle = '#D1FAE5';
    ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('QUEM PERDE PAGA A FICHA', W * 0.5, H * 0.84);
  }

  // Subtle distressed vintage patina
  ctx.fillStyle = 'rgba(45, 28, 14, 0.08)';
  for (let i = 0; i < 240; i++) {
    ctx.fillRect((i * 89) % W, (i * 137) % H, 4, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createBotecoSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 128;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#EFE2C2';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#991B1B';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  ctx.strokeStyle = '#14532D';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, W - 36, H - 36);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#991B1B';
  ctx.font = '700 32px Outfit, sans-serif';
  ctx.fillText('BAR E BILHAR SÃO JORGE', W * 0.5, 62);
  ctx.fillStyle = '#14532D';
  ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PETISCOS · CERVEJA GELADA · DESDE 1978', W * 0.5, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createBotecoMenuTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 384;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Chalkboard slate
  ctx.fillStyle = '#1B231E';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#E8DFC8';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, W - 32, H - 32);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FACC15';
  ctx.font = '700 28px Outfit, sans-serif';
  ctx.fillText('CARDÁPIO DO DIA', W * 0.5, 64);
  ctx.fillStyle = '#E8DFC8';
  ctx.fillRect(64, 78, W - 128, 2);

  const items: [string, string][] = [
    ['Cerveja 600ml', 'R$ 16'],
    ['Torresmo', 'R$ 28'],
    ['Bolinho Bacalhau', 'R$ 34'],
    ['Pastel de Carne', 'R$ 12'],
    ['Coxinha', 'R$ 10'],
    ['Caipirinha', 'R$ 20'],
    ['Cachaça Dose', 'R$ 10'],
    ['Ficha Sinuca', 'R$ 3'],
  ];
  ctx.font = '600 21px "Plus Jakarta Sans", sans-serif';
  items.forEach(([name, price], i) => {
    const y = 132 + i * 44;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#F3EFE4';
    ctx.fillText(name, 38, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FDE047';
    ctx.fillText(price, W - 38, y);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createBotecoScoreboardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1B231E';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#6E4124';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, W - 16, H - 16);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FACC15';
  ctx.font = '700 24px Outfit, sans-serif';
  ctx.fillText('PLACAR DA SINUCA', W * 0.5, 48);

  const labels = ['CASA', 'VISITA'];
  labels.forEach((lbl, idx) => {
    const y = 118 + idx * 68;
    ctx.fillStyle = '#F3EFE4';
    ctx.font = '700 18px Outfit, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(lbl, 34, y + 6);

    ctx.fillStyle = '#D1D5DB';
    ctx.fillRect(118, y - 2, W - 154, 4);
    for (let i = 0; i < 8; i++) {
      const bx = i < 4 ? 142 + i * 28 : W - 58 - (7 - i) * 28;
      ctx.fillStyle = idx === 0 ? '#EAB308' : '#22C55E';
      ctx.beginPath();
      ctx.arc(bx, y, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function drawRoundedPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function createNeonCheckerFloorTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const S = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = S;
  cCanvas.height = S;
  const ctx = cCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = S;
  rCanvas.height = S;
  const rCtx = rCanvas.getContext('2d')!;

  // Dark glossy grout base
  ctx.fillStyle = '#05040A';
  ctx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#C8C8C8';
  rCtx.fillRect(0, 0, S, S);

  const half = S / 2;
  const gap = 4;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const isLight = (row + col) % 2 === 0;
      const x = col * half + gap;
      const y = row * half + gap;
      const sz = half - gap * 2;

      const grad = ctx.createLinearGradient(x, y, x + sz, y + sz);
      if (isLight) {
        // Moody smoky-slate vinyl tile so checker reads crisply without harsh floor glare
        grad.addColorStop(0, '#48445E');
        grad.addColorStop(0.5, '#39354D');
        grad.addColorStop(1, '#2D2A3E');
      } else {
        // Jet-obsidian vinyl tile with faint violet depth
        grad.addColorStop(0, '#130F21');
        grad.addColorStop(0.5, '#0B0814');
        grad.addColorStop(1, '#07050E');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, sz, sz);

      // Subtle glossy edge bevel catching neon bounce
      ctx.strokeStyle = isLight ? 'rgba(180, 195, 235, 0.14)' : 'rgba(130, 95, 210, 0.12)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, sz - 4, sz - 4);

      // Fine waxed polish speckle
      ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.03)' : 'rgba(120, 220, 255, 0.025)';
      for (let i = 0; i < 90; i++) {
        const px = x + ((i * 53 + row * 97 + col * 31) % (sz - 6));
        const py = y + ((i * 89 + row * 41 + col * 73) % (sz - 6));
        ctx.fillRect(px, py, 3, 2);
      }

      // Matte vinyl floor roughness without harsh specular hotspots
      const rv = isLight ? 218 : 232;
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x, y, sz, sz);
      rCtx.fillStyle = isLight ? 'rgb(212,212,212)' : 'rgb(228,228,228)';
      for (let i = 0; i < 45; i++) {
        const px = x + ((i * 67 + row * 29) % (sz - 12));
        const py = y + ((i * 113 + col * 59) % (sz - 12));
        rCtx.fillRect(px, py, 12, 4);
      }
    }
  }

  // Across a 24x24m floor: repeat 18x18 => ~0.66m classic bold 80s checker squares
  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(18, 18);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(18, 18);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

export function createNeonRugTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 320;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createRadialGradient(W * 0.5, H * 0.5, 30, W * 0.5, H * 0.5, W * 0.6);
  bg.addColorStop(0, '#140C28');
  bg.addColorStop(0.7, '#0B0717');
  bg.addColorStop(1, '#06040D');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Crisp subtle synthwave grid
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.16)';
  ctx.lineWidth = 1.2;
  for (let x = 32; x < W; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 14);
    ctx.lineTo(x, H - 14);
    ctx.stroke();
  }
  for (let y = 32; y < H; y += 32) {
    ctx.beginPath();
    ctx.moveTo(14, y);
    ctx.lineTo(W - 14, y);
    ctx.stroke();
  }

  // Dual neon perimeter trim
  ctx.strokeStyle = '#FF2BD6';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  ctx.strokeStyle = '#00F0FF';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(22, 22, W - 44, H - 44);

  // Corner synth triangles
  ctx.fillStyle = 'rgba(168, 85, 247, 0.35)';
  const corners: [number, number, number, number][] = [
    [22, 22, 1, 1],
    [W - 22, 22, -1, 1],
    [22, H - 22, 1, -1],
    [W - 22, H - 22, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + dx * 32, cy);
    ctx.lineTo(cx, cy + dy * 32);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createNeonWallPanelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0D091A';
  ctx.fillRect(0, 0, S, S);

  // Sleek vertical ribbed/fluted dark acoustic panels
  const ribs = 16;
  const rw = S / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * rw;
    const g = ctx.createLinearGradient(x, 0, x + rw, 0);
    g.addColorStop(0, '#05030B');
    g.addColorStop(0.28, '#1B1430');
    g.addColorStop(0.55, '#120C22');
    g.addColorStop(0.85, '#07040F');
    g.addColorStop(1, '#040208');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, rw, S);
  }

  // Subtle horizontal chrome seam
  ctx.fillStyle = 'rgba(168, 85, 247, 0.14)';
  ctx.fillRect(0, S * 0.5 - 1, S, 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 1);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createNeonBackbarTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Vibrant horizontal synthwave magenta -> electric purple -> cyan backlit acrylic panel
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#FF1FB8');
  grad.addColorStop(0.32, '#9333EA');
  grad.addColorStop(0.68, '#4F46E5');
  grad.addColorStop(1, '#00E5FF');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Soft dark vignette framing so bottles pop clearly without blinding glare
  const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, W * 0.56);
  vig.addColorStop(0, 'rgba(255, 255, 255, 0.06)');
  vig.addColorStop(0.6, 'rgba(12, 6, 26, 0.42)');
  vig.addColorStop(1, 'rgba(5, 2, 12, 0.84)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // Subtle retro horizontal scanlines & grid
  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  for (let y = 0; y < H; y += 8) {
    ctx.fillRect(0, y, W, 1.5);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x <= W; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createNeonPosterTexture(
  variant: 0 | 1 | 2,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const W = 256;
  const H = 320;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070411';
  ctx.fillRect(0, 0, W, H);

  const glowStroke = (color: string, width: number, draw: () => void) => {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    draw();
    ctx.shadowBlur = 6;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1.5, width * 0.34);
    draw();
    ctx.restore();
  };

  const glowText = (text: string, x: number, y: number, color: string, font: string) => {
    ctx.save();
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.shadowBlur = 4;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(text, x, y);
    ctx.restore();
  };

  const borderColor = variant === 0 ? '#A855F7' : variant === 1 ? '#00F0FF' : '#FF2BD6';
  glowStroke(borderColor, 5, () => {
    drawRoundedPath(ctx, 14, 14, W - 28, H - 28, 18);
    ctx.stroke();
  });

  if (variant === 0) {
    // Retro synthwave striped sun + 8-BALL neon tube art
    const sunGrad = ctx.createLinearGradient(0, 58, 0, 182);
    sunGrad.addColorStop(0, '#FF2BD6');
    sunGrad.addColorStop(0.55, '#A855F7');
    sunGrad.addColorStop(1, '#00F0FF');
    ctx.save();
    ctx.shadowColor = '#FF2BD6';
    ctx.shadowBlur = 16;
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(W * 0.5, 122, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#070411';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(58, 122 + i * 11, 140, 2.5 + i * 0.8);
    }
    glowText('8-BALL', W * 0.5, 226, '#00F0FF', '800 38px Outfit, sans-serif');
    glowText('CLUB 1984', W * 0.5, 268, '#FF2BD6', '700 20px Outfit, sans-serif');
  } else if (variant === 1) {
    // Glowing neon martini glass + COCKTAILS
    glowStroke('#FF2BD6', 5.5, () => {
      ctx.beginPath();
      ctx.moveTo(76, 86);
      ctx.lineTo(180, 86);
      ctx.lineTo(128, 152);
      ctx.closePath();
      ctx.stroke();
    });
    glowStroke('#00F0FF', 5, () => {
      ctx.beginPath();
      ctx.moveTo(128, 152);
      ctx.lineTo(128, 206);
      ctx.moveTo(96, 206);
      ctx.lineTo(160, 206);
      ctx.stroke();
    });
    glowStroke('#A855F7', 4.5, () => {
      ctx.beginPath();
      ctx.arc(140, 108, 9, 0, Math.PI * 2);
      ctx.moveTo(136, 114);
      ctx.lineTo(156, 72);
      ctx.stroke();
    });
    glowText('OPEN', W * 0.5, 248, '#FF2BD6', '800 34px Outfit, sans-serif');
    glowText('DRINKS & POOL', W * 0.5, 280, '#00F0FF', '700 15px Outfit, sans-serif');
  } else {
    // Neon inverted triangle + lightning bolt + SYNTHWAVE
    glowStroke('#00F0FF', 5.5, () => {
      ctx.beginPath();
      ctx.moveTo(64, 78);
      ctx.lineTo(192, 78);
      ctx.lineTo(128, 198);
      ctx.closePath();
      ctx.stroke();
    });
    glowStroke('#FF2BD6', 6, () => {
      ctx.beginPath();
      ctx.moveTo(138, 62);
      ctx.lineTo(106, 130);
      ctx.lineTo(132, 130);
      ctx.lineTo(116, 188);
      ctx.lineTo(154, 116);
      ctx.lineTo(126, 116);
      ctx.closePath();
      ctx.stroke();
    });
    glowText('RETRO', W * 0.5, 236, '#A855F7', '800 36px Outfit, sans-serif');
    glowText('NIGHTS', W * 0.5, 272, '#00F0FF', '700 22px Outfit, sans-serif');
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createNeonSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 128;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#06030E';
  ctx.fillRect(0, 0, W, H);

  // Outer electric-purple neon rounded rectangle + inner cyan accent
  ctx.save();
  ctx.shadowColor = '#A855F7';
  ctx.shadowBlur = 18;
  ctx.strokeStyle = '#A855F7';
  ctx.lineWidth = 6;
  drawRoundedPath(ctx, 10, 10, W - 20, H - 20, 22);
  ctx.stroke();
  ctx.shadowBlur = 4;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  drawRoundedPath(ctx, 10, 10, W - 20, H - 20, 22);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 46px Outfit, sans-serif';
  ctx.shadowColor = '#FF2BD6';
  ctx.shadowBlur = 20;
  ctx.fillStyle = '#FF2BD6';
  ctx.fillText("NEON 80'S", W * 0.5, 50);
  ctx.shadowBlur = 5;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText("NEON 80'S", W * 0.5, 50);

  ctx.font = '700 18px Outfit, sans-serif';
  ctx.shadowColor = '#00F0FF';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#00F0FF';
  ctx.fillText('POOL  •  ARCADE  •  LOUNGE', W * 0.5, 92);
  ctx.shadowBlur = 3;
  ctx.fillStyle = '#E0FCFF';
  ctx.fillText('POOL  •  ARCADE  •  LOUNGE', W * 0.5, 92);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createNeonScoreboardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#06040D';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#A855F7';
  ctx.lineWidth = 6;
  drawRoundedPath(ctx, 10, 10, W - 20, H - 20, 18);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#00F0FF';
  ctx.font = '800 22px Outfit, sans-serif';
  ctx.fillText('HIGH SCORE  •  8-BALL', W * 0.5, 44);

  const panels: { label: string; score: string; color: string; x: number }[] = [
    { label: 'PLAYER 1', score: '04', color: '#00F0FF', x: 142 },
    { label: 'PLAYER 2', score: '03', color: '#FF2BD6', x: 370 },
  ];
  for (const p of panels) {
    ctx.fillStyle = '#0F0A1F';
    drawRoundedPath(ctx, p.x - 94, 72, 188, 146, 14);
    ctx.fill();
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = p.color;
    ctx.font = '700 18px Outfit, sans-serif';
    ctx.fillText(p.label, p.x, 104);

    ctx.save();
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 16;
    ctx.font = '800 68px monospace';
    ctx.fillStyle = p.color;
    ctx.fillText(p.score, p.x, 178);
    ctx.shadowBlur = 3;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(p.score, p.x, 178);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createNeonArcadeScreenTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  const sky = ctx.createLinearGradient(0, 0, 0, S * 0.55);
  sky.addColorStop(0, '#09031C');
  sky.addColorStop(1, '#4C0D6B');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, S, S * 0.55);

  const sun = ctx.createLinearGradient(0, 56, 0, 140);
  sun.addColorStop(0, '#FFE600');
  sun.addColorStop(0.5, '#FF2BD6');
  sun.addColorStop(1, '#A855F7');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(S * 0.5, 118, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0B041B';
  ctx.fillRect(0, S * 0.55, S, S * 0.45);
  ctx.strokeStyle = '#00F0FF';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(S * 0.5, S * 0.55);
    ctx.lineTo((i / 8) * S * 1.8 - S * 0.4, S);
    ctx.stroke();
  }
  for (let y = S * 0.58; y < S; y += 14) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(S, y);
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#00F0FF';
  ctx.font = '800 22px monospace';
  ctx.fillText('SINUCA 84', S * 0.5, 36);
  ctx.fillStyle = '#FF2BD6';
  ctx.font = '700 14px monospace';
  ctx.fillText('INSERT COIN', S * 0.5, 232);

  // Subtle CRT scanlines
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  for (let y = 0; y < S; y += 4) {
    ctx.fillRect(0, y, S, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createIzakayaFloorTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const S = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = S;
  cCanvas.height = S;
  const ctx = cCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = S;
  rCanvas.height = S;
  const rCtx = rCanvas.getContext('2d')!;

  // Dark warm basalt mortar
  ctx.fillStyle = '#120F0C';
  ctx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#DCDCDC';
  rCtx.fillRect(0, 0, S, S);

  const rows = 4;
  const cols = 2;
  const tw = S / cols;
  const th = S / rows;
  const gap = 3;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (tw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * tw + offset + gap;
      const y = r * th + gap;
      const w = tw - gap * 2;
      const h = th - gap * 2;
      const shift = (Math.abs(r * 13 + c * 29) % 5) - 2;

      const baseR = 46 + shift * 4;
      const baseG = 42 + shift * 4;
      const baseB = 38 + shift * 3;
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, `rgb(${baseR + 5},${baseG + 4},${baseB + 3})`);
      g.addColorStop(1, `rgb(${baseR - 4},${baseG - 4},${baseB - 3})`);
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);

      // Subtle mineral flecks & honed stone mottling
      ctx.fillStyle = 'rgba(255, 240, 220, 0.03)';
      for (let i = 0; i < 65; i++) {
        ctx.fillRect(
          x + ((i * 53 + r * 31) % Math.max(4, w - 4)),
          y + ((i * 89 + c * 47 + 1000) % Math.max(4, h - 4)),
          3,
          2,
        );
      }
      ctx.fillStyle = 'rgba(8, 6, 4, 0.08)';
      for (let i = 0; i < 55; i++) {
        ctx.fillRect(
          x + ((i * 71 + c * 19 + 1000) % Math.max(4, w - 6)),
          y + ((i * 37 + r * 61) % Math.max(4, h - 6)),
          5,
          2,
        );
      }

      const rv = 224 + shift * 5;
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x, y, w, h);
    }
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(10, 10);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(10, 10);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

export function createIzakayaTatamiTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 320;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1B1D24';
  ctx.fillRect(0, 0, W, H);

  const panels: [number, number, number, number, boolean][] = [
    [14, 14, 152, H - 28, true],
    [176, 14, 160, H - 28, false],
    [346, 14, 152, H - 28, true],
  ];
  for (const [x, y, w, h, vert] of panels) {
    ctx.fillStyle = vert ? '#9C8E5E' : '#918355';
    ctx.fillRect(x, y, w, h);

    // Fine woven igusa rush lines
    ctx.fillStyle = 'rgba(58, 48, 22, 0.16)';
    if (vert) {
      for (let gx = x; gx < x + w; gx += 3) {
        ctx.fillRect(gx, y, 1.2, h);
      }
      ctx.fillStyle = 'rgba(245, 232, 185, 0.08)';
      for (let gy = y; gy < y + h; gy += 6) {
        ctx.fillRect(x, gy, w, 1);
      }
    } else {
      for (let gy = y; gy < y + h; gy += 3) {
        ctx.fillRect(x, gy, w, 1.2);
      }
      ctx.fillStyle = 'rgba(245, 232, 185, 0.08)';
      for (let gx = x; gx < x + w; gx += 6) {
        ctx.fillRect(gx, y, 1, h);
      }
    }

    // Traditional dark indigo-charcoal heri brocade trim
    ctx.strokeStyle = '#1C1F2A';
    ctx.lineWidth = 10;
    ctx.strokeRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(212, 174, 96, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createWoodSlatsTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const S = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = S;
  cCanvas.height = S;
  const ctx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = S;
  bCanvas.height = S;
  const bCtx = bCanvas.getContext('2d')!;

  // Deep shadow recess behind slats
  ctx.fillStyle = '#140B06';
  ctx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#101010';
  bCtx.fillRect(0, 0, S, S);

  const slatCount = 16;
  const pitch = S / slatCount;
  const slatW = pitch * 0.68;

  for (let i = 0; i < slatCount; i++) {
    const x = i * pitch + (pitch - slatW) * 0.5;
    const shift = (Math.abs(i * 17 + 5) % 5) - 2;
    const r = 132 + shift * 7;
    const g = 86 + shift * 5;
    const b = 46 + shift * 3;

    const grad = ctx.createLinearGradient(x, 0, x + slatW, 0);
    grad.addColorStop(0, `rgb(${r - 22},${g - 16},${b - 10})`);
    grad.addColorStop(0.22, `rgb(${r + 8},${g + 5},${b + 2})`);
    grad.addColorStop(0.75, `rgb(${r},${g},${b})`);
    grad.addColorStop(1, `rgb(${r - 28},${g - 20},${b - 12})`);
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, slatW, S);

    // Fine vertical cedar grain fibers
    ctx.fillStyle = 'rgba(38, 18, 6, 0.16)';
    for (let f = 0; f < 5; f++) {
      const fx = x + 3 + ((f * 4 + i * 3) % Math.max(4, slatW - 6));
      ctx.fillRect(fx, 0, 1.2, S);
    }

    // Crisp raised slat bump height
    const bg = bCtx.createLinearGradient(x, 0, x + slatW, 0);
    bg.addColorStop(0, '#9A9A9A');
    bg.addColorStop(0.15, '#F0F0F0');
    bg.addColorStop(0.85, '#F0F0F0');
    bg.addColorStop(1, '#8A8A8A');
    bCtx.fillStyle = bg;
    bCtx.fillRect(x, 0, slatW, S);
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 1);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(9, 1);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createShojiScreenTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const S = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = S;
  cCanvas.height = S;
  const ctx = cCanvas.getContext('2d')!;

  const eCanvas = document.createElement('canvas');
  eCanvas.width = S;
  eCanvas.height = S;
  const eCtx = eCanvas.getContext('2d')!;

  // Soft warm translucent washi paper backdrop with gentle diffused center glow
  const wg = ctx.createRadialGradient(S * 0.5, S * 0.48, 30, S * 0.5, S * 0.5, S * 0.62);
  wg.addColorStop(0, '#FAF0DA');
  wg.addColorStop(0.65, '#EBD7B2');
  wg.addColorStop(1, '#D3B98C');
  ctx.fillStyle = wg;
  ctx.fillRect(0, 0, S, S);

  const eg = eCtx.createRadialGradient(S * 0.5, S * 0.48, 25, S * 0.5, S * 0.5, S * 0.62);
  eg.addColorStop(0, '#FFE4B0');
  eg.addColorStop(0.68, '#D9A762');
  eg.addColorStop(1, '#8C6232');
  eCtx.fillStyle = eg;
  eCtx.fillRect(0, 0, S, S);

  // Delicate organic washi mulberry fibers
  ctx.strokeStyle = 'rgba(145, 110, 62, 0.1)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 180; i++) {
    const fx = (i * 73) % S;
    const fy = (i * 139) % S;
    const ang = (i % 9) * 0.35;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + Math.cos(ang) * 18, fy + Math.sin(ang) * 18);
    ctx.stroke();
  }

  // Authentic dark-cedar kumiko lattice grid (blocked completely in emissiveMap so wood stays crisp)
  const cols = 4;
  const rows = 5;
  const cw = S / cols;
  const rh = S / rows;

  const drawGrid = (target: CanvasRenderingContext2D, color: string, thick: number, outer: number) => {
    target.fillStyle = color;
    for (let c = 0; c <= cols; c++) {
      const w = c === 0 || c === cols ? outer : thick;
      target.fillRect(c * cw - w * 0.5, 0, w, S);
    }
    for (let r = 0; r <= rows; r++) {
      const h = r === 0 || r === rows ? outer : thick;
      target.fillRect(0, r * rh - h * 0.5, S, h);
    }
  };
  drawGrid(ctx, '#2D1C11', 9, 22);
  drawGrid(eCtx, '#000000', 11, 24);

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 1.35);
  map.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(eCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.repeat.set(6, 1.35);
  emissiveMap.anisotropy = maxAnisotropy;

  return { map, emissiveMap };
}

export function createChochinTexture(
  variant: 'red' | 'yellow',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, S);
  if (variant === 'red') {
    g.addColorStop(0, '#8A1512');
    g.addColorStop(0.28, '#DC2626');
    g.addColorStop(0.55, '#F04438');
    g.addColorStop(0.82, '#C81E1E');
    g.addColorStop(1, '#78120F');
  } else {
    g.addColorStop(0, '#A86414');
    g.addColorStop(0.28, '#F5B83D');
    g.addColorStop(0.55, '#FDE07D');
    g.addColorStop(0.82, '#E59D24');
    g.addColorStop(1, '#8C4E0B');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);

  // Horizontal bamboo chochin rib bands
  ctx.fillStyle = variant === 'red' ? 'rgba(55, 6, 4, 0.42)' : 'rgba(92, 42, 4, 0.34)';
  for (let y = 18; y < S; y += 22) {
    ctx.fillRect(0, y, S, 2.5);
  }

  // Minimalist vertical black sumi-ink kanji calligraphy (repeated on opposite sides of lantern)
  ctx.fillStyle = variant === 'red' ? 'rgba(26, 8, 6, 0.84)' : 'rgba(42, 18, 6, 0.82)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 44px serif';
  const glyph = variant === 'red' ? '酒' : '味';
  ctx.fillText(glyph, S * 0.25, S * 0.48);
  ctx.fillText(glyph, S * 0.75, S * 0.48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createIzakayaPosterTexture(
  variant: 0 | 1 | 2,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const W = 256;
  const H = 320;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#EFE4CC');
  bg.addColorStop(1, '#D9C5A0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#3B281B';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, W - 24, H - 24);

  if (variant === 0) {
    // Crimson sun + misty ink mountains
    ctx.fillStyle = '#B91C1C';
    ctx.beginPath();
    ctx.arc(W * 0.5, 118, 46, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2B2927';
    ctx.beginPath();
    ctx.moveTo(14, 248);
    ctx.lineTo(128, 128);
    ctx.lineTo(242, 248);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#F5ECD8';
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(104, 162);
    ctx.lineTo(120, 155);
    ctx.lineTo(128, 166);
    ctx.lineTo(138, 154);
    ctx.lineTo(152, 162);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(235, 222, 196, 0.55)';
    ctx.fillRect(14, 222, W - 28, 28);
  } else if (variant === 1) {
    // Sumi-e golden moon + vertical ink bamboo stalks
    ctx.fillStyle = '#E09F3E';
    ctx.beginPath();
    ctx.arc(166, 98, 36, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1F241E';
    ctx.lineWidth = 10;
    for (const bx of [76, 114, 146]) {
      ctx.beginPath();
      ctx.moveTo(bx, 296);
      ctx.lineTo(bx + (bx === 146 ? -12 : 8), 36);
      ctx.stroke();
    }
    ctx.fillStyle = '#2D3A2B';
    const leaves: [number, number, number][] = [
      [104, 110, -0.5],
      [130, 148, 0.45],
      [88, 182, -0.6],
      [152, 92, 0.35],
      [118, 214, 0.55],
    ];
    for (const [lx, ly, rot] of leaves) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(18, 0, 24, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Vermilion torii silhouette over calm indigo water
    ctx.fillStyle = '#1E2A3A';
    ctx.fillRect(14, 228, W - 28, 78);
    ctx.fillStyle = '#E8B86D';
    ctx.beginPath();
    ctx.arc(W * 0.5, 198, 34, Math.PI, 0);
    ctx.fill();

    ctx.fillStyle = '#B91C1C';
    ctx.fillRect(52, 108, 152, 14);
    ctx.fillRect(68, 138, 120, 10);
    ctx.fillRect(82, 118, 14, 124);
    ctx.fillRect(160, 118, 14, 124);
    ctx.fillRect(122, 118, 12, 24);
  }

  // Tiny red hanko seal stamp
  ctx.fillStyle = '#B91C1C';
  ctx.fillRect(W - 44, H - 46, 20, 20);
  ctx.fillStyle = '#EFE4CC';
  ctx.font = '700 12px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('和', W - 34, H - 36);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createIzakayaSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 128;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#24160D';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#C99649';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, W - 16, H - 16);

  // Subtle horizontal cedar grain
  ctx.fillStyle = 'rgba(255, 220, 175, 0.04)';
  for (let y = 12; y < H - 12; y += 7) {
    ctx.fillRect(10, y, W - 20, 1.5);
  }

  // Vermilion seal circle
  ctx.fillStyle = '#B91C1C';
  ctx.beginPath();
  ctx.arc(64, H * 0.5, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F7EBD2';
  ctx.font = '700 24px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('酒', 64, H * 0.5 + 1);

  ctx.fillStyle = '#F7EBD2';
  ctx.font = '700 36px Outfit, sans-serif';
  ctx.fillText('IZAKAYA  居酒屋', W * 0.54, 48);
  ctx.fillStyle = '#E8B86D';
  ctx.font = '600 16px Outfit, sans-serif';
  ctx.fillText('SAKE  •  WHISKY  •  SINUCA', W * 0.54, 88);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createIzakayaScoreboardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#24170E';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#C99649';
  ctx.lineWidth = 5;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#F5E6C8';
  ctx.font = '700 24px Outfit, sans-serif';
  ctx.fillText('対局  •  PLACAR', W * 0.5, 48);

  const labels = ['CASA', 'VISITA'];
  labels.forEach((lbl, idx) => {
    const y = 122 + idx * 66;
    ctx.fillStyle = '#E8B86D';
    ctx.font = '700 18px Outfit, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(lbl, 36, y + 6);

    ctx.fillStyle = '#8C6B3F';
    ctx.fillRect(120, y - 2, W - 158, 4);
    for (let i = 0; i < 8; i++) {
      const bx = i < 4 ? 142 + i * 28 : W - 58 - (7 - i) * 28;
      ctx.fillStyle = idx === 0 ? '#B91C1C' : '#F5E6C8';
      ctx.beginPath();
      ctx.arc(bx, y, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createNorenTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1B2838';
  ctx.fillRect(0, 0, S, S);

  // Subtle woven linen fabric texture
  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
  for (let y = 0; y < S; y += 5) ctx.fillRect(0, y, S, 1);
  for (let x = 0; x < S; x += 6) ctx.fillRect(x, 0, 1, S);

  // Traditional circular crest (mon) + kanji
  ctx.strokeStyle = '#F5E6C8';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(S * 0.5, S * 0.52, 54, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#F5E6C8';
  ctx.font = '700 54px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('呑', S * 0.5, S * 0.54);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// Wild West Saloon Procedural Textures
// ============================================================================

export function createSaloonFloorTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const S = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = S;
  cCanvas.height = S;
  const ctx = cCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = S;
  rCanvas.height = S;
  const rCtx = rCanvas.getContext('2d')!;

  ctx.fillStyle = '#20130A';
  ctx.fillRect(0, 0, S, S);
  rCtx.fillStyle = 'rgb(215,215,215)';
  rCtx.fillRect(0, 0, S, S);

  const plankCount = 6;
  const plankH = S / plankCount;
  const tones = ['#5B3A20', '#4F311A', '#664226', '#462A16', '#5F3C22', '#52341C'];

  for (let row = 0; row < plankCount; row++) {
    const y = row * plankH;
    const base = tones[row % tones.length];
    const g = ctx.createLinearGradient(0, y, 0, y + plankH);
    g.addColorStop(0, '#2B190D');
    g.addColorStop(0.08, base);
    g.addColorStop(0.55, base);
    g.addColorStop(0.92, '#3B2312');
    g.addColorStop(1, '#1B0F07');
    ctx.fillStyle = g;
    ctx.fillRect(0, y + 1, S, plankH - 2);

    // Baseboard roughness (matte worn dusty timber)
    const rv = 225 + ((row * 11) % 18);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(0, y + 2, S, plankH - 4);

    // Long weathered grain fibers
    for (let i = 0; i < 38; i++) {
      const gy = y + 3 + ((i * 23 + row * 11) % (plankH - 6));
      ctx.fillStyle = i % 3 === 0 ? 'rgba(24, 12, 5, 0.24)' : 'rgba(150, 104, 62, 0.14)';
      ctx.fillRect(0, gy, S, i % 5 === 0 ? 2 : 1);
    }

    // Subtle worn dusty boot-scuff lighter patches
    for (let s = 0; s < 5; s++) {
      const sx = ((row * 137 + s * 109) % (S - 80)) + 20;
      const sw = 48 + ((s * 29) % 64);
      const sg = ctx.createRadialGradient(sx + sw * 0.5, y + plankH * 0.5, 4, sx + sw * 0.5, y + plankH * 0.5, sw * 0.6);
      sg.addColorStop(0, 'rgba(176, 138, 96, 0.13)');
      sg.addColorStop(1, 'rgba(176, 138, 96, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sx - 10, y + 2, sw + 20, plankH - 4);

      rCtx.fillStyle = 'rgba(235, 235, 235, 0.28)';
      rCtx.fillRect(sx, y + 8, sw, plankH - 16);
    }

    // Staggered plank butt joint + wrought-iron square nail heads
    const jointX = ((row * 193 + 96) % (S - 64)) + 32;
    ctx.fillStyle = '#180D06';
    ctx.fillRect(jointX, y, 3, plankH);
    ctx.fillStyle = '#161210';
    for (const nx of [jointX - 10, jointX + 10]) {
      ctx.fillRect(nx, y + 12, 4, 4);
      ctx.fillRect(nx, y + plankH - 16, 4, 4);
    }

    // Wood knot
    const kx = ((row * 251 + 170) % (S - 90)) + 45;
    const ky = y + plankH * 0.52 + (((row % 3) - 1) * 10);
    ctx.strokeStyle = 'rgba(22, 11, 4, 0.52)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(kx, ky, 12, 5.5, (row % 2 === 0 ? 1 : -1) * 0.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(28, 14, 6, 0.65)';
    ctx.beginPath();
    ctx.ellipse(kx, ky, 5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(8, 8);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(8, 8);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

export function createSaloonRugTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 320;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Faded terracotta woven wool base
  ctx.fillStyle = '#5E2618';
  ctx.fillRect(0, 0, W, H);

  // Outer aged charcoal-brown & cream stepped borders
  ctx.strokeStyle = '#241710';
  ctx.lineWidth = 18;
  ctx.strokeRect(14, 14, W - 28, H - 28);

  ctx.strokeStyle = '#C9B18A';
  ctx.lineWidth = 6;
  ctx.strokeRect(28, 28, W - 56, H - 56);

  ctx.strokeStyle = '#B87A35';
  ctx.lineWidth = 5;
  ctx.strokeRect(42, 42, W - 84, H - 84);

  // Inner dark charcoal field
  ctx.fillStyle = '#2E1E16';
  ctx.fillRect(54, 54, W - 108, H - 108);

  // Bold Southwestern diamond medallions
  const drawDiamond = (cx: number, cy: number, rx: number, ry: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry);
    ctx.lineTo(cx + rx, cy);
    ctx.lineTo(cx, cy + ry);
    ctx.lineTo(cx - rx, cy);
    ctx.closePath();
    ctx.fill();
  };

  for (const cx of [136, 256, 376]) {
    drawDiamond(cx, 160, cx === 256 ? 68 : 48, cx === 256 ? 78 : 56, '#C9B18A');
    drawDiamond(cx, 160, cx === 256 ? 52 : 36, cx === 256 ? 60 : 42, '#8F3A22');
    drawDiamond(cx, 160, cx === 256 ? 34 : 22, cx === 256 ? 38 : 26, '#C78A3B');
    drawDiamond(cx, 160, cx === 256 ? 16 : 10, cx === 256 ? 18 : 12, '#241710');
  }

  // Subtle geometric chevron stripes along top & bottom edges
  ctx.strokeStyle = '#C9B18A';
  ctx.lineWidth = 3;
  for (const by of [68, 252]) {
    ctx.beginPath();
    for (let x = 60; x <= W - 60; x += 24) {
      ctx.moveTo(x, by + 6);
      ctx.lineTo(x + 12, by - 6);
      ctx.lineTo(x + 24, by + 6);
    }
    ctx.stroke();
  }

  // Woven textile weft grain
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);
  ctx.fillStyle = 'rgba(230, 200, 155, 0.05)';
  for (let x = 0; x < W; x += 4) ctx.fillRect(x, 0, 1, H);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createSaloonWallPlanksTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const S = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = S;
  cCanvas.height = S;
  const ctx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = S;
  bCanvas.height = S;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#1C1008';
  ctx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, S, S);

  const boards = 8;
  const bw = S / boards;
  const shades = ['#4E2F1A', '#432714', '#57361E', '#3B2110', '#51311B', '#472916', '#5A3820', '#412513'];

  for (let i = 0; i < boards; i++) {
    const x = i * bw;
    ctx.fillStyle = shades[i % shades.length];
    ctx.fillRect(x + 2, 0, bw - 4, S);

    const bv = 148 + ((i * 23) % 45);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x + 2, 0, bw - 4, S);

    // Vertical rough-sawn grain & weathering streaks
    for (let g = 0; g < 18; g++) {
      const gx = x + 4 + ((g * 17 + i * 9) % (bw - 8));
      ctx.fillStyle = g % 3 === 0 ? 'rgba(18, 9, 4, 0.28)' : 'rgba(148, 102, 60, 0.12)';
      ctx.fillRect(gx, 0, g % 4 === 0 ? 2 : 1, S);
      bCtx.fillStyle = g % 2 === 0 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.09)';
      bCtx.fillRect(gx, 0, 1, S);
    }

    // Iron nail dots near top & bottom
    ctx.fillStyle = '#14110F';
    for (const ny of [28, S - 28]) {
      ctx.fillRect(x + 12, ny, 4, 4);
      ctx.fillRect(x + bw - 16, ny, 4, 4);
    }

    // Deep board gap shadow
    ctx.fillStyle = '#140B05';
    ctx.fillRect(x, 0, 3, S);
    bCtx.fillStyle = '#080808';
    bCtx.fillRect(x, 0, 3, S);
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 1);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(9, 1);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createSaloonUpperWallTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const S = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = S;
  cCanvas.height = S;
  const ctx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = S;
  bCanvas.height = S;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#24150B';
  ctx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, S, S);

  const rows = 6;
  const rh = S / rows;
  const shades = ['#724A28', '#664122', '#7B522E', '#5D3A1D', '#6E4726', '#623E20'];

  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    ctx.fillStyle = shades[r % shades.length];
    ctx.fillRect(0, y + 2, S, rh - 4);

    const bv = 145 + ((r * 29) % 45);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(0, y + 2, S, rh - 4);

    // Warm sun-faded horizontal streaks
    for (let g = 0; g < 26; g++) {
      const gy = y + 4 + ((g * 19 + r * 7) % (rh - 8));
      ctx.fillStyle = g % 3 === 0 ? 'rgba(28, 15, 6, 0.22)' : 'rgba(196, 148, 96, 0.12)';
      ctx.fillRect(0, gy, S, g % 5 === 0 ? 2 : 1);
      bCtx.fillStyle = g % 2 === 0 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.08)';
      bCtx.fillRect(0, gy, S, 1);
    }

    // Staggered vertical plank seam
    const jx = ((r * 179 + 112) % (S - 64)) + 32;
    ctx.fillStyle = '#201208';
    ctx.fillRect(jx, y, 3, rh);
    bCtx.fillStyle = '#0A0A0A';
    bCtx.fillRect(jx, y, 3, rh);

    // Horizontal shadow seam
    ctx.fillStyle = '#1D1007';
    ctx.fillRect(0, y, S, 3);
    bCtx.fillStyle = '#080808';
    bCtx.fillRect(0, y, S, 3);
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(7, 2);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(7, 2);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createSaloonPosterTexture(
  variant: 0 | 1 | 2,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const W = 384;
  const H = 480;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Aged yellowed parchment background
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 40, W * 0.5, H * 0.5, W * 0.8);
  bg.addColorStop(0, '#E3CFA6');
  bg.addColorStop(0.68, '#C9AD79');
  bg.addColorStop(1, '#8D6E41');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle aging speckles
  ctx.fillStyle = 'rgba(72, 46, 20, 0.08)';
  for (let i = 0; i < 160; i++) {
    const px = (i * 73 + variant * 41) % W;
    const py = (i * 119 + variant * 83) % H;
    ctx.fillRect(px, py, 2 + (i % 4), 2 + (i % 3));
  }

  // Double vintage ink frame
  ctx.strokeStyle = '#2B190C';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, W - 36, H - 36);
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, W - 56, H - 56);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#241409';

  if (variant === 0) {
    // WANTED poster
    ctx.font = '900 58px Georgia, serif';
    ctx.fillText('WANTED', W * 0.5, 96);
    ctx.fillRect(46, 110, W - 92, 4);
    ctx.font = '700 22px Georgia, serif';
    ctx.fillText('DEAD OR ALIVE', W * 0.5, 140);

    // Portrait frame + outlaw hat silhouette
    ctx.strokeStyle = '#2B190C';
    ctx.lineWidth = 3;
    ctx.strokeRect(92, 158, 200, 178);
    ctx.fillStyle = '#B89A67';
    ctx.fillRect(95, 161, 194, 172);

    ctx.fillStyle = '#241409';
    // Shoulders
    ctx.beginPath();
    ctx.ellipse(W * 0.5, 332, 72, 44, 0, Math.PI, 0);
    ctx.fill();
    // Head
    ctx.beginPath();
    ctx.arc(W * 0.5, 258, 30, 0, Math.PI * 2);
    ctx.fill();
    // Cowboy hat brim & crown
    ctx.beginPath();
    ctx.ellipse(W * 0.5, 232, 66, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(W * 0.5 - 32, 232);
    ctx.lineTo(W * 0.5 - 24, 188);
    ctx.lineTo(W * 0.5, 198);
    ctx.lineTo(W * 0.5 + 24, 188);
    ctx.lineTo(W * 0.5 + 32, 232);
    ctx.closePath();
    ctx.fill();

    ctx.font = '700 24px Georgia, serif';
    ctx.fillText('“EL BANDIDO”', W * 0.5, 374);
    ctx.font = '900 38px Georgia, serif';
    ctx.fillStyle = '#6E1E12';
    ctx.fillText('REWARD $5,000', W * 0.5, 424);
  } else if (variant === 1) {
    // SALOON & BILLIARDS poster
    ctx.font = '700 22px Georgia, serif';
    ctx.fillText('★  EST. 1879  ★', W * 0.5, 76);
    ctx.font = '900 46px Georgia, serif';
    ctx.fillText('SALOON', W * 0.5, 130);
    ctx.font = '800 32px Georgia, serif';
    ctx.fillText('& BILLIARDS', W * 0.5, 170);
    ctx.fillRect(58, 188, W - 116, 3);

    // Crossed pool cues & 8-ball emblem
    ctx.strokeStyle = '#2B190C';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(108, 332);
    ctx.lineTo(276, 224);
    ctx.moveTo(276, 332);
    ctx.lineTo(108, 224);
    ctx.stroke();

    ctx.fillStyle = '#1C120B';
    ctx.beginPath();
    ctx.arc(W * 0.5, 278, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E3CFA6';
    ctx.beginPath();
    ctx.arc(W * 0.5, 278, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1C120B';
    ctx.font = '900 24px Georgia, serif';
    ctx.fillText('8', W * 0.5, 286);

    ctx.fillStyle = '#241409';
    ctx.fillRect(58, 356, W - 116, 3);
    ctx.font = '700 26px Georgia, serif';
    ctx.fillText('COLD WHISKEY • 10¢', W * 0.5, 398);
    ctx.font = '600 18px Georgia, serif';
    ctx.fillText('SILVER CREEK TERRITORY', W * 0.5, 430);
  } else {
    // GRAND RODEO vintage poster
    ctx.font = '700 22px Georgia, serif';
    ctx.fillText('SILVER CREEK ARENA', W * 0.5, 78);
    ctx.font = '900 44px Georgia, serif';
    ctx.fillStyle = '#6E1E12';
    ctx.fillText('GRAND RODEO', W * 0.5, 132);
    ctx.fillStyle = '#241409';
    ctx.fillRect(54, 150, W - 108, 4);

    // Vintage rising sun & horseshoe arch
    ctx.fillStyle = '#B86A28';
    ctx.beginPath();
    ctx.arc(W * 0.5, 286, 72, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#241409';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(W * 0.5, 274, 52, Math.PI * 0.82, Math.PI * 2.18);
    ctx.stroke();

    // Horizon & desert mesa
    ctx.fillStyle = '#2B190C';
    ctx.fillRect(68, 294, W - 136, 12);
    ctx.beginPath();
    ctx.moveTo(80, 294);
    ctx.lineTo(108, 258);
    ctx.lineTo(148, 258);
    ctx.lineTo(164, 294);
    ctx.moveTo(226, 294);
    ctx.lineTo(246, 266);
    ctx.lineTo(286, 266);
    ctx.lineTo(304, 294);
    ctx.fill();

    ctx.font = '700 24px Georgia, serif';
    ctx.fillText('★  EVERY SATURDAY  ★', W * 0.5, 366);
    ctx.font = '900 32px Georgia, serif';
    ctx.fillText('PRIZE $500 GOLD', W * 0.5, 412);
    ctx.font = '600 17px Georgia, serif';
    ctx.fillText('ADMISSION FREE • 1882', W * 0.5, 440);
  }

  // Four tiny iron corner tacks
  ctx.fillStyle = '#181412';
  for (const [tx, ty] of [
    [12, 12],
    [W - 12, 12],
    [12, H - 12],
    [W - 12, H - 12],
  ]) {
    ctx.beginPath();
    ctx.arc(tx, ty, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createSaloonSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 768;
  const H = 192;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Distressed charred-oak wooden plank board
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2B180B');
  g.addColorStop(0.5, '#3E2311');
  g.addColorStop(1, '#231308');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 1);

  // Brass-gold double rustic border
  ctx.strokeStyle = '#C9964A';
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, W - 24, H - 24);
  ctx.strokeStyle = '#8F6228';
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, W - 44, H - 44);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#E8C584';
  ctx.font = '900 58px Georgia, serif';
  ctx.fillText('★ GOLDEN SPUR SALOON ★', W * 0.5, 84);

  ctx.fillStyle = '#C79248';
  ctx.font = '700 22px Georgia, serif';
  ctx.fillText('WHISKEY   •   SINUCA   •   EST. 1879', W * 0.5, 138);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createSaloonScoreboardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2B190C';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#B8843F';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  ctx.fillStyle = '#1B1612';
  ctx.fillRect(26, 58, W - 52, 170);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#E8C584';
  ctx.font = '800 26px Georgia, serif';
  ctx.fillText('★  SALOON  •  PLACAR  ★', W * 0.5, 42);

  ctx.font = '700 20px Georgia, serif';
  ctx.fillStyle = '#D9B16C';
  ctx.fillText('CASA', 102, 112);
  ctx.fillText('VISITA', 102, 184);

  // Brass abacus wires & wooden score beads
  [106, 178].forEach((y, row) => {
    ctx.strokeStyle = '#9C7338';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(164, y);
    ctx.lineTo(462, y);
    ctx.stroke();

    const activeCount = row === 0 ? 5 : 3;
    for (let i = 0; i < 8; i++) {
      const bx = i < activeCount ? 184 + i * 24 : 390 + (i - activeCount) * 20;
      ctx.fillStyle = row === 0 ? '#B86A28' : '#C9B18A';
      ctx.beginPath();
      ctx.arc(bx, y, 9.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

