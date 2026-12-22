import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import OnboardingPage from '../app/onboarding/[etape]/page';

const mockRouter = { push: jest.fn(), replace: jest.fn() };
let mockStep;
const mockAuth = { updateProfile: jest.fn() };

jest.mock('next/navigation', () => ({
  useRouter: () => mockRouter,
  useParams: () => ({ etape: mockStep }),
  notFound: () => { throw new Error('NOT_FOUND'); },
}));
jest.mock('../context/AuthContext', () => ({ useAuth: () => mockAuth }));

const USER = {
  role: 'Voyageur', interests: ['Ancien intérêt'], bio: '', hasConsented: true,
  preferences: { timeSlots: [], activityTypes: [], groupSize: null },
};
const show = (step, user = USER) => {
  mockStep = `etape-${step}`;
  Object.assign(mockAuth, { user, loading: false });
  render(<OnboardingPage />);
};
const next = () => userEvent.click(screen.getByRole('button', { name: /Continuer|Terminer/ }));

beforeEach(() => {
  jest.clearAllMocks();
  mockAuth.updateProfile.mockResolvedValue({ success: true });
});

it('étape 1 : enregistre le rôle et précise celui du local', async () => {
  show(1);
  expect(screen.getByText(/ni hébergeur, ni guide rémunéré/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('radio', { name: /sur place/ }));
  await next();
  expect(mockAuth.updateProfile).toHaveBeenCalledWith({ role: 'Local' });
  await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/onboarding/etape-2'));
});

it('étape 2 : exige un intérêt et ignore les anciens intérêts libres', async () => {
  show(2);
  await next();
  expect(screen.getByRole('alert')).toHaveTextContent('au moins un centre d’intérêt');
  expect(mockAuth.updateProfile).not.toHaveBeenCalled();

  await userEvent.click(screen.getByLabelText('Tech'));
  await userEvent.click(screen.getByLabelText('Sport'));
  await userEvent.click(screen.getByLabelText('Sport'));
  await next();
  expect(mockAuth.updateProfile).toHaveBeenCalledWith({ interests: ['Tech'] });
});

it('étape 3 : exige les trois préférences', async () => {
  show(3);
  await userEvent.click(screen.getByLabelText('Soirée'));
  await userEvent.click(screen.getByLabelText('Repas'));
  await next();
  expect(screen.getByRole('alert')).toBeInTheDocument();
  await userEvent.click(screen.getByLabelText('Grand groupe'));
  await userEvent.click(screen.getByLabelText('En duo'));
  await next();
  expect(mockAuth.updateProfile).toHaveBeenCalledWith({
    preferences: { timeSlots: ['Soirée'], activityTypes: ['Repas'], groupSize: 'En duo' },
  });
});

it('étape 4 : termine l’onboarding', async () => {
  show(4);
  await userEvent.type(screen.getByLabelText(/bio/), 'Salut');
  await next();
  expect(mockAuth.updateProfile).toHaveBeenCalledWith({ bio: 'Salut', completeOnboarding: true });
  await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/dashboard'));
});

it('étape 4 : demande le consentement aux anciens comptes', async () => {
  show(4, { ...USER, hasConsented: false });
  await next();
  expect(mockAuth.updateProfile).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('checkbox'));
  await next();
  expect(mockAuth.updateProfile).toHaveBeenCalledWith({ bio: '', completeOnboarding: true, consent: true });
});

it('affiche l’erreur de l’API et reste sur l’étape', async () => {
  mockAuth.updateProfile.mockResolvedValue({ success: false, error: 'Session expirée' });
  show(1);
  await next();
  expect(await screen.findByText('Session expirée')).toBeInTheDocument();
  expect(mockRouter.push).not.toHaveBeenCalled();
});

it('renvoie un visiteur vers la connexion et refuse une étape inconnue', () => {
  show(1, null);
  expect(mockRouter.replace).toHaveBeenCalledWith('/login');
  jest.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => show(5)).toThrow('NOT_FOUND');
  console.error.mockRestore();
});
