// Neige prévue par les modèles AROME et ARPEGE de Météo-France, fournis par Open-Meteo (CC BY 4.0).
import fs from 'node:fs';import path from 'node:path';
const ALT=[1500,2000,2500],NB=5,LOT=105;
// Cinq points répartis dans le massif : un seul point représente mal un relief aussi varié.
export function points(f){
  const polys=f.geometry.coordinates,dans=(x,y)=>polys.some(p=>{let o=false;for(const an of p)for(let i=0,j=an.length-1;i<an.length;j=i++){const[a,b]=an[i],[c,d]=an[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)o=!o}return o});
  const X=polys.flat(2).map(p=>p[0]),Y=polys.flat(2).map(p=>p[1]),k=Math.cos(Y[0]*Math.PI/180),g=[];
  for(let y=Math.min(...Y);y<Math.max(...Y);y+=.02)for(let x=Math.min(...X);x<Math.max(...X);x+=.02)if(dans(x,y))g.push([x,y]);
  const d=(a,b)=>((a[0]-b[0])*k)**2+(a[1]-b[1])**2;let c=Array.from({length:NB},(_,i)=>g[Math.floor((i+.5)*g.length/NB)]);
  for(let t=0;t<30;t++){const s=c.map(()=>[0,0,0]);for(const p of g){let b=0;c.forEach((q,i)=>{if(d(p,q)<d(p,c[b]))b=i});s[b][0]+=p[0];s[b][1]+=p[1];s[b][2]++}c=s.map((v,i)=>v[2]?[v[0]/v[2],v[1]/v[2]]:c[i])}
  return c;
}
export async function previsions({racine,now=new Date(),chercher=fetch}){
  const f=path.join(racine,'site/data/previsions.json');
  try{if(now-Date.parse(JSON.parse(fs.readFileSync(f,'utf8')).maj)<9e6)return 0}catch{} // au plus toutes les 2 h 30
  const F=JSON.parse(fs.readFileSync(new URL('./massifs.geojson',import.meta.url),'utf8')).features;
  const pts=F.flatMap(x=>points(x).flatMap(([lon,lat])=>ALT.map(a=>({id:x.properties.code,a,lat:lat.toFixed(3),lon:lon.toFixed(3)})))),d=[];
  for(let i=0;i<pts.length;i+=LOT){
    const lot=pts.slice(i,i+LOT),l=k=>lot.map(p=>p[k]).join(',');
    const r=await chercher(`https://api.open-meteo.com/v1/forecast?latitude=${l('lat')}&longitude=${l('lon')}&elevation=${l('a')}&daily=snowfall_sum&models=meteofrance_seamless&timezone=Europe%2FParis&forecast_days=5`,{signal:AbortSignal.timeout(30000)});
    if(!r.ok)throw Error('HTTP '+r.status);
    const x=await r.json();if(!Array.isArray(x)||x.length!==lot.length)throw Error('réponse inattendue');
    d.push(...x);
  }
  // On ne garde que les jours couverts partout, puis on fait la moyenne des points de chaque massif.
  const n=Math.min(...d.map(x=>{const i=x.daily.snowfall_sum.findIndex(v=>v==null);return i<0?x.daily.time.length:i}));if(!n)throw Error('aucun jour complet');
  const m={};d.forEach((x,i)=>{const p=pts[i];if(x.elevation!==p.a)throw Error('altitude inattendue');const t=(m[p.id]??={})[p.a]??=Array(n).fill(0);for(let j=0;j<n;j++)t[j]+=x.daily.snowfall_sum[j]/NB});
  for(const t of Object.values(m))for(const a of ALT)t[a]=t[a].map(v=>Math.round(v*100)/100);
  fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,JSON.stringify({maj:now.toISOString(),jours:d[0].daily.time.slice(0,n),m}));return 1;
}
