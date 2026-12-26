import { Router } from 'express';
import { createReport, listReports } from '../controllers/reportController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.get('/', listReports);
router.post('/', createReport);

export default router;
