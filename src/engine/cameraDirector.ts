import * as THREE from 'three';
import {
  BALL_RADIUS,
  POCKETS,
  TABLE_HALF_L,
  TABLE_HALF_W,
  type AimPrediction,
  type PhysicsBall,
} from './physics';

export type CameraPreset = 'dynamic' | 'low' | 'overhead' | 'free';

export interface CameraUpdateInput {
  dt: number;
  preset: CameraPreset;
  aspect: number;
  isSoftwareGl: boolean;
  canControl: boolean;
  ballInHand: boolean;
  isSimulating: boolean;
  isStriking: boolean;
  isDraggingAim: boolean;
  isPullingCue: boolean;
  isKeyAiming: boolean;
  precisionAim: boolean;
  aimAngle: number;
  aimZoom: number;
  pullPower: number;
  cuePitch: number;
  balls: PhysicsBall[];
  prediction: AimPrediction | null;
  lastAimHitsLegal: boolean;
}

export interface CameraUpdateOutput {
  fov: number;
  showChandelier: boolean;
  showCeiling: boolean;
}

// Club room interior clearances (from models.ts: X ±6.2, Z ±5.4, ceiling 3.22, bar at X +5.28)
const ROOM_CLAMP_X = 5.6;
const ROOM_CLAMP_Z = 4.88;
const BAR_EDGE_X = 4.18;
const BAR_HALF_Z = 1.92;
const MIN_CAM_Y = 0.16;

// Chandelier bounding box (models.ts: center (0, 2.55, 0), shades to y = 2.35, width ±0.83, depth ±0.21)
const CHAND_MIN_X = -1.04;
const CHAND_MAX_X = 1.04;
const CHAND_MIN_Y = 2.18;
const CHAND_MAX_Y = 3.28;
const CHAND_MIN_Z = -0.42;
const CHAND_MAX_Z = 0.42;

const TABLE_CORNERS_X = [-TABLE_HALF_L - 0.12, TABLE_HALF_L + 0.12];
const TABLE_CORNERS_Z = [-TABLE_HALF_W - 0.12, TABLE_HALF_W + 0.12];

// Pre-allocated module-scope scratch vectors (zero GC in the render loop)
const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _peekPos = new THREE.Vector3();
const _peekTarget = new THREE.Vector3();
const _introStartPos = new THREE.Vector3(-2.65, 1.52, 1.95);
const _introStartTarget = new THREE.Vector3(0.24, 0.04, 0);
const _renderPos = new THREE.Vector3();
const _renderTarget = new THREE.Vector3();
const _simTargetCenter = new THREE.Vector3();
const _tensionPocketPos = new THREE.Vector3();
const _freeRecenterPos = new THREE.Vector3(-2.15, 1.45, 1.75);
const _freeRecenterTarget = new THREE.Vector3(0, 0.02, 0);
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();

function wrapAngle(rad: number): number {
  let a = (rad + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  const delta = wrapAngle(target - current);
  return wrapAngle(current + delta * (1 - Math.exp(-lambda * dt)));
}

function dampAlpha(lambda: number, dt: number): number {
  return 1 - Math.exp(-lambda * dt);
}

/** Slab test checking if segment A -> B intersects an axis-aligned bounding box. */
function segmentIntersectsAabb(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number,
): boolean {
  let tMin = 0;
  let tMax = 1;
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;

  if (Math.abs(dx) < 1e-6) {
    if (ax < minX || ax > maxX) return false;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - ax) * inv;
    let t2 = (maxX - ax) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  if (Math.abs(dy) < 1e-6) {
    if (ay < minY || ay > maxY) return false;
  } else {
    const inv = 1 / dy;
    let t1 = (minY - ay) * inv;
    let t2 = (maxY - ay) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  if (Math.abs(dz) < 1e-6) {
    if (az < minZ || az > maxZ) return false;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - az) * inv;
    let t2 = (maxZ - az) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  return true;
}

/** Exact perspective frustum fit distance for an XZ rectangle centered on (cx, cz). */
function fitRectDistance(
  cx: number,
  cz: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  yaw: number,
  pitch: number,
  vTan: number,
  hTan: number,
  margin: number,
  minDist: number,
  maxDist: number,
): number {
  const hx = Math.cos(yaw);
  const hz = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  const fx = hx * cosP;
  const fy = -sinP;
  const fz = hz * cosP;
  const rx = -hz;
  const rz = hx;
  const ux = hx * sinP;
  const uy = cosP;
  const uz = hz * sinP;

  let req = minDist;
  for (let ix = 0; ix < 2; ix++) {
    const px = ix === 0 ? minX : maxX;
    for (let iz = 0; iz < 2; iz++) {
      const pz = iz === 0 ? minZ : maxZ;
      const dx = px - cx;
      const dy = BALL_RADIUS - 0.02;
      const dz = pz - cz;

      const zOff = dx * fx + dy * fy + dz * fz;
      const xOff = Math.abs(dx * rx + dz * rz);
      const yOff = Math.abs(dx * ux + dy * uy + dz * uz);

      const distH = xOff / (margin * hTan) - zOff;
      const distV = yOff / (margin * vTan) - zOff;
      if (distH > req) req = distH;
      if (distV > req) req = distV;
    }
  }
  return THREE.MathUtils.clamp(req, minDist, maxDist);
}

/** Compute an overhead (or slightly oriented) camera pose that auto-rotates for portrait viewports. */
function computeOverheadPose(
  aspect: number,
  fovDeg: number,
  aimZoom: number,
  focusX: number,
  focusZ: number,
  tiltAlongYaw: number | null,
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3,
): void {
  const safeAspect = Math.max(0.36, aspect);
  const vTan = Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5));
  const hTan = vTan * safeAspect;
  const isPortrait = safeAspect < 0.92;

  const padL = 0.24;
  const padW = 0.22;
  const reqY = isPortrait
    ? Math.max((TABLE_HALF_L + padL) / vTan, (TABLE_HALF_W + padW) / hTan)
    : Math.max((TABLE_HALF_W + padW) / vTan, (TABLE_HALF_L + padL) / hTan);

  const height = Math.max(2.05, reqY * aimZoom);

  // When zooming in past 0.94, smoothly drift focus toward the shot area instead of dead center
  const zoomBias = aimZoom < 0.94 ? THREE.MathUtils.clamp((0.94 - aimZoom) / 0.28, 0, 1) * 0.65 : 0;
  const tx = THREE.MathUtils.clamp(focusX * zoomBias, -TABLE_HALF_L * 0.68, TABLE_HALF_L * 0.68);
  const tz = THREE.MathUtils.clamp(focusZ * zoomBias, -TABLE_HALF_W * 0.65, TABLE_HALF_W * 0.65);

  outTarget.set(tx, 0, tz);

  if (tiltAlongYaw !== null) {
    // Tactical peek keeps a steep angle along the player's shot line while framing all 6 pockets
    const peekPitch = 1.26; // ~72 deg — feels overhead without flipping spatial orientation
    const dist = fitRectDistance(
      0,
      0,
      TABLE_CORNERS_X[0],
      TABLE_CORNERS_X[1],
      TABLE_CORNERS_Z[0],
      TABLE_CORNERS_Z[1],
      tiltAlongYaw,
      peekPitch,
      vTan,
      hTan,
      0.88,
      2.15,
      6.4,
    );
    outTarget.set(0, 0, 0);
    outPos.set(
      -Math.cos(tiltAlongYaw) * (dist * Math.cos(peekPitch)),
      Math.max(2.05, dist * Math.sin(peekPitch)),
      -Math.sin(tiltAlongYaw) * (dist * Math.cos(peekPitch)),
    );
  } else if (isPortrait) {
    // -X offset puts +X (headstring -> footspot) pointing cleanly bottom-to-top on portrait phones
    outPos.set(tx - 0.004, height, tz);
  } else {
    // +Z offset keeps -Z up and +X right on landscape displays
    outPos.set(tx, height, tz + 0.004);
  }
}

