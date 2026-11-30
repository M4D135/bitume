// Peau fermée du gant de conduite. Le repère est celui de la prise à droite :
// X vers le pilote, Y tangent à la jante vers le haut, Z vers le moyeu (mètres).
const rayon = .1525, epaisseur = .017;
const lignes = [[.032,.0096,296],[.011,.0101,311],[-.010,.0094,300],[-.029,.0083,275]];
const borne = (x,a,b) => Math.max(a,Math.min(b,x));
const longueur = d => Math.sqrt(d[0]**2+d[1]**2+d[2]**2);
const moins = (a,b) => a.map((v,k)=>v-b[k]);
const melange = (a,b,t) => a.map((v,k)=>v+(b[k]-v)*t);
const union = (a,b,k) => Math.min(a,b)-Math.max(k-Math.abs(a-b),0)**2/(4*k);
// Chaque doigt garde ses longueurs de phalanges entre la prise et le lâcher.
function doigts(ouverture) {
  const chemins = lignes.map(([ord,r,fin],i)=>{
    const psi=ord/rayon, autour=(angle,d)=>{
      const a=angle*Math.PI/180, exterieur=d*Math.sin(a);
      return [d*Math.cos(a),(rayon+exterieur)*Math.sin(psi),rayon-(rayon+exterieur)*Math.cos(psi)];
    };
    const points=[[.026,ord*.8-.004,-.030],autour(97,.0345),
      ...[.00,.21,.44,.65,.84,1].map((t,j)=>{
        const p=autour(133+(fin-133)*t,epaisseur+r*(1-.044*j));
        p[1]-=(i-.8)*.0017*t*t;
        return p;
      })];
    const repos=points.map(p=>p.slice());
    for(let j=2;j<points.length;j++){
      const d=moins(repos[j],repos[j-1]),l=longueur(d);
      const axe=melange(d.map(v=>v/l),[-.98,.085-i*.045,.15],ouverture*(.42+.083*(j-2)));
      const f=l/longueur(axe);points[j]=points[j-1].map((v,k)=>v+f*axe[k]);
    }
    return {points,rayons:[r*1.15,r*1.05,r,r*.98,r*.93,r*.87,r*.80,r*.70]};
  });
  const points=[[.057,.005,-.027],[.036,.022,-.018],[.023,.032,-.004],[.021,.041,.008],[.016,.047,.015]];
  for(let i=2;i<points.length;i++) {points[i][1]+=ouverture*(i-1)*.005;points[i][0]+=ouverture*(i-1)*.002;}
  chemins.push({points,rayons:[.017,.0155,.012,.0103,.0087]});
  return chemins.flatMap(({points,rayons})=>points.slice(1).map((b,i)=>{
    const a=points[i],d=moins(b,a);return {a,b,d,inv:1/(longueur(d)**2),r:rayons[i],dr:rayons[i+1]-rayons[i]};
  }));
}
function capsule(p,s) {
  const x=p[0]-s.a[0],y=p[1]-s.a[1],z=p[2]-s.a[2];
  const t=borne((x*s.d[0]+y*s.d[1]+z*s.d[2])*s.inv,0,1);
  return Math.sqrt((x-t*s.d[0])**2+(y-t*s.d[1])**2+(z-t*s.d[2])**2)-s.r-t*s.dr;
}
// Demi-largeur et épaisseur du métacarpe, du poignet et de la manchette.
// La courbe centrale fléchit progressivement vers le coude à partir des jointures.
const sections=[[-.013,.017,.006],[-.006,.032,.009],[.003,.040,.014],[.019,.043,.017],
  [.047,.040,.018],[.068,.032,.0185],[.084,.026,.019],[.092,.027,.021],
  [.099,.028,.022],[.109,.029,.023],[.119,.031,.025],[.124,.030,.024]];
