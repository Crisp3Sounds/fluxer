// SPDX-License-Identifier: AGPL-3.0-or-later

import ModMusicPlayer from '@app/features/mods/engine/ModMusicPlayer';
import {
	packPiece,
	parseListenMessage,
	type SharedSong,
	shorten,
	unpackPiece,
} from '@app/features/mods/music/ListenMessages';
import {canListen, ListenPlayer} from '@app/features/mods/music/ListenPlayer';
import {cutMp3, type Mp3Chunk} from '@app/features/mods/music/Mp3Chunks';
import MusicServer from '@app/features/mods/music/MusicServer';
import type {Song} from '@app/features/mods/music/SubsonicClient';
import {CallLink, peopleInCall} from '@app/features/mods/quest/CallLink';
import {playerName} from '@app/features/mods/quest/TeamGame';
import Mods from '@app/features/mods/state/Mods';
import {Logger} from '@app/features/platform/utils/AppLogger';
import Relationships from '@app/features/relationship/state/Relationships';
import * as ToastCommands from '@app/features/ui/commands/ToastCommands';
import {getEffectiveAudioState} from '@app/features/voice/engine/VoiceEffectiveAudioState';
import {parseVoiceParticipantIdentity} from '@app/features/voice/utils/VoiceParticipantIdentity';
import {makeAutoObservable, observableRef, reaction, runInAction} from 'mobx';

const logger = new Logger('ListenTogether');
const TOPIC = 'fluxer-mods-listen';
const TICK_MS = 500;
const ANNOUNCE_MS = 3000;
const HOST_GONE_MS = 12_000;
const JOIN_AGAIN_MS = 5000;
const LISTENER_GONE_MS = 16_000;
const SEND_AHEAD_MS = 15_000;
const PIECES_PER_TICK = 8;
const LARGEST_PIECE = 12_000;
const BITRATE = 192;
const LONGEST_SECONDS = 2 * 60 * 60;
const PREPARE_NEXT_SECONDS = 30;
const JUMP_SECONDS = 2;
const HIGHEST_TAKE = 0xffffffff;

interface Listener {
	/** The next piece they need, or null when they should start at the current place. */
	next: number | null;
	seenAt: number;
}

export interface Host {
	identity: string;
	userId: string;
	song: SharedSong;
	seenAt: number;
}

interface SharedState {
	songId: string;
	take: number;
	seconds: number;
	at: number;
	isPlaying: boolean;
}

/**
 * Lets people in a call listen to what one of them plays. The app of the person sharing gets the song from their music
 * server and passes it on through the call, only to those who asked for it. Their sign-in never leaves their device.
 */
class ListenTogether {
	isAvailable = false;
	isSharing = false;
	problem = '';
	listenerCount = 0;
	hosts: ReadonlyMap<string, Host> = new Map();
	listeningTo: string | null = null;
	private link = new CallLink(TOPIC, {
		onOpen: () => this.handleOpen(),
		onClose: () => this.handleClose(),
		onMessage: (message, _senderId, identity) => this.receive(message, identity),
		onBytes: (bytes, identity) => this.receivePiece(bytes, identity),
	});
	private listeners = new Map<string, Listener>();
	private pieces = new Map<string, Promise<Array<Mp3Chunk> | null>>();
	private current: Array<Mp3Chunk> | null = null;
	private shared: SharedState | null = null;
	private announcedAt = 0;
	private isSending = false;
	private timer: ReturnType<typeof setInterval> | null = null;
	private player: ListenPlayer | null = null;
	private heardTake: number | null = null;
	private joinedAt = 0;

	constructor() {
		makeAutoObservable<
			this,
			| 'link'
			| 'listeners'
			| 'pieces'
			| 'current'
			| 'shared'
			| 'announcedAt'
			| 'isSending'
			| 'timer'
			| 'player'
			| 'heardTake'
			| 'joinedAt'
		>(
			this,
			{
				hosts: observableRef,
				link: false,
				listeners: false,
				pieces: false,
				current: false,
				shared: false,
				announcedAt: false,
				isSending: false,
				timer: false,
				player: false,
				heardTake: false,
				joinedAt: false,
			},
			{autoBind: true},
		);
		reaction(
			() => Mods.settings.shareMusicInCalls,
			(enabled) => {
				if (!enabled) this.stopSharing();
			},
		);
	}

	start(): () => void {
		return this.link.start();
	}

	get host(): Host | null {
		return this.listeningTo === null ? null : (this.hosts.get(this.listeningTo) ?? null);
	}

	startSharing(): void {
		if (!this.isAvailable || !MusicServer.isConnected || !Mods.settings.shareMusicInCalls) return;
		this.stopListening();
		this.isSharing = true;
		this.problem = '';
		Mods.setPlaysInCalls(true);
		this.tick();
	}

