import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { toDateObject } from '../constants/campus';
import type { Complaint, NotificationItem, NotificationType, UserRole } from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface CreateNotificationInput {
  recipientId: string;
  recipientRole: UserRole;
  senderId: string;
  senderName: string;
  type: NotificationType;
  title: string;
  message: string;
  complaintDocId?: string;
  complaintId?: string;
}

export async function createNotification(input: CreateNotificationInput): Promise<void> {
  const payload: Record<string, unknown> = {
    recipientId: input.recipientId.slice(0, 128),
    recipientRole: input.recipientRole,
    senderId: input.senderId.slice(0, 128),
    senderName: input.senderName.slice(0, 120),
    type: input.type,
    title: input.title.slice(0, 140),
    message: input.message.slice(0, 500),
    isRead: false,
    createdAt: serverTimestamp(),
  };

  if (input.complaintDocId) payload.complaintDocId = input.complaintDocId.slice(0, 128);
  if (input.complaintId) payload.complaintId = input.complaintId.slice(0, 32);

  try {
    await addDoc(collection(db, 'notifications'), payload);
  } catch (error) {
    console.warn('Notification skipped:', error);
  }
}

export function subscribeToNotifications(
  userId: string,
  role: UserRole,
  onData: (items: NotificationItem[]) => void
): Unsubscribe {
  const colRef = collection(db, 'notifications');
  const q =
    role === 'admin'
      ? query(colRef, where('recipientRole', '==', 'admin'), orderBy('createdAt', 'desc'), limit(40))
      : query(colRef, where('recipientId', '==', userId), orderBy('createdAt', 'desc'), limit(40));

  return onSnapshot(
    q,
    (snap) => {
      const items: NotificationItem[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<NotificationItem, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    }
  );
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function removeNotification(notificationId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notifications', notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `notifications/${notificationId}`);
  }
}

export function isComplaintOverdue(complaint: Complaint, thresholdHours = 48): boolean {
  if (complaint.status !== 'Pending') return false;
  const created = toDateObject(complaint.createdAt);
  if (!created) return false;
  const elapsedHours = (Date.now() - created.getTime()) / (1000 * 60 * 60);
  return elapsedHours >= thresholdHours;
}
