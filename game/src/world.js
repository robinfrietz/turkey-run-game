// The game's rules and state, with no drawing and no browser in it: a turkey sprinting right
// across a farmyard (the world scrolls past it), a farmer closing in from the left, ovens and
// pitchfork hay bales to jump, thrown carving knives to duck, corn to gather, score, lives,
// distance and levels. step() advances one fixed step and returns what happened as bit flags,
// so the caller can react without the world knowing about screens or sound. Nothing here
// allocates after createWorld returns.
import { CORN, CORN_POOL, ESCAPE_DISTANCE, FARMER, FIELD, LEVEL, LIVES, MAX_LIVES, OBSTACLE, OBSTACLE_POOL, RUN, TURKEY } from './config.js';

export const KIND_OVEN = 0;
export const KIND_KNIFE = 1;
export const KIND_FORK = 2;

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;
export const EVENT_LIFE = 16;

/** Obstacle boxes: width, height and how high the box's bottom sits above the ground. */
const BOXES = {
  [KIND_OVEN]: { width: 86, height: 74, lift: 0 },
  [KIND_KNIFE]: { width: 66, height: 18, lift: 96 },
  [KIND_FORK]: { width: 56, height: 98, lift: 0 },
};

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const turkey = {
    x: TURKEY.x,
    y: FIELD.groundY,
    width: TURKEY.width,
    height: TURKEY.standHeight,
    vy: 0,
    ducking: false,
    onGround: true,
    invulnerable: 0,
    runPhase: 0,
  };
  const farmer = { gap: FARMER.startGap, runPhase: 0 };
  const obstacles = [];
  for (let index = 0; index < OBSTACLE_POOL; index += 1) {
    obstacles.push({ active: false, kind: KIND_OVEN, x: 0, y: 0, width: 0, height: 0, extraSpeed: 0, passed: false });
  }
  const corns = [];
  for (let index = 0; index < CORN_POOL; index += 1) {
    corns.push({ active: false, x: 0, y: 0, width: CORN.size, height: CORN.size, bob: 0 });
  }
  const state = {
    turkey,
    farmer,
    obstacles,
    corns,
    score: 0,
    lives: LIVES,
    level: 1,
    elapsed: 0,
    distance: 0,
    speed: RUN.baseSpeed,
    scrollX: 0,
    cornCount: 0,
    over: false,
    won: false,
    obstacleTimer: 0,
    cornTimer: 0,
  };

  function reset() {
    turkey.y = FIELD.groundY;
    turkey.height = TURKEY.standHeight;
    turkey.vy = 0;
    turkey.ducking = false;
    turkey.onGround = true;
    turkey.invulnerable = 0;
    turkey.runPhase = 0;
    farmer.gap = FARMER.startGap;
    farmer.runPhase = 0;
    for (const item of obstacles) item.active = false;
    for (const cob of corns) cob.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.level = 1;
    state.elapsed = 0;
    state.distance = 0;
    state.speed = RUN.baseSpeed;
    state.scrollX = 0;
    state.cornCount = 0;
    state.over = false;
    state.won = false;
    state.obstacleTimer = 1.1;
    state.cornTimer = 0.7;
  }

  function freeObstacle() {
    for (let index = 0; index < obstacles.length; index += 1) if (!obstacles[index].active) return obstacles[index];
    return null;
  }

  function freeCorn() {
    for (let index = 0; index < corns.length; index += 1) if (!corns[index].active) return corns[index];
    return null;
  }

  function spawnObstacle() {
    const item = freeObstacle();
    if (item === null) return;
    const roll = random();
    item.kind = roll < 0.38 ? KIND_OVEN : roll < 0.68 ? KIND_KNIFE : KIND_FORK;
    const box = BOXES[item.kind];
    item.active = true;
    // Slight seeded size/height variation so repeats do not look cloned; the
    // injected RNG keeps ?shot= scenes reproducible and hitboxes stay fair.
    const scale = 0.92 + random() * 0.16;
    item.width = Math.round(box.width * scale);
    item.height = Math.round(box.height * (item.kind === KIND_KNIFE ? 1 : scale));
    const lift = item.kind === KIND_KNIFE ? box.lift + Math.round((random() - 0.5) * 14) : box.lift;
    item.x = OBSTACLE.spawnX + random() * 120;
    item.y = FIELD.groundY - lift - item.height;
    item.extraSpeed = item.kind === KIND_KNIFE ? OBSTACLE.knifeExtraSpeed + OBSTACLE.knifeExtraPerLevel * (state.level - 1) : 0;
    item.passed = false;
  }

  function spawnCorn() {
    const cob = freeCorn();
    if (cob === null) return;
    cob.active = true;
    cob.x = OBSTACLE.spawnX + random() * 160;
    // Half the cobs hug the ground, half float at jump height.
    cob.y = random() < 0.5 ? FIELD.groundY - CORN.size - 6 : FIELD.groundY - 150 - random() * 40;
    cob.bob = random() * Math.PI * 2;
  }

  function obstacleInterval() {
    return Math.max(OBSTACLE.minInterval, OBSTACLE.interval * OBSTACLE.intervalScale ** (state.level - 1));
  }

  function turkeyBox() {
    return { x: turkey.x, y: turkey.y - turkey.height, width: turkey.width, height: turkey.height };
  }

  /**
   * One fixed step. `control` is { jump, duck }: jump is a one-step press, duck is held.
   * With `harmless` set (the title screen's backdrop) the farm scrolls by but nothing
   * touches the turkey, nothing scores and the farmer keeps his distance.
   */
  function step(dt, control, harmless) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;
    state.level = Math.min(LEVEL.max, 1 + Math.floor(state.distance / LEVEL.metres));
    state.speed = Math.min(RUN.maxSpeed, RUN.baseSpeed + RUN.speedPerLevel * (state.level - 1));
    state.scrollX += state.speed * dt;

    // Turkey physics: jump, duck, fast-fall.
    turkey.ducking = control.duck && turkey.onGround;
    turkey.height = turkey.ducking ? TURKEY.duckHeight : TURKEY.standHeight;
    if (control.jump && turkey.onGround && !turkey.ducking) {
      turkey.vy = -TURKEY.jumpVelocity;
      turkey.onGround = false;
    }
    if (!turkey.onGround) {
      turkey.vy += (control.duck ? TURKEY.fastFall : TURKEY.gravity) * dt;
      turkey.y += turkey.vy * dt;
      if (turkey.y >= FIELD.groundY) {
        turkey.y = FIELD.groundY;
        turkey.vy = 0;
        turkey.onGround = true;
      }
    }
    turkey.runPhase += dt * (turkey.onGround ? state.speed / 46 : 2);
    if (turkey.invulnerable > 0) turkey.invulnerable = Math.max(0, turkey.invulnerable - dt);

    farmer.runPhase += dt * 11;

    if (harmless) return events;

    // Distance and score: a point a metre, plus corn.
    const metres = (state.speed * dt) / RUN.pixelsPerMetre;
    state.distance += metres;
    state.score += metres;
    if (state.distance >= ESCAPE_DISTANCE) {
      state.won = true;
      state.over = true;
      return events | EVENT_WIN;
    }

    // The farmer gains a little ground each level; clean running wins it back early on.
    farmer.gap += (FARMER.gainPerSecond - FARMER.gainDecayPerLevel * (state.level - 1)) * dt;
    farmer.gap = Math.min(100, Math.max(0, farmer.gap));
    if (farmer.gap <= 0) {
      state.over = true;
      return events | EVENT_OVER;
    }

    state.obstacleTimer -= dt;
    if (state.obstacleTimer <= 0) {
      spawnObstacle();
      state.obstacleTimer += obstacleInterval() + random() * OBSTACLE.intervalJitter;
    }
    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnCorn();
      state.cornTimer += CORN.interval + random() * CORN.intervalJitter;
    }

    const box = turkeyBox();
    for (let index = 0; index < obstacles.length; index += 1) {
      const item = obstacles[index];
      if (!item.active) continue;
      item.x -= (state.speed + item.extraSpeed) * dt;
      if (item.x + item.width < -40) {
        item.active = false;
        continue;
      }
      if (!item.passed && item.x + item.width < turkey.x) {
        item.passed = true;
        state.score += 5;
      }
      if (!overlaps(item, box) || turkey.invulnerable > 0) continue;
      item.active = false;
      state.lives -= 1;
      turkey.invulnerable = TURKEY.invulnerable;
      farmer.gap = Math.max(0, farmer.gap - FARMER.hitLoss);
      events |= EVENT_HIT;
      if (state.lives <= 0 || farmer.gap <= 0) {
        state.over = true;
        events |= EVENT_OVER;
        break;
      }
    }
    if (state.over) return events;

    for (let index = 0; index < corns.length; index += 1) {
      const cob = corns[index];
      if (!cob.active) continue;
      cob.x -= state.speed * dt;
      cob.bob += dt * 4;
      if (cob.x + cob.width < -40) {
        cob.active = false;
        continue;
      }
      if (!overlaps(cob, box)) continue;
      cob.active = false;
      state.cornCount += 1;
      state.score += CORN.points;
      farmer.gap = Math.min(100, farmer.gap + FARMER.cornGain);
      events |= EVENT_CORN;
      if (state.cornCount % CORN.perLife === 0 && state.lives < MAX_LIVES) {
        state.lives += 1;
        events |= EVENT_LIFE;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
