// SPDX-License-Identifier: AGPL-3.0-or-later

import {randomSeed} from '@app/features/mods/garden/GardenGenes';
import {ACCOLADES, accoladeById} from '@app/features/mods/quest/Accolades';
import {
	type ChestFind,
	canAfford,
	goOut,
	nextReadyAt,
	type Outing,
	openChest,
	POTION_PRICE,
	type Price,
	type Spoils,
	upgradePrice,
	waitLeft,
} from '@app/features/mods/quest/AdventureRules';
import {type Bounty, bountiesFor} from '@app/features/mods/quest/BountyRules';
import {
	CALL_MINUTE_XP,
	type Challenge,
	challengesFor,
	type Deed,
	dayOf,
	levelProgress,
	MESSAGE_COOLDOWN_MS,
	MESSAGE_XP,
	rankOf,
} from '@app/features/mods/quest/LevelRules';
import {type GameXp, type Minigame, payableXp} from '@app/features/mods/quest/MinigameXp';
import {canPrestige, prestigeBonus, prestigeName, strengthOf} from '@app/features/mods/quest/PrestigeRules';
import {
	ENERGY_MS,
	MAX_ENERGY,
	newProgress,
	type ProgressState,
	parseProgress,
} from '@app/features/mods/quest/ProgressState';
import {
	type Action,
	bestAction,
	canAct,
	type GearSlot,
	type HeroKind,
	LOSS_XP,
	type Loot,
	lootFor,
	MAX_POTIONS,
	MAX_TIER,
	newHero,
	playTurn,
	startFight,
	takeLoot,
	takeTeamLoot,
} from '@app/features/mods/quest/QuestRules';
import {
	eventById,
	eventForDate,
	eventTitleName,
	RPG_EVENT_IDS,
	type RpgEventId,
	type RpgShopItem,
} from '@app/features/mods/quest/RpgEvents';
import {
	availableSkillPoints,
	canBuySkill,
	emptySkills,
	type SkillId,
	skillPointsFor,
	skillRankOf,
} from '@app/features/mods/quest/Skills';
import SessionManager from '@app/features/platform/state/AuthSession';
import AppStorage from '@app/features/platform/state/PersistentStorage';
import {Logger} from '@app/features/platform/utils/AppLogger';
import {isRecord} from '@fluxer/record_utils/src/RecordGuards';
import {makeAutoObservable, observableRef, runInAction} from 'mobx';

const PROGRESS_KEY = 'fluxer:mods:progress';
const KEPT_REWARDS = 60;
const CLAN_REWARD = 'clan:';
const MOST_CELEBRATIONS = 5;
const LONGEST_FIGHT = 200;
const logger = new Logger('Progress');

export interface Celebration {
	id: number;
	kind: 'level' | 'challenge' | 'prestige' | 'accolade';
	title: string;
	detail: string;
}

export type ChatMode = 'all' | 'allowed' | 'menu';

const CHAT_MODES: ReadonlyArray<ChatMode> = ['all', 'allowed', 'menu'];

export interface FightResult {
	won: boolean;
	floor: number;
	loot: Loot | null;
}

interface SavedProgress {
	shown: boolean;
	effects: boolean;
	chatMode: ChatMode;
	allowedChannels: ReadonlyArray<string>;
	allowPersonalNotes: boolean;
	eventOverride: RpgEventId | null;
	seasonalTheme: boolean;
	people: Readonly<Record<string, ProgressState>>;
}

function readSaved(): SavedProgress {
	try {
		const saved: unknown = JSON.parse(AppStorage.getItem(PROGRESS_KEY) ?? 'null');
		if (!isRecord(saved)) {
			return {
				shown: true,
				effects: true,
				chatMode: 'all',
				allowedChannels: [],
				allowPersonalNotes: true,
				eventOverride: null,
				seasonalTheme: true,
				people: {},
			};
		}
		const people = isRecord(saved.people) ? Object.entries(saved.people) : [];
		const chatMode = CHAT_MODES.find((mode) => mode === saved.chatMode) ?? 'all';
		return {
			shown: saved.shown !== false,
			effects: saved.effects !== false,
			chatMode,
			allowedChannels: Array.isArray(saved.allowedChannels)
				? saved.allowedChannels.filter((id): id is string => typeof id === 'string')
				: [],
			allowPersonalNotes: saved.allowPersonalNotes !== false,
			eventOverride: RPG_EVENT_IDS.includes(saved.eventOverride as RpgEventId)
				? (saved.eventOverride as RpgEventId)
				: null,
			seasonalTheme: saved.seasonalTheme !== false,
			people: Object.fromEntries(people.map(([userId, state]) => [userId, parseProgress(state)])),
		};
	} catch (error) {
		logger.debug('Failed to read your progress', error);
		return {
			shown: true,
			effects: true,
			chatMode: 'all',
			allowedChannels: [],
			allowPersonalNotes: true,
			eventOverride: null,
			seasonalTheme: true,
			people: {},
		};
	}
}

