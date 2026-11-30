'use strict';
/* Ember Clash — game loop, screens and wiring.
   Screens: title -> howto -> fight <-> pause -> end. Shot mode (?shot=&seed=)
   plays a deterministic autopilot and freezes at the shot's target frame. */

(function main() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ECInput.attach(canvas);

  const params = new URLSearchParams(window.location.search);
  const shotName = params.get('shot');
  const seed = parseInt(params.get('seed') || '1', 10) || 1;
  const shotMode = shotName && ECShots.list.includes(shotName);

  let world = createWorld(seed);
  let screen = 'title';
  let shotFrozen = false;
  let shotTarget = 0;
  let last = performance.now();
  let acc = 0;
  const STEP = 1000 / 60;

  const ui = { screen: 'title', mouse: ECInput.mouse };

  function playEventSounds() {
    for (const e of world.events) {
      if (e.type === 'hit') ECAudio.hit(e.heavy);
      else if (e.type === 'block') ECAudio.block();
      else if (e.type === 'jump') ECAudio.jump();
      else if (e.type === 'swing') ECAudio.swing();
      else if (e.type === 'special') ECAudio.special();
      else if (e.type === 'ko') ECAudio.ko();
      else if (e.type === 'round') ECAudio.round();
      else if (e.type === 'matchEnd') ECAudio.chime();
    }
  }

  function registerScreenButtons() {
    ECInput.clearButtons();
    if (screen === 'title') {
      ECInput.registerButton('start', ECButtons.start.x, ECButtons.start.y, ECButtons.start.w, ECButtons.start.h, startFight);
      ECInput.registerButton('howto', ECButtons.howto.x, ECButtons.howto.y, ECButtons.howto.w, ECButtons.howto.h, () => setScreen('howto'));
    } else if (screen === 'howto') {
      ECInput.registerButton('back', ECButtons.back.x, ECButtons.back.y, ECButtons.back.w, ECButtons.back.h, () => setScreen('title'));
    } else if (screen === 'pause') {
      ECInput.registerButton('resume', ECButtons.resume.x, ECButtons.resume.y, ECButtons.resume.w, ECButtons.resume.h, () => setScreen('fight'));
      ECInput.registerButton('quit', ECButtons.quit.x, ECButtons.quit.y, ECButtons.quit.w, ECButtons.quit.h, () => { world = createWorld(seed); setScreen('title'); });
    } else if (screen === 'end') {
      ECInput.registerButton('rematch', ECButtons.rematch.x, ECButtons.rematch.y, ECButtons.rematch.w, ECButtons.rematch.h, startFight);
      ECInput.registerButton('title', ECButtons.title.x, ECButtons.title.y, ECButtons.title.w, ECButtons.title.h, () => { world = createWorld(seed); setScreen('title'); });
    }
  }

  function setScreen(next) {
    screen = next;
    ui.screen = next;
    registerScreenButtons();
  }

  function startFight() {
    ECAudio.ensure();
    ECAudio.select();
    world = createWorld(seed);
    setScreen('fight');
  }

  function stepOnce() {
    if (shotMode) {
      const s = ECShots.inputs(world, shotName);
      ecStepWorld(world, s.p1, s.p2);
      if (world.frame >= shotTarget) shotFrozen = true;
      return;
    }
    const p1 = ECInput.pad(1);
    const p2 = ECInput.pad(2);
    ecStepWorld(world, p1, p2);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(100, now - last);
    last = now;

    // Global keys.
    if (ECInput.mutePressed()) ECAudio.muted = !ECAudio.muted;
    if (ECInput.pausePressed() && (screen === 'fight' || screen === 'pause')) {
      setScreen(screen === 'fight' ? 'pause' : 'fight');
    }
    if (screen === 'title' && ECInput.confirmPressed()) startFight();
    if (screen === 'end' && ECInput.confirmPressed()) startFight();

    ECInput.pumpButtons();

    // Fixed-step simulation.
    if (screen === 'fight' && !shotFrozen) {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 5) {
        stepOnce();
        playEventSounds();
        acc -= STEP;
        n += 1;
        if (world.phase === 'matchEnd') { setScreen('end'); break; }
      }
      if (n === 5) acc = 0;
    }

    if (world.bannerT !== undefined) world.bannerT += 1;
    ECRender.renderFrame(ctx, world, ui);
    ECInput.endFrame();
  }

  // Shot mode: title shot shows the title screen; the rest auto-play.
  if (shotMode) {
    shotTarget = ECShots.target(shotName);
    if (shotName === 'start') {
      setScreen('title');
    } else {
      ECShots.setup(world, shotName);
      setScreen('fight');
    }
  } else {
    setScreen('title');
  }

  requestAnimationFrame(frame);
})();
