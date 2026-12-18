import * as THREE from 'three';
import { RoleId, WeaponId } from './data';
import type { EmoteId, EmotionState } from './emotions';
import type { CharacterParts } from './models/characters';

export interface CharacterAnimState {
  phase: number;
  speedBlend: number;
  sprintBlend: number;
  crouchBlend: number;
  aimBlend: number;
  engageBlend: number;
  attackBlend: number;
  reloadBlend: number;
  enrageBlend: number;
  submergeBlend: number;
  emoteBlend: number;
  activeEmote: EmoteId | null;
  emoteTimer: number;
  initialized: boolean;
}

export function createCharacterAnimState(): CharacterAnimState {
  return {
    phase: 0,
    speedBlend: 0,
    sprintBlend: 0,
    crouchBlend: 0,
    aimBlend: 0,
    engageBlend: 0,
    attackBlend: 0,
    reloadBlend: 0,
    enrageBlend: 0,
    submergeBlend: 0,
    emoteBlend: 0,
    activeEmote: null,
    emoteTimer: 0,
    initialized: false,
  };
}

export interface CharacterAnimInput {
  roleId: RoleId;
  moveSpeedNorm: number; // 0 = idle, ~0.6 = walk, 1+ = sprint
  sprinting?: boolean;
  crouching?: boolean;
  hasWeapon: boolean;
  isEngaging?: boolean; // actively aiming / firing at target
  attackTimer: number; // > 0 right after shot/melee
  reloading?: boolean;
  reloadProgress?: number; // 0..1 while reloading
  buffActive?: boolean;
  dashTimer?: number;
  emote?: EmoteId | null;
  emotion?: EmotionState;
  time: number;
  seed: number;
}

function damp(cur: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.damp(cur, target, lambda, dt);
}

/**
 * Animates a 3rd-person character / SCP rig with smooth exponential damping,
 * phase-shifted knee/hip gait, pelvic twist, sprint low-ready weapon carriage,
 * crouching kinematics, and SCP-specific signatures.
 */
