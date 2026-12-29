// SPDX-License-Identifier: AGPL-3.0-or-later

export const RPG_TITLE = 'FluxRPG';
export const RPG_CREDITS = 'Made by gavndev & crispysounds';

export const RPG_EVENT_IDS = ['winterfest', 'bloomtide', 'sunfest', 'hallowmoor'] as const;
export type RpgEventId = (typeof RPG_EVENT_IDS)[number];

export type RpgShopItemKind = 'title' | 'energy' | 'chest' | 'coins' | 'materials' | 'potions';

export interface RpgShopItem {
	id: string;
	name: string;
	hint: string;
	icon: string;
	cost: number;
	kind: RpgShopItemKind;
	amount?: number;
	titleId?: string;
}

export interface RpgEvent {
	id: RpgEventId;
	name: string;
	dates: string;
	tagline: string;
	theme: {accent: string; soft: string};
	currency: {name: string; icon: string};
	battleEvent: {name: string; hint: string};
	boss: {name: string; hint: string};
	shopkeeper: {name: string; greeting: string};
	shop: ReadonlyArray<RpgShopItem>;
}

export const RPG_EVENTS: Record<RpgEventId, RpgEvent> = {
	winterfest: {
		id: 'winterfest',
		name: 'Winterfest',
		dates: 'December 1 – January 5',
		tagline: 'Snow on the tower, gifts by the fire and a very hungry Yule Wyrm.',
		theme: {accent: '#8bd3ff', soft: 'rgba(139, 211, 255, 0.14)'},
		currency: {name: 'Snowflakes', icon: '❄️'},
		battleEvent: {
			name: 'Snow Squall',
			hint: 'Every third turn a snow squall bites the monster for 8% of its health.',
		},
		boss: {name: 'The Yule Wyrm', hint: 'Coils around the tower every 10 floors.'},
		shopkeeper: {
			name: 'Nissa the Giftwright',
			greeting: 'Warm yourself by the fire! I have gifts for heroes with snowflakes to spare.',
		},
		shop: [
			{
				id: 'winterfest-title',
				name: 'Frostfriend',
				hint: 'A permanent title for your level.',
				icon: '❄️',
				cost: 35,
				kind: 'title',
				titleId: 'event:winterfest:title',
			},
			{
				id: 'winterfest-cocoa',
				name: 'Warm Cocoa',
				hint: 'Restores 6 energy.',
				icon: '☕',
				cost: 8,
				kind: 'energy',
				amount: 6,
			},
			{
				id: 'winterfest-gift',
				name: 'Wrapped Gift',
				hint: 'A chest full of coins and maybe gear.',
				icon: '🎁',
				cost: 14,
				kind: 'chest',
				amount: 1,
			},
			{
				id: 'winterfest-coins',
				name: 'Pouch of Coins',
				hint: 'Adds 150 coins to your purse.',
				icon: '🪙',
				cost: 15,
				kind: 'coins',
				amount: 150,
			},
			{
				id: 'winterfest-potions',
				name: 'Candy Cane Potion',
				hint: 'Adds 2 potions.',
				icon: '🍬',
				cost: 10,
				kind: 'potions',
				amount: 2,
			},
		],
	},
	bloomtide: {
		id: 'bloomtide',
		name: 'Bloomtide',
		dates: 'March 20 – April 30',
		tagline: 'Petals drift through the tower and new life follows every hero.',
		theme: {accent: '#f28bb5', soft: 'rgba(242, 139, 181, 0.14)'},
		currency: {name: 'Petals', icon: '🌸'},
		battleEvent: {
			name: 'Blossom Breeze',
			hint: 'Every third turn a blossom heals you for 8% of your health.',
		},
		boss: {name: 'The Blossom Stag', hint: 'Wakes among the tower vines every 10 floors.'},
		shopkeeper: {
			name: 'Fenna the Florist',
			greeting: 'Everything grows faster when you stop to smell it. What will you take home?',
		},
		shop: [
			{
				id: 'bloomtide-title',
				name: 'Petalwarden',
				hint: 'A permanent title for your level.',
				icon: '🌸',
				cost: 35,
				kind: 'title',
				titleId: 'event:bloomtide:title',
			},
			{
				id: 'bloomtide-tea',
				name: 'Sun Tea',
				hint: 'Restores 6 energy.',
				icon: '🍵',
				cost: 8,
				kind: 'energy',
				amount: 6,
			},
			{
				id: 'bloomtide-seeds',
				name: 'Seed Chest',
				hint: 'A chest full of coins and maybe gear.',
				icon: '🌱',
				cost: 14,
				kind: 'chest',
				amount: 1,
			},
			{
				id: 'bloomtide-coins',
				name: 'Honey Coins',
				hint: 'Adds 150 coins to your purse.',
				icon: '🍯',
				cost: 15,
				kind: 'coins',
				amount: 150,
			},
			{
				id: 'bloomtide-materials',
				name: 'Fresh Timber',
				hint: 'Adds 8 materials for upgrades.',
				icon: '🪵',
				cost: 10,
				kind: 'materials',
				amount: 8,
			},
		],
	},
	sunfest: {
		id: 'sunfest',
		name: 'Sunfest',
		dates: 'June 1 – August 31',
		tagline: 'Long days, bright gold and a heat wave that never misses the tower.',
		theme: {accent: '#ffb347', soft: 'rgba(255, 179, 71, 0.14)'},
		currency: {name: 'Sunstones', icon: '☀️'},
		battleEvent: {
			name: 'Heat Wave',
			hint: 'Every third turn the sun scorches the monster for 6% of its health and gives you 1 focus.',
		},
		boss: {name: 'The Sunforged Colossus', hint: 'Stands in the tower every 10 floors.'},
		shopkeeper: {
			name: 'Solis the Icemonger',
			greeting: 'Too hot for you? I have cold drinks and colder deals.',
		},
		shop: [
			{
				id: 'sunfest-title',
				name: 'Sunseeker',
				hint: 'A permanent title for your level.',
				icon: '☀️',
				cost: 35,
				kind: 'title',
				titleId: 'event:sunfest:title',
			},
			{
				id: 'sunfest-lemonade',
				name: 'Lemonade',
				hint: 'Restores 6 energy.',
				icon: '🍋',
				cost: 8,
				kind: 'energy',
				amount: 6,
			},
			{
				id: 'sunfest-chest',
				name: 'Beach Chest',
				hint: 'A chest full of coins and maybe gear.',
				icon: '🏖️',
				cost: 14,
				kind: 'chest',
				amount: 1,
			},
			{
				id: 'sunfest-coins',
				name: 'Gold Shells',
				hint: 'Adds 150 coins to your purse.',
				icon: '🐚',
				cost: 15,
				kind: 'coins',
				amount: 150,
			},
			{
				id: 'sunfest-potions',
				name: 'Cool Potion',
				hint: 'Adds 2 potions.',
				icon: '🧊',
				cost: 10,
				kind: 'potions',
				amount: 2,
			},
		],
	},
	hallowmoor: {
		id: 'hallowmoor',
		name: 'Hallowmoor',
		dates: 'October 1 – November 2',
		tagline: 'Lanterns flicker, spirits wander and the tower grows teeth.',
		theme: {accent: '#ff8a3d', soft: 'rgba(255, 138, 61, 0.16)'},
		currency: {name: 'Candies', icon: '🍬'},
		battleEvent: {
			name: 'Haunting',
			hint: 'Every third turn a spirit heals you for 5% and drains the monster for 5% of its health.',
		},
		boss: {name: 'The Hollow Lantern', hint: 'Glows at the tower door every 10 floors.'},
		shopkeeper: {
			name: 'Madame Morrow',
			greeting: 'The spirits brought me sweets and curiosities. Care to trade, dearie?',
		},
		shop: [
			{
				id: 'hallowmoor-title',
				name: 'Hollowheart',
				hint: 'A permanent title for your level.',
				icon: '🎃',
				cost: 35,
				kind: 'title',
				titleId: 'event:hallowmoor:title',
			},
			{
				id: 'hallowmoor-snack',
				name: 'Spooky Snack',
				hint: 'Restores 6 energy.',
				icon: '🍬',
				cost: 8,
				kind: 'energy',
				amount: 6,
			},
			{
				id: 'hallowmoor-chest',
				name: 'Pumpkin Chest',
				hint: 'A chest full of coins and maybe gear.',
				icon: '🎃',
				cost: 14,
				kind: 'chest',
				amount: 1,
			},
			{
				id: 'hallowmoor-materials',
				name: 'Broomstick Bundle',
				hint: 'Adds 8 materials for upgrades.',
				icon: '🧹',
				cost: 10,
				kind: 'materials',
				amount: 8,
			},
			{
				id: 'hallowmoor-potions',
				name: 'Cauldron Brew',
				hint: 'Adds 2 potions.',
				icon: '🧪',
				cost: 10,
				kind: 'potions',
				amount: 2,
			},
		],
	},
};

function eventMonthDay(event: RpgEvent, date: Date): boolean {
	const month = date.getUTCMonth();
	const day = date.getUTCDate();
	switch (event.id) {
		case 'winterfest':
			return month === 11 || (month === 0 && day <= 5);
		case 'bloomtide':
			return (month === 2 && day >= 20) || month === 3;
		case 'sunfest':
			return month >= 5 && month <= 7;
		case 'hallowmoor':
			return month === 9 || (month === 10 && day <= 2);
	}
	return false;
}

export function eventForDate(date: Date): RpgEvent | null {
	return RPG_EVENT_IDS.map((id) => RPG_EVENTS[id]).find((event) => eventMonthDay(event, date)) ?? null;
}

export function eventById(id: string | null | undefined): RpgEvent | null {
	if (!id) return null;
	return RPG_EVENT_IDS.includes(id as RpgEventId) ? RPG_EVENTS[id as RpgEventId] : null;
}

export function eventTitleName(titleId: string): string | null {
	for (const event of Object.values(RPG_EVENTS)) {
		const item = event.shop.find((candidate) => candidate.kind === 'title' && candidate.titleId === titleId);
		if (item) return item.name;
	}
	return null;
}
