// SPDX-License-Identifier: AGPL-3.0-or-later

const BITRATES_V1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const BITRATES_V2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const SAMPLE_RATES = [44_100, 48_000, 32_000];
const VERSION_1 = 3;
/** By MPEG version: 2.5, not used, 2 and 1. */
const RATE_DIVIDERS = [4, 1, 2, 1];
const LAYER_3 = 1;
const MONO = 3;
const HEADER_BYTES = 4;
const ID3_HEADER_BYTES = 10;
const FEWEST_FRAMES = 10;
const INFO_TAGS = ['Xing', 'Info', 'VBRI'];

interface Frame {
	size: number;
	ms: number;
	/** Where a frame that only describes the file keeps its tag. */
	infoAt: number;
}

/** A piece of a song that starts and ends on whole MP3 frames. */
export interface Mp3Chunk {
	startMs: number;
	endMs: number;
	bytes: Uint8Array;
}

function readFrame(data: Uint8Array, at: number): Frame | null {
	const [a = 0, b = 0, c = 0, d = 0] = data.subarray(at, at + HEADER_BYTES);
	if (a !== 0xff || (b & 0xe0) !== 0xe0) return null;
	const version = (b >> 3) & 3;
	if (version === 1 || ((b >> 1) & 3) !== LAYER_3) return null;
	const isFull = version === VERSION_1;
	const bitrate = (isFull ? BITRATES_V1 : BITRATES_V2)[c >> 4];
	const baseRate = SAMPLE_RATES[(c >> 2) & 3];
	if (!bitrate || !baseRate) return null;
	const rate = baseRate / (RATE_DIVIDERS[version] ?? 1);
	const samples = isFull ? 1152 : 576;
	const isMono = d >> 6 === MONO;
	const [monoInfo, stereoInfo] = isFull ? [17, 32] : [9, 17];
	return {
		size: Math.floor((samples * bitrate * 125) / rate) + ((c >> 1) & 1),
		ms: (samples * 1000) / rate,
		infoAt: HEADER_BYTES + (isMono ? monoInfo : stereoInfo),
	};
}

function readTag(data: Uint8Array, at: number, length: number): string {
	return String.fromCharCode(...data.subarray(at, at + length));
}

function skipId3(data: Uint8Array): number {
	if (readTag(data, 0, 3) !== 'ID3') return 0;
	const [a = 0, b = 0, c = 0, d = 0] = data.subarray(6, ID3_HEADER_BYTES);
	return ID3_HEADER_BYTES + ((a << 21) | (b << 14) | (c << 7) | d);
}

/** Cuts an MP3 file into pieces of at most `maxBytes`, or gives null when it is not an MP3 file. */
export function cutMp3(data: Uint8Array, maxBytes: number): Array<Mp3Chunk> | null {
	const chunks: Array<Mp3Chunk> = [];
	let at = skipId3(data);
	let ms = 0;
	let frames = 0;
	let start = at;
	let startMs = 0;
	const finish = (): void => {
		if (at > start) {
			chunks.push({startMs: Math.round(startMs), endMs: Math.round(ms), bytes: data.subarray(start, at)});
		}
		start = at;
		startMs = ms;
	};
	while (at + HEADER_BYTES <= data.length) {
		const frame = readFrame(data, at);
		const next = frame ? at + frame.size : 0;
		// A real frame is followed by another one, or by the end of the file.
		if (!frame || (next + HEADER_BYTES <= data.length && frames < 2 && !readFrame(data, next))) {
			finish();
			at += 1;
			start = at;
			continue;
		}
		if (next > data.length) break;
		const isInfo = frames === 0 && INFO_TAGS.includes(readTag(data, at + frame.infoAt, 4));
		if (isInfo) {
			at = next;
			start = at;
			continue;
		}
		if (next - start > maxBytes) finish();
		at = next;
		ms += frame.ms;
		frames += 1;
	}
	finish();
	return frames < FEWEST_FRAMES ? null : chunks;
}
