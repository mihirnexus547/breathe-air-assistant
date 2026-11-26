export const cities = [
  { id: 'delhi', name: 'New Delhi', country: 'India', latitude: 28.61, longitude: 77.21, aqi: 287, pm: 162, timezone: 'Asia/Kolkata' },
  { id: 'mumbai', name: 'Mumbai', country: 'India', latitude: 19.08, longitude: 72.88, aqi: 154, pm: 59, timezone: 'Asia/Kolkata' },
  { id: 'bengaluru', name: 'Bengaluru', country: 'India', latitude: 12.97, longitude: 77.59, aqi: 86, pm: 28, timezone: 'Asia/Kolkata' },
  { id: 'lucknow', name: 'Lucknow', country: 'India', latitude: 26.85, longitude: 80.95, aqi: 234, pm: 134, timezone: 'Asia/Kolkata' },
  { id: 'lahore', name: 'Lahore', country: 'Pakistan', latitude: 31.55, longitude: 74.34, aqi: 318, pm: 235, timezone: 'Asia/Karachi' },
  { id: 'beijing', name: 'Beijing', country: 'China', latitude: 39.90, longitude: 116.40, aqi: 128, pm: 46, timezone: 'Asia/Shanghai' },
  { id: 'london', name: 'London', country: 'United Kingdom', latitude: 51.51, longitude: -0.13, aqi: 42, pm: 7, timezone: 'Europe/London' },
  { id: 'new-york', name: 'New York', country: 'United States', latitude: 40.71, longitude: -74.01, aqi: 54, pm: 11, timezone: 'America/New_York' },
];
export type City = {id:string;name:string;country:string;countryCode?:string;state?:string;district?:string;latitude:number;longitude:number;timezone:string;aqi?:number;pm?:number;provider?:string;kind?:string};
export type SavedPlace = City & { tag?: string };
export type Profile = { name: string; members: number; children: boolean; sensitive: boolean; commute: 'car' | 'transit' | 'home'; distance: number; purifier: boolean; budget: 'free' | 'flexible' };
export const defaultProfile: Profile = { name: 'Neighbor', members: 4, children: true, sensitive: false, commute: 'car', distance: 12, purifier: false, budget: 'free' };
export type Pollutants = { pm2_5?: number | null; pm10?: number | null; no2?: number | null; o3?: number | null; co?: number | null; dust?: number | null };
export type IndiaAqi = { aqi: number; category: string };
export type Fingerprint = { kind: 'dust' | 'combustion' | 'ozone' | 'mixed'; label: string; hint: string };
export type OutlookDay = { date: string; morning: number | null; afternoon: number | null; evening: number | null };
export type HourlyAirPoint = { time: string; aqi: number; india_aqi?: number; pm2_5?: number; pm10?: number; no2?: number; o3?: number; co?: number; dust?: number };
export type HourlyWeatherPoint = { time: string; temp_c?: number | null; humidity?: number | null; wind_kmh?: number | null; rain_mm?: number | null };
export type WeatherInfo = { temp_c?: number | null; humidity?: number | null; wind_kmh: number; wind_dir: string; rain_mm: number; dispersion: 'stagnant' | 'moderate' | 'breezy'; rain_window?: string | null; summary: string; hourly?: HourlyWeatherPoint[] };
export type StationInfo = { status: 'ok' | 'none' | 'unconfigured' | 'unavailable'; name?: string; distance_km?: number | null; pm2_5?: number; us_aqi?: number; updated?: string; provider?: string };
export type AirData = { aqi: number | null; pm: number | null; pollutants?: Pollutants; india_aqi?: IndiaAqi | null; fingerprint?: Fingerprint | null; outlook?: OutlookDay[]; weather?: WeatherInfo | null; station?: StationInfo | null; source: 'sample' | 'model' | 'unavailable'; timezone?:string; updated: string; hours: HourlyAirPoint[] };
export type ComfortStatus = 'fine' | 'mild' | 'indoors';
export type DayEntry = { ids: string[]; tripSaving: number; comfort?: ComfortStatus; aqi?: number | null };
export type HistoryMap = Record<string, DayEntry>;

