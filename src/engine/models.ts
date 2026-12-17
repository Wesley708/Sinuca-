import * as THREE from 'three';
import type { CueSpec, RoomThemeId, TableSpec } from '../types/game';
import { BALL_RADIUS, POCKETS, TABLE_HALF_L, TABLE_HALF_W } from './physics';
import {
  createBotecoMatTexture,
  createBotecoMenuTexture,
  createBotecoPosterTexture,
  createBotecoScoreboardTexture,
  createBotecoSignTexture,
  createBotecoTileTexture,
  createBrownLeatherTexture,
  createChochinTexture,
  createClubPosterTexture,
  createContactShadowTexture,
  createCueButtTexture,
  createCueShaftTexture,
  createCueWrapTexture,
  createDartboardTexture,
  createExposedBrickTexture,
  createFeltBumpTexture,
  createFeltTexture,
  createHardwoodFloorTexture,
  createHydraulicTileFloorTexture,
  createIrishPubPosterTexture,
  createIrishPubRugTexture,
  createIzakayaFloorTexture,
  createIzakayaPosterTexture,
  createIzakayaScoreboardTexture,
  createIzakayaSignTexture,
  createIzakayaTatamiTexture,
  createLeatherTexture,
  createMossPlasterTexture,
  createNameplateTexture,
  createNeonArcadeScreenTexture,
  createNeonBackbarTexture,
  createNeonCheckerFloorTexture,
  createNeonPosterTexture,
  createNeonRugTexture,
  createNeonScoreboardTexture,
  createNeonSignTexture,
  createNeonWallPanelTexture,
  createNorenTexture,
  createPocketAoTexture,
  createPocketNetTexture,
  createPubSignTexture,
  createRugTexture,
  createSaloonFloorTexture,
  createSaloonPosterTexture,
  createSaloonRugTexture,
  createSaloonScoreboardTexture,
  createSaloonSignTexture,
  createSaloonUpperWallTexture,
  createSaloonWallPlanksTexture,
  createScoreboardTexture,
  createShojiScreenTexture,
  createTiffanyShadeTexture,
  createTuftedLeatherTexture,
  createWidePlankFloorTexture,
  createWoodSlatsTexture,
  createWoodTexture,
} from './textures';
import { buildCulturalCenterpiece } from './culturalProps';

export interface ResourceTracker {
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  trackTex: <T extends THREE.Texture>(t: T) => T;
}

export interface TableModelRefs {
  group: THREE.Group;
  feltMaterial: THREE.MeshPhysicalMaterial;
  cushionFeltMaterial: THREE.MeshPhysicalMaterial;
  railMaterial: THREE.MeshPhysicalMaterial;
  pocketMetalMaterial: THREE.MeshStandardMaterial;
}

export interface CueModelRefs {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  shaftMat: THREE.MeshPhysicalMaterial;
  buttMat: THREE.MeshPhysicalMaterial;
  accentMat: THREE.MeshStandardMaterial;
  wrapMat: THREE.MeshStandardMaterial;
}

function createExtrudedXZShape(
  pts: [number, number][],
  depth: number,
  bevel = false,
  bevelSize = 0.004,
  bevelThickness = 0.004,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  pts.forEach(([x, z], idx) => {
    if (idx === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel,
    bevelSize: bevel ? bevelSize : 0,
    bevelThickness: bevel ? bevelThickness : 0,
    bevelSegments: bevel ? 2 : 1,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function addInstancedMeshes(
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

export function buildTableModel(
  table: TableSpec,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  res: ResourceTracker,
): TableModelRefs {
  const group = new THREE.Group();

  const feltTex = res.trackTex(
    createFeltTexture(table.feltColor, table.feltHighlight, maxAnisotropy),
  );
  const feltBumpTex = res.trackTex(createFeltBumpTexture(maxAnisotropy));
  const feltMaterial = res.trackMat(
    new THREE.MeshPhysicalMaterial({
      map: feltTex,
      bumpMap: feltBumpTex,
      bumpScale: 0.0014,
      roughness: 0.9,
      metalness: 0.0,
      sheen: 0.32,
      sheenRoughness: 0.8,
      sheenColor: new THREE.Color(table.feltHighlight),
    }),
  );

  const cushionFeltMaterial = res.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: table.feltColor,
      bumpMap: feltBumpTex,
      bumpScale: 0.001,
      roughness: 0.92,
      metalness: 0.0,
      sheen: 0.12,
      sheenRoughness: 0.88,
      sheenColor: new THREE.Color(table.feltHighlight),
    }),
  );

  const woodTex = res.trackTex(createWoodTexture(table.railColor, maxAnisotropy));
  const railMaterial = res.trackMat(
    new THREE.MeshPhysicalMaterial({
      map: woodTex,
      bumpMap: woodTex,
      bumpScale: 0.0016,
      roughness: 0.64,
      metalness: 0.02,
      clearcoat: 0.04,
      clearcoatRoughness: 0.65,
      envMapIntensity: 0.36,
    }),
  );

  const featherstripMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2e1d13,
      roughness: 0.78,
      metalness: 0.02,
    }),
  );

  const darkApronWoodMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      color: 0xd9d2ca,
      roughness: 0.68,
      metalness: 0.02,
      envMapIntensity: 0.3,
    }),
  );

  const pocketMetalMaterial = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: table.pocketMetalColor,
      roughness: 0.48,
      metalness: 0.72,
      envMapIntensity: 0.44,
    }),
  );

  const leatherTex = res.trackTex(createLeatherTexture(maxAnisotropy));
  const leatherMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      map: leatherTex,
      roughness: 0.72,
      metalness: 0.05,
    }),
  );

  const darkWellMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x090b0f,
      roughness: 0.94,
      metalness: 0.02,
    }),
  );

  // 1. Slate Bed with true circular pocket cutouts (top surface strictly at y = 0)
  const bedHalfL = TABLE_HALF_L + 0.092;
  const bedHalfW = TABLE_HALF_W + 0.092;
  const bedShape = new THREE.Shape();
  bedShape.moveTo(-bedHalfL, -bedHalfW);
  bedShape.lineTo(bedHalfL, -bedHalfW);
  bedShape.lineTo(bedHalfL, bedHalfW);
  bedShape.lineTo(-bedHalfL, bedHalfW);
  bedShape.closePath();

  for (const p of POCKETS) {
    const holeR = p.isCorner ? 0.062 : 0.054;
    const holePath = new THREE.Path();
    holePath.absarc(p.x, -p.z, holeR, 0, Math.PI * 2, true);
    bedShape.holes.push(holePath);
  }

  const bedGeo = res.trackGeo(
    new THREE.ExtrudeGeometry(bedShape, {
      depth: 0.044,
      bevelEnabled: false,
      curveSegments: 24,
    }),
  );
  bedGeo.rotateX(-Math.PI / 2);
  bedGeo.computeVertexNormals();

  // Preserve exact felt texture mapping (baulk line, center crest, spots)
  const bedPos = bedGeo.attributes.position;
  const bedUv = bedGeo.attributes.uv;
  const uvHalfL = TABLE_HALF_L + 0.065;
  const uvHalfW = TABLE_HALF_W + 0.065;
  for (let i = 0; i < bedPos.count; i++) {
    const px = bedPos.getX(i);
    const pz = bedPos.getZ(i);
    const u = THREE.MathUtils.clamp((px + uvHalfL) / (uvHalfL * 2), 0, 1);
    const v = THREE.MathUtils.clamp(1 - (pz + uvHalfW) / (uvHalfW * 2), 0, 1);
    bedUv.setXY(i, u, v);
  }
  bedUv.needsUpdate = true;

  const bedMesh = new THREE.Mesh(bedGeo, feltMaterial);
  bedMesh.position.y = -0.044;
  bedMesh.receiveShadow = true;
  group.add(bedMesh);

  // 2. Mitered K-66 Cushion Noses (with realistic pocket jaw bevels)
  const cushionH = 0.036;
  const cushionD = 0.028;
  const noseInset = 0.036; // chamfer along pocket mouths

  // 4 Long Cushion segments (left & right of side pockets)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const zInner = sz * TABLE_HALF_W;
      const zOuter = sz * (TABLE_HALF_W + cushionD);

      const xLeftInner = sx === -1 ? -TABLE_HALF_L + 0.068 : 0.072;
      const xRightInner = sx === -1 ? -0.072 : TABLE_HALF_L - 0.068;
      const xLeftOuter = sx === -1 ? -TABLE_HALF_L + 0.032 : 0.058;
      const xRightOuter = sx === -1 ? -0.058 : TABLE_HALF_L - 0.032;

      const pts: [number, number][] =
        sz < 0
          ? [
              [xLeftInner, zInner],
              [xRightInner, zInner],
              [xRightOuter, zOuter],
              [xLeftOuter, zOuter],
            ]
          : [
              [xLeftOuter, zOuter],
              [xRightOuter, zOuter],
              [xRightInner, zInner],
              [xLeftInner, zInner],
            ];

      const cGeo = res.trackGeo(createExtrudedXZShape(pts, cushionH, true, 0.003, 0.003));
      const cMesh = new THREE.Mesh(cGeo, cushionFeltMaterial);
      cMesh.position.y = 0.002;
      cMesh.castShadow = !isSoftwareGl;
      cMesh.receiveShadow = true;
      group.add(cMesh);
    }
  }

  // 2 Short Head/Foot Cushions
  for (const sx of [-1, 1]) {
    const xInner = sx * TABLE_HALF_L;
    const xOuter = sx * (TABLE_HALF_L + cushionD);
    const zMin = -TABLE_HALF_W + 0.068;
    const zMax = TABLE_HALF_W - 0.068;

    const pts: [number, number][] =
      sx < 0
        ? [
            [xOuter, zMin],
            [xInner, zMin + noseInset],
            [xInner, zMax - noseInset],
            [xOuter, zMax],
          ]
        : [
            [xInner, zMin + noseInset],
            [xOuter, zMin],
            [xOuter, zMax],
            [xInner, zMax - noseInset],
          ];

    const cGeo = res.trackGeo(createExtrudedXZShape(pts, cushionH, true, 0.003, 0.003));
    const cMesh = new THREE.Mesh(cGeo, cushionFeltMaterial);
    cMesh.position.y = 0.002;
    cMesh.castShadow = !isSoftwareGl;
    cMesh.receiveShadow = true;
    group.add(cMesh);
  }

  // 2b. Subtle AO contact shadow strip along all 6 cushion-to-felt seams
  const cushionAoMat = res.trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x05080b,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  const longAoGeo = res.trackGeo(new THREE.PlaneGeometry(TABLE_HALF_L - 0.17, 0.024));
  longAoGeo.rotateX(-Math.PI / 2);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const ao = new THREE.Mesh(longAoGeo, cushionAoMat);
      ao.position.set(sx * (TABLE_HALF_L * 0.5 + 0.008), 0.0012, sz * (TABLE_HALF_W - 0.01));
      group.add(ao);
    }
  }
  const shortAoGeo = res.trackGeo(new THREE.PlaneGeometry(0.024, TABLE_HALF_W * 2 - 0.18));
  shortAoGeo.rotateX(-Math.PI / 2);
  for (const sx of [-1, 1]) {
    const ao = new THREE.Mesh(shortAoGeo, cushionAoMat);
    ao.position.set(sx * (TABLE_HALF_L - 0.01), 0.0012, 0);
    group.add(ao);
  }

  // 3. Beveled Hardwood Top Rails (clean non-overlapping ends meeting sculpted metal bridge caps)
  const railH = 0.052;
  const railInnerOffset = cushionD - 0.002;
  const railOuterOffset = 0.145;

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const xStart = sx === -1 ? -TABLE_HALF_L + 0.058 : 0.060;
      const xEnd = sx === -1 ? -0.060 : TABLE_HALF_L - 0.058;
      const zIn = sz * (TABLE_HALF_W + railInnerOffset);
      const zOut = sz * (TABLE_HALF_W + railOuterOffset);

      const pts: [number, number][] =
        sz < 0
          ? [
              [xStart, zIn],
              [xEnd, zIn],
              [xEnd, zOut],
              [xStart, zOut],
            ]
          : [
              [xStart, zOut],
              [xEnd, zOut],
              [xEnd, zIn],
              [xStart, zIn],
            ];

      const rGeo = res.trackGeo(createExtrudedXZShape(pts, railH, true, 0.006, 0.006));
      const rMesh = new THREE.Mesh(rGeo, railMaterial);
      rMesh.position.y = -0.006;
      rMesh.castShadow = !isSoftwareGl;
      rMesh.receiveShadow = true;
      group.add(rMesh);

      // Subtle inlaid wood featherstrip line along inner rail edge
      const stripLen = Math.abs(xEnd - xStart) - 0.016;
      const stripGeo = res.trackGeo(new THREE.BoxGeometry(stripLen, 0.002, 0.005));
      const strip = new THREE.Mesh(stripGeo, featherstripMat);
      strip.position.set(
        (xStart + xEnd) * 0.5,
        railH - 0.0005,
        sz * (TABLE_HALF_W + railInnerOffset + 0.012),
      );
      group.add(strip);
    }
  }

  for (const sx of [-1, 1]) {
    const xIn = sx * (TABLE_HALF_L + railInnerOffset);
    const xOut = sx * (TABLE_HALF_L + railOuterOffset);
    const zMin = -TABLE_HALF_W + 0.058;
    const zMax = TABLE_HALF_W - 0.058;

    const pts: [number, number][] =
      sx < 0
        ? [
            [xOut, zMin],
            [xIn, zMin],
            [xIn, zMax],
            [xOut, zMax],
          ]
        : [
            [xIn, zMin],
            [xOut, zMin],
            [xOut, zMax],
            [xIn, zMax],
          ];

    const rGeo = res.trackGeo(createExtrudedXZShape(pts, railH, true, 0.006, 0.006));
    const rMesh = new THREE.Mesh(rGeo, railMaterial);
    rMesh.position.y = -0.006;
    rMesh.castShadow = !isSoftwareGl;
    rMesh.receiveShadow = true;
    group.add(rMesh);

    const stripGeo = res.trackGeo(new THREE.BoxGeometry(0.005, 0.002, zMax - zMin - 0.016));
    const strip = new THREE.Mesh(stripGeo, featherstripMat);
    strip.position.set(sx * (TABLE_HALF_L + railInnerOffset + 0.012), railH - 0.0005, 0);
    group.add(strip);
  }

  // 3b. Sculpted Cast-Metal Corner & Side Pocket Bridge Caps (curved neatly around pocket mouths)
  const wrapNear = (a: number, ref: number) => {
    let d = a - ref;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return ref + d;
  };

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const xEdge = sx * (TABLE_HALF_L - 0.058);
      const zEdge = sz * (TABLE_HALF_W - 0.058);
      const xRailIn = sx * (TABLE_HALF_L + railInnerOffset);
      const zRailIn = sz * (TABLE_HALF_W + railInnerOffset);
      const xOuter = sx * (TABLE_HALF_L + railOuterOffset);
      const zOuter = sz * (TABLE_HALF_W + railOuterOffset);

      const px = sx * (TABLE_HALF_L + 0.014);
      const pz = sz * (TABLE_HALF_W + 0.014);
      const diagAngle = Math.atan2(sz, sx);
      const capArcR = 0.074;

      const arcPts = (
        fromX: number,
        fromZ: number,
        toX: number,
        toZ: number,
      ): [number, number][] => {
        const a0 = wrapNear(Math.atan2(fromZ - pz, fromX - px), diagAngle);
        const a1 = wrapNear(Math.atan2(toZ - pz, toX - px), diagAngle);
        const pts: [number, number][] = [];
        const steps = 10;
        for (let i = 1; i < steps; i++) {
          const a = THREE.MathUtils.lerp(a0, a1, i / steps);
          pts.push([px + Math.cos(a) * capArcR, pz + Math.sin(a) * capArcR]);
        }
        return pts;
      };

      const cornerPts: [number, number][] =
        sx * sz > 0
          ? [
              [xEdge, zRailIn],
              [xEdge, zOuter],
              [xOuter, zOuter],
              [xOuter, zEdge],
              [xRailIn, zEdge],
              ...arcPts(xRailIn, zEdge, xEdge, zRailIn),
            ]
          : [
              [xRailIn, zEdge],
              [xOuter, zEdge],
              [xOuter, zOuter],
              [xEdge, zOuter],
              [xEdge, zRailIn],
              ...arcPts(xEdge, zRailIn, xRailIn, zEdge),
            ];

      const capGeo = res.trackGeo(createExtrudedXZShape(cornerPts, railH, true, 0.006, 0.006));
      const capMesh = new THREE.Mesh(capGeo, pocketMetalMaterial);
      capMesh.position.y = -0.006;
      capMesh.castShadow = !isSoftwareGl;
      capMesh.receiveShadow = true;
      group.add(capMesh);
    }
  }

  // Beveled side pocket metal bridge plates matching exact rail depth & curving around pocket mouth
  for (const sz of [-1, 1]) {
    const zIn = sz * (TABLE_HALF_W + railInnerOffset);
    const zOut = sz * (TABLE_HALF_W + railOuterOffset);
    const pz = sz * (TABLE_HALF_W + 0.028);
    const sideRefAngle = sz < 0 ? -Math.PI / 2 : Math.PI / 2;
    const sideArcR = 0.066;

    const sideArcPts = (fromX: number, toX: number): [number, number][] => {
      const a0 = wrapNear(Math.atan2(zIn - pz, fromX), sideRefAngle);
      const a1 = wrapNear(Math.atan2(zIn - pz, toX), sideRefAngle);
      const pts: [number, number][] = [];
      const steps = 10;
      for (let i = 1; i < steps; i++) {
        const a = THREE.MathUtils.lerp(a0, a1, i / steps);
        pts.push([Math.cos(a) * sideArcR, pz + Math.sin(a) * sideArcR]);
      }
      return pts;
    };

    const sidePts: [number, number][] =
      sz < 0
        ? [
            [-0.060, zIn],
            ...sideArcPts(-0.060, 0.060),
            [0.060, zIn],
            [0.060, zOut],
            [-0.060, zOut],
          ]
        : [
            [-0.060, zOut],
            [0.060, zOut],
            [0.060, zIn],
            ...sideArcPts(0.060, -0.060),
            [-0.060, zIn],
          ];
    const sidePlateGeo = res.trackGeo(createExtrudedXZShape(sidePts, railH, true, 0.006, 0.006));
    const sidePlate = new THREE.Mesh(sidePlateGeo, pocketMetalMaterial);
    sidePlate.position.y = -0.006;
    sidePlate.castShadow = !isSoftwareGl;
    sidePlate.receiveShadow = true;
    group.add(sidePlate);
  }

  // 4. Flush Inlaid Mother-of-Pearl Diamond Sights + Brass Bezels
  const diamondGeo = res.trackGeo(
    createExtrudedXZShape(
      [
        [-0.011, 0],
        [0, -0.0062],
        [0.011, 0],
        [0, 0.0062],
      ],
      0.0012,
      false,
    ),
  );
  const bezelGeo = res.trackGeo(
    createExtrudedXZShape(
      [
        [-0.0135, 0],
        [0, -0.008],
        [0.0135, 0],
        [0, 0.008],
      ],
      0.001,
      false,
    ),
  );
  const diamondMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf0e8d4,
      roughness: 0.55,
      metalness: 0.04,
      envMapIntensity: 0.35,
    }),
  );

  const diamondCoords: { x: number; z: number; rotY: number }[] = [];
  for (const sz of [-1, 1]) {
    for (const i of [-3, -2, -1, 1, 2, 3]) {
      diamondCoords.push({
        x: i * (TABLE_HALF_L / 4),
        z: sz * (TABLE_HALF_W + 0.086),
        rotY: 0,
      });
    }
  }
  for (const sx of [-1, 1]) {
    for (const i of [-1, 0, 1]) {
      diamondCoords.push({
        x: sx * (TABLE_HALF_L + 0.086),
        z: i * (TABLE_HALF_W / 2),
        rotY: Math.PI / 2,
      });
    }
  }

  const diamondInst = new THREE.InstancedMesh(diamondGeo, diamondMat, diamondCoords.length);
  const bezelInst = new THREE.InstancedMesh(bezelGeo, pocketMetalMaterial, diamondCoords.length);
  const dummy = new THREE.Object3D();
  const railSurfaceY = railH - 0.006 + 0.006; // railTop + top bevel
  diamondCoords.forEach((d, idx) => {
    dummy.position.set(d.x, railSurfaceY + 0.0002, d.z);
    dummy.rotation.set(0, d.rotY, 0);
    dummy.updateMatrix();
    bezelInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.y = railSurfaceY + 0.0005;
    dummy.updateMatrix();
    diamondInst.setMatrixAt(idx, dummy.matrix);
  });
  bezelInst.instanceMatrix.needsUpdate = true;
  bezelInst.computeBoundingSphere();
  diamondInst.instanceMatrix.needsUpdate = true;
  diamondInst.computeBoundingSphere();
  group.add(bezelInst);
  group.add(diamondInst);

  // 5. 6 Detailed Pocket Assemblies (Rolled Felt Lips + Open Liners + Leather Shields + Two-Tier Castings + See-Through Braided Redinhas)
  const pocketNetTex = res.trackTex(createPocketNetTexture(maxAnisotropy));
  pocketNetTex.repeat.set(2, 1);
  const pocketNetMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      map: pocketNetTex,
      alphaTest: 0.35,
      roughness: 0.85,
      metalness: 0.05,
      side: THREE.DoubleSide,
    }),
  );

  const pocketAoTex = res.trackTex(createPocketAoTexture());
  const pocketAoMat = res.trackMat(
    new THREE.MeshBasicMaterial({
      map: pocketAoTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );

  const pocketFeltLipMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: table.feltColor,
      roughness: 0.88,
      metalness: 0.0,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );

  const throatMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x06080b,
      roughness: 0.94,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );

  const createPocketFeltLipGeo = (holeR: number) =>
    res.trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(holeR + 0.0055, 0.0003),
          new THREE.Vector2(holeR + 0.0016, -0.0004),
          new THREE.Vector2(holeR - 0.0012, -0.0042),
          new THREE.Vector2(holeR - 0.0020, -0.011),
          new THREE.Vector2(holeR - 0.0025, -0.018),
        ],
        24,
      ),
    );

  // Open-bottom rubber sleeve lining only the slate cut thickness so the net & settled balls remain visible from above
  const createPocketThroatGeo = (holeR: number) =>
    res.trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(holeR - 0.0022, -0.048),
          new THREE.Vector2(holeR - 0.0020, -0.032),
          new THREE.Vector2(holeR - 0.0022, -0.014),
        ],
        20,
      ),
    );

  const createPocketBasketGeo = (holeR: number) => {
    const bellyR = Math.max(holeR * 0.80, BALL_RADIUS + 0.015);
    return res.trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -0.246),
          new THREE.Vector2(bellyR * 0.56, -0.238),
          new THREE.Vector2(bellyR * 0.86, -0.222),
          new THREE.Vector2(bellyR * 1.0, -0.194),
          new THREE.Vector2(bellyR * 1.02, -0.156),
          new THREE.Vector2(holeR * 0.96, -0.114),
          new THREE.Vector2(holeR * 0.98, -0.072),
          new THREE.Vector2(holeR + 0.002, -0.036),
        ],
        20,
      ),
    );
  };

  const createPocketShieldGeo = (rIn: number, rOut: number, arc: number, height: number) => {
    const shape = new THREE.Shape();
    const startA = -arc * 0.5;
    const endA = arc * 0.5;
    shape.absarc(0, 0, rOut, startA, endA, false);
    shape.lineTo(Math.cos(endA) * rIn, Math.sin(endA) * rIn);
    shape.absarc(0, 0, rIn, endA, startA, true);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: height,
      bevelEnabled: true,
      bevelSize: 0.0018,
      bevelThickness: 0.0018,
      bevelSegments: 2,
      curveSegments: 18,
    });
    geo.rotateX(-Math.PI / 2);
    geo.computeVertexNormals();

    // Scale UVs so saddle leather grain & gold stitching read crisply around the curved shield
    const uvAttr = geo.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setXY(i, uvAttr.getX(i) * 8.5, uvAttr.getY(i) * 8.5);
    }
    uvAttr.needsUpdate = true;
    return res.trackGeo(geo);
  };

  const cornerFeltLipGeo = createPocketFeltLipGeo(0.062);
  const sideFeltLipGeo = createPocketFeltLipGeo(0.054);

  const cornerAoGeo = res.trackGeo(new THREE.RingGeometry(0.061, 0.086, 24));
  cornerAoGeo.rotateX(-Math.PI / 2);
  const sideAoGeo = res.trackGeo(new THREE.RingGeometry(0.053, 0.076, 24));
  sideAoGeo.rotateX(-Math.PI / 2);

  const cornerThroatGeo = createPocketThroatGeo(0.062);
  const sideThroatGeo = createPocketThroatGeo(0.054);

  const cornerBasketGeo = createPocketBasketGeo(0.062);
  const sideBasketGeo = createPocketBasketGeo(0.054);

  const cornerBelly = Math.max(0.062 * 0.80, BALL_RADIUS + 0.015);
  const sideBelly = Math.max(0.054 * 0.80, BALL_RADIUS + 0.015);

  const cornerUpperRingGeo = res.trackGeo(new THREE.TorusGeometry(cornerBelly * 0.80, 0.0036, 8, 18));
  cornerUpperRingGeo.rotateX(Math.PI / 2);
  const sideUpperRingGeo = res.trackGeo(new THREE.TorusGeometry(sideBelly * 0.80, 0.0034, 8, 18));
  sideUpperRingGeo.rotateX(Math.PI / 2);

  const cornerLowerRingGeo = res.trackGeo(new THREE.TorusGeometry(cornerBelly * 0.54, 0.0036, 8, 18));
  cornerLowerRingGeo.rotateX(Math.PI / 2);
  const sideLowerRingGeo = res.trackGeo(new THREE.TorusGeometry(sideBelly * 0.54, 0.0032, 8, 18));
  sideLowerRingGeo.rotateX(Math.PI / 2);

  const cornerArc = Math.PI * 1.38;
  const sideArc = Math.PI * 1.06;

  const cornerCastingGeo = res.trackGeo(
    new THREE.TorusGeometry(0.069, 0.0145, 12, 24, cornerArc),
  );
  const sideCastingGeo = res.trackGeo(
    new THREE.TorusGeometry(0.0615, 0.0135, 12, 22, sideArc),
  );

  const cornerFlangeGeo = res.trackGeo(
    new THREE.TorusGeometry(0.0635, 0.0055, 8, 24, cornerArc - 0.04),
  );
  const sideFlangeGeo = res.trackGeo(
    new THREE.TorusGeometry(0.0565, 0.005, 8, 22, sideArc - 0.04),
  );

  const cornerShieldGeo = createPocketShieldGeo(0.061, 0.0692, cornerArc, 0.042);
  const sideShieldGeo = createPocketShieldGeo(0.053, 0.0612, sideArc, 0.042);

  const rivetGeo = res.trackGeo(new THREE.SphereGeometry(0.0042, 10, 8));
  const rivetPositions: [number, number, number][] = [];

  for (const p of POCKETS) {
    const baseAngle = p.isCorner
      ? Math.atan2(Math.sign(p.z), Math.sign(p.x))
      : p.z < 0
        ? -Math.PI / 2
        : Math.PI / 2;
    const arc = p.isCorner ? cornerArc : sideArc;

    // Rolled felt lip curving seamlessly into the pocket hole
    const feltLip = new THREE.Mesh(
      p.isCorner ? cornerFeltLipGeo : sideFeltLipGeo,
      pocketFeltLipMat,
    );
    feltLip.position.set(p.x, 0, p.z);
    group.add(feltLip);

    // Subtle radial AO halo on the felt around the pocket rim
    const aoRing = new THREE.Mesh(p.isCorner ? cornerAoGeo : sideAoGeo, pocketAoMat);
    aoRing.position.set(p.x, 0.0009, p.z);
    group.add(aoRing);

    // Open-bottom dark slate pocket liner (y = -0.048 .. -0.014)
    const throat = new THREE.Mesh(p.isCorner ? cornerThroatGeo : sideThroatGeo, throatMat);
    throat.position.set(p.x, 0, p.z);
    group.add(throat);

    // Hanging see-through braided cord redinha + bottom cinch cup + twin brass rings
    const basket = new THREE.Mesh(
      p.isCorner ? cornerBasketGeo : sideBasketGeo,
      pocketNetMat,
    );
    basket.position.set(p.x, 0, p.z);
    group.add(basket);

    const upperRing = new THREE.Mesh(
      p.isCorner ? cornerUpperRingGeo : sideUpperRingGeo,
      pocketMetalMaterial,
    );
    upperRing.position.set(p.x, -0.226, p.z);
    group.add(upperRing);

    const lowerRing = new THREE.Mesh(
      p.isCorner ? cornerLowerRingGeo : sideLowerRingGeo,
      pocketMetalMaterial,
    );
    lowerRing.position.set(p.x, -0.239, p.z);
    group.add(lowerRing);

    // Thick beveled saddle-leather wrap shield around outer pocket arc
    const shield = new THREE.Mesh(
      p.isCorner ? cornerShieldGeo : sideShieldGeo,
      leatherMat,
    );
    shield.position.set(p.x, 0.002, p.z);
    shield.rotation.y = -baseAngle;
    shield.castShadow = !isSoftwareGl;
    group.add(shield);

    // Primary sculpted metallic pocket casting hood
    const casting = new THREE.Mesh(
      p.isCorner ? cornerCastingGeo : sideCastingGeo,
      pocketMetalMaterial,
    );
    casting.rotation.x = Math.PI / 2;
    casting.rotation.z = baseAngle - arc * 0.5;
    casting.position.set(p.x, 0.045, p.z);
    casting.castShadow = !isSoftwareGl;
    group.add(casting);

    // Secondary stepped inner metallic lip flange
    const flange = new THREE.Mesh(
      p.isCorner ? cornerFlangeGeo : sideFlangeGeo,
      pocketMetalMaterial,
    );
    flange.rotation.x = Math.PI / 2;
    flange.rotation.z = baseAngle - (arc - 0.04) * 0.5;
    flange.position.set(p.x, 0.051, p.z);
    group.add(flange);

    // 5 domed brass rivets spaced around each casting hood
    const rRadius = p.isCorner ? 0.0715 : 0.0635;
    const rivetOffsets = p.isCorner ? [-1.0, -0.5, 0, 0.5, 1.0] : [-0.76, -0.38, 0, 0.38, 0.76];
    for (const deltaA of rivetOffsets) {
      const a = baseAngle + deltaA;
      rivetPositions.push([p.x + Math.cos(a) * rRadius, 0.0575, p.z + Math.sin(a) * rRadius]);
    }
  }

  const rivetInst = new THREE.InstancedMesh(rivetGeo, pocketMetalMaterial, rivetPositions.length);
  rivetPositions.forEach(([rx, ry, rz], idx) => {
    dummy.position.set(rx, ry, rz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    rivetInst.setMatrixAt(idx, dummy.matrix);
  });
  rivetInst.instanceMatrix.needsUpdate = true;
  rivetInst.computeBoundingSphere();
  group.add(rivetInst);

  // 6. Stepped Hollow Hardwood Cabinet Apron, Corner Brass Brackets, Nameplate & Ball Return Tray
  const apronW = TABLE_HALF_L * 2 + 0.25;
  const apronD = TABLE_HALF_W * 2 + 0.25;
  const apronHalfL = apronW * 0.5;
  const apronHalfW = apronD * 0.5;
  const apronInnerHalfL = 1.356;
  const apronInnerHalfW = 0.725;

  const createHollowRectFrameGeo = (
    outerL: number,
    outerW: number,
    innerL: number,
    innerW: number,
    height: number,
  ) => {
    const outer = new THREE.Shape();
    outer.moveTo(-outerL, -outerW);
    outer.lineTo(outerL, -outerW);
    outer.lineTo(outerL, outerW);
    outer.lineTo(-outerL, outerW);
    outer.closePath();

    const hole = new THREE.Path();
    hole.moveTo(-innerL, -innerW);
    hole.lineTo(-innerL, innerW);
    hole.lineTo(innerL, innerW);
    hole.lineTo(innerL, -innerW);
    hole.closePath();
    outer.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(outer, {
      depth: height,
      bevelEnabled: false,
    });
    geo.rotateX(-Math.PI / 2);
    geo.computeVertexNormals();

    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) + pos.getZ(i)) * 0.45, pos.getY(i) * 2.5);
    }
    uv.needsUpdate = true;
    return res.trackGeo(geo);
  };

  const apronGeo = createHollowRectFrameGeo(
    apronHalfL,
    apronHalfW,
    apronInnerHalfL,
    apronInnerHalfW,
    0.125,
  );
  const apron = new THREE.Mesh(apronGeo, darkApronWoodMat);
  apron.position.y = -0.148;
  apron.castShadow = !isSoftwareGl;
  apron.receiveShadow = true;
  group.add(apron);

  // Recessed lower molding skirt
  const skirtGeo = createHollowRectFrameGeo(
    apronHalfL + 0.01,
    apronHalfW + 0.01,
    apronInnerHalfL,
    apronInnerHalfW,
    0.028,
  );
  const skirt = new THREE.Mesh(skirtGeo, railMaterial);
  skirt.position.y = -0.166;
  group.add(skirt);

  // Corner brass escutcheon brackets
  const cornerBracketGeo = res.trackGeo(new THREE.BoxGeometry(0.055, 0.128, 0.055));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const bracket = new THREE.Mesh(cornerBracketGeo, pocketMetalMaterial);
      bracket.position.set(sx * (apronW * 0.5 - 0.018), -0.086, sz * (apronD * 0.5 - 0.018));
      group.add(bracket);
    }
  }

  // Engraved Brass Maker's Nameplate on front & back long aprons
  const plateTex = res.trackTex(createNameplateTexture(maxAnisotropy));
  const plateMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      map: plateTex,
      roughness: 0.25,
      metalness: 0.85,
    }),
  );
  const plateGeo = res.trackGeo(new THREE.BoxGeometry(0.24, 0.054, 0.008));
  for (const sz of [-1, 1]) {
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.set(0, -0.084, sz * (apronD * 0.5 + 0.004));
    group.add(plate);
  }

  // Foot-end brass trophy rack & medallion plate (+X)
  const returnFrameGeo = res.trackGeo(new THREE.BoxGeometry(0.075, 0.082, 0.42));
  const returnFrame = new THREE.Mesh(returnFrameGeo, railMaterial);
  returnFrame.position.set(apronW * 0.5 + 0.02, -0.092, 0);
  group.add(returnFrame);

  const returnRecessGeo = res.trackGeo(new THREE.BoxGeometry(0.02, 0.056, 0.36));
  const returnRecess = new THREE.Mesh(returnRecessGeo, darkWellMat);
  returnRecess.position.set(apronW * 0.5 + 0.052, -0.088, 0);
  group.add(returnRecess);

  const returnBarGeo = res.trackGeo(new THREE.CylinderGeometry(0.0035, 0.0035, 0.38, 10));
  returnBarGeo.rotateX(Math.PI / 2);
  for (const by of [-0.075, -0.102]) {
    const bar = new THREE.Mesh(returnBarGeo, pocketMetalMaterial);
    bar.position.set(apronW * 0.5 + 0.062, by, 0);
    group.add(bar);
  }

  // 7. Turned Pedestal Legs (LatheGeometry) + Brass Claw/Leveling Feet + Cross Stretchers
  const legPoints = [
    new THREE.Vector2(0.056, 0.0),
    new THREE.Vector2(0.062, 0.02),
    new THREE.Vector2(0.046, 0.06),
    new THREE.Vector2(0.038, 0.14),
    new THREE.Vector2(0.052, 0.26),
    new THREE.Vector2(0.072, 0.42),
    new THREE.Vector2(0.088, 0.52),
    new THREE.Vector2(0.068, 0.58),
    new THREE.Vector2(0.082, 0.64),
    new THREE.Vector2(0.09, 0.68),
    new THREE.Vector2(0.0, 0.68),
  ];
  const turnedLegGeo = res.trackGeo(new THREE.LatheGeometry(legPoints, 20));
  const brassFootGeo = res.trackGeo(new THREE.CylinderGeometry(0.056, 0.068, 0.038, 18));
  const brassCollarGeo = res.trackGeo(new THREE.TorusGeometry(0.074, 0.008, 8, 20));
  brassCollarGeo.rotateX(Math.PI / 2);

  const legX = TABLE_HALF_L - 0.16;
  const legZ = TABLE_HALF_W - 0.07;

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const lx = sx * legX;
      const lz = sz * legZ;

      const leg = new THREE.Mesh(turnedLegGeo, railMaterial);
      leg.position.set(lx, -0.84, lz);
      leg.castShadow = !isSoftwareGl;
      leg.receiveShadow = true;
      group.add(leg);

      const foot = new THREE.Mesh(brassFootGeo, pocketMetalMaterial);
      foot.position.set(lx, -0.821, lz);
      group.add(foot);

      const collar = new THREE.Mesh(brassCollarGeo, pocketMetalMaterial);
      collar.position.set(lx, -0.28, lz);
      group.add(collar);
    }

    // Cross-stretcher beam joining front & back legs on each end
    const stretcherGeo = res.trackGeo(new THREE.BoxGeometry(0.065, 0.055, legZ * 2));
    const stretcher = new THREE.Mesh(stretcherGeo, darkApronWoodMat);
    stretcher.position.set(sx * legX, -0.56, 0);
    group.add(stretcher);
  }

  // Center longitudinal stretcher tying both leg pairs together
  const centerBeamGeo = res.trackGeo(new THREE.BoxGeometry(legX * 2, 0.048, 0.07));
  const centerBeam = new THREE.Mesh(centerBeamGeo, darkApronWoodMat);
  centerBeam.position.set(0, -0.56, 0);
  group.add(centerBeam);

  // 8. Two Realistic Chalk Cubes resting on opposite rail corners
  const chalkMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.95, metalness: 0.0 }),
  );
  const chalkPaperMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72, metalness: 0.05 }),
  );
  const chalkHolderMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4, metalness: 0.5 }),
  );
  const chalkBoxGeo = res.trackGeo(new THREE.BoxGeometry(0.023, 0.021, 0.023));
  const chalkWrapGeo = res.trackGeo(new THREE.BoxGeometry(0.0242, 0.015, 0.0242));
  const chalkTopGeo = res.trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.002, 16));

  for (const [cx, cz, rot] of [
    [-TABLE_HALF_L + 0.28, TABLE_HALF_W + 0.095, 0.35],
    [TABLE_HALF_L - 0.28, -(TABLE_HALF_W + 0.095), -0.45],
  ]) {
    const chalkGroup = new THREE.Group();
    chalkGroup.position.set(cx, railSurfaceY + 0.0105, cz);
    chalkGroup.rotation.y = rot;

    const cBody = new THREE.Mesh(chalkBoxGeo, chalkMat);
    const cWrap = new THREE.Mesh(chalkWrapGeo, chalkPaperMat);
    cWrap.position.y = -0.0025;
    const cCone = new THREE.Mesh(chalkTopGeo, chalkHolderMat);
    cCone.position.y = 0.0102;
    chalkGroup.add(cBody, cWrap, cCone);
    group.add(chalkGroup);
  }

  return {
    group,
    feltMaterial,
    cushionFeltMaterial,
    railMaterial,
    pocketMetalMaterial,
  };
}

