import * as THREE from 'three';
import { LOOK_COLORS, RoleId, WeaponId } from '../data';
import {
  getBio008Texture,
  getConcrete173NormalMap,
  getConcrete173Texture,
  getCorroded106NormalMap,
  getCorroded106Texture,
  getFace173Texture,
  getFlesh939NormalMap,
  getFlesh939Texture,
  getMask035FaceTexture,
  getObsidian055NormalMap,
  getObsidian055Texture,
  getPorcelain035Texture,
  getReptile682NormalMap,
  getReptile682Texture,
  getTacticalWeaveTexture,
  glassMat,
  pbrMat,
} from '../materials';
import { buildWeaponModel } from './weapons';
import {
  CHARACTER_SKINS,
  type CharacterSkinId,
  type WeaponDecorationConfig,
  type WeaponPatternId,
} from '../cosmetics';

export interface CharacterParts {
  body: THREE.Group;
  head: THREE.Group;
  ll: THREE.Group;
  rl: THREE.Group;
  la: THREE.Group;
  ra: THREE.Group;
  llLower?: THREE.Group;
  rlLower?: THREE.Group;
  laForearm?: THREE.Group;
  raForearm?: THREE.Group;
  jaw?: THREE.Group;
  tail?: THREE.Group;
  orbitGroup?: THREE.Group;
  auraRing?: THREE.Mesh;
  tendrils?: THREE.Group;
  eyeSockets?: THREE.Mesh[];
  weaponMount?: THREE.Group;
}

export interface CharacterBuildResult {
  root: THREE.Group;
  parts: CharacterParts;
}

const SKIN_TONES = [0xf2cbb0, 0xe2b793, 0xc78952, 0x8f582c, 0x5d3921];
const HAIR_TONES = [0x1a130b, 0x452b1b, 0x7b4f26, 0xc49c52, 0x5c5c5c];

const charBoxGeo = new THREE.BoxGeometry(1, 1, 1);
const charSphereGeo = new THREE.SphereGeometry(1, 12, 10);
const suitMatCache = new Map<string, THREE.MeshStandardMaterial>();

function makeLimbLathe(pts: [number, number][], segs = 12): THREE.LatheGeometry {
  const geo = new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r, y)),
    segs
  );
  geo.computeVertexNormals();
  return geo;
}

// Anatomical sculpted limb geometries (ascending Y for outward normals)
const thighGeo = makeLimbLathe([
  [0.074, -0.42],
  [0.088, -0.3],
  [0.106, -0.15],
  [0.114, -0.04],
  [0.104, 0.0],
]);
const calfGeo = makeLimbLathe([
  [0.055, -0.37],
  [0.066, -0.26],
  [0.086, -0.13],
  [0.082, -0.03],
  [0.076, 0.0],
]);
const upperArmGeo = makeLimbLathe([
  [0.058, -0.3],
  [0.07, -0.2],
  [0.082, -0.11],
  [0.076, -0.02],
  [0.072, 0.0],
]);
const forearmGeo = makeLimbLathe([
  [0.048, -0.28],
  [0.056, -0.2],
  [0.074, -0.09],
  [0.068, -0.02],
  [0.06, 0.0],
]);
const handGeo = new THREE.SphereGeometry(1, 10, 8);

function limbSegment(
  parent: THREE.Object3D,
  rTop: number,
  rBot: number,
  length: number,
  mat: THREE.Material,
  yOffset = -length / 2
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, length, 10), mat);
  m.position.y = yOffset;
  parent.add(m);
  return m;
}

function jointSphere(parent: THREE.Object3D, r: number, mat: THREE.Material, y = 0): THREE.Mesh {
  const m = new THREE.Mesh(charSphereGeo, mat);
  m.scale.setScalar(r);
  m.position.y = y;
  parent.add(m);
  return m;
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.Mesh {
  const m = new THREE.Mesh(charBoxGeo, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

function addBeveledArmorPlate(
  parent: THREE.Object3D,
  w: number,
  h: number,
  depth: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number
): THREE.Mesh {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cut = w * 0.22;
  shape.moveTo(-hw + cut, hh);
  shape.lineTo(hw - cut, hh);
  shape.lineTo(hw, hh - cut);
  shape.lineTo(hw, -hh);
  shape.lineTo(-hw, -hh);
  shape.lineTo(-hw, hh - cut);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  geo.center();
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function buildHumanHead(
  headGroup: THREE.Group,
  skinMat: THREE.Material,
  hairMat: THREE.Material,
  opts: {
    showEyes?: boolean;
    showHair?: boolean;
    glassesMat?: THREE.Material;
    balaclavaMat?: THREE.Material;
    hairStyle?: number;
  }
): void {
  const baseMat = opts.balaclavaMat || skinMat;

  // Sculpted anatomical cranium + tapered jaw
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.142, 14, 12), baseMat);
  cranium.scale.set(0.9, 1.08, 0.98);
  cranium.position.y = 0.035;
  cranium.castShadow = true;
  headGroup.add(cranium);

  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.065, 0.125, 10), baseMat);
  jaw.scale.set(0.9, 1, 0.96);
  jaw.position.set(0, -0.055, 0.022);
  jaw.castShadow = true;
  headGroup.add(jaw);

  // Ears
  if (!opts.balaclavaMat) {
    addBox(headGroup, 0.026, 0.065, 0.042, skinMat, -0.142, 0.01, -0.01);
    addBox(headGroup, 0.026, 0.065, 0.042, skinMat, 0.142, 0.01, -0.01);
  }

  // Nose bridge
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.055, 6), baseMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, -0.005, 0.142);
  headGroup.add(nose);

  if (opts.showEyes !== false) {
    const scleraMat = pbrMat(0xf4f4f0, { roughness: 0.25, metalness: 0.0 });
    const pupilMat = pbrMat(0x16191e, { roughness: 0.15, metalness: 0.1 });
    const browMat = pbrMat(0x2a1d14, { roughness: 0.8 });

    for (const sx of [-0.05, 0.05]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), scleraMat);
      eye.scale.set(1.1, 0.75, 0.6);
      eye.position.set(sx, 0.032, 0.125);
      headGroup.add(eye);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), pupilMat);
      pupil.position.set(sx, 0.032, 0.136);
      headGroup.add(pupil);

      addBox(headGroup, 0.045, 0.012, 0.015, browMat, sx, 0.058, 0.13);
    }
    // Mouth line
    addBox(headGroup, 0.055, 0.01, 0.012, pbrMat(0x88443d, { roughness: 0.7 }), 0, -0.055, 0.115);
  }

  if (opts.glassesMat) {
    const frameMat = pbrMat(0x181a1f, { roughness: 0.4, metalness: 0.6 });
    addBox(headGroup, 0.058, 0.036, 0.01, opts.glassesMat, -0.052, 0.034, 0.148);
    addBox(headGroup, 0.058, 0.036, 0.01, opts.glassesMat, 0.052, 0.034, 0.148);
    addBox(headGroup, 0.024, 0.008, 0.01, frameMat, 0, 0.038, 0.148);
    addBox(headGroup, 0.008, 0.008, 0.13, frameMat, -0.088, 0.036, 0.085);
    addBox(headGroup, 0.008, 0.008, 0.13, frameMat, 0.088, 0.036, 0.085);
  }

  if (opts.showHair) {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    cap.scale.set(0.95, 1.05, 1.02);
    cap.position.set(0, 0.038, -0.008);
    cap.castShadow = true;
    headGroup.add(cap);

    if ((opts.hairStyle ?? 0) % 2 === 1) {
      addBox(headGroup, 0.26, 0.13, 0.12, hairMat, 0, 0.02, -0.09);
    } else {
      addBox(headGroup, 0.22, 0.045, 0.08, hairMat, 0, 0.13, 0.06, -0.2);
    }
  }
}

function buildHumanLimbs(
  body: THREE.Group,
  upperMat: THREE.Material,
  pantsMat: THREE.Material,
  gloveMat: THREE.Material,
  bootMat: THREE.Material,
  kneePadMat?: THREE.Material,
  slimFrame = false
): {
  ll: THREE.Group;
  rl: THREE.Group;
  la: THREE.Group;
  ra: THREE.Group;
  llLower: THREE.Group;
  rlLower: THREE.Group;
  laForearm: THREE.Group;
  raForearm: THREE.Group;
} {
  const limbWidth = slimFrame ? 0.88 : 1.0;
  const soleMat = pbrMat(0x111214, { roughness: 0.9 });

  const buildLeg = (x: number) => {
    const hip = new THREE.Group();
    hip.position.set(x, 0.88, 0);
    jointSphere(hip, 0.104 * limbWidth, pantsMat, 0);

    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.scale.set(0.96 * limbWidth, 1, 1.04 * limbWidth);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    // Distinct rounded knee joint cap matching anatomical reference
    const kneeCap = jointSphere(knee, 0.084 * limbWidth, kneePadMat || pantsMat, 0);
    kneeCap.position.z = 0.012;
    if (kneePadMat) {
      const pad = new THREE.Mesh(handGeo, kneePadMat);
      pad.scale.set(0.068 * limbWidth, 0.068 * limbWidth, 0.045);
      pad.position.set(0, 0, 0.062);
      knee.add(pad);
    }

    const calf = new THREE.Mesh(calfGeo, pantsMat);
    calf.scale.set(0.96 * limbWidth, 1, 1.02 * limbWidth);
    calf.castShadow = true;
    knee.add(calf);

    // Sculpted rounded boot/foot (bottom grounded cleanly at y = -0.46 -> world y = 0)
    const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.062 * limbWidth, 0.068 * limbWidth, 0.09, 10), bootMat);
    ankle.position.set(0, -0.39, 0);
    knee.add(ankle);

    const footVamp = new THREE.Mesh(handGeo, bootMat);
    footVamp.scale.set(0.068 * limbWidth, 0.048, 0.125);
    footVamp.position.set(0, -0.422, 0.052);
    footVamp.castShadow = true;
    knee.add(footVamp);

    const sole = new THREE.Mesh(handGeo, soleMat);
    sole.scale.set(0.072 * limbWidth, 0.018, 0.132);
    sole.position.set(0, -0.445, 0.052);
    knee.add(sole);

    hip.add(knee);
    body.add(hip);
    return { hip, knee };
  };

  const buildArm = (x: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(x, 1.49, 0);

    // Prominent spherical deltoid shoulder cap matching reference silhouette
    const deltoid = new THREE.Mesh(charSphereGeo, upperMat);
    deltoid.scale.set(0.104 * limbWidth, 0.098 * limbWidth, 0.102 * limbWidth);
    deltoid.castShadow = true;
    shoulder.add(deltoid);

    const bicep = new THREE.Mesh(upperArmGeo, upperMat);
    bicep.scale.set(limbWidth, 1, limbWidth);
    bicep.castShadow = true;
    shoulder.add(bicep);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.3, 0);
    jointSphere(elbow, 0.064 * limbWidth, upperMat, 0);

    const forearm = new THREE.Mesh(forearmGeo, upperMat);
    forearm.scale.set(limbWidth, 1, limbWidth);
    forearm.castShadow = true;
    elbow.add(forearm);

    // Subtle forearm cuff ring
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056 * limbWidth, 0.054 * limbWidth, 0.032, 10),
      gloveMat
    );
    cuff.position.set(0, -0.265, 0);
    elbow.add(cuff);

    // Sculpted rounded hand + thumb
    const palm = new THREE.Mesh(handGeo, gloveMat);
    palm.scale.set(0.046 * limbWidth, 0.068, 0.054 * limbWidth);
    palm.position.set(0, -0.335, 0.008);
    palm.castShadow = true;
    elbow.add(palm);

    const thumb = new THREE.Mesh(handGeo, gloveMat);
    thumb.scale.set(0.02, 0.032, 0.022);
    thumb.position.set(x < 0 ? 0.032 * limbWidth : -0.032 * limbWidth, -0.31, 0.035);
    elbow.add(thumb);

    shoulder.add(elbow);
    body.add(shoulder);
    return { shoulder, elbow };
  };

  const hipX = slimFrame ? 0.118 : 0.132;
  const shX = slimFrame ? 0.285 : 0.325;
  const leftLeg = buildLeg(-hipX);
  const rightLeg = buildLeg(hipX);
  const leftArm = buildArm(-shX);
  const rightArm = buildArm(shX);

  return {
    ll: leftLeg.hip,
    rl: rightLeg.hip,
    la: leftArm.shoulder,
    ra: rightArm.shoulder,
    llLower: leftLeg.knee,
    rlLower: rightLeg.knee,
    laForearm: leftArm.elbow,
    raForearm: rightArm.elbow,
  };
}

/**
 * Generates a smooth tapered tubular mesh along a 3D Catmull-Rom curve
 * (used for hooked beaks, horns, tendrils, muscular beast tails, and limbs).
 */
function makeTaperedCurveGeo(
  points: THREE.Vector3[],
  rStart: number,
  rEnd: number,
  tubularSegs = 14,
  radialSegs = 10
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);
    const r = THREE.MathUtils.lerp(rStart, rEnd, t);

    for (let j = 0; j <= radialSegs; j++) {
      const th = (j / radialSegs) * Math.PI * 2;
      const sin = Math.sin(th);
      const cos = -Math.cos(th);
      v.copy(P)
        .addScaledVector(N, cos * r)
        .addScaledVector(B, sin * r);
      positions.push(v.x, v.y, v.z);
      uvs.push(j / radialSegs, t);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = (radialSegs + 1) * i + j;
      const b = (radialSegs + 1) * (i + 1) + j;
      const c = (radialSegs + 1) * (i + 1) + (j + 1);
      const d = (radialSegs + 1) * i + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds articulated 2-segment quadruped predator legs (hip/shoulder -> curved thigh/humerus -> knee/hock -> shin -> clawed paw grounded at y=0).
 */
function buildQuadrupedBeastLimbs(
  body: THREE.Group,
  upperMat: THREE.Material,
  lowerMat: THREE.Material,
  clawMat: THREE.Material,
  cfg: {
    hipY: number;
    shY: number;
    hipX: number;
    shX: number;
    hindZ: number;
    frontZ: number;
    radiusScale: number;
  }
): {
  ll: THREE.Group;
  rl: THREE.Group;
  la: THREE.Group;
  ra: THREE.Group;
  llLower: THREE.Group;
  rlLower: THREE.Group;
  laForearm: THREE.Group;
  raForearm: THREE.Group;
} {
  const rs = cfg.radiusScale;

  const mkLeg = (x: number, y: number, z: number, isHind: boolean) => {
    const root = new THREE.Group();
    root.position.set(x, y, z);

    const uLen = y * 0.54;
    const lLen = y * 0.42;
    const pawH = y - uLen - lLen; // lands paw sole cleanly at world y = 0

    // Sculpted shoulder / hip muscle cap
    const cap = new THREE.Mesh(charSphereGeo, upperMat);
    cap.scale.set(0.092 * rs, 0.112 * rs, 0.106 * rs);
    cap.castShadow = true;
    root.add(cap);

    // Muscular curved upper segment (hind bends forward at stifle, front bows slightly back at elbow)
    const bowZ = isHind ? 0.055 * rs : -0.042 * rs;
    const upperGeo = makeTaperedCurveGeo(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, -uLen * 0.52, bowZ),
        new THREE.Vector3(0, -uLen, isHind ? -0.04 * rs : -0.02 * rs),
      ],
      0.088 * rs,
      0.058 * rs,
      10,
      10
    );
    const upperMesh = new THREE.Mesh(upperGeo, upperMat);
    upperMesh.castShadow = true;
    root.add(upperMesh);

    const lowerPivot = new THREE.Group();
    lowerPivot.position.set(0, -uLen, isHind ? -0.04 * rs : -0.02 * rs);
    jointSphere(lowerPivot, 0.056 * rs, lowerMat, 0);

    const shinGeo = makeTaperedCurveGeo(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, -lLen * 0.55, isHind ? -0.025 * rs : 0.012 * rs),
        new THREE.Vector3(0, -lLen, 0.02 * rs),
      ],
      0.056 * rs,
      0.04 * rs,
      10,
      10
    );
    const shinMesh = new THREE.Mesh(shinGeo, lowerMat);
    shinMesh.castShadow = true;
    lowerPivot.add(shinMesh);

    // Sculpted Beast Paw + 3 curved forward talons + rear dewclaw
    const pawBase = new THREE.Mesh(handGeo, lowerMat);
    pawBase.scale.set(0.072 * rs, Math.max(0.024, pawH), 0.102 * rs);
    pawBase.position.set(0, -lLen - pawH * 0.45, 0.048 * rs);
    pawBase.castShadow = true;
    lowerPivot.add(pawBase);

    for (const [idx, cx] of [-0.04 * rs, 0, 0.04 * rs].entries()) {
      const talon = new THREE.Mesh(
        new THREE.ConeGeometry(0.013 * rs, (idx === 1 ? 0.085 : 0.072) * rs, 6),
        clawMat
      );
      talon.rotation.x = Math.PI * 0.43;
      talon.position.set(cx, -lLen - pawH * 0.35, 0.145 * rs + (idx === 1 ? 0.012 * rs : 0));
      lowerPivot.add(talon);
    }

    const dewclaw = new THREE.Mesh(new THREE.ConeGeometry(0.01 * rs, 0.045 * rs, 5), clawMat);
    dewclaw.rotation.x = -Math.PI * 0.35;
    dewclaw.position.set(0, -lLen * 0.72, -0.042 * rs);
    lowerPivot.add(dewclaw);

    root.add(lowerPivot);
    body.add(root);
    return { root, lowerPivot };
  };

  const llObj = mkLeg(-cfg.hipX, cfg.hipY, cfg.hindZ, true);
  const rlObj = mkLeg(cfg.hipX, cfg.hipY, cfg.hindZ, true);
  const laObj = mkLeg(-cfg.shX, cfg.shY, cfg.frontZ, false);
  const raObj = mkLeg(cfg.shX, cfg.shY, cfg.frontZ, false);

  return {
    ll: llObj.root,
    rl: rlObj.root,
    la: laObj.root,
    ra: raObj.root,
    llLower: llObj.lowerPivot,
    rlLower: rlObj.lowerPivot,
    laForearm: laObj.lowerPivot,
    raForearm: raObj.lowerPivot,
  };
}

