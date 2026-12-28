// SPDX-License-Identifier: AGPL-3.0-or-later

import styles from '@app/features/mods/music/Music.module.css';
import MusicServer from '@app/features/mods/music/MusicServer';
import {SubsonicError} from '@app/features/mods/music/SubsonicClient';
import {Button} from '@app/features/ui/button/Button';
import {Input} from '@app/features/ui/components/form/FormInput';
import type React from 'react';
import {useState} from 'react';

export function ConnectForm() {
	const [address, setAddress] = useState('');
	const [username, setUsername] = useState('');
	const [password, setPassword] = useState('');
	const [problem, setProblem] = useState('');
	const [isConnecting, setIsConnecting] = useState(false);
	const connect = async (event: React.FormEvent): Promise<void> => {
		event.preventDefault();
		if (isConnecting) return;
		setProblem('');
		setIsConnecting(true);
		try {
			await MusicServer.connect(address, username, password);
		} catch (error) {
			setProblem(error instanceof SubsonicError ? error.message : 'That did not work. Try again.');
			setIsConnecting(false);
		}
	};
	return (
		<section className={styles.card} data-flx="mods.music.connect-form.card">
			<h3 className={styles.title} data-flx="mods.music.connect-form.title">
				Connect your music
			</h3>
			<p data-flx="mods.music.connect-form.intro">
				Play your own library from Codetta, Navidrome or any other server that works with Subsonic apps.
			</p>
			<ol className={styles.steps} data-flx="mods.music.connect-form.steps">
				<li data-flx="mods.music.connect-form.step-open">In Codetta, open Settings and then Music apps.</li>
				<li data-flx="mods.music.connect-form.step-password">Turn it on and copy the app password it gives you.</li>
				<li data-flx="mods.music.connect-form.step-fill">Fill it in here, with the address you open Codetta at.</li>
			</ol>
			<form className={styles.form} onSubmit={(event) => void connect(event)} data-flx="mods.music.connect-form.form">
				<Input
					label="Address"
					placeholder="https://music.example.com"
					value={address}
					onChange={(event) => setAddress(event.target.value)}
					autoComplete="off"
					spellCheck={false}
					required
					data-flx="mods.music.connect-form.input.address"
				/>
				<Input
					label="Username"
					value={username}
					onChange={(event) => setUsername(event.target.value)}
					autoComplete="off"
					spellCheck={false}
					required
					data-flx="mods.music.connect-form.input.username"
				/>
				<Input
					label="App password"
					type="password"
					value={password}
					onChange={(event) => setPassword(event.target.value)}
					autoComplete="off"
					required
					data-flx="mods.music.connect-form.input.password"
				/>
				{problem ? (
					<p role="alert" className={styles.problem} data-flx="mods.music.connect-form.problem">
						{problem}
					</p>
				) : null}
				<div data-flx="mods.music.connect-form.actions">
					<Button
						type="submit"
						variant="primary"
						small
						disabled={isConnecting || !address.trim() || !username.trim() || !password}
						data-flx="mods.music.connect-form.button.connect"
					>
						{isConnecting ? 'Connecting…' : 'Connect'}
					</Button>
				</div>
			</form>
			<p className={styles.muted} data-flx="mods.music.connect-form.note">
				The address has to start with https://, unless the server runs on this computer. Your password is not saved,
				only a key made from it, and it stays on this device.
			</p>
		</section>
	);
}
