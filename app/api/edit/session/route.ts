import { editorResponse, editorSession } from "@/lib/auth/gate";

/** When the session ends (unix seconds), so the editor can warn before the 12h are up. */
export async function GET() {
  const denied = await editorResponse();
  if (denied) return denied;
  return Response.json({ expiresAt: await editorSession() });
}
