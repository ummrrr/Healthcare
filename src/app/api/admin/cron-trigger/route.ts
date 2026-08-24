import { NextRequest, NextResponse } from 'next/server';
import { dispatchDueMedicationReminders } from '@/lib/cron';
import { processNotificationRetries } from '@/lib/notifications';
import { cleanupExpiredHolds } from '@/lib/scheduling';
import { requireAuth } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req, ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { job = 'ALL' } = await req.json();

    const results: any = {};

    if (job === 'ALL' || job === 'MEDICATIONS') {
      await dispatchDueMedicationReminders();
      results.medications = 'Processed due medication reminders';
    }

    if (job === 'ALL' || job === 'RETRIES') {
      await processNotificationRetries(3);
      results.retries = 'Processed notification retry queue';
    }

    if (job === 'ALL' || job === 'HOLDS') {
      await cleanupExpiredHolds();
      results.holds = 'Cleaned expired slot holds';
    }

    return NextResponse.json({
      success: true,
      message: 'Background job(s) triggered successfully',
      results,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
