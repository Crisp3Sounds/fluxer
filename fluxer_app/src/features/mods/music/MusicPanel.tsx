// SPDX-License-Identifier: AGPL-3.0-or-later

import {ConnectForm} from '@app/features/mods/music/ConnectForm';
import {ListenCard} from '@app/features/mods/music/ListenCard';
import styles from '@app/features/mods/music/Music.module.css';
import {MusicLibrary} from '@app/features/mods/music/MusicLibrary';
import MusicServer from '@app/features/mods/music/MusicServer';
import {NowPlaying} from '@app/features/mods/music/NowPlaying';
import {observer} from 'mobx-react-lite';

export const MusicPanel = observer(function MusicPanel() {
	const {client} = MusicServer;
	return (
		<div className={styles.panel} data-flx="mods.music.music-panel.panel">
			<ListenCard data-flx="mods.music.music-panel.listen-card" />
			{client ? (
				<>
					<NowPlaying data-flx="mods.music.music-panel.now-playing" />
					<MusicLibrary client={client} data-flx="mods.music.music-panel.library" />
				</>
			) : (
				<ConnectForm data-flx="mods.music.music-panel.connect-form" />
			)}
		</div>
	);
});
