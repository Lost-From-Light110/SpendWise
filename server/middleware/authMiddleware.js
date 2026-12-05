import { AppError } from '../utils/AppError.js';

/**
 * Authentication middleware scaffolding.
 * Full JWT HTTP-only cookie verification is implemented in Milestone 2.
 */
export function requireAuth(_req, _res, next) {
  next(new AppError('Authentication is not yet enabled (Milestone 2).', 401));
}

export function optionalAuth(_req, _res, next) {
  next();
}
