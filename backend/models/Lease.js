import mongoose from 'mongoose';

const LEASE_STATUSES = ['active', 'pending', 'expired', 'terminated'];

const leaseSchema = new mongoose.Schema(
  {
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
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
      validate: {
        validator(val) {
          return !this.startDate || val > this.startDate;
        },
        message: 'End date must be after start date',
      },
    },
    monthlyRent: {
      type: Number,
      required: true,
      min: 1,
    },
    securityDeposit: {
      type: Number,
      default: 0,
      min: 0,
    },
    dueDay: {
      type: Number,
      default: 1,
      min: 1,
      max: 28,
    },
    status: {
      type: String,
      enum: LEASE_STATUSES,
      default: 'active',
      index: true,
    },
    terms: {
      type: String,
      trim: true,
      maxlength: 3000,
      default: 'Standard residential lease agreement. Rent due on the designated day each month.',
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

leaseSchema.index({ status: 1, endDate: 1 });

export const Lease = mongoose.model('Lease', leaseSchema);
export { LEASE_STATUSES };
