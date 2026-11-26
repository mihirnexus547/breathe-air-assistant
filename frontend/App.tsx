import React from 'react';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Activity, Bell, Bike, BookOpen, Bookmark, Camera, Check, CheckCheck, ChevronDown, ChevronRight, CircleHelp, Clock3, Copy, Download, Footprints, Heart, House, Languages, LayoutDashboard, Leaf, LoaderCircle, MapPin, Maximize2, Menu, Mic, MicOff, Minimize2, Plus, Printer, RefreshCw, RotateCcw, Send, Settings2, Share2, ShieldCheck, SlidersHorizontal, Sparkles, Sprout, Sun, TrainFront, Users, Volume2, VolumeX, Wind, X } from 'lucide-react';
import { category, cities, cleanestWindow, computeStreak, defaultProfile, emptyAir, indiaAqiEstimate, indiaCategoryColor, normalizeHistory, normalizeLocation, normalizeProfile, normalizeSavedPlaces, planFor, sampleAir, sources, weeklyStats, type Action, type AirData, type City, type ComfortStatus, type HistoryMap, type Profile, type SavedPlace } from './air';
import { copy, formatFamilyBrief, type Lang } from './i18n';
import LocationPicker from './LocationPicker';
import { ActivityChecks, ComfortLogCard, FilterTrackerCard, SavedComparison, type FilterState } from './StandoutWidgets';
import { CommunityPosterCard, RippleSimulator, RouteExposureCard, ThreeDayPlanner } from './HackathonWidgets';
import { AttributeGuide } from './AttributeGuide';
import { HourlyAttributesExplorer } from './AttributeCharts';

type View = 'overview' | 'plan' | 'indoor' | 'community' | 'impact' | 'resources';
type Message = { role: 'user' | 'assistant'; text: string; mode?: string; image?: string };
type SpeechRec = { lang: string; interimResults: boolean; maxAlternatives: number; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; start: () => void; stop: () => void };
const nav = [{ id: 'overview', icon: LayoutDashboard }, { id: 'plan', icon: CheckCheck }, { id: 'indoor', icon: House }, { id: 'impact', icon: Sprout }, { id: 'community', icon: Users }] as const;
const tips = [
  { id: 'sources', icon: Wind, title: 'Start with what you can skip', tag: 'NO-COST CHANGE', body: 'Incense, candles and smoking all add particles to your indoor air. Give them a break, and use damp cloths instead of dry dusting.', impact: 'Removing a pollution source is often the most effective first step. It prevents particles from entering the room in the first place.' },
  { id: 'clean', icon: ShieldCheck, title: 'Make one room your clean-air space', tag: 'HOME HABIT', body: 'Use a HEPA cleaner sized for your room, keep its air intake clear, and replace filters as directed. Choose a device that does not intentionally produce ozone.', impact: 'Filtration can reduce airborne particles. It does not remove all gases or replace source control. Plants are not a substitute for effective filtration.' },
  { id: 'cook', icon: House, title: 'Let cooking fumes find their way out', tag: 'KITCHEN RESET', body: 'Use a range hood that exhausts outdoors while cooking. Lower-smoke methods, such as steaming instead of searing, can help reduce cooking particles.', impact: 'Capturing emissions at the stove keeps fewer cooking particles in shared living spaces. Electric cooking still produces particles from the food itself.' },
  { id: 'windows', icon: Sun, title: 'Time your fresh-air moments', tag: 'SMART VENTILATION', body: 'When outdoor particle pollution is high, keep windows closed where safe and practical. Ventilate when outdoor air improves. Never block required combustion ventilation or let a room overheat.', impact: 'Ventilation helps when the incoming air is cleaner. A lower forecast value is not automatically safe; check the actual conditions and local advisories.' },
];

