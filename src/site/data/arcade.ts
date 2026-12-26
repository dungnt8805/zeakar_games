import type { Locale } from '../i18n/ui';

export type ArcadeCategory = 'puzzle' | 'word' | 'brain' | 'board' | 'skill' | 'arcade' | 'sports';

export interface ArcadeGame {
	id: string;
	title: string;
	category: ArcadeCategory;
	/** Store listing this mini game promotes, if any. */
	gameId?: string;
	/** Languages the playable itself understands; others fall back to English. */
	languages: readonly Locale[] | 'all';
	/** First-party games get same-origin so their best scores can use localStorage. */
	sandbox: string;
	/** Portrait-only games ask phones to stay upright instead of shrinking to a strip in landscape. */
	portraitOnly: boolean;
}

const FIRST_PARTY_SANDBOX = 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox';
// Games drawn on a fixed tall canvas or board; on a sideways phone they would use about a fifth of the screen.
const PORTRAIT_ONLY = new Set([
	'air-hockey', 'ball-maze', 'bottle-flip', 'brick-breaker', 'bubble-shooter', 'candy-rope', 'chicken-cross', 'color-gate',
	'fruit-merge', 'helix-drop', 'hoop-shot', 'jumpy-climb', 'knife-throw', 'mini-golf', 'mini-pinball',
	'number-drop', 'paddle-duel', 'penalty-kick', 'sky-hopper', 'snake', 'stack-up', 'star-defender', 'tower-stack',
]);
const game = (id: string, title: string, category: ArcadeCategory, gameId?: string): ArcadeGame => ({ id, title, category, gameId, languages: 'all', sandbox: FIRST_PARTY_SANDBOX, portraitOnly: PORTRAIT_ONLY.has(id) });

export const ARCADE_CATEGORIES: ArcadeCategory[] = ['puzzle', 'word', 'brain', 'board', 'skill', 'arcade', 'sports'];

