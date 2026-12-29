// SPDX-License-Identifier: AGPL-3.0-or-later

import type {ModTrack} from '@app/features/mods/ModTypes';
import AppStorage from '@app/features/platform/state/PersistentStorage';
import {Logger} from '@app/features/platform/utils/AppLogger';
import {isRecord} from '@fluxer/record_utils/src/RecordGuards';
import {md5} from '@noble/hashes/legacy.js';
import {bytesToHex, utf8ToBytes} from '@noble/hashes/utils.js';
import {makeAutoObservable, runInAction} from 'mobx';

const logger = new Logger('Scrobble');
const SETTINGS_KEY = 'fluxer:mods:scrobble';
const LISTENBRAINZ_URL = 'https://api.listenbrainz.org/1/submit-listens';
const LASTFM_URL = 'https://ws.audioscrobbler.com/2.0/';
const LASTFM_AUTH_URL = 'https://www.last.fm/api/auth/';
const SCROBBLE_AFTER_SECONDS = 240;
const CLIENT_NAME = 'Fluxer';

interface ScrobbleSettings {
	listenbrainzEnabled: boolean;
	listenbrainzToken: string;
	listenbrainzUsername: string;
	lastFmEnabled: boolean;
	lastFmApiKey: string;
	lastFmApiSecret: string;
	lastFmSessionKey: string;
	lastFmUsername: string;
}

const DEFAULT_SETTINGS: ScrobbleSettings = {
	listenbrainzEnabled: false,
	listenbrainzToken: '',
	listenbrainzUsername: '',
	lastFmEnabled: false,
	lastFmApiKey: '',
	lastFmApiSecret: '',
	lastFmSessionKey: '',
	lastFmUsername: '',
};

function readString(value: unknown): string {
	return typeof value === 'string' ? value : '';
}

function readSettings(): ScrobbleSettings {
	try {
		const stored: unknown = JSON.parse(AppStorage.getItem(SETTINGS_KEY) ?? '{}');
		if (!isRecord(stored)) return {...DEFAULT_SETTINGS};
		return {
			listenbrainzEnabled: stored.listenbrainzEnabled === true,
			listenbrainzToken: readString(stored.listenbrainzToken),
			listenbrainzUsername: readString(stored.listenbrainzUsername),
			lastFmEnabled: stored.lastFmEnabled === true,
			lastFmApiKey: readString(stored.lastFmApiKey),
			lastFmApiSecret: readString(stored.lastFmApiSecret),
			lastFmSessionKey: readString(stored.lastFmSessionKey),
			lastFmUsername: readString(stored.lastFmUsername),
		};
	} catch (error) {
		logger.warn('Failed to read scrobble settings', error);
		return {...DEFAULT_SETTINGS};
	}
}

function timeOf(track: ModTrack): {title: string; artist: string; album: string; seconds: number} {
	const song = track.source.kind === 'server' ? track.source.song : null;
	return {
		title: song?.title ?? track.title,
		artist: song?.artist?.trim() ?? '',
		album: song?.album?.trim() ?? '',
		seconds: song?.seconds ?? 0,
	};
}

function sortedLastFmSignature(params: Record<string, string>, secret: string): string {
	const keys = Object.keys(params)
		.filter((key) => key !== 'format' && key !== 'callback')
		.sort();
	let joined = '';
	for (const key of keys) joined += `${key}${params[key] ?? ''}`;
	return bytesToHex(md5(utf8ToBytes(`${joined}${secret}`)));
}

async function submitListenBrainz(token: string, payload: unknown): Promise<void> {
	const response = await fetch(LISTENBRAINZ_URL, {
		method: 'POST',
		headers: {
			Authorization: `Token ${token}`,
			'Content-Type': 'application/json',
		},
		body: JSON.stringify(payload),
	});
	if (!response.ok) {
		throw new Error(`ListenBrainz returned ${response.status}`);
	}
}

