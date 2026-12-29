// À lancer à la main si les contours changent : contours officiels (API /liste-massifs) -> tracés SVG légers.
import fs from 'node:fs';
const F=JSON.parse(fs.readFileSync(new URL('./massifs.geojson',import.meta.url),'utf8')).features,merc=l=>Math.log(Math.tan(Math.PI/4+l*Math.PI/360))*180/Math.PI;
const V={alpes:[['Grenoble',5.724,45.188],['Annecy',6.129,45.899],['Chamonix',6.869,45.924],['Briançon',6.643,44.899],['Gap',6.079,44.559],['Digne',6.236,44.092],['Nice',7.262,43.710]],pyrenees:[['Pau',-0.371,43.295],['Tarbes',0.078,43.233],['Saint-Gaudens',0.724,43.108],['Foix',1.606,42.965],['Prades',2.421,42.617]],corse:[['Corte',9.150,42.306],['Ajaccio',8.738,41.919],['Bastia',9.450,42.697]]};
const out={};for(const [k,larg] of [['alpes',400],['pyrenees',640],['corse',300]]){
  const L=F.filter(f=>{const m=f.properties.mountain;return k==='alpes'?m.startsWith('Alpes'):k==='corse'?m==='Corse':m==='Pyrénées'});
  const pts=[...L.flatMap(f=>f.geometry.coordinates.flat(2)),...V[k].map(v=>[v[1],v[2]])].map(([x,y])=>[x,merc(y)]);
  const x0=Math.min(...pts.map(p=>p[0])),x1=Math.max(...pts.map(p=>p[0])),y0=Math.min(...pts.map(p=>p[1])),y1=Math.max(...pts.map(p=>p[1])),g=14,e=(larg-2*g)/(x1-x0),q=v=>Math.round(v*2)/2,pr=([x,y])=>[q(g+(x-x0)*e),q(g+(y1-merc(y))*e)];
  const trace=an=>{const o=[];for(const c of an.map(pr)){const a=o.at(-1);if(a&&a[0]===c[0]&&a[1]===c[1])continue;const b=o.at(-2);if(b&&(a[0]-b[0])*(c[1]-a[1])===(a[1]-b[1])*(c[0]-a[0]))o.pop();o.push(c)}return o.length>3?'M'+o.map(p=>p.join(' ')).join('L')+'Z':''};
  out[k]={l:larg,h:Math.ceil((y1-y0)*e+2*g),m:L.map(f=>({id:f.properties.code,nom:f.properties.title,c:pr([f.properties.lon_center,f.properties.lat_center]),d:f.geometry.coordinates.flat().map(trace).join('')})),v:V[k].map(v=>[v[0],...pr([v[1],v[2]])])};
}
fs.writeFileSync(new URL('../site/carte.json',import.meta.url),JSON.stringify(out));
