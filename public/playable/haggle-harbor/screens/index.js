// Registry of screens and overlays. LOCKED.
import { screen as title } from './title.js';
import { screen as captainSelect } from './captain_select.js';
import { screen as port } from './port.js';
import { screen as market } from './market.js';
import { screen as shipyard } from './shipyard.js';
import { screen as guildHall } from './guild_hall.js';
import { screen as seaMap } from './sea_map.js';
import { screen as voyage } from './voyage.js';
import { screen as encounter } from './encounter.js';
import { screen as battle } from './battle.js';
import { screen as result } from './result.js';
import { screen as ledger } from './ledger.js';
import { screen as dialogue } from './dialogue.js';
import { screen as tutorial } from './tutorial.js';
import { screen as almanac } from './almanac.js';
import { screen as settings } from './settings.js';

/** @type {Readonly<Record<string, import('../core/types.js').ScreenModule>>} */
export const SCREENS = Object.freeze(Object.fromEntries(
  [title, captainSelect, port, market, shipyard, guildHall, seaMap, voyage, encounter, battle, result, ledger].map(s => [s.id, s])));
/** @type {Readonly<Record<string, import('../core/types.js').ScreenModule>>} */
export const OVERLAYS = Object.freeze(Object.fromEntries([dialogue, tutorial, almanac, settings].map(s => [s.id, s])));
