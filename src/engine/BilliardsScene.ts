import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import type { BallGroup, BallSnapshot, CueSpec, TableSpec } from '../types/game';
import { audioEngine } from './audio';
import {
  BALL_RADIUS,
  POCKETS,
  TABLE_HALF_L,
  TABLE_HALF_W,
  applyShotImpulse,
  createRackBalls,
  exportBallSnapshots,
  isValidCueBallPlacement,
  predictAimTrajectory,
  stepPhysics,
  type PhysicsBall,
  type TurnPhysicsTracker,
} from './physics';
import {
  buildChandelierModel,
  buildClubRoomEnvironment,
  buildCueStickModel,
  buildTableModel,
  type ResourceTracker,
} from './models';
import {
  createBallShadowTexture,
  createBallTexture,
  createCueButtTexture,
  createCueShaftTexture,
  createCueWrapTexture,
  createFeltTexture,
  createWoodTexture,
} from './textures';

export type CameraPreset = 'dynamic' | 'overhead' | 'free';

export interface SceneCallbacks {
  onShotStart?: (angle: number, power: number, spinX: number, spinY: number) => void;
  onPullPowerChange?: (power: number, isPulling: boolean) => void;
  onTurnSettled?: (
    balls: PhysicsBall[],
    tracker: TurnPhysicsTracker,
    snapshots: BallSnapshot[],
  ) => void;
  onAimChanged?: (angle: number) => void;
  onBallPlaced?: (x: number, z: number) => void;
  onContextLost?: () => void;
}

