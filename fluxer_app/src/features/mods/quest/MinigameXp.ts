// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Every minigame that adds to your account level. To let a new one count, add it here and call `Progress.noteGame`
 * whenever something in it deserves XP. The daily limit keeps any one game from being the only thing worth doing.
 */
export const MINIGAMES = {
	garden: {name: 'Call garden', hint: 'Plant things, let them bloom and find new flowers', dailyXp: 300},
	arcade: {
		name: 'Small games',
		hint: 'Word races, quick draws and the like, in the Games tab or in chat',
		dailyXp: 300,
	},
} as const satisfies Record<string, {name: string; hint: string; dailyXp: number}>;

export type Minigame = keyof typeof MINIGAMES;
export type GameXp = Partial<Record<Minigame, number>>;

export const MINIGAME_IDS = Object.keys(MINIGAMES) as Array<Minigame>;

export const PLANT_XP = 5;
export const BLOOM_XP = 15;
export const NEW_FLOWER_XP = 25;

/** What a game still pays out today, out of what it wants to give. */
export function payableXp(game: Minigame, wanted: number, earnedToday: GameXp): number {
	return Math.max(0, Math.min(wanted, MINIGAMES[game].dailyXp - (earnedToday[game] ?? 0)));
}
