from datetime import datetime, timezone
import unittest
from unittest.mock import Mock, patch
import requests
from enrichment import compass_direction, enrich_air, fetch_nearest_station, fetch_weather, pm25_to_us_aqi


class EnrichmentTests(unittest.TestCase):
    def test_pm25_to_us_aqi_and_compass(self):
        self.assertIsNone(pm25_to_us_aqi(None))
        self.assertIsNone(pm25_to_us_aqi(-1))
        self.assertEqual(pm25_to_us_aqi(9.0), 50)
        self.assertEqual(pm25_to_us_aqi(35.4), 100)
        self.assertEqual(pm25_to_us_aqi(150.0), 225)
        self.assertEqual(compass_direction(0), 'N')
        self.assertEqual(compass_direction(315), 'NW')

    def test_fetch_weather_stagnant_and_rain(self):
        payload = {
            'current': {
                'time': '2026-11-26T14:00',
                'temperature_2m': 18.4,
                'relative_humidity_2m': 69.2,
                'wind_speed_10m': 4.1,
                'wind_direction_10m': 315,
                'precipitation': 0.0,
            },
            'hourly': {
                'time': ['2026-11-26T14:00', '2026-11-26T16:00'],
                'temperature_2m': [18.4, 17.2],
                'relative_humidity_2m': [69.2, 74.0],
                'precipitation': [0.0, 0.8],
                'wind_speed_10m': [4.1, 6.0],
            },
        }
        with patch('enrichment.requests.get', return_value=Mock(json=lambda: payload, raise_for_status=lambda: None)):
            w = fetch_weather(28.61, 77.21, 'Asia/Kolkata')
        self.assertEqual(w['dispersion'], 'stagnant')
        self.assertEqual(w['wind_dir'], 'NW')
        self.assertEqual(w['rain_window'], '16:00')
        self.assertEqual(len(w['hourly']), 2)
        self.assertEqual(w['hourly'][1]['rain_mm'], 0.8)
        self.assertIn('Calm winds', w['summary'])

    def test_fetch_weather_failure_returns_none(self):
        with patch('enrichment.requests.get', side_effect=requests.Timeout):
            self.assertIsNone(fetch_weather(28.61, 77.21))

    def test_fetch_nearest_station_unconfigured_and_ok(self):
        self.assertEqual(fetch_nearest_station(28.61, 77.21, '')['status'], 'unconfigured')
        now_iso = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
        locs = {
            'results': [
                {
                    'id': 13,
                    'name': 'Old Stale Station',
                    'distance': 17000,
                    'datetimeLast': {'utc': '2018-02-22T04:00:00Z'},
                    'coordinates': {'latitude': 28.75, 'longitude': 77.11},
                    'sensors': [{'id': 8001, 'parameter': {'name': 'pm25'}}],
                },
                {
                    'id': 42,
                    'name': 'R K Puram, Delhi - DPCC',
                    'distance': 5600,
                    'datetimeLast': {'utc': now_iso},
                    'coordinates': {'latitude': 28.56, 'longitude': 77.18},
                    'sensors': [{'id': 9001, 'parameter': {'name': 'pm25'}}],
                },
            ]
        }
        latest = {'results': [{'sensorsId': 9001, 'value': 125.0, 'datetime': {'utc': now_iso, 'local': now_iso[:19]}}]}
        with patch('enrichment.requests.get', side_effect=[
            Mock(json=lambda: locs, raise_for_status=lambda: None),
            Mock(json=lambda: latest, raise_for_status=lambda: None),
        ]):
            st = fetch_nearest_station(28.61, 77.21, 'openaq-key')
        self.assertEqual(st['status'], 'ok')
        self.assertEqual(st['name'], 'R K Puram, Delhi - DPCC')
        self.assertEqual(st['distance_km'], 5.6)
        self.assertEqual(st['us_aqi'], 200)
        self.assertEqual(st['provider'], 'OpenAQ')

    def test_enrich_air_combines_weather_and_station(self):
        with patch('enrichment.fetch_weather', return_value={'dispersion': 'moderate'}), patch(
            'enrichment.fetch_nearest_station', return_value={'status': 'unconfigured'}
        ):
            w, s = enrich_air(28.61, 77.21)
        self.assertEqual(w['dispersion'], 'moderate')
        self.assertEqual(s['status'], 'unconfigured')


if __name__ == '__main__':
    unittest.main()
