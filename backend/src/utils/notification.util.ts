import { NotificationType, UserRole } from '@prisma/client';
import { prisma } from '../config/prisma';

interface NotifyStaffParams {
  type: NotificationType;
  title: string;
  message: string;
  referenceId?: string;
  excludeUserIds?: string[];
}

/**
 * Dispara notificações para todos os usuários ADMIN e STAFF_PORTARIA,
 * evitando duplicidade para usuários já notificados ou autores da ação.
 */
export async function notifyAdminsAndStaff({
  type,
  title,
  message,
  referenceId,
  excludeUserIds = [],
}: NotifyStaffParams): Promise<void> {
  try {
    const staffUsers = await prisma.user.findMany({
      where: {
        role: { in: [UserRole.ADMIN, UserRole.STAFF_PORTARIA] },
        ...(excludeUserIds.length > 0 ? { id: { notIn: excludeUserIds } } : {}),
      },
      select: { id: true },
    });

    if (staffUsers.length === 0) return;

    await prisma.notification.createMany({
      data: staffUsers.map((u) => ({
        userId: u.id,
        type,
        title,
        message,
        referenceId: referenceId ?? null,
      })),
    });
  } catch (err) {
    console.error('[NotificationUtil] Falha ao notificar administradores:', err);
  }
}
