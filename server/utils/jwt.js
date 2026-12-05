import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from './AppError.js';

export const AUTH_COOKIE_NAME = 'spendwise_token';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function getJwtSecret() {
  if (!env.jwtSecret) {
    throw new AppError('Server JWT_SECRET is not configured.', 500);
  }
  return env.jwtSecret;
}

export function signAuthToken(userId) {
  return jwt.sign({ sub: userId.toString() }, getJwtSecret(), {
    expiresIn: '7d',
  });
}

export function verifyAuthToken(token) {
  return jwt.verify(token, getJwtSecret());
}

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.isProduction ? 'none' : 'lax',
    path: '/',
  };
}

export function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE_NAME, token, {
    ...getCookieOptions(),
    maxAge: SEVEN_DAYS_MS,
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, getCookieOptions());
}
