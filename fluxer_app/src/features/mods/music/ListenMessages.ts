// SPDX-License-Identifier: AGPL-3.0-or-later

import {isRecord} from '@fluxer/record_utils/src/RecordGuards';

const PIECE_KIND = 1;
const PIECE_HEADER_BYTES = 13;
const LONGEST_TEXT = 200;
const LONGEST_MS = 24 * 60 * 60 * 1000;
const HIGHEST_TAKE = 0xffffffff;

/** What someone in the call is sharing right now. */
export interface SharedSong {
	/** Goes up when another song starts, or when they jump to another place in it. */
	take: number;
	title: string;
	artist: string;
	provider?: string;
	lengthMs: number;
	positionMs: number;
	isPlaying: boolean;
}

export type ListenMessage =
	| {kind: 'song'; song: SharedSong}
	| {kind: 'stopped'}
	| {kind: 'join'; startOver: boolean}
	| {kind: 'leave'};

export interface Piece {
	take: number;
	startMs: number;
	endMs: number;
	bytes: Uint8Array<ArrayBuffer>;
}

function isWhole(value: unknown, max: number): value is number {
	return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max;
}

export function shorten(value: string): string {
	return Array.from(value).slice(0, LONGEST_TEXT).join('');
}

export function parseListenMessage(value: unknown): ListenMessage | null {
	if (!isRecord(value)) return null;
	if (value.kind === 'stopped' || value.kind === 'leave') return {kind: value.kind};
	if (value.kind === 'join') return {kind: 'join', startOver: value.startOver === true};
	if (value.kind !== 'song' || !isRecord(value.song)) return null;
	const {take, title, artist, provider, lengthMs, positionMs, isPlaying} = value.song;
	if (!isWhole(take, HIGHEST_TAKE) || !isWhole(lengthMs, LONGEST_MS) || !isWhole(positionMs, LONGEST_MS)) return null;
	if (typeof title !== 'string' || typeof artist !== 'string' || typeof isPlaying !== 'boolean') return null;
	if (provider !== undefined && typeof provider !== 'string') return null;
	return {
		kind: 'song',
		song: {
			take,
			title: shorten(title),
			artist: shorten(artist),
			...(provider ? {provider: shorten(provider)} : {}),
			lengthMs,
			positionMs,
			isPlaying,
		},
	};
}

export function packPiece({
	take,
	startMs,
	endMs,
	bytes,
}: Omit<Piece, 'bytes'> & {bytes: Uint8Array}): Uint8Array<ArrayBuffer> {
	const packed = new Uint8Array(PIECE_HEADER_BYTES + bytes.length);
	const view = new DataView(packed.buffer);
	view.setUint8(0, PIECE_KIND);
	view.setUint32(1, take);
	view.setUint32(5, startMs);
	view.setUint32(9, endMs);
	packed.set(bytes, PIECE_HEADER_BYTES);
	return packed;
}

export function unpackPiece(packed: Uint8Array): Piece | null {
	if (packed.length <= PIECE_HEADER_BYTES || packed[0] !== PIECE_KIND) return null;
	const view = new DataView(packed.buffer, packed.byteOffset, packed.byteLength);
	const startMs = view.getUint32(5);
	const endMs = view.getUint32(9);
	if (endMs <= startMs || endMs > LONGEST_MS) return null;
	return {take: view.getUint32(1), startMs, endMs, bytes: new Uint8Array(packed.subarray(PIECE_HEADER_BYTES))};
}