export class SmartCameraDirector {
  public readonly basePos = new THREE.Vector3(-2.1, 0.95, 0);
  public readonly baseTarget = new THREE.Vector3(0, 0.02, 0);

  private currentYaw = 0;
  private currentFov = 42;
  private fineBlend = 0;
  private peekBlend = 0;
  private peeking = false;
  private elevationOffset = 0; // -0.2 .. +0.78

  private elapsed = 0;
  private introTimer = 0;
  private readonly introDuration = 1.45;
  private turnGlideTimer = 0;
  private freeRecenterTimer = 0;

  // Impact trauma & recoil (applied strictly at render time, never corrupting basePos)
  private trauma = 0;
  private strikeRecoil = 0;

  // Shot action-tracking director state
  private simElapsed = 0;
  private simIsBreak = false;
  private simShotAngle = 0;
  private simOrbitSide = 1;
  private simTrackedBallId: number | null = null;
  private simTrackedPocketId: number | null = null;
  private simFocusCenter = new THREE.Vector3();
  private simFocusYaw = 0;
  private simFocusPitch = 0.62;
  private simFocusDist = 2.1;
  private simLastPocketAge = 99;
  private simLastPocketPos = new THREE.Vector3();
  private simLastPocketIsEight = false;

  // Opponent spectator state
  private opponentAimActive = false;
  private opponentSpectatorSide = 1;

  // Hysteresis for chandelier visibility
  private chandelierHidden = false;
  private chandelierToggleCooldown = 0;

  private lastPreset: CameraPreset = 'dynamic';

  public startIntro(isSoftwareGl: boolean, initialAimAngle = 0): void {
    this.elevationOffset = 0;
    this.peeking = false;
    this.peekBlend = 0;
    this.trauma = 0;
    this.strikeRecoil = 0;
    this.opponentAimActive = false;
    this.freeRecenterTimer = 0;

    if (isSoftwareGl) {
      this.introTimer = 0;
      this.currentYaw = initialAimAngle;
      this.currentFov = 42;
      this.basePos.set(-1.85, 0.78, 0);
      this.baseTarget.set(0.05, 0.02, 0);
      return;
    }

    this.introTimer = this.introDuration;
    this.basePos.copy(_introStartPos);
    this.baseTarget.copy(_introStartTarget);
    this.currentYaw = Math.atan2(
      _introStartTarget.z - _introStartPos.z,
      _introStartTarget.x - _introStartPos.x,
    );
    this.currentFov = 46;
  }

  public cancelIntro(): void {
    if (this.introTimer > 0) {
      this.introTimer = 0;
      this.turnGlideTimer = Math.max(this.turnGlideTimer, 0.35);
    }
  }

  public isIntroActive(): boolean {
    return this.introTimer > 0;
  }

  public triggerTurnGlide(duration = 0.85): void {
    this.turnGlideTimer = Math.max(this.turnGlideTimer, duration);
  }

  public setPeeking(active: boolean): void {
    this.peeking = active;
    if (active) this.cancelIntro();
  }

  public isPeeking(): boolean {
    return this.peeking;
  }

  public adjustElevation(delta: number): void {
    this.elevationOffset = THREE.MathUtils.clamp(this.elevationOffset + delta, -0.2, 0.78);
    this.cancelIntro();
  }

  public resetElevation(): void {
    this.elevationOffset = 0;
    this.turnGlideTimer = Math.max(this.turnGlideTimer, 0.5);
  }

  public requestFreeRecenter(): void {
    this.freeRecenterTimer = 0.7;
  }

  public cancelFreeRecenter(): void {
    this.freeRecenterTimer = 0;
  }

  public onPresetChanged(preset: CameraPreset, currentAimAngle: number): void {
    this.cancelIntro();
    if (preset === 'overhead') {
      this.peeking = false;
    }
    if (preset === 'free') {
      this.peeking = false;
      this.freeRecenterTimer = 0;
    } else if (this.lastPreset === 'overhead') {
      // Coming back from dead-vertical overhead: start orbital yaw at the aim line so it doesn't spin randomly
      this.currentYaw = currentAimAngle;
      this.turnGlideTimer = 0.75;
    } else {
      this.syncYawFromPose(currentAimAngle);
      this.turnGlideTimer = 0.65;
    }
    this.lastPreset = preset;
  }

  public syncFromCamera(camPos: THREE.Vector3, camTarget: THREE.Vector3, fallbackYaw: number): void {
    this.basePos.copy(camPos);
    this.baseTarget.copy(camTarget);
    this.syncYawFromPose(fallbackYaw);
  }

  private syncYawFromPose(fallbackYaw: number): void {
    const dx = this.baseTarget.x - this.basePos.x;
    const dz = this.baseTarget.z - this.basePos.z;
    if (Math.hypot(dx, dz) > 0.12) {
      this.currentYaw = Math.atan2(dz, dx);
    } else {
      this.currentYaw = fallbackYaw;
    }
  }

