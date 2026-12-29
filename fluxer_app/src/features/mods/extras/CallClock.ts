// SPDX-License-Identifier: AGPL-3.0-or-later

import VoiceRuntime from '@app/features/voice/engine/VoiceRuntime';
import {makeAutoObservable} from 'mobx';

/** Remembers when you joined the call you are in. */
class CallClock {
	joinedAt: number | null = null;
	private channelId: string | null = null;

	constructor() {
		makeAutoObservable(this, {}, {autoBind: true});
	}

	start(): () => void {
		const unsubscribe = VoiceRuntime.subscribe(this.followCall);
		this.followCall();
		return unsubscribe;
	}

	private followCall(): void {
		// A brief reconnect is still the same call.
		if (!VoiceRuntime.connected && VoiceRuntime.reconnecting) return;
		const channelId = VoiceRuntime.connected ? VoiceRuntime.channelId : null;
		if (channelId === this.channelId) return;
		this.channelId = channelId;
		this.joinedAt = channelId === null ? null : Date.now();
	}
}

export default new CallClock();
