// What must be called the same everywhere. Goods, ports, houses, ships, captains and officials have a key of their own: their translation in the tables IS the glossary. People and things that stand only inside sentences are listed in EXTRA; each language gives them once in names.<lang>.json.
/** keys whose English text is a name or a term. strict = every sentence with the English word must hold the translation; the others are only reported, because a word may bend in a sentence. */
export const TERMS = [
  { strict: true, match: /^(port\.\w+|ship\.name|ship\.usual\.\w+|ship\.spare\.\d|ines|thomas|annika|marco|gov\.\w+|foe\.\w+)(~\w+)?$/ },
  { strict: false, match: /^(low\.\w+|sign\.(market|shipyard|governor|money|warehouse|tavern)|battle\.(round|chain|grape|repair|board|retreat)|officer\.\w+|led\.title)$/ },
];
export const EXTRA = [
  'Inês', 'Duarte', 'Thomas', 'Hale', 'Annika', 'De Wit & Son', 'Marco', 'Bellini', 'Rui', 'Simão', 'Luzia', 'Tansley', 'Rook', 'Dom Álvaro', 'Dona Branca', 'Doña Luisa', 'Doña Isabel', 'Kalfas', 'Flett', 'Martis', 'Zorzi', 'Agnese', 'Esperança', 'Gerrit', 'Jinbei', 'Rahimah', 'Lin Shouyi', 'Dona Violante', 'Narayan Shenvi', 'Leitão', 'Joris Quick', 'Fell', 'Crewe', 'Pike', 'Gomes', 'Vaz', 'Edwards', 'Bento', 'Vicente', 'Kate', 'Penny',
  'Estrela', 'Constance', 'Vrede', 'Santa Bellina', 'Magpie', 'Good Intent', 'Good Account',
  'Atlantic', 'Europe', 'Asia', 'Americas', 'Africa', 'Finisterre', 'Cape St Vincent', 'Straits', 'Channel', 'Harwich', 'Luanda', 'Navy Office', 'Admiralty', 'East India Company', 'West India Company',
];
/** May stay in Latin letters in every language. */
export const LATIN = ['Crowns & Cargo'];
/** Stay as they are in every language. */
export const SAME = ['game.name'];
/** Full names of people: in a language with Latin letters they may equal the English. */
export const PEOPLE = ['martis', 'kalfas', 'flett', 'luisa', 'branca', 'esperanca', 'crewe', 'officer.gunner', 'officer.carpenter', 'officer.purser', 'officer.pilot', 'officer.boatswain'];
/** A key whose English text holds a name of the list by chance: the ship "Crooked Penny" is not Penny of the crew, "In Good Order" is not the ship. */
export const APART = { 'foe.penny': ['Penny'], 'hale.name': ['Good Order'] };
/** Come into the English table with the switch: a translation may have them before. */
export const BY_SWITCH = ['ines.first', 'thomas.first', 'annika.first', 'marco.first'];
