// SPDX-License-Identifier: AGPL-3.0-or-later

import Channels from '@app/features/channel/state/Channels';
import * as CommandUtils from '@app/features/devtools/utils/CommandUtils';
import * as MessageCommands from '@app/features/messaging/commands/MessageCommands';
import {noticeRaceMessage, playGuess, playRps, playScramble, startRace} from '@app/features/mods/arcade/ChatArcade';
import {ACCOLADES, accoladeProgress} from '@app/features/mods/quest/Accolades';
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
import {levelProgress, MAX_LEVEL} from '@app/features/mods/quest/LevelRules';
import {canPrestige, PRESTIGE_LEVEL, prestigeName} from '@app/features/mods/quest/PrestigeRules';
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
import {changelogText} from '@app/features/mods/quest/RpgChangelog';
import {RPG_CREDITS, RPG_TITLE} from '@app/features/mods/quest/RpgEvents';
import RpgTutorial from '@app/features/mods/quest/RpgTutorial';
import {SKILL_IDS, SKILLS, skillRankOf} from '@app/features/mods/quest/Skills';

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
	{name: '/rpg', description: 'Quest: status, skills, accolades, challenges and the RPG guide.'},
	{name: '/start', description: 'RPG: how the RPG works and everything it has.'},
	{name: '/tutorial', description: 'RPG: a replayable step-by-step tutorial.'},
	{name: '/changelog', description: 'RPG: changes made to the RPG.'},
	{name: '/prestige', description: 'Quest: start over stronger once you reach the top of a life.'},
	{name: '/bounty', description: "Quest: see today's bounties. /bounty 1 claims the first one."},
	{name: '/scramble', description: 'Small game: unscramble a word. Only you see the answer.'},
	{name: '/guess', description: 'Small game: guess the number. Only you see the answer.'},
	{name: '/rps', description: 'Small game: rock, paper, scissors. Only you see the answer.'},
	{name: '/wordrace', description: 'Small game: send a scrambled word here. The first to solve it wins.'},
];

const COMMAND =
	/^\/(hunt|gather|adventure|daily|tower|chest|upgrade|potion|hero|rpg|prestige|bounty|start|changelog|tutorial|scramble|guess|rps|wordrace)(?: +([a-z0-9]+))?$/iu;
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
	if (level >= MAX_LEVEL) return `Level ${MAX_LEVEL}, the top of the tower.`;
	return `Level ${level}, ${gained} of ${needed} XP.`;
}

