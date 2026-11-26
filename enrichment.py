"""Optional weather dispersion and OpenAQ ground-station enrichment for /api/air."""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import math
import requests


PM25_US_AQI = [
    (0.0, 9.0, 0, 50),
    (9.1, 35.4, 51, 100),
    (35.5, 55.4, 101, 150),
    (55.5, 125.4, 151, 200),
    (125.5, 225.4, 201, 300),
    (225.5, 325.4, 301, 400),
    (325.5, 500.4, 401, 500),
]


def pm25_to_us_aqi(pm25):
    """Convert PM2.5 (µg/m³) to approximate US AQI (2024 EPA breakpoints)."""
    if isinstance(pm25, bool) or not isinstance(pm25, (int, float)) or not math.isfinite(pm25) or pm25 < 0:
        return None
    truncated = math.floor(pm25 * 10) / 10
    for c_low, c_high, i_low, i_high in PM25_US_AQI:
        if truncated <= c_high:
            return round(i_low + (truncated - c_low) * (i_high - i_low) / (c_high - c_low))
    return 500


def compass_direction(degrees):
    if isinstance(degrees, bool) or not isinstance(degrees, (int, float)) or not math.isfinite(degrees):
        return ''
    dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
    return dirs[int(((degrees % 360) + 22.5) // 45) % 8]


def _haversine_km(lat1, lon1, lat2, lon2):
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.asin(math.sqrt(a)), 1)


def fetch_weather(lat, lon, timezone='auto'):
    """Fetch current wind, humidity, temperature, and rain from Open-Meteo Forecast API."""
    try:
        r = requests.get(
            'https://api.open-meteo.com/v1/forecast',
            params={
                'latitude': lat,
                'longitude': lon,
                'current': 'temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,precipitation',
                'hourly': 'temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation',
                'forecast_days': 2,
                'timezone': timezone,
            },
            timeout=(4, 8),
        )
        r.raise_for_status()
        data = r.json()
        cur = data.get('current')
        if not isinstance(cur, dict):
            return None
        wind = cur.get('wind_speed_10m')
        if isinstance(wind, bool) or not isinstance(wind, (int, float)) or not math.isfinite(wind):
            return None
        temp = cur.get('temperature_2m')
        humidity = cur.get('relative_humidity_2m')
        rain = cur.get('precipitation')
        wind_dir = compass_direction(cur.get('wind_direction_10m'))
        rain_val = round(float(rain), 1) if isinstance(rain, (int, float)) and not isinstance(rain, bool) and math.isfinite(rain) else 0.0
        wind_kmh = round(float(wind))
        if rain_val >= 0.5 or wind_kmh >= 16:
            dispersion = 'breezy'
        elif wind_kmh < 8 and rain_val < 0.2:
            dispersion = 'stagnant'
        else:
            dispersion = 'moderate'
        rain_window = None
        hourly = data.get('hourly') or {}
        cur_time = str(cur.get('time', ''))[:13]
        h_times = hourly.get('time', [])
        h_temps = hourly.get('temperature_2m', [])
        h_hums = hourly.get('relative_humidity_2m', [])
        h_winds = hourly.get('wind_speed_10m', [])
        h_rains = hourly.get('precipitation', [])
        hourly_points = []
        for idx, t in enumerate(h_times):
            if not isinstance(t, str) or t[:13] < cur_time:
                continue
            p_val = h_rains[idx] if isinstance(h_rains, list) and idx < len(h_rains) else None
            if rain_window is None and isinstance(p_val, (int, float)) and not isinstance(p_val, bool) and math.isfinite(p_val) and p_val >= 0.3:
                rain_window = t[11:16] if 'T' in t else t
            w_val = h_winds[idx] if isinstance(h_winds, list) and idx < len(h_winds) else None
            t_val = h_temps[idx] if isinstance(h_temps, list) and idx < len(h_temps) else None
            rh_val = h_hums[idx] if isinstance(h_hums, list) and idx < len(h_hums) else None
            hourly_points.append({
                'time': t,
                'temp_c': round(float(t_val)) if isinstance(t_val, (int, float)) and not isinstance(t_val, bool) and math.isfinite(t_val) else None,
                'humidity': round(float(rh_val)) if isinstance(rh_val, (int, float)) and not isinstance(rh_val, bool) and math.isfinite(rh_val) else None,
                'wind_kmh': round(float(w_val)) if isinstance(w_val, (int, float)) and not isinstance(w_val, bool) and math.isfinite(w_val) else None,
                'rain_mm': round(float(p_val), 1) if isinstance(p_val, (int, float)) and not isinstance(p_val, bool) and math.isfinite(p_val) else 0.0,
            })
            if len(hourly_points) >= 24:
                break
        if dispersion == 'stagnant':
            summary = f'Calm winds ({wind_kmh} km/h {wind_dir}) can trap particles near ground level.'
        elif dispersion == 'breezy':
            summary = f'Breezy or wet conditions ({wind_kmh} km/h {wind_dir}) help disperse outdoor particles.'
        else:
            summary = f'Moderate breeze ({wind_kmh} km/h {wind_dir}) provides partial particle dispersion.'
        if rain_window:
            summary += f' Light rain expected around {rain_window}.'
        return {
            'temp_c': round(float(temp)) if isinstance(temp, (int, float)) and not isinstance(temp, bool) and math.isfinite(temp) else None,
            'humidity': round(float(humidity)) if isinstance(humidity, (int, float)) and not isinstance(humidity, bool) and math.isfinite(humidity) else None,
            'wind_kmh': wind_kmh,
            'wind_dir': wind_dir,
            'rain_mm': rain_val,
            'dispersion': dispersion,
            'rain_window': rain_window,
            'summary': summary.strip(),
            'hourly': hourly_points,
        }
    except (requests.RequestException, ValueError, TypeError, KeyError):
        return None


def _is_recent_iso(iso_text, max_age_hours=48):
    if not isinstance(iso_text, str) or not iso_text.strip():
        return False
    try:
        dt = datetime.fromisoformat(iso_text.strip().replace('Z', '+00:00'))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return datetime.now(timezone.utc) - dt <= timedelta(hours=max_age_hours)
    except ValueError:
        return False


def fetch_nearest_station(lat, lon, api_key=''):
    """Look up nearest active physical PM2.5 station within 25 km via OpenAQ v3."""
    if not api_key:
        return {'status': 'unconfigured'}
    headers = {'X-API-Key': api_key, 'User-Agent': 'Breathe-Air-Assistant/1.2'}
    try:
        r = requests.get(
            'https://api.openaq.org/v3/locations',
            params={'coordinates': f'{lat:.4f},{lon:.4f}', 'radius': 25000, 'limit': 25},
            headers=headers,
            timeout=(4, 8),
        )
        r.raise_for_status()
        results = r.json().get('results', [])
        if not isinstance(results, list) or not results:
            return {'status': 'none'}
        candidates = []
        for loc in results:
            if not isinstance(loc, dict) or not loc.get('id'):
                continue
            last_utc = (loc.get('datetimeLast') or {}).get('utc')
            if last_utc is not None and not _is_recent_iso(last_utc):
                continue
            sensors = {
                s['id']: (s.get('parameter') or {}).get('name')
                for s in (loc.get('sensors') or [])
                if isinstance(s, dict) and s.get('id')
            }
            pm25_sensor_ids = {sid for sid, name in sensors.items() if name == 'pm25'}
            if not pm25_sensor_ids:
                continue
            coords = loc.get('coordinates') or {}
            slat, slon = coords.get('latitude'), coords.get('longitude')
            dist = (
                round(float(loc['distance']) / 1000, 1)
                if isinstance(loc.get('distance'), (int, float)) and not isinstance(loc.get('distance'), bool)
                else (_haversine_km(lat, lon, slat, slon) if isinstance(slat, (int, float)) and isinstance(slon, (int, float)) else 999.0)
            )
            candidates.append((dist, loc, pm25_sensor_ids))
        candidates.sort(key=lambda item: item[0])
        for dist, loc, pm25_sensor_ids in candidates[:5]:
            latest = requests.get(
                f"https://api.openaq.org/v3/locations/{loc['id']}/latest",
                headers=headers,
                timeout=(4, 8),
            )
            latest.raise_for_status()
            rows = latest.json().get('results', [])
            for row in rows:
                if not isinstance(row, dict) or row.get('sensorsId') not in pm25_sensor_ids:
                    continue
                dt = row.get('datetime') or {}
                row_ts = dt.get('utc') or dt.get('local')
                if not _is_recent_iso(row_ts):
                    continue
                val = row.get('value')
                aqi = pm25_to_us_aqi(val)
                if aqi is None:
                    continue
                return {
                    'status': 'ok',
                    'name': str(loc.get('name') or 'Ground monitor')[:80],
                    'distance_km': dist if dist < 999.0 else None,
                    'pm2_5': round(float(val), 1),
                    'us_aqi': aqi,
                    'updated': str(dt.get('local') or dt.get('utc') or '')[:19],
                    'provider': 'OpenAQ',
                }
        return {'status': 'none'}
    except (requests.RequestException, ValueError, TypeError, KeyError):
        return {'status': 'unavailable'}


def enrich_air(lat, lon, timezone='auto', openaq_key=''):
    """Fetch optional weather and ground-station context concurrently without blocking core air data."""
    with ThreadPoolExecutor(max_workers=2) as pool:
        weather_fut = pool.submit(fetch_weather, lat, lon, timezone)
        station_fut = pool.submit(fetch_nearest_station, lat, lon, openaq_key)
        return weather_fut.result(), station_fut.result()
