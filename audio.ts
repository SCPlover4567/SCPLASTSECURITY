import { WeaponId } from './data';

export type SoundType =
  | WeaponId
  | 'hit'
  | 'headshot'
  | 'armor'
  | 'hurt'
  | 'die'
  | 'kill'
  | 'reload'
  | 'door'
  | 'boom'
  | 'alarm'
  | 'pick'
  | 'scp'
  | 'scp914'
  | 'heal'
  | 'adren'
  | 'flash'
  | 'step'
  | 'claw'
  | 'pin'
  | 'scp_173'
  | 'scp_049'
  | 'scp_096'
  | 'scp_939'
  | 'scp_106'
  | 'scp_682'
  | 'scp_035'
  | 'scp_008'
  | 'scp_055'
  | 'scp_023'
  | 'scramble'
  | 'emote_salute'
  | 'emote_wave'
  | 'emote_panic'
  | 'emote_rustle'
  | 'emote_clap'
  | 'emote_laugh'
  | 'emote_cry'
  | 'emote_scan'
  | 'rp_cuffs'
  | 'rp_radio'
  | 'rp_card'
  | 'rp_paper'
  | 'rp_geiger'
  | 'rp_vial'
  | 'rp_sip'
  | 'rp_bite'
  | 'rp_camera'
  | 'rp_flare'
  | 'rp_scan'
  | 'rp_horn'
  | 'rp_zap'
  | 'rp_beep'
  | 'rp_gulp'
  | 'garand_ping';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private activeCount = 0;
  public muted = false;
  public masterVolume = 0.8;

  public unlock(): AudioContext | null {
    if (!this.ctx) {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      } catch {
        return null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public play(type: SoundType, vol = 1, dist = 0): void {
    if (this.muted || this.activeCount > 16) return;
    const a = this.unlock();
    if (!a) return;

    const computedVol = vol * this.masterVolume * Math.max(0, 1 - dist / 760);
    if (computedVol < 0.025) return;

    this.activeCount++;
    window.setTimeout(() => {
      this.activeCount = Math.max(0, this.activeCount - 1);
    }, 150);

    const t = a.currentTime;

    const noise = (dur: number, freq: number, v: number, delay = 0) => {
      const gain = a.createGain();
      const src = a.createBufferSource();
      const len = Math.max(1, (a.sampleRate * dur) | 0);
      const buf = a.createBuffer(1, len, a.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      src.buffer = buf;
      const filter = a.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = freq;
      gain.gain.setValueAtTime(v * computedVol, t + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, t + delay + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(a.destination);
      src.start(t + delay);
    };

    const tone = (
      f1: number,
      f2: number,
      dur: number,
      v: number,
      oscType: OscillatorType = 'square',
      delay = 0
    ) => {
      const gain = a.createGain();
      const osc = a.createOscillator();
      const startAt = t + delay;
      osc.type = oscType;
      osc.frequency.setValueAtTime(f1, startAt);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, f2), startAt + dur);
      gain.gain.setValueAtTime(v * computedVol, startAt);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + dur);
      osc.connect(gain);
      gain.connect(a.destination);
      osc.start(startAt);
      osc.stop(startAt + dur);
    };

    switch (type) {
      case 'pistol':
        noise(0.12, 3200, 0.5);
        tone(220, 60, 0.1, 0.2);
        break;
      case 'usp_silenced':
        noise(0.08, 1750, 0.34);
        tone(260, 85, 0.065, 0.16, 'sine');
        break;
      case 'revolver':
        noise(0.25, 1800, 0.8);
        tone(130, 40, 0.2, 0.5);
        break;
      case 'deagle':
        noise(0.28, 1700, 0.9);
        tone(110, 35, 0.22, 0.5);
        break;
      case 'smg':
        noise(0.08, 2800, 0.4);
        break;
      case 'mp7':
        noise(0.065, 3400, 0.44);
        tone(390, 155, 0.055, 0.18, 'triangle');
        break;
      case 'p90':
        noise(0.075, 3200, 0.42);
        tone(340, 140, 0.06, 0.16, 'triangle');
        break;
      case 'vector':
        noise(0.065, 2500, 0.36);
        tone(280, 95, 0.06, 0.18, 'sine');
        break;
      case 'rifle':
        noise(0.14, 2200, 0.6);
        tone(160, 50, 0.12, 0.3);
        break;
      case 'g36c':
        noise(0.13, 2450, 0.62);
        tone(185, 60, 0.11, 0.32);
        break;
      case 'ak':
        noise(0.15, 2000, 0.7);
        tone(140, 45, 0.13, 0.35);
        break;
      case 'scar':
        noise(0.19, 1850, 0.78);
        tone(125, 40, 0.16, 0.42);
        break;
      case 'lmg':
        noise(0.13, 2200, 0.6);
        tone(150, 50, 0.1, 0.3);
        break;
      case 'minigun':
        noise(0.08, 2600, 0.55);
        tone(180, 110, 0.06, 0.28, 'sawtooth');
        break;
      case 'shotgun':
        noise(0.35, 1200, 0.9);
        tone(90, 35, 0.25, 0.5);
        break;
      case 'spas12':
        noise(0.38, 1050, 0.95);
        tone(82, 28, 0.28, 0.58);
        break;
      case 'aa12':
        noise(0.24, 1300, 0.85);
        tone(95, 36, 0.19, 0.48);
        break;
      case 'dmr':
        noise(0.3, 1600, 0.8);
        tone(120, 40, 0.2, 0.45);
        break;
      case 'sniper':
        noise(0.55, 1400, 0.9);
        tone(110, 30, 0.45, 0.6);
        break;
      case 'barrett':
        noise(0.68, 1150, 1.05);
        tone(85, 24, 0.55, 0.72, 'sawtooth');
        break;
      case 'plasma_rifle':
        noise(0.16, 3200, 0.45);
        tone(1180, 260, 0.19, 0.42, 'sawtooth');
        tone(310, 75, 0.22, 0.38, 'sine', 0.02);
        break;
      case 'railgun':
        noise(0.28, 3600, 0.65);
        tone(1500, 180, 0.36, 0.55, 'sawtooth');
        tone(240, 42, 0.42, 0.55, 'sine', 0.03);
        break;
      case 'famas':
        noise(0.09, 2750, 0.55);
        tone(215, 72, 0.08, 0.28, 'triangle');
        break;
      case 'asval':
        // Integrated suppressor crisp subsonic thump
        noise(0.08, 950, 0.32);
        tone(240, 95, 0.09, 0.28, 'sine');
        break;
      case 'aug':
        noise(0.12, 2350, 0.6);
        tone(190, 58, 0.11, 0.31);
        break;
      case 'm1014':
        noise(0.32, 1180, 0.92);
        tone(88, 30, 0.26, 0.56);
        break;
      case 'm200':
        noise(0.62, 1320, 1.0);
        tone(96, 26, 0.52, 0.68, 'sawtooth');
        tone(420, 180, 0.06, 0.2, 'square', 0.42);
        break;
      case 'tesla':
        noise(0.2, 4200, 0.52);
        tone(1960, 420, 0.18, 0.44, 'sawtooth');
        tone(110, 55, 0.22, 0.34, 'square', 0.02);
        break;
      case 'luger':
      case 'walther_p38':
        noise(0.09, 2500, 0.46);
        tone(210, 75, 0.08, 0.28, 'triangle');
        break;
      case 'm1911':
        noise(0.14, 1750, 0.64);
        tone(155, 48, 0.12, 0.42, 'triangle');
        break;
      case 'tt33':
        noise(0.12, 2900, 0.6);
        tone(235, 68, 0.1, 0.34, 'sawtooth');
        break;
      case 'thompson':
        noise(0.12, 1800, 0.58);
        tone(160, 52, 0.1, 0.34, 'triangle');
        break;
      case 'mp40':
        noise(0.1, 2150, 0.5);
        tone(185, 64, 0.09, 0.26, 'triangle');
        break;
      case 'ppsh41':
        noise(0.075, 2950, 0.52);
        tone(250, 90, 0.06, 0.24, 'square');
        break;
      case 'sten':
        noise(0.09, 2300, 0.46);
        tone(175, 68, 0.08, 0.22, 'triangle');
        break;
      case 'm3grease':
        noise(0.13, 1550, 0.54);
        tone(135, 48, 0.11, 0.3, 'triangle');
        break;
      case 'm1garand':
        noise(0.28, 1700, 0.85);
        tone(125, 38, 0.2, 0.48, 'sawtooth');
        // Iconic subtle metallic ring hint
        tone(2980, 2920, 0.06, 0.08, 'sine', 0.04);
        break;
      case 'kar98k':
      case 'mosin':
      case 'lee_enfield':
      case 'springfield':
        noise(0.42, 1450, 0.9);
        tone(112, 32, 0.34, 0.58, 'sawtooth');
        tone(440, 210, 0.055, 0.18, 'square', 0.36);
        break;
      case 'stg44':
        noise(0.15, 2050, 0.68);
        tone(148, 46, 0.13, 0.36, 'sawtooth');
        break;
      case 'm1carbine':
        noise(0.15, 2350, 0.58);
        tone(195, 65, 0.12, 0.3, 'triangle');
        break;
      case 'trench_gun':
        noise(0.38, 1100, 0.96);
        tone(84, 28, 0.28, 0.58);
        tone(380, 160, 0.05, 0.16, 'square', 0.26);
        break;
      case 'mg42':
        noise(0.08, 2850, 0.68);
        tone(165, 58, 0.06, 0.34, 'sawtooth');
        break;
      case 'bar':
      case 'bren':
      case 'dp28':
        noise(0.18, 1750, 0.74);
        tone(128, 40, 0.14, 0.4, 'sawtooth');
        break;
      case 'ptrs41':
        noise(0.82, 950, 1.15);
        tone(68, 19, 0.72, 0.85, 'sawtooth');
        break;
      case 'hit':
        tone(340, 140, 0.07, 0.25, 'sine');
        break;
      case 'headshot':
        tone(1320, 1760, 0.09, 0.36, 'triangle');
        tone(880, 1480, 0.12, 0.24, 'sine', 0.03);
        break;
      case 'armor':
        noise(0.07, 900, 0.35);
        tone(220, 95, 0.08, 0.22, 'triangle');
        break;
      case 'hurt':
        tone(200, 80, 0.15, 0.4, 'sawtooth');
        noise(0.1, 900, 0.3);
        break;
      case 'die':
        tone(200, 40, 0.5, 0.3, 'sawtooth');
        break;
      case 'kill':
        tone(520, 780, 0.08, 0.24, 'triangle');
        tone(780, 1040, 0.11, 0.2, 'sine', 0.06);
        break;
      case 'reload':
        tone(900, 500, 0.04, 0.3, 'square');
        tone(500, 300, 0.05, 0.3, 'square', 0.25);
        tone(1100, 600, 0.04, 0.3, 'square', 0.9);
        break;
      case 'door':
        noise(0.4, 500, 0.5);
        break;
      case 'boom':
        noise(1, 700, 1.1);
        tone(70, 25, 0.9, 0.8, 'sine');
        break;
      case 'alarm':
        tone(880, 660, 0.35, 0.25, 'square');
        break;
      case 'pick':
        tone(600, 1200, 0.12, 0.3, 'sine');
        break;
      case 'scp':
        tone(90, 45, 0.8, 0.4, 'sawtooth');
        noise(0.6, 300, 0.3);
        break;
      case 'scp914':
        tone(180, 260, 0.35, 0.35, 'sawtooth');
        tone(320, 480, 0.35, 0.3, 'triangle', 0.3);
        tone(640, 960, 0.45, 0.35, 'sine', 0.65);
        break;
      case 'heal':
        noise(0.18, 1800, 0.22);
        tone(440, 660, 0.18, 0.28, 'sine', 0.08);
        break;
      case 'adren':
        tone(680, 1320, 0.16, 0.32, 'triangle');
        tone(880, 1560, 0.2, 0.25, 'sine', 0.08);
        break;
      case 'flash':
        tone(1400, 900, 0.03, 0.25, 'square');
        break;
      case 'step':
        noise(0.05, 500, 0.3);
        break;
      case 'claw':
        noise(0.15, 1500, 0.5);
        tone(300, 150, 0.1, 0.2, 'sawtooth');
        break;
      case 'pin':
        tone(1500, 900, 0.05, 0.3, 'square');
        break;
      case 'scp_173':
        // Heavy concrete scrape + brutal neck-snap crack
        noise(0.18, 950, 0.72);
        tone(120, 42, 0.14, 0.45, 'triangle');
        tone(960, 180, 0.055, 0.55, 'square', 0.04);
        break;
      case 'scp_049':
        // Sinister resonant plague bell chime + raspy whisper
        tone(392, 370, 0.52, 0.32, 'sine');
        tone(588, 554, 0.45, 0.2, 'triangle', 0.04);
        noise(0.28, 1300, 0.24);
        break;
      case 'scp_096':
        // Piercing multi-layered Shy Guy shriek
        tone(420, 1180, 0.48, 0.36, 'sawtooth');
        tone(620, 1460, 0.55, 0.26, 'sawtooth', 0.05);
        noise(0.55, 2900, 0.44);
        break;
      case 'scp_939':
        // Echolocation sonar clicks + low predatory growl
        tone(1420, 980, 0.045, 0.28, 'sine');
        tone(1540, 1020, 0.045, 0.26, 'sine', 0.07);
        tone(132, 62, 0.34, 0.38, 'sawtooth', 0.04);
        break;
      case 'scp_106':
        // Deep sub-bass pocket warp + bubbling corrosion hiss
        tone(68, 28, 0.72, 0.55, 'sine');
        tone(110, 44, 0.65, 0.32, 'sawtooth', 0.04);
        noise(0.58, 520, 0.36);
        break;
      case 'scp_682':
        // Massive reptilian roar + acid surge
        tone(96, 36, 0.68, 0.58, 'sawtooth');
        tone(148, 54, 0.54, 0.4, 'square', 0.03);
        noise(0.62, 1150, 0.52);
        break;
      case 'scp_035':
        // Eerie dissonant theater chord + caustic drip
        tone(311, 294, 0.48, 0.28, 'triangle');
        tone(440, 415, 0.48, 0.26, 'sine', 0.02);
        noise(0.24, 1850, 0.24);
        break;
      case 'scp_008':
        // Guttural infected rasp + wet bio-burst
        tone(145, 58, 0.34, 0.36, 'sawtooth');
        noise(0.28, 1400, 0.42);
        break;
      case 'scp_055':
        // Anti-memetic shimmer glitch + inverted sub-drop
        tone(1380, 320, 0.28, 0.28, 'sine');
        tone(220, 48, 0.46, 0.42, 'triangle', 0.05);
        noise(0.22, 3400, 0.26);
        break;
      case 'scp_023':
        // Haunting spectral wolf howl + crackling cinder burst
        tone(280, 560, 0.35, 0.3, 'triangle');
        tone(560, 240, 0.42, 0.28, 'sine', 0.28);
        noise(0.32, 2100, 0.34);
        break;
      case 'scramble':
        // Electronic visor boot chime + subtle optical hum sweep
        tone(520, 1040, 0.14, 0.28, 'sine');
        tone(1040, 1560, 0.18, 0.22, 'triangle', 0.09);
        noise(0.12, 2800, 0.14);
        break;
      case 'emote_salute':
        noise(0.08, 1200, 0.18);
        tone(340, 420, 0.06, 0.14, 'triangle', 0.05);
        break;
      case 'emote_wave':
        noise(0.14, 1500, 0.16);
        break;
      case 'emote_panic':
        tone(280, 190, 0.18, 0.16, 'sine');
        noise(0.16, 1750, 0.2);
        break;
      case 'emote_rustle':
        noise(0.12, 950, 0.18);
        break;
      case 'emote_clap':
        for (let i = 0; i < 3; i++) {
          noise(0.05, 1950 + i * 90, 0.28, i * 0.24);
          tone(220, 140, 0.04, 0.12, 'triangle', i * 0.24);
        }
        break;
      case 'emote_laugh':
        for (let i = 0; i < 4; i++) {
          tone(340 - i * 18, 260 - i * 14, 0.09, 0.18, 'triangle', i * 0.13);
          noise(0.06, 1300, 0.09, i * 0.13);
        }
        break;
      case 'emote_cry':
        tone(420, 290, 0.22, 0.14, 'sine');
        tone(340, 240, 0.26, 0.13, 'sine', 0.28);
        noise(0.14, 1500, 0.08, 0.16);
        break;
      case 'emote_scan':
        noise(0.18, 820, 0.14);
        tone(480, 560, 0.08, 0.08, 'sine', 0.06);
        break;
      case 'rp_cuffs':
        tone(2200, 1800, 0.055, 0.22, 'triangle');
        tone(2650, 2100, 0.055, 0.2, 'triangle', 0.07);
        noise(0.06, 3200, 0.16, 0.02);
        break;
      case 'rp_radio':
        tone(1420, 1420, 0.04, 0.18, 'square');
        noise(0.16, 2100, 0.22, 0.04);
        tone(960, 960, 0.05, 0.16, 'square', 0.22);
        break;
      case 'rp_card':
        tone(880, 1320, 0.07, 0.18, 'sine');
        noise(0.06, 2400, 0.12);
        break;
      case 'rp_paper':
        noise(0.18, 1900, 0.18);
        noise(0.12, 2400, 0.14, 0.1);
        break;
      case 'rp_geiger':
        for (let i = 0; i < 4; i++) {
          noise(0.016, 4200, 0.26, i * 0.055 + Math.random() * 0.02);
        }
        break;
      case 'rp_vial':
        tone(1960, 1880, 0.12, 0.2, 'sine');
        tone(2940, 2860, 0.09, 0.14, 'triangle', 0.05);
        break;
      case 'rp_sip':
        noise(0.14, 640, 0.16);
        tone(220, 320, 0.1, 0.09, 'sine', 0.06);
        break;
      case 'rp_bite':
        noise(0.07, 1300, 0.22);
        noise(0.08, 1100, 0.18, 0.11);
        break;
      case 'rp_camera':
        noise(0.045, 3600, 0.28);
        tone(1200, 420, 0.05, 0.22, 'triangle', 0.02);
        tone(380, 1100, 0.12, 0.08, 'sine', 0.09);
        break;
      case 'rp_flare':
        noise(0.32, 2600, 0.26);
        tone(320, 180, 0.18, 0.16, 'sawtooth');
        break;
      case 'rp_scan':
        tone(680, 1020, 0.12, 0.18, 'sine');
        tone(1020, 1480, 0.14, 0.14, 'triangle', 0.11);
        break;
      case 'rp_horn':
        tone(340, 295, 0.34, 0.28, 'sawtooth');
        tone(510, 445, 0.32, 0.18, 'square', 0.02);
        noise(0.18, 1200, 0.12);
        break;
      case 'rp_zap':
        tone(190, 920, 0.06, 0.24, 'sawtooth');
        noise(0.11, 3400, 0.32);
        tone(1250, 320, 0.08, 0.18, 'square', 0.04);
        break;
      case 'rp_beep':
        tone(1320, 1320, 0.06, 0.18, 'sine');
        tone(1760, 1760, 0.08, 0.16, 'sine', 0.08);
        break;
      case 'rp_gulp':
        tone(280, 140, 0.08, 0.22, 'sine');
        tone(320, 160, 0.08, 0.2, 'sine', 0.12);
        noise(0.05, 900, 0.08);
        break;
      case 'garand_ping':
        // Classic bright metallic en-bloc clip ring
        tone(3120, 3060, 0.42, 0.34, 'sine');
        tone(4680, 4590, 0.28, 0.18, 'triangle', 0.005);
        noise(0.05, 3600, 0.18);
        break;
    }
  }
}

export const soundEngine = new SoundEngine();
