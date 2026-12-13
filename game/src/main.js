import { FIELD, PALETTE, STEP, clamp } from './config.js';
import { hashStringToSeed } from './random.js';
import { WATERS } from './waters.js';
import { BAITS, applyPurchase, craftLure, equipBait, equippedGear } from './gear.js';
import { bestCatch } from './journal.js';
import { SPECIES } from './species.js';
import { formatCoins } from './economy.js';
import { CATCH_CARD_DELAY, fishingStep, releaseCast, resetFishing, scheduleBite, setDrag, startCharge, strike, surgeStatus } from './fishing.js';
import { advanceVoyage, createVoyage, currentWater, landCatch, settleQuests } from './voyage.js';
import { burstParticles, fishLeap, hookPosition, updateParticles } from './animation.js';
import { loadGame, saveGame } from './storage.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';
import { caption, ellipse, glow, inside } from './canvas.js';
import { drawSkyAndSea } from './render-sea.js';
import { drawBoatAndKeeper, drawBobberAndRipples, drawCastGuide, drawRodAndLine, drawSplashParticles } from './render-boat.js';
import { drawFish, drawLeapingFish, fishMouth } from './render-fish.js';
import { drawCatchLog, drawHud, drawNavigation, drawPromptBanner, drawSpeciesPlate, drawStaminaAndDistance, drawTensionGauge, NAV_BUTTONS } from './render-hud.js';
import {
  chartNode, drawCatchCard, drawHelpOverlay, drawJournalScreen, drawMapAndShopScreen, drawSidebar,
  drawTitleScreen, JOURNAL_GRID, QUEST_BUTTON, SHOP_ROWS, SHOP_TABS, SHOP_TAB_STRIP, shopItems,
} from './render-screens.js';

function drawStrikingFish(ctx, fish, hook, clock) {
  const size = 165;
  const angle = .13 + Math.sin(clock * 4.1) * .05;
  const offset = fishMouth(fish, 0, 0, size, angle);
  const x = hook.x - offset.x;
  const y = hook.y - offset.y + 17;
  const surface = hook.y - 7;
  const reach = size * .58;

  ctx.save();
  ctx.globalAlpha = .28;
  drawFish(ctx, fish, x, y, size, angle, false, clock);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x - reach, surface - size, reach * 2, size, 0);
  ctx.clip();
  drawFish(ctx, fish, x, y, size, angle, false, clock);
  ctx.restore();

  ellipse(ctx, x + 9, surface + 1, 88, 11, '#9fdfef82', true, 1.5);
  ctx.beginPath();
  ctx.ellipse(x + 12, surface + 1, 69, 7, 0, .12, Math.PI * .90);
  ctx.strokeStyle = '#d7fcffd6';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawFishingScene(ctx, game, sidebar = false) {
  const { fishing, clock } = game;
  drawSkyAndSea(ctx, game);
  if (!sidebar || ['casting', 'waiting', 'bite'].includes(fishing.phase)) drawCastGuide(ctx, game);
  drawBoatAndKeeper(ctx, game);
  let endpoint = hookPosition(game);
  const leap = fishLeap(game);
  if (leap && fishing.fish) {
    drawLeapingFish(ctx, fishing.fish, leap, clock);
    endpoint = fishMouth(fishing.fish, leap.x, leap.y, leap.size, leap.angle);
  } else if (fishing.fish && fishing.phase === 'bite') {
    drawStrikingFish(ctx, fishing.fish, endpoint, clock);
  } else if (fishing.fish && fishing.phase === 'reeling') {
    const size = 126;
    const angle = .22 + Math.sin(clock * 4.1) * .11;
    const offset = fishMouth(fishing.fish, 0, 0, size, angle);
    const x = endpoint.x - offset.x;
    const y = endpoint.y - offset.y;
    ctx.save();
    ctx.globalAlpha = .94;
    drawFish(ctx, fishing.fish, x, y, size, angle, false, clock);
    if (surgeStatus(fishing) === 'warning') {
      ctx.globalAlpha = .52 + Math.sin(clock * 24) * .38;
      glow(ctx, x - 31, y, 37, '#ffcaa9a6');
    }
    ctx.restore();
    ellipse(ctx, x + 12, endpoint.y + 6, size * .63, 12, '#8de0f67e', true, 1.6);
  }
  drawRodAndLine(ctx, game, endpoint);
  drawBobberAndRipples(ctx, game);
  drawSplashParticles(ctx, game);
  for (const label of game.floats) {
    ctx.globalAlpha = clamp(1.5 - label.age, 0, 1);
    caption(ctx, label.text, label.x, label.y - label.age * 64, { size: 27, color: PALETTE.gold, align: 'center' });
  }
  ctx.globalAlpha = 1;
}

