"""Bounded India place search and reverse geocoding using Open-Meteo, Photon, and Nominatim."""
from concurrent.futures import ThreadPoolExecutor
from collections import OrderedDict
from threading import Lock
import math
import time
import requests


def coordinates(latitude, longitude):
    if isinstance(latitude, bool) or isinstance(longitude, bool) or latitude is None or longitude is None:
        raise ValueError('Enter both latitude and longitude.')
    try:
        if isinstance(latitude, str) and not latitude.strip() or isinstance(longitude, str) and not longitude.strip():
            raise ValueError()
        lat, lon = float(latitude), float(longitude)
    except (TypeError, ValueError):
        raise ValueError('Enter valid numerical coordinates.') from None
    if not math.isfinite(lat) or not math.isfinite(lon) or not -90 <= lat <= 90 or not -180 <= lon <= 180:
        raise ValueError('Latitude must be −90 to 90 and longitude −180 to 180.')
    return round(lat, 6), round(lon, 6)


def clean_text(value, limit=100):
    return ''.join(c for c in value if c.isprintable()).strip()[:limit] if isinstance(value, str) else ''


def location_context(raw):
    if not isinstance(raw, dict):
        raise ValueError('Choose a location.')
    lat, lon = coordinates(raw.get('latitude'), raw.get('longitude'))
    return {'name': clean_text(raw.get('name')) or 'Selected point', 'state': clean_text(raw.get('state')),
            'district': clean_text(raw.get('district')), 'country': clean_text(raw.get('country')),
            'latitude': lat, 'longitude': lon}


