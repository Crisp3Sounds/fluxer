// SPDX-License-Identifier: AGPL-3.0-or-later

import {accentCss} from '@app/features/mods/AccentCss';
import {BUILT_IN_MODS} from '@app/features/mods/builtin/BuiltInMods';
import {type InterfaceSoundPreset, isInterfaceSoundPreset} from '@app/features/mods/engine/InterfaceSoundPresets';
import * as ModDb from '@app/features/mods/ModDb';
import {groupInterfaceFiles, readModPackage, trackFromFile, wallpaperTypeOf} from '@app/features/mods/ModPackage';
import {setModSoundResolver} from '@app/features/mods/ModSoundRegistry';
import type {
	InterfaceSoundChoice,
	InterfaceSoundSet,
	Mod,
	ModAsset,
	ModAssetId,
	ModPart,
	ModTrack,
	ScreenEffect,
} from '@app/features/mods/ModTypes';
import type {ThemeChange} from '@app/features/mods/motion/ThemeChange';
import {isSeasonId, type SeasonAmount, type SeasonId} from '@app/features/mods/seasons/SeasonRules';
import type {SoundType} from '@app/features/notification/utils/SoundUtils';
import AppStorage from '@app/features/platform/state/PersistentStorage';
import {Logger} from '@app/features/platform/utils/AppLogger';
import {randomUuid} from '@app/features/platform/utils/RandomUuid';
import {isRecord} from '@fluxer/record_utils/src/RecordGuards';
import {makeAutoObservable, observableRef, runInAction} from 'mobx';

const logger = new Logger('Mods');
const STORAGE_KEY = 'fluxer:mods:settings';

interface ModSettings {
	activeModId: string | null;
	currentTrackId: string | null;
	musicPlaying: boolean;
	loopTrack: boolean;
	volume: number;
	parts: Record<ModPart, boolean>;
	pauseInCalls: boolean;
	pauseWhenUnfocused: boolean;
	showMusicButton: boolean;
	shareMusicInCalls: boolean;
	typingSound: InterfaceSoundChoice;
	typingVolume: number;
	clickSound: InterfaceSoundChoice;
	clickVolume: number;
	varySounds: boolean;
	varyAmount: number;
	hoverSounds: boolean;
	quietInCalls: boolean;
	reactiveMusic: boolean;
	wallpaperDim: number;
	wallpaperBlur: number;
	accentColor: number | null;
	screenEffect: ScreenEffect;
	phoneLook: boolean;
	seasonal: boolean;
	/** Follows the calendar, or shows one all the time. */
	season: SeasonId | 'auto';
	seasonAmount: SeasonAmount;
	/** The ones the calendar skips. */
	seasonsOff: ReadonlyArray<SeasonId>;
	themeChange: ThemeChange;
	flingAvatars: boolean;
	funBadges: boolean;
	libraryRevision: number;
}

const DEFAULT_SETTINGS: ModSettings = {
	activeModId: null,
	currentTrackId: null,
	musicPlaying: false,
	loopTrack: false,
	volume: 40,
	parts: {music: true, theme: true, sounds: true, interface: true, wallpaper: true},
	pauseInCalls: true,
	pauseWhenUnfocused: false,
	showMusicButton: true,
	shareMusicInCalls: true,
	typingSound: 'mod',
	typingVolume: 50,
	clickSound: 'mod',
	clickVolume: 50,
	varySounds: true,
	varyAmount: 50,
	hoverSounds: false,
	quietInCalls: true,
	reactiveMusic: false,
	wallpaperDim: 55,
	wallpaperBlur: 0,
	accentColor: null,
	screenEffect: 'none',
	phoneLook: true,
	seasonal: true,
	season: 'auto',
	seasonAmount: 'normal',
	seasonsOff: [],
	themeChange: 'fade',
	flingAvatars: true,
	funBadges: true,
	libraryRevision: 0,
};

function readBoolean(value: unknown, fallback: boolean): boolean {
	return typeof value === 'boolean' ? value : fallback;
}

function readNumber(value: unknown, fallback: number, max: number): number {
	return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : fallback;
}

function readSoundChoice(value: unknown): InterfaceSoundChoice {
	return value === 'off' || value === 'own' || isInterfaceSoundPreset(value) ? value : 'mod';
}

function readScreenEffect(value: unknown): ScreenEffect {
	return value === 'scanlines' || value === 'grain' || value === 'vignette' ? value : 'none';
}

