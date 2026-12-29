// SPDX-License-Identifier: AGPL-3.0-or-later

export type ThemeChange = 'fade' | 'spread' | 'off';

const FADING_CLASS = 'mods-theme-changing';
const EDITOR_SELECTOR = 'textarea, [contenteditable="true"]';
/** Changes that come faster than this are someone trying things out, so they show right away. */
const RAPID_CHANGE_MS = 900;

let lastChangeAt = Number.NEGATIVE_INFINITY;
let lastPointer: {x: number; y: number} | null = null;
let running: ViewTransition | null = null;

if (typeof document !== 'undefined') {
	document.addEventListener(
		'pointerdown',
		(event) => {
			lastPointer = {x: event.clientX, y: event.clientY};
		},
		{capture: true, passive: true},
	);
}

export function canChangeSmoothly(kind: ThemeChange): boolean {
	return (
		kind !== 'off' &&
		typeof document.startViewTransition === 'function' &&
		document.visibilityState === 'visible' &&
		!document.activeElement?.matches(EDITOR_SELECTOR)
	);
}

/** Shows the old look melting into the new one. The change itself always happens, with or without the effect. */
export function changeThemeSmoothly(kind: ThemeChange, change: () => void): void {
	const now = performance.now();
	const isRapid = now - lastChangeAt < RAPID_CHANGE_MS;
	lastChangeAt = now;
	if (isRapid || !canChangeSmoothly(kind)) {
		running?.skipTransition();
		change();
		return;
	}
	const root = document.documentElement;
	const {x, y} = lastPointer ?? {x: window.innerWidth / 2, y: window.innerHeight / 2};
	root.style.setProperty('--mods-theme-x', `${x}px`);
	root.style.setProperty('--mods-theme-y', `${y}px`);
	root.dataset.modsThemeChange = kind;
	root.classList.add(FADING_CLASS);
	const transition = document.startViewTransition(change);
	running = transition;
	transition.ready.catch(() => {});
	void transition.finished
		.catch(() => {})
		.then(() => {
			if (running !== transition) return;
			running = null;
			root.classList.remove(FADING_CLASS);
			delete root.dataset.modsThemeChange;
			root.style.removeProperty('--mods-theme-x');
			root.style.removeProperty('--mods-theme-y');
		});
}
