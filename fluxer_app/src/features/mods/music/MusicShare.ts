// SPDX-License-Identifier: AGPL-3.0-or-later

import type {ModTrack} from '@app/features/mods/ModTypes';

export interface TrackDetails {
	title: string;
	artist: string;
	album: string;
	provider: string | null;
}

export function trackDetails(track: ModTrack | null, provider: string | null): TrackDetails | null {
	if (!track) return null;
	const song = track.source.kind === 'server' ? track.source.song : null;
	return {
		title: song?.title ?? track.title,
		artist: song?.artist?.trim() ?? '',
		album: song?.album?.trim() ?? '',
		provider: song ? provider : null,
	};
}

export function listeningLine({title, artist, provider}: TrackDetails): string {
	return `Listening to ${title}${artist ? ` by ${artist}` : ''}${provider ? ` on ${provider}` : ''}`;
}

export function musicSearchLinks({title, artist}: TrackDetails): Array<{name: string; url: string}> {
	const query = encodeURIComponent([title, artist].filter(Boolean).join(' '));
	return [
		{name: 'Spotify', url: `https://open.spotify.com/search/${query}`},
		{name: 'Deezer', url: `https://www.deezer.com/search/${query}`},
		{name: 'YouTube Music', url: `https://music.youtube.com/search?q=${query}`},
	];
}

export function shareTrackMessage(details: TrackDetails): string {
	const links = musicSearchLinks(details)
		.map(({name, url}) => `[${name}](${url})`)
		.join(' · ');
	return `🎧 ${listeningLine(details)}\n${links}`;
}
