// Neige prévue par les modèles AROME et ARPEGE de Météo-France, fournis par Open-Meteo (CC BY 4.0).
import fs from 'node:fs';import path from 'node:path';
const ALT=[1500,2000,2500];
export async function previsions({racine,now=new Date(),chercher=fetch}){
  const f=path.join(racine,'site/data/previsions.json');
  try{if(now-Date.parse(JSON.parse(fs.readFileSync(f,'utf8')).maj)<9e6)return 0}catch{} // au plus toutes les 2 h 30
  const P=JSON.parse(fs.readFileSync(new URL('./massifs.geojson',import.meta.url),'utf8')).features.map(x=>x.properties),pts=P.flatMap(p=>ALT.map(a=>({id:p.code,a,lat:p.lat_center.toFixed(3),lon:p.lon_center.toFixed(3)})));
  const l=k=>pts.map(p=>p[k]).join(',');
  const r=await chercher(`https://api.open-meteo.com/v1/forecast?latitude=${l('lat')}&longitude=${l('lon')}&elevation=${l('a')}&daily=snowfall_sum&models=meteofrance_seamless&timezone=Europe%2FParis&forecast_days=5`,{signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw Error('HTTP '+r.status);
  const d=await r.json();if(!Array.isArray(d)||d.length!==pts.length)throw Error('réponse inattendue');
  // On ne garde que les jours couverts partout.
  const n=Math.min(...d.map(x=>{const i=x.daily.snowfall_sum.findIndex(v=>v==null);return i<0?x.daily.time.length:i}));if(!n)throw Error('aucun jour complet');
  const m={};d.forEach((x,i)=>{const p=pts[i];if(x.elevation!==p.a)throw Error('altitude inattendue');(m[p.id]??={})[p.a]=x.daily.snowfall_sum.slice(0,n)});
  fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,JSON.stringify({maj:now.toISOString(),jours:d[0].daily.time.slice(0,n),m}));return 1;
}
