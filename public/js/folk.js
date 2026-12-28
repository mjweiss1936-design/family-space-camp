// The peoples you meet in space. Loosely sea creatures, never the same twice in one game. What they say is in lines.js (folk_ID_hi, _who, _want, _deal, _a, _b, _yes, _no). _who gives away what they would like as a gift.
// Answers: [icon, words, 1 they like it / 0 they are not sure / -1 they are insulted]
import { BUILT } from './relics.js';
export const FOLK = [
  { id: 'blub', name: 'Admiral Blub', kind: 'puff', color: '#ffb35a', dark: '#7a3a1a', ship: 'puffer', size: 1.5, blob: '#ffd06a',
    gifts: [['🎩', 'A very tall hat', 1], ['🥄', 'A spoon', 0], ['📌', 'A sharp pin', -1]],
    a: [['🫡', 'Hello, sir!', 1], ['🤷', 'Who are you?', 0], ['🎈', 'You look like a balloon', -1]], b: [['😍', 'Best spikes in space', 1], ['🤔', 'What spikes?', 0], ['😂', 'HA HA HA HA', -1]] },
  { id: 'inka', name: 'Madame Inka', kind: 'octo', color: '#c46aff', dark: '#3a1470', ship: 'octopus', size: 1.05, blob: '#d08aff',
    gifts: [['🧀', 'A giant cheese', 1], ['🪨', 'A rock', 0], ['🧾', 'A very big bill', -1]],
    a: [['🥞', 'Fresh pancakes', 1], ['🧦', 'One old sock', 0], ['🙅', 'Nothing!', -1]], b: [['🧤', 'Eight mittens', 1], ['🤷', 'I don’t know', 0], ['🤢', 'Yuck, eight arms!', -1]] },
  { id: 'pinch', name: 'Duke Pinch', kind: 'shrimp', color: '#ff5ac8', dark: '#6a1460', ship: 'shrimp', size: 2, blob: '#7af0ff',
    gifts: [['🧤', 'Soft mittens', 1], ['🥕', 'A carrot', 0], ['🍼', 'A baby bottle', -1]],
    a: [['👋', 'No, just saying hello', 1], ['😨', 'Please don’t hit us', 0], ['👊', 'YES! FIGHT!', -1]], b: [['💨', 'Make a fart noise', 1], ['📖', 'Read him the manual', 0], ['🤏', 'Call him tiny', -1]] },
  { id: 'wobble', name: 'The Wobble Sisters', kind: 'jelly', color: '#ff9ad8', dark: '#7a2a80', ship: 'jelly', size: 1.35, blob: '#ffa0e0', many: 3,
    gifts: [['🥁', 'A drum', 1], ['🧦', 'A sock', 0], ['🙉', 'Earplugs', -1]],
    a: [['🎶', 'Twinkle Twinkle', 1], ['😱', 'AAAAAAAH!', 0], ['🤐', 'We hate singing', -1]], b: [['🕺', 'Wobble like jelly', 1], ['🧍', 'Stand very still', 0], ['🙄', 'That is silly', -1]] },
  { id: 'gloom', name: 'Captain Gloom', kind: 'lantern', color: '#9a8aff', dark: '#1a1440', ship: 'angler', size: 1.75, blob: '#d8ff8a',
    gifts: [['🧸', 'A teddy bear', 1], ['🧊', 'An ice cube', 0], ['👹', 'A scary mask', -1]],
    a: [['🤗', 'We get scared too', 1], ['🤫', 'We said nothing', 0], ['👻', 'BOO!', -1]], b: [['💡', 'Take one of ours', 1], ['🤷', 'What is a night light?', 0], ['🌑', 'Turn off all the lights', -1]] },
  { id: 'snips', name: 'Officer Snips', kind: 'crab', color: '#ff7a4a', dark: '#1a2a6a', ship: 'crab', size: 2, blob: '#ff8a6a',
    gifts: [['🍩', 'A donut', 1], ['📎', 'A paper clip', 0], ['💰', 'A bag of money', -1]],
    a: [['🙏', 'Sorry, officer', 1], ['🐌', 'Very slowly', 0], ['🏎️', 'Not fast enough!', -1]], b: [['🎓', 'We have a camp diploma', 1], ['🤷', 'What is a license?', 0], ['🍽️', 'We ate it', -1]] },
];
// whoever built the ruins on this world, or else somebody you have not met in this game yet
export const nextFolk = (save, world) => { let L = FOLK.filter(f => !(save.folk || []).includes(f.id)); if (!L.length) { save.folk = []; L = FOLK; } const own = L.find(f => f.id === BUILT[world]?.[0]); if (own) return own; return L[Math.random() * L.length | 0]; };
export const LAST = [['💚', 'Yes! Friends!', 1], ['🤏', 'A little bit', 1], ['⚔️', 'Never!', -1]];
