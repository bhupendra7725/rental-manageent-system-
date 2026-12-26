import 'dotenv/config';
import crypto from 'crypto';
import { connectDB, disconnectDB } from './config/db.js';
import {
  User,
  Property,
  Lease,
  Payment,
  MaintenanceTicket,
  Report,
  AuditLog,
} from './models/index.js';

function resolveSeedPassword(envKey) {
  const configured = process.env[envKey]?.trim();
  if (configured && configured.length >= 8) {
    return { value: configured, generated: false };
  }
  return { value: crypto.randomBytes(12).toString('base64url'), generated: true };
}

async function seed() {
  await connectDB();

  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@ledgerrent.local';
  const landlordEmail = process.env.SEED_LANDLORD_EMAIL || 'landlord@ledgerrent.local';
  const tenantEmail = process.env.SEED_TENANT_EMAIL || 'tenant@ledgerrent.local';

  const adminPw = resolveSeedPassword('SEED_ADMIN_PASSWORD');
  const landlordPw = resolveSeedPassword('SEED_LANDLORD_PASSWORD');
  const tenantPw = resolveSeedPassword('SEED_TENANT_PASSWORD');

  const upsertUser = async ({ name, email, role, phone, password }) => {
    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({ name, email, role, phone, password });
      console.log(`[seed] Created ${role}: ${email}`);
    }
    return user;
  };

  const admin = await upsertUser({
    name: 'Elena Rostova',
    email: adminEmail,
    role: 'admin',
    phone: '+1 415 555 0100',
    password: adminPw.value,
  });
  const landlord = await upsertUser({
    name: 'Marcus Vance',
    email: landlordEmail,
    role: 'landlord',
    phone: '+1 415 555 0142',
    password: landlordPw.value,
  });
  const tenant = await upsertUser({
    name: 'Priya Nair',
    email: tenantEmail,
    role: 'tenant',
    phone: '+1 415 555 0188',
    password: tenantPw.value,
  });

  if (adminPw.generated || landlordPw.generated || tenantPw.generated) {
    console.log('[seed] Note: Set SEED_*_PASSWORD in backend/.env to control seed credentials.');
  }

  const propertySeeds = [
    {
      title: 'SOMA Concrete Corner Loft',
      description: 'Corner industrial loft with floor-to-ceiling glazing, radiant oak flooring, and dedicated fiber.',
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
      landlord: landlord._id,
      isAvailable: true,
      isVerified: true,
      verificationStatus: 'verified',
      verificationNote: 'Deed and floorplan verified.',
      verifiedBy: admin._id,
      verifiedAt: new Date(),
    },
    {
      title: 'Noe Valley Brick Townhouse',
      description: 'Two-story brick and slate residence with private courtyard and radiant floor heating.',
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
      landlord: landlord._id,
      isAvailable: false,
      isVerified: true,
      verificationStatus: 'verified',
      verificationNote: 'Inspection cleared.',
      verifiedBy: admin._id,
      verifiedAt: new Date(),
    },
    {
      title: 'Hayes Valley Minimalist Studio',
      description: 'Compact corner studio with stone counters, matte millwork, and quiet courtyard exposure.',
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
      landlord: landlord._id,
      isAvailable: true,
      isVerified: true,
      verificationStatus: 'verified',
      verifiedBy: admin._id,
      verifiedAt: new Date(),
    },
    {
      title: 'Pacific Heights Balcony Flat',
      description: 'Sunlit two-bedroom overlooking tree-lined corridor with stone balcony and oak dining space.',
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
      landlord: landlord._id,
      isAvailable: true,
      isVerified: false,
      verificationStatus: 'pending',
    },
  ];

  const createdProperties = [];
  for (const data of propertySeeds) {
    let prop = await Property.findOne({ title: data.title });
    if (!prop) {
      prop = await Property.create(data);
      console.log(`[seed] Created property: ${prop.title}`);
    }
    createdProperties.push(prop);
  }

  const townhouse = createdProperties[1];
  let lease = await Lease.findOne({ property: townhouse._id, tenant: tenant._id });
  if (!lease) {
    lease = await Lease.create({
      property: townhouse._id,
      landlord: landlord._id,
      tenant: tenant._id,
      startDate: new Date('2026-06-01'),
      endDate: new Date('2027-05-31'),
      monthlyRent: 5200,
      securityDeposit: 7500,
      dueDay: 1,
      status: 'active',
    });
    console.log('[seed] Created active lease');
  }

  const existingPayments = await Payment.countDocuments({ lease: lease._id });
  if (existingPayments === 0) {
    await Payment.insertMany([
      {
        lease: lease._id,
        property: townhouse._id,
        landlord: landlord._id,
        tenant: tenant._id,
        forMonth: '2026-10',
        amount: 5200,
        dueDate: new Date('2026-10-01'),
        paidAt: new Date('2026-10-01'),
        status: 'paid',
        method: 'ach',
        reference: 'ACH-904821',
        receiptNumber: 'RCT-20261001-4821',
      },
      {
        lease: lease._id,
        property: townhouse._id,
        landlord: landlord._id,
        tenant: tenant._id,
        forMonth: '2026-11',
        amount: 5200,
        dueDate: new Date('2026-11-01'),
        paidAt: new Date('2026-11-02'),
        status: 'paid',
        method: 'ach',
        reference: 'ACH-911044',
        receiptNumber: 'RCT-20261102-1044',
      },
      {
        lease: lease._id,
        property: townhouse._id,
        landlord: landlord._id,
        tenant: tenant._id,
        forMonth: '2026-12',
        amount: 5200,
        dueDate: new Date('2026-12-01'),
        status: 'overdue',
        method: 'ach',
      },
    ]);
    console.log('[seed] Created payment records');
  }

  if ((await MaintenanceTicket.countDocuments()) === 0) {
    await MaintenanceTicket.create({
      property: townhouse._id,
      lease: lease._id,
      tenant: tenant._id,
      landlord: landlord._id,
      title: 'Radiant floor thermostat intermittent',
      description: 'Second floor hallway zone drops below setpoint after 9 PM.',
      category: 'hvac',
      priority: 'high',
      status: 'in_progress',
      assignedTo: 'Bay HVAC Contractors',
    });
  }

  if ((await Report.countDocuments()) === 0) {
    await Report.create({
      reporter: tenant._id,
      targetType: 'property',
      targetId: String(createdProperties[3]._id),
      reason: 'Floor area mismatch',
      details: 'Listed area states 1,210 sq ft; public tax assessor lists 1,095 sq ft.',
      status: 'open',
    });
  }

  if ((await AuditLog.countDocuments()) === 0) {
    await AuditLog.create({
      actor: admin._id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'verify',
      collectionName: 'properties',
      documentId: String(createdProperties[0]._id),
      summary: 'Seeded initial verified property catalog',
    });
  }

  console.log('[seed] Done.');
  await disconnectDB();
}

seed().catch(async (err) => {
  console.error('[seed] Failed:', err.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
