// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * The user ids of the people who make this build. Nobody else gets the Developer badge, and it can't be turned on
 * from the settings.
 */
const DEVELOPER_IDS: ReadonlySet<string> = new Set([]);

export function isDeveloper(userId: string): boolean {
	return DEVELOPER_IDS.has(userId);
}
