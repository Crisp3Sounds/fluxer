// SPDX-License-Identifier: AGPL-3.0-or-later

import {Cover} from '@app/features/mods/music/Cover';
import styles from '@app/features/mods/music/Music.module.css';
import MusicServer from '@app/features/mods/music/MusicServer';
import {formatTime} from '@app/features/mods/music/NowPlaying';
import {type Song, type SongList, type SubsonicClient, SubsonicError} from '@app/features/mods/music/SubsonicClient';
import {Button} from '@app/features/ui/button/Button';
import {Input} from '@app/features/ui/components/form/FormInput';
import FocusRing from '@app/features/ui/focus_ring/FocusRing';
import {type SegmentedTab, SegmentedTabs} from '@app/features/ui/segmented_tabs/SegmentedTabs';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';
import {useCallback, useEffect, useState} from 'react';

const PAGE_SIZE = 48;
const SEARCH_DELAY_MS = 300;

type LibraryTab = 'albums' | 'playlists' | 'favorites' | 'search';
const TABS: Array<SegmentedTab<LibraryTab>> = [
	{id: 'albums', label: 'Albums'},
	{id: 'playlists', label: 'Playlists'},
	{id: 'favorites', label: 'Favorites'},
	{id: 'search', label: 'Search'},
];

type AlbumOrder = 'newest' | 'recent' | 'frequent' | 'random' | 'alphabeticalByName';
const ORDERS: ReadonlyArray<{id: AlbumOrder; label: string}> = [
	{id: 'newest', label: 'Newest'},
	{id: 'recent', label: 'Recently played'},
	{id: 'frequent', label: 'Most played'},
	{id: 'random', label: 'Random'},
	{id: 'alphabeticalByName', label: 'A to Z'},
];

interface Loaded<T> {
	value: T | null;
	problem: string;
	retry: () => void;
}

/** Loads something from the music server, and again whenever `load` changes. Keep that one stable with useCallback. */
function useServer<T>(client: SubsonicClient, load: (client: SubsonicClient) => Promise<T>): Loaded<T> {
	const [state, setState] = useState<{value: T | null; problem: string}>({value: null, problem: ''});
	const [attempt, setAttempt] = useState(0);
	useEffect(() => {
		let isCurrent = true;
		setState({value: null, problem: ''});
		load(client).then(
			(value) => isCurrent && setState({value, problem: ''}),
			(error: unknown) => {
				const problem = error instanceof SubsonicError ? error.message : 'The music server could not do that.';
				if (isCurrent) setState({value: null, problem});
			},
		);
		return () => {
			isCurrent = false;
		};
	}, [client, load, attempt]);
	return {...state, retry: () => setAttempt(attempt + 1)};
}

function Status({loaded}: {loaded: Loaded<unknown>}) {
	if (!loaded.problem) {
		return (
			<p role="status" className={styles.muted} data-flx="mods.music.music-library.status.loading">
				Loading…
			</p>
		);
	}
	return (
		<div className={styles.notice} role="alert" data-flx="mods.music.music-library.status.problem">
			<span data-flx="mods.music.music-library.status.text">{loaded.problem}</span>
			<Button variant="secondary" small onClick={loaded.retry} data-flx="mods.music.music-library.status.button.retry">
				Try again
			</Button>
		</div>
	);
}

function Empty({children}: {children: string}) {
	return (
		<p className={styles.muted} data-flx="mods.music.music-library.empty">
			{children}
		</p>
	);
}

const Songs = observer(function Songs({songs}: {songs: ReadonlyArray<Song>}) {
	const playingId = MusicServer.currentSong?.id;
	return (
		<ul className={styles.songs} data-flx="mods.music.music-library.songs">
			{songs.map((song, index) => (
				<li key={`${index}:${song.id}`} data-flx="mods.music.music-library.songs.item">
					<FocusRing offset={-2} data-flx="mods.music.music-library.songs.focus-ring">
						<button
							type="button"
							className={clsx(styles.song, song.id === playingId && styles.current)}
							aria-current={song.id === playingId ? 'true' : undefined}
							onClick={() => MusicServer.play(songs, song)}
							data-flx="mods.music.music-library.songs.button.play"
						>
							<Cover coverId={song.coverId} data-flx="mods.music.music-library.songs.cover" />
							<span className={styles.playingText} data-flx="mods.music.music-library.songs.text">
								<span className={styles.clip} data-flx="mods.music.music-library.songs.title">
									{song.title}
								</span>
								<span className={clsx(styles.muted, styles.clip)} data-flx="mods.music.music-library.songs.artist">
									{song.artist}
								</span>
							</span>
							<span className={styles.muted} data-flx="mods.music.music-library.songs.length">
								{song.seconds > 0 ? formatTime(song.seconds) : ''}
							</span>
						</button>
					</FocusRing>
				</li>
			))}
		</ul>
	);
});