function peauPaume(p) {
  const [x,y,z]=p,t=borne((x-.004)/.060,0,1),angle=-.64*t*t*(3-2*t);
  const c=Math.cos(angle),s=Math.sin(angle);
  const l=c*x+s*y,large=-s*x+c*y;
  let i=1;while(i<sections.length-1 && l>sections[i][0]) i++;
  const a=sections[i-1],b=sections[i],q=borne((l-a[0])/(b[0]-a[0]),0,1);
  const couture=.0011*Math.exp(-((l-.098)**2)/.000003);
  const w=a[1]+q*(b[1]-a[1])+couture,h=a[2]+q*(b[2]-a[2])+couture;
  const galbe=-.033+.006*borne(l/.09,0,1);
  const ex=Math.max(-.013-l,l-.124,0), dz=z-galbe;
  // Quatre tendons peu saillants, noyés dans une peau unique avec le pouce et les doigts.
  const tendons=.00125*Math.exp(-(((l-.028)/.030)**2))*(.5+.5*Math.cos((large+.001)*300));
  const articulation=.0028*Math.exp(-((l-.003)**2)/.00014)*(.50+.50*Math.cos((large-.011)*295));
  const pli=.0008*Math.exp(-((l-.066-large*.13)**2)/.000012);
  const e=2.4,ellipse=(Math.abs(large/w)**e+Math.abs(dz/(h+(dz<0?tendons+articulation-pli:0)))**e)**(1/e);
  const section=(ellipse-1)*Math.min(w,h),extremite=Math.max(-.013-l,l-.124);
  return Math.sqrt(Math.max(section,0)**2+ex*ex)+Math.min(Math.max(section,extremite),0);
}
function champ(p,os) {
  let d=peauPaume(p);
  for(const phalange of os) d=union(d,capsule(p,phalange),.0035);
  // L’intérieur des doigts épouse la section elliptique de cuir du modèle.
  const radial=Math.hypot(p[1],p[2]-rayon)-rayon;
  const jeu=(Math.hypot(p[0]/.0165,radial/.0175)-1)*.0165;
  return Math.max(d,-jeu-.0001);
}
// Surface Nets : une position partagée par cellule traversée. Les quadrilatères
// voisins partagent leurs arêtes, y compris dans les commissures des doigts.
export function cuireGant() {
  const os=doigts(0), pas=.0034, origine=[-.043,-.13,-.064], dimensions=[56,64,33], [nx,ny,nz]=dimensions;
  const pasAxes=[1,nx,nx*ny], total=nx*ny*nz, distance=new Float32Array(total), cell=new Int32Array(total).fill(-1);
  const p=[0,0,0],sommets=[],indices=[];
  for(let z=0;z<nz;z++) for(let y=0;y<ny;y++) for(let x=0;x<nx;x++) {
    p[0]=origine[0]+x*pas;p[1]=origine[1]+y*pas;p[2]=origine[2]+z*pas;
    distance[x+nx*(y+ny*z)]=champ(p,os);
  }
  // Sur une face à signes alternés, deux peaux se toucheraient uniquement par
  // une arête. Déplacer le coin le plus près du zéro résout ces selles sous le voxel.
  for(let passe=0;passe<8;passe++) {
    let corrige=0;
    for(let z=1;z<nz-1;z++) for(let y=1;y<ny-1;y++) for(let x=1;x<nx-1;x++) {
      const id=x+nx*(y+ny*z);
      for(let a=0;a<3;a++) {
        const b=pasAxes[(a+1)%3],c=pasAxes[(a+2)%3],q=[id,id+b,id+b+c,id+c];
        const s=distance[q[0]]<0;
        if((distance[q[1]]<0)===s || (distance[q[2]]<0)!==s || (distance[q[3]]<0)===s)continue;
        const k=q.reduce((best,v)=>Math.abs(distance[v])<Math.abs(distance[best])?v:best);
        distance[k]=distance[k]<0 ? .001 : -.001;corrige++;
      }
    }
    if(!corrige)break;
  }
  for(let z=0;z<nz-1;z++) for(let y=0;y<ny-1;y++) for(let x=0;x<nx-1;x++) {
    const id=x+nx*(y+ny*z),coins=[id,id+1,id+nx,id+nx+1,id+nx*ny,id+nx*ny+1,id+nx*ny+nx,id+nx*ny+nx+1];
    const signes=coins.map(i=>distance[i]<0);
    if(signes.every(v=>v===signes[0]))continue;
    let n=0;const v=[0,0,0];
    for(let k=0;k<8;k++) for(let a=0;a<3;a++){
      const autre=k^(1<<a);if(autre<k||signes[k]===signes[autre])continue;
      const t=distance[coins[k]]/(distance[coins[k]]-distance[coins[autre]]);
      for(let j=0;j<3;j++)v[j]+=j===a?t:(k>>j)&1;
      n++;
    }
    cell[id]=sommets.length;sommets.push(v.map((v,j)=>origine[j]+([x,y,z][j]+v/n)*pas));
    for(let a=0;a<3;a++) {
      if(signes[0]===signes[1<<a])continue;
      const b=pasAxes[(a+1)%3],c=pasAxes[(a+2)%3],q=[cell[id],cell[id-b],cell[id-b-c],cell[id-c]];
      if(q.some(i=>i<0))throw Error('La peau du gant dépasse le volume de cuisson');
      if(!signes[0])q.reverse();
      indices.push(q[0],q[1],q[2],q[0],q[2],q[3]);
    }
  }
  // Même topologie pour toutes les poses. Pondérations autour des phalanges et du
  // métacarpe, puis rotation de chaque point autour de l’axe de la phalange.
  const cibles=[doigts(.5),doigts(1)], deltas=cibles.map(()=>[]);
  for(const p of sommets) {
    const poidsPaume=1/(.003+Math.max(-.001,peauPaume(p)))**4;
    let total=poidsPaume;const delta=cibles.map(()=>[0,0,0]);
    for(let i=0;i<os.length;i++) {
      const s=os[i],surface=capsule(p,s);
      if(surface>.019)continue;
      const poids=1/(.003+Math.max(-.001,surface))**4;total+=poids;
      const d=moins(p,s.a);
      for(let j=0;j<cibles.length;j++) {
        const t=cibles[j][i],a=s.d.map(v=>v*Math.sqrt(s.inv)),b=t.d.map(v=>v*Math.sqrt(t.inv));
        const croix=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
        const axe=croix(a,b),u=croix(axe,d),v=croix(axe,u),f=1/(1+a.reduce((s,x,k)=>s+x*b[k],0));
        for(let k=0;k<3;k++)delta[j][k]+=poids*(t.a[k]-s.a[k]+u[k]+v[k]*f);
      }
    }
    for(let j=0;j<cibles.length;j++)for(const d of delta[j])deltas[j].push(Math.round(d/total*10000));
  }
  const b64=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64');
  return {p:b64(Int16Array.from(sommets.flat(),x=>Math.round(x*10000))),i:b64(Uint16Array.from(indices)),d:deltas.map(d=>b64(Int16Array.from(d)))};
}