export function updateCharacterRigAnimation(
  parts: CharacterParts,
  anim: CharacterAnimState,
  input: CharacterAnimInput,
  dt: number
): void {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  const { roleId, time, seed } = input;
  const spTarget = Math.min(1.35, Math.max(0, input.moveSpeedNorm));
  const sprintTarget = input.sprinting || spTarget > 0.85 ? Math.min(1, Math.max(0, (spTarget - 0.55) * 2.2)) : 0;
  const crouchTarget =
    input.crouching &&
    !['s173', 's939', 's096', 's106', 's682', 's023', 's035', 's008', 's055'].includes(roleId)
      ? 1
      : 0;
  const attackTarget = input.attackTimer > 0 ? Math.min(1, input.attackTimer / (input.hasWeapon ? 0.14 : 0.35)) : 0;
  const engageTarget = input.hasWeapon && (input.isEngaging || input.attackTimer > 0) && !input.reloading ? 1 : 0;
  const reloadTarget = input.reloading ? 1 : 0;
  const enragedTarget = roleId === 's096' && (input.buffActive || input.attackTimer > 0 || (input.dashTimer ?? 0) > 0 || spTarget >= 0.72) ? 1 : 0;
  const submergeTarget = roleId === 's106' && (input.dashTimer ?? 0) > 0 ? 1 : 0;

  if (!anim.initialized) {
    anim.speedBlend = spTarget;
    anim.sprintBlend = sprintTarget;
    anim.crouchBlend = crouchTarget;
    anim.aimBlend = input.hasWeapon ? 1 : 0;
    anim.engageBlend = engageTarget;
    anim.attackBlend = attackTarget;
    anim.reloadBlend = reloadTarget;
    anim.enrageBlend = enragedTarget;
    anim.submergeBlend = submergeTarget;
    anim.initialized = true;
  } else {
    anim.speedBlend = damp(anim.speedBlend, spTarget, 11, safeDt);
    anim.sprintBlend = damp(anim.sprintBlend, sprintTarget, 9, safeDt);
    anim.crouchBlend = damp(anim.crouchBlend, crouchTarget, 12, safeDt);
    anim.aimBlend = damp(anim.aimBlend, input.hasWeapon ? 1 : 0, 12, safeDt);
    anim.engageBlend = damp(anim.engageBlend, engageTarget, 15, safeDt);
    anim.attackBlend = damp(anim.attackBlend, attackTarget, input.attackTimer > 0 ? 34 : 16, safeDt);
    anim.reloadBlend = damp(anim.reloadBlend, reloadTarget, 12, safeDt);
    anim.enrageBlend = damp(anim.enrageBlend, enragedTarget, 8, safeDt);
    anim.submergeBlend = damp(anim.submergeBlend, submergeTarget, 12, safeDt);
  }

  const nextEmote = input.emote ?? null;
  if (nextEmote !== anim.activeEmote) {
    if (nextEmote) {
      anim.activeEmote = nextEmote;
      anim.emoteTimer = 0;
    } else if (anim.emoteBlend < 0.04) {
      anim.activeEmote = null;
    }
  }
  anim.emoteTimer += safeDt;
  anim.emoteBlend = damp(anim.emoteBlend, nextEmote ? 1 : 0, nextEmote ? 11 : 13, safeDt);

  const sp = anim.speedBlend;
  const sprint = anim.sprintBlend;
  const crouch = anim.crouchBlend;
  const eng = anim.engageBlend;
  const atk = anim.attackBlend;
  const strike = input.attackTimer > 0 ? Math.sin(Math.min(1, input.attackTimer / 0.35) * Math.PI) : 0;

  // Advance gait cycle proportionally to blended speed
  const cadence =
    roleId === 's939'
      ? 6.5 + sp * 7.5
      : roleId === 's023'
        ? 7.2 + sp * 8.2
        : roleId === 's682'
          ? 4.8 + sp * 6.5
          : roleId === 's008'
            ? 6.0 + sp * 7.8
            : roleId === 's055'
              ? 6.5 + sp * 8.0
              : roleId === 's096'
                ? 5.5 + sp * 9
                : 4.8 + sp * 6.4;
  if (sp > 0.04) {
    anim.phase += safeDt * cadence;
  }
  const ph = anim.phase;

  // Target transforms (damped at the end for zero snapping)
  let bodyPosY = 0;
  let bodyPosX = 0;
  let bodyRotX = 0;
  let bodyRotY = 0;
  let bodyRotZ = 0;

  let headRotX = 0;
  let headRotY = 0;
  let headRotZ = 0;

  let llRotX = 0;
  let llRotZ = 0;
  let rlRotX = 0;
  let rlRotZ = 0;
  let llKneeX = 0;
  let rlKneeX = 0;

  let laRotX = 0;
  let laRotY = 0;
  let laRotZ = 0;
  let raRotX = 0;
  let raRotY = 0;
  let raRotZ = 0;
  let laElbowX = 0;
  let raElbowX = 0;

  let jawRotX = 0;
  let tailRotY = 0;
  let tailRotX = 0;

  // Weapon mount offsets relative to baseline (0.08, 1.14, 0.24)
  let wpPosX = 0.08;
  let wpPosY = 1.14;
  let wpPosZ = 0.24;
  let wpRotX = 0;
  let wpRotY = Math.PI;
  let wpRotZ = 0;

  if (roleId === 's173') {
    // SCP-173: Eerie twitch-and-freeze statue snaps + neck-snap lunge
    const rawMove = sp > 0.06 ? Math.tanh(Math.sin(ph * 1.9) * 3.4) : 0;
    const tick = rawMove * 0.24 * Math.min(1, sp * 1.4);
    llRotX = tick;
    rlRotX = -tick;
    llKneeX = Math.max(0, tick) * 0.25;
    rlKneeX = Math.max(0, -tick) * 0.25;

    const twitchClock = Math.sin(time * 2.1 + seed * 3.7);
    const snapHead = twitchClock > 0.72 ? 0.34 : twitchClock < -0.78 ? -0.26 : 0.08;
    headRotZ = snapHead;
    headRotX = -0.06 + strike * 0.12;
    headRotY = Math.sin(time * 1.3 + seed) * 0.14;

    bodyRotX = 0.04 + strike * 0.28;
    bodyRotY = sp > 0.08 ? Math.tanh(Math.sin(ph * 3.8) * 3) * 0.06 : 0;
    bodyPosY = Math.abs(tick) * 0.035;

    laRotX = -1.04 - strike * 0.38;
    raRotX = -1.12 - strike * 0.38;
    laRotZ = 0.16 - strike * 0.42;
    raRotZ = -0.16 + strike * 0.42;
    laElbowX = -0.52 - strike * 0.18;
    raElbowX = -0.52 - strike * 0.18;
  } else if (roleId === 's049') {
    // SCP-049: Aristocratic stalking stride, inquisitive bird-like head cocking & surgical reach
    const stride = Math.sin(ph) * Math.min(1, sp) * 0.56;
    llRotX = stride;
    rlRotX = -stride;
    llKneeX = Math.max(0, Math.sin(ph - 0.85)) * 0.52 * Math.min(1, sp);
    rlKneeX = Math.max(0, Math.sin(ph + Math.PI - 0.85)) * 0.52 * Math.min(1, sp);

    bodyRotX = 0.06 + sp * 0.08 + strike * 0.18;
    bodyRotY = Math.cos(ph) * 0.05 * Math.min(1, sp);
    bodyPosY = Math.abs(stride) * 0.025 + Math.sin(time * 2.1 + seed) * 0.008;

    headRotZ = Math.sin(time * 1.65 + seed) * 0.18;
    headRotY = Math.sin(time * 0.9 + seed * 2) * 0.16;
    headRotX = 0.06 + Math.cos(time * 1.4 + seed) * 0.04;

    laRotX = -0.24 + stride * 0.32;
    raRotX = -0.88 + Math.sin(time * 2.2 + seed) * 0.08 - strike * 0.72;
    laRotZ = -0.08;
    raRotZ = 0.08;
    laElbowX = -0.72;
    raElbowX = -0.34 + strike * 0.24;
  } else if (roleId === 's096') {
    // SCP-096: Smoothly blends Docile Weeping -> Enraged Shrieking Windmill Sprint
    const e = anim.enrageBlend;
    const stride = Math.sin(ph) * Math.min(1.15, sp) * (0.58 + e * 0.48);
    llRotX = stride;
    rlRotX = -stride;
    llKneeX = Math.max(0, Math.sin(ph - 0.9)) * (0.48 + e * 0.65) * Math.min(1, sp);
    rlKneeX = Math.max(0, Math.sin(ph + Math.PI - 0.9)) * (0.48 + e * 0.65) * Math.min(1, sp);

    const sob = Math.sin(time * 14 + seed);
    const flail = Math.sin(time * 17 + seed);

    bodyRotX = THREE.MathUtils.lerp(0.24, 0.36 + strike * 0.16, e);
    bodyRotZ = THREE.MathUtils.lerp(sob * 0.02, Math.sin(ph) * 0.09, e);
    bodyPosY =
      THREE.MathUtils.lerp(Math.sin(time * 3.2 + seed) * 0.012, -0.02 + Math.abs(stride) * 0.065, e);

    headRotX = THREE.MathUtils.lerp(0.38, -0.32 + Math.sin(time * 20) * 0.08, e);
    headRotZ = THREE.MathUtils.lerp(sob * 0.07, flail * 0.14, e);
    jawRotX = THREE.MathUtils.lerp(0.14 + Math.abs(sob) * 0.08, 0.78 + Math.abs(flail) * 0.24, e);

    laRotX = THREE.MathUtils.lerp(-1.62 + sob * 0.05, -1.45 + flail * 0.72 - strike * 0.65, e);
    raRotX = THREE.MathUtils.lerp(-1.62 - sob * 0.05, -1.45 - flail * 0.72 - strike * 0.65, e);
    laRotZ = THREE.MathUtils.lerp(-0.18, -0.26, e);
    raRotZ = THREE.MathUtils.lerp(0.18, 0.26, e);
    laElbowX = THREE.MathUtils.lerp(-1.26, -0.25, e);
    raElbowX = THREE.MathUtils.lerp(-1.26, -0.25, e);
  } else if (roleId === 's939') {
    // SCP-939: Quadruped trot -> bounding gallop with spine pitch, sniffing sweep & tail whip
    const trot = Math.sin(ph) * Math.min(1.1, sp) * 0.85;
    const gallop = Math.sin(ph + 0.55) * Math.min(1.1, sp) * 0.95;
    const gBlend = sprint;

    llRotX = THREE.MathUtils.lerp(trot, gallop, gBlend);
    rlRotX = THREE.MathUtils.lerp(-trot, gallop * 0.9, gBlend);
    raRotX = THREE.MathUtils.lerp(trot, -gallop, gBlend);
    laRotX = THREE.MathUtils.lerp(-trot, -gallop * 0.9, gBlend);
    llKneeX = Math.max(0, -llRotX) * 0.62;
    rlKneeX = Math.max(0, -rlRotX) * 0.62;
    laElbowX = -Math.max(0, -laRotX) * 0.48;
    raElbowX = -Math.max(0, -raRotX) * 0.48;

    bodyRotX = Math.cos(ph) * 0.11 * gBlend + strike * 0.24;
    bodyPosY = -0.02 + Math.abs(Math.sin(ph)) * 0.055 * Math.min(1, sp) + Math.sin(time * 3.4 + seed) * 0.015;
    headRotY = Math.sin(time * 2.1 + seed) * 0.28;
    headRotX = -0.08 - strike * 0.2 + Math.sin(time * 3.5 + seed) * 0.04;
    headRotZ = Math.sin(time * 1.4 + seed) * 0.08;
    jawRotX = 0.16 + strike * 0.82 + Math.max(0, Math.sin(time * 3.6 + seed)) * 0.09;
    tailRotY = Math.sin(time * (3.6 + sp * 6.5) + seed) * 0.46;
    tailRotX = 0.12 * Math.cos(ph) * Math.min(1, sp);
  } else if (roleId === 's106') {
    // SCP-106: Heavy asymmetric dragging limp + pocket-dimension submerge
    const limp = Math.sin(ph) * Math.min(1, sp);
    llRotX = limp * 0.82;
    rlRotX = -limp * 0.36;
    llKneeX = Math.max(0, Math.sin(ph - 0.8)) * 0.6 * Math.min(1, sp);
    rlKneeX = 0.38 * Math.min(1, sp); // Dragged stiff leg

    bodyRotX = 0.18 + Math.max(0, limp) * 0.05;
    bodyRotZ = limp * 0.1;
    bodyRotY = limp * 0.08;
    bodyPosY = -anim.submergeBlend * 0.42 + Math.abs(limp) * 0.045 + Math.sin(time * 2.2 + seed) * 0.008;

    headRotX = 0.22;
    headRotZ = -0.18 + Math.sin(time * 6.5 + seed) * 0.06;
    raRotX = -1.16 - strike * 0.68;
    laRotX = -0.46 + Math.sin(time * 2.6 + seed) * 0.12 - strike * 0.35;
    laElbowX = -0.36;
    raElbowX = -0.22;
  } else if (roleId === 's682') {
    // SCP-682: Ponderous heavy armored quadruped stomp, jaw snap & tail sweep
    const stomp = Math.sin(ph) * Math.min(1.05, sp) * 0.72;
    const rageLunge = input.buffActive ? 0.16 : 0;
    llRotX = stomp;
    rlRotX = -stomp;
    raRotX = stomp * 0.92;
    laRotX = -stomp * 0.92;
    llKneeX = Math.max(0, -llRotX) * 0.48;
    rlKneeX = Math.max(0, -rlRotX) * 0.48;
    laElbowX = -Math.max(0, -laRotX) * 0.42;
    raElbowX = -Math.max(0, -raRotX) * 0.42;

    bodyRotX = Math.cos(ph) * 0.06 * Math.min(1, sp) + strike * 0.22;
    bodyRotY = Math.sin(ph) * 0.07 * Math.min(1, sp);
    bodyPosY = Math.abs(stomp) * 0.045 + rageLunge * 0.02;

    headRotY = Math.sin(time * 1.4 + seed) * 0.22;
    headRotX = -0.04 - strike * 0.22 + rageLunge * 0.1;
    jawRotX = 0.18 + strike * 0.88 + Math.max(0, Math.sin(time * 2.5 + seed)) * 0.12 + rageLunge;
    tailRotY = Math.sin(time * (2.6 + sp * 4.5) + seed) * 0.36;
    tailRotX = 0.08 * Math.cos(ph) * Math.min(1, sp);
  } else if (roleId === 's023') {
    // SCP-023: Fast bounding spectral hound gallop & ember bite
    const gallop = Math.sin(ph + 0.45) * Math.min(1.15, sp) * 1.02;
    llRotX = gallop;
    rlRotX = gallop * 0.88;
    raRotX = -gallop;
    laRotX = -gallop * 0.88;
    llKneeX = Math.max(0, -llRotX) * 0.72;
    rlKneeX = Math.max(0, -rlRotX) * 0.72;
    laElbowX = -Math.max(0, -laRotX) * 0.56;
    raElbowX = -Math.max(0, -raRotX) * 0.56;

    bodyRotX = Math.cos(ph) * 0.13 * Math.min(1, sp) + strike * 0.26;
    bodyPosY = Math.abs(Math.sin(ph)) * 0.065 * Math.min(1, sp);
    headRotY = Math.sin(time * 2.4 + seed) * 0.2;
    headRotX = -0.06 - strike * 0.22;
    jawRotX = 0.12 + strike * 0.78 + Math.max(0, Math.sin(time * 4 + seed)) * 0.08;
    tailRotY = Math.sin(time * (4.2 + sp * 7) + seed) * 0.5;
  } else if (roleId === 's035') {
    // SCP-035: Eerie theatrical stalking sway + outstretched reaching tendrils/arms
    const stride = Math.sin(ph) * Math.min(1, sp) * 0.62;
    llRotX = stride;
    rlRotX = -stride;
    llKneeX = Math.max(0, Math.sin(ph - 0.85)) * 0.55 * Math.min(1, sp);
    rlKneeX = Math.max(0, Math.sin(ph + Math.PI - 0.85)) * 0.55 * Math.min(1, sp);

    bodyRotX = 0.08 + sp * 0.08 + strike * 0.2;
    bodyRotZ = Math.sin(time * 1.8 + seed) * 0.06;
    bodyPosY = Math.abs(stride) * 0.03 + Math.sin(time * 2.5 + seed) * 0.01;

    headRotZ = Math.sin(time * 1.4 + seed) * 0.24;
    headRotY = Math.cos(time * 1.1 + seed) * 0.18;
    laRotX = -0.92 + Math.sin(time * 2.8 + seed) * 0.14 - strike * 0.72;
    raRotX = -0.92 - Math.sin(time * 2.8 + seed) * 0.14 - strike * 0.72;
    laRotZ = -0.18;
    raRotZ = 0.18;
    laElbowX = -0.42;
    raElbowX = -0.42;
  } else if (roleId === 's008') {
    // SCP-008: Twitching asymmetric zombie lurch + double-claw swipe
    const lurch = Math.sin(ph) * Math.min(1.1, sp) * 0.78;
    llRotX = lurch;
    rlRotX = -lurch * 0.86;
    llKneeX = Math.max(0, Math.sin(ph - 0.8)) * 0.66 * Math.min(1, sp);
    rlKneeX = Math.max(0, Math.sin(ph + Math.PI - 0.8)) * 0.66 * Math.min(1, sp);

    bodyRotX = 0.2 + Math.sin(ph * 2) * 0.05 + strike * 0.24;
    bodyRotZ = Math.sin(time * 7.5 + seed) * 0.07;
    bodyPosY = Math.abs(lurch) * 0.04;

    headRotZ = -0.22 + Math.sin(time * 9 + seed) * 0.12;
    headRotX = 0.14;
    laRotX = -1.24 + Math.sin(time * 5 + seed) * 0.16 - strike * 0.66;
    raRotX = -1.18 - Math.sin(time * 5 + seed) * 0.16 - strike * 0.72;
    laElbowX = -0.3;
    raElbowX = -0.28;
  } else if (roleId === 's055') {
    // SCP-055: Uncanny floating anti-memetic glide + phase tilt
    const glide = Math.sin(ph) * Math.min(1, sp) * 0.42;
    llRotX = 0.22 + glide * 0.45 + Math.sin(time * 3.1 + seed) * 0.08;
    rlRotX = 0.22 - glide * 0.45 - Math.sin(time * 3.1 + seed) * 0.08;
    llKneeX = 0.18 + Math.cos(time * 3.4 + seed) * 0.14;
    rlKneeX = 0.18 - Math.cos(time * 3.4 + seed) * 0.14;
    bodyPosY = 0.08 + Math.sin(time * 3.4 + seed) * 0.045;
    bodyRotX = 0.1 + sp * 0.12 + strike * 0.22;
    bodyRotY = Math.sin(time * 2.1 + seed) * 0.14;
    headRotZ = Math.sin(time * 4.2 + seed) * 0.2;
    headRotY = Math.cos(time * 3.1 + seed) * 0.25;
    laRotX = -0.68 - strike * 0.82;
    raRotX = -0.68 - strike * 0.82;
    laRotZ = -0.22 - Math.sin(time * 3 + seed) * 0.08;
    raRotZ = 0.22 + Math.sin(time * 3 + seed) * 0.08;
    laElbowX = -0.4;
    raElbowX = -0.4;
  } else {
    // =========================
    // HUMAN PERSONNEL (MTF, Chaos, Guard, Medic, Sci, D-Class)
    // =========================
    const moveMag = Math.min(1.15, sp);
    const hipAmp = THREE.MathUtils.lerp(0.62, 0.92, sprint) * moveMag;
    const strideL = Math.sin(ph) * hipAmp;
    const strideR = Math.sin(ph + Math.PI) * hipAmp;

    // Phase-shifted knee flexion: bends naturally during swing phase & cushions stance
    const swingKneeL = Math.max(0, Math.sin(ph - 0.95)) * (0.85 + sprint * 0.42) * moveMag;
    const swingKneeR = Math.max(0, Math.sin(ph + Math.PI - 0.95)) * (0.85 + sprint * 0.42) * moveMag;

    llRotX = strideL - crouch * 0.82;
    rlRotX = strideR - crouch * 0.82;
    llKneeX = swingKneeL + crouch * 1.42;
    rlKneeX = swingKneeR + crouch * 1.42;
    llRotZ = crouch * 0.06;
    rlRotZ = -crouch * 0.06;

    // Pelvis vertical bounce, crouch drop & hip/shoulder counter-twist
    const strideBounce = Math.abs(Math.sin(ph)) * (0.045 + sprint * 0.03) * moveMag;
    const idleBreath = Math.sin(time * 2.2 + seed * 5) * 0.009;
    bodyPosY = strideBounce + idleBreath - crouch * 0.44;
    bodyPosX = Math.sin(ph) * 0.018 * moveMag;
    bodyRotY = Math.cos(ph) * (0.055 + sprint * 0.035) * moveMag;
    bodyRotZ = Math.sin(ph) * 0.024 * moveMag;

    if (input.hasWeapon) {
      // Tactical weapon stance: Low-Ready patrol -> Shouldered Combat Aim -> Snap Recoil -> Mag-Swap Reload
      const rl = anim.reloadBlend;
      const rlProg = input.reloading ? (input.reloadProgress ?? (0.5 + Math.sin(time * 4) * 0.25)) : 0;
      const magSwapDip = rl * (rlProg > 0.15 && rlProg < 0.7 ? Math.sin(((rlProg - 0.15) / 0.55) * Math.PI) : 0.45);
      const magSlapSnap = rl * (rlProg > 0.55 && rlProg < 0.78 ? Math.sin(((rlProg - 0.55) / 0.23) * Math.PI) : 0);
      const boltPullSnap = rl * (rlProg > 0.78 ? Math.sin(((rlProg - 0.78) / 0.22) * Math.PI) : 0);

      const aimFactor = Math.max(0, 1 - sprint * (0.76 - eng * 0.45) - rl * 0.8);
      const combatAim = Math.max(0, eng * (1 - rl));
      const breathRot = Math.sin(time * 2.2 + seed * 5) * 0.013 * (1 - combatAim * 0.4);

      // Torso squares into recoil when engaging/firing
      bodyRotX = 0.05 + sprint * 0.12 + crouch * 0.15 + combatAim * 0.07 - atk * 0.11 + breathRot;
      bodyRotZ += combatAim * -0.05;
      headRotX = -bodyRotX * 0.55 - combatAim * 0.05 - atk * 0.04;
      headRotY = -bodyRotY * 0.75 + (moveMag < 0.15 && !combatAim ? Math.sin(time * 1.1 + seed) * 0.09 : 0);
      headRotZ = combatAim * 0.08; // Cheek-weld head cant toward optic

      // Left arm: C-clamp forend support while aiming, drops to mag pouch and snaps mag + bolt during reload
      laRotX =
        THREE.MathUtils.lerp(-0.74, -1.12, aimFactor) -
        combatAim * 0.14 -
        atk * 0.16 +
        magSwapDip * 0.72 -
        magSlapSnap * 0.36;
      laRotY = 0.34 + combatAim * 0.08 - magSwapDip * 0.26;
      laRotZ = -0.14 - sprint * 0.12 + magSwapDip * 0.12;
      laElbowX = -0.58 - combatAim * 0.16 - rl * 0.55 - boltPullSnap * 0.24;

      // Right arm: tight shoulder pocket brace & punchy recoil kickback
      raRotX = THREE.MathUtils.lerp(-0.88, -1.24, aimFactor) - combatAim * 0.12 - atk * 0.3 + rl * 0.28;
      raRotY = -0.14 - combatAim * 0.06;
      raRotZ = 0.06;
      raElbowX = -0.52 - combatAim * 0.14 - atk * 0.24;

      // Synchronized 3rd-person weaponMount pose (elevates cleanly into shoulder-aim when firing!)
      const sprintCant = sprint * (1 - Math.max(atk, combatAim * 0.75));
      wpPosX = 0.08 - combatAim * 0.02 - sprintCant * 0.14 - rl * 0.07;
      wpPosY = 1.14 + combatAim * 0.085 - sprintCant * 0.085 + breathRot * 0.35 - rl * 0.07 + magSlapSnap * 0.03;
      wpPosZ = 0.24 - combatAim * 0.025 - atk * 0.078 - sprintCant * 0.03;
      wpRotX = breathRot * 0.65 + atk * 0.29 + sprintCant * 0.28 + rl * 0.32 - magSlapSnap * 0.15;
      wpRotY = Math.PI - sprintCant * 0.52 - rl * 0.45 + (atk * Math.sin(time * 42 + seed) * 0.03);
      wpRotZ = sprintCant * 0.24 + rl * 0.48 + atk * 0.06;
    } else {
      // Unarmed / Prisoner / Scientist: natural arm counter-swing + idle look-around + punch/shove
      bodyRotX = 0.04 + sp * 0.11 + sprint * 0.1 + crouch * 0.18;
      headRotX = -bodyRotX * 0.4;
      headRotY = moveMag < 0.15 ? Math.sin(time * 1.45 + seed * 3) * 0.22 : -bodyRotY * 0.7;

      const armSwing = Math.sin(ph) * (0.65 + sprint * 0.52) * moveMag;
      const idleSway = Math.sin(time * 1.7 + seed) * 0.04;
      laRotX = -armSwing + idleSway - strike * 1.1;
      raRotX = armSwing - idleSway - strike * 1.2;
      laRotZ = -0.08;
      raRotZ = 0.08;
      laElbowX = -0.22 - sprint * 0.72 - moveMag * 0.35 - strike * 0.4;
      raElbowX = -0.22 - sprint * 0.72 - moveMag * 0.35 - strike * 0.4;
    }

    // Dynamic contextual emotion micro-movements (panic shiver, low-HP slump, focused aim)
    const emo = input.emotion ?? 'calm';
    if (emo === 'panic') {
      const shiver = Math.sin(time * 28 + seed * 5) * 0.032;
      bodyRotX += 0.08;
      bodyRotZ += shiver * 0.65;
      headRotY += Math.sin(time * 5.2 + seed) * 0.14;
      headRotX += 0.06 + shiver * 0.4;
      laRotX -= 0.12;
      raRotX -= 0.12;
    } else if (emo === 'injured') {
      const gasp = Math.sin(time * 4.4 + seed) * 0.045;
      bodyRotX += 0.16 + gasp * 0.45;
      bodyRotZ += 0.05;
      headRotX += 0.14;
      bodyPosY -= 0.04;
      if (!input.hasWeapon) {
        laRotX -= 0.55;
        laRotZ += 0.28;
        laElbowX -= 0.95;
      }
    } else if (emo === 'alert') {
      headRotY += Math.sin(time * 2.1 + seed) * 0.18;
      bodyRotX += 0.03;
    } else if (emo === 'focused' && input.hasWeapon) {
      headRotX -= 0.04;
    }

    // Expressive full-body realistic emote choreography (blended cleanly via anim.emoteBlend)
    const eb = anim.emoteBlend;
    const em = anim.activeEmote;
    if (eb > 0.01 && em) {
      const et = anim.emoteTimer;
      // Start target from current pose and lerp by eb
      let tBodyY = bodyPosY;
      let tBodyX = bodyRotX;
      let tBodyRotY = bodyRotY;
      let tBodyZ = bodyRotZ;
      let tHeadX = headRotX;
      let tHeadY = headRotY;
      let tHeadZ = headRotZ;
      let tLaX = laRotX;
      let tLaY = laRotY;
      let tLaZ = laRotZ;
      let tLaE = laElbowX;
      let tRaX = raRotX;
      let tRaY = raRotY;
      let tRaZ = raRotZ;
      let tRaE = raElbowX;
      let tLlX = llRotX;
      let tRlX = rlRotX;
      let tLlK = llKneeX;
      let tRlK = rlKneeX;

      if (em === 'salute') {
        tBodyX = -0.04;
        tHeadX = -0.06;
        tHeadY = 0;
        tRaX = -1.78;
        tRaY = -0.18;
        tRaZ = -0.32;
        tRaE = -1.85;
        tLaX = -0.08;
        tLaZ = -0.05;
        tLaE = -0.1;
      } else if (em === 'wave') {
        const wSwing = Math.sin(et * 8.5);
        tBodyZ = Math.sin(et * 4.25) * 0.045;
        tHeadZ = 0.08;
        tRaX = -2.42;
        tRaY = -0.1;
        tRaZ = -0.52 + wSwing * 0.34;
        tRaE = -0.42 - Math.abs(wSwing) * 0.25;
      } else if (em === 'thumbs_up') {
        tBodyX = -0.02;
        tHeadX = -0.05;
        tHeadZ = -0.06 + Math.sin(et * 5) * 0.03;
        tRaX = -1.18;
        tRaY = 0.22;
        tRaZ = 0.08;
        tRaE = -0.95;
      } else if (em === 'point') {
        tBodyX = 0.08;
        tBodyRotY = -0.16;
        tHeadX = -0.05;
        tHeadY = 0.14;
        tRaX = -1.52 + Math.sin(et * 4) * 0.04;
        tRaY = -0.08;
        tRaZ = 0.06;
        tRaE = -0.08;
      } else if (em === 'halt') {
        tBodyX = -0.03;
        tHeadX = -0.02;
        tLaX = -1.55;
        tLaY = 0.06;
        tLaZ = -0.1;
        tLaE = -0.25;
      } else if (em === 'surrender') {
        const tremor = Math.sin(et * 7.5 + seed) * 0.04;
        tBodyX = -0.04;
        tHeadX = 0.16;
        tHeadY = Math.sin(et * 2.2) * 0.18;
        tLaX = -2.7 + tremor;
        tLaZ = -0.34;
        tLaE = -0.52;
        tRaX = -2.7 - tremor;
        tRaZ = 0.34;
        tRaE = -0.52;
      } else if (em === 'panic') {
        const shake = Math.sin(et * 26 + seed * 3) * 0.065;
        tBodyY = 0.88;
        tBodyX = 0.34;
        tBodyZ = shake;
        tHeadX = 0.38;
        tHeadY = Math.sin(et * 12) * 0.24;
        tLaX = -2.15 + shake;
        tLaZ = 0.35;
        tLaE = -1.65;
        tRaX = -2.15 - shake;
        tRaZ = -0.35;
        tRaE = -1.65;
        tLlX = -0.45;
        tRlX = -0.45;
        tLlK = 0.72;
        tRlK = 0.72;
      } else if (em === 'sit') {
        const slowBreath = Math.sin(et * 2.0) * 0.025;
        tBodyY = 0.62 + slowBreath * 0.3;
        tBodyX = 0.18 + slowBreath;
        tHeadX = 0.12 - slowBreath;
        tLlX = -1.18;
        tRlX = -1.12;
        tLlK = 1.62;
        tRlK = 1.54;
        tLaX = -0.68;
        tRaX = -0.68;
        tLaE = -0.65;
        tRaE = -0.65;
      } else if (em === 'taunt') {
        const pump = Math.sin(et * 10);
        tBodyX = -0.06;
        tBodyRotY = Math.sin(et * 5) * 0.14;
        tHeadX = -0.14;
        tLaX = -1.45;
        tLaZ = 0.42;
        tLaE = -1.45 - Math.abs(pump) * 0.35;
        tRaX = -1.45;
        tRaZ = -0.42;
        tRaE = -1.45 + Math.abs(pump) * 0.35;
      } else if (em === 'inspect_area') {
        const scan = Math.sin(et * 1.9);
        tBodyRotY = scan * 0.34;
        tHeadY = scan * 0.48;
        tHeadX = -0.08 + Math.sin(et * 3.8) * 0.04;
        tRaX = -1.92;
        tRaY = -0.22;
        tRaZ = -0.3;
        tRaE = -1.65;
        tLaX = -0.35;
        tLaE = -0.4;
      } else if (em === 'cower') {
        const brace = Math.sin(et * 5.2 + seed) * 0.03;
        tBodyY = 0.72;
        tBodyX = 0.44 + brace;
        tHeadX = 0.42;
        tHeadY = Math.sin(et * 1.8) * 0.25;
        tLaX = -1.78 + brace;
        tLaZ = 0.48;
        tLaE = -1.85;
        tRaX = -1.78 - brace;
        tRaZ = -0.48;
        tRaE = -1.85;
        tLlX = -0.82;
        tRlX = -0.78;
        tLlK = 1.24;
        tRlK = 1.2;
      } else if (em === 'clap') {
        const c = Math.abs(Math.sin(et * 10.5));
        tBodyX = -0.03;
        tBodyZ = Math.sin(et * 5.25) * 0.035;
        tHeadX = 0.06 - c * 0.06;
        tLaX = -1.25;
        tLaY = 0.38 - c * 0.16;
        tLaZ = 0.24 - c * 0.26;
        tLaE = -0.95;
        tRaX = -1.25;
        tRaY = -0.38 + c * 0.16;
        tRaZ = -0.24 + c * 0.26;
        tRaE = -0.95;
      } else if (em === 'nod') {
        const n = Math.sin(et * 9.0);
        tHeadX = 0.14 + n * 0.22;
        tBodyX = Math.max(0, n) * 0.04;
        tRaX = -0.35;
        tRaE = -0.45;
      } else if (em === 'shake_head') {
        const sh = Math.sin(et * 10.0);
        tHeadY = sh * 0.42;
        tHeadX = 0.06;
        tRaX = -0.95;
        tRaZ = -0.22 + sh * 0.14;
        tRaE = -1.1;
      } else if (em === 'shrug') {
        const lift = Math.min(1, Math.sin(Math.min(Math.PI, et * 1.45)));
        tBodyY = bodyPosY + lift * 0.035;
        tHeadZ = 0.14 * lift;
        tHeadX = -0.04;
        tLaX = -0.58;
        tLaZ = 0.56 * lift;
        tLaE = -0.88;
        tRaX = -0.58;
        tRaZ = -0.56 * lift;
        tRaE = -0.88;
      } else if (em === 'cry') {
        const sob = Math.sin(et * 8.5 + seed) * 0.05;
        tBodyY = 0.66 + Math.abs(sob) * 0.25;
        tBodyX = 0.42 + sob;
        tHeadX = 0.46 + Math.abs(sob) * 0.6;
        tLaX = -1.78 + sob * 0.6;
        tLaZ = 0.22;
        tLaE = -1.72;
        tRaX = -1.78 - sob * 0.6;
        tRaZ = -0.22;
        tRaE = -1.72;
        tLlX = -1.1;
        tRlX = -1.04;
        tLlK = 1.56;
        tRlK = 1.5;
      } else if (em === 'laugh') {
        const ha = Math.sin(et * 15.0);
        tBodyX = -0.18 + ha * 0.08;
        tBodyZ = Math.sin(et * 4.5) * 0.05;
        tHeadX = -0.34 + ha * 0.1;
        tLaX = -0.82 + ha * 0.06;
        tLaZ = 0.25;
        tLaE = -1.25;
        tRaX = -1.1 + ha * 0.08;
        tRaZ = -0.28;
        tRaE = -1.3;
      } else if (em === 'facepalm') {
        const sigh = Math.sin(et * 3.0);
        tBodyX = 0.16;
        tHeadX = 0.34;
        tHeadY = sigh * 0.16;
        tRaX = -1.96;
        tRaY = -0.18;
        tRaZ = -0.12;
        tRaE = -1.85;
        tLaX = -0.18;
        tLaE = -0.25;
      }

      bodyPosY = THREE.MathUtils.lerp(bodyPosY, tBodyY, eb);
      bodyRotX = THREE.MathUtils.lerp(bodyRotX, tBodyX, eb);
      bodyRotY = THREE.MathUtils.lerp(bodyRotY, tBodyRotY, eb);
      bodyRotZ = THREE.MathUtils.lerp(bodyRotZ, tBodyZ, eb);
      headRotX = THREE.MathUtils.lerp(headRotX, tHeadX, eb);
      headRotY = THREE.MathUtils.lerp(headRotY, tHeadY, eb);
      headRotZ = THREE.MathUtils.lerp(headRotZ, tHeadZ, eb);
      laRotX = THREE.MathUtils.lerp(laRotX, tLaX, eb);
      laRotY = THREE.MathUtils.lerp(laRotY, tLaY, eb);
      laRotZ = THREE.MathUtils.lerp(laRotZ, tLaZ, eb);
      laElbowX = THREE.MathUtils.lerp(laElbowX, tLaE, eb);
      raRotX = THREE.MathUtils.lerp(raRotX, tRaX, eb);
      raRotY = THREE.MathUtils.lerp(raRotY, tRaY, eb);
      raRotZ = THREE.MathUtils.lerp(raRotZ, tRaZ, eb);
      raElbowX = THREE.MathUtils.lerp(raElbowX, tRaE, eb);
      llRotX = THREE.MathUtils.lerp(llRotX, tLlX, eb);
      rlRotX = THREE.MathUtils.lerp(rlRotX, tRlX, eb);
      llKneeX = THREE.MathUtils.lerp(llKneeX, tLlK, eb);
      rlKneeX = THREE.MathUtils.lerp(rlKneeX, tRlK, eb);

      // Lower weapon cleanly during expressive emotes so hands never clip through barrels
      if (input.hasWeapon && em !== 'halt') {
        wpPosY = THREE.MathUtils.lerp(wpPosY, 0.88, eb);
        wpRotX = THREE.MathUtils.lerp(wpRotX, 0.72, eb);
        wpRotY = THREE.MathUtils.lerp(wpRotY, Math.PI + 0.35, eb);
        wpRotZ = THREE.MathUtils.lerp(wpRotZ, -0.35, eb);
      }
    }
  }

  // Smoothly damp rig joints toward target poses (eliminates all popping/stiffness!)
  const jRate = roleId === 's173' ? 26 : 16;
  parts.body.position.y = damp(parts.body.position.y, bodyPosY, jRate, safeDt);
  parts.body.position.x = damp(parts.body.position.x, bodyPosX, jRate, safeDt);
  parts.body.rotation.x = damp(parts.body.rotation.x, bodyRotX, jRate, safeDt);
  parts.body.rotation.y = damp(parts.body.rotation.y, bodyRotY, jRate, safeDt);
  parts.body.rotation.z = damp(parts.body.rotation.z, bodyRotZ, jRate, safeDt);

  parts.head.rotation.x = damp(parts.head.rotation.x, headRotX, jRate, safeDt);
  parts.head.rotation.y = damp(parts.head.rotation.y, headRotY, jRate, safeDt);
  parts.head.rotation.z = damp(parts.head.rotation.z, headRotZ, jRate, safeDt);

  parts.ll.rotation.x = damp(parts.ll.rotation.x, llRotX, jRate, safeDt);
  parts.ll.rotation.z = damp(parts.ll.rotation.z, llRotZ, jRate, safeDt);
  parts.rl.rotation.x = damp(parts.rl.rotation.x, rlRotX, jRate, safeDt);
  parts.rl.rotation.z = damp(parts.rl.rotation.z, rlRotZ, jRate, safeDt);
  if (parts.llLower) parts.llLower.rotation.x = damp(parts.llLower.rotation.x, llKneeX, jRate, safeDt);
  if (parts.rlLower) parts.rlLower.rotation.x = damp(parts.rlLower.rotation.x, rlKneeX, jRate, safeDt);

  parts.la.rotation.x = damp(parts.la.rotation.x, laRotX, jRate, safeDt);
  parts.la.rotation.y = damp(parts.la.rotation.y, laRotY, jRate, safeDt);
  parts.la.rotation.z = damp(parts.la.rotation.z, laRotZ, jRate, safeDt);
  parts.ra.rotation.x = damp(parts.ra.rotation.x, raRotX, jRate, safeDt);
  parts.ra.rotation.y = damp(parts.ra.rotation.y, raRotY, jRate, safeDt);
  parts.ra.rotation.z = damp(parts.ra.rotation.z, raRotZ, jRate, safeDt);
  if (parts.laForearm) parts.laForearm.rotation.x = damp(parts.laForearm.rotation.x, laElbowX, jRate, safeDt);
  if (parts.raForearm) parts.raForearm.rotation.x = damp(parts.raForearm.rotation.x, raElbowX, jRate, safeDt);

  if (parts.jaw) parts.jaw.rotation.x = damp(parts.jaw.rotation.x, jawRotX, 18, safeDt);
  if (parts.tail) {
    parts.tail.rotation.y = damp(parts.tail.rotation.y, tailRotY, 14, safeDt);
    parts.tail.rotation.x = damp(parts.tail.rotation.x, tailRotX, 14, safeDt);
  }

  if (parts.weaponMount) {
    parts.weaponMount.position.x = damp(parts.weaponMount.position.x, wpPosX, jRate, safeDt);
    parts.weaponMount.position.y = damp(parts.weaponMount.position.y, wpPosY, jRate, safeDt);
    parts.weaponMount.position.z = damp(parts.weaponMount.position.z, wpPosZ, jRate, safeDt);
    parts.weaponMount.rotation.x = damp(parts.weaponMount.rotation.x, wpRotX, jRate, safeDt);
    parts.weaponMount.rotation.y = damp(parts.weaponMount.rotation.y, wpRotY, jRate, safeDt);
    parts.weaponMount.rotation.z = damp(parts.weaponMount.rotation.z, wpRotZ, jRate, safeDt);
  }

  // SCP anomaly bespoke sub-part kinematics (orbiting shards, corrosion rings, tendrils, rage eyes)
  if (parts.orbitGroup) {
    const orbitBoost = input.buffActive ? 2.4 : 1 + strike * 1.8;
    parts.orbitGroup.rotation.y += safeDt * 1.45 * orbitBoost;
    parts.orbitGroup.rotation.x = Math.sin(time * 1.7 + seed) * (0.24 + strike * 0.28);
    parts.orbitGroup.rotation.z = Math.cos(time * 1.3 + seed) * 0.18;
    const sPulse = 1 + (input.buffActive ? 0.16 : Math.sin(time * 3.8 + seed) * 0.06);
    parts.orbitGroup.scale.setScalar(damp(parts.orbitGroup.scale.x, sPulse, 10, safeDt));
  }

  if (parts.auraRing) {
    const ringSpin = (roleId === 's055' ? 1.5 : 0.85) * (input.buffActive ? 2.2 : 1);
    parts.auraRing.rotation.z += safeDt * ringSpin;
    const targetScale =
      roleId === 's106' && anim.submergeBlend > 0.05
        ? 1 + anim.submergeBlend * 0.38
        : 1 + Math.sin(time * 4 + seed) * 0.07 + (input.buffActive ? 0.14 : 0);
    parts.auraRing.scale.setScalar(damp(parts.auraRing.scale.x, targetScale, 10, safeDt));
  }

  if (parts.tendrils) {
    const writheAmp = 0.16 + strike * 0.38 + (input.buffActive ? 0.14 : 0);
    parts.tendrils.rotation.z = Math.sin(time * 4.6 + seed) * writheAmp;
    parts.tendrils.rotation.x = Math.cos(time * 3.8 + seed) * (writheAmp * 0.65);
    parts.tendrils.children.forEach((child, idx) => {
      child.rotation.z = Math.sin(time * 5.8 + seed + idx * 1.35) * (0.22 + strike * 0.45);
      child.rotation.x = Math.cos(time * 4.4 + seed + idx * 0.95) * (0.16 + strike * 0.25);
    });
  }

  if (parts.eyeSockets && parts.eyeSockets.length > 0) {
    const targetGlow =
      roleId === 's096'
        ? THREE.MathUtils.lerp(0.06, 2.5, anim.enrageBlend)
        : 0.75 + Math.sin(time * 5 + seed) * 0.25;
    for (const socket of parts.eyeSockets) {
      const mat = socket.material as THREE.MeshStandardMaterial;
      if (mat && typeof mat.emissiveIntensity === 'number') {
        mat.emissiveIntensity = damp(mat.emissiveIntensity, targetGlow, 12, safeDt);
      }
    }
  }
}

