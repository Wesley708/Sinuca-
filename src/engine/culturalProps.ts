import * as THREE from 'three';
import type { RoomThemeId } from '../types/game';
import type { ResourceTracker } from './models';

export interface CulturalSharedMaterials {
  wallWoodMat: THREE.MeshStandardMaterial;
  darkWalnutMat: THREE.MeshStandardMaterial;
  brassTrimMat: THREE.MeshStandardMaterial;
  darkChromeMat: THREE.MeshStandardMaterial;
  metalAccentMat: THREE.MeshStandardMaterial;
  warmGlowMat: THREE.MeshStandardMaterial;
  neonCyanMat: THREE.MeshStandardMaterial | null;
  neonPinkMat: THREE.MeshStandardMaterial | null;
  neonPurpleMat: THREE.MeshStandardMaterial | null;
}

const FLOOR_Y = -0.84;

function addInstanced(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  matrices: THREE.Matrix4[],
  parent: THREE.Object3D,
): THREE.InstancedMesh {
  const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
  for (let i = 0; i < matrices.length; i++) {
    inst.setMatrixAt(i, matrices[i]);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();
  parent.add(inst);
  return inst;
}

function makeCanvas(
  w: number,
  h: number,
  maxAnisotropy: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  isColor = true,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, w, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function drawShamrock(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  const angles = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6];
  for (const a of angles) {
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, r * 0.24);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, r * 0.35);
  ctx.quadraticCurveTo(r * 0.12, r * 1.15, -r * 0.28, r * 1.48);
  ctx.stroke();
  ctx.restore();
}

// 1. WILD WEST SALOON — Upright Honky-Tonk Piano & Spinning Leather Stool
function buildSaloonPiano(
  res: ResourceTracker,
  maxAnisotropy: number,
  mats: CulturalSharedMaterials,
): THREE.Group {
  const g = new THREE.Group();
  const oakMat = mats.wallWoodMat;
  const darkOakMat = mats.darkWalnutMat;
  const brassMat = mats.brassTrimMat;
  const ironMat = mats.darkChromeMat;

  const leatherMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4e2514, roughness: 0.62, metalness: 0.04 }),
  );
  const ivoryMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf2e8d2, roughness: 0.28, metalness: 0.02 }),
  );
  const ebonyMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x191716, roughness: 0.34, metalness: 0.05 }),
  );
  const feltRedMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x6f1919, roughness: 0.92, metalness: 0.0 }),
  );
  const waxMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf5ebd2, roughness: 0.55, metalness: 0.0 }),
  );

  const sheetTex = res.trackTex(
    makeCanvas(256, 192, maxAnisotropy, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#efe1be');
      grad.addColorStop(0.5, '#f6ebd0');
      grad.addColorStop(1, '#e1cca0');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Center book crease
      ctx.strokeStyle = 'rgba(72, 46, 22, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, 4);
      ctx.lineTo(w * 0.5, h - 4);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(72, 46, 22, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(5, 5, w - 10, h - 10);

      ctx.fillStyle = '#332011';
      ctx.font = 'bold 13px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('SALOON RAG', w * 0.25, 28);
      ctx.fillText('GOLDEN SPUR', w * 0.75, 28);

      // Musical staves & notes on both pages
      ctx.strokeStyle = '#3f2b1a';
      ctx.fillStyle = '#24160c';
      ctx.lineWidth = 0.9;
      for (const pageX of [14, w * 0.5 + 12]) {
        const pw = w * 0.5 - 26;
        for (let s = 0; s < 4; s++) {
          const sy = 44 + s * 34;
          for (let l = 0; l < 5; l++) {
            ctx.beginPath();
            ctx.moveTo(pageX, sy + l * 4.2);
            ctx.lineTo(pageX + pw, sy + l * 4.2);
            ctx.stroke();
          }
          // Notes
          for (let n = 0; n < 9; n++) {
            const nx = pageX + 10 + n * (pw / 9.5);
            const ny = sy + ((s * 3 + n * 5) % 9) * 2.1;
            ctx.beginPath();
            ctx.ellipse(nx, ny, 2.7, 2.0, -0.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(nx + 2.2, ny);
            ctx.lineTo(nx + 2.2, ny - 11);
            ctx.stroke();
          }
        }
      }
    }),
  );
  const sheetMat = res.trackMat(
    new THREE.MeshStandardMaterial({ map: sheetTex, roughness: 0.84, metalness: 0.0 }),
  );

  // Brass caster feet + plinth toes
  const plinth = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.26, 0.06, 0.54)), darkOakMat);
  plinth.position.set(0, 0.03, 0.01);
  g.add(plinth);

  const toeGeo = res.trackGeo(new THREE.BoxGeometry(0.11, 0.055, 0.24));
  for (const sx of [-0.54, 0.54]) {
    const toe = new THREE.Mesh(toeGeo, darkOakMat);
    toe.position.set(sx, 0.065, 0.22);
    g.add(toe);
  }

  // Main upright body
  const mainBody = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.22, 1.18, 0.34)), oakMat);
  mainBody.position.set(0, 0.06 + 0.59, -0.09);
  g.add(mainBody);

  // Lower recessed front frame + kickboard
  const lowerInset = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.02, 0.5, 0.024)), darkOakMat);
  lowerInset.position.set(0, 0.37, 0.088);
  g.add(lowerInset);

  const kickPlate = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.28, 0.09, 0.012)), brassMat);
  kickPlate.position.set(0, 0.125, 0.104);
  g.add(kickPlate);

  // Twin brass foot pedals (soft & sustain)
  const pedalGeo = res.trackGeo(new THREE.BoxGeometry(0.034, 0.014, 0.085));
  for (const px of [-0.055, 0.055]) {
    const pedal = new THREE.Mesh(pedalGeo, brassMat);
    pedal.position.set(px, 0.115, 0.145);
    pedal.rotation.x = 0.22;
    g.add(pedal);
  }

  // Keybed console
  const keybed = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.28, 0.068, 0.32)), darkOakMat);
  keybed.position.set(0, 0.695, 0.16);
  g.add(keybed);

  const keybedTrim = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.29, 0.014, 0.33)), brassMat);
  keybedTrim.position.set(0, 0.658, 0.16);
  g.add(keybedTrim);

  // Cheek blocks flanking the keyboard
  const cheekGeo = res.trackGeo(new THREE.BoxGeometry(0.068, 0.095, 0.28));
  for (const sx of [-0.596, 0.596]) {
    const cheek = new THREE.Mesh(cheekGeo, darkOakMat);
    cheek.position.set(sx, 0.77, 0.155);
    g.add(cheek);
  }

  // Side arms wrapping smoothly back into the upper cabinet
  const armShape = new THREE.Shape();
  armShape.moveTo(0, 0);
  armShape.lineTo(0.22, 0);
  armShape.quadraticCurveTo(0.24, 0.08, 0.14, 0.16);
  armShape.lineTo(0.02, 0.22);
  armShape.lineTo(0, 0.22);
  armShape.closePath();
  const armGeo = res.trackGeo(
    new THREE.ExtrudeGeometry(armShape, {
      depth: 0.056,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 1,
    }),
  );
  armGeo.rotateY(-Math.PI / 2);
  for (const sx of [-0.57, 0.626]) {
    const arm = new THREE.Mesh(armGeo, darkOakMat);
    arm.position.set(sx, 0.73, 0.07);
    g.add(arm);
  }

  // Turned fluted front truss legs under keybed
  const legProfile = [
    new THREE.Vector2(0.005, 0.0),
    new THREE.Vector2(0.036, 0.0),
    new THREE.Vector2(0.034, 0.06),
    new THREE.Vector2(0.022, 0.11),
    new THREE.Vector2(0.03, 0.18),
    new THREE.Vector2(0.02, 0.36),
    new THREE.Vector2(0.034, 0.48),
    new THREE.Vector2(0.024, 0.53),
    new THREE.Vector2(0.038, 0.575),
    new THREE.Vector2(0.005, 0.575),
  ];
  const legGeo = res.trackGeo(new THREE.LatheGeometry(legProfile, 14));
  for (const sx of [-0.54, 0.54]) {
    const leg = new THREE.Mesh(legGeo, oakMat);
    leg.position.set(sx, 0.088, 0.27);
    g.add(leg);
  }

  // Crimson felt strip behind keyboard
  const feltStrip = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.12, 0.018, 0.014)), feltRedMat);
  feltStrip.position.set(0, 0.752, 0.105);
  g.add(feltStrip);

  // Instanced ivory white keys (28 = 4 octaves) & ebony black keys (20)
  const dummy = new THREE.Object3D();
  const whiteCount = 28;
  const keySpan = 1.09;
  const keyPitch = keySpan / whiteCount;
  const whiteKeyGeo = res.trackGeo(new THREE.BoxGeometry(keyPitch * 0.9, 0.02, 0.155));
  const whiteMats: THREE.Matrix4[] = [];
  for (let i = 0; i < whiteCount; i++) {
    const kx = -keySpan * 0.5 + (i + 0.5) * keyPitch;
    dummy.position.set(kx, 0.739, 0.202);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    whiteMats.push(dummy.matrix.clone());
  }
  addInstanced(whiteKeyGeo, ivoryMat, whiteMats, g);

  const blackKeyGeo = res.trackGeo(new THREE.BoxGeometry(keyPitch * 0.58, 0.018, 0.095));
  const blackMats: THREE.Matrix4[] = [];
  const blackOffsets = [0, 1, 3, 4, 5]; // C#, D#, F#, G#, A#
  for (let oct = 0; oct < 4; oct++) {
    for (const bo of blackOffsets) {
      const idx = oct * 7 + bo;
      const kx = -keySpan * 0.5 + (idx + 1) * keyPitch;
      dummy.position.set(kx, 0.756, 0.168);
      dummy.updateMatrix();
      blackMats.push(dummy.matrix.clone());
    }
  }
  addInstanced(blackKeyGeo, ebonyMat, blackMats, g);

  // Open upright fallboard & brass maker plaque
  const fallboard = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.13, 0.1, 0.026)), darkOakMat);
  fallboard.position.set(0, 0.808, 0.088);
  g.add(fallboard);

  const makerPlaque = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.18, 0.028, 0.008)), brassMat);
  makerPlaque.position.set(0, 0.812, 0.103);
  g.add(makerPlaque);

  // Upper 3-panel ornate facade + pilasters
  const panelGeo = res.trackGeo(new THREE.BoxGeometry(0.28, 0.26, 0.02));
  for (const px of [-0.39, 0.39]) {
    const p = new THREE.Mesh(panelGeo, darkOakMat);
    p.position.set(px, 1.045, 0.086);
    g.add(p);
  }
  const centerPanel = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.42, 0.26, 0.02)), darkOakMat);
  centerPanel.position.set(0, 1.045, 0.086);
  g.add(centerPanel);

  // Music desk & angled sheet music
  const deskLedge = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.48, 0.022, 0.06)), darkOakMat);
  deskLedge.position.set(0, 0.905, 0.115);
  g.add(deskLedge);

  const sheetMesh = new THREE.Mesh(res.trackGeo(new THREE.PlaneGeometry(0.38, 0.24)), sheetMat);
  sheetMesh.position.set(0, 1.025, 0.125);
  sheetMesh.rotation.x = -0.14;
  g.add(sheetMesh);

  // Stepped cornice lid
  const cornice = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.3, 0.048, 0.42)), darkOakMat);
  cornice.position.set(0, 1.26, -0.075);
  g.add(cornice);

  const lidTrim = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.31, 0.014, 0.43)), brassMat);
  lidTrim.position.set(0, 1.232, -0.075);
  g.add(lidTrim);

  // Twin brass swing-arm candle sconces with glowing wax candles
  const sconceBackGeo = res.trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.014, 12));
  sconceBackGeo.rotateX(Math.PI / 2);
  const sconceArmGeo = res.trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.095, 8));
  sconceArmGeo.rotateX(Math.PI / 2);
  const cupGeo = res.trackGeo(new THREE.CylinderGeometry(0.028, 0.016, 0.02, 12));
  const candleGeo = res.trackGeo(new THREE.CylinderGeometry(0.011, 0.012, 0.105, 10));
  const flameGeo = res.trackGeo(new THREE.ConeGeometry(0.01, 0.032, 8));
  for (const sx of [-0.39, 0.39]) {
    const bp = new THREE.Mesh(sconceBackGeo, brassMat);
    bp.position.set(sx, 1.03, 0.102);
    g.add(bp);
    const arm = new THREE.Mesh(sconceArmGeo, brassMat);
    arm.position.set(sx, 1.03, 0.148);
    g.add(arm);
    const cup = new THREE.Mesh(cupGeo, brassMat);
    cup.position.set(sx, 1.045, 0.19);
    g.add(cup);
    const candle = new THREE.Mesh(candleGeo, waxMat);
    candle.position.set(sx, 1.105, 0.19);
    g.add(candle);
    const flame = new THREE.Mesh(flameGeo, mats.warmGlowMat);
    flame.position.set(sx, 1.176, 0.19);
    g.add(flame);
  }

  // Round spinning piano stool in front of the keyboard
  const stool = new THREE.Group();
  stool.position.set(0.02, 0, 0.56);

  const hubProfile = [
    new THREE.Vector2(0.005, 0.0),
    new THREE.Vector2(0.042, 0.0),
    new THREE.Vector2(0.036, 0.08),
    new THREE.Vector2(0.024, 0.14),
    new THREE.Vector2(0.044, 0.2),
    new THREE.Vector2(0.032, 0.28),
    new THREE.Vector2(0.005, 0.28),
  ];
  const hub = new THREE.Mesh(res.trackGeo(new THREE.LatheGeometry(hubProfile, 12)), darkOakMat);
  hub.position.y = 0.14;
  stool.add(hub);

  const screw = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.1, 10)), ironMat);
  screw.position.y = 0.44;
  stool.add(screw);

  const sLegCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.03, 0.22, 0),
    new THREE.Vector3(0.11, 0.16, 0),
    new THREE.Vector3(0.155, 0.06, 0),
    new THREE.Vector3(0.17, 0.016, 0),
  ]);
  const sLegGeo = res.trackGeo(new THREE.TubeGeometry(sLegCurve, 12, 0.016, 8, false));
  const clawGeo = res.trackGeo(new THREE.SphereGeometry(0.018, 10, 8));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    const sl = new THREE.Mesh(sLegGeo, oakMat);
    sl.rotation.y = a;
    stool.add(sl);
    const claw = new THREE.Mesh(clawGeo, brassMat);
    claw.position.set(Math.cos(a) * 0.17, 0.018, -Math.sin(a) * 0.17);
    stool.add(claw);
  }

  const seatBase = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.175, 0.165, 0.032, 18)), darkOakMat);
  seatBase.position.y = 0.485;
  stool.add(seatBase);

  const seatCushion = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.165, 0.175, 0.044, 18)), leatherMat);
  seatCushion.position.y = 0.52;
  stool.add(seatCushion);

  const button = new THREE.Mesh(res.trackGeo(new THREE.SphereGeometry(0.014, 8, 8)), brassMat);
  button.position.y = 0.542;
  stool.add(button);
  g.add(stool);

  return g;
}

