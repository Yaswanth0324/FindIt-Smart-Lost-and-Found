import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { getCookieOptions, sendTokenResponse } from '../utils/generateToken.js';

export const register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return next(new ApiError(409, 'An account with this email already exists'));
    }

    const user = await User.create({
      name,
      email,
      password,
      phone: phone || '',
      role: 'USER',
    });

    return sendTokenResponse(user, 201, res, 'User registered successfully');
  } catch (error) {
    return next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user) {
      return next(new ApiError(401, 'Invalid email or password'));
    }

    if (!user.isActive) {
      return next(new ApiError(403, 'This account has been deactivated'));
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return next(new ApiError(401, 'Invalid email or password'));
    }

    return sendTokenResponse(user, 200, res, 'Logged in successfully');
  } catch (error) {
    return next(error);
  }
};

export const getMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: req.user,
  });
};

export const logout = async (_req, res) => {
  const cookieOptions = getCookieOptions();
  res.clearCookie('token', {
    httpOnly: cookieOptions.httpOnly,
    secure: cookieOptions.secure,
    sameSite: cookieOptions.sameSite,
  });

  return res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
};

export const updateProfile = async (req, res, next) => {
  try {
    const { name, phone, currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');

    if (!user) {
      return next(new ApiError(404, 'User not found'));
    }

    if (name !== undefined) user.name = name;
    if (phone !== undefined) user.phone = phone;

    if (newPassword) {
      if (!currentPassword) {
        return next(new ApiError(400, 'Current password is required to set a new password'));
      }
      const isValidPassword = await user.comparePassword(currentPassword);
      if (!isValidPassword) {
        return next(new ApiError(401, 'Current password is incorrect'));
      }
      user.password = newPassword;
    }

    if (req.file) {
      user.profileImage = {
        data: req.file.buffer,
        contentType: req.file.mimetype,
        filename: req.file.originalname || 'profile',
        size: req.file.size,
        url: `/api/auth/profile-image/${user._id}`,
      };
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: user.toJSON(),
    });
  } catch (error) {
    return next(error);
  }
};

export const getProfileImage = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.userId).select('+profileImage.data');

    if (!user || !user.profileImage?.data || !user.profileImage?.contentType) {
      return next(new ApiError(404, 'Profile image not found'));
    }

    res.set('Content-Type', user.profileImage.contentType);
    return res.status(200).send(user.profileImage.data);
  } catch (error) {
    return next(error);
  }
};
