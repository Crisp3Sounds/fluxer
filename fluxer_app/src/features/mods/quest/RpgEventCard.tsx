// SPDX-License-Identifier: AGPL-3.0-or-later

import Progress from '@app/features/mods/quest/Progress';
import styles from '@app/features/mods/quest/Quest.module.css';
import {Button} from '@app/features/ui/button/Button';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';
import type React from 'react';

export const RpgEventCard = observer(function RpgEventCard() {
	const event = Progress.activeEvent;
	if (!event) return null;
	const {state} = Progress;
	const currency = Progress.eventCurrency;
	const style = {
		'--rpg-event-accent': event.theme.accent,
		'--rpg-event-soft': event.theme.soft,
	} as React.CSSProperties;
	return (
		<section className={clsx(styles.card, styles.eventCard)} style={style} data-flx="mods.quest.rpg-event-card.card">
			<div className={styles.levelNames} data-flx="mods.quest.rpg-event-card.heading">
				<h3 className={styles.cardTitle} data-flx="mods.quest.rpg-event-card.title">
					{event.currency.icon} {event.name}
				</h3>
				<span className={styles.muted} data-flx="mods.quest.rpg-event-card.currency">
					{currency} {event.currency.name}
				</span>
			</div>
			<p data-flx="mods.quest.rpg-event-card.tagline">{event.tagline}</p>
			<p className={styles.muted} data-flx="mods.quest.rpg-event-card.dates">
				{event.dates}. Earn {event.currency.name.toLowerCase()} from outings, chests, tower fights, bounties and team
				fights.
			</p>
			<div className={styles.eventInfo} data-flx="mods.quest.rpg-event-card.info">
				<div className={styles.eventInfoItem} data-flx="mods.quest.rpg-event-card.battle-event">
					<strong data-flx="mods.quest.rpg-event-card.battle-event-name">{event.battleEvent.name}</strong>
					<span className={styles.muted} data-flx="mods.quest.rpg-event-card.battle-event-hint">
						{event.battleEvent.hint}
					</span>
				</div>
				<div className={styles.eventInfoItem} data-flx="mods.quest.rpg-event-card.boss">
					<strong data-flx="mods.quest.rpg-event-card.boss-name">Event boss: {event.boss.name}</strong>
					<span className={styles.muted} data-flx="mods.quest.rpg-event-card.boss-hint">
						{event.boss.hint}
					</span>
				</div>
			</div>
			<div className={styles.eventShop} data-flx="mods.quest.rpg-event-card.shop">
				<div className={styles.levelNames} data-flx="mods.quest.rpg-event-card.shop-heading">
					<strong data-flx="mods.quest.rpg-event-card.shopkeeper">{event.shopkeeper.name}</strong>
					<span className={styles.muted} data-flx="mods.quest.rpg-event-card.shopkeeper-line">
						Shopkeeper
					</span>
				</div>
				<p className={styles.muted} data-flx="mods.quest.rpg-event-card.shop-greeting">
					“{event.shopkeeper.greeting}”
				</p>
				<div className={styles.eventItems} data-flx="mods.quest.rpg-event-card.shop-items">
					{event.shop.map((item) => {
						const owned = item.kind === 'title' && item.titleId ? state.unlockedTitles.includes(item.titleId) : false;
						const isUsingTitle = owned && item.titleId === state.title;
						const canAfford = currency >= item.cost;
						return (
							<div key={item.id} className={styles.eventItem} data-flx="mods.quest.rpg-event-card.shop-item">
								<span className={styles.eventItemText} data-flx="mods.quest.rpg-event-card.shop-item-text">
									<strong data-flx="mods.quest.rpg-event-card.shop-item-name">
										{item.icon} {item.name}
									</strong>
									<span className={styles.muted} data-flx="mods.quest.rpg-event-card.shop-item-hint">
										{item.hint}
									</span>
								</span>
								{owned && item.titleId ? (
									<Button
										variant={isUsingTitle ? 'primary' : 'secondary'}
										small
										onClick={() => Progress.setTitle(isUsingTitle ? '' : item.titleId!)}
										data-flx="mods.quest.rpg-event-card.button.title"
									>
										{isUsingTitle ? 'Using as title' : 'Use title'}
									</Button>
								) : (
									<Button
										variant={canAfford ? 'primary' : 'secondary'}
										small
										disabled={!canAfford}
										aria-label={`Buy ${item.name} for ${item.cost} ${event.currency.name}`}
										onClick={() => Progress.buyEventShopItem(item.id)}
										data-flx="mods.quest.rpg-event-card.button.buy"
									>
										{item.cost} {event.currency.icon}
									</Button>
								)}
							</div>
						);
					})}
				</div>
			</div>
		</section>
	);
});
