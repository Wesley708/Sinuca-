import type { BallGroup } from '../types/game';
import type { PhysicsBall, TurnPhysicsTracker } from './physics';

export function getBallGroup(id: number): BallGroup {
  if (id >= 1 && id <= 7) return 'solid';
  if (id >= 9 && id <= 15) return 'stripe';
  return null;
}

export function countRemainingGroup(balls: PhysicsBall[], group: BallGroup): number {
  if (!group) return 7;
  return balls.filter((b) => !b.potted && getBallGroup(b.id) === group).length;
}

export interface TurnOutcome {
  foul: boolean;
  foulReason: string | null;
  continueTurn: boolean;
  assignedGroups: {
    shooter: BallGroup;
    opponent: BallGroup;
  };
  winner: 'shooter' | 'opponent' | null;
  winReason: string | null;
  legalPottedCount: number;
}

export function evaluateTurnOutcome(
  balls: PhysicsBall[],
  tracker: TurnPhysicsTracker,
  shooterGroup: BallGroup,
  opponentGroup: BallGroup,
  isBreakShot: boolean,
): TurnOutcome {
  const potted = tracker.pottedBallIds;
  const cueScratched = potted.includes(0);
  const eightPotted = potted.includes(8);
  const objectPotted = potted.filter((id) => id !== 0 && id !== 8);

  let nextShooterGroup = shooterGroup;
  let nextOpponentGroup = opponentGroup;

  const remainingShooterBefore = shooterGroup ? countRemainingGroup(balls, shooterGroup) : 7;
  const wasOnEightBall = shooterGroup !== null && remainingShooterBefore === 0 && !objectPotted.some((id) => getBallGroup(id) === shooterGroup);

  // Check 8-ball pocketed
  if (eightPotted) {
    if (isBreakShot) {
      // On break, potting 8-ball + scratch loses, otherwise clean re-spot or win? Standard casual 8-ball: scratch = loss, clean = win!
      if (cueScratched) {
        return {
          foul: true,
          foulReason: 'Falta: bola branca e bola 8 encaçapadas na abertura.',
          continueTurn: false,
          assignedGroups: { shooter: nextShooterGroup, opponent: nextOpponentGroup },
          winner: 'opponent',
          winReason: 'Adversário venceu por falta na bola 8!',
          legalPottedCount: 0,
        };
      }
      return {
        foul: false,
        foulReason: null,
        continueTurn: false,
        assignedGroups: { shooter: nextShooterGroup, opponent: nextOpponentGroup },
        winner: 'shooter',
        winReason: 'Bola 8 encaçapada na abertura!',
        legalPottedCount: 1,
      };
    }

    const clearedGroup = shooterGroup !== null && countRemainingGroup(balls, shooterGroup) === 0;
    if (!clearedGroup || cueScratched) {
      return {
        foul: true,
        foulReason: cueScratched ? 'Falta: bola branca caiu junto com a bola 8.' : 'Falta: bola 8 encaçapada antes de limpar seu grupo.',
        continueTurn: false,
        assignedGroups: { shooter: nextShooterGroup, opponent: nextOpponentGroup },
        winner: 'opponent',
        winReason: 'Vitória por infração na bola 8!',
        legalPottedCount: 0,
      };
    }

    return {
      foul: false,
      foulReason: null,
      continueTurn: false,
      assignedGroups: { shooter: nextShooterGroup, opponent: nextOpponentGroup },
      winner: 'shooter',
      winReason: 'Bola 8 encaçapada com perfeição!',
      legalPottedCount: 1,
    };
  }

  // Evaluate fouls
  let foul = false;
  let foulReason: string | null = null;

  if (cueScratched) {
    foul = true;
    foulReason = 'Falta: bola branca encaçapada (Bola na mão).';
  } else if (tracker.firstTouchedBallId === null) {
    foul = true;
    foulReason = 'Falta: nenhuma bola foi tocada.';
  } else if (!isBreakShot && shooterGroup !== null) {
    const touchedGroup = getBallGroup(tracker.firstTouchedBallId);
    const remaining = countRemainingGroup(balls, shooterGroup);
    if (remaining > 0 && touchedGroup !== shooterGroup) {
      foul = true;
      foulReason = `Falta: tocou primeiro em bola ${touchedGroup === 'solid' ? 'lisa' : touchedGroup === 'stripe' ? 'listrada' : '8'}.`;
    } else if (remaining === 0 && !wasOnEightBall && tracker.firstTouchedBallId !== 8 && touchedGroup !== shooterGroup) {
      foul = true;
      foulReason = 'Falta: grupo já finalizado, devia tocar na bola 8.';
    }
  }

  if (!foul && !isBreakShot && potted.length === 0 && !tracker.cushionTouchedAfterHit) {
    foul = true;
    foulReason = 'Falta: nenhuma bola tocou a tabela após o impacto.';
  }

  // Assign groups on first legal pot after break
  if (!foul && !isBreakShot && nextShooterGroup === null && objectPotted.length > 0) {
    const firstPottedGroup = getBallGroup(objectPotted[0]);
    if (firstPottedGroup) {
      nextShooterGroup = firstPottedGroup;
      nextOpponentGroup = firstPottedGroup === 'solid' ? 'stripe' : 'solid';
    }
  }

  let legalPottedCount = 0;
  if (!foul) {
    if (isBreakShot || nextShooterGroup === null) {
      legalPottedCount = objectPotted.length;
    } else {
      legalPottedCount = objectPotted.filter((id) => getBallGroup(id) === nextShooterGroup).length;
    }
  }

  const continueTurn = !foul && legalPottedCount > 0;

  return {
    foul,
    foulReason,
    continueTurn,
    assignedGroups: {
      shooter: nextShooterGroup,
      opponent: nextOpponentGroup,
    },
    winner: null,
    winReason: null,
    legalPottedCount,
  };
}
