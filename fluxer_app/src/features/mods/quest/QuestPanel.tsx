// SPDX-License-Identifier: AGPL-3.0-or-later

import {ArcadeCard} from '@app/features/mods/arcade/ArcadeCard';
import {AccoladesCard} from '@app/features/mods/quest/AccoladesCard';
import {AdventureCard, MinigamesCard, Workshop} from '@app/features/mods/quest/AdventureCard';
import {Bar} from '@app/features/mods/quest/Bar';
import {BountyBoard} from '@app/features/mods/quest/BountyBoard';
import {CallBossCard} from '@app/features/mods/quest/CallBossCard';
import Clan from '@app/features/mods/quest/Clan';
import {ClanCard} from '@app/features/mods/quest/ClanCard';
import {ENEMY_TRAITS, TRAIT_INFO} from '@app/features/mods/quest/EnemyTraits';
import {levelProgress, MAX_LEVEL, rankOf} from '@app/features/mods/quest/LevelRules';
import {PrestigeBadge} from '@app/features/mods/quest/PrestigeBadge';
import {
	canPrestige,
	isMaster,
	isOrangeLevel,
	MASTER_PRESTIGE,
	PRESTIGE_LEVEL,
	prestigeName,
} from '@app/features/mods/quest/PrestigeRules';
import Progress from '@app/features/mods/quest/Progress';
import {MAX_ENERGY} from '@app/features/mods/quest/ProgressState';
import styles from '@app/features/mods/quest/Quest.module.css';
import {HeroArt, MonsterArt} from '@app/features/mods/quest/QuestArt';
import {
	type Action,
	canAct,
	type Fight,
	gearName,
	HERO_INFO,
	HERO_KINDS,
	type Hero,
	heroStats,
	INTENT_INFO,
	MAX_FOCUS,
	monsterIn,
	monsterOn,
} from '@app/features/mods/quest/QuestRules';
import {RpgEventCard} from '@app/features/mods/quest/RpgEventCard';
import {RPG_CREDITS, RPG_TITLE} from '@app/features/mods/quest/RpgEvents';
import {shareInChat, useShareChannel} from '@app/features/mods/quest/ShareInChat';
import {SkillTree} from '@app/features/mods/quest/SkillTree';
import {TeamCard} from '@app/features/mods/quest/TeamCard';
import TeamGame from '@app/features/mods/quest/TeamGame';
import {useNow} from '@app/features/mods/quest/UseNow';
import {Button} from '@app/features/ui/button/Button';
import {type SegmentedTab, SegmentedTabs} from '@app/features/ui/segmented_tabs/SegmentedTabs';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';
import {type CSSProperties, useEffect, useState} from 'react';

const REFILL_CHECK_MS = 5000;

const LevelHeader = observer(function LevelHeader() {
	const {xp, prestige} = Progress.state;
	const {level, gained, needed} = levelProgress(xp);
	const title = [Progress.title, prestigeName(prestige, level)].filter(Boolean).join(' · ');
	const bonus = Math.round(Progress.bonus * 100);
	const isOrange = isOrangeLevel(level, prestige);
	const atMax = level >= MAX_LEVEL;
	return (
		<div className={styles.header} data-flx="mods.quest.quest-panel.level-header">
			<PrestigeBadge level={level} prestige={prestige} isBig data-flx="mods.quest.quest-panel.prestige-badge" />
			<div className={styles.levelText} data-flx="mods.quest.quest-panel.level-text">
				<div className={styles.levelNames} data-flx="mods.quest.quest-panel.level-names">
					<strong className={clsx(isOrange && styles.maxLevelText)} data-flx="mods.quest.quest-panel.rank">
						{title ? `${title}, ${rankOf(level)}` : rankOf(level)}
					</strong>
					<span className={styles.muted} data-flx="mods.quest.quest-panel.xp">
						{atMax ? `Level ${MAX_LEVEL}, the top of the tower` : `${gained} / ${needed} XP to level ${level + 1}`}
					</span>
				</div>
				<Bar
					label={`Level ${level}`}
					value={gained}
					max={needed}
					className={isOrange ? styles.maxLevelBar : undefined}
					data-flx="mods.quest.quest-panel.level-bar"
				/>
				{bonus > 0 ? (
					<span className={styles.muted} data-flx="mods.quest.quest-panel.bonus">
						{`You earn ${bonus}% more XP`}
					</span>
				) : null}
				{canPrestige(level, prestige) ? (
					<span className={styles.muted} data-flx="mods.quest.quest-panel.prestige-ready">
						Prestige is ready. Use the button below or type /prestige in a chat.
					</span>
				) : null}
			</div>
		</div>
	);
});

