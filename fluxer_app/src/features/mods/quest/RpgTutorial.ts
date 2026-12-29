// SPDX-License-Identifier: AGPL-3.0-or-later

import Progress from '@app/features/mods/quest/Progress';
import type {ProgressState} from '@app/features/mods/quest/ProgressState';
import SessionManager from '@app/features/platform/state/AuthSession';
import AppStorage from '@app/features/platform/state/PersistentStorage';
import {Logger} from '@app/features/platform/utils/AppLogger';
import {isRecord} from '@fluxer/record_utils/src/RecordGuards';
import {makeAutoObservable} from 'mobx';

const STORAGE_KEY = 'fluxer:mods:rpg-tutorial';
const logger = new Logger('RpgTutorial');

interface TutorialBaseline {
	outings: number;
	wins: number;
}

interface SavedTutorial {
	step: number;
	baseline: TutorialBaseline;
}

type SavedMap = Record<string, SavedTutorial>;

export interface TutorialStep {
	id: string;
	title: string;
	body: string;
	task: string | null;
	done?: (state: ProgressState, baseline: TutorialBaseline, command: string, arg: string) => boolean;
}

export const TUTORIAL_STEPS: ReadonlyArray<TutorialStep> = [
	{
		id: 'welcome',
		title: 'Welcome to FluxRPG',
		body: 'FluxRPG turns chatting, calls and small games into a little adventure. You have a hero, a floor in the tower, gear, coins, materials, potions, daily challenges, bounties, accolades, a skill tree and seasonal events with holiday shops and bosses. Everything is private to you and lives on this device.',
		task: null,
	},
	{
		id: 'hero',
		title: 'Pick a hero',
		body: 'Your hero is your class. Knights are tough and heal while guarding, mages hit hard with their special, and rangers land critical hits more often.',
		task: 'Run `/hero knight`, `/hero mage` or `/hero ranger`.',
		done: (state) => state.hero !== null,
	},
	{
		id: 'hunt',
		title: 'Go on an outing',
		body: 'Hunt, gather and adventure for coins, materials and XP. Each one has a short wait before you can do it again. Adventuring takes longer but often brings a chest.',
		task: 'Run `/hunt` (or `/gather` or `/adventure`).',
		done: (state, baseline) => state.lifetime.outings > baseline.outings,
	},
	{
		id: 'tower',
		title: 'Climb the tower',
		body: 'The tower is a fight against a monster on each floor. Watch the monster intent: guard when it winds up a heavy blow, strike normally, and use your special once focus is full. A fight uses 1 energy.',
		task: 'Run `/tower` to fight the next floor. You can also use “Fight for me” in the menu.',
		done: (_state, _baseline, command) => command === 'tower',
	},
	{
		id: 'bounties',
		title: 'Bounties and challenges',
		body: 'Challenges are three daily goals for chatting, calling, fighting, gardening, team fights and outings. Bounties are three more daily jobs that pay coins, materials and sometimes chests. Claim finished bounties from the menu or with `/bounty 1`.',
		task: "Run `/bounty` to see today's bounties.",
		done: (_state, _baseline, command, arg) =>
			command === 'bounty' || (command === 'rpg' && (arg === 'bounty' || arg === 'bounties')),
	},
	{
		id: 'more',
		title: 'Keep going',
		body: 'You are ready. Open Settings → Mods → FluxRPG or the sword button for the full menu with Solo, Team, Clan and Games tabs. Chatting and calls give a little XP too. At level 25 you can prestige for skill points and a new run; levels cap at 1000. Check `/rpg skills`, `/rpg accolades` and `/rpg challenges` any time. You can replay this tutorial with `/tutorial restart`.',
		task: null,
	},
];

