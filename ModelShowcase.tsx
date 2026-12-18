import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ChevronDown, ChevronUp, RotateCcw, ArrowLeft } from 'lucide-react';
import { ROLES, RoleId, WEAPONS, WeaponId, ROLE_DEFAULT_WEAPON } from '../game/data';
import {
  animateViewmodelWeaponParts,
  createCharacterAnimState,
  updateCharacterRigAnimation,
} from '../game/animations';
import { EMOTE_LIST, type EmoteId } from '../game/emotions';
import {
  createConfiguredRenderer,
  detectSoftwareGl,
  getLightBeamTexture,
  pbrMat,
  setMaxAnisotropy,
  setupStudioEnvironment,
} from '../game/materials';
import { CharacterParts, buildCharacterModel } from '../game/models/characters';
import { buildWeaponModel } from '../game/models/weapons';
import {
  CHARACTER_SKINS,
  CHARM_DECOR_LABELS,
  getLaserColorHex,
  hasWeaponTacLight,
  MUZZLE_DECOR_LABELS,
  OPTIC_DECOR_LABELS,
  TACTICAL_DECOR_LABELS,
  WEAPON_PATTERNS,
  type CharacterSkinId,
  type PlayerCosmetics,
  type WeaponCharmDecorId,
  type WeaponMuzzleDecorId,
  type WeaponOpticDecorId,
  type WeaponPatternId,
  type WeaponTacticalDecorId,
} from '../game/cosmetics';

interface ModelShowcaseProps {
  cosmetics: PlayerCosmetics;
  onUpdateCosmetics: (next: PlayerCosmetics) => void;
  onBack: () => void;
  onPlayRole: (roleId: RoleId) => void;
}

type ShowcaseTab = 'characters' | 'weapons';
type CharAnimMode = 'idle' | 'walk' | 'sprint' | 'crouch' | 'combat';

