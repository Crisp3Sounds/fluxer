// SPDX-License-Identifier: AGPL-3.0-or-later

import styles from '@app/features/mods/music/Music.module.css';
import MusicServer from '@app/features/mods/music/MusicServer';
import {MusicNoteIcon} from '@phosphor-icons/react';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';
import {useState} from 'react';

const COVER_PIXELS = 300;

/** Decoration only: the name always stands next to it. */
export const Cover = observer(function Cover({coverId, className}: {coverId: string; className?: string}) {
	const [failedId, setFailedId] = useState<string | null>(null);
	const {client} = MusicServer;
	return (
		<span className={clsx(styles.cover, className)} aria-hidden="true" data-flx="mods.music.cover.frame">
			{client && coverId && failedId !== coverId ? (
				<img
					src={client.coverUrl(coverId, COVER_PIXELS)}
					alt=""
					loading="lazy"
					decoding="async"
					draggable={false}
					referrerPolicy="no-referrer"
					onError={() => setFailedId(coverId)}
					data-flx="mods.music.cover.image"
				/>
			) : (
				<MusicNoteIcon weight="fill" data-flx="mods.music.cover.icon" />
			)}
		</span>
	);
});
