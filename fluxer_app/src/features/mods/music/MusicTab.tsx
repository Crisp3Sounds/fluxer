// SPDX-License-Identifier: AGPL-3.0-or-later

import {SettingsTabContainer, SettingsTabContent} from '@app/features/app/components/dialogs/shared/SettingsTabLayout';
import {MusicPlaybackSection} from '@app/features/mods/music/MusicPlaybackSection';
import {MusicProvidersSection} from '@app/features/mods/music/MusicProvidersSection';
import {MusicScrobbleSection} from '@app/features/mods/music/MusicScrobbleSection';
import {MusicSharingSection} from '@app/features/mods/music/MusicSharingSection';
import {observer} from 'mobx-react-lite';
import type React from 'react';

export const MusicTab: React.FC = observer(() => (
	<SettingsTabContainer data-flx="music.music-tab.settings-tab-container">
		<SettingsTabContent data-flx="music.music-tab.settings-tab-content">
			<MusicPlaybackSection data-flx="music.music-tab.playback-section" />
			<MusicProvidersSection data-flx="music.music-tab.providers-section" />
			<MusicSharingSection data-flx="music.music-tab.sharing-section" />
			<MusicScrobbleSection data-flx="music.music-tab.scrobble-section" />
		</SettingsTabContent>
	</SettingsTabContainer>
));
