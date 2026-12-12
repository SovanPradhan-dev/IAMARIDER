import { MapContainer, TileLayer, Polyline, useMap, Marker, Popup } from 'react-leaflet';
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import RiderMarker from './RiderMarker.jsx';
import CheckpointMarker from './CheckpointMarker.jsx';
import { MAP_ATTRIBUTION, MAP_TILE_URL } from './mapTiles.js';

// Ensure Leaflet CSS is imported once
import 'leaflet/dist/leaflet.css';

function MapReady({ onReady }) {
  const map = useMap();
  useEffect(() => onReady?.(map), [map, onReady]);
  return null;
}

/**
 * Marker for riders going to the same/almost same route.
 * Shown with an amber/orange color to distinguish from trip members.
 */
function SameRouteRiderMarker({ rider }) {
  const coordinates = rider.location?.coordinates;
  if (!coordinates || coordinates.length !== 2) return null;

  const distKm = (rider.routeDistanceMeters || 0) / 1000;
  const distanceLabel = distKm >= 1 ? `${distKm.toFixed(1)} km` : `${Math.round(rider.routeDistanceMeters || 0)} m`;

  return (
    <Marker
      position={[coordinates[1], coordinates[0]]}
      icon={L.divIcon({
        className: 'custom-same-route-marker',
        html: `<div style="width:26px;height:26px;background:#d97706;border-radius:50%;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:10px;color:#fff">R</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
        popupAnchor: [0, -10],
      })}
    >
      <Popup>
        <strong>{rider.rider?.name || 'Rider'}</strong>
        <br />
        <small className="text-slate-500">{rider.trip?.tripCode}</small>
        <br />
        <small className="text-forest-700 font-bold">{distanceLabel} away</small>
      </Popup>
    </Marker>
  );
}

export default function LiveMap({ riders, checkpoints, route, center, zoom = 13, fitToRiders = false, onMapReady, sameRouteRiders = [] }) {
  const mapRef = useRef(null);

  useEffect(() => {
    if (!mapRef.current) return;

    const bounds = [];

    // Add rider locations to bounds
    if (fitToRiders) {
      const valid = riders.filter(
        (r) => r.location?.coordinates?.length === 2
      );
      valid.forEach((r) => {
        bounds.push([r.location.coordinates[1], r.location.coordinates[0]]);
      });
    }

    // Add same-route rider locations to bounds
    sameRouteRiders.forEach((r) => {
      if (r.location?.coordinates?.length === 2) {
        bounds.push([r.location.coordinates[1], r.location.coordinates[0]]);
      }
    });

    // Add route coordinates to bounds so the full driving path is visible
    if (route && route.coordinates && route.coordinates.length > 0) {
      route.coordinates.forEach((c) => {
        bounds.push([c[1], c[0]]); // GeoJSON [lon, lat] -> Leaflet [lat, lon]
      });
    }

    if (bounds.length > 0) {
      const group = new L.featureGroup(bounds.map(([lat, lon]) => L.marker([lat, lon])));
      mapRef.current.fitBounds(group.getBounds().pad(0.15));
    }
  }, [fitToRiders, riders, sameRouteRiders, route, mapRef.current]);

  return (
    <MapContainer
      ref={(el) => {
        mapRef.current = el;
      }}
      center={center || [22.5726, 88.3639]}
      zoom={zoom}
      style={{ height: '100%', width: '100%', borderRadius: '0.75rem', border: '1px solid #e2e8f0' }}
    >
      <MapReady onReady={onMapReady} />
      <TileLayer
        url={MAP_TILE_URL}
        attribution={MAP_ATTRIBUTION}
      />
      {route && route.coordinates && route.coordinates.length > 0 && (
        <Polyline
          positions={route.coordinates.map((c) => [c[1], c[0]])}
          color="#1d7a57"
          weight={4}
          opacity={0.8}
        />
      )}
      {riders.map((rider) => (
        <RiderMarker key={rider.userId} rider={rider} />
      ))}
      {sameRouteRiders.map((rider) => (
        <SameRouteRiderMarker key={rider.rider?._id} rider={rider} />
      ))}
      {checkpoints.map((cp) => (
        <CheckpointMarker key={cp._id} checkpoint={cp} />
      ))}
    </MapContainer>
  );
}
