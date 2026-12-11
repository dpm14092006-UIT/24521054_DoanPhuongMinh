import { useEffect, useId, useState } from 'react';
import { z } from 'zod';
import { auth } from '../lib/firebase';
import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  updateProfile,
  type User,
} from 'firebase/auth';

const SignUpSchema = z.object({
  username: z.string().min(3, 'Tên ít nhất 3 ký tự'),
  email: z.string().email('Email không hợp lệ'),
  password: z.string().min(6, 'Mật khẩu ít nhất 6 ký tự'),
});

export function SignUpDialog() {
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState('');
  const uId = useId();
  const eId = useId();
  const pId = useId();

  // [] rỗng: chỉ đăng ký 1 lần, KHÔNG phụ thuộc username
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return unsubscribe;
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const parsed = SignUpSchema.safeParse(data);
    if (!parsed.success) return setError(parsed.error.issues[0].message);

    const { email, password, username } = parsed.data;
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: username });
      setUser({ ...cred.user, displayName: username } as User);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <dialog open>
      <form onSubmit={handleSubmit}>
        <label htmlFor={uId}>Username</label>
        <input id={uId} name="username" />
        <label htmlFor={eId}>Email</label>
        <input id={eId} name="email" type="email" />
        <label htmlFor={pId}>Password</label>
        <input id={pId} name="password" type="password" />
        {error && <p role="alert">{error}</p>}
        <button type="submit">Đăng ký</button>
      </form>
      {user && <p>Xin chào {user.displayName}</p>}
    </dialog>
  );
}
