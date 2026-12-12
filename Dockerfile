# Multi-stage build for VMS
# Stage 1: Build frontend
FROM node:20-alpine AS frontend-builder

WORKDIR /app/client

# Copy package files
COPY client/package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy source files
COPY client/ ./

# Build frontend
RUN npm run build

# Stage 2: Build backend
FROM node:20-alpine AS backend-builder

WORKDIR /app/server

# Copy package files
COPY server/package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy backend source files
COPY server/ ./

# Stage 3: Production image
FROM node:20-alpine

WORKDIR /app

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nextjs -u 1001

# Copy package files for backend
COPY server/package*.json ./

# Install only production dependencies
RUN npm ci --only=production

# Copy built frontend from stage 1
COPY --from=frontend-builder /app/client/dist ./client/dist

# Copy backend source from stage 2
COPY --from=backend-builder /app/server ./server

# Create necessary directories
RUN mkdir -p /app/logs && chown -R nextjs:nodejs /app

# Switch to non-root user
USER nextjs

# Expose port
EXPOSE 5000

# Environment variables (can be overridden at runtime)
ENV NODE_ENV=production
ENV PORT=5000

# Start server
CMD ["node", "server/index.js"]