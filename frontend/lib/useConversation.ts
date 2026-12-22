'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { apiFetch, errorMessage } from './api';
import type { Contact } from './matches';
import { openSocket } from './socket';

export type Message = {
  id: string;
  senderId: string;
  text: string | null; // null si le message ne peut plus être déchiffré
  createdAt: string;
  readAt: string | null;
};

type Page = { contact: Contact; messages: Message[]; hasMore: boolean };
type Reply = { ok: true; message: Message } | { ok: false; message: string };

const OFFLINE = 'Connexion au serveur impossible. Réessayez.';
const SEND_TIMEOUT = 10_000;
const TYPING_SHOWN = 4_000;
const TYPING_INTERVAL = 2_000;

// Les identifiants MongoDB se trient par ordre de création.
function merge(current: Message[], added: Message[]) {
  const byId = new Map([...current, ...added].map((message) => [message.id, message]));
  return [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
}

// Après une longue coupure, la dernière page peut ne plus toucher les messages affichés : on repart d'elle.
function withLatest(current: Page | null, latest: Page): Page {
  const touches = current && (!latest.hasMore || latest.messages.some(({ id }) => current.messages.some((message) => message.id === id)));
  if (!touches) return latest;
  return { ...latest, messages: merge(current.messages, latest.messages), hasMore: current.hasMore };
}

export function useConversation(matchId: string, enabled: boolean) {
  const [page, setPage] = useState<Page | null>(null);
  const [error, setError] = useState('');
  const [connected, setConnected] = useState(false);
  const [typing, setTyping] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const draft = useRef({ text: '', clientId: '' });
  const lastTyping = useRef(0);

  const fetchPage = useCallback(async (before?: string): Promise<Page | null> => {
    try {
      const res = await apiFetch(`/api/matchings/${encodeURIComponent(matchId)}/messages${before ? `?before=${before}` : ''}`);
      setError(res.ok ? '' : await errorMessage(res));
      return res.ok ? await res.json() : null;
    } catch {
      setError(OFFLINE);
      return null;
    }
  }, [matchId]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let typingTimer: ReturnType<typeof setTimeout>;
    const reload = async () => {
      const latest = await fetchPage();
      if (active && latest) setPage((current) => withLatest(current, latest));
    };
    const { socket, close } = openSocket();
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      void reload(); // rattrape ce qui a été reçu pendant la coupure
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('message', ({ matchingId, message }: { matchingId: string; message: Message }) => {
      if (matchingId !== matchId) return;
      setTyping(false);
      setPage((current) => current && { ...current, messages: merge(current.messages, [message]) });
    });
    socket.on('typing', ({ matchingId }: { matchingId: string }) => {
      if (matchingId !== matchId) return;
      setTyping(true);
      clearTimeout(typingTimer);
      typingTimer = setTimeout(() => setTyping(false), TYPING_SHOWN);
    });
    socket.on('read', ({ matchingId, readAt }: { matchingId: string; readAt: string }) => {
      if (matchingId !== matchId) return;
      setPage((current) => current && {
        ...current,
        messages: current.messages.map((message) =>
          (message.senderId === current.contact.person.id || message.readAt ? message : { ...message, readAt })),
      });
    });
    void Promise.resolve().then(reload); // l'historique s'affiche même si le temps réel est indisponible

    return () => {
      active = false;
      clearTimeout(typingTimer);
      close();
      socketRef.current = null;
    };
  }, [enabled, fetchPage, matchId]);

  // Un message n'est « lu » que si la page est réellement affichée.
  const otherId = page?.contact.person.id;
  const lastUnread = page?.messages.findLast(({ senderId, readAt }) => senderId === otherId && !readAt)?.id;
  useEffect(() => {
    if (!connected || !lastUnread) return;
    const markRead = () => {
      if (document.visibilityState === 'visible') socketRef.current?.emit('read', { matchingId: matchId });
    };
    markRead();
    document.addEventListener('visibilitychange', markRead);
    return () => document.removeEventListener('visibilitychange', markRead);
  }, [connected, lastUnread, matchId]);

  // Renvoie un message d'erreur, ou null si le message est bien enregistré.
  const send = useCallback(async (text: string): Promise<string | null> => {
    const socket = socketRef.current;
    if (!socket?.connected) return OFFLINE;
    // Un nouvel essai du même texte garde son identifiant : le serveur ne l'enregistre qu'une fois.
    if (draft.current.text !== text) draft.current = { text, clientId: crypto.randomUUID() };
    try {
      const reply: Reply = await socket.timeout(SEND_TIMEOUT)
        .emitWithAck('message', { matchingId: matchId, text, clientId: draft.current.clientId });
      if (!reply.ok) return reply.message;
      draft.current = { text: '', clientId: '' };
      setPage((current) => current && { ...current, messages: merge(current.messages, [reply.message]) });
      return null;
    } catch {
      return OFFLINE;
    }
  }, [matchId]);

  const notifyTyping = useCallback(() => {
    if (Date.now() - lastTyping.current < TYPING_INTERVAL) return;
    lastTyping.current = Date.now();
    socketRef.current?.volatile.emit('typing', { matchingId: matchId });
  }, [matchId]);

  const loadOlder = useCallback(async () => {
    const older = await fetchPage(page?.messages[0]?.id);
    if (older) setPage((current) => current && { ...current, messages: merge(current.messages, older.messages), hasMore: older.hasMore });
  }, [fetchPage, page]);

  return { page, error, connected, typing, send, notifyTyping, loadOlder };
}
