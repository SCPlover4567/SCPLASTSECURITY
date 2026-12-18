import * as THREE from 'three';
import {
  getLaserColorHex,
  hasWeaponTacLight,
  WEAPON_PATTERNS,
  type WeaponDecorationConfig,
  type WeaponPatternId,
} from '../cosmetics';
import { WeaponId } from '../data';
import {
  getGunmetalTexture,
  getWeaponPatternTexture,
  getWoodTexture,
  glassMat,
  pbrMat,
} from '../materials';

export interface WeaponCustomOpts {
  pattern?: WeaponPatternId;
  decor?: WeaponDecorationConfig;
  showLaserBeam?: boolean;
}

interface WeaponMatSet {
  gunmetal: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  polymer: THREE.MeshStandardMaterial;
  polymerGrip: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  olive: THREE.MeshStandardMaterial;
  tan: THREE.MeshStandardMaterial;
  whiteCoat: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  shellRed: THREE.MeshStandardMaterial;
  tritium: THREE.MeshStandardMaterial;
  reticleGlow: THREE.MeshStandardMaterial;
  plasmaCore: THREE.MeshStandardMaterial;
  opticLens: THREE.MeshPhysicalMaterial;
  smokedMag: THREE.MeshPhysicalMaterial;
  magBlack: THREE.MeshStandardMaterial;
}

let cachedWeaponMats: WeaponMatSet | null = null;

function createWeaponMaterials(isSoftwareGl: boolean): WeaponMatSet {
  if (cachedWeaponMats) return cachedWeaponMats;
  const gunTex = getGunmetalTexture();
  const woodTex = getWoodTexture();

  cachedWeaponMats = {
    gunmetal: pbrMat(0x3a4047, { metalness: 0.82, roughness: 0.32, map: gunTex }),
    darkSteel: pbrMat(0x1b1e23, { metalness: 0.88, roughness: 0.36 }),
    chrome: new THREE.MeshPhysicalMaterial({
      color: 0xd0d6dc,
      metalness: 0.94,
      roughness: 0.16,
      clearcoat: 0.35,
      clearcoatRoughness: 0.15,
    }),
    polymer: pbrMat(0x20242a, { metalness: 0.08, roughness: 0.72 }),
    polymerGrip: pbrMat(0x15181c, { metalness: 0.05, roughness: 0.88 }),
    wood: pbrMat(0x7c4a28, { metalness: 0.04, roughness: 0.56, map: woodTex }),
    olive: pbrMat(0x33402c, { metalness: 0.1, roughness: 0.68 }),
    tan: pbrMat(0xb6986d, { metalness: 0.1, roughness: 0.62 }),
    whiteCoat: pbrMat(0xdce2e8, { metalness: 0.18, roughness: 0.36 }),
    brass: pbrMat(0xd4a442, { metalness: 0.92, roughness: 0.22 }),
    shellRed: pbrMat(0xa82020, { metalness: 0.08, roughness: 0.45 }),
    tritium: pbrMat(0x88ffaa, {
      metalness: 0.0,
      roughness: 0.25,
      emissive: 0x39ff77,
      emissiveIntensity: 1.4,
    }),
    reticleGlow: pbrMat(0x39d0ff, {
      metalness: 0.0,
      roughness: 0.2,
      emissive: 0x22c8ff,
      emissiveIntensity: 1.8,
    }),
    plasmaCore: pbrMat(0x74e8ff, {
      metalness: 0.1,
      roughness: 0.15,
      emissive: 0x18bfff,
      emissiveIntensity: 2.2,
    }),
    opticLens: glassMat(0x1e5c7a, isSoftwareGl, {
      opacity: 0.65,
      emissive: 0x10384e,
      emissiveIntensity: 0.5,
      roughness: 0.05,
    }),
    smokedMag: glassMat(0x2d323a, isSoftwareGl, {
      opacity: 0.5,
      roughness: 0.18,
    }),
    magBlack: pbrMat(0x26292e, { metalness: 0.45, roughness: 0.48 }),
  };
  return cachedWeaponMats;
}

/**
 * Helper to create a beveled 2D profile extruded along X (side profile in Y-Z plane).
 * Points are [z, y] so the weapon faces -Z and +Y is up.
 */
function extrudeSideProfile(
  pts: [number, number][],
  thickness: number,
  mat: THREE.Material,
  bevel = 0.004
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    steps: 1,
  });
  // ExtrudeGeometry extrudes along +Z from 2D (x, y).
  // Rotate +90 deg around Y so original shape X becomes -Z, and extrusion Z becomes +X.
  geo.translate(0, 0, -thickness / 2);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);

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
  const m = new THREE.Mesh(unitBoxGeo, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

function addCyl(
  parent: THREE.Object3D,
  rTop: number,
  rBot: number,
  len: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  segs = 14
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, segs), mat);
  m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function addLatheBarrel(
  parent: THREE.Object3D,
  profile: [number, number][],
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  segs = 16
): THREE.Mesh {
  const closed: [number, number][] = [];
  if (profile[0][0] > 0.0005) closed.push([0, profile[0][1]]);
  closed.push(...profile);
  const last = profile[profile.length - 1];
  if (last[0] > 0.0005) closed.push([0, last[1]]);

  const vecs = closed.map(([r, h]) => new THREE.Vector2(r, h));
  const geo = new THREE.LatheGeometry(vecs, segs);
  geo.rotateX(-Math.PI / 2); // Lathe Y axis points forward (-Z)
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function addPicatinnyRail(
  parent: THREE.Object3D,
  length: number,
  width: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number
): void {
  addBox(parent, width, 0.012, length, mat, x, y, z);
  const notches = Math.max(3, Math.floor(length / 0.032));
  for (let i = 0; i < notches; i++) {
    const nz = z - length / 2 + (i + 0.5) * (length / notches);
    addBox(parent, width * 1.08, 0.008, 0.014, mat, x, y + 0.008, nz);
  }
}

function addTriggerGuard(
  parent: THREE.Object3D,
  mat: THREE.Material,
  y: number,
  z: number,
  scale = 1
): void {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, y + 0.01 * scale, z - 0.055 * scale),
    new THREE.Vector3(0, y - 0.035 * scale, z - 0.045 * scale),
    new THREE.Vector3(0, y - 0.038 * scale, z + 0.025 * scale),
    new THREE.Vector3(0, y + 0.005 * scale, z + 0.035 * scale),
  ]);
  const guard = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.007 * scale, 6, false), mat);
  parent.add(guard);
  // Curved trigger
  addBox(parent, 0.008 * scale, 0.03 * scale, 0.012 * scale, mat, 0, y - 0.01 * scale, z - 0.005 * scale, 0.35);
}

function addScope(
  parent: THREE.Object3D,
  mats: WeaponMatSet,
  y: number,
  z: number,
  length: number,
  radius: number,
  longRange = false
): void {
  // Mount rings
  addCyl(parent, radius * 1.18, radius * 1.18, 0.028, mats.darkSteel, 0, y, z - length * 0.25);
  addCyl(parent, radius * 1.18, radius * 1.18, 0.028, mats.darkSteel, 0, y, z + length * 0.22);
  addBox(parent, radius * 0.9, 0.04, 0.028, mats.darkSteel, 0, y - radius * 1.15, z - length * 0.25);
  addBox(parent, radius * 0.9, 0.04, 0.028, mats.darkSteel, 0, y - radius * 1.15, z + length * 0.22);

  // Main tube & flared objective bell via Lathe
  addLatheBarrel(
    parent,
    [
      [radius * 0.92, -length * 0.5],
      [radius * 0.95, -length * 0.35],
      [radius * 0.68, -length * 0.22],
      [radius * 0.68, length * 0.16],
      [radius * 1.25, length * 0.32],
      [radius * 1.32, length * 0.5],
      [radius * 1.18, length * 0.5],
    ],
    mats.darkSteel,
    0,
    y,
    z,
    18
  );

  // Elevation & windage turrets
  const tCyl = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.35, radius * 0.35, 0.025, 10), mats.gunmetal);
  tCyl.position.set(0, y + radius * 0.8, z);
  parent.add(tCyl);
  if (longRange) {
    const wCyl = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.32, radius * 0.32, 0.024, 10), mats.gunmetal);
    wCyl.rotation.z = Math.PI / 2;
    wCyl.position.set(radius * 0.8, y, z);
    parent.add(wCyl);
  }

  // Coated objective & ocular glass lenses
  addCyl(parent, radius * 1.16, radius * 1.16, 0.008, mats.opticLens, 0, y, z - length * 0.502, 16);
  addCyl(parent, radius * 0.85, radius * 0.85, 0.008, mats.opticLens, 0, y, z + length * 0.502, 16);
}

function addHoloSight(parent: THREE.Object3D, mats: WeaponMatSet, y: number, z: number): void {
  addBox(parent, 0.046, 0.02, 0.095, mats.darkSteel, 0, y, z);
  // Protective hood
  addBox(parent, 0.008, 0.042, 0.072, mats.gunmetal, -0.022, y + 0.028, z);
  addBox(parent, 0.008, 0.042, 0.072, mats.gunmetal, 0.022, y + 0.028, z);
  addBox(parent, 0.052, 0.008, 0.072, mats.gunmetal, 0, y + 0.048, z);
  // Tinted reflex glass + reticle dot
  addBox(parent, 0.038, 0.036, 0.005, mats.opticLens, 0, y + 0.028, z - 0.02);
  addBox(parent, 0.006, 0.006, 0.006, mats.reticleGlow, 0, y + 0.028, z - 0.016);
}

function addBipod(parent: THREE.Object3D, mats: WeaponMatSet, y: number, z: number, deployed = false): void {
  addBox(parent, 0.05, 0.025, 0.04, mats.darkSteel, 0, y, z);
  if (deployed) {
    addCyl(parent, 0.009, 0.008, 0.2, mats.gunmetal, -0.06, y - 0.09, z - 0.02, 8).rotation.set(0.2, 0, -0.35);
    addCyl(parent, 0.009, 0.008, 0.2, mats.gunmetal, 0.06, y - 0.09, z - 0.02, 8).rotation.set(0.2, 0, 0.35);
  } else {
    addCyl(parent, 0.009, 0.009, 0.17, mats.gunmetal, -0.038, y - 0.015, z + 0.09, 8);
    addCyl(parent, 0.009, 0.009, 0.17, mats.gunmetal, 0.038, y - 0.015, z + 0.09, 8);
  }
}

const patternMatCache = new Map<WeaponPatternId, THREE.MeshPhysicalMaterial>();

function getPatternMaterial(patternId: WeaponPatternId): THREE.MeshPhysicalMaterial | null {
  if (patternId === 'standard') return null;
  const cached = patternMatCache.get(patternId);
  if (cached) return cached;

  const def = WEAPON_PATTERNS[patternId];
  const tex = getWeaponPatternTexture(patternId);
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex,
    metalness: def.metalness,
    roughness: def.roughness,
    clearcoat: def.clearcoat ?? 0.15,
    clearcoatRoughness: 0.2,
    emissive: def.emissive ?? 0x000000,
    emissiveIntensity: def.emissiveIntensity ?? 0,
  });
  patternMatCache.set(patternId, mat);
  return mat;
}

interface WeaponAnchorMeta {
  barrelY: number;
  muzzleZ: number;
  sideRailX: number;
  sideRailZ: number;
  railY: number;
  railZ: number;
  charmPos: [number, number, number];
}

const WEAPON_DECOR_ANCHORS: Record<WeaponId, WeaponAnchorMeta> = {
  pistol: { barrelY: 0.04, muzzleZ: -0.32, sideRailX: 0.028, sideRailZ: -0.21, railY: 0.072, railZ: -0.1, charmPos: [-0.03, -0.02, -0.02] },
  usp_silenced: { barrelY: 0.042, muzzleZ: -0.45, sideRailX: 0.028, sideRailZ: -0.21, railY: 0.074, railZ: -0.1, charmPos: [-0.03, -0.02, -0.02] },
  revolver: { barrelY: 0.045, muzzleZ: -0.42, sideRailX: 0.022, sideRailZ: -0.25, railY: 0.076, railZ: -0.18, charmPos: [-0.028, -0.025, -0.01] },
  deagle: { barrelY: 0.05, muzzleZ: -0.37, sideRailX: 0.03, sideRailZ: -0.24, railY: 0.088, railZ: -0.18, charmPos: [-0.032, -0.02, -0.02] },
  smg: { barrelY: 0.028, muzzleZ: -0.68, sideRailX: 0.04, sideRailZ: -0.36, railY: 0.098, railZ: -0.12, charmPos: [-0.038, 0.015, 0.02] },
  mp7: { barrelY: 0.028, muzzleZ: -0.56, sideRailX: 0.04, sideRailZ: -0.29, railY: 0.088, railZ: -0.08, charmPos: [-0.036, 0.015, 0.02] },
  rifle: { barrelY: 0.032, muzzleZ: -0.84, sideRailX: 0.042, sideRailZ: -0.42, railY: 0.088, railZ: -0.12, charmPos: [-0.04, 0.015, -0.02] },
  g36c: { barrelY: 0.028, muzzleZ: -0.82, sideRailX: 0.042, sideRailZ: -0.36, railY: 0.125, railZ: -0.06, charmPos: [-0.04, 0.015, -0.02] },
  ak: { barrelY: 0.022, muzzleZ: -0.87, sideRailX: 0.04, sideRailZ: -0.38, railY: 0.076, railZ: -0.06, charmPos: [-0.042, 0.01, -0.03] },
  shotgun: { barrelY: 0.042, muzzleZ: -0.88, sideRailX: 0.04, sideRailZ: -0.62, railY: 0.075, railZ: -0.04, charmPos: [-0.045, 0.02, 0.04] },
  aa12: { barrelY: 0.034, muzzleZ: -0.84, sideRailX: 0.046, sideRailZ: -0.42, railY: 0.09, railZ: -0.08, charmPos: [-0.044, 0.02, 0.04] },
  lmg: { barrelY: 0.032, muzzleZ: -0.96, sideRailX: 0.048, sideRailZ: -0.48, railY: 0.104, railZ: -0.04, charmPos: [-0.048, 0.025, 0.05] },
  dmr: { barrelY: 0.026, muzzleZ: -1.01, sideRailX: 0.042, sideRailZ: -0.44, railY: 0.08, railZ: -0.1, charmPos: [-0.042, 0.015, 0.02] },
  sniper: { barrelY: 0.052, muzzleZ: -0.99, sideRailX: 0.042, sideRailZ: -0.42, railY: 0.09, railZ: -0.1, charmPos: [-0.042, 0.01, 0.04] },
  barrett: { barrelY: 0.048, muzzleZ: -1.24, sideRailX: 0.046, sideRailZ: -0.52, railY: 0.096, railZ: -0.1, charmPos: [-0.046, 0.012, 0.04] },
  p90: { barrelY: 0.02, muzzleZ: -0.385, sideRailX: 0.044, sideRailZ: -0.23, railY: 0.128, railZ: -0.22, charmPos: [-0.04, -0.01, 0.06] },
  vector: { barrelY: 0.005, muzzleZ: -0.535, sideRailX: 0.04, sideRailZ: -0.22, railY: 0.092, railZ: -0.06, charmPos: [-0.038, 0.02, 0.02] },
  scar: { barrelY: 0.025, muzzleZ: -0.71, sideRailX: 0.044, sideRailZ: -0.3, railY: 0.09, railZ: -0.08, charmPos: [-0.042, 0.015, 0.02] },
  spas12: { barrelY: 0.042, muzzleZ: -0.9, sideRailX: 0.042, sideRailZ: -0.58, railY: 0.084, railZ: -0.04, charmPos: [-0.044, 0.02, 0.04] },
  minigun: { barrelY: 0.01, muzzleZ: -0.86, sideRailX: 0.092, sideRailZ: -0.24, railY: 0.11, railZ: -0.06, charmPos: [-0.096, 0.03, 0.06] },
  plasma_rifle: { barrelY: 0.03, muzzleZ: -0.9, sideRailX: 0.044, sideRailZ: -0.36, railY: 0.088, railZ: -0.06, charmPos: [-0.044, 0.014, 0.04] },
  railgun: { barrelY: 0.028, muzzleZ: -0.96, sideRailX: 0.046, sideRailZ: -0.4, railY: 0.084, railZ: -0.06, charmPos: [-0.046, 0.01, 0.08] },
  famas: { barrelY: 0.026, muzzleZ: -0.78, sideRailX: 0.04, sideRailZ: -0.28, railY: 0.145, railZ: -0.02, charmPos: [-0.04, 0.015, 0.14] },
  asval: { barrelY: 0.03, muzzleZ: -0.9, sideRailX: 0.036, sideRailZ: -0.4, railY: 0.084, railZ: -0.06, charmPos: [-0.038, 0.012, 0.02] },
  aug: { barrelY: 0.032, muzzleZ: -0.82, sideRailX: 0.042, sideRailZ: -0.32, railY: 0.118, railZ: -0.08, charmPos: [-0.042, 0.012, 0.12] },
  m1014: { barrelY: 0.042, muzzleZ: -0.92, sideRailX: 0.042, sideRailZ: -0.56, railY: 0.082, railZ: -0.04, charmPos: [-0.042, 0.018, 0.04] },
  m200: { barrelY: 0.048, muzzleZ: -1.22, sideRailX: 0.044, sideRailZ: -0.48, railY: 0.092, railZ: -0.08, charmPos: [-0.044, 0.012, 0.06] },
  tesla: { barrelY: 0.032, muzzleZ: -0.96, sideRailX: 0.048, sideRailZ: -0.38, railY: 0.095, railZ: -0.06, charmPos: [-0.048, 0.016, 0.05] },
  luger: { barrelY: 0.042, muzzleZ: -0.36, sideRailX: 0.022, sideRailZ: -0.18, railY: 0.072, railZ: -0.06, charmPos: [-0.026, -0.02, 0.0] },
  m1911: { barrelY: 0.042, muzzleZ: -0.35, sideRailX: 0.024, sideRailZ: -0.2, railY: 0.074, railZ: -0.08, charmPos: [-0.028, -0.02, -0.01] },
  walther_p38: { barrelY: 0.042, muzzleZ: -0.37, sideRailX: 0.024, sideRailZ: -0.2, railY: 0.074, railZ: -0.08, charmPos: [-0.028, -0.02, -0.01] },
  tt33: { barrelY: 0.042, muzzleZ: -0.36, sideRailX: 0.024, sideRailZ: -0.2, railY: 0.074, railZ: -0.08, charmPos: [-0.026, -0.02, -0.01] },
  thompson: { barrelY: 0.032, muzzleZ: -0.72, sideRailX: 0.038, sideRailZ: -0.34, railY: 0.078, railZ: -0.06, charmPos: [-0.04, 0.01, 0.02] },
  mp40: { barrelY: 0.028, muzzleZ: -0.7, sideRailX: 0.034, sideRailZ: -0.32, railY: 0.072, railZ: -0.06, charmPos: [-0.036, 0.01, 0.02] },
  ppsh41: { barrelY: 0.032, muzzleZ: -0.74, sideRailX: 0.038, sideRailZ: -0.36, railY: 0.076, railZ: -0.06, charmPos: [-0.04, 0.012, 0.02] },
  sten: { barrelY: 0.028, muzzleZ: -0.68, sideRailX: 0.032, sideRailZ: -0.3, railY: 0.068, railZ: -0.06, charmPos: [-0.036, 0.008, 0.04] },
  m3grease: { barrelY: 0.028, muzzleZ: -0.62, sideRailX: 0.034, sideRailZ: -0.26, railY: 0.074, railZ: -0.06, charmPos: [-0.036, 0.01, 0.02] },
  m1garand: { barrelY: 0.036, muzzleZ: -0.98, sideRailX: 0.036, sideRailZ: -0.44, railY: 0.078, railZ: -0.08, charmPos: [-0.038, 0.01, 0.04] },
  kar98k: { barrelY: 0.042, muzzleZ: -1.02, sideRailX: 0.034, sideRailZ: -0.42, railY: 0.08, railZ: -0.08, charmPos: [-0.038, 0.01, 0.05] },
  mosin: { barrelY: 0.042, muzzleZ: -1.12, sideRailX: 0.034, sideRailZ: -0.44, railY: 0.08, railZ: -0.08, charmPos: [-0.038, 0.01, 0.05] },
  lee_enfield: { barrelY: 0.04, muzzleZ: -1.0, sideRailX: 0.036, sideRailZ: -0.42, railY: 0.08, railZ: -0.08, charmPos: [-0.038, 0.01, 0.05] },
  stg44: { barrelY: 0.03, muzzleZ: -0.88, sideRailX: 0.038, sideRailZ: -0.36, railY: 0.084, railZ: -0.06, charmPos: [-0.04, 0.012, 0.02] },
  m1carbine: { barrelY: 0.034, muzzleZ: -0.82, sideRailX: 0.034, sideRailZ: -0.36, railY: 0.074, railZ: -0.06, charmPos: [-0.036, 0.01, 0.03] },
  trench_gun: { barrelY: 0.042, muzzleZ: -0.94, sideRailX: 0.038, sideRailZ: -0.5, railY: 0.076, railZ: -0.04, charmPos: [-0.042, 0.016, 0.04] },
  mg42: { barrelY: 0.032, muzzleZ: -1.08, sideRailX: 0.048, sideRailZ: -0.48, railY: 0.09, railZ: -0.06, charmPos: [-0.048, 0.02, 0.05] },
  bar: { barrelY: 0.034, muzzleZ: -1.02, sideRailX: 0.042, sideRailZ: -0.44, railY: 0.086, railZ: -0.06, charmPos: [-0.042, 0.016, 0.04] },
  bren: { barrelY: 0.034, muzzleZ: -0.98, sideRailX: 0.044, sideRailZ: -0.44, railY: 0.088, railZ: -0.06, charmPos: [-0.044, 0.018, 0.04] },
  dp28: { barrelY: 0.034, muzzleZ: -1.06, sideRailX: 0.044, sideRailZ: -0.46, railY: 0.115, railZ: -0.08, charmPos: [-0.044, 0.016, 0.04] },
  springfield: { barrelY: 0.044, muzzleZ: -1.04, sideRailX: 0.036, sideRailZ: -0.42, railY: 0.086, railZ: -0.08, charmPos: [-0.038, 0.012, 0.05] },
  ptrs41: { barrelY: 0.048, muzzleZ: -1.38, sideRailX: 0.048, sideRailZ: -0.56, railY: 0.094, railZ: -0.08, charmPos: [-0.048, 0.016, 0.06] },
};

