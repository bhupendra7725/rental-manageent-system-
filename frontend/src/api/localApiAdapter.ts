import type {
  AllowedCollection,
  AnalyticsSummary,
  AuditLogDoc,
  DbExplorerResponse,
  LeaseDoc,
  MaintenanceTicketDoc,
  Pagination,
  PaymentDoc,
  PropertyDoc,
  PropertySearchParams,
  ReportDoc,
  UserDoc,
  UserRole,
} from './types';

function makeId(prefix: string): string {
  const hex = Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .padStart(8, '0');
  const ts = Math.floor(Date.now() / 1000)
    .toString(16)
    .padStart(8, '0');
  return `${ts}${prefix.padEnd(8, '0').slice(0, 8)}${hex}`;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function neutralizeCsv(val: unknown): string {
  let str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return '';
  const headers = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  return [
    headers.map(neutralizeCsv).join(','),
    ...rows.map((r) =>
      headers
        .map((h) => {
          const val = r[h];
          return neutralizeCsv(typeof val === 'object' && val !== null ? JSON.stringify(val) : val);
        })
        .join(',')
    ),
  ].join('\r\n');
}

const PROPERTY_IMAGES = {
  loft: '/src/assets/images/prop_loft_interior_1798268681768.jpg',
  townhouse: '/src/assets/images/prop_townhouse_exterior_1798268683358.jpg',
  studio: '/src/assets/images/prop_studio_kitchen_1798268682849.jpg',
  balcony: '/src/assets/images/prop_balcony_flat_1798268683461.jpg',
};

class LocalStore {
  users: UserDoc[];
  properties: PropertyDoc[];
  leases: LeaseDoc[];
  payments: PaymentDoc[];
  maintenancetickets: MaintenanceTicketDoc[];
  reports: ReportDoc[];
  auditlogs: AuditLogDoc[];
  currentUser: UserDoc | null = null;

  constructor() {
    const adminId = '670000000000000000000001';
    const landlordId = '670000000000000000000002';
    const tenantId = '670000000000000000000003';
    const tenant2Id = '670000000000000000000004';

    this.users = [
      {
        _id: adminId,
        name: 'Elena Rostova',
        email: 'admin@ledgerrent.local',
        role: 'admin',
        phone: '+1 415 555 0100',
        isActive: true,
        lastLoginAt: '2026-12-25T16:20:00.000Z',
        createdAt: '2026-01-10T09:00:00.000Z',
      },
      {
        _id: landlordId,
        name: 'Marcus Vance',
        email: 'landlord@ledgerrent.local',
        role: 'landlord',
        phone: '+1 415 555 0142',
        isActive: true,
        lastLoginAt: '2026-12-24T11:05:00.000Z',
        createdAt: '2026-02-04T14:30:00.000Z',
      },
      {
        _id: tenantId,
        name: 'Priya Nair',
        email: 'tenant@ledgerrent.local',
        role: 'tenant',
        phone: '+1 415 555 0188',
        isActive: true,
        lastLoginAt: '2026-12-25T08:15:00.000Z',
        createdAt: '2026-05-18T10:15:00.000Z',
      },
      {
        _id: tenant2Id,
        name: 'Daniel Okafor',
        email: 'daniel.okafor@example.com',
        role: 'tenant',
        phone: '+1 415 555 0194',
        isActive: true,
        lastLoginAt: '2026-12-20T19:40:00.000Z',
        createdAt: '2026-07-02T12:00:00.000Z',
      },
    ];

    this.properties = [
      {
        _id: '671000000000000000000101',
        title: 'SOMA Concrete Corner Loft',
        description: 'Corner industrial loft with floor-to-ceiling steel glazing, pale oak flooring, and dedicated fiber line.',
        address: { street: '742 Harrison St #402', neighborhood: 'SoMa', city: 'San Francisco', state: 'CA', postalCode: '94107' },
        location: { type: 'Point', coordinates: [-122.4005, 37.7812] },
        propertyType: 'loft',
        furnishing: 'semi-furnished',
        rent: 3450,
        deposit: 3450,
        bedrooms: 1,
        bathrooms: 1,
        areaSqFt: 980,
        amenities: ['parking', 'gym', 'elevator', 'wifi', 'dishwasher'],
        images: [PROPERTY_IMAGES.loft],
        landlord: landlordId,
        isAvailable: true,
        isVerified: true,
        verificationStatus: 'verified',
        verificationNote: 'Ownership deed and floorplan verified.',
        verifiedBy: adminId,
        verifiedAt: '2026-09-12T10:00:00.000Z',
        createdAt: '2026-09-10T10:00:00.000Z',
      },
      {
        _id: '671000000000000000000102',
        title: 'Noe Valley Brick Townhouse',
        description: 'Two-story brick and dark slate residence with private planted courtyard and radiant floor heating.',
        address: { street: '4118 24th St', neighborhood: 'Noe Valley', city: 'San Francisco', state: 'CA', postalCode: '94114' },
        location: { type: 'Point', coordinates: [-122.4337, 37.7516] },
        propertyType: 'townhouse',
        furnishing: 'unfurnished',
        rent: 5200,
        deposit: 7500,
        bedrooms: 3,
        bathrooms: 2.5,
        areaSqFt: 1840,
        amenities: ['parking', 'laundry', 'garden', 'pet_friendly'],
        images: [PROPERTY_IMAGES.townhouse],
        landlord: landlordId,
        isAvailable: false,
        isVerified: true,
        verificationStatus: 'verified',
        verificationNote: 'Inspection cleared.',
        verifiedBy: adminId,
        verifiedAt: '2026-05-25T15:00:00.000Z',
        createdAt: '2026-05-20T08:00:00.000Z',
      },
      {
        _id: '671000000000000000000103',
        title: 'Hayes Valley Minimalist Studio',
        description: 'Compact corner studio featuring matte millwork, stone counters, and quiet courtyard daylight.',
        address: { street: '310 Gough St #2B', neighborhood: 'Hayes Valley', city: 'San Francisco', state: 'CA', postalCode: '94102' },
        location: { type: 'Point', coordinates: [-122.4232, 37.7764] },
        propertyType: 'studio',
        furnishing: 'furnished',
        rent: 2450,
        deposit: 2450,
        bedrooms: 0,
        bathrooms: 1,
        areaSqFt: 490,
        amenities: ['laundry', 'wifi', 'security'],
        images: [PROPERTY_IMAGES.studio],
        landlord: landlordId,
        isAvailable: true,
        isVerified: true,
        verificationStatus: 'verified',
        verificationNote: 'Verified title and utilities.',
        verifiedBy: adminId,
        verifiedAt: '2026-10-03T12:30:00.000Z',
        createdAt: '2026-10-01T11:20:00.000Z',
      },
      {
        _id: '671000000000000000000104',
        title: 'Mission Dolores Garden Flat',
        description: 'Ground-floor renovated flat with direct backyard access, double-pane glass, and bike storage.',
        address: { street: '3522 18th St #1', neighborhood: 'Mission', city: 'San Francisco', state: 'CA', postalCode: '94110' },
        location: { type: 'Point', coordinates: [-122.4216, 37.7618] },
        propertyType: 'apartment',
        furnishing: 'semi-furnished',
        rent: 3150,
        deposit: 3150,
        bedrooms: 1,
        bathrooms: 1,
        areaSqFt: 760,
        amenities: ['laundry', 'garden', 'wifi', 'pet_friendly'],
        images: [PROPERTY_IMAGES.balcony],
        landlord: landlordId,
        isAvailable: true,
        isVerified: true,
        verificationStatus: 'verified',
        verificationNote: 'Verified lease rights.',
        verifiedBy: adminId,
        verifiedAt: '2026-11-04T09:15:00.000Z',
        createdAt: '2026-11-02T14:00:00.000Z',
      },
      {
        _id: '671000000000000000000105',
        title: 'Pacific Heights Balcony Flat',
        description: 'Sunlit two-bedroom overlooking tree-lined corridor with stone balcony and oak dining area.',
        address: { street: '2140 Fillmore St #3A', neighborhood: 'Pacific Heights', city: 'San Francisco', state: 'CA', postalCode: '94115' },
        location: { type: 'Point', coordinates: [-122.4342, 37.7896] },
        propertyType: 'apartment',
        furnishing: 'furnished',
        rent: 4100,
        deposit: 4100,
        bedrooms: 2,
        bathrooms: 2,
        areaSqFt: 1210,
        amenities: ['balcony', 'dishwasher', 'elevator', 'laundry'],
        images: [PROPERTY_IMAGES.balcony],
        landlord: landlordId,
        isAvailable: true,
        isVerified: false,
        verificationStatus: 'pending',
        verificationNote: '',
        createdAt: '2026-12-22T15:40:00.000Z',
      },
      {
        _id: '671000000000000000000106',
        title: 'Dogpatch Timber Work-Live Unit',
        description: 'High-ceiling commercial-residential suite near waterfront transit with freight elevator access.',
        address: { street: '955 22nd St #204', neighborhood: 'Dogpatch', city: 'San Francisco', state: 'CA', postalCode: '94107' },
        location: { type: 'Point', coordinates: [-122.3887, 37.7577] },
        propertyType: 'commercial',
        furnishing: 'unfurnished',
        rent: 4600,
        deposit: 6000,
        bedrooms: 1,
        bathrooms: 1.5,
        areaSqFt: 1420,
        amenities: ['parking', 'elevator', 'security', 'wifi'],
        images: [PROPERTY_IMAGES.loft],
        landlord: landlordId,
        isAvailable: true,
        isVerified: false,
        verificationStatus: 'pending',
        verificationNote: '',
        createdAt: '2026-12-24T10:12:00.000Z',
      },
    ];

    this.leases = [
      {
        _id: '672000000000000000000201',
        property: '671000000000000000000102',
        landlord: landlordId,
        tenant: tenantId,
        startDate: '2026-06-01T00:00:00.000Z',
        endDate: '2027-05-31T00:00:00.000Z',
        monthlyRent: 5200,
        securityDeposit: 7500,
        dueDay: 1,
        status: 'active',
        terms: 'Standard 12-month residential lease. Utilities billed separately. 30-day written notice required prior to renewal or termination.',
        createdAt: '2026-05-26T16:00:00.000Z',
      },
    ];

    this.payments = [
      {
        _id: '673000000000000000000301',
        lease: '672000000000000000000201',
        property: '671000000000000000000102',
        landlord: landlordId,
        tenant: tenantId,
        forMonth: '2026-09',
        amount: 5200,
        dueDate: '2026-09-01T00:00:00.000Z',
        paidAt: '2026-09-01T09:12:00.000Z',
        status: 'paid',
        method: 'ach',
        reference: 'ACH-899412',
        receiptNumber: 'RCT-20260901-9412',
        createdAt: '2026-08-25T00:00:00.000Z',
      },
      {
        _id: '673000000000000000000302',
        lease: '672000000000000000000201',
        property: '671000000000000000000102',
        landlord: landlordId,
        tenant: tenantId,
        forMonth: '2026-10',
        amount: 5200,
        dueDate: '2026-10-01T00:00:00.000Z',
        paidAt: '2026-10-01T14:22:00.000Z',
        status: 'paid',
        method: 'ach',
        reference: 'ACH-904821',
        receiptNumber: 'RCT-20261001-4821',
        createdAt: '2026-09-25T00:00:00.000Z',
      },
      {
        _id: '673000000000000000000303',
        lease: '672000000000000000000201',
        property: '671000000000000000000102',
        landlord: landlordId,
        tenant: tenantId,
        forMonth: '2026-11',
        amount: 5200,
        dueDate: '2026-11-01T00:00:00.000Z',
        paidAt: '2026-11-02T10:04:00.000Z',
        status: 'paid',
        method: 'bank_transfer',
        reference: 'WIRE-911044',
        receiptNumber: 'RCT-20261102-1044',
        createdAt: '2026-10-25T00:00:00.000Z',
      },
      {
        _id: '673000000000000000000304',
        lease: '672000000000000000000201',
        property: '671000000000000000000102',
        landlord: landlordId,
        tenant: tenantId,
        forMonth: '2026-12',
        amount: 5200,
        dueDate: '2026-12-01T00:00:00.000Z',
        paidAt: null,
        status: 'overdue',
        method: 'ach',
        reminderSentAt: '2026-12-02T08:00:00.000Z',
        notes: 'Awaiting tenant bank settlement.',
        createdAt: '2026-11-25T00:00:00.000Z',
      },
      {
        _id: '673000000000000000000305',
        lease: '672000000000000000000201',
        property: '671000000000000000000102',
        landlord: landlordId,
        tenant: tenantId,
        forMonth: '2027-01',
        amount: 5200,
        dueDate: '2027-01-01T00:00:00.000Z',
        paidAt: null,
        status: 'pending',
        method: 'ach',
        createdAt: '2026-12-20T00:00:00.000Z',
      },
    ];

    this.maintenancetickets = [
      {
        _id: '674000000000000000000401',
        property: '671000000000000000000102',
        lease: '672000000000000000000201',
        tenant: tenantId,
        landlord: landlordId,
        title: 'Radiant floor thermostat intermittent',
        description: 'Second floor hallway zone drops below setpoint after 9 PM. Manual reset restores heat temporarily.',
        category: 'hvac',
        priority: 'high',
        status: 'in_progress',
        assignedTo: 'Bay HVAC Contractors',
        resolutionNotes: 'Replacement sensor ordered for Friday visit.',
        createdAt: '2026-12-21T13:10:00.000Z',
      },
      {
        _id: '674000000000000000000402',
        property: '671000000000000000000102',
        lease: '672000000000000000000201',
        tenant: tenantId,
        landlord: landlordId,
        title: 'Kitchen sink trap slow drip',
        description: 'Small leak beneath P-trap collar noticeable after running dishwasher cycle.',
        category: 'plumbing',
        priority: 'medium',
        status: 'open',
        createdAt: '2026-12-24T17:45:00.000Z',
      },
      {
        _id: '674000000000000000000403',
        property: '671000000000000000000101',
        lease: null,
        tenant: tenant2Id,
        landlord: landlordId,
        title: 'Smart lock keypad battery replaced',
        description: 'Replaced low-voltage cells prior to unit showing.',
        category: 'electrical',
        priority: 'low',
        status: 'resolved',
        assignedTo: 'Building Super',
        resolutionNotes: 'Tested PIN and physical key override.',
        resolvedAt: '2026-12-19T11:30:00.000Z',
        createdAt: '2026-12-18T14:20:00.000Z',
      },
    ];

    this.reports = [
      {
        _id: '675000000000000000000501',
        reporter: tenantId,
        targetType: 'property',
        targetId: '671000000000000000000105',
        reason: 'Floor area mismatch',
        details: 'Listed area states 1,210 sq ft; public assessor record lists 1,095 sq ft.',
        status: 'open',
        createdAt: '2026-12-23T09:18:00.000Z',
      },
      {
        _id: '675000000000000000000502',
        reporter: tenant2Id,
        targetType: 'property',
        targetId: '671000000000000000000103',
        reason: 'Parking availability clarification',
        details: 'Requested confirmation on whether street permit zone applies.',
        status: 'resolved',
        resolutionNote: 'Confirmed no dedicated garage spot; listing copy updated.',
        resolvedBy: adminId,
        resolvedAt: '2026-12-15T16:45:00.000Z',
        createdAt: '2026-12-14T11:00:00.000Z',
      },
    ];

    this.auditlogs = [
      {
        _id: '676000000000000000000601',
        actor: landlordId,
        actorEmail: 'landlord@ledgerrent.local',
        actorRole: 'landlord',
        action: 'create',
        collectionName: 'properties',
        documentId: '671000000000000000000106',
        summary: 'Submitted property "Dogpatch Timber Work-Live Unit" for admin verification',
        metadata: { city: 'San Francisco', rent: 4600, propertyType: 'commercial' },
        createdAt: '2026-12-24T10:12:00.000Z',
      },
      {
        _id: '676000000000000000000602',
        actor: tenantId,
        actorEmail: 'tenant@ledgerrent.local',
        actorRole: 'tenant',
        action: 'create',
        collectionName: 'maintenancetickets',
        documentId: '674000000000000000000402',
        summary: 'Opened medium maintenance ticket "Kitchen sink trap slow drip"',
        metadata: { category: 'plumbing', priority: 'medium' },
        createdAt: '2026-12-24T17:45:00.000Z',
      },
      {
        _id: '676000000000000000000603',
        actor: tenantId,
        actorEmail: 'tenant@ledgerrent.local',
        actorRole: 'tenant',
        action: 'create',
        collectionName: 'reports',
        documentId: '675000000000000000000501',
        summary: 'Filed property report: Floor area mismatch',
        metadata: { targetType: 'property', targetId: '671000000000000000000105' },
        createdAt: '2026-12-23T09:18:00.000Z',
      },
      {
        _id: '676000000000000000000604',
        actor: adminId,
        actorEmail: 'admin@ledgerrent.local',
        actorRole: 'admin',
        action: 'verify',
        collectionName: 'properties',
        documentId: '671000000000000000000104',
        summary: 'Verified property "Mission Dolores Garden Flat"',
        metadata: { verificationStatus: 'verified' },
        createdAt: '2026-11-04T09:15:00.000Z',
      },
      {
        _id: '676000000000000000000605',
        actor: null,
        actorEmail: 'system',
        actorRole: 'system',
        action: 'job',
        collectionName: 'payments',
        summary: 'Overdue job marked 1 overdue and flagged 0 upcoming reminders',
        metadata: { markedOverdue: 1, remindersFlagged: 0 },
        createdAt: '2026-12-02T08:00:00.000Z',
      },
    ];
  }

  private userRef(
    id: string | Partial<Pick<UserDoc, '_id' | 'name' | 'email' | 'phone' | 'role'>>
  ): Pick<UserDoc, '_id' | 'name' | 'email' | 'phone' | 'role'> {
    if (typeof id === 'object' && id !== null) {
      return {
        _id: id._id || '',
        name: id.name || 'Unknown',
        email: id.email || 'unknown@local',
        phone: id.phone,
        role: id.role || 'tenant',
      };
    }
    const found = this.users.find((u) => u._id === id);
    return found
      ? { _id: found._id, name: found.name, email: found.email, phone: found.phone, role: found.role }
      : { _id: id, name: 'Unknown', email: 'unknown@local', role: 'tenant' };
  }

  private propRef(
    id: string | Partial<Pick<PropertyDoc, '_id' | 'title' | 'address' | 'propertyType' | 'rent'>>
  ): Pick<PropertyDoc, '_id' | 'title' | 'address' | 'propertyType' | 'rent'> {
    if (typeof id === 'object' && id !== null) {
      return {
        _id: id._id || '',
        title: id.title || 'Property',
        address: id.address || { street: '-', city: '-' },
        propertyType: id.propertyType || 'apartment',
        rent: id.rent || 0,
      };
    }
    const found = this.properties.find((p) => p._id === id);
    return found
      ? { _id: found._id, title: found.title, address: found.address, propertyType: found.propertyType, rent: found.rent }
      : { _id: id, title: 'Removed property', address: { street: '-', city: '-' }, propertyType: 'apartment' as const, rent: 0 };
  }

  private log(action: AuditLogDoc['action'], collectionName: string, summary: string, documentId = '', metadata: Record<string, unknown> = {}) {
    const actor = this.currentUser;
    this.auditlogs.unshift({
      _id: makeId('aud'),
      actor: actor?._id ?? null,
      actorEmail: actor?.email ?? 'system',
      actorRole: actor?.role ?? 'system',
      action,
      collectionName,
      documentId,
      summary,
      metadata,
      ipAddress: '127.0.0.1',
      createdAt: new Date().toISOString(),
    });
  }

  login(email: string, _password: string): UserDoc {
    const user = this.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!user) throw new Error('Account not found in preview directory. Choose a seeded account or register.');
    if (!user.isActive) throw new Error('This account has been deactivated by an administrator.');
    user.lastLoginAt = new Date().toISOString();
    this.currentUser = user;
    this.log('login', 'users', `Signed in as ${user.role} (${user.email})`, user._id);
    return { ...user };
  }

  register(payload: { name: string; email: string; password: string; role: UserRole; phone?: string }): UserDoc {
    const email = payload.email.trim().toLowerCase();
    if (this.users.some((u) => u.email === email)) throw new Error('An account with this email already exists.');
    const safeRole: UserRole = payload.role === 'landlord' ? 'landlord' : 'tenant';
    const user: UserDoc = {
      _id: makeId('usr'),
      name: payload.name.trim(),
      email,
      role: safeRole,
      phone: payload.phone?.trim() || '',
      isActive: true,
      lastLoginAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    this.users.unshift(user);
    this.currentUser = user;
    this.log('create', 'users', `Registered ${user.role} account for ${user.email}`, user._id, { role: user.role });
    return { ...user };
  }

  searchProperties(params: PropertySearchParams): { data: PropertyDoc[]; pagination: Pagination } {
    let list = this.properties.filter((p) => p.isVerified && p.isAvailable);

    if (params.lat !== '' && params.lat !== undefined && params.lng !== '' && params.lng !== undefined) {
      const radius = Number(params.radius) || 10;
      list = list.filter((p) => {
        const [pLng, pLat] = p.location.coordinates;
        return haversineKm(Number(params.lat), Number(params.lng), pLat, pLng) <= radius;
      });
    }

    if (params.minRent !== '' && params.minRent !== undefined) {
      list = list.filter((p) => p.rent >= Number(params.minRent));
    }
    if (params.maxRent !== '' && params.maxRent !== undefined) {
      list = list.filter((p) => p.rent <= Number(params.maxRent));
    }
    if (params.propertyType) {
      list = list.filter((p) => p.propertyType === params.propertyType);
    }
    if (params.furnishing) {
      list = list.filter((p) => p.furnishing === params.furnishing);
    }
    if (params.amenities && params.amenities.length > 0) {
      list = list.filter((p) => params.amenities!.every((a) => p.amenities.includes(a)));
    }
    if (params.q && params.q.trim()) {
      const q = params.q.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.address.street.toLowerCase().includes(q) ||
          (p.address.neighborhood || '').toLowerCase().includes(q) ||
          p.address.city.toLowerCase().includes(q)
      );
    }

    switch (params.sortBy) {
      case 'rent_asc':
        list.sort((a, b) => a.rent - b.rent);
        break;
      case 'rent_desc':
        list.sort((a, b) => b.rent - a.rent);
        break;
      case 'area_desc':
        list.sort((a, b) => b.areaSqFt - a.areaSqFt);
        break;
      default:
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    const page = params.page || 1;
    const limit = params.limit || 12;
    const total = list.length;
    const slice = list.slice((page - 1) * limit, page * limit).map((p) => ({
      ...p,
      landlord: this.userRef(p.landlord),
    }));

    return {
      data: slice,
      pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  getMyProperties(): PropertyDoc[] {
    const user = this.currentUser;
    if (!user) return [];
    const list = user.role === 'admin' ? this.properties : this.properties.filter((p) => p.landlord === user._id);
    return list.map((p) => ({ ...p, landlord: this.userRef(p.landlord) }));
  }

  createProperty(input: {
    title: string;
    description: string;
    street: string;
    neighborhood?: string;
    city: string;
    state?: string;
    postalCode?: string;
    lat: number;
    lng: number;
    propertyType: PropertyDoc['propertyType'];
    furnishing: PropertyDoc['furnishing'];
    rent: number;
    deposit: number;
    bedrooms: number;
    bathrooms: number;
    areaSqFt: number;
    amenities: string[];
  }): PropertyDoc {
    if (!this.currentUser) throw new Error('Authentication required');
    const imagePool = Object.values(PROPERTY_IMAGES);
    const img =
      input.propertyType === 'townhouse'
        ? PROPERTY_IMAGES.townhouse
        : input.propertyType === 'studio'
        ? PROPERTY_IMAGES.studio
        : input.propertyType === 'loft' || input.propertyType === 'commercial'
        ? PROPERTY_IMAGES.loft
        : imagePool[this.properties.length % imagePool.length];

    const doc: PropertyDoc = {
      _id: makeId('prp'),
      title: input.title.trim(),
      description: input.description.trim(),
      address: {
        street: input.street.trim(),
        neighborhood: input.neighborhood?.trim() || '',
        city: input.city.trim(),
        state: input.state?.trim() || 'CA',
        postalCode: input.postalCode?.trim() || '',
      },
      location: { type: 'Point', coordinates: [Number(input.lng), Number(input.lat)] },
      propertyType: input.propertyType,
      furnishing: input.furnishing,
      rent: Number(input.rent),
      deposit: Number(input.deposit || input.rent),
      bedrooms: Number(input.bedrooms),
      bathrooms: Number(input.bathrooms),
      areaSqFt: Number(input.areaSqFt),
      amenities: [...new Set(input.amenities.map((a) => a.trim().toLowerCase()).filter(Boolean))],
      images: [img],
      landlord: this.currentUser._id,
      isAvailable: true,
      isVerified: false,
      verificationStatus: 'pending',
      verificationNote: '',
      createdAt: new Date().toISOString(),
    };
    this.properties.unshift(doc);
    this.log('create', 'properties', `Submitted property "${doc.title}" for admin verification`, doc._id, {
      city: doc.address.city,
      rent: doc.rent,
      propertyType: doc.propertyType,
      coordinates: doc.location.coordinates,
    });
    return { ...doc, landlord: this.userRef(doc.landlord) };
  }

  togglePropertyAvailability(id: string): PropertyDoc {
    const prop = this.properties.find((p) => p._id === id);
    if (!prop) throw new Error('Property not found');
    prop.isAvailable = !prop.isAvailable;
    this.log('update', 'properties', `Set "${prop.title}" availability to ${prop.isAvailable ? 'available' : 'unavailable'}`, prop._id);
    return { ...prop, landlord: this.userRef(prop.landlord) };
  }

  deleteProperty(id: string) {
    const idx = this.properties.findIndex((p) => p._id === id);
    if (idx === -1) throw new Error('Property not found');
    const [removed] = this.properties.splice(idx, 1);
    this.log('delete', 'properties', `Deleted property "${removed.title}"`, removed._id);
  }

  getAdminProperties(status = 'pending'): PropertyDoc[] {
    const filtered = status === 'all' ? this.properties : this.properties.filter((p) => p.verificationStatus === status);
    return filtered.map((p) => ({ ...p, landlord: this.userRef(p.landlord) }));
  }

  verifyProperty(id: string, status: 'verified' | 'rejected', note: string): PropertyDoc {
    const prop = this.properties.find((p) => p._id === id);
    if (!prop) throw new Error('Property not found');
    const approve = status === 'verified';
    prop.isVerified = approve;
    prop.verificationStatus = approve ? 'verified' : 'rejected';
    prop.verificationNote = note.trim() || (approve ? 'Approved by admin review.' : 'Rejected during review.');
    prop.verifiedBy = this.currentUser?._id || null;
    prop.verifiedAt = new Date().toISOString();
    this.log(
      approve ? 'verify' : 'reject',
      'properties',
      `${approve ? 'Verified' : 'Rejected'} property "${prop.title}"`,
      prop._id,
      { verificationStatus: prop.verificationStatus, note: prop.verificationNote }
    );
    return { ...prop, landlord: this.userRef(prop.landlord) };
  }

  getUsers(): UserDoc[] {
    return this.users.map((u) => ({ ...u }));
  }

  updateUserAccess(id: string, updates: { role?: UserRole; isActive?: boolean }): UserDoc {
    const user = this.users.find((u) => u._id === id);
    if (!user) throw new Error('User not found');
    if (updates.role) user.role = updates.role;
    if (updates.isActive !== undefined) {
      if (this.currentUser?._id === id && !updates.isActive) {
        throw new Error('Cannot deactivate your own active session account.');
      }
      user.isActive = updates.isActive;
    }
    this.log('update', 'users', `Updated access for ${user.email} (role=${user.role}, active=${user.isActive})`, user._id, updates);
    return { ...user };
  }

  getLeases(): LeaseDoc[] {
    const user = this.currentUser;
    if (!user) return [];
    const list =
      user.role === 'admin'
        ? this.leases
        : user.role === 'landlord'
        ? this.leases.filter((l) => l.landlord === user._id)
        : this.leases.filter((l) => l.tenant === user._id);
    return list.map((l) => ({
      ...l,
      property: this.propRef(l.property),
      landlord: this.userRef(l.landlord),
      tenant: this.userRef(l.tenant),
    }));
  }

  createLease(input: {
    propertyId: string;
    tenantId: string;
    startDate: string;
    endDate: string;
    monthlyRent: number;
    securityDeposit: number;
    dueDay: number;
    terms: string;
  }): LeaseDoc {
    const prop = this.properties.find((p) => p._id === input.propertyId);
    const tenant = this.users.find((u) => u._id === input.tenantId);
    if (!prop || !tenant) throw new Error('Property and tenant must be valid.');
    const doc: LeaseDoc = {
      _id: makeId('lse'),
      property: prop._id,
      landlord: typeof prop.landlord === 'string' ? prop.landlord : prop.landlord._id,
      tenant: tenant._id,
      startDate: new Date(input.startDate).toISOString(),
      endDate: new Date(input.endDate).toISOString(),
      monthlyRent: Number(input.monthlyRent),
      securityDeposit: Number(input.securityDeposit),
      dueDay: Math.min(28, Math.max(1, Number(input.dueDay) || 1)),
      status: 'active',
      terms: input.terms.trim() || 'Standard residential lease agreement.',
      createdAt: new Date().toISOString(),
    };
    this.leases.unshift(doc);
    prop.isAvailable = false;
    this.log('create', 'leases', `Created active lease for "${prop.title}" with ${tenant.email}`, doc._id, { monthlyRent: doc.monthlyRent });
    return { ...doc, property: this.propRef(doc.property), landlord: this.userRef(doc.landlord), tenant: this.userRef(doc.tenant) };
  }

  updateLeaseStatus(id: string, status: LeaseDoc['status']) {
    const lease = this.leases.find((l) => l._id === id);
    if (!lease) throw new Error('Lease not found');
    lease.status = status;
    if (status === 'terminated' || status === 'expired') {
      const prop = this.properties.find((p) => p._id === lease.property);
      if (prop) prop.isAvailable = true;
    }
    this.log('update', 'leases', `Updated lease ${id.slice(-6)} status to ${status}`, id);
  }

  getPayments(): PaymentDoc[] {
    const user = this.currentUser;
    if (!user) return [];
    const list =
      user.role === 'admin'
        ? this.payments
        : user.role === 'landlord'
        ? this.payments.filter((p) => p.landlord === user._id)
        : this.payments.filter((p) => p.tenant === user._id);
    return [...list]
      .sort((a, b) => b.dueDate.localeCompare(a.dueDate))
      .map((p) => ({
        ...p,
        property: this.propRef(p.property),
        landlord: this.userRef(p.landlord),
        tenant: this.userRef(p.tenant),
      }));
  }

  createPayment(input: {
    leaseId: string;
    forMonth: string;
    amount: number;
    status: PaymentDoc['status'];
    method: PaymentDoc['method'];
    reference?: string;
    notes?: string;
  }) {
    const lease = this.leases.find((l) => l._id === input.leaseId);
    if (!lease) throw new Error('Lease not found');
    const isPaid = input.status === 'paid';
    const receiptNumber = isPaid ? `RCT-${input.forMonth.replace('-', '')}-${Math.floor(1000 + Math.random() * 9000)}` : '';
    const doc: PaymentDoc = {
      _id: makeId('pay'),
      lease: lease._id,
      property: lease.property,
      landlord: lease.landlord,
      tenant: lease.tenant,
      forMonth: input.forMonth,
      amount: Number(input.amount),
      dueDate: new Date(`${input.forMonth}-01T00:00:00.000Z`).toISOString(),
      paidAt: isPaid ? new Date().toISOString() : null,
      status: input.status,
      method: input.method,
      reference: input.reference || '',
      receiptNumber,
      notes: input.notes || '',
      createdAt: new Date().toISOString(),
    };
    this.payments.unshift(doc);
    this.log('create', 'payments', `Recorded ${doc.status} payment of $${doc.amount} for ${doc.forMonth}`, doc._id);
  }

  markPaymentPaid(id: string) {
    const payment = this.payments.find((p) => p._id === id);
    if (!payment) throw new Error('Payment not found');
    payment.status = 'paid';
    payment.paidAt = new Date().toISOString();
    if (!payment.receiptNumber) {
      payment.receiptNumber = `RCT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
    }
    this.log('update', 'payments', `Marked payment ${payment.receiptNumber} ($${payment.amount}) as paid`, id);
  }

  runOverdueScan(): { markedOverdue: number; remindersFlagged: number } {
    const now = Date.now();
    const soon = now + 3 * 86_400_000;
    let markedOverdue = 0;
    let remindersFlagged = 0;
    for (const p of this.payments) {
      const dueMs = new Date(p.dueDate).getTime();
      if (p.status === 'pending' && dueMs < now) {
        p.status = 'overdue';
        markedOverdue += 1;
      } else if (p.status === 'pending' && dueMs >= now && dueMs <= soon && !p.reminderSentAt) {
        p.reminderSentAt = new Date().toISOString();
        remindersFlagged += 1;
      }
    }
    this.log('job', 'payments', `Overdue job marked ${markedOverdue} overdue and flagged ${remindersFlagged} upcoming reminders`, '', {
      markedOverdue,
      remindersFlagged,
    });
    return { markedOverdue, remindersFlagged };
  }

  getTickets(): MaintenanceTicketDoc[] {
    const user = this.currentUser;
    if (!user) return [];
    const list =
      user.role === 'admin'
        ? this.maintenancetickets
        : user.role === 'landlord'
        ? this.maintenancetickets.filter((t) => t.landlord === user._id)
        : this.maintenancetickets.filter((t) => t.tenant === user._id);
    return list.map((t) => ({
      ...t,
      property: this.propRef(t.property),
      tenant: this.userRef(t.tenant),
      landlord: this.userRef(t.landlord),
    }));
  }

  createTicket(input: {
    propertyId: string;
    title: string;
    description: string;
    category: MaintenanceTicketDoc['category'];
    priority: MaintenanceTicketDoc['priority'];
  }) {
    const prop = this.properties.find((p) => p._id === input.propertyId);
    if (!prop || !this.currentUser) throw new Error('Property not found');
    const doc: MaintenanceTicketDoc = {
      _id: makeId('tkt'),
      property: prop._id,
      tenant: this.currentUser._id,
      landlord: typeof prop.landlord === 'string' ? prop.landlord : prop.landlord._id,
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      priority: input.priority,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    this.maintenancetickets.unshift(doc);
    this.log('create', 'maintenancetickets', `Opened ${doc.priority} maintenance ticket "${doc.title}"`, doc._id, {
      category: doc.category,
      priority: doc.priority,
    });
  }

  updateTicket(id: string, updates: { status?: MaintenanceTicketDoc['status']; assignedTo?: string; resolutionNotes?: string }) {
    const ticket = this.maintenancetickets.find((t) => t._id === id);
    if (!ticket) throw new Error('Ticket not found');
    if (updates.status) {
      ticket.status = updates.status;
      if (updates.status === 'resolved' || updates.status === 'closed') {
        ticket.resolvedAt = new Date().toISOString();
      }
    }
    if (updates.assignedTo !== undefined) ticket.assignedTo = updates.assignedTo;
    if (updates.resolutionNotes !== undefined) ticket.resolutionNotes = updates.resolutionNotes;
    this.log('update', 'maintenancetickets', `Updated ticket "${ticket.title}" to ${ticket.status}`, id);
  }

  getReports(): ReportDoc[] {
    const user = this.currentUser;
    if (!user) return [];
    const list = user.role === 'admin' ? this.reports : this.reports.filter((r) => r.reporter === user._id);
    return list.map((r) => ({
      ...r,
      reporter: this.userRef(r.reporter),
      resolvedBy: r.resolvedBy ? this.userRef(r.resolvedBy) : null,
    }));
  }

  createReport(input: { targetType: ReportDoc['targetType']; targetId: string; reason: string; details: string }) {
    if (!this.currentUser) throw new Error('Authentication required');
    const doc: ReportDoc = {
      _id: makeId('rpt'),
      reporter: this.currentUser._id,
      targetType: input.targetType,
      targetId: input.targetId.trim(),
      reason: input.reason.trim(),
      details: input.details.trim(),
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    this.reports.unshift(doc);
    this.log('create', 'reports', `Filed ${doc.targetType} report: ${doc.reason}`, doc._id, {
      targetType: doc.targetType,
      targetId: doc.targetId,
    });
  }

  resolveReport(id: string, status: ReportDoc['status'], resolutionNote: string) {
    const report = this.reports.find((r) => r._id === id);
    if (!report) throw new Error('Report not found');
    report.status = status;
    report.resolutionNote = resolutionNote.trim();
    report.resolvedBy = this.currentUser?._id || null;
    report.resolvedAt = status === 'resolved' || status === 'dismissed' ? new Date().toISOString() : null;
    this.log('resolve', 'reports', `Marked report ${id.slice(-6)} as ${status}`, id, { resolutionNote });
  }

  exploreCollection(
    collection: AllowedCollection,
    opts: { q?: string; from?: string; to?: string; page?: number; limit?: number }
  ): DbExplorerResponse {
    const map: Record<AllowedCollection, unknown[]> = {
      users: this.users,
      properties: this.properties,
      leases: this.leases,
      payments: this.payments,
      maintenancetickets: this.maintenancetickets,
      reports: this.reports,
      auditlogs: this.auditlogs,
    };

    const counts: Record<AllowedCollection, number> = {
      users: this.users.length,
      properties: this.properties.length,
      leases: this.leases.length,
      payments: this.payments.length,
      maintenancetickets: this.maintenancetickets.length,
      reports: this.reports.length,
      auditlogs: this.auditlogs.length,
    };

    let rows = [...(map[collection] as Record<string, unknown>[])];
    rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    if (opts.q && opts.q.trim()) {
      const q = opts.q.trim().toLowerCase();
      rows = rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
    }
    if (opts.from) {
      const fromMs = new Date(opts.from).getTime();
      if (!Number.isNaN(fromMs)) rows = rows.filter((r) => new Date(String(r.createdAt || 0)).getTime() >= fromMs);
    }
    if (opts.to) {
      const toMs = new Date(`${opts.to}T23:59:59.999Z`).getTime();
      if (!Number.isNaN(toMs)) rows = rows.filter((r) => new Date(String(r.createdAt || 0)).getTime() <= toMs);
    }

    const page = opts.page || 1;
    const limit = opts.limit || 20;
    const total = rows.length;
    return {
      collection,
      counts,
      data: rows.slice((page - 1) * limit, page * limit),
      pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  exportCollection(collection: AllowedCollection, format: 'csv' | 'json'): { content: string; mime: string; filename: string } {
    const res = this.exploreCollection(collection, { page: 1, limit: 1000 });
    this.log('export', collection, `Exported ${res.data.length} document(s) from ${collection} as ${format.toUpperCase()}`, '', {
      count: res.data.length,
      format,
    });
    if (format === 'csv') {
      return {
        content: toCsv(res.data),
        mime: 'text/csv;charset=utf-8',
        filename: `${collection}-export.csv`,
      };
    }
    return {
      content: JSON.stringify({ collection, count: res.data.length, data: res.data }, null, 2),
      mime: 'application/json',
      filename: `${collection}-export.json`,
    };
  }

  getAnalytics(): AnalyticsSummary {
    const user = this.currentUser;
    const props = user?.role === 'landlord' ? this.properties.filter((p) => p.landlord === user._id) : this.properties;
    const pays =
      user?.role === 'landlord'
        ? this.payments.filter((p) => p.landlord === user._id)
        : user?.role === 'tenant'
        ? this.payments.filter((p) => p.tenant === user._id)
        : this.payments;
    const tickets =
      user?.role === 'landlord'
        ? this.maintenancetickets.filter((t) => t.landlord === user._id)
        : user?.role === 'tenant'
        ? this.maintenancetickets.filter((t) => t.tenant === user._id)
        : this.maintenancetickets;

    const occupied = props.filter((p) => !p.isAvailable).length;
    const avgRent = props.length ? Math.round(props.reduce((s, p) => s + p.rent, 0) / props.length) : 0;

    const monthMap = new Map<string, { collected: number; outstanding: number }>();
    for (const p of pays) {
      const entry = monthMap.get(p.forMonth) || { collected: 0, outstanding: 0 };
      if (p.status === 'paid') entry.collected += p.amount;
      else entry.outstanding += p.amount;
      monthMap.set(p.forMonth, entry);
    }

    const monthlySeries = [...monthMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, v]) => ({ month, collected: v.collected, outstanding: v.outstanding }));

    return {
      properties: {
        total: props.length,
        verified: props.filter((p) => p.isVerified).length,
        pendingVerification: props.filter((p) => p.verificationStatus === 'pending').length,
        occupied,
        occupancyRate: props.length ? Math.round((occupied / props.length) * 1000) / 10 : 0,
        averageRent: avgRent,
      },
      revenue: {
        collected: pays.filter((p) => p.status === 'paid').reduce((s, p) => s + p.amount, 0),
        pending: pays.filter((p) => p.status === 'pending').reduce((s, p) => s + p.amount, 0),
        overdue: pays.filter((p) => p.status === 'overdue').reduce((s, p) => s + p.amount, 0),
        overdueCount: pays.filter((p) => p.status === 'overdue').length,
      },
      activeLeases: this.leases.filter((l) => l.status === 'active').length,
      tickets: {
        open: tickets.filter((t) => t.status === 'open').length,
        inProgress: tickets.filter((t) => t.status === 'in_progress').length,
        resolved: tickets.filter((t) => t.status === 'resolved').length,
      },
      openReports: user?.role === 'admin' ? this.reports.filter((r) => r.status === 'open' || r.status === 'investigating').length : 0,
      monthlySeries,
    };
  }
}

export const localStore = new LocalStore();
