(function(B){'use strict';B.poste=B.poste||{};
  const NOM='gant-gauche-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function sample(p,t){const n=p.length-1,k=Math.min(n-1,Math.floor(t*n)),s=t*n-k;
    const a=p[Math.max(0,k-1)],b=p[k],c=p[k+1],d=p[Math.min(n,k+2)];
    return b.map((v,i)=>.5*((2*v)+(-a[i]+c[i])*s+(2*a[i]-5*v+4*c[i]-d[i])*s*s+(-a[i]+3*v-3*c[i]+d[i])*s*s*s));}
  // Sections elliptiques dans un repère transporté par la tangente locale.
  // Les deux bouchons sont fermés, même sur les coutures très fines.
  function loft(piece, fn, n, m, ref, relief){
    const p=[],f=[],acc=[];
    const frame=t=>{const s=fn(t),a=fn(Math.max(0,t-.001)),b=fn(Math.min(1,t+.001));
      const w=unit(sub(b.slice(0,3),a.slice(0,3))),u=unit(sub(ref,mul(w,dot(w,ref)))),v=cross(w,u);
      return {c:s.slice(0,3),u,v,rx:s[3],rz:s[4]};};
    const point=(t,a,offset=0)=>{const q=frame(t),r=relief?relief(t,a):1;
      return add(q.c,add(mul(q.u,Math.cos(a)*(q.rx*r+offset)),mul(q.v,Math.sin(a)*(q.rz*r+offset))));};
    for(let i=0;i<=n;i++)for(let j=0;j<m;j++)p.push(point(i/n,j*TAU/m));
    const base=p.length;p.push(fn(0).slice(0,3),fn(1).slice(0,3));
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=i*m+(j+1)%m,c=b+m,d=a+m;f.push([a,b,d],[b,c,d]);}
    for(let j=0;j<m;j++)f.push([base,(j+1)%m,j],[base+1,n*m+j,n*m+(j+1)%m]);
    for(const _ of p)acc.push([0,0,0]);
    const normals=f.map(([a,b,c])=>{const x=cross(sub(p[b],p[a]),sub(p[c],p[a])),q=unit(x);
      for(const i of [a,b,c])acc[i]=add(acc[i],q);return q;});
    const smooth=acc.map(unit);
    for(let i=0;i<f.length;i++){
      const ids=f[i],q=normals[i];piece.tri.push([...ids.map(j=>p[j]),...ids.map(j=>dot(smooth[j],q)>1e-5?smooth[j]:q)]);}
    // Position sur les triangles réels, et non sur la surface idéale : pas de couture flottante.
    return (t,a,offset=0)=>{const u=t*n,i=Math.min(n-1,Math.floor(u)),v=((a%TAU+TAU)%TAU)*m/TAU,j=Math.floor(v),h=u-i,k=v-j;
      const A=p[i*m+j],B=p[i*m+(j+1)%m],D=p[(i+1)*m+j],C=p[(i+1)*m+(j+1)%m];
      const q=h+k<=1?add(A,add(mul(sub(B,A),k),mul(sub(D,A),h))):add(C,add(mul(sub(D,C),1-k),mul(sub(B,C),1-h)));
      return add(q,mul(unit(sub(q,frame(t).c)),offset));};
  }
  const palette={cuir:[28,[.50,.36,.24]],doigts:[28,[.48,.342,.224]],pouce:[28,[.515,.375,.254]],
    manchette:[28,[.45,.31,.20]],rouge:[28,[.34,.026,.018]],passepoil:[28,[.28,.185,.115]],fil:[29.125,[.62,.45,.30]]};
  B.poste[NOM]={placement:{recul:[0,0],pas:.22,souplesse:0,rayon:.14,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const g=seed(o.graine),phase=(g%1009)/1009*TAU, pieces=[],par={};
      const piece=nom=>{if(!par[nom]){const [mat,couleur]=palette[nom];par[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[nom]);}return par[nom];};
      const X=[1,0,0],Y=[0,1,0];
      // Jante virtuelle : cylindre vertical de rayon 13 mm autour de x=z=0.
      // Dos de la main côté pilote (-x), pouce vers l'intérieur (+z).
      const palm=[[-.091,.011,-.051,.012,.026],[-.078,.027,-.045,.016,.030],[-.061,.046,-.036,.017,.035],[-.043,.067,-.029,.017,.036],[-.035,.089,-.025,.016,.031],[-.028,.105,-.027,.011,.021],[-.027,.113,-.028,.004,.008]];
      const p=t=>sample(palm,t);
      const creux=(t,a)=>{const dos=.5-.5*Math.cos(a),pli=t-.025*Math.sin(a+phase);return 1+dos*(.105*Math.exp(-((pli-.23)**2)/.0019)-.105*Math.exp(-((pli-.30)**2)/.0016)+.08*Math.exp(-((pli-.38)**2)/.0018)-.075*Math.exp(-((pli-.45)**2)/.0019))+.034*Math.sin(t*35+a*2+phase)*Math.sin(Math.PI*t);};
      const peau=loft(piece('cuir'),p,loin?4:18,loin?8:16,X,creux);
      // Manchette : extrémité basse au sol, bande rouge réellement volumique.
      const cuff=t=>sample([[-.101,.014,-.055,.013,.030],[-.091,.023,-.051,.016,.034],[-.079,.035,-.045,.017,.034]],t);
      loft(piece('manchette'),cuff,loin?1:5,loin?8:14,X);
      loft(piece('rouge'),t=>{const s=cuff(.16+.48*t);return [s[0],s[1],s[2],s[3]+.0011,s[4]+.0011];},loin?1:3,loin?8:14,X);
      const cordon=(nom,points,r,n,m,ref)=>loft(piece(nom),t=>[...sample(points,t),r,r],n,m,ref);
      // Quatre doigts non parallèles : sections ovales et articulations comprimées.
      for(let i=0;i<4;i++){
        const y=.043+i*.0188, largeur=[.0092,.0103,.0108,.0100][i], prof=[.0085,.0094,.0100,.0093][i];
        const racine=[[-.064,-.037],[-.050,-.033],[-.039,-.030],[-.030,-.027]][i];
        const pts=[[racine[0],y,racine[1]],[racine[0]*.63-.004,y+.001,-.034],[-.014,y+.003,-.022],[.010,y+.004,-.022],[.023,y+.004,-.004],[.018,y+.003,.014],[.005,y+.001,.021]];
        const doigt=t=>{const v=sample(pts,t),et=1-.77*Math.pow(t,12),pli=1-.20*Math.exp(-((t-.45)**2)/.0032)-.18*Math.exp(-((t-.73)**2)/.0032);
          return [...v,largeur*et*pli,prof*et*pli];};
        loft(piece('doigts'),doigt,loin?5:16,loin?6:10,Y,(t,a)=>1+.026*Math.sin(3*a+phase+i)*Math.sin(Math.PI*t));
      }
      // Pouce opposable : passe devant les doigts, sur le bord intérieur du volant.
      const thumb=[[-.062,.056,-.030,.006,.007],[-.051,.065,-.010,.013,.012],[-.036,.079,.010,.013,.012],[-.023,.095,.019,.012,.010],[-.010,.102,.018,.010,.009],[.004,.099,.015,.0025,.0035]];
      const pouce=loft(piece('pouce'),t=>sample(thumb,t),loin?5:13,loin?6:12,X,(t,a)=>1-.12*Math.exp(-((t-.57)**2)/.002)+.025*Math.sin(a*3+phase));
      // Le passepoil suit exactement la surface dorsale ; couture claire décalée.
      const ligne=(fn,a,b,n)=>Array.from({length:n+1},(_,i)=>fn(a+(b-a)*i/n));
      const n=loin?5:14,m=loin?3:5;
      const dos=t=>peau(t,Math.PI+.56-.32*Math.sin(Math.PI*t),.00065);
      cordon('passepoil',ligne(dos,.12,.87,n),.00082,n,m,[0,0,1]);
      if(!loin){
        const points=(fn,a,b,k)=>{for(let i=0;i<k;i++){const t=a+(b-a)*i/k,u=t+(b-a)*.53/k;cordon('fil',[fn(t),fn(u)],.00052,1,4,[0,0,1]);}};
        points(t=>peau(t,Math.PI+.72-.32*Math.sin(Math.PI*t),.00072),.14,.86,15);
        cordon('passepoil',ligne(t=>peau(t,Math.PI-.77+.19*Math.sin(Math.PI*t),.0006),.17,.82,13),.00065,13,5,[0,0,1]);
        points(t=>pouce(t,Math.PI+.30,.00072),.18,.92,7);
      }
      // Recalage rigide : bas du poignet au sol, sans altérer le diamètre de prise.
      let ymin=Infinity;const vus=new Set();for(const q of pieces)for(const tr of q.tri)for(let k=0;k<3;k++)if(!vus.has(tr[k])){vus.add(tr[k]);ymin=Math.min(ymin,tr[k][1]);}
      for(const v of vus)v[1]-=ymin;
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