/** Your level, challenges and hero. Fluxer's servers know nothing of these, so they live on this device. */
class Progress {
	celebrations: ReadonlyArray<Celebration> = [];
	lastFight: FightResult | null = null;
	/** Extra XP from your clan, as a share: 0.1 is 10% more. */
	clanBonus = 0;
	private readonly earners = new Set<(xp: number) => void>();
	private saved = readSaved();
	private lastPaidMessageAt = 0;
	private nextCelebrationId = 1;

	constructor() {
		makeAutoObservable<this, 'saved' | 'earners' | 'lastPaidMessageAt' | 'nextCelebrationId'>(
			this,
			{
				saved: observableRef,
				celebrations: observableRef,
				lastFight: observableRef,
				earners: false,
				lastPaidMessageAt: false,
				nextCelebrationId: false,
			},
			{autoBind: true},
		);
		AppStorage.subscribe(
			(event) => {
				if (event.key === null || event.key === PROGRESS_KEY) this.reload();
			},
			{source: 'external'},
		);
	}

	get isShown(): boolean {
		return this.saved.shown;
	}

	get hasEffects(): boolean {
		return this.saved.effects;
	}

	get chatMode(): ChatMode {
		return this.saved.chatMode;
	}

	get allowedChannels(): ReadonlyArray<string> {
		return this.saved.allowedChannels;
	}

	get allowPersonalNotes(): boolean {
		return this.saved.allowPersonalNotes;
	}

	get title(): string {
		if (!this.state.title) return '';
		return accoladeById(this.state.title)?.name ?? eventTitleName(this.state.title) ?? '';
	}

	get eventOverride(): RpgEventId | null {
		return this.saved.eventOverride;
	}

	get seasonalTheme(): boolean {
		return this.saved.seasonalTheme;
	}

	get activeEvent() {
		return eventById(this.saved.eventOverride) ?? eventForDate(new Date());
	}

	get eventCurrency(): number {
		const event = this.activeEvent;
		return event ? (this.state.eventCurrency[event.id] ?? 0) : 0;
	}

	get eventTitleIds(): ReadonlyArray<string> {
		const event = this.activeEvent;
		if (!event) return [];
		return event.shop.filter((item) => item.kind === 'title' && item.titleId).map((item) => item.titleId!);
	}

	get skillPointsTotal(): number {
		return skillPointsFor(this.state.prestige);
	}

	get skillPointsAvailable(): number {
		return availableSkillPoints(this.state.prestige, this.state.skills);
	}

	get startingFocus(): number {
		return skillRankOf(this.state.skills, 'focus');
	}

	get state(): ProgressState {
		return this.saved.people[SessionManager.userId ?? ''] ?? newProgress();
	}

	get level(): number {
		return levelProgress(this.state.xp).level;
	}

	/** Level and prestige together: what counts in a fight. */
	get strength(): number {
		const base = strengthOf(this.level, this.state.prestige) + skillRankOf(this.state.skills, 'might') * 2;
		return Math.round(base * (1 + skillRankOf(this.state.skills, 'ascend') * 0.1));
	}

	get bonus(): number {
		return prestigeBonus(this.state.prestige) + this.clanBonus + skillRankOf(this.state.skills, 'fortune') * 0.05;
	}

	setClanBonus(bonus: number): void {
		this.clanBonus = bonus;
	}

	/** Calls back with all XP as it is earned. */
	onEarned(listener: (xp: number) => void): void {
		this.earners.add(listener);
	}

	setShown(shown: boolean): void {
		this.save({...this.saved, shown});
	}

	setEffects(effects: boolean): void {
		this.save({...this.saved, effects});
	}

