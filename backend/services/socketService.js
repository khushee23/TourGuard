// Thin wrapper around the Socket.IO server instance so controllers/services
// can emit events without importing server.js directly (avoids circular imports).

let io = null;

function init(serverIo) {
  io = serverIo;

  io.on('connection', (socket) => {
    // Clients join rooms based on identity after authenticating on the client side.
    // room "admins"      -> admin dashboard clients
    // room "user:<id>"   -> a specific user's own devices
    socket.on('join:admin', () => {
      socket.join('admins');
    });

    socket.on('join:user', (userId) => {
      if (userId) socket.join(`user:${userId}`);
    });

    socket.on('disconnect', () => {
      // no-op, connections are stateless here
    });
  });

  console.log('[socket] Socket.IO initialized');
}

function emitToAdmins(event, payload) {
  if (!io) return;
  io.to('admins').emit(event, payload);
}

function emitToUser(userId, event, payload) {
  if (!io) return;
  io.to(`user:${userId}`).emit(event, payload);
}

module.exports = { init, emitToAdmins, emitToUser };
