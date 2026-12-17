import type { BallSnapshot, CueSpec, TableSpec } from '../types/game';

export const TABLE_HALF_L = 1.27; // X axis: -1.27 .. +1.27 (2.54m)
export const TABLE_HALF_W = 0.635; // Z axis: -0.635 .. +0.635 (1.27m)
export const BALL_RADIUS = 0.028575; // 57.15mm regulation diameter
export const HEADSTRING_X = -TABLE_HALF_L * 0.5;
export const FOOTSPOT_X = TABLE_HALF_L * 0.5;

export interface PocketDef {
  id: number;
  x: number;
  z: number;
  radius: number;
  isCorner: boolean;
}

export const POCKETS: PocketDef[] = [
  { id: 0, x: -TABLE_HALF_L - 0.014, z: -TABLE_HALF_W - 0.014, radius: 0.068, isCorner: true },
  { id: 1, x: 0, z: -TABLE_HALF_W - 0.028, radius: 0.055, isCorner: false },
  { id: 2, x: TABLE_HALF_L + 0.014, z: -TABLE_HALF_W - 0.014, radius: 0.068, isCorner: true },
  { id: 3, x: -TABLE_HALF_L - 0.014, z: TABLE_HALF_W + 0.014, radius: 0.068, isCorner: true },
  { id: 4, x: 0, z: TABLE_HALF_W + 0.028, radius: 0.055, isCorner: false },
  { id: 5, x: TABLE_HALF_L + 0.014, z: TABLE_HALF_W + 0.014, radius: 0.068, isCorner: true },
];

export interface PhysicsBall {
  id: number; // 0 = cue, 1..7 = solid, 8 = eight, 9..15 = stripe
  x: number;
  y: number; // vertical height (BALL_RADIUS on felt, drops in pocket)
  z: number;
  vx: number;
  vy: number;
  vz: number;
  wx: number; // angular velocity rad/s around X
  wy: number; // sidespin around Y
  wz: number; // angular velocity rad/s around Z
  potted: boolean;
  pocketProgress: number;
  targetPocketId: number | null;
  pocketSlot: number;
}

export function findNearestPocketId(x: number, z: number): number {
  let bestId = 0;
  let bestDist = Infinity;
  for (let i = 0; i < POCKETS.length; i++) {
    const d = Math.hypot(POCKETS[i].x - x, POCKETS[i].z - z);
    if (d < bestDist) {
      bestDist = d;
      bestId = POCKETS[i].id;
    }
  }
  return bestId;
}

export function getPocketBallRestPosition(
  pocketId: number,
  slot: number,
): { x: number; y: number; z: number } {
  const p = POCKETS[pocketId] ?? POCKETS[0];
  const s = Math.max(0, slot);
  if (s === 0) {
    return { x: p.x, y: -0.194, z: p.z };
  }
  const angle = s * 2.39996 + pocketId * 0.85;
  const rOff = s >= 3 ? 0.011 : 0.013;
  const restY =
    s === 1 ? -0.140 : s === 2 ? -0.088 : Math.min(-0.048, -0.194 + s * 0.048);
  return {
    x: p.x + Math.cos(angle) * rOff,
    y: restY,
    z: p.z + Math.sin(angle) * rOff,
  };
}

export interface PhysicsEvents {
  onBallCollision?: (impulse: number, x: number, z: number) => void;
  onCushionHit?: (speed: number, x: number, z: number) => void;
  onPocketDrop?: (ballId: number, pocketId: number) => void;
}

export interface TurnPhysicsTracker {
  firstTouchedBallId: number | null;
  cushionTouchedAfterHit: boolean;
  pottedBallIds: number[];
}

