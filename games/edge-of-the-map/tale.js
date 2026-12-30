// The Edge of the Map: the rest of the story (pages 2 to 7, the rides and the ending).
// Same rules as story.js: short sentences, **bold** for words that matter, funny wrong answers with a hint.
const CW = 'wren';
const L = { eyes: 'big', mouth: 'smile' };

export const MORE_PEOPLE = {
  // town
  bun: { name: 'Bun', x: 10.6, z: 11.6, ry: -2.4, col: 0xfff0d0, trim: 0xf0483e, look: { ...L, body: 'round', hat: 'beanie', nose: 'button', brows: 'thin' } },
  fitz: { name: 'Fitz', x: 40.4, z: 9.4, ry: 3, col: 0x8a5bd0, trim: 0xffb52b, look: { body: 'tall', eyes: 'one', mouth: 'grin', goggles: 1, top: 'tuft' } },
  dot: { name: 'Dot', x: -4, z: 17, ry: 0, col: 0xff6fa8, trim: 0x2f7fe0, s: 0.75, look: { ...L, body: 'small', top: 'feelers' }, walk: [-4.5, 17, 1.8, 1.3] },
  rosa: { name: 'Rosa', x: 58.6, z: -30, ry: -0.6, col: 0xf0705a, trim: 0x2f7fe0, look: { ...L, body: 'round', hat: 'tophat', scarf: 1, mouth: 'grin' } },
  // far away
  nell: { name: 'Nell', x: -216, z: 26.5, ry: 0.8, col: 0xd98a5a, trim: 0xa45be0, look: { ...L, body: 'tall', scarf: 1, brows: 'thin', nose: 'long' } },
  stretch: { name: 'Stretch', x: -236, z: -30, ry: 0.4, col: 0x4fae6a, trim: 0xff6fa8, s: 1.35, look: { body: 'tall', eyes: 'sleepy', mouth: 'wavy', spots: 1, cheeks: 0 } },
  prof: { name: 'Professor Orbit', x: 104, z: -117.5, ry: 0.5, col: 0xb9a8ff, trim: 0xffd23f, look: { body: 'round', eyes: 'big', mouth: 'oh', brows: 'bushy', goggles: 1, top: 'tuft' } },
  kelp: { name: 'Granny Kelp', x: 231, z: 71, ry: 0.4, col: 0x3fb8a0, trim: 0xff8f2b, look: { ...L, body: 'round', scarf: 1, brows: 'bushy', hat: 'explorer' } },
  twig: { name: 'Twig', x: 296, z: 133, ry: 0.6, col: 0xb98a5a, trim: 0x2fbf71, look: { ...L, body: 'tall', top: 'tuft', mouth: 'grin' } },
  wren2: { name: 'Captain Wren', x: 31.5, z: -11, ry: 0.2, col: 0xe8604a, trim: 0xffd23f, look: { ...L, body: 'drop', goggles: 1, scarf: 1, pack: 1, brows: 'thin', hat: 'explorer' }, if: F => F.done },
  moth2: { name: 'Moth', x: 34.6, z: -9, ry: -0.2, col: 0x5a5278, trim: 0xb9a8ff, s: 0.9, look: { ...L, body: 'small', top: 'feelers', scarf: 1 }, if: F => F.done },
};
const PARROT = { body: 'small', eyes: 'big', nose: 'beak', mouth: 'none', top: 'mohawk', tail: 1, cheeks: 0 };
Object.assign(MORE_PEOPLE, {
  red: { id: 'parrot-red', name: 'Red', x: 285.4, z: 7.6, up: 1.2, ry: 0.2, col: 0xf0483e, trim: 0xffd23f, s: 0.8, look: PARROT },
  green: { id: 'parrot-green', name: 'Green', x: 289, z: 7.6, up: 1.2, ry: 0, col: 0x2fbf71, trim: 0xf0483e, s: 0.8, look: PARROT },
  blue: { id: 'parrot-blue', name: 'Blue', x: 292.6, z: 7.6, up: 1.2, ry: -0.2, col: 0x2f7fe0, trim: 0xffd23f, s: 0.8, look: PARROT },
});
export const ZONE_PEOPLE = { // x, z from the middle of the zone
  grub: { zone: 'mine', name: 'Grub', x: 5, z: -13, ry: 0.4, col: 0x9a8f86, trim: 0xffd23f, look: { body: 'round', eyes: 'dot', mouth: 'grin', nose: 'button', hat: 'beanie', brows: 'bushy' } },
  bubbles: { zone: 'sunken', name: 'Mayor Bubbles', x: 5, z: 4, ry: 0.2, col: 0xb06ae0, trim: 0xffd23f, look: { ...L, body: 'round', spots: 1, scarf: 1, hat: 'tophat' } },
  moth: { zone: 'sky', name: 'Moth', x: 40, z: 0, ry: -0.9, col: 0x5a5278, trim: 0xb9a8ff, s: 0.9, look: { ...L, body: 'small', top: 'feelers', scarf: 1 }, if: F => !F.done },
  moth3: { zone: 'source', name: 'Moth', x: -4.6, z: -24, ry: 0.6, col: 0x5a5278, trim: 0xb9a8ff, s: 0.9, look: { ...L, body: 'small', top: 'feelers', scarf: 1 }, if: F => F.opened && !F.done },
  mim: { zone: 'moon', name: 'Mim', x: 3, z: 9, ry: 0.3, col: 0xf6f0d8, trim: 0x8fd9ea, s: 0.85, look: { ...L, body: 'small', top: 'bear', tail: 1 } },
  wren_: { zone: 'source', name: 'Captain Wren', x: 4.5, z: -20, ry: 0.2, col: 0xe8604a, trim: 0xffd23f, look: { ...L, body: 'drop', goggles: 1, scarf: 1, pack: 1, brows: 'thin', hat: 'explorer' }, if: F => !F.done },
};
export const MORE_PLACES = [
  { id: 'sands', name: 'Dry Sands', x: -210, z: 14, r: 34 }, { id: 'temple', name: 'Sun Temple', x: -294, z: 8, r: 18 }, { id: 'star', name: 'Star Hill', x: 104, z: -118, r: 24 }, { id: 'station', name: 'Station', x: 56, z: -34, r: 12 },
  { id: 'mango', name: 'Mango Isle', x: 235, z: 75, r: 30 }, { id: 'parrot', name: 'Parrot Isle', x: 290, z: 15, r: 25 }, { id: 'nut', name: 'Coconut Isle', x: 300, z: 130, r: 26 }, { id: 'far', name: 'Far Rock', x: 255, z: -120, r: 20 },
  { id: 'zmine', name: 'the Old Mine', x: 2000, z: 0, r: 40 }, { id: 'zsunken', name: 'the Sunken City', x: 4000, z: 0, r: 90, mx: 262, mz: 50 }, { id: 'zsky', name: 'the Sky Islands', x: 6000, z: 0, r: 90, mx: 160, mz: -160 }, { id: 'zmoon', name: 'the Moon', x: 8000, z: 0, r: 90, mx: 300, mz: -190 }, { id: 'zsource', name: 'the Source', x: 10000, z: 0, r: 90, mx: 15, mz: -204 },
];

