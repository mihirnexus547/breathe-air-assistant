import React, { useEffect, useRef, useState } from 'react';
import { Bookmark, Check, Download, Footprints, Heart, House, LoaderCircle, MapPin, RefreshCw, ShieldCheck, Sun, TrainFront, Wind } from 'lucide-react';
import L from 'leaflet';
import { category, cleanestWindow, type AirData, type City, type HistoryMap, type Profile, type SavedPlace } from './air';
import type { Lang } from './i18n';

export type ActivityKey = 'walk' | 'kids' | 'windows' | 'commute';

export function ActivityChecks({
  air,
  profile,
  lang,
}: {
  air: AirData;
  profile: Profile;
  lang: Lang;
}) {
  const [selected, setSelected] = useState<ActivityKey>('walk');
  const aqi = air.aqi;
  const sensitive = profile.children || profile.sensitive;
  const best = cleanestWindow(air.hours);
  const stagnant = air.weather?.dispersion === 'stagnant';
  const rainWin = air.weather?.rain_window;

  function evaluate(key: ActivityKey): { badge: string; tone: 'good' | 'warn' | 'avoid'; detail: string } {
    if (aqi === null) {
      return {
        badge: lang === 'hi' ? 'स्थानीय सलाह देखें' : 'Check advisory',
        tone: 'warn',
        detail:
          lang === 'hi'
            ? 'ताज़ा डेटा उपलब्ध नहीं है। बिना जानकारी के हवा को सुरक्षित न मानें।'
            : 'No current reading is available. Do not assume outdoor air is safe without a local check.',
      };
    }
    const winText = best
      ? lang === 'hi'
        ? ` सबसे कम अनुमानित समय ${best.start}–${best.end} (~${best.avg} US AQI) है।`
        : ` Lowest forecast window is ${best.start}–${best.end} (~${best.avg} US AQI).`
      : '';
    if (key === 'windows') {
      if (aqi <= 80 && !stagnant) {
        return {
          badge: lang === 'hi' ? 'खिड़की खोल सकते हैं' : 'Good to ventilate',
          tone: 'good',
          detail:
            (lang === 'hi'
              ? 'बाहरी हवा तुलनात्मक रूप से बेहतर है। थोड़ी देर क्रॉस-वेंटिलेशन करें।'
              : 'Outdoor air is relatively cleaner right now. Brief cross-ventilation can refresh rooms.') + winText,
        };
      }
      if (aqi > 150 || stagnant) {
        return {
          badge: lang === 'hi' ? 'खिड़कियाँ बंद रखें' : 'Keep windows closed',
          tone: 'avoid',
          detail:
            (lang === 'hi'
              ? 'बाहरी कण या शांत हवा प्रदूषण रोक सकती है; रसोई का एग्ज़ॉस्ट चलाएं और जब हवा सुधरे तभी खोलें।'
              : 'High outdoor particles or calm air can bring smog indoors; use an outdoor-venting kitchen hood and wait for cleaner air.') + winText,
        };
      }
      return {
        badge: lang === 'hi' ? 'कम समय के लिए खोलें' : 'Ventilate briefly',
        tone: 'warn',
        detail:
          (lang === 'hi'
            ? 'खाना बनाते समय या दोपहर की बेहतर हवा में कम समय के लिए खिड़की खोलें।'
            : 'Keep fresh-air breaks brief and time them around the cleanest hours.') + winText,
      };
    }
    if (key === 'kids') {
      if (aqi > 150 || (sensitive && aqi > 100)) {
        return {
          badge: lang === 'hi' ? 'घर के अंदर खेलें' : 'Move play indoors',
          tone: 'avoid',
          detail:
            (lang === 'hi'
              ? 'बच्चों के लिए बाहर ज़ोरदार खेल टालें और साफ कमरे में खेलें।'
              : 'Skip strenuous outdoor play for children today and choose active indoor games.') + winText,
        };
      }
      if (aqi > 100 || (sensitive && aqi > 50)) {
        return {
          badge: lang === 'hi' ? 'हल्की और छोटी अवधि' : 'Keep it brief',
          tone: 'warn',
          detail:
            (lang === 'hi'
              ? 'बच्चों को हल्का खेल कराएं और भारी ट्रैफिक वाली सड़कों से दूर रहें।'
              : 'Keep outdoor play gentle and brief, away from heavy traffic.') + winText,
        };
      }
      return {
        badge: lang === 'hi' ? 'बाहर खेल सकते हैं' : 'Go ahead',
        tone: 'good',
        detail:
          (lang === 'hi'
            ? 'ज़्यादातर बच्चों के लिए बाहर खेलना ठीक है। शांत पार्क या गली चुनें।'
            : 'Conditions are reasonable for outdoor play; pick quieter parks away from idling vehicles.') + winText,
      };
    }
    if (key === 'commute') {
      if (aqi > 200) {
        return {
          badge: lang === 'hi' ? 'यात्रा छोटी रखें' : 'Keep trips brief',
          tone: 'avoid',
          detail:
            lang === 'hi'
              ? 'खुली साइकिल या पैदल लंबी यात्रा टालें; आवश्यक यात्रा में फिट N95 मास्क और सार्वजनिक वाहन अपनाएं।'
              : 'Avoid long outdoor cycling; for essential trips use enclosed transit where possible and consider a well-fitting N95.',
        };
      }
      return {
        badge: lang === 'hi' ? 'शांत मार्ग चुनें' : 'Pick quieter route',
        tone: 'good',
        detail:
          (lang === 'hi'
            ? 'मुख्य सड़कों के बजाय अंदर की शांत गलियों या साझा सवारी का उपयोग करें।'
            : 'Choose side streets away from idling traffic, or swap a solo car trip for transit.') +
          (rainWin ? (lang === 'hi' ? ` लगभग ${rainWin} पर हल्की बारिश का अनुमान है।` : ` Light rain expected near ${rainWin}.`) : ''),
      };
    }
    // walk
    if (aqi > 200 || (sensitive && aqi > 150)) {
      return {
        badge: lang === 'hi' ? 'घर में टहलें/व्यायाम' : 'Move indoors',
        tone: 'avoid',
        detail:
          (lang === 'hi'
            ? 'बाहर तेज टहलना या दौड़ना टालें; घर के भीतर हल्की स्ट्रेचिंग करें।'
            : 'Avoid outdoor brisk walks or runs right now; do gentle stretching indoors.') + winText,
      };
    }
    if (aqi > 100 || (sensitive && aqi > 50)) {
      return {
        badge: lang === 'hi' ? 'समय देखकर निकलें' : 'Time it carefully',
        tone: 'warn',
        detail:
          (lang === 'hi'
            ? 'सैर छोटी और हल्की रखें; भारी ट्रैफिक से बचें।'
            : 'Keep your walk light and brief, away from main roads.') + winText,
      };
    }
    return {
      badge: lang === 'hi' ? 'टहलने के लिए ठीक' : 'Go ahead',
      tone: 'good',
      detail:
        (lang === 'hi'
          ? 'सुबह या शाम की सैर के लिए स्थितियाँ अनुकूल हैं।'
          : 'Conditions look reasonable for an outdoor walk on quieter streets.') + winText,
    };
  }

  const options: { key: ActivityKey; label: string; icon: typeof Footprints }[] = [
    { key: 'walk', label: lang === 'hi' ? 'सुबह की सैर' : 'Morning walk', icon: Footprints },
    { key: 'kids', label: lang === 'hi' ? 'बच्चों का खेल' : 'Kids’ play', icon: Heart },
    { key: 'windows', label: lang === 'hi' ? 'खिड़कियाँ खोलना' : 'Open windows', icon: Sun },
    { key: 'commute', label: lang === 'hi' ? 'स्कूल/दफ्तर सफर' : 'School commute', icon: TrainFront },
  ];
  const verdict = evaluate(selected);

  return (
    <section className="card quick-check-card">
      <div className="section-head">
        <div>
          <div className="eyebrow"><Wind size={13} /> {lang === 'hi' ? 'त्वरित निर्णय' : 'RIGHT NOW CHECK'}</div>
          <h2>{lang === 'hi' ? 'अभी किसी गतिविधि की जांच करें' : 'Check an activity right now'}</h2>
        </div>
        <span className={`verdict-pill ${verdict.tone}`}>{verdict.badge}</span>
      </div>
      <div className="quick-check-tabs" role="group" aria-label="Activity scenarios">
        {options.map(o => (
          <button
            key={o.key}
            className={selected === o.key ? 'selected' : ''}
            onClick={() => setSelected(o.key)}
          >
            <o.icon size={14} />
            {o.label}
          </button>
        ))}
      </div>
      <p className="quick-check-detail">{verdict.detail}</p>
    </section>
  );
}

