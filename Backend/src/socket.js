import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import prisma from './config/db.js';

export const initSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
  });

  /* ---------- Auth middleware ---------- */
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) return next(new Error('Authentication error: No token'));

      const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
      const user = await prisma.user.findUnique({ where: { id: decoded.id } });
      if (!user) return next(new Error('Authentication error: User not found'));

      socket.user = { id: user.id, role: user.role };
      next();
    } catch {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  /* ---------- Live streaming state ---------- */
  // streamId → { broadcasterSocketId, viewers: Set<socketId> }
  const liveRooms = new Map();

  io.on('connection', (socket) => {
    console.log(`[socket] connected: ${socket.user.id} (${socket.user.role})`);

    /* ---------- Live stream signaling ---------- */

    socket.on('live_start', ({ streamId }) => {
      liveRooms.set(streamId, {
        broadcasterSocketId: socket.id,
        viewers: new Set(),
      });
      socket.join(`live_${streamId}`);
      socket.broadcast.emit('live_started', { streamId });
      socket.emit('live_started_ack', { streamId });
    });

    socket.on('live_watch', ({ streamId }) => {
      const room = liveRooms.get(streamId);
      if (!room) {
        socket.emit('live_error', { message: 'Stream is not active' });
        return;
      }
      room.viewers.add(socket.id);
      socket.join(`live_${streamId}`);

      // Tell broadcaster a viewer joined
      io.to(room.broadcasterSocketId).emit('viewer_request', {
        viewerId: socket.id,
        streamId,
      });

      // Tell viewer who the broadcaster is
      socket.emit('live_joined', {
        streamId,
        broadcasterId: room.broadcasterSocketId,
      });
    });

    /* ---------- WebRTC signaling relay ---------- */

    socket.on('webrtc_offer', ({ viewerId, streamId, offer }) => {
      io.to(viewerId).emit('webrtc_offer', { streamId, offer });
    });

    socket.on('webrtc_answer', ({ broadcasterId, streamId, answer }) => {
      io.to(broadcasterId).emit('webrtc_answer', {
        viewerId: socket.id,
        streamId,
        answer,
      });
    });

    socket.on('webrtc_ice', ({ targetId, streamId, candidate }) => {
      io.to(targetId).emit('webrtc_ice', {
        fromId: socket.id,
        streamId,
        candidate,
      });
    });

    socket.on('live_end', ({ streamId }) => {
      const room = liveRooms.get(streamId);
      if (!room) return;
      room.viewers.forEach((vid) => {
        io.to(vid).emit('live_ended', { streamId });
      });
      liveRooms.delete(streamId);
      io.to(`live_${streamId}`).socketsLeave(`live_${streamId}`);
    });

    socket.on('live_leave', ({ streamId }) => {
      const room = liveRooms.get(streamId);
      if (!room) return;
      room.viewers.delete(socket.id);
      socket.leave(`live_${streamId}`);
    });

    /* ---------- Existing order tracking ---------- */

    socket.on('join_order_room', async ({ orderId }) => {
      try {
        const order = await prisma.order.findUnique({ where: { id: orderId } });
        if (!order) return socket.emit('error', 'Order not found');
        const isCustomer = order.customerId === socket.user.id;
        const isDriver = order.driverId === socket.user.id;
        if (!isCustomer && !isDriver && socket.user.role !== 'ADMIN') {
          return socket.emit('error', 'Not authorized');
        }
        socket.join(`order_${orderId}`);
        socket.emit('joined_room', `Tracking order ${orderId}`);
      } catch (error) {
        console.error(error);
        socket.emit('error', 'Failed to join room');
      }
    });

    socket.on('driver_location', async ({ orderId, latitude, longitude }) => {
      if (socket.user.role !== 'DRIVER') return;
      socket.to(`order_${orderId}`).emit('location_update', {
        driverId: socket.user.id, latitude, longitude, timestamp: new Date(),
      });
      try {
        await prisma.driverProfile.upsert({
          where: { userId: socket.user.id },
          update: { currentLatitude: latitude, currentLongitude: longitude },
          create: { userId: socket.user.id, currentLatitude: latitude, currentLongitude: longitude },
        });
      } catch (err) {
        console.error('Location update error:', err.message);
      }
    });

    socket.on('send_message', ({ orderId, message }) => {
      socket.to(`order_${orderId}`).emit('receive_message', {
        senderId: socket.user.id, role: socket.user.role, message, timestamp: new Date(),
      });
    });

    /* ---------- Disconnect cleanup ---------- */

    socket.on('disconnect', () => {
      console.log(`[socket] disconnected: ${socket.user.id}`);

      // Clean up any live rooms
      for (const [streamId, room] of liveRooms.entries()) {
        if (room.broadcasterSocketId === socket.id) {
          // Broadcaster disconnected — notify all viewers
          room.viewers.forEach((vid) => {
            io.to(vid).emit('live_ended', { streamId });
          });
          liveRooms.delete(streamId);
        } else {
          room.viewers.delete(socket.id);
        }
      }
    });
  });

  return io;
};