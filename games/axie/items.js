// Axie Pals – data: levels, colours, food, things (toys, decor, clothes), birthday gifts.

// How hard it is to grow up.
// mult = how fast needs go down. hours = real hours per birthday.
// floor = needs never drop below this while you're away (gentle: never worse than sulky).
// grow = when growing counts: always / average need ok / every need ok.
export const LEVELS = {
  easy: { id: 'easy', name: 'Easy', icon: '🐣', mult: 1, hours: 24, floor: 22, grow: 'always', sick: 0.4 },
  medium: { id: 'medium', name: 'Medium', icon: '🐥', mult: 1.4, hours: 48, floor: 15, grow: 'average', sick: 1 },
  hard: { id: 'hard', name: 'Hard', icon: '🦅', mult: 2, hours: 72, floor: 8, grow: 'all', sick: 1.6 },
};

// ---------- Kinds of pet ----------
// home: tank (water), room (inside), garden. move: swim or walk. arrive: egg or box.
// mouth = where food goes (pet's own coordinates, facing right), for eating.
export const SPECIES = {
  axolotl: { id: 'axolotl', size: 1, name: 'Axolotl', baby: 'Baby axolotl', icon: '🦎', home: 'tank', move: 'swim', arrive: 'egg', speed: 1, mouth: [34, 8], hungry: '🪱' },
  dog: { id: 'dog', size: 1.4, name: 'Dog', baby: 'Puppy', icon: '🐶', home: 'room', move: 'walk', arrive: 'box', speed: 1.25, mouth: [86, -22], hungry: '🦴' },
  cat: { id: 'cat', size: 1.4, name: 'Cat', baby: 'Kitten', icon: '🐱', home: 'room', move: 'walk', arrive: 'box', speed: 1.1, mouth: [78, -24], hungry: '🐟' },
  tortoise: { id: 'tortoise', size: 1.55, name: 'Tortoise', baby: 'Baby tortoise', icon: '🐢', home: 'garden', move: 'walk', arrive: 'egg', speed: 0.4, mouth: [84, 8], hungry: '🥬' },
};
export const speciesOf = p => SPECIES[p?.species] || SPECIES.axolotl;
export const MAX_PETS = 4;

export const COLOURS = [
  { id: 'pink', name: 'Pink', body: '#ffb8cc', belly: '#ffd9e3', gill: '#ff4f86', dark: '#e0708f' },
  { id: 'gold', name: 'Gold', body: '#ffe08a', belly: '#fff1c4', gill: '#ff8a3d', dark: '#d9a93f' },
  { id: 'blue', name: 'Blue', body: '#a8d8ff', belly: '#d8eeff', gill: '#4f6dff', dark: '#6b9fd1' },
  { id: 'white', name: 'Pearl', body: '#f6efff', belly: '#ffffff', gill: '#ff6fa6', dark: '#c9b8dd' },
  { id: 'green', name: 'Glow', body: '#bdf5a8', belly: '#e2ffd6', gill: '#22c26a', dark: '#7fc46a' },
  { id: 'wild', name: 'Wild', body: '#8d7a66', belly: '#b5a28c', gill: '#b34a73', dark: '#5e4f40', spots: true },
];

