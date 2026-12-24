import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { AuthPanel } from '../components/AuthPanel';
import { fakeAuth, renderWithServices } from './testUtils';

async function submit(email: string, password: string) {
  const auth = fakeAuth(null);
  renderWithServices(<AuthPanel user={null} ready />, { auth });
  const user = userEvent.setup();
  if (email) await user.type(screen.getByLabelText('Email'), email);
  if (password) await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  return auth;
}

describe('AuthPanel sign-in form (Zod)', () => {
  it.each([
    ['', 'secret1', 'Enter a valid email address.'],
    ['a@b.c', 'secret1', 'Enter a valid email address.'],
    ['alice@example.com', '12345', 'The password has at least 6 characters.'],
  ])('rejects %j / %j before calling Firebase', async (email, password, message) => {
    const auth = await submit(email, password);
    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(auth.signIn).not.toHaveBeenCalled();
  });

  it('passes the parsed values to the auth service', async () => {
    const auth = await submit('alice@example.com', 'secret1');
    expect(auth.signIn).toHaveBeenCalledWith('alice@example.com', 'secret1');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
