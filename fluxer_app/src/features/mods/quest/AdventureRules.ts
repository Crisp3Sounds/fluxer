// SPDX-License-Identifier: AGPL-3.0-or-later

import {seededRandom} from '@app/features/mods/garden/GardenGenes';
import {
	GEAR_SLOTS,
	type GearSlot,
	type Hero,
	MAX_POTIONS,
	MAX_TIER,
	monsterOn,
} from '@app/features/mods/quest/QuestRules';

export const OUTINGS = ['hunt', 'gather', 'adventure', 'daily'] as const;
export type Outing = (typeof OUTINGS)[number];

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const DAY = 24 * 60 * MINUTE;

export const OUTING_INFO: Record<Outing, {name: string; hint: string; waitMs: number}> = {
	hunt: {name: 'Hunt', hint: 'XP and coins', waitMs: 30 * SECOND},
	gather: {name: 'Gather', hint: 'Materials for better gear', waitMs: 2 * MINUTE},
	adventure: {name: 'Adventure', hint: 'A lot of everything, often a chest', waitMs: 15 * MINUTE},
	daily: {name: 'Daily gift', hint: 'A chest, coins and full energy', waitMs: DAY},
};

export interface Spoils {
	xp: number;
	coins: number;
	materials: number;
	chests: number;
	story: string;
}

export interface Price {
	coins: number;
	materials: number;
}

export const POTION_PRICE: Price = {coins: 25, materials: 0};
/** Rewards grow with the floor you reached, up to here. */
const RICHEST_FLOOR = 60;
const HUNT_CHEST_CHANCE = 0.05;
const ADVENTURE_CHEST_CHANCE = 0.5;

const GATHERED = [
	'You chop a stack of good wood.',
	'You chip some ore out of a cliff.',
	'The fish are biting today.',
	'You pick a basket full of herbs.',
];
const ADVENTURES = [
	'You follow an old map to a flooded temple.',
	'You guard a caravan through the night.',
	'You climb a mountain that hums.',
	'You talk a dragon out of its afternoon plans.',
	'You find a door in a hill, and what is behind it.',
];

export function startOfNextDay(now: number): number {
	const date = new Date(now);
	return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
}

/** When you can do this again after doing it now. */
export function nextReadyAt(outing: Outing, now: number): number {
	return outing === 'daily' ? startOfNextDay(now) : now + OUTING_INFO[outing].waitMs;
}

/** How long is left to wait. A clock that was set back can never lock anyone out for longer than usual. */
export function waitLeft(outing: Outing, readyAt: number, now: number): number {
	return Math.max(0, Math.min(OUTING_INFO[outing].waitMs, readyAt - now));
}

/** Outings always go well. The hard part of the game is the tower. */
export function goOut(outing: Outing, hero: Hero, seed: number): Spoils {
	const random = seededRandom(seed);
	const rich = Math.min(RICHEST_FLOOR, hero.floor);
	const between = (low: number, high: number): number => Math.round(low + random() * (high - low));
	const oneOf = (lines: ReadonlyArray<string>): string => lines[Math.floor(random() * lines.length)];
	switch (outing) {
		case 'hunt': {
			// Prey comes from the floors below, never from one with a boss.
			const floor = 1 + Math.floor(random() * hero.floor);
			const prey = monsterOn(floor % 5 === 0 ? floor + 1 : floor).name.toLowerCase();
			const chests = random() < HUNT_CHEST_CHANCE ? 1 : 0;
			return {
				xp: between(12, 18) + Math.round(rich / 4),
				coins: between(8, 14) + Math.round(rich / 2),
				materials: random() < 0.35 ? 1 : 0,
				chests,
				story: `You take down a ${prey}${chests > 0 ? ', and it was sitting on a chest' : ''}.`,
			};
		}
		case 'gather':
			return {xp: between(12, 18), coins: 0, materials: between(5, 8), chests: 0, story: oneOf(GATHERED)};
		case 'adventure':
			return {
				xp: between(70, 100) + rich,
				coins: between(40, 70) + rich * 2,
				materials: between(4, 7),
				chests: random() < ADVENTURE_CHEST_CHANCE ? 1 : 0,
				story: oneOf(ADVENTURES),
			};
		case 'daily':
			return {xp: 60, coins: 120 + rich * 2, materials: 10, chests: 1, story: 'A parcel is waiting for you at camp.'};
	}
}

export function upgradePrice(tier: number): Price {
	return {coins: 30 + tier * 10, materials: 4 + tier};
}

export function canAfford(price: Price, purse: Price): boolean {
	return purse.coins >= price.coins && purse.materials >= price.materials;
}

export function weakestSlot(hero: Pick<Hero, 'gear'>): GearSlot {
	return [...GEAR_SLOTS].sort((a, b) => hero.gear[a] - hero.gear[b])[0];
}

export interface ChestFind {
	slot: GearSlot | null;
	coins: number;
	potions: number;
}

/** Every chest has coins in it, and either better gear or potions. */
export function openChest(hero: Hero, seed: number): ChestFind {
	const random = seededRandom(seed);
	const coins = Math.round(30 + random() * 40 + Math.min(RICHEST_FLOOR, hero.floor));
	const slot = weakestSlot(hero);
	const hasGear = random() < 0.6 && hero.gear[slot] < MAX_TIER;
	return {slot: hasGear ? slot : null, coins, potions: hasGear ? 0 : Math.min(2, MAX_POTIONS - hero.potions)};
}

/** How long someone counts as hunting with you after their last outing. */
export const PARTNER_MS = 10 * MINUTE;
const PARTNER_BONUS = 0.2;
const MOST_PARTNERS = 5;
const SHARE = 0.3;

/** Extra XP and coins for going out while others in the call do the same. */
export function partnerBonus(partners: number): number {
	return Math.min(MOST_PARTNERS, partners) * PARTNER_BONUS;
}

/** What you get when someone you hunt with comes back from an outing. */
export function shareOf(outing: Outing): {xp: number; coins: number} | null {
	switch (outing) {
		case 'hunt':
			return {xp: Math.round(15 * SHARE), coins: Math.round(11 * SHARE)};
		case 'gather':
			return {xp: Math.round(15 * SHARE), coins: 0};
		case 'adventure':
			return {xp: Math.round(85 * SHARE), coins: Math.round(55 * SHARE)};
		case 'daily':
			return null;
	}
}

export function formatWait(ms: number): string {
	const seconds = Math.ceil(ms / SECOND);
	if (seconds < 60) return `${seconds}s`;
	const minutes = Math.ceil(seconds / 60);
	return minutes < 60 ? `${minutes} min` : `${Math.ceil(minutes / 60)} h`;
}
