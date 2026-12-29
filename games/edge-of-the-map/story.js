// The Edge of the Map: all the words. Short sentences. **Bold** = a word that matters.
// Every script gets `g`: say(who, ...lines), ask(who, line, options) -> number, remember(id, line), done(id),
// F (flags that are saved), plus a few actions (see game.js).

import { FOLK, FOLK_SCRIPTS } from './folk.js';
import { MORE_PEOPLE, ZONE_PEOPLE, MORE_PLACES, MORE_SCRIPTS, PAGES, pageCount, nextHint } from './tale.js';

export const PEOPLE = {
  marla: { name: 'Marla', x: 5.6, z: 5.4, ry: 0.5, col: 0xff9f6b, trim: 0x2fa7b5, look: { body: 'round', eyes: 'big', mouth: 'smile', top: 'tuft', scarf: 1, brows: 'thin' } },
  tam: { name: 'Old Tam', x: 12.6, z: -10.6, ry: 0.4, col: 0x8fb8a0, trim: 0xd9a860, look: { body: 'tall', eyes: 'sleepy', mouth: 'wavy', brows: 'bushy', nose: 'long', hat: 'explorer', cheeks: 0 } },
  juno: { name: 'Juno', x: 20.4, z: -9.6, ry: 0.3, col: 0xffd23f, trim: 0xa45be0, s: 0.92, look: { body: 'small', eyes: 'big', mouth: 'grin', top: 'bunny', scarf: 1 } },
  pip: { name: 'Pip', x: -5.6, z: -6.8, ry: -0.3, col: 0x3fa0f0, trim: 0xf0483e, s: 0.95, look: { body: 'small', eyes: 'dot', nose: 'beak', mouth: 'none', top: 'mohawk', pack: 1, cheeks: 1 } },
  otto: { name: 'Otto', x: -7, z: 84, ry: 2.8, col: 0x74b84a, trim: 0xffb52b, look: { body: 'round', eyes: 'sleepy', mouth: 'wavy', spots: 1, top: 'none' } },
  bo: { name: 'Skipper Bo', x: 106.5, z: 29.5, ry: -1.2, col: 0xf0705a, trim: 0x2c5fa8, look: { body: 'round', eyes: 'dot', mouth: 'grin', brows: 'bushy', hat: 'beanie', nose: 'button' } },
  isla: { name: 'Isla', x: 9.5, z: -128, ry: 0.4, col: 0xf6f2ea, trim: 0xf0483e, look: { body: 'tall', eyes: 'big', mouth: 'smile', top: 'horns', scarf: 1, nose: 'button' } },
  ...MORE_PEOPLE, ...ZONE_PEOPLE, ...FOLK,
};

export const PLACES = [ // shown on the map once you've been near
  { id: 'town', name: 'Kettle Town', x: 0, z: 0, r: 26 }, { id: 'bog', name: 'Bubble Bog', x: 0, z: 96, r: 30 }, { id: 'wood', name: 'Deep Wood', x: -88, z: 6, r: 34 },
  { id: 'coast', name: 'Wreck Coast', x: 106, z: 14, r: 26 }, { id: 'peaks', name: 'Snowy Peaks', x: 15, z: -142, r: 42 }, { id: 'rock', name: 'Lookout Rock', x: 160, z: -14, r: 18 }, { id: 'mine', name: 'Old Mine', x: -110, z: -30, r: 14 }, ...MORE_PLACES,
];