export interface ViewmodelAnimState {
  adsBlend: number;
  sprintBlend: number;
  crouchBlend: number;
  equipTimer: number; // Counts down from ~0.34 on weapon switch
  equipDuration: number;
  inspectTimer: number; // Counts down from ~2.4 on weapon inspect (Y)
  inspectDuration: number;
  activeEmote: EmoteId | null;
  emoteTimer: number;
  emoteDuration: number;
  recoilZ: number;
  recoilPitch: number;
  recoilRoll: number;
  recoilVelZ: number;
  recoilVelPitch: number;
  attackParity: number; // Alternates left/right melee & claw slashes (0 or 1)
}

export function createViewmodelAnimState(): ViewmodelAnimState {
  return {
    adsBlend: 0,
    sprintBlend: 0,
    crouchBlend: 0,
    equipTimer: 0,
    equipDuration: 0.34,
    inspectTimer: 0,
    inspectDuration: 2.4,
    activeEmote: null,
    emoteTimer: 0,
    emoteDuration: 2.0,
    recoilZ: 0,
    recoilPitch: 0,
    recoilRoll: 0,
    recoilVelZ: 0,
    recoilVelPitch: 0,
    attackParity: 0,
  };
}

export function triggerViewmodelEquip(vm: ViewmodelAnimState): void {
  vm.equipDuration = 0.34;
  vm.equipTimer = 0.34;
  vm.inspectTimer = 0;
  vm.activeEmote = null;
  vm.emoteTimer = 0;
}

