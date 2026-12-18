FROM oven/bun:1-alpine
WORKDIR /app
COPY . .
ENV PORT=80
EXPOSE 80
CMD ["bun", "server.mjs"]
