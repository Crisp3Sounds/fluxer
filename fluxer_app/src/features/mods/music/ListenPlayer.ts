// SPDX-License-Identifier: AGPL-3.0-or-later

import type {Piece} from '@app/features/mods/music/ListenMessages';

const MP3_TYPE = 'audio/mpeg';
const TICK_MS = 250;
const JUMP_SECONDS = 1;
const CLOSE_ENOUGH_SECONDS = 0.08;
const FASTEST_CATCH_UP = 0.04;
const KEPT_BEHIND_SECONDS = 10;
const TIDY_AFTER_SECONDS = 30;

export function canListen(): boolean {
	return typeof MediaSource !== 'undefined' && MediaSource.isTypeSupported(MP3_TYPE);
}

/** Plays a song that arrives in pieces, and stays at the same place as the person sharing it. */
export class ListenPlayer {
	private readonly audio = new Audio();
	private readonly timer = setInterval(() => this.tick(), TICK_MS);
	private source: MediaSource | null = null;
	private buffer: SourceBuffer | null = null;
	private objectUrl = '';
	private waiting: Array<Piece> = [];
	private endMs: number | null = null;
	private hasPieces = false;
	private position = {seconds: 0, at: 0, isPlaying: false};

	constructor(private readonly volume: () => number) {}

	/** Gets ready for another song, or for another place in the same one. */
	begin(): void {
		this.release();
		const source = new MediaSource();
		this.source = source;
		this.objectUrl = URL.createObjectURL(source);
		source.addEventListener('sourceopen', () => {
			if (this.source !== source || this.buffer) return;
			this.buffer = source.addSourceBuffer(MP3_TYPE);
			this.buffer.addEventListener('updateend', () => this.appendNext());
			this.appendNext();
		});
		this.audio.src = this.objectUrl;
	}

	/** Returns false when a piece before this one is missing. */
	add(piece: Piece): boolean {
		if (this.endMs !== null && piece.startMs < this.endMs) return true;
		if (this.endMs !== null && piece.startMs !== this.endMs) return false;
		this.endMs = piece.endMs;
		this.waiting.push(piece);
		this.appendNext();
		return true;
	}

	follow(seconds: number, isPlaying: boolean): void {
		this.position = {seconds, at: performance.now(), isPlaying};
		this.tick();
	}

	stop(): void {
		clearInterval(this.timer);
		this.release();
	}

	private release(): void {
		this.audio.pause();
		this.audio.removeAttribute('src');
		if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
		this.objectUrl = '';
		this.source = null;
		this.buffer = null;
		this.waiting = [];
		this.endMs = null;
		this.hasPieces = false;
	}

	private appendNext(): void {
		const {buffer, audio} = this;
		if (!buffer || buffer.updating || this.source?.readyState !== 'open') return;
		if (buffer.buffered.length > 0 && audio.currentTime - buffer.buffered.start(0) > TIDY_AFTER_SECONDS) {
			buffer.remove(0, audio.currentTime - KEPT_BEHIND_SECONDS);
			return;
		}
		const piece = this.waiting.shift();
		if (!piece) return;
		if (!this.hasPieces) buffer.timestampOffset = piece.startMs / 1000;
		this.hasPieces = true;
		buffer.appendBuffer(piece.bytes);
	}

	private tick(): void {
		const {audio, position} = this;
		audio.volume = this.volume();
		if (!position.isPlaying) {
			if (!audio.paused) audio.pause();
			return;
		}
		const target = position.seconds + (performance.now() - position.at) / 1000;
		if (!this.has(target)) return;
		const behind = target - audio.currentTime;
		if (Math.abs(behind) > JUMP_SECONDS) {
			audio.currentTime = target;
			audio.playbackRate = 1;
		} else {
			const isClose = Math.abs(behind) < CLOSE_ENOUGH_SECONDS;
			audio.playbackRate = isClose ? 1 : 1 + Math.min(FASTEST_CATCH_UP, Math.max(-FASTEST_CATCH_UP, behind / 5));
		}
		// It may be stopped by the browser between two songs. The next tick tries again.
		if (audio.paused) audio.play().catch(() => {});
	}

	private has(seconds: number): boolean {
		const ranges = this.buffer?.buffered;
		if (!ranges) return false;
		for (let index = 0; index < ranges.length; index++) {
			if (seconds >= ranges.start(index) && seconds < ranges.end(index)) return true;
		}
		return false;
	}
}
