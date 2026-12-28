// SPDX-License-Identifier: AGPL-3.0-or-later

import {isRecord} from '@fluxer/record_utils/src/RecordGuards';
import {md5} from '@noble/hashes/legacy.js';
import {bytesToHex, utf8ToBytes} from '@noble/hashes/utils.js';

const API_VERSION = '1.16.1';
const CLIENT_NAME = 'Fluxer';
const TIMEOUT_MS = 15_000;
const WRONG_LOGIN_CODES = [40, 44];
const TOKEN_NOT_SUPPORTED_CODES = [41, 42];

/** Holds a salted token, never the password itself. */
export interface SubsonicAccount {
	address: string;
	username: string;
	salt: string;
	token: string;
}

export interface Song {
	id: string;
	title: string;
	artist: string;
	album: string;
	seconds: number;
	coverId: string;
}

/** An album or a playlist. */
export interface SongList {
	id: string;
	kind: 'album' | 'playlist';
	name: string;
	artist: string;
	songCount: number;
	coverId: string;
}

export interface SearchResults {
	albums: Array<SongList>;
	songs: Array<Song>;
}

/** Its message can be shown to people as it is. */
export class SubsonicError extends Error {}

function text(value: unknown): string {
	return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

function count(value: unknown): number {
	const number = Number(value);
	return Number.isFinite(number) && number > 0 ? number : 0;
}

/** Some servers send a list with one thing in it as just that thing. */
function records(value: unknown): Array<Record<string, unknown>> {
	return (Array.isArray(value) ? value : [value]).filter(isRecord);
}

function toSong(item: Record<string, unknown>): Song {
	return {
		id: text(item.id),
		title: text(item.title) || 'Untitled',
		artist: text(item.displayArtist) || text(item.artist),
		album: text(item.album),
		seconds: count(item.duration),
		coverId: text(item.coverArt),
	};
}

function toSongs(value: unknown): Array<Song> {
	return records(value)
		.filter((item) => item.isDir !== true && item.isVideo !== true)
		.map(toSong)
		.filter(({id}) => id !== '');
}

function toSongLists(value: unknown, kind: SongList['kind']): Array<SongList> {
	return records(value)
		.map((item) => ({
			id: text(item.id),
			kind,
			name: text(item.name) || text(item.album) || text(item.title) || 'Untitled',
			artist: kind === 'album' ? text(item.displayArtist) || text(item.artist) : '',
			songCount: count(item.songCount),
			coverId: text(item.coverArt),
		}))
		.filter(({id}) => id !== '');
}

function isThisComputer(host: string): boolean {
	return host === 'localhost' || host === '127.0.0.1' || host.endsWith('.localhost');
}

/** Turns what someone typed into an address to build requests on. */
export function readAddress(typed: string): string {
	const trimmed = typed.trim();
	const isLocal = isThisComputer((trimmed.split(/[/:]/u)[0] ?? '').toLowerCase());
	const withScheme = /^[a-z][a-z\d+.-]*:\/\//iu.test(trimmed) ? trimmed : `${isLocal ? 'http' : 'https'}://${trimmed}`;
	let url: URL;
	try {
		url = new URL(withScheme);
	} catch {
		throw new SubsonicError('That address does not look right. It should be like https://music.example.com');
	}
	if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isThisComputer(url.hostname))) {
		throw new SubsonicError(
			'Fluxer can only play from addresses that start with https://, or from http://localhost on this computer.',
		);
	}
	return `${url.origin}${url.pathname.replace(/\/+$/u, '').replace(/\/rest$/u, '')}`;
}

export function createAccount(address: string, username: string, password: string): SubsonicAccount {
	const salt = bytesToHex(crypto.getRandomValues(new Uint8Array(12)));
	return {
		address: readAddress(address),
		username: username.trim(),
		salt,
		token: bytesToHex(md5(utf8ToBytes(password + salt))),
	};
}

export function parseAccount(value: unknown): SubsonicAccount | null {
	if (!isRecord(value)) return null;
	const {address, username, salt, token} = value;
	if (typeof address !== 'string' || typeof username !== 'string') return null;
	if (typeof salt !== 'string' || typeof token !== 'string') return null;
	try {
		return readAddress(address) === address ? {address, username, salt, token} : null;
	} catch {
		return null;
	}
}

