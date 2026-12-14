(function(B){'use strict';B.poste=B.poste||{};
  // Populus nigra 'Italica' : axes fastigiés, rameaux ascendants, limbes losangés.
  const T=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const radial=a=>[Math.cos(a),0,Math.sin(a)];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 82;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function emit(p,a,b,c,na,nb,nc){if(dot(cross(sub(b,a),sub(c,a)),add(add(na,nb),nc))<0){[b,c]=[c,b];[nb,nc]=[nc,nb];}p.tri.push([a,b,c,na,nb,nc]);}
  // Tube fermé, anneaux horizontaux : le profil conique suit la courbe de l'axe.
  // Les normales des flancs sont analytiques, les bouchons gardent leur pli.
  function tube(p,pts,rs,n,phase,rug){const rings=[],ns=[];
    for(let k=0;k<pts.length;k++){
      const a=pts[Math.max(0,k-1)],b=pts[Math.min(pts.length-1,k+1)];
      const axis=unit(sub(b,a)), u=unit(cross(axis,[0,0,1])),v=cross(axis,u);
      const slope=(rs[Math.max(0,k-1)]-rs[Math.min(rs.length-1,k+1)])/Math.hypot(...sub(b,a));
      rings[k]=[];ns[k]=[];
      for(let j=0;j<n;j++){const az=phase+T*j/n,d=add(mul(u,Math.cos(az)),mul(v,Math.sin(az)));
        const r=rs[k]*(1+rug*(.65*Math.sin(az*3+phase)+.35*Math.cos(az*5-phase)));
        let q=add(pts[k],mul(d,r));if(pts[k][1]===0)q[1]=0;
        rings[k].push(q);ns[k].push(unit(add(d,mul(axis,slope))));}
    }
    for(let k=0;k<pts.length-1;k++)for(let j=0;j<n;j++){const i=(j+1)%n,A=rings[k],B=rings[k+1],N=ns[k],M=ns[k+1];
      emit(p,A[j],A[i],B[i],N[j],N[i],M[i]);emit(p,A[j],B[i],B[j],N[j],M[i],M[j]);}
    for(const k of [0,pts.length-1]){const nrm=k===0?unit(sub(pts[0],pts[1])):unit(sub(pts[k],pts[k-1]));
      for(let j=0;j<n;j++)emit(p,pts[k],rings[k][j],rings[k][(j+1)%n],nrm,nrm,nrm);}
  }
  // Limbe fermé, légèrement bombé ; les deux faces ont des normales distinctes
  // au bord fin. Le pétiole aplati du peuplier permet des orientations très variées.
  function leaf(p,c,dir,normal,L,W,depth){const d=unit(dir),s=unit(cross(normal,d)),n=unit(cross(d,s));
    const ring=[add(c,mul(d,-L*.43)),add(add(c,mul(d,-L*.12)),mul(s,W)),add(c,mul(d,L*.57)),add(add(c,mul(d,-L*.09)),mul(s,-W))];
    for(const sign of [-1,1]){const m=mul(n,sign),apex=add(c,mul(m,depth));
      const normals=ring.map(q=>unit(add(m,mul(unit(sub(q,c)),.25))));
      for(let j=0;j<4;j++){const k=(j+1)%4;emit(p,apex,ring[j],ring[k],m,normals[j],normals[k]);}}
  }
  // Le LOD éloigné conserve des masses 3D ovoïdes, sans plans croisés.
  function clump(p,c,h,r,phase){const top=add(c,[.16*r,h*.52,0]),bottom=add(c,[-.12*r,-h*.48,0]),ring=[],norm=[];
    for(let k=0;k<2;k++)for(let i=0;i<4;i++){const a=phase+i*T/4,d=radial(a);ring.push(add(c,add(mul(d,r*(.86+.14*Math.sin(a*3+phase))),[0,h*(k?.19:-.19)+.10*r*Math.sin(a),0])));norm.push(unit(add(d,[0,k?.28:-.28,0])));}
    for(let i=0;i<4;i++){const j=(i+1)%4;emit(p,top,ring[i+4],ring[j+4],[0,1,0],norm[i+4],norm[j+4]);emit(p,bottom,ring[j],ring[i],[0,-1,0],norm[j],norm[i]);
      emit(p,ring[i],ring[j],ring[j+4],norm[i],norm[j],norm[j+4]);emit(p,ring[i],ring[j+4],ring[i+4],norm[i],norm[j+4],norm[i+4]);}
  }
  const colors={printemps:[[.105,.206,.035],[.15,.28,.05],[.21,.34,.075],[.075,.15,.035]],
    ete:[[.055,.122,.025],[.083,.177,.034],[.125,.225,.051],[.16,.22,.095]],
    automne:[[.38,.27,.024],[.58,.40,.035],[.72,.52,.056],[.31,.16,.022]]};
  B.poste['peuplier']={placement:{recul:[3.2,7.5],pas:6.4,souplesse:.88,rayon:3.1,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),lod=o.niveau===1?1:o.niveau===2?2:0;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const rand=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const pieces=[],p=(nom,mat,couleur)=>{const a={nom:'poste-peuplier-'+nom,mat,couleur:couleur.slice(),groupe:'peuplier',tri:[]};pieces.push(a);return a;};
    const tronc=p('tronc',26,[.125,.105,.082]),bois=p('rameaux',26,[.16,.125,.088]);
    const r=rand(1,0),phase=r()*T,bend=(r()-.5)*.24,bendZ=(r()-.5)*.24;
    const axis=y=>[bend*Math.sin(y*.19)*(y/20)+vent*.32*(y/20)**3,y,bendZ*Math.sin(y*.23)*(y/20)];
    const hs=lod===0?[0,.35,1.1,2.4,4,6,8,10,12,14,16,18,19.4,20]:lod===1?[0,1,3,6,10,14,17,20]:[0,3,9,15,20];
    const radius=y=>.30*(1-y/20)**.94+.006+.12*Math.exp(-y*3);
    tube(tronc,hs.map(axis),hs.map(radius),[12,7,5][lod],phase,lod===0?.14:.05);
    // Les branches convergent vers le haut et ne forment pas de plateaux.
    const nb=[53,23,9][lod], foliage=saison==='hiver'?[]:colors[saison].map((c,i)=>p('feuilles-'+i,27,c));
    const chatons=saison==='printemps'&&lod===0?p('chatons',27,[.24,.105,.067]):null;
    for(let i=0;i<nb;i++){
      const a=rand(2,i),t=(i+.5)/nb,y=2.3+15.2*t+.45*(a()-.5),az=phase+i*2.39996323+.38*(a()-.5);
      const d=radial(az),side=radial(az+Math.PI/2),base=axis(y);
      const width=(.40+1.55*Math.sin(Math.PI*(.13+.85*t)))*(.82+.22*a());
      const top=Math.min(19.65,y+2.6+1.9*a()*(1-t));
      const mid=add(axis(y+(top-y)*.34),mul(d,width*.43));
      const end=add(axis(top),add(mul(d,width*.82),mul(side,.28*(a()-.5))));
      const br=.045+.055*(1-t),path=lod===2?[base,end]:[base,mid,end];
      tube(bois,path,lod===2?[br,.006]:[br,br*.57,.005],[5,4,3][lod],a()*T,.035);
      const bouquets=[5,4,2][lod],leaves=[5,3,1][lod];
      for(let j=0;j<bouquets;j++){
        const b=rand(3,i*8+j),f=.32+.68*(j+.5)/bouquets;
        const anchor=f<.34?mix(base,mid,f/.34):mix(mid,end,(f-.34)/.66);
        const theta=az+(j%2?1:-1)*(.35+.85*b()),out=radial(theta);
        const spread=(.19+.57*b())*(1-.57*t)*(j%3===0?.45:1),tip=add(anchor,add(mul(out,spread),[0,.25+.45*b(),0]));
        if(lod===0&&j%3===0)tube(bois,[anchor,tip],[.009,.0025],3,b()*T,0);
        if(saison==='hiver')continue;
        if(chatons&&i%3===0&&j===3)leaf(chatons,add(tip,[0,-.055,0]),[.06,-1,.03],[1,0,0],.13,.017,.007);
        for(let k=0;k<leaves;k++){
          const q=rand(4,i*64+j*8+k),ang=theta+(q()-.5)*2.1,d2=radial(ang);
          const c=add(mix(anchor,tip,.45+.55*q()),add(mul(d2,(q()-.2)*[.34,.5,.75][lod]),[0,(q()-.5)*.58,0]));
          c[1]=Math.min(c[1],19.45);
          const direction=unit(add(mul(d2,lod===2?.22:1),[0,.15+1.1*q()+(lod===2?1:0),0]));
          const roll=T*q()+vent*(.7+.3*q()),normal=add(mul(radial(ang+Math.PI/2),Math.cos(roll)),mul(unit(cross(direction,radial(ang+Math.PI/2))),Math.sin(roll)));
          const L=[.62,1.12,2.85][lod]*(.82+.42*q())*(1-.28*t),W=L*(lod===2?.22:.38+.09*q());
          const color=foliage[Math.floor(q()*4)];
          if(lod===2){const h=3.0+.65*q(),rr=(.84+.25*q())*(1-.28*t);c[1]=Math.min(c[1],20-h*.52);const ax=axis(c[1]);c[0]=mix(ax,c,.64)[0];c[2]=mix(ax,c,.64)[2];clump(color,c,h,rr,theta);}
          else leaf(color,c,direction,normal,L,W,L*[.025,.18][lod]);
        }
      }
    }
    return pieces.filter(a=>a.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
