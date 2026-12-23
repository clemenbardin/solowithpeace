import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DashboardPage from '../app/dashboard/page';
import TripsPage from '../app/voyages/page';
import TripPage from '../app/voyages/[id]/page';
import { formatStay, localToday } from '../lib/trips';

const mockRouter = { push: jest.fn(), replace: jest.fn() };
const mockAuth = { loading: false, logout: jest.fn(), updateProfile: jest.fn() };

jest.mock('next/navigation', () => ({ useRouter: () => mockRouter, useParams: () => ({ id: 't1' }), usePathname: () => '/voyages' }));
jest.mock('../context/AuthContext', () => ({ ...jest.requireActual('../context/AuthContext'), useAuth: () => mockAuth }));

const USER = { name: 'Léa Martin', email: 'lea@test.com', role: 'Voyageur', interests: ['Tech'], emailVerified: true, onboardingCompleted: true, local: null };
const UPCOMING = { id: 't1', destination: 'Barcelone', startDate: '2099-06-12', endDate: '2099-06-15', status: 'upcoming' };
const ONGOING = { id: 't2', destination: 'Lyon', startDate: '2020-01-01', endDate: '2099-01-02', status: 'ongoing' };
const PAST = { id: 't3', destination: 'Porto', startDate: '2020-01-01', endDate: '2020-01-01', status: 'completed' };

const reply = (status, body) => ({ status, ok: status < 300, json: async () => body });
const respond = (...responses) => {
  global.fetch = jest.fn();
  responses.forEach((response) => global.fetch.mockResolvedValueOnce(response));
};
const request = (index) => {
  const [path, init] = global.fetch.mock.calls[index];
  return [init.method, path, init.body && JSON.parse(init.body)];
};
const setDate = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  jest.clearAllMocks();
  mockAuth.user = USER;
  mockAuth.updateProfile.mockImplementation(async ({ local }) => ({ success: true, user: { ...USER, local } }));
});

