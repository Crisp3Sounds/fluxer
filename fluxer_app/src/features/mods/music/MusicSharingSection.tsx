// SPDX-License-Identifier: AGPL-3.0-or-later

import {SettingsSection} from '@app/features/app/components/dialogs/shared/SettingsSection';
import ModActivity from '@app/features/mods/activity/ModActivity';
import MusicServer from '@app/features/mods/music/MusicServer';
import {shareTrackMessage, trackDetails} from '@app/features/mods/music/MusicShare';
import {shareInChat, useShareChannel} from '@app/features/mods/quest/ShareInChat';
import Mods from '@app/features/mods/state/Mods';
import rowStyles from '@app/features/theme_settings/ThemesTab.module.css';
import {Button} from '@app/features/ui/button/Button';
import {Switch} from '@app/features/ui/components/form/FormSwitch';
import {observer} from 'mobx-react-lite';
import type React from 'react';

export const MusicSharingSection: React.FC = observer(() => {
	const {settings: modSettings, currentTrack} = Mods;
	const {settings: activitySettings, wanted} = ModActivity;
	const shareChannel = useShareChannel();
	const details = trackDetails(currentTrack, MusicServer.providerLabel);
	return (
		<SettingsSection
			id="music-sharing"
			title="Sharing and activity"
			description="Choose what other people see, and where your music can be shared."
			data-flx="music.music-sharing.settings-section"
		>
			<div className={rowStyles.stack} data-flx="music.music-sharing.stack">
				<Switch
					label="Share my music in calls"
					description="Shows Listen together in calls and lets you share what you play from your music server."
					value={modSettings.shareMusicInCalls}
					onChange={(shareMusicInCalls) => Mods.update({shareMusicInCalls})}
					data-flx="music.music-sharing.switch.share-in-calls"
				/>
				<Switch
					label="Show the music I'm listening to"
					description="Shows what you're playing as your custom status while no game is showing."
					value={activitySettings.showMusic}
					onChange={(showMusic) => ModActivity.update({showMusic})}
					data-flx="music.music-sharing.switch.show-music"
				/>
				<Switch
					label="Show where my music comes from"
					description="Adds “on” and your music server's address to the status, like “Listening to Song by Artist on music.example.com”."
					value={activitySettings.showMusicProvider}
					disabled={!activitySettings.showMusic}
					onChange={(showMusicProvider) => ModActivity.update({showMusicProvider})}
					data-flx="music.music-sharing.switch.show-provider"
				/>
				{activitySettings.showMusic || activitySettings.showGames ? (
					<p className={rowStyles.note} data-flx="music.music-sharing.now-showing">
						{wanted ? `Showing now: ${wanted.emojiName} ${wanted.text}` : 'Nothing to show right now.'}
					</p>
				) : null}
				<div className={rowStyles.row} data-flx="music.music-sharing.share-chat-row">
					<div className={rowStyles.rowText} data-flx="music.music-sharing.share-chat-text">
						<span className={rowStyles.rowLabel} data-flx="music.music-sharing.share-chat-title">
							Share the current song in chat
						</span>
						<span className={rowStyles.rowDescription} data-flx="music.music-sharing.share-chat-description">
							{details
								? `Sends “${details.title}” with Spotify, Deezer and YouTube Music search links to the chat you have open.`
								: 'Play a song first, then open the chat you want to share it in.'}
						</span>
					</div>
					<Button
						variant="secondary"
						small
						disabled={!details || !shareChannel}
						onClick={() => {
							if (details && shareChannel) void shareInChat(shareChannel.id, shareTrackMessage(details));
						}}
						data-flx="music.music-sharing.share-chat-button"
					>
						Share in chat
					</Button>
				</div>
			</div>
		</SettingsSection>
	);
});
