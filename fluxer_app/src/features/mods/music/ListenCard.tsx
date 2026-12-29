// SPDX-License-Identifier: AGPL-3.0-or-later

import ListenTogether, {type Host} from '@app/features/mods/music/ListenTogether';
import styles from '@app/features/mods/music/Music.module.css';
import MusicServer from '@app/features/mods/music/MusicServer';
import {playerName} from '@app/features/mods/quest/TeamGame';
import Mods from '@app/features/mods/state/Mods';
import {Button} from '@app/features/ui/button/Button';
import VoiceRuntime from '@app/features/voice/engine/VoiceRuntime';
import {observer} from 'mobx-react-lite';

const HostRow = observer(function HostRow({host}: {host: Host}) {
	const {identity, userId, song} = host;
	const isListening = ListenTogether.listeningTo === identity;
	const title = [song.title, song.artist].filter(Boolean).join(', ');
	const providerText = song.provider ? ` on ${song.provider}` : '';
	return (
		<div className={styles.host} data-flx="mods.music.listen-card.host">
			<span className={styles.playingText} data-flx="mods.music.listen-card.host-text">
				<strong data-flx="mods.music.listen-card.host-name">{`${playerName(userId)} is sharing music`}</strong>
				<span className={styles.muted} data-flx="mods.music.listen-card.host-song">
					{`${song.isPlaying ? title : `Paused: ${title}`}${providerText}`}
				</span>
			</span>
			<Button
				variant={isListening ? 'secondary' : 'primary'}
				small
				onClick={() => (isListening ? ListenTogether.stopListening() : ListenTogether.listen(identity))}
				data-flx="mods.music.listen-card.button.listen"
			>
				{isListening ? 'Stop listening' : 'Listen'}
			</Button>
		</div>
	);
});

function sharingText(listeners: number): string {
	if (listeners === 0) return 'The others in the call can now press Listen in their own Music window.';
	return listeners === 1 ? '1 person is listening with you.' : `${listeners} people are listening with you.`;
}

/** Only there during a call. */
export const ListenCard = observer(function ListenCard() {
	if (!VoiceRuntime.inCall || !Mods.settings.shareMusicInCalls) return null;
	const {isAvailable, isSharing, problem, listenerCount, hosts} = ListenTogether;
	const hasHosts = hosts.size > 0;
	if (!isAvailable) {
		return (
			<section className={styles.card} data-flx="mods.music.listen-card.unavailable">
				<p data-flx="mods.music.listen-card.unavailable-text">This kind of call can't carry music to the others.</p>
			</section>
		);
	}
	if (!hasHosts && !MusicServer.isConnected) return null;
	return (
		<section className={styles.card} data-flx="mods.music.listen-card.card">
			<h3 className={styles.title} data-flx="mods.music.listen-card.title">
				Listen together
			</h3>
			{[...hosts.values()].map((host) => (
				<HostRow key={host.identity} host={host} data-flx="mods.music.listen-card.host-row" />
			))}
			{MusicServer.isConnected ? (
				<div className={styles.host} data-flx="mods.music.listen-card.share">
					<span className={styles.playingText} data-flx="mods.music.listen-card.share-text">
						<strong data-flx="mods.music.listen-card.share-title">
							{isSharing ? 'You are sharing your music' : 'Share what you play with this call'}
						</strong>
						<span role="status" className={styles.muted} data-flx="mods.music.listen-card.share-status">
							{isSharing
								? problem || sharingText(listenerCount)
								: 'Only people who press Listen will hear it. They need this build of Fluxer too.'}
						</span>
					</span>
					<Button
						variant={isSharing ? 'secondary' : 'primary'}
						small
						onClick={isSharing ? ListenTogether.stopSharing : ListenTogether.startSharing}
						data-flx="mods.music.listen-card.button.share"
					>
						{isSharing ? 'Stop sharing' : 'Share'}
					</Button>
				</div>
			) : null}
		</section>
	);
});
