(function(B){'use strict';B.poste=B.poste||{};
  // Fraxinus excelsior : axe dominant, fourches ascendantes, feuilles opposées imparipennées.
  const TAU=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 87;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function tri(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,dot(n,na)>1e-8?na:n,dot(n,nb)>1e-8?nb:n,dot(n,nc)>1e-8?nc:n]);
  }
  // Tubes fermés, anneaux continus ; pli uniquement aux bouchons. Flûtes d'écorce à la base.
  function tube(p,pts,rs,n,phase,bark){
    const rings=[],norms=[],tang=[], ref=Math.abs(unit(sub(pts[pts.length-1],pts[0]))[1])>.86?[1,0,0]:[0,1,0];
    for(let k=0;k<pts.length;k++){
      const w=k===0&&pts[0][1]===0?[0,1,0]:unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(k-1,0)]));
      const u=unit(cross(ref,w)),v=cross(w,u);tang.push(w);rings[k]=[];norms[k]=[];
      for(let j=0;j<n;j++){
        const a=phase+j*TAU/n, d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
        const relief=bark?1+(.13*Math.cos(j*2.7+phase)+.075*Math.sin(j*4.1+k*.8))*(1-k/(pts.length+1)):1;
        rings[k].push(add(pts[k],mul(d,rs[k]*relief)));norms[k].push(d);
      }
    }
    for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){
      const h=(j+1)%n,a=rings[k][j],b=rings[k][h],c=rings[k+1][h],d=rings[k+1][j];
      tri(p,a,b,c,norms[k][j],norms[k][h],norms[k+1][h]);tri(p,a,c,d,norms[k][j],norms[k+1][h],norms[k+1][j]);
    }
    const m=rings.length-1,na=mul(tang[0],-1),nb=tang[m];
    for(let j=0;j<n;j++){const h=(j+1)%n;tri(p,pts[0],rings[0][h],rings[0][j],na,na,na);tri(p,pts[m],rings[m][j],rings[m][h],nb,nb,nb);}
  }
  // Fuseau lenticulaire fermé : base, pointe, deux bords et deux faces bombées.
  function foliole(p,a,b,side,width,thick,fin=false){
    const w=unit(sub(b,a)),u=unit(sub(side,mul(w,dot(side,w)))),v=cross(w,u),m=mix(a,b,.46);
    if(fin){
      const ds=[add(mul(u,width),mul(v,-thick*.32)),mul(v,thick),add(mul(u,-width),mul(v,-thick*.32))];
      const pts=[a,b,...ds.map(x=>add(m,x))],ns=[mul(w,-1),w,...ds.map(unit)];
      for(let j=0;j<3;j++){const k=2+j,h=2+(j+1)%3;tri(p,pts[0],pts[h],pts[k],ns[0],ns[h],ns[k]);tri(p,pts[1],pts[k],pts[h],ns[1],ns[k],ns[h]);}return;
    }
    const points=[a,b,add(m,mul(u,width)),add(m,mul(v,thick)),add(m,mul(u,-width)),add(m,mul(v,-thick))];
    const ns=[mul(w,-1),w,u,v,mul(u,-1),mul(v,-1)];
    for(let j=0;j<4;j++){const k=2+j,h=2+(j+1)%4;tri(p,points[0],points[h],points[k],ns[0],ns[h],ns[k]);tri(p,points[1],points[k],points[h],ns[1],ns[k],ns[h]);}
  }
  const couleurs={printemps:[[.19,.33,.064],[.12,.24,.038],[.27,.39,.083],[.083,.16,.028]],ete:[[.075,.18,.026],[.047,.118,.016],[.115,.23,.041],[.035,.083,.013]],automne:[[.63,.59,.22],[.47,.45,.135],[.77,.72,.31],[.35,.34,.102]]};
  B.poste['frene']={placement:{recul:[2.8,12],pas:11,souplesse:.33,rayon:9.5,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),lod=o.niveau===1?1:o.niveau===2?2:0;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne',nu=saison==='hiver';
    const tir=(i,j=0)=>rng(g^Math.imul(i+1,0x9e3779b1)^Math.imul(j+1,0x85ebca6b));
    const pieces=[],by=Object.create(null),piece=(nom,mat,couleur)=>by[nom]||(pieces.push(by[nom]={nom:'poste-frene-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'frene'}),by[nom]);
    const bois=piece('tronc',26,[.147,.139,.118]),branches=piece('branches',26,[.172,.158,.131]),rameaux=piece('rameaux',26,[.112,.105,.068]);
    const leaf=i=>piece('folioles-'+i,27,couleurs[saison][i]);
    const r=tir(0),phase=r()*TAU,dx=.32*(r()-.5),dz=.42*(r()-.5);
    const trunk=[[0,0,0],[.025, .48,-.03],[dx*.3,2.4,dz*.4],[dx,5.1,dz],[dx+.12,7.8,dz-.11],[dx-.18,10.5,dz+.13],[dx+.28,13.2,dz+.22],[dx+.48,15.2,dz-.13],[dx+.65,17,dz-.28]];
    const rad=[.51,.39,.33,.27,.21,.15,.095,.044,.008];
    const indices=lod===0?[0,1,2,3,4,5,6,7,8]:lod===1?[0,2,3,5,6,7,8]:[0,3,5,7,8];
    tube(bois,indices.map(i=>trunk[i]),indices.map(i=>rad[i]),lod===0?12:lod===1?7:4,phase,true);
    function axe(y){let k=1;while(trunk[k][1]<y)k++;return mix(trunk[k-1],trunk[k],(y-trunk[k-1][1])/(trunk[k][1]-trunk[k-1][1]));}
    if(lod===0){
      // Contreforts bas et discrets, raccords enterrés au niveau du sol.
      const rac=piece('racines',26,[.102,.089,.061]);
      for(let i=0;i<5;i++){const a=phase+i*TAU/5+.25*r(),d=[Math.cos(a),0,Math.sin(a)];
        tube(rac,[add(mul(d,.26),[0,.34,0]),add(mul(d,.52),[0,.13,0]),add(mul(d,.95+.14*r()),[0,.043,0])],[.13,.085,.022],5,a,false);}
    }
    const wind=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    function compound(a,d,j,k,rr,baseRachis){
      const axis=unit(add(d,[.15*(rr()-.5),-.31+1.02*rr(),.15*(rr()-.5)]));
      const v=unit(cross(axis,Math.abs(axis[1])>.91?[1,0,0]:[0,1,0]));
      const tilt=(rr()-.5)*1.5, side=add(mul(v,Math.cos(tilt)),mul(cross(axis,v),Math.sin(tilt)));
      const len=(.98+.43*rr())*(lod===1?1.05:1);
      a=[a[0],Math.min(a[1],16.10-axis[1]*len),a[2]];const q=add(a,mul(axis,len));
      const couleur=(j+k+Math.floor(rr()*3))%4;
      if(nu){if(lod===0)foliole(piece('bourgeons',26,[.024,.019,.015]),a,add(a,mul(axis,.048)),side,.015,.012);return;}
      if(lod===0){
        foliole(rameaux,baseRachis,q,side,.005,.003);
        for(let l=0;l<3;l++)for(const sign of [-1,1]){
          const base=mix(a,q,.18+.21*l),long=(.49-.046*l)*(.86+.26*rr());
          const dir=unit(add(mul(side,sign),mul(axis,.58+.13*l)));
          const tip=add(base,mul(dir,long));
          foliole(leaf((couleur+(l===2?1:0))%4),base,tip,axis,long*.27,long*.055,true);
        }
        foliole(leaf(couleur),mix(a,q,.73),add(q,mul(axis,.25)),side,.112,.018,true);
      }else if(lod===1){
        for(const sign of [-1,1]){const base=mix(baseRachis,a,.18);foliole(leaf(couleur),base,add(mix(a,q,.82),mul(side,sign*.60)),axis,.31,.12);}
        foliole(leaf((couleur+1)%4),mix(baseRachis,q,.27),add(q,mul(axis,.31)),side,.39,.15);
      }
    }
    // Les mêmes points d'ancrage et tirages servent aux trois distances.
    for(let i=0;i<12;i++){
      const rr=tir(1,i),y=5.1+i*.82+.65*(rr()-.5),az=phase+i*2.39996323+.35*(rr()-.5);
      const d=[Math.cos(az),0,Math.sin(az)],lateral=[-d[2],0,d[0]],base=axe(y);
      const width=(1.65+3.15*Math.sin(Math.PI*(i+1)/13))*(.84+.16*rr()),rise=(2.35+1.15*rr())*(1-.25*i/12);
      const mid=add(base,add(mul(d,width*.43),add(mul(lateral,.20*(rr()-.5)),[0,rise*.28,0])));
      const end=add(base,add(mul(d,width),[wind*.18,Math.min(rise,16.0-y),0]));
      const rb=.135*(1-i/15)+.018;
      if(lod===2){tube(branches,[base,end],[rb,.018],3,az,false);}
      else tube(branches,[base,mid,end],[rb,rb*.61,.018],lod===0?7:4,az,false);
      for(let j=0;j<3;j++){
        const rs=tir(2,i*3+j),t=.42+.245*j,origin=t<.5?mix(base,mid,t*2):mix(mid,end,2*t-1);
        const sign=j%2?1:-1,sa=az+(j===2?.22*(rs()-.5):sign*(.90+.49*rs())),out=[Math.cos(sa),0,Math.sin(sa)];
        const spread=(1.18+.92*rs())*(1-.28*i/12),h=Math.min(.65+1.55*rs(),15.95-origin[1]);
        const tip=add(origin,add(mul(out,spread),[wind*.20,h,0])),bend=mix(origin,tip,.52);
        if(lod===0)tube(rameaux,[origin,bend,tip],[rb*.39,.026,.008],5,sa,false);
        if(lod===1)tube(rameaux,[origin,tip],[rb*.35,.009],3,sa,false);
        if(lod===2){
          if(!nu){const direction=unit(add(out,[.0,.38,0])),side=unit(cross(direction,[0,1,0]));
            const rac=mix(base,end,t),fin=add(tip,mul(direction,.68));
            foliole(leaf((i+j)%4),rac,fin,side,.88,.48);}
          continue;
        }
        for(let k=0;k<(lod===0?6:2);k++){
          const rf=tir(3,i*18+j*6+k),t2=lod===0?.20+.15*k:.52+.42*k;
          const sign2=k%2?-1:1,theta=sa+sign2*(.52+1.65*rf()),dir=[Math.cos(theta),0,Math.sin(theta)];
          const pos=mix(origin,tip,t2),anchor=add(pos,add(mul(dir,.20+.64*rf()),[wind*.12,1.05*(rf()-.5),0]));
          compound(anchor,dir,i+j,k,rf,pos);
        }
        if(lod===0&&!nu){
          for(let k=0;k<3;k++){const z=tir(4,i*9+j*3+k),a=mix(origin,tip,.40+.24*k),ang=sa+(z()-.5)*2.8,v=unit([Math.cos(ang),.7*(z()-.5),Math.sin(ang)]),side=unit(cross(v,[0,1,0]));
            foliole(leaf((i+j+k+2)%4),add(a,mul(v,-.21)),add(a,mul(v,.65+.16*z())),side,.24+.09*z(),.07+.07*z(),true);}
        }
        // Samaras pendantes et bourgeons floraux sombres, seulement au premier plan.
        if(lod===0&&!nu&&j===2&&(i%2===0||saison==='printemps')){
          const mat=piece(saison==='printemps'?'fleurs':'samares',27,saison==='printemps'?[.064,.032,.045]:saison==='ete'?[.23,.29,.085]:[.30,.18,.061]);
          for(let k=0;k<3;k++){
            const a=add(tip,mul(lateral,.037*(k-1))),b=add(a,[.025*Math.cos(k),saison==='printemps'?-.042:-.16,.025*Math.sin(k)]);
            foliole(mat,a,b,d,saison==='printemps'?.018:.025,.009);
          }
        }
      }
    }
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
