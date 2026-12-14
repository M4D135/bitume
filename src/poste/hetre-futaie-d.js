(function(B){'use strict';B.poste=B.poste||{};
  const N='hetre-futaie-d', T=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const rad=a=>[Math.cos(a),0,Math.sin(a)];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(w){const u=unit(cross(Math.abs(w[1])>.9?[1,0,0]:[0,1,0],w));return [u,cross(w,u)];}
  // Sommets partages par primitive ; moyennes angulaires, aretes de bout nettes.
  function mesh(p,v,f){const ns=v.map(()=>[0,0,0]), fn=[];
    for(const t of f){const n=unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]])));fn.push(n);
      for(let j=0;j<3;j++){const i=t[j],a=sub(v[t[(j+1)%3]],v[i]),b=sub(v[t[(j+2)%3]],v[i]);ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const smooth=ns.map(unit);for(let k=0;k<f.length;k++){const t=f[k],n=fn[k];p.tri.push([...t.map(i=>v[i]),...t.map(i=>dot(smooth[i],n)>1e-6?smooth[i]:n)]);}}
  // Section orientee le long de la courbe, sans torsion aleatoire entre anneaux.
  function tube(p,pts,rs,n,phase,rug=.025,vertical=false){const v=[],f=[];
    for(let k=0;k<pts.length;k++){const w=vertical?[0,1,0]:unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(k-1,0)]));const [u,b]=frame(w);
      for(let j=0;j<n;j++){const a=T*j/n+phase,r=rs[k]*(1+rug*(.6*Math.sin(a*3+phase)+.4*Math.cos(a*5+k*.8)));v.push(add(pts[k],add(mul(u,r*Math.cos(a)),mul(b,r*Math.sin(a)))));}}
    for(let k=0;k<pts.length-1;k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
    const lo=v.length,hi=lo+1,last=(pts.length-1)*n;v.push(pts[0],pts[pts.length-1]);for(let j=0;j<n;j++){const q=(j+1)%n;f.push([lo,q,j],[hi,last+j,last+q]);}mesh(p,v,f);}
  // Limbe lenticulaire plie autour de la nervure : un volume ferme, pas de carte.
  function lens(p,c,u,v,l,w,h,detail){const n=unit(cross(u,v));v=cross(n,u);
    const contour=detail?[[.51,0],[.20,.43],[-.28,.49],[-.50,0],[-.19,-.46],[.25,-.36]]:[[.51,0],[0,.49],[-.50,0],[0,-.46]];
    const pts=contour.map(([a,b])=>add(c,add(mul(u,a*l),add(mul(v,b*w),mul(n,h*(a*a*1.1-.12))))));
    const m=pts.length;pts.push(add(c,mul(n,h)),add(c,mul(n,-h*.64)));const f=[];
    for(let j=0;j<m;j++){const k=(j+1)%m;f.push([m,j,k],[m+1,k,j]);}mesh(p,pts,f);}
  const palettes={printemps:[[.037,.067,.012],[.074,.133,.023],[.144,.226,.041],[.230,.320,.075]],ete:[[.022,.031,.007],[.036,.065,.012],[.075,.114,.021],[.129,.175,.038]],automne:[[.022,.031,.007],[.150,.096,.016],[.27,.138,.025],[.62,.36,.06]],hiver:[[.054,.031,.012],[.115,.055,.018],[.22,.095,.026],[.32,.16,.045]]};
  B.poste[N]={placement:{recul:[2.5,8],pas:4.7,souplesse:.20,rayon:4.8,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},L=o.niveau===1?1:o.niveau===2?2:0;
    const saison=Object.hasOwn(palettes,o.saison)?o.saison:'automne',s=seed(o.graine),tir=(a,b=0)=>rng(s^Math.imul(a+1,0x9e3779b1)^Math.imul(b+1,0x85ebca6b));
    const pieces=[],by=Object.create(null),piece=(nom,mat,couleur)=>by[nom]||(pieces.push(by[nom]={nom:'poste-'+N+'-'+nom,mat,couleur:couleur.slice(),groupe:N,tri:[]}),by[nom]);
    const tr=piece('tronc',26,[.083,.073,.060]),bo=piece('charpente',26,[.063,.052,.041]);
    const r=tir(0),phase=r()*T,bx=(r()-.5)*.24,bz=(r()-.5)*.24;
    const centre=y=>[bx*Math.sin(y*.14)+.10*Math.sin(y*.36)*y/20,y,bz*Math.sin(y*.17)];
    const prof=y=>y<1?.29+.12*(1-y)**3:y<9?.29-.012*(y-1):Math.max(.009,.194*(20-y)/11);
    const ys=L===0?[0,.16,.45,1,1.8,2.7,3.8,5,6.2,7.6,9,10.5,12,13.7,15.2,16.9,18.3,19.5,20]:L===1?[0,.4,1,4,7,9,12,15,18,20]:[0,1,9,15,20];
    tube(tr,ys.map(centre),ys.map(prof),L===0?16:L===1?9:5,phase,.042,true);
    if(L<2){const rac=piece('empattement',26,[.067,.056,.044]);for(let i=0;i<(L?4:7);i++){const q=tir(1,i),a=phase+i*2.39996323+.35*q(),d=rad(a),len=.48+.31*q();tube(rac,[[0,.26,0],add(mul(d,.29),[0,.15,0]),add(mul(d,len),[0,.045,0])],[.12,.085,.025],L?4:6,a);}}
    // Ecorce de hetre presque lisse : anciennes cicatrices en oeil, plis et lichens discrets.
    if(!L){const cic=piece('cicatrices',26,[.045,.038,.033]),pli=piece('bourrelets',26,[.104,.092,.075]),lich=piece('lichen',26,[.103,.110,.080]),mousse=piece('mousse',27,[.034,.046,.017]);
      for(let i=0;i<23;i++){const q=tir(2,i),y=.26+8.45*q(),a=T*q(),d=rad(a),u=[-d[2],0,d[0]],v=[0,1,0],c=add(centre(y),mul(d,prof(y)*.99));
        const l=.065+.16*q(),w=.025+.068*q();lens(pli,c,u,v,l*1.16,w*1.4,.015,true);lens(cic,add(c,mul(d,.013)),u,v,l,w*.50,.006,true);}
      for(let i=0;i<28;i++){const q=tir(3,i),y=i<15?.08+.68*q():1+6.6*q(),a=i<15?1.4+.9*q():T*q(),d=rad(a),u=[-d[2],0,d[0]],v=[0,1,0];lens(i<15?mousse:lich,add(centre(y),mul(d,prof(y)*1.01)),u,v,.05+.085*q(),.045+.085*q(),.008,true);}}
    const tw= L<2?piece('rameaux',26,[.049,.039,.028]):bo;
    const feuilles=palettes[saison].map((c,i)=>()=>piece('feuille-'+i,27,c));
    const an=phase+.6,branches=15;
    for(let i=0;i<branches;i++){const q=tir(4,i),a=an+i*2.39996323+.38*(q()-.5),y=9.01+i*.645+.51*q(),d=rad(a),side=[-d[2],0,d[0]];
      // Longueur maximale au milieu de couronne, apex retreci, ascension des charpentieres.
      const t=i/(branches-1),spread=(.55+2.42*Math.sin(Math.PI*(.18+.82*t)))*(.82+.29*q());
      const root=centre(y),mid=add(root,add(mul(d,spread*.53),[0,.26+.61*q(),0]));
      const end=add(root,add(mul(d,spread),add(mul(side,.18*(q()-.5)),[0,.80+.77*q(),0])));
      end[1]=Math.min(end[1],19.25);
      const br=.112*(1-.64*t)*(.80+.23*q());
      if(L<2)tube(bo,[root,mix(root,mid,.45),mid,end],[br,br*.76,br*.48,.009],L?4:6,a);
      else tube(bo,[root,end],[br,.009],3,a);
      const fan=L===0?3:L===1?2:2;
      for(let j=0;j<fan;j++){const k=tir(5,i*3+j),sign=j%2?1:-1,base=j===0?mix(root,mid,.76):mix(mid,end,.15+.33*j),az=a+sign*(.72+.65*k());
        const tip=add(base,add(mul(rad(az),.60+.58*k()),[0,.34+.88*k(),0]));tip[1]=Math.min(tip[1],19.42);
        const rr=br*(.28-.045*j);if(L===0)tube(tw,[base,mix(base,tip,.45),tip],[rr,rr*.55,.003],4,az);
        const nc=L===0?3:L===1?2:1;
        for(let c=0;c<nc;c++){const z=tir(6,i*12+j*4+c),f=.21+.77*(c+.5)/nc,anchor=mix(base,tip,f);
          const count=L===0?8:L===1?3:1;
          for(let m=0;m<count;m++){const h=tir(7,i*108+j*36+c*12+m);if(saison==='hiver'&&h()>.13)continue;
            const alpha=az+(m*2.39996323)+.85*(h()-.5),out=rad(alpha),u=unit(add(out,[0,.15+.70*h(),0]));
            const [v0,v1]=frame(u),roll=(h()-.5)*2.1,v=add(mul(v0,Math.cos(roll)),mul(v1,Math.sin(roll)));
            const length=L===0?.39+.31*h():L===1?.67+.44*h():1.25+.49*h();
            const p=L===2?add(anchor,mul(out,.15)):add(anchor,add(mul(u,length*.48),mul(v,.25*(h()-.5))));
            p[1]=clamp(p[1],9.15,19.65);
            const width=length*(L===2?.74:.76+.25*h()),depth=length*(L===2?.19:.075+.045*h());
            const light=h()+.24*t-.15*(1-f),col=light<.24?0:light<.57?1:light<.88?2:3;
            lens(feuilles[col](),p,u,v,length,width,depth,L===0&&m%4===0);}
          if(L===0&&c===2&&j===0&&(saison==='printemps'||saison==='automne')){const fruit=saison==='automne',p=piece(fruit?'faines':'chatons',27,fruit?[.155,.076,.026]:[.22,.25,.061]);const a2=add(anchor,[0,-.09,0]);lens(p,a2,[0,-1,0],rad(a),fruit?.055:.075,fruit?.048:.030,.016,true);}
        }
      }
    }
    if(L===0){for(let i=0;i<6;i++){const q=tir(8,i),y=11.4+i*1.52,az=an+i*2.39996323,d=rad(az),a=centre(y),b=add(a,add(mul(d,i===5?.45:.74),[0,i===5?.48:.65,0]));tube(tw,[a,b],[.022,.004],3,az);for(let j=0;j<7;j++){if(saison==='hiver'&&q()>.13)continue;const e=rad(az+j*2.39996323),u=unit(add(e,[0,.25+.45*q(),0])),[v]=frame(u),c=add(b,add(mul(e,.15+.34*q()),[0,.38*(q()-.5),0]));c[1]=Math.min(c[1],19.77);lens(feuilles[j%3](),c,u,v,.31+.19*q(),.24+.12*q(),.035,false);}}}
    // Vent : cisaillement continu uniquement au-dessus de la naissance du houppier.
    const w=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;if(w){for(const p of pieces)for(const tri of p.tri){for(let i=0;i<3;i++){const v=tri[i],t=Math.max(0,(v[1]-9)/11),n=tri[i+3];tri[i]=add(v,[.26*w*t*t,0,.09*w*t*t]);tri[i+3]=unit([n[0],n[1]-2*t*w*(.26*n[0]+.09*n[2])/11,n[2]]);}}}
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
