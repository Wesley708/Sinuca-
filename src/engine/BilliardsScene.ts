import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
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
  findNearestPocketId,
  getPocketBallRestPosition,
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
  createBallRoughnessTexture,
  createBallShadowTexture,
  createBallTexture,
  createCueButtTexture,
  createCueShaftTexture,
  createCueWrapTexture,
  createFeltTexture,
  createParticleGlowTexture,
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

interface BurstParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  g: number;
  b: number;
  age: number;
  maxAge: number;
  active: boolean;
}

const MAX_BURST_PARTICLES = 72;
const DUST_COUNT = 85;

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
  private composer: EffectComposer | null = null;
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

  private feltMaterial: THREE.MeshPhysicalMaterial | null = null;
  private cushionFeltMaterial: THREE.MeshPhysicalMaterial | null = null;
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
  private ghostCenterDot!: THREE.Mesh;
  private pocketTargetRing!: THREE.Mesh;
  private placementRing!: THREE.Mesh;
  private powerRing!: THREE.Mesh;
  private impactRipples: ImpactRipple[] = [];
  private rippleGeo!: THREE.RingGeometry;
  private dustPoints: THREE.Points | null = null;
  private dustSpeeds: Float32Array | null = null;
  private burstPoints: THREE.Points | null = null;
  private burstParticles: BurstParticle[] = [];
  private burstCursor = 0;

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
  private playableGroup: BallGroup = null;
  private eightBallLegal = false;
  private cameraPreset: CameraPreset = 'dynamic';
  private aimZoom = 1.0;
  private userOrbiting = false;

  // Direct cue & table interaction state
  private isPullingCue = false;
  private isDraggingAim = false;
  private dragLock: 'none' | 'aim' | 'pull' = 'none';
  private isHoveringCue = false;
  private precisionAim = false;
  private lastAimHitsLegalBall = false;
  private isSpaceCharging = false;
  private spaceChargeDir = 1;
  private pointerDownPos = { x: 0, y: 0 };
  private pullOriginY = 0;
  private startedOnCueStick = false;
  private lastPointerX = 0;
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
    this.renderer.toneMappingExposure = 0.88;
    const pixelRatio = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);
    this.renderer.setPixelRatio(pixelRatio);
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
    this.scene.fog = new THREE.FogExp2(initialTable.ambientColor, 0.032);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.42;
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
    this.buildAtmosphereParticles();
    this.initBalls();

    if (!this.isSoftwareGl) {
      const composer = new EffectComposer(this.renderer);
      composer.setPixelRatio(pixelRatio);
      composer.setSize(width, height);
      composer.addPass(new RenderPass(this.scene, this.camera));
      const bloom = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.14,
        0.25,
        1.38,
      );
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      this.composer = composer;
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  private setupLighting() {
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0e131b, 0.34);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.1);
    keyLight.position.set(0.32, 3.3, 0.42);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 0.8;
    keyLight.shadow.camera.far = 6.5;
    keyLight.shadow.camera.left = -1.65;
    keyLight.shadow.camera.right = 1.65;
    keyLight.shadow.camera.top = 1.05;
    keyLight.shadow.camera.bottom = -1.05;
    keyLight.shadow.radius = 3.2;
    keyLight.shadow.bias = -0.0003;
    keyLight.shadow.normalBias = 0.014;
    this.scene.add(keyLight);

    // Focused overhead pool table spotlight cone for crisp table center drama
    const tablePoolSpot = new THREE.SpotLight(0xfff1d6, 1.35, 5.2, Math.PI * 0.36, 0.65, 1.2);
    tablePoolSpot.position.set(0, 2.35, 0);
    tablePoolSpot.target.position.set(0, 0, 0);
    this.scene.add(tablePoolSpot);
    this.scene.add(tablePoolSpot.target);

    const overheadFill = new THREE.PointLight(0xfff3db, 0.35, 4.8, 1.4);
    overheadFill.position.set(0, 1.45, 0);
    this.scene.add(overheadFill);

    // Warm bar-lounge amber rim + cool midnight slate rim for rich warm/cool metallic & ball contrast
    const warmBarLight = new THREE.PointLight(0xffa84c, 0.68, 9.5, 1.5);
    warmBarLight.position.set(4.1, 1.25, -2.9);
    this.scene.add(warmBarLight);

    const coolLoungeLight = new THREE.PointLight(0x60a5fa, 0.42, 9.0, 1.5);
    coolLoungeLight.position.set(-4.1, 1.15, 2.8);
    this.scene.add(coolLoungeLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.3);
    rimLight.position.set(-2.5, 1.8, -2.0);
    this.scene.add(rimLight);

    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xfff5e0, 1.25, 1.95, 0.58);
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

    const beamGeo = this.trackGeo(new THREE.PlaneGeometry(1, 0.0064));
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
        opacity: 0.94,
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
        opacity: 0.78,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    this.deflectBeam = new THREE.Mesh(beamGeo, deflectMat);
    this.aimGroup.add(this.deflectBeam);

    const ringGeo = this.trackGeo(new THREE.RingGeometry(BALL_RADIUS * 0.86, BALL_RADIUS * 1.08, 36));
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.ghostCircle = new THREE.Mesh(ringGeo, ringMat);
    this.aimGroup.add(this.ghostCircle);

    const dotGeo = this.trackGeo(new THREE.CircleGeometry(0.0052, 16));
    dotGeo.rotateX(-Math.PI / 2);
    const dotMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.ghostCenterDot = new THREE.Mesh(dotGeo, dotMat);
    this.aimGroup.add(this.ghostCenterDot);

    const ghostSphereGeo = this.trackGeo(new THREE.SphereGeometry(BALL_RADIUS, 24, 24));
    const ghostSphereMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.30,
        depthWrite: false,
      }),
    );
    this.ghostSphere = new THREE.Mesh(ghostSphereGeo, ghostSphereMat);
    this.aimGroup.add(this.ghostSphere);

    const pocketRingGeo = this.trackGeo(new THREE.RingGeometry(0.056, 0.072, 32));
    pocketRingGeo.rotateX(-Math.PI / 2);
    const pocketRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    this.pocketTargetRing = new THREE.Mesh(pocketRingGeo, pocketRingMat);
    this.pocketTargetRing.visible = false;
    this.aimGroup.add(this.pocketTargetRing);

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
    const ballGeo = this.trackGeo(new THREE.SphereGeometry(BALL_RADIUS, 64, 48));
    const ballRoughTex = this.trackTex(createBallRoughnessTexture(this.maxAnisotropy));
    const shadowTex = this.trackTex(createBallShadowTexture());
    const shadowGeo = this.trackGeo(new THREE.PlaneGeometry(BALL_RADIUS * 2.55, BALL_RADIUS * 2.55));
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.58,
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
          roughnessMap: ballRoughTex,
          roughness: 0.1,
          metalness: 0.0,
          clearcoat: 1.0,
          clearcoatRoughness: 0.025,
          ior: 1.58,
          specularIntensity: 1.0,
          specularColor: new THREE.Color(0xffffff),
          envMapIntensity: 1.15,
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

    this.applyInitialBallOrientations();
    this.syncBallMeshes(0);
    this.updateAimVisuals();
  }

  private applyInitialBallOrientations() {
    this.ballMeshes.forEach((mesh, id) => {
      if (id === 0) {
        mesh.rotation.set(0.32, 0.45, -0.18);
      } else {
        // Rotate medallion (+Z/-Z) slightly upward & toward the player (-X) with subtle hand-racked variation
        const yaw = -Math.PI * 0.5 + ((id * 37) % 11 - 5) * 0.075;
        const pitch = 0.42 + ((id * 19) % 7 - 3) * 0.055;
        const roll = ((id * 53) % 9 - 4) * 0.05;
        mesh.rotation.set(pitch, yaw, roll, 'YXZ');
      }
    });
  }

  private buildAtmosphereParticles() {
    const glowTex = this.trackTex(createParticleGlowTexture());

    // 1. Floating warm dust motes drifting softly in the overhead table light cone
    const dustPos = new Float32Array(DUST_COUNT * 3);
    const dustSpeeds = new Float32Array(DUST_COUNT);
    for (let i = 0; i < DUST_COUNT; i++) {
      dustPos[i * 3] = (Math.random() * 2 - 1) * (TABLE_HALF_L + 0.1);
      dustPos[i * 3 + 1] = 0.25 + Math.random() * 1.25;
      dustPos[i * 3 + 2] = (Math.random() * 2 - 1) * (TABLE_HALF_W + 0.1);
      dustSpeeds[i] = 0.018 + Math.random() * 0.032;
    }
    const dustGeo = this.trackGeo(new THREE.BufferGeometry());
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = this.trackMat(
      new THREE.PointsMaterial({
        size: 0.014,
        map: glowTex,
        color: 0xfef3c7,
        transparent: true,
        opacity: 0.18,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.dustSpeeds = dustSpeeds;
    this.scene.add(this.dustPoints);

    // 2. Pooled dynamic burst particles (chalk puffs, phenolic sparks, pocket shimmers)
    const burstPos = new Float32Array(MAX_BURST_PARTICLES * 3);
    const burstCol = new Float32Array(MAX_BURST_PARTICLES * 3);
    for (let i = 0; i < MAX_BURST_PARTICLES; i++) {
      burstPos[i * 3 + 1] = -10;
      this.burstParticles.push({
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        r: 0,
        g: 0,
        b: 0,
        age: 1,
        maxAge: 1,
        active: false,
      });
    }
    const burstGeo = this.trackGeo(new THREE.BufferGeometry());
    burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
    burstGeo.setAttribute('color', new THREE.BufferAttribute(burstCol, 3));
    const burstMat = this.trackMat(
      new THREE.PointsMaterial({
        size: 0.028,
        map: glowTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.burstPoints = new THREE.Points(burstGeo, burstMat);
    this.burstPoints.frustumCulled = false;
    this.scene.add(this.burstPoints);
  }

  private spawnBurstParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    r: number,
    g: number,
    b: number,
    speed = 0.45,
    maxAge = 0.42,
    upBias = 0.35,
  ) {
    for (let i = 0; i < count; i++) {
      const p = this.burstParticles[this.burstCursor];
      this.burstCursor = (this.burstCursor + 1) % MAX_BURST_PARTICLES;
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      p.x = x + (Math.random() - 0.5) * 0.015;
      p.y = y + Math.random() * 0.012;
      p.z = z + (Math.random() - 0.5) * 0.015;
      p.vx = Math.cos(a) * spd;
      p.vy = upBias * (0.4 + Math.random() * 0.8);
      p.vz = Math.sin(a) * spd;
      p.r = r;
      p.g = g;
      p.b = b;
      p.age = 0;
      p.maxAge = maxAge * (0.75 + Math.random() * 0.5);
      p.active = true;
    }
  }

  private updateParticles(dt: number) {
    if (this.dustPoints && this.dustSpeeds) {
      const posAttr = this.dustPoints.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const t = performance.now() * 0.0007;
      for (let i = 0; i < DUST_COUNT; i++) {
        const i3 = i * 3;
        arr[i3] += Math.sin(t + i) * 0.012 * dt;
        arr[i3 + 1] += this.dustSpeeds[i] * dt;
        arr[i3 + 2] += Math.cos(t * 0.8 + i * 1.3) * 0.01 * dt;
        if (arr[i3 + 1] > 1.5) {
          arr[i3 + 1] = 0.25;
        }
      }
      posAttr.needsUpdate = true;
    }

    if (this.burstPoints) {
      const posAttr = this.burstPoints.geometry.attributes.position as THREE.BufferAttribute;
      const colAttr = this.burstPoints.geometry.attributes.color as THREE.BufferAttribute;
      const pArr = posAttr.array as Float32Array;
      const cArr = colAttr.array as Float32Array;
      let anyUpdated = false;

      for (let i = 0; i < MAX_BURST_PARTICLES; i++) {
        const p = this.burstParticles[i];
        if (!p.active) continue;
        anyUpdated = true;
        p.age += dt;
        const i3 = i * 3;
        if (p.age >= p.maxAge) {
          p.active = false;
          pArr[i3 + 1] = -10;
          cArr[i3] = 0;
          cArr[i3 + 1] = 0;
          cArr[i3 + 2] = 0;
        } else {
          const drag = Math.exp(-3.2 * dt);
          p.vx *= drag;
          p.vz *= drag;
          p.vy = p.vy * drag - 0.55 * dt;
          p.x += p.vx * dt;
          p.y = Math.max(0.004, p.y + p.vy * dt);
          p.z += p.vz * dt;
          const fade = 1 - p.age / p.maxAge;
          const fadeSq = fade * fade;
          pArr[i3] = p.x;
          pArr[i3 + 1] = p.y;
          pArr[i3 + 2] = p.z;
          cArr[i3] = p.r * fadeSq;
          cArr[i3 + 1] = p.g * fadeSq;
          cArr[i3 + 2] = p.b * fadeSq;
        }
      }

      if (anyUpdated) {
        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
      }
    }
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
      mesh.visible = true;
    });
    this.applyInitialBallOrientations();
    this.ballShadowMeshes.forEach((s) => {
      s.visible = true;
    });
    this.syncBallMeshes(0);
    this.updateAimVisuals();
  }

  public applySnapshots(snapshots: BallSnapshot[]) {
    const pocketCounts = new Map<number, number>();
    for (const snap of snapshots) {
      const b = this.balls.find((item) => item.id === snap.id);
      if (!b) continue;
      b.potted = snap.potted;
      b.vx = 0;
      b.vy = 0;
      b.vz = 0;
      b.wx = 0;
      b.wy = 0;
      b.wz = 0;
      if (snap.potted) {
        const pId = findNearestPocketId(snap.x, snap.z);
        const slot = pocketCounts.get(pId) ?? 0;
        pocketCounts.set(pId, slot + 1);
        const rest = getPocketBallRestPosition(pId, slot);
        b.targetPocketId = pId;
        b.pocketSlot = slot;
        b.x = rest.x;
        b.y = rest.y;
        b.z = rest.z;
        b.pocketProgress = 1;
      } else {
        b.targetPocketId = null;
        b.pocketSlot = 0;
        b.x = snap.x;
        b.y = BALL_RADIUS;
        b.z = snap.z;
        b.pocketProgress = 0;
      }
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
      this.feltMaterial.sheenColor.set(table.feltHighlight);
      this.feltMaterial.needsUpdate = true;
    }
    if (this.cushionFeltMaterial) {
      this.cushionFeltMaterial.color.set(table.feltColor);
      this.cushionFeltMaterial.sheenColor.set(table.feltHighlight);
    }
    if (this.railMaterial) {
      const nextWood = this.trackTex(
        createWoodTexture(table.railColor, this.maxAnisotropy),
      );
      this.railMaterial.map = nextWood;
      this.railMaterial.bumpMap = nextWood;
      this.railMaterial.needsUpdate = true;
    }
    if (this.pocketMetalMaterial) {
      this.pocketMetalMaterial.color.set(table.pocketMetalColor);
    }
    this.scene.background = new THREE.Color(table.ambientColor);
    this.scene.fog = new THREE.FogExp2(table.ambientColor, 0.032);
  }

  public setCameraPreset(preset: CameraPreset) {
    this.cameraPreset = preset;
    this.userOrbiting = false;
    this.controls.enabled = preset === 'free';
  }

  public setPrecisionAim(enabled: boolean) {
    this.precisionAim = enabled;
  }

  public nudgeAim(deltaRad: number) {
    if (!this.canControl || this.isSimulating || this.isStriking) return;
    this.aimAngle += deltaRad;
    this.updateAimVisuals();
    this.callbacks.onAimChanged?.(this.aimAngle);
  }

  public setManualPullPower(power: number, active: boolean) {
    if (!this.canControl || this.isSimulating || this.isStriking) return;
    this.isPullingCue = active;
    this.pullPower = Math.max(0, Math.min(1, power));
    this.updateAimVisuals();
    this.callbacks.onPullPowerChange?.(this.pullPower, active);
  }

  public releaseManualPull() {
    if (!this.isPullingCue) return;
    const powerToShoot = this.pullPower;
    this.isPullingCue = false;
    this.isSpaceCharging = false;
    if (powerToShoot >= 0.1 && this.canControl && !this.isSimulating && !this.isStriking) {
      this.shoot(this.aimAngle, powerToShoot, this.spinX, this.spinY, this.currentCue);
      this.ballInHand = false;
    } else {
      this.pullPower = 0;
      this.updateAimVisuals();
      this.callbacks.onPullPowerChange?.(0, false);
    }
  }

  public cancelPull() {
    this.isPullingCue = false;
    this.isSpaceCharging = false;
    this.pullPower = 0;
    this.updateAimVisuals();
    this.callbacks.onPullPowerChange?.(0, false);
  }

  public setTurnState(canControl: boolean, ballInHand: boolean, _behindHeadstringOnly = false) {
    this.canControl = canControl;
    this.ballInHand = ballInHand;
    this.placementRing.visible = false;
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
    cue.targetPocketId = null;
    cue.pocketSlot = 0;
    cue.x = x;
    cue.z = z;
    cue.y = BALL_RADIUS;
    cue.vx = 0;
    cue.vy = 0;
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
    audioEngine.playCueStrike(power, Math.hypot(spinX, spinY));

    // Subtle chalk dust puff at cue impact point
    const chalkCount = Math.round(6 + power * 8);
    this.spawnBurstParticles(
      cueBall.x - Math.cos(angle) * BALL_RADIUS * 0.85,
      BALL_RADIUS + 0.004,
      cueBall.z - Math.sin(angle) * BALL_RADIUS * 0.85,
      chalkCount,
      0.58,
      0.82,
      1.0,
      0.24 + power * 0.25,
      0.48,
      0.28,
    );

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
      if (this.pullPower < 0.1) {
        pMat.color.setHex(0x64748b);
      } else {
        pMat.color.setHSL(0.14 - this.pullPower * 0.13, 0.88, 0.55);
      }
    } else {
      this.powerRing.visible = false;
    }

    this.placementRing.visible = false;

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
    this.ghostCenterDot.position.set(pred.cueEndX, 0.0044, pred.cueEndZ);
    this.ghostSphere.position.set(pred.cueEndX, BALL_RADIUS, pred.cueEndZ);

    const aimBeamMat = this.aimBeam.material as THREE.MeshBasicMaterial;
    const ghostRingMat = this.ghostCircle.material as THREE.MeshBasicMaterial;
    const ghostDotMat = this.ghostCenterDot.material as THREE.MeshBasicMaterial;
    const ghostSphereMat = this.ghostSphere.material as THREE.MeshBasicMaterial;
    const targetBeamMat = this.targetBeam.material as THREE.MeshBasicMaterial;
    const deflectBeamMat = this.deflectBeam.material as THREE.MeshBasicMaterial;

    if (pred.hitBallId !== null) {
      const legal = this.isTargetBallLegal(pred.hitBallId);
      this.lastAimHitsLegalBall = legal;
      const willPot = legal && pred.willPotPocketId !== null;
      const accentHex = legal ? 0x10b981 : 0xef4444;

      aimBeamMat.color.setHex(0xffffff);
      ghostRingMat.color.setHex(accentHex);
      ghostDotMat.color.setHex(accentHex);
      ghostSphereMat.color.setHex(accentHex);
      targetBeamMat.color.setHex(!legal ? 0xef4444 : willPot ? 0x10b981 : 0xfacc15);
      deflectBeamMat.color.setHex(pred.cueScratchRisk ? 0xf97316 : 0x38bdf8);

      if (willPot && pred.willPotPocketId !== null) {
        const pk = POCKETS[pred.willPotPocketId];
        if (pk) {
          this.pocketTargetRing.visible = true;
          this.pocketTargetRing.position.set(pk.x, 0.0026, pk.z);
          const s = pk.isCorner ? 1.04 : 0.9;
          this.pocketTargetRing.scale.set(s, 1, s);
        }
      } else {
        this.pocketTargetRing.visible = false;
      }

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
      this.lastAimHitsLegalBall = false;
      this.pocketTargetRing.visible = false;
      aimBeamMat.color.setHex(pred.cueScratchRisk ? 0xf97316 : 0xffffff);
      ghostRingMat.color.setHex(pred.cueScratchRisk ? 0xf97316 : 0xffffff);
      ghostDotMat.color.setHex(pred.cueScratchRisk ? 0xf97316 : 0xffffff);
      ghostSphereMat.color.setHex(pred.cueScratchRisk ? 0xf97316 : 0xffffff);
      this.targetBeam.visible = false;
      this.deflectBeam.visible = false;
    }
  }

  private updateCamera(dt: number) {
    if (this.chandelierGroup) {
      this.chandelierGroup.visible =
        this.cameraPreset !== 'overhead' &&
        !this.isSimulating &&
        this.camera.position.y < 1.5;
    }
    if (this.ceilingGroup) {
      this.ceilingGroup.visible =
        this.cameraPreset !== 'overhead' && this.camera.position.y < 2.75;
    }

    if (this.cameraPreset === 'free' || this.userOrbiting) {
      this.controls.update();
      return;
    }

    const cue = this.balls.find((b) => b.id === 0);
    const vTan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const hTan = vTan * Math.max(0.55, this.camera.aspect);

    if (this.cameraPreset === 'overhead') {
      const reqY = Math.max((TABLE_HALF_W + 0.18) / vTan, (TABLE_HALF_L + 0.18) / hTan);
      _targetCamPos.set(0, Math.max(2.1, reqY * this.aimZoom), 0.001);
      _targetLookAt.set(0, 0, 0);
    } else if (this.isSimulating) {
      // Frame the ENTIRE table closely (all 4 rails and all 6 pockets) without wasted background
      const minX = -TABLE_HALF_L - 0.12;
      const maxX = TABLE_HALF_L + 0.12;
      const minZ = -TABLE_HALF_W - 0.12;
      const maxZ = TABLE_HALF_W + 0.12;

      const centerX = 0;
      const centerZ = 0;
      _followFocus.set(centerX, 0.02, centerZ);
      _targetLookAt.copy(_followFocus);

      const hx = Math.cos(this.shotViewAngle);
      const hz = Math.sin(this.shotViewAngle);
      const pitch = 0.86; // ~49 deg elevated close arena view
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

      // Fill ~94% of viewport with the full table so nothing is missed and everything is close
      const margin = 0.94;
      let reqDist = 2.05;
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
      reqDist = THREE.MathUtils.clamp(reqDist, 2.05, 5.2);

      _targetCamPos.set(
        centerX - hx * (reqDist * cosP),
        reqDist * sinP,
        centerZ - hz * (reqDist * cosP),
      );
    } else if (!cue || cue.potted) {
      _targetCamPos.set(0, 1.85, 2.0);
      _targetLookAt.set(0, 0, 0);
    } else {
      const dirX = Math.cos(this.aimAngle);
      const dirZ = Math.sin(this.aimAngle);
      const nearRailDist = Math.min(
        TABLE_HALF_L - Math.abs(cue.x),
        TABLE_HALF_W - Math.abs(cue.z),
      );
      const nearRailLift = nearRailDist < 0.28 ? (1 - nearRailDist / 0.28) * 0.34 : 0;
      const aimingTowardNearRail =
        (Math.abs(cue.x) > TABLE_HALF_L - 0.34 && Math.sign(cue.x) === Math.sign(dirX) && Math.abs(dirX) > 0.35) ||
        (Math.abs(cue.z) > TABLE_HALF_W - 0.34 && Math.sign(cue.z) === Math.sign(dirZ) && Math.abs(dirZ) > 0.35);
      const tightRailLift = aimingTowardNearRail ? 0.14 : 0;

      const aspectBoost = 1 + Math.max(0, 1.45 / Math.max(0.65, this.camera.aspect) - 1) * 0.5;
      const dist = 1.56 * this.aimZoom * aspectBoost;
      const height = (1.18 + nearRailLift + tightRailLift) * this.aimZoom * aspectBoost;

      _targetCamPos.set(
        cue.x - dirX * dist,
        height,
        cue.z - dirZ * dist,
      );

      // Keep lookAt anchored cleanly inside the table while focusing closer on the shot line
      const rawLookX = (cue.x + dirX * 0.56) * 0.72;
      const rawLookZ = (cue.z + dirZ * 0.56) * 0.72;
      _targetLookAt.set(
        THREE.MathUtils.clamp(rawLookX, -TABLE_HALF_L * 0.78, TABLE_HALF_L * 0.78),
        0.02,
        THREE.MathUtils.clamp(rawLookZ, -TABLE_HALF_W * 0.78, TABLE_HALF_W * 0.78),
      );
    }

    const lambda = this.isSoftwareGl ? 100 : this.isSimulating ? 6.2 : 9.2;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetCamPos.x, lambda, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetCamPos.y, lambda, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetCamPos.z, lambda, dt);

    this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _targetLookAt.x, lambda, dt);
    this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _targetLookAt.y, lambda, dt);
    this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _targetLookAt.z, lambda, dt);
    this.camera.lookAt(this.controls.target);
  }


  private getClickedBallCenter(clientX: number, clientY: number): { x: number; z: number } | null {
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
    if (activeMeshes.length === 0) return null;
    const ballHits = this.raycaster.intersectObjects(activeMeshes, false);
    if (ballHits.length > 0) {
      const hitMesh = ballHits[0].object;
      for (const b of this.balls) {
        if (this.ballMeshes.get(b.id) === hitMesh) {
          return { x: b.x, z: b.z };
        }
      }
    }
    return null;
  }

  private getAimTargetPoint(clientX: number, clientY: number): { x: number; z: number } | null {
    const clickedBall = this.getClickedBallCenter(clientX, clientY);
    if (clickedBall) return clickedBall;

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

  private onPointerDown = (e: PointerEvent) => {
    audioEngine.unlock();
    if (!this.canControl || this.isSimulating || this.isStriking) return;
    const onCueStick = this.isPointerOnCueStick(e.clientX, e.clientY);
    if (this.cameraPreset === 'free' && e.button !== 2 && !onCueStick) return;

    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.pullOriginY = e.clientY;
    this.lastPointerX = e.clientX;
    this.dragLock = 'none';

    this.startedOnCueStick = onCueStick || e.button === 2;
    this.isDraggingAim = true;

    if (this.startedOnCueStick) {
      this.dragLock = 'pull';
      this.isPullingCue = true;
      this.pullPower = 0;
      this.controls.enabled = false;
      this.renderer.domElement.style.cursor = 'grabbing';
      this.updateAimVisuals();
      this.callbacks.onPullPowerChange?.(0, true);
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.isDraggingAim && this.canControl && !this.isSimulating) {
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;

      if (this.dragLock === 'none') {
        const totalDx = e.clientX - this.pointerDownPos.x;
        const totalDy = e.clientY - this.pointerDownPos.y;
        const totalDist = Math.hypot(totalDx, totalDy);
        if (totalDist < 8) {
          return;
        }
        if (totalDy > 8 && totalDy > Math.abs(totalDx) * 1.15) {
          this.dragLock = 'pull';
          this.isPullingCue = true;
          this.pullOriginY = this.pointerDownPos.y;
          this.controls.enabled = false;
          this.renderer.domElement.style.cursor = 'grabbing';
        } else {
          this.dragLock = 'aim';
        }
      }

      if (this.dragLock === 'aim') {
        if (dx !== 0) {
          const fineMode = e.shiftKey || this.precisionAim;
          const assistMult = this.lastAimHitsLegalBall ? 0.38 : 1.0;
          const sensitivity = fineMode ? 0.00055 : 0.0028 * assistMult;
          this.aimAngle += dx * sensitivity;

          const now = performance.now();
          if (now - this.lastAimBroadcast > 45) {
            this.lastAimBroadcast = now;
            this.callbacks.onAimChanged?.(this.aimAngle);
          }
        }
      } else if (this.dragLock === 'pull') {
        const deadzone = this.startedOnCueStick ? 0 : 8;
        const effectivePull = Math.max(0, e.clientY - this.pullOriginY - deadzone);
        const linear = Math.max(0, Math.min(1, effectivePull / 180));
        this.pullPower = linear > 0 ? Math.pow(linear, 1.12) : 0;
        this.callbacks.onPullPowerChange?.(this.pullPower, true);
      }

      this.updateAimVisuals();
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

  private aimAtWorldPoint(target: { x: number; z: number } | null) {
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

  private aimAtScreenPoint(clientX: number, clientY: number) {
    this.aimAtWorldPoint(this.getAimTargetPoint(clientX, clientY));
  }

  private onPointerUp = (e: PointerEvent) => {
    const moveDist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y,
    );

    if (this.isPullingCue || this.dragLock === 'pull') {
      const powerToShoot = this.pullPower;
      this.isPullingCue = false;
      this.isDraggingAim = false;
      this.dragLock = 'none';
      this.startedOnCueStick = false;
      if (this.cameraPreset === 'free') {
        this.controls.enabled = true;
      }
      this.renderer.domElement.style.cursor = this.isHoveringCue ? 'grab' : 'default';

      if (powerToShoot >= 0.1 && this.canControl && !this.isSimulating && !this.isStriking) {
        this.shoot(this.aimAngle, powerToShoot, this.spinX, this.spinY, this.currentCue);
        this.ballInHand = false;
      } else {
        this.pullPower = 0;
        this.updateAimVisuals();
        this.callbacks.onPullPowerChange?.(0, false);
        this.callbacks.onAimChanged?.(this.aimAngle);
      }
      return;
    }

    if (
      e.button === 0 &&
      moveDist < 5 &&
      this.canControl &&
      !this.isSimulating &&
      !this.isStriking &&
      !this.isPointerOnCueStick(e.clientX, e.clientY)
    ) {
      // Single click snaps aim ONLY when clicking directly on an object ball
      const clickedBall = this.getClickedBallCenter(e.clientX, e.clientY);
      if (clickedBall) {
        this.aimAtWorldPoint(clickedBall);
      }
    } else if (this.isDraggingAim && this.dragLock === 'aim') {
      this.callbacks.onAimChanged?.(this.aimAngle);
    }

    this.isDraggingAim = false;
    this.dragLock = 'none';
    this.startedOnCueStick = false;
    this.renderer.domElement.style.cursor = this.isHoveringCue ? 'grab' : 'default';
  };

  private onPointerCancel = () => {
    this.isPullingCue = false;
    this.isSpaceCharging = false;
    this.isDraggingAim = false;
    this.dragLock = 'none';
    this.startedOnCueStick = false;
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
      this.aimAngle += Math.sign(e.deltaY) * 0.0012;
      this.updateAimVisuals();
      this.callbacks.onAimChanged?.(this.aimAngle);
    } else {
      this.aimZoom = THREE.MathUtils.clamp(this.aimZoom + e.deltaY * 0.0007, 0.72, 1.8);
    }
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 'Escape') {
      this.cancelPull();
      return;
    }
    if (e.code === 'Space' && !e.repeat && this.canControl && !this.isSimulating && !this.isStriking) {
      e.preventDefault();
      this.isSpaceCharging = true;
      this.isPullingCue = true;
      this.spaceChargeDir = 1;
      this.pullPower = 0.04;
      this.updateAimVisuals();
      this.callbacks.onPullPowerChange?.(this.pullPower, true);
      return;
    }
    this.keysDown.add(e.key);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysDown.delete(e.key);
    if (e.code === 'Space' && this.isSpaceCharging) {
      this.isSpaceCharging = false;
      this.releaseManualPull();
    }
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
    this.composer?.setSize(width, height);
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

      // Keyboard aim rotation (ArrowLeft/ArrowRight or A/D or Q/E; Shift or Mira Fina = ultra-fine)
      if (this.canControl && !this.isSimulating && !this.isStriking) {
        const left =
          this.keysDown.has('ArrowLeft') ||
          this.keysDown.has('a') ||
          this.keysDown.has('A') ||
          this.keysDown.has('q') ||
          this.keysDown.has('Q');
        const right =
          this.keysDown.has('ArrowRight') ||
          this.keysDown.has('d') ||
          this.keysDown.has('D') ||
          this.keysDown.has('e') ||
          this.keysDown.has('E');
        if (left !== right) {
          const fine = this.keysDown.has('Shift') || this.precisionAim;
          const speed = fine ? 0.08 : 0.45 * (this.lastAimHitsLegalBall ? 0.45 : 1.0);
          this.aimAngle += (right ? 1 : -1) * speed * dt;
          this.updateAimVisuals();
          const now = performance.now();
          if (now - this.lastAimBroadcast > 60) {
            this.lastAimBroadcast = now;
            this.callbacks.onAimChanged?.(this.aimAngle);
          }
        }

        if (this.isSpaceCharging) {
          this.pullPower += this.spaceChargeDir * dt * 0.78;
          if (this.pullPower >= 1) {
            this.pullPower = 1;
            this.spaceChargeDir = -1;
          } else if (this.pullPower <= 0.08) {
            this.pullPower = 0.08;
            this.spaceChargeDir = 1;
          }
          this.updateAimVisuals();
          this.callbacks.onPullPowerChange?.(this.pullPower, true);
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
              audioEngine.playBallCollision(imp, cx);
              if (imp > 0.25) {
                this.spawnImpactRipple(cx, cz, 0xfef08a);
              }
              if (imp > 0.42) {
                this.spawnBurstParticles(
                  cx,
                  BALL_RADIUS,
                  cz,
                  Math.min(10, Math.round(imp * 2.5)),
                  1.0,
                  0.88,
                  0.45,
                  0.48,
                  0.34,
                  0.42,
                );
              }
            },
            onCushionHit: (spd, cx) => audioEngine.playCushionHit(spd, cx),
            onPocketDrop: (ballId, pocketId) => {
              const p = POCKETS[pocketId];
              audioEngine.playPocketDrop(ballId, p ? p.x : 0);
              if (p) {
                this.spawnImpactRipple(p.x, p.z, 0x10b981);
                this.spawnBurstParticles(
                  p.x,
                  0.015,
                  p.z,
                  12,
                  ballId === 8 ? 1.0 : 0.22,
                  ballId === 8 ? 0.84 : 0.95,
                  ballId === 8 ? 0.35 : 0.62,
                  0.42,
                  0.58,
                  0.55,
                );
              }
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

      this.updateParticles(dt);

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

      if (this.pocketTargetRing.visible) {
        const pMat = this.pocketTargetRing.material as THREE.MeshBasicMaterial;
        pMat.opacity = 0.68 + Math.sin(performance.now() * 0.008) * 0.26;
      }

      this.updateCamera(dt);
      if (this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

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
    this.composer?.dispose();
    this.disposableGeometries.forEach((g) => g.dispose());
    this.disposableMaterials.forEach((m) => m.dispose());
    this.disposableTextures.forEach((t) => t.dispose());
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
