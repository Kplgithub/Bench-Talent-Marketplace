'use client';

import { io, type Socket } from 'socket.io-client';

let socket: Socket | null = null;

/** One live connection per tab, shared by the chat and the notification bell. */
export function getSocket() {
  if (!socket) {
    const url = process.env.NEXT_PUBLIC_SOCKET_URL || (process.env.NEXT_PUBLIC_API_URL && process.env.NEXT_PUBLIC_API_URL.startsWith('http') ? process.env.NEXT_PUBLIC_API_URL : undefined);
    socket = io(url, { withCredentials: true, path: '/socket.io', transports: ['websocket', 'polling'] });
  }
  return socket;
}
