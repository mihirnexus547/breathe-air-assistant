import React, {useEffect, useRef, useState} from 'react';
import {Bookmark, Check, ChevronRight, Crosshair, LoaderCircle, MapPin, Search, Trash2} from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {cities, type City, type SavedPlace} from './air';

function PinMap({point,onPick}:{point:[number,number];onPick:(lat:number,lon:number)=>void}) {
  const root=useRef<HTMLDivElement>(null);
  const map=useRef<L.Map|null>(null);
  const marker=useRef<L.CircleMarker|null>(null);
  const pick=useRef(onPick);pick.current=onPick;
  const [error,setError]=useState(false);
  useEffect(()=>{
    if(!root.current)return;
    const m=L.map(root.current,{scrollWheelZoom:false,zoomControl:true}).setView(point,7);
    map.current=m;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,keepBuffer:0,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>'}).on('tileerror',()=>setError(true)).addTo(m);
    marker.current=L.circleMarker(point,{radius:9,color:'#fff',weight:3,fillColor:'#285341',fillOpacity:1}).addTo(m);
    m.on('click',(e:L.LeafletMouseEvent)=>pick.current(Number(e.latlng.lat.toFixed(6)),Number(e.latlng.lng.toFixed(6))));
    const observer=new ResizeObserver(()=>m.invalidateSize());observer.observe(root.current);
    return()=>{observer.disconnect();m.remove();map.current=null;};
  },[]);
  useEffect(()=>{marker.current?.setLatLng(point);if(map.current&&!map.current.getBounds().contains(point))map.current.setView(point,map.current.getZoom(),{animate:false});},[point[0],point[1]]);
  return <><div ref={root} className="location-map" aria-label="Location map; click to move the pin, or use coordinate fields below"/><p className="map-help">Click to move the pin. Pan and zoom to find your village. You can also enter coordinates below.</p>{error&&<p className="location-warning" role="status">Some map tiles could not load. Coordinate entry and GPS still work.</p>}</>;
}

