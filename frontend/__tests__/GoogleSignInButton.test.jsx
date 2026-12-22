import { act, render, screen, waitFor } from '@testing-library/react';
import GoogleSignInButton from '../components/GoogleSignInButton';

describe('GoogleSignInButton', () => {
  let config;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = 'client-id';
    window.google = {
      accounts: { id: { initialize: jest.fn((c) => { config = c; }), renderButton: jest.fn() } },
    };
  });

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    delete window.google;
    document.head.innerHTML = '';
  });

  const renderReady = async (props) => {
    render(<GoogleSignInButton {...props} />);
    act(() => document.head.querySelector('script').onload());
    await waitFor(() => expect(window.google.accounts.id.renderButton).toHaveBeenCalled());
  };

  it('indique que Google n’est pas configuré sans client ID', () => {
    delete process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    render(<GoogleSignInButton onCredential={jest.fn()} />);
    expect(screen.getByText(/non configurée/)).toBeInTheDocument();
  });

  it('transmet le token reçu de Google', async () => {
    const onCredential = jest.fn();
    await renderReady({ onCredential });
    expect(config.client_id).toBe('client-id');
    await config.callback({ credential: 'id-token' });
    expect(onCredential).toHaveBeenCalledWith('id-token');
  });

  it('signale une réponse vide et un échec de connexion', async () => {
    const onError = jest.fn();
    await renderReady({ onCredential: jest.fn().mockRejectedValue(new Error('x')), onError });
    await config.callback({});
    expect(onError).toHaveBeenLastCalledWith('Réponse Google invalide');
    await config.callback({ credential: 'id-token' });
    expect(onError).toHaveBeenLastCalledWith('Échec de la connexion Google');
  });

  it('signale un script Google inaccessible', () => {
    const onError = jest.fn();
    render(<GoogleSignInButton onCredential={jest.fn()} onError={onError} />);
    document.head.querySelector('script').onerror();
    expect(onError).toHaveBeenCalledWith('Impossible de charger Google Identity Services');
  });
});