  public onOpponentAimUpdated(): void {
    this.opponentAimActive = true;
  }

  public onTurnChanged(isMyTurn: boolean, currentAimAngle: number): void {
    this.opponentAimActive = false;
    if (isMyTurn) {
      this.syncYawFromPose(currentAimAngle);
      this.turnGlideTimer = Math.max(this.turnGlideTimer, 0.9);
    } else {
      // Pick spectator side closest to current camera Z so it glides cleanly without flipping across the table
      this.introTimer = 0;
      this.opponentSpectatorSide = this.basePos.z >= 0 ? 1 : -1;
      this.peeking = false;
      this.turnGlideTimer = Math.max(this.turnGlideTimer, 0.95);
    }
  }

  public onShotStart(
    power: number,
    angle: number,
    balls: PhysicsBall[],
    prediction: AimPrediction | null,
    canControl: boolean,
  ): void {
    this.cancelIntro();
    this.peeking = false;
    this.simElapsed = 0;
    this.simShotAngle = angle;

    let unpottedObj = 0;
    const cue = balls.find((b) => b.id === 0);
    for (let i = 0; i < balls.length; i++) {
      if (balls[i].id > 0 && !balls[i].potted) unpottedObj++;
    }
    this.simIsBreak = power >= 0.62 && unpottedObj >= 12;

    this.simTrackedBallId = canControl && prediction ? prediction.hitBallId : null;
    this.simTrackedPocketId = canControl && prediction ? prediction.willPotPocketId : null;
    this.simLastPocketAge = 99;
    this.simLastPocketIsEight = false;

    // Pick orbital arc side that keeps the target pocket gracefully in front (or gives more room clearance)
    const dirX = Math.cos(angle);
    const dirZ = Math.sin(angle);
    const rightX = -dirZ;
    const rightZ = dirX;
    if (this.simTrackedPocketId !== null && cue) {
      const pk = POCKETS[this.simTrackedPocketId];
      if (pk) {
        const sideDot = (pk.x - cue.x) * rightX + (pk.z - cue.z) * rightZ;
        // Orbit slightly toward the opposite side of the pocket for rich 3/4 depth on the cut angle
        this.simOrbitSide = sideDot >= 0 ? -1 : 1;
      }
    } else if (!canControl) {
      this.simOrbitSide = this.opponentSpectatorSide;
    } else {
      const testPlusX = (cue?.x ?? 0) - Math.cos(angle + 0.35) * 2.4;
      const testPlusZ = (cue?.z ?? 0) - Math.sin(angle + 0.35) * 2.4;
      const testMinusX = (cue?.x ?? 0) - Math.cos(angle - 0.35) * 2.4;
      const testMinusZ = (cue?.z ?? 0) - Math.sin(angle - 0.35) * 2.4;
      const clearPlus = Math.min(ROOM_CLAMP_X - Math.abs(testPlusX), ROOM_CLAMP_Z - Math.abs(testPlusZ));
      const clearMinus = Math.min(ROOM_CLAMP_X - Math.abs(testMinusX), ROOM_CLAMP_Z - Math.abs(testMinusZ));
      this.simOrbitSide = clearPlus >= clearMinus ? 1 : -1;
    }

    this.simFocusCenter.copy(this.baseTarget);
    this.syncYawFromPose(angle);
    this.simFocusYaw = this.currentYaw;
    const horiz = Math.hypot(
      this.basePos.x - this.baseTarget.x,
      this.basePos.z - this.baseTarget.z,
    );
    this.simFocusPitch = THREE.MathUtils.clamp(
      Math.atan2(Math.max(0.15, this.basePos.y - this.baseTarget.y), Math.max(0.25, horiz)),
      0.22,
      1.05,
    );
    this.simFocusDist = THREE.MathUtils.clamp(this.basePos.distanceTo(this.baseTarget), 1.0, 4.6);

    this.strikeRecoil = 0.35 + power * 0.65;
    this.addTrauma(0.055 + power * 0.13);
  }

  public onBallCollision(impulse: number): void {
    if (impulse > 0.72) {
      this.addTrauma(Math.min(0.28, (impulse - 0.72) * 0.055));
    }
  }

  public onCushionHit(speed: number): void {
    if (speed > 1.65) {
      this.addTrauma(Math.min(0.085, (speed - 1.65) * 0.018));
    }
  }

  public onPocketDrop(ballId: number, pocketId: number): void {
    const pk = POCKETS[pocketId];
    if (pk) {
      this.simLastPocketPos.set(pk.x, 0.02, pk.z);
    }
    this.simLastPocketAge = 0;
    this.simLastPocketIsEight = ballId === 8;
    this.addTrauma(ballId === 8 ? 0.16 : 0.065);
  }

  private addTrauma(amount: number): void {
    this.trauma = Math.min(0.58, this.trauma + amount);
  }

  public clampPositionToRoom(pos: THREE.Vector3, allowAboveCeiling: boolean): void {
    pos.x = THREE.MathUtils.clamp(pos.x, -ROOM_CLAMP_X, ROOM_CLAMP_X);
    pos.z = THREE.MathUtils.clamp(pos.z, -ROOM_CLAMP_Z, ROOM_CLAMP_Z);
    if (pos.y < MIN_CAM_Y) pos.y = MIN_CAM_Y;

    // Keep clear of the VIP bar counter & stools along X = +5.28
    if (pos.x > BAR_EDGE_X && Math.abs(pos.z) < BAR_HALF_Z && pos.y < 0.62) {
      pos.y = 0.62;
    }

    // Gently keep above table rail when directly inside the table footprint
    if (
      Math.abs(pos.x) < TABLE_HALF_L + 0.18 &&
      Math.abs(pos.z) < TABLE_HALF_W + 0.18 &&
      pos.y < 0.18
    ) {
      pos.y = 0.18;
    }

    if (!allowAboveCeiling && pos.y > 2.95) {
      pos.y = 2.95;
    }
  }

