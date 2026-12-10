import type { CSSProperties } from 'react';
import { arcadeCover, type ArcadeGame } from '@/site/data/arcade';
import { getGames } from '@/site/data/games';
import { localizedArcadePath, localizedGamePath, UI_TRANSLATIONS, type Locale } from '@/site/i18n/ui';

const fruits = ['🍉', '?', '?', '🍇', '?', '🍉', '🍓', '?'];
const tiles = [2, 4, 8, 16, 32, 128, 512, 2048];
const brickColors = ['#ff6b6b', '#ff9f43', '#feca57', '#7bd389', '#54a0ff'];
const crosswordCells = ['C', 'A', 'T', '', '', '', 'R', '', '', 'B', 'E', 'E', '', '', 'E', ''];
const hangmanSlots = ['P', '', 'N', 'G', 'U', '', 'N'];
const sudokuCells = ['5', '3', '', '', '7', '', '6', '', '', '1', '9', '5', '', '9', '8', '', '', '6'];
const blockCells = [1, 1, 0, 0, 2, 1, 0, 0, 3, 2, 0, 0, 3, 3, 2, 4, 4, 0, 3, 0, 4, 4, 0, 0, 0];
const mineCells = ['1', '1', '2', '', '1', '🚩', '3', '', '1', '2', '', '', '', '1', '', ''];
const solitaireCards = [['A', '♠'], ['K', '♥'], ['Q', '♦']];
const wordRows = [['C', 'R', 'A', 'N', 'E'], ['S', 'M', 'I', 'L', 'E']];
const wordStates = [['n', 'p', 'n', 'n', 'c'], ['c', 'c', 'c', 'c', 'c']];
const discs = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 2, 1, 2, 0, 0, 0, 1, 2, 2, 1, 1, 0, 0];
const xo = ['X', 'O', '', '', 'X', 'O', '', '', 'X'];
const bubbleColors = ['#ff6b9a', '#ffd166', '#6ee7b7', '#7cc4ff', '#c4a1ff'];
// Games without hand-drawn card art show a screenshot captured from the game.
const DRAWN = new Set(['2048', 'aster-strike', 'blob-arena', 'block-puzzle', 'brick-breaker', 'bubble-shooter', 'crossword', 'four-in-a-row', 'gold-digger', 'hangman', 'math-rush', 'memory-pairs', 'minesweeper', 'sky-hopper', 'snake', 'solitaire', 'sudoku', 'tic-tac-toe', 'tile-match', 'word-guess']);
const blobs: [string, number, number, number][] = [['#ff7a59', 64, 38, 52], ['#5ac8fa', 30, 70, 22], ['#a78bfa', 40, 24, 72], ['#34c77b', 22, 82, 70], ['#ffcf5c', 18, 16, 28]];

/** An Astro-style inline style string ("left:22%;top:62%") as a React style object. */
const st = (text: string) => Object.fromEntries(text.split(';').filter(Boolean).map(decl => {
	const [prop, ...value] = decl.split(':');
	const key = prop.trim().startsWith('--') ? prop.trim() : prop.trim().replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
	return [key, value.join(':').trim()];
})) as CSSProperties;

