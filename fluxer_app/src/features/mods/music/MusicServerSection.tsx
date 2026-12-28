// SPDX-License-Identifier: AGPL-3.0-or-later

import {SettingsSection} from '@app/features/app/components/dialogs/shared/SettingsSection';
import {openMusic} from '@app/features/mods/music/MusicButton';
import MusicServer from '@app/features/mods/music/MusicServer';
import rowStyles from '@app/features/theme_settings/ThemesTab.module.css';
import {Button} from '@app/features/ui/button/Button';
import {observer} from 'mobx-react-lite';
import type React from 'react';

export const MusicServerSection: React.FC = observer(() => {
	const {account} = MusicServer;
	return (
		<SettingsSection
			id="mods-music-server"
			title="Your music server"
			description="Play your library from Codetta or another server that works with Subsonic apps, and share it with a call."
			actions={
				<Button variant="secondary" small onClick={openMusic} data-flx="mods.music.music-server-section.button.open">
					{account ? 'Open music' : 'Connect'}
				</Button>
			}
			data-flx="mods.music.music-server-section.settings-section"
		>
			{account ? (
				<div className={rowStyles.row} data-flx="mods.music.music-server-section.row">
					<div className={rowStyles.rowText} data-flx="mods.music.music-server-section.row-text">
						<span className={rowStyles.rowLabel} data-flx="mods.music.music-server-section.address">
							{account.address}
						</span>
						<span className={rowStyles.rowDescription} data-flx="mods.music.music-server-section.username">
							{`Connected as ${account.username}`}
						</span>
					</div>
					<Button
						variant="secondary"
						small
						onClick={MusicServer.disconnect}
						data-flx="mods.music.music-server-section.button.disconnect"
					>
						Disconnect
					</Button>
				</div>
			) : null}
		</SettingsSection>
	);
});
