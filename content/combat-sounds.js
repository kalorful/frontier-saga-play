// Frontier Saga • one-shot combat sounds. Each voice is built once on demand,
// then played from a buffer so even a full formation needs just one source per cue.
globalThis.FrontierFoley = (() => {
  const rate = 32000;
  const pitched = new Set(["song", "heal", "ward", "rally", "toll-of-winter", "final-edit"]);
  const detune = [0, -58, 94, -127, 42, 138, -83];

  function synthesize(context, name, texture) {
    const samples = new Float32Array(Math.ceil(rate * 1.2));
    let length = 0;
    // Private, repeatable noise. The order of actions never changes a loot roll.
    let seed = 307 + name.length * 173 + name.charCodeAt(0) + texture * 127;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

    // Time in milliseconds. A short pitch bend gives a struck body its crack
    // before settling into a lower resonance. For air, excite a swept bandpass
    // with noise instead. Width controls the damping of the two filter states.
    function layer(at, rise, decay, level, start, end = start, width = 0) {
      const first = Math.round(at * rate / 1000);
      const count = Math.round((rise + decay) * rate / 1000);
      let phase = 0, band = 0, low = 0, env = 0;
      const fade = Math.exp(-6000 / (rate * decay));
      for (let i = 0; i < count; i++) {
        const t = i * 1000 / rate;
        env = t < rise ? t / rise : env * fade;
        const glide = Math.max(0, 1 - t / (rise + decay * .42));
        const freq = end + (start - end) * glide * glide;
        let sample;
        if (width) {
          const g = Math.PI * freq / rate;
          const next = (band + g * (random() * 2 - 1 - low)) / (1 + g * (g + width));
          band = 2 * next - band;
          low += 2 * g * next;
          sample = next * Math.sqrt(width / g);
        } else {
          phase += 2 * Math.PI * freq / rate;
          sample = Math.sin(phase);
        }
        samples[first + i] += sample * level * env;
      }
      length = Math.max(length, first + count);
    }

    function ring(at, pitch, decay, level) {
      layer(at, 1, decay, level, pitch);
      layer(at, 2, decay * .72, level * .6, pitch * 1.462);
      layer(at, 1, decay * .41, level * .36, pitch * 2.817);
    }
    function steel(at, pitch, level) {
      // Pairs of slightly detuned modes beat together as the metal rings.
      ring(at, pitch, 420, level);
      ring(at + 1, pitch * 1.016, 361, level * .76);
      layer(at, 2, 274, level * .59, pitch * 3.62, pitch * 3.72, .04);
      layer(at, 1, 122, level * 2, pitch * 4, pitch * 2, 1);
    }
    function thud(at, pitch, decay, level) {
      layer(at, 1, decay, level, pitch * 3.1, pitch);
      layer(at, 1, decay * .56, level * .63, pitch * 5.3, pitch * 1.44, .8);
    }
    function slash(at, rise, pitch) {
      layer(at, rise, 87, .68, pitch * 2.9, pitch, .77);
      layer(at + 9, rise, 102, .32, pitch * 5, pitch * 3, .28);
    }
    function chime(at, pitch, duration, level) {
      layer(at, 8, duration, level, pitch);
      layer(at, 17, duration, level * .52, pitch * 1.006);
      layer(at, 4, duration * .59, level * .42, pitch * 2.01);
    }
    // Each pulse of a growl excites several throat resonances. Varying the
    // pulse spacing and noise between them keeps it from sounding pitched.
    function snarl(boss) {
      const duration = boss ? 514 : 296;
      const base = boss ? 35 : 62;
      let t = 0;
      while (t < duration) {
        const u = t / duration;
        const hz = base * (1.34 - u * .67 + random() * .23);
        const level = (1 - u) ** 1.42 * (.56 + random() * .44);
        layer(t, 1, 84, level, hz * 4, hz * 2);
        layer(t, 1, 68, level * .82, hz * 8, hz * 5, .15);
        layer(t, 2, 64, level * .73, hz * 18, hz * 14, .17);
        t += 1000 / hz;
      }
      layer(0, 41, duration, .82, 625, 184, 1);
    }
    function ice(at, count) {
      for (let i = 0; i < count; i++) {
        ring(at + i * 21, 1170 + random() * 1490, 229, .21 + random() * .18);
      }
    }
    function molten(at, count) {
      for (let i = 0; i < count; i++) {
        const hz = 133 + random() * 368;
        layer(at + i * 21, 4, 103, .53, hz, hz * 1.9);
        ring(at + i * 21 + 14, 917 + random() * 747, 194, .14);
      }
    }
    function quill(at, pitch) {
      layer(at, 8, 128, .53, pitch * 2.5, pitch, .55);
      for (let i = 0; i < 8; i++) {
        layer(at + i * 7, .6, 23, .34, 1274 + random() * 1342, 430, .26);
      }
    }

    // The scheduler places attacks ahead of the hit frame. Their leading
    // sounds leave room for the separate contact, guard or recovery cue.
    let peak = .42;
    switch (name) {
      case "heavy":
        slash(0, 72, 245);
        layer(0, 80, 142, .68, 350, 72, .4);
        steel(76, 563, .27);
        break;
      case "twin":
        slash(0, 15, 1130);
        steel(18, 1586, .21);
        slash(59, 29, 710);
        steel(91, 1114, .24);
        break;
      case "blade":
        slash(0, 52, 674);
        steel(61, 977, .43);
        break;
      case "shield":
        thud(0, 115, 190, 1);
        steel(6, 354, .41);
        ring(31, 987, 154, .17);
        ring(68, 917, 107, .12);
        layer(17, 67, 83, .72, 733, 209, 1);
        break;
      case "bow":
        // The string snaps back as the shaft whistles past.
        layer(0, 1, 64, .79, 3420, 720, 1.3);
        ring(3, 793, 72, .33);
        for (const n of [1, 2, 3, 5, 8, 11]) {
          layer(2, 2, 447 / Math.sqrt(n), .69 / Math.sqrt(n), 175 * n, 128 * n);
        }
        layer(16, 37, 124, .47, 2390, 1290, .25);
        peak = .49;
        break;
      case "talon":
        layer(0, 26, 138, .71, 497, 122, 1);
        layer(0, 33, 145, .33, 831, 2100, .036);
        layer(41, 18, 353, .38, 1970, 1135, .022);
        layer(42, 16, 289, .18, 3810, 2120, .047);
        break;
      case "staff":
        ring(0, 913, 298, .37);
        layer(0, 62, 287, .68, 535, 915, .74);
        layer(28, 78, 218, .45, 673, 1251, .1);
        chime(71, 1470, 392, .22);
        ring(106, 1160, 267, .19);
        break;
      case "storm":
        layer(0, 84, 160, .6, 260, 1210, .4);
        for (const t of [24, 57, 88, 98, 116, 159]) {
          layer(t, .4, 64, .9, 4370, 360, 1.1);
        }
        thud(151, 48, 423, .83);
        layer(151, 5, 342, .62, 1631, 140, 1.5);
        for (const t of [184, 219, 263]) layer(t, .8, 85, .53, 4408, 833, .78);
        break;
      case "ember":
        layer(0, 105, 379, 1, 684, 81, 1.5);
        layer(5, 126, 334, .53, 1770, 316, .95);
        for (let i = 0; i < 34; i++) {
          layer(14 + random() * 327, .5, 32, .44, 1300 + random() * 3200, 472, 1);
        }
        break;
      case "frost":
        layer(0, 113, 309, .48, 618, 3240, .86);
        for (const [i, freq] of [903, 1432, 1203, 1872, 2177, 2704].entries()) {
          ring(i * 31, freq, 395, .31 - .022 * i);
        }
        ring(223, 1344, 317, .18);
        ring(251, 1242, 262, .13);
        peak = .35;
        break;
      case "potion":
        ring(0, 1276, 257, .37);
        for (const [i, freq] of [462, 631, 380].entries()) {
          layer(24 + i * 41, 7, 97, .65, freq, freq * 1.79);
        }
        layer(52, 61, 151, .38, 1100, 530, .86);
        break;
      case "venom":
        layer(0, 74, 332, .58, 3120, 940, 1);
        for (let i = 0; i < 19; i++) {
          const freq = 426 + random() * 1060;
          layer(random() * 211, 1, 63, .31, freq, freq * .41);
        }
        break;
      case "song":
        for (const [i, freq] of [294, 440, 587, 880].entries()) {
          layer(28 * i, 3, 503, .63, freq * 1.01, freq);
          layer(28 * i, 2, 220, .35, freq * 2);
          layer(28 * i, 1, 122, .19, freq * 3);
        }
        peak = .34;
        break;
      case "beast":
        snarl(false);
        break;
      case "boss":
        snarl(true);
        thud(0, 55, 423, .77);
        peak = .53;
        break;
      // The twelve boss releases all begin 180 ms before contact. The hit,
      // guard, siphon or evasion itself is scheduled on a separate voice.
      case "talon-dive":
        layer(0, 48, 275, .66, 1708, 388, .1);
        layer(0, 107, 206, .89, 1274, 118, .74);
        for (const t of [82, 104, 126]) slash(t, 22, 648);
        peak = .48;
        break;
      case "wing-sweep":
        for (const t of [0, 87]) {
          layer(t, 37, 266, .84, 529, 118, .77);
          layer(t, 47, 239, .62, 2130, 471, .62);
          thud(t + 38, 78, 164, .81);
        }
        peak = .49;
        break;
      case "skyfire":
        snarl(true);
        layer(0, 132, 528, 1.14, 1503, 128, 1.5);
        layer(46, 101, 463, .86, 3612, 735, 1.14);
        for (let i = 0; i < 32; i++) {
          layer(53 + i * 10, 1, 43, .42, 947 + random() * 3673, 560, 1.12);
        }
        peak = .56;
        break;
      case "rime-hammer":
        steel(0, 314, .36);
        slash(23, 96, 485);
        ice(116, 4);
        peak = .49;
        break;
      case "cold-front":
        layer(0, 96, 429, .62, 630, 1377, .18);
        layer(7, 125, 483, .62, 871, 174, 1.26);
        ice(24, 10);
        break;
      case "toll-of-winter":
        // A large bronze bell with stretched minor-third and fifth partials.
        layer(0, 92, 378, .59, 1728, 535, .75);
        ice(34, 5);
        for (const [frequency, level] of [[147,.41], [294,.62], [350,.42], [442,.39], [594,.42], [1013,.29]]) {
          layer(108, 6, 862, level, frequency);
        }
        ring(104, 887, 449, .28);
        peak = .49;
        break;
      case "golden-bite":
        snarl(false);
        molten(37, 4);
        steel(133, 805, .29);
        peak = .5;
        break;
      case "tail-lash":
        layer(0, 85, 107, .67, 362, 1748, .37);
        slash(93, 30, 1071);
        steel(143, 882, .31);
        break;
      case "noon-feast":
        snarl(true);
        layer(0, 147, 447, .75, 857, 125, .93);
        molten(9, 12);
        steel(128, 609, .29);
        peak = .56;
        break;
      case "siphon":
        layer(0, 167, 225, .51, 172, 851, .21);
        for (const [i, hz] of [508, 631, 759, 1018].entries()) ring(34 + i * 53, hz, 319, .38);
        peak = .38;
        break;
      case "redaction":
        quill(0, 948);
        quill(97, 483);
        layer(16, 101, 275, .48, 304, 68);
        break;
      case "ink-rain":
        layer(0, 113, 447, .42, 372, 84, .21);
        for (let i = 0; i < 12; i++) {
          const hz = 297 + random() * 941;
          layer(i * 17, 3, 142, .42, hz, hz * .28);
          layer(i * 17 + 8, 1, 61, .44, hz * 3, hz, .9);
        }
        break;
      case "final-edit":
        quill(0, 1240);
        quill(102, 493);
        for (const hz of [73, 110, 147, 175, 221]) {
          layer(0, 127, 638, .36, hz * 1.48, hz);
        }
        layer(75, 78, 343, .6, 1986, 523, .63);
        peak = .51;
        break;
      case "evade":
        // A torn page and a light upward flick in place of a body blow.
        layer(0, 17, 139, .61, 1138, 3248, .63);
        layer(19, 33, 172, .51, 388, 1354, .11);
        chime(48, 1175, 259, .25);
        peak = .38;
        break;
      case "claw":
        for (const t of [0, 27, 49]) {
          layer(t, 12, 84, .59, 3436, 580, .41);
          layer(t, 6, 71, .4, 821, 256, .59);
        }
        peak = .48;
        break;
      case "hit":
        // Alternate a dull blow with a scrape or a sharp splintering crack.
        thud(0, [73, 122, 86][texture], [181, 109, 153][texture], 1.1);
        layer(0, 1, 74, .72, 2310, 412, 1.2);
        if (texture === 0) {
          layer(8, 3, 184, .73, 703, 162, .73);
        } else if (texture === 1) {
          layer(5, 17, 186, .81, 1377, 538, .65);
          ring(23, 618, 135, .29);
        } else {
          for (const t of [7, 18, 24, 47]) layer(t, 1, 84, .63, 1840, 460, 1);
          layer(17, 2, 134, .58, 417, 118);
        }
        peak = .56;
        break;
      case "hurt":
        thud(0, [61, 86, 54][texture], 227, 1);
        steel(1, [493, 337, 554][texture], texture === 0 ? .28 : .17);
        layer(7, 14, 194, .61, 610, 131, .48);
        if (texture === 1) layer(13, 24, 129, .54, 1744, 894, .75);
        if (texture === 2) ring(39, 892, 201, .26);
        peak = .51;
        break;
      case "block":
        thud(0, 161, 152, .77);
        steel(0, 774, .66);
        ring(9, 1216, 308, .41);
        layer(0, 1, 81, .53, 4510, 1971, .85);
        peak = .54;
        break;
      case "critical":
        thud(0, 46, 291, 1.37);
        layer(0, 1, 148, 1, 3041, 410, 1.21);
        ring(7, 949, 522, .54);
        ring(33, 1154, 459, .39);
        layer(16, 32, 217, .82, 1411, 237, .98);
        thud(44, 74, 239, .97);
        peak = .72;
        break;
      case "fall":
        layer(0, 47, 320, .61, 340, 71, 1.15);
        thud(52, 59, 307, .92);
        thud(126, 82, 195, .34);
        ring(143, 273, 185, .22);
        break;
      case "heal":
        layer(0, 102, 446, .28, 370, 1468, .34);
        chime(0, 587, 756, .65);
        chime(104, 880, 772, .58);
        chime(207, 1175, 752, .48);
        peak = .36;
        break;
      case "ward":
        layer(0, 36, 377, .67, 770, 148, .32);
        chime(0, 440, 613, .66);
        chime(48, 294, 651, .71);
        peak = .36;
        break;
      case "rally":
        for (const n of [1, 2, 3, 4, 5]) {
          layer(0, 18, 271, .62 / n, 214 * n, 220 * n);
          layer(113, 23, 460, .66 / n, 285 * n, 294 * n);
        }
        peak = .36;
        break;
      default: return null;
    }

    // Early reflections and a short diffuse tail are part of the buffer.
    // They fade instantly with their parent voice on a scene change.
    length = Math.min(samples.length, length + Math.round(rate * .21));
    let max = 0;
    for (let i = 0; i < length; i++) {
      if (i >= 461) samples[i] += samples[i - 461] * .17;
      if (i >= 733) samples[i] -= samples[i - 733] * .14;
      if (i >= 1103) samples[i] += samples[i - 1103] * .11;
      if (i >= 1969) samples[i] += samples[i - 1969] * .086;
      if (i >= 2459) samples[i] -= samples[i - 2459] * .071;
      max = Math.max(max, Math.abs(samples[i]));
    }
    const buffer = context.createBuffer(1, length, rate);
    const pcm = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) pcm[i] = samples[i] * (peak / max);
    return buffer;
  }

  function create(context, destination) {
    const cache = new Map();
    const voices = new Set();
    // A soft ceiling handles simultaneous impacts with no lookahead delay.
    // Keep the quieter voices linear and leave headroom for the score.
    const limiter = context.createWaveShaper();
    limiter.curve = Float32Array.from({ length: 2049 }, (_, i) => {
      const x = (i - 1024) * 1.35 / 1024;
      return Math.abs(x) <= .36 ? x
        : Math.sign(x) * (.36 + .42 * Math.tanh((Math.abs(x) - .36) / .42));
    });
    limiter.connect(destination);

    function play(name, time, { strength = 1, pan = 0, variant = 0 } = {}) {
      if (strength <= 0) return;
      const index = Number.isFinite(variant) ? Math.abs(Math.round(variant)) : 0;
      const texture = name === "hit" || name === "hurt" ? index % 3 : 0;
      const key = name + texture;
      if (!cache.has(key)) cache.set(key, synthesize(context, name, texture));
      const buffer = cache.get(key);
      if (!buffer) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      const shift = detune[index % detune.length];
      source.playbackRate.value = 2 ** (shift * (pitched.has(name) ? .05 : 1) / 1200);
      const volume = context.createGain();
      volume.gain.value = Math.min(strength, 1.6);
      const position = context.createStereoPanner();
      position.pan.value = Math.max(-1, Math.min(1, pan));
      source.connect(volume);
      volume.connect(position);
      position.connect(limiter);
      const voice = { source, volume, time };
      source.onended = () => {
        voices.delete(voice);
        position.disconnect();
      };
      source.start(time);
      voices.add(voice);
    }

    function cancel() {
      const now = context.currentTime;
      for (const { source, volume, time } of voices) {
        volume.gain.setTargetAtTime(0, now, .003);
        source.stop(time > now ? now : now + .016);
      }
      voices.clear();
    }
    return { play, cancel };
  }
  return { create };
})();
