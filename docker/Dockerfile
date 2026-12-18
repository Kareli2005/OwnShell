FROM node:22-bookworm-slim AS node

FROM php:8.3-fpm-bookworm
RUN apt-get update \
 && apt-get install -y --no-install-recommends git unzip libzip-dev openssl python3 make g++ \
 && docker-php-ext-install pcntl zip \
 && rm -rf /var/lib/apt/lists/*
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm

ARG UID=1001
ARG GID=1001
RUN groupadd -g $GID dev && useradd -m -u $UID -g $GID dev \
 && sed -i -e 's/^user = .*/user = dev/' -e 's/^group = .*/group = dev/' /usr/local/etc/php-fpm.d/www.conf

RUN docker-php-ext-enable opcache \
 && printf '%s\n' 'opcache.enable=1' 'opcache.memory_consumption=192' \
    'opcache.max_accelerated_files=20000' 'opcache.validate_timestamps=1' \
    'opcache.revalidate_freq=0' 'realpath_cache_size=4096K' \
    'post_max_size=50M' 'memory_limit=512M' \
    > /usr/local/etc/php/conf.d/zz-dev.ini

RUN mkdir -p /app/terminal-sidecar/node_modules && chown -R dev:dev /app

WORKDIR /app