export function triggerViewmodelInspect(vm: ViewmodelAnimState): void {
  vm.inspectDuration = 2.4;
  vm.inspectTimer = 2.4;
}

export function triggerViewmodelEmote(vm: ViewmodelAnimState, emote: EmoteId, duration: number): void {
  vm.activeEmote = emote;
  vm.emoteDuration = Math.max(0.5, duration);
  vm.emoteTimer = vm.emoteDuration;
  vm.inspectTimer = 0;
}

export function triggerViewmodelRecoil(vm: ViewmodelAnimState, kick: number, isZoomed: boolean): void {
  const scale = isZoomed ? 0.55 : 1.0;
  vm.inspectTimer = 0;
  vm.recoilVelZ += (0.28 + kick * 3.2) * scale;
  vm.recoilVelPitch += (1.1 + kick * 18.0) * scale;
  vm.recoilRoll = (Math.random() - 0.5) * (0.04 + kick * 0.45) * scale;
}

export function stepViewmodelDynamics(
  vm: ViewmodelAnimState,
  dt: number,
  opts: {
    zoomed: boolean;
    sprinting: boolean;
    crouching: boolean;
    reloading: boolean;
    firingRecently: boolean;
  }
): void {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  vm.equipTimer = Math.max(0, vm.equipTimer - safeDt);
  if (opts.zoomed || opts.sprinting || opts.reloading || opts.firingRecently) {
    vm.inspectTimer = 0;
  } else {
    vm.inspectTimer = Math.max(0, vm.inspectTimer - safeDt);
  }
  if (vm.emoteTimer > 0) {
    vm.emoteTimer = Math.max(0, vm.emoteTimer - safeDt);
    if (vm.emoteTimer <= 0) vm.activeEmote = null;
  }
  vm.adsBlend = damp(vm.adsBlend, opts.zoomed && !opts.reloading ? 1 : 0, 15, safeDt);
  const wantSprint = opts.sprinting && !opts.zoomed && !opts.reloading && !opts.firingRecently ? 1 : 0;
  vm.sprintBlend = damp(vm.sprintBlend, wantSprint, 10, safeDt);
  vm.crouchBlend = damp(vm.crouchBlend, opts.crouching ? 1 : 0, 11, safeDt);

  // Second-order critically damped spring recoil for snappy punch & velvet settle
  const kZ = 210;
  const dZ = 24;
  const fZ = -kZ * vm.recoilZ - dZ * vm.recoilVelZ;
  vm.recoilVelZ += fZ * safeDt;
  vm.recoilZ += vm.recoilVelZ * safeDt;

  const kP = 190;
  const dP = 22;
  const fP = -kP * vm.recoilPitch - dP * vm.recoilVelPitch;
  vm.recoilVelPitch += fP * safeDt;
  vm.recoilPitch += vm.recoilVelPitch * safeDt;

  vm.recoilRoll = damp(vm.recoilRoll, 0, 18, safeDt);
}

