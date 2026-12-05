import { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

let oauthClient = null;
let customVerifier = null;

function getClient() {
  if (!env.googleClientId) {
    throw new AppError(
      'Google Sign-In is not configured on the server (missing GOOGLE_CLIENT_ID).',
      503
    );
  }
  if (!oauthClient) {
    oauthClient = new OAuth2Client(env.googleClientId);
  }
  return oauthClient;
}

/**
 * Allows automated tests to inject a deterministic token verifier without network calls.
 */
export function setGoogleTokenVerifier(fn) {
  customVerifier = fn;
}

/**
 * Cryptographically verifies a Google Identity Services ID token against GOOGLE_CLIENT_ID.
 */
export async function verifyGoogleIdToken(credential) {
  if (customVerifier) {
    return customVerifier(credential);
  }

  const client = getClient();
  let ticket;
  try {
    ticket = await client.verifyIdToken({
      idToken: credential,
      audience: env.googleClientId,
    });
  } catch {
    throw new AppError('Invalid or expired Google sign-in token.', 401);
  }

  const payload = ticket.getPayload();
  if (!payload || !payload.sub || !payload.email) {
    throw new AppError('Google token is missing required account details.', 401);
  }

  if (!payload.email_verified) {
    throw new AppError('Your Google email address must be verified to sign in.', 403);
  }

  return {
    googleId: payload.sub,
    email: payload.email.toLowerCase().trim(),
    name: (payload.name || payload.email.split('@')[0]).trim().slice(0, 80),
    avatarUrl: payload.picture || '',
  };
}
