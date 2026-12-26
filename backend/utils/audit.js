import { AuditLog } from '../models/AuditLog.js';

const REDACTED_KEYS = new Set(['password', 'token', 'secret', 'authorization', '__v']);

function sanitizeMetadata(input) {
  if (!input || typeof input !== 'object') return {};
  const output = {};
  for (const [key, value] of Object.entries(input)) {
    if (REDACTED_KEYS.has(key.toLowerCase())) continue;
    output[key] = value;
  }
  return output;
}

export async function logAuditEvent({
  actor = null,
  action,
  collectionName,
  documentId = '',
  summary,
  metadata = {},
  req = null,
}) {
  try {
    await AuditLog.create({
      actor: actor?._id || null,
      actorEmail: actor?.email || 'system',
      actorRole: actor?.role || 'system',
      action,
      collectionName,
      documentId: String(documentId || ''),
      summary,
      metadata: sanitizeMetadata(metadata),
      ipAddress: req?.ip || req?.socket?.remoteAddress || '',
    });
  } catch (err) {
    console.error('[audit] Failed to persist audit entry:', err.message);
  }
}