// one symbol for each page: little line drawings
export const SYMBOLS = {
  1: '<path d="M6 48 22 18l9 15 7-10 16 25z"/>', 2: '<circle cx="30" cy="30" r="10"/><path d="M30 6v8M30 46v8M6 30h8M46 30h8M13 13l6 6M41 41l6 6M47 13l-6 6M19 41l-6 6"/>',
  3: '<path d="M30 52V26M30 26c-4-10-14-10-20-4M30 26c4-10 14-10 20-4M30 26c0-10-6-16-12-17M30 26c0-10 6-16 12-17"/>', 4: '<path d="M30 6 46 24 30 54 14 24zM14 24h32M30 6v48"/>',
  5: '<path d="M16 40a10 10 0 0 1 2-20 14 14 0 0 1 26 2 9 9 0 0 1 0 18z"/>', 6: '<path d="M6 22c8-10 16 10 24 0s16 10 24 0M6 40c8-10 16 10 24 0s16 10 24 0"/>', 7: '<path d="M40 8a24 24 0 1 0 12 34A20 20 0 0 1 40 8z"/>',
};
export const PAGES = {
  1: { title: 'Page 1: Snowy Peaks', lines: ['I have climbed the **highest mountain** there is.', 'From up here I can see the rivers. Every one of them is getting **thinner**.', 'They all come from the **same place**. It is past the edge of the map.', 'I am going to find it. But somebody is **following me**.'] },
  2: { title: 'Page 2: Dry Sands', lines: ['A thousand years ago, this desert was a **lake**. I found shells in the sand.', 'It is **flat land** here, only a little higher than the sea.', 'The water did not run out. It was **shut off**. Somebody closed a door.', 'I heard footsteps behind me again. I left them a sandwich.'] },
  3: { title: 'Page 3: The Hidden Isles', lines: ['Here the beach is **level with the sea**. My boots are wet as I write.', 'The islanders sing an old song: "Two hands to close it. **Two** to open it."', 'Two hands? Or two **people**?', 'The sandwich was gone this morning. There was a thank-you note.'] },
  4: { title: 'Page 4: The Old Mine', lines: ['I am in the deepest hole in the world. **Nowhere is lower** than this.', 'The rock is dry as toast. There should be water dripping everywhere.', 'There are pictures on the wall. A door. A **spring** behind it. Seven signs.', 'I am leaving one sign on each page. **Keep them safe.**'] },
  5: { title: 'Page 5: The Sky Islands', lines: ['Nothing is higher than these islands, except the **moon**.', 'From here I saw it at last. A white mist, far to the **north**.', 'My little shadow is here too. I waved. They hid behind a cloud.', 'I think they might just be **shy**.'] },
  6: { title: 'Page 6: The Sunken City', lines: ['I am **under the waves**, but not as deep as the mine.', 'The first people built this city. They made the door too.', '"The signs go the way **water** goes," says the wall. "From the **top** to the **bottom**."', 'I do not understand it yet. Maybe **you** will.'] },
  7: { title: 'Page 7: The Moon', lines: ['You can see the whole world from here. It is very small, and very **thirsty**.', 'The Source is **north**, past the edge of the map. Take the balloon. Ride the **high** wind and do not turn back.', 'The door needs two people. I have only got me.', 'So I hid these pages for somebody clever and brave. **I am waiting for you.**'] },
};
export const RIDES = [ // name, what it needs (shown once you have it)
  ['balloon', 'Hot air balloon', 'Gas', F => F.fixed, F => F.sawBalloon], ['car', 'Little red car', 'Petrol', F => F.car_ok, F => F.car], ['bike', 'Post bike', 'A chain', F => F.bike_ok, F => F.bike], ['boat', 'Sail boat', 'Cloth', F => F.boat_ok, F => F.boat],
  ['zip', 'Zip wire', 'Rope', F => F.zip_ok, F => F.zip], ['cart', 'Mine cart', 'A wheel', F => F.cart_ok, F => F.cart], ['sledge', 'Sledge', 'Candle wax', F => F.sledge_ok, F => F.sledge], ['train', 'Steam train', 'Coal', F => F.train_ok, F => F.train],
  ['glider', 'Glider', '5 feathers', F => F.glider_ok, F => F.glider], ['whale', 'Whale', 'A bucket of fish', F => F.whale_ok, F => F.whale], ['sub', 'Submarine', 'An air tank', F => F.sub_ok, F => F.sub], ['rocket', 'Rocket', 'Star dust', F => F.rocket_ok, F => F.rocket],
];
export const pageCount = F => [1, 2, 3, 4, 5, 6, 7].filter(i => F['page' + i]).length;
export const feathers = F => [1, 2, 3, 4, 5].filter(i => F['feather' + i]).length;

// 28 more treasures. Zone ones are measured from the middle of the zone. hidden = a script gives it to you
export const MORE_TREASURES = [
  { id: 'coin', name: "A Pirate's Coin", x: 107.6, z: -9.4, at: 'coast', c: 0xffc928, kind: 'coin', hidden: 1, say: 'One side has a skull. The other side has a smaller skull.' },
  { id: 'ring', name: 'The Bog Ring', x: 30.6, z: 86, at: 'bog', c: 0xffc928, kind: 'ring', hidden: 1, say: 'It is far too big for a finger. Whose was it?' },
  { id: 'egg', name: 'A Stripy Egg', x: -66, z: 35, at: 'wood', c: 0xff6fa8, kind: 'egg', hidden: 1, say: 'It is made of stone. The bird sat on it for six weeks.' },
  { id: 'sun', name: 'The Sun Mask', x: -300, z: -14, at: 'sands', c: 0xffb52b, kind: 'mask', say: 'Wear it and everyone thinks you are a king. A silly king.' },
  { id: 'jar', name: 'A Jar of Old Rain', x: -238, z: 34, at: 'sands', c: 0x2f9fd0, kind: 'vase', say: 'The label says "Rain, Tuesday". Nobody knows which Tuesday.' },
  { id: 'scarab', name: 'The Ruby Beetle', x: -222, z: -50, at: 'sands', c: 0xf0483e, kind: 'gem', say: 'Hold it to your ear. You can hear tiny footsteps.' },
  { id: 'camelcup', name: 'The Camel Race Cup', x: -192, z: 62, at: 'sands', c: 0xffc928, kind: 'cup', say: 'Second place. There were two camels.' },
  { id: 'pearl', name: 'The Moon Pearl', x: 222, z: 88, at: 'isles', c: 0xf4eef8, kind: 'pearl', say: 'It glows a little bit brighter when the moon is up.' },
  { id: 'songbook', name: "The Islanders' Songbook", x: 301, z: 6, at: 'isles', c: 0x2fbf71, kind: 'book', say: 'Every song is about water. The last page is missing.' },
  { id: 'duck', name: 'The Lost Duck', x: 309, z: 126, at: 'isles', c: 0xffd23f, kind: 'toy', say: 'It has been round the world twice. It does not want to talk about it.' },
  { id: 'jade', name: 'A Green Glass Drop', x: 250, z: 88, at: 'isles', c: 0x2fbf71, kind: 'gem', say: 'The sea made this out of an old bottle. It took 100 years.' },
  { id: 'horn', name: 'The Fog Bell', x: 250, z: -125, at: 'far', c: 0xe0a63c, kind: 'cup', say: 'Ships used to listen for it. Now only whales do.' },
  { id: 'lampgem', name: 'The Glowing Gem', zone: 'mine', x: -15, z: 0, at: 'mine', c: 0xa45be0, kind: 'gem', say: 'It is warm. It gets brighter when you tell it a secret.' },
  { id: 'diary', name: "A Miner's Diary", zone: 'mine', x: -40, z: -36, at: 'mine', c: 0xb9743c, kind: 'book', say: '"Day 1: dug a hole. Day 2: dug the hole deeper. Day 3: lunch."' },
  { id: 'toothy', name: 'A Dragon Tooth', zone: 'mine', x: 57, z: -34, at: 'mine', c: 0xf4ead6, kind: 'egg', say: 'It might be a dragon tooth. It might be a very old carrot.' },
  { id: 'pie', name: 'The Golden Pie Dish', zone: 'mine', x: 3, z: -30, at: 'mine', c: 0xffc928, kind: 'ring', say: 'Grub says there was a pie in it. He looks guilty.' },
  { id: 'cloudjar', name: 'A Cloud in a Jar', zone: 'sky', x: -38, z: -8, at: 'sky', c: 0xdcefff, kind: 'vase', say: 'It rains inside when it is sad.' },
  { id: 'skystar', name: 'A Little Lost Star', zone: 'sky', x: 46, z: -50, at: 'sky', c: 0xffe04a, kind: 'star', say: 'It fell up instead of down.' },
  { id: 'birdcup', name: 'The Highest Cup', zone: 'sky', x: 14, z: -40, at: 'sky', c: 0xe0a63c, kind: 'cup', say: 'A prize for the bird who flew the highest. He never came down to get it.' },
  { id: 'crownring', name: "The King's Ring", zone: 'sunken', x: 0, z: -56, at: 'sunken', c: 0xffc928, kind: 'ring', say: 'He dropped it in his soup. He blamed the fish.' },
  { id: 'seamask', name: 'The Sea Mask', zone: 'sunken', x: -40, z: 14, at: 'sunken', c: 0x2fa7b5, kind: 'mask', say: 'Fish wear it when they want to look like people.' },
  { id: 'oyster', name: 'The Shy Oyster', zone: 'sunken', x: 42, z: 22, at: 'sunken', c: 0xffd0e0, kind: 'pearl', say: 'It only opens for good jokes.' },
  { id: 'tablet', name: 'The Stone Book', zone: 'sunken', x: 34, z: -30, at: 'sunken', c: 0x9aa4b4, kind: 'book', say: 'It weighs more than you do. It is a book about feathers.' },
  { id: 'lens', name: 'The Spare Moon Lens', x: 114, z: -106, at: 'star', c: 0x8fd9ea, kind: 'pearl', say: 'Look through it. Everything is upside down, and a bit happier.' },
  { id: 'comet', name: 'A Bit of Comet', x: 118, z: -128, at: 'star', c: 0xff8f2b, kind: 'star', say: 'It is still going very fast. It just does not look like it.' },
  { id: 'cheese', name: 'Moon Cheese', zone: 'moon', x: -34, z: 34, at: 'moon', c: 0xffd23f, kind: 'gem', say: 'People always said so. It smells dreadful.' },
  { id: 'golf', name: 'The Moon Medal', zone: 'moon', x: 34, z: -18, at: 'moon', c: 0xd8d2c4, kind: 'coin', say: '"For the longest jump in the world." It was not even in the world.' },
  { id: 'drop', name: 'The First Drop', zone: 'source', x: -13, z: 20, at: 'source', c: 0x35b4e6, kind: 'pearl', say: 'The very first drop of water ever made. It is a bit proud of it.' },
];
export const NEAR = { town: 'Kettle Town', barn: 'the red barn', bog: 'Bubble Bog', wood: 'Deep Wood', coast: 'Wreck Coast', rock: 'Lookout Rock', peaks: 'Snowy Peaks', sands: 'the Dry Sands', isles: 'the hidden isles', far: 'Far Rock', mine: 'the Old Mine', sky: 'the Sky Islands', sunken: 'the Sunken City', star: 'Star Hill', moon: 'the Moon', source: 'the end of the world' };