export function buildCueStickModel(
  cue: CueSpec,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  res: ResourceTracker,
): CueModelRefs {
  const group = new THREE.Group();

  const shaftTex = res.trackTex(createCueShaftTexture(cue.shaftColor, maxAnisotropy));
  const buttTex = res.trackTex(
    createCueButtTexture(cue.buttColor, cue.accentColor, cue.shaftColor, maxAnisotropy),
  );
  const wrapTex = res.trackTex(createCueWrapTexture(cue.wrapColor, maxAnisotropy));

  const shaftMat = res.trackMat(
    new THREE.MeshPhysicalMaterial({
      map: shaftTex,
      roughness: 0.24,
      metalness: cue.shaftColor.toLowerCase() === '#d1d5db' ? 0.38 : 0.04,
      clearcoat: 0.55,
      clearcoatRoughness: 0.14,
    }),
  );

  const buttMat = res.trackMat(
    new THREE.MeshPhysicalMaterial({
      map: buttTex,
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    }),
  );

  const accentMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: cue.accentColor,
      roughness: 0.18,
      metalness: Math.max(0.55, cue.metalness),
      envMapIntensity: 1.45,
    }),
  );

  const phenolicBlackMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b0d10,
      roughness: 0.16,
      metalness: 0.15,
      envMapIntensity: 1.25,
    }),
  );

  const pearlInlayMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbf7ea,
      roughness: 0.12,
      metalness: 0.35,
      envMapIntensity: 1.4,
    }),
  );

  const wrapMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      map: wrapTex,
      bumpMap: wrapTex,
      bumpScale: 0.0012,
      roughness: 0.82,
      metalness: 0.03,
    }),
  );

  const chalkCrownMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.96,
      metalness: 0.0,
    }),
  );

  const leatherSideMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c3a21,
      roughness: 0.78,
      metalness: 0.0,
    }),
  );

  const fiberPadMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      roughness: 0.45,
      metalness: 0.05,
    }),
  );

  const ferruleMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfaf6eb,
      roughness: 0.14,
      metalness: 0.06,
      envMapIntensity: 1.2,
    }),
  );

  const rubberBumperMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0e1014,
      roughness: 0.92,
      metalness: 0.02,
    }),
  );

  // Build smooth Lathe segments along +Y then rotateZ(Math.PI/2) so y=0 (tip) sits at x=0 and butt extends to -X
  const addLathe = (pts: [number, number][], mat: THREE.Material, segs = 20) => {
    const vecs = pts.map(([r, y]) => new THREE.Vector2(r, y));
    const clampedSegs = Math.min(segs, 20);
    const geo = res.trackGeo(new THREE.LatheGeometry(vecs, clampedSegs));
    geo.rotateZ(Math.PI / 2);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = !isSoftwareGl;
    group.add(mesh);
    return mesh;
  };

  // 1. Chalked Dome Crown (0.000 -> 0.0042) + Stacked Pigskin Leather Sidewall (0.0042 -> 0.0095)
  addLathe(
    [
      [0.0, 0.0],
      [0.0038, 0.0008],
      [0.0056, 0.0026],
      [0.0061, 0.0042],
    ],
    chalkCrownMat,
    24,
  );
  addLathe(
    [
      [0.0061, 0.0042],
      [0.00615, 0.0095],
    ],
    leatherSideMat,
    24,
  );

  // 2. Red Fiber Pad (0.0095 -> 0.012)
  addLathe(
    [
      [0.00615, 0.0095],
      [0.0062, 0.012],
    ],
    fiberPadMat,
    24,
  );

  // 3. Ivory / Resin Ferrule with Chamfer (0.012 -> 0.038)
  addLathe(
    [
      [0.0062, 0.012],
      [0.00642, 0.015],
      [0.0065, 0.0365],
      [0.00652, 0.038],
    ],
    ferruleMat,
    24,
  );

  // 4. Pro-Taper Shaft (0.038 -> 0.718)
  addLathe(
    [
      [0.00652, 0.038],
      [0.0068, 0.18],
      [0.0079, 0.38],
      [0.0094, 0.56],
      [0.0106, 0.718],
    ],
    shaftMat,
    28,
  );

  // 5. Phenolic Shaft Collar + Machined Metallic Joint Collar + Dash Rings (0.718 -> 0.768)
  addLathe(
    [
      [0.0106, 0.718],
      [0.01085, 0.725],
      [0.01095, 0.731],
    ],
    phenolicBlackMat,
    28,
  );
  addLathe(
    [
      [0.01095, 0.731],
      [0.01125, 0.734],
      [0.01125, 0.758],
      [0.011, 0.761],
    ],
    accentMat,
    28,
  );
  addLathe(
    [
      [0.011, 0.761],
      [0.01105, 0.768],
    ],
    phenolicBlackMat,
    28,
  );

  // 6. Spliced Forearm (0.768 -> 1.002)
  addLathe(
    [
      [0.01105, 0.768],
      [0.0119, 0.885],
      [0.01275, 1.002],
    ],
    buttMat,
    28,
  );

  // 7. Front Phenolic + Metallic Trim Collar (1.002 -> 1.018)
  addLathe(
    [
      [0.01275, 1.002],
      [0.0129, 1.007],
    ],
    phenolicBlackMat,
    28,
  );
  addLathe(
    [
      [0.0129, 1.007],
      [0.0131, 1.011],
      [0.01295, 1.015],
    ],
    accentMat,
    28,
  );
  addLathe(
    [
      [0.01295, 1.015],
      [0.01285, 1.018],
    ],
    phenolicBlackMat,
    28,
  );

  // 8. Tactile Leather / Irish Linen Grip Wrap (1.018 -> 1.306)
  addLathe(
    [
      [0.01275, 1.018],
      [0.01345, 1.16],
      [0.0141, 1.306],
    ],
    wrapMat,
    28,
  );

  // 9. Rear Phenolic + Metallic Trim Collar (1.306 -> 1.326)
  addLathe(
    [
      [0.01415, 1.306],
      [0.0143, 1.31],
    ],
    phenolicBlackMat,
    28,
  );
  addLathe(
    [
      [0.0143, 1.31],
      [0.0145, 1.316],
      [0.01435, 1.322],
    ],
    accentMat,
    28,
  );
  addLathe(
    [
      [0.01435, 1.322],
      [0.0143, 1.326],
    ],
    phenolicBlackMat,
    28,
  );

  // 10. Sculpted Butt Sleeve (1.326 -> 1.446)
  addLathe(
    [
      [0.0143, 1.326],
      [0.01495, 1.446],
    ],
    buttMat,
    28,
  );

  // 11. Engraved Butt Cap Ring & Phenolic Spacer (1.446 -> 1.474)
  addLathe(
    [
      [0.01495, 1.446],
      [0.01505, 1.451],
    ],
    phenolicBlackMat,
    28,
  );
  addLathe(
    [
      [0.01505, 1.451],
      [0.01525, 1.462],
      [0.0149, 1.474],
    ],
    accentMat,
    28,
  );

  // 12. Stepped Rubber Bumper + Brass Weight-Bolt Ring (1.474 -> 1.498)
  addLathe(
    [
      [0.014, 1.474],
      [0.0145, 1.484],
      [0.0118, 1.494],
      [0.0, 1.498],
    ],
    rubberBumperMat,
    22,
  );
  const weightBolt = new THREE.Mesh(
    res.trackGeo(new THREE.CylinderGeometry(0.0045, 0.0045, 0.002, 16)),
    accentMat,
  );
  weightBolt.rotation.z = Math.PI / 2;
  weightBolt.position.x = -1.4975;
  group.add(weightBolt);

  // 13. Real 3D Flush Diamond Inlays (4 around Forearm, 4 around Butt Sleeve) + Ringwork Dashes
  const inlayShape = new THREE.Shape();
  inlayShape.moveTo(0, 0.0032);
  inlayShape.lineTo(0.019, 0);
  inlayShape.lineTo(0, -0.0032);
  inlayShape.lineTo(-0.019, 0);
  inlayShape.closePath();
  const inlayGeo = res.trackGeo(
    new THREE.ExtrudeGeometry(inlayShape, {
      depth: 0.0014,
      bevelEnabled: false,
    }),
  );
  inlayGeo.center();

  const dashGeo = res.trackGeo(new THREE.BoxGeometry(0.0045, 0.0016, 0.0018));

  const dummy = new THREE.Object3D();
  const forearmInlays = new THREE.InstancedMesh(inlayGeo, pearlInlayMat, 8);
  let inlayIdx = 0;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    // Forearm diamond at x = -0.90 (r ~ 0.0121)
    dummy.position.set(-0.90, Math.cos(a) * 0.0119, Math.sin(a) * 0.0119);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a);
    const qFlat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
    dummy.quaternion.copy(q).multiply(qFlat);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    forearmInlays.setMatrixAt(inlayIdx++, dummy.matrix);

    // Butt sleeve diamond at x = -1.385 (r ~ 0.0146)
    dummy.position.set(-1.385, Math.cos(a) * 0.0144, Math.sin(a) * 0.0144);
    dummy.scale.set(1.15, 1.15, 1);
    dummy.updateMatrix();
    forearmInlays.setMatrixAt(inlayIdx++, dummy.matrix);
  }
  forearmInlays.instanceMatrix.needsUpdate = true;
  forearmInlays.computeBoundingSphere();
  group.add(forearmInlays);

  // Precision Metallic Dash Ringwork around Joint & Butt Cap (24 micro-dashes)
  const dashInst = new THREE.InstancedMesh(dashGeo, accentMat, 24);
  let dIdx = 0;
  for (const [rx, rr] of [
    [-0.725, 0.01085],
    [-0.7645, 0.01102],
    [-1.4485, 0.015],
  ]) {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      dummy.position.set(rx, Math.cos(a) * rr, Math.sin(a) * rr);
      dummy.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), a);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      dashInst.setMatrixAt(dIdx++, dummy.matrix);
    }
  }
  dashInst.instanceMatrix.needsUpdate = true;
  dashInst.computeBoundingSphere();
  group.add(dashInst);

  // Focused hit-cylinder closely hugging the cue stick so aiming drags never grab it accidentally
  const hitGeo = res.trackGeo(new THREE.CylinderGeometry(0.036, 0.052, 1.54, 10));
  hitGeo.rotateZ(Math.PI / 2);
  const hitMat = res.trackMat(
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.x = -0.78;
  group.add(hitMesh);

  group.rotation.z = -0.078;

  return {
    group,
    hitMesh,
    shaftMat,
    buttMat,
    accentMat,
    wrapMat,
  };
}

