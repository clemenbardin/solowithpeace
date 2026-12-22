import { io } from 'socket.io-client';
import { getAccessToken, refreshSession } from './api';

// Le proxy Next.js ne relaie pas les WebSockets : la messagerie se connecte directement au backend.
const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

// Ouvre la connexion et la maintient avec un token valide. Appeler `close` en quittant la page.
export function openSocket() {
  const socket = io(SOCKET_URL, { auth: (send) => send({ token: getAccessToken() }) });
  let closed = false;
  let renewed = false;

  socket.on('connect', () => { renewed = false; });
  // Le serveur coupe à l'expiration du token (15 min) et Socket.IO ne se reconnecte alors pas seul.
  socket.on('disconnect', (reason) => {
    if (reason === 'io server disconnect' && !closed) socket.connect();
  });
  socket.on('connect_error', async (error: Error & { data?: { code?: string } }) => {
    if (error.data?.code !== 'TOKEN_INVALID' || renewed) return;
    renewed = true; // une seule tentative, pour ne pas boucler si le serveur refuse aussi le nouveau token
    if (await refreshSession() && !closed) socket.connect();
  });

  return {
    socket,
    close: () => {
      closed = true;
      socket.disconnect();
    },
  };
}
