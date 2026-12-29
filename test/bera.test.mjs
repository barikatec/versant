import test from 'node:test';import a from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import http from 'node:http';
import {lire,paris} from '../scripts/lire.mjs';import {previsions} from '../scripts/previsions.mjs';import {recuperer,MASSIFS} from '../scripts/recuperer.mjs';
const xml=fs.readFileSync(new URL('./exemple.xml',import.meta.url),'utf8');
test('lecture du bulletin',()=>{const b=lire(xml,73);a.equal(b.rmax,3);a.deepEqual(b.zones.map(z=>[z.sens,z.alt,z.r]),[['bas',2000,2],['haut',2000,3]]);a.deepEqual(b.pentes,['N','NE','E','O','NO']);a.equal(b.validite,'2024-12-11T17:00:00.000Z');a.ok(b.accidentel.includes('trés localisées'));a.equal(b.meteo.echeances.length,4);a.throws(()=>lire(xml,7))});
test('heure de Paris été/hiver',()=>{a.equal(paris('2026-05-02T16:00:00'),'2026-05-02T14:00:00.000Z');a.equal(paris('2026-12-28T16:00:00'),'2026-12-28T15:00:00.000Z')});
test('parution en retard, correction, pas de retour en arrière',async()=>{
  a.equal(MASSIFS.length,35);
  let jour=9,mn='12',retard=new Set(),risque='3',panne=false;
  const s=http.createServer((q,r)=>{const id=new URL(q.url,'http://x').searchParams.get('id-massif');if(panne){r.statusCode=500;return r.end()}
    const j=retard.has(+id)?jour-1:jour,d=n=>`2024-12-${String(n).padStart(2,'0')}`;
    r.end(xml.replace('ID="73"',`ID="${id}"`).replace(/2024-12-11T18/g,'@V').replace('2024-12-10T16:12',`${d(j)}T16:${mn}`).replace('2024-12-10T16:00',`${d(j)}T16:00`).replace(/@V/g,`${d(j+1)}T18`).replace('RISQUEMAXI="3"',`RISQUEMAXI="${risque}"`))}).listen(0);
  await new Promise(r=>s.on('listening',r));
  const racine=fs.mkdtempSync(path.join(os.tmpdir(),'bera-')),o={racine,cle:'x',base:`http://localhost:${s.address().port}`,attente:0};
  const go=(h,p={})=>recuperer({...o,now:new Date(h),...p});
  let r=await go('2024-12-09T16:00Z');a.equal(r.changes,35);
  jour=10;retard=new Set([3,10]);r=await go('2024-12-10T15:20Z');a.equal(r.changes,33);a.equal(r.manquants,2);
  r=await go('2024-12-10T15:40Z');a.equal(r.demandes,2);a.equal(r.changes,0);
  retard.clear();r=await go('2024-12-10T16:30Z');a.equal(r.changes,2);a.equal(r.manquants,0);
  r=await go('2024-12-10T16:40Z');a.equal(r.demandes,0);
  risque='4';mn='50';r=await go('2024-12-10T20:23Z',{tout:true});a.equal(r.changes,35);
  jour=9;r=await go('2024-12-10T21:00Z',{tout:true});a.equal(r.changes,0);
  panne=true;r=await go('2024-12-11T16:00Z');a.equal(r.erreurs.length,35);
  const h=JSON.parse(fs.readFileSync(path.join(racine,'site/data/historique/3.json')));a.equal(h.length,2);a.equal(h[1].rmax,4);
  s.close();
});

test('prévisions de neige : rangement par massif et altitude, pas de relance trop tôt',async()=>{
  let n=0;const racine=fs.mkdtempSync(path.join(os.tmpdir(),'prev-')),now=new Date('2026-12-29T09:00Z');
  const chercher=async u=>{n++;const q=new URL(u).searchParams,al=q.get('elevation').split(',');a.equal(al.length,105);return{ok:true,json:async()=>al.map(x=>({elevation:+x,daily:{time:['2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02'],snowfall_sum:[0,.4,+x/100,3,null]}}))}};
  a.equal(await previsions({racine,now,chercher}),1);a.equal(await previsions({racine,now:new Date(+now+36e5),chercher}),0);a.equal(n,1);
  const p=JSON.parse(fs.readFileSync(path.join(racine,'site/data/previsions.json')));a.equal(p.jours.length,4);a.deepEqual(p.m[3][2500],[0,.4,25,3]);a.equal(Object.keys(p.m).length,35);
  await a.rejects(previsions({racine,now:new Date(+now+9e7),chercher:async()=>({ok:true,json:async()=>[]})}));
});