function attachWeaponDecorations(
  gp: THREE.Group,
  weaponId: WeaponId,
  mats: WeaponMatSet,
  decor: WeaponDecorationConfig,
  showLaserBeam: boolean,
  isSoftwareGl: boolean
): void {
  const anchor = WEAPON_DECOR_ANCHORS[weaponId];
  const isPistol =
    weaponId === 'pistol' ||
    weaponId === 'usp_silenced' ||
    weaponId === 'revolver' ||
    weaponId === 'deagle' ||
    weaponId === 'luger' ||
    weaponId === 'm1911' ||
    weaponId === 'walther_p38' ||
    weaponId === 'tt33';

  // 1. Muzzle Attachment
  if (decor.muzzle === 'suppressor') {
    const r = isPistol ? 0.02 : 0.028;
    const len = isPistol ? 0.16 : 0.22;
    addLatheBarrel(
      gp,
      [
        [r * 0.8, 0],
        [r, 0.015],
        [r, len - 0.01],
        [r * 0.85, len],
        [r * 0.5, len],
      ],
      mats.darkSteel,
      0,
      anchor.barrelY,
      anchor.muzzleZ - 0.01,
      16
    );
    addCyl(gp, r * 1.04, r * 1.04, 0.018, mats.gunmetal, 0, anchor.barrelY, anchor.muzzleZ - len * 0.45, 14);
  } else if (decor.muzzle === 'compensator') {
    const compW = isPistol ? 0.032 : 0.04;
    const compH = isPistol ? 0.034 : 0.042;
    const compLen = isPistol ? 0.068 : 0.088;
    const cz = anchor.muzzleZ - compLen * 0.48;
    addBox(gp, compW, compH, compLen, mats.darkSteel, 0, anchor.barrelY, cz);
    addBox(gp, compW * 1.08, compH * 0.55, 0.014, mats.gunmetal, 0, anchor.barrelY, anchor.muzzleZ - 0.008);
    // Machined gas vents
    for (let i = 0; i < 3; i++) {
      const vz = anchor.muzzleZ - 0.024 - i * (compLen * 0.24);
      addBox(gp, compW * 1.04, 0.009, 0.01, mats.chrome, 0, anchor.barrelY + compH * 0.36, vz);
      addBox(gp, compW * 1.08, 0.014, 0.009, mats.polymerGrip, 0, anchor.barrelY, vz);
    }
  } else if (decor.muzzle === 'bayonet') {
    const by = anchor.barrelY - 0.042;
    const bz = anchor.muzzleZ + 0.04;
    addBox(gp, 0.02, 0.032, 0.07, mats.darkSteel, 0, by + 0.01, bz + 0.02);
    addBox(gp, 0.012, 0.042, 0.016, mats.darkSteel, 0, by, bz - 0.02);
    const blade = extrudeSideProfile(
      [
        [0, 0.012],
        [0.19, 0.004],
        [0.24, -0.012],
        [0.16, -0.02],
        [0, -0.016],
      ],
      0.007,
      mats.chrome,
      0.001
    );
    blade.position.set(0, by, bz - 0.025);
    gp.add(blade);
  } else if (decor.muzzle === 'muzzle_brake') {
    const bw = isPistol ? 0.044 : 0.056;
    const bh = isPistol ? 0.036 : 0.046;
    const bl = isPistol ? 0.075 : 0.11;
    addBox(gp, bw, bh, bl, mats.darkSteel, 0, anchor.barrelY, anchor.muzzleZ - bl * 0.5);
    for (let i = 0; i < 2; i++) {
      const vz = anchor.muzzleZ - 0.03 - i * 0.042;
      addBox(gp, bw * 1.06, bh * 0.58, 0.018, mats.polymerGrip, 0, anchor.barrelY, vz);
    }
    addBox(gp, bw * 0.9, 0.008, bl * 0.85, mats.gunmetal, 0, anchor.barrelY + bh * 0.5, anchor.muzzleZ - bl * 0.5);
  } else if (decor.muzzle === 'flash_hider') {
    const r = isPistol ? 0.014 : 0.019;
    addCyl(gp, r * 1.15, r * 0.95, 0.075, mats.darkSteel, 0, anchor.barrelY, anchor.muzzleZ - 0.038, 12);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      addBox(
        gp,
        0.006,
        0.006,
        0.052,
        mats.gunmetal,
        Math.cos(a) * r,
        anchor.barrelY + Math.sin(a) * r,
        anchor.muzzleZ - 0.068
      );
    }
  }

  // 1B. Tactical Side/Under-Rail Systems (PEQ-15 Laser & SureFire Weapon Light)
  const laserHex = getLaserColorHex(decor.tactical);
  const withTacLight = hasWeaponTacLight(decor.tactical);
  const baseSideX = isPistol ? 0 : anchor.sideRailX;
  const baseSideY = isPistol ? anchor.barrelY - 0.056 : anchor.barrelY + 0.004;
  const baseSideZ = anchor.sideRailZ;

  if (laserHex !== null) {
    // When paired with tactical light, PEQ sits slightly higher/inboard and light sits lower/outboard
    const lx = withTacLight && !isPistol ? baseSideX * 0.85 : baseSideX;
    const ly = withTacLight ? (isPistol ? baseSideY - 0.012 : baseSideY + 0.02) : baseSideY;
    const lz = baseSideZ;

    // PEQ-15 polymer/aluminum chassis + rail mount + selector dial + turret knobs
    addBox(gp, 0.03, 0.026, 0.088, mats.darkSteel, lx, ly, lz);
    addBox(gp, 0.034, 0.014, 0.046, mats.tan, lx, ly + 0.003, lz - 0.01);
    // Turret adjuster cap & mode switch dial
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.009, 10), mats.gunmetal);
    turret.position.set(lx, ly + 0.017, lz - 0.012);
    gp.add(turret);
    // Status LED indicator on rear face (faces player in 1st-person)
    const statusLedMat = pbrMat(laserHex, {
      roughness: 0.25,
      emissive: laserHex,
      emissiveIntensity: 1.5,
    });
    addBox(gp, 0.006, 0.005, 0.004, statusLedMat, lx - 0.005, ly + 0.006, lz + 0.045);

    // Front laser emitter shroud + glowing diode aperture
    const laserEmitterMat = pbrMat(laserHex, {
      roughness: 0.15,
      emissive: laserHex,
      emissiveIntensity: 2.8,
    });
    addCyl(gp, 0.0095, 0.01, 0.016, mats.gunmetal, lx + 0.004, ly, lz - 0.044, 12);
    addCyl(gp, 0.0055, 0.0055, 0.01, laserEmitterMat, lx + 0.004, ly, lz - 0.049, 10);

    gp.userData.laserEmitterMat = laserEmitterMat;
    gp.userData.laserStatusMat = statusLedMat;
    gp.userData.laserOriginLocal = new THREE.Vector3(lx + 0.004, ly, lz - 0.052);

    if (showLaserBeam) {
      const beamLen = 2.15;
      const beamGroup = new THREE.Group();
      beamGroup.position.set(lx + 0.004, ly, lz - 0.052);

      const coreMat = new THREE.MeshBasicMaterial({
        color: laserHex,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0016, beamLen, 6), coreMat);
      core.rotation.x = Math.PI / 2;
      core.position.z = -beamLen / 2;

      const haloMat = new THREE.MeshBasicMaterial({
        color: laserHex,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const halo = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, beamLen, 6), haloMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.z = -beamLen / 2;

      beamGroup.add(core, halo);
      gp.add(beamGroup);
      gp.userData.laserBeam = beamGroup;
    }
  }

  if (withTacLight) {
    const tx = isPistol
      ? laserHex !== null
        ? -0.018
        : 0
      : laserHex !== null
        ? -baseSideX * 0.98
        : baseSideX;
    const ty = isPistol
      ? laserHex !== null
        ? baseSideY + 0.004
        : baseSideY
      : anchor.barrelY - 0.01;
    const tz = anchor.sideRailZ - 0.025;

    // SureFire tactical body + rail clamp + cooling fins + crenellated bezel + reflector lens
    addBox(gp, 0.022, 0.018, 0.042, mats.darkSteel, tx * 0.72, ty, tz + 0.01);
    addCyl(gp, 0.014, 0.014, 0.088, mats.darkSteel, tx, ty, tz, 14);
    // Heat-sink ribs
    for (let i = 0; i < 3; i++) {
      addCyl(gp, 0.017, 0.017, 0.007, mats.gunmetal, tx, ty, tz - 0.024 + i * 0.014, 14);
    }
    // Flared bezel head + chrome reflector cup
    addCyl(gp, 0.019, 0.015, 0.026, mats.darkSteel, tx, ty, tz - 0.052, 16);
    addCyl(gp, 0.016, 0.011, 0.01, mats.chrome, tx, ty, tz - 0.062, 14);

    // Live emissive LED glass lens (toggled dynamically in engine & showcase)
    const tacLightLensMat = new THREE.MeshStandardMaterial({
      color: 0xeef7ff,
      metalness: 0.1,
      roughness: 0.08,
      emissive: 0xdbeafe,
      emissiveIntensity: 0.05,
    });
    addCyl(gp, 0.014, 0.014, 0.005, tacLightLensMat, tx, ty, tz - 0.065, 14);

    // Remote pressure switch on top/side handguard + coiled cable (rifles/SMGs/shotguns)
    if (!isPistol) {
      addBox(gp, 0.02, 0.007, 0.052, mats.polymerGrip, 0, anchor.railY + 0.004, tz + 0.04);
      const cableCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(tx, ty + 0.008, tz + 0.042),
        new THREE.Vector3(tx * 1.18, ty + 0.026, tz + 0.055),
        new THREE.Vector3(tx * 0.55, anchor.railY + 0.002, tz + 0.05),
        new THREE.Vector3(0, anchor.railY + 0.006, tz + 0.042),
      ]);
      gp.add(new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 10, 0.0032, 6, false), mats.polymerGrip));
    }

    gp.userData.tacLightLensMat = tacLightLensMat;
    gp.userData.tacLightOriginLocal = new THREE.Vector3(tx, ty, tz - 0.068);
  }

  // 2. Custom Optic Overlay (when not 'default')
  if (decor.optic === 'red_dot') {
    const oy = anchor.railY + 0.012;
    const oz = anchor.railZ;
    addBox(gp, 0.036, 0.012, 0.062, mats.darkSteel, 0, oy, oz);
    addBox(gp, 0.005, 0.034, 0.022, mats.gunmetal, -0.016, oy + 0.022, oz - 0.012);
    addBox(gp, 0.005, 0.034, 0.022, mats.gunmetal, 0.016, oy + 0.022, oz - 0.012);
    addBox(gp, 0.036, 0.005, 0.022, mats.gunmetal, 0, oy + 0.038, oz - 0.012);
    addBox(gp, 0.028, 0.028, 0.004, glassMat(0xff3344, isSoftwareGl, { opacity: 0.35 }), 0, oy + 0.022, oz - 0.012);
    addBox(
      gp,
      0.005,
      0.005,
      0.006,
      pbrMat(0xff2233, { emissive: 0xff2233, emissiveIntensity: 2.5 }),
      0,
      oy + 0.022,
      oz - 0.008
    );
  } else if (decor.optic === 'holo_amber') {
    const oy = anchor.railY + 0.012;
    const oz = anchor.railZ;
    addBox(gp, 0.048, 0.018, 0.095, mats.darkSteel, 0, oy, oz);
    addBox(gp, 0.008, 0.044, 0.072, mats.gunmetal, -0.022, oy + 0.028, oz);
    addBox(gp, 0.008, 0.044, 0.072, mats.gunmetal, 0.022, oy + 0.028, oz);
    addBox(gp, 0.052, 0.008, 0.072, mats.gunmetal, 0, oy + 0.05, oz);
    addBox(gp, 0.038, 0.036, 0.005, glassMat(0xf59e0b, isSoftwareGl, { opacity: 0.35 }), 0, oy + 0.028, oz - 0.02);
    addBox(
      gp,
      0.008,
      0.008,
      0.006,
      pbrMat(0xfbbf24, { emissive: 0xf59e0b, emissiveIntensity: 2.4 }),
      0,
      oy + 0.028,
      oz - 0.016
    );
  } else if (decor.optic === 'holo_green') {
    const oy = anchor.railY + 0.012;
    const oz = anchor.railZ;
    addBox(gp, 0.048, 0.018, 0.095, mats.darkSteel, 0, oy, oz);
    addBox(gp, 0.008, 0.044, 0.072, mats.gunmetal, -0.022, oy + 0.028, oz);
    addBox(gp, 0.008, 0.044, 0.072, mats.gunmetal, 0.022, oy + 0.028, oz);
    addBox(gp, 0.052, 0.008, 0.072, mats.gunmetal, 0, oy + 0.05, oz);
    addBox(gp, 0.038, 0.036, 0.005, glassMat(0x22c55e, isSoftwareGl, { opacity: 0.35 }), 0, oy + 0.028, oz - 0.02);
    addBox(
      gp,
      0.008,
      0.008,
      0.006,
      pbrMat(0x4ade80, { emissive: 0x22c55e, emissiveIntensity: 2.5 }),
      0,
      oy + 0.028,
      oz - 0.016
    );
  } else if (decor.optic === 'acog_4x') {
    const oy = anchor.railY + 0.042;
    const oz = anchor.railZ;
    addBox(gp, 0.038, 0.032, 0.13, mats.darkSteel, 0, oy - 0.022, oz);
    addCyl(gp, 0.028, 0.022, 0.165, mats.gunmetal, 0, oy + 0.006, oz, 14);
    addBox(gp, 0.012, 0.01, 0.09, pbrMat(0xef4444, { emissive: 0xff2222, emissiveIntensity: 2.1 }), 0, oy + 0.034, oz - 0.008);
    addCyl(gp, 0.024, 0.024, 0.006, mats.opticLens, 0, oy + 0.006, oz - 0.084, 14);
  } else if (decor.optic === 'tac_scope') {
    addScope(gp, mats, anchor.railY + 0.048, anchor.railZ, isPistol ? 0.16 : 0.25, isPistol ? 0.022 : 0.03, false);
  }

  // 3. Charms & Receiver Emblems
  if (decor.charm === 'emblem_tally') {
    const [cx, cy, cz] = anchor.charmPos;
    const plate = addBox(gp, 0.006, 0.036, 0.058, mats.chrome, cx - 0.002, cy, cz);
    const goldMat = mats.brass;
    for (let i = 0; i < 4; i++) {
      addBox(gp, 0.008, 0.024, 0.004, goldMat, cx - 0.003, cy, cz - 0.016 + i * 0.01, 0.14);
    }
    plate.rotation.y = 0;
  } else if (decor.charm !== 'none') {
    const [cx, cy, cz] = anchor.charmPos;
    // Mounting loop
    addBox(gp, 0.014, 0.008, 0.01, mats.chrome, cx + 0.005, cy, cz);
    const charmPivot = new THREE.Group();
    charmPivot.position.set(cx - 0.004, cy - 0.004, cz);
    // Tiny chain stem
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.002, 6, 12), mats.chrome);
    ring.position.y = -0.008;
    charmPivot.add(ring);

    if (decor.charm === 'charm_scp') {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.007, 16), mats.chrome);
      coin.rotation.z = Math.PI / 2;
      coin.position.y = -0.032;
      charmPivot.add(coin);
      const core = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.009, 12),
        pbrMat(0xdc2626, { emissive: 0x991b1b, emissiveIntensity: 0.7 })
      );
      core.rotation.z = Math.PI / 2;
      core.position.y = -0.032;
      charmPivot.add(core);
    } else if (decor.charm === 'charm_173') {
      const concrete = pbrMat(0xbba68c, { roughness: 0.85 });
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), concrete);
      head.scale.set(0.9, 1.15, 0.9);
      head.position.y = -0.024;
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10), concrete);
      body.scale.set(0.85, 1.3, 0.85);
      body.position.y = -0.052;
      const eyeMat = pbrMat(0x111111, { roughness: 0.5 });
      addBox(charmPivot, 0.034, 0.006, 0.006, eyeMat, 0, -0.022, -0.005);
      charmPivot.add(head, body);
    } else if (decor.charm === 'charm_bullet') {
      const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.034, 10), mats.brass);
      casing.position.y = -0.032;
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.009, 0.02, 10),
        pbrMat(0xb87333, { metalness: 0.9, roughness: 0.2 })
      );
      tip.rotation.x = Math.PI;
      tip.position.y = -0.058;
      charmPivot.add(casing, tip);
    } else if (decor.charm === 'charm_plasma') {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.028), mats.darkSteel);
      frame.position.y = -0.032;
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.016), mats.plasmaCore);
      core.position.y = -0.032;
      charmPivot.add(frame, core);
    } else if (decor.charm === 'charm_keycard') {
      const card = addBox(charmPivot, 0.004, 0.036, 0.052, pbrMat(0x18181b, { metalness: 0.6, roughness: 0.28 }), 0, -0.034, 0);
      addBox(charmPivot, 0.006, 0.009, 0.05, mats.brass, 0, -0.022, 0);
      addBox(charmPivot, 0.006, 0.007, 0.024, pbrMat(0xfacc15, { emissive: 0xeab308, emissiveIntensity: 0.9 }), 0, -0.04, 0.008);
      card.rotation.y = 0;
    } else if (decor.charm === 'charm_dogtag') {
      addBox(charmPivot, 0.004, 0.042, 0.026, mats.chrome, -0.002, -0.034, 0, 0.08, 0.12, 0);
      addBox(charmPivot, 0.004, 0.042, 0.026, mats.gunmetal, 0.004, -0.038, 0.008, -0.06, -0.1, 0);
    } else if (decor.charm === 'charm_bio') {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.006, 16), pbrMat(0xfacc15, { roughness: 0.32 }));
      disc.rotation.z = Math.PI / 2;
      disc.position.y = -0.034;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.004, 6, 12), mats.polymerGrip);
      ring.rotation.y = Math.PI / 2;
      ring.position.y = -0.034;
      charmPivot.add(disc, ring);
    }

    gp.add(charmPivot);
    gp.userData.charmPivot = charmPivot;
  }
}

interface Ww2AccentMats {
  bluedSteel: THREE.MeshPhysicalMaterial;
  parkerized: THREE.MeshStandardMaterial;
  bakelite: THREE.MeshPhysicalMaterial;
  darkWalnut: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  boltBright: THREE.MeshPhysicalMaterial;
  boreDark: THREE.MeshStandardMaterial;
}

let cachedWw2Mats: Ww2AccentMats | null = null;

function getWw2Mats(): Ww2AccentMats {
  if (cachedWw2Mats) return cachedWw2Mats;
  const woodTex = getWoodTexture();
  const gunTex = getGunmetalTexture();
  cachedWw2Mats = {
    bluedSteel: new THREE.MeshPhysicalMaterial({
      color: 0x1c2530,
      metalness: 0.92,
      roughness: 0.24,
      clearcoat: 0.35,
      clearcoatRoughness: 0.18,
      map: gunTex,
    }),
    parkerized: pbrMat(0x3a403c, { metalness: 0.72, roughness: 0.48, map: gunTex }),
    bakelite: new THREE.MeshPhysicalMaterial({
      color: 0x622414,
      metalness: 0.04,
      roughness: 0.42,
      clearcoat: 0.45,
      clearcoatRoughness: 0.26,
    }),
    darkWalnut: pbrMat(0x562f18, { metalness: 0.03, roughness: 0.68, map: woodTex }),
    copper: pbrMat(0xb86f3e, { metalness: 0.9, roughness: 0.24 }),
    leather: pbrMat(0x3b2616, { metalness: 0.02, roughness: 0.86 }),
    boltBright: new THREE.MeshPhysicalMaterial({
      color: 0xdde2e8,
      metalness: 0.96,
      roughness: 0.14,
      clearcoat: 0.4,
      clearcoatRoughness: 0.12,
    }),
    boreDark: pbrMat(0x090a0d, { metalness: 0.15, roughness: 0.9 }),
  };
  return cachedWw2Mats;
}

function addMuzzleBore(
  parent: THREE.Object3D,
  boreMat: THREE.Material,
  radius: number,
  x: number,
  y: number,
  z: number
): void {
  addCyl(parent, radius, radius, 0.006, boreMat, x, y, z, 12);
}

function addSlideSerrations(
  parent: THREE.Object3D,
  width: number,
  height: number,
  zStart: number,
  count: number,
  spacing: number,
  mat: THREE.Material,
  y: number,
  slant = 0.08
): void {
  for (let i = 0; i < count; i++) {
    const sz = zStart + i * spacing;
    addBox(parent, width + 0.0028, height, 0.0038, mat, 0, y, sz, slant);
  }
}

function addCoolingJacket(
  parent: THREE.Object3D,
  rOuter: number,
  rInner: number,
  len: number,
  outerMat: THREE.Material,
  darkMat: THREE.Material,
  innerMat: THREE.Material,
  x: number,
  y: number,
  zCenter: number,
  rings = 7
): void {
  // Recessed dark core barrel
  addCyl(parent, rInner, rInner, len + 0.04, innerMat, x, y, zCenter, 14);
  // Perforated ring bands along length to read unmistakably as slotted cooling vents
  const step = len / rings;
  for (let i = 0; i <= rings; i++) {
    const rz = zCenter - len / 2 + i * step;
    addCyl(parent, rOuter, rOuter, step * 0.42, outerMat, x, y, rz, 16);
  }
  // Longitudinal jacket bridge ribs (top, bottom, left, right)
  for (const ang of [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2]) {
    const rx = x + Math.cos(ang) * (rOuter * 0.88);
    const ry = y + Math.sin(ang) * (rOuter * 0.88);
    addBox(parent, 0.006, 0.006, len, darkMat, rx, ry, zCenter, 0, 0, ang);
  }
  // Solid front & rear collars
  addCyl(parent, rOuter * 1.06, rOuter * 1.06, 0.024, outerMat, x, y, zCenter + len / 2, 16);
  addCyl(parent, rOuter * 1.05, rOuter * 1.05, 0.022, outerMat, x, y, zCenter - len / 2, 16);
}

