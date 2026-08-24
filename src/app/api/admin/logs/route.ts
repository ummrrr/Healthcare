import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const auth = requireAuth(req, ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const type = searchParams.get('type');

    const where: any = {};
    if (status) where.status = status;
    if (type) where.type = type;

    const logs = await prisma.notificationLog.findMany({
      where,
      include: {
        appointment: {
          include: {
            patient: { select: { name: true, email: true } },
            doctor: { include: { user: { select: { name: true } } } },
          },
        },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });

    const stats = {
      total: await prisma.notificationLog.count(),
      sent: await prisma.notificationLog.count({ where: { status: 'SENT' } }),
      failed: await prisma.notificationLog.count({ where: { status: 'FAILED' } }),
      pending: await prisma.notificationLog.count({ where: { status: 'PENDING' } }),
    };

    return NextResponse.json({ success: true, logs, stats });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