export function paintGame(ctx, game) {
  ctx.save();
  if (game.shake > 0) ctx.translate(Math.sin(game.clock * 224) * game.shake, Math.cos(game.clock * 165) * game.shake * .55);
  drawFishingScene(ctx, game);
  ctx.restore();
  if (game.screen === 'journal' || game.screen === 'map') {
    if (game.screen === 'journal') drawJournalScreen(ctx, game);
    else drawMapAndShopScreen(ctx, game);
    drawSidebar(ctx, game, drawFishingScene);
    drawCatchLog(ctx, game, 977, 443, 275, true);
  } else {
    drawCatchLog(ctx, game);
    if (game.screen === 'title') drawTitleScreen(ctx);
    if (game.screen === 'play' || game.screen === 'help') {
      const { phase } = game.fishing;
      if (phase === 'reeling') {
        drawSpeciesPlate(ctx, game);
        drawTensionGauge(ctx, game);
        drawStaminaAndDistance(ctx, game);
      }
      if (phase === 'caught') drawCatchCard(ctx, game);
      drawPromptBanner(ctx, game);
    }
    if (game.screen === 'help') {
      drawHelpOverlay(ctx);
      drawCatchLog(ctx, game);
    }
  }
  drawHud(ctx, game);
  drawNavigation(ctx, game);
}

