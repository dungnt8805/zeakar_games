// All text modules. LOCKED.
import common from './common.js';
import names from './names.js';
import shell from './shell.js';
import market from './market.js';
import port from './port.js';
import voyage from './voyage.js';
import guild from './guild.js';
import shipyard from './shipyard.js';
import encounter from './encounter.js';
import battle from './battle.js';
import story from './story.js';

/** @type {Readonly<Record<string, import('../core/i18n.js').TextModule>>} */
export const TEXT = Object.freeze({ common, names, shell, market, port, voyage, guild, shipyard, encounter, battle, story });
