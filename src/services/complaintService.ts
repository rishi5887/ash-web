import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { CAMPUS_LOCATIONS } from '../constants/campus';
import type {
  AiSuggestion,
  Complaint,
  ComplaintCategory,
  ComplaintSeverity,
  ComplaintStatus,
  ComplaintSummary,
  Coordinates,
  DuplicateMatch,
  StatusHistoryEntry,
  UserProfile,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';
import { createNotification } from './notificationService';
import { calculatePriority, getPriorityLabelFromScore } from './priorityService';

async function getNextComplaintId(): Promise<string> {
  const year = new Date().getFullYear();
  const counterRef = doc(db, 'counters', 'complaints');

  const nextCount = await runTransaction(db, async (tx) => {
    const snap = await tx.get(counterRef);
    if (!snap.exists()) {
      tx.set(counterRef, { count: 1, updatedAt: serverTimestamp() });
      return 1;
    }
    const current = Number(snap.data().count ?? 0);
    const incremented = current + 1;
    tx.update(counterRef, { count: incremented, updatedAt: serverTimestamp() });
    return incremented;
  });

  return `CE-${year}-${String(nextCount).padStart(4, '0')}`;
}

export async function listComplaintSummaries(): Promise<ComplaintSummary[]> {
  try {
    const q = query(
      collection(db, 'complaintSummaries'),
      orderBy('createdAt', 'desc'),
      limit(120)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ComplaintSummary, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'complaintSummaries');
  }
}

export async function createComplaint(params: {
  student: UserProfile;
  title: string;
  description: string;
  location: string;
  category: ComplaintCategory;
  severity: ComplaintSeverity;
  imageDataUrl: string;
  aiSuggestion: AiSuggestion | null;
  duplicateMatches: DuplicateMatch[];
  locationCoords: Coordinates | null;
}): Promise<{ docId: string; complaintId: string }> {
  const complaintId = await getNextComplaintId();
  const complaintRef = doc(collection(db, 'complaints'));
  const summaryRef = doc(db, 'complaintSummaries', complaintRef.id);

  const sanitizedMatches: DuplicateMatch[] = params.duplicateMatches
    .slice(0, 5)
    .map((m) => {
      const entry: DuplicateMatch = {
        complaintId: m.complaintId.slice(0, 32),
        similarity: Math.max(0, Math.min(100, Math.round(m.similarity))),
        status: m.status.slice(0, 30),
        location: m.location.slice(0, 120),
        title: m.title.slice(0, 140),
      };
      if (m.docId) entry.docId = m.docId.slice(0, 128);
      if (typeof m.upvoteCount === 'number' && m.upvoteCount >= 0) {
        entry.upvoteCount = Math.floor(m.upvoteCount);
      }
      return entry;
    });

  const { score, label } = calculatePriority(params.severity, sanitizedMatches.length);

  const sanitizedAi: AiSuggestion | null = params.aiSuggestion
    ? {
        predictedCategory: params.aiSuggestion.predictedCategory,
        confidence:
          typeof params.aiSuggestion.confidence === 'number'
            ? Math.max(0, Math.min(1, Number(params.aiSuggestion.confidence.toFixed(2))))
            : null,
        visualDescription: params.aiSuggestion.visualDescription.slice(0, 580),
        isRelevantCampusIssue: Boolean(params.aiSuggestion.isRelevantCampusIssue),
        reasoning: params.aiSuggestion.reasoning.slice(0, 580),
      }
    : null;

  const cleanCoords: Coordinates | null =
    params.locationCoords &&
    Number.isFinite(params.locationCoords.lat) &&
    Number.isFinite(params.locationCoords.lng)
      ? {
          lat: Number(params.locationCoords.lat.toFixed(6)),
          lng: Number(params.locationCoords.lng.toFixed(6)),
        }
      : null;

  const batch = writeBatch(db);

  batch.set(complaintRef, {
    complaintId,
    userId: params.student.uid,
    studentName: params.student.fullName.slice(0, 120),
    studentId: params.student.studentId.slice(0, 40),
    title: params.title.trim().slice(0, 140),
    description: params.description.trim().slice(0, 2000),
    location: params.location.trim().slice(0, 120),
    category: params.category,
    severity: params.severity,
    imageDataUrl: params.imageDataUrl,
    aiSuggestion: sanitizedAi,
    duplicateMatches: sanitizedMatches,
    priorityScore: score,
    priorityLabel: label,
    status: 'Pending',
    adminRemarks: '',
    assignedStaffId: '',
    upvoteCount: 0,
    locationCoords: cleanCoords,
    isDemo: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(summaryRef, {
    complaintId,
    title: params.title.trim().slice(0, 140),
    description: params.description.trim().slice(0, 2000),
    location: params.location.trim().slice(0, 120),
    category: params.category,
    severity: params.severity,
    priorityScore: score,
    locationCoords: cleanCoords,
    upvoteCount: 0,
    status: 'Pending',
    isDemo: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `complaints/${complaintRef.id}`);
  }

  await createNotification({
    recipientId: 'admin',
    recipientRole: 'admin',
    senderId: params.student.uid,
    senderName: params.student.fullName,
    type: 'complaint_submitted',
    title: `New complaint: ${complaintId}`,
    message: `${params.title.trim().slice(0, 120)} at ${params.location.trim().slice(0, 80)}.`,
    complaintDocId: complaintRef.id,
    complaintId,
  });

  return { docId: complaintRef.id, complaintId };
}

export async function upvoteComplaintSummary(params: {
  summaryDocId: string;
  complaintId: string;
  user: UserProfile;
}): Promise<{ newCount: number; newPriorityScore: number }> {
  const { summaryDocId, complaintId, user } = params;
  const summaryRef = doc(db, 'complaintSummaries', summaryDocId);
  const upvoteRef = doc(db, 'complaintSummaries', summaryDocId, 'upvotes', user.uid);

  try {
    const result = await runTransaction(db, async (tx) => {
      const existingVote = await tx.get(upvoteRef);
      if (existingVote.exists()) {
        throw new Error('You have already upvoted this issue.');
      }
      const summarySnap = await tx.get(summaryRef);
      if (!summarySnap.exists()) {
        throw new Error('This complaint summary could not be found.');
      }
      const data = summarySnap.data() as ComplaintSummary;
      if (data.status === 'Resolved') {
        throw new Error('Resolved complaints cannot be upvoted.');
      }

      const nextCount = Number(data.upvoteCount ?? 0) + 1;
      const currentScore = Number(data.priorityScore ?? 30);
      const nextScore = Math.min(100, currentScore + (nextCount <= 4 ? 5 : 0));

      tx.set(upvoteRef, {
        userId: user.uid,
        complaintDocId: summaryDocId,
        complaintId,
        createdAt: serverTimestamp(),
      });

      tx.update(summaryRef, {
        upvoteCount: nextCount,
        priorityScore: nextScore,
      });

      return { newCount: nextCount, newPriorityScore: nextScore };
    });

    await createNotification({
      recipientId: 'admin',
      recipientRole: 'admin',
      senderId: user.uid,
      senderName: user.fullName,
      type: 'duplicate_upvoted',
      title: `Duplicate upvote: ${complaintId}`,
      message: `${user.fullName} confirmed "${complaintId}" affects them too (${result.newCount} upvotes).`,
      complaintDocId: summaryDocId,
      complaintId,
    });

    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `complaintSummaries/${summaryDocId}/upvotes/${user.uid}`);
  }
}

export async function listStudentComplaints(studentUid: string): Promise<Complaint[]> {
  try {
    const q = query(
      collection(db, 'complaints'),
      where('userId', '==', studentUid),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Complaint, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'complaints');
  }
}

export async function listAllComplaints(): Promise<Complaint[]> {
  try {
    const q = query(
      collection(db, 'complaints'),
      orderBy('createdAt', 'desc'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Complaint, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'complaints');
  }
}

export async function listAssignedComplaints(staffUid: string): Promise<Complaint[]> {
  try {
    const q = query(
      collection(db, 'complaints'),
      where('assignedStaffId', '==', staffUid),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Complaint, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'complaints');
  }
}

export async function getComplaintByDocId(docId: string): Promise<Complaint | null> {
  try {
    const snap = await getDoc(doc(db, 'complaints', docId));
    if (!snap.exists()) return null;
    return {
      id: snap.id,
      ...(snap.data() as Omit<Complaint, 'id'>),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `complaints/${docId}`);
  }
}

export async function findComplaintSummaryByCode(
  complaintCode: string
): Promise<ComplaintSummary | null> {
  const normalized = complaintCode.trim().toUpperCase();
  if (!normalized) return null;
  try {
    const q = query(
      collection(db, 'complaintSummaries'),
      where('complaintId', '==', normalized),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return {
      id: d.id,
      ...(d.data() as Omit<ComplaintSummary, 'id'>),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'complaintSummaries');
  }
}

export async function listStatusHistory(
  complaint: Complaint,
  viewer: UserProfile
): Promise<StatusHistoryEntry[]> {
  try {
    const colRef = collection(db, 'statusHistory');
    let q;
    if (viewer.role === 'admin') {
      q = query(
        colRef,
        where('complaintDocId', '==', complaint.id),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
    } else if (viewer.role === 'maintenance') {
      q = query(
        colRef,
        where('assignedStaffId', '==', viewer.uid),
        where('complaintDocId', '==', complaint.id),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
    } else {
      q = query(
        colRef,
        where('complaintOwnerId', '==', viewer.uid),
        where('complaintDocId', '==', complaint.id),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
    }

    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<StatusHistoryEntry, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'statusHistory');
  }
}

export async function assignStaffToComplaint(params: {
  complaint: Complaint;
  staff: UserProfile;
  admin: UserProfile;
  remark: string;
}): Promise<void> {
  const { complaint, staff, admin, remark } = params;
  const isReassign = Boolean(complaint.assignedStaffId && complaint.assignedStaffId !== staff.uid);

  const complaintRef = doc(db, 'complaints', complaint.id);
  const historyRef = doc(collection(db, 'statusHistory'));
  const cleanRemark =
    remark.trim().slice(0, 1000) ||
    `${isReassign ? 'Reassigned' : 'Assigned'} to ${staff.fullName} (${staff.department ?? 'Maintenance'}).`;

  const batch = writeBatch(db);
  batch.update(complaintRef, {
    assignedStaffId: staff.uid,
    assignedStaffName: staff.fullName.slice(0, 120),
    assignedBy: admin.uid,
    assignedAt: serverTimestamp(),
    adminRemarks: cleanRemark,
    updatedAt: serverTimestamp(),
  });

  batch.set(historyRef, {
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
    complaintOwnerId: complaint.userId,
    previousStatus: complaint.status,
    newStatus: complaint.status,
    updatedBy: admin.uid,
    updatedByName: admin.fullName.slice(0, 120),
    updatedByRole: 'admin',
    assignedStaffId: staff.uid,
    remark: cleanRemark,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `complaints/${complaint.id}`);
  }

  await createNotification({
    recipientId: staff.uid,
    recipientRole: 'maintenance',
    senderId: admin.uid,
    senderName: admin.fullName,
    type: isReassign ? 'assignment_changed' : 'complaint_assigned',
    title: `Assigned: ${complaint.complaintId}`,
    message: `"${complaint.title}" at ${complaint.location} has been assigned to you.`,
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
  });

  await createNotification({
    recipientId: complaint.userId,
    recipientRole: 'student',
    senderId: admin.uid,
    senderName: admin.fullName,
    type: 'complaint_assigned',
    title: `Staff assigned: ${complaint.complaintId}`,
    message: `${staff.fullName} (${staff.department ?? 'Maintenance'}) is assigned to your report.`,
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
  });
}

export async function staffAcceptAndStartWork(params: {
  complaint: Complaint;
  staff: UserProfile;
  staffRemarks: string;
}): Promise<void> {
  const { complaint, staff, staffRemarks } = params;
  const cleanRemark =
    staffRemarks.trim().slice(0, 1000) || `Work started by ${staff.fullName}.`;

  const complaintRef = doc(db, 'complaints', complaint.id);
  const summaryRef = doc(db, 'complaintSummaries', complaint.id);
  const historyRef = doc(collection(db, 'statusHistory'));

  const batch = writeBatch(db);
  batch.update(complaintRef, {
    status: 'In Progress',
    acceptedAt: serverTimestamp(),
    staffRemarks: cleanRemark,
    updatedAt: serverTimestamp(),
  });
  batch.update(summaryRef, { status: 'In Progress' });
  batch.set(historyRef, {
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
    complaintOwnerId: complaint.userId,
    previousStatus: complaint.status,
    newStatus: 'In Progress',
    updatedBy: staff.uid,
    updatedByName: staff.fullName.slice(0, 120),
    updatedByRole: 'maintenance',
    assignedStaffId: staff.uid,
    remark: cleanRemark,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `complaints/${complaint.id}`);
  }

  await createNotification({
    recipientId: complaint.userId,
    recipientRole: 'student',
    senderId: staff.uid,
    senderName: staff.fullName,
    type: 'work_started',
    title: `Work started: ${complaint.complaintId}`,
    message: `${staff.fullName} began working on "${complaint.title}".`,
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
  });

  await createNotification({
    recipientId: 'admin',
    recipientRole: 'admin',
    senderId: staff.uid,
    senderName: staff.fullName,
    type: 'work_started',
    title: `In progress: ${complaint.complaintId}`,
    message: `${staff.fullName} accepted and started work.`,
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
  });
}

export async function adminUpdateComplaintStatus(params: {
  complaint: Complaint;
  admin: UserProfile;
  newStatus: ComplaintStatus;
  adminRemarks: string;
}): Promise<void> {
  const { complaint, admin, newStatus, adminRemarks } = params;
  const cleanRemark = adminRemarks.trim().slice(0, 1000) || `Status changed to ${newStatus}.`;

  const complaintRef = doc(db, 'complaints', complaint.id);
  const summaryRef = doc(db, 'complaintSummaries', complaint.id);
  const historyRef = doc(collection(db, 'statusHistory'));

  const batch = writeBatch(db);
  batch.update(complaintRef, {
    status: newStatus,
    adminRemarks: cleanRemark,
    updatedAt: serverTimestamp(),
  });
  batch.update(summaryRef, { status: newStatus });
  batch.set(historyRef, {
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
    complaintOwnerId: complaint.userId,
    previousStatus: complaint.status,
    newStatus,
    updatedBy: admin.uid,
    updatedByName: admin.fullName.slice(0, 120),
    updatedByRole: 'admin',
    assignedStaffId: complaint.assignedStaffId || '',
    remark: cleanRemark,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `complaints/${complaint.id}`);
  }

  await createNotification({
    recipientId: complaint.userId,
    recipientRole: 'student',
    senderId: admin.uid,
    senderName: admin.fullName,
    type: 'status_changed',
    title: `Status updated: ${complaint.complaintId}`,
    message: `Now ${newStatus}. ${cleanRemark.slice(0, 160)}`,
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
  });
}

export async function adminOverridePriority(params: {
  complaint: Complaint;
  admin: UserProfile;
  newScore: number;
  reason: string;
}): Promise<void> {
  const clamped = Math.max(0, Math.min(100, Math.round(params.newScore)));
  const newLabel = getPriorityLabelFromScore(clamped);
  const cleanReason = params.reason.trim().slice(0, 1000);

  const complaintRef = doc(db, 'complaints', params.complaint.id);
  const summaryRef = doc(db, 'complaintSummaries', params.complaint.id);
  const historyRef = doc(collection(db, 'statusHistory'));

  const batch = writeBatch(db);
  batch.update(complaintRef, {
    priorityScore: clamped,
    priorityLabel: newLabel,
    priorityOverrideReason: cleanReason,
    updatedAt: serverTimestamp(),
  });
  batch.update(summaryRef, { priorityScore: clamped });
  batch.set(historyRef, {
    complaintDocId: params.complaint.id,
    complaintId: params.complaint.complaintId,
    complaintOwnerId: params.complaint.userId,
    previousStatus: params.complaint.status,
    newStatus: params.complaint.status,
    updatedBy: params.admin.uid,
    updatedByName: params.admin.fullName.slice(0, 120),
    updatedByRole: 'admin',
    assignedStaffId: params.complaint.assignedStaffId || '',
    remark: `Priority adjusted to ${clamped}/100 (${newLabel}). Reason: ${cleanReason}`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `complaints/${params.complaint.id}`);
  }
}

export async function seedAdminDemoComplaints(admin: UserProfile): Promise<number> {
  const demos: Array<{
    title: string;
    description: string;
    locationIdx: number;
    category: ComplaintCategory;
    severity: ComplaintSeverity;
  }> = [
    {
      title: 'Burst drinking water valve near hostel staircase',
      description:
        'Water has been continuously leaking from the ground-floor valve near the Boys Hostel staircase, causing slippery tiles and water wastage since morning.',
      locationIdx: 4,
      category: 'water_leakage',
      severity: 'High',
    },
    {
      title: 'Deep pothole on Main Gate approach lane',
      description:
        'A wide pothole formed after rain on the main entry road right before the security turn, creating a skidding risk for two-wheelers.',
      locationIdx: 7,
      category: 'pothole',
      severity: 'Critical',
    },
    {
      title: 'Overflowing waste bin behind campus canteen',
      description:
        'The wet-waste container behind the dining hall has been overflowing since yesterday afternoon and needs immediate clearance.',
      locationIdx: 6,
      category: 'garbage',
      severity: 'Medium',
    },
    {
      title: 'Corridor LED tube lights flickering on 2nd floor',
      description:
        'Three LED fixtures outside the PG lab corridor flicker constantly and dim out during evening hours.',
      locationIdx: 1,
      category: 'damaged_equipment',
      severity: 'Low',
    },
  ];

  let created = 0;
  for (const item of demos) {
    const loc = CAMPUS_LOCATIONS[item.locationIdx] ?? CAMPUS_LOCATIONS[0];
    const complaintId = await getNextComplaintId();
    const complaintRef = doc(collection(db, 'complaints'));
    const summaryRef = doc(db, 'complaintSummaries', complaintRef.id);
    const { score, label } = calculatePriority(item.severity, 0);

    const batch = writeBatch(db);
    batch.set(complaintRef, {
      complaintId,
      userId: admin.uid,
      studentName: 'Sample Record',
      studentId: 'DEMO-REF',
      title: item.title,
      description: item.description,
      location: loc.name,
      category: item.category,
      severity: item.severity,
      imageDataUrl: '',
      duplicateMatches: [],
      priorityScore: score,
      priorityLabel: label,
      status: 'Pending',
      adminRemarks: '',
      assignedStaffId: '',
      upvoteCount: 0,
      locationCoords: loc.coords,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(summaryRef, {
      complaintId,
      title: item.title,
      description: item.description,
      location: loc.name,
      category: item.category,
      severity: item.severity,
      priorityScore: score,
      locationCoords: loc.coords,
      upvoteCount: 0,
      status: 'Pending',
      isDemo: true,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    created++;
  }
  return created;
}

export async function clearDemoComplaints(): Promise<number> {
  try {
    const q = query(collection(db, 'complaints'), where('isDemo', '==', true), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) return 0;

    const batch = writeBatch(db);
    snap.docs.forEach((d) => {
      batch.delete(d.ref);
      batch.delete(doc(db, 'complaintSummaries', d.id));
    });
    await batch.commit();
    return snap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'complaints');
  }
}
