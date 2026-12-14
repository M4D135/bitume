(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='chene-sombre-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const pol=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 264;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Pigments lineaires: chene sous couvert, quelques bords accrochant le soleil.
  const saisons={
    printemps:[[.026,.052,.009],[.044,.083,.012],[.074,.12,.021],[.092,.153,.025],[.127,.189,.033]],
    ete:[[.018,.033,.007],[.027,.049,.008],[.039,.062,.010],[.057,.083,.015],[.087,.108,.021]],
    automne:[[.022,.031,.007],[.032,.039,.009],[.043,.030,.009],[.069,.043,.011],[.150,.096,.016]],
    hiver:[[.033,.025,.009],[.052,.034,.012],[.069,.041,.013],[.10,.055,.016],[.132,.077,.022]]
  };
  // Composantes fermees; normales moyennes sur les angles, avec protection
  // des plis rentrants (lobes, crevasses, bouchons des rameaux).
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]);
    const faces=f.map(t=>{
      const a=p[t[0]],b=p[t[1]],c=p[t[2]],d=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){
        const k=t[j],u=sub(p[t[(j+1)%3]],p[k]),v=sub(p[t[(j+2)%3]],p[k]);
        n[k]=add(n[k],mul(d,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
      return d;
    });
    const ns=n.map(v=>Math.hypot(...v)>1e-12?unit(v):[0,1,0]);
    for(let i=0;i<f.length;i++){
      const t=f[i],d=faces[i];
      const nn=t.map(k=>dot(ns[k],d)>.035?ns[k]:unit(add(ns[k],mul(d,1.15))));
      piece.tri.push([p[t[0]],p[t[1]],p[t[2]],nn[0],nn[1],nn[2]]);
    }
  }
  function tube(piece,path,rad,sides,r,ecorce=false,base=false){
    const p=[],f=[],w0=unit(sub(path[path.length-1],path[0]));
    const ref=Math.abs(w0[1])>.84?[0,0,1]:[0,1,0],phase=ecorce?0:r()*TAU;
    const ribs=Array.from({length:sides},(_,i)=>ecorce?(i%2?.83:1.04)+.055*r():.92+.14*r());
    for(let j=0;j<path.length;j++){
      const tangent=base&&j===0?[0,1,0]:unit(sub(path[Math.min(j+1,path.length-1)],path[Math.max(0,j-1)]));
      const u=unit(cross(ref,tangent)),v=cross(tangent,u);
      for(let i=0;i<sides;i++){
        const a=i*TAU/sides+phase+(ecorce?.045*Math.sin(j*.72+i*.5):0);
        const rr=rad[j]*ribs[i]*(ecorce?1+.045*Math.sin(j*2.7+i*1.6):1);
        p.push(add(path[j],add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a)))));
      }
    }
    for(let j=0;j<path.length-1;j++)for(let i=0;i<sides;i++){
      const a=j*sides+i,b=j*sides+(i+1)%sides,c=b+sides,d=a+sides;
      f.push([a,b,c],[a,c,d]);
    }
    const a=p.length;p.push(path[0],path[path.length-1]);
    const last=(path.length-1)*sides;
    for(let i=0;i<sides;i++){const j=(i+1)%sides;f.push([a,j,i],[a+1,last+i,last+j]);}
    mesh(piece,p,f);
  }
  // Lentille de bouquet: contour crenele a echelle de plusieurs petites feuilles.
  // Bombement dissymetrique et bords plisses, sans billboard ni boule opaque.
  function bouquet(piece,c,d,L,W,ep,n,r){
    const w=unit(d),ref=Math.abs(w[1])>.88?[0,0,1]:[0,1,0],u=unit(cross(ref,w)),v=cross(w,u);
    const p=[],f=[],angle=r()*TAU;
    const a=add(mul(u,Math.cos(angle)),mul(v,Math.sin(angle)));
    const b=cross(w,a);
    for(let i=0;i<n;i++){
      const t=(i+.14*(r()-.5))*TAU/n,rr=(n>=8?(i%2===0?1:.68):.97)*(.87+.25*r());
      const xx=Math.cos(t)*L*rr,zz=Math.sin(t)*W*rr*(.82+.18*Math.sin(t)**2);
      const pli=ep*(.30*Math.sin(2*t+angle)+.21*Math.cos(t*3)+.23*(r()-.5));
      p.push(add(c,add(add(mul(a,xx),mul(b,zz)),mul(w,pli))));
    }
    p.push(add(c,add(mul(w,ep),mul(a,.14*L))),add(c,add(mul(w,-ep*.73),mul(b,-.12*W))));
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([n,i,j],[n+1,j,i]);}
    mesh(piece,p,f);
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{};
    const s=seed(o.graine),lod=o.niveau===1?1:o.niveau===2?2:0;
    const saison=Object.hasOwn(saisons,o.saison)?o.saison:'automne';
    const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
    const tir=(fam,i=0)=>rng(s^Math.imul(fam,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const pieces=[],par=Object.create(null);
    const piece=(nom,mat,couleur)=>par[nom]||(pieces.push(par[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM}),par[nom]);
    const tronc=piece('tronc',26,[.025,.018,.012]);
    const branches=piece('charpente',26,[.034,.024,.016]);
    const r=tir(1),az=r()*TAU,lean=.24+.29*r();
    const centre=y=>[lean*Math.sin(y*.19)*Math.cos(az)+.18*Math.sin(y*.44)*Math.sin(az)+1.04*Math.max(0,(y-8)/8)**1.4*Math.cos(az+.9)+vent*.09*(y/16)**2,y,
      lean*Math.sin(y*.19)*Math.sin(az)-.18*Math.sin(y*.44)*Math.cos(az)+1.04*Math.max(0,(y-8)/8)**1.4*Math.sin(az+.9)];
    const hauteurs=[0,.24,.68,1.3,2.1,3.2,4.4,5.7,7.1,8.5,9.9,11.3,12.7,14,15.2,16];
    const rayons=[.46,.425,.365,.35,.326,.303,.275,.246,.21,.177,.142,.110,.080,.054,.029,.008];
    const ids=lod===0?hauteurs.map((_,i)=>i):lod===1?[0,2,3,6,9,12,15]:[0,3,7,11,15];
    tube(tronc,ids.map(i=>centre(hauteurs[i])),ids.map(i=>rayons[i]),lod===0?18:lod===1?9:5,tir(2),true,true);
    if(lod===0){
      // Contreforts bas et stries saillantes individualisees, meme matiere sombre.
      const racines=piece('racines',26,[.031,.023,.016]);
      for(let i=0;i<6;i++){
        const rr=tir(3,i),a=az+i*TAU/6+.30*(rr()-.5),L=.70+.42*rr();
        tube(racines,[add(centre(.32),pol(a,.23,0)),pol(a,.43,.22),pol(a+.13,L*.72,.105),pol(a+.18,L,.036)],
          [.16,.13,.075,.016],6,rr);
      }
      const relief=piece('cotes-ecorce',26,[.043,.030,.021]);
      for(let i=0;i<9;i++){
        const rr=tir(4,i),a=i*TAU/9+.04*(rr()-.5),h=1.5+2.6*rr(),debut=.25+.45*rr();
        const path=[debut,debut+(h-debut)*.32,debut+(h-debut)*.71,h].map((y,j)=>add(centre(y),pol(a+.035*Math.sin(j*2+i),.35-.027*y,0)));
        tube(relief,path,[.029,.025,.019,.004],4,rr);
      }
    }
    const ancres=[];
    const bras=[ [4.9,4.55,1.20],[5.85,5.10,2.35],[6.85,5.35,2.65],[7.65,5.25,1.15],
      [8.6,5.15,2.38],[9.6,4.85,1.12],[10.7,3.95,2.22],[11.85,3.05,1.56],[13.15,1.85,1.20] ];
    for(let i=0;i<bras.length;i++){
      const rr=tir(10,i),[y,L0,h]=bras[i],a=az+i*2.39996323+.35*(rr()-.5),L=L0*(.91+.14*rr());
      const root=centre(y+.38*(rr()-.5)),end=add(root,pol(a,L,h+.36*rr()));
      const elbow=add(root,pol(a+.13*(rr()-.5),L*.33,.18+h*.26));
      const knee=add(root,pol(a+.21*(rr()-.5),L*.72,h*.63-.16));
      const rad=.235-.018*i;
      tube(branches,lod===0?[root,elbow,knee,end]:lod===1?[root,elbow,end]:[root,end],
        lod===0?[rad,rad*.76,rad*.46,.018]:lod===1?[rad,rad*.72,.016]:[rad,.018],lod===0?8:lod===1?5:3,tir(11,i));
      for(let j=0;j<3;j++){
        const t=[.23,.57,.91][j],at=t<.33?mix(root,elbow,t/.33):t<.72?mix(elbow,knee,(t-.33)/.39):mix(knee,end,(t-.72)/.28);
        const side=j%2===0?1:-1,b=a+side*(j===0?1.30+.55*rr():.60+.49*rr()),len=(1.30+.77*rr())*(1-.023*i)*(j===0?.86:1);
        const top=add(at,pol(b,len,(j===0?1.40:.68)+1.22*rr())),bend=mix(at,top,.51);
        bend[1]-=.24; bend[0]+=.16*Math.sin(b);
        if(lod<2)tube(branches,lod===0?[at,bend,top]:[at,top],lod===0?[rad*.43,rad*.23,.011]:[rad*.39,.012],lod===0?5:3,tir(12,i*3+j));
        for(let k=0;k<2;k++){
          const q=mix(bend,top,.35+k*.65),theta=b+(k===0?-.75:.48)+.2*(rr()-.5);
          const tip=add(q,pol(theta,.63+.54*rr(),.16+.42*rr()));
          tip[1]=Math.min(tip[1],15.18);
          if(lod===0)tube(branches,[q,tip],[.020,.005],4,tir(13,i*6+j*2+k));
          ancres.push({p:tip,a:theta,i,j,k});
        }
      }
      // Extremites horizontales, franges plus basses et aerations entre etages.
      ancres.push({p:add(end,pol(a,.22,.15)),a,i,j:3,k:0});
    }
    // Rameaux epiphytes de la couronne interne: ils relient les nappes sans
    // effacer les vides entre les grandes charpentieres.
    for(let i=0;i<6;i++){
      const rr=tir(14,i),y=[9.4,10.7,11.8,12.85,13.85,14.75][i],a=az+i*2.39996323+.72;
      const pied=centre(y),tip=add(pied,pol(a,.65+.60*rr(),.33+.36*rr()));
      if(lod<2)tube(branches,[pied,tip],[.047-.004*i,.007],lod===0?5:3,rr);
      ancres.push({p:tip,a,i:9+i,j:0,k:0});
    }
    // Les ancrages sont communs aux LOD. Le niveau distant garde un bouquet
    // par extremite majeure, plutot que des cartes croisees ou une sphere.
    for(let id=0;id<ancres.length;id++){
      const an=ancres[id],rr=tir(20,id);
      if(lod===2&&an.k===1)continue;
      const hiver=saison==='hiver';
      if(hiver&&rr()>.19)continue;
      const nombre=lod===0?15:lod===1?3:1;
      for(let j=0;j<nombre;j++){
        const a=an.a+j*2.39996323+.43*(rr()-.5),coeur=lod===0&&j<2,t=lod===2?.49:Math.sqrt((j+.4)/nombre);
        const rayon=(lod===2?.18:coeur?.22:.18+.76*t)*(.75+.34*rr());
        const c=add(an.p,pol(a,rayon,(rr()-.5)*(coeur?.80:1.22)+.04));
        c[0]+=vent*.20*(c[1]/16)**2; c[1]=Math.min(c[1],15.17);
        const dir=unit(pol(a,.72+.5*rr(),lod===2?.58+.48*rr():-.42+.85*rr()));
        const choix=rr(),teinte=choix<.36?0:choix<.61?1:choix<.83?2:choix<.975?3:4;
        const scale=(.76+.47*rr())*(hiver?.61:1)*(saison==='printemps'?.88:1);
        const L=(lod===0?(coeur?.70:.47-.12*t):lod===1?.82:1.35)*scale,W=L*(.68+.26*rr());
        bouquet(piece('feuilles-'+teinte,27,saisons[saison][teinte]),c,dir,L,W,L*(lod===2?.55+.10*rr():coeur?.12+.11*rr():.09+.10*rr()),lod===0?(coeur?10:4):lod===1?5:4,rr);
      }
    }
    // La cime reste a 16 m et les racines affleurent sans passer sous le sol.
    // Une transformation affine conserve l'orientation et les normales.
    let ymin=Infinity,ymax=-Infinity;
    for(const p of pieces)for(const t of p.tri)for(let k=0;k<3;k++){
      ymin=Math.min(ymin,t[k][1]);ymax=Math.max(ymax,t[k][1]);
    }
    const sy=16/(ymax-ymin),points=new Map(),normales=new Map();
    for(const p of pieces)for(const t of p.tri)for(let k=0;k<3;k++){
      if(!points.has(t[k]))points.set(t[k],[t[k][0],(t[k][1]-ymin)*sy,t[k][2]]);
      if(!normales.has(t[k+3]))normales.set(t[k+3],unit([t[k+3][0],t[k+3][1]/sy,t[k+3][2]]));
      t[k]=points.get(t[k]);t[k+3]=normales.get(t[k+3]);
    }
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[3.5,8],pas:9.5,souplesse:.16,rayon:8.6,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
