import type { RequestHandler } from 'express';
import { db } from '../db';

export const requireRole = (role: string): RequestHandler => async (req, res, next) => {
  const found = await db().userRole.findFirst({ where: { userId: req.user!.uid, role: { name: role } } });
  if (!found) {
    res.status(403).json({ error: `Cần quyền ${role}` });
    return;
  }
  next();
};
