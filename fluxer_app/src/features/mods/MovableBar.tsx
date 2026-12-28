// SPDX-License-Identifier: AGPL-3.0-or-later

import {type BarSpot, type Edges, type Offset, offsetFor, parseSpot, spotFor} from '@app/features/mods/BarSpot';
import styles from '@app/features/mods/MovableBar.module.css';
import AppStorage from '@app/features/platform/state/PersistentStorage';
import {Tooltip} from '@app/features/ui/tooltip/Tooltip';
import {clsx} from 'clsx';
import type React from 'react';
import {useCallback, useLayoutEffect, useRef, useState} from 'react';

const SPOT_KEY = 'fluxer:mods:call-bar';
const KEY_STEP = 24;
const ARROWS: Readonly<Record<string, Offset>> = {
	ArrowLeft: {x: -KEY_STEP, y: 0},
	ArrowRight: {x: KEY_STEP, y: 0},
	ArrowUp: {x: 0, y: -KEY_STEP},
	ArrowDown: {x: 0, y: KEY_STEP},
};

function readSpot(): BarSpot | null {
	try {
		return parseSpot(JSON.parse(AppStorage.getItem(SPOT_KEY) ?? 'null'));
	} catch {
		return null;
	}
}

function saveSpot(spot: BarSpot | null): void {
	if (spot) AppStorage.setItem(SPOT_KEY, JSON.stringify(spot));
	else AppStorage.removeItem(SPOT_KEY);
}

interface Drag {
	pointerId: number;
	startX: number;
	startY: number;
	from: Offset;
	zoom: number;
}

/** Lets people put the buttons of a call wherever they like within the call. The white pill below them is the handle. */
export function MovableBar({children}: {children: React.ReactNode}) {
	const barRef = useRef<HTMLDivElement>(null);
	const spotRef = useRef<BarSpot | null>(null);
	const offsetRef = useRef<Offset>({x: 0, y: 0});
	const dragRef = useRef<Drag | null>(null);
	const [isDragging, setIsDragging] = useState(false);

	/** Where the bar would be without having been moved, and the call around it, both in pixels of the page. */
	const measure = useCallback((): {home: Edges; area: Edges; zoom: number} | null => {
		const bar = barRef.current;
		const root = bar?.closest('[data-voice-call-root]');
		if (!bar || !root || bar.offsetWidth === 0) return null;
		const rect = bar.getBoundingClientRect();
		const around = root.getBoundingClientRect();
		// The app can be zoomed, so what is on screen may be larger than the page thinks it is.
		const zoom = rect.width / bar.offsetWidth || 1;
		const {x, y} = offsetRef.current;
		return {
			home: {
				left: rect.left / zoom - x,
				right: rect.right / zoom - x,
				top: rect.top / zoom - y,
				bottom: rect.bottom / zoom - y,
			},
			area: {
				left: around.left / zoom,
				right: around.right / zoom,
				top: around.top / zoom,
				bottom: around.bottom / zoom,
			},
			zoom,
		};
	}, []);

	const place = useCallback((): void => {
		const bar = barRef.current;
		const measured = measure();
		if (!bar || !measured) return;
		const offset = offsetFor(spotRef.current, measured.home, measured.area);
		offsetRef.current = offset;
		bar.style.translate = spotRef.current ? `${offset.x}px ${offset.y}px` : '';
	}, [measure]);

	useLayoutEffect(() => {
		const bar = barRef.current;
		if (!bar) return;
		spotRef.current = readSpot();
		place();
		const observer = new ResizeObserver(place);
		observer.observe(bar);
		const root = bar.closest('[data-voice-call-root]');
		if (root) observer.observe(root);
		return () => observer.disconnect();
	}, [place]);

	const moveTo = (offset: Offset): void => {
		const measured = measure();
		if (!measured) return;
		spotRef.current = spotFor(offset, measured.home, measured.area);
		place();
	};

	const goHome = (): void => {
		spotRef.current = null;
		place();
		saveSpot(null);
	};

	const onKeyDown = (event: React.KeyboardEvent): void => {
		const step = ARROWS[event.key];
		if (!step && event.key !== 'Home') return;
		event.preventDefault();
		event.stopPropagation();
		if (!step) {
			goHome();
			return;
		}
		const {x, y} = offsetRef.current;
		moveTo({x: x + step.x, y: y + step.y});
		saveSpot(spotRef.current);
	};

	const onPointerDown = (event: React.PointerEvent<HTMLButtonElement>): void => {
		const measured = measure();
		if (event.button !== 0 || !measured) return;
		event.currentTarget.setPointerCapture(event.pointerId);
		dragRef.current = {
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			from: offsetRef.current,
			zoom: measured.zoom,
		};
		setIsDragging(true);
	};

	const onPointerMove = (event: React.PointerEvent): void => {
		const drag = dragRef.current;
		if (!drag || drag.pointerId !== event.pointerId) return;
		moveTo({
			x: drag.from.x + (event.clientX - drag.startX) / drag.zoom,
			y: drag.from.y + (event.clientY - drag.startY) / drag.zoom,
		});
	};

	const stopDragging = (): void => {
		if (!dragRef.current) return;
		dragRef.current = null;
		setIsDragging(false);
		saveSpot(spotRef.current);
	};

	return (
		<div ref={barRef} className={clsx(styles.bar, isDragging && styles.dragging)} data-flx="mods.movable-bar.bar">
			{children}
			<Tooltip text="Drag to move. Double-click to put it back." data-flx="mods.movable-bar.tooltip">
				<button
					type="button"
					className={styles.handle}
					aria-label="Move the call buttons. Drag, or use the arrow keys. Press Home to put them back."
					onPointerDown={onPointerDown}
					onPointerMove={onPointerMove}
					onPointerUp={stopDragging}
					onLostPointerCapture={stopDragging}
					onDoubleClick={goHome}
					onKeyDown={onKeyDown}
					data-flx="mods.movable-bar.handle"
				>
					<span className={styles.pill} aria-hidden="true" data-flx="mods.movable-bar.pill" />
				</button>
			</Tooltip>
		</div>
	);
}
