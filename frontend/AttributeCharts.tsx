import React, { useState } from 'react';
import { Activity, CloudRain, Compass, Droplets, Flame, Gauge, Layers, ShieldCheck, Sparkles, Sun, Thermometer, Wind } from 'lucide-react';
import { category, indiaCategoryColor, type AirData } from './air';
import type { Lang } from './i18n';

type CategoryTab = 'all' | 'aqi' | 'particles' | 'gases' | 'weather';

type SeriesPoint = { time: string; value: number };

type MetricSpec = {
  id: string;
  tab: Exclude<CategoryTab, 'all'>;
  title: string;
  unit: string;
  color: string;
  icon: typeof Wind;
  points: SeriesPoint[];
  widget: { label: string; tone: 'good' | 'warn' | 'bad' | 'neutral'; note: string; barPct?: number };
};

function fmtTime(t: string) {
  return t.includes('T') ? t.slice(11, 16) : t;
}

function MetricGraphCard({ spec }: { spec: MetricSpec }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const pts = spec.points;
  const activeIdx = hoverIdx !== null && hoverIdx < pts.length ? hoverIdx : 0;
  const active = pts[activeIdx];
  const values = pts.map(p => p.value);
  const minVal = values.length ? Math.min(...values) : 0;
  const maxVal = values.length ? Math.max(...values) : 0;
  const avgVal = values.length ? Math.round((values.reduce((s, v) => s + v, 0) / values.length) * 10) / 10 : 0;

  const lo = Math.min(0, minVal);
  const hi = maxVal === lo ? lo + 10 : maxVal * 1.12;
  const coords = pts.map((p, i) => [
    pts.length > 1 ? (i / (pts.length - 1)) * 260 : 130,
    66 - ((p.value - lo) / (hi - lo)) * 54,
  ]);
  const linePath = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const areaPath = coords.length ? `${linePath} L${coords[coords.length - 1][0].toFixed(1)},74 L${coords[0][0].toFixed(1)},74 Z` : '';
  const peakIdx = values.length ? values.indexOf(maxVal) : 0;

  return (
    <article className="metric-graph-card">
      <div className="mg-head">
        <span className="mg-icon" style={{ color: spec.color }}>
          <spec.icon size={15} />
        </span>
        <div className="mg-titles">
          <h3>{spec.title}</h3>
          <small>{active ? `${fmtTime(active.time)} · ${active.value} ${spec.unit}` : 'No hourly series'}</small>
        </div>
        <div className="mg-value" style={{ color: spec.color }}>
          <strong>{active ? active.value : '—'}</strong>
          <span>{spec.unit}</span>
        </div>
      </div>

      {pts.length >= 2 ? (
        <div
          className="mg-chart"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <svg viewBox="0 0 260 76" preserveAspectRatio="none" role="img" aria-label={`${spec.title} hourly forecast`}>
            <path d="M0 18H260 M0 45H260 M0 72H260" stroke="#e6eadf" strokeDasharray="2 4" strokeWidth="1" />
            <path d={areaPath} fill={spec.color} fillOpacity="0.14" />
            <path d={linePath} fill="none" stroke={spec.color} strokeWidth="2.2" strokeLinejoin="round" />
            {coords[peakIdx] && (
              <circle cx={coords[peakIdx][0]} cy={coords[peakIdx][1]} r="2.8" fill="#fff" stroke={spec.color} strokeWidth="1.8" />
            )}
            {coords[activeIdx] && (
              <circle cx={coords[activeIdx][0]} cy={coords[activeIdx][1]} r="4" fill={spec.color} stroke="#fff" strokeWidth="1.8" />
            )}
            {coords.map(([x], idx) => (
              <rect
                key={idx}
                x={Math.max(0, x - 260 / (pts.length * 2))}
                y="0"
                width={260 / pts.length}
                height="76"
                fill="transparent"
                onMouseEnter={() => setHoverIdx(idx)}
                onClick={() => setHoverIdx(idx)}
              />
            ))}
          </svg>
          <div className="mg-axis">
            <span>{fmtTime(pts[0].time)}</span>
            <span>{fmtTime(pts[Math.floor(pts.length / 2)].time)}</span>
            <span>{fmtTime(pts[pts.length - 1].time)}</span>
          </div>
        </div>
      ) : (
        <p className="muted mg-empty">Hourly series unavailable for this reading.</p>
      )}

      {pts.length >= 2 && (
        <div className="mg-stats">
          <span>Min <strong>{minVal}</strong></span>
          <span>Avg <strong>{avgVal}</strong></span>
          <span>Peak <strong>{maxVal}</strong> <small>({fmtTime(pts[peakIdx].time)})</small></span>
        </div>
      )}

      <div className={`mg-widget ${spec.widget.tone}`}>
        <div className="mg-widget-top">
          <strong>{spec.widget.label}</strong>
          {spec.widget.barPct !== undefined && (
            <span className="mg-bar" aria-hidden="true">
              <span style={{ width: `${Math.max(4, Math.min(100, spec.widget.barPct))}%`, background: spec.color }} />
            </span>
          )}
        </div>
        <p>{spec.widget.note}</p>
      </div>
    </article>
  );
}

