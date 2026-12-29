// SPDX-License-Identifier: AGPL-3.0-or-later

const DAY_MS = 24 * 60 * 60 * 1000;
const NEW_FACE_DAYS = 30;
const MOON_CYCLE_DAYS = 29.530588853;
/** A new moon that everything else is counted from. */
const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14);

/** What everyone can work out about an account from the moment it was made. Counted in UTC, so all see the same. */
export type AccountBadgeId =
	| 'cakeDay'
	| 'oldSoul'
	| 'newFace'
	| 'fullMoon'
	| 'pumpkinHeart'
	| 'snowborn'
	| 'luckySeven';

export function yearsSince(joined: Date, now: Date): number {
	const hadBirthday =
		now.getUTCMonth() > joined.getUTCMonth() ||
		(now.getUTCMonth() === joined.getUTCMonth() && now.getUTCDate() >= joined.getUTCDate());
	return now.getUTCFullYear() - joined.getUTCFullYear() - (hadBirthday ? 0 : 1);
}

export function isCakeDay(joined: Date, now: Date): boolean {
	return (
		yearsSince(joined, now) > 0 &&
		now.getUTCMonth() === joined.getUTCMonth() &&
		now.getUTCDate() === joined.getUTCDate()
	);
}

export function isFullMoon(date: Date): boolean {
	const days = (date.getTime() - KNOWN_NEW_MOON_MS) / DAY_MS;
	const age = ((days % MOON_CYCLE_DAYS) + MOON_CYCLE_DAYS) % MOON_CYCLE_DAYS;
	return Math.abs(age - MOON_CYCLE_DAYS / 2) < 1;
}

export function accountBadges(joined: Date, now: Date): Array<AccountBadgeId> {
	const earned: Array<AccountBadgeId> = [];
	if (isCakeDay(joined, now)) earned.push('cakeDay');
	if (yearsSince(joined, now) > 0) earned.push('oldSoul');
	if (now.getTime() - joined.getTime() < NEW_FACE_DAYS * DAY_MS) earned.push('newFace');
	if (isFullMoon(joined)) earned.push('fullMoon');
	if (joined.getUTCMonth() === 9) earned.push('pumpkinHeart');
	if (joined.getUTCMonth() === 11) earned.push('snowborn');
	if (joined.getUTCSeconds() % 10 === 7) earned.push('luckySeven');
	return earned;
}
