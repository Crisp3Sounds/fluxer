// SPDX-License-Identifier: AGPL-3.0-or-later

import type {SeasonAmount, SeasonId} from '@app/features/mods/seasons/SeasonRules';

type Draw = (context: CanvasRenderingContext2D, size: number) => void;

interface Kind {
	sprites: ReadonlyArray<Draw>;
	/** How many fit on a screen of 1920 by 1080. */
	count: number;
	size: readonly [number, number];
	/** Pixels each second. */
	fall: readonly [number, number];
	drift: number;
	sway: number;
	turn: number;
	/** Turns over in the air like a leaf does. */
	tumbles?: boolean;
	alpha?: number;
	/** Goes across the screen, flapping, in place of falling. */
	flies?: boolean;
	/** Wanders and glows on and off. */
	glows?: boolean;
}

interface Piece {
	kind: Kind;
	sprite: HTMLCanvasElement;
	x: number;
	y: number;
	size: number;
	depth: number;
	phase: number;
	fall: number;
	turn: number;
	direction: number;
}

interface Spark {
	x: number;
	y: number;
	vx: number;
	vy: number;
	life: number;
	color: string;
}

const TAU = Math.PI * 2;
const AMOUNTS: Record<SeasonAmount, number> = {little: 0.4, normal: 1, lots: 2};
const REFERENCE_AREA = 1920 * 1080;
const MIN_FRAME_MS = 15;
const MAX_STEP_SECONDS = 0.05;
const MAX_PIXEL_RATIO = 1.5;
/** Leaves the window buttons clear. */
const LIGHTS_END_GAP = 160;
const BULBS = ['#ff5a4f', '#ffc83d', '#4fd07a', '#4fb3ff', '#ff7fc8'];
const FIREWORKS = ['#ffd166', '#ff6b8b', '#6bd6ff', '#9dff8a', '#c79bff'];

function path(context: CanvasRenderingContext2D, data: string, fill: string): void {
	context.fillStyle = fill;
	context.fill(new Path2D(data));
}

// Every picture is drawn in a square from -50 to 50.
const softFlake: Draw = (context) => {
	const glow = context.createRadialGradient(0, 0, 0, 0, 0, 34);
	glow.addColorStop(0, '#ffffff');
	glow.addColorStop(0.55, 'rgba(255,255,255,.9)');
	glow.addColorStop(1, 'rgba(255,255,255,0)');
	context.shadowColor = 'rgba(40,62,98,.55)';
	context.shadowBlur = 5;
	context.fillStyle = glow;
	context.beginPath();
	context.arc(0, 0, 34, 0, TAU);
	context.fill();
};

const crystalFlake: Draw = (context) => {
	context.shadowColor = 'rgba(40,62,98,.7)';
	context.shadowBlur = 4;
	context.strokeStyle = '#ffffff';
	context.lineCap = 'round';
	context.lineWidth = 6;
	context.beginPath();
	for (let arm = 0; arm < 6; arm++) {
		const x = Math.cos((arm * TAU) / 6);
		const y = Math.sin((arm * TAU) / 6);
		context.moveTo(0, 0);
		context.lineTo(x * 42, y * 42);
		for (const side of [-1, 1]) {
			const angle = (arm * TAU) / 6 + side * 0.9;
			context.moveTo(x * 24, y * 24);
			context.lineTo(x * 24 + Math.cos(angle) * 15, y * 24 + Math.sin(angle) * 15);
		}
	}
	context.stroke();
};

function heart(color: string, light: string): Draw {
	return (context) => {
		path(context, 'M0 40C-60-2-40-42-18-38Q-4-36 0-20Q4-36 18-38C40-42 60-2 0 40Z', color);
		path(context, 'M-28-16Q-28-30-16-30Q-24-24-23-10Q-27-11-28-16Z', light);
	};
}

