(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='souche-moussue-d', T=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 560;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const palette={
    ecorce:[26,[.050,.036,.026]], crete:[26,[.063,.045,.031]], crevasse:[26,[.033,.023,.016]],
    liber:[26,[.090,.061,.037]], aubier:[26,[.202,.144,.086]], coeur:[26,[.183,.123,.070]],
    cerne:[26,[.153,.103,.059]], fente:[26,[.034,.022,.014]],
    mousse0:[27,[.025,.041,.013]], mousse1:[27,[.043,.061,.019]], mousse2:[27,[.064,.079,.025]]
  };
  // Normales par angle de coin, lissage local à une surface, sans contaminer les plis.
  // Les indices suivent la surface paramétrique ; les petits volumes sont convexes.
  function emit(p,faces,piece,convexe=false){
    const centre=convexe?mul(p.reduce(add,[0,0,0]),1/p.length):null;
    const sums=p.map(()=>[0,0,0]);
    const data=faces.map(([i,j,k,nom])=>{
      let v=cross(sub(p[j],p[i]),sub(p[k],p[i]));
      if(centre&&dot(v,sub(p[i],centre))<0){[j,k]=[k,j];v=mul(v,-1);}
      const n=unit(v), ids=[i,j,k];
      for(let q=0;q<3;q++){
        const a=sub(p[ids[(q+1)%3]],p[ids[q]]),b=sub(p[ids[(q+2)%3]],p[ids[q]]);
        sums[ids[q]]=add(sums[ids[q]],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
      return {ids,n,nom};
    });
    const normals=sums.map(a=>Math.hypot(...a)>1e-14?unit(a):[0,1,0]);
    for(const {ids,n,nom} of data){
      // Aux fissures aiguës, garder le lissage dans l'hémisphère de la face.
      const ns=ids.map(i=>{const d=dot(normals[i],n);return d>.18?normals[i]:unit(add(normals[i],mul(n,.35-d)));});
      piece(nom).tri.push([...ids.map(i=>p[i]),...ns]);
    }
  }
  const radial=a=>[Math.cos(a),0,Math.sin(a)];
  const tangent=a=>[-Math.sin(a),0,Math.cos(a)];
  function coussin(piece,nom,c,u,v,n,rx,rz,h,r,cotes){
    const p=[add(c,mul(n,-h*.35)),add(c,mul(n,h))],f=[];
    for(let i=0;i<cotes;i++){
      const a=T*i/cotes,k=.72+.28*r();
      p.push(add(c,add(mul(u,Math.cos(a)*rx*k),add(mul(v,Math.sin(a)*rz*k),mul(n,h*(.05+.22*r()))))));
    }
    for(let i=0;i<cotes;i++){const j=2+i,k=2+(i+1)%cotes;f.push([0,j,k,nom],[1,k,j,nom]);}
    const bas=Math.min(...p.map(v=>v[1]));
    if(bas<0)for(const v of p)v[1]-=bas;
    emit(p,f,piece,true);
  }
  B.poste[NOM]={
    placement:{recul:[2,8],pas:18,souplesse:0,rayon:.59,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const r=rng(s), detail=rng(s^0x9e3779b9), mousse=rng(s^0x85ebca6b);
      const pieces=[], registre=Object.create(null);
      const teinte={printemps:1.13,ete:.94,automne:1,hiver:.78}[saison];
      const piece=nom=>{
        if(!registre[nom]){const [mat,col]=palette[nom], couleur=nom.startsWith('mousse')?col.map((v,i)=>v*(i===1?teinte:1+(teinte-1)*.4)):col.slice();
          registre[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(registre[nom]);}
        return registre[nom];
      };
      const n=loin?16:40, phase=r()*T, base=.25+.025*r(), oval=.86+.09*r(), incl=.018*(r()-.5);
      const racines=Array.from({length:5},(_,i)=>[phase+i*T/5+.5*(r()-.5),.115+.085*r(),.17+.09*r()]);
      const cracks=loin?[0,6,11]:[0,14,27], forces=[.062,.039,.025], seuils=[.11,.32,.50];
      const jitter=Array.from({length:n},()=>r()-.5), angles=[];
      for(let j=0;j<n;j++){
        let a=j*T/n;
        for(const k of cracks){if((j-k+n)%n===1)a=k*T/n+(loin?.057:.034);if((k-j+n)%n===1)a=k*T/n-(loin?.062:.037)+(j>k?T:0);}
        angles.push(phase+a);
      }
      const distance=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
      function lobe(a){return racines.reduce((v,[b,h,w])=>v+h*Math.exp(-.5*(distance(a,b)/w)**2),0);}
      function rayon(a,t,j){
        const pied=lobe(a)*(1-t)**3;
        const relief=(.014*Math.sin(5*a+phase)+.008*Math.sin(11*a-phase)+.010*jitter[j]+(loin?0:.009*(j%2?1:-1)))*(.65+.35*t);
        return base*(1.17-.17*t)+pied+relief+.009*Math.sin(3*a+5*t);
      }
      function position(a,rr,y,t){return [rr*Math.cos(a)+incl*t,y,rr*oval*Math.sin(a)-.019*t];}
      function fissure(j,f){const k=cracks.indexOf(j);return k<0?0:forces[k]*clamp((f-seuils[k])/.28,0,1);}
      const bord=angles.map((a,j)=>{
        const y=.583+.012*Math.sin(2*a+phase)+.008*Math.sin(5*a)-fissure(j,1);
        return position(a,rayon(a,1,j),y,1);
      });
      // Le cœur décentré, les cernes ondulés et trois fentes radiales sont de vrais reliefs.
      const fractions=loin?[.25,.51,.76,1]:[.12,.25,.268,.40,.418,.56,.58,.75,.768,.955,1];
      const haut=[[incl-.025,.584,-.029]], facesH=[];
      for(let k=0;k<fractions.length;k++)for(let j=0;j<n;j++){
        const f=fractions[k],a=angles[j];
        if(f===1){haut.push(bord[j]);continue;}
        const v=f+.013*Math.sin(3*a+2*f)*Math.sin(Math.PI*f);
        const p=mix(haut[0],bord[j],v);
        p[1]=.584+(.583+.012*Math.sin(2*a+phase)+.008*Math.sin(5*a)-.584)*v
          -fissure(j,f)+(!loin&&[2,4,6,8].includes(k)?-.0038:.0018)*Math.min(1,f*4)+.0015*Math.sin(9*a+5*f)*f;
        const tort=.006*Math.sin(5*f+2*a)*Math.sin(Math.PI*f);
        p[0]+=tort*Math.sin(a);p[2]-=tort*Math.cos(a);
        haut.push(p);
      }
      function bois(k,j){
        const i=(j+1)%n, f=fractions[k];
        if((cracks.includes(j)||cracks.includes(i))&&f>.45)return 'fente';
        if(!loin&&[2,4,6,8].includes(k))return 'cerne';
        if(!loin&&f===1)return j%5===0?'liber':'ecorce';
        return f>.70?'aubier':'coeur';
      }
      for(let j=0;j<n;j++)facesH.push([0,1+(j+1)%n,1+j,bois(0,j)]);
      for(let k=1;k<fractions.length;k++)for(let j=0;j<n;j++){
        const i=(j+1)%n,a=1+(k-1)*n+j,b=1+(k-1)*n+i,c=a+n,d=b+n,nom=bois(k,j);
        facesH.push([a,b,c,nom],[b,d,c,nom]);
      }
      emit(haut,facesH,piece);
      // Contreforts racinaires intégrés au fût ; écorce sillonnée et bord de coupe irrégulier.
      const niveaux=loin?[0,.25,.72,1]:[0,.10,.25,.48,.75,1], cote=[], facesC=[];
      for(const t of niveaux)for(let j=0;j<n;j++){
        const a=angles[j], da=(loin?0:.029)*Math.sin(7*a+8*t)*Math.sin(Math.PI*t);
        const dr=(loin?0:.009)*Math.sin(13*a+11*t)*Math.sin(Math.PI*t);
        const y=bord[j][1]*t+(loin?0:.016)*Math.sin(9*a+6*t)*Math.sin(Math.PI*t);
        cote.push(t===1?bord[j]:position(a+da,rayon(a,t,j)+dr,y,t));
      }
      for(let k=0;k<niveaux.length-1;k++)for(let j=0;j<n;j++){
        const a=k*n+j,b=k*n+(j+1)%n,c=a+n,d=b+n;
        const nom=(!loin&&j%7===2&&k!==1)||cracks.includes(j)&&k===niveaux.length-2?'crevasse':(j%5===0&&k!==2)||(j+2*k)%13===0?'crete':'ecorce';
        facesC.push([a,c,b,nom],[b,c,d,nom]);
      }
      emit(cote,facesC,piece);
      const bas=[[0,0,0],...cote.slice(0,n)],facesB=[];
      for(let j=0;j<n;j++)facesB.push([0,j+1,(j+1)%n+1,'crevasse']);
      emit(bas,facesB,piece);
      // Échantillonnage de la vraie peau facettée, pour ancrer les écailles et la mousse.
      function peau(a,t){
        let x=(a-phase+T)%T,j=0;
        while(j<n-1&&angles[j+1]-phase<x)j++;
        const i=(j+1)%n, deb=angles[j]-phase, fin=i===0?T:angles[i]-phase;
        const w=clamp((x-deb)/(fin-deb),0,1);
        let k=0;while(k<niveaux.length-2&&niveaux[k+1]<t)k++;
        const v=(t-niveaux[k])/(niveaux[k+1]-niveaux[k]);
        const a0=cote[k*n+j],b0=cote[k*n+i],c0=cote[(k+1)*n+j],d0=cote[(k+1)*n+i];
        return w+v<=1?add(a0,add(mul(sub(b0,a0),w),mul(sub(c0,a0),v))):add(d0,add(mul(sub(c0,d0),1-w),mul(sub(b0,d0),1-v)));
      }
      // Écorce qui se soulève, plaques étroites de bois mort avec tranche de liber.
      const nb=loin?2:14;
      for(let i=0;i<nb;i++){
        const a=phase+i*T/nb+.15*(detail()-.5),t=.25+.43*detail(), h=.16+.25*detail(), w=.019+.024*detail();
        const p=[],f=[];
        const contour=[[-.33,-.50],[.30,-.46],[.55,.11],[.20,.50],[-.31,.43],[-.50,-.08]];
        for(const face of [0,1])for(const [x,y] of contour){
          const b=a+x*w/base, q=clamp(t+y*h/.58,.025,.97);
          const d=face?(.003+.016*(y+.5)**2):-.009;
          p.push(add(peau(b,q),mul(radial(b),d)));
        }
        for(let j=1;j<5;j++){f.push([0,j,j+1,'crevasse'],[6,7+j,6+j,i%5===0?'liber':i%2===0?'ecorce':'crete']);}
        for(let j=0;j<6;j++){const k=(j+1)%6;const nom=j===2||j===3?'liber':'crevasse';f.push([k,j,j+6,nom],[k,j+6,k+6,nom]);}
        emit(p,f,piece);
      }
      // Mousse en nappes dissymétriques : sur les contreforts, le flanc humide et un bord de coupe.
      const az=phase+1.1, nm=loin?12:44;
      if(!loin)for(let i=0;i<8;i++){
        const a=az+(i-3.5)*.24,t=.12+.035*Math.sin(i*1.7),c=peau(a,t),no=radial(a);
        const v=unit(sub(peau(a,t+.025),peau(a,t-.025)));
        coussin(piece,'mousse0',add(c,mul(no,-.006)),tangent(a),v,unit(cross(v,tangent(a))),.056,.058,.013,mousse,5);
      }
      for(let i=0;i<nm;i++){
        const a=az+(mousse()-.5)*(i%6===0?T:2.1), t=.055+.20*mousse()**1.8;
        const u=tangent(a), c=peau(a,t), v=unit(sub(peau(a,t+.02),peau(a,t-.02))), no=unit(cross(v,u));
        const rx=.018+.034*mousse(),rz=Math.min(.014+.035*mousse(),c[1]*.85),h=.003+.007*mousse();
        coussin(piece,'mousse'+(i%3),add(c,mul(no,-.001)),u,v,no,rx,rz,h,mousse,loin?3:5);
      }
      for(let i=0;i<(loin?2:9);i++){
        const a=az+(mousse()-.5)*1.25, c=peau(a,1), u=tangent(a),v=mul(radial(a),-1);
        coussin(piece,'mousse'+i%3,add(c,add(mul(v,.014+.018*mousse()),[0,.001,0])),u,v,[0,1,0],.014+.019*mousse(),.012+.019*mousse(),.007+.008*mousse(),mousse,loin?3:5);
      }

      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
