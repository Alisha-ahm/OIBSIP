const { Server } = require('socket.io');

let io;

/**
 * Initializes Socket.IO on the given HTTP server.
 * Clients join a room named after their userId (for order-status pushes to that user)
 * and admins join the "admins" room (to be notified of new orders in real time).
 */
const initSocket = (httpServer, clientUrl) => {
  io = new Server(httpServer, {
    cors: {
      origin: clientUrl || '*',
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    socket.on('join', ({ userId, role }) => {
      if (userId) {
        socket.join(`user:${userId}`);
      }
      if (role === 'admin') {
        socket.join('admins');
      }
    });

    socket.on('disconnect', () => {
      // no-op — rooms are cleaned up automatically
    });
  });

  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error('Socket.IO not initialized. Call initSocket first.');
  }
  return io;
};

// Emits an order status update to the specific user who placed the order
const emitOrderStatusUpdate = (userId, order) => {
  if (!io) return;
  io.to(`user:${userId}`).emit('orderStatusUpdate', order);
};

// Notifies all connected admins that a new order has arrived
const emitNewOrderToAdmins = (order) => {
  if (!io) return;
  io.to('admins').emit('newOrder', order);
};

module.exports = { initSocket, getIO, emitOrderStatusUpdate, emitNewOrderToAdmins };