const newRide = (g, name, text) => g.card('New ride', name, text, 'Brilliant!');
async function page(g, n, after) {
  g.fx('win'); g.cheer(); g.F['page' + n] = 1; await g.showPage(n);
  const c = pageCount(g.F); if (after) await g.say(null, ...after);
  if (c === 7) { g.remember('north', 'All 7 pages! Fly the balloon north on the high wind, past the edge of the map.'); g.done('pages'); await g.card('All 7 pages', 'You did it!', 'Now you know where she went. Take the balloon. Ride the **high** wind **north**, and keep going.', 'Here I go!'); }
}
// ride somewhere that isn't on the outdoor map, or come back
// a nudge towards the next thing, from Pip
export function nextHint(F) {
  if (!F.fixed) return ['A **red car** in the wood. A **boat** on the coast. Nobody uses either of them.', "And there's Captain Wren's old **balloon**, right by the barn. All it needs is **gas**."];
  if (!F.page1) return ['There is a tent on the **Snowy Peaks**. The high wind goes right over it.'];
  if (!F.petrol && !F.hat) return ['I saw a green **hat** on **Lookout Rock**, out at sea.', 'The **low** wind goes there. Let go of the burner when you are over it.'];
  if (!F.petrol) return ['That hat smells of **bog**. I know somebody who lost a hat at the bog.'];
  if (!F.car_ok) return ['You have a can of petrol! There was a **red car** in the wood.'];
  if (!F.cloth) return ['Far out **west** there is a desert. A lady there makes the best **cloth** in the world.', 'You will need the car. The sand is as hot as an oven.'];
  if (!F.boat_ok) return ['That is a lovely bit of cloth. **Skipper Bo** would love that.'];
  if (!F.wheel) return ['There are islands hiding out **east**, past the mist.', 'Somebody on **Coconut Isle** is sitting on an old **wheel**.'];
  if (!F.cart_ok) return ['A wheel? There is a **mine cart** in the wood that is one short.'];
  if (!F.coal) return ['There is a heap of **coal** down in the Old Mine. Nobody is using it.'];
  if (!F.train_ok) return ['**Rosa** is at the station, waiting for coal. She has read the same paper 300 times.'];
  if (!F.scope) return ['The train goes up to **Star Hill**. The Professor there has lost the plot. And the lens.'];
  if (!F.compass || !F.page5) return ['With that big gas tank, you could go **higher** than the high wind.', 'Keep burning. Up, up, up. The top wind goes to the **Sky Islands**.'];
  if (!F.sub_ok) return ['A **submarine** at Mango Isle needs an air tank. Funny. You have got an air tank.'];
  if (!F.dust) return ['A star fell into the sea, on top of the **Sunken City**.'];
  if (!F.page6) return ['The palace under the sea needs a number. Somebody drew it on a wall, in the **mine**.'];
  if (!F.rocket_ok) return ['The Professor has a **rocket** on Star Hill. It runs on star dust.'];
  if (!F.page7) return ['There are boot prints on the **Moon**. Ask whoever lives there.'];
  if (!F.page2) return ['There is a gold **temple** in the desert, on the far side of the canyon.', F.rope ? 'A nice long **rope** would get you across.' : 'You would need a long **rope**. I saw one by the old wreck.'];
  if (!F.page3) return ['Three **parrots** live on Parrot Isle. They never stop arguing about a box.'];
  if (!F.page4) return ['There is a locked box in the **crystal cave**, down the mine.'];
  if (!F.done) return ['You have got all the pages! Take the balloon **north**, on the high wind. Do not stop!'];
  return ['Water! Water everywhere! My feathers are **soaked**. It is wonderful.'];
}
const yes = async (g, q, no = 'Not yet') => (await g.ask(null, q, ['Yes!', no])) === 0;

