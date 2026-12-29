#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Turns this fork's Linux tarball into one installable .flatpak file.
# Usage: make-flatpak.sh <version> <tarball> <output.flatpak>
# It has its own name and ID, so it sits next to the official Fluxer instead of replacing it. Needs root, flatpak,
# flatpak-builder, and the runtime, SDK and base app named in the manifest.
set -euo pipefail
version="${1:?version must be set}"
tarball="$(realpath "${2:?tarball must be set}")"
output="$(realpath -m "${3:?output file must be set}")"

official=app.fluxer.Fluxer
id=io.github.crisp3sounds.FluxerMods
packaging="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../fluxer_desktop/packaging/linux" && pwd)"
build="$(mktemp -d)"
trap 'rm -rf "$build"' EXIT

for kind in yml sh desktop svg; do
	sed "s/${official//./\\.}/$id/g" "$packaging/$official.$kind" >"$build/$id.$kind"
done
sed -i 's/^Name=Fluxer$/Name=Fluxer Mods/' "$build/$id.desktop"
sed -i 's/#4641D9/#0B7C72/' "$build/$id.svg"
grep -q '^Name=Fluxer Mods$' "$build/$id.desktop"

cat >"$build/$id.metainfo.xml" <<XML
<?xml version="1.0" encoding="UTF-8"?>
<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<component type="desktop-application">
    <id>$id</id>
    <launchable type="desktop-id">$id.desktop</launchable>
    <name>Fluxer Mods</name>
    <developer id="io.github.crisp3sounds">
        <name>Crisp3Sounds</name>
    </developer>
    <summary>An unofficial Fluxer with mods and shared builds</summary>
    <metadata_license>CC0-1.0</metadata_license>
    <project_license>AGPL-3.0-or-later</project_license>
    <icon type="stock">$id</icon>
    <description>
        <p>A fan-made build of Fluxer with music, themes, sounds, small games and a page for switching between builds. It is not made or supported by Fluxer.</p>
    </description>
    <url type="homepage">https://github.com/Crisp3Sounds/fluxer</url>
    <content_rating type="oars-1.1"/>
    <releases>
        <release version="$version" date="$(date -u +%F)"/>
    </releases>
</component>
XML

ln "$tarball" "$build/app.tar.gz" 2>/dev/null || cp "$tarball" "$build/app.tar.gz"
cat >>"$build/$id.yml" <<YAML
      - type: archive
        path: app.tar.gz
        sha256: $(sha256sum "$build/app.tar.gz" | cut -d' ' -f1)
        archive-type: tar-gzip
        strip-components: 1
        dest: app
YAML

(cd "$build" && flatpak-builder --repo=repo --force-clean --disable-rofiles-fuse --state-dir=.state builddir "$id.yml")
mkdir -p "$(dirname "$output")"
flatpak build-bundle --runtime-repo=https://dl.flathub.org/repo/flathub.flatpakrepo "$build/repo" "$output" "$id" stable
ls -lh "$output"
