import { Property } from '../models/Property.js';
import { Lease } from '../models/Lease.js';
import { Payment } from '../models/Payment.js';
import { MaintenanceTicket } from '../models/MaintenanceTicket.js';
import { Report } from '../models/Report.js';
import { asyncHandler } from '../utils/apiError.js';

export const getAnalyticsSummary = asyncHandler(async (req, res) => {
  const scopeMatch = {};
  if (req.user.role === 'landlord') scopeMatch.landlord = req.user._id;
  if (req.user.role === 'tenant') scopeMatch.tenant = req.user._id;

  const propMatch = req.user.role === 'landlord' ? { landlord: req.user._id } : {};

  const [propertyStats, paymentStats, monthlyRevenue, ticketStats, openReports, activeLeases] = await Promise.all([
    Property.aggregate([
      { $match: propMatch },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          verified: { $sum: { $cond: ['$isVerified', 1, 0] } },
          pending: { $sum: { $cond: [{ $eq: ['$verificationStatus', 'pending'] }, 1, 0] } },
          occupied: { $sum: { $cond: [{ $not: ['$isAvailable'] }, 1, 0] } },
          avgRent: { $avg: '$rent' },
        },
      },
    ]),
    Payment.aggregate([
      { $match: scopeMatch },
      {
        $group: {
          _id: '$status',
          totalAmount: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]),
    Payment.aggregate([
      { $match: scopeMatch },
      {
        $group: {
          _id: '$forMonth',
          collected: {
            $sum: { $cond: [{ $eq: ['$status', 'paid'] }, '$amount', 0] },
          },
          outstanding: {
            $sum: { $cond: [{ $in: ['$status', ['pending', 'overdue', 'partial']] }, '$amount', 0] },
          },
        },
      },
      { $sort: { _id: 1 } },
      { $limit: 12 },
    ]),
    MaintenanceTicket.aggregate([
      { $match: scopeMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    req.user.role === 'admin' ? Report.countDocuments({ status: { $in: ['open', 'investigating'] } }) : Promise.resolve(0),
    Lease.countDocuments({ ...scopeMatch, status: 'active' }),
  ]);

  const props = propertyStats[0] || { total: 0, verified: 0, pending: 0, occupied: 0, avgRent: 0 };
  const paymentByStatus = Object.fromEntries(paymentStats.map((row) => [row._id, row]));
  const ticketsByStatus = Object.fromEntries(ticketStats.map((row) => [row._id, row.count]));

  res.json({
    success: true,
    data: {
      properties: {
        total: props.total,
        verified: props.verified,
        pendingVerification: props.pending,
        occupied: props.occupied,
        occupancyRate: props.total > 0 ? Math.round((props.occupied / props.total) * 1000) / 10 : 0,
        averageRent: Math.round(props.avgRent || 0),
      },
      revenue: {
        collected: paymentByStatus.paid?.totalAmount || 0,
        pending: paymentByStatus.pending?.totalAmount || 0,
        overdue: paymentByStatus.overdue?.totalAmount || 0,
        overdueCount: paymentByStatus.overdue?.count || 0,
      },
      activeLeases,
      tickets: {
        open: ticketsByStatus.open || 0,
        inProgress: ticketsByStatus.in_progress || 0,
        resolved: ticketsByStatus.resolved || 0,
      },
      openReports,
      monthlySeries: monthlyRevenue.map((row) => ({
        month: row._id,
        collected: row.collected,
        outstanding: row.outstanding,
      })),
    },
  });
});
