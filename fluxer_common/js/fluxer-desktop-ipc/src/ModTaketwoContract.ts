// SPDX-License-Identifier: AGPL-3.0-or-later

/** Taketwo is a separate screen recorder. Fluxer can start and stop it, and add its finished clips to a chat. */
export const MOD_TAKETWO_CHANNELS = Object.freeze({
	setEnabled: 'mod-taketwo:set-enabled',
	command: 'mod-taketwo:command',
	listWindows: 'mod-taketwo:list-windows',
	readClip: 'mod-taketwo:read-clip',
	openDownloadPage: 'mod-taketwo:open-download-page',
	event: 'mod-taketwo:event',
} as const);

export type ModTaketwoRecording = 'idle' | 'busy' | 'recording' | 'paused';
export type ModTaketwoCommand = 'full' | 'area' | 'window' | 'stop' | 'pause' | 'open';

export interface ModTaketwoState {
	/** Whether this computer has a copy of Taketwo that can be controlled. */
	readonly installed: boolean;
	readonly connected: boolean;
	readonly version: string | null;
	readonly recording: ModTaketwoRecording;
	/** How long the recording was when this was sent. */
	readonly seconds: number;
}

export interface ModTaketwoWindow {
	readonly id: number;
	readonly title: string;
	readonly app: string;
}

export interface ModTaketwoClip {
	readonly id: number;
	readonly name: string;
	readonly bytes: number;
	readonly seconds: number;
}

export type ModTaketwoEvent =
	| {readonly type: 'state'; readonly state: ModTaketwoState}
	| {readonly type: 'saved'; readonly clip: ModTaketwoClip; readonly startedHere: boolean}
	/** Someone pressed "Send to Fluxer" in Taketwo. */
	| {readonly type: 'send'; readonly clip: ModTaketwoClip}
	| {readonly type: 'problem'; readonly text: string};

export interface ModTaketwoAPI {
	setEnabled: (enabled: boolean) => Promise<ModTaketwoState>;
	/** Starts Taketwo first when it isn't running. Resolves to false when it can't be reached. */
	command: (command: ModTaketwoCommand, windowId?: number) => Promise<boolean>;
	listWindows: () => Promise<ReadonlyArray<ModTaketwoWindow>>;
	/** Only clips that Taketwo announced can be read. */
	readClip: (id: number) => Promise<Uint8Array | null>;
	openDownloadPage: () => Promise<void>;
	onEvent: (callback: (event: ModTaketwoEvent) => void) => () => void;
}
