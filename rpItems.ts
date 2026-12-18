import * as THREE from 'three';
import { glassMat, pbrMat } from '../materials';
import type { RpItemId } from '../rpItems';

interface RpMatSet {
  darkSteel: THREE.MeshStandardMaterial;
  chrome: THREE.MeshPhysicalMaterial;
  yellow: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  paper: THREE.MeshStandardMaterial;
  redFolder: THREE.MeshStandardMaterial;
  whiteCeramic: THREE.MeshPhysicalMaterial;
  coffeeDark: THREE.MeshStandardMaterial;
  donutDough: THREE.MeshStandardMaterial;
  pinkIcing: THREE.MeshPhysicalMaterial;
  plasticBlack: THREE.MeshStandardMaterial;
  badgeWhite: THREE.MeshStandardMaterial;
  flareRed: THREE.MeshStandardMaterial;
  ledGreen: THREE.MeshStandardMaterial;
  ledRed: THREE.MeshStandardMaterial;
  ledBlue: THREE.MeshStandardMaterial;
  ledAmber: THREE.MeshStandardMaterial;
  vialGlow: THREE.MeshStandardMaterial;
  opticLens: THREE.MeshPhysicalMaterial;
  waterBlue: THREE.MeshPhysicalMaterial;
  brass: THREE.MeshStandardMaterial;
  screenCyan: THREE.MeshStandardMaterial;
}

let cachedRpMats: RpMatSet | null = null;

function getRpMats(isSoftwareGl: boolean): RpMatSet {
  if (cachedRpMats) return cachedRpMats;
  cachedRpMats = {
    darkSteel: pbrMat(0x20252d, { metalness: 0.86, roughness: 0.34 }),
    chrome: new THREE.MeshPhysicalMaterial({
      color: 0xd8dee6,
      metalness: 0.96,
      roughness: 0.14,
      clearcoat: 0.4,
    }),
    yellow: pbrMat(0xd6a622, { metalness: 0.12, roughness: 0.48 }),
    wood: pbrMat(0x7c4b27, { metalness: 0.04, roughness: 0.68 }),
    paper: pbrMat(0xe8e4d8, { metalness: 0.0, roughness: 0.92 }),
    redFolder: pbrMat(0x8e2222, { metalness: 0.04, roughness: 0.78 }),
    whiteCeramic: new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      metalness: 0.02,
      roughness: 0.22,
      clearcoat: 0.75,
    }),
    coffeeDark: pbrMat(0x2b170b, { metalness: 0.05, roughness: 0.18 }),
    donutDough: pbrMat(0xc48b52, { metalness: 0.0, roughness: 0.82 }),
    pinkIcing: new THREE.MeshPhysicalMaterial({
      color: 0xf472b6,
      metalness: 0.0,
      roughness: 0.28,
      clearcoat: 0.65,
    }),
    plasticBlack: pbrMat(0x16191f, { metalness: 0.12, roughness: 0.64 }),
    badgeWhite: pbrMat(0xe2e8f0, { metalness: 0.06, roughness: 0.38 }),
    flareRed: pbrMat(0xbd1e1e, { metalness: 0.06, roughness: 0.52 }),
    ledGreen: pbrMat(0x22c55e, {
      metalness: 0.0,
      roughness: 0.2,
      emissive: 0x22c55e,
      emissiveIntensity: 2.0,
    }),
    ledRed: pbrMat(0xef4444, {
      metalness: 0.0,
      roughness: 0.2,
      emissive: 0xff2626,
      emissiveIntensity: 2.4,
    }),
    ledBlue: pbrMat(0x38bdf8, {
      metalness: 0.0,
      roughness: 0.15,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.6,
    }),
    ledAmber: pbrMat(0xf59e0b, {
      metalness: 0.0,
      roughness: 0.2,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.2,
    }),
    vialGlow: pbrMat(0x34d399, {
      metalness: 0.08,
      roughness: 0.15,
      emissive: 0x10b981,
      emissiveIntensity: 2.1,
    }),
    opticLens: glassMat(0x14536e, isSoftwareGl, {
      opacity: 0.7,
      roughness: 0.06,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.45,
    }),
    waterBlue: glassMat(0x38bdf8, isSoftwareGl, {
      opacity: 0.72,
      roughness: 0.08,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
    }),
    brass: pbrMat(0xd4a442, { metalness: 0.9, roughness: 0.24 }),
    screenCyan: pbrMat(0x0c4a6e, {
      metalness: 0.1,
      roughness: 0.15,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.4,
    }),
  };
  return cachedRpMats;
}