// Coats / shells for the other pets. gill = the accent colour (ears, nose, stripes...).
export const COLOURS_BY = {
  axolotl: COLOURS,
  dog: [
    { id: 'golden', name: 'Golden', body: '#e8b86d', belly: '#fbe8c6', gill: '#b9793c', dark: '#9b6630' },
    { id: 'choc', name: 'Chocolate', body: '#8a5a3c', belly: '#c79a74', gill: '#5e3a24', dark: '#4a2c1a' },
    { id: 'black', name: 'Black', body: '#3d3638', belly: '#c99a6a', gill: '#2a2426', dark: '#1d191a' },
    { id: 'snow', name: 'White', body: '#f5f1ea', belly: '#ffffff', gill: '#d9cfc2', dark: '#b8ab9b' },
    { id: 'dotty', name: 'Dotty', body: '#f7f4ef', belly: '#ffffff', gill: '#2d2a2b', dark: '#b9b2a8', spots: true },
    { id: 'husky', name: 'Husky', body: '#8e98a6', belly: '#f2f4f7', gill: '#5d6672', dark: '#4b535e' },
  ],
  cat: [
    { id: 'ginger', name: 'Ginger', body: '#f2a65a', belly: '#fde3c4', gill: '#c96f2a', dark: '#a85a1f', stripes: true },
    { id: 'midnight', name: 'Black', body: '#35303a', belly: '#4a4450', gill: '#1f1b23', dark: '#17141a' },
    { id: 'smoky', name: 'Grey', body: '#9aa0aa', belly: '#d9dce1', gill: '#6c727c', dark: '#555a63' },
    { id: 'cream', name: 'White', body: '#f7f2ea', belly: '#ffffff', gill: '#e3d6c3', dark: '#bfb2a0' },
    { id: 'tabby', name: 'Tabby', body: '#b59a78', belly: '#ecdcc4', gill: '#6e5843', dark: '#5a4634', stripes: true },
    { id: 'patchy', name: 'Patchy', body: '#faf6f0', belly: '#ffffff', gill: '#e08a3c', dark: '#3a3133', spots: true },
  ],
  tortoise: [
    { id: 'leaf', name: 'Leafy', body: '#a9bf7a', belly: '#d8e2b8', gill: '#5f8a3a', dark: '#3f5e26' },
    { id: 'conker', name: 'Conker', body: '#c4a27a', belly: '#e6d3b6', gill: '#8a5e36', dark: '#5e3e22' },
    { id: 'olive', name: 'Olive', body: '#b5ad78', belly: '#e0dab4', gill: '#7a7136', dark: '#524b22' },
    { id: 'sandy', name: 'Sandy', body: '#e3cf9e', belly: '#f4e8c8', gill: '#b89650', dark: '#86692e' },
    { id: 'star', name: 'Star', body: '#c9b98a', belly: '#ebe2c4', gill: '#3b3326', dark: '#2a241b', spots: true },
    { id: 'jade', name: 'Jade', body: '#8fc4a4', belly: '#cde6d6', gill: '#3f8a66', dark: '#2a5e45' },
  ],
};
export const coloursFor = sp => COLOURS_BY[sp] || COLOURS;

export const NAMES_BY = {
  dog: ['Biscuit', 'Buddy', 'Max', 'Daisy', 'Pickle', 'Rolo', 'Bella', 'Scout', 'Waffles', 'Teddy'],
  cat: ['Whiskers', 'Luna', 'Mittens', 'Pumpkin', 'Socks', 'Tiger', 'Misty', 'Ziggy', 'Nala', 'Pudding'],
  tortoise: ['Shelly', 'Speedy', 'Tank', 'Pebble', 'Crush', 'Myrtle', 'Sheldon', 'Dot', 'Toffee', 'Leafy'],
};
export const NAMES = ['Noodle', 'Bubbles', 'Gilly', 'Squiggle', 'Pinky', 'Wiggles', 'Lottie', 'Axel', 'Splash', 'Mochi', 'Pip', 'Ziggy'];

