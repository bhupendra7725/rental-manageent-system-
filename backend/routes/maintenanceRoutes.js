import { Router } from 'express';
import {
  createTicket,
  listTickets,
  updateTicket,
} from '../controllers/maintenanceController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.get('/', listTickets);
router.post('/', createTicket);
router.patch('/:id', updateTicket);

export default router;