type PlaceReading = { place: SavedPlace; aqi: number | null; pm: number | null; loading: boolean; error?: boolean };

function ComparisonMap({ items }: { items: PlaceReading[] }) {
  const root = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  useEffect(() => {
    if (!root.current || !items.length) return;
    const m = L.map(root.current, { scrollWheelZoom: false, zoomControl: true });
    map.current = m;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '© OpenStreetMap contributors',
    }).addTo(m);
    const bounds: [number, number][] = [];
    for (const item of items) {
      const pt: [number, number] = [item.place.latitude, item.place.longitude];
      bounds.push(pt);
      const color = category(item.aqi).color;
      L.circleMarker(pt, {
        radius: 10,
        color: '#fff',
        weight: 2.5,
        fillColor: color,
        fillOpacity: 0.95,
      })
        .bindPopup(`<strong>${item.place.name}</strong>${item.place.tag ? ` (${item.place.tag})` : ''}<br/>${item.aqi ?? '—'} US AQI`)
        .addTo(m);
    }
    if (bounds.length === 1) m.setView(bounds[0], 11);
    else m.fitBounds(bounds, { padding: [30, 30], maxZoom: 12 });
    const observer = new ResizeObserver(() => m.invalidateSize());
    observer.observe(root.current);
    return () => {
      observer.disconnect();
      m.remove();
      map.current = null;
    };
  }, [items]);
  return <div ref={root} className="compare-map" aria-label="Saved places comparison map" />;
}

