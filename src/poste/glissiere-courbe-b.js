(function(B){'use strict';B.poste=B.poste||{};
  const NOM='glissiere-courbe-b', R=25, L=4, TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const mul=(a,k)=>a.map(v=>v*k);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 382;let h=2166136261;
    for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Arc de 4 m mesure sur l'axe des lisses. Cote route : -z ; marche : +x.
  const arc=(s,y,z)=>{const a=s/R;return [(R-z)*Math.sin(a),y,R-(R-z)*Math.cos(a)];};
  const local=(s,x,y,z)=>{const a=s/R,p=arc(s,y,z);return [p[0]+x*Math.cos(a),y,p[2]+x*Math.sin(a)];};
  // Faces orientees explicitement. Lissage angulaire, sans arrondir les plis
  // francs, les chants de tole ni les jonctions de composants independants.
  function mesh(piece,p,f){
    const n=f.map(t=>unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]))));
    const voisins=p.map(()=>[]);
    f.forEach((t,i)=>t.forEach((v,j)=>{const a=sub(p[t[(j+1)%3]],p[v]),b=sub(p[t[(j+2)%3]],p[v]);voisins[v].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);}));
    f.forEach((t,i)=>{const ns=t.map(v=>unit(voisins[v].reduce((a,[j,w])=>dot(n[i],n[j])>.57?add(a,mul(n[j],w)):a,[0,0,0])));piece.tri.push([...t.map(v=>p[v]),...ns]);});
  }
  function quad(f,a,b,c,d){f.push([a,b,c],[a,c,d]);}
  function box(piece,s,x,y,z,dx,dy,dz,lean=0){
    const p=[];for(const h of [-1,1])for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]])p.push(local(s,x+a*dx/2+lean*(h+1)/2,y+h*dy/2,z+b*dz/2));
    // Anneau bas (x,z) positif : normale -y.
    const f=[];quad(f,0,1,2,3);quad(f,4,7,6,5);
    for(let i=0;i<4;i++){const j=(i+1)%4;quad(f,i,i+4,j+4,j);}mesh(piece,p,f);
  }
  // Section W emboutie : deux cretes rondes, gorge centrale, levres repliees.
  // Les deux peaux de 3,5 mm et les quatre chants sont de vrais volumes.
  const PROF=[[-.155,.017],[-.145,.002],[-.126,-.030],[-.102,-.048],[-.078,-.044],[-.044,-.004],[0,.034],[.039,.002],[.075,-.043],[.099,-.049],[.124,-.031],[.144,.003],[.155,.017]];
  const RED=[0,2,3,6,9,10,12];
  // Deformation commune aux deux toles d'une lisse : les recouvrements
  // restent jointifs, sans peaux qui se croisent. Aux extremites, profil fixe.
  function deformation(r){
    const p=r()*TAU,q=r()*TAU,b=(r()-.5)*2.6,a=.004+.005*r(),w=.16+.18*r();
    return (s,v)=>{const e=Math.max(0,1-(s/2)**2);
      return [e*(.003*Math.sin(2.1*s+q)+.0018*Math.sin(3.7*s+p+11*v)),e*(.0025*Math.sin(2.4*s+p)+.0018*Math.sin(5.3*s+q)+a*Math.exp(-(((s-b)/w)**2))+.0015*Math.sin(18*v+p))];};
  }
  const lap=(s,b)=>-.0042*Math.max(0,Math.min(1,(s-(b-.52))/.24));
  function lisse(piece,a,b,h,amont,loin,deform,jonction){
    const prof=loin?RED.map(i=>PROF[i]):PROF, m=prof.length,k=2*m,n=loin?2:10,p=[],f=[];
    const debut=jonction-.10,fin=jonction+.16, avant=loin?1:8, commun=loin?1:2;
    const repart=(a,b,n)=>Array.from({length:n},(_,i)=>a+(b-a)*i/n);
    const stations=amont?[...repart(a,debut,avant),...repart(debut,fin,commun),fin]:[...repart(debut,fin,commun),...repart(fin,b,avant),b];
    for(const s of stations){
      const pos=([v,w],ep)=>{const [dy,dz]=deform(s,v);return arc(s,h+v+dy,w+dz+(amont?lap(s,b):0)+ep);};
      p.push(...prof.map(v=>pos(v,0)),...prof.map(v=>pos(v,.0035)).reverse());
    }
    for(let i=0;i<n;i++)for(let j=0;j<k;j++){const a=i*k+j,b=i*k+(j+1)%k;quad(f,a,b,b+k,a+k);}
    for(let j=0;j<m-1;j++){
      const a=j,b=j+1,c=k-2-j,d=k-1-j,t=n*k;
      quad(f,a,d,c,b);quad(f,t+a,t+b,t+c,t+d);
    }
    mesh(piece,p,f);
  }
  // Rondelle et tete de boulon hexagonale, axees sur la normale locale.
  function boulon(piece,s,h,z,phase,arriere=false){
    const p=[],f=[],n=6;
    for(const [d,r] of [[.005,.014],[-.003,.014],[-.003,.010],[-.012,.010]])for(let i=0;i<n;i++){
      const a=phase+i*TAU/n;p.push(local(s,Math.cos(a)*r,h+Math.sin(a)*r,z+(arriere?-d:d)));
    }
    for(let k=0;k<3;k++)for(let i=0;i<n;i++){const j=(i+1)%n,a=k*n+i,b=k*n+j;quad(f,a,a+n,b+n,b);}
    for(let i=1;i<n-1;i++){f.push([0,i,i+1],[18,18+i+1,18+i]);}
    if(arriere)f.forEach(t=>{[t[1],t[2]]=[t[2],t[1]];});
    mesh(piece,p,f);
  }
  // H d'une seule piece, capots concaves triangules sans faces internes.
  function poteau(piece,s,haut,incl){
    const w=.057,d=.065,t=.014,u=.005;
    const profil=[[-w,-d],[w,-d],[w,-d+t],[u,-d+t],[u,d-t],[w,d-t],[w,d],[-w,d],[-w,d-t],[-u,d-t],[-u,-d+t],[-w,-d+t]];
    const p=[];for(const h of [0,1])for(const [x,z] of profil)p.push(local(s,x+h*incl,h*haut,.190+z));
    const f=[[0,1,3],[1,2,3],[0,3,10],[0,10,11],[10,3,4],[10,4,9],[6,7,9],[7,8,9],[6,9,4],[6,4,5]];
    f.push(...f.map(t=>t.slice().reverse().map(v=>v+12)));
    for(let i=0;i<12;i++){const j=(i+1)%12;quad(f,i,i+12,j+12,j);}mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[.45,.95],pas:L,souplesse:0,rayon:2.06,raccord:L},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const centres=[.49,.84], jonctions=[],formes=[];
    centres.forEach((h,i)=>{
      const j=.12+(r()-.5)*.10, teinte=1+(r()-.5)*.09;jonctions.push(j);const d=deformation(r);formes.push(d);
      lisse(piece('lisse-'+i+'-amont',1.125,[.34*teinte,.29*teinte,.25*teinte]),-2,j+.16,h,true,loin,d,j);
      lisse(piece('lisse-'+i+'-aval',1.125,[.331*teinte,.284*teinte,.247*teinte]),j-.10,2,h,false,loin,d,j);
    });
    const poteaux=piece('poteaux-h',1.125,[.265,.239,.216]);
    const supports=piece('entretoises',1.125,[.285,.252,.225]);
    const fix=piece('fixations',1.125,[.40,.35,.30]);
    for(const s of [-1,1]){
      const haut=1.015+.025*r(),incl=(r()-.5)*.016;
      // H : deux semelles et une ame. Recouvrement millimetrique aux attaches.
      if(loin){
        box(poteaux,s,0,haut/2,.132,.115,haut,.014,incl);
        box(poteaux,s,0,haut/2,.248,.112,haut,.014,incl);
        box(poteaux,s,.002,haut/2,.190,.010,haut-.002,.109,incl);
      }else poteau(poteaux,s,haut,incl);
      for(const [i,h] of centres.entries()){
        box(supports,s,0,h,.084,.079,.119,.118,incl*.6);
        const [dy,dz]=formes[i](s,0),z=.034+dz;
        if(!loin)boulon(fix,s,h+dy,z,r()*TAU);
      }
    }
    // Les lisses amont recouvrent l'aval cote circulation ; la fixation
    // reprend les deux epaisseurs. Decalages modestes, jamais de motif plaque.
    centres.forEach((h,i)=>{
      for(const ds of [-.045,.075])for(const dy of [-.102,.099]){
        const s=jonctions[i]+ds+(r()-.5)*.010;
        const [ey,ez]=formes[i](s,dy);
        const z=(dy<0?-.048:-.049)+ez;
        if(loin){
          if(ds<0)box(fix,s,0,h+dy+ey,z+lap(s,jonctions[i]+.16)-.004,.024,.024,.016);
        }else{
          boulon(fix,s,h+dy+ey,z+lap(s,jonctions[i]+.16),r()*TAU);
          boulon(fix,s,h+dy+ey,z+.0035,r()*TAU,true);
        }
      }
    });
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
