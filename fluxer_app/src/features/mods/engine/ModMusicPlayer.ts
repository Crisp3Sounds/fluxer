// SPDX-License-Identifier: AGPL-3.0-or-later

import Authentication from '@app/features/auth/state/Authentication';
import {getActivityLevel} from '@app/features/mods/engine/ActivityLevel';
import {type AmbientEngine, BAR, createAmbientEngine} from '@app/features/mods/engine/AmbientEngine';
import type {ModTrack} from '@app/features/mods/ModTypes';
import MusicServer from '@app/features/mods/music/MusicServer';
import Scrobble from '@app/features/mods/music/Scrobble';
import Mods from '@app/features/mods/state/Mods';
import {Logger} from '@app/features/platform/utils/AppLogger';
import * as ToastCommands from '@app/features/ui/commands/ToastCommands';
import Sound from '@app/features/ui/state/Sound';
import VoiceRuntime from '@app/features/voice/engine/VoiceRuntime';
import {reaction} from 'mobx';

const logger = new Logger('ModMusicPlayer');
const PLAYER_LOCK = 'fluxer-mods-music';
const TICK_MS = 1000;
const FADE_IN_SECONDS = 2;
const FADE_OUT_SECONDS = 0.6;
const SCHEDULE_AHEAD_SECONDS = 8;
const RING_VOLUME = 0.15;
const OPEN_CUTOFF_HZ = 20_000;
const CALM_CUTOFF_HZ = 500;
const CALM_VOLUME = 0.6;
const REACT_MS = 200;

interface Deck {
	trackId: string;
	resume(): Promise<void>;
	pause(): void;
	tick(): void;
	seconds(): number;
	duration(): number;
	isMoving(): boolean;
	seek(seconds: number): void;
	dispose(): void;
}

class ModMusicPlayer {
	private context: AudioContext | null = null;
	private master: GainNode | null = null;
	private tone: BiquadFilterNode | null = null;
	private deck: Deck | null = null;
	private playing = false;
	private ownsPlayback = false;
	private waitingForGesture = false;
	private suspendTimer: ReturnType<typeof setTimeout> | null = null;
	private started = false;

	start(): void {
		if (this.started) return;
		this.started = true;
		Mods.start();
		if (navigator.locks) {
			void navigator.locks.request(PLAYER_LOCK, () => {
				this.ownsPlayback = true;
				this.sync();
				return new Promise<void>(() => {});
			});
		} else {
			this.ownsPlayback = true;
		}
		reaction(
			() => [
				Mods.settings,
				Mods.currentTrack,
				Mods.playsInCalls,
				Sound.incomingCallActive,
				Authentication.isAuthenticated,
			],
			() => this.sync(),
		);
		setInterval(() => this.sync(), TICK_MS);
		setInterval(() => {
			if (this.playing && Mods.settings.reactiveMusic) this.applyLevel();
		}, REACT_MS);
		window.addEventListener('focus', () => this.sync());
		window.addEventListener('blur', () => this.sync());
		const handleGesture = () => {
			if (!this.waitingForGesture) return;
			this.waitingForGesture = false;
			this.sync();
		};
		window.addEventListener('pointerdown', handleGesture, true);
		window.addEventListener('keydown', handleGesture, true);
	}

	nowPlaying(): {trackId: string; seconds: number; durationSeconds: number; isPlaying: boolean} | null {
		const {deck} = this;
		return (
			deck && {
				trackId: deck.trackId,
				seconds: deck.seconds(),
				durationSeconds: deck.duration(),
				isPlaying: this.playing && deck.isMoving(),
			}
		);
	}

	seek(seconds: number): void {
		this.deck?.seek(seconds);
	}

	private shouldPlay(): boolean {
		const {musicPlaying, pauseInCalls, pauseWhenUnfocused} = Mods.settings;
		if (!this.ownsPlayback || !musicPlaying || !Authentication.isAuthenticated) return false;
		if (Mods.playsInCalls) return true;
		if (pauseInCalls && VoiceRuntime.inCall) return false;
		return !(pauseWhenUnfocused && !document.hasFocus());
	}

	private sync(): void {
		const track = Mods.currentTrack;
		if (!track || !this.shouldPlay()) {
			this.stop();
			return;
		}
		if (this.waitingForGesture) return;
		const context = this.open();
		if (this.deck?.trackId !== track.id) {
			this.deck?.dispose();
			this.deck = this.createDeck(context, track);
			this.playing = false;
		}
		if (!this.playing) {
			this.playing = true;
			if (this.suspendTimer !== null) clearTimeout(this.suspendTimer);
			this.suspendTimer = null;
			void this.resume(context, this.deck);
		}
		this.applyLevel();
		this.deck?.tick();
		if (track.source.kind === 'server' && this.deck?.isMoving()) {
			MusicServer.notePlaying(track.source.song, this.deck.seconds());
		}
		if (this.deck) {
			Scrobble.note(track, this.deck.seconds(), this.deck.duration(), this.playing && this.deck.isMoving());
		}
	}