export function category(aqi: number | null) {
  if(aqi === null) return {name:'Not available',color:'#7a857e',advice:'Current conditions are unavailable. Check local advisories before outdoor activities.'};
  if (aqi <= 50) return { name: 'Good', color: '#3c7958', advice: 'A good day to enjoy time outside. Choose quieter streets for your walk.' };
  if (aqi <= 100) return { name: 'Moderate', color: '#987315', advice: 'Most people can enjoy outdoor activities. Be mindful if you are sensitive to pollution.' };
  if (aqi <= 150) return { name: 'Unhealthy for sensitive groups', color: '#b76632', advice: 'Children and sensitive family members should reduce prolonged outdoor exertion.' };
  if (aqi <= 200) return { name: 'Unhealthy', color: '#bb5948', advice: 'Reduce prolonged outdoor exertion. Choose cleaner indoor activities for children.' };
  if (aqi <= 300) return { name: 'Very unhealthy', color: '#a95e43', advice: 'Move exercise indoors and keep outdoor trips brief. Give your lungs a lighter day.' };
  return { name: 'Hazardous', color: '#923f54', advice: 'Avoid outdoor physical activity. Stay in a cleaner indoor space and follow local advisories.' };
}

const PM25_CPCB: [number, number, number, number][] = [[0,30,0,50],[30,60,51,100],[60,90,101,200],[90,120,201,300],[120,250,301,400],[250,380,401,500]];
const PM10_CPCB: [number, number, number, number][] = [[0,50,0,50],[50,100,51,100],[100,250,101,200],[250,350,201,300],[350,430,301,400],[430,510,401,500]];

function subIndex(value: number | null | undefined, breaks: [number, number, number, number][]): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  for (const [cl, ch, il, ih] of breaks) {
    if (value <= ch) return il + ((value - cl) * (ih - il)) / (ch - cl);
  }
  return 500;
}

export function indiaAqiEstimate(pm25?: number | null, pm10?: number | null): IndiaAqi | null {
  const subs = [subIndex(pm25, PM25_CPCB), subIndex(pm10, PM10_CPCB)].filter((v): v is number => v !== null);
  if (!subs.length) return null;
  const val = Math.round(Math.max(...subs));
  const label = val <= 50 ? 'Good' : val <= 100 ? 'Satisfactory' : val <= 200 ? 'Moderately polluted' : val <= 300 ? 'Poor' : val <= 400 ? 'Very poor' : 'Severe';
  return { aqi: val, category: label };
}

export function indiaCategoryColor(aqi: number | null): string {
  if (aqi === null) return '#7a857e';
  if (aqi <= 50) return '#3c7958';
  if (aqi <= 100) return '#6f8740';
  if (aqi <= 200) return '#b76632';
  if (aqi <= 300) return '#bb5948';
  if (aqi <= 400) return '#a95e43';
  return '#923f54';
}

export function cleanestWindow(hours: { time: string; aqi: number }[]): { start: string; end: string; avg: number } | null {
  if (!Array.isArray(hours) || hours.length < 2) return null;
  const span = hours.length >= 3 ? 3 : 2;
  let bestIdx = 0;
  let bestAvg = hours.slice(0, span).reduce((s, p) => s + p.aqi, 0) / span;
  for (let i = 1; i <= hours.length - span; i++) {
    const avg = hours.slice(i, i + span).reduce((s, p) => s + p.aqi, 0) / span;
    if (avg < bestAvg) {
      bestAvg = avg;
      bestIdx = i;
    }
  }
  const fmt = (t: string) => (t.includes('T') ? t.slice(11, 16) : t);
  return { start: fmt(hours[bestIdx].time), end: fmt(hours[bestIdx + span - 1].time), avg: Math.round(bestAvg) };
}

