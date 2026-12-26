export type UserRole = 'admin' | 'landlord' | 'tenant';

export interface UserDoc {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface PropertyAddress {
  street: string;
  neighborhood?: string;
  city: string;
  state?: string;
  postalCode?: string;
}

export type PropertyType = 'apartment' | 'house' | 'studio' | 'townhouse' | 'loft' | 'commercial';
export type FurnishingType = 'furnished' | 'semi-furnished' | 'unfurnished';
export type VerificationStatus = 'pending' | 'verified' | 'rejected';

export interface PropertyDoc {
  _id: string;
  title: string;
  description: string;
  address: PropertyAddress;
  location: {
    type: 'Point';
    coordinates: [number, number]; // [lng, lat]
  };
  propertyType: PropertyType;
  furnishing: FurnishingType;
  rent: number;
  deposit: number;
  bedrooms: number;
  bathrooms: number;
  areaSqFt: number;
  amenities: string[];
  images: string[];
  landlord: string | Pick<UserDoc, '_id' | 'name' | 'email' | 'phone'>;
  isAvailable: boolean;
  isVerified: boolean;
  verificationStatus: VerificationStatus;
  verificationNote?: string;
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface LeaseDoc {
  _id: string;
  property: string | Pick<PropertyDoc, '_id' | 'title' | 'address' | 'propertyType' | 'rent'>;
  landlord: string | Pick<UserDoc, '_id' | 'name' | 'email'>;
  tenant: string | Pick<UserDoc, '_id' | 'name' | 'email'>;
  startDate: string;
  endDate: string;
  monthlyRent: number;
  securityDeposit: number;
  dueDay: number;
  status: 'active' | 'pending' | 'expired' | 'terminated';
  terms: string;
  createdAt: string;
}

export type PaymentStatus = 'pending' | 'paid' | 'overdue' | 'partial';
export type PaymentMethod = 'bank_transfer' | 'ach' | 'card' | 'check' | 'cash';

export interface PaymentDoc {
  _id: string;
  lease: string;
  property: string | Pick<PropertyDoc, '_id' | 'title' | 'address'>;
  landlord: string | Pick<UserDoc, '_id' | 'name' | 'email'>;
  tenant: string | Pick<UserDoc, '_id' | 'name' | 'email'>;
  forMonth: string;
  amount: number;
  dueDate: string;
  paidAt?: string | null;
  status: PaymentStatus;
  method: PaymentMethod;
  reference?: string;
  receiptNumber?: string;
  reminderSentAt?: string | null;
  notes?: string;
  createdAt: string;
}

export type TicketCategory = 'plumbing' | 'electrical' | 'hvac' | 'appliance' | 'structural' | 'other';
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface MaintenanceTicketDoc {
  _id: string;
  property: string | Pick<PropertyDoc, '_id' | 'title' | 'address'>;
  lease?: string | null;
  tenant: string | Pick<UserDoc, '_id' | 'name' | 'email'>;
  landlord: string | Pick<UserDoc, '_id' | 'name' | 'email'>;
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  assignedTo?: string;
  resolutionNotes?: string;
  resolvedAt?: string | null;
  createdAt: string;
}

export type ReportTargetType = 'property' | 'user' | 'lease' | 'payment';
export type ReportStatus = 'open' | 'investigating' | 'resolved' | 'dismissed';

export interface ReportDoc {
  _id: string;
  reporter: string | Pick<UserDoc, '_id' | 'name' | 'email' | 'role'>;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  details?: string;
  status: ReportStatus;
  resolutionNote?: string;
  resolvedBy?: string | Pick<UserDoc, '_id' | 'name' | 'email'> | null;
  resolvedAt?: string | null;
  createdAt: string;
}

export interface AuditLogDoc {
  _id: string;
  actor?: string | null;
  actorEmail: string;
  actorRole: string;
  action: 'create' | 'update' | 'delete' | 'verify' | 'reject' | 'login' | 'resolve' | 'export' | 'job';
  collectionName: string;
  documentId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  createdAt: string;
}

export type AllowedCollection =
  | 'users'
  | 'properties'
  | 'leases'
  | 'payments'
  | 'maintenancetickets'
  | 'reports'
  | 'auditlogs';

export interface AnalyticsSummary {
  properties: {
    total: number;
    verified: number;
    pendingVerification: number;
    occupied: number;
    occupancyRate: number;
    averageRent: number;
  };
  revenue: {
    collected: number;
    pending: number;
    overdue: number;
    overdueCount: number;
  };
  activeLeases: number;
  tickets: {
    open: number;
    inProgress: number;
    resolved: number;
  };
  openReports: number;
  monthlySeries: Array<{
    month: string;
    collected: number;
    outstanding: number;
  }>;
}

export interface PropertySearchParams {
  lat?: number | '';
  lng?: number | '';
  radius?: number;
  minRent?: number | '';
  maxRent?: number | '';
  propertyType?: string;
  furnishing?: string;
  amenities?: string[];
  q?: string;
  sortBy?: string;
  page?: number;
  limit?: number;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface DbExplorerResponse {
  collection: AllowedCollection;
  data: Record<string, unknown>[];
  counts: Record<AllowedCollection, number>;
  pagination: Pagination;
}