export const ARCADE_GAMES: ArcadeGame[] = [
	// Puzzle
	game('sudoku', 'Sudoku', 'puzzle', 'sudoku-challenge'),
	game('kakuro', 'Kakuro', 'puzzle'),
	game('lights-out', 'Lights Out', 'puzzle'),
	game('block-puzzle', 'Block Puzzle', 'puzzle', 'blokito-puzzle'),
	game('falling-blocks', 'Falling Blocks', 'puzzle'),
	game('hexa-sort', 'Hexa Sort', 'puzzle'),
	game('tile-match', 'Tile Match', 'puzzle', 'mochi-tiles'),
	game('mahjong', 'Mahjong Solitaire', 'puzzle'),
	game('2048', '2048', 'puzzle'),
	game('water-sort', 'Water Sort', 'puzzle'),
	game('fruit-merge', 'Fruit Merge', 'puzzle'),
	game('candy-match', 'Candy Match', 'puzzle'),
	game('minesweeper', 'Minesweeper', 'puzzle'),
	game('ball-sort', 'Ball Sort', 'puzzle'),
	game('bus-sort', 'Bus Sort', 'puzzle'),
	game('screw-puzzle', 'Screw Puzzle', 'puzzle'),
	game('parking-escape', 'Parking Escape', 'puzzle'),
	game('box-push', 'Box Push', 'puzzle'),
	game('number-drop', 'Number Drop', 'puzzle'),
	game('nonogram', 'Nonogram', 'puzzle'),
	game('color-connect', 'Color Connect', 'puzzle'),
	game('pipe-connect', 'Pipe Connect', 'puzzle'),
	game('sliding-puzzle', 'Sliding Puzzle', 'puzzle'),
	game('jigsaw', 'Jigsaw Puzzle', 'puzzle'),
	game('candy-rope', 'Candy Rope', 'puzzle'),
	game('color-lines', 'Color Lines', 'puzzle'),
	// Word
	game('word-guess', 'Word Guess', 'word'),
	game('word-search', 'Word Search', 'word'),
	game('crossword', 'Mini Crossword', 'word'),
	game('hangman', 'Hangman', 'word'),
	game('typing-speed', 'Typing Speed', 'word'),
	game('word-scramble', 'Word Scramble', 'word'),
	// Brain
	game('math-rush', 'Math Rush', 'brain', 'math-challenge'),
	game('memory-pairs', 'Memory Pairs', 'brain', 'memory-pairs'),
	game('reaction-test', 'Reaction Test', 'brain'),
	game('simon-says', 'Simon Says', 'brain'),
	game('code-breaker', 'Code Breaker', 'brain'),
	// Board & card
	game('solitaire', 'Solitaire', 'board'),
	game('spider-solitaire', 'Spider Solitaire', 'board'),
	game('freecell', 'FreeCell', 'board'),
	game('pyramid-solitaire', 'Pyramid Solitaire', 'board'),
	game('blackjack', 'Blackjack', 'board'),
	game('poker', 'Poker', 'board'),
	game('draw-poker', 'Draw Poker', 'board'),
	game('high-low', 'High Low', 'board'),
	game('tien-len', 'Tiến Lên', 'board'),
	game('hearts', 'Hearts', 'board'),
	game('crazy-eights', 'Crazy Eights', 'board'),
	game('ludo', 'Ludo', 'board'),
	game('o-an-quan', 'Ô Ăn Quan', 'board'),
	game('sea-battle', 'Sea Battle', 'board'),
	game('tic-tac-toe', 'Tic-Tac-Toe', 'board'),
	game('chess', 'Chess', 'board'),
	game('xiangqi', 'Xiangqi', 'board'),
	game('reversi', 'Reversi', 'board'),
	game('dots-boxes', 'Dots and Boxes', 'board'),
	game('checkers', 'Checkers', 'board'),
	game('four-in-a-row', 'Four in a Row', 'board'),
	game('mancala', 'Mancala', 'board'),
	game('gomoku', 'Gomoku', 'board'),
	game('backgammon', 'Backgammon', 'board'),
	game('yatzy', 'Yatzy', 'board'),
	// Skill
	game('tower-stack', 'Tower Stack', 'skill'),
	game('stack-up', 'Stack Up', 'skill'),
	game('bridge-hero', 'Bridge Hero', 'skill'),
	game('knife-throw', 'Knife Throw', 'skill'),
	game('tap-tiles', 'Tap Tiles', 'skill'),
	game('swing-hook', 'Swing Hook', 'skill'),
	game('helix-drop', 'Helix Drop', 'skill'),
	game('color-gate', 'Color Gate', 'skill'),
	game('bottle-flip', 'Bottle Flip', 'skill'),
	game('ball-maze', 'Ball Maze', 'skill'),
	// Arcade
	game('crowd-rush', 'Crowd Rush', 'arcade'),
	game('hungry-hole', 'Hungry Hole', 'arcade'),
	game('snake-arena', 'Snake Arena', 'arcade'),
	game('color-claim', 'Color Claim', 'arcade'),
	game('maze-muncher', 'Maze Muncher', 'arcade'),
	game('marble-chain', 'Marble Chain', 'arcade'),
	game('fishing', 'Fishing Frenzy', 'arcade'),
	game('castle-smash', 'Castle Smash', 'arcade'),
	game('burger-shop', 'Burger Shop', 'arcade'),
	game('pixel-jumper', 'Pixel Jumper', 'arcade'),
	game('zombie-survival', 'Zombie Survival', 'arcade'),
	game('space-rocks', 'Space Rocks', 'arcade'),
	game('ninja-run', 'Ninja Run', 'arcade'),
	game('bomb-blast', 'Bomb Blast', 'arcade'),
	game('tank-duel', 'Tank Duel', 'arcade'),
	game('city-defense', 'City Defense', 'arcade'),
	game('jet-dash', 'Jet Dash', 'arcade'),
	game('light-cycles', 'Light Cycles', 'arcade'),
	game('beat-dash', 'Beat Dash', 'arcade'),
	game('rail-rush', 'Rail Rush', 'arcade'),
	game('rooftop-duel', 'Rooftop Duel', 'arcade'),
	game('slope-roll', 'Slope Roll', 'arcade'),
	game('idle-bakery', 'Idle Bakery', 'arcade'),
	game('territory-war', 'Territory War', 'arcade'),
	game('tower-defense', 'Tower Defense', 'arcade'),
	game('fruit-slice', 'Fruit Slice', 'arcade'),
	game('bubble-shooter', 'Bubble Shooter', 'arcade'),
	game('snake', 'Snake', 'arcade'),
	game('chicken-cross', 'Chicken Cross', 'arcade'),
	game('jumpy-climb', 'Jumpy Climb', 'arcade'),
	game('sky-hopper', 'Sky Hopper', 'arcade'),
	game('brick-breaker', 'Brick Breaker', 'arcade'),
	game('star-defender', 'Star Defender', 'arcade'),
	game('mole-smash', 'Mole Smash', 'arcade'),
	game('mini-pinball', 'Mini Pinball', 'arcade'),
	game('gold-digger', 'Gold Digger', 'arcade'),
	game('blob-arena', 'Blob Arena', 'arcade'),
	game('haggle-harbor', 'Haggle Harbor', 'arcade'),
	game('crowns-cargo', 'Crowns & Cargo', 'arcade'),
	{ id: 'aster-strike', title: 'Aster Strike', category: 'arcade', gameId: 'aster-strike', languages: ['en', 'vi'], sandbox: 'allow-scripts allow-popups allow-popups-to-escape-sandbox', portraitOnly: false },
	// Sports
	game('turbo-racing', 'Turbo Racing', 'sports'),
	game('drift-king', 'Drift King', 'sports'),
	game('moto-stunts', 'Moto Stunts', 'sports'),
	game('hill-climber', 'Hill Climber', 'sports'),
	game('bowling', 'Bowling', 'sports'),
	game('archery', 'Archery', 'sports'),
	game('darts', 'Darts', 'sports'),
	game('ski-slope', 'Ski Slope', 'sports'),
	game('table-tennis', 'Table Tennis', 'sports'),
	game('head-ball', 'Head Ball', 'sports'),
	game('beach-volley', 'Beach Volley', 'sports'),
	game('home-run', 'Home Run', 'sports'),
	game('badminton', 'Badminton', 'sports'),
	game('billiards', 'Billiards', 'sports'),
	game('hoop-shot', 'Hoop Shot', 'sports'),
	game('penalty-kick', 'Penalty Kick', 'sports'),
	game('mini-golf', 'Mini Golf', 'sports'),
	game('air-hockey', 'Air Hockey', 'sports'),
	game('paddle-duel', 'Paddle Duel', 'sports'),
];

/** Screenshot used for social cards and structured data; captured from the game itself. */
export const arcadeCover = (game: ArcadeGame) => `/media/arcade/${game.id}.jpg`;

export function playableUrl(game: ArcadeGame, lang: Locale) {
	const supported = game.languages === 'all' || game.languages.includes(lang);
	return `/playable/${game.id}/index.html?lang=${supported ? lang : 'en'}`;
}
