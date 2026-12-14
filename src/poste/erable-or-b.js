(function(B){'use strict';B.poste=B.poste||{};
  // Erable de lisière : charpente excentrée, couronne discontinue, mètres.
  const NOM='erable-or-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  const palette={automne:[[.150,.096,.016],[.36,.205,.029],[.62,.36,.06],[.065,.077,.014]],
    printemps:[[.08,.14,.025],[.18,.28,.044],[.32,.42,.083],[.045,.085,.018]],
    ete:[[.031,.066,.013],[.057,.115,.019],[.10,.17,.029],[.022,.031,.007]]};
  // Tube continu à anneaux irréguliers. Normales des flancs interpolées,
  // bouchons indépendants ; orientation donnée par le repère direct.
  function tube(p,pts,radii,n,r){
    const rings=[],norm=[],fac=[];
    const ridges=Array.from({length:n},()=>.89+.22*r());
    for(let k=0;k<pts.length;k++){
      const w=unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(0,k-1)]));
      const u=unit(cross(Math.abs(w[1])>.86?[1,0,0]:[0,1,0],w)),v=cross(w,u);
      // Repère transporté : éviter un demi-tour au changement de référence.
      let a=u,b=v;
      if(k){a=unit(sub(rings[k-1].axe,mul(w,dot(rings[k-1].axe,w))));b=cross(w,a);}
      const ring=[];ring.axe=a;
      for(let j=0;j<n;j++){const az=TAU*j/n,rad=radii[k]*ridges[j]*(.96+.08*r());
        ring.push(add(pts[k],mul(add(mul(a,Math.cos(az)),mul(b,Math.sin(az))),rad)));norm.push([0,0,0]);}
      rings.push(ring);
    }
    const pos=rings.flat();
    for(let k=0;k<pts.length-1;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n,c=b+n,d=a+n;
      fac.push([a,b,c],[a,c,d]);
    }
    for(const f of fac){const a=pos[f[0]],b=pos[f[1]],c=pos[f[2]],nn=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){const i=f[j],u=sub(pos[f[(j+1)%3]],pos[i]),v=sub(pos[f[(j+2)%3]],pos[i]);norm[i]=add(norm[i],mul(nn,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const ns=norm.map(unit);
    fac.forEach(f=>{const a=pos[f[0]],b=pos[f[1]],c=pos[f[2]],nn=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,...f.map(j=>dot(ns[j],nn)>1e-5?ns[j]:nn)]);});
    for(const k of [0,pts.length-1])for(let j=0;j<n;j++){
      const a=pts[k],b=rings[k][k===0?(j+1)%n:j],c=rings[k][k===0?j:(j+1)%n],nn=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,nn,nn,nn]);}
  }
  // Une feuille lenticulaire, pliée sur la nervure, cinq lobes et sinus
  // irréguliers. Deux peaux distinctes, bord commun, pas de billboard.
  const lobes=[[0,0],[-.43,.30],[-.23,.42],[-.56,.68],[-.17,.64],[0,1],[.18,.65],[.55,.70],[.23,.41],[.43,.27]];
  const losange=[[0,0],[-.36,.42],[.04,1],[.39,.53]];
  const cinq=[[0,0],[-.40,.33],[-.38,.67],[.04,1],[.47,.56]];
  function feuille(p,base,dir,taille,r,lod){
    const v=unit(dir),lat=unit(cross(v,Math.abs(v[1])>.94?[1,0,0]:[0,1,0]));
    const n0=cross(lat,v),ang=(r()-.5)*2.1,u=add(mul(lat,Math.cos(ang)),mul(n0,Math.sin(ang))),n=cross(u,v);
    const outline=lod===0?lobes:lod===4?cinq:losange, largeur=.8+.36*r(), courbe=.12+.14*r(),torsion=(r()-.5)*.24;
    const pos=outline.map(([x,y],i)=>{const f=i===0?1:.87+.26*r();return add(base,mul(add(add(mul(u,x*largeur*f),mul(v,y*f)),mul(n,-courbe*y*y+torsion*x*y)),taille));});
    const normales=(a,b,c,nn)=>[a,b,c].map(q=>{
      const s=dot(nn,n)<0?-1:1,t=dot(sub(q,base),v)/taille;
      const nv=unit(add(mul(n,s),mul(v,s*2*courbe*t)));
      return dot(nv,nn)>1e-5?nv:nn;
    });
    if(lod===4){
      // Enveloppe convexe de cinq sommets gauchis : six faces au plus.
      // Une silhouette effilée non rectangulaire pour les feuilles internes.
      for(let i=0;i<3;i++)for(let j=i+1;j<4;j++)for(let k=j+1;k<5;k++){
        let a=pos[i],b=pos[j],c=pos[k],nn=unit(cross(sub(b,a),sub(c,a)));
        const ds=pos.filter((_,m)=>m!==i&&m!==j&&m!==k).map(q=>dot(nn,sub(q,a)));
        if(ds[0]*ds[1]>0){if(ds[0]>0){[b,c]=[c,b];nn=mul(nn,-1);}p.tri.push([a,b,c,...normales(a,b,c,nn)]);}
      }return;
    }
    if(lod===3){
      // Feuilles de fond pliées en quatre facettes : les deux peaux
      // restent orientées vers l'extérieur, sans carte à face unique.
      const [a,b,c,d]=pos;const centre=mul(pos.reduce(add),.25);
      for(const f of [[a,b,c],[a,c,d],[a,d,b],[c,b,d]]){
        let [x,y,z]=f,nn=unit(cross(sub(y,x),sub(z,x)));
        if(dot(nn,sub(x,centre))<0){[y,z]=[z,y];nn=mul(nn,-1);}
        p.tri.push([x,y,z,...normales(x,y,z,nn)]);
      }return;
    }
    const mid=add(base,mul(add(mul(v,.49),mul(n,-courbe*.24)),taille));
    const dessus=add(mid,mul(n,taille*.043)),dessous=add(mid,mul(n,-taille*.027));
    for(let i=0;i<pos.length;i++){const j=(i+1)%pos.length;
      for(const [a,b,c,s] of [[dessus,pos[j],pos[i],1],[dessous,pos[i],pos[j],-1]]){
        const nn=unit(cross(sub(b,a),sub(c,a))),l=mul(n,s);
        p.tri.push([a,b,c,...[a,b,c].map(q=>{const t=dot(sub(q,base),v)/taille;const nv=unit(add(l,mul(v,s*2*courbe*t)));return dot(nv,nn)>1e-5?nv:nn;})]);}
    }
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),lod=o.niveau===1?1:o.niveau===2?2:0;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const R=(a,b=0)=>rng(g^Math.imul(a+1,0x9e3779b1)^Math.imul(b+1,0x85ebca6b));
    const pieces=[],m={};
    function piece(k,mat,couleur){if(!m[k]){m[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(m[k]);}return m[k];}
    const tronc=piece('tronc',26,[.050,.036,.026]),ecorce=lod===0?piece('tronc-cretes',26,[.073,.052,.034]):null;
    const bois=piece('charpente',26,[.043,.030,.021]);
    const t=R(0),phase=t()*TAU,dx=Math.cos(phase),dz=Math.sin(phase),bend=.86+.40*t();
    const ys=[0,.36,1.3,3,4.5,6.1,7.8,9.5,11,12.4,14];
    const radii=[.43,.34,.29,.26,.23,.19,.15,.12,.08,.048,.009];
    const axe=ys.map((y,i)=>{const f=Math.max(0,(y-3)/11),v=(i<4?0:Math.sin(f*4.2)*.24);return [bend*dx*f*f*2-v*dz,y,bend*dz*f*f*2+v*dx];});
    const ix=lod===0?ys.map((_,i)=>i):lod===1?[0,1,3,5,7,9,10]:[0,3,6,8,10];
    tube(tronc,ix.map(i=>axe[i]),ix.map(i=>radii[i]),[14,8,5][lod],R(1));
    if(lod===0)for(let i=0;i<5;i++){const r=R(2,i),a=i*TAU/5+.5*r(),d=[Math.cos(a),0,Math.sin(a)],l=.54+.42*r();
      tube(tronc,[[0,.20,0],add(mul(d,l*.48),[0,.13,0]),add(mul(d,l),[0,.028,0])],[.145,.09,.013],6,r);}
    if(lod===0)for(let i=0;i<5;i++){
      const r=R(12,i),a=i*TAU/5+.28*r(),d=[Math.cos(a),0,Math.sin(a)];
      const debut=.16+.55*r(),fin=1.1+2.25*r();
      const p=[add(mul(d,.34),[0,debut,0]),add(mul(d,.30),[0,mix([0,debut,0],[0,fin,0],.46)[1],0]),add(mul(d,.265),[0,fin,0])];
      tube(ecorce,p,[.048+.025*r(),.046,.009],5,r);
    }
    // Les mêmes points d'ancrage et bouquets sont utilisés dans les trois LOD.
    const branches=[],bouquets=[];
    const tailles=[2.6,3.3,4.1,3.8,4.1,4.2,3.4,3.7,2.8,3.3,2.3,1.4];
    const hauteurs=[3.9,4.7,5.55,6.1,6.8,7.6,8.35,9.0,9.55,10.3,11.0,11.8];
    for(let i=0;i<tailles.length;i++){
      const r=R(3,i),y=hauteurs[i]+(r()-.5)*.44,ind=ys.findIndex(h=>h>y),a=phase+i*2.39+(r()-.5)*1.13;
      const d=[Math.cos(a),0,Math.sin(a)],s=[-d[2],0,d[0]],l=tailles[i]*(.82+.30*r());
      const p=mix(axe[ind-1],axe[ind],(y-ys[ind-1])/(ys[ind]-ys[ind-1])),h=Math.min(12.9-y,.60+1.63*r()),side=(r()-.5)*1.6;
      const q=add(p,add(mul(d,l*.39),[s[0]*side*.42,h*.15,s[2]*side*.42]));
      const u=add(p,add(mul(d,l*.75),[s[0]*side,h*.68,s[2]*side]));
      const v=add(p,add(mul(d,l),[s[0]*side*.65,h,s[2]*side*.65]));
      const rad=.15*(1-i*.055)*(.9+.20*r());branches.push({pts:[p,q,u,v],rs:[rad,rad*.66,rad*.32,.012]});
      for(let j=0;j<3;j++){
        const f=R(4,i*3+j),origin=j===0?mix(p,q,.82):j===1?mix(q,u,.62):mix(u,v,.52);
        const az=a+(j%2?1:-1)*(.48+1.01*f()),dd=[Math.cos(az),0,Math.sin(az)];
        const len=(.63+1.42*f())*(1-i*.035),rise=Math.min(13.23-origin[1],.12+1.24*f());
        const mid=add(origin,add(mul(dd,len*.55),[0,rise*.52,0])),end=add(origin,add(mul(dd,len),[0,rise,0]));
        branches.push({pts:[origin,mid,end],rs:[rad*.34,rad*.18,.005]});
        for(let k=0;k<3;k++){
          const z=R(5,i*9+j*3+k),anchor=k===0?mix(origin,mid,.85):k===1?mix(mid,end,.55):end;
          const az2=az+(k-1)*(.55+.55*z())+(z()-.5)*.5,dd2=[Math.cos(az2),0,Math.sin(az2)];
          const tip=add(anchor,add(mul(dd2,.28+.45*z()),[0,(z()-.34)*.62,0]));
          tip[1]=Math.min(13.42,tip[1]);
          bouquets.push({anchor,tip,d:dd2,id:i*9+j*3+k});
        }
      }
      bouquets.push({anchor:u,tip:v,d,id:108+i});
    }
    // Cime dissymétrique, pas de disque horizontal ni de boule.
    for(let i=0;i<6;i++){
      const r=R(6,i),a=phase+i*2.4,d=[Math.cos(a),0,Math.sin(a)],p=mix(axe[8],axe[10],.11+.12*i),l=.65+.65*r();
      const tip=add(p,add(mul(d,l),[0,.45+.25*r(),0]));tip[1]=Math.min(13.77,tip[1]);
      branches.push({pts:[p,tip],rs:[.037-i*.003,.006]});bouquets.push({anchor:p,tip,d,id:120+i});
    }
    branches.forEach(({pts,rs},i)=>{
      if(lod===2&&pts.length!==4)return;
      if(lod===1&&pts.length!==4&&i%3===1)return;
      const p=lod===2&&pts.length===4?[pts[0],pts[2],pts[3]]:pts;
      const rr=p.length===pts.length?rs:[rs[0],rs[2],rs[3]];
      tube(bois,p,rr,lod===0?(pts.length===4?8:5):lod===1?4:3,R(7,i));
    });
    if(lod===0)for(const b of bouquets)if(R(8,b.id)()>=.09)tube(bois,[b.anchor,b.tip],[.008,.0025],3,R(9,b.id));
    if(saison!=='hiver'){
      const col=palette[saison],feuilles=col.map((c,i)=>piece('feuille-'+i,27,c));
      const fruit=saison==='printemps'||saison==='ete'?piece(saison==='ete'?'samares':'fleurs',27,saison==='ete'?[.21,.22,.06]:[.34,.38,.09]):null;
      for(const b of bouquets){
        const r=R(8,b.id);
        // Aération volontaire : secteurs inégalement garnis ; aucune grille.
        if(r()<.09 || (lod===2&&b.id%7!==1))continue;
        const n=lod===0?11+(r()<.55?1:0):lod===1?3+(b.id%5===0?1:0):3;
        for(let j=0;j<n;j++){
          const f=R(10,b.id*16+j),a=f()*TAU,spread=.06+.39*f();
          const base=add(mix(b.anchor,b.tip,.20+.80*f()),[Math.cos(a)*spread,(f()-.5)*.76,Math.sin(a)*spread]);base[1]=Math.min(13.69,base[1]);
          const dir=add(mul(b.d,.52),[Math.cos(a)*.74,-.70+.79*f(),Math.sin(a)*.74]);
          const taille=(lod===0?.35:lod===1?.61:.98)*(.73+.50*f())*(saison==='printemps'?.72:1);
          const c=f(),ci=c<.24?0:c<.55?1:c<.93?2:3;
          feuille(feuilles[ci],base,dir,taille,f,lod===0?(j===0||j===1&&b.id%4===0?0:j<5?4:3):3);
        }
        if(fruit&&lod!==2&&b.id%9===2){const f=R(11,b.id);for(const signe of [-1,1])feuille(fruit,b.tip,[b.d[0]+signe*.7,-1,b.d[2]-signe*.5],saison==='ete'?.095:.052,f,3);}
      }
    }
    // Vent optionnel : cisaillement affine et normale par inverse-transposée.
    const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
    if(vent)for(const p of pieces)p.tri=p.tri.map(t=>{
      const a=t.slice(0,3).map(v=>[v[0]+vent*.22*v[1]/14,v[1],v[2]]);
      const face=unit(cross(sub(a[1],a[0]),sub(a[2],a[0])));
      return [...a,...t.slice(3).map(v=>{const n=unit([v[0],v[1]-vent*.22/14*v[0],v[2]]);return dot(n,face)>1e-5?n:face;})];
    });
    return pieces.filter(p=>p.tri.length);
  }
  B.poste[NOM]={placement:{recul:[2.5,9],pas:9,souplesse:.52,rayon:8,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