class Scrobble {
	settings: ScrobbleSettings = readSettings();
	/** Token waiting for the person to approve access on Last.fm. */
	lastFmPendingToken: string | null = null;
	private trackedId: string | null = null;
	private sentNowPlaying = false;
	private scrobbled = false;
	private lastSeconds = 0;

	constructor() {
		makeAutoObservable<this, 'trackedId' | 'sentNowPlaying' | 'scrobbled' | 'lastSeconds'>(
			this,
			{trackedId: false, sentNowPlaying: false, scrobbled: false, lastSeconds: false},
			{autoBind: true},
		);
	}

	get listenBrainzConnected(): boolean {
		return Boolean(this.settings.listenbrainzToken.trim());
	}

	get lastFmConnected(): boolean {
		return Boolean(this.settings.lastFmSessionKey.trim() && this.settings.lastFmApiKey.trim());
	}

	update(changes: Partial<ScrobbleSettings>): void {
		this.settings = {...this.settings, ...changes};
		this.save();
	}

	disconnectLastFm(): void {
		this.lastFmPendingToken = null;
		this.update({
			lastFmEnabled: false,
			lastFmSessionKey: '',
			lastFmUsername: '',
		});
	}

	disconnectListenBrainz(): void {
		this.update({
			listenbrainzEnabled: false,
			listenbrainzToken: '',
			listenbrainzUsername: '',
		});
	}

	async beginLastFmAuth(): Promise<string> {
		const {lastFmApiKey, lastFmApiSecret} = this.settings;
		if (!lastFmApiKey.trim() || !lastFmApiSecret.trim()) {
			throw new Error('Add your Last.fm API key and secret first.');
		}
		const params = {method: 'auth.getToken', api_key: lastFmApiKey.trim()};
		const signature = sortedLastFmSignature(params, lastFmApiSecret.trim());
		const body = new URLSearchParams({...params, api_sig: signature, format: 'json'});
		const response = await fetch(LASTFM_URL, {method: 'POST', body});
		const data: unknown = await response.json().catch(() => null);
		const token = isRecord(data) && typeof data.token === 'string' ? data.token : '';
		if (!response.ok || !token) {
			const message =
				isRecord(data) && typeof data.message === 'string' ? data.message : `Last.fm returned ${response.status}`;
			throw new Error(message);
		}
		runInAction(() => {
			this.lastFmPendingToken = token;
		});
		return `${LASTFM_AUTH_URL}?${new URLSearchParams({api_key: lastFmApiKey.trim(), token})}`;
	}

	async completeLastFmAuth(): Promise<void> {
		const token = this.lastFmPendingToken;
		const {lastFmApiKey, lastFmApiSecret} = this.settings;
		if (!token) throw new Error('Start the Last.fm connection first.');
		const params = {method: 'auth.getSession', api_key: lastFmApiKey.trim(), token};
		const signature = sortedLastFmSignature(params, lastFmApiSecret.trim());
		const body = new URLSearchParams({...params, api_sig: signature, format: 'json'});
		const response = await fetch(LASTFM_URL, {method: 'POST', body});
		const data: unknown = await response.json().catch(() => null);
		const session = isRecord(data) && isRecord(data.session) ? data.session : null;
		const key = session && typeof session.key === 'string' ? session.key : '';
		const name = session && typeof session.name === 'string' ? session.name : '';
		if (!response.ok || !key) {
			const message =
				isRecord(data) && typeof data.message === 'string' ? data.message : `Last.fm returned ${response.status}`;
			throw new Error(message);
		}
		this.lastFmPendingToken = null;
		this.update({
			lastFmSessionKey: key,
			lastFmUsername: name,
			lastFmEnabled: true,
		});
	}

