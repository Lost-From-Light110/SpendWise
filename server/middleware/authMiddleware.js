import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { AUTH_COOKIE_NAME, verifyAuthToken } from '../utils/jwt.js';

export async function requireAuth(req, _res, next) {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token) {
      return next(new AppError('Authentication required. Please log in.', 401));
    }

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch {
      return next(new AppError('Session expired or invalid. Please log in again.', 401));
    }

    const user = await User.findById(payload.sub);
    if (!user) {
      return next(new AppError('Account no longer exists. Please log in again.', 401));
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

export async function optionalAuth(req, _res, next) {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token) return next();

    const payload = verifyAuthToken(token);
    const user = await User.findById(payload.sub);
    if (user) {
      req.user = user;
    }
  } catch {
    // Ignore invalid/expired cookie for optional auth
  }
  return next();
}
