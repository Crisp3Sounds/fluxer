// SPDX-License-Identifier: AGPL-3.0-or-later

import {getMaxAttachmentFileSize} from '@app/features/messaging/utils/AttachmentUtils';
import {clipMimeType, describeTooBig} from '@app/features/mods/taketwo/TaketwoRules';
import AppStorage from '@app/features/platform/state/PersistentStorage';
import {Logger} from '@app/features/platform/utils/AppLogger';
import {ComponentBus} from '@app/features/platform/utils/ComponentBus';
import * as ToastCommands from '@app/features/ui/commands/ToastCommands';
import {getElectronAPI} from '@app/features/ui/utils/NativeUtils';
import type {
	ModTaketwoAPI,
	ModTaketwoClip,
	ModTaketwoCommand,
	ModTaketwoEvent,
	ModTaketwoState,
	ModTaketwoWindow,
} from '@fluxer/desktop_ipc/src/ModTaketwoContract';
import {isRecord} from '@fluxer/record_utils/src/RecordGuards';
import {makeAutoObservable, runInAction} from 'mobx';

const logger = new Logger('Taketwo');
const SETTINGS_KEY = 'fluxer:mods:taketwo';
const CLIP_TOAST_MS = 12_000;

interface TaketwoSettings {
	enabled: boolean;
	showButton: boolean;
}

function readSettings(): TaketwoSettings {
	try {
		const stored: unknown = JSON.parse(AppStorage.getItem(SETTINGS_KEY) ?? '{}');
		if (!isRecord(stored)) return {enabled: true, showButton: true};
		return {enabled: stored.enabled !== false, showButton: stored.showButton !== false};
	} catch {
		return {enabled: true, showButton: true};
	}
}

/** Controls Taketwo, the separate screen recorder, and adds its finished clips to the open chat. */
class Taketwo {
	settings: TaketwoSettings = readSettings();
	state: ModTaketwoState = {installed: false, connected: false, version: null, recording: 'idle', seconds: 0};
	lastClip: ModTaketwoClip | null = null;
	/** Null while the list is being fetched. */
	windows: ReadonlyArray<ModTaketwoWindow> | null = null;
	private started = false;

	constructor() {
		makeAutoObservable(this, {}, {autoBind: true});
	}

	get isSupported(): boolean {
		return Boolean(this.api);
	}

	/** People without Taketwo never see its buttons. */
	get isReady(): boolean {
		return this.settings.enabled && this.state.installed;
	}

	get isRecording(): boolean {
		return this.state.recording === 'recording' || this.state.recording === 'paused';
	}

	private get api(): ModTaketwoAPI | undefined {
		return getElectronAPI()?.modTaketwo;
	}

	start(): void {
		const {api} = this;
		if (this.started || !api) return;
		this.started = true;
		api.onEvent(this.receive);
		void this.apply();
	}

	update(changes: Partial<TaketwoSettings>): void {
		this.settings = {...this.settings, ...changes};
		AppStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
		if (changes.enabled !== undefined) void this.apply();
	}

	/** Also notices a copy of Taketwo that was installed since. */
	async apply(): Promise<void> {
		try {
			const state = await this.api?.setEnabled(this.settings.enabled);
			if (state) runInAction(() => (this.state = state));
		} catch (error) {
			logger.warn('Taketwo could not be reached', error);
		}
	}

	async command(command: ModTaketwoCommand, windowId?: number): Promise<void> {
		const reached = await this.api?.command(command, windowId).catch(() => false);
		if (!reached) ToastCommands.error("Taketwo didn't open. Start it yourself, then try again.");
	}

	async loadWindows(): Promise<void> {
		this.windows = null;
		const windows = (await this.api?.listWindows().catch(() => [])) ?? [];
		runInAction(() => (this.windows = windows));
	}

	openDownloadPage(): void {
		void this.api?.openDownloadPage();
	}

	/** Puts a clip in the message box of the open chat. Nothing is sent until the person sends the message. */
	async addToChat(clip: ModTaketwoClip): Promise<void> {
		if (!ComponentBus.hasSubscribers('ATTACH_FILES')) {
			ToastCommands.error('Open the chat you want first, then add the clip from the record button.');
			return;
		}
		const tooBig = describeTooBig(clip.bytes, getMaxAttachmentFileSize());
		if (tooBig) {
			ToastCommands.error(tooBig);
			return;
		}
		const bytes = await this.api?.readClip(clip.id).catch(() => null);
		if (!bytes) {
			ToastCommands.error("Fluxer couldn't open this clip. It may have been moved or deleted.");
			return;
		}
		const file = new File([new Uint8Array(bytes)], clip.name, {type: clipMimeType(clip.name)});
		ComponentBus.dispatchToFirstResult('ATTACH_FILES', {files: [file]}, (result) => result === true);
	}

	private receive(event: ModTaketwoEvent): void {
		switch (event.type) {
			case 'state':
				this.state = event.state;
				return;
			case 'problem':
				ToastCommands.error(event.text);
				return;
			case 'send':
				this.lastClip = event.clip;
				void this.addToChat(event.clip);
				return;
			case 'saved':
				this.lastClip = event.clip;
				if (!event.startedHere) return;
				ToastCommands.createToast({
					type: 'success',
					children: 'Your clip is ready. Click here to add it to this chat.',
					timeout: CLIP_TOAST_MS,
					onClick: () => void this.addToChat(event.clip),
				});
		}
	}
}

export default new Taketwo();
