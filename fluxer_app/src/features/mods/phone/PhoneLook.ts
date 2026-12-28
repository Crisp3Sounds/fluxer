// SPDX-License-Identifier: AGPL-3.0-or-later

import {ORBITAL_RUNNER_THEME_CSS} from '@app/features/mods/builtin/OrbitalRunnerTheme';

/**
 * Sizes, spacing and backdrop for the phone layout. The colors come from Fluxer's own variables, so it follows
 * whichever theme is on. Repeating [data-flx] puts it above Fluxer's own styles, which can load later.
 */
export const PHONE_LAYOUT_CSS = `
html:root:root {
	--mobile-bottom-nav-height: calc(4rem + env(safe-area-inset-bottom, 0px) * 0.65);
	--phone-card: linear-gradient(180deg, color-mix(in srgb, var(--text-primary) 9%, transparent), color-mix(in srgb, var(--text-primary) 4%, transparent));
	--phone-line: color-mix(in srgb, var(--text-primary) 13%, transparent);
}

/* ---- Bottom bar ---- */
[data-flx="app.mobile-bottom-nav.container"][data-flx] {
	box-sizing: border-box;
	align-items: stretch;
	padding: 0 0.75rem calc(env(safe-area-inset-bottom, 0px) * 0.65);
	border-top: 1px solid var(--phone-line);
	background: linear-gradient(180deg, color-mix(in srgb, var(--text-primary) 8%, var(--background-secondary)), var(--background-primary));
}

[data-flx^="app.mobile-bottom-nav.nav-button."][data-flx] {
	position: relative;
	gap: 0.3125rem;
	-webkit-tap-highlight-color: transparent;
}

[data-flx^="app.mobile-bottom-nav.nav-button."][aria-current="page"] {
	background: linear-gradient(180deg, color-mix(in srgb, var(--brand-primary-light) 20%, transparent), transparent 80%);
	color: var(--text-primary);
}

[data-flx^="app.mobile-bottom-nav.nav-button."][aria-current="page"]::before {
	content: "";
	position: absolute;
	inset: -1px 0 auto;
	height: 2px;
	background: var(--brand-primary-light);
	box-shadow: 0 0 0.75rem var(--brand-primary-light);
}

[data-flx^="app.mobile-bottom-nav.label"][data-flx] {
	font-size: 0.6875rem;
}

[data-flx="channel.direct-message.dm-list.mobile-fab.set-new-message-sheet-open.button"][data-flx] {
	bottom: calc(var(--mobile-bottom-nav-height) + 1rem);
	border-radius: var(--radius-2xl, 1rem);
	box-shadow: 0 0.5rem 1.5rem rgb(0 0 0 / 0.4);
}

/* ---- Community list down the side ---- */
[data-flx="app.sidebar-nav.guild-list-item-presentation.guild-icon"][data-flx] {
	box-shadow: inset 0 0 0 1px var(--phone-line);
}

/* ---- Community page: big name, and a star chart in the empty space ---- */
[data-flx="app.guild-sidebar.guild-navbar"][data-flx] {
	background:
		url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='520' height='520' viewBox='0 0 520 520' fill='none' stroke='%23b4cfff' stroke-opacity='.2'%3E%3Ccircle cx='260' cy='260' r='70'/%3E%3Ccircle cx='260' cy='260' r='132' stroke-dasharray='2 9'/%3E%3Ccircle cx='260' cy='260' r='190'/%3E%3Ccircle cx='260' cy='260' r='255' stroke-dasharray='70 14'/%3E%3Cpath d='M260 0V520M0 260H520' stroke-opacity='.1'/%3E%3Cg fill='%23b4cfff' stroke='none' fill-opacity='.6'%3E%3Ccircle cx='125.6' cy='125.6' r='4'/%3E%3Ccircle cx='260' cy='128' r='3'/%3E%3Ccircle cx='210' cy='211' r='3.5'/%3E%3C/g%3E%3C/svg%3E") right -11rem bottom -9rem / 32rem no-repeat,
		radial-gradient(ellipse 90% 45% at 85% 100%, color-mix(in srgb, var(--text-link) 16%, transparent), transparent),
		linear-gradient(170deg, color-mix(in srgb, var(--text-link) 16%, var(--background-secondary)), var(--background-secondary) 45%, var(--background-primary));
}

[data-flx="app.channel-list-content.channel-list-scroller"][data-flx] {
	background: transparent;
}

[data-flx="app.guild-header.guild-name"][data-flx] {
	max-height: none;
	font-size: 1.375rem;
	font-weight: 700;
	line-height: 1.75rem;
}

/* ---- Channels: rows you can hit with a thumb ---- */
[data-flx="app.channel-item-content.category-name"][data-flx] {
	font-size: 0.875rem;
	font-weight: 600;
}

[data-flx="app.generic-channel-item.long-pressable.click"]:not(:has([data-flx="app.channel-item-content.category-name"]), [class*="channelItemSelected"]) {
	min-height: 3rem;
	margin: 0.1875rem 0.75rem;
	padding-inline: 0.75rem;
	gap: 0.75rem;
	border-radius: var(--radius-xl, 0.75rem);
	background: var(--phone-card);
	box-shadow: inset 0 0 0 1px var(--phone-line);
	color: var(--text-secondary);
}

[data-flx="app.generic-channel-item.long-pressable.click"]:not(:has([data-flx="app.channel-item-content.category-name"]), [class*="channelItemSelected"]):active {
	background: color-mix(in srgb, var(--brand-primary-light) 24%, transparent);
	box-shadow: inset 0 0 0 1px var(--brand-primary-light);
}

[data-flx="app.channel-item-content.channel-name"][data-flx] {
	font-size: 1rem;
	font-weight: 600;
}

/* ---- Messages list ---- */
[data-flx="channel.direct-message.dm-list.mobile-header-title"][data-flx] {
	font-size: 1.5rem;
	font-weight: 700;
}

[data-flx="channel.direct-message.dm-list.mobile-scroller"][data-flx] {
	background: linear-gradient(170deg, color-mix(in srgb, var(--text-link) 14%, var(--background-secondary)), var(--background-secondary) 45%, var(--background-primary));
}

/* ---- You: no bright color at the very top, because iOS copies it into the strip around the clock ---- */
[data-flx="app.you-page.banner-default"][data-flx] {
	background:
		radial-gradient(ellipse 80% 90% at 80% 100%, color-mix(in srgb, var(--text-link) 45%, transparent), transparent),
		linear-gradient(180deg, var(--background-secondary) 15%, color-mix(in srgb, var(--text-link) 34%, var(--background-secondary)));
}

[data-flx="app.you-page.section"][data-flx],
[data-flx="app.you-page.note-button.set-note-sheet-open"][data-flx] {
	border-radius: var(--radius-xl, 0.75rem);
	background: var(--phone-card);
	box-shadow: inset 0 0 0 1px var(--phone-line);
}

[data-flx="app.you-page.edit-button.edit-profile"][data-flx] {
	border-radius: var(--radius-xl, 0.75rem);
}

/* A finger leaves the hover outline of some themes behind on whatever it touched last. */
@media (hover: none) {
	html:root:root:root:root:root :hover:not(:focus-visible) {
		outline: none;
	}
}
`;

/** The look a phone gets while no theme is picked. It is a dark one, so light mode keeps Fluxer's own colors. */
export function phoneThemeCss(hasTheme: boolean, light: boolean): string {
	return hasTheme || light ? '' : ORBITAL_RUNNER_THEME_CSS;
}
