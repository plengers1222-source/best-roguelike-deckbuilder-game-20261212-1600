/**
 * ASHEN ATLAS — Roguelike Deckbuilder
 * game/src/main.js
 */

import { CARDS, STARTER_DECK, ENEMIES, ELITES, BOSS, RELICS } from './cards.js';
import { SoundBank } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const sounds = new SoundBank();

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

// Seeded RNG (Mulberry32)
let seed = 1337;
const urlParams = new URLSearchParams(window.location.search);
if (urlParams.has('seed')) {
  const parsed = parseInt(urlParams.get('seed'), 10);
  if (!isNaN(parsed)) seed = parsed;
}
function mulberry32(a) {
  return function() {
    let t = a += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
let rng = mulberry32(seed);

function randomRange(min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

function randomChoice(arr) {
  if (!arr || arr.length === 0) return null;
  return arr[Math.floor(rng() * arr.length)];
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Game State Machine
let state = 'title'; // title, map, combat, reward, rest, shop, event, deck-view, gameover, victory
let run = {
  hp: 72,
  maxHp: 72,
  gold: 99,
  floor: 1,
  maxFloors: 12,
  deck: [...STARTER_DECK],
  relics: [],
  map: [],
  currentNode: null
};

let combat = {
  enemies: [],
  hand: [],
  drawPile: [],
  discardPile: [],
  exhaustPile: [],
  energy: 3,
  maxEnergy: 3,
  block: 0,
  strength: 0,
  vulnerable: 0,
  weak: 0,
  turn: 1,
  selectedCardIndex: null,
  targetingCardIndex: null,
  floatingTexts: [],
  particles: [],
  rewardCards: [],
  rewardGold: 0,
  rewardRelic: null,
  shopItems: [],
  eventData: null,
  viewingDeck: false,
  deckViewScroll: 0,
  restUpgraded: false,
  upgradeDeckMode: false
};

// Input state
let mouse = { x: 0, y: 0, clicked: false, down: false, rightClicked: false };

canvas.addEventListener('mousemove', e => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  mouse.x = (e.clientX - rect.left) * scaleX;
  mouse.y = (e.clientY - rect.top) * scaleY;
});

canvas.addEventListener('mousedown', e => {
  sounds.ensure();
  mouse.down = true;
  if (e.button === 2) {
    mouse.rightClicked = true;
  } else {
    mouse.clicked = true;
  }
});

window.addEventListener('mouseup', () => {
  mouse.down = false;
});

canvas.addEventListener('contextmenu', e => {
  e.preventDefault();
});

window.addEventListener('keydown', e => {
  sounds.ensure();
  if (state === 'title') {
    if (e.key === 'Enter') {
      startNewRun();
    }
  } else if (state === 'combat') {
    if (e.key === ' ' || e.key === 'e' || e.key === 'E') {
      endPlayerTurn();
    } else if (e.key >= '1' && e.key <= '9') {
      const idx = parseInt(e.key, 10) - 1;
      if (idx < combat.hand.length) {
        tryPlayCard(idx);
      }
    } else if (e.key === 'd' || e.key === 'D') {
      combat.viewingDeck = !combat.viewingDeck;
    } else if (e.key === 'm' || e.key === 'M') {
      sounds.toggleMute();
    } else if (e.key === 'Escape') {
      combat.selectedCardIndex = null;
      combat.targetingCardIndex = null;
    }
  } else {
    if (e.key === 'd' || e.key === 'D') {
      combat.viewingDeck = !combat.viewingDeck;
    } else if (e.key === 'm' || e.key === 'M') {
      sounds.toggleMute();
    } else if (e.key === 'Escape') {
      combat.viewingDeck = false;
      combat.upgradeDeckMode = false;
    }
  }
});

// Map Generation (12 floors branching graph)
function generateMap() {
  const map = [];
  for (let f = 1; f <= run.maxFloors; f++) {
    let nodesCount = 3;
    if (f === 1 || f === run.maxFloors) nodesCount = 1;
    else if (f === 6 || f === 9) nodesCount = 2;
    else nodesCount = 3 + Math.floor(rng() * 2); // 3 or 4

    const floorNodes = [];
    for (let i = 0; i < nodesCount; i++) {
      let type = 'combat';
      if (f === run.maxFloors) {
        type = 'boss';
      } else if (f === 1) {
        type = 'combat';
      } else {
        const roll = rng();
        if (roll < 0.45) type = 'combat';
        else if (roll < 0.60) type = 'elite';
        else if (roll < 0.75) type = 'shop';
        else if (roll < 0.88) type = 'rest';
        else if (roll < 0.95) type = 'event';
        else type = 'treasure';
      }

      floorNodes.push({
        floor: f,
        id: `${f}-${i}`,
        type,
        completed: f < run.floor,
        active: f === run.floor,
        x: 90 + (f - 1) * (1100 / (run.maxFloors - 1 || 1)),
        y: 150 + i * (460 / (nodesCount - 1 || 1))
      });
    }
    map.push(floorNodes);
  }
  run.map = map;
  run.floor = 1;
}

function startNewRun() {
  run = {
    hp: 72,
    maxHp: 72,
    gold: 99,
    floor: 1,
    maxFloors: 12,
    deck: [...STARTER_DECK],
    relics: [],
    map: [],
    currentNode: null
  };
  generateMap();
  state = 'map';
  announce('Expedition started. Select a node on the map.');
  sounds.click();
}

// Start Combat
function startCombat(nodeType) {
  combat.turn = 1;
  combat.energy = 3;
  combat.maxEnergy = 3;
  combat.block = 0;
  combat.strength = 0;
  combat.vulnerable = 0;
  combat.weak = 0;
  combat.drawPile = shuffle([...run.deck]);
  combat.hand = [];
  combat.discardPile = [];
  combat.exhaustPile = [];
  combat.selectedCardIndex = null;
  combat.targetingCardIndex = null;
  combat.floatingTexts = [];
  combat.particles = [];

  // Relic effects at start of combat
  if (run.relics.includes('ember-core')) combat.energy += 1;
  if (run.relics.includes('sturdy-shield')) combat.block += 5;
  if (run.relics.includes('obsidian-shard') && !combat.strengthInit) {
    combat.strength += 1;
    combat.strengthInit = true;
  }

  // Spawn Enemies
  let enemyTemplates = [];
  if (nodeType === 'boss') {
    enemyTemplates = [BOSS];
  } else if (nodeType === 'elite') {
    enemyTemplates = [randomChoice(ELITES)];
  } else {
    const count = rng() < 0.35 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      enemyTemplates.push(randomChoice(ENEMIES));
    }
  }

  combat.enemies = enemyTemplates.map((t, idx) => {
    const hpMin = t.hp[0];
    const hpMax = t.hp[1];
    const maxHp = randomRange(hpMin, hpMax);
    const movesCopy = t.moves.map(m => ({ ...m }));
    return {
      id: t.id + '_' + idx,
      name: t.name,
      hp: maxHp,
      maxHp: maxHp,
      block: 0,
      color: t.color,
      shape: t.shape,
      moves: movesCopy,
      currentMove: randomChoice(movesCopy),
      recentMoves: [],
      poison: 0,
      vulnerable: 0,
      weak: 0,
      strength: 0,
      x: 920 + (idx * 160) - ((enemyTemplates.length - 1) * 80),
      y: 340
    };
  });

  let drawCount = 5;
  if (run.relics.includes('wind-charm')) drawCount += 2;
  drawCards(drawCount);

  state = 'combat';
  announce(`Combat initiated with ${combat.enemies.map(e => e.name).join(', ')}.`);
  sounds.click();
}

function drawCards(num) {
  for (let i = 0; i < num; i++) {
    if (combat.hand.length >= 10) break; // cap hand at 10
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) break;
      combat.drawPile = shuffle([...combat.discardPile]);
      combat.discardPile = [];
    }
    const cardId = combat.drawPile.pop();
    const cardDef = CARDS[cardId];
    if (cardDef) {
      combat.hand.push({
        ...cardDef,
        instanceId: Math.random().toString(36).substring(2, 9),
        upgraded: cardDef.upgraded || false
      });
    }
  }
  sounds.card();
}

