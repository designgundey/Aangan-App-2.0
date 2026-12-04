/*
 * The page inside the pin map's WebView (PinMap.tsx): a Leaflet map, loaded from unpkg, as the
 * website's onboarding PinMap (frontend/src/components/provider/onboard/wizard/PinMap.tsx): OSM
 * tiles, a pin to drag, a tap that moves the pin there, and a faint circle for a GPS fix's
 * accuracy. It talks to the app by postMessage:
 *   page → app  {type:'ready'} once drawn, {type:'move', lat, lng} after a drag or a tap,
 *               {type:'error'} when Leaflet or every tile fails to load (the app shows its static map)
 *   app → page  window.agSet(lat, lng, accuracy, fly) when the place is picked another way.
 */

export const LEAFLET_VERSION = '1.9.4';
/** Street level, as the website's ZOOM. */
export const PIN_ZOOM = 17;
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export type PinMapMessage = { type: 'ready' } | { type: 'error' } | { type: 'move'; lat: number; lng: number };

/** A message from the page, or null for anything else (never trusted beyond these shapes). */
export function readPinMapMessage(data: string): PinMapMessage | null {
  try {
    const m = JSON.parse(data) as Record<string, unknown>;
    if (m?.type === 'ready' || m?.type === 'error') return { type: m.type };
    if (m?.type === 'move' && Number.isFinite(m.lat) && Number.isFinite(m.lng)) {
      return { type: 'move', lat: Number(m.lat), lng: Number(m.lng) };
    }
  } catch {
    // not ours
  }
  return null;
}

/** The script the app runs in the page to move the pin (and the view, when `fly`). */
export function setPinScript(lat: number, lng: number, accuracy: number | undefined, fly: boolean): string {
  const acc = typeof accuracy === 'number' && accuracy > 0 ? Math.round(accuracy) : 0;
  return `window.agSet && window.agSet(${Number(lat)}, ${Number(lng)}, ${acc}, ${fly ? 'true' : 'false'}); true;`;
}

/**
 * The whole page. `colors` come from the app theme (useAg), so the pin and the page behind the
 * tiles follow light and dark mode; the tiles themselves are OSM's.
 */
export function pinMapHtml(opts: {
  lat: number;
  lng: number;
  accuracy?: number;
  /** The pin and the accuracy circle. */
  accent: string;
  /** The dot inside the pin. */
  onAccent: string;
  /** Behind the tiles while they load. */
  background: string;
  /** The pin's name for screen readers. */
  label: string;
}): string {
  const start = {
    lat: Number(opts.lat),
    lng: Number(opts.lng),
    acc: typeof opts.accuracy === 'number' && opts.accuracy > 0 ? Math.round(opts.accuracy) : 0,
  };
  // Everything from outside goes in as JSON, so nothing can close the script early.
  const j = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');
  const css = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.css`;
  const js = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.js`;
  return `<!DOCTYPE html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="${css}">
<style>html,body,#map{margin:0;padding:0;height:100%;width:100%}body{background:var(--bg)}.ag-pin{background:none;border:0}</style>
<script>
function agSend(m){if(window.ReactNativeWebView){window.ReactNativeWebView.postMessage(JSON.stringify(m));}}
function agFail(){agSend({type:'error'});}
document.documentElement.style.setProperty('--bg', ${j(opts.background)});
</script>
<script src="${js}" onerror="agFail()"></script>
</head><body><div id="map"></div>
<script>
(function(){
  if(!window.L){agFail();return;}
  var start=${j(start)}, accent=${j(opts.accent)}, onAccent=${j(opts.onAccent)};
  var map=L.map('map',{zoomControl:true}).setView([start.lat,start.lng],${PIN_ZOOM});
  var tiles=L.tileLayer(${j(TILE_URL)},{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
  var shown=0, failed=0;
  tiles.on('tileload',function(){shown++;});
  tiles.on('tileerror',function(){failed++; if(!shown && failed>=4){agFail();}});
  var svg='<svg xmlns="http://www.w3.org/2000/svg" width="32" height="42" viewBox="0 0 32 42"><path d="M16 1C7.7 1 1 7.6 1 15.8 1 27 16 41 16 41s15-14 15-25.2C31 7.6 24.3 1 16 1z" fill="'+accent+'" stroke="'+onAccent+'" stroke-width="2"/><circle cx="16" cy="15.5" r="5.5" fill="'+onAccent+'"/></svg>';
  var icon=L.divIcon({className:'ag-pin',html:svg,iconSize:[32,42],iconAnchor:[16,41]});
  var marker=L.marker([start.lat,start.lng],{draggable:true,icon:icon,title:${j(opts.label)},alt:${j(opts.label)}}).addTo(map);
  var circle=null;
  function ring(lat,lng,acc){
    if(circle){map.removeLayer(circle);circle=null;}
    if(acc>0){circle=L.circle([lat,lng],{radius:acc,color:accent,weight:1,fillOpacity:0.1}).addTo(map);}
  }
  ring(start.lat,start.lng,start.acc);
  function moved(ll){ring(0,0,0);agSend({type:'move',lat:ll.lat,lng:ll.lng});}
  marker.on('dragend',function(){moved(marker.getLatLng());});
  map.on('click',function(e){marker.setLatLng(e.latlng);moved(e.latlng);});
  window.agSet=function(lat,lng,acc,fly){
    marker.setLatLng([lat,lng]);
    ring(lat,lng,acc);
    if(fly){map.flyTo([lat,lng],Math.max(map.getZoom(),${PIN_ZOOM}),{duration:0.6});}
  };
  agSend({type:'ready'});
})();
</script>
</body></html>`;
}
