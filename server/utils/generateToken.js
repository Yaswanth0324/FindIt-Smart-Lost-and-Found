import jwt from 'jsonwebtoken';
import ApiError from './ApiError.js';

export const generateToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new ApiError(500, 'JWT_SECRET is not configured on the server');
  }

  return jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '1d',
    }
  );
};

export const getCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    maxAge: 24 * 60 * 60 * 1000,
  };
};

export const sendTokenResponse = (user, statusCode, res, message = 'Success') => {
  const token = generateToken(user);
  const safeUser = user.toJSON ? user.toJSON() : { ...user };
  delete safeUser.password;

  res.cookie('token', token, getCookieOptions());

  return res.status(statusCode).json({
    success: true,
    message,
    token,
    user: safeUser,
  });
};
