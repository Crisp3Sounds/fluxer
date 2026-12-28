// SPDX-License-Identifier: AGPL-3.0-or-later

import {
	canAfford,
	formatWait,
	OUTING_INFO,
	OUTINGS,
	type Outing,
	POTION_PRICE,
	upgradePrice,
} from '@app/features/mods/quest/AdventureRules';
import {Bar} from '@app/features/mods/quest/Bar';
import {priceText, rewardText} from '@app/features/mods/quest/ChatGame';
import HuntTogether from '@app/features/mods/quest/HuntTogether';
import {MINIGAME_IDS, MINIGAMES} from '@app/features/mods/quest/MinigameXp';
import Progress from '@app/features/mods/quest/Progress';
import styles from '@app/features/mods/quest/Quest.module.css';
import {GEAR_SLOTS, gearEffect, gearName, type Hero, MAX_POTIONS} from '@app/features/mods/quest/QuestRules';
import {useNow} from '@app/features/mods/quest/UseNow';
import {Button} from '@app/features/ui/button/Button';
import {observer} from 'mobx-react-lite';
import {useState} from 'react';

const OutingButton = observer(function OutingButton({
	outing,
	now,
	onGo,
}: {
	outing: Outing;
	now: number;
	onGo: (outing: Outing) => void;
}) {
	const {name, hint} = OUTING_INFO[outing];
	const wait = Progress.waitFor(outing, now);
	return (
		<div className={styles.mode} data-flx="mods.quest.adventure-card.outing">
			<strong data-flx="mods.quest.adventure-card.outing-name">{name}</strong>
			<span className={styles.muted} data-flx="mods.quest.adventure-card.outing-hint">
				{hint}
			</span>
			<Button
				variant="primary"
				small
				disabled={wait > 0}
				aria-label={wait > 0 ? `${name}, ready in ${formatWait(wait)}` : name}
				onClick={() => onGo(outing)}
				data-flx="mods.quest.adventure-card.button.go"
			>
				{wait > 0 ? formatWait(wait) : 'Go'}
			</Button>
		</div>
	);
});

const HuntingNote = observer(function HuntingNote() {
	const {bonus, partnerNames, news} = HuntTogether;
	const text =
		bonus > 0
			? `Hunting with ${partnerNames.join(', ')}. You all get ${Math.round(bonus * 100)}% more XP and coins, and a share of each other's trips.`
			: 'Go out while others in your call do the same, and you all earn more and share what you bring back.';
	return (
		<p className={styles.muted} data-flx="mods.quest.adventure-card.hunting-note">
			{news ? `${news} ${text}` : text}
		</p>
	);
});

/** Quick things to do on your own, each with a short wait before you can do it again. */
export const AdventureCard = observer(function AdventureCard() {
	const now = useNow(1000);
	const [story, setStory] = useState('');
	const {coins, materials, chests} = Progress.state;
	const go = (outing: Outing): void => {
		const spoils = HuntTogether.goOut(outing);
		if (spoils) setStory(`${spoils.story} ${rewardText(spoils)}`);
	};
	const open = (): void => {
		const find = Progress.openChest();
		if (!find) return;
		const gear = find.slot ? ` and a better ${find.slot}` : '';
		setStory(`You open a chest and find ${find.coins} coins${gear}${find.potions > 0 ? ' and potions' : ''}.`);
	};
	return (
		<section className={styles.card} data-flx="mods.quest.adventure-card.card">
			<div className={styles.levelNames} data-flx="mods.quest.adventure-card.heading">
				<h3 className={styles.cardTitle} data-flx="mods.quest.adventure-card.title">
					Out and about
				</h3>
				<span className={styles.muted} data-flx="mods.quest.adventure-card.purse">
					{`${coins} coins, ${materials} materials`}
				</span>
			</div>
			<div className={styles.outings} data-flx="mods.quest.adventure-card.outings">
				{OUTINGS.map((outing) => (
					<OutingButton
						key={outing}
						outing={outing}
						now={now}
						onGo={go}
						data-flx="mods.quest.adventure-card.outing-button"
					/>
				))}
			</div>
			{story ? (
				<p className={styles.story} role="status" data-flx="mods.quest.adventure-card.story">
					{story}
				</p>
			) : null}
			{chests > 0 ? (
				<div className={styles.actions} data-flx="mods.quest.adventure-card.chests">
					<Button variant="secondary" small onClick={open} data-flx="mods.quest.adventure-card.button.chest">
						{chests === 1 ? 'Open your chest' : `Open a chest (${chests})`}
					</Button>
				</div>
			) : null}
			<HuntingNote data-flx="mods.quest.adventure-card.hunting" />
			<p className={styles.muted} data-flx="mods.quest.adventure-card.chat-note">
				You can play all of this from any chat too. Type /hunt or /rpg there. Only you see the answers.
			</p>
		</section>
	);
});