	setChatMode(chatMode: ChatMode): void {
		this.save({...this.saved, chatMode});
	}

	setChannelAllowed(channelId: string, allowed: boolean): void {
		const others = this.saved.allowedChannels.filter((id) => id !== channelId);
		this.save({...this.saved, allowedChannels: allowed ? [...others, channelId] : others});
	}

	setAllowPersonalNotes(allowPersonalNotes: boolean): void {
		this.save({...this.saved, allowPersonalNotes});
	}

	setEventOverride(eventOverride: RpgEventId | null): void {
		this.save({...this.saved, eventOverride});
	}

	setSeasonalTheme(seasonalTheme: boolean): void {
		this.save({...this.saved, seasonalTheme});
	}

	awardEventCurrency(amount: number): void {
		const event = this.activeEvent;
		if (!event || amount <= 0) return;
		const current = this.state.eventCurrency[event.id] ?? 0;
		this.change({eventCurrency: {...this.state.eventCurrency, [event.id]: current + Math.round(amount)}});
	}

	buyEventShopItem(itemId: string): RpgShopItem | null {
		const event = this.activeEvent;
		const item = event?.shop.find((candidate) => candidate.id === itemId);
		if (!event || !item) return null;
		if (this.eventCurrency < item.cost) return null;
		const state = this.state;
		if (item.kind === 'title') {
			if (!item.titleId || state.unlockedTitles.includes(item.titleId)) return null;
		}
		const eventCurrency = {...state.eventCurrency, [event.id]: this.eventCurrency - item.cost};
		const changes: Partial<ProgressState> = {eventCurrency};
		switch (item.kind) {
			case 'title':
				changes.unlockedTitles = [...state.unlockedTitles, item.titleId!];
				break;
			case 'energy':
				changes.energy = Math.min(MAX_ENERGY, state.energy + (item.amount ?? 0));
				break;
			case 'chest':
				changes.chests = state.chests + (item.amount ?? 1);
				break;
			case 'coins':
				changes.coins = state.coins + (item.amount ?? 0);
				break;
			case 'materials':
				changes.materials = state.materials + (item.amount ?? 0);
				break;
			case 'potions':
				if (!state.hero) return null;
				changes.hero = {
					...state.hero,
					potions: Math.min(MAX_POTIONS, state.hero.potions + (item.amount ?? 1)),
				};
				break;
		}
		this.change(changes);
		return item;
	}

	canPlayInChat(channelId: string, isPersonalNotes: boolean): boolean {
		if (!this.isShown) return false;
		if (isPersonalNotes) return this.saved.allowPersonalNotes;
		if (this.saved.chatMode === 'all') return true;
		if (this.saved.chatMode === 'menu') return false;
		return this.saved.allowedChannels.includes(channelId);
	}

	bounties(now: number): Array<Bounty & {count: number; isClaimed: boolean}> {
		const day = dayOf(now);
		const {counts, day: countedDay, bountyClaims} = this.state;
		return bountiesFor(SessionManager.userId ?? '', day).map((bounty) => ({
			...bounty,
			count: countedDay === day ? Math.min(counts[bounty.deed], bounty.goal) : 0,
			isClaimed: bountyClaims.includes(bounty.id),
		}));
	}

	claimBounty(id: string): Bounty | null {
		const now = Date.now();
		const day = dayOf(now);
		const {counts, day: countedDay, bountyClaims} = this.state;
		const bounty = bountiesFor(SessionManager.userId ?? '', day).find((candidate) => candidate.id === id);
		if (!bounty || bountyClaims.includes(id)) return null;
		if (countedDay !== day || counts[bounty.deed] < bounty.goal) return null;
		this.change({
			coins: this.state.coins + bounty.coins,
			materials: this.state.materials + bounty.materials,
			chests: this.state.chests + bounty.chests,
			bountyClaims: [...bountyClaims, id].slice(-60),
		});
		this.awardEventCurrency(2);
		if (bounty.xp > 0) this.reward(bounty.xp, null);
		this.checkAccolades();
		return bounty;
	}

	buySkill(id: SkillId): boolean {
		const {prestige, skills} = this.state;
		if (!canBuySkill(prestige, skills, id)) return false;
		this.change({skills: {...skills, [id]: skillRankOf(skills, id) + 1}});
		return true;
	}

	resetSkills(): void {
		this.change({skills: emptySkills()});
	}

