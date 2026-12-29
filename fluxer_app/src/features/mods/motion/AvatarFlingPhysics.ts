// SPDX-License-Identifier: AGPL-3.0-or-later

/** Everything here is in screen pixels and seconds, measured from the middle of the icon. */
export interface FlingBody {
	x: number;
	y: number;
	vx: number;
	vy: number;
	radius: number;
	angle: number;
	spin: number;
	/** How squashed the icon is right now, from 0 to 1, and in which direction. */
	squash: number;
	squashAngle: number;
	mode: 'held' | 'loose' | 'returning';
	homeX: number;
	homeY: number;
	looseFor: number;
}

export interface FlingBounds {
	width: number;
	height: number;
}

const MAX_SPEED = 3_600;
const SLOW_RELEASE = 240;
const DRAG = 0.5;
const BOUNCE = 0.84;
const LOOSE_SECONDS = 4.5;
const RESTING_SPEED = 40;
const RESTING_SECONDS = 1.2;
const HOME_PULL = 95;
const HOME_DAMPING = 12;
const FOLLOW_RATE = 30;

export function createFlingBody(x: number, y: number, radius: number): FlingBody {
	return {
		x,
		y,
		vx: 0,
		vy: 0,
		radius,
		angle: 0,
		spin: 0,
		squash: 0,
		squashAngle: 0,
		mode: 'loose',
		homeX: x,
		homeY: y,
		looseFor: 0,
	};
}

export function speedOf(body: FlingBody): number {
	return Math.hypot(body.vx, body.vy);
}

function limitSpeed(body: FlingBody): void {
	const speed = speedOf(body);
	if (speed <= MAX_SPEED) return;
	body.vx *= MAX_SPEED / speed;
	body.vy *= MAX_SPEED / speed;
}

function hit(body: FlingBody, force: number, angle: number): void {
	body.squash = Math.max(body.squash, Math.min(0.34, force / 5_000));
	body.squashAngle = angle;
}

/** Letting go gently sends the icon straight home. Letting go in motion throws it. */
export function release(body: FlingBody, vx: number, vy: number): void {
	body.vx = vx;
	body.vy = vy;
	limitSpeed(body);
	body.looseFor = 0;
	body.spin = body.vx * 0.006;
	body.mode = speedOf(body) < SLOW_RELEASE ? 'returning' : 'loose';
}

export function dragTo(body: FlingBody, x: number, y: number, dt: number): void {
	const share = 1 - Math.exp(-dt * FOLLOW_RATE);
	body.x += (x - body.x) * share;
	body.y += (y - body.y) * share;
}

/** Moves one icon forward. Returns true once it is back where it belongs. */
export function stepBody(body: FlingBody, bounds: FlingBounds, dt: number): boolean {
	body.squash *= Math.exp(-dt * 11);
	if (body.mode === 'held') {
		body.angle *= Math.exp(-dt * 10);
		return false;
	}
	if (body.mode === 'returning') {
		body.vx += ((body.homeX - body.x) * HOME_PULL - body.vx * HOME_DAMPING) * dt;
		body.vy += ((body.homeY - body.y) * HOME_PULL - body.vy * HOME_DAMPING) * dt;
		body.x += body.vx * dt;
		body.y += body.vy * dt;
		body.angle *= Math.exp(-dt * 7);
		return Math.hypot(body.homeX - body.x, body.homeY - body.y) < 0.7 && speedOf(body) < 18;
	}
	const drag = Math.exp(-dt * DRAG);
	body.vx *= drag;
	body.vy *= drag;
	body.spin *= drag;
	body.x += body.vx * dt;
	body.y += body.vy * dt;
	body.angle += body.spin * dt;
	const {radius} = body;
	if (body.x < radius || body.x > bounds.width - radius) {
		hit(body, Math.abs(body.vx), 0);
		body.vx = (body.x < radius ? 1 : -1) * Math.abs(body.vx) * BOUNCE;
		body.spin = body.vy * 0.006;
		body.x = Math.min(Math.max(body.x, radius), Math.max(radius, bounds.width - radius));
	}
	if (body.y < radius || body.y > bounds.height - radius) {
		hit(body, Math.abs(body.vy), Math.PI / 2);
		body.vy = (body.y < radius ? 1 : -1) * Math.abs(body.vy) * BOUNCE;
		body.spin = -body.vx * 0.006;
		body.y = Math.min(Math.max(body.y, radius), Math.max(radius, bounds.height - radius));
	}
	body.looseFor += dt;
	const isResting = body.looseFor > RESTING_SECONDS && speedOf(body) < RESTING_SPEED;
	if (isResting || body.looseFor > LOOSE_SECONDS) {
		body.mode = 'returning';
		// The turns it made in the air are over, so it only unwinds the last part of one.
		body.angle = Math.atan2(Math.sin(body.angle), Math.cos(body.angle));
	}
	return false;
}

function shareOf(body: FlingBody, other: FlingBody): number {
	if (body.mode === 'held') return 0;
	return other.mode === 'held' ? 1 : 0.5;
}

/** Bounces two icons off each other. A held one doesn't budge. Returns how hard they met. */
export function collide(a: FlingBody, b: FlingBody): number {
	if (a.mode === 'returning' || b.mode === 'returning') return 0;
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const distance = Math.hypot(dx, dy) || 1;
	const overlap = a.radius + b.radius - distance;
	if (overlap <= 0) return 0;
	const nx = dx / distance;
	const ny = dy / distance;
	const shareA = shareOf(a, b);
	const shareB = shareOf(b, a);
	a.x -= nx * overlap * shareA;
	a.y -= ny * overlap * shareA;
	b.x += nx * overlap * shareB;
	b.y += ny * overlap * shareB;
	const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
	if (closing <= 0) return 0;
	const push = closing * (1 + BOUNCE);
	a.vx -= nx * push * shareA;
	a.vy -= ny * push * shareA;
	b.vx += nx * push * shareB;
	b.vy += ny * push * shareB;
	limitSpeed(a);
	limitSpeed(b);
	const angle = Math.atan2(ny, nx);
	hit(a, closing, angle);
	hit(b, closing, angle);
	return closing;
}
