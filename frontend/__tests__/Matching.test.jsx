import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ContactsPage from '../app/contacts/page';
import DashboardPage from '../app/dashboard/page';
import MatchSuggestionList from '../components/MatchSuggestionList';

const mockAuth = { loading: false, logout: jest.fn() };
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: jest.fn() }), usePathname: () => '/contacts' }));
jest.mock('../context/AuthContext', () => ({ ...jest.requireActual('../context/AuthContext'), useAuth: () => mockAuth }));

const person = (firstName, role = 'Voyageur') => ({ id: firstName, firstName, role, bio: '', interests: ['Tech', 'Sport'] });
const STAY = { startDate: '2099-06-12', endDate: '2099-06-14' };
const AMINA = { person: person('Amina', 'Local'), score: 78, sharedInterests: ['Tech'], weekdays: ['Samedi', 'Dimanche'], contact: null };
const THOMAS = { person: person('Thomas'), score: 60, sharedInterests: ['Sport'], weekdays: null, contact: null };
const contact = (id, status, direction, name) => ({ id, status, direction, score: 70, city: 'Lyon', ...(direction === 'sent' && status !== 'accepted' ? { startDate: null, endDate: null } : STAY), person: person(name) });

const reply = (status, body) => ({ status, ok: status < 300, json: async () => body });
const respond = (...responses) => {
  global.fetch = jest.fn();
  responses.forEach((response) => global.fetch.mockResolvedValueOnce(response));
};
const lastBody = (index) => JSON.parse(global.fetch.mock.calls[index][1].body);
const card = (name) => screen.findByRole('article', { name });

beforeEach(() => {
  mockAuth.user = { name: 'Léa', email: 'l@t.com', role: 'Voyageur', interests: [], emailVerified: true, onboardingCompleted: true, local: null };
});