export function createRackBalls(): PhysicsBall[] {
  const balls: PhysicsBall[] = [];

  // Cue ball
  balls.push({
    id: 0,
    x: HEADSTRING_X,
    y: BALL_RADIUS,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    wx: 0,
    wy: 0,
    wz: 0,
    potted: false,
    pocketProgress: 0,
    targetPocketId: null,
    pocketSlot: 0,
  });

  // Regulation 8-ball rack: 8 in center (row 2, col 1), solid & stripe on rear corners
  const solids = [1, 2, 3, 4, 5, 6, 7];
  const stripes = [9, 10, 11, 12, 13, 14, 15];
  // Deterministic balanced order with slight shuffle feel
  const rackOrder: number[] = new Array(15).fill(0);
  rackOrder[0] = solids[0]; // 1 at apex
  rackOrder[4] = 8; // 8 in center
  rackOrder[10] = solids[1]; // corner A solid
  rackOrder[14] = stripes[0]; // corner B stripe

  const remaining = [
    solids[2], stripes[1], solids[3], stripes[2],
    solids[4], stripes[3], solids[5], stripes[4],
    solids[6], stripes[5], stripes[6],
  ];

  let remIdx = 0;
  for (let i = 0; i < 15; i++) {
    if (rackOrder[i] === 0) {
      rackOrder[i] = remaining[remIdx++];
    }
  }

  const spacing = BALL_RADIUS * 2.008;
  const rowDx = spacing * Math.sqrt(3) * 0.5;
  let ballSlot = 0;

  for (let row = 0; row < 5; row++) {
    const count = row + 1;
    const x = FOOTSPOT_X + row * rowDx;
    const zStart = -((count - 1) * spacing) / 2;
    for (let col = 0; col < count; col++) {
      const z = zStart + col * spacing;
      const id = rackOrder[ballSlot++];
      balls.push({
        id,
        x,
        y: BALL_RADIUS,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        wx: 0,
        wy: 0,
        wz: 0,
        potted: false,
        pocketProgress: 0,
        targetPocketId: null,
        pocketSlot: 0,
      });
    }
  }

  return balls;
}

export function applyShotImpulse(
  cueBall: PhysicsBall,
  angle: number,
  power: number, // 0..1
  spinX: number, // -1..1 (right/left english)
  spinY: number, // -1..1 (top/back spin)
  cue: CueSpec,
): void {
  const clampedPower = Math.max(0.05, Math.min(1, power));
  const powerScale = 0.86 + (cue.power / 10) * 0.28; // 0.89 .. 1.14
  const maxSpeed = 6.9 * powerScale;
  const speed = Math.pow(clampedPower, 1.15) * maxSpeed;

  const dx = Math.cos(angle);
  const dz = Math.sin(angle);

  cueBall.vx = dx * speed;
  cueBall.vz = dz * speed;
  cueBall.vy = 0;

  const spinScale = 0.75 + (cue.spin / 10) * 0.65;
  // Natural forward roll angular speed = speed / R around perp axis (-dz, dx)
  // Topspin (spinY > 0) adds forward angular velocity; backspin (spinY < 0) reverses it!
  const targetSpinFactor = spinY * 2.2 * spinScale;
  const rollMagnitude = (speed / BALL_RADIUS) * targetSpinFactor;

  // For movement in +X (dx=1, dz=0), forward roll is negative rotation around Z (wz < 0)
  // and for movement in +Z (dx=0, dz=1), forward roll is positive rotation around X (wx > 0)
  cueBall.wx = dz * rollMagnitude;
  cueBall.wz = -dx * rollMagnitude;
  cueBall.wy = -spinX * (speed / BALL_RADIUS) * 0.9 * spinScale;
}

interface CushionJawSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  r: number;
}

const JAW_R = 0.004;

