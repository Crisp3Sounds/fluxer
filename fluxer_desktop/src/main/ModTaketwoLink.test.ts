// SPDX-License-Identifier: AGPL-3.0-or-later

import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import {findTaketwo, readWindows, TaketwoLink} from '@electron/main/ModTaketwoLink';
import type {ModTaketwoEvent} from '@fluxer/desktop_ipc/src/ModTaketwoContract';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

let folder: string;
let server: net.Server | null = null;
let client: net.Socket | null = null;
let link: TaketwoLink | null = null;
const events: Array<ModTaketwoEvent> = [];
const asked: Array<unknown> = [];

function tell(message: Record<string, unknown>): void {
	client?.write(`${JSON.stringify(message)}\n`);
}

function listen(): Promise<void> {
	server = net.createServer((socket) => {
		client = socket;
		tell({event: 'state', version: '1.4.0', state: 'idle', seconds: 0});
		socket.on('data', (data) => {
			for (const line of data.toString().trim().split('\n')) {
				const message = JSON.parse(line) as {do: string; id: number};
				asked.push(message);
				if (message.do === 'windows') tell({event: 'windows', windows: [{id: 7, title: 'Deadlock', app: 'deadlock'}]});
			}
		});
	});
	return new Promise((resolve) => server?.listen(path.join(folder, 'pipe'), resolve));
}

function makeLink(start: (program: string) => void = () => {}): TaketwoLink {
	link = new TaketwoLink({
		pipe: path.join(folder, 'pipe'),
		addressFile: path.join(folder, 'app.json'),
		start,
		onEvent: (event) => events.push(event),
	});
	return link;
}

beforeEach(() => {
	folder = fs.mkdtempSync(path.join(os.tmpdir(), 'taketwo-'));
	events.length = 0;
	asked.length = 0;
});

afterEach(async () => {
	await link?.setEnabled(false);
	client?.destroy();
	await new Promise((resolve) => (server ? server.close(resolve) : resolve(null)));
	server = null;
	client = null;
	fs.rmSync(folder, {recursive: true, force: true});
});

describe('controlling Taketwo', () => {
	it('follows what Taketwo is doing and passes commands on', async () => {
		await listen();
		const taketwo = makeLink();
		await taketwo.setEnabled(true);
		await vi.waitFor(() =>
			expect(events.at(-1)).toMatchObject({type: 'state', state: {connected: true, installed: true, version: '1.4.0'}}),
		);
		expect(await taketwo.command('full', 0)).toBe(true);
		expect(await taketwo.listWindows()).toEqual([{id: 7, title: 'Deadlock', app: 'deadlock'}]);
		expect(asked).toEqual([
			{do: 'full', id: 0},
			{do: 'windows', id: 0},
		]);
		tell({event: 'state', version: '1.4.0', state: 'recording', seconds: 2});
		await vi.waitFor(() => expect(events.at(-1)).toMatchObject({state: {recording: 'recording', seconds: 2}}));
	});

	it('only reads clips that Taketwo announced', async () => {
		await listen();
		const clip = path.join(folder, 'My clip.mp4');
		fs.writeFileSync(clip, 'video');
		fs.writeFileSync(path.join(folder, 'secrets.txt'), 'no');
		const taketwo = makeLink();
		await taketwo.setEnabled(true);
		await vi.waitFor(() => expect(client).not.toBeNull());
		tell({event: 'saved', file: path.join(folder, 'secrets.txt'), seconds: 1, started: true});
		tell({event: 'saved', file: clip, seconds: 5.5, started: true});
		await vi.waitFor(() => expect(events.some((event) => event.type === 'saved')).toBe(true));
		const saved = events.filter((event) => event.type === 'saved');
		expect(saved).toEqual([
			{type: 'saved', startedHere: true, clip: {id: 1, name: 'My clip.mp4', bytes: 5, seconds: 5.5}},
		]);
		expect(Buffer.from((await taketwo.readClip(1)) ?? []).toString()).toBe('video');
		expect(await taketwo.readClip(2)).toBeNull();
	});

	it('starts Taketwo when it is not running', async () => {
		const program = path.join(folder, 'Taketwo.exe');
		fs.writeFileSync(program, '');
		fs.writeFileSync(path.join(folder, 'app.json'), JSON.stringify({path: program}));
		const started: Array<string> = [];
		const taketwo = makeLink((found) => {
			started.push(found);
			void listen();
		});
		expect(await taketwo.setEnabled(true)).toMatchObject({installed: true, connected: false});
		expect(await taketwo.command('area', 0)).toBe(true);
		expect(started).toEqual([program]);
	});

	it('does nothing while turned off or not installed', async () => {
		const taketwo = makeLink(() => {
			throw new Error('nothing should start');
		});
		expect(await taketwo.command('full', 0)).toBe(false);
		await taketwo.setEnabled(true);
		expect(await taketwo.command('full', 0)).toBe(false);
	});

	it('ignores an address that is not Taketwo', async () => {
		const other = path.join(folder, 'other.exe');
		const note = path.join(folder, 'app.json');
		fs.writeFileSync(other, '');
		fs.writeFileSync(note, JSON.stringify({path: other}));
		expect(await findTaketwo(note)).toBeNull();
		fs.writeFileSync(note, JSON.stringify({path: 'Taketwo.exe'}));
		expect(await findTaketwo(note)).toBeNull();
	});

	it('skips window entries that make no sense', () => {
		expect(readWindows([{id: 'a', title: 'x'}, {id: 3}, null, {id: 4, title: 'Notes'}])).toEqual([
			{id: 4, title: 'Notes', app: ''},
		]);
	});
});