function Dialog({ title, children, close, wide = false }: { title: string; children: ReactNode; close: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} className={`modal ${wide ? 'wide' : ''}`} onCancel={close} onClick={e => { if (e.target === ref.current) close(); }}><div className="modal-heading"><h2>{title}</h2><button className="icon-button" onClick={close} aria-label="Close dialog"><X size={20} /></button></div>{children}</dialog>;
}
function Cityscape() {
  return <svg className="cityscape" viewBox="0 0 440 210" fill="none" aria-hidden="true"><circle cx="322" cy="60" r="40" fill="#e9bb78" opacity=".5"/><path d="M0 173C82 141 132 178 196 158S329 141 440 163V210H0Z" fill="#e5d9bb"/><g stroke="#b8b59c" strokeWidth="1.3"><path d="M37 179V115H72V179M45 115V104H63V115M82 179V82H129V179M90 82V73H122V82M145 179V123H177V179M186 179V91H218V179M198 91V79M269 179V100H315V179M278 100V89H306V100M326 179V123H367V179M374 179V60H416V179M384 60V48H407V60" fill="#ece3cd"/><path d="M92 96H119M92 109H119M92 122H119M92 135H119M92 148H119M280 114H305M280 128H305M280 141H305M385 76H405M385 90H405M385 104H405M385 118H405M385 132H405" opacity=".6"/><path d="M227 179V141H259V179M224 141H263L260 134H227ZM233 133V122C233 108 253 108 253 122V133M243 109V101" fill="#ddd0ac"/></g><g fill="#98a890"><ellipse cx="63" cy="165" rx="16" ry="27"/><ellipse cx="157" cy="172" rx="12" ry="21"/><ellipse cx="339" cy="164" rx="17" ry="29"/><ellipse cx="427" cy="174" rx="17" ry="27"/></g><g stroke="#6e876c"><path d="M63 151V196M157 161V196M339 145V196M427 160V198"/></g><path d="M0 197H440" stroke="#a9af96"/><path d="M21 51H114M72 65H167M241 39H289M349 28H408" stroke="#d7cdb2" strokeWidth="3" strokeLinecap="round" opacity=".7"/></svg>;
}
function Chart({ air, expanded }: { air: AirData; expanded: boolean }) {
  const points = expanded ? air.hours : air.hours.slice(0,12);
  if (points.length < 2) return <p className="muted">Hourly estimates are unavailable.</p>;
  const max = Math.max(...points.map(p => p.aqi)) + 30, min = Math.max(0, Math.min(...points.map(p => p.aqi)) - 40);
  const xy = points.map((p,i) => [i / (points.length-1) * 600, 86 - (p.aqi-min)/(max-min)*70]);
  const path = xy.map(([x,y],i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ');
  return <div className="chart"><svg viewBox="0 0 600 102" role="img" aria-label={`${air.source === 'sample' ? 'Sample' : 'Modeled'} hourly US AQI, ranging from ${Math.min(...points.map(p=>p.aqi))} to ${Math.max(...points.map(p=>p.aqi))}`} preserveAspectRatio="none"><defs><linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#b79152" stopOpacity=".23"/><stop offset="1" stopColor="#b79152" stopOpacity=".01"/></linearGradient></defs>{[24,51,78].map(y=><path key={y} d={`M0 ${y}H600`} stroke="#e5dfcd" strokeDasharray="3 5"/>)}<path d={`${path}L600 102H0Z`} fill="url(#chart-fill)"/><path d={path} stroke="#b28b4d" strokeWidth="2.5" fill="none" strokeLinejoin="round"/><circle cx={xy[0][0]+3} cy={xy[0][1]} r="4" fill="#a68143" stroke="white" strokeWidth="2"/></svg><div className="chart-axis">{[0,Math.floor(points.length/3),Math.floor(points.length*2/3),points.length-1].map(i=><span key={i}>{points[i].time.includes('T') ? points[i].time.slice(11,16) : points[i].time}</span>)}</div></div>;
}

export default function Home() {
  const [view,setView] = useState<View>('overview');
  const [lang,setLang] = useState<Lang>('en');
  const [city,setCity] = useState<City>(cities[0]);
  const [savedPlaces,setSavedPlaces] = useState<SavedPlace[]>([]);
  const [air,setAir] = useState<AirData>(sampleAir(cities[0]));
  const [scale,setScale] = useState<'us'|'india'>('us');
  const [profile,setProfile] = useState<Profile>(defaultProfile);
  const [draft,setDraft] = useState<Profile>(defaultProfile);
  const [completed,setCompleted] = useState<string[]>([]);
  const [tripSaving,setTripSaving] = useState(0);
  const [history,setHistory] = useState<HistoryMap>({});
  const [filterState,setFilterState] = useState<FilterState>({lastChecked:new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date()),highSmogDays:0});
  const [joined,setJoined] = useState(false);
  const [modal,setModal] = useState<'profile'|'location'|'alerts'|'method'|null>(null);
  const [detail,setDetail] = useState<Action|null>(null);
  const [tip,setTip] = useState<typeof tips[number]|null>(null);
  const [mobile,setMobile] = useState(false);
  const [toast,setToast] = useState('');
  const [loading,setLoading] = useState(false);
  const [airError,setAirError] = useState('');
  const [expanded,setExpanded] = useState(false);
  const [aiMode,setAiMode] = useState('guide');
  const [chatOpen,setChatOpen] = useState(false);
  const [chatWide,setChatWide] = useState(false);
  const [sending,setSending] = useState(false);
  const [listening,setListening] = useState(false);
  const [speakingIdx,setSpeakingIdx] = useState<number|null>(null);
  const [input,setInput] = useState('');
  const [pendingImage,setPendingImage] = useState<{preview:string;base64:string;mime:string}|null>(null);
  const [messages,setMessages] = useState<Message[]>([]);
  const [date,setDate] = useState('YOUR DAILY BREATHING ROOM');
  const [ready,setReady] = useState(false);
  const [calcDistance,setCalcDistance] = useState(12);
  const [calcMode,setCalcMode] = useState('transit');
  const [roomLength,setRoomLength] = useState(12);
  const [roomWidth,setRoomWidth] = useState(10);
  const [roomUnit,setRoomUnit] = useState<'ft'|'m'>('ft');
  const [ceilingHeight,setCeilingHeight] = useState(9);
  const chatRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const chatEpoch = useRef(0);
  const airEpoch=useRef(0);
  const recogRef = useRef<SpeechRec|null>(null);
  const t = copy[lang];
  const cityLabel=[city.name,city.state||city.country].filter(Boolean).join(', ');
  const shareUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/?lat=${city.latitude.toFixed(4)}&lon=${city.longitude.toFixed(4)}&name=${encodeURIComponent(city.name)}${city.state ? `&state=${encodeURIComponent(city.state)}` : ''}`
    : `http://127.0.0.1:5000/?lat=${city.latitude.toFixed(4)}&lon=${city.longitude.toFixed(4)}`;
  const status = category(air.aqi);
  const indiaEst = air.india_aqi ?? indiaAqiEstimate(air.pollutants?.pm2_5 ?? air.pm, air.pollutants?.pm10);
  const shownAqi = scale === 'india' ? (indiaEst?.aqi ?? null) : air.aqi;
  const shownCategory = scale === 'india' ? (indiaEst?.category ?? 'Not available') : status.name;
  const shownColor = scale === 'india' ? indiaCategoryColor(indiaEst?.aqi ?? null) : status.color;
  const bestWindow = cleanestWindow(air.hours);
  const actions = planFor(profile,air.aqi,bestWindow);
  const saved = completed.includes('travel') ? tripSaving : 0;
  const dayKey = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());
  const today = dayKey();
  const isSaved = savedPlaces.some(p => p.id === city.id);
  const streak = computeStreak(history, today);
  const week = weeklyStats(history, today);
  const areaSqM = roomUnit === 'ft' ? (roomLength * roomWidth) * 0.092903 : (roomLength * roomWidth);
  const heightM = roomUnit === 'ft' ? ceilingHeight * 0.3048 : ceilingHeight;
  const recommendedCadrM3h = Math.round(areaSqM * heightM * 4.8);
  const recommendedCadrCfm = Math.round(recommendedCadrM3h * 0.5886);
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const SpeechCtor = typeof window !== 'undefined' ? ((window as unknown as Record<string, (new () => SpeechRec) | undefined>).SpeechRecognition || (window as unknown as Record<string, (new () => SpeechRec) | undefined>).webkitSpeechRecognition) : undefined;

  useEffect(()=>{
    try {
      if(localStorage.getItem('breathe-lang')==='hi')setLang('hi');
      const p=JSON.parse(localStorage.getItem('breathe-profile')||'null');
      if(p){const clean=normalizeProfile(p);setProfile(clean);setDraft(clean);setCalcDistance(clean.distance);}
      const qs=new URLSearchParams(window.location.search);
      const qLat=qs.get('lat'),qLon=qs.get('lon');
      const deepLink=qLat&&qLon?normalizeLocation({latitude:Number(qLat),longitude:Number(qLon),name:qs.get('name')||'Shared location',state:qs.get('state')||'',country:'India'}):null;
      const savedLocation=normalizeLocation(JSON.parse(localStorage.getItem('breathe-location')||'null'));
      const legacy=cities.find(x=>x.id===localStorage.getItem('breathe-city'));
      if(deepLink){setCity(deepLink);setAir(emptyAir());void refreshAir(deepLink);}
      else if(savedLocation){
        const preset=cities.find(x=>x.id===savedLocation.id);
        setCity(savedLocation);
        setAir(preset?sampleAir(preset):emptyAir());
        void refreshAir(savedLocation);
      }
      else if(legacy){setCity(legacy);setAir(sampleAir(legacy));void refreshAir(legacy);}
      else{void refreshAir(cities[0]);}
      setSavedPlaces(normalizeSavedPlaces(JSON.parse(localStorage.getItem('breathe-saved-locations')||'[]')));
      const loadedHistory=normalizeHistory(JSON.parse(localStorage.getItem('breathe-history')||'{}'));
      const done=JSON.parse(localStorage.getItem('breathe-actions')||'null');
      const currentDay=dayKey();
      if(done?.date===currentDay && Array.isArray(done.ids)){
        const cleanIds=[...new Set<string>(done.ids.filter((id: string)=>['travel','home','activity'].includes(id)))];
        const cleanSaving=Number.isFinite(done.tripSaving)?done.tripSaving:0;
        setCompleted(cleanIds);setTripSaving(cleanSaving);
        loadedHistory[currentDay]={...loadedHistory[currentDay],ids:cleanIds,tripSaving:cleanSaving};
      } else if (loadedHistory[currentDay]) {
        setCompleted(loadedHistory[currentDay].ids);
        setTripSaving(loadedHistory[currentDay].tripSaving);
      }
      setHistory(loadedHistory);
      const rawFilter=JSON.parse(localStorage.getItem('breathe-filter')||'null');
      if(rawFilter&&typeof rawFilter.lastChecked==='string'){
        setFilterState({lastChecked:rawFilter.lastChecked,highSmogDays:Number.isFinite(rawFilter.highSmogDays)?Math.max(0,rawFilter.highSmogDays):0});
      }
      setJoined(localStorage.getItem('breathe-pledge')==='yes');
    } catch { /* Storage may be unavailable. The app remains usable. */ }
    setDate(new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long',timeZone:'Asia/Kolkata'}).format(new Date()));
    setReady(true);
    fetch('/api/chat').then(r=>r.json()).then(d=>setAiMode(d.mode==='ai'?'ai':'guide')).catch(()=>{});
    return () => { recogRef.current?.stop(); if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel(); };
  },[]);
  useEffect(()=>{
    if(!ready)return;
    const currentDay=dayKey();
    const existing = history[currentDay];
    const nextHistory = normalizeHistory({ ...history, [currentDay]: { ...existing, ids: completed, tripSaving, ...(air.aqi !== null ? { aqi: air.aqi } : {}) } });
    try{
      localStorage.setItem('breathe-lang',lang);
      localStorage.setItem('breathe-profile',JSON.stringify(profile));
      localStorage.setItem('breathe-location',JSON.stringify(city));
      localStorage.setItem('breathe-saved-locations',JSON.stringify(savedPlaces));
      localStorage.setItem('breathe-actions',JSON.stringify({date:currentDay,ids:completed,tripSaving}));
      localStorage.setItem('breathe-history',JSON.stringify(nextHistory));
      localStorage.setItem('breathe-filter',JSON.stringify(filterState));
      localStorage.setItem('breathe-pledge',joined?'yes':'no');
    }catch{setToast('Changes are available this session. Browser storage is unavailable.');}
  },[lang,profile,city,savedPlaces,completed,joined,tripSaving,filterState,history,air.aqi,ready]);
  useEffect(()=>{let day=dayKey();const timer=setInterval(()=>{const now=dayKey();if(day!==now){day=now;setCompleted([]);setTripSaving(0);}},30000);return()=>clearInterval(timer);},[]);
  useEffect(()=>{if(!toast)return;const id=setTimeout(()=>setToast(''),4500);return()=>clearTimeout(id);},[toast]);
  useEffect(()=>{chatRef.current?.scrollTo({top:chatRef.current.scrollHeight,behavior:'smooth'});},[messages,sending,chatOpen]);
  useEffect(()=>{
    if(!chatOpen)return;
    const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')setChatOpen(false);};
    window.addEventListener('keydown',onKey);
    return()=>window.removeEventListener('keydown',onKey);
  },[chatOpen]);
  function navigate(v: View){setView(v);setMobile(false);window.scrollTo({top:0,behavior:'smooth'});}
  function chooseCity(c:City){chatEpoch.current++;setSending(false);setCity(c);setAir(emptyAir());setAirError('');setModal(null);setMessages([]);void refreshAir(c);}
  function toggleSavePlace(){
    if(isSaved){setSavedPlaces(prev=>prev.filter(p=>p.id!==city.id));setToast(`Removed ${city.name} from saved places.`);return;}
    const tag=savedPlaces.length===0?'Home':savedPlaces.length===1?'School':'Work';
    setSavedPlaces(prev=>[{...city,tag},...prev].slice(0,5));
    setToast(`Saved ${city.name} (${tag}) for quick switching.`);
  }
  function removeSavedPlace(id:string){setSavedPlaces(prev=>prev.filter(p=>p.id!==id));}
  async function refreshAir(selected:City=city){
    const epoch=++airEpoch.current;setLoading(true);setAirError('');
    try{
      const params=new URLSearchParams({latitude:String(selected.latitude),longitude:String(selected.longitude)});
      let r:Response|null=null;
      for(let attempt=0;attempt<2;attempt++){
        try{
          r=await fetch(`/api/air?${params}`,{signal:AbortSignal.timeout(20000)});
          if(r.ok||r.status<500)break;
        }catch(err){if(attempt===1)throw err;}
      }
      if(!r)throw new Error('Unable to update conditions.');
      const d=await r.json();
      if(!r.ok)throw new Error(d.error);
      if(epoch===airEpoch.current){setAir(d);if(typeof d.aqi==='number'&&d.aqi>150)setFilterState(f=>({...f,highSmogDays:f.highSmogDays+1}));}
    }
    catch(e){if(epoch===airEpoch.current)setAirError(e instanceof Error?e.message:'Unable to update conditions.');}
    finally{if(epoch===airEpoch.current)setLoading(false);}
  }
  function toggleAction(id:string){
    const nextSaving = id === 'travel' ? (completed.includes(id) ? 0 : actions[0].saving) : tripSaving;
    const nextCompleted = completed.includes(id) ? completed.filter(x=>x!==id) : [...completed,id];
    if(id==='travel')setTripSaving(nextSaving);
    setCompleted(nextCompleted);
    const d=dayKey();
    setHistory(prev => normalizeHistory({ ...prev, [d]: { ...prev[d], ids: nextCompleted, tripSaving: nextSaving, ...(air.aqi !== null ? { aqi: air.aqi } : {}) } }));
  }
  function setComfortToday(comfort:ComfortStatus){
    const d=dayKey();
    setHistory(prev => normalizeHistory({ ...prev, [d]: { ...prev[d], ids: completed, tripSaving, comfort, ...(air.aqi !== null ? { aqi: air.aqi } : {}) } }));
    setToast(lang==='hi'?'आज का अनुभव डायरी में सहेजा गया।':'Comfort note saved to your private diary.');
  }
  function clearChat(){chatEpoch.current++;setSending(false);setMessages([]);setPendingImage(null);if(canSpeak)window.speechSynthesis.cancel();setSpeakingIdx(null);}
  function handleImageSelect(file:File|undefined){
    if(!file)return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)){setToast('Please choose a JPEG, PNG, or WebP photo.');return;}
    const reader=new FileReader();
    reader.onload=()=>{
      const img=new Image();
      img.onload=()=>{
        const scale=Math.min(1,960/Math.max(img.width,img.height));
        const canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(img.width*scale));
        canvas.height=Math.max(1,Math.round(img.height*scale));
        const ctx=canvas.getContext('2d');
        if(!ctx)return;
        ctx.drawImage(img,0,0,canvas.width,canvas.height);
        const dataUrl=canvas.toDataURL('image/jpeg',0.82);
        setPendingImage({preview:dataUrl,base64:dataUrl.split(',')[1]||'',mime:'image/jpeg'});
      };
      img.src=String(reader.result||'');
    };
    reader.readAsDataURL(file);
  }
  async function copyShareLink(){
    try{await navigator.clipboard.writeText(shareUrl);setToast(lang==='hi'?'स्थान लिंक कॉपी हो गया।':'Location link copied.');}
    catch{setToast(shareUrl);}
  }
  function toggleVoiceInput(){
    if(!SpeechCtor){setToast(lang==='hi'?'इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है।':'Voice input is not supported in this browser.');return;}
    if(listening){recogRef.current?.stop();setListening(false);return;}
    const rec=new SpeechCtor();
    rec.lang=lang==='hi'?'hi-IN':'en-IN';
    rec.interimResults=false;
    rec.maxAlternatives=1;
    rec.onresult=e=>{const transcript=e.results?.[0]?.[0]?.transcript?.trim();if(transcript){setInput(transcript);void send(transcript);}};
    rec.onerror=()=>{setListening(false);setToast(lang==='hi'?'माइक्रोफ़ोन सुन नहीं सका। कृपया टाइप करें।':'Could not capture voice. Please type your question.');};
    rec.onend=()=>setListening(false);
    recogRef.current=rec;
    setListening(true);
    try{rec.start();}catch{setListening(false);}
  }
  function toggleSpeak(idx:number,text:string){
    if(!canSpeak)return;
    if(speakingIdx===idx){window.speechSynthesis.cancel();setSpeakingIdx(null);return;}
    window.speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(text);
    u.lang=lang==='hi'?'hi-IN':'en-IN';
    u.onend=()=>setSpeakingIdx(null);
    u.onerror=()=>setSpeakingIdx(null);
    setSpeakingIdx(idx);
    window.speechSynthesis.speak(u);
  }
  async function copyFamilyBrief(){
    const text=formatFamilyBrief(lang,cityLabel,air,status.name,actions,profile,bestWindow);
    try{await navigator.clipboard.writeText(text);setToast(lang==='hi'?'परिवार सारांश कॉपी हो गया। WhatsApp या संदेश में पेस्ट करें।':'Family brief copied. Ready to paste into WhatsApp or chat.');}
    catch{setToast(lang==='hi'?'क्लिपबोर्ड उपलब्ध नहीं है। इसके बजाय डाउनलोड का उपयोग करें।':'Clipboard unavailable. Use Download my plan instead.');}
  }
  async function send(message=input){
    const photo=pendingImage;
    if((!message.trim()&&!photo)||sending)return;
    const epoch=++chatEpoch.current;
    const text=message.trim()||(photo?'Check this room, purifier, vent, or mask setup.':'');
    setInput('');
    setPendingImage(null);
    setMessages(p=>[...p,{role:'user',text,...(photo?{image:photo.preview}:{})}]);
    setSending(true);
    try{
      const endpoint=photo?'/api/vision-chat':'/api/chat';
      const payload=photo
        ?{message:text,image_data:photo.base64,mime_type:photo.mime,profile,aqi:air.aqi,lang}
        :{message:text,history:messages,profile,location:city,aqi:air.aqi,source:air.source,hours:air.hours.slice(0,24),weather:air.weather||undefined,lang};
      const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const d=await r.json();
      if(!r.ok)throw new Error(d.error);
      if(epoch!==chatEpoch.current)return;
      setMessages(p=>[...p,{role:'assistant',text:d.text,mode:d.mode}]);
      if(d.notice)setToast(d.notice);
    }catch{
      if(epoch!==chatEpoch.current)return;
      setMessages(p=>[...p,{role:'assistant',text:'I couldn’t connect just now. Please try again. Your daily plan and indoor-air tips are still available.',mode:'error'}]);
    }finally{if(epoch===chatEpoch.current)setSending(false);}
  }
  function downloadPlan(){const text=`BREATHE · MY DAILY CLEAN-AIR PLAN\n${cityLabel}\nCoordinates: ${city.latitude.toFixed(5)}, ${city.longitude.toFixed(5)}\n${dayKey()}\n${air.aqi ?? 'Unavailable'} US AQI · ${status.name}${indiaEst?` (${indiaEst.aqi} India NAQI est. · ${indiaEst.category})`:''}\n${air.source==='sample'?'ILLUSTRATIVE SAMPLE — not current conditions':air.source==='model'?'CAMS model estimate — not a local monitor reading':'Current air data unavailable; do not infer safe conditions'}\n${air.weather?.summary?`Weather: ${air.weather.summary}\n`:''}${bestWindow?`Lowest forecast window: ${bestWindow.start}–${bestWindow.end} (~${bestWindow.avg} US AQI average)\n`:''}\n${actions.map(a=>`${completed.includes(a.id)?'[done]':'[ ]'} ${a.time}: ${a.title}\n${a.description}\nWhy it helps: ${a.impact}`).join('\n\n')}\n\nCheck current local advisories before going outside.\nSources: ${sources.map(s=>s.url).join('\n')}`;const url=URL.createObjectURL(new Blob([text],{type:'text/plain'}));const a=document.createElement('a');a.href=url;a.download='breathe-daily-plan.txt';a.click();URL.revokeObjectURL(url);setToast('Your daily plan has been downloaded.');}
  function profileOpen(){setDraft({...profile});setModal('profile');}
  const planCard = (full=false) => <section className={`card plan-card ${full?'full-plan':''}`}><div className="section-head"><div><div className="eyebrow"><span className="tiny-star">✧</span> MADE FOR YOUR EVERYDAY</div><h2>Your small steps for today</h2></div><span className="count-pill">{completed.length} of 3 done</span></div><div className="progress-track"><span style={{width:`${completed.length/3*100}%`}}/></div><div className="action-list">{actions.map(a=>{const Icon=a.kind==='travel'?TrainFront:a.kind==='home'?House:Footprints;return <div className={`action ${completed.includes(a.id)?'done':''}`} key={a.id}><div className={`action-icon ${a.kind}`}><Icon size={21}/></div><div className="action-content"><div className="action-time">{a.time}</div><button className="action-title" onClick={()=>setDetail(a)}>{a.title}</button><p>{a.description}</p><button className="impact-link" onClick={()=>setDetail(a)}><Leaf size={13}/>{a.label}<span>·</span> Why it helps</button>{full&&<div className="action-explanation">{a.impact}</div>}</div><button className={`check-button ${completed.includes(a.id)?'checked':''}`} aria-label={`${completed.includes(a.id)?'Mark incomplete':'Complete'}: ${a.title}`} aria-pressed={completed.includes(a.id)} onClick={()=>toggleAction(a.id)}>{completed.includes(a.id)&&<Check size={15}/>}</button></div>;})}</div><div className="plan-foot"><span><SlidersHorizontal size={14}/> Tailored to your household</span><div className="place-actions"><button className="text-button" onClick={copyFamilyBrief}><Copy size={12}/>{t.copyBrief}</button><button className="text-button" onClick={profileOpen}>Edit preferences</button></div></div></section>;
  const assistant = <section className="assistant-card"><div className="assistant-heading"><span className="assistant-mark"><Sparkles size={20}/></span><div><h2>A little guidance, a little relief.</h2><span>Your Breathe companion</span></div>{messages.length>0&&<button className="clear-chat-button" onClick={clearChat} aria-label="Clear chat" title="Start a new chat"><RotateCcw size={14}/></button>}<button className="clear-chat-button drawer-expand-btn" onClick={()=>setChatWide(!chatWide)} aria-label={chatWide?'Restore chat size':'Expand chat'} title={chatWide?'Restore size':'Expand chat'}>{chatWide?<Minimize2 size={14}/>:<Maximize2 size={14}/>}</button><span className="assistant-badge">{aiMode==='ai'?'AI':'GUIDE'}</span><button className="clear-chat-button" onClick={()=>setChatOpen(false)} aria-label="Close AI assistant" title="Close"><X size={15}/></button></div><div className="chat-body" ref={chatRef} aria-live="polite">{messages.length===0?<><div className="assistant-greeting"><p>Cleaner days start with small choices.</p><p>I’m here to help you find what works for <strong>your family, your place, your day.</strong></p></div><div className="suggested-label">LET’S FIGURE IT OUT TOGETHER</div><div className="prompt-list">{[{icon:Heart,text:'Can my kids play outside today?'},{icon:House,text:'Cleaner indoor air on a budget'},{icon:TrainFront,text:'Make my commute a little greener'}].map(q=><button key={q.text} onClick={()=>send(q.text)}><q.icon size={16}/><span>{q.text}</span><ChevronRight size={15}/></button>)}</div></>:messages.map((m,i)=><div key={i} className={`chat-message ${m.role}`}><div className="message-head"><span className="message-author">{m.role==='user'?'You':m.mode==='ai'?'Breathe AI':m.mode==='error'?'Connection issue':'Breathe local guide'}</span>{m.role==='assistant'&&canSpeak&&<button className="speak-button" onClick={()=>toggleSpeak(i,m.text)} aria-label={speakingIdx===i?'Stop reading':'Listen to reply'}>{speakingIdx===i?<VolumeX size={13}/>:<Volume2 size={13}/>}</button>}</div>{m.image&&<img src={m.image} alt="Uploaded air or mask check" className="chat-photo"/>}<p>{m.text}</p></div>)}{sending&&<div className="typing"><LoaderCircle size={16} className="spin"/> Thinking through your day…</div>}</div>{pendingImage&&<div className="pending-photo"><img src={pendingImage.preview} alt="Photo attached"/><span>{lang==='hi'?'फ़ोटो संलग्न — प्रश्न लिखें या भेजें':'Photo attached — add a question or send'}</span><button type="button" onClick={()=>setPendingImage(null)} aria-label="Remove photo"><X size={14}/></button></div>}<form className="chat-form" onSubmit={e=>{e.preventDefault();send();}}><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e=>{handleImageSelect(e.target.files?.[0]);e.currentTarget.value='';}}/><label className="sr-only" htmlFor="chat-input">Ask your clean-air companion</label><input id="chat-input" value={input} maxLength={1200} onChange={e=>setInput(e.target.value)} placeholder={listening?(lang==='hi'?'सुन रहे हैं…':'Listening…'):(lang==='hi'?'सवाल पूछें या कमरे/मास्क की फ़ोटो भेजें…':'Ask a question or snap a room/mask photo…')} disabled={sending}/><button type="button" className="mic-button" onClick={()=>fileRef.current?.click()} aria-label="Attach room or mask photo" title="Check room, purifier, or mask photo" disabled={sending}><Camera size={15}/></button>{SpeechCtor&&<button type="button" className={`mic-button ${listening?'listening':''}`} onClick={toggleVoiceInput} aria-label={listening?'Stop voice input':'Ask by voice'} disabled={sending}>{listening?<MicOff size={15}/>:<Mic size={15}/>}</button>}<button type="submit" disabled={sending||(!input.trim()&&!pendingImage)} aria-label="Send message">{sending?<LoaderCircle size={17} className="spin"/>:<Send size={17}/>}</button></form><div className="assistant-foot"><ShieldCheck size={12}/>{aiMode==='ai'?'AI & photo guidance · Check local advisories':'Local guide mode · AI connection pending'}</div></section>;

  return <div className="app-shell"><a href="#main" className="skip-link">Skip to content</a>{mobile&&<button className="sidebar-overlay" onClick={()=>setMobile(false)} aria-label="Close menu"/>}<aside className={`sidebar ${mobile?'open':''}`}><a href="#" className="brand" onClick={e=>{e.preventDefault();navigate('overview');}}><span className="brand-icon"><Wind size={27} strokeWidth={1.8}/></span>breathe<span className="brand-dot">.</span></a><div className="brand-tagline">{t.tagline}</div><div className="nav-label">{t.navLabel}</div><nav aria-label="Main navigation">{nav.map(n=><button key={n.id} className={`nav-item ${view===n.id?'active':''}`} onClick={()=>navigate(n.id)} aria-current={view===n.id?'page':undefined}><n.icon size={19}/>{t.nav[n.id]}{n.id==='plan'&&<span className="nav-count">{3-completed.length}</span>}</button>)}</nav><div className="sidebar-note"><span className="little-leaf"><Sprout size={27}/></span><p>Better air.<br/><strong>Better together.</strong></p><span>Small changes add up.<br/>You’re in the right place.</span><div className="note-lines"/></div><div className="sidebar-bottom"><button className={`nav-item ${view==='resources'?'active':''}`} onClick={()=>navigate('resources')}><BookOpen size={18}/>{t.nav.resources}</button><button className="nav-item" onClick={profileOpen}><Settings2 size={18}/>{t.nav.household}</button><div className="sidebar-profile" onClick={profileOpen} role="button" tabIndex={0} onKeyDown={e=>{if(e.key==='Enter'||e.key===' ')profileOpen();}}><span className="avatar"><Users size={19}/></span><div><strong>{profile.name==='Neighbor'?'My family':`${profile.name}’s household`}</strong><span>{profile.members} people · {city.name}</span></div><ChevronDown size={15}/></div></div></aside>
  <div className="main-shell"><header className="topbar"><div className="topbar-start"><button className="icon-button mobile-menu" aria-label="Open menu" onClick={()=>setMobile(true)}><Menu size={21}/></button><span className="breadcrumb">Your breathing room<span>/</span><strong>{t.nav[view]}</strong></span></div><div className="topbar-actions"><button className="lang-toggle" onClick={()=>setLang(lang==='en'?'hi':'en')} aria-label="Switch language"><Languages size={14}/><span>{lang==='en'?'हिन्दी':'EN'}</span></button><button className="location-button" onClick={()=>setModal('location')}><MapPin size={16}/><span>{cityLabel}</span><ChevronDown size={13}/></button><span className="topbar-divider"/><button className="icon-button notification" aria-label="Air quality notices" onClick={()=>setModal('alerts')}><Bell size={19}/>{(air.aqi??-1)>100&&<i/>}</button><button className="top-avatar" aria-label="Edit household" onClick={profileOpen}>{profile.name.charAt(0).toUpperCase()}</button></div></header>
  <main id="main"><div className="page-heading"><div><div className="date-line"><Sun size={15}/>{date}</div><h1>{t.headings[view][0]}</h1><p>{t.headings[view][1]}</p></div><div className="heading-actions">{view==='overview'&&<button className="outline-button personalize brief-button" onClick={copyFamilyBrief}><Copy size={16}/><span>{t.copyBrief}</span></button>}{view==='plan'&&<button className="outline-button personalize print-button" onClick={()=>window.print()}><Printer size={16}/><span>{t.printPlan}</span></button>}<button className="outline-button personalize" onClick={view==='plan'?downloadPlan:profileOpen}>{view==='plan'?<Download size={16}/>:<SlidersHorizontal size={16}/>}<span>{view==='plan'?t.downloadPlan:t.personalize}</span></button></div></div>
  {view==='overview'&&<><div className="dashboard-grid"><div className="left-column"><section className={`air-card ${air.aqi!==null&&air.aqi<=100?'better-air':''}`}><div className="air-card-top"><span className="eyebrow"><MapPin size={13}/> {t.airEyebrow}</span><div className="air-top-controls"><div className="scale-toggle" role="group" aria-label="AQI scale"><button className={scale==='us'?'selected':''} onClick={()=>setScale('us')}>US AQI</button><button className={scale==='india'?'selected':''} onClick={()=>setScale('india')}>India NAQI</button></div><span className="data-badge"><span/>{air.source==='sample'?'SAMPLE DAY':air.source==='model'?'MODEL ESTIMATE':'NO CURRENT DATA'}</span></div></div><div className="air-summary"><div className="aqi-main"><div className="aqi-number" style={{color:shownColor}}>{shownAqi??'—'}<span>{scale==='india'?'India NAQI (est.)':'US AQI'} <button aria-label="Explain AQI scale" onClick={()=>setModal('method')}><CircleHelp size={13}/></button></span></div><span className="aqi-category" style={{color:shownColor}}><span style={{background:shownColor}}/>{shownCategory}</span><p>{scale==='india'?'Estimated from current model PM2.5/PM10 on India’s CPCB scale (not a 24h station NAQI).':status.advice}</p></div><Cityscape/></div><div className="air-pollutant"><span>PM2.5 <strong>{air.pollutants?.pm2_5??air.pm??'—'} <small>µg/m³</small></strong></span>{air.pollutants?.pm10!=null&&<><span>PM10 <strong>{air.pollutants.pm10} <small>µg/m³</small></strong></span></>}{air.pollutants?.no2!=null&&<span>NO₂ <strong>{air.pollutants.no2} <small>µg/m³</small></strong></span>}{air.pollutants?.o3!=null&&<span>O₃ <strong>{air.pollutants.o3} <small>µg/m³</small></strong></span>}{air.pollutants?.co!=null&&<span>CO <strong>{air.pollutants.co} <small>µg/m³</small></strong></span>}{air.pollutants?.dust!=null&&<span>Dust <strong>{air.pollutants.dust} <small>µg/m³</small></strong></span>}<span className="air-separator"/><span>{air.source==='sample'?'Illustrative winter conditions':air.source==='model'?`${air.updated.slice(11,16)} · ${(air.timezone||city.timezone).replace('_',' ')}`:'Awaiting a current estimate'}</span></div>{air.fingerprint&&<div className="fingerprint-strip"><Sparkles size={13}/><span><strong>Today’s mix clue:</strong> {air.fingerprint.label}. {air.fingerprint.hint}</span></div>}{air.weather&&<div className="weather-strip"><Wind size={14}/><span><strong>{air.weather.dispersion==='stagnant'?'Stagnant air':air.weather.dispersion==='breezy'?'Good dispersion':'Moderate breeze'}:</strong> {air.weather.summary}{air.weather.temp_c!=null?` · ${air.weather.temp_c}°C`:''}{air.weather.humidity!=null?` · ${air.weather.humidity}% RH`:''}</span></div>}<div className="aqi-scale"><span/><span/><span/><span/><span/><span/></div><div className="scale-labels"><span>Good</span><span>{scale==='india'?'Severe':'Hazardous'}</span></div><div className="forecast-heading"><h3>{air.source==='sample'?'A look at a sample day':'The hours ahead'}</h3><div className="segmented"><button className={!expanded?'selected':''} onClick={()=>setExpanded(false)}>12 hours</button><button className={expanded?'selected':''} onClick={()=>setExpanded(true)}>24 hours</button></div></div><Chart air={air} expanded={expanded}/>{bestWindow&&<div className="clean-window"><Clock3 size={14}/><span><strong>Cleaner forecast window:</strong> {bestWindow.start}–{bestWindow.end} (~{bestWindow.avg} US AQI avg · forecasts are uncertain)</span></div>}{air.station&&<div className="station-strip"><Activity size={14}/><span>{air.station.status==='ok'?`Nearest ground monitor (${air.station.name}${air.station.distance_km!=null?`, ${air.station.distance_km} km`:''}): ${air.station.us_aqi} US AQI (${air.station.pm2_5} µg/m³ PM2.5 · ${air.station.provider}) vs CAMS model (${air.aqi??'—'}).`:air.station.status==='none'?'No physical OpenAQ ground monitor found within 25 km; using CAMS model estimate.':air.station.status==='unconfigured'?'Ground-station cross-check ready: set OPENAQ_API_KEY in .env to compare nearby sensors within 25 km.':'Ground-station directory unavailable right now; showing CAMS model estimate.'}</span></div>}<div className="air-foot"><span>{air.source==='sample'?'Sample data · not current conditions':air.source==='model'?'Open-Meteo / CAMS · US AQI':'No reading for the selected location'}</span><button onClick={()=>refreshAir()} disabled={loading}><RefreshCw size={13} className={loading?'spin':''}/>{loading?t.updating:t.getLatest}</button></div><div className="selected-place"><MapPin size={14}/><div><strong>{city.name}</strong><span>{[city.district,city.state,city.country].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(' · ')||'User-selected point'}</span><small>{city.latitude.toFixed(4)}°, {city.longitude.toFixed(4)}° · Area estimate, not a village monitor</small></div><div className="place-actions"><button className="text-button" onClick={copyShareLink}><Share2 size={12}/>Share</button><button className="text-button" onClick={toggleSavePlace}><Bookmark size={12}/>{isSaved?'Saved':'Save'}</button><button className="text-button" onClick={()=>setModal('location')}>{t.changePlace}</button></div></div>{savedPlaces.length>0&&<div className="saved-strip">{savedPlaces.map(p=><button key={p.id} className={p.id===city.id?'active':''} onClick={()=>chooseCity(p)}><Bookmark size={12}/>{p.name}{p.tag?` · ${p.tag}`:''}</button>)}</div>}{airError&&<p className="inline-error" role="alert">{airError}</p>}</section><SavedComparison savedPlaces={savedPlaces} current={city} currentAir={air} onSelect={chooseCity} lang={lang}/><RouteExposureCard current={city} savedPlaces={savedPlaces} lang={lang}/></div><div className="right-column"><ActivityChecks air={air} profile={profile} lang={lang}/>{planCard()}<section className="impact-card"><div className="section-head"><div className="eyebrow"><Sprout size={15}/> YOUR LITTLE RIPPLE</div><button className="icon-button" onClick={()=>setModal('method')} aria-label="Impact calculation details"><CircleHelp size={16}/></button></div><h2>Good for you.<br/>A little better for everyone.</h2><div className="impact-stat"><strong>{saved.toFixed(2)}</strong><span>kg CO₂<br/>estimated avoided today</span><div className="sprout-art"><Sprout size={52} strokeWidth={1.1}/></div></div><div className="impact-card-bottom"><span>{completed.length===0?'Your first small step starts today.':`${completed.length} thoughtful ${completed.length===1?'choice':'choices'} made today.`}</span><button className="text-button" onClick={()=>navigate('impact')}>Explore my impact</button></div></section></div></div><section className="lower-section"><div className="section-head"><div><div className="eyebrow">A HEALTHIER HOME, ONE HABIT AT A TIME</div><h2>Make room for better air</h2></div><button className="text-button" onClick={()=>navigate('indoor')}>All indoor tips <ChevronRight size={16}/></button></div><div className="tip-grid">{tips.slice(0,3).map((t,i)=><button className={`tip-card tip-${i}`} key={t.id} onClick={()=>setTip(t)}><div className="tip-visual"><t.icon size={34} strokeWidth={1.35}/><span className="tip-visual-orbit"/></div><div><span className="eyebrow">{t.tag}</span><h3>{t.title}</h3><span className="tip-read">A small habit, a real difference <ChevronRight size={14}/></span></div></button>)}</div></section><div className="community-strip"><span className="community-icon"><Users size={26}/></span><div><strong>Better air begins with us.</strong><p>One family’s small change can inspire a whole neighborhood.</p></div><button className="outline-button" onClick={()=>navigate('community')}>Find your next shared step</button></div><HourlyAttributesExplorer air={air} lang={lang}/><AttributeGuide air={air} profile={profile} lang={lang}/></>}
  {view==='plan'&&<div className="dashboard-grid"><div className="left-column">{planCard(true)}<div className="info-note"><ShieldCheck size={20}/><p>Your plan prioritizes exposure reduction during unhealthy air. Check current local advisories before outdoor activities.</p></div></div><div className="right-column"><ThreeDayPlanner outlook={air.outlook} cityName={city.name} lang={lang}/><ActivityChecks air={air} profile={profile} lang={lang}/></div></div>}
  {view==='indoor'&&<><div className="indoor-banner"><div className="banner-symbol"><House size={48} strokeWidth={1}/><Leaf size={22}/></div><div><span className="eyebrow">START WITH THE SIMPLE THINGS</span><h2>Cleaner indoor air doesn’t have to be complicated.</h2><p>Reduce sources first. Add filtration when you can. Ventilate when outdoor air improves.</p></div></div><div className="indoor-grid">{tips.map(t=><article className="card indoor-detail" key={t.id}><span className="round-icon"><t.icon size={25}/></span><span className="eyebrow">{t.tag}</span><h2>{t.title}</h2><p>{t.body}</p><div className="why-box"><Leaf size={18}/><div><strong>Why it helps</strong><p>{t.impact}</p></div></div></article>)}</div><FilterTrackerCard filterState={filterState} todayKey={today} onCheckToday={()=>{setFilterState({lastChecked:today,highSmogDays:0});setToast(lang==='hi'?'फ़िल्टर जांच आज के लिए दर्ज की गई।':'Filter check logged for today.');}} lang={lang}/><section className="card calculator cadr-card"><div><span className="eyebrow">SIZING A CLEAN-AIR ROOM</span><h2>Estimate HEPA purifier size (CADR)</h2><p>A cleaner sized for the room can turn the air over about 4.8 times per hour. Choose a true HEPA unit that does not intentionally produce ozone.</p><div className="cadr-inputs"><label>Length ({roomUnit})<input type="number" min="4" max="60" value={roomLength} onChange={e=>setRoomLength(Math.max(1,Number(e.target.value)||1))}/></label><label>Width ({roomUnit})<input type="number" min="4" max="60" value={roomWidth} onChange={e=>setRoomWidth(Math.max(1,Number(e.target.value)||1))}/></label><label>Ceiling ({roomUnit})<input type="number" min="2" max="20" step="0.5" value={ceilingHeight} onChange={e=>setCeilingHeight(Math.max(2,Number(e.target.value)||2))}/></label><label>Units<select value={roomUnit} onChange={e=>{const u=e.target.value as 'ft'|'m';setRoomUnit(u);if(u==='m'){setRoomLength(4);setRoomWidth(3);setCeilingHeight(2.8);}else{setRoomLength(12);setRoomWidth(10);setCeilingHeight(9);}}}><option value="ft">Feet</option><option value="m">Metres</option></select></label></div></div><div className="calculator-result"><ShieldCheck size={32}/><strong>{recommendedCadrM3h} <span>m³/h</span></strong><p>~{recommendedCadrCfm} CFM suggested minimum CADR</p><span className="secondary">Room area: {areaSqM.toFixed(1)} m² · ~4.8 air changes/hr</span></div></section><div className="info-note"><BookOpen size={20}/><p>Based on <a href={sources[1].url} target="_blank" rel="noreferrer">EPA guidance on air cleaners and indoor air</a>. Indoor conditions cannot be inferred from outdoor AQI alone.</p></div></>}
  {view==='impact'&&<><div className="impact-overview"><div className="card metric-card"><span className="round-icon"><CheckCheck/></span><strong>{completed.length}<small> / 3</small></strong><span>small steps completed today</span></div><div className="card metric-card"><span className="round-icon"><Leaf/></span><strong>{saved.toFixed(2)}<small> kg</small></strong><span>estimated CO₂ avoided today</span></div><div className="card metric-card"><span className="round-icon"><Users/></span><strong>{profile.members}</strong><span>people in your household</span></div></div><section className="card weekly-card"><div className="section-head"><div><div className="eyebrow">YOUR 7-DAY RHYTHM</div><h2>{streak>0?`${streak}-day active streak`:'Build a gentle weekly rhythm'}</h2></div><span className="count-pill">{week.totalActions} steps · {week.totalCo2.toFixed(2)} kg CO₂ (7d)</span></div><div className="week-strip">{week.series.map(d=><div key={d.day} className="week-day"><div className="week-bars" aria-label={`${d.label}: ${d.count} of 3 actions`}><span style={{height:`${Math.max(12,d.count/3*100)}%`}} className={d.count>0?'filled':''}/></div><strong>{d.count}/3</strong><small>{d.label}</small></div>)}</div></section><RippleSimulator distance={calcDistance} lang={lang}/><ComfortLogCard history={history} todayKey={today} currentAqi={air.aqi} onSetComfort={setComfortToday} lang={lang}/><section className="card calculator"><div><span className="eyebrow">EXPLORE THE DIFFERENCE</span><h2>What if you changed one trip?</h2><p>Compare replacing a single-occupancy car journey.<br/>These are illustrative assumptions, not measured savings.</p><label className="field-label" htmlFor="distance">Trip distance <strong>{calcDistance} km</strong></label><input id="distance" type="range" min="1" max="60" value={calcDistance} onChange={e=>setCalcDistance(Number(e.target.value))}/><label className="field-label" htmlFor="travel-mode">Try a different way</label><select id="travel-mode" value={calcMode} onChange={e=>setCalcMode(e.target.value)}><option value="transit">Public transport</option><option value="carpool">Carpool with one other person</option><option value="skip">Skip the trip / work from home</option></select></div><div className="calculator-result"><Sprout size={32}/><strong>{(calcDistance*(.17-(calcMode==='transit'?.05:calcMode==='carpool'?.085:0))).toFixed(2)} <span>kg CO₂</span></strong><p>potentially avoided per trip</p><div className="comparison-bar"><span style={{width:`${calcMode==='transit'?29:calcMode==='carpool'?50:0}%`}}/></div><span className="secondary">Alternative: {(calcDistance*(calcMode==='transit'?.05:calcMode==='carpool'?.085:0)).toFixed(2)} kg · Car: {(calcDistance*.17).toFixed(2)} kg</span></div></section><div className="info-note"><CircleHelp size={21}/><p>Illustrative factors: car 0.17 kg CO₂/km, transit 0.05 kg/passenger-km, two-person carpool 0.085 kg/passenger-km. Actual results depend on fuel, vehicle, route and occupancy. These estimates describe climate impact, not a measured reduction in local AQI. <button className="text-button" onClick={()=>setModal('method')}>How we calculate</button></p></div></>}
  {view==='community'&&<><section className="community-hero"><span className="eyebrow">SMALL CHANGES. SHARED INTENTIONS.</span><h2>A cleaner commute.<br/>A kinder neighborhood.</h2><p>Try one shared or skipped car trip this week.<br/>Invite a friend to make their own small change.</p><button className="primary-button" onClick={()=>{setJoined(!joined);setToast(joined?'Your pledge has been removed.':'Your personal pledge is saved on this device.');}}>{joined?<Check size={17}/>:<Plus size={17}/>} {joined?'I’m taking the challenge':'Take the clean-commute pledge'}</button><span className="pledge-note">Your personal pledge · saved only on this device</span><div className="community-art"><Bike size={140} strokeWidth={.8}/><Sprout size={75} strokeWidth={1}/></div></section><CommunityPosterCard city={city} aqi={air.aqi} categoryName={status.name} actions={actions} bestWindow={bestWindow} shareUrl={shareUrl} lang={lang} onDownloaded={()=>setToast(lang==='hi'?'समुदाय पोस्टर डाउनलोड हो गया।':'Community poster downloaded.')}/><div className="indoor-grid"><section className="card indoor-detail"><span className="round-icon"><Users/></span><h2>Start a conversation</h2><p>Ask your housing society or school about a no-idling pickup zone. Share practical, source-backed tips with neighbors.</p><button className="outline-button" onClick={async()=>{try{await navigator.clipboard.writeText(`A small step for cleaner air: let’s avoid vehicle idling near our homes and school gates. View ${city.name} air guidance: ${shareUrl}`);setToast('Invitation copied. Share it with your community.');}catch{setToast('Clipboard unavailable. Download your daily plan to share instead.');}}}>Copy a conversation starter</button></section><section className="card indoor-detail"><span className="round-icon"><Heart/></span><h2>Pass a little care along</h2><p>Share your daily plan with a family member. A simple reminder to avoid indoor smoke or combine errands can go a long way.</p><button className="outline-button" onClick={downloadPlan}><Download size={16}/>Download a plan to share</button></section></div></>}
  {view==='resources'&&<><div className="resource-grid">{sources.map((s,i)=><a key={s.title} href={s.url} target="_blank" rel="noreferrer" className="card resource-card"><span className="round-icon">{i===0?<Activity/>:i===1?<House/>:i===2?<Heart/>:<Wind/>}</span><span className="eyebrow">{s.org}</span><h2>{s.title}</h2><span className="text-button">Read the guidance <ChevronRight size={16}/></span></a>)}</div><section className="card resource-note"><h2>A little clarity about the numbers</h2><p>Breathe uses the <strong>US Air Quality Index</strong> as its primary scale, with an optional estimated India CPCB PM sub-index toggle. “Sample day” is an illustrative scenario. “Get latest” requests Open-Meteo / Copernicus CAMS air and weather estimates, plus optional OpenAQ nearby ground-monitor cross-checks when configured.</p><p>Carbon estimates, comfort diaries, saved places, and filter reminders stay in your browser. When you ask the assistant, the selected household context and recent messages are sent to this app’s server and, when connected, Google Gemini. Requests do not use server-side conversation storage; provider security retention policies may still apply.</p><button className="text-button" onClick={()=>setModal('method')}>View our method</button></section></>}
  <footer className="page-footer"><span><Wind size={15}/> A little better, every day.</span><span>Made for people. Mindful of the planet.<span className="footer-dot">·</span><button onClick={()=>navigate('resources')}>Sources & transparency</button></span></footer></main></div>
  {!chatOpen&&<button className="ai-fab" onClick={()=>setChatOpen(true)} aria-label="Open Breathe AI"><Sparkles size={19}/><span>{lang==='hi'?'Breathe AI से पूछें':'Ask Breathe AI'}</span>{messages.length>0&&<span className="ai-fab-count">{messages.length}</span>}</button>}
  {chatOpen&&<><div className="ai-drawer-backdrop" onClick={()=>setChatOpen(false)} aria-hidden="true"/><div className={`ai-drawer ${chatWide?'wide':''}`} role="dialog" aria-label="Breathe AI companion">{assistant}</div></>}
  {toast&&<div className="toast" role="status"><Check size={17}/>{toast}</div>}
  {modal==='location'&&<Dialog title="Find your place in India" close={()=>setModal(null)} wide><LocationPicker current={city} savedPlaces={savedPlaces} onChoose={chooseCity} onRemoveSaved={removeSavedPlace}/></Dialog>}
  {modal==='profile'&&<Dialog title="A day that feels like yours" close={()=>setModal(null)} wide><p className="muted">A few preferences help Breathe suggest realistic steps. Saved on this device.</p><form className="profile-form" onSubmit={e=>{e.preventDefault();setProfile(normalizeProfile(draft));setCalcDistance(draft.distance);setModal(null);setToast('Your plan now reflects your household.');}}><div className="form-grid"><label>Your name<input maxLength={30} value={draft.name} required onChange={e=>setDraft({...draft,name:e.target.value})}/></label><label>People in your household<input type="number" min="1" max="12" required value={draft.members} onChange={e=>setDraft({...draft,members:Number(e.target.value)})}/></label><label>Usual commute<select value={draft.commute} onChange={e=>setDraft({...draft,commute:e.target.value as Profile['commute']})}><option value="car">Personal car</option><option value="transit">Public transport</option><option value="home">Work from home</option></select></label><label>One-way trip distance (km)<input type="number" min="0" max="200" required value={draft.distance} onChange={e=>setDraft({...draft,distance:Number(e.target.value)})}/></label><label className="full-field">Budget for new habits<select value={draft.budget} onChange={e=>setDraft({...draft,budget:e.target.value as Profile['budget']})}><option value="free">Start with free or low-cost changes</option><option value="flexible">Open to useful equipment</option></select></label></div><div className="checkbox-fields">{[{key:'children',label:'Children in the household',text:'Prioritize gentler activities on polluted days.'},{key:'sensitive',label:'Someone is more sensitive to air pollution',text:'You don’t need to share any medical details.'},{key:'purifier',label:'We have a HEPA air cleaner',text:'Include a cleaner-air room in our daily routine.'}].map(f=><label key={f.key}><input type="checkbox" checked={draft[f.key as 'children'|'sensitive'|'purifier']} onChange={e=>setDraft({...draft,[f.key]:e.target.checked})}/><span><strong>{f.label}</strong><small>{f.text}</small></span></label>)}</div><button className="primary-button" type="submit"><Sparkles size={17}/>Make it personal</button></form></Dialog>}
  {modal==='alerts'&&<Dialog title="Your air-quality notice" close={()=>setModal(null)}><div className="notice-status"><Wind size={28}/><div><strong>{status.name}</strong><p>{city.name} · {air.aqi??'Unavailable'} US AQI</p></div></div><p>{status.advice}</p><div className="why-box"><CircleHelp size={19}/><p>{air.source==='sample'?'You are viewing a sample scenario, not a live alert. Use Get latest to request modeled current conditions.':air.source==='model'?'These are modeled conditions, not a local monitor reading. Follow current advice from your local authority.':'No air reading is available for this location. A missing reading does not mean clean air.'}</p></div><p className="muted">Breathe does not send background alerts. Check conditions again before going out.</p></Dialog>}
  {modal==='method'&&<Dialog title="Clear air. Clear assumptions." close={()=>setModal(null)} wide><div className="method-copy"><h3>US AQI and India NAQI</h3><p>Primary values use US AQI: good 0–50, moderate 51–100, unhealthy for sensitive groups 101–150, unhealthy 151–200, very unhealthy 201–300, hazardous above 300. The optional India NAQI toggle estimates a CPCB sub-index from current model PM2.5/PM10; official CPCB NAQI uses 24-hour station averages.</p><h3>Sample days, weather & ground sensors</h3><p>Sample data demonstrates the experience and must not guide real-world decisions. “Get latest” uses Open-Meteo’s Copernicus CAMS air estimates and Open-Meteo weather dispersion data. When `OPENAQ_API_KEY` is configured on the server, Breathe also checks OpenAQ v3 for the nearest physical sensor within 25 km.</p><h3>Carbon savings, with context</h3><p>For a completed car-to-transit action, avoided CO₂ = one-way distance × (0.17 − 0.05) kg/km. These are illustrative comparison factors, not a measured footprint. Actual emissions vary by vehicle, route and occupancy. No carbon saving is assigned to health-protection activities.</p><h3>Your data and your care</h3><p>Search cities, towns and villages through GeoNames and OpenStreetMap (Photon and Nominatim). Preferences, saved places, comfort diary entries, filter checks, pledges, and action history stay in your browser. Chat context is sent to the server and, if connected, Google Gemini. This tool offers general guidance, not medical diagnosis.</p><a href={sources[0].url} target="_blank" rel="noreferrer">Read the AirNow AQI guide</a><span> · </span><a href={sources[3].url} target="_blank" rel="noreferrer">Read about the air data</a></div></Dialog>}
  {detail&&<Dialog title={detail.title} close={()=>setDetail(null)}><span className="eyebrow">{detail.time} · {detail.label}</span><p>{detail.description}</p><div className="why-box"><Leaf size={21}/><div><strong>The direct impact</strong><p>{detail.impact}</p></div></div><button className="primary-button" onClick={()=>{toggleAction(detail.id);setDetail(null);}}><Check size={17}/>{completed.includes(detail.id)?'Mark as not done':'I did this today'}</button></Dialog>}
  {tip&&<Dialog title={tip.title} close={()=>setTip(null)}><span className="eyebrow">{tip.tag}</span><p>{tip.body}</p><div className="why-box"><Leaf size={21}/><div><strong>Why it helps</strong><p>{tip.impact}</p></div></div><a className="text-button" href={sources[1].url} target="_blank" rel="noreferrer">Explore EPA’s indoor-air guidance <ChevronRight size={16}/></a></Dialog>}
  </div>;
}
