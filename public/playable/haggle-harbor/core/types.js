// JSDoc types shared by all streams. No runtime code. LOCKED. Field meaning: tech/DATA_SCHEMA.md.
export {};

/** @typedef {{goodId: string, qty: number}} Stack */
/** @typedef {{reason: string, data: object}} Reject */
/** @typedef {{type: string} & Record<string, any>} GameEvent see core/events.js */
/** @typedef {{type: string} & Record<string, any>} Action see core/actions.js */
/** @typedef {(type: string, payload?: object) => void} Emit appends one event to the current dispatch */

/**
 * @typedef {object} ActionHandler
 * @property {(state: State, action: Action) => Reject | null} check pure; null means allowed
 * @property {(draft: State, action: Action, emit: Emit) => void} apply runs only after check passed; mutates the draft
 * @property {(state: State) => Action[]} list useful actions of this type now, for legalActions() and bots
 */
/** @typedef {Record<string, ActionHandler>} ActionTable */

/**
 * @typedef {object} DispatchResult
 * @property {boolean} ok
 * @property {State | null} state new state; the same object as the input when ok is false
 * @property {GameEvent[]} events in play order; empty when ok is false
 * @property {State | null} persist exact state to write to the save now; null = do not write
 * @property {string} [reason] key of REASONS when ok is false
 * @property {object} [data]
 */

/**
 * @typedef {object} State campaign state, plain JSON
 * @property {number} v SAVE_VERSION
 * @property {number} seed uint32
 * @property {string} captainId
 * @property {number} day from 1
 * @property {string} portId port where the ship is, or left from when at sea
 * @property {number} coins integer >= 0
 * @property {string} shipId
 * @property {number} hull integer 1..max
 * @property {Record<string, number>} upgrades upgradeId -> 0..3
 * @property {Record<string, {qty: number, cost: number}>} cargo own goods only; no entry when qty is 0
 * @property {Record<string, number>} trust portId -> 0..120
 * @property {number} visitTrade coins traded since docking
 * @property {Record<string, Record<string, {p: number, day: number}>>} pressure portId -> goodId
 * @property {Record<string, Record<string, LedgerCell>>} ledger portId -> goodId
 * @property {Rumor[]} rumors newest first, at most 8
 * @property {boolean} rumorHeard
 * @property {Contract[]} contracts accepted, in order of acceptance
 * @property {{board: number, ids: string[]}} takenOffers
 * @property {Record<string, Debt>} debts portId -> debt
 * @property {Record<string, {state: string, steps: Record<string, number>}>} quests
 * @property {{metRaider: boolean, bossMet: boolean, pactReady: boolean, seenHeavyHint: boolean}} flags
 * @property {{cutter: number, boss: number}} losses
 * @property {null | 'fight' | 'pact'} ending
 * @property {boolean} tutorialOff
 * @property {number} voyageIndex
 * @property {boolean} encounterImmune
 * @property {Voyage | null} voyage null in port; always null in a save
 */
/** @typedef {{sell: number, day: number, source: 'seen' | 'rumor'}} LedgerCell */
/** @typedef {{templateId: string, portId: string, goodId: string | null, catId: string | null, price: number | null, qty: number | null, fairDay: number | null, day: number, expires: number}} Rumor */
/** @typedef {{contractId: string, templateId: string, fromPortId: string, toPortId: string, goodId: string, qty: number, slots: number, sealed: boolean, rewardCoin: number, trustDelta: number, due: number}} Contract */
/** @typedef {{principal: number, amount: number, due: number, latePenalties: number, day: number}} Debt */

/**
 * @typedef {object} Voyage
 * @property {string} routeId
 * @property {string} fromPortId
 * @property {string} toPortId
 * @property {string} landPortId where the voyage will end
 * @property {number} days
 * @property {string} phaseId phase at cast-off
 * @property {'sailing'|'encounter'|'battle'|'result'|'returning'} leg
 * @property {boolean} towed
 * @property {boolean} turnedBack
 * @property {Encounter | null} encounter
 */