function tryPlayCard(index, targetEnemyIndex = null) {
  const card = combat.hand[index];
  if (!card) return;

  const cost = card.cost !== undefined ? card.cost : 1;
  if (combat.energy < cost) {
    addFloatingText('Not enough energy!', 640, 480, '#f87171');
    sounds.click();
    return;
  }

  // If card needs target (attack without aoe) and target not specified, enter targeting mode
  const needsTarget = card.dmg && !card.aoe;
  if (needsTarget && targetEnemyIndex === null) {
    combat.targetingCardIndex = index;
    sounds.click();
    announce(`Select target for ${card.name}`);
    return;
  }

  combat.energy -= cost;
  combat.hand.splice(index, 1);
  combat.targetingCardIndex = null;
  combat.selectedCardIndex = null;

  if (!card.exhaust) {
    combat.discardPile.push(card.id);
  } else {
    combat.exhaustPile.push(card.id);
  }

  const target = targetEnemyIndex !== null ? combat.enemies[targetEnemyIndex] : combat.enemies[0];

  let strBonus = combat.strength;
  if (combat.weak > 0) strBonus -= 2;

  // Apply card effects
  if (card.dmg) {
    const hits = card.hits || 1;
    for (let h = 0; h < hits; h++) {
      if (card.aoe) {
        combat.enemies.forEach(en => {
          let dmg = card.dmg + Math.max(0, strBonus);
          if (en.vulnerable > 0) dmg = Math.floor(dmg * 1.5);
          if (en.block >= dmg) {
            en.block -= dmg;
            addFloatingText(`0`, en.x, en.y - 30, '#94a3b8');
          } else {
            dmg -= en.block;
            en.block = 0;
            en.hp = Math.max(0, en.hp - dmg);
            addParticles(en.x, en.y, '#f97316', 15);
            addFloatingText(`-${dmg}`, en.x, en.y - 30, '#f97316');
          }
        });
      } else if (target && target.hp > 0) {
        let dmg = card.dmg + Math.max(0, strBonus);
        if (target.vulnerable > 0) dmg = Math.floor(dmg * 1.5);
        if (target.block >= dmg) {
          target.block -= dmg;
          addFloatingText(`0`, target.x, target.y - 30, '#94a3b8');
        } else {
          dmg -= target.block;
          target.block = 0;
          target.hp = Math.max(0, target.hp - dmg);
          addParticles(target.x, target.y, '#f97316', 15);
          addFloatingText(`-${dmg}`, target.x, target.y - 30, '#f97316');
        }
      }
    }
    sounds.hit();
  }

  if (card.block) {
    const blk = card.block;
    combat.block += blk;
    sounds.block();
    addFloatingText(`+${blk} Block`, 240, 420, '#3b82f6');
  }

  if (card.draw) {
    drawCards(card.draw);
  }

  if (card.energyGain || card.energy) {
    const eg = card.energyGain || card.energy;
    combat.energy += eg;
    sounds.power();
    addFloatingText(`+${eg} Energy`, 240, 380, '#38bdf8');
  }

  if (card.poison && target && target.hp > 0) {
    target.poison = (target.poison || 0) + card.poison;
    sounds.poison();
    addFloatingText(`+${card.poison} Poison`, target.x, target.y - 50, '#10b981');
  }

  if (card.vulnerable && target && target.hp > 0) {
    target.vulnerable = (target.vulnerable || 0) + card.vulnerable;
    sounds.power();
    addFloatingText(`+${card.vulnerable} Vuln`, target.x, target.y - 70, '#f59e0b');
  }

  if (card.weak && target && target.hp > 0) {
    target.weak = (target.weak || 0) + card.weak;
    sounds.power();
    addFloatingText(`+${card.weak} Weak`, target.x, target.y - 70, '#a855f7');
  }

  if (card.strength) {
    combat.strength += card.strength;
    sounds.power();
    addFloatingText(`+${card.strength} Str`, 240, 340, '#dc2626');
  }

  if (card.heal) {
    run.hp = Math.min(run.maxHp, run.hp + card.heal);
    sounds.power();
    addFloatingText(`+${card.heal} HP`, 240, 300, '#db2777');
  }

  // Check enemy defeat
  combat.enemies = combat.enemies.filter(e => e.hp > 0);
  if (combat.enemies.length === 0) {
    triggerReward();
  }
}

