// SPDX-License-Identifier: AGPL-3.0-or-later

import * as Modal from '@app/features/app/components/dialogs/Modal';
import {MusicPanel} from '@app/features/mods/music/MusicPanel';
import * as ModalCommands from '@app/features/ui/commands/ModalCommands';
import {FocusRingWrapper} from '@app/features/ui/components/FocusRingWrapper';
import ModalState from '@app/features/ui/state/Modal';
import {Tooltip} from '@app/features/ui/tooltip/Tooltip';
import {MusicNotesIcon} from '@phosphor-icons/react';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';

const MUSIC_MODAL_KEY = 'music';
export const MUSIC_TITLE = 'Music';

function closeMusic(): void {
	ModalCommands.popWithKey(MUSIC_MODAL_KEY);
}

export function openMusic(): void {
	if (ModalState.hasModal(MUSIC_MODAL_KEY)) return;
	ModalCommands.pushWithKey(
		ModalCommands.modal(() => (
			<Modal.Root size="large" centered onClose={closeMusic} data-flx="mods.music.music-button.modal-root">
				<Modal.Header title={MUSIC_TITLE} onClose={closeMusic} data-flx="mods.music.music-button.modal-header" />
				<Modal.Content data-flx="mods.music.music-button.modal-content">
					<MusicPanel data-flx="mods.music.music-button.panel" />
				</Modal.Content>
			</Modal.Root>
		)),
		MUSIC_MODAL_KEY,
	);
}

export const MusicButton = observer(function MusicButton({
	className,
	activeClassName,
	iconClassName,
}: {
	className: string;
	activeClassName: string;
	iconClassName: string;
}) {
	const isOpen = ModalState.hasModal(MUSIC_MODAL_KEY);
	return (
		<Tooltip text={MUSIC_TITLE} data-flx="mods.music.music-button.tooltip">
			<FocusRingWrapper focusRingOffset={-2} data-flx="mods.music.music-button.focus-ring">
				<button
					type="button"
					className={clsx(className, isOpen && activeClassName)}
					aria-label={MUSIC_TITLE}
					aria-haspopup="dialog"
					aria-expanded={isOpen}
					onClick={openMusic}
					data-flx="mods.music.music-button.button"
				>
					<MusicNotesIcon weight="fill" className={iconClassName} data-flx="mods.music.music-button.icon" />
				</button>
			</FocusRingWrapper>
		</Tooltip>
	);
});
