// SPDX-License-Identifier: AGPL-3.0-or-later

import {answerTo, isSameWord, randomWord, scramble} from '@app/features/mods/arcade/Words';
import Progress from '@app/features/mods/quest/Progress';
import {shareInChat} from '@app/features/mods/quest/ShareInChat';
import SessionManager from '@app/features/platform/state/AuthSession';
import Relationships from '@app/features/relationship/state/Relationships';

const SCRAMBLE_XP = 8;
const GUESS_XP = 10;
const RPS_XP = 4;
const RACE_XP = 20;
const MOST_GUESSES = 7;
const HIGHEST_NUMBER = 100;
const RACE_MS = 2 * 60_000;
const RACE_EVERY_MS = 30_000;
const RPS = ['rock', 'paper', 'scissors'] as const;

const RACE_TEXT = /^🔤 \*\*Word race!\*\* Unscramble `([A-Z](?: [A-Z]){3,11})`/u;

interface Race {
	answer: string;
	startedBy: string;
	until: number;
}

let word: {answer: string; letters: string} | null = null;
let number: {secret: number; guesses: number} | null = null;
let racedAt = 0;
const races = new Map<string, Race>();

function rewarded(xp: number): string {
	const earned = Progress.noteGame('arcade', xp);
	return earned > 0 ? `**+${earned} XP**` : 'You already earned all the XP small games give today.';
}

function newWord(): {answer: string; letters: string} {
	const answer = randomWord(Math.random);
	return {answer, letters: scramble(answer, Math.random)};
}

function spaced(letters: string): string {
	return [...letters].join(' ');
}

export function playScramble(typed: string): string {
	if (typed === 'skip' && word) {
		const {answer} = word;
		word = newWord();
		return `It was **${answer}**. Next: \`${spaced(word.letters)}\`. Answer with \`/scramble yourword\`.`;
	}
	word ??= newWord();
	const puzzle = `\`${spaced(word.letters)}\``;
	if (typed === '' || typed === 'skip') {
		return `**Scramble.** What word is this? ${puzzle}\nAnswer with \`/scramble yourword\`, or \`/scramble skip\`.`;
	}
	if (!isSameWord(typed, word.answer)) return `Not **${typed}**. Look again: ${puzzle}`;
	const {answer} = word;
	word = newWord();
	return `**${answer}** is right! ${rewarded(SCRAMBLE_XP)}\nNext: \`${spaced(word.letters)}\``;
}

export function playGuess(typed: string): string {
	number ??= {secret: 1 + Math.floor(Math.random() * HIGHEST_NUMBER), guesses: 0};
	const guess = Number(typed);
	if (!/^\d{1,3}$/u.test(typed) || guess < 1 || guess > HIGHEST_NUMBER) {
		return `**Guess the number.** I am thinking of one from 1 to ${HIGHEST_NUMBER}. You have ${MOST_GUESSES - number.guesses} guesses left. Try \`/guess 50\`.`;
	}
	const {secret} = number;
	const guesses = number.guesses + 1;
	if (guess === secret) {
		number = null;
		return `**${secret}** it is! You got it in ${guesses}. ${rewarded(GUESS_XP)}`;
	}
	if (guesses >= MOST_GUESSES) {
		number = null;
		return `Out of guesses. It was **${secret}**. Type \`/guess\` for another one.`;
	}
	number = {secret, guesses};
	return `${guess < secret ? 'Higher' : 'Lower'} than ${guess}. ${MOST_GUESSES - guesses} guesses left.`;
}

export function playRps(typed: string): string {
	const mine = RPS.findIndex((shape) => shape === typed);
	if (mine < 0) return 'Pick one: `/rps rock`, `/rps paper` or `/rps scissors`.';
	const theirs = Math.floor(Math.random() * RPS.length);
	const start = `**${RPS[mine]}** against **${RPS[theirs]}**.`;
	if (mine === theirs) return `${start} A draw. Again?`;
	return (mine - theirs + RPS.length) % RPS.length === 1
		? `${start} You win! ${rewarded(RPS_XP)}`
		: `${start} You lose this one.`;
}

/** The only small game that sends something: a puzzle for everyone in the chat. */
export function startRace(channelId: string): string | null {
	const now = Date.now();
	if (now - racedAt < RACE_EVERY_MS) return 'Give the last word race a moment before you start another one.';
	racedAt = now;
	const {letters} = newWord();
	void shareInChat(channelId, `🔤 **Word race!** Unscramble \`${spaced(letters)}\`. The first to type it here wins.`);
	return null;
}

/** Follows word races in chat. Returns what to tell you about it, if anything. */
export function noticeRaceMessage(channelId: string, content: string, authorId: string): string | null {
	if (!Progress.isShown || Relationships.isBlocked(authorId)) return null;
	const now = Date.now();
	const letters = RACE_TEXT.exec(content)?.[1].replaceAll(' ', '');
	const answer = letters ? answerTo(letters) : null;
	if (answer !== null) {
		races.set(channelId, {answer, startedBy: authorId, until: now + RACE_MS});
		return null;
	}
	const race = races.get(channelId);
	if (!race || !isSameWord(content, race.answer)) return null;
	races.delete(channelId);
	if (now > race.until) return null;
	const {userId} = SessionManager;
	if (authorId === userId) return `**${race.answer}** is right, and you were first! ${rewarded(RACE_XP)}`;
	return race.startedBy === userId ? `Somebody got **${race.answer}**. Type \`/wordrace\` for another one.` : null;
}
