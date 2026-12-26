import { User } from '../models/User.js';
import { ApiError, asyncHandler } from '../utils/apiError.js';
import { logAuditEvent } from '../utils/audit.js';
import { signToken } from '../utils/jwt.js';
import { asString } from '../utils/validators.js';

const SELF_REGISTER_ROLES = new Set(['landlord', 'tenant']);

export const register = asyncHandler(async (req, res) => {
  const name = asString(req.body?.name);
  const email = asString(req.body?.email).toLowerCase();
  const password = asString(req.body?.password);
  const phone = asString(req.body?.phone);
  const requestedRole = asString(req.body?.role, 'tenant').toLowerCase();

  if (!name || !email || password.length < 8) {
    throw new ApiError(400, 'Name, valid email, and password (min 8 chars) are required.');
  }

  // Prevent privilege escalation via self-registration
  const role = SELF_REGISTER_ROLES.has(requestedRole) ? requestedRole : 'tenant';

  const existing = await User.findOne({ email });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const user = await User.create({ name, email, password, role, phone });
  const token = signToken(user);

  await logAuditEvent({
    actor: user,
    action: 'create',
    collectionName: 'users',
    documentId: user._id,
    summary: `Registered ${user.role} account for ${user.email}`,
    metadata: { role: user.role },
    req,
  });

  res.status(201).json({
    success: true,
    token,
    user: user.toJSON(),
  });
});

export const login = asyncHandler(async (req, res) => {
  const email = asString(req.body?.email).toLowerCase();
  const password = asString(req.body?.password);

  if (!email || !password) {
    throw new ApiError(400, 'Email and password are required.');
  }

  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'This account has been deactivated by an administrator.');
  }

  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  const token = signToken(user);

  await logAuditEvent({
    actor: user,
    action: 'login',
    collectionName: 'users',
    documentId: user._id,
    summary: `Signed in as ${user.role} (${user.email})`,
    req,
  });

  res.json({
    success: true,
    token,
    user: user.toJSON(),
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user });
});
