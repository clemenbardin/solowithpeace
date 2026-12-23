import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ChatPage from '../app/chat/[matchId]/page';
import { openSocket } from '../lib/socket';

const mockReplace = jest.fn();
const mockAuth = { loading: false, logout: jest.fn() };
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: mockReplace }), usePathname: () => '/chat/m1', useParams: () => ({ matchId: 'm1' }) }));
jest.mock('../context/AuthContext', () => ({ ...jest.requireActual('../context/AuthContext'), useAuth: () => mockAuth }));
jest.mock('../lib/socket', () => ({ openSocket: jest.fn() }));

const AMINA = { id: 'amina', firstName: 'Amina', role: 'Local', bio: '', interests: ['Tech'] };
const CONTACT = { id: 'm1', status: 'accepted', city: 'Lyon', startDate: '2099-06-12', endDate: '2099-06-14', person: AMINA, conversation: { unread: 0, archived: false } };
const message = (id, senderId, text, readAt = null) => ({ id, senderId, text, readAt, createdAt: '2099-06-01T10:00:00Z' });
const page = (messages, extra) => ({ ok: true, status: 200, json: async () => ({ contact: CONTACT, messages, hasMore: false, ...extra }) });

let socket; let listeners; let close;
const receive = (event, payload) => act(async () => listeners[event](payload));
const field = () => screen.findByLabelText('Votre message');

beforeEach(() => {
  mockAuth.user = { name: 'Léa', email: 'l@t.com', role: 'Voyageur', interests: [], emailVerified: true, onboardingCompleted: true, local: null };
  listeners = {};
  close = jest.fn();
  socket = { connected: true, on: (event, listener) => { listeners[event] = listener; }, emit: jest.fn(), emitWithAck: jest.fn(), volatile: { emit: jest.fn() } };
  socket.timeout = () => socket;
  openSocket.mockReturnValue({ socket, close });
  Element.prototype.scrollIntoView = jest.fn();
  Object.defineProperty(global.crypto, 'randomUUID', { value: jest.fn(() => `uuid-${Math.random()}`), configurable: true });
  global.fetch = jest.fn().mockResolvedValue(page([message('1', 'amina', 'Bonjour'), message('2', 'me', 'Salut', '2099-06-01T11:00:00Z')]));
});

it('affiche l’historique, reçoit en direct et marque comme lu', async () => {
  const { unmount } = render(<ChatPage />);
  expect(await screen.findByRole('heading', { name: 'Amina' })).toBeInTheDocument();
  expect(screen.getByText('Lyon, du 12 juin au 14 juin 2099')).toBeInTheDocument();
  expect(screen.getByText(/· Lu/)).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Connexion à la messagerie…');

  await receive('connect');
  expect(socket.emit).toHaveBeenCalledWith('read', { matchingId: 'm1' });
  await receive('typing', { matchingId: 'autre' });
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
  await receive('typing', { matchingId: 'm1' });
  expect(screen.getByRole('status')).toHaveTextContent('Amina écrit…');

  await receive('message', { matchingId: 'autre', message: message('9', 'x', 'Pas ici') });
  await receive('message', { matchingId: 'm1', message: message('3', 'amina', 'On se voit ?') });
  expect(screen.getByText('On se voit ?')).toBeInTheDocument();
  expect(screen.queryByText('Pas ici')).toBeNull();
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
  await receive('disconnect');
  expect(screen.getByRole('status')).toHaveTextContent('Connexion');
  unmount();
  expect(close).toHaveBeenCalled();
});

it('n’indique pas « lu » tant que la page est masquée', async () => {
  const visibility = jest.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  render(<ChatPage />);
  await screen.findByText('Bonjour');
  await receive('connect');
  expect(socket.emit).not.toHaveBeenCalled();
  visibility.mockReturnValue('visible');
  fireEvent(document, new Event('visibilitychange'));
  expect(socket.emit).toHaveBeenCalledWith('read', { matchingId: 'm1' });
  visibility.mockRestore();
});

it('envoie avec Entrée, puis affiche la lecture', async () => {
  socket.emitWithAck.mockResolvedValue({ ok: true, message: message('3', 'me', 'Un café ?') });
  render(<ChatPage />);
  await userEvent.type(await field(), 'Un café ?{Enter}');
  expect(await screen.findByText('Un café ?', { selector: 'p' })).toBeInTheDocument();
  expect(await field()).toHaveValue('');
  expect(socket.emitWithAck).toHaveBeenCalledWith('message', { matchingId: 'm1', text: 'Un café ?', clientId: expect.any(String) });
  expect(socket.volatile.emit).toHaveBeenCalledTimes(1); // une seule notification de saisie toutes les 2 s
  await receive('read', { matchingId: 'm1', readAt: '2099-06-01T12:00:00Z' });
  expect(screen.getAllByText(/· Lu/)).toHaveLength(1);
});

