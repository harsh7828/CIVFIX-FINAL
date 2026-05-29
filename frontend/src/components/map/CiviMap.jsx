import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet';
import { MAP_CONFIG } from '../../utils/constants';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

function createCustomIcon(color = '#1F3A5F') {
  return L.divIcon({
    className: 'custom-marker',
    html: `<div style="background:${color};width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28],
  });
}

function LocationPicker({ onLocationSelect }) {
  useMapEvents({
    click(e) {
      if (onLocationSelect) onLocationSelect(e.latlng);
    },
  });
  return null;
}

export default function CiviMap({
  complaints = [], center, zoom, onMarkerClick, onLocationSelect,
  selectedPosition, height = '400px', className = '',
}) {
  const mapCenter = center || MAP_CONFIG.center;
  const mapZoom = zoom || MAP_CONFIG.zoom;

  const getSeverityColor = (severity) => {
    if (severity <= 3) return '#718096';
    if (severity <= 5) return '#C47F00';
    if (severity <= 7) return '#E07818';
    return '#D12B2B';
  };

  return (
    <div className={`rounded-xl overflow-hidden border border-surface-border ${className}`} style={{ height }}>
      <MapContainer center={mapCenter} zoom={mapZoom} style={{ height: '100%', width: '100%' }} scrollWheelZoom={true}>
        <TileLayer url={MAP_CONFIG.tileUrl} attribution={MAP_CONFIG.attribution} />

        {onLocationSelect && <LocationPicker onLocationSelect={onLocationSelect} />}

        {selectedPosition && (
          <Marker position={[selectedPosition.lat, selectedPosition.lng]} icon={createCustomIcon('#F28C2A')}>
            <Popup>
              <div className="text-sm font-medium">Selected Location</div>
              <div className="text-xs text-gray-500">{selectedPosition.lat.toFixed(4)}, {selectedPosition.lng.toFixed(4)}</div>
            </Popup>
          </Marker>
        )}

        {complaints.map((complaint) => {
          const coords = complaint.location?.coordinates?.coordinates;
          if (!coords || (coords[0] === 0 && coords[1] === 0)) return null;

          return (
            <Marker
              key={complaint._id}
              position={[coords[1], coords[0]]}
              icon={createCustomIcon(getSeverityColor(complaint.severity))}
              eventHandlers={{ click: () => onMarkerClick?.(complaint) }}
            >
              <Popup>
                <div className="min-w-[200px]">
                  <p className="font-semibold text-sm mb-1">{complaint.title}</p>
                  <p className="text-xs text-gray-500 mb-2">{complaint.location?.address}</p>
                  <div className="flex gap-2">
                    <span className="text-xs px-2 py-0.5 bg-gray-100 rounded-full">{complaint.issueType?.replace('_', ' ')}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: getSeverityColor(complaint.severity) + '20', color: getSeverityColor(complaint.severity) }}>
                      Severity: {complaint.severity}
                    </span>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}

export { createCustomIcon };
