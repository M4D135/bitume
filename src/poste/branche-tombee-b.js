(function(B){'use strict';B.poste=B.poste||{};
  const NOM='branche-tombee-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(w){const u=unit(cross(w,Math.abs(w[1])<.93?[0,1,0]:[1,0,0]));return [u,cross(w,u)];}
  // Chaque composante est fermée ; les plis vifs ne mélangent pas les normales opposées.
  function mesh(piece,p,f){const ns=p.map(()=>[0,0,0]);const fn=[];
    for(const t of f){const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));fn.push(n);
      for(let j=0;j<3;j++){const a=sub(p[t[(j+1)%3]],p[t[j]]),b=sub(p[t[(j+2)%3]],p[t[j]]);ns[t[j]]=add(ns[t[j]],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const smooth=ns.map(unit);f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(smooth[j],fn[i])>.035?smooth[j]:fn[i])]));}
  function tube(piece,path,n,r,rough,breakage=0){const p=[],f=[],first=[];
    const phases=Array.from({length:n},()=>r()), ribs=Array.from({length:n},()=>.76+.48*r());
    const angles=Array.from({length:n},(_,j)=>TAU*(j+.29*(r()-.5))/n);
    for(let i=0;i<path.length;i++){const c=path[i].slice(0,3),rad=path[i][3];
      const w=unit(sub(path[Math.min(i+1,path.length-1)].slice(0,3),path[Math.max(0,i-1)].slice(0,3)));const [u,v]=frame(w);
      for(let j=0;j<n;j++){const a=angles[j]+.09*Math.sin(i*.62+phases[j]*2),rr=rad*(1+rough*(ribs[j]-1+.14*(r()-.5)));
        const shift=i===0?breakage*(.5-phases[j]):0;
        p.push(add(c,add(mul(w,shift),add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a))))));}
      if(!i)for(let j=0;j<n;j++)first.push(p[j]);
    }
    for(let i=0;i<path.length-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
    const s=p.push(path[0].slice(0,3))-1,e=p.push(path.at(-1).slice(0,3))-1,last=(path.length-1)*n;
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([s,k,j],[e,last+j,last+k]);}
    mesh(piece,p,f);return first;
  }
  function courbe(a,b,c,ra,rb,k){return Array.from({length:k},(_,i)=>{const t=i/(k-1),q=mix(mix(a,b,t),mix(b,c,t),t);return [...q,ra*Math.pow(1-t,1.3)+rb*t];});}
  // Bois mis à nu : deux anneaux minces, décalés vers l'extérieur du plan de rupture.
  function eclat(piece,ring,c,r){const n=ring.length,p=[],f=[];
    for(let k=0;k<2;k++)for(let j=0;j<n;j++){const q=mix(c,ring[j],k?.88:.93);q[0]-=k?.019+.010*r():.003;p.push(q);}
    const a=p.push(add(c,[-.002,0,0]))-1,b=p.push(add(c,[-.048,.013,-.009]))-1;
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([a,j,k],[j,n+j,n+k],[j,n+k,k],[b,n+k,n+j]);}mesh(piece,p,f);
  }
  function feuille(piece,base,d,L,W,angle,r,loin,vent){const w=unit(d),[u0,v0]=frame(w),u=add(mul(u0,Math.cos(angle)),mul(v0,Math.sin(angle))),v=cross(w,u);
    // Nervure bombée, lobes peu réguliers, pointe recroquevillée ; volume mince à deux faces.
    const contour=loin?[[0,0],[.54,1],[1,0],[.48,-1]]:[[0,0],[.19,.56],[.39,1],[.62,.76],[.81,.48],[1,0],[.73,-.45],[.53,-.90],[.32,-.81],[.14,-.38]];
    const p=[],f=[],n=contour.length;
    for(const [t,h] of contour){const l=t*L,lat=h*W*(.80+.35*r()),curl=L*(.36*t*t*t+.18*Math.abs(h)*(r()-.4));
      p.push(add(base,add(mul(w,l),add(mul(u,lat),mul(v,curl+vent*.035*t*t)))));}
    const mid=add(base,add(mul(w,L*.49),mul(v,L*.13)));p.push(add(mid,mul(v,.0015)),add(mid,mul(v,-.003)));
    // Contour dans le plan (w,u), w × u = v ; ordre horaire vu de +v.
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([n,k,j],[n+1,j,k]);}mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[1.2,5.5],pas:18,souplesse:.08,rayon:1.32,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
      const r=rng(g),rnd=i=>rng(g^Math.imul(i+1,0x9e3779b1));
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const parts=[],by=Object.create(null),pal={ecorce:[26,[.064,.045,.030]],rameaux:[26,[.077,.052,.033]],crevasses:[26,[.034,.022,.014]],aubier:[26,[.46,.29,.135]],fibres:[26,[.34,.19,.085]],echardes:[26,[.71,.48,.26]],
        feuille0:[27,[.150,.096,.016]],feuille1:[27,[.30,.145,.028]],feuille2:[27,[.105,.050,.019]]};
      if(saison==='printemps'){pal.feuille0[1]=[.11,.071,.025];pal.feuille1[1]=[.16,.11,.041];}
      if(saison==='ete'){pal.feuille0[1]=[.092,.078,.025];pal.feuille1[1]=[.20,.12,.038];}
      if(saison==='hiver'){pal.feuille0[1]=[.086,.049,.024];pal.feuille1[1]=[.14,.074,.035];}
      function piece(k){if(!by[k]){const [mat,couleur]=pal[k];by[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur,groupe:NOM};parts.push(by[k]);}return by[k];}
      const centres=[[-1.10,.167,-.055,.143],[-.91,.158,-.037,.137],[-.70,.149,.041,.117],[-.47,.181,.136,.111],[-.20,.212,.123,.093],[.04,.205,.034,.082],[.27,.154,-.089,.061],[.52,.111,-.185,.052],[.79,.082,-.194,.036],[1.10,.052,-.217,.019]];
      const path=centres.map((p,i)=>[p[0],p[1]+(i&&i<9?(r()-.5)*.032:0),p[2]+(r()-.5)*.06,p[3]*(.94+.12*r())]);
      const n=loin?7:18,main=loin?path.filter((_,i)=>[0,2,4,7,9].includes(i)):path;
      const ring=tube(piece('ecorce'),main,n,rnd(1),loin?.55:1.15,.095);
      eclat(piece('aubier'),ring,path[0].slice(0,3),rnd(2));
      const c=path[0].slice(0,3);
      for(let j=0;j<(loin?2:9);j++){const q=rnd(30+j),v=ring[Math.floor(j*n/(loin?2:9))],a=add(mix(c,v,.56+.27*q()),[-.013,0,0]),b=add(a,[-(.025+.115*q()),.045*(q()-.5),.045*(q()-.5)]);
        tube(piece(j%3?'echardes':'fibres'),[[...a,.008+.012*q()],[...b,.0015]],3,q,.2);}
      // Fourches décentrées : une branche couchée latérale, une retombante et une brisée.
      const forks=[{i:3,b:[-.19,.28,.33],c:[.56,.075,.53],ra:.061,rb:.011,k:7},{i:5,b:[.26,.33,-.36],c:[.73,.14,-.56],ra:.046,rb:.009,k:6},{i:1,b:[-.68,.29,-.20],c:[-.40,.37,-.31],ra:.043,rb:.013,k:5}];
      const limbs=forks.map((f,i)=>{const q=rnd(70+i),b=add(f.b,[0,(q()-.5)*.07,(q()-.5)*.09]),c=add(f.c,[(q()-.5)*.09,(q()-.5)*.05,(q()-.5)*.09]);
        const p=courbe(path[f.i].slice(0,3),b,c,f.ra,f.rb,loin?(i===0?4:3):f.k);tube(piece('rameaux'),p,loin?4:8,q,.65);return {p,b,c,a:path[f.i].slice(0,3)};});
      // Écailles étroites posées sur des crêtes longitudinales irrégulières.
      if(!loin)for(let j=0;j<9;j++){const q=rnd(100+j),i=1+Math.floor(q()*7),a=path[i],b=path[i+1],w=unit(sub(b.slice(0,3),a.slice(0,3))),[u,v]=frame(w),ang=q()*TAU,d=add(mul(u,Math.cos(ang)),mul(v,Math.sin(ang))),x=add(mix(a.slice(0,3),b.slice(0,3),.15),mul(d,a[3]*1.04)),y=add(mix(a.slice(0,3),b.slice(0,3),.92),mul(d,b[3]*1.04));
        tube(piece('crevasses'),[[...x,.007+.006*q()],[...y,.0025+.004*q()]],3,q,.3);}
      const twigSpec=[[0,.40,.34,.11,.21],[0,.68,.26,.20,-.13],[0,.87,.19,.15,.13],[1,.48,-.04,.13,-.24],[1,.82,.22,-.04,-.11],[2,.75,.19,.09,-.09],[0,.56,-.11,.20,.16],[1,.66,.28,.05,.05]];
      const selected=loin?[0,3,5]:[0,1,2,3,4,5,6,7];
      for(const i of selected){const [fi,t,dx,dy,dz]=twigSpec[i],f=limbs[fi],q=rnd(140+i),a=mix(mix(f.a,f.b,t),mix(f.b,f.c,t),t),b=add(a,[dx*.50,dy*.85,dz*.65]),c=add(a,[dx,dy,dz]);
        tube(piece('rameaux'),courbe(a,b,c,.0095,.0017,loin?2:4),loin?3:5,q,.35);
        const count=loin?(saison==='automne'?2:1):saison==='automne'?3+(i%3===0?1:0):saison==='hiver'?1:2;
        for(let j=0;j<count;j++){const z=rnd(200+i*5+j),t=.43+j*.14,base=mix(mix(a,b,t),mix(b,c,t),t),sign=(j+i)%2?1:-1;
          const d=[.30+.7*z(),-.30-.66*z(),sign*(.40+.6*z())];
          feuille(piece('feuille'+((i+j)%3)),base,d,.085+.060*z(),.027+.019*z(),(z()-.5)*2.5,z,loin,vent);}
      }
      // Mise à l'échelle exacte de la longueur et appui au sol, sans déformer les normales : translation + échelle uniforme.
      const all=new Set();for(const p of parts)for(const t of p.tri)for(let j=0;j<3;j++)all.add(t[j]);
      let x0=Infinity,x1=-Infinity,y0=Infinity;for(const p of all){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);}
      const s=2.4/(x1-x0),xc=(x0+x1)/2;for(const p of all){p[0]=(p[0]-xc)*s;p[1]=(p[1]-y0)*s;p[2]*=s;}
      return parts;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
