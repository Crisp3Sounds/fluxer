// SPDX-License-Identifier: AGPL-3.0-or-later

import ModMusicPlayer from '@app/features/mods/engine/ModMusicPlayer';
import {Cover} from '@app/features/mods/music/Cover';
import {openMusic} from '@app/features/mods/music/MusicButton';
import MusicServer from '@app/features/mods/music/MusicServer';
import {formatTime} from '@app/features/mods/music/NowPlaying';
import styles from '@app/features/mods/music/UserAreaMusicPlayer.module.css';
import Mods from '@app/features/mods/state/Mods';
import {PauseIcon, PlayIcon, SkipBackIcon, SkipForwardIcon} from '@phosphor-icons/react';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useEffect, useState} from 'react';

const TICK_MS = 500;
const RESTART_SECONDS = 4;

function secondsOf(trackId: string | undefined): number {
	const playing = ModMusicPlayer.nowPlaying();
	return playing && playing.trackId === trackId ? playing.seconds : 0;
}

function goBack(): void {
	if (secondsOf(Mods.currentTrack?.id) > RESTART_SECONDS) ModMusicPlayer.seek(0);
	else Mods.goBack();
}

export const UserAreaMusicPlayer: React.FC = observer(() => {
	const track = Mods.currentTrack;
	const song = MusicServer.currentSong;
	const trackId = track?.id;
	const [seconds, setSeconds] = useState(() => secondsOf(trackId));
	useEffect(() => {
		setSeconds(secondsOf(trackId));
		const timer = setInterval(() => setSeconds(secondsOf(trackId)), TICK_MS);
		return () => clearInterval(timer);
	}, [trackId]);
	if (!track || !Mods.settings.showMusicButton) return null;
	const playing = Mods.settings.musicPlaying;
	const playingNow = ModMusicPlayer.nowPlaying();
	const isCurrent = playingNow?.trackId === track.id;
	const duration = song?.seconds || (isCurrent ? (playingNow?.durationSeconds ?? 0) : 0);
	const title = song?.title ?? track.title;
	const artist = song?.artist ?? '';
	const album = song?.album ?? '';
	let subtitle = song ? [artist, album].filter(Boolean).join(' • ') : '';
	if (!song) subtitle = track.source.kind === 'file' ? 'Your music' : 'Mod music';
	const PlayPauseIcon = playing ? PauseIcon : PlayIcon;
	const seek = (to: number): void => {
		ModMusicPlayer.seek(to);
		setSeconds(to);
	};
	return (
		<section className={styles.player} aria-label="Now playing" data-flx="mods.user-area-music-player.section">
			<div className={styles.top} data-flx="mods.user-area-music-player.top">
				<button
					type="button"
					className={styles.trackButton}
					onClick={openMusic}
					title={`${title}${subtitle ? ` — ${subtitle}` : ''}`}
					data-flx="mods.user-area-music-player.track-button.open"
				>
					<Cover coverId={song?.coverId ?? ''} className={styles.cover} data-flx="mods.user-area-music-player.cover" />
					<span className={styles.text} data-flx="mods.user-area-music-player.text">
						<span className={styles.title} data-flx="mods.user-area-music-player.title">
							{title}
						</span>
						<span className={styles.subtitle} data-flx="mods.user-area-music-player.subtitle">
							{subtitle || 'Paused'}
						</span>
					</span>
				</button>
				<div className={styles.controls} data-flx="mods.user-area-music-player.controls">
					<button
						type="button"
						className={styles.controlButton}
						aria-label="Previous song"
						onClick={goBack}
						data-flx="mods.user-area-music-player.button.back"
					>
						<SkipBackIcon weight="fill" data-flx="mods.user-area-music-player.icon.back" />
					</button>
					<button
						type="button"
						className={`${styles.controlButton} ${styles.playButton}`}
						aria-label={playing ? 'Pause music' : 'Play music'}
						onClick={Mods.togglePlaying}
						data-flx="mods.user-area-music-player.button.toggle"
					>
						<PlayPauseIcon weight="fill" data-flx="mods.user-area-music-player.icon.toggle" />
					</button>
					<button
						type="button"
						className={styles.controlButton}
						aria-label="Next song"
						onClick={Mods.skip}
						data-flx="mods.user-area-music-player.button.next"
					>
						<SkipForwardIcon weight="fill" data-flx="mods.user-area-music-player.icon.next" />
					</button>
				</div>
			</div>
			<div className={styles.progress} data-flx="mods.user-area-music-player.progress">
				<span className={styles.time} data-flx="mods.user-area-music-player.elapsed">
					{formatTime(seconds)}
				</span>
				<input
					type="range"
					className={styles.seek}
					min={0}
					max={Math.max(1, Math.floor(duration))}
					step={1}
					value={duration > 0 ? Math.min(duration, Math.floor(seconds)) : 0}
					disabled={duration <= 0}
					aria-label="Place in the song"
					aria-valuetext={`${formatTime(seconds)} of ${formatTime(duration)}`}
					style={
						{'--played': `${duration > 0 ? Math.min(100, (seconds / duration) * 100) : 0}%`} as React.CSSProperties
					}
					onChange={(event) => seek(Number(event.target.value))}
					data-flx="mods.user-area-music-player.seek"
				/>
				<span className={styles.time} data-flx="mods.user-area-music-player.length">
					{duration > 0 ? formatTime(duration) : '--:--'}
				</span>
			</div>
		</section>
	);
});
