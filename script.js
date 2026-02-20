'use strict';

// ── Note definitions ───────────────────────────────────────────────────────────

const NOTE_NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const IS_BLACK   = [false,true,false,true,false,false,true,false,true,false,true,false];
const BLACK_WHITES_BEFORE = [null,1,null,2,null,null,4,null,5,null,6,null];

const WHITE_KEY_W = 44; // must match --white-key-w in style.css
const BLACK_KEY_W = 27; // must match --black-key-w in style.css

// label → DOM element and label → frequency (populated during keyboard build)
const noteElementMap = new Map();
const noteFreqMap    = new Map();

// ── Build note data ────────────────────────────────────────────────────────────

function buildNotes() {
  const notes = [];
  let whiteCount = 0;

  for (let oct = 0; oct < 3; oct++) {
    const octaveNum = oct + 3;
    for (let semi = 0; semi < 12; semi++) {
      const midi  = (octaveNum + 1) * 12 + semi; // C3 = MIDI 48, A4 = 69
      const freq  = 440 * Math.pow(2, (midi - 69) / 12);
      const label = NOTE_NAMES[semi] + octaveNum;
      const black = IS_BLACK[semi];

      noteFreqMap.set(label, freq);

      if (black) {
        const leftPx = (oct * 7 + BLACK_WHITES_BEFORE[semi]) * WHITE_KEY_W - BLACK_KEY_W / 2;
        notes.push({ label, freq, black, leftPx });
      } else {
        notes.push({ label, freq, black, whitePos: whiteCount++ });
      }
    }
  }
  return notes;
}

// ── Render keyboard ────────────────────────────────────────────────────────────

function buildKeyboard(notes) {
  const keyboard = document.getElementById('keyboard');
  for (const note of notes) {
    if (note.black) continue;
    keyboard.appendChild(makeKeyElement(note));
  }
  for (const note of notes) {
    if (!note.black) continue;
    const el = makeKeyElement(note);
    el.style.left = note.leftPx + 'px';
    keyboard.appendChild(el);
  }
}

function makeKeyElement(note) {
  const el = document.createElement('div');
  el.className     = note.black ? 'key key-black' : 'key key-white';
  el.dataset.freq  = note.freq.toFixed(4);
  el.dataset.label = note.label;
  el.setAttribute('role',       'button');
  el.setAttribute('aria-label', note.label + ' key');
  el.setAttribute('tabindex',   '0');

  const span = document.createElement('span');
  span.className = 'note-label';
  span.textContent = note.label;
  span.setAttribute('aria-hidden', 'true');
  el.appendChild(span);

  noteElementMap.set(note.label, el);
  return el;
}

// ── Audio context ──────────────────────────────────────────────────────────────

let audioCtx = null;

function getCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

// ── Manual piano playback ──────────────────────────────────────────────────────

let activeOsc   = null;
let activeGain  = null;
let activeKeyEl = null;

function playNote(keyEl) {
  if (!keyEl || keyEl === activeKeyEl) return;
  stopNote(true);

  const ctx    = getCtx();
  const freq   = parseFloat(keyEl.dataset.freq);
  const volume = document.getElementById('volumeSlider').value / 100;
  const wave   = document.getElementById('waveformSelect').value;

  const osc  = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type            = wave;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 0.008);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();

  activeOsc   = osc;
  activeGain  = gain;
  activeKeyEl = keyEl;
  keyEl.classList.add('active');
  document.getElementById('currentNote').textContent = keyEl.dataset.label;
}

function stopNote(immediate = false) {
  if (!activeOsc) return;
  const ctx  = audioCtx;
  const osc  = activeOsc;
  const gain = activeGain;

  if (activeKeyEl) { activeKeyEl.classList.remove('active'); activeKeyEl = null; }
  document.getElementById('currentNote').textContent = '—';
  activeOsc = null; activeGain = null;

  const now = ctx.currentTime;
  gain.gain.cancelScheduledValues(now);

  let stopAt;
  if (immediate) {
    gain.gain.setTargetAtTime(0, now, 0.004); stopAt = now + 0.04;
  } else {
    const sustain = document.getElementById('sustainToggle').checked;
    if (sustain) { gain.gain.setTargetAtTime(0, now, 0.30); stopAt = now + 2.0; }
    else         { gain.gain.setTargetAtTime(0, now, 0.015); stopAt = now + 0.15; }
  }
  try { osc.stop(stopAt); } catch (_) {}
}

// ── Mouse / touch / keyboard interaction ──────────────────────────────────────

let mouseHeld = false;

