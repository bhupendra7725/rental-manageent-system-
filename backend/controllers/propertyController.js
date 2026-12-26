import { Property, PROPERTY_TYPES, FURNISHING_TYPES } from '../models/Property.js';
import { ApiError, asyncHandler } from '../utils/apiError.js';
import { logAuditEvent } from '../utils/audit.js';
import {
  asNumber,
  asString,
  clampInt,
  escapeRegex,
  isValidCoordinatePair,
  isValidObjectId,
  parseCsvList,
  safeImageUrl,
} from '../utils/validators.js';

const EARTH_RADIUS_KM = 6378.1;

function parseLocationPayload(body) {
  let lng = asNumber(body?.lng ?? body?.longitude);
  let lat = asNumber(body?.lat ?? body?.latitude);

  if (body?.location?.coordinates && Array.isArray(body.location.coordinates)) {
    lng = asNumber(body.location.coordinates[0]);
    lat = asNumber(body.location.coordinates[1]);
  }

  if (!isValidCoordinatePair(lng, lat)) {
    throw new ApiError(400, 'Valid GeoJSON coordinates [lng, lat] or lat/lng fields are required.');
  }

  return { type: 'Point', coordinates: [lng, lat] };
}

export const searchProperties = asyncHandler(async (req, res) => {
  const {
    lat,
    lng,
    radius = 10,
    minRent,
    maxRent,
    propertyType,
    furnishing,
    amenities,
    q,
    sortBy = 'newest',
    page = 1,
    limit = 12,
  } = req.query;

  // Enforce public visibility rules strictly on server
  const filter = {
    isVerified: true,
    isAvailable: true,
  };

  const parsedLat = asNumber(lat);
  const parsedLng = asNumber(lng);
  const parsedRadius = Math.min(Math.max(asNumber(radius, 10), 0.5), 250);

  if (lat !== undefined && lng !== undefined && lat !== '' && lng !== '') {
    if (!isValidCoordinatePair(parsedLng, parsedLat)) {
      throw new ApiError(400, 'Invalid lat/lng coordinates for geo search.');
    }
    filter.location = {
      $geoWithin: {
        $centerSphere: [[parsedLng, parsedLat], parsedRadius / EARTH_RADIUS_KM],
      },
    };
  }

  const min = asNumber(minRent);
  const max = asNumber(maxRent);
  if (Number.isFinite(min) || Number.isFinite(max)) {
    filter.rent = {};
    if (Number.isFinite(min) && min >= 0) filter.rent.$gte = min;
    if (Number.isFinite(max) && max >= 0) filter.rent.$lte = max;
  }

  const cleanType = asString(propertyType).toLowerCase();
  if (cleanType && PROPERTY_TYPES.includes(cleanType)) {
    filter.propertyType = cleanType;
  }

  const cleanFurnishing = asString(furnishing).toLowerCase();
  if (cleanFurnishing && FURNISHING_TYPES.includes(cleanFurnishing)) {
    filter.furnishing = cleanFurnishing;
  }

  const amenityList = parseCsvList(amenities);
  if (amenityList.length > 0) {
    filter.amenities = { $all: amenityList };
  }

  const keyword = asString(q);
  if (keyword) {
    const safePattern = new RegExp(escapeRegex(keyword), 'i');
    filter.$or = [
      { title: safePattern },
      { description: safePattern },
      { 'address.street': safePattern },
      { 'address.neighborhood': safePattern },
      { 'address.city': safePattern },
    ];
  }

  const sortMap = {
    newest: { createdAt: -1 },
    rent_asc: { rent: 1 },
    rent_desc: { rent: -1 },
    area_desc: { areaSqFt: -1 },
  };
  const sort = sortMap[asString(sortBy)] || sortMap.newest;

  const pageNum = clampInt(page, { min: 1, max: 1000, fallback: 1 });
  const limitNum = clampInt(limit, { min: 1, max: 50, fallback: 12 });
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    Property.find(filter)
      .populate('landlord', 'name email phone')
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Property.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: items,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.max(1, Math.ceil(total / limitNum)),
    },
    appliedFilters: {
      isVerified: true,
      isAvailable: true,
      ...(filter.location ? { lat: parsedLat, lng: parsedLng, radiusKm: parsedRadius } : {}),
    },
  });
});

export const listMyProperties = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { landlord: req.user._id };
  const items = await Property.find(filter)
    .populate('landlord', 'name email')
    .sort({ createdAt: -1 })
    .lean();

  res.json({ success: true, data: items });
});

export const getPropertyById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid property ID.');
  }

  const property = await Property.findById(id).populate('landlord', 'name email phone');
  if (!property) {
    throw new ApiError(404, 'Property not found.');
  }

  if (!property.isVerified && req.user?.role !== 'admin' && String(property.landlord?._id) !== String(req.user?._id)) {
    throw new ApiError(403, 'Property is pending verification and not publicly visible.');
  }

  res.json({ success: true, data: property });
});