// Continuous angled cushion facing capsules tangent to straight rails (zero cliff/snag edges)
const POCKET_JAW_SEGMENTS: CushionJawSegment[] = [
  // Corner pockets (long-rail jaws & short-rail jaws)
  { x1: -TABLE_HALF_L + 0.068, z1: -TABLE_HALF_W - JAW_R, x2: -TABLE_HALF_L + 0.032, z2: -TABLE_HALF_W - 0.036, r: JAW_R },
  { x1: -TABLE_HALF_L - JAW_R, z1: -TABLE_HALF_W + 0.068, x2: -TABLE_HALF_L - 0.036, z2: -TABLE_HALF_W + 0.032, r: JAW_R },

  { x1: TABLE_HALF_L - 0.068, z1: -TABLE_HALF_W - JAW_R, x2: TABLE_HALF_L - 0.032, z2: -TABLE_HALF_W - 0.036, r: JAW_R },
  { x1: TABLE_HALF_L + JAW_R, z1: -TABLE_HALF_W + 0.068, x2: TABLE_HALF_L + 0.036, z2: -TABLE_HALF_W + 0.032, r: JAW_R },

  { x1: -TABLE_HALF_L + 0.068, z1: TABLE_HALF_W + JAW_R, x2: -TABLE_HALF_L + 0.032, z2: TABLE_HALF_W + 0.036, r: JAW_R },
  { x1: -TABLE_HALF_L - JAW_R, z1: TABLE_HALF_W - 0.068, x2: -TABLE_HALF_L - 0.036, z2: TABLE_HALF_W - 0.032, r: JAW_R },

  { x1: TABLE_HALF_L - 0.068, z1: TABLE_HALF_W + JAW_R, x2: TABLE_HALF_L - 0.032, z2: TABLE_HALF_W + 0.036, r: JAW_R },
  { x1: TABLE_HALF_L + JAW_R, z1: TABLE_HALF_W - 0.068, x2: TABLE_HALF_L + 0.036, z2: TABLE_HALF_W - 0.032, r: JAW_R },

  // Side / middle pockets (x = 0, z = ±TABLE_HALF_W): wide 14.4cm mouth funneling cleanly to 11.6cm throat
  { x1: -0.072, z1: -TABLE_HALF_W - JAW_R, x2: -0.058, z2: -TABLE_HALF_W - 0.034, r: JAW_R },
  { x1: 0.072, z1: -TABLE_HALF_W - JAW_R, x2: 0.058, z2: -TABLE_HALF_W - 0.034, r: JAW_R },
  { x1: -0.072, z1: TABLE_HALF_W + JAW_R, x2: -0.058, z2: TABLE_HALF_W + 0.034, r: JAW_R },
  { x1: 0.072, z1: TABLE_HALF_W + JAW_R, x2: 0.058, z2: TABLE_HALF_W + 0.034, r: JAW_R },
];