  private computeVisibility(
    dt: number,
    preset: CameraPreset,
    pos: THREE.Vector3,
    target: THREE.Vector3,
  ): { showChandelier: boolean; showCeiling: boolean } {
    this.chandelierToggleCooldown = Math.max(0, this.chandelierToggleCooldown - dt);

    const blocksSightline = segmentIntersectsAabb(
      pos.x,
      pos.y,
      pos.z,
      target.x,
      target.y,
      target.z,
      CHAND_MIN_X,
      CHAND_MAX_X,
      CHAND_MIN_Y,
      CHAND_MAX_Y,
      CHAND_MIN_Z,
      CHAND_MAX_Z,
    );
    const shouldHideChandelier =
      preset === 'overhead' ||
      pos.y > 2.02 ||
      this.peekBlend > 0.35 ||
      blocksSightline;

    if (shouldHideChandelier) {
      // Hide immediately when blocking so it never intrudes for even a frame
      this.chandelierHidden = true;
      this.chandelierToggleCooldown = 0.22;
    } else if (this.chandelierHidden && this.chandelierToggleCooldown <= 0 && pos.y < 1.88) {
      this.chandelierHidden = false;
    }

    const showCeiling =
      preset !== 'overhead' && this.peekBlend < 0.35 && pos.y < 2.68;

    return {
      showChandelier: !this.chandelierHidden,
      showCeiling,
    };
  }

