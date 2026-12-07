// Harbor League — the match loop: clock, control, shooting, goals.
// Ties input, world, AI, rendering and audio into one frame step.
import { MATCH_SECONDS, TUNING, TEAMS, PITCH, GOAL, clamp } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createMatch, resetKickoff, stepBall, stepPlayerPhysics, tryPickup, checkGoal, nearestToBall, passBall, shootBall, giveBallTo, pitchBounds } from './world.js';
import { stepAI, tryTackle } from './ai.js';
import { drawPitch, drawPlayers, drawBall, drawHUD, drawBanner } from './render.js';
import { applyShotPose } from './shots.js';

export function startGame(canvas) {
  const ctx = canvas.getContext('2d');
  const input = createInput(canvas);
  const audio = createAudio();
  const state = createMatch();
  let last = performance.now();
  let time = 0;
  let shotMode = null;

  const params = new URLSearchParams(window.location.search);
  shotMode = params.get('shot');
  if (shotMode) applyShotPose(state, shotMode);

  function controlledPlayer() {
    return state.players[state.controlledIndex] || null;
  }

  function switchControl() {
    // Cycle to the next home outfielder nearest the ball.
    const home = state.players.filter((p) => p.team === 'home' && p.role !== 'keeper');
    home.sort((a, b) => {
      const da = Math.hypot(a.x - state.ball.x, a.y - state.ball.y);
      const db = Math.hypot(b.x - state.ball.x, b.y - state.ball.y);
      return da - db;
    });
    const current = controlledPlayer();
    const idx = home.indexOf(current);
    const next = home[(idx + 1) % home.length] || home[0];
    for (const p of state.players) p.controlled = false;
    next.controlled = true;
    state.controlledIndex = state.players.indexOf(next);
  }

  function autoSwitch() {
    // When the ball is loose or with the other team, control follows it.
    if (state.ball.owner && state.ball.owner.team === 'home' && state.ball.owner.role !== 'keeper') {
      const owner = state.ball.owner;
      if (owner !== controlledPlayer()) {
        for (const p of state.players) p.controlled = false;
        owner.controlled = true;
        state.controlledIndex = state.players.indexOf(owner);
      }
    } else if (!state.ball.owner) {
      const near = nearestToBall(state, 'home', true);
      if (near && near !== controlledPlayer()) {
        for (const p of state.players) p.controlled = false;
        near.controlled = true;
        state.controlledIndex = state.players.indexOf(near);
      }
    }
  }

  function aimPoint(p) {
    const b = pitchBounds();
    // Shoot toward the far goal, aiming at the corner away from the keeper.
    const keeper = state.players.find((q) => q.team === 'away' && q.role === 'keeper');
    const goalX = b.right + 10;
    const goalTop = b.top + (PITCH.height - GOAL.mouth) / 2;
    const goalBottom = b.top + (PITCH.height + GOAL.mouth) / 2;
    const aimY = keeper && keeper.y < (goalTop + goalBottom) / 2 ? goalBottom - 25 : goalTop + 25;
    return { x: goalX, y: aimY };
  }

  function step(dt) {
    time += dt;
    // Screenshot mode: hold the composed pose perfectly still.
    if (shotMode) { render(); return; }
    const edges = input.consumeEdges();
    if (edges.anyKey) audio.unlock();
    if (state.phase === 'fulltime') {
      // Restart is handled by the R key listener below.
      render();
      return;
    }

    if (state.phase === 'kickoff') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = 'play';
        audio.whistle('short');
        audio.startCrowd();
      }
      render();
      return;
    }

    if (state.phase === 'goal') {
      state.phaseTimer -= dt;
      state.crowdExcite = Math.max(0, state.phaseTimer / 2.4);
      if (state.phaseTimer <= 0) {
        state.crowdExcite = 0;
        resetKickoff(state, state.goalTeam === 'home' ? 'away' : 'home');
      }
      render();
      return;
    }

    // --- play phase ---
    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = 'fulltime';
      state.phaseTimer = 0;
      audio.whistle('fulltime');
      render();
      return;
    }

    const me = controlledPlayer();
    if (me) {
      // Movement + sprint stamina.
      const wantSprint = input.sprintHeld && me.stamina > 0 && (input.moveX !== 0 || input.moveY !== 0);
      me.sprinting = wantSprint && me.stamina > TUNING.sprintMinToStart;
      const speed = me.sprinting ? TUNING.sprintSpeed : TUNING.walkSpeed;
      me.vx += (input.moveX * speed - me.vx) * Math.min(1, dt * 10);
      me.vy += (input.moveY * speed - me.vy) * Math.min(1, dt * 10);
      if (me.sprinting) me.stamina = Math.max(0, me.stamina - TUNING.sprintDrain * dt);
      else me.stamina = Math.min(100, me.stamina + TUNING.sprintRegen * dt);
    }

    autoSwitch();

    if (edges.switch) switchControl();

    // Passing: X, or click a teammate on the canvas.
    if (me && me.hasBall) {
      if (edges.pass) {
        const mates = state.players.filter((p) => p.team === 'home' && p !== me && p.role !== 'keeper');
        mates.sort((a, b) => Math.hypot(a.x - state.ball.x, a.y - state.ball.y) - Math.hypot(b.x - state.ball.x, b.y - state.ball.y));
        if (passBall(state, me, mates[0])) audio.pass();
      }
      if (edges.click && edges.clickX !== null) {
        let target = null;
        let bestD = 40;
        for (const p of state.players) {
          if (p.team !== 'home' || p === me) continue;
          const d = Math.hypot(p.x - edges.clickX, p.y - edges.clickY);
          if (d < bestD) { bestD = d; target = p; }
        }
        if (target && passBall(state, me, target)) audio.pass();
      }
      // Shooting: hold Space to charge, release to strike.
      if (input.shootHeld) state.shootCharge = Math.min(1, state.shootCharge + dt / TUNING.shootChargeMax);
      if (edges.shootRelease && state.shootCharge > 0.05) {
        const aim = aimPoint(me);
        const power = shootBall(state, me, state.shootCharge, aim.x, aim.y);
        audio.kick(power);
        state.shootCharge = 0;
      } else if (!input.shootHeld) {
        state.shootCharge = 0;
      }
    } else {
      state.shootCharge = 0;
    }
    // A screenshot pose may pin the power meter on for its still.
    if (state.poseCharge) state.shootCharge = state.poseCharge;

    stepAI(state, dt, audio);
    for (const p of state.players) stepPlayerPhysics(p, dt);
    stepBall(state, dt);
    tryPickup(state);
    // Tackles from the controlled player happen by running into the carrier.
    if (me && !me.hasBall) tryTackle(state, me, audio);

    const goalTeam = checkGoal(state);
    if (goalTeam) {
      state.score[goalTeam] += 1;
      state.goalTeam = goalTeam;
      state.goalScorer = state.ball.lastTouch;
      state.phase = 'goal';
      state.phaseTimer = 2.4;
      state.crowdExcite = 1;
      audio.goalCheer();
      audio.crowdSwell(1);
    }
    render();
  }

  function render() {
    drawPitch(ctx, state, time);
    drawPlayers(ctx, state, time);
    drawBall(ctx, state);
    drawHUD(ctx, state, controlledPlayer());
    drawBanner(ctx, state);
    if (shotMode) window.__shotReady = true;
  }

  // Restart on R after full time.
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyR' && state.phase === 'fulltime') {
      const fresh = createMatch();
      Object.assign(state, fresh);
      state.phase = 'kickoff';
      state.phaseTimer = 1.2;
      for (const p of state.players) p.controlled = false;
      const first = state.players[state.controlledIndex];
      if (first) first.controlled = true;
      audio.whistle('short');
    }
    if (event.code === 'KeyM') audio.toggleMute();
  });

  // Mark the initial controlled player.
  const first = controlledPlayer();
  if (first) first.controlled = true;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { state, input, audio };
}
