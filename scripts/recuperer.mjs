// Récupère les BERA, garde le XML d'origine dans archive/ et prépare les fichiers de l'appli dans site/data/.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {lire} from './lire.mjs';
// 71 (Andorre) figure dans la documentation, mais l'API répond 404 : son bulletin n'y est pas publié.
export const MASSIFS=[...Array.from({length:23},(_,i)=>i+1),40,41,...Array.from({length:11},(_,i)=>i+64).filter(i=>i!==71)];
const jourParis=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Paris'}).format(t);
const heureParis=t=>+new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',hour:'2-digit',hourCycle:'h23'}).format(t);
// Bulletin du soir : daté d'aujourd'hui, rédigé après 14 h.
export const duSoir=(b,now)=>!!b&&jourParis(new Date(b.bulletin))===jourParis(now)&&heureParis(new Date(b.bulletin))>=14;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const json=(f,d)=>{try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch{return d}};
const ecrire=(f,s)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s)};
export async function recuperer({racine,cle,base='https://public-api.meteofrance.fr/public/DPBRA/v1',now=new Date(),attente=1300,tout=false}){
  if(!cle)throw Error('Clé absente : ajoute le secret METEOFRANCE_API_KEY.');
  const data=path.join(racine,'site/data'),fIndex=path.join(data,'index.json'),index=json(fIndex,{massifs:[]});
  const connus=new Map(index.massifs.map(m=>[m.id,m]));
  // Une fois les bulletins du soir obtenus, seul un passage « tout » cherche les corrections.
  const cibles=tout?MASSIFS:MASSIFS.filter(id=>!duSoir(connus.get(id),now));
  let changes=0,erreurs=[];
  // Contours officiels des massifs, pour la carte : une seule fois suffit.
  const fCarte=path.join(data,'massifs.geojson');
  if(!fs.existsSync(fCarte))try{const r=await fetch(`${base}/liste-massifs`,{headers:{apikey:cle,accept:'*/*'},signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('HTTP '+r.status);const g=await r.json();if(!g.features?.length)throw Error('format inattendu');ecrire(fCarte,JSON.stringify(g));changes++}catch(e){erreurs.push('contours : '+e.message)}
  for(const id of cibles){
    try{
      const r=await fetch(`${base}/massif/BRA?id-massif=${id}&format=xml`,{headers:{apikey:cle,accept:'*/*'},signal:AbortSignal.timeout(20000)});
      if(r.status===401||r.status===403){erreurs.push(`${id} : accès refusé (${r.status}), vérifie la clé et l’abonnement`);if(erreurs.length>=3&&!changes)break;continue}
      if(!r.ok)throw Error('HTTP '+r.status);
      const xml=await r.text(),b=lire(xml,id),ancien=json(path.join(data,`massif/${id}.json`),null);
      const v=x=>x.diffusion&&x.diffusion>x.bulletin?x.diffusion:x.bulletin;
      if(ancien&&(v(b)<v(ancien)||JSON.stringify(b)===JSON.stringify(ancien)))continue; // jamais de retour en arrière
      const tampon=v(b).replace(/[-:]/g,'').slice(0,13);
      ecrire(path.join(racine,`archive/${jourParis(new Date(b.bulletin))}/${id}-${tampon}.xml`),xml);
      ecrire(path.join(data,`massif/${id}.json`),JSON.stringify(b));
      const fh=path.join(data,`historique/${id}.json`),jour=b.validite?jourParis(new Date(b.validite)):jourParis(new Date(b.bulletin));
      const h=json(fh,[]).filter(x=>x.jour!==jour);
      h.push({jour,rmax:b.rmax,zones:b.zones,pentes:b.pentes,sat:b.sat,sol:b.sol,fraiche:b.fraiche});h.sort((a,z)=>a.jour<z.jour?-1:1);
      ecrire(fh,JSON.stringify(h));
      connus.set(id,{id,nom:b.nom,rmax:b.rmax,bulletin:b.bulletin,validite:b.validite,amendement:b.amendement});changes++;
    }catch(e){erreurs.push(`${id} : ${e.message}`)}
    await pause(attente);
  }
  if(changes)ecrire(fIndex,JSON.stringify({maj:now.toISOString(),massifs:[...connus.values()].sort((a,b)=>a.id-b.id)}));
  return{demandes:cibles.length,changes,erreurs,manquants:MASSIFS.filter(id=>!duSoir(connus.get(id),now)).length};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const r=await recuperer({racine:path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),cle:process.env.METEOFRANCE_API_KEY,tout:process.env.TOUT==='true'});
  console.log(`${r.demandes} demandes, ${r.changes} bulletins nouveaux ou corrigés, ${r.manquants} bulletins du soir encore attendus`);
  r.erreurs.forEach(e=>console.log('  !',e));
  if(process.env.GITHUB_OUTPUT)fs.appendFileSync(process.env.GITHUB_OUTPUT,`changes=${r.changes}\n`);
  if(r.demandes&&!r.changes&&r.erreurs.length>=Math.min(3,r.demandes))process.exitCode=1;
}