  public update(
    input: CameraUpdateInput,
    camera: THREE.PerspectiveCamera,
    controlsTarget: THREE.Vector3,
  ): CameraUpdateOutput {
    const {
      dt,
      preset,
      aspect,
      isSoftwareGl,
      canControl,
      ballInHand,
      isSimulating,
      isStriking,
      isDraggingAim,
      isPullingCue,
      isKeyAiming,
      precisionAim,
      aimAngle,
      aimZoom,
      pullPower,
      cuePitch,
      balls,
      prediction,
      lastAimHitsLegal,
    } = input;

    this.elapsed += dt;
    this.trauma = Math.max(0, this.trauma - dt * 2.5);
    this.strikeRecoil = Math.max(0, this.strikeRecoil - dt * 3.4);
    this.turnGlideTimer = Math.max(0, this.turnGlideTimer - dt);

    const fineTarget = precisionAim && canControl && !isSimulating ? 1 : 0;
    const peekTarget = this.peeking && !isSimulating && (preset === 'dynamic' || preset === 'low') ? 1 : 0;
    this.fineBlend = isSoftwareGl
      ? fineTarget
      : THREE.MathUtils.damp(this.fineBlend, fineTarget, 9.5, dt);
    this.peekBlend = isSoftwareGl
      ? peekTarget
      : THREE.MathUtils.damp(this.peekBlend, peekTarget, 7.5, dt);

    // Free camera is driven by OrbitControls, with optional smooth recenter and room clamping
    if (preset === 'free') {
      if (this.freeRecenterTimer > 0) {
        this.freeRecenterTimer = Math.max(0, this.freeRecenterTimer - dt);
        const a = isSoftwareGl ? 1 : dampAlpha(7.5, dt);
        camera.position.lerp(_freeRecenterPos, a);
        controlsTarget.lerp(_freeRecenterTarget, a);
      }
      controlsTarget.x = THREE.MathUtils.clamp(controlsTarget.x, -1.65, 1.65);
      controlsTarget.y = THREE.MathUtils.clamp(controlsTarget.y, -0.25, 0.85);
      controlsTarget.z = THREE.MathUtils.clamp(controlsTarget.z, -1.05, 1.05);
      this.clampPositionToRoom(camera.position, true);
      this.basePos.copy(camera.position);
      this.baseTarget.copy(controlsTarget);
      this.syncYawFromPose(aimAngle);

      const nextFov = isSoftwareGl
        ? 44
        : THREE.MathUtils.damp(this.currentFov, 44, 7, dt);
      this.currentFov = nextFov;
      const vis = this.computeVisibility(dt, preset, camera.position, controlsTarget);
      return { fov: nextFov, ...vis };
    }

    const cue = balls.find((b) => b.id === 0) ?? null;
    const safeAspect = Math.max(0.36, aspect);
    const isPortrait = safeAspect < 0.88;
    const portraitFactor = isPortrait
      ? THREE.MathUtils.clamp((0.88 - safeAspect) / 0.42, 0, 1)
      : 0;

    let desiredFov = 42;
    let posLambda = 9.5;
    let targetLambda = 10.5;
    let allowAboveCeiling = false;

    if (preset === 'overhead') {
      desiredFov = 36;
      const fx = cue && !cue.potted ? cue.x : 0;
      const fz = cue && !cue.potted ? cue.z : 0;
      computeOverheadPose(safeAspect, desiredFov, aimZoom, fx, fz, null, _desiredPos, _desiredTarget);
      posLambda = 7.2;
      targetLambda = 7.8;
      allowAboveCeiling = true;
    } else if (isSimulating) {
      this.simElapsed += dt;
      this.simLastPocketAge += dt;

      const simResult = this.computeSimulationPose(
        dt,
        preset,
        safeAspect,
        isPortrait,
        isSoftwareGl,
        balls,
        cue,
      );
      desiredFov = simResult.fov;
      posLambda = simResult.posLambda;
      targetLambda = simResult.targetLambda;
      allowAboveCeiling = isPortrait || this.simIsBreak;
      this.currentYaw = this.simFocusYaw;
    } else if (!cue || cue.potted) {
      desiredFov = 43;
      const side = this.basePos.z >= 0 ? 1 : -1;
      _desiredPos.set(0, 1.85 + portraitFactor * 0.55, side * (2.05 + portraitFactor * 0.65));
      _desiredTarget.set(0, 0.02, 0);
      posLambda = 5.5;
      targetLambda = 6.0;
    } else if (!canControl && !isStriking) {
      // Opponent / Bot turn: elevated broadcast spectator angle, shifting smoothly to watch their shot
      const vTan = Math.tan(THREE.MathUtils.degToRad(43 * 0.5));
      const hTan = vTan * safeAspect;
      desiredFov = 43 + portraitFactor * 3.5;

      if (this.opponentAimActive) {
        const offsetSign = this.opponentSpectatorSide;
        const sideOffset = isPortrait ? 0.16 : 0.34;
        const specYaw = aimAngle + offsetSign * sideOffset;
        this.currentYaw = isSoftwareGl
          ? specYaw
          : dampAngle(this.currentYaw, specYaw, 4.8, dt);

        const dirX = Math.cos(aimAngle);
        const dirZ = Math.sin(aimAngle);
        const dist = (1.78 + portraitFactor * 0.65) * Math.max(0.85, aimZoom);
        const height = (0.98 + portraitFactor * 0.38) * Math.max(0.85, aimZoom);
        _desiredPos.set(
          cue.x - Math.cos(this.currentYaw) * dist,
          height,
          cue.z - Math.sin(this.currentYaw) * dist,
        );
        _desiredTarget.set(
          THREE.MathUtils.clamp(cue.x + dirX * 0.52, -TABLE_HALF_L * 0.84, TABLE_HALF_L * 0.84),
          0.025,
          THREE.MathUtils.clamp(cue.z + dirZ * 0.52, -TABLE_HALF_W * 0.84, TABLE_HALF_W * 0.84),
        );
        posLambda = 4.6;
        targetLambda = 5.4;
      } else {
        const specYaw = Math.atan2(
          -this.opponentSpectatorSide * 0.92,
          cue.x >= 0 ? -0.42 : 0.42,
        );
        this.currentYaw = isSoftwareGl
          ? specYaw
          : dampAngle(this.currentYaw, specYaw, 3.6, dt);
        const pitch = isPortrait ? 0.88 : 0.68;
        const dist = fitRectDistance(
          0,
          0,
          TABLE_CORNERS_X[0],
          TABLE_CORNERS_X[1],
          TABLE_CORNERS_Z[0],
          TABLE_CORNERS_Z[1],
          this.currentYaw,
          pitch,
          vTan,
          hTan,
          0.86,
          2.05,
          5.2,
        );
        _desiredPos.set(
          -Math.cos(this.currentYaw) * (dist * Math.cos(pitch)),
          dist * Math.sin(pitch),
          -Math.sin(this.currentYaw) * (dist * Math.cos(pitch)),
        );
        _desiredTarget.set(0, 0.02, 0);
        posLambda = 3.8;
        targetLambda = 4.2;
        allowAboveCeiling = isPortrait;
      }
    } else {
      // Player aiming stance (or striking follow-through before impulse)
      const isLow = preset === 'low';
      const dirX = Math.cos(aimAngle);
      const dirZ = Math.sin(aimAngle);

      const hitDist = prediction
        ? THREE.MathUtils.clamp(
            Math.hypot(prediction.cueEndX - cue.x, prediction.cueEndZ - cue.z),
            0.14,
            2.65,
          )
        : 0.95;
      const isLegalHit = Boolean(prediction && prediction.hitBallId !== null && lastAimHitsLegal);
      const willPot = Boolean(isLegalHit && prediction && prediction.willPotPocketId !== null);
      const targetPocket =
        willPot && prediction && prediction.willPotPocketId !== null
          ? POCKETS[prediction.willPotPocketId] ?? null
          : null;

      let dist = isLow
        ? 0.96 + THREE.MathUtils.clamp((hitDist - 0.6) * 0.1, 0, 0.2)
        : 1.14 + THREE.MathUtils.clamp((hitDist - 0.5) * 0.14, 0, 0.28);
      let height = isLow
        ? 0.27 + THREE.MathUtils.clamp((hitDist - 0.8) * 0.05, 0, 0.08)
        : 0.60 + THREE.MathUtils.clamp((hitDist - 0.65) * 0.085, 0, 0.17);

      // Subtle "locked-in" drop when aiming cleanly into a pocket
      if (willPot) {
        dist -= isLow ? 0.04 : 0.06;
        height -= isLow ? 0.02 : 0.05;
      }

      // Mira Fina (precision aim): crouch lower along the shaft & move closer for exact cut reads
      if (this.fineBlend > 0.001) {
        const fineDist = isLow ? dist - 0.08 : dist - 0.15;
        const fineHeight = isLow ? 0.19 : 0.33;
        dist = THREE.MathUtils.lerp(dist, fineDist, this.fineBlend);
        height = THREE.MathUtils.lerp(height, fineHeight, this.fineBlend);
      }

      // Tactile lean-in as the player pulls the cue stick back to build power
      if (pullPower > 0.001) {
        dist -= pullPower * (isLow ? 0.075 : 0.11);
        height -= pullPower * (isLow ? 0.035 : 0.075);
      }

      // Slight breathing room when ball-in-hand is active
      if (ballInHand && !isLow) {
        dist += 0.16;
        height += 0.14;
      }

      // User vertical elevation preference (W/S, ArrowUp/Down, or 2-finger tilt)
      height += this.elevationOffset * 0.92;
      dist *= 1 + Math.max(0, this.elevationOffset) * 0.24;

      // Apply user zoom & portrait viewport compensation
      const aspectDistMult = 1 + portraitFactor * 0.36;
      const aspectHeightMult = 1 + portraitFactor * 0.28;
      dist *= aimZoom * aspectDistMult;
      height *= aimZoom * aspectHeightMult;

      // Smooth obstruction & rail clearance
      const nearRailDist = Math.min(
        TABLE_HALF_L - Math.abs(cue.x),
        TABLE_HALF_W - Math.abs(cue.z),
      );
      const backOverRail =
        Math.abs(cue.x - dirX * 0.28) > TABLE_HALF_L ||
        Math.abs(cue.z - dirZ * 0.28) > TABLE_HALF_W;
      if (backOverRail && nearRailDist < 0.32) {
        const t = 1 - nearRailDist / 0.32;
        height += t * (isLow ? 0.12 : 0.24);
      }

      const aimingTowardNearRail =
        (Math.abs(cue.x) > TABLE_HALF_L - 0.32 &&
          Math.sign(cue.x) === Math.sign(dirX) &&
          Math.abs(dirX) > 0.38) ||
        (Math.abs(cue.z) > TABLE_HALF_W - 0.32 &&
          Math.sign(cue.z) === Math.sign(dirZ) &&
          Math.abs(dirZ) > 0.38);
      if (aimingTowardNearRail) {
        height += isLow ? 0.08 : 0.14;
      }

      // Lift slightly if another object ball sits immediately behind the cue ball along the sightline
      let blockerLift = 0;
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        if (b.id === 0 || b.potted) continue;
        const bx = b.x - cue.x;
        const bz = b.z - cue.z;
        const alongBack = -(bx * dirX + bz * dirZ);
        if (alongBack > 0.05 && alongBack < 0.44) {
          const perp = Math.abs(-bx * dirZ + bz * dirX);
          if (perp < BALL_RADIUS * 2.5) {
            const lift = (1 - alongBack / 0.44) * (1 - perp / (BALL_RADIUS * 2.5)) * 0.16;
            if (lift > blockerLift) blockerLift = lift;
          }
        }
      }
      height += blockerLift;

      // Ensure cue butt never pokes into the camera lens even when jacked up over a rail
      const minCueClearY =
        BALL_RADIUS + Math.min(dist, 1.52) * Math.sin(cuePitch) + (isLow ? 0.12 : 0.15);
      if (height < minCueClearY) height = minCueClearY;

      // Dynamic FOV (tightens smoothly in Mira Fina and during shot pull-back)
      const baseFov = isLow ? 37 : 42;
      desiredFov =
        baseFov -
        this.fineBlend * (isLow ? 6.0 : 8.5) -
        pullPower * (isLow ? 3.0 : 3.6) +
        portraitFactor * 4.0 +
        this.strikeRecoil * 2.4;
      desiredFov = THREE.MathUtils.clamp(desiredFov, 29, 50);

      // Gently pull back on thin cut shots so the destination pocket stays visible
      let pocketBiasX = 0;
      let pocketBiasZ = 0;
      if (targetPocket && !isLow && this.fineBlend < 0.6) {
        const px = targetPocket.x - cue.x;
        const pz = targetPocket.z - cue.z;
        const fwd = px * dirX + pz * dirZ;
        const perp = -px * dirZ + pz * dirX;
        const hTan = Math.tan(THREE.MathUtils.degToRad(desiredFov * 0.5)) * safeAspect;
        const approxDepth = dist + Math.max(0.2, fwd);
        const halfW = approxDepth * hTan * 0.78;
        if (Math.abs(perp) > halfW && fwd > 0.1) {
          const overflow = THREE.MathUtils.clamp((Math.abs(perp) - halfW) / 1.1, 0, 1);
          const weight = overflow * (1 - this.fineBlend / 0.6);
          dist += weight * 0.42;
          height += weight * 0.22;
          // Subtle lateral target bias (keeps straight sighting honest while bringing pocket into edge of view)
          const bias = Math.sign(perp) * Math.min(0.14, weight * 0.14);
          pocketBiasX = -dirZ * bias;
          pocketBiasZ = dirX * bias;
        }
      }

      // Shortest-arc angular damping prevents chord-cutting through the table during fast turns
      const activelyAiming = isDraggingAim || isKeyAiming;
      const yawLambda = isSoftwareGl
        ? 100
        : this.introTimer > 0
          ? 2.8
          : activelyAiming
            ? 15.5
            : this.turnGlideTimer > 0
              ? 5.2
              : 10.5;
      this.currentYaw = isSoftwareGl
        ? aimAngle
        : dampAngle(this.currentYaw, aimAngle, yawLambda, dt);

      _desiredPos.set(
        cue.x - Math.cos(this.currentYaw) * dist,
        height,
        cue.z - Math.sin(this.currentYaw) * dist,
      );

      const lookAhead = THREE.MathUtils.lerp(
        THREE.MathUtils.clamp(hitDist * 0.62, isLow ? 0.46 : 0.36, 1.08),
        THREE.MathUtils.clamp(hitDist * 0.84, 0.32, 1.28),
        this.fineBlend,
      );
      const rawLookX = cue.x + dirX * lookAhead + pocketBiasX;
      const rawLookZ = cue.z + dirZ * lookAhead + pocketBiasZ;
      const lookY = THREE.MathUtils.lerp(0.024, BALL_RADIUS + 0.004, this.fineBlend);
      _desiredTarget.set(
        THREE.MathUtils.clamp(rawLookX, -TABLE_HALF_L * 0.92, TABLE_HALF_L * 0.92),
        lookY,
        THREE.MathUtils.clamp(rawLookZ, -TABLE_HALF_W * 0.92, TABLE_HALF_W * 0.92),
      );

      // Blend with tactical overhead peek when holding V / Espiar
      if (this.peekBlend > 0.001) {
        const s = this.peekBlend * this.peekBlend * (3 - 2 * this.peekBlend);
        computeOverheadPose(safeAspect, 39, 1.0, 0, 0, this.currentYaw, _peekPos, _peekTarget);
        _desiredPos.lerp(_peekPos, s);
        _desiredTarget.lerp(_peekTarget, s);
        desiredFov = THREE.MathUtils.lerp(desiredFov, 39, s);
        allowAboveCeiling = s > 0.3;
      }

      // Opening match establishing sweep (cancels immediately on user input)
      if (this.introTimer > 0 && !isSoftwareGl) {
        this.introTimer = Math.max(0, this.introTimer - dt);
        const rawT = 1 - this.introTimer / this.introDuration;
        const ease = rawT * rawT * (3 - 2 * rawT);
        _desiredPos.lerpVectors(_introStartPos, _desiredPos, ease);
        _desiredTarget.lerpVectors(_introStartTarget, _desiredTarget, ease);
        desiredFov = THREE.MathUtils.lerp(46, desiredFov, ease);
        posLambda = 6.5;
        targetLambda = 7.0;
      } else {
        posLambda = activelyAiming ? 15.0 : isPullingCue ? 11.0 : this.turnGlideTimer > 0 ? 5.8 : 9.8;
        targetLambda = activelyAiming ? 16.0 : this.turnGlideTimer > 0 ? 6.4 : 11.0;
      }
    }