function readThemeChange(value: unknown): ThemeChange {
	return value === 'spread' || value === 'off' ? value : 'fade';
}

function readSeasonAmount(value: unknown): SeasonAmount {
	return value === 'little' || value === 'lots' ? value : 'normal';
}

function readId(value: unknown): string | null {
	return typeof value === 'string' && value ? value : null;
}

function readSettings(): ModSettings {
	try {
		const parsed: unknown = JSON.parse(AppStorage.getItem(STORAGE_KEY) ?? '{}');
		if (!isRecord(parsed)) return DEFAULT_SETTINGS;
		const parts = isRecord(parsed.parts) ? parsed.parts : {};
		return {
			activeModId: readId(parsed.activeModId),
			currentTrackId: readId(parsed.currentTrackId),
			musicPlaying: readBoolean(parsed.musicPlaying, false),
			volume: readNumber(parsed.volume, 40, 100),
			parts: {
				music: readBoolean(parts.music, true),
				theme: readBoolean(parts.theme, true),
				sounds: readBoolean(parts.sounds, true),
				interface: readBoolean(parts.interface, true),
				wallpaper: readBoolean(parts.wallpaper, true),
			},
			pauseInCalls: readBoolean(parsed.pauseInCalls, true),
			pauseWhenUnfocused: readBoolean(parsed.pauseWhenUnfocused, false),
			showMusicButton: readBoolean(parsed.showMusicButton, true),
			shareMusicInCalls: readBoolean(parsed.shareMusicInCalls, true),
			typingSound: readSoundChoice(parsed.typingSound),
			typingVolume: readNumber(parsed.typingVolume, 50, 100),
			clickSound: readSoundChoice(parsed.clickSound),
			clickVolume: readNumber(parsed.clickVolume, 50, 100),
			loopTrack: readBoolean(parsed.loopTrack, false),
			varySounds: readBoolean(parsed.varySounds, true),
			varyAmount: readNumber(parsed.varyAmount, DEFAULT_SETTINGS.varyAmount, 100),
			hoverSounds: readBoolean(parsed.hoverSounds, false),
			quietInCalls: readBoolean(parsed.quietInCalls, true),
			reactiveMusic: readBoolean(parsed.reactiveMusic, false),
			wallpaperDim: readNumber(parsed.wallpaperDim, 55, 90),
			wallpaperBlur: readNumber(parsed.wallpaperBlur, 0, 24),
			accentColor: typeof parsed.accentColor === 'number' ? readNumber(parsed.accentColor, 0, 0xffffff) : null,
			screenEffect: readScreenEffect(parsed.screenEffect),
			phoneLook: readBoolean(parsed.phoneLook, true),
			seasonal: readBoolean(parsed.seasonal, true),
			season: isSeasonId(parsed.season) ? parsed.season : 'auto',
			seasonAmount: readSeasonAmount(parsed.seasonAmount),
			seasonsOff: Array.isArray(parsed.seasonsOff) ? parsed.seasonsOff.filter(isSeasonId) : [],
			themeChange: readThemeChange(parsed.themeChange),
			flingAvatars: readBoolean(parsed.flingAvatars, true),
			funBadges: readBoolean(parsed.funBadges, true),
			libraryRevision: typeof parsed.libraryRevision === 'number' ? parsed.libraryRevision : 0,
		};
	} catch (error) {
		logger.warn('Failed to read mod settings', error);
		return DEFAULT_SETTINGS;
	}
}

class Mods {
	settings: ModSettings = readSettings();
	importedMods: Array<Mod> = [];
	ownTracks: Array<ModTrack> = [];
	assets: Array<ModAsset> = [];
	/** Songs from the music server that are lined up to play. */
	queue: Array<ModTrack> = [];
	/** Keeps the music going in a call, because others are listening too. */
	playsInCalls = false;
	loadFailed = false;
	private soundUrls = new Map<string, string>();
	private started = false;

	constructor() {
		makeAutoObservable<this, 'soundUrls' | 'started'>(
			this,
			{
				importedMods: observableRef,
				ownTracks: observableRef,
				assets: observableRef,
				queue: observableRef,
				settings: observableRef,
				soundUrls: false,
				started: false,
			},
			{autoBind: true},
		);
		setModSoundResolver(this.resolveSoundUrl);
	}

