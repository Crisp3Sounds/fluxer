// SPDX-License-Identifier: AGPL-3.0-or-later

import userAreaStyles from '@app/features/app/components/layout/UserArea.module.css';
import Taketwo from '@app/features/mods/taketwo/Taketwo';
import styles from '@app/features/mods/taketwo/TaketwoButton.module.css';
import {formatLength} from '@app/features/mods/taketwo/TaketwoRules';
import {SubMenu as MenuItemSubmenu} from '@app/features/ui/action_menu/ContextMenu';
import {MenuGroup} from '@app/features/ui/action_menu/MenuGroup';
import {MenuItem} from '@app/features/ui/action_menu/MenuItem';
import * as ContextMenuCommands from '@app/features/ui/commands/ContextMenuCommands';
import {FocusRingWrapper} from '@app/features/ui/components/FocusRingWrapper';
import {Tooltip} from '@app/features/ui/tooltip/Tooltip';
import {RecordIcon} from '@phosphor-icons/react';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';
import type React from 'react';

const WindowItems = observer(function WindowItems() {
	const {windows} = Taketwo;
	if (windows === null || windows.length === 0) {
		return (
			<MenuItem disabled data-flx="mods.taketwo.taketwo-button.window-items.empty">
				{windows === null ? 'Looking for windows' : 'No windows are open'}
			</MenuItem>
		);
	}
	return windows.map((window) => (
		<MenuItem
			key={window.id}
			onClick={() => void Taketwo.command('window', window.id)}
			data-flx="mods.taketwo.taketwo-button.window-items.menu-item"
		>
			{window.title}
		</MenuItem>
	));
});

const TaketwoMenu = observer(function TaketwoMenu() {
	const {lastClip, isRecording, state} = Taketwo;
	const isBusy = state.recording === 'busy';
	return (
		<>
			<MenuGroup data-flx="mods.taketwo.taketwo-button.taketwo-menu.record-group">
				{isRecording ? (
					<>
						<MenuItem
							danger
							onClick={() => void Taketwo.command('stop')}
							data-flx="mods.taketwo.taketwo-button.taketwo-menu.stop"
						>
							Stop recording
						</MenuItem>
						<MenuItem
							onClick={() => void Taketwo.command('pause')}
							data-flx="mods.taketwo.taketwo-button.taketwo-menu.pause"
						>
							{state.recording === 'paused' ? 'Resume recording' : 'Pause recording'}
						</MenuItem>
					</>
				) : (
					<>
						<MenuItem
							disabled={isBusy}
							onClick={() => void Taketwo.command('full')}
							data-flx="mods.taketwo.taketwo-button.taketwo-menu.full"
						>
							Record full screen
						</MenuItem>
						<MenuItemSubmenu
							label="Record a window"
							disabled={isBusy}
							render={() => (
								<MenuGroup data-flx="mods.taketwo.taketwo-button.taketwo-menu.windows">
									<WindowItems data-flx="mods.taketwo.taketwo-button.taketwo-menu.window-items" />
								</MenuGroup>
							)}
							data-flx="mods.taketwo.taketwo-button.taketwo-menu.window"
						/>
						<MenuItem
							disabled={isBusy}
							onClick={() => void Taketwo.command('area')}
							data-flx="mods.taketwo.taketwo-button.taketwo-menu.area"
						>
							Record an area
						</MenuItem>
					</>
				)}
			</MenuGroup>
			<MenuGroup data-flx="mods.taketwo.taketwo-button.taketwo-menu.clip-group">
				{lastClip ? (
					<MenuItem
						hint={formatLength(lastClip.seconds)}
						onClick={() => void Taketwo.addToChat(lastClip)}
						data-flx="mods.taketwo.taketwo-button.taketwo-menu.add-clip"
					>
						Add last clip to this chat
					</MenuItem>
				) : null}
				<MenuItem
					disabled={isRecording}
					onClick={() => void Taketwo.command('open')}
					data-flx="mods.taketwo.taketwo-button.taketwo-menu.open"
				>
					Open Taketwo
				</MenuItem>
			</MenuGroup>
		</>
	);
});

function openTaketwoMenu(event: React.MouseEvent): void {
	if (!Taketwo.isRecording) void Taketwo.loadWindows();
	ContextMenuCommands.openAboveElementBottomLeft(event, () => (
		<TaketwoMenu data-flx="mods.taketwo.taketwo-button.open-taketwo-menu.taketwo-menu" />
	));
}

function describeButton(): string {
	if (Taketwo.state.recording === 'paused') return 'Recording paused';
	return Taketwo.isRecording ? 'Recording' : 'Record with Taketwo';
}

export const TaketwoButton = observer(function TaketwoButton({
	className,
	iconClassName,
}: {
	className: string;
	iconClassName: string;
}) {
	if (!Taketwo.isReady) return null;
	const label = describeButton();
	return (
		<Tooltip text={label} data-flx="mods.taketwo.taketwo-button.tooltip">
			<FocusRingWrapper focusRingOffset={-2} data-flx="mods.taketwo.taketwo-button.focus-ring">
				<button
					type="button"
					className={className}
					aria-label={label}
					aria-haspopup="menu"
					onClick={openTaketwoMenu}
					data-flx="mods.taketwo.taketwo-button.button"
				>
					<RecordIcon
						weight="fill"
						className={clsx(iconClassName, Taketwo.isRecording && styles.recording)}
						data-flx="mods.taketwo.taketwo-button.icon"
					/>
				</button>
			</FocusRingWrapper>
		</Tooltip>
	);
});

/** The same button beside the microphone and settings, for recording outside a call. */
export const UserAreaTaketwoButton = observer(function UserAreaTaketwoButton() {
	if (!Taketwo.settings.showButton) return null;
	return (
		<TaketwoButton
			className={userAreaStyles.controlButton}
			iconClassName={userAreaStyles.controlIcon}
			data-flx="mods.taketwo.taketwo-button.user-area-taketwo-button.taketwo-button"
		/>
	);
});
