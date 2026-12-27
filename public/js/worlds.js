// The worlds the Captain can choose from. Same rules on each, with a different mood.
// mods: slick (lake size), geysers, snow (sneaking piles), angels
export const WORLD_LIST = [
  { id: 'brrr', name: 'Brrr-9', note: 'One big frozen lake. Slippery!', look: 'ice', sky: 'drift', res: 0, seed: 11, scan: { air: '90 below zero', ground: 'One huge lake. The ice cracks', life: 'Small, shy animals. No people' }, mods: { lake: 1.35, geysers: 3, sneaks: 1, angels: 1 } },
  { id: 'whoosh', name: 'Whooshington', note: 'Geysers everywhere. Hold on to your hat', look: 'ice2', sky: 'rose', res: 0, seed: 22, scan: { air: 'Cold and foggy', ground: 'Hot geysers under the snow', life: 'Small, shy animals. No people' }, mods: { lake: .8, geysers: 8, sneaks: 1, angels: 1 } },
  { id: 'fluff', name: 'Fluffenheim', note: 'The snow piles are shy. And sneaky', look: 'ice3', sky: 'mint', res: 0, seed: 33, scan: { air: 'Freezing, very quiet', ground: 'Deep snow. Some of it moves', life: 'Something is hiding in the snow' }, mods: { lake: 1, geysers: 4, sneaks: 3, angels: 2 } },
];
export const worldOf = save => WORLD_LIST.find(w => w.id === save.world) || WORLD_LIST[0];
