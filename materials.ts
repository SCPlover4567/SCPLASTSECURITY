import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { WeaponPatternId } from './cosmetics';

export function detectSoftwareGl(): boolean {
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
    return false;
  }
}

export function createConfiguredRenderer(
  canvas: HTMLCanvasElement,
  isSoftwareGl: boolean
): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = isSoftwareGl ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
  return renderer;
}

export function setupStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();
  return envTex;
}

let cachedMaxAniso = 4;
export function setMaxAnisotropy(renderer: THREE.WebGLRenderer): void {
  cachedMaxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 1);
}

const textureCache = new Map<string, THREE.CanvasTexture>();
const materialCache = new Map<string, THREE.MeshStandardMaterial>();
const glassCache = new Map<string, THREE.MeshPhysicalMaterial>();

function makeTexture(
  key: string,
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  opts?: { repeat?: [number, number]; srgb?: boolean }
): THREE.CanvasTexture {
  const existing = textureCache.get(key);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  draw(ctx, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = opts?.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (opts?.repeat) {
    tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  tex.anisotropy = cachedMaxAniso;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

function makeNormalMapFromHeight(
  key: string,
  size: number,
  heightFn: (x: number, y: number, s: number) => number,
  strength = 2.4,
  repeat?: [number, number]
): THREE.CanvasTexture {
  return makeTexture(
    key,
    size,
    (ctx, s) => {
      const heights = new Float32Array(s * s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          heights[y * s + x] = heightFn(x, y, s);
        }
      }
      const img = ctx.createImageData(s, s);
      const data = img.data;
      const sample = (x: number, y: number) => {
        const wx = ((x % s) + s) % s;
        const wy = ((y % s) + s) % s;
        return heights[wy * s + wx];
      };
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
          const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
          const len = Math.sqrt(dx * dx + dy * dy + 1);
          const nx = -dx / len;
          const ny = -dy / len;
          const nz = 1 / len;
          const idx = (y * s + x) * 4;
          data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
          data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
          data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
          data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
    { repeat, srgb: false }
  );
}

export function getGunmetalTexture(): THREE.CanvasTexture {
  return makeTexture('gunmetal', 128, (ctx, s) => {
    ctx.fillStyle = '#32373d';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y++) {
      const v = 42 + ((y * 17) % 18) + (Math.random() * 10 - 5);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(0, y, s, 1);
    }
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 16 + Math.random() * 32, 1);
    }
  });
}

export function getGunmetalNormalMap(): THREE.CanvasTexture {
  return makeNormalMapFromHeight(
    'gunmetal_nrm',
    128,
    (x, y) => Math.sin(y * 1.45) * 0.14 + Math.sin((x * 0.25 + y * 0.8) * 1.7) * 0.08,
    1.8
  );
}

