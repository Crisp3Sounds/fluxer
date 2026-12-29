// SPDX-License-Identifier: AGPL-3.0-or-later

import {SettingsSection} from '@app/features/app/components/dialogs/shared/SettingsSection';
import {openFilePicker} from '@app/features/messaging/utils/FilePickerUtils';
import {isSupportedAudioFile} from '@app/features/mods/ModPackage';
import {AUDIO_ACCEPT, formatVolume, NOT_AUDIO_MESSAGE} from '@app/features/mods/ModSettingsShared';
import styles from '@app/features/mods/ModsTab.module.css';
import type {ModTrack} from '@app/features/mods/ModTypes';
import Mods from '@app/features/mods/state/Mods';
import {remFromPx} from '@app/features/theme/layout/RemFromPx';
import rowStyles from '@app/features/theme_settings/ThemesTab.module.css';
import {Button} from '@app/features/ui/button/Button';
import * as ToastCommands from '@app/features/ui/commands/ToastCommands';
import {Switch} from '@app/features/ui/components/form/FormSwitch';
import {Slider} from '@app/features/ui/components/Slider';
import FocusRing from '@app/features/ui/focus_ring/FocusRing';
import {
	MusicNoteIcon,
	PauseIcon,
	PlayIcon,
	PlusIcon,
	RepeatOnceIcon,
	SkipForwardIcon,
	SpeakerHighIcon,
	TrashIcon,
} from '@phosphor-icons/react';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';
import type React from 'react';

function describePlayback(hasTrack: boolean, playing: boolean, looping: boolean): string {
	if (!hasTrack) return 'Turn on a mod that has music, or add your own.';
	if (!playing) return 'Paused';
	return looping ? 'Playing on repeat' : 'Playing';
}

async function addMusic(): Promise<void> {
	const files = await openFilePicker({multiple: true, accept: AUDIO_ACCEPT});
	const supported = files.filter((file) => isSupportedAudioFile(file.name));
	if (files.length === 0) return;
	if (supported.length === 0) {
		ToastCommands.error(NOT_AUDIO_MESSAGE);
		return;
	}
	try {
		await Mods.addTracks(supported);
		ToastCommands.success(supported.length === 1 ? 'Added 1 track.' : `Added ${supported.length} tracks.`);
	} catch {
		ToastCommands.error("Fluxer couldn't save this music. Check your free disk space.");
	}
}

const TrackRow: React.FC<{track: ModTrack; own: boolean}> = observer(({track, own}) => {
	const current = Mods.currentTrack?.id === track.id;
	const playing = current && Mods.settings.musicPlaying;
	const Icon = playing ? SpeakerHighIcon : MusicNoteIcon;
	return (
		<div className={rowStyles.row} data-flx="music.music-playback.track-row.row">
			<FocusRing offset={-2} data-flx="music.music-playback.track-row.focus-ring">
				<button
					type="button"
					className={clsx(styles.trackButton, playing && styles.trackPlaying)}
					aria-label={`Play ${track.title}`}
					aria-current={playing ? 'true' : undefined}
					onClick={() => Mods.playTrack(track.id)}
					data-flx="music.music-playback.track-row.track-button.play"
				>
					<Icon size={remFromPx(18)} weight="fill" aria-hidden data-flx="music.music-playback.track-row.icon" />
					<span className={rowStyles.rowText} data-flx="music.music-playback.track-row.title">
						{track.title}
					</span>
				</button>
			</FocusRing>
			<span className={rowStyles.rowDescription} data-flx="music.music-playback.track-row.origin">
				{own ? 'Your music' : `From ${Mods.activeMod?.name ?? 'a mod'}`}
			</span>
			{own ? (
				<FocusRing offset={-2} data-flx="music.music-playback.track-row.focus-ring--2">
					<button
						type="button"
						className={clsx(rowStyles.iconButton, rowStyles.iconButtonDanger)}
						aria-label={`Remove ${track.title}`}
						onClick={() => void Mods.deleteTrack(track.id)}
						data-flx="music.music-playback.track-row.icon-button.remove"
					>
						<TrashIcon size={remFromPx(18)} data-flx="music.music-playback.track-row.trash-icon" />
					</button>
				</FocusRing>
			) : null}
		</div>
	);
});