export function HourlyAttributesExplorer({ air, lang }: { air: AirData; lang: Lang }) {
  const [tab, setTab] = useState<CategoryTab>('all');
  const [span, setSpan] = useState<12 | 24>(12);

  const airHours = air.hours.slice(0, span);
  const weatherHours = (air.weather?.hourly || []).slice(0, span);

  const pickAir = (fn: (h: (typeof airHours)[number]) => number | undefined): SeriesPoint[] =>
    airHours
      .map(h => {
        const v = fn(h);
        return typeof v === 'number' && Number.isFinite(v) ? { time: h.time, value: v } : null;
      })
      .filter((x): x is SeriesPoint => x !== null);

  const pickWeather = (fn: (h: (typeof weatherHours)[number]) => number | null | undefined): SeriesPoint[] =>
    weatherHours
      .map(h => {
        const v = fn(h);
        return typeof v === 'number' && Number.isFinite(v) ? { time: h.time, value: v } : null;
      })
      .filter((x): x is SeriesPoint => x !== null);

  const usPts = pickAir(h => h.aqi);
  const inPts = pickAir(h => h.india_aqi);
  const pm25Pts = pickAir(h => h.pm2_5);
  const pm10Pts = pickAir(h => h.pm10);
  const no2Pts = pickAir(h => h.no2);
  const o3Pts = pickAir(h => h.o3);
  const coPts = pickAir(h => h.co);
  const dustPts = pickAir(h => h.dust);
  const windPts = pickWeather(h => h.wind_kmh);
  const tempPts = pickWeather(h => h.temp_c);
  const humPts = pickWeather(h => h.humidity);
  const rainPts = pickWeather(h => h.rain_mm);

  const curPm25 = pm25Pts[0]?.value ?? air.pollutants?.pm2_5 ?? air.pm;
  const curPm10 = pm10Pts[0]?.value ?? air.pollutants?.pm10;
  const curWind = windPts[0]?.value ?? air.weather?.wind_kmh;
  const curHum = humPts[0]?.value ?? air.weather?.humidity;
  const curTemp = tempPts[0]?.value ?? air.weather?.temp_c;
  const maxRain = rainPts.length ? Math.max(...rainPts.map(p => p.value)) : 0;
  const rainHit = rainPts.find(p => p.value >= 0.3);
  const bestWindPt = windPts.length ? windPts.reduce((a, b) => (b.value > a.value ? b : a), windPts[0]) : null;
  const peakO3Pt = o3Pts.length ? o3Pts.reduce((a, b) => (b.value > a.value ? b : a), o3Pts[0]) : null;
  const peakNo2Pt = no2Pts.length ? no2Pts.reduce((a, b) => (b.value > a.value ? b : a), no2Pts[0]) : null;

  const specs: MetricSpec[] = [
    {
      id: 'us_aqi',
      tab: 'aqi',
      title: 'US AQI',
      unit: 'index',
      color: category(usPts[0]?.value ?? air.aqi).color,
      icon: Gauge,
      points: usPts,
      widget: {
        label: category(usPts[0]?.value ?? air.aqi).name,
        tone: (usPts[0]?.value ?? 0) > 150 ? 'bad' : (usPts[0]?.value ?? 0) > 100 ? 'warn' : 'good',
        barPct: Math.min(100, ((usPts[0]?.value ?? 0) / 300) * 100),
        note: usPts.length
          ? `Lowest hour ahead: ${fmtTime(usPts.reduce((a, b) => (b.value < a.value ? b : a), usPts[0]).time)} (${Math.min(...usPts.map(p => p.value))} US AQI).`
          : 'Tap Get latest for hourly US AQI trajectory.',
      },
    },
    {
      id: 'india_naqi',
      tab: 'aqi',
      title: 'India NAQI (PM est.)',
      unit: 'index',
      color: indiaCategoryColor(inPts[0]?.value ?? air.india_aqi?.aqi ?? null),
      icon: Layers,
      points: inPts,
      widget: {
        label: air.india_aqi?.category || 'CPCB PM sub-index',
        tone: (inPts[0]?.value ?? 0) > 200 ? 'bad' : (inPts[0]?.value ?? 0) > 100 ? 'warn' : 'good',
        barPct: Math.min(100, ((inPts[0]?.value ?? 0) / 400) * 100),
        note: 'Estimated from hourly PM2.5 & PM10 on India’s CPCB scale (official NAQI uses 24h station averages).',
      },
    },
    {
      id: 'pm25',
      tab: 'particles',
      title: 'PM2.5 (Fine Particles)',
      unit: 'µg/m³',
      color: '#a85a46',
      icon: Wind,
      points: pm25Pts,
      widget: {
        label: curPm25 != null ? `${(curPm25 / 15).toFixed(1)}× WHO 24h guideline` : 'WHO guideline: 15 µg/m³',
        tone: (curPm25 ?? 0) > 55 ? 'bad' : (curPm25 ?? 0) > 15 ? 'warn' : 'good',
        barPct: curPm25 != null ? Math.min(100, (curPm25 / 150) * 100) : undefined,
        note: (curPm25 ?? 0) > 35 ? 'Prioritize indoor smoke control, true HEPA filtration, and snug N95 fit outdoors.' : 'Lower fine-particle load; keep indoor combustion vents clear.',
      },
    },
    {
      id: 'pm10',
      tab: 'particles',
      title: 'PM10 (Coarse Particles)',
      unit: 'µg/m³',
      color: '#b77438',
      icon: Wind,
      points: pm10Pts,
      widget: {
        label: curPm10 != null ? `${(curPm10 / 45).toFixed(1)}× WHO 24h guideline` : 'WHO guideline: 45 µg/m³',
        tone: (curPm10 ?? 0) > 150 ? 'bad' : (curPm10 ?? 0) > 45 ? 'warn' : 'good',
        barPct: curPm10 != null ? Math.min(100, (curPm10 / 250) * 100) : undefined,
        note: 'Coarse road dust and construction particles settle on surfaces—damp-wipe instead of dry sweeping.',
      },
    },
    {
      id: 'dust',
      tab: 'particles',
      title: 'Mineral Dust',
      unit: 'µg/m³',
      color: '#9c7d3c',
      icon: Sparkles,
      points: dustPts,
      widget: {
        label: (dustPts[0]?.value ?? air.pollutants?.dust ?? 0) >= 40 ? 'Elevated dust window' : 'Low dust load',
        tone: (dustPts[0]?.value ?? 0) >= 40 ? 'warn' : 'good',
        barPct: dustPts.length ? Math.min(100, ((dustPts[0]?.value ?? 0) / 80) * 100) : undefined,
        note: 'Tracks windblown soil and road dust; close street-facing windows during windy afternoon gusts.',
      },
    },
    {
      id: 'no2',
      tab: 'gases',
      title: 'NO₂ (Traffic Gas)',
      unit: 'µg/m³',
      color: '#6e6a9c',
      icon: Activity,
      points: no2Pts,
      widget: {
        label: peakNo2Pt ? `Peak near ${fmtTime(peakNo2Pt.time)} (${peakNo2Pt.value} µg/m³)` : 'Road & stove exhaust',
        tone: (peakNo2Pt?.value ?? 0) > 80 ? 'warn' : 'neutral',
        barPct: no2Pts.length ? Math.min(100, ((no2Pts[0]?.value ?? 0) / 100) * 100) : undefined,
        note: 'Spikes during commute rush and unvented gas cooking; pick quieter side streets and use an exhaust hood.',
      },
    },
    {
      id: 'o3',
      tab: 'gases',
      title: 'O₃ (Ground Ozone)',
      unit: 'µg/m³',
      color: '#4e7989',
      icon: Sun,
      points: o3Pts,
      widget: {
        label: peakO3Pt ? `Sun peak near ${fmtTime(peakO3Pt.time)} (${peakO3Pt.value} µg/m³)` : 'Photochemical gas',
        tone: (peakO3Pt?.value ?? 0) >= 100 ? 'warn' : 'good',
        barPct: o3Pts.length ? Math.min(100, ((o3Pts[0]?.value ?? 0) / 140) * 100) : undefined,
        note: 'Peaks in sunny afternoons. Particle filters do not remove all ozone; avoid ozone-generating cleaners.',
      },
    },
    {
      id: 'co',
      tab: 'gases',
      title: 'CO (Carbon Monoxide)',
      unit: 'µg/m³',
      color: '#7a6354',
      icon: Flame,
      points: coPts,
      widget: {
        label: (coPts[0]?.value ?? air.pollutants?.co ?? 0) >= 500 ? 'Combustion signal elevated' : 'Background CO level',
        tone: (coPts[0]?.value ?? 0) >= 500 ? 'warn' : 'neutral',
        barPct: coPts.length ? Math.min(100, ((coPts[0]?.value ?? 0) / 1200) * 100) : undefined,
        note: 'Indicates traffic or biomass smoke outdoors. Never block required combustion appliance ventilation indoors.',
      },
    },
    {
      id: 'wind',
      tab: 'weather',
      title: 'Wind Speed',
      unit: 'km/h',
      color: '#3c7958',
      icon: Compass,
      points: windPts,
      widget: {
        label: (curWind ?? 0) < 8 ? 'Stagnant (< 8 km/h)' : (curWind ?? 0) >= 16 ? 'Good dispersion (≥ 16 km/h)' : 'Moderate breeze',
        tone: (curWind ?? 0) < 8 ? 'warn' : 'good',
        barPct: curWind != null ? Math.min(100, (curWind / 25) * 100) : undefined,
        note: bestWindPt
          ? `Strongest breeze near ${fmtTime(bestWindPt.time)} (${bestWindPt.value} km/h)—best dispersion window if outdoor AQI dips.`
          : 'Higher wind speeds help scatter trapped street-level smog.',
      },
    },
    {
      id: 'temp',
      tab: 'weather',
      title: 'Temperature',
      unit: '°C',
      color: '#b76632',
      icon: Thermometer,
      points: tempPts,
      widget: {
        label: (curTemp ?? 20) >= 34 ? 'Heat caution if sealing rooms' : (curTemp ?? 20) <= 14 ? 'Cool inversion risk' : 'Comfortable range',
        tone: (curTemp ?? 20) >= 34 || (curTemp ?? 20) <= 12 ? 'warn' : 'neutral',
        barPct: curTemp != null ? Math.min(100, Math.max(5, (curTemp / 45) * 100)) : undefined,
        note: 'Cool mornings often trap winter smog near the ground; never let closed rooms overheat in warm weather.',
      },
    },
    {
      id: 'humidity',
      tab: 'weather',
      title: 'Relative Humidity',
      unit: '%',
      color: '#46748b',
      icon: Droplets,
      points: humPts,
      widget: {
        label: (curHum ?? 50) >= 75 ? 'High humidity (fog/haze risk)' : (curHum ?? 50) < 30 ? 'Dry air' : 'Balanced 30–70% RH',
        tone: (curHum ?? 50) >= 75 ? 'warn' : 'good',
        barPct: curHum != null ? Math.min(100, curHum) : undefined,
        note: 'Very high morning humidity combines with fine particles to form persistent winter haze.',
      },
    },
    {
      id: 'rain',
      tab: 'weather',
      title: 'Precipitation (Rain)',
      unit: 'mm',
      color: '#346885',
      icon: CloudRain,
      points: rainPts,
      widget: {
        label: rainHit ? `Rain expected near ${fmtTime(rainHit.time)}` : maxRain > 0 ? 'Trace moisture' : 'Dry spell ahead',
        tone: rainHit ? 'good' : 'neutral',
        barPct: Math.min(100, (maxRain / 5) * 100),
        note: rainHit ? 'Rain helps wash coarse particles out of outdoor air; re-check AQI right after showers.' : 'No significant rain washout in this forecast window.',
      },
    },
  ];

  const visible = specs.filter(s => tab === 'all' || s.tab === tab);
  const tabs: { key: CategoryTab; label: string }[] = [
    { key: 'all', label: lang === 'hi' ? 'सभी (12)' : 'All (12)' },
    { key: 'aqi', label: lang === 'hi' ? 'AQI पैमाने' : 'AQI Scales' },
    { key: 'particles', label: lang === 'hi' ? 'कण और धूल' : 'Particles & Dust' },
    { key: 'gases', label: lang === 'hi' ? 'गैसें' : 'Gases' },
    { key: 'weather', label: lang === 'hi' ? 'मौसम' : 'Weather' },
  ];

  return (
    <section className="card hourly-explorer" id="hourly-attributes">
      <div className="section-head">
        <div>
          <div className="eyebrow"><ShieldCheck size={13} /> {lang === 'hi' ? 'प्रति घंटा पूर्वानुमान और विजेट' : 'HOURLY FORECASTS & SUITED WIDGETS'}</div>
          <h2>{lang === 'hi' ? 'हर संकेतक का प्रति घंटा ग्राफ़' : 'Hourly forecast graph & insight for every attribute'}</h2>
        </div>
        <div className="segmented" role="group" aria-label="Hourly forecast range">
          <button className={span === 12 ? 'selected' : ''} onClick={() => setSpan(12)}>12 hours</button>
          <button className={span === 24 ? 'selected' : ''} onClick={() => setSpan(24)}>24 hours</button>
        </div>
      </div>

      <div className="quick-check-tabs" role="group" aria-label="Filter hourly attribute graphs">
        {tabs.map(t => (
          <button key={t.key} className={tab === t.key ? 'selected' : ''} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="metric-graph-grid">
        {visible.map(spec => (
          <MetricGraphCard key={spec.id} spec={spec} />
        ))}
      </div>
    </section>
  );
}