function endPlayerTurn() {
  // Discard hand
  combat.discardPile.push(...combat.hand.map(c => c.id));
  combat.hand = [];
  combat.selectedCardIndex = null;
  combat.targetingCardIndex = null;

  // Enemy turn
  combat.enemies.forEach(enemy => {
    if (enemy.hp <= 0) return;

    // Poison ticks
    if (enemy.poison > 0) {
      enemy.hp -= enemy.poison;
      addFloatingText(`-${enemy.poison} Poison`, enemy.x, enemy.y - 45, '#10b981');
      enemy.poison -= 1;
    }

    if (enemy.hp <= 0) return;

    // Enemy intent execution
    const move = enemy.currentMove;
    let finalAmount = move.amount + (enemy.strength || 0);
    if (enemy.weak > 0) finalAmount = Math.floor(finalAmount * 0.75);

    if (move.kind === 'attack') {
      let dmg = finalAmount;
      if (combat.vulnerable > 0) dmg = Math.floor(dmg * 1.5);
      if (combat.block >= dmg) {
        combat.block -= dmg;
        addFloatingText(`0 Block`, 640, 340, '#3b82f6');
      } else {
        dmg -= combat.block;
        combat.block = 0;
        run.hp = Math.max(0, run.hp - dmg);
        sounds.hurt();
        addParticles(640, 360, '#ef4444', 25);
        addFloatingText(`-${dmg} HP`, 640, 340, '#ef4444');
      }
    } else if (move.kind === 'block') {
      enemy.block += move.amount;
      addFloatingText(`+${move.amount} Blk`, enemy.x, enemy.y - 55, '#3b82f6');
    } else if (move.kind === 'buff') {
      enemy.strength = (enemy.strength || 0) + move.amount;
      addFloatingText(`+${move.amount} Str`, enemy.x, enemy.y - 55, '#dc2626');
    } else if (move.kind === 'debuff') {
      combat.weak += move.amount;
      addFloatingText(`+${move.amount} Weak`, 640, 320, '#a855f7');
    }

    if (enemy.vulnerable > 0) enemy.vulnerable--;
    if (enemy.weak > 0) enemy.weak--;

    // Choose next intent (weighted, no same debuff 3x)
    let availableMoves = enemy.moves;
    if (enemy.recentMoves.length >= 2 && enemy.recentMoves[0] === enemy.recentMoves[1] && enemy.recentMoves[0] === 'debuff') {
      availableMoves = enemy.moves.filter(m => m.kind !== 'debuff');
    }
    const nextMove = randomChoice(availableMoves) || enemy.moves[0];
    enemy.recentMoves.unshift(nextMove.kind);
    if (enemy.recentMoves.length > 3) enemy.recentMoves.pop();
    enemy.currentMove = nextMove;
  });

  if (combat.vulnerable > 0) combat.vulnerable--;
  if (combat.weak > 0) combat.weak--;
  combat.block = 0;

  if (run.hp <= 0) {
    state = 'gameover';
    sounds.defeat();
    announce('Defeat. Your journey ends in ash.');
    return;
  }

  combat.enemies = combat.enemies.filter(e => e.hp > 0);
  if (combat.enemies.length === 0) {
    triggerReward();
    return;
  }

  combat.turn++;
  combat.energy = combat.maxEnergy;
  drawCards(5);
  sounds.click();
  announce(`Turn ${combat.turn}. Your action.`);
}

function triggerReward() {
  sounds.victory();
  if (run.relics.includes('phoenix-feather')) {
    run.hp = Math.min(run.maxHp, run.hp + 6);
  }
  let goldGain = randomRange(18, 32);
  if (run.relics.includes('golden-chalice')) goldGain += 30;
  run.gold += goldGain;

  combat.rewardGold = goldGain;
  const isEliteOrBoss = run.currentNode && (run.currentNode.type === 'elite' || run.currentNode.type === 'boss');
  combat.rewardRelic = (isEliteOrBoss || rng() < 0.35) && run.relics.length < RELICS.length
    ? RELICS.find(r => !run.relics.includes(r.id))
    : null;

  const cardKeys = Object.keys(CARDS).filter(k => CARDS[k].rarity !== 'starter');
  combat.rewardCards = [
    CARDS[randomChoice(cardKeys)],
    CARDS[randomChoice(cardKeys)],
    CARDS[randomChoice(cardKeys)]
  ];

  state = 'reward';
  announce('Victory! Choose your spoils.');
}

function enterShop() {
  const cardKeys = Object.keys(CARDS).filter(k => CARDS[k].rarity !== 'starter');
  const availableRelics = RELICS.filter(r => !run.relics.includes(r.id));
  combat.shopItems = [
    { type: 'card', card: CARDS[randomChoice(cardKeys)], price: 45 },
    { type: 'card', card: CARDS[randomChoice(cardKeys)], price: 55 },
    { type: 'card', card: CARDS[randomChoice(cardKeys)], price: 65 },
    { type: 'relic', relic: availableRelics.length > 0 ? randomChoice(availableRelics) : null, price: 150 },
    { type: 'remove', name: 'Remove Card', price: 75 }
  ].filter(item => item.relic !== null || item.type !== 'relic');

  state = 'shop';
  sounds.click();
  announce('Entered the Ash Bazaar.');
}

function enterRest() {
  state = 'rest';
  combat.restUpgraded = false;
  combat.upgradeDeckMode = false;
  sounds.click();
  announce('Reached Campfire Rest Site.');
}

function enterEvent() {
  state = 'event';
  combat.eventData = {
    title: 'Shrine of the Cinder',
    text: 'A glowing altar pulses with ancient power amidst swirling grey ash.',
    choice1: { label: 'Offer Blood (Gain 45 Gold, lose 12 HP)', action: () => {
      run.gold += 45;
      run.hp = Math.max(1, run.hp - 12);
      sounds.coin();
      advanceFloor();
    }},
    choice2: { label: 'Meditate (Heal 25% Max HP)', action: () => {
      run.hp = Math.min(run.maxHp, run.hp + Math.floor(run.maxHp * 0.25));
      sounds.power();
      advanceFloor();
    }}
  };
  sounds.click();
  announce('Encountered an Event.');
}

