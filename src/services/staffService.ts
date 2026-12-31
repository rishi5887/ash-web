import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { AccountStatus, Department, UserProfile } from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

export async function listMaintenanceStaff(): Promise<UserProfile[]> {
  try {
    const q = query(
      collection(db, 'users'),
      where('role', '==', 'maintenance'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function updateStaffProfile(
  uid: string,
  updates: {
    fullName: string;
    phone?: string;
    department: Department;
    specialization: string;
    employeeId: string;
  }
): Promise<void> {
  const payload: Record<string, unknown> = {
    fullName: updates.fullName.trim().slice(0, 120),
    department: updates.department,
    specialization: updates.specialization.trim().slice(0, 120),
    employeeId: updates.employeeId.trim().slice(0, 40),
    studentId: updates.employeeId.trim().slice(0, 40),
  };
  if (updates.phone !== undefined) {
    payload.phone = updates.phone.trim().slice(0, 24);
  }

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function toggleStaffAccountStatus(
  uid: string,
  nextStatus: AccountStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), { accountStatus: nextStatus });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}
