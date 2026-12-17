FROM nginxinc/nginx-unprivileged:stable-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03

COPY deploy/web.conf /etc/nginx/conf.d/default.conf
COPY --chown=101:101 public/ /srv/gameportal/

ARG REVISION
RUN test "${#REVISION}" = 40 && echo "$REVISION" | grep -Eq '^[0-9a-f]{40}$' \
    || { echo "REVISION must be a full Git SHA-1" >&2; exit 1; }; \
    printf '{"service":"gameportal","revision":"%s"}\n' "$REVISION" > /srv/gameportal/ready
LABEL org.opencontainers.image.revision=$REVISION