export function sampleAir(city: City): AirData {
  if(city.aqi === undefined || city.pm === undefined)return emptyAir();
  const value=city.aqi;
  const pmBase=city.pm;
  const deltas = [15, 22, 18, 10, -8, -30, -48, -61, -56, -43, -28, -12];
  const hours: HourlyAirPoint[] = Array.from({length: 24}, (_, i) => {
    const aqi = Math.max(12, value + deltas[Math.floor(i / 2)]);
    const ratio = aqi / Math.max(1, value);
    const pm2_5 = Math.max(4, Math.round(pmBase * ratio));
    const pm10 = Math.round(pm2_5 * 1.45);
    const no2 = Math.max(8, Math.round(28 * (i >= 7 && i <= 10 || i >= 17 && i <= 21 ? 1.4 : 0.85)));
    const o3 = Math.max(15, Math.round(i >= 11 && i <= 16 ? 115 : 45));
    const co = Math.max(180, Math.round(pm2_5 * 6.5));
    const dust = Math.max(5, Math.round(pm10 * 0.25));
    const india_aqi = indiaAqiEstimate(pm2_5, pm10)?.aqi;
    return { time: `${String(i).padStart(2, '0')}:00`, aqi, india_aqi, pm2_5, pm10, no2, o3, co, dust };
  });
  const weatherHourly: HourlyWeatherPoint[] = Array.from({length: 24}, (_, i) => ({
    time: `${String(i).padStart(2, '0')}:00`,
    temp_c: Math.round((value > 180 ? 15 : 20) + 7 * Math.sin(((i - 6) / 24) * Math.PI * 2)),
    humidity: Math.min(92, Math.max(32, Math.round((value > 180 ? 64 : 52) - 14 * Math.sin(((i - 6) / 24) * Math.PI * 2)))),
    wind_kmh: Math.max(3, Math.round((value > 180 ? 5 : 12) + (i >= 12 && i <= 17 ? 5 : 0))),
    rain_mm: 0,
  }));
  return {
    aqi: city.aqi,
    pm: city.pm,
    pollutants: { pm2_5: city.pm, pm10: Math.round(pmBase * 1.45), no2: 28, o3: 72, co: Math.round(pmBase * 6.5), dust: Math.round(pmBase * 0.35) },
    india_aqi: indiaAqiEstimate(city.pm, Math.round(pmBase * 1.45)),
    fingerprint: value > 180 ? { kind: 'combustion', label: 'Fine combustion / traffic or biomass smoke prominent', hint: 'Prioritize indoor source removal, HEPA filtration, and snug N95 fit.' } : { kind: 'mixed', label: 'Mixed urban background sources', hint: 'Combine indoor smoke control with timing outdoor trips during lower-AQI hours.' },
    weather: value > 180 ? { temp_c: 18, humidity: 68, wind_kmh: 5, wind_dir: 'NW', rain_mm: 0, dispersion: 'stagnant', summary: 'Illustrative winter calm (5 km/h NW) trapping particles near ground level.', hourly: weatherHourly } : { temp_c: 22, humidity: 54, wind_kmh: 14, wind_dir: 'W', rain_mm: 0, dispersion: 'moderate', summary: 'Illustrative moderate breeze (14 km/h W) with partial dispersion.', hourly: weatherHourly },
    source: 'sample',
    updated: 'Illustrative winter day',
    hours,
  };
}
export type Action = { id: string; title: string; description: string; time: string; label: string; kind: 'travel' | 'home' | 'activity'; impact: string; saving: number };
export function planFor(profile: Profile, aqi: number | null, windowHint?: { start: string; end: string; avg: number } | null): Action[] {
  const commute = profile.commute === 'car';
  const distance = Math.max(0, Math.min(200, Number(profile.distance) || 0));
  const windowText = windowHint ? ` Lowest forecast window: ${windowHint.start}–${windowHint.end} (~${windowHint.avg} US AQI).` : '';
  return [
    { id: 'travel', kind: 'travel', time: 'MORNING', title: commute ? 'Make your commute a shared one' : profile.commute === 'home' ? 'Keep one errand off the road' : 'Keep your low-emission commute', description: commute ? `Swap your ${distance} km car trip for public transport, where accessible. Keep outdoor waiting short.` : profile.commute === 'home' ? 'Combine errands into one trip, or skip a nonessential journey today.' : 'Use public transport and pick a stop away from idling vehicles.', label: 'Lower emissions', impact: commute ? `Illustrative estimate: ${distance} km × (0.17 kg car − 0.05 kg public transit) = ${(distance * .12).toFixed(2)} kg CO₂ avoided. Assumes one passenger replacing one car trip. Actual savings vary by vehicle, fuel and occupancy.` : 'Fewer individual car trips can reduce fuel use and tailpipe emissions. No numerical savings are credited without a replaced car trip.', saving: commute ? distance * .12 : 0 },
    { id: 'home', kind: 'home', time: 'AFTERNOON', title: profile.purifier ? 'Create a cleaner-air room' : 'Give indoor smoke a day off', description: profile.purifier ? 'Run a room-sized HEPA cleaner in your most-used room. Keep the filter maintained.' : (profile.budget === 'flexible' ? 'Skip indoor smoke and consider a room-sized HEPA cleaner that does not produce ozone.' : 'Skip incense and candles. Use an outdoor-venting kitchen hood while cooking.'), label: 'Cleaner indoor air', impact: 'Reducing indoor particle sources helps limit exposure. HEPA filtration can remove particles but does not remove all gases. Room conditions vary, so no percentage reduction is claimed.', saving: 0 },
    { id: 'activity', kind: 'activity', time: 'EVENING', title: aqi === null ? 'Check the air before outdoor plans' : (aqi !== null && (aqi > 100 || (profile.sensitive && aqi > 50))) ? (profile.children ? 'Bring family playtime indoors' : 'Move your workout indoors') : 'Take the quieter way home', description: aqi === null ? 'Look for a current local advisory. With no reading available, avoid assuming outdoor conditions are safe.' : (aqi !== null && (aqi > 100 || (profile.sensitive && aqi > 50))) ? `Try 20 minutes of stretching, dancing or a family game in a cleaner indoor space.${windowText}` : `Choose a quieter street for a gentle walk. Check conditions again before heading out.${windowText}`, label: 'Less exposure', impact: aqi === null ? 'A missing reading is not evidence of clean air. Use current local guidance to choose an activity appropriate for your household.' : (aqi !== null && (aqi > 100 || (profile.sensitive && aqi > 50))) ? 'Less strenuous outdoor activity reduces the volume of polluted outdoor air you breathe. Indoor air should also be kept clean; a personal exposure reduction cannot be calculated without measurements.' : 'Distance from heavy traffic may reduce exposure to exhaust. Walking also avoids tailpipe emissions when it replaces a car trip.', saving: 0 },
  ];
}
export const sources = [
  { title: 'Air quality & outdoor activity', org: 'AirNow · US EPA', url: 'https://www.airnow.gov/aqi/aqi-basics/' },
  { title: 'A healthier home, room by room', org: 'US Environmental Protection Agency', url: 'https://www.epa.gov/indoor-air-quality-iaq/guide-air-cleaners-home' },
  { title: 'Understanding pollution exposure', org: 'World Health Organization', url: 'https://www.who.int/news-room/questions-and-answers/item/air-pollution-personal-interventions-and-risk-communication' },
  { title: 'How the air forecast works', org: 'Open-Meteo · Copernicus CAMS', url: 'https://open-meteo.com/en/docs/air-quality-api' },
];

