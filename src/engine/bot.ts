import type { BallGroup } from '../types/game';
import { BALL_RADIUS, POCKETS, findSafeCueBallSpot, type PhysicsBall } from './physics';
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

export function computeBotShot(
  balls: PhysicsBall[],
  botGroup: BallGroup,
  difficulty: 'easy' | 'medium' | 'hard',
  ballInHand: boolean,
  isBreakShot: boolean,
): BotDecision {
  const cue = balls.find((b) => b.id === 0);
  const placeCue = ballInHand ? findSafeCueBallSpot(balls, false) : undefined;
  const cueX = placeCue ? placeCue.x : cue ? cue.x : -0.6;
  const cueZ = placeCue ? placeCue.z : cue ? cue.z : 0;

  if (isBreakShot) {
    const jitter = difficulty === 'hard' ? 0.015 : difficulty === 'medium' ? 0.04 : 0.08;
    return {
      angle: (Math.random() - 0.5) * jitter,
      power: 0.92,
      spinX: 0,
      spinY: 0.25,
      placeCue,
    };
  }

  const remainingGroup = botGroup ? countRemainingGroup(balls, botGroup) : 7;
  const targetBalls = balls.filter((b) => {
    if (b.potted || b.id === 0) return false;
    if (botGroup === null) return b.id !== 8;
    if (remainingGroup === 0) return b.id === 8;
    return getBallGroup(b.id) === botGroup;
  });

  if (targetBalls.length === 0) {
    return { angle: 0, power: 0.5, spinX: 0, spinY: 0, placeCue };
  }

  let bestScore = -Infinity;
  let bestAngle = 0;
  let bestPower = 0.6;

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
      if (alignment <= 0.18) continue;

      const cueBlocked = segmentBlocked(balls, cueX, cueZ, ghostX, ghostZ, [0, target.id]);
      const objBlocked = segmentBlocked(balls, target.x, target.z, pocket.x, pocket.z, [0, target.id]);

      let score = alignment * 100 - distToPocket * 22 - distCueToGhost * 14;
      if (cueBlocked) score -= 120;
      if (objBlocked) score -= 140;

      if (score > bestScore) {
        bestScore = score;
        bestAngle = Math.atan2(cz, cx);
        bestPower = Math.max(0.36, Math.min(0.88, 0.34 + (distToPocket + distCueToGhost) * 0.24 + (1 - alignment) * 0.2));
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
    bestPower = 0.52;
  }

  // Difficulty angular variance
  const maxErrRad =
    difficulty === 'hard' ? 0.008 : difficulty === 'medium' ? 0.028 : 0.068;
  const err = (Math.random() - 0.5) * 2 * maxErrRad;

  return {
    angle: bestAngle + err,
    power: bestPower,
    spinX: difficulty === 'hard' ? (Math.random() - 0.5) * 0.25 : 0,
    spinY: difficulty === 'hard' ? 0.2 : 0,
    placeCue,
  };
}
