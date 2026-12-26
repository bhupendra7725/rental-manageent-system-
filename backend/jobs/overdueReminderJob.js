import cron from 'node-cron';
import { Payment } from '../models/Payment.js';
import { logAuditEvent } from '../utils/audit.js';

const UPCOMING_WINDOW_DAYS = 3;

export async function runOverdueScan(now = new Date()) {
  const overdueResult = await Payment.updateMany(
    { status: 'pending', dueDate: { $lt: now } },
    { $set: { status: 'overdue' } }
  );

  const upcomingCutoff = new Date(now.getTime() + UPCOMING_WINDOW_DAYS * 86_400_000);
  const upcomingResult = await Payment.updateMany(
    {
      status: 'pending',
      dueDate: { $gte: now, $lte: upcomingCutoff },
      reminderSentAt: null,
    },
    { $set: { reminderSentAt: now } }
  );

  const summary = {
    markedOverdue: overdueResult.modifiedCount || 0,
    remindersFlagged: upcomingResult.modifiedCount || 0,
    ranAt: now.toISOString(),
  };

  if (summary.markedOverdue > 0 || summary.remindersFlagged > 0) {
    await logAuditEvent({
      action: 'job',
      collectionName: 'payments',
      summary: `Overdue job marked ${summary.markedOverdue} overdue and flagged ${summary.remindersFlagged} upcoming reminders`,
      metadata: summary,
    });
  }

  return summary;
}

export function startOverdueReminderJob() {
  const enabled = String(process.env.ENABLE_CRON ?? 'true').toLowerCase() !== 'false';
  if (!enabled) {
    console.log('[cron] Overdue reminder job disabled via ENABLE_CRON=false');
    return null;
  }

  const schedule = process.env.OVERDUE_CRON_SCHEDULE || '0 8 * * *';
  if (!cron.validate(schedule)) {
    console.warn(`[cron] Invalid schedule "${schedule}". Skipping job start.`);
    return null;
  }

  const task = cron.schedule(schedule, async () => {
    try {
      const result = await runOverdueScan();
      console.log('[cron] Overdue scan completed:', result);
    } catch (err) {
      console.error('[cron] Overdue scan failed:', err.message);
    }
  });

  console.log(`[cron] Scheduled overdue/reminder job (${schedule})`);
  return task;
}