function clover(leaves: number): Draw {
	return (context) => {
		context.strokeStyle = '#2f7d46';
		context.lineWidth = 6;
		context.lineCap = 'round';
		context.stroke(new Path2D('M0 0Q6 24-4 44'));
		for (let leaf = 0; leaf < leaves; leaf++) {
			context.save();
			context.rotate((leaf * TAU) / leaves + (leaves === 4 ? Math.PI / 4 : 0));
			path(context, 'M0 0C-34-14-28-44-10-41Q-2-40 0-32Q2-40 10-41C28-44 34-14 0 0Z', leaf % 2 ? '#3fa35c' : '#48b368');
			context.restore();
		}
	};
}

function petal(color: string, edge: string): Draw {
	return (context) => {
		path(context, 'M0 42C-34 20-32-26-8-40L0-30L8-40C32-26 34 20 0 42Z', color);
		path(context, 'M0 42C-10 14-8-8 0-22C8-8 10 14 0 42Z', edge);
	};
}

function leaf(color: string, vein: string): Draw {
	return (context) => {
		path(context, 'M0-44C30-26 34 8 0 32C-34 8-30-26 0-44Z', color);
		context.strokeStyle = vein;
		context.lineWidth = 3.5;
		context.lineCap = 'round';
		context.stroke(new Path2D('M0-30V46M0-8L15-18M0-8L-15-18M0 10L16 0M0 10L-16 0'));
	};
}

const pumpkin: Draw = (context) => {
	const glow = context.createRadialGradient(0, 6, 4, 0, 6, 50);
	glow.addColorStop(0, 'rgba(255,170,60,.55)');
	glow.addColorStop(1, 'rgba(255,140,40,0)');
	context.fillStyle = glow;
	context.fillRect(-50, -50, 100, 100);
	path(context, 'M-4-24Q-8-38 4-44L10-38Q3-34 5-24Z', '#5c8a3a');
	context.fillStyle = '#d9641a';
	context.beginPath();
	context.ellipse(0, 6, 38, 30, 0, 0, TAU);
	context.fill();
	context.fillStyle = '#f07f26';
	context.beginPath();
	context.ellipse(0, 6, 26, 31, 0, 0, TAU);
	context.fill();
	context.fillStyle = '#ff983d';
	context.beginPath();
	context.ellipse(0, 6, 11, 31, 0, 0, TAU);
	context.fill();
	path(
		context,
		'M-23 1L-14-12L-6 1ZM6 1L14-12L23 1ZM-24 11L-14 14L-10 10L-4 16L4 16L10 10L14 14L24 11Q16 30 0 30Q-16 30-24 11Z',
		'#3b1606',
	);
	path(context, 'M-19-1L-14-8L-9-1ZM9-1L14-8L19-1ZM-18 16L-4 20L4 20L18 16Q12 26 0 26Q-12 26-18 16Z', '#ffd84a');
};

const bat: Draw = (context) => {
	context.shadowColor = 'rgba(24,10,44,.8)';
	context.shadowBlur = 3;
	path(
		context,
		'M0-14L-5-22L-7-12C-18-26-38-22-49-8C-38-10-34-2-32 6C-24-2-16 2-12 12C-8 8-3 12 0 20C3 12 8 8 12 12C16 2 24-2 32 6C34-2 38-10 49-8C38-22 18-26 7-12L5-22Z',
		'#7452a8',
	);
	context.shadowBlur = 0;
	path(context, 'M-5-7H-2V-4H-5ZM2-7H5V-4H2Z', '#ffd84a');
};

const firefly: Draw = (context) => {
	const glow = context.createRadialGradient(0, 0, 0, 0, 0, 50);
	glow.addColorStop(0, 'rgba(255,255,214,1)');
	glow.addColorStop(0.12, 'rgba(236,255,120,.95)');
	glow.addColorStop(0.3, 'rgba(214,240,70,.3)');
	glow.addColorStop(1, 'rgba(200,230,60,0)');
	context.fillStyle = glow;
	context.fillRect(-50, -50, 100, 100);
};

function confetti(color: string): Draw {
	return (context) => {
		context.fillStyle = color;
		context.fillRect(-16, -34, 32, 68);
	};
}

const SNOW: Kind = {sprites: [softFlake], count: 74, size: [5, 13], fall: [26, 70], drift: 10, sway: 16, turn: 0};
const CRYSTALS: Kind = {
	sprites: [crystalFlake],
	count: 16,
	size: [13, 22],
	fall: [26, 48],
	drift: 8,
	sway: 24,
	turn: 0.7,
};

