// SPDX-License-Identifier: AGPL-3.0-or-later

import {
	type ArcadeGame,
	begin,
	COMPUTER_ID,
	computerSquare,
	draw,
	encodeTable,
	guess,
	leaveTable,
	newTable,
	parseTable,
	passTime,
	place,
	prizeOf,
	sit,
	type Table,
} from '@app/features/mods/arcade/ArcadeRules';
import {randomSeed} from '@app/features/mods/garden/GardenGenes';
import {CallLink, peopleInCall} from '@app/features/mods/quest/CallLink';
import Progress from '@app/features/mods/quest/Progress';
import SessionManager from '@app/features/platform/state/AuthSession';
import Relationships from '@app/features/relationship/state/Relationships';
import {isRecord} from '@fluxer/record_utils/src/RecordGuards';
import {makeAutoObservable, observableRef, runInAction} from 'mobx';

const TOPIC = 'fluxer.mods.arcade.v1';
const TICK_MS = 100;
const HEARTBEAT_MS = 2000;
const HOST_GONE_MS = 7000;
const COMPUTER_THINKS_MS = 700;
const LONGEST_GUESS = 24;

interface OpenTable {
	table: Table;
	heardAt: number;
}

/**
 * Small games, alone or with the people in a call. Whoever opened the table runs the game and tells the others what
 * happens. A table is gone when its host is: these games are over in a minute or two anyway.
 */
class Arcade {
	table: Table | null = null;
	isSolo = false;
	/** What the last game was worth, once it is over. */
	prize: number | null = null;
	isShared = false;
	/** Tables in this call that you can sit down at. */
	open: ReadonlyMap<string, OpenTable> = new Map();
	private readonly link: CallLink;
	private sentAt = 0;
	private heardAt = 0;
	private thinksUntil = 0;
	private timer: ReturnType<typeof setInterval> | null = null;
	private stopLink: (() => void) | null = null;
	private readonly leftIds = new Set<string>();

	constructor() {
		makeAutoObservable<this, 'link' | 'sentAt' | 'heardAt' | 'thinksUntil' | 'timer' | 'stopLink' | 'leftIds'>(
			this,
			{
				table: observableRef,
				open: observableRef,
				link: false,
				sentAt: false,
				heardAt: false,
				thinksUntil: false,
				timer: false,
				stopLink: false,
				leftIds: false,
			},
			{autoBind: true},
		);
		this.link = new CallLink(TOPIC, {onOpen: this.handleOpen, onClose: this.handleClose, onMessage: this.receive});
	}

	get isHost(): boolean {
		return this.table !== null && this.table.hostId === SessionManager.userId;
	}

	start(): () => void {
		this.stopLink = this.link.start();
		this.timer = setInterval(this.tick, TICK_MS);
		return () => {
			if (this.timer !== null) clearInterval(this.timer);
			this.stopLink?.();
		};
	}

	playSolo(game: ArcadeGame): void {
		const {userId} = SessionManager;
		if (userId === null) return;
		this.leave();
		this.isSolo = true;
		const table = newTable(this.newId(), game, userId);
		const seated = game === 'board' ? sit(table, COMPUTER_ID) : table;
		this.follow(begin(seated, Date.now(), Math.random));
	}

	openTable(game: ArcadeGame): void {
		const {userId} = SessionManager;
		if (userId === null || !this.isShared) return;
		this.leave();
		this.update(newTable(this.newId(), game, userId));
	}

	join(tableId: string): void {
		const found = this.open.get(tableId);
		if (!found) return;
		this.leave();
		this.leftIds.delete(tableId);
		this.link.send({t: 'join', id: tableId});
	}

	begin(): void {
		if (this.table && this.isHost) this.update(begin(this.table, Date.now(), Math.random));
	}

	again(): void {
		const {table, isSolo} = this;
		if (!table) return;
		if (isSolo) this.playSolo(table.game);
		else this.openTable(table.game);
	}

	leave(): void {
		const {table} = this;
		if (table && !this.isSolo && table.phase !== 'over') {
			this.leftIds.add(table.id);
			this.link.send({t: this.isHost ? 'end' : 'leave', id: table.id});
		}
		this.forget();
	}

	/** Returns false when it is wrong, or null when only the host can tell. */
	guess(typed: string): boolean | null {
		const {table} = this;
		const {userId} = SessionManager;
		if (!table || userId === null) return null;
		if (!this.isHost) {
			this.link.send({t: 'guess', id: table.id, r: table.round, w: typed.trim().slice(0, LONGEST_GUESS)});
			return null;
		}
		const next = guess(table, userId, typed, Date.now());
		if (next === table) return false;
		this.update(next);
		return true;
	}

	draw(ms: number): void {
		const {table} = this;
		const {userId} = SessionManager;
		if (!table || userId === null) return;
		const next = draw(table, userId, ms, Date.now());
		if (this.isHost) {
			this.update(next);
			return;
		}
		// The others learn about it from the host. Until then this is only for show.
		const mine = next.players.find(({id}) => id === userId)?.ms ?? null;
		if (next === table || mine === null) return;
		this.link.send({t: 'draw', id: table.id, r: table.round, ms: mine});
		this.table = {...table, players: next.players};
	}

