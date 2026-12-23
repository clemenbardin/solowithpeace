import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FeatureFlagsPage from '../app/admin/feature-flags/page';
import ReportsPage from '../app/signalements/page';
import HelpPage from '../app/aide/page';
import { existsSync } from 'fs';
import { join } from 'path';
import { cityPhoto } from '../lib/photos';
import { CITIES } from '../lib/cities';
import { countdown } from '../lib/trips';

const mockReplace = jest.fn();
const mockAuth = { user: null, loading: false, logout: jest.fn() };
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: mockReplace }), usePathname: () => '/signalements' }));
jest.mock('../context/AuthContext', () => ({ ...jest.requireActual('../context/AuthContext'), useAuth: () => mockAuth }));

const reply = (status, body) => ({ ok: status < 400, status, json: async () => body });
const respond = (...replies) => replies.reduce((mock, item) => mock.mockResolvedValueOnce(item), global.fetch = jest.fn());
const member = (role) => ({ name: 'Léa', email: 'l@t.com', role, interests: [], emailVerified: true, onboardingCompleted: true, local: null });

beforeEach(() => { mockReplace.mockReset(); mockAuth.user = member('Voyageur'); });

it('liste mes signalements et leur état', async () => {
  respond(reply(200, [
    { id: '1', reason: 'Autre', details: 'Il insiste', createdAt: '2026-06-12T10:00:00Z', examined: false, firstName: 'Thomas' },
    { id: '2', reason: 'Faux profil ou arnaque', details: '', createdAt: '2026-05-02T10:00:00Z', examined: true, firstName: null },
  ]));
  render(<ReportsPage />);
  expect(await screen.findByRole('heading', { name: 'Thomas, autre' })).toBeInTheDocument();
  expect(screen.getByText('En attente d’examen')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Compte supprimé, faux profil ou arnaque' })).toBeInTheDocument();
  expect(screen.getByText('Examiné')).toBeInTheDocument();
});

it('explique où signaler quand la liste est vide', async () => {
  respond(reply(200, []));
  render(<ReportsPage />);
  expect(await screen.findByText(/Vous n’avez signalé personne/)).toBeInTheDocument();
});

it('laisse un admin changer une fonctionnalité, et montre un échec', async () => {
  mockAuth.user = member('Admin');
  respond(reply(200, [{ key: 'chat', name: 'Messagerie', description: 'Discuter', enabled: true }]), reply(200, {}), reply(500, { message: 'Erreur serveur' }));
  render(<FeatureFlagsPage />);
  const toggle = await screen.findByRole('switch', { name: 'Messagerie' });
  await userEvent.click(toggle);
  expect(toggle).not.toBeChecked();
  expect(JSON.parse(global.fetch.mock.calls[1][1].body)).toEqual({ enabled: false });
  await userEvent.click(toggle);
  expect(await screen.findByRole('alert')).toHaveTextContent('Erreur serveur');
  expect(toggle).not.toBeChecked();
});

it('renvoie un membre hors de l’administration', () => {
  global.fetch = jest.fn();
  render(<FeatureFlagsPage />);
  expect(mockReplace).toHaveBeenCalledWith('/dashboard');
  expect(global.fetch).not.toHaveBeenCalled();
});

it('couvre les six sujets d’aide demandés', () => {
  render(<HelpPage />);
  expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(6);
  expect(screen.getAllByRole('img')).toHaveLength(6);
});

it('calcule le temps restant', () => {
  expect(countdown({ startDate: '2026-06-12' }, '2026-06-01')).toBe('Dans 11 jours');
  expect(countdown({ startDate: '2026-06-12' }, '2026-06-11')).toBe('Demain');
  expect(countdown({ startDate: '2026-06-12' }, '2026-06-13')).toBe('En ce moment');
});

it('trouve la photo de chaque ville, avec une photo générale par défaut', () => {
  expect(cityPhoto('Athènes')).toBe('/photos/athenes.webp');
  expect(cityPhoto('New York')).toBe('/photos/new-york.webp');
  expect(cityPhoto('Trifouillis')).toBe('/photos/carte.webp');
  CITIES.forEach((city) => expect(existsSync(join(__dirname, '../public', cityPhoto(city)))).toBe(true));
});