    this.clampPositionToRoom(_desiredPos, allowAboveCeiling);

    if (isSoftwareGl) {
      this.basePos.copy(_desiredPos);
      this.baseTarget.copy(_desiredTarget);
      this.currentFov = desiredFov;
    } else {
      const pa = dampAlpha(posLambda, dt);
      const ta = dampAlpha(targetLambda, dt);
      this.basePos.lerp(_desiredPos, pa);
      this.baseTarget.lerp(_desiredTarget, ta);
      this.currentFov = THREE.MathUtils.damp(this.currentFov, desiredFov, 7.2, dt);
    }

    // Apply subtle render-time handheld breathing (idle aiming only) + squared-trauma impact shake
    _renderPos.copy(this.basePos);
    _renderTarget.copy(this.baseTarget);
    let roll = 0;

    if (!isSoftwareGl && preset !== 'overhead') {
      const isIdleAim =
        canControl &&
        !isSimulating &&
        !isStriking &&
        !isDraggingAim &&
        !isPullingCue &&
        !isKeyAiming &&
        this.introTimer <= 0;
      const breathWeight = isIdleAim ? (1 - this.fineBlend) * (1 - this.peekBlend) : 0;

      _fwd.subVectors(this.baseTarget, this.basePos);
      const fwdLen = _fwd.length();
      if (fwdLen > 0.001) {
        _fwd.divideScalar(fwdLen);
      } else {
        _fwd.set(1, 0, 0);
      }
      _right.set(-_fwd.z, 0, _fwd.x);
      const rLen = _right.length();
      if (rLen > 0.001) _right.divideScalar(rLen);

      if (breathWeight > 0.01) {
        const by = Math.sin(this.elapsed * 1.32) * 0.0026 * breathWeight;
        const bx = Math.sin(this.elapsed * 0.84 + 1.2) * 0.002 * breathWeight;
        _renderPos.y += by;
        _renderPos.x += _right.x * bx;
        _renderPos.z += _right.z * bx;
      }

      if (this.trauma > 0.005) {
        const shake = this.trauma * this.trauma;
        const t = this.elapsed * 38;
        const sx = (Math.sin(t * 1.07) + Math.cos(t * 2.13) * 0.5) * 0.018 * shake;
        const sy = (Math.cos(t * 1.41) + Math.sin(t * 2.71) * 0.5) * 0.015 * shake;
        const stx = Math.sin(t * 1.73 + 0.7) * 0.012 * shake;
        const sty = Math.cos(t * 1.91 + 1.4) * 0.01 * shake;

        _renderPos.x += _right.x * sx;
        _renderPos.z += _right.z * sx;
        _renderPos.y = Math.max(MIN_CAM_Y, _renderPos.y + sy);
        _renderTarget.x += _right.x * stx;
        _renderTarget.z += _right.z * stx;
        _renderTarget.y += sty;
        roll = Math.sin(t * 1.23) * 0.007 * shake;
      }
    }

