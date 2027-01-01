# Build from the repository root. The simulation shares geometry with the client.
FROM node:24-bookworm-slim
ENV NODE_ENV=production PORT=8080
WORKDIR /app/game-server
COPY --chmod=644 game-server/package.json game-server/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY --chmod=644 game-server/*.js ./
COPY --chmod=644 public/assets/caleb-life/tour-map.js public/assets/caleb-life/world.js public/assets/caleb-life/routes.js /app/public/assets/caleb-life/
COPY --chmod=644 package.json /app/package.json
RUN chmod 755 /app/public /app/public/assets /app/public/assets/caleb-life
USER node
EXPOSE 8080
CMD ["node", "server.js"]
