export function formatDate(date) {
  if (!date) return '';
  const d = new Date(date);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(date) {
  if (!date) return '';
  const d = new Date(date);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export function timeAgo(date) {
  if (!date) return '';
  const seconds = Math.floor((new Date() - new Date(date)) / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(date);
}

export function formatNumber(num) {
  if (num === undefined || num === null) return '0';
  return num.toLocaleString('en-IN');
}

export function capitalizeFirst(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1).replace(/_/g, ' ');
}

export function getStatusColor(status) {
  const colors = {
    pending: 'status-pending',
    assigned: 'status-assigned',
    in_progress: 'status-in-progress',
    resolved_pending_verification: 'status-resolved',
    verified_resolved: 'status-verified',
    rejected: 'status-rejected',
    escalated: 'status-escalated',
  };
  return colors[status] || 'status-pending';
}

export function getStatusLabel(status) {
  const labels = {
    pending: 'Pending',
    assigned: 'Assigned',
    in_progress: 'In Progress',
    resolved_pending_verification: 'Resolved',
    verified_resolved: 'Verified',
    rejected: 'Rejected',
    escalated: 'Escalated',
  };
  return labels[status] || status;
}

export function getSeverityColor(severity) {
  if (severity <= 3) return 'severity-low';
  if (severity <= 5) return 'severity-medium';
  if (severity <= 7) return 'severity-high';
  return 'severity-critical';
}

export function getSeverityBgColor(severity) {
  if (severity <= 3) return '#718096';
  if (severity <= 5) return '#C47F00';
  if (severity <= 7) return '#E07818';
  if (severity <= 9) return '#D12B2B';
  return '#7A1515';
}

export function getIssueTypeLabel(type) {
  const labels = {
    pothole: 'Pothole',
    garbage: 'Garbage',
    water_leak: 'Water Leak',
    broken_light: 'Broken Light',
    damaged_road: 'Damaged Road',
    open_drain: 'Open Drain',
    encroachment: 'Encroachment',
    sewage: 'Sewage',
    tree_fallen: 'Tree Fallen',
    illegal_dumping: 'Illegal Dumping',
    footpath_damage: 'Footpath Damage',
    other: 'Other',
  };
  return labels[type] || (type ? type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : 'Unknown');
}

export function getIssueTypeIcon(type) {
  const icons = {
    pothole: '🕳️',
    garbage: '🗑️',
    water_leak: '💧',
    broken_light: '💡',
    damaged_road: '🛣️',
    open_drain: '🚧',
    encroachment: '🏗️',
    sewage: '🚽',
    tree_fallen: '🌳',
    illegal_dumping: '♻️',
    footpath_damage: '🚶',
    other: '📋',
  };
  return icons[type] || '📋';
}

export function getImpactLevel(reportCount) {
  const count = reportCount || 1;
  if (count >= 10) return 'critical_community';
  if (count >= 5) return 'high_impact';
  if (count >= 2) return 'community';
  return 'individual';
}

export function getImpactLevelLabel(level) {
  const labels = {
    individual: 'Individual Issue',
    community: 'Community Issue',
    high_impact: 'High Impact Issue',
    critical_community: 'Critical Community Issue',
  };
  return labels[level] || 'Individual Issue';
}

export function getImpactLevelColor(level) {
  const colors = {
    individual: '#718096',
    community: '#C47F00',
    high_impact: '#E07818',
    critical_community: '#D12B2B',
  };
  return colors[level] || '#718096';
}

export function getImpactLevelBgColor(level) {
  const colors = {
    individual: '#E2E8F0',
    community: '#FEF3C7',
    high_impact: '#FED7AA',
    critical_community: '#FECACA',
  };
  return colors[level] || '#E2E8F0';
}

export function getImpactLevelIcon(level) {
  const icons = {
    individual: '👤',
    community: '👥',
    high_impact: '🔥',
    critical_community: '🚨',
  };
  return icons[level] || '👤';
}

export function getHealthScoreColor(score) {
  if (score >= 80) return '#27A85E';
  if (score >= 60) return '#C47F00';
  if (score >= 40) return '#E07818';
  return '#D12B2B';
}
