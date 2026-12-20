FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS relay-test
WORKDIR /test
COPY package*.json ./
RUN npm ci --ignore-scripts
COPY tsconfig.json ./
COPY tests/*.ts tests/race-physics.mjs tests/snout-physics.mjs tests/world.mjs tests/tower-*.test.mjs tests/
COPY worlds/ worlds/
COPY server/ server/
COPY games/ games/
COPY public/ public/
RUN npm run check && npm test

FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
WORKDIR /srv/gameportal
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts

COPY server/ server/
COPY --from=relay-test /test/games/ games/
COPY --from=relay-test /test/public/ public/
ENV GAMEPORTAL_DATA=/var/lib/gameportal
RUN mkdir -p /var/lib/gameportal && chown node:node /var/lib/gameportal
USER node
RUN node server/check.ts
ARG REVISION
RUN test "${#REVISION}" = 40 && echo "$REVISION" | grep -Eq '^[0-9a-f]{40}$' \
    || { echo "REVISION must be a full Git SHA-1" >&2; exit 1; }
ENV REVISION=$REVISION
LABEL org.opencontainers.image.revision=$REVISION no.hereme.gameportal.storage=dictionary-v1
EXPOSE 8080
CMD ["node","--no-wasm-tier-up","--no-wasm-dynamic-tiering","--max-semi-space-size=1","--import","./server/physics.mjs","server/main.ts"]