function whatIsReady(): string {
	const now = Date.now();
	const {chests, energy} = Progress.state;
	const ready = OUTINGS.filter((outing) => Progress.waitFor(outing, now) === 0).map((outing) => `\`/${outing}\``);
	if (energy > 0) ready.push('`/tower`');
	if (chests > 0) ready.push('`/chest`');
	if (canPrestige(Progress.level, Progress.state.prestige)) ready.push('`/prestige`');
	if (Progress.bounties(now).some((bounty) => !bounty.isClaimed && bounty.count >= bounty.goal))
		ready.push('`/bounty`');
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
	const {name, isBoss} = monsterOn(floor, Progress.activeEvent?.id ?? null);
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

function startText(): string {
	return [
		`**${RPG_TITLE} — how it works**`,
		`${RPG_TITLE} is ${RPG_CREDITS.toLowerCase()}.`,
		'A small adventure built into Fluxer: seasonal events, holiday shops, bosses, outings, teams, clans and a skill tree. Everything you earn stays on this device and only you see it.',
		'**Your hero.** Pick a knight, mage or ranger with `/hero`. You can change later in the menu.',
		'**Outings.** `/hunt`, `/gather`, `/adventure` and `/daily` bring coins, materials, chests and XP. Each has a wait; daily resets each day.',
		'**The tower.** `/tower` fights the next floor. Guard heavy blows, strike, use your special at full focus, and drink a potion when hurt. `/chest` opens chests and `/upgrade` makes weapons, armor and charms better.',
		'**Challenges and bounties.** Three challenges and three bounties every day reward chatting, calls, fights, garden plants, team wins and outings. Claim bounties with `/bounty`.',
		'**Teams and clans.** Join a call for Team fights, world bosses and hunting together; Team and Clan tabs in the RPG menu explain more.',
		'**Accolades and titles.** Earn permanent accolades for milestones, then pick one as your title. FluxRPG also adds profile badges as you climb.',
		'**Prestige and skills.** At level 25 you can `/prestige`: start again at level 1 with 2 skill points and a permanent XP bonus. Skills stay forever. Master Prestige unlocks the final rank and levels go up to 1000.',
		'**Other ways to earn.** Messages (at most one every 20 seconds), call minutes, minigames, challenges and team fights all add XP. Calls are worth extra.',
		'**Commands:** `/hero`, `/hunt`, `/gather`, `/adventure`, `/daily`, `/tower`, `/chest`, `/upgrade`, `/potion`, `/rpg`, `/bounty`, `/prestige`, `/tutorial`, `/changelog`.',
		'Open the full menu from Settings → Mods → FluxRPG or the sword button in a call. Type `/tutorial` for a guided walkthrough, or open the Seasonal event card in the RPG menu.',
	].join('\n');
}

function answerTutorial(wanted: string): string {
	switch (wanted) {
		case 'next':
			return RpgTutorial.next();
		case 'stop':
		case 'end':
			return RpgTutorial.stop();
		case 'restart':
		case 'start':
			return RpgTutorial.start(true);
		default:
			return RpgTutorial.start(false);
	}
}

function skillsText(): string {
	const {prestige, skills} = Progress.state;
	const lines = SKILL_IDS.map((id) => {
		const info = SKILLS[id];
		const rank = skillRankOf(skills, id);
		const locked = prestige < info.requiresPrestige;
		const state = locked ? `locked until Prestige ${info.requiresPrestige}` : `rank ${rank} of ${info.maxRank}`;
		return `- **${info.name}** — ${state}. ${info.hint}`;
	});
	return `**Skill tree** — ${Progress.skillPointsAvailable} of ${Progress.skillPointsTotal} points free. 2 points per prestige, skills stay forever.\n${lines.join('\n')}\nUse the Skill tree in the RPG menu to spend points.`;
}

function accoladesText(): string {
	const state = Progress.state;
	const unlocked = new Set(state.accolades);
	const earned = ACCOLADES.filter((accolade) => unlocked.has(accolade.id));
	const next = ACCOLADES.filter((accolade) => !unlocked.has(accolade.id))
		.slice(0, 3)
		.map((accolade) => {
			const {value, target} = accoladeProgress(accolade, state);
			return `- ${accolade.name} — ${value} / ${target}`;
		});
	const earnedText = earned.length > 0 ? earned.map((accolade) => accolade.name).join(', ') : 'none yet';
	return `**Accolades** — ${earned.length} of ${ACCOLADES.length} earned: ${earnedText}.\n${next.length > 0 ? `Next: ${next.join('; ')}.` : 'All done!'}${Progress.title ? `\nCurrent title: **${Progress.title}**.` : ''}\nPick a title in the RPG menu under Accolades.`;
}

function eventText(): string {
	const event = Progress.activeEvent;
	if (!event)
		return 'There is no seasonal event right now. Winterfest, Bloomtide, Sunfest and Hallowmoor return through the year.';
	const shop = event.shop
		.map((item) => `- ${item.icon} **${item.name}** — ${item.cost} ${event.currency.name}\n  ${item.hint}`)
		.join('\n');
	return [
		`**${event.currency.icon} ${event.name}** (${event.dates})`,
		`${event.tagline}`,
		`You have **${Progress.eventCurrency} ${event.currency.name}**.`,
		`**Battle event: ${event.battleEvent.name}** — ${event.battleEvent.hint}`,
		`**Event boss: ${event.boss.name}** — ${event.boss.hint}`,
		`**Shopkeeper ${event.shopkeeper.name}:** “${event.shopkeeper.greeting}”`,
		`**Holiday shop**\n${shop}`,
		'Buy rewards in the Seasonal event card in the RPG menu.',
	].join('\n\n');
}

function answerRpg(wanted: string, hero: Hero | null): string {
	switch (wanted) {
		case 'start':
		case 'help':
		case 'guide':
			return startText();
		case 'changelog':
			return changelogText();
		case 'tutorial':
			return answerTutorial('');
		case 'skills':
		case 'skill':
			return skillsText();
		case 'accolades':
		case 'accolade':
			return accoladesText();
		case 'challenges':
		case 'challenge':
			return Progress.challenges(Date.now())
				.map(({label, count, goal, isDone, xp}) => `- ${label} — ${isDone ? `done, +${xp} XP` : `${count} / ${goal}`}`)
				.join('\n')
				.replace(/^/, '**Challenges today**\n');
		case 'bounty':
		case 'bounties':
			return answerBounty('');
		case 'event':
		case 'events':
		case 'seasonal':
		case 'shop':
			return eventText();
		default:
			return hero ? answerStatus(hero) : PICK_HERO;
	}
}

function answerPrestige(): string {
	const {prestige} = Progress.state;
	if (!canPrestige(Progress.level, prestige)) {
		return `Prestige opens at level ${PRESTIGE_LEVEL}. You are level ${Progress.level}; keep hunting and training.`;
	}
	Progress.goPrestige();
	return `**${prestigeName(prestige + 1, 1)}.** You start again at level 1 and floor 1, with ${Progress.skillPointsTotal} skill points to spend and a permanent XP bonus.`;
}

function answerBounty(wanted: string): string {
	const bounties = Progress.bounties(Date.now());
	const index = Number(wanted) - 1;
	if (wanted !== '' && Number.isInteger(index) && index >= 0 && index < bounties.length) {
		const target = bounties[index];
		if (target.isClaimed) return `That bounty is already claimed.`;
		if (target.count < target.goal) return `**${target.label}:** ${target.count} of ${target.goal}.`;
		const claimed = Progress.claimBounty(target.id);
		if (claimed) {
			const chest = claimed.chests > 0 ? ', +1 chest' : '';
			return `**Bounty claimed:** ${claimed.label}. **+${claimed.xp} XP, +${claimed.coins} coins, +${claimed.materials} materials${chest}.**`;
		}
	}
	const lines = bounties.map((bounty, position) => {
		const status = bounty.isClaimed ? 'claimed' : `${bounty.count} of ${bounty.goal}`;
		return `${position + 1}. ${bounty.label} — ${status}`;
	});
	return `**Bounties today.**\n${lines.join('\n')}\nUse \`/bounty 1\` to claim a finished one.`;
}

function answerStatus({kind, floor, gear, potions}: Hero): string {
	Progress.refillEnergy();
	const {coins, materials, chests, energy} = Progress.state;
	const title = Progress.title ? `${Progress.title} · ` : '';
	return [
		`**${title}${HERO_INFO[kind].name}, floor ${floor}.** ${levelText()}`,
		GEAR_SLOTS.map((slot) => gearName(slot, gear[slot])).join(', '),
		`${priceText({coins, materials})}, ${chests} ${chests === 1 ? 'chest' : 'chests'}, ${potions} ${potions === 1 ? 'potion' : 'potions'}, ${energy} of ${MAX_ENERGY} energy`,
		whatIsReady(),
	].join('\n');
}

/** Nothing when the message it sent says it all. */
function answer(command: string, wanted: string, channelId: string): string | null {
	switch (command) {
		case 'start':
			return startText();
		case 'changelog':
			return changelogText();
		case 'tutorial':
			return answerTutorial(wanted);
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
	if (command === 'rpg') return answerRpg(wanted, hero);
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
		case 'prestige':
			return answerPrestige();
		case 'bounty':
			return answerBounty(wanted);
		default: {
			const outing = OUTINGS.find((candidate) => candidate === command);
			return outing ? answerOuting(outing) : PICK_HERO;
		}
	}
}

function tell(channelId: string, text: string): void {
	const message = CommandUtils.createSystemMessage(channelId, text, 'Fluxer Flixbot');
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
	if (!Progress.isShown) return false;
	const trimmed = typed.trim();
	const allowMatch = /^\/rpg\s+(allow|deny)$/iu.exec(trimmed);
	if (allowMatch) {
		const allow = allowMatch[1]!.toLowerCase() === 'allow';
		Progress.setChannelAllowed(channelId, allow);
		tell(
			channelId,
			allow ? 'RPG chat commands are allowed in this chat now.' : 'RPG chat commands are off in this chat now.',
		);
		return true;
	}
	const match = COMMAND.exec(trimmed);
	if (!match) return false;
	const isPersonalNotes = Channels.getChannel(channelId)?.isPersonalNotes() ?? false;
	if (!Progress.canPlayInChat(channelId, isPersonalNotes)) {
		tell(channelId, 'RPG chat commands are off here. Allow this chat in Settings → Mods → RPG, or type `/rpg allow`.');
		return true;
	}
	const command = match[1].toLowerCase();
	const wanted = (match[2] ?? '').toLowerCase();
	let text = answer(command, wanted, channelId);
	const isInfo =
		command === 'start' ||
		command === 'changelog' ||
		command === 'tutorial' ||
		(command === 'rpg' &&
			[
				'',
				'status',
				'start',
				'help',
				'guide',
				'changelog',
				'tutorial',
				'skills',
				'skill',
				'accolades',
				'accolade',
				'challenges',
				'challenge',
			].includes(wanted));
	if (text !== null && !isInfo) {
		const tutorial = RpgTutorial.afterCommand(command, wanted, Progress.state);
		if (tutorial !== null) text = `${text}\n\n${tutorial}`;
	}
	if (text !== null) tell(channelId, text);
	return true;
}
