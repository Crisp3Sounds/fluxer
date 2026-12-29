// SPDX-License-Identifier: AGPL-3.0-or-later

import type {ValueOf} from '@fluxer/constants/src/ValueOf';

export const ConnectionTypes = {
	BLUESKY: 'bsky',
	DOMAIN: 'domain',
	OAUTH: 'oauth',
	LINK: 'link',
} as const;

export type ConnectionType = ValueOf<typeof ConnectionTypes>;
export const ConnectionVisibilityFlags = {
	EVERYONE: 1 << 0,
	FRIENDS: 1 << 1,
	MUTUAL_GUILDS: 1 << 2,
} as const;

export const ConnectionVisibilityFlagsDescriptions: Record<keyof typeof ConnectionVisibilityFlags, string> = {
	EVERYONE: 'Allow anyone to see this connection',
	FRIENDS: 'Allow friends to see this connection',
	MUTUAL_GUILDS: 'Allow members from mutual guilds to see this connection',
};
export const MAX_CONNECTIONS_PER_USER = 20;
export const CONNECTION_VERIFICATION_TOKEN_LENGTH = 32;
export const CONNECTION_INITIATION_TOKEN_EXPIRY_MS = 30 * 60 * 1000;
export const MAX_CONNECTION_PROVIDERS = 20;

export interface LinkConnectionProvider {
	id: string;
	name: string;
	/** Hosts the profile link is allowed to point at. */
	hostnames: ReadonlyArray<string>;
	/** Turn a plain username into a profile link. Null when the person has to paste a full link. */
	urlTemplate: string | null;
	placeholder: string;
}

export const LINK_CONNECTION_PROVIDERS: ReadonlyArray<LinkConnectionProvider> = [
	{
		id: 'listenbrainz',
		name: 'ListenBrainz',
		hostnames: ['listenbrainz.org', 'www.listenbrainz.org'],
		urlTemplate: 'https://listenbrainz.org/user/{username}',
		placeholder: 'Username or profile link',
	},
	{
		id: 'lastfm',
		name: 'Last.fm',
		hostnames: ['last.fm', 'www.last.fm'],
		urlTemplate: 'https://www.last.fm/user/{username}',
		placeholder: 'Username or profile link',
	},
	{
		id: 'spotify',
		name: 'Spotify',
		hostnames: ['open.spotify.com', 'spotify.com', 'www.spotify.com'],
		urlTemplate: 'https://open.spotify.com/user/{username}',
		placeholder: 'Username or profile link',
	},
	{
		id: 'deezer',
		name: 'Deezer',
		hostnames: ['deezer.com', 'www.deezer.com'],
		urlTemplate: null,
		placeholder: 'Profile link',
	},
	{
		id: 'steam',
		name: 'Steam',
		hostnames: ['steamcommunity.com', 'www.steamcommunity.com'],
		urlTemplate: 'https://steamcommunity.com/id/{username}',
		placeholder: 'Vanity URL or profile link',
	},
	{
		id: 'epic',
		name: 'Epic Games',
		hostnames: ['epicgames.com', 'www.epicgames.com', 'store.epicgames.com'],
		urlTemplate: null,
		placeholder: 'Profile link',
	},
	{
		id: 'battlenet',
		name: 'Battle.net',
		hostnames: ['battle.net', 'www.battle.net', 'account.battle.net', 'us.battle.net', 'eu.battle.net'],
		urlTemplate: null,
		placeholder: 'Profile link',
	},
	{
		id: 'reddit',
		name: 'Reddit',
		hostnames: ['reddit.com', 'www.reddit.com'],
		urlTemplate: 'https://www.reddit.com/user/{username}',
		placeholder: 'Username or profile link',
	},
	{
		id: 'github',
		name: 'GitHub',
		hostnames: ['github.com', 'www.github.com'],
		urlTemplate: 'https://github.com/{username}',
		placeholder: 'Username or profile link',
	},
];

export const MAX_LINK_CONNECTION_NAME_LENGTH = 80;

export function findLinkConnectionProvider(id: string): LinkConnectionProvider | null {
	return LINK_CONNECTION_PROVIDERS.find((provider) => provider.id === id) ?? null;
}

function hostnameIsAllowed(provider: LinkConnectionProvider, hostname: string): boolean {
	return provider.hostnames.some((allowed) => hostname === allowed || hostname.endsWith(`.${allowed}`));
}

export interface LinkConnectionValues {
	name: string;
	url: string;
}

/** Accepts a username or a full profile link and returns what to store for a built-in link provider. */
export function resolveLinkConnectionValues(
	provider: LinkConnectionProvider,
	input: string,
): LinkConnectionValues | null {
	const trimmed = input.trim();
	if (!trimmed) return null;
	const looksLikeLink = /^[a-z][a-z\d+.-]*:\/\//iu.test(trimmed);
	let url: URL;
	if (looksLikeLink) {
		try {
			url = new URL(trimmed);
		} catch {
			return null;
		}
		if (url.protocol !== 'https:') return null;
		if (!hostnameIsAllowed(provider, url.hostname.toLowerCase())) return null;
	} else {
		if (!provider.urlTemplate) return null;
		const username = trimmed.replace(/^@/u, '');
		if (!username || /\s/u.test(username)) return null;
		try {
			url = new URL(provider.urlTemplate.replace('{username}', encodeURIComponent(username)));
		} catch {
			return null;
		}
	}
	const pathPart = url.pathname.split('/').filter(Boolean).pop();
	let name = pathPart ? decodeURIComponent(pathPart) : url.hostname;
	if (!looksLikeLink) name = trimmed.replace(/^@/u, '');
	name = Array.from(name).slice(0, MAX_LINK_CONNECTION_NAME_LENGTH).join('');
	return {name, url: url.toString()};
}
