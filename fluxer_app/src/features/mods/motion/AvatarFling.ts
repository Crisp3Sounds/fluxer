// SPDX-License-Identifier: AGPL-3.0-or-later

import styles from '@app/features/mods/motion/AvatarFling.module.css';
import {
	collide,
	createFlingBody,
	dragTo,
	type FlingBody,
	release,
	speedOf,
	stepBody,
} from '@app/features/mods/motion/AvatarFlingPhysics';
import Mods from '@app/features/mods/state/Mods';
import type React from 'react';

const GRAB_DISTANCE = 6;
const KNOCK_SPEED = 260;
const REFRESH_MS = 120;
const VELOCITY_WINDOW_MS = 90;
const MAX_STEP_SECONDS = 1 / 30;

interface Flyer {
	/** The real icon, hidden but keeping its place in the call. */
	home: HTMLElement;
	/** The copy that moves around on top of everything. */
	copy: HTMLElement;
	body: FlingBody;
}

interface Point {
	x: number;
	y: number;
	at: number;
}

function middleOf(element: HTMLElement): {x: number; y: number; radius: number} {
	const rect = element.getBoundingClientRect();
	return {x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, radius: rect.width / 2};
}

function neighborsOf(home: HTMLElement): Array<HTMLElement> {
	return [...(home.closest('[role="group"]')?.querySelectorAll<HTMLElement>('[data-avatar-fling]') ?? [])];
}

/** Lets people pull, throw and bounce the icons in a call. Only this window sees it. */
class FlingField {
	private flyers = new Map<HTMLElement, Flyer>();
	private layer: HTMLElement | null = null;
	private frame = 0;
	private lastFrameAt = 0;
	private lastRefreshAt = 0;
	private pointer: Point = {x: 0, y: 0, at: 0};

	constructor(private readonly view: Window) {}

	press(home: HTMLElement, event: {pointerId: number; clientX: number; clientY: number}): void {
		const {view} = this;
		const start = {x: event.clientX, y: event.clientY};
		const center = middleOf(this.flyers.get(home)?.copy ?? home);
		const grip = {x: start.x - center.x, y: start.y - center.y};
		let held: Flyer | null = null;
		let trail: Array<Point> = [];
		const follow = (x: number, y: number, at: number): void => {
			this.pointer = {x: x - grip.x, y: y - grip.y, at};
			trail = [...trail.filter((point) => at - point.at < VELOCITY_WINDOW_MS), this.pointer];
		};
		const move = (next: PointerEvent): void => {
			if (next.pointerId !== event.pointerId) return;
			if (!held) {
				if (Math.hypot(next.clientX - start.x, next.clientY - start.y) < GRAB_DISTANCE) return;
				held = this.loosen(home);
				held.body.mode = 'held';
				held.copy.classList.add(styles.held);
			}
			follow(next.clientX, next.clientY, performance.now());
		};
		const drop = (next: PointerEvent): void => {
			if (next.pointerId !== event.pointerId) return;
			view.removeEventListener('pointermove', move);
			view.removeEventListener('pointerup', drop);
			view.removeEventListener('pointercancel', drop);
			if (!held) return;
			held.copy.classList.remove(styles.held);
			const now = performance.now();
			const [first] = trail.filter((point) => now - point.at < VELOCITY_WINDOW_MS);
			const seconds = first ? Math.max(0.016, (this.pointer.at - first.at) / 1000) : 1;
			release(
				held.body,
				first ? (this.pointer.x - first.x) / seconds : 0,
				first ? (this.pointer.y - first.y) / seconds : 0,
			);
		};
		view.addEventListener('pointermove', move);
		view.addEventListener('pointerup', drop);
		view.addEventListener('pointercancel', drop);
	}

