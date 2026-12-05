import { getCurrentUser } from "@/server/auth/session";
import { exportLearnerData } from "@/server/account/data";
import { rateLimit } from "@/server/platform/rate-limit";

/** "Download my data": a JSON file of everything NEXORA stores about the signed-in learner. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response("Please sign in first.", { status: 401 });
  if (!(await rateLimit(`export:${user.id}`, 10, 3600))) return new Response("Too many downloads. Please try again later.", { status: 429 });
  const data = await exportLearnerData(user.id);
  const day = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="nexora-my-data-${day}.json"`,
      "cache-control": "no-store",
    },
  });
}
