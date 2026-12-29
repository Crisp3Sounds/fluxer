// SPDX-License-Identifier: AGPL-3.0-or-later

import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import type {
	ModTaketwoClip,
	ModTaketwoCommand,
	ModTaketwoEvent,
	ModTaketwoRecording,
	ModTaketwoState,
	ModTaketwoWindow,
} from '@fluxer/desktop_ipc/src/ModTaketwoContract';
import {isObjectLike as isRecord} from '@fluxer/record_utils/src/RecordGuards';

const LONGEST_LINE = 256 * 1024;
const RETRY_MS = 4_000;
const ANSWER_MS = 4_000;
const START_MS = 20_000;
const CLIPS_KEPT = 10;
const LARGEST_CLIP = 1024 ** 3;
const CLIP_TYPES: ReadonlySet<string> = new Set([
	'.mp4',
	'.mkv',
	'.mov',
	'.webm',
	'.avi',
	'.wmv',
	'.gif',
	'.webp',
	'.mp3',
	'.m4a',
	'.wav',
]);
const RECORDING_STATES: ReadonlySet<string> = new Set(['idle', 'busy', 'recording', 'paused']);

export interface TaketwoLinkOptions {
	/** The named pipe Taketwo listens on. */
	pipe: string;
	/** The note Taketwo leaves about where it is installed. */
	addressFile: string;
	start: (program: string) => void;
	onEvent: (event: ModTaketwoEvent) => void;
}