describe('Mes voyages', () => {
  it('sépare les voyages actifs, modifiables, des voyages terminés', async () => {
    respond(reply(200, [PAST, ONGOING, UPCOMING]));
    render(<TripsPage />);
    const active = await screen.findByRole('region', { name: 'Voyages à venir' });
    expect(within(active).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/voyages/t2', '/voyages/t1']);
    expect(within(active).getByText('En cours')).toBeInTheDocument();
    expect(screen.getByText('Porto').closest('a')).toBeNull();
  });

  it('ajoute un voyage puis ouvre ses suggestions', async () => {
    respond(reply(200, []), reply(201, UPCOMING));
    render(<TripsPage />);
    await screen.findByText(/Aucun voyage à venir/);
    await userEvent.type(screen.getByLabelText('Ville'), 'Barcelone');
    setDate('Arrivée', '2099-06-12');
    setDate('Départ', '2099-06-15');
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter ce voyage' }));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/voyages/t1'));
    expect(request(1)).toEqual(['POST', '/api/trips', { destination: 'Barcelone', startDate: '2099-06-12', endDate: '2099-06-15' }]);
  });

  it('garde la saisie et affiche l’erreur de l’API', async () => {
    respond(reply(200, []), reply(409, { message: 'Déjà un voyage à ces dates' }));
    render(<TripsPage />);
    await screen.findByText(/Aucun voyage/);
    await userEvent.type(screen.getByLabelText('Ville'), 'Lyon');
    setDate('Arrivée', '2099-06-12');
    setDate('Départ', '2099-06-15');
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter ce voyage' }));
    expect(await screen.findByText('Déjà un voyage à ces dates')).toBeInTheDocument();
    expect(screen.getByLabelText('Ville')).toHaveValue('Lyon');
  });

  it.each([
    [() => respond(reply(500, { message: 'Erreur serveur' })), 'Erreur serveur'],
    [() => { global.fetch = jest.fn().mockRejectedValue(new TypeError('Failed to fetch')); }, 'Connexion au serveur impossible.'],
  ])('signale un échec de chargement', async (prepare, message) => {
    prepare();
    render(<TripsPage />);
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it('un administrateur n’a pas de voyage', () => {
    respond();
    mockAuth.user = { ...USER, role: 'Admin' };
    render(<TripsPage />);
    expect(screen.getByText(/administrateur ne déclare pas/)).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

describe('Disponibilités d’un local', () => {
  beforeEach(() => { mockAuth.user = { ...USER, role: 'Local' }; });

  it('exige un jour puis enregistre ville, jours et visibilité', async () => {
    render(<TripsPage />);
    await userEvent.type(screen.getByLabelText('Votre ville'), 'Barcelone');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(screen.getByRole('alert')).toHaveTextContent('au moins un jour');

    await userEvent.click(screen.getByLabelText('Dimanche'));
    await userEvent.click(screen.getByLabelText('Lundi'));
    await userEvent.click(screen.getByRole('checkbox', { name: /Me proposer/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(mockAuth.updateProfile).toHaveBeenCalledWith({ local: { city: 'Barcelone', weekdays: ['Lundi', 'Dimanche'], paused: true } });
    expect(await screen.findByText(/sont enregistrées/)).toBeInTheDocument();
  });

  it('affiche l’erreur de l’API', async () => {
    mockAuth.user = { ...USER, role: 'Local', local: { city: 'Lyon', weekdays: ['Lundi'], paused: false } };
    mockAuth.updateProfile.mockResolvedValue({ success: false, error: 'Indiquez une ville' });
    render(<TripsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Indiquez une ville')).toBeInTheDocument();
  });
});

describe('Page d’un voyage', () => {
  it('modifie le voyage', async () => {
    respond(reply(200, UPCOMING), reply(200, []), reply(200, UPCOMING));
    render(<TripPage />);
    await screen.findByText('Du 12 juin au 15 juin 2099');
    setDate('Départ', '2099-06-20');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(request(2)).toEqual(['PUT', '/api/trips/t1', { destination: 'Barcelone', startDate: '2099-06-12', endDate: '2099-06-20' }]);
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/voyages'));
  });

  it('demande confirmation avant de supprimer', async () => {
    respond(reply(200, UPCOMING), reply(200, []), reply(204));
    render(<TripPage />);
    await screen.findByText(/Personne pour l’instant/);
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer ce voyage' }));
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(global.fetch).toHaveBeenCalledTimes(2);
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer ce voyage' }));
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    expect(global.fetch.mock.calls[2][1].method).toBe('DELETE');
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/voyages'));
  });

  it('signale un voyage introuvable, sans action possible', async () => {
    respond(reply(404, { message: 'Voyage non trouvé' }));
    render(<TripPage />);
    expect(await screen.findByText('Voyage non trouvé')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Supprimer/ })).toBeNull();
  });

  it('permet d’allonger un séjour en cours sans changer l’arrivée', async () => {
    respond(reply(200, ONGOING), reply(200, []));
    render(<TripPage />);
    expect(await screen.findByLabelText('Arrivée')).toHaveAttribute('min', '2020-01-01');
  });
});

describe('Tableau de bord', () => {
  it('montre les prochains voyages', async () => {
    respond(reply(200, []), reply(200, [PAST, UPCOMING]));
    render(<DashboardPage />);
    expect(screen.getByRole('heading', { name: 'Bonjour Léa' })).toBeInTheDocument();
    expect(await screen.findByText('Barcelone')).toBeInTheDocument();
    expect(screen.queryByText('Porto')).toBeNull();
  });

  it.each([
    [null, /Indiquez votre ville/],
    [{ city: 'Lyon', weekdays: ['Lundi', 'Mardi'], paused: true }, /en pause/],
    [{ city: 'Lyon', weekdays: ['Lundi'], paused: false }, /peut être proposé/],
  ])('résume les disponibilités d’un local : %j', (local, text) => {
    respond(reply(200, []));
    mockAuth.user = { ...USER, role: 'Local', local };
    render(<DashboardPage />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('rappelle de confirmer l’email et ouvre la modération aux admins', () => {
    mockAuth.user = { ...USER, role: 'Admin', emailVerified: false };
    render(<DashboardPage />);
    expect(screen.getByText(/Confirmez votre adresse/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ouvrir' })).toHaveAttribute('href', '/admin/moderation');
  });

  it.each([
    [null, '/login'],
    [{ ...USER, onboardingCompleted: false }, '/onboarding/etape-1'],
  ])('redirige qui n’a pas accès', (user, path) => {
    mockAuth.user = user;
    const { container } = render(<DashboardPage />);
    expect(container).toBeEmptyDOMElement();
    expect(mockRouter.replace).toHaveBeenCalledWith(path);
  });
});

it.each([
  [{ startDate: '2026-12-30', endDate: '2027-01-02' }, 'Du 30 décembre 2026 au 2 janvier 2027'],
  [{ startDate: '2026-06-12', endDate: '2026-06-12' }, 'Le 12 juin 2026'],
])('formatStay(%j)', (trip, text) => expect(formatStay(trip)).toBe(text));

it('localToday suit le fuseau du visiteur', () => {
  const now = new Date('2026-06-12T23:30:00Z');
  jest.spyOn(now, 'getTimezoneOffset').mockReturnValue(-120);
  expect(localToday(now)).toBe('2026-06-13');
});
