import {
  MaintenanceTicket,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from '../models/MaintenanceTicket.js';
import { Property } from '../models/Property.js';
import { ApiError, asyncHandler } from '../utils/apiError.js';
import { logAuditEvent } from '../utils/audit.js';
import { asString, isValidObjectId } from '../utils/validators.js';

export const listTickets = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.role === 'landlord') filter.landlord = req.user._id;
  if (req.user.role === 'tenant') filter.tenant = req.user._id;
  if (req.query.status && TICKET_STATUSES.includes(asString(req.query.status))) {
    filter.status = asString(req.query.status);
  }

  const tickets = await MaintenanceTicket.find(filter)
    .populate('property', 'title address')
    .populate('tenant', 'name email')
    .populate('landlord', 'name email')
    .sort({ createdAt: -1 })
    .lean();

  res.json({ success: true, data: tickets });
});

export const createTicket = asyncHandler(async (req, res) => {
  const propertyId = asString(req.body?.propertyId || req.body?.property);
  const title = asString(req.body?.title);
  const description = asString(req.body?.description);

  if (!isValidObjectId(propertyId) || !title || !description) {
    throw new ApiError(400, 'Valid propertyId, title, and description are required.');
  }

  const property = await Property.findById(propertyId);
  if (!property) throw new ApiError(404, 'Property not found.');

  const category = TICKET_CATEGORIES.includes(asString(req.body?.category).toLowerCase())
    ? asString(req.body.category).toLowerCase()
    : 'other';
  const priority = TICKET_PRIORITIES.includes(asString(req.body?.priority).toLowerCase())
    ? asString(req.body.priority).toLowerCase()
    : 'medium';

  const ticket = await MaintenanceTicket.create({
    property: property._id,
    lease: isValidObjectId(req.body?.leaseId) ? req.body.leaseId : null,
    tenant: req.user._id,
    landlord: property.landlord,
    title,
    description,
    category,
    priority,
    status: 'open',
  });

  await logAuditEvent({
    actor: req.user,
    action: 'create',
    collectionName: 'maintenancetickets',
    documentId: ticket._id,
    summary: `Opened ${priority} maintenance ticket "${ticket.title}"`,
    metadata: { category, priority, propertyId },
    req,
  });

  res.status(201).json({ success: true, data: ticket });
});

export const updateTicket = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new ApiError(400, 'Invalid ticket ID.');

  const ticket = await MaintenanceTicket.findById(id);
  if (!ticket) throw new ApiError(404, 'Maintenance ticket not found.');

  const isParty =
    req.user.role === 'admin' ||
    String(ticket.landlord) === String(req.user._id) ||
    String(ticket.tenant) === String(req.user._id);

  if (!isParty) {
    throw new ApiError(403, 'Not authorized to update this maintenance ticket.');
  }

  if (req.body?.status) {
    const nextStatus = asString(req.body.status).toLowerCase();
    if (!TICKET_STATUSES.includes(nextStatus)) {
      throw new ApiError(400, `Status must be one of: ${TICKET_STATUSES.join(', ')}`);
    }
    ticket.status = nextStatus;
    if (nextStatus === 'resolved' || nextStatus === 'closed') {
      ticket.resolvedAt = new Date();
    }
  }

  if (req.body?.assignedTo !== undefined && req.user.role !== 'tenant') {
    ticket.assignedTo = asString(req.body.assignedTo);
  }
  if (req.body?.resolutionNotes !== undefined && req.user.role !== 'tenant') {
    ticket.resolutionNotes = asString(req.body.resolutionNotes);
  }

  await ticket.save();

  await logAuditEvent({
    actor: req.user,
    action: 'update',
    collectionName: 'maintenancetickets',
    documentId: ticket._id,
    summary: `Updated ticket "${ticket.title}" to ${ticket.status}`,
    metadata: { status: ticket.status, assignedTo: ticket.assignedTo },
    req,
  });

  res.json({ success: true, data: ticket });
});
