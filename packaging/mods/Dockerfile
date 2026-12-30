# syntax=docker/dockerfile:1.7
# SPDX-License-Identifier: AGPL-3.0-or-later

# The official server image with this fork's web app and API in it. The build context holds app/static/ from
# fluxer_app/dist and api/dist/ from fluxer_api/dist. The rest of the image and its version label stay as released.

ARG FLUXER_VERSION
FROM ghcr.io/fluxerapp/fluxer:${FLUXER_VERSION}

ARG SOURCE_URL
LABEL org.opencontainers.image.source="${SOURCE_URL}"

USER root
RUN rm -rf /opt/fluxer/current/api/dist
COPY --chown=65532:65532 app/static/ /opt/fluxer/current/app/static/
COPY --chown=65532:65532 api/dist/ /opt/fluxer/current/api/dist/
USER 65532:65532
