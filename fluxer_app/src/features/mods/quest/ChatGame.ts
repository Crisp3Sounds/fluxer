// SPDX-License-Identifier: AGPL-3.0-or-later

import * as CommandUtils from '@app/features/devtools/utils/CommandUtils';
import * as MessageCommands from '@app/features/messaging/commands/MessageCommands';
import {noticeRaceMessage, playGuess, playRps, playScramble, startRace} from '@app/features/mods/arcade/ChatArcade';
import {
	formatWait,
	OUTING_INFO,
	OUTINGS,
	type Outing,
	POTION_PRICE,
	type Price,
	upgradePrice,
	weakestSlot,
} from '@app/features/mods/quest/AdventureRules';
import HuntTogether from '@app/features/mods/quest/HuntTogether';
import {levelProgress} from '@app/features/mods/quest/LevelRules';
import Progress from '@app/features/mods/quest/Progress';
import {MAX_ENERGY} from '@app/features/mods/quest/ProgressState';
import {
	GEAR_SLOTS,
	type GearSlot,
	gearName,
	HERO_INFO,
	HERO_KINDS,
	type Hero,
	MAX_POTIONS,
	monsterOn,
} from '@app/features/mods/quest/QuestRules';

export interface ChatGameCommand {
	name: string;
	description: string;
}

export const CHAT_GAME_COMMANDS: ReadonlyArray<ChatGameCommand> = [
	{name: '/hunt', description: 'Quest: hunt for XP and coins. Only you see the answer.'},
	{name: '/gather', description: 'Quest: gather materials for better gear. Only you see the answer.'},
	{name: '/adventure', description: 'Quest: a longer trip with bigger rewards. Only you see the answer.'},
	{name: '/daily', description: 'Quest: collect your daily gift. Only you see the answer.'},
	{name: '/tower', description: 'Quest: fight your way up a floor. Only you see the answer.'},
	{name: '/chest', description: 'Quest: open a chest. Only you see the answer.'},
	{name: '/upgrade', description: 'Quest: make your weapon, armor or charm better. Only you see the answer.'},
	{name: '/potion', description: 'Quest: buy a potion. Only you see the answer.'},
	{name: '/hero', description: 'Quest: pick a knight, mage or ranger. Only you see the answer.'},
	{name: '/rpg', description: 'Quest: see how you are doing and what you can do. Only you see the answer.'},
	{name: '/scramble', description: 'Small game: unscramble a word. Only you see the answer.'},
	{name: '/guess', description: 'Small game: guess the number. Only you see the answer.'},
	{name: '/rps', description: 'Small game: rock, paper, scissors. Only you see the answer.'},
	{name: '/wordrace', description: 'Small game: send a scrambled word here. The first to solve it wins.'},
];

const COMMAND =
	/^\/(hunt|gather|adventure|daily|tower|chest|upgrade|potion|hero|rpg|scramble|guess|rps|wordrace)(?: +([a-z0-9]+))?$/iu;
const PICK_HERO = 'Pick a hero first: type `/hero knight`, `/hero mage` or `/hero ranger`.';

/** Your last answer in each chat. A new one takes its place, so that playing never fills up your screen. */
const lastAnswers = new Map<string, string>();

export function priceText({coins, materials}: Price): string {
	return materials > 0 ? `${coins} coins and ${materials} materials` : `${coins} coins`;
}

export function rewardText({
	xp,
	coins,
	materials,
	chests,
}: {
	xp: number;
	coins: number;
	materials: number;
	chests: number;
}): string {
	const parts = [
		`+${xp} XP`,
		coins > 0 && `+${coins} coins`,
		materials > 0 && `+${materials} materials`,
		chests > 0 && '+1 chest',
	];
	return parts.filter(Boolean).join(', ');
}

function levelText(): string {
	const {level, gained, needed} = levelProgress(Progress.state.xp);
	return `Level ${level}, ${gained} of ${needed} XP.`;
}

function whatIsReady(): string {
	const now = Date.now();
	const {chests, energy} = Progress.state;
	const ready = OUTINGS.filter((outing) => Progress.waitFor(outing, now) === 0).map((outing) => `\`/${outing}\``);
	if (energy > 0) ready.push('`/tower`');
	if (chests > 0) ready.push('`/chest`');
	return ready.length > 0 ? `Ready now: ${ready.join(' ')}` : 'Everything needs a moment. Try `/hunt` again soon.';
}

function answerOuting(outing: Outing): string {
	const {name} = OUTING_INFO[outing];
	const wait = Progress.waitFor(outing, Date.now());
	if (wait > 0) return `**${name}** is ready again in ${formatWait(wait)}. ${whatIsReady()}`;
	const {bonus, partnerNames} = HuntTogether;
	const spoils = HuntTogether.goOut(outing);
	if (!spoils) return 'That did not work. Try again in a moment.';
	const together =
		bonus > 0 ? `\nHunting with ${partnerNames.join(', ')}: ${Math.round(bonus * 100)}% more XP and coins.` : '';
	return `**${name}.** ${spoils.story} **${rewardText(spoils)}**${together}\n${levelText()} ${whatIsReady()}`;
}

function answerTower(hero: Hero): string {
	Progress.refillEnergy();
	if (Progress.state.energy < 1 && !Progress.state.fight) {
		return `You need a rest. Energy comes back every few minutes, and faster when you chat or call. ${whatIsReady()}`;
	}
	const floor = Progress.state.fight?.floor ?? hero.floor;
	const {name, isBoss} = monsterOn(floor);
	const result = Progress.autoFight();
	const {energy} = Progress.state;
	const footer = `${levelText()} ${energy} of ${MAX_ENERGY} energy left.`;
	const title = `**Floor ${floor}${isBoss ? ', a boss' : ''}: ${name}.**`;
	if (!result?.won) {
		return `${title} It beat you this time. Better gear helps: try \`/upgrade\`, or \`/potion\` before you go back.\n${footer}`;
	}
	const {loot} = result;
	const found = loot?.slot ? gearName(loot.slot, loot.tier).toLowerCase() : 'a potion';
	return `${title} You win! **+${loot?.xp ?? 0} XP**, and you find ${found}. Floor ${floor + 1} is next.\n${footer}`;
}