export const MORE_SCRIPTS = {
  // ------------------------------------------------------------ town
  async 'person-bun'(g) {
    if (g.F.done) return g.say('bun', 'Real water! Do you know what that means? **Real bread!**', 'I named a bun after you. It has a hat.');
    await g.say('bun', 'Fresh rocks! Get your fresh rocks!', "They were meant to be buns. There's not enough **water** to make them soft.");
    const i = await g.ask('bun', 'What can I get you?', ['One rock, please', 'Heard any news?']);
    if (i === 0) { g.F.rockbun = (g.F.rockbun || 0) + 1; g.fx('get'); await g.say('bun', 'Good choice. Keep it in your **bag**. Do **not** bite it.'); }
    else await g.say('bun', g.F.car_ok ? 'Somebody saw a camel hiding from her owner, out in the sands.' : "Fitz can't open his garage. He gave his last can of **petrol** away, the silly sausage.");
  },
  async 'person-dot'(g) { await g.say('dot', g.F.done ? "I'm going to be an explorer too. I've already found my shoe." : "Can't stop! I'm **it**!", g.F.done ? 'And there was a frog in it!' : "I don't know who else is playing. I've been **it** since Tuesday."); },
  async 'person-fitz'(g) {
    const F = g.F;
    if (F.car_ok) return g.say('fitz', 'Listen to that engine! Purrs like a cat. A cat with a cough.', 'My **pump** is always full now. There is another one out in the **Dry Sands**.');
    if (F.petrol) return g.say('fitz', "That's my can! And it's still full!", 'You hang on to it. A car that will not go needs it more than I do.');
    await g.say('fitz', 'Garage is shut. No petrol. Not a drop.', 'I had **one** full can left. I lent it to **Otto**, down at the bog.');
    g.remember('can', 'Fitz lent his last can of petrol to Otto at Bubble Bog.');
    await g.say('fitz', "He's not even using it to drive. He's using it to **sit on**.");
  },
  async 'pump-town'(g) { return pump(g); }, async 'pump-sands'(g) { return pump(g); },
  async 'sign-river'(g) { await g.say(null, g.F.done ? 'The River Rill. The water rushes past your feet.' : '"River Rill. Danger! Deep water!"', g.F.done ? 'Somebody has added: "**Told you.** C.W."' : 'It would not even wet your ankles.'); },
  async bike(g) {
    const F = g.F; if (F.bike_ok) return g.ride('bike');
    if (!F.bike) { F.bike = 1; g.remember('bike', "Pip's old post bike, in town. It has no chain."); await g.say(null, "A green bike with a basket. It says '**Post**' on the side.", 'You push the pedals. They just spin. There is no **chain**.'); if (!F.chain) return; }
    if (!F.chain) return g.say(null, 'Still no **chain**. The pedals spin round and round.');
    F.bike_ok = 1; g.done('bike'); g.fx('win'); g.cheer(); await g.say(null, 'You hook the chain on. **Click, click, click.** It fits!'); await newRide(g, 'Post bike', 'It never runs out of anything. Great for getting about.'); return g.ride('bike');
  },
  async chain(g) { g.F.chain = 1; g.fx('get'); await g.say(null, 'A **chain**, half buried in the sand.', 'It is too thin for an anchor. It has little teeth on it. What is it for?'); },
  async glider(g) {
    const F = g.F, n = feathers(F); if (F.glider_ok) return g.say(null, 'An empty stand. Your glider is on your back.', 'It opens up in any **high** place.');
    if (!F.glider) { F.glider = 1; g.remember('glider', "Wren's glider, by the windmill. It needs 5 big feathers."); await g.say(null, "A glider! Somebody has written on the wing.", '"Wants **5** big feathers. Then jump off something **tall**. C.W."'); }
    if (n < 5) return g.say(null, n ? `You have **${n}** of 5 feathers.` : 'There are 5 empty slots, and no feathers.', 'Birds drop them all over the world.');
    F.glider_ok = 1; g.done('glider'); g.fx('win'); g.cheer(); await g.say(null, 'The last feather clicks into place. The wings give a little **shiver**.'); await newRide(g, 'Glider', 'It is yours for good. Stand somewhere high, then press **Glide**.');
  },
  'gas-can': g => g.say(null, 'Empty.'),

  // ------------------------------------------------------------ shapes
  async 'ball-bog'(g) {
    if (!g.F.ball) { await g.say(null, 'A round tunnel goes down into the mud. It is just too small for you.', 'Somebody has painted a sign. "**Be the ball.** C.W."');
      const i = await g.ask(null, 'You are made of clay. What could you do?', ['Roll up into a ball', 'Stand up very straight', 'Shout down the hole']);
      if (i === 1) return g.say(null, 'Now you are the wrong shape **and** you look silly.'); if (i === 2) return g.say(null, 'The hole shouts back: "**No, thank you!**"');
      g.F.ball = 1; }
    await g.shape('ball'); if (g.F.t_ring) return g.say(null, 'You roll down... and round... and pop out where you started. **Again!**');
    g.F.t_ring = 1; await g.say(null, 'You roll down... and round... and **bump** into something shiny!'); await g.treasure('ring');
  },
  async 'tall-wood'(g) {
    if (!g.F.tall) return g.say(null, "There's something in that **nest**. It is too high to reach.", 'If only you were **taller**.');
    await g.shape('tall'); if (g.F.t_egg) return g.say(null, 'You say hello to the egg next door. It wobbles.');
    g.F.t_egg = 1; await g.say(null, 'You stretch... and **stretch**... and look right into the nest!'); await g.treasure('egg');
  },
  async 'flat-coast'(g) {
    if (!g.F.flat) return g.say(null, 'A tiny gap under the old ship. You can see something gold.', 'Only a **pancake** could get in there.');
    await g.shape('flat'); if (g.F.t_coin) return g.say(null, 'Just sand and one cross crab now.');
    g.F.t_coin = 1; await g.say(null, 'You go as flat as a pancake and **slide** right under!'); await g.treasure('coin');
  },

  // ------------------------------------------------------------ petrol and the car
  async hat(g) { g.F.hat = 1; g.fx('get'); await g.say(null, 'A little green **hat**. It is damp, and it smells of bog.', 'It must have floated all the way here on a **gold** bubble.'); g.remember('hat', "A green hat from Lookout Rock. It smells of bog. Whose is it?"); },
  async car(g) {
    const F = g.F; if (F.car_ok) { if (F.petrolLeft === 0) F.petrolLeft = 0.15; return g.ride('car'); }
    if (!F.car) { F.car = 1; g.remember('car', 'A red car in Deep Wood. It has no petrol.'); }
    await g.say(null, 'A little red car, half covered in leaves. The key is still in it.'); if (!F.petrol) return g.say(null, 'You turn the key. **Click.** The needle points to **E**.', 'No petrol. You had better remember where this is.');
    F.car_ok = 1; F.petrolLeft = 1; g.done('car'); g.done('can'); g.fx('win'); g.cheer(); await g.say(null, 'Glug, glug, glug. In goes the petrol.', 'You turn the key. **Cough... cough... VROOM!**');
    await newRide(g, 'Little red car', 'It is yours for good. **Hold** where you want to drive. A full tank lasts for one good trip. Fill up at any pump.'); await g.say(null, "The path goes **west**, out of the wood. You can smell hot sand."); return g.ride('car');
  },

  // ------------------------------------------------------------ the Dry Sands
  async 'person-nell'(g) {
    const F = g.F; if (F.cloth) return g.say('nell', F.done ? 'It **rained**! In a desert! I had to look up the word.' : "Clementine says hello. Well, she spat. It's the same thing.", F.boat_ok ? 'Stripes on a sail! I knew it would look good.' : 'That cloth is strong enough to hold the **wind**.');
    if (F.camel) { await g.say('nell', '**Clementine!** You found her!', "You must have this. It's my best cloth. Strong as anything."); F.cloth = 1; g.fx('get'); g.cheer(); g.done('camel'); g.remember('cloth', "Nell's cloth. It is big, stripy and strong enough to hold the wind."); return g.say(null, 'One big piece of stripy **cloth**. Who needed that?'); }
    await g.say('nell', "Best cloth in the sands! Only I can't sell any. **Clementine** has run off again.", "She's a camel. A very rude one."); const i = await g.ask('nell', 'Will you look for her?', ['What does she like?', 'What does she hate?']);
    if (i === 0) await g.say('nell', 'She likes **shade**. And being left alone.', 'And she **hates** being stared at. Or prickled.'); else await g.say('nell', "She can't stand **prickles**. And she's scared of big **faces**.", 'She loves a nice bit of **shade**, though.');
    F.camelAsk = 1; g.remember('camel', 'Find Clementine the camel. She loves shade. She hates prickles and big faces.');
  },
  async 'look-cactus'(g) { await g.say(null, 'You look round the **cactus patch**. Ow. Ow. **Ow.**', 'No camel would come here. It is far too **prickly**.'); },
  async 'look-face'(g) { await g.say(null, 'A giant stone **face**, half buried in the sand. It stares at you.', 'You stare back. It **wins**.', 'A camel who hates being stared at would keep well away.'); },
  async 'look-bones'(g) {
    if (!g.F.camelAsk || g.F.camel) return g.say(null, 'The bones of something huge. It is lovely and **shady** under here.', g.F.camel ? 'There is still a smell of camel.' : 'There are fresh **hoof prints**.');
    await g.say(null, 'Something is chewing, deep in the **shade** of the bones.', 'It is a **camel**. She looks you up and down.'); const i = await g.ask(null, 'What do you say to her?', ['"Nell misses you."', '"Bad camel!"', '"Nice hump."']);
    if (i === 1) return g.say(null, 'She spits in your ear.', 'Maybe try being **kind**.'); if (i === 2) await g.say(null, 'She thinks about it. She decides that you **mean** it.');
    g.F.camel = 1; g.fx('win'); await g.say(null, "Clementine sighs, gets up, and trots off home to **Nell**.");
  },
  async 'person-stretch'(g) {
    if (g.F.tall) return g.say('stretch', 'Remember. Shoulders down. Think **tall** thoughts.', 'There must be something up high that you want.');
    await g.say('stretch', 'I used to be two centimetres tall, you know.', 'Do you want to know my secret?'); const i = await g.ask('stretch', 'Why does a cactus grow up, and not sideways?', ['To get closer to the sun', 'To see over the wall', 'Because sideways is rude']);
    if (i === 1) return g.say('stretch', "What wall? It's a **desert**.", 'What is up there, in the sky, every single day?'); if (i === 2) return g.say('stretch', 'Ha! True. But no.', 'Look **up**. What do you see?');
    g.F.tall = 1; g.fx('win'); await g.shape('tall'); await g.card('New shape', 'Tall', 'You can stretch! Now you can reach very **high** things.', 'Up I go!'); g.remember('tall', 'I can go Tall now. What was too high to reach?');
  },
  async 'zip-east'(g) { return zip(g, 1); }, async 'zip-west'(g) { return zip(g, -1); },
  async rope(g) { g.F.rope = 1; g.fx('get'); await g.say(null, "A great big coil of **rope**. It must have come from the old ship.", 'It is long. Really long. Long enough to go right across... **something**.'); },
  async 'sign-temple'(g) { await g.say(null, 'Three doors. Three pictures. A **bear**, a **river** and a **baby**.', 'There is a riddle cut into the stone:', '"I have a **mouth**, but I never eat."', '"I have a **bed**, but I never sleep."', '"I **run** all day, but I have no legs. What am I?"'); g.F.riddle = 1; },
  async 'door-bear'(g) { if (g.F.page2) return g.say(null, 'The bear door is shut. Something in there is snoring.'); if (!(await yes(g, 'Open the **bear** door?'))) return; await g.say(null, 'Creak... It is a cupboard. It has a real **bear** in it. He was asleep.', 'A bear eats **a lot**. It says so on his mug.'); },
  async 'door-baby'(g) { if (g.F.page2) return g.say(null, 'The baby door is shut. Best not to wake it.'); if (!(await yes(g, 'Open the **baby** door?'))) return; await g.say(null, '**WAAAAAH!** You shut it again, very fast.', 'A baby has a mouth. But it never, ever stops **eating**.'); },
  async 'door-river'(g) {
    if (g.F.page2) return g.say(null, 'An empty stone room. It smells of old water.'); if (!g.F.riddle) { await g.say(null, 'A door with a **river** on it. There is a riddle on the stone in front.'); return; } if (!(await yes(g, 'Open the **river** door?'))) return;
    await g.say(null, 'The door slides open. A **river** has a mouth and a bed. And it runs all day!', 'In the cool dark, there is a tin box.'); return page(g, 2, ['The water was **shut off**? By who?', 'Outside, there are two lines of footprints. One is yours. The other one **stops** at the edge of the canyon.']);
  },

  // ------------------------------------------------------------ the boat and the isles
  async boat(g) {
    const F = g.F; if (F.boat_ok) return g.ride('boat'); if (!F.boat) { F.boat = 1; g.remember('boat', 'A blue boat at Wreck Coast. It has no sail.'); }
    if (!F.cloth) return g.say(null, 'A bright blue boat with a tall, bare mast.', 'It is a lovely boat. But without a **sail** it is just a big bath.');
    F.boat_ok = 1; g.done('boat'); g.done('cloth'); g.fx('win'); g.cheer(); await g.say('bo', 'Is that... is that **cloth**?', "Hold that end. Pull. PULL! There! She's **beautiful**."); await newRide(g, 'Sail boat', 'It is yours for good, and wind is free. **Hold** where you want to sail. Get close to land to hop off.');
    await g.say('bo', 'The hidden isles are **east**, through the mist.', "Bring her back in one piece. And bring me a mango."); return g.ride('boat');
  },
  async 'person-kelp'(g) {
    const F = g.F; if (F.done) return g.say('kelp', 'The tide is singing again. Did you hear it?', "You did that, didn't you? I can tell by your **boots**.");
    const i = await g.ask('kelp', "Oh good, a visitor. The fish don't say much. What are you after?", ["Captain Wren's pages", 'That yellow submarine', 'All that fish', 'Nothing, thanks']);
    if (i === 0) await g.say('kelp', 'She buried a box on **Parrot Isle**. She told three parrots to keep it secret.', 'Parrots. **Secret.** I ask you.', "It's the little isle to the **north-east**.");
    if (i === 1) { F.sub = 1; g.remember('sub', 'A yellow submarine at Mango Isle. It has no air tank.'); await g.say('kelp', 'She goes down lovely. The trouble is **breathing**.', 'She wants an **air tank**. You would need one from somewhere with no air at all.', 'Where would anyone need that? **Space**?'); }
    if (i === 2) { if (!F.fish) { F.fish = 1; g.fx('get'); g.remember('fish', 'A bucket of fish from Granny Kelp. Somebody very big might like it.'); await g.say('kelp', 'Take a **bucket**. Take two. I caught them for a friend.', "He's blue. He's bigger than your house. He swims off **Wreck Coast**."); } else await g.say('kelp', "He likes it when you **splash** the water first."); }
    if (i === 3) await g.say('kelp', 'Suit yourself. Mind the mangoes. They drop.');
  },
  async mango(g) { g.F.mango = (g.F.mango || 0) + 1; await g.say(null, 'You pick a ripe **mango**. It is the size of your head.', 'It is now **on** your head. You did not think this through.'); },
  async 'person-twig'(g) {
    const F = g.F; if (F.wheel) return g.say('twig', 'Coconut juice for everybody! Thanks to you!', 'I sit on the **floor** now. It is fine. It was a rubbish chair.');
    await g.say('twig', "Welcome to Coconut Isle! I've built a machine that makes juice. It makes a **mess**.", "I have put it together eleven times. It goes **bang** every time."); if ((await g.ask('twig', 'The instructions are stuck on the side. Can you read them?', ['I will have a look', 'Maybe later'])) === 1) return;
    await g.say(null, '"The **coconut** goes in first."', '"The **squeezer** comes after the **hammer**."', '"The **cup** goes last, or you get wet feet."'); const o = await g.order('Put the machine in order', ['Squeezer', 'Cup', 'Coconut', 'Hammer']); if (!o) return;
    if (o.join() !== '2,3,0,1') { g.fx('bang'); await g.say(null, '**BANG!** You are both covered in coconut.'); return g.say('twig', o[0] !== 2 ? 'What goes in **first**?' : o[3] !== 1 ? "My feet are wet. What should be **last**?" : "You can't squeeze it until it's **cracked open**."); }
    g.fx('win'); g.cheer(); await g.say(null, 'Clunk. **Whack.** Squish. Glug. A perfect cup of juice!'); await g.say('twig', 'You **genius**! What do you want? Anything!', 'My chair? It is just an old **wheel** I found. Take it!'); F.wheel = 1; g.fx('get'); g.remember('wheel', "A small iron wheel from Twig. What only has three wheels?");
  },
  async 'parrot-red'(g) { await g.say('red', '**SQUAWK!** The box is under the **palm tree**!'); }, async 'parrot-green'(g) { await g.say('green', '**SQUAWK!** The box is **not** under the **big rock**!'); }, async 'parrot-blue'(g) { await g.say('blue', '**SQUAWK!** Red is telling a **fib**!'); },
  async 'sign-parrots'(g) { await g.say(null, '"**Two** of these parrots tell fibs. Only **one** tells the truth. C.W."', 'There are three places to dig. The **palm**, the **rock** and the **shells**.'); g.remember('parrots', 'Parrot Isle: only ONE parrot tells the truth. The other two fib.'); g.F.parrots = 1; },
  async 'dig-palm'(g) { return isleDig(g, 'You dig... and a coconut lands on your head. **Bonk.**', 'If it was here, then Red **and** Green would both be telling the truth.'); },
  async 'dig-shells'(g) { return isleDig(g, 'You dig... and find a crab. He is having a bath.', 'If it was here, then Green **and** Blue would both be telling the truth.'); },
  async 'dig-rock'(g) { if (g.F.page3) return g.say(null, 'Just a hole now. A crab has moved in.'); if (!g.F.parrots) return g.say(null, 'Big. Grey. Rocky. You would need a good **reason** to dig here.', 'There is a sign by the parrots.');
    g.dig('dig-rock'); await g.say(null, '**Clunk!** A tin box!', 'Only **Blue** was telling the truth. Red and Green are pretending to be asleep.'); g.done('parrots'); return page(g, 3, ['**Two people** to open it. And Wren was all alone.', 'Out at sea, a small black shape floats over the waves. It is following **you** now.']); },

  // ------------------------------------------------------------ the whale
  async 'whale-shore'(g) { return MORE_SCRIPTS.whale(g); },
  async whale(g) {
    const F = g.F; if (!F.whale) { F.whale = 1; g.remember('whale', 'A giant whale swims off Wreck Coast. He looks hungry.'); }
    if (F.whale_ok) return g.ride('whale'); if (!F.fish) return g.say(null, 'You splash the water. Far out, a **whale** looks up.', 'He looks at your empty hands. He swims off again.');
    F.whale_ok = 1; g.done('whale'); g.done('fish'); g.fx('win'); g.cheer(); await g.say(null, 'You splash the water and hold up the **bucket**.', 'A huge blue head comes up. **GULP.** He ate the bucket too.', 'He turns round and lies very still. He wants you to **climb on**.'); await newRide(g, 'Whale', 'He goes further out to sea than any boat. Press **Jump** for a splash!'); return g.ride('whale');
  },
  async 'note-far'(g) { await g.say(CW, '"I came out here to look for the Source. There is nothing but birds."', '"But at night you can see **lights** under the waves, by Mango Isle."', '"A whole **city**, down there in the dark."'); },

  // ------------------------------------------------------------ the mine
  async cart(g) {
    const F = g.F; if (F.cart_ok) { if (await yes(g, 'Ride down into the **Old Mine**?')) return mineRide(g); return; }
    if (!F.cart) { F.cart = 1; g.remember('cart', 'A mine cart outside the Old Mine. One wheel is missing.'); }
    if (!F.wheel) return g.say(null, 'A mine cart on rusty rails. It has **three** wheels. It needs four.', 'Far down in the dark, there is a light. It **moves**.');
    F.cart_ok = 1; g.done('cart'); g.done('wheel'); g.fx('win'); g.cheer(); await g.say(null, "You push Twig's **wheel** onto the empty axle. It fits!", 'The cart gives a creak. It wants to **go**.'); await newRide(g, 'Mine cart', 'Hold on tight. There are two places where the track splits. **Read the signs.**'); return mineRide(g);
  },
  async 'cart-back'(g) { if (await yes(g, 'Ride back up to the **wood**?')) return g.go(null, -104, -17, { say: 'Up, up, up, and out into the sun!' }); },
  async 'person-grub'(g) {
    const F = g.F; if (!F.met_grub) { F.met_grub = 1; await g.say('grub', 'Well, dig me sideways! A **visitor**!', 'That light you saw from outside? That was me, looking for my sandwich.', 'I looked for a **year**. Somebody left a thank-you note instead.'); }
    const o = ['Did Wren come here?', 'Why are you so flat?', "What's on that wall?"]; const i = await g.ask('grub', 'What do you want to know?', o);
    if (i === 0) await g.say('grub', 'She did! She hid something in the **crystal cave**.', 'She locked it with a **number**. She said the crystals would tell you.');
    if (i === 1) { await g.say('grub', 'A cart rolled over me in the spring. Best thing that ever happened!', 'I can get under any door. Want to learn?'); if ((await g.ask('grub', 'Lie down and think of...', ['a pancake', 'a balloon', 'a carrot'])) !== 0) return g.say('grub', "Ha! No, no. That's not **flat** at all. Think of breakfast."); if (!F.flat) { F.flat = 1; await g.shape('flat'); await g.card('New shape', 'Flat', 'You can go as flat as a pancake. Now you can slide **under** things.', 'Splat!'); g.remember('flat', 'I can go Flat now. Where was that tiny gap?'); } else await g.shape('flat'); }
    if (i === 2) await g.say('grub', 'Old pictures. Fish, mostly. Have a look. It is over on the **left**.');
  },
  async 'mine-wall'(g) { await g.say(null, 'Old pictures, scratched into the rock.', 'A king with a crown sits under the sea. He is counting his fish.', 'First he has **three**. Then he has **one**. Then he has **two**.', 'Underneath, it says: "**This opens my door.**"'); g.remember('king', 'Mine wall: the king under the sea counts his fish. Three, one, two. "This opens my door."'); },
  async coal(g) { if (g.F.coal) return g.say(null, 'A big heap of **coal**. You have plenty.'); g.F.coal = 1; g.fx('get'); await g.say(null, 'A big heap of **coal**. You fill your pockets.', 'Everything you own is now black. What needs **coal**?'); g.remember('coal', 'A pocketful of coal from the Old Mine.'); },
  async candles(g) { g.F.wax = 1; g.fx('get'); await g.say(null, 'An old box of **candles**. Real wax. Very slippery.', 'You drop one. It slides right across the cave. **Wheee.**'); g.remember('wax', 'Slippery candle wax from the Old Mine.'); },
  async 'mine-lock'(g) {
    if (g.F.page4) return g.say(null, 'The box is open and empty.'); await g.say(null, 'A stone box with a number lock. There are four heaps of crystals beside it.', 'The first heap has **2**. The next has **4**. The next has **8**.', 'The last heap has been swept away.');
    const i = await g.ask(null, 'How many crystals were in the **last** heap?', ['10', '12', '16', '100']); if (i === 0) return g.say(null, '**Bzzt.** 2, 4, 8, 10? It started well.', 'Look how much **each** heap grows. It is not always by 2.'); if (i === 1) return g.say(null, '**Bzzt.** Close! But 4 is **two** 2s. And 8 is **two** 4s.'); if (i === 3) return g.say(null, '**Bzzt.** Now you are just being greedy.', 'What do you get if you have **two** 8s?');
    await g.say(null, '**Click!** Each heap is **double** the last one. Two 8s are 16!'); return page(g, 4, ['A **spring** behind a door. That must be the Source!', 'Something rustles. A small dark shape hurries away up the tunnel. It drops a crumb of **sandwich**.']);
  },

  // ------------------------------------------------------------ sledge and train
  async sledge(g) {
    const F = g.F; if (F.sledge_ok) return g.ride('sledge'); if (!F.sledge) { F.sledge = 1; g.remember('sledge', 'A red sledge on Snowy Peaks. It sticks to the snow.'); }
    if (!F.wax) return g.say(null, 'A red **sledge**, right at the top of the slope!', 'You sit on it. You push. It does not move. It is **stuck** to the snow.', 'It needs something **slippery** on the bottom.');
    F.sledge_ok = 1; g.done('sledge'); g.done('wax'); g.fx('win'); g.cheer(); await g.say(null, 'You rub candle **wax** all over the bottom. It shines.', 'It starts to slide while you are still **standing** next to it.'); await newRide(g, 'Sledge', 'Down the mountain in one go! Steer by holding where you want to go. It will be back at the top next time.'); return g.ride('sledge');
  },
  async 'person-rosa'(g) { if (g.F.train_ok) return g.say('rosa', 'All aboard! Next stop, **Star Hill**!', g.F.done ? 'And I have got **water** for the boiler at last. We were running on tea.' : 'It is also the **only** stop.'); await train1(g); },
  async train(g) { return train1(g); },
  async 'train-back'(g) { if (await yes(g, 'Take the train back to **town**?')) return g.train(-1); },

  // ------------------------------------------------------------ Star Hill
  async 'person-prof'(g) {
    const F = g.F; if (F.done) return g.say('prof', 'I can see **rivers** through my telescope! Blue ones!', 'I cried a bit. Then I drew a map.');
    if (!F.scope) { await g.say('prof', 'Shh! I am looking at the moon. It is very **blurry**.', 'I took my telescope to bits to clean it. Now I do not know what goes where.'); if ((await g.ask('prof', 'You look clever. Can you help?', ['Of course', 'Not now'])) === 1) return;
      await g.say(null, 'There is a very old book. It says:', '"Light goes in through the **big lens**."', '"It bounces off the **mirror**."', '"It goes through the **small lens** just before it gets to your **eye**."'); const o = await g.order('Which way does the light go?', ['Small lens', 'Eye', 'Mirror', 'Big lens']); if (!o) return;
      if (o.join() !== '3,2,0,1') { await g.say(null, 'You look through it. You can see your own **ear**.'); return g.say('prof', o[0] !== 3 ? 'Hmm. Where does the light go in **first**?' : o[3] !== 1 ? "I can't get my **eye** in there! It should be at the end." : 'It has to **bounce** before it gets to the small lens.'); }
      F.scope = 1; g.fx('win'); g.cheer(); await g.say('prof', 'I can see! I can see **everything**!', 'You must have a present. Have two! I am having a clear-out.'); F.air = 1; F.bigtank = 1; g.fx('get'); g.remember('air', 'An air tank from the Professor\'s space suit. Something underwater needed that.'); g.remember('bigtank', 'A bigger gas tank for the balloon. Now it can reach the top wind.');
      await g.card('Two presents', 'An air tank and a bigger gas tank', 'The **air tank** is from an old space suit. The **bigger tank** goes in your balloon. Now it can fly **much** higher.', 'Thank you!'); await g.say('prof', 'Very high up there is a **top wind**. It blows to the **Sky Islands**.', 'I saw somebody up there. In a small **black balloon**.'); return; }
    const i = await g.ask('prof', 'What shall we look at?', ['The Sky Islands', 'The sea', 'The moon']); if (i === 0) await g.say('prof', 'Go up through the low wind. Up through the high wind. Then go up **again**.', 'The top wind will do the rest.');
    if (i === 1) await g.say('prof', 'A star fell into the sea last week. **Plop.** Right on top of the **Sunken City**.', 'I would love some **star dust**. It is what my rocket runs on.'); if (i === 2) await g.say('prof', 'There are **boot prints** on the moon! Somebody has been up there!', g.F.rocket_ok ? 'Well, somebody **else**.' : 'If only my rocket had some fuel.');
  },
  async scope(g) { if (!g.F.scope) return g.say(null, 'The telescope is in bits. The Professor is sitting on some of them.'); await g.say(null, 'You put your eye to the telescope.', g.F.page7 ? 'Far to the **north**, past the edge of the map, there is a white mist.' : 'You can see a tiny black balloon. Somebody in it is looking back at **you**.'); },
  async rocket(g) {
    const F = g.F; if (F.rocket_ok) { if (await yes(g, 'Fly to the **Moon**?')) return g.launch(1); return; } if (!F.rocket) { F.rocket = 1; g.remember('rocket', "The Professor's rocket on Star Hill. It runs on star dust."); }
    if (!F.dust) return g.say(null, 'A shiny **rocket**! There is a label on the fuel cap.', '"**Star dust** only. Do **not** use soup. (Again.)"');
    F.rocket_ok = 1; g.done('rocket'); g.done('dust'); g.fx('win'); g.cheer(); await g.say(null, 'You pour in the **star dust**. The rocket starts to hum.'); await g.say('prof', 'Oh my. Oh MY. It works! Everybody stand **back**!', 'Not you. You get **in**.'); await newRide(g, 'Rocket', 'To the Moon and back, as often as you like.'); return g.launch(1);
  },

  // ------------------------------------------------------------ the Sky Islands
  async 'person-moth'(g) {
    const F = g.F; if (F.compass) return g.say('moth', F.page5 ? 'You found her page! She will be **so** pleased.' : 'The bells are on the **big** island. Read her note first.', 'I will come and find you, at the end. I **promise**.');
    await g.say('moth', 'Oh. Oh no. You have **seen** me.', 'Please don\'t shout.'); const i = await g.ask('moth', '...', ['Why were you following Captain Wren?', 'Did you like the sandwich?']); if (i === 1) await g.say('moth', 'It was the **best** sandwich. I wrote her a note.');
    await g.say('moth', 'I was not chasing her. She dropped her **compass**, a year ago.', 'I have been trying to give it **back**. But she is very fast. And I am very shy.', 'Every time I got close, I hid.'); await g.say('moth', 'Could **you** give it to her? You are much braver than me.'); F.compass = 1; g.fx('get'); g.cheer(); g.done('follow'); g.remember('compass', "Captain Wren's compass, from Moth. Moth was only trying to give it back."); await g.card('You found', "Captain Wren's compass", 'It always points to the **Source**. Without it, nobody could fly past the edge of the map.', 'I will find her');
  },
  async 'note-bells'(g) { g.F.bells = 1; await g.say(CW, '"**Big** bells sing **low**. **Small** bells sing **high**."', '"To open my box, play my tune:"', '"**Low. High. Middle. High.**"'); g.remember('bells', "Wren's tune: low, high, middle, high. Big bells sing low."); },
  async bells(g) {
    if (g.F.page5) return g.say(null, 'You play a little tune. A cloud claps.'); if (!g.F.bells) return g.say(null, 'Three bells. A **big** one, a **middle** one and a **small** one.', 'There is a locked box, and a **note** next to it.');
    const o = await g.order('Play the tune', ['Big bell', 'Middle bell', 'Small bell'], 4, true); if (!o) return; if (o.join() !== '0,2,1,2') { return g.say(null, 'Ding, dong, **clonk**. A passing bird falls off its cloud.', o[0] !== 0 ? 'The tune starts **low**. Which bell sings low?' : 'Low is **big**. High is **small**. Try it slowly.'); }
    await g.say(null, '**Dong. Ding. Dang. Ding!** The box springs open.'); return page(g, 5, ['A white mist, far to the **north**. That is where she went.']);
  },

  // ------------------------------------------------------------ the Sunken City
  async sub(g) {
    const F = g.F; if (!F.sub) { F.sub = 1; g.remember('sub', 'A yellow submarine at Mango Isle. It has no air tank.'); }
    if (F.sub_ok) { if (await yes(g, 'Dive down to the **Sunken City**?')) return g.dive(1); return; } if (!F.air) return g.say(null, 'A yellow **submarine**, tied up to a post.', 'There is a gap in the back, and a label. "**Air tank** goes here. This matters **a lot**."');
    F.sub_ok = 1; g.done('sub'); g.done('air'); g.fx('win'); g.cheer(); await g.say(null, 'The **air tank** slides in. **Hisssss.** You take a big, deep breath.'); await newRide(g, 'Submarine', 'It goes all the way down. You get a **bubble helmet** too, so you can walk about.'); return g.dive(1);
  },
  async 'sub-deep'(g) { const i = await g.ask(null, 'The submarine is waiting.', ['Drive it about', 'Go back up', 'Stay here']); if (i === 0) return g.ride('subdeep'); if (i === 1) return g.dive(-1); },
  async 'person-bubbles'(g) {
    const F = g.F; if (!F.met_bub) { F.met_bub = 1; await g.say('bubbles', 'A guest! At last! I have been practising my speech for **nine years**.', 'Ahem. "Hello." That is all of it.'); }
    const i = await g.ask('bubbles', 'How can I help?', ['What is in the palace?', 'Did a star fall here?', 'Do you miss the sun?']); if (i === 0) await g.say('bubbles', 'I do not know! The old **king** locked it. With a secret number.', 'He loved counting his **fish**. But nobody wrote it down. Not down **here**, anyway.');
    if (i === 1) await g.say('bubbles', 'It did! It broke my best chair!', "It is in the **square**, still sparkling. Please take some."); if (i === 2) await g.say('bubbles', 'I met it once. It was a bit **bright**.');
  },
  async star(g) { if (g.F.dust) return g.say(null, 'The fallen star twinkles at you.'); g.F.dust = 1; g.fx('win'); g.cheer(); await g.say(null, 'A fallen **star**! It is warm, and it hums.', 'You scoop up a jar of **star dust**. Your hair stands on end.'); g.remember('dust', 'A jar of star dust. A rocket runs on this.'); },
  async palace(g) {
    if (g.F.page6) return g.say(null, 'The palace is open. A fish is sitting on the throne.'); await g.say(null, 'A huge door, with three wheels. Each one has numbers on it.', 'There is a carving of a **king**, counting his **fish**.');
    const o = await g.order("Set the king's number", ['1', '2', '3'], 3); if (!o) return; if (o.join() !== '2,0,1') return g.say(null, '**Clonk.** A bubble comes out of the lock. It sounds like a **giggle**.', g.todo('king') ? "You wrote something about a **king** in your journal." : 'Somebody must have drawn this king, somewhere **deep** and dark.');
    await g.say(null, '**Three... one... two.** The wheels turn. The great door swings open!'); g.done('king'); g.open('palace'); return page(g, 6, ['"From the **top** to the **bottom**." That sounds like the way to open the last door.']);
  },

  // ------------------------------------------------------------ the Moon
  async 'rocket-back'(g) { if (await yes(g, 'Fly back **home**?')) return g.launch(-1); },
  async 'person-mim'(g) {
    if (g.F.page7) return g.say('mim', 'You are going to fix it? The whole **world**?', 'I will watch from here. I will **wave**.');
    await g.say('mim', 'You are number two! Number **two** visitor!', 'Number one had a red coat. She walked off that way. Or that way. Or **that** way.'); await g.say('mim', 'I can tell you this. She had a **star** on the heel of her boots.', 'I know, because she trod on my picnic.'); g.F.mim = 1; g.remember('boots', 'Moon: Wren has a star on the heel of her boots. Follow the right prints.');
  },
  async 'prints-toes'(g) { return moonDig(g, 'These prints have **toes**. Three big ones.', 'You follow them. They belong to Mim. She sleepwalks.'); }, async 'prints-plain'(g) { return moonDig(g, 'These prints are quite **plain**.', 'You follow them right round the crater. They are **yours**.'); },
  async 'prints-star'(g) { if (g.F.page7) return g.say(null, 'Little stars in the dust, all the way to an empty hole.'); if (!g.F.mim) return g.say(null, 'Boot prints! There are three trails up here. Which one is **hers**?', 'Maybe somebody **saw** her.');
    await g.say(null, 'There is a little **star** on every heel. These are **hers**!', 'You follow them to a pile of moon rocks. Behind it, there is a tin box.'); return page(g, 7, ['You look down. The world is so small. You could hide it behind your **thumb**.']); },
  async 'moon-flag'(g) { await g.say(null, 'A flag, with a note on it. "**First!** C.W."', 'You draw a line under it and write "**Second!**"'); },

  // ------------------------------------------------------------ the Source
  async 'person-wren_'(g) {
    const F = g.F; if (!F.met_wren) { F.met_wren = 1; await g.say('wren_', '...', 'You took your **time**.', `Only joking. ${g.name}, isn't it? Pip told me. That bird tells **everyone** everything.`, 'I have been sitting at this door for a **year**. I ate all the biscuits.');
      if (F.compass) { await g.say(null, 'You hold out the **compass**.'); await g.say('wren_', 'My compass! So **that** is who was behind me? Trying to give it **back**?', 'Oh, I feel terrible. I thought it was a **bear**.'); }
      await g.say('wren_', 'This is the **Source**. All the water in the world comes from behind this door.', 'It takes **two** people to push. And I only ever had me.', 'That is why I left the pages. I had to find somebody who **reads**. Somebody who **thinks**.', '**You.**'); }
    await g.say('wren_', 'First we need the seven **signs**, in the right order. I never worked it out.', 'What did page 6 say? Try the **door**. I am right behind you.');
  },
  async 'source-door'(g) {
    const F = g.F; if (F.done) return g.say(null, 'The door is wide open. It will never be shut again.'); if (!F.met_wren) return g.say(null, 'A giant stone door. Somebody is sitting next to it.', 'It is... it cannot be... **Is it?**');
    await g.say(null, 'Seven signs are cut into the door. You have seen them all before.', '"The signs go the way **water** goes. From the **top** to the **bottom**."');
    for (;;) { const o = await g.order('Press the signs, from the highest place to the lowest', [1, 2, 3, 4, 5, 6, 7].map(i => ({ sign: i })), 7, false, true); if (!o) return; if (o.join() === '6,4,0,1,2,5,3') break; const want = [6, 4, 0, 1, 2, 5, 3], bad = o.findIndex((v, i) => v !== want[i]);
      g.fx('sink'); await g.say(null, '**Clunk.** The signs all pop out again.'); await g.say('wren_', ['What is higher than **everything**? Even the clouds?', 'After the moon, what is the next highest? You **flew** there.', 'Next is the top of the highest **mountain**.', 'Which is higher? The **flat** sands, or a beach?', 'Which one was **level** with the sea? My boots were wet!', 'Nearly! Which is deeper? The city, or the **mine**?', 'So close!'][bad]); if ((await g.ask(null, 'Try again?', ['Yes', 'Let me read my journal'])) === 1) return; }
    g.fx('win'); await g.say(null, '**CLICK.** One by one, all seven signs start to **glow**.'); await g.say('wren_', 'You **did** it! Now, hands on the door. Both of us.', 'Ready? One... two... three...'); await g.push(); return g.finale();
  },
  async 'person-wren2'(g) { const i = await g.ask('wren2', 'I only just got back, and I am bored already. What shall we talk about?', ['What will you do now?', 'What is past the Source?', 'Any tips?']); if (i === 0) await g.say('wren2', 'Sleep. Eat a real bun. Then find something **else** nobody has found.', "You are coming **with** me. Obviously."); if (i === 1) await g.say('wren2', 'More **map**.', 'There is always more map.'); if (i === 2) await g.say('wren2', `You have found **${g.got}** of ${g.all} treasures.`, g.got >= g.all ? 'That is **all** of them. You are better at this than me. Do not tell anyone.' : 'The museum will tell you **where** to look. Go high, go flat, and go round.'); },
  async 'person-moth2'(g) { await g.say('moth2', 'I said hello to **three** people today.', 'One of them was a barrel. But it still counts.', 'Captain Wren made me a **sandwich**.'); },
};

