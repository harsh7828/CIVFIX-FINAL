import { useEffect, useRef } from 'react';
import { getSocket, connectSocket } from '../services/socket';
import { useAuthStore } from '../store/authStore';

export function useSocket(event, callback) {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;
  const { user } = useAuthStore();

  useEffect(() => {
    let socket = getSocket();
    if (!socket && user) {
      socket = connectSocket();
    }
    if (!socket) return;

    const handler = (...args) => callbackRef.current(...args);
    socket.on(event, handler);

    return () => {
      socket.off(event, handler);
    };
  }, [event, user]);
}