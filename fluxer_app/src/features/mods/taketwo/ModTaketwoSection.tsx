// SPDX-License-Identifier: AGPL-3.0-or-later

import {SettingsSection} from '@app/features/app/components/dialogs/shared/SettingsSection';
import styles from '@app/features/mods/ModsTab.module.css';
import Taketwo from '@app/features/mods/taketwo/Taketwo';
import rowStyles from '@app/features/theme_settings/ThemesTab.module.css';
import {Button} from '@app/features/ui/button/Button';
import {Switch} from '@app/features/ui/components/form/FormSwitch';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useEffect} from 'react';

function describeState(): string {
	const {state} = Taketwo;
	if (!state.installed)
		return "Taketwo isn't on this computer yet, or it needs version 1.4.0 or later. Open it once after installing.";
	if (!state.connected) return 'Taketwo is installed. It opens by itself when you record.';
	const version = state.version ? ` ${state.version}` : '';
	return Taketwo.isRecording ? `Taketwo${version} is recording.` : `Connected to Taketwo${version}.`;
}

export const ModTaketwoSection: React.FC = observer(() => {
	const {settings, state, isSupported} = Taketwo;
	useEffect(() => {
		void Taketwo.apply();
	}, []);
	return (
		<SettingsSection
			id="mods-taketwo"
			title="Screen recording"
			description="Record your screen, a window or an area with Taketwo, then add the clip to a chat. Clips are only added when you choose to."
			data-flx="mods.taketwo.mod-taketwo-section.settings-section"
		>
			<div className={rowStyles.stack} data-flx="mods.taketwo.mod-taketwo-section.stack">
				<Switch
					label="Connect to Taketwo"
					description={isSupported ? undefined : 'Needs the latest full download of this app for Windows.'}
					value={settings.enabled && isSupported}
					disabled={!isSupported}
					onChange={(enabled) => Taketwo.update({enabled})}
					data-flx="mods.taketwo.mod-taketwo-section.switch.enabled"
				/>
				{settings.enabled && isSupported ? (
					<>
						<Switch
							label="Show a record button beside my microphone"
							description="Calls always have one."
							value={settings.showButton}
							onChange={(showButton) => Taketwo.update({showButton})}
							data-flx="mods.taketwo.mod-taketwo-section.switch.show-button"
						/>
						<p className={rowStyles.note} role="status" data-flx="mods.taketwo.mod-taketwo-section.state">
							{describeState()}
						</p>
						<div className={styles.filePicker} data-flx="mods.taketwo.mod-taketwo-section.actions">
							{state.installed ? (
								<Button
									variant="secondary"
									small
									onClick={() => void Taketwo.command('open')}
									data-flx="mods.taketwo.mod-taketwo-section.button.open"
								>
									Open Taketwo
								</Button>
							) : (
								<Button
									small
									onClick={Taketwo.openDownloadPage}
									data-flx="mods.taketwo.mod-taketwo-section.button.download"
								>
									Get Taketwo
								</Button>
							)}
						</div>
					</>
				) : null}
			</div>
		</SettingsSection>
	);
});
