// Both channels share one gesture-unlocked clock. Preferences are local to the
// browser, independent of the campaign and of each other.
function createAudioPlayer() {
  const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
  const title = document.getElementById("titleMusic");
  const titleLabel = document.getElementById("titleMusicLabel");
  const track = document.getElementById("trackName");
  const names = { camp: "Ridge Camp", patrol: "The Long Road", battle: "First Clash", boss: "Last Stand" };
  let scene = "camp";
  let context, score, foley, pauseTimer;
  let blocked = false;
  let playingReport = null;

  function channel(name, volume, output) {
    const key = "frontier-saga-" + name;
    const toggle = document.getElementById(name + "Toggle");
    const slider = document.getElementById(name + "Volume");
    const readout = document.getElementById(output);
    const mix = { volume, muted: false, toggle, slider, readout };
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      mix.muted = saved?.muted === true;
      if (Number.isInteger(saved?.volume) && saved.volume > 0 && saved.volume <= 100) mix.volume = saved.volume;
    } catch { /* Session preferences still work without storage. */ }

    function save() {
      const { volume, muted } = mix;
      try { localStorage.setItem(key, JSON.stringify({ volume, muted })); } catch { /* Storage optional. */ }
      play();
    }
    mix.toggleMute = () => {
      mix.muted = Boolean(context && !mix.muted && !blocked);
      save();
    };
    toggle.disabled = slider.disabled = !Audio;
    toggle.addEventListener("click", mix.toggleMute);
    slider.addEventListener("input", () => {
      const value = Number(slider.value);
      mix.muted = value === 0;
      if (value) mix.volume = value;
      save();
    });
    return mix;
  }

  const music = channel("music", 35, "volumeLabel");
  const effects = channel("effects", 60, "effectsVolumeLabel");
  const channels = [music, effects];
  function show() {
    for (const mix of channels) {
      const enabled = Boolean(context && !mix.muted && !blocked && !mix.failed);
      mix.toggle.setAttribute("aria-pressed", String(enabled));
      mix.toggle.textContent = mix.failed ? "Unavailable" : enabled ? "On" : "Off";
      mix.slider.value = String(mix.muted ? 0 : mix.volume);
      mix.readout.textContent = mix.slider.value + "%";
      if (mix === music) {
        title.setAttribute("aria-pressed", String(enabled));
        titleLabel.textContent = enabled ? "Music on" : music.muted ? "Music off" : "Play music";
      }
    }
    track.textContent = !Audio ? "Audio unavailable" : blocked ? "Tap to enable audio" : names[scene];
  }

  function cancel() {
    foley?.cancel();
    playingReport = null;
  }

  function update() {
    if (!context) return;
    if (pauseTimer) clearTimeout(pauseTimer);
    if (effects.muted || document.hidden) cancel();
    for (const mix of channels) {
      const level = mix.muted || document.hidden ? 0 : mix.volume / 100;
      mix.gain.gain.setTargetAtTime(level, context.currentTime, .02);
    }
    if (document.hidden || (music.muted && (effects.muted || effects.failed))) {
      const pause = () => context.suspend().catch(() => {});
      if (document.hidden) pause();
      else pauseTimer = setTimeout(pause, 150);
    } else if (context.state !== "running") {
      context.resume().then(() => {
        blocked = context.state !== "running";
        show();
      }).catch(() => { blocked = true; show(); });
    }
  }

  function play() {
    if (!Audio || document.hidden) return;
    blocked = false;
    if (!context && !(music.muted && effects.muted)) {
      try {
        context = new Audio();
        for (const mix of channels) {
          mix.gain = context.createGain();
          mix.gain.gain.value = 0;
          mix.gain.connect(context.destination);
        }
        score = globalThis.FrontierScore.create(context, music.gain);
        score.setScene(scene);
        score.start();
      } catch {
        score?.stop();
        context?.close?.().catch(() => {});
        context = score = null;
        blocked = true;
      }
    }
    update();
    show();
  }

  function setScene(run) {
    if (playingReport && (playingReport !== run?.lastCombatReport || run.status === "patrol")) cancel();
    const combat = run?.status === "combat" || run?.status === "encounter";
    const boss = combat && getActiveCombatEnemies(run).some(enemy => enemy.hp > 0 && enemy.boss);
    const next = combat ? (boss ? "boss" : "battle")
      : !run || ["camp", "complete", "dead"].includes(run.status) ? "camp" : "patrol";
    if (scene === next) return;
    scene = next;
    score?.setScene(next);
    show();
  }

  function effectsActive() {
    return Boolean(context && !effects.muted && !effects.failed && !blocked && !document.hidden);
  }

  // Schedule only from a newly resolved action. Painting, inspecting a report
  // or restoring a save never queues voices. Stop the previous volley on skip.
  function sound(exchange, single) {
    if (!effectsActive()) return;
    try {
      cancel();
      foley ||= globalThis.FrontierFoley.create(context, effects.gain);
      if (single) {
        foley.play(single, context.currentTime);
        return;
      }
      playingReport = exchange.report;
      const latency = Math.min(.08, (context.baseLatency || 0) + (context.outputLatency || 0));
      const base = context.currentTime + (exchange.start - performance.now()) / 1000 - latency;
      scheduleExchange(exchange, (name, ms, options) => {
        foley.play(name, Math.max(context.currentTime, base + ms / 1000), options);
      });
    } catch {
      // A missing audio feature must never interrupt the turn or its save.
      effects.failed = true;
      effects.toggle.disabled = effects.slider.disabled = true;
      show();
    }
  }

  title.hidden = !Audio;
  title.addEventListener("click", music.toggleMute);
  document.addEventListener("visibilitychange", update);
  show();
  return { play, setScene, effectsActive, sound };
}

