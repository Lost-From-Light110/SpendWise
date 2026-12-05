import bcrypt from 'bcrypt';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { signAuthToken, setAuthCookie, clearAuthCookie } from '../utils/jwt.js';
import {
  registerSchema,
  loginSchema,
  updateProfileSchema,
} from '../validators/authValidator.js';

const BCRYPT_ROUNDS = 12;

export async function register(req, res, next) {
  try {
    const parsed = registerSchema.parse(req.body);

    const existing = await User.findOne({ email: parsed.email });
    if (existing) {
      throw new AppError('An account with this email already exists.', 409);
    }

    const passwordHash = await bcrypt.hash(parsed.password, BCRYPT_ROUNDS);

    const user = await User.create({
      name: parsed.name,
      email: parsed.email,
      passwordHash,
    });

    const token = signAuthToken(user._id);
    setAuthCookie(res, token);

    res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      data: {
        user: user.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const parsed = loginSchema.parse(req.body);

    const user = await User.findOne({ email: parsed.email }).select('+passwordHash');
    if (!user) {
      throw new AppError('Invalid email or password.', 401);
    }

    const passwordMatches = await bcrypt.compare(parsed.password, user.passwordHash);
    if (!passwordMatches) {
      throw new AppError('Invalid email or password.', 401);
    }

    const token = signAuthToken(user._id);
    setAuthCookie(res, token);

    res.status(200).json({
      success: true,
      message: 'Logged in successfully.',
      data: {
        user: user.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
}

export function logout(_req, res) {
  clearAuthCookie(res);
  res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
}

export function getMe(req, res) {
  res.status(200).json({
    success: true,
    data: {
      user: req.user.toJSON(),
    },
  });
}

export async function updateProfile(req, res, next) {
  try {
    const parsed = updateProfileSchema.parse(req.body);

    const allowedUpdates = {};
    if (parsed.name !== undefined) allowedUpdates.name = parsed.name;
    if (parsed.preferredCurrency !== undefined) {
      allowedUpdates.preferredCurrency = parsed.preferredCurrency;
    }
    if (parsed.timezone !== undefined) allowedUpdates.timezone = parsed.timezone;
    if (parsed.aiPrivacyConsent !== undefined) {
      allowedUpdates.aiPrivacyConsent = parsed.aiPrivacyConsent;
    }
    if (parsed.budgetThresholds !== undefined) {
      allowedUpdates.budgetThresholds = parsed.budgetThresholds;
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: allowedUpdates },
      { new: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: {
        user: user.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
}