export function stepPhysics(
  balls: PhysicsBall[],
  dt: number,
  table: TableSpec,
  tracker: TurnPhysicsTracker,
  events?: PhysicsEvents,
): boolean {
  const subSteps = Math.max(8, Math.ceil(dt * 480));
  const subDt = dt / subSteps;
  const g = 9.81;
  const muSlide = 0.21 * table.frictionScale;
  const muRoll = 0.015 * table.frictionScale;
  const muSpinY = 0.085;
  const restitutionBall = 0.955;
  const restitutionWall = 0.83;

  for (let step = 0; step < subSteps; step++) {
    // 1. Update positions & friction (sliding vs rolling)
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (b.potted) {
        if (b.pocketProgress < 1 && b.targetPocketId !== null) {
          const rest = getPocketBallRestPosition(b.targetPocketId, b.pocketSlot);
          b.x += (rest.x - b.x) * Math.min(1, subDt * 12);
          b.z += (rest.z - b.z) * Math.min(1, subDt * 12);
          b.vy -= g * subDt * 1.15;
          b.y += b.vy * subDt;
          b.wx *= Math.max(0, 1 - subDt * 6);
          b.wy *= Math.max(0, 1 - subDt * 6);
          b.wz *= Math.max(0, 1 - subDt * 6);
          if (b.y <= rest.y) {
            b.y = rest.y;
            if (b.vy < -0.22) {
              b.vy = -b.vy * 0.26;
            } else {
              b.vy = 0;
              b.x = rest.x;
              b.z = rest.z;
              b.pocketProgress = 1;
            }
          } else {
            b.pocketProgress = Math.min(0.92, b.pocketProgress + subDt * 1.8);
          }
        }
        continue;
      }

      // Check pocket lip funneling & capture
      for (let pIdx = 0; pIdx < POCKETS.length; pIdx++) {
        const p = POCKETS[pIdx];
        const dx = p.x - b.x;
        const dz = p.z - b.z;
        const dist = Math.hypot(dx, dz);

        // Subtle gravitational pull when ball reaches pocket rim bevel
        if (dist < p.radius + 0.014 && dist > 0.001) {
          const nx = dx / dist;
          const nz = dz / dist;
          b.vx += nx * 1.35 * subDt;
          b.vz += nz * 1.35 * subDt;
        }

        if (dist < p.radius - BALL_RADIUS * 0.02) {
          let existingInPocket = 0;
          for (let k = 0; k < balls.length; k++) {
            const other = balls[k];
            if (other.id !== b.id && other.potted && other.targetPocketId === p.id) {
              existingInPocket++;
            }
          }
          b.potted = true;
          b.targetPocketId = p.id;
          b.pocketSlot = existingInPocket;
          b.pocketProgress = 0;
          b.vy = -0.28;
          b.vx *= 0.25;
          b.vz *= 0.25;
          if (!tracker.pottedBallIds.includes(b.id)) {
            tracker.pottedBallIds.push(b.id);
          }
          events?.onPocketDrop?.(b.id, p.id);
          break;
        }
      }
      if (b.potted) continue;

      // Contact velocity at bottom of ball (0, -R, 0):
      const vcx = b.vx + b.wz * BALL_RADIUS;
      const vcz = b.vz - b.wx * BALL_RADIUS;
      const vcMag = Math.hypot(vcx, vcz);

      if (vcMag > 0.015) {
        const ux = vcx / vcMag;
        const uz = vcz / vcMag;
        const dvSlide = muSlide * g * subDt;
        const slipCorrection = Math.min(vcMag, dvSlide * 3.5);

        b.vx -= ux * dvSlide;
        b.vz -= uz * dvSlide;
        const dw = (2.5 * dvSlide) / BALL_RADIUS;
        b.wz -= ux * dw;
        b.wx += uz * dw;

        if (slipCorrection <= dvSlide && vcMag < 0.03) {
          b.wz = -b.vx / BALL_RADIUS;
          b.wx = b.vz / BALL_RADIUS;
        }
      } else {
        const speed = Math.hypot(b.vx, b.vz);
        if (speed > 0.0001) {
          const dvRoll = muRoll * g * subDt;
          const nextSpeed = Math.max(0, speed - dvRoll);
          const scale = nextSpeed / speed;
          b.vx *= scale;
          b.vz *= scale;
          b.wz = -b.vx / BALL_RADIUS;
          b.wx = b.vz / BALL_RADIUS;
        } else {
          b.vx = 0;
          b.vz = 0;
          b.wx = 0;
          b.wz = 0;
        }
      }

      // Sidespin (english) curve & decay
      if (Math.abs(b.wy) > 0.05) {
        if (vcMag > 0.05) {
          b.vx += -b.vz * b.wy * 0.0016 * subDt;
          b.vz += b.vx * b.wy * 0.0016 * subDt;
        }
        const decay = Math.max(0, Math.abs(b.wy) - muSpinY * g * subDt * 35);
        b.wy = Math.sign(b.wy) * decay;
      } else {
        b.wy = 0;
      }

      b.x += b.vx * subDt;
      b.z += b.vz * subDt;

      // 2. Angled Pocket Jaw Facings (smooth capsule collisions along pocket mouths)
      for (let k = 0; k < POCKET_JAW_SEGMENTS.length; k++) {
        const seg = POCKET_JAW_SEGMENTS[k];
        const sdx = seg.x2 - seg.x1;
        const sdz = seg.z2 - seg.z1;
        const lenSq = sdx * sdx + sdz * sdz;
        const t =
          lenSq > 1e-10
            ? Math.max(0, Math.min(1, ((b.x - seg.x1) * sdx + (b.z - seg.z1) * sdz) / lenSq))
            : 0;
        const cx = seg.x1 + t * sdx;
        const cz = seg.z1 + t * sdz;
        const jdx = b.x - cx;
        const jdz = b.z - cz;
        const minD = BALL_RADIUS + seg.r;
        const dSq = jdx * jdx + jdz * jdz;
        if (dSq < minD * minD && dSq > 1e-10) {
          const d = Math.sqrt(dSq);
          const nx = jdx / d;
          const nz = jdz / d;
          b.x = cx + nx * minD;
          b.z = cz + nz * minD;
          const vn = b.vx * nx + b.vz * nz;
          if (vn < 0) {
            b.vx -= (1 + restitutionWall * 0.92) * vn * nx;
            b.vz -= (1 + restitutionWall * 0.92) * vn * nz;
            if (tracker.firstTouchedBallId !== null) tracker.cushionTouchedAfterHit = true;
            if (Math.abs(vn) > 0.14) events?.onCushionHit?.(Math.abs(vn), b.x, b.z);
          }
        }
      }

      // 3. Straight Cushion / Rail collisions (only along actual cushion spans outside pocket mouths)
      const maxX = TABLE_HALF_L - BALL_RADIUS;
      const maxZ = TABLE_HALF_W - BALL_RADIUS;
      const absX = Math.abs(b.x);
      const absZ = Math.abs(b.z);

      const onShortRailSpan = absZ <= TABLE_HALF_W - 0.068;
      const onLongRailSpan = absX >= 0.072 && absX <= TABLE_HALF_L - 0.068;

      if (onShortRailSpan) {
        if (b.x < -maxX) {
          b.x = -maxX;
          const impact = Math.abs(b.vx);
          b.vx = Math.abs(b.vx) * restitutionWall;
          b.vz += b.wy * BALL_RADIUS * 0.14;
          b.wy *= 0.65;
          if (tracker.firstTouchedBallId !== null) tracker.cushionTouchedAfterHit = true;
          if (impact > 0.12) events?.onCushionHit?.(impact, b.x, b.z);
        } else if (b.x > maxX) {
          b.x = maxX;
          const impact = Math.abs(b.vx);
          b.vx = -Math.abs(b.vx) * restitutionWall;
          b.vz -= b.wy * BALL_RADIUS * 0.14;
          b.wy *= 0.65;
          if (tracker.firstTouchedBallId !== null) tracker.cushionTouchedAfterHit = true;
          if (impact > 0.12) events?.onCushionHit?.(impact, b.x, b.z);
        }
      }

      if (onLongRailSpan) {
        if (b.z < -maxZ) {
          b.z = -maxZ;
          const impact = Math.abs(b.vz);
          b.vz = Math.abs(b.vz) * restitutionWall;
          b.vx -= b.wy * BALL_RADIUS * 0.14;
          b.wy *= 0.65;
          if (tracker.firstTouchedBallId !== null) tracker.cushionTouchedAfterHit = true;
          if (impact > 0.12) events?.onCushionHit?.(impact, b.x, b.z);
        } else if (b.z > maxZ) {
          b.z = maxZ;
          const impact = Math.abs(b.vz);
          b.vz = -Math.abs(b.vz) * restitutionWall;
          b.vx += b.wy * BALL_RADIUS * 0.14;
          b.wy *= 0.65;
          if (tracker.firstTouchedBallId !== null) tracker.cushionTouchedAfterHit = true;
          if (impact > 0.12) events?.onCushionHit?.(impact, b.x, b.z);
        }
      }

      // Outer pocket backstop containment so ultra-fast shots never escape table perimeter
      const outerX = TABLE_HALF_L + 0.024;
      const outerZ = TABLE_HALF_W + 0.036;
      if (absX > outerX) {
        const imp = Math.abs(b.vx);
        b.x = Math.sign(b.x) * outerX;
        b.vx = -b.vx * 0.45;
        if (imp > 0.18) events?.onCushionHit?.(imp * 0.5, b.x, b.z);
      }
      if (absZ > outerZ) {
        const imp = Math.abs(b.vz);
        b.z = Math.sign(b.z) * outerZ;
        b.vz = -b.vz * 0.45;
        if (imp > 0.18) events?.onCushionHit?.(imp * 0.5, b.x, b.z);
      }
    }

    // 3. Ball-Ball elastic collisions
    const minDist = BALL_RADIUS * 2;
    const minDistSq = minDist * minDist;

    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (a.potted) continue;
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (b.potted) continue;

        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const distSq = dx * dx + dz * dz;
        if (distSq >= minDistSq || distSq < 1e-12) continue;

        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;

        if (tracker.firstTouchedBallId === null) {
          if (a.id === 0) tracker.firstTouchedBallId = b.id;
          else if (b.id === 0) tracker.firstTouchedBallId = a.id;
        }

        const overlap = (minDist - dist) * 0.502;
        a.x -= nx * overlap;
        a.z -= nz * overlap;
        b.x += nx * overlap;
        b.z += nz * overlap;

        const rvx = b.vx - a.vx;
        const rvz = b.vz - a.vz;
        const velAlongNormal = rvx * nx + rvz * nz;

        if (velAlongNormal < 0) {
          const jImpulse = (-(1 + restitutionBall) * velAlongNormal) / 2;
          const ix = jImpulse * nx;
          const iz = jImpulse * nz;

          a.vx -= ix;
          a.vz -= iz;
          b.vx += ix;
          b.vz += iz;

          const tx = -nz;
          const tz = nx;
          const spinThrow = (a.wy - b.wy) * BALL_RADIUS * 0.028;
          b.vx += tx * spinThrow;
          b.vz += tz * spinThrow;
          a.vx -= tx * spinThrow * 0.5;
          a.vz -= tz * spinThrow * 0.5;

          const impactMag = Math.abs(velAlongNormal);
          if (impactMag > 0.05) {
            events?.onBallCollision?.(impactMag, (a.x + b.x) * 0.5, (a.z + b.z) * 0.5);
          }
        }
      }
    }
  }

  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    if (b.potted) {
      if (b.pocketProgress < 1) return true;
      continue;
    }
    const speedSq = b.vx * b.vx + b.vz * b.vz;
    if (speedSq > 0.00016 || Math.abs(b.wx) > 0.45 || Math.abs(b.wz) > 0.45) {
      return true;
    }
    b.vx = 0;
    b.vz = 0;
    b.wx = 0;
    b.wy = 0;
    b.wz = 0;
  }

  return false;
}