export function normalizeProfile(raw: unknown): Profile {
  const p = raw && typeof raw === 'object' ? raw as Record<string,unknown> : {};
  const bounded = (v: unknown, fallback: number, min: number, max: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(max,Math.max(min,v)) : fallback;
  return {...defaultProfile,name:typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0,30) : defaultProfile.name,members:Math.round(bounded(p.members,4,1,12)),distance:bounded(p.distance,12,0,200),children:typeof p.children === 'boolean'?p.children:true,sensitive:p.sensitive===true,purifier:p.purifier===true,budget:p.budget==='flexible'?'flexible':'free',commute:p.commute==='transit'?'transit':p.commute==='home'?'home':'car'};
}

export function emptyAir():AirData {return {aqi:null,pm:null,source:'unavailable',updated:'',hours:[]};}
export function normalizeLocation(raw:unknown):City|null {
  if(!raw||typeof raw!=='object')return null;
  const p=raw as Record<string,unknown>;
  if(typeof p.latitude!=='number'||typeof p.longitude!=='number'||!Number.isFinite(p.latitude)||!Number.isFinite(p.longitude)||Math.abs(p.latitude)>90||Math.abs(p.longitude)>180)return null;
  const text=(v:unknown)=>typeof v==='string'?v.slice(0,100):'';
  return {id:text(p.id)||`point:${p.latitude},${p.longitude}`,name:text(p.name)||'Selected point',country:text(p.country),state:text(p.state),district:text(p.district),latitude:p.latitude,longitude:p.longitude,timezone:text(p.timezone)||'Asia/Kolkata',provider:text(p.provider),kind:text(p.kind)};
}

