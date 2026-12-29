// SPDX-License-Identifier: AGPL-3.0-or-later

import {SettingsSection} from '@app/features/app/components/dialogs/shared/SettingsSection';
import Scrobble from '@app/features/mods/music/Scrobble';
import rowStyles from '@app/features/theme_settings/ThemesTab.module.css';
import {Button} from '@app/features/ui/button/Button';
import {Input} from '@app/features/ui/components/form/FormInput';
import {Switch} from '@app/features/ui/components/form/FormSwitch';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useState} from 'react';

export const MusicScrobbleSection: React.FC = observer(() => {
	const {settings, listenBrainzConnected, lastFmConnected, lastFmPendingToken} = Scrobble;
	const [problem, setProblem] = useState('');
	const [submitting, setSubmitting] = useState<'lastfm' | 'lastfm-finish' | null>(null);
	const [tokenInput, setTokenInput] = useState(settings.listenbrainzToken);
	const [usernameInput, setUsernameInput] = useState(settings.listenbrainzUsername);

	const connectListenBrainz = (): void => {
		const token = tokenInput.trim();
		if (!token) {
			setProblem('Add your ListenBrainz user token first.');
			return;
		}
		setProblem('');
		Scrobble.update({
			listenbrainzToken: token,
			listenbrainzUsername: usernameInput.trim(),
			listenbrainzEnabled: true,
		});
	};

	const startLastFm = async (): Promise<void> => {
		setProblem('');
		setSubmitting('lastfm');
		try {
			const url = await Scrobble.beginLastFmAuth();
			window.open(url, '_blank', 'noopener,noreferrer');
		} catch (error) {
			setProblem(error instanceof Error ? error.message : 'Could not start the Last.fm connection.');
		} finally {
			setSubmitting(null);
		}
	};

	const finishLastFm = async (): Promise<void> => {
		setProblem('');
		setSubmitting('lastfm-finish');
		try {
			await Scrobble.completeLastFmAuth();
		} catch (error) {
			setProblem(error instanceof Error ? error.message : 'Could not finish the Last.fm connection.');
		} finally {
			setSubmitting(null);
		}
	};

	return (
		<SettingsSection
			id="music-scrobbling"
			title="Scrobbling"
			description="Count what you listen to in Fluxer on Last.fm and ListenBrainz. Tracks without an artist are skipped."
			data-flx="music.music-scrobbling.settings-section"
		>
			<div className={rowStyles.stack} data-flx="music.music-scrobbling.stack">
				<span className={rowStyles.fieldLabel} data-flx="music.music-scrobbling.listenbrainz-label">
					ListenBrainz
				</span>
				{listenBrainzConnected ? (
					<>
						<Switch
							label={
								settings.listenbrainzUsername
									? `Scrobble as ${settings.listenbrainzUsername}`
									: 'Scrobble to ListenBrainz'
							}
							description="Sends plays and “playing now” updates to ListenBrainz."
							value={settings.listenbrainzEnabled}
							onChange={(listenbrainzEnabled) => Scrobble.update({listenbrainzEnabled})}
							data-flx="music.music-scrobbling.listenbrainz.switch"
						/>
						<div className={rowStyles.row} data-flx="music.music-scrobbling.listenbrainz.connected-row">
							<span className={rowStyles.rowDescription} data-flx="music.music-scrobbling.listenbrainz.connected-text">
								Your personal token is saved on this device only.
							</span>
							<Button
								variant="secondary"
								small
								onClick={Scrobble.disconnectListenBrainz}
								data-flx="music.music-scrobbling.listenbrainz.button.disconnect"
							>
								Disconnect
							</Button>
						</div>
					</>
				) : (
					<>
						<Input
							label="ListenBrainz username"
							placeholder="your username"
							value={usernameInput}
							onChange={(event) => setUsernameInput(event.target.value)}
							autoComplete="off"
							spellCheck={false}
							data-flx="music.music-scrobbling.listenbrainz.input.username"
						/>
						<Input
							label="ListenBrainz user token"
							type="password"
							placeholder="Copy it from your ListenBrainz settings"
							value={tokenInput}
							onChange={(event) => setTokenInput(event.target.value)}
							autoComplete="off"
							spellCheck={false}
							data-flx="music.music-scrobbling.listenbrainz.input.token"
						/>
						<div data-flx="music.music-scrobbling.listenbrainz.actions">
							<Button
								variant="secondary"
								small
								disabled={!tokenInput.trim()}
								onClick={connectListenBrainz}
								data-flx="music.music-scrobbling.listenbrainz.button.connect"
							>
								Connect ListenBrainz
							</Button>
						</div>
					</>
				)}

				<span className={rowStyles.fieldLabel} data-flx="music.music-scrobbling.lastfm-label">
					Last.fm
				</span>
				{lastFmConnected ? (
					<>
						<Switch
							label={settings.lastFmUsername ? `Scrobble as ${settings.lastFmUsername}` : 'Scrobble to Last.fm'}
							description="Sends plays and “playing now” updates to Last.fm."
							value={settings.lastFmEnabled}
							onChange={(lastFmEnabled) => Scrobble.update({lastFmEnabled})}
							data-flx="music.music-scrobbling.lastfm.switch"
						/>
						<div className={rowStyles.row} data-flx="music.music-scrobbling.lastfm.connected-row">
							<span className={rowStyles.rowDescription} data-flx="music.music-scrobbling.lastfm.connected-text">
								Your Last.fm session stays on this device.
							</span>
							<Button
								variant="secondary"
								small
								onClick={Scrobble.disconnectLastFm}
								data-flx="music.music-scrobbling.lastfm.button.disconnect"
							>
								Disconnect
							</Button>
						</div>
					</>
				) : (
					<>
						<span className={rowStyles.rowDescription} data-flx="music.music-scrobbling.lastfm.help">
							Create a Last.fm API application, paste its API key and shared secret, then authorize Fluxer in your
							browser.
						</span>
						<Input
							label="Last.fm API key"
							value={settings.lastFmApiKey}
							onChange={(event) => Scrobble.update({lastFmApiKey: event.target.value})}
							autoComplete="off"
							spellCheck={false}
							data-flx="music.music-scrobbling.lastfm.input.api-key"
						/>
						<Input
							label="Last.fm shared secret"
							type="password"
							value={settings.lastFmApiSecret}
							onChange={(event) => Scrobble.update({lastFmApiSecret: event.target.value})}
							autoComplete="off"
							spellCheck={false}
							data-flx="music.music-scrobbling.lastfm.input.secret"
						/>
						<div data-flx="music.music-scrobbling.lastfm.actions">
							{lastFmPendingToken ? (
								<Button
									variant="secondary"
									small
									submitting={submitting === 'lastfm-finish'}
									onClick={() => void finishLastFm()}
									data-flx="music.music-scrobbling.lastfm.button.finish"
								>
									I authorized Fluxer — finish
								</Button>
							) : (
								<Button
									variant="secondary"
									small
									submitting={submitting === 'lastfm'}
									disabled={!settings.lastFmApiKey.trim() || !settings.lastFmApiSecret.trim()}
									onClick={() => void startLastFm()}
									data-flx="music.music-scrobbling.lastfm.button.connect"
								>
									Connect with Last.fm
								</Button>
							)}
						</div>
					</>
				)}
				{problem ? (
					<p role="alert" className={rowStyles.note} data-flx="music.music-scrobbling.problem">
						{problem}
					</p>
				) : null}
			</div>
		</SettingsSection>
	);
});
