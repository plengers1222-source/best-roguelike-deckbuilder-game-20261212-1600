export const CARDS = {
  'ember-jab': {
    id: 'ember-jab',
    name: 'Ember Jab',
    cost: 1,
    type: 'attack',
    rarity: 'starter',
    text: 'Deal 6 damage.',
    color: '#ff6b35',
    dmg: 6
  },
  'cinder-guard': {
    id: 'cinder-guard',
    name: 'Cinder Guard',
    cost: 1,
    type: 'skill',
    rarity: 'starter',
    text: 'Gain 5 Block.',
    color: '#3b82f6',
    block: 5
  },
  'lantern-flare': {
    id: 'lantern-flare',
    name: 'Lantern Flare',
    cost: 2,
    type: 'attack',
    rarity: 'starter',
    text: 'Deal 9 damage. Apply 1 Vulnerable.',
    color: '#f59e0b',
    dmg: 9,
    vulnerable: 1
  },
  'ash-step': {
    id: 'ash-step',
    name: 'Ash Step',
    cost: 1,
    type: 'skill',
    rarity: 'starter',
    text: 'Gain 4 Block. Draw 1 card.',
    color: '#6366f1',
    block: 4,
    draw: 1
  },
  'spark-strike': {
    id: 'spark-strike',
    name: 'Spark Strike',
    cost: 0,
    type: 'attack',
    rarity: 'common',
    text: 'Deal 4 damage.',
    color: '#ef4444',
    dmg: 4
  },
  'flame-burst': {
    id: 'flame-burst',
    name: 'Flame Burst',
    cost: 2,
    type: 'attack',
    rarity: 'common',
    text: 'Deal 14 damage.',
    color: '#dc2626',
    dmg: 14
  },
  'smoke-veil': {
    id: 'smoke-veil',
    name: 'Smoke Veil',
    cost: 1,
    type: 'skill',
    rarity: 'common',
    text: 'Gain 7 Block. Apply 1 Weak.',
    color: '#475569',
    block: 7,
    weak: 1
  },
  'blazing-sweep': {
    id: 'blazing-sweep',
    name: 'Blazing Sweep',
    cost: 2,
    type: 'attack',
    rarity: 'common',
    text: 'Deal 8 damage to ALL enemies.',
    color: '#ea580c',
    dmg: 8,
    aoe: true
  },
  'rapid-flurry': {
    id: 'rapid-flurry',
    name: 'Rapid Flurry',
    cost: 1,
    type: 'attack',
    rarity: 'common',
    text: 'Deal 3 damage 3 times.',
    color: '#d97706',
    dmg: 3,
    hits: 3
  },
  'toxic-spore': {
    id: 'toxic-spore',
    name: 'Toxic Spore',
    cost: 1,
    type: 'skill',
    rarity: 'common',
    text: 'Apply 5 Poison.',
    color: '#10b981',
    poison: 5
  },
  'focus-mind': {
    id: 'focus-mind',
    name: 'Focus Mind',
    cost: 1,
    type: 'skill',
    rarity: 'common',
    text: 'Draw 2 cards.',
    color: '#06b6d4',
    draw: 2
  },
  'fuel-fire': {
    id: 'fuel-fire',
    name: 'Fuel Fire',
    cost: 0,
    type: 'skill',
    rarity: 'uncommon',
    text: 'Gain 1 Energy.',
    color: '#eab308',
    energy: 1
  },
  'magma-shield': {
    id: 'magma-shield',
    name: 'Magma Shield',
    cost: 2,
    type: 'skill',
    rarity: 'uncommon',
    text: 'Gain 12 Block. Draw 1 card.',
    color: '#2563eb',
    block: 12,
    draw: 1
  },
  'venom-slice': {
    id: 'venom-slice',
    name: 'Venom Slice',
    cost: 1,
    type: 'attack',
    rarity: 'uncommon',
    text: 'Deal 7 damage. Apply 3 Poison.',
    color: '#059669',
    dmg: 7,
    poison: 3
  },
  'inferno-stance': {
    id: 'inferno-stance',
    name: 'Inferno Stance',
    cost: 1,
    type: 'power',
    rarity: 'uncommon',
    text: 'Gain 2 Strength.',
    color: '#b91c1c',
    strength: 2
  },
  'ash-storm': {
    id: 'ash-storm',
    name: 'Ash Storm',
    cost: 2,
    type: 'attack',
    rarity: 'uncommon',
    text: 'Deal 6 damage to ALL enemies twice.',
    color: '#c2410c',
    dmg: 6,
    hits: 2,
    aoe: true
  },
  'weaken-resolve': {
    id: 'weaken-resolve',
    name: 'Weaken Resolve',
    cost: 1,
    type: 'skill',
    rarity: 'uncommon',
    text: 'Apply 2 Vulnerable and 2 Weak.',
    color: '#7c3aed',
    vulnerable: 2,
    weak: 2
  },
  'phoenix-tear': {
    id: 'phoenix-tear',
    name: "Phoenix's Tear",
    cost: 1,
    type: 'skill',
    rarity: 'rare',
    text: 'Heal 8 HP. Exhaust.',
    color: '#db2777',
    heal: 8,
    exhaust: true
  },
  'cataclysm': {
    id: 'cataclysm',
    name: 'Cataclysm',
    cost: 3,
    type: 'attack',
    rarity: 'rare',
    text: 'Deal 25 damage to ALL enemies.',
    color: '#991b1b',
    dmg: 25,
    aoe: true
  },
  'soul-forge': {
    id: 'soul-forge',
    name: 'Soul Forge',
    cost: 2,
    type: 'power',
    rarity: 'rare',
    text: 'Gain 4 Strength.',
    color: '#7f1d1d',
    strength: 4
  }
};