const unitBox = new THREE.BoxGeometry(1, 1, 1);

function box(
  p: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  m: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.Mesh {
  const mesh = new THREE.Mesh(unitBox, m);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
  p.add(mesh);
  return mesh;
}

function cyl(
  p: THREE.Object3D,
  rTop: number,
  rBot: number,
  h: number,
  m: THREE.Material,
  x: number,
  y: number,
  z: number,
  segs = 14
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, segs), m);
  mesh.position.set(x, y, z);
  p.add(mesh);
  return mesh;
}

/**
 * Builds crisp, multi-part procedural PBR 3D models for all 18 held roleplay items.
 */
export function buildRpItemModel(itemId: RpItemId, isSoftwareGl = false): THREE.Group {
  const m = getRpMats(isSoftwareGl);
  const g = new THREE.Group();

  switch (itemId) {
    case 'handcuffs': {
      for (const side of [-1, 1]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.011, 8, 20), m.chrome);
        ring.position.set(side * 0.088, 0.0, 0);
        ring.rotation.y = side * 0.25;
        g.add(ring);
        box(g, 0.024, 0.026, 0.024, m.darkSteel, side * 0.068, 0.056, 0);
      }
      for (let i = -1; i <= 1; i++) {
        const link = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.004, 6, 10), m.chrome);
        link.position.set(i * 0.019, 0.045, 0);
        link.rotation.y = i % 2 === 0 ? 0 : Math.PI / 2;
        g.add(link);
      }
      break;
    }

    case 'radio_hand': {
      box(g, 0.082, 0.175, 0.042, m.plasticBlack, 0, -0.02, 0);
      box(g, 0.068, 0.048, 0.008, m.ledGreen, 0, 0.028, 0.021);
      for (let i = 0; i < 4; i++) {
        box(g, 0.058, 0.007, 0.006, m.darkSteel, 0, -0.028 - i * 0.016, 0.022);
      }
      box(g, 0.012, 0.044, 0.024, m.flareRed, -0.046, 0.01, 0);
      cyl(g, 0.012, 0.014, 0.026, m.darkSteel, -0.02, 0.08, 0, 10);
      cyl(g, 0.006, 0.009, 0.175, m.plasticBlack, 0.026, 0.155, 0, 8);
      cyl(g, 0.008, 0.008, 0.012, m.ledGreen, 0.0, 0.072, 0.012, 8);
      break;
    }

    case 'id_badge': {
      box(g, 0.145, 0.2, 0.008, m.badgeWhite, 0, 0, 0, -0.18, 0.18, 0);
      box(g, 0.145, 0.036, 0.01, m.flareRed, 0, 0.078, 0.014, -0.18, 0.18, 0);
      box(g, 0.048, 0.062, 0.01, m.darkSteel, -0.038, 0.005, 0.002, -0.18, 0.18, 0);
      box(g, 0.062, 0.01, 0.01, m.plasticBlack, 0.032, 0.022, 0.002, -0.18, 0.18, 0);
      box(g, 0.056, 0.01, 0.01, m.darkSteel, 0.032, 0.0, 0.002, -0.18, 0.18, 0);
      box(g, 0.115, 0.02, 0.01, m.plasticBlack, 0, -0.065, -0.01, -0.18, 0.18, 0);
      const clip = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 6, 12), m.chrome);
      clip.position.set(0, 0.112, 0.02);
      g.add(clip);
      break;
    }

    case 'nvg_case': {
      box(g, 0.165, 0.068, 0.125, m.plasticBlack, 0, 0, 0);
      for (const side of [-1, 1]) {
        const tube = cyl(g, 0.034, 0.038, 0.155, m.darkSteel, side * 0.052, 0, -0.03, 14);
        tube.rotation.x = Math.PI / 2;
        const lens = cyl(g, 0.029, 0.029, 0.008, m.opticLens, side * 0.052, 0, -0.11, 14);
        lens.rotation.x = Math.PI / 2;
      }
      box(g, 0.036, 0.022, 0.06, m.yellow, 0, 0.042, 0);
      cyl(g, 0.006, 0.006, 0.008, m.ledGreen, 0, 0.054, 0.01, 8);
      break;
    }

    case 'megaphone': {
      const horn = cyl(g, 0.095, 0.032, 0.18, m.whiteCeramic, 0, 0.025, -0.06, 18);
      horn.rotation.x = Math.PI / 2;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.01, 8, 20), m.flareRed);
      rim.position.set(0, 0.025, -0.15);
      g.add(rim);
      const back = cyl(g, 0.036, 0.036, 0.08, m.darkSteel, 0, 0.025, 0.065, 14);
      back.rotation.x = Math.PI / 2;
      box(g, 0.032, 0.115, 0.036, m.plasticBlack, 0, -0.05, 0.03, 0.25, 0, 0);
      box(g, 0.018, 0.018, 0.02, m.flareRed, 0, -0.02, -0.002);
      break;
    }

    case 'baton': {
      const b = new THREE.Group();
      b.rotation.set(0.32, 0.1, -0.2);
      cyl(b, 0.02, 0.022, 0.14, m.plasticBlack, 0, -0.11, 0, 14);
      cyl(b, 0.026, 0.026, 0.02, m.darkSteel, 0, -0.035, 0, 14);
      cyl(b, 0.015, 0.018, 0.26, m.darkSteel, 0, 0.1, 0, 14);
      // Glowing stun tip + twin electrode prongs
      cyl(b, 0.017, 0.017, 0.055, m.ledBlue, 0, 0.22, 0, 12);
      box(b, 0.008, 0.036, 0.008, m.chrome, -0.012, 0.255, 0);
      box(b, 0.008, 0.036, 0.008, m.chrome, 0.012, 0.255, 0);
      g.add(b);
      break;
    }

    case 'clipboard': {
      box(g, 0.19, 0.255, 0.014, m.wood, 0, 0, 0, -0.45, 0.16, 0);
      const sheet = new THREE.Group();
      sheet.rotation.set(-0.45, 0.16, 0);
      box(sheet, 0.166, 0.222, 0.004, m.paper, 0, -0.008, 0.009);
      box(sheet, 0.088, 0.012, 0.005, m.redFolder, 0, 0.072, 0.01);
      for (let i = 0; i < 5; i++) {
        box(sheet, 0.125, 0.006, 0.005, m.darkSteel, 0, 0.04 - i * 0.024, 0.01);
      }
      box(sheet, 0.078, 0.03, 0.018, m.chrome, 0, 0.106, 0.014);
      cyl(sheet, 0.006, 0.006, 0.15, m.brass, 0.104, 0.01, 0.012, 8);
      g.add(sheet);
      break;
    }

    case 'geiger': {
      box(g, 0.145, 0.078, 0.205, m.yellow, 0, -0.02, 0, 0.18, 0.15, 0);
      const top = new THREE.Group();
      top.rotation.set(0.18, 0.15, 0);
      box(top, 0.022, 0.05, 0.018, m.plasticBlack, 0, 0.042, 0.068);
      box(top, 0.022, 0.05, 0.018, m.plasticBlack, 0, 0.042, -0.068);
      box(top, 0.022, 0.018, 0.155, m.plasticBlack, 0, 0.065, 0);
      box(top, 0.095, 0.008, 0.062, m.paper, 0, 0.022, -0.015);
      box(top, 0.005, 0.01, 0.046, m.flareRed, 0.012, 0.025, -0.018, 0, -0.35, 0);
      cyl(top, 0.012, 0.012, 0.018, m.darkSteel, -0.044, 0.024, 0.052, 10);
      cyl(top, 0.008, 0.008, 0.012, m.ledRed, 0.042, 0.024, 0.052, 8);
      g.add(top);
      break;
    }

    case 'scp_folder': {
      const fold = new THREE.Group();
      fold.rotation.set(-0.42, 0.22, 0);
      box(fold, 0.205, 0.255, 0.018, m.redFolder, 0, 0, 0);
      box(fold, 0.188, 0.242, 0.014, m.paper, 0.004, 0, 0.004);
      box(fold, 0.205, 0.255, 0.008, m.redFolder, 0, 0, 0.012);
      box(fold, 0.125, 0.052, 0.006, m.paper, 0, 0.032, 0.019);
      box(fold, 0.095, 0.01, 0.007, m.plasticBlack, 0, 0.042, 0.02);
      box(fold, 0.075, 0.008, 0.007, m.flareRed, 0, 0.02, 0.02);
      g.add(fold);
      break;
    }

    case 'sample_vial': {
      cyl(g, 0.038, 0.038, 0.165, m.vialGlow, 0, 0.01, 0, 16);
      cyl(g, 0.044, 0.044, 0.028, m.chrome, 0, 0.098, 0, 16);
      cyl(g, 0.044, 0.044, 0.028, m.chrome, 0, -0.078, 0, 16);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        cyl(g, 0.006, 0.006, 0.19, m.darkSteel, Math.cos(a) * 0.042, 0.01, Math.sin(a) * 0.042, 8);
      }
      break;
    }

    case 'emf_meter': {
      // Ghost-hunting style 5-LED EMF detector
      box(g, 0.088, 0.165, 0.036, m.plasticBlack, 0, 0, 0, -0.25, 0.12, 0);
      const leds = [m.ledGreen, m.ledGreen, m.ledAmber, m.ledAmber, m.ledRed];
      for (let i = 0; i < 5; i++) {
        box(g, 0.012, 0.012, 0.01, leds[i], -0.028 + i * 0.014, 0.048, 0.018, -0.25, 0.12, 0);
      }
      box(g, 0.064, 0.056, 0.008, m.darkSteel, 0, -0.015, 0.02, -0.25, 0.12, 0);
      cyl(g, 0.008, 0.01, 0.042, m.chrome, 0, 0.095, -0.02, 10);
      break;
    }

    case 'laptop': {
      // Rugged tactical field terminal
      box(g, 0.23, 0.018, 0.165, m.darkSteel, 0, -0.055, 0.02, 0.12, 0.18, 0);
      box(g, 0.205, 0.008, 0.085, m.plasticBlack, 0, -0.045, 0.03, 0.12, 0.18, 0);
      // Hinged glowing cyan screen
      const scr = new THREE.Group();
      scr.position.set(0, -0.045, -0.055);
      scr.rotation.set(-0.35, 0.18, 0);
      box(scr, 0.23, 0.155, 0.014, m.darkSteel, 0, 0.075, 0);
      box(scr, 0.205, 0.13, 0.006, m.screenCyan, 0, 0.075, 0.008);
      box(scr, 0.14, 0.01, 0.008, m.ledGreen, -0.02, 0.1, 0.01);
      box(scr, 0.11, 0.008, 0.008, m.paper, -0.035, 0.075, 0.01);
      g.add(scr);
      break;
    }

    case 'coffee': {
      cyl(g, 0.055, 0.05, 0.125, m.whiteCeramic, 0, 0, 0, 18);
      cyl(g, 0.048, 0.048, 0.012, m.coffeeDark, 0, 0.055, 0, 16);
      box(g, 0.055, 0.018, 0.008, m.plasticBlack, 0, 0.006, 0.053);
      const handle = new THREE.Mesh(
        new THREE.TorusGeometry(0.034, 0.009, 8, 14, Math.PI * 1.15),
        m.whiteCeramic
      );
      handle.position.set(0.05, 0.0, 0);
      handle.rotation.z = -Math.PI * 0.56;
      g.add(handle);
      break;
    }

    case 'donut': {
      const dough = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.024, 10, 22), m.donutDough);
      dough.rotation.x = Math.PI * 0.36;
      g.add(dough);
      const icing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.021, 10, 22), m.pinkIcing);
      icing.rotation.x = Math.PI * 0.36;
      icing.position.y = 0.008;
      g.add(icing);
      const sprColors = [m.yellow, m.ledGreen, m.whiteCeramic];
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        box(
          g,
          0.012,
          0.006,
          0.006,
          sprColors[i % sprColors.length],
          Math.cos(a) * 0.055,
          0.028 + Math.sin(a) * 0.014,
          Math.sin(a) * 0.024,
          0,
          a,
          0.2
        );
      }
      break;
    }

    case 'camera_rp': {
      box(g, 0.165, 0.105, 0.072, m.plasticBlack, 0, 0, 0);
      box(g, 0.068, 0.026, 0.054, m.darkSteel, 0, 0.062, 0);
      box(g, 0.028, 0.016, 0.014, m.paper, 0, 0.066, -0.028);
      const lensBody = cyl(g, 0.04, 0.042, 0.078, m.darkSteel, 0, -0.004, -0.068, 16);
      lensBody.rotation.x = Math.PI / 2;
      const lensGlass = cyl(g, 0.032, 0.032, 0.008, m.opticLens, 0, -0.004, -0.108, 16);
      lensGlass.rotation.x = Math.PI / 2;
      cyl(g, 0.01, 0.01, 0.012, m.flareRed, -0.056, 0.058, -0.005, 10);
      break;
    }

    case 'flashlight_flare': {
      const f = new THREE.Group();
      f.rotation.set(0.28, 0.12, -0.22);
      cyl(f, 0.022, 0.022, 0.24, m.flareRed, 0, 0, 0, 14);
      cyl(f, 0.025, 0.025, 0.034, m.plasticBlack, 0, -0.11, 0, 14);
      cyl(f, 0.024, 0.024, 0.02, m.yellow, 0, 0.06, 0, 14);
      cyl(f, 0.018, 0.02, 0.032, m.ledRed, 0, 0.132, 0, 12);
      g.add(f);
      break;
    }

    case 'water_bottle': {
      cyl(g, 0.042, 0.042, 0.17, m.waterBlue, 0, -0.01, 0, 16);
      cyl(g, 0.044, 0.044, 0.045, m.whiteCeramic, 0, -0.015, 0, 16);
      cyl(g, 0.02, 0.038, 0.038, m.waterBlue, 0, 0.09, 0, 14);
      cyl(g, 0.022, 0.022, 0.024, m.ledBlue, 0, 0.118, 0, 12);
      break;
    }

    case 'med_notebook': {
      const nb = new THREE.Group();
      nb.rotation.set(-0.42, 0.16, 0);
      box(nb, 0.155, 0.215, 0.02, m.whiteCeramic, 0, 0, 0);
      box(nb, 0.022, 0.215, 0.024, m.flareRed, -0.072, 0, 0);
      // Medical cross emblem
      box(nb, 0.056, 0.018, 0.008, m.flareRed, 0.01, 0.015, 0.012);
      box(nb, 0.018, 0.056, 0.008, m.flareRed, 0.01, 0.015, 0.012);
      cyl(nb, 0.005, 0.005, 0.14, m.chrome, 0.092, 0, 0.008, 8);
      g.add(nb);
      break;
    }
  }

  return g;
}

/**
 * Builds a dropped glowing emergency flare prop placed directly on the facility floor.
 */
export function buildDroppedFlareProp(): {
  group: THREE.Group;
  light: THREE.PointLight;
  flameMat: THREE.MeshStandardMaterial;
} {
  const m = getRpMats(false);
  const group = new THREE.Group();
  const body = cyl(group, 0.045, 0.045, 0.42, m.flareRed, 0, 0.05, 0, 12);
  body.rotation.z = Math.PI / 2;
  const band = cyl(group, 0.048, 0.048, 0.08, m.yellow, -0.06, 0.05, 0, 12);
  band.rotation.z = Math.PI / 2;

  const flameMat = pbrMat(0xff4422, {
    metalness: 0.0,
    roughness: 0.1,
    emissive: 0xff2211,
    emissiveIntensity: 3.4,
  });
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), flameMat);
  flame.position.set(0.24, 0.075, 0);
  group.add(flame);

  const light = new THREE.PointLight(0xff331a, 5.8, 22, 1.35);
  light.position.set(0.26, 0.42, 0);
  group.add(light);

  return { group, light, flameMat };
}