	setTitle(id: string): void {
		if (
			(id !== '' && !(this.state.accolades.includes(id) || this.state.unlockedTitles.includes(id))) ||
			(id !== '' && !accoladeById(id) && !eventTitleName(id))
		) {
			return;
		}
		this.change({title: id});
	}

	challenges(now: number): Array<Challenge & {count: number; isDone: boolean}> {
		const day = dayOf(now);
		const {counts, day: countedDay} = this.state;
		return challengesFor(SessionManager.userId ?? '', day).map((challenge) => {
			const count = countedDay === day ? Math.min(counts[challenge.deed], challenge.goal) : 0;
			return {...challenge, count, isDone: count >= challenge.goal};
		});
	}

	/** A message of yours arrived. Every open window hears of it, so it is only counted if none has yet. */
	noteMessage(messageId: string): void {
		if (!this.isShown) return;
		const now = Date.now();
		if (now - this.lastPaidMessageAt < MESSAGE_COOLDOWN_MS) return;
		this.reload();
		const {state} = this;
		if (state.lastMessageId === messageId || now - state.lastMessageAt < MESSAGE_COOLDOWN_MS) return;
		this.lastPaidMessageAt = now;
		this.change({
			lastMessageId: messageId,
			lastMessageAt: now,
			energy: Math.min(MAX_ENERGY, state.energy + 1),
		});
		this.reward(MESSAGE_XP, 'messages');
	}

	noteCallMinute(): void {
		if (!this.isShown) return;
		const {energy, callMinutes} = this.state;
		const minutes = callMinutes + 1;
		this.change({callMinutes: minutes, energy: Math.min(MAX_ENERGY, energy + (minutes % 2 === 0 ? 1 : 0))});
		this.reward(CALL_MINUTE_XP, 'callMinutes');
	}

	noteDeed(deed: Deed): void {
		if (this.isShown) this.reward(0, deed);
	}

	/** XP for something done in a minigame, up to what that game gives in a day. Returns what it was worth. */
	noteGame(game: Minigame, wanted: number): number {
		if (!this.isShown) return 0;
		const xp = payableXp(game, wanted, this.gameXpToday(Date.now()));
		if (xp > 0) this.reward(xp, null, game);
		return xp;
	}

	gameXpToday(now: number): GameXp {
		return this.state.day === dayOf(now) ? this.state.gameXp : {};
	}

	/** Gives back the energy that time has earned you. */
	refillEnergy(): void {
		const {energy, energyAt} = this.state;
		const now = Date.now();
		const gained = energyAt === 0 ? 0 : Math.floor((now - energyAt) / ENERGY_MS);
		if (energy >= MAX_ENERGY || (energyAt !== 0 && gained < 1)) return;
		const next = Math.min(MAX_ENERGY, energy + gained);
		// The clock only runs while there is something to refill.
		const since = energyAt === 0 ? now : energyAt + gained * ENERGY_MS;
		this.change({energy: next, energyAt: next === MAX_ENERGY ? 0 : since});
	}

	waitFor(outing: Outing, now: number): number {
		return waitLeft(outing, this.state.readyAt[outing], now);
	}

	/** Hunting, gathering and the like. Nothing if you still have to wait. The bonus is a share: 0.2 is 20% more. */
	goOut(outing: Outing, bonus: number): Spoils | null {
		const now = Date.now();
		this.reload();
		const {hero, coins, materials, chests, readyAt, energy} = this.state;
		if (!this.isShown || !hero || this.waitFor(outing, now) > 0) return null;
		const found = goOut(outing, hero, randomSeed());
		const spoils = {
			...found,
			xp: Math.round(found.xp * (1 + bonus)),
			coins: Math.round(found.coins * (1 + bonus)),
		};
		this.change({
			coins: coins + spoils.coins,
			materials: materials + spoils.materials,
			chests: chests + spoils.chests,
			readyAt: {...readyAt, [outing]: nextReadyAt(outing, now)},
			energy: outing === 'daily' ? MAX_ENERGY : energy,
		});
		let outingEventCurrency = 8;
		if (outing === 'hunt' || outing === 'gather') outingEventCurrency = 1;
		else if (outing === 'adventure') outingEventCurrency = 4;
		this.awardEventCurrency(outingEventCurrency);
		this.reward(spoils.xp, 'outings');
		return spoils;
	}

