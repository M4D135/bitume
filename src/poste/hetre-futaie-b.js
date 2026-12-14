(function(B){'use strict';B.poste=B.poste||{};
  // Fagus sylvatica : fût haut, écorce grise et couronne étagée asymétrique.
  const NOM='hetre-futaie-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 358;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  function frame(w){const u=unit(cross(w,Math.abs(w[1])>.9?[1,0,0]:[0,1,0]));return [u,cross(w,u)];}
  function tri(p,a,b,c,na,nb,nc){const f=unit(cross(sub(b,a),sub(c,a)));
    // Au pli marqué, limiter la normale à l'hémisphère de la face.
    const n=v=>dot(v,f)>.04?v:unit(add(v,mul(f,.12-dot(v,f))));
    p.tri.push([a,b,c,n(na),n(nb),n(nc)]);}
  // Anneaux continus : le profil longitudinal et l'irrégularité des rayons
  // donnent un bois lissé, les disques terminaux ont leur propre normale.
  function tube(p,pts,rs,n,phase,ond){const rings=[],norm=[],axes=[];
    for(let k=0;k<pts.length;k++){
      const w=k===0&&pts[k][1]===0?[0,1,0]:unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(k-1,0)]));axes.push(w);
      // Transport du premier axe, sans rotation brusque du profil.
      let u=k?unit(sub(axes[k-1].u,mul(w,dot(axes[k-1].u,w)))):frame(w)[0];
      w.u=u;const v=cross(w,u);const ring=[],ns=[];
      for(let j=0;j<n;j++){
        const a=phase+TAU*j/n,rad=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
        const r=rs[k]*(1+ond*(.65*Math.sin(3*a+.22*k)+.35*Math.cos(5*a-.31*k)));
        ring.push(add(pts[k],mul(rad,r)));ns.push(rad);
      }rings.push(ring);norm.push(ns);
    }
    for(let k=0;k<pts.length-1;k++)for(let j=0;j<n;j++){
      const h=(j+1)%n,a=rings[k][j],b=rings[k][h],c=rings[k+1][h],d=rings[k+1][j];
      tri(p,a,b,c,norm[k][j],norm[k][h],norm[k+1][h]);tri(p,a,c,d,norm[k][j],norm[k+1][h],norm[k+1][j]);}
    for(const k of [0,pts.length-1]){const nrm=mul(axes[k],k?1:-1);for(let j=0;j<n;j++){
      const h=(j+1)%n;tri(p,pts[k],rings[k][k?j:h],rings[k][k?h:j],nrm,nrm,nrm);}}
  }
  // Limbe fermé, ovale pointu de hêtre. Deux faces bombées, nervure centrale
  // et bords fins ; les LOD gardent des volumes et non des panneaux croisés.
  function leaf(p,c,dir,roll,l,w,detail,r){const [u0,v0]=frame(dir),u=add(mul(u0,Math.cos(roll)),mul(v0,Math.sin(roll))),v=cross(dir,u);
    const q=[], n=detail===1?5:4, bend=.10*l*(r()-.5);
    for(let j=0;j<n;j++){const a=detail===1?[0,1.15,2.38,3.90,5.13][j]:TAU*j/n;const x=Math.cos(a)*l*.5,y=Math.sin(a)*w*.5;
      q.push(add(c,add(mul(dir,x),add(mul(u,y*(1+.14*(r()-.5))),mul(v,bend*Math.cos(a))))));}
    const top=add(c,mul(v,l*(detail===2?.23:detail===1?.046:.085))),bot=add(c,mul(v,-l*(detail===2?.17:detail===1?.018:.045)));
    // dir × u = v ; ordre du contour vers la face supérieure.
    for(let j=0;j<n;j++){const h=(j+1)%n;
      const f=unit(cross(sub(q[j],top),sub(q[h],top))),g=unit(cross(sub(q[h],bot),sub(q[j],bot)));
      tri(p,top,q[j],q[h],v,unit(add(v,f)),unit(add(v,f)));
      tri(p,bot,q[h],q[j],mul(v,-1),unit(add(mul(v,-1),g)),unit(add(mul(v,-1),g)));}
  }
  const couleurs={
    printemps:[[.065,.13,.025],[.115,.20,.035],[.16,.25,.045],[.035,.075,.014]],
    ete:[[.028,.065,.012],[.051,.105,.018],[.076,.134,.025],[.019,.043,.009]],
    automne:[[.150,.096,.016],[.30,.16,.026],[.49,.28,.045],[.086,.059,.014]],
    hiver:[[.105,.050,.017],[.18,.085,.023],[.25,.13,.033],[.063,.033,.012]]};
  B.poste[NOM]={placement:{recul:[3.0,15],pas:5.4,souplesse:.20,rayon:5.8,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine),lod=o.niveau===2?2:o.niveau===1?1:0;
    const saison=Object.prototype.hasOwnProperty.call(couleurs,o.saison)?o.saison:'automne';
    const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0, pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(p);return p;};
    const tronc=piece('tronc',26,[.10,.092,.079]), bois=piece('charpente',26,[.066,.057,.044]);
    const feuilles=couleurs[saison].map((c,i)=>piece('limbe-'+i,27,c));
    const reproduction=lod===0&&(saison==='printemps'||saison==='automne')?piece(saison==='printemps'?'chatons':'faines',27,saison==='printemps'?[.15,.12,.038]:[.10,.049,.018]):null;
    const r=rng(s^0x9182fa35), phase=r()*TAU, dx=.36*(r()-.5), dz=.36*(r()-.5);
    const axe=y=>[dx*(y/20)+.10*Math.sin(y*.48+phase)*Math.min(y/2,1)+vent*.18*(y/20)**3,y,dz*(y/20)+.08*Math.sin(y*.37)*Math.min(y/2,1)];
    const ys=lod===0?[0,.22,.65,1.8,3.8,6.1,8.9,11.3,13.8,16.2,18.3,20]:lod===1?[0,.55,2.4,6,9,13,16.8,20]:[0,1,9,15,20];
    const radius=y=>.32*(1-y/20)**.69+.012+.16*Math.exp(-y*3.1);
    tube(tronc,ys.map(axe),ys.map(radius),lod===0?12:lod===1?8:5,phase,.075);
    // Les branches basses émergent au-dessus de neuf mètres. L'azimut et
    // l'espacement sont irréguliers, avec des fourches latérales ascendantes.
    for(let i=0;i<15;i++){
      const b=rng(s^Math.imul(i+1,0x9e3779b1)), y=9.18+i*.61+.64*b(), t=(y-9)/11;
      const az=phase+i*2.39996323+.70*(b()-.5), d=[Math.cos(az),0,Math.sin(az)];
      const side=[-d[2],0,d[0]], span=(.62+2.9*Math.sin(Math.PI*(.18+.84*t)))*(.72+.37*b());
      const a=axe(y), elbow=add(a,add(mul(d,span*.42),[0,.62+.4*b(),0]));
      const end=add(a,add(mul(d,span*.85),add(mul(side,.48*(b()-.5)),[0,Math.min(1.7,19.5-y),0])));
      const rb=.10*(1-.64*t)*(.80+.32*b());
      if(lod!==2||i%2===0)tube(bois,lod===0?[a,mix(a,elbow,.37),elbow,end]:lod===1?[a,elbow,end]:[a,end],lod===0?[rb,rb*.78,rb*.48,.012]:lod===1?[rb,rb*.50,.012]:[rb,.012],lod===0?6:lod===1?4:3,b()*TAU,.04);
      for(let j=0;j<4;j++){
        const k=rng(s^Math.imul(i*4+j+1,0x85ebca6b)), f=.40+j*.17+.06*k();
        const attach=f<.5?mix(a,elbow,f*2):mix(elbow,end,(f-.5)*2);
        const lateral=(j%2?1:-1)*(.28+.86*k()), reach=j===0?-.24+.36*k():.20+.60*k();
        let c=add(attach,add(mul(side,lateral),add(mul(d,reach),[0,.30+.62*k(),0])));
        c[1]=Math.min(c[1],19.46);c[0]+=vent*.21;c[2]+=vent*.08;
        if(lod===0||lod===1&&j===0)tube(bois,[attach,mix(attach,c,.58),c],[rb*.28,rb*.16,.004],lod===0?4:3,k()*TAU,.025);
        if(reproduction&&j===2&&i%2===0){const fruit=add(c,[0,-.045,0]);leaf(reproduction,fruit,[0,-1,0],k()*TAU,saison==='printemps'?.055:.035,.025,false,k);}
        const amount=lod===0?18:lod===1?4:(j===3||j===2&&i%3===0?0:1);
        for(let l=0;l<amount;l++){
          const q=rng(s^Math.imul(i*100+j*20+l+1,0xc2b2ae35));
          const garde=q();if(saison==='hiver'&&garde>.13)continue;
          const angle=q()*TAU, h=q()*2-1, radial=Math.sqrt(1-h*h), rr=Math.cbrt(.10+.90*q());
          const offset=add(mul(d,Math.cos(angle)*radial*rr*(.54+.33*Math.sin(i+j))),add(mul(side,Math.sin(angle)*radial*rr*.82),[0,h*rr*.79,0]));
          const centre=add(c,mul(offset,lod===2?.37:1));centre[1]=Math.min(lod===2?19.00:lod===1?19.45:19.68,centre[1]);
          const out=unit(add(mul(d,.55),add(offset,[0,.12*(q()-.5),0])));
          const taille=(lod===0?.57:lod===1?1.12:1.94)*(.70+.52*q());
          const color=Math.min(3,Math.floor(q()*4));leaf(feuilles[color],centre,out,q()*TAU,taille,taille*(lod===2?.77+.14*q():.49+.15*q()),lod===0?1:lod===2?2:0,q);
        }
      }
    }
    // Flèche terminale non sphérique : prolongement de la charpente.
    const top=rng(s^0xf931b23a), n=lod===0?34:lod===1?12:4;
    for(let i=0;i<n;i++){const a=top()*TAU,y=18.5+1.18*top(),rho=(.25+.75*top())*(20-y)/1.5;
      const d=[Math.cos(a),.24+.4*top(),Math.sin(a)],c=add(axe(y),[d[0]*rho,0,d[2]*rho]);
      const taille=(lod===0?.54:lod===1?.98:1.78)*(.75+.4*top());const roll=top()*TAU;
      if(saison==='hiver'&&i%5!==0)continue;c[1]=Math.min(c[1],20-taille*.51);leaf(feuilles[i%4],c,unit(d),roll,taille,taille*(lod===2?.80:.60),lod===0?1:lod===2?2:0,top);}
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
