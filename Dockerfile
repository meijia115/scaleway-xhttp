FROM --platform=linux/amd64 ghcr.io/xtls/xray-core:latest AS xray-src

FROM --platform=linux/amd64 alpine:3.21
RUN apk add --no-cache ca-certificates

COPY --from=xray-src /usr/local/bin/xray /usr/local/bin/xray
COPY xray.json.template /etc/xray/config.json.template
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

ENV PORT=8080 \
    XHTTP_MODE=auto \
    LOG_LEVEL=warning \
    GOMEMLIMIT=96MiB \
    GOMAXPROCS=1

EXPOSE 8080
ENTRYPOINT ["/entrypoint.sh"]
