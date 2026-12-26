import { Lease } from '../models/Lease.js';
import { Property } from '../models/Property.js';
import { User } from '../models/User.js';
import { ApiError, asyncHandler } from '../utils/apiError.js';
import { logAuditEvent } from '../utils/audit.js';
import { streamLeasePdf } from '../utils/pdfGenerator.js';
import { asNumber, asString, isValidObjectId } from '../utils/validators.js';

export const listLeases = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.role === 'landlord') filter.landlord = req.user._id;
  if (req.user.role === 'tenant') filter.tenant = req.user._id;

  const leases = await Lease.find(filter)
    .populate('property', 'title address propertyType rent')
    .populate('landlord', 'name email')
    .populate('tenant', 'name email')
    .sort({ createdAt: -1 })
    .lean();

  res.json({ success: true, data: leases });
});

export const createLease = asyncHandler(async (req, res) => {
  const propertyId = asString(req.body?.propertyId || req.body?.property);
  const tenantId = asString(req.body?.tenantId || req.body?.tenant);
  const startDate = new Date(req.body?.startDate);
  const endDate = new Date(req.body?.endDate);

  if (!isValidObjectId(propertyId) || !isValidObjectId(tenantId)) {
    throw new ApiError(400, 'Valid propertyId and tenantId are required.');
  }
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) {
    throw new ApiError(400, 'Valid startDate and endDate (after startDate) are required.');
  }

  const [property, tenant] = await Promise.all([
    Property.findById(propertyId),
    User.findById(tenantId).select('-password'),
  ]);

  if (!property) throw new ApiError(404, 'Property not found.');
  if (!tenant) throw new ApiError(404, 'Tenant account not found.');

  if (req.user.role !== 'admin' && String(property.landlord) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only issue leases for properties you own.');
  }

  const monthlyRent = asNumber(req.body?.monthlyRent, property.rent);
  const securityDeposit = asNumber(req.body?.securityDeposit, property.deposit);
  const dueDay = Math.min(28, Math.max(1, Math.round(asNumber(req.body?.dueDay, 1))));

  const lease = await Lease.create({
    property: property._id,
    landlord: property.landlord,
    tenant: tenant._id,
    startDate,
    endDate,
    monthlyRent,
    securityDeposit,
    dueDay,
    status: 'active',
    terms: asString(req.body?.terms) || undefined,
  });

  property.isAvailable = false;
  await property.save();

  await logAuditEvent({
    actor: req.user,
    action: 'create',
    collectionName: 'leases',
    documentId: lease._id,
    summary: `Created active lease for "${property.title}" with ${tenant.email}`,
    metadata: { monthlyRent, startDate: lease.startDate, endDate: lease.endDate },
    req,
  });

  res.status(201).json({ success: true, data: lease });
});

export const updateLeaseStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new ApiError(400, 'Invalid lease ID.');

  const lease = await Lease.findById(id);
  if (!lease) throw new ApiError(404, 'Lease not found.');

  if (req.user.role !== 'admin' && String(lease.landlord) !== String(req.user._id)) {
    throw new ApiError(403, 'Not authorized to modify this lease.');
  }

  const status = asString(req.body?.status).toLowerCase();
  if (!['active', 'pending', 'expired', 'terminated'].includes(status)) {
    throw new ApiError(400, 'Invalid lease status.');
  }

  lease.status = status;
  await lease.save();

  if (status === 'terminated' || status === 'expired') {
    await Property.findByIdAndUpdate(lease.property, { isAvailable: true });
  }

  await logAuditEvent({
    actor: req.user,
    action: 'update',
    collectionName: 'leases',
    documentId: lease._id,
    summary: `Updated lease ${String(lease._id).slice(-6)} status to ${status}`,
    req,
  });

  res.json({ success: true, data: lease });
});

export const downloadLeasePdf = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new ApiError(400, 'Invalid lease ID.');

  const lease = await Lease.findById(id)
    .populate('property', 'title address')
    .populate('landlord', 'name email')
    .populate('tenant', 'name email')
    .lean();

  if (!lease) throw new ApiError(404, 'Lease not found.');

  const isParty =
    req.user.role === 'admin' ||
    String(lease.landlord?._id) === String(req.user._id) ||
    String(lease.tenant?._id) === String(req.user._id);

  if (!isParty) {
    throw new ApiError(403, 'You do not have access to this lease document.');
  }

  streamLeasePdf(res, lease);
});
