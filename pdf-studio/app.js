/* ==========================================================================
   BassSheet Studio — Standalone Vector PDF Generator for Bassists
   6 Sheet Types: Horizontal Necks, Staff+TAB, Staff Only, TAB Only,
   Vertical Boxes, Practice Log. 100% offline, zero dependencies.
   ========================================================================== */

(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. MUSIC DATA & TUNINGS
  // --------------------------------------------------------------------------
  const NAMES_IT = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'Sib', 'Si'];
  const NAMES_EN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

  // Strings ordered top-to-bottom (highest pitch to lowest pitch, like TAB)
  const TUNINGS = {
    '4-std': [
      { it: 'Sol', en: 'G', num: '1ª', pc: 7, midi: 43 },
      { it: 'Re',  en: 'D', num: '2ª', pc: 2, midi: 38 },
      { it: 'La',  en: 'A', num: '3ª', pc: 9, midi: 33 },
      { it: 'Mi',  en: 'E', num: '4ª', pc: 4, midi: 28 },
    ],
    '4-dropd': [
      { it: 'Sol', en: 'G', num: '1ª', pc: 7, midi: 43 },
      { it: 'Re',  en: 'D', num: '2ª', pc: 2, midi: 38 },
      { it: 'La',  en: 'A', num: '3ª', pc: 9, midi: 33 },
      { it: 'Re',  en: 'D', num: '4ª', pc: 2, midi: 26 },
    ],
    '4-eb': [
      { it: 'Solb', en: 'Gb', num: '1ª', pc: 6, midi: 42 },
      { it: 'Reb',  en: 'Db', num: '2ª', pc: 1, midi: 37 },
      { it: 'Lab',  en: 'Ab', num: '3ª', pc: 8, midi: 32 },
      { it: 'Mib',  en: 'Eb', num: '4ª', pc: 3, midi: 27 },
    ],
    '5-std': [
      { it: 'Sol', en: 'G', num: '1ª', pc: 7, midi: 43 },
      { it: 'Re',  en: 'D', num: '2ª', pc: 2, midi: 38 },
      { it: 'La',  en: 'A', num: '3ª', pc: 9, midi: 33 },
      { it: 'Mi',  en: 'E', num: '4ª', pc: 4, midi: 28 },
      { it: 'Si',  en: 'B', num: '5ª', pc: 11, midi: 23 },
    ],
    '6-std': [
      { it: 'Do',  en: 'C', num: '1ª', pc: 0, midi: 48 },
      { it: 'Sol', en: 'G', num: '2ª', pc: 7, midi: 43 },
      { it: 'Re',  en: 'D', num: '3ª', pc: 2, midi: 38 },
      { it: 'La',  en: 'A', num: '4ª', pc: 9, midi: 33 },
      { it: 'Mi',  en: 'E', num: '5ª', pc: 4, midi: 28 },
      { it: 'Si',  en: 'B', num: '6ª', pc: 11, midi: 23 },
    ],
  };

  const SCALES = {
    phrygian:   [[0,'1','root'], [1,'b2','accent'], [3,'b3','scale'], [5,'4','scale'], [7,'5','scale'], [8,'b6','scale'], [10,'b7','scale']],
    major:      [[0,'1','root'], [2,'2','scale'], [4,'3','accent'], [5,'4','scale'], [7,'5','scale'], [9,'6','scale'], [11,'7','scale']],
    minor:      [[0,'1','root'], [2,'2','scale'], [3,'b3','accent'], [5,'4','scale'], [7,'5','scale'], [8,'b6','scale'], [10,'b7','scale']],
    dorian:     [[0,'1','root'], [2,'2','scale'], [3,'b3','scale'], [5,'4','scale'], [7,'5','scale'], [9,'6','accent'], [10,'b7','scale']],
    mixolydian: [[0,'1','root'], [2,'2','scale'], [4,'3','scale'], [5,'4','scale'], [7,'5','scale'], [9,'6','scale'], [10,'b7','accent']],
    'pent-min': [[0,'1','root'], [3,'b3','accent'], [5,'4','scale'], [7,'5','scale'], [10,'b7','scale']],
    'pent-maj': [[0,'1','root'], [2,'2','scale'], [4,'3','accent'], [7,'5','scale'], [9,'6','scale']],
    blues:      [[0,'1','root'], [3,'b3','scale'], [5,'4','scale'], [6,'b5','accent'], [7,'5','scale'], [10,'b7','scale']],
    'harm-min': [[0,'1','root'], [2,'2','scale'], [3,'b3','scale'], [5,'4','scale'], [7,'5','scale'], [8,'b6','scale'], [11,'7','accent']],
    chromatic:  [[0,'1','root'], [1,'b2','scale'], [2,'2','scale'], [3,'b3','scale'], [4,'3','scale'], [5,'4','scale'], [6,'b5','scale'], [7,'5','scale'], [8,'b6','scale'], [9,'6','scale'], [10,'b7','scale'], [11,'7','scale']],
    'arp-maj':  [[0,'1','root'], [4,'3','accent'], [7,'5','scale']],
    'arp-min':  [[0,'1','root'], [3,'b3','accent'], [7,'5','scale']],
    'arp-dim':  [[0,'1','root'], [3,'b3','accent'], [6,'b5','scale']],
    'arp-m7':   [[0,'1','root'], [3,'b3','accent'], [7,'5','scale'], [10,'b7','scale']],
    'arp-7':    [[0,'1','root'], [4,'3','accent'], [7,'5','scale'], [10,'b7','scale']],
    'arp-maj7': [[0,'1','root'], [4,'3','accent'], [7,'5','scale'], [11,'7','scale']],
  };

  // Diatonic triads of Phrygian mode (relative semitones from scale root)
  const PHRYGIAN_TRIADS = [
    { roman: 'i',    qual: 'Minore',    semi: [0, 3, 7],  degs: ['1', 'b3', '5'] },
    { roman: 'bII',  qual: 'Maggiore',  semi: [1, 5, 8],  degs: ['1', '3', '5'] },
    { roman: 'bIII', qual: 'Maggiore',  semi: [3, 7, 10], degs: ['1', '3', '5'] },
    { roman: 'iv',   qual: 'Minore',    semi: [5, 8, 0],  degs: ['1', 'b3', '5'] },
    { roman: 'v°',   qual: 'Diminuita', semi: [7, 10, 1], degs: ['1', 'b3', 'b5'] },
    { roman: 'bVI',  qual: 'Maggiore',  semi: [8, 0, 3],  degs: ['1', '3', '5'] },
    { roman: 'bvii', qual: 'Minore',    semi: [10, 1, 5], degs: ['1', 'b3', '5'] },
  ];

  // --------------------------------------------------------------------------
  // 2. AUDIO ENGINE (FOR INLINE LOOP PREVIEW WITH COUNT-IN + CLICK)
  // --------------------------------------------------------------------------
  let audioCtx = null;
  let loopTimer = null;
  let loopNeckIdx = -1;

  function ensureAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function playClick(accent = false) {
    const ctx = ensureAudio();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1150 : 780, now);
    g.gain.setValueAtTime(accent ? 0.24 : 0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  function playBass(midi, dur = 0.75) {
    const ctx = ensureAudio();
    const now = ctx.currentTime;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq, now);

    const o2g = ctx.createGain();
    o2g.gain.setValueAtTime(0.2, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(freq * 6.5, 1500), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 2.2, 200), now + 0.16);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.001, now);
    amp.gain.linearRampToValueAtTime(0.42, now + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc1.connect(filter);
    osc2.connect(o2g);
    o2g.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur + 0.04);
    osc2.stop(now + dur + 0.04);
  }

  function stopLoop() {
    if (loopTimer) {
      clearInterval(loopTimer);
      loopTimer = null;
    }
    const was = loopNeckIdx !== -1;
    loopNeckIdx = -1;
    if (was) render();
  }

  // --------------------------------------------------------------------------
  // 3. STATE
  // --------------------------------------------------------------------------
  const DRAFTS_KEY = 'basssheet_studio_drafts_v1';

  const state = {
    sheetType: 'necks', // 'necks' | 'staff-tab' | 'staff-only' | 'tab-only' | 'boxes' | 'practice-log'
    title: 'Esercizi Basso — Manici Stampabili',
    orientation: 'landscape',
    pages: 1,
    perPage: 3,
    colorMode: 'bw',
    headerMeta: true,
    footer: true,

    tuning: '4-std',
    frets: 20,
    startFret: 0,
    notation: 'it',

    content: 'blank',
    rootPc: 4,
    dotLabel: 'name',
    brush: 'auto',
    inlays: true,
    neckTab: false,
    notesLines: false,
    guideCircles: false,

    bars: 2,
    timeSig: '4/4',
    keySig: '0',
    barNumbers: false,

    previewBpm: 80,

    customTitles: {}, // idx -> string
    customDots: {},   // `${idx}-${s}-${f}` -> null | { brush, label, role }
    boxFrets: {},     // boxIdx -> string
    boxDots: {},      // `${boxIdx}-${s}-${f}` -> null | { brush }
  };

  function noteName(pc) {
    const idx = ((pc % 12) + 12) % 12;
    return state.notation === 'en' ? NAMES_EN[idx] : NAMES_IT[idx];
  }

  function getStrings() {
    return TUNINGS[state.tuning] || TUNINGS['4-std'];
  }

  function updatePageOrientationStyle() {
    let tag = document.getElementById('studio-page-style');
    if (!tag) {
      tag = document.createElement('style');
      tag.id = 'studio-page-style';
      document.head.appendChild(tag);
    }
    tag.textContent = `@page { size: A4 ${state.orientation}; margin: 6mm; }`;
  }

  // --------------------------------------------------------------------------
  // 4. COLOR PALETTE FOR PRINT DOTS
  // --------------------------------------------------------------------------
  function dotColors(role, forceEmpty = false) {
    if (forceEmpty || state.dotLabel === 'empty') {
      if (state.colorMode === 'color' && role === 'root') return { fill: '#fef3c7', stroke: '#d97706', text: '#111827' };
      if (state.colorMode === 'color' && role === 'accent') return { fill: '#ffe4e6', stroke: '#e11d48', text: '#111827' };
      return { fill: '#ffffff', stroke: '#111827', text: '#111827' };
    }
    if (state.colorMode === 'color') {
      if (role === 'root') return { fill: '#f59e0b', stroke: '#b45309', text: '#111827' };
      if (role === 'accent') return { fill: '#f43f5e', stroke: '#be123c', text: '#ffffff' };
      return { fill: '#14b8a6', stroke: '#0f766e', text: '#ffffff' };
    }
    if (role === 'root') return { fill: '#111827', stroke: '#111827', text: '#ffffff' };
    if (role === 'accent') return { fill: '#4b5563', stroke: '#111827', text: '#ffffff' };
    return { fill: '#ffffff', stroke: '#111827', text: '#111827' };
  }

  // --------------------------------------------------------------------------
  // 5. VECTOR SVG GENERATOR A: HORIZONTAL BASS NECK
  // --------------------------------------------------------------------------
  function getAutoNeckDot(neckIdx, pc) {
    if (state.content === 'blank') return null;
    if (state.content === 'root') {
      return pc === state.rootPc ? { role: 'root', label: noteName(pc), deg: '1' } : null;
    }
    if (state.content === 'triads-phrygian') {
      const t = PHRYGIAN_TRIADS[neckIdx % 7];
      const pcs = t.semi.map((s) => (state.rootPc + s) % 12);
      const pos = pcs.indexOf(pc);
      if (pos === -1) return null;
      const role = pos === 0 ? 'root' : pos === 1 ? 'accent' : 'scale';
      return { role, label: noteName(pc), deg: t.degs[pos] };
    }
    const sc = SCALES[state.content];
    if (sc) {
      const found = sc.find(([semi]) => (state.rootPc + semi) % 12 === pc);
      if (found) return { role: found[2], label: noteName(pc), deg: found[1] };
    }
    return null;
  }

  function resolveNeckDot(neckIdx, s, f, pc) {
    const key = `${neckIdx}-${s}-${f}`;
    if (Object.prototype.hasOwnProperty.call(state.customDots, key)) {
      const c = state.customDots[key];
      if (!c) return null;
      if (c.brush === 'empty') return { role: 'scale', label: '', deg: '', forceEmpty: true };
      if (c.brush === 'root') return { role: 'root', label: noteName(pc), deg: '1' };
      if (c.brush.startsWith('f')) return { role: 'root', label: c.brush.slice(1), deg: c.brush.slice(1) };
      return { role: pc === state.rootPc ? 'root' : 'scale', label: noteName(pc), deg: noteName(pc) };
    }
    return getAutoNeckDot(neckIdx, pc);
  }

  function buildNeckSvg(neckIdx, overrideOpts = null) {
    const strSet = getStrings();
    const numStrings = strSet.length;
    const frets = overrideOpts ? overrideOpts.frets : state.frets;
    const startFret = overrideOpts ? overrideOpts.startFret : state.startFret;
    const includeOpen = startFret === 0;
    const firstFret = includeOpen ? 0 : startFret;
    const lastFret = includeOpen ? frets : startFret + frets - 1;
    const fretList = [];
    for (let f = firstFret; f <= lastFret; f++) fretList.push(f);

    const W = 1040;
    const padX = 16;
    const labelW = 44;
    const topNumsH = 21;
    const stringGap = numStrings === 6 ? 20 : numStrings === 5 ? 23 : 26;
    const boardTop = topNumsH + 8;
    const boardH = (numStrings - 1) * stringGap + 24;
    const showTab = overrideOpts ? false : state.neckTab;
    const tabGap = showTab ? 14 : 0;
    const tabH = showTab ? (numStrings - 1) * 10.5 + 12 : 0;
    const H = boardTop + boardH + 8 + tabGap + tabH;

    const gridX = padX + labelW;
    const gridW = W - gridX - padX;
    const colW = gridW / fretList.length;

    const boldFrets = new Set([3, 5, 7, 9, 12, 15, 17, 19, 21, 24]);
    const singleInlays = new Set([3, 5, 7, 9, 15, 17, 19, 21]);
    const doubleInlays = new Set([12, 24]);

    let svg = `<svg class="sheet-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;

    // Outer frame
    svg += `<rect x="4" y="2" width="${W - 8}" height="${boardTop + boardH + 5}" rx="11" fill="#ffffff" stroke="#94a3b8" stroke-width="1.2"/>`;

    // Fretboard box
    const fbInnerX = includeOpen ? gridX + colW : gridX;
    const fbInnerW = includeOpen ? gridW - colW : gridW;
    svg += `<rect x="${fbInnerX}" y="${boardTop}" width="${fbInnerW}" height="${boardH}" rx="4" fill="#ffffff" stroke="#334155" stroke-width="1.45"/>`;

    // Inlays
    if (state.inlays) {
      const midY = boardTop + boardH / 2;
      fretList.forEach((f, idx) => {
        if (f === 0) return;
        const cx = gridX + idx * colW + colW / 2;
        if (singleInlays.has(f)) {
          svg += `<circle cx="${cx}" cy="${midY}" r="4.5" fill="#cbd5e1"/>`;
        } else if (doubleInlays.has(f)) {
          svg += `<circle cx="${cx}" cy="${boardTop + boardH * 0.27}" r="4.5" fill="#cbd5e1"/>`;
          svg += `<circle cx="${cx}" cy="${boardTop + boardH * 0.73}" r="4.5" fill="#cbd5e1"/>`;
        }
      });
    }

    // Fret numbers + crisp fret wires
    fretList.forEach((f, idx) => {
      const xLeft = gridX + idx * colW;
      const cx = xLeft + colW / 2;
      const isBold = boldFrets.has(f);
      svg += `<text x="${cx}" y="${topNumsH}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="${isBold ? 12.5 : 11}" font-weight="${isBold ? 800 : 600}" fill="${isBold ? '#111827' : '#475569'}">${f}</text>`;
      if (idx > 0) {
        const isNut = f === 1;
        svg += `<line x1="${xLeft}" y1="${boardTop}" x2="${xLeft}" y2="${boardTop + boardH}" stroke="${isNut ? '#111827' : '#475569'}" stroke-width="${isNut ? 4.4 : 1.45}"/>`;
      } else if (f === 1) {
        svg += `<line x1="${xLeft}" y1="${boardTop}" x2="${xLeft}" y2="${boardTop + boardH}" stroke="#111827" stroke-width="4.4"/>`;
      }
    });

    // Uniform dark crisp strings + labels
    const stringYs = [];
    for (let s = 0; s < numStrings; s++) {
      const y = boardTop + 12 + s * stringGap;
      stringYs.push(y);
      const sObj = strSet[s];
      const lbl = state.notation === 'en' ? sObj.en : state.notation === 'num' ? sObj.num : sObj.it;
      svg += `<text x="${padX + labelW / 2 - 4}" y="${y + 4}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="${lbl.length > 3 ? 10.5 : 12}" font-weight="800" fill="#111827">${lbl}</text>`;
      if (includeOpen) {
        svg += `<line x1="${gridX + 4}" y1="${y}" x2="${fbInnerX}" y2="${y}" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="3 3"/>`;
      }
      svg += `<line x1="${fbInnerX}" y1="${y}" x2="${gridX + gridW}" y2="${y}" stroke="#1f2937" stroke-width="1.65"/>`;
    }

    // Dots & interactive hit zones (including open strings!)
    const dotR = Math.min(11.5, Math.max(7.5, colW * 0.34));
    for (let s = 0; s < numStrings; s++) {
      const y = stringYs[s];
      const sObj = strSet[s];

      if (!overrideOpts) {
        // Clickable string label for open string (f=0)
        const openDot = resolveNeckDot(neckIdx, s, 0, sObj.pc);
        if (!includeOpen && openDot) {
          const cols = dotColors(openDot.role, openDot.forceEmpty);
          const lbl = state.notation === 'en' ? sObj.en : state.notation === 'num' ? sObj.num : sObj.it;
          svg += `<circle cx="${padX + labelW / 2 - 4}" cy="${y}" r="11.5" fill="${cols.fill}" stroke="${cols.stroke}" stroke-width="1.6"/>`;
          if (!openDot.forceEmpty) {
            svg += `<text x="${padX + labelW / 2 - 4}" y="${y + 3.8}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="${lbl.length > 2 ? 9 : 10.5}" font-weight="800" fill="${cols.text}">${lbl}</text>`;
          }
        }
        svg += `<rect class="svg-hit" data-neck="${neckIdx}" data-s="${s}" data-f="0" x="${padX - 4}" y="${y - stringGap / 2}" width="${labelW}" height="${stringGap}" fill="transparent"><title>Corda a vuoto (${noteName(sObj.pc)})</title></rect>`;
      }

      fretList.forEach((f, idx) => {
        const xLeft = gridX + idx * colW;
        const cx = xLeft + colW / 2;
        const pc = (sObj.pc + f) % 12;
        const dot = overrideOpts ? null : resolveNeckDot(neckIdx, s, f, pc);

        if (!dot && state.guideCircles && !overrideOpts) {
          svg += `<circle cx="${cx}" cy="${y}" r="${dotR * 0.86}" fill="#ffffff" stroke="#cbd5e1" stroke-width="0.9" stroke-dasharray="2 2"/>`;
        }

        if (dot) {
          const cols = dotColors(dot.role, dot.forceEmpty);
          svg += `<circle cx="${cx}" cy="${y}" r="${dotR}" fill="${cols.fill}" stroke="${cols.stroke}" stroke-width="1.6"/>`;
          if (!dot.forceEmpty && state.dotLabel !== 'empty') {
            const txt = state.dotLabel === 'degree' ? dot.deg : dot.label;
            const fs = txt.length > 2 ? dotR * 0.76 : dotR * 0.92;
            svg += `<text x="${cx}" y="${y + fs * 0.35}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="${fs.toFixed(1)}" font-weight="800" fill="${cols.text}">${txt}</text>`;
          }
        }

        if (!overrideOpts) {
          svg += `<rect class="svg-hit" data-neck="${neckIdx}" data-s="${s}" data-f="${f}" x="${xLeft}" y="${y - stringGap / 2}" width="${colW}" height="${stringGap}" fill="transparent"/>`;
        }
      });
    }

    // Optional TAB line under neck
    if (showTab) {
      const tabTop = boardTop + boardH + 8 + tabGap;
      const tabBottom = tabTop + (numStrings - 1) * 10.5;
      for (let s = 0; s < numStrings; s++) {
        const ty = tabTop + s * 10.5;
        svg += `<line x1="${gridX}" y1="${ty}" x2="${gridX + gridW}" y2="${ty}" stroke="#64748b" stroke-width="1"/>`;
      }
      svg += `<text x="${padX + labelW / 2 - 4}" y="${(tabTop + tabBottom) / 2 + 4}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="800" fill="#334155">TAB</text>`;
      [0, 0.25, 0.5, 0.75, 1].forEach((r) => {
        const bx = gridX + gridW * r;
        svg += `<line x1="${bx}" y1="${tabTop}" x2="${bx}" y2="${tabBottom}" stroke="#475569" stroke-width="${r === 0 || r === 1 ? 1.6 : 1}"/>`;
      });
    }

    svg += '</svg>';
    return svg;
  }

  // --------------------------------------------------------------------------
  // 6. VECTOR SVG GENERATOR B: BASS CLEF + KEY SIG + TIME SIG + TAB
  // --------------------------------------------------------------------------
  function drawBassClefAndKeys(leftX, staffTop, lineGap, isFirst) {
    let out = '';
    const staffBottom = staffTop + lineGap * 4;
    const cx = leftX + 10;
    const cy = staffTop + lineGap; // 4th line (F3)

    // Engraved Bass Clef
    out += `<circle cx="${cx + 2.5}" cy="${cy}" r="3.3" fill="#111827"/>`;
    out += `<path d="M ${cx + 1.5} ${cy - 0.5} C ${cx + 0.5} ${staffTop - 1}, ${cx + 15} ${staffTop - 2}, ${cx + 16.5} ${cy + 1.5} C ${cx + 18} ${cy + 8.5}, ${cx + 9.5} ${staffBottom - 5}, ${cx - 1} ${staffBottom - 1}" fill="none" stroke="#111827" stroke-width="3.1" stroke-linecap="round"/>`;
    out += `<circle cx="${cx + 22.5}" cy="${cy - 4}" r="2" fill="#111827"/>`;
    out += `<circle cx="${cx + 22.5}" cy="${cy + 4}" r="2" fill="#111827"/>`;

    let nextX = leftX + 44;

    // Key Signature (Bass Clef accurate line/space positions)
    // Line 0 = A3, 0.5 = G3, 1 = F3, 1.5 = E3, 2 = D3, 2.5 = C3, 3 = B2, 3.5 = A2
    const sharpSteps = [1, 2.5, 0.5]; // F#, C#, G#
    const flatSteps  = [3, 1.5, 3.5]; // Bb, Eb, Ab
    if (state.keySig !== '0') {
      const isSharp = state.keySig.endsWith('#');
      const count = parseInt(state.keySig, 10);
      const steps = isSharp ? sharpSteps : flatSteps;
      const sym = isSharp ? '♯' : '♭';
      for (let i = 0; i < count; i++) {
        const ky = staffTop + steps[i] * lineGap + 5;
        out += `<text x="${nextX}" y="${ky}" text-anchor="middle" font-family="Georgia, serif" font-size="16" font-weight="700" fill="#111827">${sym}</text>`;
        nextX += 11;
      }
      nextX += 6;
    }

    // Time Signature on first system
    if (isFirst && state.timeSig) {
      const [num, den] = state.timeSig.split('/');
      out += `<text x="${nextX + 6}" y="${staffTop + lineGap * 2 - 1}" text-anchor="middle" font-family="Georgia, serif" font-size="21" font-weight="800" fill="#111827">${num}</text>`;
      out += `<text x="${nextX + 6}" y="${staffBottom - 1}" text-anchor="middle" font-family="Georgia, serif" font-size="21" font-weight="800" fill="#111827">${den}</text>`;
      nextX += 24;
    }

    return { svg: out, contentStartX: nextX + 4 };
  }

  function buildStaffTabSvg(sysIdx, isFirst, isLast) {
    const numStrings = getStrings().length;
    const bars = state.bars;
    const W = 1040;
    const leftX = 34;
    const rightX = W - 16;

    const lineGap = 9.2;
    const staffTop = 24;
    const staffH = lineGap * 4;
    const staffBottom = staffTop + staffH;
    const betweenGap = 32;
    const tabLineGap = numStrings === 6 ? 8.8 : numStrings === 5 ? 9.8 : 11;
    const tabTop = staffBottom + betweenGap;
    const tabH = tabLineGap * (numStrings - 1);
    const tabBottom = tabTop + tabH;
    const H = tabBottom + 16;

    let svg = `<svg class="sheet-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;

    // Left engraved bracket
    const brX = leftX - 11;
    svg += `<line x1="${brX}" y1="${staffTop - 4}" x2="${brX}" y2="${tabBottom + 4}" stroke="#111827" stroke-width="4"/>`;
    svg += `<path d="M ${brX - 1.5} ${staffTop - 4} Q ${brX + 9} ${staffTop - 5} ${brX + 14} ${staffTop - 10}" fill="none" stroke="#111827" stroke-width="2.3" stroke-linecap="round"/>`;
    svg += `<path d="M ${brX - 1.5} ${tabBottom + 4} Q ${brX + 9} ${tabBottom + 5} ${brX + 14} ${tabBottom + 10}" fill="none" stroke="#111827" stroke-width="2.3" stroke-linecap="round"/>`;
    svg += `<line x1="${leftX}" y1="${staffTop}" x2="${leftX}" y2="${tabBottom}" stroke="#111827" stroke-width="1.6"/>`;

    // 5 lines of Bass Staff
    for (let i = 0; i < 5; i++) {
      const y = staffTop + i * lineGap;
      svg += `<line x1="${leftX}" y1="${y}" x2="${rightX}" y2="${y}" stroke="#1f2937" stroke-width="1.15"/>`;
    }

    const head = drawBassClefAndKeys(leftX, staffTop, lineGap, isFirst);
    svg += head.svg;

    // TAB lines
    for (let s = 0; s < numStrings; s++) {
      const y = tabTop + s * tabLineGap;
      svg += `<line x1="${leftX}" y1="${y}" x2="${rightX}" y2="${y}" stroke="#1f2937" stroke-width="1.2"/>`;
    }

    // T A B vertical letters
    const tabCenterY = tabTop + tabH / 2;
    const tabFont = Math.min(12, Math.max(9, tabH / 3.1));
    const tabStep = tabH / 3.2;
    ['T', 'A', 'B'].forEach((ch, idx) => {
      svg += `<text x="${leftX + 17}" y="${tabCenterY + (idx - 1) * tabStep + tabFont * 0.35}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="${tabFont.toFixed(1)}" font-weight="800" fill="#111827">${ch}</text>`;
    });

    // Barlines & optional bar numbers
    if (bars > 0) {
      const usableW = rightX - head.contentStartX;
      if (state.barNumbers) {
        const startBarNum = sysIdx * bars + 1;
        for (let b = 0; b < bars; b++) {
          const bx = b === 0 ? leftX + 2 : head.contentStartX + (usableW * b) / bars + 4;
          svg += `<text x="${bx}" y="${staffTop - 7}" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" font-weight="700" fill="#64748b">${startBarNum + b}</text>`;
        }
      }
      for (let b = 1; b < bars; b++) {
        const bx = head.contentStartX + (usableW * b) / bars;
        svg += `<line x1="${bx}" y1="${staffTop}" x2="${bx}" y2="${staffBottom}" stroke="#111827" stroke-width="1.35"/>`;
        svg += `<line x1="${bx}" y1="${tabTop}" x2="${bx}" y2="${tabBottom}" stroke="#111827" stroke-width="1.35"/>`;
      }
    }

    // Right barline
    if (isLast) {
      svg += `<line x1="${rightX - 5.5}" y1="${staffTop}" x2="${rightX - 5.5}" y2="${staffBottom}" stroke="#111827" stroke-width="1.3"/>`;
      svg += `<line x1="${rightX - 1.5}" y1="${staffTop}" x2="${rightX - 1.5}" y2="${staffBottom}" stroke="#111827" stroke-width="3.6"/>`;
      svg += `<line x1="${rightX - 5.5}" y1="${tabTop}" x2="${rightX - 5.5}" y2="${tabBottom}" stroke="#111827" stroke-width="1.3"/>`;
      svg += `<line x1="${rightX - 1.5}" y1="${tabTop}" x2="${rightX - 1.5}" y2="${tabBottom}" stroke="#111827" stroke-width="3.6"/>`;
    } else {
      svg += `<line x1="${rightX}" y1="${staffTop}" x2="${rightX}" y2="${staffBottom}" stroke="#111827" stroke-width="1.6"/>`;
      svg += `<line x1="${rightX}" y1="${tabTop}" x2="${rightX}" y2="${tabBottom}" stroke="#111827" stroke-width="1.6"/>`;
    }

    svg += '</svg>';
    return svg;
  }

  function buildStaffOnlySvg(sysIdx, isFirst, isLast) {
    const bars = state.bars;
    const W = 1040;
    const leftX = 18;
    const rightX = W - 16;
    const lineGap = 9.5;
    const staffTop = 20;
    const staffBottom = staffTop + lineGap * 4;
    const H = staffBottom + 18;

    let svg = `<svg class="sheet-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;
    svg += `<line x1="${leftX}" y1="${staffTop}" x2="${leftX}" y2="${staffBottom}" stroke="#111827" stroke-width="1.5"/>`;
    for (let i = 0; i < 5; i++) {
      const y = staffTop + i * lineGap;
      svg += `<line x1="${leftX}" y1="${y}" x2="${rightX}" y2="${y}" stroke="#1f2937" stroke-width="1.15"/>`;
    }

    const head = drawBassClefAndKeys(leftX, staffTop, lineGap, isFirst);
    svg += head.svg;

    if (bars > 0) {
      const usableW = rightX - head.contentStartX;
      if (state.barNumbers) {
        const startNum = sysIdx * bars + 1;
        for (let b = 0; b < bars; b++) {
          const bx = b === 0 ? leftX + 2 : head.contentStartX + (usableW * b) / bars + 4;
          svg += `<text x="${bx}" y="${staffTop - 6}" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" font-weight="700" fill="#64748b">${startNum + b}</text>`;
        }
      }
      for (let b = 1; b < bars; b++) {
        const bx = head.contentStartX + (usableW * b) / bars;
        svg += `<line x1="${bx}" y1="${staffTop}" x2="${bx}" y2="${staffBottom}" stroke="#111827" stroke-width="1.35"/>`;
      }
    }

    if (isLast) {
      svg += `<line x1="${rightX - 5.5}" y1="${staffTop}" x2="${rightX - 5.5}" y2="${staffBottom}" stroke="#111827" stroke-width="1.3"/>`;
      svg += `<line x1="${rightX - 1.5}" y1="${staffTop}" x2="${rightX - 1.5}" y2="${staffBottom}" stroke="#111827" stroke-width="3.6"/>`;
    } else {
      svg += `<line x1="${rightX}" y1="${staffTop}" x2="${rightX}" y2="${staffBottom}" stroke="#111827" stroke-width="1.5"/>`;
    }

    svg += '</svg>';
    return svg;
  }

  function buildTabOnlySvg(sysIdx, isLast) {
    const numStrings = getStrings().length;
    const bars = state.bars;
    const W = 1040;
    const leftX = 18;
    const rightX = W - 16;
    const tabGap = numStrings === 6 ? 9.5 : numStrings === 5 ? 10.5 : 12;
    const tabTop = 18;
    const tabH = tabGap * (numStrings - 1);
    const tabBottom = tabTop + tabH;
    const H = tabBottom + 16;

    let svg = `<svg class="sheet-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;
    svg += `<line x1="${leftX}" y1="${tabTop}" x2="${leftX}" y2="${tabBottom}" stroke="#111827" stroke-width="1.6"/>`;
    for (let s = 0; s < numStrings; s++) {
      const y = tabTop + s * tabGap;
      svg += `<line x1="${leftX}" y1="${y}" x2="${rightX}" y2="${y}" stroke="#1f2937" stroke-width="1.2"/>`;
    }
    const tabCenterY = tabTop + tabH / 2;
    const tabFont = Math.min(13, Math.max(9.5, tabH / 3.1));
    const tabStep = tabH / 3.2;
    ['T', 'A', 'B'].forEach((ch, idx) => {
      svg += `<text x="${leftX + 17}" y="${tabCenterY + (idx - 1) * tabStep + tabFont * 0.35}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="${tabFont.toFixed(1)}" font-weight="800" fill="#111827">${ch}</text>`;
    });

    const startX = leftX + 36;
    if (bars > 0) {
      const usableW = rightX - startX;
      if (state.barNumbers) {
        const startNum = sysIdx * bars + 1;
        for (let b = 0; b < bars; b++) {
          const bx = b === 0 ? leftX + 2 : startX + (usableW * b) / bars + 4;
          svg += `<text x="${bx}" y="${tabTop - 5}" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" font-weight="700" fill="#64748b">${startNum + b}</text>`;
        }
      }
      for (let b = 1; b < bars; b++) {
        const bx = startX + (usableW * b) / bars;
        svg += `<line x1="${bx}" y1="${tabTop}" x2="${bx}" y2="${tabBottom}" stroke="#111827" stroke-width="1.35"/>`;
      }
    }

    if (isLast) {
      svg += `<line x1="${rightX - 5.5}" y1="${tabTop}" x2="${rightX - 5.5}" y2="${tabBottom}" stroke="#111827" stroke-width="1.3"/>`;
      svg += `<line x1="${rightX - 1.5}" y1="${tabTop}" x2="${rightX - 1.5}" y2="${tabBottom}" stroke="#111827" stroke-width="3.6"/>`;
    } else {
      svg += `<line x1="${rightX}" y1="${tabTop}" x2="${rightX}" y2="${tabBottom}" stroke="#111827" stroke-width="1.6"/>`;
    }

    svg += '</svg>';
    return svg;
  }

  // --------------------------------------------------------------------------
  // 7. VECTOR SVG GENERATOR C: VERTICAL CHORD / SCALE BOX (5 FRETS)
  // --------------------------------------------------------------------------
  function buildVerticalBoxSvg(boxIdx) {
    // Strings left-to-right: lowest to highest (Mi, La, Re, Sol)
    const strSet = [...getStrings()].reverse();
    const nStr = strSet.length;
    const nFrets = 5;
    const W = 220;
    const H = 185;
    const padX = 28;
    const topY = 30;
    const botY = 166;
    const gridW = W - padX * 2;
    const gridH = botY - topY;
    const sGap = gridW / (nStr - 1);
    const fGap = gridH / nFrets;

    let svg = `<svg class="sheet-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;

    // Nut line
    svg += `<line x1="${padX}" y1="${topY}" x2="${W - padX}" y2="${topY}" stroke="#111827" stroke-width="4.2"/>`;

    // Horizontal fret wires
    for (let f = 1; f <= nFrets; f++) {
      const y = topY + f * fGap;
      svg += `<line x1="${padX}" y1="${y}" x2="${W - padX}" y2="${y}" stroke="#475569" stroke-width="1.4"/>`;
    }

    // Vertical strings + bottom labels
    for (let s = 0; s < nStr; s++) {
      const x = padX + s * sGap;
      svg += `<line x1="${x}" y1="${topY}" x2="${x}" y2="${botY}" stroke="#1f2937" stroke-width="1.65"/>`;
      const lbl = state.notation === 'en' ? strSet[s].en : state.notation === 'num' ? strSet[s].num : strSet[s].it;
      svg += `<text x="${x}" y="${botY + 14}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="800" fill="#111827">${lbl}</text>`;

      // Open string clickable slot above nut (f = 0)
      const openKey = `${boxIdx}-${s}-0`;
      if (state.boxDots[openKey]) {
        svg += `<circle cx="${x}" cy="${topY - 13}" r="6.5" fill="#ffffff" stroke="#111827" stroke-width="1.8"/>`;
      }
      svg += `<rect class="svg-hit" data-box="${boxIdx}" data-bs="${s}" data-bf="0" x="${x - sGap / 2}" y="4" width="${sGap}" height="24" fill="transparent"/>`;

      // 5 Fret slots
      for (let f = 1; f <= nFrets; f++) {
        const cy = topY + (f - 0.5) * fGap;
        const key = `${boxIdx}-${s}-${f}`;
        const mark = state.boxDots[key];
        if (mark) {
          const isEmpty = mark.brush === 'empty';
          const cols = dotColors(mark.brush === 'root' ? 'root' : 'scale', isEmpty);
          svg += `<circle cx="${x}" cy="${cy}" r="9.5" fill="${cols.fill}" stroke="${cols.stroke}" stroke-width="1.8"/>`;
          if (mark.brush.startsWith('f')) {
            svg += `<text x="${x}" y="${cy + 3.5}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="800" fill="${cols.text}">${mark.brush.slice(1)}</text>`;
          }
        }
        svg += `<rect class="svg-hit" data-box="${boxIdx}" data-bs="${s}" data-bf="${f}" x="${x - sGap / 2}" y="${topY + (f - 1) * fGap}" width="${sGap}" height="${fGap}" fill="transparent"/>`;
      }
    }

    svg += '</svg>';
    return svg;
  }

  // --------------------------------------------------------------------------
  // 8. INLINE LOOP PLAYBACK FOR HORIZONTAL NECKS
  // --------------------------------------------------------------------------
  function startNeckLoop(neckIdx) {
    stopLoop();
    const strSet = getStrings();
    const includeOpen = state.startFret === 0;
    const firstFret = includeOpen ? 0 : state.startFret;
    const lastFret = includeOpen ? state.frets : state.startFret + state.frets - 1;

    const notes = [];
    for (let s = 0; s < strSet.length; s++) {
      const fretsToCheck = includeOpen ? [] : [0];
      for (let f = firstFret; f <= lastFret; f++) fretsToCheck.push(f);
      for (const f of fretsToCheck) {
        const pc = (strSet[s].pc + f) % 12;
        if (resolveNeckDot(neckIdx, s, f, pc)) {
          notes.push({ midi: strSet[s].midi + f });
        }
      }
    }
    if (!notes.length) return;
    notes.sort((a, b) => a.midi - b.midi);
    const seq = notes.length > 2 ? [...notes, ...notes.slice(1, -1).reverse()] : notes;

    loopNeckIdx = neckIdx;
    render();
    ensureAudio();

    let step = -4; // 4-beat count-in
    const stepMs = Math.round((60 / state.previewBpm) * 1000);
    const tick = () => {
      if (step < 0) {
        playClick(step === -4);
        step++;
        return;
      }
      playClick(step % 4 === 0);
      playBass(seq[step % seq.length].midi, (stepMs / 1000) * 1.05);
      step++;
    };
    tick();
    loopTimer = setInterval(tick, stepMs);
  }

  // --------------------------------------------------------------------------
  // 9. MAIN RENDERER
  // --------------------------------------------------------------------------
  function defaultNeckTitle(idx) {
    if (state.content === 'triads-phrygian') {
      const t = PHRYGIAN_TRIADS[idx % 7];
      const pcs = t.semi.map((s) => (state.rootPc + s) % 12);
      return `${t.roman} — ${noteName(pcs[0])} ${t.qual} (${pcs.map(noteName).join(' · ')})`;
    }
    if (state.content === 'root') return `Trova tutti i ${noteName(state.rootPc)} — Esercizio ${idx + 1}`;
    if (state.content !== 'blank') {
      const sel = document.getElementById('opt-content');
      const label = sel.options[sel.selectedIndex]?.textContent || 'Scala';
      return `${label} di ${noteName(state.rootPc)} — Esercizio ${idx + 1}`;
    }
    return `Titolo esercizio ${idx + 1}…`;
  }

  function updateSidebarVisibility() {
    const t = state.sheetType;
    const isNecks = t === 'necks';
    const isStaffFamily = t === 'staff-tab' || t === 'staff-only' || t === 'tab-only';
    const isBoxes = t === 'boxes';
    const isLog = t === 'practice-log';

    document.getElementById('sec-neck-content').classList.toggle('hidden', !isNecks && !isBoxes);
    document.getElementById('sec-staff-opts').classList.toggle('hidden', !isStaffFamily);
    document.getElementById('wrap-key-sig').classList.toggle('hidden', t === 'tab-only');
    document.getElementById('wrap-frets-row').classList.toggle('hidden', !isNecks);
    document.getElementById('wrap-per-page').classList.toggle('hidden', isLog);

    // Hint text
    const hint = document.getElementById('preview-hint');
    if (isNecks) {
      hint.innerHTML = '👁️ <strong>Anteprima A4 dal vivo</strong> — Clicca sui titoli per modificarli, clicca sui tasti (o sulle corde a vuoto) per segnare note!';
    } else if (isBoxes) {
      hint.innerHTML = '👁️ <strong>Griglia Box Verticali</strong> — Clicca dentro i box (o sopra il capotasto) per disegnare accordi e diteggiature!';
    } else if (isLog) {
      hint.innerHTML = '👁️ <strong>Diario di Studio BPM</strong> — Tabella pronta per segnare i progressi settimanali + 2 manici per appunti!';
    } else {
      hint.innerHTML = '👁️ <strong>Spartito Vettoriale A4</strong> — Pronto da stampare o salvare in PDF con 1 clic!';
    }
  }

  function render() {
    updatePageOrientationStyle();
    updateSidebarVisibility();

    const stage = document.getElementById('pages-stage');
    const t = state.sheetType;
    const today = new Date().toLocaleDateString('it-IT');

    const totalPages =
      t === 'necks' && state.content === 'triads-phrygian'
        ? Math.ceil(7 / state.perPage)
        : state.pages;
    const totalItems =
      t === 'necks' && state.content === 'triads-phrygian'
        ? 7
        : state.pages * state.perPage;

    let html = '';
    let globalIdx = 0;

    for (let p = 0; p < totalPages; p++) {
      html += `<div class="pdf-sheet ${state.orientation}">`;

      if (p === 0) {
        const metaTxt = state.headerMeta
          ? 'Nome: ______________ · Data: __________ · BPM: ______'
          : `${getStrings().length} corde · BassSheet Studio`;
        html += `
          <div class="sheet-header">
            <h2 class="sheet-title" contenteditable="true" id="editable-sheet-title">${state.title}</h2>
            <span class="sheet-meta">${metaTxt}</span>
          </div>
        `;
      }

      html += '<div class="sheet-content">';

      if (t === 'necks') {
        for (let i = 0; i < state.perPage && globalIdx < totalItems; i++) {
          const idx = globalIdx++;
          const title = state.customTitles[idx] !== undefined ? state.customTitles[idx] : defaultNeckTitle(idx);
          html += `<div class="neck-block">`;
          html += `
            <div class="neck-title-row">
              <div class="neck-title" contenteditable="true" data-title-idx="${idx}">${title}</div>
              <div style="display:flex;align-items:center;">
                <button class="neck-play-btn no-print ${loopNeckIdx === idx ? 'playing' : ''}" data-play-neck="${idx}">${loopNeckIdx === idx ? '⏹ Stop' : '▶ Loop'}</button>
                <span class="neck-meta">BPM: ______</span>
              </div>
            </div>
          `;
          html += buildNeckSvg(idx);
          if (state.notesLines) {
            html += `<div class="notes-lines"><div class="note-line"></div><div class="note-line"></div></div>`;
          }
          html += `</div>`;
        }
      } else if (t === 'staff-tab' || t === 'staff-only' || t === 'tab-only') {
        for (let i = 0; i < state.perPage && globalIdx < totalItems; i++) {
          const idx = globalIdx++;
          const isFirst = idx === 0;
          const isLast = idx === totalItems - 1;
          html += `<div class="neck-block">`;
          if (t === 'staff-tab') html += buildStaffTabSvg(idx, isFirst, isLast);
          else if (t === 'staff-only') html += buildStaffOnlySvg(idx, isFirst, isLast);
          else html += buildTabOnlySvg(idx, isLast);
          html += `</div>`;
        }
      } else if (t === 'boxes') {
        const cols = state.orientation === 'landscape' ? 4 : 3;
        html += `<div class="boxes-grid" style="grid-template-columns: repeat(${cols}, 1fr);">`;
        for (let i = 0; i < state.perPage && globalIdx < totalItems; i++) {
          const bIdx = globalIdx++;
          const bTitle = state.customTitles[`b${bIdx}`] || `Box ${bIdx + 1}`;
          const bFret = state.boxFrets[bIdx] || 'fr. ___';
          html += `
            <div class="box-card">
              <div class="box-head">
                <span class="box-title" contenteditable="true" data-title-idx="b${bIdx}">${bTitle}</span>
                <span class="box-fret" contenteditable="true" data-box-fret="${bIdx}">${bFret}</span>
              </div>
              ${buildVerticalBoxSvg(bIdx)}
            </div>
          `;
        }
        html += `</div>`;
      } else if (t === 'practice-log') {
        const rows = state.orientation === 'portrait' ? 12 : 7;
        html += `
          <table class="practice-table">
            <thead>
              <tr>
                <th style="width:12%;">Data</th>
                <th style="width:36%;">Esercizio / Scala / Triadi / Brano</th>
                <th style="width:11%;">BPM Inizio</th>
                <th style="width:11%;">BPM Fine</th>
                <th style="width:9%;">Minuti</th>
                <th style="width:21%;">Note &amp; Obiettivi</th>
              </tr>
            </thead>
            <tbody>
              ${Array.from({ length: rows }).map(() => '<tr><td></td><td></td><td></td><td></td><td></td><td></td></tr>').join('')}
            </tbody>
          </table>
          <div class="neck-block">
            <div class="neck-title-row"><div class="neck-title" contenteditable="true">Appunti sul manico 1…</div><span class="neck-meta">Tonalità: ______</span></div>
            ${buildNeckSvg(900 + p * 2, { frets: 15, startFret: 0 })}
          </div>
          <div class="neck-block">
            <div class="neck-title-row"><div class="neck-title" contenteditable="true">Appunti sul manico 2…</div><span class="neck-meta">Tonalità: ______</span></div>
            ${buildNeckSvg(901 + p * 2, { frets: 15, startFret: 0 })}
          </div>
        `;
      }

      html += '</div>';

      if (state.footer) {
        html += `
          <div class="sheet-footer">
            <span>BassSheet Studio — Foglio di studio personale</span>
            <span>Pagina ${p + 1} di ${totalPages} · ${today}</span>
          </div>
        `;
      }

      html += '</div>';
    }

    stage.innerHTML = html;

    document.getElementById('preview-badge').textContent =
      `${totalPages} ${totalPages === 1 ? 'pagina' : 'pagine'} A4 · ${state.orientation === 'landscape' ? 'Orizzontale' : 'Verticale'}`;

    // Wire interactive title edits
    const mainTitleEl = document.getElementById('editable-sheet-title');
    if (mainTitleEl) {
      mainTitleEl.addEventListener('input', () => {
        state.title = mainTitleEl.textContent;
        document.getElementById('opt-title').value = state.title;
      });
    }

    stage.querySelectorAll('[data-title-idx]').forEach((el) => {
      el.addEventListener('input', () => {
        state.customTitles[el.dataset.titleIdx] = el.textContent;
      });
    });

    stage.querySelectorAll('[data-box-fret]').forEach((el) => {
      el.addEventListener('input', () => {
        state.boxFrets[Number(el.dataset.boxFret)] = el.textContent;
      });
    });

    // Wire neck loop buttons
    stage.querySelectorAll('[data-play-neck]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.playNeck);
        if (loopNeckIdx === idx) stopLoop();
        else startNeckLoop(idx);
      });
    });

    // Wire horizontal neck fret hits
    stage.querySelectorAll('.svg-hit[data-neck]').forEach((rect) => {
      rect.addEventListener('click', () => {
        const nIdx = Number(rect.dataset.neck);
        const s = Number(rect.dataset.s);
        const f = Number(rect.dataset.f);
        const key = `${nIdx}-${s}-${f}`;
        const pc = (getStrings()[s].pc + f) % 12;
        const currentlyOn = Boolean(resolveNeckDot(nIdx, s, f, pc));
        state.customDots[key] = currentlyOn ? null : { brush: state.brush };
        render();
      });
    });

    // Wire vertical box hits
    stage.querySelectorAll('.svg-hit[data-box]').forEach((rect) => {
      rect.addEventListener('click', () => {
        const bIdx = Number(rect.dataset.box);
        const s = Number(rect.dataset.bs);
        const f = Number(rect.dataset.bf);
        const key = `${bIdx}-${s}-${f}`;
        state.boxDots[key] = state.boxDots[key] ? null : { brush: state.brush };
        render();
      });
    });
  }

  // --------------------------------------------------------------------------
  // 10. PRESETS, DRAFTS & EXPORT/IMPORT
  // --------------------------------------------------------------------------
  function syncControlsFromState() {
    document.querySelectorAll('[data-sheet-type]').forEach((b) => {
      b.classList.toggle('active', b.dataset.sheetType === state.sheetType);
    });
    document.getElementById('opt-title').value = state.title;
    document.getElementById('opt-orientation').value = state.orientation;
    document.getElementById('opt-pages').value = String(state.pages);
    document.getElementById('opt-per-page').value = String(state.perPage);
    document.getElementById('opt-color').value = state.colorMode;
    document.getElementById('opt-header-meta').checked = state.headerMeta;
    document.getElementById('opt-footer').checked = state.footer;

    document.getElementById('opt-tuning').value = state.tuning;
    document.getElementById('opt-frets').value = String(state.frets);
    document.getElementById('opt-start-fret').value = String(state.startFret);
    document.getElementById('opt-notation').value = state.notation;

    document.getElementById('opt-content').value = state.content;
    document.getElementById('opt-root').value = String(state.rootPc);
    document.getElementById('opt-dot-label').value = state.dotLabel;
    document.getElementById('opt-brush').value = state.brush;
    document.getElementById('opt-inlays').checked = state.inlays;
    document.getElementById('opt-neck-tab').checked = state.neckTab;
    document.getElementById('opt-notes-lines').checked = state.notesLines;
    document.getElementById('opt-guide-circles').checked = state.guideCircles;

    document.getElementById('opt-bars').value = String(state.bars);
    document.getElementById('opt-time-sig').value = state.timeSig;
    document.getElementById('opt-key-sig').value = state.keySig;
    document.getElementById('opt-bar-numbers').checked = state.barNumbers;
  }

  function applyPreset(id) {
    stopLoop();
    state.customTitles = {};
    state.customDots = {};
    state.boxDots = {};

    if (id === 'blank-20') {
      Object.assign(state, { sheetType: 'necks', title: 'Manici Vuoti — Basso 4 Corde (20 Tasti)', orientation: 'landscape', pages: 1, perPage: 3, frets: 20, startFret: 0, content: 'blank', colorMode: 'bw', neckTab: false, notesLines: false });
    } else if (id === 'blank-12') {
      Object.assign(state, { sheetType: 'necks', title: 'Manici Vuoti — Basso 4 Corde (12 Tasti)', orientation: 'portrait', pages: 1, perPage: 4, frets: 12, startFret: 1, content: 'blank', colorMode: 'bw', neckTab: false, notesLines: true });
    } else if (id === 'mi-frigio-fill') {
      Object.assign(state, { sheetType: 'necks', title: 'Esercizio Mi Frigio — Scrivi i nomi delle note!', orientation: 'landscape', pages: 1, perPage: 3, frets: 20, startFret: 0, content: 'phrygian', rootPc: 4, dotLabel: 'empty', colorMode: 'bw' });
    } else if (id === 'mi-frigio-triads') {
      Object.assign(state, { sheetType: 'necks', title: 'Tutte le 7 Triadi del Mi Frigio', orientation: 'portrait', pages: 2, perPage: 4, frets: 15, startFret: 0, content: 'triads-phrygian', rootPc: 4, dotLabel: 'name', colorMode: 'color' });
    } else if (id === 'staff-tab-2') {
      Object.assign(state, { sheetType: 'staff-tab', title: 'Spartito Basso — Pentagramma + TAB', orientation: 'portrait', pages: 1, perPage: 5, bars: 2, timeSig: '4/4', keySig: '0' });
    } else if (id === 'staff-tab-4') {
      Object.assign(state, { sheetType: 'staff-tab', title: 'Spartito Basso — Pentagramma + TAB (4 battute)', orientation: 'portrait', pages: 1, perPage: 5, bars: 4, timeSig: '4/4', keySig: '0' });
    } else if (id === 'boxes-9') {
      Object.assign(state, { sheetType: 'boxes', title: 'Scheda Accordi & Box Verticali', orientation: 'portrait', pages: 1, perPage: 9 });
    } else if (id === 'practice-week') {
      Object.assign(state, { sheetType: 'practice-log', title: 'Diario Settimanale di Studio Basso (BPM)', orientation: 'portrait', pages: 1 });
    }

    syncControlsFromState();
    render();
  }

  function loadDrafts() {
    try { return JSON.parse(localStorage.getItem(DRAFTS_KEY) || '[]'); } catch (_) { return []; }
  }

  function saveDrafts(list) {
    try { localStorage.setItem(DRAFTS_KEY, JSON.stringify(list)); } catch (_) {}
  }

  function renderDrafts() {
    const list = loadDrafts();
    const el = document.getElementById('saved-drafts-list');
    if (!list.length) {
      el.innerHTML = '<span class="muted">Nessuna bozza salvata.</span>';
      return;
    }
    el.innerHTML = list.map((d, i) => `
      <div class="draft-item">
        <span class="draft-name" data-load-draft="${i}">${d.name}</span>
        <button class="btn-xs" data-del-draft="${i}" title="Elimina">✕</button>
      </div>
    `).join('');

    el.querySelectorAll('[data-load-draft]').forEach((node) => {
      node.addEventListener('click', () => {
        const item = loadDrafts()[Number(node.dataset.loadDraft)];
        if (!item) return;
        Object.assign(state, item.data);
        syncControlsFromState();
        render();
      });
    });
    el.querySelectorAll('[data-del-draft]').forEach((node) => {
      node.addEventListener('click', () => {
        const l = loadDrafts();
        l.splice(Number(node.dataset.delDraft), 1);
        saveDrafts(l);
        renderDrafts();
      });
    });
  }

  // --------------------------------------------------------------------------
  // 11. EVENT WIRING & PWA INIT
  // --------------------------------------------------------------------------
  function wire() {
    document.querySelectorAll('[data-sheet-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopLoop();
        state.sheetType = btn.dataset.sheetType;
        if (state.sheetType === 'staff-tab' || state.sheetType === 'boxes' || state.sheetType === 'practice-log') {
          state.orientation = 'portrait';
          if (state.sheetType === 'staff-tab' && state.perPage < 4) state.perPage = 5;
          if (state.sheetType === 'boxes' && state.perPage < 6) state.perPage = 9;
        } else if (state.sheetType === 'staff-only') {
          state.orientation = 'portrait';
          state.perPage = 10;
        } else if (state.sheetType === 'tab-only') {
          state.orientation = 'portrait';
          state.perPage = 8;
        } else if (state.sheetType === 'necks') {
          state.orientation = 'landscape';
          if (state.perPage > 5) state.perPage = 3;
        }
        syncControlsFromState();
        render();
      });
    });

    document.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
    });

    const bindVal = (id, key, isNum = false) => {
      document.getElementById(id).addEventListener('change', (e) => {
        state[key] = isNum ? Number(e.target.value) : e.target.value;
        if (key === 'content' || key === 'rootPc') state.customTitles = {};
        render();
      });
    };

    bindVal('opt-orientation', 'orientation');
    bindVal('opt-pages', 'pages', true);
    bindVal('opt-per-page', 'perPage', true);
    bindVal('opt-color', 'colorMode');
    bindVal('opt-tuning', 'tuning');
    bindVal('opt-frets', 'frets', true);
    bindVal('opt-start-fret', 'startFret', true);
    bindVal('opt-notation', 'notation');
    bindVal('opt-content', 'content');
    bindVal('opt-root', 'rootPc', true);
    bindVal('opt-dot-label', 'dotLabel');
    bindVal('opt-brush', 'brush');
    bindVal('opt-bars', 'bars', true);
    bindVal('opt-time-sig', 'timeSig');
    bindVal('opt-key-sig', 'keySig');

    document.getElementById('opt-title').addEventListener('input', (e) => {
      state.title = e.target.value;
      render();
    });

    const bindChk = (id, key) => {
      document.getElementById(id).addEventListener('change', (e) => {
        state[key] = e.target.checked;
        render();
      });
    };
    bindChk('opt-header-meta', 'headerMeta');
    bindChk('opt-footer', 'footer');
    bindChk('opt-inlays', 'inlays');
    bindChk('opt-neck-tab', 'neckTab');
    bindChk('opt-notes-lines', 'notesLines');
    bindChk('opt-guide-circles', 'guideCircles');
    bindChk('opt-bar-numbers', 'barNumbers');

    document.getElementById('preview-bpm').addEventListener('input', (e) => {
      state.previewBpm = Number(e.target.value);
      document.getElementById('preview-bpm-val').textContent = String(state.previewBpm);
      if (loopNeckIdx !== -1) startNeckLoop(loopNeckIdx);
    });

    document.getElementById('btn-clear-marks').addEventListener('click', () => {
      stopLoop();
      state.customDots = {};
      state.boxDots = {};
      state.customTitles = {};
      render();
    });

    document.getElementById('btn-print').addEventListener('click', () => {
      stopLoop();
      updatePageOrientationStyle();
      window.print();
    });

    document.getElementById('btn-save-local').addEventListener('click', () => {
      const name = prompt('Nome della bozza da salvare:', state.title || 'Foglio Basso');
      if (!name) return;
      const list = loadDrafts();
      list.unshift({ name: name.trim(), data: JSON.parse(JSON.stringify(state)) });
      saveDrafts(list);
      renderDrafts();
    });

    document.getElementById('btn-export-json').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(state.title || 'basssheet').toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById('input-import-json').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          Object.assign(state, parsed);
          syncControlsFromState();
          render();
        } catch (_) {
          alert('File JSON non valido.');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    // Tablet sidebar collapse toggle
    const toggleSidebarBtn = document.getElementById('btn-toggle-sidebar');
    if (toggleSidebarBtn) {
      toggleSidebarBtn.addEventListener('click', () => {
        const sb = document.querySelector('.sidebar');
        const collapsed = sb.classList.toggle('is-collapsed');
        toggleSidebarBtn.textContent = collapsed ? '⚙️ Mostra Opzioni' : '👁️ Solo Anteprima';
      });
    }

    // PWA install prompt & Service Worker
    let deferredPrompt = null;
    const installBtn = document.getElementById('btn-install-pwa');
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      if (installBtn) installBtn.classList.remove('hidden');
    });
    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        deferredPrompt = null;
        installBtn.classList.add('hidden');
      });
    }
    window.addEventListener('appinstalled', () => {
      if (installBtn) installBtn.classList.add('hidden');
    });

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  function checkIncomingExerciseFromTrainer() {
    try {
      const raw = localStorage.getItem('basssheet_incoming_exercise');
      if (!raw) return;
      localStorage.removeItem('basssheet_incoming_exercise');
      const payload = JSON.parse(raw);
      if (!payload || !Array.isArray(payload.notes)) return;

      Object.assign(state, {
        sheetType: 'necks',
        title: payload.title || 'Il mio esercizio personalizzato',
        orientation: 'landscape',
        pages: 1,
        perPage: 3,
        tuning: '4-std',
        frets: 20,
        startFret: 0,
        content: 'blank',
        customTitles: { 0: payload.title || 'Il mio esercizio personalizzato' },
        customDots: {},
      });
      payload.notes.forEach((n) => {
        state.customDots[`0-${n.s}-${n.f}`] = { brush: 'auto' };
      });
    } catch (_) {}
  }

  wire();
  checkIncomingExerciseFromTrainer();
  syncControlsFromState();
  renderDrafts();
  render();
})();
