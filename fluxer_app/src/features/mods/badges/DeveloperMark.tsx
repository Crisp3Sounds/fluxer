// SPDX-License-Identifier: AGPL-3.0-or-later

import {funBadgeImage} from '@app/features/mods/badges/BadgeArt';
import styles from '@app/features/mods/badges/DeveloperMark.module.css';
import {isDeveloper} from '@app/features/mods/badges/Developers';
import {Tooltip} from '@app/features/ui/tooltip/Tooltip';

/** The small Developer badge next to a name. */
export function DeveloperMark({userId}: {userId: string}) {
	if (!isDeveloper(userId)) return null;
	return (
		<Tooltip text="Developer" data-flx="mods.badges.developer-mark.tooltip">
			<img
				src={funBadgeImage('developer')}
				alt="Developer"
				className={styles.mark}
				draggable={false}
				data-flx="mods.badges.developer-mark.mark"
			/>
		</Tooltip>
	);
}
