import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../context/AuthContext.jsx';

let sharedSocket = null;

function getSocket() {
  if (!sharedSocket) {
    // In dev this goes through the Vite '/socket.io' proxy to the API server
    // (see vite.config.js). In production, set VITE_SOCKET_URL if the
    // frontend and backend are served from different origins; otherwise it
    // connects to the same origin the app was loaded from.
    const url = import.meta.env.VITE_SOCKET_URL || undefined;
    sharedSocket = io(url, {
      autoConnect: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 8000,
    });
  }
  return sharedSocket;
}

/**
 * Connects to Socket.IO and joins the appropriate room(s) for the current user.
 * Pass { admin: true } from admin views to also join the shared admin room.
 */
export function useSocket({ admin = false } = {}) {
  const { user } = useAuth();
  const socketRef = useRef(getSocket());

  useEffect(() => {
    const socket = socketRef.current;

    const joinRooms = () => {
      if (user) socket.emit('join:user', user.id);
      if (admin && user?.role === 'admin') socket.emit('join:admin');
    };

    joinRooms();
    // Re-join rooms after a reconnect (e.g. brief network drop), since
    // Socket.IO rooms don't survive a disconnect/reconnect cycle.
    socket.on('connect', joinRooms);
    return () => {
      socket.off('connect', joinRooms);
    };
  }, [user, admin]);

  return socketRef.current;
}