export function normalizeSavedPlaces(raw: unknown): SavedPlace[] {
  if (!Array.isArray(raw)) return [];
  const out: SavedPlace[] = [];
  for (const item of raw.slice(0, 6)) {
    const loc = normalizeLocation(item);
    if (!loc) continue;
    const tag = typeof (item as Record<string, unknown>).tag === 'string' ? String((item as Record<string, unknown>).tag).slice(0, 20) : '';
    if (!out.some(x => x.id === loc.id)) out.push({ ...loc, tag });
  }
  return out;
}

export function normalizeHistory(raw: unknown): HistoryMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: HistoryMap = {};
  const entries = Object.entries(raw as Record<string, unknown>).filter(([k]) => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort(([a], [b]) => b.localeCompare(a)).slice(0, 30);
  for (const [date, val] of entries) {
    if (!val || typeof val !== 'object') continue;
    const entry = val as Record<string, unknown>;
    const ids = Array.isArray(entry.ids) ? [...new Set(entry.ids.filter((id): id is string => typeof id === 'string' && ['travel', 'home', 'activity'].includes(id)))] : [];
    const tripSaving = typeof entry.tripSaving === 'number' && Number.isFinite(entry.tripSaving) && entry.tripSaving >= 0 ? entry.tripSaving : 0;
    const comfort = entry.comfort === 'fine' || entry.comfort === 'mild' || entry.comfort === 'indoors' ? entry.comfort : undefined;
    const aqi = typeof entry.aqi === 'number' && Number.isFinite(entry.aqi) && entry.aqi >= 0 ? Math.round(entry.aqi) : undefined;
    out[date] = { ids, tripSaving, ...(comfort ? { comfort } : {}), ...(aqi !== undefined ? { aqi } : {}) };
  }
  return out;
}

function shiftDate(isoDay: string, deltaDays: number): string {
  const [y, m, d] = isoDay.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function recentDays(todayKey: string, count = 7): string[] {
  return Array.from({ length: count }, (_, idx) => shiftDate(todayKey, idx - (count - 1)));
}

export function computeStreak(history: HistoryMap, todayKey: string): number {
  let streak = 0;
  let cursor = (history[todayKey]?.ids.length ?? 0) > 0 ? todayKey : shiftDate(todayKey, -1);
  for (let i = 0; i < 30; i++) {
    if ((history[cursor]?.ids.length ?? 0) > 0) {
      streak++;
      cursor = shiftDate(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

export function weeklyStats(history: HistoryMap, todayKey: string) {
  const days = recentDays(todayKey, 7);
  let totalActions = 0;
  let totalCo2 = 0;
  const series = days.map(day => {
    const entry = history[day] || { ids: [], tripSaving: 0 };
    const count = entry.ids.length;
    const co2 = entry.ids.includes('travel') ? entry.tripSaving : 0;
    totalActions += count;
    totalCo2 += co2;
    return { day, label: day.slice(5), count, co2 };
  });
  return { totalActions, totalCo2, series };
}
