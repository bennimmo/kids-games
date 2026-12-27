// Computer tank personalities: how they drive, which weapons they like and what they say.
// Looks only on other devices (bubbles are picked at random on each screen).
import { TANK_COLORS } from './render.js';

const L = (...a) => a;
export const PERSONAS = {
  brave: {
    name: 'Captain Boom', look: { color: '#e53935', hat: '🪖', flag: '⚡' },
    drive: 'toward', fav: ['boot', 'cupcake', 'chicken', 'sock'], funChance: 0.45, wobble: 1,
    lines: {
      turn: L('Charge! 💪', 'Here I come!', 'Fear me!', 'Out of my way!'),
      hit: L('Bullseye! 🎯', 'Take that!', 'BOOM, baby!', 'Who\'s next?'),
      miss: L('Grr, missed!', 'Next time…', 'Lucky you!'),
      oops: L('Ow! My own fault…', 'That one was a test.'),
      hurt: L('Is that all?', 'Ha, that tickled!', 'You\'ll pay for that!'),
      die: L('I\'ll be back!', 'Tell my mum…'),
      win: L('Champion! 🏆', 'Too strong!'),
    },
  },
  scaredy: {
    name: 'Scaredy Cat', look: { color: '#fdd835', hat: '🎀', flag: '❤️' },
    drive: 'away', fav: ['custard', 'whoopee', 'cloud'], funChance: 0.4, wobble: 1.2, hides: true,
    lines: {
      turn: L('Eek! My turn? 😱', 'Don\'t hurt me!', 'Hide, hide, hide!', 'I\'m shaking!'),
      hit: L('Sorry!! 😬', 'Oops, did I do that?', 'Please don\'t be cross!'),
      miss: L('Phew… 😅', 'Was that OK?'),
      oops: L('WAAAH! Me again!', 'Why me?!'),
      hurt: L('WAAAH! 😭', 'Mummy!', 'Ow ow ow!', 'Not fair!'),
      die: L('Told you so! 😵', 'Goodbye, cruel world!'),
      win: L('I won?! 😲', 'Was it me?!'),
    },
  },
  silly: {
    name: 'Bonkers', look: { color: '#8e24aa', hat: '🎉', flag: '🦄' },
    drive: 'random', fav: ['chicken', 'whoopee', 'firework', 'cloud', 'yoyo', 'toilet'], funChance: 0.85, wobble: 1.7,
    lines: {
      turn: L('Wheee! 🤪', 'Banana time!', 'Beep boop!', 'Where am I?', 'La la la!'),
      hit: L('Hee hee! 🤭', 'Splat!', 'Did I win yet?'),
      miss: L('Whoopsie! 🙃', 'I meant that!', 'Look, a bird!'),
      oops: L('Bonk! 🤕', 'Who did that? Oh, me.'),
      hurt: L('My hat!', 'Bonk!', 'Tickles!'),
      die: L('Byeeee! 👋', 'To the moon!'),
      win: L('Party time! 🎉', 'Dance with me!'),
    },
  },
  sneaky: {
    name: 'Sneaky Sid', look: { color: '#212121', hat: '🎩', flag: '🏴‍☠️' },
    drive: 'crate', fav: ['mole', 'sock', 'magnet', 'shrink'], funChance: 0.55, wobble: 1,
    lines: {
      turn: L('Shhh… 🤫', 'Sneaky sneaky…', 'Nobody look!', 'Heh heh heh…'),
      hit: L('Gotcha! 😏', 'Surprise!', 'Didn\'t see that coming!'),
      miss: L('Hmm… 🤔', 'Part of my plan.'),
      oops: L('Curses! Wrong way!', 'Nobody saw that.'),
      hurt: L('Hey! Rude!', 'I\'ll remember that…'),
      die: L('Curses! 😤', 'You haven\'t seen the last of me…'),
      win: L('Too sneaky! 😎', 'All part of the plan.'),
    },
  },
  showoff: {
    name: 'Fancy Pants', look: { color: '#ec407a', hat: '👑', flag: '⭐' },
    drive: 'wiggle', fav: ['firework', 'cupcake', 'shrink', 'chicken'], funChance: 0.6, wobble: 1,
    lines: {
      turn: L('Watch this! ✨', 'Too easy!', 'Ta-da!', 'Make way for the star!'),
      hit: L('Nailed it! 💅', 'Skills!', 'Take a picture!'),
      miss: L('That was practice.', 'The wind did it!', 'I let you off.'),
      oops: L('Ouch! Not the face!', 'My paint job!'),
      hurt: L('My paint! 😤', 'Do you know who I am?'),
      die: L('Not my best day…', 'Tell everyone I was amazing!'),
      win: L('Who\'s the best? Me! 👑', 'Bow down!'),
    },
  },
};
export const PERSONA_IDS = Object.keys(PERSONAS);

// Which personality a computer tank has, from its name (so every screen agrees).
export function personaOf(name) {
  const hit = PERSONA_IDS.find(id => PERSONAS[id].name === name);
  if (hit) return hit;
  let h = 0;
  for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PERSONA_IDS[h % PERSONA_IDS.length];
}
export function botLook(id) {
  const p = PERSONAS[id] || PERSONAS.brave;
  return { name: p.name, ...p.look, color: TANK_COLORS.includes(p.look.color) ? p.look.color : TANK_COLORS[0] };
}
// The next personality not already used in a list of names.
export function nextPersona(usedNames) {
  const free = PERSONA_IDS.filter(id => !usedNames.includes(PERSONAS[id].name));
  const list = free.length ? free : PERSONA_IDS;
  return list[Math.floor(Math.random() * list.length)];
}
export function line(id, kind) {
  const p = PERSONAS[id];
  const list = p && p.lines[kind];
  return list ? list[Math.floor(Math.random() * list.length)] : '';
}