	get mods(): Array<Mod> {
		return [...BUILT_IN_MODS, ...this.importedMods];
	}

	get activeMod(): Mod | null {
		return this.mods.find((mod) => mod.id === this.settings.activeModId) ?? null;
	}

	get modTracks(): Array<ModTrack> {
		return this.settings.parts.music ? (this.activeMod?.tracks ?? []) : [];
	}

	get tracks(): Array<ModTrack> {
		return [...this.modTracks, ...this.ownTracks];
	}

	get currentTrack(): ModTrack | null {
		const all = [...this.tracks, ...this.queue];
		return all.find((track) => track.id === this.settings.currentTrackId) ?? all[0] ?? null;
	}

	/** What plays one after another: the songs from the music server, or the music from mods. */
	get playlist(): Array<ModTrack> {
		const {currentTrack, queue} = this;
		return currentTrack && queue.includes(currentTrack) ? queue : this.tracks;
	}

	get nextTrack(): ModTrack | null {
		return this.trackAfter(1);
	}

	get themeCss(): string {
		return this.settings.parts.theme ? (this.activeMod?.themeCss ?? '') : '';
	}

	get accentCss(): string {
		return this.settings.accentColor === null ? '' : accentCss(this.settings.accentColor);
	}

	get typingSet(): InterfaceSoundSet | null {
		return this.interfaceSet(this.settings.typingSound, 'typing');
	}

	get clickSet(): InterfaceSoundSet | null {
		return this.interfaceSet(this.settings.clickSound, 'clicks');
	}

	get wallpaper(): Blob | null {
		const own = this.asset('wallpaper')?.files[0]?.blob;
		return own ?? (this.settings.parts.wallpaper ? (this.activeMod?.wallpaper ?? null) : null);
	}

	asset(id: ModAssetId): ModAsset | null {
		return this.assets.find((asset) => asset.id === id) ?? null;
	}

	private interfaceSet(choice: InterfaceSoundChoice, group: 'typing' | 'clicks'): InterfaceSoundSet | null {
		if (choice === 'off') return null;
		if (choice === 'mod') return this.settings.parts.interface ? (this.activeMod?.[group] ?? null) : null;
		if (choice !== 'own') return {kind: 'preset', preset: choice satisfies InterfaceSoundPreset};
		const own = this.asset(group);
		return own ? {kind: 'files', id: `${group}:${own.revision}`, files: groupInterfaceFiles(own.files, group)} : null;
	}

	start(): void {
		if (this.started) return;
		this.started = true;
		void this.loadLibrary();
		AppStorage.subscribe(
			(event) => {
				if (event.key !== null && event.key !== STORAGE_KEY) return;
				const previous = this.settings.libraryRevision;
				runInAction(() => {
					this.settings = readSettings();
				});
				if (this.settings.libraryRevision !== previous) void this.loadLibrary();
			},
			{source: 'external'},
		);
	}

	update(changes: Partial<ModSettings>): void {
		this.settings = {...this.settings, ...changes};
		try {
			AppStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
		} catch (error) {
			logger.warn('Failed to save mod settings', error);
		}
	}

	setPart(part: ModPart, enabled: boolean): void {
		this.update({parts: {...this.settings.parts, [part]: enabled}});
	}

	setActiveMod(id: string | null): void {
		const mod = this.mods.find((candidate) => candidate.id === id) ?? null;
		const firstTrack = this.settings.parts.music ? mod?.tracks[0] : undefined;
		const wasPlayingOwnTrack = [...this.ownTracks, ...this.queue].some(
			(track) => track.id === this.settings.currentTrackId,
		);
		this.update({
			activeModId: mod?.id ?? null,
			...(firstTrack
				? {currentTrackId: firstTrack.id, musicPlaying: true}
				: {musicPlaying: this.settings.musicPlaying && wasPlayingOwnTrack}),
		});
	}

	playTrack(id: string): void {
		this.update({currentTrackId: id, musicPlaying: true});
	}

	togglePlaying(): void {
		this.update({musicPlaying: !this.settings.musicPlaying && this.currentTrack !== null});
	}

	skip(): void {
		const next = this.nextTrack;
		if (next) this.update({currentTrackId: next.id});
	}

	goBack(): void {
		const previous = this.trackAfter(-1);
		if (previous) this.update({currentTrackId: previous.id});
	}

