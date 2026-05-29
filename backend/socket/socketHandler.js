const jwt = require('jsonwebtoken');
const User = require('../models/User');

function setupSocket(io) {
  // Authenticate socket connections via JWT token
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;

      if (!token) {
        // Allow unauthenticated connections for public rooms only
        socket.userId = null;
        socket.userRole = null;
        return next();
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('_id role name');

      if (!user) {
        return next(new Error('User not found'));
      }

      socket.userId = user._id.toString();
      socket.userRole = user.role;
      next();
    } catch (error) {
      // Allow connection but mark as unauthenticated
      socket.userId = null;
      socket.userRole = null;
      next();
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.userId;
    const role = socket.userRole;

    // Only join private rooms if authenticated
    if (userId) {
      socket.join(`user:${userId}`);
    }

    if (role === 'admin' || role === 'department_officer') {
      socket.join('admin-room');
    }

    socket.join('public');

    socket.on('join:complaint', (complaintId) => {
      // Only allow authenticated users to join complaint rooms
      if (socket.userId) {
        socket.join(`complaint:${complaintId}`);
      }
    });

    socket.on('leave:complaint', (complaintId) => {
      socket.leave(`complaint:${complaintId}`);
    });

    // complaint:upvote is emitted directly from the controller via io.emit().
    // No client-side relay needed — the controller is the single source of truth.
    socket.on('join:department', (departmentId) => {
      if (socket.userId) {
        socket.join(`department:${departmentId}`);
      }
    });

    socket.on('disconnect', () => {
      // cleanup handled automatically by socket.io
    });
  });
}

module.exports = { setupSocket };