function getWeaponHoldProfile(w: WeaponId | null): {
  hipX: number;
  hipY: number;
  hipZ: number;
  adsY: number;
  heavyScale: number;
} {
  if (!w) return { hipX: 0.0, hipY: -0.18, hipZ: -0.5, adsY: -0.134, heavyScale: 1 };
  if (
    w === 'pistol' ||
    w === 'usp_silenced' ||
    w === 'revolver' ||
    w === 'deagle' ||
    w === 'luger' ||
    w === 'm1911' ||
    w === 'walther_p38' ||
    w === 'tt33'
  ) {
    return { hipX: 0.185, hipY: -0.198, hipZ: -0.455, adsY: -0.126, heavyScale: 0.75 };
  }
  if (
    w === 'smg' ||
    w === 'mp7' ||
    w === 'p90' ||
    w === 'vector' ||
    w === 'thompson' ||
    w === 'mp40' ||
    w === 'ppsh41' ||
    w === 'sten' ||
    w === 'm3grease'
  ) {
    return { hipX: 0.2, hipY: -0.21, hipZ: -0.485, adsY: -0.131, heavyScale: 0.88 };
  }
  if (
    w === 'lmg' ||
    w === 'minigun' ||
    w === 'shotgun' ||
    w === 'spas12' ||
    w === 'aa12' ||
    w === 'm1014' ||
    w === 'barrett' ||
    w === 'm200' ||
    w === 'trench_gun' ||
    w === 'mg42' ||
    w === 'bar' ||
    w === 'bren' ||
    w === 'dp28' ||
    w === 'ptrs41'
  ) {
    return { hipX: 0.225, hipY: -0.232, hipZ: -0.535, adsY: -0.139, heavyScale: 1.18 };
  }
  if (w === 'famas' || w === 'aug') {
    return { hipX: 0.205, hipY: -0.214, hipZ: -0.495, adsY: -0.142, heavyScale: 0.94 };
  }
  if (w === 'asval' || w === 'tesla') {
    return { hipX: 0.21, hipY: -0.216, hipZ: -0.51, adsY: -0.133, heavyScale: 0.98 };
  }
  return { hipX: 0.212, hipY: -0.218, hipZ: -0.518, adsY: -0.134, heavyScale: 1.0 };
}