export default function LocationPicker({current,savedPlaces,onChoose,onRemoveSaved}:{current:City;savedPlaces:SavedPlace[];onChoose:(place:City)=>void;onRemoveSaved:(id:string)=>void}) {
  const [query,setQuery]=useState('');
  const [results,setResults]=useState<City[]>([]);
  const [loading,setLoading]=useState(false);
  const [searched,setSearched]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [tab,setTab]=useState<'search'|'pin'>('search');
  const [lat,setLat]=useState(String(current.latitude));
  const [lon,setLon]=useState(String(current.longitude));
  const [name,setName]=useState('');
  const [resolvedMeta,setResolvedMeta]=useState<{district:string;state:string;country:string}>({district:'',state:'',country:''});
  const [resolvingPin,setResolvingPin]=useState(false);
  const [showMap,setShowMap]=useState(false);
  const [locating,setLocating]=useState(false);
  const [gps,setGps]=useState(false);
  const sequence=useRef(0);
  const nameEdited=useRef(false);
  useEffect(()=>()=>{sequence.current++;},[]);
  async function search(){
    const q=query.trim();if(q.length<2){setError('Enter at least two characters.');return;}
    const id=++sequence.current;setLoading(true);setError('');setNotice('');setResults([]);setSearched(false);
    try{const r=await fetch(`/api/locations?q=${encodeURIComponent(q)}`,{signal:AbortSignal.timeout(20000)});const data=await r.json();if(id!==sequence.current)return;if(!r.ok)throw new Error(data.error||'Search is unavailable.');setResults(data.results);setNotice(data.notice||'');setSearched(true);}catch(e){if(id===sequence.current)setError(e instanceof Error?e.message:'Search is unavailable. Try a map pin.');}finally{if(id===sequence.current)setLoading(false);}
  }
  async function reverseLookup(latitude:number,longitude:number,id:number){
    setResolvingPin(true);
    try{
      const r=await fetch(`/api/reverse?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}`,{signal:AbortSignal.timeout(8000)});
      if(!r.ok||id!==sequence.current)return;
      const d=await r.json();
      if(id!==sequence.current)return;
      setResolvedMeta({district:d.district||'',state:d.state||'',country:d.country||''});
      if(!nameEdited.current&&d.name&&d.name!=='Pinned location')setName(d.name);
    }catch{ /* Reverse geocoding is optional; coordinates still work. */ }
    finally{if(id===sequence.current)setResolvingPin(false);}
  }
  function pick(latitude:number,longitude:number){
    const id=++sequence.current;
    setLat(String(latitude));setLon(String(longitude));setGps(false);setError('');setResolvedMeta({district:'',state:'',country:''});
    void reverseLookup(latitude,longitude,id);
  }
  function useGps(){
    setError('');if(!navigator.geolocation){setError('This browser cannot share location. Enter coordinates or use the map.');return;}
    setLocating(true);const id=++sequence.current;
    navigator.geolocation.getCurrentPosition(p=>{if(id!==sequence.current)return;const la=Number(p.coords.latitude.toFixed(6)),lo=Number(p.coords.longitude.toFixed(6));setLat(String(la));setLon(String(lo));setGps(true);setLocating(false);setNotice(`Device accuracy: approximately ${Math.round(p.coords.accuracy)} metres. Confirm the coordinates before continuing.`);void reverseLookup(la,lo,id);},e=>{if(id!==sequence.current)return;setLocating(false);setError(e.code===1?'Location permission was declined. Search by name or enter coordinates instead.':'Your location could not be determined. Use the map or enter coordinates.');},{enableHighAccuracy:false,timeout:12000,maximumAge:60000});
  }
  const latitude=Number(lat),longitude=Number(lon);
  const valid=lat.trim()!==''&&lon.trim()!==''&&Number.isFinite(latitude)&&Number.isFinite(longitude)&&Math.abs(latitude)<=90&&Math.abs(longitude)<=180;
  function choosePoint(){if(!valid){setError('Enter a latitude between −90 and 90 and a longitude between −180 and 180.');return;}onChoose({id:`point:${latitude.toFixed(6)},${longitude.toFixed(6)}`,name:name.trim()||(gps?'My location':'Pinned location'),country:resolvedMeta.country,state:resolvedMeta.state,district:resolvedMeta.district,latitude,longitude,timezone:'Asia/Kolkata',provider:'User-selected coordinates',kind:'Selected point'});}
  return <div className="location-picker"><p className="muted">Find a city, town or village anywhere in India. Choose the correct state and district before continuing.</p><div className="location-tabs" role="group" aria-label="Choose location method"><button className={tab==='search'?'selected':''} onClick={()=>{setTab('search');setError('');}}><Search size={16}/>Search India</button><button className={tab==='pin'?'selected':''} onClick={()=>{setTab('pin');setError('');}}><MapPin size={16}/>Map, GPS or coordinates</button></div>
    {tab==='search'?<><form className="location-search-form" onSubmit={e=>{e.preventDefault();search();}}><label htmlFor="place-search">City, village or PIN code</label><div className="location-search-row"><input id="place-search" value={query} maxLength={100} onChange={e=>{setQuery(e.target.value);sequence.current++;setLoading(false);setResults([]);setSearched(false);setError('');setNotice('');}} placeholder="e.g. Mawlynnong, Meghalaya" autoFocus/><button className="primary-button" type="submit" disabled={loading||query.trim().length<2}>{loading?<LoaderCircle size={17} className="spin"/>:<Search size={17}/>}Search</button></div><span className="map-help">Try the local-language name, an alternate spelling, or add the state after a comma.</span></form>
    {loading&&<p className="location-status" role="status"><LoaderCircle className="spin" size={16}/>Searching Indian places…</p>}{error&&<p className="location-warning" role="alert">{error}</p>}{notice&&<p className="location-warning" role="status">{notice}</p>}
    {searched&&<div className="location-results-heading" role="status">{results.length?`${results.length} matching ${results.length===1?'place':'places'}`:'No matching place found'}</div>}
    <div className="city-list">{results.map(c=><button key={c.id} onClick={()=>onChoose(c)}><span><strong>{c.name}<span className="place-kind">{c.kind||'Place'}</span></strong><small>{[c.district,c.state,c.country].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(' · ')}</small><small>{c.latitude.toFixed(4)}° N, {c.longitude.toFixed(4)}° E · {c.provider}</small></span>{c.id===current.id?<Check size={19}/>:<ChevronRight size={17}/>}</button>)}</div>
    {!searched&&!loading&&!query&&savedPlaces.length>0&&<><div className="location-results-heading">SAVED PLACES</div><div className="saved-places-list">{savedPlaces.map(p=><div key={p.id} className="saved-place-row"><button className="saved-place-pick" onClick={()=>onChoose(p)}><Bookmark size={14}/><span><strong>{p.name}</strong>{p.tag&&<span className="place-kind">{p.tag}</span>}</span></button><button className="icon-button" aria-label={`Remove ${p.name}`} onClick={()=>onRemoveSaved(p.id)}><Trash2 size={14}/></button></div>)}</div></>}
    {!searched&&!loading&&!query&&<><div className="location-results-heading">QUICK START</div><div className="quick-places">{cities.filter(c=>c.country==='India').map(c=><button key={c.id} onClick={()=>{const {aqi,pm,...place}=c;onChoose(place);}}><MapPin size={14}/>{c.name}</button>)}</div></>}
    {(searched&&!results.length||!!error)&&<div className="location-empty"><p>Small settlements can be missing from place indexes. You can still check the air at their coordinates.</p><button className="outline-button" onClick={()=>{setTab('pin');setError('');}}>Choose a map pin or coordinates</button></div>}
    <p className="location-attribution">Place search: <a href="https://open-meteo.com/en/docs/geocoding-api" target="_blank" rel="noreferrer">GeoNames / Open-Meteo</a> and <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> via Photon and Nominatim. Indexes may be incomplete; no directory includes every spelling.</p></>:<>
      <div className="pin-actions"><button className="outline-button" onClick={useGps} disabled={locating}>{locating?<LoaderCircle className="spin" size={17}/>:<Crosshair size={17}/>}Use my current location</button><button className="outline-button" onClick={()=>setShowMap(!showMap)}><MapPin size={17}/>{showMap?'Hide map':'Open map'}</button></div>
      {showMap&&<PinMap point={valid?[latitude,longitude]:[22.5,79]} onPick={pick}/>}
      <form className="coordinate-form" onSubmit={e=>{e.preventDefault();choosePoint();}}><div className="form-grid"><label>Latitude<input aria-label="Latitude" type="number" step="any" min="-90" max="90" required value={lat} onChange={e=>{setLat(e.target.value);setGps(false);}}/></label><label>Longitude<input aria-label="Longitude" type="number" step="any" min="-180" max="180" required value={lon} onChange={e=>{setLon(e.target.value);setGps(false);}}/></label><label className="full-field">Place label (optional){resolvingPin&&<span className="resolving-note"> · Looking up nearby name…</span>}<input value={name} maxLength={100} onChange={e=>{nameEdited.current=e.target.value.trim().length>0;setName(e.target.value);}} placeholder="Your village or neighborhood"/></label></div><p className="map-help">A pin works even if a village is not indexed. Labels are yours; the app does not verify a pin’s village or administrative boundary.</p>{error&&<p className="location-warning" role="alert">{error}</p>}{notice&&<p className="location-status" role="status">{notice}</p>}<button className="primary-button" type="submit" disabled={!valid||locating}><Check size={17}/>Use these coordinates</button></form>
      <p className="location-attribution">GPS is requested only when you click. Confirmed coordinates are saved on this device and sent to the air-data provider. An opened map requests tiles from OpenStreetMap.</p>
    </>}
    <div className="location-coverage"><MapPin size={18}/><p>Air estimates are available by coordinate, subject to provider coverage. A village-level search result does not mean there is a pollution monitor in that village.</p></div>
  </div>;
}
