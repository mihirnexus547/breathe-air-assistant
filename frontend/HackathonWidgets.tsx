import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Download, LoaderCircle, Navigation, QrCode, Route, Users } from 'lucide-react';
import L from 'leaflet';
import { category, cities, type Action, type City, type OutlookDay, type SavedPlace } from './air';
import type { Lang } from './i18n';
import { encodeQrMatrix } from './qr';

type RoutePoint = { latitude: number; longitude: number; aqi: number; pm2_5: number };
type RouteResult = {
  origin: RoutePoint;
  midpoint: RoutePoint;
  destination: RoutePoint;
  corridor_avg_aqi: number;
  distance_km: number;
  best_departure: { time: string; avg_aqi: number } | null;
};

function RouteMap({ from, to, route }: { from: City; to: City; route: RouteResult }) {
  const root = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  useEffect(() => {
    if (!root.current) return;
    const m = L.map(root.current, { scrollWheelZoom: false, zoomControl: true });
    map.current = m;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '© OpenStreetMap contributors',
    }).addTo(m);
    const pts: [number, number][] = [
      [route.origin.latitude, route.origin.longitude],
      [route.midpoint.latitude, route.midpoint.longitude],
      [route.destination.latitude, route.destination.longitude],
    ];
    L.polyline(pts, { color: '#285341', weight: 4, dashArray: '6 6' }).addTo(m);
    const labeled = [
      { pt: pts[0], aqi: route.origin.aqi, title: from.name },
      { pt: pts[1], aqi: route.midpoint.aqi, title: 'Midpoint' },
      { pt: pts[2], aqi: route.destination.aqi, title: to.name },
    ];
    for (const item of labeled) {
      L.circleMarker(item.pt, {
        radius: 9,
        color: '#fff',
        weight: 2.5,
        fillColor: category(item.aqi).color,
        fillOpacity: 1,
      })
        .bindPopup(`<strong>${item.title}</strong><br/>${item.aqi} US AQI`)
        .addTo(m);
    }
    m.fitBounds(pts, { padding: [28, 28], maxZoom: 12 });
    const obs = new ResizeObserver(() => m.invalidateSize());
    obs.observe(root.current);
    return () => {
      obs.disconnect();
      m.remove();
      map.current = null;
    };
  }, [from, to, route]);
  return <div ref={root} className="compare-map" aria-label="Commute route exposure map" />;
}