export function SavedComparison({
  savedPlaces,
  current,
  currentAir,
  onSelect,
  lang,
}: {
  savedPlaces: SavedPlace[];
  current: City;
  currentAir: AirData;
  onSelect: (c: City) => void;
  lang: Lang;
}) {
  const [readings, setReadings] = useState<Record<string, PlaceReading>>({});
  const [busy, setBusy] = useState(false);
  const [showMap, setShowMap] = useState(false);

  async function refreshAll() {
    if (!savedPlaces.length) return;
    setBusy(true);
    const initial: Record<string, PlaceReading> = {};
    for (const p of savedPlaces) {
      initial[p.id] = { place: p, aqi: p.id === current.id ? currentAir.aqi : readings[p.id]?.aqi ?? null, pm: p.id === current.id ? currentAir.pm : readings[p.id]?.pm ?? null, loading: true };
    }
    setReadings(initial);
    await Promise.all(
      savedPlaces.map(async p => {
        try {
          const params = new URLSearchParams({ latitude: String(p.latitude), longitude: String(p.longitude) });
          const r = await fetch(`/api/air?${params}`, { signal: AbortSignal.timeout(15000) });
          if (!r.ok) throw new Error();
          const d = await r.json();
          setReadings(prev => ({ ...prev, [p.id]: { place: p, aqi: d.aqi, pm: d.pm, loading: false } }));
        } catch {
          setReadings(prev => ({ ...prev, [p.id]: { place: p, aqi: null, pm: null, loading: false, error: true } }));
        }
      })
    );
    setBusy(false);
  }

  if (!savedPlaces.length) return null;
  const items: PlaceReading[] = savedPlaces.map(
    p => readings[p.id] || { place: p, aqi: p.id === current.id ? currentAir.aqi : null, pm: p.id === current.id ? currentAir.pm : null, loading: false }
  );

  return (
    <section className="card compare-card">
      <div className="section-head">
        <div>
          <div className="eyebrow"><Bookmark size={13} /> {lang === 'hi' ? 'सहेजे गए स्थान' : 'SAVED PLACES'}</div>
          <h2>{lang === 'hi' ? 'घर, स्कूल और कामकाज की तुलना' : 'Home, school & saved places'}</h2>
        </div>
        <div className="compare-actions">
          <button className="outline-button" onClick={() => setShowMap(!showMap)}>
            <MapPin size={14} />
            {showMap ? (lang === 'hi' ? 'नक्शा छुपाएं' : 'Hide map') : (lang === 'hi' ? 'नक्शा दिखाएं' : 'Show map')}
          </button>
          <button className="outline-button" onClick={refreshAll} disabled={busy}>
            {busy ? <LoaderCircle size={14} className="spin" /> : <RefreshCw size={14} />}
            {lang === 'hi' ? 'सभी की तुलना करें' : 'Compare live air'}
          </button>
        </div>
      </div>
      <div className="compare-grid">
        {items.map(({ place, aqi, pm, loading, error }) => {
          const st = category(aqi);
          const diff = aqi !== null && currentAir.aqi !== null && place.id !== current.id ? aqi - currentAir.aqi : null;
          return (
            <button key={place.id} className={`compare-tile ${place.id === current.id ? 'current' : ''}`} onClick={() => onSelect(place)}>
              <div className="compare-tile-head">
                <strong>{place.name}</strong>
                {place.tag && <span className="place-kind">{place.tag}</span>}
              </div>
              <div className="compare-tile-aqi" style={{ color: st.color }}>
                {loading ? '…' : (aqi ?? '—')}
                <small>US AQI</small>
              </div>
              <span className="compare-tile-meta">
                {error
                  ? (lang === 'hi' ? 'डेटा उपलब्ध नहीं' : 'Unavailable')
                  : aqi !== null
                    ? `${st.name}${pm !== null ? ` · PM2.5 ${pm}` : ''}`
                    : (lang === 'hi' ? 'जांचने के लिए क्लिक करें' : 'Click “Compare live air”')}
              </span>
              {diff !== null && diff !== 0 && (
                <small className="compare-diff">
                  {diff > 0 ? `+${diff}` : diff} vs {current.name}
                </small>
              )}
            </button>
          );
        })}
      </div>
      {showMap && <ComparisonMap items={items} />}
    </section>
  );
}

