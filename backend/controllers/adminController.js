import { User, USER_ROLES } from '../models/User.js';
import { Property } from '../models/Property.js';
import { Lease } from '../models/Lease.js';
import { Payment } from '../models/Payment.js';
import { MaintenanceTicket } from '../models/MaintenanceTicket.js';
import { Report, REPORT_STATUSES } from '../models/Report.js';
import { AuditLog } from '../models/AuditLog.js';
import { ApiError, asyncHandler } from '../utils/apiError.js';
import { logAuditEvent } from '../utils/audit.js';
import { documentsToCsv } from '../utils/csv.js';
import {
  asString,
  clampInt,
  escapeRegex,
  isValidObjectId,
  parseDateBoundary,
} from '../utils/validators.js';

const COLLECTION_ALLOWLIST = Object.freeze({
  users: { model: User, searchFields: ['name', 'email', 'role'], exclude: '-password -__v' },
  properties: { model: Property, searchFields: ['title', 'address.city', 'address.street', 'verificationStatus'], exclude: '-__v' },
  leases: { model: Lease, searchFields: ['status', 'terms'], exclude: '-__v' },
  payments: { model: Payment, searchFields: ['forMonth', 'status', 'receiptNumber', 'reference'], exclude: '-__v' },
  maintenancetickets: { model: MaintenanceTicket, searchFields: ['title', 'category', 'priority', 'status'], exclude: '-__v' },
  reports: { model: Report, searchFields: ['targetType', 'reason', 'status'], exclude: '-__v' },
  auditlogs: { model: AuditLog, searchFields: ['actorEmail', 'action', 'collectionName', 'summary'], exclude: '-__v' },
});

export const getPendingProperties = asyncHandler(async (req, res) => {
  const status = asString(req.query.status, 'pending');
  const filter = ['pending', 'verified', 'rejected'].includes(status)
    ? { verificationStatus: status }
    : {};

  const properties = await Property.find(filter)
    .populate('landlord', 'name email phone')
    .sort({ createdAt: -1 })
    .lean();

  res.json({ success: true, data: properties });
});

export const verifyProperty = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid property ID.');
  }

  const decision = asString(req.body?.status ?? req.body?.action).toLowerCase();
  const note = asString(req.body?.note ?? req.body?.verificationNote);

  if (!['verified', 'approve', 'approved', 'rejected', 'reject'].includes(decision)) {
    throw new ApiError(400, 'Provide status: "verified" (or "approve") or "rejected" (or "reject").');
  }

  const isApprove = decision === 'verified' || decision === 'approve' || decision === 'approved';
  const property = await Property.findById(id);
  if (!property) {
    throw new ApiError(404, 'Property not found.');
  }

  property.isVerified = isApprove;
  property.verificationStatus = isApprove ? 'verified' : 'rejected';
  property.verificationNote = note || (isApprove ? 'Approved by admin review.' : 'Rejected during review.');
  property.verifiedBy = req.user._id;
  property.verifiedAt = new Date();
  await property.save();

  await logAuditEvent({
    actor: req.user,
    action: isApprove ? 'verify' : 'reject',
    collectionName: 'properties',
    documentId: property._id,
    summary: `${isApprove ? 'Verified' : 'Rejected'} property "${property.title}"`,
    metadata: { verificationStatus: property.verificationStatus, note: property.verificationNote },
    req,
  });

  res.json({ success: true, data: property });
});

export const listUsers = asyncHandler(async (_req, res) => {
  const users = await User.find().select('-password').sort({ createdAt: -1 }).lean();
  res.json({ success: true, data: users });
});

export const updateUserAccess = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid user ID.');
  }

  const user = await User.findById(id).select('-password');
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  if (req.body?.role !== undefined) {
    const role = asString(req.body.role).toLowerCase();
    if (!USER_ROLES.includes(role)) {
      throw new ApiError(400, `Role must be one of: ${USER_ROLES.join(', ')}`);
    }
    user.role = role;
  }

  if (req.body?.isActive !== undefined) {
    if (String(user._id) === String(req.user._id) && req.body.isActive === false) {
      throw new ApiError(400, 'Admins cannot deactivate their own active session account.');
    }
    user.isActive = Boolean(req.body.isActive);
  }

  await user.save();

  await logAuditEvent({
    actor: req.user,
    action: 'update',
    collectionName: 'users',
    documentId: user._id,
    summary: `Updated user access for ${user.email} (role=${user.role}, active=${user.isActive})`,
    metadata: { role: user.role, isActive: user.isActive },
    req,
  });

  res.json({ success: true, data: user });
});

