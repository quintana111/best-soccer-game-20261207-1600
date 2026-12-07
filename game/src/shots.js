// Harbor League — fixed poses for the entry screenshots (?shot=1..4).
// Each pose sets a real match state (score, clock, ball, banner) so
// the screenshots are renders of the game, not mock-ups.
import { pitchBounds, resetKickoff } from './world.js';

export function applyShotPose(state, shot) {
  const b = pitchBounds();
  const cx = b.left + 960 / 2;
  const cy = b.top + 560 / 2;
  const home = state.players.filter((p) => p.team === 'home');
  const away = state.players.filter((p) => p.team === 'away');
  const set = (p, x, y) => { p.x = x; p.y = y; p.vx = 0; p.vy = 0; };

  if (shot === '1') {
    // Kick-off: 0-0, full clock, both teams in formation.
    resetKickoff(state, 'home');
    state.clock = 120;
    state.phase = 'play';
    state.phaseTimer = 0;
  } else if (shot === '2') {
    // Mid-play: a pass flying upfield, ball loose, stamina spent.
    resetKickoff(state, 'home');
    state.phase = 'play';
    state.clock = 74;
    state.score.home = 1; state.score.away = 0;
    const carrier = home[3];
    set(carrier, cx - 120, cy - 40);
    set(home[4], cx + 140, cy + 90);
    set(away[3], cx - 60, cy - 70);
    set(away[4], cx + 60, cy + 40);
    const me = home[3];
    me.controlled = true;
    me.stamina = 42;
    state.controlledIndex = state.players.indexOf(me);
    state.ball.owner = null;
    state.ball.x = cx - 30; state.ball.y = cy + 55;
    state.ball.vx = 430; state.ball.vy = 120;
    state.ball.z = 6; state.ball.vz = 40;
    state.ball.lastTouch = 'home';
    state.shootCharge = 0.55;
    state.poseCharge = 0.55; // keep the power meter drawn for this still
    set(away[4], cx + 120, cy - 50);
  } else if (shot === '3') {
    // Goal moment: GOAL banner, crowd excited, 2-1.
    resetKickoff(state, 'home');
    state.phase = 'goal';
    state.phaseTimer = 1.9;
    state.clock = 38;
    state.score.home = 2; state.score.away = 1;
    state.goalTeam = 'home';
    state.crowdExcite = 1;
    const scorer = home[4];
    set(scorer, b.right - 190, cy - 30);
    set(home[3], b.right - 260, cy + 60);
    set(away[0], b.right - 30, cy + 10);
    state.ball.x = b.right + 8; state.ball.y = cy;
    state.ball.vx = 0; state.ball.vy = 0;
    state.ball.owner = null;
  } else if (shot === '4') {
    // Full-time: final score and result on screen.
    resetKickoff(state, 'home');
    state.phase = 'fulltime';
    state.clock = 0;
    state.score.home = 3; state.score.away = 1;
    state.goalTeam = 'home';
    state.crowdExcite = 0.3;
    set(home[3], cx - 80, cy);
    set(home[4], cx + 60, cy - 50);
    set(away[3], cx + 140, cy + 70);
    state.ball.x = cx; state.ball.y = cy;
    state.ball.owner = null;
  }
  // Controlled marker stays on the home midfielder for shots 1-2.
  if (shot === '1' || shot === '2') {
    for (const p of state.players) p.controlled = false;
    const me = state.players[state.controlledIndex];
    if (me) me.controlled = true;
  }
  window.__shotPose = shot;
}
