import { Router } from 'express';
import authRoutes from './authRoutes.js';
import propertyRoutes from './propertyRoutes.js';
import adminRoutes from './adminRoutes.js';
import leaseRoutes from './leaseRoutes.js';
import paymentRoutes from './paymentRoutes.js';
import maintenanceRoutes from './maintenanceRoutes.js';
import reportRoutes from './reportRoutes.js';
import analyticsRoutes from './analyticsRoutes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ success: true, service: 'ledgerrent-api', timestamp: new Date().toISOString() });
});

router.use('/auth', authRoutes);
router.use('/properties', propertyRoutes);
router.use('/admin', adminRoutes);
router.use('/leases', leaseRoutes);
router.use('/payments', paymentRoutes);
router.use('/maintenance', maintenanceRoutes);
router.use('/reports', reportRoutes);
router.use('/analytics', analyticsRoutes);

export default router;
