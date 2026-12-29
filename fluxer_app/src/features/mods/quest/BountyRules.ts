// SPDX-License-Identifier: AGPL-3.0-or-later

import {seededRandom} from '@app/features/mods/garden/GardenGenes';
import type {Deed} from '@app/features/mods/quest/LevelRules';

export interface Bounty {
	id: string;
	deed: Deed;
	goal: number;
	label: string;
	xp: number;
	coins: number;
	materials: number;
	chests: number;
}

const BOUNTIES_PER_DAY = 3;
const KINDS: Record<
	Deed,
	{goals: ReadonlyArray<number>; label: (goal: number) => string; coins: number; materials: number}
> = {
	messages: {goals: [15, 25], label: (goal) => `Send ${goal} messages`, coins: 40, materials: 0},
	callMinutes: {goals: [20, 35], label: (goal) => `Spend ${goal} minutes in a call`, coins: 45, materials: 2},
	wins: {goals: [2, 4], label: (goal) => `Win ${goal} tower fights`, coins: 60, materials: 3},
	plants: {goals: [4, 8], label: (goal) => `Plant ${goal} things in a call garden`, coins: 40, materials: 2},
	bossHits: {goals: [8, 15], label: (goal) => `Hit a call boss ${goal} times`, coins: 50, materials: 2},
	teamWins: {
		goals: [1, 2],
		label: (goal) => (goal === 1 ? 'Win a team fight' : `Win ${goal} team fights`),
		coins: 75,
		materials: 4,
	},
	outings: {goals: [6, 12], label: (goal) => `Go on ${goal} outings`, coins: 55, materials: 2},
};

function hashText(text: string): number {
	let hash = 7;
	for (const character of text) hash = (Math.imul(hash, 31) + character.charCodeAt(0)) | 0;
	return hash;
}

export function bountiesFor(userId: string, day: string): Array<Bounty> {
	const random = seededRandom(hashText(`bounty:${userId}:${day}`));
	const deeds = Object.keys(KINDS) as Array<Deed>;
	const picked: Array<Deed> = [];
	while (picked.length < BOUNTIES_PER_DAY) {
		const deed = deeds.splice(Math.floor(random() * deeds.length), 1)[0];
		if (deed) picked.push(deed);
	}
	return picked.map((deed) => {
		const info = KINDS[deed];
		const size = Math.floor(random() * info.goals.length);
		const goal = info.goals[size];
		return {
			id: `${day}:${deed}:${goal}`,
			deed,
			goal,
			label: info.label(goal),
			xp: 70 + goal * 4,
			coins: info.coins + Math.round(goal * 1.5),
			materials: info.materials,
			chests: random() < 0.25 ? 1 : 0,
		};
	});
}