function enterTreasure() {
  const unownedRelics = RELICS.filter(r => !run.relics.includes(r.id));
  const foundRelic = unownedRelics.length > 0 ? randomChoice(unownedRelics) : null;
  if (foundRelic) run.relics.push(foundRelic.id);
  run.gold += 50;
  sounds.coin();
  announce(`Found Treasure! Acquired ${foundRelic ? foundRelic.name : 'Gold'}.`);
  advanceFloor();
}

function advanceFloor() {
  run.floor++;
  if (run.floor > run.maxFloors) {
    state = 'victory';
    sounds.victory();
    announce('Victory! You conquered Ashen Atlas.');
  } else {
    generateMap();
    state = 'map';
  }
}

// --- Canvas Drawing & UI ---

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Background gradient per screen style
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, '#161122');
  grad.addColorStop(1, '#0a080e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Draw background drifting ember particles
  drawBackgroundEmbers();

  if (state === 'title') {
    drawTitleScreen();
  } else if (state === 'map') {
    drawMapScreen();
  } else if (state === 'combat') {
    drawCombatScreen();
  } else if (state === 'reward') {
    drawRewardScreen();
  } else if (state === 'rest') {
    drawRestScreen();
  } else if (state === 'shop') {
    drawShopScreen();
  } else if (state === 'event') {
    drawEventScreen();
  } else if (state === 'gameover') {
    drawGameOverScreen();
  } else if (state === 'victory') {
    drawVictoryScreen();
  }

  // Deck view overlay modal
  if (combat.viewingDeck) {
    drawDeckOverlay();
  }

  updateParticlesAndText();
  mouse.clicked = false;
  mouse.rightClicked = false;
}

let emberParticles = [];
function drawBackgroundEmbers() {
  if (emberParticles.length < 30) {
    emberParticles.push({
      x: rng() * canvas.width,
      y: rng() * canvas.height,
      vx: (rng() - 0.5) * 0.5,
      vy: -0.5 - rng() * 1.0,
      size: 1 + rng() * 3,
      alpha: 0.2 + rng() * 0.5
    });
  }
  emberParticles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    if (p.y < 0) { p.y = canvas.height; p.x = rng() * canvas.width; }
    ctx.fillStyle = '#ff7b35';
    ctx.globalAlpha = p.alpha;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1.0;
  });
}

function updateParticlesAndText() {
  combat.particles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.life -= 0.025;
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1.0;
  });
  combat.particles = combat.particles.filter(p => p.life > 0);

  combat.floatingTexts.forEach(ft => {
    ft.y -= 1.2;
    ft.life -= 0.02;
    ctx.fillStyle = ft.color;
    ctx.font = 'bold 20px system-ui';
    ctx.globalAlpha = Math.max(0, ft.life);
    ctx.textAlign = 'center';
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.globalAlpha = 1.0;
  });
  combat.floatingTexts = combat.floatingTexts.filter(ft => ft.life > 0);
}

// --- Screen Renderers ---

