# node:24.22.0-alpine3.24
FROM node@sha256:44fce696f38ba8c987c4db89954051000bbd05ffd8d8659ba15ed4a8602e937f AS build
WORKDIR /workspace
COPY package*.json ./
RUN npm ci
COPY . .
ARG CATALOG_LEAD_IMAGE=
ARG CATALOG_LEAD_SRCSET=
RUN npm run build

# nginx:1.31.11-alpine3.24
FROM nginx@sha256:25a0ee122bb000ec1286aa01f6dd34c8e01fb1a2c730e723398c513093cdc2c8
RUN apk upgrade --no-cache
RUN mkdir -p /tmp/nginx /var/cache/nginx/client_temp /var/cache/nginx/proxy_temp \
    /var/cache/nginx/fastcgi_temp /var/cache/nginx/uwsgi_temp /var/cache/nginx/scgi_temp \
    && chown -R 101:101 /tmp/nginx /var/cache/nginx
COPY nginx-unprivileged.conf /etc/nginx/nginx.conf
COPY nginx.conf /etc/nginx/templates/default.conf.template
ARG TRUSTED_PROXY_CIDR=10.42.0.0/16
RUN envsubst '${TRUSTED_PROXY_CIDR}' < /etc/nginx/templates/default.conf.template > /etc/nginx/conf.d/default.conf
# The official Nginx entrypoint re-renders this template from the runtime
# environment, so deployments can override the trusted proxy range without
# rebuilding the image. The build-time file keeps nginx -t meaningful.
ENV TRUSTED_PROXY_CIDR=10.42.0.0/16
COPY --from=build /workspace/dist /usr/share/nginx/html
# nginx -t runs as root and leaves a root-owned PID file behind. Remove it so
# the unprivileged runtime user can create the PID file when the container starts.
RUN nginx -t && rm -f /var/cache/nginx/nginx.pid
USER 101:101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
