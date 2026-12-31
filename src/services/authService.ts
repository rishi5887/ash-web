import { deleteApp, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import type { Department, UserProfile, UserRole } from '../types';
import {
  auth,
  db,
  firebaseConfig,
  handleFirestoreError,
  OperationType,
} from './firebase';

export interface RegisterStudentInput {
  fullName: string;
  email: string;
  password: string;
  studentId: string;
  phone?: string;
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function registerStudent(input: RegisterStudentInput): Promise<UserProfile> {
  const credential = await createUserWithEmailAndPassword(
    auth,
    input.email.trim(),
    input.password
  );
  const { user } = credential;

  await updateProfile(user, { displayName: input.fullName.trim() });

  const profilePayload: Record<string, unknown> = {
    uid: user.uid,
    fullName: input.fullName.trim().slice(0, 120),
    email: input.email.trim().toLowerCase().slice(0, 180),
    studentId: input.studentId.trim().slice(0, 40),
    role: 'student' satisfies UserRole,
    accountStatus: 'active',
    createdAt: serverTimestamp(),
  };

  if (input.phone?.trim()) {
    profilePayload.phone = input.phone.trim().slice(0, 24);
  }

  try {
    await setDoc(doc(db, 'users', user.uid), profilePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}`);
  }

  return {
    uid: user.uid,
    fullName: profilePayload.fullName as string,
    email: profilePayload.email as string,
    studentId: profilePayload.studentId as string,
    role: 'student',
    accountStatus: 'active',
    phone: profilePayload.phone as string | undefined,
    createdAt: new Date(),
  };
}

export async function loginWithEmail(email: string, password: string): Promise<UserProfile | null> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  const profile = await fetchUserProfile(credential.user.uid);

  if (profile && profile.accountStatus === 'inactive') {
    await signOut(auth);
    throw new Error('This account has been deactivated by an administrator.');
  }

  return profile;
}

export async function logoutCurrentUser(): Promise<void> {
  await signOut(auth);
}

export interface CreateStaffInput {
  fullName: string;
  email: string;
  password: string;
  employeeId: string;
  phone?: string;
  department: Department;
  specialization: string;
  role: 'maintenance' | 'admin';
}

/**
 * Provisions a maintenance staff or secondary admin account using an isolated
 * secondary FirebaseApp instance so the signed-in admin session is preserved.
 */
export async function provisionStaffAccount(input: CreateStaffInput): Promise<UserProfile> {
  const secondaryAppName = `staff-provision-${Date.now()}`;
  const secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
  const secondaryAuth = getAuth(secondaryApp);

  try {
    const credential = await createUserWithEmailAndPassword(
      secondaryAuth,
      input.email.trim(),
      input.password
    );
    const newUid = credential.user.uid;
    await updateProfile(credential.user, { displayName: input.fullName.trim() });
    await signOut(secondaryAuth);

    const profileDoc: Record<string, unknown> = {
      uid: newUid,
      fullName: input.fullName.trim().slice(0, 120),
      email: input.email.trim().toLowerCase().slice(0, 180),
      studentId: input.employeeId.trim().slice(0, 40),
      employeeId: input.employeeId.trim().slice(0, 40),
      role: input.role,
      accountStatus: 'active',
      createdAt: serverTimestamp(),
    };

    if (input.phone?.trim()) {
      profileDoc.phone = input.phone.trim().slice(0, 24);
    }

    if (input.role === 'maintenance') {
      profileDoc.department = input.department;
      profileDoc.specialization = input.specialization.trim().slice(0, 120);
    }

    // Write profile using the primary authenticated admin Firestore session
    try {
      await setDoc(doc(db, 'users', newUid), profileDoc);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${newUid}`);
    }

    return {
      uid: newUid,
      fullName: profileDoc.fullName as string,
      email: profileDoc.email as string,
      studentId: profileDoc.studentId as string,
      employeeId: profileDoc.employeeId as string,
      role: input.role,
      accountStatus: 'active',
      phone: profileDoc.phone as string | undefined,
      department: input.role === 'maintenance' ? input.department : undefined,
      specialization:
        input.role === 'maintenance' ? (profileDoc.specialization as string) : undefined,
      createdAt: new Date(),
    };
  } finally {
    await deleteApp(secondaryApp).catch(() => undefined);
  }
}
