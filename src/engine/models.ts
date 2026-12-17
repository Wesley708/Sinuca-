import * as THREE from 'three';
import type { CueSpec, TableSpec } from '../types/game';
import { BALL_RADIUS, POCKETS, TABLE_HALF_L, TABLE_HALF_W } from './physics';
import {
  createClubPosterTexture,
  createContactShadowTexture,
  createCueButtTexture,
  createCueShaftTexture,
  createCueWrapTexture,
  createFeltBumpTexture,
  createFeltTexture,
  createHardwoodFloorTexture,
  createLeatherTexture,
  createNameplateTexture,
  createPocketAoTexture,
  createPocketNetTexture,
  createRugTexture,
  createScoreboardTexture,
  createWoodTexture,
} from './textures';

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
    bevelSegments: bevel ? 3 : 1,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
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
      roughness: 0.86,
      metalness: 0.0,
      sheen: 0.28,
      sheenRoughness: 0.8,
      sheenColor: new THREE.Color(table.feltHighlight),
    }),
  );

  const woodTex = res.trackTex(createWoodTexture(table.railColor, maxAnisotropy));
  const railMaterial = res.trackMat(
    new THREE.MeshPhysicalMaterial({
      map: woodTex,
      bumpMap: woodTex,
      bumpScale: 0.0018,
      roughness: 0.32,
      metalness: 0.04,
      clearcoat: 0.62,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.82,
    }),
  );

  const darkApronWoodMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      color: 0xd9d2ca,
      roughness: 0.44,
      metalness: 0.05,
    }),
  );

  const pocketMetalMaterial = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: table.pocketMetalColor,
      roughness: 0.24,
      metalness: 0.9,
      envMapIntensity: 0.95,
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
      curveSegments: 32,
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

      // Subtle inlaid brass featherstrip line along inner rail edge
      const stripLen = Math.abs(xEnd - xStart) - 0.016;
      const stripGeo = res.trackGeo(new THREE.BoxGeometry(stripLen, 0.002, 0.005));
      const strip = new THREE.Mesh(stripGeo, pocketMetalMaterial);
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
    const strip = new THREE.Mesh(stripGeo, pocketMetalMaterial);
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
    new THREE.MeshPhysicalMaterial({
      color: 0xfef8e6,
      roughness: 0.14,
      metalness: 0.15,
      clearcoat: 1.0,
      iridescence: 0.55,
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
        32,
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
        28,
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
        28,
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
      curveSegments: 24,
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

  const cornerAoGeo = res.trackGeo(new THREE.RingGeometry(0.061, 0.086, 32));
  cornerAoGeo.rotateX(-Math.PI / 2);
  const sideAoGeo = res.trackGeo(new THREE.RingGeometry(0.053, 0.076, 32));
  sideAoGeo.rotateX(-Math.PI / 2);

  const cornerThroatGeo = createPocketThroatGeo(0.062);
  const sideThroatGeo = createPocketThroatGeo(0.054);

  const cornerBasketGeo = createPocketBasketGeo(0.062);
  const sideBasketGeo = createPocketBasketGeo(0.054);

  const cornerBelly = Math.max(0.062 * 0.80, BALL_RADIUS + 0.015);
  const sideBelly = Math.max(0.054 * 0.80, BALL_RADIUS + 0.015);

  const cornerUpperRingGeo = res.trackGeo(new THREE.TorusGeometry(cornerBelly * 0.80, 0.0036, 10, 24));
  cornerUpperRingGeo.rotateX(Math.PI / 2);
  const sideUpperRingGeo = res.trackGeo(new THREE.TorusGeometry(sideBelly * 0.80, 0.0034, 10, 22));
  sideUpperRingGeo.rotateX(Math.PI / 2);

  const cornerLowerRingGeo = res.trackGeo(new THREE.TorusGeometry(cornerBelly * 0.54, 0.0036, 10, 24));
  cornerLowerRingGeo.rotateX(Math.PI / 2);
  const sideLowerRingGeo = res.trackGeo(new THREE.TorusGeometry(sideBelly * 0.54, 0.0032, 10, 22));
  sideLowerRingGeo.rotateX(Math.PI / 2);

  const cornerArc = Math.PI * 1.38;
  const sideArc = Math.PI * 1.06;

  const cornerCastingGeo = res.trackGeo(
    new THREE.TorusGeometry(0.069, 0.0145, 16, 32, cornerArc),
  );
  const sideCastingGeo = res.trackGeo(
    new THREE.TorusGeometry(0.0615, 0.0135, 16, 28, sideArc),
  );

  const cornerFlangeGeo = res.trackGeo(
    new THREE.TorusGeometry(0.0635, 0.0055, 12, 32, cornerArc - 0.04),
  );
  const sideFlangeGeo = res.trackGeo(
    new THREE.TorusGeometry(0.0565, 0.005, 12, 28, sideArc - 0.04),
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
    basket.castShadow = !isSoftwareGl;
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
  const turnedLegGeo = res.trackGeo(new THREE.LatheGeometry(legPoints, 24));
  const brassFootGeo = res.trackGeo(new THREE.CylinderGeometry(0.056, 0.068, 0.038, 20));
  const brassCollarGeo = res.trackGeo(new THREE.TorusGeometry(0.074, 0.008, 10, 24));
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
    new THREE.MeshPhysicalMaterial({
      color: 0x0b0d10,
      roughness: 0.22,
      metalness: 0.12,
      clearcoat: 0.7,
    }),
  );

  const pearlInlayMat = res.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xfbf7ea,
      roughness: 0.12,
      metalness: 0.18,
      clearcoat: 1.0,
      iridescence: 0.65,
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
    new THREE.MeshPhysicalMaterial({
      color: 0xfaf6eb,
      roughness: 0.18,
      metalness: 0.02,
      clearcoat: 0.88,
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
  const addLathe = (pts: [number, number][], mat: THREE.Material, segs = 28) => {
    const vecs = pts.map(([r, y]) => new THREE.Vector2(r, y));
    const geo = res.trackGeo(new THREE.LatheGeometry(vecs, segs));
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

export function buildChandelierModel(res: ResourceTracker): THREE.Group {
  const lampGroup = new THREE.Group();
  lampGroup.position.set(0, 2.55, 0);

  const brassMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4a843,
      roughness: 0.24,
      metalness: 0.9,
      envMapIntensity: 1.35,
    }),
  );

  const shadeExteriorMat = res.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0e4d34,
      roughness: 0.2,
      metalness: 0.15,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
      side: THREE.FrontSide,
    }),
  );

  const shadeInteriorMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.45,
      metalness: 0.1,
      emissive: 0x92400e,
      emissiveIntensity: 0.35,
      side: THREE.BackSide,
    }),
  );

  const bulbMat = res.trackMat(new THREE.MeshBasicMaterial({ color: 0xfff6db }));

  // Horizontal brass bridge beam + decorative end finials
  const barGeo = res.trackGeo(new THREE.CylinderGeometry(0.017, 0.017, 1.56, 16));
  barGeo.rotateZ(Math.PI / 2);
  lampGroup.add(new THREE.Mesh(barGeo, brassMat));

  const finialGeo = res.trackGeo(new THREE.SphereGeometry(0.028, 14, 14));
  for (const fx of [-0.8, 0.8]) {
    const finial = new THREE.Mesh(finialGeo, brassMat);
    finial.position.set(fx, 0, 0);
    lampGroup.add(finial);
  }

  // Twin vertical suspension rods + ceiling flanges
  const rodGeo = res.trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.95, 12));
  const collarGeo = res.trackGeo(new THREE.TorusGeometry(0.024, 0.007, 10, 18));
  collarGeo.rotateX(Math.PI / 2);
  for (const rx of [-0.36, 0.36]) {
    const rod = new THREE.Mesh(rodGeo, brassMat);
    rod.position.set(rx, 0.475, 0);
    lampGroup.add(rod);

    const collar = new THREE.Mesh(collarGeo, brassMat);
    collar.position.set(rx, 0.02, 0);
    lampGroup.add(collar);
  }

  // 3 Stepped Tiffany Flared Shades (LatheGeometry)
  const shadeProfile = [
    new THREE.Vector2(0.032, 0.02),
    new THREE.Vector2(0.048, -0.01),
    new THREE.Vector2(0.065, -0.045),
    new THREE.Vector2(0.14, -0.095),
    new THREE.Vector2(0.19, -0.155),
    new THREE.Vector2(0.205, -0.175),
  ];
  const shadeGeo = res.trackGeo(new THREE.LatheGeometry(shadeProfile, 28));
  const trimRingGeo = res.trackGeo(new THREE.TorusGeometry(0.204, 0.007, 10, 28));
  trimRingGeo.rotateX(Math.PI / 2);
  const crownGeo = res.trackGeo(new THREE.CylinderGeometry(0.034, 0.048, 0.045, 18));
  const bulbGeo = res.trackGeo(new THREE.SphereGeometry(0.042, 16, 16));

  for (const lx of [-0.62, 0, 0.62]) {
    const shadeExt = new THREE.Mesh(shadeGeo, shadeExteriorMat);
    shadeExt.position.set(lx, -0.02, 0);
    lampGroup.add(shadeExt);

    const shadeInt = new THREE.Mesh(shadeGeo, shadeInteriorMat);
    shadeInt.position.set(lx, -0.02, 0);
    lampGroup.add(shadeInt);

    const trimRing = new THREE.Mesh(trimRingGeo, brassMat);
    trimRing.position.set(lx, -0.195, 0);
    lampGroup.add(trimRing);

    const crown = new THREE.Mesh(crownGeo, brassMat);
    crown.position.set(lx, 0.005, 0);
    lampGroup.add(crown);

    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(lx, -0.12, 0);
    lampGroup.add(bulb);
  }

  return lampGroup;
}

