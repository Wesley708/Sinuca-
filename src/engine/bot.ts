import type { BallGroup } from '../types/game';
import {
  BALL_RADIUS,
  POCKETS,
  TABLE_HALF_L,
  TABLE_HALF_W,
  findSafeCueBallSpot,
  type PhysicsBall,
} from './physics';
import { countRemainingGroup, getBallGroup } from './rules';

export interface BotDecision {
  angle: number;
  power: number;
  spinX: number;
  spinY: number;
  placeCue?: { x: number; z: number };
}

function segmentBlocked(
  balls: PhysicsBall[],
  ax: number,
  az: number,
  bx: number,
  bz: number,
  ignoreIds: number[],
): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return false;
  const minDistSq = Math.pow(BALL_RADIUS * 2.02, 2);

  for (const ball of balls) {
    if (ball.potted || ignoreIds.includes(ball.id)) continue;
    const t = Math.max(0, Math.min(1, ((ball.x - ax) * dx + (ball.z - az) * dz) / lenSq));
    const px = ax + t * dx;
    const pz = az + t * dz;
    const distSq = (ball.x - px) ** 2 + (ball.z - pz) ** 2;
    if (distSq < minDistSq) return true;
  }
  return false;
}

function isSpotFree(balls: PhysicsBall[], x: number, z: number): boolean {
  const maxX = TABLE_HALF_L - BALL_RADIUS * 1.6;
  const maxZ = TABLE_HALF_W - BALL_RADIUS * 1.6;
  if (Math.abs(x) > maxX || Math.abs(z) > maxZ) return false;
  const minD2 = Math.pow(BALL_RADIUS * 2.25, 2);
  for (const b of balls) {
    if (b.potted || b.id === 0) continue;
    if ((b.x - x) ** 2 + (b.z - z) ** 2 < minD2) return false;
  }
  return true;
}

function pickSmartCueSpot(
  balls: PhysicsBall[],
  targetBalls: PhysicsBall[],
  skill: number,
): { x: number; z: number } {
  const fallback = findSafeCueBallSpot(balls, false);
  if (skill < 0.48 || targetBalls.length === 0) return fallback;

  let bestScore = -Infinity;
  let bestSpot = fallback;

  for (const target of targetBalls) {
    for (const pocket of POCKETS) {
      const toPX = pocket.x - target.x;
      const toPZ = pocket.z - target.z;
      const distP = Math.hypot(toPX, toPZ);
      if (distP < 0.05) continue;
      const ux = toPX / distP;
      const uz = toPZ / distP;
      if (segmentBlocked(balls, target.x, target.z, pocket.x, pocket.z, [0, target.id])) continue;

      const ghostX = target.x - ux * (BALL_RADIUS * 2);
      const ghostZ = target.z - uz * (BALL_RADIUS * 2);

      for (const distBack of [0.24, 0.36, 0.5]) {
        const cx = ghostX - ux * distBack;
        const cz = ghostZ - uz * distBack;
        if (!isSpotFree(balls, cx, cz)) continue;
        if (segmentBlocked(balls, cx, cz, ghostX, ghostZ, [0, target.id])) continue;

        const score = 120 - distP * 25 - distBack * 12;
        if (score > bestScore) {
          bestScore = score;
          bestSpot = { x: cx, z: cz };
        }
      }
    }
  }

  return bestSpot;
}

