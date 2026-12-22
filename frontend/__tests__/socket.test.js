import { io } from 'socket.io-client';
import { getAccessToken, refreshSession } from '../lib/api';
import { openSocket } from '../lib/socket';

jest.mock('socket.io-client', () => ({ io: jest.fn() }));
jest.mock('../lib/api', () => ({ getAccessToken: jest.fn(), refreshSession: jest.fn() }));

const REFUSED = { data: { code: 'TOKEN_INVALID' } };
let listeners; let socket;

beforeEach(() => {
  jest.clearAllMocks();
  listeners = {};
  socket = { on: (event, listener) => { listeners[event] = listener; }, connect: jest.fn(), disconnect: jest.fn() };
  io.mockReturnValue(socket);
  refreshSession.mockResolvedValue({ token: 't2' });
});

it('envoie le token du moment à chaque connexion', () => {
  openSocket();
  const { auth } = io.mock.calls[0][1];
  const send = jest.fn();
  getAccessToken.mockReturnValueOnce('t1').mockReturnValueOnce('t2');
  auth(send);
  auth(send);
  expect(send.mock.calls).toEqual([[{ token: 't1' }], [{ token: 't2' }]]);
});

it('renouvelle la session une seule fois après un refus', async () => {
  openSocket();
  await listeners.connect_error(REFUSED);
  await listeners.connect_error(REFUSED);
  expect(refreshSession).toHaveBeenCalledTimes(1);
  expect(socket.connect).toHaveBeenCalledTimes(1);
  listeners.connect();
  await listeners.connect_error(REFUSED);
  expect(refreshSession).toHaveBeenCalledTimes(2);
});

it('laisse Socket.IO gérer les pannes réseau et abandonne si la session est finie', async () => {
  openSocket();
  await listeners.connect_error(new Error('réseau'));
  expect(refreshSession).not.toHaveBeenCalled();
  refreshSession.mockResolvedValue(null);
  await listeners.connect_error(REFUSED);
  expect(socket.connect).not.toHaveBeenCalled();
});

it('se reconnecte quand le serveur coupe, sauf après fermeture', async () => {
  const { close } = openSocket();
  listeners.disconnect('transport close');
  expect(socket.connect).not.toHaveBeenCalled();
  listeners.disconnect('io server disconnect');
  expect(socket.connect).toHaveBeenCalledTimes(1);
  close();
  listeners.disconnect('io server disconnect');
  await listeners.connect_error(REFUSED);
  expect(socket.connect).toHaveBeenCalledTimes(1);
  expect(socket.disconnect).toHaveBeenCalled();
});