	stopSharing(): void {
		if (!this.isSharing) return;
		this.isSharing = false;
		this.problem = '';
		this.listenerCount = 0;
		this.listeners.clear();
		this.pieces.clear();
		this.current = null;
		this.shared = null;
		Mods.setPlaysInCalls(false);
		this.link.send({kind: 'stopped'});
	}

	listen(identity: string): void {
		if (!this.isAvailable || !this.hosts.has(identity) || this.listeningTo === identity) return;
		if (!canListen()) {
			ToastCommands.error('Listening together does not work in this browser. Try the desktop app.');
			return;
		}
		this.stopListening();
		this.stopSharing();
		if (Mods.settings.musicPlaying) Mods.togglePlaying();
		this.listeningTo = identity;
		this.player = new ListenPlayer(() =>
			getEffectiveAudioState().effectiveDeaf ? 0 : Math.min(1, (Mods.settings.volume / 100) ** 2),
		);
		this.join(true);
	}

	stopListening(): void {
		if (this.listeningTo !== null) this.link.send({kind: 'leave'}, [this.listeningTo]);
		this.forgetPlayer();
	}

	private forgetPlayer(): void {
		this.player?.stop();
		this.player = null;
		this.heardTake = null;
		this.listeningTo = null;
	}

	private handleOpen(): void {
		this.isAvailable = true;
		this.timer ??= setInterval(() => this.tick(), TICK_MS);
		this.announcedAt = 0;
		// A lost connection may have taken some pieces with it.
		if (this.listeningTo !== null) this.join(true);
	}

	private handleClose(): void {
		if (this.timer) clearInterval(this.timer);
		this.timer = null;
		this.forgetPlayer();
		this.stopSharing();
		this.isAvailable = false;
		this.hosts = new Map();
	}

	private join(startOver: boolean): void {
		if (this.listeningTo === null) return;
		this.joinedAt = Date.now();
		if (startOver) this.heardTake = null;
		this.link.send({kind: 'join', startOver}, [this.listeningTo]);
	}

	private tick(): void {
		const now = Date.now();
		const present = [...this.hosts].filter(([, {seenAt}]) => now - seenAt < HOST_GONE_MS);
		if (present.length !== this.hosts.size) this.hosts = new Map(present);
		if (this.listeningTo !== null) {
			if (!this.hosts.has(this.listeningTo)) this.forgetPlayer();
			else if (now - this.joinedAt >= JOIN_AGAIN_MS) this.join(false);
		}
		if (this.isSharing) this.share(now);
	}

	private receive(message: unknown, identity: string): void {
		const parsed = parseListenMessage(message);
		const {userId} = parseVoiceParticipantIdentity(identity);
		if (!parsed || !userId || Relationships.isBlocked(userId)) return;
		if (parsed.kind === 'join' || parsed.kind === 'leave') {
			this.receiveListener(identity, parsed.kind === 'join' ? parsed.startOver : null);
			return;
		}
		const hosts = new Map(this.hosts);
		const isNew = !hosts.has(identity);
		if (parsed.kind === 'stopped') hosts.delete(identity);
		else hosts.set(identity, {identity, userId, song: parsed.song, seenAt: Date.now()});
		this.hosts = hosts;
		if (parsed.kind === 'stopped') {
			if (this.listeningTo === identity) this.forgetPlayer();
			return;
		}
		if (isNew) ToastCommands.success(`${playerName(userId)} is sharing music. Open Music in the call to listen.`);
		if (this.listeningTo === identity) this.follow(parsed.song);
	}

	private receiveListener(identity: string, startOver: boolean | null): void {
		if (!this.isSharing) return;
		if (startOver === null) {
			this.listeners.delete(identity);
		} else {
			const known = this.listeners.get(identity);
			if (!known || startOver) this.announcedAt = 0;
			this.listeners.set(identity, {next: startOver ? null : (known?.next ?? null), seenAt: Date.now()});
		}
		this.listenerCount = this.listeners.size;
	}

	private follow({take, positionMs, isPlaying}: SharedSong): void {
		if (this.heardTake !== take) {
			this.heardTake = take;
			this.player?.begin();
		}
		this.player?.follow(positionMs / 1000, isPlaying);
	}

	private receivePiece(bytes: Uint8Array, identity: string): void {
		if (identity !== this.listeningTo || !this.player) return;
		const piece = unpackPiece(bytes);
		if (!piece || piece.take !== this.heardTake) return;
		if (!this.player.add(piece)) this.join(true);
	}

