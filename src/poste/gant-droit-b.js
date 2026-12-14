(function(B){'use strict';B.poste=B.poste||{};
  const NOM='gant-droit-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Repere anatomique : u vers les phalanges, v du petit doigt vers l'index,
  // w vers l'avant du volant. Axe de la jante parallele a v, rayon 13 mm.
  // Transformation directe (sans miroir) vers x avant, y haut, z droite.
  const monde=p=>[p[2],p[1],-p[0]];
  const palette={cuir:[28,[.50,.36,.24]], doigts:[28,[.47,.325,.215]],
    pouce:[28,[.53,.379,.254]], paume:[28,[.343,.235,.153]],
    ourlet:[28,[.389,.268,.177]], fil:[29.125,[.62,.49,.35]],
    surpiqure:[29.125,[.262,.172,.105]], rouge:[28,[.37,.024,.018]],
    tranche:[28,[.207,.128,.077]]};
  // Interpolation cubique des sections, rayons bornes pour ne jamais retourner
  // le tube. Chaque section a deux rayons (largeur et epaisseur).
  function profil(c,t){const j=Math.min(c.length-2,Math.floor(t*(c.length-1)));
    const f=t*(c.length-1)-j, a=c[Math.max(0,j-1)], b=c[j], d=c[j+1], e=c[Math.min(c.length-1,j+2)];
    return b.map((v,k)=>{const q=.5*((2*v)+(-a[k]+d[k])*f+(2*a[k]-5*v+4*d[k]-e[k])*f*f+(-a[k]+3*v-3*d[k]+e[k])*f*f*f);
      return k<3?q:Math.max(.00012,q);});}
  function section(c,t){const q=profil(c,t), a=profil(c,Math.max(0,t-.0005)),b=profil(c,Math.min(1,t+.0005));
    const d=unit(sub(b.slice(0,3),a.slice(0,3))), v=unit(sub([0,1,0],mul(d,d[1]))), w=cross(d,v);
    return {p:q.slice(0,3),d,v,w,rv:q[3],rw:q[4]};}
  function surface(c,t,a,phase,plis){const s=section(c,t),
    // Plis comprimes autour de l'articulation, amplitude et phase non periodiques.
    ride=plis*Math.sin(Math.PI*t)*(.44*Math.sin(22*t+phase+1.6*Math.cos(a))+.31*Math.sin(41*t-1.3*a+phase)+.19*Math.sin(67*t+2*a));
    const dos=Math.max(0,-Math.sin(a));
    const pli=plis*dos*(.76*Math.exp(-Math.pow((t-.26-.05*Math.cos(a))/.052,2))-.64*Math.exp(-Math.pow((t-.36+.045*Math.cos(a))/.045,2))+.72*Math.exp(-Math.pow((t-.48-.06*Math.cos(a))/.068,2))-.38*Math.exp(-Math.pow((t-.60+.03*Math.cos(a))/.039,2)));
    const k=1+ride*(.45+.55*Math.abs(Math.sin(a)))+pli+.035*Math.sin(3*a+phase+t*4)*Math.sin(Math.PI*t);
    return add(s.p,add(mul(s.v,s.rv*Math.cos(a)*k),mul(s.w,s.rw*Math.sin(a)*k)));}
  function mesh(piece,p,f){p=p.map(monde);let volume=0;for(const [a,b,c] of f)volume+=dot(p[a],cross(p[b],p[c]));
    if(volume<0)f=f.map(([a,b,c])=>[a,c,b]);const n=p.map(()=>[0,0,0]);
    const fn=f.map(ids=>{const [a,b,c]=ids.map(i=>p[i]),v=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),w=sub(p[ids[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(v,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}return v;});
    const nn=n.map(unit);f.forEach((ids,i)=>piece.tri.push([...ids.map(j=>p[j]),...ids.map(j=>dot(nn[j],fn[i])>1e-6?nn[j]:fn[i])]));}
  function tube(piece,c,anneaux,cotes,phase=0,plis=0){const p=[],f=[];
    for(let i=0;i<anneaux;i++){const t=i/(anneaux-1);for(let j=0;j<cotes;j++)p.push(surface(c,t,j*TAU/cotes,phase,plis));}
    for(let i=0;i<anneaux-1;i++)for(let j=0;j<cotes;j++){const a=i*cotes+j,b=i*cotes+(j+1)%cotes;f.push([a,b,b+cotes],[a,b+cotes,a+cotes]);}
    const first=p.length,last=first+1;p.push(c[0].slice(0,3),c[c.length-1].slice(0,3));
    for(let j=0;j<cotes;j++){const k=(j+1)%cotes,a=(anneaux-1)*cotes;f.push([first,k,j],[last,a+j,a+k]);}mesh(piece,p,f);}
  function cordon(piece,points,r,n,cotes){tube(piece,points.map(p=>[...p,r,r]),n,cotes);}
  function decal(c,t,a,phase,plis,r){const p=surface(c,t,a,phase,plis),s=section(c,t);return add(p,mul(unit(sub(p,s.p)),r));}
  function surMaillage(c,t,a,phase,plis,n,m,relief){
    const u=t*(n-1),i=Math.min(n-2,Math.floor(u)),f=u-i;
    const v=((a%TAU+TAU)%TAU)*m/TAU,j=Math.floor(v),g=v-j;
    const p=(di,dj)=>surface(c,(i+di)/(n-1),(j+dj)%m*TAU/m,phase,plis);
    const A=p(0,0),D=p(1,1),B=f<g?p(0,1):p(1,0);
    const q=add(add(mul(A,1-Math.max(f,g)),mul(D,Math.min(f,g))),mul(B,Math.abs(f-g)));
    return add(q,mul(unit(sub(q,section(c,t).p)),relief));}
  function couture(piece,c,t0,t1,a,phase,plis,r,n,cotes,nt,mt){const pts=[];
    for(let i=0;i<n;i++){const t=t0+(t1-t0)*i/(n-1);
      pts.push(surMaillage(c,t,a+.045*Math.sin(t*12+phase),phase,plis,nt,mt,r*.65));}cordon(piece,pts,r,n,cotes);}
  B.poste[NOM]={placement:{recul:[0,0],pas:.25,souplesse:0,rayon:.17,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
    const pieces=[],index=Object.create(null),piece=k=>{if(!index[k]){const [mat,couleur]=palette[k];index[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(index[k]);}return index[k];};
    const phase=r()*TAU, variation=(r()-.5)*.003;
    const main=[[-.012,-.033,-.027,.027,.013],[.003,-.028,-.027,.029,.014],[.028,-.019,-.025,.035,.015],[.056,-.006,-.024,.041,.016],[.080,.001,-.023,.043,.013],[.096,.001,-.020,.035,.009],[.103,.001,-.018,.017,.004]];
    tube(piece('cuir'),main,loin?7:19,loin?10:20,phase,.14);
    // Manchette ouverte visuellement par un retour de cuir, bande rouge distincte.
    const cuff=[[-.022,-.037,-.029,.031,.016],[-.018,-.035,-.028,.033,.017],[-.002,-.030,-.027,.031,.016],[.004,-.027,-.027,.030,.015]];
    function manchette(piece,t0,t1,n,cotes,hausse,ep){const p=[],f=[];
      for(let k=0;k<2;k++)for(let i=0;i<n;i++)for(let j=0;j<cotes;j++){
        const t=t0+(t1-t0)*i/(n-1),a=j*TAU/cotes;
        p.push(decal(cuff,t,a,phase+.8,.025,hausse-(k?ep:0)));}
      const m=n*cotes;
      for(let i=0;i<n-1;i++)for(let j=0;j<cotes;j++){const a=i*cotes+j,b=i*cotes+(j+1)%cotes;
        f.push([a,b,b+cotes],[a,b+cotes,a+cotes],[m+a,m+b+cotes,m+b],[m+a,m+a+cotes,m+b+cotes]);}
      for(let j=0;j<cotes;j++){const k=(j+1)%cotes,a=(n-1)*cotes+j,b=(n-1)*cotes+k;
        f.push([j,m+j,m+k],[j,m+k,k],[a,b,m+b],[a,m+b,m+a]);}mesh(piece,p,f);}
    manchette(piece('ourlet'),0,1,loin?3:6,loin?8:16,0,.002);
    manchette(piece('rouge'),.24,.74,loin?2:4,loin?8:16,.0008,.0012);
    // Renfort de paume : cuir plus sombre, bord arrondi, plaque non rectangulaire.
    const patch=[[.021,-.025,-.012,.011,.002],[.032,-.017,-.009,.022,.003],[.052,-.010,-.008,.032,.004],[.072,-.002,-.010,.029,.004],[.088,.001,-.011,.020,.003],[.094,.005,-.012,.006,.001]];
    tube(piece('paume'),patch,loin?5:10,loin?8:14,phase+2,.04);
    const digits=[[-.033,.0088,-.012,-.006],[-.011,.0102,.000,.000],[.011,.0105,.003,.002],[.033,.0097,-.002,.004]];
    digits.forEach(([v,rad,du,dw],i)=>{const p=phase+i*1.78, dv=(r()-.5)*.002, shift=variation+(r()-.5)*.002;
      const c=[[.068,v+dv,-.026,rad*.86,rad*.92],[.087+du*.4,v+dv,-.025+dw*.25,rad,rad],[.108+du+shift,v+dv,-.019+dw*.4,rad,rad*.98],[.124+du+shift,v+dv*.7,-.006+dw*.5,rad*.97,rad*.96],[.128+du+shift,v+dv*.5,.010+dw*.65,rad*.94,rad*.90],[.119+du*.55,v+dv+.001,.026+dw,rad*.91,rad*.88],[.104+du*.35,v+dv+.002,.033+dw,rad*.82,rad*.78],[.094+du*.2,v+dv+.0025,.030+dw,rad*.49,rad*.48],[.091+du*.2,v+dv+.0028,.027+dw,rad*.15,rad*.14]];
      tube(piece('doigts'),c,loin?7:21,loin?8:14,p,loin?.025:.115);
      if(!loin){for(const a of [.13,.40])couture(piece(a<.2?'surpiqure':'fil'),c,.22,.85,a,p,.115,.00048,10,4,21,14);
        // Deux plis transversaux courts, jamais un anneau complet.
        for(const t of [.43+(r()-.5)*.05,.65+(r()-.5)*.05]){const pts=[];for(let k=0;k<6;k++)pts.push(decal(c,t+.012*Math.sin(k*.8+p),-2.6+k*.32,p,.115,.00008));cordon(piece('ourlet'),pts,.00042,6,4);}}
    });
    // Pouce oppose, rabattu devant l'index. Le coussinet est plus large que les doigts.
    const thumb=[[.021,.010,-.024,.011,.010],[.034,.029,-.016,.014,.011],[.050,.043,.001,.013,.012],[.064,.047,.018,.012,.011],[.080,.039,.036,.011,.010],[.097,.027,.042,.010,.009],[.108,.018,.040,.007,.006],[.112,.014,.037,.002,.002]];
    tube(piece('pouce'),thumb,loin?8:20,loin?8:14,phase+1.4,.09);
    if(!loin){for(const a of [-.50,-.22])couture(piece(a<-.3?'surpiqure':'fil'),thumb,.15,.86,a,phase+1.4,.09,.00052,12,4,20,14);
      for(const a of [-.70,-.83,-2.30,-2.44])couture(piece(a===-.70||a===-2.30?'surpiqure':'fil'),main,.15,.81,a,phase,.14,.00047,14,4,19,20);
      for(const a of [.12,2.95])couture(piece('tranche'),patch,.13,.85,a,phase+2,.04,.00055,10,4,10,14);
      // Points de fil decales sur le dos, chacun a sa longueur et sa tension.
      for(let i=0;i<13;i++){const t=.21+i*.044+(r()-.5)*.009,a=-1.52+(r()-.5)*.07;
        const p=surMaillage(main,t,a,phase,.14,19,20,.00025),q=surMaillage(main,t+.018+r()*.006,a+.025,phase,.14,19,20,.00025);cordon(piece('fil'),[p,q],.00039,2,4);}}
    if(!loin){ // Empiecement rouge etroit, applique sur la tranche exterieure du gant.
      const p=[],f=[],n=7,m=4;
      for(let k=0;k<2;k++)for(let i=0;i<n;i++)for(let j=0;j<m;j++){
        const t=.14+.36*i/(n-1),a=-.19+(j/(m-1)-.5)*(.13+.29*Math.sin(Math.PI*i/(n-1)));
        p.push(surMaillage(main,t,a,phase,.14,19,20,k?-.0003:.001));}
      const N=n*m;
      for(let i=0;i<n-1;i++)for(let j=0;j<m-1;j++){const a=i*m+j,b=a+1;f.push([a,b,b+m],[a,b+m,a+m],[N+a,N+b+m,N+b],[N+a,N+a+m,N+b+m]);}
      const bord=[];for(let j=0;j<m;j++)bord.push(j);for(let i=1;i<n;i++)bord.push(i*m+m-1);
      for(let j=m-2;j>=0;j--)bord.push((n-1)*m+j);for(let i=n-2;i>0;i--)bord.push(i*m);
      for(let i=0;i<bord.length;i++){const a=bord[i],b=bord[(i+1)%bord.length];f.push([a,N+a,N+b],[a,N+b,b]);}mesh(piece('rouge'),p,f);
    }
    // La piece est livree seule, sans morceau de volant. Appui local y=0.
    let bas=Infinity;for(const p of pieces)for(const t of p.tri)for(let k=0;k<3;k++)bas=Math.min(bas,t[k][1]);
    const vus=new Set();for(const p of pieces)for(const t of p.tri)for(let k=0;k<3;k++)if(!vus.has(t[k])){vus.add(t[k]);t[k][1]-=bas;}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
