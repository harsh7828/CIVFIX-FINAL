import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

let socket = null;

export function connectSocket() {
  if (socket?.connected) return socket;

  const token = localStorage.getItem('civiq_token');

  socket = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 5,
    reconnectionDelay: 2000,
  });

  socket.on('connect', () => {
    // connected
  });

  socket.on('connect_error', () => {
    // connection error handled silently
  });

  return socket;
}

export function getSocket() {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function joinComplaintRoom(complaintId) {
  if (socket) socket.emit('join:complaint', complaintId);
}

export function leaveComplaintRoom(complaintId) {
  if (socket) socket.emit('leave:complaint', complaintId);
}

export function joinDepartmentRoom(departmentId) {
  if (socket) socket.emit('join:department', departmentId);
}
