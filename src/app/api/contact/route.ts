import { db } from '@/lib/db';
import { contactSchema } from '@/lib/validation';
import { checkOrigin, errorResponse, HttpError, jsonBody, rateLimit } from '@/lib/security';
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    await rateLimit(request, 'contact', 5, 3600);
    const d = contactSchema.parse(await jsonBody(request));
    if (d.website || Date.now() - d.startedAt < 2000 || Date.now() - d.startedAt > 24 * 3600_000)
      throw new HttpError(400, 'Please refresh the form and try again.');
    await db.contactInquiry.create({
      data: { name: d.name, email: d.email, category: d.category, message: d.message },
    });
    return Response.json({ ok: true }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
