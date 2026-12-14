(function(B){'use strict';B.poste=B.poste||{};
  // Hêtre commun : écorce tendue, plis de croissance transversaux,
  // collet lobé et mousse sur la face nord (convention locale -z).
  const NOM='tronc-hetre-b', T=2*Math.PI;
  const gauss=x=>Math.exp(-x*x);
  const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  const palette={
    tronc:[26,[.106,.102,.095]], 'tronc-clair':[26,[.114,.110,.102]],
    'tronc-ombre':[26,[.097,.094,.087]], 'tronc-gris':[26,[.108,.107,.101]],
    'tronc-cicatrice':[26,[.075,.064,.055]], 'tronc-levre':[26,[.097,.087,.078]],
    'mousse-sombre':[27,[.035,.043,.023]], 'mousse-olive':[27,[.041,.051,.026]],
    'mousse-claire':[27,[.048,.058,.030]], 'tronc-humide':[26,[.083,.085,.064]]
  };
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 363;
    let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  B.poste[NOM]={placement:{recul:[1.2,8],pas:7.5,souplesse:0,rayon:.57,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), r=rng(s), loin=o.niveau===1;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const teinte={printemps:1.13,ete:.96,automne:1,hiver:.81}[saison];
    const pieces=[], by=Object.create(null);
    function piece(k){if(!by[k]){const [mat,col]=palette[k];by[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:col.map(c=>mat===27?c*teinte:c),groupe:NOM};pieces.push(by[k]);}return by[k];}
    const p0=r()*T,p1=r()*T,p2=r()*T,p3=r()*T;
    const roots=Array.from({length:5},(_,i)=>({a:p0+i*T/5+(r()-.5)*.49,w:.17+.16*r(),h:.105+.09*r(),fall:.24+.31*r()}));
    const scars=[1.31,2.33,3.71].map((y,i)=>({a:p1+i*2.15+(r()-.5)*.64,y:y+(r()-.5)*.22,w:.32+.14*r(),h:.043+.036*r(),d:.004+.004*r(),slant:(r()-.5)*.065}));
    const folds=[.49,.87,1.48,1.85,2.47,2.88,3.30,3.88,4.31,4.77].map(y=>({a:r()*T,y:y+(r()-.5)*.07,w:.45+.85*r(),h:.048+.036*r(),d:.010+.006*r(),slant:(r()-.5)*.09}));
    function centre(y){const t=y/5;return [.100*t*Math.sin(p2)+.043*Math.sin(t*2.8+p3)*Math.sin(Math.PI*t),0,.084*t*Math.cos(p2)+.034*Math.sin(t*3.4+p0)*Math.sin(Math.PI*t)];}
    function radius(a,y){const t=y/5;let v=.275-.035*t+.006*Math.sin(2*a+p0+.5*t)+.0045*Math.sin(3*a+p1-1.6*t)+.0035*Math.sin(5*a+p2+1.9*t)+.004*Math.sin(2.6*y+p3);
      v+=.044*Math.exp(-y/.27);for(const q of roots)v+=q.h*gauss(angle(a-q.a-.12*y)/q.w)*Math.exp(-y/q.fall);
      for(const q of folds){const u=angle(a-q.a), z=(y-q.y-q.slant*u-.014*Math.sin(6*u+p3))/q.h;v+=q.d*gauss(u/q.w)*(gauss(z-1.25)-.72*gauss(z));}
      // Les plis en oeil sont continus dans la peau, pas des sillons verticaux.
      for(const q of scars){const u=angle(a-q.a)/q.w,z=(y-q.y-q.slant*u)/q.h, e=Math.hypot(u,z);v+=q.d*(gauss((e-1)/.32)-.65*gauss(e/.70));}
      v+=.0015*Math.sin(11*a+2.7*y+p0)*Math.sin(17*y+3*a+p2)+.0012*Math.sin(19*a-11*y+p1);
      return v;
    }
    function surface(a,y,off=0){const c=centre(y), v=radius(a,y)+off;return [c[0]+v*Math.cos(a),y,c[2]+v*Math.sin(a)];}
    function tonal(a,y){if(y<.30+.13*Math.cos(4*a+p1)&&Math.abs(angle(a+Math.PI/2))<1.10)return 'tronc-humide';const v=.65*Math.sin(3*a+1.1*y+p0)+.34*Math.sin(7*a-2.7*y+p2)+.38*Math.sin(13*y+3*a+p1)+.20*Math.sin(15*a+17*y+p3);
      return v>.64?'tronc-clair':v<-.66?'tronc-ombre':v>.22?'tronc-gris':'tronc';}
    // Normales partagées entre les plages pigmentées, sans couture de lumière.
    function mesh(p,f){const normals=p.map(()=>[0,0,0]);const faces=f.map(([a,b,c,k])=>{const n=cross(sub(p[b],p[a]),sub(p[c],p[a])), d=unit(n), ids=[a,b,c];for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]),w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));for(let l=0;l<3;l++)normals[i][l]+=d[l]*w;}return {ids,k,d};});
      const smooth=normals.map(unit);for(const {ids,k,d} of faces){piece(k).tri.push([...ids.map(i=>p[i]),...ids.map(i=>dot(smooth[i],d)>1e-5?smooth[i]:d)]);}}
    const ys=loin?[0,.12,.33,.62,.94,1.32,1.78,2.33,2.86,3.42,3.90,4.42,5]:[0,.045,.11,.21,.34,.49,.68,.87,1.08,1.20,1.34,1.48,1.64,1.85,2.05,2.19,2.33,2.47,2.66,2.88,3.10,3.30,3.48,3.61,3.74,3.88,4.09,4.31,4.54,4.77,5];
    const n=loin?12:28, pts=[], faces=[], az=[];
    for(let j=0;j<ys.length;j++)for(let i=0;i<n;i++){
      const a=i*T/n+p3+.055*Math.sin(i*T/n*3+p0)+.019*Math.sin(i*T/n*7+p1), y=ys[j];
      const dy=j===0||j===ys.length-1?0:Math.min(.035,(ys[j]-ys[j-1])*.22,(ys[j+1]-ys[j])*.22)*Math.sin(3*a+2.8*y+p2);
      if(j===0)az.push(a);pts.push(surface(a,y+dy));
    }
    for(let j=0;j<ys.length-1;j++)for(let i=0;i<n;i++){
      const a=j*n+i,b=j*n+(i+1)%n,c=b+n,d=a+n;
      const k=tonal(p3+(i+.5)*T/n,(ys[j]+ys[j+1])*.5);
      if((j+i)%2)faces.push([a,d,b,k],[d,c,b,k]);else faces.push([a,d,c,k],[a,c,b,k]);
    }
    // Caps séparés pour conserver la tangente verticale de l'écorce.
    mesh(pts,faces);
    for(const [j,haut] of [[0,false],[ys.length-1,true]]){const c=centre(ys[j]);c[1]=ys[j];const normal=[0,haut?1:-1,0];for(let i=0;i<n;i++){const a=pts[j*n+i],b=pts[j*n+(i+1)%n];piece('tronc').tri.push([c,haut?b:a,haut?a:b,normal,normal,normal]);}}
    // Echantillonne la peau triangulée elle-même, et non le cylindre idéal :
    // même au LOD 1, le bord des détails s'enfonce sans interstice.
    function skin(a,y,off){
      a=((a-az[0])%T+T)%T+az[0];let i=0;while(i<n-1&&az[i+1]<a)i++;
      const a0=az[i],a1=i===n-1?az[0]+T:az[i+1],u=(a-a0)/(a1-a0),k=(i+1)%n;
      let j=0;const line=(j)=>pts[j*n+i][1]*(1-u)+pts[j*n+k][1]*u;
      while(j<ys.length-2&&line(j+1)<y)j++;
      const A=pts[j*n+i],B=pts[j*n+k],C=pts[(j+1)*n+k],D=pts[(j+1)*n+i];
      const coords=[[0,A[1]],[1,B[1]],[1,C[1]],[0,D[1]]],p=[A,B,C,D];
      const fs=(j+i)%2?[[0,3,1],[3,2,1]]:[[0,3,2],[0,2,1]];let out;
      for(const [a,b,c] of fs){const [x0,y0]=coords[a],[x1,y1]=coords[b],[x2,y2]=coords[c],det=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);
        const v=((u-x0)*(y2-y0)-(y-y0)*(x2-x0))/det,w=((x1-x0)*(y-y0)-(y1-y0)*(u-x0))/det;
        out=p[a].map((x,l)=>x*(1-v-w)+p[b][l]*v+p[c][l]*w);if(v>=-1e-8&&w>=-1e-8&&v+w<=1+1e-8)break;}
      return [out[0]+off*Math.cos(a),y,out[2]+off*Math.sin(a)];
    }
    function plaque(q,m,kind){const p=[],f=[],phase=r()*T,estMousse=kind==='mousse';
      const scale=[1,.72,.34],prof=estMousse?[-.002,.005,.009]:kind==='pli'?[-.002,.005,.001]:[-.003,.006,.003];
      for(let j=0;j<3;j++)for(let i=0;i<m;i++){
        const t=i*T/m,w=1+(estMousse?.19:.09)*Math.sin(3*t+phase)+.075*Math.sin(5*t+p0)+.045*Math.sin(7*t+p2);
        const u=Math.cos(t)*scale[j]*w,yy=q.y+Math.sin(t)*q.h*scale[j]*w+q.slant*u;
        const off=prof[j]+(j?(.0018*Math.sin(4*t+phase)):0);
        p.push(skin(q.a+q.w*u,Math.max(.001,yy),off));
      }
      const front=p.length;p.push(skin(q.a,q.y,estMousse?.007:.002));const back=p.length;p.push(skin(q.a,q.y,-.038));
      function color(i,j){if(!estMousse)return kind==='pli'?(j?'tronc-ombre':'tronc'):j?'tronc-cicatrice':'tronc-levre';const v=Math.sin(i*1.72+j*2.7+phase)+.4*Math.sin(i*2.47+p1);return j===0?'mousse-sombre':v>.5?'mousse-claire':v<-.4?'mousse-sombre':'mousse-olive';}
      for(let i=0;i<m;i++){const k=(i+1)%m;for(let j=0;j<2;j++){const a=j*m+i,b=j*m+k,c=b+m,d=a+m,mat=color(i,j);f.push([a,d,c,mat],[a,c,b,mat]);}f.push([2*m+i,front,2*m+k,color(i,2)],[i,k,back,color(i,0)]);}
      mesh(p,f);
    }
    for(const q of (loin?scars.slice(0,1):scars))plaque(q,loin?6:14,'cicatrice');
    // Tapis de mousse basse, suit le collet jusqu'au sol et se dissout
    // en bordure sinueuse. Pas de touffes ellipsoïdales plaquées sur le bois.
    const nord=-Math.PI/2, cols=loin?4:15, rows=loin?3:5, p=[],f=[];
    for(let side=0;side<2;side++)for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const u=i/(cols-1),v=j/(rows-1),a=nord+(u-.5)*(2.40-.37*v)+.08*Math.sin(5*v+7*u+p2)*Math.sin(Math.PI*u);
      const h=.29+.35*gauss((u-.56)/.29)+.075*Math.sin(19*u+p0)+.035*Math.sin(41*u+p1);
      const y=.001+v*h;const edge=i===0||i===cols-1||j===rows-1;
      const off=side?-.025:edge?-.001:.014+.005*Math.sin(16*u+23*v+p3)*Math.sin(31*u-14*v+p2);
      p.push(skin(a,y,off));
    }
    const count=cols*rows;
    for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
      const a=j*cols+i,b=a+1,c=b+cols,d=a+cols;
      const q=Math.sin(i*1.41+j*1.9+p0)+.52*Math.sin(i*2.7-j*1.1+p1);
      const k=j===rows-2||i===0||i===cols-2?'mousse-sombre':q>.5?'mousse-claire':q<-.65?'mousse-sombre':'mousse-olive';
      f.push([a,d,c,k],[a,c,b,k],[a+count,c+count,d+count,'mousse-sombre'],[a+count,b+count,c+count,'mousse-sombre']);
    }
    const bord=[];for(let i=0;i<cols;i++)bord.push(i);for(let j=1;j<rows;j++)bord.push(j*cols+cols-1);for(let i=cols-2;i>=0;i--)bord.push((rows-1)*cols+i);for(let j=rows-2;j>0;j--)bord.push(j*cols);
    for(let i=0;i<bord.length;i++){const a=bord[i],b=bord[(i+1)%bord.length];f.push([a,b,b+count,'mousse-sombre'],[a,b+count,a+count,'mousse-sombre']);}
    mesh(p,f);
    if(!loin){
      for(const i of [1,3,6]){const q=folds[i];plaque({...q,h:.019+.004*r(),w:.52+.17*r(),slant:q.slant*.55},6,'pli');}
      // Petites écailles de mousse aux limites, chacune à profil différent.
      for(let i=0;i<7;i++){
        const u=.12+.76*(i+.22*r())/7,a=nord+(u-.5)*2.1,h=.29+.35*gauss((u-.56)/.29)+.075*Math.sin(19*u+p0)+.035*Math.sin(41*u+p1);
        const q={a,y:h+.018+.035*r(),w:.029+.035*r(),h:.012+.016*r(),slant:(r()-.5)*.014};
        const p=[skin(q.a,q.y,.007),skin(q.a,q.y,-.014)],f=[],m=5;
        for(let j=0;j<m;j++){const t=j*T/m, w=.75+.25*r();p.push(skin(q.a+q.w*w*Math.cos(t),q.y+q.h*w*Math.sin(t)+q.slant*Math.cos(t),-.001));}
        for(let j=0;j<m;j++){const a=2+j,b=2+(j+1)%m;f.push([a,0,b,'mousse-olive'],[a,b,1,'mousse-sombre']);}mesh(p,f);
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