function describeError(error: unknown): string {
	const code = isRecord(error) ? Number(error.code) : 0;
	if (WRONG_LOGIN_CODES.includes(code)) {
		return 'The username or password is wrong. Codetta has its own app password, under Settings, Music apps.';
	}
	if (TOKEN_NOT_SUPPORTED_CODES.includes(code)) return 'This server does not support the way Fluxer signs in.';
	return (isRecord(error) && text(error.message)) || 'The music server could not do that.';
}

/** Talks to Codetta, Navidrome and other music servers that speak the Subsonic or OpenSubsonic API. */
export class SubsonicClient {
	constructor(private readonly account: SubsonicAccount) {}

	/** Holds the sign-in token, so it must never be shared or logged. */
	urlFor(endpoint: string, params: Record<string, string> = {}): string {
		const {address, username, salt, token} = this.account;
		const query = new URLSearchParams({
			u: username,
			t: token,
			s: salt,
			v: API_VERSION,
			c: CLIENT_NAME,
			f: 'json',
			...params,
		});
		return `${address}/rest/${endpoint}?${query}`;
	}

	streamUrl(songId: string): string {
		return this.urlFor('stream', {id: songId});
	}

	mp3Url(songId: string, bitrate: number): string {
		return this.urlFor('stream', {id: songId, format: 'mp3', maxBitRate: String(bitrate)});
	}

	coverUrl(coverId: string, size: number): string {
		return this.urlFor('getCoverArt', {id: coverId, size: String(size)});
	}

	async ping(): Promise<void> {
		await this.request('ping');
	}

	async listAlbums(order: string, offset: number, size: number): Promise<Array<SongList>> {
		const params = {type: order, offset: String(offset), size: String(size)};
		const {albumList2} = await this.request('getAlbumList2', params);
		return isRecord(albumList2) ? toSongLists(albumList2.album, 'album') : [];
	}

	async listPlaylists(): Promise<Array<SongList>> {
		const {playlists} = await this.request('getPlaylists');
		return isRecord(playlists) ? toSongLists(playlists.playlist, 'playlist') : [];
	}

	async listFavorites(): Promise<Array<Song>> {
		const {starred2} = await this.request('getStarred2');
		return isRecord(starred2) ? toSongs(starred2.song) : [];
	}

	async listSongs({id, kind}: SongList): Promise<Array<Song>> {
		if (kind === 'album') {
			const {album} = await this.request('getAlbum', {id});
			return isRecord(album) ? toSongs(album.song) : [];
		}
		const {playlist} = await this.request('getPlaylist', {id});
		return isRecord(playlist) ? toSongs(playlist.entry) : [];
	}

	async search(query: string): Promise<SearchResults> {
		const params = {query, artistCount: '0', albumCount: '12', songCount: '40'};
		const {searchResult3} = await this.request('search3', params);
		if (!isRecord(searchResult3)) return {albums: [], songs: []};
		return {albums: toSongLists(searchResult3.album, 'album'), songs: toSongs(searchResult3.song)};
	}

	/** Tells the server what is playing. A finished play counts towards the listening history. */
	async scrobble(songId: string, isFinished: boolean): Promise<void> {
		await this.request('scrobble', {id: songId, submission: String(isFinished)});
	}

	private async request(endpoint: string, params?: Record<string, string>): Promise<Record<string, unknown>> {
		let body: unknown;
		try {
			const response = await fetch(this.urlFor(endpoint, params), {
				credentials: 'omit',
				referrerPolicy: 'no-referrer',
				signal: AbortSignal.timeout(TIMEOUT_MS),
			});
			body = await response.json();
		} catch {
			throw new SubsonicError(
				'Could not reach the music server. Check the address, and that it is turned on for music apps.',
			);
		}
		const answer = isRecord(body) ? body['subsonic-response'] : null;
		if (!isRecord(answer)) throw new SubsonicError('Something answered at that address, but it is not a music server.');
		if (answer.status !== 'ok') throw new SubsonicError(describeError(answer.error));
		return answer;
	}
}