// food: how full. fun: happy boost. treat: too many = tummy ache.
const CAKE = { id: 'cake', icon: '🧁', food: 10, fun: 18, treat: true };
export const FOODS_BY = {
  axolotl: [
    { id: 'worm', icon: '🪱', food: 30, fun: 2 },
    { id: 'shrimp', icon: '🦐', food: 25, fun: 5 },
    { id: 'pellet', icon: '🟤', food: 20, fun: 0 },
    CAKE,
  ],
  dog: [
    { id: 'biscuit', icon: '🍪', food: 25, fun: 4 },
    { id: 'bone', icon: '🦴', food: 20, fun: 10 },
    { id: 'meat', icon: '🍖', food: 32, fun: 3 },
    CAKE,
  ],
  cat: [
    { id: 'fish', icon: '🐟', food: 30, fun: 4 },
    { id: 'milk', icon: '🥛', food: 18, fun: 8 },
    { id: 'kibble', icon: '🟤', food: 22, fun: 0 },
    CAKE,
  ],
  tortoise: [
    { id: 'lettuce', icon: '🥬', food: 30, fun: 2 },
    { id: 'strawberry', icon: '🍓', food: 15, fun: 10 },
    { id: 'dandelion', icon: '🌼', food: 20, fun: 6 },
    CAKE,
  ],
};
export const foodsFor = sp => FOODS_BY[sp] || FOODS_BY.axolotl;
// every food (for checking what friends send)
export const FOODS = [...new Map(Object.values(FOODS_BY).flat().map(f => [f.id, f])).values()];

