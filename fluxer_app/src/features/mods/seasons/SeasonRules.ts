// SPDX-License-Identifier: AGPL-3.0-or-later

export const SEASON_IDS = [
	'christmas',
	'newYear',
	'winter',
	'valentines',
	'clovers',
	'blossom',
	'fireflies',
	'halloween',
	'leaves',
] as const;

export type SeasonId = (typeof SEASON_IDS)[number];
export type SeasonAmount = 'little' | 'normal' | 'lots';

interface SeasonInfo {
	label: string;
	dates: string;
	/** Month times 100 plus the day, both ends included. One that runs past New Year has its end before its start. */
	spans: ReadonlyArray<readonly [number, number]>;
}

export const SEASONS: Record<SeasonId, SeasonInfo> = {
	christmas: {label: 'Christmas snow and lights', dates: 'December 1 to 29', spans: [[1201, 1229]]},
	newYear: {label: 'New Year fireworks', dates: 'December 30 to January 2', spans: [[1230, 102]]},
	winter: {label: 'Snow', dates: 'January 3 to February 9', spans: [[103, 209]]},
	valentines: {label: "Valentine's hearts", dates: 'February 10 to 15', spans: [[210, 215]]},
	clovers: {label: "St. Patrick's clovers", dates: 'March 14 to 18', spans: [[314, 318]]},
	blossom: {label: 'Spring blossom', dates: 'March 20 to April 30', spans: [[320, 430]]},
	fireflies: {label: 'Summer fireflies', dates: 'June 20 to August 31', spans: [[620, 831]]},
	halloween: {label: 'Halloween pumpkins and bats', dates: 'October 1 to 31', spans: [[1001, 1031]]},
	leaves: {
		label: 'Autumn leaves',
		dates: 'September 22 to 30, and November',
		spans: [
			[922, 930],
			[1101, 1130],
		],
	},
};

export function isSeasonId(value: unknown): value is SeasonId {
	return SEASON_IDS.some((id) => id === value);
}

function includes([start, end]: readonly [number, number], day: number): boolean {
	return start <= end ? day >= start && day <= end : day >= start || day <= end;
}

export function seasonOn(date: Date): SeasonId | null {
	const day = (date.getMonth() + 1) * 100 + date.getDate();
	return SEASON_IDS.find((id) => SEASONS[id].spans.some((span) => includes(span, day))) ?? null;
}