export function computeViewmodelPose(
  vm: ViewmodelAnimState,
  opts: {
    weaponId: WeaponId | null;
    bob: number;
    moveSpeedNorm: number;
    swayX: number;
    swayY: number;
    reloadProgress: number; // 0 when not reloading, 0..1 while reloading
    time: number;
    forBallistics: boolean;
  }
): {
  posX: number;
  posY: number;
  posZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
} {
  const w = opts.weaponId;
  const isScopeZoom = vm.adsBlend > 0.7 && (w === 'sniper' || w === 'dmr');

  if (isScopeZoom && opts.forBallistics) {
    return {
      posX: 0,
      posY: -0.026,
      posZ: -0.52 + Math.min(0.08, Math.max(0, vm.recoilZ)),
      rotX: Math.max(-0.08, vm.recoilPitch * 0.45),
      rotY: opts.swayX * 0.85,
      rotZ: 0,
    };
  }

  const ads = vm.adsBlend;
  const sp = vm.sprintBlend;
  const bob = opts.bob;
  const mv = Math.min(1, opts.moveSpeedNorm);
  const prof = getWeaponHoldProfile(w);

  // Base ergonomic grip pose interpolated smoothly between hipfire & ADS
  const hipX = prof.hipX;
  const hipY = prof.hipY - vm.crouchBlend * 0.022;
  const adsX = 0.0;
  const adsY = prof.adsY;

  let posX = THREE.MathUtils.lerp(hipX, adsX, ads);
  let posY = THREE.MathUtils.lerp(hipY, adsY, ads);
  let posZ = THREE.MathUtils.lerp(prof.hipZ, -0.49, ads);

  // Subtle breathing + micro hand posture + figure-8 locomotion bob
  const bobScale = (1 - ads * 0.84) * mv;
  const breath = Math.sin(opts.time * 2.1) * (1 - ads * 0.65);
  const breathSlow = Math.cos(opts.time * 1.15) * (1 - ads * 0.7);
  posX += Math.cos(bob * 0.5) * (0.011 + sp * 0.014) * bobScale + opts.swayX * (1 - ads * 0.65) + breathSlow * 0.0022;
  posY += Math.abs(Math.sin(bob)) * (0.011 + sp * 0.012) * bobScale + breath * 0.0034 + opts.swayY * (1 - ads * 0.65);
  posZ += Math.min(0.095, Math.max(-0.02, vm.recoilZ * prof.heavyScale));

  let rotX = Math.max(-0.08, vm.recoilPitch * prof.heavyScale) + breath * 0.009;
  let rotY = opts.swayX * 1.45 * (1 - ads * 0.6) + breathSlow * 0.007;
  let rotZ =
    -opts.swayX * 1.9 * (1 - ads * 0.7) +
    vm.recoilRoll -
    Math.cos(bob * 0.5) * 0.026 * bobScale +
    (1 - ads) * -0.035; // Slight natural inward grip cant at hipfire

  // Tactical sprint weapon cant (diagonal across chest, dynamic pump)
  if (w && sp > 0.01) {
    posX += -0.078 * sp;
    posY += -0.052 * sp;
    posZ += 0.022 * sp;
    rotX += -0.25 * sp;
    rotY += 0.48 * sp;
    rotZ += 0.24 * sp;
  }

  // Smooth weapon draw / equip sweep
  if (vm.equipTimer > 0 && vm.equipDuration > 0) {
    const u = vm.equipTimer / vm.equipDuration; // 1 -> 0
    const ease = u * u;
    posY -= 0.24 * ease;
    posX += 0.08 * ease;
    rotX -= 0.55 * ease;
    rotZ -= 0.32 * ease;
  }

  // 4-Stage Tactile FPS Reload Choreography (release tilt -> mag fetch -> upward mag slap -> bolt rack)
  const rl = opts.reloadProgress;
  if (rl > 0) {
    const tiltIn = Math.min(1, rl / 0.18);
    const tiltOut = rl > 0.84 ? Math.max(0, 1 - (rl - 0.84) / 0.16) : 1;
    const tiltEnv = Math.sin((tiltIn * tiltOut) * (Math.PI / 2));
    const magDropRecoil = rl > 0.14 && rl < 0.34 ? Math.sin(((rl - 0.14) / 0.2) * Math.PI) : 0;
    const magSlapPulse = rl > 0.52 && rl < 0.74 ? Math.sin(((rl - 0.52) / 0.22) * Math.PI) : 0;
    const rackPulse = rl > 0.76 && rl < 0.96 ? Math.sin(((rl - 0.76) / 0.2) * Math.PI) : 0;

    posX -= 0.072 * tiltEnv + 0.018 * rackPulse;
    posY -= 0.095 * tiltEnv + 0.018 * magDropRecoil - 0.036 * magSlapPulse;
    posZ += 0.032 * tiltEnv + 0.034 * rackPulse;
    rotX += 0.28 * tiltEnv + 0.08 * magDropRecoil - 0.16 * magSlapPulse - 0.18 * rackPulse;
    rotY += 0.36 * tiltEnv - 0.08 * rackPulse;
    rotZ += 0.46 * tiltEnv + 0.12 * magSlapPulse - 0.1 * rackPulse;
  }

  // Smooth weapon inspect showcase pose (Y key)
  if (!opts.forBallistics && w && vm.inspectTimer > 0 && vm.inspectDuration > 0 && rl <= 0) {
    const p = 1 - vm.inspectTimer / vm.inspectDuration; // 0 -> 1
    const inEnv = Math.min(1, p / 0.16);
    const outEnv = p > 0.82 ? Math.max(0, 1 - (p - 0.82) / 0.18) : 1;
    const env = Math.sin(inEnv * outEnv * (Math.PI / 2));
    const tiltSweep = Math.sin(p * Math.PI * 2) * 0.18;
    posX -= 0.115 * env;
    posY += 0.042 * env;
    posZ += 0.065 * env;
    rotX += (0.14 + tiltSweep * 0.35) * env;
    rotY += (0.68 + tiltSweep) * env;
    rotZ -= (0.48 - tiltSweep * 0.4) * env;
  }

  // Lower weapon smoothly while performing a 1st-person emote gesture
  if (!opts.forBallistics && vm.activeEmote && vm.emoteTimer > 0 && vm.emoteDuration > 0 && rl <= 0) {
    const ep = 1 - vm.emoteTimer / vm.emoteDuration;
    const inE = Math.min(1, ep / 0.14);
    const outE = ep > 0.85 ? Math.max(0, 1 - (ep - 0.85) / 0.15) : 1;
    const eEnv = Math.sin(inE * outE * (Math.PI / 2));
    const em = vm.activeEmote;
    posY -= 0.18 * eEnv;
    posZ += 0.04 * eEnv;
    rotX -= 0.34 * eEnv;
    rotZ -= 0.18 * eEnv;
    if (em === 'nod') {
      rotX += Math.sin(ep * Math.PI * 4) * 0.08 * eEnv;
    } else if (em === 'shake_head') {
      rotY += Math.sin(ep * Math.PI * 5) * 0.1 * eEnv;
    } else if (em === 'laugh') {
      posY += Math.sin(ep * Math.PI * 10) * 0.015 * eEnv;
    } else if (em === 'clap') {
      rotZ += Math.sin(ep * Math.PI * 10) * 0.06 * eEnv;
    }
  }

  return { posX, posY, posZ, rotX, rotY, rotZ };
}