export const Workshop = observer(function Workshop({hero}: {hero: Hero}) {
	const purse = Progress.state;
	return (
		<section className={styles.card} data-flx="mods.quest.adventure-card.workshop">
			<h3 className={styles.cardTitle} data-flx="mods.quest.adventure-card.workshop-title">
				Gear
			</h3>
			{GEAR_SLOTS.map((slot) => {
				const price = upgradePrice(hero.gear[slot]);
				return (
					<div key={slot} className={styles.gearRow} data-flx="mods.quest.adventure-card.gear-row">
						<span className={styles.levelText} data-flx="mods.quest.adventure-card.gear-text">
							<strong data-flx="mods.quest.adventure-card.gear-name">{gearName(slot, hero.gear[slot])}</strong>
							<span className={styles.muted} data-flx="mods.quest.adventure-card.gear-price">
								{`${gearEffect(slot)}. The next one costs ${priceText(price)}.`}
							</span>
						</span>
						<Button
							variant="secondary"
							small
							disabled={!canAfford(price, purse)}
							aria-label={`Upgrade your ${slot}`}
							onClick={() => Progress.upgrade(slot)}
							data-flx="mods.quest.adventure-card.button.upgrade"
						>
							Upgrade
						</Button>
					</div>
				);
			})}
			<div className={styles.gearRow} data-flx="mods.quest.adventure-card.potion-row">
				<span className={styles.levelText} data-flx="mods.quest.adventure-card.potion-text">
					<strong data-flx="mods.quest.adventure-card.potion-count">{`Potions: ${hero.potions} of ${MAX_POTIONS}`}</strong>
					<span className={styles.muted} data-flx="mods.quest.adventure-card.potion-price">
						{`Heals half your health in a fight. Costs ${priceText(POTION_PRICE)}.`}
					</span>
				</span>
				<Button
					variant="secondary"
					small
					disabled={hero.potions >= MAX_POTIONS || !canAfford(POTION_PRICE, purse)}
					aria-label="Buy a potion"
					onClick={Progress.buyPotion}
					data-flx="mods.quest.adventure-card.button.potion"
				>
					Buy
				</Button>
			</div>
		</section>
	);
});

/** What every minigame has added to your level today. */
export const MinigamesCard = observer(function MinigamesCard() {
	const earned = Progress.gameXpToday(useNow(30_000));
	return (
		<section className={styles.card} data-flx="mods.quest.adventure-card.minigames">
			<h3 className={styles.cardTitle} data-flx="mods.quest.adventure-card.minigames-title">
				Bonus XP from minigames today
			</h3>
			{MINIGAME_IDS.map((game) => {
				const {name, hint, dailyXp} = MINIGAMES[game];
				const xp = earned[game] ?? 0;
				return (
					<div key={game} className={styles.challenge} data-flx="mods.quest.adventure-card.minigame">
						<div className={styles.levelNames} data-flx="mods.quest.adventure-card.minigame-names">
							<span data-flx="mods.quest.adventure-card.minigame-name">{name}</span>
							<span className={styles.muted} data-flx="mods.quest.adventure-card.minigame-xp">
								{xp >= dailyXp ? `All ${dailyXp} XP earned` : `${xp} / ${dailyXp} XP`}
							</span>
						</div>
						<Bar label={name} value={xp} max={dailyXp} data-flx="mods.quest.adventure-card.minigame-bar" />
						<span className={styles.muted} data-flx="mods.quest.adventure-card.minigame-hint">
							{`${hint}.`}
						</span>
					</div>
				);
			})}
		</section>
	);
});