const PrestigeCard = observer(function PrestigeCard() {
	const {level} = Progress;
	const {prestige} = Progress.state;
	const [isAsking, setIsAsking] = useState(false);
	if (isMaster(prestige)) return null;
	const next = prestigeName(prestige + 1, 1);
	const isReady = canPrestige(level, prestige);
	let text = `Reach level ${PRESTIGE_LEVEL} to go for ${next}. ${MASTER_PRESTIGE - prestige} to go until Master Prestige, where levels go up to ${MAX_LEVEL}.`;
	if (isReady) {
		text = `You can go for ${next} now. You start again at level 1 and floor 1, but keep your gear, potions and clan. You get 10% more XP and stronger heroes for good.`;
	}
	return (
		<section className={clsx(styles.card, isReady && styles.ready)} data-flx="mods.quest.quest-panel.prestige">
			<h3 className={styles.cardTitle} data-flx="mods.quest.quest-panel.prestige-title">
				Prestige
			</h3>
			<p data-flx="mods.quest.quest-panel.prestige-text">{text}</p>
			{isReady ? (
				<div className={styles.actions} data-flx="mods.quest.quest-panel.prestige-actions">
					<Button
						variant="primary"
						small
						onClick={() => {
							if (isAsking) Progress.goPrestige();
							setIsAsking(!isAsking);
						}}
						data-flx="mods.quest.quest-panel.prestige-button.go"
					>
						{isAsking ? 'Yes, start over' : `Go for ${next}`}
					</Button>
					{isAsking ? (
						<Button
							variant="secondary"
							small
							onClick={() => setIsAsking(false)}
							data-flx="mods.quest.quest-panel.prestige-button.cancel"
						>
							Not yet
						</Button>
					) : null}
				</div>
			) : null}
		</section>
	);
});

function EnemyGuide() {
	return (
		<details className={styles.guide} data-flx="mods.quest.quest-panel.enemy-guide">
			<summary data-flx="mods.quest.quest-panel.enemy-guide.summary">Special enemies</summary>
			<ul className={styles.gear} data-flx="mods.quest.quest-panel.enemy-guide.list">
				{ENEMY_TRAITS.map((trait) => (
					<li key={trait} data-flx="mods.quest.quest-panel.enemy-guide.item">
						<strong style={{color: TRAIT_INFO[trait].color}} data-flx="mods.quest.quest-panel.enemy-guide.name">
							{TRAIT_INFO[trait].name}
						</strong>
						<span data-flx="mods.quest.quest-panel.enemy-guide.hint">{` ${TRAIT_INFO[trait].hint}`}</span>
					</li>
				))}
			</ul>
		</details>
	);
}

const Challenges = observer(function Challenges() {
	const now = useNow(30_000);
	return (
		<section className={styles.card} data-flx="mods.quest.quest-panel.challenges">
			<h3 className={styles.cardTitle} data-flx="mods.quest.quest-panel.challenges-title">
				Today's challenges
			</h3>
			{Progress.challenges(now).map(({deed, label, goal, count, isDone, xp}) => (
				<div
					key={deed}
					className={clsx(styles.challenge, isDone && styles.done)}
					data-flx="mods.quest.quest-panel.challenge"
				>
					<div className={styles.levelNames} data-flx="mods.quest.quest-panel.challenge-names">
						<span data-flx="mods.quest.quest-panel.challenge-label">{label}</span>
						<span className={styles.muted} data-flx="mods.quest.quest-panel.challenge-count">
							{isDone ? `Done, +${xp} XP` : `${count} / ${goal}`}
						</span>
					</div>
					<Bar label={label} value={count} max={goal} data-flx="mods.quest.quest-panel.challenge-bar" />
				</div>
			))}
		</section>
	);
});

