// SPDX-License-Identifier: AGPL-3.0-or-later

import {isRecord} from '@fluxer/record_utils/src/RecordGuards';

/** Where the bar is, as a share of the room it has: 0 is all the way left or up, 1 all the way right or down. */
export interface BarSpot {
	x: number;
	y: number;
}

export interface Edges {
	left: number;
	top: number;
	right: number;
	bottom: number;
}

export interface Offset {
	x: number;
	y: number;
}

interface Range {
	low: number;
	high: number;
}

const EDGE_GAP = 8;
/** The handle hangs below the bar and has to stay in reach too. */
const HANDLE_ROOM = 14;
const HOME_REACH = 14;

function isShare(value: unknown): value is number {
	return typeof value === 'number' && value >= 0 && value <= 1;
}

export function parseSpot(value: unknown): BarSpot | null {
	return isRecord(value) && isShare(value.x) && isShare(value.y) ? {x: value.x, y: value.y} : null;
}

/** How far the bar can go from its usual place. That place itself always counts as within reach. */
function rangeOf(home: Edges, area: Edges): {x: Range; y: Range} {
	return {
		x: {low: Math.min(0, area.left + EDGE_GAP - home.left), high: Math.max(0, area.right - EDGE_GAP - home.right)},
		y: {low: Math.min(0, area.top + EDGE_GAP - home.top), high: Math.max(0, area.bottom - HANDLE_ROOM - home.bottom)},
	};
}

function shareOf(offset: number, {low, high}: Range): number {
	return high === low ? 0 : Math.min(1, Math.max(0, (offset - low) / (high - low)));
}

export function offsetFor(spot: BarSpot | null, home: Edges, area: Edges): Offset {
	if (!spot) return {x: 0, y: 0};
	const {x, y} = rangeOf(home, area);
	return {x: x.low + (x.high - x.low) * spot.x, y: y.low + (y.high - y.low) * spot.y};
}

/** Nothing when it is about back where it started, so that it snaps into its usual place. */
export function spotFor({x, y}: Offset, home: Edges, area: Edges): BarSpot | null {
	if (Math.hypot(x, y) < HOME_REACH) return null;
	const range = rangeOf(home, area);
	return {x: shareOf(x, range.x), y: shareOf(y, range.y)};
}
