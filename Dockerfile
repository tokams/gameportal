FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS relay-test
WORKDIR /test
COPY package*.json ./
RUN npm ci --ignore-scripts
COPY tsconfig.json ./
COPY tests/*.ts tests/*.unit.mjs tests/race-physics.mjs tests/snout-physics.mjs tests/world.mjs tests/tower-*.test.mjs tests/
COPY worlds/ worlds/
COPY server/ server/
COPY games/ games/
COPY public/ public/
RUN npm run check && npm test
# Emit server imports at build time. The relay need not load a TypeScript parser.
RUN ./node_modules/.bin/tsc --noEmit false --rewriteRelativeImportExtensions --rootDir . --outDir /compiled

FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
WORKDIR /srv/gameportal
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts

COPY --from=relay-test /compiled/server/ server/
COPY --from=relay-test /compiled/games/ games/
COPY server/ server/
COPY --from=relay-test /test/games/ games/
COPY --from=relay-test /test/public/ public/
ENV GAMEPORTAL_DATA=/var/lib/gameportal
RUN mkdir -p /var/lib/gameportal && chown node:node /var/lib/gameportal
USER node
RUN node server/check.js
ARG REVISION
RUN test "${#REVISION}" = 40 && echo "$REVISION" | grep -Eq '^[0-9a-f]{40}$' \
    || { echo "REVISION must be a full Git SHA-1" >&2; exit 1; }
ENV REVISION=$REVISION
LABEL org.opencontainers.image.revision=$REVISION no.hereme.gameportal.storage=dictionary-v1
EXPOSE 8080
CMD ["node","--no-wasm-tier-up","--no-wasm-dynamic-tiering","--max-semi-space-size=1","--optimize-for-size","--memory-saver-mode","--import","./server/physics.mjs","server/main.js"]