function HeroPicker({current}: {current: Hero | null}) {
	return (
		<div className={styles.heroes} data-flx="mods.quest.quest-panel.hero-picker">
			{HERO_KINDS.map((kind) => (
				<button
					key={kind}
					type="button"
					className={clsx(styles.heroChoice, current?.kind === kind && styles.chosen)}
					aria-pressed={current?.kind === kind}
					onClick={() => Progress.chooseHero(kind)}
					data-flx="mods.quest.quest-panel.hero-picker.button"
				>
					<HeroArt kind={kind} className={styles.smallArt} data-flx="mods.quest.quest-panel.hero-picker.art" />
					<strong data-flx="mods.quest.quest-panel.hero-picker.name">{HERO_INFO[kind].name}</strong>
					<span className={styles.muted} data-flx="mods.quest.quest-panel.hero-picker.hint">
						{HERO_INFO[kind].hint}
					</span>
				</button>
			))}
		</div>
	);
}

function actionLabel(action: Action, hero: Hero, fight: Fight): string {
	switch (action) {
		case 'strike':
			return 'Strike';
		case 'guard':
			return 'Guard';
		case 'special':
			return `${HERO_INFO[hero.kind].special} (${fight.focus}/${MAX_FOCUS})`;
		case 'potion':
			return `Potion (${hero.potions})`;
	}
}

const Arena = observer(function Arena({hero, fight}: {hero: Hero; fight: Fight}) {
	const monster = monsterIn(fight);
	const {maxHealth} = heroStats(hero, Progress.strength);
	const actions: ReadonlyArray<Action> = ['strike', 'guard', 'special', 'potion'];
	return (
		<>
			<p className={styles.intent} data-flx="mods.quest.quest-panel.arena.intent">
				{monster.name} {INTENT_INFO[fight.intent]}.
			</p>
			<div className={styles.arena} data-flx="mods.quest.quest-panel.arena.stage">
				<div className={styles.side} data-flx="mods.quest.quest-panel.arena.hero">
					<HeroArt kind={hero.kind} className={styles.art} data-flx="mods.quest.quest-panel.arena.hero-art" />
					<Bar
						label="Your health"
						value={fight.heroHealth}
						max={maxHealth}
						className={styles.health}
						data-flx="mods.quest.quest-panel.arena.hero-health"
					/>
					<span className={styles.muted} data-flx="mods.quest.quest-panel.arena.hero-numbers">
						You: {fight.heroHealth} / {maxHealth}
					</span>
				</div>
				<div className={styles.side} data-flx="mods.quest.quest-panel.arena.monster">
					<MonsterArt
						key={fight.turn}
						look={monster.look}
						isBoss={monster.isBoss}
						glow={fight.trait === null ? undefined : TRAIT_INFO[fight.trait].color}
						className={clsx(styles.art, fight.turn > 0 && styles.shake, fight.intent === 'heavy' && styles.angry)}
						data-flx="mods.quest.quest-panel.arena.monster-art"
					/>
					<Bar
						label={`Health of ${monster.name}`}
						value={fight.monsterHealth}
						max={monster.maxHealth}
						className={styles.enemyHealth}
						data-flx="mods.quest.quest-panel.arena.monster-health"
					/>
					<span className={styles.muted} data-flx="mods.quest.quest-panel.arena.monster-numbers">
						{fight.monsterHealth} / {monster.maxHealth}
					</span>
				</div>
			</div>
			<p className={styles.log} role="status" data-flx="mods.quest.quest-panel.arena.log">
				{fight.log}
			</p>
			<div className={styles.actions} data-flx="mods.quest.quest-panel.arena.actions">
				{actions.map((action) => (
					<Button
						key={action}
						variant={action === 'strike' ? 'primary' : 'secondary'}
						small
						disabled={!canAct(action, fight, hero)}
						onClick={() => Progress.act(action)}
						data-flx="mods.quest.quest-panel.arena.button.action"
					>
						{actionLabel(action, hero, fight)}
					</Button>
				))}
				<Button
					variant="secondary"
					small
					onClick={Progress.autoFight}
					data-flx="mods.quest.quest-panel.arena.button.auto-fight"
				>
					Fight for me
				</Button>
			</div>
		</>
	);
});