	private applyLevel(): void {
		if (!this.context || !this.master || !this.tone) return;
		const {volume, reactiveMusic} = Mods.settings;
		const activity = reactiveMusic ? getActivityLevel() : 1;
		const now = this.context.currentTime;
		const level = (volume / 100) ** 2 * (Sound.incomingCallActive ? RING_VOLUME : 1);
		this.master.gain.setTargetAtTime(level * (CALM_VOLUME + (1 - CALM_VOLUME) * activity), now, FADE_IN_SECONDS / 4);
		this.tone.frequency.setTargetAtTime(CALM_CUTOFF_HZ * (OPEN_CUTOFF_HZ / CALM_CUTOFF_HZ) ** activity, now, 0.35);
	}

	private async resume(context: AudioContext, deck: Deck | null): Promise<void> {
		try {
			if (!navigator.userActivation?.hasBeenActive && context.state === 'suspended') {
				void context.resume();
				await new Promise((resolve) => setTimeout(resolve, 200));
				if ((context.state as AudioContextState) !== 'running') throw new DOMException('', 'NotAllowedError');
			} else {
				await context.resume();
			}
			await deck?.resume();
		} catch (error) {
			if (deck !== this.deck) return;
			this.playing = false;
			if (error instanceof DOMException && error.name === 'NotAllowedError') {
				this.waitingForGesture = true;
				return;
			}
			if (error instanceof DOMException && error.name === 'AbortError') return;
			logger.warn('Failed to play music', error);
			if (Mods.currentTrack?.source.kind === 'server') {
				ToastCommands.error("Fluxer couldn't play this song from your music server.");
			}
			Mods.update({musicPlaying: false});
		}
	}

	private stop(): void {
		if (!this.playing || !this.context || !this.master) return;
		this.playing = false;
		const {context, master, deck} = this;
		master.gain.cancelScheduledValues(context.currentTime);
		master.gain.setTargetAtTime(0, context.currentTime, FADE_OUT_SECONDS / 4);
		this.suspendTimer = setTimeout(() => {
			deck?.pause();
			void context.suspend();
		}, FADE_OUT_SECONDS * 1000);
	}

	private open(): AudioContext {
		if (!this.context || !this.master) {
			this.context = new AudioContext();
			this.master = this.context.createGain();
			this.master.gain.value = 0;
			this.tone = this.context.createBiquadFilter();
			this.tone.type = 'lowpass';
			this.tone.frequency.value = OPEN_CUTOFF_HZ;
			this.master.connect(this.tone);
			this.tone.connect(this.context.destination);
		}
		return this.context;
	}

	private urlOf({source}: ModTrack): string {
		if (source.kind === 'server') return MusicServer.client?.streamUrl(source.song.id) ?? '';
		return source.kind === 'url' ? source.url : '';
	}

	private createDeck(context: AudioContext, track: ModTrack): Deck {
		const level = context.createGain();
		level.gain.value = 0;
		level.gain.setTargetAtTime(1, context.currentTime, 0.3);
		if (this.master) level.connect(this.master);
		const fadeAway = (after: () => void): void => {
			level.gain.cancelScheduledValues(context.currentTime);
			level.gain.setTargetAtTime(0, context.currentTime, 0.2);
			setTimeout(() => {
				after();
				level.disconnect();
			}, 1000);
		};
		if (track.source.kind === 'generated') {
			const engine: AmbientEngine = createAmbientEngine(context, level, track.source.preset);
			let bar = 0;
			let nextAt = context.currentTime + 0.1;
			return {
				trackId: track.id,
				resume: async () => {},
				pause: () => {},
				tick: () => {
					while (nextAt < context.currentTime + SCHEDULE_AHEAD_SECONDS) {
						engine.scheduleBar(bar++, Math.max(nextAt, context.currentTime + 0.05));
						nextAt += BAR;
					}
				},
				seconds: () => 0,
				duration: () => 0,
				isMoving: () => true,
				seek: () => {},
				dispose: () => fadeAway(() => engine.out.disconnect()),
			};
		}
		const objectUrl = track.source.kind === 'file' ? URL.createObjectURL(track.source.blob) : null;
		const audio = new Audio();
		if (track.source.kind === 'server') audio.crossOrigin = 'anonymous';
		audio.src = objectUrl ?? this.urlOf(track);
		audio.addEventListener('ended', () => {
			if (this.deck?.trackId !== track.id) return;
			if (Mods.playlist.length > 1 && !Mods.settings.loopTrack) {
				Mods.skip();
				return;
			}
			audio.currentTime = 0;
			void audio.play().catch((error) => logger.warn('Failed to restart music', error));
		});
		const source = context.createMediaElementSource(audio);
		source.connect(level);
		return {
			trackId: track.id,
			resume: () => audio.play(),
			pause: () => audio.pause(),
			tick: () => {},
			seconds: () => audio.currentTime,
			duration: () => (Number.isFinite(audio.duration) ? audio.duration : 0),
			isMoving: () => !audio.paused && audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA,
			seek: (seconds) => {
				audio.currentTime = seconds;
			},
			dispose: () =>
				fadeAway(() => {
					audio.pause();
					audio.removeAttribute('src');
					source.disconnect();
					if (objectUrl) URL.revokeObjectURL(objectUrl);
				}),
		};
	}
}

export default new ModMusicPlayer();
