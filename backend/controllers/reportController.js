import { Report, REPORT_TARGET_TYPES } from '../models/Report.js';
import { ApiError, asyncHandler } from '../utils/apiError.js';
import { logAuditEvent } from '../utils/audit.js';
import { asString } from '../utils/validators.js';

export const listReports = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { reporter: req.user._id };
  const reports = await Report.find(filter)
    .populate('reporter', 'name email role')
    .populate('resolvedBy', 'name email')
    .sort({ createdAt: -1 })
    .lean();

  res.json({ success: true, data: reports });
});

export const createReport = asyncHandler(async (req, res) => {
  const targetType = asString(req.body?.targetType).toLowerCase();
  const targetId = asString(req.body?.targetId);
  const reason = asString(req.body?.reason);
  const details = asString(req.body?.details);

  if (!REPORT_TARGET_TYPES.includes(targetType)) {
    throw new ApiError(400, `targetType must be one of: ${REPORT_TARGET_TYPES.join(', ')}`);
  }
  if (!targetId || !reason) {
    throw new ApiError(400, 'targetId and reason are required.');
  }

  const report = await Report.create({
    reporter: req.user._id,
    targetType,
    targetId,
    reason,
    details,
    status: 'open',
  });

  await logAuditEvent({
    actor: req.user,
    action: 'create',
    collectionName: 'reports',
    documentId: report._id,
    summary: `Filed ${targetType} report: ${reason}`,
    metadata: { targetType, targetId },
    req,
  });

  res.status(201).json({ success: true, data: report });
});