function progressText(hero: Hero): string {
	const {level, state} = Progress;
	const kind = HERO_INFO[hero.kind].name.toLowerCase();
	const title = [Progress.title, prestigeName(state.prestige, level)].filter(Boolean).join(' · ');
	const rank = [title, `level ${level}`, rankOf(level)].filter(Boolean).join(', ');
	const clan = Clan.mine ? ` for [${Clan.mine.tag}] ${Clan.mine.name}` : '';
	return `⚔️ ${rank}. My ${kind} made it to floor ${hero.floor}${clan}.`;
}

const ShareButton = observer(function ShareButton({hero}: {hero: Hero}) {
	const channel = useShareChannel();
	const [sharedIn, setSharedIn] = useState<string | null>(null);
	if (!channel) return null;
	const isShared = sharedIn === `${channel.id}:${hero.floor}`;
	return (
		<Button
			variant="secondary"
			small
			disabled={isShared}
			onClick={() => {
				setSharedIn(`${channel.id}:${hero.floor}`);
				void shareInChat(channel.id, progressText(hero));
			}}
			data-flx="mods.quest.quest-panel.button.share"
		>
			{isShared ? 'Shared' : `Share in ${channel.place}`}
		</Button>
	);
});

const Camp = observer(function Camp({hero}: {hero: Hero}) {
	const {energy} = Progress.state;
	const {lastFight} = Progress;
	const [isChoosing, setIsChoosing] = useState(false);
	const next = monsterOn(hero.floor, Progress.activeEvent?.id ?? null);
	let news = `Floor ${hero.floor}: ${next.name}${next.isBoss ? ', a boss,' : ''} is waiting.`;
	if (lastFight?.won) {
		const {loot} = lastFight;
		const found = loot?.slot ? `a ${gearName(loot.slot, loot.tier).toLowerCase()}` : 'a potion';
		news = `You won, found ${found} and earned ${loot?.xp ?? 0} XP. Next, floor ${hero.floor}: ${next.name}.`;
	} else if (lastFight) {
		news = `${next.name} beat you this time. Guard when it winds up a heavy blow, or level up and come back.`;
	}
	return (
		<>
			<div className={styles.camp} data-flx="mods.quest.quest-panel.camp">
				<HeroArt kind={hero.kind} className={styles.art} data-flx="mods.quest.quest-panel.camp.art" />
				<p className={styles.log} role="status" data-flx="mods.quest.quest-panel.camp.news">
					{news}
				</p>
			</div>
			<div className={styles.actions} data-flx="mods.quest.quest-panel.camp.actions">
				<Button
					variant="primary"
					small
					disabled={energy < 1}
					onClick={Progress.startFight}
					data-flx="mods.quest.quest-panel.camp.button.fight"
				>
					Fight
				</Button>
				<Button
					variant="secondary"
					small
					disabled={energy < 1}
					onClick={Progress.autoFight}
					data-flx="mods.quest.quest-panel.camp.button.auto-fight"
				>
					Fight for me
				</Button>
				<Button
					variant="secondary"
					small
					aria-expanded={isChoosing}
					onClick={() => setIsChoosing(!isChoosing)}
					data-flx="mods.quest.quest-panel.camp.button.change-hero"
				>
					{isChoosing ? 'Keep this hero' : 'Change hero'}
				</Button>
				<ShareButton hero={hero} data-flx="mods.quest.quest-panel.camp.share-button" />
			</div>
			<p className={styles.muted} data-flx="mods.quest.quest-panel.camp.energy">
				Energy: {energy} / {MAX_ENERGY}. A fight uses 1. It comes back every 3 minutes, and faster when you chat or
				call.
			</p>
			{isChoosing ? <HeroPicker current={hero} data-flx="mods.quest.quest-panel.camp.hero-picker" /> : null}
		</>
	);
});

