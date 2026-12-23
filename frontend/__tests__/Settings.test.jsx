import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SettingsPage from '../app/parametres/page';

const mockAuth = { loading: false, logout: jest.fn(), updateProfile: jest.fn() };
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: jest.fn() }), usePathname: () => '/parametres' }));
jest.mock('../context/AuthContext', () => ({ ...jest.requireActual('../context/AuthContext'), useAuth: () => mockAuth }));

const reply = (status, body) => ({ status, ok: status < 300, json: async () => body });
const click = (name) => userEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  global.fetch = jest.fn();
  mockAuth.user = { name: 'Léa Martin', email: 'l@t.com', role: 'Voyageur', interests: [], hasPassword: true, emailVerified: true, onboardingCompleted: true, local: null };
});

it('modifie le nom', async () => {
  mockAuth.updateProfile.mockResolvedValueOnce({ success: false, error: 'Nom requis' }).mockResolvedValueOnce({ success: true });
  render(<SettingsPage />);
  await userEvent.type(screen.getByLabelText('Nom'), ' Roux');
  await click('Enregistrer');
  expect(await screen.findByRole('alert')).toHaveTextContent('Nom requis');
  await click('Enregistrer');
  expect(mockAuth.updateProfile).toHaveBeenLastCalledWith({ name: 'Léa Martin Roux' });
  expect(await screen.findByText('Nom enregistré')).toBeInTheDocument();
});

it('télécharge les données ou explique l’échec', async () => {
  URL.createObjectURL = jest.fn(() => 'blob:x');
  URL.revokeObjectURL = jest.fn();
  const save = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  global.fetch.mockResolvedValueOnce(reply(429, { message: 'Trop de requêtes' })).mockRejectedValueOnce(new Error('réseau')).mockResolvedValueOnce(reply(200, { profile: {} }));
  render(<SettingsPage />);
  await click('Télécharger mes données');
  expect(await screen.findByText('Trop de requêtes')).toBeInTheDocument();
  await click('Télécharger mes données');
  expect(await screen.findByText(/Connexion au serveur impossible/)).toBeInTheDocument();
  await click('Télécharger mes données');
  expect(save).toHaveBeenCalledTimes(1);
  save.mockRestore();
});

it('supprime le compte après confirmation du mot de passe', async () => {
  global.fetch.mockResolvedValueOnce(reply(403, { message: 'Mot de passe incorrect' })).mockResolvedValueOnce(reply(204));
  render(<SettingsPage />);
  await click('Supprimer mon compte');
  await click('Annuler');
  expect(screen.queryByRole('dialog')).toBeNull();
  await click('Supprimer mon compte');
  await userEvent.type(screen.getByLabelText('Votre mot de passe'), 'secret');
  await click('Supprimer définitivement');
  expect(await screen.findByText('Mot de passe incorrect')).toBeInTheDocument();
  await click('Supprimer définitivement');
  expect(await screen.findByRole('heading', { name: 'Votre compte est supprimé' })).toBeInTheDocument();
  const [path, { method, body }] = global.fetch.mock.calls[1];
  expect([path, method, JSON.parse(body)]).toEqual(['/api/users/me', 'DELETE', { password: 'secret' }]);
});

it('ne demande pas de mot de passe à un compte Google, et ne propose pas la suppression à un admin', async () => {
  mockAuth.user = { ...mockAuth.user, hasPassword: false, role: 'Local' };
  const { unmount } = render(<SettingsPage />);
  await click('Supprimer mon compte');
  expect(screen.queryByLabelText('Votre mot de passe')).toBeNull();
  expect(screen.getByRole('link', { name: 'masquez votre profil' })).toBeInTheDocument();
  unmount();
  mockAuth.user = { ...mockAuth.user, role: 'Admin' };
  render(<SettingsPage />);
  expect(screen.queryByRole('button', { name: 'Supprimer mon compte' })).toBeNull();
});