function describeList({kind, artist, songCount}: SongList): string {
	if (kind === 'album') return artist;
	return songCount === 1 ? '1 song' : `${songCount} songs`;
}

function Lists({lists, onOpen}: {lists: ReadonlyArray<SongList>; onOpen: (list: SongList) => void}) {
	return (
		<ul className={styles.lists} data-flx="mods.music.music-library.lists">
			{lists.map((list) => (
				<li key={list.id} data-flx="mods.music.music-library.lists.item">
					<FocusRing offset={-2} data-flx="mods.music.music-library.lists.focus-ring">
						<button
							type="button"
							className={styles.list}
							onClick={() => onOpen(list)}
							data-flx="mods.music.music-library.lists.button.open"
						>
							<Cover
								coverId={list.coverId}
								className={styles.wideCover}
								data-flx="mods.music.music-library.lists.cover"
							/>
							<span className={styles.clip} data-flx="mods.music.music-library.lists.name">
								{list.name}
							</span>
							<span className={clsx(styles.muted, styles.clip)} data-flx="mods.music.music-library.lists.details">
								{describeList(list)}
							</span>
						</button>
					</FocusRing>
				</li>
			))}
		</ul>
	);
}

interface TabProps {
	client: SubsonicClient;
	onOpen: (list: SongList) => void;
}

function Albums({client, onOpen}: TabProps) {
	const [order, setOrder] = useState<AlbumOrder>('newest');
	const [pages, setPages] = useState(1);
	const load = useCallback(
		async (server: SubsonicClient): Promise<Array<SongList>> => {
			const offsets = Array.from({length: pages}, (_, page) => page * PAGE_SIZE);
			const found = await Promise.all(offsets.map((offset) => server.listAlbums(order, offset, PAGE_SIZE)));
			// A random order can bring the same album more than once.
			return [...new Map(found.flat().map((album) => [album.id, album])).values()];
		},
		[order, pages],
	);
	const loaded = useServer(client, load);
	const [shown, setShown] = useState<Array<SongList>>([]);
	useEffect(() => {
		if (loaded.value) setShown(loaded.value);
	}, [loaded.value]);
	const albums = loaded.value ?? shown;
	const mayHaveMore = order !== 'random' && loaded.value !== null && loaded.value.length === pages * PAGE_SIZE;
	return (
		<>
			<label className={styles.order} data-flx="mods.music.music-library.albums.order">
				<span className={styles.muted} data-flx="mods.music.music-library.albums.order-label">
					Show
				</span>
				<select
					className={styles.select}
					value={order}
					onChange={(event) => {
						const next = ORDERS.find(({id}) => id === event.target.value);
						if (!next) return;
						setOrder(next.id);
						setPages(1);
						setShown([]);
					}}
					data-flx="mods.music.music-library.albums.order-select"
				>
					{ORDERS.map(({id, label}) => (
						<option key={id} value={id} data-flx="mods.music.music-library.albums.order-option">
							{label}
						</option>
					))}
				</select>
			</label>
			<Lists lists={albums} onOpen={onOpen} data-flx="mods.music.music-library.albums.lists" />
			{loaded.value === null ? <Status loaded={loaded} data-flx="mods.music.music-library.albums.status" /> : null}
			{loaded.value?.length === 0 ? (
				<Empty data-flx="mods.music.music-library.albums.empty">There are no albums here yet.</Empty>
			) : null}
			{mayHaveMore ? (
				<div data-flx="mods.music.music-library.albums.more">
					<Button
						variant="secondary"
						small
						onClick={() => setPages(pages + 1)}
						data-flx="mods.music.music-library.albums.button.more"
					>
						Show more
					</Button>
				</div>
			) : null}
		</>
	);
}

const loadPlaylists = (client: SubsonicClient): Promise<Array<SongList>> => client.listPlaylists();
const loadFavorites = (client: SubsonicClient): Promise<Array<Song>> => client.listFavorites();

function Playlists({client, onOpen}: TabProps) {
	const loaded = useServer(client, loadPlaylists);
	if (!loaded.value) return <Status loaded={loaded} data-flx="mods.music.music-library.playlists.status" />;
	if (loaded.value.length === 0) {
		return <Empty data-flx="mods.music.music-library.playlists.empty">You have no playlists yet.</Empty>;
	}
	return <Lists lists={loaded.value} onOpen={onOpen} data-flx="mods.music.music-library.playlists.lists" />;
}

function Favorites({client}: {client: SubsonicClient}) {
	const loaded = useServer(client, loadFavorites);
	if (!loaded.value) return <Status loaded={loaded} data-flx="mods.music.music-library.favorites.status" />;
	if (loaded.value.length === 0) {
		return (
			<Empty data-flx="mods.music.music-library.favorites.empty">Songs you mark as a favorite show up here.</Empty>
		);
	}
	return <Songs songs={loaded.value} data-flx="mods.music.music-library.favorites.songs" />;
}

