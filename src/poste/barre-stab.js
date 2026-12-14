(function(B){'use strict';B.poste=B.poste||{};
  // Barre antiroulis en U, x avant, y haut, z droite. Toutes cotes en m.
  const TAU=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const X=[1,0,0], Y=[0,1,0], Z=[0,0,1];
  function face(p,a,b,c,na,nb,nc){
    if(dot(cross(sub(b,a),sub(c,a)),add(add(na,nb),nc))<0) p.tri.push([a,c,b,na,nc,nb]);
    else p.tri.push([a,b,c,na,nb,nc]);
  }
  function quad(p,a,b,c,d,na,nb=na,nc=na,nd=na){face(p,a,b,c,na,nb,nc);face(p,a,c,d,na,nc,nd);}
  function cercle(n,phase=0){return Array.from({length:n},(_,i)=>[Math.cos(phase+i*TAU/n),Math.sin(phase+i*TAU/n)]);}
  // Profil de revolution: [distance axiale, rayon]. Les anneaux se partagent
  // exactement les sommets; normale issue des bissectrices du profil meridien.
  function revolution(p,origine,axe,u,profil,n,ferme=false){
    const v=cross(axe,u), c=cercle(n), m=profil.length;
    const tangent=(a,b)=>unit([b[0]-a[0],b[1]-a[1]]);
    const centres=profil.map(([h])=>add(origine,mul(axe,h)));
    const rad=c.map(([a,b])=>add(mul(u,a),mul(v,b)));
    const pts=profil.map(([,r],k)=>rad.map(d=>add(centres[k],mul(d,r))));
    const normals=profil.map((q,k)=>{
      const a=(!ferme&&k===0)?tangent(q,profil[1]):tangent(profil[(k+m-1)%m],q);
      const b=(!ferme&&k===m-1)?a:tangent(q,profil[(k+1)%m]);
      const t=unit(add(a,b));
      return rad.map(d=>add(mul(d,t[0]),mul(axe,-t[1])));
    });
    for(let k=0;k<m-(ferme?0:1);k++)for(let i=0;i<n;i++){
      const l=(k+1)%m,j=(i+1)%n;
      quad(p,pts[k][i],pts[k][j],pts[l][j],pts[l][i],normals[k][i],normals[k][j],normals[l][j],normals[l][i]);
    }
    if(!ferme)for(let i=0;i<n;i++){
      const j=(i+1)%n,neg=mul(axe,-1);
      face(p,centres[0],pts[0][j],pts[0][i],neg,neg,neg);
      face(p,centres[m-1],pts[m-1][i],pts[m-1][j],axe,axe,axe);
    }
  }
  function barre(p,loin){
    const n=loin?6:16, s=loin?1:6, r=.01, h=.11, R=.10;
    const chemin=[{c:[.22,h,-.69],t:[-1,0,0]}];
    // Deux coudes tangents au troncon central, sans raccord en onglet.
    for(let i=0;i<=s;i++){
      const a=-Math.PI/2-i*Math.PI/(2*s);
      chemin.push({c:[-.02+R*Math.cos(a),h,-.59+R*Math.sin(a)],t:[Math.sin(a),0,-Math.cos(a)]});
    }
    for(let i=0;i<=s;i++){
      const a=Math.PI-i*Math.PI/(2*s);
      chemin.push({c:[-.02+R*Math.cos(a),h,.59+R*Math.sin(a)],t:[Math.sin(a),0,-Math.cos(a)]});
    }
    chemin.push({c:[.22,h,.69],t:[1,0,0]});
    const rad=chemin.map(({t})=>cercle(n,loin?Math.PI/6:0).map(([a,b])=>add(mul(Y,a),mul(cross(t,Y),b))));
    const pts=chemin.map(({c},k)=>rad[k].map(d=>add(c,mul(d,r))));
    for(let k=0;k<pts.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n;
      quad(p,pts[k][i],pts[k][j],pts[k+1][j],pts[k+1][i],rad[k][i],rad[k][j],rad[k+1][j],rad[k+1][i]);
    }
    const k=pts.length-1;
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      face(p,chemin[0].c,pts[0][j],pts[0][i],X,X,X);
      face(p,chemin[k].c,pts[k][i],pts[k][j],X,X,X);
    }
  }
  function boite(p,c,h){
    for(let a=0;a<3;a++)for(const sens of [-1,1]){
      const b=(a+1)%3,d=(a+2)%3,n=[0,0,0];n[a]=sens;
      const pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{
        const q=c.slice();q[a]+=sens*h[a];q[b]+=u*h[b];q[d]+=v*h[d];return q;
      });quad(p,...pts,n);
    }
  }
  // Bride acier enveloppante: arc supérieur, deux faces axiales, intérieur,
  // extérieur, puis bouchons aux extrémités. Le PU reste visible sur les côtés.
  function bride(p,z){
    const n=14, ri=.0252, re=.030, e=.010, o=[-.12,.11,z];
    const ds=Array.from({length:n+1},(_,i)=>[Math.cos(i*Math.PI/n),Math.sin(i*Math.PI/n),0]);
    const rings=ds.map(d=>[add(add(o,mul(d,ri)),mul(Z,-e)),add(add(o,mul(d,re)),mul(Z,-e)),add(add(o,mul(d,re)),mul(Z,e)),add(add(o,mul(d,ri)),mul(Z,e))]);
    for(let i=0;i<n;i++){
      const a=rings[i],b=rings[i+1],d=ds[i],f=ds[i+1];
      quad(p,a[0],a[1],b[1],b[0],mul(Z,-1));
      quad(p,a[1],a[2],b[2],b[1],d,d,f,f);
      quad(p,a[2],a[3],b[3],b[2],Z);
      quad(p,a[3],a[0],b[0],b[3],mul(d,-1),mul(d,-1),mul(f,-1),mul(f,-1));
    }
    quad(p,...rings[0],mul(Y,-1));quad(p,...rings[n],mul(Y,-1));
  }
  function semence(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  B.poste['barre-stab']={
    placement:{recul:[0,0],pas:1.6,souplesse:0,rayon:.75,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const h=semence(o.graine), usure=((Math.imul(h^0x9e3779b9,0x85ebca6b)>>>0)/4294967296);
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-barre-stab-'+nom,tri:[],mat,couleur,groupe:'barre-stab'};pieces.push(p);return p;};
      const acier=piece('acier-trempe',17,[.045+.015*usure,.050+.015*usure,.055+.015*usure]);
      const pu=piece('silent-blocs',7.375,[.74+.08*usure,.44+.06*usure,.018]);
      const tiges=piece('biellettes',1.125,[.25,.27,.29]);
      barre(acier,loin);
      const profil=loin?[[-.024,.010],[-.024,.025],[.024,.025],[.024,.010]]:
        [[-.025,.010],[-.025,.020],[-.023,.0245],[-.014,.025],[.014,.025],[.023,.0245],[.025,.020],[.025,.010]];
      for(const z of [-.39,.39])revolution(pu,[-.12,.11,z],Z,X,profil,loin?6:16,true);
      for(const z of [-.69,.69]){
        const pr=loin?[[0,.008],[.12,.008]]:[[0,.005],[.004,.011],[.012,.013],[.019,.008],[.025,.0045],[.095,.0045],[.101,.008],[.108,.013],[.116,.011],[.120,.005]];
        revolution(tiges,[.21,0,loin?z:Math.sign(z)*.687],Y,X,pr,loin?6:8);
      }
      if(!loin){
        const brides=piece('brides',1.125,[.21,.23,.24]), boulons=piece('boulonnerie',1.25,[.32,.34,.36]);
        for(const z of [-.39,.39]){
          bride(brides,z);
          for(const s of [-1,1]){
            boite(brides,[-.12+s*.035,.108,z],[.010,.002,.013]);
            revolution(boulons,[-.12+s*.037,.110,z],Y,X,[[0,.006],[.003,.006],[.004,.005]],6);
          }
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