export const MusicPlaybackSection: React.FC = observer(() => {
	const {settings, currentTrack, modTracks, ownTracks, tracks} = Mods;
	const playing = settings.musicPlaying && currentTrack !== null;
	const PlayPauseIcon = playing ? PauseIcon : PlayIcon;
	return (
		<SettingsSection
			id="music-playback"
			title="Music"
			description="Plays in the background while Fluxer is open. Only you hear it."
			actions={
				<Button
					variant="secondary"
					small
					leftIcon={<PlusIcon size={remFromPx(16)} data-flx="music.music-playback.plus-icon" />}
					onClick={() => void addMusic()}
					data-flx="music.music-playback.button.add-music"
				>
					Add music
				</Button>
			}
			data-flx="music.music-playback.settings-section"
		>
			<div className={rowStyles.stack} data-flx="music.music-playback.stack">
				<div className={styles.player} data-flx="music.music-playback.player">
					<FocusRing offset={2} data-flx="music.music-playback.focus-ring">
						<button
							type="button"
							className={styles.playButton}
							disabled={!currentTrack}
							aria-label={playing ? 'Pause music' : 'Play music'}
							onClick={Mods.togglePlaying}
							data-flx="music.music-playback.play-button.toggle"
						>
							<PlayPauseIcon size={remFromPx(20)} weight="fill" data-flx="music.music-playback.play-pause-icon" />
						</button>
					</FocusRing>
					<div className={rowStyles.rowText} data-flx="music.music-playback.now-playing">
						<span className={rowStyles.rowLabel} data-flx="music.music-playback.now-playing-title">
							{currentTrack ? currentTrack.title : 'No music yet'}
						</span>
						<span className={rowStyles.rowDescription} data-flx="music.music-playback.now-playing-status">
							{describePlayback(currentTrack !== null, playing, settings.loopTrack)}
						</span>
					</div>
					<FocusRing offset={-2} data-flx="music.music-playback.focus-ring--3">
						<button
							type="button"
							className={clsx(rowStyles.iconButton, settings.loopTrack && styles.loopOn)}
							disabled={!currentTrack}
							aria-label="Loop this track"
							aria-pressed={settings.loopTrack}
							onClick={() => Mods.update({loopTrack: !settings.loopTrack})}
							data-flx="music.music-playback.icon-button.loop"
						>
							<RepeatOnceIcon
								size={remFromPx(20)}
								weight={settings.loopTrack ? 'fill' : 'regular'}
								data-flx="music.music-playback.repeat-once-icon"
							/>
						</button>
					</FocusRing>
					{tracks.length > 1 ? (
						<FocusRing offset={-2} data-flx="music.music-playback.focus-ring--2">
							<button
								type="button"
								className={rowStyles.iconButton}
								aria-label="Next track"
								onClick={Mods.skip}
								data-flx="music.music-playback.icon-button.next"
							>
								<SkipForwardIcon size={remFromPx(18)} weight="fill" data-flx="music.music-playback.skip-icon" />
							</button>
						</FocusRing>
					) : null}
				</div>
				<p className={rowStyles.fieldLabel} data-flx="music.music-playback.volume-label">
					Music volume
				</p>
				<Slider
					value={settings.volume}
					defaultValue={settings.volume}
					factoryDefaultValue={40}
					minValue={0}
					maxValue={100}
					step={1}
					markers={[0, 25, 50, 75, 100]}
					ariaLabel="Music volume"
					onMarkerRender={formatVolume}
					onValueRender={formatVolume}
					onValueChange={(volume) => Mods.update({volume})}
					data-flx="music.music-playback.slider.volume"
				/>
				{tracks.length > 0 ? (
					<div className={rowStyles.list} data-flx="music.music-playback.tracks">
						{modTracks.map((track) => (
							<TrackRow key={track.id} track={track} own={false} data-flx="music.music-playback.track-row" />
						))}
						{ownTracks.map((track) => (
							<TrackRow key={track.id} track={track} own data-flx="music.music-playback.track-row--2" />
						))}
					</div>
				) : null}
				<Switch
					label="React to what you do"
					description="Music is quiet and muffled while you read, and opens up as you type and click."
					value={settings.reactiveMusic}
					onChange={(reactiveMusic) => Mods.update({reactiveMusic})}
					data-flx="music.music-playback.switch.reactive-music"
				/>
				<Switch
					label="Pause during voice calls"
					description="Music fades out when you join a call and comes back when you leave."
					value={settings.pauseInCalls}
					onChange={(pauseInCalls) => Mods.update({pauseInCalls})}
					data-flx="music.music-playback.switch.pause-in-calls"
				/>
				<Switch
					label="Pause when Fluxer isn't in front"
					description="Stops the music when you switch to a game or another app."
					value={settings.pauseWhenUnfocused}
					onChange={(pauseWhenUnfocused) => Mods.update({pauseWhenUnfocused})}
					data-flx="music.music-playback.switch.pause-when-unfocused"
				/>
				<Switch
					label="Show a music button next to your name"
					description="Play or pause without opening settings. The compact player sits just above your name."
					value={settings.showMusicButton}
					onChange={(showMusicButton) => Mods.update({showMusicButton})}
					data-flx="music.music-playback.switch.show-music-button"
				/>
			</div>
		</SettingsSection>
	);
});