export function buildClubRoomEnvironment(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  res: ResourceTracker,
): THREE.Group {
  const roomGroup = new THREE.Group();

  // 1. Hardwood Parquet Floor (y = -0.84)
  const { map: floorMap, roughnessMap: floorRough } = createHardwoodFloorTexture(maxAnisotropy);
  res.trackTex(floorMap);
  res.trackTex(floorRough);

  const floorGeo = res.trackGeo(new THREE.PlaneGeometry(24, 24));
  const floorMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      map: floorMap,
      roughnessMap: floorRough,
      roughness: 0.68,
      metalness: 0.04,
    }),
  );
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.84;
  floor.receiveShadow = true;
  roomGroup.add(floor);

  // 2. Woven Championship Rug centered under the table (y = -0.836)
  const rugTex = res.trackTex(createRugTexture(maxAnisotropy));
  const rugMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      map: rugTex,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );
  const rugGeo = res.trackGeo(new THREE.BoxGeometry(4.2, 0.006, 2.75));
  const rug = new THREE.Mesh(rugGeo, rugMat);
  rug.position.y = -0.836;
  rug.receiveShadow = true;
  roomGroup.add(rug);

  // 3. Soft Contact Shadow directly over rug beneath the table
  const shadowTex = res.trackTex(createContactShadowTexture());
  const contactGeo = res.trackGeo(new THREE.PlaneGeometry(3.4, 2.0));
  const contactMat = res.trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );
  const contact = new THREE.Mesh(contactGeo, contactMat);
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = -0.83;
  roomGroup.add(contact);

  // Shared Architectural & Furniture Materials
  const wallWoodMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x24160f,
      roughness: 0.48,
      metalness: 0.05,
    }),
  );
  const darkWalnutMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x160d09,
      roughness: 0.42,
      metalness: 0.06,
    }),
  );
  const upperWallMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x121922,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const ceilingMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0d1117,
      roughness: 0.92,
      metalness: 0.02,
    }),
  );
  const brassTrimMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc99f44,
      roughness: 0.26,
      metalness: 0.88,
      envMapIntensity: 1.2,
    }),
  );
  const leatherSofaMat = res.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x451a19,
      roughness: 0.52,
      metalness: 0.04,
      clearcoat: 0.25,
      clearcoatRoughness: 0.45,
    }),
  );
  const warmGlowMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff1d0,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      roughness: 0.35,
    }),
  );
  const darkChromeMat = res.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1f242c,
      roughness: 0.38,
      metalness: 0.78,
    }),
  );

  // 4. Architectural Wainscoting Walls + Vertical Pilasters + Crown Molding (well outside camera orbit)
  const roomHalfX = 6.2;
  const roomHalfZ = 5.4;
  const wallDefs: { w: number; x: number; z: number; rotY: number }[] = [
    { w: roomHalfX * 2, x: 0, z: -roomHalfZ, rotY: 0 },
    { w: roomHalfX * 2, x: 0, z: roomHalfZ, rotY: Math.PI },
    { w: roomHalfZ * 2, x: -roomHalfX, z: 0, rotY: Math.PI / 2 },
    { w: roomHalfZ * 2, x: roomHalfX, z: 0, rotY: -Math.PI / 2 },
  ];

  const sconceShadeGeo = res.trackGeo(new THREE.CylinderGeometry(0.055, 0.085, 0.16, 14));
  const sconceArmGeo = res.trackGeo(new THREE.BoxGeometry(0.03, 0.03, 0.14));
  const sconcePlateGeo = res.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.018, 16));
  sconcePlateGeo.rotateX(Math.PI / 2);

  for (const wd of wallDefs) {
    const wGroup = new THREE.Group();
    wGroup.position.set(wd.x, -0.84, wd.z);
    wGroup.rotation.y = wd.rotY;

    // Lower walnut wainscoting + baseboard
    const wainscot = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(wd.w, 1.25, 0.1)),
      wallWoodMat,
    );
    wainscot.position.y = 0.625;
    wGroup.add(wainscot);

    const baseboard = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(wd.w, 0.14, 0.13)),
      darkWalnutMat,
    );
    baseboard.position.y = 0.07;
    wGroup.add(baseboard);

    const dadoRail = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(wd.w, 0.045, 0.14)),
      brassTrimMat,
    );
    dadoRail.position.y = 1.26;
    wGroup.add(dadoRail);

    // Vertical wainscoting stile pilasters & recessed moldings
    const panelCount = Math.round(wd.w / 1.45);
    const stepX = wd.w / panelCount;
    const pilasterGeo = res.trackGeo(new THREE.BoxGeometry(0.11, 1.12, 0.13));
    const upperPilasterGeo = res.trackGeo(new THREE.BoxGeometry(0.16, 2.75, 0.12));
    for (let i = 0; i <= panelCount; i++) {
      const px = -wd.w * 0.5 + i * stepX;
      const pLow = new THREE.Mesh(pilasterGeo, darkWalnutMat);
      pLow.position.set(px, 0.62, 0.015);
      wGroup.add(pLow);

      if (i > 0 && i < panelCount && i % 2 === 0) {
        const pHigh = new THREE.Mesh(upperPilasterGeo, wallWoodMat);
        pHigh.position.set(px, 2.66, 0.01);
        wGroup.add(pHigh);
      }
    }

    // Upper plaster wall + crown molding
    const upper = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(wd.w, 2.8, 0.08)),
      upperWallMat,
    );
    upper.position.y = 2.66;
    wGroup.add(upper);

    const crown = new THREE.Mesh(
      res.trackGeo(new THREE.BoxGeometry(wd.w, 0.12, 0.18)),
      darkWalnutMat,
    );
    crown.position.y = 3.98;
    wGroup.add(crown);

    // Two Warm Brass Wall Sconces per wall
    for (const sx of [-wd.w * 0.28, wd.w * 0.28]) {
      const plate = new THREE.Mesh(sconcePlateGeo, brassTrimMat);
      plate.position.set(sx, 2.15, 0.055);
      wGroup.add(plate);

      const arm = new THREE.Mesh(sconceArmGeo, brassTrimMat);
      arm.position.set(sx, 2.15, 0.12);
      wGroup.add(arm);

      const shade = new THREE.Mesh(sconceShadeGeo, warmGlowMat);
      shade.position.set(sx, 2.25, 0.18);
      wGroup.add(shade);
    }

    roomGroup.add(wGroup);
  }

  // 4b. Coffered Ceiling & Brass Medallion above the chandelier (y = 3.20)
  const ceilingGroup = new THREE.Group();
  ceilingGroup.name = 'clubCeiling';

  const ceiling = new THREE.Mesh(
    res.trackGeo(new THREE.PlaneGeometry(roomHalfX * 2, roomHalfZ * 2)),
    ceilingMat,
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 3.22;
  ceilingGroup.add(ceiling);

  const beamXGeo = res.trackGeo(new THREE.BoxGeometry(roomHalfX * 2, 0.14, 0.18));
  for (const bz of [-3.2, -1.1, 1.1, 3.2]) {
    const beam = new THREE.Mesh(beamXGeo, darkWalnutMat);
    beam.position.set(0, 3.16, bz);
    ceilingGroup.add(beam);
  }
  const beamZGeo = res.trackGeo(new THREE.BoxGeometry(0.18, 0.14, roomHalfZ * 2));
  for (const bx of [-3.6, 0, 3.6]) {
    const beam = new THREE.Mesh(beamZGeo, darkWalnutMat);
    beam.position.set(bx, 3.16, 0);
    ceilingGroup.add(beam);
  }

  const medallion = new THREE.Mesh(
    res.trackGeo(new THREE.CylinderGeometry(0.42, 0.46, 0.04, 24)),
    brassTrimMat,
  );
  medallion.position.set(0, 3.12, 0);
  ceilingGroup.add(medallion);
  roomGroup.add(ceilingGroup);

  // 5. Chesterfield Leather Club Sofa + Cocktail Bistro Tables along Back Wall (Z = -4.55)
  const sofaGroup = new THREE.Group();
  sofaGroup.position.set(0, -0.84, -4.58);

  const sofaBase = new THREE.Mesh(
    res.trackGeo(new THREE.BoxGeometry(2.35, 0.14, 0.88)),
    darkWalnutMat,
  );
  sofaBase.position.y = 0.11;
  sofaGroup.add(sofaBase);

  const sofaLegGeo = res.trackGeo(new THREE.CylinderGeometry(0.032, 0.02, 0.08, 10));
  for (const lx of [-1.08, 1.08]) {
    for (const lz of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(sofaLegGeo, brassTrimMat);
      leg.position.set(lx, 0.04, lz);
      sofaGroup.add(leg);
    }
  }

  // 3 Seat Cushions + Backrest + Rolled Armrests
  const cushionGeo = res.trackGeo(new THREE.BoxGeometry(0.66, 0.16, 0.68));
  for (const cx of [-0.68, 0, 0.68]) {
    const seat = new THREE.Mesh(cushionGeo, leatherSofaMat);
    seat.position.set(cx, 0.26, 0.06);
    sofaGroup.add(seat);
  }
  const backrest = new THREE.Mesh(
    res.trackGeo(new THREE.BoxGeometry(2.32, 0.62, 0.22)),
    leatherSofaMat,
  );
  backrest.position.set(0, 0.48, -0.32);
  sofaGroup.add(backrest);

  const armGeo = res.trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.86, 16));
  armGeo.rotateX(Math.PI / 2);
  for (const ax of [-1.08, 1.08]) {
    const arm = new THREE.Mesh(armGeo, leatherSofaMat);
    arm.position.set(ax, 0.42, 0);
    sofaGroup.add(arm);

    const armFrontTrim = new THREE.Mesh(
      res.trackGeo(new THREE.TorusGeometry(0.125, 0.01, 8, 16)),
      brassTrimMat,
    );
    armFrontTrim.position.set(ax, 0.42, 0.43);
    sofaGroup.add(armFrontTrim);
  }
  roomGroup.add(sofaGroup);

  // Two Round Cocktail Bistro Tables flanking the sofa (with whiskey glasses)
  const bistroTopGeo = res.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.032, 24));
  const bistroRimGeo = res.trackGeo(new THREE.TorusGeometry(0.32, 0.01, 8, 24));
  bistroRimGeo.rotateX(Math.PI / 2);
  const bistroStemGeo = res.trackGeo(new THREE.CylinderGeometry(0.028, 0.035, 0.64, 14));
  const bistroFootGeo = res.trackGeo(new THREE.CylinderGeometry(0.08, 0.22, 0.04, 18));
  const glassGeo = res.trackGeo(new THREE.CylinderGeometry(0.032, 0.026, 0.075, 14));
  const glassMat = res.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xd97706,
      roughness: 0.1,
      metalness: 0.05,
      transmission: 0.6,
      transparent: true,
      opacity: 0.82,
    }),
  );

  for (const [tx, tz] of [
    [-1.78, -4.45],
    [1.78, -4.45],
  ]) {
    const bTable = new THREE.Group();
    bTable.position.set(tx, -0.84, tz);

    const top = new THREE.Mesh(bistroTopGeo, wallWoodMat);
    top.position.y = 0.65;
    bTable.add(top);

    const rim = new THREE.Mesh(bistroRimGeo, brassTrimMat);
    rim.position.y = 0.65;
    bTable.add(rim);

    const stem = new THREE.Mesh(bistroStemGeo, brassTrimMat);
    stem.position.y = 0.33;
    bTable.add(stem);

    const foot = new THREE.Mesh(bistroFootGeo, darkChromeMat);
    foot.position.y = 0.02;
    bTable.add(foot);

    const glass = new THREE.Mesh(glassGeo, glassMat);
    glass.position.set(0.05, 0.7, 0.04);
    bTable.add(glass);

    roomGroup.add(bTable);
  }

  // 6. VIP Club Bar Counter, Bar Stools & Illuminated Backbar along Right Wall (X = +5.25)
  const barGroup = new THREE.Group();
  barGroup.position.set(5.28, -0.84, 0);

  // Main walnut bar body + overhanging counter top + brass footrest rail
  const barBody = new THREE.Mesh(
    res.trackGeo(new THREE.BoxGeometry(0.68, 1.02, 3.1)),
    darkWalnutMat,
  );
  barBody.position.y = 0.51;
  barGroup.add(barBody);

  const barCounter = new THREE.Mesh(
    res.trackGeo(new THREE.BoxGeometry(0.84, 0.06, 3.24)),
    wallWoodMat,
  );
  barCounter.position.set(-0.04, 1.05, 0);
  barGroup.add(barCounter);

  const barCounterTrim = new THREE.Mesh(
    res.trackGeo(new THREE.BoxGeometry(0.86, 0.02, 3.26)),
    brassTrimMat,
  );
  barCounterTrim.position.set(-0.04, 1.025, 0);
  barGroup.add(barCounterTrim);

  const footRail = new THREE.Mesh(
    res.trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 3.0, 12)),
    brassTrimMat,
  );
  footRail.rotation.x = Math.PI / 2;
  footRail.position.set(-0.46, 0.18, 0);
  barGroup.add(footRail);

  // Backbar shelf against X = +6.15 wall with glowing amber bottles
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
  for (let bi = -4; bi <= 4; bi++) {
    const btl = new THREE.Mesh(bottleGeo, bi % 2 === 0 ? bottleMatA : bottleMatB);
    btl.position.set(0.54, 1.24, bi * 0.24);
    barGroup.add(btl);
  }

  // 3 Leather & Brass Bar Stools in front of the counter
  const stoolSeatGeo = res.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 18));
  const stoolStemGeo = res.trackGeo(new THREE.CylinderGeometry(0.024, 0.03, 0.72, 12));
  const stoolBaseGeo = res.trackGeo(new THREE.CylinderGeometry(0.16, 0.2, 0.03, 18));
  const stoolRingGeo = res.trackGeo(new THREE.TorusGeometry(0.14, 0.01, 8, 18));
  stoolRingGeo.rotateX(Math.PI / 2);

  for (const sz of [-0.92, 0, 0.92]) {
    const stool = new THREE.Group();
    stool.position.set(-0.74, 0, sz);

    const seat = new THREE.Mesh(stoolSeatGeo, leatherSofaMat);
    seat.position.y = 0.75;
    stool.add(seat);

    const stem = new THREE.Mesh(stoolStemGeo, brassTrimMat);
    stem.position.y = 0.37;
    stool.add(stem);

    const ring = new THREE.Mesh(stoolRingGeo, brassTrimMat);
    ring.position.y = 0.25;
    stool.add(ring);

    const base = new THREE.Mesh(stoolBaseGeo, darkChromeMat);
    base.position.y = 0.015;
    stool.add(base);

    barGroup.add(stool);
  }
  roomGroup.add(barGroup);

  // 7. Spectator High-Top Pub Table & Stools on Left Side (X = -5.1, Z = +2.85)
  const pubGroup = new THREE.Group();
  pubGroup.position.set(-5.05, -0.84, 2.85);
  const pubTop = new THREE.Mesh(
    res.trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 24)),
    wallWoodMat,
  );
  pubTop.position.y = 1.02;
  pubGroup.add(pubTop);
  const pubRim = new THREE.Mesh(
    res.trackGeo(new THREE.TorusGeometry(0.42, 0.012, 8, 24)),
    brassTrimMat,
  );
  pubRim.rotation.x = Math.PI / 2;
  pubRim.position.y = 1.02;
  pubGroup.add(pubRim);
  const pubStem = new THREE.Mesh(
    res.trackGeo(new THREE.CylinderGeometry(0.036, 0.048, 0.98, 14)),
    brassTrimMat,
  );
  pubStem.position.y = 0.51;
  pubGroup.add(pubStem);
  const pubBase = new THREE.Mesh(
    res.trackGeo(new THREE.CylinderGeometry(0.14, 0.28, 0.045, 20)),
    darkChromeMat,
  );
  pubBase.position.y = 0.022;
  pubGroup.add(pubBase);

  for (const [sx, sz] of [
    [-0.55, -0.2],
    [0.15, 0.55],
  ]) {
    const pStool = new THREE.Group();
    pStool.position.set(sx, 0, sz);
    const sSeat = new THREE.Mesh(stoolSeatGeo, leatherSofaMat);
    sSeat.position.y = 0.72;
    const sStem = new THREE.Mesh(stoolStemGeo, brassTrimMat);
    sStem.position.y = 0.36;
    const sBase = new THREE.Mesh(stoolBaseGeo, darkChromeMat);
    sBase.position.y = 0.015;
    pStool.add(sSeat, sStem, sBase);
    pubGroup.add(pStool);
  }
  roomGroup.add(pubGroup);

  // 8. Framed Championship Club Posters & Wooden Scoreboard on Walls
  const posterPlacements: { x: number; y: number; z: number; rotY: number; variant: 0 | 1 | 2 }[] =
    [
      { x: -2.4, y: 1.48, z: roomHalfZ - 0.07, rotY: Math.PI, variant: 0 },
      { x: 2.4, y: 1.48, z: roomHalfZ - 0.07, rotY: Math.PI, variant: 2 },
      { x: -roomHalfX + 0.07, y: 1.48, z: 0, rotY: Math.PI / 2, variant: 1 },
      { x: -2.8, y: 1.48, z: -roomHalfZ + 0.07, rotY: 0, variant: 1 },
      { x: 2.8, y: 1.48, z: -roomHalfZ + 0.07, rotY: 0, variant: 0 },
    ];

  const frameGeo = res.trackGeo(new THREE.BoxGeometry(0.84, 1.04, 0.04));
  const posterPlaneGeo = res.trackGeo(new THREE.PlaneGeometry(0.74, 0.94));
  const picLampGeo = res.trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 10));
  picLampGeo.rotateZ(Math.PI / 2);

  const posterMats = ([0, 1, 2] as const).map((v) =>
    res.trackMat(
      new THREE.MeshStandardMaterial({
        map: res.trackTex(createClubPosterTexture(v, maxAnisotropy)),
        roughness: 0.45,
      }),
    ),
  );

  for (const pp of posterPlacements) {
    const pGrp = new THREE.Group();
    pGrp.position.set(pp.x, pp.y, pp.z);
    pGrp.rotation.y = pp.rotY;

    const frame = new THREE.Mesh(frameGeo, darkWalnutMat);
    pGrp.add(frame);

    const art = new THREE.Mesh(posterPlaneGeo, posterMats[pp.variant]);
    art.position.z = 0.022;
    pGrp.add(art);

    const picLamp = new THREE.Mesh(picLampGeo, brassTrimMat);
    picLamp.position.set(0, 0.57, 0.08);
    pGrp.add(picLamp);

    roomGroup.add(pGrp);
  }

  // Classic Wooden Scoreboard on Front-Opposite Wall (Z = +5.33)
  const scoreTex = res.trackTex(createScoreboardTexture(maxAnisotropy));
  const scoreMat = res.trackMat(
    new THREE.MeshStandardMaterial({ map: scoreTex, roughness: 0.42 }),
  );
  const scoreBoard = new THREE.Mesh(res.trackGeo(new THREE.BoxGeometry(1.1, 0.56, 0.05)), scoreMat);
  scoreBoard.position.set(0, 1.45, roomHalfZ - 0.075);
  scoreBoard.rotation.y = Math.PI;
  roomGroup.add(scoreBoard);

  // 9. Decorative Brass Planters in Far Corners
  const potGeo = res.trackGeo(new THREE.CylinderGeometry(0.24, 0.17, 0.48, 16));
  const soilMat = res.trackMat(new THREE.MeshStandardMaterial({ color: 0x1a120b, roughness: 0.95 }));
  const leafMat = res.trackMat(new THREE.MeshStandardMaterial({ color: 0x14452f, roughness: 0.65 }));
  const leafGeo = res.trackGeo(new THREE.ConeGeometry(0.11, 0.65, 6));

  for (const [px, pz] of [
    [5.15, -4.4],
    [-5.15, 4.4],
  ]) {
    const plant = new THREE.Group();
    plant.position.set(px, -0.84, pz);
    const pot = new THREE.Mesh(potGeo, brassTrimMat);
    pot.position.y = 0.24;
    plant.add(pot);

    const soil = new THREE.Mesh(
      res.trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 16)),
      soilMat,
    );
    soil.position.y = 0.47;
    plant.add(soil);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const blade = new THREE.Mesh(leafGeo, leafMat);
      blade.position.set(Math.cos(a) * 0.08, 0.72, Math.sin(a) * 0.08);
      blade.rotation.z = -Math.cos(a) * 0.38;
      blade.rotation.x = Math.sin(a) * 0.38;
      plant.add(blade);
    }
    roomGroup.add(plant);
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
  for (const cx of [-0.18, -0.06, 0.06, 0.18]) {
    const sCue = new THREE.Mesh(spareShaftGeo, spareShaftMat);
    sCue.position.set(cx, 0.74, 0);
    rackGroup.add(sCue);

    const bCue = new THREE.Mesh(spareButtGeo, spareButtMat);
    bCue.position.set(cx, 0.32, 0);
    rackGroup.add(bCue);
  }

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
    }),
  );
  const triMesh = new THREE.Mesh(triGeo, wallWoodMat);
  triMesh.position.set(0.36, 0.92, -0.01);
  triMesh.rotation.y = Math.PI / 2;
  rackGroup.add(triMesh);

  if (!isSoftwareGl) {
    rackGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.castShadow = true;
    });
  }
  roomGroup.add(rackGroup);

  return roomGroup;
}
