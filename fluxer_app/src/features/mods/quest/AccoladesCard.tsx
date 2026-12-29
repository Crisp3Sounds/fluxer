// SPDX-License-Identifier: AGPL-3.0-or-later

import {ACCOLADES, accoladeProgress} from '@app/features/mods/quest/Accolades';
import {Bar} from '@app/features/mods/quest/Bar';
import Progress from '@app/features/mods/quest/Progress';
import styles from '@app/features/mods/quest/Quest.module.css';
import {eventTitleName} from '@app/features/mods/quest/RpgEvents';
import {Button} from '@app/features/ui/button/Button';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';

export const AccoladesCard = observer(function AccoladesCard() {
	const state = Progress.state;
	const unlocked = new Set(state.accolades);
	const holidayTitles = state.unlockedTitles
		.map((id) => ({id, name: eventTitleName(id)}))
		.filter((entry): entry is {id: string; name: string} => entry.name !== null);
	return (
		<section className={styles.card} data-flx="mods.quest.accolades.card">
			<div className={styles.levelNames} data-flx="mods.quest.accolades.heading">
				<h3 className={styles.cardTitle} data-flx="mods.quest.accolades.title">
					Accolades
				</h3>
				<span className={styles.muted} data-flx="mods.quest.accolades.count">
					{unlocked.size} of {ACCOLADES.length} earned
				</span>
			</div>
			<p className={styles.muted} data-flx="mods.quest.accolades.note">
				Small milestones from your adventures. Pick one as your title to show it next to your level.
			</p>
			<div className={styles.accolades} data-flx="mods.quest.accolades.list">
				{ACCOLADES.map((accolade) => {
					const isUnlocked = unlocked.has(accolade.id);
					const {value, target} = accoladeProgress(accolade, state);
					const isTitle = state.title === accolade.id;
					return (
						<div
							key={accolade.id}
							className={clsx(styles.accolade, isUnlocked && styles.accoladeUnlocked)}
							data-flx="mods.quest.accolades.accolade"
						>
							<div className={styles.levelNames} data-flx="mods.quest.accolades.accolade-names">
								<strong data-flx="mods.quest.accolades.accolade-name">{accolade.name}</strong>
								<span className={styles.muted} data-flx="mods.quest.accolades.accolade-count">
									{isUnlocked ? 'Earned' : `${value} / ${target}`}
								</span>
							</div>
							<span className={styles.muted} data-flx="mods.quest.accolades.accolade-hint">
								{accolade.hint}
							</span>
							{!isUnlocked ? (
								<Bar label={accolade.name} value={value} max={target} data-flx="mods.quest.accolades.accolade-bar" />
							) : null}
							{isUnlocked ? (
								<div className={styles.actions} data-flx="mods.quest.accolades.accolade-actions">
									<Button
										variant={isTitle ? 'primary' : 'secondary'}
										small
										onClick={() => Progress.setTitle(isTitle ? '' : accolade.id)}
										data-flx="mods.quest.accolades.button.title"
									>
										{isTitle ? 'Using as title' : 'Use as title'}
									</Button>
								</div>
							) : null}
						</div>
					);
				})}
			</div>
			{holidayTitles.length > 0 ? (
				<div className={styles.holidayTitles} data-flx="mods.quest.accolades.holiday-titles">
					<strong data-flx="mods.quest.accolades.holiday-titles-title">Holiday titles</strong>
					<div className={styles.actions} data-flx="mods.quest.accolades.holiday-titles-actions">
						{holidayTitles.map(({id, name}) => {
							const isTitle = state.title === id;
							return (
								<Button
									key={id}
									variant={isTitle ? 'primary' : 'secondary'}
									small
									onClick={() => Progress.setTitle(isTitle ? '' : id)}
									data-flx="mods.quest.accolades.button.holiday-title"
								>
									{isTitle ? `Using ${name}` : name}
								</Button>
							);
						})}
					</div>
				</div>
			) : null}
		</section>
	);
});