	private loosen(home: HTMLElement): Flyer {
		const existing = this.flyers.get(home);
		if (existing) return existing;
		const {x, y, radius} = middleOf(home);
		const copy = home.cloneNode(true) as HTMLElement;
		copy.removeAttribute('data-avatar-fling');
		copy.setAttribute('aria-hidden', 'true');
		copy.classList.add(styles.copy);
		copy.style.width = `${radius * 2}px`;
		copy.style.height = `${home.getBoundingClientRect().height}px`;
		copy.addEventListener('pointerdown', (event) => {
			if (event.button !== 0) return;
			event.preventDefault();
			this.press(home, event);
		});
		copy.addEventListener('dragstart', (event) => event.preventDefault());
		if (!this.layer) {
			this.layer = this.view.document.createElement('div');
			this.layer.className = styles.layer;
			this.layer.setAttribute('data-overlay-pass-through', 'true');
			this.view.document.body.append(this.layer);
		}
		this.layer.append(copy);
		home.style.visibility = 'hidden';
		const flyer = {home, copy, body: createFlingBody(x, y, radius)};
		this.flyers.set(home, flyer);
		this.place(flyer);
		if (!this.frame) {
			this.lastFrameAt = performance.now();
			this.frame = this.view.requestAnimationFrame(this.tick);
		}
		return flyer;
	}

	private settle({home, copy}: Flyer): void {
		copy.remove();
		home.style.visibility = '';
		this.flyers.delete(home);
	}

	private place({copy, body}: Flyer): void {
		const {x, y, radius, angle, squash, squashAngle} = body;
		copy.style.transform = `translate(${x - radius}px, ${y - radius}px) rotate(${squashAngle}rad) scale(${1 - squash}, ${1 + squash * 0.6}) rotate(${angle - squashAngle}rad)`;
	}

	private tick = (now: number): void => {
		const dt = Math.min(MAX_STEP_SECONDS, Math.max(0, now - this.lastFrameAt) / 1000);
		this.lastFrameAt = now;
		const refresh = now - this.lastRefreshAt > REFRESH_MS;
		if (refresh) this.lastRefreshAt = now;
		const bounds = {width: this.view.innerWidth, height: this.view.innerHeight};
		for (const flyer of [...this.flyers.values()]) {
			const {home, copy, body} = flyer;
			if (!home.isConnected) {
				this.settle(flyer);
				continue;
			}
			const spot = middleOf(home);
			body.homeX = spot.x;
			body.homeY = spot.y;
			if (body.mode === 'held') dragTo(body, this.pointer.x, this.pointer.y, dt);
			if (stepBody(body, bounds, dt)) {
				this.settle(flyer);
				continue;
			}
			// Keeps the speaking ring and the mute badge right while the icon is away.
			if (refresh && copy.innerHTML !== home.innerHTML) copy.innerHTML = home.innerHTML;
		}
		this.knockOthers();
		const flying = [...this.flyers.values()];
		for (const [index, first] of flying.entries()) {
			for (const second of flying.slice(index + 1)) collide(first.body, second.body);
		}
		for (const flyer of flying) this.place(flyer);
		if (this.flyers.size > 0) {
			this.frame = this.view.requestAnimationFrame(this.tick);
			return;
		}
		this.frame = 0;
		this.layer?.remove();
		this.layer = null;
	};

	/** A fast icon that runs into one that is still in its place knocks it loose. */
	private knockOthers(): void {
		for (const {home, body} of [...this.flyers.values()]) {
			if (body.mode !== 'loose' || speedOf(body) < KNOCK_SPEED) continue;
			for (const neighbor of neighborsOf(home)) {
				if (this.flyers.has(neighbor)) continue;
				const spot = middleOf(neighbor);
				if (Math.hypot(spot.x - body.x, spot.y - body.y) < spot.radius + body.radius) this.loosen(neighbor);
			}
		}
	}
}

const fields = new WeakMap<Window, FlingField>();

/** Put this on the pointer-down of a call icon that has a `data-avatar-fling` child. */
export function beginAvatarFling(event: React.PointerEvent<HTMLElement>): void {
	if (!Mods.settings.flingAvatars || event.button !== 0) return;
	const home = event.currentTarget.querySelector<HTMLElement>('[data-avatar-fling]');
	const view = event.currentTarget.ownerDocument.defaultView;
	if (!home || !view) return;
	const field = fields.get(view) ?? new FlingField(view);
	fields.set(view, field);
	field.press(home, event);
}

/** Browsers start their own drag on pictures, which would swallow the throw. */
export function preventPictureDrag(event: React.DragEvent): void {
	event.preventDefault();
}