class LocationSearch:
    """Place search and reverse lookup with optional shared store for multi-worker deployments."""
    def __init__(self, photon_url='https://photon.komoot.io/api/', nominatim_url='https://nominatim.openstreetmap.org', store=None):
        self.photon_url = photon_url
        self.nominatim_url = nominatim_url.rstrip('/')
        self.store = store
        self.cache = OrderedDict()
        self.lock = Lock()
        self.last_request = 0.0

    def _get_cached(self, key):
        if self.store is not None:
            hit = self.store.get_cache(key, 21600)
            if isinstance(hit, dict) and 'payload' in hit and 'status' in hit:
                return hit['payload'], hit['status']
            return None
        now = time.monotonic()
        with self.lock:
            hit = self.cache.get(key)
            if hit and now - hit[0] < 21600:
                self.cache.move_to_end(key)
                return hit[1]
        return None

    def _set_cached(self, key, payload, status):
        if self.store is not None:
            self.store.set_cache(key, {'payload': payload, 'status': status}, max_entries=256)
            return
        with self.lock:
            self.cache[key] = (time.monotonic(), (payload, status))
            while len(self.cache) > 256:
                self.cache.popitem(last=False)

    def _acquire_slot(self, slot_name='locations'):
        if self.store is not None:
            return self.store.acquire_slot(slot_name, 1.1)
        now = time.monotonic()
        with self.lock:
            if now - self.last_request < 1.1:
                return False
            self.last_request = now
            return True

    def _meteo(self, query):
        r = requests.get('https://geocoding-api.open-meteo.com/v1/search', params={
            'name': query, 'countryCode': 'IN', 'count': 30, 'language': 'en', 'format': 'json',
        }, timeout=(5, 10), headers={'User-Agent': 'Breathe-Air-Assistant/1.2 (place search)'})
        r.raise_for_status()
        data = r.json()
        if not isinstance(data, dict) or data.get('error'):
            raise ValueError('Invalid geocoding response')
        items = []
        for place in data.get('results', []):
            if not isinstance(place, dict) or place.get('country_code') != 'IN':
                continue
            try:
                lat, lon = coordinates(place.get('latitude'), place.get('longitude'))
            except ValueError:
                continue
            name = clean_text(place.get('name'))
            if not name:
                continue
            items.append({'id': f"geonames:{place.get('id', str(lat)+','+str(lon))}", 'name': name,
                'state': clean_text(place.get('admin1')), 'district': clean_text(place.get('admin2')),
                'country': 'India', 'countryCode': 'IN', 'latitude': lat, 'longitude': lon,
                'timezone': 'Asia/Kolkata', 'kind': 'Place', 'provider': 'GeoNames / Open-Meteo'})
        return items

    def _photon(self, query):
        r = requests.get(self.photon_url, params={'q': query, 'countrycode': 'IN', 'limit': 30},
                         timeout=(4, 8), headers={'User-Agent': 'Breathe-Air-Assistant/1.2 (place search)'})
        r.raise_for_status()
        data = r.json()
        if not isinstance(data, dict) or not isinstance(data.get('features'), list):
            raise ValueError('Invalid place response')
        items = []
        for feature in data['features']:
            if not isinstance(feature, dict):
                continue
            p = feature.get('properties') or {}
            geometry = feature.get('geometry') or {}
            if not isinstance(p, dict) or not isinstance(geometry, dict) or str(p.get('countrycode', '')).upper() != 'IN':
                continue
            point = geometry.get('coordinates', [])
            if not isinstance(point, list) or len(point) < 2:
                continue
            try:
                lat, lon = coordinates(point[1], point[0])
            except ValueError:
                continue
            name = clean_text(p.get('name') or p.get('city') or p.get('postcode'))
            if not name:
                continue
            kind = clean_text(p.get('osm_value')) if p.get('osm_key') == 'place' else 'Locality'
            items.append({'id': f"osm:{p.get('osm_type','')}:{p.get('osm_id', str(lat)+','+str(lon))}",
                'name': name, 'state': clean_text(p.get('state')), 'district': clean_text(p.get('county') or p.get('district')),
                'country': 'India', 'countryCode': 'IN', 'latitude': lat, 'longitude': lon, 'timezone': 'Asia/Kolkata',
                'kind': kind.title(), 'provider': 'OpenStreetMap / Photon'})
        return items

    def _nominatim(self, query):
        r = requests.get(f'{self.nominatim_url}/search', params={
            'q': query, 'countrycodes': 'in', 'format': 'jsonv2', 'addressdetails': 1, 'limit': 15, 'accept-language': 'en',
        }, timeout=(5, 10), headers={'User-Agent': 'Breathe-Air-Assistant/1.2 (place search)'})
        r.raise_for_status()
        data = r.json()
        if not isinstance(data, list):
            raise ValueError('Invalid nominatim response')
        items = []
        for item in data:
            if not isinstance(item, dict):
                continue
            addr = item.get('address') or {}
            if not isinstance(addr, dict) or str(addr.get('country_code', '')).lower() != 'in':
                continue
            try:
                lat, lon = coordinates(item.get('lat'), item.get('lon'))
            except ValueError:
                continue
            name = clean_text(
                item.get('name') or addr.get('village') or addr.get('town') or addr.get('city')
                or addr.get('suburb') or addr.get('county') or addr.get('postcode')
            )
            if not name:
                continue
            kind = clean_text(item.get('addresstype') or item.get('type') or 'Place').replace('_', ' ').title()
            district = clean_text(addr.get('state_district') or addr.get('county') or addr.get('district'))
            items.append({
                'id': f"nominatim:{item.get('osm_type','')}:{item.get('osm_id', str(lat)+','+str(lon))}",
                'name': name,
                'state': clean_text(addr.get('state')),
                'district': district,
                'country': 'India',
                'countryCode': 'IN',
                'latitude': lat,
                'longitude': lon,
                'timezone': 'Asia/Kolkata',
                'kind': kind or 'Place',
                'provider': 'OpenStreetMap / Nominatim',
            })
        return items

    def search(self, query):
        key = 'search:' + query.casefold()
        hit = self._get_cached(key)
        if hit:
            return hit
        if not self._acquire_slot('locations'):
            return {'error': 'Please wait a moment before searching again.'}, 429
        results, failures, succeeded = [], [], 0
        with ThreadPoolExecutor(max_workers=2) as pool:
            jobs = [(name, pool.submit(fn, query)) for name, fn in [('GeoNames', self._meteo), ('OpenStreetMap', self._photon)]]
            for name, job in jobs:
                try:
                    results.extend(job.result())
                    succeeded += 1
                except (requests.RequestException, ValueError, TypeError, KeyError):
                    failures.append(name)
        if not results:
            try:
                fallback_results = self._nominatim(query)
                results.extend(fallback_results)
                succeeded += 1
            except (requests.RequestException, ValueError, TypeError, KeyError):
                if not succeeded:
                    failures.append('Nominatim')
        unique = []
        for result in results:
            # Keep similarly named places in different districts; merge only close duplicate matches.
            if not any(result['name'].casefold() == old['name'].casefold() and abs(result['latitude']-old['latitude']) < .015 and abs(result['longitude']-old['longitude']) < .015 for old in unique):
                unique.append(result)
        name_query = query.split(',')[0].strip().casefold()
        unique.sort(key=lambda p: (p['name'].casefold() != name_query, p['kind'] not in ('Village','Town','City','Hamlet','Place')))
        if succeeded == 0:
            return {'error': 'Place search is temporarily unavailable. Use a map pin, GPS or coordinates instead.'}, 502
        payload = {'results': unique[:50], 'partial': bool(failures), 'notice': 'Some search sources are unavailable; results may be incomplete.' if failures else '',
                   'attribution': 'GeoNames via Open-Meteo; OpenStreetMap contributors via Photon and Nominatim'}
        if not failures:
            self._set_cached(key, payload, 200)
        return payload, 200

    def reverse(self, latitude, longitude):
        lat, lon = coordinates(latitude, longitude)
        key = f'reverse:{round(lat, 4)},{round(lon, 4)}'
        hit = self._get_cached(key)
        if hit:
            return hit
        if not self._acquire_slot('reverse'):
            return {'error': 'Please wait a moment before looking up another pin.'}, 429
        try:
            r = requests.get(f'{self.nominatim_url}/reverse', params={
                'lat': lat, 'lon': lon, 'format': 'jsonv2', 'zoom': 14, 'addressdetails': 1, 'accept-language': 'en',
            }, timeout=(5, 10), headers={'User-Agent': 'Breathe-Air-Assistant/1.2 (reverse lookup)'})
            r.raise_for_status()
            data = r.json()
            if not isinstance(data, dict) or data.get('error'):
                raise ValueError('No reverse match')
            addr = data.get('address') or {}
            if not isinstance(addr, dict):
                addr = {}
            name = clean_text(
                data.get('name') or addr.get('village') or addr.get('town') or addr.get('suburb')
                or addr.get('neighbourhood') or addr.get('city') or addr.get('county') or addr.get('state_district')
            )
            payload = {
                'name': name or 'Pinned location',
                'district': clean_text(addr.get('state_district') or addr.get('county') or addr.get('district')),
                'state': clean_text(addr.get('state')),
                'country': clean_text(addr.get('country')),
                'latitude': lat,
                'longitude': lon,
            }
            self._set_cached(key, payload, 200)
            return payload, 200
        except (requests.RequestException, ValueError, TypeError, KeyError):
            return {'error': 'Could not resolve a place name for this pin.'}, 502
