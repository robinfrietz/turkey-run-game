// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot (watch the
// nearest obstacle: jump the ground ones when they are close, duck the knives), so the frame
// is what a short game really looks like and the same seed always gives the same frame. The
// end scene's pilot never moves, so the farm catches it, as it catches a turkey that freezes.
import { STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN, KIND_KNIFE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 3;
const PLAY_SECONDS = 16;
const END_LIMIT_SECONDS = 240;

/** The nearest obstacle still ahead of the turkey, or null. */
function nearestAhead(state) {
  const turkey = state.turkey;
  let nearest = null;
  for (let index = 0; index < state.obstacles.length; index += 1) {
    const item = state.obstacles[index];
    if (!item.active) continue;
    if (item.x + item.width < turkey.x) continue;
    if (nearest === null || item.x < nearest.x) nearest = item;
  }
  return nearest;
}

/** Jump ground obstacles in time, duck knives, otherwise just run. */
function autopilot(state) {
  const turkey = state.turkey;
  const control = { jump: false, duck: false };
  const item = nearestAhead(state);
  if (item === null) return control;
  const gap = item.x - (turkey.x + turkey.width);
  const closing = state.speed + item.extraSpeed;
  const secondsAway = gap / closing;
  if (item.kind === KIND_KNIFE) {
    if (secondsAway < 0.55) control.duck = true;
  } else if (turkey.onGround && secondsAway < 0.42 && secondsAway > 0.05) {
    control.jump = true;
  }
  return control;
}

const STILL = { jump: false, duck: false };

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, STILL, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const control = name === 'end' ? STILL : autopilot(world.state);
    const events = world.step(STEP, control, false);
    if (events & (EVENT_OVER | EVENT_WIN)) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: Math.floor(world.state.score) };
}
