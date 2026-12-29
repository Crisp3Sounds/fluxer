// SPDX-License-Identifier: AGPL-3.0-or-later

import {levelProgress, MAX_LEVEL} from '@app/features/mods/quest/LevelRules';
import {MASTER_PRESTIGE, PRESTIGE_LEVEL} from '@app/features/mods/quest/PrestigeRules';
import type {ProgressState} from '@app/features/mods/quest/ProgressState';

export const ACCOLADES = [
	{
		id: 'chosen',
		name: 'Chosen One',
		hint: 'Pick a hero.',
		target: 1,
		value: (state: ProgressState) => (state.hero ? 1 : 0),
	},
	{
		id: 'firstSteps',
		name: 'First Steps',
		hint: 'Go on your first outing.',
		target: 1,
		value: (state: ProgressState) => state.lifetime.outings,
	},
	{
		id: 'wanderer',
		name: 'Wanderer',
		hint: 'Go on 25 outings.',
		target: 25,
		value: (state: ProgressState) => state.lifetime.outings,
	},
	{
		id: 'chatterbox',
		name: 'Chatterbox',
		hint: 'Send 100 messages.',
		target: 100,
		value: (state: ProgressState) => state.lifetime.messages,
	},
	{
		id: 'onTheLine',
		name: 'On the Line',
		hint: 'Spend 60 minutes in calls.',
		target: 60,
		value: (state: ProgressState) => state.callMinutes,
	},
	{
		id: 'towerClimber',
		name: 'Tower Climber',
		hint: 'Win 10 tower fights.',
		target: 10,
		value: (state: ProgressState) => state.lifetime.wins,
	},
	{
		id: 'together',
		name: 'Together',
		hint: 'Win a team fight with others.',
		target: 1,
		value: (state: ProgressState) => state.lifetime.teamWins,
	},
	{
		id: 'treasureHunter',
		name: 'Treasure Hunter',
		hint: 'Open 10 chests.',
		target: 10,
		value: (state: ProgressState) => state.chestsOpened,
	},
	{
		id: 'gardener',
		name: 'Green Thumb',
		hint: 'Plant 10 things in a call garden.',
		target: 10,
		value: (state: ProgressState) => state.lifetime.plants,
	},
	{
		id: 'reborn',
		name: 'Reborn',
		hint: 'Prestige for the first time.',
		target: 1,
		value: (state: ProgressState) => state.prestige,
	},
	{
		id: 'master',
		name: 'Master Prestige',
		hint: 'Reach Master Prestige.',
		target: MASTER_PRESTIGE,
		value: (state: ProgressState) => state.prestige,
	},
	{
		id: 'level25',
		name: 'Peak Form',
		hint: `Reach level ${PRESTIGE_LEVEL}.`,
		target: PRESTIGE_LEVEL,
		value: (state: ProgressState) => levelProgress(state.xp).level,
	},
	{
		id: 'centurion',
		name: 'Centurion',
		hint: 'Reach level 100.',
		target: 100,
		value: (state: ProgressState) => levelProgress(state.xp).level,
	},
	{
		id: 'eternal',
		name: 'Eternal',
		hint: `Reach level ${MAX_LEVEL}.`,
		target: MAX_LEVEL,
		value: (state: ProgressState) => levelProgress(state.xp).level,
	},
] as const;

export type AccoladeId = (typeof ACCOLADES)[number]['id'];

export function accoladeById(id: string): (typeof ACCOLADES)[number] | null {
	return ACCOLADES.find((accolade) => accolade.id === id) ?? null;
}

export function accoladeProgress(
	accolade: (typeof ACCOLADES)[number],
	state: ProgressState,
): {value: number; target: number} {
	return {value: Math.min(accolade.target, Math.max(0, accolade.value(state))), target: accolade.target};
}