	private share(now: number): void {
		const playing = ModMusicPlayer.nowPlaying();
		const song = MusicServer.currentSong;
		const people = peopleInCall();
		for (const [identity, {seenAt}] of this.listeners) {
			const hasLeft = !people.has(parseVoiceParticipantIdentity(identity).userId);
			if (hasLeft || now - seenAt > LISTENER_GONE_MS) this.listeners.delete(identity);
		}
		this.listenerCount = this.listeners.size;
		if (!song) {
			this.problem = 'Pick a song from your music server to share it.';
			if (this.shared) this.link.send({kind: 'stopped'});
			this.shared = null;
			return;
		}
		const isOnSong = playing?.trackId === Mods.currentTrack?.id;
		const seconds = isOnSong ? (playing?.seconds ?? 0) : 0;
		const isPlaying = isOnSong && playing?.isPlaying === true;
		const hasChanged = this.noteState(song, seconds, isPlaying, now);
		if (hasChanged || now - this.announcedAt >= ANNOUNCE_MS) this.announce(song, now);
		if (song.seconds - seconds < PREPARE_NEXT_SECONDS) this.prepareNext();
		void this.sendPieces();
	}

	/** Returns whether the others need to hear about it right away. */
	private noteState(song: Song, seconds: number, isPlaying: boolean, now: number): boolean {
		const before = this.shared;
		const passed = before ? (now - before.at) / 1000 : 0;
		const moved = before ? seconds - before.seconds : 0;
		const isSameSong = before?.songId === song.id;
		const isSameTake = isSameSong && moved > -JUMP_SECONDS && moved < passed + JUMP_SECONDS;
		const take = before ? before.take + (isSameTake ? 0 : 1) : now % HIGHEST_TAKE;
		this.shared = {songId: song.id, take, seconds, at: now, isPlaying};
		if (!isSameTake) for (const listener of this.listeners.values()) listener.next = null;
		if (!isSameSong) this.loadCurrent(song);
		return !isSameTake || before?.isPlaying !== isPlaying;
	}

	private announce({title, artist, seconds: length}: Song, now: number): void {
		if (!this.shared) return;
		const {take, seconds, isPlaying} = this.shared;
		this.announcedAt = now;
		const provider = MusicServer.providerLabel;
		const song: SharedSong = {
			take,
			title: shorten(title),
			artist: shorten(artist),
			...(provider ? {provider: shorten(provider)} : {}),
			lengthMs: Math.round(length * 1000),
			positionMs: Math.round(seconds * 1000),
			isPlaying,
		};
		this.link.send({kind: 'song', song});
	}

	private loadCurrent(song: Song): void {
		this.current = null;
		this.problem = '';
		void this.load(song).then((pieces) => {
			if (this.shared?.songId !== song.id) return;
			runInAction(() => {
				this.current = pieces;
				this.problem = pieces
					? ''
					: 'This song could not be turned into MP3, so the others cannot hear it. In Codetta, check that converting is on under Settings, Music apps.';
			});
		});
	}

	private prepareNext(): void {
		const source = Mods.nextTrack?.source;
		if (source?.kind === 'server') void this.load(source.song);
	}

	private load(song: Song): Promise<Array<Mp3Chunk> | null> {
		const known = this.pieces.get(song.id);
		if (known) return known;
		const loading = this.fetchPieces(song);
		this.pieces.set(song.id, loading);
		// Only the song that plays and the one after it are kept.
		for (const id of [...this.pieces.keys()].slice(0, -2)) {
			if (id !== this.shared?.songId) this.pieces.delete(id);
		}
		return loading;
	}

	private async fetchPieces(song: Song): Promise<Array<Mp3Chunk> | null> {
		const {client} = MusicServer;
		if (!client || song.seconds > LONGEST_SECONDS) return null;
		try {
			const response = await fetch(client.mp3Url(song.id, BITRATE), {
				credentials: 'omit',
				referrerPolicy: 'no-referrer',
			});
			return response.ok ? cutMp3(new Uint8Array(await response.arrayBuffer()), LARGEST_PIECE) : null;
		} catch {
			logger.warn('Failed to get a song to share');
			this.pieces.delete(song.id);
			return null;
		}
	}

	/** Everyone who needs the same piece gets it in one message. */
	private async sendPieces(): Promise<void> {
		if (this.isSending) return;
		this.isSending = true;
		try {
			for (let sent = 0; sent < PIECES_PER_TICK; sent++) {
				const {current, shared} = this;
				if (!current || !shared) return;
				const startMs = shared.seconds * 1000;
				let lowest = Number.POSITIVE_INFINITY;
				for (const listener of this.listeners.values()) {
					listener.next ??= Math.max(
						0,
						current.findIndex(({endMs}) => endMs > startMs),
					);
					lowest = Math.min(lowest, listener.next);
				}
				const piece = current[lowest];
				if (!piece || piece.startMs > startMs + SEND_AHEAD_MS) return;
				const receivers: Array<string> = [];
				for (const [identity, listener] of this.listeners) {
					if (listener.next !== lowest) continue;
					listener.next += 1;
					receivers.push(identity);
				}
				await this.link.sendBytes(packPiece({...piece, take: shared.take}), receivers);
			}
		} finally {
			this.isSending = false;
		}
	}
}

export default new ListenTogether();
