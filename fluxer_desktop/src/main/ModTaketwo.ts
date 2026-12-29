// SPDX-License-Identifier: AGPL-3.0-or-later

import {spawn} from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import {createChildLogger} from '@electron/common/Logger';
import {IS_OFFLINE_BUILD} from '@electron/common/OfflineBuild';
import {TaketwoLink} from '@electron/main/ModTaketwoLink';
import {openExternalDeduped} from '@electron/main/OpenExternal';
import {requirePrivilegedRendererDocumentSender} from '@electron/main/PrivilegedRendererDocuments';
import {sendToAppContents, showWindow} from '@electron/main/Window';
import {MOD_TAKETWO_CHANNELS, type ModTaketwoCommand} from '@fluxer/desktop_ipc/src/ModTaketwoContract';
import {ipcMain} from 'electron';

const logger = createChildLogger('ModTaketwo');
const DOWNLOAD_PAGE = 'https://github.com/Crisp3Sounds/taketwo/releases/latest';
const COMMANDS: ReadonlySet<unknown> = new Set<ModTaketwoCommand>(['full', 'area', 'window', 'stop', 'pause', 'open']);

function isCommand(value: unknown): value is ModTaketwoCommand {
	return COMMANDS.has(value);
}

function readId(value: unknown): number {
	return typeof value === 'number' && Number.isSafeInteger(value) ? value : 0;
}

export function registerModTaketwoHandlers(): void {
	if (!IS_OFFLINE_BUILD || process.platform !== 'win32') return;
	const localAppData = process.env.LOCALAPPDATA ?? path.join(os.homedir(), 'AppData', 'Local');
	const link = new TaketwoLink({
		pipe: '\\\\.\\pipe\\taketwo-control',
		addressFile: path.join(localAppData, 'Taketwo', 'app.json'),
		start: (program) => {
			const child = spawn(program, ['--background'], {detached: true, stdio: 'ignore'});
			child.on('error', (error) => logger.warn('Taketwo could not be started', error));
			child.unref();
		},
		onEvent: (event) => {
			if (event.type === 'send') showWindow();
			sendToAppContents(MOD_TAKETWO_CHANNELS.event, event);
		},
	});
	ipcMain.handle(MOD_TAKETWO_CHANNELS.setEnabled, (event, enabled: unknown) => {
		requirePrivilegedRendererDocumentSender(event, MOD_TAKETWO_CHANNELS.setEnabled);
		return link.setEnabled(enabled === true);
	});
	ipcMain.handle(MOD_TAKETWO_CHANNELS.command, (event, command: unknown, windowId: unknown) => {
		requirePrivilegedRendererDocumentSender(event, MOD_TAKETWO_CHANNELS.command);
		return isCommand(command) ? link.command(command, readId(windowId)) : false;
	});
	ipcMain.handle(MOD_TAKETWO_CHANNELS.listWindows, (event) => {
		requirePrivilegedRendererDocumentSender(event, MOD_TAKETWO_CHANNELS.listWindows);
		return link.listWindows();
	});
	ipcMain.handle(MOD_TAKETWO_CHANNELS.readClip, (event, id: unknown) => {
		requirePrivilegedRendererDocumentSender(event, MOD_TAKETWO_CHANNELS.readClip);
		return link.readClip(readId(id));
	});
	ipcMain.handle(MOD_TAKETWO_CHANNELS.openDownloadPage, (event) => {
		requirePrivilegedRendererDocumentSender(event, MOD_TAKETWO_CHANNELS.openDownloadPage);
		return openExternalDeduped(DOWNLOAD_PAGE);
	});
}
