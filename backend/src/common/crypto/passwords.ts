import { hash, verify, argon2id } from 'argon2';
import { invalid } from '../errors/app-error.js';

// Long enough to pass the length rule, and still the first things anyone tries.
const COMMON = new Set(
  `password12 password123 password1234 password12345 passw0rd12 passw0rd123 qwertyuiop qwertyuiop1 qwerty12345 qwerty123456 1234567890 0123456789 9876543210
12345678910 123456789a a123456789 1q2w3e4r5t 1qaz2wsx3edc q1w2e3r4t5 zaq12wsxcde abcdefghij abcd123456 abc1234567 iloveyou12 iloveyou123 welcome123 welcome1234
letmein1234 administrator admin12345 admin123456 changeme123 football123 sunshine123 princess123 superman123 travel12345 traveller1 india12345 india123456
mypassword mypassword1 secret12345 testtest12 testing123 asdfghjkl1 asdfghjkl123 1111111111 0000000000 1122334455 krishna123 ganesh12345 samsung123 google12345`.split(
    /\s+/,
  ),
);

const OPTIONS = { type: argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;
// Checked when the account does not exist, so the answer takes the same time either way.
const decoy = hash('no account uses this password', OPTIONS);

export const hashPassword = (password: string) => hash(password, OPTIONS);
export const verifyPassword = async (stored: string | null | undefined, password: string) => {
  const ok = await verify(stored ?? (await decoy), password);
  return Boolean(stored) && ok;
};

export function assertStrongPassword(password: string, email?: string) {
  const lower = password.toLowerCase();
  const name = email?.split('@')[0]?.toLowerCase();
  if (COMMON.has(lower) || new Set(lower).size < 4)
    throw invalid({ password: 'This password is too easy to guess. Choose another one.' });
  if (name && name.length >= 4 && lower.includes(name))
    throw invalid({ password: 'Choose a password that does not contain your email.' });
}
