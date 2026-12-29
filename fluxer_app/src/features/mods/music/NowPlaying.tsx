// SPDX-License-Identifier: AGPL-3.0-or-later

import ModMusicPlayer from '@app/features/mods/engine/ModMusicPlayer';
import {Cover} from '@app/features/mods/music/Cover';
import styles from '@app/features/mods/music/Music.module.css';
import MusicServer from '@app/features/mods/music/MusicServer';
import {shareTrackMessage, trackDetails} from '@app/features/mods/music/MusicShare';
import {shareInChat, useShareChannel} from '@app/features/mods/quest/ShareInChat';
import Mods from '@app/features/mods/state/Mods';
import {Button} from '@app/features/ui/button/Button';
import {Slider} from '@app/features/ui/components/Slider';
import FocusRing from '@app/features/ui/focus_ring/FocusRing';
import VoiceRuntime from '@app/features/voice/engine/VoiceRuntime';
import {PauseIcon, PlayIcon, ShareNetworkIcon, SkipBackIcon, SkipForwardIcon} from '@phosphor-icons/react';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useEffect, useState} from 'react';

const TICK_MS = 500;
const RESTART_SECONDS = 4;

export function formatTime(seconds: number): string {
	const whole = Math.max(0, Math.floor(seconds));
	const rest = String(whole % 60).padStart(2, '0');
	const minutes = Math.floor(whole / 60);
	return minutes < 60
		? `${minutes}:${rest}`
		: `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}:${rest}`;
}

function secondsOf(trackId: string | undefined): number {
	const playing = ModMusicPlayer.nowPlaying();
	return playing && playing.trackId === trackId ? playing.seconds : 0;
}

function goBack(): void {
	// Like any player: once a song is under way, this goes to its start first.
	if (secondsOf(Mods.currentTrack?.id) > RESTART_SECONDS) ModMusicPlayer.seek(0);
	else Mods.goBack();
}

export const NowPlaying = observer(function NowPlaying() {
	const song = MusicServer.currentSong;
	const track = Mods.currentTrack;
	const shareChannel = useShareChannel();
	const trackId = track?.id;
	const [seconds, setSeconds] = useState(() => secondsOf(trackId));
	const {musicPlaying, pauseInCalls, volume} = Mods.settings;
	useEffect(() => {
		setSeconds(secondsOf(trackId));
		const timer = setInterval(() => setSeconds(secondsOf(trackId)), TICK_MS);
		return () => clearInterval(timer);
	}, [trackId]);
	if (!song) return null;
	const isHeldByCall = musicPlaying && pauseInCalls && VoiceRuntime.inCall && !Mods.playsInCalls;
	const PlayPauseIcon = musicPlaying ? PauseIcon : PlayIcon;
	const seek = (to: number): void => {
		ModMusicPlayer.seek(to);
		setSeconds(to);
	};
	return (
		<section className={styles.card} aria-label="Now playing" data-flx="mods.music.now-playing.card">
			<div className={styles.playing} data-flx="mods.music.now-playing.row">
				<Cover coverId={song.coverId} className={styles.bigCover} data-flx="mods.music.now-playing.cover" />
				<div className={styles.playingText} data-flx="mods.music.now-playing.text">
					<strong className={styles.clip} data-flx="mods.music.now-playing.title">
						{song.title}
					</strong>
					<span className={styles.muted} data-flx="mods.music.now-playing.artist">
						{[song.artist, song.album, MusicServer.providerLabel ? `on ${MusicServer.providerLabel}` : '']
							.filter(Boolean)
							.join(' · ')}
					</span>
					<div className={styles.controls} data-flx="mods.music.now-playing.controls">
						<FocusRing offset={-2} data-flx="mods.music.now-playing.focus-ring.back">
							<button
								type="button"
								className={styles.roundButton}
								aria-label="Previous song"
								onClick={goBack}
								data-flx="mods.music.now-playing.button.back"
							>
								<SkipBackIcon weight="fill" data-flx="mods.music.now-playing.icon.back" />
							</button>
						</FocusRing>
						<FocusRing offset={2} data-flx="mods.music.now-playing.focus-ring.toggle">
							<button
								type="button"
								className={styles.playButton}
								aria-label={musicPlaying ? 'Pause' : 'Play'}
								onClick={Mods.togglePlaying}
								data-flx="mods.music.now-playing.button.toggle"
							>
								<PlayPauseIcon weight="fill" data-flx="mods.music.now-playing.icon.toggle" />
							</button>
						</FocusRing>
						<FocusRing offset={-2} data-flx="mods.music.now-playing.focus-ring.next">
							<button
								type="button"
								className={styles.roundButton}
								aria-label="Next song"
								onClick={Mods.skip}
								data-flx="mods.music.now-playing.button.next"
							>
								<SkipForwardIcon weight="fill" data-flx="mods.music.now-playing.icon.next" />
							</button>
						</FocusRing>
						<FocusRing offset={-2} data-flx="mods.music.now-playing.focus-ring.share">
							<button
								type="button"
								className={styles.roundButton}
								aria-label="Share in chat"
								disabled={!shareChannel || !track}
								onClick={() => {
									const details = trackDetails(track, MusicServer.providerLabel);
									if (shareChannel && details) void shareInChat(shareChannel.id, shareTrackMessage(details));
								}}
								data-flx="mods.music.now-playing.button.share"
							>
								<ShareNetworkIcon weight="fill" data-flx="mods.music.now-playing.icon.share" />
							</button>
						</FocusRing>
					</div>
				</div>
				<div className={styles.volume} data-flx="mods.music.now-playing.volume">
					<span className={styles.muted} data-flx="mods.music.now-playing.volume-label">
						Volume
					</span>
					<Slider
						mini
						value={volume}
						defaultValue={volume}
						factoryDefaultValue={40}
						minValue={0}
						maxValue={100}
						step={1}
						ariaLabel="Music volume"
						onValueRender={(value) => `${Math.round(value)}%`}
						asValueChanges={(value) => Mods.update({volume: value})}
						data-flx="mods.music.now-playing.slider.volume"
					/>
				</div>
			</div>
			{song.seconds > 0 ? (
				<div className={styles.progress} data-flx="mods.music.now-playing.progress">
					<span className={styles.muted} data-flx="mods.music.now-playing.elapsed">
						{formatTime(seconds)}
					</span>
					<input
						type="range"
						className={styles.seek}
						min={0}
						max={Math.floor(song.seconds)}
						step={1}
						value={Math.min(song.seconds, Math.floor(seconds))}
						aria-label="Place in the song"
						aria-valuetext={`${formatTime(seconds)} of ${formatTime(song.seconds)}`}
						style={{'--played': `${Math.min(100, (seconds / song.seconds) * 100)}%`} as React.CSSProperties}
						onChange={(event) => seek(Number(event.target.value))}
						data-flx="mods.music.now-playing.seek"
					/>
					<span className={styles.muted} data-flx="mods.music.now-playing.length">
						{formatTime(song.seconds)}
					</span>
				</div>
			) : null}
			{isHeldByCall ? (
				<div className={styles.notice} data-flx="mods.music.now-playing.held">
					<span data-flx="mods.music.now-playing.held-text">Your music waits while you are in a call.</span>
					<Button
						variant="secondary"
						small
						onClick={() => Mods.update({pauseInCalls: false})}
						data-flx="mods.music.now-playing.button.play-in-calls"
					>
						Play during calls
					</Button>
				</div>
			) : null}
		</section>
	);
});