	setQueue(tracks: Array<ModTrack>): void {
		const wasPlayingQueue = this.queue.some((track) => track.id === this.settings.currentTrackId);
		this.queue = tracks;
		if (wasPlayingQueue && tracks.length === 0) this.update({currentTrackId: null, musicPlaying: false});
	}

	setPlaysInCalls(playsInCalls: boolean): void {
		this.playsInCalls = playsInCalls;
	}

	private trackAfter(steps: number): ModTrack | null {
		const {currentTrack, playlist} = this;
		if (!currentTrack) return null;
		return playlist[(playlist.indexOf(currentTrack) + steps + playlist.length) % playlist.length] ?? null;
	}

	async importMod(file: File): Promise<Mod> {
		const mod = await readModPackage(file);
		const older = this.importedMods.find((existing) => existing.name === mod.name && existing.author === mod.author);
		if (older) mod.id = older.id;
		await ModDb.saveMod(mod);
		runInAction(() => {
			this.forgetSoundUrls(mod.id);
			this.importedMods = [...this.importedMods.filter((existing) => existing.id !== mod.id), mod];
			this.setActiveMod(mod.id);
			this.markLibraryChanged();
		});
		return mod;
	}

	async deleteMod(id: string): Promise<void> {
		await ModDb.deleteMod(id);
		runInAction(() => {
			if (this.settings.activeModId === id) this.setActiveMod(null);
			this.forgetSoundUrls(id);
			this.importedMods = this.importedMods.filter((mod) => mod.id !== id);
			this.markLibraryChanged();
		});
	}

	async addTracks(files: ReadonlyArray<File>): Promise<void> {
		const added = files.map(trackFromFile);
		for (const track of added) await ModDb.saveTrack(track);
		runInAction(() => {
			this.ownTracks = [...this.ownTracks, ...added];
			this.markLibraryChanged();
		});
	}

	async deleteTrack(id: string): Promise<void> {
		await ModDb.deleteTrack(id);
		runInAction(() => {
			this.ownTracks = this.ownTracks.filter((track) => track.id !== id);
			this.markLibraryChanged();
		});
	}

	async setAsset(id: ModAssetId, files: ReadonlyArray<File>): Promise<void> {
		const asset: ModAsset = {
			id,
			revision: randomUuid(),
			files: files.map((file) => ({
				name: file.name,
				blob: id === 'wallpaper' ? file.slice(0, file.size, wallpaperTypeOf(file.name) ?? file.type) : file,
			})),
		};
		await ModDb.saveAsset(asset);
		runInAction(() => {
			this.assets = [...this.assets.filter((existing) => existing.id !== id), asset];
			this.markLibraryChanged();
		});
	}

	async deleteAsset(id: ModAssetId): Promise<void> {
		await ModDb.deleteAsset(id);
		runInAction(() => {
			this.assets = this.assets.filter((asset) => asset.id !== id);
			this.markLibraryChanged();
		});
	}

	private markLibraryChanged(): void {
		this.update({libraryRevision: this.settings.libraryRevision + 1});
	}

	private async loadLibrary(): Promise<void> {
		try {
			const [mods, tracks, assets] = await Promise.all([ModDb.listMods(), ModDb.listTracks(), ModDb.listAssets()]);
			runInAction(() => {
				this.importedMods = mods.sort((a, b) => a.name.localeCompare(b.name));
				this.ownTracks = tracks.sort((a, b) => a.title.localeCompare(b.title));
				this.assets = assets;
				this.loadFailed = false;
			});
		} catch (error) {
			logger.warn('Failed to load the mod library', error);
			runInAction(() => {
				this.loadFailed = true;
			});
		}
	}

	private forgetSoundUrls(modId: string): void {
		for (const [key, url] of this.soundUrls) {
			if (!key.startsWith(`${modId}:`)) continue;
			URL.revokeObjectURL(url);
			this.soundUrls.delete(key);
		}
	}

	private resolveSoundUrl(soundType: string): string | null {
		const mod = this.activeMod;
		const sound = this.settings.parts.sounds ? mod?.sounds[soundType as SoundType] : undefined;
		if (!mod || !sound) return null;
		if ('url' in sound) return sound.url;
		const key = `${mod.id}:${soundType}`;
		const url = this.soundUrls.get(key) ?? URL.createObjectURL(sound.blob);
		this.soundUrls.set(key, url);
		return url;
	}
}

export default new Mods();