export function ComfortLogCard({
  history,
  todayKey,
  currentAqi,
  onSetComfort,
  lang,
}: {
  history: HistoryMap;
  todayKey: string;
  currentAqi: number | null;
  onSetComfort: (comfort: 'fine' | 'mild' | 'indoors') => void;
  lang: Lang;
}) {
  const currentComfort = history[todayKey]?.comfort;
  const loggedDays = Object.entries(history)
    .filter(([, v]) => v.comfort || v.ids.length > 0)
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 7);

  function downloadClinicianSummary() {
    const rows = Object.entries(history)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, v]) => `${date} | AQI: ${v.aqi ?? 'n/a'} | Comfort: ${v.comfort ?? 'not logged'} | Habits: ${v.ids.length}/3`)
      .join('\n');
    const body =
      `BREATHE · PERSONAL AIR & COMFORT LOG (30-DAY SUMMARY)\n` +
      `Note: Personal household diary saved on device, not a medical diagnosis.\n\n` +
      (rows || 'No entries logged yet.');
    const url = URL.createObjectURL(new Blob([body], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'breathe-comfort-diary.txt';
    a.click();
    URL.revokeObjectURL(url);
  }

  const labels: Record<'fine' | 'mild' | 'indoors', string> = {
    fine: lang === 'hi' ? 'आरामदायक' : 'Felt comfortable',
    mild: lang === 'hi' ? 'हल्की जलन/खांसी' : 'Mild irritation',
    indoors: lang === 'hi' ? 'अंदर ही रहे' : 'Stayed indoors',
  };

  return (
    <section className="card weekly-card comfort-card">
      <div className="section-head">
        <div>
          <div className="eyebrow">{lang === 'hi' ? 'निजी अनुभव डायरी' : 'PRIVATE AIR & COMFORT DIARY'}</div>
          <h2>{lang === 'hi' ? 'आज हवा कैसी महसूस हुई?' : 'How did the air feel today?'}</h2>
        </div>
        <button className="outline-button" onClick={downloadClinicianSummary}>
          <Download size={14} />
          {lang === 'hi' ? 'डायरी डाउनलोड करें' : 'Export diary'}
        </button>
      </div>
      <p className="muted">
        {lang === 'hi'
          ? 'यह केवल आपके डिवाइस पर सहेजा जाता है और चिकित्सीय निदान नहीं है।'
          : 'Saved only on this device with today’s AQI to help spot what works for your household. Not medical diagnosis.'}
      </p>
      <div className="comfort-buttons">
        {(['fine', 'mild', 'indoors'] as const).map(key => (
          <button
            key={key}
            className={currentComfort === key ? 'selected' : ''}
            onClick={() => onSetComfort(key)}
          >
            {currentComfort === key && <Check size={14} />}
            {labels[key]}
          </button>
        ))}
      </div>
      {loggedDays.length > 0 && (
        <div className="comfort-history">
          {loggedDays.map(([day, entry]) => (
            <div key={day} className="comfort-row">
              <span>{day}</span>
              <span>{entry.aqi != null ? `${entry.aqi} US AQI` : currentAqi != null && day === todayKey ? `${currentAqi} US AQI` : 'AQI —'}</span>
              <strong>{entry.comfort ? labels[entry.comfort] : `${entry.ids.length}/3 habits`}</strong>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export type FilterState = { lastChecked: string; highSmogDays: number };

export function FilterTrackerCard({
  filterState,
  todayKey,
  onCheckToday,
  lang,
}: {
  filterState: FilterState;
  todayKey: string;
  onCheckToday: () => void;
  lang: Lang;
}) {
  const last = new Date(filterState.lastChecked + 'T00:00:00Z');
  const now = new Date(todayKey + 'T00:00:00Z');
  const daysSince = Number.isFinite(last.getTime()) ? Math.max(0, Math.round((now.getTime() - last.getTime()) / 86400000)) : 0;
  const recommendedInterval = filterState.highSmogDays >= 5 ? 21 : 30;
  const dueSoon = daysSince >= recommendedInterval;

  return (
    <section className="card filter-tracker-card">
      <div className="section-head">
        <div>
          <div className="eyebrow"><ShieldCheck size={13} /> {lang === 'hi' ? 'रखरखाव अनुस्मारक' : 'FILTER MAINTENANCE'}</div>
          <h2>{lang === 'hi' ? 'HEPA फ़िल्टर जांच ट्रैकर' : 'HEPA filter check tracker'}</h2>
        </div>
        <span className="count-pill">
          {dueSoon ? (lang === 'hi' ? 'जांच का समय' : 'Check recommended') : `${daysSince}d ago`}
        </span>
      </div>
      <p className="muted">
        {lang === 'hi'
          ? `अंतिम जांच: ${filterState.lastChecked} · भारी धुंध वाले दिन: ${filterState.highSmogDays} · सुझाव: हर ${recommendedInterval} दिन में प्री-फ़िल्टर साफ़ करें।`
          : `Last checked: ${filterState.lastChecked} · High-AQI days observed: ${filterState.highSmogDays} · Suggested pre-filter check every ${recommendedInterval} days.`}
      </p>
      <button className="outline-button" onClick={onCheckToday}>
        <Check size={15} />
        {lang === 'hi' ? 'आज फ़िल्टर जांच लिया' : 'I checked / cleaned the pre-filter today'}
      </button>
    </section>
  );
}