// 2. JAPANESE IZAKAYA — Tokonoma Samurai Kabuto Helmet, Dual Katana Stand & Gold Byobu Screen
function buildIzakayaSamuraiDisplay(
  res: ResourceTracker,
  maxAnisotropy: number,
  mats: CulturalSharedMaterials,
): THREE.Group {
  const g = new THREE.Group();

  const lacquerMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x161214, roughness: 0.2, metalness: 0.12, side: THREE.DoubleSide }),
  );
  const vermilionMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xa91d19, roughness: 0.28, metalness: 0.06, side: THREE.DoubleSide }),
  );
  const goldMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd9a83e, roughness: 0.28, metalness: 0.88 }),
  );
  const silkMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7f161a, roughness: 0.82, metalness: 0.02 }),
  );
  const ironArmorMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x201f24, roughness: 0.34, metalness: 0.72, side: THREE.DoubleSide }),
  );

  // Gold-leaf folding Byobu screen painting
  const byobuTex = res.trackTex(
    makeCanvas(512, 320, maxAnisotropy, (ctx, w, h) => {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#c89b3c');
      bg.addColorStop(0.5, '#dfc06e');
      bg.addColorStop(1, '#b5842c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle gold-leaf square grid
      ctx.strokeStyle = 'rgba(120, 78, 12, 0.22)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= w; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += 48) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Crimson rising sun
      ctx.fillStyle = '#a81e1b';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.42, 62, 0, Math.PI * 2);
      ctx.fill();

      // Misty sumi-e mountain silhouette (Mt. Fuji inspired)
      ctx.fillStyle = 'rgba(34, 28, 26, 0.82)';
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.78);
      ctx.quadraticCurveTo(w * 0.18, h * 0.62, w * 0.34, h * 0.74);
      ctx.quadraticCurveTo(w * 0.45, h * 0.56, w * 0.48, h * 0.5);
      ctx.lineTo(w * 0.52, h * 0.5);
      ctx.quadraticCurveTo(w * 0.55, h * 0.56, w * 0.66, h * 0.74);
      ctx.quadraticCurveTo(w * 0.84, h * 0.6, w, h * 0.76);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Soft golden mist band
      const mist = ctx.createLinearGradient(0, h * 0.66, 0, h * 0.9);
      mist.addColorStop(0, 'rgba(232, 200, 118, 0)');
      mist.addColorStop(0.5, 'rgba(232, 200, 118, 0.48)');
      mist.addColorStop(1, 'rgba(232, 200, 118, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, h * 0.66, w, h * 0.24);

      // Dark ink border lines
      ctx.strokeStyle = '#24180c';
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
    }),
  );
  const byobuMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      map: byobuTex,
      roughness: 0.42,
      metalness: 0.32,
      emissiveMap: byobuTex,
      emissive: 0xffe0a0,
      emissiveIntensity: 0.16,
    }),
  );

  // Stepped black-lacquered tokonoma pedestal (base flush at y = 0)
  const footGeo = res.trackGeo(new THREE.BoxGeometry(0.1, 0.055, 0.1));
  for (const fx of [-0.4, 0.4]) {
    for (const fz of [-0.18, 0.18]) {
      const foot = new THREE.Mesh(footGeo, lacquerMat);
      foot.position.set(fx, 0.0275, fz);
      g.add(foot);
    }
  }

  const lowerPlinth = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.96, 0.055, 0.5)), lacquerMat);
  lowerPlinth.position.y = 0.0825;
  g.add(lowerPlinth);

  const pedBody = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.86, 0.42, 0.42)), lacquerMat);
  pedBody.position.y = 0.32;
  g.add(pedBody);

  // Vermilion front recessed framing bars & gold mon emblem
  const frontTrim = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.72, 0.28, 0.016)), vermilionMat);
  frontTrim.position.set(0, 0.32, 0.21);
  g.add(frontTrim);

  const frontInner = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.64, 0.2, 0.018)), lacquerMat);
  frontInner.position.set(0, 0.32, 0.213);
  g.add(frontInner);

  const monRing = new THREE.Mesh(res.trackGeo(new THREE.TorusGeometry(0.056, 0.009, 8, 22)), goldMat);
  monRing.position.set(0, 0.32, 0.226);
  g.add(monRing);

  const monDot = new THREE.Mesh(res.trackGeo(new THREE.CircleGeometry(0.022, 16)), goldMat);
  monDot.position.set(0, 0.32, 0.226);
  g.add(monDot);

  // Top slab with vermilion bevel stripe & hinoki wood center
  const topSlab = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.98, 0.048, 0.52)), lacquerMat);
  topSlab.position.y = 0.554;
  g.add(topSlab);

  const topAccent = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.995, 0.014, 0.535)), vermilionMat);
  topAccent.position.y = 0.542;
  g.add(topAccent);

  const hinokiInset = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.86, 0.008, 0.4)), mats.wallWoodMat);
  hinokiInset.position.y = 0.58;
  g.add(hinokiInset);

  const topY = 0.584;

  // 3-panel folding gold-leaf Byobu screen along the back of the pedestal
  const panelFrameGeo = res.trackGeo(new THREE.BoxGeometry(0.32, 0.78, 0.018));
  const panelArtGeo = res.trackGeo(new THREE.PlaneGeometry(0.285, 0.74));
  const screenSpecs: [number, number, number][] = [
    [-0.295, -0.15, 0.38],
    [0, -0.205, 0],
    [0.295, -0.15, -0.38],
  ];
  for (const [sx, sz, ry] of screenSpecs) {
    const pGroup = new THREE.Group();
    pGroup.position.set(sx, topY + 0.39, sz);
    pGroup.rotation.y = ry;
    pGroup.add(new THREE.Mesh(panelFrameGeo, lacquerMat));
    const art = new THREE.Mesh(panelArtGeo, byobuMat);
    art.position.z = 0.011;
    pGroup.add(art);
    g.add(pGroup);
  }

  // Raised kabuto armor chest (yoroi-bitsu) on center-rear of pedestal
  const chest = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.36, 0.24, 0.24)), lacquerMat);
  chest.position.set(0, topY + 0.12, -0.04);
  g.add(chest);

  const chestBand = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.37, 0.018, 0.25)), goldMat);
  chestBand.position.set(0, topY + 0.22, -0.04);
  g.add(chestBand);

  const cushion = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.3, 0.036, 0.22)), silkMat);
  cushion.position.set(0, topY + 0.256, -0.04);
  g.add(cushion);

  // Samurai Kabuto helmet resting on cushion
  const kabuto = new THREE.Group();
  kabuto.position.set(0, topY + 0.274, -0.04);

  const post = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.022, 0.036, 0.12, 12)), lacquerMat);
  post.position.y = 0.06;
  kabuto.add(post);

  // Domed iron bowl (hachi)
  const bowl = new THREE.Mesh(
    res.trackGeo(new THREE.SphereGeometry(0.145, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.54)),
    ironArmorMat,
  );
  bowl.position.y = 0.16;
  kabuto.add(bowl);

  const tehen = new THREE.Mesh(res.trackGeo(new THREE.TorusGeometry(0.028, 0.008, 8, 16)), goldMat);
  tehen.rotation.x = Math.PI / 2;
  tehen.position.y = 0.305;
  kabuto.add(tehen);

  // Instanced radial suji ribs over the helmet dome
  const dummy = new THREE.Object3D();
  const ribGeo = res.trackGeo(new THREE.TorusGeometry(0.147, 0.005, 6, 14, Math.PI * 0.5));
  const ribMats: THREE.Matrix4[] = [];
  for (let i = 0; i < 8; i++) {
    dummy.position.set(0, 0.16, 0);
    dummy.rotation.set(0, (i / 8) * Math.PI * 2, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    ribMats.push(dummy.matrix.clone());
  }
  addInstanced(ribGeo, goldMat, ribMats, kabuto);

  // 3-tier sweeping curved neck guard (shikoro) wrapping back & sides
  for (let t = 0; t < 3; t++) {
    const rTop = 0.145 + t * 0.028;
    const rBot = rTop + 0.036;
    const lame = new THREE.Mesh(
      res.trackGeo(new THREE.CylinderGeometry(rTop, rBot, 0.042, 20, 1, true, Math.PI * 0.65, Math.PI * 1.7)),
      t === 1 ? vermilionMat : lacquerMat,
    );
    lame.position.y = 0.15 - t * 0.038;
    kabuto.add(lame);

    const trim = new THREE.Mesh(
      res.trackGeo(new THREE.TorusGeometry(rBot, 0.005, 6, 20, Math.PI * 1.7)),
      goldMat,
    );
    trim.rotation.x = Math.PI / 2;
    trim.rotation.z = -Math.PI * 0.15;
    trim.position.y = 0.13 - t * 0.038;
    kabuto.add(trim);
  }

  // Front visor (mabizashi) & flared side turnbacks (fukigaeshi)
  const visor = new THREE.Mesh(
    res.trackGeo(new THREE.CylinderGeometry(0.148, 0.185, 0.048, 16, 1, true, -Math.PI * 0.32, Math.PI * 0.64)),
    ironArmorMat,
  );
  visor.position.set(0, 0.155, 0.01);
  visor.rotation.x = 0.28;
  kabuto.add(visor);

  const visorRim = new THREE.Mesh(
    res.trackGeo(new THREE.TorusGeometry(0.184, 0.006, 6, 16, Math.PI * 0.64)),
    goldMat,
  );
  visorRim.rotation.x = Math.PI / 2 + 0.28;
  visorRim.rotation.z = Math.PI * 0.18;
  visorRim.position.set(0, 0.138, 0.018);
  kabuto.add(visorRim);

  const wingGeo = res.trackGeo(new THREE.BoxGeometry(0.068, 0.088, 0.014));
  for (const sx of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, vermilionMat);
    wing.position.set(sx * 0.158, 0.145, 0.055);
    wing.rotation.y = sx * -0.58;
    wing.rotation.z = sx * -0.22;
    kabuto.add(wing);
  }

  // Dramatic twin golden kuwagata crescent horns + circular sun crest (maedate)
  const hornShape = new THREE.Shape();
  hornShape.moveTo(0, 0);
  hornShape.quadraticCurveTo(0.18, 0.04, 0.26, 0.24);
  hornShape.quadraticCurveTo(0.28, 0.31, 0.22, 0.35);
  hornShape.quadraticCurveTo(0.22, 0.24, 0.13, 0.13);
  hornShape.quadraticCurveTo(0.07, 0.07, 0, 0.045);
  hornShape.closePath();
  const hornGeo = res.trackGeo(
    new THREE.ExtrudeGeometry(hornShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.002,
      bevelSegments: 1,
    }),
  );
  for (const sx of [-1, 1]) {
    const horn = new THREE.Mesh(hornGeo, goldMat);
    horn.scale.x = sx;
    horn.position.set(0, 0.185, 0.145);
    horn.rotation.x = -0.22;
    kabuto.add(horn);
  }
  const crestDisc = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.016, 18)), goldMat);
  crestDisc.rotation.x = Math.PI / 2;
  crestDisc.position.set(0, 0.21, 0.158);
  kabuto.add(crestDisc);

  g.add(kabuto);

  // Dual Katana Stand (Katanakake) positioned along the front edge of the pedestal
  const rack = new THREE.Group();
  rack.position.set(0, topY, 0.155);

  const rackBase = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.46, 0.022, 0.095)), lacquerMat);
  rackBase.position.y = 0.011;
  rack.add(rackBase);

  const uprightGeo = res.trackGeo(new THREE.BoxGeometry(0.026, 0.24, 0.042));
  for (const ux of [-0.19, 0.19]) {
    const up = new THREE.Mesh(uprightGeo, lacquerMat);
    up.position.set(ux, 0.13, 0);
    rack.add(up);
  }
  const crossBar = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.39, 0.042, 0.022)), lacquerMat);
  crossBar.position.y = 0.095;
  rack.add(crossBar);

  // Build Katana (upper, longer) & Wakizashi (lower, shorter) with subtle curve
  const buildSword = (len: number, yPos: number, scabbardMat: THREE.Material) => {
    const half = len * 0.5;
    const sayaEnd = -half + len * 0.72;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-half, 0.022, 0),
      new THREE.Vector3(-half * 0.3, 0.002, 0),
      new THREE.Vector3(half * 0.3, 0.002, 0),
      new THREE.Vector3(half, 0.024, 0),
    ]);
    const sayaCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-half, 0.022, 0),
      new THREE.Vector3(-half * 0.3, 0.002, 0),
      new THREE.Vector3(sayaEnd, 0.004, 0),
    ]);
    const saya = new THREE.Mesh(res.trackGeo(new THREE.TubeGeometry(sayaCurve, 18, 0.015, 8, false)), scabbardMat);
    saya.scale.z = 0.65;
    saya.position.y = yPos;
    rack.add(saya);

    const hiltCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sayaEnd, 0.004, 0),
      new THREE.Vector3((sayaEnd + half) * 0.5, 0.012, 0),
      new THREE.Vector3(half, 0.024, 0),
    ]);
    const hilt = new THREE.Mesh(res.trackGeo(new THREE.TubeGeometry(hiltCurve, 10, 0.014, 8, false)), silkMat);
    hilt.scale.z = 0.68;
    hilt.position.y = yPos;
    rack.add(hilt);

    // Circular gold tsuba handguard
    const tsubaPt = curve.getPoint(0.72);
    const tsuba = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.008, 16)), goldMat);
    tsuba.rotation.z = Math.PI / 2 - 0.06;
    tsuba.position.set(tsubaPt.x, yPos + tsubaPt.y, 0);
    rack.add(tsuba);

    // Gold kojiri & kashira end caps
    for (const [ex, ey] of [
      [-half, 0.022],
      [half, 0.024],
    ]) {
      const cap = new THREE.Mesh(res.trackGeo(new THREE.SphereGeometry(0.015, 8, 8)), goldMat);
      cap.position.set(ex, yPos + ey, 0);
      rack.add(cap);
    }
  };
  buildSword(0.86, 0.215, lacquerMat);
  buildSword(0.64, 0.138, vermilionMat);
  g.add(rack);

  return g;
}

