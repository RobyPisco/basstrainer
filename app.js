/* ==========================================================================
   Bass Trainer — Mi Frigio & Triadi
   Features:
   - Electric Bass Synthesizer & E1 Drone (Web Audio API)
   - Built-in Metronome & Simple Drum Groove (Web Audio API)
   - Left-hand Finger Numbers (0-4) on Scale Boxes & Triad Shapes
   - Real-time Bass Pitch Detection via Microphone (Autocorrelation)
   - 15-Minute Interactive Guided Session (5 synced workout blocks)
   ========================================================================== */

(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. MUSIC THEORY DATA
  // --------------------------------------------------------------------------
  const NOTE_NAMES_IT = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
  const NOTE_NAMES_EN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  const STRINGS = [
    { index: 0, numLabel: '1ª', nameIt: 'Sol', nameEn: 'G', openMidi: 43, pc: 7 },
    { index: 1, numLabel: '2ª', nameIt: 'Re',  nameEn: 'D', openMidi: 38, pc: 2 },
    { index: 2, numLabel: '3ª', nameIt: 'La',  nameEn: 'A', openMidi: 33, pc: 9 },
    { index: 3, numLabel: '4ª', nameIt: 'Mi',  nameEn: 'E', openMidi: 28, pc: 4 },
  ];

  const PHRYGIAN_INTERVALS = [
    { semi: 0,  degree: '1',  role: 'root',  desc: 'Tonica (la nota casa)' },
    { semi: 1,  degree: 'b2', role: 'b2',    desc: 'Seconda minore (il suono Frigio!)' },
    { semi: 3,  degree: 'b3', role: 'scale', desc: 'Terza minore' },
    { semi: 5,  degree: '4',  role: 'scale', desc: 'Quarta giusta' },
    { semi: 7,  degree: '5',  role: 'scale', desc: 'Quinta giusta' },
    { semi: 8,  degree: 'b6', role: 'scale', desc: 'Sesta minore' },
    { semi: 10, degree: 'b7', role: 'scale', desc: 'Settima minore' },
  ];

  function getPhrygianNotes(rootPc = 4) {
    return PHRYGIAN_INTERVALS.map((iv) => ({
      pc: (rootPc + iv.semi) % 12,
      degree: iv.degree,
      role: iv.role,
      desc: iv.desc,
    }));
  }

  function getPhrygianMap(rootPc = 4) {
    return new Map(getPhrygianNotes(rootPc).map((n) => [n.pc, n]));
  }

  // Default E Phrygian reference (used by Tab 1, Tab 3, Tab 4)
  const PHRYGIAN_NOTES = getPhrygianNotes(4);
  const PHRYGIAN_MAP = getPhrygianMap(4);

  // Build scale views dynamically for ANY Phrygian key across ALL 4 strings
  function getScaleViewData(viewId, rootPc = 4) {
    const rName = noteName(rootPc);
    const r = (rootPc - 4 + 12) % 12; // Fret of rootPc on 4th string (Mi)
    const r3Raw = (rootPc - 9 + 12) % 12; // Fret of rootPc on 3rd string (La)
    const r3 = r3Raw < 3 ? r3Raw + 12 : r3Raw;

    const fingerFor = (fret, base) => {
      if (fret === 0) return 0;
      const offset = fret - base;
      if (offset <= 0) return 1;
      return Math.min(4, offset + (base === 0 ? 0 : 1));
    };

    // 2 Octaves from lowest root on 4th string to highest root on 1st string (all 4 strings)
    const twoOctPos = [
      { s: 3, f: r,      finger: r === 0 ? 0 : 1 },
      { s: 3, f: r + 1,  finger: r === 0 ? 1 : 2 },
      { s: 3, f: r + 3,  finger: r === 0 ? 3 : 4 },
      { s: 2, f: r,      finger: r === 0 ? 0 : 1 },
      { s: 2, f: r + 2,  finger: r === 0 ? 2 : 3 },
      { s: 2, f: r + 3,  finger: r === 0 ? 3 : 4 },
      { s: 2, f: r + 5,  finger: 1 },
      { s: 2, f: r + 7,  finger: 1 },
      { s: 2, f: r + 8,  finger: 2 },
      { s: 2, f: r + 10, finger: 4 },
      { s: 1, f: r + 7,  finger: 1 },
      { s: 1, f: r + 9,  finger: 3 },
      { s: 1, f: r + 10, finger: 4 },
      { s: 0, f: r + 7,  finger: 1 },
      { s: 0, f: r + 9,  finger: 3 },
    ].filter((p) => p.f <= state.maxFret);

    if (viewId === 'all') {
      return {
        title: `Manico del Basso — Scala ${rName} Frigio (tutto il manico)`,
        tip: `💡 <strong>Tutto il manico (${rName} Frigio):</strong> vedi tutte le note su tutte e 4 le corde fino al ${state.maxFret}° tasto. Premendo <strong>Ascolta la Scala</strong> la sentirai salire e scendere su <strong>2 ottave complete</strong>!`,
        positions: null,
        sequence: twoOctPos.map((p) => [p.s, p.f]),
      };
    }

    if (viewId === 'two-oct') {
      return {
        title: `Scala ${rName} Frigio — 2 Ottave complete (${rName} basso → ${rName} alto)`,
        tip: `🚀 <strong>2 Ottave su tutte e 4 le corde:</strong> parti dal <strong>${rName}</strong> più basso (4ª corda, tasto <strong>${r}</strong>), fai un cambio di posizione fluido sulla 3ª corda al tasto <strong>${r + 7}</strong> e arrivi fino al <strong>${rName}</strong> acuto (1ª corda, tasto <strong>${r + 9}</strong>)!`,
        positions: twoOctPos,
        sequence: twoOctPos.map((p) => [p.s, p.f]),
      };
    }

    if (viewId === 'three-oct') {
      const threeOctPos = [
        // Ottava 1 (E1 -> D2)
        { s: 3, f: 0, finger: 0 }, { s: 3, f: 1, finger: 1 }, { s: 3, f: 3, finger: 3 },
        { s: 2, f: 0, finger: 0 }, { s: 2, f: 2, finger: 2 }, { s: 2, f: 3, finger: 3 }, { s: 2, f: 5, finger: 1 },
        // Ottava 2 (E2 -> D3)
        { s: 2, f: 7, finger: 1 }, { s: 2, f: 8, finger: 2 }, { s: 2, f: 10, finger: 4 },
        { s: 1, f: 7, finger: 1 }, { s: 1, f: 9, finger: 3 }, { s: 1, f: 10, finger: 4 }, { s: 1, f: 12, finger: 1 },
        // Ottava 3 (E3 -> E4)
        { s: 1, f: 14, finger: 1 }, { s: 1, f: 15, finger: 2 }, { s: 1, f: 17, finger: 4 },
        { s: 0, f: 14, finger: 1 }, { s: 0, f: 16, finger: 3 }, { s: 0, f: 17, finger: 4 },
        { s: 0, f: 19, finger: 2 }, { s: 0, f: 21, finger: 4 },
      ].filter((p) => p.f <= state.maxFret);
      return {
        title: `Scala Mi Frigio — 3 Ottave Complete (tasto 0 → tasto ${state.maxFret >= 21 ? 21 : 19})`,
        tip: `🔥 <strong>3 Ottave su tutto il manico (22 note, Mi1 → Mi4):</strong> la 2ª ottava (tasti 7–10) e la 3ª ottava (tasti 14–17) usano lo <strong>stesso identico schema <code>1-2-4 / 1-3-4</code></strong>! <em>(Nota: il Mi della 3ª ottava è al 21° tasto sulla 1ª corda; su un basso a 20 tasti ti fermi al Re al 19° tasto.)</em>`,
        positions: threeOctPos,
        sequence: threeOctPos.map((p) => [p.s, p.f]),
      };
    }

    if (viewId === 'open') {
      const openPos = [
        { s: 3, f: r,     finger: fingerFor(r, r) },
        { s: 3, f: r + 1, finger: fingerFor(r + 1, r) },
        { s: 3, f: r + 3, finger: fingerFor(r + 3, r) },
        { s: 2, f: r,     finger: fingerFor(r, r) },
        { s: 2, f: r + 2, finger: fingerFor(r + 2, r) },
        { s: 2, f: r + 3, finger: fingerFor(r + 3, r) },
        { s: 1, f: r,     finger: fingerFor(r, r) },
        { s: 1, f: r + 2, finger: fingerFor(r + 2, r) },
        { s: 1, f: r + 3, finger: fingerFor(r + 3, r) },
        { s: 0, f: r,     finger: fingerFor(r, r) },
        { s: 0, f: r + 2, finger: fingerFor(r + 2, r) },
        { s: 0, f: r + 4, finger: fingerFor(r + 4, r) },
      ].filter((p) => p.f <= state.maxFret);
      return {
        title: `Scala ${rName} Frigio — Posizione 1 (tutte e 4 le corde, tasti ${r}–${r + 4})`,
        tip: `✋ <strong>Posizione 1 su tutte e 4 le corde (tasti ${r}–${r + 4}):</strong> copre 12 note complete dalla 4ª alla 1ª corda senza spostare la mano sinistra!`,
        positions: openPos,
        sequence: openPos.map((p) => [p.s, p.f]),
      };
    }

    if (viewId === 'box7') {
      const box7Pos = [
        { s: 3, f: r3,     finger: 1 },
        { s: 3, f: r3 + 1, finger: 2 },
        { s: 3, f: r3 + 3, finger: 4 },
        { s: 2, f: r3,     finger: 1 },
        { s: 2, f: r3 + 1, finger: 2 },
        { s: 2, f: r3 + 3, finger: 4 },
        { s: 1, f: r3,     finger: 1 },
        { s: 1, f: r3 + 2, finger: 3 },
        { s: 1, f: r3 + 3, finger: 4 },
        { s: 0, f: r3,     finger: 1 },
        { s: 0, f: r3 + 2, finger: 3 },
        { s: 0, f: r3 + 3, finger: 4 },
      ].filter((p) => p.f <= state.maxFret);
      return {
        title: `Scala ${rName} Frigio — Box centrale (tutte e 4 le corde, tasti ${r3}–${r3 + 3})`,
        tip: `✋ <strong>Box centrale su tutte e 4 le corde (tasti ${r3}–${r3 + 3}):</strong> schema "un dito per tasto" (<code>1-2-4</code> sulle corde gravi, <code>1-3-4</code> sulle corde acute), con la tonica <strong>${rName}</strong> sulla 3ª corda al tasto <strong>${r3}</strong>!`,
        positions: box7Pos,
        sequence: box7Pos.map((p) => [p.s, p.f]),
      };
    }

    // Single-string horizontal exercises (0 -> maxFret)
    if (viewId.startsWith('str-')) {
      const targetS = Number(viewId.split('-')[1]);
      const sObj = STRINGS[targetS];
      const scaleMap = getPhrygianMap(4);
      const pos = [];
      for (let f = 0; f <= state.maxFret; f++) {
        const pc = (sObj.pc + f) % 12;
        if (scaleMap.has(pc)) {
          pos.push({ s: targetS, f, finger: f === 0 ? 0 : undefined });
        }
      }
      return {
        title: `Mi Frigio Orizzontale — Solo ${sObj.numLabel} corda (${stringName(sObj)}, tasti 0–${state.maxFret})`,
        tip: `🎸 <strong>Esercizio 1 corda alla volta (${sObj.numLabel} corda · ${stringName(sObj)}):</strong> suona lentamente dal tasto 0 al ${state.maxFret} e poi torna indietro, <strong>pronunciando ad alta voce il nome di ogni nota</strong>. È il metodo migliore del mondo per memorizzare tutto il manico!`,
        positions: pos,
        sequence: pos.map((p) => [p.s, p.f]),
      };
    }

    if (viewId === 'zone2' || viewId === 'zone4') {
      const startF = viewId === 'zone2' ? 3 : 10;
      const endF = Math.min(state.maxFret, startF + 4);
      const scaleMap = getPhrygianMap(4);
      const pos = [];
      for (let s = 3; s >= 0; s--) {
        for (let f = startF; f <= endF; f++) {
          const pc = (STRINGS[s].pc + f) % 12;
          if (scaleMap.has(pc)) {
            pos.push({ s, f, finger: Math.min(4, Math.max(1, f - startF + 1)) });
          }
        }
      }
      return {
        title: `Scala Mi Frigio — ${viewId === 'zone2' ? 'Zona 2' : 'Zona 4'} (tasti ${startF}–${endF}, tutte e 4 le corde)`,
        tip: `🗺️ <strong>${viewId === 'zone2' ? 'Zona 2' : 'Zona 4'} (tasti ${startF}–${endF}):</strong> collega perfettamente le zone adiacenti senza buchi sul manico. Indice al tasto <strong>${startF}</strong>!`,
        positions: pos,
        sequence: pos.map((p) => [p.s, p.f]),
      };
    }

    // box12: Octave box across all 4 strings
    const base12 = r + 12 <= state.maxFret - 3 ? r + 12 : Math.max(12, state.maxFret - 4);
    const scaleMap = getPhrygianMap(rootPc);
    const box12Pos = [];
    for (let s = 3; s >= 0; s--) {
      for (let f = base12; f <= Math.min(state.maxFret, base12 + 4); f++) {
        const pc = (STRINGS[s].pc + f) % 12;
        if (scaleMap.has(pc)) {
          box12Pos.push({ s, f, finger: Math.min(4, Math.max(1, f - base12 + 1)) });
        }
      }
    }
    return {
      title: `Scala ${rName} Frigio — Box ottava (tutte e 4 le corde, tasti ${base12}–${Math.min(state.maxFret, base12 + 4)})`,
      tip: `✋ <strong>Box ottava su tutte e 4 le corde (tasti ${base12}–${Math.min(state.maxFret, base12 + 4)}):</strong> perfetto per esercitarti nella parte alta del manico del tuo basso a 20 tasti!`,
      positions: box12Pos,
      sequence: box12Pos.map((p) => [p.s, p.f]),
    };
  }

  // All 7 diatonic triads of E Phrygian — STRICTLY IN FIRST 4 FRETS (0-4)!
  const TRIADS = [
    {
      id: 'Em',
      roman: 'i',
      nameIt: 'Mi minore',
      nameEn: 'Em',
      quality: 'Minore',
      qClass: 'q-min',
      pcs: [4, 7, 11],
      intervals: ['1 (Fond.)', 'b3 (Terza min.)', '5 (Quinta)'],
      shape: [
        { s: 3, f: 0, role: 'root', label: '1', finger: 0 },
        { s: 3, f: 3, role: 'third', label: 'b3', finger: 3 },
        { s: 2, f: 2, role: 'fifth', label: '5', finger: 2 },
      ],
      feel: 'È la <strong>triade "casa"</strong> del Mi Frigio: suono scuro, solido e malinconico. Tutte le frasi tendono a tornare qui.',
      fingering: 'Nei primi 4 tasti: 4ª corda a vuoto (<code>0</code> = Mi), anulare al 3° tasto (<code>3</code> = Sol), medio al 2° tasto della 3ª corda (<code>2</code> = Si).',
    },
    {
      id: 'F',
      roman: 'bII',
      nameIt: 'Fa Maggiore',
      nameEn: 'F',
      quality: 'Maggiore',
      qClass: 'q-maj',
      pcs: [5, 9, 0],
      intervals: ['1 (Fond.)', '3 (Terza magg.)', '5 (Quinta)'],
      shape: [
        { s: 3, f: 1, role: 'root', label: '1', finger: 1 },
        { s: 2, f: 0, role: 'third', label: '3', finger: 0 },
        { s: 2, f: 3, role: 'fifth', label: '5', finger: 3 },
      ],
      feel: '<strong>La triade simbolo del modo Frigio!</strong> Passare da <em>Mi minore</em> a <em>Fa Maggiore</em> crea subito l’atmosfera spagnola/dark.',
      fingering: 'Nei primi 4 tasti: indice al 1° tasto 4ª corda (<code>1</code> = Fa), 3ª corda a vuoto (<code>0</code> = La), anulare al 3° tasto 3ª corda (<code>3</code> = Do).',
    },
    {
      id: 'G',
      roman: 'bIII',
      nameIt: 'Sol Maggiore',
      nameEn: 'G',
      quality: 'Maggiore',
      qClass: 'q-maj',
      pcs: [7, 11, 2],
      intervals: ['1 (Fond.)', '3 (Terza magg.)', '5 (Quinta)'],
      shape: [
        { s: 3, f: 3, role: 'root', label: '1', finger: 3 },
        { s: 2, f: 2, role: 'third', label: '3', finger: 2 },
        { s: 1, f: 0, role: 'fifth', label: '5', finger: 0 },
      ],
      feel: 'Suono aperto, caldo e luminoso. Usa la 2ª corda a vuoto (Re) senza spostare la mano dai primi 4 tasti!',
      fingering: 'Nei primi 4 tasti: anulare al 3° tasto 4ª corda (<code>3</code> = Sol), medio al 2° tasto 3ª corda (<code>2</code> = Si), 2ª corda a vuoto (<code>0</code> = Re).',
    },
    {
      id: 'Am',
      roman: 'iv',
      nameIt: 'La minore',
      nameEn: 'Am',
      quality: 'Minore',
      qClass: 'q-min',
      pcs: [9, 0, 4],
      intervals: ['1 (Fond.)', 'b3 (Terza min.)', '5 (Quinta)'],
      shape: [
        { s: 2, f: 0, role: 'root', label: '1', finger: 0 },
        { s: 2, f: 3, role: 'third', label: 'b3', finger: 3 },
        { s: 1, f: 2, role: 'fifth', label: '5', finger: 2 },
      ],
      feel: 'Minore profondo e introspettivo. Ha la stessa identica forma di Mi minore, spostata di una corda verso il basso!',
      fingering: 'Nei primi 4 tasti: 3ª corda a vuoto (<code>0</code> = La), anulare al 3° tasto 3ª corda (<code>3</code> = Do), medio al 2° tasto 2ª corda (<code>2</code> = Mi).',
    },
    {
      id: 'Bdim',
      roman: 'v°',
      nameIt: 'Si diminuito',
      nameEn: 'Bdim',
      quality: 'Diminuita',
      qClass: 'q-dim',
      pcs: [11, 2, 5],
      intervals: ['1 (Fond.)', 'b3 (Terza min.)', 'b5 (Quinta dim.)'],
      shape: [
        { s: 2, f: 2, role: 'root', label: '1', finger: 2 },
        { s: 1, f: 0, role: 'third', label: 'b3', finger: 0 },
        { s: 1, f: 3, role: 'fifth', label: 'b5', finger: 3 },
      ],
      feel: 'Suono <strong>teso e instabile</strong> (tritono tra Si e Fa): chiede di risolvere sul Mi minore o sul Do Maggiore!',
      fingering: 'Nei primi 4 tasti: medio al 2° tasto 3ª corda (<code>2</code> = Si), 2ª corda a vuoto (<code>0</code> = Re), anulare al 3° tasto 2ª corda (<code>3</code> = Fa).',
    },
    {
      id: 'C',
      roman: 'bVI',
      nameIt: 'Do Maggiore',
      nameEn: 'C',
      quality: 'Maggiore',
      qClass: 'q-maj',
      pcs: [0, 4, 7],
      intervals: ['1 (Fond.)', '3 (Terza magg.)', '5 (Quinta)'],
      shape: [
        { s: 2, f: 3, role: 'root', label: '1', finger: 3 },
        { s: 1, f: 2, role: 'third', label: '3', finger: 2 },
        { s: 0, f: 0, role: 'fifth', label: '5', finger: 0 },
      ],
      feel: 'Ampio, epico e stabile. Stessa forma di Sol Maggiore, spostata di una corda verso il basso!',
      fingering: 'Nei primi 4 tasti: anulare al 3° tasto 3ª corda (<code>3</code> = Do), medio al 2° tasto 2ª corda (<code>2</code> = Mi), 1ª corda a vuoto (<code>0</code> = Sol).',
    },
    {
      id: 'Dm',
      roman: 'bvii',
      nameIt: 'Re minore',
      nameEn: 'Dm',
      quality: 'Minore',
      qClass: 'q-min',
      pcs: [2, 5, 9],
      intervals: ['1 (Fond.)', 'b3 (Terza min.)', '5 (Quinta)'],
      shape: [
        { s: 1, f: 0, role: 'root', label: '1', finger: 0 },
        { s: 1, f: 3, role: 'third', label: 'b3', finger: 3 },
        { s: 0, f: 2, role: 'fifth', label: '5', finger: 2 },
      ],
      feel: 'Malinconico e molto fluido per tornare al <strong>Mi minore</strong>. Stessa forma di Mi minore e La minore!',
      fingering: 'Nei primi 4 tasti: 2ª corda a vuoto (<code>0</code> = Re), anulare al 3° tasto 2ª corda (<code>3</code> = Fa), medio al 2° tasto 1ª corda (<code>2</code> = La).',
    },
  ];

  // ALL INVERSIONS OF E MINOR TRIAD (Mi - Sol - Si) ACROSS THE ENTIRE 20-FRET NECK
  const EM_INVERSIONS = [
    {
      id: 'root-0', type: 'root', typeLabel: 'Fondamentale', qClass: 'q-min',
      zone: 'Tasti 0–3', order: 'Mi · Sol · Si',
      shape: [
        { s: 3, f: 0, role: 'root', finger: 0 },
        { s: 3, f: 3, role: 'third', finger: 3 },
        { s: 2, f: 2, role: 'fifth', finger: 2 },
      ],
      tip: 'Posizione aperta: 4ª corda a vuoto (Mi), 3° tasto (Sol), 3ª corda 2° tasto (Si).',
    },
    {
      id: 'first-2', type: 'first', typeLabel: '1° Rivolto', qClass: 'q-maj',
      zone: 'Tasti 2–3', order: 'Sol · Si · Mi',
      shape: [
        { s: 3, f: 3, role: 'third', finger: 3 },
        { s: 2, f: 2, role: 'fifth', finger: 2 },
        { s: 1, f: 2, role: 'root', finger: 1 },
      ],
      tip: 'Si parte dal <strong>Sol</strong> (3ª minore) al basso! Forma su 3 corde <code>3–2–2</code>.',
    },
    {
      id: 'second-2', type: 'second', typeLabel: '2° Rivolto', qClass: 'q-dim',
      zone: 'Tasti 2–5', order: 'Si · Mi · Sol',
      shape: [
        { s: 2, f: 2, role: 'fifth', finger: 1 },
        { s: 1, f: 2, role: 'root', finger: 1 },
        { s: 1, f: 5, role: 'third', finger: 4 },
      ],
      tip: 'Si parte dal <strong>Si</strong> (5ª giusta) al basso! <code>Si</code> e <code>Mi</code> sono sullo stesso tasto (2–2), poi mignolo al 5 (Sol).',
    },
    {
      id: 'second-7', type: 'second', typeLabel: '2° Rivolto', qClass: 'q-dim',
      zone: 'Tasti 7–10 (4ª→3ª)', order: 'Si · Mi · Sol',
      shape: [
        { s: 3, f: 7, role: 'fifth', finger: 1 },
        { s: 2, f: 7, role: 'root', finger: 1 },
        { s: 2, f: 10, role: 'third', finger: 4 },
      ],
      tip: 'Stessa forma del 2° Rivolto (<code>1–1–4</code>) nella zona centrale: 4ª corda tasto 7 (Si), 3ª corda tasto 7 (Mi) e 10 (Sol).',
    },
    {
      id: 'root-7', type: 'root', typeLabel: 'Fondamentale', qClass: 'q-min',
      zone: 'Tasti 7–10', order: 'Mi · Sol · Si',
      shape: [
        { s: 2, f: 7, role: 'root', finger: 1 },
        { s: 2, f: 10, role: 'third', finger: 4 },
        { s: 1, f: 9, role: 'fifth', finger: 3 },
      ],
      tip: 'Forma minore trasportabile (<code>1–4–3</code>) dal Mi al 7° tasto sulla 3ª corda.',
    },
    {
      id: 'first-9', type: 'first', typeLabel: '1° Rivolto', qClass: 'q-maj',
      zone: 'Tasti 9–10', order: 'Sol · Si · Mi',
      shape: [
        { s: 2, f: 10, role: 'third', finger: 3 },
        { s: 1, f: 9, role: 'fifth', finger: 2 },
        { s: 0, f: 9, role: 'root', finger: 1 },
      ],
      tip: 'Identica alla forma <code>3–2–2</code> del 1° Rivolto, ma sulle 3 corde acute (tasti <code>10–9–9</code>)!',
    },
    {
      id: 'second-9', type: 'second', typeLabel: '2° Rivolto', qClass: 'q-dim',
      zone: 'Tasti 9–12', order: 'Si · Mi · Sol',
      shape: [
        { s: 1, f: 9, role: 'fifth', finger: 1 },
        { s: 0, f: 9, role: 'root', finger: 1 },
        { s: 0, f: 12, role: 'third', finger: 4 },
      ],
      tip: 'Stessa forma <code>1–1–4</code> sulle corde acute: 2ª corda tasto 9 (Si), 1ª corda tasto 9 (Mi) e 12 (Sol).',
    },
    {
      id: 'root-12', type: 'root', typeLabel: 'Fondamentale', qClass: 'q-min',
      zone: 'Tasti 12–15', order: 'Mi · Sol · Si',
      shape: [
        { s: 3, f: 12, role: 'root', finger: 1 },
        { s: 3, f: 15, role: 'third', finger: 4 },
        { s: 2, f: 14, role: 'fifth', finger: 3 },
      ],
      tip: 'Forma minore classica (<code>1–4–3</code>) all’ottava sulla 4ª corda (tasto 12 = doppio pallino).',
    },
    {
      id: 'first-14', type: 'first', typeLabel: '1° Rivolto', qClass: 'q-maj',
      zone: 'Tasti 14–15', order: 'Sol · Si · Mi',
      shape: [
        { s: 3, f: 15, role: 'third', finger: 3 },
        { s: 2, f: 14, role: 'fifth', finger: 2 },
        { s: 1, f: 14, role: 'root', finger: 1 },
      ],
      tip: 'Ancora la forma <code>3–2–1</code> del 1° Rivolto (tasti <code>15–14–14</code>), un’ottava esatta sopra il <code>3–2–2</code>!',
    },
    {
      id: 'second-14', type: 'second', typeLabel: '2° Rivolto', qClass: 'q-dim',
      zone: 'Tasti 14–17', order: 'Si · Mi · Sol',
      shape: [
        { s: 2, f: 14, role: 'fifth', finger: 1 },
        { s: 1, f: 14, role: 'root', finger: 1 },
        { s: 1, f: 17, role: 'third', finger: 4 },
      ],
      tip: 'Un’ottava esatta sopra il <code>2–2–5</code>: forma <code>1–1–4</code> ai tasti <code>14–14–17</code>!',
    },
  ];

  // 15-Minute Guided Session Blocks (total 900 seconds)
  const SESSION_BLOCKS = [
    {
      id: 'hunt-e',
      title: 'Caccia al Mi a tempo',
      duration: 180,
      shortDur: '3 min',
      instruction: 'Ogni battuta ti chiamo una corda: trova e suona il Mi sul tuo basso prima che appaia la soluzione!',
    },
    {
      id: 'scale-flow',
      title: 'Scala Mi Frigio a tempo',
      duration: 180,
      shortDur: '3 min',
      instruction: 'Segui il pallino illuminato salendo e scendendo la scala a tempo. Prova ad accendere anche il Pedale Mi!',
    },
    {
      id: 'groove-ef',
      title: 'Groove Mi min ↔ Fa Magg',
      duration: 180,
      shortDur: '3 min',
      instruction: 'Alterna 1 battuta su Mi minore (i) e 1 battuta su Fa Maggiore (bII): il vero suono del modo Frigio!',
    },
    {
      id: 'all-triads',
      title: 'Le 7 Triadi nei primi 4 tasti',
      duration: 240,
      shortDur: '4 min',
      instruction: 'Suona tutte e 7 le triadi del Mi Frigio in fila restando sempre tra il capotasto (0) e il 4° tasto!',
    },
    {
      id: 'final-quiz',
      title: 'Quiz lampo finale',
      duration: 120,
      shortDur: '2 min',
      instruction: '5 domande veloci per verificare cosa hai fissato oggi e completare la sessione!',
    },
  ];

  // --------------------------------------------------------------------------
  // 2. WEB AUDIO API — BASS SYNTH, DRONE, METRONOME & DRUM MACHINE
  // --------------------------------------------------------------------------
  let audioCtx = null;
  let droneNodes = null;
  let playbackTimers = [];
  let noiseBuffer = null;

  function ensureAudio() {
    if (!audioCtx) {
      const AudioContextCls = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextCls();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function getNoiseBuffer(ctx) {
    if (noiseBuffer) return noiseBuffer;
    const len = ctx.sampleRate * 0.25;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    noiseBuffer = buf;
    return buf;
  }

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function playBassNote(midi, duration = 0.85, volume = 0.45) {
    const ctx = ensureAudio();
    const now = ctx.currentTime;
    const freq = midiToFreq(midi);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq, now);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.22, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(freq * 7, 1600), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 2.2, 220), now + 0.16);
    filter.Q.setValueAtTime(1.4, now);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.001, now);
    amp.gain.linearRampToValueAtTime(volume, now + 0.012);
    amp.gain.exponentialRampToValueAtTime(volume * 0.45, now + 0.18);
    amp.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.04);
    osc2.stop(now + duration + 0.04);
  }

  function playClickSound(accent = false) {
    const ctx = ensureAudio();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1150 : 780, now);
    gain.gain.setValueAtTime(accent ? 0.25 : 0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  function playKick() {
    const ctx = ensureAudio();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    gain.gain.setValueAtTime(0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  function playSnare() {
    const ctx = ensureAudio();
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1800, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.22, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.13);

    const tone = ctx.createOscillator();
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(190, now);
    const tGain = ctx.createGain();
    tGain.gain.setValueAtTime(0.16, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    tone.connect(tGain);
    tGain.connect(ctx.destination);
    tone.start(now);
    tone.stop(now + 0.09);
  }

  function playHiHat(accent = false) {
    const ctx = ensureAudio();
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(6500, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(accent ? 0.09 : 0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    noise.connect(hp);
    hp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.04);
  }

  function playBackingChord(midis, duration = 0.9, volume = 0.14) {
    const ctx = ensureAudio();
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + duration);
    filter.connect(ctx.destination);

    midis.forEach((m, idx) => {
      const start = now + idx * 0.016; // gentle guitar-like strum
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(midiToFreq(m), start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(volume / midis.length, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

      osc.connect(gain);
      gain.connect(filter);
      osc.start(start);
      osc.stop(start + duration + 0.03);
    });
  }

  function playChime() {
    const ctx = ensureAudio();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.14, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.38);
    });
  }

  function toggleDrone(forceState = null) {
    const btn = document.getElementById('btn-drone');
    const shouldTurnOn = forceState !== null ? forceState : !droneNodes;

    if (!shouldTurnOn && droneNodes) {
      const ctx = ensureAudio();
      const now = ctx.currentTime;
      droneNodes.amp.gain.cancelScheduledValues(now);
      droneNodes.amp.gain.setValueAtTime(Math.max(droneNodes.amp.gain.value, 0.001), now);
      droneNodes.amp.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      const old = droneNodes;
      setTimeout(() => {
        try { old.osc1.stop(); old.osc2.stop(); } catch (_) {}
      }, 300);
      droneNodes = null;
      btn.classList.remove('active');
      return;
    }

    if (shouldTurnOn && !droneNodes) {
      const ctx = ensureAudio();
      const now = ctx.currentTime;
      const freqE1 = midiToFreq(28);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freqE1, now);
      osc2.frequency.setValueAtTime(freqE1 * 2, now);

      const osc2Gain = ctx.createGain();
      osc2Gain.gain.setValueAtTime(0.32, now);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(240, now);

      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0.0001, now);
      amp.gain.linearRampToValueAtTime(0.16, now + 0.35);

      osc1.connect(filter);
      osc2.connect(osc2Gain);
      osc2Gain.connect(filter);
      filter.connect(amp);
      amp.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now);
      droneNodes = { osc1, osc2, amp };
      btn.classList.add('active');
    }
  }

  function stopPlayback() {
    playbackTimers.forEach((id) => clearTimeout(id));
    playbackTimers = [];
    document.querySelectorAll('.note-dot.is-playing').forEach((el) => el.classList.remove('is-playing'));
  }

  // --------------------------------------------------------------------------
  // 3. GLOBAL RHYTHM ENGINE (METRONOME / DRUMS)
  // --------------------------------------------------------------------------
  let rhythmTimer = null;
  let rhythmSubStep = 0; // 0..7 (8th notes per 4/4 bar)
  let rhythmBar = 0;

  function updateBeatLeds(beat) {
    document.querySelectorAll('#beat-leds .beat-led').forEach((led) => {
      const idx = Number(led.dataset.beat);
      led.classList.toggle('on', idx === beat);
      led.classList.toggle('accent', idx === 0 && beat === 0);
    });
  }

  function clearBeatLeds() {
    document.querySelectorAll('#beat-leds .beat-led').forEach((led) => {
      led.classList.remove('on', 'accent');
    });
  }

  function rhythmTick() {
    const isQuarter = rhythmSubStep % 2 === 0;
    const beat = Math.floor(rhythmSubStep / 2);

    if (state.rhythmMode === 'click') {
      if (isQuarter) playClickSound(beat === 0);
    } else if (state.rhythmMode === 'drums') {
      playHiHat(isQuarter);
      if (rhythmSubStep === 0 || rhythmSubStep === 4) playKick();
      if (rhythmSubStep === 2 || rhythmSubStep === 6) playSnare();
    } else if (state.rhythmMode === 'backing') {
      playHiHat(isQuarter);
      if (rhythmSubStep === 0 || rhythmSubStep === 4) playKick();
      if (rhythmSubStep === 5 && rhythmBar % 2 === 1) playKick();
      if (rhythmSubStep === 2 || rhythmSubStep === 6) playSnare();

      const isF = (rhythmBar % 4) >= 2;
      const chordMidis = isF ? [53, 57, 60, 65] : [52, 55, 59, 64]; // F3-A3-C4-F4 vs E3-G3-B3-E4
      const stepSec = 60 / state.bpm;
      if (rhythmSubStep === 0) {
        playBackingChord(chordMidis, stepSec * 1.45, 0.22);
        const pill = document.getElementById('backing-chord-pill');
        if (pill) {
          pill.classList.remove('hidden');
          pill.classList.toggle('is-f', isF);
          pill.textContent = isF ? (state.notation === 'it' ? 'Fa' : 'F') : (state.notation === 'it' ? 'Mim' : 'Em');
        }
      } else if (rhythmSubStep === 3) {
        playBackingChord(chordMidis, stepSec * 0.55, 0.13);
      } else if (rhythmSubStep === 6) {
        playBackingChord(chordMidis, stepSec * 0.75, 0.15);
      }
    }

    if (isQuarter) {
      updateBeatLeds(beat);
      if (state.session.running && state.activeTab === 'routine') {
        onSessionBeat(beat, rhythmBar);
      }
    }

    rhythmSubStep = (rhythmSubStep + 1) % 8;
    if (rhythmSubStep === 0) rhythmBar++;
  }

  function startRhythmEngine(resetBar = false) {
    stopRhythmEngine(false);
    if (state.rhythmMode === 'off' && !state.session.running) return;
    if (resetBar) {
      rhythmSubStep = 0;
      rhythmBar = 0;
    }
    const eighthMs = Math.round((60 / state.bpm) * 500);
    rhythmTick();
    rhythmTimer = setInterval(rhythmTick, eighthMs);
  }

  function stopRhythmEngine(clearLeds = true) {
    if (rhythmTimer) {
      clearInterval(rhythmTimer);
      rhythmTimer = null;
    }
    if (clearLeds) clearBeatLeds();
  }

  function setRhythmMode(mode) {
    state.rhythmMode = mode;
    document.querySelectorAll('[data-rhythm]').forEach((b) => {
      b.classList.toggle('active', b.dataset.rhythm === mode);
    });
    const chordPill = document.getElementById('backing-chord-pill');
    if (chordPill && mode !== 'backing') chordPill.classList.add('hidden');
    if (mode === 'off') {
      stopPlayback();
      stopCustomLoop(false);
      stopPdfNeckLoop();
      if (!state.session.running) {
        stopRhythmEngine(true);
      } else {
        clearBeatLeds();
      }
    } else {
      startRhythmEngine(false);
    }
  }

  function setGlobalBpm(newBpm) {
    state.bpm = newBpm;
    document.getElementById('global-bpm').value = String(newBpm);
    document.getElementById('global-bpm-val').textContent = String(newBpm);
    document.getElementById('scale-bpm').value = String(newBpm);
    document.getElementById('scale-bpm-val').textContent = String(newBpm);
    if (rhythmTimer) {
      startRhythmEngine(false);
    }
    if (state.loop && state.loop.playing) {
      startCustomLoop();
    }
  }

  // --------------------------------------------------------------------------
  // 4. MICROPHONE BASS PITCH DETECTION (AUTOCORRELATION)
  // --------------------------------------------------------------------------
  const mic = {
    active: false,
    stream: null,
    analyser: null,
    source: null,
    buf: null,
    rafId: null,
    lastPc: null,
    stableFrames: 0,
    lastTriggeredPc: null,
    lastTriggerTime: 0,
  };

  function detectBassPitch(buffer, sampleRate) {
    // 1. RMS volume gate
    let rms = 0;
    for (let i = 0; i < buffer.length; i++) rms += buffer[i] * buffer[i];
    rms = Math.sqrt(rms / buffer.length);
    if (rms < 0.015) return null;

    // 2. Normalized autocorrelation over bass range (36 Hz .. 420 Hz)
    const minLag = Math.floor(sampleRate / 420);
    const maxLag = Math.min(Math.floor(sampleRate / 36), Math.floor(buffer.length / 2));

    let bestLag = -1;
    let bestCorr = 0;

    // Coarse search with step 1
    for (let lag = minLag; lag <= maxLag; lag++) {
      let sum = 0;
      let normA = 0;
      let normB = 0;
      // Compare first half window for speed & accuracy
      const win = buffer.length - maxLag;
      for (let i = 0; i < win; i += 2) {
        const a = buffer[i];
        const b = buffer[i + lag];
        sum += a * b;
        normA += a * a;
        normB += b * b;
      }
      const denom = Math.sqrt(normA * normB);
      if (denom > 0) {
        const corr = sum / denom;
        if (corr > bestCorr) {
          bestCorr = corr;
          bestLag = lag;
        }
      }
    }

    if (bestCorr < 0.84 || bestLag <= 0) return null;
    const freq = sampleRate / bestLag;
    const exactMidi = 69 + 12 * Math.log2(freq / 440);
    const midi = Math.round(exactMidi);
    const cents = Math.round((exactMidi - midi) * 100);
    const pc = ((midi % 12) + 12) % 12;
    return { freq, midi, pc, cents, corr: bestCorr };
  }

  function micLoop() {
    if (!mic.active || !mic.analyser) return;
    mic.analyser.getFloatTimeDomainData(mic.buf);
    const res = detectBassPitch(mic.buf, audioCtx.sampleRate);
    const pill = document.getElementById('mic-status-pill');

    if (res) {
      const sign = res.cents >= 0 ? '+' : '';
      const tuneMark = Math.abs(res.cents) <= 12 ? '✓' : res.cents > 0 ? '▲' : '▼';
      pill.classList.remove('is-error');
      pill.innerHTML = `🎤 Sento: <strong>${noteName(res.pc)}</strong> (${Math.round(res.freq)} Hz · ${sign}${res.cents}c ${tuneMark})`;
      updateTunerUI(res);

      if (res.pc === mic.lastPc) {
        mic.stableFrames++;
      } else {
        mic.lastPc = res.pc;
        mic.stableFrames = 1;
      }

      const now = Date.now();
      if (
        mic.stableFrames >= 3 &&
        (res.pc !== mic.lastTriggeredPc || now - mic.lastTriggerTime > 1200)
      ) {
        mic.lastTriggeredPc = res.pc;
        mic.lastTriggerTime = now;
        handleMicNoteInput(res.pc, res.midi);
      }
    } else {
      mic.lastPc = null;
      mic.stableFrames = 0;
      if (Date.now() - mic.lastTriggerTime > 1400) {
        mic.lastTriggeredPc = null;
      }
    }

    mic.rafId = requestAnimationFrame(micLoop);
  }

  async function toggleMic() {
    const btn = document.getElementById('btn-mic');
    const pill = document.getElementById('mic-status-pill');

    if (mic.active) {
      mic.active = false;
      if (mic.rafId) cancelAnimationFrame(mic.rafId);
      if (mic.stream) mic.stream.getTracks().forEach((t) => t.stop());
      mic.stream = null;
      mic.analyser = null;
      btn.classList.remove('active');
      pill.classList.add('hidden');
      syncTunerMicBtn();
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      pill.classList.remove('hidden');
      pill.classList.add('is-error');
      pill.textContent = '⚠️ Il browser non supporta il microfono su questa pagina.';
      return;
    }

    try {
      const ctx = ensureAudio();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      source.connect(analyser);

      mic.active = true;
      mic.stream = stream;
      mic.source = source;
      mic.analyser = analyser;
      mic.buf = new Float32Array(analyser.fftSize);
      btn.classList.add('active');
      pill.classList.remove('hidden', 'is-error');
      pill.textContent = '🎤 In ascolto… suona una nota sul tuo basso!';
      syncTunerMicBtn();
      micLoop();
    } catch (err) {
      pill.classList.remove('hidden');
      pill.classList.add('is-error');
      pill.textContent = '⚠️ Permesso microfono negato o non disponibile. Puoi comunque usare il mouse!';
    }
  }

  function handleMicNoteInput(pc, midi) {
    // Route real bass note into active exercises!
    if (state.activeTab === 'find-e') {
      if (state.eMode === 'random-string' && pc === 4) {
        // Find E on the requested string
        for (let f = 0; f <= state.maxFret; f++) {
          if (getPitchClass(state.eRandomString, f) === 4) {
            handleFindEClick(state.eRandomString, f, 4);
            break;
          }
        }
      } else if (state.eMode === 'find-all' && pc === 4) {
        const allE = getAllEPositions();
        const nextMissing = allE.find((k) => !state.eFound.has(k));
        if (nextMissing) {
          const [s, f] = nextMissing.split('-').map(Number);
          handleFindEClick(s, f, 4);
        }
      }
      return;
    }

    if (state.activeTab === 'scale' && state.scaleMode === 'quiz-degree' && state.scaleQuizTarget) {
      if (pc === state.scaleQuizTarget.pc) {
        // Find first matching cell
        for (let s = 3; s >= 0; s--) {
          for (let f = 0; f <= state.maxFret; f++) {
            if (getPitchClass(s, f) === pc) {
              handleScaleQuizClick(s, f, pc);
              return;
            }
          }
        }
      }
      return;
    }

    if (state.activeTab === 'triads' && state.triadMode === 'build') {
      const triad = TRIADS[state.selectedTriadIdx];
      if (triad.pcs.includes(pc) && !state.triadBuildFound.has(pc)) {
        const match = triad.shape.find((p) => getPitchClass(p.s, p.f) === pc);
        if (match) handleTriadBuildClick(match.s, match.f, pc);
      }
      return;
    }

    if (state.activeTab === 'routine' && state.session.running) {
      const block = SESSION_BLOCKS[state.session.blockIdx];
      if (block.id === 'hunt-e' && pc === 4 && !state.session.huntRevealed) {
        state.session.huntHitByMic = true;
        const cue = document.getElementById('session-live-cue');
        cue.className = 'stage-live-cue cue-green';
        cue.innerHTML = `🎤 <strong>${noteName(4)} riconosciuto sul tuo basso!</strong> Ottimo tempismo!`;
      } else if (block.id === 'final-quiz' && state.session.quizCurrent && state.session.quizCurrent.type === 'fret') {
        if (pc === state.session.quizCurrent.targetPc) {
          answerSessionQuiz(true, `🎤 ${noteName(pc)} suonato sul basso!`);
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // 5. APP STATE
  // --------------------------------------------------------------------------
  const STORAGE_KEY = 'basstrainer_mi_frigio_stats_v1';

  function loadStats() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { completedSessions: 0, lastDate: null };
  }

  function saveStats(stats) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    } catch (_) {}
  }

  const state = {
    notation: 'it',
    maxFret: 20,
    activeTab: 'find-e',
    showGhostNotes: false,
    showFingers: true,
    bpm: 75,
    rhythmMode: 'off', // 'off' | 'click' | 'drums'

    // Tab 1: Find E
    eMode: 'explore',
    eFound: new Set(),
    eWrongCell: null,
    eRandomString: 3,
    eStreak: 0,
    eTotalCorrect: 0,
    eFeedback: { text: '', type: '' },

    // Tab 2: Scale (Solo Mi Frigio — Full Neck Mastery)
    scaleRootPc: 4,
    scaleView: 'all',
    scaleLabel: 'name',
    scaleMode: 'explore', // 'explore' | 'flashcard' | 'quiz-degree'
    scaleQuizTarget: null,
    scaleQuizStreak: 0,
    scaleQuizFeedback: { text: '', type: '' },
    flashcardCell: null, // { s, f, pc }
    flashcardStreak: 0,
    flashcardFeedback: { text: '', type: '' },

    // Tab 3: Triads (in frets 0-4)
    selectedTriadIdx: 0,
    triadView: 'shape',
    triadMode: 'explore',
    triadBuildFound: new Set(),
    triadBuildStreak: 0,
    triadBuildFeedback: { text: '', type: '' },
    triadEarTargetIdx: 0,
    triadEarStreak: 0,
    triadEarAnswered: false,
    triadEarFeedback: { text: '', type: '' },

    // Tab 4: Mi minore Inversions across full neck
    invFilter: 'all-pos', // 'all-pos' | 'root' | 'first' | 'second' | 'neck'
    invSelectedIdx: 0,
    invMode: 'explore', // 'explore' | 'quiz'
    invQuizIdx: 0,
    invQuizStreak: 0,
    invQuizAnswered: false,
    invQuizFeedback: { text: '', type: '' },

    // Tab 4: 15-Minute Guided Session
    stats: loadStats(),
    // Tab 6: Custom Loop Builder
    loop: {
      notes: [
        { s: 3, f: 0 }, { s: 3, f: 1 }, { s: 3, f: 3 },
        { s: 2, f: 0 }, { s: 2, f: 2 }, { s: 2, f: 3 },
        { s: 1, f: 0 }, { s: 1, f: 2 }, { s: 1, f: 3 },
        { s: 0, f: 0 }, { s: 0, f: 2 }, { s: 0, f: 4 }, { s: 0, f: 5 }, { s: 0, f: 7 }, { s: 0, f: 9 },
      ],
      order: 'pingpong', // 'click' | 'asc' | 'pingpong'
      repeat: true,
      countIn: true,
      accomp: 'click', // 'click' | 'drums' | 'none'
      playing: false,
      timerId: null,
      stepIdx: 0,
      saved: [],
    },
    session: {
      running: false,
      blockIdx: 0,
      secondsLeft: SESSION_BLOCKS[0].duration,
      completedBlocks: new Set(),
      guideAudio: true,
      timerId: null,
      // Block 0 (Hunt E)
      huntString: 3,
      huntRevealed: false,
      huntHitByMic: false,
      // Block 1 (Scale Flow)
      scaleBox: 'open',
      scaleStep: 0,
      // Block 2 (Groove Em <-> F)
      grooveTriadIdx: 0, // 0 (Em) or 1 (F)
      // Block 3 (All 7 Triads)
      chainTriadIdx: 0,
      // Block 4 (Final Quiz)
      quizIndex: 0,
      quizScore: 0,
      quizCurrent: null,
      quizDone: false,
    },
  };

  // --------------------------------------------------------------------------
  // 6. HELPERS
  // --------------------------------------------------------------------------
  function noteName(pc) {
    const idx = ((pc % 12) + 12) % 12;
    return state.notation === 'it' ? NOTE_NAMES_IT[idx] : NOTE_NAMES_EN[idx];
  }

  function stringName(sObj) {
    return state.notation === 'it' ? sObj.nameIt : sObj.nameEn;
  }

  function triadDisplayName(t) {
    return state.notation === 'it' ? t.nameIt : t.nameEn;
  }

  function cellKey(s, f) {
    return `${s}-${f}`;
  }

  function getMidi(s, f) {
    return STRINGS[s].openMidi + f;
  }

  function getPitchClass(s, f) {
    return (STRINGS[s].pc + f) % 12;
  }

  function getAllEPositions() {
    const list = [];
    for (let s = 0; s < 4; s++) {
      for (let f = 0; f <= state.maxFret; f++) {
        if (getPitchClass(s, f) === 4) list.push(cellKey(s, f));
      }
    }
    return list;
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function flashPlayingCell(s, f, durationMs = 420) {
    const cell = document.querySelector(`.fb-cell[data-string="${s}"][data-fret="${f}"]`);
    if (!cell) return;
    let dot = cell.querySelector('.note-dot');
    let tempDot = false;
    if (!dot) {
      dot = document.createElement('span');
      dot.className = 'note-dot role-root';
      dot.textContent = noteName(getPitchClass(s, f));
      cell.appendChild(dot);
      tempDot = true;
    }
    dot.classList.add('is-playing');
    const t = setTimeout(() => {
      dot.classList.remove('is-playing');
      if (tempDot && dot.parentNode) dot.parentNode.removeChild(dot);
    }, durationMs);
    playbackTimers.push(t);
  }

  // --------------------------------------------------------------------------
  // 7. FRETBOARD RENDERER
  // --------------------------------------------------------------------------
  function getCellVisual(s, f) {
    const pc = getPitchClass(s, f);
    const key = cellKey(s, f);

    // TAB 1: TROVA IL MI
    if (state.activeTab === 'find-e') {
      if (state.eMode === 'explore') {
        if (pc === 4) return { role: 'root', text: noteName(4) };
      } else {
        if (state.eFound.has(key)) return { role: 'found', text: noteName(4) };
        if (state.eWrongCell === key) return { role: 'wrong', text: noteName(pc) };
      }
    }

    // TAB 2: SCALA MI FRIGIO & NOTE DEL MANICO
    if (state.activeTab === 'scale') {
      const activeScaleMap = getPhrygianMap(4);
      if (state.scaleMode === 'flashcard') {
        if (state.flashcardCell && state.flashcardCell.s === s && state.flashcardCell.f === f) {
          return { role: 'mystery', text: '?' };
        }
        return null;
      }
      if (state.scaleMode === 'quiz-degree') {
        if (pc === 4 && (!state.scaleQuizTarget || state.scaleQuizTarget.pc !== 4)) {
          return { role: 'root', text: state.scaleLabel === 'degree' ? '1' : noteName(4) };
        }
        if (state.eFound.has(key)) return { role: 'found', text: noteName(pc) };
        if (state.eWrongCell === key) return { role: 'wrong', text: noteName(pc) };
      } else {
        const view = getScaleViewData(state.scaleView, 4);
        const scaleNote = activeScaleMap.get(pc);
        if (!view.positions) {
          if (scaleNote) {
            return {
              role: scaleNote.role,
              text: state.scaleLabel === 'degree' ? scaleNote.degree : noteName(pc),
            };
          }
        } else {
          const match = view.positions.find((p) => p.s === s && p.f === f);
          if (match && scaleNote) {
            return {
              role: scaleNote.role,
              text: state.scaleLabel === 'degree' ? scaleNote.degree : noteName(pc),
              finger: match.finger,
            };
          }
        }
      }
    }

    // TAB 3: TRIADI DEL MI FRIGIO
    if (state.activeTab === 'triads') {
      const triad = TRIADS[state.selectedTriadIdx];
      if (state.triadMode === 'build') {
        if (state.triadBuildFound.has(pc)) {
          const idx = triad.pcs.indexOf(pc);
          const role = idx === 0 ? 'root' : idx === 1 ? 'third' : 'fifth';
          return { role, text: noteName(pc) };
        }
        if (state.eWrongCell === key) return { role: 'wrong', text: noteName(pc) };
      } else if (state.triadMode === 'ear') {
        if (state.triadEarAnswered) {
          const target = TRIADS[state.triadEarTargetIdx];
          const match = target.shape.find((p) => p.s === s && p.f === f);
          if (match) return { role: match.role, text: noteName(pc), finger: match.finger };
        }
      } else {
        if (state.triadView === 'shape') {
          const match = triad.shape.find((p) => p.s === s && p.f === f);
          if (match) return { role: match.role, text: noteName(pc), finger: match.finger };
        } else {
          const idx = triad.pcs.indexOf(pc);
          if (idx !== -1) {
            const role = idx === 0 ? 'root' : idx === 1 ? 'third' : 'fifth';
            return { role, text: noteName(pc) };
          }
        }
      }
    }

    // TAB 4: RIVOLTI DI MI MINORE SU TUTTO IL MANICO
    if (state.activeTab === 'inversions') {
      if (state.invMode === 'quiz') {
        const inv = EM_INVERSIONS[state.invQuizIdx];
        const match = inv.shape.find((p) => p.s === s && p.f === f);
        if (match) {
          return { role: match.role, text: state.invQuizAnswered ? noteName(pc) : '●', finger: match.finger };
        }
        return null;
      }
      if (state.invFilter === 'neck') {
        if (pc === 4) return { role: 'root', text: noteName(4) };
        if (pc === 7) return { role: 'third', text: noteName(7) };
        if (pc === 11) return { role: 'fifth', text: noteName(11) };
        return null;
      }
      const inv = EM_INVERSIONS[state.invSelectedIdx];
      const match = inv.shape.find((p) => p.s === s && p.f === f);
      if (match) return { role: match.role, text: noteName(pc), finger: match.finger };
      return null;
    }

    // TAB 4b: SESSIONE GUIDATA 15 MINUTI
    if (state.activeTab === 'routine') {
      const block = SESSION_BLOCKS[state.session.blockIdx];
      if (block.id === 'hunt-e') {
        if (state.session.huntRevealed && s === state.session.huntString && pc === 4) {
          return { role: 'found', text: noteName(4) };
        }
      } else if (block.id === 'scale-flow') {
        const view = getScaleViewData(state.session.scaleBox, 4);
        const match = view.positions.find((p) => p.s === s && p.f === f);
        const scaleNote = PHRYGIAN_MAP.get(pc);
        if (match && scaleNote) {
          return { role: scaleNote.role, text: noteName(pc), finger: match.finger };
        }
      } else if (block.id === 'groove-ef') {
        const triad = TRIADS[state.session.grooveTriadIdx];
        const match = triad.shape.find((p) => p.s === s && p.f === f);
        if (match) return { role: match.role, text: noteName(pc), finger: match.finger };
      } else if (block.id === 'all-triads') {
        const triad = TRIADS[state.session.chainTriadIdx];
        const match = triad.shape.find((p) => p.s === s && p.f === f);
        if (match) return { role: match.role, text: noteName(pc), finger: match.finger };
      } else if (block.id === 'final-quiz') {
        const q = state.session.quizCurrent;
        if (q && q.type === 'fret') {
          if (pc === 4 && q.targetPc !== 4) {
            return { role: 'root', text: noteName(4) };
          }
        }
      }
    }

    // TAB 6: CREA & LOOP
    if (state.activeTab === 'loop-maker') {
      const idx = state.loop.notes.findIndex((n) => n.s === s && n.f === f);
      if (idx !== -1) {
        const role = pc === 4 ? 'root' : pc === 5 ? 'b2' : 'scale';
        return { role, text: noteName(pc) };
      }
    }

    if (state.showGhostNotes) {
      return { role: 'ghost', text: noteName(pc) };
    }
    return null;
  }

  function renderLegend() {
    const legendEl = document.getElementById('fretboard-legend');
    let items = [];

    const activeBlock = SESSION_BLOCKS[state.session.blockIdx];
    const isScaleView =
      state.activeTab === 'scale' ||
      (state.activeTab === 'routine' && activeBlock.id === 'scale-flow');
    const isTriadView =
      state.activeTab === 'triads' ||
      state.activeTab === 'inversions' ||
      (state.activeTab === 'routine' && (activeBlock.id === 'groove-ef' || activeBlock.id === 'all-triads'));

    if (isScaleView) {
      const rootPc = state.activeTab === 'scale' ? state.scaleRootPc : 4;
      items = [
        { color: 'var(--amber)', label: `${noteName(rootPc)} (1 · Tonica)` },
        { color: 'var(--coral)', label: `${noteName((rootPc + 1) % 12)} (b2 · Nota Frigia)` },
        { color: 'var(--teal)', label: 'Altre note della scala' },
      ];
    } else if (isTriadView) {
      items = [
        { color: 'var(--amber)', label: 'Fondamentale (1)' },
        { color: 'var(--sky)', label: 'Terza (3 / b3)' },
        { color: 'var(--violet)', label: 'Quinta (5 / b5)' },
      ];
    } else {
      items = [
        { color: 'var(--amber)', label: `${noteName(4)} (Tonica)` },
        { color: 'var(--green)', label: 'Trovato' },
      ];
    }

    legendEl.innerHTML = items
      .map(
        (it) =>
          `<span class="legend-item"><span class="legend-dot" style="background:${it.color}"></span>${it.label}</span>`
      )
      .join('');
  }

  function renderFretboardHeader() {
    const titleEl = document.getElementById('fretboard-title');
    const hintEl = document.getElementById('fretboard-hint');

    if (state.activeTab === 'find-e') {
      if (state.eMode === 'explore') {
        titleEl.textContent = `Manico del Basso — Tutti i ${noteName(4)} (0–${state.maxFret}° tasto)`;
        hintEl.textContent = 'Clicca su qualsiasi nota per ascoltarla. Osserva come i pallini sul manico (tasti 7, 9, 12) ti aiutano a ricordare le posizioni!';
      } else if (state.eMode === 'find-all') {
        titleEl.textContent = `Sfida: clicca TUTTI i ${noteName(4)} sul manico!`;
        hintEl.textContent = `Trova tutti i ${noteName(4)} dal tasto 0 al ${state.maxFret}° tasto (o suonali con 🎤 Mic Basso).`;
      } else {
        const sObj = STRINGS[state.eRandomString];
        titleEl.textContent = `Sfida veloce: trova il ${noteName(4)} sulla ${sObj.numLabel} corda (${stringName(sObj)})`;
        hintEl.textContent = 'La corda richiesta è evidenziata sul manico. Clicca il tasto giusto o suonalo sul basso!';
      }
    } else if (state.activeTab === 'scale') {
      if (state.scaleMode === 'flashcard') {
        titleEl.textContent = 'Flashcard Note del Manico — Che nota è il tasto con "?"?';
        hintEl.textContent = 'Scegli il nome della nota tra le 7 note naturali del Mi Frigio (Mi, Fa, Sol, La, Si, Do, Re) per memorizzare tutto il manico!';
      } else if (state.scaleMode === 'quiz-degree') {
        titleEl.textContent = 'Quiz Scala Mi Frigio — Trova la nota richiesta';
        hintEl.textContent = 'I Mi sono mostrati in oro come riferimento. Clicca (o suona) la nota richiesta!';
      } else {
        titleEl.textContent = getScaleViewData(state.scaleView, 4).title;
        hintEl.textContent = 'Clicca i tasti per suonare la scala o premi "Ascolta Esercizio". I numeri piccoli in alto a destra sono le dita (0–4)!';
      }
    } else if (state.activeTab === 'triads') {
      const t = TRIADS[state.selectedTriadIdx];
      if (state.triadMode === 'build') {
        titleEl.textContent = `Costruisci la triade: ${t.roman} — ${triadDisplayName(t)}`;
        hintEl.textContent = 'Clicca (o suona col microfono) le 3 note che compongono questa triade.';
      } else if (state.triadMode === 'ear') {
        titleEl.textContent = 'Allenamento Orecchio — Quale triade hai sentito?';
        hintEl.textContent = 'Ascolta l’arpeggio e scegli la triade corretta nel riquadro qui sotto.';
      } else {
        const modeText = state.triadView === 'shape' ? 'Forma compatta' : 'Tutte le posizioni';
        titleEl.textContent = `Triade ${t.roman} — ${triadDisplayName(t)} (${modeText})`;
        hintEl.textContent = 'Oro = Fondamentale, Azzurro = Terza, Viola = Quinta. I numeri piccoli sui pallini indicano le dita (1–4)!';
      }
    } else if (state.activeTab === 'inversions') {
      if (state.invMode === 'quiz') {
        titleEl.textContent = 'Quiz Rivolti di Mi Minore — Quale rivolto vedi sul manico?';
        hintEl.textContent = 'Osserva qual è la nota più grave (Oro = Mi, Azzurro = Sol, Viola = Si) e scegli il rivolto!';
      } else if (state.invFilter === 'neck') {
        titleEl.textContent = 'Mi Minore (Mi · Sol · Si) — Tutte le posizioni su tutto il manico';
        hintEl.textContent = 'Oro = Mi (Tonica), Azzurro = Sol (b3), Viola = Si (5). Tutte le note della triade di Mi minore da 0 a 20!';
      } else {
        const inv = EM_INVERSIONS[state.invSelectedIdx];
        titleEl.textContent = `Mi Minore — ${inv.typeLabel} (${inv.order}) · ${inv.zone}`;
        hintEl.textContent = 'Oro = Mi (1), Azzurro = Sol (b3), Viola = Si (5). I numeri piccoli indicano le dita (0–4)!';
      }
    } else if (state.activeTab === 'routine') {
      const block = SESSION_BLOCKS[state.session.blockIdx];
      if (block.id === 'hunt-e') {
        const sObj = STRINGS[state.session.huntString];
        titleEl.textContent = `Sessione · Blocco 1: Caccia al ${noteName(4)} (${sObj.numLabel} corda — ${stringName(sObj)})`;
        hintEl.textContent = 'Suona il Mi sulla corda evidenziata sul tuo basso: alla battuta successiva vedrai la risposta!';
      } else if (block.id === 'scale-flow') {
        const boxName = state.session.scaleBox === 'open' ? 'Posizione Aperta (0–4)' : 'Box 7° Tasto';
        titleEl.textContent = `Sessione · Blocco 2: Scala Mi Frigio — ${boxName}`;
        hintEl.textContent = 'Segui il pallino che si illumina a tempo con la batteria!';
      } else if (block.id === 'groove-ef') {
        const t = TRIADS[state.session.grooveTriadIdx];
        titleEl.textContent = `Sessione · Blocco 3: Groove Frigio — Ora suona ${t.roman} (${triadDisplayName(t)})`;
        hintEl.textContent = 'Alterna Mi minore e Fa Maggiore a tempo: 1 battuta per accordo!';
      } else if (block.id === 'all-triads') {
        const t = TRIADS[state.session.chainTriadIdx];
        titleEl.textContent = `Sessione · Blocco 4: 7 Triadi a catena — Ora: ${t.roman} (${triadDisplayName(t)})`;
        hintEl.textContent = 'Segui le forme compatte sul manico, una battuta per ogni triade!';
      } else {
        titleEl.textContent = 'Sessione · Blocco 5: Quiz Lampo Finale';
        hintEl.textContent = 'Rispondi alle 5 domande veloci qui sotto (o cliccando/suonando sul manico)!';
      }
    } else if (state.activeTab === 'loop-maker') {
      titleEl.textContent = `Crea & Loop — Il tuo esercizio personalizzato (${state.loop.notes.length} note)`;
      hintEl.textContent = 'Clicca sui tasti del manico per aggiungere note alla sequenza. Poi premi "▶ Suona in Loop" qui sotto!';
    }

    renderLegend();
  }

  function renderFretboard() {
    const fbSection = document.getElementById('fretboard-section');
    if (state.activeTab === 'pdf-gen') {
      fbSection.classList.add('hidden');
      return;
    }
    fbSection.classList.remove('hidden');
    renderFretboardHeader();

    const fb = document.getElementById('fretboard');
    fb.classList.toggle('is-20', state.maxFret >= 20);
    const cols = state.maxFret + 1;
    const inlaySingle = new Set([3, 5, 7, 9, 15, 17, 19, 21]);

    const grid = document.createElement('div');
    grid.className = 'fb-grid';
    const minColPx = state.maxFret >= 24 ? 34 : state.maxFret >= 20 ? 38 : 44;
    grid.style.gridTemplateColumns = `56px 50px repeat(${state.maxFret}, minmax(${minColPx}px, 1fr))`;

    const highlightString =
      (state.activeTab === 'find-e' && state.eMode === 'random-string')
        ? state.eRandomString
        : (state.activeTab === 'routine' && SESSION_BLOCKS[state.session.blockIdx].id === 'hunt-e')
          ? state.session.huntString
          : -1;

    for (let s = 0; s < 4; s++) {
      const sObj = STRINGS[s];

      const label = document.createElement('div');
      label.className = 'fb-string-label';
      label.innerHTML = `<span>${stringName(sObj)}</span><small>${sObj.numLabel}</small>`;
      grid.appendChild(label);

      for (let f = 0; f < cols; f++) {
        const cell = document.createElement('div');
        cell.className = 'fb-cell' + (f === 0 ? ' is-open' : '');
        cell.dataset.string = s;
        cell.dataset.fret = f;

        if (s === highlightString) {
          cell.classList.add('is-target-string');
        }

        if (s === 1 && inlaySingle.has(f)) {
          const dot = document.createElement('span');
          dot.className = 'fb-inlay-dot fb-inlay-double-bottom';
          cell.appendChild(dot);
        }
        if ((f === 12 || f === 24) && (s === 0 || s === 3)) {
          const dot = document.createElement('span');
          dot.className = 'fb-inlay-dot fb-inlay-center';
          cell.appendChild(dot);
        }

        const visual = getCellVisual(s, f);
        if (visual) {
          const nd = document.createElement('span');
          nd.className = `note-dot role-${visual.role}`;
          nd.textContent = visual.text;
          if (state.showFingers && visual.finger !== undefined) {
            const fbBadge = document.createElement('span');
            fbBadge.className = 'finger-badge';
            fbBadge.textContent = String(visual.finger);
            nd.appendChild(fbBadge);
          }
          cell.appendChild(nd);
        }

        cell.addEventListener('click', () => handleFretClick(s, f));
        grid.appendChild(cell);
      }
    }

    const emptyCorner = document.createElement('div');
    grid.appendChild(emptyCorner);
    for (let f = 0; f < cols; f++) {
      const num = document.createElement('div');
      const isMarked = inlaySingle.has(f) || f === 12 || f === 24;
      num.className = 'fb-fret-num' + (isMarked ? ' marked' : '');
      num.textContent = f === 0 ? '0' : String(f);
      grid.appendChild(num);
    }

    fb.innerHTML = '';
    fb.appendChild(grid);
  }

  // --------------------------------------------------------------------------
  // 8. FRETBOARD CLICK HANDLING
  // --------------------------------------------------------------------------
  function handleFretClick(s, f) {
    const midi = getMidi(s, f);
    const pc = getPitchClass(s, f);
    const sObj = STRINGS[s];

    playBassNote(midi);
    flashPlayingCell(s, f, 320);

    const infoEl = document.getElementById('last-note-info');
    const activeRootPc = state.activeTab === 'scale' ? state.scaleRootPc : 4;
    const activeMap = getPhrygianMap(activeRootPc);
    const scaleLabelName = `${noteName(activeRootPc)} Frigio`;
    const degInfo = activeMap.has(pc)
      ? ` · grado <strong>${activeMap.get(pc).degree}</strong> del ${scaleLabelName}`
      : ` · fuori dalla scala ${scaleLabelName}`;
    infoEl.innerHTML = `🔊 <strong>${noteName(pc)}</strong> — ${sObj.numLabel} corda (${stringName(sObj)}), tasto <strong>${f}</strong>${degInfo}`;

    if (state.activeTab === 'find-e') {
      handleFindEClick(s, f, pc);
    } else if (state.activeTab === 'scale' && state.scaleMode === 'quiz-degree') {
      handleScaleQuizClick(s, f, pc);
    } else if (state.activeTab === 'triads' && state.triadMode === 'build') {
      handleTriadBuildClick(s, f, pc);
    } else if (state.activeTab === 'inversions') {
      if (state.invMode === 'quiz') {
        titleEl.textContent = 'Quiz Rivolti di Mi Minore — Quale rivolto vedi sul manico?';
        hintEl.textContent = 'Osserva qual è la nota più grave (Oro = Mi, Azzurro = Sol, Viola = Si) e scegli il rivolto!';
      } else if (state.invFilter === 'neck') {
        titleEl.textContent = 'Mi Minore (Mi · Sol · Si) — Tutte le posizioni su tutto il manico';
        hintEl.textContent = 'Oro = Mi (Tonica), Azzurro = Sol (b3), Viola = Si (5). Tutte le note della triade di Mi minore da 0 a 20!';
      } else {
        const inv = EM_INVERSIONS[state.invSelectedIdx];
        titleEl.textContent = `Mi Minore — ${inv.typeLabel} (${inv.order}) · ${inv.zone}`;
        hintEl.textContent = 'Oro = Mi (1), Azzurro = Sol (b3), Viola = Si (5). I numeri piccoli indicano le dita (0–4)!';
      }
    } else if (state.activeTab === 'routine') {
      const block = SESSION_BLOCKS[state.session.blockIdx];
      if (block.id === 'final-quiz' && state.session.quizCurrent && state.session.quizCurrent.type === 'fret') {
        const q = state.session.quizCurrent;
        const ok = pc === q.targetPc && (q.targetString === undefined || s === q.targetString);
        answerSessionQuiz(ok, ok ? `✅ Esatto! ${noteName(pc)} (${sObj.numLabel} corda, tasto ${f})` : `❌ Hai cliccato ${noteName(pc)}.`);
      }
    } else if (state.activeTab === 'loop-maker') {
      state.loop.notes.push({ s, f });
      renderLoopMakerUI();
      renderFretboard();
    }
  }

  // --------------------------------------------------------------------------
  // 9. TAB 1: TROVA IL MI
  // --------------------------------------------------------------------------
  function handleFindEClick(s, f, pc) {
    const key = cellKey(s, f);

    if (state.eMode === 'find-all') {
      const allE = getAllEPositions();
      if (pc === 4) {
        if (!state.eFound.has(key)) {
          state.eFound.add(key);
          state.eWrongCell = null;
          if (state.eFound.size === allE.length) {
            state.eFeedback = { text: `🎉 Fantastico! Hai trovato tutti i ${allE.length} ${noteName(4)} sul manico!`, type: 'ok' };
            playChime();
          } else {
            state.eFeedback = { text: `✅ Giusto! ${STRINGS[s].numLabel} corda, tasto ${f}. Te ne mancano ${allE.length - state.eFound.size}.`, type: 'ok' };
          }
        }
      } else {
        state.eWrongCell = key;
        state.eFeedback = { text: `❌ Quello è un ${noteName(pc)} (${STRINGS[s].numLabel} corda, tasto ${f}). Riprova!`, type: 'err' };
      }
      renderFindEPanel();
      renderFretboard();
      return;
    }

    if (state.eMode === 'random-string') {
      if (s !== state.eRandomString) {
        state.eFeedback = {
          text: `☝️ Clicca sulla ${STRINGS[state.eRandomString].numLabel} corda (${stringName(STRINGS[state.eRandomString])}), quella evidenziata!`,
          type: 'info',
        };
        renderFindEPanel();
        return;
      }

      if (pc === 4) {
        state.eFound.clear();
        state.eFound.add(key);
        state.eWrongCell = null;
        state.eStreak++;
        state.eTotalCorrect++;
        state.eFeedback = { text: `✅ Perfetto! ${STRINGS[s].numLabel} corda, tasto ${f} è un ${noteName(4)}!`, type: 'ok' };
        renderFindEPanel();
        renderFretboard();

        setTimeout(() => {
          if (state.eMode !== 'random-string') return;
          state.eFound.clear();
          let next = Math.floor(Math.random() * 4);
          if (next === state.eRandomString) next = (next + 1 + Math.floor(Math.random() * 3)) % 4;
          state.eRandomString = next;
          renderFindEPanel();
          renderFretboard();
        }, 750);
      } else {
        state.eWrongCell = key;
        state.eStreak = 0;
        state.eFeedback = { text: `❌ Quello è ${noteName(pc)}. Cerca il ${noteName(4)} sulla ${STRINGS[s].numLabel} corda!`, type: 'err' };
        renderFindEPanel();
        renderFretboard();
      }
    }
  }

  function renderFindEPanel() {
    const panel = document.getElementById('e-exercise-panel');
    if (state.eMode === 'explore') {
      panel.innerHTML = `
        <div class="exercise-prompt">Modalità Esplorazione</div>
        <p class="muted">Osserva tutti i <strong>${noteName(4)}</strong> illuminati in oro sul manico e cliccali uno a uno. Quando ti senti pronto, prova <strong>"Trovali tutti"</strong> o la <strong>"Sfida corda casuale"</strong> (funzionano anche con <strong>🎤 Mic Basso</strong>!).</p>
      `;
      return;
    }

    if (state.eMode === 'find-all') {
      const total = getAllEPositions().length;
      panel.innerHTML = `
        <div class="exercise-stats"><span class="stat-chip">Trovati: ${state.eFound.size} / ${total}</span></div>
        <div class="exercise-prompt">Clicca tutti i ${noteName(4)} sul manico (tasti 0–${state.maxFret})</div>
        <div class="feedback-msg feedback-${state.eFeedback.type}">${state.eFeedback.text}</div>
        <div style="margin-top:12px;"><button id="btn-reset-find-all" class="btn-secondary">↺ Ricomincia</button></div>
      `;
      document.getElementById('btn-reset-find-all').addEventListener('click', () => {
        state.eFound.clear();
        state.eWrongCell = null;
        state.eFeedback = { text: 'Via! Trova tutti i ' + noteName(4) + '.', type: 'info' };
        renderFindEPanel();
        renderFretboard();
      });
      return;
    }

    if (state.eMode === 'random-string') {
      const sObj = STRINGS[state.eRandomString];
      panel.innerHTML = `
        <div class="exercise-stats">
          <span class="stat-chip">🔥 Serie: ${state.eStreak}</span>
          <span class="stat-chip">✅ Totali: ${state.eTotalCorrect}</span>
        </div>
        <div class="exercise-prompt">Trova un ${noteName(4)} sulla <span style="color:var(--amber)">${sObj.numLabel} corda (${stringName(sObj)})</span></div>
        <div class="feedback-msg feedback-${state.eFeedback.type}">${state.eFeedback.text}</div>
      `;
    }
  }

  // --------------------------------------------------------------------------
  // 10. TAB 2: SCALA FRIGIA (Mi Frigio + altre tonalità)
  // --------------------------------------------------------------------------
  function renderScaleNoteStrip() {
    document.querySelectorAll('[data-scale-root]').forEach((btn) => {
      btn.textContent = noteName(Number(btn.dataset.scaleRoot));
    });
    const strip = document.getElementById('scale-note-strip');
    const notes = getPhrygianNotes(state.scaleRootPc);
    const seq = getScaleViewData('open', state.scaleRootPc).sequence;
    strip.innerHTML = notes.map((n, i) => {
      const cls = n.role === 'root' ? 'is-root' : n.role === 'b2' ? 'is-b2' : '';
      return `
        <button class="note-chip ${cls}" data-scale-idx="${i}" title="${n.desc}">
          <strong>${noteName(n.pc)}</strong>
          <small>${n.degree}</small>
        </button>
      `;
    }).join('');

    strip.querySelectorAll('.note-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const idx = Number(chip.dataset.scaleIdx);
        if (seq[idx]) {
          const [s, f] = seq[idx];
          playBassNote(getMidi(s, f));
          flashPlayingCell(s, f, 400);
        }
      });
    });
  }

  function renderScaleTip() {
    document.getElementById('scale-position-tip').innerHTML = getScaleViewData(state.scaleView, state.scaleRootPc).tip;
  }

  function playScaleSequence() {
    stopPlayback();
    const seq = getScaleViewData(state.scaleView, state.scaleRootPc).sequence;
    const full = [...seq, ...seq.slice(0, -1).reverse()];
    const stepMs = Math.round((60 / state.bpm) * 1000);

    full.forEach(([s, f], i) => {
      const t = setTimeout(() => {
        playBassNote(getMidi(s, f), (stepMs / 1000) * 1.15);
        flashPlayingCell(s, f, stepMs * 0.85);
      }, i * stepMs);
      playbackTimers.push(t);
    });
  }

  function pickNextScaleQuiz() {
    const notes = getPhrygianNotes(state.scaleRootPc);
    state.scaleQuizTarget = notes[Math.floor(Math.random() * notes.length)];
    state.eFound.clear();
    state.eWrongCell = null;
  }

  function handleScaleQuizClick(s, f, pc) {
    if (!state.scaleQuizTarget) return;
    const key = cellKey(s, f);
    if (pc === state.scaleQuizTarget.pc) {
      state.eFound.clear();
      state.eFound.add(key);
      state.eWrongCell = null;
      state.scaleQuizStreak++;
      state.scaleQuizFeedback = {
        text: `✅ Esatto! ${noteName(pc)} è il grado ${state.scaleQuizTarget.degree} (${state.scaleQuizTarget.desc}).`,
        type: 'ok',
      };
      renderScaleQuizPanel();
      renderFretboard();
      setTimeout(() => {
        if (state.scaleMode !== 'quiz-degree') return;
        pickNextScaleQuiz();
        renderScaleQuizPanel();
        renderFretboard();
      }, 950);
    } else {
      state.eWrongCell = key;
      state.scaleQuizStreak = 0;
      state.scaleQuizFeedback = {
        text: `❌ Hai cliccato ${noteName(pc)}. Cerchiamo il grado ${state.scaleQuizTarget.degree} (${noteName(state.scaleQuizTarget.pc)}).`,
        type: 'err',
      };
      renderScaleQuizPanel();
      renderFretboard();
    }
  }

  function pickNextFlashcard() {
    const candidates = [];
    for (let s = 0; s < 4; s++) {
      for (let f = 0; f <= state.maxFret; f++) {
        const pc = getPitchClass(s, f);
        if (PHRYGIAN_MAP.has(pc)) candidates.push({ s, f, pc });
      }
    }
    state.flashcardCell = candidates[Math.floor(Math.random() * candidates.length)];
  }

  function renderScaleQuizPanel() {
    const panel = document.getElementById('scale-quiz-panel');
    if (state.scaleMode === 'explore') {
      panel.classList.add('hidden');
      return;
    }
    panel.classList.remove('hidden');

    if (state.scaleMode === 'flashcard') {
      if (!state.flashcardCell) pickNextFlashcard();
      const fc = state.flashcardCell;
      const sObj = STRINGS[fc.s];
      panel.innerHTML = `
        <div class="exercise-stats">
          <span class="stat-chip">🔥 Serie: ${state.flashcardStreak}</span>
          <span class="stat-chip">📍 ${sObj.numLabel} corda (${stringName(sObj)}), tasto ${fc.f}</span>
        </div>
        <div class="exercise-prompt">Che nota naturale del Mi Frigio è il tasto illuminato con <strong>?</strong> sul manico?</div>
        <div class="flashcard-note-btns">
          ${PHRYGIAN_NOTES.map((n) => `<button class="quiz-opt-btn" data-fc-pc="${n.pc}">${noteName(n.pc)}</button>`).join('')}
        </div>
        <div class="feedback-msg feedback-${state.flashcardFeedback.type}">${state.flashcardFeedback.text}</div>
      `;

      panel.querySelectorAll('[data-fc-pc]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const chosen = Number(btn.dataset.fcPc);
          playBassNote(getMidi(fc.s, fc.f));
          if (chosen === fc.pc) {
            state.flashcardStreak++;
            state.flashcardFeedback = {
              text: `✅ Esatto! ${sObj.numLabel} corda, tasto ${fc.f} è un ${noteName(fc.pc)}!`,
              type: 'ok',
            };
            pickNextFlashcard();
          } else {
            state.flashcardStreak = 0;
            state.flashcardFeedback = {
              text: `❌ No, quello è ${noteName(fc.pc)} (${sObj.numLabel} corda, tasto ${fc.f}). Riprova sul prossimo!`,
              type: 'err',
            };
            pickNextFlashcard();
          }
          renderScaleQuizPanel();
          renderFretboard();
        });
      });
      return;
    }

    if (!state.scaleQuizTarget) pickNextScaleQuiz();
    const t = state.scaleQuizTarget;
    panel.innerHTML = `
      <div class="exercise-stats"><span class="stat-chip">🔥 Serie: ${state.scaleQuizStreak}</span></div>
      <div class="exercise-prompt">
        Clicca (o suona col basso) il grado <span style="color:var(--amber)">${t.degree}</span> del Mi Frigio — <em>${t.desc}</em>
      </div>
      <div class="feedback-msg feedback-${state.scaleQuizFeedback.type}">${state.scaleQuizFeedback.text}</div>
    `;
  }

  // --------------------------------------------------------------------------
  // 11. TAB 3: TRIADI DEL MI FRIGIO
  // --------------------------------------------------------------------------
  function renderTriadCards() {
    const container = document.getElementById('triad-cards');
    container.innerHTML = TRIADS.map((t, idx) => {
      const active = idx === state.selectedTriadIdx ? 'active' : '';
      return `
        <button class="triad-card ${active}" data-triad-idx="${idx}" role="listitem">
          <div class="triad-roman">${t.roman}</div>
          <div class="triad-name">${triadDisplayName(t)}</div>
          <div class="triad-quality ${t.qClass}">${t.quality}</div>
          <div class="triad-notes-mini">${t.pcs.map(noteName).join(' · ')}</div>
        </button>
      `;
    }).join('');

    container.querySelectorAll('.triad-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopPlayback();
        state.selectedTriadIdx = Number(btn.dataset.triadIdx);
        state.triadBuildFound.clear();
        state.eWrongCell = null;
        state.triadBuildFeedback = { text: '', type: '' };
        renderTriadsTab();
        renderFretboard();
        if (state.triadMode === 'explore') {
          playTriadArpeggio(state.selectedTriadIdx, false);
        }
      });
    });
  }

  function renderTriadDetail() {
    const t = TRIADS[state.selectedTriadIdx];
    const card = document.getElementById('triad-detail-card');
    card.innerHTML = `
      <h3>${t.roman} — ${triadDisplayName(t)} <span class="triad-quality ${t.qClass}" style="margin-left:6px;vertical-align:middle;">${t.quality}</span></h3>
      <p>${t.feel}</p>
      <div class="callout callout-amber">
        <strong>Le 3 note della triade:</strong>
        <div class="note-strip">
          ${t.pcs.map((pc, i) => `
            <div class="note-chip ${i === 0 ? 'is-root' : ''}" data-triad-note="${i}">
              <strong>${noteName(pc)}</strong>
              <small>${t.intervals[i]}</small>
            </div>
          `).join('')}
        </div>
      </div>
      <div class="tip-box">
        <strong>✋ Come suonarla sul basso (forma compatta):</strong>
        <p>${t.fingering}</p>
      </div>
    `;

    card.querySelectorAll('[data-triad-note]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const i = Number(chip.dataset.triadNote);
        const pos = t.shape[i];
        playBassNote(getMidi(pos.s, pos.f));
        flashPlayingCell(pos.s, pos.f, 450);
      });
    });
  }

  function playTriadArpeggio(triadIdx, upDown = true) {
    stopPlayback();
    const t = TRIADS[triadIdx];
    const notes = upDown
      ? [t.shape[0], t.shape[1], t.shape[2], t.shape[1], t.shape[0]]
      : [t.shape[0], t.shape[1], t.shape[2]];
    const stepMs = 380;

    notes.forEach((pos, i) => {
      const timer = setTimeout(() => {
        playBassNote(getMidi(pos.s, pos.f), 0.75);
        if (state.triadMode !== 'ear' || state.triadEarAnswered) {
          flashPlayingCell(pos.s, pos.f, stepMs * 0.85);
        }
      }, i * stepMs);
      playbackTimers.push(timer);
    });
  }

  function playAllTriadsSequence() {
    stopPlayback();
    const stepMs = 300;
    const gapBetween = 1350;

    TRIADS.forEach((t, tIdx) => {
      const startTimer = setTimeout(() => {
        state.selectedTriadIdx = tIdx;
        renderTriadCards();
        renderTriadDetail();
        renderFretboard();

        t.shape.forEach((pos, nIdx) => {
          const nt = setTimeout(() => {
            playBassNote(getMidi(pos.s, pos.f), 0.65);
            flashPlayingCell(pos.s, pos.f, stepMs * 0.85);
          }, nIdx * stepMs);
          playbackTimers.push(nt);
        });
      }, tIdx * gapBetween);
      playbackTimers.push(startTimer);
    });
  }

  function handleTriadBuildClick(s, f, pc) {
    const t = TRIADS[state.selectedTriadIdx];
    const key = cellKey(s, f);
    if (t.pcs.includes(pc)) {
      state.eWrongCell = null;
      if (!state.triadBuildFound.has(pc)) {
        state.triadBuildFound.add(pc);
        if (state.triadBuildFound.size === 3) {
          state.triadBuildStreak++;
          state.triadBuildFeedback = {
            text: `🎉 Perfetto! Hai costruito ${triadDisplayName(t)} (${t.pcs.map(noteName).join(' – ')})!`,
            type: 'ok',
          };
          playTriadArpeggio(state.selectedTriadIdx, false);
        } else {
          const left = 3 - state.triadBuildFound.size;
          state.triadBuildFeedback = {
            text: `✅ ${noteName(pc)} fa parte di ${triadDisplayName(t)}! Te ne ${left === 1 ? 'manca 1' : 'mancano ' + left}.`,
            type: 'ok',
          };
        }
      }
    } else {
      state.eWrongCell = key;
      state.triadBuildStreak = 0;
      state.triadBuildFeedback = {
        text: `❌ ${noteName(pc)} non fa parte di ${triadDisplayName(t)}. Parti da ${noteName(t.pcs[0])} e salta una nota alla volta!`,
        type: 'err',
      };
    }
    renderTriadExercisePanel();
    renderFretboard();
  }

  function startNewEarQuestion() {
    state.triadEarTargetIdx = Math.floor(Math.random() * TRIADS.length);
    state.triadEarAnswered = false;
    state.triadEarFeedback = { text: 'Premi "Riascolta" se vuoi risentirla!', type: 'info' };
    renderTriadExercisePanel();
    renderFretboard();
    playTriadArpeggio(state.triadEarTargetIdx, true);
  }

  function renderTriadExercisePanel() {
    const panel = document.getElementById('triad-exercise-panel');
    const t = TRIADS[state.selectedTriadIdx];

    if (state.triadMode === 'explore') {
      panel.innerHTML = `
        <div class="exercise-prompt">Esplora la triade ${t.roman} (${triadDisplayName(t)})</div>
        <p class="muted">Attiva <strong>✋ Mostra dita (1–4)</strong> sotto il manico per vedere la diteggiatura esatta. Quando vuoi metterti alla prova, scegli <strong>"Costruisci la Triade"</strong>!</p>
      `;
      return;
    }

    if (state.triadMode === 'build') {
      const done = state.triadBuildFound.size === 3;
      panel.innerHTML = `
        <div class="exercise-stats">
          <span class="stat-chip">Trovate: ${state.triadBuildFound.size} / 3</span>
          <span class="stat-chip">🔥 Serie: ${state.triadBuildStreak}</span>
        </div>
        <div class="exercise-prompt">Costruisci <span style="color:var(--amber)">${t.roman} — ${triadDisplayName(t)}</span> cliccando (o suonando) le sue 3 note</div>
        <div class="feedback-msg feedback-${state.triadBuildFeedback.type}">${state.triadBuildFeedback.text}</div>
        <div style="margin-top:12px; display:flex; gap:8px; flex-wrap:wrap;">
          ${done ? '<button id="btn-next-build" class="btn-primary">Prossima triade →</button>' : ''}
          <button id="btn-reset-build" class="btn-secondary">↺ Riprova</button>
        </div>
      `;
      document.getElementById('btn-reset-build').addEventListener('click', () => {
        state.triadBuildFound.clear();
        state.eWrongCell = null;
        state.triadBuildFeedback = { text: '', type: '' };
        renderTriadExercisePanel();
        renderFretboard();
      });
      const nextBtn = document.getElementById('btn-next-build');
      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          state.selectedTriadIdx = (state.selectedTriadIdx + 1) % TRIADS.length;
          state.triadBuildFound.clear();
          state.eWrongCell = null;
          state.triadBuildFeedback = { text: '', type: '' };
          renderTriadsTab();
          renderFretboard();
        });
      }
      return;
    }

    if (state.triadMode === 'ear') {
      panel.innerHTML = `
        <div class="exercise-stats"><span class="stat-chip">🔥 Serie: ${state.triadEarStreak}</span></div>
        <div class="exercise-prompt">Quale triade del Mi Frigio è stata suonata?</div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
          <button id="btn-ear-replay" class="btn-primary">🔊 Riascolta Arpeggio</button>
          ${state.triadEarAnswered ? '<button id="btn-ear-next" class="btn-secondary">Prossima →</button>' : ''}
        </div>
        <div class="quiz-options">
          ${TRIADS.map((opt, idx) => {
            let extraClass = '';
            if (state.triadEarAnswered && idx === state.triadEarTargetIdx) extraClass = ' correct';
            return `<button class="quiz-opt-btn${extraClass}" data-ear-opt="${idx}" ${state.triadEarAnswered ? 'disabled' : ''}>${opt.roman} · ${triadDisplayName(opt)}</button>`;
          }).join('')}
        </div>
        <div class="feedback-msg feedback-${state.triadEarFeedback.type}">${state.triadEarFeedback.text}</div>
      `;

      document.getElementById('btn-ear-replay').addEventListener('click', () => playTriadArpeggio(state.triadEarTargetIdx, true));
      const nextBtn = document.getElementById('btn-ear-next');
      if (nextBtn) nextBtn.addEventListener('click', startNewEarQuestion);

      panel.querySelectorAll('[data-ear-opt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (state.triadEarAnswered) return;
          const chosen = Number(btn.dataset.earOpt);
          const target = TRIADS[state.triadEarTargetIdx];
          state.triadEarAnswered = true;
          state.selectedTriadIdx = state.triadEarTargetIdx;

          if (chosen === state.triadEarTargetIdx) {
            state.triadEarStreak++;
            state.triadEarFeedback = {
              text: `✅ Bravo! Era proprio ${target.roman} — ${triadDisplayName(target)} (${target.pcs.map(noteName).join(' – ')}).`,
              type: 'ok',
            };
          } else {
            state.triadEarStreak = 0;
            state.triadEarFeedback = {
              text: `❌ Era ${target.roman} — ${triadDisplayName(target)} (${target.quality}). Ora la vedi illuminata sul manico!`,
              type: 'err',
            };
          }
          renderTriadsTab();
          renderFretboard();
        });
      });
    }
  }

  function renderTriadsTab() {
    renderTriadCards();
    renderTriadDetail();
    renderTriadExercisePanel();
  }

  // --------------------------------------------------------------------------
  // 11b. TAB 4: RIVOLTI DI MI MINORE SU TUTTO IL MANICO
  // --------------------------------------------------------------------------
  function getFilteredInversions() {
    if (state.invFilter === 'all-pos' || state.invFilter === 'neck') {
      return EM_INVERSIONS.map((inv, idx) => ({ inv, idx }));
    }
    return EM_INVERSIONS.map((inv, idx) => ({ inv, idx })).filter((x) => x.inv.type === state.invFilter);
  }

  function playInversionArpeggio(invIdx, upDown = true) {
    stopPlayback();
    const inv = EM_INVERSIONS[invIdx];
    const seq = upDown
      ? [inv.shape[0], inv.shape[1], inv.shape[2], inv.shape[1], inv.shape[0]]
      : [inv.shape[0], inv.shape[1], inv.shape[2]];
    const stepMs = 360;
    seq.forEach((pos, i) => {
      const t = setTimeout(() => {
        playBassNote(getMidi(pos.s, pos.f), 0.72);
        flashPlayingCell(pos.s, pos.f, stepMs * 0.85);
      }, i * stepMs);
      playbackTimers.push(t);
    });
  }

  function playAllInversionsAscending() {
    stopPlayback();
    const list = getFilteredInversions();
    const stepMs = 280;
    const gap = 1250;
    list.forEach(({ inv, idx }, posIdx) => {
      const st = setTimeout(() => {
        state.invSelectedIdx = idx;
        if (state.invFilter === 'neck') state.invFilter = 'all-pos';
        renderInversionsTab();
        renderFretboard();
        inv.shape.forEach((p, nIdx) => {
          const nt = setTimeout(() => {
            playBassNote(getMidi(p.s, p.f), 0.65);
            flashPlayingCell(p.s, p.f, stepMs * 0.85);
          }, nIdx * stepMs);
          playbackTimers.push(nt);
        });
      }, posIdx * gap);
      playbackTimers.push(st);
    });
  }

  function startNextInvQuiz() {
    state.invQuizIdx = Math.floor(Math.random() * EM_INVERSIONS.length);
    state.invQuizAnswered = false;
    state.invQuizFeedback = { text: 'Guarda la nota più grave (in basso/a sinistra) e indovina il rivolto!', type: 'info' };
    renderInversionsTab();
    renderFretboard();
    playInversionArpeggio(state.invQuizIdx, false);
  }

  function renderInversionsTab() {
    const cardsEl = document.getElementById('inv-cards');
    const detailEl = document.getElementById('inv-detail-card');
    const panelEl = document.getElementById('inv-exercise-panel');
    if (!cardsEl || !detailEl || !panelEl) return;

    const list = getFilteredInversions();
    cardsEl.innerHTML = list.map(({ inv, idx }) => {
      const active = idx === state.invSelectedIdx && state.invFilter !== 'neck' ? 'active' : '';
      return `
        <button class="triad-card ${active}" data-inv-idx="${idx}" role="listitem">
          <div class="triad-roman">${inv.zone}</div>
          <div class="triad-name">${inv.typeLabel}</div>
          <div class="triad-quality ${inv.qClass}">${inv.order}</div>
        </button>
      `;
    }).join('');

    cardsEl.querySelectorAll('[data-inv-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopPlayback();
        state.invSelectedIdx = Number(btn.dataset.invIdx);
        if (state.invFilter === 'neck') state.invFilter = 'all-pos';
        renderInversionsTab();
        renderFretboard();
        playInversionArpeggio(state.invSelectedIdx, false);
      });
    });

    const cur = EM_INVERSIONS[state.invSelectedIdx];
    detailEl.innerHTML = `
      <h3>🔄 ${cur.typeLabel} di Mi minore — <span style="color:var(--amber)">${cur.zone}</span></h3>
      <p>Ordine delle note dal grave all'acuto: <strong>${cur.order}</strong></p>
      <div class="callout callout-amber">
        <strong>Cos'è questo rivolto?</strong>
        <p>${
          cur.type === 'root'
            ? '<strong>Stato Fondamentale:</strong> la nota più grave è il <strong>Mi (1)</strong>. È il suono più stabile e diretto.'
            : cur.type === 'first'
              ? '<strong>1° Rivolto:</strong> la nota più grave è il <strong>Sol (b3)</strong>. Dà un suono più melodico e fluido per collegare gli accordi!'
              : '<strong>2° Rivolto:</strong> la nota più grave è il <strong>Si (5)</strong>. Suono aperto e potente, facilissimo da ricordare perché Si e Mi sono sullo stesso tasto!'
        }</p>
      </div>
      <div class="tip-box">
        <strong>✋ Come suonarla in questa zona:</strong>
        <p>${cur.tip}</p>
      </div>
    `;

    if (state.invMode === 'explore') {
      panelEl.innerHTML = `
        <div class="exercise-prompt">Esplora i Rivolti di Mi minore su tutto il manico</div>
        <p class="muted">Clicca una scheda qui sopra per vederne le dita (<code>0–4</code>), oppure premi <strong>🚀 Tutti in salita (0 → 17)</strong> per vedere come i 3 rivolti si incastrano uno dopo l'altro su tutto il basso!</p>
      `;
    } else {
      panelEl.innerHTML = `
        <div class="exercise-stats"><span class="stat-chip">🔥 Serie: ${state.invQuizStreak}</span></div>
        <div class="exercise-prompt">Quale rivolto di Mi minore è illuminato sul manico?</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <button id="btn-inv-quiz-hear" class="btn-secondary">🔊 Riascolta</button>
          ${state.invQuizAnswered ? '<button id="btn-inv-quiz-next" class="btn-primary">Prossimo →</button>' : ''}
        </div>
        <div class="quiz-options">
          <button class="quiz-opt-btn ${state.invQuizAnswered && EM_INVERSIONS[state.invQuizIdx].type === 'root' ? 'correct' : ''}" data-inv-ans="root" ${state.invQuizAnswered ? 'disabled' : ''}>Fondamentale (Mi–Sol–Si)</button>
          <button class="quiz-opt-btn ${state.invQuizAnswered && EM_INVERSIONS[state.invQuizIdx].type === 'first' ? 'correct' : ''}" data-inv-ans="first" ${state.invQuizAnswered ? 'disabled' : ''}>1° Rivolto (Sol–Si–Mi)</button>
          <button class="quiz-opt-btn ${state.invQuizAnswered && EM_INVERSIONS[state.invQuizIdx].type === 'second' ? 'correct' : ''}" data-inv-ans="second" ${state.invQuizAnswered ? 'disabled' : ''}>2° Rivolto (Si–Mi–Sol)</button>
        </div>
        <div class="feedback-msg feedback-${state.invQuizFeedback.type}">${state.invQuizFeedback.text}</div>
      `;
      document.getElementById('btn-inv-quiz-hear').addEventListener('click', () => playInversionArpeggio(state.invQuizIdx, false));
      const nextBtn = document.getElementById('btn-inv-quiz-next');
      if (nextBtn) nextBtn.addEventListener('click', startNextInvQuiz);

      panelEl.querySelectorAll('[data-inv-ans]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (state.invQuizAnswered) return;
          const target = EM_INVERSIONS[state.invQuizIdx];
          state.invQuizAnswered = true;
          if (btn.dataset.invAns === target.type) {
            state.invQuizStreak++;
            state.invQuizFeedback = { text: `✅ Esatto! Era ${target.typeLabel} (${target.order}) nella zona ${target.zone}!`, type: 'ok' };
          } else {
            state.invQuizStreak = 0;
            state.invQuizFeedback = { text: `❌ Era ${target.typeLabel} (${target.order}). Guarda la nota più grave!`, type: 'err' };
          }
          renderInversionsTab();
          renderFretboard();
        });
      });
    }
  }

  // --------------------------------------------------------------------------
  // 12. TAB 5: 15-MINUTE INTERACTIVE GUIDED SESSION
  // --------------------------------------------------------------------------
  function generateSessionQuizQuestion(idx) {
    if (idx === 0) {
      const s = Math.floor(Math.random() * 4);
      return {
        type: 'fret',
        prompt: `Domanda ${idx + 1}/5: Clicca (o suona) un ${noteName(4)} sulla ${STRINGS[s].numLabel} corda (${stringName(STRINGS[s])})`,
        targetPc: 4,
        targetString: s,
      };
    }
    if (idx === 1) {
      return {
        type: 'fret',
        prompt: `Domanda ${idx + 1}/5: Clicca (o suona) la nota caratteristica del Mi Frigio (il grado b2)!`,
        targetPc: 5,
      };
    }
    if (idx === 2) {
      const n = PHRYGIAN_NOTES[2 + Math.floor(Math.random() * 5)];
      return {
        type: 'fret',
        prompt: `Domanda ${idx + 1}/5: Clicca (o suona) il grado ${n.degree} del Mi Frigio (${n.desc})`,
        targetPc: n.pc,
      };
    }
    if (idx === 3) {
      return {
        type: 'choice',
        prompt: `Domanda ${idx + 1}/5: Qual è la triade sul grado bII del Mi Frigio (quella dal suono spagnolo/flamenco)?`,
        options: ['Fa Maggiore (Fa–La–Do)', 'Fa minore (Fa–Lab–Do)', 'Sol Maggiore (Sol–Si–Re)', 'Si diminuito (Si–Re–Fa)'],
        correctIdx: 0,
      };
    }
    return {
      type: 'choice',
      prompt: `Domanda ${idx + 1}/5: Quale delle 7 triadi del Mi Frigio è DIMINUITA (v°)?`,
      options: ['Mi minore', 'La minore', 'Si diminuito (Si–Re–Fa)', 'Re minore'],
      correctIdx: 2,
    };
  }

  function answerSessionQuiz(isCorrect, feedbackText) {
    const s = state.session;
    if (s.quizDone) return;
    const cue = document.getElementById('session-live-cue');
    if (isCorrect) {
      s.quizScore++;
      cue.className = 'stage-live-cue cue-green';
      cue.innerHTML = feedbackText || '✅ Risposta corretta!';
    } else {
      cue.className = 'stage-live-cue cue-amber';
      cue.innerHTML = feedbackText || '❌ Quasi! Andiamo alla prossima.';
    }

    s.quizIndex++;
    if (s.quizIndex >= 5) {
      s.quizDone = true;
      s.completedBlocks.add(4);
      completeFullSession();
    } else {
      s.quizCurrent = generateSessionQuizQuestion(s.quizIndex);
    }
    renderSessionUI();
    renderFretboard();
  }

  function completeFullSession() {
    state.stats.completedSessions++;
    state.stats.lastDate = new Date().toISOString().slice(0, 10);
    saveStats(state.stats);
    playChime();
    pauseSession();
    const cue = document.getElementById('session-live-cue');
    cue.className = 'stage-live-cue cue-green';
    cue.innerHTML = `🏆 <strong>Sessione completata!</strong> Quiz finale: ${state.session.quizScore}/5. Ottimo lavoro oggi con il basso!`;
    renderSessionUI();
  }

  function selectSessionBlock(idx) {
    const s = state.session;
    s.blockIdx = idx;
    s.secondsLeft = SESSION_BLOCKS[idx].duration;
    s.huntRevealed = false;
    s.huntHitByMic = false;
    s.scaleStep = 0;
    s.grooveTriadIdx = 0;
    s.chainTriadIdx = 0;

    if (SESSION_BLOCKS[idx].id === 'final-quiz') {
      s.quizIndex = 0;
      s.quizScore = 0;
      s.quizDone = false;
      s.quizCurrent = generateSessionQuizQuestion(0);
    }

    renderSessionUI();
    renderFretboard();
  }

  function onSessionBeat(beat, bar) {
    const s = state.session;
    const block = SESSION_BLOCKS[s.blockIdx];
    const cue = document.getElementById('session-live-cue');
    const stepMs = Math.round((60 / state.bpm) * 1000);

    if (block.id === 'hunt-e') {
      const isRevealBar = bar % 2 === 1;
      if (beat === 0) {
        if (!isRevealBar) {
          let next = Math.floor(Math.random() * 4);
          if (next === s.huntString) next = (next + 1) % 4;
          s.huntString = next;
          s.huntRevealed = false;
          s.huntHitByMic = false;
          const sObj = STRINGS[s.huntString];
          cue.className = 'stage-live-cue cue-amber';
          cue.innerHTML = `🎯 Suona il <strong>${noteName(4)}</strong> sulla <strong>${sObj.numLabel} corda (${stringName(sObj)})</strong>! (4 battiti)`;
          renderFretboard();
        } else {
          s.huntRevealed = true;
          const sObj = STRINGS[s.huntString];
          const frets = [];
          for (let f = 0; f <= state.maxFret; f++) {
            if (getPitchClass(s.huntString, f) === 4) frets.push(f);
          }
          if (!s.huntHitByMic) {
            cue.className = 'stage-live-cue cue-green';
            cue.innerHTML = `✅ Soluzione: <strong>${sObj.numLabel} corda (${stringName(sObj)})</strong> → tasto <strong>${frets.join(' e ')}</strong>`;
          }
          renderFretboard();
          if (s.guideAudio && frets.length) {
            playBassNote(getMidi(s.huntString, frets[0]), (stepMs / 1000) * 1.5, 0.36);
            flashPlayingCell(s.huntString, frets[0], stepMs * 0.85);
          }
        }
      }
      return;
    }

    if (block.id === 'scale-flow') {
      const seq = getScaleViewData(s.scaleBox, 4).sequence;
      const loop = [...seq, ...seq.slice(1, -1).reverse()];
      const [str, fret] = loop[s.scaleStep % loop.length];
      const pc = getPitchClass(str, fret);
      const deg = PHRYGIAN_MAP.get(pc).degree;

      cue.className = 'stage-live-cue';
      cue.innerHTML = `🌊 Suona: <strong>${noteName(pc)}</strong> (grado <strong>${deg}</strong>) — ${STRINGS[str].numLabel} corda, tasto <strong>${fret}</strong>`;

      if (s.guideAudio) {
        playBassNote(getMidi(str, fret), (stepMs / 1000) * 1.05, 0.34);
      }
      flashPlayingCell(str, fret, stepMs * 0.85);
      s.scaleStep = (s.scaleStep + 1) % loop.length;
      return;
    }

    if (block.id === 'groove-ef') {
      if (beat === 0) {
        s.grooveTriadIdx = bar % 2; // 0 = Em, 1 = F
        renderFretboard();
      }
      const triad = TRIADS[s.grooveTriadIdx];
      const nextTriad = TRIADS[(s.grooveTriadIdx + 1) % 2];
      const arpOrder = [0, 1, 2, 1];
      const pos = triad.shape[arpOrder[beat]];
      const pc = getPitchClass(pos.s, pos.f);

      cue.className = 'stage-live-cue cue-amber';
      cue.innerHTML = `🔥 Ora: <strong>${triad.roman} ${triadDisplayName(triad)}</strong> (nota: ${noteName(pc)}) &nbsp;→&nbsp; <span class="muted">Prossima: ${nextTriad.roman} ${triadDisplayName(nextTriad)}</span>`;

      if (s.guideAudio) {
        playBassNote(getMidi(pos.s, pos.f), (stepMs / 1000) * 0.95, 0.35);
      }
      flashPlayingCell(pos.s, pos.f, stepMs * 0.85);
      return;
    }

    if (block.id === 'all-triads') {
      if (beat === 0) {
        s.chainTriadIdx = bar % TRIADS.length;
        renderFretboard();
      }
      const triad = TRIADS[s.chainTriadIdx];
      const nextTriad = TRIADS[(s.chainTriadIdx + 1) % TRIADS.length];
      const arpOrder = [0, 1, 2, 1];
      const pos = triad.shape[arpOrder[beat]];
      const pc = getPitchClass(pos.s, pos.f);

      cue.className = 'stage-live-cue';
      cue.innerHTML = `🔺 Ora: <strong>${triad.roman} ${triadDisplayName(triad)}</strong> (${triad.quality} · ${noteName(pc)}) &nbsp;→&nbsp; <span class="muted">Prossima: ${nextTriad.roman} ${triadDisplayName(nextTriad)}</span>`;

      if (s.guideAudio) {
        playBassNote(getMidi(pos.s, pos.f), (stepMs / 1000) * 0.95, 0.35);
      }
      flashPlayingCell(pos.s, pos.f, stepMs * 0.85);
    }
  }

  function startSession() {
    const s = state.session;
    s.running = true;
    ensureAudio();

    // Auto-enable simple drum groove if rhythm is off (except on final quiz)
    if (state.rhythmMode === 'off' && SESSION_BLOCKS[s.blockIdx].id !== 'final-quiz') {
      setRhythmMode('drums');
    } else {
      startRhythmEngine(true);
    }

    if (s.timerId) clearInterval(s.timerId);
    s.timerId = setInterval(() => {
      if (!s.running) return;
      s.secondsLeft--;
      if (s.secondsLeft <= 0) {
        s.completedBlocks.add(s.blockIdx);
        playChime();
        if (s.blockIdx < SESSION_BLOCKS.length - 1) {
          selectSessionBlock(s.blockIdx + 1);
          if (SESSION_BLOCKS[s.blockIdx].id === 'final-quiz') {
            setRhythmMode('off');
          }
        } else {
          completeFullSession();
        }
      } else {
        document.getElementById('session-timer').textContent = formatTime(s.secondsLeft);
      }
    }, 1000);

    renderSessionUI();
  }

  function pauseSession() {
    const s = state.session;
    s.running = false;
    if (s.timerId) {
      clearInterval(s.timerId);
      s.timerId = null;
    }
    stopPlayback();
    stopRhythmEngine(true);
    state.rhythmMode = 'off';
    document.querySelectorAll('[data-rhythm]').forEach((b) => {
      b.classList.toggle('active', b.dataset.rhythm === 'off');
    });
    renderSessionUI();
  }

  function renderSessionUI() {
    const s = state.session;
    const block = SESSION_BLOCKS[s.blockIdx];

    // History badge
    document.getElementById('session-history-badge').innerHTML =
      `🏆 Sessioni completate: <strong>${state.stats.completedSessions}</strong>`;

    // Timeline
    const tl = document.getElementById('session-timeline');
    tl.innerHTML = SESSION_BLOCKS.map((b, i) => {
      const cls = i === s.blockIdx ? 'active' : s.completedBlocks.has(i) ? 'done' : '';
      const mark = s.completedBlocks.has(i) ? '✓' : b.shortDur;
      return `
        <button class="timeline-step ${cls}" data-session-block="${i}">
          <div class="tl-head"><span>Blocco ${i + 1}</span><span>${mark}</span></div>
          <div class="tl-title">${b.title}</div>
        </button>
      `;
    }).join('');

    tl.querySelectorAll('[data-session-block]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectSessionBlock(Number(btn.dataset.sessionBlock));
      });
    });

    // Stage text & controls
    document.getElementById('session-timer').textContent = formatTime(s.secondsLeft);
    document.getElementById('session-block-title').textContent = `Blocco ${s.blockIdx + 1} · ${block.title}`;
    document.getElementById('session-instruction').textContent = block.instruction;

    const toggleBtn = document.getElementById('btn-session-toggle');
    toggleBtn.textContent = s.running ? '⏸ Pausa Sessione' : '▶ Inizia Sessione';

    // Extra UI per block
    const extra = document.getElementById('session-extra-ui');
    if (block.id === 'scale-flow') {
      extra.innerHTML = `
        <div class="mode-pills">
          <button class="pill-btn ${s.scaleBox === 'open' ? 'active' : ''}" data-sess-box="open">Zona 1 (0–4)</button>
          <button class="pill-btn ${s.scaleBox === 'box7' ? 'active' : ''}" data-sess-box="box7">Zona 3 (7–10)</button>
          <button class="pill-btn ${s.scaleBox === 'two-oct' ? 'active' : ''}" data-sess-box="two-oct">🚀 2 Ottave</button>
          <button class="pill-btn ${s.scaleBox === 'str-3' ? 'active' : ''}" data-sess-box="str-3">🎸 4ª Corda (0–20)</button>
        </div>
      `;
      extra.querySelectorAll('[data-sess-box]').forEach((b) => {
        b.addEventListener('click', () => {
          s.scaleBox = b.dataset.sessBox;
          s.scaleStep = 0;
          renderSessionUI();
          renderFretboard();
        });
      });
    } else if (block.id === 'final-quiz') {
      if (!s.quizCurrent) s.quizCurrent = generateSessionQuizQuestion(0);
      if (s.quizDone) {
        extra.innerHTML = `<button id="btn-retry-sess-quiz" class="btn-secondary">↺ Rifai il Quiz Lampo</button>`;
        document.getElementById('btn-retry-sess-quiz').addEventListener('click', () => selectSessionBlock(4));
      } else {
        const q = s.quizCurrent;
        if (q.type === 'choice') {
          extra.innerHTML = `
            <div class="exercise-prompt" style="margin-top:6px;">${q.prompt}</div>
            <div class="quiz-options">
              ${q.options.map((opt, idx) => `<button class="quiz-opt-btn" data-sq-opt="${idx}">${opt}</button>`).join('')}
            </div>
          `;
          extra.querySelectorAll('[data-sq-opt]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const ok = Number(btn.dataset.sqOpt) === q.correctIdx;
              answerSessionQuiz(ok, ok ? '✅ Esatto!' : `❌ La risposta giusta era: ${q.options[q.correctIdx]}`);
            });
          });
        } else {
          extra.innerHTML = `<div class="exercise-prompt" style="margin-top:6px;">${q.prompt}</div>`;
        }
      }
    } else {
      extra.innerHTML = '';
    }
  }

  // --------------------------------------------------------------------------
  // 13. TAB 5: PRINTABLE PDF BASS NECK GENERATOR (VECTOR SVG)
  // --------------------------------------------------------------------------
  const PDF_STRING_SETS = {
    4: [
      { it: 'Sol', en: 'G', num: '1ª', pc: 7 },
      { it: 'Re',  en: 'D', num: '2ª', pc: 2 },
      { it: 'La',  en: 'A', num: '3ª', pc: 9 },
      { it: 'Mi',  en: 'E', num: '4ª', pc: 4 },
    ],
    5: [
      { it: 'Sol', en: 'G', num: '1ª', pc: 7 },
      { it: 'Re',  en: 'D', num: '2ª', pc: 2 },
      { it: 'La',  en: 'A', num: '3ª', pc: 9 },
      { it: 'Mi',  en: 'E', num: '4ª', pc: 4 },
      { it: 'Si',  en: 'B', num: '5ª', pc: 11 },
    ],
    6: [
      { it: 'Do',  en: 'C', num: '1ª', pc: 0 },
      { it: 'Sol', en: 'G', num: '2ª', pc: 7 },
      { it: 'Re',  en: 'D', num: '3ª', pc: 2 },
      { it: 'La',  en: 'A', num: '4ª', pc: 9 },
      { it: 'Mi',  en: 'E', num: '5ª', pc: 4 },
      { it: 'Si',  en: 'B', num: '6ª', pc: 11 },
    ],
  };

  const PDF_SCALES = {
    'scale-phrygian': [
      { semi: 0, deg: '1', role: 'root' },
      { semi: 1, deg: 'b2', role: 'b2' },
      { semi: 3, deg: 'b3', role: 'scale' },
      { semi: 5, deg: '4', role: 'scale' },
      { semi: 7, deg: '5', role: 'scale' },
      { semi: 8, deg: 'b6', role: 'scale' },
      { semi: 10, deg: 'b7', role: 'scale' },
    ],
    'scale-minor-pent': [
      { semi: 0, deg: '1', role: 'root' },
      { semi: 3, deg: 'b3', role: 'scale' },
      { semi: 5, deg: '4', role: 'scale' },
      { semi: 7, deg: '5', role: 'scale' },
      { semi: 10, deg: 'b7', role: 'scale' },
    ],
    'scale-major': [
      { semi: 0, deg: '1', role: 'root' },
      { semi: 2, deg: '2', role: 'scale' },
      { semi: 4, deg: '3', role: 'scale' },
      { semi: 5, deg: '4', role: 'scale' },
      { semi: 7, deg: '5', role: 'scale' },
      { semi: 9, deg: '6', role: 'scale' },
      { semi: 11, deg: '7', role: 'scale' },
    ],
  };

  const pdfState = {
    strings: 4,
    frets: 20,
    startFret: 0,
    notation: 'it',
    content: 'blank',
    rootPc: 4,
    dotStyle: 'name',
    colorMode: 'bw',
    orientation: 'landscape',
    perPage: 3,
    pages: 1,
    sheetTitle: 'Esercizi Basso — Manici Stampabili',
    showInlays: true,
    showTab: false,
    showNotesLines: false,
    showGuideCircles: false,
    showFooter: true,
    staffBars: 2,
    staffTime: '4/4',
    customTitles: {}, // neckGlobalIdx -> string
    customDots: {},   // `${neckGlobalIdx}-${s}-${f}` -> boolean (override)
  };

  function pdfNoteName(pc) {
    const idx = ((pc % 12) + 12) % 12;
    return pdfState.notation === 'en' ? NOTE_NAMES_EN[idx] : NOTE_NAMES_IT[idx];
  }

  function updatePrintPageStyle() {
    let tag = document.getElementById('pdf-dynamic-page-style');
    if (!tag) {
      tag = document.createElement('style');
      tag.id = 'pdf-dynamic-page-style';
      document.head.appendChild(tag);
    }
    tag.textContent = `@page { size: A4 ${pdfState.orientation}; margin: 6mm; }`;
  }

  function getPdfAutoDot(neckIdx, sIdx, fret, pc) {
    if (pdfState.content === 'blank') return null;

    if (pdfState.content === 'root-only') {
      if (pc === pdfState.rootPc) return { role: 'root', label: pdfNoteName(pc), deg: '1' };
      return null;
    }

    if (PDF_SCALES[pdfState.content]) {
      const iv = PDF_SCALES[pdfState.content].find((x) => (pdfState.rootPc + x.semi) % 12 === pc);
      if (iv) return { role: iv.role, label: pdfNoteName(pc), deg: iv.deg };
      return null;
    }

    if (pdfState.content === 'triads-7') {
      const triad = TRIADS[neckIdx % TRIADS.length];
      if (!triad) return null;
      const idx = triad.pcs.indexOf(pc);
      if (idx === -1) return null;
      const role = idx === 0 ? 'root' : idx === 1 ? 'b2' : 'scale';
      const deg = idx === 0 ? '1' : idx === 1 ? (triad.quality === 'Maggiore' ? '3' : 'b3') : (triad.quality === 'Diminuita' ? 'b5' : '5');
      return { role, label: pdfNoteName(pc), deg };
    }

    return null;
  }

  function getPdfDotStyleColors(role) {
    if (pdfState.dotStyle === 'empty') {
      if (pdfState.colorMode === 'color' && role === 'root') {
        return { fill: '#fef3c7', stroke: '#d97706', text: '#111827' };
      }
      if (pdfState.colorMode === 'color' && role === 'b2') {
        return { fill: '#ffe4e6', stroke: '#e11d48', text: '#111827' };
      }
      return { fill: '#ffffff', stroke: '#111827', text: '#111827' };
    }

    if (pdfState.colorMode === 'color') {
      if (role === 'root') return { fill: '#f59e0b', stroke: '#b45309', text: '#111827' };
      if (role === 'b2') return { fill: '#f43f5e', stroke: '#be123c', text: '#ffffff' };
      return { fill: '#14b8a6', stroke: '#0f766e', text: '#ffffff' };
    }

    // Crisp B&W print style
    if (role === 'root') return { fill: '#111827', stroke: '#111827', text: '#ffffff' };
    if (role === 'b2') return { fill: '#4b5563', stroke: '#111827', text: '#ffffff' };
    return { fill: '#ffffff', stroke: '#111827', text: '#111827' };
  }

  function buildPdfNeckSvg(neckIdx) {
    const strSet = PDF_STRING_SETS[pdfState.strings];
    const numStrings = strSet.length;
    const includeOpen = pdfState.startFret === 0;
    const firstFret = includeOpen ? 0 : pdfState.startFret;
    const lastFret = includeOpen ? pdfState.frets : pdfState.startFret + pdfState.frets - 1;
    const fretList = [];
    for (let f = firstFret; f <= lastFret; f++) fretList.push(f);

    const W = 1040;
    const padX = 16;
    const labelW = 42;
    const topFretNumsH = 22;
    const stringGap = numStrings === 6 ? 21 : numStrings === 5 ? 24 : 27;
    const boardTop = topFretNumsH + 8;
    const boardH = (numStrings - 1) * stringGap + 24;
    const tabGap = pdfState.showTab ? 16 : 0;
    const tabH = pdfState.showTab ? (numStrings - 1) * 11 + 14 : 0;
    const H = boardTop + boardH + 10 + tabGap + tabH;

    const gridX = padX + labelW;
    const gridW = W - gridX - padX;
    const colW = gridW / fretList.length;

    const boldFrets = new Set([3, 5, 7, 9, 12, 15, 17, 19, 21, 24]);
    const singleInlays = new Set([3, 5, 7, 9, 15, 17, 19, 21]);
    const doubleInlays = new Set([12, 24]);

    let svg = `<svg class="pdf-neck-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;

    // Outer rounded frame (clean studio worksheet look)
    svg += `<rect x="4" y="2" width="${W - 8}" height="${boardTop + boardH + 6}" rx="12" fill="#ffffff" stroke="#94a3b8" stroke-width="1.2"/>`;

    // Fretboard inner box
    const fbInnerX = includeOpen ? gridX + colW : gridX;
    const fbInnerW = includeOpen ? gridW - colW : gridW;
    svg += `<rect x="${fbInnerX}" y="${boardTop}" width="${fbInnerW}" height="${boardH}" rx="4" fill="#ffffff" stroke="#334155" stroke-width="1.45"/>`;

    // Inlays
    if (pdfState.showInlays) {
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

    // Fret numbers + vertical fret wires
    fretList.forEach((f, idx) => {
      const xLeft = gridX + idx * colW;
      const cx = xLeft + colW / 2;
      const isBold = boldFrets.has(f);
      svg += `<text x="${cx}" y="${topFretNumsH}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="${isBold ? 12.5 : 11}" font-weight="${isBold ? 800 : 600}" fill="${isBold ? '#111827' : '#475569'}">${f}</text>`;

      if (idx > 0) {
        const isNut = f === 1;
        svg += `<line x1="${xLeft}" y1="${boardTop}" x2="${xLeft}" y2="${boardTop + boardH}" stroke="${isNut ? '#111827' : '#475569'}" stroke-width="${isNut ? 4.4 : 1.45}"/>`;
      } else if (f === 1) {
        svg += `<line x1="${xLeft}" y1="${boardTop}" x2="${xLeft}" y2="${boardTop + boardH}" stroke="#111827" stroke-width="4.4"/>`;
      }
    });

    // Strings + labels (uniform thickness and crisp dark intensity)
    const stringYs = [];
    for (let s = 0; s < numStrings; s++) {
      const y = boardTop + 12 + s * stringGap;
      stringYs.push(y);
      const sObj = strSet[s];
      const lbl = pdfState.notation === 'en' ? sObj.en : pdfState.notation === 'num' ? sObj.num : sObj.it;

      svg += `<text x="${padX + labelW / 2 - 4}" y="${y + 4}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="800" fill="#111827">${lbl}</text>`;
      if (includeOpen) {
        // Subtle dashed extension in column 0 so open-string slots are clearly visible
        svg += `<line x1="${gridX + 4}" y1="${y}" x2="${fbInnerX}" y2="${y}" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="3 3"/>`;
      }
      svg += `<line x1="${fbInnerX}" y1="${y}" x2="${gridX + gridW}" y2="${y}" stroke="#1f2937" stroke-width="1.65"/>`;
    }

    // Guide circles + Note Dots + Interactive hit zones
    const dotR = Math.min(11.5, Math.max(7.5, colW * 0.34));
    for (let s = 0; s < numStrings; s++) {
      const y = stringYs[s];
      const sObj = strSet[s];

      // Also allow clicking the string label (Sol/Re/La/Mi) to toggle the open string (fret 0)!
      const openKey = `${neckIdx}-${s}-0`;
      const openAuto = getPdfAutoDot(neckIdx, s, 0, sObj.pc);
      const openMarked = pdfState.customDots[openKey] !== undefined ? pdfState.customDots[openKey] : Boolean(openAuto);
      if (!includeOpen && openMarked) {
        // When column 0 is hidden (startFret >= 1), highlight open string right on the string label
        const openColors = getPdfDotStyleColors(sObj.pc === pdfState.rootPc ? 'root' : 'scale');
        const lbl = pdfState.notation === 'en' ? sObj.en : pdfState.notation === 'num' ? sObj.num : sObj.it;
        svg += `<circle cx="${padX + labelW / 2 - 4}" cy="${y}" r="11.5" fill="${openColors.fill}" stroke="${openColors.stroke}" stroke-width="1.6"/>`;
        svg += `<text x="${padX + labelW / 2 - 4}" y="${y + 3.8}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="${lbl.length > 2 ? 9.2 : 10.5}" font-weight="800" fill="${openColors.text}">${lbl}</text>`;
      }
      svg += `<rect class="svg-hit" data-pdf-neck="${neckIdx}" data-pdf-s="${s}" data-pdf-f="0" x="${padX - 4}" y="${y - stringGap / 2}" width="${labelW}" height="${stringGap}" fill="transparent"><title>Clicca per segnare la corda a vuoto (${pdfNoteName(sObj.pc)})</title></rect>`;

      fretList.forEach((f, idx) => {
        const xLeft = gridX + idx * colW;
        const cx = xLeft + colW / 2;
        const pc = (sObj.pc + f) % 12;
        const customKey = `${neckIdx}-${s}-${f}`;

        let dot = getPdfAutoDot(neckIdx, s, f, pc);
        if (pdfState.customDots[customKey] === true) {
          dot = { role: pc === pdfState.rootPc ? 'root' : 'scale', label: pdfNoteName(pc), deg: '●' };
        } else if (pdfState.customDots[customKey] === false) {
          dot = null;
        }

        if (!dot && pdfState.showGuideCircles) {
          svg += `<circle cx="${cx}" cy="${y}" r="${dotR * 0.88}" fill="#ffffff" stroke="#cbd5e1" stroke-width="0.9" stroke-dasharray="2 2"/>`;
        }

        if (dot) {
          const colors = getPdfDotStyleColors(dot.role);
          svg += `<circle cx="${cx}" cy="${y}" r="${dotR}" fill="${colors.fill}" stroke="${colors.stroke}" stroke-width="1.6"/>`;
          if (pdfState.dotStyle !== 'empty') {
            const txt = pdfState.dotStyle === 'degree' ? dot.deg : dot.label;
            const fs = txt.length > 2 ? dotR * 0.78 : dotR * 0.92;
            svg += `<text x="${cx}" y="${y + fs * 0.35}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="${fs.toFixed(1)}" font-weight="800" fill="${colors.text}">${txt}</text>`;
          }
        }

        // Clickable hit area for manual customization in preview
        svg += `<rect class="svg-hit" data-pdf-neck="${neckIdx}" data-pdf-s="${s}" data-pdf-f="${f}" x="${xLeft}" y="${y - stringGap / 2}" width="${colW}" height="${stringGap}" fill="transparent"/>`;
      });
    }

    // Optional TAB lines under the neck
    if (pdfState.showTab) {
      const tabTop = boardTop + boardH + 10 + tabGap;
      const tabBottom = tabTop + (numStrings - 1) * 11;
      for (let s = 0; s < numStrings; s++) {
        const ty = tabTop + s * 11;
        svg += `<line x1="${gridX}" y1="${ty}" x2="${gridX + gridW}" y2="${ty}" stroke="#94a3b8" stroke-width="0.9"/>`;
      }
      // Left TAB label + barlines
      const midTabY = (tabTop + tabBottom) / 2;
      svg += `<text x="${padX + labelW / 2 - 4}" y="${midTabY + 4}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="800" fill="#475569">TAB</text>`;
      [0, 0.25, 0.5, 0.75, 1].forEach((ratio) => {
        const bx = gridX + gridW * ratio;
        svg += `<line x1="${bx}" y1="${tabTop}" x2="${bx}" y2="${tabBottom}" stroke="#64748b" stroke-width="${ratio === 0 || ratio === 1 ? 1.6 : 0.9}"/>`;
      });
    }

    svg += '</svg>';
    return svg;
  }

  function defaultNeckTitle(neckIdx) {
    if (pdfState.content === 'triads-7') {
      const t = TRIADS[neckIdx % TRIADS.length];
      return `${t.roman} — ${pdfState.notation === 'en' ? t.nameEn : t.nameIt} (${t.quality}: ${t.pcs.map(pdfNoteName).join(' – ')})`;
    }
    if (pdfState.content === 'root-only') {
      return `Trova tutti i ${pdfNoteName(pdfState.rootPc)} — Esercizio ${neckIdx + 1}`;
    }
    if (pdfState.content === 'scale-phrygian') {
      return `Scala ${pdfNoteName(pdfState.rootPc)} Frigio — Esercizio ${neckIdx + 1}`;
    }
    if (pdfState.content === 'scale-minor-pent') {
      return `Pentatonica Minore di ${pdfNoteName(pdfState.rootPc)} — Esercizio ${neckIdx + 1}`;
    }
    if (pdfState.content === 'scale-major') {
      return `Scala Maggiore di ${pdfNoteName(pdfState.rootPc)} — Esercizio ${neckIdx + 1}`;
    }
    return `Titolo esercizio ${neckIdx + 1}…`;
  }

  function buildPdfStaffTabSvg(systemIdx, isFirstSystem, isLastSystem) {
    const numStrings = pdfState.strings; // 4, 5 or 6
    const bars = pdfState.staffBars || 2;
    const W = 1040;
    const leftX = 34;
    const rightX = W - 18;
    const staffW = rightX - leftX;

    // Top 5-line Bass Clef Staff
    const staffLineGap = 9.5;
    const staffTop = 26; // generous room for upper ledger lines
    const staffH = staffLineGap * 4; // 38
    const staffBottom = staffTop + staffH;

    // Gap between notation staff & TAB
    const betweenGap = 36;

    // Bottom TAB Staff (4, 5 or 6 lines)
    const tabLineGap = numStrings === 6 ? 9 : numStrings === 5 ? 10 : 11.5;
    const tabTop = staffBottom + betweenGap;
    const tabH = tabLineGap * (numStrings - 1);
    const tabBottom = tabTop + tabH;
    const H = tabBottom + 18;

    let svg = `<svg class="pdf-neck-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;

    // Left engraved brace/bracket connecting both staves (like published bass scores)
    const brX = leftX - 11;
    svg += `<line x1="${brX}" y1="${staffTop - 4}" x2="${brX}" y2="${tabBottom + 4}" stroke="#111827" stroke-width="4.2"/>`;
    svg += `<path d="M ${brX - 1.5} ${staffTop - 4} Q ${brX + 9} ${staffTop - 5} ${brX + 14} ${staffTop - 11}" fill="none" stroke="#111827" stroke-width="2.4" stroke-linecap="round"/>`;
    svg += `<path d="M ${brX - 1.5} ${tabBottom + 4} Q ${brX + 9} ${tabBottom + 5} ${brX + 14} ${tabBottom + 11}" fill="none" stroke="#111827" stroke-width="2.4" stroke-linecap="round"/>`;

    // Left vertical barline joining staff & TAB
    svg += `<line x1="${leftX}" y1="${staffTop}" x2="${leftX}" y2="${tabBottom}" stroke="#111827" stroke-width="1.6"/>`;

    // 5 lines of Bass Clef Staff
    for (let i = 0; i < 5; i++) {
      const y = staffTop + i * staffLineGap;
      svg += `<line x1="${leftX}" y1="${y}" x2="${rightX}" y2="${y}" stroke="#1f2937" stroke-width="1.15"/>`;
    }

    // Engraved vector Bass Clef (Chiave di Fa) on 4th line (staffTop + staffLineGap)
    const cx = leftX + 11;
    const cy = staffTop + staffLineGap; // F3 line
    svg += `<circle cx="${cx + 2.5}" cy="${cy}" r="3.4" fill="#111827"/>`;
    svg += `<path d="M ${cx + 1.5} ${cy - 0.5} C ${cx + 0.5} ${staffTop - 1}, ${cx + 15.5} ${staffTop - 2}, ${cx + 17} ${cy + 1.5} C ${cx + 18.5} ${cy + 9}, ${cx + 10} ${staffBottom - 5}, ${cx - 1} ${staffBottom - 1}" fill="none" stroke="#111827" stroke-width="3.2" stroke-linecap="round"/>`;
    svg += `<circle cx="${cx + 23.5}" cy="${cy - 4.2}" r="2.1" fill="#111827"/>`;
    svg += `<circle cx="${cx + 23.5}" cy="${cy + 4.2}" r="2.1" fill="#111827"/>`;

    // Optional Time Signature on first system
    let contentStartX = leftX + 48;
    if (isFirstSystem && pdfState.staffTime) {
      const [num, den] = pdfState.staffTime.split('/');
      const tx = leftX + 54;
      svg += `<text x="${tx}" y="${staffTop + staffLineGap * 2 - 1}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="22" font-weight="800" fill="#111827">${num}</text>`;
      svg += `<text x="${tx}" y="${staffBottom - 1}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="22" font-weight="800" fill="#111827">${den}</text>`;
      contentStartX = leftX + 74;
    }

    // TAB lines (4, 5 or 6 strings)
    for (let s = 0; s < numStrings; s++) {
      const y = tabTop + s * tabLineGap;
      svg += `<line x1="${leftX}" y1="${y}" x2="${rightX}" y2="${y}" stroke="#1f2937" stroke-width="1.2"/>`;
    }

    // Vertical T / A / B label inside TAB staff
    const tabCenterY = tabTop + tabH / 2;
    const tabFont = Math.min(12.5, Math.max(9.5, tabH / 3.1));
    const tabStep = tabH / 3.2;
    const tabLblX = leftX + 18;
    ['T', 'A', 'B'].forEach((ch, idx) => {
      const ly = tabCenterY + (idx - 1) * tabStep + tabFont * 0.35;
      svg += `<text x="${tabLblX}" y="${ly}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="${tabFont.toFixed(1)}" font-weight="800" fill="#111827">${ch}</text>`;
    });

    // Measure barlines
    const usableW = rightX - contentStartX;
    for (let b = 1; b < bars; b++) {
      const bx = contentStartX + (usableW * b) / bars;
      svg += `<line x1="${bx}" y1="${staffTop}" x2="${bx}" y2="${staffBottom}" stroke="#111827" stroke-width="1.4"/>`;
      svg += `<line x1="${bx}" y1="${tabTop}" x2="${bx}" y2="${tabBottom}" stroke="#111827" stroke-width="1.4"/>`;
    }

    // Right end barline (double final barline on last system)
    if (isLastSystem) {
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

  function renderPdfPreview() {
    updatePrintPageStyle();
    const container = document.getElementById('pdf-pages-container');
    if (!container) return;

    const isStaffTab = pdfState.content === 'staff-tab';
    document.getElementById('pdf-staff-bars-row').classList.toggle('hidden', !isStaffTab);
    document.getElementById('pdf-staff-time-row').classList.toggle('hidden', !isStaffTab);

    const totalPages = pdfState.content === 'triads-7'
      ? Math.ceil(7 / pdfState.perPage)
      : pdfState.pages;
    const totalNecks = pdfState.content === 'triads-7'
      ? 7
      : pdfState.pages * pdfState.perPage;

    const todayStr = new Date().toLocaleDateString('it-IT');
    let html = '';
    let globalNeck = 0;

    for (let p = 0; p < totalPages; p++) {
      html += `<div class="pdf-sheet ${pdfState.orientation}">`;

      // Header on page 1
      if (p === 0) {
        const subInfo = isStaffTab
          ? `${pdfState.strings} corde · Pentagramma (Chiave di Basso) + TAB · Tempo: ________ · BPM: ______`
          : `${pdfState.strings} corde · ${pdfState.frets} tasti · Bass Trainer`;
        html += `
          <div class="pdf-sheet-header">
            <h2 class="pdf-sheet-title">${pdfState.sheetTitle || 'Manici da Basso'}</h2>
            <p class="pdf-sheet-sub">${subInfo}</p>
          </div>
        `;
      }

      html += '<div class="pdf-necks-stack">';
      for (let i = 0; i < pdfState.perPage && globalNeck < totalNecks; i++) {
        const nIdx = globalNeck++;
        html += `<div class="pdf-neck-block">`;

        if (isStaffTab) {
          html += buildPdfStaffTabSvg(nIdx, nIdx === 0, nIdx === totalNecks - 1);
        } else {
          const title = pdfState.customTitles[nIdx] !== undefined
            ? pdfState.customTitles[nIdx]
            : defaultNeckTitle(nIdx);
          html += `
            <div class="pdf-neck-title-row">
              <div class="pdf-neck-title" contenteditable="true" data-pdf-title-idx="${nIdx}">${title}</div>
              <div style="display:flex;align-items:center;">
                <button class="pdf-neck-play-btn no-print ${pdfLoopNeckIdx === nIdx ? 'playing' : ''}" data-pdf-play-neck="${nIdx}" title="Ascolta in loop le note segnate su questo manico">${pdfLoopNeckIdx === nIdx ? '⏹ Stop' : '▶ Loop'}</button>
                <span class="pdf-neck-meta">BPM: ______</span>
              </div>
            </div>
          `;
          html += buildPdfNeckSvg(nIdx);
        }

        if (pdfState.showNotesLines) {
          html += `
            <div class="pdf-notes-lines">
              <div class="pdf-note-line"></div>
              <div class="pdf-note-line"></div>
            </div>
          `;
        }
        html += `</div>`;
      }
      html += '</div>';

      if (pdfState.showFooter) {
        html += `
          <div class="pdf-sheet-footer">
            <span>Bass Trainer — Foglio di studio personale</span>
            <span>Pagina ${p + 1} di ${totalPages} · ${todayStr}</span>
          </div>
        `;
      }

      html += '</div>';
    }

    container.innerHTML = html;

    // Summary badge
    const itemLabel = isStaffTab ? 'sistemi Pentagramma+TAB' : 'manici';
    document.getElementById('pdf-preview-summary').textContent =
      `${totalPages} ${totalPages === 1 ? 'pagina' : 'pagine'} A4 (${pdfState.orientation === 'landscape' ? 'Orizzontale' : 'Verticale'}) · ${totalNecks} ${itemLabel}`;

    // Wire editable titles
    container.querySelectorAll('[data-pdf-title-idx]').forEach((el) => {
      el.addEventListener('input', () => {
        pdfState.customTitles[Number(el.dataset.pdfTitleIdx)] = el.textContent;
      });
    });

    // Wire inline PDF neck loop buttons
    container.querySelectorAll('[data-pdf-play-neck]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nIdx = Number(btn.dataset.pdfPlayNeck);
        if (pdfLoopNeckIdx === nIdx) {
          stopPdfNeckLoop();
        } else {
          startPdfNeckLoop(nIdx);
        }
      });
    });

    // Wire interactive fret clicking on preview SVGs
    container.querySelectorAll('.svg-hit').forEach((rect) => {
      rect.addEventListener('click', () => {
        const nIdx = Number(rect.dataset.pdfNeck);
        const s = Number(rect.dataset.pdfS);
        const f = Number(rect.dataset.pdfF);
        const key = `${nIdx}-${s}-${f}`;
        const strSet = PDF_STRING_SETS[pdfState.strings];
        const pc = (strSet[s].pc + f) % 12;
        const autoDot = getPdfAutoDot(nIdx, s, f, pc);
        const currentlyOn = pdfState.customDots[key] !== undefined ? pdfState.customDots[key] : Boolean(autoDot);
        pdfState.customDots[key] = !currentlyOn;
        renderPdfPreview();
      });
    });
  }

  function syncPdfControlsFromState() {
    document.getElementById('pdf-strings').value = String(pdfState.strings);
    document.getElementById('pdf-frets').value = String(pdfState.frets);
    document.getElementById('pdf-start-fret').value = String(pdfState.startFret);
    document.getElementById('pdf-notation').value = pdfState.notation;
    document.getElementById('pdf-content').value = pdfState.content;
    document.getElementById('pdf-root').value = String(pdfState.rootPc);
    document.getElementById('pdf-dot-style').value = pdfState.dotStyle;
    document.getElementById('pdf-color-mode').value = pdfState.colorMode;
    document.getElementById('pdf-orientation').value = pdfState.orientation;
    document.getElementById('pdf-per-page').value = String(pdfState.perPage);
    document.getElementById('pdf-pages').value = String(pdfState.pages);
    document.getElementById('pdf-sheet-title').value = pdfState.sheetTitle;
    document.getElementById('pdf-show-inlays').checked = pdfState.showInlays;
    document.getElementById('pdf-show-tab').checked = pdfState.showTab;
    document.getElementById('pdf-show-notes-lines').checked = pdfState.showNotesLines;
    document.getElementById('pdf-show-guide-circles').checked = pdfState.showGuideCircles;
    document.getElementById('pdf-show-footer').checked = pdfState.showFooter;
    document.getElementById('pdf-staff-bars').value = String(pdfState.staffBars);
    document.getElementById('pdf-staff-time').value = pdfState.staffTime;
  }

  function applyPdfPreset(presetId) {
    pdfState.customTitles = {};
    pdfState.customDots = {};
    if (presetId === 'blank-20') {
      Object.assign(pdfState, {
        strings: 4, frets: 20, startFret: 0, content: 'blank', orientation: 'landscape',
        perPage: 3, pages: 1, showTab: false, showNotesLines: false, showGuideCircles: false,
        sheetTitle: 'Manici Vuoti — Basso 4 Corde (20 Tasti)',
      });
    } else if (presetId === 'blank-12') {
      Object.assign(pdfState, {
        strings: 4, frets: 12, startFret: 1, content: 'blank', orientation: 'portrait',
        perPage: 4, pages: 1, showTab: false, showNotesLines: true, showGuideCircles: false,
        sheetTitle: 'Manici Vuoti — Basso 4 Corde (12 Tasti)',
      });
    } else if (presetId === 'mi-frigio-fill') {
      Object.assign(pdfState, {
        strings: 4, frets: 20, startFret: 0, content: 'scale-phrygian', rootPc: 4,
        dotStyle: 'empty', colorMode: 'bw', orientation: 'landscape', perPage: 3, pages: 1,
        showTab: false, showNotesLines: false, showGuideCircles: false,
        sheetTitle: 'Esercizio Mi Frigio — Scrivi i nomi delle note nei pallini!',
      });
    } else if (presetId === 'mi-frigio-full') {
      Object.assign(pdfState, {
        strings: 4, frets: 20, startFret: 0, content: 'scale-phrygian', rootPc: 4,
        dotStyle: 'name', colorMode: 'color', orientation: 'landscape', perPage: 2, pages: 1,
        showTab: true, showNotesLines: false, showGuideCircles: false,
        sheetTitle: 'Scheda Completa — Scala del Mi Frigio (20 Tasti)',
      });
    } else if (presetId === 'all-7-triads') {
      Object.assign(pdfState, {
        strings: 4, frets: 15, startFret: 0, content: 'triads-7', rootPc: 4,
        dotStyle: 'name', colorMode: 'color', orientation: 'portrait', perPage: 4, pages: 2,
        showTab: false, showNotesLines: false, showGuideCircles: false,
        sheetTitle: 'Tutte le 7 Triadi del Mi Frigio — Scheda di Studio',
      });
    } else if (presetId === 'staff-tab-blank') {
      Object.assign(pdfState, {
        strings: 4, content: 'staff-tab', orientation: 'portrait',
        perPage: 5, pages: 1, staffBars: 2, staffTime: '4/4',
        showTab: false, showNotesLines: false, showGuideCircles: false,
        sheetTitle: 'Spartito Basso — Pentagramma + TAB',
      });
    }
    syncPdfControlsFromState();
    renderPdfPreview();
  }

  function wirePdfGeneratorEvents() {
    const bindSelect = (id, key, isNum = false) => {
      document.getElementById(id).addEventListener('change', (e) => {
        pdfState[key] = isNum ? Number(e.target.value) : e.target.value;
        if (key === 'content' || key === 'rootPc') pdfState.customTitles = {};
        renderPdfPreview();
      });
    };

    bindSelect('pdf-strings', 'strings', true);
    bindSelect('pdf-frets', 'frets', true);
    bindSelect('pdf-start-fret', 'startFret', true);
    bindSelect('pdf-notation', 'notation');
    bindSelect('pdf-content', 'content');
    bindSelect('pdf-root', 'rootPc', true);
    bindSelect('pdf-dot-style', 'dotStyle');
    bindSelect('pdf-color-mode', 'colorMode');
    bindSelect('pdf-orientation', 'orientation');
    bindSelect('pdf-per-page', 'perPage', true);
    bindSelect('pdf-pages', 'pages', true);
    bindSelect('pdf-staff-bars', 'staffBars', true);
    bindSelect('pdf-staff-time', 'staffTime');

    document.getElementById('pdf-sheet-title').addEventListener('input', (e) => {
      pdfState.sheetTitle = e.target.value;
      renderPdfPreview();
    });

    const bindCheck = (id, key) => {
      document.getElementById(id).addEventListener('change', (e) => {
        pdfState[key] = e.target.checked;
        renderPdfPreview();
      });
    };
    bindCheck('pdf-show-inlays', 'showInlays');
    bindCheck('pdf-show-tab', 'showTab');
    bindCheck('pdf-show-notes-lines', 'showNotesLines');
    bindCheck('pdf-show-guide-circles', 'showGuideCircles');
    bindCheck('pdf-show-footer', 'showFooter');

    document.querySelectorAll('[data-pdf-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-pdf-preset]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        applyPdfPreset(btn.dataset.pdfPreset);
      });
    });

    document.getElementById('btn-pdf-clear-custom').addEventListener('click', () => {
      pdfState.customDots = {};
      pdfState.customTitles = {};
      renderPdfPreview();
    });

    document.getElementById('btn-pdf-print').addEventListener('click', () => {
      updatePrintPageStyle();
      window.print();
    });
  }

  // --------------------------------------------------------------------------
  // 13b. PDF INLINE NECK LOOP PLAYER & TAB 6: CREA & LOOP
  // --------------------------------------------------------------------------
  let pdfLoopTimer = null;
  let pdfLoopNeckIdx = -1;

  function stopPdfNeckLoop() {
    if (pdfLoopTimer) {
      clearInterval(pdfLoopTimer);
      pdfLoopTimer = null;
    }
    const wasPlaying = pdfLoopNeckIdx !== -1;
    pdfLoopNeckIdx = -1;
    if (wasPlaying) {
      if (!rhythmTimer) clearBeatLeds();
      renderPdfPreview();
    }
  }

  function startPdfNeckLoop(nIdx) {
    stopPdfNeckLoop();
    stopCustomLoop(false);
    const strSet = PDF_STRING_SETS[pdfState.strings];
    const includeOpen = pdfState.startFret === 0;
    const firstFret = includeOpen ? 0 : pdfState.startFret;
    const lastFret = includeOpen ? pdfState.frets : pdfState.startFret + pdfState.frets - 1;
    const openMidisByStrings = {
      4: [43, 38, 33, 28],
      5: [43, 38, 33, 28, 23],
      6: [48, 43, 38, 33, 28, 23],
    }[pdfState.strings];

    const notes = [];
    for (let s = 0; s < strSet.length; s++) {
      // Check fret 0 even if startFret === 1 (when user clicked string label)
      const fretsToCheck = includeOpen ? [] : [0];
      for (let f = firstFret; f <= lastFret; f++) fretsToCheck.push(f);
      for (const f of fretsToCheck) {
        const pc = (strSet[s].pc + f) % 12;
        const key = `${nIdx}-${s}-${f}`;
        let on = Boolean(getPdfAutoDot(nIdx, s, f, pc));
        if (pdfState.customDots[key] === true) on = true;
        else if (pdfState.customDots[key] === false) on = false;
        if (on) {
          notes.push({ midi: openMidisByStrings[s] + f, s, f });
        }
      }
    }

    if (!notes.length) return;
    notes.sort((a, b) => a.midi - b.midi);
    const seq = notes.length > 2 ? [...notes, ...notes.slice(1, -1).reverse()] : notes;

    pdfLoopNeckIdx = nIdx;
    renderPdfPreview();
    ensureAudio();

    let step = -4; // 4-beat count-in before first note!
    const stepMs = Math.round((60 / state.bpm) * 1000);
    const playStep = () => {
      if (step < 0) {
        const beat = step + 4;
        playClickSound(beat === 0);
        updateBeatLeds(beat);
        step++;
        return;
      }
      const beat = step % 4;
      playClickSound(beat === 0);
      updateBeatLeds(beat);
      const item = seq[step % seq.length];
      playBassNote(item.midi, (stepMs / 1000) * 1.05);
      step++;
    };
    playStep();
    pdfLoopTimer = setInterval(playStep, stepMs);
  }

  const LOOP_STORAGE_KEY = 'basstrainer_saved_loops_v1';

  function loadSavedLoops() {
    try {
      const raw = localStorage.getItem(LOOP_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return [];
  }

  function saveLoopsToStorage() {
    try {
      localStorage.setItem(LOOP_STORAGE_KEY, JSON.stringify(state.loop.saved));
    } catch (_) {}
  }

  const LOOP_PRESETS = {
    'mi-2oct-sol': {
      order: 'pingpong',
      notes: [
        { s: 3, f: 0 }, { s: 3, f: 1 }, { s: 3, f: 3 },
        { s: 2, f: 0 }, { s: 2, f: 2 }, { s: 2, f: 3 },
        { s: 1, f: 0 }, { s: 1, f: 2 }, { s: 1, f: 3 },
        { s: 0, f: 0 }, { s: 0, f: 2 }, { s: 0, f: 4 }, { s: 0, f: 5 }, { s: 0, f: 7 }, { s: 0, f: 9 },
      ],
    },
    'groove-ef': {
      order: 'click',
      notes: [
        { s: 3, f: 0 }, { s: 3, f: 3 }, { s: 2, f: 2 }, { s: 3, f: 3 },
        { s: 3, f: 1 }, { s: 2, f: 0 }, { s: 2, f: 3 }, { s: 2, f: 0 },
      ],
    },
    'triad-em': {
      order: 'pingpong',
      notes: [
        { s: 3, f: 0 }, { s: 3, f: 3 }, { s: 2, f: 2 }, { s: 1, f: 2 },
      ],
    },
  };

  function getLoopPlaybackSequence() {
    const raw = state.loop.notes;
    if (!raw.length) return [];
    if (state.loop.order === 'click') {
      return raw.map((n, idx) => ({ ...n, origIdx: idx }));
    }
    // Unique sorted ascending by pitch
    const seen = new Set();
    const unique = [];
    raw.forEach((n, idx) => {
      const k = cellKey(n.s, n.f);
      if (!seen.has(k)) {
        seen.add(k);
        unique.push({ ...n, origIdx: idx, midi: getMidi(n.s, n.f) });
      }
    });
    unique.sort((a, b) => a.midi - b.midi);
    if (state.loop.order === 'pingpong' && unique.length > 2) {
      return [...unique, ...unique.slice(1, -1).reverse()];
    }
    return unique;
  }

  function stopCustomLoop() {
    const lp = state.loop;
    lp.playing = false;
    if (lp.timerId) {
      clearInterval(lp.timerId);
      lp.timerId = null;
    }
    document.querySelectorAll('.seq-chip.is-active').forEach((el) => el.classList.remove('is-active'));
    const btn = document.getElementById('btn-loop-play');
    if (btn) btn.textContent = '▶ Suona in Loop';
    const cue = document.getElementById('loop-status-cue');
    if (cue) cue.classList.add('hidden');
    if (!rhythmTimer) clearBeatLeds();
  }

  function startCustomLoop() {
    stopCustomLoop();
    stopPdfNeckLoop();
    stopRhythmEngine(true); // Unified phase-locked clock so click/drums never drift!
    state.rhythmMode = 'off';
    document.querySelectorAll('[data-rhythm]').forEach((b) => {
      b.classList.toggle('active', b.dataset.rhythm === 'off');
    });

    const seq = getLoopPlaybackSequence();
    if (!seq.length) return;

    const lp = state.loop;
    lp.playing = true;
    lp.stepIdx = 0;
    ensureAudio();

    const btn = document.getElementById('btn-loop-play');
    const cue = document.getElementById('loop-status-cue');
    if (btn) btn.textContent = '⏹ Ferma Loop';

    const countInSubs = lp.countIn ? 8 : 0; // 4 quarter-note beats = 8 eighth-note substeps
    let sub = 0;
    const eighthMs = Math.round((60 / state.bpm) * 500);
    const quarterMs = eighthMs * 2;

    const tick = () => {
      if (!lp.playing) return;

      // 1) COUNT-IN PHASE (1 - 2 - 3 - 4)
      if (sub < countInSubs) {
        if (sub % 2 === 0) {
          const beat = sub / 2;
          playClickSound(beat === 0);
          updateBeatLeds(beat);
          if (cue) {
            cue.classList.remove('hidden');
            cue.className = 'stage-live-cue cue-amber';
            cue.innerHTML = `🔔 <strong>Count-in: ${beat + 1}</strong> / 4 — Preparati a partire!`;
          }
        }
        sub++;
        return;
      }

      // 2) LOOP PHASE (100% phase-locked click / drums + bass notes)
      const loopSub = sub - countInSubs;
      const barSub = loopSub % 8;
      const isQuarter = barSub % 2 === 0;
      const beat = Math.floor(barSub / 2);

      // Accompaniment on exact same clock
      if (lp.accomp === 'click' && isQuarter) {
        playClickSound(beat === 0);
      } else if (lp.accomp === 'drums') {
        playHiHat(isQuarter);
        if (barSub === 0 || barSub === 4) playKick();
        if (barSub === 2 || barSub === 6) playSnare();
      }

      if (isQuarter) {
        updateBeatLeds(beat);
        const curSeq = getLoopPlaybackSequence();
        if (!curSeq.length) {
          stopCustomLoop();
          return;
        }
        if (lp.stepIdx >= curSeq.length) {
          if (lp.repeat) {
            lp.stepIdx = 0;
          } else {
            stopCustomLoop();
            return;
          }
        }

        const item = curSeq[lp.stepIdx];
        const pc = getPitchClass(item.s, item.f);
        playBassNote(getMidi(item.s, item.f), (quarterMs / 1000) * 1.05);
        flashPlayingCell(item.s, item.f, quarterMs * 0.85);

        if (cue) {
          cue.classList.remove('hidden');
          cue.className = 'stage-live-cue cue-green';
          cue.innerHTML = `🎸 In riproduzione (${state.bpm} BPM) — <strong>${noteName(pc)}</strong> (${STRINGS[item.s].numLabel} corda, tasto <strong>${item.f}</strong>)`;
        }

        document.querySelectorAll('.seq-chip').forEach((chip) => {
          chip.classList.toggle('is-active', Number(chip.dataset.seqIdx) === item.origIdx);
        });

        lp.stepIdx++;
      }

      sub++;
    };

    tick();
    lp.timerId = setInterval(tick, eighthMs);
  }

  function renderLoopMakerUI() {
    const strip = document.getElementById('loop-sequence-strip');
    const countEl = document.getElementById('loop-count');
    if (!strip || !countEl) return;

    countEl.textContent = String(state.loop.notes.length);

    if (!state.loop.notes.length) {
      strip.innerHTML = '<span class="muted">Nessuna nota ancora: clicca sul manico qui sopra oppure carica un modello qui a destra!</span>';
    } else {
      strip.innerHTML = state.loop.notes.map((n, idx) => {
        const pc = getPitchClass(n.s, n.f);
        const sObj = STRINGS[n.s];
        return `
          <button class="seq-chip" data-seq-idx="${idx}" title="Clicca per rimuovere questa nota">
            <span class="seq-num">${idx + 1}.</span>
            <span>${noteName(pc)}</span>
            <small>${stringName(sObj)}:${n.f}</small>
          </button>
        `;
      }).join('');

      strip.querySelectorAll('.seq-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          const idx = Number(chip.dataset.seqIdx);
          state.loop.notes.splice(idx, 1);
          renderLoopMakerUI();
          renderFretboard();
        });
      });
    }

    // Saved exercises list
    const savedEl = document.getElementById('loop-saved-list');
    if (!state.loop.saved.length) {
      savedEl.innerHTML = '<span class="muted">Nessun esercizio salvato ancora.</span>';
    } else {
      savedEl.innerHTML = state.loop.saved.map((item, idx) => `
        <div class="saved-item">
          <span class="saved-item-name" data-load-loop="${idx}">${item.name} <small class="muted">(${item.notes.length} note)</small></span>
          <div class="saved-item-actions">
            <button class="btn-mini" data-load-loop="${idx}">Carica</button>
            <button class="btn-mini" data-del-loop="${idx}" title="Elimina">✕</button>
          </div>
        </div>
      `).join('');

      savedEl.querySelectorAll('[data-load-loop]').forEach((el) => {
        el.addEventListener('click', () => {
          const item = state.loop.saved[Number(el.dataset.loadLoop)];
          if (!item) return;
          stopCustomLoop(false);
          state.loop.notes = item.notes.map((n) => ({ ...n }));
          state.loop.order = item.order || 'click';
          document.querySelectorAll('[data-loop-order]').forEach((b) => {
            b.classList.toggle('active', b.dataset.loopOrder === state.loop.order);
          });
          renderLoopMakerUI();
          renderFretboard();
        });
      });

      savedEl.querySelectorAll('[data-del-loop]').forEach((el) => {
        el.addEventListener('click', () => {
          state.loop.saved.splice(Number(el.dataset.delLoop), 1);
          saveLoopsToStorage();
          renderLoopMakerUI();
        });
      });
    }
  }

  function wireLoopMakerEvents() {
    state.loop.saved = loadSavedLoops();

    document.getElementById('btn-loop-play').addEventListener('click', () => {
      if (state.loop.playing) stopCustomLoop(true);
      else startCustomLoop();
    });
    document.getElementById('btn-loop-stop').addEventListener('click', () => stopCustomLoop(true));
    document.getElementById('btn-loop-undo').addEventListener('click', () => {
      state.loop.notes.pop();
      renderLoopMakerUI();
      renderFretboard();
    });
    document.getElementById('btn-loop-clear').addEventListener('click', () => {
      stopCustomLoop(false);
      state.loop.notes = [];
      renderLoopMakerUI();
      renderFretboard();
    });

    document.querySelectorAll('[data-loop-order]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-loop-order]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.loop.order = btn.dataset.loopOrder;
        if (state.loop.playing) startCustomLoop();
      });
    });

    document.getElementById('chk-loop-countin').addEventListener('change', (e) => {
      state.loop.countIn = e.target.checked;
    });
    document.getElementById('chk-loop-repeat').addEventListener('change', (e) => {
      state.loop.repeat = e.target.checked;
    });
    document.querySelectorAll('[data-loop-accomp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-loop-accomp]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.loop.accomp = btn.dataset.loopAccomp;
      });
    });

    document.querySelectorAll('[data-loop-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = LOOP_PRESETS[btn.dataset.loopPreset];
        if (!preset) return;
        stopCustomLoop(false);
        state.loop.notes = preset.notes.map((n) => ({ ...n }));
        state.loop.order = preset.order;
        document.querySelectorAll('[data-loop-order]').forEach((b) => {
          b.classList.toggle('active', b.dataset.loopOrder === state.loop.order);
        });
        renderLoopMakerUI();
        renderFretboard();
      });
    });

    document.getElementById('btn-loop-save').addEventListener('click', () => {
      if (!state.loop.notes.length) return;
      const input = document.getElementById('loop-save-name');
      const name = (input.value || '').trim() || `Esercizio ${state.loop.saved.length + 1}`;
      state.loop.saved.unshift({
        name,
        order: state.loop.order,
        notes: state.loop.notes.map((n) => ({ ...n })),
      });
      saveLoopsToStorage();
      input.value = '';
      renderLoopMakerUI();
    });

    document.getElementById('btn-loop-to-pdf').addEventListener('click', () => {
      stopCustomLoop();
      const customName = (document.getElementById('loop-save-name').value || '').trim();
      const payload = {
        title: customName || 'Il mio esercizio personalizzato',
        notes: state.loop.notes.map((n) => ({ s: n.s, f: n.f })),
      };
      try {
        localStorage.setItem('basssheet_incoming_exercise', JSON.stringify(payload));
      } catch (_) {}
      window.location.href = 'pdf-studio/index.html';
    });
  }

  // --------------------------------------------------------------------------
  // 14. EVENT WIRING & INITIALIZATION
  // --------------------------------------------------------------------------
  function renderAll() {
    renderScaleNoteStrip();
    renderScaleTip();
    renderFindEPanel();
    renderScaleQuizPanel();
    renderTriadsTab();
    renderInversionsTab();
    renderSessionUI();
    renderLoopMakerUI();
    renderFretboard();
    renderPdfPreview();
  }

  function wireEvents() {
    // Notation toggle
    document.querySelectorAll('[data-notation]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-notation]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.notation = btn.dataset.notation;
        renderAll();
      });
    });

    // Fret count toggle
    document.querySelectorAll('[data-frets]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-frets]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.maxFret = Number(btn.dataset.frets);
        if (state.maxFret < 15 && state.scaleView === 'box12') {
          state.scaleView = 'open';
          document.querySelectorAll('[data-scale-view]').forEach((b) => {
            b.classList.toggle('active', b.dataset.scaleView === 'open');
          });
        }
        state.eFound.clear();
        renderAll();
      });
    });

    // Rhythm mode & Global BPM
    document.querySelectorAll('[data-rhythm]').forEach((btn) => {
      btn.addEventListener('click', () => setRhythmMode(btn.dataset.rhythm));
    });
    document.getElementById('global-bpm').addEventListener('input', (e) => setGlobalBpm(Number(e.target.value)));
    document.getElementById('scale-bpm').addEventListener('input', (e) => setGlobalBpm(Number(e.target.value)));

    // Drone & Mic
    document.getElementById('btn-drone').addEventListener('click', () => toggleDrone());
    document.getElementById('btn-mic').addEventListener('click', toggleMic);

    // Fretboard quick toggles
    document.getElementById('chk-show-fingers').addEventListener('change', (e) => {
      state.showFingers = e.target.checked;
      renderFretboard();
    });
    document.getElementById('chk-show-ghost-notes').addEventListener('change', (e) => {
      state.showGhostNotes = e.target.checked;
      renderFretboard();
    });

    // Navigation tabs
    document.querySelectorAll('.nav-tab[data-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        stopPlayback();
        stopCustomLoop(true);
        stopPdfNeckLoop();
        if (state.activeTab === 'routine' && tab.dataset.tab !== 'routine' && state.session.running) {
          pauseSession();
        }
        document.querySelectorAll('.nav-tab').forEach((t) => t.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
        tab.classList.add('active');
        state.activeTab = tab.dataset.tab;
        document.getElementById(`tab-${state.activeTab}`).classList.add('active');
        state.eWrongCell = null;
        renderAll();
      });
    });

    // Tab 1 modes
    document.querySelectorAll('[data-e-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-e-mode]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.eMode = btn.dataset.eMode;
        state.eFound.clear();
        state.eWrongCell = null;
        state.eFeedback = { text: '', type: '' };
        if (state.eMode === 'random-string') state.eRandomString = Math.floor(Math.random() * 4);
        renderFindEPanel();
        renderFretboard();
      });
    });

    // Tab 2 controls (Solo Mi Frigio — Full Neck)
    document.querySelectorAll('[data-scale-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopPlayback();
        document.querySelectorAll('[data-scale-view]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.scaleView = btn.dataset.scaleView;
        if (state.scaleView === 'three-oct' && state.maxFret < 24) {
          state.maxFret = 24;
          document.querySelectorAll('[data-frets]').forEach((b) => {
            b.classList.toggle('active', b.dataset.frets === '24');
          });
        } else if ((state.scaleView === 'box12' || state.scaleView === 'two-oct' || state.scaleView.startsWith('str-')) && state.maxFret < 20) {
          state.maxFret = 20;
          document.querySelectorAll('[data-frets]').forEach((b) => {
            b.classList.toggle('active', b.dataset.frets === '20');
          });
        }
        renderScaleTip();
        renderFretboard();
      });
    });

    document.querySelectorAll('[data-scale-label]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-scale-label]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.scaleLabel = btn.dataset.scaleLabel;
        renderFretboard();
      });
    });

    document.getElementById('btn-play-scale').addEventListener('click', playScaleSequence);
    document.getElementById('btn-stop-scale').addEventListener('click', stopPlayback);

    document.querySelectorAll('[data-scale-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-scale-mode]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.scaleMode = btn.dataset.scaleMode;
        state.scaleQuizFeedback = { text: '', type: '' };
        state.flashcardFeedback = { text: '', type: '' };
        if (state.scaleMode === 'quiz-degree') pickNextScaleQuiz();
        if (state.scaleMode === 'flashcard') pickNextFlashcard();
        renderScaleQuizPanel();
        renderFretboard();
      });
    });

    // Tab 4 Inversions controls
    document.querySelectorAll('[data-inv-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopPlayback();
        document.querySelectorAll('[data-inv-filter]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.invFilter = btn.dataset.invFilter;
        const filtered = getFilteredInversions();
        if (filtered.length && !filtered.some((x) => x.idx === state.invSelectedIdx)) {
          state.invSelectedIdx = filtered[0].idx;
        }
        renderInversionsTab();
        renderFretboard();
      });
    });

    document.querySelectorAll('[data-inv-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopPlayback();
        document.querySelectorAll('[data-inv-mode]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.invMode = btn.dataset.invMode;
        if (state.invMode === 'quiz') {
          startNextInvQuiz();
        } else {
          renderInversionsTab();
          renderFretboard();
        }
      });
    });

    document.getElementById('btn-play-inv').addEventListener('click', () => playInversionArpeggio(state.invSelectedIdx, true));
    document.getElementById('btn-play-all-inv').addEventListener('click', playAllInversionsAscending);

    // Tab 3 controls
    document.querySelectorAll('[data-triad-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-triad-view]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.triadView = btn.dataset.triadView;
        renderFretboard();
      });
    });

    document.querySelectorAll('[data-triad-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopPlayback();
        document.querySelectorAll('[data-triad-mode]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.triadMode = btn.dataset.triadMode;
        state.triadBuildFound.clear();
        state.eWrongCell = null;
        state.triadBuildFeedback = { text: '', type: '' };
        if (state.triadMode === 'ear') {
          startNewEarQuestion();
        } else {
          renderTriadExercisePanel();
          renderFretboard();
        }
      });
    });

    document.getElementById('btn-play-triad').addEventListener('click', () => playTriadArpeggio(state.selectedTriadIdx, true));
    document.getElementById('btn-play-all-triads').addEventListener('click', playAllTriadsSequence);

    // Tab 4 Guided Session controls
    document.getElementById('btn-session-toggle').addEventListener('click', () => {
      if (state.session.running) pauseSession();
      else startSession();
    });
    document.getElementById('btn-session-prev').addEventListener('click', () => {
      selectSessionBlock(Math.max(0, state.session.blockIdx - 1));
    });
    document.getElementById('btn-session-next').addEventListener('click', () => {
      selectSessionBlock(Math.min(SESSION_BLOCKS.length - 1, state.session.blockIdx + 1));
    });
    document.getElementById('btn-session-reset').addEventListener('click', () => {
      pauseSession();
      state.session.completedBlocks.clear();
      selectSessionBlock(0);
    });
    document.getElementById('chk-session-guide-audio').addEventListener('change', (e) => {
      state.session.guideAudio = e.target.checked;
    });
  }

  // --------------------------------------------------------------------------
  // 15. BASS TUNER MODAL & PWA
  // --------------------------------------------------------------------------
  function syncTunerMicBtn() {
    const btn = document.getElementById('btn-tuner-mic');
    if (!btn) return;
    btn.textContent = mic.active ? '⏹ Spegni Microfono' : '🎤 Attiva Microfono';
  }

  function updateTunerUI(res) {
    const modal = document.getElementById('tuner-modal');
    if (!modal || modal.classList.contains('hidden')) return;

    const noteEl = document.getElementById('tuner-note');
    const freqEl = document.getElementById('tuner-freq');
    const needle = document.getElementById('tuner-needle');
    const advice = document.getElementById('tuner-advice');

    const clamped = Math.max(-50, Math.min(50, res.cents));
    const inTune = Math.abs(res.cents) <= 6;
    const sign = res.cents >= 0 ? '+' : '';

    noteEl.textContent = noteName(res.pc);
    noteEl.classList.toggle('in-tune', inTune);
    freqEl.textContent = `${res.freq.toFixed(1)} Hz · ${sign}${res.cents} cent`;

    needle.style.left = `${50 + clamped}%`;
    needle.classList.toggle('in-tune', inTune);

    if (inTune) {
      advice.className = 'tuner-advice ok';
      advice.textContent = '✓ PERFETTO! Corda accordata!';
    } else if (res.cents < 0) {
      advice.className = 'tuner-advice warn';
      advice.textContent = `▲ Calante (${res.cents}c) — Tira leggermente la chiavetta`;
    } else {
      advice.className = 'tuner-advice warn';
      advice.textContent = `▼ Crescente (+${res.cents}c) — Allenta leggermente la chiavetta`;
    }

    document.querySelectorAll('.tuner-str-btn').forEach((b) => {
      const match = Number(b.dataset.tunerPc) === res.pc;
      b.classList.toggle('active', match && !inTune);
      b.classList.toggle('in-tune', match && inTune);
    });
  }

  function initTunerModal() {
    const modal = document.getElementById('tuner-modal');
    const openBtn = document.getElementById('btn-open-tuner');
    const closeBtn = document.getElementById('btn-close-tuner');
    const micBtn = document.getElementById('btn-tuner-mic');

    if (openBtn && modal) {
      openBtn.addEventListener('click', () => {
        modal.classList.remove('hidden');
        syncTunerMicBtn();
        if (mic.active) {
          document.getElementById('tuner-advice').textContent = '🎤 Microfono attivo: suona una corda a vuoto!';
        }
      });
    }

    const closeModal = () => {
      if (modal) modal.classList.add('hidden');
    };
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
      });
    }

    if (micBtn) {
      micBtn.addEventListener('click', async () => {
        await toggleMic();
        syncTunerMicBtn();
        if (mic.active) {
          document.getElementById('tuner-advice').textContent = '🎤 Microfono attivo: suona una corda a vuoto!';
        }
      });
    }

    document.querySelectorAll('.tuner-str-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const midi = Number(btn.dataset.tunerMidi);
        playBassNote(midi, 2.2, 0.52);
      });
    });
  }

  function initPwa() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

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
  }

  wireEvents();
  wirePdfGeneratorEvents();
  wireLoopMakerEvents();
  initTunerModal();
  initPwa();
  renderAll();
})();