async function pump(g) { const F = g.F; if (!F.car_ok) return g.say(null, 'A petrol **pump**. There is a sign on it.', '"Empty. Sorry! **Fitz**."'); if (!g.near('car', 16)) return g.say(null, 'The pump is full. But you need to bring the **car**.'); F.petrolLeft = 1; g.fx('win'); g.garage(); await g.say(null, 'Glug, glug, glug. The needle swings round to **F**. Full!'); }
async function zip(g, dir) {
  const F = g.F; if (!F.zip) { F.zip = 1; g.remember('zip', 'A deep canyon in the Dry Sands. There are two posts, but no rope.'); }
  if (!F.zip_ok) { if (!F.rope) return g.say(null, 'A tall post, right on the edge of a **canyon**. There is another one on the far side.', 'There used to be a **rope** between them. It must have been a really long one.', 'Across the gap, something **gold** shines in the sun.'); F.zip_ok = 1; g.done('zip'); g.fx('win'); g.cheer(); g.refresh(); await g.say(null, 'You tie a loop in the **rope**. You swing it round and round, and let go...', 'It lands on the far post. First try! (It was the **ninth** try.)'); await newRide(g, 'Zip wire', 'Hold on, and do not look down. All right, look down **once**.'); }
  if (await yes(g, dir > 0 ? 'Zip across the **canyon**?' : 'Zip back again?')) return g.zip(dir);
}
async function isleDig(g, ...l) { if (g.F.page3) return g.say(null, 'Nothing here. You already have the page.'); if (!g.F.parrots) return g.say(null, 'It looks like a good place to dig. But why **here**?', 'There is a sign by the parrots.'); g.fx('dig'); return g.say(null, ...l); }
async function moonDig(g, ...l) { if (g.F.page7) return g.say(null, 'Just footprints now.'); if (!g.F.mim) return g.say(null, 'Footprints! There are three trails up here. Which one is **hers**?', 'Maybe somebody **saw** her.'); return g.say(null, ...l); }
async function train1(g) {
  const F = g.F; if (F.train_ok) { if (await yes(g, 'Take the train to **Star Hill**?')) return g.train(1); return; } if (!F.train) { F.train = 1; g.remember('train', 'The steam train by the town. It has no coal.'); }
  if (!F.coal) return g.say('rosa', 'The 10.15 to Star Hill is running a **bit** late.', 'About a year. We are out of **coal**.', 'It used to come from the **Old Mine**. But the mine has been shut for ages.');
  F.train_ok = 1; g.done('train'); g.done('coal'); g.fx('win'); g.cheer(); await g.say('rosa', 'Is that **COAL**? Give it here! In it goes!', '**Chuff... chuff... CHOO CHOOOO!**'); await newRide(g, 'Steam train', 'Right through the mountain, and up to **Star Hill**.'); return g.train(1);
}
async function mineRide(g) {
  await g.cart(0); for (;;) { await g.say(null, 'The track splits! There is a sign.', '"**Red** burns you. **Green** stings you."', '"Follow the colour of the **sky**."'); const i = await g.ask(null, 'Which way?', ['The red crystals', 'The blue crystals', 'The green crystals']); if (i === 1) break; g.fx('bang'); await g.cart(i === 0 ? 'red' : 'green'); await g.say(null, i === 0 ? 'Hot! Hot! **HOT!** The cart shoots round in a circle.' : 'Ow! Ooh! Ouch! The cart shoots round in a **circle**.', 'What colour is the **sky**?'); }
  await g.cart(1); for (;;) { await g.say(null, 'It splits again! Another sign.', '"One way goes **up** to the bats. One way goes **down** to a friend."', '"**Bats** do not make good friends."'); const i = await g.ask(null, 'Which way?', ['Up', 'Down']); if (i === 1) break; await g.cart('bats'); await g.say(null, '**Flap flap flap flap!** You go round again with a bat on your head.', 'He is not a good friend. The sign did **say**.'); }
  await g.cart(2); return g.arrive();
}
