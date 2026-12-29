// SPDX-License-Identifier: AGPL-3.0-or-later

import {type FunBadgeId, funBadgeImage} from '@app/features/mods/badges/BadgeArt';
import {accountBadges, yearsSince} from '@app/features/mods/badges/BadgeRules';
import {isDeveloper} from '@app/features/mods/badges/Developers';
import {isMaster} from '@app/features/mods/quest/PrestigeRules';
import Progress from '@app/features/mods/quest/Progress';
import Mods from '@app/features/mods/state/Mods';
import SessionManager from '@app/features/platform/state/AuthSession';
import Relationships from '@app/features/relationship/state/Relationships';
import Users from '@app/features/user/state/Users';
import {RelationshipTypes} from '@fluxer/constants/src/UserConstants';
import type {ProfileBadgeResponse} from '@fluxer/schema/src/domains/user/ProfileBadgeSchemas';

function describe(id: FunBadgeId, joined: Date, now: Date): {title: string; line: string} {
	switch (id) {
		case 'developer':
			return {title: 'Developer', line: 'Makes this version of Fluxer.'};
		case 'cakeDay': {
			const years = yearsSince(joined, now);
			return {title: 'Cake Day', line: `${years === 1 ? '1 year' : `${years} years`} on Fluxer today.`};
		}
		case 'oldSoul':
			return {
				title: 'Old Soul',
				line: `Here since ${joined.toLocaleDateString(undefined, {month: 'long', year: 'numeric', timeZone: 'UTC'})}.`,
			};
		case 'newFace':
			return {title: 'New Face', line: 'Joined in the last 30 days. Say hi!'};
		case 'fullMoon':
			return {title: 'Moonstruck', line: 'Joined under a full moon.'};
		case 'pumpkinHeart':
			return {title: 'Pumpkin Heart', line: 'Joined in October.'};
		case 'snowborn':
			return {title: 'Snowborn', line: 'Joined in December.'};
		case 'luckySeven':
			return {title: 'Lucky Seven', line: 'Joined at a second that ends in 7.'};
		case 'playerTwo':
			return {title: 'Player Two', line: 'The two of you are friends.'};
		case 'rpgAdventurer': {
			const {level, prestige} = Progress;
			const title = Progress.title ? `${Progress.title}, ` : '';
			return {
				title: 'FluxRPG',
				line: `${title}level ${level}${prestige > 0 ? `, Prestige ${prestige}` : ''}.`,
			};
		}
		case 'rpgMaster': {
			const {level} = Progress;
			return {title: 'Master Prestige', line: `Master Prestige, level ${level}, in FluxRPG.`};
		}
	}
}

/** The badges this build adds to someone's profile. They are worked out here, so only people on this build see them. */
export function funBadgesOf(userId: string | undefined): Array<ProfileBadgeResponse> {
	const user = userId ? Users.getUser(userId) : undefined;
	if (!user || user.bot || user.system) return [];
	const now = new Date();
	const joined = user.createdAt;
	const ids: Array<FunBadgeId> = isDeveloper(user.id) ? ['developer'] : [];
	if (Mods.settings.funBadges) {
		ids.push(...accountBadges(joined, now));
		if (Relationships.getRelationship(user.id)?.type === RelationshipTypes.FRIEND) ids.push('playerTwo');
		if (userId === SessionManager.userId && Progress.isShown && Progress.state.hero) {
			const {level, prestige} = Progress;
			if (isMaster(prestige)) ids.push('rpgMaster');
			else if (prestige > 0 || level >= 25) ids.push('rpgAdventurer');
		}
	}
	return ids.map((id) => {
		const {title, line} = describe(id, joined, now);
		return {
			key: `mods:${id}`,
			kind: 'custom',
			label: `${title}: ${line}`,
			asset: null,
			asset_url: funBadgeImage(id),
			aspect_ratio: null,
			caption: null,
			href: null,
			details: {title, lines: [line]},
		};
	});
}
