import { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { Layers, MapPin, Thermometer, Filter } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import { complaintsAPI } from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Button from '../../components/ui/Button';
import { MAP_CONFIG, ISSUE_TYPES, STATUSES } from '../../utils/constants';
import {
  getStatusLabel, getStatusColor, getIssueTypeLabel,
  getIssueTypeIcon, getSeverityBgColor, timeAgo,
  getImpactLevelLabel, getImpactLevelColor, getImpactLevelBgColor,
  getImpactLevelIcon,
} from '../../utils/formatters';
import L from 'leaflet';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

function createIcon(color) {
  return L.divIcon({
    className: 'custom-marker',
    html: `<div style="background:${color};width:24px;height:24px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 24],
    popupAnchor: [0, -24],
  });
}

function HeatmapLayer({ points }) {
  const map = useMap();

  useEffect(() => {
    if (!points || points.length === 0) return;

    const loadHeat = async () => {
      try {
        await import('leaflet.heat');
        const heatData = points.map((p) => [p.lat, p.lng, p.intensity || 0.5]);
        const heat = L.heatLayer(heatData, {
          radius: 25,
          blur: 15,
          maxZoom: 17,
          gradient: { 0.2: '#27A85E', 0.4: '#C47F00', 0.6: '#E07818', 0.8: '#D12B2B', 1.0: '#7A1515' },
        });
        heat.addTo(map);
        return () => map.removeLayer(heat);
      } catch {
        // leaflet.heat not available
      }
    };

    const cleanup = loadHeat();
    return () => { cleanup.then?.((fn) => fn?.()); };
  }, [map, points]);

  return null;
}

export default function IssueMap() {
  const [complaints, setComplaints] = useState([]);
  const [heatmapPoints, setHeatmapPoints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('markers');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({ issueType: '', status: '' });

  useEffect(() => {
    Promise.all([
      complaintsAPI.getAll({ limit: 200 }),
      complaintsAPI.getHeatmap(),
    ])
      .then(([compRes, heatRes]) => {
        setComplaints(compRes.data.complaints || []);
        setHeatmapPoints(heatRes.data.points || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filteredComplaints = complaints.filter((c) => {
    if (filters.issueType && c.issueType !== filters.issueType) return false;
    if (filters.status && c.status !== filters.status) return false;
    return true;
  });

  const filteredHeatmap = heatmapPoints.filter((p) => {
    if (filters.issueType && p.issueType !== filters.issueType) return false;
    return true;
  });

  if (loading) return <LoadingSpinner />;

  return (
    <div>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <div>
            <h1 className="text-2xl font-display font-bold text-gray-900">Issue Map</h1>
            <p className="text-sm text-gray-500">{filteredComplaints.length} issues on map</p>
          </div>
          <div className="flex gap-2">
            <div className="flex bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => setViewMode('markers')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-1 ${
                  viewMode === 'markers' ? 'bg-white shadow-sm text-primary-700' : 'text-gray-500'
                }`}
              >
                <MapPin size={12} /> Markers
              </button>
              <button
                onClick={() => setViewMode('heatmap')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-1 ${
                  viewMode === 'heatmap' ? 'bg-white shadow-sm text-primary-700' : 'text-gray-500'
                }`}
              >
                <Thermometer size={12} /> Heatmap
              </button>
            </div>
            <Button variant="outline" size="sm" icon={Filter} onClick={() => setShowFilters(!showFilters)}>
              Filter
            </Button>
          </div>
        </div>

        {showFilters && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mb-4">
            <div className="card-static p-3 flex flex-wrap gap-3">
              <select
                className="input-field w-auto text-sm"
                value={filters.issueType}
                onChange={(e) => setFilters({ ...filters, issueType: e.target.value })}
              >
                <option value="">All Types</option>
                {ISSUE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
              <select
                className="input-field w-auto text-sm"
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              >
                <option value="">All Statuses</option>
                {STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>
          </motion.div>
        )}

        <div className="rounded-xl overflow-hidden border border-surface-border" style={{ height: 'calc(100vh - 220px)' }}>
          <MapContainer center={MAP_CONFIG.center} zoom={MAP_CONFIG.zoom} style={{ height: '100%', width: '100%' }} scrollWheelZoom={true}>
            <TileLayer url={MAP_CONFIG.tileUrl} attribution={MAP_CONFIG.attribution} />

            {viewMode === 'heatmap' && <HeatmapLayer points={filteredHeatmap} />}

            {viewMode === 'markers' &&
              filteredComplaints.map((c) => {
                const coords = c.location?.coordinates?.coordinates;
                if (!coords || (coords[0] === 0 && coords[1] === 0)) return null;
                return (
                  <Marker key={c._id} position={[coords[1], coords[0]]} icon={createIcon(getSeverityBgColor(c.severity))}>
                    <Popup>
                      <div className="min-w-[220px]">
                        {c.media?.beforeImages?.[0]?.url && (
                          <img src={c.media.beforeImages[0].url} alt="" className="w-full h-28 object-cover rounded-lg mb-2" />
                        )}
                        <p className="font-semibold text-sm mb-1">{c.title}</p>
                        <p className="text-xs text-gray-500 mb-2">{c.location?.address}</p>
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          <span className={`badge text-[10px] ${getStatusColor(c.status)}`}>{getStatusLabel(c.status)}</span>
                          {c.impactLevel && (
                            <span className="badge text-[10px] font-semibold" style={{ backgroundColor: getImpactLevelBgColor(c.impactLevel), color: getImpactLevelColor(c.impactLevel) }}>
                              {getImpactLevelIcon(c.impactLevel)} {getImpactLevelLabel(c.impactLevel)}
                            </span>
                          )}
                          <span className="badge text-[10px] bg-gray-100 text-gray-600">{getIssueTypeIcon(c.issueType)} {getIssueTypeLabel(c.issueType)}</span>
                          <span className="badge text-[10px]" style={{ backgroundColor: getSeverityBgColor(c.severity) + '15', color: getSeverityBgColor(c.severity) }}>
                            Sev: {c.severity}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-gray-500 mb-1">
                          <span>{c.reportCount || 1} report{(c.reportCount || 1) > 1 ? 's' : ''}</span>
                          <span>•</span>
                          <span>{c.upvotes?.length || 0} upvote{(c.upvotes?.length || 0) !== 1 ? 's' : ''}</span>
                          {c.priorityScore !== undefined && (
                            <>
                              <span>•</span>
                              <span className="font-medium">P{c.priorityScore}</span>
                            </>
                          )}
                        </div>
                        <p className="text-[10px] text-gray-400">{timeAgo(c.createdAt)}</p>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}
          </MapContainer>
        </div>
      </motion.div>
    </div>
  );
}