interface ImpactRipple {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

// Reusable scratch math objects (zero GC in render loop)
const _axis = new THREE.Vector3();
const _deltaQuat = new THREE.Quaternion();
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();
const _feltPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BALL_RADIUS);
const _hitPoint = new THREE.Vector3();
const _projA = new THREE.Vector3();
const _projB = new THREE.Vector3();
const _followFocus = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class BilliardsScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;

  private tableGroup = new THREE.Group();
  private chandelierGroup: THREE.Group | null = null;
  private ceilingGroup: THREE.Object3D | null = null;
  private cueGroup = new THREE.Group();
  private cueHitMesh!: THREE.Mesh;
  private aimGroup = new THREE.Group();
  private ballMeshes = new Map<number, THREE.Mesh>();
  private ballShadowMeshes = new Map<number, THREE.Mesh>();
  private ballTargetRings = new Map<number, THREE.Mesh>();

  private balls: PhysicsBall[] = [];
  private currentCue: CueSpec;
  private currentTable: TableSpec;
  private callbacks: SceneCallbacks;

  private feltMaterial: THREE.MeshStandardMaterial | null = null;
  private cushionFeltMaterial: THREE.MeshStandardMaterial | null = null;
  private railMaterial: THREE.MeshPhysicalMaterial | null = null;
  private pocketMetalMaterial: THREE.MeshStandardMaterial | null = null;

  private cueButtMat: THREE.MeshPhysicalMaterial | null = null;
  private cueAccentMat: THREE.MeshStandardMaterial | null = null;
  private cueShaftMat: THREE.MeshPhysicalMaterial | null = null;
  private cueWrapMat: THREE.MeshStandardMaterial | null = null;

  private aimBeam!: THREE.Mesh;
  private targetBeam!: THREE.Mesh;
  private deflectBeam!: THREE.Mesh;
  private ghostCircle!: THREE.Mesh;
  private ghostSphere!: THREE.Mesh;
  private placementRing!: THREE.Mesh;
  private powerRing!: THREE.Mesh;
  private impactRipples: ImpactRipple[] = [];
  private rippleGeo!: THREE.RingGeometry;

  private aimAngle = 0;
  private shotViewAngle = 0;
  private spinX = 0;
  private spinY = 0;
  private pullPower = 0;
  private strikeAnimOffset = 0;
  private isStriking = false;
  private followThroughTimer = 0;
  private strikePendingShot: {
    angle: number;
    power: number;
    spinX: number;
    spinY: number;
    cue: CueSpec;
  } | null = null;

  private isSimulating = false;
  private tracker: TurnPhysicsTracker = {
    firstTouchedBallId: null,
    cushionTouchedAfterHit: false,
    pottedBallIds: [],
  };

  private canControl = true;
  private ballInHand = false;
  private behindHeadstringOnly = false;
  private playableGroup: BallGroup = null;
  private eightBallLegal = false;
  private cameraPreset: CameraPreset = 'dynamic';
  private aimZoom = 1.0;
  private userOrbiting = false;

  // Direct cue & table interaction state
  private isPullingCue = false;
  private isDraggingAim = false;
  private isDraggingCueBall = false;
  private isHoveringCue = false;
  private precisionAim = false;
  private pointerDownPos = { x: 0, y: 0 };
  private lastPointerX = 0;
  private lastPointerY = 0;
  private cueScreenDir = { x: 1, y: 0 };
  private lastAimBroadcast = 0;
  private lastHoverCheck = 0;
  private keysDown = new Set<string>();

  private raycaster = new THREE.Raycaster();
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  private disposableTextures: THREE.Texture[] = [];
  private disposableGeometries: THREE.BufferGeometry[] = [];
  private disposableMaterials: THREE.Material[] = [];

  constructor(
    container: HTMLElement,
    initialCue: CueSpec,
    initialTable: TableSpec,
    callbacks: SceneCallbacks,
  ) {
    this.container = container;
    this.currentCue = initialCue;
    this.currentTable = initialTable;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(initialTable.ambientColor);
    this.scene.fog = new THREE.FogExp2(initialTable.ambientColor, 0.036);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.disposableTextures.push(envTex);
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.05, 40);
    this.camera.position.set(-2.2, 1.2, 0.65);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.85;
    this.controls.maxDistance = 6.5;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.minPolarAngle = 0.06;
    this.controls.enablePan = false;
    this.controls.enabled = false;
    this.controls.target.set(0, 0, 0);

    this.controls.addEventListener('start', () => {
      this.userOrbiting = true;
    });

    this.rippleGeo = this.trackGeo(
      new THREE.RingGeometry(BALL_RADIUS * 0.9, BALL_RADIUS * 1.45, 24),
    );
    this.rippleGeo.rotateX(-Math.PI / 2);

    this.setupLighting();
    this.buildTable();
    this.buildRoomFloorAndChandelier();
    this.buildCueStick();
    this.buildAimGuides();
    this.initBalls();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  private setupLighting() {
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.78);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.65);
    keyLight.position.set(0.32, 3.3, 0.42);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 0.8;
    keyLight.shadow.camera.far = 6.5;
    keyLight.shadow.camera.left = -1.65;
    keyLight.shadow.camera.right = 1.65;
    keyLight.shadow.camera.top = 1.05;
    keyLight.shadow.camera.bottom = -1.05;
    keyLight.shadow.radius = 3.5;
    keyLight.shadow.bias = -0.0003;
    keyLight.shadow.normalBias = 0.015;
    this.scene.add(keyLight);

    const overheadFill = new THREE.PointLight(0xfff3db, 0.9, 4.8, 1.4);
    overheadFill.position.set(0, 1.45, 0);
    this.scene.add(overheadFill);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.6);
    rimLight.position.set(-2.5, 1.8, -2.0);
    this.scene.add(rimLight);

    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xfff7e6, 2.8, 1.9, 0.55);
      softbox.position.set(0, 1.55, 0);
      softbox.lookAt(0, 0, 0);
      this.scene.add(softbox);
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMaterials.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.disposableTextures.push(t);
    return t;
  }

  private getResourceTracker(): ResourceTracker {
    return {
      trackGeo: (g) => this.trackGeo(g),
      trackMat: (m) => this.trackMat(m),
      trackTex: (t) => this.trackTex(t),
    };
  }

  private buildTable() {
    const refs = buildTableModel(
      this.currentTable,
      this.maxAnisotropy,
      this.isSoftwareGl,
      this.getResourceTracker(),
    );
    this.tableGroup = refs.group;
    this.feltMaterial = refs.feltMaterial;
    this.cushionFeltMaterial = refs.cushionFeltMaterial;
    this.railMaterial = refs.railMaterial;
    this.pocketMetalMaterial = refs.pocketMetalMaterial;
    this.scene.add(this.tableGroup);
  }

  private buildRoomFloorAndChandelier() {
    const res = this.getResourceTracker();
    const room = buildClubRoomEnvironment(this.maxAnisotropy, this.isSoftwareGl, res);
    this.ceilingGroup = room.getObjectByName('clubCeiling') ?? null;
    this.scene.add(room);
    this.chandelierGroup = buildChandelierModel(res);
    this.scene.add(this.chandelierGroup);
  }

  private buildCueStick() {
    const refs = buildCueStickModel(
      this.currentCue,
      this.maxAnisotropy,
      this.isSoftwareGl,
      this.getResourceTracker(),
    );
    this.cueGroup = refs.group;
    this.cueHitMesh = refs.hitMesh;
    this.cueShaftMat = refs.shaftMat;
    this.cueButtMat = refs.buttMat;
    this.cueAccentMat = refs.accentMat;
    this.cueWrapMat = refs.wrapMat;
    this.scene.add(this.cueGroup);
  }

  private buildAimGuides() {
    this.scene.add(this.aimGroup);

    const beamGeo = this.trackGeo(new THREE.PlaneGeometry(1, 0.0052));
    beamGeo.rotateX(-Math.PI / 2);

    const aimMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    this.aimBeam = new THREE.Mesh(beamGeo, aimMat);
    this.aimGroup.add(this.aimBeam);

    const targetMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    this.targetBeam = new THREE.Mesh(beamGeo, targetMat);
    this.aimGroup.add(this.targetBeam);

    const deflectMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    this.deflectBeam = new THREE.Mesh(beamGeo, deflectMat);
    this.aimGroup.add(this.deflectBeam);

    const ringGeo = this.trackGeo(new THREE.RingGeometry(BALL_RADIUS * 0.86, BALL_RADIUS * 1.06, 36));
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.ghostCircle = new THREE.Mesh(ringGeo, ringMat);
    this.aimGroup.add(this.ghostCircle);

    const ghostSphereGeo = this.trackGeo(new THREE.SphereGeometry(BALL_RADIUS, 24, 24));
    const ghostSphereMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    );
    this.ghostSphere = new THREE.Mesh(ghostSphereGeo, ghostSphereMat);
    this.aimGroup.add(this.ghostSphere);

    // Diegetic power ring around cue ball when pulling the cue stick back
    const pRingGeo = this.trackGeo(new THREE.RingGeometry(BALL_RADIUS * 1.35, BALL_RADIUS * 1.65, 32));
    pRingGeo.rotateX(-Math.PI / 2);
    const pRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xd4a843,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.powerRing = new THREE.Mesh(pRingGeo, pRingMat);
    this.powerRing.visible = false;
    this.scene.add(this.powerRing);

    const placeGeo = this.trackGeo(new THREE.RingGeometry(BALL_RADIUS * 1.15, BALL_RADIUS * 1.45, 32));
    placeGeo.rotateX(-Math.PI / 2);
    const placeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.placementRing = new THREE.Mesh(placeGeo, placeMat);
    this.placementRing.visible = false;
    this.scene.add(this.placementRing);
  }

  private initBalls() {
    const ballGeo = this.trackGeo(new THREE.SphereGeometry(BALL_RADIUS, 48, 48));
    const shadowTex = this.trackTex(createBallShadowTexture());
    const shadowGeo = this.trackGeo(new THREE.PlaneGeometry(BALL_RADIUS * 2.35, BALL_RADIUS * 2.35));
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.46,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );

    const targetRingGeo = this.trackGeo(
      new THREE.RingGeometry(BALL_RADIUS * 1.18, BALL_RADIUS * 1.4, 32),
    );
    targetRingGeo.rotateX(-Math.PI / 2);

    this.balls = createRackBalls();
    for (const b of this.balls) {
      const tex = this.trackTex(createBallTexture(b.id, this.maxAnisotropy));
      const mat = this.trackMat(
        new THREE.MeshPhysicalMaterial({
          map: tex,
          roughness: 0.11,
          metalness: 0.02,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          ior: 1.54,
          envMapIntensity: 1.35,
        }),
      );
      const mesh = new THREE.Mesh(ballGeo, mat);
      mesh.castShadow = !this.isSoftwareGl;
      mesh.receiveShadow = true;
      mesh.position.set(b.x, b.y, b.z);
      this.scene.add(mesh);
      this.ballMeshes.set(b.id, mesh);

      const sMesh = new THREE.Mesh(shadowGeo, shadowMat);
      sMesh.position.set(b.x, 0.0008, b.z);
      this.scene.add(sMesh);
      this.ballShadowMeshes.set(b.id, sMesh);

      if (b.id > 0) {
        const ringMat = this.trackMat(
          new THREE.MeshBasicMaterial({
            color: b.id === 8 ? 0xfacc15 : 0x10b981,
            transparent: true,
            opacity: 0.72,
            side: THREE.DoubleSide,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -1,
          }),
        );
        const tRing = new THREE.Mesh(targetRingGeo, ringMat);
        tRing.position.set(b.x, 0.0022, b.z);
        tRing.visible = false;
        this.scene.add(tRing);
        this.ballTargetRings.set(b.id, tRing);
      }
    }

    this.syncBallMeshes(0);
    this.updateAimVisuals();
  }

  private spawnImpactRipple(x: number, z: number, colorHex = 0xfef08a) {
    if (this.impactRipples.length > 8) return;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.rippleGeo, mat);
    mesh.position.set(x, 0.004, z);
    this.scene.add(mesh);
    this.impactRipples.push({ mesh, age: 0, maxAge: 0.34 });
  }

  public resetRack() {
    this.isSimulating = false;
    this.isStriking = false;
    this.strikeAnimOffset = 0;
    this.pullPower = 0;
    this.balls = createRackBalls();
    this.aimAngle = 0;
    this.ballMeshes.forEach((mesh) => {
      mesh.quaternion.identity();
      mesh.visible = true;
    });
    this.ballShadowMeshes.forEach((s) => {
      s.visible = true;
    });
    this.syncBallMeshes(0);
    this.updateAimVisuals();
  }

  public applySnapshots(snapshots: BallSnapshot[]) {
    for (const snap of snapshots) {
      const b = this.balls.find((item) => item.id === snap.id);
      if (!b) continue;
      b.x = snap.x;
      b.z = snap.z;
      b.potted = snap.potted;
      b.y = snap.potted ? -0.15 : BALL_RADIUS;
      b.vx = 0;
      b.vy = 0;
      b.vz = 0;
      b.wx = 0;
      b.wy = 0;
      b.wz = 0;
      b.pocketProgress = snap.potted ? 1 : 0;
    }
    this.syncBallMeshes(0);
    this.updateAimVisuals();
  }

  public getBallSnapshots(): BallSnapshot[] {
    return exportBallSnapshots(this.balls);
  }

  public getBalls(): PhysicsBall[] {
    return this.balls;
  }

  public setSpin(sx: number, sy: number) {
    this.spinX = sx;
    this.spinY = sy;
    this.updateAimVisuals();
  }

  public setPlayableGroup(group: BallGroup, remainingOwnCount: number) {
    this.playableGroup = group;
    this.eightBallLegal = group !== null && remainingOwnCount === 0;
    this.updateAimVisuals();
  }

  public setCueSpec(cue: CueSpec) {
    this.currentCue = cue;
    if (this.cueButtMat) {
      this.cueButtMat.map = this.trackTex(
        createCueButtTexture(cue.buttColor, cue.accentColor, cue.shaftColor, this.maxAnisotropy),
      );
      this.cueButtMat.needsUpdate = true;
    }
    if (this.cueAccentMat) {
      this.cueAccentMat.color.set(cue.accentColor);
      this.cueAccentMat.metalness = Math.max(0.55, cue.metalness);
    }
    if (this.cueShaftMat) {
      this.cueShaftMat.map = this.trackTex(
        createCueShaftTexture(cue.shaftColor, this.maxAnisotropy),
      );
      this.cueShaftMat.metalness = cue.shaftColor.toLowerCase() === '#d1d5db' ? 0.38 : 0.04;
      this.cueShaftMat.needsUpdate = true;
    }
    if (this.cueWrapMat) {
      const nextWrap = this.trackTex(
        createCueWrapTexture(cue.wrapColor, this.maxAnisotropy),
      );
      this.cueWrapMat.map = nextWrap;
      this.cueWrapMat.bumpMap = nextWrap;
      this.cueWrapMat.needsUpdate = true;
    }
    this.updateAimVisuals();
  }

  public setTableSpec(table: TableSpec) {
    this.currentTable = table;
    if (this.feltMaterial) {
      const nextFelt = this.trackTex(
        createFeltTexture(table.feltColor, table.feltHighlight, this.maxAnisotropy),
      );
      this.feltMaterial.map = nextFelt;
      this.feltMaterial.needsUpdate = true;
    }
    if (this.cushionFeltMaterial) {
      this.cushionFeltMaterial.color.set(table.feltColor);
    }
    if (this.railMaterial) {
      const nextWood = this.trackTex(
        createWoodTexture(table.railColor, this.maxAnisotropy),
      );
      this.railMaterial.map = nextWood;
      this.railMaterial.needsUpdate = true;
    }
    if (this.pocketMetalMaterial) {
      this.pocketMetalMaterial.color.set(table.pocketMetalColor);
    }
    this.scene.background = new THREE.Color(table.ambientColor);
    this.scene.fog = new THREE.FogExp2(table.ambientColor, 0.036);
  }

  public setCameraPreset(preset: CameraPreset) {
    this.cameraPreset = preset;
    this.userOrbiting = false;
    this.controls.enabled = preset === 'free';
  }

  public setPrecisionAim(enabled: boolean) {
    this.precisionAim = enabled;
  }

  public setTurnState(canControl: boolean, ballInHand: boolean, behindHeadstringOnly = false) {
    this.canControl = canControl;
    this.ballInHand = ballInHand;
    this.behindHeadstringOnly = behindHeadstringOnly;
    this.placementRing.visible = canControl && ballInHand;
    this.updateAimVisuals();
  }

  public setAimAngle(angle: number) {
    this.aimAngle = angle;
    this.updateAimVisuals();
  }

  public getAimAngle(): number {
    return this.aimAngle;
  }

  public placeCueBall(x: number, z: number) {
    const cue = this.balls.find((b) => b.id === 0);
    if (!cue) return;
    cue.potted = false;
    cue.pocketProgress = 0;
    cue.x = x;
    cue.z = z;
    cue.y = BALL_RADIUS;
    cue.vx = 0;
    cue.vz = 0;
    this.syncBallMeshes(0);
    this.updateAimVisuals();
  }

  public shoot(angle: number, power: number, spinX: number, spinY: number, cue?: CueSpec) {
    if (this.isSimulating || this.isStriking) return;
    const activeCue = cue || this.currentCue;
    this.aimAngle = angle;
    this.shotViewAngle = angle;
    this.isStriking = true;
    this.strikeAnimOffset = Math.max(0.08, 0.05 + power * 0.36);
    this.strikePendingShot = { angle, power, spinX, spinY, cue: activeCue };
    this.powerRing.visible = false;
    this.callbacks.onShotStart?.(angle, power, spinX, spinY);
  }

  private executePendingShot() {
    if (!this.strikePendingShot) return;
    const { angle, power, spinX, spinY, cue } = this.strikePendingShot;
    this.strikePendingShot = null;

    const cueBall = this.balls.find((b) => b.id === 0);
    if (!cueBall) return;
    cueBall.potted = false;
    cueBall.y = BALL_RADIUS;

    this.tracker = {
      firstTouchedBallId: null,
      cushionTouchedAfterHit: false,
      pottedBallIds: [],
    };
    applyShotImpulse(cueBall, angle, power, spinX, spinY, cue);
    audioEngine.playCueStrike(power);

    this.isSimulating = true;
    this.followThroughTimer = 0.14;
    this.pullPower = 0;
    this.callbacks.onPullPowerChange?.(0, false);
    this.aimGroup.visible = false;
    this.placementRing.visible = false;
    this.powerRing.visible = false;
    this.ballTargetRings.forEach((r) => {
      r.visible = false;
    });
  }

  private syncBallMeshes(dt: number) {
    const showTargets =
      this.canControl &&
      !this.isSimulating &&
      !this.isStriking &&
      this.playableGroup !== null;
    const pulse = 0.56 + Math.sin(performance.now() * 0.005) * 0.22;

    for (const b of this.balls) {
      const mesh = this.ballMeshes.get(b.id);
      const shadow = this.ballShadowMeshes.get(b.id);
      const tRing = this.ballTargetRings.get(b.id);
      if (!mesh || !shadow) continue;

      if (b.potted && b.pocketProgress >= 1) {
        mesh.visible = false;
        shadow.visible = false;
        if (tRing) tRing.visible = false;
        continue;
      }

      mesh.visible = true;
      mesh.position.set(b.x, b.y, b.z);

      shadow.visible = !b.potted;
      shadow.position.set(b.x, 0.0008, b.z);

      if (tRing) {
        const isLegal = showTargets && !b.potted && this.isTargetBallLegal(b.id);
        tRing.visible = isLegal;
        if (isLegal) {
          tRing.position.set(b.x, 0.0022, b.z);
          (tRing.material as THREE.MeshBasicMaterial).opacity = pulse;
        }
      }

      if (dt > 0 && !b.potted) {
        const omegaMag = Math.hypot(b.wx, b.wy, b.wz);
        if (omegaMag > 0.001) {
          _axis.set(b.wx / omegaMag, b.wy / omegaMag, b.wz / omegaMag);
          _deltaQuat.setFromAxisAngle(_axis, omegaMag * dt);
          mesh.quaternion.premultiply(_deltaQuat);
        }
      }
    }
  }

  private positionBeam(mesh: THREE.Mesh, x1: number, z1: number, x2: number, z2: number, y = 0.0035) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.002) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    mesh.position.set((x1 + x2) * 0.5, y, (z1 + z2) * 0.5);
    mesh.rotation.y = -Math.atan2(dz, dx);
    mesh.scale.set(len, 1, 1);
  }

  private isTargetBallLegal(ballId: number): boolean {
    if (ballId === 8) return this.eightBallLegal;
    if (this.playableGroup === null) return true;
    if (this.playableGroup === 'solid') return ballId >= 1 && ballId <= 7;
    return ballId >= 9 && ballId <= 15;
  }

  private updateAimVisuals() {
    const showTargets =
      this.canControl &&
      !this.isSimulating &&
      !this.isStriking &&
      this.playableGroup !== null;
    for (const b of this.balls) {
      const tRing = this.ballTargetRings.get(b.id);
      if (tRing) {
        const isLegal = showTargets && !b.potted && this.isTargetBallLegal(b.id);
        tRing.visible = isLegal;
        if (isLegal) {
          tRing.position.set(b.x, 0.0022, b.z);
        }
      }
    }

    const cue = this.balls.find((b) => b.id === 0);
    if (!cue || cue.potted || (this.isSimulating && this.followThroughTimer <= 0)) {
      this.cueGroup.visible = false;
      this.aimGroup.visible = false;
      this.powerRing.visible = false;
      return;
    }

    this.cueGroup.visible = this.canControl || this.isStriking || this.followThroughTimer > 0;
    this.aimGroup.visible = this.canControl && !this.isStriking && !this.isSimulating;

    if (this.cueShaftMat) {
      this.cueShaftMat.emissive.setHex(
        this.isPullingCue ? 0x6b4e14 : this.isHoveringCue ? 0x2f2719 : 0x000000,
      );
    }

    const pullOffset =
      this.followThroughTimer > 0
        ? -0.04 * (1 - this.followThroughTimer / 0.14)
        : this.isStriking
          ? this.strikeAnimOffset
          : 0.032 + this.pullPower * 0.42;

    const dirX = Math.cos(this.aimAngle);
    const dirZ = Math.sin(this.aimAngle);

    // Subtle tip offset matching cue-ball spin (English + top/backspin)
    const tipLat = -this.spinX * 0.0085;
    const tipVert = this.spinY * 0.0085;

    const tipY = BALL_RADIUS + 0.002 + tipVert;
    const tipX = cue.x - dirX * pullOffset - dirZ * tipLat;
    const tipZ = cue.z - dirZ * pullOffset + dirX * tipLat;

    // Elevate cue naturally (~4.5 deg base) and jack up smoothly if cue ball sits near a rail
    let pitch = 0.078;
    for (let s = 0.06; s <= 0.42; s += 0.04) {
      const sx = tipX - dirX * s;
      const sz = tipZ - dirZ * s;
      const insideTableFootprint =
        Math.abs(sx) < TABLE_HALF_L + 0.155 && Math.abs(sz) < TABLE_HALF_W + 0.155;
      const overRailX = Math.abs(sx) > TABLE_HALF_L - 0.005;
      const overRailZ = Math.abs(sz) > TABLE_HALF_W - 0.005;
      if (insideTableFootprint && (overRailX || overRailZ)) {
        const neededY = 0.056 + 0.0075; // 5.2cm rail + cushion bevel + shaft radius
        const minSin = Math.min(0.46, Math.max(0, (neededY - tipY) / s));
        pitch = Math.max(pitch, Math.asin(minSin));
      }
    }

    this.cueGroup.position.set(tipX, tipY, tipZ);
    this.cueGroup.rotation.set(0, -this.aimAngle, -pitch);

    if (this.isPullingCue && this.pullPower > 0.02) {
      this.powerRing.visible = true;
      this.powerRing.position.set(cue.x, 0.004, cue.z);
      const scale = 1 + this.pullPower * 0.9;
      this.powerRing.scale.set(scale, 1, scale);
      const pMat = this.powerRing.material as THREE.MeshBasicMaterial;
      if (this.pullPower < 0.06) {
        pMat.color.setHex(0x64748b);
      } else {
        pMat.color.setHSL(0.14 - this.pullPower * 0.13, 0.88, 0.55);
      }
    } else {
      this.powerRing.visible = false;
    }

    if (this.ballInHand && this.canControl && !this.isSimulating) {
      this.placementRing.visible = true;
      this.placementRing.position.set(cue.x, 0.003, cue.z);
    }

    if (!this.aimGroup.visible) return;

    const pred = predictAimTrajectory(
      this.balls,
      this.aimAngle,
      this.currentCue.precision,
      this.spinX,
      this.spinY,
    );

    this.positionBeam(this.aimBeam, cue.x, cue.z, pred.cueEndX, pred.cueEndZ, 0.004);
    this.ghostCircle.position.set(pred.cueEndX, 0.0035, pred.cueEndZ);
    this.ghostSphere.position.set(pred.cueEndX, BALL_RADIUS, pred.cueEndZ);

    const ghostRingMat = this.ghostCircle.material as THREE.MeshBasicMaterial;
    const ghostSphereMat = this.ghostSphere.material as THREE.MeshBasicMaterial;
    const targetBeamMat = this.targetBeam.material as THREE.MeshBasicMaterial;

    if (pred.hitBallId !== null) {
      const legal = this.isTargetBallLegal(pred.hitBallId);
      const accentHex = legal ? 0x10b981 : 0xef4444;
      ghostRingMat.color.setHex(accentHex);
      ghostSphereMat.color.setHex(accentHex);
      targetBeamMat.color.setHex(legal ? 0xfacc15 : 0xef4444);

      const hitBall = this.balls.find((b) => b.id === pred.hitBallId);
      if (hitBall) {
        this.positionBeam(
          this.targetBeam,
          hitBall.x,
          hitBall.z,
          hitBall.x + pred.targetDirX,
          hitBall.z + pred.targetDirZ,
          0.0042,
        );
      } else {
        this.targetBeam.visible = false;
      }
      this.positionBeam(
        this.deflectBeam,
        pred.cueEndX,
        pred.cueEndZ,
        pred.cueEndX + pred.cueDeflectX,
        pred.cueEndZ + pred.cueDeflectZ,
        0.0038,
      );
    } else {
      ghostRingMat.color.setHex(0xffffff);
      ghostSphereMat.color.setHex(0xffffff);
      this.targetBeam.visible = false;
      this.deflectBeam.visible = false;
    }
  }

  private updateCamera(dt: number) {
    if (this.chandelierGroup) {
      this.chandelierGroup.visible =
        this.cameraPreset !== 'overhead' && this.camera.position.y < 1.85;
    }
    if (this.ceilingGroup) {
      this.ceilingGroup.visible =
        this.cameraPreset !== 'overhead' && this.camera.position.y < 2.85;
    }

    if (this.cameraPreset === 'free' || this.userOrbiting) {
      this.controls.update();
      return;
    }

    const cue = this.balls.find((b) => b.id === 0);
    const vTan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const hTan = vTan * Math.max(0.55, this.camera.aspect);

    if (this.cameraPreset === 'overhead') {
      const reqY = Math.max((TABLE_HALF_W + 0.24) / vTan, (TABLE_HALF_L + 0.24) / hTan);
      _targetCamPos.set(0, Math.max(2.35, reqY * this.aimZoom), 0.001);
      _targetLookAt.set(0, 0, 0);
    } else if (this.isSimulating) {
      // Frame ALL visible/active balls on the table so no ball ever leaves the screen
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      let visibleCount = 0;

      for (let i = 0; i < this.balls.length; i++) {
        const b = this.balls[i];
        if (b.potted && b.pocketProgress >= 1) continue;
        if (b.x < minX) minX = b.x;
        if (b.x > maxX) maxX = b.x;
        if (b.z < minZ) minZ = b.z;
        if (b.z > maxZ) maxZ = b.z;
        visibleCount++;
      }

      if (visibleCount === 0) {
        minX = -TABLE_HALF_L * 0.6;
        maxX = TABLE_HALF_L * 0.6;
        minZ = -TABLE_HALF_W * 0.6;
        maxZ = TABLE_HALF_W * 0.6;
      }

      // Pad bounds so rails/pockets around outer balls stay comfortably visible
      minX = Math.max(-TABLE_HALF_L - 0.14, minX - 0.2);
      maxX = Math.min(TABLE_HALF_L + 0.14, maxX + 0.2);
      minZ = Math.max(-TABLE_HALF_W - 0.14, minZ - 0.2);
      maxZ = Math.min(TABLE_HALF_W + 0.14, maxZ + 0.2);

      const centerX = ((minX + maxX) * 0.5) * 0.65;
      const centerZ = ((minZ + maxZ) * 0.5) * 0.65;
      _followFocus.set(centerX, 0.02, centerZ);
      _targetLookAt.copy(_followFocus);

      const hx = Math.cos(this.shotViewAngle);
      const hz = Math.sin(this.shotViewAngle);
      const pitch = 0.84; // ~48 deg elevated arena angle
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);

      // Camera basis vectors (Forward, Right, Up)
      const fx = hx * cosP;
      const fy = -sinP;
      const fz = hz * cosP;
      const rx = -hz;
      const rz = hx;
      const ux = hx * sinP;
      const uy = cosP;
      const uz = hz * sinP;

      // Guarantee every bounding corner fits inside 80% of viewport width & height
      const margin = 0.8;
      let reqDist = 2.45;
      const cornersX = [minX, maxX];
      const cornersZ = [minZ, maxZ];
      for (let ix = 0; ix < 2; ix++) {
        for (let iz = 0; iz < 2; iz++) {
          const dx = cornersX[ix] - centerX;
          const dy = BALL_RADIUS - 0.02;
          const dz = cornersZ[iz] - centerZ;

          const zOff = dx * fx + dy * fy + dz * fz;
          const xOff = Math.abs(dx * rx + dz * rz);
          const yOff = Math.abs(dx * ux + dy * uy + dz * uz);

          const distH = xOff / (margin * hTan) - zOff;
          const distV = yOff / (margin * vTan) - zOff;
          if (distH > reqDist) reqDist = distH;
          if (distV > reqDist) reqDist = distV;
        }
      }
      reqDist = THREE.MathUtils.clamp(reqDist, 2.45, 5.4);

      _targetCamPos.set(
        centerX - hx * (reqDist * cosP),
        reqDist * sinP,
        centerZ - hz * (reqDist * cosP),
      );
    } else if (!cue || cue.potted) {
      _targetCamPos.set(0, 1.95, 2.15);
      _targetLookAt.set(0, 0, 0);
    } else {
      const dirX = Math.cos(this.aimAngle);
      const dirZ = Math.sin(this.aimAngle);
      const nearRailDist = Math.min(
        TABLE_HALF_L - Math.abs(cue.x),
        TABLE_HALF_W - Math.abs(cue.z),
      );
      const nearRailLift = nearRailDist < 0.24 ? (1 - nearRailDist / 0.24) * 0.24 : 0;
      const pullBoost = this.isPullingCue ? 0.14 + this.pullPower * 0.22 : 0;

      const dist = (1.62 + pullBoost) * this.aimZoom;
      const height = (0.86 + nearRailLift + pullBoost * 0.65) * this.aimZoom;

      _targetCamPos.set(
        cue.x - dirX * dist,
        height,
        cue.z - dirZ * dist,
      );
      _targetLookAt.set(
        cue.x + dirX * 0.56,
        0.02,
        cue.z + dirZ * 0.56,
      );
    }

    const lambda = this.isSoftwareGl ? 100 : this.isSimulating ? 5.2 : 8.5;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetCamPos.x, lambda, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetCamPos.y, lambda, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetCamPos.z, lambda, dt);

    this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _targetLookAt.x, lambda, dt);
    this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _targetLookAt.y, lambda, dt);
    this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _targetLookAt.z, lambda, dt);
    this.camera.lookAt(this.controls.target);
  }

  private getFeltIntersection(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _rayMouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _rayMouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_rayMouse, this.camera);
    const res = this.raycaster.ray.intersectPlane(_feltPlane, _hitPoint);
    return res ? _hitPoint : null;
  }

  private getAimTargetPoint(clientX: number, clientY: number): { x: number; z: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _rayMouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _rayMouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_rayMouse, this.camera);

    const activeMeshes: THREE.Object3D[] = [];
    for (const b of this.balls) {
      if (b.id === 0 || b.potted) continue;
      const mesh = this.ballMeshes.get(b.id);
      if (mesh) activeMeshes.push(mesh);
    }
    if (activeMeshes.length > 0) {
      const ballHits = this.raycaster.intersectObjects(activeMeshes, false);
      if (ballHits.length > 0) {
        return { x: ballHits[0].point.x, z: ballHits[0].point.z };
      }
    }

    const res = this.raycaster.ray.intersectPlane(_feltPlane, _hitPoint);
    return res ? { x: res.x, z: res.z } : null;
  }

  private isPointerOnCueStick(clientX: number, clientY: number): boolean {
    if (!this.cueGroup.visible) return false;
    const rect = this.renderer.domElement.getBoundingClientRect();
    _rayMouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _rayMouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_rayMouse, this.camera);
    const hits = this.raycaster.intersectObject(this.cueHitMesh, false);
    return hits.length > 0;
  }

  private computeCueScreenDir() {
    const cue = this.balls.find((b) => b.id === 0);
    if (!cue) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const dx = Math.cos(this.aimAngle);
    const dz = Math.sin(this.aimAngle);

    _projA.set(cue.x, BALL_RADIUS, cue.z).project(this.camera);
    _projB.set(cue.x + dx * 0.5, BALL_RADIUS, cue.z + dz * 0.5).project(this.camera);

    const sx = ((_projB.x - _projA.x) * 0.5) * rect.width;
    const sy = (-((_projB.y - _projA.y) * 0.5)) * rect.height;
    const len = Math.hypot(sx, sy) || 1;
    this.cueScreenDir = { x: sx / len, y: sy / len };
  }

  private onPointerDown = (e: PointerEvent) => {
    audioEngine.unlock();
    if (!this.canControl || this.isSimulating || this.isStriking) return;
    if (this.cameraPreset === 'free' && e.button !== 0) return;

    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    const hit = this.getFeltIntersection(e.clientX, e.clientY);
    const cue = this.balls.find((b) => b.id === 0);

    // 1. Dragging cue ball when Ball-In-Hand is active
    if (this.ballInHand && hit && cue) {
      const distToCue = Math.hypot(hit.x - cue.x, hit.z - cue.z);
      if (distToCue < 0.14 || e.shiftKey) {
        this.isDraggingCueBall = true;
        this.renderer.domElement.style.cursor = 'move';
        return;
      }
    }

    // 2. Grabbing the 3D cue stick directly (or right-click pull anywhere)
    if (this.isPointerOnCueStick(e.clientX, e.clientY) || e.button === 2) {
      this.isPullingCue = true;
      this.pullPower = 0;
      this.computeCueScreenDir();
      this.controls.enabled = false;
      this.renderer.domElement.style.cursor = 'grabbing';
      this.updateAimVisuals();
      this.callbacks.onPullPowerChange?.(0, true);
      return;
    }

    // 3. Otherwise drag smoothly to rotate aim around cue ball
    if (this.cameraPreset !== 'free') {
      this.isDraggingAim = true;
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.isDraggingCueBall && this.ballInHand && this.canControl) {
      const hit = this.getFeltIntersection(e.clientX, e.clientY);
      if (hit) {
        const clampedX = Math.max(
          -TABLE_HALF_L + BALL_RADIUS + 0.01,
          Math.min(
            this.behindHeadstringOnly ? -TABLE_HALF_L * 0.5 : TABLE_HALF_L - BALL_RADIUS - 0.01,
            hit.x,
          ),
        );
        const clampedZ = Math.max(
          -TABLE_HALF_W + BALL_RADIUS + 0.01,
          Math.min(TABLE_HALF_W - BALL_RADIUS - 0.01, hit.z),
        );
        if (isValidCueBallPlacement(this.balls, clampedX, clampedZ, this.behindHeadstringOnly)) {
          this.placeCueBall(clampedX, clampedZ);
          this.callbacks.onBallPlaced?.(clampedX, clampedZ);
        }
      }
      return;
    }

    if (this.isPullingCue && this.canControl && !this.isSimulating) {
      const vx = e.clientX - this.pointerDownPos.x;
      const vy = e.clientY - this.pointerDownPos.y;
      const projBack = -(vx * this.cueScreenDir.x + vy * this.cueScreenDir.y);
      const effectivePull = Math.max(projBack, vy * 0.85);
      const linear = Math.max(0, Math.min(1, effectivePull / 175));
      this.pullPower = linear > 0 ? Math.pow(linear, 1.18) : 0;
      this.updateAimVisuals();
      this.callbacks.onPullPowerChange?.(this.pullPower, true);
      return;
    }

    if (this.isDraggingAim && this.canControl && !this.isSimulating) {
      const dx = e.clientX - this.lastPointerX;
      const prevX = this.lastPointerX;
      const prevY = this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      const fineMode = e.shiftKey || this.precisionAim;

      if (this.cameraPreset === 'overhead') {
        const cue = this.balls.find((b) => b.id === 0);
        if (cue) {
          const rect = this.renderer.domElement.getBoundingClientRect();
          _projA.set(cue.x, BALL_RADIUS, cue.z).project(this.camera);
          const cx = rect.left + ((_projA.x + 1) * 0.5) * rect.width;
          const cy = rect.top + ((-_projA.y + 1) * 0.5) * rect.height;
          const prevDist = Math.hypot(prevX - cx, prevY - cy);
          const currDist = Math.hypot(e.clientX - cx, e.clientY - cy);
          if (prevDist > 16 && currDist > 16) {
            let dTheta =
              Math.atan2(e.clientY - cy, e.clientX - cx) -
              Math.atan2(prevY - cy, prevX - cx);
            if (dTheta > Math.PI) dTheta -= Math.PI * 2;
            if (dTheta < -Math.PI) dTheta += Math.PI * 2;
            this.aimAngle += dTheta * (fineMode ? 0.25 : 1.0);
          } else {
            this.aimAngle += dx * (fineMode ? 0.0015 : 0.0095);
          }
        }
      } else {
        const absDx = Math.abs(dx);
        const sensitivity = fineMode
          ? 0.0015
          : 0.0098 * THREE.MathUtils.clamp(0.75 + (absDx / 9) * 0.95, 0.75, 1.75);
        this.aimAngle += dx * sensitivity;
      }

      this.updateAimVisuals();

      const now = performance.now();
      if (now - this.lastAimBroadcast > 45) {
        this.lastAimBroadcast = now;
        this.callbacks.onAimChanged?.(this.aimAngle);
      }
      return;
    }

    // Hover feedback over 3D cue stick
    if (this.canControl && !this.isSimulating && !this.isStriking) {
      const now = performance.now();
      if (now - this.lastHoverCheck > 40) {
        this.lastHoverCheck = now;
        const hovering = this.isPointerOnCueStick(e.clientX, e.clientY);
        if (hovering !== this.isHoveringCue) {
          this.isHoveringCue = hovering;
          this.renderer.domElement.style.cursor = hovering ? 'grab' : 'default';
          this.updateAimVisuals();
        }
      }
    }
  };

  private aimAtScreenPoint(clientX: number, clientY: number) {
    const target = this.getAimTargetPoint(clientX, clientY);
    const cue = this.balls.find((b) => b.id === 0);
    if (target && cue) {
      const dx = target.x - cue.x;
      const dz = target.z - cue.z;
      if (Math.hypot(dx, dz) > 0.04) {
        this.aimAngle = Math.atan2(dz, dx);
        this.updateAimVisuals();
        this.callbacks.onAimChanged?.(this.aimAngle);
      }
    }
  }

  private onPointerUp = (e: PointerEvent) => {
    if (this.isPullingCue) {
      const powerToShoot = this.pullPower;
      this.isPullingCue = false;
      if (this.cameraPreset === 'free') {
        this.controls.enabled = true;
      }
      this.renderer.domElement.style.cursor = this.isHoveringCue ? 'grab' : 'default';

      if (powerToShoot >= 0.06 && this.canControl && !this.isSimulating) {
        this.shoot(this.aimAngle, powerToShoot, this.spinX, this.spinY, this.currentCue);
        this.ballInHand = false;
      } else {
        this.pullPower = 0;
        this.updateAimVisuals();
        this.callbacks.onPullPowerChange?.(0, false);
      }
      return;
    }

    const moveDist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y,
    );

    if (
      e.button === 0 &&
      moveDist < 5 &&
      !this.isDraggingCueBall &&
      this.canControl &&
      !this.isSimulating &&
      !this.isStriking &&
      !this.isPointerOnCueStick(e.clientX, e.clientY)
    ) {
      this.aimAtScreenPoint(e.clientX, e.clientY);
    } else if (this.isDraggingAim) {
      this.callbacks.onAimChanged?.(this.aimAngle);
    }

    this.isDraggingAim = false;
    this.isDraggingCueBall = false;
    this.renderer.domElement.style.cursor = this.isHoveringCue ? 'grab' : 'default';
  };

  private onPointerCancel = () => {
    this.isPullingCue = false;
    this.isDraggingAim = false;
    this.isDraggingCueBall = false;
    if (this.cameraPreset === 'free') {
      this.controls.enabled = true;
    }
    this.pullPower = 0;
    this.updateAimVisuals();
    this.callbacks.onPullPowerChange?.(0, false);
    this.renderer.domElement.style.cursor = this.isHoveringCue ? 'grab' : 'default';
  };

  private onDoubleClick = (e: MouseEvent) => {
    if (!this.canControl || this.isSimulating || this.isStriking) return;
    if (this.isPointerOnCueStick(e.clientX, e.clientY)) return;
    this.aimAtScreenPoint(e.clientX, e.clientY);
  };

  private onWheel = (e: WheelEvent) => {
    if (this.cameraPreset === 'free') return;
    e.preventDefault();
    if ((e.shiftKey || this.precisionAim) && this.canControl && !this.isSimulating) {
      this.aimAngle += Math.sign(e.deltaY) * 0.0028;
      this.updateAimVisuals();
      this.callbacks.onAimChanged?.(this.aimAngle);
    } else {
      this.aimZoom = THREE.MathUtils.clamp(this.aimZoom + e.deltaY * 0.0007, 0.78, 1.55);
    }
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    this.keysDown.add(e.key);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysDown.delete(e.key);
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost?.();
  };

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('dblclick', this.onDoubleClick);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    dom.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerCancel);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    dom.addEventListener('webglcontextlost', this.onContextLost);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(0.05, this.clock.getDelta() || 0.016);

      // Keyboard aim rotation (ArrowLeft/ArrowRight or A/D; Shift or Mira Fina = ultra-fine)
      if (this.canControl && !this.isSimulating && !this.isStriking) {
        const left = this.keysDown.has('ArrowLeft') || this.keysDown.has('a') || this.keysDown.has('A');
        const right = this.keysDown.has('ArrowRight') || this.keysDown.has('d') || this.keysDown.has('D');
        if (left !== right) {
          const speed = this.keysDown.has('Shift') || this.precisionAim ? 0.16 : 1.45;
          this.aimAngle += (right ? 1 : -1) * speed * dt;
          this.updateAimVisuals();
        }
      }

      if (this.isStriking) {
        this.strikeAnimOffset -= dt * 5.6;
        if (this.strikeAnimOffset <= 0.005) {
          this.strikeAnimOffset = 0;
          this.isStriking = false;
          this.executePendingShot();
        } else {
          this.updateAimVisuals();
        }
      }

      if (this.followThroughTimer > 0) {
        this.followThroughTimer = Math.max(0, this.followThroughTimer - dt);
        this.updateAimVisuals();
      }

      if (this.isSimulating) {
        const stillMoving = stepPhysics(
          this.balls,
          dt,
          this.currentTable,
          this.tracker,
          {
            onBallCollision: (imp, cx, cz) => {
              audioEngine.playBallCollision(imp);
              if (imp > 0.25) {
                this.spawnImpactRipple(cx, cz, 0xfef08a);
              }
            },
            onCushionHit: (spd) => audioEngine.playCushionHit(spd),
            onPocketDrop: (_ballId, pocketId) => {
              audioEngine.playPocketDrop();
              const p = POCKETS[pocketId];
              if (p) this.spawnImpactRipple(p.x, p.z, 0x10b981);
            },
          },
        );
        this.syncBallMeshes(dt);

        if (!stillMoving) {
          this.isSimulating = false;
          const snapshots = exportBallSnapshots(this.balls);
          this.callbacks.onTurnSettled?.(this.balls, { ...this.tracker }, snapshots);
          this.updateAimVisuals();
        }
      }

      // Animate collision ripples
      for (let i = this.impactRipples.length - 1; i >= 0; i--) {
        const r = this.impactRipples[i];
        r.age += dt;
        if (r.age >= r.maxAge) {
          this.scene.remove(r.mesh);
          (r.mesh.material as THREE.Material).dispose();
          this.impactRipples.splice(i, 1);
        } else {
          const t = r.age / r.maxAge;
          const s = 1 + t * 2.2;
          r.mesh.scale.set(s, 1, s);
          (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - t);
        }
      }

      if (!this.isSimulating && this.canControl && this.playableGroup !== null) {
        const pulse = 0.56 + Math.sin(performance.now() * 0.005) * 0.22;
        this.ballTargetRings.forEach((tRing) => {
          if (tRing.visible) {
            (tRing.material as THREE.MeshBasicMaterial).opacity = pulse;
          }
        });
      }

      this.updateCamera(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('dblclick', this.onDoubleClick);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerCancel);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    dom.removeEventListener('webglcontextlost', this.onContextLost);

    for (const r of this.impactRipples) {
      this.scene.remove(r.mesh);
      (r.mesh.material as THREE.Material).dispose();
    }
    this.impactRipples = [];

    this.controls.dispose();
    this.disposableGeometries.forEach((g) => g.dispose());
    this.disposableMaterials.forEach((m) => m.dispose());
    this.disposableTextures.forEach((t) => t.dispose());
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
