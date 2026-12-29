// SPDX-License-Identifier: AGPL-3.0-or-later

import {Bar} from '@app/features/mods/quest/Bar';
import {levelProgress, rankOf} from '@app/features/mods/quest/LevelRules';
import {PrestigeBadge} from '@app/features/mods/quest/PrestigeBadge';
import {canPrestige, isOrangeLevel, prestigeName} from '@app/features/mods/quest/PrestigeRules';
import Progress, {type Celebration} from '@app/features/mods/quest/Progress';
import styles from '@app/features/mods/quest/Quest.module.css';
import {openQuest} from '@app/features/mods/quest/QuestButton';
import {FocusRingWrapper} from '@app/features/ui/components/FocusRingWrapper';
import {usePrefersReducedMotion} from '@app/features/ui/hooks/usePrefersReducedMotion';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';
import {useEffect} from 'react';

const CELEBRATION_MS = 4500;
const SPARKS = Array.from({length: 18}, (_, index) => index);
const SPARK_COLORS = ['#f2c14e', '#7ed9a7', '#8ab6ff', '#f08bb4'];

/** The thin line under your name that fills up on the way to the next level. */
export const LevelLine = observer(function LevelLine() {
	if (!Progress.isShown) return null;
	const {level, gained, needed} = levelProgress(Progress.state.xp);
	const isOrange = isOrangeLevel(level, Progress.state.prestige);
	return (
		<Bar
			label={`Level ${level}`}
			value={gained}
			max={needed}
			className={clsx(styles.levelLine, isOrange && styles.maxLevelBar)}
			data-flx="mods.quest.level-views.level-line"
		/>
	);
});

/** Your level in the menu above your name. Opens the quest. */
export const LevelRow = observer(function LevelRow({onOpen}: {onOpen?: () => void}) {
	if (!Progress.isShown) return null;
	const {level, gained, needed} = levelProgress(Progress.state.xp);
	const {prestige} = Progress.state;
	const isOrange = isOrangeLevel(level, prestige);
	const title = [Progress.title, prestigeName(prestige, level)].filter(Boolean).join(' · ');
	const open = () => {
		onOpen?.();
		openQuest();
	};
	return (
		<FocusRingWrapper focusRingOffset={-2} data-flx="mods.quest.level-views.level-row.focus-ring">
			<button
				type="button"
				className={clsx(styles.levelRow, isOrange && styles.levelRowMax)}
				onClick={open}
				data-flx="mods.quest.level-views.level-row.button"
			>
				<PrestigeBadge
					level={level}
					prestige={Progress.state.prestige}
					data-flx="mods.quest.level-views.level-row.badge"
				/>
				<span className={styles.levelText} data-flx="mods.quest.level-views.level-row.text">
					<span className={styles.levelNames} data-flx="mods.quest.level-views.level-row.names">
						<span className={clsx(isOrange && styles.maxLevelText)} data-flx="mods.quest.level-views.level-row.rank">
							{title || rankOf(level)}
							{canPrestige(level, prestige) ? ' · Prestige ready' : ''}
						</span>
						<span className={styles.muted} data-flx="mods.quest.level-views.level-row.xp">
							{gained} / {needed} XP
						</span>
					</span>
					<Bar
						label={`Level ${level}`}
						value={gained}
						max={needed}
						className={isOrange ? styles.maxLevelBar : undefined}
						data-flx="mods.quest.level-views.level-row.level-bar"
					/>
				</span>
			</button>
		</FocusRingWrapper>
	);
});

function CelebrationCard({celebration, isCalm}: {celebration: Celebration; isCalm: boolean}) {
	const {id, kind, title, detail} = celebration;
	useEffect(() => {
		const timer = setTimeout(() => Progress.dismiss(id), CELEBRATION_MS);
		return () => clearTimeout(timer);
	}, [id]);
	const isBig = kind === 'level' || kind === 'prestige';
	return (
		<div
			className={clsx(styles.celebration, isBig && styles.levelUp, isCalm && styles.calm)}
			data-flx="mods.quest.level-views.celebration-card.card"
		>
			{isBig && !isCalm
				? SPARKS.map((spark) => (
						<span
							key={spark}
							className={styles.spark}
							style={{
								rotate: `${(360 / SPARKS.length) * spark}deg`,
								backgroundColor: SPARK_COLORS[spark % SPARK_COLORS.length],
							}}
							aria-hidden="true"
							data-flx="mods.quest.level-views.celebration-card.spark"
						/>
					))
				: null}
			<strong className={styles.celebrationTitle} data-flx="mods.quest.level-views.celebration-card.title">
				{title}
			</strong>
			<span data-flx="mods.quest.level-views.celebration-card.detail">{detail}</span>
		</div>
	);
}

/** Shows level-ups and finished challenges one at a time, without getting in the way of clicks. */
export const Celebrations = observer(function Celebrations() {
	const isCalm = usePrefersReducedMotion();
	const [celebration] = Progress.celebrations;
	return (
		<div className={styles.celebrations} role="status" data-flx="mods.quest.level-views.celebrations.layer">
			{celebration ? (
				<CelebrationCard
					key={celebration.id}
					celebration={celebration}
					isCalm={isCalm}
					data-flx="mods.quest.level-views.celebrations.card"
				/>
			) : null}
		</div>
	);
});
