import { prisma } from './prisma.js';

export async function audit(reqOrActor, { action, entity, entityId, summary, meta = {} }) {
  const actor = reqOrActor?.user || reqOrActor || null;
  try {
    return await prisma.auditLog.create({
      data: {
        actorId: actor?.id || null,
        actorRole: actor?.role || null,
        actorName: actor?.name || null,
        action,
        entity,
        entityId: entityId || null,
        summary,
        metaJson: JSON.stringify(meta),
      }
    });
  } catch (e) {
    console.error('audit log failed', e.message);
    return null;
  }
}