function answerChest(): string {
	const find = Progress.openChest();
	const {hero, chests} = Progress.state;
	if (!find || !hero) return 'You have no chests. The daily gift always has one, and adventures often do.';
	const left = chests > 0 ? ` ${chests} left.` : '';
	const extra = find.potions > 0 ? ` and ${find.potions === 1 ? 'a potion' : `${find.potions} potions`}` : '';
	const gear = find.slot ? ` and a better ${find.slot}: ${gearName(find.slot, hero.gear[find.slot])}` : extra;
	return `**Chest.** You find **${find.coins} coins**${gear}.${left}`;
}

function answerUpgrade(hero: Hero, wanted: string): string {
	const named = GEAR_SLOTS.find((candidate) => candidate === wanted);
	if (wanted !== '' && !named) return 'You can upgrade your weapon, armor or charm, like `/upgrade armor`.';
	const slot: GearSlot = named ?? weakestSlot(hero);
	const price = upgradePrice(hero.gear[slot]);
	const {coins, materials} = Progress.state;
	if (!Progress.upgrade(slot)) {
		return `A better ${slot} costs ${priceText(price)}. You have ${priceText({coins, materials})}. Use \`/hunt\` for coins and \`/gather\` for materials.`;
	}
	const better = Progress.state.hero?.gear[slot] ?? 0;
	return `**Upgraded:** ${gearName(slot, better)}. The next one costs ${priceText(upgradePrice(better))}.`;
}

function answerPotion(hero: Hero): string {
	if (hero.potions >= MAX_POTIONS) return `You can carry ${MAX_POTIONS} potions, and you have them all.`;
	if (!Progress.buyPotion()) return `A potion costs ${priceText(POTION_PRICE)}. You have ${Progress.state.coins}.`;
	return `**Bought a potion.** You have ${hero.potions + 1} of ${MAX_POTIONS}, and ${Progress.state.coins} coins left.`;
}

function answerHero(wanted: string): string {
	const kind = HERO_KINDS.find((candidate) => candidate === wanted);
	if (!kind) {
		const kinds = HERO_KINDS.map((id) => `\`/hero ${id}\`: ${HERO_INFO[id].hint}`);
		return `**Pick a hero.** You can change your mind later.\n${kinds.join('\n')}`;
	}
	Progress.chooseHero(kind);
	return `**You are a ${HERO_INFO[kind].name.toLowerCase()} now.** ${whatIsReady()}`;
}

function answerStatus({kind, floor, gear, potions}: Hero): string {
	Progress.refillEnergy();
	const {coins, materials, chests, energy} = Progress.state;
	return [
		`**${HERO_INFO[kind].name}, floor ${floor}.** ${levelText()}`,
		GEAR_SLOTS.map((slot) => gearName(slot, gear[slot])).join(', '),
		`${priceText({coins, materials})}, ${chests} ${chests === 1 ? 'chest' : 'chests'}, ${potions} ${potions === 1 ? 'potion' : 'potions'}, ${energy} of ${MAX_ENERGY} energy`,
		whatIsReady(),
	].join('\n');
}

/** Nothing when the message it sent says it all. */
function answer(command: string, wanted: string, channelId: string): string | null {
	switch (command) {
		case 'scramble':
			return playScramble(wanted);
		case 'guess':
			return playGuess(wanted);
		case 'rps':
			return playRps(wanted);
		case 'wordrace':
			return startRace(channelId);
		default:
			return answerQuest(command, wanted);
	}
}

function answerQuest(command: string, wanted: string): string {
	const {hero} = Progress.state;
	if (command === 'hero') return answerHero(wanted);
	if (!hero) return PICK_HERO;
	switch (command) {
		case 'tower':
			return answerTower(hero);
		case 'chest':
			return answerChest();
		case 'upgrade':
			return answerUpgrade(hero, wanted);
		case 'potion':
			return answerPotion(hero);
		case 'rpg':
			return answerStatus(hero);
		default: {
			const outing = OUTINGS.find((candidate) => candidate === command);
			return outing ? answerOuting(outing) : PICK_HERO;
		}
	}
}

function tell(channelId: string, text: string): void {
	const message = CommandUtils.createSystemMessage(channelId, text);
	const last = lastAnswers.get(channelId);
	if (last) MessageCommands.deleteOptimistic(channelId, last);
	lastAnswers.set(channelId, message.id);
	MessageCommands.createOptimistic(channelId, message.toJSON());
}

/** Looks at every message that arrives, for the games that are played with ordinary messages. */
export function noticeChatMessage(channelId: string, content: string, authorId: string): void {
	const news = noticeRaceMessage(channelId, content, authorId);
	if (news !== null) tell(channelId, news);
}

/**
 * Plays a turn when someone types one of the commands above. Returns false for any other message. The
 * answer only shows up for the person who typed it. Only a word race sends something.
 */
export function playInChat(channelId: string, typed: string): boolean {
	const match = Progress.isShown ? COMMAND.exec(typed.trim()) : null;
	if (!match) return false;
	const text = answer(match[1].toLowerCase(), (match[2] ?? '').toLowerCase(), channelId);
	if (text !== null) tell(channelId, text);
	return true;
}
