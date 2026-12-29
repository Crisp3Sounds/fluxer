// SPDX-License-Identifier: AGPL-3.0-or-later

import type {AccountBadgeId} from '@app/features/mods/badges/BadgeRules';

export type FunBadgeId = AccountBadgeId | 'developer' | 'playerTwo' | 'rpgAdventurer' | 'rpgMaster';

// Little enamel pins, 48 by 48: a dark rim, one flat color, and a light edge along the top left.
const INK = '#1d1a2b';

function pin(shape: string, color: string, light: string, picture: string): string {
	return (
		`<path d="${shape}" fill="${INK}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>` +
		`<path d="${shape}" fill="${color}"/>` +
		`<path d="${shape}" fill="none" stroke="${light}" stroke-width="2.4" stroke-linejoin="round" pathLength="100" stroke-dasharray="46 100" stroke-dashoffset="8"/>${picture}`
	);
}

const ROUND = 'M6 24A18 18 0 0 1 42 24A18 18 0 0 1 6 24Z';
const HEX = 'M7 14.200L24 5L41 14.200V33.800L24 43L7 33.800Z';
const SHIELD = 'M7 8H41V25Q40 37 24 43Q8 37 7 25Z';
const SQUARE = 'M7 12Q7 7 12 7H36Q41 7 41 12V36Q41 41 36 41H12Q7 41 7 36Z';

const ART: Record<FunBadgeId, string> = {
	developer: pin(
		HEX,
		'#0f8f82',
		'#9ff3e2',
		`<path d="M18.500 17L11.500 24L18.500 31M29.500 17L36.500 24L29.500 31" fill="none" stroke="#fff" stroke-width="4.200" stroke-linecap="round" stroke-linejoin="round"/><path d="M26.500 14.500L21.500 33.500" stroke="#ffd45c" stroke-width="4" stroke-linecap="round"/>`,
	),
	cakeDay: pin(
		ROUND,
		'#ef6f9b',
		'#ffd0df',
		`<path d="M13 26H35V34Q24 39 13 34Z" fill="#fff6e6"/><path d="M12 25Q12 20 17 20H31Q36 20 36 25V27Q33 31 30 27Q27 32 24 27.500Q21 32 18 27Q15 31 12 27Z" fill="#8a4b2f"/><path d="M24 20V13.500" stroke="#7fd6ff" stroke-width="3.400"/><path d="M24 7Q28 11 24 14Q20 11 24 7Z" fill="#ffd45c"/>`,
	),
	oldSoul: pin(
		SHIELD,
		'#8a5a34',
		'#e8b988',
		`<path d="M22 27H26V37H22Z" fill="#4a2d18"/><path d="M24 10Q31 10 31 15.500Q36 17 35 22Q34 28 27 27H21Q14 28 13 22Q12 17 17 15.500Q17 10 24 10Z" fill="#6fbf6a"/><path d="M18 18Q19 13.500 24 13.500" fill="none" stroke="#c3efb2" stroke-width="2.600" stroke-linecap="round"/>`,
	),
	newFace: pin(
		ROUND,
		'#7cc85a',
		'#d6f5b8',
		`<path d="M24 36V23" stroke="#2d5a2a" stroke-width="3.600" stroke-linecap="round"/><path d="M24 25Q13 25 12 14Q23 13 24 25Z" fill="#f4ffe2"/><path d="M24 22Q25 12 36 12Q36 22 24 22Z" fill="#f4ffe2"/>`,
	),
	fullMoon: pin(
		ROUND,
		'#3b4a9c',
		'#aab8ff',
		`<circle cx="24" cy="24" r="12" fill="#fff3c9"/><g fill="#dccb93"><circle cx="20" cy="20" r="3"/><circle cx="28.500" cy="25.500" r="3.800"/><circle cx="20.500" cy="29.500" r="2"/></g>`,
	),
	pumpkinHeart: pin(
		'M24 41C4 29 6 14 15 13Q21 12.500 24 18Q27 12.500 33 13C42 14 44 29 24 41Z',
		'#f07f26',
		'#ffd09a',
		`<path d="M23 17Q22 9 28 7" fill="none" stroke="#5c8a3a" stroke-width="4" stroke-linecap="round"/><path d="M14.500 25L18 19.500L21.500 25ZM26.500 25L30 19.500L33.500 25ZM15 28.500L19 30L21 28.500L24 31L27 28.500L29 30L33 28.500Q30 35 24 36Q18 35 15 28.500Z" fill="#3b1606"/>`,
	),
	snowborn: pin(
		HEX,
		'#5aa9e6',
		'#dcf1ff',
		`<path d="M24 11.500V36.500M13.200 17.800L34.800 30.200M34.800 17.800L13.200 30.200M20.500 14.500L24 18L27.500 14.500M20.500 33.500L24 30L27.500 33.500" fill="none" stroke="#fff" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/>`,
	),
	luckySeven: pin(
		SQUARE,
		'#d23b4e',
		'#ffb0b0',
		`<path d="M14 14H34V19.500Q26.500 26 26 35H18.500Q19 26.500 26 20.500H14Z" fill="#ffe27a" stroke="${INK}" stroke-width="1.600" stroke-linejoin="round"/>`,
	),
	playerTwo: pin(
		'M12 14H36Q42 14 43 22L44 32Q44 38 39 37.500Q36 37 33 32H15Q12 37 9 37.500Q4 38 4 32L5 22Q6 14 12 14Z',
		'#7a5cd6',
		'#d3c5ff',
		`<path d="M15.500 18.500V27.500M11 23H20" stroke="#fff" stroke-width="3.800" stroke-linecap="round"/><circle cx="29.500" cy="25.500" r="2.700" fill="#ffd45c"/><circle cx="35.500" cy="20.500" r="2.700" fill="#7ff0c0"/>`,
	),
	rpgAdventurer: pin(
		SHIELD,
		'#d9822b',
		'#ffd39c',
		`<path d="M24 11L29 21L40 22.500L32 30L34 40L24 35L14 40L16 30L8 22.500L19 21Z" fill="#fff3c9" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`,
	),
	rpgMaster: pin(
		HEX,
		'#7a1fa2',
		'#e6b6ff',
		`<path d="M13 26L17 16L24 22L31 16L35 26Z" fill="#e0b13c" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><path d="M14 29H34V33H14Z" fill="#e0b13c" stroke="${INK}" stroke-width="1.8"/><circle cx="24" cy="36" r="2.2" fill="#ffd45c"/>`,
	),
};

const urls = new Map<FunBadgeId, string>();

export function funBadgeImage(id: FunBadgeId): string {
	const known = urls.get(id);
	if (known) return known;
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 48 48">${ART[id]}</svg>`;
	const url = `data:image/svg+xml,${encodeURIComponent(svg)}`;
	urls.set(id, url);
	return url;
}
