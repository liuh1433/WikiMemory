FROM node:22-bookworm-slim AS build

ARG NPM_REGISTRY=https://registry.npmjs.org

WORKDIR /app

RUN npm install -g pnpm@10.22.0 --registry=${NPM_REGISTRY}
RUN pnpm config set registry ${NPM_REGISTRY}

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

FROM nginx:1.27-alpine AS runtime

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