	place(square: number): void {
		const {table} = this;
		const {userId} = SessionManager;
		if (!table || userId === null) return;
		if (this.isHost) this.update(place(table, userId, square, Date.now()));
		else this.link.send({t: 'place', id: table.id, s: square});
	}

	private newId(): string {
		return `${Date.now().toString(36)}${randomSeed().toString(36)}`;
	}

	private forget(): void {
		this.table = null;
		this.prize = null;
		this.isSolo = false;
	}

	private follow(table: Table): void {
		const wasOver = this.table?.id === table.id && this.table.phase === 'over';
		if (this.table?.id !== table.id) this.prize = null;
		if (table.turnId === COMPUTER_ID && this.table?.turnId !== COMPUTER_ID) {
			this.thinksUntil = Date.now() + COMPUTER_THINKS_MS;
		}
		this.table = table;
		if (table.phase !== 'over' || wasOver) return;
		this.prize = Progress.noteGame('arcade', prizeOf(table, SessionManager.userId ?? ''));
	}

	/** Only for the host. */
	private update(table: Table): void {
		if (table === this.table) return;
		this.follow(table);
		this.send();
	}

	private send(): void {
		if (!this.table || this.isSolo) return;
		this.sentAt = Date.now();
		this.link.send({t: 'table', table: encodeTable(this.table, this.sentAt)});
	}

	private handleOpen(): void {
		this.isShared = true;
		if (this.isHost) this.send();
	}

	private handleClose(): void {
		this.isShared = false;
		this.open = new Map();
		if (!this.isSolo) this.forget();
	}

	private tick(): void {
		const now = Date.now();
		if ([...this.open.values()].some(({heardAt}) => now - heardAt > HOST_GONE_MS)) {
			this.open = new Map([...this.open].filter(([, {heardAt}]) => now - heardAt <= HOST_GONE_MS));
		}
		const {table} = this;
		if (!table || table.phase === 'over') return;
		if (!this.isHost) {
			if (now - this.heardAt > HOST_GONE_MS) this.forget();
			return;
		}
		let next = passTime(table, now, Math.random);
		if (this.isSolo) {
			if (next.turnId === COMPUTER_ID && next.phase === 'go' && now >= this.thinksUntil) {
				next = place(next, COMPUTER_ID, computerSquare(next.board, Math.random), now);
			}
		} else {
			const people = peopleInCall();
			for (const {id} of table.players) {
				if (id !== SessionManager.userId && !people.has(id)) next = leaveTable(next, id, now);
			}
		}
		this.update(next);
		if (now - this.sentAt > HEARTBEAT_MS) this.send();
	}

	private receive(message: unknown, senderId: string): void {
		if (!isRecord(message) || senderId === SessionManager.userId || Relationships.isBlocked(senderId)) return;
		runInAction(() => {
			if (message.t === 'table') {
				const table = parseTable(message.table, Date.now());
				if (table?.hostId === senderId) this.receiveTable(table);
				return;
			}
			if (typeof message.id !== 'string') return;
			if (message.t === 'end') this.receiveEnd(message.id, senderId);
			else if (this.table?.id === message.id && this.isHost) this.receiveMove(this.table, message, senderId);
		});
	}

	private receiveTable(table: Table): void {
		const now = Date.now();
		const isMine = this.table?.id === table.id;
		if (isMine && this.table?.hostId !== table.hostId) return;
		const amIn = !this.leftIds.has(table.id) && table.players.some(({id}) => id === SessionManager.userId);
		if (amIn && (isMine || !this.table || this.table.phase === 'over')) {
			// A finished game stays finished, and is not something to walk in on.
			if (isMine && this.table?.phase === 'over') return;
			if (!isMine && table.phase === 'over') return;
			this.isSolo = false;
			this.heardAt = now;
			this.follow(table);
		} else if (isMine) {
			this.forget();
		}
		const open = new Map(this.open);
		if (table.phase === 'open') open.set(table.id, {table, heardAt: now});
		else open.delete(table.id);
		this.open = open;
	}

	private receiveEnd(tableId: string, senderId: string): void {
		if (this.table?.id === tableId && this.table.hostId === senderId && this.table.phase !== 'over') this.forget();
		if (this.open.get(tableId)?.table.hostId !== senderId) return;
		this.open = new Map([...this.open].filter(([id]) => id !== tableId));
	}

	private receiveMove(table: Table, message: Record<string, unknown>, senderId: string): void {
		const now = Date.now();
		if (message.t === 'join') {
			this.update(sit(table, senderId));
		} else if (message.t === 'leave') {
			this.update(leaveTable(table, senderId, now));
		} else if (message.t === 'guess' && message.r === table.round && typeof message.w === 'string') {
			this.update(guess(table, senderId, message.w, now));
		} else if (message.t === 'draw' && message.r === table.round && typeof message.ms === 'number') {
			if (Number.isFinite(message.ms)) this.update(draw(table, senderId, message.ms, now));
		} else if (message.t === 'place' && Number.isInteger(message.s)) {
			this.update(place(table, senderId, Number(message.s), now));
		}
	}
}

export default new Arcade();