export function ModelShowcase({
  cosmetics,
  onUpdateCosmetics,
  onBack,
  onPlayRole,
}: ModelShowcaseProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<ShowcaseTab>('characters');
  const [selectedRole, setSelectedRole] = useState<RoleId>('mtf');
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>('rifle');
  const [animMode, setAnimMode] = useState<CharAnimMode>('idle');
  const [selectedEmote, setSelectedEmote] = useState<EmoteId | null>(null);
  const [autoSpin, setAutoSpin] = useState(true);
  const [previewLaserOn, setPreviewLaserOn] = useState(true);
  const [previewLightOn, setPreviewLightOn] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const stateRef = useRef({
    tab,
    selectedRole,
    selectedWeapon,
    animMode,
    selectedEmote,
    autoSpin,
    previewLaserOn,
    previewLightOn,
    cosmetics,
  });
  stateRef.current = {
    tab,
    selectedRole,
    selectedWeapon,
    animMode,
    selectedEmote,
    autoSpin,
    previewLaserOn,
    previewLightOn,
    cosmetics,
  };

  const rebuildSubjectRef = useRef<(() => void) | null>(null);
  const resetCameraRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const canvas = document.createElement('canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.appendChild(canvas);

    const isSoftwareGl = detectSoftwareGl();
    const renderer = createConfiguredRenderer(canvas, isSoftwareGl);
    setMaxAnisotropy(renderer);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d1015);
    scene.fog = new THREE.Fog(0x0d1015, 9, 28);

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      60
    );
    camera.position.set(2.3, 1.8, 3.2);

    const envTex = setupStudioEnvironment(renderer, scene);

    // 3-Point Studio Lighting Rig
    const hemi = new THREE.HemisphereLight(0xcbe0f5, 0x22262c, 0.7);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff2e0, 1.5);
    keyLight.position.set(4, 6, 4);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 18;
      const d = 3;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x4ea8de, 0.9);
    rimLight.position.set(-4, 4, -4);
    scene.add(rimLight);

    // Pedestal & Grounding
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.5, 0.14, 48),
      pbrMat(0x191d24, { roughness: 0.45, metalness: 0.55 })
    );
    pedestal.position.y = -0.07;
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.33, 1.37, 48),
      pbrMat(0xdc2626, { emissive: 0xdc2626, emissiveIntensity: 0.9, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.003;
    scene.add(ring);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(14, 48),
      pbrMat(0x0f1218, { roughness: 0.85, metalness: 0.1 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.14;
    floor.receiveShadow = true;
    scene.add(floor);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.65;
    controls.maxDistance = 6.5;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.set(0, 1.0, 0);

    const subjectPivot = new THREE.Group();
    scene.add(subjectPivot);

    let currentParts: CharacterParts | null = null;
    let currentWeaponObj: THREE.Group | null = null;
    let currentAnimState = createCharacterAnimState();

    // Weapon-mounted interactive tactical light preview (SpotLight + additive beam cone)
    const tacSpotLight = new THREE.SpotLight(0xeef7ff, 0, 14, Math.PI / 6.2, 0.44, 1.25);
    const tacSpotTarget = new THREE.Object3D();
    const tacBeamGeo = new THREE.ConeGeometry(0.9, 3.6, 16, 1, true);
    tacBeamGeo.translate(0, -1.8, 0);
    tacBeamGeo.rotateX(Math.PI / 2);
    const tacBeamMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      map: getLightBeamTexture(),
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const tacBeamCone = new THREE.Mesh(tacBeamGeo, tacBeamMat);
    tacBeamCone.visible = false;

    const rebuildSubject = () => {
      while (subjectPivot.children.length > 0) {
        subjectPivot.remove(subjectPivot.children[0]);
      }
      currentParts = null;
      currentWeaponObj = null;
      currentAnimState = createCharacterAnimState();
      subjectPivot.rotation.set(0, 0, 0);
      tacSpotLight.intensity = 0;
      tacBeamCone.visible = false;

      const {
        tab: curTab,
        selectedRole: rId,
        selectedWeapon: wId,
        cosmetics: curCosmetics,
      } = stateRef.current;

      if (curTab === 'characters') {
        const wDef = ROLE_DEFAULT_WEAPON[rId] ?? null;
        const built = buildCharacterModel(rId, {
          weaponId: wDef,
          isSoftwareGl,
          seed: 0.42,
          skin: curCosmetics.characterSkin,
          weaponPattern: curCosmetics.weaponPattern,
          weaponDecor: curCosmetics.weaponDecor,
        });
        subjectPivot.add(built.root);
        currentParts = built.parts;
        controls.target.set(
          0,
          rId === 's939' || rId === 's023' ? 0.65 : rId === 's682' ? 0.72 : 1.05,
          0
        );
      } else {
        const weapon = buildWeaponModel(wId, isSoftwareGl, {
          pattern: curCosmetics.weaponPattern,
          decor: curCosmetics.weaponDecor,
          showLaserBeam: true,
        });
        weapon.scale.setScalar(2.2);
        weapon.rotation.y = Math.PI / 2;
        // Center weapon vertically above pedestal
        const box = new THREE.Box3().setFromObject(weapon);
        const center = new THREE.Vector3();
        box.getCenter(center);
        weapon.position.sub(center);
        weapon.position.y += 0.9;

        const tacOrigin = (weapon.userData.tacLightOriginLocal as THREE.Vector3 | undefined) ?? new THREE.Vector3(0.04, 0.01, -0.4);
        tacSpotLight.position.copy(tacOrigin);
        tacSpotTarget.position.set(tacOrigin.x, tacOrigin.y - 0.14, tacOrigin.z - 4.5);
        tacBeamCone.position.copy(tacOrigin);
        tacSpotLight.target = tacSpotTarget;
        weapon.add(tacSpotLight, tacSpotTarget, tacBeamCone);

        subjectPivot.add(weapon);
        currentWeaponObj = weapon;
        controls.target.set(0, 0.9, 0);
      }
      controls.update();
    };

    const resetCamera = () => {
      const isWeapon = stateRef.current.tab === 'weapons';
      camera.position.set(isWeapon ? 1.5 : 2.2, isWeapon ? 1.2 : 1.65, isWeapon ? 1.8 : 3.0);
      controls.target.set(0, isWeapon ? 0.9 : 1.02, 0);
      controls.update();
    };

    rebuildSubjectRef.current = rebuildSubject;
    resetCameraRef.current = resetCamera;
    rebuildSubject();
    resetCamera();

    const onResize = () => {
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', onResize);
    onResize();

    let disposed = false;
    let frameId = 0;
    const clock = new THREE.Clock();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta() || 0.016);
      const t = clock.elapsedTime;

      if (stateRef.current.autoSpin) {
        subjectPivot.rotation.y += dt * 0.45;
      }

      if (stateRef.current.tab === 'characters' && currentParts) {
        const mode = stateRef.current.animMode;
        const roleId = stateRef.current.selectedRole;
        const isArmed = !!ROLE_DEFAULT_WEAPON[roleId];
        const combatPulse = mode === 'combat' ? Math.max(0, Math.sin(t * 5.2)) : 0;

        updateCharacterRigAnimation(
          currentParts,
          currentAnimState,
          {
            roleId,
            moveSpeedNorm:
              mode === 'sprint'
                ? 1.1
                : mode === 'walk'
                  ? 0.62
                  : mode === 'combat' && roleId === 's096'
                    ? 1.05
                    : mode === 'crouch'
                      ? 0.25
                      : 0,
            sprinting: mode === 'sprint',
            crouching: mode === 'crouch',
            hasWeapon: isArmed,
            attackTimer: combatPulse > 0.45 ? 0.22 : 0,
            buffActive: mode === 'combat' && roleId === 's096',
            emote: stateRef.current.selectedEmote,
            emotion: stateRef.current.selectedEmote === 'panic' ? 'panic' : 'calm',
            time: t,
            seed: 0.42,
          },
          dt
        );
      } else if (stateRef.current.tab === 'weapons' && currentWeaponObj) {
        const reloadCycle = (t * 0.32) % 1;
        animateViewmodelWeaponParts(currentWeaponObj, stateRef.current.selectedWeapon, {
          cooldownNorm: Math.max(0, Math.sin(t * 4.5)),
          recoilNorm: Math.max(0, Math.sin(t * 4.5)) * 0.65,
          reloadProgress: reloadCycle > 0.55 ? (reloadCycle - 0.55) / 0.45 : 0,
          firingActive: true,
          bob: t * 4,
          moveSpeedNorm: 0.45,
          swayX: 0,
          time: t,
        });

        const curTac = stateRef.current.cosmetics.weaponDecor.tactical;
        const laserActive = getLaserColorHex(curTac) !== null && stateRef.current.previewLaserOn;
        const lightActive = hasWeaponTacLight(curTac) && stateRef.current.previewLightOn;

        const beamObj = currentWeaponObj.userData.laserBeam as THREE.Object3D | undefined;
        if (beamObj) beamObj.visible = laserActive;
        const emitMat = currentWeaponObj.userData.laserEmitterMat as THREE.MeshStandardMaterial | undefined;
        if (emitMat) emitMat.emissiveIntensity = laserActive ? 3.2 : 0.05;
        const statMat = currentWeaponObj.userData.laserStatusMat as THREE.MeshStandardMaterial | undefined;
        if (statMat) statMat.emissiveIntensity = laserActive ? 1.8 : 0.05;
        const lensMat = currentWeaponObj.userData.tacLightLensMat as THREE.MeshStandardMaterial | undefined;
        if (lensMat) lensMat.emissiveIntensity = lightActive ? 3.5 : 0.06;

        tacSpotLight.intensity = lightActive ? 8.5 : 0;
        tacBeamCone.visible = lightActive;
        keyLight.intensity = lightActive ? 0.72 : 1.5;
        hemi.intensity = lightActive ? 0.42 : 0.7;
      } else {
        keyLight.intensity = 1.5;
        hemi.intensity = 0.7;
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) frameId = window.setTimeout(tick, 16);
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      envTex.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) container.removeChild(canvas);
    };
  }, []);

  useEffect(() => {
    rebuildSubjectRef.current?.();
  }, [tab, selectedRole, selectedWeapon, cosmetics]);

  const roleDef = ROLES[selectedRole];
  const weaponDef = WEAPONS[selectedWeapon];
  const skinDef = CHARACTER_SKINS[cosmetics.characterSkin];
  const patternDef = WEAPON_PATTERNS[cosmetics.weaponPattern];

  return (
    <div className="relative w-full h-full bg-[#0d1015] overflow-hidden select-none">
      {/* Unobstructed 3D Viewport */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top-Left Minimal Info Overlay */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-start justify-between gap-4 z-10">
        <div className="pointer-events-auto bg-[#0c0e13]/92 border border-white/10 rounded-xl px-4 py-3 max-w-md shadow-2xl">
          <div className="flex items-center gap-3 mb-1.5">
            <button
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Ana Menü
            </button>
            <span className="text-xs text-zinc-400">3B Model Atölyesi</span>
          </div>

          {tab === 'characters' ? (
            <>
              <h2 className="font-display text-xl font-bold tracking-wide text-white">
                {roleDef.n}
              </h2>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">{roleDef.lore}</p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2.5 text-xs text-zinc-300 font-mono-tabular">
                <span>Can: {roleDef.hp}</span>
                <span aria-hidden="true">·</span>
                <span>Hız: {roleDef.sp}</span>
                <span aria-hidden="true">·</span>
                <span>{roleDef.teamLabel}</span>
              </div>
              <div className="mt-1.5 text-[11px] text-amber-300">
                Aktif Skin: <span className="font-semibold text-white">{skinDef.name}</span>
              </div>
            </>
          ) : (
            <>
              <h2 className="font-display text-xl font-bold tracking-wide text-white">
                {weaponDef.n}
              </h2>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">{weaponDef.desc}</p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2.5 text-xs text-zinc-300 font-mono-tabular">
                <span>Hasar: {weaponDef.dmg}{weaponDef.pel ? `×${weaponDef.pel}` : ''}</span>
                <span aria-hidden="true">·</span>
                <span>Şarjör: {weaponDef.mag}</span>
                <span aria-hidden="true">·</span>
                <span>{weaponDef.caliber}</span>
              </div>
              <div className="mt-1.5 text-[11px] text-sky-300">
                Desen: <span className="font-semibold text-white">{patternDef.name}</span>
              </div>
            </>
          )}
        </div>

        {/* Top-Right Quick Action */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          {tab === 'characters' && (
            <button
              onClick={() => onPlayRole(selectedRole)}
              className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-lg"
            >
              Bu Rol ile Oyna
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
      <div
        className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(940px,95vw)] transition-transform duration-200 ${
          dockCollapsed ? 'translate-y-[calc(100%-34px)]' : 'translate-y-0'
        }`}
      >
        <div className="flex justify-center mb-1">
          <button
            onClick={() => setDockCollapsed((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#12151c]/95 border border-white/15 rounded-t-lg text-[11px] font-medium text-zinc-300 hover:text-white cursor-pointer"
          >
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {dockCollapsed ? 'Kontrolleri Göster' : 'Kontrolleri Gizle'}
          </button>
        </div>

        <div className="bg-[#0e1117]/95 border border-white/12 rounded-xl p-3 shadow-2xl">
          {/* Toolbar Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-white/10">
            <div className="flex items-center gap-1 p-1 bg-black/40 rounded-lg">
              <button
                onClick={() => setTab('characters')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'characters' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Karakter Modelleri ({Object.keys(ROLES).length})
              </button>
              <button
                onClick={() => setTab('weapons')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'weapons' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Silah &amp; Desenler ({Object.keys(WEAPONS).length})
              </button>
            </div>

            <div className="flex items-center gap-2">
              {tab === 'characters' && (
                <div className="flex items-center gap-1 p-1 bg-black/40 rounded-lg">
                  {(
                    [
                      ['idle', 'Duruş'],
                      ['walk', 'Yürüyüş'],
                      ['sprint', 'Koşu'],
                      ['crouch', 'Eğilme'],
                      ['combat', 'Saldırı'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => {
                        setAnimMode(id);
                        setSelectedEmote(null);
                      }}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        animMode === id && !selectedEmote ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              {tab === 'weapons' && (
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setPreviewLaserOn((v) => !v)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      previewLaserOn
                        ? 'bg-red-500/20 border-red-400 text-red-200'
                        : 'bg-black/30 border-white/10 text-zinc-400 hover:text-white'
                    }`}
                  >
                    Lazer: {previewLaserOn ? 'Açık' : 'Kapalı'}
                  </button>
                  <button
                    onClick={() => setPreviewLightOn((v) => !v)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      previewLightOn
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-black/30 border-white/10 text-zinc-400 hover:text-white'
                    }`}
                  >
                    Silah Işığı: {previewLightOn ? 'Açık' : 'Kapalı'}
                  </button>
                </div>
              )}

              <button
                onClick={() => setAutoSpin((v) => !v)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  autoSpin
                    ? 'bg-white/12 border-white/25 text-white'
                    : 'bg-black/30 border-white/10 text-zinc-400 hover:text-white'
                }`}
              >
                Döndür: {autoSpin ? 'Açık' : 'Kapalı'}
              </button>

              <button
                onClick={() => resetCameraRef.current?.()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-black/30 border border-white/10 text-zinc-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Kamerayı Sıfırla"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Sıfırla
              </button>
            </div>
          </div>

          {tab === 'characters' && !selectedRole.startsWith('s') && (
            <div className="flex flex-wrap items-center gap-1 pb-2.5 mb-2.5 border-b border-white/10">
              <span className="text-[11px] font-semibold text-zinc-400 mr-1.5">İfade Önizleme:</span>
              {EMOTE_LIST.map((em) => (
                <button
                  key={em.id}
                  onClick={() => setSelectedEmote((prev) => (prev === em.id ? null : em.id))}
                  className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedEmote === em.id
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-black/30 border-white/10 text-zinc-300 hover:text-white hover:border-white/25'
                  }`}
                >
                  {em.icon} {em.shortLabel}
                </button>
              ))}
            </div>
          )}

          {/* Model Selection Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5">
            {tab === 'characters'
              ? (Object.keys(ROLES) as RoleId[]).map((rId) => {
                  const r = ROLES[rId];
                  const active = selectedRole === rId;
                  return (
                    <button
                      key={rId}
                      onClick={() => setSelectedRole(rId)}
                      className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-red-600/25 border-red-500 text-white'
                          : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                      }`}
                    >
                      {r.n}
                    </button>
                  );
                })
              : (Object.keys(WEAPONS) as WeaponId[]).map((wId) => {
                  const w = WEAPONS[wId];
                  const active = selectedWeapon === wId;
                  return (
                    <button
                      key={wId}
                      onClick={() => setSelectedWeapon(wId)}
                      className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-red-600/25 border-red-500 text-white'
                          : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                      }`}
                    >
                      {w.n}
                    </button>
                  );
                })}
          </div>

          {/* Cosmetics Customization Strip */}
          {tab === 'characters' ? (
            <div className="pt-2 mt-1.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                <span className="text-[11px] font-semibold text-zinc-400 shrink-0">
                  Karakter Skini:
                </span>
                {(Object.keys(CHARACTER_SKINS) as CharacterSkinId[]).map((skinId) => {
                  const sk = CHARACTER_SKINS[skinId];
                  const active = cosmetics.characterSkin === skinId;
                  return (
                    <button
                      key={skinId}
                      onClick={() =>
                        onUpdateCosmetics({ ...cosmetics, characterSkin: skinId })
                      }
                      title={sk.name}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 text-white'
                          : 'bg-black/35 border-white/10 text-zinc-300 hover:border-white/30'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                        style={{ backgroundColor: sk.swatch }}
                      />
                      <span>{sk.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="pt-2 mt-1.5 border-t border-white/10 space-y-2">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <span className="text-[11px] font-semibold text-zinc-400 shrink-0 mr-1">
                  Silah Deseni:
                </span>
                {(Object.keys(WEAPON_PATTERNS) as WeaponPatternId[]).map((patId) => {
                  const pat = WEAPON_PATTERNS[patId];
                  const active = cosmetics.weaponPattern === patId;
                  return (
                    <button
                      key={patId}
                      onClick={() =>
                        onUpdateCosmetics({ ...cosmetics, weaponPattern: patId })
                      }
                      title={pat.name}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-sky-500/20 border-sky-400 text-white'
                          : 'bg-black/35 border-white/10 text-zinc-300 hover:border-white/30'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                        style={{ backgroundColor: pat.swatch }}
                      />
                      <span>{pat.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                <label className="flex items-center justify-between gap-2 bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-zinc-300">
                  <span className="text-zinc-400 shrink-0">Namlu</span>
                  <select
                    value={cosmetics.weaponDecor.muzzle}
                    onChange={(e) =>
                      onUpdateCosmetics({
                        ...cosmetics,
                        weaponDecor: {
                          ...cosmetics.weaponDecor,
                          muzzle: e.target.value as WeaponMuzzleDecorId,
                        },
                      })
                    }
                    className="bg-transparent text-white font-medium focus:outline-none text-right cursor-pointer"
                  >
                    {(Object.keys(MUZZLE_DECOR_LABELS) as WeaponMuzzleDecorId[]).map((id) => (
                      <option key={id} value={id} className="bg-[#0e1117] text-white">
                        {MUZZLE_DECOR_LABELS[id]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center justify-between gap-2 bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-zinc-300">
                  <span className="text-zinc-400 shrink-0">Lazer / Işık</span>
                  <select
                    value={cosmetics.weaponDecor.tactical}
                    onChange={(e) =>
                      onUpdateCosmetics({
                        ...cosmetics,
                        weaponDecor: {
                          ...cosmetics.weaponDecor,
                          tactical: e.target.value as WeaponTacticalDecorId,
                        },
                      })
                    }
                    className="bg-transparent text-white font-medium focus:outline-none text-right cursor-pointer"
                  >
                    {(Object.keys(TACTICAL_DECOR_LABELS) as WeaponTacticalDecorId[]).map((id) => (
                      <option key={id} value={id} className="bg-[#0e1117] text-white">
                        {TACTICAL_DECOR_LABELS[id]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center justify-between gap-2 bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-zinc-300">
                  <span className="text-zinc-400 shrink-0">Üst Nişangâh</span>
                  <select
                    value={cosmetics.weaponDecor.optic}
                    onChange={(e) =>
                      onUpdateCosmetics({
                        ...cosmetics,
                        weaponDecor: {
                          ...cosmetics.weaponDecor,
                          optic: e.target.value as WeaponOpticDecorId,
                        },
                      })
                    }
                    className="bg-transparent text-white font-medium focus:outline-none text-right cursor-pointer"
                  >
                    {(Object.keys(OPTIC_DECOR_LABELS) as WeaponOpticDecorId[]).map((id) => (
                      <option key={id} value={id} className="bg-[#0e1117] text-white">
                        {OPTIC_DECOR_LABELS[id]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center justify-between gap-2 bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-zinc-300">
                  <span className="text-zinc-400 shrink-0">Süs / Tılsım</span>
                  <select
                    value={cosmetics.weaponDecor.charm}
                    onChange={(e) =>
                      onUpdateCosmetics({
                        ...cosmetics,
                        weaponDecor: {
                          ...cosmetics.weaponDecor,
                          charm: e.target.value as WeaponCharmDecorId,
                        },
                      })
                    }
                    className="bg-transparent text-white font-medium focus:outline-none text-right cursor-pointer"
                  >
                    {(Object.keys(CHARM_DECOR_LABELS) as WeaponCharmDecorId[]).map((id) => (
                      <option key={id} value={id} className="bg-[#0e1117] text-white">
                        {CHARM_DECOR_LABELS[id]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