// 3. NEON RETRO 80s — Arched Chrome & Neon Wurlitzer-Style Jukebox (glare-controlled)
function buildNeonJukebox(
  res: ResourceTracker,
  maxAnisotropy: number,
  mats: CulturalSharedMaterials,
): THREE.Group {
  const g = new THREE.Group();
  const cyanMat =
    mats.neonCyanMat ??
    res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x083344, emissive: 0x00d8f0, emissiveIntensity: 1.15 }),
    );
  const pinkMat =
    mats.neonPinkMat ??
    res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x500724, emissive: 0xf024c4, emissiveIntensity: 1.25 }),
    );
  const purpleMat =
    mats.neonPurpleMat ??
    res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2e1065, emissive: 0x9333ea, emissiveIntensity: 1.15 }),
    );
  const chromeMat = mats.metalAccentMat;
  const darkBodyMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x110c1e, roughness: 0.24, metalness: 0.32 }),
  );
  const walnutInlayMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b1526, roughness: 0.32, metalness: 0.12 }),
  );
  const grilleClothMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1b1030, roughness: 0.88, metalness: 0.08 }),
  );

  // Upper domed display window texture (vinyl carousel + retro 80s sun grid)
  const archTex = res.trackTex(
    makeCanvas(256, 256, maxAnisotropy, (ctx, w, h) => {
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.6, 12, w * 0.5, h * 0.55, w * 0.55);
      bg.addColorStop(0, '#3b1054');
      bg.addColorStop(0.55, '#19092d');
      bg.addColorStop(1, '#090414');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Synthwave sunburst stripes
      ctx.fillStyle = '#e11d8f';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.42, 60, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#19092d';
      for (let y = h * 0.36; y < h * 0.58; y += 9) {
        ctx.fillRect(w * 0.5 - 64, y, 128, 3);
      }

      // Vinyl record spinning in the center
      ctx.fillStyle = '#09090d';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.58, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      for (const r of [42, 34, 26]) {
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.58, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#f024c4';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.58, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.58, 4, 0, Math.PI * 2);
      ctx.fill();

      // Header text
      ctx.fillStyle = '#00e5ff';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('STARLIGHT 84', w * 0.5, h * 0.2);

      // Perspective grid lines at bottom
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.5)';
      ctx.lineWidth = 1.2;
      for (let i = -4; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + i * 16, h * 0.72);
        ctx.lineTo(w * 0.5 + i * 48, h);
        ctx.stroke();
      }
    }),
  );
  const archWindowMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      map: archTex,
      emissiveMap: archTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.68,
      roughness: 0.22,
    }),
  );

  // Song title selector strip texture
  const stripTex = res.trackTex(
    makeCanvas(256, 96, maxAnisotropy, (ctx, w, h) => {
      ctx.fillStyle = '#120824';
      ctx.fillRect(0, 0, w, h);
      const tracks = [
        ['A1', 'NEON NIGHTS'],
        ['A2', 'SYNTH DRIVE'],
        ['B1', 'LASER LOVE'],
        ['B2', 'MIDNIGHT 80'],
        ['C1', 'RETRO PULSE'],
        ['C2', 'STAR CRUISE'],
      ];
      tracks.forEach(([code, title], idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const rx = 10 + col * 122;
        const ry = 10 + row * 26;
        ctx.fillStyle = row % 2 === 0 ? '#f8e6f4' : '#dff8ff';
        ctx.fillRect(rx, ry, 114, 20);
        ctx.fillStyle = row % 2 === 0 ? '#a21caf' : '#0369a1';
        ctx.font = 'bold 10px monospace';
        ctx.fillText(`${code} ${title}`, rx + 5, ry + 14);
      });
    }),
  );
  const stripMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      map: stripTex,
      emissiveMap: stripTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.62,
      roughness: 0.28,
    }),
  );

  // Stepped plinth base
  const plinth = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.84, 0.08, 0.5)), mats.darkChromeMat);
  plinth.position.y = 0.04;
  g.add(plinth);

  const toeGlow = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.76, 0.018, 0.018)), pinkMat);
  toeGlow.position.set(0, 0.088, 0.242);
  g.add(toeGlow);

  // Iconic arched cabinet extruded silhouette
  const archW = 0.39;
  const straightH = 1.04;
  const cabShape = new THREE.Shape();
  cabShape.moveTo(-archW, 0);
  cabShape.lineTo(archW, 0);
  cabShape.lineTo(archW, straightH);
  cabShape.absarc(0, straightH, archW, 0, Math.PI, false);
  cabShape.closePath();

  const cabGeo = res.trackGeo(
    new THREE.ExtrudeGeometry(cabShape, {
      depth: 0.44,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.014,
      bevelSegments: 2,
    }),
  );
  const cab = new THREE.Mesh(cabGeo, darkBodyMat);
  cab.position.set(0, 0.08, -0.22);
  g.add(cab);

  // Burgundy-walnut decorative side & front inlay panels
  const sidePanelGeo = res.trackGeo(new THREE.BoxGeometry(0.014, 0.96, 0.32));
  for (const sx of [-0.402, 0.402]) {
    const sp = new THREE.Mesh(sidePanelGeo, walnutInlayMat);
    sp.position.set(sx, 0.6, 0);
    g.add(sp);
  }

  // Outer cyan & inner pink glowing semicircular neon arch tubes + vertical pilasters
  const archY = 0.08 + straightH; // 1.12
  const outerArch = new THREE.Mesh(
    res.trackGeo(new THREE.TorusGeometry(0.375, 0.022, 10, 32, Math.PI)),
    cyanMat,
  );
  outerArch.position.set(0, archY, 0.236);
  g.add(outerArch);

  const innerArch = new THREE.Mesh(
    res.trackGeo(new THREE.TorusGeometry(0.325, 0.016, 10, 28, Math.PI)),
    pinkMat,
  );
  innerArch.position.set(0, archY, 0.238);
  g.add(innerArch);

  const chromeArch = new THREE.Mesh(
    res.trackGeo(new THREE.TorusGeometry(0.352, 0.009, 8, 30, Math.PI)),
    chromeMat,
  );
  chromeArch.position.set(0, archY, 0.242);
  g.add(chromeArch);

  // Vertical side neon bubble pilasters
  const vTubeOuterGeo = res.trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.98, 10));
  const vTubeInnerGeo = res.trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.98, 10));
  for (const sx of [-1, 1]) {
    const vo = new THREE.Mesh(vTubeOuterGeo, cyanMat);
    vo.position.set(sx * 0.375, 0.63, 0.236);
    g.add(vo);
    const vi = new THREE.Mesh(vTubeInnerGeo, purpleMat);
    vi.position.set(sx * 0.325, 0.63, 0.238);
    g.add(vi);
  }

  // Instanced chrome collar clamps hugging the vertical pilasters & arch
  const dummy = new THREE.Object3D();
  const collarGeo = res.trackGeo(new THREE.TorusGeometry(0.03, 0.008, 6, 12));
  const collarMats: THREE.Matrix4[] = [];
  for (const sx of [-1, 1]) {
    for (const cy of [0.22, 0.5, 0.78, 1.06]) {
      dummy.position.set(sx * 0.375, cy, 0.236);
      dummy.rotation.set(Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      collarMats.push(dummy.matrix.clone());
    }
  }
  addInstanced(collarGeo, chromeMat, collarMats, g);

  // Art-Deco chrome keystone crown at apex
  const keystone = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.095, 0.088, 0.045)), chromeMat);
  keystone.position.set(0, archY + 0.37, 0.242);
  g.add(keystone);

  // Upper domed vinyl display window
  const windowDisc = new THREE.Mesh(
    res.trackGeo(new THREE.CircleGeometry(0.295, 28, 0, Math.PI)),
    archWindowMat,
  );
  windowDisc.position.set(0, archY - 0.02, 0.238);
  g.add(windowDisc);

  const windowLower = new THREE.Mesh(res.trackGeo(new THREE.PlaneGeometry(0.585, 0.14)), archWindowMat);
  windowLower.position.set(0, archY - 0.088, 0.238);
  g.add(windowLower);

  // Horizontal chrome console divider + song selector strip
  const consoleBar = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.66, 0.032, 0.065)), chromeMat);
  consoleBar.position.set(0, 0.945, 0.248);
  g.add(consoleBar);

  const stripPlane = new THREE.Mesh(res.trackGeo(new THREE.PlaneGeometry(0.54, 0.17)), stripMat);
  stripPlane.position.set(0, 0.84, 0.242);
  g.add(stripPlane);

  // Instanced backlit push-buttons along the selector ledge
  const btnGeo = res.trackGeo(new THREE.BoxGeometry(0.024, 0.016, 0.018));
  const cyanBtnMats: THREE.Matrix4[] = [];
  const pinkBtnMats: THREE.Matrix4[] = [];
  dummy.rotation.set(0, 0, 0);
  for (let i = 0; i < 12; i++) {
    dummy.position.set(-0.22 + i * 0.04, 0.728, 0.252);
    dummy.updateMatrix();
    (i % 2 === 0 ? cyanBtnMats : pinkBtnMats).push(dummy.matrix.clone());
  }
  addInstanced(btnGeo, cyanMat, cyanBtnMats, g);
  addInstanced(btnGeo, pinkMat, pinkBtnMats, g);

  // Lower speaker grille cloth + instanced chrome vertical ribs
  const cloth = new THREE.Mesh(res.trackGeo(new THREE.PlaneGeometry(0.54, 0.52)), grilleClothMat);
  cloth.position.set(0, 0.415, 0.236);
  g.add(cloth);

  const ribGeo = res.trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.49, 8));
  const ribMats: THREE.Matrix4[] = [];
  for (let i = 0; i < 9; i++) {
    dummy.position.set(-0.22 + i * 0.055, 0.415, 0.246);
    dummy.updateMatrix();
    ribMats.push(dummy.matrix.clone());
  }
  addInstanced(ribGeo, chromeMat, ribMats, g);

  // Centered glowing purple/pink diamond emblem over the grille
  const diamond = new THREE.Mesh(res.trackGeo(new THREE.OctahedronGeometry(0.068, 0)), pinkMat);
  diamond.scale.set(0.85, 1.35, 0.26);
  diamond.position.set(0, 0.415, 0.256);
  g.add(diamond);

  return g;
}