/** One game in the arcade grid (ArcadeCard.astro), with its hand-drawn cover art. */
export function ArcadeCard({ lang, game, heading: Heading = 'h2' }: { lang: Locale; game: ArcadeGame; heading?: 'h2' | 'h3' }) {
	const a = UI_TRANSLATIONS[lang].arcade;
	const text = (a.games as Record<string, { tag: string; desc: string }>)[game.id];
	const store = game.gameId ? getGames(lang).find(entry => entry.id === game.gameId) : undefined;
	const href = localizedArcadePath(lang, game.id);
	const id = game.id;
	return (
		<li id={game.id} className="arcade-card">
			<a href={href} tabIndex={-1} aria-hidden="true">
				<div className={`arcade-art art-${game.id}`}>
					{/* eslint-disable @next/next/no-img-element -- covers are served pre-sized from public/media */}
					{!DRAWN.has(id) && <img className="art-shot" src={arcadeCover(game)} alt="" loading="lazy" decoding="async" width="1200" height="630" />}
					{id === 'math-rush' && <><span className="art-sum">7 × 8</span><span className="art-chips"><b>54</b><b>56</b><b>63</b></span></>}
					{id === 'memory-pairs' && <span className="art-cards">{fruits.map((fruit, i) => <b key={i} className={fruit === '?' ? 'is-back' : ''}>{fruit}</b>)}</span>}
					{id === '2048' && <span className="art-tiles">{tiles.map(value => <b key={value} className={`t${value}`}>{value}</b>)}</span>}
					{id === 'crossword' && <span className="art-xw">{crosswordCells.map((letter, i) => letter ? <b key={i}>{letter}</b> : <i key={i}></i>)}</span>}
					{id === 'hangman' && <><svg className="art-gallows" viewBox="0 0 120 130"><path d="M10 124 H80 M30 124 V8 H86 V24" /><circle cx="86" cy="38" r="13" /><path d="M86 51 V88 M86 62 L70 78 M86 62 L102 78" /></svg><span className="art-slots">{hangmanSlots.map((letter, i) => <b key={i}>{letter}</b>)}</span></>}
					{id === 'gold-digger' && <span className="art-mine"><i className="rope"></i><i className="claw"></i><b style={st('left:22%;top:62%;width:44px;height:38px')}></b><b style={st('left:62%;top:74%;width:26px;height:22px')}></b><b className="rock" style={st('left:40%;top:80%;width:30px;height:26px')}></b><em style={st('left:78%;top:56%')}></em></span>}
					{id === 'blob-arena' && <span className="art-blobs">{blobs.map(([color, size, x, y]) => <i key={color} style={st(`background:${color};width:${size}px;height:${size}px;left:${x}%;top:${y}%`)}></i>)}</span>}
					{id === 'sudoku' && <span className="art-sdk">{sudokuCells.map((n, i) => <b key={i} className={i % 5 === 2 ? 'mine' : ''}>{n}</b>)}</span>}
					{id === 'block-puzzle' && <span className="art-block">{blockCells.map((c, i) => <i key={i} className={c ? `c${c}` : ''}></i>)}</span>}
					{id === 'tile-match' && <span className="art-tiles3"><span className="stack">{['🍡', '🍓', '🍡', '🍮', '🍓', '🍡'].map((e, i) => <b key={i}>{e}</b>)}</span><span className="tray"><b>🍮</b><b>🍮</b><i></i><i></i><i></i></span></span>}
					{id === 'minesweeper' && <span className="art-mines">{mineCells.map((c, i) => <b key={i} className={c ? 'open' : ''}>{c}</b>)}</span>}
					{id === 'snake' && <span className="art-snk"><i style={st('left:20%;top:60%;width:46%;height:14%')}></i><i style={st('left:52%;top:30%;width:14%;height:44%')}></i><b style={st('left:52%;top:30%')}></b><em style={st('left:74%;top:30%')}>🍎</em></span>}
					{id === 'solitaire' && <span className="art-cards-fan">{solitaireCards.map(([rank, suit]) => <b key={rank} className={suit === '♠' ? 'black' : ''}><span>{rank}</span><span>{suit}</span></b>)}</span>}
					{id === 'bubble-shooter' && <span className="art-bubbles">{[0, 1, 2, 3, 4, 0, 2, 1, 3].map((c, i) => <i key={i} style={st(`background:${bubbleColors[c]};left:${(i % 5) * 18 + (i >= 5 ? 9 : 0) + 6}%;top:${i >= 5 ? 30 : 12}%`)}></i>)}<b style={st(`background:${bubbleColors[2]}`)}></b></span>}
					{id === 'word-guess' && <span className="art-word">{wordRows.map((row, r) => <span key={r}>{row.map((l, i) => <b key={i} className={wordStates[r][i]}>{l}</b>)}</span>)}</span>}
					{id === 'four-in-a-row' && <span className="art-four">{discs.map((d, i) => <i key={i} className={d === 1 ? 'red' : d === 2 ? 'yellow' : ''}></i>)}</span>}
					{id === 'sky-hopper' && <span className="art-sky"><i className="top" style={st('left:58%;height:34%')}></i><i className="bottom" style={st('left:58%;height:30%')}></i><b></b></span>}
					{id === 'tic-tac-toe' && <span className="art-xo">{xo.map((c, i) => <b key={i} className={c === 'X' ? 'x' : 'o'}>{c}</b>)}<i></i></span>}
					{id === 'brick-breaker' && <span className="art-bricks">{brickColors.map(color => <i key={color} style={st(`--brick:${color}`)}></i>)}<em></em><u></u></span>}
					{id === 'aster-strike' && store && <img src={store.screenshots[0]} alt="" loading="lazy" decoding="async" />}
					{/* eslint-enable @next/next/no-img-element */}
				</div>
			</a>
			<div className="arcade-card-body">
				<p className="game-category">{text.tag}</p>
				<Heading className="arcade-card-title"><a href={href}>{game.title}</a></Heading>
				<p className="arcade-card-text">{text.desc}</p>
				<div className="arcade-card-actions">
					<a href={href} className="primary-action" aria-label={`${a.play}: ${game.title}`}>{a.play} <span aria-hidden="true">▶</span></a>
					{store && <a href={localizedGamePath(lang, store.id)} className="game-detail-link">{a.fullGame} →</a>}
				</div>
			</div>
		</li>
	);
}