function Results({client, query, onOpen}: TabProps & {query: string}) {
	const load = useCallback((server: SubsonicClient) => server.search(query), [query]);
	const loaded = useServer(client, load);
	if (!loaded.value) return <Status loaded={loaded} data-flx="mods.music.music-library.results.status" />;
	const {albums, songs} = loaded.value;
	if (albums.length + songs.length === 0) {
		return <Empty data-flx="mods.music.music-library.results.empty">Nothing found. Try fewer words.</Empty>;
	}
	return (
		<>
			{albums.length > 0 ? (
				<Lists lists={albums} onOpen={onOpen} data-flx="mods.music.music-library.results.albums" />
			) : null}
			<Songs songs={songs} data-flx="mods.music.music-library.results.songs" />
		</>
	);
}

function Search({client, onOpen, typed, onType}: TabProps & {typed: string; onType: (typed: string) => void}) {
	const [query, setQuery] = useState(typed.trim());
	useEffect(() => {
		const timer = setTimeout(() => setQuery(typed.trim()), SEARCH_DELAY_MS);
		return () => clearTimeout(timer);
	}, [typed]);
	return (
		<>
			<Input
				label="Search your music"
				value={typed}
				onChange={(event) => onType(event.target.value)}
				autoComplete="off"
				data-flx="mods.music.music-library.search.input"
			/>
			{query ? (
				<Results client={client} query={query} onOpen={onOpen} data-flx="mods.music.music-library.search.results" />
			) : null}
		</>
	);
}

function OpenList({client, list, onClose}: {client: SubsonicClient; list: SongList; onClose: () => void}) {
	const load = useCallback((server: SubsonicClient) => server.listSongs(list), [list]);
	const loaded = useServer(client, load);
	const songs = loaded.value;
	const [first] = songs ?? [];
	return (
		<>
			<div className={styles.playing} data-flx="mods.music.music-library.open-list.header">
				<Cover coverId={list.coverId} className={styles.bigCover} data-flx="mods.music.music-library.open-list.cover" />
				<div className={styles.playingText} data-flx="mods.music.music-library.open-list.text">
					<strong data-flx="mods.music.music-library.open-list.name">{list.name}</strong>
					<span className={styles.muted} data-flx="mods.music.music-library.open-list.details">
						{describeList(list)}
					</span>
					<div className={styles.controls} data-flx="mods.music.music-library.open-list.actions">
						<Button
							variant="primary"
							small
							disabled={!first}
							onClick={() => songs && first && MusicServer.play(songs, first)}
							data-flx="mods.music.music-library.open-list.button.play"
						>
							Play all
						</Button>
						<Button
							variant="secondary"
							small
							onClick={onClose}
							data-flx="mods.music.music-library.open-list.button.back"
						>
							Back
						</Button>
					</div>
				</div>
			</div>
			{songs ? (
				<Songs songs={songs} data-flx="mods.music.music-library.open-list.songs" />
			) : (
				<Status loaded={loaded} data-flx="mods.music.music-library.open-list.status" />
			)}
		</>
	);
}

export function MusicLibrary({client}: {client: SubsonicClient}) {
	const [tab, setTab] = useState<LibraryTab>('albums');
	const [open, setOpen] = useState<SongList | null>(null);
	const [typed, setTyped] = useState('');
	const choose = (next: LibraryTab): void => {
		setTab(next);
		setOpen(null);
	};
	return (
		<section className={styles.library} aria-label="Your library" data-flx="mods.music.music-library.library">
			<SegmentedTabs
				tabs={TABS}
				selectedTab={tab}
				onTabChange={choose}
				ariaLabel="Your library"
				data-flx="mods.music.music-library.tabs"
			/>
			{open ? (
				<OpenList
					client={client}
					list={open}
					onClose={() => setOpen(null)}
					data-flx="mods.music.music-library.open-list"
				/>
			) : null}
			{!open && tab === 'albums' ? (
				<Albums client={client} onOpen={setOpen} data-flx="mods.music.music-library.albums" />
			) : null}
			{!open && tab === 'playlists' ? (
				<Playlists client={client} onOpen={setOpen} data-flx="mods.music.music-library.playlists" />
			) : null}
			{!open && tab === 'favorites' ? (
				<Favorites client={client} data-flx="mods.music.music-library.favorites" />
			) : null}
			{!open && tab === 'search' ? (
				<Search
					client={client}
					onOpen={setOpen}
					typed={typed}
					onType={setTyped}
					data-flx="mods.music.music-library.search"
				/>
			) : null}
		</section>
	);
}