describe('suggestions', () => {
  it('présente chaque profil et filtre par type', async () => {
    respond(reply(200, [AMINA, THOMAS]));
    render(<MatchSuggestionList tripId="t1" />);
    const amina = within(await card('Amina'));
    expect(amina.getByText('78 % compatible')).toBeInTheDocument();
    expect(amina.getByText('Disponible : samedi, dimanche')).toBeInTheDocument();
    expect(within(await card('Thomas')).getByText('Sur place pendant votre séjour')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Habitants' }));
    expect(screen.queryByRole('article', { name: 'Thomas' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Tous' }));
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });

  it('envoie une demande puis affiche son état', async () => {
    respond(reply(200, [AMINA]), reply(201, {}), reply(200, [{ ...AMINA, contact: { status: 'pending', direction: 'sent' } }]));
    render(<MatchSuggestionList tripId="t1" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Demander un contact à Amina' }));
    expect(await screen.findByText(/Demande envoyée/)).toBeInTheDocument();
    expect(lastBody(1)).toEqual({ tripId: 't1', userId: 'Amina' });
    expect(screen.queryByRole('group')).toBeNull(); // un seul type : pas de filtre
  });

  it.each([
    [{ status: 'accepted', direction: 'sent' }, /Contact accepté/],
    [{ status: 'pending', direction: 'received' }, /Vous a envoyé une demande/],
  ])('ne propose pas de redemander : %j', async (state, label) => {
    respond(reply(200, [{ ...AMINA, contact: state }]));
    render(<MatchSuggestionList tripId="t1" />);
    expect(await screen.findByText(label)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Demander/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Signaler Amina' })).toBeInTheDocument();
  });

  it('affiche le refus de l’API ou la panne réseau', async () => {
    respond(reply(200, [AMINA]), reply(403, { message: 'Confirmez votre adresse email' }));
    render(<MatchSuggestionList tripId="t1" />);
    const button = await screen.findByRole('button', { name: /Demander/ });
    await userEvent.click(button);
    expect(await screen.findByText('Confirmez votre adresse email')).toBeInTheDocument();
    global.fetch.mockRejectedValueOnce(new Error('réseau'));
    await userEvent.click(button);
    expect(await screen.findByText(/Connexion au serveur impossible/)).toBeInTheDocument();
  });

  it('explique une liste vide', async () => {
    respond(reply(200, []));
    render(<MatchSuggestionList tripId="t1" />);
    expect(await screen.findByText(/Personne pour l’instant/)).toBeInTheDocument();
  });
});

describe('Mes contacts', () => {
  it('range les demandes et masque celles que j’ai refusées', async () => {
    respond(reply(200, [
      contact('1', 'pending', 'received', 'Ana'), { ...contact('2', 'accepted', 'sent', 'Bob'), conversation: { unread: 2, archived: false } },
      contact('3', 'pending', 'sent', 'Cléo'), contact('4', 'declined', 'sent', 'Dan'), contact('5', 'declined', 'received', 'Eva'),
    ]));
    render(<ContactsPage />);
    expect(within(await card('Ana')).getByRole('button', { name: 'Accepter' })).toBeInTheDocument();
    const bob = within(await card('Bob'));
    expect(bob.getByRole('link', { name: 'Écrire à Bob' })).toHaveAttribute('href', '/chat/2');
    expect(bob.getByText('2 nouveaux messages')).toBeInTheDocument();
    expect(within(await card('Bob')).getByText(/Lyon, du 12 juin au 14 juin 2099/)).toBeInTheDocument();
    expect(within(await card('Cléo')).getByText('En attente de réponse')).toBeInTheDocument();
    expect(within(await card('Cléo')).getByText('Lyon')).toBeInTheDocument();
    expect(within(await card('Dan')).getByText('Demande refusée')).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Eva' })).toBeNull();
  });

  it.each([['Accepter', 'accepted'], ['Refuser', 'declined']])('%s envoie la réponse et recharge', async (label, status) => {
    respond(reply(200, [contact('1', 'pending', 'received', 'Ana')]), reply(200, {}), reply(200, []));
    render(<ContactsPage />);
    await userEvent.click(await screen.findByRole('button', { name: label }));
    expect(await screen.findByText(/Aucun contact/)).toBeInTheDocument();
    expect(global.fetch.mock.calls[1][0]).toBe('/api/matchings/1');
    expect(lastBody(1)).toEqual({ status });
  });

  it('affiche les erreurs de réponse', async () => {
    respond(reply(200, [contact('1', 'pending', 'received', 'Ana')]), reply(404, { message: 'Plus en attente' }));
    render(<ContactsPage />);
    const accept = await screen.findByRole('button', { name: 'Accepter' });
    await userEvent.click(accept);
    expect(await screen.findByText('Plus en attente')).toBeInTheDocument();
    global.fetch.mockRejectedValueOnce(new Error('réseau'));
    await userEvent.click(accept);
    expect(await screen.findByText(/Connexion au serveur impossible/)).toBeInTheDocument();
  });

  it('guide un local sans demande', async () => {
    mockAuth.user = { ...mockAuth.user, role: 'Local' };
    respond(reply(200, []));
    render(<ContactsPage />);
    expect(await screen.findByText(/Vous recevrez un email/)).toBeInTheDocument();
  });
});

it('le tableau de bord signale les nouveaux messages', async () => {
  mockAuth.user = { ...mockAuth.user, role: 'Local' };
  respond(reply(200, [{ ...contact('2', 'accepted', 'sent', 'Bob'), conversation: { unread: 1, archived: false } }]));
  render(<DashboardPage />);
  expect(await screen.findByRole('heading', { name: 'Nouveaux messages' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Lire' })).toHaveAttribute('href', '/chat/2');
});

it('le tableau de bord signale les demandes reçues', async () => {
  mockAuth.user = { ...mockAuth.user, role: 'Local' };
  respond(reply(200, [contact('1', 'pending', 'received', 'Ana'), contact('2', 'pending', 'sent', 'Bob')]));
  render(<DashboardPage />);
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Une demande de contact' })).toBeInTheDocument());
});
