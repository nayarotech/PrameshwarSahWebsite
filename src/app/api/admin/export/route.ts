import { requireUser, audit } from '@/lib/auth';
import { db } from '@/lib/db';
import { errorResponse } from '@/lib/security';
import { csvCell } from '@/lib/csv';
export async function GET() {
  try {
    const user = await requireUser('inquiries:manage');
    const inquiries = await db.contactInquiry.findMany({ orderBy: { createdAt: 'desc' } });
    const csv = [
      ['Name', 'Email', 'Category', 'Message', 'Status', 'Notes', 'Created'],
      ...inquiries.map((i) => [
        i.name,
        i.email,
        i.category,
        i.message,
        i.status,
        i.notes,
        i.createdAt.toISOString(),
      ]),
    ]
      .map((row) => row.map(csvCell).join(','))
      .join('\r\n');
    await audit(user.id, 'INQUIRIES_EXPORTED', 'inquiries', String(inquiries.length));
    return new Response('\uFEFF' + csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="inquiries.csv"',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
