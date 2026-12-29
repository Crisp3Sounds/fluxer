// SPDX-License-Identifier: AGPL-3.0-or-later

import {MASTER_PRESTIGE} from '@app/features/mods/quest/PrestigeRules';

export const SKILL_IDS = ['might', 'fortune', 'focus', 'ascend'] as const;
export type SkillId = (typeof SKILL_IDS)[number];

export interface SkillInfo {
	name: string;
	hint: string;
	maxRank: number;
	requiresPrestige: number;
}

export const SKILLS: Record<SkillId, SkillInfo> = {
	might: {
		name: 'Might',
		hint: '+2 strength per rank. Makes every fight a little easier.',
		maxRank: 5,
		requiresPrestige: 1,
	},
	fortune: {
		name: 'Fortune',
		hint: '+5% XP from everything per rank.',
		maxRank: 5,
		requiresPrestige: 2,
	},
	focus: {
		name: 'Focus',
		hint: 'Start each fight with 1 more focus per rank.',
		maxRank: 3,
		requiresPrestige: 3,
	},
	ascend: {
		name: 'Ascendant',
		hint: '+10% strength per rank. Only for Master Prestige heroes.',
		maxRank: 3,
		requiresPrestige: MASTER_PRESTIGE,
	},
};

export type SkillRanks = Record<SkillId, number>;

export function emptySkills(): SkillRanks {
	return Object.fromEntries(SKILL_IDS.map((id) => [id, 0])) as SkillRanks;
}

export function skillRankOf(skills: SkillRanks, id: SkillId): number {
	return Math.min(SKILLS[id].maxRank, Math.max(0, Math.floor(skills[id] ?? 0)));
}

export function spentSkillPoints(skills: SkillRanks): number {
	return SKILL_IDS.reduce((total, id) => total + skillRankOf(skills, id), 0);
}

/** Every prestige gives two points to spend on the tree. Points stay when you start over. */
export function skillPointsFor(prestige: number): number {
	return Math.max(0, Math.floor(prestige)) * 2;
}

export function availableSkillPoints(prestige: number, skills: SkillRanks): number {
	return Math.max(0, skillPointsFor(prestige) - spentSkillPoints(skills));
}

export function canBuySkill(prestige: number, skills: SkillRanks, id: SkillId): boolean {
	const info = SKILLS[id];
	if (prestige < info.requiresPrestige) return false;
	if (skillRankOf(skills, id) >= info.maxRank) return false;
	return availableSkillPoints(prestige, skills) > 0;
}
