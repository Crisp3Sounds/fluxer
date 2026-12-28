// SPDX-License-Identifier: AGPL-3.0-or-later

import Arcade from '@app/features/mods/arcade/Arcade';
import styles from '@app/features/mods/arcade/Arcade.module.css';
import {
	ARCADE_GAMES,
	COMPUTER_ID,
	GAME_INFO,
	type Player,
	type Table,
	TOO_EARLY_MS,
} from '@app/features/mods/arcade/ArcadeRules';
import questStyles from '@app/features/mods/quest/Quest.module.css';
import {playerName} from '@app/features/mods/quest/TeamGame';
import {useNow} from '@app/features/mods/quest/UseNow';
import SessionManager from '@app/features/platform/state/AuthSession';
import {Button} from '@app/features/ui/button/Button';
import {Input} from '@app/features/ui/components/form/FormInput';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useLayoutEffect, useRef, useState} from 'react';

const MARKS = ['✕', '◯'];

function nameOf(id: string): string {
	if (id === COMPUTER_ID) return 'The computer';
	return id === SessionManager.userId ? 'You' : playerName(id);
}

function drawText({ms}: Player): string {
	if (ms === null) return '';
	return ms >= TOO_EARLY_MS ? 'too early' : `${ms} ms`;
}

function Scores({table}: {table: Table}) {
	if (table.players.length === 1 && table.phase !== 'open') {
		return (
			<p className={questStyles.muted} data-flx="mods.arcade.arcade-card.score">
				{`Round ${table.round} of ${GAME_INFO[table.game].rounds}. Your score: ${table.players[0].score}`}
			</p>
		);
	}
	return (
		<ul className={styles.scores} data-flx="mods.arcade.arcade-card.scores">
			{table.players.map((player, index) => (
				<li
					key={player.id}
					className={clsx(styles.score, table.turnId === player.id && styles.turn)}
					data-flx="mods.arcade.arcade-card.scores.item"
				>
					<strong data-flx="mods.arcade.arcade-card.scores.name">
						{table.game === 'board' ? `${nameOf(player.id)} ${MARKS[index]}` : nameOf(player.id)}
					</strong>
					{table.game !== 'board' && table.phase !== 'open' ? (
						<span className={questStyles.muted} data-flx="mods.arcade.arcade-card.scores.points">
							{[player.score, table.game === 'draw' && drawText(player)]
								.filter((part) => part || part === 0)
								.join(', ')}
						</span>
					) : null}
				</li>
			))}
		</ul>
	);
}

function roundNews(table: Table): string {
	const reveal = table.game === 'words' ? ` The word was ${table.answer}.` : '';
	if (!table.winnerId) return `Nobody got that one.${reveal}`;
	const name = nameOf(table.winnerId);
	if (table.game === 'words') return `${name} got it!${reveal}`;
	const winner = table.players.find(({id}) => id === table.winnerId);
	return `${name} ${name === 'You' ? 'were' : 'was'} fastest${winner ? ` with ${drawText(winner)}` : ''}.`;
}

function WordGame({table}: {table: Table}) {
	const [typed, setTyped] = useState('');
	const [isWrong, setIsWrong] = useState(false);
	const secondsLeft = Math.max(0, Math.ceil((table.until - useNow(500)) / 1000));
	const submit = (event: React.FormEvent): void => {
		event.preventDefault();
		if (!typed.trim()) return;
		setIsWrong(Arcade.guess(typed) === false);
		setTyped('');
	};
	return (
		<>
			<div
				className={styles.letters}
				role="img"
				aria-label={[...table.letters].join(' ')}
				data-flx="mods.arcade.arcade-card.word-game.letters"
			>
				{[...table.letters].map((letter, index) => (
					<span key={index} className={styles.letter} data-flx="mods.arcade.arcade-card.word-game.letter">
						{letter}
					</span>
				))}
			</div>
			<form className={styles.guess} onSubmit={submit} data-flx="mods.arcade.arcade-card.word-game.form">
				<Input
					label="Your answer"
					value={typed}
					onChange={(event) => setTyped(event.target.value)}
					autoComplete="off"
					autoFocus
					spellCheck={false}
					data-flx="mods.arcade.arcade-card.word-game.input"
				/>
				<Button type="submit" variant="primary" small data-flx="mods.arcade.arcade-card.word-game.button.answer">
					Answer
				</Button>
			</form>
			<p role="status" className={questStyles.muted} data-flx="mods.arcade.arcade-card.word-game.status">
				{`${isWrong ? 'Not that one. ' : ''}${secondsLeft}s left`}
			</p>
		</>
	);
}