export const STARTER_DECK = [
  'ember-jab', 'ember-jab', 'ember-jab', 'ember-jab',
  'cinder-guard', 'cinder-guard', 'cinder-guard', 'cinder-guard',
  'lantern-flare',
  'ash-step'
];

export const ENEMIES = [
  {
    id: 'ash-hound',
    name: 'Ash Hound',
    hp: [28, 36],
    color: '#f97316',
    shape: 'hound',
    moves: [
      { kind: 'attack', amount: 7, label: 'Bite' },
      { kind: 'attack', amount: 4, label: 'Quick Scratch' },
      { kind: 'block', amount: 5, label: 'Crouch' }
    ]
  },
  {
    id: 'ember-wisp',
    name: 'Ember Wisp',
    hp: [22, 30],
    color: '#fbbf24',
    shape: 'wisp',
    moves: [
      { kind: 'attack', amount: 6, label: 'Spark' },
      { kind: 'debuff', amount: 1, label: 'Singed (Weak 1)' },
      { kind: 'attack', amount: 9, label: 'Flare' }
    ]
  },
  {
    id: 'cinder-brute',
    name: 'Cinder Brute',
    hp: [45, 55],
    color: '#ea580c',
    shape: 'brute',
    moves: [
      { kind: 'attack', amount: 12, label: 'Heavy Smash' },
      { kind: 'block', amount: 8, label: 'Stone Wall' },
      { kind: 'buff', amount: 2, label: 'Enrage (+2 Str)' }
    ]
  },
  {
    id: 'crag-spider',
    name: 'Crag Spider',
    hp: [35, 42],
    color: '#10b981',
    shape: 'spider',
    moves: [
      { kind: 'attack', amount: 5, label: 'Venom Fang' },
      { kind: 'debuff', amount: 3, label: 'Venom Spat' },
      { kind: 'attack', amount: 8, label: 'Web Strike' }
    ]
  },
  {
    id: 'obsidian-golem',
    name: 'Obsidian Golem',
    hp: [60, 75],
    color: '#334155',
    shape: 'golem',
    moves: [
      { kind: 'attack', amount: 15, label: 'Crush' },
      { kind: 'block', amount: 12, label: 'Fortify' },
      { kind: 'attack', amount: 10, label: 'Tremor' }
    ]
  },
  {
    id: 'soot-moth',
    name: 'Soot Moth',
    hp: [30, 38],
    color: '#a855f7',
    shape: 'moth',
    moves: [
      { kind: 'debuff', amount: 2, label: 'Dust Cloud' },
      { kind: 'attack', amount: 7, label: 'Flutter Strike' },
      { kind: 'block', amount: 6, label: 'Cocoon' }
    ]
  },
  {
    id: 'magma-beast',
    name: 'Magma Beast',
    hp: [50, 65],
    color: '#dc2626',
    shape: 'beast',
    moves: [
      { kind: 'attack', amount: 14, label: 'Lava Claw' },
      { kind: 'buff', amount: 3, label: 'Boil' },
      { kind: 'attack', amount: 8, label: 'Heat Wave' }
    ]
  }
];

export const ELITES = [
  {
    id: 'flame-stalker',
    name: 'Flame Stalker',
    hp: [90, 110],
    color: '#ef4444',
    shape: 'beast',
    moves: [
      { kind: 'attack', amount: 18, label: 'Blazing Rend' },
      { kind: 'buff', amount: 3, label: 'Infernal Aura' },
      { kind: 'attack', amount: 8, label: 'Triple Slash' }
    ]
  },
  {
    id: 'basalt-colossus',
    name: 'Basalt Colossus',
    hp: [110, 130],
    color: '#475569',
    shape: 'golem',
    moves: [
      { kind: 'attack', amount: 22, label: 'Shatter Earth' },
      { kind: 'block', amount: 20, label: 'Magma Armor' },
      { kind: 'debuff', amount: 2, label: 'Magma Curse' }
    ]
  }
];

export const BOSS = {
  id: 'ash-monarch',
  name: 'Ash Monarch',
  hp: [150, 150],
  color: '#991b1b',
  shape: 'golem',
  moves: [
    { kind: 'attack', amount: 24, label: 'Cataclysmic Slam' },
    { kind: 'buff', amount: 4, label: 'Royal Wrath (+4 Str)' },
    { kind: 'attack', amount: 12, label: 'Ash Storm Burst' },
    { kind: 'block', amount: 15, label: 'Obsidian Shell' }
  ]
};

export const RELICS = [
  {
    id: 'ember-core',
    name: 'Ember Core',
    text: 'Start each combat with +1 Energy on turn 1.'
  },
  {
    id: 'phoenix-feather',
    name: "Phoenix's Feather",
    text: 'Heal 6 HP after every combat.'
  },
  {
    id: 'sturdy-shield',
    name: 'Sturdy Buckler',
    text: 'Start every combat with 5 Block.'
  },
  {
    id: 'obsidian-shard',
    name: 'Obsidian Shard',
    text: 'Gain +1 Strength throughout the run.'
  },
  {
    id: 'wind-charm',
    name: 'Wind Charm',
    text: 'Draw 2 extra cards on turn 1 of combat.'
  },
  {
    id: 'golden-chalice',
    name: 'Golden Chalice',
    text: 'Gain +30 Gold after every combat.'
  }
];