export function buildChandelierModel(
  res: ResourceTracker,
  theme: RoomThemeId = 'wild_west_saloon',
  maxAnisotropy = 4,
): THREE.Group {
  const isIrish = theme === 'irish_pub';
  const isBoteco = theme === 'brazilian_boteco';
  const isNeon = theme === 'neon_retro';
  const isIzakaya = theme === 'japanese_izakaya';
  const isSaloon = theme === 'wild_west_saloon';
  const lampGroup = new THREE.Group();
  lampGroup.position.set(0, 2.55, 0);

  if (isNeon) {
    // Sleek 1980s linear neon bar luminaire (glossy black housing, mirror chrome, cyan/pink/purple neon tubes)
    const chromeMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.22,
        metalness: 0.92,
        envMapIntensity: 0.95,
      }),
    );
    const housingMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b0814,
        roughness: 0.28,
        metalness: 0.34,
        envMapIntensity: 0.55,
      }),
    );
    const cyanBarMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x083344,
        emissive: 0x00d8f0,
        emissiveIntensity: 1.15,
        roughness: 0.24,
      }),
    );
    const pinkBarMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x500724,
        emissive: 0xf024c4,
        emissiveIntensity: 1.25,
        roughness: 0.24,
      }),
    );
    const purpleBarMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2e1065,
        emissive: 0x9333ea,
        emissiveIntensity: 1.15,
        roughness: 0.24,
      }),
    );
    const diffuserMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        emissive: 0xc7dcf5,
        emissiveIntensity: 0.78,
        roughness: 0.38,
      }),
    );

    const housing = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(1.72, 0.068, 0.28)),
      housingMat,
    );
    housing.position.y = 0.02;
    lampGroup.add(housing);

    const endCapGeo = res.trackGeo(new THREE.BoxGeometry(0.036, 0.088, 0.305));
    for (const ex of [-0.86, 0.86]) {
      const cap = new THREE.Mesh(endCapGeo, chromeMat);
      cap.position.set(ex, 0.02, 0);
      lampGroup.add(cap);
    }

    // Twin mirror-chrome suspension rods & collars
    const rodGeo = res.trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.95, 12));
    const collarGeo = res.trackGeo(new THREE.CylinderGeometry(0.028, 0.032, 0.028, 14));
    for (const rx of [-0.48, 0.48]) {
      const rod = new THREE.Mesh(rodGeo, chromeMat);
      rod.position.set(rx, 0.495, 0);
      lampGroup.add(rod);

      const collar = new THREE.Mesh(collarGeo, chromeMat);
      collar.position.set(rx, 0.064, 0);
      lampGroup.add(collar);
    }

    // Center crisp white table diffuser bar
    const centerBar = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(1.64, 0.026, 0.095)),
      diffuserMat,
    );
    centerBar.position.set(0, -0.026, 0);
    lampGroup.add(centerBar);

    // Parallel full-length cyan & hot-pink neon tubes
    const tubeGeo = res.trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 1.66, 12));
    tubeGeo.rotateZ(Math.PI / 2);
    const cyanTube = new THREE.Mesh(tubeGeo, cyanBarMat);
    cyanTube.position.set(0, -0.044, 0.105);
    lampGroup.add(cyanTube);

    const pinkTube = new THREE.Mesh(tubeGeo, pinkBarMat);
    pinkTube.position.set(0, -0.044, -0.105);
    lampGroup.add(pinkTube);

    // Electric-purple neon perimeter halo around the housing
    const longHaloGeo = res.trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 1.76, 8));
    longHaloGeo.rotateZ(Math.PI / 2);
    for (const hz of [-0.155, 0.155]) {
      const h = new THREE.Mesh(longHaloGeo, purpleBarMat);
      h.position.set(0, 0.02, hz);
      lampGroup.add(h);
    }
    const shortHaloGeo = res.trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.31, 8));
    shortHaloGeo.rotateX(Math.PI / 2);
    for (const hx of [-0.885, 0.885]) {
      const h = new THREE.Mesh(shortHaloGeo, purpleBarMat);
      h.position.set(hx, 0.02, 0);
      lampGroup.add(h);
    }

    // Chrome mounting clamps holding the neon tubes
    const clampGeo = res.trackGeo(new THREE.BoxGeometry(0.022, 0.04, 0.255));
    for (const cx of [-0.62, -0.22, 0.22, 0.62]) {
      const clamp = new THREE.Mesh(clampGeo, chromeMat);
      clamp.position.set(cx, -0.028, 0);
      lampGroup.add(clamp);
    }

    return lampGroup;
  }

  if (isIzakaya) {
    // Handcrafted linear Japanese shoji-and-cedar pendant luminaire over the table
    const cedarTex = res.trackTex(createWoodTexture('#2B1A11', maxAnisotropy));
    cedarTex.repeat.set(2, 1);
    const frameWoodMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        map: cedarTex,
        roughness: 0.56,
        metalness: 0.04,
      }),
    );
    const warmCedarMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7b4f2a,
        roughness: 0.54,
        metalness: 0.03,
      }),
    );
    const ironMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x18181b,
        roughness: 0.5,
        metalness: 0.8,
      }),
    );
    const washiSideMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfff5e0,
        emissive: 0xffdf9e,
        emissiveIntensity: 0.95,
        roughness: 0.84,
        metalness: 0.0,
      }),
    );
    const washiBottomMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfffaf0,
        emissive: 0xfff0cc,
        emissiveIntensity: 1.25,
        roughness: 0.42,
        metalness: 0.0,
      }),
    );

    // Inner recessed soft-glowing washi diffuser box + luminous bottom panel
    const diffuserBox = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(1.58, 0.168, 0.33)),
      washiSideMat,
    );
    lampGroup.add(diffuserBox);

    const bottomPanel = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(1.56, 0.014, 0.31)),
      washiBottomMat,
    );
    bottomPanel.position.y = -0.092;
    lampGroup.add(bottomPanel);

    // Solid dark cedar top cap plate
    const topCap = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(1.66, 0.02, 0.39)),
      frameWoodMat,
    );
    topCap.position.y = 0.098;
    lampGroup.add(topCap);

    // Outer yakisugi timber perimeter rails (top & bottom)
    const longRailGeo = res.trackGeo(new THREE.BoxGeometry(1.68, 0.028, 0.028));
    for (const ry of [-0.094, 0.094]) {
      for (const rz of [-0.186, 0.186]) {
        const rail = new THREE.Mesh(longRailGeo, frameWoodMat);
        rail.position.set(0, ry, rz);
        lampGroup.add(rail);
      }
    }
    const shortRailGeo = res.trackGeo(new THREE.BoxGeometry(0.028, 0.028, 0.4));
    for (const ry of [-0.094, 0.094]) {
      for (const rx of [-0.826, 0.826]) {
        const rail = new THREE.Mesh(shortRailGeo, frameWoodMat);
        rail.position.set(rx, ry, 0);
        lampGroup.add(rail);
      }
    }

    // Corner timber posts
    const cornerPostGeo = res.trackGeo(new THREE.BoxGeometry(0.028, 0.21, 0.028));
    for (const px of [-0.826, 0.826]) {
      for (const pz of [-0.186, 0.186]) {
        const post = new THREE.Mesh(cornerPostGeo, frameWoodMat);
        post.position.set(px, 0, pz);
        lampGroup.add(post);
      }
    }

    // Fine kumiko vertical mullions & horizontal mid-rails (instanced)
    const mullionGeo = res.trackGeo(new THREE.BoxGeometry(0.013, 0.174, 0.013));
    const mullionMats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    for (const mx of [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6]) {
      for (const mz of [-0.182, 0.182]) {
        dummy.position.set(mx, 0, mz);
        dummy.updateMatrix();
        mullionMats.push(dummy.matrix.clone());
      }
    }
    for (const mx of [-0.822, 0.822]) {
      dummy.position.set(mx, 0, 0);
      dummy.updateMatrix();
      mullionMats.push(dummy.matrix.clone());
    }
    addInstancedMeshes(mullionGeo, frameWoodMat, mullionMats, lampGroup);

    const midLongGeo = res.trackGeo(new THREE.BoxGeometry(1.64, 0.012, 0.012));
    for (const mz of [-0.182, 0.182]) {
      const mid = new THREE.Mesh(midLongGeo, frameWoodMat);
      mid.position.set(0, 0, mz);
      lampGroup.add(mid);
    }
    const midShortGeo = res.trackGeo(new THREE.BoxGeometry(0.012, 0.012, 0.36));
    for (const mx of [-0.822, 0.822]) {
      const mid = new THREE.Mesh(midShortGeo, frameWoodMat);
      mid.position.set(mx, 0, 0);
      lampGroup.add(mid);
    }

    // Twin matte-black iron suspension rods & warm cedar collars reaching into ceiling canopy
    const rodGeo = res.trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.72, 10));
    const collarGeo = res.trackGeo(new THREE.CylinderGeometry(0.028, 0.034, 0.03, 12));
    for (const rx of [-0.46, 0.46]) {
      const rod = new THREE.Mesh(rodGeo, ironMat);
      rod.position.set(rx, 0.46, 0);
      lampGroup.add(rod);

      const collar = new THREE.Mesh(collarGeo, warmCedarMat);
      collar.position.set(rx, 0.122, 0);
      lampGroup.add(collar);
    }

    return lampGroup;
  }

  if (isSaloon) {
    // Twin rustic oak wagon-wheel chandelier with wrought-iron hardware & amber hurricane oil lanterns
    const wheelWoodTex = res.trackTex(createWoodTexture('#5D381B', maxAnisotropy));
    wheelWoodTex.repeat.set(2, 1);
    const wheelWoodMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        map: wheelWoodTex,
        bumpMap: wheelWoodTex,
        bumpScale: 0.008,
        roughness: 0.68,
        metalness: 0.04,
      }),
    );
    const darkOakMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x331d0f,
        roughness: 0.72,
        metalness: 0.04,
      }),
    );
    const ironMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1a1715,
        roughness: 0.56,
        metalness: 0.78,
      }),
    );
    const amberGlassMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffe4b0,
        emissive: 0xff9f2e,
        emissiveIntensity: 1.35,
        roughness: 0.28,
        metalness: 0.02,
      }),
    );

    const rimGeo = res.trackGeo(new THREE.TorusGeometry(0.38, 0.036, 10, 28));
    rimGeo.rotateX(Math.PI / 2);
    const tireGeo = res.trackGeo(new THREE.TorusGeometry(0.416, 0.011, 8, 28));
    tireGeo.rotateX(Math.PI / 2);
    const hubGeo = res.trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.14, 14));
    const hubBandGeo = res.trackGeo(new THREE.TorusGeometry(0.07, 0.009, 8, 16));
    hubBandGeo.rotateX(Math.PI / 2);
    const spokeGeo = res.trackGeo(new THREE.CylinderGeometry(0.011, 0.016, 0.34, 8));
    const saucerGeo = res.trackGeo(new THREE.CylinderGeometry(0.048, 0.032, 0.018, 12));
    const globeGeo = res.trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.024, 0.0),
          new THREE.Vector2(0.044, 0.042),
          new THREE.Vector2(0.048, 0.078),
          new THREE.Vector2(0.036, 0.118),
          new THREE.Vector2(0.026, 0.155),
        ],
        12,
      ),
    );
    const capGeo = res.trackGeo(new THREE.ConeGeometry(0.056, 0.036, 10));
    const bulbGeo = res.trackGeo(new THREE.SphereGeometry(0.042, 12, 10));
    const strutLen = Math.hypot(0.38, 0.23);
    const strutGeo = res.trackGeo(new THREE.CylinderGeometry(0.007, 0.007, strutLen, 8));
    const rodGeo = res.trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.62, 10));
    const collarGeo = res.trackGeo(new THREE.CylinderGeometry(0.03, 0.034, 0.036, 12));

    const hubBandMats: THREE.Matrix4[] = [];
    const spokeMats: THREE.Matrix4[] = [];
    const saucerMats: THREE.Matrix4[] = [];
    const globeMats: THREE.Matrix4[] = [];
    const capMats: THREE.Matrix4[] = [];
    const strutMats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    const upVec = new THREE.Vector3(0, 1, 0);
    const dirVec = new THREE.Vector3();

    for (const wx of [-0.52, 0.52]) {
      const rim = new THREE.Mesh(rimGeo, wheelWoodMat);
      rim.position.set(wx, 0, 0);
      lampGroup.add(rim);

      const tire = new THREE.Mesh(tireGeo, ironMat);
      tire.position.set(wx, 0, 0);
      lampGroup.add(tire);

      const hub = new THREE.Mesh(hubGeo, darkOakMat);
      hub.position.set(wx, 0, 0);
      lampGroup.add(hub);

      const bulb = new THREE.Mesh(bulbGeo, amberGlassMat);
      bulb.position.set(wx, -0.092, 0);
      lampGroup.add(bulb);

      dummy.quaternion.identity();
      dummy.scale.set(1, 1, 1);
      for (const by of [-0.048, 0.048]) {
        dummy.position.set(wx, by, 0);
        dummy.updateMatrix();
        hubBandMats.push(dummy.matrix.clone());
      }

      // 10 tapered oak spokes radiating from hub to rim
      for (let s = 0; s < 10; s++) {
        const a = (s * Math.PI * 2) / 10;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        dirVec.set(ca, 0, sa).normalize();
        dummy.position.set(wx + ca * 0.215, 0, sa * 0.215);
        dummy.quaternion.setFromUnitVectors(upVec, dirVec);
        dummy.updateMatrix();
        spokeMats.push(dummy.matrix.clone());
      }

      // 6 vintage amber hurricane oil lanterns mounted around the rim
      dummy.quaternion.identity();
      for (let l = 0; l < 6; l++) {
        const a = ((l + 0.5) * Math.PI * 2) / 6;
        const lx = wx + Math.cos(a) * 0.38;
        const lz = Math.sin(a) * 0.38;

        dummy.position.set(lx, 0.042, lz);
        dummy.updateMatrix();
        saucerMats.push(dummy.matrix.clone());

        dummy.position.set(lx, 0.048, lz);
        dummy.updateMatrix();
        globeMats.push(dummy.matrix.clone());

        dummy.position.set(lx, 0.215, lz);
        dummy.updateMatrix();
        capMats.push(dummy.matrix.clone());
      }

      // 3 angled forged-iron suspension struts rising between lanterns to the yoke collar
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI * 2) / 3;
        const sx = Math.cos(a) * 0.38;
        const sz = Math.sin(a) * 0.38;
        dirVec.set(-sx, 0.23, -sz).normalize();
        dummy.position.set(wx + sx * 0.5, 0.145, sz * 0.5);
        dummy.quaternion.setFromUnitVectors(upVec, dirVec);
        dummy.updateMatrix();
        strutMats.push(dummy.matrix.clone());
      }

      const collar = new THREE.Mesh(collarGeo, ironMat);
      collar.position.set(wx, 0.26, 0);
      lampGroup.add(collar);

      const rod = new THREE.Mesh(rodGeo, ironMat);
      rod.position.set(wx, 0.57, 0);
      lampGroup.add(rod);
    }

    addInstancedMeshes(hubBandGeo, ironMat, hubBandMats, lampGroup);
    addInstancedMeshes(spokeGeo, wheelWoodMat, spokeMats, lampGroup);
    addInstancedMeshes(saucerGeo, ironMat, saucerMats, lampGroup);
    addInstancedMeshes(globeGeo, amberGlassMat, globeMats, lampGroup);
    addInstancedMeshes(capGeo, ironMat, capMats, lampGroup);
    addInstancedMeshes(strutGeo, ironMat, strutMats, lampGroup);

    // Rugged horizontal oak yoke beam & iron binding straps tying the two wheels together
    const yoke = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(1.22, 0.065, 0.088)),
      darkOakMat,
    );
    yoke.position.set(0, 0.29, 0);
    lampGroup.add(yoke);

    const strapGeo = res.trackGeo(new THREE.BoxGeometry(0.036, 0.076, 0.098));
    for (const sx of [-0.52, -0.18, 0.18, 0.52]) {
      const strap = new THREE.Mesh(strapGeo, ironMat);
      strap.position.set(sx, 0.29, 0);
      lampGroup.add(strap);
    }

    return lampGroup;
  }

  const hardwareMat = res.trackMat(
    new THREE.MeshStandardMaterial(
      isBoteco
        ? {
            color: 0x1e2022,
            roughness: 0.42,
            metalness: 0.84,
            envMapIntensity: 1.15,
          }
        : {
            color: isIrish ? 0xd9a944 : 0xd4a843,
            roughness: 0.24,
            metalness: 0.9,
            envMapIntensity: isIrish ? 1.45 : 1.35,
          },
    ),
  );

  const tiffanyTex = isIrish ? res.trackTex(createTiffanyShadeTexture(maxAnisotropy)) : null;
  const shadeExteriorMat = res.trackMat(
    new THREE.MeshStandardMaterial(
      isBoteco
        ? {
            color: 0x0d6b3b,
            roughness: 0.22,
            metalness: 0.34,
            envMapIntensity: 1.4,
            side: THREE.FrontSide,
          }
        : isIrish && tiffanyTex
          ? {
              map: tiffanyTex,
              emissiveMap: tiffanyTex,
              emissive: 0xffb347,
              emissiveIntensity: 0.42,
              roughness: 0.22,
              metalness: 0.16,
              envMapIntensity: 1.25,
              side: THREE.FrontSide,
            }
          : {
              color: 0x0e4d34,
              roughness: 0.16,
              metalness: 0.22,
              envMapIntensity: 1.35,
              side: THREE.FrontSide,
            },
    ),
  );

  const shadeInteriorMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: isBoteco ? 0xf5f1e6 : isIrish ? 0xffe8b6 : 0xfef3c7,
      roughness: isBoteco ? 0.28 : 0.45,
      metalness: isBoteco ? 0.08 : 0.1,
      emissive: isBoteco ? 0xffe09e : isIrish ? 0xd97706 : 0x92400e,
      emissiveIntensity: isBoteco ? 0.55 : isIrish ? 0.65 : 0.35,
      side: THREE.BackSide,
    }),
  );

  const bulbMat = res.trackMat(
    new THREE.MeshBasicMaterial({
      color: isBoteco ? 0xffeab8 : isIrish ? 0xffe5a8 : 0xfff6db,
    }),
  );

  // Horizontal suspension bridge beam + end caps/finials
  const barGeo = res.trackGeo(new THREE.CylinderGeometry(isBoteco ? 0.013 : 0.017, isBoteco ? 0.013 : 0.017, 1.56, 16));
  barGeo.rotateZ(Math.PI / 2);
  lampGroup.add(new THREE.Mesh(barGeo, hardwareMat));

  const finialGeo = res.trackGeo(new THREE.SphereGeometry(isBoteco ? 0.018 : 0.028, 14, 14));
  for (const fx of [-0.8, 0.8]) {
    const finial = new THREE.Mesh(finialGeo, hardwareMat);
    finial.position.set(fx, 0, 0);
    lampGroup.add(finial);
  }

  // Twin vertical suspension rods + collars
  const rodGeo = res.trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.95, 12));
  const collarGeo = res.trackGeo(new THREE.TorusGeometry(0.022, 0.006, 10, 18));
  collarGeo.rotateX(Math.PI / 2);
  for (const rx of [-0.36, 0.36]) {
    const rod = new THREE.Mesh(rodGeo, hardwareMat);
    rod.position.set(rx, 0.475, 0);
    lampGroup.add(rod);

    const collar = new THREE.Mesh(collarGeo, hardwareMat);
    collar.position.set(rx, 0.02, 0);
    lampGroup.add(collar);
  }

  // 3 Pendant Shades (wide enameled industrial domes for Boteco, stepped Tiffany flares otherwise)
  const shadeProfile = isBoteco
    ? [
        new THREE.Vector2(0.028, 0.02),
        new THREE.Vector2(0.044, -0.005),
        new THREE.Vector2(0.056, -0.04),
        new THREE.Vector2(0.145, -0.08),
        new THREE.Vector2(0.215, -0.14),
        new THREE.Vector2(0.236, -0.168),
      ]
    : [
        new THREE.Vector2(0.032, 0.02),
        new THREE.Vector2(0.048, -0.01),
        new THREE.Vector2(0.065, -0.045),
        new THREE.Vector2(0.14, -0.095),
        new THREE.Vector2(0.19, -0.155),
        new THREE.Vector2(0.205, -0.175),
      ];
  const shadeGeo = res.trackGeo(new THREE.LatheGeometry(shadeProfile, 22));
  const trimRingGeo = res.trackGeo(
    new THREE.TorusGeometry(isBoteco ? 0.235 : 0.204, 0.007, 8, 22),
  );
  trimRingGeo.rotateX(Math.PI / 2);
  const crownGeo = res.trackGeo(new THREE.CylinderGeometry(0.032, 0.045, 0.042, 16));
  const bulbGeo = res.trackGeo(new THREE.SphereGeometry(0.044, 12, 12));

  for (const lx of [-0.62, 0, 0.62]) {
    const shadeExt = new THREE.Mesh(shadeGeo, shadeExteriorMat);
    shadeExt.position.set(lx, -0.02, 0);
    lampGroup.add(shadeExt);

    const shadeInt = new THREE.Mesh(shadeGeo, shadeInteriorMat);
    shadeInt.position.set(lx, -0.02, 0);
    lampGroup.add(shadeInt);

    const trimRing = new THREE.Mesh(trimRingGeo, hardwareMat);
    trimRing.position.set(lx, isBoteco ? -0.188 : -0.195, 0);
    lampGroup.add(trimRing);

    const crown = new THREE.Mesh(crownGeo, hardwareMat);
    crown.position.set(lx, 0.005, 0);
    lampGroup.add(crown);

    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(lx, -0.125, 0);
    lampGroup.add(bulb);
  }

  return lampGroup;
}