function DrawGame({table}: {table: Table}) {
	const isGo = table.phase === 'go';
	const shownAt = useRef(0);
	useLayoutEffect(() => {
		if (isGo) shownAt.current = performance.now();
	}, [isGo]);
	const mine = table.players.find(({id}) => id === SessionManager.userId);
	const hasDrawn = mine != null && mine.ms !== null;
	let text = isGo ? 'Now!' : 'Wait for green…';
	if (mine && hasDrawn) text = mine.ms === TOO_EARLY_MS ? 'Too early!' : drawText(mine);
	return (
		<button
			type="button"
			className={clsx(styles.pad, isGo && !hasDrawn && styles.green)}
			disabled={hasDrawn}
			onPointerDown={() => Arcade.draw(isGo ? performance.now() - shownAt.current : 0)}
			onKeyDown={(event) => {
				if (event.repeat || (event.key !== ' ' && event.key !== 'Enter')) return;
				event.preventDefault();
				Arcade.draw(isGo ? performance.now() - shownAt.current : 0);
			}}
			data-flx="mods.arcade.arcade-card.draw-game.pad"
		>
			{text}
		</button>
	);
}

function BoardGame({table}: {table: Table}) {
	const isMyTurn = table.turnId === SessionManager.userId;
	return (
		<div className={styles.board} data-flx="mods.arcade.arcade-card.board-game.board">
			{[...table.board].map((mark, square) => (
				<button
					key={square}
					type="button"
					className={styles.square}
					disabled={mark !== ' ' || !isMyTurn}
					aria-label={`Square ${square + 1}, ${mark === ' ' ? 'empty' : nameOf(table.players[Number(mark)]?.id ?? '')}`}
					onClick={() => Arcade.place(square)}
					data-flx="mods.arcade.arcade-card.board-game.square"
				>
					{mark === ' ' ? '' : MARKS[Number(mark)]}
				</button>
			))}
		</div>
	);
}

function turnText(table: Table): string {
	if (table.turnId === SessionManager.userId) return 'Your turn.';
	return `${nameOf(table.turnId)} ${table.turnId === COMPUTER_ID ? 'is thinking' : 'is up'}…`;
}

function endText(table: Table, prize: number | null): string {
	const xp = prize ? ` +${prize} XP.` : '';
	const full = prize === 0 && table.players.some(({score}) => score > 0) ? ' No more XP from small games today.' : '';
	if (table.players.length === 1) return `You got ${table.players[0].score} of ${GAME_INFO[table.game].rounds}.${xp}`;
	if (!table.winnerId) return `A draw.${xp}${full}`;
	return `${nameOf(table.winnerId)} ${table.winnerId === SessionManager.userId ? 'win' : 'wins'}!${xp}${full}`;
}

