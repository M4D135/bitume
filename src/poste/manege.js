(function(B){'use strict';B.poste=B.poste||{};
  // Manège forain immobile, diamètre 8 m. Coordonnées locales en mètres.
  const T=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], unit=a=>mul(a,1/Math.hypot(...a));
  const P={planches:[26,[.125,.071,.036]],fer:[7,[.044,.045,.041]],or:[17,[.31,.203,.074]],rouge:[17,[.22,.044,.036]],creme:[29.125,[.47,.38,.245]],vert:[17,[.046,.125,.10]],ivoire:[17,[.57,.48,.34]],alezan:[17,[.22,.093,.041]],crin:[7,[.044,.025,.018]],selle:[28,[.13,.038,.023]],bache:[29.125,[.08,.126,.14]],laiton:[1.125,[.18,.13,.057]],peau:[17,[.36,.24,.14]],planchesclaires:[26,[.155,.094,.049]]};
  const polar=(r,y,a)=>[r*Math.cos(a),y,r*Math.sin(a)];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 153;}
  // Maillage fermé orienté par construction ou par point intérieur. Normales
  // pondérées par angle, repli sur la face aux plis concaves très serrés.
  function mesh(p,vs,fs,centre){const ns=vs.map(()=>[0,0,0]),faces=[];
    for(const ff of fs){const f=ff.slice();let n=cross(sub(vs[f[1]],vs[f[0]]),sub(vs[f[2]],vs[f[0]]));if(centre&&dot(n,sub(vs[f[0]],centre))<0){[f[1],f[2]]=[f[2],f[1]];n=mul(n,-1);}n=unit(n);faces.push([f,n]);for(let j=0;j<3;j++){const i=f[j],a=sub(vs[f[(j+1)%3]],vs[i]),b=sub(vs[f[(j+2)%3]],vs[i]);ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const smooth=ns.map(n=>Math.hypot(...n)>1e-10?unit(n):[0,1,0]);for(const [f,n] of faces)p.tri.push([...f.map(i=>vs[i]),...f.map(i=>dot(smooth[i],n)>.16&&!(Math.abs(n[1])>.999999&&/planches|fer|vert/.test(p.nom))?smooth[i]:n)]);
  }
  // Anneaux autour d'un axe quelconque, extrémités obturées. Pour le toit
  // et la plate-forme, les anneaux ont un axe vertical exact.
  function tube(p,cs,rs,n,aspect=1,phase=0){const w=unit(sub(cs[cs.length-1],cs[0])),u=unit(cross(Math.abs(w[1])>.9?[0,0,1]:[0,1,0],w)),v=cross(w,u),vs=[],fs=[];
    cs.forEach((c,k)=>{for(let j=0;j<n;j++){const a=phase+j*T/n;vs.push(add(c,add(mul(u,rs[k]*Math.cos(a)),mul(v,rs[k]*aspect*Math.sin(a)))));}});
    for(let k=0;k<cs.length-1;k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n;fs.push([a,b,b+n],[a,b+n,a+n]);}
    for(let j=1;j<n-1;j++){fs.push([0,j+1,j]);const q=(cs.length-1)*n;fs.push([q,q+j,q+j+1]);}mesh(p,vs,fs);
  }
  function cyl(p,a,b,r1,r2,n){tube(p,[a,b],[r1,r2],n);}
  function ball(p,c,r,n,m,rot=0){const vs=[],fs=[],co=Math.cos(rot),si=Math.sin(rot),pt=(x,y,z)=>add(c,[co*x-si*y,si*x+co*y,z]);vs.push(pt(0,-r[1],0));for(let k=1;k<m;k++){const a=Math.PI*k/m;for(let j=0;j<n;j++){const b=j*T/n;vs.push(pt(r[0]*Math.sin(a)*Math.cos(b),-r[1]*Math.cos(a),r[2]*Math.sin(a)*Math.sin(b)));}}const top=vs.length;vs.push(pt(0,r[1],0));for(let j=0;j<n;j++){const a=1+j,b=1+(j+1)%n;fs.push([0,a,b]);for(let k=0;k<m-2;k++)fs.push([a+k*n,b+k*n,b+(k+1)*n],[a+k*n,b+(k+1)*n,a+(k+1)*n]);fs.push([top,b+(m-2)*n,a+(m-2)*n]);}mesh(p,vs,fs,c);}
  // Secteur annulaire profilé, face et dessous séparés, sans doublons.
  function secteur(p,a,b,n,profil){const vs=[],fs=[],k=profil.length;for(let j=0;j<=n;j++)for(const [r,y] of profil)vs.push(polar(r,y,a+(b-a)*j/n));for(let j=0;j<n;j++)for(let i=0;i<k;i++){const x=j*k+i,y=j*k+(i+1)%k;fs.push([x,y,y+k],[x,y+k,x+k]);}const ids=profil.map((_,i)=>i),side=(a,b,c)=>(profil[b][0]-profil[a][0])*(profil[c][1]-profil[a][1])-(profil[b][1]-profil[a][1])*(profil[c][0]-profil[a][0]);
    while(ids.length>2){const avant=ids.length;let i=0;for(;i<ids.length;i++){const a=ids[(i+ids.length-1)%ids.length],b=ids[i],c=ids[(i+1)%ids.length];if(side(a,b,c)<=1e-10)continue;if(ids.some(j=>j!==a&&j!==b&&j!==c&&side(a,b,j)>=-1e-10&&side(b,c,j)>=-1e-10&&side(c,a,j)>=-1e-10))continue;fs.push([a,c,b],[n*k+a,n*k+b,n*k+c]);ids.splice(i,1);break;}if(ids.length===avant)throw new Error('profil non simple');}mesh(p,vs,fs);}
  // Profil des secteurs orienté dans le sens trigonométrique (rayon, y).
  function creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,parts=[],map=Object.create(null);let s=seed(o.graine);
    const rnd=()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};
    const p=k=>{if(!map[k]){const [mat,couleur]=P[k];map[k]={nom:'poste-manege-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'manege'};parts.push(map[k]);}return map[k];};
    const cylY=(k,y1,y2,r1,r2,n)=>cyl(p(k),[0,y1,0],[0,y2,0],r1,r2,n),N=loin?12:48;
    // Châssis circulaire, marche d'accès et plancher de bois ancien.
    cylY('fer',0,.12,3.54,3.64,N);cylY('vert',.12,.28,3.78,3.84,N);cylY('planches',.28,.36,3.84,3.84,N);
    if(!loin){for(let j=0;j<24;j++){const a=j*T/24,b=(j+1)*T/24;secteur(p(j%3===0?'planchesclaires':'planches'),a+.004,b-.004,1,[[.68,.36],[3.82,.36],[3.82,.367],[.68,.367]]);}}
    // Tambour central et son mât ; couronnes et cannelures dorées ternies.
    cylY('vert',.36,3.37,.60,.60,loin?8:24);if(!loin){for(const y of [.40,.58,2.88,3.22])cylY('or',y,y+.065,.66,.66,16);for(let i=0;i<8;i++){const a=i*T/8;cyl(p('or'),polar(.61,.65,a),polar(.61,2.88,a),.034,.034,6);}}
    // Toit de toile, profil courbe et dôme non lumineux. Pans de toile alternés.
    const profil=loin?[[.18,5.25],[4,4.04],[4,4.12],[.18,5.34]]:[[.18,5.25],[1.10,5.08],[2.25,4.62],[4,4.04],[4,4.12],[2.25,4.70],[1.10,5.16],[.18,5.34]];
    for(let i=0;i<(loin?6:12);i++){const n=loin?6:12,a=i*T/n,b=(i+1)*T/n;secteur(p(i%2?'rouge':'creme'),a,b,loin?2:5,profil);if(!loin){for(let j=0;j<1;j++){const q=a+(j+.5)*(b-a);const path=[[.19,5.35],[1.10,5.17],[2.25,4.71],[3.95,4.13]].map(([r,y])=>polar(r,y,q));tube(p('laiton'),path,[.012,.013,.013,.012],4);}}}
    cylY('or',5.26,loin?5.67:5.48,.20,loin?.045:.13,loin?6:16);if(!loin)ball(p('or'),[0,5.52,0],[.13,.15,.13],10,5);
    // Bandeau cintré, cartouches en relief sans caractères, moulure basse.
    for(let i=0;i<(loin?6:12);i++){const n=loin?6:12,a=i*T/n,b=(i+1)*T/n,m=(a+b)/2;secteur(p('vert'),a+.002,b-.002,loin?2:4,[[3.81,3.70],[3.95,3.70],[3.95,4.10],[3.81,4.10]]);if(!loin){for(const y of [3.71,4.04])secteur(p('or'),a+.004,b-.004,3,[[3.94,y],[3.98,y],[3.98,y+.045],[3.94,y+.045]]);ball(p('or'),polar(3.95,3.88,m),[.038,.106,.038],8,4);for(const signe of [-1,1]){const aa=m+signe*.055;ball(p('or'),polar(3.95,3.88,aa),[.031,.057,.031],6,3);cyl(p('or'),polar(3.96,3.87,m+signe*.012),polar(3.96,3.82,m+signe*.082),.016,.009,5);}for(const q of [a+.10,b-.10])ball(p('laiton'),polar(3.96,3.90,q),[.025,.025,.025],5,2);}}
    // Six chevaux de bois, tous au même emplacement dans les deux LOD.
    // x local : vers l'avant du cheval ; le cheval suit la tangente au cercle.
    for(let i=0;i<6;i++){
      const a=i*T/6+.16,rad=2.35,h=.94+.15*rnd(),pose=rnd(),c=polar(rad,h,a),f=[-Math.sin(a),0,Math.cos(a)],d=[Math.cos(a),0,Math.sin(a)],loc=q=>add(c,add(mul(f,q[0]),add([0,q[1],0],mul(d,-q[2]))));
      const color=['ivoire','alezan','peau'][i%3]; // primitives dans un repère de cheval, puis rotation rigide
      const marks=new Map(parts.map(q=>[q,q.tri.length]));
      const horse=p(color),crin=p('crin'),cuir=p('selle');
      const ell=(q,pos,r,n,m,tilt)=>ball(q,pos,r,loin?Math.max(4,Math.min(5,n)):n,loin?2:m,tilt);
      if(loin){ball(horse,[-.09,.36,0],[.61,.28,.23],6,3,.035);ball(horse,[.43,.68,0],[.18,.40,.16],5,2,-.43);ball(horse,[.67,.96,0],[.32,.18,.145],5,3,-.35);}else{
        tube(horse,[[-.70,.41,0],[-.57,.41,0],[-.38,.40,0],[-.10,.36,0],[.18,.38,0],[.41,.42,0],[.57,.45,0]],[.035,.16,.24,.22,.21,.23,.04],12,1.30);
        tube(horse,[[.28,.39,0],[.32,.54,0],[.39,.74,0],[.49,.95,0],[.56,1.04,0]],[.17,.20,.16,.12,.08],10,1.12);
        tube(horse,[[.43,1.06,0],[.54,1.03,0],[.66,.97,0],[.78,.91,0],[.92,.86,0],[.99,.85,0]],[.05,.14,.15,.105,.104,.045],10,.86);
      }
      if(!loin){for(const z of [-.095,.095]){tube(horse,[[.52,1.04,z],[.47,1.22,z+.015]],[.070,.018 ],5,.65);ell(crin,[.72,1.01,z*1.36],[.024,.026,.016],5,2,0);}}
      // Genoux et jarrets articulés, sabots; les quatre jambes sont distinctes.
      for(const side of [-1,1])for(const avant of [false,true]){const x=avant?.34:-.43,z=side*.16,kick=(side===1?1:-1)*(.08+.07*pose);const pts=avant?[[x,.28,z],[x+.23+kick,.00,z],[x+.13+kick,-.27,z]]:[[x,.27,z],[x-.23-kick,-.02,z],[x-.36+kick,-.31,z]];
        if(loin){cyl(horse,pts[0],pts[2],.085,.048,3);cyl(crin,pts[2],add(pts[2],[.035,-.06,0]),.054,.057,3);}else{tube(horse,pts,[.105,.073,.048 ],5,.83);ell(crin,add(pts[2],[.035,-.028,0]),[.10,.067,.067],6,3,.02);}}
      // Crinière plaquée sur l'encolure, queue sculptée, selle et tapis.
      if(loin){for(const z of [-.095,.095])cyl(horse,[.52,1.04,z],[.47,1.22,z+.015],.05,.01,3);cyl(crin,[-.58,.44,0],[-.90,.06,0],.09,.032,4);ell(cuir,[-.08,.60,0],[.30,.09,.24],5,2,0);}
      else{tube(crin,[[.48,1.08,0],[.31,.91,0],[.23,.67,0],[.18,.51,0]],[.095,.12,.12,.06 ],6,.72);tube(crin,[[-.58,.46,0],[-.81,.39,.045],[-.96,.14,.08],[-.89,-.06,.08]],[.11,.12,.09,.035 ],6,.72);ell(p('rouge'),[-.10,.56,0],[.36,.12,.27],8,4,0);ell(cuir,[-.08,.65,0],[.30,.11,.23],8,4,-.04);for(const z of [-.25,.25]){cyl(p('laiton'),[-.04,.60,z],[-.04,.34,z],.018,.018,5);ell(p('or'),[-.04,.30,z],[.065,.042,.034],5,2,0);cyl(p('selle'),[.54,.99,z*.53],[.85,.88,z*.53],.018,.016,5);}}
      // Ne pas tourner deux fois les sommets partagés d'un triangle : on
      // remplace les références par des vecteurs transformés indépendants.
      for(const q of parts){const begin=marks.get(q)||0;for(let j=begin;j<q.tri.length;j++){const tr=q.tri[j];for(let k=0;k<3;k++)tr[k]=loc(tr[k]);for(let k=3;k<6;k++){const v=tr[k];tr[k]=add(mul(f,v[0]),add([0,v[1],0],mul(d,-v[2])));}
        }}
      cyl(p('laiton'),polar(rad,.36,a),polar(rad,3.76,a),loin?.045:.032,loin?.045:.032,loin?3:8);
      if(!loin){for(const y of [.52,1.88,3.62])cyl(p('or'),polar(rad,y,a),polar(rad,y+.09,a),.065,.065,6);}
    }
    // Bâche d'hivernage partielle : drapé vertical plissé, sur un tiers du
    // pourtour arrière. Double épaisseur close, ourlets et cordelettes.
    const A=1.86,B=3.46,K=loin?7:30,rows=loin?2:5,vs=[],fs=[];
    for(let side=0;side<2;side++)for(let j=0;j<=K;j++){const t=j/K,a=A+(B-A)*t;for(let k=0;k<=rows;k++){const v=k/rows,y=3.73-v*(2.85+.22*Math.sin(Math.PI*t)+.06*Math.sin(t*17)),r=3.77-.055*v+.10*Math.sin(t*19*Math.PI+.5*v)*(0.35+.65*v)-side*.022;vs.push(polar(r,y,a));}}
    const stride=rows+1,L=(K+1)*stride;for(let j=0;j<K;j++)for(let k=0;k<rows;k++){const q=j*stride+k,r=q+stride;fs.push([q,q+1,r+1],[q,r+1,r],[q+L,r+1+L,q+1+L],[q+L,r+L,r+1+L]);}
    const seam=(a,b)=>fs.push([a,b,b+L],[a,b+L,a+L]);for(let j=0;j<K;j++){seam(j*stride,(j+1)*stride);seam((j+1)*stride+rows,j*stride+rows);}for(let k=0;k<rows;k++){seam(k+1,k);seam(K*stride+k,K*stride+k+1);}mesh(p('bache'),vs,fs.map(([a,b,c])=>[a,c,b]));
    if(!loin)for(let j=0;j<=8;j++){const a=A+(B-A)*j/8;cyl(p('fer'),polar(3.78,3.69,a),polar(3.78,3.91,a),.012,.012,5);if(j<8){const b=A+(B-A)*(j+1)/8;cyl(p('bache'),polar(3.78,3.73,a),polar(3.78,3.73,b),.047,.047,6);}}
    return parts;
  }
  B.poste['manege']={placement:{recul:[4.5,12],pas:18,souplesse:0,rayon:4,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
