import type { BallGroup } from '../types/game';
import {
  BALL_RADIUS,
  POCKETS,
  TABLE_HALF_L,
  TABLE_HALF_W,
  findSafeCueBallSpot,
  predictAimTrajectory,
  type PhysicsBall,
  type PocketDef,
} from './physics';
import { countRemainingGroup, getBallGroup } from './rules';

export interface BotDecision {
  angle: number;
  power: number;
  spinX: number;
  spinY: number;
  placeCue?: { x: number; z: number };
}

const RAIL_X = TABLE_HALF_L - BALL_RADIUS;
const RAIL_Z = TABLE_HALF_W - BALL_RADIUS;
const WALL_RESTITUTION = 0.83;

interface RailDef {
  axis: 'x' | 'z';
  coord: number;
}

const RAILS: RailDef[] = [
  { axis: 'x', coord: -RAIL_X },
  { axis: 'x', coord: RAIL_X },
  { axis: 'z', coord: -RAIL_Z },
  { axis: 'z', coord: RAIL_Z },
];

function isInsideFelt(x: number, z: number, margin = 0.002): boolean {
  return Math.abs(x) <= RAIL_X - margin && Math.abs(z) <= RAIL_Z - margin;
}

function isOnStraightRailSpan(rail: RailDef, hx: number, hz: number): boolean {
  if (rail.axis === 'x') {
    return Math.abs(hz) <= TABLE_HALF_W - 0.088;
  }
  const ax = Math.abs(hx);
  return ax >= 0.092 && ax <= TABLE_HALF_L - 0.088;
}

// Compute exact 1-rail bounce point from (ox, oz) to (tx, tz) accounting for wall restitution
function computeRailBounce(
  ox: number,
  oz: number,
  tx: number,
  tz: number,
  rail: RailDef,
): { hx: number; hz: number; d1: number; d2: number } | null {
  let hx = 0;
  let hz = 0;
  if (rail.axis === 'x') {
    const mx = rail.coord + (rail.coord - tx) / WALL_RESTITUTION;
    const denom = mx - ox;
    if (Math.abs(denom) < 1e-5) return null;
    const t = (rail.coord - ox) / denom;
    if (t <= 0.02 || t >= 0.98) return null;
    hx = rail.coord;
    hz = oz + t * (tz - oz);
  } else {
    const mz = rail.coord + (rail.coord - tz) / WALL_RESTITUTION;
    const denom = mz - oz;
    if (Math.abs(denom) < 1e-5) return null;
    const t = (rail.coord - oz) / denom;
    if (t <= 0.02 || t >= 0.98) return null;
    hx = ox + t * (tx - ox);
    hz = rail.coord;
  }
  if (!isOnStraightRailSpan(rail, hx, hz)) return null;
  const d1 = Math.hypot(hx - ox, hz - oz);
  const d2 = Math.hypot(tx - hx, tz - hz);
  if (d1 < BALL_RADIUS * 1.4 || d2 < BALL_RADIUS * 1.4) return null;
  return { hx, hz, d1, d2 };
}

function segmentBlocked(
  balls: PhysicsBall[],
  ax: number,
  az: number,
  bx: number,
  bz: number,
  ignoreIds: number[],
  radiusScale = 2.02,
): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return false;
  const minDistSq = Math.pow(BALL_RADIUS * radiusScale, 2);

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