export interface AimPrediction {
  cueEndX: number;
  cueEndZ: number;
  hitBallId: number | null;
  targetDirX: number;
  targetDirZ: number;
  cueDeflectX: number;
  cueDeflectZ: number;
  willPotPocketId: number | null;
  cueScratchRisk: boolean;
}

function findPocketAlongRay(
  ox: number,
  oz: number,
  dirX: number,
  dirZ: number,
  maxRailDist: number,
): { pocketId: number; dist: number } | null {
  let bestPocketId: number | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < POCKETS.length; i++) {
    const p = POCKETS[i];
    const pcx = p.x - ox;
    const pcz = p.z - oz;
    const proj = pcx * dirX + pcz * dirZ;
    if (proj <= 0.01 || proj > maxRailDist + 0.068) continue;
    const perpSq = pcx * pcx + pcz * pcz - proj * proj;
    const captureR = p.radius - BALL_RADIUS * 0.08;
    if (perpSq < captureR * captureR && proj < bestDist) {
      bestDist = proj;
      bestPocketId = p.id;
    }
  }
  return bestPocketId !== null ? { pocketId: bestPocketId, dist: bestDist } : null;
}

export function predictAimTrajectory(
  balls: PhysicsBall[],
  angle: number,
  precisionLevel: number, // 1..10
  spinX = 0,
  spinY = 0,
): AimPrediction {
  const cue = balls.find((b) => b.id === 0);
  if (!cue || cue.potted) {
    return {
      cueEndX: 0,
      cueEndZ: 0,
      hitBallId: null,
      targetDirX: 0,
      targetDirZ: 0,
      cueDeflectX: 0,
      cueDeflectZ: 0,
      willPotPocketId: null,
      cueScratchRisk: false,
    };
  }

  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  const r2 = BALL_RADIUS * 2;
  const r2Sq = r2 * r2;

  let minT = 4.0;
  if (dx > 1e-6) minT = Math.min(minT, (TABLE_HALF_L - BALL_RADIUS - cue.x) / dx);
  else if (dx < -1e-6) minT = Math.min(minT, (-TABLE_HALF_L + BALL_RADIUS - cue.x) / dx);
  if (dz > 1e-6) minT = Math.min(minT, (TABLE_HALF_W - BALL_RADIUS - cue.z) / dz);
  else if (dz < -1e-6) minT = Math.min(minT, (-TABLE_HALF_W + BALL_RADIUS - cue.z) / dz);

  let hitBall: PhysicsBall | null = null;
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    if (b.id === 0 || b.potted) continue;

    const ocx = b.x - cue.x;
    const ocz = b.z - cue.z;
    const proj = ocx * dx + ocz * dz;
    if (proj <= 0) continue;

    const distSq = ocx * ocx + ocz * ocz - proj * proj;
    if (distSq < r2Sq) {
      const thc = Math.sqrt(r2Sq - distSq);
      const t = proj - thc;
      if (t > 0 && t < minT) {
        minT = t;
        hitBall = b;
      }
    }
  }

  if (!hitBall) {
    const directPocket = findPocketAlongRay(cue.x, cue.z, dx, dz, minT);
    const endT = directPocket ? directPocket.dist : minT;
    return {
      cueEndX: cue.x + dx * endT,
      cueEndZ: cue.z + dz * endT,
      hitBallId: null,
      targetDirX: 0,
      targetDirZ: 0,
      cueDeflectX: 0,
      cueDeflectZ: 0,
      willPotPocketId: null,
      cueScratchRisk: directPocket !== null,
    };
  }

  const cueEndX = cue.x + dx * minT;
  const cueEndZ = cue.z + dz * minT;

  const nx = hitBall.x - cueEndX;
  const nz = hitBall.z - cueEndZ;
  const len = Math.hypot(nx, nz) || 1;
  const targetDirX = nx / len;
  const targetDirZ = nz / len;

  // Tangent deflection + topspin (follow) / backspin (draw) bias
  const dot = dx * targetDirX + dz * targetDirZ;
  let defX = dx - dot * targetDirX + dx * (spinY * 0.42);
  let defZ = dz - dot * targetDirZ + dz * (spinY * 0.42);
  // Side english subtle deflection hint
  defX += -dz * (spinX * 0.08);
  defZ += dx * (spinX * 0.08);

  const defLen = Math.hypot(defX, defZ);
  if (defLen > 0.001) {
    defX /= defLen;
    defZ /= defLen;
  }

  // Compute unobstructed rail & next-ball travel distance for the target ball
  let railT = 3.0;
  if (targetDirX > 1e-6) {
    railT = Math.min(railT, (TABLE_HALF_L - BALL_RADIUS - hitBall.x) / targetDirX);
  } else if (targetDirX < -1e-6) {
    railT = Math.min(railT, (-TABLE_HALF_L + BALL_RADIUS - hitBall.x) / targetDirX);
  }
  if (targetDirZ > 1e-6) {
    railT = Math.min(railT, (TABLE_HALF_W - BALL_RADIUS - hitBall.z) / targetDirZ);
  } else if (targetDirZ < -1e-6) {
    railT = Math.min(railT, (-TABLE_HALF_W + BALL_RADIUS - hitBall.z) / targetDirZ);
  }

  let nextBallT = railT;
  for (let i = 0; i < balls.length; i++) {
    const other = balls[i];
    if (other.id === 0 || other.id === hitBall.id || other.potted) continue;
    const ocx = other.x - hitBall.x;
    const ocz = other.z - hitBall.z;
    const proj = ocx * targetDirX + ocz * targetDirZ;
    if (proj <= 0) continue;
    const distSq = ocx * ocx + ocz * ocz - proj * proj;
    if (distSq < r2Sq) {
      const thc = Math.sqrt(r2Sq - distSq);
      const t = proj - thc;
      if (t > 0 && t < nextBallT) {
        nextBallT = t;
      }
    }
  }

  const pocketHit = findPocketAlongRay(hitBall.x, hitBall.z, targetDirX, targetDirZ, railT);
  const willPot = pocketHit !== null && pocketHit.dist <= nextBallT + 0.04;
  const baseGuide = 0.95 + (precisionLevel / 10) * 1.45;
  const targetT = willPot
    ? pocketHit.dist
    : Math.max(0.08, Math.min(baseGuide, nextBallT));

  // Check cue-ball deflection distance & scratch risk
  let deflectRailT = 3.0;
  if (defX > 1e-6) deflectRailT = Math.min(deflectRailT, (TABLE_HALF_L - BALL_RADIUS - cueEndX) / defX);
  else if (defX < -1e-6) deflectRailT = Math.min(deflectRailT, (-TABLE_HALF_L + BALL_RADIUS - cueEndX) / defX);
  if (defZ > 1e-6) deflectRailT = Math.min(deflectRailT, (TABLE_HALF_W - BALL_RADIUS - cueEndZ) / defZ);
  else if (defZ < -1e-6) deflectRailT = Math.min(deflectRailT, (-TABLE_HALF_W + BALL_RADIUS - cueEndZ) / defZ);

  const deflectPocket =
    defLen > 0.05 ? findPocketAlongRay(cueEndX, cueEndZ, defX, defZ, deflectRailT) : null;
  const deflectLenScale = 0.44 + Math.abs(spinY) * 0.28;
  const deflectT = Math.min(deflectRailT, Math.min(0.72, baseGuide * deflectLenScale));

  return {
    cueEndX,
    cueEndZ,
    hitBallId: hitBall.id,
    targetDirX: targetDirX * targetT,
    targetDirZ: targetDirZ * targetT,
    cueDeflectX: defX * deflectT,
    cueDeflectZ: defZ * deflectT,
    willPotPocketId: willPot ? pocketHit.pocketId : null,
    cueScratchRisk: deflectPocket !== null && deflectPocket.dist <= deflectT + 0.25,
  };
}

