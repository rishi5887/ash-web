import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'student' | 'admin' | 'maintenance';
export type AccountStatus = 'active' | 'inactive';

export type Department =
  | 'Plumbing'
  | 'Electrical'
  | 'Civil / Road Maintenance'
  | 'Sanitation / Housekeeping'
  | 'General Maintenance';

export type ComplaintCategory =
  | 'garbage'
  | 'pothole'
  | 'water_leakage'
  | 'damaged_equipment';

export type ComplaintSeverity = 'Low' | 'Medium' | 'High' | 'Critical';

export type ComplaintStatus =
  | 'Pending'
  | 'In Progress'
  | 'Awaiting Verification'
  | 'Resolved';

export type VerificationStatus = 'Pending Verification' | 'Approved' | 'Rejected';

export type NotificationType =
  | 'complaint_submitted'
  | 'complaint_assigned'
  | 'assignment_changed'
  | 'work_started'
  | 'status_changed'
  | 'report_submitted'
  | 'report_approved'
  | 'report_rejected'
  | 'info_requested'
  | 'overdue_alert'
  | 'duplicate_upvoted';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  studentId: string;
  role: UserRole;
  accountStatus?: AccountStatus;
  employeeId?: string;
  phone?: string;
  department?: Department;
  specialization?: string;
  createdAt: Timestamp | Date | string;
}

export interface AiSuggestion {
  predictedCategory: ComplaintCategory | 'unknown';
  confidence?: number | null;
  visualDescription: string;
  isRelevantCampusIssue: boolean;
  reasoning: string;
}

export interface DuplicateMatch {
  complaintId: string;
  docId?: string;
  similarity: number;
  status: string;
  location: string;
  title: string;
  upvoteCount?: number;
}

export interface Complaint {
  id: string;
  complaintId: string;
  userId: string;
  studentName: string;
  studentId: string;
  title: string;
  description: string;
  location: string;
  category: ComplaintCategory;
  severity: ComplaintSeverity;
  imageDataUrl: string;
  aiSuggestion?: AiSuggestion | null;
  duplicateMatches: DuplicateMatch[];
  priorityScore: number;
  priorityLabel: ComplaintSeverity;
  priorityOverrideReason?: string;
  status: ComplaintStatus;
  adminRemarks: string;
  staffRemarks?: string;
  assignedStaffId?: string;
  assignedStaffName?: string;
  assignedBy?: string;
  assignedAt?: Timestamp | Date | string | null;
  acceptedAt?: Timestamp | Date | string | null;
  latestReportId?: string;
  locationCoords?: Coordinates | null;
  upvoteCount?: number;
  isDemo: boolean;
  createdAt: Timestamp | Date | string;
  updatedAt: Timestamp | Date | string;
}

export interface ComplaintSummary {
  id: string;
  complaintId: string;
  title: string;
  description: string;
  location: string;
  category: ComplaintCategory;
  severity?: ComplaintSeverity;
  priorityScore?: number;
  locationCoords?: Coordinates | null;
  upvoteCount?: number;
  status: ComplaintStatus;
  isDemo: boolean;
  createdAt: Timestamp | Date | string;
}

export interface StatusHistoryEntry {
  id: string;
  complaintDocId: string;
  complaintId: string;
  complaintOwnerId: string;
  previousStatus: ComplaintStatus;
  newStatus: ComplaintStatus;
  updatedBy: string;
  updatedByName: string;
  updatedByRole?: UserRole;
  assignedStaffId?: string;
  remark: string;
  createdAt: Timestamp | Date | string;
}

export interface ResolutionReport {
  id: string;
  complaintDocId: string;
  complaintId: string;
  complaintOwnerId: string;
  staffId: string;
  staffName: string;
  staffDepartment: string;
  workDescription: string;
  completionImageDataUrl: string;
  verificationStatus: VerificationStatus;
  verifiedBy?: string;
  verifiedByName?: string;
  verificationRemarks?: string;
  submittedAt: Timestamp | Date | string;
  verifiedAt?: Timestamp | Date | string | null;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  recipientRole: UserRole;
  senderId: string;
  senderName: string;
  type: NotificationType;
  title: string;
  message: string;
  complaintDocId?: string;
  complaintId?: string;
  isRead: boolean;
  createdAt: Timestamp | Date | string;
}