// 4. IRISH PUB — Golden Celtic Harp (Clàrsach) on Emerald-Velvet & Mahogany Plinth
function buildIrishCelticHarp(
  res: ResourceTracker,
  maxAnisotropy: number,
  mats: CulturalSharedMaterials,
): THREE.Group {
  const g = new THREE.Group();
  const mahoganyMat = mats.darkWalnutMat;
  const brassMat = mats.brassTrimMat;
  const goldHarpMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xdfb14b, roughness: 0.24, metalness: 0.9 }),
  );
  const velvetMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0d5c36, roughness: 0.88, metalness: 0.02 }),
  );
  const spruceMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc9934c, roughness: 0.42, metalness: 0.06 }),
  );
  const stringMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf4df9c, roughness: 0.22, metalness: 0.92 }),
  );

  // Engraved shamrock banner & plaque texture
  const bannerTex = res.trackTex(
    makeCanvas(256, 256, maxAnisotropy, (ctx, w, h) => {
      ctx.fillStyle = '#0c5733';
      ctx.fillRect(0, 0, w, h);

      // Gold double border
      ctx.strokeStyle = '#dfb14b';
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.lineWidth = 2;
      ctx.strokeRect(22, 22, w - 44, h - 44);

      drawShamrock(ctx, w * 0.5, h * 0.44, 42, '#dfb14b');

      ctx.fillStyle = '#f5d98a';
      ctx.font = 'bold 26px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('ÉIRE', w * 0.5, h * 0.82);
    }),
  );
  const bannerMat = res.trackMat(
    new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.72, metalness: 0.14 }),
  );

  // Stepped mahogany pedestal (flush at y = 0)
  const baseStep = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.7, 0.065, 0.46)), mahoganyMat);
  baseStep.position.y = 0.0325;
  g.add(baseStep);

  const pedCore = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.58, 0.38, 0.36)), mahoganyMat);
  pedCore.position.y = 0.255;
  g.add(pedCore);

  const topStep = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.68, 0.055, 0.44)), mahoganyMat);
  topStep.position.y = 0.4725;
  g.add(topStep);

  const topBrass = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.695, 0.014, 0.455)), brassMat);
  topBrass.position.y = 0.452;
  g.add(topBrass);

  // Emerald velvet cushion & hanging front shamrock banner
  const cushion = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.6, 0.03, 0.36)), velvetMat);
  cushion.position.y = 0.515;
  g.add(cushion);

  const frontBanner = new THREE.Mesh(res.trackGeo(new THREE.PlaneGeometry(0.32, 0.3)), bannerMat);
  frontBanner.position.set(0, 0.26, 0.184);
  g.add(frontBanner);

  // Brass corner pilasters on pedestal
  const cornerGeo = res.trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.38, 10));
  for (const cx of [-0.285, 0.285]) {
    for (const cz of [-0.175, 0.175]) {
      const cp = new THREE.Mesh(cornerGeo, brassMat);
      cp.position.set(cx, 0.255, cz);
      g.add(cp);
    }
  }

  // Sculpted Golden Celtic Harp resting on the cushion (base at y = 0.53)
  const harp = new THREE.Group();
  harp.position.set(0.02, 0.53, 0);

  // Carved walnut shoe anchoring the soundbox & pillar
  const shoe = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.32, 0.048, 0.14)), mahoganyMat);
  shoe.position.set(-0.08, 0.024, 0);
  harp.add(shoe);

  const shoeTrim = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.34, 0.012, 0.155)), goldHarpMat);
  shoeTrim.position.set(-0.08, 0.006, 0);
  harp.add(shoeTrim);

  // Iconic outward-bowed golden forepillar (right side, x > 0)
  const pillarCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, 0.04, 0),
    new THREE.Vector3(0.18, 0.22, 0),
    new THREE.Vector3(0.28, 0.52, 0),
    new THREE.Vector3(0.25, 0.84, 0),
    new THREE.Vector3(0.16, 1.0, 0),
  ]);
  const pillar = new THREE.Mesh(res.trackGeo(new THREE.TubeGeometry(pillarCurve, 28, 0.026, 12, false)), goldHarpMat);
  harp.add(pillar);

  // Decorative dark walnut collar rings along the forepillar
  for (const t of [0.14, 0.5, 0.86]) {
    const pt = pillarCurve.getPoint(t);
    const ring = new THREE.Mesh(res.trackGeo(new THREE.TorusGeometry(0.032, 0.009, 8, 16)), mahoganyMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(pt);
    harp.add(ring);
  }

  // Sweeping swan-neck harmonic curve linking pillar apex to soundbox top
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.16, 1.0, 0),
    new THREE.Vector3(0.04, 0.86, 0),
    new THREE.Vector3(-0.1, 0.78, 0),
    new THREE.Vector3(-0.24, 0.82, 0),
    new THREE.Vector3(-0.3, 0.74, 0),
  ]);
  const neck = new THREE.Mesh(res.trackGeo(new THREE.TubeGeometry(neckCurve, 26, 0.024, 12, false)), goldHarpMat);
  harp.add(neck);

  // Carved finial sphere at the apex & shoulder
  const apexFinial = new THREE.Mesh(res.trackGeo(new THREE.SphereGeometry(0.038, 14, 12)), goldHarpMat);
  apexFinial.position.set(0.16, 1.01, 0);
  harp.add(apexFinial);

  // Angled tapered soundbox spine (left side)
  const boxBottom = new THREE.Vector3(-0.08, 0.05, 0);
  const boxTop = new THREE.Vector3(-0.29, 0.74, 0);
  const boxVec = new THREE.Vector3().subVectors(boxTop, boxBottom);
  const boxLen = boxVec.length();
  const boxMid = new THREE.Vector3().addVectors(boxBottom, boxTop).multiplyScalar(0.5);
  const boxAngle = Math.atan2(-boxVec.x, boxVec.y);

  const soundbox = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.038, 0.082, boxLen, 10)), mahoganyMat);
  soundbox.scale.set(0.65, 1, 1.15);
  soundbox.position.copy(boxMid);
  soundbox.rotation.z = boxAngle;
  harp.add(soundbox);

  const soundboard = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.016, boxLen * 0.94, 0.1)), spruceMat);
  soundboard.position.set(boxMid.x + 0.026, boxMid.y + 0.008, 0);
  soundboard.rotation.z = boxAngle;
  harp.add(soundboard);

  // 13 instanced taut gleaming harp strings + tiny brass tuning pins
  const dummy = new THREE.Object3D();
  const unitStrGeo = res.trackGeo(new THREE.CylinderGeometry(0.0032, 0.0032, 1, 6));
  const pinGeo = res.trackGeo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.058, 6));
  pinGeo.rotateX(Math.PI / 2);
  const strMats: THREE.Matrix4[] = [];
  const pinMats: THREE.Matrix4[] = [];
  const strCount = 13;
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const quat = new THREE.Quaternion();

  for (let i = 0; i < strCount; i++) {
    const t = 0.08 + (i / (strCount - 1)) * 0.84;
    const pTop = neckCurve.getPoint(t);
    const pBot = new THREE.Vector3().lerpVectors(boxBottom, boxTop, t * 0.88 + 0.06);
    dir.subVectors(pTop, pBot);
    const len = dir.length();
    if (len < 0.04) continue;
    quat.setFromUnitVectors(up, dir.normalize());
    dummy.position.addVectors(pTop, pBot).multiplyScalar(0.5);
    dummy.quaternion.copy(quat);
    dummy.scale.set(1, len, 1);
    dummy.updateMatrix();
    strMats.push(dummy.matrix.clone());

    dummy.position.copy(pTop);
    dummy.quaternion.identity();
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pinMats.push(dummy.matrix.clone());
  }
  dummy.quaternion.identity();
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  addInstanced(unitStrGeo, stringMat, strMats, harp);
  addInstanced(pinGeo, goldHarpMat, pinMats, harp);

  g.add(harp);
  return g;
}

