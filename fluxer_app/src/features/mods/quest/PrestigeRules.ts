// SPDX-License-Identifier: AGPL-3.0-or-later

import {MAX_LEVEL} from '@app/features/mods/quest/LevelRules';

export const PRESTIGE_LEVEL = 25;
const LAST_PRESTIGE = 10;
/** After the tenth prestige comes one last fresh start. From then on, levels go up forever. */
export const MASTER_PRESTIGE = LAST_PRESTIGE + 1;
const XP_BONUS = 0.1;
const STRENGTH_PER_PRESTIGE = 5;

export function isMaster(prestige: number): boolean {
	return prestige >= MASTER_PRESTIGE;
}

export function canPrestige(level: number, prestige: number): boolean {
	return level >= PRESTIGE_LEVEL && !isMaster(prestige);
}

/** The orange look for reaching the top before a fresh start, and for reaching level 1000. */
export function isOrangeLevel(level: number, prestige: number): boolean {
	return canPrestige(level, prestige) || level >= MAX_LEVEL;
}

export function prestigeBonus(prestige: number): number {
	return prestige * XP_BONUS;
}

export function strengthOf(level: number, prestige: number): number {
	return level + prestige * STRENGTH_PER_PRESTIGE;
}

/** Master prestige has ranks of its own, one for every 25 levels. */
export function masterRank(level: number): number {
	return 1 + Math.floor(level / PRESTIGE_LEVEL);
}

export function prestigeName(prestige: number, level: number): string {
	if (prestige === 0) return '';
	return isMaster(prestige) ? `Master Prestige ${masterRank(level)}` : `Prestige ${prestige}`;
}