// Things. kind: toy (moves, pet plays), decor (sits on the floor), float (on top of the water),
// friend (moves by itself), wear (hat/face/neck slot).
export const ITEMS = {
  ball: { icon: '⚽', kind: 'toy', size: 50 },
  duck: { icon: '🦆', kind: 'float', size: 56 },
  castle: { icon: '🏰', kind: 'decor', size: 120 },
  shell: { icon: '🐚', kind: 'decor', size: 58 },
  chest: { icon: '🧰', kind: 'decor', size: 78 },
  rocket: { icon: '🚀', kind: 'decor', size: 80, tilt: -0.8 },
  plant: { icon: '🌿', kind: 'decor', size: 100 },
  coral: { icon: '🪸', kind: 'decor', size: 92 },
  rock: { icon: '🪨', kind: 'decor', size: 82 },
  mushroom: { icon: '🍄', kind: 'decor', size: 70 },
  balloon: { icon: '🎈', kind: 'float', size: 54 },
  bubbler: { icon: '🫧', kind: 'decor', size: 50, bubbles: true },
  crab: { icon: '🦀', kind: 'friend', size: 62, walks: true },
  fish: { icon: '🐠', kind: 'friend', size: 60, swims: true },
  snail: { icon: '🐌', kind: 'friend', size: 54, walks: true, slow: true },
  tulip: { icon: '🌷', kind: 'decor', size: 56 },
  anchor: { icon: '⚓', kind: 'decor', size: 80 },
  vase: { icon: '🏺', kind: 'decor', size: 60 },
  statue: { icon: '🗿', kind: 'decor', size: 76 },
  ship: { icon: '🚢', kind: 'decor', size: 96, tilt: 0.25 },
  house: { icon: '🏡', kind: 'decor', size: 84 },
  gem: { icon: '💎', kind: 'decor', size: 48 },
  sunflower: { icon: '🌻', kind: 'decor', size: 70 },
  ufo: { icon: '🛸', kind: 'decor', size: 76 },
  trophy: { icon: '🏆', kind: 'decor', size: 62 },
  ring: { icon: '🛟', kind: 'float', size: 50 },
  lotus: { icon: '🪷', kind: 'float', size: 48 },
  boat: { icon: '⛵', kind: 'float', size: 60 },
  turtle: { icon: '🐢', kind: 'friend', size: 50, walks: true, slow: true },
  shrimpy: { icon: '🦐', kind: 'friend', size: 34, walks: true },
  octopus: { icon: '🐙', kind: 'friend', size: 52, swims: true },
  puffer: { icon: '🐡', kind: 'friend', size: 44, swims: true },
  // things for inside / the garden
  bed: { icon: '🛏️', kind: 'decor', size: 86, home: 'land' },
  pot: { icon: '🪴', kind: 'decor', size: 72, home: 'land' },
  yarn: { icon: '🧶', kind: 'decor', size: 46, home: 'land' },
  bonetoy: { icon: '🦴', kind: 'decor', size: 46, home: 'land' },
  sofa: { icon: '🛋️', kind: 'decor', size: 110, home: 'land' },
  lamp: { icon: '🪔', kind: 'decor', size: 50, home: 'land' },
  log: { icon: '🪵', kind: 'decor', size: 70, home: 'land' },
  butterfly: { icon: '🦋', kind: 'friend', size: 38, swims: true, home: 'land' },
  bee: { icon: '🐝', kind: 'friend', size: 32, swims: true, home: 'land' },
  bird: { icon: '🐦', kind: 'friend', size: 40, swims: true, home: 'land' },
  mouse: { icon: '🐭', kind: 'friend', size: 36, walks: true, home: 'land' },
  ladybird: { icon: '🐞', kind: 'friend', size: 30, walks: true, slow: true, home: 'land' },
  hedgehog: { icon: '🦔', kind: 'friend', size: 44, walks: true, slow: true, home: 'land' },
  bunny: { icon: '🐇', kind: 'friend', size: 48, walks: true, home: 'land' },
  tophat: { icon: '🎩', kind: 'wear', slot: 'hat' },
  crown: { icon: '👑', kind: 'wear', slot: 'hat' },
  cap: { icon: '🧢', kind: 'wear', slot: 'hat' },
  party: { icon: '🥳', kind: 'wear', slot: 'hat', drawn: 'party' },
  sunhat: { icon: '👒', kind: 'wear', slot: 'hat' },
  grad: { icon: '🎓', kind: 'wear', slot: 'hat' },
  berry: { icon: '🍓', kind: 'wear', slot: 'hat' },
  bow: { icon: '🎀', kind: 'wear', slot: 'hat' },
  flower: { icon: '🌸', kind: 'wear', slot: 'hat' },
  cherry: { icon: '🍒', kind: 'wear', slot: 'hat' },
  frog: { icon: '🐸', kind: 'wear', slot: 'hat' },
  donut: { icon: '🍩', kind: 'wear', slot: 'hat' },
  unicorn: { icon: '🦄', kind: 'wear', slot: 'hat' },
  starhat: { icon: '🌟', kind: 'wear', slot: 'hat' },
  goggles: { icon: '🥽', kind: 'wear', slot: 'face' },
  snorkel: { icon: '🤿', kind: 'wear', slot: 'face' },
  lei: { icon: '🌺', kind: 'wear', slot: 'neck' },
  bell: { icon: '🔔', kind: 'wear', slot: 'neck' },
  guitar: { icon: '🎸', kind: 'wear', slot: 'back' },
  jetpack: { icon: '🚀', kind: 'wear', slot: 'back' },
  shades: { icon: '🕶️', kind: 'wear', slot: 'face' },
  glasses: { icon: '👓', kind: 'wear', slot: 'face' },
  heartspecs: { icon: '💗', kind: 'wear', slot: 'face', drawn: 'hearts' },
  starspecs: { icon: '⭐', kind: 'wear', slot: 'face', drawn: 'stars' },
  scarf: { icon: '🧣', kind: 'wear', slot: 'neck', drawn: 'scarf' },
  tie: { icon: '🎀', kind: 'wear', slot: 'neck', drawn: 'bowtie' },
  necklace: { icon: '📿', kind: 'wear', slot: 'neck', drawn: 'pearls' },
  medal: { icon: '🏅', kind: 'wear', slot: 'neck', drawn: 'medal' },
  cape: { icon: '🦸', kind: 'wear', slot: 'back', drawn: 'cape' },
  wings: { icon: '🧚', kind: 'wear', slot: 'back', drawn: 'wings' },
  backpack: { icon: '🎒', kind: 'wear', slot: 'back', drawn: 'backpack' },
  balloonb: { icon: '🎈', kind: 'wear', slot: 'back', drawn: 'balloon' },
};

