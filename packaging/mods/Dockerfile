# syntax=docker/dockerfile:1.7
# SPDX-License-Identifier: AGPL-3.0-or-later

# The official server image with this fork's web app in it. The build context is the finished fluxer_app/dist folder.
# Everything else, the server and its version label included, stays exactly as it was released.

ARG FLUXER_VERSION
FROM ghcr.io/fluxerapp/fluxer:${FLUXER_VERSION}

ARG SOURCE_URL
LABEL org.opencontainers.image.source="${SOURCE_URL}"

COPY . /opt/fluxer/current/app/static/
