// SPDX-License-Identifier: AGPL-3.0-or-later

import {SEASONS, type SeasonId, seasonOn} from '@app/features/mods/seasons/SeasonRules';
import Mods from '@app/features/mods/state/Mods';
import {millisecondsUntilNextLocalMidnight} from '@app/features/theme/utils/HolidayClassUtils';
import {makeAutoObservable, observableRef} from 'mobx';

/** A computer that was asleep at midnight still notices the new day this soon. */
const LONGEST_WAIT_MS = 60 * 60 * 1000;

class Seasons {
	private today = new Date();

	constructor() {
		makeAutoObservable<this, 'today'>(this, {today: observableRef}, {autoBind: true});
		this.waitForTomorrow();
	}

	/** What the calendar says, whether or not it is turned on. */
	get onCalendar(): SeasonId | null {
		return seasonOn(this.today);
	}

	get current(): SeasonId | null {
		const {seasonal, season, seasonsOff} = Mods.settings;
		if (!seasonal) return null;
		if (season !== 'auto') return season;
		const {onCalendar} = this;
		return onCalendar && !seasonsOff.includes(onCalendar) ? onCalendar : null;
	}

	get status(): string {
		const {onCalendar} = this;
		return onCalendar ? `On now: ${SEASONS[onCalendar].label}.` : 'Nothing is on right now.';
	}

	private checkDay(): void {
		const now = new Date();
		if (now.toDateString() !== this.today.toDateString()) this.today = now;
		this.waitForTomorrow();
	}

	private waitForTomorrow(): void {
		setTimeout(this.checkDay, Math.min(LONGEST_WAIT_MS, millisecondsUntilNextLocalMidnight(new Date()) + 1_000));
	}
}

export default new Seasons();
