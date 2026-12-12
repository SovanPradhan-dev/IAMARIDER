import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Activity, AlarmClock, Compass, Clock, Droplets, MapPin, Users,
} from 'lucide-react';
import { api } from '../lib/api';
import { toast } from '../components/common/Toast.jsx';

export default function TripAnalytics() {
  const { tripId } = useParams();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/trips/${tripId}/analytics`)
      .then(({ data }) => setAnalytics(data.analytics))
      .catch((err) => toast.error(err.response?.data?.error || 'Failed to load trip analytics'))
      .finally(() => setLoading(false));
  }, [tripId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl animate-pulse space-y-4">
        <div className="h-48 rounded-3xl bg-white ring-1 ring-slate-200" />
        {[1, 2, 3, 4, 5].map((item) => (
          <div key={item} className="h-20 rounded-2xl bg-white ring-1 ring-slate-200" />
        ))}
      </div>
    );
  }

  if (!analytics) {
    return <div className="mx-auto max-w-5xl py-12 text-center text-slate-500">No analytics available for this trip.</div>;
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-col gap-5 rounded-[26px] bg-forest-950 p-6 text-white shadow-xl shadow-forest-950/10 sm:flex-row sm:items-end sm:justify-between sm:p-8">
        <div>
          <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.17em] text-emerald-300"><Activity size={14} /> Trip analytics</span>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight">Ride summary</h2>
          <p className="mt-2 text-sm text-emerald-100/70">{analytics.trip?.name} · {analytics.trip?.tripCode}</p>
        </div>
        <Link to={`/trips/${tripId}`} className="inline-flex items-center gap-2 text-xs font-bold text-white/80 transition hover:text-white">Trip overview <Compass size={14} /></Link>
      </div>

      {analytics.sampleCount === 0 && (
        <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-500"><Activity size={23} /></span>
          <h3 className="mt-4 font-extrabold text-slate-900">No location data yet.</h3>
          <p className="mt-2 text-sm text-slate-500">Start the trip and share your location to see ride statistics.</p>
        </div>
      )}

      {analytics.sampleCount > 0 && (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.15em] text-slate-400">Distance</p>
                  <p className="text-2xl font-extrabold text-slate-900">{analytics.totalDistanceKm} km</p>
                </div>
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-600">
                  <MapPin size={16} />
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.15em] text-slate-400">Duration</p>
                  <p className="text-2xl font-extrabold text-slate-900">{analytics.durationMinutes} min</p>
                </div>
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Clock size={16} />
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.15em] text-slate-400">Avg. speed</p>
                  <p className="text-2xl font-extrabold text-slate-900">{analytics.averageSpeedKmh} km/h</p>
                </div>
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-green-50 text-green-600">
                  <AlarmClock size={16} />
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.15em] text-slate-400">Fuel est.</p>
                  <p className="text-2xl font-extrabold text-slate-900">${analytics.fuelEstimateCost}</p>
                </div>
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-orange-50 text-orange-600">
                  <Droplets size={16} />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.15em] text-slate-400">
                <Droplets size={14} />
                <span>Fuel consumption</span>
              </div>
              <p className="text-sm text-slate-900">{analytics.fuelEstimateLiters} liters (est.)</p>
              <p className="mt-1 text-[11px] text-slate-500">Based on 8L/100km average · $1.50/L</p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.15em] text-slate-400">
                <Users size={14} />
                <span>Participants</span>
              </div>
              <p className="text-sm text-slate-900">{analytics.trip?.memberCount || '—'} riders</p>
              <p className="mt-1 text-[11px] text-slate-500">Total trip members</p>
            </div>
          </div>

          <div className="mt-8 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.15em] text-slate-400">
              <AlarmClock size={14} />
              <span>Peak speed</span>
            </div>
            <p className="text-3xl font-extrabold text-slate-900">{analytics.maxSpeedKmh} km/h</p>
            <p className="mt-1 text-[11px] text-slate-500">Maximum speed recorded during the trip</p>
          </div>

          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
            <p className="mb-2"><span className="font-bold">Samples:</span> {analytics.sampleCount} location points recorded</p>
            <p className="mb-2"><span className="font-bold">Started:</span> {analytics.firstSample ? new Date(analytics.firstSample).toLocaleString() : '—'}</p>
            <p><span className="font-bold">Ended:</span> {analytics.lastSample ? new Date(analytics.lastSample).toLocaleString() : '—'}</p>
          </div>
        </>
      )}
    </div>
  );
}
