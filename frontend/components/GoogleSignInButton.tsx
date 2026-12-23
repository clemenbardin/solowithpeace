'use client';

import { useEffect, useRef, useState } from 'react';
import { OrDivider } from './AuthShell';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: string;
              size?: string;
              text?: string;
              shape?: string;
              width?: number;
            }
          ) => void;
        };
      };
    };
  }
}

type GoogleSignInButtonProps = {
  onCredential: (idToken: string) => void | Promise<void>;
  onError?: (message: string) => void;
  disabled?: boolean;
};

const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

export default function GoogleSignInButton({
  onCredential,
  onError,
  disabled = false,
}: GoogleSignInButtonProps) {
  const buttonRef = useRef<HTMLDivElement>(null);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  const [ready, setReady] = useState(false);
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  useEffect(() => {
    onCredentialRef.current = onCredential;
    onErrorRef.current = onError;
  }, [onCredential, onError]);

  useEffect(() => {
    if (!clientId || disabled) return;

    let cancelled = false;

    const initButton = () => {
      if (cancelled || !buttonRef.current || !window.google?.accounts?.id) return;

      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          if (!response?.credential) {
            onErrorRef.current?.('Réponse Google invalide');
            return;
          }
          try {
            await onCredentialRef.current(response.credential);
          } catch {
            onErrorRef.current?.('Échec de la connexion Google');
          }
        },
        auto_select: false,
        cancel_on_tap_outside: true,
      });

      buttonRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: 'outline',
        size: 'large',
        text: 'signin_with',
        shape: 'rectangular',
        width: 320,
      });
      setReady(true);
    };

    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SCRIPT_SRC}"]`);
    if (existing) {
      if (window.google?.accounts?.id) {
        initButton();
      } else {
        existing.addEventListener('load', initButton);
      }
      return () => {
        cancelled = true;
        existing.removeEventListener('load', initButton);
      };
    }

    const script = document.createElement('script');
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = initButton;
    script.onerror = () => onErrorRef.current?.('Impossible de charger Google Identity Services');
    document.head.appendChild(script);

    return () => {
      cancelled = true;
    };
  }, [clientId, disabled]);

  if (!clientId) {
    if (process.env.NODE_ENV === 'production') return null; // message destiné aux développeurs
    return (
      <p className="mt-6 text-sm text-muted">
        Connexion Google non configurée (NEXT_PUBLIC_GOOGLE_CLIENT_ID).
      </p>
    );
  }

  return (
    <>
      <OrDivider />
      <div
        ref={buttonRef}
        className={`flex min-h-10 w-full items-center justify-center ${disabled ? 'pointer-events-none opacity-60' : ''}`}
        aria-busy={!ready}
      />
    </>
  );
}
