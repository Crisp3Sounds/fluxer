// SPDX-License-Identifier: AGPL-3.0-or-later

// Packages this fork's Mac app. It gets its own name and ID so it sits next to the official Fluxer, and it's signed
// without an Apple developer account, which leaves out the entitlements only Fluxer's own account may use.
const base = require('./electron-builder.config.cjs');

const {CFBundleIconName: _officialIcon, ...extendInfo} = base.mac.extendInfo;

module.exports = {
	...base,
	appId: 'io.github.crisp3sounds.fluxermods',
	productName: 'Fluxer Mods',
	artifactName: ['fluxer-mods-mac', '${ext}'].join('.'),
	extraResources: base.extraResources.filter((resource) => resource.to !== 'Assets.car'),
	mac: {
		...base.mac,
		icon: 'build_resources/icons-mods/mac.png',
		notarize: false,
		sign: {
			identity: '-',
			hardenedRuntime: false,
			entitlements: 'build_resources/entitlements.mac.development.plist',
			entitlementsInherit: 'build_resources/entitlements.mac.inherit.plist',
		},
		target: base.mac.target.filter(({target}) => target === 'dmg'),
		extendInfo,
	},
};