/**
 * Computes two-handed 1st-person viewmodel hand offsets for realistic weapon holding and 4-stage reload.
 */
export function computeViewmodelHandsPose(opts: {
  reloadProgress: number;
  bob: number;
  moveSpeedNorm: number;
  adsBlend: number;
  time: number;
}): {
  leftPos: [number, number, number];
  leftRot: [number, number, number];
  rightPos: [number, number, number];
  rightRot: [number, number, number];
} {
  const rl = opts.reloadProgress;
  const mv = Math.min(1, opts.moveSpeedNorm);
  const breath = Math.sin(opts.time * 2.1) * (1 - opts.adsBlend * 0.7) * 0.002;
  const sway = Math.sin(opts.bob * 0.5) * 0.004 * mv * (1 - opts.adsBlend * 0.7);

  if (rl <= 0) {
    return {
      leftPos: [sway, breath, 0],
      leftRot: [0, 0, -sway * 1.4],
      rightPos: [sway * 0.5, -breath * 0.5, 0],
      rightRot: [0, 0, 0],
    };
  }

  // Stage 1 (0.00-0.25): Unhook left hand & drop mag; Stage 2 (0.25-0.52): Fetch fresh mag;
  // Stage 3 (0.52-0.74): Snap mag upward into well; Stage 4 (0.74-0.96): Reach over & rack bolt/slide!
  let lx = 0;
  let ly = 0;
  let lz = 0;
  let lrx = 0;
  let lry = 0;
  let lrz = 0;

  if (rl < 0.25) {
    const u = rl / 0.25;
    const e = u * u;
    lx = -0.05 * e;
    ly = -0.22 * e;
    lz = 0.08 * e;
    lrx = 0.48 * e;
    lry = 0.34 * e;
    lrz = -0.25 * e;
  } else if (rl < 0.52) {
    const u = (rl - 0.25) / 0.27;
    const dip = Math.sin(u * Math.PI);
    lx = -0.05 - 0.04 * dip;
    ly = -0.22 - 0.05 * dip;
    lz = 0.08 + 0.03 * dip;
    lrx = 0.48 + 0.14 * dip;
    lry = 0.34;
    lrz = -0.25;
  } else if (rl < 0.74) {
    const u = (rl - 0.52) / 0.22;
    const snap = Math.sin(u * Math.PI);
    lx = THREE.MathUtils.lerp(-0.05, 0.02, u);
    ly = THREE.MathUtils.lerp(-0.22, -0.02, u) + snap * 0.055;
    lz = THREE.MathUtils.lerp(0.08, 0.02, u);
    lrx = THREE.MathUtils.lerp(0.48, 0.16, u);
    lry = THREE.MathUtils.lerp(0.34, 0.12, u);
    lrz = THREE.MathUtils.lerp(-0.25, 0.05, u);
  } else {
    const u = (rl - 0.74) / 0.26;
    const rack = Math.sin(u * Math.PI);
    lx = 0.03 * rack;
    ly = 0.055 * rack;
    lz = 0.16 * rack;
    lrx = -0.22 * rack;
    lry = 0.28 * rack;
    lrz = 0.18 * rack;
  }

  const slapRight = rl > 0.52 && rl < 0.74 ? Math.sin(((rl - 0.52) / 0.22) * Math.PI) : 0;
  return {
    leftPos: [lx, ly, lz],
    leftRot: [lrx, lry, lrz],
    rightPos: [0, 0.016 * slapRight, 0.015 * slapRight],
    rightRot: [-0.08 * slapRight, 0, 0.06 * slapRight],
  };
}

