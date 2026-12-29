// SPDX-License-Identifier: AGPL-3.0-or-later

import {SettingsSection} from '@app/features/app/components/dialogs/shared/SettingsSection';
import Channels from '@app/features/channel/state/Channels';
import Progress, {type ChatMode} from '@app/features/mods/quest/Progress';
import {openQuest, QUEST_TITLE} from '@app/features/mods/quest/QuestButton';
import {RPG_CREDITS, RPG_EVENT_IDS, RPG_EVENTS, type RpgEventId} from '@app/features/mods/quest/RpgEvents';
import SelectedChannel from '@app/features/navigation/state/SelectedChannel';
import rowStyles from '@app/features/theme_settings/ThemesTab.module.css';
import {Button} from '@app/features/ui/button/Button';
import {Combobox, type ComboboxOption} from '@app/features/ui/components/form/FormCombobox';
import {Switch} from '@app/features/ui/components/form/FormSwitch';
import {observer} from 'mobx-react-lite';
import type React from 'react';

const EVENT_OPTIONS: ReadonlyArray<ComboboxOption<'auto' | RpgEventId>> = [
	{value: 'auto', label: 'Follow the calendar'},
	...RPG_EVENT_IDS.map((id) => ({value: id, label: RPG_EVENTS[id].name})),
];

const CHAT_MODE_OPTIONS: ReadonlyArray<ComboboxOption<ChatMode>> = [
	{value: 'all', label: 'Every chat'},
	{value: 'allowed', label: 'Only chats I allow'},
	{value: 'menu', label: 'Only the RPG menu'},
];

function currentChannelHelp(isPersonalNotes: boolean, isAllowed: boolean): string {
	if (isPersonalNotes) return 'Personal notes follow the switch below.';
	return isAllowed ? 'RPG commands are allowed in this chat.' : 'RPG commands are off in this chat.';
}

function channelName(channelId: string): string {
	const channel = Channels.getChannel(channelId);
	if (!channel) return channelId;
	if (channel.isPersonalNotes()) return 'Personal notes';
	return channel.name ? `#${channel.name}` : 'Direct message';
}