// Score how cleanly the object ball approaches the pocket jaws (<= 0 means likely jaw rattle)
function pocketEntryQuality(pocket: PocketDef, ux: number, uz: number): number {
  if (!pocket.isCorner) {
    // Side pocket expects meaningful inward velocity perpendicular to the long rail
    const inward = uz * Math.sign(pocket.z);
    if (inward < 0.28) return -1;
    return Math.min(1, (inward - 0.28) / 0.45);
  }
  const inX = ux * Math.sign(pocket.x);
  const inZ = uz * Math.sign(pocket.z);
  if (inX <= 0.05 && inZ <= 0.05) return -1;
  // 45-degree corner bisector alignment: 1.0 dead-center, ~0.707 rail-hugging
  const bisDot = (inX + inZ) * Math.SQRT1_2;
  if (bisDot < 0.72) return -1;
  return Math.min(1, (bisDot - 0.72) / 0.24);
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

function withCueAt(balls: PhysicsBall[], x: number, z: number): PhysicsBall[] {
  return balls.map((b) => (b.id === 0 ? { ...b, x, z, potted: false } : b));
}

function computeShotPower(
  distCueToGhost: number,
  distToPocket: number,
  alignment: number,
  isBank: boolean,
  entryQuality: number,
): number {
  const cutFactor = 1 / Math.max(0.42, alignment);
  const effectiveDist = distCueToGhost + distToPocket * Math.min(1.65, 0.75 + 0.35 * cutFactor);
  let power = 0.27 + effectiveDist * 0.19 + (isBank ? 0.14 : 0);
  // Keep tight-jaw entries controlled so the ball drops instead of rattling out
  if (entryQuality < 0.55) {
    power *= 0.88;
  }
  return Math.max(0.3, Math.min(0.86, power));
}

function evaluateSpinAndPosition(
  evalBalls: PhysicsBall[],
  targetId: number,
  targetBalls: PhysicsBall[],
  angle: number,
  skill: number,
  avoidEight: boolean,
): { spinY: number; scratchPenalty: number; positionBonus: number; validHit: boolean; willPotId: number | null } {
  const candidates =
    skill >= 0.62 ? [-0.36, 0, 0.28] : skill >= 0.35 ? [0, -0.22] : [0];
  const eightBall = avoidEight ? evalBalls.find((b) => b.id === 8 && !b.potted) : undefined;

  let bestSpin = 0;
  let bestVal = -Infinity;
  let bestScratchPenalty = 0;
  let bestPosBonus = 0;
  let bestValid = false;
  let bestPotId: number | null = null;

  for (const spinY of candidates) {
    const pred = predictAimTrajectory(evalBalls, angle, 9, 0, spinY);
    const validHit = pred.hitBallId === targetId;
    const scratchPenalty = pred.cueScratchRisk ? 65 + skill * 40 : 0;

    let eightPenalty = 0;
    if (eightBall && validHit) {
      const endX = pred.cueEndX + pred.cueDeflectX;
      const endZ = pred.cueEndZ + pred.cueDeflectZ;
      if (segmentBlocked([eightBall], pred.cueEndX, pred.cueEndZ, endX, endZ, [], 1.95)) {
        eightPenalty = 14 + skill * 14;
      }
    }

    let posBonus = 0;
    if (validHit && skill >= 0.58) {
      const restX = Math.max(-RAIL_X + 0.05, Math.min(RAIL_X - 0.05, pred.cueEndX + pred.cueDeflectX * 0.65));
      const restZ = Math.max(-RAIL_Z + 0.05, Math.min(RAIL_Z - 0.05, pred.cueEndZ + pred.cueDeflectZ * 0.65));
      // Mild preference for staying near the center of the table and seeing another legal ball
      const centerDist = Math.hypot(restX / TABLE_HALF_L, restZ / TABLE_HALF_W);
      posBonus += (1 - Math.min(1.2, centerDist)) * 5 * skill;

      let openNext = 0;
      for (const next of targetBalls) {
        if (next.id === targetId || next.potted) continue;
        if (!segmentBlocked(evalBalls, restX, restZ, next.x, next.z, [0, targetId, next.id])) {
          openNext++;
          if (openNext >= 2) break;
        }
      }
      posBonus += openNext * 4.5 * skill;
    }

    // Small preference for neutral stroke when otherwise tied
    const simplicityBias = spinY === 0 ? 1.2 : 0;
    const val = (validHit ? 50 : -50) - scratchPenalty - eightPenalty + posBonus + simplicityBias;

    if (val > bestVal) {
      bestVal = val;
      bestSpin = spinY;
      bestScratchPenalty = scratchPenalty + eightPenalty;
      bestPosBonus = posBonus;
      bestValid = validHit;
      bestPotId = pred.willPotPocketId;
    }
  }

  return {
    spinY: bestSpin,
    scratchPenalty: bestScratchPenalty,
    positionBonus: bestPosBonus,
    validHit: bestValid,
    willPotId: bestPotId,
  };
}

function pickSmartCueSpot(
  balls: PhysicsBall[],
  targetBalls: PhysicsBall[],
  skill: number,
  avoidEight: boolean,
): { x: number; z: number } {
  const fallback = findSafeCueBallSpot(balls, false);
  if (skill < 0.35 || targetBalls.length === 0) return fallback;

  let bestScore = -Infinity;
  let bestSpot = fallback;
  const angleOffsets = skill >= 0.6 ? [0, 0.18, -0.18, 0.34, -0.34] : [0, 0.22, -0.22];

  for (const target of targetBalls) {
    for (const pocket of POCKETS) {
      const toPX = pocket.x - target.x;
      const toPZ = pocket.z - target.z;
      const distP = Math.hypot(toPX, toPZ);
      if (distP < 0.05) continue;
      const ux = toPX / distP;
      const uz = toPZ / distP;
      const entry = pocketEntryQuality(pocket, ux, uz);
      if (entry < 0) continue;
      if (segmentBlocked(balls, target.x, target.z, pocket.x, pocket.z, [0, target.id])) continue;

      const ghostX = target.x - ux * (BALL_RADIUS * 2);
      const ghostZ = target.z - uz * (BALL_RADIUS * 2);
      if (!isInsideFelt(ghostX, ghostZ)) continue;

      const baseAngle = Math.atan2(uz, ux);
      for (const aOff of angleOffsets) {
        const a = baseAngle + aOff;
        const ax = Math.cos(a);
        const az = Math.sin(a);
        for (const distBack of [0.22, 0.34, 0.48]) {
          const cx = ghostX - ax * distBack;
          const cz = ghostZ - az * distBack;
          if (!isSpotFree(balls, cx, cz)) continue;
          if (segmentBlocked(balls, cx, cz, ghostX, ghostZ, [0, target.id])) continue;

          const evalBalls = withCueAt(balls, cx, cz);
          const check = evaluateSpinAndPosition(evalBalls, target.id, targetBalls, a, skill, avoidEight);
          if (!check.validHit) continue;

          const score =
            125 +
            entry * 18 -
            distP * 24 -
            distBack * 12 -
            Math.abs(aOff) * 28 -
            check.scratchPenalty +
            check.positionBonus;
          if (score > bestScore) {
            bestScore = score;
            bestSpot = { x: cx, z: cz };
          }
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
        ? 0.9
        : difficulty === 'medium'
          ? 0.62
          : 0.3;

  const cue = balls.find((b) => b.id === 0);

  if (isBreakShot) {
    const jitter = 0.055 * Math.pow(1 - skill, 1.45) + 0.005;
    return {
      angle: (Math.random() - Math.random()) * jitter,
      power: 0.85 + skill * 0.12,
      spinX: 0,
      spinY: 0.12 + skill * 0.18,
      placeCue: ballInHand ? findSafeCueBallSpot(balls, true) : undefined,
    };
  }

  const remainingGroup = botGroup ? countRemainingGroup(balls, botGroup) : 7;
  const avoidEight = botGroup === null || remainingGroup > 0;
  const targetBalls = balls.filter((b) => {
    if (b.potted || b.id === 0) return false;
    if (botGroup === null) return b.id !== 8;
    if (remainingGroup === 0) return b.id === 8;
    return getBallGroup(b.id) === botGroup;
  });

  const placeCue = ballInHand ? pickSmartCueSpot(balls, targetBalls, skill, avoidEight) : undefined;
  const cueX = placeCue ? placeCue.x : cue ? cue.x : -0.6;
  const cueZ = placeCue ? placeCue.z : cue ? cue.z : 0;

  if (targetBalls.length === 0) {
    return { angle: 0, power: 0.5, spinX: 0, spinY: 0, placeCue };
  }

  const evalBalls = placeCue ? withCueAt(balls, cueX, cueZ) : balls;

  let bestScore = -Infinity;
  let bestAngle = 0;
  let bestPower = 0.58;
  let bestSpinY = 0;
  let bestAlignment = 1;
  let bestIsBank = false;

  const minAlign = 0.26 - skill * 0.1;

  // 1. Direct pocket shots (verified against pocket jaws, trajectory, and scratch risk)
  for (const target of targetBalls) {
    for (const pocket of POCKETS) {
      const toPocketX = pocket.x - target.x;
      const toPocketZ = pocket.z - target.z;
      const distToPocket = Math.hypot(toPocketX, toPocketZ);
      if (distToPocket < 0.01) continue;

      const ux = toPocketX / distToPocket;
      const uz = toPocketZ / distToPocket;
      const entry = pocketEntryQuality(pocket, ux, uz);
      if (entry < 0) continue;

      const ghostX = target.x - ux * (BALL_RADIUS * 2);
      const ghostZ = target.z - uz * (BALL_RADIUS * 2);
      if (!isInsideFelt(ghostX, ghostZ)) continue;

      const toGhostX = ghostX - cueX;
      const toGhostZ = ghostZ - cueZ;
      const distCueToGhost = Math.hypot(toGhostX, toGhostZ);
      if (distCueToGhost < 0.01) continue;

      const cx = toGhostX / distCueToGhost;
      const cz = toGhostZ / distCueToGhost;

      const alignment = cx * ux + cz * uz;
      if (alignment <= minAlign) continue;

      const cueBlocked = segmentBlocked(evalBalls, cueX, cueZ, ghostX, ghostZ, [0, target.id]);
      const objBlocked = segmentBlocked(evalBalls, target.x, target.z, pocket.x, pocket.z, [0, target.id]);
      if (cueBlocked || objBlocked) continue;

      const shotAngle = Math.atan2(cz, cx);
      const spinEval = evaluateSpinAndPosition(
        evalBalls,
        target.id,
        targetBalls,
        shotAngle,
        skill,
        avoidEight,
      );
      if (!spinEval.validHit) continue;

      let score =
        alignment * 105 +
        entry * 18 -
        distToPocket * 20 -
        distCueToGhost * 14 -
        spinEval.scratchPenalty +
        spinEval.positionBonus;

      if (spinEval.willPotId !== pocket.id && pocket.isCorner) {
        score -= 8;
      }
      // Corner pockets are wider & more forgiving than side pockets
      if (pocket.isCorner) {
        score += 5;
      }

      if (score > bestScore) {
        bestScore = score;
        bestAngle = shotAngle;
        bestAlignment = alignment;
        bestSpinY = spinEval.spinY;
        bestIsBank = false;
        bestPower = computeShotPower(distCueToGhost, distToPocket, alignment, false, entry);
      }
    }
  }

  // 2. Simple 1-rail bank shots when no clean direct pot is available
  if (bestScore < 12 && skill >= 0.48) {
    for (const target of targetBalls) {
      for (const pocket of POCKETS) {
        for (const rail of RAILS) {
          const bounce = computeRailBounce(target.x, target.z, pocket.x, pocket.z, rail);
          if (!bounce) continue;

          const outUx = (pocket.x - bounce.hx) / bounce.d2;
          const outUz = (pocket.z - bounce.hz) / bounce.d2;
          const entry = pocketEntryQuality(pocket, outUx, outUz);
          if (entry < 0.2) continue;

          const ux = (bounce.hx - target.x) / bounce.d1;
          const uz = (bounce.hz - target.z) / bounce.d1;
          const ghostX = target.x - ux * (BALL_RADIUS * 2);
          const ghostZ = target.z - uz * (BALL_RADIUS * 2);
          if (!isInsideFelt(ghostX, ghostZ)) continue;

          const toGhostX = ghostX - cueX;
          const toGhostZ = ghostZ - cueZ;
          const distCueToGhost = Math.hypot(toGhostX, toGhostZ);
          if (distCueToGhost < 0.01) continue;

          const cx = toGhostX / distCueToGhost;
          const cz = toGhostZ / distCueToGhost;
          const alignment = cx * ux + cz * uz;
          if (alignment < 0.42) continue;

          if (segmentBlocked(evalBalls, cueX, cueZ, ghostX, ghostZ, [0, target.id])) continue;
          if (segmentBlocked(evalBalls, target.x, target.z, bounce.hx, bounce.hz, [0, target.id])) continue;
          if (segmentBlocked(evalBalls, bounce.hx, bounce.hz, pocket.x, pocket.z, [0, target.id])) continue;

          const shotAngle = Math.atan2(cz, cx);
          const pred = predictAimTrajectory(evalBalls, shotAngle, 9, 0, 0);
          if (pred.hitBallId !== target.id) continue;

          const score =
            alignment * 52 +
            entry * 12 -
            (bounce.d1 + bounce.d2) * 18 -
            distCueToGhost * 10 -
            (pred.cueScratchRisk ? 70 : 0) -
            18;

          if (score > bestScore) {
            bestScore = score;
            bestAngle = shotAngle;
            bestAlignment = alignment;
            bestSpinY = 0;
            bestIsBank = true;
            bestPower = computeShotPower(
              distCueToGhost,
              bounce.d1 + bounce.d2,
              alignment,
              true,
              entry,
            );
          }
        }
      }
    }
  }

  // 3. Fallback: safe direct legal contact (with enough pace to reach a cushion) or 1-rail kick escape
  if (bestScore < -20) {
    let bestSafeScore = -Infinity;
    let foundDirect = false;

    for (const t of targetBalls) {
      const d = Math.hypot(t.x - cueX, t.z - cueZ);
      if (d < 0.01) continue;
      const baseAngle = Math.atan2(t.z - cueZ, t.x - cueX);
      // Try center and slight edge touches in case center is grazed by a blocker
      const edgeOffsets = [0, 0.025 / Math.max(0.25, d), -0.025 / Math.max(0.25, d)];
      for (const off of edgeOffsets) {
        const a = baseAngle + off;
        const pred = predictAimTrajectory(evalBalls, a, 9, 0, 0);
        if (pred.hitBallId !== t.id) continue;
        const safeScore =
          (pred.willPotPocketId !== null ? 35 : 0) -
          d * 18 -
          Math.abs(off) * 40 -
          (pred.cueScratchRisk ? 80 : 0);
        if (safeScore > bestSafeScore) {
          bestSafeScore = safeScore;
          bestAngle = a;
          bestPower = Math.max(0.46, Math.min(0.68, 0.44 + d * 0.14));
          bestSpinY = 0;
          bestAlignment = 0.75;
          bestIsBank = false;
          foundDirect = true;
        }
      }
    }

    // Snookered: find a clean 1-rail kick onto any legal target ball
    if (!foundDirect) {
      let bestKickDist = Infinity;
      let foundKick = false;
      for (const t of targetBalls) {
        for (const rail of RAILS) {
          const bounce = computeRailBounce(cueX, cueZ, t.x, t.z, rail);
          if (!bounce) continue;
          if (segmentBlocked(evalBalls, cueX, cueZ, bounce.hx, bounce.hz, [0, t.id])) continue;
          if (segmentBlocked(evalBalls, bounce.hx, bounce.hz, t.x, t.z, [0, t.id])) continue;
          const totalD = bounce.d1 + bounce.d2;
          if (totalD < bestKickDist) {
            bestKickDist = totalD;
            bestAngle = Math.atan2(bounce.hz - cueZ, bounce.hx - cueX);
            bestPower = Math.max(0.56, Math.min(0.84, 0.46 + totalD * 0.16));
            bestSpinY = 0;
            bestAlignment = 0.7;
            bestIsBank = true;
            foundKick = true;
          }
        }
      }

      if (!foundKick) {
        const closest = targetBalls[0];
        bestAngle = Math.atan2(closest.z - cueZ, closest.x - cueX);
        bestPower = 0.54;
        bestSpinY = 0;
      }
    }
  }

  // Bell-curved (triangular) human-like angular variance, slightly wider on banks & thin cuts
  const cutVariance = bestAlignment < 0.45 ? 1 + (0.45 - bestAlignment) * 0.65 : 1;
  const bankVariance = bestIsBank ? 1.35 : 1;
  const maxErrRad = (0.0018 + 0.056 * Math.pow(1 - skill, 1.85)) * cutVariance * bankVariance;
  const err = (Math.random() - Math.random()) * maxErrRad;

  return {
    angle: bestAngle + err,
    power: bestPower,
    // Keep spinX at 0 so uncompensated sidespin curve/throw never sabotages the bot's own aim
    spinX: 0,
    spinY: bestSpinY,
    placeCue,
  };
}
