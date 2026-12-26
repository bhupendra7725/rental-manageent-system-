import mongoose from 'mongoose';

const PROPERTY_TYPES = ['apartment', 'house', 'studio', 'townhouse', 'loft', 'commercial'];
const FURNISHING_TYPES = ['furnished', 'semi-furnished', 'unfurnished'];
const VERIFICATION_STATUSES = ['pending', 'verified', 'rejected'];

const propertySchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Property title is required'],
      trim: true,
      maxlength: 140,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    address: {
      street: { type: String, required: true, trim: true },
      neighborhood: { type: String, trim: true, default: '' },
      city: { type: String, required: true, trim: true, index: true },
      state: { type: String, trim: true, default: '' },
      postalCode: { type: String, trim: true, default: '' },
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        required: true,
        default: 'Point',
      },
      // GeoJSON coordinate order: [longitude, latitude]
      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator(coords) {
            return (
              Array.isArray(coords) &&
              coords.length === 2 &&
              Number.isFinite(coords[0]) &&
              Number.isFinite(coords[1]) &&
              coords[0] >= -180 &&
              coords[0] <= 180 &&
              coords[1] >= -90 &&
              coords[1] <= 90
            );
          },
          message: 'Location coordinates must be [lng, lat] within valid ranges',
        },
      },
    },
    propertyType: {
      type: String,
      enum: PROPERTY_TYPES,
      required: true,
      index: true,
    },
    furnishing: {
      type: String,
      enum: FURNISHING_TYPES,
      default: 'unfurnished',
      index: true,
    },
    rent: {
      type: Number,
      required: [true, 'Monthly rent is required'],
      min: [1, 'Rent must be positive'],
      index: true,
    },
    deposit: {
      type: Number,
      min: 0,
      default: 0,
    },
    bedrooms: {
      type: Number,
      min: 0,
      default: 1,
    },
    bathrooms: {
      type: Number,
      min: 0,
      default: 1,
    },
    areaSqFt: {
      type: Number,
      min: 50,
      default: 600,
    },
    amenities: {
      type: [String],
      default: [],
      set: (values) =>
        Array.isArray(values)
          ? [...new Set(values.map((v) => String(v).trim().toLowerCase()).filter(Boolean))]
          : [],
    },
    images: {
      type: [String],
      default: [],
    },
    landlord: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    isAvailable: {
      type: Boolean,
      default: true,
      index: true,
    },
    isVerified: {
      type: Boolean,
      default: false,
      index: true,
    },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'pending',
      index: true,
    },
    verificationNote: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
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

propertySchema.index({ location: '2dsphere' });
propertySchema.index({ isVerified: 1, isAvailable: 1, rent: 1 });
propertySchema.index({ title: 'text', description: 'text', 'address.city': 'text', 'address.neighborhood': 'text' });

export const Property = mongoose.model('Property', propertySchema);
export { PROPERTY_TYPES, FURNISHING_TYPES, VERIFICATION_STATUSES };
