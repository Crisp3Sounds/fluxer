// SPDX-License-Identifier: AGPL-3.0-or-later

import {
	OUTING_INFO,
	OUTINGS,
	type Outing,
	PARTNER_MS,
	partnerBonus,
	type Spoils,
	shareOf,
} from '@app/features/mods/quest/AdventureRules';
import {CallLink, peopleInCall} from '@app/features/mods/quest/CallLink';
import Progress from '@app/features/mods/quest/Progress';
import {playerName} from '@app/features/mods/quest/TeamGame';
import SessionManager from '@app/features/platform/state/AuthSession';
import Relationships from '@app/features/relationship/state/Relationships';
import {isRecord} from '@fluxer/record_utils/src/RecordGuards';
import {makeAutoObservable, observableRef, runInAction} from 'mobx';

const TOPIC = 'fluxer.mods.hunt.v1';
const TICK_MS = 5000;
/** Messages can arrive closer together than they were sent. */
const EARLY_MS = 3000;

/**
 * Hunting in the same call. Everyone who goes out now and then counts as a partner of everyone else: they all earn more,
 * and get a share of what the others bring back. There is nothing to set up or wait for.
 */
class HuntTogether {
	/** When each partner last went out. */
	partners: ReadonlyMap<string, number> = new Map();
	news = '';
	private lastOutAt = 0;
	private readonly heardAt = new Map<string, number>();
	private readonly link: CallLink;

	constructor() {
		makeAutoObservable<this, 'lastOutAt' | 'heardAt' | 'link'>(
			this,
			{partners: observableRef, lastOutAt: false, heardAt: false, link: false},
			{autoBind: true},
		);
		this.link = new CallLink(TOPIC, {onOpen: () => {}, onClose: this.forget, onMessage: this.receive});
	}

	get bonus(): number {
		return partnerBonus(this.partners.size);
	}

	get partnerNames(): Array<string> {
		return [...this.partners.keys()].map(playerName);
	}

	start(): () => void {
		const stop = this.link.start();
		const timer = setInterval(this.tick, TICK_MS);
		return () => {
			clearInterval(timer);
			stop();
		};
	}

	goOut(outing: Outing): Spoils | null {
		const spoils = Progress.goOut(outing, this.bonus);
		if (!spoils) return null;
		this.news = '';
		if (shareOf(outing)) {
			this.lastOutAt = Date.now();
			this.link.send({t: 'out', o: outing});
		}
		return spoils;
	}

	private receive(message: unknown, senderId: string): void {
		if (!isRecord(message) || message.t !== 'out' || !Progress.isShown) return;
		if (senderId === SessionManager.userId || Relationships.isBlocked(senderId)) return;
		const outing = OUTINGS.find((candidate) => candidate === message.o);
		const share = outing && shareOf(outing);
		if (!outing || !share) return;
		const now = Date.now();
		const key = `${senderId}:${outing}`;
		if (now - (this.heardAt.get(key) ?? 0) < OUTING_INFO[outing].waitMs - EARLY_MS) return;
		this.heardAt.set(key, now);
		runInAction(() => {
			this.partners = new Map(this.partners).set(senderId, now);
			// Only for those who go out themselves, so that sitting in a call is not a way to play.
			if (now - this.lastOutAt > PARTNER_MS) return;
			Progress.claimShare(share.xp, share.coins);
			const coins = share.coins > 0 ? ` and ${share.coins} coins` : '';
			this.news = `${playerName(senderId)} is back from a trip. Your share: ${share.xp} XP${coins}.`;
		});
	}

	private tick(): void {
		const now = Date.now();
		const people = peopleInCall();
		const isHere = ([userId, at]: [string, number]): boolean => people.has(userId) && now - at < PARTNER_MS;
		const here = [...this.partners].filter(isHere);
		if (here.length !== this.partners.size) this.partners = new Map(here);
	}

	private forget(): void {
		this.partners = new Map();
		this.news = '';
	}
}

export default new HuntTogether();