const CW = 'wren';
export const SCRIPTS = {
  ...FOLK_SCRIPTS,
  async intro(g) {
    await g.say(null, '**Captain Wren** was the greatest explorer in the world.', 'One day she flew off the **edge of the map**.', 'She never came back.', 'That was a year ago. Now the rivers are drying up, and nobody knows why.');
    await g.say('marla', `There you are, ${g.name}! Come and see what the post bird found.`, "It's **Captain Wren's journal**. The pages have been torn out.", 'All that is left is one line. "I know where the water comes from."');
    g.F.journal = 1; g.remember('pages', "Captain Wren's journal has 7 pages missing."); g.fx('get');
    await g.say('marla', 'You always wanted to be an explorer. Well, here is your chance.', 'Have a look round. Talk to people. You never know who saw something.');
  },

  async 'person-marla'(g) {
    if (g.F.done) return g.say('marla', 'The kettle! The kettle is **boiling**!', `Tea for the whole town! And the first cup is for you, ${g.name}.`);
    const n = pageCount(g.F); if (n === 7) return g.say('marla', 'All **seven** pages! So she went **north**?', 'Then what are you doing here? Go and get her!');
    if (n) return g.say('marla', n === 1 ? 'You found a page! A real one!' : `**${n}** pages! You are as good as Wren.`, g.F.compass ? 'So nobody was chasing her at all? Poor **Moth**.' : "Somebody was **following** her? I don't like the sound of that.", n === 6 ? 'Just **one** more to find.' : `There are ${7 - n} more pages out there. Keep your eyes open.`);
    if (g.F.fixed) return g.say('marla', 'I saw you fly over my roof!', "Wren used to wave at me from that very balloon.");
    if (g.F.tank) return g.say('marla', "That's a gas tank. Wren used to come back from the **south** with it full.", 'She smelled terrible.');
    const i = await g.ask('marla', 'What would you like to know?', ['Who was Captain Wren?', 'Why is it so dry?', "What's with the giant kettle?"]);
    if (i === 0) await g.say('marla', 'She lived by the red **barn**, just past the houses.', 'She never walked anywhere if she could fly.');
    if (i === 1) await g.say('marla', 'Nobody knows. Old **Tam** looks after the well. Ask him.');
    if (i === 2) await g.say('marla', 'It used to boil every morning. Tea for the whole town!', "Now there isn't enough water to fill it.");
  },
  async 'person-tam'(g) {
    if (g.F.done) return g.say('tam', 'I dropped a stone in the well this morning. I counted to **one**.', 'Then it splashed me in the face. Best day of my life.');
    if (g.raining) return g.say('tam', 'Rain? That was **eleven** drops. I counted.', 'That was not a shower. That was a **sneeze**.');
    if (g.F.page1) return g.say('tam', 'All the rivers come from one place? Hmm.', 'My grandad used to say that. Everyone laughed at him.');
    await g.say('tam', 'See this well? I drop a stone in every day and count.', 'Last week I counted to **four** before the splash. Today I counted to **six**.');
    const i = await g.ask('tam', 'So what does that tell you?', ['The water is getting lower', 'The stones are getting smaller', 'You are counting faster']);
    if (i === 0) { await g.say('tam', 'Clever. The stone falls further, so the water is **lower**.', 'If it carries on, there will be none left by summer.'); g.remember('well', 'The water in the well is getting lower every day.'); }
    if (i === 1) await g.say('tam', 'Ha! Same size every time. I check. Think again.');
    if (i === 2) await g.say('tam', 'Cheeky. I count with my foot. Tap, tap, tap. Think again.');
  },
  async 'person-juno'(g) {
    if (g.F.done) return g.say('juno', 'You went past the **edge of the map**! What did it look like?', 'I am drawing a new map. It has an extra bit at the top.');
    if (g.F.glider_ok) return g.say('juno', 'You have got her **glider** too? Jump off the **Snowy Peaks** with it!', 'You could get all the way home.');
    if (g.F.fixed) return g.say('juno', 'You FIXED it! Can I have a go? Please?', "Did you know the wind goes different ways **up high** and **down low**?");
    if (g.F.tank === 'full') return g.say('juno', "Your tank is pulling **upwards**! It wants to fly!", 'Quick, take it to the balloon!');
    if (g.F.tank) return g.say('juno', 'The gas comes from **Bubble Bog**. Follow the path **south** from the kettle.', "I'm not allowed to go. I came home green last time.");
    await g.say('juno', "Psst. That's Captain Wren's **balloon** over there. It's been flat for a year.", "I tried blowing it up. I got very dizzy.");
  },
  async 'person-pip'(g) {
    if (!g.F.met_pip) { g.F.met_pip = 1; await g.say('pip', "Pip's the name. Post is the game.", "I fly over the whole world every day, so I see everything.", 'If you ever get stuck, **call me**. I can tow you home.'); }
    const i = await g.ask('pip', 'What do you want to know?', ['What have you seen lately?', 'Where did you find the journal?', 'How does the wind work?']);
    if (i === 0) await g.say('pip', ...nextHint(g.F));
    if (i === 1) { await g.say('pip', 'It fell out of the sky! It hit me on the beak.', 'I was flying past the **Snowy Peaks** at the time. Up in the north.'); g.remember('peaks', 'The journal fell out of the sky near the Snowy Peaks, in the north.'); }
    if (i === 2 && g.F.bigtank) return g.say('pip', '**Low** wind blows **east**. **High** wind blows **north**.', 'And right at the **top**, the wind blows to the **Sky Islands**.');
    if (i === 2) await g.say('pip', '**Low** wind blows **east**, to the coast.', '**High** wind blows **north**, to the peaks.', "That's all there is to it. Up or down. You choose.");
  },
  async 'person-otto'(g) {
    if (g.F.done) return g.say('otto', 'It rained on my hat. It has **shrunk**.', 'It fits me now.');
    if (g.F.petrol) return g.say('otto', 'My hat. My lovely hat. I will never sit it on a bubble again.', g.F.car_ok ? 'Did that can of **petrol** come in handy?' : 'That can is full of **petrol**. Something with wheels would like it.');
    if (g.F.hat) {
      await g.say('otto', 'Is that... **my hat**?', 'You went all the way up **there** for it? Nobody has ever been that nice to me.', 'Here. Have my chair. It is a can of **petrol**. Fitz lent it to me.');
      g.F.petrol = 1; g.fx('get'); g.cheer(); g.done('hat'); g.remember('petrol', 'A full can of petrol from Otto. What runs on petrol?'); return g.say(null, 'A full can of **petrol**! Have you seen anything that needs it?');
    }
    if (g.F.tank === 'full' || g.F.fixed) return g.say('otto', 'You worked it out, then.', 'My **green hat** is still up there somewhere. It went off on a **gold** bubble.', 'The wind took it **east**, out to sea.');
    await g.say('otto', 'Mind your feet. The bubbles are lively today.');
    if (!g.F.tank) return g.say('otto', 'Captain Wren used to come here with a **gas tank**. Same size as a big teapot.', "Haven't seen her for ages.");
    const i = await g.ask('otto', 'You want gas? There are three kinds.', ['Which one is best?', 'What happened to your hat?']);
    if (i === 0) await g.say('otto', "Depends what you want it to **do**. There's a sign back there. Well, most of a sign.");
    if (i === 1) await g.say('otto', 'I sat it down on a bubble for one second.', 'One second! Off it went, **over the trees**. Never saw it again.', "I can't remember which colour. It wasn't the **purple** one, I know that. Purple just goes bang.");
  },
  async 'person-bo'(g) {
    if (g.F.done) return g.say('bo', 'High tide! A proper **high tide**! I had forgotten what it looked like.');
    if (g.F.boat_ok) return g.say('bo', 'She floats! She sails! She does not even leak much!', 'Go **east**, through the mist. There are **three** isles out there.', 'There is a fourth one, but it is too far for a small boat. You would need something **bigger**.');
    if (!g.F.boat) { g.F.boat = 1; g.remember('boat', 'A blue boat at Wreck Coast. It has no sail.'); }
    await g.say('bo', "That's my boat. Best boat on the coast. Goes nowhere.", 'The storm ate my **sail**. I need one big piece of **cloth**.', 'And before you ask, no, my trousers are not big enough. I tried.');
    const i = await g.ask('bo', 'Anything else?', ['Where would you sail to?', "What's that rock out there?", 'No thanks']);
    if (i === 0) await g.say('bo', "The **hidden isles**. You can't see them from here. That's why they're hidden.");
    if (i === 1) await g.say('bo', "**Lookout Rock**. Too steep to climb. You'd have to drop in from above.", 'Captain Wren did it once. On the **low** wind.');
  },
  async 'person-isla'(g) {
    if (g.F.done) return g.say('isla', 'The snow is melting into the rivers again. Listen!', 'Good thing there is plenty more where that came from.');
    if (g.F.page1) return g.say('isla', 'So that is what she hid.', 'I did see someone behind her, you know. Small balloon. **Black**.', "I thought they were friends.");
    await g.say('isla', 'A visitor! Mind the edge.', 'You came in **her** balloon. Captain Wren camped here for three nights.', "She buried something, then she left in a hurry. There's a **note** on her tent.");
    if (g.F.camp) await g.say('isla', 'Read it slowly. She was very fussy about **details**.');
  },

  async kettle(g) { if (g.F.done) return g.say(null, 'The giant kettle is **boiling**. It smells of tea and biscuits.', 'Somebody has painted the words **every day** back on.'); await g.say(null, 'The giant kettle of Kettle Town. It has a painted sign.', '"Boiled every day for 200 years." Somebody has crossed out **every day**.'); },
  async well(g) { if (g.F.done) return g.say(null, 'You drop in a pebble. **Splash!** It is full right to the top.'); await g.say(null, 'You drop in a pebble. One... two... three... four... five... **six**... plop.'); },
  async museum(g) { g.openMuseum(); },
  async table(g) { g.openMaker(); },
  async 'sign-town'(g) { await g.say(null, '**North:** the red barn, then nothing but cliffs.', '**South:** Bubble Bog. Bring a peg for your nose.', '**East:** the garage, the station and Wreck Coast. **West:** Deep Wood.'); },
  async 'sign-wood'(g) { await g.say(null, '"Deep Wood. Stay on the path."', 'Underneath, somebody has scratched: "All the good stuff is **off** the path. C.W."'); },
  async 'sign-coast'(g) { await g.say(null, '"Wreck Coast. No swimming, no diving, no whale riding."'); },
  async 'sign-bog'(g) {
    await g.say(null, "It's one of Captain Wren's signs. The bottom has rotted away.", '"There are three gases here. Only one is any good for a balloon."', '"**Green** bubbles sink."', '"**Purple** bubbles pop."', '"**Gold** bubbles..." The rest is gone.');
    g.remember('bubbles', "Wren's sign: green bubbles sink. Purple bubbles pop. The gold part is missing.");
  },

  async tank(g) {
    await g.say(null, 'An old **gas tank**. It has "C. Wren" painted on the side.', 'It is as light as a feather. It must be **empty**.');
    g.F.tank = 'empty'; g.fx('get');
  },
  async balloon(g) {
    if (g.zone) { if ((await g.ask(null, g.zone === 'sky' ? 'Fly back **down** to the world?' : 'Fly back **home**?', ['Yes!', 'Not yet'])) === 0) await g.flyDown(); return; }
    if (!g.F.sawBalloon) {
      g.F.sawBalloon = 1; g.remember('balloon', "Captain Wren's balloon is by the red barn. It is empty.");
      await g.say(null, "A hot air balloon, lying flat in the grass. There's a note pinned to the basket.");
      await g.say(CW, '"She flies well, but she is **empty**."', '"She will need gas from the **bog**. Take the tank."');
      return;
    }
    if (g.F.tank === 'full') return g.fillBalloon();
    if (!g.F.fixed) return g.say(null, g.F.tank ? 'The balloon is still flat, and your tank is empty.' : 'Still flat. The note says to take the **tank**.');
    if (g.fuel > 0.3) return g.takeOff();
    await g.say(null, 'Not enough gas left for a trip.', g.F.tank ? 'Your tank is empty too. You need some of the right **bubbles**.' : 'You need to fill the tank.');
  },
  async 'vent-green'(g) {
    if (!g.F.tank) return g.say(null, '**Green** bubbles. They plop over the side and roll into the mud.');
    if (g.F.tank === 'full') return g.say(null, 'Your tank is already full.');
    if (!(await g.ask(null, 'Fill the tank with **green** bubbles?', ['Yes', 'Not yet'])) ) { g.fx('sink'); await g.say(null, 'The tank gets heavier... and heavier...', 'Your feet start to sink into the mud. You quickly tip it all out.', 'A balloon needs to go the **other** way.'); }
  },
  async 'vent-purple'(g) {
    if (!g.F.tank) return g.say(null, '**Purple** bubbles. They get bigger and bigger, and then... **BANG!**');
    if (g.F.tank === 'full') return g.say(null, 'Your tank is already full.');
    if (!(await g.ask(null, 'Fill the tank with **purple** bubbles?', ['Yes', 'Not yet'])) ) { g.fx('bang'); await g.say(null, '**BANG!** The lid flies off. You are purple from head to toe.', 'Would you really want that over your head, high in the sky?'); }
  },
  async 'vent-gold'(g) {
    if (!g.F.tank) return g.say(null, '**Gold** bubbles. You watch one go. It gets smaller and smaller, up into the clouds.');
    if (g.F.tank === 'full') return g.say(null, 'Your tank is already full. It keeps trying to float away.');
    if (!(await g.ask(null, 'Fill the tank with **gold** bubbles?', ['Yes', 'Not yet'])) ) {
      g.F.tank = 'full'; g.fx('win'); g.cheer(); g.done('bubbles');
      await g.say(null, 'The tank gets lighter... and lighter... and pulls **up** on your arm!', g.F.fixed ? 'Full again.' : 'That is the one. Gold bubbles **rise**.');
    }
  },
  'vent-gold-peaks': g => SCRIPTS['vent-gold'](g),
  'vent-gold-rock': g => SCRIPTS['vent-gold'](g),
  'vent-gold-sky': g => SCRIPTS['vent-gold'](g),

  async wreck(g) { await g.say(null, 'A huge old ship, stuck fast on the sand.', 'The name on the side says "**The Unsinkable**". Oh dear.'); },

  async 'note-rock'(g) {
    await g.say(CW, '"If you are reading this, you know how to use the **low** wind. Good."', '"You can see everything from here. Except the place I am looking for."', '"The **high** wind goes where I went next."');
    g.remember('rock', "Wren's note on Lookout Rock: the high wind goes where she went next.");
  },
  async 'note-camp'(g) {
    g.F.camp = 1;
    await g.say(CW, '"I have hidden my first page. I do not want just **anyone** to find it."', '"Find a tall stone with **two** holes."', '"It stands beside a **broken** tree."', '"Dig in the snow there. Nowhere else!"');
    g.remember('camp', 'The page is buried by a stone with TWO holes, beside a BROKEN tree.');
  },
  async 'dig-a'(g) { return dig(g, 'You dig... and dig... and find a very cross **worm**.', 'Look at the stone. How many holes does it have?'); },
  async 'dig-b'(g) { return dig(g, 'You dig... and find an old **sock**. It is frozen solid.', 'Two holes in the stone. But is that tree **broken**?'); },
  async 'dig-c'(g) {
    if (g.F.page1) return g.say(null, 'Just an empty hole now.');
    if (!g.F.camp) return g.say(null, 'The snow looks soft here. But why would you dig?', 'Maybe somebody left a **note** about it.');
    g.dig('dig-c'); g.fx('win'); g.cheer();
    await g.say(null, 'Your hands hit something hard. A little tin **box**!', "Inside is a page from Captain Wren's journal.");
    g.F.page1 = 1; g.done('camp'); g.done('peaks');
    await g.showPage(1);
    g.remember('follow', 'Somebody was following Captain Wren.');
    await g.say(null, 'You look up. Far away to the east, a small **black balloon** slips behind a cloud.', 'Then it is gone.');
    await g.card('1 of 7', 'Your first page!', 'There are **6 more pages**, all over the world. If you get stuck, ask **Pip** what he has seen lately.', 'Keep exploring');
  },
};
async function dig(g, ...lines) {
  if (g.F.page1) return g.say(null, 'Nothing here. You already found the page.');
  if (!g.F.camp) return g.say(null, 'The snow looks soft here. But why would you dig?', 'Maybe somebody left a **note** about it.');
  g.fx('dig'); return g.say(null, ...lines);
}
Object.assign(SCRIPTS, MORE_SCRIPTS);
