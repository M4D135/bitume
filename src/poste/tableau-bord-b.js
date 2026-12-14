(function(B){'use strict';B.poste=B.poste||{};
  const NOM='tableau-bord-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Soudure des sommets par position ; lissage angulaire sans modifier les plis francs.
  function maillage(piece,p,f){
    const normals=new Map(), cle=v=>v.map(x=>Math.round(x*1e10)).join(',');
    const faces=f.map(t=>{const a=p[t[0]],b=p[t[1]],c=p[t[2]],n=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){const v=p[t[j]],u=sub(p[t[(j+1)%3]],v),w=sub(p[t[(j+2)%3]],v),k=cle(v);
        const angle=Math.atan2(Math.hypot(...cross(u,w)),dot(u,w));
        normals.set(k,add(normals.get(k)||[0,0,0],mul(n,angle)));}return n;});
    f.forEach((t,i)=>{const vs=t.map(j=>p[j]),ns=vs.map(v=>{const n=unit(normals.get(cle(v)));return dot(n,faces[i])>.035?n:faces[i];});piece.tri.push([...vs,...ns]);});
  }
  function quad(f,a,b,c,d,inv=false){if(inv)f.push([a,c,b],[a,d,c]);else f.push([a,b,c],[a,c,d]);}
  // Corps de révolution autour d'un axe arbitraire, fermé aux deux bouts.
  function lathe(piece,base,axe,profil,n,phase){
    const u=unit(axe),v=unit(cross(Math.abs(u[1])<.9?[0,1,0]:[0,0,1],u)),w=cross(u,v),p=[],f=[];
    for(const [h,r] of profil)for(let i=0;i<n;i++){const a=phase+i*TAU/n;p.push(add(add(base,mul(u,h)),add(mul(v,r*Math.cos(a)),mul(w,r*Math.sin(a)))));}
    for(let k=0;k<profil.length-1;k++)for(let i=0;i<n;i++){const j=(i+1)%n,a=k*n+i,b=k*n+j;quad(f,a,b,b+n,a+n);}
    const a=p.length,b=a+1,fin=(profil.length-1)*n;p.push(add(base,mul(u,profil[0][0])),add(base,mul(u,profil[profil.length-1][0])));
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([a,j,i],[b,fin+i,fin+j]);}maillage(piece,p,f);
  }
  // Ruban mince fermé, en surface. L'ordre des sommets est anti-horaire vu du pilote.
  function ruban(piece,a,b,largeur,face,hauteur){
    const dy=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dy,dz),u=[dz/l*largeur/2,-dy/l*largeur/2];
    const yz=[add(a,u),add(b,u),sub(b,u),sub(a,u)];
    const p=[];for(const h of [hauteur,hauteur-.000045])for(const [y,z] of yz)p.push([face(y,z)-h,y,z]);
    const f=[];quad(f,0,1,2,3,true);quad(f,4,7,6,5,true);for(let i=0;i<4;i++){const j=(i+1)%4;quad(f,i,i+4,j+4,j,true);}maillage(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.60,souplesse:0,rayon:.28,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=alea(seed(o.graine)),phase=r()*TAU;
      const pieces=[],piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const panneau=piece('panneau',7.375,[.018,.017,.016]),bord=piece('bord-roule',7.375,[.026,.024,.021]);
      const vis=piece('vis',1.125,[.28,.25,.21]),rainure=loin?null:piece('fentes',7,[.008,.007,.006]);
      const bagues=piece('bagues',1.125,[.18,.17,.15]),leviers=piece('bascules',1.25,[.32,.30,.27]);
      const fissures=loin?null:piece('craquelures',7,[.010,.009,.008]),patine=loin?null:piece('patine',7.375,[.025,.023,.020]);
      const bas=z=>.005+.005*Math.pow(z/.271,2)+.0012*Math.sin(z*29+phase);
      const haut=z=>.153-.019*Math.pow(z/.271,2)+.003*Math.sin(z*16+.4)+.0015*Math.cos(z*29+phase);
      const face=(y,z)=>-.012+.021*Math.pow(z/.271,2)+.028*(y-.075)+.0012*Math.sin(z*22+phase)*Math.cos(y*18);
      const coupures=[-.271,-.101,.084,.271],trous=[{y:.082,z:-.176,r:.0285},{y:.084,z:-.012,r:.056},{y:.086,z:.144,r:.028}];
      // Les trois cellules partagent les mêmes coutures : une seule coque perforée.
      const n=loin?3:9,p=[],f=[],perimetre=[];
      const ext=(z,t)=>{const y=bas(z)+(haut(z)-bas(z))*t;return [y,z-Math.sign(z)*.007*Math.pow(Math.abs(z/.271),14)*Math.pow(Math.abs(t-.5)*2,6)];};
      for(let c=0;c<3;c++){
        const l=coupures[c],d=coupures[c+1],h=trous[c],yz=[];
        for(let i=0;i<n;i++)yz.push(ext(l+(d-l)*i/n,0));
        for(let i=0;i<n;i++)yz.push(ext(d,i/n));
        for(let i=0;i<n;i++)yz.push(ext(d-(d-l)*i/n,1));
        for(let i=0;i<n;i++)yz.push(ext(l,1-i/n));
        // Calcul identique aux jonctions, quel que soit le sens de parcours.
        for(const v of yz)for(let i=0;i<2;i++)v[i]=Math.round(v[i]*1e10)/1e10;
        const m=yz.length,k=p.length,anneau=(v,radius)=>{const [y,z]=v,dy=y-h.y,dz=z-h.z,s=radius/Math.hypot(dy,dz);return [h.y+dy*s,h.z+dz*s];};
        const ouverture=yz.map(v=>anneau(v,h.r)),chanfrein=yz.map(v=>anneau(v,h.r+.0026));
        const rings=loin?[[yz,0],[ouverture,0],[ouverture,.007],[yz,.007]]:[[yz,0],[chanfrein,0],[ouverture,.0026],[ouverture,.007],[yz,.007]];
        for(const [ring,offset] of rings)for(const [y,z] of ring)p.push([face(y,z)+offset,y,z]);
        const last=k+(rings.length-1)*m;
        for(let i=0;i<m;i++){
          const j=(i+1)%m;
          for(let a=0;a<rings.length-1;a++)quad(f,k+a*m+i,k+a*m+j,k+(a+1)*m+j,k+(a+1)*m+i);
          const externe=i<n||(i>=2*n&&i<3*n)||(c===0&&i>=3*n)||(c===2&&i>=n&&i<2*n);
          if(externe)quad(f,k+i,last+i,last+j,k+j);
        }
        // L'ordre du périmètre est recomposé après les cellules.
        perimetre.push(yz);
      }
      maillage(panneau,p,f);
      // Normales analytiques sur les larges faces, indépendantes du chanfrein.
      const normale=(y,z,sens)=>{const e=.00001;return unit([sens,-sens*(face(y+e,z)-face(y-e,z))/(2*e),-sens*(face(y,z+e)-face(y,z-e))/(2*e)]);};
      const surface=[];
      for(const t of panneau.tri){
        const v=t.slice(0,3),decalages=v.map(([x,y,z])=>x-face(y,z));
        const devant=decalages.every(d=>Math.abs(d)<1e-8),derriere=decalages.every(d=>Math.abs(d-.007)<1e-8);
        if(devant||derriere){for(let j=0;j<3;j++)t[3+j]=normale(v[j][1],v[j][2],devant?-1:1);if(devant)surface.push(v);}
      }
      // Projection sur le vrai maillage, plutôt que sur la fonction courbe théorique.
      const peau=(y,z)=>{for(const [a,b,c] of surface){
        const dy=b[1]-a[1],dz=b[2]-a[2],ey=c[1]-a[1],ez=c[2]-a[2],d=dy*ez-dz*ey;
        const u=((y-a[1])*ez-(z-a[2])*ey)/d,v=(dy*(z-a[2])-dz*(y-a[1]))/d;
        if(u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8)return a[0]+u*(b[0]-a[0])+v*(c[0]-a[0]);
      }return face(y,z);};
      // Ourlet roulé autour de la coque : section elliptique irrégulière très discrète.
      const contour=[];for(let c=0;c<3;c++)contour.push(...perimetre[c].slice(0,n));
      contour.push(...perimetre[2].slice(n,2*n));for(let c=2;c>=0;c--)contour.push(...perimetre[c].slice(2*n,3*n));
      contour.push(...perimetre[0].slice(3*n));
      const pr=[],fr=[],m=contour.length,s=loin?4:7;
      for(let i=0;i<m;i++){
        const [y,z]=contour[i],avant=contour[(i+m-1)%m],apres=contour[(i+1)%m],dy=apres[0]-avant[0],dz=apres[1]-avant[1],l=Math.hypot(dy,dz);
        const ny=-dz/l,nz=dy/l,rayon=.0036*(1+.045*Math.sin(i*.47+phase)+.025*Math.cos(i*.91+phase*1.6));
        for(let j=0;j<s;j++){const a=j*TAU/s;pr.push([face(y,z)+.003+.0048*Math.cos(a),y+ny*rayon*Math.sin(a),z+nz*rayon*Math.sin(a)]);}
      }
      for(let i=0;i<m;i++)for(let j=0;j<s;j++){const a=i*s+j,b=i*s+(j+1)%s,c=((i+1)%m)*s+(j+1)%s,d=((i+1)%m)*s+j;quad(fr,a,b,c,d,true);}
      maillage(bord,pr,fr);
      const points=[[.025,-.248],[.116,-.246],[.020,-.087],[.134,-.085],[.020,.082],[.132,.081],[.026,.246],[.114,.246]];
      for(let i=0;i<points.length;i++){
        const [yy,zz]=points[i],y=yy+(r()-.5)*.0015,z=zz+(r()-.5)*.002,rr=.0037+(r()-.5)*.0004,a=r()*TAU;
        lathe(vis,[peau(y,z)+.0004,y,z],[-1,0,0],loin?[[0,rr],[.0018,rr*.83]]:[[0,rr],[.001,rr],[.0024,rr*.77]],loin?5:12,a);
        if(!loin){const v=[Math.cos(a)*rr*.68,Math.sin(a)*rr*.68];ruban(rainure,sub([y,z],v),add([y,z],v),.00065,()=>peau(y,z)+.0004,.00243);}
      }
      for(let i=0;i<2;i++){
        const y=.051+i*.048+(r()-.5)*.003,z=.213+i*.012+(r()-.5)*.002,x=peau(y,z);
        lathe(bagues,[x+.0001,y,z],[-1,0,0],loin?[[0,.007],[.003,.0056]]:[[0,.007],[.001,.007],[.0025,.0056],[.004,.0056]],loin?5:12,.2+i*.42);
        const axe=unit([-1,i?.68:-.40,i?.29:-.21]);
        lathe(leviers,[x-.002,y,z],axe,loin?[[0,.0029],[.014,.0021]]:[[0,.0034],[.003,.003],[.010,.002],[.014,.0026],[.016,.0024]],loin?4:9,.3+i*.72);
      }
      if(!loin){
        // Craquelures irrégulières et discontinues, jamais sur une ouverture ni sur un organe.
        const libre=([y,z])=>y>bas(z)+.008&&y<haut(z)-.008&&z>-.259&&z<.259&&trous.every(h=>Math.hypot(y-h.y,z-h.z)>h.r+.006)&&points.every(([a,b])=>Math.hypot(y-a,z-b)>.009)&&!(z>.195&&y>.035&&y<.113);
        let segments=0;
        for(let i=0;i<100&&segments<110;i++){
          let a=[.019+r()*.12,-.253+((i*.61803398875+r()*.09)%1)*.506];if(!libre(a))continue;
          let angle=r()*TAU;for(let j=0;j<3&&segments<110;j++){
            angle+=(r()-.5)*1.8;const l=.0025+r()*.005,b=add(a,[l*Math.sin(angle),l*Math.cos(angle)]);
            if(!libre(b)||!libre(mix(a,b,.5)))break;
            ruban(j===2&&i%3===0?patine:fissures,a,b,.00023+r()*.00025,peau,.00017+r()*.000035);a=b;segments++;
          }
        }
      }
      // Origine au sol, sans modifier la largeur nominale ni la profondeur relative.
      const y0=Math.min(...bord.tri.flatMap(t=>t.slice(0,3).map(v=>v[1])));
      const vus=new Set();for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))if(!vus.has(v)){v[1]-=y0;vus.add(v);}
      return pieces.filter(p=>p.tri.length);
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