export function buildCharacterModel(
  roleId: RoleId,
  opts?: {
    weaponId?: WeaponId | null;
    isSoftwareGl?: boolean;
    seed?: number;
    skin?: CharacterSkinId;
    weaponPattern?: WeaponPatternId;
    weaponDecor?: WeaponDecorationConfig;
  }
): CharacterBuildResult {
  const isSoft = opts?.isSoftwareGl ?? false;
  const seed = opts?.seed ?? Math.random();
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';

  const body = new THREE.Group();
  root.add(body);

  const scaleMap: Partial<Record<RoleId, number>> = {
    s173: 1.08,
    s049: 1.06,
    s096: 1.28,
    s106: 1.04,
    s939: 1.08,
    s682: 1.24,
    s035: 1.04,
    s008: 1.04,
    s055: 1.08,
    s023: 1.06,
    chaos_heavy: 1.12,
    chaos_engineer: 1.03,
    chaos_pyro: 1.06,
    mtf_b7: 1.04,
    mtf_a1: 1.03,
    mtf_t90: 1.05,
    mtf_x8: 1.09,
    mtf_nu7h: 1.11,
    mtf_o1: 1.03,
    o5_director: 1.02,
    s457: 1.1,
  };
  const modelScale = scaleMap[roleId] ?? 0.96 + (seed % 1) * 0.1;
  body.scale.setScalar(modelScale);

  const head = new THREE.Group();
  const effectiveSkin =
    opts?.skin && opts.skin !== 'default' && CHARACTER_SKINS[opts.skin]
      ? CHARACTER_SKINS[opts.skin]
      : null;
  const [baseC1, baseC2, baseC3] = LOOK_COLORS[roleId];
  const c1 = effectiveSkin ? effectiveSkin.primary : baseC1;
  const c2 = effectiveSkin ? effectiveSkin.secondary : baseC2;
  const c3 = effectiveSkin ? effectiveSkin.armor : baseC3;

  // =========================
  // 1. SCP ANOMALIES
  // =========================
  if (roleId === 's939') {
    // SCP-939 ("With Many Voices") — Skinless Crimson Echolocation Predator with Curved Acoustic Gills, Eyeless Skull & Hinged Fang Jaw
    const hideTex = getFlesh939Texture();
    const hideNrm = getFlesh939NormalMap();
    const hideColor = effectiveSkin ? effectiveSkin.primary : 0x9e1f1f;
    const darkHideColor = effectiveSkin ? effectiveSkin.secondary : 0x590d0d;
    const hideMat = new THREE.MeshPhysicalMaterial({
      color: hideColor,
      map: hideTex,
      normalMap: hideNrm,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: effectiveSkin?.roughness ?? 0.32,
      metalness: effectiveSkin?.metalness ?? 0.08,
      clearcoat: 0.48,
      clearcoatRoughness: 0.28,
    });
    const darkHide = pbrMat(darkHideColor, {
      roughness: 0.44,
      metalness: 0.06,
      map: hideTex,
      normalMap: hideNrm,
      normalScale: 0.7,
    });
    const toothMat = pbrMat(0xf2ecdc, { roughness: 0.2, metalness: 0.06 });
    const spineMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0xd83b3b, {
      roughness: 0.28,
      metalness: effectiveSkin?.metalness ?? 0.1,
    });
    const glandGlow = pbrMat(effectiveSkin ? effectiveSkin.visor : 0xff5a36, {
      roughness: 0.2,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0xdc2626,
      emissiveIntensity: 0.95,
    });
    const innerMouthMat = pbrMat(0x2d070a, { roughness: 0.28 });

    // Sculpted sinewy ribcage, tucked predatory abdomen & muscular haunches
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), hideMat);
    chest.scale.set(0.84, 0.92, 1.46);
    chest.position.set(0, 0.88, 0.22);
    chest.castShadow = true;
    body.add(chest);

    const waist = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), darkHide);
    waist.scale.set(0.74, 0.78, 1.35);
    waist.position.set(0, 0.83, -0.14);
    body.add(waist);

    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), hideMat);
    pelvis.scale.set(0.84, 0.86, 1.24);
    pelvis.position.set(0, 0.82, -0.38);
    pelvis.castShadow = true;
    body.add(pelvis);

    // Muscular neck bridge
    const neck = new THREE.Mesh(
      makeTaperedCurveGeo(
        [new THREE.Vector3(0, 0.88, 0.38), new THREE.Vector3(0, 0.94, 0.66)],
        0.21,
        0.16,
        8,
        12
      ),
      hideMat
    );
    neck.castShadow = true;
    body.add(neck);

    // Recessed pulsing acoustic gill-slits along neck flanks (sculpted curved gill pockets, zero boxes)
    for (const side of [-1, 1]) {
      for (let g = 0; g < 3; g++) {
        const gillPocket = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.016, 0.085, 4, 8),
          innerMouthMat
        );
        gillPocket.position.set(side * 0.205, 0.91 - g * 0.01, 0.48 - g * 0.095);
        gillPocket.rotation.z = side * 0.28;
        gillPocket.rotation.x = 0.18;
        body.add(gillPocket);

        const gillGlow = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.009, 0.068, 4, 8),
          glandGlow
        );
        gillGlow.position.set(side * 0.214, 0.91 - g * 0.01, 0.48 - g * 0.095);
        gillGlow.rotation.z = side * 0.28;
        gillGlow.rotation.x = 0.18;
        body.add(gillGlow);
      }
    }

    // Curved dorsal spine horns arcing along neck & spine
    for (let i = 0; i < 8; i++) {
      const sy = 1.15 - i * 0.025;
      const sz = 0.42 - i * 0.14;
      const sp = new THREE.Mesh(
        makeTaperedCurveGeo(
          [
            new THREE.Vector3(0, sy - 0.05, sz),
            new THREE.Vector3(0, sy + 0.07 - i * 0.004, sz - 0.06),
            new THREE.Vector3(0, sy + 0.16 - i * 0.012, sz - 0.15),
          ],
          0.044 - i * 0.003,
          0.004,
          7,
          6
        ),
        spineMat
      );
      sp.castShadow = true;
      body.add(sp);
    }

    // Eyeless sculpted predatory skull (curved cranium + brow ridges + tapered muzzle + sensory crests)
    head.position.set(0, 0.95, 0.66);
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.175, 16, 14), hideMat);
    cranium.scale.set(0.92, 0.72, 1.36);
    cranium.position.set(0, 0.075, 0.18);
    cranium.castShadow = true;
    head.add(cranium);

    // Sculpted scarred eyeless brow ridges & hollow sunken sockets
    for (const side of [-1, 1]) {
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.14, 4, 8), darkHide);
      brow.rotation.x = Math.PI / 2 - 0.12;
      brow.rotation.z = side * -0.18;
      brow.position.set(side * 0.095, 0.125, 0.27);
      head.add(brow);

      const pit = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), innerMouthMat);
      pit.scale.set(0.65, 0.45, 1.35);
      pit.position.set(side * 0.112, 0.082, 0.27);
      head.add(pit);

      // Swept curved acoustic ear-horns
      const crest = new THREE.Mesh(
        makeTaperedCurveGeo(
          [
            new THREE.Vector3(side * 0.12, 0.11, 0.06),
            new THREE.Vector3(side * 0.19, 0.19, -0.08),
            new THREE.Vector3(side * 0.22, 0.22, -0.22),
          ],
          0.04,
          0.005,
          8,
          7
        ),
        spineMat
      );
      head.add(crest);
    }

    // Tapered upper muzzle & nostril ridges
    const muzzle = new THREE.Mesh(
      makeTaperedCurveGeo(
        [
          new THREE.Vector3(0, 0.065, 0.3),
          new THREE.Vector3(0, 0.055, 0.48),
          new THREE.Vector3(0, 0.038, 0.63),
        ],
        0.135,
        0.076,
        10,
        12
      ),
      hideMat
    );
    muzzle.scale.set(1.06, 0.72, 1.0);
    muzzle.castShadow = true;
    head.add(muzzle);

    for (const nx of [-0.034, 0.034]) {
      const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), innerMouthMat);
      nostril.scale.set(0.7, 0.6, 1.6);
      nostril.position.set(nx, 0.062, 0.62);
      head.add(nostril);
    }

    // Hinged curved U-shaped mandible + dark inner palate + interlocking needle fangs
    const jaw = new THREE.Group();
    jaw.position.set(0, -0.015, 0.12);
    const jawArch = new THREE.Mesh(
      makeTaperedCurveGeo(
        [
          new THREE.Vector3(-0.115, 0.01, 0.02),
          new THREE.Vector3(-0.085, -0.045, 0.28),
          new THREE.Vector3(0, -0.052, 0.49),
          new THREE.Vector3(0.085, -0.045, 0.28),
          new THREE.Vector3(0.115, 0.01, 0.02),
        ],
        0.044,
        0.044,
        14,
        8
      ),
      darkHide
    );
    jaw.add(jawArch);

    const tongue = new THREE.Mesh(
      makeTaperedCurveGeo(
        [
          new THREE.Vector3(0, -0.02, 0.08),
          new THREE.Vector3(0, -0.015, 0.26),
          new THREE.Vector3(0, -0.035, 0.42),
        ],
        0.045,
        0.016,
        8,
        8
      ),
      glandGlow
    );
    tongue.scale.set(1.2, 0.45, 1);
    jaw.add(tongue);

    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const tz = 0.22 + t * 0.34;
      const spread = 0.095 - t * 0.045;
      for (const side of [-1, 1]) {
        const upperT = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.064, 5), toothMat);
        upperT.rotation.x = Math.PI + 0.1;
        upperT.position.set(side * spread, -0.015, tz + 0.04);
        head.add(upperT);

        const lowerT = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.058, 5), toothMat);
        lowerT.rotation.x = -0.1;
        lowerT.position.set(side * spread * 0.88, -0.01, tz - 0.09);
        jaw.add(lowerT);
      }
    }
    head.add(jaw);
    body.add(head);

    // Tapered muscular whip tail with barbed acoustic fin
    const tail = new THREE.Group();
    tail.position.set(0, 0.82, -0.6);
    const tailMesh = new THREE.Mesh(
      makeTaperedCurveGeo(
        [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, -0.08, -0.38),
          new THREE.Vector3(0, 0.06, -0.82),
          new THREE.Vector3(0, 0.26, -1.16),
        ],
        0.105,
        0.018,
        16,
        10
      ),
      darkHide
    );
    tailMesh.castShadow = true;
    tail.add(tailMesh);
    for (const sx of [-0.025, 0.025]) {
      const tailBarb = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.18, 5), spineMat);
      tailBarb.rotation.x = -Math.PI * 0.42;
      tailBarb.rotation.z = sx < 0 ? 0.35 : -0.35;
      tailBarb.position.set(sx, 0.28, -1.2);
      tail.add(tailBarb);
    }
    body.add(tail);

    const limbs = buildQuadrupedBeastLimbs(body, hideMat, darkHide, toothMat, {
      hipY: 0.76,
      shY: 0.76,
      hipX: 0.22,
      shX: 0.24,
      hindZ: -0.38,
      frontZ: 0.36,
      radiusScale: 0.94,
    });

    return { root, parts: { body, head, tail, jaw, ...limbs } };
  }

  if (roleId === 's173') {
    // SCP-173 ("The Sculpture") — Pitted Concrete Peanut Monolith, Curved Spray-Painted Face, Twisted Rebar & Articulated Limbs
    const concreteTex = getConcrete173Texture();
    const concreteNrm = getConcrete173NormalMap();
    const concreteMat = pbrMat(effectiveSkin ? effectiveSkin.primary : 0xc2ac90, {
      roughness: effectiveSkin?.roughness ?? 0.9,
      metalness: effectiveSkin ? (effectiveSkin.metalness ?? 0.15) * 0.5 : 0.02,
      map: concreteTex,
      normalMap: concreteNrm,
      normalScale: 0.95,
    });
    const rebarMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x522e20, {
      roughness: 0.66,
      metalness: 0.78,
    });
    const faceMat = new THREE.MeshStandardMaterial({
      map: getFace173Texture(),
      transparent: true,
      roughness: 0.58,
      metalness: 0.02,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });

    // Sculpted brutalist peanut torso via LatheGeometry (slightly asymmetrical shoulders)
    const torsoPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.16, 0.0),
      new THREE.Vector2(0.27, 0.14),
      new THREE.Vector2(0.32, 0.36),
      new THREE.Vector2(0.21, 0.6),
      new THREE.Vector2(0.285, 0.8),
      new THREE.Vector2(0.165, 0.94),
      new THREE.Vector2(0.125, 1.0),
      new THREE.Vector2(0.0, 1.0),
    ];
    const torsoMesh = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 24), concreteMat);
    torsoMesh.position.y = 0.68;
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    body.add(torsoMesh);

    // Sculpted bulbous peanut head + wrapped Krylon spray-painted face (zero floating blocks!)
    head.position.set(0, 1.73, 0);
    const headPts = [
      new THREE.Vector2(0.0, -0.1),
      new THREE.Vector2(0.12, -0.1),
      new THREE.Vector2(0.215, 0.0),
      new THREE.Vector2(0.245, 0.15),
      new THREE.Vector2(0.195, 0.3),
      new THREE.Vector2(0.0, 0.35),
    ];
    const headMesh = new THREE.Mesh(new THREE.LatheGeometry(headPts, 24), concreteMat);
    headMesh.castShadow = true;
    head.add(headMesh);

    // Flush curved front decal wrapping smoothly over the concrete dome
    const faceShellPts = [
      new THREE.Vector2(0.205, -0.02),
      new THREE.Vector2(0.236, 0.07),
      new THREE.Vector2(0.247, 0.15),
      new THREE.Vector2(0.228, 0.23),
      new THREE.Vector2(0.194, 0.295),
    ];
    const faceShell = new THREE.Mesh(
      new THREE.LatheGeometry(faceShellPts, 20, -Math.PI * 0.34, Math.PI * 0.68),
      faceMat
    );
    head.add(faceShell);
    body.add(head);

    // Protruding twisted rusted rebar loops around neck, shoulder blades & hips
    for (const rx of [-0.14, 0.14]) {
      const rebar = new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(rx, 1.58, -0.12),
            new THREE.Vector3(rx * 1.55, 1.66, -0.25),
            new THREE.Vector3(rx * 0.92, 1.44, -0.2),
          ]),
          14,
          0.016,
          7,
          false
        ),
        rebarMat
      );
      rebar.castShadow = true;
      body.add(rebar);

      const hipBar = new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(rx * 1.35, 0.92, -0.14),
            new THREE.Vector3(rx * 2.1, 0.96, -0.22),
            new THREE.Vector3(rx * 1.65, 0.82, -0.12),
          ]),
          10,
          0.013,
          6,
          false
        ),
        rebarMat
      );
      body.add(hipBar);
    }

    // Articulated sculpted concrete legs grounded cleanly at y = 0
    const buildConcreteLeg = (x: number) => {
      const hip = new THREE.Group();
      hip.position.set(x, 0.74, 0);
      jointSphere(hip, 0.12, concreteMat, 0);
      const upper = new THREE.Mesh(
        makeLimbLathe(
          [
            [0.104, -0.38],
            [0.122, -0.2],
            [0.132, 0.0],
          ],
          14
        ),
        concreteMat
      );
      upper.castShadow = true;
      hip.add(upper);

      const knee = new THREE.Group();
      knee.position.set(0, -0.38, 0);
      jointSphere(knee, 0.102, concreteMat, 0);
      const lower = new THREE.Mesh(
        makeLimbLathe(
          [
            [0.092, -0.32],
            [0.098, -0.16],
            [0.106, 0.0],
          ],
          14
        ),
        concreteMat
      );
      lower.castShadow = true;
      knee.add(lower);

      const footPad = new THREE.Mesh(handGeo, concreteMat);
      footPad.scale.set(0.108, 0.042, 0.138);
      footPad.position.set(0, -0.322, 0.036);
      footPad.castShadow = true;
      knee.add(footPad);

      hip.add(knee);
      body.add(hip);
      return { hip, knee };
    };

    const buildConcreteArm = (x: number) => {
      const sh = new THREE.Group();
      sh.position.set(x, 1.48, 0);
      jointSphere(sh, 0.092, concreteMat, 0);
      const upper = new THREE.Mesh(
        makeLimbLathe(
          [
            [0.074, -0.32],
            [0.086, -0.16],
            [0.092, 0.0],
          ],
          12
        ),
        concreteMat
      );
      upper.castShadow = true;
      sh.add(upper);

      const el = new THREE.Group();
      el.position.set(0, -0.32, 0);
      jointSphere(el, 0.072, concreteMat, 0);
      const fore = new THREE.Mesh(
        makeLimbLathe(
          [
            [0.062, -0.3],
            [0.072, -0.14],
            [0.074, 0.0],
          ],
          12
        ),
        concreteMat
      );
      fore.castShadow = true;
      el.add(fore);

      const palm = new THREE.Mesh(handGeo, concreteMat);
      palm.scale.set(0.066, 0.068, 0.052);
      palm.position.set(0, -0.33, 0.008);
      el.add(palm);

      for (const fx of [-0.03, 0, 0.03]) {
        const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.1, 6), rebarMat);
        wire.position.set(fx, -0.4, 0.012);
        el.add(wire);
      }

      sh.add(el);
      body.add(sh);
      return { sh, el };
    };

    const llObj = buildConcreteLeg(-0.16);
    const rlObj = buildConcreteLeg(0.16);
    const laObj = buildConcreteArm(-0.31);
    const raObj = buildConcreteArm(0.31);

    return {
      root,
      parts: {
        body,
        head,
        ll: llObj.hip,
        rl: rlObj.hip,
        llLower: llObj.knee,
        rlLower: rlObj.knee,
        la: laObj.sh,
        ra: raObj.sh,
        laForearm: laObj.el,
        raForearm: raObj.el,
      },
    };
  }

  if (roleId === 's049') {
    // SCP-049 ("The Plague Doctor") — Sculpted Hooked Venetian Beak, Wavy Hat, Split Cloak Tails (Zero Clipping) & Surgical Scalpel
    const cloakMat = pbrMat(effectiveSkin ? effectiveSkin.primary : 0x15161b, {
      roughness: effectiveSkin?.roughness ?? 0.84,
      metalness: effectiveSkin?.metalness ?? 0.06,
      side: THREE.DoubleSide,
    });
    const leatherMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x2c221b, {
      roughness: 0.5,
      metalness: effectiveSkin ? Math.max(0.16, effectiveSkin.metalness ?? 0.16) : 0.14,
    });
    const brassMat = pbrMat(0xa3833e, { metalness: 0.88, roughness: 0.22 });
    const maskMat = pbrMat(0xe8e1d3, { roughness: 0.34, metalness: 0.04 });
    const eyeGlow = pbrMat(effectiveSkin ? effectiveSkin.visor : 0xffd24d, {
      roughness: 0.16,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0xf59e0b,
      emissiveIntensity: 1.4,
    });
    const vialMat = pbrMat(0x22c55e, {
      roughness: 0.18,
      emissive: 0x16a34a,
      emissiveIntensity: 1.15,
    });

    // Tailored upper tunic down to hip (keeps legs clean) + open-front flowing medieval cloak tails (no leg clipping!)
    const tunicPts = [
      new THREE.Vector2(0.0, 0.86),
      new THREE.Vector2(0.24, 0.86),
      new THREE.Vector2(0.21, 1.06),
      new THREE.Vector2(0.265, 1.38),
      new THREE.Vector2(0.165, 1.58),
      new THREE.Vector2(0.0, 1.58),
    ];
    const tunic = new THREE.Mesh(new THREE.LatheGeometry(tunicPts, 20), cloakMat);
    tunic.castShadow = true;
    body.add(tunic);

    // Open-front sweeping coat tail arc wrapping sides & back (phiStart=0.45PI -> phiLength=1.1PI leaves front +Z completely open)
    const coatTailPts = [
      new THREE.Vector2(0.42, 0.12),
      new THREE.Vector2(0.37, 0.48),
      new THREE.Vector2(0.27, 0.92),
      new THREE.Vector2(0.28, 1.36),
    ];
    const coatTail = new THREE.Mesh(
      new THREE.LatheGeometry(coatTailPts, 18, Math.PI * 0.44, Math.PI * 1.12),
      cloakMat
    );
    coatTail.castShadow = true;
    body.add(coatTail);

    // Sculpted flared leather mantle & high plague collar
    const mantlePts = [
      new THREE.Vector2(0.38, 1.24),
      new THREE.Vector2(0.33, 1.44),
      new THREE.Vector2(0.185, 1.58),
    ];
    const mantle = new THREE.Mesh(new THREE.LatheGeometry(mantlePts, 20), leatherMat);
    mantle.castShadow = true;
    body.add(mantle);

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.175, 0.14, 16, 1, true),
      cloakMat
    );
    collar.position.set(0, 1.62, -0.02);
    body.add(collar);

    // Curved apothecary leather bandolier + brass buckle + glowing green plague vials + satchel
    const bandolier = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 8, 20), leatherMat);
    bandolier.scale.set(1.05, 1.38, 0.85);
    bandolier.rotation.z = -0.58;
    bandolier.position.set(0, 1.26, 0.01);
    body.add(bandolier);

    const buckle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.022, 12), brassMat);
    buckle.rotation.x = Math.PI / 2;
    buckle.position.set(0, 1.25, 0.21);
    body.add(buckle);

    for (let v = 0; v < 3; v++) {
      const vial = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.092, 10), vialMat);
      vial.rotation.z = 0.65;
      vial.position.set(-0.095 + v * 0.095, 1.33 - v * 0.075, 0.205);
      body.add(vial);
    }

    const satchel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.22, 10), pbrMat(0x4a2f1d, { roughness: 0.6 }));
    satchel.scale.set(0.55, 1, 1.05);
    satchel.position.set(0.25, 0.94, 0.02);
    body.add(satchel);

    // Hooded head + sculpted wavy-brimmed plague hat + authentic curved hooked Venetian beak!
    head.position.set(0, 1.72, 0);
    const cowl = new THREE.Mesh(new THREE.SphereGeometry(0.168, 16, 14), cloakMat);
    cowl.scale.set(0.95, 1.12, 1.04);
    cowl.castShadow = true;
    head.add(cowl);

    // Porcelain face plate beneath beak
    const maskFace = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), maskMat);
    maskFace.scale.set(0.86, 0.98, 0.72);
    maskFace.position.set(0, -0.005, 0.075);
    head.add(maskFace);

    // Curved hooked Venetian beak along Catmull-Rom curve
    const beakMesh = new THREE.Mesh(
      makeTaperedCurveGeo(
        [
          new THREE.Vector3(0, 0.028, 0.12),
          new THREE.Vector3(0, 0.012, 0.23),
          new THREE.Vector3(0, -0.024, 0.32),
          new THREE.Vector3(0, -0.075, 0.365),
        ],
        0.076,
        0.006,
        14,
        12
      ),
      maskMat
    );
    beakMesh.scale.set(0.76, 1.0, 1.0);
    beakMesh.castShadow = true;
    head.add(beakMesh);

    for (const ex of [-0.058, 0.058]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 8, 14), brassMat);
      rim.position.set(ex, 0.048, 0.158);
      head.add(rim);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), eyeGlow);
      eye.position.set(ex, 0.048, 0.152);
      head.add(eye);
    }

    // Sculpted slightly curved plague hat brim + crown + brass hatband
    const hatBrimPts = [
      new THREE.Vector2(0.145, 0.132),
      new THREE.Vector2(0.24, 0.128),
      new THREE.Vector2(0.305, 0.144),
      new THREE.Vector2(0.305, 0.154),
      new THREE.Vector2(0.145, 0.146),
    ];
    const brim = new THREE.Mesh(new THREE.LatheGeometry(hatBrimPts, 24), leatherMat);
    brim.castShadow = true;
    head.add(brim);

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.165, 0.16, 18), leatherMat);
    crown.position.y = 0.22;
    crown.castShadow = true;
    head.add(crown);

    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.166, 0.024, 18), brassMat);
    hatBand.position.y = 0.155;
    head.add(hatBand);
    body.add(head);

    const limbs = buildHumanLimbs(body, cloakMat, pbrMat(0x111216, { roughness: 0.78 }), leatherMat, leatherMat);
    // Gleaming surgical bone-scalpel in right hand
    const scalpelHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.14, 10), brassMat);
    scalpelHandle.rotation.x = Math.PI / 2;
    scalpelHandle.position.set(0, -0.34, 0.08);
    const scalpelBlade = new THREE.Mesh(
      new THREE.ConeGeometry(0.02, 0.165, 4),
      pbrMat(0xe2e8f0, { metalness: 0.94, roughness: 0.14 })
    );
    scalpelBlade.rotation.x = Math.PI / 2;
    scalpelBlade.scale.set(0.32, 1, 1);
    scalpelBlade.position.set(0, -0.34, 0.215);
    limbs.raForearm.add(scalpelHandle, scalpelBlade);

    return { root, parts: { body, head, ...limbs } };
  }

  if (roleId === 's096') {
    // SCP-096 ("The Shy Guy") — Gaunt Curved Spine, Curved Anatomical Torus Ribs, Sunken Cranium, U-Jaw & 5-Talon Skeletal Hands
    const paleMat = pbrMat(effectiveSkin ? effectiveSkin.primary : 0xe2d8ce, {
      roughness: effectiveSkin?.roughness ?? 0.56,
      metalness: effectiveSkin?.metalness ?? 0.04,
    });
    const gauntMat = pbrMat(effectiveSkin ? effectiveSkin.secondary : 0xcbc0b5, {
      roughness: 0.64,
    });
    const bloodMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x991b1b, {
      roughness: 0.24,
      metalness: 0.08,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0x2a0404,
      emissiveIntensity: effectiveSkin ? 0.5 : 0.28,
    });
    const hollowMat = pbrMat(0x160c0c, { roughness: 0.9 });
    const eyeSocketMat = new THREE.MeshStandardMaterial({
      color: 0x161110,
      emissive: 0xef4444,
      emissiveIntensity: 0.05,
      roughness: 0.35,
    });
    const toothMat = pbrMat(0xefe8d7, { roughness: 0.22 });

    // Emaciated sunken abdomen + curved dorsal spine + protruding vertebrae
    const torsoSpine = new THREE.Mesh(
      makeTaperedCurveGeo(
        [
          new THREE.Vector3(0, 0.9, -0.02),
          new THREE.Vector3(0, 1.24, -0.06),
          new THREE.Vector3(0, 1.58, 0.04),
        ],
        0.105,
        0.092,
        12,
        10
      ),
      gauntMat
    );
    torsoSpine.castShadow = true;
    body.add(torsoSpine);

    // Sternum + 5 pairs of curved anatomical ribs wrapping around sunken chest (zero flat planks!)
    const sternum = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.26, 4, 8), paleMat);
    sternum.position.set(0, 1.36, 0.095);
    body.add(sternum);

    for (let i = 0; i < 5; i++) {
      const ry = 1.47 - i * 0.068;
      const rw = 0.168 - i * 0.012;
      const rib = new THREE.Mesh(new THREE.TorusGeometry(rw, 0.016, 7, 16), paleMat);
      rib.rotation.x = Math.PI / 2 + 0.14;
      rib.scale.set(1.06, 0.72, 1);
      rib.position.set(0, ry, -0.01);
      rib.castShadow = true;
      body.add(rib);

      const vertebra = new THREE.Mesh(new THREE.SphereGeometry(0.03, 7, 6), paleMat);
      vertebra.scale.set(0.85, 0.85, 1.35);
      vertebra.position.set(0, ry + 0.02, -0.145);
      body.add(vertebra);
    }

    // Clavicles
    for (const sx of [-1, 1]) {
      const clav = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.18, 4, 8), paleMat);
      clav.rotation.z = Math.PI / 2 - sx * 0.18;
      clav.position.set(sx * 0.13, 1.56, 0.05);
      body.add(clav);
    }

    // Tattered weathered loincloth pelvis
    const pelvisMesh = new THREE.Mesh(
      makeLimbLathe(
        [
          [0.18, 0.74],
          [0.175, 0.88],
          [0.145, 0.96],
          [0.0, 0.96],
        ],
        14
      ),
      pbrMat(0x4d4338, { roughness: 0.92 })
    );
    pelvisMesh.scale.set(1.02, 1, 0.76);
    body.add(pelvisMesh);

    // Gaunt sunken skull + curved crimson tear tracks + distensible U-jaw
    head.position.set(0, 1.67, 0.12);
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.142, 16, 14), paleMat);
    cranium.scale.set(0.86, 1.16, 0.96);
    cranium.position.y = 0.045;
    cranium.castShadow = true;
    head.add(cranium);

    const eyeSockets: THREE.Mesh[] = [];
    for (const ex of [-0.048, 0.048]) {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), eyeSocketMat);
      socket.scale.set(0.95, 1.1, 0.7);
      socket.position.set(ex, 0.055, 0.112);
      head.add(socket);
      eyeSockets.push(socket);

      // Sculpted cheekbone ridge
      const cheek = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.06, 4, 6), gauntMat);
      cheek.rotation.z = ex < 0 ? 0.55 : -0.55;
      cheek.position.set(ex * 1.25, 0.018, 0.105);
      head.add(cheek);

      // Wet crimson tear rivulet
      const tear = new THREE.Mesh(
        makeTaperedCurveGeo(
          [
            new THREE.Vector3(ex, 0.03, 0.125),
            new THREE.Vector3(ex * 1.05, -0.02, 0.128),
            new THREE.Vector3(ex * 0.98, -0.075, 0.115),
          ],
          0.011,
          0.004,
          7,
          6
        ),
        bloodMat
      );
      head.add(tear);
    }

    // Upper teeth row
    for (const tx of [-0.038, -0.013, 0.013, 0.038]) {
      const ut = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.036, 5), toothMat);
      ut.rotation.x = Math.PI;
      ut.position.set(tx, -0.04, 0.112);
      head.add(ut);
    }

    // U-shaped hinged mandible + gaping dark throat + bloody chin
    const jaw = new THREE.Group();
    jaw.position.set(0, -0.03, 0.04);
    const mandible = new THREE.Mesh(
      makeTaperedCurveGeo(
        [
          new THREE.Vector3(-0.075, 0.01, 0.0),
          new THREE.Vector3(-0.06, -0.1, 0.055),
          new THREE.Vector3(0, -0.12, 0.095),
          new THREE.Vector3(0.06, -0.1, 0.055),
          new THREE.Vector3(0.075, 0.01, 0.0),
        ],
        0.028,
        0.028,
        12,
        8
      ),
      paleMat
    );
    jaw.add(mandible);

    const mouthHollow = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), hollowMat);
    mouthHollow.scale.set(0.85, 1.25, 0.72);
    mouthHollow.position.set(0, -0.055, 0.042);
    jaw.add(mouthHollow);

    const bloodyChin = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), bloodMat);
    bloodyChin.scale.set(0.95, 0.75, 0.65);
    bloodyChin.position.set(0, -0.125, 0.088);
    jaw.add(bloodyChin);

    for (const tx of [-0.036, 0, 0.036]) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.042, 5), toothMat);
      tooth.position.set(tx, -0.085, 0.082);
      jaw.add(tooth);
    }
    head.add(jaw);
    body.add(head);

    // Hyper-long skeletal arms with sculpted knuckles & 5 splayed blood-stained talons
    const buildLongArm = (x: number) => {
      const sh = new THREE.Group();
      sh.position.set(x, 1.54, 0);
      jointSphere(sh, 0.066, paleMat, 0);
      const upper = new THREE.Mesh(
        makeLimbLathe(
          [
            [0.042, -0.52],
            [0.05, -0.26],
            [0.058, 0.0],
          ],
          10
        ),
        paleMat
      );
      upper.castShadow = true;
      sh.add(upper);

      const el = new THREE.Group();
      el.position.set(0, -0.52, 0);
      jointSphere(el, 0.05, paleMat, 0);
      const fore = new THREE.Mesh(
        makeLimbLathe(
          [
            [0.032, -0.54],
            [0.044, -0.25],
            [0.046, 0.0],
          ],
          10
        ),
        paleMat
      );
      fore.castShadow = true;
      el.add(fore);

      const palm = new THREE.Mesh(handGeo, bloodMat);
      palm.scale.set(0.048, 0.072, 0.036);
      palm.position.set(0, -0.585, 0.008);
      el.add(palm);

      for (const [idx, fx] of [-0.036, -0.018, 0, 0.018, 0.036].entries()) {
        const fingerLen = idx === 0 ? 0.095 : 0.135;
        const talon = new THREE.Mesh(new THREE.ConeGeometry(0.01, fingerLen, 5), bloodMat);
        talon.rotation.x = Math.PI - 0.14;
        talon.rotation.z = fx * 2.2;
        talon.position.set(fx, -0.68, 0.02);
        el.add(talon);
      }

      sh.add(el);
      body.add(sh);
      return { sh, el };
    };

    const laObj = buildLongArm(-0.25);
    const raObj = buildLongArm(0.25);
    const baseLegs = buildHumanLimbs(body, paleMat, paleMat, bloodMat, paleMat, undefined, true);
    body.remove(baseLegs.la);
    body.remove(baseLegs.ra);

    return {
      root,
      parts: {
        body,
        head,
        ll: baseLegs.ll,
        rl: baseLegs.rl,
        llLower: baseLegs.llLower,
        rlLower: baseLegs.rlLower,
        la: laObj.sh,
        ra: raObj.sh,
        laForearm: laObj.el,
        raForearm: raObj.el,
        jaw,
        eyeSockets,
      },
    };
  }

  if (roleId === 's106') {
    // SCP-106 ("The Old Man") — Glossy Tar-Corroded Necrotic Corpse, Custom Gaunt Skull, Shredded Coat & Hooked Claws
    const corrTex = getCorroded106Texture();
    const corrNrm = getCorroded106NormalMap();
    const tarMat = new THREE.MeshPhysicalMaterial({
      color: effectiveSkin ? effectiveSkin.primary : 0x161815,
      map: corrTex,
      normalMap: corrNrm,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: effectiveSkin?.roughness ?? 0.2,
      metalness: effectiveSkin?.metalness ?? 0.28,
      clearcoat: 0.86,
      clearcoatRoughness: 0.14,
    });
    const ragMat = pbrMat(effectiveSkin ? effectiveSkin.secondary : 0x22261e, {
      roughness: 0.9,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const boneMat = pbrMat(0x5c5b4f, { roughness: 0.72 });
    const eyeGlow = pbrMat(effectiveSkin ? effectiveSkin.visor : 0x66ff66, {
      roughness: 0.14,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0x44ee44,
      emissiveIntensity: 1.85,
    });

    body.rotation.x = 0.16;

    // Gaunt desiccated torso + shredded open-front ragged military greatcoat
    const torsoMesh = new THREE.Mesh(
      makeLimbLathe(
        [
          [0.18, 0.86],
          [0.19, 1.1],
          [0.245, 1.42],
          [0.16, 1.58],
          [0.0, 1.58],
        ],
        16
      ),
      tarMat
    );
    torsoMesh.scale.set(1.04, 1, 0.72);
    torsoMesh.castShadow = true;
    body.add(torsoMesh);

    const coatTat = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.32, 0.36),
          new THREE.Vector2(0.27, 0.72),
          new THREE.Vector2(0.24, 1.05),
          new THREE.Vector2(0.26, 1.46),
        ],
        14,
        Math.PI * 0.42,
        Math.PI * 1.16
      ),
      ragMat
    );
    coatTat.castShadow = true;
    body.add(coatTat);

    // Curved exposed necrotic rib arcs + glossy tar sludge drips
    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.165 - r * 0.01, 0.014, 6, 14), boneMat);
      rib.rotation.x = Math.PI / 2 + 0.15;
      rib.scale.set(1.05, 0.72, 1);
      rib.position.set(0, 1.43 - r * 0.06, 0.02);
      body.add(rib);
    }
    for (const dx of [-0.14, 0, 0.14]) {
      const drip = new THREE.Mesh(
        makeTaperedCurveGeo(
          [
            new THREE.Vector3(dx, 1.38, 0.14),
            new THREE.Vector3(dx * 1.08, 1.15, 0.16),
            new THREE.Vector3(dx * 0.95, 0.88, 0.14),
          ],
          0.022,
          0.006,
          10,
          7
        ),
        tarMat
      );
      body.add(drip);
    }

    // Bespoke desiccated necrotic skull head (deep sunken cheeks, nasal pit, exposed teeth grin & glowing green socket eyes)
    head.position.set(0, 1.67, 0.06);
    const skullMesh = new THREE.Mesh(new THREE.SphereGeometry(0.142, 16, 14), tarMat);
    skullMesh.scale.set(0.88, 1.12, 0.96);
    skullMesh.position.y = 0.04;
    skullMesh.castShadow = true;
    head.add(skullMesh);

    const jawMesh = new THREE.Mesh(
      makeLimbLathe(
        [
          [0.062, -0.1],
          [0.092, -0.04],
          [0.105, 0.01],
        ],
        12
      ),
      tarMat
    );
    jawMesh.scale.set(0.88, 1, 0.98);
    jawMesh.position.set(0, -0.015, 0.025);
    head.add(jawMesh);

    const eyeSockets: THREE.Mesh[] = [];
    for (const ex of [-0.048, 0.048]) {
      const pit = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), pbrMat(0x050605, { roughness: 0.9 }));
      pit.scale.set(1, 0.85, 0.65);
      pit.position.set(ex, 0.042, 0.118);
      head.add(pit);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), eyeGlow);
      eye.position.set(ex, 0.042, 0.128);
      head.add(eye);
      eyeSockets.push(eye);
    }

    // Creepy fixed necrotic skeletal grin
    for (const tx of [-0.042, -0.021, 0, 0.021, 0.042]) {
      const tMesh = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.026, 4), boneMat);
      tMesh.rotation.x = Math.PI;
      tMesh.position.set(tx, -0.042, 0.125);
      head.add(tMesh);
    }
    body.add(head);

    // Swirling pocket-dimension corrosion ring at feet
    const auraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.64, 28),
      pbrMat(0x0c0e0b, {
        emissive: effectiveSkin ? effectiveSkin.emissive : 0x22c55e,
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
      })
    );
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.y = 0.03;
    root.add(auraRing);

    const limbs = buildHumanLimbs(body, tarMat, ragMat, tarMat, tarMat, undefined, true);
    for (const fore of [limbs.laForearm, limbs.raForearm]) {
      for (const fx of [-0.028, 0, 0.028]) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.095, 5), tarMat);
        claw.rotation.x = Math.PI - 0.18;
        claw.position.set(fx, -0.4, 0.02);
        fore.add(claw);
      }
    }
    return { root, parts: { body, head, auraRing, eyeSockets, ...limbs } };
  }

  if (roleId === 's682') {
    // SCP-682 ("Hard-to-Destroy Reptile") — Apex Armored Crocodilian Quadruped with Sculpted Skull, Acid Veins & Osteoderm Scutes
    const scaleTex = getReptile682Texture();
    const scaleNrm = getReptile682NormalMap();
    const scaleMat = pbrMat(effectiveSkin ? effectiveSkin.primary : 0x3b4a2b, {
      roughness: effectiveSkin?.roughness ?? 0.5,
      metalness: effectiveSkin?.metalness ?? 0.16,
      map: scaleTex,
      normalMap: scaleNrm,
      normalScale: 1.0,
    });
    const underbellyMat = pbrMat(effectiveSkin ? effectiveSkin.secondary : 0x202916, {
      roughness: 0.62,
      metalness: 0.1,
      map: scaleTex,
      normalMap: scaleNrm,
      normalScale: 0.75,
    });
    const armorMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x627542, {
      roughness: 0.36,
      metalness: 0.3,
      normalMap: scaleNrm,
      normalScale: 0.85,
    });
    const toothMat = pbrMat(0xefe8d4, { roughness: 0.22, metalness: 0.08 });
    const eyeGlow = pbrMat(effectiveSkin ? effectiveSkin.visor : 0xa3e635, {
      roughness: 0.15,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0x84cc16,
      emissiveIntensity: 1.75,
    });

    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 14), scaleMat);
    torso.scale.set(1.08, 0.84, 1.58);
    torso.position.set(0, 0.84, 0.14);
    torso.castShadow = true;
    body.add(torso);

    const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.31, 16, 12), underbellyMat);
    haunch.scale.set(1.02, 0.86, 1.34);
    haunch.position.set(0, 0.78, -0.46);
    haunch.castShadow = true;
    body.add(haunch);

    // Organic glowing acid fissure veins embedded along armored flanks (curved tubes, zero boxes)
    for (const side of [-1, 1]) {
      const acidVein = new THREE.Mesh(
        makeTaperedCurveGeo(
          [
            new THREE.Vector3(side * 0.36, 0.88, 0.42),
            new THREE.Vector3(side * 0.41, 0.84, 0.12),
            new THREE.Vector3(side * 0.37, 0.82, -0.18),
            new THREE.Vector3(side * 0.28, 0.78, -0.48),
          ],
          0.022,
          0.012,
          14,
          7
        ),
        eyeGlow
      );
      body.add(acidVein);
    }

    // Layered beveled osteoderm dorsal plates & tall curved dorsal spikes
    for (let i = 0; i < 7; i++) {
      addBeveledArmorPlate(body, 0.38 - i * 0.025, 0.09, 0.15, armorMat, 0, 1.15 - i * 0.02, 0.44 - i * 0.17);
      const spY = 1.2 - i * 0.02;
      const spZ = 0.44 - i * 0.17;
      const spike = new THREE.Mesh(
        makeTaperedCurveGeo(
          [
            new THREE.Vector3(0, spY, spZ),
            new THREE.Vector3(0, spY + 0.12, spZ - 0.06),
            new THREE.Vector3(0, spY + 0.2, spZ - 0.14),
          ],
          0.052 - i * 0.003,
          0.006,
          7,
          6
        ),
        armorMat
      );
      spike.castShadow = true;
      body.add(spike);
    }

    // Heavy sculpted armored crocodilian-draconic skull + curved brow horns + tapered armored snout
    head.position.set(0, 0.9, 0.74);
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), scaleMat);
    cranium.scale.set(0.95, 0.62, 1.24);
    cranium.position.set(0, 0.08, 0.2);
    cranium.castShadow = true;
    head.add(cranium);

    const snoutMesh = new THREE.Mesh(
      makeTaperedCurveGeo(
        [
          new THREE.Vector3(0, 0.075, 0.34),
          new THREE.Vector3(0, 0.062, 0.56),
          new THREE.Vector3(0, 0.048, 0.76),
        ],
        0.165,
        0.098,
        10,
        12
      ),
      armorMat
    );
    snoutMesh.scale.set(1.12, 0.58, 1);
    snoutMesh.castShadow = true;
    head.add(snoutMesh);

    for (const hx of [-1, 1]) {
      const horn = new THREE.Mesh(
        makeTaperedCurveGeo(
          [
            new THREE.Vector3(hx * 0.14, 0.15, 0.12),
            new THREE.Vector3(hx * 0.19, 0.23, -0.02),
            new THREE.Vector3(hx * 0.22, 0.28, -0.15),
          ],
          0.042,
          0.006,
          8,
          7
        ),
        armorMat
      );
      head.add(horn);

      const ridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.14, 4, 8), armorMat);
      ridge.rotation.x = Math.PI / 2;
      ridge.position.set(hx * 0.12, 0.13, 0.42);
      head.add(ridge);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), eyeGlow);
      eye.scale.set(0.8, 0.7, 1.3);
      eye.position.set(hx * 0.145, 0.105, 0.43);
      head.add(eye);
    }

    // Sculpted hinged U-shaped crocodilian jaw with heavy conical fangs
    const jaw = new THREE.Group();
    jaw.position.set(0, -0.02, 0.12);
    const jawArch = new THREE.Mesh(
      makeTaperedCurveGeo(
        [
          new THREE.Vector3(-0.15, 0.01, 0.04),
          new THREE.Vector3(-0.11, -0.045, 0.36),
          new THREE.Vector3(0, -0.052, 0.62),
          new THREE.Vector3(0.11, -0.045, 0.36),
          new THREE.Vector3(0.15, 0.01, 0.04),
        ],
        0.052,
        0.052,
        14,
        8
      ),
      underbellyMat
    );
    jaw.add(jawArch);

    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const tz = 0.2 + t * 0.44;
      const spread = 0.12 - t * 0.045;
      for (const side of [-1, 1]) {
        const ut = new THREE.Mesh(new THREE.ConeGeometry(0.019, 0.072, 5), toothMat);
        ut.rotation.x = Math.PI;
        ut.position.set(side * spread, -0.01, tz + 0.1);
        head.add(ut);
        const lt = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.064, 5), toothMat);
        lt.position.set(side * spread * 0.9, 0.005, tz);
        jaw.add(lt);
      }
    }
    head.add(jaw);
    body.add(head);

    // Massive tapered spiked club tail
    const tail = new THREE.Group();
    tail.position.set(0, 0.76, -0.76);
    const tailMesh = new THREE.Mesh(
      makeTaperedCurveGeo(
        [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, -0.1, -0.48),
          new THREE.Vector3(0, -0.06, -1.02),
          new THREE.Vector3(0, 0.08, -1.48),
        ],
        0.165,
        0.042,
        16,
        10
      ),
      scaleMat
    );
    tailMesh.castShadow = true;
    tail.add(tailMesh);
    for (const sx of [-0.085, 0.085]) {
      const tSpike = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.19, 6), armorMat);
      tSpike.rotation.z = sx < 0 ? 1.15 : -1.15;
      tSpike.position.set(sx, 0.06, -1.36);
      tail.add(tSpike);
    }
    body.add(tail);

    const limbs = buildQuadrupedBeastLimbs(body, scaleMat, underbellyMat, toothMat, {
      hipY: 0.74,
      shY: 0.74,
      hipX: 0.31,
      shX: 0.33,
      hindZ: -0.44,
      frontZ: 0.36,
      radiusScale: 1.24,
    });

    return { root, parts: { body, head, jaw, tail, ...limbs } };
  }

  if (roleId === 's023') {
    // SCP-023 ("Black Shuck") — Spectral Charcoal Hound with Curved Ember Furnace Ribs, Lupine Skull & Billowing Fire Tail
    const furMat = pbrMat(effectiveSkin ? effectiveSkin.primary : 0x151419, {
      roughness: effectiveSkin?.roughness ?? 0.88,
      metalness: effectiveSkin?.metalness ?? 0.08,
    });
    const ashMat = pbrMat(effectiveSkin ? effectiveSkin.secondary : 0x09080c, { roughness: 0.92 });
    const emberMat = pbrMat(effectiveSkin ? effectiveSkin.visor : 0xf97316, {
      roughness: 0.16,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0xea580c,
      emissiveIntensity: 2.0,
    });
    const flameMat = pbrMat(0xfef08a, {
      roughness: 0.18,
      emissive: 0xf97316,
      emissiveIntensity: 2.2,
    });
    const fangMat = pbrMat(0xede8df, { roughness: 0.24 });

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), furMat);
    chest.scale.set(0.76, 0.94, 1.48);
    chest.position.set(0, 0.86, 0.18);
    chest.castShadow = true;
    body.add(chest);

    const waist = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 10), ashMat);
    waist.scale.set(0.74, 0.8, 1.32);
    waist.position.set(0, 0.82, -0.34);
    body.add(waist);

    // Molten fire-mane tufts along neck & spine
    for (let i = 0; i < 6; i++) {
      const ty = 1.1 - i * 0.025;
      const tz = 0.44 - i * 0.14;
      const tuft = new THREE.Mesh(
        makeTaperedCurveGeo(
          [
            new THREE.Vector3(0, ty, tz),
            new THREE.Vector3(0, ty + 0.1, tz - 0.07),
            new THREE.Vector3(0, ty + 0.17, tz - 0.15),
          ],
          0.044,
          0.005,
          6,
          6
        ),
        i < 3 ? emberMat : furMat
      );
      body.add(tuft);
    }

    // Curved glowing furnace rib arcs hugging the ribcage
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.215 - i * 0.015, 0.014, 6, 16), emberMat);
      rib.rotation.x = Math.PI / 2 + 0.16;
      rib.scale.set(0.95, 1.15, 1);
      rib.position.set(0, 0.85, 0.32 - i * 0.12);
      body.add(rib);
    }

    // Sculpted lupine skull + pointed muzzle + tall wolf ears + blazing ember eye trails
    head.position.set(0, 0.98, 0.6);
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12), furMat);
    cranium.scale.set(0.84, 0.8, 1.28);
    cranium.position.set(0, 0.065, 0.14);
    cranium.castShadow = true;
    head.add(cranium);

    const muzzle = new THREE.Mesh(
      makeTaperedCurveGeo(
        [
          new THREE.Vector3(0, 0.05, 0.24),
          new THREE.Vector3(0, 0.042, 0.4),
          new THREE.Vector3(0, 0.035, 0.54),
        ],
        0.105,
        0.048,
        8,
        10
      ),
      furMat
    );
    muzzle.scale.set(0.9, 0.78, 1);
    muzzle.castShadow = true;
    head.add(muzzle);

    const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), ashMat);
    noseTip.position.set(0, 0.048, 0.545);
    head.add(noseTip);

    for (const ex of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.21, 6), furMat);
      ear.rotation.z = ex * -0.18;
      ear.rotation.x = 0.15;
      ear.position.set(ex * 0.088, 0.22, 0.06);
      head.add(ear);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), flameMat);
      eye.position.set(ex * 0.08, 0.088, 0.31);
      head.add(eye);

      // Curved trailing ember flame wisp behind each blazing eye
      const wisp = new THREE.Mesh(
        makeTaperedCurveGeo(
          [
            new THREE.Vector3(ex * 0.08, 0.088, 0.3),
            new THREE.Vector3(ex * 0.105, 0.115, 0.18),
            new THREE.Vector3(ex * 0.115, 0.145, 0.06),
          ],
          0.016,
          0.002,
          8,
          6
        ),
        emberMat
      );
      head.add(wisp);
    }

    const jaw = new THREE.Group();
    jaw.position.set(0, -0.015, 0.1);
    const jawArch = new THREE.Mesh(
      makeTaperedCurveGeo(
        [
          new THREE.Vector3(-0.08, 0.01, 0.02),
          new THREE.Vector3(-0.055, -0.035, 0.22),
          new THREE.Vector3(0, -0.04, 0.4),
          new THREE.Vector3(0.055, -0.035, 0.22),
          new THREE.Vector3(0.08, 0.01, 0.02),
        ],
        0.028,
        0.028,
        12,
        8
      ),
      ashMat
    );
    jaw.add(jawArch);
    for (const fx of [-0.045, 0.045]) {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.06, 5), fangMat);
      fang.position.set(fx, 0.002, 0.34);
      jaw.add(fang);
    }
    head.add(jaw);
    body.add(head);

    // S-curved billowing spectral ember tail
    const tail = new THREE.Group();
    tail.position.set(0, 0.86, -0.58);
    const tailMesh = new THREE.Mesh(
      makeTaperedCurveGeo(
        [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, 0.06, -0.26),
          new THREE.Vector3(0, 0.18, -0.52),
          new THREE.Vector3(0, 0.28, -0.74),
        ],
        0.072,
        0.018,
        12,
        8
      ),
      furMat
    );
    const tailTip = new THREE.Mesh(
      makeTaperedCurveGeo(
        [
          new THREE.Vector3(0, 0.24, -0.66),
          new THREE.Vector3(0, 0.34, -0.84),
        ],
        0.032,
        0.004,
        6,
        6
      ),
      emberMat
    );
    tail.add(tailMesh, tailTip);
    body.add(tail);

    const limbs = buildQuadrupedBeastLimbs(body, furMat, ashMat, emberMat, {
      hipY: 0.78,
      shY: 0.78,
      hipX: 0.18,
      shX: 0.2,
      hindZ: -0.36,
      frontZ: 0.34,
      radiusScale: 0.84,
    });

    return { root, parts: { body, head, jaw, tail, ...limbs } };
  }

  if (roleId === 's035') {
    // SCP-035 ("Possessive Mask") — Sculpted Porcelain Tragedy Mask (UV-Painted, Zero Floating Boxes), Open Cultist Coat & Writhing Tentacles
    const hostMat = pbrMat(effectiveSkin ? effectiveSkin.primary : 0x26141a, {
      roughness: effectiveSkin?.roughness ?? 0.6,
      metalness: effectiveSkin?.metalness ?? 0.1,
      side: THREE.DoubleSide,
    });
    const trimMat = pbrMat(0xc49530, { roughness: 0.28, metalness: 0.82 });
    const tarMat = new THREE.MeshPhysicalMaterial({
      color: effectiveSkin ? effectiveSkin.secondary : 0x0b090d,
      roughness: 0.14,
      metalness: 0.28,
      clearcoat: 0.92,
      clearcoatRoughness: 0.1,
    });
    const maskMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0xffffff, {
      roughness: 0.16,
      metalness: 0.05,
      map: getMask035FaceTexture(),
    });
    const porcelainBackMat = pbrMat(0xebe4d5, {
      roughness: 0.2,
      map: getPorcelain035Texture(),
    });
    const eyeGlow = pbrMat(effectiveSkin ? effectiveSkin.visor : 0xe11d48, {
      roughness: 0.18,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0xbe123c,
      emissiveIntensity: 1.35,
    });

    // Tailored upper velvet tunic + open-front flared cultist trench-coat tails (so walking legs move cleanly!)
    const upperTunic = new THREE.Mesh(
      makeLimbLathe(
        [
          [0.0, 0.86],
          [0.23, 0.86],
          [0.21, 1.06],
          [0.255, 1.38],
          [0.16, 1.56],
          [0.0, 1.56],
        ],
        18
      ),
      hostMat
    );
    upperTunic.castShadow = true;
    body.add(upperTunic);

    const coatTail = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.36, 0.14),
          new THREE.Vector2(0.31, 0.52),
          new THREE.Vector2(0.24, 0.92),
          new THREE.Vector2(0.255, 1.34),
        ],
        18,
        Math.PI * 0.42,
        Math.PI * 1.16
      ),
      hostMat
    );
    coatTail.castShadow = true;
    body.add(coatTail);

    // Gold theatrical collar ring & glossy dripping black ichor veins down chest
    const goldCollar = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.02, 8, 20), trimMat);
    goldCollar.rotation.x = Math.PI / 2;
    goldCollar.position.set(0, 1.54, 0.01);
    body.add(goldCollar);

    for (const [dx, dropLen] of [
      [-0.08, 0.34],
      [0, 0.44],
      [0.085, 0.3],
    ] as [number, number][]) {
      const drip = new THREE.Mesh(
        makeTaperedCurveGeo(
          [
            new THREE.Vector3(dx, 1.52, 0.14),
            new THREE.Vector3(dx * 1.15, 1.52 - dropLen * 0.5, 0.185),
            new THREE.Vector3(dx * 0.9, 1.52 - dropLen, 0.165),
          ],
          0.022,
          0.005,
          10,
          7
        ),
        tarMat
      );
      body.add(drip);
    }

    // Writhing glossy tar tentacles sprouting behind shoulders
    const tendrils = new THREE.Group();
    tendrils.position.set(0, 1.42, -0.12);
    for (const [tx, ty] of [
      [-0.18, 0.18],
      [0.18, 0.18],
      [-0.24, -0.05],
      [0.24, -0.05],
    ] as [number, number][]) {
      const tMesh = new THREE.Mesh(
        makeTaperedCurveGeo(
          [
            new THREE.Vector3(tx * 0.35, ty * 0.25, 0),
            new THREE.Vector3(tx * 1.25, ty + 0.12, -0.18),
            new THREE.Vector3(tx * 1.9, ty + 0.28, -0.02),
          ],
          0.032,
          0.007,
          12,
          7
        ),
        tarMat
      );
      tendrils.add(tMesh);
    }
    body.add(tendrils);

    // Tar-slicked host skull + contoured porcelain tragedy mask shell (UV-mapped face!)
    head.position.set(0, 1.72, 0.02);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), tarMat);
    skull.scale.set(0.92, 1.08, 0.96);
    head.add(skull);

    const maskPts = [
      new THREE.Vector2(0.088, -0.118),
      new THREE.Vector2(0.132, -0.05),
      new THREE.Vector2(0.156, 0.025),
      new THREE.Vector2(0.148, 0.095),
      new THREE.Vector2(0.108, 0.15),
    ];
    const maskPlate = new THREE.Mesh(
      new THREE.LatheGeometry(maskPts, 24, -Math.PI * 0.36, Math.PI * 0.72),
      maskMat
    );
    maskPlate.position.set(0, 0.0, 0.018);
    maskPlate.castShadow = true;
    head.add(maskPlate);

    // Subtle sculpted porcelain nose bridge & crimson glints recessed inside the eye sockets
    const noseBridge = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.052, 6), porcelainBackMat);
    noseBridge.rotation.x = Math.PI * 0.42;
    noseBridge.position.set(0, 0.012, 0.175);
    head.add(noseBridge);

    const eyeSockets: THREE.Mesh[] = [];
    for (const ex of [-0.048, 0.048]) {
      const gleam = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), eyeGlow);
      gleam.position.set(ex, 0.038, 0.168);
      head.add(gleam);
      eyeSockets.push(gleam);
    }
    body.add(head);

    const limbs = buildHumanLimbs(body, hostMat, pbrMat(0x110c10, { roughness: 0.78 }), tarMat, tarMat);
    return { root, parts: { body, head, tendrils, eyeSockets, ...limbs } };
  }

  if (roleId === 's008') {
    // SCP-008 ("Zombie Plague") — Bio-Infected Mutant in Torn Hazmat Suit with Cracked Air-Tank, Severed Hose & Shattered Polycarbonate Visor
    const bioTex = getBio008Texture();
    const suitMat = pbrMat(effectiveSkin ? effectiveSkin.primary : 0x4b5835, {
      roughness: effectiveSkin?.roughness ?? 0.76,
      metalness: effectiveSkin?.metalness ?? 0.06,
      map: bioTex,
    });
    const fleshMat = pbrMat(effectiveSkin ? effectiveSkin.secondary : 0x67725e, {
      roughness: 0.68,
      metalness: 0.04,
    });
    const pustuleGlow = pbrMat(effectiveSkin ? effectiveSkin.visor : 0x4ade80, {
      roughness: 0.16,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0x22c55e,
      emissiveIntensity: 1.65,
    });
    const bloodMat = pbrMat(0x7f1d1d, { roughness: 0.36 });
    const boneMat = pbrMat(0xe5decb, { roughness: 0.32 });
    const tankMat = pbrMat(0xc28e26, { roughness: 0.42, metalness: 0.65 });
    const visorMat = glassMat(0xa7f3d0, isSoft, { opacity: 0.48, emissive: 0x166534, emissiveIntensity: 0.35 });

    body.rotation.x = 0.14;
    const torsoMesh = new THREE.Mesh(
      makeLimbLathe(
        [
          [0.185, 0.88],
          [0.195, 1.12],
          [0.25, 1.42],
          [0.17, 1.58],
          [0.0, 1.58],
        ],
        16
      ),
      suitMat
    );
    torsoMesh.scale.set(1.04, 1, 0.76);
    torsoMesh.castShadow = true;
    body.add(torsoMesh);

    // Torn chest wound revealing curved bloody anatomical ribs & glowing plague pustule clusters
    const wound = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), bloodMat);
    wound.scale.set(0.92, 1.18, 0.42);
    wound.position.set(0.03, 1.32, 0.155);
    body.add(wound);

    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.145 - r * 0.01, 0.013, 6, 12, Math.PI * 0.72), boneMat);
      rib.rotation.x = Math.PI / 2;
      rib.rotation.z = -Math.PI * 0.86;
      rib.position.set(0.03, 1.39 - r * 0.055, 0.06);
      body.add(rib);
    }

    for (const [px, py, pz, r] of [
      [-0.14, 1.44, 0.14, 0.048],
      [-0.1, 1.48, 0.13, 0.032],
      [0.17, 1.24, 0.13, 0.045],
      [-0.08, 1.38, -0.15, 0.05],
      [0.11, 1.45, -0.14, 0.038],
    ] as [number, number, number, number][]) {
      const pustule = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), pustuleGlow);
      pustule.position.set(px, py, pz);
      body.add(pustule);
    }

    // Cracked biohazard air-tank backpack + severed dangling oxygen hose
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.28, 6, 12), tankMat);
    tank.position.set(-0.04, 1.28, -0.22);
    tank.castShadow = true;
    body.add(tank);

    const hose = new THREE.Mesh(
      makeTaperedCurveGeo(
        [
          new THREE.Vector3(-0.04, 1.48, -0.22),
          new THREE.Vector3(-0.18, 1.56, -0.12),
          new THREE.Vector3(-0.22, 1.35, 0.08),
          new THREE.Vector3(-0.19, 1.12, 0.16),
        ],
        0.022,
        0.018,
        14,
        8
      ),
      pbrMat(0x1f2421, { roughness: 0.65 })
    );
    body.add(hose);

    // Infected rotted skull + torn hazmat hood + askew shattered polycarbonate visor + glowing green eyes
    head.position.set(0, 1.69, 0.05);
    buildHumanHead(head, fleshMat, fleshMat, { showEyes: false, showHair: false });
    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.166, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      suitMat
    );
    hood.position.set(0, 0.038, -0.012);
    head.add(hood);

    const crackedVisor = new THREE.Mesh(
      new THREE.SphereGeometry(0.158, 14, 10, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.18, Math.PI * 0.42),
      visorMat
    );
    crackedVisor.rotation.y = Math.PI / 2;
    crackedVisor.rotation.z = -0.18;
    crackedVisor.position.set(0, 0.02, 0.012);
    head.add(crackedVisor);

    const respirator = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.048, 0.065, 10),
      pbrMat(0x1f2421, { roughness: 0.6 })
    );
    respirator.rotation.x = Math.PI / 2;
    respirator.rotation.z = 0.22;
    respirator.position.set(-0.03, -0.05, 0.145);
    head.add(respirator);

    const eyeSockets: THREE.Mesh[] = [];
    for (const ex of [-0.048, 0.048]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), pustuleGlow);
      eye.position.set(ex, 0.034, 0.132);
      head.add(eye);
      eyeSockets.push(eye);
    }
    body.add(head);

    const limbs = buildHumanLimbs(body, suitMat, suitMat, fleshMat, suitMat);
    // Asymmetric mutated bone claws bursting out of right forearm
    for (const cx of [-0.028, 0, 0.028]) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.115, 6), boneMat);
      spike.rotation.x = Math.PI - 0.12;
      spike.position.set(cx, -0.4, 0.02);
      limbs.raForearm.add(spike);
    }
    return { root, parts: { body, head, eyeSockets, ...limbs } };
  }

  if (roleId === 's055') {
    // SCP-055 ("Unknown / Anti-Memetic") — Pure Eldritch Faceted Obsidian Core, Levitating Prism Arms & Tattered Void Ribbons (NO Human Boots!)
    const obsTex = getObsidian055Texture();
    const obsNrm = getObsidian055NormalMap();
    const voidMat = pbrMat(effectiveSkin ? effectiveSkin.primary : 0x161124, {
      roughness: effectiveSkin?.roughness ?? 0.24,
      metalness: effectiveSkin?.metalness ?? 0.65,
      map: obsTex,
      normalMap: obsNrm,
      normalScale: 0.9,
      flatShading: true,
    });
    const edgeMat = pbrMat(effectiveSkin ? effectiveSkin.secondary : 0x0b0814, {
      roughness: 0.34,
      metalness: 0.72,
      flatShading: true,
    });
    const violetGlow = pbrMat(effectiveSkin ? effectiveSkin.visor : 0xa855f7, {
      roughness: 0.12,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0x9333ea,
      emissiveIntensity: 1.9,
    });
    const wireMat = new THREE.MeshBasicMaterial({
      color: effectiveSkin ? effectiveSkin.visor : 0xc084fc,
      wireframe: true,
      transparent: true,
      opacity: 0.58,
    });

    // Multi-layered levitating obsidian polyhedral chest + glowing paradox core
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), voidMat);
    core.scale.set(0.95, 1.38, 0.76);
    core.position.set(0, 1.28, 0);
    core.castShadow = true;
    body.add(core);

    const innerPrism = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), edgeMat);
    innerPrism.scale.set(1.12, 0.96, 0.92);
    innerPrism.position.set(0, 1.28, 0);
    body.add(innerPrism);

    const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), violetGlow);
    heart.position.set(0, 1.32, 0.16);
    body.add(heart);

    // Angular anti-memetic polyhedral head + violet sensor slit + levitating crown shards
    head.position.set(0, 1.76, 0);
    const polyHead = new THREE.Mesh(new THREE.OctahedronGeometry(0.185, 0), voidMat);
    polyHead.scale.set(0.92, 1.18, 0.96);
    polyHead.castShadow = true;
    head.add(polyHead);

    const sensorBand = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.015, 4, 8), violetGlow);
    sensorBand.rotation.x = Math.PI / 2;
    sensorBand.position.set(0, 0.03, 0.01);
    head.add(sensorBand);

    for (let c = 0; c < 4; c++) {
      const ang = (c / 4) * Math.PI * 2 + Math.PI / 4;
      const crownShard = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), violetGlow);
      crownShard.scale.set(0.65, 1.65, 0.65);
      crownShard.position.set(Math.cos(ang) * 0.14, 0.21, Math.sin(ang) * 0.14);
      head.add(crownShard);
    }

    const orbitGroup = new THREE.Group();
    orbitGroup.position.set(0, 1.46, 0);
    const wireCage = new THREE.Mesh(new THREE.IcosahedronGeometry(0.46, 0), wireMat);
    orbitGroup.add(wireCage);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), violetGlow);
      shard.scale.set(0.75, 1.45, 0.75);
      shard.position.set(Math.cos(ang) * 0.44, ((i % 3) - 1) * 0.18, Math.sin(ang) * 0.44);
      orbitGroup.add(shard);
    }
    body.add(orbitGroup);
    body.add(head);

    const auraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.38, 0.54, 6),
      pbrMat(0x581c87, {
        emissive: effectiveSkin ? effectiveSkin.emissive : 0xa855f7,
        emissiveIntensity: 1.35,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      })
    );
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.y = 0.04;
    root.add(auraRing);

    // Floating tattered obsidian-violet void cloak shards (NO human boots or legs!)
    const mkVoidTail = (x: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.94, 0);
      const upperShard = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.46, 5), voidMat);
      upperShard.rotation.x = Math.PI;
      upperShard.position.y = -0.22;
      pivot.add(upperShard);

      const lower = new THREE.Group();
      lower.position.set(0, -0.44, 0);
      const tipShard = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), violetGlow);
      tipShard.scale.set(0.7, 2.2, 0.7);
      tipShard.position.y = -0.14;
      lower.add(tipShard);
      pivot.add(lower);
      body.add(pivot);
      return { pivot, lower };
    };

    // Detached levitating crystal blade-gauntlets
    const mkCrystalArm = (x: number) => {
      const sh = new THREE.Group();
      sh.position.set(x, 1.48, 0);
      const pauldron = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), voidMat);
      pauldron.scale.set(0.9, 1.35, 0.9);
      sh.add(pauldron);

      const upperBlade = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), edgeMat);
      upperBlade.scale.set(0.75, 2.1, 0.75);
      upperBlade.position.y = -0.18;
      sh.add(upperBlade);

      const el = new THREE.Group();
      el.position.set(0, -0.34, 0);
      const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), violetGlow);
      el.add(node);

      const gauntlet = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.42, 4), voidMat);
      gauntlet.rotation.x = Math.PI;
      gauntlet.position.y = -0.22;
      el.add(gauntlet);

      const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.16, 4), violetGlow);
      bladeTip.rotation.x = Math.PI;
      bladeTip.position.y = -0.46;
      el.add(bladeTip);

      sh.add(el);
      body.add(sh);
      return { sh, el };
    };

    const llTail = mkVoidTail(-0.14);
    const rlTail = mkVoidTail(0.14);
    const laArm = mkCrystalArm(-0.34);
    const raArm = mkCrystalArm(0.34);

    return {
      root,
      parts: {
        body,
        head,
        orbitGroup,
        auraRing,
        ll: llTail.pivot,
        rl: rlTail.pivot,
        llLower: llTail.lower,
        rlLower: rlTail.lower,
        la: laArm.sh,
        ra: raArm.sh,
        laForearm: laArm.el,
        raForearm: raArm.el,
      },
    };
  }

  if (roleId === 's457') {
    // SCP-457: The Burning Man — charred ember core, glowing molten veins & flame crown
    const charMat = pbrMat(0x211410, { roughness: 0.9, metalness: 0.12 });
    const emberMat = pbrMat(0xff6b00, {
      roughness: 0.2,
      emissive: 0xff4500,
      emissiveIntensity: 2.8,
    });
    const whiteHotMat = pbrMat(0xffe066, {
      roughness: 0.1,
      emissive: 0xffae00,
      emissiveIntensity: 3.2,
    });

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.62, 12), charMat);
    torso.position.set(0, 1.28, 0);
    body.add(torso);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 1), emberMat);
    core.scale.set(1.1, 1.35, 0.72);
    core.position.set(0, 1.32, 0.04);
    body.add(core);
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.2 - i * 0.015, 0.018, 6, 12), emberMat);
      rib.rotation.x = Math.PI / 2;
      rib.position.set(0, 1.46 - i * 0.1, 0.02);
      body.add(rib);
    }

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.175, 14, 12), charMat);
    skull.scale.set(0.95, 1.12, 0.98);
    skull.position.set(0, 0.05, 0);
    head.add(skull);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), whiteHotMat);
      eye.position.set(side * 0.058, 0.07, 0.155);
      head.add(eye);
    }
    // Blazing flame crown spikes
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.055, 0.24 + (i % 2) * 0.1, 7),
        i % 2 === 0 ? whiteHotMat : emberMat
      );
      flame.position.set(Math.cos(a) * 0.11, 0.23, Math.sin(a) * 0.11);
      flame.rotation.set(Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2);
      head.add(flame);
    }
    head.position.set(0, 1.72, 0.02);
    body.add(head);

    const auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.022, 8, 24),
      emberMat
    );
    auraRing.rotation.x = Math.PI / 2;
    auraRing.position.y = 0.06;
    body.add(auraRing);

    const mkEmberLeg = (x: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.94, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.082, 0.44, 10), charMat);
      thigh.position.y = -0.22;
      pivot.add(thigh);
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 8), emberMat);
      knee.position.y = -0.44;
      pivot.add(knee);
      const lower = new THREE.Group();
      lower.position.y = -0.44;
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.062, 0.44, 10), charMat);
      shin.position.y = -0.22;
      lower.add(shin);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.22), emberMat);
      foot.position.set(0, -0.46, 0.05);
      lower.add(foot);
      pivot.add(lower);
      body.add(pivot);
      return { pivot, lower };
    };
    const mkEmberArm = (x: number) => {
      const sh = new THREE.Group();
      sh.position.set(x, 1.5, 0);
      const paul = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), emberMat);
      sh.add(paul);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.064, 0.34, 10), charMat);
      upper.position.y = -0.17;
      sh.add(upper);
      const el = new THREE.Group();
      el.position.y = -0.34;
      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.052, 0.32, 10), charMat);
      fore.position.y = -0.16;
      el.add(fore);
      const fist = new THREE.Mesh(new THREE.OctahedronGeometry(0.078, 1), whiteHotMat);
      fist.position.y = -0.35;
      el.add(fist);
      sh.add(el);
      body.add(sh);
      return { sh, el };
    };
    const ll = mkEmberLeg(-0.13);
    const rl = mkEmberLeg(0.13);
    const la = mkEmberArm(-0.32);
    const ra = mkEmberArm(0.32);

    return {
      root,
      parts: {
        body,
        head,
        auraRing,
        ll: ll.pivot,
        rl: rl.pivot,
        llLower: ll.lower,
        rlLower: rl.lower,
        la: la.sh,
        ra: ra.sh,
        laForearm: la.el,
        raForearm: ra.el,
      },
    };
  }

  // =========================
  // 2. HUMAN ROLES
  // =========================
  const skinColor = SKIN_TONES[Math.floor((seed * 17) % SKIN_TONES.length)];
  const hairColor = HAIR_TONES[Math.floor((seed * 31) % HAIR_TONES.length)];
  const skinMat = pbrMat(skinColor, { roughness: 0.68, metalness: 0.02 });
  const hairMat = pbrMat(hairColor, { roughness: 0.85, metalness: 0.02 });

  const upperColorHex = '#' + c1.toString(16).padStart(6, '0');
  const suitKey = `${roleId}_${effectiveSkin?.id ?? 'def'}_${upperColorHex}`;
  let suitUpperMat = suitMatCache.get(suitKey);
  if (!suitUpperMat) {
    const weaveTex = getTacticalWeaveTexture(upperColorHex, '#181b1f');
    const isClothRole = roleId === 'sci' || roleId === 'medic';
    suitUpperMat = pbrMat(c1, {
      roughness: effectiveSkin?.roughness ?? (isClothRole ? 0.72 : 0.78),
      metalness: effectiveSkin?.metalness ?? 0.05,
      map: isClothRole && !effectiveSkin ? undefined : weaveTex,
    });
    suitMatCache.set(suitKey, suitUpperMat);
  }
  const suitPantsMat = pbrMat(c2, {
    roughness: effectiveSkin?.roughness ?? 0.82,
    metalness: effectiveSkin ? (effectiveSkin.metalness ?? 0.04) * 0.5 : 0.04,
  });
  const isTacticalRole = [
    'guard',
    'medic',
    'mtf',
    'mtf_e11',
    'mtf_b7',
    'mtf_a1',
    'mtf_z9',
    'mtf_e10',
    'mtf_t90',
    'mtf_i10',
    'mtf_k10',
    'mtf_x8',
    'mtf_s9',
    'chaos',
    'chaos_heavy',
    'chaos_sniper',
    'chaos_engineer',
    'chaos_medic',
    'chaos_pyro',
    'chaos_exec',
    'mtf_o1',
    'mtf_nu7h',
    'engineer',
    'd_veteran',
  ].includes(roleId);
  const gloveMat = isTacticalRole
    ? pbrMat(
        roleId === 'medic' && !effectiveSkin
          ? 0x0d9488
          : roleId === 'chaos_medic' && !effectiveSkin
            ? 0x15803d
            : roleId === 'mtf_b7' && !effectiveSkin
              ? 0x1e293b
              : 0x16191e,
        { roughness: 0.52, metalness: 0.16 }
      )
    : skinMat;
  const bootMat =
    roleId === 'd' && !effectiveSkin
      ? pbrMat(0xd9dad8, { roughness: 0.65, metalness: 0.05 })
      : pbrMat(0x15171a, { roughness: 0.52, metalness: 0.2 });

  // Segmented anatomical 4-part torso (ribcage, upper abs, lower waist, pelvis) matching reference silhouette
  const slimFrame =
    Math.floor(seed * 100) % 3 === 1 &&
    !['chaos_heavy', 'chaos_pyro', 'mtf_b7', 'mtf_a1', 'mtf_t90', 'mtf_x8'].includes(roleId);
  const torsoW = slimFrame ? 0.9 : 1.05;

  // 1. Broad Ribcage / Chest
  const chest = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 14, 12),
    suitUpperMat
  );
  chest.scale.set(1.06 * torsoW, 0.88, 0.72);
  chest.position.set(0, 1.4, 0.01);
  chest.castShadow = true;
  chest.receiveShadow = true;
  body.add(chest);

  // Sculpted pectoral contour
  const pecs = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), suitUpperMat);
  pecs.scale.set(1.08 * torsoW, 0.62, 0.62);
  pecs.position.set(0, 1.4, 0.065);
  body.add(pecs);

  // 2. Upper Abdomen Segment
  const upperAbs = new THREE.Mesh(new THREE.SphereGeometry(0.185, 12, 10), suitUpperMat);
  upperAbs.scale.set(0.98 * torsoW, 0.56, 0.74);
  upperAbs.position.set(0, 1.19, 0.005);
  upperAbs.castShadow = true;
  body.add(upperAbs);

  // 3. Lower Abdomen / Waist Segment
  const lowerAbs = new THREE.Mesh(new THREE.SphereGeometry(0.174, 12, 10), suitUpperMat);
  lowerAbs.scale.set(0.96 * torsoW, 0.52, 0.72);
  lowerAbs.position.set(0, 1.05, 0);
  lowerAbs.castShadow = true;
  body.add(lowerAbs);

  // 4. Sculpted Pelvis / Hip Basin
  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185, 0.14, 0.21, 14),
    suitPantsMat
  );
  pelvis.scale.set((slimFrame ? 1.06 : 1.08), 1, 0.78);
  pelvis.position.set(0, 0.89, 0);
  pelvis.castShadow = true;
  body.add(pelvis);

  const beltMat = pbrMat(0x1d1e21, { roughness: 0.45, metalness: 0.35 });
  addBox(body, 0.42 * torsoW, 0.068, 0.29, beltMat, 0, 0.94, 0);
  addBox(body, 0.075, 0.06, 0.03, pbrMat(0x888e96, { metalness: 0.85, roughness: 0.25 }), 0, 0.94, 0.155); // Buckle

  // Neck
  limbSegment(body, 0.064, 0.074, 0.15, skinMat, 1.62);

  // Head
  head.position.set(0, 1.75, 0);
  body.add(head);

  const kneePadMat = isTacticalRole
    ? pbrMat(effectiveSkin ? effectiveSkin.armor : 0x1a1e24, { roughness: 0.48, metalness: 0.25 })
    : undefined;
  const vestW = slimFrame ? 0.9 : 1.0;
  const limbs = buildHumanLimbs(
    body,
    suitUpperMat,
    suitPantsMat,
    gloveMat,
    bootMat,
    kneePadMat,
    slimFrame
  );

  // Role-specific equipment & headgear
  if (roleId === 'd') {
    buildHumanHead(head, skinMat, hairMat, { showEyes: true, showHair: true, hairStyle: Math.floor(seed * 10) });
    // White prisoner ID tag & orange collar
    addBox(body, 0.16, 0.09, 0.02, pbrMat(0xf4f4f0, { roughness: 0.6 }), 0.11, 1.42, 0.168);
    addBox(body, 0.12, 0.03, 0.024, pbrMat(0x222222, { roughness: 0.7 }), 0.11, 1.42, 0.172);
    addBox(body, 0.24, 0.05, 0.19, pbrMat(0xee8532, { roughness: 0.8 }), 0, 1.59, 0);
  } else if (roleId === 'sci') {
    const glassesLens = glassMat(0xaad4ee, isSoft, { opacity: 0.45 });
    buildHumanHead(head, skinMat, hairMat, {
      showEyes: true,
      showHair: true,
      glassesMat: glassesLens,
      hairStyle: Math.floor(seed * 10),
    });
    // White lab coat panels + collar + tie + security badge
    const coatMat = pbrMat(0xf2f4f6, { roughness: 0.72, metalness: 0.02 });
    addBox(body, 0.52, 0.56, 0.34, coatMat, 0, 1.0, -0.01);
    addBox(body, 0.14, 0.38, 0.04, coatMat, -0.15, 1.38, 0.155);
    addBox(body, 0.14, 0.38, 0.04, coatMat, 0.15, 1.38, 0.155);
    // Blue dress shirt + dark tie inside coat opening
    addBox(body, 0.14, 0.36, 0.02, pbrMat(0x52749e, { roughness: 0.7 }), 0, 1.39, 0.15);
    addBox(body, 0.045, 0.28, 0.026, pbrMat(0x243142, { roughness: 0.5 }), 0, 1.37, 0.158);
    // Security ID lanyard card
    addBox(body, 0.075, 0.105, 0.018, pbrMat(0x2d78e0, { roughness: 0.4 }), 0.14, 1.35, 0.178);
  } else if (roleId === 'medic') {
    const vestMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x0f766e, {
      roughness: effectiveSkin?.roughness ?? 0.56,
      metalness: effectiveSkin?.metalness ?? 0.15,
    });
    const capMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x115e59, { roughness: 0.62, metalness: 0.1 });
    const whiteMat = pbrMat(0xf4f7f9, { roughness: 0.68, metalness: 0.02 });
    const crossRed = pbrMat(0xe11d48, { roughness: 0.42, metalness: 0.05 });
    const bioGlow = pbrMat(effectiveSkin ? effectiveSkin.visor : 0x10b981, {
      roughness: 0.2,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0x059669,
      emissiveIntensity: 1.0,
    });

    buildHumanHead(head, skinMat, hairMat, { showEyes: true, showHair: false });
    // Medical Helmet / Cap with red cross emblem & teal visor
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.168, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      capMat
    );
    helmet.position.set(0, 0.045, 0);
    helmet.castShadow = true;
    head.add(helmet);
    addBox(head, 0.11, 0.09, 0.02, whiteMat, 0, 0.11, 0.15);
    addBox(head, 0.065, 0.02, 0.026, crossRed, 0, 0.11, 0.154);
    addBox(head, 0.02, 0.065, 0.026, crossRed, 0, 0.11, 0.154);
    addBox(
      head,
      0.24,
      0.065,
      0.015,
      glassMat(effectiveSkin ? effectiveSkin.visor : 0x2dd4bf, isSoft, { opacity: 0.55 }),
      0,
      0.035,
      0.168
    );

    // White clinical coat tails + teal tactical paramedic vest + red medical cross
    addBox(body, 0.48 * vestW, 0.44, 0.32, whiteMat, 0, 1.02, -0.01);
    addBeveledArmorPlate(body, 0.46 * vestW, 0.41, 0.34, vestMat, 0, 1.33, 0.01);
    addBox(body, 0.14, 0.14, 0.022, whiteMat, -0.1 * vestW, 1.35, 0.195);
    addBox(body, 0.095, 0.026, 0.028, crossRed, -0.1 * vestW, 1.35, 0.199);
    addBox(body, 0.026, 0.095, 0.028, crossRed, -0.1 * vestW, 1.35, 0.199);
    // Shoulder cross patch mounted on right deltoid
    const patchX = slimFrame ? 0.088 : 0.1;
    addBox(limbs.ra, 0.024, 0.08, 0.08, whiteMat, patchX, -0.01, 0);
    addBox(limbs.ra, 0.028, 0.055, 0.02, crossRed, patchX, -0.01, 0);
    addBox(limbs.ra, 0.028, 0.02, 0.055, crossRed, patchX, -0.01, 0);

    // Medical trauma backpack with defibrillator handles + glowing bio canister
    addBox(body, 0.36, 0.44, 0.19, vestMat, 0, 1.3, -0.25);
    addBox(body, 0.18, 0.18, 0.03, whiteMat, 0, 1.34, -0.35);
    addBox(body, 0.11, 0.03, 0.034, crossRed, 0, 1.34, -0.354);
    addBox(body, 0.03, 0.11, 0.034, crossRed, 0, 1.34, -0.354);
    const medCan = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.24, 10), bioGlow);
    medCan.position.set(0.19, 1.34, -0.26);
    body.add(medCan);
  } else if (roleId === 'mtf') {
    const armorMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x212934, {
      roughness: effectiveSkin?.roughness ?? 0.52,
      metalness: effectiveSkin?.metalness ?? 0.22,
    });
    const pouchMat = pbrMat(effectiveSkin ? effectiveSkin.secondary : 0x2b362b, {
      roughness: 0.78,
      metalness: 0.06,
    });
    const darkMetal = pbrMat(0x14171c, { roughness: 0.4, metalness: 0.65 });
    const visorGlass = glassMat(effectiveSkin ? effectiveSkin.visor : 0x2cd4ff, isSoft, {
      opacity: 0.8,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0x1694c4,
      emissiveIntensity: 0.75,
    });

    const balaclava = pbrMat(0x15181d, { roughness: 0.85, metalness: 0.04 });
    buildHumanHead(head, skinMat, hairMat, {
      showEyes: false,
      showHair: false,
      balaclavaMat: balaclava,
    });

    // FAST Tactical Helmet + NVG Mount + Glowing Cyan Visor + Headset
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      armorMat
    );
    helmet.position.set(0, 0.045, -0.005);
    helmet.castShadow = true;
    head.add(helmet);
    addBox(head, 0.07, 0.055, 0.04, darkMetal, 0, 0.12, 0.165); // NVG shroud
    addBox(head, 0.26, 0.075, 0.04, visorGlass, 0, 0.04, 0.165); // Panoramic visor
    // Comms earcups + boom mic
    addBox(head, 0.045, 0.095, 0.08, darkMetal, -0.17, 0.015, 0);
    addBox(head, 0.045, 0.095, 0.08, darkMetal, 0.17, 0.015, 0);
    addBox(head, 0.012, 0.012, 0.13, darkMetal, -0.15, -0.04, 0.08, 0, 0.35);

    // Modular JPC Plate Carrier + 3 Rifle Mag Pouches + Contoured Shoulder Pauldrons + Hydration Pack
    addBeveledArmorPlate(body, 0.47 * vestW, 0.44, 0.35, armorMat, 0, 1.31, 0.01);
    for (const px of [-0.13 * vestW, 0, 0.13 * vestW]) {
      addBox(body, 0.105, 0.18, 0.08, pouchMat, px, 1.19, 0.205);
    }
    // Articulated deltoid pauldrons & patch
    for (const arm of [limbs.la, limbs.ra]) {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.115 * (slimFrame ? 0.9 : 1), 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
        armorMat
      );
      cap.position.y = 0.01;
      arm.add(cap);
    }
    addBox(
      limbs.ra,
      0.025,
      0.08,
      0.08,
      pbrMat(effectiveSkin ? effectiveSkin.visor : 0x2899e0, { roughness: 0.4 }),
      slimFrame ? 0.096 : 0.11,
      0,
      0
    );
    addBox(body, 0.35 * vestW, 0.43, 0.15, pouchMat, 0, 1.31, -0.23); // Hydration pack
  } else if (roleId === 'mtf_e11') {
    // MTF Epsilon-11 (Nine-Tailed Fox) — Quad-NVG GPNVG-18 + Cobalt JPC + Comms Antenna
    const armorMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x1e3a8a, {
      roughness: effectiveSkin?.roughness ?? 0.46,
      metalness: effectiveSkin?.metalness ?? 0.28,
    });
    const pouchMat = pbrMat(effectiveSkin ? effectiveSkin.secondary : 0x172554, {
      roughness: 0.72,
      metalness: 0.08,
    });
    const darkMetal = pbrMat(0x11151d, { roughness: 0.35, metalness: 0.72 });
    const nvgGlow = pbrMat(effectiveSkin ? effectiveSkin.visor : 0x38bdf8, {
      roughness: 0.15,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0x0ea5e9,
      emissiveIntensity: 1.45,
    });

    const balaclava = pbrMat(0x13161b, { roughness: 0.86, metalness: 0.04 });
    buildHumanHead(head, skinMat, hairMat, {
      showEyes: false,
      showHair: false,
      balaclavaMat: balaclava,
    });

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      armorMat
    );
    helmet.position.set(0, 0.045, -0.005);
    helmet.castShadow = true;
    head.add(helmet);

    // GPNVG-18 4-tube Quad NVG Mount
    addBox(head, 0.08, 0.055, 0.045, darkMetal, 0, 0.12, 0.165);
    addBox(head, 0.23, 0.025, 0.04, darkMetal, 0, 0.095, 0.195);
    for (const nx of [-0.092, -0.036, 0.036, 0.092]) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.09, 10), darkMetal);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(nx, 0.072, 0.22);
      head.add(tube);

      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.015, 10), nvgGlow);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(nx, 0.072, 0.264);
      head.add(lens);
    }
    // Comms earcups & mic
    addBox(head, 0.045, 0.095, 0.08, darkMetal, -0.17, 0.015, 0);
    addBox(head, 0.045, 0.095, 0.08, darkMetal, 0.17, 0.015, 0);

    addBeveledArmorPlate(body, 0.47 * vestW, 0.44, 0.35, armorMat, 0, 1.31, 0.01);
    for (const px of [-0.13 * vestW, 0, 0.13 * vestW]) {
      addBox(body, 0.105, 0.18, 0.08, pouchMat, px, 1.19, 0.205);
    }
    for (const arm of [limbs.la, limbs.ra]) {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.116 * (slimFrame ? 0.9 : 1), 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
        armorMat
      );
      cap.position.y = 0.01;
      arm.add(cap);
    }
    addBox(limbs.ra, 0.025, 0.08, 0.08, nvgGlow, slimFrame ? 0.096 : 0.11, 0, 0);
    // Comms radio & whip antenna on back
    addBox(body, 0.35 * vestW, 0.43, 0.15, pouchMat, 0, 1.31, -0.23);
    addBox(body, 0.016, 0.42, 0.016, darkMetal, -0.14 * vestW, 1.66, -0.25, -0.12);
  } else if (roleId === 'mtf_b7') {
    // MTF Beta-7 (Maz Hatters) — Sealed CBRN Hazmat Suit + Twin Tanks + Breathing Hose
    const armorMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0xca8a04, {
      roughness: effectiveSkin?.roughness ?? 0.42,
      metalness: effectiveSkin?.metalness ?? 0.22,
    });
    const darkTrim = pbrMat(0x1f2428, { roughness: 0.48, metalness: 0.45 });
    const tankMat = pbrMat(effectiveSkin ? effectiveSkin.secondary : 0x374151, {
      roughness: 0.38,
      metalness: 0.65,
    });
    const cbrnVisor = glassMat(effectiveSkin ? effectiveSkin.visor : 0x22c55e, isSoft, {
      opacity: 0.82,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0x16a34a,
      emissiveIntensity: 0.85,
    });

    const balaclava = pbrMat(0x14171a, { roughness: 0.85, metalness: 0.04 });
    buildHumanHead(head, skinMat, hairMat, {
      showEyes: false,
      showHair: false,
      balaclavaMat: balaclava,
    });

    // Sealed CBRN Dome Helmet + Panoramic Visor + Side Filter Canisters
    const hoodDome = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 14), armorMat);
    hoodDome.scale.set(0.98, 1.04, 1.04);
    hoodDome.position.set(0, 0.04, -0.005);
    hoodDome.castShadow = true;
    head.add(hoodDome);

    const panoVisor = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.13, 0.07), cbrnVisor);
    panoVisor.position.set(0, 0.045, 0.155);
    head.add(panoVisor);
    addBox(head, 0.285, 0.025, 0.08, darkTrim, 0, 0.115, 0.15);
    addBox(head, 0.285, 0.025, 0.08, darkTrim, 0, -0.025, 0.15);

    for (const fx of [-0.155, 0.155]) {
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.085, 12), darkTrim);
      can.rotation.z = Math.PI / 2;
      can.position.set(fx, -0.02, 0.07);
      head.add(can);
    }

    // Hazmat Harness + Sealed Chest Unit + Dual Rear Decontamination Tanks + Breathing Hose
    addBeveledArmorPlate(body, 0.49, 0.45, 0.36, darkTrim, 0, 1.3, 0.01);
    addBox(body, 0.18, 0.12, 0.06, armorMat, 0, 1.34, 0.21);
    for (const tx of [-0.11, 0.11]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.44, 12), tankMat);
      tank.position.set(tx, 1.28, -0.26);
      tank.castShadow = true;
      body.add(tank);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), armorMat);
      cap.position.set(tx, 1.5, -0.26);
      body.add(cap);
    }
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.11, 1.52, -0.24),
      new THREE.Vector3(0.22, 1.68, -0.1),
      new THREE.Vector3(0.17, 1.72, 0.06),
    ]);
    const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 12, 0.024, 8, false), darkTrim);
    body.add(hose);
  } else if (roleId === 'mtf_a1') {
    // MTF Alpha-1 (Red Right Hand) — Elite Obsidian & Crimson Cape + Gold O5 Crest
    const armorMat = pbrMat(effectiveSkin ? effectiveSkin.primary : 0x16161a, {
      roughness: effectiveSkin?.roughness ?? 0.34,
      metalness: effectiveSkin?.metalness ?? 0.48,
    });
    const crimsonAccent = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x991b1b, {
      roughness: 0.42,
      metalness: 0.26,
    });
    const goldMat = pbrMat(0xeab308, { roughness: 0.24, metalness: 0.88 });
    const visorGlow = pbrMat(effectiveSkin ? effectiveSkin.visor : 0xff2b2b, {
      roughness: 0.15,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0xdc2626,
      emissiveIntensity: 1.5,
    });

    const balaclava = pbrMat(0x111215, { roughness: 0.88, metalness: 0.05 });
    buildHumanHead(head, skinMat, hairMat, {
      showEyes: false,
      showHair: false,
      balaclavaMat: balaclava,
    });

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.176, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
      armorMat
    );
    helmet.position.set(0, 0.045, -0.005);
    helmet.castShadow = true;
    head.add(helmet);
    // Helmet crimson crest + double-slit glowing visor
    addBox(head, 0.04, 0.05, 0.28, crimsonAccent, 0, 0.19, -0.02);
    addBox(head, 0.11, 0.025, 0.035, visorGlow, -0.065, 0.045, 0.165);
    addBox(head, 0.11, 0.025, 0.035, visorGlow, 0.065, 0.045, 0.165);
    addBox(head, 0.24, 0.065, 0.05, armorMat, 0, -0.03, 0.155);

    // Elite Plate Carrier + Gold O5 Chest Crest + Articulated Crimson Pauldrons + Crimson Cape
    addBeveledArmorPlate(body, 0.49, 0.45, 0.36, armorMat, 0, 1.31, 0.01);
    addBox(body, 0.13, 0.13, 0.028, goldMat, 0, 1.36, 0.205, 0, 0, Math.PI / 4);
    for (const arm of [limbs.la, limbs.ra]) {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.124, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.65),
        crimsonAccent
      );
      cap.position.y = 0.014;
      arm.add(cap);
    }

    // Flowing crimson O5 guard cape on back
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.96, 0.03), crimsonAccent);
    cape.position.set(0, 1.08, -0.24);
    cape.rotation.x = 0.12;
    cape.castShadow = true;
    body.add(cape);
  } else if (roleId === 'mtf_z9') {
    // MTF Zeta-9 ("Mole Rats") — Spelunking/Cave-Ops Helmet with Bright Dual LED Headlamp, Respirator & Rope Coil
    const helmetMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x8b7d4b, {
      roughness: effectiveSkin?.roughness ?? 0.55,
      metalness: effectiveSkin?.metalness ?? 0.18,
    });
    const vestMat = pbrMat(effectiveSkin ? effectiveSkin.secondary : 0x4b442b, {
      roughness: 0.72,
      metalness: 0.1,
    });
    const darkGear = pbrMat(0x1c201b, { roughness: 0.52, metalness: 0.32 });
    const hazardMat = pbrMat(0xeab308, { roughness: 0.45, metalness: 0.12 });
    const ropeMat = pbrMat(0xd6b370, { roughness: 0.88, metalness: 0.02 });
    const lampGlow = pbrMat(effectiveSkin ? effectiveSkin.visor : 0xfef08a, {
      roughness: 0.15,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0xfde047,
      emissiveIntensity: 1.85,
    });
    const goggleGlass = glassMat(0xa5f3fc, isSoft, { opacity: 0.52 });

    const balaclava = pbrMat(0x23241d, { roughness: 0.88, metalness: 0.03 });
    buildHumanHead(head, skinMat, hairMat, {
      showEyes: false,
      showHair: false,
      balaclavaMat: balaclava,
    });

    // Spelunking tactical helmet + strap + dual headlamp pods + clear goggles + half-mask respirator
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      helmetMat
    );
    helmet.position.set(0, 0.048, -0.004);
    helmet.castShadow = true;
    head.add(helmet);
    addBox(head, 0.355, 0.026, 0.355, darkGear, 0, 0.075, 0);
    addBox(head, 0.12, 0.046, 0.05, darkGear, 0, 0.118, 0.165);
    for (const lx of [-0.032, 0.032]) {
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.025, 10), lampGlow);
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(lx, 0.118, 0.186);
      head.add(lamp);
    }
    addBox(head, 0.24, 0.06, 0.03, goggleGlass, 0, 0.035, 0.162);
    // Respirator nose/mouth pod + twin dust cartridges
    addBox(head, 0.11, 0.075, 0.075, darkGear, 0, -0.05, 0.152);
    for (const fx of [-0.065, 0.065]) {
      const cart = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.045, 10), darkGear);
      cart.rotation.set(0.3, 0, fx < 0 ? 0.5 : -0.5);
      cart.position.set(fx, -0.06, 0.155);
      head.add(cart);
    }

    // Cave-ops harness + yellow hazard strip + climbing rope coil on backpack
    addBeveledArmorPlate(body, 0.46 * vestW, 0.42, 0.34, vestMat, 0, 1.31, 0.01);
    addBox(body, 0.36 * vestW, 0.045, 0.025, hazardMat, 0, 1.42, 0.195);
    for (const px of [-0.12 * vestW, 0.12 * vestW]) {
      addBox(body, 0.11, 0.16, 0.07, darkGear, px, 1.19, 0.195);
    }
    addBox(body, 0.34 * vestW, 0.42, 0.17, vestMat, 0, 1.3, -0.23);
    addBox(body, 0.35 * vestW, 0.045, 0.18, hazardMat, 0, 1.4, -0.235);
    const ropeCoil = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.026, 8, 16), ropeMat);
    ropeCoil.position.set(0, 1.24, -0.33);
    ropeCoil.castShadow = true;
    body.add(ropeCoil);
  } else if (roleId === 'mtf_e10') {
    // MTF Eta-10 ("See No Evil") — Opaque Blacked-Out SCRAMBLE Visor + Dual Sensor Camera Pods & Telemetry
    const armorMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x2b3340, {
      roughness: effectiveSkin?.roughness ?? 0.44,
      metalness: effectiveSkin?.metalness ?? 0.32,
    });
    const rigMat = pbrMat(effectiveSkin ? effectiveSkin.secondary : 0x1b2028, {
      roughness: 0.72,
      metalness: 0.12,
    });
    const blackoutVisor = pbrMat(0x090b0e, { roughness: 0.16, metalness: 0.78 });
    const scrambleLed = pbrMat(effectiveSkin ? effectiveSkin.visor : 0x10b981, {
      roughness: 0.15,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0x059669,
      emissiveIntensity: 1.6,
    });
    const amberLed = pbrMat(0xf59e0b, { roughness: 0.2, emissive: 0xd97706, emissiveIntensity: 1.3 });

    const balaclava = pbrMat(0x111419, { roughness: 0.88, metalness: 0.04 });
    buildHumanHead(head, skinMat, hairMat, {
      showEyes: false,
      showHair: false,
      balaclavaMat: balaclava,
    });

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.176, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      armorMat
    );
    helmet.position.set(0, 0.046, -0.005);
    helmet.castShadow = true;
    head.add(helmet);

    // Opaque blacked-out SCRAMBLE ballistic shield covering upper face + external camera pods
    addBox(head, 0.28, 0.105, 0.055, blackoutVisor, 0, 0.032, 0.158);
    addBox(head, 0.295, 0.02, 0.06, armorMat, 0, 0.09, 0.155);
    for (const cx of [-0.08, 0.08]) {
      addBox(head, 0.05, 0.038, 0.055, rigMat, cx, 0.118, 0.165);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.02, 10), scrambleLed);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(cx, 0.118, 0.194);
      head.add(lens);
    }
    addBox(head, 0.03, 0.015, 0.015, amberLed, 0, 0.032, 0.188);
    addBox(head, 0.048, 0.1, 0.085, rigMat, -0.172, 0.015, 0);
    addBox(head, 0.048, 0.1, 0.085, rigMat, 0.172, 0.015, 0);

    addBeveledArmorPlate(body, 0.47 * vestW, 0.44, 0.35, armorMat, 0, 1.31, 0.01);
    addBox(body, 0.16, 0.1, 0.04, rigMat, 0, 1.37, 0.195);
    addBox(body, 0.045, 0.02, 0.046, scrambleLed, 0, 1.37, 0.198);
    for (const px of [-0.13 * vestW, 0, 0.13 * vestW]) {
      addBox(body, 0.105, 0.17, 0.075, rigMat, px, 1.19, 0.205);
    }
    // Back SCRAMBLE battery/processor unit + short telemetry mast
    addBox(body, 0.34 * vestW, 0.42, 0.16, rigMat, 0, 1.31, -0.23);
    addBox(body, 0.04, 0.09, 0.03, scrambleLed, 0.09 * vestW, 1.39, -0.315);
    addBox(body, 0.016, 0.26, 0.016, armorMat, -0.12 * vestW, 1.62, -0.24);
  } else if (roleId === 'mtf_t90') {
    // MTF Theta-90 ("Angle Grinders") — Heavy Armored Welding/Ballistic Mask + Orange Geometric Visor + Exo Rig
    const armorMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x2c2f36, {
      roughness: effectiveSkin?.roughness ?? 0.38,
      metalness: effectiveSkin?.metalness ?? 0.48,
    });
    const darkSteel = pbrMat(effectiveSkin ? effectiveSkin.secondary : 0x191b20, {
      roughness: 0.45,
      metalness: 0.55,
    });
    const orangeTrim = pbrMat(effectiveSkin ? effectiveSkin.visor : 0xf97316, {
      roughness: 0.24,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0xea580c,
      emissiveIntensity: 1.35,
    });

    const balaclava = pbrMat(0x131518, { roughness: 0.85, metalness: 0.05 });
    buildHumanHead(head, skinMat, hairMat, {
      showEyes: false,
      showHair: false,
      balaclavaMat: balaclava,
    });

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
      armorMat
    );
    helmet.position.set(0, 0.045, -0.005);
    helmet.castShadow = true;
    head.add(helmet);

    // Full heavy angled welding-style ballistic faceshield + orange laser slit
    addBox(head, 0.29, 0.21, 0.08, darkSteel, 0, 0.01, 0.155, -0.08);
    addBox(head, 0.26, 0.032, 0.025, orangeTrim, 0, 0.045, 0.194);
    addBox(head, 0.04, 0.06, 0.18, orangeTrim, 0, 0.185, 0.02);

    // Heavy breaching plate carrier + orange geometric hazard chevrons + shoulder guards + hydraulic exo pack
    addBeveledArmorPlate(body, 0.5, 0.46, 0.37, armorMat, 0, 1.31, 0.01);
    addBox(body, 0.22, 0.03, 0.03, orangeTrim, -0.08, 1.38, 0.205, 0, 0, 0.35);
    addBox(body, 0.22, 0.03, 0.03, orangeTrim, 0.08, 1.38, 0.205, 0, 0, -0.35);
    for (const arm of [limbs.la, limbs.ra]) {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.128, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.65),
        darkSteel
      );
      cap.position.y = 0.015;
      arm.add(cap);
    }
    addBox(body, 0.38, 0.46, 0.19, darkSteel, 0, 1.31, -0.24);
    for (const px of [-0.14, 0.14]) {
      const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.48, 10), armorMat);
      piston.position.set(px, 1.33, -0.34);
      body.add(piston);
    }
    addBox(body, 0.16, 0.04, 0.04, orangeTrim, 0, 1.44, -0.345);
  } else if (roleId === 'mtf_i10') {
    // MTF Iota-10 ("Damn Feds") — Navy Federal Raid Jacket, Gold Badge & "FED" Markings, Cap & Shades
    const jacketMat = pbrMat(effectiveSkin ? effectiveSkin.primary : 0x172554, {
      roughness: effectiveSkin?.roughness ?? 0.64,
      metalness: effectiveSkin?.metalness ?? 0.12,
    });
    const vestMat = pbrMat(effectiveSkin ? effectiveSkin.secondary : 0x111827, {
      roughness: 0.6,
      metalness: 0.18,
    });
    const goldMat = pbrMat(effectiveSkin ? effectiveSkin.visor : 0xfacc15, {
      roughness: 0.24,
      metalness: 0.85,
      emissive: 0x854d0e,
      emissiveIntensity: 0.25,
    });
    const shadesMat = pbrMat(0x090b10, { roughness: 0.14, metalness: 0.8 });

    buildHumanHead(head, skinMat, hairMat, {
      showEyes: false,
      showHair: true,
      hairStyle: 1,
    });

    // Dark federal aviator shades + navy tactical cap with gold emblem + radio headset
    addBox(head, 0.23, 0.048, 0.03, shadesMat, 0, 0.028, 0.155);
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.168, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      jacketMat
    );
    capDome.position.set(0, 0.055, 0);
    capDome.castShadow = true;
    head.add(capDome);
    addBox(head, 0.22, 0.022, 0.14, jacketMat, 0, 0.088, 0.15, 0.12); // Cap brim
    addBox(head, 0.06, 0.04, 0.02, goldMat, 0, 0.12, 0.162); // Cap crest
    addBox(head, 0.04, 0.085, 0.07, vestMat, -0.165, 0.01, 0);

    // Federal raid plate carrier + gold chest badge + bright gold chest/back lettering strips + holster
    addBeveledArmorPlate(body, 0.46 * vestW, 0.42, 0.34, jacketMat, 0, 1.31, 0.01);
    addBox(body, 0.08, 0.095, 0.025, goldMat, 0.12 * vestW, 1.39, 0.195); // Federal star badge
    addBox(body, 0.22, 0.055, 0.025, goldMat, -0.06 * vestW, 1.39, 0.195); // Chest lettering bar
    addBox(body, 0.3, 0.085, 0.028, goldMat, 0, 1.4, -0.185); // Large back "MTF/FED" gold placard
    for (const px of [-0.11 * vestW, 0.11 * vestW]) {
      addBox(body, 0.1, 0.16, 0.065, vestMat, px, 1.19, 0.195);
    }
    addBox(body, 0.09, 0.17, 0.11, vestMat, 0.24 * vestW, 0.84, 0.02); // Drop holster
  } else if (roleId === 'mtf_k10') {
    // MTF Kappa-10 ("Skynet") — Cyber-Obsidian Helmet + Cyan AR Monocular + Server-Link Antenna Pack
    const armorMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x1e2235, {
      roughness: effectiveSkin?.roughness ?? 0.36,
      metalness: effectiveSkin?.metalness ?? 0.42,
    });
    const carbonMat = pbrMat(effectiveSkin ? effectiveSkin.secondary : 0x12141f, {
      roughness: 0.65,
      metalness: 0.2,
    });
    const cyberCyan = pbrMat(effectiveSkin ? effectiveSkin.visor : 0x22d3ee, {
      roughness: 0.14,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0x06b6d4,
      emissiveIntensity: 1.65,
    });
    const arLens = glassMat(effectiveSkin ? effectiveSkin.visor : 0x22d3ee, isSoft, {
      opacity: 0.78,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0x0891b2,
      emissiveIntensity: 1.1,
    });

    const balaclava = pbrMat(0x10121a, { roughness: 0.86, metalness: 0.05 });
    buildHumanHead(head, skinMat, hairMat, {
      showEyes: false,
      showHair: false,
      balaclavaMat: balaclava,
    });

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.174, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      armorMat
    );
    helmet.position.set(0, 0.046, -0.005);
    helmet.castShadow = true;
    head.add(helmet);

    // Holographic AR monocular eyepiece over right eye + cyber ear telemetry node
    addBox(head, 0.13, 0.065, 0.035, arLens, 0.055, 0.032, 0.168);
    addBox(head, 0.045, 0.095, 0.09, carbonMat, 0.17, 0.02, 0);
    addBox(head, 0.02, 0.045, 0.045, cyberCyan, 0.192, 0.025, 0);
    addBox(head, 0.045, 0.095, 0.09, carbonMat, -0.17, 0.02, 0);

    addBeveledArmorPlate(body, 0.46 * vestW, 0.43, 0.34, armorMat, 0, 1.31, 0.01);
    // Glowing chest datapad + forearm datalink terminal
    addBox(body, 0.17, 0.11, 0.03, carbonMat, 0, 1.36, 0.195);
    addBox(body, 0.13, 0.075, 0.035, cyberCyan, 0, 1.36, 0.198);
    if (limbs.laForearm) {
      addBox(limbs.laForearm, 0.09, 0.09, 0.09, carbonMat, 0, -0.1, 0);
      addBox(limbs.laForearm, 0.06, 0.06, 0.02, cyberCyan, 0, -0.1, 0.05);
    }
    // Cyber server-link backpack with twin glowing antennas
    addBox(body, 0.34 * vestW, 0.43, 0.17, carbonMat, 0, 1.31, -0.235);
    addBox(body, 0.03, 0.22, 0.03, cyberCyan, 0, 1.31, -0.325);
    addBox(body, 0.016, 0.4, 0.016, cyberCyan, -0.12 * vestW, 1.65, -0.25, -0.1);
    addBox(body, 0.016, 0.34, 0.016, cyberCyan, 0.12 * vestW, 1.62, -0.25, -0.1);
  } else if (roleId === 'mtf_x8') {
    // MTF Xi-8 ("Last to Fall") — Frost-Slate Heavy Siege Armor + Crimson Stripe + Mandible Helmet
    const frostArmor = pbrMat(effectiveSkin ? effectiveSkin.armor : 0xcbd5e1, {
      roughness: effectiveSkin?.roughness ?? 0.38,
      metalness: effectiveSkin?.metalness ?? 0.42,
    });
    const darkPlate = pbrMat(effectiveSkin ? effectiveSkin.secondary : 0x334155, {
      roughness: 0.48,
      metalness: 0.36,
    });
    const crimsonAccent = pbrMat(0xb91c1c, { roughness: 0.4, metalness: 0.2 });
    const opticGlow = pbrMat(effectiveSkin ? effectiveSkin.visor : 0xef4444, {
      roughness: 0.16,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0xdc2626,
      emissiveIntensity: 1.5,
    });

    const balaclava = pbrMat(0x161b22, { roughness: 0.85, metalness: 0.05 });
    buildHumanHead(head, skinMat, hairMat, {
      showEyes: false,
      showHair: false,
      balaclavaMat: balaclava,
    });

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.182, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
      frostArmor
    );
    helmet.position.set(0, 0.048, -0.005);
    helmet.castShadow = true;
    head.add(helmet);
    // Crimson unit crest + heavy armored mandible jaw + red optical slit
    addBox(head, 0.045, 0.05, 0.3, crimsonAccent, 0, 0.19, -0.01);
    addBox(head, 0.25, 0.036, 0.045, opticGlow, 0, 0.04, 0.168);
    addBox(head, 0.26, 0.09, 0.085, darkPlate, 0, -0.035, 0.148);

    // Heavy siege chest carrier + layered crimson stripe + oversized shoulder pauldrons + twin ammo pack
    addBeveledArmorPlate(body, 0.52, 0.48, 0.39, frostArmor, 0, 1.31, 0.01);
    addBox(body, 0.48, 0.055, 0.38, crimsonAccent, 0, 1.4, 0.02);
    for (const px of [-0.14, 0, 0.14]) {
      addBox(body, 0.11, 0.18, 0.085, darkPlate, px, 1.18, 0.215);
    }
    for (const arm of [limbs.la, limbs.ra]) {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.135, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.66),
        frostArmor
      );
      cap.position.y = 0.016;
      arm.add(cap);
    }
    addBox(limbs.ra, 0.028, 0.09, 0.09, crimsonAccent, 0.125, 0, 0);
    addBox(body, 0.4, 0.46, 0.2, darkPlate, 0, 1.31, -0.25);
    addBox(body, 0.32, 0.18, 0.05, frostArmor, 0, 1.34, -0.355);
  } else if (roleId === 'mtf_s9') {
    // MTF Sigma-9 ("Valkyries") — HALO Flight Helmet + Pilot Oxygen Mask & Hose + Parachute Harness Pack
    const flightMat = pbrMat(effectiveSkin ? effectiveSkin.primary : 0x3f4d36, {
      roughness: effectiveSkin?.roughness ?? 0.6,
      metalness: effectiveSkin?.metalness ?? 0.12,
    });
    const harnessMat = pbrMat(0xd97706, { roughness: 0.5, metalness: 0.2 });
    const darkRubber = pbrMat(0x16191d, { roughness: 0.62, metalness: 0.18 });
    const skyGoggles = glassMat(effectiveSkin ? effectiveSkin.visor : 0x38bdf8, isSoft, {
      opacity: 0.78,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0x0284c7,
      emissiveIntensity: 0.65,
    });

    const balaclava = pbrMat(0x1d2419, { roughness: 0.86, metalness: 0.04 });
    buildHumanHead(head, skinMat, hairMat, {
      showEyes: false,
      showHair: false,
      balaclavaMat: balaclava,
    });

    // Aerodynamic HALO flight helmet + raised sky-blue jump goggles + pilot O2 respirator mask
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
      flightMat
    );
    helmet.position.set(0, 0.046, -0.006);
    helmet.castShadow = true;
    head.add(helmet);
    addBox(head, 0.25, 0.068, 0.045, skyGoggles, 0, 0.062, 0.165);
    addBox(head, 0.11, 0.085, 0.095, darkRubber, 0, -0.035, 0.155); // Pilot O2 mask

    // Olive flight vest + amber-gold parachute chest straps + parachute pack + curved oxygen hose
    addBeveledArmorPlate(body, 0.45 * vestW, 0.42, 0.34, flightMat, 0, 1.31, 0.01);
    for (const sx of [-0.11 * vestW, 0.11 * vestW]) {
      addBox(body, 0.048, 0.44, 0.365, harnessMat, sx, 1.31, 0.01);
    }
    addBox(body, 0.32 * vestW, 0.048, 0.37, harnessMat, 0, 1.24, 0.01);
    // Compact parachute pack + reserve handle on back
    addBox(body, 0.37 * vestW, 0.48, 0.19, pbrMat(0x2b3324, { roughness: 0.7 }), 0, 1.32, -0.24);
    addBox(body, 0.09, 0.05, 0.04, harnessMat, 0.12 * vestW, 1.15, -0.34);

    const oxyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.67, 0.17),
      new THREE.Vector3(-0.08, 1.54, 0.21),
      new THREE.Vector3(-0.11, 1.36, 0.2),
    ]);
    const oxyHose = new THREE.Mesh(new THREE.TubeGeometry(oxyCurve, 10, 0.02, 8, false), darkRubber);
    body.add(oxyHose);
  } else if (roleId === 'guard') {
    const vestMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x212d3d, {
      roughness: effectiveSkin?.roughness ?? 0.58,
      metalness: effectiveSkin?.metalness ?? 0.15,
    });
    const trimMat = pbrMat(0x475569, { roughness: 0.48, metalness: 0.35 });
    const capMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x1b2738, { roughness: 0.65, metalness: 0.1 });

    buildHumanHead(head, skinMat, hairMat, { showEyes: true, showHair: false });
    // Security Helmet / Peaked Cap + Polycarbonate Visor
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.168, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      capMat
    );
    helmet.position.set(0, 0.04, 0);
    helmet.castShadow = true;
    head.add(helmet);
    addBox(head, 0.22, 0.025, 0.12, pbrMat(0x11151b, { roughness: 0.4 }), 0, 0.08, 0.15, 0.15);
    addBox(
      head,
      0.25,
      0.075,
      0.015,
      glassMat(effectiveSkin ? effectiveSkin.visor : 0x4ea8e8, isSoft, { opacity: 0.5 }),
      0,
      0.035,
      0.17
    );

    // Kevlar vest + gold badge + shoulder radio + duty baton
    addBeveledArmorPlate(body, 0.45 * vestW, 0.41, 0.33, vestMat, 0, 1.31, 0.01);
    addBox(body, 0.1, 0.12, 0.02, pbrMat(0xe5b842, { metalness: 0.85, roughness: 0.25 }), 0.13 * vestW, 1.4, 0.19);
    addBox(body, 0.07, 0.11, 0.05, trimMat, -0.16 * vestW, 1.47, 0.18); // Shoulder radio
    addBox(body, 0.04, 0.28, 0.04, pbrMat(0x111316, { roughness: 0.5 }), -0.25 * vestW, 0.78, 0); // Baton
    addBox(body, 0.09, 0.17, 0.11, pbrMat(0x111316, { roughness: 0.5 }), 0.25 * vestW, 0.84, 0.02); // Holster
  } else if (roleId === 'chaos') {
    const armorMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x3a3629, {
      roughness: effectiveSkin?.roughness ?? 0.62,
      metalness: effectiveSkin?.metalness ?? 0.15,
    });
    const rigMat = pbrMat(effectiveSkin ? effectiveSkin.secondary : 0x262922, {
      roughness: 0.78,
      metalness: 0.08,
    });
    const redStripe = pbrMat(0xb82626, { roughness: 0.5, metalness: 0.15 });
    const balaclava = pbrMat(0x141514, { roughness: 0.88, metalness: 0.04 });
    const maskLens = glassMat(effectiveSkin ? effectiveSkin.visor : 0xd93030, isSoft, {
      opacity: 0.85,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0x8f1818,
      emissiveIntensity: 0.65,
    });

    buildHumanHead(head, skinMat, hairMat, {
      showEyes: false,
      showHair: false,
      balaclavaMat: balaclava,
    });

    // Combat Helmet with red insurgency stripe
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.172, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      armorMat
    );
    helmet.position.set(0, 0.045, 0);
    helmet.castShadow = true;
    head.add(helmet);
    addBox(head, 0.35, 0.032, 0.35, redStripe, 0, 0.08, 0);

    // Dual-filter M50 Gas Mask
    for (const fx of [-0.058, 0.058]) {
      const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.025, 12), maskLens);
      eye.rotation.x = Math.PI / 2;
      eye.position.set(fx, 0.03, 0.148);
      head.add(eye);

      const filter = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.06, 12), rigMat);
      filter.rotation.set(0.35, 0, fx < 0 ? 0.55 : -0.55);
      filter.position.set(fx * 1.4, -0.055, 0.145);
      head.add(filter);
    }
    addBox(head, 0.09, 0.09, 0.08, pbrMat(0x1c1e20, { roughness: 0.5, metalness: 0.35 }), 0, -0.055, 0.155);

    // Heavy plate rig + diagonal bandolier + field backpack
    addBeveledArmorPlate(body, 0.48 * vestW, 0.45, 0.35, armorMat, 0, 1.31, 0.01);
    addBox(body, 0.08, 0.52, 0.37, pbrMat(0x6e5b38, { roughness: 0.65 }), 0, 1.29, 0, 0, 0, 0.62);
    addBox(body, 0.36 * vestW, 0.44, 0.17, rigMat, 0, 1.31, -0.24);
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082 * (slimFrame ? 0.9 : 1), 0.078 * (slimFrame ? 0.9 : 1), 0.065, 10),
      redStripe
    );
    band.position.y = -0.12;
    limbs.la.add(band); // Red armband mounted cleanly on upper arm
  } else if (roleId === 'chaos_heavy') {
    // Chaos Insurgency Juggernaut — Altyn Heavy Helmet + Layered Pauldrons + Ammo Pack
    const armorMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x3b4232, {
      roughness: effectiveSkin?.roughness ?? 0.5,
      metalness: effectiveSkin?.metalness ?? 0.38,
    });
    const plateMat = pbrMat(effectiveSkin ? effectiveSkin.secondary : 0x22261e, {
      roughness: 0.55,
      metalness: 0.45,
    });
    const brassMat = pbrMat(0xd4a437, { roughness: 0.32, metalness: 0.85 });
    const redStripe = pbrMat(0xb82626, { roughness: 0.5, metalness: 0.15 });
    const slitGlow = pbrMat(effectiveSkin ? effectiveSkin.visor : 0xef4444, {
      roughness: 0.2,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0xb91c1c,
      emissiveIntensity: 1.25,
    });

    const balaclava = pbrMat(0x121312, { roughness: 0.9, metalness: 0.05 });
    buildHumanHead(head, skinMat, hairMat, {
      showEyes: false,
      showHair: false,
      balaclavaMat: balaclava,
    });

    // Heavy Altyn Titanium Helmet + Drop-Down Armored Face Shield
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.188, 16, 12), armorMat);
    helmet.scale.set(1.04, 1.0, 1.06);
    helmet.position.set(0, 0.045, 0);
    helmet.castShadow = true;
    head.add(helmet);
    addBox(head, 0.28, 0.18, 0.06, plateMat, 0, 0.015, 0.165); // Face shield
    addBox(head, 0.2, 0.032, 0.072, slitGlow, 0, 0.04, 0.168); // Eye slit

    // Heavy Juggernaut Collar + Chestplate + Layered Shoulder Pauldrons
    addBox(body, 0.42, 0.11, 0.32, plateMat, 0, 1.58, -0.01); // Gorget collar
    addBeveledArmorPlate(body, 0.56, 0.5, 0.42, armorMat, 0, 1.3, 0.01);
    addBeveledArmorPlate(body, 0.38, 0.28, 0.45, plateMat, 0, 1.34, 0.02);
    for (const sx of [-0.36, 0.36]) {
      addBox(body, 0.21, 0.2, 0.22, armorMat, sx, 1.52, 0);
      addBox(body, 0.22, 0.09, 0.23, plateMat, sx * 1.04, 1.4, 0);
    }
    addBox(body, 0.17, 0.06, 0.17, redStripe, -0.35, 1.38, 0);
    // Heavy ammo drum backpack & brass belt strip
    addBox(body, 0.44, 0.5, 0.24, plateMat, 0, 1.3, -0.28);
    addBox(body, 0.12, 0.38, 0.04, brassMat, 0.18, 1.24, -0.15, 0, 0, -0.32);
  } else if (roleId === 'chaos_sniper') {
    // Chaos Recon Sniper — Hooded Cowl + Crimson Rangefinder Monocle + Ammo Bandolier
    const cloakMat = pbrMat(effectiveSkin ? effectiveSkin.primary : 0x2a2f26, {
      roughness: effectiveSkin?.roughness ?? 0.85,
      metalness: effectiveSkin?.metalness ?? 0.06,
    });
    const rigMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x3f4438, {
      roughness: 0.65,
      metalness: 0.18,
    });
    const darkMetal = pbrMat(0x16181a, { roughness: 0.4, metalness: 0.7 });
    const monocleGlow = pbrMat(effectiveSkin ? effectiveSkin.visor : 0xff2244, {
      roughness: 0.15,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0xe11d48,
      emissiveIntensity: 1.55,
    });

    const balaclava = pbrMat(0x141614, { roughness: 0.88, metalness: 0.04 });
    buildHumanHead(head, skinMat, hairMat, {
      showEyes: false,
      showHair: false,
      balaclavaMat: balaclava,
    });

    // Recon Hood Cowl
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.182, 14, 12), cloakMat);
    hood.scale.set(1.0, 1.08, 1.12);
    hood.position.set(0, 0.04, -0.02);
    hood.castShadow = true;
    head.add(hood);
    // Half-face respirator + Crimson Rangefinder Monocle over right eye
    addBox(head, 0.14, 0.09, 0.07, darkMetal, 0, -0.045, 0.145);
    const monocleHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.065, 12), darkMetal);
    monocleHousing.rotation.x = Math.PI / 2;
    monocleHousing.position.set(0.062, 0.038, 0.155);
    head.add(monocleHousing);
    const monocleLens = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.015, 12), monocleGlow);
    monocleLens.rotation.x = Math.PI / 2;
    monocleLens.position.set(0.062, 0.038, 0.188);
    head.add(monocleLens);

    // Shoulder drape mantle + sniper chest rig + cartridge bandolier
    const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.21 * vestW, 0.36 * vestW, 0.24, 14), cloakMat);
    mantle.position.set(0, 1.5, -0.01);
    mantle.castShadow = true;
    body.add(mantle);
    addBeveledArmorPlate(body, 0.45 * vestW, 0.41, 0.33, rigMat, 0, 1.29, 0.01);
    addBox(body, 0.075, 0.54, 0.36, pbrMat(0x78623a, { roughness: 0.6 }), 0, 1.29, 0, 0, 0, -0.62);
    addBox(body, 0.42 * vestW, 0.72, 0.03, cloakMat, 0, 1.15, -0.22, 0.08);
  } else if (roleId === 'chaos_engineer') {
    // Chaos Saboteur / Breacher — Blast Helmet + Amber Visor + Twin C4 Chest Blocks + Demolitions Pack
    const armorMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x3f4331, {
      roughness: effectiveSkin?.roughness ?? 0.54,
      metalness: effectiveSkin?.metalness ?? 0.28,
    });
    const rigMat = pbrMat(effectiveSkin ? effectiveSkin.secondary : 0x24281d, { roughness: 0.7, metalness: 0.15 });
    const c4Red = pbrMat(0xb91c1c, { roughness: 0.45, metalness: 0.2 });
    const amberVisor = glassMat(effectiveSkin ? effectiveSkin.visor : 0xf59e0b, isSoft, {
      opacity: 0.82,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0xd97706,
      emissiveIntensity: 0.9,
    });
    const hazardMat = pbrMat(0xeab308, { roughness: 0.45, metalness: 0.12 });
    const balaclava = pbrMat(0x141614, { roughness: 0.88, metalness: 0.04 });

    buildHumanHead(head, skinMat, hairMat, {
      showEyes: false,
      showHair: false,
      balaclavaMat: balaclava,
    });

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.178, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      armorMat
    );
    helmet.position.set(0, 0.046, -0.004);
    helmet.castShadow = true;
    head.add(helmet);
    addBox(head, 0.27, 0.085, 0.055, amberVisor, 0, 0.036, 0.164);
    addBox(head, 0.11, 0.06, 0.075, rigMat, 0, -0.05, 0.15);

    addBeveledArmorPlate(body, 0.48 * vestW, 0.45, 0.36, armorMat, 0, 1.31, 0.01);
    // Twin C4 breaching charges strapped to chest
    for (const cx of [-0.11 * vestW, 0.11 * vestW]) {
      addBox(body, 0.13, 0.17, 0.075, c4Red, cx, 1.29, 0.205);
      addBox(body, 0.055, 0.035, 0.085, amberVisor, cx, 1.33, 0.21);
    }
    // Hazard cuffs + breaching antenna satchel pack
    for (const arm of [limbs.la, limbs.ra]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.08, 0.055, 10), hazardMat);
      band.position.y = -0.11;
      arm.add(band);
    }
    addBox(body, 0.38 * vestW, 0.46, 0.2, rigMat, 0, 1.3, -0.24);
    addBox(body, 0.018, 0.42, 0.018, hazardMat, 0.13 * vestW, 1.66, -0.25, -0.1);
  } else if (roleId === 'chaos_medic') {
    // Chaos Bio-Medic — Emerald Gas Mask + Serum Pack + Red/Green Bio Cross
    const suitMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x26392c, {
      roughness: effectiveSkin?.roughness ?? 0.6,
      metalness: effectiveSkin?.metalness ?? 0.15,
    });
    const rigMat = pbrMat(effectiveSkin ? effectiveSkin.secondary : 0x19231c, { roughness: 0.72, metalness: 0.1 });
    const whiteMat = pbrMat(0xe2e8f0, { roughness: 0.55 });
    const emeraldGlow = pbrMat(effectiveSkin ? effectiveSkin.visor : 0x22c55e, {
      roughness: 0.18,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0x16a34a,
      emissiveIntensity: 1.45,
    });
    const balaclava = pbrMat(0x131714, { roughness: 0.88, metalness: 0.04 });

    buildHumanHead(head, skinMat, hairMat, {
      showEyes: false,
      showHair: false,
      balaclavaMat: balaclava,
    });

    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.174, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      suitMat
    );
    hood.position.set(0, 0.045, -0.004);
    head.add(hood);
    for (const fx of [-0.056, 0.056]) {
      const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.025, 12), emeraldGlow);
      eye.rotation.x = Math.PI / 2;
      eye.position.set(fx, 0.03, 0.15);
      head.add(eye);
      const filt = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.055, 10), rigMat);
      filt.rotation.set(0.3, 0, fx < 0 ? 0.5 : -0.5);
      filt.position.set(fx * 1.4, -0.055, 0.145);
      head.add(filt);
    }

    addBeveledArmorPlate(body, 0.46 * vestW, 0.43, 0.34, suitMat, 0, 1.31, 0.01);
    addBox(body, 0.14, 0.14, 0.022, whiteMat, -0.1 * vestW, 1.35, 0.195);
    addBox(body, 0.095, 0.026, 0.028, emeraldGlow, -0.1 * vestW, 1.35, 0.2);
    addBox(body, 0.026, 0.095, 0.028, emeraldGlow, -0.1 * vestW, 1.35, 0.2);
    // Glowing emerald serum canisters on backpack
    addBox(body, 0.36 * vestW, 0.44, 0.17, rigMat, 0, 1.3, -0.23);
    for (const sx of [-0.1 * vestW, 0.1 * vestW]) {
      const vial = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 10), emeraldGlow);
      vial.position.set(sx, 1.31, -0.32);
      body.add(vial);
    }
  } else if (roleId === 'chaos_pyro') {
    // Chaos Pyro Trooper — Thermal Welded Helmet + Orange Visor Slit + Twin Fuel Canisters
    const suitMat = pbrMat(effectiveSkin ? effectiveSkin.primary : 0x2d221c, {
      roughness: effectiveSkin?.roughness ?? 0.56,
      metalness: effectiveSkin?.metalness ?? 0.24,
    });
    const tankRed = pbrMat(effectiveSkin ? effectiveSkin.armor : 0xc2410c, {
      roughness: 0.36,
      metalness: 0.45,
    });
    const darkSteel = pbrMat(0x18191c, { roughness: 0.42, metalness: 0.65 });
    const flameGlow = pbrMat(effectiveSkin ? effectiveSkin.visor : 0xf97316, {
      roughness: 0.18,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0xea580c,
      emissiveIntensity: 1.55,
    });
    const balaclava = pbrMat(0x161210, { roughness: 0.88, metalness: 0.05 });

    buildHumanHead(head, skinMat, hairMat, {
      showEyes: false,
      showHair: false,
      balaclavaMat: balaclava,
    });

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.184, 16, 12), suitMat);
    helmet.position.set(0, 0.045, 0);
    helmet.castShadow = true;
    head.add(helmet);
    addBox(head, 0.26, 0.15, 0.06, darkSteel, 0, 0.015, 0.16);
    addBox(head, 0.2, 0.036, 0.072, flameGlow, 0, 0.038, 0.166);

    addBeveledArmorPlate(body, 0.52, 0.48, 0.38, suitMat, 0, 1.3, 0.01);
    addBox(body, 0.36, 0.05, 0.4, flameGlow, 0, 1.38, 0.02);
    for (const sx of [-0.34, 0.34]) {
      addBox(body, 0.18, 0.17, 0.2, tankRed, sx, 1.5, 0);
    }
    // Twin pressurized thermite fuel canisters on back + hose
    for (const tx of [-0.12, 0.12]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.5, 12), tankRed);
      tank.position.set(tx, 1.28, -0.27);
      tank.castShadow = true;
      body.add(tank);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), darkSteel);
      cap.position.set(tx, 1.53, -0.27);
      body.add(cap);
    }
  } else if (roleId === 'o5_director') {
    const suitMat = pbrMat(effectiveSkin ? effectiveSkin.primary : 0x16181f, { roughness: 0.42, metalness: 0.14 });
    const goldMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0xd4af37, { roughness: 0.24, metalness: 0.9 });
    const visorMat = pbrMat(effectiveSkin ? effectiveSkin.visor : 0xfacc15, {
      roughness: 0.12,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0xeab308,
      emissiveIntensity: 1.6,
    });
    buildHumanHead(head, skinMat, hairMat, { showEyes: true, showHair: true });
    addBox(head, 0.24, 0.058, 0.04, goldMat, 0, 0.045, 0.155);
    addBox(head, 0.075, 0.036, 0.048, visorMat, 0.055, 0.045, 0.165);
    addBeveledArmorPlate(body, 0.48, 0.56, 0.34, suitMat, 0, 1.24, 0.01);
    addBox(body, 0.035, 0.42, 0.36, goldMat, 0, 1.28, 0.02);
    addBox(body, 0.34, 0.34, 0.02, suitMat, 0, 0.88, -0.17);
  } else if (roleId === 'janitor') {
    const vestMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0xeab308, { roughness: 0.55, metalness: 0.08 });
    const stripMat = pbrMat(0xf1f5f9, { roughness: 0.28, metalness: 0.4, emissive: 0x94a3b8, emissiveIntensity: 0.35 });
    buildHumanHead(head, skinMat, hairMat, { showEyes: true, showHair: true });
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), vestMat);
    cap.position.set(0, 0.06, 0);
    head.add(cap);
    addBox(head, 0.26, 0.018, 0.14, vestMat, 0, 0.055, 0.13);
    addBeveledArmorPlate(body, 0.46, 0.44, 0.34, vestMat, 0, 1.32, 0.01);
    addBox(body, 0.47, 0.045, 0.35, stripMat, 0, 1.22, 0.01);
    addBox(body, 0.47, 0.035, 0.35, stripMat, 0, 1.38, 0.01);
  } else if (roleId === 'engineer') {
    const vestMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0xf97316, { roughness: 0.5, metalness: 0.1 });
    const lampMat = pbrMat(0xfef08a, { roughness: 0.1, emissive: 0xfacc15, emissiveIntensity: 2.2 });
    const packMat = pbrMat(0x334155, { roughness: 0.55, metalness: 0.42 });
    buildHumanHead(head, skinMat, hairMat, { showEyes: true, showHair: false });
    const hat = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), vestMat);
    hat.position.set(0, 0.06, 0);
    head.add(hat);
    addBox(head, 0.075, 0.042, 0.05, lampMat, 0, 0.088, 0.175);
    addBeveledArmorPlate(body, 0.47, 0.45, 0.35, vestMat, 0, 1.32, 0.01);
    addBox(body, 0.34, 0.42, 0.18, packMat, 0, 1.3, -0.22);
    for (const sx of [-0.09, 0.09]) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 10), lampMat);
      tube.position.set(sx, 1.31, -0.32);
      body.add(tube);
    }
  } else if (roleId === 'mtf_o1') {
    const plateMat = pbrMat(effectiveSkin ? effectiveSkin.primary : 0xe2e8f0, { roughness: 0.32, metalness: 0.45 });
    const goldMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0xd4af37, { roughness: 0.25, metalness: 0.85 });
    const visorMat = pbrMat(effectiveSkin ? effectiveSkin.visor : 0x00f0ff, {
      roughness: 0.12,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0x06b6d4,
      emissiveIntensity: 1.7,
    });
    buildHumanHead(head, skinMat, hairMat, { showEyes: false, showHair: false, balaclavaMat: pbrMat(0x1e293b, { roughness: 0.8 }) });
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.182, 16, 12), plateMat);
    helm.position.set(0, 0.05, 0);
    head.add(helm);
    addBox(head, 0.24, 0.056, 0.05, visorMat, 0, 0.038, 0.165);
    addBeveledArmorPlate(body, 0.5, 0.48, 0.37, plateMat, 0, 1.31, 0.01);
    addBox(body, 0.32, 0.06, 0.39, goldMat, 0, 1.4, 0.01);
    addBox(body, 0.36, 0.52, 0.03, plateMat, 0, 1.15, -0.2);
  } else if (roleId === 'mtf_nu7h') {
    const armorMat = pbrMat(effectiveSkin ? effectiveSkin.primary : 0x364131, { roughness: 0.48, metalness: 0.4 });
    const steelMat = pbrMat(0x1e2420, { roughness: 0.36, metalness: 0.72 });
    const visorMat = pbrMat(effectiveSkin ? effectiveSkin.visor : 0xef4444, {
      roughness: 0.16,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0xdc2626,
      emissiveIntensity: 1.5,
    });
    buildHumanHead(head, skinMat, hairMat, { showEyes: false, showHair: false, balaclavaMat: steelMat });
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.194, 16, 12), armorMat);
    helm.position.set(0, 0.046, 0);
    head.add(helm);
    addBox(head, 0.26, 0.045, 0.06, visorMat, 0, 0.038, 0.172);
    addBeveledArmorPlate(body, 0.56, 0.52, 0.42, armorMat, 0, 1.3, 0.01);
    for (const sx of [-0.36, 0.36]) addBox(body, 0.19, 0.18, 0.22, steelMat, sx, 1.5, 0);
    addBox(body, 0.38, 0.48, 0.24, steelMat, 0, 1.28, -0.26);
  } else if (roleId === 'chaos_exec') {
    const coatMat = pbrMat(effectiveSkin ? effectiveSkin.primary : 0x1c1316, { roughness: 0.65, metalness: 0.14 });
    const redMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0xb91c1c, { roughness: 0.42, metalness: 0.3 });
    const maskGlow = pbrMat(effectiveSkin ? effectiveSkin.visor : 0xff2222, {
      roughness: 0.18,
      emissive: effectiveSkin ? effectiveSkin.emissive : 0xdc2626,
      emissiveIntensity: 1.75,
    });
    buildHumanHead(head, skinMat, hairMat, { showEyes: false, showHair: false, balaclavaMat: coatMat });
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), coatMat);
    hood.position.set(0, 0.04, -0.02);
    head.add(hood);
    addBox(head, 0.19, 0.08, 0.04, redMat, 0, -0.02, 0.155);
    addBox(head, 0.16, 0.032, 0.05, maskGlow, 0, 0.045, 0.162);
    addBeveledArmorPlate(body, 0.48, 0.52, 0.35, coatMat, 0, 1.27, 0.01);
    addBox(body, 0.12, 0.42, 0.37, redMat, 0, 1.26, 0.02);
  } else if (roleId === 'd_veteran') {
    const plateMat = pbrMat(effectiveSkin ? effectiveSkin.armor : 0x334155, { roughness: 0.52, metalness: 0.65 });
    const bandMat = pbrMat(0xb91c1c, { roughness: 0.8 });
    buildHumanHead(head, skinMat, hairMat, { showEyes: true, showHair: true });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.022, 8, 16), bandMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.095, 0);
    head.add(band);
    addBeveledArmorPlate(body, 0.42, 0.36, 0.28, plateMat, 0, 1.32, 0.04);
    addBox(body, 0.14, 0.12, 0.08, bandMat, 0.15, 1.0, 0.16);
  }

  // Attach third-person weapon in hands
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.08, 1.14, 0.24);
  weaponMount.rotation.y = Math.PI;
  body.add(weaponMount);

  if (opts?.weaponId) {
    const gun = buildWeaponModel(opts.weaponId, isSoft, {
      pattern: opts.weaponPattern,
      decor: opts.weaponDecor,
      showLaserBeam: false,
    });
    gun.scale.setScalar(0.92);
    weaponMount.add(gun);
  }

  return {
    root,
    parts: {
      body,
      head,
      ...limbs,
      weaponMount,
    },
  };
}

