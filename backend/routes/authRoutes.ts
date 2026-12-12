import { Router, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { loginSchema, registerSchema, type UserRole } from '../../shared/schemas.ts';
import { recordAudit } from '../config/logger.ts';
import {
  clearAuthCookie,
  requireAuth,
  requireRole,
  setAuthCookie,
  signAuthToken,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import { authLimiter } from '../middleware/rateLimit.ts';
import {
  countUsers,
  createUser,
  findUserByEmail,
  hasAdminUser,
  listAllUsers,
  updateUserRole,
} from '../services/store.ts';
import { emitContactDirectoryUpdated } from '../sockets/socketHandler.ts';

export const authRouter = Router();

authRouter.get('/bootstrap-status', async (_req, res: Response) => {
  const totalUsers = await countUsers();
  const adminExists = await hasAdminUser();
  res.json({
    success: true,
    hasAdmin: adminExists,
    totalUsers,
  });
});

authRouter.post('/register', authLimiter, async (req, res: Response) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid registration input',
      });
      return;
    }

    const { name, email, password } = parsed.data;
    const existing = await findUserByEmail(email);
    if (existing) {
      res.status(409).json({
        success: false,
        message: 'An account with this email already exists',
      });
      return;
    }

    const adminExists = await hasAdminUser();
    let assignedRole: UserRole = 'member';
    if (!adminExists) {
      assignedRole = 'admin';
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await createUser({
      name,
      email,
      passwordHash,
      role: assignedRole,
    });

    const token = signAuthToken(user);
    setAuthCookie(req, res, token);
    emitContactDirectoryUpdated();

    recordAudit({
      action: 'AUTH_REGISTER',
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      target: `user:${user.id}`,
      ip: req.ip,
      message: `Registered ${user.role} account`,
    });

    res.status(201).json({
      success: true,
      user,
      token,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Registration failed',
    });
  }
});

authRouter.post('/login', authLimiter, async (req, res: Response) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid login input',
      });
      return;
    }

    const { email, password } = parsed.data;
    const found = await findUserByEmail(email);
    if (!found) {
      recordAudit({
        level: 'warn',
        action: 'AUTH_LOGIN_FAILED',
        actorEmail: email,
        ip: req.ip,
        message: 'Login attempted for unknown email',
      });
      res.status(401).json({ success: false, message: 'Invalid email or password' });
      return;
    }

    const valid = await bcrypt.compare(password, found.passwordHash);
    if (!valid) {
      recordAudit({
        level: 'warn',
        action: 'AUTH_LOGIN_FAILED',
        actorId: found.id,
        actorEmail: found.email,
        actorRole: found.role,
        ip: req.ip,
        message: 'Invalid password supplied',
      });
      res.status(401).json({ success: false, message: 'Invalid email or password' });
      return;
    }

    const { passwordHash: _ignored, ...user } = found;
    const token = signAuthToken(user);
    setAuthCookie(req, res, token);

    recordAudit({
      action: 'AUTH_LOGIN',
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      target: `user:${user.id}`,
      ip: req.ip,
      message: 'User signed in',
    });

    res.json({
      success: true,
      user,
      token,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Login failed',
    });
  }
});

authRouter.post('/logout', (req: AuthenticatedRequest, res: Response) => {
  clearAuthCookie(req, res);
  res.json({ success: true, message: 'Signed out' });
});

authRouter.get('/current', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  res.json({
    success: true,
    user: req.user,
  });
});

authRouter.get(
  '/users',
  requireAuth,
  requireRole('admin'),
  async (_req: AuthenticatedRequest, res: Response) => {
    const users = await listAllUsers();
    res.json({ success: true, users });
  }
);

authRouter.patch(
  '/users/:id/role',
  requireAuth,
  requireRole('admin'),
  async (req: AuthenticatedRequest, res: Response) => {
    const role = req.body?.role;
    if (role !== 'admin' && role !== 'member') {
      res.status(400).json({ success: false, message: 'Role must be admin or member' });
      return;
    }
    const updated = await updateUserRole(req.params.id, role);
    if (!updated) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }
    recordAudit({
      action: 'RBAC_ROLE_UPDATE',
      actorId: req.user?.id,
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      target: `user:${updated.id}`,
      ip: req.ip,
      message: `Changed role of ${updated.email} to ${role}`,
    });
    res.json({ success: true, user: updated });
  }
);