    camera.position.copy(_renderPos);
    controlsTarget.copy(this.baseTarget);
    camera.lookAt(_renderTarget);
    if (Math.abs(roll) > 0.0001) {
      camera.rotateZ(roll);
    }

    const vis = this.computeVisibility(dt, preset, _renderPos, _renderTarget);
    return {
      fov: this.currentFov,
      ...vis,
    };
  }

  private computeSimulationPose(
    dt: number,
    preset: CameraPreset,
    safeAspect: number,
    isPortrait: boolean,
    isSoftwareGl: boolean,
    balls: PhysicsBall[],
    cue: PhysicsBall | null,
  ): { fov: number; posLambda: number; targetLambda: number } {
    const isLow = preset === 'low';
    let movingCount = 0;
    let weightSum = 0;
    let wx = 0;
    let wz = 0;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    let bestTension = 0;
    let tensionIsEight = false;

    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (b.potted) {
        if (b.pocketProgress < 0.85) {
          movingCount++;
          const w = b.id === 8 ? 2.6 : 1.4;
          weightSum += w;
          wx += b.x * w;
          wz += b.z * w;
          if (b.x < minX) minX = b.x;
          if (b.x > maxX) maxX = b.x;
          if (b.z < minZ) minZ = b.z;
          if (b.z > maxZ) maxZ = b.z;
        }
        continue;
      }

      const speed = Math.hypot(b.vx, b.vz);
      const isMoving = speed > 0.055;
      if (isMoving) {
        movingCount++;
        const importance = b.id === 8 ? 2.4 : b.id === this.simTrackedBallId ? 1.9 : 1.0;
        const w = (speed * speed * 0.45 + 0.14) * importance;
        weightSum += w;
        wx += b.x * w;
        wz += b.z * w;
      }

      if (isMoving || b.id === 0 || (b.id === this.simTrackedBallId && this.simElapsed < 1.8)) {
        if (b.x < minX) minX = b.x;
        if (b.x > maxX) maxX = b.x;
        if (b.z < minZ) minZ = b.z;
        if (b.z > maxZ) maxZ = b.z;
      }

      // Detect dramatic near-pocket roll for object balls
      if (b.id > 0 && speed > 0.065 && speed < 3.6) {
        const vxN = b.vx / speed;
        const vzN = b.vz / speed;
        for (let p = 0; p < POCKETS.length; p++) {
          const pk = POCKETS[p];
          const dx = pk.x - b.x;
          const dz = pk.z - b.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.04 && dist < 0.44) {
            const dot = (dx * vxN + dz * vzN) / dist;
            if (dot > 0.78) {
              const t =
                (1 - dist / 0.44) *
                ((dot - 0.78) / 0.22) *
                (b.id === 8 ? 1.0 : b.id === this.simTrackedBallId ? 0.85 : 0.68);
              if (t > bestTension) {
                bestTension = t;
                tensionIsEight = b.id === 8;
                _tensionPocketPos.set(pk.x, 0.02, pk.z);
              }
            }
          }
        }
      }
    }

    const isBreakOrChaos = this.simIsBreak || movingCount >= 5;
    let targetYaw: number;
    let targetPitch: number;
    let targetFov: number;
    let reqDist: number;

    if (isBreakOrChaos) {
      const centroidX = weightSum > 0.001 ? wx / weightSum : 0;
      const centroidZ = weightSum > 0.001 ? wz / weightSum : 0;
      _simTargetCenter.set(centroidX * 0.2, 0.02, centroidZ * 0.2);

      const arcMax = isPortrait ? 0.28 : 0.46;
      const arc = Math.min(arcMax, 0.14 + this.simElapsed * 0.13);
      targetYaw = this.simShotAngle + this.simOrbitSide * arc;
      targetPitch = (isLow ? 0.64 : isPortrait ? 0.90 : 0.80) - Math.min(0.06, this.simElapsed * 0.015);
      targetFov = (isPortrait ? 49 : 46) + this.strikeRecoil * 2.0;

      const vTan = Math.tan(THREE.MathUtils.degToRad(targetFov * 0.5));
      const hTan = vTan * safeAspect;
      reqDist = fitRectDistance(
        _simTargetCenter.x,
        _simTargetCenter.z,
        TABLE_CORNERS_X[0],
        TABLE_CORNERS_X[1],
        TABLE_CORNERS_Z[0],
        TABLE_CORNERS_Z[1],
        targetYaw,
        targetPitch,
        vTan,
        hTan,
        0.9,
        2.15,
        5.3,
      );
    } else {
      if (!Number.isFinite(minX)) {
        minX = cue ? cue.x - 0.35 : -0.4;
        maxX = cue ? cue.x + 0.35 : 0.4;
        minZ = cue ? cue.z - 0.3 : -0.3;
        maxZ = cue ? cue.z + 0.3 : 0.3;
      }

      // Include intended destination pocket early so the player watches the whole shot unfold
      if (this.simTrackedPocketId !== null && this.simElapsed < 2.2) {
        const pk = POCKETS[this.simTrackedPocketId];
        if (pk) {
          if (pk.x < minX) minX = pk.x;
          if (pk.x > maxX) maxX = pk.x;
          if (pk.z < minZ) minZ = pk.z;
          if (pk.z > maxZ) maxZ = pk.z;
        }
      }

      // Pad & clamp active framing box to the table
      minX = Math.max(-TABLE_HALF_L - 0.12, minX - 0.24);
      maxX = Math.min(TABLE_HALF_L + 0.12, maxX + 0.24);
      minZ = Math.max(-TABLE_HALF_W - 0.12, minZ - 0.22);
      maxZ = Math.min(TABLE_HALF_W + 0.12, maxZ + 0.22);

      const boxCx = (minX + maxX) * 0.5;
      const boxCz = (minZ + maxZ) * 0.5;
      const centroidX = weightSum > 0.001 ? wx / weightSum : boxCx;
      const centroidZ = weightSum > 0.001 ? wz / weightSum : boxCz;
      _simTargetCenter.set(
        THREE.MathUtils.lerp(boxCx, centroidX, 0.38),
        0.02,
        THREE.MathUtils.lerp(boxCz, centroidZ, 0.38),
      );

      // Hold the shot line briefly on launch for stroke follow-through, then arc into a 3/4 broadcast angle
      const arcBlend = THREE.MathUtils.smoothstep(this.simElapsed, 0.16, 1.45);
      const maxArc = isPortrait ? 0.24 : isLow ? 0.32 : 0.42;
      targetYaw = this.simShotAngle + this.simOrbitSide * maxArc * arcBlend;

      const span = Math.hypot(maxX - minX, maxZ - minZ);
      const spanNorm = THREE.MathUtils.clamp((span - 0.7) / 2.2, 0, 1);
      targetPitch = isLow
        ? THREE.MathUtils.lerp(0.32, 0.54, spanNorm)
        : THREE.MathUtils.lerp(0.48, 0.74, spanNorm);
      if (isPortrait) targetPitch += 0.08;

      // Dramatic near-pocket tension & pocket-drop beat
      const dropPulse =
        this.simLastPocketAge < 0.78
          ? Math.sin((1 - this.simLastPocketAge / 0.78) * Math.PI * 0.85) *
            (this.simLastPocketIsEight ? 0.95 : 0.65)
          : 0;
      const drama = Math.max(bestTension, dropPulse);
      const isEightDrama =
        (dropPulse >= bestTension && this.simLastPocketIsEight) ||
        (bestTension > dropPulse && tensionIsEight);

      if (drama > 0.08) {
        const focusPocket = dropPulse >= bestTension ? this.simLastPocketPos : _tensionPocketPos;
        const pullWeight = drama * (isEightDrama ? 0.62 : 0.42);
        _simTargetCenter.x = THREE.MathUtils.lerp(_simTargetCenter.x, focusPocket.x, pullWeight);
        _simTargetCenter.z = THREE.MathUtils.lerp(_simTargetCenter.z, focusPocket.z, pullWeight);
        targetPitch = Math.max(0.28, targetPitch - drama * 0.13);
      }

      targetFov =
        (isLow ? 40 : 43) +
        (isPortrait ? 3.5 : 0) -
        drama * (isEightDrama ? 8.0 : 4.8) +
        this.strikeRecoil * 2.2;
      targetFov = THREE.MathUtils.clamp(targetFov, 33, 50);

      const vTan = Math.tan(THREE.MathUtils.degToRad(targetFov * 0.5));
      const hTan = vTan * safeAspect;
      reqDist = fitRectDistance(
        _simTargetCenter.x,
        _simTargetCenter.z,
        minX,
        maxX,
        minZ,
        maxZ,
        targetYaw,
        targetPitch,
        vTan,
        hTan,
        0.82,
        isLow ? 1.12 : 1.32,
        4.85,
      );
      if (drama > 0.08) {
        reqDist *= 1 - drama * (isEightDrama ? 0.22 : 0.12);
        reqDist = Math.max(isEightDrama ? 1.02 : 1.14, reqDist);
      }
    }

    _simTargetCenter.x = THREE.MathUtils.clamp(_simTargetCenter.x, -TABLE_HALF_L * 0.88, TABLE_HALF_L * 0.88);
    _simTargetCenter.z = THREE.MathUtils.clamp(_simTargetCenter.z, -TABLE_HALF_W * 0.88, TABLE_HALF_W * 0.88);

    if (isSoftwareGl) {
      this.simFocusCenter.copy(_simTargetCenter);
      this.simFocusYaw = targetYaw;
      this.simFocusPitch = targetPitch;
      this.simFocusDist = reqDist;
    } else {
      // Expand faster than we shrink so fast-moving balls never clip out of frame (no whiplash)
      const distLambda = reqDist > this.simFocusDist ? 4.6 : 1.85;
      this.simFocusCenter.lerp(_simTargetCenter, dampAlpha(3.4, dt));
      this.simFocusYaw = dampAngle(this.simFocusYaw, targetYaw, 2.25, dt);
      this.simFocusPitch = THREE.MathUtils.damp(this.simFocusPitch, targetPitch, 2.8, dt);
      this.simFocusDist = THREE.MathUtils.damp(this.simFocusDist, reqDist, distLambda, dt);
    }

    const cosP = Math.cos(this.simFocusPitch);
    const sinP = Math.sin(this.simFocusPitch);
    _desiredPos.set(
      this.simFocusCenter.x - Math.cos(this.simFocusYaw) * (this.simFocusDist * cosP),
      Math.max(0.32, this.simFocusDist * sinP),
      this.simFocusCenter.z - Math.sin(this.simFocusYaw) * (this.simFocusDist * cosP),
    );
    _desiredTarget.copy(this.simFocusCenter);

    return {
      fov: targetFov,
      posLambda: 5.8,
      targetLambda: 6.4,
    };
  }
}