// One present per birthday, in this order. After the list: a bag of coins.
export const GIFTS = ['ball', 'castle', 'tophat', 'shell', 'shades', 'duck', 'bow', 'rocket', 'crown', 'balloon', 'chest', 'party'];
export const GIFTS_LAND = ['ball', 'bed', 'tophat', 'yarn', 'shades', 'pot', 'bow', 'rocket', 'crown', 'balloon', 'chest', 'party'];

// Which things go in which home. Things marked home:'land' are for the room / garden;
// these are water only; everything else goes anywhere.
const WATER_ONLY = new Set(['duck', 'shell', 'coral', 'bubbler', 'crab', 'fish', 'anchor', 'ship', 'ring', 'lotus', 'boat', 'turtle', 'shrimpy', 'octopus', 'puffer']);
export function itemFits(id, home) {
  const it = ITEMS[id];
  if (!it) return false;
  if (it.kind === 'wear') return true;
  if (home === 'tank') return it.home !== 'land';
  return !WATER_ONLY.has(id);
}

// Things you can buy with coins. age = which birthday it shows up in the shop.
export const SHOP = [
  { id: 'rock', price: 15, age: 0 },
  { id: 'plant', price: 15, age: 0 },
  { id: 'coral', price: 25, age: 1 },
  { id: 'mushroom', price: 25, age: 1 },
  { id: 'snail', price: 50, age: 1 },
  { id: 'tulip', price: 25, age: 2 },
  { id: 'anchor', price: 30, age: 2 },
  { id: 'bubbler', price: 50, age: 3 },
  { id: 'crab', price: 60, age: 3 },
  { id: 'ring', price: 35, age: 3 },
  { id: 'vase', price: 35, age: 4 },
  { id: 'shrimpy', price: 55, age: 4 },
  { id: 'fish', price: 70, age: 5 },
  { id: 'lotus', price: 35, age: 5 },
  { id: 'statue', price: 50, age: 6 },
  { id: 'ship', price: 70, age: 6 },
  { id: 'boat', price: 50, age: 6 },
  { id: 'turtle', price: 80, age: 7 },
  { id: 'house', price: 60, age: 7 },
  { id: 'gem', price: 60, age: 8 },
  { id: 'sunflower', price: 40, age: 8 },
  { id: 'octopus', price: 90, age: 8 },
  { id: 'ufo', price: 80, age: 9 },
  { id: 'puffer', price: 90, age: 9 },
  { id: 'trophy', price: 80, age: 10 },
  // inside / garden things
  { id: 'bonetoy', price: 15, age: 0 },
  { id: 'pot', price: 25, age: 1 },
  { id: 'ladybird', price: 40, age: 2 },
  { id: 'log', price: 30, age: 3 },
  { id: 'butterfly', price: 50, age: 3 },
  { id: 'lamp', price: 35, age: 4 },
  { id: 'mouse', price: 55, age: 5 },
  { id: 'bee', price: 50, age: 6 },
  { id: 'sofa', price: 80, age: 7 },
  { id: 'hedgehog', price: 80, age: 8 },
  { id: 'bird', price: 80, age: 9 },
  { id: 'bunny', price: 90, age: 10 },
];

// Growing up: name + size by age (birthdays).
export function stageOf(age, sp) {
  if (sp && sp !== 'axolotl') {
    const S = SPECIES[sp];
    if (age < 3) return { name: S.baby, icon: '🍼', scale: 0.7 + age * 0.04 };
    if (age < 6) return { name: 'Young ' + S.name.toLowerCase(), icon: '🧒', scale: 0.84 };
    if (age < 9) return { name: 'Big ' + S.name.toLowerCase(), icon: '🧑', scale: 0.95 };
    return { name: 'Grown-up ' + S.name.toLowerCase(), icon: '⭐', scale: 1.05 };
  }
  if (age < 1) return { name: 'Baby', icon: '🍼', scale: 0.62 };
  if (age < 3) return { name: 'Little', icon: '🐣', scale: 0.72 };
  if (age < 6) return { name: 'Kid', icon: '🧒', scale: 0.84 };
  if (age < 9) return { name: 'Big kid', icon: '🧑', scale: 0.95 };
  return { name: 'Grown-up', icon: '⭐', scale: 1.05 };
}