export function buildClubRoomEnvironment(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  res: ResourceTracker,
  theme: RoomThemeId = 'wild_west_saloon',
): THREE.Group {
  const isIrish = theme === 'irish_pub';
  const isBoteco = theme === 'brazilian_boteco';
  const isNeon = theme === 'neon_retro';
  const isIzakaya = theme === 'japanese_izakaya';
  const isSaloon = theme === 'wild_west_saloon';
  const roomGroup = new THREE.Group();

  // Shared 80s neon tube materials (allocated only when isNeon)
  const neonCyanMat = isNeon
    ? res.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x083344,
          emissive: 0x00d8f0,
          emissiveIntensity: 1.15,
          roughness: 0.24,
        }),
      )
    : null;
  const neonPinkMat = isNeon
    ? res.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x500724,
          emissive: 0xf024c4,
          emissiveIntensity: 1.25,
          roughness: 0.24,
        }),
      )
    : null;
  const neonPurpleMat = isNeon
    ? res.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x2e1065,
          emissive: 0x9333ea,
          emissiveIntensity: 1.15,
          roughness: 0.24,
        }),
      )
    : null;

  // 1. Floor (y = -0.84) — weathered barn wood for Saloon, slate basalt for Izakaya, satin-gloss checker for Neon 80s, hydraulic tiles for Boteco, wide oak for Irish, parquet for Classic
  const { map: floorMap, roughnessMap: floorRough } = isSaloon
    ? createSaloonFloorTexture(maxAnisotropy)
    : isIzakaya
      ? createIzakayaFloorTexture(maxAnisotropy)
      : isNeon
        ? createNeonCheckerFloorTexture(maxAnisotropy)
        : isBoteco
          ? createHydraulicTileFloorTexture(maxAnisotropy)
          : isIrish
            ? createWidePlankFloorTexture(maxAnisotropy)
            : createHardwoodFloorTexture(maxAnisotropy);
  res.trackTex(floorMap);
  res.trackTex(floorRough);

  const floorGeo = res.trackGeo(new THREE.PlaneGeometry(24, 24));
  const floorMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      map: floorMap,
      roughnessMap: floorRough,
      roughness: 0.95,
      metalness: 0.0,
      envMapIntensity: 0.12,
    }),
  );
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.84;
  floor.receiveShadow = true;
  roomGroup.add(floor);

  // 2. Woven Rug / Tatami Mat / Rustic Mat / Synthwave Grid Mat centered under the table (y = -0.836)
  const rugTex = res.trackTex(
    isSaloon
      ? createSaloonRugTexture(maxAnisotropy)
      : isIzakaya
        ? createIzakayaTatamiTexture(maxAnisotropy)
        : isNeon
          ? createNeonRugTexture(maxAnisotropy)
          : isBoteco
            ? createBotecoMatTexture(maxAnisotropy)
            : isIrish
              ? createIrishPubRugTexture(maxAnisotropy)
              : createRugTexture(maxAnisotropy),
  );
  const rugMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      map: rugTex,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.1,
    }),
  );
  const rugGeo = res.trackGeo(new THREE.BoxGeometry(4.2, 0.006, 2.75));
  const rug = new THREE.Mesh(rugGeo, rugMat);
  rug.position.y = -0.836;
  rug.receiveShadow = true;
  roomGroup.add(rug);

  if (isNeon && neonCyanMat && neonPinkMat) {
    const matLongGeo = res.trackGeo(new THREE.BoxGeometry(4.24, 0.012, 0.024));
    for (const mz of [-1.385, 1.385]) {
      const strip = new THREE.Mesh(matLongGeo, neonPinkMat);
      strip.position.set(0, -0.832, mz);
      roomGroup.add(strip);
    }
    const matShortGeo = res.trackGeo(new THREE.BoxGeometry(0.024, 0.012, 2.75));
    for (const mx of [-2.11, 2.11]) {
      const strip = new THREE.Mesh(matShortGeo, neonCyanMat);
      strip.position.set(mx, -0.832, 0);
      roomGroup.add(strip);
    }
  }

  // 3. Deep Contact Shadow directly over rug beneath the table (anchors body & all 4 legs)
  const shadowTex = res.trackTex(createContactShadowTexture());
  const contactGeo = res.trackGeo(new THREE.PlaneGeometry(3.6, 2.2));
  const contactMat = res.trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.88,
    }),
  );
  const contact = new THREE.Mesh(contactGeo, contactMat);
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = -0.83;
  roomGroup.add(contact);

  // Shared Architectural & Furniture Materials
  let mainWoodTex: THREE.CanvasTexture | null = null;
  let darkWoodTex: THREE.CanvasTexture | null = null;
  if (isSaloon) {
    mainWoodTex = res.trackTex(createWoodTexture('#6B4423', maxAnisotropy));
    mainWoodTex.repeat.set(3, 1);
    darkWoodTex = res.trackTex(createWoodTexture('#331E10', maxAnisotropy));
    darkWoodTex.repeat.set(2, 2);
  } else if (isIzakaya) {
    mainWoodTex = res.trackTex(createWoodTexture('#82542C', maxAnisotropy));
    mainWoodTex.repeat.set(3, 1);
    darkWoodTex = res.trackTex(createWoodTexture('#241710', maxAnisotropy));
    darkWoodTex.repeat.set(2, 2);
  } else if (isBoteco) {
    mainWoodTex = res.trackTex(createWoodTexture('#6B3E22', maxAnisotropy));
    mainWoodTex.repeat.set(2, 1);
    darkWoodTex = res.trackTex(createWoodTexture('#3E2212', maxAnisotropy));
    darkWoodTex.repeat.set(2, 1);
  } else if (isIrish) {
    mainWoodTex = res.trackTex(createWoodTexture('#4B2715', maxAnisotropy));
    mainWoodTex.repeat.set(3, 1);
    darkWoodTex = res.trackTex(createWoodTexture('#2C150A', maxAnisotropy));
    darkWoodTex.repeat.set(2, 2);
  }

  const wallWoodMat = res.trackMat(
    new THREE.MeshStandardMaterial(
      isNeon
        ? {
            color: 0x0d0918,
            roughness: 0.34,
            metalness: 0.14,
            envMapIntensity: 0.48,
          }
        : mainWoodTex
          ? {
              map: mainWoodTex,
              bumpMap: mainWoodTex,
              bumpScale: isSaloon ? 0.008 : 0.005,
              roughness: isSaloon ? 0.68 : isIzakaya || isBoteco ? 0.54 : 0.48,
              metalness: isSaloon ? 0.03 : 0.04,
            }
          : {
              color: 0x24160f,
              roughness: 0.48,
              metalness: 0.05,
            },
    ),
  );
  const darkWalnutMat = res.trackMat(
    new THREE.MeshStandardMaterial(
      isNeon
        ? {
            color: 0x07050f,
            roughness: 0.42,
            metalness: 0.12,
            envMapIntensity: 0.42,
          }
        : darkWoodTex
          ? {
              map: darkWoodTex,
              roughness: isSaloon ? 0.7 : isIzakaya ? 0.58 : isBoteco ? 0.52 : 0.42,
              metalness: isSaloon ? 0.04 : 0.05,
            }
          : {
              color: 0x160d09,
              roughness: 0.42,
              metalness: 0.06,
            },
    ),
  );
  const wainscotMat = isSaloon
    ? (() => {
        const { map, bumpMap } = createSaloonWallPlanksTexture(maxAnisotropy);
        res.trackTex(map);
        res.trackTex(bumpMap);
        return res.trackMat(
          new THREE.MeshStandardMaterial({
            map,
            bumpMap,
            bumpScale: 0.016,
            roughness: 0.74,
            metalness: 0.02,
          }),
        );
      })()
    : isIzakaya
      ? (() => {
          const { map, bumpMap } = createWoodSlatsTexture(maxAnisotropy);
          res.trackTex(map);
          res.trackTex(bumpMap);
          return res.trackMat(
            new THREE.MeshStandardMaterial({
              map,
              bumpMap,
              bumpScale: 0.014,
              roughness: 0.56,
              metalness: 0.03,
            }),
          );
        })()
      : isNeon
        ? res.trackMat(
            new THREE.MeshStandardMaterial({
              map: res.trackTex(createNeonWallPanelTexture(maxAnisotropy)),
              roughness: 0.48,
              metalness: 0.12,
              envMapIntensity: 0.45,
            }),
          )
        : isBoteco
          ? res.trackMat(
              new THREE.MeshStandardMaterial({
                map: res.trackTex(createBotecoTileTexture(maxAnisotropy)),
                roughness: 0.22,
                metalness: 0.04,
                envMapIntensity: 1.15,
              }),
            )
          : wallWoodMat;
  const baseboardMat = isBoteco
    ? res.trackMat(new THREE.MeshStandardMaterial({ color: 0x352c26, roughness: 0.58, metalness: 0.04 }))
    : darkWalnutMat;

  const upperWallMat = isSaloon
    ? (() => {
        const { map, bumpMap } = createSaloonUpperWallTexture(maxAnisotropy);
        res.trackTex(map);
        res.trackTex(bumpMap);
        return res.trackMat(
          new THREE.MeshStandardMaterial({
            map,
            bumpMap,
            bumpScale: 0.014,
            roughness: 0.8,
            metalness: 0.02,
          }),
        );
      })()
    : isIzakaya
      ? (() => {
          const { map, emissiveMap } = createShojiScreenTexture(maxAnisotropy);
          res.trackTex(map);
          res.trackTex(emissiveMap);
          return res.trackMat(
            new THREE.MeshStandardMaterial({
              map,
              emissiveMap,
              emissive: 0xffd28a,
              emissiveIntensity: 0.34,
              roughness: 0.86,
              metalness: 0.0,
            }),
          );
        })()
      : isBoteco
        ? (() => {
            const { map, bumpMap } = createExposedBrickTexture(maxAnisotropy);
            res.trackTex(map);
            res.trackTex(bumpMap);
            return res.trackMat(
              new THREE.MeshStandardMaterial({
                map,
                bumpMap,
                bumpScale: 0.012,
                roughness: 0.88,
                metalness: 0.02,
              }),
            );
          })()
        : res.trackMat(
            new THREE.MeshStandardMaterial(
              isNeon
                ? {
                    color: 0x080512,
                    roughness: 0.92,
                    metalness: 0.02,
                  }
                : isIrish
                  ? {
                      map: res.trackTex(createMossPlasterTexture(maxAnisotropy)),
                      roughness: 0.9,
                      metalness: 0.02,
                    }
                  : {
                      color: 0x121922,
                      roughness: 0.88,
                      metalness: 0.02,
                    },
            ),
          );
  const ceilingMat = res.trackMat(
    new THREE.MeshStandardMaterial(
      isSaloon
        ? {
            map: (() => {
              const t = res.trackTex(createWoodTexture('#2B190D', maxAnisotropy));
              t.repeat.set(5, 5);
              return t;
            })(),
            roughness: 0.86,
            metalness: 0.02,
          }
        : isIzakaya
          ? {
              map: (() => {
                const t = res.trackTex(createWoodTexture('#22160F', maxAnisotropy));
                t.repeat.set(5, 5);
                return t;
              })(),
              roughness: 0.78,
              metalness: 0.03,
            }
          : isNeon
            ? {
                color: 0x05030b,
                roughness: 0.94,
                metalness: 0.02,
              }
            : isBoteco
              ? {
                  color: 0x3a3027,
                  roughness: 0.92,
                  metalness: 0.02,
                }
              : isIrish
                ? {
                    map: (() => {
                      const t = res.trackTex(createWoodTexture('#29140A', maxAnisotropy));
                      t.repeat.set(5, 5);
                      return t;
                    })(),
                    roughness: 0.72,
                    metalness: 0.03,
                  }
                : {
                    color: 0x0d1117,
                    roughness: 0.92,
                    metalness: 0.02,
                  },
    ),
  );
  const brassTrimMat = res.trackMat(
    new THREE.MeshStandardMaterial(
      isNeon
        ? {
            color: 0xcbd5e1,
            roughness: 0.22,
            metalness: 0.92,
            envMapIntensity: 0.95,
          }
        : {
            color: isIrish ? 0xd9a944 : 0xc99f44,
            roughness: isIrish ? 0.24 : 0.26,
            metalness: isIrish ? 0.9 : 0.88,
            envMapIntensity: isIrish ? 1.4 : 1.2,
          },
    ),
  );
  const leatherSofaMat = res.trackMat(
    new THREE.MeshStandardMaterial(
      isSaloon
        ? {
            color: 0x6b3a1e,
            roughness: 0.54,
            metalness: 0.04,
            envMapIntensity: 0.65,
          }
        : isIzakaya
          ? {
              color: 0x262933,
              roughness: 0.88,
              metalness: 0.0,
              envMapIntensity: 0.45,
            }
          : isNeon
            ? {
                color: 0x86195f,
                roughness: 0.42,
                metalness: 0.06,
                envMapIntensity: 0.55,
              }
            : isBoteco
              ? {
                  color: 0x7a3d1e,
                  roughness: 0.42,
                  metalness: 0.04,
                  envMapIntensity: 0.75,
                }
              : isIrish
                ? {
                    map: res.trackTex(createBrownLeatherTexture(maxAnisotropy)),
                    roughness: 0.46,
                    metalness: 0.05,
                    envMapIntensity: 0.85,
                  }
                : {
                    color: 0x451a19,
                    roughness: 0.44,
                    metalness: 0.06,
                    envMapIntensity: 0.9,
                  },
    ),
  );
  const tuftedLeatherMat = isIrish
    ? (() => {
        const { map, bumpMap } = createTuftedLeatherTexture(maxAnisotropy);
        res.trackTex(map);
        res.trackTex(bumpMap);
        return res.trackMat(
          new THREE.MeshStandardMaterial({
            map,
            bumpMap,
            bumpScale: 0.018,
            roughness: 0.44,
            metalness: 0.05,
            envMapIntensity: 0.9,
          }),
        );
      })()
    : leatherSofaMat;

  const warmGlowMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: isSaloon ? 0xffe2ad : isIzakaya ? 0xffecc8 : isBoteco ? 0xffefc9 : isIrish ? 0xffe8b8 : 0xfff1d0,
      emissive: 0xf59e0b,
      emissiveIntensity: isSaloon ? 1.2 : isIzakaya ? 1.05 : isBoteco ? 1.15 : isIrish ? 1.2 : 1.4,
      roughness: 0.35,
    }),
  );
  const darkChromeMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: isSaloon ? 0x1a1715 : isIzakaya ? 0x18181b : isBoteco ? 0x1e2123 : isIrish ? 0x1c1917 : 0x1f242c,
      roughness: isSaloon ? 0.58 : isIzakaya ? 0.52 : isBoteco ? 0.42 : isIrish ? 0.46 : 0.38,
      metalness: isSaloon ? 0.76 : isIzakaya ? 0.78 : isBoteco ? 0.84 : isIrish ? 0.82 : 0.78,
    }),
  );
  const metalAccentMat = isBoteco || isIzakaya || isSaloon ? darkChromeMat : brassTrimMat;
  const greenEnamelMat = isBoteco
    ? res.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x0d6b3b,
          roughness: 0.22,
          metalness: 0.34,
          envMapIntensity: 1.35,
        }),
      )
    : null;

  // 4. Architectural Wainscoting Walls + Vertical Pilasters + Crown Molding (well outside camera orbit)
  const roomHalfX = 6.2;
  const roomHalfZ = 5.4;
  const wainscotH = isSaloon ? 1.42 : isIzakaya ? 1.38 : isBoteco ? 1.42 : isIrish ? 1.48 : 1.25;
  const wallDefs: { w: number; x: number; z: number; rotY: number }[] = [
    { w: roomHalfX * 2, x: 0, z: -roomHalfZ, rotY: 0 },
    { w: roomHalfX * 2, x: 0, z: roomHalfZ, rotY: Math.PI },
    { w: roomHalfZ * 2, x: -roomHalfX, z: 0, rotY: Math.PI / 2 },
    { w: roomHalfZ * 2, x: roomHalfX, z: 0, rotY: -Math.PI / 2 },
  ];

  const sconceShadeGeo = res.trackGeo(
    isSaloon
      ? new THREE.LatheGeometry(
          [
            new THREE.Vector2(0.028, -0.105),
            new THREE.Vector2(0.058, -0.05),
            new THREE.Vector2(0.066, -0.005),
            new THREE.Vector2(0.048, 0.055),
            new THREE.Vector2(0.034, 0.105),
          ],
          14,
        )
      : isIzakaya
        ? new THREE.BoxGeometry(0.11, 0.34, 0.09)
        : isNeon
          ? new THREE.CylinderGeometry(0.018, 0.018, 0.52, 10)
          : new THREE.CylinderGeometry(0.058, 0.088, 0.17, 12),
  );
  const sconceCapGeo = res.trackGeo(
    isSaloon
      ? new THREE.ConeGeometry(0.1, 0.068, 10)
      : isIzakaya
        ? new THREE.BoxGeometry(0.135, 0.025, 0.115)
        : isNeon
          ? new THREE.CylinderGeometry(0.03, 0.03, 0.032, 12)
          : new THREE.ConeGeometry(isBoteco ? 0.115 : 0.078, isBoteco ? 0.06 : 0.055, 14),
  );
  const sconceArmGeo = res.trackGeo(new THREE.BoxGeometry(0.03, 0.03, 0.14));
  const sconcePlateGeo = res.trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.018, 12));
  sconcePlateGeo.rotateX(Math.PI / 2);
  const pilasterGeo = res.trackGeo(
    new THREE.BoxGeometry(isIrish || isSaloon ? 0.13 : 0.11, wainscotH - 0.12, 0.14),
  );
  const upperPilasterGeo = res.trackGeo(
    new THREE.BoxGeometry(
      isIrish || isSaloon ? 0.19 : 0.16,
      4.06 - wainscotH,
      isIrish || isSaloon ? 0.14 : 0.12,
    ),
  );
  const wainscotPanelGeo = res.trackGeo(new THREE.BoxGeometry(1.0, wainscotH - 0.42, 0.024));
  const neonWallPipeGeo = isNeon
    ? res.trackGeo(new THREE.BoxGeometry(0.026, 3.9, 0.026))
    : null;

  const lowPilasterMats: THREE.Matrix4[] = [];
  const highPilasterMats: THREE.Matrix4[] = [];
  const wainscotPanelMats: THREE.Matrix4[] = [];
  const neonWallPipeMats: THREE.Matrix4[] = [];
  const sconcePlateMats: THREE.Matrix4[] = [];
  const sconceArmMats: THREE.Matrix4[] = [];
  const sconceShadeMats: THREE.Matrix4[] = [];
  const sconceAltShadeMats: THREE.Matrix4[] = [];
  const sconceCapMats: THREE.Matrix4[] = [];
  const instDummy = new THREE.Object3D();
  const parentMat4 = new THREE.Matrix4();
  const yAxis = new THREE.Vector3(0, 1, 0);
  const unitScale = new THREE.Vector3(1, 1, 1);

  for (const wd of wallDefs) {
    const wGroup = new THREE.Group();
    wGroup.position.set(wd.x, -0.84, wd.z);
    wGroup.rotation.y = wd.rotY;
    parentMat4.compose(
      new THREE.Vector3(wd.x, -0.84, wd.z),
      new THREE.Quaternion().setFromAxisAngle(yAxis, wd.rotY),
      unitScale,
    );

    // Lower half-wall (glazed azulejo tiles for Boteco, walnut/oak wainscoting otherwise)
    const wainscot = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(wd.w, wainscotH, 0.1)),
      wainscotMat,
    );
    wainscot.position.y = wainscotH * 0.5;
    wGroup.add(wainscot);

    const baseboard = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(wd.w, isIrish ? 0.18 : 0.14, isIrish ? 0.15 : 0.13)),
      baseboardMat,
    );
    baseboard.position.y = isIrish ? 0.09 : 0.07;
    wGroup.add(baseboard);

    if (isNeon && neonCyanMat && neonPinkMat) {
      const chromeRail = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(wd.w, 0.035, 0.135)),
        metalAccentMat,
      );
      chromeRail.position.y = wainscotH + 0.005;
      wGroup.add(chromeRail);

      const stripGeo = res.trackGeo(new THREE.BoxGeometry(wd.w - 0.08, 0.022, 0.022));
      const cyanStrip = new THREE.Mesh(stripGeo, neonCyanMat);
      cyanStrip.position.set(0, wainscotH - 0.022, 0.072);
      wGroup.add(cyanStrip);

      const pinkStrip = new THREE.Mesh(stripGeo, neonPinkMat);
      pinkStrip.position.set(0, wainscotH + 0.056, 0.072);
      wGroup.add(pinkStrip);

      const chromeBase = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(wd.w, 0.028, 0.145)),
        metalAccentMat,
      );
      chromeBase.position.y = 0.018;
      wGroup.add(chromeBase);
    } else if (isSaloon) {
      const saloonLedge = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(wd.w, 0.09, 0.175)),
        darkWalnutMat,
      );
      saloonLedge.position.y = wainscotH + 0.02;
      wGroup.add(saloonLedge);
    } else if (isIzakaya) {
      const slatCapRail = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(wd.w, 0.06, 0.145)),
        darkWalnutMat,
      );
      slatCapRail.position.y = wainscotH + 0.025;
      wGroup.add(slatCapRail);
    } else if (isBoteco) {
      const tileCapRail = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(wd.w, 0.055, 0.14)),
        darkWalnutMat,
      );
      tileCapRail.position.y = wainscotH + 0.022;
      wGroup.add(tileCapRail);
    } else if (isIrish) {
      const chairRail = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(wd.w, 0.075, 0.17)),
        darkWalnutMat,
      );
      chairRail.position.y = wainscotH + 0.01;
      wGroup.add(chairRail);

      const brassDado = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(wd.w, 0.026, 0.155)),
        brassTrimMat,
      );
      brassDado.position.y = wainscotH + 0.056;
      wGroup.add(brassDado);
    } else {
      const dadoRail = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(wd.w, 0.045, 0.14)),
        brassTrimMat,
      );
      dadoRail.position.y = 1.26;
      wGroup.add(dadoRail);
    }

    // Vertical wainscoting stile pilasters & raised panels (keep Izakaya slats / Boteco tiles / Neon continuous)
    const panelCount = Math.round(wd.w / 1.45);
    const stepX = wd.w / panelCount;
    const upperH = 4.06 - wainscotH;
    const upperCenterY = wainscotH + upperH * 0.5;
    instDummy.rotation.set(0, 0, 0);
    for (let i = 0; i <= panelCount; i++) {
      const px = -wd.w * 0.5 + i * stepX;
      const inSaloonDoorSpan = isSaloon && wd.x < 0 && Math.abs(px - 2.15) < 0.82;
      if (
        !inSaloonDoorSpan &&
        ((!isBoteco && !isNeon && !isIzakaya && !isSaloon) ||
          i === 0 ||
          i === panelCount ||
          (isSaloon && i % 2 === 0))
      ) {
        instDummy.scale.set(1, 1, 1);
        instDummy.position.set(px, wainscotH * 0.5, 0.015);
        instDummy.updateMatrix();
        lowPilasterMats.push(parentMat4.clone().multiply(instDummy.matrix));
      }

      if (isNeon && (i === 0 || i === panelCount)) {
        instDummy.scale.set(1, 1, 1);
        instDummy.position.set(px + (i === 0 ? 0.08 : -0.08), 1.98, 0.075);
        instDummy.updateMatrix();
        neonWallPipeMats.push(parentMat4.clone().multiply(instDummy.matrix));
      }

      if (isIrish && i < panelCount) {
        instDummy.scale.set(stepX * 0.72, 1, 1);
        instDummy.position.set(px + stepX * 0.5, wainscotH * 0.52, 0.056);
        instDummy.updateMatrix();
        wainscotPanelMats.push(parentMat4.clone().multiply(instDummy.matrix));
      }

      if (!isBoteco && !inSaloonDoorSpan && i > 0 && i < panelCount && i % 2 === 0) {
        instDummy.scale.set(1, 1, 1);
        instDummy.position.set(px, upperCenterY, 0.01);
        instDummy.updateMatrix();
        highPilasterMats.push(parentMat4.clone().multiply(instDummy.matrix));
      }
    }

    // Upper wall (exposed brick for Boteco, moss plaster for Irish, slate for Classic)
    const upper = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(wd.w, upperH, 0.08)),
      upperWallMat,
    );
    upper.position.y = upperCenterY;
    wGroup.add(upper);

    if (isIrish) {
      const pictureRail = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(wd.w, 0.05, 0.13)),
        darkWalnutMat,
      );
      pictureRail.position.y = 3.48;
      wGroup.add(pictureRail);
    }

    const crown = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(wd.w, isIrish ? 0.16 : isBoteco ? 0.1 : 0.12, isIrish ? 0.22 : isBoteco ? 0.14 : 0.18)),
      darkWalnutMat,
    );
    crown.position.y = isIrish ? 3.96 : 3.98;
    wGroup.add(crown);

    if (isNeon && neonPurpleMat) {
      const coveStrip = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(wd.w - 0.12, 0.024, 0.024)),
        neonPurpleMat,
      );
      coveStrip.position.set(0, 3.89, 0.088);
      wGroup.add(coveStrip);
    }

    // Wall Sconces (clear of posters, scoreboard, dartboard/menu/arcade & backbar)
    instDummy.scale.set(1, 1, 1);
    const sconceOffset = isIrish || isBoteco || isNeon || isIzakaya || isSaloon ? 0.34 : 0.28;
    [-wd.w * sconceOffset, wd.w * sconceOffset].forEach((sx, si) => {
      if (isIzakaya) {
        // Minimalist vertical glowing washi andon box lantern with dark-wood top & bottom caps
        instDummy.position.set(sx, 2.34, 0.105);
        instDummy.updateMatrix();
        sconceShadeMats.push(parentMat4.clone().multiply(instDummy.matrix));

        for (const cy of [2.16, 2.52]) {
          instDummy.position.set(sx, cy, 0.105);
          instDummy.updateMatrix();
          sconceCapMats.push(parentMat4.clone().multiply(instDummy.matrix));
        }
        instDummy.position.set(sx, 2.34, 0.055);
        instDummy.updateMatrix();
        sconceArmMats.push(parentMat4.clone().multiply(instDummy.matrix));
        return;
      }
      if (isNeon) {
        instDummy.position.set(sx, 2.34, 0.12);
        instDummy.updateMatrix();
        (si === 0 ? sconceShadeMats : sconceAltShadeMats).push(parentMat4.clone().multiply(instDummy.matrix));

        for (const cy of [2.07, 2.61]) {
          instDummy.position.set(sx, cy, 0.12);
          instDummy.updateMatrix();
          sconceCapMats.push(parentMat4.clone().multiply(instDummy.matrix));
        }
        instDummy.position.set(sx, 2.34, 0.06);
        instDummy.updateMatrix();
        sconceArmMats.push(parentMat4.clone().multiply(instDummy.matrix));
        return;
      }

      instDummy.position.set(sx, 2.22, 0.055);
      instDummy.updateMatrix();
      sconcePlateMats.push(parentMat4.clone().multiply(instDummy.matrix));

      instDummy.position.set(sx, 2.22, 0.12);
      instDummy.updateMatrix();
      sconceArmMats.push(parentMat4.clone().multiply(instDummy.matrix));

      instDummy.position.set(sx, 2.32, 0.18);
      instDummy.updateMatrix();
      sconceShadeMats.push(parentMat4.clone().multiply(instDummy.matrix));

      if (isIrish || isBoteco || isSaloon) {
        instDummy.position.set(sx, isSaloon ? 2.445 : 2.43, 0.18);
        instDummy.updateMatrix();
        sconceCapMats.push(parentMat4.clone().multiply(instDummy.matrix));
      }
    });

    roomGroup.add(wGroup);
  }
  addInstancedMeshes(pilasterGeo, darkWalnutMat, lowPilasterMats, roomGroup);
  if (highPilasterMats.length > 0) {
    addInstancedMeshes(
      upperPilasterGeo,
      isIzakaya || isSaloon ? darkWalnutMat : wallWoodMat,
      highPilasterMats,
      roomGroup,
    );
  }
  if (wainscotPanelMats.length > 0) {
    addInstancedMeshes(wainscotPanelGeo, darkWalnutMat, wainscotPanelMats, roomGroup);
  }
  if (neonWallPipeGeo && neonPurpleMat && neonWallPipeMats.length > 0) {
    addInstancedMeshes(neonWallPipeGeo, neonPurpleMat, neonWallPipeMats, roomGroup);
  }
  if (sconcePlateMats.length > 0) {
    addInstancedMeshes(sconcePlateGeo, metalAccentMat, sconcePlateMats, roomGroup);
  }
  addInstancedMeshes(sconceArmGeo, metalAccentMat, sconceArmMats, roomGroup);
  addInstancedMeshes(sconceShadeGeo, neonCyanMat ?? warmGlowMat, sconceShadeMats, roomGroup);
  if (neonPinkMat && sconceAltShadeMats.length > 0) {
    addInstancedMeshes(sconceShadeGeo, neonPinkMat, sconceAltShadeMats, roomGroup);
  }
  if (sconceCapMats.length > 0) {
    addInstancedMeshes(
      sconceCapGeo,
      isIzakaya ? darkWalnutMat : greenEnamelMat ?? metalAccentMat,
      sconceCapMats,
      roomGroup,
    );
  }

  // 4b. Coffered / Beamed Ceiling above the chandelier (y = 3.20)
  const ceilingGroup = new THREE.Group();
  ceilingGroup.name = 'clubCeiling';

  const ceiling = new THREE.Mesh(
    res.trackGeo(new THREE.PlaneGeometry(roomHalfX * 2, roomHalfZ * 2)),
    ceilingMat,
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 3.22;
  ceilingGroup.add(ceiling);

  const beamThick = isSaloon ? 0.24 : isIrish ? 0.22 : isBoteco ? 0.13 : 0.14;
  const beamWidth = isSaloon ? 0.22 : isIrish ? 0.24 : isBoteco ? 0.13 : 0.18;
  const beamY = 3.22 - beamThick * 0.45;
  const beamXGeo = res.trackGeo(new THREE.BoxGeometry(roomHalfX * 2, beamThick, beamWidth));
  for (const bz of [-3.2, -1.1, 1.1, 3.2]) {
    const beam = new THREE.Mesh(beamXGeo, darkWalnutMat);
    beam.position.set(0, beamY, bz);
    ceilingGroup.add(beam);
  }
  const beamZGeo = res.trackGeo(new THREE.BoxGeometry(beamWidth, beamThick, roomHalfZ * 2));
  for (const bx of [-3.6, 0, 3.6]) {
    const beam = new THREE.Mesh(beamZGeo, darkWalnutMat);
    beam.position.set(bx, beamY, 0);
    ceilingGroup.add(beam);
  }

  const medallion = new THREE.Mesh(
    res.trackGeo(
      isSaloon
        ? new THREE.BoxGeometry(1.36, 0.04, 0.22)
        : isIzakaya
          ? new THREE.BoxGeometry(1.18, 0.048, 0.3)
          : new THREE.CylinderGeometry(isBoteco ? 0.18 : 0.42, isBoteco ? 0.2 : 0.46, 0.04, 24),
    ),
    isIzakaya ? darkWalnutMat : metalAccentMat,
  );
  medallion.position.set(0, beamY - beamThick * 0.42, 0);
  ceilingGroup.add(medallion);

  if (isIzakaya) {
    // Subtle parallel warm-cedar ripado ceiling slats flanking the shoji pendant bay
    const ceilSlatGeo = res.trackGeo(new THREE.BoxGeometry(roomHalfX * 2 - 0.18, 0.058, 0.075));
    const ceilSlatMats: THREE.Matrix4[] = [];
    instDummy.rotation.set(0, 0, 0);
    instDummy.scale.set(1, 1, 1);
    for (const cz of [-2.6, -2.15, -1.7, 1.7, 2.15, 2.6]) {
      instDummy.position.set(0, 3.165, cz);
      instDummy.updateMatrix();
      ceilSlatMats.push(instDummy.matrix.clone());
    }
    addInstancedMeshes(ceilSlatGeo, wallWoodMat, ceilSlatMats, ceilingGroup);
  }

  if (isNeon && neonCyanMat && neonPurpleMat) {
    const medRingGeo = res.trackGeo(new THREE.TorusGeometry(0.47, 0.015, 8, 28));
    medRingGeo.rotateX(Math.PI / 2);
    const medRing = new THREE.Mesh(medRingGeo, neonCyanMat);
    medRing.position.set(0, beamY - beamThick * 0.56, 0);
    ceilingGroup.add(medRing);

    // Geometric synthwave neon ceiling rectangle lining inner coffer beams
    const ceilLongGeo = res.trackGeo(new THREE.BoxGeometry(7.2, 0.022, 0.022));
    for (const cz of [-1.1, 1.1]) {
      const strip = new THREE.Mesh(ceilLongGeo, neonPurpleMat);
      strip.position.set(0, beamY - beamThick * 0.54, cz);
      ceilingGroup.add(strip);
    }
    const ceilShortGeo = res.trackGeo(new THREE.BoxGeometry(0.022, 0.022, 6.4));
    for (const cx of [-3.6, 3.6]) {
      const strip = new THREE.Mesh(ceilShortGeo, neonCyanMat);
      strip.position.set(cx, beamY - beamThick * 0.54, 0);
      ceilingGroup.add(strip);
    }
  }
  roomGroup.add(ceilingGroup);

  // 5. Back-Wall Seating (Wooden Slatted Boteco Bench or Chesterfield Leather Sofa, Z = -4.58)
  const sofaGroup = new THREE.Group();
  sofaGroup.position.set(0, -0.84, -4.58);

  if (isBoteco) {
    // Classic rustic Brazilian wooden bench with slatted backrest & thin caramel vinyl cushions
    const benchSeatPlank = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(2.34, 0.055, 0.62)),
      wallWoodMat,
    );
    benchSeatPlank.position.set(0, 0.39, 0);
    sofaGroup.add(benchSeatPlank);

    const benchLegGeo = res.trackGeo(new THREE.BoxGeometry(0.065, 0.38, 0.065));
    for (const lx of [-1.06, 0, 1.06]) {
      for (const lz of [-0.24, 0.24]) {
        const leg = new THREE.Mesh(benchLegGeo, darkWalnutMat);
        leg.position.set(lx, 0.19, lz);
        sofaGroup.add(leg);
      }
    }

    const postBackGeo = res.trackGeo(new THREE.BoxGeometry(0.06, 0.56, 0.05));
    for (const lx of [-1.06, 0, 1.06]) {
      const post = new THREE.Mesh(postBackGeo, darkWalnutMat);
      post.position.set(lx, 0.67, -0.27);
      sofaGroup.add(post);
    }

    const slatGeo = res.trackGeo(new THREE.BoxGeometry(2.26, 0.12, 0.032));
    for (const sy of [0.56, 0.72, 0.88]) {
      const slat = new THREE.Mesh(slatGeo, wallWoodMat);
      slat.position.set(0, sy, -0.245);
      sofaGroup.add(slat);
    }

    const benchCushionGeo = res.trackGeo(new THREE.BoxGeometry(0.68, 0.08, 0.5));
    for (const cx of [-0.71, 0, 0.71]) {
      const c = new THREE.Mesh(benchCushionGeo, leatherSofaMat);
      c.position.set(cx, 0.455, 0.02);
      sofaGroup.add(c);
    }

    const armRestGeo = res.trackGeo(new THREE.BoxGeometry(0.08, 0.045, 0.58));
    for (const ax of [-1.08, 1.08]) {
      const ar = new THREE.Mesh(armRestGeo, wallWoodMat);
      ar.position.set(ax, 0.6, 0);
      sofaGroup.add(ar);
    }
  } else if (isNeon && neonCyanMat && neonPinkMat) {
    // Sleek 1980s channel-tufted magenta vinyl booth sofa with mirror-chrome trim & cyan underglow
    const plinth = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(2.36, 0.16, 0.88)),
      darkWalnutMat,
    );
    plinth.position.y = 0.08;
    sofaGroup.add(plinth);

    const underGlow = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(2.32, 0.024, 0.024)),
      neonCyanMat,
    );
    underGlow.position.set(0, 0.022, 0.448);
    sofaGroup.add(underGlow);

    const seatBench = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(2.14, 0.18, 0.68)),
      leatherSofaMat,
    );
    seatBench.position.set(0, 0.25, 0.06);
    sofaGroup.add(seatBench);

    const chromePiping = new THREE.Mesh(
      res.trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 2.16, 10)),
      metalAccentMat,
    );
    chromePiping.rotation.z = Math.PI / 2;
    chromePiping.position.set(0, 0.34, 0.4);
    sofaGroup.add(chromePiping);

    const backShell = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(2.36, 0.72, 0.14)),
      darkWalnutMat,
    );
    backShell.position.set(0, 0.52, -0.37);
    sofaGroup.add(backShell);

    // 7 vertical channel-tufted vinyl ribs
    const ribGeo = res.trackGeo(new THREE.CylinderGeometry(0.145, 0.145, 0.62, 12));
    const ribMats: THREE.Matrix4[] = [];
    instDummy.rotation.set(0, 0, 0);
    instDummy.scale.set(1, 1, 0.62);
    for (let i = -3; i <= 3; i++) {
      instDummy.position.set(i * 0.295, 0.54, -0.26);
      instDummy.updateMatrix();
      ribMats.push(instDummy.matrix.clone());
    }
    instDummy.scale.set(1, 1, 1);
    addInstancedMeshes(ribGeo, leatherSofaMat, ribMats, sofaGroup);

    const topNeonBar = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(2.32, 0.024, 0.024)),
      neonPinkMat,
    );
    topNeonBar.position.set(0, 0.895, -0.32);
    sofaGroup.add(topNeonBar);

    const armFrameGeo = res.trackGeo(new THREE.BoxGeometry(0.11, 0.42, 0.84));
    const armPadGeo = res.trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.84, 12));
    armPadGeo.rotateX(Math.PI / 2);
    const armPipeGeo = res.trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.86, 10));
    armPipeGeo.rotateX(Math.PI / 2);
    for (const ax of [-1.12, 1.12]) {
      const af = new THREE.Mesh(armFrameGeo, darkWalnutMat);
      af.position.set(ax, 0.36, 0);
      sofaGroup.add(af);

      const ap = new THREE.Mesh(armPadGeo, leatherSofaMat);
      ap.position.set(ax, 0.58, 0);
      sofaGroup.add(ap);

      const tube = new THREE.Mesh(armPipeGeo, metalAccentMat);
      tube.position.set(ax + (ax < 0 ? -0.06 : 0.06), 0.56, 0);
      sofaGroup.add(tube);
    }
  } else if (isIzakaya) {
    // Low minimalist cedar izakaya bench with vertical slatted backrest, under-glow & charcoal-indigo zabuton cushions
    const plinth = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(2.3, 0.24, 0.6)),
      darkWalnutMat,
    );
    plinth.position.set(0, 0.12, -0.02);
    sofaGroup.add(plinth);

    const underGlow = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(2.2, 0.02, 0.02)),
      warmGlowMat,
    );
    underGlow.position.set(0, 0.022, 0.295);
    sofaGroup.add(underGlow);

    const seatPlank = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(2.42, 0.065, 0.72)),
      wallWoodMat,
    );
    seatPlank.position.set(0, 0.272, 0.02);
    sofaGroup.add(seatPlank);

    const backRailGeo = res.trackGeo(new THREE.BoxGeometry(2.38, 0.042, 0.046));
    for (const ry of [0.34, 0.8]) {
      const rail = new THREE.Mesh(backRailGeo, darkWalnutMat);
      rail.position.set(0, ry, -0.31);
      sofaGroup.add(rail);
    }

    const backSlatGeo = res.trackGeo(new THREE.BoxGeometry(0.046, 0.44, 0.026));
    const backSlatMats: THREE.Matrix4[] = [];
    instDummy.rotation.set(0, 0, 0);
    instDummy.scale.set(1, 1, 1);
    for (let i = -10; i <= 10; i++) {
      instDummy.position.set(i * 0.11, 0.57, -0.31);
      instDummy.updateMatrix();
      backSlatMats.push(instDummy.matrix.clone());
    }
    addInstancedMeshes(backSlatGeo, wallWoodMat, backSlatMats, sofaGroup);

    const sideRailGeo = res.trackGeo(new THREE.BoxGeometry(0.056, 0.18, 0.66));
    for (const ax of [-1.17, 1.17]) {
      const sr = new THREE.Mesh(sideRailGeo, wallWoodMat);
      sr.position.set(ax, 0.395, 0.01);
      sofaGroup.add(sr);
    }

    const zabutonGeo = res.trackGeo(new THREE.BoxGeometry(0.66, 0.085, 0.54));
    for (const cx of [-0.72, 0, 0.72]) {
      const zc = new THREE.Mesh(zabutonGeo, leatherSofaMat);
      zc.position.set(cx, 0.348, 0.03);
      sofaGroup.add(zc);
    }
  } else if (isSaloon) {
    // Rugged Old West rough-timber & saddle-brown leather saloon bench with wrought-iron bolt studs
    const legGeo = res.trackGeo(new THREE.BoxGeometry(0.09, 0.34, 0.09));
    for (const lx of [-1.06, 0, 1.06]) {
      for (const lz of [-0.3, 0.3]) {
        const leg = new THREE.Mesh(legGeo, darkWalnutMat);
        leg.position.set(lx, 0.17, lz);
        sofaGroup.add(leg);
      }
    }
    const stretcher = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(2.16, 0.065, 0.065)),
      darkWalnutMat,
    );
    stretcher.position.set(0, 0.12, -0.3);
    sofaGroup.add(stretcher);

    const seatSlab = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(2.38, 0.075, 0.78)),
      wallWoodMat,
    );
    seatSlab.position.set(0, 0.34, 0.02);
    sofaGroup.add(seatSlab);

    const backPlanks = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(2.26, 0.52, 0.055)),
      wainscotMat,
    );
    backPlanks.position.set(0, 0.64, -0.32);
    sofaGroup.add(backPlanks);

    const backRailGeo = res.trackGeo(new THREE.BoxGeometry(2.4, 0.08, 0.095));
    for (const ry of [0.4, 0.9]) {
      const rail = new THREE.Mesh(backRailGeo, darkWalnutMat);
      rail.position.set(0, ry, -0.32);
      sofaGroup.add(rail);
    }
    const backPostGeo = res.trackGeo(new THREE.BoxGeometry(0.095, 0.62, 0.1));
    for (const px of [-1.14, 0, 1.14]) {
      const post = new THREE.Mesh(backPostGeo, darkWalnutMat);
      post.position.set(px, 0.66, -0.32);
      sofaGroup.add(post);
    }

    const cushionGeo = res.trackGeo(new THREE.BoxGeometry(0.68, 0.12, 0.62));
    for (const cx of [-0.71, 0, 0.71]) {
      const seat = new THREE.Mesh(cushionGeo, leatherSofaMat);
      seat.position.set(cx, 0.435, 0.05);
      sofaGroup.add(seat);
    }

    const armTopGeo = res.trackGeo(new THREE.BoxGeometry(0.11, 0.075, 0.78));
    const armPostGeo = res.trackGeo(new THREE.BoxGeometry(0.085, 0.24, 0.085));
    for (const ax of [-1.14, 1.14]) {
      const armTop = new THREE.Mesh(armTopGeo, darkWalnutMat);
      armTop.position.set(ax, 0.6, 0.02);
      sofaGroup.add(armTop);

      const armPost = new THREE.Mesh(armPostGeo, darkWalnutMat);
      armPost.position.set(ax, 0.46, 0.31);
      sofaGroup.add(armPost);
    }

    const studGeo = res.trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 8));
    studGeo.rotateX(Math.PI / 2);
    const studMats: THREE.Matrix4[] = [];
    instDummy.rotation.set(0, 0, 0);
    instDummy.scale.set(1, 1, 1);
    for (const sx of [-1.14, 0, 1.14]) {
      for (const sy of [0.4, 0.9]) {
        instDummy.position.set(sx, sy, -0.268);
        instDummy.updateMatrix();
        studMats.push(instDummy.matrix.clone());
      }
    }
    for (const sx of [-1.06, -0.53, 0, 0.53, 1.06]) {
      instDummy.position.set(sx, 0.34, 0.414);
      instDummy.updateMatrix();
      studMats.push(instDummy.matrix.clone());
    }
    addInstancedMeshes(studGeo, darkChromeMat, studMats, sofaGroup);
  } else {
    const sofaBase = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(2.35, 0.14, 0.88)),
      darkWalnutMat,
    );
    sofaBase.position.y = 0.11;
    sofaGroup.add(sofaBase);

    if (isIrish) {
      // Tufted lower leather rail + subtle brass tack strip
      const frontRail = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(2.02, 0.11, 0.03)),
        leatherSofaMat,
      );
      frontRail.position.set(0, 0.14, 0.435);
      sofaGroup.add(frontRail);

      const studGeo = res.trackGeo(new THREE.SphereGeometry(0.011, 8, 8));
      const studMats: THREE.Matrix4[] = [];
      instDummy.rotation.set(0, 0, 0);
      instDummy.scale.set(1, 1, 1);
      for (let i = -7; i <= 7; i++) {
        instDummy.position.set(i * 0.135, 0.1, 0.452);
        instDummy.updateMatrix();
        studMats.push(instDummy.matrix.clone());
      }
      addInstancedMeshes(studGeo, brassTrimMat, studMats, sofaGroup);
    }

    const sofaLegGeo = res.trackGeo(new THREE.CylinderGeometry(0.032, 0.02, 0.08, 10));
    for (const lx of [-1.08, 1.08]) {
      for (const lz of [-0.36, 0.36]) {
        const leg = new THREE.Mesh(sofaLegGeo, brassTrimMat);
        leg.position.set(lx, 0.04, lz);
        sofaGroup.add(leg);
      }
    }

    // 3 Seat Cushions + Tufted Backrest + Rolled Armrests
    const cushionGeo = res.trackGeo(new THREE.BoxGeometry(0.66, 0.16, 0.68));
    for (const cx of [-0.68, 0, 0.68]) {
      const seat = new THREE.Mesh(cushionGeo, leatherSofaMat);
      seat.position.set(cx, 0.26, 0.06);
      sofaGroup.add(seat);
    }
    const backrest = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(2.32, 0.64, 0.22)),
      tuftedLeatherMat,
    );
    backrest.position.set(0, 0.49, -0.32);
    sofaGroup.add(backrest);

    if (isIrish) {
      // Rounded Chesterfield top crest roll along backrest
      const topRollGeo = res.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 2.34, 14));
      topRollGeo.rotateZ(Math.PI / 2);
      const topRoll = new THREE.Mesh(topRollGeo, leatherSofaMat);
      topRoll.position.set(0, 0.79, -0.32);
      sofaGroup.add(topRoll);
    }

    const armGeo = res.trackGeo(new THREE.CylinderGeometry(0.145, 0.145, 0.86, 16));
    armGeo.rotateX(Math.PI / 2);
    const armFrontTrimGeo = res.trackGeo(new THREE.TorusGeometry(0.128, 0.011, 8, 14));
    for (const ax of [-1.08, 1.08]) {
      const arm = new THREE.Mesh(armGeo, leatherSofaMat);
      arm.position.set(ax, 0.43, 0);
      sofaGroup.add(arm);

      const armFrontTrim = new THREE.Mesh(armFrontTrimGeo, brassTrimMat);
      armFrontTrim.position.set(ax, 0.43, 0.43);
      sofaGroup.add(armFrontTrim);
    }
  }
  roomGroup.add(sofaGroup);

  // Shared Drinkware (whiskey glasses for Classic Club; tulip pints + creamy foam for Irish Pub)
  const glassGeo = res.trackGeo(new THREE.CylinderGeometry(0.032, 0.026, 0.075, 12));
  const amberGlassMat = res.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xd97706,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      envMapIntensity: 1.5,
    }),
  );

  const pintProfile = [
    new THREE.Vector2(0.028, 0.0),
    new THREE.Vector2(0.03, 0.04),
    new THREE.Vector2(0.041, 0.105),
    new THREE.Vector2(0.038, 0.135),
  ];
  const pintBodyGeo = isIrish ? res.trackGeo(new THREE.LatheGeometry(pintProfile, 14)) : null;
  const pintFoamGeo = isIrish ? res.trackGeo(new THREE.CylinderGeometry(0.038, 0.039, 0.026, 14)) : null;
  const coasterGeo = isIrish ? res.trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.005, 14)) : null;
  const stoutMat = isIrish
    ? res.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x160c07,
          roughness: 0.09,
          metalness: 0.06,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
        }),
      )
    : null;
  const foamMat = isIrish
    ? res.trackMat(new THREE.MeshStandardMaterial({ color: 0xf6ead0, roughness: 0.82, metalness: 0.0 }))
    : null;

  const amberPintMats: THREE.Matrix4[] = [];
  const stoutPintMats: THREE.Matrix4[] = [];
  const foamMats: THREE.Matrix4[] = [];
  const coasterMats: THREE.Matrix4[] = [];
  const queuePint = (wx: number, wy: number, wz: number, isStout: boolean) => {
    instDummy.rotation.set(0, 0, 0);
    instDummy.scale.set(1, 1, 1);
    instDummy.position.set(wx, wy + 0.0025, wz);
    instDummy.updateMatrix();
    coasterMats.push(instDummy.matrix.clone());

    instDummy.position.set(wx, wy + 0.005, wz);
    instDummy.updateMatrix();
    (isStout ? stoutPintMats : amberPintMats).push(instDummy.matrix.clone());

    instDummy.position.set(wx, wy + 0.148, wz);
    instDummy.updateMatrix();
    foamMats.push(instDummy.matrix.clone());
  };

  const martiniProfile = [
    new THREE.Vector2(0.03, 0.0),
    new THREE.Vector2(0.03, 0.004),
    new THREE.Vector2(0.004, 0.008),
    new THREE.Vector2(0.004, 0.075),
    new THREE.Vector2(0.046, 0.135),
    new THREE.Vector2(0.043, 0.135),
    new THREE.Vector2(0.005, 0.08),
  ];
  const martiniGeo = isNeon ? res.trackGeo(new THREE.LatheGeometry(martiniProfile, 14)) : null;
  const martiniLiqGeo = isNeon ? res.trackGeo(new THREE.ConeGeometry(0.036, 0.042, 12)) : null;
  if (martiniLiqGeo) martiniLiqGeo.rotateX(Math.PI);
  const martiniGlassMat = isNeon
    ? res.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xe2e8f0,
          roughness: 0.06,
          metalness: 0.1,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.5,
          depthWrite: false,
        }),
      )
    : null;
  const martiniMats: THREE.Matrix4[] = [];
  const martiniCyanMats: THREE.Matrix4[] = [];
  const martiniPinkMats: THREE.Matrix4[] = [];
  const queueMartini = (wx: number, wy: number, wz: number, isCyan: boolean) => {
    instDummy.rotation.set(0, 0, 0);
    instDummy.scale.set(1, 1, 1);
    instDummy.position.set(wx, wy, wz);
    instDummy.updateMatrix();
    martiniMats.push(instDummy.matrix.clone());

    instDummy.position.set(wx, wy + 0.106, wz);
    instDummy.updateMatrix();
    (isCyan ? martiniCyanMats : martiniPinkMats).push(instDummy.matrix.clone());
  };

  const tokkuriProfile = [
    new THREE.Vector2(0.022, 0.0),
    new THREE.Vector2(0.028, 0.022),
    new THREE.Vector2(0.032, 0.055),
    new THREE.Vector2(0.026, 0.088),
    new THREE.Vector2(0.013, 0.112),
    new THREE.Vector2(0.016, 0.132),
    new THREE.Vector2(0.012, 0.132),
  ];
  const tokkuriGeo = isIzakaya ? res.trackGeo(new THREE.LatheGeometry(tokkuriProfile, 14)) : null;
  const ochokoGeo = isIzakaya ? res.trackGeo(new THREE.CylinderGeometry(0.022, 0.015, 0.036, 12)) : null;
  const sakeCoasterGeo = isIzakaya ? res.trackGeo(new THREE.BoxGeometry(0.072, 0.008, 0.072)) : null;
  const tokkuriMats: THREE.Matrix4[] = [];
  const ochokoMats: THREE.Matrix4[] = [];
  const sakeCoasterMats: THREE.Matrix4[] = [];
  const queueSakeSet = (wx: number, wy: number, wz: number) => {
    instDummy.rotation.set(0, 0, 0);
    instDummy.scale.set(1, 1, 1);
    instDummy.position.set(wx, wy + 0.004, wz);
    instDummy.updateMatrix();
    sakeCoasterMats.push(instDummy.matrix.clone());

    instDummy.position.set(wx, wy + 0.008, wz);
    instDummy.updateMatrix();
    tokkuriMats.push(instDummy.matrix.clone());

    for (const [ox, oz] of [
      [0.068, 0.028],
      [-0.062, 0.044],
    ]) {
      instDummy.position.set(wx + ox, wy + 0.018, wz + oz);
      instDummy.updateMatrix();
      ochokoMats.push(instDummy.matrix.clone());
    }
  };

  // Two Round Cocktail Bistro Tables flanking the sofa
  const bistroTopGeo = res.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.032, 20));
  const bistroRimGeo = res.trackGeo(new THREE.TorusGeometry(0.32, 0.01, 8, 20));
  bistroRimGeo.rotateX(Math.PI / 2);
  const bistroStemGeo = res.trackGeo(new THREE.CylinderGeometry(0.028, 0.035, 0.64, 12));
  const bistroFootGeo = res.trackGeo(new THREE.CylinderGeometry(0.08, 0.22, 0.04, 16));
  const chromeOrDarkBaseMat = isNeon ? metalAccentMat : darkChromeMat;

  const bistroCoords: [number, number][] = [
    [-1.78, -4.45],
    [1.78, -4.45],
  ];
  bistroCoords.forEach(([tx, tz], idx) => {
    const bTable = new THREE.Group();
    bTable.position.set(tx, -0.84, tz);

    const top = new THREE.Mesh(bistroTopGeo, wallWoodMat);
    top.position.y = 0.65;
    bTable.add(top);

    const rim = new THREE.Mesh(bistroRimGeo, metalAccentMat);
    rim.position.y = 0.65;
    bTable.add(rim);

    const stem = new THREE.Mesh(bistroStemGeo, metalAccentMat);
    stem.position.y = 0.33;
    bTable.add(stem);

    const foot = new THREE.Mesh(bistroFootGeo, chromeOrDarkBaseMat);
    foot.position.y = 0.02;
    bTable.add(foot);

    if (isIrish) {
      queuePint(tx + 0.05, -0.84 + 0.666, tz + 0.04, idx === 0);
    } else if (isNeon) {
      if (neonCyanMat && neonPinkMat) {
        const underRing = new THREE.Mesh(bistroRimGeo, idx === 0 ? neonCyanMat : neonPinkMat);
        underRing.position.y = 0.625;
        underRing.scale.setScalar(0.95);
        bTable.add(underRing);
      }
      queueMartini(tx + 0.06, -0.84 + 0.666, tz + 0.04, idx === 0);
    } else if (isIzakaya) {
      queueSakeSet(tx + 0.05, -0.84 + 0.666, tz + 0.03);
    } else if (!isBoteco) {
      const glass = new THREE.Mesh(glassGeo, amberGlassMat);
      glass.position.set(0.05, 0.7, 0.04);
      bTable.add(glass);
    }

    roomGroup.add(bTable);
  });

  // 6. Bar Counter, Stools & Backbar along Right Wall (X = +5.28)
  const barGroup = new THREE.Group();
  barGroup.position.set(5.28, -0.84, 0);

  const barLen = isIrish || isNeon || isIzakaya || isSaloon ? 3.8 : isBoteco ? 3.4 : 3.1;
  const barDepth = isIrish || isNeon || isIzakaya || isSaloon ? 0.72 : 0.68;
  const barBodyH = isIrish || isNeon || isIzakaya || isSaloon ? 1.04 : isBoteco ? 1.0 : 1.02;

  const barBody = new THREE.Mesh(
    res.trackGeo(new THREE.BoxGeometry(barDepth, barBodyH, barLen)),
    isIzakaya || isSaloon ? wainscotMat : isBoteco ? wallWoodMat : darkWalnutMat,
  );
  barBody.position.y = barBodyH * 0.5;
  barGroup.add(barBody);

  const counterW = isSaloon ? 0.96 : isIrish || isNeon || isIzakaya ? 0.94 : isBoteco ? 0.86 : 0.84;
  const counterH = isSaloon ? 0.075 : isIzakaya ? 0.072 : isIrish || isNeon ? 0.068 : isBoteco ? 0.056 : 0.06;
  const counterLen = isSaloon ? 3.98 : isIrish || isNeon || isIzakaya ? 3.96 : isBoteco ? 3.56 : 3.24;
  const counterY = barBodyH + counterH * 0.5;
  const counterTopY = barBodyH + counterH;

  const barCounter = new THREE.Mesh(
    res.trackGeo(new THREE.BoxGeometry(counterW, counterH, counterLen)),
    isBoteco ? darkWalnutMat : wallWoodMat,
  );
  barCounter.position.set(isIrish ? -0.05 : -0.04, counterY, 0);
  barGroup.add(barCounter);

  const barCounterTrim = new THREE.Mesh(
    res.trackGeo(new THREE.BoxGeometry(counterW + 0.02, 0.02, counterLen + 0.02)),
    metalAccentMat,
  );
  barCounterTrim.position.set(isIrish ? -0.05 : -0.04, barBodyH + 0.004, 0);
  barGroup.add(barCounterTrim);

  const footRailX = isIrish ? -0.48 : -0.46;
  const footRail = new THREE.Mesh(
    res.trackGeo(new THREE.CylinderGeometry(0.019, 0.019, barLen - 0.1, 12)),
    metalAccentMat,
  );
  footRail.rotation.x = Math.PI / 2;
  footRail.position.set(footRailX, 0.18, 0);
  barGroup.add(footRail);

  const pubSignTex = isIrish ? res.trackTex(createPubSignTexture(maxAnisotropy)) : null;
  const botecoSignTex = isBoteco ? res.trackTex(createBotecoSignTexture(maxAnisotropy)) : null;
  const neonSignTex = isNeon ? res.trackTex(createNeonSignTexture(maxAnisotropy)) : null;
  const izakayaSignTex = isIzakaya ? res.trackTex(createIzakayaSignTexture(maxAnisotropy)) : null;
  const saloonSignTex = isSaloon ? res.trackTex(createSaloonSignTexture(maxAnisotropy)) : null;

  if (isIrish) {
    // Brass kickplate & recessed paneled oak front facade
    const kickplate = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.02, 0.11, barLen - 0.04)),
      brassTrimMat,
    );
    kickplate.position.set(-barDepth * 0.5 - 0.002, 0.055, 0);
    barGroup.add(kickplate);

    const frontPanelGeo = res.trackGeo(new THREE.BoxGeometry(0.026, 0.66, 0.56));
    const frontBeadGeo = res.trackGeo(new THREE.BoxGeometry(0.012, 0.58, 0.48));
    const frontPanelMats: THREE.Matrix4[] = [];
    const frontBeadMats: THREE.Matrix4[] = [];
    instDummy.rotation.set(0, 0, 0);
    instDummy.scale.set(1, 1, 1);
    for (const pz of [-1.4, -0.7, 0, 0.7, 1.4]) {
      instDummy.position.set(-barDepth * 0.5 - 0.008, 0.55, pz);
      instDummy.updateMatrix();
      frontPanelMats.push(instDummy.matrix.clone());

      instDummy.position.set(-barDepth * 0.5 - 0.018, 0.55, pz);
      instDummy.updateMatrix();
      frontBeadMats.push(instDummy.matrix.clone());
    }
    addInstancedMeshes(frontPanelGeo, wallWoodMat, frontPanelMats, barGroup);
    addInstancedMeshes(frontBeadGeo, darkWalnutMat, frontBeadMats, barGroup);

    // Footrail support brackets
    const bracketGeo = res.trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 8));
    bracketGeo.rotateZ(Math.PI / 2);
    const bracketMats: THREE.Matrix4[] = [];
    for (const bz of [-1.4, -0.47, 0.47, 1.4]) {
      instDummy.position.set(-0.42, 0.18, bz);
      instDummy.updateMatrix();
      bracketMats.push(instDummy.matrix.clone());
    }
    addInstancedMeshes(bracketGeo, brassTrimMat, bracketMats, barGroup);

    // Hero Composite Brass Draft Beer Tap Tower (T-Bridge Font) facing -X toward the table
    const polishedBrassMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xebc25c,
        roughness: 0.16,
        metalness: 0.94,
        envMapIntensity: 1.65,
      }),
    );

    // Recessed brass drip tray + dark slotted grate beneath spouts
    const dripPan = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.18, 0.02, 1.08)),
      polishedBrassMat,
    );
    dripPan.position.set(-0.22, counterTopY + 0.01, 0);
    barGroup.add(dripPan);

    const dripGrate = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.14, 0.008, 1.02)),
      darkChromeMat,
    );
    dripGrate.position.set(-0.22, counterTopY + 0.022, 0);
    barGroup.add(dripGrate);

    // Twin turned brass pedestal columns (LatheGeometry)
    const colProfile = [
      new THREE.Vector2(0.072, 0.0),
      new THREE.Vector2(0.072, 0.018),
      new THREE.Vector2(0.048, 0.036),
      new THREE.Vector2(0.054, 0.052),
      new THREE.Vector2(0.036, 0.072),
      new THREE.Vector2(0.034, 0.295),
      new THREE.Vector2(0.048, 0.315),
      new THREE.Vector2(0.038, 0.335),
      new THREE.Vector2(0.044, 0.37),
    ];
    const colGeo = res.trackGeo(new THREE.LatheGeometry(colProfile, 18));
    const colCapGeo = res.trackGeo(new THREE.SphereGeometry(0.042, 14, 14));
    for (const cz of [-0.38, 0.38]) {
      const col = new THREE.Mesh(colGeo, polishedBrassMat);
      col.position.set(-0.08, counterTopY, cz);
      barGroup.add(col);

      const cap = new THREE.Mesh(colCapGeo, polishedBrassMat);
      cap.position.set(-0.08, counterTopY + 0.388, cz);
      barGroup.add(cap);
    }

    // Horizontal brass manifold bridge + end finials + center pub medallion
    const bridgeY = counterTopY + 0.33;
    const bridgeGeo = res.trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.92, 16));
    bridgeGeo.rotateX(Math.PI / 2);
    const bridge = new THREE.Mesh(bridgeGeo, polishedBrassMat);
    bridge.position.set(-0.08, bridgeY, 0);
    barGroup.add(bridge);

    const endFinialGeo = res.trackGeo(new THREE.SphereGeometry(0.036, 12, 12));
    for (const fz of [-0.46, 0.46]) {
      const ef = new THREE.Mesh(endFinialGeo, polishedBrassMat);
      ef.position.set(-0.08, bridgeY, fz);
      barGroup.add(ef);
    }

    const crestGeo = res.trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.016, 16));
    crestGeo.rotateZ(Math.PI / 2);
    const crest = new THREE.Mesh(crestGeo, polishedBrassMat);
    crest.position.set(-0.112, bridgeY + 0.036, 0);
    barGroup.add(crest);

    // 5 individual brass beer faucets, spouts, turned tap handles & colored enamel tap badges
    const shankGeo = res.trackGeo(new THREE.CylinderGeometry(0.019, 0.022, 0.048, 12));
    shankGeo.rotateZ(Math.PI / 2);
    const faucetBodyGeo = res.trackGeo(new THREE.BoxGeometry(0.068, 0.036, 0.032));
    const spoutGeo = res.trackGeo(new THREE.CylinderGeometry(0.012, 0.0085, 0.068, 10));
    const handleProfile = [
      new THREE.Vector2(0.008, 0.0),
      new THREE.Vector2(0.012, 0.03),
      new THREE.Vector2(0.016, 0.095),
      new THREE.Vector2(0.022, 0.165),
      new THREE.Vector2(0.017, 0.205),
      new THREE.Vector2(0.006, 0.215),
    ];
    const handleGeo = res.trackGeo(new THREE.LatheGeometry(handleProfile, 12));
    const badgeGeo = res.trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.009, 14));
    badgeGeo.rotateZ(Math.PI / 2);

    const shankMats: THREE.Matrix4[] = [];
    const faucetMats: THREE.Matrix4[] = [];
    const spoutMats: THREE.Matrix4[] = [];
    const handleMats: THREE.Matrix4[] = [];
    const badgeColors = [0x141210, 0x991b1b, 0xd97706, 0x15803d, 0xf3e4c0];
    const tapZs = [-0.3, -0.15, 0, 0.15, 0.3];

    tapZs.forEach((tz, ti) => {
      instDummy.rotation.set(0, 0, 0);
      instDummy.scale.set(1, 1, 1);
      instDummy.position.set(-0.125, bridgeY, tz);
      instDummy.updateMatrix();
      shankMats.push(instDummy.matrix.clone());

      instDummy.position.set(-0.166, bridgeY, tz);
      instDummy.updateMatrix();
      faucetMats.push(instDummy.matrix.clone());

      instDummy.rotation.set(0, 0, -0.18);
      instDummy.position.set(-0.198, bridgeY - 0.038, tz);
      instDummy.updateMatrix();
      spoutMats.push(instDummy.matrix.clone());

      instDummy.rotation.set(0, 0, -0.2);
      instDummy.position.set(-0.17, bridgeY + 0.018, tz);
      instDummy.updateMatrix();
      handleMats.push(instDummy.matrix.clone());

      const badgeMat = res.trackMat(
        new THREE.MeshStandardMaterial({
          color: badgeColors[ti],
          roughness: 0.25,
          metalness: 0.18,
        }),
      );
      const badge = new THREE.Mesh(badgeGeo, badgeMat);
      badge.position.set(-0.161, bridgeY + 0.175, tz);
      badge.rotation.z = -0.2;
      barGroup.add(badge);
    });
    addInstancedMeshes(shankGeo, polishedBrassMat, shankMats, barGroup);
    addInstancedMeshes(faucetBodyGeo, polishedBrassMat, faucetMats, barGroup);
    addInstancedMeshes(spoutGeo, polishedBrassMat, spoutMats, barGroup);
    addInstancedMeshes(handleGeo, polishedBrassMat, handleMats, barGroup);

    // Poured pint glasses resting on the bar counter
    queuePint(5.28 - 0.28, -0.84 + counterTopY, -0.95, true);
    queuePint(5.28 - 0.22, -0.84 + counterTopY, 0.88, false);

    // Grand Illuminated 3-Tier Backbar against X = +6.15 wall
    const backbar = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.32, 2.38, 3.68)),
      darkWalnutMat,
    );
    backbar.position.set(0.7, 1.19, 0);
    barGroup.add(backbar);

    const backbarCrown = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.42, 0.14, 3.84)),
      wallWoodMat,
    );
    backbarCrown.position.set(0.66, 2.42, 0);
    barGroup.add(backbarCrown);

    const backbarGlowMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffdf9e,
        emissive: 0xd97706,
        emissiveIntensity: 1.05,
        roughness: 0.35,
      }),
    );
    const backGlowStrip = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.03, 1.18, 3.3)),
      backbarGlowMat,
    );
    backGlowStrip.position.set(0.535, 1.66, 0);
    barGroup.add(backGlowStrip);

    const shelfGeo = res.trackGeo(new THREE.BoxGeometry(0.22, 0.03, 3.34));
    const railGeo = res.trackGeo(new THREE.BoxGeometry(0.012, 0.012, 3.32));
    const bottleProfile = [
      new THREE.Vector2(0.034, 0.0),
      new THREE.Vector2(0.035, 0.14),
      new THREE.Vector2(0.024, 0.18),
      new THREE.Vector2(0.012, 0.2),
      new THREE.Vector2(0.012, 0.255),
      new THREE.Vector2(0.014, 0.265),
    ];
    const bottleGeo = res.trackGeo(new THREE.LatheGeometry(bottleProfile, 10));
    const bMatGreen = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.14, metalness: 0.12 }),
    );
    const bMatAmber = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.14, metalness: 0.12 }),
    );
    const bMatDark = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2b160b, roughness: 0.16, metalness: 0.1 }),
    );
    const bMatsG: THREE.Matrix4[] = [];
    const bMatsA: THREE.Matrix4[] = [];
    const bMatsD: THREE.Matrix4[] = [];

    const shelfYs = [1.12, 1.48, 1.84];
    shelfYs.forEach((sy, sIdx) => {
      const shelf = new THREE.Mesh(shelfGeo, wallWoodMat);
      shelf.position.set(0.49, sy, 0);
      barGroup.add(shelf);

      const rail = new THREE.Mesh(railGeo, brassTrimMat);
      rail.position.set(0.39, sy + 0.042, 0);
      barGroup.add(rail);

      for (let bi = -4; bi <= 4; bi++) {
        instDummy.rotation.set(0, 0, 0);
        instDummy.scale.set(1, 0.92 + ((Math.abs(bi * 3 + sIdx) % 3) * 0.08), 1);
        instDummy.position.set(0.47, sy + 0.015, bi * 0.34);
        instDummy.updateMatrix();
        const pick = Math.abs(bi + sIdx * 2) % 3;
        (pick === 0 ? bMatsG : pick === 1 ? bMatsA : bMatsD).push(instDummy.matrix.clone());
      }
    });
    addInstancedMeshes(bottleGeo, bMatGreen, bMatsG, barGroup);
    addInstancedMeshes(bottleGeo, bMatAmber, bMatsA, barGroup);
    addInstancedMeshes(bottleGeo, bMatDark, bMatsD, barGroup);

    // Framed horizontal pub sign above the backbar crown
    if (pubSignTex) {
      const signMat = res.trackMat(
        new THREE.MeshStandardMaterial({ map: pubSignTex, roughness: 0.4 }),
      );
      const signFrame = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(0.05, 0.48, 1.92)),
        darkWalnutMat,
      );
      signFrame.position.set(0.84, 2.78, 0);
      barGroup.add(signFrame);

      const signFace = new THREE.Mesh(res.trackGeo(new THREE.PlaneGeometry(1.82, 0.4)), signMat);
      signFace.rotation.y = -Math.PI / 2;
      signFace.position.set(0.812, 2.78, 0);
      barGroup.add(signFace);
    }
  } else if (isBoteco) {
    // Simple rustic wooden boteco bar: iron baseboard strip, iron footrail brackets, glass estufa de salgados
    const ironKick = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.016, 0.08, barLen - 0.04)),
      darkChromeMat,
    );
    ironKick.position.set(-barDepth * 0.5 - 0.002, 0.04, 0);
    barGroup.add(ironKick);

    const bBracketGeo = res.trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 8));
    bBracketGeo.rotateZ(Math.PI / 2);
    const bBracketMats: THREE.Matrix4[] = [];
    instDummy.rotation.set(0, 0, 0);
    instDummy.scale.set(1, 1, 1);
    for (const bz of [-1.25, 0, 1.25]) {
      instDummy.position.set(-0.4, 0.18, bz);
      instDummy.updateMatrix();
      bBracketMats.push(instDummy.matrix.clone());
    }
    addInstancedMeshes(bBracketGeo, darkChromeMat, bBracketMats, barGroup);

    // Compact classic estufa de salgados on left side of counter (zero transmission)
    const estufaGroup = new THREE.Group();
    estufaGroup.position.set(-0.14, counterTopY, -1.08);
    const steelMat = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb8bec4, roughness: 0.28, metalness: 0.85 }),
    );
    const estufaBase = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.36, 0.04, 0.5)), steelMat);
    estufaBase.position.y = 0.02;
    estufaGroup.add(estufaBase);
    const estufaTop = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.36, 0.03, 0.5)), steelMat);
    estufaTop.position.y = 0.34;
    estufaGroup.add(estufaTop);
    const estufaLight = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.28, 0.012, 0.42)),
      warmGlowMat,
    );
    estufaLight.position.y = 0.318;
    estufaGroup.add(estufaLight);
    const estufaGlassMat = res.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        roughness: 0.08,
        metalness: 0.05,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      }),
    );
    const estufaGlass = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.34, 0.28, 0.48)),
      estufaGlassMat,
    );
    estufaGlass.position.y = 0.18;
    estufaGroup.add(estufaGlass);
    const salgadoMat = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xc97a26, roughness: 0.62, metalness: 0.02 }),
    );
    const salgadoGeo = res.trackGeo(new THREE.ConeGeometry(0.03, 0.055, 8));
    const salgadoMats: THREE.Matrix4[] = [];
    for (const sy of [0.068, 0.185]) {
      const tray = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.28, 0.012, 0.42)), steelMat);
      tray.position.y = sy - 0.024;
      estufaGroup.add(tray);
      for (const sz of [-0.12, 0, 0.12]) {
        instDummy.position.set(-0.04, sy, sz);
        instDummy.rotation.set(0, sz * 2, 0);
        instDummy.updateMatrix();
        salgadoMats.push(instDummy.matrix.clone());
      }
    }
    addInstancedMeshes(salgadoGeo, salgadoMat, salgadoMats, estufaGroup);
    barGroup.add(estufaGroup);

    // Simple low wooden service cabinet + 4 open wooden wall shelves against the brick wall
    const lowCab = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.36, 0.96, 3.3)),
      darkWalnutMat,
    );
    lowCab.position.set(0.68, 0.48, 0);
    barGroup.add(lowCab);

    const shelfGeo = res.trackGeo(new THREE.BoxGeometry(0.22, 0.03, 3.24));
    const shelfBrkGeo = res.trackGeo(new THREE.BoxGeometry(0.18, 0.06, 0.022));
    const shelfBrkMats: THREE.Matrix4[] = [];
    const glowBarGeo = res.trackGeo(new THREE.BoxGeometry(0.02, 0.024, 3.05));

    const bBottleProfile = [
      new THREE.Vector2(0.034, 0.0),
      new THREE.Vector2(0.035, 0.145),
      new THREE.Vector2(0.023, 0.19),
      new THREE.Vector2(0.012, 0.215),
      new THREE.Vector2(0.012, 0.27),
      new THREE.Vector2(0.014, 0.28),
    ];
    const bBottleGeo = res.trackGeo(new THREE.LatheGeometry(bBottleProfile, 10));
    const bLabelGeo = res.trackGeo(new THREE.CylinderGeometry(0.0365, 0.0365, 0.068, 10, 1, true));
    const greenBottleMat = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0f7a43, roughness: 0.12, metalness: 0.1, envMapIntensity: 1.4 }),
    );
    const amberBottleMat = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xc96a0b, roughness: 0.12, metalness: 0.1, envMapIntensity: 1.4 }),
    );
    const labelMat = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf4e8c8, roughness: 0.72, metalness: 0.0 }),
    );
    const greenMats: THREE.Matrix4[] = [];
    const amberMats: THREE.Matrix4[] = [];
    const labelMats: THREE.Matrix4[] = [];

    const shelfYs = [1.18, 1.54, 1.9, 2.26];
    instDummy.rotation.set(0, 0, 0);
    shelfYs.forEach((sy, sIdx) => {
      const shelf = new THREE.Mesh(shelfGeo, wallWoodMat);
      shelf.position.set(0.75, sy, 0);
      barGroup.add(shelf);

      for (const bz of [-1.2, 0, 1.2]) {
        instDummy.scale.set(1, 1, 1);
        instDummy.position.set(0.77, sy - 0.045, bz);
        instDummy.updateMatrix();
        shelfBrkMats.push(instDummy.matrix.clone());
      }

      if (sIdx === 1 || sIdx === 2) {
        const gBar = new THREE.Mesh(glowBarGeo, warmGlowMat);
        gBar.position.set(0.84, sy - 0.024, 0);
        barGroup.add(gBar);
      }

      for (let bi = -4; bi <= 4; bi++) {
        const scaleY = 0.94 + (Math.abs(bi * 5 + sIdx) % 3) * 0.06;
        const bz = bi * 0.34;
        instDummy.scale.set(1, scaleY, 1);
        instDummy.position.set(0.73, sy + 0.015, bz);
        instDummy.updateMatrix();
        const isGreen = (Math.abs(bi + sIdx) % 2) === 0;
        (isGreen ? greenMats : amberMats).push(instDummy.matrix.clone());

        instDummy.scale.set(1, 1, 1);
        instDummy.position.set(0.73, sy + 0.015 + 0.088 * scaleY, bz);
        instDummy.updateMatrix();
        labelMats.push(instDummy.matrix.clone());
      }
    });
    addInstancedMeshes(shelfBrkGeo, darkChromeMat, shelfBrkMats, barGroup);

    // Classic 600ml green & amber bottles on the bar counter, bistro tables, high-top & beer crates
    const extraBottles: [number, number, number, boolean][] = [
      // Bar counter (in bar-local coords)
      [-0.2, counterTopY, 0.22, true],
      [-0.24, counterTopY, 0.86, false],
      // Bistro tables (converted to bar-local: world - (5.28, -0.84, 0))
      [-1.78 - 5.28 + 0.06, 0.666, -4.45 + 0.04, true],
      [1.78 - 5.28 - 0.05, 0.666, -4.45 + 0.05, false],
      // High-top table
      [-5.05 - 5.28 + 0.07, 1.04, 2.85 - 0.06, false],
      // Stacked beer crate peeking bottle necks
      [0.02, 0.4, -2.32, true],
      [0.14, 0.4, -2.22, true],
      [0.02, 0.4, -2.18, false],
      [0.02, 0.4, 2.24, false],
      [0.14, 0.4, 2.34, false],
      [0.02, 0.4, 2.36, true],
    ];
    for (const [bx, by, bz, isGreen] of extraBottles) {
      instDummy.rotation.set(0, 0, 0);
      instDummy.scale.set(1, 1, 1);
      instDummy.position.set(bx, by, bz);
      instDummy.updateMatrix();
      (isGreen ? greenMats : amberMats).push(instDummy.matrix.clone());

      instDummy.position.set(bx, by + 0.088, bz);
      instDummy.updateMatrix();
      labelMats.push(instDummy.matrix.clone());
    }
    addInstancedMeshes(bBottleGeo, greenBottleMat, greenMats, barGroup);
    addInstancedMeshes(bBottleGeo, amberBottleMat, amberMats, barGroup);
    addInstancedMeshes(bLabelGeo, labelMat, labelMats, barGroup);

    // Classic copos americanos (amber beer + white foam collar)
    const copoGeo = res.trackGeo(new THREE.CylinderGeometry(0.032, 0.023, 0.082, 12));
    const copoFoamGeo = res.trackGeo(new THREE.CylinderGeometry(0.032, 0.031, 0.018, 12));
    const copoFoamMat = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfef9eb, roughness: 0.85 }),
    );
    const copoMats: THREE.Matrix4[] = [];
    const copoFoamMats: THREE.Matrix4[] = [];
    const copoCoords: [number, number, number][] = [
      [-0.24, counterTopY, 0.36],
      [-0.18, counterTopY, 0.99],
      [-1.78 - 5.28 - 0.06, 0.666, -4.45 + 0.08],
      [1.78 - 5.28 + 0.07, 0.666, -4.45 - 0.03],
      [-5.05 - 5.28 - 0.08, 1.04, 2.85 + 0.05],
    ];
    for (const [cx, cy, cz] of copoCoords) {
      instDummy.position.set(cx, cy + 0.041, cz);
      instDummy.updateMatrix();
      copoMats.push(instDummy.matrix.clone());
      instDummy.position.set(cx, cy + 0.089, cz);
      instDummy.updateMatrix();
      copoFoamMats.push(instDummy.matrix.clone());
    }
    addInstancedMeshes(copoGeo, amberGlassMat, copoMats, barGroup);
    addInstancedMeshes(copoFoamGeo, copoFoamMat, copoFoamMats, barGroup);

    // Retro horizontal bar sign mounted above the bottle shelves
    if (botecoSignTex) {
      const signMat = res.trackMat(
        new THREE.MeshStandardMaterial({ map: botecoSignTex, roughness: 0.36 }),
      );
      const signFrame = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(0.04, 0.46, 1.88)),
        darkWalnutMat,
      );
      signFrame.position.set(0.84, 2.8, 0);
      barGroup.add(signFrame);
      const signFace = new THREE.Mesh(res.trackGeo(new THREE.PlaneGeometry(1.78, 0.38)), signMat);
      signFace.rotation.y = -Math.PI / 2;
      signFace.position.set(0.816, 2.8, 0);
      barGroup.add(signFace);
    }
  } else if (isNeon && neonCyanMat && neonPinkMat && neonPurpleMat) {
    // Sleek 1980s piano-black neon bar with mirror-chrome ribs, stacked neon tubes & glowing backlit liquor shelves
    const chromeKick = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.02, 0.09, barLen - 0.04)),
      metalAccentMat,
    );
    chromeKick.position.set(-barDepth * 0.5 - 0.002, 0.045, 0);
    barGroup.add(chromeKick);

    const toeGlow = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.022, 0.022, barLen - 0.08)),
      neonCyanMat,
    );
    toeGlow.position.set(-barDepth * 0.5 - 0.016, 0.018, 0);
    barGroup.add(toeGlow);

    // 3 horizontal neon accent strips across front bar facade
    const frontStripGeo = res.trackGeo(new THREE.BoxGeometry(0.022, 0.022, barLen - 0.08));
    const frontStrips: [number, THREE.Material][] = [
      [0.36, neonCyanMat],
      [0.58, neonPurpleMat],
      [0.8, neonPinkMat],
    ];
    for (const [sy, smat] of frontStrips) {
      const st = new THREE.Mesh(frontStripGeo, smat);
      st.position.set(-barDepth * 0.5 - 0.016, sy, 0);
      barGroup.add(st);
    }

    // Fluted vertical chrome ribs & footrail support brackets
    const ribGeo = res.trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.84, 8));
    const ribMats: THREE.Matrix4[] = [];
    instDummy.rotation.set(0, 0, 0);
    instDummy.scale.set(1, 1, 1);
    for (let i = -4; i <= 4; i++) {
      instDummy.position.set(-barDepth * 0.5 - 0.006, 0.56, i * 0.42);
      instDummy.updateMatrix();
      ribMats.push(instDummy.matrix.clone());
    }
    addInstancedMeshes(ribGeo, metalAccentMat, ribMats, barGroup);

    const brkGeo = res.trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 8));
    brkGeo.rotateZ(Math.PI / 2);
    const brkMats: THREE.Matrix4[] = [];
    for (const bz of [-1.4, -0.47, 0.47, 1.4]) {
      instDummy.position.set(-0.42, 0.18, bz);
      instDummy.updateMatrix();
      brkMats.push(instDummy.matrix.clone());
    }
    addInstancedMeshes(brkGeo, metalAccentMat, brkMats, barGroup);

    // Neon martini glasses on counter
    queueMartini(5.28 - 0.24, -0.84 + counterTopY, -0.85, true);
    queueMartini(5.28 - 0.2, -0.84 + counterTopY, 0.72, false);

    // Grand Glowing Backlit 4-Tier Liquor Shelf against X = +6.15 wall
    const backCab = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.32, 2.38, 3.68)),
      darkWalnutMat,
    );
    backCab.position.set(0.7, 1.19, 0);
    barGroup.add(backCab);

    const backCrown = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.38, 0.09, 3.78)),
      metalAccentMat,
    );
    backCrown.position.set(0.66, 2.41, 0);
    barGroup.add(backCrown);

    const backTex = res.trackTex(createNeonBackbarTexture(maxAnisotropy));
    const backGlowMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        map: backTex,
        emissiveMap: backTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.48,
        roughness: 0.36,
      }),
    );
    const backPanel = new THREE.Mesh(
      res.trackGeo(new THREE.PlaneGeometry(3.38, 1.56)),
      backGlowMat,
    );
    backPanel.rotation.y = -Math.PI / 2;
    backPanel.position.set(0.532, 1.56, 0);
    barGroup.add(backPanel);

    const glassShelfMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b4d63,
        roughness: 0.28,
        metalness: 0.2,
        envMapIntensity: 0.55,
      }),
    );
    const shelfGeo = res.trackGeo(new THREE.BoxGeometry(0.24, 0.022, 3.36));
    const edgeGeo = res.trackGeo(new THREE.BoxGeometry(0.018, 0.022, 3.36));
    const nBottleProfile = [
      new THREE.Vector2(0.032, 0.0),
      new THREE.Vector2(0.034, 0.135),
      new THREE.Vector2(0.022, 0.175),
      new THREE.Vector2(0.011, 0.198),
      new THREE.Vector2(0.011, 0.245),
    ];
    const nBottleGeo = res.trackGeo(new THREE.LatheGeometry(nBottleProfile, 10));
    const capGeo = res.trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.024, 8));
    const bCyanMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0891b2,
        emissive: 0x00d4ff,
        emissiveIntensity: 0.42,
        roughness: 0.16,
        metalness: 0.12,
      }),
    );
    const bPinkMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdb2777,
        emissive: 0xff2bd6,
        emissiveIntensity: 0.42,
        roughness: 0.16,
        metalness: 0.12,
      }),
    );
    const bPurpleMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7c3aed,
        emissive: 0xa855f7,
        emissiveIntensity: 0.38,
        roughness: 0.16,
        metalness: 0.12,
      }),
    );
    const bCyanMats: THREE.Matrix4[] = [];
    const bPinkMats: THREE.Matrix4[] = [];
    const bPurpleMats: THREE.Matrix4[] = [];
    const bCapMats: THREE.Matrix4[] = [];

    const shelfYs = [0.96, 1.32, 1.68, 2.04];
    const edgeMats = [neonCyanMat, neonPinkMat, neonPurpleMat, neonCyanMat];
    shelfYs.forEach((sy, sIdx) => {
      const shelf = new THREE.Mesh(shelfGeo, glassShelfMat);
      shelf.position.set(0.46, sy, 0);
      barGroup.add(shelf);

      const edge = new THREE.Mesh(edgeGeo, edgeMats[sIdx]);
      edge.position.set(0.335, sy, 0);
      barGroup.add(edge);

      for (let bi = -4; bi <= 4; bi++) {
        const scaleY = 0.9 + (Math.abs(bi * 3 + sIdx) % 3) * 0.08;
        const bz = bi * 0.34;
        instDummy.scale.set(1, scaleY, 1);
        instDummy.position.set(0.45, sy + 0.011, bz);
        instDummy.updateMatrix();
        const pick = Math.abs(bi + sIdx) % 3;
        (pick === 0 ? bCyanMats : pick === 1 ? bPinkMats : bPurpleMats).push(
          instDummy.matrix.clone(),
        );

        instDummy.scale.set(1, 1, 1);
        instDummy.position.set(0.45, sy + 0.011 + 0.252 * scaleY, bz);
        instDummy.updateMatrix();
        bCapMats.push(instDummy.matrix.clone());
      }
    });
    addInstancedMeshes(nBottleGeo, bCyanMat, bCyanMats, barGroup);
    addInstancedMeshes(nBottleGeo, bPinkMat, bPinkMats, barGroup);
    addInstancedMeshes(nBottleGeo, bPurpleMat, bPurpleMats, barGroup);
    addInstancedMeshes(capGeo, metalAccentMat, bCapMats, barGroup);

    // Main glowing horizontal neon sign above the backbar
    if (neonSignTex) {
      const signMat = res.trackMat(
        new THREE.MeshStandardMaterial({
          map: neonSignTex,
          emissiveMap: neonSignTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.78,
          roughness: 0.34,
        }),
      );
      const signFrame = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(0.04, 0.5, 1.98)),
        darkWalnutMat,
      );
      signFrame.position.set(0.84, 2.8, 0);
      barGroup.add(signFrame);

      const signFace = new THREE.Mesh(res.trackGeo(new THREE.PlaneGeometry(1.9, 0.44)), signMat);
      signFace.rotation.y = -Math.PI / 2;
      signFace.position.set(0.816, 2.8, 0);
      barGroup.add(signFace);
    }
  } else if (isIzakaya) {
    // Dark yakisugi kickplate + soft warm amber under-counter toe glow strip + matte-black iron brackets
    const kick = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.024, 0.11, barLen - 0.04)),
      darkWalnutMat,
    );
    kick.position.set(-barDepth * 0.5 - 0.004, 0.055, 0);
    barGroup.add(kick);

    const toeGlow = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.018, 0.022, barLen - 0.12)),
      warmGlowMat,
    );
    toeGlow.position.set(-barDepth * 0.5 - 0.018, 0.022, 0);
    barGroup.add(toeGlow);

    const brkGeo = res.trackGeo(new THREE.BoxGeometry(0.11, 0.024, 0.024));
    const brkMats: THREE.Matrix4[] = [];
    instDummy.rotation.set(0, 0, 0);
    instDummy.scale.set(1, 1, 1);
    for (const bz of [-1.5, -0.75, 0, 0.75, 1.5]) {
      instDummy.position.set(-barDepth * 0.5 - 0.05, 0.18, bz);
      instDummy.updateMatrix();
      brkMats.push(instDummy.matrix.clone());
    }
    addInstancedMeshes(brkGeo, metalAccentMat, brkMats, barGroup);

    // Dark yakisugi backbar frame + recessed vertical cedar ripado back panel
    const backCab = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.32, 2.38, 3.68)),
      darkWalnutMat,
    );
    backCab.position.set(0.7, 1.19, 0);
    barGroup.add(backCab);

    const backSlats = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.02, 1.58, 3.48)),
      wainscotMat,
    );
    backSlats.position.set(0.525, 1.52, 0);
    barGroup.add(backSlats);

    // 4 clean floating warm-cedar shelves with soft warm amber rear glow strips
    const shelfYs = [0.96, 1.32, 1.68, 2.04];
    const shelfGeo = res.trackGeo(new THREE.BoxGeometry(0.24, 0.032, 3.48));
    const glowBarGeo = res.trackGeo(new THREE.BoxGeometry(0.016, 0.018, 3.42));
    for (const sy of shelfYs) {
      const shelf = new THREE.Mesh(shelfGeo, wallWoodMat);
      shelf.position.set(0.41, sy, 0);
      barGroup.add(shelf);

      const gBar = new THREE.Mesh(glowBarGeo, warmGlowMat);
      gBar.position.set(0.506, sy + 0.032, 0);
      barGroup.add(gBar);
    }

    // 44 neatly aligned instanced sake, shochu & Japanese whisky bottles (11 per shelf, 0.28m spacing)
    const iBottleProfile = [
      new THREE.Vector2(0.028, 0.0),
      new THREE.Vector2(0.031, 0.02),
      new THREE.Vector2(0.031, 0.145),
      new THREE.Vector2(0.025, 0.175),
      new THREE.Vector2(0.012, 0.195),
      new THREE.Vector2(0.012, 0.245),
      new THREE.Vector2(0.014, 0.252),
    ];
    const iBottleGeo = res.trackGeo(new THREE.LatheGeometry(iBottleProfile, 12));
    const iLabelGeo = res.trackGeo(new THREE.CylinderGeometry(0.0322, 0.0322, 0.072, 12, 1, true));
    const iCapGeo = res.trackGeo(new THREE.CylinderGeometry(0.0145, 0.0145, 0.022, 10));

    const creamSakeMat = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xeae3d2, roughness: 0.42, metalness: 0.02 }),
    );
    const jadeSakeMat = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x154c3b, roughness: 0.14, metalness: 0.08 }),
    );
    const whiskyAmberMat = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.14, metalness: 0.08 }),
    );
    const washiLabelMat = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf6efdf, roughness: 0.85, metalness: 0.0 }),
    );

    const creamMats: THREE.Matrix4[] = [];
    const jadeMats: THREE.Matrix4[] = [];
    const whiskyMats: THREE.Matrix4[] = [];
    const labelMats: THREE.Matrix4[] = [];
    const capMats: THREE.Matrix4[] = [];

    instDummy.rotation.set(0, 0, 0);
    instDummy.scale.set(1, 1, 1);
    shelfYs.forEach((sy, si) => {
      const baseY = sy + 0.016;
      for (let bi = -5; bi <= 5; bi++) {
        const bz = bi * 0.28;
        const bx = 0.41;
        instDummy.position.set(bx, baseY, bz);
        instDummy.updateMatrix();
        const m = instDummy.matrix.clone();
        if (si === 1 || (si === 3 && Math.abs(bi) <= 1)) {
          creamMats.push(m);
        } else if (si === 0 || (si === 3 && Math.abs(bi) >= 4)) {
          jadeMats.push(m);
        } else {
          whiskyMats.push(m);
        }

        instDummy.position.set(bx, baseY + 0.086, bz);
        instDummy.updateMatrix();
        labelMats.push(instDummy.matrix.clone());

        instDummy.position.set(bx, baseY + 0.262, bz);
        instDummy.updateMatrix();
        capMats.push(instDummy.matrix.clone());
      }
    });
    addInstancedMeshes(iBottleGeo, creamSakeMat, creamMats, barGroup);
    addInstancedMeshes(iBottleGeo, jadeSakeMat, jadeMats, barGroup);
    addInstancedMeshes(iBottleGeo, whiskyAmberMat, whiskyMats, barGroup);
    addInstancedMeshes(iLabelGeo, washiLabelMat, labelMats, barGroup);
    addInstancedMeshes(iCapGeo, darkWalnutMat, capMats, barGroup);

    // 4 short indigo noren cloth valance panels on a slim cedar rod framing the upper backbar
    const norenRod = new THREE.Mesh(
      res.trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 3.58, 10)),
      darkWalnutMat,
    );
    norenRod.rotation.x = Math.PI / 2;
    norenRod.position.set(0.27, 2.52, 0);
    barGroup.add(norenRod);

    const norenTex = res.trackTex(createNorenTexture(maxAnisotropy));
    const norenMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        map: norenTex,
        roughness: 0.9,
        metalness: 0.0,
      }),
    );
    const norenGeo = res.trackGeo(new THREE.BoxGeometry(0.014, 0.3, 0.78));
    const norenMats: THREE.Matrix4[] = [];
    for (const nz of [-1.26, -0.42, 0.42, 1.26]) {
      instDummy.position.set(0.27, 2.365, nz);
      instDummy.updateMatrix();
      norenMats.push(instDummy.matrix.clone());
    }
    addInstancedMeshes(norenGeo, norenMat, norenMats, barGroup);

    // 2 ceramic sake sets on the warm cedar bar counter
    queueSakeSet(5.28 - 0.16, -0.84 + counterTopY, -0.85);
    queueSakeSet(5.28 - 0.18, -0.84 + counterTopY, 0.92);

    // Horizontal framed wooden kanban sign above the backbar
    if (izakayaSignTex) {
      const signMat = res.trackMat(
        new THREE.MeshStandardMaterial({
          map: izakayaSignTex,
          emissiveMap: izakayaSignTex,
          emissive: 0xffe4b8,
          emissiveIntensity: 0.28,
          roughness: 0.62,
        }),
      );
      const signFrame = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(0.04, 0.48, 1.94)),
        darkWalnutMat,
      );
      signFrame.position.set(0.84, 2.84, 0);
      barGroup.add(signFrame);

      const signFace = new THREE.Mesh(res.trackGeo(new THREE.PlaneGeometry(1.86, 0.4)), signMat);
      signFace.rotation.y = -Math.PI / 2;
      signFace.position.set(0.816, 2.84, 0);
      barGroup.add(signFace);
    }
  } else if (isSaloon) {
    // Wrought-iron kickplate, footrail brackets & chunky dark-oak front pilasters
    const kickplate = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.02, 0.11, barLen - 0.04)),
      darkChromeMat,
    );
    kickplate.position.set(-barDepth * 0.5 - 0.004, 0.055, 0);
    barGroup.add(kickplate);

    const bracketGeo = res.trackGeo(new THREE.BoxGeometry(0.11, 0.032, 0.032));
    for (const bz of [-1.6, -0.8, 0, 0.8, 1.6]) {
      const br = new THREE.Mesh(bracketGeo, darkChromeMat);
      br.position.set(-barDepth * 0.5 - 0.05, 0.18, bz);
      barGroup.add(br);
    }

    const barPilasterGeo = res.trackGeo(new THREE.BoxGeometry(0.065, barBodyH - 0.12, 0.12));
    const corbelGeo = res.trackGeo(new THREE.BoxGeometry(0.11, 0.16, 0.1));
    for (const pz of [-1.65, -0.55, 0.55, 1.65]) {
      const bp = new THREE.Mesh(barPilasterGeo, darkWalnutMat);
      bp.position.set(-barDepth * 0.5 - 0.025, 0.56, pz);
      barGroup.add(bp);

      const corbel = new THREE.Mesh(corbelGeo, darkWalnutMat);
      corbel.position.set(-barDepth * 0.5 - 0.048, barBodyH - 0.09, pz);
      barGroup.add(corbel);
    }

    // Heavy dark-oak Old West backbar hutch with stepped pediment crown
    const backCab = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.34, 2.48, 3.72)),
      darkWalnutMat,
    );
    backCab.position.set(0.7, 1.24, 0);
    barGroup.add(backCab);

    const crownCornice = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.42, 0.14, 3.86)),
      darkWalnutMat,
    );
    crownCornice.position.set(0.68, 2.52, 0);
    barGroup.add(crownCornice);

    const crownCrest = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.4, 0.12, 1.8)),
      darkWalnutMat,
    );
    crownCrest.position.set(0.68, 2.63, 0);
    barGroup.add(crownCrest);

    // Recessed plank backing & antique tarnished-amber saloon mirror (offset cleanly from backCab front x = 0.53)
    const backPlanks = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.02, 2.18, 3.48)),
      wainscotMat,
    );
    backPlanks.position.set(0.515, 1.32, 0);
    barGroup.add(backPlanks);

    const mirrorMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b2c1d,
        roughness: 0.24,
        metalness: 0.72,
        envMapIntensity: 0.72,
      }),
    );
    const mirror = new THREE.Mesh(res.trackGeo(new THREE.PlaneGeometry(2.1, 1.05)), mirrorMat);
    mirror.rotation.y = -Math.PI / 2;
    mirror.position.set(0.5, 1.66, 0);
    barGroup.add(mirror);

    const mHorizGeo = res.trackGeo(new THREE.BoxGeometry(0.024, 0.055, 2.2));
    for (const my of [1.12, 2.2]) {
      const mh = new THREE.Mesh(mHorizGeo, darkWalnutMat);
      mh.position.set(0.506, my, 0);
      barGroup.add(mh);
    }
    const mVertGeo = res.trackGeo(new THREE.BoxGeometry(0.024, 1.14, 0.055));
    for (const mz of [-1.07, 1.07]) {
      const mv = new THREE.Mesh(mVertGeo, darkWalnutMat);
      mv.position.set(0.506, 1.66, mz);
      barGroup.add(mv);
    }

    // 3 oak bottle shelves with wrought-iron guard rails & warm amber rear glow strips
    const shelfYs = [1.16, 1.54, 1.92];
    const shelfGeo = res.trackGeo(new THREE.BoxGeometry(0.21, 0.036, 3.44));
    const guardGeo = res.trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 3.42, 8));
    guardGeo.rotateX(Math.PI / 2);
    const glowBarGeo = res.trackGeo(new THREE.BoxGeometry(0.014, 0.018, 3.34));
    for (const sy of shelfYs) {
      const shelf = new THREE.Mesh(shelfGeo, wallWoodMat);
      shelf.position.set(0.39, sy, 0);
      barGroup.add(shelf);

      const guard = new THREE.Mesh(guardGeo, darkChromeMat);
      guard.position.set(0.295, sy + 0.048, 0);
      barGroup.add(guard);

      const glow = new THREE.Mesh(glowBarGeo, warmGlowMat);
      glow.position.set(0.492, sy + 0.03, 0);
      barGroup.add(glow);
    }

    // 33 instanced Old West whiskey/bourbon bottles (11 per shelf)
    const whiskeyBottleGeo = res.trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.034, 0.0),
          new THREE.Vector2(0.036, 0.145),
          new THREE.Vector2(0.028, 0.185),
          new THREE.Vector2(0.013, 0.215),
          new THREE.Vector2(0.013, 0.258),
          new THREE.Vector2(0.016, 0.268),
          new THREE.Vector2(0.012, 0.268),
        ],
        12,
      ),
    );
    const labelGeo = res.trackGeo(new THREE.CylinderGeometry(0.037, 0.037, 0.072, 12, 1, true));
    const corkGeo = res.trackGeo(new THREE.CylinderGeometry(0.011, 0.01, 0.022, 8));
    const bottleMats = [
      res.trackMat(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.16, metalness: 0.08 })),
      res.trackMat(new THREE.MeshStandardMaterial({ color: 0x2d4a22, roughness: 0.18, metalness: 0.08 })),
      res.trackMat(new THREE.MeshStandardMaterial({ color: 0x3b1f0e, roughness: 0.18, metalness: 0.08 })),
    ];
    const labelMat = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe6d3ad, roughness: 0.86, metalness: 0.0 }),
    );
    const corkMat = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x9a6b3e, roughness: 0.9, metalness: 0.0 }),
    );
    const bBuckets: THREE.Matrix4[][] = [[], [], []];
    const labelMatrices: THREE.Matrix4[] = [];
    const corkMatrices: THREE.Matrix4[] = [];
    instDummy.rotation.set(0, 0, 0);
    instDummy.scale.set(1, 1, 1);
    shelfYs.forEach((sy, si) => {
      const baseY = sy + 0.018;
      for (let bi = -5; bi <= 5; bi++) {
        const bz = bi * 0.28;
        const variant = (Math.abs(bi * 3 + si) + si) % 3;
        instDummy.position.set(0.39, baseY, bz);
        instDummy.updateMatrix();
        bBuckets[variant].push(instDummy.matrix.clone());

        instDummy.position.set(0.39, baseY + 0.088, bz);
        instDummy.updateMatrix();
        labelMatrices.push(instDummy.matrix.clone());

        instDummy.position.set(0.39, baseY + 0.274, bz);
        instDummy.updateMatrix();
        corkMatrices.push(instDummy.matrix.clone());
      }
    });
    for (let v = 0; v < 3; v++) {
      addInstancedMeshes(whiskeyBottleGeo, bottleMats[v], bBuckets[v], barGroup);
    }
    addInstancedMeshes(labelGeo, labelMat, labelMatrices, barGroup);
    addInstancedMeshes(corkGeo, corkMat, corkMatrices, barGroup);

    // 2 mini oak whiskey kegs resting on timber cradles at the ends of the bar counter
    const kegGeo = res.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 16));
    kegGeo.rotateZ(Math.PI / 2);
    const kegHoopGeo = res.trackGeo(new THREE.TorusGeometry(0.112, 0.008, 8, 16));
    kegHoopGeo.rotateY(Math.PI / 2);
    const cradleGeo = res.trackGeo(new THREE.BoxGeometry(0.045, 0.068, 0.18));
    const spigotGeo = res.trackGeo(new THREE.CylinderGeometry(0.011, 0.009, 0.055, 8));
    spigotGeo.rotateZ(Math.PI / 2);
    for (const kz of [-1.52, 1.52]) {
      const keg = new THREE.Mesh(kegGeo, wallWoodMat);
      keg.position.set(-0.1, counterTopY + 0.148, kz);
      barGroup.add(keg);

      for (const hx of [-0.21, -0.145, -0.055, 0.01]) {
        const hoop = new THREE.Mesh(kegHoopGeo, darkChromeMat);
        hoop.position.set(hx, counterTopY + 0.148, kz);
        barGroup.add(hoop);
      }
      for (const cx of [-0.175, -0.025]) {
        const cradle = new THREE.Mesh(cradleGeo, darkWalnutMat);
        cradle.position.set(cx, counterTopY + 0.034, kz);
        barGroup.add(cradle);
      }
      const spigot = new THREE.Mesh(spigotGeo, brassTrimMat);
      spigot.position.set(-0.262, counterTopY + 0.105, kz);
      barGroup.add(spigot);
    }

    // 2 amber whiskey tumblers on the bar counter
    for (const [gx, gz] of [
      [-0.16, -0.78],
      [-0.18, 0.82],
    ]) {
      const tumbler = new THREE.Mesh(glassGeo, amberGlassMat);
      tumbler.position.set(gx, counterTopY + 0.0375, gz);
      barGroup.add(tumbler);
    }

    // Distressed wooden "GOLDEN SPUR SALOON" signboard above the backbar
    if (saloonSignTex) {
      const signMat = res.trackMat(
        new THREE.MeshStandardMaterial({
          map: saloonSignTex,
          emissiveMap: saloonSignTex,
          emissive: 0xffd28a,
          emissiveIntensity: 0.24,
          roughness: 0.74,
        }),
      );
      const signFrame = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(0.04, 0.44, 1.98)),
        darkWalnutMat,
      );
      signFrame.position.set(0.84, 2.94, 0);
      barGroup.add(signFrame);

      const signFace = new THREE.Mesh(res.trackGeo(new THREE.PlaneGeometry(1.88, 0.36)), signMat);
      signFace.rotation.y = -Math.PI / 2;
      signFace.position.set(0.816, 2.94, 0);
      barGroup.add(signFace);
    }
  } else {
    // Classic Club backbar shelf against X = +6.15 wall with glowing amber bottles
    const backbar = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.32, 2.05, 2.9)),
      darkWalnutMat,
    );
    backbar.position.set(0.72, 1.025, 0);
    barGroup.add(backbar);

    const backGlowStrip = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.04, 0.9, 2.55)),
      warmGlowMat,
    );
    backGlowStrip.position.set(0.55, 1.55, 0);
    barGroup.add(backGlowStrip);

    const bottleGeo = res.trackGeo(new THREE.CylinderGeometry(0.032, 0.038, 0.24, 10));
    const bottleMatA = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.15, metalness: 0.1 }),
    );
    const bottleMatB = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.15, metalness: 0.1 }),
    );
    const bottleMatsA: THREE.Matrix4[] = [];
    const bottleMatsB: THREE.Matrix4[] = [];
    instDummy.rotation.set(0, 0, 0);
    instDummy.scale.set(1, 1, 1);
    for (let bi = -4; bi <= 4; bi++) {
      instDummy.position.set(0.54, 1.24, bi * 0.24);
      instDummy.updateMatrix();
      (bi % 2 === 0 ? bottleMatsA : bottleMatsB).push(instDummy.matrix.clone());
    }
    addInstancedMeshes(bottleGeo, bottleMatA, bottleMatsA, barGroup);
    addInstancedMeshes(bottleGeo, bottleMatB, bottleMatsB, barGroup);
  }

  // Leather & Brass Bar Stools in front of the counter + 2 pub stools (batched via InstancedMesh)
  const stoolSeatGeo = res.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 16));
  const stoolStemGeo = res.trackGeo(new THREE.CylinderGeometry(0.024, 0.03, 0.72, 10));
  const stoolBaseGeo = res.trackGeo(new THREE.CylinderGeometry(0.16, 0.2, 0.03, 16));
  const stoolRingGeo = res.trackGeo(new THREE.TorusGeometry(0.14, 0.01, 8, 16));
  stoolRingGeo.rotateX(Math.PI / 2);

  const stoolSeatMats: THREE.Matrix4[] = [];
  const stoolStemMats: THREE.Matrix4[] = [];
  const stoolBaseMats: THREE.Matrix4[] = [];
  const stoolRingMats: THREE.Matrix4[] = [];

  instDummy.rotation.set(0, 0, 0);
  instDummy.scale.set(1, 1, 1);
  const barStoolZs = isIrish || isNeon || isIzakaya || isSaloon ? [-1.26, -0.42, 0.42, 1.26] : isBoteco ? [-1.18, -0.39, 0.39, 1.18] : [-0.92, 0, 0.92];
  const barStoolLocalX = isIrish || isNeon || isIzakaya || isSaloon ? -0.78 : -0.74;
  for (const sz of barStoolZs) {
    const wx = 5.28 + barStoolLocalX;
    const wy = -0.84;
    const wz = sz;
    instDummy.position.set(wx, wy + 0.75, wz);
    instDummy.updateMatrix();
    stoolSeatMats.push(instDummy.matrix.clone());

    instDummy.position.set(wx, wy + 0.37, wz);
    instDummy.updateMatrix();
    stoolStemMats.push(instDummy.matrix.clone());

    instDummy.position.set(barStoolLocalX, 0.25, sz);
    instDummy.updateMatrix();
    stoolRingMats.push(instDummy.matrix.clone());

    instDummy.position.set(wx, wy + 0.015, wz);
    instDummy.updateMatrix();
    stoolBaseMats.push(instDummy.matrix.clone());
  }
  addInstancedMeshes(stoolRingGeo, metalAccentMat, stoolRingMats, barGroup);
  roomGroup.add(barGroup);

  // 7. Spectator High-Top Pub Table & Stools on Left Side (X = -5.05, Z = +2.85)
  const pubGroup = new THREE.Group();
  pubGroup.position.set(-5.05, -0.84, 2.85);
  const pubTop = new THREE.Mesh(
    res.trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 20)),
    wallWoodMat,
  );
  pubTop.position.y = 1.02;
  pubGroup.add(pubTop);
  const pubRim = new THREE.Mesh(
    res.trackGeo(new THREE.TorusGeometry(0.42, 0.012, 8, 20)),
    metalAccentMat,
  );
  pubRim.rotation.x = Math.PI / 2;
  pubRim.position.y = 1.02;
  pubGroup.add(pubRim);
  const pubStem = new THREE.Mesh(
    res.trackGeo(new THREE.CylinderGeometry(0.036, 0.048, 0.98, 12)),
    metalAccentMat,
  );
  pubStem.position.y = 0.51;
  pubGroup.add(pubStem);
  const pubBase = new THREE.Mesh(
    res.trackGeo(new THREE.CylinderGeometry(0.14, 0.28, 0.045, 16)),
    chromeOrDarkBaseMat,
  );
  pubBase.position.y = 0.022;
  pubGroup.add(pubBase);

  if (isIrish) {
    queuePint(-5.05 + 0.08, -0.84 + 1.04, 2.85 - 0.06, false);
  } else if (isNeon) {
    if (neonPurpleMat) {
      const pubGlow = new THREE.Mesh(
        res.trackGeo(new THREE.TorusGeometry(0.4, 0.012, 8, 22)),
        neonPurpleMat,
      );
      pubGlow.rotation.x = Math.PI / 2;
      pubGlow.position.y = 0.992;
      pubGroup.add(pubGlow);
    }
    queueMartini(-5.05 + 0.08, -0.84 + 1.04, 2.85 - 0.06, true);
  } else if (isIzakaya) {
    queueSakeSet(-5.05 + 0.06, -0.84 + 1.04, 2.85 - 0.04);
  } else if (isSaloon) {
    const pubGlass = new THREE.Mesh(glassGeo, amberGlassMat);
    pubGlass.position.set(0.06, 1.04 + 0.0375, -0.04);
    pubGroup.add(pubGlass);
  }

  for (const [sx, sz] of [
    [-0.55, -0.2],
    [0.15, 0.55],
  ]) {
    const wx = -5.05 + sx;
    const wy = -0.84;
    const wz = 2.85 + sz;
    instDummy.position.set(wx, wy + 0.72, wz);
    instDummy.updateMatrix();
    stoolSeatMats.push(instDummy.matrix.clone());

    instDummy.position.set(wx, wy + 0.36, wz);
    instDummy.updateMatrix();
    stoolStemMats.push(instDummy.matrix.clone());

    instDummy.position.set(wx, wy + 0.015, wz);
    instDummy.updateMatrix();
    stoolBaseMats.push(instDummy.matrix.clone());
  }
  addInstancedMeshes(stoolSeatGeo, isBoteco || isIzakaya || isSaloon ? wallWoodMat : leatherSofaMat, stoolSeatMats, roomGroup);
  addInstancedMeshes(stoolStemGeo, metalAccentMat, stoolStemMats, roomGroup);
  addInstancedMeshes(stoolBaseGeo, chromeOrDarkBaseMat, stoolBaseMats, roomGroup);

  if (isNeon && neonCyanMat) {
    // Gleaming chrome side-band trim around every stool seat + subtle cyan under-seat LED ring
    const seatBandGeo = res.trackGeo(new THREE.CylinderGeometry(0.186, 0.186, 0.036, 18, 1, true));
    addInstancedMeshes(seatBandGeo, metalAccentMat, stoolSeatMats, roomGroup);

    const seatLedGeo = res.trackGeo(new THREE.TorusGeometry(0.165, 0.009, 8, 18));
    seatLedGeo.rotateX(Math.PI / 2);
    const seatLedMats = stoolSeatMats.map((m) => {
      const clone = m.clone();
      clone.elements[13] -= 0.044;
      return clone;
    });
    addInstancedMeshes(seatLedGeo, neonCyanMat, seatLedMats, roomGroup);

    // Chrome footrest rings for the 2 high-top stools
    const pubRingMats: THREE.Matrix4[] = [];
    for (const [sx, sz] of [
      [-0.55, -0.2],
      [0.15, 0.55],
    ]) {
      instDummy.position.set(-5.05 + sx, -0.84 + 0.25, 2.85 + sz);
      instDummy.updateMatrix();
      pubRingMats.push(instDummy.matrix.clone());
    }
    addInstancedMeshes(stoolRingGeo, metalAccentMat, pubRingMats, roomGroup);
  }
  roomGroup.add(pubGroup);

  // 8. Framed Posters / Retro Tin Signs & Scoreboard on Walls
  const posterPlacements: { x: number; y: number; z: number; rotY: number; variant: 0 | 1 | 2 }[] =
    [
      { x: -2.4, y: 1.48, z: roomHalfZ - 0.07, rotY: Math.PI, variant: 0 },
      { x: 2.4, y: 1.48, z: roomHalfZ - 0.07, rotY: Math.PI, variant: 2 },
      { x: -roomHalfX + 0.07, y: 1.48, z: 0, rotY: Math.PI / 2, variant: 1 },
      { x: -2.8, y: 1.48, z: -roomHalfZ + 0.07, rotY: 0, variant: 1 },
      { x: 2.8, y: 1.48, z: -roomHalfZ + 0.07, rotY: 0, variant: 0 },
    ];

  const frameGeo = res.trackGeo(
    new THREE.BoxGeometry(
      isBoteco || isSaloon ? 0.78 : 0.84,
      isBoteco || isSaloon ? 0.98 : 1.04,
      isBoteco || isSaloon ? 0.022 : 0.04,
    ),
  );
  const posterPlaneGeo = res.trackGeo(new THREE.PlaneGeometry(0.74, 0.94));
  const picLampGeo = res.trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 10));
  picLampGeo.rotateZ(Math.PI / 2);

  const posterMats = ([0, 1, 2] as const).map((v) => {
    const tex = res.trackTex(
      isSaloon
        ? createSaloonPosterTexture(v, maxAnisotropy)
        : isIzakaya
          ? createIzakayaPosterTexture(v, maxAnisotropy)
          : isNeon
            ? createNeonPosterTexture(v, maxAnisotropy)
            : isBoteco
              ? createBotecoPosterTexture(v, maxAnisotropy)
              : isIrish
                ? createIrishPubPosterTexture(v, maxAnisotropy)
                : createClubPosterTexture(v, maxAnisotropy),
    );
    return res.trackMat(
      new THREE.MeshStandardMaterial(
        isNeon
          ? {
              map: tex,
              emissiveMap: tex,
              emissive: 0xffffff,
              emissiveIntensity: 0.68,
              roughness: 0.34,
              metalness: 0.08,
            }
          : {
              map: tex,
              roughness: isSaloon ? 0.84 : isIzakaya ? 0.68 : isBoteco ? 0.32 : 0.45,
              metalness: isBoteco ? 0.12 : 0.0,
            },
      ),
    );
  });

  const frameMats: THREE.Matrix4[] = [];
  const picLampMats: THREE.Matrix4[] = [];
  for (const pp of posterPlacements) {
    parentMat4.compose(
      new THREE.Vector3(pp.x, pp.y, pp.z),
      new THREE.Quaternion().setFromAxisAngle(yAxis, pp.rotY),
      unitScale,
    );
    frameMats.push(parentMat4.clone());

    const art = new THREE.Mesh(posterPlaneGeo, posterMats[pp.variant]);
    const artOffset = isBoteco || isSaloon ? 0.014 : 0.022;
    art.position.set(pp.x + Math.sin(pp.rotY) * artOffset, pp.y, pp.z + Math.cos(pp.rotY) * artOffset);
    art.rotation.y = pp.rotY;
    roomGroup.add(art);

    if (!isBoteco && !isNeon && !isIzakaya && !isSaloon) {
      instDummy.position.set(0, 0.57, 0.08);
      instDummy.rotation.set(0, 0, 0);
      instDummy.scale.set(1, 1, 1);
      instDummy.updateMatrix();
      picLampMats.push(parentMat4.clone().multiply(instDummy.matrix));
    }
  }
  addInstancedMeshes(frameGeo, isBoteco || isNeon ? darkChromeMat : darkWalnutMat, frameMats, roomGroup);
  if (picLampMats.length > 0) {
    addInstancedMeshes(picLampGeo, brassTrimMat, picLampMats, roomGroup);
  }

  // Scoreboard on Front-Opposite Wall (Z = +5.33)
  const scoreTex = res.trackTex(
    isSaloon
      ? createSaloonScoreboardTexture(maxAnisotropy)
      : isIzakaya
        ? createIzakayaScoreboardTexture(maxAnisotropy)
        : isNeon
          ? createNeonScoreboardTexture(maxAnisotropy)
          : isBoteco
            ? createBotecoScoreboardTexture(maxAnisotropy)
            : createScoreboardTexture(maxAnisotropy),
  );
  const scoreMat = res.trackMat(
    new THREE.MeshStandardMaterial(
      isNeon
        ? {
            map: scoreTex,
            emissiveMap: scoreTex,
            emissive: 0xffffff,
            emissiveIntensity: 0.68,
            roughness: 0.34,
          }
        : { map: scoreTex, roughness: isBoteco || isSaloon ? 0.72 : 0.42 },
    ),
  );
  const scoreBoard = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.1, 0.56, 0.05)), scoreMat);
  scoreBoard.position.set(0, 1.45, roomHalfZ - 0.075);
  scoreBoard.rotation.y = Math.PI;
  roomGroup.add(scoreBoard);

  // 8b. Irish Pub Signature Accents: Oak Whiskey Barrels, Dartboard Cabinet & Sofa Wall Sign
  if (isIrish) {
    // Oak Whiskey/Stout Barrels flanking the bar counter (flush at y = -0.84)
    const barrelProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.24, 0.0),
      new THREE.Vector2(0.268, 0.14),
      new THREE.Vector2(0.298, 0.34),
      new THREE.Vector2(0.305, 0.44),
      new THREE.Vector2(0.298, 0.54),
      new THREE.Vector2(0.268, 0.74),
      new THREE.Vector2(0.24, 0.88),
      new THREE.Vector2(0.0, 0.88),
    ];
    const barrelGeo = res.trackGeo(new THREE.LatheGeometry(barrelProfile, 20));
    const barrelMats: THREE.Matrix4[] = [];
    const hoopSpecs: { y: number; r: number }[] = [
      { y: 0.08, r: 0.258 },
      { y: 0.28, r: 0.293 },
      { y: 0.6, r: 0.293 },
      { y: 0.8, r: 0.258 },
    ];
    const hoopUnitGeo = res.trackGeo(new THREE.CylinderGeometry(1, 1, 0.036, 20, 1, true));
    const hoopMats: THREE.Matrix4[] = [];

    const barrelCoords: [number, number][] = [
      [5.32, -2.58],
      [5.32, 2.58],
    ];
    barrelCoords.forEach(([bx, bz], bi) => {
      instDummy.rotation.set(0, bi * 0.7, 0);
      instDummy.scale.set(1, 1, 1);
      instDummy.position.set(bx, -0.84, bz);
      instDummy.updateMatrix();
      barrelMats.push(instDummy.matrix.clone());

      for (const hs of hoopSpecs) {
        instDummy.rotation.set(0, 0, 0);
        instDummy.scale.set(hs.r, 1, hs.r);
        instDummy.position.set(bx, -0.84 + hs.y, bz);
        instDummy.updateMatrix();
        hoopMats.push(instDummy.matrix.clone());
      }
    });
    addInstancedMeshes(barrelGeo, wallWoodMat, barrelMats, roomGroup);
    addInstancedMeshes(hoopUnitGeo, darkChromeMat, hoopMats, roomGroup);
    queuePint(5.32 - 0.04, -0.84 + 0.88, -2.58 + 0.03, true);

    // Flush queued instanced pint glasses & coasters
    if (coasterGeo && coasterMats.length > 0) {
      addInstancedMeshes(coasterGeo, brassTrimMat, coasterMats, roomGroup);
    }
    if (pintBodyGeo && amberPintMats.length > 0) {
      addInstancedMeshes(pintBodyGeo, amberGlassMat, amberPintMats, roomGroup);
    }
    if (pintBodyGeo && stoutMat && stoutPintMats.length > 0) {
      addInstancedMeshes(pintBodyGeo, stoutMat, stoutPintMats, roomGroup);
    }
    if (pintFoamGeo && foamMat && foamMats.length > 0) {
      addInstancedMeshes(pintFoamGeo, foamMat, foamMats, roomGroup);
    }

    // Open Dark-Oak Dartboard Cabinet on Left Wall (X = -roomHalfX + 0.075, Z = -2.1)
    const dartGroup = new THREE.Group();
    dartGroup.position.set(-roomHalfX + 0.075, 1.46, -2.1);
    dartGroup.rotation.y = Math.PI / 2;

    const cabBack = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.68, 0.78, 0.045)),
      darkWalnutMat,
    );
    dartGroup.add(cabBack);

    const doorGeo = res.trackGeo(new THREE.BoxGeometry(0.32, 0.76, 0.025));
    const leftDoor = new THREE.Mesh(doorGeo, wallWoodMat);
    leftDoor.position.set(-0.48, 0, 0.09);
    leftDoor.rotation.y = 0.42;
    dartGroup.add(leftDoor);

    const rightDoor = new THREE.Mesh(doorGeo, wallWoodMat);
    rightDoor.position.set(0.48, 0, 0.09);
    rightDoor.rotation.y = -0.42;
    dartGroup.add(rightDoor);

    const dartTex = res.trackTex(createDartboardTexture(maxAnisotropy));
    const dartMat = res.trackMat(new THREE.MeshStandardMaterial({ map: dartTex, roughness: 0.78 }));
    const dartDiscGeo = res.trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.032, 24));
    dartDiscGeo.rotateX(Math.PI / 2);
    const dartDisc = new THREE.Mesh(dartDiscGeo, dartMat);
    dartDisc.position.z = 0.038;
    dartGroup.add(dartDisc);

    const dartRing = new THREE.Mesh(
      res.trackGeo(new THREE.TorusGeometry(0.282, 0.008, 8, 24)),
      brassTrimMat,
    );
    dartRing.position.z = 0.048;
    dartGroup.add(dartRing);

    const dartLamp = new THREE.Mesh(picLampGeo, brassTrimMat);
    dartLamp.position.set(0, 0.44, 0.08);
    dartGroup.add(dartLamp);
    roomGroup.add(dartGroup);

    // Matching Framed Tavern Sign above the Brown Leather Sofa (Z = -roomHalfZ + 0.075)
    if (pubSignTex) {
      const sofaSignMat = res.trackMat(
        new THREE.MeshStandardMaterial({ map: pubSignTex, roughness: 0.42 }),
      );
      const sofaSignFrame = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(1.48, 0.42, 0.045)),
        darkWalnutMat,
      );
      sofaSignFrame.position.set(0, 1.56, -roomHalfZ + 0.075);
      roomGroup.add(sofaSignFrame);

      const sofaSignFace = new THREE.Mesh(
        res.trackGeo(new THREE.PlaneGeometry(1.38, 0.34)),
        sofaSignMat,
      );
      sofaSignFace.position.set(0, 1.56, -roomHalfZ + 0.1);
      roomGroup.add(sofaSignFace);

      const sofaLamp = new THREE.Mesh(picLampGeo, brassTrimMat);
      sofaLamp.position.set(0, 1.84, -roomHalfZ + 0.15);
      roomGroup.add(sofaLamp);
    }
  } else if (isBoteco) {
    // Stacked plastic beer crates (engradados) flanking the wooden bar counter
    const crateGeo = res.trackGeo(new THREE.BoxGeometry(0.42, 0.3, 0.32));
    const crateYellowMat = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd49b1a, roughness: 0.55, metalness: 0.02 }),
    );
    const crateBlueMat = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e4d8c, roughness: 0.55, metalness: 0.02 }),
    );
    const crates: [number, number, number, boolean][] = [
      [5.36, -0.84 + 0.15, -2.26, true],
      [5.36, -0.84 + 0.45, -2.26, false],
      [5.36, -0.84 + 0.15, 2.28, false],
      [5.36, -0.84 + 0.45, 2.28, true],
    ];
    for (const [cx, cy, cz, isYellow] of crates) {
      const crate = new THREE.Mesh(crateGeo, isYellow ? crateYellowMat : crateBlueMat);
      crate.position.set(cx, cy, cz);
      roomGroup.add(crate);
    }

    // Chalkboard Menu ("CARDÁPIO DO DIA") on Left Brick Wall
    const menuTex = res.trackTex(createBotecoMenuTexture(maxAnisotropy));
    const menuMat = res.trackMat(new THREE.MeshStandardMaterial({ map: menuTex, roughness: 0.85 }));
    const menuFrame = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.82, 1.08, 0.04)),
      darkWalnutMat,
    );
    menuFrame.position.set(-roomHalfX + 0.075, 1.48, -2.1);
    menuFrame.rotation.y = Math.PI / 2;
    roomGroup.add(menuFrame);

    const menuFace = new THREE.Mesh(res.trackGeo(new THREE.PlaneGeometry(0.74, 1.0)), menuMat);
    menuFace.position.set(-roomHalfX + 0.1, 1.48, -2.1);
    menuFace.rotation.y = Math.PI / 2;
    roomGroup.add(menuFace);

    // Vintage Horizontal Bar Sign above the Wooden Bench
    if (botecoSignTex) {
      const benchSignMat = res.trackMat(
        new THREE.MeshStandardMaterial({ map: botecoSignTex, roughness: 0.36 }),
      );
      const benchSignFrame = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(1.54, 0.44, 0.036)),
        darkWalnutMat,
      );
      benchSignFrame.position.set(0, 1.56, -roomHalfZ + 0.075);
      roomGroup.add(benchSignFrame);

      const benchSignFace = new THREE.Mesh(
        res.trackGeo(new THREE.PlaneGeometry(1.44, 0.36)),
        benchSignMat,
      );
      benchSignFace.position.set(0, 1.56, -roomHalfZ + 0.096);
      roomGroup.add(benchSignFace);
    }
  } else if (isNeon && neonCyanMat && neonPinkMat && neonPurpleMat) {
    // 2 Chrome & Neon Floor Speaker Towers flanking the bar counter (facing -X)
    const spkCabGeo = res.trackGeo(new THREE.BoxGeometry(0.42, 1.18, 0.46));
    const spkCapGeo = res.trackGeo(new THREE.BoxGeometry(0.45, 0.04, 0.49));
    const coneBigGeo = res.trackGeo(new THREE.CylinderGeometry(0.145, 0.06, 0.04, 18));
    coneBigGeo.rotateZ(Math.PI / 2);
    const coneSmallGeo = res.trackGeo(new THREE.CylinderGeometry(0.105, 0.045, 0.035, 16));
    coneSmallGeo.rotateZ(Math.PI / 2);
    const ringBigGeo = res.trackGeo(new THREE.TorusGeometry(0.155, 0.012, 8, 22));
    ringBigGeo.rotateY(Math.PI / 2);
    const ringSmallGeo = res.trackGeo(new THREE.TorusGeometry(0.115, 0.01, 8, 20));
    ringSmallGeo.rotateY(Math.PI / 2);
    const dustBigGeo = res.trackGeo(new THREE.SphereGeometry(0.052, 12, 12));
    const dustSmallGeo = res.trackGeo(new THREE.SphereGeometry(0.038, 12, 12));

    const spkCoords: [number, number, boolean][] = [
      [5.32, -2.55, true],
      [5.32, 2.55, false],
    ];
    for (const [sx, sz, isCyan] of spkCoords) {
      const spk = new THREE.Group();
      spk.position.set(sx, -0.84, sz);

      const cab = new THREE.Mesh(spkCabGeo, darkWalnutMat);
      cab.position.y = 0.59;
      spk.add(cab);

      const cap = new THREE.Mesh(spkCapGeo, metalAccentMat);
      cap.position.y = 1.2;
      spk.add(cap);

      const cBig = new THREE.Mesh(coneBigGeo, darkChromeMat);
      cBig.position.set(-0.205, 0.38, 0);
      spk.add(cBig);
      const rBig = new THREE.Mesh(ringBigGeo, isCyan ? neonCyanMat : neonPinkMat);
      rBig.position.set(-0.214, 0.38, 0);
      spk.add(rBig);
      const dBig = new THREE.Mesh(dustBigGeo, metalAccentMat);
      dBig.position.set(-0.215, 0.38, 0);
      spk.add(dBig);

      const cSm = new THREE.Mesh(coneSmallGeo, darkChromeMat);
      cSm.position.set(-0.205, 0.82, 0);
      spk.add(cSm);
      const rSm = new THREE.Mesh(ringSmallGeo, isCyan ? neonPinkMat : neonCyanMat);
      rSm.position.set(-0.214, 0.82, 0);
      spk.add(rSm);
      const dSm = new THREE.Mesh(dustSmallGeo, metalAccentMat);
      dSm.position.set(-0.215, 0.82, 0);
      spk.add(dSm);

      roomGroup.add(spk);
    }

    // Flush queued instanced retro martini glasses & glowing neon cocktails
    if (martiniGeo && martiniGlassMat && martiniMats.length > 0) {
      addInstancedMeshes(martiniGeo, martiniGlassMat, martiniMats, roomGroup);
    }
    if (martiniLiqGeo && martiniCyanMats.length > 0) {
      addInstancedMeshes(martiniLiqGeo, neonCyanMat, martiniCyanMats, roomGroup);
    }
    if (martiniLiqGeo && martiniPinkMats.length > 0) {
      addInstancedMeshes(martiniLiqGeo, neonPinkMat, martiniPinkMats, roomGroup);
    }

    // Composite Upright 1980s Arcade Cabinet against Left Wall (X = -roomHalfX + 0.38, Z = -2.1, facing +X)
    const arc = new THREE.Group();
    arc.position.set(-roomHalfX + 0.38, -0.84, -2.1);

    const arcBase = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.68, 0.9, 0.72)), darkWalnutMat);
    arcBase.position.y = 0.45;
    arc.add(arcBase);

    const arcDeck = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.32, 0.08, 0.74)), wallWoodMat);
    arcDeck.position.set(0.28, 0.92, 0);
    arcDeck.rotation.z = -0.18;
    arc.add(arcDeck);

    const arcHood = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(0.56, 0.72, 0.72)), darkWalnutMat);
    arcHood.position.set(-0.06, 1.26, 0);
    arc.add(arcHood);

    const arcMarqueeBox = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.62, 0.2, 0.74)),
      darkWalnutMat,
    );
    arcMarqueeBox.position.set(-0.02, 1.72, 0);
    arc.add(arcMarqueeBox);

    const marqueeGlow = new THREE.Mesh(
      res.trackGeo(new THREE.PlaneGeometry(0.66, 0.14)),
      neonPinkMat,
    );
    marqueeGlow.rotation.y = Math.PI / 2;
    marqueeGlow.position.set(0.295, 1.72, 0);
    arc.add(marqueeGlow);

    const crtTex = res.trackTex(createNeonArcadeScreenTexture(maxAnisotropy));
    const crtMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        map: crtTex,
        emissiveMap: crtTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.75,
        roughness: 0.26,
      }),
    );
    const crtScreen = new THREE.Mesh(res.trackGeo(new THREE.PlaneGeometry(0.58, 0.56)), crtMat);
    crtScreen.rotation.y = Math.PI / 2;
    crtScreen.position.set(0.23, 1.28, 0);
    arc.add(crtScreen);

    // Purple neon T-molding side strips
    const tMoldGeo = res.trackGeo(new THREE.BoxGeometry(0.022, 1.78, 0.022));
    for (const tz of [-0.362, 0.362]) {
      const tm = new THREE.Mesh(tMoldGeo, neonPurpleMat);
      tm.position.set(0.24, 0.9, tz);
      arc.add(tm);
    }

    // Twin arcade joysticks & glowing coin-return slots
    const stickGeo = res.trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 8));
    const knobGeo = res.trackGeo(new THREE.SphereGeometry(0.02, 10, 10));
    const coinGeo = res.trackGeo(new THREE.BoxGeometry(0.015, 0.075, 0.055));
    for (const [jz, isCyan] of [
      [-0.18, true],
      [0.14, false],
    ] as const) {
      const st = new THREE.Mesh(stickGeo, metalAccentMat);
      st.position.set(0.32, 0.99, jz);
      arc.add(st);

      const kn = new THREE.Mesh(knobGeo, isCyan ? neonCyanMat : neonPinkMat);
      kn.position.set(0.32, 1.028, jz);
      arc.add(kn);

      const coin = new THREE.Mesh(coinGeo, neonPinkMat);
      coin.position.set(0.345, 0.52, jz * 0.5);
      arc.add(coin);
    }
    roomGroup.add(arc);

    // Matching glowing horizontal neon sign above the vinyl booth sofa
    if (neonSignTex) {
      const sofaSignMat = res.trackMat(
        new THREE.MeshStandardMaterial({
          map: neonSignTex,
          emissiveMap: neonSignTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.78,
          roughness: 0.34,
        }),
      );
      const sofaSignFrame = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(1.64, 0.46, 0.04)),
        darkWalnutMat,
      );
      sofaSignFrame.position.set(0, 1.56, -roomHalfZ + 0.075);
      roomGroup.add(sofaSignFrame);

      const sofaSignFace = new THREE.Mesh(
        res.trackGeo(new THREE.PlaneGeometry(1.56, 0.4)),
        sofaSignMat,
      );
      sofaSignFace.position.set(0, 1.56, -roomHalfZ + 0.098);
      roomGroup.add(sofaSignFace);
    }
  } else if (isIzakaya) {
    // 16 hanging ribbed red & yellow chochin paper lanterns (8 red, 8 yellow)
    const chochinProfile: THREE.Vector2[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const y = (t - 0.5) * 0.36;
      const env = Math.max(0, Math.sin(t * Math.PI));
      const rib = 1 + Math.sin(t * Math.PI * 12) * 0.024;
      const r = Math.max(0.048, (0.048 + 0.098 * Math.pow(env, 0.72)) * rib);
      chochinProfile.push(new THREE.Vector2(r, y));
    }
    const chochinGeo = res.trackGeo(new THREE.LatheGeometry(chochinProfile, 20));
    const chochinCapGeo = res.trackGeo(new THREE.CylinderGeometry(0.058, 0.058, 0.028, 16));
    const chochinCordGeo = res.trackGeo(new THREE.CylinderGeometry(0.004, 0.004, 1, 6));

    const redChochinTex = res.trackTex(createChochinTexture('red', maxAnisotropy));
    const yellowChochinTex = res.trackTex(createChochinTexture('yellow', maxAnisotropy));
    const redChochinMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        map: redChochinTex,
        emissiveMap: redChochinTex,
        emissive: 0xffd2a0,
        emissiveIntensity: 1.35,
        roughness: 0.78,
      }),
    );
    const yellowChochinMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        map: yellowChochinTex,
        emissiveMap: yellowChochinTex,
        emissive: 0xffd8a4,
        emissiveIntensity: 1.25,
        roughness: 0.78,
      }),
    );

    const lanternSpecs: { x: number; y: number; z: number; red: boolean }[] = [
      // 5 along bar
      { x: 4.65, y: 2.12, z: -1.6, red: true },
      { x: 4.65, y: 2.04, z: -0.8, red: false },
      { x: 4.65, y: 2.16, z: 0.0, red: true },
      { x: 4.65, y: 2.04, z: 0.8, red: false },
      { x: 4.65, y: 2.12, z: 1.6, red: true },
      // 5 along back bench
      { x: -2.8, y: 2.28, z: -4.2, red: false },
      { x: -1.4, y: 2.18, z: -4.2, red: true },
      { x: 0.0, y: 2.34, z: -4.2, red: false },
      { x: 1.4, y: 2.18, z: -4.2, red: true },
      { x: 2.8, y: 2.28, z: -4.2, red: false },
      // 3 along left wall
      { x: -5.1, y: 2.22, z: -2.6, red: true },
      { x: -5.1, y: 2.32, z: 0.0, red: false },
      { x: -5.1, y: 2.2, z: 2.4, red: true },
      // 3 along front wall
      { x: -2.2, y: 2.26, z: 4.35, red: false },
      { x: 0.0, y: 2.36, z: 4.35, red: true },
      { x: 2.2, y: 2.26, z: 4.35, red: false },
    ];
    const redLanternMats: THREE.Matrix4[] = [];
    const yellowLanternMats: THREE.Matrix4[] = [];
    const lanternCapMats: THREE.Matrix4[] = [];
    const lanternCordMats: THREE.Matrix4[] = [];
    for (const ls of lanternSpecs) {
      const faceYaw = Math.atan2(-ls.x, -ls.z);
      instDummy.position.set(ls.x, ls.y, ls.z);
      instDummy.rotation.set(0, faceYaw, 0);
      instDummy.scale.set(1, 1, 1);
      instDummy.updateMatrix();
      (ls.red ? redLanternMats : yellowLanternMats).push(instDummy.matrix.clone());

      instDummy.rotation.set(0, 0, 0);
      for (const cy of [ls.y - 0.182, ls.y + 0.182]) {
        instDummy.position.set(ls.x, cy, ls.z);
        instDummy.updateMatrix();
        lanternCapMats.push(instDummy.matrix.clone());
      }

      const cordLen = Math.max(0.1, 3.22 - (ls.y + 0.18));
      instDummy.position.set(ls.x, (ls.y + 0.18 + 3.22) * 0.5, ls.z);
      instDummy.scale.set(1, cordLen, 1);
      instDummy.updateMatrix();
      lanternCordMats.push(instDummy.matrix.clone());
    }
    instDummy.rotation.set(0, 0, 0);
    instDummy.scale.set(1, 1, 1);
    addInstancedMeshes(chochinGeo, redChochinMat, redLanternMats, roomGroup);
    addInstancedMeshes(chochinGeo, yellowChochinMat, yellowLanternMats, roomGroup);
    addInstancedMeshes(chochinCapGeo, darkWalnutMat, lanternCapMats, roomGroup);
    addInstancedMeshes(chochinCordGeo, darkChromeMat, lanternCordMats, roomGroup);

    // 2 minimalist dark-stone rectangular bamboo troughs flanking the bar
    const stoneMat = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x272421, roughness: 0.86, metalness: 0.04 }),
    );
    const gravelMat = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x9c968b, roughness: 0.94, metalness: 0.0 }),
    );
    const bambooMat = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x4d7c3f, roughness: 0.52, metalness: 0.02 }),
    );
    const bambooNodeMat = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2c4724, roughness: 0.62, metalness: 0.02 }),
    );
    const bambooLeafMat = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3f6a34, roughness: 0.68, metalness: 0.0 }),
    );

    const troughGeo = res.trackGeo(new THREE.BoxGeometry(0.46, 0.36, 0.96));
    const troughGravelGeo = res.trackGeo(new THREE.BoxGeometry(0.4, 0.024, 0.9));
    const culmGeo = res.trackGeo(new THREE.CylinderGeometry(0.016, 0.02, 1, 8));
    const nodeGeo = res.trackGeo(new THREE.CylinderGeometry(0.021, 0.021, 0.014, 8));
    const bLeafGeo = res.trackGeo(new THREE.SphereGeometry(0.06, 6, 5));

    const culmMats: THREE.Matrix4[] = [];
    const nodeMats: THREE.Matrix4[] = [];
    const bLeafMats: THREE.Matrix4[] = [];

    const addBambooStalk = (bx: number, baseY: number, bz: number, h: number, tiltX: number, tiltZ: number, seed: number) => {
      instDummy.position.set(bx, baseY + h * 0.5, bz);
      instDummy.rotation.set(tiltX, 0, tiltZ);
      instDummy.scale.set(1, h, 1);
      instDummy.updateMatrix();
      culmMats.push(instDummy.matrix.clone());

      instDummy.scale.set(1, 1, 1);
      for (let ny = 0.38; ny < h - 0.14; ny += 0.42) {
        instDummy.position.set(bx + Math.sin(tiltZ) * -ny, baseY + ny, bz + Math.sin(tiltX) * ny);
        instDummy.rotation.set(tiltX, 0, tiltZ);
        instDummy.updateMatrix();
        nodeMats.push(instDummy.matrix.clone());

        if (ny > h * 0.52) {
          for (let li = 0; li < 2; li++) {
            const yaw = seed * 1.7 + ny * 4.1 + li * 2.4;
            instDummy.position.set(
              bx + Math.cos(yaw) * 0.075,
              baseY + ny + 0.03,
              bz + Math.sin(yaw) * 0.075,
            );
            instDummy.rotation.set(0.32, yaw, 0.18 * (li === 0 ? 1 : -1));
            instDummy.scale.set(0.28, 0.06, 1.45);
            instDummy.updateMatrix();
            bLeafMats.push(instDummy.matrix.clone());
          }
          instDummy.scale.set(1, 1, 1);
        }
      }
    };

    const troughOffsets: [number, number, number][] = [
      [-0.08, -0.34, 2.15],
      [0.06, -0.22, 1.82],
      [-0.04, -0.09, 2.34],
      [0.08, 0.03, 1.98],
      [-0.07, 0.16, 2.22],
      [0.05, 0.27, 1.74],
      [-0.02, 0.36, 2.04],
    ];
    for (const [ti, tz] of [
      [0, -2.55],
      [1, 2.55],
    ] as const) {
      const tx = 5.34;
      const trough = new THREE.Mesh(troughGeo, stoneMat);
      trough.position.set(tx, -0.84 + 0.18, tz);
      roomGroup.add(trough);

      const grav = new THREE.Mesh(troughGravelGeo, gravelMat);
      grav.position.set(tx, -0.84 + 0.354, tz);
      roomGroup.add(grav);

      troughOffsets.forEach(([ox, oz, h], si) => {
        const tiltX = ((si % 3) - 1) * 0.028;
        const tiltZ = ((si % 2) === 0 ? 1 : -1) * 0.026;
        addBambooStalk(tx + ox, -0.84 + 0.34, tz + oz, h, tiltX, tiltZ, ti * 10 + si);
      });
    }

    // Matching 2 sleek matte-charcoal ceramic cylindrical corner bamboo planters (replaces default cones in #9)
    const cornerPotGeo = res.trackGeo(new THREE.CylinderGeometry(0.24, 0.21, 0.48, 18));
    const cornerGravelGeo = res.trackGeo(new THREE.CylinderGeometry(0.215, 0.215, 0.022, 16));
    const potStalks: [number, number, number][] = [
      [0.0, 0.0, 1.95],
      [0.085, 0.05, 1.68],
      [-0.08, 0.06, 1.82],
      [0.03, -0.09, 1.56],
      [-0.07, -0.075, 1.72],
    ];
    for (const [pi, [px, pz]] of [
      [0, [5.15, -4.4] as const],
      [1, [-5.15, 4.4] as const],
    ] as const) {
      const pot = new THREE.Mesh(cornerPotGeo, stoneMat);
      pot.position.set(px, -0.84 + 0.24, pz);
      roomGroup.add(pot);

      const grav = new THREE.Mesh(cornerGravelGeo, gravelMat);
      grav.position.set(px, -0.84 + 0.47, pz);
      roomGroup.add(grav);

      potStalks.forEach(([ox, oz, h], si) => {
        addBambooStalk(px + ox, -0.84 + 0.45, pz + oz, h, ox * 0.28, -oz * 0.28, 30 + pi * 10 + si);
      });
    }
    instDummy.rotation.set(0, 0, 0);
    instDummy.scale.set(1, 1, 1);
    addInstancedMeshes(culmGeo, bambooMat, culmMats, roomGroup);
    addInstancedMeshes(nodeGeo, bambooNodeMat, nodeMats, roomGroup);
    addInstancedMeshes(bLeafGeo, bambooLeafMat, bLeafMats, roomGroup);

    // Minimalist tokonoma cedar pedestal + sculptural bonsai against left wall (flush on floor)
    const bonsaiGroup = new THREE.Group();
    bonsaiGroup.position.set(-roomHalfX + 0.36, -0.84, -2.1);

    const pedBody = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.48, 0.88, 0.48)),
      darkWalnutMat,
    );
    pedBody.position.y = 0.44;
    bonsaiGroup.add(pedBody);

    const pedCap = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.54, 0.036, 0.54)),
      wallWoodMat,
    );
    pedCap.position.y = 0.898;
    bonsaiGroup.add(pedCap);

    const tray = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.38, 0.065, 0.28)),
      stoneMat,
    );
    tray.position.y = 0.948;
    bonsaiGroup.add(tray);

    const mossMat = res.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x4b633c, roughness: 0.92, metalness: 0.0 }),
    );
    const mossPad = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(0.33, 0.024, 0.23)),
      mossMat,
    );
    mossPad.position.y = 0.985;
    bonsaiGroup.add(mossPad);

    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.99, 0.0),
      new THREE.Vector3(-0.04, 1.11, 0.02),
      new THREE.Vector3(0.05, 1.24, -0.02),
      new THREE.Vector3(0.02, 1.37, 0.0),
    ]);
    const trunk = new THREE.Mesh(
      res.trackGeo(new THREE.TubeGeometry(trunkCurve, 14, 0.022, 8, false)),
      darkWalnutMat,
    );
    bonsaiGroup.add(trunk);

    const branchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.01, 1.16, 0.01),
      new THREE.Vector3(-0.09, 1.22, 0.04),
      new THREE.Vector3(-0.15, 1.25, 0.05),
    ]);
    const branch = new THREE.Mesh(
      res.trackGeo(new THREE.TubeGeometry(branchCurve, 8, 0.013, 6, false)),
      darkWalnutMat,
    );
    bonsaiGroup.add(branch);

    const cloudGeo = res.trackGeo(new THREE.SphereGeometry(0.11, 10, 8));
    const clouds: [number, number, number, number, number, number][] = [
      [0.02, 1.4, 0.0, 1.15, 0.42, 0.95],
      [0.14, 1.3, -0.03, 0.95, 0.36, 0.8],
      [-0.16, 1.27, 0.05, 0.92, 0.35, 0.78],
      [0.04, 1.22, 0.09, 0.72, 0.32, 0.66],
    ];
    for (const [cx, cy, cz, sx, sy, sz] of clouds) {
      const pad = new THREE.Mesh(cloudGeo, bambooLeafMat);
      pad.position.set(cx, cy, cz);
      pad.scale.set(sx, sy, sz);
      bonsaiGroup.add(pad);
    }
    roomGroup.add(bonsaiGroup);

    // Matching framed horizontal wooden kanban sign above the back-wall cedar bench
    if (izakayaSignTex) {
      const sofaSignMat = res.trackMat(
        new THREE.MeshStandardMaterial({
          map: izakayaSignTex,
          emissiveMap: izakayaSignTex,
          emissive: 0xffe4b8,
          emissiveIntensity: 0.28,
          roughness: 0.62,
        }),
      );
      const sofaSignFrame = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(1.64, 0.44, 0.04)),
        darkWalnutMat,
      );
      sofaSignFrame.position.set(0, 1.56, -roomHalfZ + 0.075);
      roomGroup.add(sofaSignFrame);

      const sofaSignFace = new THREE.Mesh(
        res.trackGeo(new THREE.PlaneGeometry(1.56, 0.38)),
        sofaSignMat,
      );
      sofaSignFace.position.set(0, 1.56, -roomHalfZ + 0.098);
      roomGroup.add(sofaSignFace);
    }

    // Flush queued ceramic sake sets (tokkuri, ochoko cups & square cedar coasters)
    if (tokkuriGeo && ochokoGeo && sakeCoasterGeo && tokkuriMats.length > 0) {
      const stonewareMat = res.trackMat(
        new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.72, metalness: 0.04 }),
      );
      const porcelainMat = res.trackMat(
        new THREE.MeshStandardMaterial({ color: 0xeae3d2, roughness: 0.28, metalness: 0.02 }),
      );
      addInstancedMeshes(sakeCoasterGeo, wallWoodMat, sakeCoasterMats, roomGroup);
      addInstancedMeshes(tokkuriGeo, stonewareMat, tokkuriMats, roomGroup);
      addInstancedMeshes(ochokoGeo, porcelainMat, ochokoMats, roomGroup);
    }
  } else if (isSaloon) {
    // 11 Oak whiskey barrels with 4 forged wrought-iron hoops each (flush at y = -0.84)
    const barrelProfile = [
      new THREE.Vector2(0.003, 0.0),
      new THREE.Vector2(0.24, 0.0),
      new THREE.Vector2(0.268, 0.14),
      new THREE.Vector2(0.298, 0.34),
      new THREE.Vector2(0.305, 0.44),
      new THREE.Vector2(0.298, 0.54),
      new THREE.Vector2(0.268, 0.74),
      new THREE.Vector2(0.24, 0.88),
      new THREE.Vector2(0.003, 0.88),
    ];
    const barrelGeo = res.trackGeo(new THREE.LatheGeometry(barrelProfile, 20));
    const hoopUnitGeo = res.trackGeo(new THREE.CylinderGeometry(1, 1, 0.038, 20, 1, true));
    const hoopSpecs: { y: number; r: number }[] = [
      { y: 0.08, r: 0.262 },
      { y: 0.28, r: 0.296 },
      { y: 0.6, r: 0.296 },
      { y: 0.8, r: 0.262 },
    ];
    const barrelCoords: [number, number, number][] = [
      // Back-right corner cluster (plus 1 stacked)
      [5.35, -0.84, -4.45],
      [4.72, -0.84, -4.55],
      [5.45, -0.84, -3.82],
      [5.35, -0.84 + 0.88, -4.45],
      // Back-left corner cluster
      [-5.35, -0.84, -4.55],
      [-4.72, -0.84, -4.62],
      [-5.45, -0.84, -3.92],
      // Flanking bar ends
      [5.35, -0.84, -2.55],
      [5.35, -0.84, 2.55],
      // Front corners
      [5.38, -0.84, 4.48],
      [-5.35, -0.84, 4.52],
    ];
    const barrelMats: THREE.Matrix4[] = [];
    const hoopMats: THREE.Matrix4[] = [];
    barrelCoords.forEach(([bx, by, bz], bi) => {
      instDummy.rotation.set(0, bi * 0.63, 0);
      instDummy.scale.set(1, 1, 1);
      instDummy.position.set(bx, by, bz);
      instDummy.updateMatrix();
      barrelMats.push(instDummy.matrix.clone());

      for (const hs of hoopSpecs) {
        instDummy.rotation.set(0, 0, 0);
        instDummy.scale.set(hs.r, 1, hs.r);
        instDummy.position.set(bx, by + hs.y, bz);
        instDummy.updateMatrix();
        hoopMats.push(instDummy.matrix.clone());
      }
    });
    instDummy.scale.set(1, 1, 1);
    instDummy.rotation.set(0, 0, 0);
    addInstancedMeshes(barrelGeo, wallWoodMat, barrelMats, roomGroup);
    addInstancedMeshes(hoopUnitGeo, darkChromeMat, hoopMats, roomGroup);

    // 3 vintage glowing kerosene table lanterns resting flush on barrels
    const lanBaseGeo = res.trackGeo(new THREE.CylinderGeometry(0.068, 0.088, 0.065, 14));
    const lanGlobeGeo = res.trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.032, 0.0),
          new THREE.Vector2(0.062, 0.052),
          new THREE.Vector2(0.066, 0.1),
          new THREE.Vector2(0.048, 0.15),
          new THREE.Vector2(0.034, 0.195),
        ],
        12,
      ),
    );
    const lanHoodGeo = res.trackGeo(new THREE.ConeGeometry(0.082, 0.048, 12));
    const lanBaseMats: THREE.Matrix4[] = [];
    const lanGlobeMats: THREE.Matrix4[] = [];
    const lanHoodMats: THREE.Matrix4[] = [];
    for (const [lx, lz] of [
      [5.35, 2.55],
      [-5.35, 4.52],
      [4.72, -4.55],
    ]) {
      const ly = -0.84 + 0.88;
      instDummy.position.set(lx, ly + 0.0325, lz);
      instDummy.updateMatrix();
      lanBaseMats.push(instDummy.matrix.clone());

      instDummy.position.set(lx, ly + 0.062, lz);
      instDummy.updateMatrix();
      lanGlobeMats.push(instDummy.matrix.clone());

      instDummy.position.set(lx, ly + 0.275, lz);
      instDummy.updateMatrix();
      lanHoodMats.push(instDummy.matrix.clone());
    }
    addInstancedMeshes(lanBaseGeo, darkChromeMat, lanBaseMats, roomGroup);
    addInstancedMeshes(lanGlobeGeo, warmGlowMat, lanGlobeMats, roomGroup);
    addInstancedMeshes(lanHoodGeo, darkChromeMat, lanHoodMats, roomGroup);

    // Iconic rustic batwing swinging saloon doors on the left wall (clear of chair rail, pilasters & poster)
    const doorGroup = new THREE.Group();
    doorGroup.position.set(-roomHalfX + 0.115, -0.84, -2.15);
    doorGroup.rotation.y = Math.PI / 2;

    const jambGeo = res.trackGeo(new THREE.BoxGeometry(0.12, 2.38, 0.18));
    for (const jx of [-0.72, 0.72]) {
      const jamb = new THREE.Mesh(jambGeo, darkWalnutMat);
      jamb.position.set(jx, 1.19, 0);
      doorGroup.add(jamb);
    }
    const lintel = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(1.62, 0.16, 0.18)),
      darkWalnutMat,
    );
    lintel.position.set(0, 2.42, 0);
    doorGroup.add(lintel);

    const nightBackdropMat = res.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x07050a }),
    );
    const backdrop = new THREE.Mesh(
      res.trackGeo(new THREE.PlaneGeometry(1.32, 2.3)),
      nightBackdropMat,
    );
    backdrop.position.set(0, 1.17, 0.005);
    doorGroup.add(backdrop);

    const stileGeo = res.trackGeo(new THREE.BoxGeometry(0.068, 1.16, 0.044));
    const railGeo = res.trackGeo(new THREE.BoxGeometry(0.58, 0.08, 0.044));
    const louverGeo = res.trackGeo(new THREE.BoxGeometry(0.46, 0.022, 0.042));
    const hingeGeo = res.trackGeo(new THREE.BoxGeometry(0.11, 0.036, 0.052));
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.64, 1.14, 0.045);
      pivot.rotation.y = side * 0.15;
      const inward = -side;

      const outerStile = new THREE.Mesh(stileGeo, wallWoodMat);
      outerStile.position.set(inward * 0.038, 0, 0);
      pivot.add(outerStile);

      const innerStile = new THREE.Mesh(stileGeo, wallWoodMat);
      innerStile.position.set(inward * 0.56, 0, 0);
      pivot.add(innerStile);

      for (const ry of [-0.54, 0.54]) {
        const rail = new THREE.Mesh(railGeo, darkWalnutMat);
        rail.position.set(inward * 0.3, ry, 0);
        pivot.add(rail);
      }

      for (let li = -3; li <= 3; li++) {
        const slat = new THREE.Mesh(louverGeo, wallWoodMat);
        slat.position.set(inward * 0.3, li * 0.125, 0);
        slat.rotation.x = 0.36;
        pivot.add(slat);
      }

      for (const hy of [-0.42, 0.42]) {
        const hinge = new THREE.Mesh(hingeGeo, darkChromeMat);
        hinge.position.set(inward * 0.05, hy, 0);
        pivot.add(hinge);
      }

      doorGroup.add(pivot);
    }
    roomGroup.add(doorGroup);

    // Decorative wall-mounted wooden wagon wheel on left wall (between poster and front-left sconce)
    const wallWheel = new THREE.Group();
    wallWheel.position.set(-roomHalfX + 0.12, 1.52, 1.55);
    wallWheel.rotation.y = Math.PI / 2;

    const wwRim = new THREE.Mesh(
      res.trackGeo(new THREE.TorusGeometry(0.46, 0.036, 10, 26)),
      wallWoodMat,
    );
    wallWheel.add(wwRim);

    const wwTire = new THREE.Mesh(
      res.trackGeo(new THREE.TorusGeometry(0.496, 0.011, 8, 26)),
      darkChromeMat,
    );
    wallWheel.add(wwTire);

    const wwHubGeo = res.trackGeo(new THREE.CylinderGeometry(0.072, 0.072, 0.11, 14));
    wwHubGeo.rotateX(Math.PI / 2);
    const wwHub = new THREE.Mesh(wwHubGeo, darkWalnutMat);
    wallWheel.add(wwHub);

    const wwSpokeGeo = res.trackGeo(new THREE.CylinderGeometry(0.012, 0.016, 0.42, 8));
    const wwSpokeMats: THREE.Matrix4[] = [];
    const upAxis = new THREE.Vector3(0, 1, 0);
    const spokeDir = new THREE.Vector3();
    instDummy.scale.set(1, 1, 1);
    for (let s = 0; s < 10; s++) {
      const a = (s * Math.PI * 2) / 10;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      spokeDir.set(ca, sa, 0).normalize();
      instDummy.position.set(ca * 0.255, sa * 0.255, 0);
      instDummy.quaternion.setFromUnitVectors(upAxis, spokeDir);
      instDummy.updateMatrix();
      wwSpokeMats.push(instDummy.matrix.clone());
    }
    instDummy.quaternion.identity();
    addInstancedMeshes(wwSpokeGeo, wallWoodMat, wwSpokeMats, wallWheel);
    roomGroup.add(wallWheel);

    // 2 stacked rustic wooden whiskey crates in front-right corner beside the barrel
    const crateGeo = res.trackGeo(new THREE.BoxGeometry(0.56, 0.36, 0.42));
    const crateBot = new THREE.Mesh(crateGeo, wallWoodMat);
    crateBot.position.set(4.58, -0.84 + 0.18, 4.52);
    crateBot.rotation.y = 0.08;
    roomGroup.add(crateBot);

    const crateTop = new THREE.Mesh(crateGeo, darkWalnutMat);
    crateTop.position.set(4.58, -0.84 + 0.36 + 0.18, 4.52);
    crateTop.rotation.y = -0.18;
    roomGroup.add(crateTop);

    // Matching framed "GOLDEN SPUR SALOON" signboard above the back-wall bench
    if (saloonSignTex) {
      const sofaSignMat = res.trackMat(
        new THREE.MeshStandardMaterial({
          map: saloonSignTex,
          emissiveMap: saloonSignTex,
          emissive: 0xffd28a,
          emissiveIntensity: 0.22,
          roughness: 0.74,
        }),
      );
      const sofaSignFrame = new THREE.Mesh(
        res.trackGeo(new THREE.BoxGeometry(1.68, 0.44, 0.04)),
        darkWalnutMat,
      );
      sofaSignFrame.position.set(0, 1.56, -roomHalfZ + 0.075);
      roomGroup.add(sofaSignFrame);

      const sofaSignFace = new THREE.Mesh(
        res.trackGeo(new THREE.PlaneGeometry(1.58, 0.36)),
        sofaSignMat,
      );
      sofaSignFace.position.set(0, 1.56, -roomHalfZ + 0.098);
      roomGroup.add(sofaSignFace);
    }
  }

  // 8c. Signature Cultural Centerpiece (1 unique themed 3D object per bar, strictly gated)
  roomGroup.add(
    buildCulturalCenterpiece(theme, res, maxAnisotropy, {
      wallWoodMat,
      darkWalnutMat,
      brassTrimMat,
      darkChromeMat,
      metalAccentMat,
      warmGlowMat,
      neonCyanMat,
      neonPinkMat,
      neonPurpleMat,
    }),
  );

  // 9. Decorative Planters in Far Corners (chrome for Neon, terracotta for Boteco, brass otherwise; Izakaya uses bamboo pots and Saloon uses oak barrels above)
  if (!isIzakaya && !isSaloon) {
    const potGeo = res.trackGeo(new THREE.CylinderGeometry(0.24, 0.17, 0.48, 16));
    const potMat = isBoteco
      ? res.trackMat(new THREE.MeshStandardMaterial({ color: 0x9e4c30, roughness: 0.85, metalness: 0.02 }))
      : metalAccentMat;
    const soilMat = res.trackMat(new THREE.MeshStandardMaterial({ color: 0x1a120b, roughness: 0.95 }));
    const leafMat = res.trackMat(
      new THREE.MeshStandardMaterial({
        color: isNeon ? 0x0d9488 : isBoteco ? 0x1c633b : 0x14452f,
        roughness: isNeon ? 0.5 : 0.65,
      }),
    );
    const leafGeo = res.trackGeo(new THREE.ConeGeometry(0.11, 0.65, 6));

    const soilGeo = res.trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 14));
    const potNeonRimGeo = isNeon ? res.trackGeo(new THREE.TorusGeometry(0.245, 0.01, 8, 20)) : null;
    if (potNeonRimGeo) potNeonRimGeo.rotateX(Math.PI / 2);
    const leafMats: THREE.Matrix4[] = [];
    instDummy.scale.set(1, 1, 1);
    for (const [px, pz] of [
      [5.15, -4.4],
      [-5.15, 4.4],
    ]) {
      const pot = new THREE.Mesh(potGeo, potMat);
      pot.position.set(px, -0.84 + 0.24, pz);
      roomGroup.add(pot);

      if (potNeonRimGeo && neonPinkMat) {
        const rim = new THREE.Mesh(potNeonRimGeo, neonPinkMat);
        rim.position.set(px, -0.84 + 0.475, pz);
        roomGroup.add(rim);
      }

      const soil = new THREE.Mesh(soilGeo, soilMat);
      soil.position.set(px, -0.84 + 0.47, pz);
      roomGroup.add(soil);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        instDummy.position.set(px + Math.cos(a) * 0.08, -0.84 + 0.72, pz + Math.sin(a) * 0.08);
        instDummy.rotation.set(Math.sin(a) * 0.38, 0, -Math.cos(a) * 0.38);
        instDummy.updateMatrix();
        leafMats.push(instDummy.matrix.clone());
      }
    }
    addInstancedMeshes(leafGeo, leafMat, leafMats, roomGroup);
  }

  // 10. Freestanding Hardwood Floor Cue Stand & Triangle Rack in back-left lounge corner
  const rackGroup = new THREE.Group();
  rackGroup.position.set(-4.15, -0.84, -3.35);
  rackGroup.rotation.y = 0.68;

  const rackBase = new THREE.Mesh(
    res.trackGeo(new THREE.BoxGeometry(0.68, 0.045, 0.28)),
    wallWoodMat,
  );
  rackBase.position.y = 0.0225;
  rackGroup.add(rackBase);

  const postGeo = res.trackGeo(new THREE.CylinderGeometry(0.018, 0.022, 1.15, 12));
  for (const px of [-0.28, 0.28]) {
    const post = new THREE.Mesh(postGeo, wallWoodMat);
    post.position.set(px, 0.595, 0);
    rackGroup.add(post);
  }

  const topRail = new THREE.Mesh(
    res.trackGeo(new THREE.BoxGeometry(0.64, 0.036, 0.12)),
    wallWoodMat,
  );
  topRail.position.y = 1.17;
  rackGroup.add(topRail);

  const spareShaftGeo = res.trackGeo(new THREE.CylinderGeometry(0.006, 0.013, 1.38, 10));
  const spareShaftMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe6d2b2, roughness: 0.35 }),
  );
  const spareButtGeo = res.trackGeo(new THREE.CylinderGeometry(0.011, 0.015, 0.55, 10));
  const spareButtMat = res.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b1f14, roughness: 0.25 }),
  );
  const spareShaftMats: THREE.Matrix4[] = [];
  const spareButtMats: THREE.Matrix4[] = [];
  instDummy.rotation.set(0, 0, 0);
  instDummy.scale.set(1, 1, 1);
  for (const cx of [-0.18, -0.06, 0.06, 0.18]) {
    instDummy.position.set(cx, 0.74, 0);
    instDummy.updateMatrix();
    spareShaftMats.push(instDummy.matrix.clone());

    instDummy.position.set(cx, 0.32, 0);
    instDummy.updateMatrix();
    spareButtMats.push(instDummy.matrix.clone());
  }
  addInstancedMeshes(spareShaftGeo, spareShaftMat, spareShaftMats, rackGroup);
  addInstancedMeshes(spareButtGeo, spareButtMat, spareButtMats, rackGroup);

  const triShape = new THREE.Shape();
  triShape.moveTo(0, 0.14);
  triShape.lineTo(-0.14, -0.1);
  triShape.lineTo(0.14, -0.1);
  triShape.closePath();
  const holePath = new THREE.Path();
  holePath.moveTo(0, 0.1);
  holePath.lineTo(-0.1, -0.075);
  holePath.lineTo(0.1, -0.075);
  holePath.closePath();
  triShape.holes.push(holePath);

  const triGeo = res.trackGeo(
    new THREE.ExtrudeGeometry(triShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelSize: 0.003,
      bevelThickness: 0.003,
      bevelSegments: 1,
    }),
  );
  const triMesh = new THREE.Mesh(triGeo, wallWoodMat);
  triMesh.position.set(0.36, 0.92, -0.01);
  triMesh.rotation.y = Math.PI / 2;
  rackGroup.add(triMesh);

  // Cue rack sits at (-4.15, -3.35), outside the key light's ±1.65 x ±1.05 shadow frustum
  void isSoftwareGl;
  roomGroup.add(rackGroup);

  return roomGroup;
}
