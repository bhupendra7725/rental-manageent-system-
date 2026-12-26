import crypto from 'crypto';
import jwt from 'jsonwebtoken';

let runtimeSecret = process.env.JWT_SECRET?.trim() || '';

if (!runtimeSecret) {
  runtimeSecret = crypto.randomBytes(32).toString('hex');
  console.warn('[auth] JWT_SECRET is not set; using ephemeral in-memory signing key for this process.');
}

const EXPIRES_IN = process.env.JWT_EXPIRES_IN || '12h';

export function signToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      email: user.email,
    },
    runtimeSecret,
    { expiresIn: EXPIRES_IN }
  );
}

export function verifyToken(token) {
  return jwt.verify(token, runtimeSecret);
}