export const resolveReport = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid report ID.');
  }

  const report = await Report.findById(id);
  if (!report) {
    throw new ApiError(404, 'Report not found.');
  }

  const nextStatus = asString(req.body?.status, 'resolved').toLowerCase();
  if (!REPORT_STATUSES.includes(nextStatus)) {
    throw new ApiError(400, `Status must be one of: ${REPORT_STATUSES.join(', ')}`);
  }

  report.status = nextStatus;
  report.resolutionNote = asString(req.body?.resolutionNote);
  report.resolvedBy = req.user._id;
  report.resolvedAt = ['resolved', 'dismissed'].includes(nextStatus) ? new Date() : null;
  await report.save();

  await logAuditEvent({
    actor: req.user,
    action: 'resolve',
    collectionName: 'reports',
    documentId: report._id,
    summary: `Marked report ${String(report._id).slice(-6)} as ${nextStatus}`,
    metadata: { targetType: report.targetType, targetId: report.targetId, resolutionNote: report.resolutionNote },
    req,
  });

  res.json({ success: true, data: report });
});

export const getAuditLogs = asyncHandler(async (req, res) => {
  const page = clampInt(req.query.page, { min: 1, max: 1000, fallback: 1 });
  const limit = clampInt(req.query.limit, { min: 1, max: 100, fallback: 25 });
  const filter = {};

  if (req.query.collection) {
    filter.collectionName = asString(req.query.collection).toLowerCase();
  }
  if (req.query.action) {
    filter.action = asString(req.query.action).toLowerCase();
  }

  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    AuditLog.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: items,
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  });
});

export const exploreCollection = asyncHandler(async (req, res) => {
  const collectionKey = asString(req.params.collection).toLowerCase();
  const entry = Object.prototype.hasOwnProperty.call(COLLECTION_ALLOWLIST, collectionKey)
    ? COLLECTION_ALLOWLIST[collectionKey]
    : null;

  if (!entry) {
    throw new ApiError(
      400,
      `Collection "${collectionKey}" is not allowed. Allowed: ${Object.keys(COLLECTION_ALLOWLIST).join(', ')}`
    );
  }

  const page = clampInt(req.query.page, { min: 1, max: 1000, fallback: 1 });
  const limit = clampInt(req.query.limit, { min: 1, max: 200, fallback: 25 });
  const search = asString(req.query.q);
  const fromDate = parseDateBoundary(req.query.from, false);
  const toDate = parseDateBoundary(req.query.to, true);
  const exportFormat = asString(req.query.export).toLowerCase();

  const filter = {};
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = entry.searchFields.map((field) => ({ [field]: pattern }));
  }

  if (fromDate || toDate) {
    filter.createdAt = {};
    if (fromDate) filter.createdAt.$gte = fromDate;
    if (toDate) filter.createdAt.$lte = toDate;
  }

  if (exportFormat === 'csv' || exportFormat === 'json') {
    const docs = await entry.model.find(filter).select(entry.exclude).sort({ createdAt: -1 }).limit(1000).lean();

    await logAuditEvent({
      actor: req.user,
      action: 'export',
      collectionName: collectionKey,
      summary: `Exported ${docs.length} document(s) from ${collectionKey} as ${exportFormat.toUpperCase()}`,
      metadata: { count: docs.length, format: exportFormat },
      req,
    });

    if (exportFormat === 'csv') {
      const csv = documentsToCsv(docs);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${collectionKey}-export.csv"`);
      return res.send(csv);
    }

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${collectionKey}-export.json"`);
    return res.send(JSON.stringify({ collection: collectionKey, count: docs.length, data: docs }, null, 2));
  }

  const [docs, total, collectionCounts] = await Promise.all([
    entry.model
      .find(filter)
      .select(entry.exclude)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    entry.model.countDocuments(filter),
    Promise.all(
      Object.entries(COLLECTION_ALLOWLIST).map(async ([name, meta]) => [name, await meta.model.estimatedDocumentCount()])
    ),
  ]);

  res.json({
    success: true,
    collection: collectionKey,
    data: docs,
    counts: Object.fromEntries(collectionCounts),
    pagination: {
      page,
      limit,
      total,
      pages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

export { COLLECTION_ALLOWLIST };