export function exportBallSnapshots(balls: PhysicsBall[]): BallSnapshot[] {
  return balls.map((b) => ({
    id: b.id,
    x: Number(b.x.toFixed(5)),
    z: Number(b.z.toFixed(5)),
    potted: b.potted,
  }));
}

export function isValidCueBallPlacement(
  balls: PhysicsBall[],
  x: number,
  z: number,
  behindHeadstringOnly: boolean,
): boolean {
  const maxX = behindHeadstringOnly ? HEADSTRING_X : TABLE_HALF_L - BALL_RADIUS - 0.005;
  const minX = -TABLE_HALF_L + BALL_RADIUS + 0.005;
  const maxZ = TABLE_HALF_W - BALL_RADIUS - 0.005;
  if (x < minX || x > maxX || Math.abs(z) > maxZ) return false;

  const minDistSq = Math.pow(BALL_RADIUS * 2.04, 2);
  for (const b of balls) {
    if (b.id === 0 || b.potted) continue;
    const dx = b.x - x;
    const dz = b.z - z;
    if (dx * dx + dz * dz < minDistSq) return false;
  }
  return true;
}

export function clampValidCueBallSpot(
  balls: PhysicsBall[],
  rawX: number,
  rawZ: number,
  behindHeadstringOnly: boolean,
): { x: number; z: number } | null {
  const minX = -TABLE_HALF_L + BALL_RADIUS + 0.006;
  const maxX = behindHeadstringOnly ? HEADSTRING_X : TABLE_HALF_L - BALL_RADIUS - 0.006;
  const maxZ = TABLE_HALF_W - BALL_RADIUS - 0.006;

  let cx = Math.max(minX, Math.min(maxX, rawX));
  let cz = Math.max(-maxZ, Math.min(maxZ, rawZ));
  const minDist = BALL_RADIUS * 2.06;

  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (b.id === 0 || b.potted) continue;
      const dx = cx - b.x;
      const dz = cz - b.z;
      const d = Math.hypot(dx, dz);
      if (d < minDist) {
        const nx = d > 1e-5 ? dx / d : 1;
        const nz = d > 1e-5 ? dz / d : 0;
        cx = b.x + nx * minDist;
        cz = b.z + nz * minDist;
      }
    }
    cx = Math.max(minX, Math.min(maxX, cx));
    cz = Math.max(-maxZ, Math.min(maxZ, cz));
  }

  return isValidCueBallPlacement(balls, cx, cz, behindHeadstringOnly) ? { x: cx, z: cz } : null;
}

export function findSafeCueBallSpot(balls: PhysicsBall[], behindHeadstringOnly = false): { x: number; z: number } {
  const startX = HEADSTRING_X;
  if (isValidCueBallPlacement(balls, startX, 0, behindHeadstringOnly)) {
    return { x: startX, z: 0 };
  }
  for (let x = -TABLE_HALF_L + 0.12; x <= (behindHeadstringOnly ? HEADSTRING_X : TABLE_HALF_L - 0.12); x += 0.07) {
    for (let z = -TABLE_HALF_W + 0.1; z <= TABLE_HALF_W - 0.1; z += 0.07) {
      if (isValidCueBallPlacement(balls, x, z, behindHeadstringOnly)) {
        return { x, z };
      }
    }
  }
  return { x: HEADSTRING_X, z: 0 };
}