const Playing = observer(function Playing({table}: {table: Table}) {
	const {isHost, prize} = Arcade;
	const {phase, game, round} = table;
	const isRunning = phase === 'wait' || phase === 'go';
	const isTooFew = game === 'board' && table.players.length < 2;
	return (
		<>
			<Scores table={table} data-flx="mods.arcade.arcade-card.playing.scores" />
			{phase === 'open' ? (
				<p role="status" data-flx="mods.arcade.arcade-card.playing.waiting">
					{isHost ? 'Others in the call can join from their Games tab.' : `${nameOf(table.hostId)} starts the game.`}
				</p>
			) : null}
			{game === 'words' && isRunning ? (
				<WordGame key={round} table={table} data-flx="mods.arcade.arcade-card.playing.words" />
			) : null}
			{game === 'draw' && isRunning ? (
				<DrawGame key={round} table={table} data-flx="mods.arcade.arcade-card.playing.draw" />
			) : null}
			{game === 'board' && phase !== 'open' ? (
				<BoardGame table={table} data-flx="mods.arcade.arcade-card.playing.board" />
			) : null}
			{game === 'board' && isRunning ? (
				<p role="status" className={questStyles.muted} data-flx="mods.arcade.arcade-card.playing.turn">
					{turnText(table)}
				</p>
			) : null}
			{phase === 'between' ? (
				<p role="status" className={styles.news} data-flx="mods.arcade.arcade-card.playing.news">
					{roundNews(table)}
				</p>
			) : null}
			{phase === 'over' ? (
				<p role="status" className={styles.news} data-flx="mods.arcade.arcade-card.playing.end">
					{endText(table, prize)}
				</p>
			) : null}
			<div className={questStyles.actions} data-flx="mods.arcade.arcade-card.playing.actions">
				{phase === 'open' && isHost ? (
					<Button
						variant="primary"
						small
						disabled={isTooFew}
						onClick={Arcade.begin}
						data-flx="mods.arcade.arcade-card.playing.button.begin"
					>
						{isTooFew ? 'Waiting for one more' : 'Start'}
					</Button>
				) : null}
				{phase === 'over' ? (
					<Button
						variant="primary"
						small
						onClick={Arcade.again}
						data-flx="mods.arcade.arcade-card.playing.button.again"
					>
						Play again
					</Button>
				) : null}
				<Button
					variant="secondary"
					small
					onClick={Arcade.leave}
					data-flx="mods.arcade.arcade-card.playing.button.leave"
				>
					{phase === 'over' ? 'Done' : 'Leave'}
				</Button>
			</div>
		</>
	);
});

const Choosing = observer(function Choosing() {
	const {isShared, open} = Arcade;
	return (
		<>
			{[...open.values()].map(({table}) => (
				<div key={table.id} className={questStyles.player} data-flx="mods.arcade.arcade-card.choosing.table">
					<strong className={questStyles.levelText} data-flx="mods.arcade.arcade-card.choosing.table-name">
						{`${nameOf(table.hostId)} wants to play ${GAME_INFO[table.game].name.toLowerCase()}`}
					</strong>
					<Button
						variant="primary"
						small
						disabled={table.players.length >= GAME_INFO[table.game].most}
						onClick={() => Arcade.join(table.id)}
						data-flx="mods.arcade.arcade-card.choosing.button.join"
					>
						Join
					</Button>
				</div>
			))}
			<div className={questStyles.modes} data-flx="mods.arcade.arcade-card.choosing.games">
				{ARCADE_GAMES.map((game) => (
					<div key={game} className={questStyles.mode} data-flx="mods.arcade.arcade-card.choosing.game">
						<strong data-flx="mods.arcade.arcade-card.choosing.game-name">{GAME_INFO[game].name}</strong>
						<span className={questStyles.muted} data-flx="mods.arcade.arcade-card.choosing.game-hint">
							{GAME_INFO[game].hint}
						</span>
						<div className={questStyles.actions} data-flx="mods.arcade.arcade-card.choosing.game-actions">
							<Button
								variant={isShared ? 'secondary' : 'primary'}
								small
								aria-label={`Play ${GAME_INFO[game].name.toLowerCase()} on your own`}
								onClick={() => Arcade.playSolo(game)}
								data-flx="mods.arcade.arcade-card.choosing.button.solo"
							>
								Solo
							</Button>
							{isShared ? (
								<Button
									variant="primary"
									small
									aria-label={`Play ${GAME_INFO[game].name.toLowerCase()} with the call`}
									onClick={() => Arcade.openTable(game)}
									data-flx="mods.arcade.arcade-card.choosing.button.call"
								>
									With the call
								</Button>
							) : null}
						</div>
					</div>
				))}
			</div>
			<p className={questStyles.muted} data-flx="mods.arcade.arcade-card.choosing.note">
				{`${isShared ? '' : 'Join a call with friends who use this build to play together. '}In any chat, /scramble, /guess and /rps are just for you, and /wordrace starts a race for everyone there.`}
			</p>
		</>
	);
});

export const ArcadeCard = observer(function ArcadeCard() {
	const {table} = Arcade;
	return (
		<section className={questStyles.card} data-flx="mods.arcade.arcade-card.card">
			<h3 className={questStyles.cardTitle} data-flx="mods.arcade.arcade-card.title">
				{table ? GAME_INFO[table.game].name : 'Small games'}
			</h3>
			{table ? (
				<Playing table={table} data-flx="mods.arcade.arcade-card.playing" />
			) : (
				<Choosing data-flx="mods.arcade.arcade-card.choosing" />
			)}
		</section>
	);
});
