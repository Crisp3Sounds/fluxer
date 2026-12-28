// SPDX-License-Identifier: AGPL-3.0-or-later

import {OUTINGS, type Outing} from '@app/features/mods/quest/AdventureRules';
import {ENEMY_TRAITS} from '@app/features/mods/quest/EnemyTraits';
import {DEEDS, type DeedCounts, NO_DEEDS} from '@app/features/mods/quest/LevelRules';
import {type GameXp, MINIGAME_IDS} from '@app/features/mods/quest/MinigameXp';
import {MASTER_PRESTIGE} from '@app/features/mods/quest/PrestigeRules';
import {
	type Fight,
	GEAR_SLOTS,
	type GearSlot,
	HERO_KINDS,
	type Hero,
	INTENTS,
	MAX_FLOOR,
	MAX_FOCUS,
	MAX_POTIONS,
	MAX_TIER,
} from '@app/features/mods/quest/QuestRules';
import {isRecord} from '@fluxer/record_utils/src/RecordGuards';

export const MAX_ENERGY = 20;
/** Energy also comes back by itself, one for every one of these. */
export const ENERGY_MS = 3 * 60_000;
const FIRST_ENERGY = 10;

export interface ProgressState {
	xp: number;
	/** How often you started over at the top. See PrestigeRules. */
	prestige: number;
	/** Tower fights cost one each. Time, messages and calls bring it back. */
	energy: number;
	energyAt: number;
	callMinutes: number;
	lastMessageId: string;
	lastMessageAt: number;
	day: string;
	counts: DeedCounts;
	hero: Hero | null;
	fight: Fight | null;
	/** The call bosses you already got XP for. */
	bosses: ReadonlyArray<string>;
	coins: number;
	materials: number;
	chests: number;
	/** When each outing can be done again. */
	readyAt: Readonly<Record<Outing, number>>;
	/** XP from each minigame on the day that `counts` is about. */
	gameXp: GameXp;
}

const ALL_READY: Record<Outing, number> = {hunt: 0, gather: 0, adventure: 0, daily: 0};

export function newProgress(): ProgressState {
	return {
		xp: 0,
		prestige: 0,
		energy: FIRST_ENERGY,
		energyAt: 0,
		callMinutes: 0,
		lastMessageId: '',
		lastMessageAt: 0,
		day: '',
		counts: NO_DEEDS,
		hero: null,
		fight: null,
		bosses: [],
		coins: 0,
		materials: 0,
		chests: 0,
		readyAt: ALL_READY,
		gameXp: {},
	};
}

function whole(value: unknown, fallback: number, max = Number.MAX_SAFE_INTEGER, min = 0): number {
	if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
	return Math.min(max, Math.max(min, Math.floor(value)));
}

function parseHero(value: unknown): Hero | null {
	if (!isRecord(value)) return null;
	const kind = HERO_KINDS.find((candidate) => candidate === value.kind);
	if (!kind) return null;
	const gear = isRecord(value.gear) ? value.gear : {};
	return {
		kind,
		floor: whole(value.floor, 1, MAX_FLOOR, 1),
		potions: whole(value.potions, 0, MAX_POTIONS),
		gear: Object.fromEntries(GEAR_SLOTS.map((slot) => [slot, whole(gear[slot], 0, MAX_TIER)])) as Record<
			GearSlot,
			number
		>,
	};
}

function parseFight(value: unknown): Fight | null {
	if (!isRecord(value)) return null;
	const intent = INTENTS.find((candidate) => candidate === value.intent);
	if (!intent) return null;
	return {
		trait: ENEMY_TRAITS.find((candidate) => candidate === value.trait) ?? null,
		floor: whole(value.floor, 1, MAX_FLOOR, 1),
		seed: whole(value.seed, 1),
		turn: whole(value.turn, 0),
		heroHealth: whole(value.heroHealth, 1, undefined, 1),
		monsterHealth: whole(value.monsterHealth, 1, undefined, 1),
		focus: whole(value.focus, 0, MAX_FOCUS),
		intent,
		log: typeof value.log === 'string' ? value.log : '',
	};
}

export function parseProgress(value: unknown): ProgressState {
	const fresh = newProgress();
	if (!isRecord(value)) return fresh;
	const counts = isRecord(value.counts) ? value.counts : {};
	const hero = parseHero(value.hero);
	const readyAt = isRecord(value.readyAt) ? value.readyAt : {};
	const gameXp = isRecord(value.gameXp) ? value.gameXp : {};
	return {
		xp: whole(value.xp, 0),
		prestige: whole(value.prestige, 0, MASTER_PRESTIGE),
		energy: whole(value.energy, fresh.energy, MAX_ENERGY),
		energyAt: whole(value.energyAt, 0, Date.now()),
		callMinutes: whole(value.callMinutes, 0),
		lastMessageId: typeof value.lastMessageId === 'string' ? value.lastMessageId : '',
		lastMessageAt: whole(value.lastMessageAt, 0, Date.now()),
		day: typeof value.day === 'string' ? value.day : '',
		counts: Object.fromEntries(DEEDS.map((deed) => [deed, whole(counts[deed], 0)])) as DeedCounts,
		hero,
		fight: hero ? parseFight(value.fight) : null,
		bosses: Array.isArray(value.bosses) ? value.bosses.filter((key) => typeof key === 'string') : [],
		coins: whole(value.coins, 0),
		materials: whole(value.materials, 0),
		chests: whole(value.chests, 0),
		readyAt: Object.fromEntries(OUTINGS.map((outing) => [outing, whole(readyAt[outing], 0)])) as Record<Outing, number>,
		gameXp: Object.fromEntries(MINIGAME_IDS.map((game) => [game, whole(gameXp[game], 0)])),
	};
}