function addBarrelBands(
  parent: THREE.Object3D,
  zPositions: number[],
  w: number,
  h: number,
  y: number,
  mat: THREE.Material
): void {
  for (const bz of zPositions) {
    addBox(parent, w, h, 0.022, mat, 0, y, bz);
    addBox(parent, w + 0.006, 0.008, 0.012, mat, 0, y - h * 0.25, bz);
  }
}

function addSlingSwivel(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  radius = 0.011
): void {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.0028, 6, 12), mat);
  ring.rotation.y = Math.PI / 2;
  ring.position.set(x, y, z);
  parent.add(ring);
}

function addTangentRearSight(
  parent: THREE.Object3D,
  y: number,
  z: number,
  mat: THREE.Material,
  brightMat: THREE.Material
): void {
  addBox(parent, 0.026, 0.014, 0.056, mat, 0, y, z);
  addBox(parent, 0.02, 0.008, 0.044, brightMat, 0, y + 0.008, z + 0.003, 0.08);
  addBox(parent, 0.024, 0.016, 0.008, mat, 0, y + 0.013, z + 0.022);
}

function addFrontBladeSight(
  parent: THREE.Object3D,
  y: number,
  z: number,
  mat: THREE.Material,
  hooded = false,
  hoodRadius = 0.013
): void {
  addBox(parent, 0.018, 0.016, 0.024, mat, 0, y, z);
  addBox(parent, 0.005, 0.022, 0.012, mat, 0, y + 0.015, z);
  if (hooded) {
    const hood = new THREE.Mesh(new THREE.TorusGeometry(hoodRadius, 0.0026, 6, 16, Math.PI * 1.45), mat);
    hood.rotation.z = -Math.PI * 0.22;
    hood.position.set(0, y + 0.016, z);
    parent.add(hood);
  }
}

function addPistolGripPanels(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  y: number,
  z: number,
  tilt: number,
  panelMat: THREE.Material,
  screwMat: THREE.Material
): void {
  for (const side of [-1, 1]) {
    addBox(parent, 0.007, h, d, panelMat, side * (w / 2 + 0.002), y, z, tilt);
    for (const dy of [-h * 0.28, h * 0.28]) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.004, 8), screwMat);
      s.rotation.z = Math.PI / 2;
      s.position.set(side * (w / 2 + 0.006), y + dy * Math.cos(tilt), z - dy * Math.sin(tilt));
      parent.add(s);
    }
  }
}

function addCartridgeBelt(
  parent: THREE.Object3D,
  count: number,
  xStart: number,
  yStart: number,
  z: number,
  brassMat: THREE.Material,
  copperMat: THREE.Material,
  linkMat: THREE.Material
): void {
  for (let i = 0; i < count; i++) {
    const bx = xStart - i * 0.011;
    const by = yStart - Math.pow(i * 0.16, 1.8) * 0.07;
    const roll = -0.32 - i * 0.09;
    const g = new THREE.Group();
    g.position.set(bx, by, z);
    g.rotation.z = roll;
    addCyl(g, 0.0052, 0.0058, 0.044, brassMat, 0, 0, 0.012, 8);
    addCyl(g, 0.0012, 0.0048, 0.02, copperMat, 0, 0, -0.02, 8);
    addBox(g, 0.013, 0.004, 0.016, linkMat, 0, 0.004, 0.004);
    parent.add(g);
  }
}

function addScrewPins(
  parent: THREE.Object3D,
  coords: [number, number, number][],
  mat: THREE.Material,
  r = 0.004
): void {
  for (const [px, py, pz] of coords) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.005, 8), mat);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(px, py, pz);
    parent.add(pin);
  }
}

function addWw2Scope(
  parent: THREE.Object3D,
  steelMat: THREE.Material,
  brassMat: THREE.Material,
  lensMat: THREE.Material,
  y: number,
  z: number,
  len: number,
  radius: number
): void {
  // Vintage slender steel mounts with thumbscrew rings
  for (const mz of [z - len * 0.24, z + len * 0.2]) {
    addBox(parent, radius * 0.72, 0.052, 0.022, steelMat, 0, y - radius * 1.25, mz);
    addCyl(parent, radius * 1.22, radius * 1.22, 0.026, steelMat, 0, y, mz, 14);
    addCyl(parent, 0.006, 0.006, 0.022, brassMat, radius * 1.25, y - 0.018, mz, 8);
  }
  addLatheBarrel(
    parent,
    [
      [radius * 0.94, -len * 0.5],
      [radius * 0.96, -len * 0.3],
      [radius * 0.72, -len * 0.16],
      [radius * 0.72, len * 0.22],
      [radius * 1.12, len * 0.38],
      [radius * 1.15, len * 0.5],
      [radius * 1.0, len * 0.5],
    ],
    steelMat,
    0,
    y,
    z,
    18
  );
  // Brass elevation & windage turret drums
  const el = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.36, radius * 0.36, 0.024, 12), brassMat);
  el.position.set(0, y + radius * 0.85, z);
  parent.add(el);
  const wd = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.32, radius * 0.32, 0.022, 12), brassMat);
  wd.rotation.z = Math.PI / 2;
  wd.position.set(radius * 0.82, y, z);
  parent.add(wd);
  addCyl(parent, radius * 0.98, radius * 0.98, 0.006, lensMat, 0, y, z - len * 0.502, 16);
  addCyl(parent, radius * 0.86, radius * 0.86, 0.006, lensMat, 0, y, z + len * 0.502, 16);
}

function addSculptedRifleStock(
  parent: THREE.Object3D,
  pts: [number, number][],
  thickness: number,
  woodMat: THREE.Material,
  buttplateMat: THREE.Material,
  buttZ: number,
  buttY: number,
  buttH: number,
  swivelMat: THREE.Material
): void {
  const stock = extrudeSideProfile(pts, thickness, woodMat, 0.006);
  parent.add(stock);
  // Fitted metal/brass buttplate wrapping the rear of the stock
  addBox(parent, thickness + 0.008, buttH, 0.016, buttplateMat, 0, buttY, buttZ);
  addSlingSwivel(parent, 0, buttY - buttH * 0.42, buttZ - 0.09, swivelMat);
}

