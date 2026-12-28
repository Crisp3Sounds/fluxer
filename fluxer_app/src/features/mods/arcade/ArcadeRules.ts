// SPDX-License-Identifier: AGPL-3.0-or-later

import {isSameWord, randomWord, scramble} from '@app/features/mods/arcade/Words';
import {isRecord} from '@fluxer/record_utils/src/RecordGuards';

export const ARCADE_GAMES = ['words', 'draw', 'board'] as const;
export type ArcadeGame = (typeof ARCADE_GAMES)[number];

export const GAME_INFO: Record<ArcadeGame, {name: string; hint: string; most: number; rounds: number}> = {
	words: {name: 'Word race', hint: 'Unscramble the word before anyone else. Five rounds.', most: 10, rounds: 5},
	draw: {name: 'Quick draw', hint: 'Wait for green, then click. The fastest wins. Five rounds.', most: 10, rounds: 5},
	board: {name: 'Tic-tac-toe', hint: 'Three in a row wins. For two.', most: 2, rounds: 1},
};

/** Who you play against when nobody else is around. */
export const COMPUTER_ID = 'computer';

export const PHASES = ['open', 'wait', 'go', 'between', 'over'] as const;
export type Phase = (typeof PHASES)[number];

export interface Player {
	id: string;
	score: number;
	/** How long this round's draw took. Too early counts as the slowest there is. */
	ms: number | null;
}

export interface Table {
	id: string;
	game: ArcadeGame;
	hostId: string;
	phase: Phase;
	round: number;
	players: ReadonlyArray<Player>;
	/** The scrambled letters. */
	letters: string;
	/** Only the host knows it before the round is over. */
	answer: string;
	/** Nine squares, each a space or the number of the player who took it. */
	board: string;
	turnId: string;
	/** Who won the last round, or the whole game once it is over. Empty for a draw. */
	winnerId: string;
	/** When this phase ends, by the clock of the host. */
	until: number;
}

export const TOO_EARLY_MS = 9999;
const FASTEST_HUMAN_MS = 90;
const EMPTY_BOARD = ' '.repeat(9);
const WORD_MS = 45_000;
const GO_MS = 3000;
const LONGEST_WAIT_MS = 5000;
const SHORTEST_WAIT_MS = 1500;
const BETWEEN_MS = 3500;
const TURN_MS = 30_000;
const LINES = [
	[0, 1, 2],
	[3, 4, 5],
	[6, 7, 8],
	[0, 3, 6],
	[1, 4, 7],
	[2, 5, 8],
	[0, 4, 8],
	[2, 4, 6],
];

function newPlayer(id: string): Player {
	return {id, score: 0, ms: null};
}

export function newTable(id: string, game: ArcadeGame, hostId: string): Table {
	return {
		id,
		game,
		hostId,
		phase: 'open',
		round: 0,
		players: [newPlayer(hostId)],
		letters: '',
		answer: '',
		board: EMPTY_BOARD,
		turnId: '',
		winnerId: '',
		until: 0,
	};
}

export function sit(table: Table, userId: string): Table {
	const isIn = table.players.some(({id}) => id === userId);
	if (table.phase !== 'open' || isIn || table.players.length >= GAME_INFO[table.game].most) return table;
	return {...table, players: [...table.players, newPlayer(userId)]};
}

function startRound(table: Table, now: number, random: () => number): Table {
	const round = table.round + 1;
	const fresh = {...table, round, winnerId: '', players: table.players.map((player) => ({...player, ms: null}))};
	if (table.game === 'words') {
		const answer = randomWord(random);
		return {...fresh, phase: 'go', answer, letters: scramble(answer, random), until: now + WORD_MS};
	}
	if (table.game === 'draw') {
		const wait = SHORTEST_WAIT_MS + random() * (LONGEST_WAIT_MS - SHORTEST_WAIT_MS);
		return {...fresh, phase: 'wait', until: now + Math.round(wait)};
	}
	const first = table.players[Math.floor(random() * table.players.length)];
	return {...fresh, phase: 'go', board: EMPTY_BOARD, turnId: first.id, until: now + TURN_MS};
}

