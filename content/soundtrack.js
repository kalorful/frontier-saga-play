// Frontier Saga • "The Ridge Road"
// An original 6/8 air in D minor. All four arrangements follow the same bar
// and pulse so changing scenes never restarts a phrase or cuts a ringing note.
globalThis.FrontierScore = (() => {
  // Low strings and bass fifth, then the four notes of the harp voicing.
  const chords = {
    d: [38, 45, 50, 53, 57, 64], // Dm add9
    b: [34, 41, 50, 53, 58, 65], // Bb
    f: [41, 48, 48, 53, 57, 67], // F add9
    c: [36, 43, 48, 52, 55, 62], // C add9
    g: [31, 38, 50, 55, 58, 65], // Gm7
    G: [31, 38, 50, 55, 59, 64], // G6, a Dorian lift
    a: [33, 40, 48, 52, 57, 67], // Am7
    s: [33, 40, 50, 52, 57, 64], // Asus4
  };
  // Each pair is a pulse within the bar and a melody note (0 is a rest).
  // Breaths, pickups and longer tones are written into the phrasing.
  const air = [
    ["d", 0,69, 1,74, 3,77, 5,76], ["b", 0,74, 4,72, 5,69],
    ["f", 0,67, 2,69, 3,72],        ["c", 0,67, 3,0, 5,67],
    ["d", 0,69, 1,74, 3,77, 4,79], ["G", 0,76, 3,74, 5,71],
    ["b", 0,70, 2,69, 3,65],        ["a", 0,64, 3,0, 5,67],

    ["f", 0,69, 2,72, 3,77],        ["c", 0,76, 2,74, 3,72, 5,67],
    ["g", 0,70, 3,74, 4,72],        ["d", 0,69, 4,0],
    ["b", 0,65, 1,69, 3,70, 5,72], ["g", 0,74, 3,67, 5,70],
    ["s", 0,69, 4,64],               ["a", 0,0, 4,64, 5,67],

    ["d", 0,69, 1,74, 3,77, 5,79], ["f", 0,81, 3,79, 5,77],
    ["b", 0,74, 2,72, 3,70],        ["G", 0,71, 3,0, 4,74, 5,79],
    ["d", 0,77, 3,76, 5,74],        ["b", 0,70, 2,69, 3,65],
    ["c", 0,67, 1,72, 3,76, 5,74], ["a", 0,72, 3,69, 5,0],

    ["g", 0,67, 2,70, 3,74],        ["b", 0,77, 2,74, 3,70, 5,69],
    ["d", 0,65, 3,64, 5,65],        ["c", 0,67, 3,0, 5,60],
    ["g", 0,62, 1,65, 3,67, 5,70], ["b", 0,69, 2,65, 3,62],
    ["s", 0,64, 3,69, 5,67],        ["d", 0,62, 4,0],
  ];
  // A brass call takes the place of the first eight bars in combat. It keeps
  // the rising fourth from the air, with a short reply over the drum accents.
  const muster = [
    [0,62, 1,69, 2,69, 3,74, 5,69], [0,70, 3,65, 5,62],
    [0,60, 1,65, 3,69, 4,72],       [0,67, 3,64, 4,67, 5,72],
    [0,74, 3,69, 4,69],              [0,71, 2,74, 3,79, 5,76],
    [0,77, 2,74, 3,70, 5,65],       [0,69, 3,0, 4,64, 5,67],
  ];
  // Eighth note lengths and orchestration. The second pass changes which
  // phrases the flute sings and which are left to the harp and strings.
  const scores = {
    camp:   { pulse: .34,  harp: .080, strings: .041, drum: 0,    bow: 0 },
    patrol: { pulse: .282, harp: .071, strings: .035, drum: .080, bow: .040 },
    battle: { pulse: .226, harp: .057, strings: .041, drum: .156, bow: .080 },
    boss:   { pulse: .194, harp: .045, strings: .048, drum: .200, bow: .095 },
  };
  const picking = [
    [2, 4, 5, 3, 4, -1], [2, 3, 4, 5, -1, 4],
    [2, 4, -1, 3, 5, 4], [2, -1, 4, 3, -1, -1],
  ];

  function create(context, destination) {
    // Keep all musical variation separate from gameplay and loot rolls.
    let seed = 17519;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const hz = note => 440 * 2 ** ((note - 69) / 12);
    const wave = partials => context.createPeriodicWave(
      new Float32Array(partials.length + 1), new Float32Array([0, ...partials]));
    const harp = wave([1, .52, .23, .10, .14, .04, .03, .04]);
    const string = wave([1, .57, .38, .31, .14, .08, .09, .04, .04, .025, .02, .01]);
    const flute = wave([1, .17, .09, .025, .01]);
    const horn = wave([1, .75, .62, .31, .23, .12, .04]);
    const bass = wave([1, .54, .26, .16, .17, .065, .04]);
    const felt = wave([1, .13, .33, .05, .03, .06]);

    function gain(input, level) {
      const node = context.createGain();
      node.gain.value = level;
      node.connect(input);
      return node;
    }

    // A short, dark stereo hall. Use a fixed impulse shared by the whole ensemble.
    const rate = context.sampleRate;
    const noise = context.createBuffer(1, Math.ceil(rate / 2), rate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = random() * 2 - 1;
    const impulse = context.createBuffer(2, Math.floor(rate * 1.85), rate);
    for (let channel = 0; channel < 2; channel++) {
      const tail = impulse.getChannelData(channel);
      let last = 0;
      for (let i = Math.floor(rate * .028); i < tail.length; i++) {
        last = .67 * last + .33 * (random() * 2 - 1);
        tail[i] = last * (1 - i / tail.length) ** 3.5;
      }
    }
    const hall = context.createConvolver();
    hall.buffer = impulse;
    const mix = context.createGain();
    const output = gain(destination, 0);
    const room = gain(output, .42);
    mix.connect(output);
    mix.connect(hall);
    hall.connect(room);
    const position = pan => {
      const node = context.createStereoPanner();
      node.pan.value = pan;
      node.connect(mix);
      return node;
    };
    const center = position(0);
    const left = position(-.38);
    const right = position(.42);
    const near = position(.13);

    // Every voice has its own envelope and stop time on the audio clock.
    function tone(bus, timbre, note, at, level, attack, hold, decay, scoop = 0, vibrato = false) {
      const envelope = gain(bus, 0);
      const source = context.createOscillator();
      source.setPeriodicWave(timbre);
      source.frequency.value = hz(note);
      if (scoop) {
        source.detune.setValueAtTime(scoop, at);
        source.detune.setTargetAtTime(0, at, Math.min(.034, decay * .1));
      }
      if (vibrato && hold > .25) {
        // Emerge gently into vibrato on held flute notes.
        const lfo = context.createOscillator();
        const depth = gain(source.detune, 0);
        lfo.frequency.value = 4.7 + random() * .7;
        depth.gain.setValueAtTime(0, at + .12);
        depth.gain.linearRampToValueAtTime(7, at + .4);
        lfo.connect(depth);
        lfo.start(at);
        lfo.stop(at + attack + hold + decay);
      }
      const amplitude = envelope.gain;
      amplitude.setValueAtTime(0, at);
      amplitude.linearRampToValueAtTime(level, at + attack);
      amplitude.linearRampToValueAtTime(level * .84, at + attack + hold);
      amplitude.exponentialRampToValueAtTime(.00001, at + attack + hold + decay);
      source.connect(envelope);
      source.start(at);
      source.stop(at + attack + hold + decay + .01);
    }

    function rustle(bus, at, level, pitch, length) {
      const source = context.createBufferSource();
      source.buffer = noise;
      const filter = context.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = pitch;
      filter.Q.value = 1.6;
      const envelope = gain(bus, 0);
      envelope.gain.setValueAtTime(0, at);
      envelope.gain.linearRampToValueAtTime(level, at + .009);
      envelope.gain.exponentialRampToValueAtTime(.00001, at + length);
      source.connect(filter);
      filter.connect(envelope);
      source.start(at, random() * .11, length);
    }

    function pluck(bus, note, at, level) {
      tone(bus, harp, note, at, level, .008, .018, 2.05, 8);
      tone(bus, felt, note + 12.03, at, level * .28, .004, .004, .55);
    }

    function drum(at, level, high) {
      const note = high ? 47 : 38;
      tone(center, bass, note, at, level, .003, .012, high ? .48 : .79, 950);
      tone(right, felt, note + 8.1, at, level * .58, .004, .014, .47, 480);
      rustle(center, at, level * .81, high ? 1750 : 790, high ? .29 : .16);
    }

    let scene = "camp";
    let pulse = scores.camp.pulse;
    function playPulse(index, at) {
      const beat = index % 6;
      const bar = Math.floor(index / 6);
      const phrase = bar % air.length;
      const alternate = bar >= air.length;
      const [chord, ...tune] = air[phrase];
      const notes = chords[chord];
      const score = scores[scene];
      const boss = scene === "boss";
      const combat = boss || scene === "battle";
      const melody = combat && phrase < muster.length ? muster[phrase] : tune;
      const downbeat = beat === 0;
      const accent = [1, .64, .7, .87, .56, .66][beat] * (.94 + random() * .12);
      const barEnd = phrase % 8 === 7;
      const response = (phrase % 16 >= 8) !== alternate;
      pulse += (score.pulse - pulse) * .31;

      if (downbeat) {
        tone(center, bass, notes[0], at, combat ? .084 : .094, combat ? .03 : .12, 4.3 * pulse, .85);
        for (const [i, bus] of [[3, left], [4, right]]) {
          const volume = score.strings * (response ? 1.18 : 1);
          tone(bus, string, notes[i] - .045, at, volume, .42, 4 * pulse, 1.35);
          tone(bus, string, notes[i] + .04, at + .035, volume * .82, .53, 4 * pulse, 1.51);
        }
        if (boss) tone(left, horn, notes[2], at, .062, .11, 2.8 * pulse, .91);
        if (phrase % 8 === 0) {
          // A small bell on the phrase boundary. Its stretched overtones linger
          // behind the flute before the harp answers.
          const bell = notes[4] + 12;
          tone(right, flute, bell, at, .031, .018, .02, 3.9);
          tone(right, felt, bell + 12.16, at, .016, .007, .01, 2.7);
          tone(right, flute, bell + 27.6, at, .007, .003, .01, 1.3);
        }
      }

      const pattern = picking[(phrase + (alternate ? 2 : 0)) % picking.length];
      const picked = pattern[beat];
      if (picked >= 0 && (!combat || beat % 3 !== 1)) {
        pluck(left, notes[picked], at + random() * .018, score.harp * accent);
      }
      if (!combat && (phrase % 4 === 2 || barEnd) && beat === 3) {
        pluck(right, notes[4] + 12, at + .021, .028);
      }

      const entry = melody.findIndex((value, i) => i % 2 === 0 && value === beat);
      const note = melody[entry + 1];
      if (entry >= 0 && note) {
        const length = ((melody[entry + 2] ?? 6) - beat) * pulse;
        const intensity = (.81 + accent * .19) * (note > 76 ? .84 : 1);
        if (combat) {
          // Marching horns take over the tune an octave below the woodwind.
          tone(near, horn, note - 12, at, intensity * .111, .048, length * .57, .43, -13);
          if (boss && length > .33) tone(right, string, note, at, .035, .065, length * .6, .49);
        } else if (response) {
          pluck(right, note, at + .013, intensity * .095);
          if (length > .5) tone(near, string, note - 12, at, .045, .24, length * .54, .84);
        } else {
          tone(near, flute, note, at, intensity * .081, .085, length * .69, .30, -22, true);
          rustle(near, at, .016, 2200, .29);
        }
      }

      if (score.bow && (combat || beat === 0 || beat === 3 || beat === 5)) {
        const bow = (phrase % 2 ? [0, 1, 2, 0, 2, 1] : [0, 2, 1, 0, 2, 3])[beat];
        tone(right, string, notes[bow], at + .012, score.bow * accent, .032, pulse * .27, .27);
        if (boss && (beat === 2 || beat === 5)) {
          tone(left, string, notes[2], at + pulse * .5, .045, .018, .016, .19);
        }
      }
      if (score.drum) {
        if (downbeat || (beat === 3 && (combat || phrase % 2))) {
          drum(at, score.drum * accent, beat === 3);
        } else if (combat && (beat === 5 || (boss && beat === 2))) {
          drum(at, score.drum * .48, !boss);
        }
        if (beat === 2 || beat === 5 || (combat && beat === 4)) {
          rustle(left, at + .012, combat ? .054 : .037, 6500, .19);
        }
        if (combat && beat === 3) rustle(near, at + .005, .14, 3200, .38);
        if (combat && barEnd && beat >= 4) drum(at + pulse * .5, score.drum * .37, true);
      }
    }

    // The timer only fills a short queue. Suspending the context freezes its
    // clock, and returning after a long task never plays missed beats in a burst.
    let timer = null;
    let next = 0;
    let index = 0;
    function schedule() {
      const now = context.currentTime;
      if (next < now) next = now + .02;
      while (next < now + .145) {
        playPulse(index, next);
        next += pulse;
        index = (index + 1) % (air.length * 12);
      }
    }
    return {
      setScene(name) {
        if (Object.hasOwn(scores, name)) scene = name;
      },
      start() {
        if (timer !== null) return;
        pulse = scores[scene].pulse;
        next = context.currentTime + .024;
        output.gain.setTargetAtTime(1.65, context.currentTime, .065);
        schedule();
        timer = setInterval(schedule, 45);
      },
      stop() {
        if (timer === null) return;
        clearInterval(timer);
        timer = null;
        output.gain.setTargetAtTime(0, context.currentTime, .024);
      },
    };
  }
  return { create };
})();
