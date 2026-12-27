// The Wise One's riddles, which are not very hard, and the words and pictures on the stones people stand on. Stones are sent as numbers, so TV and phones share this list.
export const RIDDLES = [
  ['What is 1 + 1?', '2', '🐟', '700'], ['Which one is a duck?', '🦆', '🚗', '🧦'], ['Which one is the elephant?', '🐘', '🐜', '🍕'], ['Who is asleep?', '😴', '😀', '🤪'],
  ['Which one is NOT a cat?', '🥔', '🐱', '🐈'], ['Which one is blue?', '🔵', '🔴', '🟡'], ['How many noses do you have?', '1', '15', '0'], ['Who says MOO?', '🐄', '🚀', '🥦'],
  ['Where is up?', '⬆️', '⬇️', '🥕'], ['What do you put on your foot?', '👟', '🎂', '🚂'], ['What is wet?', '💧', '🔥', '🪨'], ['Which one can you eat?', '🍎', '🛋️', '🌋'],
  ['What comes after 1, 2, 3?', '4', 'BANANA', '1'], ['Which one is a face?', '🙂', '🚪', '🧱'], ['Who lives in the sea?', '🐙', '🐪', '🐔'],
];
export const SIGNS = [...new Set(RIDDLES.flatMap(r => r.slice(1)))];
