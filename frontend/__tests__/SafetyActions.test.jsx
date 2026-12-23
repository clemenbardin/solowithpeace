import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SafetyActions from '../components/SafetyActions';

const THOMAS = { id: 'thomas', firstName: 'Thomas', role: 'Voyageur', bio: '', interests: [] };
const reply = (status, body) => ({ status, ok: status < 300, json: async () => body });
const click = (name) => userEvent.click(screen.getByRole('button', { name }));
const sentBody = (index = 0) => JSON.parse(global.fetch.mock.calls[index][1].body);

let onBlocked;
beforeEach(() => {
  global.fetch = jest.fn();
  onBlocked = jest.fn();
  render(<SafetyActions person={THOMAS} matchingId="m1" onBlocked={onBlocked} />);
});

it('signale en deux clics après le choix du motif, sans bloquer', async () => {
  global.fetch.mockResolvedValueOnce(reply(201, {}));
  await click('Signaler Thomas');
  expect(screen.getByRole('dialog', { name: 'Signaler Thomas' })).toBeInTheDocument();
  await userEvent.click(screen.getByLabelText('Harcèlement ou menaces'));
  await click('Envoyer le signalement');
  expect(await screen.findByRole('status')).toHaveTextContent('votre signalement est enregistré');
  expect(sentBody()).toEqual({ userId: 'thomas', matchingId: 'm1', reason: 'Harcèlement ou menaces', block: false });
  await click('Fermer');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(onBlocked).not.toHaveBeenCalled();
});

it('exige des précisions pour « Autre » et peut bloquer en même temps', async () => {
  global.fetch.mockResolvedValueOnce(reply(201, {}));
  await click('Signaler Thomas');
  await userEvent.click(screen.getByLabelText('Autre'));
  expect(screen.getByLabelText('Précisions')).toBeRequired();
  await userEvent.type(screen.getByLabelText('Précisions'), ' Il insiste ');
  await userEvent.click(screen.getByLabelText(/Bloquer aussi Thomas/));
  await click('Envoyer le signalement');
  expect(await screen.findByRole('status')).toHaveTextContent('Le blocage est actif');
  expect(sentBody()).toMatchObject({ reason: 'Autre', details: 'Il insiste', block: true });
  expect(onBlocked).not.toHaveBeenCalled(); // la confirmation reste lisible
  await click('Fermer');
  expect(onBlocked).toHaveBeenCalledTimes(1);
});

it('demande confirmation avant de bloquer', async () => {
  await click('Bloquer Thomas');
  await click('Annuler');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(global.fetch).not.toHaveBeenCalled();

  global.fetch.mockResolvedValueOnce(reply(500, { message: 'Erreur serveur' })).mockRejectedValueOnce(new Error('réseau')).mockResolvedValueOnce(reply(204));
  await click('Bloquer Thomas');
  await click('Bloquer');
  expect(await screen.findByText('Erreur serveur')).toBeInTheDocument();
  await click('Bloquer');
  expect(await screen.findByText(/Connexion au serveur impossible/)).toBeInTheDocument();
  expect(onBlocked).not.toHaveBeenCalled();
  await click('Bloquer');
  expect(global.fetch).toHaveBeenLastCalledWith('/api/blocks/thomas', expect.objectContaining({ method: 'POST' }));
  expect(onBlocked).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).toBeNull();
});
