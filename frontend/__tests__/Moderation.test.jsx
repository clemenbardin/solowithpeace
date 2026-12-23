import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ModerationPage from '../app/admin/moderation/page';

const mockAuth = { loading: false, logout: jest.fn() };
const mockReplace = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: mockReplace }), usePathname: () => '/admin/moderation' }));
jest.mock('../context/AuthContext', () => ({ ...jest.requireActual('../context/AuthContext'), useAuth: () => mockAuth }));

const THOMAS = { id: 't', name: 'Thomas Renard', role: 'Voyageur', bio: 'Salut', banned: false, suspendedUntil: null };
const REPORT = {
  id: 'r1', reason: 'Harcèlement ou menaces', priority: true, details: 'Il insiste', decision: null, createdAt: '2026-12-20T10:00:00Z', decidedAt: null,
  author: { ...THOMAS, id: 'l', name: 'Léa Martin' }, target: THOMAS, messageCount: 2, history: { reports: 3, sanctions: 1 },
};
const reply = (status, body) => ({ status, ok: status < 300, json: async () => body });
const queue = (...reports) => reply(200, { total: reports.length, reports });
const click = (name) => userEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  global.fetch = jest.fn();
  mockReplace.mockClear();
  mockAuth.user = { name: 'Admin', email: 'a@t.com', role: 'Admin', interests: [], emailVerified: true, onboardingCompleted: false, local: null };
});

it('présente un signalement et n’ouvre les messages que sur demande', async () => {
  global.fetch.mockResolvedValueOnce(queue(REPORT)).mockResolvedValueOnce(reply(200, [
    { from: 'target', text: 'Réponds !', createdAt: '2026-12-20T09:00:00Z' }, { from: 'author', text: null, createdAt: '2026-12-20T09:01:00Z' },
  ]));
  render(<ModerationPage />);
  const card = within(await screen.findByRole('article', { name: /Thomas Renard/ }));
  expect(card.getByText('Prioritaire')).toBeInTheDocument();
  expect(card.getByText('2 autres signalements, 1 suivi d’une mesure')).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledTimes(1);
  await click('Lire les derniers messages (2)');
  expect(await screen.findByText('Réponds !')).toBeInTheDocument();
  expect(screen.getByText('Message illisible')).toBeInTheDocument();
});

it('confirme une décision puis recharge la file', async () => {
  global.fetch.mockResolvedValueOnce(queue(REPORT)).mockResolvedValueOnce(reply(409, { message: 'Déjà traité' })).mockResolvedValueOnce(reply(200, {})).mockResolvedValueOnce(queue());
  render(<ModerationPage />);
  await screen.findByRole('article');
  await click('Fermer le compte');
  const dialog = within(screen.getByRole('dialog', { name: 'Fermer le compte ?' }));
  expect(dialog.getByText(/visant Thomas Renard/)).toBeInTheDocument();
  await click('Confirmer');
  expect(await screen.findByText('Déjà traité')).toBeInTheDocument();
  await click('Confirmer');
  expect(await screen.findByText('Aucun signalement à traiter.')).toBeInTheDocument();
  const [path, { method, body }] = global.fetch.mock.calls[1];
  expect([path, method, JSON.parse(body)]).toEqual(['/api/reports/r1', 'PATCH', { decision: 'ban' }]);
});

it('affiche les signalements traités, même si les comptes ont disparu', async () => {
  const closed = { ...REPORT, decidedAt: '2026-12-21T10:00:00Z', author: null, target: null, messageCount: 0, history: { reports: 0, sanctions: 0 } };
  global.fetch.mockResolvedValueOnce(queue()).mockResolvedValueOnce(queue({ ...closed, decision: 'warning' }, { ...closed, id: 'r2' }));
  render(<ModerationPage />);
  await screen.findByText('Aucun signalement à traiter.');
  await click('Traités');
  expect(await screen.findByText(/^Avertissement, le/)).toBeInTheDocument();
  expect(screen.getByText(/^Clos : compte supprimé, le/)).toBeInTheDocument();
  expect(global.fetch.mock.calls[1][0]).toBe('/api/reports?status=closed');
  expect(screen.queryByRole('button', { name: 'Avertir' })).toBeNull();
});

it('renvoie un membre vers son accueil', async () => {
  mockAuth.user = { ...mockAuth.user, role: 'Voyageur', onboardingCompleted: true };
  render(<ModerationPage />);
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/dashboard'));
  expect(global.fetch).not.toHaveBeenCalled();
});
