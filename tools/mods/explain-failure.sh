#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Runs a command and, if it fails, puts the end of its output on the workflow run's front page.
set -uo pipefail
log="$(mktemp)"
"$@" 2>&1 | tee "$log"
status=$?
if [ "$status" -ne 0 ]; then
	tail -n 45 "$log" | tail -c 3500 | sed 's/%/%25/g; s/\r//g; s/$/%0A/' | tr -d '\n' | sed 's/^/::error::/'
	echo
fi
exit "$status"