const KINDS: Record<SeasonId, ReadonlyArray<Kind>> = {
	christmas: [SNOW, CRYSTALS],
	winter: [SNOW, CRYSTALS],
	newYear: [
		{
			sprites: FIREWORKS.map(confetti),
			count: 26,
			size: [7, 12],
			fall: [34, 70],
			drift: 6,
			sway: 26,
			turn: 1.6,
			tumbles: true,
			alpha: 0.85,
		},
	],
	valentines: [
		{
			sprites: [heart('#e5446d', '#ffb3c6'), heart('#ff7a9c', '#ffd6e0'), heart('#c42b56', '#f79ab4')],
			count: 26,
			size: [14, 28],
			fall: [-44, -20],
			drift: 4,
			sway: 22,
			turn: 0.25,
			alpha: 0.85,
		},
	],
	clovers: [
		{
			sprites: [clover(3), clover(3), clover(4)],
			count: 24,
			size: [18, 30],
			fall: [24, 48],
			drift: 8,
			sway: 26,
			turn: 0.8,
			alpha: 0.9,
		},
	],
	blossom: [
		{
			sprites: [petal('#ffc4dc', '#ffdfec'), petal('#f9a8c8', '#ffd0e2'), petal('#ffe3ee', '#ffffff')],
			count: 38,
			size: [11, 19],
			fall: [24, 52],
			drift: 26,
			sway: 34,
			turn: 1,
			tumbles: true,
			alpha: 0.92,
		},
	],
	fireflies: [{sprites: [firefly], count: 26, size: [26, 46], fall: [-6, 6], drift: 0, sway: 46, turn: 0, glows: true}],
	halloween: [
		{sprites: [pumpkin], count: 13, size: [28, 46], fall: [22, 44], drift: 4, sway: 20, turn: 0.45},
		{sprites: [bat], count: 5, size: [34, 56], fall: [0, 0], drift: 120, sway: 40, turn: 0, flies: true},
	],
	leaves: [
		{
			sprites: [
				leaf('#d9762b', '#8a3f12'),
				leaf('#c2452d', '#74210f'),
				leaf('#e0a52f', '#94620f'),
				leaf('#9c5a2c', '#5c3012'),
			],
			count: 28,
			size: [18, 32],
			fall: [28, 58],
			drift: 22,
			sway: 44,
			turn: 1.1,
			tumbles: true,
			alpha: 0.94,
		},
	],
};

const between = ([low, high]: readonly [number, number], share: number): number => low + (high - low) * share;
const wrap = (value: number, low: number, high: number): number => {
	const span = high - low;
	return ((((value - low) % span) + span) % span) + low;
};

function render(draw: Draw, size: number, ratio: number): HTMLCanvasElement {
	const canvas = document.createElement('canvas');
	const pixels = Math.ceil(size * ratio);
	canvas.width = pixels;
	canvas.height = pixels;
	const context = canvas.getContext('2d');
	if (context) {
		context.scale(pixels / 100, pixels / 100);
		context.translate(50, 50);
		draw(context, size);
	}
	return canvas;
}

/** Draws one season over the app. It rests whenever Fluxer isn't the window in use. */
export class SeasonPainter {
	private readonly context: CanvasRenderingContext2D | null;
	private pieces: Array<Piece> = [];
	private sparks: Array<Spark> = [];
	private width = 0;
	private height = 0;
	private ratio = 1;
	private frame = 0;
	private lastAt = 0;
	private seconds = Math.random() * 100;
	private nextFirework = 0.8;

	constructor(
		private readonly canvas: HTMLCanvasElement,
		private readonly season: SeasonId,
		private readonly amount: SeasonAmount,
	) {
		this.context = canvas.getContext('2d');
		this.resize();
		window.addEventListener('resize', this.resize);
		window.addEventListener('focus', this.wake);
		window.addEventListener('blur', this.rest);
		document.addEventListener('visibilitychange', this.wake);
		this.paint(0);
		this.wake();
	}

