import { getPhoto } from "@/server/applications";
import { getDb } from "@/server/db";
import { currentOfficer } from "@/server/session";

/** Farm photos are shown only to signed-in officers. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await currentOfficer())) return new Response(null, { status: 401 });
  const image = await getPhoto(await getDb(), (await params).id);
  const match = image?.match(/^data:(image\/[a-z+]+)(;base64)?,(.*)$/s);
  if (!match) return new Response(null, { status: 404 });
  const [, type, isBase64, data] = match;
  return new Response(isBase64 ? Buffer.from(data!, "base64") : decodeURIComponent(data!), {
    headers: {
      "Content-Type": type!,
      "Cache-Control": "private, max-age=86400",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
