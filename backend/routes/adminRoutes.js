import { Router } from 'express';
import {
  exploreCollection,
  getAuditLogs,
  getPendingProperties,
  listUsers,
  resolveReport,
  updateUserAccess,
  verifyProperty,
} from '../controllers/adminController.js';
import { authorizeRoles, protect } from '../middleware/auth.js';
import { runOverdueScan } from '../jobs/overdueReminderJob.js';
import { asyncHandler } from '../utils/apiError.js';

const router = Router();

router.use(protect, authorizeRoles('admin'));

router.get('/properties', getPendingProperties);
router.patch('/properties/:id/verify', verifyProperty);

router.get('/users', listUsers);
router.patch('/users/:id', updateUserAccess);

router.patch('/reports/:id', resolveReport);

router.get('/audit-logs', getAuditLogs);
router.get('/db-explorer/:collection', exploreCollection);

router.post(
  '/jobs/overdue-scan',
  asyncHandler(async (_req, res) => {
    const result = await runOverdueScan();
    res.json({ success: true, data: result });
  })
);

export default router;
