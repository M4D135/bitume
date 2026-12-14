(function(B){'use strict';B.poste=B.poste||{};
  const NOM='helicoptere-fin-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const palette={rouge:[16,[.42,.022,.016]],blanc:[16,[.72,.69,.63]],bulle:[1.25,[.105,.157,.181]],joints:[7.25,[.035,.039,.043]],treillis:[17,[.35,.025,.019]],moteur:[7,[.079,.077,.071]],alu:[1.125,[.34,.32,.28]],patins:[17,[.70,.68,.63]],rotor:[7.125,[.046,.050,.055]],'rotor-queue':[7.125,[.048,.052,.056]],bouts:[17,[.66,.61,.49]],details:[7.375,[.048,.047,.044]],feu:[16,[.66,.046,.026]]};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 521;}
  // Anneaux fermés, normales moyennées par angle, volumes orientés par volume signé.
  function mesh(p,pts,faces){
    const o=pts[0];let vol=0;for(const [a,b,c] of faces)vol+=dot(sub(pts[a],o),cross(sub(pts[b],o),sub(pts[c],o)));
    if(vol<0)for(const f of faces)[f[1],f[2]]=[f[2],f[1]];
    const n=pts.map(()=>[0,0,0]), fn=[];
    for(const f of faces){const a=pts[f[0]],b=pts[f[1]],c=pts[f[2]],d=unit(cross(sub(b,a),sub(c,a)));fn.push(d);
      for(let j=0;j<3;j++){const i=f[j],u=sub(pts[f[(j+1)%3]],pts[i]),v=sub(pts[f[(j+2)%3]],pts[i]);n[i]=add(n[i],mul(d,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const ns=n.map(unit);faces.forEach((f,i)=>p.tri.push([...f.map(j=>pts[j]),...f.map(j=>dot(ns[j],fn[i])>1e-5?ns[j]:fn[i])]));
  }
  function rings(p,centres,sections,n){const pts=[],f=[];for(let k=0;k<centres.length;k++)for(let j=0;j<n;j++)pts.push(add(centres[k],sections(k,j*TAU/n)));
    for(let k=0;k<centres.length-1;k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
    const a=pts.length,b=a+1,end=(centres.length-1)*n;pts.push(centres[0],centres[centres.length-1]);for(let j=0;j<n;j++){const k=(j+1)%n;f.push([a,k,j],[b,end+j,end+k]);}mesh(p,pts,f);
  }
  // Profils de fuselage longitudinaux, cintrés et légèrement aplatis.
  function coque(p,s,n,forme=1){rings(p,s.map(v=>v.slice(0,3)),(k,t)=>[0,s[k][3]*Math.sign(Math.cos(t))*Math.pow(Math.abs(Math.cos(t)),forme),s[k][4]*Math.sign(Math.sin(t))*Math.pow(Math.abs(Math.sin(t)),forme)],n);}
  function tube(p,cs,rs,n,ref=[0,1,0]){const axes=cs.map((_,k)=>{const w=unit(sub(cs[Math.min(k+1,cs.length-1)],cs[Math.max(0,k-1)]));const u=unit(cross(w,ref)),v=cross(w,u);return [u,v];});rings(p,cs,(k,t)=>add(mul(axes[k][0],rs[k]*Math.cos(t)),mul(axes[k][1],rs[k]*Math.sin(t))),n);}
  function barre(p,a,b,r,n,r2=r){const w=unit(sub(b,a));tube(p,[a,b],[r,r2],n,Math.abs(w[1])>.86?[1,0,0]:[0,1,0]);}
  function pale(p,s,n){rings(p,s.map(v=>v.slice(0,3)),(k,t)=>{const [,,,,ry,tw]=s[k],rx=s[k][3],x=rx*Math.cos(t),y=ry*Math.sin(t);return [x,y+tw*x,0];},n);}
  B.poste[NOM]={placement:{recul:[12,35],pas:75,souplesse:0,rayon:6.15,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),pieces=[],par={};
    const p=k=>{if(!par[k]){const [mat,couleur]=palette[k];par[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[k]);}return par[k];};
    const fin=loin?8:32,t=loin?3:8,m=loin?4:12;
    const profil=(s,ids)=>loin?ids.map(i=>s[i]):s;
    const affine=s=>loin?s:s.flatMap((a,i)=>{if(i===s.length-1)return [a];const b=s[i+1],c=s[Math.max(0,i-1)],d=s[Math.min(s.length-1,i+2)];return [a,a.map((v,j)=>j===0?(v+b[j])*.5:j>2?Math.max(.006,.5625*(v+b[j])-.0625*(c[j]+d[j])):.5625*(v+b[j])-.0625*(c[j]+d[j]))];});
    // Nacelle rouge : dessous bombé, rebord relevé, jonction vitrée sans trou.
    coque(p('rouge'),affine(profil([[-.62,1.42,0,.09,.13],[-.44,1.37,0,.27,.54],[-.10,1.31,0,.43,.83],[.46,1.27,0,.43,.92],[1.30,1.28,0,.41,.88],[2.05,1.34,0,.32,.66],[2.48,1.40,0,.21,.39],[2.72,1.45,0,.075,.15],[2.77,1.46,0,.022,.045]],[0,2,4,6,8])),fin,.82);
    coque(p('bulle'),affine(profil([[-.36,1.77,0,.05,.10],[-.20,1.83,0,.38,.48],[.05,1.88,0,.59,.79],[.50,1.89,0,.68,.92],[1.06,1.87,0,.70,.94],[1.65,1.81,0,.64,.82],[2.13,1.72,0,.49,.63],[2.50,1.65,0,.34,.40],[2.73,1.58,0,.20,.20],[2.85,1.54,0,.035,.045]],[0,2,4,6,9])),fin);
    // Arceau transversal arrière de bulle, joint périphérique et deux poignées.
    const arc=[];for(let j=0;j<=(loin?6:20);j++){const a=-.18+(Math.PI+.36)*j/(loin?6:20);arc.push(loin?[1.06,1.87+.713*Math.sin(a),.953*Math.cos(a)]:[.50,1.89+.693*Math.sin(a),.933*Math.cos(a)]);}
    tube(p('joints'),arc,arc.map(()=>.018),loin?3:8,[1,0,0]);
    for(const s of [-1,1]){
      const ligne=profil([[-.44,1.40,s*.54],[-.10,1.34,s*.834],[.46,1.30,s*.925],[1.30,1.31,s*.885],[2.05,1.37,s*.664],[2.48,1.43,s*.393],[2.72,1.48,s*.151]],[0,2,3,5,6]);
      const l=affine(ligne).map(v=>[v[0],v[1],v[2]+s*.015]);tube(p('blanc'),l,l.map(()=>.027),loin?4:8,[0,1,0]);
      if(!loin)barre(p('alu'),[.10,1.62,s*.83],[.28,1.62,s*.87],.018,8);
    }
    // Capot moteur ivoire, bloc apparent et échappements courbes.
    coque(p('blanc'),profil([[-1.85,1.65,0,.10,.13],[-1.67,1.75,0,.25,.38],[-1.20,1.82,0,.37,.52],[-.70,1.80,0,.34,.53],[-.43,1.74,0,.20,.36]],[0,2,4]),loin?6:20,.8);
    coque(p('moteur'),[[-1.64,1.25,0,.16,.28],[-1.35,1.34,0,.29,.45],[-.78,1.35,0,.27,.45],[-.48,1.38,0,.12,.25]],loin?6:16,.60);
    if(!loin)for(const s of [-1,1]){for(let j=0;j<5;j++){const x=-1.52+j*.16;barre(p('details'),[x,1.17,s*.42],[x,1.51,s*.49],.030,6);}tube(p('alu'),[[-.89,1.43,s*.45],[-1.31,1.36,s*.57],[-1.58,1.23,s*.58],[-1.79,1.20,s*.54]],[.05,.05,.05,.06],10);}
    // Poutre ouverte triangulaire à quatre travées : tubes réels, pas de plans opaques.
    const V=(k,j)=>{const u=k/4,x=-1.18-4.37*u,y=1.57+.36*u,r=.57*(1-u)+.115*u;return j===0?[x,y+r*.73,0]:[x,y-r*.46,(j===1?1:-1)*r];};
    for(let j=0;j<3;j++)barre(p('treillis'),V(0,j),V(4,j),.041,t,.027);
    for(let k=0;k<4;k++)for(let j=0;j<3;j++)barre(p('treillis'),V(k,j),V(k+1,(j+(k%2?2:1))%3),.028,t,.023);
    if(!loin)for(let k=1;k<=4;k++)for(let j=0;j<3;j++){const a=V(k,j),b=V(k,(j+1)%3);barre(p('treillis'),mix(a,b,.025),mix(a,b,.975),.022,6);}
    // Empennage blanc épais et feu sans inscription.
    pale(p('blanc'),[[-4.82,1.96,-.70,.10,.026,0],[-4.74,1.96,-.60,.27,.045,0],[-4.59,1.96,0,.34,.055,0],[-4.74,1.96,.60,.27,.045,0],[-4.82,1.96,.70,.10,.026,0]],loin?4:12);
    const derive=[[-5.44,1.87,0,.24,.055],[-5.48,2.03,0,.23,.048],[-5.60,2.36,0,.13,.029],[-5.66,2.50,0,.055,.017]];
    rings(p('rouge'),derive.map(v=>v.slice(0,3)),(k,a)=>[derive[k][3]*Math.cos(a),0,derive[k][4]*Math.sin(a)],loin?4:12);
    if(!loin)barre(p('feu'),[-5.66,2.48,0],[-5.66,2.55,0],.042,8,.027);
    // Patins cintrés et traverses ; la tangence du tube central est à y=0.
    for(const s of [-1,1]){const z=s*.86,cs=[[-1.54,.12,z],[-1.36,.055,z],[.05,.055,z],[1.61,.055,z],[1.92,.10,z],[2.13,.23,z],[2.20,.32,z]];
      tube(p('patins'),loin?[cs[0],cs[1],cs[2],cs[3],cs[5]]:cs,Array(loin?5:7).fill(.055),loin?4:12,[0,0,1]);
      for(const x of [-.70,1.28])barre(p('patins'),[x,.98,s*.49],[x,.10,z],.047,m);
      if(!loin)for(const x of [-.70,1.28])barre(p('details'),[x-.13,.056,z],[x+.13,.056,z],.056,8);
    }
    if(!loin)for(const x of [-.70,1.28])barre(p('patins'),[x,.98,-.49],[x,.98,.49],.045,10);
    // Mât, tête de rotor, pales à profil cambré et épaisseur décroissante.
    barre(p('alu'),[-.40,1.97,0],[-.40,2.96,0],.070,m,.052);
    barre(p('alu'),[-.40,2.87,-.23],[-.40,2.87,.23],.078,m);
    if(!loin)for(const s of [-1,1]){barre(p('alu'),[-.55,2.57,s*.12],[-.40,2.91,s*.22],.018,6);barre(p('details'),[-.40,2.72,s*.15],[-.40,2.91,s*.15],.024,6);}
    const angle=((g>>>0)%181-90)*Math.PI/180, ca=Math.cos(angle),sa=Math.sin(angle);
    const pivot=[-.40,2.93,0], turn=v=>{const x=v[0]-pivot[0],z=v[2];return [pivot[0]+x*ca-z*sa,v[1],x*sa+z*ca];};
    const rotor=(k,s)=>{const start=p(k).tri.length;for(const sign of [-1,1])pale(p(k),s.map(v=>[v[0],v[1],sign*v[2],v[3],v[4],v[5]*sign]),loin?4:12);const q=p(k);for(let i=start;i<q.tri.length;i++)q.tri[i]=q.tri[i].map((v,j)=>j<3?turn(v):[v[0]*ca-v[2]*sa,v[1],v[0]*sa+v[2]*ca]);};
    rotor('rotor',profil([[-.40,2.94,.18,.105,.032,.05],[-.40,2.94,.42,.13,.027,.05],[-.43,2.95,.85,.155,.019,.08],[-.48,2.93,2.40,.147,.015,.07],[-.53,2.90,4.14,.122,.012,.06],[-.56,2.89,4.23,.10,.010,.06]],[0,2,5]));
    rotor('bouts',[[-.56,2.89,4.23,.10,.010,.06],[-.59,2.884,4.42,.09,.009,.06],[-.61,2.88,4.50,.035,.006,.06]]);
    // Rotor anticouple latéral, deux pales minces, longueur hors tout 9 m.
    barre(p('alu'),[-5.55,1.93,-.12],[-5.55,1.93,.27],.065,m);
    for(const s of [-1,1])coque(p('rotor-queue'),[[-5.55+s*.10,1.93+s*.065,.27,.075,.025],[-5.55+s*.36,1.93+s*.24,.27,.088,.019],[-5.55+s*.60,1.93+s*.40,.27,.038,.010]],loin?4:10);
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
