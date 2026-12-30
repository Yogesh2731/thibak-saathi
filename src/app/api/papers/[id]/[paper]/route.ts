import { drawPaper } from "@/papers/draw";
import { getApplication } from "@/server/applications";
import { getDb } from "@/server/db";
import { currentOfficer } from "@/server/session";

/** Papers are shown only to signed-in officers. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string; paper: string }> }) {
  if (!(await currentOfficer())) return new Response(null, { status: 401 });
  const { id, paper } = await params;
  const app = await getApplication(await getDb(), id);
  if (!app || (paper !== "land_record" && paper !== "quotation")) return new Response(null, { status: 404 });
  // The page adds the application's version to the address, so an old picture is never shown.
  return new Response(new Uint8Array(drawPaper(app, paper)), {
    headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=3600" },
  });
}