/**
 * Builds role-authentic first-person viewmodel hands, fists, and SCP claws
 * so the player's own arms match the character they chose!
 */
export function buildFirstPersonLimbs(
  roleId: RoleId,
  skin?: CharacterSkinId
): {
  hands: THREE.Group;
  fists: THREE.Group;
  claws: THREE.Group;
} {
  const hands = new THREE.Group();
  const fists = new THREE.Group();
  const claws = new THREE.Group();

  const effectiveSkin =
    skin && skin !== 'default' && CHARACTER_SKINS[skin] ? CHARACTER_SKINS[skin] : null;
  const [baseC1, , baseC3] = LOOK_COLORS[roleId];
  const sleeveColor = effectiveSkin ? effectiveSkin.primary : baseC1;
  const isArmoredRole = [
    'mtf',
    'mtf_e11',
    'mtf_b7',
    'mtf_a1',
    'mtf_z9',
    'mtf_e10',
    'mtf_t90',
    'mtf_i10',
    'mtf_k10',
    'mtf_x8',
    'mtf_s9',
    'chaos',
    'chaos_heavy',
    'chaos_sniper',
    'chaos_engineer',
    'chaos_medic',
    'chaos_pyro',
    'chaos_exec',
    'guard',
    'mtf_o1',
    'mtf_nu7h',
    'engineer',
    'd_veteran',
    's049',
    's008',
    's035',
  ].includes(roleId);

  const handColor =
    roleId === 'medic' && !effectiveSkin
      ? 0x0d9488
      : roleId === 'chaos_medic' && !effectiveSkin
        ? 0x15803d
        : roleId === 's035' && !effectiveSkin
          ? 0x0c0a0d
          : roleId === 's008' && !effectiveSkin
            ? 0x6c7565
            : isArmoredRole
              ? effectiveSkin
                ? effectiveSkin.secondary
                : 0x181b20
              : roleId === 's106'
                ? 0x161815
                : roleId === 's096'
                  ? 0xd6cdc4
                  : roleId === 's173'
                    ? 0xb49e84
                    : roleId === 's939'
                      ? 0x9a2020
                      : roleId === 's682'
                        ? 0x3b4a2b
                        : roleId === 's023'
                          ? 0x151417
                          : roleId === 's055'
                            ? 0x161124
                            : 0xe0b894;

  const scpMap =
    roleId === 's173'
      ? getConcrete173Texture()
      : roleId === 's939'
        ? getFlesh939Texture()
        : roleId === 's682'
          ? getReptile682Texture()
          : roleId === 's106'
            ? getCorroded106Texture()
            : roleId === 's055'
              ? getObsidian055Texture()
              : roleId === 's008'
                ? getBio008Texture()
                : undefined;
  const scpNormal =
    roleId === 's173'
      ? getConcrete173NormalMap()
      : roleId === 's939'
        ? getFlesh939NormalMap()
        : roleId === 's682'
          ? getReptile682NormalMap()
          : roleId === 's106'
            ? getCorroded106NormalMap()
            : roleId === 's055'
              ? getObsidian055NormalMap()
              : undefined;

  const sleeveMat = pbrMat(sleeveColor, {
    roughness: effectiveSkin?.roughness ?? 0.74,
    metalness: effectiveSkin?.metalness ?? 0.08,
  });
  const gloveMat = pbrMat(handColor, {
    roughness: roleId === 's106' ? 0.24 : roleId === 's939' ? 0.34 : roleId === 's173' ? 0.9 : 0.54,
    metalness: roleId === 's055' ? 0.65 : isArmoredRole ? 0.22 : 0.06,
    map: scpMap,
    normalMap: scpNormal,
    normalScale: 0.85,
  });
  const knuckleMat = pbrMat(isArmoredRole ? 0x262b34 : handColor, {
    roughness: isArmoredRole ? 0.35 : 0.6,
    metalness: isArmoredRole ? 0.45 : 0.04,
  });
  const c3 = effectiveSkin ? effectiveSkin.armor : baseC3;

  const mkArticulatedForearm = (
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    isLeft: boolean,
    curledFist: boolean
  ): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.set(rx, ry, rz);
    g.userData.basePos = new THREE.Vector3(x, y, z);
    g.userData.baseRot = new THREE.Euler(rx, ry, rz);

    // Tapered muscular forearm sleeve + wrist cuff
    const arm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.052, 0.36, 12),
      sleeveMat
    );
    arm.rotation.x = Math.PI / 2;
    arm.position.z = 0.2;
    g.add(arm);

    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.041, 0.036, 12),
      knuckleMat
    );
    cuff.rotation.x = Math.PI / 2;
    cuff.position.z = 0.035;
    g.add(cuff);

    // Sculpted palm + armored knuckle ridge + thumb + 4 curled fingers
    const palm = new THREE.Mesh(handGeo, gloveMat);
    palm.scale.set(0.044, 0.038, 0.052);
    palm.position.set(0, 0, -0.005);
    g.add(palm);

    const knuckle = new THREE.Mesh(handGeo, knuckleMat);
    knuckle.scale.set(0.042, 0.02, 0.022);
    knuckle.position.set(0, 0.024, -0.032);
    g.add(knuckle);

    const thumb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.013, 0.055, 8),
      gloveMat
    );
    thumb.rotation.x = Math.PI * 0.45;
    thumb.rotation.z = isLeft ? -0.45 : 0.45;
    thumb.position.set(isLeft ? 0.036 : -0.036, 0.016, -0.022);
    g.add(thumb);

    for (let f = 0; f < 4; f++) {
      const fx = -0.026 + f * 0.017;
      const finger = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0085, 0.0095, curledFist ? 0.045 : 0.055, 6),
        gloveMat
      );
      finger.rotation.x = curledFist ? Math.PI * 0.72 : Math.PI * 0.56;
      finger.position.set(fx, curledFist ? -0.012 : -0.006, -0.048);
      g.add(finger);
    }

    return g;
  };

  // Gun-holding hands (right grip + left forend support)
  const handR = mkArticulatedForearm(0.015, -0.125, 0.02, 0.14, 0.06, -0.08, false, true);
  const handL = mkArticulatedForearm(-0.045, -0.055, -0.32, 0.1, -0.44, 0.35, true, true);
  hands.add(handR, handL);
  hands.userData.right = handR;
  hands.userData.left = handL;

  // Unarmed combat fists (D-Class, Scientist)
  const fistR = mkArticulatedForearm(0.16, -0.1, -0.06, 0.25, 0.18, -0.25, false, true);
  const fistL = mkArticulatedForearm(-0.24, -0.1, -0.1, 0.25, -0.22, 0.25, true, true);
  fists.add(fistR, fistL);
  fists.userData.right = fistR;
  fists.userData.left = fistL;

  // SCP Claws / Forelimbs (custom 1st-person silhouette per SCP identity)
  const clawTipColor =
    roleId === 's096'
      ? 0x991b1b
      : roleId === 's939'
        ? 0xf0ead8
        : roleId === 's682'
          ? 0xa3e635
          : roleId === 's023'
            ? 0xf97316
            : roleId === 's055'
              ? 0xc084fc
              : roleId === 's008'
                ? 0x4ade80
                : roleId === 's035'
                  ? 0x0c0a0d
                  : roleId === 's173'
                    ? 0x5c3626
                    : roleId === 's049'
                      ? 0xe2e8f0
                      : c3;
  const isGlowingTip = ['s682', 's023', 's055', 's008'].includes(roleId);
  const tipMat = pbrMat(clawTipColor, {
    roughness: roleId === 's049' ? 0.16 : 0.34,
    metalness: roleId === 's049' || roleId === 's173' ? 0.78 : 0.18,
    emissive: isGlowingTip ? clawTipColor : 0x000000,
    emissiveIntensity: isGlowingTip ? 1.15 : 0,
  });

  const mkClawLimb = (cx: number, isLeft: boolean): THREE.Group => {
    const limb = new THREE.Group();
    const ry = isLeft ? -0.14 : 0.14;
    const rz = isLeft ? 0.18 : -0.18;
    limb.position.set(cx, -0.21, -0.33);
    limb.rotation.set(0.12, ry, rz);
    limb.userData.basePos = limb.position.clone();
    limb.userData.baseRot = limb.rotation.clone();

    if (roleId === 's055') {
      // Floating obsidian-violet shard gauntlets
      const shardArm = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), gloveMat);
      shardArm.scale.set(0.65, 0.55, 2.8);
      shardArm.position.set(0, 0, 0.1);
      limb.add(shardArm);
      const blade = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), tipMat);
      blade.scale.set(0.45, 0.32, 2.1);
      blade.position.set(0, 0, -0.2);
      limb.add(blade);
      return limb;
    }

    const armRStart = roleId === 's173' ? 0.072 : roleId === 's682' ? 0.068 : 0.052;
    const armREnd = roleId === 's173' ? 0.066 : roleId === 's682' ? 0.054 : 0.036;
    const armLen = roleId === 's096' ? 0.56 : 0.44;
    const armMesh = new THREE.Mesh(
      makeTaperedCurveGeo(
        [
          new THREE.Vector3(0, 0, armLen),
          new THREE.Vector3(0, 0.008, armLen * 0.4),
          new THREE.Vector3(0, 0, -0.1),
        ],
        armRStart,
        armREnd,
        12,
        12
      ),
      gloveMat
    );
    limb.add(armMesh);

    if (roleId === 's049' || roleId === 's035' || roleId === 's008') {
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.045, 12), sleeveMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.z = -0.02;
      limb.add(cuff);
    }

    const palm = new THREE.Mesh(handGeo, gloveMat);
    palm.scale.set(roleId === 's173' ? 0.072 : 0.05, 0.032, 0.072);
    palm.position.set(0, 0, -0.14);
    limb.add(palm);

    if (roleId === 's049' && !isLeft) {
      // Plague doctor holds gleaming surgical scalpel with brass handle
      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.011, 0.013, 0.11, 10),
        pbrMat(0xa3833e, { metalness: 0.88, roughness: 0.22 })
      );
      handle.rotation.x = Math.PI / 2;
      handle.position.set(0, -0.006, -0.18);
      const scalpel = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.19, 4), tipMat);
      scalpel.rotation.x = -Math.PI * 0.46;
      scalpel.scale.set(0.32, 1, 1);
      scalpel.position.set(0, -0.012, -0.31);
      limb.add(handle, scalpel);
    } else if (roleId === 's173') {
      // Blunt pitted concrete hand + twisted protruding rebar wires
      for (const fx of [-0.03, 0, 0.03]) {
        const rebar = new THREE.Mesh(
          makeTaperedCurveGeo(
            [
              new THREE.Vector3(fx, 0, -0.18),
              new THREE.Vector3(fx * 1.15, 0.01, -0.25),
              new THREE.Vector3(fx * 0.9, -0.008, -0.3),
            ],
            0.008,
            0.006,
            6,
            6
          ),
          tipMat
        );
        limb.add(rebar);
      }
    } else {
      for (const [idx, fx] of [-0.036, -0.012, 0.012, 0.036].entries()) {
        const reach = roleId === 's096' ? 0.19 : 0.15;
        const len = idx === 1 || idx === 2 ? reach : reach * 0.82;
        const talon = new THREE.Mesh(
          makeTaperedCurveGeo(
            [
              new THREE.Vector3(fx, 0, -0.18),
              new THREE.Vector3(fx, -0.004, -0.18 - len * 0.55),
              new THREE.Vector3(fx, -0.032, -0.18 - len),
            ],
            0.012,
            0.002,
            7,
            6
          ),
          tipMat
        );
        limb.add(talon);
      }
    }
    return limb;
  };

  const clawR = mkClawLimb(0.2, false);
  const clawL = mkClawLimb(-0.24, true);
  claws.add(clawR, clawL);
  claws.userData.right = clawR;
  claws.userData.left = clawL;

  return { hands, fists, claws };
}
