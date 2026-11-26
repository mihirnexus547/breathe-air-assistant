import React, { useState } from 'react';
import { Activity, BookOpen, Clock3, Compass, Gauge, House, Layers, ShieldCheck, Sparkles, Sprout, Wind } from 'lucide-react';
import { category, cleanestWindow, indiaAqiEstimate, type AirData, type Profile } from './air';
import type { Lang } from './i18n';

type GroupKey = 'all' | 'scales' | 'pollutants' | 'context' | 'tools';

type AttributeItem = {
  id: string;
  group: Exclude<GroupKey, 'all'>;
  icon: typeof Gauge;
  name: string;
  currentValue: string;
  source: string;
  meaning: string;
  thresholds: string;
};

export function AttributeGuide({
  air,
  profile,
  lang,
}: {
  air: AirData;
  profile: Profile;
  lang: Lang;
}) {
  const [group, setGroup] = useState<GroupKey>('all');
  const [search, setSearch] = useState('');

  const indiaEst = air.india_aqi ?? indiaAqiEstimate(air.pollutants?.pm2_5 ?? air.pm, air.pollutants?.pm10);
  const bestWin = cleanestWindow(air.hours);
  const status = category(air.aqi);

  const items: AttributeItem[] = [
    {
      id: 'us-aqi',
      group: 'scales',
      icon: Gauge,
      name: 'US AQI (Primary Index)',
      currentValue: air.aqi !== null ? `${air.aqi} · ${status.name}` : 'Unavailable',
      source: 'Open-Meteo / Copernicus CAMS',
      meaning: 'Standard US EPA Air Quality Index used uniformly across all cities so values are directly comparable.',
      thresholds: '0–50 Good · 51–100 Moderate · 101–150 USG · 151–200 Unhealthy · 201–300 Very unhealthy · 301+ Hazardous',
    },
    {
      id: 'india-naqi',
      group: 'scales',
      icon: Layers,
      name: 'India NAQI (Estimated PM Sub-Index)',
      currentValue: indiaEst ? `${indiaEst.aqi} · ${indiaEst.category}` : 'Unavailable',
      source: 'Computed from current model PM2.5 & PM10',
      meaning: 'Applies India CPCB National AQI breakpoints to current modeled PM2.5/PM10 so you can compare with local Indian advisories. Official CPCB NAQI uses 24-hour station averages.',
      thresholds: '0–50 Good · 51–100 Satisfactory · 101–200 Moderately polluted · 201–300 Poor · 301–400 Very poor · 401+ Severe',
    },
    {
      id: 'data-badge',
      group: 'scales',
      icon: ShieldCheck,
      name: 'Data Source Badge',
      currentValue: air.source === 'sample' ? 'SAMPLE DAY' : air.source === 'model' ? 'MODEL ESTIMATE' : 'NO CURRENT DATA',
      source: 'App state & API validation',
      meaning: 'Clearly labels whether numbers are an illustrative winter scenario (Sample), live Open-Meteo area model output (Model), or missing after a failed fetch.',
      thresholds: 'Sample scenarios must never guide real-world outdoor decisions.',
    },
    {
      id: 'pm25',
      group: 'pollutants',
      icon: Wind,
      name: 'PM2.5 (Fine Particles ≤ 2.5 µm)',
      currentValue: `${air.pollutants?.pm2_5 ?? air.pm ?? '—'} µg/m³`,
      source: 'Open-Meteo CAMS / OpenAQ sensor',
      meaning: 'Microscopic combustion, smoke, and secondary particles small enough to reach deep into the lungs.',
      thresholds: 'Primary driver of winter smog; reduced indoors via source control and true HEPA filtration.',
    },
    {
      id: 'pm10',
      group: 'pollutants',
      icon: Wind,
      name: 'PM10 (Coarse Particles ≤ 10 µm)',
      currentValue: air.pollutants?.pm10 != null ? `${air.pollutants.pm10} µg/m³` : '— µg/m³',
      source: 'Open-Meteo CAMS',
      meaning: 'Larger inhalable particles from road dust, construction, soil, and pollen that irritate airways.',
      thresholds: 'When PM10 & Dust dominate over PM2.5, damp-wiping and sealing windows during gusts helps.',
    },
    {
      id: 'no2',
      group: 'pollutants',
      icon: Activity,
      name: 'NO₂ (Nitrogen Dioxide)',
      currentValue: air.pollutants?.no2 != null ? `${air.pollutants.no2} µg/m³` : '— µg/m³',
      source: 'Open-Meteo CAMS',
      meaning: 'Traffic and fuel-burning gas strongest near busy roads, intersections, and unvented gas stoves.',
      thresholds: 'Avoid idling vehicles near schools/homes and walk on quieter side streets.',
    },
    {
      id: 'o3',
      group: 'pollutants',
      icon: Activity,
      name: 'O₃ (Ground-Level Ozone)',
      currentValue: air.pollutants?.o3 != null ? `${air.pollutants.o3} µg/m³` : '— µg/m³',
      source: 'Open-Meteo CAMS',
      meaning: 'Sunlight-driven gas formed when traffic/industrial emissions react on warm, bright afternoons.',
      thresholds: 'Note: HEPA filters capture particles, not all gases like ozone; avoid ozone-generating air cleaners.',
    },
    {
      id: 'co-dust',
      group: 'pollutants',
      icon: Sparkles,
      name: 'CO (Carbon Monoxide) & Dust + Mix Clue',
      currentValue: `${air.pollutants?.co ?? '—'} µg/m³ CO · ${air.pollutants?.dust ?? '—'} µg/m³ Dust`,
      source: 'Open-Meteo CAMS ratio clue',
      meaning: 'CO signals incomplete combustion (traffic/biomass burning); Dust tracks mineral/coarse dust loads. Combined into “Today’s mix clue”.',
      thresholds: 'Clue only (area model ratio, not a chemical source lab analysis).',
    },
    {
      id: 'weather',
      group: 'context',
      icon: Compass,
      name: 'Weather & Dispersion (Wind, Temp, RH, Rain)',
      currentValue: air.weather ? `${air.weather.dispersion} · ${air.weather.wind_kmh} km/h ${air.weather.wind_dir}` : 'Unavailable',
      source: 'Open-Meteo Forecast API',
      meaning: 'Explains whether wind and rain are clearing particles (`breezy`) or trapping smog near ground level (`stagnant`).',
      thresholds: '< 8 km/h wind with no rain = stagnant; ≥ 16 km/h or ≥ 0.5 mm rain = better dispersion.',
    },
    {
      id: 'clean-window',
      group: 'context',
      icon: Clock3,
      name: 'Cleaner Forecast Window & 3-Day Outlook',
      currentValue: bestWin ? `${bestWin.start}–${bestWin.end} (~${bestWin.avg} US AQI)` : 'Unavailable',
      source: 'Open-Meteo hourly forecast',
      meaning: 'Finds the lowest-average 3-hour window today and groups the next 3 days into Morning, Afternoon, and Evening slots (.ics exportable).',
      thresholds: 'Forecasts are uncertain; always re-check before prolonged outdoor plans.',
    },
    {
      id: 'openaq',
      group: 'context',
      icon: Activity,
      name: 'Nearest Ground Monitor (OpenAQ Cross-Check)',
      currentValue:
        air.station?.status === 'ok'
          ? `${air.station.name} (${air.station.distance_km ?? '?'} km · ${air.station.us_aqi} US AQI)`
          : air.station?.status === 'none'
            ? 'No active sensor within 25 km'
            : air.station?.status === 'unconfigured'
              ? 'Ready (needs OPENAQ_API_KEY)'
              : 'Not loaded',
      source: 'OpenAQ v3 physical stations (≤ 48h active)',
      meaning: 'Shows the closest active physical street/CPCB monitor within 25 km alongside the smooth CAMS area model so local spikes are visible.',
      thresholds: 'Filters out inactive/historical sensors older than 48 hours.',
    },
    {
      id: 'route-cadr-co2',
      group: 'tools',
      icon: House,
      name: 'Route AQI, HEPA CADR, CO₂ & Comfort Diary',
      currentValue: `${profile.distance} km commute · ${(profile.distance * 0.12).toFixed(2)} kg CO₂/trip`,
      source: 'Local calculation + Open-Meteo route sampling',
      meaning: 'Route check averages origin/midpoint/destination AQI; CADR sizes purifiers at ~4.8 air changes/hr; CO₂ uses illustrative 0.17 vs 0.05 kg/km factors; Comfort Diary stays strictly in browser storage.',
      thresholds: 'Climate savings (CO₂) are distinct from local pollution and personal exposure.',
    },
  ];

  const q = search.trim().toLowerCase();
  const visible = items.filter(item => {
    if (group !== 'all' && item.group !== group) return false;
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.meaning.toLowerCase().includes(q) ||
      item.source.toLowerCase().includes(q) ||
      item.thresholds.toLowerCase().includes(q)
    );
  });

  const tabs: { key: GroupKey; label: string }[] = [
    { key: 'all', label: lang === 'hi' ? 'सभी (12)' : 'All (12)' },
    { key: 'scales', label: lang === 'hi' ? 'पैमाने' : 'Scales' },
    { key: 'pollutants', label: lang === 'hi' ? 'प्रदूषक' : 'Pollutants' },
    { key: 'context', label: lang === 'hi' ? 'मौसम और सेंसर' : 'Weather & Sensors' },
    { key: 'tools', label: lang === 'hi' ? 'टूल और गणना' : 'Tools & Math' },
  ];

  return (
    <section id="attribute-guide" className="card attribute-guide">
      <div className="section-head">
        <div>
          <div className="eyebrow"><BookOpen size={13} /> {lang === 'hi' ? 'प्रत्येक डेटा का अर्थ' : 'EVERY ATTRIBUTE EXPLAINED'}</div>
          <h2>{lang === 'hi' ? 'डैशबोर्ड पर दिखने वाले सभी मान और संकेतक' : 'What every metric & badge on this homepage means'}</h2>
        </div>
        <a className="outline-button" href="/guide" target="_blank" rel="noreferrer">
          <Sprout size={14} />
          {lang === 'hi' ? 'पूर्ण संदर्भ पृष्ठ खोलें' : 'Open standalone reference'}
        </a>
      </div>
      <div className="guide-controls">
        <div className="quick-check-tabs" role="group" aria-label="Filter attribute explanations">
          {tabs.map(t => (
            <button key={t.key} className={group === t.key ? 'selected' : ''} onClick={() => setGroup(t.key)}>
              {t.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="guide-search"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder={lang === 'hi' ? 'कोई पैरामीटर खोजें (जैसे PM2.5, CADR)…' : 'Filter attributes (e.g. PM2.5, OpenAQ, CADR)…'}
          aria-label="Filter displayed attributes"
        />
      </div>
      <div className="attribute-grid">
        {visible.map(item => (
          <article key={item.id} className="attribute-card">
            <div className="attribute-head">
              <span className="attribute-icon"><item.icon size={16} /></span>
              <h3>{item.name}</h3>
            </div>
            <div className="attribute-live">{item.currentValue}</div>
            <p>{item.meaning}</p>
            <small className="attribute-meta"><strong>Thresholds / Note:</strong> {item.thresholds}</small>
            <small className="attribute-source">Source: {item.source}</small>
          </article>
        ))}
      </div>
    </section>
  );
}
