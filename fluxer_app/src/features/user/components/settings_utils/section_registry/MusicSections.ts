// SPDX-License-Identifier: AGPL-3.0-or-later

import {plainLabel} from '@app/features/mods/ModLabels';
import type {SectionDefinition} from '@app/features/user/components/settings_utils/section_registry/SectionRegistryTypes';

export const musicSections = [
	{
		id: 'music-playback',
		tabType: 'music',
		label: plainLabel('Playback'),
		keywords: ['music', 'ambient', 'soundtrack', 'background music', 'songs', 'volume'],
		isAdvanced: false,
	},
	{
		id: 'music-providers',
		tabType: 'music',
		label: plainLabel('Providers'),
		keywords: [
			'music server',
			'opensubsonic',
			'subsonic',
			'codetta',
			'navidrome',
			'spotify',
			'deezer',
			'last.fm',
			'listenbrainz',
		],
		isAdvanced: false,
	},
	{
		id: 'music-sharing',
		tabType: 'music',
		label: plainLabel('Sharing and activity'),
		keywords: ['sharing', 'listen together', 'calls', 'activity status', 'now playing'],
		isAdvanced: false,
	},
	{
		id: 'music-scrobbling',
		tabType: 'music',
		label: plainLabel('Scrobbling'),
		keywords: ['scrobble', 'last.fm', 'listenbrainz', 'listening history'],
		isAdvanced: false,
	},
] as const satisfies ReadonlyArray<SectionDefinition>;