// ---------- Wardrobe ----------
// Tabs in the wardrobe.
export const SLOTS = [
  { id: 'hat', icon: '🎩', name: 'Hats' },
  { id: 'face', icon: '👓', name: 'Glasses' },
  { id: 'neck', icon: '🧣', name: 'Neck' },
  { id: 'back', icon: '🎒', name: 'Back' },
  { id: 'pattern', icon: '✨', name: 'Patterns' },
  { id: 'colour', icon: '🎨', name: 'Colour' },
  { id: 'outfits', icon: '⭐', name: 'Outfits' },
];

// Clothes: price + which birthday they show up. null = birthday present only 🎂.
export const WARDROBE = {
  tophat: null, crown: null, party: null, bow: null, shades: null,
  cap: { price: 30, age: 0 }, glasses: { price: 30, age: 0 },
  flower: { price: 25, age: 1 }, scarf: { price: 35, age: 1 },
  berry: { price: 30, age: 2 }, tie: { price: 35, age: 2 },
  sunhat: { price: 35, age: 3 }, backpack: { price: 45, age: 3 },
  cherry: { price: 35, age: 4 }, heartspecs: { price: 40, age: 4 }, necklace: { price: 45, age: 4 },
  starspecs: { price: 40, age: 5 }, goggles: { price: 45, age: 5 }, lei: { price: 40, age: 5 },
  grad: { price: 45, age: 6 }, medal: { price: 50, age: 6 },
  frog: { price: 45, age: 7 }, snorkel: { price: 50, age: 7 }, cape: { price: 60, age: 7 },
  donut: { price: 45, age: 8 }, bell: { price: 40, age: 8 },
  unicorn: { price: 60, age: 9 }, wings: { price: 80, age: 9 },
  balloonb: { price: 40, age: 10 }, guitar: { price: 70, age: 10 },
  starhat: { price: 60, age: 11 }, jetpack: { price: 90, age: 11 },
};

// Patterns painted on the body. Owned as 'pat-<id>'.
export const PATTERNS = {
  spots: { icon: '🔵', price: 40, age: 0 },
  stripes: { icon: '🦓', price: 40, age: 2 },
  hearts: { icon: '💕', price: 50, age: 4 },
  stars: { icon: '🌟', price: 50, age: 6 },
  sparkle: { icon: '✨', price: 60, age: 7 },
  zigzag: { icon: '⚡', price: 55, age: 8 },
  leopard: { icon: '🐆', price: 60, age: 9 },
  rainbow: { icon: '🌈', price: 80, age: 10 },
  galaxy: { icon: '🌌', price: 90, age: 11 },
};

// Changing colour: each new colour costs this (owned colours are free to swap).
export const COLOUR_PRICE = 60;
export const COLOUR_AGE = 2;
export const OUTFIT_SLOTS = 3;

// ---------- Coins ----------
// Coins are kept small on purpose: things come with birthdays, coins just help a bit.
export const COINS = {
  careDay: 12,      // most coins a day from feeding, scooping and scrubbing
  gamesPaid: 3,     // bubble pop games a day that pay
  gameMax: 10,      // most coins from one bubble pop game (1 per 3 bubbles)
  daily: 5,         // hello bonus, once a day
  birthday: 15,     // extra coins at each birthday party
};

// Everything that shows up in the shop / wardrobe at this birthday (icons).
export function newAt(age, home = 'tank') {
  const out = SHOP.filter(s => s.age === age && itemFits(s.id, home)).map(s => ITEMS[s.id].icon);
  for (const [id, w] of Object.entries(WARDROBE)) if (w && w.age === age) out.push(ITEMS[id].icon);
  for (const p of Object.values(PATTERNS)) if (p.age === age) out.push(p.icon);
  if (age === COLOUR_AGE) out.push('🎨');
  return out;
}