	/** Your part of what someone you hunt with brought back. */
	claimShare(xp: number, coins: number): void {
		if (!this.isShown || !this.state.hero) return;
		this.change({coins: this.state.coins + coins});
		this.reward(xp, null);
	}

	openChest(): ChestFind | null {
		const {hero, chests, coins} = this.state;
		if (!hero || chests < 1) return null;
		const find = openChest(hero, randomSeed());
		const gear = find.slot === null ? hero.gear : {...hero.gear, [find.slot]: hero.gear[find.slot] + 1};
		this.change({
			chests: chests - 1,
			coins: coins + find.coins,
			chestsOpened: this.state.chestsOpened + 1,
			hero: {...hero, gear, potions: Math.min(MAX_POTIONS, hero.potions + find.potions)},
		});
		this.awardEventCurrency(1);
		this.checkAccolades();
		return find;
	}

	upgrade(slot: GearSlot): boolean {
		const {hero} = this.state;
		if (!hero || hero.gear[slot] >= MAX_TIER || !this.pay(upgradePrice(hero.gear[slot]))) return false;
		this.change({hero: {...hero, gear: {...hero.gear, [slot]: hero.gear[slot] + 1}}});
		return true;
	}

	buyPotion(): boolean {
		const {hero} = this.state;
		if (!hero || hero.potions >= MAX_POTIONS || !this.pay(POTION_PRICE)) return false;
		this.change({hero: {...hero, potions: hero.potions + 1}});
		return true;
	}

	private pay(price: Price): boolean {
		const {coins, materials} = this.state;
		if (!canAfford(price, {coins, materials})) return false;
		this.change({coins: coins - price.coins, materials: materials - price.materials});
		return true;
	}

	spendEnergy(amount: number): boolean {
		const {energy} = this.state;
		if (energy < amount) return false;
		this.change({energy: energy - amount});
		return true;
	}

	/** Starts over from level 1 and floor 1, but stronger. Gear, potions and clan stay. */
	goPrestige(): void {
		const {prestige, hero} = this.state;
		if (!canPrestige(this.level, prestige)) return;
		this.checkAccolades();
		this.lastFight = null;
		this.change({prestige: prestige + 1, xp: 0, fight: null, hero: hero && {...hero, floor: 1}});
		this.celebrate('prestige', prestigeName(prestige + 1, 1), 'A new beginning, and you are stronger for it');
		this.checkAccolades();
	}

	/** The prize for a fight you won or lost together. */
	claimTeamFight(key: string, xp: number, loot: 'gear' | 'potion' | null): boolean {
		if (!this.claimBoss(key, xp)) return false;
		const {hero} = this.state;
		if (hero && loot) this.change({hero: takeTeamLoot(hero, loot === 'gear')});
		if (loot) {
			this.awardEventCurrency(3);
			this.reward(0, 'teamWins');
		}
		return true;
	}

	/** The prize for reaching the weekly goal of your clan. */
	claimClanGoal(goal: string, xp: number): void {
		if (this.claimBoss(`${CLAN_REWARD}${goal}`, xp))
			this.celebrate('challenge', 'Weekly clan goal reached', `+${xp} XP for everyone`);
	}

	claimBoss(key: string, xp: number): boolean {
		const {bosses} = this.state;
		if (!this.isShown || bosses.includes(key)) return false;
		// A clan goal lasts all week, so it can't be pushed out by the fights since.
		const goals = bosses.filter((other) => other.startsWith(CLAN_REWARD)).slice(-KEPT_REWARDS);
		const fights = bosses.filter((other) => !other.startsWith(CLAN_REWARD)).slice(-KEPT_REWARDS);
		this.change({bosses: [...goals, ...fights, key]});
		this.awardEventCurrency(2);
		this.reward(xp, null);
		return true;
	}

	chooseHero(kind: HeroKind): void {
		const {hero} = this.state;
		this.lastFight = null;
		this.change({hero: hero ? {...hero, kind} : newHero(kind), fight: null});
		this.checkAccolades();
	}

	startFight(): void {
		const {hero, energy, fight} = this.state;
		if (!hero || fight || energy < 1) return;
		this.lastFight = null;
		this.change({
			energy: energy - 1,
			fight: startFight(hero, this.strength, randomSeed(), this.startingFocus, this.activeEvent?.id ?? null),
		});
	}

