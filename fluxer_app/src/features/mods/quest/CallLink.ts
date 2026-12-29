// SPDX-License-Identifier: AGPL-3.0-or-later

import {Logger} from '@app/features/platform/utils/AppLogger';
import {isNonSfuRoom} from '@app/features/voice/engine/fluxer_voice/FluxerVoiceRoom';
// The message box reaches this file while the app is still starting. Importing the media engine itself here would start
// it before the user list exists, and the app would sometimes fail to open. VoiceRuntime stands in until the engine loads.
import VoiceRuntime from '@app/features/voice/engine/VoiceRuntime';
import {parseVoiceParticipantIdentity} from '@app/features/voice/utils/VoiceParticipantIdentity';
import {type Room, RoomEvent} from 'livekit-client';

const LONGEST_MESSAGE = 14_000;
const logger = new Logger('CallLink');

interface CallLinkListener {
	/** The call is ready for messages. Also called after a lost connection comes back. */
	onOpen: () => void;
	onClose: () => void;
	/** The sender is who the call says it is, not who the message claims to be from. */
	onMessage: (message: unknown, senderId: string, identity: string) => void;
	onBytes?: (bytes: Uint8Array, identity: string) => void;
}

/** Everyone who is in the call right now, whether they play or not. */
export function peopleInCall(): Set<string> {
	const people = Object.values(VoiceRuntime.participants).map(({userId}) => userId);
	return new Set(people.filter((userId): userId is string => Boolean(userId)));
}

/** Carries small messages between the people in a call, for games that have no server. */
export class CallLink {
	isOpen = false;
	private room: Room | null = null;
	private unbind: (() => void) | null = null;

	constructor(
		private readonly topic: string,
		private readonly listener: CallLinkListener,
	) {}

	start(): () => void {
		const follow = (): void => this.followCall();
		const unsubscribe = VoiceRuntime.subscribe(follow);
		follow();
		return () => {
			unsubscribe();
			this.bind(null);
		};
	}

	/** Goes to everyone in the call, or only to the participants with these identities. */
	send(message: Record<string, unknown>, identities?: Array<string>): void {
		void this.publish(new TextEncoder().encode(JSON.stringify(message)), this.topic, identities);
	}

	/** Settles once the call can take more. */
	async sendBytes(bytes: Uint8Array<ArrayBuffer>, identities: Array<string>): Promise<void> {
		await this.publish(bytes, this.bytesTopic, identities);
	}

	private get bytesTopic(): string {
		return `${this.topic}:bytes`;
	}

	private async publish(
		payload: Uint8Array<ArrayBuffer>,
		topic: string,
		destinationIdentities?: Array<string>,
	): Promise<void> {
		const {room} = this;
		if (!room || !this.isOpen) return;
		try {
			await room.localParticipant.publishData(payload, {
				reliable: true,
				topic,
				...(destinationIdentities && {destinationIdentities}),
			});
		} catch (error) {
			logger.debug('Failed to send a message to the call', {topic, error});
		}
	}

	private followCall(): void {
		// A brief reconnect is still the same call.
		if (!VoiceRuntime.connected && VoiceRuntime.reconnecting) return;
		const room = VoiceRuntime.connected ? VoiceRuntime.room : null;
		if (room !== this.room) this.bind(room);
	}

	private bind(room: Room | null): void {
		this.unbind?.();
		this.unbind = null;
		this.room = room;
		if (this.isOpen) {
			this.isOpen = false;
			this.listener.onClose();
		}
		if (!room || isNonSfuRoom(room)) return;
		const receive = (payload: Uint8Array, sender?: {identity: string}, _kind?: unknown, topic?: string): void => {
			const isBytes = topic === this.bytesTopic;
			if ((topic !== this.topic && !isBytes) || payload.length > LONGEST_MESSAGE) return;
			const identity = sender?.identity ?? '';
			const {userId} = parseVoiceParticipantIdentity(identity);
			if (!userId) return;
			if (isBytes) {
				this.listener.onBytes?.(payload, identity);
				return;
			}
			try {
				this.listener.onMessage(JSON.parse(new TextDecoder().decode(payload)), userId, identity);
			} catch (error) {
				logger.debug('Ignored a message from the call', {topic: this.topic, error});
			}
		};
		const reopen = (): void => this.listener.onOpen();
		room.on(RoomEvent.DataReceived, receive);
		room.on(RoomEvent.Reconnected, reopen);
		this.unbind = () => {
			room.off(RoomEvent.DataReceived, receive);
			room.off(RoomEvent.Reconnected, reopen);
		};
		this.isOpen = true;
		this.listener.onOpen();
	}
}