function setupInteraction() {
  const keyboard = document.getElementById('keyboard');

  keyboard.addEventListener('mousedown', e => {
    if (marioPlaying) return;
    const key = e.target.closest('.key');
    if (!key) return;
    mouseHeld = true;
    playNote(key);
  });

  window.addEventListener('mousemove', e => {
    if (!mouseHeld) return;
    const el  = document.elementFromPoint(e.clientX, e.clientY);
    const key = el ? el.closest('.key') : null;
    if (key && key !== activeKeyEl) playNote(key);
  });

  window.addEventListener('mouseup', () => {
    if (mouseHeld) { stopNote(); mouseHeld = false; }
  });

  keyboard.addEventListener('selectstart', e => e.preventDefault());

  keyboard.addEventListener('touchstart', e => {
    if (marioPlaying) return;
    e.preventDefault();
    const key = keyFromTouch(e.changedTouches[0]);
    if (key) playNote(key);
  }, { passive: false });

  keyboard.addEventListener('touchmove', e => {
    e.preventDefault();
    const key = keyFromTouch(e.changedTouches[0]);
    if (key && key !== activeKeyEl) playNote(key);
  }, { passive: false });

  keyboard.addEventListener('touchend', e => {
    e.preventDefault(); stopNote();
  }, { passive: false });

  keyboard.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const key = e.target.closest('.key');
    if (!key) return;
    e.preventDefault(); playNote(key);
  });

  keyboard.addEventListener('keyup', e => {
    if (e.key === 'Enter' || e.key === ' ') stopNote();
  });
}

function keyFromTouch(touch) {
  const el = document.elementFromPoint(touch.clientX, touch.clientY);
  return el ? el.closest('.key') : null;
}

// ── Piano controls ─────────────────────────────────────────────────────────────

