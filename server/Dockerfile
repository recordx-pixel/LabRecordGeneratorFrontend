
# Use Node.js LTS
FROM node:22-alpine

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install production dependencies
RUN npm ci --omit=dev

# Copy application source code
COPY --chown=node:node . .

# Set production environment
ENV NODE_ENV=production

# Run as non-root user
USER node

# Backend port
EXPOSE 5000

# Start Express server
CMD ["node", "src/server.js"]
