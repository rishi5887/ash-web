import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { Complaint, ResolutionReport, UserProfile } from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';
import { createNotification } from './notificationService';

export async function listResolutionReportsForComplaint(
  complaint: Complaint,
  viewer: UserProfile
): Promise<ResolutionReport[]> {
  try {
    const colRef = collection(db, 'resolutionReports');
    let q;
    if (viewer.role === 'admin') {
      q = query(
        colRef,
        where('complaintDocId', '==', complaint.id),
        orderBy('submittedAt', 'desc'),
        limit(20)
      );
    } else if (viewer.role === 'maintenance') {
      q = query(
        colRef,
        where('staffId', '==', viewer.uid),
        where('complaintDocId', '==', complaint.id),
        orderBy('submittedAt', 'desc'),
        limit(20)
      );
    } else {
      q = query(
        colRef,
        where('complaintOwnerId', '==', viewer.uid),
        where('complaintDocId', '==', complaint.id),
        orderBy('submittedAt', 'desc'),
        limit(20)
      );
    }

    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ResolutionReport, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'resolutionReports');
  }
}

export async function submitResolutionReport(params: {
  complaint: Complaint;
  staff: UserProfile;
  workDescription: string;
  completionImageDataUrl: string;
}): Promise<string> {
  const { complaint, staff, workDescription, completionImageDataUrl } = params;
  const reportRef = doc(collection(db, 'resolutionReports'));
  const historyRef = doc(collection(db, 'statusHistory'));
  const complaintRef = doc(db, 'complaints', complaint.id);
  const summaryRef = doc(db, 'complaintSummaries', complaint.id);

  const batch = writeBatch(db);

  batch.set(reportRef, {
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
    complaintOwnerId: complaint.userId,
    staffId: staff.uid,
    staffName: staff.fullName.slice(0, 120),
    staffDepartment: (staff.department ?? 'General Maintenance').slice(0, 80),
    workDescription: workDescription.trim().slice(0, 2000),
    completionImageDataUrl,
    verificationStatus: 'Pending Verification',
    submittedAt: serverTimestamp(),
  });

  batch.update(complaintRef, {
    status: 'Awaiting Verification',
    latestReportId: reportRef.id,
    staffRemarks: workDescription.trim().slice(0, 1000),
    updatedAt: serverTimestamp(),
  });

  batch.update(summaryRef, {
    status: 'Awaiting Verification',
  });

  batch.set(historyRef, {
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
    complaintOwnerId: complaint.userId,
    previousStatus: complaint.status,
    newStatus: 'Awaiting Verification',
    updatedBy: staff.uid,
    updatedByName: staff.fullName.slice(0, 120),
    updatedByRole: 'maintenance',
    assignedStaffId: staff.uid,
    remark: `Completion report submitted: ${workDescription.trim().slice(0, 400)}`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `resolutionReports/${reportRef.id}`);
  }

  await createNotification({
    recipientId: 'admin',
    recipientRole: 'admin',
    senderId: staff.uid,
    senderName: staff.fullName,
    type: 'report_submitted',
    title: `Verification requested: ${complaint.complaintId}`,
    message: `${staff.fullName} submitted completion proof for "${complaint.title}".`,
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
  });

  await createNotification({
    recipientId: complaint.userId,
    recipientRole: 'student',
    senderId: staff.uid,
    senderName: staff.fullName,
    type: 'status_changed',
    title: `Repair awaiting verification`,
    message: `Maintenance completed work on ${complaint.complaintId}. Pending admin verification.`,
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
  });

  return reportRef.id;
}

export async function verifyResolutionReport(params: {
  complaint: Complaint;
  report: ResolutionReport;
  admin: UserProfile;
  decision: 'Approved' | 'Rejected';
  remarks: string;
}): Promise<void> {
  const { complaint, report, admin, decision, remarks } = params;
  const nextStatus = decision === 'Approved' ? 'Resolved' : 'In Progress';
  const cleanRemarks = remarks.trim().slice(0, 1000);

  const reportRef = doc(db, 'resolutionReports', report.id);
  const complaintRef = doc(db, 'complaints', complaint.id);
  const summaryRef = doc(db, 'complaintSummaries', complaint.id);
  const historyRef = doc(collection(db, 'statusHistory'));

  const batch = writeBatch(db);

  batch.update(reportRef, {
    verificationStatus: decision,
    verifiedBy: admin.uid,
    verifiedByName: admin.fullName.slice(0, 120),
    verificationRemarks: cleanRemarks,
    verifiedAt: serverTimestamp(),
  });

  batch.update(complaintRef, {
    status: nextStatus,
    adminRemarks: cleanRemarks,
    updatedAt: serverTimestamp(),
  });

  batch.update(summaryRef, {
    status: nextStatus,
  });

  batch.set(historyRef, {
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
    complaintOwnerId: complaint.userId,
    previousStatus: complaint.status,
    newStatus: nextStatus,
    updatedBy: admin.uid,
    updatedByName: admin.fullName.slice(0, 120),
    updatedByRole: 'admin',
    assignedStaffId: complaint.assignedStaffId || report.staffId,
    remark:
      decision === 'Approved'
        ? `Resolution approved. ${cleanRemarks || 'Work verified complete.'}`
        : `Resolution returned for rework. ${cleanRemarks || 'Please review and resubmit proof.'}`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `resolutionReports/${report.id}`);
  }

  await createNotification({
    recipientId: report.staffId,
    recipientRole: 'maintenance',
    senderId: admin.uid,
    senderName: admin.fullName,
    type: decision === 'Approved' ? 'report_approved' : 'report_rejected',
    title:
      decision === 'Approved'
        ? `Report approved: ${complaint.complaintId}`
        : `Rework requested: ${complaint.complaintId}`,
    message:
      cleanRemarks ||
      (decision === 'Approved'
        ? 'Your completion proof was verified and approved.'
        : 'Admin returned this ticket to In Progress.'),
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
  });

  await createNotification({
    recipientId: complaint.userId,
    recipientRole: 'student',
    senderId: admin.uid,
    senderName: admin.fullName,
    type: decision === 'Approved' ? 'report_approved' : 'status_changed',
    title:
      decision === 'Approved'
        ? `Resolved: ${complaint.complaintId}`
        : `Update on ${complaint.complaintId}`,
    message:
      decision === 'Approved'
        ? `Your complaint "${complaint.title}" has been verified and resolved.`
        : `Admin requested additional maintenance work before closing "${complaint.title}".`,
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
  });
}
