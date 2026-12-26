import { Router } from 'express';
import {
  createPayment,
  downloadReceiptPdf,
  listPayments,
  markPaymentPaid,
} from '../controllers/paymentController.js';
import { authorizeRoles, protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.get('/', listPayments);
router.post('/', authorizeRoles('landlord', 'admin'), createPayment);
router.patch('/:id/pay', markPaymentPaid);
router.get('/:id/receipt', downloadReceiptPdf);

export default router;