	stop(): void {
		this.rest();
		window.removeEventListener('resize', this.resize);
		window.removeEventListener('focus', this.wake);
		window.removeEventListener('blur', this.rest);
		document.removeEventListener('visibilitychange', this.wake);
	}

	private wake = (): void => {
		if (document.hidden || !document.hasFocus()) {
			this.rest();
			return;
		}
		if (this.frame) return;
		this.lastAt = performance.now();
		this.frame = requestAnimationFrame(this.tick);
	};

	private rest = (): void => {
		cancelAnimationFrame(this.frame);
		this.frame = 0;
	};

	private resize = (): void => {
		const width = window.innerWidth;
		const height = window.innerHeight;
		const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
		if (width === this.width && height === this.height && ratio === this.ratio) return;
		const scaleX = this.width ? width / this.width : 1;
		const scaleY = this.height ? height / this.height : 1;
		const isFirst = this.width === 0;
		const changedRatio = ratio !== this.ratio;
		this.width = width;
		this.height = height;
		this.ratio = ratio;
		this.canvas.width = Math.round(width * ratio);
		this.canvas.height = Math.round(height * ratio);
		if (isFirst || changedRatio) this.pieces = [];
		for (const piece of this.pieces) {
			piece.x *= scaleX;
			piece.y *= scaleY;
		}
		this.fill();
		this.paint(0);
	};

	private fill(): void {
		const share = Math.min(1.8, Math.max(0.25, (this.width * this.height) / REFERENCE_AREA)) * AMOUNTS[this.amount];
		for (const kind of KINDS[this.season]) {
			const wanted = Math.max(1, Math.round(kind.count * share));
			const have = this.pieces.filter((piece) => piece.kind === kind);
			if (have.length > wanted) {
				const extra = new Set(have.slice(wanted));
				this.pieces = this.pieces.filter((piece) => !extra.has(piece));
			}
			for (let index = have.length; index < wanted; index++) this.pieces.push(this.createPiece(kind));
		}
	}

	private createPiece(kind: Kind): Piece {
		const depth = Math.random();
		const size = between(kind.size, depth);
		const draw = kind.sprites[Math.floor(Math.random() * kind.sprites.length)] ?? softFlake;
		return {
			kind,
			sprite: render(draw, size, this.ratio),
			x: Math.random() * this.width,
			y: Math.random() * this.height,
			size,
			depth,
			phase: Math.random() * TAU,
			fall: between(kind.fall, kind.glows ? Math.random() : depth),
			turn: (Math.random() - 0.5) * 2 * kind.turn,
			direction: Math.random() < 0.5 ? -1 : 1,
		};
	}

	private tick = (now: number): void => {
		this.frame = requestAnimationFrame(this.tick);
		const elapsed = now - this.lastAt;
		// Nothing over a video or game that fills the screen.
		if (elapsed < MIN_FRAME_MS || document.fullscreenElement) return;
		this.lastAt = now;
		this.paint(Math.min(MAX_STEP_SECONDS, elapsed / 1000));
	};

	private paint(dt: number): void {
		const {context, width, height, ratio} = this;
		if (!context) return;
		this.seconds += dt;
		context.setTransform(ratio, 0, 0, ratio, 0, 0);
		context.clearRect(0, 0, width, height);
		for (const piece of this.pieces) this.paintPiece(context, piece, dt);
		context.globalAlpha = 1;
		if (this.season === 'christmas') this.paintLights(context);
		if (this.season === 'newYear') this.paintFireworks(context, dt);
	}

