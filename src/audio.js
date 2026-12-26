const NOTE_FREQ = {
  C3: 130.81, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, G3: 196.0, Ab3: 207.65, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, Ab4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, Bb5: 932.33, C6: 1046.5,
};

const TRACKS = {
  stage: {
    tempo: 0.145,
    lead: ["E4", "G4", "A4", "A4", "B4", "C5", "B4", "A4", "G4", "E4", "D4", "E4", "G4", "E4", "D4", null,
           "E4", "G4", "A4", "C5", "D5", "C5", "B4", "A4", "G4", "B4", "A4", "G4", "E4", null, "E4", null],
    bass: ["A3", null, "E3", null, "A3", null, "E3", null, "G3", null, "D3", null, "G3", null, "D3", null,
           "F3", null, "C3", null, "F3", null, "G3", null, "A3", null, "E3", null, "A3", null, "E3", null],
  },
  boss: {
    tempo: 0.12,
    lead: ["E4", "E4", "G4", "E4", "Bb4", "A4", "G4", "E4", "D4", "E4", "F4", "D4", "E4", null, "B3", null,
           "E4", "G4", "B4", "E5", "D5", "C5", "B4", "A4", "G4", "Fs4", "E4", "D4", "E4", null, null, null],
    bass: ["E3", "E3", null, "E3", "G3", null, "A3", null, "F3", "F3", null, "F3", "B3", null, "E3", null,
           "E3", "E3", null, "G3", "A3", null, "B3", null, "C4", "B3", "A3", "G3", "E3", null, "B3", null],
  },
  spinach: {
    tempo: 0.115,
    lead: ["G4", "C5", "C5", "C5", "B4", "A4", "G4", "E4", "G4", "C5", "D5", "E5", "C5", "G4", "E4", null,
           "F4", "A4", "C5", "D5", "E5", "D5", "C5", "A4", "G4", "B4", "D5", "G5", "E5", "C5", "C5", null],
    bass: ["C3", "G3", "C3", "G3", "F3", "C4", "C3", "G3", "C3", "G3", "G3", "D3", "C3", "G3", "C3", null,
           "F3", "C4", "F3", "C4", "C3", "G3", "F3", "C4", "G3", "D3", "G3", "B3", "C3", "G3", "C3", null],
  },
  shop: {
    tempo: 0.18,
    lead: ["C5", "E5", "G5", "E5", "F5", "D5", "E5", "C5", "D5", "F5", "E5", "D5", "C5", null, "G4", null],
    bass: ["C3", null, "G3", null, "F3", null, "C3", null, "G3", null, "G3", null, "C3", null, "G3", null],
  },
  victory: {
    tempo: 0.15,
    lead: ["C5", "E5", "G5", "C6", null, "G5", "A5", "G5", "E5", "F5", "G5", "E5", "D5", "C5", "C5", null],
    bass: ["C3", "G3", "C4", "E3", null, "G3", "F3", "G3", "C3", "F3", "G3", "C3", "G3", "C3", "C3", null],
  },
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.mode=0;
    try{const n=+localStorage.getItem('popeyesmoke_sound_mode_v2');if([0,1,2].includes(n))this.mode=n;}catch{}
    this.blockers=new Set();
    this.currentTrack = null;
    this.stepIndex = 0;
    this.timerId = null;
    this._noiseBuf = null;
  }

  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.masterGain = this.ctx.createGain();
      this.bgmGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.22;
      this.sfxGain.gain.value = 0.42;
      this.bgmGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.sync();
      this._buildNoiseBuffer();
    }
    if (this.ctx?.state === "suspended" && !this.blockers.size) {
      this.ctx.resume().catch(() => {});
    }
  }

  _buildNoiseBuffer() {
    const len = this.ctx.sampleRate * 0.5;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this._noiseBuf = buf;
  }

  get muted(){return this.mode===2;}
  sync(){if(!this.ctx||!this.masterGain)return;const t=this.ctx.currentTime;const silent=this.blockers.size||this.mode===2;this.masterGain.gain.setTargetAtTime(silent?0:.75,t,.015);this.bgmGain.gain.setTargetAtTime(this.mode===0&&!silent ? .22 : 0,t,.015);this.sfxGain.gain.setTargetAtTime(silent?0:.42,t,.015);}
  block(reason,on){if(on)this.blockers.add(reason);else this.blockers.delete(reason);this.sync();}
  setMode(n){this.mode=[0,1,2].includes(n)?n:0;try{localStorage.setItem('popeyesmoke_sound_mode_v2',String(this.mode))}catch{}this.sync();}
  setMuted(on){this.setMode(on?2:0);}
  toggleMute(){this.setMode((this.mode+1)%3);return this.muted;}

  startBgm(trackName) {
    if (this.currentTrack === trackName && this.timerId) return;
    this.stopBgm();
    this.currentTrack = trackName;
    this.stepIndex = 0;
    const track = TRACKS[trackName];
    if (!track) return;
    const tick = () => {
      if (this.ctx && this.mode===0 && !this.blockers.size && this.ctx.state === "running") {
        const idx = this.stepIndex % track.lead.length;
        const leadNote = track.lead[idx];
        const bassNote = track.bass[idx];
        if (leadNote && NOTE_FREQ[leadNote]) {
          this._playTone(NOTE_FREQ[leadNote], track.tempo * 0.85, "square", 0.14, this.bgmGain);
        }
        if (bassNote && NOTE_FREQ[bassNote]) {
          this._playTone(NOTE_FREQ[bassNote], track.tempo * 0.9, "triangle", 0.2, this.bgmGain);
        }
      }
      this.stepIndex++;
    };
    this.timerId = setInterval(tick, track.tempo * 1000);
  }

  stopBgm() {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.currentTrack = null;
  }

  _playTone(freq, dur, type, vol, dest, endFreq = null) {
    if(!this.ctx||this.muted||this.blockers.size)return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + dur);
    }
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(dest || this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  _playNoise(dur, vol = 0.2, highpass = 600) {
    if(!this.ctx||this.muted||this.blockers.size||!this._noiseBuf)return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(highpass, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  playSfx(name) {
    this.unlock();
    if(!this.ctx||this.muted||this.blockers.size)return;
    switch (name) {
      case "shootPistol":
        this._playTone(620, 0.07, "square", 0.16, this.sfxGain, 170);
        this._playNoise(0.045, 0.12, 1600);
        break;
      case "shootBlunderbuss":
        this._playTone(220, 0.14, "sawtooth", 0.24, this.sfxGain, 70);
        this._playNoise(0.14, 0.26, 700);
        break;
      case "shootGatling":
        this._playTone(760, 0.045, "square", 0.12, this.sfxGain, 280);
        break;
      case "shootMagnum":
        this._playTone(340, 0.18, "sawtooth", 0.25, this.sfxGain, 90);
        this._playNoise(0.1, 0.2, 1100);
        break;
      case "shootCompass":
        this._playTone(880, 0.11, "triangle", 0.2, this.sfxGain, 540);
        break;
      case "barrelBreak":
        this._playNoise(0.12, 0.2, 500);
        this._playTone(170, 0.1, "triangle", 0.2, this.sfxGain, 80);
        break;
      case "goldPickup":
        this._playTone(987.77, 0.06, "square", 0.16, this.sfxGain);
        setTimeout(() => this._playTone(1318.5, 0.1, "square", 0.16, this.sfxGain), 55);
        break;
      case "powerup":
        [523, 659, 784, 1046].forEach((f, i) => {
          setTimeout(() => this._playTone(f, 0.09, "square", 0.16, this.sfxGain), i * 55);
        });
        break;
      case "spinachToot":
        // Classic maritime pipe-whistle toot + triumphant chord!
        this._playTone(587, 0.09, "triangle", 0.25, this.sfxGain);
        setTimeout(() => this._playTone(784, 0.12, "triangle", 0.25, this.sfxGain), 80);
        setTimeout(() => this._playTone(1046, 0.24, "square", 0.24, this.sfxGain), 160);
        break;
      case "dash":
        this._playNoise(0.12, 0.2, 1400);
        this._playTone(420, 0.1, "triangle", 0.18, this.sfxGain, 180);
        break;
      case "smokeBomb":
        this._playNoise(0.28, 0.24, 420);
        break;
      case "broadside":
        this._playTone(180, 0.28, "sawtooth", 0.25, this.sfxGain, 55);
        this._playNoise(0.26, 0.3, 350);
        break;
      case "enemyHit":
        this._playTone(300, 0.05, "square", 0.12, this.sfxGain, 140);
        break;
      case "enemyDie":
        this._playTone(260, 0.12, "sawtooth", 0.18, this.sfxGain, 80);
        this._playNoise(0.09, 0.15, 900);
        break;
      case "explosion":
        this._playNoise(0.32, 0.32, 260);
        this._playTone(120, 0.26, "sawtooth", 0.22, this.sfxGain, 45);
        break;
      case "playerHurt":
        this._playTone(210, 0.2, "sawtooth", 0.26, this.sfxGain, 85);
        break;
      case "skiffHit":
        this._playTone(150, 0.14, "triangle", 0.25, this.sfxGain, 70);
        this._playNoise(0.1, 0.2, 600);
        break;
      case "bossWarn":
        [220, 207, 196, 165].forEach((f, i) => {
          setTimeout(() => this._playTone(f, 0.16, "sawtooth", 0.2, this.sfxGain), i * 150);
        });
        break;
      case "unlockSkill":
        [523, 659, 784, 988, 1046, 1318].forEach((f, i) => {
          setTimeout(() => this._playTone(f, 0.14, "square", 0.18, this.sfxGain), i * 75);
        });
        break;
      default:
        break;
    }
  }
}
