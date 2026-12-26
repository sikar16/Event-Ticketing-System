# syntax=docker/dockerfile:1
ARG NODE_IMAGE=node:22-alpine
ARG RUNTIME_IMAGE=nginx:alpine

FROM ${NODE_IMAGE} AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM ${RUNTIME_IMAGE}
COPY --from=build /src/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