// 5. BRAZILIAN BOTECO — Roda de Samba: Classical Acoustic Violão on Stand + Brass-Jingled Pandeiro
function buildBotecoSambaCorner(
  res: ResourceTracker,
  maxAnisotropy: number,
  mats: CulturalSharedMaterials,
): THREE.Group {
  const g = new THREE.Group();
  const jacarandaMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x451f14, roughness: 0.34, metalness: 0.04 }),
  );
  const fretboardMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e1511, roughness: 0.56, metalness: 0.04 }),
  );
  const brassMat = mats.brassTrimMat;
  const ivoryMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.38, metalness: 0.02 }),
  );
  const stringMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe6d4a8, roughness: 0.28, metalness: 0.8 }),
  );

  // Riser front vintage painted plaque ("RODA DE SAMBA")
  const plaqueTex = res.trackTex(
    makeCanvas(256, 96, maxAnisotropy, (ctx, w, h) => {
      ctx.fillStyle = '#0d5e34';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#f2c12e';
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, w - 12, h - 12);

      ctx.fillStyle = '#f7df6e';
      ctx.font = 'bold 26px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('RODA DE SAMBA', w * 0.5, 48);

      ctx.fillStyle = '#fef9e7';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('★  VIOLÃO & PANDEIRO  ★', w * 0.5, 74);
    }),
  );
  const plaqueMat = res.trackMat(
    new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.62, metalness: 0.05 }),
  );

  // Spruce soundboard texture with warm sunburst & traditional concentric rosette
  const spruceTex = res.trackTex(
    makeCanvas(256, 256, maxAnisotropy, (ctx, w, h) => {
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.52, 24, w * 0.5, h * 0.5, w * 0.58);
      grad.addColorStop(0, '#e8be74');
      grad.addColorStop(0.62, '#cc8e3d');
      grad.addColorStop(1, '#7a3f15');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(92, 46, 14, 0.14)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 4) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
    }),
  );
  const spruceMat = res.trackMat(
    new THREE.MeshStandardMaterial({ map: spruceTex, roughness: 0.34, metalness: 0.03 }),
  );

  // Pandeiro leather drumhead texture with subtle Brazilian geometric motif
  const pandeiroTex = res.trackTex(
    makeCanvas(256, 256, maxAnisotropy, (ctx, w, h) => {
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 18, w * 0.5, h * 0.5, w * 0.52);
      grad.addColorStop(0, '#f7edd4');
      grad.addColorStop(0.75, '#e8d5a8');
      grad.addColorStop(1, '#cbb17d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle Brazilian green ring, golden diamond, navy circle
      ctx.strokeStyle = '#0f6b3a';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, 102, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#0f6b3a';
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.5 - 58);
      ctx.lineTo(w * 0.5 + 78, h * 0.5);
      ctx.lineTo(w * 0.5, h * 0.5 + 58);
      ctx.lineTo(w * 0.5 - 78, h * 0.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#e5b822';
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.5 - 44);
      ctx.lineTo(w * 0.5 + 60, h * 0.5);
      ctx.lineTo(w * 0.5, h * 0.5 + 44);
      ctx.lineTo(w * 0.5 - 60, h * 0.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#183673';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(w * 0.5 - 4, h * 0.5 + 22, 32, -Math.PI * 0.72, -Math.PI * 0.25);
      ctx.stroke();
    }),
  );
  const pandeiroHeadMat = res.trackMat(
    new THREE.MeshStandardMaterial({ map: pandeiroTex, roughness: 0.72, metalness: 0.02 }),
  );

  // Low rustic wooden boteco display bench/riser (flush at y = 0)
  const legGeo = res.trackGeo(new THREE.BoxGeometry(0.055, 0.28, 0.055));
  for (const lx of [-0.38, 0.38]) {
    for (const lz of [-0.17, 0.17]) {
      const leg = new THREE.Mesh(legGeo, mats.darkWalnutMat);
      leg.position.set(lx, 0.14, lz);
      g.add(leg);
    }
  }
  const riserTop = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.88, 0.044, 0.44)), mats.wallWoodMat);
  riserTop.position.y = 0.295;
  g.add(riserTop);

  const riserApron = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.8, 0.2, 0.36)), mats.darkWalnutMat);
  riserApron.position.y = 0.175;
  g.add(riserApron);

  const plaque = new THREE.Mesh(res.trackGeo(new THREE.PlaneGeometry(0.56, 0.19)), plaqueMat);
  plaque.position.set(0, 0.172, 0.184);
  g.add(plaque);

  const stageY = 0.317;

  // Rustic wooden A-frame guitar stand on left-center of riser
  const stand = new THREE.Group();
  stand.position.set(-0.14, stageY, -0.02);

  const strutGeo = res.trackGeo(new THREE.BoxGeometry(0.026, 0.44, 0.026));
  for (const sx of [-0.11, 0.11]) {
    const frontStrut = new THREE.Mesh(strutGeo, jacarandaMat);
    frontStrut.position.set(sx, 0.21, 0.02);
    frontStrut.rotation.x = -0.18;
    stand.add(frontStrut);

    const backStrut = new THREE.Mesh(strutGeo, jacarandaMat);
    backStrut.position.set(sx, 0.21, -0.1);
    backStrut.rotation.x = 0.28;
    stand.add(backStrut);

    const hook = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8)), jacarandaMat);
    hook.rotation.x = Math.PI / 2;
    hook.position.set(sx, 0.065, 0.09);
    stand.add(hook);
  }
  const standBar = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.24, 8)), brassMat);
  standBar.rotation.z = Math.PI / 2;
  standBar.position.set(0, 0.32, -0.02);
  stand.add(standBar);
  g.add(stand);

  // Sculpted figure-8 classical Violão leaning gently back in the stand
  const guitar = new THREE.Group();
  guitar.position.set(-0.14, stageY + 0.06, 0.085);
  guitar.rotation.x = -0.14;
  guitar.rotation.z = -0.04;

  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(0, 0);
  // Right half: lower bout -> pinched waist -> upper bout
  bodyShape.bezierCurveTo(0.14, 0, 0.2, 0.09, 0.195, 0.18);
  bodyShape.bezierCurveTo(0.19, 0.26, 0.115, 0.285, 0.115, 0.325);
  bodyShape.bezierCurveTo(0.115, 0.365, 0.155, 0.395, 0.148, 0.445);
  bodyShape.bezierCurveTo(0.14, 0.495, 0.075, 0.525, 0, 0.525);
  // Left half mirror
  bodyShape.bezierCurveTo(-0.075, 0.525, -0.14, 0.495, -0.148, 0.445);
  bodyShape.bezierCurveTo(-0.155, 0.395, -0.115, 0.365, -0.115, 0.325);
  bodyShape.bezierCurveTo(-0.115, 0.285, -0.19, 0.26, -0.195, 0.18);
  bodyShape.bezierCurveTo(-0.2, 0.09, -0.14, 0, 0, 0);

  const bodyGeo = res.trackGeo(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.095,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    }),
  );
  // Normalize UVs on extruded face so the sunburst texture fills the silhouette cleanly
  bodyGeo.computeBoundingBox();
  if (bodyGeo.boundingBox) {
    const bb = bodyGeo.boundingBox;
    const uv = bodyGeo.attributes.uv;
    const pos = bodyGeo.attributes.position;
    const sx = bb.max.x - bb.min.x || 1;
    const sy = bb.max.y - bb.min.y || 1;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) - bb.min.x) / sx, (pos.getY(i) - bb.min.y) / sy);
    }
    uv.needsUpdate = true;
  }
  const bodyMesh = new THREE.Mesh(bodyGeo, [spruceMat, jacarandaMat]);
  bodyMesh.position.z = -0.0475;
  guitar.add(bodyMesh);

  // Soundhole & concentric mosaic rosette rings
  const hole = new THREE.Mesh(res.trackGeo(new THREE.CircleGeometry(0.052, 22)), fretboardMat);
  hole.position.set(0, 0.345, 0.057);
  guitar.add(hole);

  const rosetteOuter = new THREE.Mesh(res.trackGeo(new THREE.RingGeometry(0.054, 0.068, 24)), jacarandaMat);
  rosetteOuter.position.set(0, 0.345, 0.0575);
  guitar.add(rosetteOuter);

  const rosetteGold = new THREE.Mesh(res.trackGeo(new THREE.RingGeometry(0.059, 0.063, 24)), brassMat);
  rosetteGold.position.set(0, 0.345, 0.058);
  guitar.add(rosetteGold);

  // Bridge & ivory saddle
  const bridge = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.165, 0.032, 0.014)), fretboardMat);
  bridge.position.set(0, 0.165, 0.06);
  guitar.add(bridge);

  const saddle = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.095, 0.006, 0.018)), ivoryMat);
  saddle.position.set(0, 0.168, 0.062);
  guitar.add(saddle);

  // Neck, ebony fretboard & tilted headstock
  const neck = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.056, 0.44, 0.026)), jacarandaMat);
  neck.position.set(0, 0.72, 0.042);
  guitar.add(neck);

  const fretboard = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.054, 0.49, 0.008)), fretboardMat);
  fretboard.position.set(0, 0.675, 0.058);
  guitar.add(fretboard);

  const nut = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.054, 0.008, 0.012)), ivoryMat);
  nut.position.set(0, 0.92, 0.061);
  guitar.add(nut);

  const headstock = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.076, 0.165, 0.022)), jacarandaMat);
  headstock.position.set(0, 0.995, 0.028);
  headstock.rotation.x = -0.18;
  guitar.add(headstock);

  // Instanced tuning pegs (6), metallic frets (14) & strings (6)
  const dummy = new THREE.Object3D();
  const pegGeo = res.trackGeo(new THREE.SphereGeometry(0.01, 8, 8));
  const pegMats: THREE.Matrix4[] = [];
  for (const sx of [-0.048, 0.048]) {
    for (let i = 0; i < 3; i++) {
      dummy.position.set(sx, 0.955 + i * 0.038, 0.032 - i * 0.006);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pegMats.push(dummy.matrix.clone());
    }
  }
  addInstanced(pegGeo, ivoryMat, pegMats, guitar);

  const fretGeo = res.trackGeo(new THREE.BoxGeometry(0.052, 0.0028, 0.003));
  const fretMats: THREE.Matrix4[] = [];
  for (let i = 0; i < 14; i++) {
    dummy.position.set(0, 0.44 + i * 0.034, 0.063);
    dummy.updateMatrix();
    fretMats.push(dummy.matrix.clone());
  }
  addInstanced(fretGeo, brassMat, fretMats, guitar);

  const strGeo = res.trackGeo(new THREE.CylinderGeometry(0.0018, 0.0018, 0.755, 6));
  const strMats: THREE.Matrix4[] = [];
  for (let i = 0; i < 6; i++) {
    dummy.position.set(-0.02 + i * 0.008, 0.544, 0.068);
    dummy.updateMatrix();
    strMats.push(dummy.matrix.clone());
  }
  addInstanced(strGeo, stringMat, strMats, guitar);
  g.add(guitar);

  // Traditional Brazilian Pandeiro leaning to the right of the Violão on the riser
  const pandeiro = new THREE.Group();
  pandeiro.position.set(0.24, stageY + 0.16, 0.03);
  pandeiro.rotation.y = -0.34;
  pandeiro.rotation.x = -0.18;

  const rimGeo = res.trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.052, 24, 1, true));
  rimGeo.rotateX(Math.PI / 2);
  pandeiro.add(new THREE.Mesh(rimGeo, jacarandaMat));

  const hoopGeo = res.trackGeo(new THREE.TorusGeometry(0.152, 0.0075, 8, 24));
  for (const hz of [-0.025, 0.025]) {
    const hoop = new THREE.Mesh(hoopGeo, brassMat);
    hoop.position.z = hz;
    pandeiro.add(hoop);
  }

  const head = new THREE.Mesh(res.trackGeo(new THREE.CircleGeometry(0.149, 24)), pandeiroHeadMat);
  head.position.z = 0.026;
  pandeiro.add(head);

  const backHead = new THREE.Mesh(res.trackGeo(new THREE.CircleGeometry(0.148, 24)), fretboardMat);
  backHead.rotation.y = Math.PI;
  backHead.position.z = -0.02;
  pandeiro.add(backHead);

  // 6 gleaming brass platinelas (jingle pairs) around the pandeiro rim
  const jingleGeo = res.trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.01, 12));
  const jingleMats: THREE.Matrix4[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 0.153, Math.sin(a) * 0.153, 0);
    dummy.rotation.set(0, 0, a + Math.PI / 2);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    jingleMats.push(dummy.matrix.clone());
  }
  dummy.rotation.set(0, 0, 0);
  addInstanced(jingleGeo, brassMat, jingleMats, pandeiro);
  g.add(pandeiro);

  return g;
}

