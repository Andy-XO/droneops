import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

export const SESSION_SECONDS = 24 * 60 * 60;

// The slow, secure cost is pointless in tests, which hash many passwords.
const BCRYPT_COST = env.NODE_ENV === 'test' ? 4 : 12;
const ALGORITHM = 'HS256';

const unknownUserHash = bcrypt.hash('no account has this password', BCRYPT_COST);

export const register = async ({ name, email, password }) => {
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  try {
    return await User.create({ name, email, passwordHash });
  } catch (err) {
    if (err.code !== 11000) throw err;
    throw new AppError('An account with this email already exists', 409, 'EMAIL_TAKEN', [
      { field: 'email', message: 'Already in use' },
    ]);
  }
};

export const login = async ({ email, password }) => {
  const user = await User.findOne({ email }).select('+passwordHash');

  // Always compare against some hash, so response time does not reveal which
  // emails have accounts.
  const matches = await bcrypt.compare(password, user?.passwordHash ?? (await unknownUserHash));

  if (!user || !matches) {
    throw new AppError('Incorrect email or password', 401, 'INVALID_CREDENTIALS');
  }
  return user;
};

export const issueToken = (user) =>
  jwt.sign({}, env.JWT_SECRET, {
    subject: user.id,
    expiresIn: SESSION_SECONDS,
    algorithm: ALGORITHM,
  });

const readToken = (token) => {
  try {
    return jwt.verify(token, env.JWT_SECRET, { algorithms: [ALGORITHM] });
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw new AppError('Your session has expired. Please log in again', 401, 'TOKEN_EXPIRED');
    }
    throw new AppError('Please log in', 401, 'UNAUTHENTICATED');
  }
};

export const getSessionUser = async (token) => {
  if (!token) throw new AppError('Please log in', 401, 'UNAUTHENTICATED');

  // A valid token can outlive its account, so the user is looked up every time.
  const user = await User.findById(readToken(token).sub);
  if (!user) throw new AppError('Please log in', 401, 'UNAUTHENTICATED');
  return user;
};
