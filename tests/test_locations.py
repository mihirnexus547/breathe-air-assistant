import unittest
from unittest.mock import Mock, patch
import requests
from app import create_app
from locations import LocationSearch, coordinates


def response(data):
    return Mock(json=lambda:data, raise_for_status=lambda:None)


class LocationTests(unittest.TestCase):
    def setUp(self):
        self.app=create_app({'TESTING':True,'GEMINI_API_KEY':''})
        self.client=self.app.test_client()

    def meteo(self, id=1, state='Meghalaya', lat=25.20, name='Mawlynnong', country='IN'):
        return {'id':id,'name':name,'latitude':lat,'longitude':91.92,'admin1':state,'admin2':'East Khasi Hills','country_code':country}

    def photon(self, country='IN', name='Mawlynnong'):
        return {'properties':{'name':name,'state':'Meghalaya','county':'East Khasi Hills','countrycode':country,'osm_key':'place','osm_value':'village','osm_type':'N','osm_id':12},'geometry':{'coordinates':[91.92,25.20]}}

    def test_combined_search_filters_india_and_deduplicates(self):
        def get(url, **kwargs):
            if 'open-meteo' in url:
                self.assertEqual(kwargs['params']['countryCode'],'IN')
                return response({'results':[self.meteo(),self.meteo(2,'Assam',26.1),self.meteo(3,country='BD')]})
            self.assertEqual(kwargs['params']['countrycode'],'IN')
            return response({'features':[self.photon(),self.photon('BD','Outside India')]})
        with patch('locations.requests.get', side_effect=get) as upstream:
            first=self.client.get('/api/locations?q=Mawlynnong')
            second=self.client.get('/api/locations?q=mawlynnong')
        self.assertEqual(first.status_code,200)
        self.assertEqual(len(first.json['results']),2)
        self.assertEqual({p['state'] for p in first.json['results']},{'Meghalaya','Assam'})
        self.assertTrue(all(p['countryCode']=='IN' for p in first.json['results']))
        self.assertEqual(upstream.call_count,2)
        self.assertEqual(first.json,second.json)

    def test_photon_village_with_no_geonames_result(self):
        with patch('locations.requests.get',side_effect=lambda url,**kw:response({'results':[]} if 'open-meteo' in url else {'features':[self.photon()]})):
            result=self.client.get('/api/locations?q=Mawlynnong')
        self.assertEqual(result.json['results'][0]['kind'],'Village')
        self.assertEqual(result.json['results'][0]['district'],'East Khasi Hills')

    def test_unicode_and_postal_search_pass_through(self):
        for query in ('वाराणसी','793109'):
            search=LocationSearch()
            with patch.object(search,'_meteo',return_value=[]) as a,patch.object(search,'_photon',return_value=[]),patch.object(search,'_nominatim',return_value=[]):
                payload,status=search.search(query)
                a.assert_called_once_with(query)
                self.assertEqual(status,200)
                self.assertEqual(payload['results'],[])

    def test_partial_search_not_reported_as_complete(self):
        with patch.object(LocationSearch,'_meteo',side_effect=requests.Timeout),patch.object(LocationSearch,'_photon',return_value=[{'id':'v','name':'Village','latitude':25,'longitude':91,'kind':'Village'}]):
            r=self.client.get('/api/locations?q=Village')
        self.assertEqual(r.status_code,200)
        self.assertTrue(r.json['partial'])
        self.assertIn('incomplete',r.json['notice'])

    def test_failed_sources_are_not_empty_success(self):
        with patch('locations.requests.get',side_effect=requests.Timeout):
            r=self.client.get('/api/locations?q=Village')
        self.assertEqual(r.status_code,502)
        self.assertIn('coordinates',r.json['error'])

    def test_invalid_queries_never_call_upstream(self):
        with patch('locations.requests.get') as get:
            for query in ('','a','a'*101):
                self.assertEqual(self.client.get('/api/locations',query_string={'q':query}).status_code,400)
            get.assert_not_called()

    def test_empty_search_and_rate_limit(self):
        with patch.object(LocationSearch,'_meteo',return_value=[]),patch.object(LocationSearch,'_photon',return_value=[]),patch.object(LocationSearch,'_nominatim',return_value=[]):
            a=self.client.get('/api/locations?q=AbsentVillage')
            b=self.client.get('/api/locations?q=AnotherVillage')
        self.assertEqual(a.status_code,200)
        self.assertEqual(a.json['results'],[])
        self.assertEqual(b.status_code,429)
        self.assertEqual(b.headers['Retry-After'],'2')

    def test_nominatim_fallback_handles_pin_when_primary_empty(self):
        nom_data=[{'osm_type':'node','osm_id':99,'lat':'25.201','lon':'91.916','name':'Mawlynnong','addresstype':'village','address':{'village':'Mawlynnong','state_district':'East Khasi Hills','state':'Meghalaya','country_code':'in'}}]
        def get(url,**kwargs):
            if 'open-meteo' in url:
                return response({'results':[]})
            if 'nominatim' in url:
                return response(nom_data)
            raise requests.Timeout()
        with patch('locations.requests.get',side_effect=get):
            r=self.client.get('/api/locations?q=793109')
        self.assertEqual(r.status_code,200)
        self.assertTrue(r.json['partial'])
        self.assertEqual(r.json['results'][0]['name'],'Mawlynnong')
        self.assertEqual(r.json['results'][0]['provider'],'OpenStreetMap / Nominatim')

    def test_reverse_lookup_and_validation(self):
        self.assertEqual(self.client.get('/api/reverse?latitude=bad&longitude=77').status_code,400)
        nom_rev={'name':'Ziro','address':{'town':'Ziro','state_district':'Lower Subansiri','state':'Arunachal Pradesh','country':'India'}}
        with patch('locations.requests.get',return_value=response(nom_rev)):
            r=self.client.get('/api/reverse?latitude=27.55&longitude=93.82')
        self.assertEqual(r.status_code,200)
        self.assertEqual(r.json['name'],'Ziro')
        self.assertEqual(r.json['state'],'Arunachal Pradesh')

    def test_air_uses_exact_coordinates_not_preset(self):
        data={'current':{'us_aqi':53,'pm2_5':11,'time':'2026-11-26T14:00'},'timezone':'Asia/Kolkata'}
        with patch('app.requests.get',return_value=response(data)) as get:
            r=self.client.get('/api/air?latitude=25.2013&longitude=91.916&city=delhi')
        self.assertEqual(r.status_code,200)
        self.assertEqual(get.call_args.kwargs['params']['latitude'],25.2013)
        self.assertEqual(get.call_args.kwargs['params']['longitude'],91.916)
        self.assertEqual(r.json['timezone'],'Asia/Kolkata')
        self.assertEqual(r.json['source'],'model')

    def test_invalid_coordinates_never_fall_back(self):
        for params in ({'latitude':'nan','longitude':'91'},{'latitude':'91','longitude':'91'},{'latitude':'25'},{'latitude':'','longitude':'91'},{'latitude':'25','longitude':'181'}):
            with patch('app.requests.get') as get:
                self.assertEqual(self.client.get('/api/air',query_string={**params,'city':'delhi'}).status_code,400)
                get.assert_not_called()
        self.assertEqual(coordinates(0,0),(0,0))
        for point in [(True,12),(25,False),(None,12)]:
            with self.assertRaises(ValueError):coordinates(*point)

    def test_chat_unknown_air_does_not_invent_city_or_safety(self):
        r=self.client.post('/api/chat',json={'message':'Can my kids play outside?','location':{'name':'Mawlynnong','district':'East Khasi Hills','state':'Meghalaya','latitude':25.2,'longitude':91.92},'aqi':None,'source':'unavailable'})
        self.assertEqual(r.status_code,200)
        self.assertIn('Mawlynnong',r.json['text'])
        self.assertIn('No current air reading',r.json['text'])
        self.assertNotIn('Delhi',r.json['text'])
        self.assertNotIn('287',r.json['text'])

    def test_custom_location_reaches_model_context(self):
        self.app.config['GEMINI_API_KEY']='test-key'
        with patch('app.requests.post',return_value=response({'candidates':[{'content':{'parts':[{'text':'A local plan.'}]}}]})) as post:
            r=self.client.post('/api/chat',json={'message':'Make my plan','location':{'name':'Ziro','state':'Arunachal Pradesh','latitude':27.55,'longitude':93.82},'aqi':42,'source':'model'})
        self.assertEqual(r.json['mode'],'ai')
        instructions=post.call_args.kwargs['json']['system_instruction']['parts'][0]['text']
        self.assertIn('Arunachal Pradesh',instructions)
        self.assertNotIn('New Delhi',instructions)

    def test_invalid_custom_chat_location(self):
        r=self.client.post('/api/chat',json={'message':'Hello','location':{'name':'Village','latitude':'invalid','longitude':10}})
        self.assertEqual(r.status_code,400)

if __name__=='__main__':unittest.main()
