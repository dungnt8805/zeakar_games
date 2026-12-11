# lamian.dev as a self-contained Node server (next.config.ts output: "standalone"). The build needs no database;
# DATABASE_URL and the other variables in README.md are given at run time.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG GOOGLE_SITE_VERIFICATION
# WIKIS=on shows the Wikis menu on the prerendered site pages; the server needs WIKIS=on at run time as well.
ARG WIKIS
ENV NEXT_TELEMETRY_DISABLED=1 GOOGLE_SITE_VERIFICATION=$GOOGLE_SITE_VERIFICATION WIKIS=$WIKIS
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
