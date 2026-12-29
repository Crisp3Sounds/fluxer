// SPDX-License-Identifier: AGPL-3.0-or-later

export interface RpgChangelogEntry {
	date: string;
	title: string;
	changes: ReadonlyArray<string>;
}

/** Notes for people playing the RPG. Newest first. */
export const RPG_CHANGELOG: ReadonlyArray<RpgChangelogEntry> = [
	{
		date: '2026-12-29',
		title: 'FluxRPG seasonal events and the dedicated section',
		changes: [
			'Renamed the RPG to FluxRPG — made by gavndev & crispysounds.',
			'Added Winterfest, Bloomtide, Sunfest and Hallowmoor seasonal events.',
			'Added event currencies, holiday shopkeepers, event titles and limited-time rewards.',
			'Added event bosses in the tower and in-battle holiday events.',
			'Added seasonal themes for the RPG menu and a dedicated FluxRPG settings section.',
		],
	},
	{
		date: '2026-12-29',
		title: 'Guides, tutorials and a few more commands',
		changes: [
			'Added `/start` (and `/rpg start`) with an overview of the RPG and its commands.',
			'Added `/changelog` (and `/rpg changelog`) for RPG updates.',
			'Added a replayable `/tutorial` with step-by-step tasks.',
			'Added `/rpg skills`, `/rpg accolades` and `/rpg challenges` shortcuts.',
		],
	},
	{
		date: '2026-12-29',
		title: 'Bounties, accolades and skill trees',
		changes: [
			'Added three daily bounties with coin, material, chest and XP rewards.',
			'Added 14 permanent accolades, selectable titles and RPG profile badges.',
			'Added the skill tree: Might, Fortune, Focus and Ascendant, 2 points per prestige.',
			'Added `/prestige` and `/bounty` chat commands.',
		],
	},
	{
		date: '2026-12-29',
		title: 'Level 1000 and prestige polish',
		changes: [
			'Levels now cap at 1000.',
			'Max-level and prestige-ready XP bars turn orange.',
			'Prestige ranks have a star badge; Master Prestige has a crown.',
		],
	},
	{
		date: '2026-12-29',
		title: 'Fluxer Flixbot and chat controls',
		changes: [
			'RPG chat replies come from Fluxer Flixbot.',
			'Added channel rules: every chat, only allowed chats, or only the RPG menu.',
			'Added personal notes support and `/rpg allow` / `/rpg deny`.',
		],
	},
];

export function changelogText(): string {
	const sections = RPG_CHANGELOG.map((entry) => {
		const changes = entry.changes.map((change) => `- ${change}`).join('\n');
		return `**${entry.date} — ${entry.title}**\n${changes}`;
	});
	return `**FluxRPG changelog**\n${sections.join('\n\n')}`;
}
