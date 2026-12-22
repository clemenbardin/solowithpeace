import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ForgotPasswordPage from '../app/mot-de-passe-oublie/page';
import ResetPasswordPage from '../app/reinitialisation/page';
import VerifyEmailPage from '../app/verification-email/page';
import EmailVerificationBanner from '../components/EmailVerificationBanner';

jest.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams('token=abc') }));

let mockUser = { email: 'lea@test.com' };
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: mockUser, loading: false }) }));

const respond = (status, body = {}) => {
  global.fetch = jest.fn().mockResolvedValue({ status, ok: status < 300, json: async () => body });
};
const sent = () => [global.fetch.mock.calls[0][0], JSON.parse(global.fetch.mock.calls[0][1].body ?? 'null')];

const FLOWS = [
  ['mot de passe oublié', () => <ForgotPasswordPage />, async () => {
    await userEvent.type(screen.getByLabelText('Email'), 'lea@test.com');
    await userEvent.click(screen.getByRole('button'));
  }, '/api/auth/forgot-password', { email: 'lea@test.com' }, /Si un compte existe/],
  ['réinitialisation', () => <ResetPasswordPage />, async () => {
    await userEvent.type(screen.getByLabelText('Nouveau mot de passe'), 'nouveau-mdp');
    await userEvent.click(screen.getByRole('button'));
  }, '/api/auth/reset-password', { token: 'abc', password: 'nouveau-mdp' }, /tous vos appareils/],
  ['confirmation', () => <VerifyEmailPage />, () => userEvent.click(screen.getByRole('button')),
    '/api/auth/verify-email', { token: 'abc' }, /adresse email est confirmée/],
  ['renvoi du lien', () => <EmailVerificationBanner email="lea@test.com" />, () => userEvent.click(screen.getByRole('button')),
    '/api/auth/resend-verification', null, /Email envoyé/],
];

describe.each(FLOWS)('%s', (_name, page, act, path, body, success) => {
  it('n’appelle l’API qu’après une action, puis confirme', async () => {
    respond(204);
    render(page());
    expect(global.fetch).not.toHaveBeenCalled();
    await act();
    expect(sent()).toEqual([path, body]);
    expect(await screen.findByText(success)).toBeInTheDocument();
  });

  it('affiche l’erreur de l’API', async () => {
    respond(400, { message: 'Ce lien est invalide' });
    render(page());
    await act();
    expect(await screen.findByText('Ce lien est invalide')).toBeInTheDocument();
  });

  it('signale une panne réseau', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('réseau'));
    render(page());
    await act();
    expect(await screen.findByText(/Connexion au serveur impossible/)).toBeInTheDocument();
  });
});

it('la confirmation demande d’abord de se connecter', () => {
  mockUser = null;
  render(<VerifyEmailPage />);
  expect(screen.getByRole('link', { name: 'Se connecter' })).toBeInTheDocument();
  expect(screen.queryByRole('button')).toBeNull();
});
