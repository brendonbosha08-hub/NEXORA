import "server-only";
import { db, type Tx } from "@/server/db/client";
import { auditEvents } from "@/server/db/schema";

export async function audit(
  action: string,
  opts: { actorUserId?: string | null; entity?: string; entityId?: string; metadata?: Record<string, unknown> } = {},
  tx?: Tx,
) {
  await (tx ?? db).insert(auditEvents).values({
    action,
    actorUserId: opts.actorUserId ?? null,
    entity: opts.entity,
    entityId: opts.entityId,
    metadata: opts.metadata ?? {},
  });
}
