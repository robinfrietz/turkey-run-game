// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The farmyard is layered flat shapes scrolling at three speeds (sky and hills,
// barn and trees, fence and ground), the turkey and farmer are drawn from ellipses and
// polygons with running legs, and the HUD and panels are canvas text. Text that holds a
// number is rebuilt only when the number changes, so a frame allocates almost nothing.
import { ESCAPE_DISTANCE, FIELD, FONT, PALETTE } from './config.js';
import { KIND_FORK, KIND_KNIFE, KIND_OVEN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 680, top: 150, line: 36, bottom: 78 };
const HEART_SIZE = 22;
const HEART_GAP = 8;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const distanceLabel = cachedLabel('');
  const levelLabel = cachedLabel('Level ');
  const finalLabel = cachedLabel('Score ');
  const finalDistance = cachedLabel('Distance ');
  const bestLabel = cachedLabel('Best ');
  const cornLabel = cachedLabel('Corn ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.textAlign = align;
    // Subtle drop shadow keeps HUD text readable over the bright sky.
    context.fillStyle = 'rgba(26,18,11,0.45)';
    context.fillText(value, x + 2, y + 2);
    context.fillStyle = color;
    context.fillText(value, x, y);
  }

  function ellipse(x, y, rx, ry, color) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function polygon(points, color) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(points[0][0], points[0][1]);
    for (let index = 1; index < points.length; index += 1) context.lineTo(points[index][0], points[index][1]);
    context.closePath();
    context.fill();
  }

  // ---- scenery ------------------------------------------------------------

  function drawSky() {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Sun with a soft halo.
    ellipse(1120, 96, 62, 62, 'rgba(255, 217, 77, 0.35)');
    ellipse(1120, 96, 44, 44, PALETTE.sun);
  }

  function drawClouds(scrollX) {
    context.fillStyle = PALETTE.cloud;
    const spacing = 420;
    const offset = (scrollX * 0.08) % spacing;
    for (let index = -1; index < 5; index += 1) {
      const x = index * spacing - offset + ((index * 137) % 90);
      const y = 70 + ((index * 53) % 70);
      ellipse(x, y, 52, 20, PALETTE.cloud);
      ellipse(x + 34, y + 6, 38, 16, PALETTE.cloud);
      ellipse(x - 36, y + 8, 34, 14, PALETTE.cloud);
    }
  }

  function drawHills(scrollX) {
    const spacing = 640;
    const offset = (scrollX * 0.25) % spacing;
    for (let index = -1; index < 4; index += 1) {
      const x = index * spacing - offset;
      ellipse(x + 200, FIELD.groundY + 30, 340, 150, PALETTE.hillFar);
    }
    const offset2 = (scrollX * 0.45) % spacing;
    for (let index = -1; index < 4; index += 1) {
      const x = index * spacing - offset2 + 300;
      ellipse(x + 160, FIELD.groundY + 40, 280, 110, PALETTE.hill);
    }
  }

  function drawBarn(x, baseY) {
    context.fillStyle = PALETTE.barn;
    context.fillRect(x, baseY - 150, 190, 150);
    polygon([[x - 14, baseY - 150], [x + 95, baseY - 215], [x + 204, baseY - 150]], PALETTE.barnRoof);
    context.fillStyle = PALETTE.barnDoor;
    context.fillRect(x + 62, baseY - 96, 66, 96);
    context.strokeStyle = PALETTE.text;
    context.lineWidth = 4;
    context.strokeRect(x + 62, baseY - 96, 66, 96);
    context.beginPath();
    context.moveTo(x + 62, baseY - 96);
    context.lineTo(x + 128, baseY);
    context.moveTo(x + 128, baseY - 96);
    context.lineTo(x + 62, baseY);
    context.stroke();
    context.fillStyle = PALETTE.text;
    context.fillRect(x + 78, baseY - 140, 34, 28);
    // Silo beside the barn.
    context.fillStyle = PALETTE.silo;
    context.fillRect(x + 205, baseY - 190, 46, 190);
    ellipse(x + 228, baseY - 190, 23, 12, PALETTE.silo);
    context.fillStyle = 'rgba(0,0,0,0.12)';
    context.fillRect(x + 205, baseY - 150, 46, 6);
    context.fillRect(x + 205, baseY - 100, 46, 6);
    context.fillRect(x + 205, baseY - 50, 46, 6);
  }

  function drawTree(x, baseY, scale) {
    context.fillStyle = PALETTE.treeTrunk;
    context.fillRect(x - 7 * scale, baseY - 70 * scale, 14 * scale, 70 * scale);
    ellipse(x, baseY - 110 * scale, 52 * scale, 46 * scale, PALETTE.treeLeafDark);
    ellipse(x - 30 * scale, baseY - 88 * scale, 36 * scale, 32 * scale, PALETTE.treeLeaf);
    ellipse(x + 32 * scale, baseY - 90 * scale, 38 * scale, 34 * scale, PALETTE.treeLeaf);
    ellipse(x, baseY - 132 * scale, 34 * scale, 30 * scale, PALETTE.treeLeaf);
  }

  function drawMidground(scrollX) {
    const spacing = 980;
    const offset = (scrollX * 0.6) % spacing;
    for (let index = -1; index < 3; index += 1) {
      const x = index * spacing - offset;
      drawBarn(x + 120, FIELD.groundY);
      drawTree(x + 560, FIELD.groundY, 1);
      drawTree(x + 700, FIELD.groundY, 0.75);
      drawTree(x + 860, FIELD.groundY, 1.15);
    }
  }

  function drawFence(scrollX) {
    const spacing = 92;
    const offset = scrollX % spacing;
    const topY = FIELD.groundY - 52;
    context.fillStyle = PALETTE.fenceDark;
    context.fillRect(0, topY + 10, FIELD.width, 8);
    context.fillRect(0, topY + 32, FIELD.width, 8);
    context.fillStyle = PALETTE.fence;
    for (let x = -offset; x < FIELD.width + spacing; x += spacing) {
      context.fillRect(x, topY, 12, 54);
      polygon([[x, topY], [x + 6, topY - 8], [x + 12, topY]], PALETTE.fence);
    }
  }

  function drawGround(scrollX) {
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, FIELD.groundY, FIELD.width, 14);
    const spacing = 130;
    const offset = scrollX % spacing;
    context.fillStyle = PALETTE.groundDark;
    for (let x = -offset; x < FIELD.width + spacing; x += spacing) {
      ellipse(x + 40, FIELD.groundY + 52, 26, 7, PALETTE.groundDark);
      ellipse(x + 95, FIELD.groundY + 88, 18, 5, PALETTE.groundDark);
    }
    // Grass tufts whipping past at full speed.
    context.strokeStyle = PALETTE.grass;
    context.lineWidth = 3;
    const tuftSpacing = 64;
    const tuftOffset = scrollX % tuftSpacing;
    context.beginPath();
    for (let x = -tuftOffset; x < FIELD.width + tuftSpacing; x += tuftSpacing) {
      context.moveTo(x, FIELD.groundY + 4);
      context.lineTo(x - 5, FIELD.groundY - 10);
      context.moveTo(x + 5, FIELD.groundY + 4);
      context.lineTo(x + 3, FIELD.groundY - 12);
      context.moveTo(x + 10, FIELD.groundY + 4);
      context.lineTo(x + 14, FIELD.groundY - 9);
    }
    context.stroke();
    // Deterministic flowers and pebbles: positions derive from the scroll tile index,
    // never Math.random, so screenshot scenes stay reproducible.
    const flowerSpacing = 210;
    const flowerOffset = scrollX % flowerSpacing;
    const firstTile = Math.floor(scrollX / flowerSpacing);
    for (let index = -1; index < 8; index += 1) {
      const tile = firstTile + index;
      const x = index * flowerSpacing - flowerOffset + ((tile * 73) % 90);
      const petal = tile % 3 === 0 ? '#e5534b' : tile % 3 === 1 ? '#ffffff' : '#f2a93b';
      ellipse(x, FIELD.groundY + 9, 4, 4, petal);
      ellipse(x + 5, FIELD.groundY + 7, 3, 3, petal);
      ellipse(x + 2, FIELD.groundY + 8, 2, 2, PALETTE.corn);
      ellipse(x + 70, FIELD.groundY + 34, 7, 3.5, 'rgba(26,18,11,0.22)');
      ellipse(x + 120, FIELD.groundY + 66, 5, 3, 'rgba(26,18,11,0.18)');
    }
  }

  function drawBirds(scrollX, elapsed) {
    // Two distant birds crossing the sky on a slow parallax loop, wings flapping.
    context.strokeStyle = 'rgba(26,18,11,0.55)';
    context.lineWidth = 2.5;
    context.lineCap = 'round';
    for (let index = 0; index < 3; index += 1) {
      const cycle = ((scrollX * 0.12 + index * 520 + elapsed * 12) % 1600) - 160;
      const x = FIELD.width - cycle;
      const y = 120 + index * 34 + Math.sin(elapsed * 0.9 + index * 2) * 6;
      const flap = Math.sin(elapsed * 7 + index * 1.7) * 5;
      context.beginPath();
      context.moveTo(x - 11, y + flap);
      context.quadraticCurveTo(x - 4, y - 3, x, y);
      context.quadraticCurveTo(x + 4, y - 3, x + 11, y + flap);
      context.stroke();
    }
  }

  // ---- characters ---------------------------------------------------------

  function drawLegs(cx, feetY, phase, color, stride) {
    context.strokeStyle = color;
    context.lineWidth = 5;
    context.lineCap = 'round';
    const swing = Math.sin(phase) * stride;
    context.beginPath();
    context.moveTo(cx - 6, feetY - 16);
    context.lineTo(cx - 6 + swing, feetY);
    context.moveTo(cx + 8, feetY - 16);
    context.lineTo(cx + 8 - swing, feetY);
    context.stroke();
  }

  function drawDust(x, groundY, phase, scale) {
    // Deterministic run dust: three puffs cycling behind the feet, driven only by
    // runPhase so ?shot= frames stay identical for a given seed.
    for (let index = 0; index < 3; index += 1) {
      const cycle = ((phase * 0.9 + index * 2.1) % 6.28) / 6.28;
      const puffX = x - 18 - cycle * 34 * scale;
      const puffY = groundY - 4 - cycle * 10;
      const radius = (4 + cycle * 9) * scale;
      const alpha = 0.34 * (1 - cycle);
      ellipse(puffX, puffY, radius, radius * 0.62, `rgba(214, 178, 120, ${alpha.toFixed(3)})`);
    }
  }

  function drawTurkey(turkey, caught) {
    const feetY = turkey.y;
    const duck = turkey.ducking;
    // Running bob + airborne stretch keep the bird alive without touching physics.
    const bob = turkey.onGround && !duck ? Math.sin(turkey.runPhase * 2) * 2.2 : 0;
    const bodyY = feetY - (duck ? 22 : 34) + bob;
    const cx = turkey.x + turkey.width / 2;
    if (turkey.onGround && !caught) drawDust(cx, feetY, turkey.runPhase, 1);
    // Tail fan: four feathers fanned behind the body (to the left), swaying as it runs.
    const fanBaseX = cx - 16;
    const fanBaseY = bodyY + 4;
    const sway = Math.sin(turkey.runPhase) * 0.07;
    for (let index = 0; index < 4; index += 1) {
      const angle = -2.35 + index * 0.42 + sway;
      const length = 52 - Math.abs(index - 1.5) * 6;
      const tipX = fanBaseX + Math.cos(angle) * length;
      const tipY = fanBaseY + Math.sin(angle) * length;
      polygon(
        [[fanBaseX, fanBaseY], [tipX - 7, tipY + 5], [tipX, tipY - 8], [tipX + 8, tipY + 4]],
        PALETTE.tail[index],
      );
    }
    if (turkey.onGround && !caught) drawLegs(cx, feetY, turkey.runPhase, PALETTE.leg, 11);
    else {
      context.strokeStyle = PALETTE.leg;
      context.lineWidth = 5;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(cx - 6, feetY - 14);
      context.lineTo(cx - 10, feetY - 4);
      context.moveTo(cx + 8, feetY - 14);
      context.lineTo(cx + 12, feetY - 5);
      context.stroke();
    }
    // Body and flapping wing: on the ground it pumps with the stride, in the air it
    // beats hard (fast phase) so a jump reads as a desperate flutter.
    ellipse(cx, bodyY, 30, duck ? 17 : 21, PALETTE.turkeyBody);
    const flapSpeed = turkey.onGround ? 1 : 2.6;
    const flap = Math.sin(turkey.runPhase * flapSpeed * 2) * (duck ? 2 : 6);
    context.save();
    context.translate(cx - 2, bodyY + 2);
    context.rotate(flap * 0.035);
    context.fillStyle = PALETTE.turkeyWing;
    context.beginPath();
    context.ellipse(0, flap * 0.35, 19, duck ? 10 : 12, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(26,18,11,0.35)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-12, flap * 0.35 - 2);
    context.lineTo(10, flap * 0.35 + 2);
    context.moveTo(-10, flap * 0.35 + 3);
    context.lineTo(12, flap * 0.35 + 6);
    context.stroke();
    context.restore();
    // Head on a short neck, beak forward, wattle below. The head bobs against the
    // body bob, and the wattle swings, so the run never looks frozen.
    const headX = cx + 26;
    const headY = bodyY - (duck ? 12 : 24) - bob * 0.6;
    context.strokeStyle = PALETTE.head;
    context.lineWidth = 9;
    context.beginPath();
    context.moveTo(cx + 16, bodyY - 6);
    context.lineTo(headX, headY + 6);
    context.stroke();
    ellipse(headX, headY, 11, 10, PALETTE.head);
    polygon([[headX + 8, headY - 2], [headX + 20, headY + 1], [headX + 8, headY + 4]], PALETTE.beak);
    const wattleSwing = Math.sin(turkey.runPhase * 2) * 2;
    ellipse(headX + 5 + wattleSwing, headY + 9, 4, 7, PALETTE.wattle);
    ellipse(headX + 3, headY - 2, 2.4, 2.4, '#1a120b');
    if (caught) {
      // A dizzy spiral eye reads as "caught" at screenshot size.
      context.strokeStyle = '#1a120b';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(headX + 3, headY - 2, 4, 0, Math.PI * 1.6);
      context.stroke();
    }
  }

  function drawFarmer(farmer, turkey, caught) {
    // Gap 100 parks him off-screen left; gap 0 puts his hands on the turkey.
    const x = caught ? turkey.x - 78 : -40 + (100 - farmer.gap) * 3.5;
    const feetY = FIELD.groundY;
    const farmerBob = caught ? 0 : Math.abs(Math.sin(farmer.runPhase)) * 3;
    const hipY = feetY - 52 - farmerBob;
    const shoulderY = feetY - 104 - farmerBob;
    const cx = x + 30;
    if (!caught) drawDust(cx, feetY, farmer.runPhase, 1.25);
    if (!caught) drawLegs(cx, feetY, farmer.runPhase, PALETTE.farmerOveralls, 15);
    else {
      context.strokeStyle = PALETTE.farmerOveralls;
      context.lineWidth = 6;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(cx - 6, hipY);
      context.lineTo(cx - 12, feetY);
      context.moveTo(cx + 8, hipY);
      context.lineTo(cx + 14, feetY);
      context.stroke();
    }
    // Overalls and plaid shirt.
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(cx - 16, hipY - 8, 34, 22);
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(cx - 18, shoulderY, 38, 46);
    context.fillStyle = PALETTE.farmerShirtAlt;
    context.fillRect(cx - 18, shoulderY + 12, 38, 6);
    context.fillRect(cx - 18, shoulderY + 28, 38, 6);
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(cx - 12, shoulderY + 6, 8, 40);
    context.fillRect(cx + 8, shoulderY + 6, 8, 40);
    // Arms: reaching forward, pitchfork in the front hand.
    context.strokeStyle = PALETTE.farmerShirt;
    context.lineWidth = 9;
    context.lineCap = 'round';
    const reach = caught ? 44 : 30 + Math.sin(farmer.runPhase) * 6;
    context.beginPath();
    context.moveTo(cx + 12, shoulderY + 10);
    context.lineTo(cx + reach, shoulderY + 26);
    context.moveTo(cx - 14, shoulderY + 10);
    context.lineTo(cx - 22, shoulderY + 34);
    context.stroke();
    context.strokeStyle = PALETTE.treeTrunk;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(cx + reach - 16, shoulderY + 44);
    context.lineTo(cx + reach + 30, shoulderY + 2);
    context.stroke();
    context.strokeStyle = PALETTE.forkMetal;
    context.lineWidth = 3;
    context.beginPath();
    for (let prong = -1; prong <= 1; prong += 1) {
      context.moveTo(cx + reach + 30, shoulderY + 2);
      context.lineTo(cx + reach + 44, shoulderY - 6 + prong * 7);
    }
    context.stroke();
    // Head and straw hat (hat tips with each stride; sweat flies when he is close).
    ellipse(cx + 2, shoulderY - 16, 14, 15, PALETTE.farmerSkin);
    const hatTilt = caught ? 0 : Math.sin(farmer.runPhase) * 0.06;
    context.save();
    context.translate(cx + 2, shoulderY - 28);
    context.rotate(hatTilt);
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(0, 0, 26, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(-14, -12, 28, 13);
    context.restore();
    ellipse(cx + 8, shoulderY - 18, 2.2, 2.2, '#1a120b');
    if (!caught && farmer.gap <= 30) {
      const sweat = (farmer.runPhase * 2) % 6.28;
      ellipse(cx + 18 + Math.sin(sweat) * 4, shoulderY - 22 - Math.abs(Math.cos(sweat)) * 6, 3, 4, 'rgba(126,200,227,0.85)');
      ellipse(cx - 10 - Math.cos(sweat) * 3, shoulderY - 18 - Math.abs(Math.sin(sweat)) * 5, 2.4, 3.2, 'rgba(126,200,227,0.7)');
    }
    // Boots.
    context.fillStyle = PALETTE.farmerBoots;
    const swing = caught ? 0 : Math.sin(farmer.runPhase) * 15;
    context.fillRect(cx - 14 + swing, feetY - 6, 16, 6);
    context.fillRect(cx + 2 - swing, feetY - 6, 16, 6);
  }

  // ---- things to dodge and gather -----------------------------------------

  function drawOven(item, elapsed) {
    const { x, y, width, height } = item;
    context.fillStyle = PALETTE.ovenBody;
    context.fillRect(x, y, width, height);
    context.fillStyle = '#2c2f36';
    context.fillRect(x - 4, y - 8, width + 8, 10);
    // Chimney with smoke puffs.
    context.fillStyle = PALETTE.ovenBody;
    context.fillRect(x + width - 22, y - 30, 14, 24);
    const puff = (elapsed * 14) % 26;
    ellipse(x + width - 15, y - 38 - puff, 6 + puff * 0.3, 5 + puff * 0.25, 'rgba(255,255,255,0.55)');
    // Fire door: glow and flickering flames.
    context.fillStyle = PALETTE.ovenDoor;
    context.fillRect(x + 12, y + 20, width - 24, height - 30);
    const flicker = Math.sin(elapsed * 17 + x) * 4;
    ellipse(x + width / 2, y + height - 18, 20, 11 + flicker * 0.4, PALETTE.ovenFire);
    ellipse(x + width / 2 - 10, y + height - 20, 8, 13 + flicker, PALETTE.ovenFireHot);
    ellipse(x + width / 2 + 9, y + height - 19, 7, 10 - flicker, PALETTE.ovenFireHot);
    // Hob rings on top.
    context.strokeStyle = '#15171c';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(x + 22, y - 3, 8, 0, Math.PI * 2);
    context.arc(x + 48, y - 3, 6, 0, Math.PI * 2);
    context.stroke();
  }

  function drawKnife(item) {
    const { x, y, width, height } = item;
    const midY = y + height / 2;
    // Motion lines trailing the throw.
    context.strokeStyle = 'rgba(255,255,255,0.6)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x + width + 6, midY - 5);
    context.lineTo(x + width + 30, midY - 5);
    context.moveTo(x + width + 10, midY + 4);
    context.lineTo(x + width + 38, midY + 4);
    context.stroke();
    // Blade pointing left (the way it flies), handle behind.
    polygon([[x, midY], [x + width * 0.62, y], [x + width * 0.62, y + height]], PALETTE.knifeBlade);
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(x + width * 0.62, midY - 4, width * 0.38, 8);
  }

  function drawFork(item) {
    const { x, y, width, height } = item;
    const baleY = y + 34;
    const baleH = height - 34;
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.ellipse(x + width / 2, baleY + baleH / 2, width / 2, baleH / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.hayDark;
    context.lineWidth = 3;
    context.beginPath();
    context.ellipse(x + width / 2, baleY + baleH / 2, width / 3.2, baleH / 3.2, 0, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(x + 6, baleY + baleH * 0.35);
    context.lineTo(x + width - 6, baleY + baleH * 0.35);
    context.moveTo(x + 6, baleY + baleH * 0.65);
    context.lineTo(x + width - 6, baleY + baleH * 0.65);
    context.stroke();
    // Pitchfork stuck in the bale, prongs up.
    const forkX = x + width / 2;
    context.strokeStyle = PALETTE.treeTrunk;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(forkX, baleY + 16);
    context.lineTo(forkX + 8, y + 16);
    context.stroke();
    context.strokeStyle = PALETTE.forkMetal;
    context.lineWidth = 3;
    context.beginPath();
    for (let prong = -1; prong <= 1; prong += 1) {
      context.moveTo(forkX + 8, y + 16);
      context.lineTo(forkX + 8 + prong * 7, y);
    }
    context.stroke();
  }

  function drawCorn(cob) {
    const cx = cob.x + cob.width / 2;
    const cy = cob.y + cob.height / 2 + Math.sin(cob.bob) * 3;
    // Soft pulsing halo so corn pops against the dirt at speed.
    const pulse = 0.16 + Math.sin(cob.bob * 1.6) * 0.06;
    ellipse(cx, cy, 17, 20, `rgba(242, 201, 76, ${pulse.toFixed(3)})`);
    ellipse(cx, cy, 8, 13, PALETTE.corn);
    context.fillStyle = PALETTE.cornDark;
    context.fillRect(cx - 8, cy - 4, 16, 2);
    context.fillRect(cx - 8, cy + 3, 16, 2);
    polygon([[cx - 8, cy + 6], [cx - 16, cy + 16], [cx - 2, cy + 13]], PALETTE.cornLeaf);
    polygon([[cx + 8, cy + 6], [cx + 16, cy + 16], [cx + 2, cy + 13]], PALETTE.cornLeaf);
  }

  function drawHeart(x, y, size, filled) {
    context.fillStyle = filled ? PALETTE.danger : 'rgba(26,18,11,0.35)';
    context.beginPath();
    context.moveTo(x + size / 2, y + size * 0.95);
    context.bezierCurveTo(x - size * 0.1, y + size * 0.55, x + size * 0.05, y, x + size * 0.32, y);
    context.bezierCurveTo(x + size * 0.45, y, x + size / 2, y + size * 0.18, x + size / 2, y + size * 0.3);
    context.bezierCurveTo(x + size / 2, y + size * 0.18, x + size * 0.55, y, x + size * 0.68, y);
    context.bezierCurveTo(x + size * 0.95, y, x + size * 1.1, y + size * 0.55, x + size / 2, y + size * 0.95);
    context.fill();
  }

  // ---- HUD and panels ------------------------------------------------------

  function drawHud(state) {
    context.textBaseline = 'top';
    // Top-left: score and distance. Top-centre: level. Top-right: lives.
    text(scoreLabel(Math.floor(state.score)), 24, 16, 27, PALETTE.text, 'left');
    text(distanceLabel(`${Math.floor(state.distance)} m / ${ESCAPE_DISTANCE} m`), 24, 48, 21, PALETTE.muted, 'left');
    text(levelLabel(state.level), FIELD.width / 2, 16, 27, PALETTE.text, 'center');
    text(cornLabel(state.cornCount), FIELD.width / 2, 48, 19, PALETTE.corn, 'center');
    const lives = Math.max(state.lives, 0);
    const firstHeart = FIELD.width - 24 - 5 * (HEART_SIZE + HEART_GAP) + HEART_GAP;
    for (let life = 0; life < 5; life += 1) {
      drawHeart(firstHeart + life * (HEART_SIZE + HEART_GAP), 18, HEART_SIZE, life < lives);
    }
    // Escape progress: a thin bar under the top row, with a turkey marker chasing
    // a finish flag so the 1000 m goal reads at a glance.
    const progress = Math.min(1, state.distance / ESCAPE_DISTANCE);
    context.fillStyle = 'rgba(26,18,11,0.45)';
    context.fillRect(24, 82, FIELD.width - 48, 8);
    context.fillStyle = PALETTE.safe;
    context.fillRect(24, 82, (FIELD.width - 48) * progress, 8);
    context.strokeStyle = 'rgba(255,247,230,0.5)';
    context.lineWidth = 1;
    context.strokeRect(24, 82, FIELD.width - 48, 8);
    const markerX = 24 + (FIELD.width - 48) * progress;
    ellipse(markerX, 86, 7, 7, PALETTE.turkeyBody);
    ellipse(markerX + 5, 82, 3.5, 3.5, PALETTE.head);
    const flagX = FIELD.width - 24;
    context.strokeStyle = PALETTE.text;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(flagX, 76);
    context.lineTo(flagX, 94);
    context.stroke();
    polygon([[flagX, 76], [flagX + 11, 80], [flagX, 84]], PALETTE.safe);
    // Farmer danger meter: how close his hands are.
    const meterW = 380;
    const meterX = (FIELD.width - meterW) / 2;
    const meterY = 104;
    text('FARMER', meterX - 10, meterY - 2, 17, PALETTE.text, 'right');
    text('TURKEY', meterX + meterW + 10, meterY - 2, 17, PALETTE.text, 'left');
    context.fillStyle = 'rgba(26,18,11,0.55)';
    context.fillRect(meterX, meterY, meterW, 16);
    const closeness = 1 - state.farmer.gap / 100;
    context.fillStyle = state.farmer.gap > 45 ? PALETTE.safe : state.farmer.gap > 22 ? PALETTE.warn : PALETTE.danger;
    context.fillRect(meterX, meterY, meterW * closeness, 16);
    context.strokeStyle = PALETTE.text;
    context.lineWidth = 2;
    context.strokeRect(meterX, meterY, meterW, 16);
    if (state.farmer.gap <= 22) {
      // Pulse the warning with elapsed time (deterministic in shot scenes).
      const pulse = 0.65 + Math.sin(state.elapsed * 9) * 0.35;
      context.globalAlpha = pulse;
      text('HE IS CLOSE!', FIELD.width / 2, meterY + 22, 19, PALETTE.danger, 'center');
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt, titleColor) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    // Soft shadow + rounded panel so title/game-over cards lift off the farm.
    context.fillStyle = 'rgba(26,18,11,0.35)';
    context.beginPath();
    context.roundRect(x + 6, y + 8, PANEL.width, height, 16);
    context.fill();
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, PANEL.width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(x, y, PANEL.width, height, 16);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 47, titleColor, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 42, 24, PALETTE.corn, 'center');
  }

  const TITLE_LINES = [
    'Thanksgiving is coming. You are the main course.',
    'Outrun the farmer: jump the ovens and pitchforks,',
    'duck the thrown carving knives, gather corn.',
    'Reach 1000 m to escape the farm forever!',
    'Jump: Space / ↑ / click    Duck: ↓    Pause: P',
    '',
  ];
  const PAUSED_LINES = ['The farmer catches his breath.'];
  const OVER_LINES = ['', '', ''];
  const WIN_LINES = ['', '', ''];

  /** Paint one frame: the farm, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    drawSky();
    drawClouds(state.scrollX);
    drawBirds(state.scrollX, state.elapsed);
    drawHills(state.scrollX);
    drawMidground(state.scrollX);
    drawFence(state.scrollX);
    drawGround(state.scrollX);

    for (let index = 0; index < state.corns.length; index += 1) {
      if (state.corns[index].active) drawCorn(state.corns[index]);
    }
    for (let index = 0; index < state.obstacles.length; index += 1) {
      const item = state.obstacles[index];
      if (!item.active) continue;
      if (item.kind === KIND_OVEN) drawOven(item, state.elapsed);
      else if (item.kind === KIND_KNIFE) drawKnife(item);
      else if (item.kind === KIND_FORK) drawFork(item);
    }

    const caught = screen === SCREEN_OVER && !state.won;
    drawFarmer(state.farmer, state.turkey, caught);
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    const turkey = state.turkey;
    if (turkey.invulnerable === 0 || Math.floor(turkey.invulnerable * 10) % 2 === 1 || caught) {
      drawTurkey(turkey, caught);
    }

    if (screen === SCREEN_TITLE) {
      TITLE_LINES[5] = bestLabel(best);
      drawPanel('Turkey Run: Great Escape', TITLE_LINES, 'Press Space or click to run!', PALETTE.corn);
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume', PALETTE.text);
    } else if (screen === SCREEN_OVER) {
      if (state.won) {
        WIN_LINES[0] = 'You outran the farmer and left the farm behind!';
        WIN_LINES[1] = finalLabel(Math.floor(state.score));
        WIN_LINES[2] = bestLabel(best);
        drawPanel('Escaped!', WIN_LINES, 'Press Space or click to run again', PALETTE.safe);
      } else {
        OVER_LINES[0] = 'The farmer caught you. Dinner is served...';
        OVER_LINES[1] = `${finalLabel(Math.floor(state.score))}    ${finalDistance(Math.floor(state.distance))} m`;
        OVER_LINES[2] = bestLabel(best);
        drawPanel('Caught!', OVER_LINES, 'Press Space or click to run again', PALETTE.danger);
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
