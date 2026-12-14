(function(B){'use strict';B.poste=B.poste||{};
  // Jeune cépée de lisière : trois axes, rameaux alternes, feuilles en volume.
  const N='jeune-arbre-d', T=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/(Math.hypot(...a)||1)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const radial=a=>[Math.cos(a),0,Math.sin(a)];
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function seed(x){if(typeof x==='number'&&Number.isFinite(x))return x>>>0;
    if(typeof x==='string'){let h=2166136261;for(let i=0;i<x.length;i++)h=Math.imul(h^x.charCodeAt(i),16777619);return h>>>0;}return 546;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),s|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
  const couleurs={
    printemps:[[.075,.145,.022],[.13,.205,.039],[.21,.29,.052],[.036,.068,.015],[.10,.14,.030]],
    ete:[[.051,.105,.019],[.087,.157,.027],[.145,.220,.041],[.027,.049,.011],[.08,.105,.022]],
    automne:[[.15,.096,.016],[.37,.205,.033],[.60,.35,.064],[.045,.064,.012],[.23,.118,.035]],
    hiver:[[.105,.050,.019],[.19,.084,.026],[.28,.13,.039],[.064,.043,.022],[.085,.05,.024]]
  };
  B.poste[N]={placement:{recul:[1.2,5.5],pas:3.0,souplesse:.72,rayon:2.0,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine);
    const lod=o.niveau===1?1:o.niveau===2?2:0;
    const saison=Object.hasOwn(couleurs,o.saison)?o.saison:'automne';
    const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
    const pieces=[], index=Object.create(null);
    function piece(n,mat,couleur){if(!index[n]){index[n]={nom:'poste-'+N+'-'+n,tri:[],mat,couleur:couleur.slice(),groupe:N};pieces.push(index[n]);}return index[n];}
    const bois=piece('tronc',26,[.078,.065,.044]), branche=piece('charpente',26,[.064,.046,.026]);
    const rameau=piece('rameaux',26,[.096,.069,.034]);
    const tir=(a,b)=>rng(s^Math.imul(a+1,0x9e3779b1)^Math.imul(b+1,0x85ebca6b));
    // Topologie fermée ; normales moyennées par angle, lissées sauf aux plis aigus.
    function mesh(p,P,F){
      P=P.map(v=>[v[0]+.10*vent*(v[1]/4)**2,v[1],v[2]+.035*vent*(v[1]/4)**2]);
      const normals=P.map(()=>[0,0,0]);
      const faces=F.map(f=>{const [a,b,c]=f.map(i=>P[i]), n=unit(cross(sub(b,a),sub(c,a)));
        for(let j=0;j<3;j++){const i=f[j],u=sub(P[f[(j+1)%3]],P[i]),v=sub(P[f[(j+2)%3]],P[i]);
          normals[i]=add(normals[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}return n;});
      const smooth=normals.map(unit);
      F.forEach((f,i)=>p.tri.push([...f.map(j=>P[j]),...f.map(j=>dot(smooth[j],faces[i])>.015?smooth[j]:faces[i])]));
    }
    function tube(p,pts,rs,k,phase,sol=false){
      const P=[],F=[],axis=unit(sub(pts[pts.length-1],pts[0])),ref=Math.abs(axis[0])<.85?[1,0,0]:[0,0,1];
      for(let j=0;j<pts.length;j++){
        const d=sol&&j===0?[0,1,0]:unit(sub(pts[Math.min(j+1,pts.length-1)],pts[Math.max(0,j-1)]));
        const u=unit(cross(d,ref)),v=cross(d,u);
        for(let i=0;i<k;i++){const a=T*i/k+phase,rr=rs[j]*(1+.075*Math.sin(3*a+phase));P.push(add(pts[j],add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a)))));}
      }
      for(let j=0;j<pts.length-1;j++)for(let i=0;i<k;i++){const a=j*k+i,b=j*k+(i+1)%k;F.push([a,b,b+k],[a,b+k,a+k]);}
      const start=P.length,end=start+1,last=(pts.length-1)*k;P.push(pts[0],pts[pts.length-1]);
      for(let i=0;i<k;i++){const j=(i+1)%k;F.push([start,j,i],[end,last+i,last+j]);}mesh(p,P,F);
    }
    // Limbe fermé, nervure bombée, ourlet asymétrique et pointe recourbée.
    function feuille(p,a,d,L,W,roll,detail,usure){
      d=unit(d);let u=unit(cross([0,1,0],d));if(Math.hypot(...u)<.1)u=unit(cross([1,0,0],d));
      const n0=cross(d,u);u=add(mul(u,Math.cos(roll)),mul(n0,Math.sin(roll)));const n=cross(d,u);
      const pos=(t,w,h)=>add(a,add(mul(d,L*t),add(mul(u,W*w),mul(n,L*h))));
      const P=detail?[pos(0,0,0),pos(.24,-.70,.012),pos(.60,-(1-usure),.018),pos(1,0,-.055),pos(.59,.96,.015),pos(.26,.73,-.012)]:[pos(0,0,0),pos(.44,-(1-usure),.015),pos(1,0,-.04),pos(.49,1,-.005)];
      const k=P.length;P.push(pos(.47,.02,.055),pos(.47,.02,-.018));const F=[];
      for(let i=0;i<k;i++){const j=(i+1)%k;F.push([k,i,j],[k+1,j,i]);}mesh(p,P,F);
    }
    const palette=couleurs[saison], leaf=i=>piece('feuilles-'+i,27,palette[i]);
    const r0=tir(0,0), az0=T*r0(), hauteurs=[3.91,3.54+.12*r0(),3.17+.20*r0()];
    for(let i=0;i<3;i++){
      const r=tir(1,i),az=az0+i*T/3+.12*(r()-.5),out=radial(az),lat=radial(az+Math.PI/2);
      const h=hauteurs[i],spread=.44+.26*r()+i*.11,phase=T*r(),base=mul(out,.055+.025*r());
      const axe=t=>add(base,add([0,h*t,0],add(mul(out,spread*t**1.42+.065*Math.sin(t*6.0)),mul(lat,.22*(Math.sin(t*4.8+phase)-Math.sin(phase))*t))));
      const nr=[7,4,3][lod],rr=.042-.006*i,pts=[],rayons=[];
      for(let j=0;j<nr;j++){const t=j/(nr-1);pts.push(axe(t));rayons.push(rr*(1-.91*t)*(j===0?1.18:1));}
      tube(bois,pts,rayons,[9,5,3][lod],phase,true);
      const attache=t=>{const x=clamp(t,0,.999999)*(nr-1),j=Math.floor(x);return mix(pts[j],pts[j+1],x-j);};
      const ns=7;
      for(let j=0;j<ns;j++){
        if(lod===2&&j%2)continue;
        const q=tir(10+i,j),t=.29+.58*j/(ns-1)+.058*(q()-.5)+.013*i,a=attache(t);
        // Étages irréguliers : les branches basses plus longues, intérieur dégagé.
        const ba=az+j*2.399963+1.10*(q()-.5),dir=radial(ba),side=radial(ba+Math.PI/2);
        const len=(1.03-.65*t)*(.73+.50*q()),rise=.045+.31*q(),bend=.24*(q()-.5);
        const m=add(a,add(mul(dir,len*.49),add(mul(side,bend),[0,rise*.28-.035,0])));
        const b=add(a,add(mul(dir,len),[0,rise,0]));
        const radius=.013*(1-.58*t)*(1+.3*q());
        tube(branche,lod<2?[a,m,b]:[a,b],lod<2?[radius,radius*.62,.0017]:[radius,.002],[6,3,3][lod],ba);
        // Quelques feuilles isolées sur le bois de l’année : les bouquets ne forment pas des pompons.
        const extra=lod===0?3:lod===1?(j%2===1?1:0):j%2===0&&!(i===2&&j>=4)?1:0;
        for(let l=0;l<extra;l++){
          const f=tir(80+i*ns+j,l),t0=.28+.22*l+.08*f(),p=lod===2?mix(a,b,t0):t0<.5?mix(a,m,2*t0):mix(m,b,2*t0-1);
          const d=add(radial(ba+(l%2?1:-1)*(.9+.45*f())),[0,.25+.75*(f()-.5),0]),L=(.08+.05*f())*[1,1.65,3.55][lod];
          if(saison!=='hiver'||f()<.075)feuille(leaf((j+l)%5),p,d,L,L*.39,1.5*(f()-.5),lod===0,.10*f());
        }
        for(let k=0;k<3;k++){
          if(lod===2&&k===1)continue;
          const z=tir(30+i*ns+j,k),sign=k===1?-1:1,root=lod===2?mix(a,b,k===0?.58:1):k===0?mix(a,m,.85):k===1?mix(m,b,.38):b;
          const da=ba+(k===2?.22*(z()-.5):sign*(.68+.46*z())),d=radial(da),span=(.24+.15*z())*(1-.29*t);
          const tip=add(root,add(mul(d,span),[0,.04+.20*z(),0]));
          const mid=add(mix(root,tip,.5),add(mul(radial(da+Math.PI/2),.065*(z()-.5)),[0,-.045,0]));
          if(lod<2)tube(rameau,lod===0?[root,mid,tip]:[root,tip],lod===0?[.0035,.002,.00075]:[.0035,.00075],lod===0?4:3,da);
          const count=[13,3,1][lod];
          for(let l=0;l<count;l++){
            const f=tir(100+i*ns*3+j*3+k,l),tt=.08+.90*(l+.15+.70*f())/count;
            const p=lod===2?root:lod===0?(tt<.5?mix(root,mid,tt*2):mix(mid,tip,tt*2-1)):mix(root,tip,tt),angle=da+(l%2?1:-1)*(.45+1.23*f());
            const dv=add(radial(angle),[0,.05+1.45*(f()-.5),0]);
            const L=(.088+.052*f())*[1,1.8,3.6][lod],W=L*(.35+.12*f())*(lod===2?1.18:1);
            const roll=(f()-.5)*2.65,noise=f(),wear=f()<.13?.12+.22*f():.035*f();
            if(saison==='hiver'&&noise>.10)continue;
            const c=noise<.20?0:noise<.49?1:noise<.76?2:noise<.91?3:4;
            feuille(leaf(c),p,dv,L,W,roll,lod===0,wear);
          }
        }
      }
      // Bourgeon terminal et petit éventail clair, jusque vers 4 m.
      const rTop=tir(70,i);
      for(let j=0;j<[12,5,1][lod];j++){
        const a=az+j*2.399963,dr=radial(a),p=attache(.89+.105*(j+.5)/[12,5,1][lod]);
        if(saison==='hiver')continue;
        feuille(leaf(j%4),p,add(dr,[0,.36,0]),(.09+.025*rTop())*[1,1.45,2][lod],.036*[1,1.45,2][lod],.6*(rTop()-.5),lod===0,.03);
      }
      // Cicatrices de rameaux et lichens discrets, sans texture ni motif répétitif.
      if(lod===0)for(let j=0;j<9;j++){
        const q=tir(90+i,j),t=.05+.56*q(),a=az+T*q(),d=radial(a),p=add(attache(t),mul(d,rr*(1-.91*t)*.95));
        feuille(piece(j%3?'lichens':'cicatrices',j%3?27:26,j%3?[.105,.112,.060]:[.044,.031,.020]),p,add([0,1,0],mul(d,.12)),.016+.022*q(),.009,.2,false,.18);
      }
    }
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
