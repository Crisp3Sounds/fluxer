// SPDX-License-Identifier: AGPL-3.0-or-later

import {isMaster, isOrangeLevel} from '@app/features/mods/quest/PrestigeRules';
import styles from '@app/features/mods/quest/Quest.module.css';
import {remFromPx} from '@app/features/theme/layout/RemFromPx';
import {CrownIcon, StarIcon} from '@phosphor-icons/react';
import {clsx} from 'clsx';
import type React from 'react';

const TIER_COLORS = [
	'',
	'#b87f4f',
	'#b87f4f',
	'#a9b6c4',
	'#a9b6c4',
	'#e0b13c',
	'#e0b13c',
	'#4fc3b5',
	'#4fc3b5',
	'#b07cf0',
	'#b07cf0',
];

/** Your level, in a ring that shows how often you started over. */
export function PrestigeBadge({level, prestige, isBig = false}: {level: number; prestige: number; isBig?: boolean}) {
	let icon: React.ReactNode = null;
	if (isMaster(prestige)) {
		icon = (
			<CrownIcon
				weight="fill"
				size={remFromPx(isBig ? 16 : 10)}
				className={styles.badgeIcon}
				data-flx="mods.quest.prestige-badge.master-icon"
			/>
		);
	} else if (prestige > 0) {
		icon = (
			<StarIcon
				weight="fill"
				size={remFromPx(isBig ? 16 : 10)}
				className={styles.badgeIcon}
				data-flx="mods.quest.prestige-badge.star-icon"
			/>
		);
	}
	return (
		<span
			className={clsx(
				styles.levelBadge,
				isBig && styles.bigBadge,
				isMaster(prestige) && styles.master,
				isOrangeLevel(level, prestige) && styles.maxLevelBadge,
			)}
			style={prestige > 0 && !isMaster(prestige) ? {boxShadow: `0 0 0 0.1875rem ${TIER_COLORS[prestige]}`} : undefined}
			data-flx="mods.quest.prestige-badge.badge"
		>
			<span data-flx="mods.quest.prestige-badge.level">{level}</span>
			{icon}
		</span>
	);
}