it('garde le texte et le même identifiant après un échec', async () => {
  socket.emitWithAck
    .mockRejectedValueOnce(new Error('timeout'))
    .mockResolvedValueOnce({ ok: false, message: 'Patientez une minute.' })
    .mockResolvedValueOnce({ ok: true, message: message('3', 'me', 'Coucou') });
  render(<ChatPage />);
  await userEvent.type(await field(), 'Coucou');
  const button = screen.getByRole('button', { name: 'Envoyer' });
  await userEvent.click(button);
  expect(await screen.findByText(/Connexion au serveur impossible/)).toBeInTheDocument();
  expect(await field()).toHaveValue('Coucou');
  await userEvent.click(button);
  expect(await screen.findByText('Patientez une minute.')).toBeInTheDocument();
  await userEvent.click(button);
  await waitFor(async () => expect(await field()).toHaveValue(''));
  expect(new Set(socket.emitWithAck.mock.calls.map(([, { clientId }]) => clientId)).size).toBe(1);
});

it('prévient si la messagerie est déconnectée', async () => {
  socket.connected = false;
  render(<ChatPage />);
  await userEvent.type(await field(), 'a{Shift>}{Enter}{/Shift}b{Enter}');
  expect(await screen.findByText(/Connexion au serveur impossible/)).toBeInTheDocument();
  expect(await field()).toHaveValue('a\nb');
  expect(socket.emitWithAck).not.toHaveBeenCalled();
});

it('charge les messages précédents, puis rattrape une coupure', async () => {
  global.fetch.mockResolvedValueOnce(page([message('5', 'amina', 'Cinq')], { hasMore: true }));
  render(<ChatPage />);
  await screen.findByText('Cinq');
  global.fetch.mockResolvedValueOnce(page([message('4', 'me', 'Quatre')]));
  await userEvent.click(screen.getByRole('button', { name: 'Messages précédents' }));
  expect(await screen.findByText('Quatre')).toBeInTheDocument();
  expect(global.fetch.mock.calls[1][0]).toBe('/api/matchings/m1/messages?before=5');
  expect(screen.queryByRole('button', { name: 'Messages précédents' })).toBeNull();

  global.fetch.mockResolvedValueOnce(page([message('5', 'amina', 'Cinq'), message('6', 'amina', 'Six')], { hasMore: true }));
  await receive('connect');
  expect(await screen.findByText('Six')).toBeInTheDocument();
  expect(screen.getByText('Quatre')).toBeInTheDocument();
  // Trop de messages manqués : on repart de la dernière page plutôt que d'afficher un trou.
  global.fetch.mockResolvedValueOnce(page([message('99', 'amina', 'Bien plus tard')], { hasMore: true }));
  await receive('connect');
  expect(await screen.findByText('Bien plus tard')).toBeInTheDocument();
  expect(screen.queryByText('Six')).toBeNull();
});

it('passe en lecture seule après le séjour et signale un message illisible', async () => {
  global.fetch.mockResolvedValue(page([message('1', 'amina', null)], { contact: { ...CONTACT, conversation: { unread: 0, archived: true } } }));
  render(<ChatPage />);
  expect(await screen.findByText(/lecture seule/)).toBeInTheDocument();
  expect(screen.getByText('Ce message ne peut plus être lu.')).toBeInTheDocument();
  expect(screen.queryByLabelText('Votre message')).toBeNull();
});

it('guide le premier message', async () => {
  global.fetch.mockResolvedValue(page([]));
  render(<ChatPage />);
  expect(await screen.findByText(/préférez un lieu public/)).toBeInTheDocument();
});

it.each([
  [() => Promise.resolve({ ok: false, status: 404, json: async () => ({ message: 'Cette conversation n’existe pas ou plus' }) }), /n’existe pas/],
  [() => Promise.reject(new Error('réseau')), /Connexion au serveur impossible/],
])('explique une conversation indisponible', async (response, expected) => {
  global.fetch.mockImplementation(response);
  render(<ChatPage />);
  expect(await screen.findByText(expected)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Conversation indisponible' })).toBeInTheDocument();
});

it('quitte la conversation après un blocage', async () => {
  render(<ChatPage />);
  await userEvent.click(await screen.findByRole('button', { name: 'Bloquer Amina' }));
  global.fetch.mockResolvedValueOnce({ ok: true, status: 204 });
  await userEvent.click(screen.getByRole('button', { name: 'Bloquer' }));
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/contacts'));
  expect(global.fetch).toHaveBeenLastCalledWith('/api/blocks/amina', expect.objectContaining({ method: 'POST' }));
});
