// SPDX-License-Identifier: AGPL-3.0-or-later

import type {ModTrack} from '@app/features/mods/ModTypes';
import {
	createAccount,
	parseAccount,
	type Song,
	type SubsonicAccount,
	SubsonicClient,
} from '@app/features/mods/music/SubsonicClient';
import Mods from '@app/features/mods/state/Mods';
import AppStorage from '@app/features/platform/state/PersistentStorage';
import {Logger} from '@app/features/platform/utils/AppLogger';
import {isRecord} from '@fluxer/record_utils/src/RecordGuards';
import {makeAutoObservable, observableRef, runInAction} from 'mobx';

const logger = new Logger('MusicServer');
const ACCOUNT_KEY = 'fluxer:mods:music-server';
const QUEUE_KEY = 'fluxer:mods:music-queue';
const LONGEST_QUEUE = 500;
const COUNTS_AS_PLAYED_SECONDS = 240;

function readJson(key: string): unknown {
	try {
		return JSON.parse(AppStorage.getItem(key) ?? 'null');
	} catch {
		return null;
	}
}

function isSong(value: unknown): value is Song {
	if (!isRecord(value) || typeof value.seconds !== 'number') return false;
	return ['id', 'title', 'artist', 'album', 'coverId'].every((name) => typeof value[name] === 'string');
}

function readQueue(): Array<Song> {
	const saved = readJson(QUEUE_KEY);
	return Array.isArray(saved) ? saved.filter(isSong).slice(0, LONGEST_QUEUE) : [];
}

function toTrack(song: Song): ModTrack {
	return {id: `server:${song.id}`, title: song.title, source: {kind: 'server', song}};
}

/** The person's own music server. Its songs play through the same player as the music from mods. */
class MusicServer {
	account: SubsonicAccount | null = parseAccount(readJson(ACCOUNT_KEY));
	private lastPlayed = {songId: '', isCounted: false};

	constructor() {
		makeAutoObservable<this, 'lastPlayed'>(this, {account: observableRef, lastPlayed: false}, {autoBind: true});
		if (this.account) Mods.setQueue(readQueue().map(toTrack));
	}

	get client(): SubsonicClient | null {
		return this.account ? new SubsonicClient(this.account) : null;
	}

	get isConnected(): boolean {
		return this.account !== null;
	}

	/** A short name for where the music comes from, shown on profiles and in calls. */
	get providerLabel(): string | null {
		const {account} = this;
		if (!account) return null;
		try {
			const {hostname} = new URL(account.address);
			return hostname === 'localhost' || hostname === '127.0.0.1' ? 'your music server' : hostname;
		} catch {
			return 'OpenSubsonic';
		}
	}

	/** The song from the server that the player is on, even when it is paused. */
	get currentSong(): Song | null {
		const source = Mods.currentTrack?.source;
		return source?.kind === 'server' ? source.song : null;
	}

	async connect(address: string, username: string, password: string): Promise<void> {
		const account = createAccount(address, username, password);
		await new SubsonicClient(account).ping();
		runInAction(() => {
			this.account = account;
			this.save(ACCOUNT_KEY, account);
		});
	}

	disconnect(): void {
		this.account = null;
		AppStorage.removeItem(ACCOUNT_KEY);
		AppStorage.removeItem(QUEUE_KEY);
		Mods.setQueue([]);
	}

	/** Plays these songs in order, starting with one of them. */
	play(songs: ReadonlyArray<Song>, first: Song): void {
		const firstAt = Math.max(0, songs.indexOf(first));
		const start = Math.max(0, Math.min(firstAt, songs.length - LONGEST_QUEUE));
		const unique = new Map(songs.slice(start, start + LONGEST_QUEUE).map((song) => [song.id, song]));
		const queue = [...unique.values()];
		this.save(QUEUE_KEY, queue);
		Mods.setQueue(queue.map(toTrack));
		Mods.playTrack(toTrack(first).id);
	}

	/** Called while a song plays, so the server can count it. */
	notePlaying({id, seconds}: Song, position: number): void {
		const {client, lastPlayed} = this;
		if (!client) return;
		const isNew = lastPlayed.songId !== id || (lastPlayed.isCounted && position < 2);
		if (isNew) this.lastPlayed = {songId: id, isCounted: false};
		const isLongEnough = position >= Math.min(COUNTS_AS_PLAYED_SECONDS, seconds / 2);
		const isFinished = !isNew && !lastPlayed.isCounted && seconds > 0 && isLongEnough;
		if (!isNew && !isFinished) return;
		if (isFinished) this.lastPlayed = {songId: id, isCounted: true};
		client.scrobble(id, isFinished).catch((error: unknown) => {
			logger.debug('The music server did not take note of a play', {error});
		});
	}

	private save(key: string, value: unknown): void {
		try {
			AppStorage.setItem(key, JSON.stringify(value));
		} catch (error) {
			logger.warn('Failed to save the music server settings', {error});
		}
	}
}

export default new MusicServer();