function attackSound(actor, action) {
  if (action.hostile) {
    if (actor.boss) return action.bossMove || "boss";
    if (/wolf|lynx|hound|wyvern|mimic|stalker|serpent/.test(actor.id)) return "beast";
    if (/seer|cultist|adept|illuminator|wraith|curator|shade/.test(actor.id)) return "staff";
    if (/knight|scout|legionary|raider|redactor/.test(actor.id)) return "blade";
    return "claw";
  }
  const path = getSpecialization(actor.id).id;
  const skill = action.skill && !action.critical;
  switch (actor.id) {
    case "vanguard":
      if (action.label === "Shield Bash" || path === "protection") return "shield";
      return path === "fury" || action.label === "Whirlwind" ? "twin" : "heavy";
    case "warden": return "shield";
    case "duelist": return path === "dancer" ? "twin" : "blade";
    case "ranger": return skill && path === "falconer" ? "talon" : "bow";
    case "arcanist": return skill ? path : "staff";
    case "cantor": return "song";
    case "alchemist": return skill && path === "venom" ? "venom" : "potion";
    default: return "staff";
  }
}

// Impacts share the animator's exact time in milliseconds. Collapse a sweep or
// team heal into one impact per kind so an area attack never plays ten copies.
function scheduleExchange(exchange, emit) {
  const { actions, heroes, foes, cues, falls } = exchange;
  const groups = new Map();
  const actors = new Map([...heroes, ...foes].map(actor => [actor.combatId || actor.id, actor]));
  for (const action of actions.values()) groups.set(action.at, { action, targets: [] });
  for (const cue of cues) {
    if (!groups.has(cue.at)) groups.set(cue.at, { action: cue, targets: [] });
    groups.get(cue.at).targets.push(cue);
  }
  let index = Math.floor(exchange.start / 137);
  for (const { action, targets } of groups.values()) {
    const { source, hostile, skill, at, critical } = action;
    const actor = actors.get(source);
    const variant = index++ + (source?.length || 0);
    const intensity = action.bossMove ? (action.charged ? 1.23 : 1) : (skill ? 1.1 : .9);
    const strength = intensity * (hostile && foes.length > 4 && !actor?.boss ? .73 : 1);
    const damage = targets.filter(cue => cue.damage > 0);
    const gain = ["heal", "ward", "rally"].find(kind => targets.some(cue => cue.gain === kind));
    if (actor) {
      const voice = damage.length || actor.boss ? attackSound(actor, action) : gain === "heal" ? "staff" : "shield";
      const cast = actor.boss || ["staff", "song", "venom", "ember", "frost", "storm"].includes(voice);
      emit(voice, at - (cast ? 180 : 115), { strength: strength * (hostile && !actor.boss ? .76 : 1), pan: hostile ? .32 : -.32, variant });
    }
    if (gain) {
      const onEnemy = targets.some(cue => cue.gain === gain && actors.get(cue.target)?.combatId);
      emit(action.siphon ? "siphon" : gain, at, { strength: 1, pan: onEnemy ? .32 : -.22, variant });
    }
    if (targets.some(cue => cue.evaded)) emit("evade", at, { strength: damage.length ? .65 : 1, pan: -.23, variant });
    if (!damage.length) continue;
    const toParty = !actors.get(damage[0].target)?.combatId;
    const pan = toParty ? -.26 : .26;
    const blocked = damage.every(cue => cue.blocked);
    const hit = critical ? "critical" : blocked ? "block" : toParty ? "hurt" : "hit";
    emit(hit, at, { strength, pan, variant });
    if (damage.some(cue => falls.get(cue.target) === at)) {
      emit("fall", at + 60, { strength: .8, pan, variant });
    }
  }
}