export function computeBotShot(
  balls: PhysicsBall[],
  botGroup: BallGroup,
  difficulty: 'easy' | 'medium' | 'hard',
  ballInHand: boolean,
  isBreakShot: boolean,
  skillLevelOverride?: number,
): BotDecision {
  const skill =
    skillLevelOverride !== undefined
      ? Math.max(0.05, Math.min(1, skillLevelOverride))
      : difficulty === 'hard'
        ? 0.88
        : difficulty === 'medium'
          ? 0.55
          : 0.2;

  const cue = balls.find((b) => b.id === 0);

  if (isBreakShot) {
    const jitter = 0.09 * Math.pow(1 - skill, 1.35) + 0.008;
    return {
      angle: (Math.random() - 0.5) * jitter,
      power: 0.82 + skill * 0.14,
      spinX: 0,
      spinY: 0.1 + skill * 0.2,
      placeCue: ballInHand ? findSafeCueBallSpot(balls, true) : undefined,
    };
  }

  const remainingGroup = botGroup ? countRemainingGroup(balls, botGroup) : 7;
  const targetBalls = balls.filter((b) => {
    if (b.potted || b.id === 0) return false;
    if (botGroup === null) return b.id !== 8;
    if (remainingGroup === 0) return b.id === 8;
    return getBallGroup(b.id) === botGroup;
  });

  const placeCue = ballInHand ? pickSmartCueSpot(balls, targetBalls, skill) : undefined;
  const cueX = placeCue ? placeCue.x : cue ? cue.x : -0.6;
  const cueZ = placeCue ? placeCue.z : cue ? cue.z : 0;

  if (targetBalls.length === 0) {
    return { angle: 0, power: 0.5, spinX: 0, spinY: 0, placeCue };
  }

  let bestScore = -Infinity;
  let bestAngle = 0;
  let bestPower = 0.6;
  let bestAlignment = 1;

  for (const target of targetBalls) {
    for (const pocket of POCKETS) {
      const toPocketX = pocket.x - target.x;
      const toPocketZ = pocket.z - target.z;
      const distToPocket = Math.hypot(toPocketX, toPocketZ);
      if (distToPocket < 0.01) continue;

      const ux = toPocketX / distToPocket;
      const uz = toPocketZ / distToPocket;

      // Ghost ball center position behind target
      const ghostX = target.x - ux * (BALL_RADIUS * 2);
      const ghostZ = target.z - uz * (BALL_RADIUS * 2);

      const toGhostX = ghostX - cueX;
      const toGhostZ = ghostZ - cueZ;
      const distCueToGhost = Math.hypot(toGhostX, toGhostZ);
      if (distCueToGhost < 0.01) continue;

      const cx = toGhostX / distCueToGhost;
      const cz = toGhostZ / distCueToGhost;

      // Cut alignment dot (1 = straight shot, <= 0 = impossible cut)
      const alignment = cx * ux + cz * uz;
      const minAlign = 0.14 + skill * 0.08;
      if (alignment <= minAlign) continue;

      const cueBlocked = segmentBlocked(balls, cueX, cueZ, ghostX, ghostZ, [0, target.id]);
      const objBlocked = segmentBlocked(balls, target.x, target.z, pocket.x, pocket.z, [0, target.id]);

      let score = alignment * 100 - distToPocket * 22 - distCueToGhost * 14;
      if (cueBlocked) score -= 120;
      if (objBlocked) score -= 140;

      // Higher-skill bots avoid straight-in scratches on high-alignment shots near pockets
      if (skill >= 0.55 && alignment > 0.9 && distToPocket < 0.35) {
        score -= (skill - 0.4) * 18;
      }

      if (score > bestScore) {
        bestScore = score;
        bestAngle = Math.atan2(cz, cx);
        bestAlignment = alignment;
        bestPower = Math.max(
          0.34,
          Math.min(0.88, 0.32 + (distToPocket + distCueToGhost) * 0.24 + (1 - alignment) * 0.2),
        );
      }
    }
  }

  // Fallback: hit closest legal target cleanly if no direct pocket shot
  if (bestScore < -30) {
    let closest = targetBalls[0];
    let minD = Infinity;
    for (const t of targetBalls) {
      const d = Math.hypot(t.x - cueX, t.z - cueZ);
      if (d < minD && !segmentBlocked(balls, cueX, cueZ, t.x, t.z, [0, t.id])) {
        minD = d;
        closest = t;
      }
    }
    bestAngle = Math.atan2(closest.z - cueZ, closest.x - cueX);
    bestPower = skill >= 0.65 ? 0.38 : 0.52;
  }

  // Smooth progressive angular variance: ~0.072 rad at skill 0.15 down to ~0.0028 rad at skill 0.97
  const maxErrRad = 0.0025 + 0.088 * Math.pow(1 - skill, 1.85);
  const err = (Math.random() - 0.5) * 2 * maxErrRad;

  const spinY =
    skill >= 0.72
      ? bestAlignment > 0.85
        ? -0.22
        : 0.24
      : skill >= 0.48
        ? 0.12
        : 0;
  const spinX = skill >= 0.78 ? (Math.random() - 0.5) * 0.22 : 0;

  return {
    angle: bestAngle + err,
    power: bestPower,
    spinX,
    spinY,
    placeCue,
  };
}
