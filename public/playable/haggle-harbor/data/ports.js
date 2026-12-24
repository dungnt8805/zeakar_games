// Ports. Stream 4. Source: GLOSSARY section 4, port-services section 3.
/** @param {any} [opens] */
const port = (factionId, row, makes, opens = null) => Object.freeze({ factionId, row, makes: Object.freeze(makes), opens: opens && Object.freeze(opens) });

/** row: 0 north, 1 middle, 2 south. opens: null = open from the start, else the quest state that opens it.
 * @type {Readonly<Record<string, {factionId: string, row: 0 | 1 | 2, makes: string[], opens: null | {questId: string, state: string}}>>} */
export const PORTS = Object.freeze({
  lantern_wharf: port('lantern_wardens', 1, ['fish_sauce', 'sedge_mats']),
  lotus_float: port('silver_net_guild', 2, ['sticky_rice', 'lotus_silk']),
  salt_dune: port('silver_net_guild', 2, ['sea_salt', 'pearls']),
  blue_kiln: port('copper_star_house', 0, ['blue_ceramics', 'cinnamon_bark'], { questId: 'q_ch1_02', state: 'done' }),
  agar_bay: port('copper_star_house', 0, ['agarwood', 'white_pepper'], { questId: 'q_ch2_01', state: 'active' }),
});