function readSeconds(value: unknown): number {
	return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

/** Where Taketwo is, or null when the note is missing or points at something else. */
export async function findTaketwo(addressFile: string): Promise<string | null> {
	try {
		const note: unknown = JSON.parse(await fs.promises.readFile(addressFile, 'utf8'));
		if (!isRecord(note) || typeof note.path !== 'string') return null;
		const program = path.normalize(note.path);
		if (!path.isAbsolute(program) || program.startsWith('\\\\')) return null;
		if (path.basename(program).toLowerCase() !== 'taketwo.exe') return null;
		return (await fs.promises.stat(program)).isFile() ? program : null;
	} catch {
		return null;
	}
}

/** Talks to Taketwo over its pipe, one line of JSON per message, and connects again whenever it comes back. */
export class TaketwoLink {
	private enabled = false;
	private socket: net.Socket | null = null;
	private connected = false;
	private retry: ReturnType<typeof setTimeout> | null = null;
	private waiting = new Set<() => void>();
	private windowsAnswer: ((windows: Array<ModTaketwoWindow>) => void) | null = null;
	private clips = new Map<number, string>();
	private nextClip = 1;
	private state: ModTaketwoState = {installed: false, connected: false, version: null, recording: 'idle', seconds: 0};

	constructor(private readonly options: TaketwoLinkOptions) {}

	async setEnabled(enabled: boolean): Promise<ModTaketwoState> {
		this.enabled = enabled;
		if (enabled) this.connect();
		else this.disconnect();
		await this.refreshInstalled();
		return this.state;
	}

	async command(command: ModTaketwoCommand, id: number): Promise<boolean> {
		if (!this.enabled || !(await this.reach())) return false;
		this.send({do: command, id});
		return true;
	}

	async listWindows(): Promise<Array<ModTaketwoWindow>> {
		if (!this.enabled || !(await this.reach())) return [];
		return await new Promise((resolve) => {
			const finish = (windows: Array<ModTaketwoWindow>): void => {
				clearTimeout(timer);
				if (this.windowsAnswer === finish) this.windowsAnswer = null;
				resolve(windows);
			};
			const timer = setTimeout(() => finish([]), ANSWER_MS);
			this.windowsAnswer?.([]);
			this.windowsAnswer = finish;
			this.send({do: 'windows', id: 0});
		});
	}

	/** Takes a clip's number, never a path, so nothing but finished clips can be read this way. */
	async readClip(id: number): Promise<Uint8Array | null> {
		const file = this.clips.get(id);
		if (file === undefined) return null;
		try {
			return (await fs.promises.stat(file)).size > LARGEST_CLIP ? null : await fs.promises.readFile(file);
		} catch {
			return null;
		}
	}

	private async reach(): Promise<boolean> {
		if (this.connected) return true;
		const program = await findTaketwo(this.options.addressFile);
		if (program === null) {
			await this.refreshInstalled();
			return false;
		}
		this.options.start(program);
		return await new Promise((resolve) => {
			const hurry = setInterval(() => this.connect(), 300);
			const finish = (): void => {
				clearInterval(hurry);
				clearTimeout(timer);
				this.waiting.delete(finish);
				resolve(this.connected);
			};
			const timer = setTimeout(finish, START_MS);
			this.waiting.add(finish);
		});
	}

	private connect(): void {
		if (!this.enabled || this.socket) return;
		if (this.retry) clearTimeout(this.retry);
		this.retry = null;
		const socket = net.connect(this.options.pipe);
		this.socket = socket;
		let pending = '';
		socket.setEncoding('utf8');
		socket.on('connect', () => {
			this.connected = true;
			this.update({installed: true, connected: true});
			for (const finish of [...this.waiting]) finish();
		});
		socket.on('data', (chunk: string) => {
			pending += chunk;
			const lines = pending.split('\n');
			pending = lines.pop() ?? '';
			if (pending.length > LONGEST_LINE) socket.destroy();
			for (const line of lines) void this.receive(line);
		});
		// Taketwo not running shows up here too, and is no more than a reason to try again later.
		socket.on('error', () => {});
		socket.on('close', () => {
			if (this.socket !== socket) return;
			this.socket = null;
			const wasConnected = this.connected;
			this.connected = false;
			if (wasConnected) this.update({connected: false, recording: 'idle', seconds: 0});
			if (this.enabled) this.retry = setTimeout(() => this.connect(), RETRY_MS);
		});
	}

	private disconnect(): void {
		if (this.retry) clearTimeout(this.retry);
		this.retry = null;
		const socket = this.socket;
		this.socket = null;
		this.connected = false;
		socket?.destroy();
		this.state = {...this.state, connected: false, recording: 'idle', seconds: 0};
	}

	private send(message: {do: string; id: number}): void {
		this.socket?.write(`${JSON.stringify(message)}\n`);
	}

	private update(changes: Partial<ModTaketwoState>): void {
		this.state = {...this.state, ...changes};
		this.options.onEvent({type: 'state', state: this.state});
	}

	private async refreshInstalled(): Promise<void> {
		const found = (await findTaketwo(this.options.addressFile)) !== null;
		// Taketwo may have connected during the look, which settles it.
		this.state = {...this.state, installed: this.connected || found};
	}

	private async receive(line: string): Promise<void> {
		let message: unknown;
		try {
			message = JSON.parse(line);
		} catch {
			return;
		}
		if (!isRecord(message)) return;
		switch (message.event) {
			case 'state':
				this.update({
					version: typeof message.version === 'string' ? message.version.slice(0, 20) : null,
					recording: RECORDING_STATES.has(String(message.state)) ? (message.state as ModTaketwoRecording) : 'idle',
					seconds: readSeconds(message.seconds),
				});
				return;
			case 'windows':
				this.windowsAnswer?.(readWindows(message.windows));
				return;
			case 'problem':
				if (typeof message.text === 'string') {
					this.options.onEvent({type: 'problem', text: message.text.slice(0, 300)});
				}
				return;
			case 'saved':
			case 'send': {
				const clip = await this.rememberClip(message.file, readSeconds(message.seconds));
				if (clip === null) return;
				if (message.event === 'send') this.options.onEvent({type: 'send', clip});
				else this.options.onEvent({type: 'saved', clip, startedHere: message.started === true});
			}
		}
	}

	private async rememberClip(file: unknown, seconds: number): Promise<ModTaketwoClip | null> {
		if (typeof file !== 'string' || !path.isAbsolute(file)) return null;
		if (!CLIP_TYPES.has(path.extname(file).toLowerCase())) return null;
		try {
			const stat = await fs.promises.stat(file);
			if (!stat.isFile()) return null;
			const id = this.nextClip++;
			this.clips.set(id, file);
			for (const old of [...this.clips.keys()].slice(0, -CLIPS_KEPT)) this.clips.delete(old);
			return {id, name: path.basename(file), bytes: stat.size, seconds};
		} catch {
			return null;
		}
	}
}

export function readWindows(value: unknown): Array<ModTaketwoWindow> {
	if (!Array.isArray(value)) return [];
	return value.slice(0, 40).flatMap((entry: unknown) => {
		if (!isRecord(entry) || typeof entry.id !== 'number' || !Number.isSafeInteger(entry.id)) return [];
		if (typeof entry.title !== 'string') return [];
		return [
			{
				id: entry.id,
				title: entry.title.slice(0, 100),
				app: typeof entry.app === 'string' ? entry.app.slice(0, 60) : '',
			},
		];
	});
}