export function begin(table: Table, now: number, random: () => number): Table {
	if (table.phase !== 'open' || (table.game === 'board' && table.players.length < 2)) return table;
	return startRound(table, now, random);
}

/** Nobody when the highest score is shared. */
function leaderOf(players: ReadonlyArray<Player>): string {
	const best = Math.max(...players.map(({score}) => score));
	const leaders = players.filter(({score}) => score === best && best > 0);
	return leaders.length === 1 ? leaders[0].id : '';
}

function finish(table: Table): Table {
	return {...table, phase: 'over', winnerId: leaderOf(table.players), turnId: ''};
}

function endRound(table: Table, winnerId: string, now: number): Table {
	const players = table.players.map((player) =>
		player.id === winnerId ? {...player, score: player.score + 1} : player,
	);
	const ended = {...table, players, winnerId};
	return table.game === 'board' ? finish(ended) : {...ended, phase: 'between', until: now + BETWEEN_MS};
}

export function guess(table: Table, userId: string, typed: string, now: number): Table {
	const isIn = table.players.some(({id}) => id === userId);
	if (table.game !== 'words' || table.phase !== 'go' || !isIn || !isSameWord(typed, table.answer)) return table;
	return endRound(table, userId, now);
}

function fastestOf(players: ReadonlyArray<Player>): string {
	const drawn = players.filter(({ms}) => ms !== null && ms < TOO_EARLY_MS);
	return drawn.sort((a, b) => (a.ms ?? 0) - (b.ms ?? 0))[0]?.id ?? '';
}

/** Everyone times their own draw, so a slow connection is no disadvantage. */
export function draw(table: Table, userId: string, ms: number, now: number): Table {
	const isRunning = table.phase === 'wait' || table.phase === 'go';
	const player = table.players.find(({id}) => id === userId);
	if (table.game !== 'draw' || !isRunning || !player || player.ms !== null) return table;
	const isEarly = table.phase === 'wait' || ms < FASTEST_HUMAN_MS;
	const time = isEarly ? TOO_EARLY_MS : Math.min(TOO_EARLY_MS, Math.round(ms));
	const drawn = {
		...table,
		players: table.players.map((other) => (other.id === userId ? {...other, ms: time} : other)),
	};
	return drawn.players.every((other) => other.ms !== null) ? endRound(drawn, fastestOf(drawn.players), now) : drawn;
}

export function winnerOn(board: string): string | null {
	const line = LINES.find(([a, b, c]) => board[a] !== ' ' && board[a] === board[b] && board[a] === board[c]);
	return line ? board[line[0]] : null;
}

export function place(table: Table, userId: string, square: number, now: number): Table {
	if (table.game !== 'board' || table.phase !== 'go' || table.turnId !== userId) return table;
	if (table.board[square] !== ' ') return table;
	const me = table.players.findIndex(({id}) => id === userId);
	const board = `${table.board.slice(0, square)}${me}${table.board.slice(square + 1)}`;
	const placed = {...table, board, until: now + TURN_MS, turnId: table.players[1 - me].id};
	if (winnerOn(board) !== null) return endRound(placed, userId, now);
	return board.includes(' ') ? placed : finish(placed);
}

/** Good, but not perfect: now and then it does not look ahead. */
export function computerSquare(board: string, random: () => number): number {
	const free = [...board].flatMap((mark, square) => (mark === ' ' ? [square] : []));
	const wins = (mark: string): number | undefined =>
		free.find((square) => winnerOn(`${board.slice(0, square)}${mark}${board.slice(square + 1)}`) !== null);
	const smart = random() < 0.75 ? (wins('1') ?? wins('0')) : wins('1');
	if (smart !== undefined) return smart;
	return free.includes(4) && random() < 0.6 ? 4 : free[Math.floor(random() * free.length)];
}

export function leaveTable(table: Table, userId: string, now: number): Table {
	if (table.phase === 'over' || !table.players.some(({id}) => id === userId)) return table;
	const players = table.players.filter(({id}) => id !== userId);
	const left = {...table, players};
	if (table.phase === 'open') return left;
	if (table.game === 'board') {
		return {...left, phase: 'over', turnId: '', winnerId: players[0]?.id ?? ''};
	}
	const isWaitedFor = table.game === 'draw' && table.phase !== 'between' && players.every(({ms}) => ms !== null);
	return isWaitedFor ? endRound(left, fastestOf(players), now) : left;
}

