import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it } from 'vitest';
import { AuthProvider, useAuthActions } from '../src/auth/AuthProvider';

function Probe() {
  const { signIn, getToken } = useAuthActions();
  const [token, setToken] = useState('');
  return (
    <button type="button" onClick={() => void signIn().then(getToken).then(setToken)}>
      {token || 'lấy token'}
    </button>
  );
}

it('token đăng nhập thử đặt được vào header HTTP (không ném lỗi ISO-8859-1)', async () => {
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );
  await userEvent.click(screen.getByRole('button'));
  const token = (await screen.findByText(/^stub:/)).textContent ?? '';
  expect(() => new Headers({ Authorization: `Bearer ${token}` })).not.toThrow();
  expect([...token].every((c) => c.charCodeAt(0) < 128)).toBe(true);
  sessionStorage.clear();
});
