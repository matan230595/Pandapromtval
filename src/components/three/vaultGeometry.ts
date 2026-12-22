import * as THREE from 'three';
import { Prompt } from '../../types';
import { VaultMaterialPalette } from './vaultMaterials';
import { createPromptBladeTexture } from './proceduralTextures';

export interface VaultAssembly {
  root: THREE.Group;
  layers: {
    plinth: THREE.Group;
    chassis: THREE.Group;
    gearRing: THREE.Group;
    struts: THREE.Group;
    crystalChamber: THREE.Group;
    gimbals: THREE.Group;
    crown: THREE.Group;
    promptOrbit: THREE.Group;
  };
  animated: {
    gearMesh: THREE.Mesh;
    gimbalOuter: THREE.Group;
    gimbalMid: THREE.Group;
    gimbalInner: THREE.Group;
    neuralCore: THREE.Group;
    dataMotes: THREE.InstancedMesh;
    moteBasePositions: Float32Array;
  };
  interactiveMeshes: THREE.Object3D[];
  bladeGroups: Map<string, { group: THREE.Group; baseAngle: number; radius: number; prompt: Prompt }>;
  dispose: () => void;
}

const PLATFORM_COLORS: Record<string, string> = {
  ChatGPT: '#10b981',
  Claude: '#f59e0b',
  Gemini: '#3b82f6',
  Midjourney: '#a855f7',
  'DALL-E': '#ec4899',
  General: '#6366f1',
};

function createOctagonShape(radius: number, holeRadius = 0): THREE.Shape {
  const shape = new THREE.Shape();
  const sides = 8;
  for (let i = 0; i < sides; i++) {
    const angle = (i / sides) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  if (holeRadius > 0) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, holeRadius, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  return shape;
}

function createPrecisionGearShape(teeth: number, innerR: number, outerR: number, holeR: number): THREE.Shape {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.2;
    const a2 = a0 + step * 0.35;
    const a3 = a0 + step * 0.65;
    const a4 = a0 + step * 0.8;

    const p0x = Math.cos(a0) * innerR;
    const p0y = Math.sin(a0) * innerR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);

    shape.lineTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * innerR, Math.sin(a4) * innerR);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  return shape;
}

/**
 * Assembles the 12-part procedural composite Prompt Vault Architectural Core
 * with bottom-center grounding at y = 0, instanced hardware fasteners, and interactive prompt monoliths.
 */
