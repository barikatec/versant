// Transforme le XML d'un BERA en JSON, sans jamais réécrire les textes de Météo-France.
import {XMLParser} from 'fast-xml-parser';
const px=new XMLParser({ignoreAttributes:false,attributeNamePrefix:'@',parseTagValue:false,parseAttributeValue:false,trimValues:true});
const liste=x=>x==null||x===''?[]:Array.isArray(x)?x:[x];
const txt=x=>x==null?'':typeof x==='string'?x:Array.isArray(x)?x.map(txt).filter(Boolean).join('\n'):x['#text']??'';
const nb=x=>x==null||x===''||isNaN(x)?null:Number(x);
const risque=x=>{const n=nb(x);return n>=1&&n<=5?n:null};
// Les dates du XML n'ont pas de fuseau : on les lit en heure de Paris.
export function paris(s){
  if(!s||!/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(s))return null;
  const u=Date.parse(s.slice(0,19)+(s.length<19?':00Z':'Z'));
  const ecart=t=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(t).map(x=>[x.type,x.value]));return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)-t};
  return new Date(u-ecart(u-ecart(u))).toISOString();
}
export function lire(xml,idAttendu){
  const b=px.parse(xml).BULLETINS_NEIGE_AVALANCHE;
  if(!b)throw Error('ce n’est pas un bulletin');
  if(Number(b['@ID'])!==Number(idAttendu))throw Error(`massif ${b['@ID']} reçu au lieu de ${idAttendu}`);
  const bulletin=paris(b['@DATEBULLETIN']);
  if(!bulletin||!b['@MASSIF'])throw Error('date ou nom de massif manquant');
  const c=b.CARTOUCHERISQUE||{},R=c.RISQUE||{},P=c.PENTE||{},E=b.ENNEIGEMENT||{},F=b.NEIGEFRAICHE||{},M=b.METEO||{},S=b.STABILITE?.SitAvalTyp||{};
  const zone=n=>{const loc=(R['@LOC'+n]||'').trim(),m=loc.match(/^([<>])\s*(\d+)/);
    return{r:risque(R['@RISQUE'+n]),evol:risque(R['@EVOLURISQUE'+n]),loc,sens:m?(m[1]==='<'?'bas':'haut'):null,alt:m?Number(m[2]):nb(R['@ALTITUDE'])}};
  const zones=[zone(1),zone(2)].filter(z=>z.r);
  const maxis=[risque(R['@RISQUEMAXI']),...zones.flatMap(z=>[z.r,z.evol])].filter(Boolean);
  const noms={N:'N',NE:'NE',E:'E',SE:'SE',S:'S',SW:'SO',W:'O',NW:'NO'};
  return{id:Number(idAttendu),nom:b['@MASSIF'],bulletin,validite:paris(b['@DATEVALIDITE'])||paris(b['@DATEECHEANCE']),diffusion:paris(b['@DATEDIFFUSION']),
    amendement:b['@AMENDEMENT']==='true',rmax:maxis.length?Math.max(...maxis):null,zones,comRisque:R['@COMMENTAIRE']||'',
    pentes:Object.keys(noms).filter(k=>P['@'+k]==='true').map(k=>noms[k]),comPentes:P['@COMMENTAIRE']||'',
    resume:txt(c.RESUME),accidentel:txt(c.ACCIDENTEL),naturel:txt(c.NATUREL),avis:txt(c.AVIS),vigilance:txt(c.VIGILANCE),
    j2:{r:risque(R['@RISQUEMAXIJ2']),date:R['@DATE_RISQUE_J2']?.slice(0,10)||null,texte:txt(c.RisqueJ2),com:txt(c.CommentaireRisqueJ2)},
    sat:[nb(S['@SAT1']),nb(S['@SAT2'])].filter(n=>n>=1&&n<=6),titre:txt(b.STABILITE?.TITRE),stabilite:txt(b.STABILITE?.TEXTESANSTITRE)||txt(b.STABILITE?.TEXTE),qualite:txt(b.QUALITE?.TEXTE),
    sol:{date:E['@DATE']?.slice(0,10)||null,nord:nb(E['@LimiteNord']),sud:nb(E['@LimiteSud']),niveaux:liste(E.NIVEAU).map(n=>({alt:nb(n['@ALTI']),n:nb(n['@N']),s:nb(n['@S'])}))},
    fraiche:{alt:nb(F['@ALTITUDESS']),jours:liste(F.NEIGE24H).map(n=>({date:n['@DATE']?.slice(0,10),min:nb(n['@SS24Min']),max:nb(n['@SS24Max'])}))},
    meteo:{a1:nb(M['@ALTITUDEVENT1']),a2:nb(M['@ALTITUDEVENT2']),texte:txt(M.COMMENTAIRE),echeances:liste(M.ECHEANCE).map(e=>({date:paris(e['@DATE']),dd1:e['@DD1']||'',ff1:nb(e['@FF1']),dd2:e['@DD2']||'',ff2:nb(e['@FF2']),iso:nb(e['@ISO0']),pn:nb(e['@PLUIENEIGE'])}))}};
}
