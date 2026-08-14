import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

let socket = null;

export const getSocket = () => {
  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: true,
      reconnection: true,
      transports: ['websocket', 'polling'],
    });
  }
  return socket;
};

export const joinRoom = ({ userId, role }) => {
  const s = getSocket();
  const emitJoin = () => s.emit('join', { userId, role });
  if (s.connected) {
    emitJoin();
  } else {
    s.once('connect', emitJoin);
  }
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