/**
 * Animates internal moving firearm parts (magazine drop/insert, bolt/slide rack,
 * revolver cylinder index, pump action, minigun barrels, weapon charm pendulum).
 */
export function animateViewmodelWeaponParts(
  weaponObj: THREE.Group,
  weaponId: WeaponId,
  opts: {
    cooldownNorm: number; // 0..1 remaining shot cooldown
    recoilNorm: number; // 0..1 kick ratio
    reloadProgress: number; // 0 or 0..1
    firingActive: boolean;
    bob: number;
    moveSpeedNorm: number;
    swayX: number;
    time: number;
  }
): void {
  const rl = opts.reloadProgress;

  // 1. Magazine eject -> pause -> fresh mag slam!
  const mag = weaponObj.userData.mag as THREE.Object3D | undefined;
  if (mag) {
    if (mag.userData.baseX === undefined) mag.userData.baseX = mag.position.x;
    if (mag.userData.baseY === undefined) mag.userData.baseY = mag.position.y;
    if (mag.userData.baseZ === undefined) mag.userData.baseZ = mag.position.z;
    const baseX = mag.userData.baseX as number;
    const baseY = mag.userData.baseY as number;
    const baseZ = mag.userData.baseZ as number;
    const isTopMag = weaponId === 'bren' || weaponId === 'dp28';
    const isSideMag = weaponId === 'sten' || weaponId === 'mg42';
    if (rl > 0) {
      let drop = 0;
      if (rl < 0.25) {
        drop = (rl / 0.25) * 0.26;
      } else if (rl < 0.48) {
        drop = 0.26;
      } else if (rl < 0.68) {
        const tIn = (rl - 0.48) / 0.2;
        drop = 0.26 * (1 - tIn * tIn);
      } else {
        drop = 0;
      }
      if (isTopMag) {
        mag.position.x = baseX;
        mag.position.y = baseY + drop;
        mag.position.z = baseZ;
      } else if (isSideMag) {
        mag.position.x = baseX - drop;
        mag.position.y = baseY;
        mag.position.z = baseZ;
      } else {
        mag.position.x = baseX;
        mag.position.y = baseY - drop;
        mag.position.z = baseZ + drop * 0.18;
      }
      mag.visible = rl < 0.28 || rl > 0.42;
    } else {
      mag.position.x = baseX;
      mag.position.y = baseY;
      mag.position.z = baseZ;
      mag.visible = true;
    }
  }

  // 2. Pistols reciprocating slide + reload slide-release rack
  if (
    (weaponId === 'pistol' ||
      weaponId === 'usp_silenced' ||
      weaponId === 'deagle' ||
      weaponId === 'luger' ||
      weaponId === 'm1911' ||
      weaponId === 'walther_p38' ||
      weaponId === 'tt33') &&
    weaponObj.userData.slide
  ) {
    const slide = weaponObj.userData.slide as THREE.Object3D;
    const reloadSlide = rl > 0.78 ? Math.sin(((rl - 0.78) / 0.22) * Math.PI) * 0.055 : 0;
    slide.position.z = Math.max(opts.recoilNorm * 0.055, reloadSlide);
  }

  // 3. Revolver cylinder rotation on fire & swing-out during reload
  if (weaponId === 'revolver' && weaponObj.userData.cylinder) {
    const cyl = weaponObj.userData.cylinder as THREE.Object3D;
    cyl.rotation.z = opts.cooldownNorm * (Math.PI / 3);
    cyl.position.x = rl > 0.12 && rl < 0.72 ? -0.055 * Math.sin(((rl - 0.12) / 0.6) * Math.PI) : 0;
  }

  // 4. Shotgun / SPAS-12 / Trench Gun pump forend cycle
  if (
    (weaponId === 'shotgun' || weaponId === 'spas12' || weaponId === 'trench_gun') &&
    weaponObj.userData.pump
  ) {
    const pump = weaponObj.userData.pump as THREE.Object3D;
    const baseZ = weaponId === 'spas12' ? -0.44 : weaponId === 'trench_gun' ? -0.34 : -0.42;
    const q = opts.cooldownNorm > 0 ? 1 - opts.cooldownNorm : 1;
    const pumpCycle = q > 0.25 && q < 0.95 ? Math.sin(((q - 0.25) / 0.7) * Math.PI) : 0;
    pump.position.z = baseZ + pumpCycle * 0.14;
  }

  // 5. Bolt-action lift & pull after shot or at end of reload
  if (
    (weaponId === 'sniper' ||
      weaponId === 'barrett' ||
      weaponId === 'm200' ||
      weaponId === 'kar98k' ||
      weaponId === 'mosin' ||
      weaponId === 'lee_enfield' ||
      weaponId === 'springfield') &&
    weaponObj.userData.bolt
  ) {
    const bolt = weaponObj.userData.bolt as THREE.Object3D;
    const q = opts.cooldownNorm > 0 ? 1 - opts.cooldownNorm : 1;
    const shotBolt = q > 0.18 && q < 0.85 ? Math.sin(((q - 0.18) / 0.67) * Math.PI) : 0;
    const relBolt = rl > 0.76 ? Math.sin(((rl - 0.76) / 0.24) * Math.PI) : 0;
    const bAmt = Math.max(shotBolt, relBolt);
    bolt.position.z = bAmt * 0.095;
    bolt.rotation.z = bAmt * 0.55;
  }

  // 6. Minigun 6-barrel cluster spin
  if (weaponId === 'minigun' && weaponObj.userData.barrels) {
    const spinSpeed = opts.cooldownNorm > 0 || opts.firingActive ? 0.58 : 0.035;
    (weaponObj.userData.barrels as THREE.Object3D).rotation.z += spinSpeed;
  }

  // 7. Weapon charm inertial pendulum
  const charmPivot = weaponObj.userData.charmPivot as THREE.Object3D | undefined;
  if (charmPivot) {
    const moveAmp = opts.moveSpeedNorm > 0.1 ? 0.14 + opts.moveSpeedNorm * 0.12 : 0.032;
    charmPivot.rotation.z =
      Math.sin(opts.bob * 0.9 + opts.time * 1.8) * moveAmp - opts.swayX * 3.8;
    charmPivot.rotation.x =
      Math.cos(opts.bob * 0.6 + opts.time * 1.4) * (moveAmp * 0.6) + opts.recoilNorm * 0.24;
  }
}