export function getConcreteNormalMap(): THREE.CanvasTexture {
  const hash = (x: number, y: number) => {
    const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  return makeNormalMapFromHeight(
    'concrete_nrm',
    128,
    (x, y) => {
      const n1 = hash(x, y) * 0.32;
      const n2 = hash(x >> 1, y >> 1) * 0.45;
      const n3 = Math.sin(x * 0.18) * Math.cos(y * 0.18) * 0.15;
      return n1 + n2 + n3;
    },
    2.2,
    [2, 2]
  );
}

export function getFloorNormalMap(rx: number, ry: number): THREE.CanvasTexture {
  const key = `floor_nrm_${rx.toFixed(1)}_${ry.toFixed(1)}`;
  const hash = (x: number, y: number) => {
    const v = Math.sin(x * 17.13 + y * 91.7) * 29431.31;
    return v - Math.floor(v);
  };
  return makeNormalMapFromHeight(
    key,
    128,
    (x, y, s) => {
      const border = x < 3 || y < 3 || x >= s - 3 || y >= s - 3;
      const midSeam = Math.abs(x - s / 2) < 1.5 || Math.abs(y - s / 2) < 1.5;
      const groove = border ? -0.75 : midSeam ? -0.45 : 0;
      return groove + (hash(x >> 1, y >> 1) - 0.5) * 0.12;
    },
    2.6,
    [rx, ry]
  );
}

export function getFacilityWallNormalMap(): THREE.CanvasTexture {
  const hash = (x: number, y: number) => {
    const v = Math.sin(x * 23.17 + y * 61.3) * 18423.7;
    return v - Math.floor(v);
  };
  return makeNormalMapFromHeight(
    'wall_panel_nrm',
    128,
    (x, y, s) => {
      const seam = x < 2 || x >= s - 2 || y < 2 || y >= s - 2 ? -0.65 : 0;
      const dadoRidge = Math.abs(y - s * 0.72) < 2.2 ? 0.55 : y > s * 0.72 ? -0.18 : 0.08;
      const rivet =
        (Math.abs(x - 12) < 2 || Math.abs(x - (s - 12)) < 2) &&
        (Math.abs(y - 16) < 2 || Math.abs(y - s * 0.64) < 2)
          ? 0.45
          : 0;
      return seam + dadoRidge + rivet + (hash(x, y) - 0.5) * 0.14;
    },
    2.5,
    [2, 1]
  );
}

export function getSoftParticleTexture(): THREE.CanvasTexture {
  return makeTexture('soft_particle', 64, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.65)');
    g.addColorStop(0.75, 'rgba(255,255,255,0.16)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

export function getLightBeamTexture(): THREE.CanvasTexture {
  return makeTexture('light_beam_grad', 64, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.28)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

export function getWeaponPatternTexture(patternId: WeaponPatternId): THREE.CanvasTexture | undefined {
  if (patternId === 'standard') return undefined;

  const seeded = (n: number) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  switch (patternId) {
    case 'urban_camo':
      return makeTexture('wpat_urban_camo', 128, (ctx, s) => {
        ctx.fillStyle = '#64748b';
        ctx.fillRect(0, 0, s, s);
        const palette = ['#334155', '#94a3b8', '#cbd5e1', '#1e293b'];
        for (let i = 0; i < 120; i++) {
          ctx.fillStyle = palette[i % palette.length];
          const gx = ((seeded(i * 3) * 16) | 0) * 8;
          const gy = ((seeded(i * 3 + 1) * 16) | 0) * 8;
          const gw = (1 + ((seeded(i * 3 + 2) * 4) | 0)) * 8;
          const gh = (1 + ((seeded(i * 5) * 2) | 0)) * 8;
          ctx.fillRect(gx, gy, gw, gh);
        }
      }, { repeat: [3, 3] });

    case 'woodland_camo':
      return makeTexture('wpat_woodland_camo', 128, (ctx, s) => {
        ctx.fillStyle = '#4b5d36';
        ctx.fillRect(0, 0, s, s);
        const palette = ['#2d3b22', '#6a5234', '#8f7b52', '#1d2417'];
        for (let i = 0; i < 42; i++) {
          ctx.fillStyle = palette[i % palette.length];
          ctx.beginPath();
          const cx = seeded(i * 4) * s;
          const cy = seeded(i * 4 + 1) * s;
          const rx = 12 + seeded(i * 4 + 2) * 22;
          const ry = 8 + seeded(i * 4 + 3) * 16;
          ctx.ellipse(cx, cy, rx, ry, seeded(i * 7) * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      }, { repeat: [3, 3] });

    case 'crimson_web':
      return makeTexture('wpat_crimson_web', 128, (ctx, s) => {
        const g = ctx.createLinearGradient(0, 0, s, s);
        g.addColorStop(0, '#7f1d1d');
        g.addColorStop(0.5, '#b91c1c');
        g.addColorStop(1, '#581010');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = '#0f0a0a';
        ctx.lineWidth = 2;
        for (const [cx, cy] of [[36, 40], [98, 92]]) {
          for (let r = 14; r <= 56; r += 14) {
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.stroke();
          }
          for (let a = 0; a < 8; a++) {
            const ang = (a / 8) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(ang) * 64, cy + Math.sin(ang) * 64);
            ctx.stroke();
          }
        }
      }, { repeat: [3, 3] });

    case 'asiimov':
      return makeTexture('wpat_asiimov', 128, (ctx, s) => {
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.moveTo(0, s * 0.65);
        ctx.lineTo(s * 0.55, s * 0.1);
        ctx.lineTo(s * 0.72, s * 0.1);
        ctx.lineTo(s * 0.17, s * 0.65);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(s * 0.25, s);
        ctx.lineTo(s, s * 0.25);
        ctx.lineTo(s, s * 0.48);
        ctx.lineTo(s * 0.48, s);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ea580c';
        ctx.fillRect(0, 0, s * 0.28, 14);
        ctx.fillStyle = '#18181b';
        ctx.fillRect(s * 0.68, s * 0.72, s * 0.32, 12);
      }, { repeat: [3, 3] });

    case 'gold_royal':
      return makeTexture('wpat_gold_royal', 128, (ctx, s) => {
        const g = ctx.createLinearGradient(0, 0, s, s);
        g.addColorStop(0, '#b58927');
        g.addColorStop(0.5, '#f4d160');
        g.addColorStop(1, '#a17419');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = 'rgba(42, 26, 6, 0.35)';
        ctx.lineWidth = 2;
        for (let y = 16; y < s; y += 32) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.bezierCurveTo(s * 0.25, y - 14, s * 0.75, y + 14, s, y);
          ctx.stroke();
        }
      }, { repeat: [3, 3] });

    case 'carbon_hex':
      return makeTexture('wpat_carbon_hex', 128, (ctx, s) => {
        ctx.fillStyle = '#11161d';
        ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = '#38bdf8';
        ctx.globalAlpha = 0.25;
        ctx.lineWidth = 1.5;
        const step = 24;
        for (let y = 0; y <= s + step; y += step) {
          for (let x = 0; x <= s + step; x += step) {
            const ox = (Math.round(y / step) % 2) * (step / 2);
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
              const a = (i / 6) * Math.PI * 2;
              const px = x + ox + Math.cos(a) * 10;
              const py = y + Math.sin(a) * 10;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
      }, { repeat: [4, 4] });

    case 'hazard_stripe':
      return makeTexture('wpat_hazard_stripe', 128, (ctx, s) => {
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#18181b';
        for (let x = -s; x < s * 2; x += 32) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x + 16, 0);
          ctx.lineTo(x - s + 16, s);
          ctx.lineTo(x - s, s);
          ctx.closePath();
          ctx.fill();
        }
      }, { repeat: [3, 3] });

    case 'plasma_neon':
      return makeTexture('wpat_plasma_neon', 128, (ctx, s) => {
        ctx.fillStyle = '#090d16';
        ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, 24);
        ctx.lineTo(42, 24);
        ctx.lineTo(64, 48);
        ctx.lineTo(128, 48);
        ctx.moveTo(0, 96);
        ctx.lineTo(36, 96);
        ctx.lineTo(56, 76);
        ctx.lineTo(96, 76);
        ctx.lineTo(114, 96);
        ctx.lineTo(128, 96);
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        for (const [nx, ny] of [[42, 24], [64, 48], [56, 76], [96, 76]]) {
          ctx.beginPath();
          ctx.arc(nx, ny, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }, { repeat: [3, 3] });

    case 'tiger_red':
      return makeTexture('wpat_tiger_red', 128, (ctx, s) => {
        ctx.fillStyle = '#991b1b';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#180c0d';
        for (let i = 0; i < 16; i++) {
          const y0 = (i / 16) * s;
          ctx.beginPath();
          ctx.moveTo(0, y0);
          ctx.bezierCurveTo(s * 0.35, y0 + 12, s * 0.65, y0 - 10, s, y0 + 6);
          ctx.lineTo(s, y0 + 13);
          ctx.bezierCurveTo(s * 0.65, y0 - 2, s * 0.35, y0 + 20, 0, y0 + 7);
          ctx.closePath();
          ctx.fill();
        }
      }, { repeat: [3, 3] });

    case 'obsidian_damascus':
      return makeTexture('wpat_obsidian_damascus', 128, (ctx, s) => {
        ctx.fillStyle = '#1e2430';
        ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        for (let i = 0; i < 20; i++) {
          const y = (i / 20) * s;
          ctx.globalAlpha = 0.25 + (i % 3) * 0.14;
          ctx.beginPath();
          for (let x = 0; x <= s; x += 8) {
            const wy = y + Math.sin(x * 0.08 + i * 0.6) * 7 + Math.cos(x * 0.16 - i * 0.3) * 3;
            if (x === 0) ctx.moveTo(x, wy);
            else ctx.lineTo(x, wy);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }, { repeat: [3, 3] });

    case 'emerald_fade':
      return makeTexture('wpat_emerald_fade', 128, (ctx, s) => {
        const g = ctx.createLinearGradient(0, 0, s, s);
        g.addColorStop(0, '#064e3b');
        g.addColorStop(0.45, '#10b981');
        g.addColorStop(0.8, '#22d3ee');
        g.addColorStop(1, '#0f766e');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        for (let i = 0; i < 8; i++) {
          ctx.fillRect(0, i * 16, s, 2);
        }
      }, { repeat: [2, 2] });

    case 'frost_byte':
      return makeTexture('wpat_frost_byte', 128, (ctx, s) => {
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(0, 0, s, s);
        const palette = ['#0284c7', '#38bdf8', '#bae6fd', '#0c4a6e'];
        for (let i = 0; i < 110; i++) {
          ctx.fillStyle = palette[i % palette.length];
          const gx = ((seeded(i * 5) * 16) | 0) * 8;
          const gy = ((seeded(i * 5 + 1) * 16) | 0) * 8;
          const gw = (1 + ((seeded(i * 5 + 2) * 3) | 0)) * 8;
          const gh = (1 + ((seeded(i * 3) * 2) | 0)) * 8;
          ctx.fillRect(gx, gy, gw, gh);
        }
      }, { repeat: [3, 3] });

    case 'sakura_blossom':
      return makeTexture('wpat_sakura_blossom', 128, (ctx, s) => {
        const g = ctx.createLinearGradient(0, 0, s, s);
        g.addColorStop(0, '#2b1623');
        g.addColorStop(1, '#581c3a');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 24; i++) {
          const cx = seeded(i * 4) * s;
          const cy = seeded(i * 4 + 1) * s;
          ctx.fillStyle = i % 2 === 0 ? '#f472b6' : '#fbcfe8';
          ctx.beginPath();
          ctx.ellipse(cx, cy, 7 + seeded(i) * 4, 4, seeded(i * 7) * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      }, { repeat: [3, 3] });

    case 'cyber_violet':
      return makeTexture('wpat_cyber_violet', 128, (ctx, s) => {
        ctx.fillStyle = '#120b24';
        ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2;
        for (let i = 0; i < 128; i += 16) {
          ctx.globalAlpha = i % 32 === 0 ? 0.55 : 0.2;
          ctx.beginPath();
          ctx.moveTo(0, i);
          ctx.lineTo(s, i);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i, s);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#e879f9';
        ctx.fillRect(28, 28, 12, 12);
        ctx.fillRect(76, 76, 16, 8);
      }, { repeat: [3, 3] });

    case 'rust_relic':
      return makeTexture('wpat_rust_relic', 128, (ctx, s) => {
        ctx.fillStyle = '#4a3525';
        ctx.fillRect(0, 0, s, s);
        const palette = ['#7c2d12', '#92400e', '#292524', '#b45309'];
        for (let i = 0; i < 140; i++) {
          ctx.fillStyle = palette[i % palette.length];
          ctx.globalAlpha = 0.35 + seeded(i) * 0.4;
          const rx = seeded(i * 3) * s;
          const ry = seeded(i * 3 + 1) * s;
          ctx.beginPath();
          ctx.arc(rx, ry, 2 + seeded(i * 5) * 10, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }, { repeat: [3, 3] });
  }
}

export function getWoodTexture(): THREE.CanvasTexture {
  return makeTexture('wood', 128, (ctx, s) => {
    ctx.fillStyle = '#6c4123';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y++) {
      const wave = Math.sin(y * 0.25) * 10 + Math.sin(y * 0.08) * 14;
      const r = Math.max(40, Math.min(140, 108 + wave));
      const g = Math.max(22, Math.min(90, 64 + wave * 0.55));
      const b = Math.max(12, Math.min(55, 34 + wave * 0.3));
      ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
      ctx.fillRect(0, y, s, 1);
    }
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = 'rgba(28, 12, 4, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      const yy = Math.random() * s;
      ctx.moveTo(0, yy);
      ctx.bezierCurveTo(s * 0.33, yy + (Math.random() - 0.5) * 10, s * 0.66, yy + (Math.random() - 0.5) * 10, s, yy);
      ctx.stroke();
    }
  });
}

export function getTacticalWeaveTexture(baseHex: string, accentHex: string): THREE.CanvasTexture {
  return makeTexture(`weave_${baseHex}_${accentHex}`, 64, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = accentHex;
    for (let y = 0; y < s; y += 4) {
      for (let x = 0; x < s; x += 4) {
        if (((x + y) / 4) % 2 === 0) {
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let y = 0; y < s; y += 2) {
      ctx.fillRect(0, y, s, 1);
    }
  }, { repeat: [3, 3] });
}

export function getConcrete173Texture(): THREE.CanvasTexture {
  return makeTexture('scp173_v2', 128, (ctx, s) => {
    ctx.fillStyle = '#b49e84';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 950; i++) {
      const shade = 135 + (Math.random() * 58) | 0;
      ctx.fillStyle = `rgba(${shade},${(shade * 0.87) | 0},${(shade * 0.72) | 0},0.46)`;
      ctx.fillRect(Math.random() * s, Math.random() * s, 2 + Math.random() * 4, 2 + Math.random() * 4);
    }
    // Concrete pitting & fracture hairlines
    ctx.strokeStyle = 'rgba(58, 46, 36, 0.42)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      const x = Math.random() * s;
      const y = Math.random() * s;
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 26, y + 8 + Math.random() * 20);
      ctx.stroke();
    }
    // Weathered rust/blood/spray streaks
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle =
        i % 4 === 0
          ? 'rgba(130, 26, 20, 0.42)'
          : i % 4 === 1
            ? 'rgba(34, 96, 52, 0.28)'
            : 'rgba(68, 54, 42, 0.36)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 2, 12 + Math.random() * 26);
    }
  });
}

export function getConcrete173NormalMap(): THREE.CanvasTexture {
  const hash = (x: number, y: number) => {
    const v = Math.sin(x * 19.31 + y * 83.17) * 43758.5453;
    return v - Math.floor(v);
  };
  return makeNormalMapFromHeight(
    'scp173_nrm',
    128,
    (x, y) => {
      const pit = hash(x >> 1, y >> 1) < 0.14 ? -0.75 : 0;
      const grain = (hash(x, y) - 0.5) * 0.42;
      const streak = Math.sin(x * 0.45 + Math.cos(y * 0.08) * 2) * 0.12;
      return pit + grain + streak;
    },
    2.8
  );
}

export function getFace173Texture(): THREE.CanvasTexture {
  return makeTexture(
    'scp173_face',
    256,
    (ctx, s) => {
      ctx.clearRect(0, 0, s, s);

      const sprayDot = (x: number, y: number, r: number, color: string) => {
        const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
        g.addColorStop(0, color);
        g.addColorStop(0.65, color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      };

      // Krylon red brow arcs
      ctx.strokeStyle = 'rgba(153, 27, 27, 0.9)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(56, 72);
      ctx.quadraticCurveTo(86, 56, 110, 74);
      ctx.moveTo(200, 72);
      ctx.quadraticCurveTo(170, 56, 146, 74);
      ctx.stroke();

      // Central black spray bridge & nose smear
      ctx.fillStyle = 'rgba(18, 20, 20, 0.92)';
      ctx.beginPath();
      ctx.ellipse(128, 126, 10, 32, 0, 0, Math.PI * 2);
      ctx.fill();

      // Iconic green rings -> black hollows -> staring red dots
      for (const ex of [88, 168]) {
        sprayDot(ex, 106, 30, 'rgba(22, 101, 52, 0.88)');
        sprayDot(ex, 106, 20, 'rgba(16, 18, 18, 0.96)');
        sprayDot(ex, 106, 8, 'rgba(185, 28, 28, 0.98)');
      }

      // Crimson-black spray mouth streak with slight drips
      sprayDot(128, 174, 24, 'rgba(153, 27, 27, 0.86)');
      ctx.fillStyle = 'rgba(16, 18, 18, 0.92)';
      ctx.beginPath();
      ctx.ellipse(128, 174, 26, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(127, 29, 29, 0.6)';
      ctx.fillRect(114, 180, 4, 24);
      ctx.fillRect(138, 180, 5, 30);
    },
    { repeat: [1, 1] }
  );
}

export function getPorcelain035Texture(): THREE.CanvasTexture {
  return makeTexture('scp035', 128, (ctx, s) => {
    ctx.fillStyle = '#f6f3eb';
    ctx.fillRect(0, 0, s, s);
    // Fine porcelain craze cracks
    ctx.strokeStyle = 'rgba(30, 22, 26, 0.34)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      let x = Math.random() * s;
      let y = Math.random() * s;
      ctx.moveTo(x, y);
      for (let k = 0; k < 3; k++) {
        x += (Math.random() - 0.5) * 24;
        y += Math.random() * 18;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Dripping corrosive black ichor veins
    ctx.fillStyle = 'rgba(12, 10, 14, 0.72)';
    for (let i = 0; i < 12; i++) {
      const dx = Math.random() * s;
      ctx.fillRect(dx, 0, 1.5 + Math.random() * 2.5, 22 + Math.random() * 54);
    }
  });
}

export function getMask035FaceTexture(): THREE.CanvasTexture {
  return makeTexture(
    'scp035_face',
    256,
    (ctx, s) => {
      const g = ctx.createRadialGradient(s * 0.5, s * 0.46, 14, s * 0.5, s * 0.5, s * 0.56);
      g.addColorStop(0, '#fcfaf4');
      g.addColorStop(0.72, '#ebe4d5');
      g.addColorStop(1, '#c9bea9');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);

      // Fine porcelain cracks radiating from forehead & temple
      ctx.strokeStyle = 'rgba(28, 22, 26, 0.48)';
      ctx.lineWidth = 1.6;
      const cracks = [
        [[128, 18], [136, 48], [126, 74]],
        [[46, 72], [72, 92], [82, 114]],
        [[208, 152], [184, 170], [176, 198]],
      ];
      for (const pts of cracks) {
        ctx.beginPath();
        pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
      }

      // Dramatic theatrical arched eyebrows
      ctx.strokeStyle = '#110d14';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(56, 94);
      ctx.quadraticCurveTo(84, 70, 108, 86);
      ctx.moveTo(200, 94);
      ctx.quadraticCurveTo(172, 70, 148, 86);
      ctx.stroke();

      // Hollow almond theater eye cutouts + dripping corrosive black ichor tears
      for (const ex of [86, 170]) {
        ctx.fillStyle = '#09070b';
        ctx.beginPath();
        ctx.ellipse(ex, 112, 21, 14, ex < 128 ? -0.18 : 0.18, 0, Math.PI * 2);
        ctx.fill();

        // Dripping ichor tear rivulets
        const tg = ctx.createLinearGradient(ex, 120, ex, 238);
        tg.addColorStop(0, 'rgba(10, 8, 13, 0.96)');
        tg.addColorStop(1, 'rgba(10, 8, 13, 0.2)');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.moveTo(ex - 9, 120);
        ctx.quadraticCurveTo(ex - 12, 178, ex - 4, 232);
        ctx.lineTo(ex + 5, 226);
        ctx.quadraticCurveTo(ex + 10, 174, ex + 8, 120);
        ctx.closePath();
        ctx.fill();
      }

      // Sculpted theatrical cheek blush shading
      ctx.fillStyle = 'rgba(155, 45, 65, 0.16)';
      ctx.beginPath();
      ctx.arc(68, 148, 16, 0, Math.PI * 2);
      ctx.arc(188, 148, 16, 0, Math.PI * 2);
      ctx.fill();

      // Dramatic tragic hollow mouth curve + black ooze drips
      ctx.fillStyle = '#0b080d';
      ctx.beginPath();
      ctx.moveTo(90, 190);
      ctx.quadraticCurveTo(128, 158, 166, 190);
      ctx.quadraticCurveTo(128, 182, 90, 190);
      ctx.fill();

      ctx.fillRect(108, 186, 5, 34);
      ctx.fillRect(142, 186, 6, 42);
    },
    { repeat: [1, 1] }
  );
}

export function getObsidian055Texture(): THREE.CanvasTexture {
  return makeTexture('scp055', 128, (ctx, s) => {
    ctx.fillStyle = '#120d1d';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      const x = Math.random() * s;
      const y = Math.random() * s;
      ctx.moveTo(x, y);
      ctx.lineTo(x + (i % 2 === 0 ? 22 : -22), y + 18);
      ctx.lineTo(x + 8, y + 36);
      ctx.stroke();
    }
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(192, 132, 252, 0.28)' : 'rgba(6, 4, 12, 0.6)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 3, 3);
    }
  });
}

export function getObsidian055NormalMap(): THREE.CanvasTexture {
  return makeNormalMapFromHeight(
    'scp055_nrm',
    128,
    (x, y) => Math.abs(Math.sin(x * 0.22 + y * 0.14)) * 0.55 + Math.cos(x * 0.35 - y * 0.28) * 0.35,
    2.4
  );
}

export function getCorroded106Texture(): THREE.CanvasTexture {
  return makeTexture('scp106', 128, (ctx, s) => {
    ctx.fillStyle = '#181917';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 450; i++) {
      const v = 12 + (Math.random() * 26) | 0;
      ctx.fillStyle = i % 9 === 0 ? 'rgba(42, 60, 32, 0.38)' : `rgba(${v},${v + 2},${v},0.65)`;
      ctx.beginPath();
      ctx.arc(Math.random() * s, Math.random() * s, 1 + Math.random() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function getCorroded106NormalMap(): THREE.CanvasTexture {
  const hash = (x: number, y: number) => {
    const v = Math.sin(x * 15.7 + y * 63.1) * 31941.3;
    return v - Math.floor(v);
  };
  return makeNormalMapFromHeight(
    'scp106_nrm',
    128,
    (x, y) => Math.sin(y * 0.35 + Math.cos(x * 0.22) * 2) * 0.35 + (hash(x >> 1, y >> 1) - 0.5) * 0.45,
    2.6
  );
}

export function getFlesh939Texture(): THREE.CanvasTexture {
  return makeTexture('scp939', 128, (ctx, s) => {
    ctx.fillStyle = '#8b1e1e';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 160; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(190, 56, 48, 0.38)' : 'rgba(65, 10, 10, 0.48)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const x = Math.random() * s;
      const y = Math.random() * s;
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 28, y + (Math.random() - 0.5) * 14);
      ctx.stroke();
    }
  });
}

export function getFlesh939NormalMap(): THREE.CanvasTexture {
  return makeNormalMapFromHeight(
    'scp939_nrm',
    128,
    (x, y) => Math.sin(x * 0.45 + Math.sin(y * 0.16) * 2.5) * 0.4 + Math.cos(y * 0.28) * 0.15,
    2.5
  );
}

export function getReptile682Texture(): THREE.CanvasTexture {
  return makeTexture('scp682', 128, (ctx, s) => {
    ctx.fillStyle = '#334026';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 12) {
      const off = ((y / 12) % 2) * 8;
      for (let x = -8; x < s + 8; x += 16) {
        ctx.fillStyle = (x + y) % 24 === 0 ? '#445431' : '#26301b';
        ctx.beginPath();
        ctx.arc(x + off, y + 6, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(15, 20, 10, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    for (let i = 0; i < 45; i++) {
      ctx.fillStyle = 'rgba(132, 204, 22, 0.22)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 3, 6);
    }
  });
}

export function getReptile682NormalMap(): THREE.CanvasTexture {
  return makeNormalMapFromHeight(
    'scp682_nrm',
    128,
    (x, y) => {
      const row = Math.floor(y / 12);
      const off = (row % 2) * 8;
      const dx = ((x - off + 128) % 16) - 8;
      const dy = (y % 12) - 6;
      const dist = Math.sqrt(dx * dx + dy * dy);
      return Math.max(0, 1 - dist / 7.5);
    },
    3.1
  );
}

export function getBio008Texture(): THREE.CanvasTexture {
  return makeTexture('scp008', 128, (ctx, s) => {
    ctx.fillStyle = '#485232';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(74, 222, 128, 0.42)' : 'rgba(55, 25, 22, 0.48)';
      ctx.beginPath();
      ctx.arc(Math.random() * s, Math.random() * s, 2 + Math.random() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function getAcidPoolTexture(): THREE.CanvasTexture {
  return makeTexture('acid_pool', 128, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 6, s / 2, s / 2, s / 2);
    g.addColorStop(0, '#bef264');
    g.addColorStop(0.55, '#65a30d');
    g.addColorStop(1, '#365314');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 36; i++) {
      ctx.strokeStyle = 'rgba(236, 252, 203, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(Math.random() * s, Math.random() * s, 3 + Math.random() * 8, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
}

export function getFloorTileTexture(colorHex: number, rx: number, ry: number): THREE.CanvasTexture {
  const hex = '#' + colorHex.toString(16).padStart(6, '0');
  const key = `floor_${hex}_${rx.toFixed(1)}_${ry.toFixed(1)}`;
  return makeTexture(
    key,
    128,
    (ctx, s) => {
      ctx.fillStyle = hex;
      ctx.fillRect(0, 0, s, s);
      // Subtle industrial panel bevels
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(0, 0, s / 2, s / 2);
      ctx.fillRect(s / 2, s / 2, s / 2, s / 2);
      ctx.strokeStyle = 'rgba(0,0,0,0.38)';
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, s - 3, s - 3);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(s / 2, 0);
      ctx.lineTo(s / 2, s);
      ctx.moveTo(0, s / 2);
      ctx.lineTo(s, s / 2);
      ctx.stroke();
      for (let i = 0; i < 140; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.03)';
        ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
      }
    },
    { repeat: [rx, ry] }
  );
}

export function getFacilityWallTexture(): THREE.CanvasTexture {
  return makeTexture(
    'wall_panel',
    256,
    (ctx, s) => {
      ctx.fillStyle = '#8b9490';
      ctx.fillRect(0, 0, s, s);
      // Upper concrete micro-grain & subtle ambient vertical gradient
      const g = ctx.createLinearGradient(0, 0, 0, s * 0.72);
      g.addColorStop(0, '#96a09c');
      g.addColorStop(1, '#7d8682');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s * 0.72);
      for (let i = 0; i < 650; i++) {
        const v = 122 + (Math.random() * 32) | 0;
        ctx.fillStyle = `rgba(${v},${v + 4},${v + 2},0.38)`;
        ctx.fillRect(Math.random() * s, Math.random() * (s * 0.7), 3, 3);
      }
      // Dark industrial dado rail
      ctx.fillStyle = '#363d3b';
      ctx.fillRect(0, s * 0.72, s, s * 0.28);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, s * 0.94, s, s * 0.06);
      // Hazard stripe trim
      ctx.fillStyle = '#d4a12a';
      ctx.fillRect(0, s * 0.69, s, s * 0.045);
      ctx.fillStyle = '#1d2120';
      for (let x = -s; x < s * 2; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, s * 0.69);
        ctx.lineTo(x + 14, s * 0.69);
        ctx.lineTo(x + 7, s * 0.735);
        ctx.lineTo(x - 7, s * 0.735);
        ctx.closePath();
        ctx.fill();
      }
      // Corner rivets & panel seam
      ctx.fillStyle = '#535b59';
      for (const rx of [16, s - 16]) {
        for (const ry of [24, s * 0.63]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.32)';
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, s - 3, s - 3);
    },
    { repeat: [2, 1] }
  );
}

// Material factory helpers (cached by signature unless transparent/fading or explicitly uncached)
export function pbrMat(
  color: number,
  opts?: {
    roughness?: number;
    metalness?: number;
    map?: THREE.Texture;
    normalMap?: THREE.Texture;
    normalScale?: number;
    envMapIntensity?: number;
    emissive?: number;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
    flatShading?: boolean;
    unique?: boolean;
  }
): THREE.MeshStandardMaterial {
  const roughness = opts?.roughness ?? 0.55;
  const metalness = opts?.metalness ?? 0.1;
  const emissive = opts?.emissive ?? 0x000000;
  const emissiveIntensity = opts?.emissiveIntensity ?? 1;
  const transparent = opts?.transparent ?? false;
  const opacity = opts?.opacity ?? 1;
  const side = opts?.side ?? THREE.FrontSide;
  const flatShading = opts?.flatShading ?? false;
  const envMapIntensity = opts?.envMapIntensity ?? 1;

  const canCache = !opts?.unique && !transparent && !opts?.map && !opts?.normalMap;
  const key = canCache
    ? `${color}_${roughness}_${metalness}_${emissive}_${emissiveIntensity}_${side}_${flatShading ? 1 : 0}_${envMapIntensity}`
    : '';
  if (canCache) {
    const cached = materialCache.get(key);
    if (cached) return cached;
  }

  const ns = opts?.normalScale ?? 0.7;
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    map: opts?.map,
    normalMap: opts?.normalMap,
    normalScale: opts?.normalMap ? new THREE.Vector2(ns, ns) : undefined,
    envMapIntensity,
    emissive,
    emissiveIntensity,
    transparent,
    opacity,
    side,
    flatShading,
  });

  if (canCache) {
    materialCache.set(key, mat);
  }
  return mat;
}

export function glassMat(
  color: number,
  _isSoftwareGl: boolean,
  opts?: { opacity?: number; emissive?: number; emissiveIntensity?: number; roughness?: number }
): THREE.MeshPhysicalMaterial {
  const opacity = opts?.opacity ?? 0.52;
  const emissive = opts?.emissive ?? 0x000000;
  const emissiveIntensity = opts?.emissiveIntensity ?? 0.45;
  const roughness = opts?.roughness ?? 0.08;
  const key = `${color}_${opacity}_${emissive}_${emissiveIntensity}_${roughness}`;
  const cached = glassCache.get(key);
  if (cached) return cached;

  // Avoid Three.js transmission render-target pass (huge FPS killer) while keeping crisp reflective glass
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.18,
    roughness,
    transparent: true,
    opacity,
    depthWrite: false,
    reflectivity: 0.9,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
    emissive,
    emissiveIntensity,
  });
  glassCache.set(key, mat);
  return mat;
}