/**
 * @typedef {object} Encounter
 * @property {string} enemyId
 * @property {boolean} isBoss
 * @property {'raider'|'cutter'|'boss'|null} script
 * @property {number} hullMul script factor on the enemy hull
 * @property {number} day 1..days of the voyage
 * @property {number} droppedSlots
 * @property {string | null} choiceId last choice, or enc_settle
 * @property {string | null} outcome one of OUTCOMES
 */

/**
 * @typedef {object} BattleConfig everything a battle needs; no global state
 * @property {string} enemyId
 * @property {string} captainId
 * @property {string} stage
 * @property {boolean} storm
 * @property {number} seed uint32 start cursor of the `battle` stream
 * @property {number} hullMul
 * @property {{shipId: string, hull: number, hullMax: number, speed: number, hold: number, firepower: number}} ship
 * @property {Stack[]} cargo own goods, droppable
 * @property {number} sealedSlots
 * @property {boolean} canJettison false against the boss
 */
/**
 * @typedef {object} Battle plain JSON, mutated by stepBattle
 * @property {BattleConfig} config
 * @property {number} rng
 * @property {number} t ticks done
 * @property {number} hull
 * @property {number} hullMax
 * @property {number} eHull
 * @property {number} eHullMax
 * @property {string | null} stance null until startBattle
 * @property {number} stanceLock
 * @property {number} shotIn
 * @property {number} eShotIn
 * @property {'normal'|'charging'|'exposed'} mode
 * @property {number} modeLeft
 * @property {number} escape
 * @property {Record<string, number>} cooldown
 * @property {number} smokeLeft
 * @property {number} windLeft
 * @property {boolean} rage
 * @property {boolean} phase2
 * @property {number} fleeTicks
 * @property {boolean} jettisoned
 * @property {boolean} heavySeen true once the enemy has entered `charging`; battle.end copies it to flags.seenHeavyHint
 * @property {Stack[]} dropped
 * @property {number} load 0..1
 * @property {string | null} outcome one of BATTLE_OUTCOMES when over
 * @property {BattleLogEntry[]} log
 */
/** @typedef {{kind: 'stance' | 'skill' | 'jettison', id?: string}} BattleInput */
/** @typedef {[number, 'stance' | 'skill' | 'jettison', (string | null)]} BattleLogEntry tick at which the input was handled; 0 = opening stance */

/** @typedef {{sound: boolean, haptics: boolean, reducedMotion: boolean | null, shortcuts: boolean}} Settings */

/**
 * @typedef {object} Ctx passed to every screen and overlay
 * @property {import('./store.js').Store} store
 * @property {import('./router.js').Router} router
 * @property {(key: string, vars?: object) => string} t
 * @property {import('./i18n.js').Format} fmt
 * @property {import('../ui/notices.js').Notices} notices
 * @property {import('./bus.js').Bus} bus
 * @property {import('./loop.js').Loop} loop
 * @property {() => Settings} settings current values; read them at the moment of use, never keep a copy
 * @property {(patch: Partial<Settings>) => void} setSettings the only writer of settings: merge, apply, save, emit settingsChanged. Stream 1; called only by overlay_settings
 * @property {() => number} newSeed seed for campaign.start; ?seed= wins in debug mode
 * @property {boolean} fxOff true with ?debug=1&fx=0
 */
/**
 * @typedef {object} ScreenModule
 * @property {string} id
 * @property {boolean} dock
 * @property {(root: HTMLElement, ctx: Ctx, params: object) => ScreenInstance} mount the only place that may touch the DOM
 */
/**
 * @typedef {object} ScreenInstance
 * @property {(state: State | null, events: GameEvent[]) => (void | Promise<void>)} update once right after mount with the events that led here ([] when the player navigated), then after every accepted action; a returned promise delays navigation until the screen has shown the result
 * @property {() => (HTMLElement | null)} focusTarget
 * @property {(code: string, event: KeyboardEvent) => boolean} [onKey] true = handled
 * @property {() => boolean} [onEscape] true = something was closed
 * @property {() => void} [pause]
 * @property {() => void} [resume]
 * @property {() => void} destroy
 */