	private paintPiece(context: CanvasRenderingContext2D, piece: Piece, dt: number): void {
		const {kind, size, phase, depth} = piece;
		const time = this.seconds;
		const edge = size + kind.sway;
		piece.y = wrap(piece.y + piece.fall * dt, -edge, this.height + edge);
		piece.x = wrap(
			piece.x + kind.drift * (0.6 + depth * 0.6) * (kind.flies ? piece.direction : 1) * dt,
			-edge,
			this.width + edge,
		);
		let x = piece.x + Math.sin(time * (0.5 + depth * 0.4) + phase) * kind.sway;
		let y = piece.y;
		let angle = phase + time * piece.turn;
		let scaleX = 1;
		let scaleY = 1;
		context.globalAlpha = kind.alpha ?? 0.6 + depth * 0.4;
		if (kind.tumbles) scaleX = 0.25 + 0.75 * Math.abs(Math.cos(time * 1.4 + phase));
		if (kind.flies) {
			angle = Math.sin(time * 1.1 + phase) * 0.18;
			scaleY = 0.62 + 0.38 * Math.sin(time * 15 + phase);
			x = piece.x;
			y += Math.sin(time * 1.3 + phase) * kind.sway;
		}
		if (kind.glows) {
			y += Math.cos(time * 0.45 + phase * 2) * kind.sway;
			context.globalAlpha = Math.max(0, Math.sin(time * 1.2 + phase)) ** 1.5;
		}
		if (kind.fall[0] < 0 && !kind.glows) angle = Math.sin(time + phase) * 0.3;
		if (this.season === 'halloween' && !kind.flies) angle = Math.sin(time * 0.8 + phase) * 0.35;
		context.save();
		context.translate(x, y);
		context.rotate(angle);
		context.scale(scaleX, scaleY);
		context.drawImage(piece.sprite, -size / 2, -size / 2, size, size);
		context.restore();
	}

	private paintLights(context: CanvasRenderingContext2D): void {
		const span = 120;
		const end = this.width - LIGHTS_END_GAP;
		context.strokeStyle = 'rgba(34,64,48,.9)';
		context.lineWidth = 1.6;
		context.beginPath();
		context.moveTo(0, -1);
		for (let x = 0; x < end; x += span) context.quadraticCurveTo(x + span / 2, 21, x + span, -1);
		context.stroke();
		let index = 0;
		for (let x = 0; x < end; x += span) {
			for (const share of [0.2, 0.5, 0.8]) {
				const color = BULBS[index % BULBS.length] ?? '#ffffff';
				const lit = 0.62 + 0.38 * Math.sin(this.seconds * 1.8 + index * 2.1);
				const bulbX = x + span * share;
				const bulbY = 44 * share * (1 - share) + 3;
				context.globalAlpha = lit * 0.34;
				context.fillStyle = color;
				context.beginPath();
				context.arc(bulbX, bulbY + 2, 9, 0, TAU);
				context.fill();
				context.globalAlpha = 0.55 + lit * 0.45;
				context.beginPath();
				context.ellipse(bulbX, bulbY + 2, 3, 4.6, 0, 0, TAU);
				context.fill();
				index++;
			}
		}
		context.globalAlpha = 1;
	}

	private paintFireworks(context: CanvasRenderingContext2D, dt: number): void {
		this.nextFirework -= dt;
		if (this.nextFirework <= 0) {
			this.nextFirework = (1.6 + Math.random() * 2.4) / Math.max(0.6, AMOUNTS[this.amount]);
			const x = this.width * (0.12 + Math.random() * 0.76);
			const y = this.height * (0.12 + Math.random() * 0.36);
			const color = FIREWORKS[Math.floor(Math.random() * FIREWORKS.length)] ?? '#ffffff';
			const reach = 120 + Math.random() * 110;
			for (let index = 0; index < 54; index++) {
				const angle = (index / 54) * TAU + Math.random() * 0.1;
				const speed = reach * (index % 3 === 0 ? 0.55 : 1) * (0.92 + Math.random() * 0.16);
				this.sparks.push({x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, color});
			}
		}
		this.sparks = this.sparks.filter((spark) => spark.life > 0);
		context.lineCap = 'round';
		context.lineWidth = 2.2;
		for (const spark of this.sparks) {
			const drag = Math.exp(-dt * 1.7);
			spark.vx *= drag;
			spark.vy = spark.vy * drag + 42 * dt;
			spark.x += spark.vx * dt;
			spark.y += spark.vy * dt;
			spark.life -= dt / 1.9;
			context.globalAlpha = Math.max(0, spark.life) * 0.9;
			context.strokeStyle = spark.color;
			context.beginPath();
			context.moveTo(spark.x, spark.y);
			context.lineTo(spark.x - spark.vx * 0.06, spark.y - spark.vy * 0.06);
			context.stroke();
		}
		context.globalAlpha = 1;
	}
}
