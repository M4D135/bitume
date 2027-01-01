import {resolve} from 'node:path'
import {writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
await import(pathToFileURL(process.argv[4]||resolve(process.argv[2],'src/soleil.js')))
const s=BITUME.soleil
const mesures=[]
for(const [i,theme] of [...Object.keys(s.LATITUDES),'autre'].entries())
for(const [j,saison] of [...Object.keys(s.DECLINAISONS),'autre'].entries())
for(let k=0;k<4;k++){
  const ref=k===0?undefined:[.41,.7,-.5],c=k===2?{id:'marseille'}:k===3?{id:'forets-du-pacifique',cap:[-1.785]}:{}
  const lieu=s.lieu(c,theme,ref),l=lieu.latitude,d=s.declinaison(l,saison),course=s.course(lieu,saison)
  mesures.push(l,lieu.nord,d,s.coucher(l,d),s.angleJour(l,d),s.angleSoir(l,d),...course.jour,...course.soir)
  const out=[]
  for(let n=-64;n<=64;n++){
    const u=n/50,a=s.ciel(l,d,u*98)
    if(course.trajet(out,u)!==out)throw Error('sortie remplacée')
    mesures.push(a.hauteur,a.azimut,...out,...course.reel(u))
  }
}
writeFileSync(process.argv[3],new Uint8Array(new Float64Array(mesures).buffer))
console.log('BITUME soleil,',mesures.length,'valeurs')