const Quest = observer(function Quest() {
	const {hero, fight} = Progress.state;
	return (
		<section className={styles.card} data-flx="mods.quest.quest-panel.quest">
			<h3 className={styles.cardTitle} data-flx="mods.quest.quest-panel.quest-title">
				{fight ? `The tower, floor ${fight.floor}` : 'The tower'}
			</h3>
			{hero === null ? (
				<>
					<p data-flx="mods.quest.quest-panel.quest-intro">
						Pick a hero to start playing. You can change your mind later.
					</p>
					<HeroPicker current={null} data-flx="mods.quest.quest-panel.quest-hero-picker" />
				</>
			) : null}
			{hero && fight ? <Arena hero={hero} fight={fight} data-flx="mods.quest.quest-panel.quest-arena" /> : null}
			{hero && !fight ? <Camp hero={hero} data-flx="mods.quest.quest-panel.quest-camp" /> : null}
			{hero ? <EnemyGuide data-flx="mods.quest.quest-panel.quest-enemy-guide" /> : null}
		</section>
	);
});

type QuestTab = 'solo' | 'team' | 'clan' | 'games';
const TABS: Array<SegmentedTab<QuestTab>> = [
	{id: 'solo', label: 'Solo'},
	{id: 'team', label: 'Team'},
	{id: 'clan', label: 'Clan'},
	{id: 'games', label: 'Games'},
];

export const QuestPanel = observer(function QuestPanel() {
	const [tab, setTab] = useState<QuestTab>(TeamGame.run ? 'team' : 'solo');
	const {hero} = Progress.state;
	useEffect(() => {
		Progress.refillEnergy();
		const timer = setInterval(Progress.refillEnergy, REFILL_CHECK_MS);
		return () => clearInterval(timer);
	}, []);
	const event = Progress.seasonalTheme ? Progress.activeEvent : null;
	const panelStyle = event
		? ({'--rpg-event-accent': event.theme.accent, '--rpg-event-soft': event.theme.soft} as CSSProperties)
		: undefined;
	return (
		<div
			className={styles.panel}
			style={panelStyle}
			data-rpg-theme={event?.id ?? 'none'}
			data-flx="mods.quest.quest-panel.panel"
		>
			<LevelHeader data-flx="mods.quest.quest-panel.header" />
			<SegmentedTabs
				tabs={TABS}
				selectedTab={tab}
				onTabChange={setTab}
				ariaLabel="Ways to play"
				data-flx="mods.quest.quest-panel.tabs"
			/>
			{tab === 'solo' ? (
				<>
					<RpgEventCard data-flx="mods.quest.quest-panel.event-card" />
					{hero ? <AdventureCard data-flx="mods.quest.quest-panel.adventure-card" /> : null}
					<Quest data-flx="mods.quest.quest-panel.quest-card" />
					{hero ? <Workshop hero={hero} data-flx="mods.quest.quest-panel.workshop" /> : null}
					<Challenges data-flx="mods.quest.quest-panel.challenges-card" />
					<BountyBoard data-flx="mods.quest.quest-panel.bounty-board" />
					<PrestigeCard data-flx="mods.quest.quest-panel.prestige-card" />
					<SkillTree data-flx="mods.quest.quest-panel.skill-tree" />
					<AccoladesCard data-flx="mods.quest.quest-panel.accolades-card" />
				</>
			) : null}
			{tab === 'team' ? (
				<>
					<TeamCard data-flx="mods.quest.quest-panel.team-card" />
					<CallBossCard data-flx="mods.quest.quest-panel.call-boss-card" />
				</>
			) : null}
			{tab === 'clan' ? <ClanCard data-flx="mods.quest.quest-panel.clan-card" /> : null}
			{tab === 'games' ? (
				<>
					<ArcadeCard data-flx="mods.quest.quest-panel.arcade-card" />
					<MinigamesCard data-flx="mods.quest.quest-panel.minigames-card" />
				</>
			) : null}
			<p className={styles.muted} data-flx="mods.quest.quest-panel.credits">
				{RPG_TITLE} — {RPG_CREDITS}.
			</p>
			<p className={styles.muted} data-flx="mods.quest.quest-panel.note">
				You earn XP for messages (at most one every 20 seconds counts), minutes in a call with someone, outings, fights,
				bounties, minigames, challenges and accolades. Type `/start` for the overview, `/tutorial` to replay the guide,
				or `/changelog` for RPG updates. Progress is kept on this device.
			</p>
		</div>
	);
});
