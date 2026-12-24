import { z } from 'zod';

// Sign-in form input, validated before Firebase is called.
export const SignInSchema = z.object({
  email: z.string().trim().pipe(z.email('Enter a valid email address.')),
  password: z.string().min(6, 'The password has at least 6 characters.'),
});
