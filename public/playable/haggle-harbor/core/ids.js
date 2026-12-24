// Registry of every ID in the game. Source: docs/games/haggle-harbor/GLOSSARY.md. LOCKED: only the tech lead changes it.
const list = (...ids) => Object.freeze(ids);

export const GAME_SLUG = 'haggle-harbor';
export const SAVE_VERSION = 1;
export const STORAGE_KEYS = Object.freeze({
  save: 'milaan.haggleHarbor.save',
  settings: 'milaan.haggleHarbor.settings',
  best: 'milaan.haggleHarbor.best',
});

export const PORT_IDS = list('lantern_wharf', 'lotus_float', 'salt_dune', 'blue_kiln', 'agar_bay');
export const ROUTE_IDS = list(
  'lantern_wharf__lotus_float', 'lantern_wharf__salt_dune', 'lantern_wharf__blue_kiln', 'lantern_wharf__agar_bay',
  'lotus_float__salt_dune', 'lotus_float__blue_kiln', 'salt_dune__agar_bay');
export const SERVICE_IDS = list('market', 'shipyard', 'guild_hall');
export const CATEGORY_IDS = list('cat_provisions', 'cat_spices', 'cat_fine');
export const GOOD_IDS = list(
  'sticky_rice', 'fish_sauce', 'sea_salt', 'white_pepper', 'cinnamon_bark', 'agarwood',
  'blue_ceramics', 'lotus_silk', 'sedge_mats', 'pearls');
export const SHIP_IDS = list('reed_skiff', 'swallow_runner', 'whale_barge');
export const STAT_IDS = list('hull', 'speed', 'hold', 'firepower');
export const UPGRADE_IDS = list('upg_hull', 'upg_sail', 'upg_hold', 'upg_cannon');
export const CAPTAIN_IDS = list('captain_mai', 'captain_khoi', 'captain_ba_sau');
export const NPC_IDS = list('npc_keeper_tu', 'npc_broker_sen', 'npc_heir_dong', 'npc_wave_lord');
export const FACTION_IDS = list('silver_net_guild', 'copper_star_house', 'lantern_wardens', 'black_wave_band');
export const ENEMY_IDS = list('reef_raider', 'black_wave_cutter', 'copper_star_enforcer', 'black_wave_flagship');
export const BOSS_ID = 'black_wave_flagship';
export const TIER_IDS = list('trust_stranger', 'trust_regular', 'trust_friend', 'trust_kin');
export const PHASE_IDS = list('phase_south_wind', 'phase_north_wind', 'phase_storm');
export const CHOICE_IDS = list('enc_parley', 'enc_evade', 'enc_fight');
/** Boss only, takes the place of enc_parley. */
export const SETTLE_ID = 'enc_settle';
export const STANCE_IDS = list('stance_close', 'stance_range', 'stance_withdraw');
export const SKILL_IDS = list('skill_volley', 'skill_quick_patch', 'skill_smoke_veil', 'skill_golden_shot', 'skill_borrow_wind');
export const CHAPTER_IDS = list('ch1', 'ch2');
export const STAGE_IDS = list('ch1', 'ch2', 'free_trade');
export const QUEST_IDS = list('q_ch1_01', 'q_ch1_02', 'q_ch1_03', 'q_ch2_01', 'q_ch2_02', 'q_ch2_03');
export const CONTRACT_IDS = list('contract_deliver', 'contract_procure', 'contract_rush', 'contract_consign');
export const RUMOR_IDS = list('high', 'low', 'fair', 'contract');
/** Single GLOSSARY IDs that belong to no table. sea_pact and van_trieu are setting terms and carry no data. */
export const TERM_IDS = list(
  'tide_coin', 'trust', 'net_worth', 'ledger', 'great_fair', 'jettison', 'towed_home', 'free_trade', 'enc_settle', 'sea_pact', 'van_trieu');

export const SCREEN_IDS = list(
  'screen_title', 'screen_captain_select', 'screen_port', 'screen_market', 'screen_shipyard', 'screen_guild_hall',
  'screen_sea_map', 'screen_voyage', 'screen_encounter', 'screen_battle', 'screen_result', 'screen_ledger');
