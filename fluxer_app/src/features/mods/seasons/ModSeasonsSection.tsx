// SPDX-License-Identifier: AGPL-3.0-or-later

import Accessibility from '@app/features/accessibility/state/Accessibility';
import {SettingsSection} from '@app/features/app/components/dialogs/shared/SettingsSection';
import type {ThemeChange} from '@app/features/mods/motion/ThemeChange';
import {SEASON_IDS, SEASONS, type SeasonAmount, type SeasonId} from '@app/features/mods/seasons/SeasonRules';
import Seasons from '@app/features/mods/seasons/Seasons';
import Mods from '@app/features/mods/state/Mods';
import rowStyles from '@app/features/theme_settings/ThemesTab.module.css';
import {Combobox, type ComboboxOption} from '@app/features/ui/components/form/FormCombobox';
import {Switch} from '@app/features/ui/components/form/FormSwitch';
import {observer} from 'mobx-react-lite';
import type React from 'react';

const SEASON_OPTIONS: ReadonlyArray<ComboboxOption<SeasonId | 'auto'>> = [
	{value: 'auto', label: 'Follow the calendar'},
	...SEASON_IDS.map((id) => ({value: id, label: SEASONS[id].label})),
];
const AMOUNT_OPTIONS: ReadonlyArray<ComboboxOption<SeasonAmount>> = [
	{value: 'little', label: 'A little'},
	{value: 'normal', label: 'Normal'},
	{value: 'lots', label: 'A lot'},
];
const CHANGE_OPTIONS: ReadonlyArray<ComboboxOption<ThemeChange>> = [
	{value: 'fade', label: 'Fade'},
	{value: 'spread', label: 'Spread out from where I click'},
	{value: 'off', label: 'Change right away'},
];

function setSeasonOn(id: SeasonId, on: boolean): void {
	const others = Mods.settings.seasonsOff.filter((other) => other !== id);
	Mods.update({seasonsOff: on ? others : [...others, id]});
}

export const ModSeasonsSection: React.FC = observer(() => {
	const {settings} = Mods;
	return (
		<SettingsSection
			id="mods-seasons"
			title="Seasons and motion"
			description="Seasonal events come and go with the calendar. They rest while you use another window, and only you see them."
			data-flx="mods.seasons.mod-seasons-section.settings-section"
		>
			<div className={rowStyles.stack} data-flx="mods.seasons.mod-seasons-section.stack">
				{Accessibility.useReducedMotion ? (
					<p className={rowStyles.note} data-flx="mods.seasons.mod-seasons-section.reduced-motion">
						Reduced motion is on, so seasons and theme effects stay hidden.
					</p>
				) : null}
				<Switch
					label="Seasonal events"
					description={`Snow at Christmas, pumpkins in October and more. ${Seasons.status}`}
					value={settings.seasonal}
					onChange={(seasonal) => Mods.update({seasonal})}
					data-flx="mods.seasons.mod-seasons-section.switch.seasonal"
				/>
				{settings.seasonal ? (
					<>
						<Combobox<SeasonId | 'auto'>
							label="Show"
							value={settings.season}
							options={SEASON_OPTIONS}
							onChange={(season) => Mods.update({season})}
							isSearchable={false}
							data-flx="mods.seasons.mod-seasons-section.combobox.season"
						/>
						<Combobox<SeasonAmount>
							label="How much"
							value={settings.seasonAmount}
							options={AMOUNT_OPTIONS}
							onChange={(seasonAmount) => Mods.update({seasonAmount})}
							isSearchable={false}
							data-flx="mods.seasons.mod-seasons-section.combobox.amount"
						/>
						{settings.season === 'auto'
							? SEASON_IDS.map((id) => (
									<Switch
										key={id}
										label={SEASONS[id].label}
										description={SEASONS[id].dates}
										value={!settings.seasonsOff.includes(id)}
										onChange={(on) => setSeasonOn(id, on)}
										data-flx="mods.seasons.mod-seasons-section.switch.season"
									/>
								))
							: null}
					</>
				) : null}
				<Combobox<ThemeChange>
					label="When the theme changes"
					value={settings.themeChange}
					options={CHANGE_OPTIONS}
					onChange={(themeChange) => Mods.update({themeChange})}
					isSearchable={false}
					data-flx="mods.seasons.mod-seasons-section.combobox.theme-change"
				/>
				<Switch
					label="Throw people's icons in calls"
					description="Pull an icon and let go to fling it around. It comes back by itself, and nobody else sees it."
					value={settings.flingAvatars}
					onChange={(flingAvatars) => Mods.update({flingAvatars})}
					data-flx="mods.seasons.mod-seasons-section.switch.fling-avatars"
				/>
			</div>
		</SettingsSection>
	);
});