// 6. CLASSIC CLUB — Antique Brass-Meridian World Globe on Turned Mahogany Compass Stand
function buildClassicAntiqueGlobe(
  res: ResourceTracker,
  maxAnisotropy: number,
  mats: CulturalSharedMaterials,
): THREE.Group {
  const g = new THREE.Group();
  const mahoganyMat = mats.darkWalnutMat;
  const brassMat = mats.brassTrimMat;

  // Vintage 19th-century parchment & muted-teal world map texture
  const mapTex = res.trackTex(
    makeCanvas(512, 256, maxAnisotropy, (ctx, w, h) => {
      const sea = ctx.createLinearGradient(0, 0, 0, h);
      sea.addColorStop(0, '#4f6d73');
      sea.addColorStop(0.5, '#3b5861');
      sea.addColorStop(1, '#4f6d73');
      ctx.fillStyle = sea;
      ctx.fillRect(0, 0, w, h);

      // Aged parchment wash
      ctx.fillStyle = 'rgba(218, 192, 138, 0.24)';
      ctx.fillRect(0, 0, w, h);

      // Graticule latitude/longitude lines
      ctx.strokeStyle = 'rgba(232, 206, 150, 0.28)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 32; y < h; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Stylized vintage continents in warm sepia/ochre
      const drawContinent = (pts: [number, number][], fill: string) => {
        ctx.fillStyle = fill;
        ctx.strokeStyle = '#5c4022';
        ctx.lineWidth = 2;
        ctx.beginPath();
        pts.forEach(([px, py], i) => {
          if (i === 0) ctx.moveTo(px * w, py * h);
          else ctx.lineTo(px * w, py * h);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      };

      // North America
      drawContinent(
        [
          [0.08, 0.2], [0.22, 0.16], [0.28, 0.26], [0.25, 0.38], [0.19, 0.48], [0.14, 0.44], [0.1, 0.32],
        ],
        '#d7b878',
      );
      // South America
      drawContinent(
        [
          [0.2, 0.5], [0.28, 0.52], [0.33, 0.62], [0.28, 0.78], [0.24, 0.88], [0.21, 0.72], [0.19, 0.58],
        ],
        '#cfa965',
      );
      // Europe
      drawContinent(
        [
          [0.44, 0.18], [0.56, 0.16], [0.58, 0.28], [0.52, 0.35], [0.43, 0.34], [0.41, 0.26],
        ],
        '#d9bc80',
      );
      // Africa
      drawContinent(
        [
          [0.43, 0.38], [0.56, 0.38], [0.62, 0.52], [0.56, 0.76], [0.5, 0.78], [0.46, 0.58], [0.4, 0.48],
        ],
        '#c9a25e',
      );
      // Asia
      drawContinent(
        [
          [0.57, 0.16], [0.84, 0.18], [0.88, 0.34], [0.78, 0.48], [0.68, 0.5], [0.6, 0.38],
        ],
        '#d4b370',
      );
      // Australia
      drawContinent(
        [
          [0.76, 0.62], [0.88, 0.62], [0.9, 0.75], [0.8, 0.78], [0.75, 0.7],
        ],
        '#caa35f',
      );

      // Equator & Tropic dashed brass lines
      ctx.strokeStyle = 'rgba(218, 165, 58, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 4]);
      for (const ey of [h * 0.37, h * 0.5, h * 0.63]) {
        ctx.beginPath();
        ctx.moveTo(0, ey);
        ctx.lineTo(w, ey);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }),
  );
  const globeMat = res.trackMat(
    new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.34, metalness: 0.04 }),
  );

  // Lower deck compass rose texture
  const compassTex = res.trackTex(
    makeCanvas(256, 256, maxAnisotropy, (ctx, w, h) => {
      const cx = w * 0.5;
      const cy = h * 0.5;
      ctx.fillStyle = '#e6d3a7';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = '#3b2412';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx, cy, 114, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 98, 0, Math.PI * 2);
      ctx.stroke();

      // 8-point compass star
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
        const len = i % 2 === 0 ? 84 : 56;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a);
        ctx.fillStyle = i % 2 === 0 ? '#7c1d1d' : '#3b2412';
        ctx.beginPath();
        ctx.moveTo(0, -len);
        ctx.lineTo(14, 0);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#c99738';
        ctx.beginPath();
        ctx.moveTo(0, -len);
        ctx.lineTo(-14, 0);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = '#241409';
      ctx.font = 'bold 20px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('N', cx, 36);
      ctx.fillText('S', cx, h - 22);
      ctx.fillText('E', w - 26, cy + 7);
      ctx.fillText('W', 28, cy + 7);
    }),
  );
  const compassMat = res.trackMat(
    new THREE.MeshStandardMaterial({ map: compassTex, roughness: 0.44, metalness: 0.08 }),
  );

  // Turned mahogany central pedestal stem & stepped base (flush at y = 0, radii >= 0.005)
  const baseProfile = [
    new THREE.Vector2(0.005, 0.0),
    new THREE.Vector2(0.28, 0.0),
    new THREE.Vector2(0.28, 0.032),
    new THREE.Vector2(0.24, 0.068),
    new THREE.Vector2(0.24, 0.1),
    new THREE.Vector2(0.21, 0.12),
    new THREE.Vector2(0.005, 0.12),
  ];
  g.add(new THREE.Mesh(res.trackGeo(new THREE.LatheGeometry(baseProfile, 28)), mahoganyMat));

  const compassDisc = new THREE.Mesh(res.trackGeo(new THREE.CircleGeometry(0.195, 28)), compassMat);
  compassDisc.rotation.x = -Math.PI / 2;
  compassDisc.position.y = 0.122;
  g.add(compassDisc);

  const compassRim = new THREE.Mesh(res.trackGeo(new THREE.TorusGeometry(0.198, 0.009, 8, 28)), brassMat);
  compassRim.rotation.x = Math.PI / 2;
  compassRim.position.y = 0.124;
  g.add(compassRim);

  // 3 turned mahogany baluster columns supporting the equatorial horizon ring
  const colProfile = [
    new THREE.Vector2(0.005, 0.0),
    new THREE.Vector2(0.024, 0.0),
    new THREE.Vector2(0.018, 0.06),
    new THREE.Vector2(0.028, 0.18),
    new THREE.Vector2(0.016, 0.42),
    new THREE.Vector2(0.026, 0.54),
    new THREE.Vector2(0.018, 0.62),
    new THREE.Vector2(0.024, 0.72),
    new THREE.Vector2(0.005, 0.72),
  ];
  const colGeo = res.trackGeo(new THREE.LatheGeometry(colProfile, 12));
  const ferruleGeo = res.trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.024, 12));
  const ringY = 0.86;

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    const rx = Math.cos(a) * 0.245;
    const rz = Math.sin(a) * 0.245;
    const col = new THREE.Mesh(colGeo, mahoganyMat);
    col.position.set(rx, 0.11, rz);
    // Gently flare outward toward the wider equatorial ring
    col.rotation.z = -Math.cos(a) * 0.11;
    col.rotation.x = Math.sin(a) * 0.11;
    g.add(col);

    const botF = new THREE.Mesh(ferruleGeo, brassMat);
    botF.position.set(rx, 0.115, rz);
    g.add(botF);

    const topF = new THREE.Mesh(ferruleGeo, brassMat);
    topF.position.set(Math.cos(a) * 0.32, ringY - 0.03, Math.sin(a) * 0.32);
    g.add(topF);
  }

  // Watertight horizontal mahogany equatorial/horizon ring edged in brass
  const horizonProfile = [
    new THREE.Vector2(0.31, -0.021),
    new THREE.Vector2(0.375, -0.021),
    new THREE.Vector2(0.375, 0.021),
    new THREE.Vector2(0.31, 0.021),
    new THREE.Vector2(0.31, -0.021),
  ];
  const horizonRing = new THREE.Mesh(res.trackGeo(new THREE.LatheGeometry(horizonProfile, 36)), mahoganyMat);
  horizonRing.position.y = ringY;
  g.add(horizonRing);

  const horizonTop = new THREE.Mesh(res.trackGeo(new THREE.RingGeometry(0.316, 0.369, 36)), brassMat);
  horizonTop.rotation.x = -Math.PI / 2;
  horizonTop.position.y = ringY + 0.022;
  g.add(horizonTop);

  const horizonTrim = new THREE.Mesh(res.trackGeo(new THREE.TorusGeometry(0.376, 0.008, 8, 32)), brassMat);
  horizonTrim.rotation.x = Math.PI / 2;
  horizonTrim.position.y = ringY;
  g.add(horizonTrim);

  // Full vertical antique brass meridian cradle ring
  const globeCenterY = ringY + 0.02;
  const meridian = new THREE.Mesh(res.trackGeo(new THREE.TorusGeometry(0.312, 0.012, 10, 36)), brassMat);
  meridian.position.y = globeCenterY;
  g.add(meridian);

  // Tilted Earth sphere (real 23.4° axial obliquity) + brass axial rod & pole finials
  const tiltGroup = new THREE.Group();
  tiltGroup.position.y = globeCenterY;
  tiltGroup.rotation.z = -0.408;

  const sphere = new THREE.Mesh(res.trackGeo(new THREE.SphereGeometry(0.268, 36, 26)), globeMat);
  sphere.rotation.y = -0.8; // Show Americas / Atlantic / Europe facing the room
  tiltGroup.add(sphere);

  const axisRod = new THREE.Mesh(res.trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.68, 10)), brassMat);
  tiltGroup.add(axisRod);

  const capGeo = res.trackGeo(new THREE.CylinderGeometry(0.028, 0.04, 0.024, 14));
  const finialGeo = res.trackGeo(new THREE.SphereGeometry(0.02, 10, 10));
  for (const sy of [-1, 1]) {
    const cap = new THREE.Mesh(capGeo, brassMat);
    cap.position.y = sy * 0.275;
    if (sy < 0) cap.rotation.x = Math.PI;
    tiltGroup.add(cap);

    const fin = new THREE.Mesh(finialGeo, brassMat);
    fin.position.y = sy * 0.34;
    tiltGroup.add(fin);
  }
  g.add(tiltGroup);

  return g;
}

