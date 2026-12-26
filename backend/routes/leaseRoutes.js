import { Router } from 'express';
import {
  createLease,
  downloadLeasePdf,
  listLeases,
  updateLeaseStatus,
} from '../controllers/leaseController.js';
import { authorizeRoles, protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.get('/', listLeases);
router.post('/', authorizeRoles('landlord', 'admin'), createLease);
router.patch('/:id/status', authorizeRoles('landlord', 'admin'), updateLeaseStatus);
router.get('/:id/pdf', downloadLeasePdf);

export default router;