function setupControls() {
  const slider    = document.getElementById('volumeSlider');
  const display   = document.getElementById('volumeDisplay');
  const showNames = document.getElementById('showNamesToggle');
  const keyboard  = document.getElementById('keyboard');

  slider.addEventListener('input', () => { display.textContent = slider.value + '%'; });
  showNames.addEventListener('change', () => {
    keyboard.classList.toggle('show-names', showNames.checked);
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// ── DRUM MACHINE ─────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────

// Rows: [kick, snare, hi-hat, open-hat], 16 steps each
const DRUM_PATTERNS = [
  {
    name: 'Rock',
    steps: [
      [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
      [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
      [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,1],
    ],
  },
  {
    name: 'Funk',
    steps: [
      [1,0,0,1, 0,0,0,0, 1,0,0,1, 0,0,0,0],
      [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
      [0,0,0,0, 0,0,0,0, 0,0,0,1, 0,0,0,0],
    ],
  },
  {
    name: 'Bossa Nova',
    steps: [
      [1,0,1,0, 0,1,0,0, 1,0,1,0, 0,1,0,0],
      [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
      [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    ],
  },
  {
    name: 'Electronic',
    steps: [
      [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,1,0],
      [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      [0,1,0,1, 0,1,0,1, 0,1,0,1, 0,1,0,1],
      [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,1],
    ],
  },
  {
    name: 'Hip Hop',
    steps: [
      [1,0,0,0, 0,0,1,0, 0,0,1,0, 0,0,0,0],
      [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      [1,0,1,1, 0,1,0,1, 1,0,1,1, 0,1,0,1],
      [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    ],
  },
];

// ── Drum synthesis ─────────────────────────────────────────────────────────────

function scheduleKick(ctx, time, vol) {
  const osc  = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(160, time);
  osc.frequency.exponentialRampToValueAtTime(30, time + 0.5);
  gain.gain.setValueAtTime(vol, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.5);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(time); osc.stop(time + 0.5);
}

function scheduleSnare(ctx, time, vol) {
  // Noise component
  const len  = Math.floor(ctx.sampleRate * 0.15);
  const buf  = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  const nf = ctx.createBiquadFilter();
  nf.type = 'highpass'; nf.frequency.value = 1200;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(vol, time);
  ng.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
  noise.connect(nf); nf.connect(ng); ng.connect(ctx.destination);
  noise.start(time); noise.stop(time + 0.15);

  // Tonal snap
  const osc = ctx.createOscillator();
  const og  = ctx.createGain();
  osc.type = 'triangle'; osc.frequency.value = 200;
  og.gain.setValueAtTime(0.5 * vol, time);
  og.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
  osc.connect(og); og.connect(ctx.destination);
  osc.start(time); osc.stop(time + 0.08);
}

function scheduleHihat(ctx, time, vol, open) {
  const duration = open ? 0.35 : 0.05;
  const len  = Math.floor(ctx.sampleRate * duration);
  const buf  = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass'; f.frequency.value = 10000; f.Q.value = 0.5;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.4 * vol, time);
  g.gain.exponentialRampToValueAtTime(0.001, time + duration);
  noise.connect(f); f.connect(g); g.connect(ctx.destination);
  noise.start(time); noise.stop(time + duration);
}

// ── Drum sequencer ─────────────────────────────────────────────────────────────

let drumPlaying     = false;
let drumIntervalId  = null;
let drumNextTime    = 0;
let drumCurrentStep = 0;
const DRUM_LOOKAHEAD = 0.12; // seconds to schedule ahead
const DRUM_TICK_MS   = 25;   // scheduler interval

function startDrums() {
  if (drumPlaying) return;
  drumPlaying     = true;
  drumCurrentStep = 0;
  drumNextTime    = getCtx().currentTime;
  drumIntervalId  = setInterval(drumTick, DRUM_TICK_MS);
}

function stopDrums() {
  if (!drumPlaying) return;
  drumPlaying = false;
  clearInterval(drumIntervalId);
  drumIntervalId = null;
  document.querySelectorAll('.drum-step.playing').forEach(c => c.classList.remove('playing'));
}

function drumTick() {
  const ctx     = getCtx();
  const bpm     = parseInt(document.getElementById('drumBpm').value);
  const stepDur = 60 / bpm / 4; // sixteenth-note duration in seconds

  while (drumNextTime < ctx.currentTime + DRUM_LOOKAHEAD) {
    scheduleDrumStep(drumCurrentStep, drumNextTime);
    drumCurrentStep = (drumCurrentStep + 1) % 16;
    drumNextTime   += stepDur;
  }
}

function scheduleDrumStep(step, time) {
  const ctx    = getCtx();
  const patIdx = parseInt(document.getElementById('drumPattern').value);
  const vol    = document.getElementById('drumVolume').value / 100;
  const pat    = DRUM_PATTERNS[patIdx];
  const [kick, snare, hihat, openhat] = pat.steps;

  if (kick[step])    scheduleKick(ctx, time, vol);
  if (snare[step])   scheduleSnare(ctx, time, vol);
  if (openhat[step]) scheduleHihat(ctx, time, vol, true);
  else if (hihat[step]) scheduleHihat(ctx, time, vol, false);

  // Sync visual playhead with audio clock
  const delay = Math.max(0, (time - ctx.currentTime) * 1000);
  setTimeout(() => {
    document.querySelectorAll('.drum-step.playing').forEach(c => c.classList.remove('playing'));
    document.querySelectorAll(`.drum-step[data-step="${step}"]`).forEach(c => c.classList.add('playing'));
  }, delay);
}

// ── Drum grid DOM ──────────────────────────────────────────────────────────────

function buildDrumGrid() {
  const grid = document.getElementById('drumGrid');
  const rowNames = ['Kick', 'Snare', 'Hi-hat', 'Open Hat'];

  rowNames.forEach((name, row) => {
    const rowEl = document.createElement('div');
    rowEl.className = 'drum-row';

    const label = document.createElement('span');
    label.className   = 'drum-row-label';
    label.textContent = name;
    rowEl.appendChild(label);

    for (let s = 0; s < 16; s++) {
      const cell = document.createElement('div');
      cell.className    = 'drum-step';
      cell.dataset.row  = row;
      cell.dataset.step = s;
      if (s > 0 && s % 4 === 0) cell.classList.add('beat-start');
      rowEl.appendChild(cell);
    }
    grid.appendChild(rowEl);
  });
}

function updateDrumGridPattern(patIdx) {
  const pat = DRUM_PATTERNS[patIdx];
  document.querySelectorAll('.drum-step').forEach(cell => {
    const row  = parseInt(cell.dataset.row);
    const step = parseInt(cell.dataset.step);
    cell.classList.toggle('on', !!pat.steps[row][step]);
  });
}

function setupDrums() {
  buildDrumGrid();
  updateDrumGridPattern(0);

  document.getElementById('drumPattern').addEventListener('change', function () {
    updateDrumGridPattern(parseInt(this.value));
  });

  const bpmSlider   = document.getElementById('drumBpm');
  const bpmDisplay  = document.getElementById('drumBpmDisplay');
  bpmSlider.addEventListener('input', () => { bpmDisplay.textContent = bpmSlider.value; });

  const volSlider  = document.getElementById('drumVolume');
  const volDisplay = document.getElementById('drumVolumeDisplay');
  volSlider.addEventListener('input', () => { volDisplay.textContent = volSlider.value + '%'; });

  document.getElementById('drumPlayBtn').addEventListener('click', function () {
    if (drumPlaying) {
      stopDrums();
      this.textContent = '▶ Play';
      this.classList.remove('playing');
    } else {
      startDrums();
      this.textContent = '■ Stop';
      this.classList.add('playing');
    }
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// ── MARIO AUTOPLAY ───────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────

// Super Mario Bros. main theme — [noteLabel|null, durationInQuarterNotes]
const MARIO_BPM   = 200;
const MARIO_THEME = [
  ['E5',0.5],[null,0.25],['E5',0.5],[null,0.25],['E5',0.5],[null,0.25],
  ['C5',0.5],['E5',1],
  ['G5',1.5],[null,0.5],
  ['G4',1.5],[null,0.5],

  ['C5',1.5],[null,0.5],
  ['G4',1.5],[null,0.5],
  ['E4',1.5],[null,0.5],

  ['A4',1],['B4',1],['A#4',0.5],['A4',1],
  ['G4',0.667],['E5',0.667],['G5',0.667],

  ['A5',1],['F5',0.5],['G5',0.5],[null,0.5],
  ['E5',1],['C5',0.5],['D5',0.5],['B4',1.5],[null,0.5],
];

let marioPlaying    = false;
let marioTimeouts   = [];
let marioOscillators = [];

function playMario() {
  if (marioPlaying) { stopMario(); return; }
  stopNote(true);

  marioPlaying = true;
  const btn = document.getElementById('marioBtn');
  btn.textContent = '⏹ Stop Mario';
  btn.classList.add('playing');

  const ctx          = getCtx();
  const beatDuration = 60 / MARIO_BPM;
  let   scheduleTime = ctx.currentTime + 0.05;

  for (const [label, beats] of MARIO_THEME) {
    const duration     = beats * beatDuration;
    const noteDuration = duration * 0.88; // small articulation gap

    if (label) scheduleMarioNote(label, scheduleTime, noteDuration);
    scheduleTime += duration;
  }

  // Reset button state when the song finishes
  const endMs = (scheduleTime - ctx.currentTime) * 1000;
  marioTimeouts.push(setTimeout(() => {
    marioPlaying = false;
    marioOscillators = [];
    btn.textContent = '🎮 Play Mario';
    btn.classList.remove('playing');
    document.getElementById('currentNote').textContent = '—';
  }, endMs));
}

function scheduleMarioNote(label, startTime, duration) {
  const ctx  = getCtx();
  const freq = noteFreqMap.get(label);
  if (!freq) return;

  const vol  = document.getElementById('volumeSlider').value / 100;
  const wave = document.getElementById('waveformSelect').value;

  const osc  = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type            = wave;
  osc.frequency.value = freq;

  gain.gain.setValueAtTime(0, startTime);
  gain.gain.linearRampToValueAtTime(vol, startTime + 0.008);
  gain.gain.setValueAtTime(vol, startTime + duration - 0.02);
  gain.gain.linearRampToValueAtTime(0, startTime + duration);

  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.01);
  marioOscillators.push(osc);

  // Visual: highlight the corresponding piano key
  const keyEl = noteElementMap.get(label);
  if (!keyEl) return;

  const startMs = Math.max(0, (startTime - ctx.currentTime) * 1000);
  const endMs   = startMs + duration * 1000;

  marioTimeouts.push(
    setTimeout(() => {
      keyEl.classList.add('active');
      document.getElementById('currentNote').textContent = label;
    }, startMs),
    setTimeout(() => {
      keyEl.classList.remove('active');
    }, endMs)
  );
}

function stopMario() {
  if (!marioPlaying) return;
  marioPlaying = false;
  marioTimeouts.forEach(t => clearTimeout(t));
  marioTimeouts   = [];
  marioOscillators.forEach(osc => { try { osc.stop(); } catch (_) {} });
  marioOscillators = [];
  document.querySelectorAll('.key.active').forEach(k => k.classList.remove('active'));
  document.getElementById('currentNote').textContent = '—';
  const btn = document.getElementById('marioBtn');
  btn.textContent = '🎮 Play Mario';
  btn.classList.remove('playing');
}

function setupMario() {
  document.getElementById('marioBtn').addEventListener('click', playMario);
}

// ── Bootstrap ─────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  const notes = buildNotes();
  buildKeyboard(notes);
  setupInteraction();
  setupControls();
  setupDrums();
  setupMario();
});