	/** Called by the music player while it is running. */
	note(track: ModTrack, seconds: number, deckDuration: number, isPlaying: boolean): void {
		const time = timeOf(track);
		const duration = time.seconds || deckDuration || 0;
		if (this.trackedId !== track.id) {
			this.trackedId = track.id;
			this.sentNowPlaying = false;
			this.scrobbled = false;
			this.lastSeconds = 0;
		}
		if (seconds + 5 < this.lastSeconds) {
			// Restarted or jumped back: it may count as a new play.
			this.sentNowPlaying = false;
			this.scrobbled = false;
		}
		this.lastSeconds = seconds;
		if (!isPlaying || !time.artist) return;
		if (!this.sentNowPlaying) {
			this.sentNowPlaying = true;
			void this.sendNowPlaying(time);
		}
		const threshold = Math.min(SCROBBLE_AFTER_SECONDS, duration > 0 ? duration / 2 : SCROBBLE_AFTER_SECONDS);
		if (!this.scrobbled && seconds >= threshold) {
			this.scrobbled = true;
			const startedAt = Math.max(0, Math.floor(Date.now() / 1000 - seconds));
			void this.sendScrobble(time, startedAt);
		}
	}

	noteStopped(): void {
		// Keep the current track so resuming picks up the same play.
	}

	private async sendNowPlaying(time: {title: string; artist: string; album: string}): Promise<void> {
		const {settings} = this;
		if (settings.listenbrainzEnabled && settings.listenbrainzToken.trim()) {
			try {
				await submitListenBrainz(settings.listenbrainzToken.trim(), {
					listen_type: 'playing_now',
					payload: [
						{
							track_metadata: {
								artist_name: time.artist,
								track_name: time.title,
								release_name: time.album || undefined,
								additional_info: {submission_client: CLIENT_NAME, media_player: CLIENT_NAME},
							},
						},
					],
				});
			} catch (error) {
				logger.debug('ListenBrainz now playing failed', {error});
			}
		}
		if (settings.lastFmEnabled && this.lastFmConnected) {
			try {
				await this.callLastFm({
					method: 'track.updateNowPlaying',
					artist: time.artist,
					track: time.title,
					...(time.album ? {album: time.album} : {}),
				});
			} catch (error) {
				logger.debug('Last.fm now playing failed', {error});
			}
		}
	}

	private async sendScrobble(time: {title: string; artist: string; album: string}, timestamp: number): Promise<void> {
		const {settings} = this;
		if (settings.listenbrainzEnabled && settings.listenbrainzToken.trim()) {
			try {
				await submitListenBrainz(settings.listenbrainzToken.trim(), {
					listen_type: 'single',
					payload: [
						{
							listened_at: timestamp,
							track_metadata: {
								artist_name: time.artist,
								track_name: time.title,
								release_name: time.album || undefined,
								additional_info: {submission_client: CLIENT_NAME, media_player: CLIENT_NAME},
							},
						},
					],
				});
			} catch (error) {
				logger.debug('ListenBrainz scrobble failed', {error});
			}
		}
		if (settings.lastFmEnabled && this.lastFmConnected) {
			try {
				await this.callLastFm({
					method: 'track.scrobble',
					artist: time.artist,
					track: time.title,
					timestamp: String(timestamp),
					...(time.album ? {album: time.album} : {}),
				});
			} catch (error) {
				logger.debug('Last.fm scrobble failed', {error});
			}
		}
	}

	private async callLastFm(params: Record<string, string>): Promise<void> {
		const {lastFmApiKey, lastFmApiSecret, lastFmSessionKey} = this.settings;
		const signedParams: Record<string, string> = {
			...params,
			api_key: lastFmApiKey.trim(),
			sk: lastFmSessionKey.trim(),
		};
		const signature = sortedLastFmSignature(signedParams, lastFmApiSecret.trim());
		const body = new URLSearchParams({...signedParams, api_sig: signature, format: 'json'});
		const response = await fetch(LASTFM_URL, {method: 'POST', body});
		if (!response.ok) {
			const data: unknown = await response.json().catch(() => null);
			const message =
				isRecord(data) && typeof data.message === 'string' ? data.message : `Last.fm returned ${response.status}`;
			throw new Error(message);
		}
	}

	private save(): void {
		try {
			AppStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
		} catch (error) {
			logger.warn('Failed to save scrobble settings', error);
		}
	}
}

export default new Scrobble();