export const createProperty = asyncHandler(async (req, res) => {
  const title = asString(req.body?.title);
  const rent = asNumber(req.body?.rent);
  const propertyType = asString(req.body?.propertyType).toLowerCase();
  const street = asString(req.body?.address?.street ?? req.body?.street);
  const city = asString(req.body?.address?.city ?? req.body?.city);

  if (!title || !street || !city || !Number.isFinite(rent) || rent <= 0) {
    throw new ApiError(400, 'Title, street, city, and positive monthly rent are required.');
  }

  if (!PROPERTY_TYPES.includes(propertyType)) {
    throw new ApiError(400, `propertyType must be one of: ${PROPERTY_TYPES.join(', ')}`);
  }

  const location = parseLocationPayload(req.body);
  const furnishingRaw = asString(req.body?.furnishing, 'unfurnished').toLowerCase();
  const furnishing = FURNISHING_TYPES.includes(furnishingRaw) ? furnishingRaw : 'unfurnished';

  const rawImages = Array.isArray(req.body?.images) ? req.body.images : [];
  const images = rawImages.map(safeImageUrl).filter(Boolean);

  // Force initial verification flags regardless of client payload
  const property = await Property.create({
    title,
    description: asString(req.body?.description),
    address: {
      street,
      neighborhood: asString(req.body?.address?.neighborhood ?? req.body?.neighborhood),
      city,
      state: asString(req.body?.address?.state ?? req.body?.state),
      postalCode: asString(req.body?.address?.postalCode ?? req.body?.postalCode),
    },
    location,
    propertyType,
    furnishing,
    rent,
    deposit: Math.max(0, asNumber(req.body?.deposit, rent)),
    bedrooms: Math.max(0, asNumber(req.body?.bedrooms, 1)),
    bathrooms: Math.max(0, asNumber(req.body?.bathrooms, 1)),
    areaSqFt: Math.max(50, asNumber(req.body?.areaSqFt, 600)),
    amenities: parseCsvList(req.body?.amenities),
    images,
    landlord: req.user._id,
    isAvailable: req.body?.isAvailable !== false,
    isVerified: false,
    verificationStatus: 'pending',
    verificationNote: '',
  });

  await logAuditEvent({
    actor: req.user,
    action: 'create',
    collectionName: 'properties',
    documentId: property._id,
    summary: `Submitted property "${property.title}" for admin verification`,
    metadata: { city, rent, propertyType, coordinates: location.coordinates },
    req,
  });

  res.status(201).json({ success: true, data: property });
});

export const updateProperty = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid property ID.');
  }

  const property = await Property.findById(id);
  if (!property) {
    throw new ApiError(404, 'Property not found.');
  }

  const isOwner = String(property.landlord) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'You do not have permission to edit this property.');
  }

  if (req.body.title !== undefined) property.title = asString(req.body.title) || property.title;
  if (req.body.description !== undefined) property.description = asString(req.body.description);
  if (req.body.rent !== undefined) {
    const nextRent = asNumber(req.body.rent);
    if (!Number.isFinite(nextRent) || nextRent <= 0) throw new ApiError(400, 'Rent must be positive.');
    property.rent = nextRent;
  }
  if (req.body.deposit !== undefined) property.deposit = Math.max(0, asNumber(req.body.deposit, property.deposit));
  if (req.body.isAvailable !== undefined) property.isAvailable = Boolean(req.body.isAvailable);
  if (req.body.furnishing && FURNISHING_TYPES.includes(asString(req.body.furnishing).toLowerCase())) {
    property.furnishing = asString(req.body.furnishing).toLowerCase();
  }
  if (req.body.amenities !== undefined) {
    property.amenities = parseCsvList(req.body.amenities);
  }
  if (req.body.location || (req.body.lat !== undefined && req.body.lng !== undefined)) {
    property.location = parseLocationPayload(req.body);
  }

  await property.save();

  await logAuditEvent({
    actor: req.user,
    action: 'update',
    collectionName: 'properties',
    documentId: property._id,
    summary: `Updated property "${property.title}"`,
    metadata: { rent: property.rent, isAvailable: property.isAvailable },
    req,
  });

  res.json({ success: true, data: property });
});

export const deleteProperty = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid property ID.');
  }

  const property = await Property.findById(id);
  if (!property) {
    throw new ApiError(404, 'Property not found.');
  }

  const isOwner = String(property.landlord) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'You do not have permission to delete this property.');
  }

  await property.deleteOne();

  await logAuditEvent({
    actor: req.user,
    action: 'delete',
    collectionName: 'properties',
    documentId: property._id,
    summary: `Deleted property "${property.title}"`,
    req,
  });

  res.json({ success: true, message: 'Property deleted.' });
});
