import type {
  ComplaintCategory,
  ComplaintSeverity,
  ComplaintStatus,
  Coordinates,
  Department,
} from '../types';

export interface CampusLocationPreset {
  id: string;
  name: string;
  shortCode: string;
  zone: string;
  coords: Coordinates;
  recommendedDepartment: Department;
}

// VTU Regional Campus Kalaburagi (approximate center coordinates)
export const VTU_CAMPUS_CENTER: Coordinates = {
  lat: 17.3297,
  lng: 76.8343,
};

export const CAMPUS_LOCATIONS: CampusLocationPreset[] = [
  {
    id: 'admin-block',
    name: 'Administrative Block',
    shortCode: 'ADM',
    zone: 'Central Zone',
    coords: { lat: 17.3299, lng: 76.8342 },
    recommendedDepartment: 'General Maintenance',
  },
  {
    id: 'cse-block',
    name: 'CSE & PG Academic Block',
    shortCode: 'CSE',
    zone: 'North Academic',
    coords: { lat: 17.3306, lng: 76.8348 },
    recommendedDepartment: 'Electrical',
  },
  {
    id: 'ece-lab',
    name: 'ECE & Instrumentation Wing',
    shortCode: 'ECE',
    zone: 'North Academic',
    coords: { lat: 17.3308, lng: 76.8336 },
    recommendedDepartment: 'Electrical',
  },
  {
    id: 'central-library',
    name: 'Central Library & Digital Hub',
    shortCode: 'LIB',
    zone: 'Central Zone',
    coords: { lat: 17.3295, lng: 76.8351 },
    recommendedDepartment: 'General Maintenance',
  },
  {
    id: 'boys-hostel',
    name: 'Boys Hostel Block A',
    shortCode: 'BHA',
    zone: 'Residential East',
    coords: { lat: 17.3289, lng: 76.8362 },
    recommendedDepartment: 'Plumbing',
  },
  {
    id: 'girls-hostel',
    name: 'Girls Hostel & Courtyard',
    shortCode: 'GHC',
    zone: 'Residential West',
    coords: { lat: 17.3291, lng: 76.8325 },
    recommendedDepartment: 'Plumbing',
  },
  {
    id: 'canteen',
    name: 'Campus Canteen & Dining Hall',
    shortCode: 'CNT',
    zone: 'Student Commons',
    coords: { lat: 17.3287, lng: 76.8344 },
    recommendedDepartment: 'Sanitation / Housekeeping',
  },
  {
    id: 'main-gate-road',
    name: 'Main Gate Approach Road',
    shortCode: 'MGR',
    zone: 'South Entrance',
    coords: { lat: 17.3279, lng: 76.8341 },
    recommendedDepartment: 'Civil / Road Maintenance',
  },
  {
    id: 'auditorium',
    name: 'Seminar Hall & Auditorium',
    shortCode: 'AUD',
    zone: 'Central Zone',
    coords: { lat: 17.3302, lng: 76.8331 },
    recommendedDepartment: 'Electrical',
  },
  {
    id: 'sports-ground',
    name: 'Sports Ground & Parking Lot',
    shortCode: 'SPT',
    zone: 'West Campus',
    coords: { lat: 17.3283, lng: 76.8328 },
    recommendedDepartment: 'Civil / Road Maintenance',
  },
];

export const CATEGORY_OPTIONS: Array<{
  value: ComplaintCategory;
  label: string;
  description: string;
  suggestedDepartment: Department;
}> = [
  {
    value: 'garbage',
    label: 'Garbage & Waste',
    description: 'Overflowing bins, litter piles, or sanitation hazards',
    suggestedDepartment: 'Sanitation / Housekeeping',
  },
  {
    value: 'pothole',
    label: 'Pothole / Road Damage',
    description: 'Broken asphalt, sunken slabs, or unsafe walkways',
    suggestedDepartment: 'Civil / Road Maintenance',
  },
  {
    value: 'water_leakage',
    label: 'Water Leakage',
    description: 'Burst pipes, leaking taps, tank overflow, or seepage',
    suggestedDepartment: 'Plumbing',
  },
  {
    value: 'damaged_equipment',
    label: 'Damaged Equipment',
    description: 'Broken lights, fans, benches, lab fixtures, or wiring',
    suggestedDepartment: 'Electrical',
  },
];

export const SEVERITY_OPTIONS: Array<{
  value: ComplaintSeverity;
  label: string;
  baseScore: number;
  hint: string;
}> = [
  { value: 'Low', label: 'Low', baseScore: 10, hint: 'Minor inconvenience, non-urgent' },
  { value: 'Medium', label: 'Medium', baseScore: 30, hint: 'Needs routine attention within days' },
  { value: 'High', label: 'High', baseScore: 60, hint: 'Disrupts classes, hostel, or safety' },
  { value: 'Critical', label: 'Critical', baseScore: 80, hint: 'Immediate hazard or major outage' },
];

export const DEPARTMENTS: Department[] = [
  'Plumbing',
  'Electrical',
  'Civil / Road Maintenance',
  'Sanitation / Housekeeping',
  'General Maintenance',
];

export const STATUS_OPTIONS: ComplaintStatus[] = [
  'Pending',
  'In Progress',
  'Awaiting Verification',
  'Resolved',
];

export function getCategoryLabel(category: string): string {
  return CATEGORY_OPTIONS.find((c) => c.value === category)?.label ?? category.replace(/_/g, ' ');
}

export function getSuggestedDepartment(category: ComplaintCategory): Department {
  return (
    CATEGORY_OPTIONS.find((c) => c.value === category)?.suggestedDepartment ??
    'General Maintenance'
  );
}

export function getSeverityColorClasses(severity: ComplaintSeverity): string {
  switch (severity) {
    case 'Critical':
      return 'text-red-700';
    case 'High':
      return 'text-amber-700';
    case 'Medium':
      return 'text-sky-700';
    default:
      return 'text-slate-600';
  }
}

export function getStatusColorClasses(status: ComplaintStatus): string {
  switch (status) {
    case 'Resolved':
      return 'text-emerald-700';
    case 'Awaiting Verification':
      return 'text-violet-700';
    case 'In Progress':
      return 'text-amber-700';
    default:
      return 'text-slate-700';
  }
}

export function formatTimestamp(value: unknown): string {
  if (!value) return '—';
  let date: Date | null = null;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  } else if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    date = (value as { toDate: () => Date }).toDate();
  }
  if (!date) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function toDateObject(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value === 'string') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate();
  }
  return null;
}
