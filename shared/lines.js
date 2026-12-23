export const FORTUNES = [
  'Something small and golden is about to go your way.',
  'The bug is in the last place you will look. Look there first.',
  'A kind message you send today lands harder than you think.',
  'Finish the imperfect thing. I will pet it.',
  'You are one good night of sleep from a great idea.',
  'Someone is quietly proud of you right now.',
  'The next tab you open has the answer. Probably.',
  'Water. Stretch. Then conquer.',
  'Your future self is already saying thank you.',
  'Pineapples do not rush. They arrive sweet.',
  'A tiny risk this week pays off in a big way.',
  'Today is a good day to finish one thing.',
]

export const EXCUSES = {
  setup: 'I can\'t think yet! Whoever built my home still has to give me an AI key.',
  resting: 'Phew, my thoughts got tangled in my hair. Ask me again in a minute?',
  limit: 'Whoa, so many questions! Let me catch my breath for a minute.',
  offline: 'I can\'t hear you, the internet went quiet. Is your connection okay?',
}

export const REACTIONS = {
  grape: ['Ahh, classic me again. Hi!', 'happy'],
  ocean: ['Ahh, che bello! Blue like the lake, sì?', 'shy'],
  pink: ['Look, look! My hair is pink! Am I cute?', 'cuddle'],
  red: ['Hey! Who said you could touch my hair?! Hmph! Now I\'m FURIOUS!', 'angry'],
  vampire: ['Mwa ha ha! I am Vampire Pip! Fear my tiny fangs! Hehe, did I scare you?', 'cackle'],
  xmas: ['Ho ho ho! Merry Christmas! Santa Pip is here, and my reindeer are ready to fly!', 'jolly'],
}

export const GREETINGS = {
  grape: 'Hi! I\'m Pip. Say something to me!',
  ocean: 'Ciao! I\'m Pip. Stay a little while, sì?',
  pink: 'Yay! You\'re here!',
  red: 'Oh great. It\'s YOU.',
  vampire: 'Good evening. I am Vampire Pip. Hehe!',
  xmas: 'Ho ho ho! Merry Christmas!',
}

export const CANNED = new Set([...Object.values(GREETINGS), ...FORTUNES, ...Object.values(EXCUSES), ...Object.values(REACTIONS).map(([text]) => text)])

const GUISES = {
  xmas: /\b(christmas|cristmas|chrismas|crismas|x-?mas|santa|reindeers?|sleigh|jingle bells?|ho ho ho|feliz navidad|buon natale)\b/i,
  vampire: /\b(vampires?|dracula|ghosts?|spooky|scary|scare|creepy|halloween|horror|haunted|zombies?|fangs?|trick or treat|boo+|bhoot|pretham|yakshi)\b/i,
}
const UNDO = /\b(be|go|turn|change|come|back to) (back|normal)\b|\bnormal pip\b/i

export const guiseFor = (text, current) => {
  if (current && UNDO.test(text)) return null
  return Object.keys(GUISES).find(name => GUISES[name].test(text))
}
