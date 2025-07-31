#!/bin/bash
# Start Redis server for Replit

# Create Redis directory
mkdir -p /tmp/redis

# Kill any existing Redis processes
pkill redis-server 2>/dev/null || true

# Wait a moment
sleep 1

# Start Redis server
echo "Starting Redis server..."
redis-server --port 6379 --bind 127.0.0.1 --dir /tmp/redis --daemonize yes --logfile /tmp/redis/redis.log

# Wait for it to start
sleep 2

# Test connection
if redis-cli ping > /dev/null 2>&1; then
    echo "Redis started successfully!"
    exit 0
else
    echo "Redis failed to start"
    cat /tmp/redis/redis.log 2>/dev/null || echo "No log file"
    exit 1
fi