export const OVERLAY_IDS = list('overlay_dialogue', 'overlay_tutorial', 'overlay_almanac', 'overlay_settings');
/** Dock order = keys 1-5. */
export const DOCK_SCREENS = list('screen_market', 'screen_guild_hall', 'screen_shipyard', 'screen_ledger', 'screen_sea_map');
export const TUT_ANCHORS = list(
  'dock-market', 'dock-guild', 'dock-shipyard', 'dock-ledger', 'dock-sail', 'wind', 'coins', 'hold',
  'market-row', 'market-qty', 'market-action', 'map-port', 'map-depart', 'quest-card');
export const LEDGER_TABS = list('prices', 'rumors', 'promises', 'journey');

export const SFX_IDS = list(
  'sfx_tap', 'sfx_buy', 'sfx_sell', 'sfx_trust', 'sfx_cast_off', 'sfx_dock',
  'sfx_cannon', 'sfx_hit', 'sfx_skill', 'sfx_win', 'sfx_lose', 'sfx_deny');

/** Drawings of draw.icon(), design/ASSET_LIST.md section 8. */
export const ICON_IDS = list(
  'ico_tide_coin', 'ico_day', 'ico_phase_south_wind', 'ico_phase_north_wind', 'ico_phase_storm', 'ico_market',
  'ico_shipyard', 'ico_guild_hall', 'ico_sea_map', 'ico_ledger', 'ico_hull', 'ico_speed', 'ico_hold', 'ico_firepower',
  'ico_enc_parley', 'ico_enc_evade', 'ico_enc_fight', 'ico_jettison', 'ico_stance_close', 'ico_stance_range',
  'ico_stance_withdraw', 'ico_skill_volley', 'ico_skill_quick_patch', 'ico_skill_smoke_veil', 'ico_skill_golden_shot',
  'ico_skill_borrow_wind', 'ico_contract_deliver', 'ico_contract_procure', 'ico_contract_rush', 'ico_contract_consign',
  'ico_cat_provisions', 'ico_cat_spices', 'ico_cat_fine', 'ico_great_fair', 'ico_pause', 'ico_wind_change', 'ico_crack',
  'ico_trend_flat', 'ico_close', 'ico_trend_up', 'ico_trend_down', 'ico_ok', 'ico_bad', 'ico_warn', 'ico_lock',
  'ico_sound_on', 'ico_sound_off', 'ico_menu', 'ico_rumor');

// Enumerations
export const QUEST_STATES = list('locked', 'active', 'ready', 'done');
export const STEP_TYPES = list('buy', 'sell', 'arrive', 'deliver', 'contract', 'trust', 'encounter', 'defeat');
export const SCENES = list('start', 'arrive', 'boss_intro', 'boss_win', 'pact', 'ending', 'turnin');
export const VOYAGE_LEGS = list('sailing', 'encounter', 'battle', 'result', 'returning');
export const ENCOUNTER_SCRIPTS = list('raider', 'cutter', 'boss');
export const BATTLE_OUTCOMES = list('win', 'rout', 'escape', 'timeout', 'lose');
export const OUTCOMES = list('passed', 'win', 'rout', 'escape', 'timeout', 'lose', 'settled');
export const BATTLE_MODES = list('normal', 'charging', 'exposed');
export const ENDINGS = list('fight', 'pact');
/** Only for amounts no other event carries (upkeep, tolls, rewards and trades are in their own events). */
export const COIN_CAUSES = list('debt', 'repair', 'upgrade', 'ship');
export const TRUST_CAUSES = list('trade', 'contract', 'contractFailed', 'debt', 'quest');
export const WINDS = list('fair', 'cross', 'head');
export const RNG_STREAMS = list('encounter', 'evade', 'battle', 'loot');

export const LANGS = list('en', 'vi', 'zh', 'fr', 'th', 'ja', 'ko');
export const HTML_LANG = Object.freeze({ en: 'en', vi: 'vi', zh: 'zh-Hans', fr: 'fr', th: 'th', ja: 'ja', ko: 'ko' });
export const TEXT_MODULES = list('common', 'names', 'shell', 'market', 'port', 'voyage', 'guild', 'shipyard', 'encounter', 'battle', 'story');
