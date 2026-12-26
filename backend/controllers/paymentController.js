import { Payment, PAYMENT_METHODS, PAYMENT_STATUSES } from '../models/Payment.js';
import { Lease } from '../models/Lease.js';
import { ApiError, asyncHandler } from '../utils/apiError.js';
import { logAuditEvent } from '../utils/audit.js';
import { streamReceiptPdf } from '../utils/pdfGenerator.js';
import { asNumber, asString, isValidObjectId } from '../utils/validators.js';

function generateReceiptNumber() {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `RCT-${stamp}-${rand}`;
}

export const listPayments = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.role === 'landlord') filter.landlord = req.user._id;
  if (req.user.role === 'tenant') filter.tenant = req.user._id;
  if (req.query.status && PAYMENT_STATUSES.includes(asString(req.query.status))) {
    filter.status = asString(req.query.status);
  }

  const payments = await Payment.find(filter)
    .populate('property', 'title address')
    .populate('landlord', 'name email')
    .populate('tenant', 'name email')
    .sort({ dueDate: -1 })
    .lean();

  res.json({ success: true, data: payments });
});

export const createPayment = asyncHandler(async (req, res) => {
  const leaseId = asString(req.body?.leaseId || req.body?.lease);
  if (!isValidObjectId(leaseId)) throw new ApiError(400, 'Valid leaseId is required.');

  const lease = await Lease.findById(leaseId);
  if (!lease) throw new ApiError(404, 'Lease not found.');

  if (req.user.role !== 'admin' && String(lease.landlord) !== String(req.user._id)) {
    throw new ApiError(403, 'Not authorized to record payments for this lease.');
  }

  const forMonth = asString(req.body?.forMonth, new Date().toISOString().slice(0, 7));
  if (!/^\d{4}-\d{2}$/.test(forMonth)) {
    throw new ApiError(400, 'forMonth must use YYYY-MM format.');
  }

  const amount = asNumber(req.body?.amount, lease.monthlyRent);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new ApiError(400, 'Amount must be greater than zero.');
  }

  const statusRaw = asString(req.body?.status, 'paid').toLowerCase();
  const status = PAYMENT_STATUSES.includes(statusRaw) ? statusRaw : 'pending';
  const methodRaw = asString(req.body?.method, 'bank_transfer').toLowerCase();
  const method = PAYMENT_METHODS.includes(methodRaw) ? methodRaw : 'bank_transfer';
  const dueDate = req.body?.dueDate ? new Date(req.body.dueDate) : new Date(`${forMonth}-0${Math.min(9, lease.dueDay || 1)}`);

  const payment = await Payment.create({
    lease: lease._id,
    property: lease.property,
    landlord: lease.landlord,
    tenant: lease.tenant,
    forMonth,
    amount,
    dueDate,
    status,
    method,
    reference: asString(req.body?.reference),
    notes: asString(req.body?.notes),
    paidAt: status === 'paid' ? new Date() : null,
    receiptNumber: status === 'paid' ? generateReceiptNumber() : '',
  });

  await logAuditEvent({
    actor: req.user,
    action: 'create',
    collectionName: 'payments',
    documentId: payment._id,
    summary: `Recorded ${status} payment of $${amount} for ${forMonth}`,
    metadata: { forMonth, amount, status, method },
    req,
  });

  res.status(201).json({ success: true, data: payment });
});

export const markPaymentPaid = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new ApiError(400, 'Invalid payment ID.');

  const payment = await Payment.findById(id);
  if (!payment) throw new ApiError(404, 'Payment not found.');

  const canAct =
    req.user.role === 'admin' ||
    String(payment.landlord) === String(req.user._id) ||
    String(payment.tenant) === String(req.user._id);

  if (!canAct) {
    throw new ApiError(403, 'Not authorized to update this payment.');
  }

  payment.status = 'paid';
  payment.paidAt = new Date();
  if (!payment.receiptNumber) payment.receiptNumber = generateReceiptNumber();
  if (req.body?.method && PAYMENT_METHODS.includes(asString(req.body.method))) {
    payment.method = asString(req.body.method);
  }
  if (req.body?.reference) payment.reference = asString(req.body.reference);
  await payment.save();

  await logAuditEvent({
    actor: req.user,
    action: 'update',
    collectionName: 'payments',
    documentId: payment._id,
    summary: `Marked payment ${payment.receiptNumber} ($${payment.amount}) as paid`,
    metadata: { receiptNumber: payment.receiptNumber, method: payment.method },
    req,
  });

  res.json({ success: true, data: payment });
});

export const downloadReceiptPdf = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new ApiError(400, 'Invalid payment ID.');

  const payment = await Payment.findById(id)
    .populate('property', 'title address')
    .populate('landlord', 'name email')
    .populate('tenant', 'name email')
    .lean();

  if (!payment) throw new ApiError(404, 'Payment not found.');

  const isParty =
    req.user.role === 'admin' ||
    String(payment.landlord?._id) === String(req.user._id) ||
    String(payment.tenant?._id) === String(req.user._id);

  if (!isParty) {
    throw new ApiError(403, 'You do not have access to this receipt.');
  }

  streamReceiptPdf(res, payment);
});