/**
 * Builds and positions the signature cultural centerpiece for the active room theme.
 * Strictly gated per theme so inactive themes allocate zero geometries, materials, or textures.
 */
export function buildCulturalCenterpiece(
  theme: RoomThemeId,
  res: ResourceTracker,
  maxAnisotropy: number,
  mats: CulturalSharedMaterials,
): THREE.Group {
  let piece: THREE.Group;

  switch (theme) {
    case 'wild_west_saloon':
      piece = buildSaloonPiano(res, maxAnisotropy, mats);
      piece.position.set(3.36, FLOOR_Y, -4.92);
      piece.rotation.y = 0;
      break;
    case 'japanese_izakaya':
      piece = buildIzakayaSamuraiDisplay(res, maxAnisotropy, mats);
      piece.position.set(3.4, FLOOR_Y, -4.76);
      piece.rotation.y = -0.24;
      break;
    case 'neon_retro':
      piece = buildNeonJukebox(res, maxAnisotropy, mats);
      piece.position.set(3.4, FLOOR_Y, -4.88);
      piece.rotation.y = 0;
      break;
    case 'irish_pub':
      piece = buildIrishCelticHarp(res, maxAnisotropy, mats);
      piece.position.set(3.4, FLOOR_Y, -4.76);
      piece.rotation.y = -0.32;
      break;
    case 'brazilian_boteco':
      piece = buildBotecoSambaCorner(res, maxAnisotropy, mats);
      piece.position.set(3.4, FLOOR_Y, -4.76);
      piece.rotation.y = -0.28;
      break;
    case 'classic_club':
    default:
      piece = buildClassicAntiqueGlobe(res, maxAnisotropy, mats);
      piece.position.set(3.4, FLOOR_Y, -4.76);
      piece.rotation.y = -0.35;
      break;
  }

  piece.name = `culturalCenterpiece_${theme}`;
  return piece;
}