export function buildWeaponModel(
  weaponId: WeaponId,
  isSoftwareGl = false,
  custom?: WeaponCustomOpts
): THREE.Group {
  const mats = createWeaponMaterials(isSoftwareGl);
  const patId: WeaponPatternId = custom?.pattern ?? 'standard';
  const patMat = getPatternMaterial(patId);
  const bodyGunmetal = patMat || mats.gunmetal;
  const bodyDarkSteel = patMat || mats.darkSteel;
  const bodyPolymer = patMat || mats.polymer;
  const bodyWood = patMat || mats.wood;
  const bodyOlive = patMat || mats.olive;
  const bodyTan = patMat || mats.tan;
  const bodyChrome = patMat || mats.chrome;
  const bodyWhite = patMat || mats.whiteCoat;

  const gp = new THREE.Group();

  switch (weaponId) {
    case 'pistol': {
      // Tactical USP / Glock style pistol
      const frame = extrudeSideProfile(
        [
          [-0.04, 0.01],
          [0.27, 0.01],
          [0.27, -0.028],
          [0.08, -0.028],
          [0.05, -0.155],
          [-0.015, -0.155],
          [-0.04, -0.04],
        ],
        0.046,
        mats.polymer,
        0.003
      );
      gp.add(frame);
      // Textured grip panels
      addBox(gp, 0.052, 0.1, 0.052, mats.polymerGrip, 0, -0.09, -0.018, 0.22);
      // Magazine baseplate
      addBox(gp, 0.048, 0.016, 0.058, mats.magBlack, 0, -0.162, -0.005, 0.22);
      // Slide group (animatable)
      const slide = new THREE.Group();
      const slideMesh = extrudeSideProfile(
        [
          [-0.042, 0.012],
          [0.272, 0.012],
          [0.265, 0.065],
          [-0.025, 0.065],
        ],
        0.05,
        bodyGunmetal,
        0.004
      );
      slide.add(slideMesh);
      // Ejection port + barrel hood
      addBox(slide, 0.044, 0.016, 0.065, mats.chrome, 0.006, 0.058, -0.13);
      // Tritium 3-dot sights
      addBox(slide, 0.012, 0.018, 0.014, mats.darkSteel, 0, 0.072, -0.255);
      addBox(slide, 0.008, 0.008, 0.008, mats.tritium, 0, 0.078, -0.254);
      addBox(slide, 0.028, 0.016, 0.016, mats.darkSteel, 0, 0.072, 0.015);
      addBox(slide, 0.006, 0.006, 0.006, mats.tritium, -0.009, 0.076, 0.02);
      addBox(slide, 0.006, 0.006, 0.006, mats.tritium, 0.009, 0.076, 0.02);
      gp.add(slide);
      gp.userData.slide = slide;
      // Threaded barrel & recoil spring guide
      addCyl(gp, 0.014, 0.014, 0.06, mats.darkSteel, 0, 0.04, -0.295, 12);
      addCyl(gp, 0.01, 0.01, 0.04, mats.gunmetal, 0, 0.01, -0.275, 10);
      addPicatinnyRail(gp, 0.09, 0.04, mats.polymer, 0, -0.032, -0.21);
      addTriggerGuard(gp, mats.polymer, -0.028, -0.1, 0.9);
      break;
    }

    case 'revolver': {
      // Classic .357 Python
      const frame = extrudeSideProfile(
        [
          [-0.03, 0.04],
          [0.14, 0.045],
          [0.14, -0.035],
          [0.01, -0.035],
          [-0.05, -0.01],
        ],
        0.044,
        bodyGunmetal,
        0.004
      );
      gp.add(frame);
      // Curved walnut grip
      const grip = extrudeSideProfile(
        [
          [-0.01, -0.025],
          [0.035, -0.025],
          [0.005, -0.175],
          [-0.07, -0.16],
        ],
        0.048,
        mats.wood,
        0.006
      );
      gp.add(grip);
      // Fluted 6-shot cylinder
      const cylGroup = new THREE.Group();
      cylGroup.position.set(0, 0.018, -0.075);
      addCyl(cylGroup, 0.048, 0.048, 0.095, bodyGunmetal, 0, 0, 0, 12);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addCyl(cylGroup, 0.012, 0.012, 0.098, mats.darkSteel, Math.cos(a) * 0.038, Math.sin(a) * 0.038, 0, 8);
        addCyl(cylGroup, 0.011, 0.011, 0.012, mats.brass, Math.cos(a) * 0.027, Math.sin(a) * 0.027, 0.046, 8);
      }
      gp.add(cylGroup);
      gp.userData.cylinder = cylGroup;
      // Heavy ventilated-rib barrel
      addCyl(gp, 0.018, 0.02, 0.28, bodyGunmetal, 0, 0.045, -0.28, 12);
      addBox(gp, 0.024, 0.022, 0.27, bodyGunmetal, 0, 0.02, -0.275); // Underlug shroud
      addBox(gp, 0.018, 0.014, 0.27, mats.darkSteel, 0, 0.068, -0.275); // Top rib
      addBox(gp, 0.01, 0.018, 0.025, mats.tritium, 0, 0.082, -0.4); // Front ramp sight
      // Hammer
      addBox(gp, 0.014, 0.035, 0.025, mats.chrome, 0, 0.055, 0.04, -0.5);
      addTriggerGuard(gp, mats.gunmetal, -0.035, -0.055, 0.95);
      break;
    }

    case 'deagle': {
      // Desert Eagle .50 AE brushed chrome
      const frame = extrudeSideProfile(
        [
          [-0.04, 0.015],
          [0.33, 0.015],
          [0.33, -0.03],
          [0.11, -0.03],
          [0.075, -0.17],
          [-0.005, -0.17],
          [-0.045, -0.045],
        ],
        0.052,
        bodyChrome,
        0.004
      );
      gp.add(frame);
      addBox(gp, 0.058, 0.11, 0.06, mats.polymerGrip, 0, -0.1, -0.018, 0.2);
      addBox(gp, 0.054, 0.018, 0.064, mats.darkSteel, 0, -0.175, -0.006, 0.2);
      // Heavy fixed triangular barrel
      addBox(gp, 0.046, 0.045, 0.26, bodyChrome, 0, 0.05, -0.22);
      addBox(gp, 0.032, 0.02, 0.24, mats.darkSteel, 0, 0.076, -0.22); // Top rib rail
      // Rear reciprocating slide
      const slide = new THREE.Group();
      const slideMesh = extrudeSideProfile(
        [
          [-0.045, 0.016],
          [0.16, 0.016],
          [0.16, 0.075],
          [-0.03, 0.075],
        ],
        0.054,
        bodyChrome,
        0.004
      );
      slide.add(slideMesh);
      addBox(slide, 0.018, 0.018, 0.02, mats.darkSteel, 0, 0.088, 0.025);
      addBox(slide, 0.058, 0.014, 0.024, mats.darkSteel, 0, 0.06, 0.02); // Safety
      gp.add(slide);
      gp.userData.slide = slide;
      addBox(gp, 0.012, 0.022, 0.018, mats.tritium, 0, 0.09, -0.335);
      addCyl(gp, 0.019, 0.019, 0.04, mats.darkSteel, 0, 0.05, -0.355, 12);
      addTriggerGuard(gp, mats.chrome, -0.03, -0.115, 1.0);
      break;
    }

    case 'smg': {
      // MP5A3 Tactical SMG with suppressor & curved mag
      const upper = extrudeSideProfile(
        [
          [-0.08, 0.0],
          [0.34, 0.0],
          [0.34, 0.085],
          [-0.08, 0.085],
        ],
        0.064,
        bodyDarkSteel,
        0.005
      );
      gp.add(upper);
      // Lower polymer trigger group & grip
      const lower = extrudeSideProfile(
        [
          [-0.075, 0.0],
          [0.16, 0.0],
          [0.16, -0.04],
          [0.035, -0.04],
          [0.01, -0.16],
          [-0.045, -0.16],
          [-0.07, -0.04],
        ],
        0.058,
        mats.polymer,
        0.004
      );
      gp.add(lower);
      // Ribbed forearm handguard
      addCyl(gp, 0.034, 0.038, 0.22, bodyPolymer, 0, 0.018, -0.36, 12);
      // Cocking tube above handguard
      addCyl(gp, 0.018, 0.018, 0.24, mats.gunmetal, 0, 0.068, -0.35, 10);
      addBox(gp, 0.032, 0.012, 0.014, mats.darkSteel, -0.025, 0.074, -0.42, 0, 0, 0.3);
      // Suppressor
      addLatheBarrel(
        gp,
        [
          [0.022, 0],
          [0.03, 0.02],
          [0.03, 0.22],
          [0.025, 0.23],
          [0.016, 0.23],
        ],
        mats.darkSteel,
        0,
        0.028,
        -0.46,
        16
      );
      // Curved MP5 banana magazine
      const magCurve = extrudeSideProfile(
        [
          [0.15, -0.03],
          [0.205, -0.03],
          [0.235, -0.14],
          [0.275, -0.25],
          [0.225, -0.26],
          [0.18, -0.14],
        ],
        0.038,
        mats.magBlack,
        0.003
      );
      gp.add(magCurve);
      gp.userData.mag = magCurve;
      // Collapsing wire stock
      addBox(gp, 0.014, 0.016, 0.26, mats.gunmetal, -0.032, 0.03, 0.2);
      addBox(gp, 0.014, 0.016, 0.26, mats.gunmetal, 0.032, 0.03, 0.2);
      addBox(gp, 0.072, 0.12, 0.03, mats.polymer, 0, 0.0, 0.33);
      // Hooded front sight + rail + compact red dot
      addCyl(gp, 0.018, 0.018, 0.025, mats.darkSteel, 0, 0.09, -0.44, 12);
      addPicatinnyRail(gp, 0.2, 0.044, mats.darkSteel, 0, 0.09, -0.12);
      addHoloSight(gp, mats, 0.105, -0.12);
      addTriggerGuard(gp, mats.polymer, -0.04, -0.08, 0.95);
      break;
    }

    case 'rifle': {
      // M4A1 Tactical Carbine
      const receiver = extrudeSideProfile(
        [
          [-0.1, -0.03],
          [0.22, -0.03],
          [0.22, 0.075],
          [-0.1, 0.075],
        ],
        0.064,
        bodyGunmetal,
        0.005
      );
      gp.add(receiver);
      // Pistol grip
      addBox(gp, 0.048, 0.135, 0.052, mats.polymerGrip, 0, -0.095, 0.02, 0.26);
      // STANAG curved magazine
      const mag = extrudeSideProfile(
        [
          [0.12, -0.025],
          [0.195, -0.025],
          [0.205, -0.14],
          [0.225, -0.23],
          [0.155, -0.24],
          [0.13, -0.13],
        ],
        0.046,
        mats.magBlack,
        0.003
      );
      gp.add(mag);
      gp.userData.mag = mag;
      // Quad-rail handguard + Picatinny rail
      addBox(gp, 0.068, 0.074, 0.32, bodyDarkSteel, 0, 0.025, -0.38);
      addPicatinnyRail(gp, 0.62, 0.046, mats.darkSteel, 0, 0.08, -0.23);
      // Angled foregrip
      addBox(gp, 0.044, 0.095, 0.044, mats.polymerGrip, 0, -0.055, -0.42, -0.15);
      // Free-floating barrel + gas block + birdcage flash hider
      addLatheBarrel(
        gp,
        [
          [0.018, 0],
          [0.018, 0.24],
          [0.026, 0.25],
          [0.026, 0.3],
          [0.015, 0.3],
        ],
        mats.darkSteel,
        0,
        0.032,
        -0.54,
        14
      );
      // Front A-frame sight post
      addBox(gp, 0.02, 0.058, 0.035, mats.darkSteel, 0, 0.065, -0.58);
      // Buffer tube & crane stock
      addCyl(gp, 0.024, 0.024, 0.28, mats.gunmetal, 0, 0.03, 0.23, 12);
      const stock = extrudeSideProfile(
        [
          [-0.36, -0.09],
          [-0.14, 0.0],
          [-0.14, 0.055],
          [-0.36, 0.055],
        ],
        0.058,
        bodyPolymer,
        0.005
      );
      gp.add(stock);
      addHoloSight(gp, mats, 0.095, -0.12);
      addTriggerGuard(gp, mats.gunmetal, -0.03, -0.065, 1.0);
      break;
    }

    case 'ak': {
      // AK-47 with stamped steel receiver & laminated wood furniture
      const receiver = extrudeSideProfile(
        [
          [-0.11, -0.03],
          [0.2, -0.03],
          [0.19, 0.065],
          [-0.1, 0.065],
        ],
        0.066,
        bodyGunmetal,
        0.004
      );
      gp.add(receiver);
      // Ribbed dust cover
      addCyl(gp, 0.033, 0.033, 0.29, bodyDarkSteel, 0, 0.048, -0.045, 12);
      // Charging handle
      addBox(gp, 0.045, 0.016, 0.022, mats.chrome, 0.042, 0.04, -0.06);
      // Wood pistol grip
      addBox(gp, 0.046, 0.13, 0.05, mats.wood, 0, -0.09, 0.035, 0.28);
      // Wood lower & upper handguard
      addBox(gp, 0.064, 0.055, 0.26, bodyWood, 0, 0.0, -0.33);
      addCyl(gp, 0.026, 0.026, 0.24, bodyWood, 0, 0.048, -0.33, 12);
      // Barrel + gas block + cleaning rod + slanted muzzle brake
      addCyl(gp, 0.016, 0.017, 0.4, mats.darkSteel, 0, 0.022, -0.64, 14);
      addCyl(gp, 0.014, 0.014, 0.14, mats.darkSteel, 0, 0.052, -0.5, 10);
      addCyl(gp, 0.006, 0.006, 0.34, mats.gunmetal, 0, -0.002, -0.6, 8);
      addBox(gp, 0.024, 0.045, 0.03, mats.darkSteel, 0, 0.05, -0.78); // Front sight tower
      addCyl(gp, 0.021, 0.021, 0.055, mats.darkSteel, 0, 0.022, -0.85, 12);
      // Iconic curved banana magazine
      const mag = extrudeSideProfile(
        [
          [0.11, -0.025],
          [0.185, -0.025],
          [0.215, -0.15],
          [0.275, -0.27],
          [0.205, -0.285],
          [0.14, -0.15],
        ],
        0.048,
        mats.magBlack,
        0.004
      );
      gp.add(mag);
      gp.userData.mag = mag;
      // Sloped solid wood stock
      const stock = extrudeSideProfile(
        [
          [-0.4, -0.11],
          [-0.1, -0.03],
          [-0.1, 0.045],
          [-0.4, 0.02],
        ],
        0.054,
        bodyWood,
        0.005
      );
      gp.add(stock);
      addBox(gp, 0.056, 0.125, 0.016, mats.darkSteel, 0, -0.045, 0.4); // Buttplate
      addTriggerGuard(gp, mats.gunmetal, -0.03, -0.06, 1.0);
      break;
    }

    case 'shotgun': {
      // M870 Pump-Action Shotgun with moving walnut forend & side shell saddle
      const receiver = extrudeSideProfile(
        [
          [-0.1, -0.035],
          [0.2, -0.035],
          [0.2, 0.07],
          [-0.08, 0.07],
        ],
        0.072,
        bodyGunmetal,
        0.006
      );
      gp.add(receiver);
      // Side shell saddle (4 red 12ga shells with brass heads)
      addBox(gp, 0.014, 0.068, 0.16, mats.darkSteel, -0.042, 0.015, -0.05);
      for (let i = 0; i < 4; i++) {
        const sz = -0.105 + i * 0.036;
        const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.055, 10), mats.shellRed);
        sh.position.set(-0.052, 0.015, sz);
        gp.add(sh);
        const br = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.016, 10), mats.brass);
        br.position.set(-0.052, 0.038, sz);
        gp.add(br);
      }
      // Barrel & tubular under-barrel magazine
      addCyl(gp, 0.022, 0.024, 0.68, mats.darkSteel, 0, 0.042, -0.54, 14);
      addCyl(gp, 0.02, 0.02, 0.56, mats.gunmetal, 0, -0.008, -0.48, 12);
      addBox(gp, 0.016, 0.012, 0.66, mats.darkSteel, 0, 0.068, -0.53); // Vent rib
      addBox(gp, 0.01, 0.016, 0.014, mats.brass, 0, 0.08, -0.85); // Brass bead sight
      addBox(gp, 0.046, 0.065, 0.03, mats.darkSteel, 0, 0.018, -0.74); // Barrel clamp
      // Animated Pump Forend
      const pump = new THREE.Group();
      pump.position.set(0, -0.012, -0.42);
      const pumpBody = addCyl(pump, 0.036, 0.036, 0.22, mats.wood, 0, 0, 0, 12);
      pumpBody.scale.set(1.15, 1, 1);
      for (let i = -3; i <= 3; i++) {
        addCyl(pump, 0.039, 0.039, 0.012, mats.darkSteel, 0, 0, i * 0.026, 12);
      }
      gp.add(pump);
      gp.userData.pump = pump;
      // Classic semi-pistol-grip walnut stock
      const stock = extrudeSideProfile(
        [
          [-0.42, -0.14],
          [-0.1, -0.035],
          [-0.08, 0.03],
          [-0.42, 0.0],
        ],
        0.058,
        bodyWood,
        0.006
      );
      gp.add(stock);
      addBox(gp, 0.06, 0.135, 0.024, mats.polymerGrip, 0, -0.07, 0.43); // Recoil pad
      addTriggerGuard(gp, mats.gunmetal, -0.035, -0.055, 1.0);
      break;
    }

    case 'lmg': {
      // M249 SAW Squad Automatic Weapon with 100rd ammo box & brass belt
      const receiver = extrudeSideProfile(
        [
          [-0.14, -0.03],
          [0.32, -0.03],
          [0.32, 0.09],
          [-0.14, 0.09],
        ],
        0.082,
        bodyGunmetal,
        0.005
      );
      gp.add(receiver);
      // Perforated heat shield & barrel
      addBox(gp, 0.074, 0.075, 0.34, bodyDarkSteel, 0, 0.02, -0.48);
      addLatheBarrel(
        gp,
        [
          [0.022, 0],
          [0.022, 0.22],
          [0.028, 0.24],
          [0.028, 0.3],
          [0.018, 0.31],
        ],
        mats.darkSteel,
        0,
        0.032,
        -0.65,
        14
      );
      // Carry handle
      addBox(gp, 0.02, 0.04, 0.02, mats.darkSteel, 0.038, 0.1, -0.35);
      addCyl(gp, 0.015, 0.015, 0.14, mats.polymerGrip, 0.055, 0.12, -0.28, 10);
      // 100-round olive ammo box & visible brass linked belt
      addBox(gp, 0.145, 0.155, 0.16, mats.olive, -0.02, -0.14, -0.14);
      for (let i = 0; i < 6; i++) {
        addCyl(gp, 0.008, 0.008, 0.048, mats.brass, -0.062, -0.06 + i * 0.019, -0.11, 8).rotation.set(0, Math.PI / 2, 0);
      }
      // Grip, top rail, rear sight, tubular stock, bipod
      addBox(gp, 0.05, 0.13, 0.055, mats.polymerGrip, 0, -0.09, 0.05, 0.22);
      addPicatinnyRail(gp, 0.24, 0.052, mats.darkSteel, 0, 0.095, -0.04);
      addHoloSight(gp, mats, 0.112, -0.04);
      addCyl(gp, 0.018, 0.018, 0.28, mats.gunmetal, 0, 0.04, 0.27, 10);
      addCyl(gp, 0.015, 0.015, 0.26, mats.gunmetal, 0, -0.04, 0.27, 10);
      addBox(gp, 0.065, 0.13, 0.035, mats.polymer, 0, 0.0, 0.41);
      addBipod(gp, mats, -0.035, -0.62, false);
      addTriggerGuard(gp, mats.gunmetal, -0.03, -0.05, 1.0);
      break;
    }

    case 'dmr': {
      // MK14 EBR / SVD Precision Designated Marksman Rifle
      const receiver = extrudeSideProfile(
        [
          [-0.12, -0.03],
          [0.24, -0.03],
          [0.24, 0.068],
          [-0.12, 0.068],
        ],
        0.066,
        bodyGunmetal,
        0.005
      );
      gp.add(receiver);
      // Walnut handguard + stock with cheek riser
      addBox(gp, 0.066, 0.065, 0.34, bodyWood, 0, 0.0, -0.4);
      const stock = extrudeSideProfile(
        [
          [-0.44, -0.11],
          [-0.12, -0.03],
          [-0.12, 0.045],
          [-0.44, 0.035],
        ],
        0.056,
        bodyWood,
        0.005
      );
      gp.add(stock);
      addBox(gp, 0.058, 0.035, 0.16, mats.polymerGrip, 0, 0.055, 0.28); // Cheek pad
      addBox(gp, 0.046, 0.13, 0.052, mats.wood, 0, -0.09, 0.04, 0.26);
      // 10-round mag
      const dmrMag = addBox(gp, 0.046, 0.12, 0.09, mats.magBlack, 0, -0.085, -0.14, -0.1);
      gp.userData.mag = dmrMag;
      // Long match barrel + muzzle brake
      addLatheBarrel(
        gp,
        [
          [0.017, 0],
          [0.017, 0.36],
          [0.025, 0.37],
          [0.025, 0.43],
          [0.015, 0.44],
        ],
        mats.darkSteel,
        0,
        0.026,
        -0.57,
        14
      );
      addPicatinnyRail(gp, 0.32, 0.044, mats.darkSteel, 0, 0.072, -0.1);
      addScope(gp, mats, 0.125, -0.12, 0.34, 0.034, false);
      addBipod(gp, mats, -0.04, -0.54, false);
      addTriggerGuard(gp, mats.gunmetal, -0.03, -0.065, 1.0);
      break;
    }

    case 'sniper': {
      // AWM .338 Lapua Magnum Sniper Rifle
      const chassis = extrudeSideProfile(
        [
          [-0.44, -0.11],
          [-0.24, -0.11],
          [-0.18, -0.04],
          [-0.08, -0.04],
          [-0.04, -0.15],
          [0.04, -0.15],
          [0.08, -0.04],
          [0.42, -0.04],
          [0.42, 0.045],
          [-0.44, 0.045],
        ],
        0.064,
        bodyOlive,
        0.006
      );
      gp.add(chassis);
      // Thumbhole cut accent & cheekpiece
      addBox(gp, 0.068, 0.04, 0.18, mats.polymerGrip, 0, 0.058, 0.28);
      addBox(gp, 0.066, 0.14, 0.025, mats.polymerGrip, 0, -0.03, 0.445);
      // Steel bolt-action receiver & bolt handle
      addCyl(gp, 0.028, 0.028, 0.3, mats.darkSteel, 0, 0.052, -0.1, 14);
      const bolt = new THREE.Group();
      addCyl(bolt, 0.012, 0.012, 0.04, mats.chrome, 0.032, 0.052, -0.02, 10);
      addBox(bolt, 0.045, 0.014, 0.014, mats.chrome, 0.052, 0.04, -0.02, 0, 0, -0.45);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), mats.darkSteel);
      knob.position.set(0.072, 0.03, -0.02);
      bolt.add(knob);
      gp.add(bolt);
      gp.userData.bolt = bolt;
      // Heavy free-floating barrel + dual-baffle muzzle brake
      addLatheBarrel(
        gp,
        [
          [0.022, 0],
          [0.018, 0.48],
          [0.03, 0.49],
          [0.03, 0.56],
          [0.016, 0.57],
        ],
        mats.darkSteel,
        0,
        0.052,
        -0.42,
        16
      );
      // Magazine
      const sniperMag = addBox(gp, 0.048, 0.095, 0.105, mats.magBlack, 0, -0.078, -0.15);
      gp.userData.mag = sniperMag;
      // High-power 50mm sniper scope
      addPicatinnyRail(gp, 0.24, 0.044, mats.darkSteel, 0, 0.082, -0.1);
      addScope(gp, mats, 0.145, -0.12, 0.42, 0.04, true);
      addBipod(gp, mats, -0.045, -0.45, true);
      addTriggerGuard(gp, mats.darkSteel, -0.04, -0.06, 1.0);
      break;
    }

    case 'p90': {
      // FN P90 Bullpup PDW with transparent horizontal top 50-round magazine
      // Upper spine + bullpup rear stock
      const hull = extrudeSideProfile(
        [
          [-0.28, -0.11],
          [-0.08, -0.11],
          [-0.05, -0.03],
          [0.06, -0.03],
          [0.09, -0.1],
          [0.24, -0.1],
          [0.27, 0.015],
          [0.22, 0.052],
          [-0.28, 0.052],
        ],
        0.064,
        bodyPolymer,
        0.005
      );
      gp.add(hull);
      // Forward trigger bridge & handguard shroud
      addBox(gp, 0.062, 0.075, 0.12, mats.polymerGrip, 0, -0.055, -0.22, 0.2);
      addBox(gp, 0.066, 0.125, 0.024, mats.polymerGrip, 0, -0.035, 0.285); // Rubber buttpad
      // Translucent smoked top-mounted 50rd magazine + visible 5.7x28mm brass cartridges inside
      addBox(gp, 0.056, 0.028, 0.29, mats.smokedMag, 0, 0.068, -0.05);
      addBox(gp, 0.058, 0.014, 0.04, mats.magBlack, 0, 0.072, 0.1); // Rear mag latch
      for (let i = 0; i < 11; i++) {
        const cz = -0.175 + i * 0.023;
        const round = new THREE.Mesh(new THREE.CylinderGeometry(0.0048, 0.0048, 0.044, 6), mats.brass);
        round.rotation.z = Math.PI / 2;
        round.position.set(0, 0.067, cz);
        gp.add(round);
      }
      // Raised futuristic sight bridge & integrated reflex sight
      const bridge = extrudeSideProfile(
        [
          [0.18, 0.05],
          [0.29, 0.05],
          [0.25, 0.125],
          [0.19, 0.125],
        ],
        0.046,
        mats.darkSteel,
        0.004
      );
      gp.add(bridge);
      addBox(gp, 0.032, 0.03, 0.006, mats.opticLens, 0, 0.105, -0.24);
      addBox(gp, 0.005, 0.005, 0.006, mats.reticleGlow, 0, 0.105, -0.236);
      // Side mini Picatinny rail + recessed P90 compensator muzzle
      addPicatinnyRail(gp, 0.09, 0.016, mats.darkSteel, 0.036, 0.088, -0.23);
      addLatheBarrel(
        gp,
        [
          [0.016, 0],
          [0.018, 0.05],
          [0.023, 0.06],
          [0.023, 0.115],
          [0.014, 0.115],
        ],
        mats.darkSteel,
        0,
        0.02,
        -0.27,
        14
      );
      addTriggerGuard(gp, mats.polymer, -0.038, -0.155, 0.95);
      break;
    }

    case 'vector': {
      // KRISS Vector .45 ACP (Two-tone FDE Tan + Matte Black Super-V housing)
      const lowerV = extrudeSideProfile(
        [
          [-0.06, -0.02],
          [0.25, -0.02],
          [0.25, -0.11],
          [0.14, -0.16],
          [0.06, -0.135],
          [0.02, -0.03],
        ],
        0.062,
        bodyTan,
        0.004
      );
      gp.add(lowerV);
      // Upper receiver housing
      const upper = extrudeSideProfile(
        [
          [-0.08, -0.02],
          [0.26, -0.02],
          [0.26, 0.078],
          [-0.08, 0.078],
        ],
        0.06,
        bodyDarkSteel,
        0.004
      );
      gp.add(upper);
      // Angled ergonomic pistol grip
      addBox(gp, 0.048, 0.13, 0.052, mats.polymerGrip, 0, -0.095, 0.025, 0.34);
      // Steeply canted extended 25rd .45 magazine
      const mag = extrudeSideProfile(
        [
          [0.14, -0.12],
          [0.205, -0.12],
          [0.16, -0.32],
          [0.1, -0.31],
        ],
        0.04,
        mats.magBlack,
        0.003
      );
      gp.add(mag);
      gp.userData.mag = mag;
      // Vertical tactical foregrip
      addCyl(gp, 0.02, 0.022, 0.11, mats.polymerGrip, 0, -0.18, -0.22, 10);
      // Folding skeletonized stock
      addBox(gp, 0.024, 0.024, 0.27, mats.gunmetal, 0, 0.035, 0.21);
      addBox(gp, 0.02, 0.02, 0.27, mats.gunmetal, 0, -0.04, 0.21, -0.12);
      addBox(gp, 0.042, 0.125, 0.03, bodyTan, 0, -0.005, 0.35);
      // Rectangular Osprey-style suppressor
      const osprey = extrudeSideProfile(
        [
          [0.26, -0.045],
          [0.52, -0.045],
          [0.52, 0.035],
          [0.26, 0.035],
        ],
        0.048,
        mats.darkSteel,
        0.006
      );
      gp.add(osprey);
      addCyl(gp, 0.015, 0.015, 0.02, mats.chrome, 0, 0.005, -0.525, 12);
      // Top Picatinny rail + holographic sight
      addPicatinnyRail(gp, 0.34, 0.046, mats.darkSteel, 0, 0.084, -0.09);
      addHoloSight(gp, mats, 0.098, -0.06);
      addBox(gp, 0.016, 0.018, 0.022, mats.chrome, 0.034, 0.035, -0.14); // Charging handle
      addTriggerGuard(gp, mats.tan, -0.03, -0.055, 0.95);
      break;
    }

    case 'scar': {
      // FN SCAR-H 7.62 NATO (Desert FDE Tan Monolithic Chassis)
      const receiver = extrudeSideProfile(
        [
          [-0.12, -0.032],
          [0.36, -0.032],
          [0.36, 0.074],
          [-0.12, 0.074],
        ],
        0.068,
        bodyTan,
        0.005
      );
      gp.add(receiver);
      // Black polymer grip & lower module accent
      addBox(gp, 0.05, 0.13, 0.054, mats.polymerGrip, 0, -0.095, 0.025, 0.25);
      addBox(gp, 0.074, 0.028, 0.26, mats.darkSteel, 0, 0.02, -0.22); // Side rail trim
      // Straight 20rd steel-tan 7.62x51 magazine
      const scarMag = new THREE.Group();
      addBox(scarMag, 0.048, 0.165, 0.086, mats.tan, 0, -0.105, -0.145, -0.04);
      addBox(scarMag, 0.052, 0.016, 0.092, mats.polymerGrip, 0, -0.19, -0.149, -0.04);
      gp.add(scarMag);
      gp.userData.mag = scarMag;
      // Iconic SCAR "Ugg-boot" folding cheek-riser stock
      const stock = extrudeSideProfile(
        [
          [-0.41, -0.115],
          [-0.27, -0.115],
          [-0.22, -0.03],
          [-0.12, -0.03],
          [-0.12, 0.055],
          [-0.41, 0.05],
        ],
        0.056,
        bodyTan,
        0.005
      );
      gp.add(stock);
      addBox(gp, 0.06, 0.034, 0.15, mats.polymerGrip, 0, 0.06, 0.26); // Adjustable cheek riser
      addBox(gp, 0.06, 0.145, 0.024, mats.polymerGrip, 0, -0.03, 0.42); // Buttpad
      // Heavy 7.62 barrel + gas block + 3-prong flash hider
      addLatheBarrel(
        gp,
        [
          [0.019, 0],
          [0.019, 0.26],
          [0.027, 0.275],
          [0.027, 0.33],
          [0.016, 0.34],
        ],
        mats.darkSteel,
        0,
        0.025,
        -0.37,
        14
      );
      // Angled foregrip + flip-up sights + full Picatinny rail + ACOG tactical scope
      addBox(gp, 0.044, 0.088, 0.046, mats.tan, 0, -0.065, -0.28, -0.22);
      addPicatinnyRail(gp, 0.48, 0.048, mats.darkSteel, 0, 0.082, -0.12);
      addBox(gp, 0.024, 0.038, 0.028, mats.darkSteel, 0, 0.095, -0.34); // Front folding sight
      addScope(gp, mats, 0.132, -0.08, 0.22, 0.03, false);
      addBox(gp, 0.04, 0.016, 0.024, mats.chrome, 0.042, 0.045, -0.12); // Charging handle
      addTriggerGuard(gp, mats.tan, -0.032, -0.065, 1.0);
      break;
    }

    case 'spas12': {
      // SPAS-12 Combat Shotgun with perforated heat shield & top-folding hook stock
      const receiver = extrudeSideProfile(
        [
          [-0.1, -0.038],
          [0.23, -0.038],
          [0.23, 0.072],
          [-0.08, 0.072],
        ],
        0.074,
        bodyDarkSteel,
        0.005
      );
      gp.add(receiver);
      // Pistol grip
      addBox(gp, 0.05, 0.13, 0.056, mats.polymerGrip, 0, -0.095, 0.03, 0.28);
      // Side 5-shell carrier saddle
      addBox(gp, 0.014, 0.068, 0.19, mats.gunmetal, -0.043, 0.014, -0.055);
      for (let i = 0; i < 5; i++) {
        const sz = -0.13 + i * 0.036;
        const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.055, 10), mats.shellRed);
        sh.position.set(-0.053, 0.014, sz);
        gp.add(sh);
        const br = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.016, 10), mats.brass);
        br.position.set(-0.053, 0.038, sz);
        gp.add(br);
      }
      // Heavy barrel + full-length 8rd magazine tube + perforated heat shield
      addCyl(gp, 0.024, 0.026, 0.68, mats.darkSteel, 0, 0.042, -0.56, 14);
      addCyl(gp, 0.022, 0.022, 0.64, mats.gunmetal, 0, -0.008, -0.54, 12);
      addBox(gp, 0.066, 0.04, 0.44, bodyGunmetal, 0, 0.058, -0.45); // Heat shield shroud
      for (let i = 0; i < 6; i++) {
        addBox(gp, 0.07, 0.016, 0.028, mats.darkSteel, 0, 0.058, -0.28 - i * 0.065); // Cooling vents
      }
      addBox(gp, 0.048, 0.072, 0.032, mats.darkSteel, 0, 0.018, -0.82); // Front tube clamp
      addBox(gp, 0.016, 0.024, 0.022, mats.tritium, 0, 0.078, -0.84); // Front sight
      // Chunky ribbed SPAS-12 pump forend (animatable)
      const pump = new THREE.Group();
      pump.position.set(0, -0.012, -0.44);
      const pumpBody = addCyl(pump, 0.038, 0.038, 0.25, mats.polymerGrip, 0, 0, 0, 12);
      pumpBody.scale.set(1.18, 1, 1);
      for (let i = -3; i <= 3; i++) {
        addCyl(pump, 0.041, 0.041, 0.014, mats.darkSteel, 0, 0, i * 0.03, 12);
      }
      gp.add(pump);
      gp.userData.pump = pump;
      // Top-folding steel strut stock + iconic curved shoulder hook
      addBox(gp, 0.016, 0.02, 0.44, mats.gunmetal, -0.034, 0.088, -0.06);
      addBox(gp, 0.016, 0.02, 0.44, mats.gunmetal, 0.034, 0.088, -0.06);
      addBox(gp, 0.082, 0.028, 0.05, mats.darkSteel, 0, 0.095, -0.28); // Folded buttplate
      const hookCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.095, -0.29),
        new THREE.Vector3(0, 0.145, -0.31),
        new THREE.Vector3(0, 0.155, -0.37),
        new THREE.Vector3(0, 0.115, -0.4),
      ]);
      gp.add(new THREE.Mesh(new THREE.TubeGeometry(hookCurve, 12, 0.009, 6, false), mats.gunmetal));
      // Extended rear strut support
      addBox(gp, 0.064, 0.065, 0.16, mats.polymer, 0, 0.02, 0.16, -0.15);
      addTriggerGuard(gp, mats.darkSteel, -0.038, -0.06, 1.05);
      break;
    }

    case 'minigun': {
      // M134 Vulcan 6-Barrel Rotating Gatling Minigun
      // Electric motor & receiver drive housing
      addCyl(gp, 0.088, 0.092, 0.36, bodyDarkSteel, 0, 0.01, -0.02, 18);
      addCyl(gp, 0.094, 0.094, 0.045, bodyGunmetal, 0, 0.01, -0.18, 18); // Front collar
      addCyl(gp, 0.072, 0.082, 0.12, mats.gunmetal, 0, 0.01, 0.2, 14); // Rear motor cap
      // Side drive motor unit
      addCyl(gp, 0.042, 0.042, 0.24, mats.gunmetal, -0.092, -0.03, 0.02, 12);
      // Rotating 6-barrel cluster (animatable via userData.barrels!)
      const barrels = new THREE.Group();
      barrels.position.set(0, 0.01, -0.52);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const bx = Math.cos(ang) * 0.046;
        const by = Math.sin(ang) * 0.046;
        addCyl(barrels, 0.013, 0.014, 0.68, mats.gunmetal, bx, by, 0, 10);
        addCyl(barrels, 0.016, 0.016, 0.03, mats.darkSteel, bx, by, -0.33, 10);
      }
      // Perforated barrel clamps keeping the 6 barrels aligned
      addCyl(barrels, 0.068, 0.068, 0.028, mats.darkSteel, 0, 0, 0.14, 18);
      addCyl(barrels, 0.068, 0.068, 0.028, mats.darkSteel, 0, 0, -0.24, 18);
      addCyl(barrels, 0.022, 0.022, 0.66, mats.chrome, 0, 0, 0, 10); // Central rotor spindle
      gp.add(barrels);
      gp.userData.barrels = barrels;
      // Top Chainsaw Carry / Firing Loop Handle (TubeGeometry)
      const handleCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.085, 0.08),
        new THREE.Vector3(0, 0.19, 0.05),
        new THREE.Vector3(0, 0.195, -0.14),
        new THREE.Vector3(0, 0.085, -0.18),
      ]);
      gp.add(new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 16, 0.016, 8, false), mats.polymerGrip));
      // Red firing trigger & rear spade grip bar
      addBox(gp, 0.024, 0.022, 0.036, mats.shellRed, 0, 0.175, -0.04);
      addBox(gp, 0.14, 0.026, 0.026, mats.polymerGrip, 0, 0.05, 0.28);
      addBox(gp, 0.026, 0.1, 0.026, mats.gunmetal, -0.06, 0.01, 0.28);
      addBox(gp, 0.026, 0.1, 0.026, mats.gunmetal, 0.06, 0.01, 0.28);
      // Heavy olive 200rd ammo drum & visible brass-linked feed belt
      addBox(gp, 0.17, 0.17, 0.2, bodyOlive, -0.03, -0.17, -0.04);
      addBox(gp, 0.18, 0.02, 0.21, mats.darkSteel, -0.03, -0.09, -0.04);
      for (let i = 0; i < 7; i++) {
        addCyl(gp, 0.009, 0.009, 0.055, mats.brass, -0.092, -0.08 + i * 0.02, -0.02, 8).rotation.set(
          0,
          Math.PI / 2,
          0.3
        );
      }
      break;
    }

    case 'railgun': {
      // Vakıf HID-X Experimental Electromagnetic Plasma Railgun
      // Sleek Foundation ceramic white polymer & dark titanium core chassis
      const chassis = extrudeSideProfile(
        [
          [-0.36, -0.08],
          [-0.14, -0.08],
          [-0.08, -0.035],
          [0.34, -0.035],
          [0.36, 0.065],
          [-0.36, 0.065],
        ],
        0.072,
        bodyWhite,
        0.006
      );
      gp.add(chassis);
      // Dark titanium structural spine & grip
      addBox(gp, 0.078, 0.05, 0.62, mats.darkSteel, 0, 0.02, -0.02);
      addBox(gp, 0.05, 0.135, 0.054, mats.polymerGrip, 0, -0.095, 0.03, 0.25);
      addBox(gp, 0.074, 0.14, 0.025, mats.polymerGrip, 0, -0.01, 0.37); // Buttpad
      // Twin parallel electromagnetic accelerator rails with glowing open plasma channel
      addBox(gp, 0.032, 0.024, 0.64, mats.chrome, 0, 0.058, -0.64); // Upper rail
      addBox(gp, 0.032, 0.024, 0.64, mats.chrome, 0, -0.002, -0.64); // Lower rail
      addBox(gp, 0.014, 0.014, 0.6, mats.plasmaCore, 0, 0.028, -0.62); // Inner glowing plasma conduit
      // 5 Electromagnetic induction coil collars along the twin rails
      for (let i = 0; i < 5; i++) {
        const rz = -0.4 - i * 0.12;
        addBox(gp, 0.074, 0.096, 0.036, mats.darkSteel, 0, 0.028, rz);
        addBox(gp, 0.078, 0.016, 0.014, mats.plasmaCore, 0, 0.028, rz);
      }
      // Side battery cell pack + glowing cyan energy breech core
      addBox(gp, 0.088, 0.085, 0.14, mats.darkSteel, 0, -0.068, -0.14);
      addCyl(gp, 0.024, 0.024, 0.15, mats.opticLens, 0, 0.028, -0.16, 14);
      addCyl(gp, 0.014, 0.014, 0.14, mats.plasmaCore, 0, 0.028, -0.16, 12);
      addBox(gp, 0.082, 0.014, 0.1, mats.plasmaCore, 0, 0.03, 0.2); // Rear charge indicator
      // Copper capacitor busbars
      addCyl(gp, 0.009, 0.009, 0.22, mats.brass, -0.04, 0.028, -0.18, 8);
      addCyl(gp, 0.009, 0.009, 0.22, mats.brass, 0.04, 0.028, -0.18, 8);
      // Top Picatinny rail + digital holographic rangefinder sight
      addPicatinnyRail(gp, 0.34, 0.048, mats.darkSteel, 0, 0.076, -0.08);
      addHoloSight(gp, mats, 0.094, -0.06);
      addTriggerGuard(gp, mats.darkSteel, -0.035, -0.065, 1.0);
      break;
    }

    case 'usp_silenced': {
      // HK USP .45 Tactical with integrated matte black KAC suppressor & raised suppressor-height sights
      const frame = extrudeSideProfile(
        [
          [-0.045, 0.012],
          [0.275, 0.012],
          [0.275, -0.03],
          [0.08, -0.03],
          [0.052, -0.16],
          [-0.015, -0.16],
          [-0.045, -0.04],
        ],
        0.048,
        mats.polymer,
        0.003
      );
      gp.add(frame);
      addBox(gp, 0.054, 0.1, 0.054, mats.polymerGrip, 0, -0.092, -0.018, 0.22);
      const uspMag = addBox(gp, 0.048, 0.024, 0.058, mats.magBlack, 0, -0.166, -0.004, 0.22);
      gp.userData.mag = uspMag;
      const slide = new THREE.Group();
      const slideMesh = extrudeSideProfile(
        [
          [-0.044, 0.014],
          [0.274, 0.014],
          [0.268, 0.068],
          [-0.025, 0.068],
        ],
        0.051,
        bodyDarkSteel,
        0.004
      );
      slide.add(slideMesh);
      addBox(slide, 0.046, 0.016, 0.065, mats.gunmetal, 0.006, 0.06, -0.13);
      // Raised suppressor-height tritium sights
      addBox(slide, 0.012, 0.025, 0.014, mats.darkSteel, 0, 0.078, -0.254);
      addBox(slide, 0.008, 0.008, 0.008, mats.tritium, 0, 0.086, -0.254);
      addBox(slide, 0.03, 0.022, 0.016, mats.darkSteel, 0, 0.078, 0.015);
      addBox(slide, 0.006, 0.006, 0.006, mats.tritium, -0.009, 0.083, 0.02);
      addBox(slide, 0.006, 0.006, 0.006, mats.tritium, 0.009, 0.083, 0.02);
      gp.add(slide);
      gp.userData.slide = slide;
      // Integrated tactical suppressor
      addLatheBarrel(
        gp,
        [
          [0.016, 0],
          [0.022, 0.018],
          [0.022, 0.165],
          [0.017, 0.175],
          [0.011, 0.175],
        ],
        mats.darkSteel,
        0,
        0.042,
        -0.275,
        16
      );
      addCyl(gp, 0.024, 0.024, 0.018, mats.gunmetal, 0, 0.042, -0.35, 14);
      addPicatinnyRail(gp, 0.095, 0.04, mats.polymer, 0, -0.034, -0.21);
      addTriggerGuard(gp, mats.polymer, -0.03, -0.1, 0.92);
      break;
    }

    case 'mp7': {
      // HK MP7A2 4.6x30mm Personal Defense Weapon
      const receiver = extrudeSideProfile(
        [
          [-0.08, -0.028],
          [0.34, -0.028],
          [0.34, 0.078],
          [-0.08, 0.078],
        ],
        0.06,
        bodyDarkSteel,
        0.004
      );
      gp.add(receiver);
      // Grip-fed vertical 40-round stick mag + polymer pistol grip
      addBox(gp, 0.048, 0.13, 0.056, mats.polymerGrip, 0, -0.092, -0.02, 0.12);
      const mp7Mag = addBox(gp, 0.036, 0.145, 0.044, mats.magBlack, 0, -0.205, -0.035, 0.12);
      gp.userData.mag = mp7Mag;
      // Integrated folding vertical foregrip
      addCyl(gp, 0.018, 0.02, 0.115, mats.polymerGrip, 0, -0.085, -0.27, 10);
      // Side rails & compact shroud
      addBox(gp, 0.066, 0.024, 0.16, mats.gunmetal, 0, 0.022, -0.27);
      // Barrel & 4-prong MP7 flash hider
      addLatheBarrel(
        gp,
        [
          [0.015, 0],
          [0.015, 0.15],
          [0.021, 0.16],
          [0.021, 0.21],
          [0.013, 0.215],
        ],
        mats.darkSteel,
        0,
        0.028,
        -0.345,
        14
      );
      // Retractable wire stock
      addBox(gp, 0.012, 0.016, 0.22, mats.gunmetal, -0.032, 0.028, 0.19);
      addBox(gp, 0.012, 0.016, 0.22, mats.gunmetal, 0.032, 0.028, 0.19);
      addBox(gp, 0.072, 0.105, 0.024, mats.polymer, 0, 0.005, 0.305);
      // Full top rail + low-profile reflex sight
      addPicatinnyRail(gp, 0.36, 0.042, mats.darkSteel, 0, 0.084, -0.14);
      addHoloSight(gp, mats, 0.098, -0.08);
      addTriggerGuard(gp, mats.polymer, -0.028, -0.11, 0.9);
      break;
    }

    case 'g36c': {
      // HK G36C Carbine with signature carry handle bridge & smoked translucent 30rd mag
      const receiver = extrudeSideProfile(
        [
          [-0.1, -0.032],
          [0.24, -0.032],
          [0.24, 0.074],
          [-0.1, 0.074],
        ],
        0.064,
        bodyPolymer,
        0.005
      );
      gp.add(receiver);
      addBox(gp, 0.048, 0.135, 0.054, mats.polymerGrip, 0, -0.095, 0.02, 0.26);
      // Smoked translucent magazine with brass rounds visible inside
      const g36Mag = new THREE.Group();
      const magShell = extrudeSideProfile(
        [
          [0.11, -0.028],
          [0.195, -0.028],
          [0.22, -0.235],
          [0.135, -0.245],
        ],
        0.048,
        mats.smokedMag,
        0.003
      );
      g36Mag.add(magShell);
      for (let i = 0; i < 6; i++) {
        const ry = -0.06 - i * 0.028;
        const rMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.044, 6), mats.brass);
        rMesh.rotation.x = Math.PI / 2;
        rMesh.position.set(0, ry, -0.165);
        g36Mag.add(rMesh);
      }
      gp.add(g36Mag);
      gp.userData.mag = g36Mag;
      // Polymer vented handguard + barrel
      addBox(gp, 0.066, 0.074, 0.28, bodyDarkSteel, 0, 0.024, -0.37);
      addBox(gp, 0.044, 0.09, 0.044, mats.polymerGrip, 0, -0.062, -0.39, -0.15);
      addLatheBarrel(
        gp,
        [
          [0.018, 0],
          [0.018, 0.23],
          [0.025, 0.24],
          [0.025, 0.29],
          [0.015, 0.295],
        ],
        mats.darkSteel,
        0,
        0.028,
        -0.52,
        14
      );
      // Signature G36C raised carry-handle rail bridge
      addBox(gp, 0.038, 0.038, 0.04, mats.polymer, 0, 0.092, 0.04);
      addBox(gp, 0.038, 0.038, 0.04, mats.polymer, 0, 0.092, -0.22);
      addPicatinnyRail(gp, 0.34, 0.044, mats.darkSteel, 0, 0.118, -0.09);
      addHoloSight(gp, mats, 0.134, -0.06);
      // Skeletonized folding stock
      addBox(gp, 0.024, 0.024, 0.28, bodyPolymer, 0, 0.045, 0.24);
      addBox(gp, 0.022, 0.02, 0.28, bodyPolymer, 0, -0.04, 0.24, -0.16);
      addBox(gp, 0.046, 0.13, 0.028, mats.polymerGrip, 0, -0.015, 0.385);
      addTriggerGuard(gp, mats.polymer, -0.032, -0.06, 1.0);
      break;
    }

    case 'aa12': {
      // AA-12 Full-Auto Assault Shotgun with 20-round drum magazine
      const chassis = extrudeSideProfile(
        [
          [-0.36, -0.115],
          [-0.14, -0.115],
          [-0.08, -0.04],
          [0.44, -0.04],
          [0.44, 0.075],
          [-0.36, 0.075],
        ],
        0.078,
        bodyPolymer,
        0.006
      );
      gp.add(chassis);
      addBox(gp, 0.052, 0.13, 0.056, mats.polymerGrip, 0, -0.098, 0.025, 0.25);
      addBox(gp, 0.08, 0.145, 0.024, mats.polymerGrip, 0, -0.025, 0.37);
      // Iconic 20-round drum magazine
      const drum = new THREE.Group();
      addCyl(drum, 0.105, 0.105, 0.09, mats.magBlack, 0, -0.14, -0.16, 18);
      addCyl(drum, 0.078, 0.078, 0.096, mats.darkSteel, 0, -0.14, -0.16, 16);
      addBox(drum, 0.054, 0.07, 0.075, mats.polymer, 0, -0.055, -0.16);
      gp.add(drum);
      gp.userData.mag = drum;
      // Heavy protruding barrel & compensator
      addLatheBarrel(
        gp,
        [
          [0.024, 0],
          [0.024, 0.32],
          [0.03, 0.33],
          [0.03, 0.39],
          [0.02, 0.4],
        ],
        mats.darkSteel,
        0,
        0.034,
        -0.44,
        14
      );
      addPicatinnyRail(gp, 0.46, 0.048, mats.darkSteel, 0, 0.082, -0.16);
      addHoloSight(gp, mats, 0.098, -0.08);
      addBox(gp, 0.022, 0.032, 0.024, mats.darkSteel, 0, 0.094, -0.4); // Tall front sight post
      addTriggerGuard(gp, mats.polymer, -0.04, -0.065, 1.05);
      break;
    }

    case 'barrett': {
      // Barrett M82A1 .50 BMG Anti-Materiel Rifle with arrowhead muzzle brake
      const receiver = extrudeSideProfile(
        [
          [-0.4, -0.075],
          [0.44, -0.075],
          [0.44, 0.082],
          [-0.4, 0.082],
        ],
        0.076,
        bodyDarkSteel,
        0.005
      );
      gp.add(receiver);
      addBox(gp, 0.052, 0.135, 0.056, mats.polymerGrip, 0, -0.11, 0.04, 0.25);
      addBox(gp, 0.08, 0.155, 0.028, mats.polymerGrip, 0, -0.015, 0.41); // Heavy rubber buttpad
      // Heavy 10-round .50 BMG angled steel magazine
      const barrettMag = addBox(gp, 0.058, 0.175, 0.14, mats.magBlack, 0, -0.145, -0.16, -0.12);
      gp.userData.mag = barrettMag;
      // Charging handle bolt assembly
      const bolt = new THREE.Group();
      addCyl(bolt, 0.014, 0.014, 0.045, mats.chrome, 0.042, 0.048, -0.04, 10);
      addBox(bolt, 0.048, 0.016, 0.018, mats.chrome, 0.065, 0.036, -0.04, 0, 0, -0.35);
      gp.add(bolt);
      gp.userData.bolt = bolt;
      // Long heavy fluted barrel + signature twin-baffle arrowhead muzzle brake
      addCyl(gp, 0.026, 0.028, 0.64, bodyGunmetal, 0, 0.048, -0.76, 16);
      const brake = extrudeSideProfile(
        [
          [1.06, 0.01],
          [1.24, 0.02],
          [1.24, 0.076],
          [1.06, 0.086],
        ],
        0.105,
        mats.darkSteel,
        0.004
      );
      gp.add(brake);
      // Long Picatinny rail + 56mm heavy anti-materiel optic + carry handle
      addPicatinnyRail(gp, 0.52, 0.05, mats.darkSteel, 0, 0.09, -0.12);
      addScope(gp, mats, 0.155, -0.12, 0.46, 0.042, true);
      addBipod(gp, mats, -0.055, -0.5, true);
      addTriggerGuard(gp, mats.darkSteel, -0.075, -0.055, 1.05);
      break;
    }

    case 'plasma_rifle': {
      // Vakıf X-09 Rapid-Pulse Cobalt Plasma Carbine
      const chassis = extrudeSideProfile(
        [
          [-0.32, -0.08],
          [-0.12, -0.08],
          [-0.06, -0.032],
          [0.34, -0.032],
          [0.36, 0.072],
          [-0.32, 0.072],
        ],
        0.07,
        bodyWhite,
        0.005
      );
      gp.add(chassis);
      addBox(gp, 0.074, 0.044, 0.56, mats.darkSteel, 0, 0.024, -0.02);
      addBox(gp, 0.05, 0.135, 0.054, mats.polymerGrip, 0, -0.092, 0.03, 0.25);
      addBox(gp, 0.072, 0.14, 0.024, mats.polymerGrip, 0, -0.01, 0.33);
      // Removable cyan plasma energy capacitor magazine
      const cellMag = new THREE.Group();
      addBox(cellMag, 0.054, 0.16, 0.092, mats.darkSteel, 0, -0.1, -0.145, -0.08);
      addBox(cellMag, 0.058, 0.11, 0.036, mats.plasmaCore, 0, -0.105, -0.145, -0.08);
      gp.add(cellMag);
      gp.userData.mag = cellMag;
      // Coaxial plasma emitter barrel + glowing dual cooling coils
      addCyl(gp, 0.024, 0.026, 0.52, mats.darkSteel, 0, 0.03, -0.62, 14);
      addCyl(gp, 0.012, 0.012, 0.54, mats.plasmaCore, 0, 0.03, -0.63, 10);
      for (let i = 0; i < 4; i++) {
        const cz = -0.44 - i * 0.1;
        addCyl(gp, 0.034, 0.034, 0.024, mats.gunmetal, 0, 0.03, cz, 14);
        addCyl(gp, 0.036, 0.036, 0.01, mats.plasmaCore, 0, 0.03, cz, 14);
      }
      // Flared magnetic muzzle projector
      addLatheBarrel(
        gp,
        [
          [0.024, 0],
          [0.036, 0.04],
          [0.036, 0.08],
          [0.022, 0.085],
        ],
        mats.chrome,
        0,
        0.03,
        -0.84,
        16
      );
      addPicatinnyRail(gp, 0.36, 0.046, mats.darkSteel, 0, 0.082, -0.08);
      addHoloSight(gp, mats, 0.098, -0.06);
      addTriggerGuard(gp, mats.darkSteel, -0.034, -0.06, 1.0);
      break;
    }

    case 'famas': {
      // FAMAS F1 Bullpup — iconic tall carry-handle arch, rear magwell, bipod legs
      const chassis = extrudeSideProfile(
        [
          [-0.36, -0.07],
          [-0.14, -0.07],
          [-0.08, -0.025],
          [0.34, -0.025],
          [0.36, 0.062],
          [-0.36, 0.062],
        ],
        0.062,
        bodyPolymer,
        0.004
      );
      gp.add(chassis);
      // Iconic arched carrying handle bridging top receiver
      addBox(gp, 0.048, 0.072, 0.038, bodyPolymer, 0, 0.098, 0.22);
      addBox(gp, 0.048, 0.072, 0.038, bodyPolymer, 0, 0.098, -0.22);
      addBox(gp, 0.046, 0.024, 0.48, bodyPolymer, 0, 0.132, 0.0);
      addPicatinnyRail(gp, 0.34, 0.042, mats.darkSteel, 0, 0.145, -0.02);
      addHoloSight(gp, mats, 0.16, -0.02);
      // Forward pistol grip + chunky trigger guard
      addBox(gp, 0.044, 0.13, 0.052, mats.polymerGrip, 0, -0.088, -0.04, 0.22);
      addTriggerGuard(gp, mats.darkSteel, -0.045, -0.11, 1.15);
      // Buttplate
      addBox(gp, 0.064, 0.145, 0.022, mats.polymerGrip, 0, -0.005, 0.355);
      // Rear bullpup straight 25-round mag
      const famasMag = new THREE.Group();
      addBox(famasMag, 0.038, 0.17, 0.064, mats.magBlack, 0, -0.115, 0.195, -0.04);
      gp.add(famasMag);
      gp.userData.mag = famasMag;
      // Thin long barrel + birdcage flash hider + front sight post
      addCyl(gp, 0.015, 0.017, 0.46, bodyDarkSteel, 0, 0.026, -0.56, 12);
      addCyl(gp, 0.021, 0.019, 0.06, mats.darkSteel, 0, 0.026, -0.77, 12);
      addBox(gp, 0.018, 0.058, 0.016, mats.darkSteel, 0, 0.062, -0.52);
      break;
    }

    case 'asval': {
      // AS Val — signature full-length matte integral suppressor + skeletonized folding stock
      const receiver = extrudeSideProfile(
        [
          [-0.08, -0.032],
          [0.34, -0.032],
          [0.36, 0.068],
          [-0.08, 0.068],
        ],
        0.054,
        bodyDarkSteel,
        0.004
      );
      gp.add(receiver);
      // Skeletonized folding steel stock
      addBox(gp, 0.014, 0.018, 0.31, mats.darkSteel, 0, 0.028, 0.22);
      addBox(gp, 0.014, 0.018, 0.31, mats.darkSteel, 0, -0.038, 0.22, -0.12);
      addBox(gp, 0.034, 0.125, 0.022, mats.polymerGrip, 0, -0.01, 0.37);
      // Brownish-plum Bakelite/polymer grip & curved 20-rd mag
      addBox(gp, 0.042, 0.135, 0.05, mats.polymerGrip, 0, -0.09, 0.03, 0.24);
      const valMag = new THREE.Group();
      addBox(valMag, 0.036, 0.165, 0.068, mats.polymer, 0, -0.105, -0.11, -0.22);
      addBox(valMag, 0.04, 0.02, 0.072, mats.darkSteel, 0, -0.185, -0.128, -0.22);
      gp.add(valMag);
      gp.userData.mag = valMag;
      // Polymer handguard collar
      addBox(gp, 0.058, 0.066, 0.14, mats.polymerGrip, 0, 0.012, -0.14);
      // Massive full-length integral suppressor barrel
      addCyl(gp, 0.029, 0.029, 0.68, bodyGunmetal, 0, 0.03, -0.54, 16);
      addCyl(gp, 0.032, 0.032, 0.026, mats.darkSteel, 0, 0.03, -0.22, 16);
      addCyl(gp, 0.032, 0.032, 0.018, mats.darkSteel, 0, 0.03, -0.52, 16);
      addCyl(gp, 0.016, 0.016, 0.04, mats.magBlack, 0, 0.03, -0.89, 12);
      // Low profile PSO-style mount rail + red-dot optic
      addPicatinnyRail(gp, 0.26, 0.04, mats.darkSteel, 0, 0.08, -0.05);
      addHoloSight(gp, mats, 0.095, -0.04);
      addTriggerGuard(gp, mats.darkSteel, -0.035, -0.05, 1.0);
      break;
    }

    case 'aug': {
      // Steyr AUG A3 — olive bullpup chassis, curved translucent mag, vertical foregrip, raised scope rail
      const chassis = extrudeSideProfile(
        [
          [-0.36, -0.072],
          [-0.12, -0.072],
          [-0.06, -0.022],
          [0.32, -0.022],
          [0.36, 0.066],
          [-0.36, 0.066],
        ],
        0.064,
        bodyOlive,
        0.006
      );
      gp.add(chassis);
      // Integrated olive buttpad
      addBox(gp, 0.066, 0.145, 0.024, mats.polymerGrip, 0, -0.008, 0.355);
      // Signature forward angled pistol grip & folding vertical foregrip
      addBox(gp, 0.046, 0.135, 0.058, bodyOlive, 0, -0.085, -0.02, 0.2);
      addBox(gp, 0.036, 0.125, 0.036, mats.polymerGrip, 0, -0.08, -0.34, 0.08);
      // Rear bullpup curved magazine
      const augMag = new THREE.Group();
      addBox(augMag, 0.038, 0.175, 0.068, mats.tan, 0, -0.115, 0.19, -0.18);
      addBox(augMag, 0.042, 0.02, 0.072, mats.darkSteel, 0, -0.195, 0.175, -0.18);
      gp.add(augMag);
      gp.userData.mag = augMag;
      // Receiver block & raised integral optical rail
      addBox(gp, 0.052, 0.056, 0.28, bodyGunmetal, 0, 0.064, -0.18);
      addPicatinnyRail(gp, 0.3, 0.044, mats.darkSteel, 0, 0.105, -0.14);
      addScope(gp, mats, 0.125, -0.1, 0.24, 0.028, false);
      // Heavy barrel + Steyr tulip flash hider
      addCyl(gp, 0.017, 0.019, 0.48, bodyDarkSteel, 0, 0.032, -0.58, 12);
      addCyl(gp, 0.022, 0.021, 0.065, mats.darkSteel, 0, 0.032, -0.81, 12);
      addTriggerGuard(gp, bodyOlive, -0.048, -0.12, 1.2);
      break;
    }

    case 'm1014': {
      // Benelli M4 / M1014 — semi-auto combat shotgun with twin under-barrel tube & collapsible stock
      const receiver = extrudeSideProfile(
        [
          [-0.08, -0.028],
          [0.3, -0.028],
          [0.3, 0.072],
          [-0.08, 0.072],
        ],
        0.058,
        bodyGunmetal,
        0.004
      );
      gp.add(receiver);
      // Pistol grip + collapsible steel rod stock with rubber cheek pad
      addBox(gp, 0.048, 0.145, 0.056, mats.polymerGrip, 0, -0.088, 0.14, 0.34);
      addCyl(gp, 0.014, 0.014, 0.28, mats.darkSteel, 0, 0.012, 0.31, 10);
      addBox(gp, 0.052, 0.052, 0.16, mats.polymerGrip, 0, 0.036, 0.34);
      addBox(gp, 0.056, 0.145, 0.026, mats.polymerGrip, 0, -0.01, 0.45);
      // Textured twin-shell handguard
      addBox(gp, 0.064, 0.056, 0.32, mats.polymerGrip, 0, -0.006, -0.34);
      // Heavy 12-gauge barrel + extended magazine tube underneath
      addCyl(gp, 0.023, 0.025, 0.64, bodyDarkSteel, 0, 0.042, -0.58, 16);
      addCyl(gp, 0.019, 0.019, 0.56, bodyGunmetal, 0, 0.002, -0.54, 14);
      addCyl(gp, 0.025, 0.025, 0.026, mats.chrome, 0, 0.022, -0.78, 14);
      // Ghost ring sight + top tactical rail
      addPicatinnyRail(gp, 0.28, 0.044, mats.darkSteel, 0, 0.08, -0.04);
      addBox(gp, 0.036, 0.028, 0.028, mats.darkSteel, 0, 0.095, 0.06);
      addBox(gp, 0.014, 0.032, 0.016, mats.darkSteel, 0, 0.072, -0.84);
      // Shell saddle side holder (4 red 12-gauge shells)
      for (let i = 0; i < 4; i++) {
        addCyl(gp, 0.011, 0.011, 0.054, mats.shellRed, -0.036, 0.024, -0.02 - i * 0.032, 10);
      }
      addTriggerGuard(gp, mats.darkSteel, -0.032, 0.04, 0.95);
      break;
    }

    case 'm200': {
      // CheyTac M200 Intervention — skeletonized Intervention chassis, fluted barrel, carrying handle, bipod
      const chassis = extrudeSideProfile(
        [
          [-0.14, -0.036],
          [0.24, -0.036],
          [0.24, 0.068],
          [-0.14, 0.068],
        ],
        0.064,
        bodyTan,
        0.004
      );
      gp.add(chassis);
      // Retractable Intervention tubular steel stock
      addCyl(gp, 0.01, 0.01, 0.34, mats.darkSteel, -0.024, 0.028, 0.24, 10);
      addCyl(gp, 0.01, 0.01, 0.34, mats.darkSteel, 0.024, 0.028, 0.24, 10);
      addBox(gp, 0.056, 0.145, 0.036, mats.polymerGrip, 0, -0.01, 0.42);
      addBox(gp, 0.046, 0.135, 0.052, mats.polymerGrip, 0, -0.09, 0.08, 0.22);
      // Cylindrical tubular handguard shroud
      addCyl(gp, 0.038, 0.038, 0.42, bodyTan, 0, 0.022, -0.34, 16);
      // 7-round .408 CheyTac detachable box magazine
      const m200Mag = new THREE.Group();
      addBox(m200Mag, 0.046, 0.15, 0.092, mats.darkSteel, 0, -0.095, -0.09, -0.04);
      gp.add(m200Mag);
      gp.userData.mag = m200Mag;
      // Bolt action handle (animatable)
      const m200Bolt = new THREE.Group();
      addCyl(m200Bolt, 0.012, 0.012, 0.046, mats.chrome, 0.042, 0.042, 0.01, 10);
      addBox(m200Bolt, 0.048, 0.016, 0.016, mats.chrome, 0.068, 0.034, 0.01, 0, 0, -0.3);
      gp.add(m200Bolt);
      gp.userData.bolt = m200Bolt;
      // Long heavy fluted barrel + cylindrical tactical brake
      addCyl(gp, 0.021, 0.024, 0.72, bodyDarkSteel, 0, 0.048, -0.78, 16);
      addCyl(gp, 0.032, 0.03, 0.11, mats.darkSteel, 0, 0.048, -1.16, 16);
      // Tall carry handle off side rail + massive variable scope + heavy bipod
      addPicatinnyRail(gp, 0.46, 0.048, mats.darkSteel, 0, 0.086, -0.1);
      addScope(gp, mats, 0.148, -0.08, 0.44, 0.04, true);
      addBipod(gp, mats, -0.055, -0.5, true);
      addTriggerGuard(gp, mats.darkSteel, -0.045, 0.02, 1.0);
      break;
    }

    case 'tesla': {
      // Vakıf T-12 Tesla Ark — copper-wound induction rings, heavy battery drum, electric tip prongs
      const chassis = extrudeSideProfile(
        [
          [-0.3, -0.068],
          [-0.1, -0.068],
          [-0.04, -0.03],
          [0.34, -0.03],
          [0.36, 0.072],
          [-0.3, 0.072],
        ],
        0.076,
        bodyGunmetal,
        0.005
      );
      gp.add(chassis);
      addBox(gp, 0.068, 0.048, 0.5, bodyWhite, 0, 0.044, -0.02);
      addBox(gp, 0.05, 0.135, 0.054, mats.polymerGrip, 0, -0.09, 0.04, 0.25);
      addBox(gp, 0.078, 0.145, 0.026, mats.polymerGrip, 0, -0.01, 0.34);
      // Removable high-voltage capacitor cell mag
      const teslaMag = new THREE.Group();
      addCyl(teslaMag, 0.05, 0.05, 0.14, mats.darkSteel, 0, -0.095, -0.14, 16);
      addCyl(teslaMag, 0.053, 0.053, 0.08, mats.plasmaCore, 0, -0.095, -0.14, 16);
      gp.add(teslaMag);
      gp.userData.mag = teslaMag;
      // Central glass arc core + 4 heavy copper/brass Tesla induction toroids
      addCyl(gp, 0.022, 0.022, 0.62, mats.plasmaCore, 0, 0.032, -0.62, 14);
      for (let i = 0; i < 4; i++) {
        const cz = -0.42 - i * 0.12;
        addCyl(gp, 0.052 - i * 0.003, 0.052 - i * 0.003, 0.026, mats.brass, 0, 0.032, cz, 18);
        addCyl(gp, 0.036, 0.036, 0.018, mats.darkSteel, 0, 0.032, cz - 0.05, 14);
      }
      // Three-prong stainless arc discharge cage
      addBox(gp, 0.012, 0.012, 0.16, mats.chrome, 0.036, 0.052, -0.9);
      addBox(gp, 0.012, 0.012, 0.16, mats.chrome, -0.036, 0.052, -0.9);
      addBox(gp, 0.012, 0.012, 0.16, mats.chrome, 0, -0.01, -0.9);
      addPicatinnyRail(gp, 0.34, 0.048, mats.darkSteel, 0, 0.088, -0.06);
      addHoloSight(gp, mats, 0.104, -0.04);
      addTriggerGuard(gp, mats.brass, -0.034, -0.04, 1.0);
      break;
    }

    // === 2. DÜNYA SAVAŞI SİLAH MODELLERİ (22) — Yüksek Detaylı Prosedürel PBR ===
    case 'luger': {
      const ww = getWw2Mats();
      // Luger P08 — classic 55° ergonomic grip, knurled toggle-lock knobs, tapered cannon barrel
      const frame = extrudeSideProfile(
        [
          [-0.06, 0.02],
          [0.18, 0.022],
          [0.18, -0.018],
          [0.06, -0.018],
          [0.01, -0.15],
          [-0.055, -0.15],
          [-0.095, -0.02],
        ],
        0.032,
        ww.bluedSteel,
        0.003
      );
      gp.add(frame);
      addPistolGripPanels(gp, 0.032, 0.118, 0.044, -0.078, 0.034, 0.42, ww.darkWalnut, mats.brass);
      // Tapered barrel with front sight ramp
      addLatheBarrel(
        gp,
        [
          [0.018, 0],
          [0.017, 0.05],
          [0.013, 0.12],
          [0.011, 0.22],
          [0.0125, 0.23],
          [0.009, 0.23],
        ],
        ww.bluedSteel,
        0,
        0.042,
        -0.11,
        16
      );
      addMuzzleBore(gp, ww.boreDark, 0.006, 0, 0.042, -0.342);
      addFrontBladeSight(gp, 0.052, -0.315, mats.darkSteel);
      // Reciprocating toggle-lock assembly with iconic round checkered knobs
      const slide = new THREE.Group();
      addBox(slide, 0.032, 0.028, 0.135, ww.boltBright, 0, 0.044, -0.03);
      addCyl(slide, 0.015, 0.015, 0.054, mats.darkSteel, 0, 0.054, 0.025, 16);
      // Left & right round toggle ears
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.009, 16), ww.boltBright);
        ear.rotation.z = Math.PI / 2;
        ear.position.set(side * 0.024, 0.054, 0.026);
        slide.add(ear);
      }
      addBox(slide, 0.026, 0.014, 0.045, ww.bluedSteel, 0, 0.058, -0.045);
      addBox(slide, 0.018, 0.012, 0.012, mats.darkSteel, 0, 0.064, 0.048);
      gp.add(slide);
      gp.userData.slide = slide;
      // Brass-capped magazine heel & lanyard loop
      addBox(gp, 0.028, 0.018, 0.044, mats.brass, 0, -0.156, 0.062, 0.42);
      addTriggerGuard(gp, ww.bluedSteel, -0.014, -0.036, 0.72);
      addBox(gp, 0.008, 0.014, 0.022, mats.brass, -0.019, 0.016, 0.038);
      break;
    }

    case 'm1911': {
      const ww = getWw2Mats();
      // Colt M1911A1 — parkerized steel slab frame, diamond walnut grips, scalloped slide serrations, beavertail
      const frame = extrudeSideProfile(
        [
          [-0.08, 0.015],
          [0.19, 0.015],
          [0.19, -0.02],
          [0.06, -0.02],
          [0.035, -0.148],
          [-0.03, -0.148],
          [-0.05, -0.035],
          [-0.09, -0.008],
        ],
        0.034,
        patMat || ww.parkerized,
        0.003
      );
      gp.add(frame);
      addPistolGripPanels(gp, 0.034, 0.114, 0.042, -0.082, 0.016, 0.28, ww.darkWalnut, mats.brass);
      // Exposed hammer spur & grip safety
      addBox(gp, 0.012, 0.032, 0.024, ww.boltBright, 0, 0.038, 0.072, -0.58);
      addBox(gp, 0.018, 0.062, 0.014, ww.parkerized, 0, -0.035, 0.056, 0.28);
      // Slide with rounded top crown, ejection port & crisp serrations
      const slide = new THREE.Group();
      addBox(slide, 0.038, 0.042, 0.29, patMat || ww.parkerized, 0, 0.042, -0.1);
      addCyl(slide, 0.019, 0.019, 0.29, patMat || ww.parkerized, 0, 0.052, -0.1, 12);
      addBox(slide, 0.016, 0.022, 0.068, ww.boltBright, 0.016, 0.048, -0.06);
      addSlideSerrations(slide, 0.038, 0.032, -0.015, 7, 0.009, mats.darkSteel, 0.042, 0.12);
      addBox(slide, 0.01, 0.016, 0.014, mats.darkSteel, 0, 0.072, -0.228);
      addBox(slide, 0.034, 0.014, 0.014, mats.darkSteel, 0, 0.072, 0.028);
      gp.add(slide);
      gp.userData.slide = slide;
      // Stainless bushing & .45 ACP thick muzzle
      addCyl(gp, 0.014, 0.014, 0.022, ww.boltBright, 0, 0.042, -0.248, 14);
      addMuzzleBore(gp, ww.boreDark, 0.009, 0, 0.042, -0.26);
      addBox(gp, 0.034, 0.012, 0.046, mats.magBlack, 0, -0.152, 0.034, 0.28);
      addScrewPins(gp, [[-0.02, 0.01, -0.05], [0.02, 0.01, -0.05]], mats.darkSteel, 0.004);
      addTriggerGuard(gp, ww.parkerized, -0.014, -0.04, 0.76);
      break;
    }

    case 'walther_p38': {
      const ww = getWw2Mats();
      // Walther P38 — distinctive open-top slide exposing sleek blued barrel, dark ribbed bakelite grips
      const frame = extrudeSideProfile(
        [
          [-0.075, 0.015],
          [0.18, 0.015],
          [0.18, -0.022],
          [0.055, -0.022],
          [0.03, -0.146],
          [-0.03, -0.146],
          [-0.055, -0.03],
        ],
        0.034,
        patMat || ww.bluedSteel,
        0.003
      );
      gp.add(frame);
      addPistolGripPanels(gp, 0.034, 0.114, 0.042, -0.08, 0.019, 0.3, ww.bakelite, mats.darkSteel);
      addLatheBarrel(
        gp,
        [
          [0.016, 0],
          [0.015, 0.1],
          [0.0135, 0.19],
          [0.011, 0.2],
        ],
        ww.bluedSteel,
        0,
        0.042,
        -0.12,
        14
      );
      addMuzzleBore(gp, ww.boreDark, 0.0065, 0, 0.042, -0.322);
      addFrontBladeSight(gp, 0.053, -0.3, mats.darkSteel);
      // Exposed rear hammer
      addBox(gp, 0.012, 0.026, 0.022, mats.gunmetal, 0, 0.036, 0.068, -0.45);
      // Shorter open-top slide leaving front half of barrel visible
      const slide = new THREE.Group();
      addBox(slide, 0.039, 0.042, 0.175, patMat || ww.bluedSteel, 0, 0.044, -0.04);
      addBox(slide, 0.028, 0.022, 0.048, ww.boltBright, 0, 0.052, -0.08);
      addSlideSerrations(slide, 0.039, 0.03, -0.01, 6, 0.0085, mats.darkSteel, 0.044, 0.05);
      addBox(slide, 0.034, 0.012, 0.014, mats.darkSteel, 0, 0.068, 0.036);
      // Red safety dot accent
      addBox(slide, 0.008, 0.008, 0.008, mats.shellRed, -0.021, 0.048, 0.02);
      gp.add(slide);
      gp.userData.slide = slide;
      addTriggerGuard(gp, ww.bluedSteel, -0.016, -0.038, 0.74);
      break;
    }

    case 'tt33': {
      const ww = getWw2Mats();
      // Tokarev TT-33 — slim flat Soviet steel pistol, star-emblem bakelite grips, long slide serrations
      const frame = extrudeSideProfile(
        [
          [-0.07, 0.014],
          [0.19, 0.014],
          [0.19, -0.02],
          [0.058, -0.02],
          [0.034, -0.145],
          [-0.022, -0.145],
          [-0.045, -0.028],
        ],
        0.03,
        patMat || ww.bluedSteel,
        0.003
      );
      gp.add(frame);
      addPistolGripPanels(gp, 0.03, 0.112, 0.04, -0.08, 0.018, 0.24, ww.bakelite, mats.brass);
      // Subtle Soviet star medallion on grip panel
      for (const side of [-1, 1]) {
        const star = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.003, 5), mats.brass);
        star.rotation.z = Math.PI / 2;
        star.position.set(side * 0.02, -0.065, 0.022);
        gp.add(star);
      }
      addBox(gp, 0.011, 0.026, 0.02, mats.darkSteel, 0, 0.036, 0.066, -0.4);
      const slide = new THREE.Group();
      addBox(slide, 0.034, 0.038, 0.272, patMat || ww.bluedSteel, 0, 0.042, -0.095);
      addCyl(slide, 0.017, 0.017, 0.272, patMat || ww.bluedSteel, 0, 0.052, -0.095, 12);
      addBox(slide, 0.014, 0.018, 0.052, ww.boltBright, 0.014, 0.048, -0.055);
      addSlideSerrations(slide, 0.034, 0.03, -0.012, 8, 0.0085, mats.darkSteel, 0.042, 0);
      addBox(slide, 0.01, 0.016, 0.012, mats.darkSteel, 0, 0.072, -0.22);
      addBox(slide, 0.03, 0.012, 0.012, mats.darkSteel, 0, 0.072, 0.032);
      gp.add(slide);
      gp.userData.slide = slide;
      addCyl(gp, 0.012, 0.012, 0.026, ww.boltBright, 0, 0.042, -0.238, 12);
      addMuzzleBore(gp, ww.boreDark, 0.006, 0, 0.042, -0.252);
      addTriggerGuard(gp, ww.bluedSteel, -0.014, -0.035, 0.74);
      break;
    }

    case 'thompson': {
      const ww = getWw2Mats();
      // Thompson M1A1 — sculpted walnut buttstock w/ brass buttplate, finned barrel, Cutts compensator, horizontal walnut foregrip
      addSculptedRifleStock(
        gp,
        [
          [0.06, 0.016],
          [0.06, -0.026],
          [-0.14, -0.04],
          [-0.4, -0.135],
          [-0.415, -0.125],
          [-0.415, -0.008],
          [-0.12, 0.018],
        ],
        0.042,
        patMat || ww.darkWalnut,
        mats.brass,
        0.412,
        -0.07,
        0.132,
        mats.darkSteel
      );
      // Iconic square milled receiver & lower trigger frame
      addBox(gp, 0.054, 0.056, 0.34, patMat || ww.bluedSteel, 0, 0.034, -0.07);
      addBox(gp, 0.046, 0.032, 0.25, ww.parkerized, 0, -0.004, -0.01);
      // Side charging knob & brass ejection window
      addBox(gp, 0.018, 0.014, 0.058, ww.boltBright, 0.026, 0.036, -0.05);
      addBox(gp, 0.022, 0.018, 0.018, mats.chrome, 0.042, 0.036, -0.05);
      // Checkered walnut pistol grip & horizontal forend with metal grip mount
      addBox(gp, 0.038, 0.138, 0.046, patMat || ww.darkWalnut, 0, -0.078, 0.078, 0.28);
      addBox(gp, 0.048, 0.042, 0.25, patMat || ww.darkWalnut, 0, -0.008, -0.35);
      addBox(gp, 0.016, 0.018, 0.28, mats.darkSteel, 0, 0.016, -0.36);
      addSlingSwivel(gp, 0, -0.032, -0.44, mats.darkSteel);
      // Finned cooling barrel + Cutts compensator brake
      addCyl(gp, 0.017, 0.019, 0.42, ww.bluedSteel, 0, 0.034, -0.42, 14);
      for (let i = 0; i < 11; i++) {
        addCyl(gp, 0.0235, 0.0235, 0.009, mats.darkSteel, 0, 0.034, -0.25 - i * 0.024, 14);
      }
      addLatheBarrel(
        gp,
        [
          [0.021, 0],
          [0.024, 0.02],
          [0.024, 0.075],
          [0.016, 0.085],
        ],
        mats.darkSteel,
        0,
        0.034,
        -0.59,
        14
      );
      addMuzzleBore(gp, ww.boreDark, 0.009, 0, 0.034, -0.676);
      // Protective L-wing rear sight & pinned blade front sight
      addBox(gp, 0.038, 0.03, 0.044, mats.darkSteel, 0, 0.07, 0.055);
      addBox(gp, 0.022, 0.024, 0.04, ww.boreDark, 0, 0.072, 0.055);
      addFrontBladeSight(gp, 0.052, -0.64, mats.darkSteel);
      // 30-rd ribbed stick mag
      const thMag = new THREE.Group();
      addBox(thMag, 0.032, 0.215, 0.052, mats.magBlack, 0, -0.115, -0.145);
      addBox(thMag, 0.036, 0.014, 0.056, mats.gunmetal, 0, -0.222, -0.145);
      gp.add(thMag);
      gp.userData.mag = thMag;
      addScrewPins(gp, [[-0.028, 0.01, -0.02], [-0.028, 0.01, 0.04], [0.028, 0.01, -0.02]], mats.brass, 0.004);
      addTriggerGuard(gp, mats.darkSteel, -0.024, -0.016, 0.86);
      break;
    }

    case 'mp40': {
      const ww = getWw2Mats();
      // MP 40 — tubular stamped receiver w/ longitudinal flutes, reddish bakelite lower, underfolding wire stock, resting bar
      addCyl(gp, 0.027, 0.027, 0.36, patMat || ww.bluedSteel, 0, 0.028, -0.06, 16);
      // Ribbed top receiver dust cover + side bolt track
      addBox(gp, 0.018, 0.012, 0.3, mats.darkSteel, 0, 0.055, -0.06);
      addBox(gp, 0.012, 0.01, 0.16, ww.boreDark, -0.028, 0.032, -0.02);
      addCyl(gp, 0.009, 0.009, 0.035, ww.boltBright, -0.038, 0.032, 0.03, 10);
      // Bakelite lower housing & ribbed grip
      addBox(gp, 0.044, 0.048, 0.25, ww.bakelite, 0, -0.012, -0.045);
      addBox(gp, 0.038, 0.135, 0.044, ww.bakelite, 0, -0.088, 0.092, 0.24);
      addBox(gp, 0.042, 0.012, 0.048, mats.darkSteel, 0, -0.154, 0.108, 0.24);
      // Tubular ribbed magwell + release button
      addBox(gp, 0.044, 0.068, 0.058, patMat || ww.parkerized, 0, -0.024, -0.2);
      addBox(gp, 0.048, 0.01, 0.062, mats.darkSteel, 0, -0.052, -0.2);
      // Underfolding wire stock with hinge pivot disc & pivoting buttpad
      addCyl(gp, 0.018, 0.018, 0.06, mats.darkSteel, 0, -0.014, 0.095, 12);
      for (const side of [-1, 1]) {
        addCyl(gp, 0.0075, 0.0075, 0.34, mats.gunmetal, side * 0.024, -0.008, 0.25, 10);
      }
      addBox(gp, 0.058, 0.082, 0.014, mats.darkSteel, 0, -0.016, 0.42);
      addBox(gp, 0.062, 0.016, 0.018, mats.darkSteel, 0, -0.052, 0.42);
      // Slim ribbed 32-rd vertical stick magazine
      const mp40Mag = new THREE.Group();
      addBox(mp40Mag, 0.028, 0.225, 0.042, mats.magBlack, 0, -0.145, -0.2);
      addBox(mp40Mag, 0.032, 0.012, 0.046, mats.darkSteel, 0, -0.258, -0.2);
      gp.add(mp40Mag);
      gp.userData.mag = mp40Mag;
      // Stepped barrel, bakelite/steel resting bar & hooded German front sight
      addLatheBarrel(
        gp,
        [
          [0.025, 0],
          [0.02, 0.04],
          [0.015, 0.06],
          [0.014, 0.31],
          [0.018, 0.32],
          [0.016, 0.35],
        ],
        ww.bluedSteel,
        0,
        0.028,
        -0.25,
        14
      );
      addMuzzleBore(gp, ww.boreDark, 0.006, 0, 0.028, -0.602);
      addBox(gp, 0.016, 0.028, 0.21, ww.bakelite, 0, -0.002, -0.44);
      addFrontBladeSight(gp, 0.044, -0.56, mats.darkSteel, true, 0.014);
      addTangentRearSight(gp, 0.058, 0.05, mats.darkSteel, ww.boltBright);
      addTriggerGuard(gp, mats.darkSteel, -0.038, -0.028, 0.85);
      break;
    }

    case 'ppsh41': {
      const ww = getWw2Mats();
      // PPSh-41 — curved birch/walnut carbine stock, slotted ventilated shroud w/ angled muzzle brake, iconic 71-rd drum
      addSculptedRifleStock(
        gp,
        [
          [0.14, 0.018],
          [0.14, -0.036],
          [-0.08, -0.048],
          [-0.4, -0.128],
          [-0.42, -0.118],
          [-0.42, -0.005],
          [-0.06, 0.022],
        ],
        0.048,
        patMat || bodyWood,
        mats.darkSteel,
        0.418,
        -0.065,
        0.124,
        mats.darkSteel
      );
      // Stamped upper receiver & latch
      addBox(gp, 0.048, 0.044, 0.28, patMat || ww.bluedSteel, 0, 0.034, -0.05);
      addCyl(gp, 0.01, 0.01, 0.034, ww.boltBright, 0.032, 0.036, 0.0, 10);
      addBox(gp, 0.036, 0.018, 0.022, mats.darkSteel, 0, 0.06, 0.07);
      // Detailed 71-round circular drum magazine with front stamped rings & latch
      const drum = new THREE.Group();
      addCyl(drum, 0.09, 0.09, 0.058, mats.magBlack, 0, -0.086, -0.165, 24);
      addCyl(drum, 0.072, 0.072, 0.064, ww.parkerized, 0, -0.086, -0.165, 20);
      addCyl(drum, 0.028, 0.028, 0.07, mats.gunmetal, 0, -0.086, -0.165, 14);
      addBox(drum, 0.026, 0.044, 0.012, mats.darkSteel, 0, -0.02, -0.165);
      gp.add(drum);
      gp.userData.mag = drum;
      // Iconic perforated steel cooling jacket + integrated angled compensator snout
      addCoolingJacket(gp, 0.028, 0.014, 0.42, patMat || ww.bluedSteel, mats.darkSteel, ww.boreDark, 0, 0.034, -0.39, 8);
      addBox(gp, 0.048, 0.044, 0.062, ww.bluedSteel, 0, 0.034, -0.63);
      addBox(gp, 0.05, 0.042, 0.014, mats.darkSteel, 0, 0.03, -0.662, -0.32);
      addMuzzleBore(gp, ww.boreDark, 0.011, 0, 0.034, -0.666);
      addFrontBladeSight(gp, 0.058, -0.615, mats.darkSteel, true, 0.014);
      addTriggerGuard(gp, mats.darkSteel, -0.032, -0.02, 0.85);
      break;
    }

    case 'sten': {
      const ww = getWw2Mats();
      // Sten Mk II — welded British tubular steel tube, perforated short shroud, iconic left-side magazine, wire T-stock
      addCyl(gp, 0.026, 0.026, 0.44, patMat || ww.parkerized, 0, 0.028, -0.09, 16);
      // Welded seam collar & cocking slot
      addCyl(gp, 0.03, 0.03, 0.032, mats.darkSteel, 0, 0.028, -0.22, 14);
      addCyl(gp, 0.008, 0.008, 0.048, ww.boltBright, 0.034, 0.03, 0.02, 10);
      addBox(gp, 0.01, 0.01, 0.14, ww.boreDark, 0.024, 0.03, -0.02);
      // Iconic welded steel T-stock
      addCyl(gp, 0.011, 0.011, 0.31, ww.parkerized, 0, 0.01, 0.25, 10);
      addBox(gp, 0.032, 0.135, 0.014, mats.darkSteel, 0, -0.015, 0.405);
      addBox(gp, 0.038, 0.014, 0.038, mats.darkSteel, 0, 0.028, 0.12);
      // Side-mounted rectangular magazine housing & 32-rd horizontal mag
      addBox(gp, 0.068, 0.044, 0.056, mats.darkSteel, -0.048, 0.028, -0.2);
      const stenMag = new THREE.Group();
      addBox(stenMag, 0.235, 0.03, 0.044, mats.magBlack, -0.155, 0.028, -0.2);
      addBox(stenMag, 0.012, 0.034, 0.048, mats.darkSteel, -0.272, 0.028, -0.2);
      gp.add(stenMag);
      gp.userData.mag = stenMag;
      // Short perforated British cooling shroud around slender barrel
      addCoolingJacket(gp, 0.022, 0.012, 0.17, ww.parkerized, mats.darkSteel, ww.boreDark, 0, 0.028, -0.39, 4);
      addCyl(gp, 0.013, 0.013, 0.12, ww.bluedSteel, 0, 0.028, -0.5, 12);
      addMuzzleBore(gp, ww.boreDark, 0.006, 0, 0.028, -0.562);
      addBox(gp, 0.02, 0.024, 0.01, mats.darkSteel, 0, 0.054, 0.08);
      addFrontBladeSight(gp, 0.044, -0.47, mats.darkSteel);
      addBox(gp, 0.032, 0.058, 0.046, ww.parkerized, 0, -0.02, 0.08);
      addTriggerGuard(gp, mats.darkSteel, -0.024, -0.026, 0.8);
      break;
    }

    case 'm3grease': {
      const ww = getWw2Mats();
      // M3 Grease Gun — olive-parkerized stamped clamshell tube, big flip dust cover, twin wire sliding stock
      addCyl(gp, 0.034, 0.034, 0.29, patMat || ww.parkerized, 0, 0.024, -0.06, 14);
      addBox(gp, 0.064, 0.058, 0.28, patMat || ww.parkerized, 0, 0.014, -0.06);
      // Stamped clamshell center seam & hinged ejection dust cover
      addBox(gp, 0.006, 0.068, 0.292, mats.darkSteel, 0, 0.022, -0.06);
      addBox(gp, 0.01, 0.036, 0.082, mats.gunmetal, 0.035, 0.036, -0.06);
      addCyl(gp, 0.012, 0.012, 0.032, mats.darkSteel, 0.042, 0.01, 0.04, 10);
      // Hollow stamped grip frame
      addBox(gp, 0.038, 0.128, 0.052, ww.parkerized, 0, -0.074, 0.065, 0.2);
      // Twin wire collapsible stock rails + curved butt
      for (const side of [-1, 1]) {
        addCyl(gp, 0.0075, 0.0075, 0.29, mats.gunmetal, side * 0.03, 0.018, 0.21, 10);
      }
      addBox(gp, 0.068, 0.082, 0.014, mats.darkSteel, 0, 0.008, 0.355);
      // Straight .45 magazine
      const m3Mag = new THREE.Group();
      addBox(m3Mag, 0.032, 0.21, 0.048, mats.magBlack, 0, -0.12, -0.145);
      addBox(m3Mag, 0.036, 0.012, 0.052, mats.darkSteel, 0, -0.225, -0.145);
      gp.add(m3Mag);
      gp.userData.mag = m3Mag;
      // Heavy barrel collar + short stubby muzzle
      addCyl(gp, 0.026, 0.026, 0.042, mats.darkSteel, 0, 0.026, -0.215, 14);
      addCyl(gp, 0.016, 0.018, 0.26, ww.bluedSteel, 0, 0.026, -0.34, 12);
      addMuzzleBore(gp, ww.boreDark, 0.0085, 0, 0.026, -0.472);
      addFrontBladeSight(gp, 0.045, -0.23, mats.darkSteel);
      addBox(gp, 0.02, 0.024, 0.01, mats.darkSteel, 0, 0.062, 0.05);
      addTriggerGuard(gp, mats.darkSteel, -0.028, -0.018, 0.82);
      break;
    }

    case 'm1garand': {
      const ww = getWw2Mats();
      // M1 Garand — rich sculpted walnut stock, twin wood handguards, gas cylinder, bayonet lug, peep sight
      addSculptedRifleStock(
        gp,
        [
          [-0.44, -0.122],
          [-0.44, 0.012],
          [-0.14, 0.012],
          [0.06, 0.008],
          [0.52, 0.012],
          [0.52, 0.052],
          [-0.12, 0.044],
        ],
        0.046,
        patMat || ww.darkWalnut,
        mats.darkSteel,
        0.442,
        -0.055,
        0.132,
        mats.darkSteel
      );
      // En-bloc receiver, brass bolt top & charging handle
      addBox(gp, 0.05, 0.052, 0.22, patMat || ww.parkerized, 0, 0.04, 0.025);
      addBox(gp, 0.032, 0.016, 0.11, ww.boltBright, 0, 0.066, 0.02);
      addBox(gp, 0.018, 0.014, 0.045, mats.darkSteel, 0.03, 0.044, -0.02);
      // Rear & front upper wooden handguards + steel barrel bands
      addBox(gp, 0.044, 0.028, 0.28, patMat || ww.darkWalnut, 0, 0.056, -0.24);
      addBox(gp, 0.042, 0.024, 0.16, patMat || ww.darkWalnut, 0, 0.052, -0.49);
      addBarrelBands(gp, [-0.14, -0.39, -0.58], 0.052, 0.054, 0.036, mats.darkSteel);
      // Stepped barrel + signature under-barrel gas cylinder tube & bayonet lug
      addCyl(gp, 0.014, 0.017, 0.62, ww.bluedSteel, 0, 0.038, -0.56, 14);
      addCyl(gp, 0.015, 0.015, 0.28, ww.parkerized, 0, 0.016, -0.68, 12);
      addBox(gp, 0.02, 0.026, 0.036, mats.darkSteel, 0, 0.002, -0.78);
      addMuzzleBore(gp, ww.boreDark, 0.0065, 0, 0.038, -0.872);
      // Protected wing front sight & adjustable rear aperture sight
      addFrontBladeSight(gp, 0.056, -0.82, mats.darkSteel);
      addBox(gp, 0.024, 0.026, 0.012, mats.darkSteel, -0.014, 0.062, -0.82);
      addBox(gp, 0.024, 0.026, 0.012, mats.darkSteel, 0.014, 0.062, -0.82);
      addBox(gp, 0.032, 0.028, 0.03, mats.darkSteel, 0, 0.072, 0.1);
      addSlingSwivel(gp, 0, 0.005, -0.58, mats.darkSteel);
      addTriggerGuard(gp, mats.darkSteel, -0.014, 0.062, 0.88);
      break;
    }

    case 'kar98k': {
      const ww = getWw2Mats();
      // Karabiner 98k — laminated German walnut stock, brass takedown disc, turned-down bolt, hooded front sight
      addSculptedRifleStock(
        gp,
        [
          [-0.45, -0.125],
          [-0.45, 0.01],
          [-0.14, 0.01],
          [0.58, 0.012],
          [0.58, 0.048],
          [-0.14, 0.042],
        ],
        0.044,
        patMat || ww.darkWalnut,
        mats.darkSteel,
        0.452,
        -0.056,
        0.132,
        mats.darkSteel
      );
      // Iconic brass bolt-disassembly disc embedded in the stock!
      for (const side of [-1, 1]) {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.004, 14), mats.brass);
        disc.rotation.z = Math.PI / 2;
        disc.position.set(side * 0.024, -0.048, 0.31);
        gp.add(disc);
      }
      // Mauser receiver ring & wood upper handguard
      addBox(gp, 0.046, 0.042, 0.23, patMat || ww.bluedSteel, 0, 0.042, 0.0);
      addBox(gp, 0.042, 0.024, 0.36, patMat || bodyWood, 0, 0.058, -0.32);
      addBarrelBands(gp, [-0.3, -0.56], 0.05, 0.054, 0.036, mats.darkSteel);
      // Cleaning rod nestled beneath barrel
      addCyl(gp, 0.005, 0.005, 0.22, mats.gunmetal, 0, 0.006, -0.68, 8);
      // Turned-down chrome Mauser bolt handle + ball knob
      const kBolt = new THREE.Group();
      addCyl(kBolt, 0.011, 0.011, 0.14, ww.boltBright, 0, 0.046, 0.02, 10);
      addBox(kBolt, 0.048, 0.012, 0.014, ww.boltBright, 0.036, 0.044, 0.025, 0, 0, -0.52);
      const kKnob = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 10), ww.boltBright);
      kKnob.position.set(0.058, 0.022, 0.025);
      kBolt.add(kKnob);
      gp.add(kBolt);
      gp.userData.bolt = kBolt;
      // Tapered German barrel, tangent rear sight & iconic hooded front sight
      addLatheBarrel(
        gp,
        [
          [0.017, 0],
          [0.0155, 0.22],
          [0.013, 0.5],
          [0.012, 0.64],
        ],
        ww.bluedSteel,
        0,
        0.044,
        -0.29,
        14
      );
      addMuzzleBore(gp, ww.boreDark, 0.006, 0, 0.044, -0.932);
      addTangentRearSight(gp, 0.068, -0.22, mats.darkSteel, ww.boltBright);
      addFrontBladeSight(gp, 0.06, -0.89, mats.darkSteel, true, 0.014);
      addTriggerGuard(gp, mats.darkSteel, -0.014, 0.06, 0.86);
      break;
    }

    case 'mosin': {
      const ww = getWw2Mats();
      // Mosin-Nagant M91/30 — extra-long Soviet rifle, brass barrel bands, straight bolt handle, globe front sight
      addSculptedRifleStock(
        gp,
        [
          [-0.45, -0.125],
          [-0.45, 0.012],
          [0.64, 0.012],
          [0.64, 0.048],
          [-0.14, 0.042],
        ],
        0.044,
        patMat || bodyWood,
        mats.darkSteel,
        0.452,
        -0.056,
        0.132,
        mats.darkSteel
      );
      addBox(gp, 0.046, 0.042, 0.24, patMat || ww.bluedSteel, 0, 0.042, 0.0);
      addBox(gp, 0.04, 0.022, 0.42, patMat || ww.darkWalnut, 0, 0.058, -0.34);
      // Signature Soviet brass barrel retention bands
      addBarrelBands(gp, [-0.28, -0.6], 0.048, 0.052, 0.036, mats.brass);
      // Straight bolt handle with sphere knob & safety cocking piece
      const mBolt = new THREE.Group();
      addCyl(mBolt, 0.011, 0.011, 0.14, ww.boltBright, 0, 0.046, 0.03, 10);
      addCyl(mBolt, 0.008, 0.008, 0.048, ww.boltBright, 0.038, 0.046, 0.03, 10).rotation.set(0, 0, Math.PI / 2);
      const mKnob = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 10), ww.boltBright);
      mKnob.position.set(0.064, 0.046, 0.03);
      mBolt.add(mKnob);
      addCyl(mBolt, 0.014, 0.014, 0.022, mats.darkSteel, 0, 0.046, 0.105, 10);
      gp.add(mBolt);
      gp.userData.bolt = mBolt;
      // Extra-long 7.62×54R barrel + full-length cleaning rod + globe front sight
      addLatheBarrel(
        gp,
        [
          [0.0165, 0],
          [0.0145, 0.3],
          [0.0125, 0.65],
          [0.0115, 0.78],
        ],
        ww.bluedSteel,
        0,
        0.044,
        -0.29,
        14
      );
      addCyl(gp, 0.0048, 0.0048, 0.42, mats.gunmetal, 0, 0.008, -0.78, 8);
      addMuzzleBore(gp, ww.boreDark, 0.006, 0, 0.044, -1.072);
      addTangentRearSight(gp, 0.068, -0.24, mats.darkSteel, ww.boltBright);
      addFrontBladeSight(gp, 0.06, -1.02, mats.darkSteel, true, 0.015);
      // Deep integral Soviet magazine box beneath receiver
      addBox(gp, 0.034, 0.056, 0.092, mats.darkSteel, 0, -0.008, -0.045);
      addTriggerGuard(gp, mats.darkSteel, -0.014, 0.06, 0.86);
      break;
    }

    case 'lee_enfield': {
      const ww = getWw2Mats();
      // Lee-Enfield No.4 Mk I — British brass buttplate, two-piece walnut stock, 10-rd protruding mag, protective ear sight
      addSculptedRifleStock(
        gp,
        [
          [-0.45, -0.125],
          [-0.45, 0.012],
          [0.54, 0.012],
          [0.54, 0.048],
          [-0.14, 0.04],
        ],
        0.044,
        patMat || bodyWood,
        mats.brass,
        0.452,
        -0.056,
        0.132,
        mats.brass
      );
      // Receiver bridge & dual-piece upper handguard
      addBox(gp, 0.046, 0.044, 0.24, patMat || ww.parkerized, 0, 0.042, 0.0);
      addBox(gp, 0.042, 0.022, 0.34, patMat || bodyWood, 0, 0.058, -0.28);
      addBarrelBands(gp, [-0.26, -0.52], 0.05, 0.054, 0.036, mats.brass);
      // Signature protruding 10-round detachable steel magazine
      const leMag = new THREE.Group();
      addBox(leMag, 0.038, 0.12, 0.068, mats.magBlack, 0, -0.048, -0.055);
      addBox(leMag, 0.04, 0.014, 0.072, mats.gunmetal, 0, -0.106, -0.055);
      gp.add(leMag);
      gp.userData.mag = leMag;
      // Fast rear-locking Lee-Enfield bolt
      const leBolt = new THREE.Group();
      addCyl(leBolt, 0.011, 0.011, 0.14, ww.boltBright, 0, 0.044, 0.025, 10);
      addBox(leBolt, 0.042, 0.014, 0.014, ww.boltBright, 0.036, 0.04, 0.04, 0, 0, -0.35);
      const leKnob = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 10), ww.boltBright);
      leKnob.position.set(0.056, 0.026, 0.04);
      leBolt.add(leKnob);
      gp.add(leBolt);
      gp.userData.bolt = leBolt;
      addLatheBarrel(
        gp,
        [
          [0.016, 0],
          [0.014, 0.3],
          [0.012, 0.6],
        ],
        ww.bluedSteel,
        0,
        0.042,
        -0.28,
        14
      );
      addMuzzleBore(gp, ww.boreDark, 0.006, 0, 0.042, -0.882);
      // British Mk I rear flip aperture & protective front sight ears
      addBox(gp, 0.026, 0.032, 0.022, mats.darkSteel, 0, 0.068, 0.085);
      addFrontBladeSight(gp, 0.058, -0.84, mats.darkSteel);
      addBox(gp, 0.006, 0.028, 0.022, mats.darkSteel, -0.014, 0.068, -0.84);
      addBox(gp, 0.006, 0.028, 0.022, mats.darkSteel, 0.014, 0.068, -0.84);
      addTriggerGuard(gp, mats.darkSteel, -0.014, 0.06, 0.86);
      break;
    }

    case 'stg44': {
      const ww = getWw2Mats();
      // StG 44 — stamped ribbed receiver, wooden buttstock angled inline, curved 30-rd banana mag, high hooded sight tower
      addSculptedRifleStock(
        gp,
        [
          [-0.41, -0.105],
          [-0.41, 0.02],
          [-0.12, 0.026],
          [-0.12, -0.032],
        ],
        0.044,
        patMat || ww.darkWalnut,
        mats.darkSteel,
        0.412,
        -0.042,
        0.125,
        mats.darkSteel
      );
      addBox(gp, 0.048, 0.06, 0.44, patMat || ww.bluedSteel, 0, 0.034, -0.08);
      // Stamped stiffening ribs & dust cover on receiver side
      for (const side of [-1, 1]) {
        addBox(gp, 0.004, 0.016, 0.34, mats.gunmetal, side * 0.026, 0.042, -0.08);
      }
      addCyl(gp, 0.009, 0.009, 0.036, ww.boltBright, -0.036, 0.046, -0.06, 10);
      addBox(gp, 0.04, 0.132, 0.048, ww.bakelite, 0, -0.084, 0.082, 0.28);
      // Vent-ribbed stamped handguard shroud
      addCoolingJacket(gp, 0.026, 0.015, 0.24, patMat || ww.parkerized, mats.darkSteel, ww.boreDark, 0, 0.03, -0.39, 5);
      // Iconic curved 30-round Sturmgewehr banana magazine (2 angled segments)
      const stgMag = new THREE.Group();
      addBox(stgMag, 0.032, 0.115, 0.064, mats.magBlack, 0, -0.062, -0.145, -0.18);
      addBox(stgMag, 0.032, 0.115, 0.062, mats.magBlack, 0, -0.16, -0.175, -0.4);
      addBox(stgMag, 0.036, 0.012, 0.066, mats.darkSteel, 0, -0.214, -0.2, -0.4);
      gp.add(stgMag);
      gp.userData.mag = stgMag;
      // Stepped barrel + signature over-barrel gas cylinder tube & tall front sight tower
      addCyl(gp, 0.015, 0.017, 0.44, ww.bluedSteel, 0, 0.03, -0.52, 14);
      addCyl(gp, 0.014, 0.014, 0.34, ww.parkerized, 0, 0.062, -0.44, 12);
      addBox(gp, 0.02, 0.068, 0.032, mats.darkSteel, 0, 0.062, -0.62);
      addFrontBladeSight(gp, 0.088, -0.62, mats.darkSteel, true, 0.013);
      addTangentRearSight(gp, 0.072, 0.02, mats.darkSteel, ww.boltBright);
      addMuzzleBore(gp, ww.boreDark, 0.0065, 0, 0.03, -0.742);
      addTriggerGuard(gp, mats.darkSteel, -0.028, 0.005, 0.9);
      break;
    }

    case 'm1carbine': {
      const ww = getWw2Mats();
      // M1 Carbine — nimble slender walnut paratrooper carbine, 15-rd straight mag, upper barrel band
      addSculptedRifleStock(
        gp,
        [
          [-0.4, -0.105],
          [-0.4, 0.01],
          [0.39, 0.01],
          [0.39, 0.044],
          [-0.14, 0.038],
        ],
        0.04,
        patMat || bodyWood,
        mats.darkSteel,
        0.402,
        -0.046,
        0.114,
        mats.darkSteel
      );
      addBox(gp, 0.042, 0.038, 0.19, patMat || ww.parkerized, 0, 0.038, 0.0);
      addBox(gp, 0.038, 0.022, 0.24, patMat || bodyWood, 0, 0.052, -0.22);
      addBarrelBands(gp, [-0.34], 0.046, 0.048, 0.032, mats.darkSteel);
      addBox(gp, 0.028, 0.014, 0.06, ww.boltBright, 0.01, 0.056, -0.02);
      // 15-rd straight detachable magazine
      const mcMag = new THREE.Group();
      addBox(mcMag, 0.03, 0.135, 0.048, mats.magBlack, 0, -0.058, -0.09);
      addBox(mcMag, 0.034, 0.012, 0.052, mats.darkSteel, 0, -0.125, -0.09);
      gp.add(mcMag);
      gp.userData.mag = mcMag;
      addLatheBarrel(
        gp,
        [
          [0.014, 0],
          [0.0125, 0.3],
          [0.0115, 0.48],
        ],
        ww.bluedSteel,
        0,
        0.036,
        -0.25,
        14
      );
      addMuzzleBore(gp, ww.boreDark, 0.006, 0, 0.036, -0.732);
      addBox(gp, 0.022, 0.022, 0.016, mats.darkSteel, 0, 0.062, 0.075);
      addFrontBladeSight(gp, 0.052, -0.69, mats.darkSteel);
      addBox(gp, 0.022, 0.022, 0.01, mats.darkSteel, -0.012, 0.058, -0.69);
      addBox(gp, 0.022, 0.022, 0.01, mats.darkSteel, 0.012, 0.058, -0.69);
      addTriggerGuard(gp, mats.darkSteel, -0.014, 0.05, 0.84);
      break;
    }

    case 'trench_gun': {
      const ww = getWw2Mats();
      // Winchester M1897 Trench Gun — classic walnut stock, exposed hammer, ribbed pump, perforated barrel heat shield & bayonet lug
      addSculptedRifleStock(
        gp,
        [
          [-0.44, -0.12],
          [-0.44, 0.005],
          [-0.08, 0.008],
          [-0.08, 0.048],
          [-0.18, 0.044],
        ],
        0.048,
        patMat || ww.darkWalnut,
        mats.darkSteel,
        0.442,
        -0.058,
        0.126,
        mats.darkSteel
      );
      addBox(gp, 0.052, 0.066, 0.25, patMat || ww.bluedSteel, 0, 0.03, 0.0);
      // Exposed external hammer & ejection port
      addBox(gp, 0.014, 0.032, 0.024, ww.boltBright, 0, 0.056, 0.11, -0.5);
      addBox(gp, 0.012, 0.026, 0.09, ww.boltBright, 0.025, 0.036, -0.03);
      // Heavy 12-gauge barrel + authentic perforated steel heat shield jacket
      addCoolingJacket(gp, 0.027, 0.017, 0.36, patMat || ww.parkerized, mats.darkSteel, ww.bluedSteel, 0, 0.042, -0.54, 7);
      addCyl(gp, 0.021, 0.021, 0.14, ww.bluedSteel, 0, 0.042, -0.78, 14);
      addMuzzleBore(gp, ww.boreDark, 0.014, 0, 0.042, -0.852);
      // Tubular magazine under barrel + bayonet adapter band
      addCyl(gp, 0.017, 0.017, 0.62, ww.bluedSteel, 0, 0.004, -0.48, 12);
      addBox(gp, 0.048, 0.064, 0.026, mats.darkSteel, 0, 0.02, -0.73);
      addFrontBladeSight(gp, 0.064, -0.73, mats.brass);
      // Ribbed walnut pump forend (animated along Z on fire)
      const pump = new THREE.Group();
      addBox(pump, 0.056, 0.054, 0.195, patMat || ww.darkWalnut, 0, -0.002, 0);
      for (let i = 0; i < 6; i++) {
        addBox(pump, 0.059, 0.044, 0.009, ww.leather, 0, -0.002, -0.07 + i * 0.028);
      }
      pump.position.z = -0.34;
      gp.add(pump);
      gp.userData.pump = pump;
      addScrewPins(gp, [[-0.028, 0.022, 0.04], [0.028, 0.022, 0.04]], mats.darkSteel, 0.0045);
      addTriggerGuard(gp, mats.darkSteel, -0.022, 0.04, 0.88);
      break;
    }

    case 'mg42': {
      const ww = getWw2Mats();
      // MG 42 — Hitler's Buzzsaw: square slotted cooling shroud, flared booster cone, side drum & draped brass belt, wide bipod
      addSculptedRifleStock(
        gp,
        [
          [-0.42, -0.078],
          [-0.42, 0.042],
          [-0.14, 0.05],
          [-0.14, -0.015],
        ],
        0.05,
        patMat || ww.darkWalnut,
        mats.darkSteel,
        0.422,
        -0.018,
        0.122,
        mats.darkSteel
      );
      addBox(gp, 0.07, 0.072, 0.44, patMat || ww.bluedSteel, 0, 0.032, -0.06);
      // Hinged top feed cover ribs & rear tangent sight
      addBox(gp, 0.066, 0.014, 0.24, ww.parkerized, 0, 0.072, -0.08);
      addTangentRearSight(gp, 0.082, -0.22, mats.darkSteel, ww.boltBright);
      // Bakelite angled pistol grip
      addBox(gp, 0.042, 0.135, 0.052, ww.bakelite, 0, -0.088, 0.095, 0.25);
      // Side assault drum magazine + draped shimmering brass cartridge belt feeding into receiver!
      const mgDrum = new THREE.Group();
      addCyl(mgDrum, 0.076, 0.076, 0.07, mats.olive, -0.082, 0.012, -0.08, 18);
      addCyl(mgDrum, 0.058, 0.058, 0.076, ww.parkerized, -0.082, 0.012, -0.08, 14);
      addCartridgeBelt(mgDrum, 6, -0.035, 0.044, -0.08, mats.brass, ww.copper, mats.darkSteel);
      gp.add(mgDrum);
      gp.userData.mag = mgDrum;
      // Iconic square perforated cooling shroud (recessed dark barrel inside slotted bars)
      addCyl(gp, 0.02, 0.022, 0.64, ww.boreDark, 0, 0.032, -0.58, 12);
      for (const [ox, oy] of [
        [0.028, 0.028],
        [-0.028, 0.028],
        [0.028, -0.028],
        [-0.028, -0.028],
      ]) {
        addBox(gp, 0.012, 0.012, 0.62, patMat || ww.bluedSteel, ox, 0.032 + oy, -0.56);
      }
      for (let i = 0; i < 8; i++) {
        addBox(gp, 0.064, 0.064, 0.022, patMat || ww.parkerized, 0, 0.032, -0.28 - i * 0.076);
      }
      // Signature flared MG42 muzzle booster cone
      addLatheBarrel(
        gp,
        [
          [0.026, 0],
          [0.022, 0.03],
          [0.034, 0.1],
          [0.024, 0.1],
        ],
        mats.darkSteel,
        0,
        0.032,
        -0.88,
        16
      );
      addMuzzleBore(gp, ww.boreDark, 0.011, 0, 0.032, -0.982);
      addFrontBladeSight(gp, 0.068, -0.84, mats.darkSteel);
      addBipod(gp, mats, -0.04, -0.7, true);
      addTriggerGuard(gp, mats.darkSteel, -0.032, 0.018, 0.92);
      break;
    }

    case 'bar': {
      const ww = getWw2Mats();
      // M1918A2 BAR — bulky walnut rifle stock & forend, parkerized steel receiver, carry handle, 20-rd straight mag, bipod
      addSculptedRifleStock(
        gp,
        [
          [-0.45, -0.118],
          [-0.45, 0.018],
          [-0.08, 0.02],
          [-0.08, 0.062],
          [-0.18, 0.056],
        ],
        0.052,
        patMat || ww.darkWalnut,
        mats.darkSteel,
        0.452,
        -0.05,
        0.136,
        mats.darkSteel
      );
      addBox(gp, 0.06, 0.074, 0.36, patMat || ww.parkerized, 0, 0.034, -0.02);
      addBox(gp, 0.014, 0.028, 0.085, ww.boltBright, 0.028, 0.044, -0.04);
      // Iconic carry handle bracket mounted on top
      addBox(gp, 0.016, 0.046, 0.014, mats.darkSteel, -0.02, 0.086, -0.14);
      addCyl(gp, 0.015, 0.015, 0.095, ww.bakelite, -0.042, 0.106, -0.18, 12);
      // Bulky squared wooden forend grip with cooling grooves
      addBox(gp, 0.056, 0.052, 0.35, patMat || ww.darkWalnut, 0, -0.002, -0.34);
      addBarrelBands(gp, [-0.22, -0.46], 0.062, 0.058, 0.002, mats.darkSteel);
      const barMag = new THREE.Group();
      addBox(barMag, 0.038, 0.17, 0.076, mats.magBlack, 0, -0.098, -0.12);
      addBox(barMag, 0.042, 0.014, 0.08, mats.darkSteel, 0, -0.182, -0.12);
      gp.add(barMag);
      gp.userData.mag = barMag;
      addCyl(gp, 0.018, 0.021, 0.6, ww.bluedSteel, 0, 0.036, -0.62, 14);
      addCyl(gp, 0.014, 0.014, 0.42, ww.parkerized, 0, 0.004, -0.54, 12);
      addCyl(gp, 0.022, 0.018, 0.065, mats.darkSteel, 0, 0.036, -0.92, 14);
      addMuzzleBore(gp, ww.boreDark, 0.009, 0, 0.036, -0.954);
      addTangentRearSight(gp, 0.076, 0.09, mats.darkSteel, ww.boltBright);
      addFrontBladeSight(gp, 0.056, -0.84, mats.darkSteel);
      addBipod(gp, mats, -0.04, -0.7, true);
      addTriggerGuard(gp, mats.darkSteel, -0.028, 0.04, 0.92);
      break;
    }

    case 'bren': {
      const ww = getWw2Mats();
      // Bren Mk II — iconic curved top-mounted 30-rd magazine, carry handle, walnut buttstock & brass plate, flash hider
      addSculptedRifleStock(
        gp,
        [
          [-0.42, -0.085],
          [-0.42, 0.032],
          [-0.14, 0.04],
          [-0.14, -0.018],
        ],
        0.048,
        patMat || bodyWood,
        mats.brass,
        0.422,
        -0.026,
        0.118,
        mats.darkSteel
      );
      addBox(gp, 0.058, 0.07, 0.46, patMat || ww.parkerized, 0, 0.03, -0.06);
      addBox(gp, 0.042, 0.132, 0.048, patMat || bodyWood, 0, -0.088, 0.1, 0.26);
      // Signature carry handle mounted right of barrel
      addBox(gp, 0.014, 0.052, 0.016, mats.darkSteel, 0.024, 0.076, -0.26);
      addCyl(gp, 0.014, 0.014, 0.088, ww.darkWalnut, 0.046, 0.098, -0.26, 12);
      // Iconic top-mounted curved 30-round Bren magazine (2-segment curve!)
      const brenMag = new THREE.Group();
      addBox(brenMag, 0.036, 0.13, 0.064, mats.magBlack, 0, 0.115, -0.1, 0.18);
      addBox(brenMag, 0.036, 0.11, 0.062, mats.magBlack, 0, 0.22, -0.068, 0.36);
      addBox(brenMag, 0.04, 0.012, 0.066, mats.darkSteel, 0, 0.27, -0.046, 0.36);
      gp.add(brenMag);
      gp.userData.mag = brenMag;
      // Stepped barrel + conical flash hider + offset sights
      addCyl(gp, 0.018, 0.022, 0.56, ww.bluedSteel, 0, 0.036, -0.56, 14);
      addCyl(gp, 0.015, 0.015, 0.42, ww.parkerized, 0, 0.004, -0.5, 12);
      addLatheBarrel(
        gp,
        [
          [0.018, 0],
          [0.028, 0.08],
          [0.022, 0.08],
        ],
        mats.darkSteel,
        0,
        0.036,
        -0.84,
        14
      );
      addMuzzleBore(gp, ww.boreDark, 0.01, 0, 0.036, -0.922);
      addBox(gp, 0.012, 0.042, 0.016, mats.darkSteel, -0.032, 0.072, -0.78);
      addBox(gp, 0.014, 0.042, 0.02, mats.darkSteel, -0.034, 0.072, 0.06);
      addBipod(gp, mats, -0.04, -0.62, true);
      addTriggerGuard(gp, mats.darkSteel, -0.028, 0.04, 0.9);
      break;
    }

    case 'dp28': {
      const ww = getWw2Mats();
      // DP-28 — unmistakable flat 47-rd "dinner plate" pan magazine w/ leather carry strap nub & ribbed barrel shroud
      addSculptedRifleStock(
        gp,
        [
          [-0.45, -0.122],
          [-0.45, 0.01],
          [-0.08, 0.014],
          [-0.08, 0.052],
        ],
        0.048,
        patMat || bodyWood,
        mats.darkSteel,
        0.452,
        -0.054,
        0.132,
        mats.darkSteel
      );
      addBox(gp, 0.054, 0.062, 0.48, patMat || ww.bluedSteel, 0, 0.028, -0.06);
      // Iconic flat top-mounted circular 47-round pan magazine with radial ribs
      const panMag = new THREE.Group();
      addCyl(panMag, 0.122, 0.122, 0.038, mats.magBlack, 0, 0.084, -0.14, 28);
      addCyl(panMag, 0.044, 0.044, 0.046, ww.parkerized, 0, 0.084, -0.14, 16);
      addCyl(panMag, 0.095, 0.095, 0.042, mats.darkSteel, 0, 0.084, -0.14, 24);
      // Front leather tab loop on pan
      addBox(panMag, 0.024, 0.008, 0.042, ww.leather, 0, 0.106, -0.245);
      gp.add(panMag);
      gp.userData.mag = panMag;
      // Perforated Soviet barrel jacket + flared conical muzzle flash hider
      addCoolingJacket(gp, 0.028, 0.016, 0.46, patMat || ww.parkerized, mats.darkSteel, ww.bluedSteel, 0, 0.034, -0.5, 8);
      addCyl(gp, 0.016, 0.016, 0.22, ww.bluedSteel, 0, 0.034, -0.82, 14);
      addLatheBarrel(
        gp,
        [
          [0.017, 0],
          [0.032, 0.09],
          [0.024, 0.09],
        ],
        mats.darkSteel,
        0,
        0.034,
        -0.91,
        14
      );
      addMuzzleBore(gp, ww.boreDark, 0.011, 0, 0.034, -1.002);
      addFrontBladeSight(gp, 0.056, -0.88, mats.darkSteel, true, 0.014);
      addBipod(gp, mats, -0.04, -0.68, true);
      addTriggerGuard(gp, mats.darkSteel, -0.028, 0.04, 0.9);
      break;
    }

    case 'springfield': {
      const ww = getWw2Mats();
      // M1903A4 Springfield — warm oil-finished walnut stock, brass bands, turned chrome bolt, vintage M73B1 brass-turret scope
      addSculptedRifleStock(
        gp,
        [
          [-0.45, -0.125],
          [-0.45, 0.012],
          [0.56, 0.012],
          [0.56, 0.048],
          [-0.14, 0.042],
        ],
        0.044,
        patMat || ww.darkWalnut,
        mats.brass,
        0.452,
        -0.056,
        0.132,
        mats.darkSteel
      );
      addBox(gp, 0.046, 0.042, 0.24, patMat || ww.bluedSteel, 0, 0.042, 0.0);
      addBox(gp, 0.042, 0.022, 0.34, patMat || ww.darkWalnut, 0, 0.056, -0.28);
      addBarrelBands(gp, [-0.24, -0.5], 0.05, 0.054, 0.036, mats.darkSteel);
      addSlingSwivel(gp, 0, 0.005, -0.5, mats.darkSteel);
      // Swept chrome sniper bolt clearing the scope
      const spBolt = new THREE.Group();
      addCyl(spBolt, 0.011, 0.011, 0.14, ww.boltBright, 0, 0.046, 0.025, 10);
      addBox(spBolt, 0.044, 0.013, 0.014, ww.boltBright, 0.036, 0.038, 0.025, 0, 0, -0.52);
      const spKnob = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 10), ww.boltBright);
      spKnob.position.set(0.056, 0.018, 0.025);
      spBolt.add(spKnob);
      gp.add(spBolt);
      gp.userData.bolt = spBolt;
      // Tapered blued sniper barrel + classic slender M73B1 brass-turret telescopic scope
      addLatheBarrel(
        gp,
        [
          [0.016, 0],
          [0.014, 0.3],
          [0.012, 0.64],
        ],
        ww.bluedSteel,
        0,
        0.044,
        -0.29,
        14
      );
      addMuzzleBore(gp, ww.boreDark, 0.006, 0, 0.044, -0.932);
      addWw2Scope(gp, mats.darkSteel, mats.brass, mats.opticLens, 0.112, -0.06, 0.38, 0.022);
      addTriggerGuard(gp, mats.darkSteel, -0.014, 0.06, 0.86);
      break;
    }

    case 'ptrs41': {
      const ww = getWw2Mats();
      // PTRS-41 Anti-Tank — massive 14.5mm Soviet semi-auto cannon, padded leather cheek/butt, huge multi-baffle brake, bipod
      addSculptedRifleStock(
        gp,
        [
          [-0.44, -0.085],
          [-0.44, 0.045],
          [-0.1, 0.052],
          [-0.1, -0.015],
        ],
        0.058,
        patMat || ww.darkWalnut,
        ww.leather,
        0.444,
        -0.02,
        0.132,
        mats.darkSteel
      );
      // Heavy riveted anti-tank receiver + over-barrel gas shroud
      addBox(gp, 0.072, 0.082, 0.58, patMat || ww.parkerized, 0, 0.036, -0.04);
      addCyl(gp, 0.018, 0.018, 0.38, mats.darkSteel, 0, 0.082, -0.44, 12);
      addBox(gp, 0.048, 0.14, 0.058, patMat || ww.darkWalnut, 0, -0.095, 0.12, 0.24);
      // Heavy 5-round hinged bottom anti-tank magazine
      const ptMag = new THREE.Group();
      addBox(ptMag, 0.062, 0.148, 0.155, mats.magBlack, 0, -0.098, -0.14);
      addBox(ptMag, 0.066, 0.016, 0.16, mats.gunmetal, 0, -0.168, -0.14);
      gp.add(ptMag);
      gp.userData.mag = ptMag;
      // Extra-long fluted 14.5mm barrel + massive twin-port anti-tank muzzle brake
      addLatheBarrel(
        gp,
        [
          [0.036, 0],
          [0.032, 0.2],
          [0.027, 0.6],
          [0.026, 0.94],
        ],
        ww.bluedSteel,
        0,
        0.048,
        -0.31,
        16
      );
      addBox(gp, 0.128, 0.07, 0.175, mats.darkSteel, 0, 0.048, -1.29);
      addBox(gp, 0.132, 0.038, 0.03, ww.boreDark, 0, 0.048, -1.25);
      addBox(gp, 0.132, 0.038, 0.03, ww.boreDark, 0, 0.048, -1.32);
      addMuzzleBore(gp, ww.boreDark, 0.015, 0, 0.048, -1.38);
      addScrewPins(
        gp,
        [
          [-0.038, 0.04, 0.12],
          [-0.038, 0.04, 0.0],
          [-0.038, 0.04, -0.16],
          [0.038, 0.04, 0.12],
          [0.038, 0.04, 0.0],
          [0.038, 0.04, -0.16],
        ],
        mats.brass,
        0.0045
      );
      addTangentRearSight(gp, 0.088, -0.22, mats.darkSteel, ww.boltBright);
      addFrontBladeSight(gp, 0.082, -1.16, mats.darkSteel, true, 0.016);
      addBipod(gp, mats, -0.055, -0.7, true);
      addTriggerGuard(gp, mats.darkSteel, -0.038, 0.04, 1.0);
      break;
    }
  }

  if (custom?.decor) {
    attachWeaponDecorations(
      gp,
      weaponId,
      mats,
      custom.decor,
      custom.showLaserBeam !== false,
      isSoftwareGl
    );
  }

  return gp;
}
