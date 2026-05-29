export const ISSUE_TYPES = [
  { value: 'pothole', label: 'Pothole', icon: '🕳️' },
  { value: 'garbage', label: 'Garbage', icon: '🗑️' },
  { value: 'water_leak', label: 'Water Leak', icon: '💧' },
  { value: 'broken_light', label: 'Broken Light', icon: '💡' },
  { value: 'damaged_road', label: 'Damaged Road', icon: '🛣️' },
  { value: 'open_drain', label: 'Open Drain', icon: '🚧' },
  { value: 'encroachment', label: 'Encroachment', icon: '🏗️' },
  { value: 'sewage', label: 'Sewage', icon: '🚽' },
  { value: 'tree_fallen', label: 'Tree Fallen', icon: '🌳' },
  { value: 'illegal_dumping', label: 'Illegal Dumping', icon: '🗑️' },
  { value: 'footpath_damage', label: 'Footpath Damage', icon: '🚶' },
  { value: 'other', label: 'Other', icon: '📋' },
];

export const STATUSES = [
  { value: 'pending', label: 'Pending' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved_pending_verification', label: 'Resolved' },
  { value: 'verified_resolved', label: 'Verified' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'escalated', label: 'Escalated' },
];

export const MAP_CONFIG = {
  center: [23.2599, 77.4126],
  zoom: 13,
  tileUrl: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '&copy; OpenStreetMap contributors',
};

export const SEVERITY_LEVELS = [
  { min: 1, max: 3, label: 'Low', color: '#718096' },
  { min: 4, max: 5, label: 'Medium', color: '#C47F00' },
  { min: 6, max: 7, label: 'High', color: '#E07818' },
  { min: 8, max: 9, label: 'Critical', color: '#D12B2B' },
  { min: 10, max: 10, label: 'Emergency', color: '#7A1515' },
];

export const IMPACT_LEVELS = [
  { value: 'individual', label: 'Individual Issue', color: '#718096', bgColor: '#E2E8F0', icon: '👤', min: 1, max: 1 },
  { value: 'community', label: 'Community Issue', color: '#C47F00', bgColor: '#FEF3C7', icon: '👥', min: 2, max: 4 },
  { value: 'high_impact', label: 'High Impact Issue', color: '#E07818', bgColor: '#FED7AA', icon: '🔥', min: 5, max: 9 },
  { value: 'critical_community', label: 'Critical Community Issue', color: '#D12B2B', bgColor: '#FECACA', icon: '🚨', min: 10, max: Infinity },
];

export const CHART_COLORS = [
  '#1F3A5F', '#F28C2A', '#27A85E', '#D12B2B', '#C47F00',
  '#5580AE', '#F5A24E', '#4DC97E', '#E05555', '#E8A800',
];

export const BHOPAL_WARDS = [
  'Ward 1', 'Ward 2', 'Ward 3', 'Ward 4', 'Ward 5',
  'Ward 6', 'Ward 7', 'Ward 8', 'Ward 9', 'Ward 10', 'Ward 11',
];

// Alias for backward compatibility
export const BHILAI_WARDS = BHOPAL_WARDS;