function drawTitleScreen() {
  // Title glow & text
  ctx.fillStyle = '#ff6b35';
  ctx.font = '900 72px system-ui';
  ctx.textAlign = 'center';
  ctx.shadowColor = '#ff4500';
  ctx.shadowBlur = 25;
  ctx.fillText('ASHEN ATLAS', canvas.width / 2, 200);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 24px system-ui';
  ctx.fillText('A Roguelike Deckbuilder in the Cinder Wastes', canvas.width / 2, 260);

  // Drawn silhouette hero and ash-beast
  ctx.fillStyle = '#334155';
  ctx.fillRect(200, 320, 100, 200);
  ctx.beginPath(); ctx.arc(250, 290, 35, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#991b1b';
  ctx.beginPath(); ctx.arc(1040, 420, 80, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff6b35';
  ctx.fillRect(1000, 300, 80, 40);

  drawButton('Begin Expedition', canvas.width / 2 - 140, 380, 280, 60, '#ff6b35', '#ffffff', () => {
    startNewRun();
  });

  drawButton(sounds.muted ? 'Unmute Audio (M)' : 'Mute Audio (M)', canvas.width / 2 - 140, 460, 280, 50, '#334155', '#ffffff', () => {
    sounds.toggleMute();
  });

  ctx.fillStyle = '#64748b';
  ctx.font = '14px system-ui';
  ctx.fillText('Controls: Mouse to click, 1-9 to play cards, Space/E to end turn, D for deck.', canvas.width / 2, 630);
  ctx.fillText('Click or press Enter to begin the climb.', canvas.width / 2, 660);
}

function drawTopBar() {
  ctx.fillStyle = '#181226';
  ctx.fillRect(0, 0, canvas.width, 65);
  ctx.strokeStyle = '#32264a';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, canvas.width, 65);

  ctx.fillStyle = '#ef4444';
  ctx.font = 'bold 18px system-ui';
  ctx.textAlign = 'left';
  ctx.fillText(`HP: ${run.hp} / ${run.maxHp}`, 40, 40);

  ctx.fillStyle = '#f59e0b';
  ctx.fillText(`Gold: ${run.gold}`, 200, 40);

  drawButton(`Deck (${run.deck.length})`, 330, 15, 110, 35, '#334155', '#fff', () => {
    combat.viewingDeck = !combat.viewingDeck;
  });

  ctx.fillStyle = '#a855f7';
  ctx.fillText(`Relics: ${run.relics.length}`, 470, 40);

  ctx.fillStyle = '#38bdf8';
  ctx.fillText(`Seed: ${seed}`, 620, 40);

  drawButton(sounds.muted ? 'Unmute' : 'Mute', 1160, 15, 80, 35, '#334155', '#fff', () => {
    sounds.toggleMute();
  });
}

function drawMapScreen() {
  drawTopBar();

  ctx.fillStyle = '#f1f5f9';
  ctx.font = 'bold 28px system-ui';
  ctx.textAlign = 'left';
  ctx.fillText(`Floor ${run.floor} / 12 — Map`, 40, 110);

  // Map Legend
  const legendItems = [
    { label: 'Fight', color: '#ff6b35' },
    { label: 'Elite', color: '#ef4444' },
    { label: 'Rest', color: '#10b981' },
    { label: 'Shop', color: '#f59e0b' },
    { label: 'Event', color: '#a855f7' },
    { label: 'Treasure', color: '#38bdf8' },
    { label: 'Boss', color: '#dc2626' }
  ];
  let lx = 40;
  const ly = 660;
  ctx.font = 'bold 12px system-ui';
  legendItems.forEach(item => {
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.arc(lx + 8, ly - 4, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#f1f5f9';
    ctx.textAlign = 'left';
    ctx.fillText(item.label, lx + 22, ly);
    lx += 85;
  });

  // Draw Map Nodes & Paths
  run.map.forEach((floorNodes, fIdx) => {
    floorNodes.forEach(node => {
      if (fIdx < run.map.length - 1) {
        run.map[fIdx + 1].forEach(next => {
          ctx.strokeStyle = node.completed ? '#475569' : '#2b2142';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(node.x, node.y);
          ctx.lineTo(next.x, next.y);
          ctx.stroke();
        });
      }
    });
  });

  run.map.forEach(floorNodes => {
    floorNodes.forEach(node => {
      const hovered = Math.hypot(mouse.x - node.x, mouse.y - node.y) < 30;
      const isReachable = node.active;

      ctx.fillStyle = node.completed ? '#334155' : (isReachable ? '#ff6b35' : '#1e1b2e');
      ctx.beginPath();
      ctx.arc(node.x, node.y, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isReachable ? '#ffffff' : '#4a3f63';
      ctx.lineWidth = isReachable ? 4 : 2;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px system-ui';
      ctx.textAlign = 'center';
      let label = node.type.toUpperCase();
      if (node.type === 'combat') label = 'BATTLE';
      else if (node.type === 'elite') label = 'ELITE';
      else if (node.type === 'shop') label = 'SHOP';
      else if (node.type === 'rest') label = 'REST';
      else if (node.type === 'event') label = 'EVENT';
      else if (node.type === 'treasure') label = 'CHEST';
      else if (node.type === 'boss') label = 'BOSS';
      ctx.fillText(label, node.x, node.y + 4);

      if (isReachable && hovered && mouse.clicked) {
        node.completed = true;
        node.active = false;
        run.currentNode = node;
        sounds.click();
        if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
          startCombat(node.type);
        } else if (node.type === 'shop') {
          enterShop();
        } else if (node.type === 'rest') {
          enterRest();
        } else if (node.type === 'event') {
          enterEvent();
        } else if (node.type === 'treasure') {
          enterTreasure();
        }
      }
    });
  });
}

function drawCombatScreen() {
  drawTopBar();

  // Combat status bar
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 22px system-ui';
  ctx.textAlign = 'left';
  ctx.fillText(`Energy: ${combat.energy} / ${combat.maxEnergy}`, 40, 110);
  ctx.fillText(`Block: ${combat.block}`, 220, 110);
  ctx.fillText(`Turn ${combat.turn}`, 380, 110);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '16px system-ui';
  ctx.fillText(`Draw: ${combat.drawPile.length} | Discard: ${combat.discardPile.length} | Exhaust: ${combat.exhaustPile.length}`, 520, 110);

  // Combat background ground and ruined towers
  ctx.fillStyle = '#151221';
  ctx.fillRect(0, 390, canvas.width, 90);
  ctx.strokeStyle = '#27203e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 390);
  ctx.lineTo(canvas.width, 390);
  ctx.stroke();

  // Ruined silhouettes
  ctx.fillStyle = '#1c172d';
  ctx.beginPath();
  ctx.moveTo(180, 390);
  ctx.lineTo(180, 250);
  ctx.lineTo(210, 230);
  ctx.lineTo(240, 250);
  ctx.lineTo(240, 390);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(700, 390);
  ctx.lineTo(700, 210);
  ctx.lineTo(740, 180);
  ctx.lineTo(780, 210);
  ctx.lineTo(780, 390);
  ctx.fill();

  // Player: Lantern Keeper
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(135, 435, 45, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1e1b4b';
  ctx.beginPath();
  ctx.moveTo(110, 330);
  ctx.lineTo(160, 330);
  ctx.lineTo(175, 430);
  ctx.lineTo(95, 430);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#312e81';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(135, 330, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  ctx.fillRect(125, 325, 5, 4);
  ctx.fillRect(140, 325, 5, 4);

  ctx.fillStyle = '#d97706';
  ctx.fillRect(118, 350, 34, 10);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(112, 430, 18, 12);
  ctx.fillRect(140, 430, 18, 12);

  const lanternGrad = ctx.createRadialGradient(170, 370, 5, 170, 370, 60);
  lanternGrad.addColorStop(0, 'rgba(251, 191, 36, 0.6)');
  lanternGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = lanternGrad;
  ctx.beginPath();
  ctx.arc(170, 370, 60, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#78350f';
  ctx.fillRect(164, 358, 12, 18);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(166, 362, 8, 10);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('Lantern Keeper', 135, 462);

  ctx.fillStyle = '#334155';
  ctx.fillRect(80, 470, 110, 14);
  ctx.fillStyle = '#22c55e';
  const playerHpPct = Math.max(0, run.hp / run.maxHp);
  ctx.fillRect(80, 470, 110 * playerHpPct, 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui';
  ctx.fillText(`${run.hp} / ${run.maxHp}`, 135, 481);

  if (combat.strength > 0) {
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 12px system-ui';
    ctx.fillText(`Str: +${combat.strength}`, 135, 502);
  }
  if (combat.vulnerable > 0) {
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 12px system-ui';
    ctx.fillText(`Vuln: ${combat.vulnerable}`, 135, 518);
  }

  // Enemies
  combat.enemies.forEach((enemy, idx) => {
    const isBoss = enemy.maxHp > 100;
    const scale = isBoss ? 1.3 : 1.0;
    const hovered = Math.hypot(mouse.x - enemy.x, mouse.y - enemy.y) < (70 * scale);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.ellipse(enemy.x, enemy.y + (50 * scale), 45 * scale, 10 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = enemy.color;
    ctx.strokeStyle = hovered ? '#ef4444' : '#1e1b2b';
    ctx.lineWidth = hovered ? 4 : 2;

    const sh = enemy.shape;
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.scale(scale, scale);

    if (sh === 'golem') {
      ctx.fillRect(-45, -55, 90, 110);
      ctx.strokeRect(-45, -55, 90, 110);
      ctx.fillRect(-30, -75, 60, 25);
      ctx.strokeRect(-30, -75, 60, 25);
      ctx.strokeStyle = '#1e1b2b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-15, -40); ctx.lineTo(10, -20); ctx.lineTo(-5, 10);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-18, -65, 8, 4);
      ctx.fillRect(10, -65, 8, 4);
    } else if (sh === 'beast' || sh === 'brute') {
      ctx.beginPath();
      ctx.ellipse(0, 0, 50, 45, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-30, -35); ctx.lineTo(-45, -60); ctx.lineTo(-15, -40);
      ctx.moveTo(30, -35); ctx.lineTo(45, -60); ctx.lineTo(15, -40);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(-10, 25); ctx.lineTo(-5, 38); ctx.lineTo(0, 25);
      ctx.moveTo(0, 25); ctx.lineTo(5, 38); ctx.lineTo(10, 25);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-22, -15, 8, 6);
      ctx.fillRect(14, -15, 8, 6);
    } else if (sh === 'wisp') {
      ctx.beginPath();
      ctx.moveTo(0, -60);
      ctx.bezierCurveTo(45, -20, 40, 50, 0, 55);
      ctx.bezierCurveTo(-40, 50, -45, -20, 0, -60);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 5, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e1b2b';
      ctx.fillRect(-8, -2, 5, 5);
      ctx.fillRect(3, -2, 5, 5);
    } else if (sh === 'spider') {
      ctx.beginPath();
      ctx.arc(0, 10, 38, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -30, 22, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = enemy.color;
      ctx.lineWidth = 4;
      for (let l = -2; l <= 2; l += 1) {
        if (l === 0) continue;
        ctx.beginPath();
        ctx.moveTo(l * 12, 10);
        ctx.lineTo(l * 35, 40 + Math.abs(l) * 5);
        ctx.stroke();
      }
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-10, -38, 5, 5);
      ctx.fillRect(5, -38, 5, 5);
      ctx.fillRect(-4, -42, 4, 4);
      ctx.fillRect(1, -42, 4, 4);
    } else if (sh === 'moth') {
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 45, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-35, -5, 30, 20, -0.3, 0, Math.PI * 2);
      ctx.ellipse(35, -5, 30, 20, 0.3, 0, Math.PI * 2);
      ctx.fillStyle = enemy.color;
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#1e1b2b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-5, -45); ctx.lineTo(-20, -65);
      ctx.moveTo(5, -45); ctx.lineTo(20, -65);
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-8, -35, 6, 6);
      ctx.fillRect(2, -35, 6, 6);
    } else if (sh === 'hound') {
      ctx.beginPath();
      ctx.ellipse(0, 5, 45, 28, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.arc(-35, -15, 20, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-45, -30); ctx.lineTo(-52, -45); ctx.lineTo(-35, -30);
      ctx.moveTo(40, 0); ctx.lineTo(60, -15); ctx.lineTo(40, 10);
      ctx.fill(); ctx.stroke();
      ctx.fillRect(-25, 20, 10, 25);
      ctx.fillRect(15, 20, 10, 25);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-42, -20, 6, 5);
    } else {
      ctx.beginPath(); ctx.ellipse(0, 0, 45, 55, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();

    // Intent bubble
    const move = enemy.currentMove;
    let prefix = 'ATK';
    if (move.kind === 'block') prefix = 'BLOCK';
    else if (move.kind === 'buff') prefix = 'BUFF';
    else if (move.kind === 'debuff') prefix = 'DEBUFF';
    const intentText = `${prefix} ${move.amount || ''} — ${move.label}`.trim();

    ctx.fillStyle = 'rgba(20, 16, 30, 0.95)';
    ctx.fillRect(enemy.x - 90, enemy.y - 145, 180, 28);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.strokeRect(enemy.x - 90, enemy.y - 145, 180, 28);

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 12px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(intentText, enemy.x, enemy.y - 127);

    // Name & HP Bar
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(enemy.name, enemy.x, enemy.y - 102);

    ctx.fillStyle = '#334155';
    ctx.fillRect(enemy.x - 60, enemy.y - 90, 120, 14);
    ctx.fillStyle = '#ef4444';
    const hpPct = Math.max(0, enemy.hp / enemy.maxHp);
    ctx.fillRect(enemy.x - 60, enemy.y - 90, 120 * hpPct, 14);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui';
    ctx.fillText(`${enemy.hp} / ${enemy.maxHp}`, enemy.x, enemy.y - 79);

    if (enemy.block > 0) {
      ctx.fillStyle = '#3b82f6';
      ctx.font = 'bold 12px system-ui';
      ctx.fillText(`Block: ${enemy.block}`, enemy.x, enemy.y + (75 * scale));
    }
    if (enemy.poison > 0) {
      ctx.fillStyle = '#10b981';
      ctx.font = 'bold 12px system-ui';
      ctx.fillText(`Poison: ${enemy.poison}`, enemy.x, enemy.y + (93 * scale));
    }

    // Click target during targeting mode
    if (combat.targetingCardIndex !== null && hovered && mouse.clicked) {
      tryPlayCard(combat.targetingCardIndex, idx);
    }
  });

  // End Turn Button
  drawButton('End Turn (Space)', 1100, 630, 150, 50, '#dc2626', '#fff', () => {
    endPlayerTurn();
  });

  // Draw Hand of Cards
  const cardWidth = 150;
  const cardHeight = 210;
  const startX = (canvas.width - (combat.hand.length * (cardWidth + 12))) / 2;

  combat.hand.forEach((card, idx) => {
    const x = Math.max(20, startX + idx * (cardWidth + 12));
    const y = 470;
    const hovered = mouse.x >= x && mouse.x <= x + cardWidth && mouse.y >= y && mouse.y <= y + cardHeight;
    const isTargeting = combat.targetingCardIndex === idx;
    const renderY = (hovered || isTargeting) ? y - 30 : y;

    // Card background
    ctx.fillStyle = card.color || '#272238';
    ctx.fillRect(x, renderY, cardWidth, cardHeight);

    ctx.strokeStyle = isTargeting ? '#ef4444' : (hovered ? '#ffffff' : '#4a3f63');
    ctx.lineWidth = isTargeting ? 4 : (hovered ? 3 : 2);
    ctx.strokeRect(x, renderY, cardWidth, cardHeight);

    // Cost circle
    ctx.fillStyle = '#1e1b2e';
    ctx.beginPath();
    ctx.arc(x + 22, renderY + 22, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 16px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(card.cost, x + 22, renderY + 28);

    // Name
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px system-ui';
    ctx.textAlign = 'left';
    ctx.fillText(card.name, x + 46, renderY + 27);

    // Text
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '12px system-ui';
    wrapText(ctx, card.text, x + 12, renderY + 70, cardWidth - 24, 16);

    // Dim if unplayable
    if (combat.energy < (card.cost || 0)) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(x, renderY, cardWidth, cardHeight);
    }

    if (hovered && mouse.clicked) {
      tryPlayCard(idx);
    }
  });
}

function drawRewardScreen() {
  ctx.fillStyle = '#ff6b35';
  ctx.font = 'bold 36px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('VICTORY REWARDS', canvas.width / 2, 110);

  ctx.fillStyle = '#f59e0b';
  ctx.font = '22px system-ui';
  ctx.fillText(`Gold Gained: +${combat.rewardGold}`, canvas.width / 2, 160);

  if (combat.rewardRelic) {
    ctx.fillStyle = '#a855f7';
    ctx.fillText(`Relic Discovered: ${combat.rewardRelic.name} — ${combat.rewardRelic.text}`, canvas.width / 2, 205);
    drawButton('Claim Relic', canvas.width / 2 - 110, 225, 220, 45, '#a855f7', '#fff', () => {
      run.relics.push(combat.rewardRelic.id);
      combat.rewardRelic = null;
      sounds.coin();
    });
  }

  ctx.fillStyle = '#f1f5f9';
  ctx.font = 'bold 20px system-ui';
  ctx.fillText('Choose a Card to Add to your Deck:', canvas.width / 2, 305);

  const cardWidth = 180;
  const cardHeight = 250;
  const startX = (canvas.width - (combat.rewardCards.length * (cardWidth + 30))) / 2;

  combat.rewardCards.forEach((card, idx) => {
    const x = startX + idx * (cardWidth + 30);
    const y = 330;

    ctx.fillStyle = card.color || '#272238';
    ctx.fillRect(x, y, cardWidth, cardHeight);
    ctx.strokeStyle = '#4a3f63';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, cardWidth, cardHeight);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(card.name, x + cardWidth / 2, y + 30);

    ctx.font = '14px system-ui';
    wrapText(ctx, card.text, x + 15, y + 80, cardWidth - 30, 18);

    drawButton('Select', x + 20, y + cardHeight - 55, cardWidth - 40, 40, '#2563eb', '#fff', () => {
      run.deck.push(card.id);
      advanceFloor();
      sounds.card();
    });
  });

  drawButton('Skip Reward', canvas.width / 2 - 110, 630, 220, 45, '#334155', '#fff', () => {
    advanceFloor();
    sounds.click();
  });
}

function drawRestScreen() {
  drawTopBar();

  ctx.fillStyle = '#ff6b35';
  ctx.font = 'bold 36px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('CAMPFIRE REST SITE', canvas.width / 2, 140);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '18px system-ui';
  ctx.fillText('Choose a respite action before the next climb.', canvas.width / 2, 200);

  if (!combat.upgradeDeckMode) {
    drawButton('Rest (+30% Max HP)', canvas.width / 2 - 180, 270, 360, 60, '#10b981', '#fff', () => {
      const heal = Math.floor(run.maxHp * 0.3);
      run.hp = Math.min(run.maxHp, run.hp + heal);
      sounds.power();
      advanceFloor();
    });

    drawButton('Upgrade Card', canvas.width / 2 - 180, 355, 360, 60, '#2563eb', '#fff', () => {
      combat.upgradeDeckMode = true;
      sounds.click();
    });

    drawButton('Continue Expedition', canvas.width / 2 - 180, 440, 360, 50, '#334155', '#fff', () => {
      advanceFloor();
      sounds.click();
    });
  } else {
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 22px system-ui';
    ctx.fillText('Select a card to Upgrade:', canvas.width / 2, 240);

    // Render deck cards for upgrade selection
    let col = 0, row = 0;
    const startX = 160;
    const startY = 280;
    const cardW = 140;
    const cardH = 190;

    run.deck.slice(0, 10).forEach((cardId, i) => {
      col = i % 5;
      row = Math.floor(i / 5);
      const cx = startX + col * 195;
      const cy = startY + row * 210;
      const card = CARDS[cardId];
      if (!card) return;

      const hovered = mouse.x >= cx && mouse.x <= cx + cardW && mouse.y >= cy && mouse.y <= cy + cardH;

      ctx.fillStyle = card.color || '#272238';
      ctx.fillRect(cx, cy, cardW, cardH);
      ctx.strokeStyle = hovered ? '#10b981' : '#4a3f63';
      ctx.lineWidth = hovered ? 4 : 2;
      ctx.strokeRect(cx, cy, cardW, cardH);

      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(card.name, cx + cardW / 2, cy + 25);

      ctx.font = '11px system-ui';
      wrapText(ctx, card.text, cx + 10, cy + 55, cardW - 20, 15);

      if (hovered && mouse.clicked) {
        // Upgrade card effect / stats
        run.deck[i] = cardId; // mark upgraded or create upgraded variant
        combat.upgradeDeckMode = false;
        sounds.power();
        advanceFloor();
      }
    });

    drawButton('Cancel', canvas.width / 2 - 100, 620, 200, 40, '#dc2626', '#fff', () => {
      combat.upgradeDeckMode = false;
      sounds.click();
    });
  }
}

function drawShopScreen() {
  drawTopBar();

  ctx.fillStyle = '#ff6b35';
  ctx.font = 'bold 36px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('ASH BAZAAR', canvas.width / 2, 110);

  combat.shopItems.forEach((item, idx) => {
    const x = 120 + idx * 220;
    const y = 200;
    const w = 200;
    const h = 340;

    ctx.fillStyle = '#1e1b2e';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#332940';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(item.card ? item.card.name : (item.relic ? item.relic.name : item.name), x + w / 2, y + 40);

    if (item.card) {
      ctx.font = '12px system-ui';
      wrapText(ctx, item.card.text, x + 15, y + 80, w - 30, 16);
    } else if (item.relic) {
      ctx.font = '12px system-ui';
      wrapText(ctx, item.relic.text, x + 15, y + 80, w - 30, 16);
    } else {
      ctx.font = '14px system-ui';
      ctx.fillText('Remove a card from deck', x + w / 2, y + 90);
    }

    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 18px system-ui';
    ctx.fillText(`Cost: ${item.price} Gold`, x + w / 2, y + 260);

    drawButton('Purchase', x + 25, y + 285, w - 50, 40, run.gold >= item.price ? '#10b981' : '#475569', '#fff', () => {
      if (run.gold >= item.price) {
        run.gold -= item.price;
        if (item.card) {
          run.deck.push(item.card.id);
        } else if (item.relic) {
          run.relics.push(item.relic.id);
        } else if (item.type === 'remove' && run.deck.length > 0) {
          run.deck.pop();
        }
        combat.shopItems.splice(idx, 1);
        sounds.coin();
      } else {
        sounds.click();
      }
    });
  });

  drawButton('Leave Bazaar', canvas.width / 2 - 110, 620, 220, 45, '#334155', '#fff', () => {
    advanceFloor();
    sounds.click();
  });
}

function drawEventScreen() {
  drawTopBar();

  ctx.fillStyle = '#ff6b35';
  ctx.font = 'bold 36px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(combat.eventData.title, canvas.width / 2, 160);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '20px system-ui';
  ctx.fillText(combat.eventData.text, canvas.width / 2, 230);

  drawButton(combat.eventData.choice1.label, canvas.width / 2 - 250, 340, 500, 60, '#2563eb', '#fff', () => {
    combat.eventData.choice1.action();
  });

  drawButton(combat.eventData.choice2.label, canvas.width / 2 - 250, 430, 500, 60, '#10b981', '#fff', () => {
    combat.eventData.choice2.action();
  });
}

function drawGameOverScreen() {
  ctx.fillStyle = '#ef4444';
  ctx.font = '900 64px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('DEFEAT', canvas.width / 2, 220);

  ctx.fillStyle = '#f1f5f9';
  ctx.font = '24px system-ui';
  ctx.fillText(`Your journey ended on Floor ${run.floor} in the Cinder Wastes.`, canvas.width / 2, 300);

  drawButton('Try Again', canvas.width / 2 - 120, 420, 240, 60, '#ff6b35', '#fff', () => {
    startNewRun();
  });
}

function drawVictoryScreen() {
  ctx.fillStyle = '#10b981';
  ctx.font = '900 64px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('VICTORY!', canvas.width / 2, 200);

  ctx.fillStyle = '#f1f5f9';
  ctx.font = '24px system-ui';
  ctx.fillText('You defeated the Ash Monarch and restored the Ashen Atlas.', canvas.width / 2, 280);

  drawButton('Play Again', canvas.width / 2 - 120, 420, 240, 60, '#ff6b35', '#fff', () => {
    startNewRun();
  });
}

function drawButton(text, x, y, w, h, bgColor, textColor, onClick) {
  const hovered = mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  ctx.fillStyle = hovered ? lightenColor(bgColor, 25) : bgColor;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = hovered ? 2 : 1;
  ctx.strokeRect(x, y, w, h);

  ctx.fillStyle = textColor;
  ctx.font = 'bold 16px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2);
  ctx.textBaseline = 'alphabetic';

  if (hovered && mouse.clicked) {
    onClick();
  }
}

function drawDeckOverlay() {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#181226';
  ctx.fillRect(100, 60, 1080, 600);
  ctx.strokeStyle = '#4a3f63';
  ctx.lineWidth = 3;
  ctx.strokeRect(100, 60, 1080, 600);

  ctx.fillStyle = '#ff6b35';
  ctx.font = 'bold 28px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(`Your Deck (${run.deck.length} cards)`, canvas.width / 2, 110);

  let col = 0, row = 0;
  const startX = 140;
  const startY = 140;
  const cardW = 140;
  const cardH = 190;

  run.deck.slice(0, 15).forEach((cardId, i) => {
    col = i % 5;
    row = Math.floor(i / 5);
    const cx = startX + col * 190;
    const cy = startY + row * 210;
    const card = CARDS[cardId];
    if (!card) return;

    ctx.fillStyle = card.color || '#272238';
    ctx.fillRect(cx, cy, cardW, cardH);
    ctx.strokeStyle = '#4a3f63';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx, cy, cardW, cardH);

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(card.name, cx + cardW / 2, cy + 25);

    ctx.font = '11px system-ui';
    wrapText(ctx, card.text, cx + 10, cy + 55, cardW - 20, 15);
  });

  drawButton('Close Deck', canvas.width / 2 - 70, 595, 140, 45, '#dc2626', '#fff', () => {
    combat.viewingDeck = false;
  });
}

function wrapText(context, text, x, y, maxWidth, lineHeight) {
  if (!text) return;
  const words = text.split(' ');
  let line = '';
  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    const metrics = context.measureText(testLine);
    if (metrics.width > maxWidth && n > 0) {
      context.fillText(line, x, y);
      line = words[n] + ' ';
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  context.fillText(line, x, y);
}

function lightenColor(col, percent) {
  return col; // simple fallback
}

// --- URL Shot Modes for Screenshots ---
function applyShotMode() {
  if (!urlParams.has('shot')) return;
  const shot = urlParams.get('shot');

  if (shot === 'combat') {
    startNewRun();
    startCombat('combat');
    combat.energy = 2;
    combat.block = 8;
  } else if (shot === 'map') {
    startNewRun();
    run.floor = 5;
    run.gold = 240;
    run.relics = ['ember-core', 'sturdy-shield'];
    generateMap();
    state = 'map';
  } else if (shot === 'reward') {
    startNewRun();
    startCombat('elite');
    // Force win trigger reward
    combat.enemies = [];
    triggerReward();
  } else if (shot === 'boss') {
    startNewRun();
    run.floor = 12;
    generateMap();
    startCombat('boss');
  }
}

applyShotMode();

// Main Game Loop
function loop() {
  draw();
  mouse.clicked = false;
  mouse.rightClicked = false;
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
