// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * The user ids of the people who make this build. Nobody else gets the Developer badge, and it can't be turned on
 * from the settings.
 */
const DEVELOPER_IDS: ReadonlySet<string> = new Set([
	// Crisp3
	'1587276772225843200',
	// Gavin
	'1587052267888967680',
]);

export function isDeveloper(userId: string): boolean {
	return DEVELOPER_IDS.has(userId);
}