export function buildVaultAssembly(
  materials: VaultMaterialPalette,
  dialTexture: THREE.Texture,
  prompts: Prompt[],
  maxAnisotropy: number,
  isSoftwareGl: boolean
): VaultAssembly {
  const root = new THREE.Group();
  const ownedGeometries: THREE.BufferGeometry[] = [];
  const ownedMaterials: THREE.Material[] = [];
  const ownedTextures: THREE.Texture[] = [];
  const interactiveMeshes: THREE.Object3D[] = [];
  const bladeGroups = new Map<string, { group: THREE.Group; baseAngle: number; radius: number; prompt: Prompt }>();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMaterials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    ownedTextures.push(t);
    return t;
  };

  // --- LAYER 1: Stepped Studio Plinth (LatheGeometry, flush at y = 0) ---
  const plinth = new THREE.Group();
  const plinthPoints = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(3.1, 0.0),
    new THREE.Vector2(3.1, 0.14),
    new THREE.Vector2(2.92, 0.24),
    new THREE.Vector2(2.65, 0.24),
    new THREE.Vector2(2.55, 0.38),
    new THREE.Vector2(0.01, 0.38),
  ];
  const plinthGeo = trackGeo(new THREE.LatheGeometry(plinthPoints, 64));
  const plinthMesh = new THREE.Mesh(plinthGeo, materials.plinthStone);
  plinthMesh.castShadow = !isSoftwareGl;
  plinthMesh.receiveShadow = true;
  plinth.add(plinthMesh);

  // Machined metallic trim ring around plinth lip
  const plinthTrimGeo = trackGeo(new THREE.TorusGeometry(2.94, 0.035, 16, 64));
  const plinthTrim = new THREE.Mesh(plinthTrimGeo, materials.primaryMetal);
  plinthTrim.rotation.x = Math.PI / 2;
  plinthTrim.position.y = 0.22;
  plinth.add(plinthTrim);

  // Coplanar-safe engraved radial calibration dial (polygonOffset prevents Z-fighting)
  const dialGeo = trackGeo(new THREE.CircleGeometry(2.5, 64));
  const dialMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: dialTexture,
      transparent: true,
      roughness: 0.5,
      metalness: 0.25,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const dialMesh = new THREE.Mesh(dialGeo, dialMat);
  dialMesh.rotation.x = -Math.PI / 2;
  dialMesh.position.y = 0.39;
  dialMesh.receiveShadow = true;
  plinth.add(dialMesh);

  root.add(plinth);

  // --- LAYER 2: Lower Octagonal Beveled Vault Chassis ---
  const chassis = new THREE.Group();
  const chassisShape = createOctagonShape(2.05, 0.85);
  const chassisGeo = trackGeo(
    new THREE.ExtrudeGeometry(chassisShape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.06,
      bevelSegments: 3,
    })
  );
  chassisGeo.rotateX(-Math.PI / 2);
  const chassisMesh = new THREE.Mesh(chassisGeo, materials.matteComposite);
  chassisMesh.position.y = 0.42;
  chassisMesh.castShadow = !isSoftwareGl;
  chassisMesh.receiveShadow = true;
  chassis.add(chassisMesh);

  // Anodized collar bezel on top of lower chassis
  const lowerBezelGeo = trackGeo(new THREE.TorusGeometry(1.45, 0.06, 20, 48));
  const lowerBezel = new THREE.Mesh(lowerBezelGeo, materials.primaryMetal);
  lowerBezel.rotation.x = Math.PI / 2;
  lowerBezel.position.y = 0.92;
  chassis.add(lowerBezel);

  // Instanced Precision Fastener Rivets (48 rivets across chassis & plinth)
  const rivetGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.036, 0.04, 12));
  const rivetInstanced = new THREE.InstancedMesh(rivetGeo, materials.accentMetal, 48);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 1.78, 0.92, Math.sin(a) * 1.78);
    dummy.rotation.set(0, a, 0);
    dummy.scale.setScalar(1.0);
    dummy.updateMatrix();
    rivetInstanced.setMatrixAt(i, dummy.matrix);
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + Math.PI / 24;
    dummy.position.set(Math.cos(a) * 2.74, 0.25, Math.sin(a) * 2.74);
    dummy.rotation.set(0, a, 0);
    dummy.scale.setScalar(0.85);
    dummy.updateMatrix();
    rivetInstanced.setMatrixAt(24 + i, dummy.matrix);
  }
  rivetInstanced.instanceMatrix.needsUpdate = true;
  rivetInstanced.computeBoundingSphere();
  chassis.add(rivetInstanced);

  root.add(chassis);

  // --- LAYER 3: Precision Mechanical Locking Gear Ring ---
  const gearRing = new THREE.Group();
  const gearShape = createPrecisionGearShape(24, 1.56, 1.74, 1.32);
  const gearGeo = trackGeo(
    new THREE.ExtrudeGeometry(gearShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    })
  );
  gearGeo.rotateX(-Math.PI / 2);
  const gearMesh = new THREE.Mesh(gearGeo, materials.primaryMetal);
  gearMesh.position.y = 0.97;
  gearMesh.castShadow = !isSoftwareGl;
  gearMesh.receiveShadow = true;
  gearRing.add(gearMesh);
  root.add(gearRing);

  // --- LAYER 4: 6 Tapered Structural Strut Columns ---
  const struts = new THREE.Group();
  const strutProfile = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.11, 0),
    new THREE.Vector2(0.11, 0.14),
    new THREE.Vector2(0.068, 0.24),
    new THREE.Vector2(0.068, 1.82),
    new THREE.Vector2(0.11, 1.92),
    new THREE.Vector2(0.11, 2.06),
    new THREE.Vector2(0.01, 2.06),
  ];
  const strutGeo = trackGeo(new THREE.LatheGeometry(strutProfile, 20));
  const collarGeo = trackGeo(new THREE.TorusGeometry(0.095, 0.022, 12, 24));

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const colGroup = new THREE.Group();
    const colMesh = new THREE.Mesh(strutGeo, materials.primaryMetal);
    colMesh.castShadow = !isSoftwareGl;
    colGroup.add(colMesh);

    const midCollar = new THREE.Mesh(collarGeo, materials.accentMetal);
    midCollar.rotation.x = Math.PI / 2;
    midCollar.position.y = 1.03;
    colGroup.add(midCollar);

    colGroup.position.set(Math.cos(angle) * 1.44, 1.05, Math.sin(angle) * 1.44);
    struts.add(colGroup);
  }
  root.add(struts);

  // --- LAYER 5: Faceted Optical Crystal Chamber + Inner Neural Core ---
  const crystalChamber = new THREE.Group();
  const glassProfile = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.95, 0),
    new THREE.Vector2(1.06, 0.22),
    new THREE.Vector2(1.06, 1.65),
    new THREE.Vector2(0.92, 1.88),
    new THREE.Vector2(0.01, 1.88),
  ];
  const glassGeo = trackGeo(new THREE.LatheGeometry(glassProfile, 32));
  const glassVessel = new THREE.Mesh(glassGeo, materials.opticalGlass);
  glassVessel.position.y = 1.12;
  glassVessel.renderOrder = 6;
  crystalChamber.add(glassVessel);

  // Neural Core Lattice (composite inner crystal + metallic cage)
  const neuralCore = new THREE.Group();
  neuralCore.position.y = 2.06;

  const coreGemGeo = trackGeo(new THREE.OctahedronGeometry(0.42, 0));
  const coreGem = new THREE.Mesh(coreGemGeo, materials.emissiveCore);
  neuralCore.add(coreGem);

  const coreCageGeo = trackGeo(new THREE.IcosahedronGeometry(0.58, 0));
  const coreCageMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.9,
      roughness: 0.2,
      wireframe: true,
    })
  );
  const coreCage = new THREE.Mesh(coreCageGeo, coreCageMat);
  neuralCore.add(coreCage);

  crystalChamber.add(neuralCore);
  root.add(crystalChamber);

  // --- LAYER 6: 3 Orthogonal Gyroscopic Gimbal Rings ---
  const gimbals = new THREE.Group();
  gimbals.position.y = 2.06;

  const gimbalOuter = new THREE.Group();
  const gOuterMesh = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.92, 0.028, 16, 64)), materials.primaryMetal);
  gimbalOuter.add(gOuterMesh);
  gimbals.add(gimbalOuter);

  const gimbalMid = new THREE.Group();
  const gMidMesh = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.79, 0.024, 16, 64)), materials.accentMetal);
  gMidMesh.rotation.y = Math.PI / 2;
  gimbalMid.add(gMidMesh);
  gimbals.add(gimbalMid);

  const gimbalInner = new THREE.Group();
  const gInnerMesh = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.66, 0.02, 16, 48)), materials.primaryMetal);
  gInnerMesh.rotation.x = Math.PI / 2;
  gimbalInner.add(gInnerMesh);
  gimbals.add(gimbalInner);

  root.add(gimbals);

  // --- LAYER 7: Upper Octagonal Beveled Crown Assembly ---
  const crown = new THREE.Group();
  const crownShape = createOctagonShape(1.78, 0.56);
  const crownGeo = trackGeo(
    new THREE.ExtrudeGeometry(crownShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 3,
    })
  );
  crownGeo.rotateX(-Math.PI / 2);
  const crownMesh = new THREE.Mesh(crownGeo, materials.matteComposite);
  crownMesh.position.y = 3.12;
  crownMesh.castShadow = !isSoftwareGl;
  crownMesh.receiveShadow = true;
  crown.add(crownMesh);

  const crownHalo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.68, 0.045, 20, 48)), materials.accentMetal);
  crownHalo.rotation.x = Math.PI / 2;
  crownHalo.position.y = 3.44;
  crown.add(crownHalo);

  // Top spire finial (LatheGeometry)
  const spirePoints = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.42, 0),
    new THREE.Vector2(0.32, 0.14),
    new THREE.Vector2(0.1, 0.28),
    new THREE.Vector2(0.02, 0.45),
    new THREE.Vector2(0.001, 0.48),
  ];
  const spireMesh = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(spirePoints, 24)), materials.primaryMetal);
  spireMesh.position.y = 3.42;
  crown.add(spireMesh);

  root.add(crown);

  // --- LAYER 8: Instanced Orbital Data Motes + Interactive Prompt Monoliths ---
  const promptOrbit = new THREE.Group();

  // 60 Instanced orbital data motes with ±15% scale variation & color tints
  const moteCount = 60;
  const moteGeo = trackGeo(new THREE.OctahedronGeometry(0.045, 0));
  const moteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.65,
      emissive: new THREE.Color(0x312e81),
      emissiveIntensity: 0.45,
    })
  );
  const dataMotes = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
  const moteBasePositions = new Float32Array(moteCount * 4); // x, y, z, scale
  const paletteColors = [0x818cf8, 0x38bdf8, 0x34d399, 0xfbbf24, 0xc084fc];
  const colorHelper = new THREE.Color();

  for (let i = 0; i < moteCount; i++) {
    const angle = (i / moteCount) * Math.PI * 2 * 3;
    const radius = 2.35 + (i % 5) * 0.28;
    const y = 0.8 + ((i * 0.37) % 2.5);
    const scale = 0.85 + ((i * 19) % 30) / 100; // ±15% variation
    moteBasePositions[i * 4] = angle;
    moteBasePositions[i * 4 + 1] = radius;
    moteBasePositions[i * 4 + 2] = y;
    moteBasePositions[i * 4 + 3] = scale;

    dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    dummy.rotation.set(i * 0.4, i * 0.7, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    dataMotes.setMatrixAt(i, dummy.matrix);

    colorHelper.setHex(paletteColors[i % paletteColors.length]);
    dataMotes.setColorAt(i, colorHelper);
  }
  dataMotes.instanceMatrix.needsUpdate = true;
  if (dataMotes.instanceColor) dataMotes.instanceColor.needsUpdate = true;
  dataMotes.frustumCulled = false;
  dataMotes.computeBoundingSphere();
  promptOrbit.add(dataMotes);

  // Build up to 8 Interactive 3-Part Prompt Monoliths from real user prompts
  const featuredPrompts = [...prompts]
    .sort((a, b) => (b.useCount || 0) - (a.useCount || 0))
    .slice(0, 8);

  const bladeWidth = 0.72;
  const bladeHeight = 0.94;
  const bladeFrameShape = new THREE.Shape();
  const hw = bladeWidth / 2;
  const hh = bladeHeight / 2;
  const r = 0.06;
  bladeFrameShape.moveTo(-hw + r, -hh);
  bladeFrameShape.lineTo(hw - r, -hh);
  bladeFrameShape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  bladeFrameShape.lineTo(hw, hh - r);
  bladeFrameShape.quadraticCurveTo(hw, hh, hw - r, hh);
  bladeFrameShape.lineTo(-hw + r, hh);
  bladeFrameShape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  bladeFrameShape.lineTo(-hw, -hh + r);
  bladeFrameShape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const bladeFrameGeo = trackGeo(
    new THREE.ExtrudeGeometry(bladeFrameShape, {
      depth: 0.045,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    })
  );
  bladeFrameGeo.center();

  const bladeFaceGeo = trackGeo(new THREE.PlaneGeometry(bladeWidth - 0.08, bladeHeight - 0.08));
  const bladeCrestGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.035, 0.08));

  featuredPrompts.forEach((prompt, idx) => {
    const count = Math.max(1, featuredPrompts.length);
    const angle = (idx / count) * Math.PI * 2;
    const orbitRadius = 3.55;
    const accentHex = PLATFORM_COLORS[prompt.platform] || PLATFORM_COLORS.General;

    const bladeGroup = new THREE.Group();
    bladeGroup.position.set(
      Math.cos(angle) * orbitRadius,
      1.78 + (idx % 2 === 0 ? 0.16 : -0.14),
      Math.sin(angle) * orbitRadius
    );
    bladeGroup.lookAt(0, bladeGroup.position.y, 0);
    bladeGroup.rotateY(Math.PI); // Face outward toward orbit camera

    // Part 1: Beveled metallic chassis
    const frameMesh = new THREE.Mesh(bladeFrameGeo, materials.bladeFrame);
    frameMesh.castShadow = !isSoftwareGl;
    frameMesh.receiveShadow = true;
    frameMesh.userData = { promptId: prompt.id };
    frameMesh.layers.enable(1);
    bladeGroup.add(frameMesh);
    interactiveMeshes.push(frameMesh);

    // Part 2: Engraved procedural faceplate (front + back)
    const faceTex = trackTex(
      createPromptBladeTexture(prompt.title, prompt.platform || 'General', accentHex, maxAnisotropy)
    );
    const faceMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: faceTex,
        roughness: 0.35,
        metalness: 0.15,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const frontFace = new THREE.Mesh(bladeFaceGeo, faceMat);
    frontFace.position.z = 0.042;
    frontFace.userData = { promptId: prompt.id };
    frontFace.layers.enable(1);
    bladeGroup.add(frontFace);
    interactiveMeshes.push(frontFace);

    const backFace = new THREE.Mesh(bladeFaceGeo, faceMat);
    backFace.position.z = -0.042;
    backFace.rotation.y = Math.PI;
    bladeGroup.add(backFace);

    // Part 3: Top category accent crest
    const crestMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: new THREE.Color(accentHex),
        emissiveIntensity: 0.55,
        roughness: 0.25,
        metalness: 0.6,
      })
    );
    const crest = new THREE.Mesh(bladeCrestGeo, crestMat);
    crest.position.y = hh + 0.025;
    bladeGroup.add(crest);

    promptOrbit.add(bladeGroup);
    bladeGroups.set(prompt.id, { group: bladeGroup, baseAngle: angle, radius: orbitRadius, prompt });
  });

  root.add(promptOrbit);

  return {
    root,
    layers: {
      plinth,
      chassis,
      gearRing,
      struts,
      crystalChamber,
      gimbals,
      crown,
      promptOrbit,
    },
    animated: {
      gearMesh,
      gimbalOuter,
      gimbalMid,
      gimbalInner,
      neuralCore,
      dataMotes,
      moteBasePositions,
    },
    interactiveMeshes,
    bladeGroups,
    dispose: () => {
      ownedGeometries.forEach((g) => g.dispose());
      ownedMaterials.forEach((m) => m.dispose());
      ownedTextures.forEach((t) => t.dispose());
    },
  };
}
