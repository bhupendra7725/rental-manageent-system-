import { Router } from 'express';
import {
  createProperty,
  deleteProperty,
  getPropertyById,
  listMyProperties,
  searchProperties,
  updateProperty,
} from '../controllers/propertyController.js';
import { authorizeRoles, protect } from '../middleware/auth.js';

const router = Router();

// Public smart geo-spatial search (enforces isVerified: true and isAvailable: true)
router.get('/search', searchProperties);

router.get('/mine', protect, authorizeRoles('landlord', 'admin'), listMyProperties);
router.get('/:id', getPropertyById);
router.post('/', protect, authorizeRoles('landlord', 'admin'), createProperty);
router.patch('/:id', protect, authorizeRoles('landlord', 'admin'), updateProperty);
router.delete('/:id', protect, authorizeRoles('landlord', 'admin'), deleteProperty);

export default router;
