// SPDX-License-Identifier: AGPL-3.0-or-later

import {SettingsSection} from '@app/features/app/components/dialogs/shared/SettingsSection';
import * as ConnectionCommands from '@app/features/connection/commands/ConnectionCommands';
import UserConnection from '@app/features/connection/state/UserConnection';
import {openMusic} from '@app/features/mods/music/MusicButton';
import MusicServer from '@app/features/mods/music/MusicServer';
import rowStyles from '@app/features/theme_settings/ThemesTab.module.css';
import {Button} from '@app/features/ui/button/Button';
import {Input} from '@app/features/ui/components/form/FormInput';
import {LinkProviderIcon} from '@app/features/ui/components/icons/LinkProviderIcon';
import {
	ConnectionTypes,
	findLinkConnectionProvider,
	resolveLinkConnectionValues,
} from '@fluxer/constants/src/ConnectionConstants';
import {useLingui} from '@lingui/react/macro';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useEffect, useState} from 'react';

const MUSIC_PROFILE_PROVIDER_IDS = ['spotify', 'deezer', 'lastfm', 'listenbrainz'] as const;

const LinkProviderRow = observer(function LinkProviderRow({providerId}: {providerId: string}) {
	const {i18n} = useLingui();
	const provider = findLinkConnectionProvider(providerId);
	const [value, setValue] = useState('');
	const [problem, setProblem] = useState('');
	const [submitting, setSubmitting] = useState(false);
	if (!provider) return null;
	const connection = UserConnection.getConnections().find(
		(candidate) => candidate.type === ConnectionTypes.LINK && candidate.providerId === provider.id,
	);
	const connect = async (): Promise<void> => {
		const values = resolveLinkConnectionValues(provider, value);
		if (!values) {
			setProblem(`Enter a ${provider.name} username or a link to a ${provider.name} profile.`);
			return;
		}
		setProblem('');
		setSubmitting(true);
		try {
			const verification = await ConnectionCommands.initiateConnection(i18n, ConnectionTypes.LINK, provider.id, values);
			await ConnectionCommands.verifyAndCreateConnection(i18n, verification.initiation_token);
			setValue('');
		} catch {
			setProblem(`Fluxer couldn't connect this ${provider.name} profile.`);
		} finally {
			setSubmitting(false);
		}
	};
	const disconnect = async (): Promise<void> => {
		if (!connection) return;
		setProblem('');
		try {
			await ConnectionCommands.deleteConnection(i18n, connection.type, connection.id);
		} catch {
			setProblem(`Fluxer couldn't remove this ${provider.name} profile.`);
		}
	};
	return (
		<div className={rowStyles.row} data-flx="music.music-providers.link-provider-row.row">
			<div className={rowStyles.rowText} data-flx="music.music-providers.link-provider-row.text">
				<span className={rowStyles.rowLabel} data-flx="music.music-providers.link-provider-row.label">
					<span
						style={{display: 'inline-flex', alignItems: 'center', gap: '0.375rem'}}
						data-flx="music.music-providers.link-provider-row.provider-name"
					>
						<LinkProviderIcon
							providerId={provider.id}
							size={16}
							data-flx="music.music-providers.link-provider-row.icon"
						/>{' '}
						{provider.name}
					</span>
				</span>
				{connection ? (
					<span className={rowStyles.rowDescription} data-flx="music.music-providers.link-provider-row.connected">
						Connected as {connection.name}
					</span>
				) : (
					<span className={rowStyles.rowDescription} data-flx="music.music-providers.link-provider-row.help">
						{provider.name} profile link shown on your profile.
					</span>
				)}
				{problem ? (
					<span
						role="alert"
						className={rowStyles.rowDescription}
						data-flx="music.music-providers.link-provider-row.problem"
					>
						{problem}
					</span>
				) : null}
			</div>
			{connection ? (
				<Button
					variant="secondary"
					small
					onClick={() => void disconnect()}
					data-flx="music.music-providers.link-provider-row.button.disconnect"
				>
					Disconnect
				</Button>
			) : (
				<div className={rowStyles.rowControls} data-flx="music.music-providers.link-provider-row.controls">
					<Input
						label={provider.name}
						placeholder={provider.placeholder}
						value={value}
						onChange={(event) => setValue(event.target.value)}
						autoComplete="off"
						spellCheck={false}
						data-flx="music.music-providers.link-provider-row.input"
					/>
					<Button
						variant="secondary"
						small
						submitting={submitting}
						disabled={!value.trim()}
						onClick={() => void connect()}
						data-flx="music.music-providers.link-provider-row.button.connect"
					>
						Connect
					</Button>
				</div>
			)}
		</div>
	);
});

export const MusicProvidersSection: React.FC = observer(() => {
	const {account, providerLabel} = MusicServer;
	useEffect(() => {
		if (!UserConnection.fetched) void ConnectionCommands.fetchConnections().catch(() => {});
	}, []);
	return (
		<SettingsSection
			id="music-providers"
			title="Music providers"
			description="Play your library from Codetta or another OpenSubsonic server, and connect the music services you use."
			data-flx="music.music-providers.settings-section"
		>
			<div className={rowStyles.stack} data-flx="music.music-providers.stack">
				<span className={rowStyles.fieldLabel} data-flx="music.music-providers.server-label">
					Your music server
				</span>
				<div className={rowStyles.row} data-flx="music.music-providers.server-row">
					<div className={rowStyles.rowText} data-flx="music.music-providers.server-text">
						<span className={rowStyles.rowLabel} data-flx="music.music-providers.server-title">
							{account ? (providerLabel ?? 'OpenSubsonic') : 'OpenSubsonic, Codetta or Navidrome'}
						</span>
						<span className={rowStyles.rowDescription} data-flx="music.music-providers.server-description">
							{account
								? `${account.address} · Connected as ${account.username}`
								: 'Play your library inside Fluxer and share it in calls and chat.'}
						</span>
					</div>
					{account ? (
						<div className={rowStyles.rowControls} data-flx="music.music-providers.server-controls">
							<Button variant="secondary" small onClick={openMusic} data-flx="music.music-providers.server.button.open">
								Open music
							</Button>
							<Button
								variant="secondary"
								small
								onClick={MusicServer.disconnect}
								data-flx="music.music-providers.server.button.disconnect"
							>
								Disconnect
							</Button>
						</div>
					) : (
						<Button
							variant="secondary"
							small
							onClick={openMusic}
							data-flx="music.music-providers.server.button.connect"
						>
							Connect
						</Button>
					)}
				</div>
				<span className={rowStyles.rowDescription} data-flx="music.music-providers.external-note">
					Spotify, Deezer and other apps play on their own apps. Connect your profile links below and share what you
					listen to in calls and chat.
				</span>
				{MUSIC_PROFILE_PROVIDER_IDS.map((providerId) => (
					<LinkProviderRow
						key={providerId}
						providerId={providerId}
						data-flx="music.music-providers.link-provider-row"
					/>
				))}
			</div>
		</SettingsSection>
	);
});