/** Moves on once the time of a phase is up. */
export function passTime(table: Table, now: number, random: () => number): Table {
	if (table.phase === 'open' || table.phase === 'over' || now < table.until) return table;
	if (table.phase === 'wait') return {...table, phase: 'go', until: now + GO_MS};
	if (table.phase === 'between') {
		return table.round >= GAME_INFO[table.game].rounds ? finish(table) : startRound(table, now, random);
	}
	if (table.game === 'draw') return endRound(table, fastestOf(table.players), now);
	if (table.game === 'words') return endRound(table, '', now);
	// Whoever lets the time run out gives the game away.
	return endRound(table, table.players.find(({id}) => id !== table.turnId)?.id ?? '', now);
}

const WIN_XP: Record<ArcadeGame, number> = {words: 25, draw: 20, board: 15};
const PLAYED_XP = 6;
const SOLO_ROUND_XP: Record<ArcadeGame, number> = {words: 5, draw: 3, board: 0};

export function prizeOf(table: Table, userId: string): number {
	const me = table.players.find(({id}) => id === userId);
	if (table.phase !== 'over' || !me) return 0;
	if (table.game !== 'board' && table.players.length === 1 && table.round < GAME_INFO[table.game].rounds) return 0;
	// On your own there is nobody to beat, so every round you make counts.
	if (table.game !== 'board' && table.players.length === 1) return me.score * SOLO_ROUND_XP[table.game];
	return table.winnerId === userId ? WIN_XP[table.game] : PLAYED_XP;
}

const LONGEST_PHASE_MS = 60_000;
const ID = /^[\w:-]{1,64}$/u;

function isWhole(value: unknown, max: number): value is number {
	return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max;
}

export function encodeTable(table: Table, now: number): Record<string, unknown> {
	const isSecret = table.phase === 'go';
	return {...table, answer: isSecret ? '' : table.answer, until: Math.max(0, table.until - now)};
}

/** Reads what a host sent. Their time left becomes a time by our own clock. */
export function parseTable(value: unknown, now: number): Table | null {
	if (!isRecord(value) || !Array.isArray(value.players)) return null;
	const {id, hostId, round, letters, answer, board, turnId, winnerId, until} = value;
	const game = ARCADE_GAMES.find((candidate) => candidate === value.game);
	const phase = PHASES.find((candidate) => candidate === value.phase);
	if (!game || !phase || typeof id !== 'string' || !ID.test(id)) return null;
	const {most, rounds} = GAME_INFO[game];
	if (value.players.length === 0 || value.players.length > most) return null;
	const players: Array<Player> = [];
	for (const player of value.players) {
		if (!isRecord(player) || typeof player.id !== 'string' || !ID.test(player.id)) return null;
		if (!isWhole(player.score, rounds) || (player.ms !== null && !isWhole(player.ms, TOO_EARLY_MS))) return null;
		players.push({id: player.id, score: player.score, ms: player.ms});
	}
	const ids = new Set(players.map((player) => player.id));
	if (ids.size !== players.length || typeof hostId !== 'string' || !ids.has(hostId)) return null;
	if (!isWhole(round, rounds) || !isWhole(until, LONGEST_PHASE_MS)) return null;
	if (typeof letters !== 'string' || !/^[A-Z]{0,12}$/u.test(letters)) return null;
	if (typeof answer !== 'string' || !/^[a-z]{0,12}$/u.test(answer)) return null;
	if (typeof board !== 'string' || !/^[ 01]{9}$/u.test(board)) return null;
	if (typeof turnId !== 'string' || (turnId !== '' && !ids.has(turnId))) return null;
	if (typeof winnerId !== 'string' || (winnerId !== '' && !ids.has(winnerId))) return null;
	return {id, game, hostId, phase, round, players, letters, answer, board, turnId, winnerId, until: now + until};
}
