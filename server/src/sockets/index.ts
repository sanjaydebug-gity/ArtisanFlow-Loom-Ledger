import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { corsOriginCallback } from '../config/env.js';
import { logger } from '../config/logger.js';

export function attachSockets(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: corsOriginCallback,
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    socket.on('join:cluster', (clusterId: string) => {
      void socket.join(`cluster:${clusterId}`);
    });
    logger.debug({ socketId: socket.id }, 'Socket connected');
  });

  return io;
}
