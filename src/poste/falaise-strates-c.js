(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='falaise-strates-c', TAU=2*Math.PI;
  // Gris schiste, quartz altéré et niveaux ferrugineux (RGB linéaire).
  const teintes=[ [.128,.119,.108], [.177,.139,.093], [.149,.145,.134],
    [.105,.102,.097], [.213,.153,.091], [.166,.160,.148],
    [.117,.124,.125], [.190,.177,.153], [.149,.131,.106],
    [.109,.112,.111], [.202,.161,.112] ];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 515;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Surface fermée à sections successives, avec chanfreins géométriques.
  // Normales pondérées par angle, pli conservé si la moyenne sort de la face.
  function mesh(piece,p,f){
    const n=p.map(()=>[]), normals=[];
    for(const t of f){
      const a=p[t[0]],b=p[t[1]],c=p[t[2]],face=unit(cross(sub(b,a),sub(c,a)));
      normals.push(face);
      for(let j=0;j<3;j++){
        const u=sub(p[t[(j+1)%3]],p[t[j]]),v=sub(p[t[(j+2)%3]],p[t[j]]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        n[t[j]].push([face,w]);
      }
    }
    f.forEach((t,i)=>{const a=normals[i];piece.tri.push([...t.map(j=>p[j]),...t.map(j=>{const sum=[0,0,0];for(const [v,w] of n[j])if(dot(v,a)>.59)for(let k=0;k<3;k++)sum[k]+=w*v[k];return unit(sum);})]);});
  }
  function sections(piece,rings,reverse){
    const m=rings[0].length,p=rings.flat(),f=[];
    const push=(a,b,c)=>f.push(reverse?[a,c,b]:[a,b,c]);
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=i*m+(j+1)%m,c=a+m,d=b+m;
      push(a,c,d);push(a,d,b);
    }
    const end=p.length-m;
    for(let j=1;j<m-1;j++){push(0,j,j+1);push(end,end+j+1,end+j);}
    mesh(piece,p,f);
  }
  B.poste[NOM]={
    placement:{recul:[1.2,3.8],pas:4.7,souplesse:0,rayon:2.4,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const pieces=[],map=Object.create(null);
      function piece(i){if(!map[i]){map[i]={nom:'poste-'+NOM+'-'+i,tri:[],mat:23,couleur:teintes[i].slice(),groupe:NOM};pieces.push(map[i]);}return map[i];}
      const rand=(a,b=0)=>rng(s^Math.imul(a+1,0x9e3779b1)^Math.imul(b+1,0x85ebca6b));
      const r=rand(20), stations=[];
      for(let i=0;i<13;i++){
        const t=i/12,x=i===0?-2:i===12?2:-2+4*t+(r()-.5)*.16;
        const h=1.29+.68*t+.12*Math.sin(Math.PI*t)+.04*Math.sin(t*5*Math.PI)+(r()-.5)*.06;
        stations.push({x,t,h,ond:(r()-.5)*.034,front:(r()-.5)*.095,arriere:(r()-.5)*.065});
      }
      const st=loin?[0,3,6,9,12].map(i=>stations[i]):stations;
      const hm=Math.max(...st.map(p=>p.h));
      const fractions=[0,.145,.215,.365,.475,.54,.70,.825,1];
      const relief=[];
      const saillies=[.065,-.028,.036,-.018,.048,-.042,.022,.003];
      const boundary=(p,k)=>{const t=fractions[k];return t*p.h*2/hm+Math.sin(Math.PI*t)*(.40*(p.t-.5)+p.ond);};
      for(let k=0;k<8;k++){
        const tir=rand(30,k), rings=[];
        const joints=Array.from({length:3},()=>1+Math.floor(tir()*10));
        for(let i=0;i<st.length;i++){
          const p=st[i];
          const bas=boundary(p,k),haut=boundary(p,k+1),mid=(bas+haut)*.5;
          const b=bas+(k?.005:0),h=haut-(k<7?.005:0);
          const fissure=!loin&&joints.includes(i);
          const bout=i===0||i===st.length-1;
          const avant=.49-.19*mid+saillies[k]+p.front+(tir()-.5)*.10-(fissure?.08:0)-(bout?.12:0);
          const arriere=-.60+.105*mid+p.arriere+(tir()-.5)*.045+(bout?.14:0);
          const be=Math.min(.024,(h-b)*.18),zbe=.016+tir()*.026;
          const fBas=avant+.029*(tir()-.5),fHaut=avant-.018+tir()*.04;
          const x=p.x+(i===0?(k? .024*k+.045*tir():0):i===st.length-1?(k?-.013*k-.037*tir():0):0);
          const anneau=loin?[[x,b,fBas],[x,h,fHaut],[x,h,arriere],[x,b,arriere]]:
            [[x,b,fBas-zbe],[x,b+be,fBas],[x,b+(h-b)*.39,avant+.033*(tir()-.5)],[x,b+(h-b)*.69,avant+.04*(tir()-.5)],[x,h-be,fHaut],[x,h,fHaut-zbe],
             [x,h,arriere+zbe],[x,h-be,arriere],[x,b+be,arriere],[x,b,arriere+zbe]];
          if(bout&&!loin){const sens=i===0?1:-1;for(let j=0;j<anneau.length;j++)anneau[j][0]+=sens*(j===1?0:.025+.045*tir());}
          rings.push(anneau);
          if(!loin&&k>0&&k<7&&i>1&&i<11)relief.push({k,i,p:anneau[2],q:anneau[3]});
        }
        sections(piece(k),rings,false);
      }
      // Noyau sombre en retrait : masque la lumière au cœur des joints.
      const noyau=(loin?[st[0],st[2],st[4]]:[st[0],st[3],st[6],st[9],st[12]]).map((p,i,a)=>{
        const x=p.x+(i===0?.34:i===a.length-1?-.22:0),h=boundary(p,8)-.11;
        return [[x,0,-.08],[x,h,-.08],[x,h,-.29],[x,0,-.29]];
      });
      sections(piece(3),noyau,false);
      // Ecailles de décompression, épaisses de quelques centimètres,
      // enchâssées dans les bancs plutôt que dessinées sur leur surface.
      if(!loin)for(let i=0;i<5;i++){
        const rr=rand(65,i),ref=relief[Math.floor((i+rr())*relief.length/5)];
        const [x,y,z]=ref.p,rx=.075+.065*rr(),ry=Math.min(.034+.023*rr(),(ref.q[1]-y)*.8);
        const az=.18+.45*rr(),rings=[];
        for(const [d,scale] of [[-.042,1],[.028,.60]]){const ring=[];for(let j=0;j<4;j++){
          const a=az+j*TAU/4,px=rx*Math.cos(a)*scale,py=ry*Math.sin(a)*scale;
          ring.push([x+px+d*.28,y+py+px*.12,z+d]);
        }rings.push(ring);}
        sections(piece(ref.k===4?1:ref.k),rings,true);
      }
      // Eboulis granoclassés : gros blocs sous la paroi, éclats plats en avant.
      // Les anneaux sont décalés et tournés, les pans ne sont pas des sphères.
      for(let i=0;i<(loin?11:28);i++){
        const rr=rand(40,i), row=i%3, col=Math.floor(i/3),count=loin?4:10;
        const x=Math.max(-1.75,Math.min(1.75,-1.73+3.46*(col+.20*(row-1)+.83*(rr()-.5))/(count-1)));
        const z=.43+row*.19+(rr()-.5)*.32;
        const size=(row===0?.19:row===1?.13:.075)*(.43+1.00*rr())*(loin?1.18:1);
        const rx=size*(1+.36*rr()),rz=size*(.68+.46*rr()),height=size*(row===0?1.35:row===1?1.02:.60)*(.78+.46*rr());
        const m=loin?4:(i%4===0?5:6),az=TAU*rr(),angles=[],radii=[];
        for(let j=0;j<m;j++){angles.push(az+TAU*(j+.21*(rr()-.5))/m);radii.push(.81+.19*rr());}
        const dx=(rr()-.5)*rx*.46,dz=(rr()-.5)*rz*.46, rings=[];
        const shape=loin?[[0,.82],[1,.55]]:[[0,.73],[.30,1],[1,.52]];
        for(const [h,scale] of shape){const ring=[];for(let j=0;j<m;j++){
          const a=angles[j],v=radii[j]*scale;
          ring.push([Math.max(-2,Math.min(2,x+dx*h+rx*Math.cos(a)*v)),height*h*(h===1?.81+.19*rr():1),z+dz*h+rz*Math.sin(a)*v]);
        }rings.push(ring);}
        sections(piece(8+Math.floor(rr()*3)),rings,false);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
