(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 226;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // L'axe de roue est z. Profil (rayon, z), écrasement à pression nulle.
  function point(a,r,z,plat=true){
    const c=Math.cos(a), s=Math.sin(a), f=plat?Math.max(0,-c):0;
    const e=Math.max(0,Math.min(1,(r-.205)/.097));
    return [r*s,.244+r*c*(1-.20*f**4*e),z*(1+.15*f**6*e)];
  }
  // Winding fourni par les surfaces paramétriques ; lissage pondéré par angle.
  // Aux lèvres franches, on ne mélange pas une normale opposée à la face.
  function mesh(piece,p,faces){
    const ns=p.map(()=>[0,0,0]), fn=[];
    for(const f of faces){
      const n=unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])));fn.push(n);
      for(let j=0;j<3;j++){
        const u=sub(p[f[(j+1)%3]],p[f[j]]),v=sub(p[f[(j+2)%3]],p[f[j]]);
        ns[f[j]]=add(ns[f[j]],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    for(let i=0;i<faces.length;i++){
      const f=faces[i], n=fn[i];
      piece.tri.push([...f.map(j=>p[j]),...f.map(j=>{const s=ns[j],l=Math.hypot(...s);return l>1e-12&&dot(s,n)/l>.15?unit(s):n.slice();})]);
    }
  }
  const quad=(f,a,b,c,d)=>f.push([a,b,c],[a,c,d]);
  // Section annulaire ordonnée CCW (rayon, z), ouverte seulement dans l'angle de coupure.
  function sweep(piece,angles,profile,closed,plat,capPairs){
    const p=[],f=[],m=profile.length,n=angles.length;
    for(const a of angles)for(const [r,z] of profile)p.push(point(a,r,z,plat));
    for(let i=0;i<(closed?n:n-1);i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=i*m+(j+1)%m,k=((i+1)%n)*m;
      quad(f,a,b,k+(j+1)%m,k+j);
    }
    if(!closed){
      const k=(n-1)*m;
      if(capPairs){ // le profil en U est fermé par une bande, jamais par un disque plein
        const h=m/2;
        for(let j=0;j<h-1;j++){
          quad(f,j,m-1-j,m-2-j,j+1);
          quad(f,k+j,k+j+1,k+m-2-j,k+m-1-j);
        }
      }else for(let j=1;j<m-1;j++)f.push([0,j+1,j],[k,k+j,k+j+1]);
    }
    mesh(piece,p,f);
  }
  // Prisme mince à section quadrangulaire. Orientation ajustée par volume signé.
  function ribbon(piece,rows){
    const p=rows.flat(),f=[];
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<4;j++)quad(f,4*i+j,4*i+(j+1)%4,4*(i+1)+(j+1)%4,4*(i+1)+j);
    quad(f,0,3,2,1);const k=p.length-4;quad(f,k,k+1,k+2,k+3);
    const vol=f.reduce((s,[a,b,c])=>s+dot(p[a],cross(p[b],p[c])),0);
    if(vol<0)for(const t of f)[t[1],t[2]]=[t[2],t[1]];
    mesh(piece,p,f);
  }
  function cord(piece,a,b,r){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[2])<.9?[0,0,1]:[0,1,0])),v=cross(w,u);
    const p=[a,b];for(let i=0;i<3;i++){const t=TAU*i/3;p.push(add(mix(a,b,.30),add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}
    const f=[];for(let i=0;i<3;i++)f.push([0,2+(i+1)%3,2+i],[1,2+i,2+(i+1)%3]);mesh(piece,p,f);
  }
  B.poste['pneu-degrade']={
    placement:{recul:[.4,1.2],pas:1.0,souplesse:0,rayon:.34,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-pneu-degrade-'+nom,tri:[],mat,couleur,groupe:'pneu-degrade'};pieces.push(p);return p;};
      const gomme=piece('gomme-affaissee',7.25,[.022,.023,.024]);
      const jante=piece('jante-devoilee',1.125,[.38,.40,.42]);
      const flap=piece('lambeau',7.25,[.028,.027,.026]);
      const textile=piece('carcasse-textile',29.125,[.72,.69,.60]);
      // 100 mm d'arc à R=300 mm, ouverture décalée de quelques degrés par graine.
      const debut=.95+.17*r(),fin=debut+.1/.30;
      const outer=loin?[[.195,-.086],[.302,-.090],[.302,.090],[.195,.086]]:
        [[.195,-.086],[.225,-.107],[.281,-.105],[.302,-.075],[.302,.075],[.281,.105],[.225,.107],[.195,.086]];
      const inner=loin?[[.190,-.079],[.285,-.078],[.285,.078],[.190,.079]]:
        [[.190,-.079],[.222,-.101],[.273,-.094],[.287,-.067],[.287,.067],[.273,.094],[.222,.101],[.190,.079]];
      const angles=Array.from({length:(loin?10:36)+1},(_,i)=>fin+(TAU+debut-fin)*i/(loin?10:36));
      sweep(gomme,angles,outer.concat(inner.slice().reverse()),false,true,true);
      // Le barillet creux et ses rebords restent parfaitement circulaires.
      const rim=loin?[[.160,-.116],[.218,-.116],[.218,.116],[.160,.116]]:
        [[.160,-.112],[.212,-.120],[.218,-.110],[.205,-.095],[.205,.095],[.218,.110],[.212,.120],[.160,.112]];
      const nr=loin?10:28;
      sweep(jante,Array.from({length:nr},(_,i)=>TAU*i/nr),rim,true,false,false);
      // Lèvres de carcasse textile sur les deux bords de coupe, en volume.
      for(const [a,s] of [[debut,1],[fin,-1]]){
        const bandes=loin?[[1,2]]:[[2,3],[3,4],[4,5]];
        for(const [i,j] of bandes){
          const a0=mix(outer[i],outer[j],.025),a1=mix(outer[i],outer[j],.975),b0=mix(inner[i],inner[j],.025),b1=mix(inner[i],inner[j],.975);
          const q=[mix(a0,b0,.18),mix(a1,b1,.18),mix(a1,b1,.82),mix(a0,b0,.82)];
          sweep(textile,s>0?[a,a+.006]:[a-.006,a],q,false,true,false);
        }
      }
      // Lambeau accroché à la lèvre, vrillé vers l'extérieur et retombant sous son poids.
      const rows=[],n=loin?2:5;
      for(let i=0;i<=n;i++){
        const t=i/n,a=debut+.27*t, w=1-.27*t+.05*Math.sin(t*7);
        const row=[];
        for(const [q,d] of [[-1,0],[1,0],[1,-.005],[-1,-.005]]){
          const z=.069+.036*w*q+.078*t*t;
          const p=point(a,.303-.035*t*t+d,z);
          p[1]-=.093*t*t+.014*q*t*t;p[0]+=.012*q*t*t;
          row.push(p);
        }
        rows.push(row);
      }
      ribbon(flap,rows);
      if(!loin){
        const tread=piece('paves-uses',7.25,[.031,.030,.029]);
        // Deux files de pavés bas en chevrons, aucune sculpture sur l'ouverture.
        for(let i=0;i<16;i++)for(const signe of [-1,1]){
          const a=fin+.075+(TAU+debut-fin-.15)*(i+.5)/16, shift=.040*signe;
          const z0=signe*.010,z1=signe*.067, l=.125+.010*r();
          const row=(rad)=>[point(a-l,rad,z0),point(a+l,rad,z0),point(a+l+shift,rad,z1),point(a-l+shift,rad,z1)];
          ribbon(tread,[row(.301),row(.305)]);
        }
        const fibres=piece('fibres-effilochees',29.125,[.85,.82,.74]);
        for(let i=0;i<24;i++){
          const a=i%2?fin:debut,s=i%2?-1:1,z=-.075+.15*(Math.floor(i/2)+.5)/12;
          const p=point(a+s*.003,.294,z),q=point(a+s*(.024+.048*r()),.292-.008*r(),z+.006*(r()-.5));
          cord(fibres,p,q,.00055+.0003*r());
        }
        // Fils apparents au revers du lambeau, courts et irréguliers.
        for(let i=0;i<6;i++){
          const a=mix(rows[4][3],rows[4][2],(i+.5)/6),b=mix(rows[5][3],rows[5][2],(i+.5)/6);
          cord(fibres,a,add(b,[.002,-.002,.001]),.0006);
        }
      }
      // Tous les sommets partagés sont translatés une seule fois : sol exact y=0.
      const pts=new Set();for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++)pts.add(t[i]);
      let sol=Infinity;for(const p of pts)sol=Math.min(sol,p[1]);for(const p of pts)p[1]-=sol;
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