export const ModLevelsSection: React.FC = observer(() => {
	const currentChannelId = SelectedChannel.currentChannelId;
	const currentChannel = currentChannelId ? Channels.getChannel(currentChannelId) : undefined;
	const isCurrentPersonalNotes = currentChannel?.isPersonalNotes() ?? false;
	const isCurrentAllowed = currentChannelId ? Progress.allowedChannels.includes(currentChannelId) : false;
	return (
		<SettingsSection
			id="mods-levels"
			title={QUEST_TITLE}
			description={`${QUEST_TITLE} is a Fluxer-wide RPG. ${RPG_CREDITS}. Hunt, fight, join teams, raise a clan, shop at seasonal events and climb to level 1000. Progress stays on this device.`}
			actions={
				<Button variant="secondary" small onClick={openQuest} data-flx="mods.quest.mod-levels-section.button.open">
					Open RPG
				</Button>
			}
			data-flx="mods.quest.mod-levels-section.settings-section"
		>
			<div className={rowStyles.stack} data-flx="mods.quest.mod-levels-section.stack">
				<Switch
					label="Levels and the RPG"
					description="Shows your level by your name and counts XP from chatting, calls, outings, fights and minigames. Turning this off keeps what you earned."
					value={Progress.isShown}
					onChange={Progress.setShown}
					data-flx="mods.quest.mod-levels-section.switch.levels"
				/>
				<Switch
					label="Level-up effects"
					description="Celebrates new levels, accolades and finished challenges on screen. There is less movement when reduced motion is on."
					value={Progress.hasEffects}
					disabled={!Progress.isShown}
					onChange={Progress.setEffects}
					data-flx="mods.quest.mod-levels-section.switch.effects"
				/>
				<div className={rowStyles.row} data-flx="mods.quest.mod-levels-section.event-row">
					<div className={rowStyles.rowText} data-flx="mods.quest.mod-levels-section.event-text">
						<span className={rowStyles.rowLabel} data-flx="mods.quest.mod-levels-section.event-label">
							{Progress.activeEvent
								? `${Progress.activeEvent.currency.icon} ${Progress.activeEvent.name} is active`
								: 'No seasonal event right now'}
						</span>
						<span className={rowStyles.rowDescription} data-flx="mods.quest.mod-levels-section.event-description">
							{Progress.activeEvent
								? `${Progress.activeEvent.dates}. ${Progress.activeEvent.currency.name}: ${Progress.eventCurrency}. ${Progress.activeEvent.shopkeeper.name} has limited-time rewards, and ${Progress.activeEvent.boss.name} waits in the tower.`
								: 'Events return with the seasons: Winterfest, Bloomtide, Sunfest and Hallowmoor.'}
						</span>
					</div>
				</div>
				<Combobox<'auto' | RpgEventId>
					label="Seasonal event"
					value={Progress.eventOverride ?? 'auto'}
					options={EVENT_OPTIONS}
					onChange={(value) => Progress.setEventOverride(value === 'auto' ? null : value)}
					isSearchable={false}
					data-flx="mods.quest.mod-levels-section.combobox.event"
				/>
				<Switch
					label="Seasonal event theme"
					description="Tints the RPG menu with the current event's holiday colors."
					value={Progress.seasonalTheme}
					onChange={Progress.setSeasonalTheme}
					data-flx="mods.quest.mod-levels-section.switch.seasonal-theme"
				/>
				<Combobox<ChatMode>
					label="Where /hunt, /tower, /rpg and the other RPG commands work"
					value={Progress.chatMode}
					options={CHAT_MODE_OPTIONS}
					onChange={(chatMode) => Progress.setChatMode(chatMode)}
					isSearchable={false}
					data-flx="mods.quest.mod-levels-section.combobox.chat-mode"
				/>
				<span className={rowStyles.rowDescription} data-flx="mods.quest.mod-levels-section.chat-note">
					The RPG bot only answers you privately. In a community, allow only the channels where the server wants it.
				</span>
				{Progress.chatMode === 'allowed' ? (
					<>
						<div className={rowStyles.row} data-flx="mods.quest.mod-levels-section.current-channel-row">
							<div className={rowStyles.rowText} data-flx="mods.quest.mod-levels-section.current-channel-text">
								<span className={rowStyles.rowLabel} data-flx="mods.quest.mod-levels-section.current-channel-label">
									{currentChannelId ? channelName(currentChannelId) : 'No chat open'}
								</span>
								<span
									className={rowStyles.rowDescription}
									data-flx="mods.quest.mod-levels-section.current-channel-help"
								>
									{currentChannelHelp(isCurrentPersonalNotes, isCurrentAllowed)}
								</span>
							</div>
							{currentChannelId && !isCurrentPersonalNotes ? (
								<Button
									variant={isCurrentAllowed ? 'secondary' : 'primary'}
									small
									onClick={() => Progress.setChannelAllowed(currentChannelId, !isCurrentAllowed)}
									data-flx="mods.quest.mod-levels-section.button.toggle-channel"
								>
									{isCurrentAllowed ? 'Disallow this chat' : 'Allow this chat'}
								</Button>
							) : null}
						</div>
						{Progress.allowedChannels.length > 0 ? (
							<div className={rowStyles.list} data-flx="mods.quest.mod-levels-section.allowed-list">
								{Progress.allowedChannels.map((channelId) => (
									<div key={channelId} className={rowStyles.row} data-flx="mods.quest.mod-levels-section.allowed-row">
										<span className={rowStyles.rowLabel} data-flx="mods.quest.mod-levels-section.allowed-name">
											{channelName(channelId)}
										</span>
										<Button
											variant="secondary"
											small
											aria-label={`Disallow RPG commands in ${channelName(channelId)}`}
											onClick={() => Progress.setChannelAllowed(channelId, false)}
											data-flx="mods.quest.mod-levels-section.button.remove-channel"
										>
											Remove
										</Button>
									</div>
								))}
							</div>
						) : null}
					</>
				) : null}
				<Switch
					label="Allow RPG commands in personal notes"
					description="Play /hunt and the rest in your own personal notes chat."
					value={Progress.allowPersonalNotes}
					disabled={!Progress.isShown || Progress.chatMode === 'menu'}
					onChange={Progress.setAllowPersonalNotes}
					data-flx="mods.quest.mod-levels-section.switch.personal-notes"
				/>
				<p className={rowStyles.note} data-flx="mods.quest.mod-levels-section.credits">
					{QUEST_TITLE} — {RPG_CREDITS}. Holiday events, shops, bosses, bounties and accolades are part of the RPG.
				</p>
				<span className={rowStyles.rowDescription} data-flx="mods.quest.mod-levels-section.shortcuts-note">
					The RPG menu has Solo, Team, Clan and Games tabs. In an allowed chat type `/start` for the overview,
					`/tutorial` for a replayable walkthrough, `/changelog` for RPG updates, or the action commands like `/hunt`,
					`/tower`, `/bounty`, `/rpg` and `/prestige`.
				</span>
			</div>
		</SettingsSection>
	);
});
