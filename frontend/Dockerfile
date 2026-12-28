# syntax=docker/dockerfile:1.7
# Interface do InkConvert (Vue), servida pelo nginx. O contexto é a raiz do projeto.

FROM node:24.24.0-trixie-slim@sha256:fc3d17e5f2086c620cceb5410af6a7b1e44e6e3079865fbd991101784c896fe6 AS deps
WORKDIR /workspace/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

FROM deps AS source
COPY assets ../assets
COPY frontend .

FROM source AS build
# O Tailwind é só uma ferramenta de build, mas parte do CSS dele vai na interface.
RUN npm run build \
 && { printf '\n## tailwindcss (MIT)\n\n'; cat node_modules/tailwindcss/LICENSE; } >> dist/licenses.txt

# Testes de ponta a ponta; a versão da imagem acompanha a do @playwright/test.
FROM mcr.microsoft.com/playwright:v1.66.0-noble@sha256:34fd38488e4367bb217f88795119f8f07eb2822ee8684d7f24d3430945319bbe AS e2e
WORKDIR /app
COPY --from=deps /workspace/frontend/node_modules node_modules
COPY frontend/package.json frontend/playwright.config.ts ./
COPY frontend/e2e e2e
USER pwuser
CMD ["npx", "playwright", "test"]

FROM nginxinc/nginx-unprivileged:stable-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03 AS runtime
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /workspace/frontend/dist /usr/share/nginx/html
COPY assets/fonts/lexend/OFL.txt /usr/share/nginx/html/licenses-lexend.txt
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=4s --start-period=10s --start-interval=1s \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/"]