function launch(canvas, status, game) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (game.shot) {
    paintGame(ctx, game);
    requestAnimationFrame(() => {
      paintGame(ctx, game);
      window.__shotReady = true;
      status.textContent = `${game.shot} scene ready`;
    });
    return;
  }

  const audio = createAudio();
  audio.setMuted(game.muted);
  audio.setAmbient(game.ambient);
  const input = createInput(canvas, audio.ready);
  const fishing = game.fishing;
  let chargeOwner = null;
  let castGear = null;
  const reelInputs = new Set();
  let accumulator = 0;
  let lastTime = null;
  const announce = text => { status.textContent = text; };

  function notice(text) {
    game.notice = text;
    game.noticeUntil = game.clock + 3.2;
    announce(text);
  }

  function changeScreen(screen) {
    if (screen === 'mute') {
      game.muted = !game.muted;
      audio.setMuted(game.muted);
      saveGame(game);
      notice(game.muted ? 'Sound muted' : 'Sound on');
      return;
    }
    if (fishing.phase === 'charging') resetFishing(fishing);
    chargeOwner = null;
    reelInputs.clear();
    if (screen === 'help' && game.screen !== 'help') game.returnScreen = game.screen;
    const close = game.screen === screen && screen !== 'play';
    game.screen = close ? (screen === 'help' ? game.returnScreen : 'play') : screen;
    announce({ play: 'Fishing', journal: 'Lantern Journal', map: 'Archipelago Chart and Lantern Shop', help: 'Keeper’s Guide', title: 'The Ninth Lantern Sea' }[game.screen]);
  }

  function chooseWater(index) {
    const water = WATERS[index];
    game.mapSelected = index;
    const owned = game.unlocked.includes(water.id);
    if (game.water !== water.id && ['casting', 'waiting', 'bite', 'reeling'].includes(fishing.phase)) {
      notice('Finish the current cast before sailing');
      return;
    }
    if (!owned && game.coins < water.unlockCoins) {
      notice(`Need ${formatCoins(water.unlockCoins - game.coins)} more to unlock ${water.name}`);
      return;
    }
    if (!owned) {
      game.coins -= water.unlockCoins;
      game.unlocked.push(water.id);
      settleQuests(game);
      audio.event('purchase');
    }
    game.water = water.id;
    saveGame(game);
    notice(`Moored at ${water.name}`);
  }

  function buySelected() {
    const item = shopItems(game)[game.shopRow];
    if (!item) return;
    const next = game.shopTab === 'craft' ? craftLure(game, item) : applyPurchase(game, item);
    if (next === game) {
      notice(game.shopTab === 'craft' ? 'More materials needed' : `Need ${formatCoins(item.price - game.coins)} more`);
      return;
    }
    Object.assign(game, next);
    audio.event('purchase');
    saveGame(game);
    notice(game.shopTab === 'craft' ? `Crafted and equipped ${item.name}` : `Equipped ${item.name}`);
  }

  function cycleBait() {
    const available = BAITS.filter(bait => bait.id === BAITS[0].id || game.baitStock[bait.id] > 0);
    const selected = available.findIndex(bait => bait.id === game.gear.bait);
    const bait = available[(selected + 1) % available.length];
    Object.assign(game, equipBait(game, bait.id));
    saveGame(game);
    notice(`Bait equipped · ${bait.name}`);
  }

  function selectJournalCell(index) {
    const species = SPECIES[index];
    game.journalSelected = species.id;
    announce(game.journal.entries[species.id] ? `${species.name}. ${species.blurb}` : 'Undiscovered species');
  }

  function pointMenu(action) {
    const { x, y } = action;
    const nav = NAV_BUTTONS.find(button => inside(x, y, button));
    if (nav) {
      changeScreen(nav.value);
      return true;
    }
    if (game.screen === 'journal') {
      const column = Math.floor((x - JOURNAL_GRID.x) / JOURNAL_GRID.w);
      const row = Math.floor((y - JOURNAL_GRID.y) / JOURNAL_GRID.h);
      const index = row * JOURNAL_GRID.columns + column;
      if (column >= 0 && column < JOURNAL_GRID.columns && row >= 0 && index < SPECIES.length) {
        selectJournalCell(index);
      }
      return true;
    }
    if (game.screen === 'map') {
      const node = WATERS.findIndex(water => {
        const marker = chartNode(water);
        return inside(x, y, marker.label) || Math.hypot(x - marker.x, y - marker.y) <= 12;
      });
      if (node >= 0) chooseWater(node);
      if (inside(x, y, QUEST_BUTTON)) game.questIndex += 3;
      const tab = Math.floor((x - SHOP_TAB_STRIP.x) / SHOP_TAB_STRIP.w);
      if (tab >= 0 && tab < SHOP_TABS.length && y >= SHOP_TAB_STRIP.y && y < SHOP_TAB_STRIP.y + SHOP_TAB_STRIP.h) {
        game.shopTab = SHOP_TABS[tab];
        game.shopRow = 0;
      }
      const row = Math.floor((y - SHOP_ROWS.y) / SHOP_ROWS.h);
      if (row >= 0 && row < shopItems(game).length && x >= SHOP_ROWS.x && x <= SHOP_ROWS.x + SHOP_ROWS.w) {
        game.shopRow = row;
        buySelected();
      }
      return true;
    }
    return false;
  }

  function journalKey(code) {
    const columns = JOURNAL_GRID.columns;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[code];
    if (step === undefined) return;
    const selected = game.journalSelected ?? bestCatch(game.journal)?.id;
    const index = SPECIES.findIndex(species => species.id === selected);
    selectJournalCell(index < 0 ? 0 : (index + step + SPECIES.length) % SPECIES.length);
  }

  function mapKey(code) {
    if (code.startsWith('Digit')) return chooseWater(Number(code.slice(-1)) - 1);
    if (code === 'KeyC' && game.shopTab !== 'craft') {
      game.shopTab = 'craft';
      game.shopRow = 0;
    } else if (code === 'KeyC' || code === 'Enter') {
      buySelected();
    } else if (code === 'ArrowLeft' || code === 'ArrowRight') {
      const index = SHOP_TABS.indexOf(game.shopTab) + (code === 'ArrowLeft' ? -1 : 1);
      game.shopTab = SHOP_TABS[(index + SHOP_TABS.length) % SHOP_TABS.length];
      game.shopRow = 0;
    } else if (code === 'ArrowUp' || code === 'ArrowDown') {
      const count = shopItems(game).length;
      const index = game.shopRow + (code === 'ArrowUp' ? -1 : 1);
      game.shopRow = (index + count) % count;
    }
  }

  function phaseEffects(previous) {
    const phase = fishing.phase;
    if (phase === previous) return;
    const hook = hookPosition(game);
    const seed = game.seed + game.casts * 139 + Math.floor(game.clock * 113);
    if (phase === 'waiting') {
      game.particles.push(...burstParticles(seed, hook.x, hook.y, 'splash', 25));
      audio.event('splash');
    } else if (phase === 'bite') {
      game.particles.push(...burstParticles(seed, hook.x, hook.y, 'splash', 18));
      audio.event('bite');
      announce('Strike! Press Space or click now');
    } else if (phase === 'reeling') {
      audio.event('hook');
      announce(`${fishing.fish.name} hooked. Hold to reel, release during a run`);
    } else if (phase === 'escaped' || phase === 'linebreak') {
      game.shake = phase === 'linebreak' ? 4 : 0;
      audio.event(phase);
      announce(phase === 'linebreak' ? 'The line snapped' : fishing.cause === 'run' ? 'The fish escaped' : 'Missed the bite');
    } else if (phase === 'caught') {
      const quests = landCatch(game, fishing.result);
      game.particles.push(...burstParticles(seed, 376, 477, 'spark', 45));
      game.floats.push({ x: 306, y: 464, age: 0, text: '+' + formatCoins(fishing.result.coins) });
      audio.event('caught');
      announce(`Caught ${fishing.result.name}, ${fishing.result.kg} kilograms, ${fishing.result.coins} coins`);
      if (quests.length) notice(`Order completed · ${quests[0].name}  +${formatCoins(quests[0].reward)}`);
      saveGame(game);
    }
  }

  function actionFor(event) {
    const { type, code } = event;
    if (type !== 'down') {
      if (chargeOwner === code && fishing.phase === 'charging') {
        if (type === 'up') {
          advanceVoyage(game);
          castGear = equippedGear(game.gear);
          if (castGear.bait.id !== BAITS[0].id && !game.baitStock[castGear.bait.id]) {
            Object.assign(game, equipBait(game, BAITS[0].id));
            castGear = equippedGear(game.gear);
          }
          releaseCast(fishing, fishing.charge, game.aim, castGear);
          if (castGear.bait.id !== BAITS[0].id) game.baitStock[castGear.bait.id]--;
          audio.event('cast');
          saveGame(game);
        } else {
          resetFishing(fishing);
        }
        chargeOwner = null;
      }
      reelInputs.delete(code);
      return;
    }
    const reeling = game.screen === 'play' && fishing.phase === 'reeling';
    if (code === 'Pointer' && !reeling && pointMenu(event)) return;
    if (code === 'KeyA') {
      game.ambient = !game.ambient;
      audio.setAmbient(game.ambient);
      saveGame(game);
      return notice(game.ambient ? 'Ambient sound on' : 'Ambient sound off');
    }
    const destination = { KeyJ: 'journal', KeyH: 'help', Tab: 'map', KeyF: 'play', KeyM: 'mute' }[code];
    if (destination) return changeScreen(destination);
    if (code === 'Escape') return changeScreen(game.screen === 'help' ? 'help' : 'play');
    if (game.screen === 'map') return mapKey(code);
    if (game.screen === 'journal') return journalKey(code);
    if (game.screen === 'help' && (code === 'Pointer' || code === 'Space')) return changeScreen('help');
    if (game.screen === 'title' && ['Space', 'Enter', 'Pointer'].includes(code)) return changeScreen('play');
    if (game.screen !== 'play') return;
    if (code === 'KeyB') return cycleBait();
    if (code === 'KeyQ' || code === 'KeyE') return setDrag(fishing, code === 'KeyQ' ? -1 : 1);
    if (code !== 'Space' && code !== 'Pointer') return;

    const previous = fishing.phase;
    if (previous === 'caught' && fishing.elapsed < CATCH_CARD_DELAY) return;
    if (['caught', 'escaped', 'linebreak'].includes(previous)) {
      resetFishing(fishing);
      game.catchCard = null;
    }
    if (fishing.phase === 'idle') {
      startCharge(fishing);
      chargeOwner = code;
    } else if (fishing.phase === 'waiting' || fishing.phase === 'bite') {
      strike(fishing);
      if (fishing.phase === 'reeling') reelInputs.add(code);
      phaseEffects(previous);
    } else if (fishing.phase === 'reeling') {
      reelInputs.add(code);
    }
  }

  function update(dt) {
    game.clock += dt;
    const mouse = input.aim();
    if (mouse && game.screen === 'play') game.aim = clamp((mouse.x - 440) / 490, 0, 1);
    for (const action of input.drain()) actionFor(action);
    updateParticles(game, dt);
    if (game.screen !== 'play') return;
    const direction = Number(input.holding('ArrowRight')) - Number(input.holding('ArrowLeft'));
    game.aim = clamp(game.aim + direction * dt * .74, 0, 1);
    const previous = fishing.phase;
    const previousSurge = surgeStatus(fishing);
    const age = fishing.elapsed;
    fishingStep(fishing, dt, reelInputs.size > 0);
    if (fishing.phase === 'casting' && fishing.elapsed >= fishing.flightTime) {
      scheduleBite(fishing, currentWater(game), game.time, game.weather, game.tide, castGear);
    }
    if (fishing.phase === 'waiting' && age < fishing.nibbleTime && fishing.elapsed >= fishing.nibbleTime) audio.event('nibble');
    if (fishing.phase === 'reeling') {
      const surge = surgeStatus(fishing);
      if (surge === 'warning' && previousSurge !== 'warning') {
        audio.event('warning');
        announce('It runs. Ease off the reel');
      }
      if (surge === 'active' && previousSurge !== 'active') {
        const hook = hookPosition(game);
        game.shake = 2.7;
        game.particles.push(...burstParticles(game.seed + Math.floor(game.clock * 31), hook.x, hook.y, 'splash', 31));
      }
      audio.reel(game.clock, fishing.tension, reelInputs.size > 0);
    }
    phaseEffects(previous);
  }

  function frame(milliseconds) {
    if (lastTime !== null) accumulator += Math.min(.12, (milliseconds - lastTime) / 1000);
    lastTime = milliseconds;
    while (accumulator >= STEP) {
      update(STEP);
      accumulator -= STEP;
    }
    paintGame(ctx, game);
    requestAnimationFrame(frame);
  }

  paintGame(ctx, game);
  requestAnimationFrame(frame);
  announce('The Ninth Lantern Sea. Press Space or click to begin');
}

export function boot() {
  const canvas = document.querySelector('#game');
  const status = document.querySelector('#status');
  const query = new URLSearchParams(location.search);
  const parameter = query.get('seed');
  const seed = parameter === null ? 9 : /^\d+$/.test(parameter) ? Number(parameter) >>> 0 : hashStringToSeed(parameter);
  const shot = query.get('shot');
  const game = createVoyage(seed, shot ? {} : loadGame());
  stageShot(shot, game);
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  launch(canvas, status, game);
}

if (typeof document !== 'undefined') boot();