	/** Plays the fight you are in to its end, or a new one, making a sensible move every time. */
	autoFight(): FightResult | null {
		this.startFight();
		for (let turn = 0; turn < LONGEST_FIGHT && this.state.fight; turn++) {
			const {hero, fight} = this.state;
			if (hero && fight) this.act(bestAction(fight, hero, this.strength));
		}
		return this.state.fight ? null : this.lastFight;
	}

	act(action: Action): void {
		const {hero, fight} = this.state;
		if (!hero || !fight || !canAct(action, fight, hero)) return;
		const turn = playTurn(fight, action, hero, this.strength);
		const tired = turn.potionUsed ? {...hero, potions: hero.potions - 1} : hero;
		if (turn.outcome === 'going') {
			this.change({hero: tired, fight: turn.fight});
			return;
		}
		const won = turn.outcome === 'won';
		const loot = won ? lootFor(tired, fight) : null;
		this.lastFight = {won, floor: fight.floor, loot};
		this.change({hero: loot ? takeLoot(tired, loot) : tired, fight: null});
		if (won) this.awardEventCurrency(2 + Math.floor(fight.floor / 5) + (fight.floor % 10 === 0 ? 15 : 0));
		this.reward(loot?.xp ?? LOSS_XP, won ? 'wins' : null);
	}

	dismiss(id: number): void {
		this.celebrations = this.celebrations.filter((celebration) => celebration.id !== id);
	}

	/** Adds what a deed is worth, and the prize of every challenge it finishes. */
	private reward(xp: number, deed: Deed | null, game: Minigame | null = null): void {
		const now = Date.now();
		const day = dayOf(now);
		const before = this.state;
		const today = before.day === day ? before.counts : newProgress().counts;
		const gameXp = before.day === day ? before.gameXp : {};
		const counts = deed === null ? today : {...today, [deed]: today[deed] + 1};
		const finished = challengesFor(SessionManager.userId ?? '', day).filter(
			(challenge) => today[challenge.deed] < challenge.goal && counts[challenge.deed] >= challenge.goal,
		);
		const base = finished.reduce((sum, challenge) => sum + challenge.xp, xp);
		const earned = Math.round(base * (1 + this.bonus));
		const total = before.xp + earned;
		const lifetime = deed === null ? before.lifetime : {...before.lifetime, [deed]: before.lifetime[deed] + 1};
		this.change({
			day,
			counts,
			lifetime,
			xp: total,
			gameXp: game === null ? gameXp : {...gameXp, [game]: (gameXp[game] ?? 0) + xp},
		});
		for (const challenge of finished)
			this.celebrate('challenge', challenge.label, `Challenge done: +${challenge.xp} XP`);
		if (earned > 0) for (const listener of this.earners) listener(earned);
		const {level} = levelProgress(total);
		if (level > levelProgress(before.xp).level) this.celebrate('level', `Level ${level}`, rankOf(level));
		this.checkAccolades();
	}

	private checkAccolades(): void {
		const state = this.state;
		const already = new Set(state.accolades);
		const fresh = ACCOLADES.filter((accolade) => !already.has(accolade.id) && accolade.value(state) >= accolade.target);
		if (fresh.length === 0) return;
		this.change({
			accolades: [...state.accolades, ...fresh.map((accolade) => accolade.id)],
		});
		for (const accolade of fresh) {
			this.celebrate('accolade', `Accolade: ${accolade.name}`, accolade.hint);
		}
	}

	private celebrate(kind: Celebration['kind'], title: string, detail: string): void {
		if (!this.hasEffects) return;
		const celebration = {id: this.nextCelebrationId++, kind, title, detail};
		this.celebrations = [...this.celebrations, celebration].slice(-MOST_CELEBRATIONS);
	}

	private change(changes: Partial<ProgressState>): void {
		const {userId} = SessionManager;
		if (userId === null) return;
		this.save({...this.saved, people: {...this.saved.people, [userId]: {...this.state, ...changes}}});
	}

	private reload(): void {
		runInAction(() => {
			this.saved = readSaved();
		});
	}

	private save(saved: SavedProgress): void {
		this.saved = saved;
		try {
			AppStorage.setItem(PROGRESS_KEY, JSON.stringify(saved));
		} catch (error) {
			logger.warn('Failed to save your progress', error);
		}
	}
}

export default new Progress();
