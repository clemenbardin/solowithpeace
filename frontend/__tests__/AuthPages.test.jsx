import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoginPage from '../app/login/page';
import RegisterPage from '../app/register/page';

const mockPush = jest.fn();
const mockAuth = { login: jest.fn(), register: jest.fn(), loginWithGoogle: jest.fn() };

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('../context/AuthContext', () => ({
  ...jest.requireActual('../context/AuthContext'),
  useAuth: () => mockAuth,
}));
jest.mock('../components/GoogleSignInButton', () => function GoogleStub({ onCredential }) {
  return <button type="button" onClick={() => onCredential('google-id-token')}>Google</button>;
});

const field = (id) => document.getElementById(id);
const submit = () => userEvent.click(document.querySelector('button[type="submit"]'));

beforeEach(() => jest.resetAllMocks());

describe('LoginPage', () => {
  const fillAndSubmit = async () => {
    await userEvent.type(field('email'), 'lea@test.com');
    await userEvent.type(field('password'), 'secret123');
    await submit();
  };

  it('redirige vers le dashboard après une connexion réussie', async () => {
    mockAuth.login.mockResolvedValue({ success: true });
    render(<LoginPage />);
    await fillAndSubmit();
    expect(mockAuth.login).toHaveBeenCalledWith('lea@test.com', 'secret123');
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/dashboard'));
  });

  it('affiche l’erreur renvoyée par l’API', async () => {
    mockAuth.login.mockResolvedValue({ success: false, error: 'Identifiants incorrects', statusCode: 401 });
    render(<LoginPage />);
    await fillAndSubmit();
    expect(await screen.findByText('Identifiants incorrects')).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('redirige vers la maintenance sur un 503', async () => {
    mockAuth.login.mockResolvedValue({ success: false, statusCode: 503 });
    render(<LoginPage />);
    await fillAndSubmit();
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/maintenance'));
  });

  it('transmet le token Google', async () => {
    mockAuth.loginWithGoogle.mockResolvedValue({ success: true });
    render(<LoginPage />);
    await userEvent.click(screen.getByText('Google'));
    expect(mockAuth.loginWithGoogle).toHaveBeenCalledWith('google-id-token');
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/dashboard'));
  });
});

describe('RegisterPage', () => {
  const fillAndSubmit = async (password, confirm, { consent = true } = {}) => {
    await userEvent.type(field('name'), 'Léa');
    await userEvent.type(field('email'), 'lea@test.com');
    await userEvent.type(field('password'), password);
    await userEvent.type(field('confirm'), confirm);
    if (consent) await userEvent.click(field('consent'));
    await submit();
  };

  it('refuse deux mots de passe différents sans appeler l’API', async () => {
    render(<RegisterPage />);
    await fillAndSubmit('secret123', 'secret456');
    expect(await screen.findByText('Les mots de passe ne correspondent pas')).toBeInTheDocument();
    expect(mockAuth.register).not.toHaveBeenCalled();
  });

  it('exige le consentement, y compris avec Google', async () => {
    render(<RegisterPage />);
    expect(field('consent')).not.toBeChecked();
    await userEvent.click(screen.getByText('Google'));
    expect(mockAuth.loginWithGoogle).not.toHaveBeenCalled();
    await fillAndSubmit('secret123', 'secret123', { consent: false });
    expect(await screen.findByText(/Acceptez la politique de confidentialité/)).toBeInTheDocument();
    expect(mockAuth.register).not.toHaveBeenCalled();
  });

  it('crée le compte puis ouvre l’onboarding', async () => {
    mockAuth.register.mockResolvedValue({ success: true, user: { role: 'Voyageur', onboardingCompleted: false } });
    render(<RegisterPage />);
    await fillAndSubmit('secret123', 'secret123');
    expect(mockAuth.register).toHaveBeenCalledWith({ email: 'lea@test.com', password: 'secret123', name: 'Léa', consent: true });
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/onboarding/etape-1'));
  });

  it('affiche l’erreur d’inscription', async () => {
    mockAuth.register.mockResolvedValue({ success: false, error: 'Cet email est déjà utilisé' });
    render(<RegisterPage />);
    await fillAndSubmit('secret123', 'secret123');
    expect(await screen.findByText('Cet email est déjà utilisé')).toBeInTheDocument();
  });

  it.each([
    [{ success: true }, '/dashboard'],
    [{ success: false, statusCode: 503 }, '/maintenance'],
  ])('gère la réponse Google %j', async (result, target) => {
    mockAuth.loginWithGoogle.mockResolvedValue(result);
    render(<RegisterPage />);
    await userEvent.click(field('consent'));
    await userEvent.click(screen.getByText('Google'));
    expect(mockAuth.loginWithGoogle).toHaveBeenCalledWith('google-id-token', true);
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(target));
  });
});
