import { NextRequest, NextResponse } from 'next/server';
import { getDoctorAvailableSlots } from '@/lib/scheduling';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const doctorId = searchParams.get('doctorId');
    const dateStr = searchParams.get('date'); // "YYYY-MM-DD"

    if (!doctorId || !dateStr) {
      return NextResponse.json({ error: 'doctorId and date query parameters are required' }, { status: 400 });
    }

    const result = await getDoctorAvailableSlots(doctorId, dateStr);
    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    console.error('Error fetching slots:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch slots' }, { status: 500 });
  }
}
