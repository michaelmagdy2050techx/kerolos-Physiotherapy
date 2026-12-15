import { NotificationType, Prisma } from '@prisma/client';
import { prisma } from './prisma';

export const NOTIFICATION_TYPES = Object.values(NotificationType);

/** Create an in-app notification unless the user disabled this type. dedupeKey makes it idempotent. */
export async function notify(
  userId: string,
  type: NotificationType,
  data: Record<string, unknown> = {},
  opts: { link?: string; dedupeKey?: string } = {},
) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { notificationPrefs: true } });
  const prefs = (user?.notificationPrefs ?? {}) as Record<string, boolean>;
  if (prefs[type] === false) return null;
  try {
    return await prisma.notification.create({
      data: { userId, type, data: data as Prisma.InputJsonValue, link: opts.link, dedupeKey: opts.dedupeKey },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return null; // already sent
    throw e;
  }
}
