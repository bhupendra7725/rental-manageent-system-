import mongoose from 'mongoose';

const PAYMENT_STATUSES = ['pending', 'paid', 'overdue', 'partial'];
const PAYMENT_METHODS = ['bank_transfer', 'ach', 'card', 'check', 'cash'];

const paymentSchema = new mongoose.Schema(
  {
    lease: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lease',
      required: true,
      index: true,
    },
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
      index: true,
    },
    landlord: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tenant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    forMonth: {
      type: String,
      required: true,
      trim: true,
      match: [/^\d{4}-\d{2}$/, 'forMonth must use YYYY-MM format'],
    },
    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    dueDate: {
      type: Date,
      required: true,
      index: true,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'pending',
      index: true,
    },
    method: {
      type: String,
      enum: PAYMENT_METHODS,
      default: 'bank_transfer',
    },
    reference: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    receiptNumber: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    reminderSentAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

paymentSchema.index({ status: 1, dueDate: 1 });
paymentSchema.index({ forMonth: 1, status: 1 });

export const Payment = mongoose.model('Payment', paymentSchema);
export { PAYMENT_STATUSES, PAYMENT_METHODS };
