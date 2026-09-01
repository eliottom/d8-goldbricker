# Multi-stage: build the Vite bundle, then serve it with Nginx (which also
# reverse-proxies /api and /ws to the FastAPI container).
FROM node:20-alpine AS build
WORKDIR /app

# Workspace manifests (root + shared + frontend) for install.
COPY package.json ./package.json
COPY packages/ ./packages/
COPY frontend/package.json ./frontend/package.json
RUN cd frontend && npm install

# Sources and build.
COPY frontend/ ./frontend/
RUN cd frontend && npm run build

FROM nginx:1.27-alpine AS runtime
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