export function RouteExposureCard({
  current,
  savedPlaces,
  lang,
}: {
  current: City;
  savedPlaces: SavedPlace[];
  lang: Lang;
}) {
  const choices: City[] = [
    current,
    ...savedPlaces.filter(p => p.id !== current.id),
    ...cities.filter(c => c.country === 'India' && c.id !== current.id && !savedPlaces.some(s => s.id === c.id)),
  ];
  const [fromId, setFromId] = useState(choices[0]?.id || current.id);
  const [toId, setToId] = useState(choices[1]?.id || choices[0]?.id || current.id);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [route, setRoute] = useState<RouteResult | null>(null);

  const fromPlace = choices.find(c => c.id === fromId) || current;
  const toPlace = choices.find(c => c.id === toId) || choices[1] || current;

  async function checkRoute() {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        from_lat: String(fromPlace.latitude),
        from_lon: String(fromPlace.longitude),
        to_lat: String(toPlace.latitude),
        to_lon: String(toPlace.longitude),
      });
      const r = await fetch(`/api/route-air?${params}`, { signal: AbortSignal.timeout(15000) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Unavailable');
      setRoute(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to check route air.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card route-card">
      <div className="section-head">
        <div>
          <div className="eyebrow"><Route size={13} /> {lang === 'hi' ? 'मार्ग हवा तुलना' : 'ROUTE EXPOSURE PLANNER'}</div>
          <h2>{lang === 'hi' ? 'घर से स्कूल / दफ्तर मार्ग की हवा' : 'Home → School commute air check'}</h2>
        </div>
        <button className="outline-button" onClick={checkRoute} disabled={loading}>
          {loading ? <LoaderCircle size={14} className="spin" /> : <Navigation size={14} />}
          {lang === 'hi' ? 'मार्ग जांचें' : 'Check route air'}
        </button>
      </div>
      <div className="route-selects">
        <label>
          {lang === 'hi' ? 'कहाँ से' : 'From'}
          <select value={fromPlace.id} onChange={e => setFromId(e.target.value)}>
            {choices.map(c => (
              <option key={'f-' + c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label>
          {lang === 'hi' ? 'कहाँ तक' : 'To'}
          <select value={toPlace.id} onChange={e => setToId(e.target.value)}>
            {choices.map(c => (
              <option key={'t-' + c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
      </div>
      {error && <p className="inline-error" role="alert">{error}</p>}
      {route && (
        <div className="route-result">
          <div className="route-points">
            <div><small>{fromPlace.name}</small><strong>{route.origin.aqi} US AQI</strong></div>
            <div><small>{lang === 'hi' ? 'मध्य बिंदु' : 'Midpoint'}</small><strong>{route.midpoint.aqi} US AQI</strong></div>
            <div><small>{toPlace.name}</small><strong>{route.destination.aqi} US AQI</strong></div>
          </div>
          <p className="route-summary">
            {lang === 'hi'
              ? `औसत कॉरिडोर स्तर: ${route.corridor_avg_aqi} US AQI · दूरी ~${route.distance_km} किमी।${route.best_departure ? ` अगले 12 घंटों में सबसे कम समय: ${route.best_departure.time} (~${route.best_departure.avg_aqi} US AQI)।` : ''}`
              : `Corridor average: ${route.corridor_avg_aqi} US AQI (~${route.distance_km} km direct).${route.best_departure ? ` Lowest 12h departure window: ${route.best_departure.time} (~${route.best_departure.avg_aqi} US AQI).` : ''}`}
          </p>
          <RouteMap from={fromPlace} to={toPlace} route={route} />
        </div>
      )}
    </section>
  );
}

export function ThreeDayPlanner({
  outlook,
  cityName,
  lang,
}: {
  outlook?: OutlookDay[];
  cityName: string;
  lang: Lang;
}) {
  if (!outlook || !outlook.length) return null;

  let bestSlot: { date: string; slot: 'morning' | 'afternoon' | 'evening'; aqi: number } | null = null;
  for (const d of outlook) {
    for (const slot of ['morning', 'afternoon', 'evening'] as const) {
      const v = d[slot];
      if (v !== null && (!bestSlot || v < bestSlot.aqi)) bestSlot = { date: d.date, slot, aqi: v };
    }
  }

  function downloadIcs() {
    if (!bestSlot) return;
    const ymd = bestSlot.date.replace(/-/g, '');
    const hourStart = bestSlot.slot === 'morning' ? '080000' : bestSlot.slot === 'afternoon' ? '140000' : '190000';
    const hourEnd = bestSlot.slot === 'morning' ? '090000' : bestSlot.slot === 'afternoon' ? '150000' : '200000';
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Breathe//Urban Air Assistant//EN',
      'BEGIN:VEVENT',
      `UID:breathe-${ymd}-${bestSlot.slot}@breathe.local`,
      `DTSTAMP:${ymd}T000000Z`,
      `DTSTART:${ymd}T${hourStart}`,
      `DTEND:${ymd}T${hourEnd}`,
      `SUMMARY:Breathe clean-air window (${cityName} · ~${bestSlot.aqi} US AQI est.)`,
      'DESCRIPTION:Modeled lower-AQI window from Open-Meteo CAMS. Check current local advisories before outdoor plans.',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'breathe-clean-window.ics';
    a.click();
    URL.revokeObjectURL(url);
  }

  const slotLabel = (s: 'morning' | 'afternoon' | 'evening') =>
    lang === 'hi'
      ? (s === 'morning' ? 'सुबह' : s === 'afternoon' ? 'दोपहर' : 'शाम')
      : (s === 'morning' ? 'Morning' : s === 'afternoon' ? 'Afternoon' : 'Evening');

  return (
    <section className="card outlook-card">
      <div className="section-head">
        <div>
          <div className="eyebrow"><Calendar size={13} /> {lang === 'hi' ? '3-दिवसीय पूर्वानुमान' : '3-DAY CLEAN-AIR PLANNER'}</div>
          <h2>{lang === 'hi' ? 'अगले 3 दिनों के बेहतर समय' : '3-day outdoor & ventilation outlook'}</h2>
        </div>
        {bestSlot && (
          <button className="outline-button" onClick={downloadIcs}>
            <Calendar size={14} />
            {lang === 'hi' ? 'कैलेंडर में जोड़ें (.ics)' : 'Add best slot (.ics)'}
          </button>
        )}
      </div>
      <div className="outlook-grid">
        {outlook.map(d => (
          <div key={d.date} className="outlook-day">
            <strong>{d.date.slice(5)}</strong>
            {(['morning', 'afternoon', 'evening'] as const).map(slot => {
              const val = d[slot];
              const col = category(val).color;
              const isBest = bestSlot && bestSlot.date === d.date && bestSlot.slot === slot;
              return (
                <div key={slot} className={`outlook-slot ${isBest ? 'best' : ''}`}>
                  <span>{slotLabel(slot)}</span>
                  <strong style={{ color: col }}>{val ?? '—'}</strong>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <p className="muted outlook-note">
        {bestSlot
          ? (lang === 'hi'
              ? `अगले 3 दिनों का सबसे कम अनुमानित समय: ${bestSlot.date} (${slotLabel(bestSlot.slot)}, ~${bestSlot.aqi} US AQI)। पूर्वानुमान अनिश्चित होते हैं।`
              : `Lowest modeled window over 3 days: ${bestSlot.date} ${slotLabel(bestSlot.slot)} (~${bestSlot.aqi} US AQI avg). Forecasts are uncertain.`)
          : '3-day hourly averages (US AQI).'}
      </p>
    </section>
  );
}

export function RippleSimulator({ distance, lang }: { distance: number; lang: Lang }) {
  const [households, setHouseholds] = useState(100);
  const perTrip = Math.max(1, distance) * 0.12;
  const monthlyKg = households * 4 * perTrip; // 1 replaced car trip/week
  const yearlyKg = households * 52 * perTrip;

  return (
    <section className="card weekly-card ripple-card">
      <div className="section-head">
        <div>
          <div className="eyebrow"><Users size={13} /> {lang === 'hi' ? 'सामुदायिक प्रभाव सिम्युलेटर' : 'NEIGHBORHOOD RIPPLE SIMULATOR'}</div>
          <h2>{lang === 'hi' ? `यदि ${households} परिवार सप्ताह में 1 कार यात्रा बदलें` : `What if ${households} families swapped 1 car trip/week?`}</h2>
        </div>
        <span className="count-pill">{households * 4} trips/mo</span>
      </div>
      <label className="field-label" htmlFor="ripple-families">
        {lang === 'hi' ? 'आसपास के परिवार' : 'Participating households'} <strong>{households}</strong>
      </label>
      <input
        id="ripple-families"
        type="range"
        min="10"
        max="500"
        step="10"
        value={households}
        onChange={e => setHouseholds(Number(e.target.value))}
      />
      <div className="ripple-stats">
        <div>
          <strong>{monthlyKg.toFixed(0)} kg</strong>
          <span>{lang === 'hi' ? 'अनुमानित CO₂ बचत / माह' : 'illustrative CO₂ avoided / month'}</span>
        </div>
        <div>
          <strong>{(yearlyKg / 1000).toFixed(2)} t</strong>
          <span>{lang === 'hi' ? 'अनुमानित CO₂ बचत / वर्ष' : 'illustrative tonnes CO₂ / year'}</span>
        </div>
      </div>
      <p className="muted">
        {lang === 'hi'
          ? `अनुमानित गणना (${Math.max(1, distance)} किमी × 0.12 किग्रा CO₂ प्रति एकतरफ़ा यात्रा)। यह जलवायु प्रभाव दर्शाता है, स्थानीय AQI का माप नहीं।`
          : `Illustrative calculation (${Math.max(1, distance)} km × 0.12 kg CO₂ per replaced solo car trip). Describes climate impact, not measured local AQI change.`}
      </p>
    </section>
  );
}

export function CommunityPosterCard({
  city,
  aqi,
  categoryName,
  actions,
  bestWindow,
  shareUrl,
  lang,
  onDownloaded,
}: {
  city: City;
  aqi: number | null;
  categoryName: string;
  actions: Action[];
  bestWindow: { start: string; end: string; avg: number } | null;
  shareUrl: string;
  lang: Lang;
  onDownloaded: () => void;
}) {
  const qr = encodeQrMatrix(shareUrl);

  function downloadPoster() {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#f7f9f6';
    ctx.fillRect(0, 0, 1080, 1350);

    // Header banner
    ctx.fillStyle = '#285341';
    ctx.fillRect(0, 0, 1080, 260);
    ctx.fillStyle = '#eef4e5';
    ctx.font = '700 64px sans-serif';
    ctx.fillText('breathe.', 72, 118);
    ctx.font = '400 28px sans-serif';
    ctx.fillStyle = '#c5d7b8';
    ctx.fillText('Neighborhood & School Clean-Air Notice', 72, 174);
    ctx.fillText(`${city.name}${city.state ? ', ' + city.state : ''}`, 72, 218);

    // AQI Card
    ctx.fillStyle = '#f7f1e3';
    ctx.strokeStyle = '#e2d8c0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(72, 300, 936, 250, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#6b654e';
    ctx.font = '700 22px sans-serif';
    ctx.fillText('SELECTED ESTIMATE (US AQI)', 112, 355);
    ctx.fillStyle = category(aqi).color;
    ctx.font = '700 96px sans-serif';
    ctx.fillText(`${aqi ?? '—'}`, 112, 465);
    ctx.font = '600 34px sans-serif';
    ctx.fillText(categoryName, 310, 445);
    ctx.fillStyle = '#6c664f';
    ctx.font = '400 24px sans-serif';
    ctx.fillText(
      bestWindow ? `Lowest forecast window: ${bestWindow.start}–${bestWindow.end} (~${bestWindow.avg} US AQI)` : 'Check local advisories before outdoor activities.',
      112,
      515
    );

    // Steps
    ctx.fillStyle = '#283c33';
    ctx.font = '700 32px sans-serif';
    ctx.fillText('Three shared steps for our community today:', 72, 625);
    let y = 690;
    for (let i = 0; i < actions.length; i++) {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#dde5d7';
      ctx.beginPath();
      ctx.roundRect(72, y - 42, 936, 128, 18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#285341';
      ctx.font = '700 26px sans-serif';
      ctx.fillText(`${i + 1}. ${actions[i].title}`, 104, y);
      ctx.fillStyle = '#62715d';
      ctx.font = '400 22px sans-serif';
      ctx.fillText(actions[i].description.slice(0, 82), 104, y + 42);
      y += 152;
    }

    // QR section
    ctx.fillStyle = '#eef3e6';
    ctx.strokeStyle = '#d7e2cc';
    ctx.beginPath();
    ctx.roundRect(72, 1130, 936, 160, 20);
    ctx.fill();
    ctx.stroke();

    const qrBox = 128;
    const cell = Math.floor(qrBox / qr.length);
    const offset = 1146;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(100, offset, qr.length * cell + 16, qr.length * cell + 16);
    ctx.fillStyle = '#1f3f31';
    for (let r = 0; r < qr.length; r++) {
      for (let c = 0; c < qr[r].length; c++) {
        if (qr[r][c]) ctx.fillRect(108 + c * cell, offset + 8 + r * cell, cell, cell);
      }
    }

    ctx.fillStyle = '#283c33';
    ctx.font = '700 26px sans-serif';
    ctx.fillText('Scan to open this location in Breathe', 270, 1192);
    ctx.fillStyle = '#5c7058';
    ctx.font = '400 20px sans-serif';
    ctx.fillText(shareUrl.slice(0, 62), 270, 1232);
    ctx.fillText('Try a no-idling school & housing pickup zone today.', 270, 1264);

    canvas.toBlob(blob => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'breathe-community-poster.png';
      a.click();
      URL.revokeObjectURL(url);
      onDownloaded();
    });
  }

  return (
    <section className="card indoor-detail poster-card">
      <div className="poster-head">
        <div>
          <span className="round-icon"><QrCode size={24} /></span>
          <h2>{lang === 'hi' ? 'RWA / स्कूल पोस्टर और QR कोड' : 'RWA / School Notice Poster (PNG + QR)'}</h2>
          <p className="muted">
            {lang === 'hi'
              ? 'अपने मोहल्ले या स्कूल के लिए QR कोड सहित एक प्रिंट/शेयर करने योग्य पोस्टर डाउनलोड करें।'
              : 'Generate a printable notice board poster with today’s steps and a scannable QR code linked to this exact location.'}
          </p>
        </div>
        <div className="qr-preview" aria-label="QR code preview for location link">
          <svg viewBox={`0 0 ${qr.length} ${qr.length}`} width="84" height="84" shapeRendering="crispEdges">
            <rect width={qr.length} height={qr.length} fill="#fff" />
            {qr.map((row, r) =>
              row.map((on, c) => (on ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#244f3e" /> : null))
            )}
          </svg>
        </div>
      </div>
      <button className="primary-button" onClick={downloadPoster}>
        <Download size={16} />
        {lang === 'hi' ? 'पोस्टर PNG डाउनलोड करें' : 'Download community poster (PNG)'}
      </button>
    </section>
  );
}
