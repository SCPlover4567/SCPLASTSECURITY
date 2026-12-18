import * as THREE from 'three';
import {
  EXIT_POS,
  FACILITY_ROOMS,
  HELIPAD_POS,
  MAP_HEIGHT,
  MAP_WIDTH,
  PANEL_POS,
  SCP914_POS,
  VENT_SHAFT_RECTS,
  WORLD_SCALE as SC,
} from './data';
import {
  getAcidPoolTexture,
  getConcreteNormalMap,
  getFacilityWallNormalMap,
  getFacilityWallTexture,
  getFloorNormalMap,
  getFloorTileTexture,
  getLightBeamTexture,
  getSoftParticleTexture,
  glassMat,
  pbrMat,
} from './materials';

export interface WallRect {
  x: number;
  y: number;
  w: number;
  h: number;
  topY?: number;
  breached?: boolean;
  breachId?: string;
}

export interface DoorObject {
  x: number;
  y: number;
  w: number;
  h: number;
  lvl: number;
  lock: number;
  open: boolean;
  wasOpen: boolean;
  noticeTimer: number;
  mesh: THREE.Group;
}

export interface BreachableSpot {
  id: string;
  label: string;
  kind: 'wall' | 'vent';
  x: number;
  y: number;
  w: number;
  h: number;
  breached: boolean;
  wallRect: WallRect;
  mesh: THREE.Group;
  debrisMesh: THREE.Group;
}

export interface WorldBuildResult {
  walls: WallRect[];
  doors: DoorObject[];
  breachables: BreachableSpot[];
  rotor: THREE.Group;
  tailRotor: THREE.Group;
  fireLight: THREE.PointLight;
  panelBeacon: THREE.Mesh;
  scp914Gear1: THREE.Mesh;
  scp914Gear2: THREE.Mesh;
  scp914Light: THREE.Mesh;
  ventFans: THREE.Group[];
  dustPoints: THREE.Points;
  warheadAlarmLight: THREE.PointLight;
}

function makeTextLabel(text: string, bg = 'rgba(0,0,0,0.68)'): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 72;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(12, 8, 488, 56);
  ctx.strokeStyle = 'rgba(255,255,255,0.24)';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 8, 488, 56);
  ctx.font = 'bold 28px "Chakra Petch", system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 36);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  spr.scale.set(13.5, 1.9, 1);
  return spr;
}

function makeScpFloorLogoTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;

  // Outer dashed security ring
  ctx.strokeStyle = 'rgba(20, 24, 30, 0.72)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(cx, cy, 212, 0, Math.PI * 2);
  ctx.stroke();

  // Inner circle
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, 138, 0, Math.PI * 2);
  ctx.stroke();

  // 3 inward SCP arrows
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(20, 24, 30, 0.78)';
    // Shaft from outer to inner ring
    ctx.fillRect(-16, -206, 32, 86);
    // Arrow head pointing inward
    ctx.beginPath();
    ctx.moveTo(0, -82);
    ctx.lineTo(-34, -128);
    ctx.lineTo(34, -128);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Outer notch cutouts
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 232, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHazardBreachTexture(kind: 'wall' | 'vent'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  if (kind === 'vent') {
    ctx.fillStyle = '#252c34';
    ctx.fillRect(0, 0, 256, 256);
    // Horizontal metal louvers
    for (let y = 18; y < 240; y += 22) {
      ctx.fillStyle = '#0f1419';
      ctx.fillRect(16, y, 224, 10);
      ctx.fillStyle = '#52606d';
      ctx.fillRect(16, y + 10, 224, 4);
    }
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 240, 240);
  } else {
    ctx.fillStyle = '#3b3f45';
    ctx.fillRect(0, 0, 256, 256);
    // Hazard stripes top & bottom
    for (let i = -256; i < 512; i += 36) {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 18, 0);
      ctx.lineTo(i + 48, 36);
      ctx.lineTo(i + 30, 36);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(i, 220);
      ctx.lineTo(i + 18, 220);
      ctx.lineTo(i + 48, 256);
      ctx.lineTo(i + 30, 256);
      ctx.closePath();
      ctx.fill();
    }
    // Cracked concrete lines + C4 target box
    ctx.strokeStyle = '#181a1f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(48, 64);
    ctx.lineTo(118, 122);
    ctx.lineTo(94, 188);
    ctx.moveTo(118, 122);
    ctx.lineTo(202, 82);
    ctx.stroke();

    ctx.fillStyle = '#991b1b';
    ctx.fillRect(76, 98, 104, 60);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.strokeRect(76, 98, 104, 60);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('C4 / PATLAT', 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildFacilityWorld(scene: THREE.Scene, isSoftwareGl: boolean): WorldBuildResult {
  const walls: WallRect[] = [];
  const doors: DoorObject[] = [];
  const breachables: BreachableSpot[] = [];
  const ventFans: THREE.Group[] = [];

  const wallTex = getFacilityWallTexture();
  const wallNrm = getFacilityWallNormalMap();
  const concreteNrm = getConcreteNormalMap();
  const wallMat = pbrMat(0xd5dcd8, { roughness: 0.72, metalness: 0.12, map: wallTex, normalMap: wallNrm, normalScale: 0.65 });
  const darkWallMat = pbrMat(0x43494f, { roughness: 0.68, metalness: 0.28, map: wallTex, normalMap: wallNrm, normalScale: 0.7 });
  const perimeterMat = pbrMat(0x31363c, { roughness: 0.8, metalness: 0.22, map: wallTex, normalMap: wallNrm, normalScale: 0.6 });
  const ductWallMat = pbrMat(0x525b66, { roughness: 0.38, metalness: 0.76 });
  const steelFrameMat = pbrMat(0x23282e, { roughness: 0.32, metalness: 0.82 });
  const hazardYellowMat = pbrMat(0xeab308, { roughness: 0.42, metalness: 0.25 });
  const obsGlassMat = glassMat(0x5da9cc, isSoftwareGl, { opacity: 0.38, roughness: 0.06 });
  const breachWallTex = makeHazardBreachTexture('wall');
  const breachVentTex = makeHazardBreachTexture('vent');
  const breachWallMat = pbrMat(0xffffff, { roughness: 0.65, metalness: 0.25, map: breachWallTex });
  const breachVentMat = pbrMat(0xffffff, { roughness: 0.38, metalness: 0.72, map: breachVentTex });

  const addWall = (
    x: number,
    y: number,
    w: number,
    h: number,
    opts?: { dark?: boolean; perimeter?: boolean; duct?: boolean; height?: number; yCenter?: number; solid?: boolean }
  ) => {
    const wh = opts?.height ?? 4;
    if (opts?.solid !== false) {
      walls.push({ x, y, w, h, topY: wh });
    }
    const wy = opts?.yCenter ?? wh / 2;
    const mat = opts?.duct
      ? ductWallMat
      : opts?.perimeter
        ? perimeterMat
        : opts?.dark
          ? darkWallMat
          : wallMat;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w * SC, wh, h * SC), mat);
    mesh.position.set((x + w / 2) * SC, wy, (y + h / 2) * SC);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  };

  const addBreachable = (
    id: string,
    label: string,
    kind: 'wall' | 'vent',
    x: number,
    y: number,
    w: number,
    h: number
  ) => {
    const wallRect: WallRect = { x, y, w, h, topY: 4, breached: false, breachId: id };
    walls.push(wallRect);

    const wM = w * SC;
    const hM = h * SC;
    const cx = (x + w / 2) * SC;
    const cz = (y + h / 2) * SC;
    const isH = w >= h;

    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);

    if (kind === 'vent') {
      // Static upper concrete header above vent opening (y: 2.1..4.0m)
      const header = new THREE.Mesh(new THREE.BoxGeometry(wM + 0.1, 1.9, hM + 0.1), darkWallMat);
      header.position.set(cx, 3.05, cz);
      scene.add(header);

      const grate = new THREE.Mesh(
        new THREE.BoxGeometry(isH ? wM : wM + 0.12, 2.05, isH ? hM + 0.12 : hM),
        breachVentMat
      );
      grate.position.y = 1.05;
      grp.add(grate);

      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(isH ? wM + 0.18 : wM + 0.22, 0.1, isH ? hM + 0.22 : hM + 0.18),
        pbrMat(0x22d3ee, { emissive: 0x0891b2, emissiveIntensity: 0.9 })
      );
      rim.position.y = 2.08;
      grp.add(rim);
    } else {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(wM, 3.9, hM), breachWallMat);
      slab.position.y = 1.95;
      slab.castShadow = true;
      slab.receiveShadow = true;
      grp.add(slab);

      // Glowing C4 charge block mounted on both sides
      const c4Mat = pbrMat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 1.25 });
      for (const side of [-1, 1]) {
        const c4 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.3, 0.16), c4Mat);
        c4.position.set(isH ? 0 : side * (wM / 2 + 0.08), 1.35, isH ? side * (hM / 2 + 0.08) : 0);
        if (!isH) c4.rotation.y = Math.PI / 2;
        grp.add(c4);
      }
    }
    scene.add(grp);

    // Debris rubble (shown once wall/vent is blown open)
    const debrisMesh = new THREE.Group();
    debrisMesh.position.set(cx, 0, cz);
    debrisMesh.visible = false;
    const rubbleMat = pbrMat(0x3a3e44, { roughness: 0.92, flatShading: true });
    for (const s of [-1, 1]) {
      const sideStub = new THREE.Mesh(
        new THREE.BoxGeometry(isH ? 0.35 : wM + 0.16, 3.8, isH ? hM + 0.16 : 0.35),
        steelFrameMat
      );
      sideStub.position.set(isH ? s * (wM / 2 - 0.12) : 0, 1.9, isH ? 0 : s * (hM / 2 - 0.12));
      debrisMesh.add(sideStub);
    }
    for (let i = 0; i < 6; i++) {
      const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24 + (i % 3) * 0.08, 0), rubbleMat);
      chunk.position.set(
        (isH ? (i - 2.5) * 0.65 : (i % 2 === 0 ? -0.55 : 0.55)),
        0.14,
        (isH ? (i % 2 === 0 ? -0.55 : 0.55) : (i - 2.5) * 0.65)
      );
      debrisMesh.add(chunk);
    }
    scene.add(debrisMesh);

    breachables.push({
      id,
      label,
      kind,
      x,
      y,
      w,
      h,
      breached: false,
      wallRect,
      mesh: grp,
      debrisMesh,
    });
  };

  // Observation window wall: lower concrete sill + upper header + steel mullions + reinforced glass
  const addWindowWall = (x: number, y: number, w: number, h: number, dark = false) => {
    walls.push({ x, y, w, h, topY: 4 });
    addWall(x, y, w, h, { dark, height: 1.25, yCenter: 0.625, solid: false });
    addWall(x, y, w, h, { dark, height: 1.0, yCenter: 3.5, solid: false });
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w * SC, 1.75, h * SC), obsGlassMat);
    glass.position.set((x + w / 2) * SC, 2.125, (y + h / 2) * SC);
    scene.add(glass);

    const isHorizontal = w >= h;
    const sill = new THREE.Mesh(
      new THREE.BoxGeometry(w * SC + 0.08, 0.08, h * SC + 0.08),
      steelFrameMat
    );
    sill.position.set((x + w / 2) * SC, 1.26, (y + h / 2) * SC);
    scene.add(sill);

    const span = (isHorizontal ? w : h) * SC;
    const mullionCount = Math.max(1, Math.floor(span / 2.2));
    for (let i = 1; i <= mullionCount; i++) {
      const frac = i / (mullionCount + 1) - 0.5;
      const mul = new THREE.Mesh(
        new THREE.BoxGeometry(isHorizontal ? 0.09 : w * SC + 0.06, 1.75, isHorizontal ? h * SC + 0.06 : 0.09),
        steelFrameMat
      );
      mul.position.set(
        (x + w / 2) * SC + (isHorizontal ? frac * span : 0),
        2.125,
        (y + h / 2) * SC + (isHorizontal ? 0 : frac * span)
      );
      scene.add(mul);
    }
  };

  const addSectorTrim = (x: number, y: number, w: number, h: number, color: number) => {
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(w * SC, 0.16, h * SC),
      pbrMat(color, { roughness: 0.35, emissive: color, emissiveIntensity: 0.48 })
    );
    trim.position.set((x + w / 2) * SC, 3.84, (y + h / 2) * SC);
    scene.add(trim);
  };

  const doorColors = [0x6e767d, 0x2faa4a, 0xd8b030, 0xc83030, 0x38bdf8];
  const addDoor = (x: number, y: number, w: number, h: number, lvl: number, lock: number) => {
    const isH = w >= h;
    const wM = w * SC;
    const hM = h * SC;
    const cx = (x + w / 2) * SC;
    const cz = (y + h / 2) * SC;

    const frameGrp = new THREE.Group();
    frameGrp.position.set(cx, 0, cz);
    const jambThickness = 0.24;
    const jambDepth = (isH ? hM : wM) + 0.24;

    const lintel = new THREE.Mesh(
      new THREE.BoxGeometry(isH ? wM + 0.48 : jambDepth, 0.42, isH ? jambDepth : hM + 0.48),
      steelFrameMat
    );
    lintel.position.y = 3.82;
    frameGrp.add(lintel);

    for (const s of [-1, 1]) {
      const jamb = new THREE.Mesh(
        new THREE.BoxGeometry(isH ? jambThickness : jambDepth, 3.8, isH ? jambDepth : jambThickness),
        steelFrameMat
      );
      jamb.position.set(isH ? s * (wM / 2 + 0.08) : 0, 1.9, isH ? 0 : s * (hM / 2 + 0.08));
      frameGrp.add(jamb);
    }

    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(isH ? wM : wM + 0.32, 0.03, isH ? hM + 0.32 : hM),
      hazardYellowMat
    );
    plate.position.y = 0.02;
    frameGrp.add(plate);

    const ledMat = pbrMat(doorColors[lvl] ?? doorColors[0], {
      emissive: doorColors[lvl] ?? doorColors[0],
      emissiveIntensity: 1.0,
    });
    for (const side of [-1, 1]) {
      const readerHousing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.16), steelFrameMat);
      readerHousing.position.set(
        isH ? wM / 2 + 0.26 : side * (wM / 2 + 0.18),
        1.32,
        isH ? side * (hM / 2 + 0.18) : hM / 2 + 0.26
      );
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.18), ledMat);
      led.position.copy(readerHousing.position);
      led.position.y += 0.09;
      frameGrp.add(readerHousing, led);
    }
    scene.add(frameGrp);

    const grp = new THREE.Group();
    grp.position.set(cx, 2, cz);

    const leafMat = pbrMat(0x3f464d, { roughness: 0.42, metalness: 0.68 });
    const trimMat = pbrMat(doorColors[lvl] ?? doorColors[0], {
      roughness: 0.32,
      metalness: 0.3,
      emissive: doorColors[lvl] ?? doorColors[0],
      emissiveIntensity: lvl > 0 ? 0.5 : 0.1,
    });

    const leaf = new THREE.Mesh(new THREE.BoxGeometry(wM, 3.68, hM), leafMat);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    grp.add(leaf);

    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(isH ? wM * 0.86 : wM + 0.06, 2.2, isH ? hM + 0.06 : hM * 0.86),
      pbrMat(0x2f353b, { roughness: 0.5, metalness: 0.72 })
    );
    grp.add(rib);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(isH ? wM * 0.94 : wM + 0.1, 0.24, isH ? hM + 0.1 : hM * 0.94),
      trimMat
    );
    stripe.position.y = 0.32;
    grp.add(stripe);

    scene.add(grp);
    doors.push({
      x,
      y,
      w,
      h,
      lvl,
      lock,
      open: false,
      wasOpen: false,
      noticeTimer: 0,
      mesh: grp,
    });
  };

  type Opening = {
    pos: number;
    size: number;
    type: 'open' | 'door' | 'window' | 'breach_wall' | 'breach_vent';
    lvl?: number;
    lock?: number;
    id?: string;
    label?: string;
  };

  const buildHWall = (
    xStart: number,
    xEnd: number,
    y: number,
    t: number,
    openings: Opening[],
    dark = false,
    height = 4,
    perimeter = false,
    duct = false
  ) => {
    const sorted = [...openings].sort((a, b) => a.pos - b.pos);
    let cursor = xStart;
    for (const op of sorted) {
      if (op.pos > cursor) addWall(cursor, y, op.pos - cursor, t, { dark, perimeter, duct, height });
      if (op.type === 'door') addDoor(op.pos, y, op.size, t, op.lvl ?? 0, op.lock ?? 0);
      else if (op.type === 'window') addWindowWall(op.pos, y, op.size, t, dark);
      else if (op.type === 'breach_wall') {
        addBreachable(op.id || `bw_${op.pos}_${y}`, op.label || 'Patlatılabilir Duvar', 'wall', op.pos, y, op.size, t);
      } else if (op.type === 'breach_vent') {
        addBreachable(op.id || `bv_${op.pos}_${y}`, op.label || 'Havalandırma Izgarası', 'vent', op.pos, y, op.size, t);
      }
      cursor = op.pos + op.size;
    }
    if (cursor < xEnd) addWall(cursor, y, xEnd - cursor, t, { dark, perimeter, duct, height });
  };

  const buildVWall = (
    x: number,
    yStart: number,
    yEnd: number,
    t: number,
    openings: Opening[],
    dark = false,
    height = 4,
    perimeter = false,
    duct = false
  ) => {
    const sorted = [...openings].sort((a, b) => a.pos - b.pos);
    let cursor = yStart;
    for (const op of sorted) {
      if (op.pos > cursor) addWall(x, cursor, t, op.pos - cursor, { dark, perimeter, duct, height });
      if (op.type === 'door') addDoor(x, op.pos, t, op.size, op.lvl ?? 0, op.lock ?? 0);
      else if (op.type === 'window') addWindowWall(x, op.pos, t, op.size, dark);
      else if (op.type === 'breach_wall') {
        addBreachable(op.id || `bw_${x}_${op.pos}`, op.label || 'Patlatılabilir Duvar', 'wall', x, op.pos, t, op.size);
      } else if (op.type === 'breach_vent') {
        addBreachable(op.id || `bv_${x}_${op.pos}`, op.label || 'Havalandırma Izgarası', 'vent', x, op.pos, t, op.size);
      }
      cursor = op.pos + op.size;
    }
    if (cursor < yEnd) addWall(x, cursor, t, yEnd - cursor, { dark, perimeter, duct, height });
  };

  const T = 16;

  // =========================================================================
  // 1. NORTH WING (Helikopter Pisti, Gözetleme Odası, SCP-106/049/173/682)
  // =========================================================================
  // Helikopter Pisti Bay (x: 1380..2220, y: 120..520)
  buildHWall(1380, 2220, 120, T, [], true);
  buildVWall(1380, 120, 660, T, [], true);
  buildVWall(2220 - T, 120, 660, T, [], true);
  buildHWall(1380, 2220, 520, T, [
    { pos: 1396, size: 104, type: 'open' },
    { pos: 1640, size: 320, type: 'window' },
    { pos: 2100, size: 104, type: 'open' },
  ], true);
  addSectorTrim(1400, 140, 800, 6, 0x38bdf8);

  // Gözetleme Odası (x: 1500..2100, y: 520..840)
  buildVWall(1500, 520, 840, T, [
    { pos: 555, size: 95, type: 'window' },
    { pos: 690, size: 115, type: 'door', lvl: 1, lock: 0 },
  ], true);
  buildVWall(2100 - T, 520, 840, T, [
    { pos: 555, size: 95, type: 'window' },
    { pos: 690, size: 115, type: 'door', lvl: 1, lock: 0 },
  ], true);
  buildHWall(1500, 2100, 840 - T, T, [
    { pos: 1560, size: 130, type: 'window' },
    { pos: 1735, size: 130, type: 'door', lvl: 1, lock: 0 },
    { pos: 1910, size: 130, type: 'window' },
  ], true);
  addSectorTrim(1520, 540, 560, 6, 0x2563eb);

  // 10 Dedicated Custom SCP Containment Rooms flanking Helipad (West: 160..1380, East: 2220..3400)
  // West Wing SCPs: 106 (160..410), 049 (410..650), 008 (650..890), 035 (890..1130), 055 (1130..1380)
  buildVWall(160, 180, 660, T, [], true);
  buildHWall(160, 410, 180, T, [], true);
  buildHWall(160, 410, 660 - T, T, [
    { pos: 185, size: 55, type: 'window' },
    { pos: 255, size: 100, type: 'door', lvl: 2, lock: 45 },
  ], true);

  buildVWall(410, 180, 660, T, [], true);
  buildHWall(410, 650, 220, T, [], true);
  buildHWall(410, 650, 660 - T, T, [
    { pos: 430, size: 48, type: 'window' },
    { pos: 490, size: 100, type: 'door', lvl: 2, lock: 45 },
  ], true);

  buildVWall(650, 220, 660, T, [], true);
  buildHWall(650, 890, 220, T, [], true);
  buildHWall(650, 890, 660 - T, T, [
    { pos: 670, size: 48, type: 'window' },
    { pos: 730, size: 100, type: 'door', lvl: 2, lock: 45 },
  ], true);

  buildVWall(890, 220, 660, T, [], true);
  buildHWall(890, 1130, 220, T, [], true);
  buildHWall(890, 1130, 660 - T, T, [
    { pos: 910, size: 48, type: 'window' },
    { pos: 970, size: 100, type: 'door', lvl: 2, lock: 45 },
  ], true);

  buildVWall(1130, 180, 660, T, [], true);
  buildHWall(1130, 1380, 180, T, [], true);
  buildHWall(1130, 1380, 660 - T, T, [
    { pos: 1148, size: 46, type: 'window' },
    { pos: 1205, size: 100, type: 'door', lvl: 2, lock: 45 },
  ], true);

  // East Wing SCPs: 173 (2220..2450), 096 (2450..2680), 682 (2680..2950), 939 (2950..3175), 023 (3175..3400)
  buildHWall(2220, 2450, 220, T, [], true);
  buildHWall(2220, 2450, 660 - T, T, [
    { pos: 2255, size: 100, type: 'door', lvl: 2, lock: 45 },
    { pos: 2372, size: 56, type: 'window' },
  ], true);

  buildVWall(2450, 220, 660, T, [], true);
  buildHWall(2450, 2680, 220, T, [], true);
  buildHWall(2450, 2680, 660 - T, T, [
    { pos: 2485, size: 100, type: 'door', lvl: 2, lock: 45 },
    { pos: 2602, size: 56, type: 'window' },
  ], true);

  buildVWall(2680, 180, 660, T, [], true);
  buildHWall(2680, 2950, 180, T, [], true);
  buildHWall(2680, 2950, 660 - T, T, [
    { pos: 2725, size: 100, type: 'door', lvl: 2, lock: 45 },
    { pos: 2845, size: 75, type: 'window' },
  ], true);

  buildVWall(2950, 180, 660, T, [], true);
  buildHWall(2950, 3175, 220, T, [], true);
  buildHWall(2950, 3175, 660 - T, T, [
    { pos: 2985, size: 100, type: 'door', lvl: 2, lock: 45 },
    { pos: 3100, size: 55, type: 'window' },
  ], true);

  buildVWall(3175, 220, 660, T, [], true);
  buildHWall(3175, 3400, 220, T, [], true);
  buildVWall(3400 - T, 220, 660, T, [], true);
  buildHWall(3175, 3400, 660 - T, T, [
    { pos: 3205, size: 100, type: 'door', lvl: 2, lock: 45 },
    { pos: 3320, size: 55, type: 'window' },
  ], true);

  addSectorTrim(180, 666, 1180, 6, 0xdc2626);
  addSectorTrim(2240, 666, 1140, 6, 0xdc2626);

  // North Corridor Outer Caps & South Transition (y: 660..840)
  buildVWall(160, 660, 840, T, [
    { pos: 695, size: 65, type: 'breach_vent', id: 'vent_nw', label: 'Kuzey-Batı Havalandırma Izgarası' },
  ], true);
  buildVWall(3400 - T, 660, 840, T, [
    { pos: 695, size: 65, type: 'breach_vent', id: 'vent_ne', label: 'Kuzey-Doğu Havalandırma Izgarası' },
  ], true);
  buildHWall(160, 1500, 840 - T, T, [
    { pos: 310, size: 130, type: 'open' },
    { pos: 950, size: 140, type: 'open' },
    { pos: 1360, size: 130, type: 'open' },
  ]);
  buildHWall(2100, 3400, 840 - T, T, [
    { pos: 2110, size: 130, type: 'open' },
    { pos: 2420, size: 140, type: 'open' },
    { pos: 3020, size: 130, type: 'open' },
  ]);

  // =========================================================================
  // 2. MIDDLE WING (SCP Depoları, Araştırma Labs, Ana Lobi, Yemekhane, Mutfak)
  // =========================================================================
  buildVWall(160, 840, 1540, T, [
    { pos: 1150, size: 65, type: 'breach_vent', id: 'vent_storage', label: 'SCP Depo Havalandırma Izgarası' },
  ]);
  buildVWall(3400 - T, 840, 1540, T, [
    { pos: 1150, size: 65, type: 'breach_vent', id: 'vent_kitchen', label: 'Mutfak Havalandırma Izgarası' },
  ]);

  // SCP Depoları (x: 160..620, y: 940..1440)
  buildHWall(160, 620, 940, T, [{ pos: 310, size: 130, type: 'door', lvl: 0 }]);
  buildVWall(620, 940, 1440, T, [{ pos: 1130, size: 120, type: 'door', lvl: 1 }]);
  buildHWall(160, 620, 1440 - T, T, [{ pos: 310, size: 130, type: 'door', lvl: 1 }]);
  addSectorTrim(180, 958, 420, 6, 0x10b981);

  // Araştırma Laboratuvarları (x: 620..1420, y: 940..1440)
  buildHWall(620, 1420, 940, T, [
    { pos: 700, size: 150, type: 'window' },
    { pos: 950, size: 130, type: 'door', lvl: 0 },
    { pos: 1170, size: 150, type: 'window' },
  ]);
  buildVWall(1420 - T, 940, 1440, T, [
    { pos: 975, size: 95, type: 'window' },
    { pos: 1120, size: 140, type: 'door', lvl: 1 },
    { pos: 1310, size: 95, type: 'window' },
  ]);
  buildHWall(620, 1420, 1440 - T, T, [
    { pos: 950, size: 130, type: 'door', lvl: 0 },
    { pos: 1170, size: 150, type: 'window' },
  ]);
  addSectorTrim(640, 958, 760, 6, 0x3b82f6);

  // Yemekhane (x: 2180..2800, y: 940..1440)
  buildVWall(2180, 940, 1440, T, [
    { pos: 1000, size: 110, type: 'breach_wall', id: 'breach_dining_lobi', label: 'Lobi - Yemekhane Ara Duvarı' },
    { pos: 1210, size: 130, type: 'door', lvl: 0 },
  ]);
  buildHWall(2180, 2800, 940, T, [{ pos: 2420, size: 130, type: 'door', lvl: 0 }]);
  buildVWall(2800, 940, 1440, T, [{ pos: 1120, size: 140, type: 'open' }]);
  buildHWall(2180, 2800, 1440 - T, T, [{ pos: 2420, size: 130, type: 'door', lvl: 0 }]);
  addSectorTrim(2200, 958, 580, 6, 0xf59e0b);

  // Mutfak (x: 2800..3400, y: 940..1440)
  buildHWall(2800, 3400, 940, T, [{ pos: 3020, size: 130, type: 'door', lvl: 0 }]);
  buildHWall(2800, 3400, 1440 - T, T, [
    { pos: 3020, size: 130, type: 'door', lvl: 0 },
    { pos: 3220, size: 110, type: 'breach_wall', id: 'breach_kitchen_corridor', label: 'Mutfak Güney Duvarı' },
  ]);

  // =========================================================================
  // 3. SOUTH WING (Nükleer Reaktör, Medbay, Dinlenme/D-Blok, Ana Giriş, Ofisler, Arşiv, Teknik)
  // =========================================================================
  buildVWall(160, 1540, 2040, T, [
    { pos: 1750, size: 65, type: 'breach_vent', id: 'vent_reactor', label: 'Reaktör Havalandırma Izgarası' },
  ], true);
  buildVWall(3400 - T, 1540, 2040, T, [
    { pos: 1750, size: 65, type: 'breach_vent', id: 'vent_tech', label: 'Teknik Servis Havalandırma Izgarası' },
  ], true);

  // Nükleer Reaktör (x: 160..620, y: 1540..2040)
  buildHWall(160, 620, 1540, T, [{ pos: 320, size: 130, type: 'door', lvl: 2 }], true);
  buildVWall(620, 1540, 2040, T, [{ pos: 1730, size: 110, type: 'door', lvl: 1 }], true);
  buildHWall(160, 620, 2040 - T, T, [
    { pos: 220, size: 120, type: 'door', lvl: 3 },
    { pos: 420, size: 120, type: 'breach_wall', id: 'breach_reactor_escape', label: 'Reaktör - Kaçış Tüneli Duvarı' },
  ], true);
  addSectorTrim(180, 1558, 420, 6, 0xf97316);

  // Medbay (x: 620..1160, y: 1540..2040)
  buildHWall(620, 1160, 1540, T, [{ pos: 820, size: 130, type: 'door', lvl: 0 }]);
  buildVWall(1160, 1540, 2040, T, [
    { pos: 1730, size: 110, type: 'breach_wall', id: 'breach_medbay_lounge', label: 'Medbay - Dinlenme Duvarı' },
  ]);
  buildHWall(620, 1160, 2040 - T, T, [
    { pos: 860, size: 70, type: 'breach_vent', id: 'vent_medbay', label: 'Medbay Havalandırma Izgarası' },
  ]);
  addSectorTrim(640, 1558, 500, 6, 0x0ea5e9);

  // Personel Dinlenme & Sınıf-D Bloğu (x: 1160..1580, y: 1540..2040)
  buildHWall(1160, 1580, 1540, T, [{ pos: 1310, size: 120, type: 'door', lvl: 0, lock: 20 }]);
  buildVWall(1580, 1540, 2040, T, [{ pos: 1720, size: 120, type: 'door', lvl: 1 }]);
  buildHWall(1160, 1580, 2040 - T, T, [
    { pos: 1320, size: 70, type: 'breach_vent', id: 'vent_lounge', label: 'Dinlenme Salonu Havalandırması' },
  ]);
  // Internal Class-D cell bars row on West side of Lounge
  buildVWall(1320, 1730, 2024, T, [
    { pos: 1760, size: 80, type: 'open' },
    { pos: 1920, size: 80, type: 'open' },
  ]);
  addWall(1176, 1875, 144, T);

  // Ana Giriş (x: 1580..2020, y: 1540..2160)
  buildHWall(1580, 2020, 1540, T, [{ pos: 1710, size: 180, type: 'open' }]);
  buildVWall(1580, 2040, 2160, T, [
    { pos: 2050, size: 65, type: 'breach_vent', id: 'vent_entrance_w', label: 'Ana Giriş Batı Havalandırması' },
  ]);
  buildVWall(2020 - T, 2040, 2160, T, [
    { pos: 2050, size: 65, type: 'breach_vent', id: 'vent_entrance_e', label: 'Ana Giriş Doğu Havalandırması' },
  ]);
  buildHWall(1580, 2020, 2160 - T, T, [{ pos: 1725, size: 150, type: 'door', lvl: 3 }]);

  // Yönetim Ofisleri (x: 2020..2520, y: 1540..2040)
  buildHWall(2020, 2520, 1540, T, [{ pos: 2210, size: 130, type: 'door', lvl: 1 }]);
  buildVWall(2020, 1540, 2040, T, [{ pos: 1720, size: 120, type: 'door', lvl: 1 }]);
  buildVWall(2520, 1540, 2040, T, [{ pos: 1720, size: 110, type: 'door', lvl: 1 }]);
  buildHWall(2020, 2520, 2040 - T, T, [
    { pos: 2235, size: 70, type: 'breach_vent', id: 'vent_offices', label: 'Yönetim Ofisleri Havalandırması' },
  ]);
  addSectorTrim(2040, 1558, 460, 6, 0xeab308);

  // Kayıt ve Arşiv (x: 2520..2960, y: 1540..2040)
  buildHWall(2520, 2960, 1540, T, [{ pos: 2680, size: 120, type: 'door', lvl: 0 }]);
  buildVWall(2960, 1540, 2040, T, [{ pos: 1720, size: 110, type: 'door', lvl: 1 }]);
  buildHWall(2520, 2960, 2040 - T, T, [
    { pos: 2790, size: 120, type: 'breach_wall', id: 'breach_bunker_archive', label: 'Kayıt Arşivi - Yeraltı Sığınağı Duvarı' },
  ]);

  // Teknik Servis (x: 2960..3400, y: 1540..2040)
  buildHWall(2960, 3400, 1540, T, [{ pos: 3110, size: 120, type: 'door', lvl: 0 }]);
  buildHWall(2960, 3400, 2040 - T, T, [
    { pos: 3110, size: 130, type: 'breach_wall', id: 'breach_bunker_tech', label: 'Teknik Servis - Yeraltı Sığınağı Duvarı' },
  ], true);
  addSectorTrim(2980, 1558, 400, 6, 0x8b5cf6);

  // =========================================================================
  // 4. LOWER TUNNELS, BUNKERS & 4 WALKABLE VENTILATION SHAFTS
  // =========================================================================
  // Acil Kaçış Tünelleri (x: 160..680, y: 2040..2440)
  buildVWall(160, 2040, 2440, T, [
    { pos: 2150, size: 65, type: 'breach_vent', id: 'vent_escape_w', label: 'Kaçış Tüneli Batı Havalandırması' },
  ], true);
  buildVWall(680 - T, 2040, 2440, T, [
    { pos: 2050, size: 65, type: 'breach_vent', id: 'vent_escape_e', label: 'Kaçış Tüneli Doğu Havalandırması' },
  ], true);
  buildHWall(160, 680, 2440 - T, T, [], true);
  addSectorTrim(180, 2058, 480, 6, 0xef4444);

  // Yeraltı Sığınağı — Chaos Staging Bunker (x: 2760..3440, y: 2040..2440)
  buildVWall(2760, 2040, 2440, T, [
    { pos: 2050, size: 65, type: 'breach_vent', id: 'vent_bunker_se', label: 'Sığınak Güney Havalandırma Girişi' },
  ], true);
  buildVWall(3400 - T, 2040, 2260, T, [
    { pos: 2150, size: 65, type: 'breach_vent', id: 'vent_bunker_east', label: 'Sığınak Doğu Havalandırma Girişi' },
  ], true);
  buildHWall(3400, 3440, 2260, T, [], true);
  buildVWall(3440 - T, 2260, 2440, T, [], true);
  buildHWall(2760, 3440, 2440 - T, T, [], true);
  addSectorTrim(2780, 2058, 640, 6, 0x22c55e);

  // 4 Walkable 3D Ventilation Duct Shafts (Metallic Walls + Low 2.25m Duct Ceilings + Fans)
  // East Vent (x: 3400..3480, y: 680..2260)
  buildHWall(3400, 3480, 680, T, [], false, 4, false, true);
  buildHWall(3400, 3480, 2260 - T, T, [], false, 4, false, true);
  buildVWall(3480 - T, 680, 2260, T, [], false, 4, false, true);

  // West Vent (x: 80..160, y: 680..2260)
  buildHWall(80, 160, 680, T, [], false, 4, false, true);
  buildHWall(80, 160, 2260 - T, T, [], false, 4, false, true);
  buildVWall(80, 680, 2260, T, [], false, 4, false, true);

  // South-East Sub-Vent (x: 2020..2760, y: 2040..2120)
  buildHWall(2020, 2760, 2120 - T, T, [], false, 4, false, true);

  // South-West Sub-Vent (x: 680..1580, y: 2040..2120)
  buildHWall(680, 1580, 2120 - T, T, [], false, 4, false, true);

  // Fortified Perimeter Exterior Wall enclosing the entire Site-19 Complex (x: 30..3570, y: 30..2470)
  const PT = 22;
  const PH = 5.6;
  buildHWall(30, 3570, 30, PT, [], false, PH, true);
  buildHWall(30, 3570, 2470 - PT, PT, [], false, PH, true);
  buildVWall(30, 30, 2470, PT, [], false, PH, true);
  buildVWall(3570 - PT, 30, 2470, PT, [], false, PH, true);

  // =========================================================================
  // 5. FLOORS, CEILINGS, GRAND LOBI SCP EMBLEM & VENT DUCT SHELLS
  // =========================================================================
  const groundMat = pbrMat(0x1e2620, { roughness: 0.94, metalness: 0.02 });
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(MAP_WIDTH * SC * 1.9, MAP_HEIGHT * SC * 1.9),
    groundMat
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((MAP_WIDTH * SC) / 2, 0, (MAP_HEIGHT * SC) / 2);
  ground.receiveShadow = true;
  scene.add(ground);

  const compoundPad = new THREE.Mesh(
    new THREE.PlaneGeometry(3520 * SC, 2420 * SC),
    pbrMat(0x282d34, { roughness: 0.88, metalness: 0.06 })
  );
  compoundPad.rotation.x = -Math.PI / 2;
  compoundPad.position.set(1800 * SC, 0.015, 1250 * SC);
  compoundPad.receiveShadow = true;
  scene.add(compoundPad);

  const ceilingMat = pbrMat(0x20262b, { roughness: 0.85, metalness: 0.1, side: THREE.DoubleSide });
  const roofTopMat = pbrMat(0x363c42, { roughness: 0.86, metalness: 0.18 });
  const ductCeilMat = pbrMat(0x3a434d, { roughness: 0.42, metalness: 0.78, side: THREE.DoubleSide });
  const ventLightMat = pbrMat(0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 1.25 });

  // Render non-overlapping room floor tiles & ceilings
  const floorRects = [
    ...FACILITY_ROOMS.filter((r) => r.id !== 'mid_corridor_n' && r.id !== 'mid_corridor_s' && r.id !== 'north_corridor'),
    { id: 'nc_w', label: '', x: 160, y: 660, w: 1340, h: 180, floorColor: 0x454a52, minimapColor: '#4b5563', roofed: true },
    { id: 'nc_e', label: '', x: 2100, y: 660, w: 1300, h: 180, floorColor: 0x454a52, minimapColor: '#4b5563', roofed: true },
    { id: 'mcn_w', label: '', x: 160, y: 840, w: 1260, h: 100, floorColor: 0x4f555e, minimapColor: '#64748b', roofed: true },
    { id: 'mcn_e', label: '', x: 2180, y: 840, w: 1220, h: 100, floorColor: 0x4f555e, minimapColor: '#64748b', roofed: true },
    { id: 'mcs_w', label: '', x: 160, y: 1440, w: 1260, h: 100, floorColor: 0x4f555e, minimapColor: '#64748b', roofed: true },
    { id: 'mcs_e', label: '', x: 2180, y: 1440, w: 1220, h: 100, floorColor: 0x4f555e, minimapColor: '#64748b', roofed: true },
  ];

  for (const r of floorRects) {
    const rx = Math.max(1, (r.w * SC) / 2.5);
    const ry = Math.max(1, (r.h * SC) / 2.5);
    const floorTex = getFloorTileTexture(r.floorColor, rx, ry);
    const floorNrm = getFloorNormalMap(rx, ry);
    const floorMat = pbrMat(0xffffff, {
      roughness: 0.54,
      metalness: 0.18,
      map: floorTex,
      normalMap: floorNrm,
      normalScale: 0.55,
      envMapIntensity: 1.15,
    });
    floorMat.polygonOffset = true;
    floorMat.polygonOffsetFactor = -1;
    floorMat.polygonOffsetUnits = -1;

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(r.w * SC, r.h * SC), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((r.x + r.w / 2) * SC, 0.032, (r.y + r.h / 2) * SC);
    floor.receiveShadow = true;
    scene.add(floor);

    if (r.roofed) {
      const ceil = new THREE.Mesh(new THREE.PlaneGeometry(r.w * SC, r.h * SC), ceilingMat);
      ceil.rotation.x = Math.PI / 2;
      ceil.position.set((r.x + r.w / 2) * SC, 4.0, (r.y + r.h / 2) * SC);
      scene.add(ceil);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(r.w * SC, 0.24, r.h * SC), roofTopMat);
      roof.position.set((r.x + r.w / 2) * SC, 4.14, (r.y + r.h / 2) * SC);
      scene.add(roof);
    }
  }

  // Ventilation Duct Floors, Low 2.25m Corrugated Ceilings, Lights & Spinning Exhaust Fans
  for (const v of VENT_SHAFT_RECTS) {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(v.w * SC, v.h * SC),
      pbrMat(0x2c333b, { roughness: 0.55, metalness: 0.65 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((v.x + v.w / 2) * SC, 0.036, (v.y + v.h / 2) * SC);
    scene.add(floor);

    const ductCeil = new THREE.Mesh(new THREE.BoxGeometry(v.w * SC, 0.18, v.h * SC), ductCeilMat);
    ductCeil.position.set((v.x + v.w / 2) * SC, 2.25, (v.y + v.h / 2) * SC);
    scene.add(ductCeil);

    // Roof cap above duct at 4.1m
    const outerRoof = new THREE.Mesh(new THREE.BoxGeometry(v.w * SC, 0.24, v.h * SC), roofTopMat);
    outerRoof.position.set((v.x + v.w / 2) * SC, 4.14, (v.y + v.h / 2) * SC);
    scene.add(outerRoof);

    // Strip lights & fan rotors inside vents
    const isVert = v.h > v.w;
    const span = isVert ? v.h : v.w;
    const count = Math.max(2, Math.floor(span / 260));
    for (let i = 0; i < count; i++) {
      const frac = (i + 0.5) / count;
      const lx = isVert ? (v.x + v.w / 2) * SC : (v.x + v.w * frac) * SC;
      const lz = isVert ? (v.y + v.h * frac) * SC : (v.y + v.h / 2) * SC;

      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(isVert ? 0.22 : 1.1, 0.06, isVert ? 1.1 : 0.22),
        ventLightMat
      );
      strip.position.set(lx, 2.13, lz);
      scene.add(strip);

      if (i % 2 === 0) {
        const fan = new THREE.Group();
        fan.position.set(lx, 2.08, lz);
        fan.add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.03, 0.2), steelFrameMat));
        fan.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 1.4), steelFrameMat));
        scene.add(fan);
        ventFans.push(fan);
      }
    }
  }

  // Grand Central SCP Emblem on Lobi Floor (x: 1800, y: 1190)
  const scpFloorLogo = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    new THREE.MeshBasicMaterial({ map: makeScpFloorLogoTexture(), transparent: true, opacity: 0.92 })
  );
  scpFloorLogo.rotation.x = -Math.PI / 2;
  scpFloorLogo.position.set(1800 * SC, 0.045, 1190 * SC);
  scene.add(scpFloorLogo);

  // 4 Structural Lobi Rotunda Pillars
  for (const [px, py] of [
    [1560, 990],
    [2040, 990],
    [1560, 1390],
    [2040, 1390],
  ]) {
    addWall(px - 20, py - 20, 40, 40, { dark: true, height: 4 });
  }

  // Room Interior Signs
  const addSign = (text: string, x: number, y: number, bg = 'rgba(0,0,0,0.72)') => {
    const s = makeTextLabel(text, bg);
    s.scale.set(9.0, 1.28, 1);
    s.position.set(x * SC, 3.25, y * SC);
    scene.add(s);
  };
  addSign('ANA LOBİ · SİTE-19', 1800, 1190, 'rgba(30,41,59,0.85)');
  addSign('GÖZETLEME ODASI', 1800, 825, 'rgba(29,78,216,0.85)');
  addSign('HELİKOPTER PİSTİ', 1800, 505, 'rgba(30,64,175,0.82)');
  addSign('SCP-106 HÜCRESİ', 285, 645, 'rgba(88,28,135,0.88)');
  addSign('SCP-049 HÜCRESİ', 530, 645, 'rgba(153,27,27,0.88)');
  addSign('SCP-008 KARANTİNA', 770, 645, 'rgba(21,128,61,0.88)');
  addSign('SCP-035 HÜCRESİ', 1010, 645, 'rgba(190,18,60,0.88)');
  addSign('SCP-055 ODASI', 1255, 645, 'rgba(109,40,217,0.88)');
  addSign('SCP-173 HÜCRESİ', 2335, 645, 'rgba(180,83,9,0.88)');
  addSign('SCP-096 HÜCRESİ', 2565, 645, 'rgba(37,99,235,0.88)');
  addSign('SCP-682 ASİT TANKI', 2815, 645, 'rgba(101,163,13,0.88)');
  addSign('SCP-939 YUVASI', 3062, 645, 'rgba(185,28,28,0.88)');
  addSign('SCP-023 HÜCRESİ', 3287, 645, 'rgba(234,88,12,0.88)');
  addSign('SCP DEPOLARI · SCP-914', 385, 925, 'rgba(12,90,72,0.85)');
  addSign('ARAŞTIRMA LABORATUVARLARI', 1015, 925, 'rgba(37,99,235,0.85)');
  addSign('YEMEKHANE', 2490, 925, 'rgba(180,115,15,0.85)');
  addSign('MUTFAK', 3090, 925, 'rgba(77,124,15,0.85)');
  addSign('NÜKLEER REAKTÖR', 385, 1525, 'rgba(180,83,9,0.88)');
  addSign('MEDBAY · SAĞLIK MERKEZİ', 885, 1525, 'rgba(2,132,199,0.85)');
  addSign('PERSONEL DİNLENME · SINIF-D', 1370, 1525, 'rgba(21,128,61,0.85)');
  addSign('ANA GİRİŞ', 1800, 1555, 'rgba(51,65,85,0.88)');
  addSign('YÖNETİM OFİSLERİ', 2270, 1525, 'rgba(161,98,7,0.85)');
  addSign('KAYIT VE ARŞİV', 2740, 1525, 'rgba(87,83,78,0.85)');
  addSign('TEKNİK SERVİS', 3180, 1525, 'rgba(109,40,217,0.85)');
  addSign('ACİL KAÇIŞ TÜNELLERİ', 410, 2060, 'rgba(185,28,28,0.88)');
  addSign('YERALTI SIĞINAĞI · KAOS', 3080, 2060, 'rgba(22,163,74,0.88)');

  // =========================================================================
  // 6. OVERHEAD FLUORESCENT LAMPS & PIPES (INSTANCED)
  // =========================================================================
  const lampMat = pbrMat(0xfff6d0, { roughness: 0.2, emissive: 0xffeeb5, emissiveIntensity: 1.45 });
  const lampCoords: [number, number][] = [];
  for (const r of floorRects) {
    if (!r.roofed) continue;
    for (let x = r.x + 115; x < r.x + r.w - 65; x += 210) {
      for (let y = r.y + 115; y < r.y + r.h - 65; y += 210) {
        lampCoords.push([x * SC, y * SC]);
      }
    }
  }
  if (lampCoords.length > 0) {
    const lampInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.08, 0.45), lampMat, lampCoords.length);
    const dummy = new THREE.Object3D();
    lampCoords.forEach(([lx, lz], idx) => {
      dummy.position.set(lx, 3.93, lz);
      dummy.updateMatrix();
      lampInst.setMatrixAt(idx, dummy.matrix);
    });
    lampInst.computeBoundingSphere();
    scene.add(lampInst);
  }

  // Red Emergency Lights inside Acil Kaçış Tünelleri + Green Lights inside Yeraltı Sığınağı
  const redBeaconMat = pbrMat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 1.8 });
  for (const ry of [2140, 2280, 2380]) {
    const rb = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.9), redBeaconMat);
    rb.position.set(280 * SC, 3.85, ry * SC);
    scene.add(rb);
  }
  const greenBeaconMat = pbrMat(0x22c55e, { emissive: 0x16a34a, emissiveIntensity: 1.6 });
  for (const gx of [2920, 3140, 3320]) {
    const gb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.35), greenBeaconMat);
    gb.position.set(gx * SC, 3.85, 2180 * SC);
    scene.add(gb);
  }

  // Strategic Zone Accent PointLights & Volumetric Overhead Light Cones
  const addZoneLight = (x: number, y: number, z: number, color: number, intensity: number, distance: number) => {
    const pl = new THREE.PointLight(color, intensity, distance, 1.6);
    pl.position.set(x * SC, y, z * SC);
    scene.add(pl);
    return pl;
  };
  addZoneLight(1800, 3.6, 1190, 0xe8f2ff, 2.6, 36); // Ana Lobi rotunda
  addZoneLight(1800, 3.5, 680, 0x38bdf8, 1.9, 24);  // Gözetleme Odası tactical blue
  addZoneLight(890, 3.4, 1790, 0x7dd3fc, 1.7, 22);  // Medbay medical cyan
  addZoneLight(410, 3.4, 2240, 0xef4444, 2.0, 24);  // Acil Kaçış warning red
  addZoneLight(1370, 3.4, 1790, 0xfde68a, 1.6, 22); // D-Class / Dinlenme warm sodium

  const beamTex = getLightBeamTexture();
  const beamGeo = new THREE.CylinderGeometry(0.45, 2.45, 3.5, 14, 1, true);
  const addLightCone = (x: number, z: number, color: number, opacity = 0.055) => {
    const mat = new THREE.MeshBasicMaterial({
      color,
      map: beamTex,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const cone = new THREE.Mesh(beamGeo, mat);
    cone.position.set(x * SC, 2.15, z * SC);
    scene.add(cone);
  };
  for (const [bx, bz, col, op] of [
    [1800, 1190, 0xdbeafe, 0.065],
    [1660, 1080, 0xe0f2fe, 0.045],
    [1940, 1300, 0xe0f2fe, 0.045],
    [1800, 680, 0x38bdf8, 0.055],
    [1020, 750, 0xfef3c7, 0.045],
    [2520, 750, 0xfef3c7, 0.045],
    [1240, 1490, 0xfde68a, 0.05],
    [2440, 1490, 0xfef3c7, 0.045],
    [410, 2240, 0xef4444, 0.065],
    [3080, 2220, 0x4ade80, 0.05],
  ] as [number, number, number, number][]) {
    addLightCone(bx, bz, col, op);
  }

  // Atmospheric Dust Motes floating through Site-19 corridors
  const dustCount = 460;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (140 + Math.random() * 3280) * SC;
    dustPos[i * 3 + 1] = 0.35 + Math.random() * 3.35;
    dustPos[i * 3 + 2] = (160 + Math.random() * 2240) * SC;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xdbeafe,
    map: getSoftParticleTexture(),
    size: 0.14,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  const warheadAlarmLight = new THREE.PointLight(0xff2626, 0, 28, 1.5);
  warheadAlarmLight.position.set(PANEL_POS[0] * SC, 3.2, PANEL_POS[1] * SC);
  scene.add(warheadAlarmLight);

  // =========================================================================
  // 7. NUCLEAR REACTOR CORE + WARHEAD CONSOLE + SCP-914
  // =========================================================================
  const rxX = 305 * SC;
  const rxZ = 1815 * SC;
  const siloGrp = new THREE.Group();
  siloGrp.position.set(rxX, 0, rxZ);

  const siloPitRim = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.18, 10, 24), hazardYellowMat);
  siloPitRim.rotation.x = Math.PI / 2;
  siloPitRim.position.y = 0.09;
  siloGrp.add(siloPitRim);

  const coreGlow = new THREE.Mesh(
    new THREE.SphereGeometry(1.35, 16, 12),
    pbrMat(0xf59e0b, { emissive: 0xea580c, emissiveIntensity: 2.1, roughness: 0.25 })
  );
  coreGlow.position.y = 1.45;
  siloGrp.add(coreGlow);

  const siloGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 2.2, 3.7, 20, 1, true),
    glassMat(0xff8833, isSoftwareGl, { opacity: 0.32 })
  );
  siloGlass.position.y = 1.85;
  siloGrp.add(siloGlass);
  walls.push({ x: 305 - 50, y: 1815 - 50, w: 100, h: 100, topY: 3.8 });
  scene.add(siloGrp);

  const reactorLight = new THREE.PointLight(0xff7b1c, 1.8, 22);
  reactorLight.position.set(rxX, 2.2, rxZ);
  scene.add(reactorLight);

  // Alpha Warhead Control Console at PANEL_POS
  const consoleGrp = new THREE.Group();
  consoleGrp.position.set(PANEL_POS[0] * SC, 0, PANEL_POS[1] * SC);
  const cPedestal = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 1.05, 1.25),
    pbrMat(0x282d33, { roughness: 0.48, metalness: 0.7 })
  );
  cPedestal.position.y = 0.525;
  const cDeck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.2, 1.35), steelFrameMat);
  cDeck.position.y = 1.1;
  cDeck.rotation.x = 0.14;
  const cScreen = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.58, 0.08),
    pbrMat(0xef4444, { roughness: 0.25, emissive: 0x991b1b, emissiveIntensity: 0.9 })
  );
  cScreen.position.set(-0.2, 1.48, -0.35);
  cScreen.rotation.x = -0.18;
  const panelBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.2, 0.26, 12),
    pbrMat(0xff2e2e, { roughness: 0.25, emissive: 0xff2222, emissiveIntensity: 1.5 })
  );
  panelBeacon.position.set(0.85, 1.32, -0.3);
  consoleGrp.add(cPedestal, cDeck, cScreen, panelBeacon);
  scene.add(consoleGrp);

  const panelLbl = makeTextLabel('☢️ ALFA SAVAŞ BAŞLIĞI (E)', 'rgba(130,15,20,0.88)');
  panelLbl.scale.set(9.0, 1.3, 1);
  panelLbl.position.set(PANEL_POS[0] * SC, 2.55, PANEL_POS[1] * SC);
  scene.add(panelLbl);

  // SCP-914 Clockwork Enhancement Machine inside SCP Depoları
  const s914x = SCP914_POS[0] * SC;
  const s914z = SCP914_POS[1] * SC;
  const s914BaseMat = pbrMat(0x2e343a, { roughness: 0.45, metalness: 0.74 });
  const s914BrassMat = pbrMat(0xd4a442, { roughness: 0.26, metalness: 0.88 });

  const s914Console = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.25, 1.35), s914BaseMat);
  s914Console.position.set(s914x, 1.125, s914z);
  scene.add(s914Console);

  for (const dx of [-2.45, 2.45]) {
    const boothBody = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.4, 1.35), s914BaseMat);
    boothBody.position.set(s914x + dx, 1.2, s914z);
    scene.add(boothBody);
    const boothGlass = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 1.65, 0.14),
      glassMat(0x38bdf8, isSoftwareGl, { opacity: 0.44 })
    );
    boothGlass.position.set(s914x + dx, 1.25, s914z + 0.7);
    scene.add(boothGlass);
  }
  walls.push({ x: SCP914_POS[0] - 68, y: SCP914_POS[1] - 18, w: 136, h: 36, topY: 2.35 });

  const scp914Gear1 = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.11, 8, 16), s914BrassMat);
  scp914Gear1.position.set(s914x - 0.85, 1.5, s914z + 0.7);
  scene.add(scp914Gear1);

  const scp914Gear2 = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.09, 8, 12), s914BrassMat);
  scp914Gear2.position.set(s914x + 0.85, 1.15, s914z + 0.7);
  scene.add(scp914Gear2);

  const scp914Light = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 0.24, 0.12),
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    })
  );
  scp914Light.position.set(s914x, 2.02, s914z + 0.68);
  scene.add(scp914Light);

  const s914Lbl = makeTextLabel('⚙️ SCP-914 · YÜKSELT (E)', 'rgba(12,90,72,0.88)');
  s914Lbl.scale.set(9.0, 1.3, 1);
  s914Lbl.position.set(s914x, 2.95, s914z);
  scene.add(s914Lbl);

  // =========================================================================
  // 8. ROOM PROPS & FURNITURE (DESKS, HOSPITAL BEDS, DINING TABLES, ARCHIVES, CRATES)
  // =========================================================================
  const addCrate = (x: number, y: number, s: number, color = 0x7a5a32) => {
    const sizeM = s * SC;
    walls.push({ x: x - s / 2, y: y - s / 2, w: s, h: s, topY: sizeM });
    const grp = new THREE.Group();
    grp.position.set(x * SC, 0, y * SC);
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(sizeM * 0.92, sizeM * 0.92, sizeM * 0.92),
      pbrMat(color, { roughness: 0.76, metalness: 0.12 })
    );
    core.position.y = sizeM / 2;
    core.castShadow = true;
    grp.add(core);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(sizeM * 0.36, sizeM * 0.18, sizeM * 0.96), hazardYellowMat);
    badge.position.y = sizeM * 0.55;
    grp.add(badge);
    scene.add(grp);
  };

  const addDesk = (x: number, y: number, w: number, d: number, rotY = 0) => {
    const wM = w * SC;
    const dM = d * SC;
    walls.push({ x: x - w / 2, y: y - d / 2, w, h: d, topY: 0.9 });
    const grp = new THREE.Group();
    grp.position.set(x * SC, 0, y * SC);
    grp.rotation.y = rotY;
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(wM, 0.08, dM),
      pbrMat(0x6d747c, { roughness: 0.55, metalness: 0.32 })
    );
    top.position.y = 0.86;
    grp.add(top);
    for (const mx of [-0.5, 0.5]) {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.46, 0.06), steelFrameMat);
      bezel.position.set(mx, 1.22, -0.14);
      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.38, 0.07),
        pbrMat(0x2899d8, { roughness: 0.2, emissive: 0x1a78b8, emissiveIntensity: 0.9 })
      );
      screen.position.set(mx, 1.22, -0.14);
      grp.add(bezel, screen);
    }
    scene.add(grp);
  };

  const addHospitalBed = (x: number, y: number) => {
    walls.push({ x: x - 20, y: y - 38, w: 40, h: 76, topY: 0.85 });
    const grp = new THREE.Group();
    grp.position.set(x * SC, 0, y * SC);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.14, 3.4), steelFrameMat);
    frame.position.y = 0.45;
    const mattress = new THREE.Mesh(
      new THREE.BoxGeometry(1.62, 0.22, 3.2),
      pbrMat(0xe2e8f0, { roughness: 0.88 })
    );
    mattress.position.y = 0.62;
    const blanket = new THREE.Mesh(
      new THREE.BoxGeometry(1.64, 0.08, 1.9),
      pbrMat(0x0ea5e9, { roughness: 0.85 })
    );
    blanket.position.set(0, 0.74, 0.55);
    grp.add(frame, mattress, blanket);
    scene.add(grp);
  };

  const addDiningTable = (x: number, y: number) => {
    walls.push({ x: x - 48, y: y - 24, w: 96, h: 48, topY: 0.85 });
    const grp = new THREE.Group();
    grp.position.set(x * SC, 0, y * SC);
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 0.1, 1.9),
      pbrMat(0xa67c52, { roughness: 0.65 })
    );
    top.position.y = 0.82;
    const benchN = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.08, 0.52), steelFrameMat);
    benchN.position.set(0, 0.45, -1.25);
    const benchS = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.08, 0.52), steelFrameMat);
    benchS.position.set(0, 0.45, 1.25);
    grp.add(top, benchN, benchS);
    scene.add(grp);
  };

  const addArchiveShelf = (x: number, y: number) => {
    walls.push({ x: x - 48, y: y - 16, w: 96, h: 32, topY: 2.4 });
    const grp = new THREE.Group();
    grp.position.set(x * SC, 0, y * SC);
    const rack = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.4, 1.3), steelFrameMat);
    rack.position.y = 1.2;
    const files = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 2.0, 1.36),
      pbrMat(0x8c7b65, { roughness: 0.85 })
    );
    files.position.y = 1.2;
    grp.add(rack, files);
    scene.add(grp);
  };

  const addServerRack = (x: number, y: number) => {
    walls.push({ x: x - 18, y: y - 16, w: 36, h: 32, topY: 2.35 });
    const grp = new THREE.Group();
    grp.position.set(x * SC, 0, y * SC);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.35, 1.45), steelFrameMat);
    body.position.y = 1.175;
    grp.add(body);
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.08, 1.5),
      pbrMat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 1.1 })
    );
    strip.position.y = 1.4;
    grp.add(strip);
    scene.add(grp);
  };

  // Gözetleme Odası Desks
  addDesk(1670, 620, 110, 42);
  addDesk(1930, 620, 110, 42);
  // SCP Depoları Crates
  addCrate(240, 1280, 44, 0x526146);
  addCrate(520, 1280, 44, 0x6a4a2a);
  // Araştırma Laboratuvarları Lab Desks
  addDesk(820, 1100, 120, 44);
  addDesk(1160, 1100, 120, 44);
  addDesk(820, 1290, 120, 44);
  addDesk(1160, 1290, 120, 44);
  // Ana Lobi Reception Desk
  addDesk(1800, 1380, 135, 42);
  // Yemekhane Cafeteria Tables
  addDiningTable(2420, 1100);
  addDiningTable(2420, 1280);
  // Mutfak Counters
  addDesk(3100, 1100, 140, 46);
  addCrate(3280, 1290, 44, 0x526146);
  // Medbay Hospital Beds
  addHospitalBed(740, 1740);
  addHospitalBed(920, 1740);
  addHospitalBed(740, 1900);
  addHospitalBed(920, 1900);
  // Personel Dinlenme & Sınıf-D Bunks + Lounge
  const bunkMat = pbrMat(0x4b5563, { roughness: 0.9 });
  for (const by of [1790, 1950]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 2.2), bunkMat);
    b.position.set(1210 * SC, 0.325, by * SC);
    scene.add(b);
  }
  addDesk(1450, 1690, 90, 40);
  // Yönetim Ofisleri
  addDesk(2260, 1700, 120, 44);
  addDesk(2260, 1890, 120, 44);
  // Kayıt ve Arşiv
  addArchiveShelf(2720, 1710);
  addArchiveShelf(2720, 1880);
  // Teknik Servis
  addServerRack(3140, 1700);
  addServerRack(3250, 1700);
  addServerRack(3140, 1870);
  // =========================================================================
  // 8a. CUSTOM BESPOKE CHAMBERS FOR EVERY SCP (North half keeps y:440..610 clear)
  // =========================================================================
  const addContainmentHeader = (cx: number, doorY: number, colorHex: number) => {
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.22, 0.28),
      pbrMat(0x1f242b, { roughness: 0.55, metalness: 0.7 })
    );
    beam.position.set(cx * SC, 3.35, (doorY - 12) * SC);
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.09, 0.08),
      pbrMat(colorHex, { emissive: colorHex, emissiveIntensity: 1.65, roughness: 0.2 })
    );
    strip.position.set(cx * SC, 3.35, (doorY - 8) * SC);
    scene.add(beam, strip);
  };

  // 1) SCP-106: Suspended Lead Containment Cube over Corrosion Tar Pit + Necrotic Spikes
  const tarPitMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b0c0a,
    roughness: 0.14,
    metalness: 0.2,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  });
  const tarPit = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.2, 0.08, 22), tarPitMat);
  tarPit.position.set(285 * SC, 0.04, 305 * SC);
  scene.add(tarPit);
  const leadCube = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 2.1, 2.5),
    pbrMat(0x272a2e, { roughness: 0.55, metalness: 0.68 })
  );
  leadCube.position.set(285 * SC, 2.35, 305 * SC);
  scene.add(leadCube);
  for (const [cx, cz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6), steelFrameMat);
    chain.position.set(285 * SC + cx, 3.6, 305 * SC + cz);
    scene.add(chain);
  }
  for (const [sx, sz] of [[-1.4, 0.9], [1.35, -0.85], [0.85, 1.4]]) {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.95, 6), tarPitMat);
    spire.position.set(285 * SC + sx, 0.45, 305 * SC + sz);
    scene.add(spire);
  }
  addContainmentHeader(285, 644, 0x9333ea);
  addZoneLight(285, 3.3, 330, 0x9333ea, 1.5, 16);

  // 2) SCP-049: Surgical Operating Table, Overhead Lamp & Glowing Specimen Jars
  addDesk(530, 260, 88, 34);
  walls.push({ x: 500, y: 315, w: 60, h: 36, topY: 1.0 });
  const surgTable = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.92, 1.4),
    pbrMat(0x94a3b8, { roughness: 0.32, metalness: 0.72 })
  );
  surgTable.position.set(530 * SC, 0.46, 332 * SC);
  scene.add(surgTable);
  const surgLamp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 0.8, 0.14, 14),
    pbrMat(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 1.3 })
  );
  surgLamp.position.set(530 * SC, 2.85, 332 * SC);
  scene.add(surgLamp);
  for (const jx of [-0.9, 0.0, 0.9]) {
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.36, 10),
      pbrMat(0x22c55e, { emissive: 0x16a34a, emissiveIntensity: 1.15, roughness: 0.2 })
    );
    jar.position.set(530 * SC + jx, 1.02, 260 * SC);
    scene.add(jar);
  }
  addContainmentHeader(530, 644, 0x22c55e);
  addZoneLight(530, 3.2, 340, 0xf59e0b, 1.4, 15);

  // 3) SCP-008: Pressurized Toxic Bio-Containment Tank + Decon Shower Arch + Hazard Floor Ring
  walls.push({ x: 745, y: 278, w: 50, h: 50, topY: 3.4 });
  const bioMat = pbrMat(0x22c55e, { emissive: 0x16a34a, emissiveIntensity: 1.35, roughness: 0.25 });
  const bioTankBase = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.45, 16), steelFrameMat);
  bioTankBase.position.set(770 * SC, 0.225, 302 * SC);
  const bioTankCore = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 2.6, 16), bioMat);
  bioTankCore.position.set(770 * SC, 1.65, 302 * SC);
  const bioTankCap = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.1, 0.4, 16), steelFrameMat);
  bioTankCap.position.set(770 * SC, 3.1, 302 * SC);
  const bioRing = new THREE.Mesh(
    new THREE.RingGeometry(1.35, 1.65, 20),
    pbrMat(0x22c55e, { emissive: 0x16a34a, emissiveIntensity: 1.2, side: THREE.DoubleSide })
  );
  bioRing.rotation.x = -Math.PI / 2;
  bioRing.position.set(770 * SC, 0.05, 302 * SC);
  scene.add(bioTankBase, bioTankCore, bioTankCap, bioRing);
  // Decon walk-through frame
  for (const dx of [-1.2, 1.2]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.6, 0.16), hazardYellowMat);
    post.position.set(770 * SC + dx, 1.3, 385 * SC);
    scene.add(post);
  }
  const deconHeader = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.18, 0.22), hazardYellowMat);
  deconHeader.position.set(770 * SC, 2.6, 385 * SC);
  scene.add(deconHeader);
  addContainmentHeader(770, 644, 0x4ade80);
  addZoneLight(770, 3.2, 330, 0x22c55e, 1.6, 15);

  // 4) SCP-035: Glass Display Pedestal + Corrosive Black Ichor Pool + Theater Stanchions
  walls.push({ x: 990, y: 280, w: 40, h: 40, topY: 2.6 });
  const ichorPuddle = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.04, 18), tarPitMat);
  ichorPuddle.position.set(1010 * SC, 0.04, 302 * SC);
  const ped035 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.4), steelFrameMat);
  ped035.position.set(1010 * SC, 0.55, 302 * SC);
  const maskProp = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 12, 10),
    pbrMat(0xf8fafc, { emissive: 0xe11d48, emissiveIntensity: 0.45, roughness: 0.2 })
  );
  maskProp.position.set(1010 * SC, 1.55, 302 * SC);
  const glass035 = new THREE.Mesh(
    new THREE.BoxGeometry(1.35, 1.45, 1.35),
    glassMat(0xfda4af, isSoftwareGl, { opacity: 0.38 })
  );
  glass035.position.set(1010 * SC, 1.82, 302 * SC);
  const velvetRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.06, 8, 22),
    pbrMat(0xbe123c, { emissive: 0x9f1239, emissiveIntensity: 0.6, roughness: 0.4 })
  );
  velvetRing.rotation.x = Math.PI / 2;
  velvetRing.position.set(1010 * SC, 0.08, 302 * SC);
  scene.add(ichorPuddle, ped035, maskProp, glass035, velvetRing);
  addContainmentHeader(1010, 644, 0xe11d48);
  addZoneLight(1010, 3.2, 330, 0xe11d48, 1.5, 15);

  // 5) SCP-055: Anti-Memetic Obsidian Pedestal + Non-Spherical Polyhedron + Orbiting Cage
  walls.push({ x: 1235, y: 270, w: 40, h: 40, topY: 2.2 });
  const ped055 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 1.15, 1.0, 6),
    pbrMat(0x1e1b2e, { roughness: 0.35, metalness: 0.6 })
  );
  ped055.position.set(1255 * SC, 0.5, 290 * SC);
  const crystal055 = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.68, 0),
    pbrMat(0xa855f7, { emissive: 0x9333ea, emissiveIntensity: 1.65, roughness: 0.18 })
  );
  crystal055.position.set(1255 * SC, 1.85, 290 * SC);
  const cage055 = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.12, 0),
    new THREE.MeshBasicMaterial({ color: 0xc084fc, wireframe: true, transparent: true, opacity: 0.55 })
  );
  cage055.position.set(1255 * SC, 1.85, 290 * SC);
  scene.add(ped055, crystal055, cage055);
  addServerRack(1185, 255);
  addServerRack(1325, 255);
  addContainmentHeader(1255, 644, 0xa855f7);
  addZoneLight(1255, 3.2, 330, 0xa855f7, 1.65, 16);

  // 6) SCP-173: Concrete Drainage Grate + Industrial Floodlight Stanchions + Rubble Chunks
  const drainGrate = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.05, 2.8),
    pbrMat(0x272a2e, { roughness: 0.6, metalness: 0.75 })
  );
  drainGrate.position.set(2335 * SC, 0.04, 315 * SC);
  scene.add(drainGrate);
  for (const fx of [2260, 2410]) {
    const stanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.5, 8), steelFrameMat);
    stanchion.position.set(fx * SC, 1.25, 260 * SC);
    const flood = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.25, 0.25),
      pbrMat(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 1.7 })
    );
    flood.position.set(fx * SC, 2.55, 260 * SC);
    scene.add(stanchion, flood);
  }
  const rubbleMat173 = pbrMat(0x78716c, { roughness: 0.92, flatShading: true });
  for (const [rx, ry, s] of [[2285, 285, 0.28], [2385, 295, 0.34]] as [number, number, number][]) {
    const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rubbleMat173);
    chunk.position.set(rx * SC, s * 0.5, ry * SC);
    scene.add(chunk);
  }
  addContainmentHeader(2335, 644, 0xfbbf24);
  addZoneLight(2335, 3.2, 330, 0xfbbf24, 1.6, 15);

  // 7) SCP-096: Sterile Pale-Blue Steel Inner Cell Bench + Sensor Cameras + Claw Marks
  addCrate(2565, 265, 38, 0x64748b);
  for (const cx of [2490, 2640]) {
    const camPod = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.42), steelFrameMat);
    camPod.position.set(cx * SC, 3.55, 245 * SC);
    const camLed = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), redBeaconMat);
    camLed.position.set(cx * SC, 3.5, 245 * SC + 0.24);
    scene.add(camPod, camLed);
  }
  const clawMat096 = pbrMat(0x991b1b, { emissive: 0x7f1d1d, emissiveIntensity: 0.4, roughness: 0.35 });
  for (let g = -1; g <= 1; g++) {
    const gash = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.4, 0.04), clawMat096);
    gash.position.set(2565 * SC + g * 0.18, 1.45, 200 * SC);
    gash.rotation.z = 0.14;
    scene.add(gash);
  }
  addContainmentHeader(2565, 644, 0x38bdf8);
  addZoneLight(2565, 3.2, 330, 0x38bdf8, 1.6, 15);

  // 8) SCP-682: Sunken Bubbling Acid Containment Vat + Hazard Curb & Catwalk Rails
  const acidTex = getAcidPoolTexture();
  const acidPool = new THREE.Mesh(
    new THREE.CylinderGeometry(3.15, 3.15, 0.1, 24),
    pbrMat(0xffffff, { map: acidTex, emissive: 0x4d7c0f, emissiveIntensity: 0.85, roughness: 0.2 })
  );
  acidPool.position.set(2815 * SC, 0.05, 305 * SC);
  const acidCurb = new THREE.Mesh(new THREE.TorusGeometry(3.22, 0.16, 10, 24), hazardYellowMat);
  acidCurb.rotation.x = Math.PI / 2;
  acidCurb.position.set(2815 * SC, 0.12, 305 * SC);
  scene.add(acidPool, acidCurb);
  for (const px of [2720, 2910]) {
    const railPost = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.25, 8), steelFrameMat);
    railPost.position.set(px * SC, 0.625, 395 * SC);
    scene.add(railPost);
  }
  addContainmentHeader(2815, 644, 0x84cc16);
  addZoneLight(2815, 3.3, 325, 0x84cc16, 1.8, 16);

  // 9) SCP-939: Crimson Cavern Nest + Red Acoustic Sensor Pit
  const rockMat = pbrMat(0x4a1d1d, { roughness: 0.92, flatShading: true });
  for (const [rx, ry, r] of [[2995, 270, 0.75], [3130, 275, 0.85]] as [number, number, number][]) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
    rock.position.set(rx * SC, r * 0.55, ry * SC);
    scene.add(rock);
  }
  const nestPit = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 1.75, 0.06, 16),
    pbrMat(0x7f1d1d, { emissive: 0x991b1b, emissiveIntensity: 0.85, roughness: 0.4 })
  );
  nestPit.position.set(3062 * SC, 0.04, 315 * SC);
  scene.add(nestPit);
  addContainmentHeader(3062, 644, 0xef4444);
  addZoneLight(3062, 3.2, 330, 0xef4444, 1.6, 15);

  // 10) SCP-023: Wrought-Iron Kennel Bars + Smoldering Ember Floor Ring + Ember Braziers
  for (let b = -3; b <= 3; b++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.7, 8), steelFrameMat);
    bar.position.set(3287 * SC + b * 0.48, 1.35, 265 * SC);
    scene.add(bar);
  }
  const emberRing = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 1.9, 20),
    pbrMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 1.55, side: THREE.DoubleSide })
  );
  emberRing.rotation.x = -Math.PI / 2;
  emberRing.position.set(3287 * SC, 0.05, 325 * SC);
  scene.add(emberRing);
  for (const bx of [3225, 3350]) {
    const brazier = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 8),
      pbrMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 1.7 })
    );
    brazier.position.set(bx * SC, 0.25, 305 * SC);
    scene.add(brazier);
  }
  addContainmentHeader(3287, 644, 0xf97316);
  addZoneLight(3287, 3.2, 330, 0xf97316, 1.6, 15);

  // =========================================================================
  // 8b. TACTICAL CORRIDOR BARRICADES (HALF-HEIGHT COVER + SANDBAG CHECKPOINTS)
  // =========================================================================
  const concreteMat = pbrMat(0x5b6169, { roughness: 0.84, metalness: 0.08, normalMap: concreteNrm, normalScale: 0.75 });
  const sandbagMat = pbrMat(0x6e654b, { roughness: 0.9, metalness: 0.02, normalMap: concreteNrm, normalScale: 0.45 });
  const beaconOrangeMat = pbrMat(0xf59e0b, { emissive: 0xd97706, emissiveIntensity: 1.4, roughness: 0.22 });

  const addBarricade = (x: number, y: number, w: number, h: number, withBeacon = true) => {
    // Low cover (topY: 1.05m) blocks movement & waist-height shots while allowing standing sight & peek fire over top
    walls.push({ x, y, w, h, topY: 1.05 });

    const cx = (x + w / 2) * SC;
    const cz = (y + h / 2) * SC;
    const wM = w * SC;
    const hM = h * SC;
    const isHorizontal = w >= h;

    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);

    // Tapered Jersey-style reinforced concrete barrier base
    const base = new THREE.Mesh(new THREE.BoxGeometry(wM, 0.42, hM), concreteMat);
    base.position.y = 0.21;
    base.castShadow = true;
    base.receiveShadow = true;
    grp.add(base);

    const spine = new THREE.Mesh(
      new THREE.BoxGeometry(isHorizontal ? wM * 0.96 : wM * 0.62, 0.62, isHorizontal ? hM * 0.62 : hM * 0.96),
      concreteMat
    );
    spine.position.y = 0.72;
    spine.castShadow = true;
    spine.receiveShadow = true;
    grp.add(spine);

    // Steel ballistic lip + yellow hazard strip along crest
    const lip = new THREE.Mesh(
      new THREE.BoxGeometry(isHorizontal ? wM * 0.98 : wM * 0.68, 0.08, isHorizontal ? hM * 0.68 : hM * 0.98),
      steelFrameMat
    );
    lip.position.y = 1.03;
    grp.add(lip);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(isHorizontal ? wM * 0.88 : wM * 0.72, 0.1, isHorizontal ? hM * 0.72 : hM * 0.88),
      hazardYellowMat
    );
    stripe.position.y = 0.86;
    grp.add(stripe);

    // Stacked tactical sandbags along the base
    const bagSpan = isHorizontal ? wM : hM;
    const bagCount = Math.max(2, Math.floor(bagSpan / 0.7));
    for (let i = 0; i < bagCount; i++) {
      const offset = ((i + 0.5) / bagCount - 0.5) * (bagSpan * 0.82);
      const bag = new THREE.Mesh(
        new THREE.BoxGeometry(isHorizontal ? 0.56 : 0.34, 0.22, isHorizontal ? 0.34 : 0.56),
        sandbagMat
      );
      bag.position.set(isHorizontal ? offset : 0, 0.5, isHorizontal ? 0 : offset);
      bag.rotation.y = ((i % 2 === 0 ? 1 : -1) * 0.06);
      bag.castShadow = true;
      grp.add(bag);
    }

    if (withBeacon) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.22, 8), steelFrameMat);
      post.position.set(isHorizontal ? wM * 0.4 : 0, 1.16, isHorizontal ? 0 : hM * 0.4);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), beaconOrangeMat);
      bulb.position.set(isHorizontal ? wM * 0.4 : 0, 1.3, isHorizontal ? 0 : hM * 0.4);
      grp.add(post, bulb);
    }

    scene.add(grp);
  };

  // North Containment Corridor (y: 660..840, 180u tall -> staggered chokes leave >95u walkable lane)
  addBarricade(860, 678, 22, 82, true);
  addBarricade(1280, 742, 22, 82, true);
  addBarricade(2310, 678, 22, 82, true);
  addBarricade(2720, 742, 22, 82, true);

  // Upper Central Corridor (y: 840..940, 100u tall -> staggered 40u barriers leave 55u+ lane)
  addBarricade(760, 846, 20, 42, false);
  addBarricade(1250, 892, 20, 42, true);
  addBarricade(2330, 846, 20, 42, true);
  addBarricade(2880, 892, 20, 42, false);

  // Lower Central Corridor (y: 1440..1540 -> covers Medbay, D-Block exit & Offices checkpoints)
  addBarricade(810, 1446, 20, 42, false);
  addBarricade(1195, 1492, 84, 20, true); // Checkpoint facing Personel Dinlenme / Sınıf-D door!
  addBarricade(2380, 1446, 20, 42, true);
  addBarricade(2850, 1492, 20, 42, false);

  // Ana Lobi & Ana Giriş MTF Defense Perimeter
  addBarricade(1640, 1055, 86, 22, true);
  addBarricade(1874, 1055, 86, 22, true);
  addBarricade(1640, 1345, 86, 22, false);
  addBarricade(1874, 1345, 86, 22, false);
  addBarricade(1615, 1650, 22, 92, true); // Ana Giriş Checkpoint West
  addBarricade(1965, 1650, 22, 92, true); // Ana Giriş Checkpoint East
  addBarricade(1690, 1930, 80, 22, true); // South Gate Defense

  // =========================================================================
  // 9. BLACKHAWK HELICOPTER (HELIPAD), CHAOS APC (YERALTII SIĞINAĞI), EXIT PORTAL
  // =========================================================================
  const hx = HELIPAD_POS[0] * SC;
  const hz = HELIPAD_POS[1] * SC;
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(5.0, 5.2, 0.1, 28),
    pbrMat(0x3a3e44, { roughness: 0.78, metalness: 0.15 })
  );
  pad.position.set(hx, 0.05, hz);
  scene.add(pad);

  const hRing = new THREE.Mesh(
    new THREE.RingGeometry(3.8, 4.2, 28),
    pbrMat(0xf4c542, { roughness: 0.4, emissive: 0x8a6d10, emissiveIntensity: 0.45, side: THREE.DoubleSide })
  );
  hRing.rotation.x = -Math.PI / 2;
  hRing.position.set(hx, 0.11, hz);
  scene.add(hRing);

  const heliMat = pbrMat(0x28362a, { roughness: 0.5, metalness: 0.38 });
  const heliGlass = glassMat(0x1f3645, isSoftwareGl, { opacity: 0.65 });
  const skidMat = pbrMat(0x181a1d, { roughness: 0.45, metalness: 0.72 });

  const heliHull = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.38, 1.62), heliMat);
  heliHull.position.set(hx, 1.25, hz);
  const heliTurbine = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 1.1), steelFrameMat);
  heliTurbine.position.set(hx + 0.15, 2.08, hz);
  const noseGlass = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.92, 1.42), heliGlass);
  noseGlass.position.set(hx - 1.95, 1.15, hz);
  noseGlass.rotation.z = 0.28;
  const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.36, 0.34), heliMat);
  tailBoom.position.set(hx + 2.9, 1.5, hz);
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.15, 0.2), heliMat);
  tailFin.position.set(hx + 4.3, 1.9, hz);
  scene.add(heliHull, heliTurbine, noseGlass, tailBoom, tailFin);
  walls.push({ x: HELIPAD_POS[0] - 80, y: HELIPAD_POS[1] - 38, w: 160, h: 76, topY: 2.3 });

  const rotor = new THREE.Group();
  rotor.position.set(hx, 2.58, hz);
  rotor.add(new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.05, 0.32), skidMat));
  rotor.add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 7.8), skidMat));
  scene.add(rotor);

  const tailRotor = new THREE.Group();
  tailRotor.position.set(hx + 4.4, 2.2, hz + 0.16);
  tailRotor.add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.18, 0.04), skidMat));
  tailRotor.add(new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.04), skidMat));
  scene.add(tailRotor);

  // Chaos Armored APC inside Yeraltı Sığınağı
  const tx = 3120 * SC;
  const tz = 2290 * SC;
  const apcMat = pbrMat(0x3a4630, { roughness: 0.56, metalness: 0.32 });
  const apcHull = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.38, 2.15), apcMat);
  apcHull.position.set(tx, 1.25, tz);
  const apcCab = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.55, 2.08), apcMat);
  apcCab.position.set(tx - 2.85, 1.36, tz);
  const apcTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 0.46, 10), steelFrameMat);
  apcTurret.position.set(tx + 0.4, 2.18, tz);
  scene.add(apcHull, apcCab, apcTurret);
  walls.push({ x: 3120 - 80, y: 2290 - 32, w: 160, h: 64, topY: 2.2 });

  // Evacuation Gate inside Acil Kaçış Tünelleri
  const exX = EXIT_POS[0] * SC;
  const exZ = EXIT_POS[1] * SC;
  const archGrp = new THREE.Group();
  archGrp.position.set(exX, 0, exZ);
  for (const dx of [-2.8, 2.8]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.8, 1.1), darkWallMat);
    col.position.set(dx, 1.9, 0);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), hazardYellowMat);
    lamp.position.set(dx, 3.1, -0.65);
    archGrp.add(col, lamp);
  }
  scene.add(archGrp);

  const gateLbl = makeTextLabel('TAHLİYE ÇIKIŞI (KAÇIŞ)', 'rgba(180,130,15,0.88)');
  gateLbl.scale.set(7.5, 1.2, 1);
  gateLbl.position.set(exX, 2.9, exZ);
  scene.add(gateLbl);

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 1.2, 3.8, 14),
    new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.25 })
  );
  beacon.position.set(exX, 1.9, exZ);
  scene.add(beacon);

  const fireLight = new THREE.PointLight(0x44dd66, 1.4, 22);
  fireLight.position.set(3080 * SC, 2.0, 2200 * SC);
  scene.add(fireLight);

  return {
    walls,
    doors,
    breachables,
    rotor,
    tailRotor,
    fireLight,
    panelBeacon,
    scp914Gear1,
    scp914Gear2,
    scp914Light,
    ventFans,
    dustPoints,
    warheadAlarmLight,
  };
}