function readSaved(): SavedMap {
	try {
		const parsed: unknown = JSON.parse(AppStorage.getItem(STORAGE_KEY) ?? '{}');
		if (!isRecord(parsed)) return {};
		const entries: Array<[string, SavedTutorial]> = [];
		for (const [userId, value] of Object.entries(parsed)) {
			if (!isRecord(value) || typeof value.step !== 'number' || !Number.isFinite(value.step)) continue;
			const baseline = isRecord(value.baseline) ? value.baseline : {};
			entries.push([
				userId,
				{
					step: Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, Math.floor(value.step))),
					baseline: {
						outings: typeof baseline.outings === 'number' ? baseline.outings : 0,
						wins: typeof baseline.wins === 'number' ? baseline.wins : 0,
					},
				},
			]);
		}
		return Object.fromEntries(entries);
	} catch (error) {
		logger.debug('Failed to read the RPG tutorial', error);
		return {};
	}
}

function formatStep(step: number): string {
	const info = TUTORIAL_STEPS[step]!;
	const task = info.task ? `\n**Try it:** ${info.task}` : '';
	return `**Tutorial — ${info.title}** (${step + 1} of ${TUTORIAL_STEPS.length})\n${info.body}${task}\n\n\`/tutorial next\` skips a step · \`/tutorial stop\` ends · \`/tutorial restart\` starts over.`;
}

class RpgTutorial {
	private saved: SavedMap = readSaved();

	constructor() {
		makeAutoObservable<this, 'saved'>(this, {saved: false}, {autoBind: true});
	}

	private get mine(): SavedTutorial | null {
		const {userId} = SessionManager;
		return userId === null ? null : (this.saved[userId] ?? null);
	}

	get isActive(): boolean {
		return this.mine !== null;
	}

	get stepNumber(): number {
		return this.mine?.step ?? 0;
	}

	get stepCount(): number {
		return TUTORIAL_STEPS.length;
	}

	start(restart = false): string {
		const {userId} = SessionManager;
		if (userId === null) return 'Sign in to start the tutorial.';
		const existing = this.saved[userId];
		if (existing && !restart) return formatStep(existing.step);
		const state = Progress.state;
		this.save({
			...this.saved,
			[userId]: {
				step: 0,
				baseline: {outings: state.lifetime.outings, wins: state.lifetime.wins},
			},
		});
		return formatStep(0);
	}

	stop(): string {
		const {userId} = SessionManager;
		if (userId === null || !this.saved[userId]) return 'No tutorial is running.';
		const next = {...this.saved};
		delete next[userId];
		this.save(next);
		return 'Tutorial stopped. Type `/tutorial` whenever you want to replay it.';
	}

	next(): string {
		const {userId} = SessionManager;
		const mine = this.mine;
		if (userId === null || !mine) return this.start();
		const nextStep = mine.step + 1;
		if (nextStep >= TUTORIAL_STEPS.length) {
			const next = {...this.saved};
			delete next[userId];
			this.save(next);
			return '**Tutorial complete.** You know your way around FluxRPG now. Type `/start` for the full overview or `/rpg` to open your status.';
		}
		this.save({...this.saved, [userId]: {...mine, step: nextStep}});
		return formatStep(nextStep);
	}

	/** Called after an RPG command. Advances past every step whose task is already done. */
	afterCommand(command: string, arg: string, state: ProgressState): string | null {
		const {userId} = SessionManager;
		const mine = this.mine;
		if (userId === null || !mine) return null;
		let step = mine.step;
		let advanced = false;
		while (step < TUTORIAL_STEPS.length) {
			const current = TUTORIAL_STEPS[step];
			if (!current?.done?.(state, mine.baseline, command, arg)) break;
			step += 1;
			advanced = true;
		}
		if (!advanced) return null;
		if (step >= TUTORIAL_STEPS.length) {
			const next = {...this.saved};
			delete next[userId];
			this.save(next);
			return '**Tutorial complete.** You know your way around FluxRPG now. Type `/start` for the full overview or `/rpg` to open your status.';
		}
		this.save({...this.saved, [userId]: {...mine, step}});
		return formatStep(step);
	}

	private save(saved: SavedMap): void {
		this.saved = saved;
		try {
			AppStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
		} catch (error) {
			logger.warn('Failed to save the RPG tutorial', error);
		}
	}
}

export default new RpgTutorial();
