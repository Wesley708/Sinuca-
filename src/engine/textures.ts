import * as THREE from 'three';

const BALL_COLORS: Record<number, { base: string; deep: string }> = {
  0: { base: '#F8F5EC', deep: '#E5DFD0' },
  1: { base: '#FACC15', deep: '#CA8A04' },
  2: { base: '#2563EB', deep: '#1E3A8A' },
  3: { base: '#DC2626', deep: '#991B1B' },
  4: { base: '#6D28D9', deep: '#4C1D95' },
  5: { base: '#EA580C', deep: '#9A3412' },
  6: { base: '#16A34A', deep: '#14532D' },
  7: { base: '#881337', deep: '#4C0519' },
  8: { base: '#18181B', deep: '#09090B' },
  9: { base: '#FACC15', deep: '#CA8A04' },
  10: { base: '#2563EB', deep: '#1E3A8A' },
  11: { base: '#DC2626', deep: '#991B1B' },
  12: { base: '#6D28D9', deep: '#4C1D95' },
  13: { base: '#EA580C', deep: '#9A3412' },
  14: { base: '#16A34A', deep: '#14532D' },
  15: { base: '#881337', deep: '#4C0519' },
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

    ctx.fillStyle = '#B91C1C';
    ctx.beginPath();
    ctx.arc(0, 0, ry, 0, Math.PI * 2);
    ctx.fill();

    // Subtle crisp inner ring like Aramith Pro-Cup
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, ry * 0.65, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }
}

export function createBallTexture(id: number, maxAnisotropy: number): THREE.CanvasTexture {
  const W = 1024;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const palette = BALL_COLORS[id] || { base: '#FFFFFF', deep: '#DDDDDD' };
  const isStripe = id >= 9;

  // High-contrast phenolic ivory background (brighter on stripes so Lisas vs Listradas read instantly)
  const ivoryGrad = ctx.createLinearGradient(0, 0, 0, H);
  ivoryGrad.addColorStop(0, '#F7F4EA');
  ivoryGrad.addColorStop(0.5, '#FFFFFF');
  ivoryGrad.addColorStop(1, '#F3EFE3');

  if (id === 0) {
    ctx.fillStyle = ivoryGrad;
    ctx.fillRect(0, 0, W, H);

    // 6 Pro-Cup spots (4 around equator + 2 mid-latitude)
    drawProCupSpot(ctx, 0.125, 0.5, 13, W, H);
    drawProCupSpot(ctx, 0.375, 0.5, 13, W, H);
    drawProCupSpot(ctx, 0.625, 0.5, 13, W, H);
    drawProCupSpot(ctx, 0.875, 0.5, 13, W, H);
    drawProCupSpot(ctx, 0.25, 0.22, 13, W, H);
    drawProCupSpot(ctx, 0.75, 0.78, 13, W, H);
  } else if (isStripe) {
    ctx.fillStyle = ivoryGrad;
    ctx.fillRect(0, 0, W, H);

    // Clear, bold equatorial color band with bright pure-white upper/lower caps
    const bandTop = 136;
    const bandH = 240;
    const bandGrad = ctx.createLinearGradient(0, bandTop, 0, bandTop + bandH);
    bandGrad.addColorStop(0, palette.deep);
    bandGrad.addColorStop(0.16, palette.base);
    bandGrad.addColorStop(0.84, palette.base);
    bandGrad.addColorStop(1, palette.deep);

    ctx.fillStyle = bandGrad;
    ctx.fillRect(0, bandTop, W, bandH);

    // Crisp dark hairline border where colored band meets white ivory
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, bandTop, W, 3);
    ctx.fillRect(0, bandTop + bandH - 3, W, 3);
  } else {
    const solidGrad = ctx.createLinearGradient(0, 0, 0, H);
    solidGrad.addColorStop(0, palette.deep);
    solidGrad.addColorStop(0.24, palette.base);
    solidGrad.addColorStop(0.76, palette.base);
    solidGrad.addColorStop(1, palette.deep);
    ctx.fillStyle = solidGrad;
    ctx.fillRect(0, 0, W, H);
  }

  // Subtle resin micro-speckle for depth
  ctx.fillStyle = 'rgba(255,255,255,0.015)';
  for (let i = 0; i < 900; i++) {
    ctx.fillRect((i * 197) % W, (i * 313) % H, 2, 2);
  }

  if (id > 0) {
    // 4 evenly spaced equator medallions so at least 1-2 numbers always face the player cleanly
    for (const cx of [128, 384, 640, 896]) {
      const cy = 256;
      const r = 80;

      // Crisp outer dark rim for instant separation from ball color
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.arc(cx, cy + 2, r + 5, 0, Math.PI * 2);
      ctx.fill();

      // Bright high-contrast white number disk
      const medGrad = ctx.createRadialGradient(cx - 12, cy - 14, 10, cx, cy, r);
      medGrad.addColorStop(0, '#FFFFFF');
      medGrad.addColorStop(1, '#F3EFE4');
      ctx.fillStyle = medGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      // Crisp inner ring
      ctx.strokeStyle = id === 8 ? '#D4A843' : '#0F172A';
      ctx.lineWidth = id === 8 ? 5 : 3.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 6, 0, Math.PI * 2);
      ctx.stroke();

      // Bold high-contrast numeral
      ctx.fillStyle = '#090D16';
      ctx.font = '900 92px Outfit, "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(id), cx, cy + 3);

      // Clear underline bar on 6 and 9
      if (id === 6 || id === 9) {
        ctx.fillRect(cx - 24, cy + 48, 48, 6);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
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

  ctx.fillStyle = '#151417';
  ctx.fillRect(0, 0, S, S);

  // Pebbled grain
  for (let i = 0; i < 3200; i++) {
    const x = (i * 73) % S;
    const y = (i * 139) % S;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.arc(x, y, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle double-stitched seam along edges
  ctx.strokeStyle = 'rgba(212, 168, 67, 0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.strokeRect(10, 10, S - 20, S - 20);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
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

  // Smooth multi-stop contact AO gradient that hits zero alpha well inside the quad edges
  const grad = ctx.createRadialGradient(half, half, 4, half, half, half - 14);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.28, 'rgba(0, 0, 0, 0.45)');
  grad.addColorStop(0.58, 'rgba(0, 0, 0, 0.16)');
  grad.addColorStop(0.84, 'rgba(0, 0, 0, 0.03)');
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
