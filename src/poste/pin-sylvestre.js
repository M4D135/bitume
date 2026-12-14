(function(B){'use strict';
  B.poste=B.poste||{};
  // Pinus sylvestris adulte : fût dégagé, écorce écailleuse, cimes tabulaires.
  const TAU=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const dir=a=>[Math.cos(a),0,Math.sin(a)], haut=[0,1,0];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 78;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),s|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(w){const u=unit(cross(w,Math.abs(w[1])>.92?[1,0,0]:haut));return [u,cross(w,u)];}
  function face(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));
    const ok=v=>dot(n,v)>.04?v:unit(add(v,mul(n,.10-dot(n,v))));
    p.tri.push([a,b,c,ok(na),ok(nb),ok(nc)]);
  }
  // Tubes à anneaux continus, normales radiales avec correction de la conicité.
  // Le repère est transporté le long de la courbe, sans torsion brutale.
  function tube(points,radii,n,pick,phase=0,rough=0){
    const rings=[], normals=[], axes=[];let u;
    for(let k=0;k<points.length;k++){
      const a=points[Math.max(0,k-1)], b=points[Math.min(points.length-1,k+1)], w=unit(sub(b,a));
      axes.push(w);u=u?unit(sub(u,mul(w,dot(w,u)))):frame(w)[0];const v=cross(w,u);
      const slope=(radii[Math.max(0,k-1)]-radii[Math.min(points.length-1,k+1)])/Math.hypot(...sub(b,a));
      const ring=[],ns=[];
      for(let j=0;j<n;j++){
        const t=phase+j*TAU/n, radial=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));
        const relief=1+rough*(.62*Math.sin(5*t+.27*k)+.38*Math.cos(3*t-.41*k));
        let pos=add(points[k],mul(radial,radii[k]*relief));
        if(k===0&&points[k][1]===0)pos=[pos[0],0,pos[2]];
        ring.push(pos);ns.push(unit(add(radial,mul(w,slope))));
      }rings.push(ring);normals.push(ns);
    }
    for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){
      const i=(j+1)%n,p=pick(k,j),a=rings[k],b=rings[k+1],na=normals[k],nb=normals[k+1];
      face(p,a[j],a[i],b[i],na[j],na[i],nb[i]);face(p,a[j],b[i],b[j],na[j],nb[i],nb[j]);
    }
    const last=rings.length-1;
    for(let j=0;j<n;j++){const i=(j+1)%n,down=mul(axes[0],-1),up=axes[last];
      face(pick(0,j),points[0],rings[0][i],rings[0][j],down,down,down);
      face(pick(last-1,j),points[last],rings[last][j],rings[last][i],up,up,up);
    }
  }
  // Faisceau fuselé, fermé à ses deux pointes, normale continue autour du bouquet.
  function fuseau(p,a,b,rx,ry,angle=0,n=3){
    const w=unit(sub(b,a)), [u,v]=frame(w), m=mix(a,b,.42), q=[],ns=[];
    for(let j=0;j<n;j++){const t=angle+j*TAU/n,c=Math.cos(t),s=Math.sin(t);
      q.push(add(m,add(mul(u,rx*c),mul(v,ry*s))));ns.push(unit(add(mul(u,c/rx),mul(v,s/ry))));}
    for(let j=0;j<n;j++){const i=(j+1)%n;face(p,a,q[i],q[j],mul(w,-1),ns[i],ns[j]);face(p,b,q[j],q[i],w,ns[j],ns[i]);}
  }
  const couleurs={printemps:[[.034,.079,.030],[.062,.120,.045],[.104,.169,.057]],
    ete:[[.026,.061,.031],[.041,.090,.044],[.069,.128,.057]],
    automne:[[.028,.057,.028],[.049,.083,.037],[.084,.119,.047]],
    hiver:[[.026,.051,.035],[.041,.073,.047],[.059,.098,.060]]};
  B.poste['pin-sylvestre']={placement:{recul:[5,16],pas:7.8,souplesse:.20,rayon:6.1,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), L=o.niveau===1?1:o.niveau===2?2:0;
      const saison=typeof o.saison==='string'&&Object.hasOwn(couleurs,o.saison)?o.saison:'automne', vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const r=(f,i)=>rng(s^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const pieces=[], tab=Object.create(null);
      const piece=(nom,mat,couleur)=>tab[nom]||(pieces.push(tab[nom]={nom:'poste-pin-sylvestre-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'pin-sylvestre'}),tab[nom]);
      const bas=piece('tronc-brun',26,[.083,.049,.028]), orange=piece('tronc-roux',26,[.235,.093,.041]);
      const ombre=L===0?piece('tronc-fissures',26,[.046,.028,.017]):bas;
      const eclat=L===0?piece('tronc-ecailles',26,[.317,.145,.066]):orange;
      const bois=piece('branches',26,[.117,.064,.033]), mort=piece('branches-mortes',26,[.125,.102,.077]);
      const vert=couleurs[saison].map((c,i)=>piece('aiguilles-'+i,27,c));
      const cone=L<2?piece('cones',26,saison==='printemps'?[.105,.096,.038]:[.126,.077,.041]):null;
      const rr=r(1,0), az=rr()*TAU, flex=dir(az), baseR=.32+.055*rr(), courbe=.25+.42*rr();
      const axe=y=>add([0,y,0],add(mul(flex,courbe*(Math.sin(y*.19)*.65+Math.pow(y/18,2)*.85)),[vent*.15*Math.pow(y/18,3),0,0]));
      const rayon=y=>baseR*(.91*Math.pow(Math.max(.003,1-y/18),.78)+.09*Math.exp(-y*.8))*(1+.36*Math.exp(-y*2));
      const h=L===0?[0,.32,1,2.4,4,6,8,9.5,11,13,15,16.5,17.4,18]:L===1?[0,.6,3,6,9,12,15,17,18]:[0,3,8,12,16,18];
      tube(h.map(axe),h.map(rayon),L===0?12:L===1?8:5,(k,j)=>{const y=(h[k]+h[k+1])*.5;
        return y<7.8+(L===0?1.35*Math.sin(j*2.39+k*.41):0)?(L===0&&(j+2*k)%7===0?ombre:bas):(L===0&&(j+3*k)%8===0?eclat:orange);},az,L===0?.12:.04);
      if(L===0){ // Petites écailles saillantes, irrégulières et discontinues.
        for(let i=0;i<175;i++){
          const q=r(2,i),y=.26+15.2*q(),a=q()*TAU,d=dir(a), rad=rayon(y)*(.94+.10*q());
          const c=add(axe(y),mul(d,rad)),len=.08+.30*q(),p=y<7.8?(i%3?bas:ombre):(i%3?orange:eclat);
          fuseau(p,add(c,[0,-len*.44,0]),add(c,[0,len*.56,0]),.023+.026*q(),.009+.013*q(),a,3);
        }
      }
      for(let i=0;i<(L===2?3:7);i++){
        const q=r(3,i),y=2.2+i*(L===2?2.3:.88)+.28*q(),a=az+i*2.399+q()*.6,d=dir(a),b=axe(y);
        const len=.65+.95*q(),mid=add(b,add(mul(d,len*.52),[0,.13+.2*q(),0])),end=add(b,add(mul(d,len),[0,-.20+.25*q(),0]));
        tube([b,mid,end],[.061-.003*i,.034,.007],L===0?5:3,()=>mort,a);
      }
      // Verticilles non concentriques : une branche, plusieurs ramifications
      // décalées, puis des bouquets rayonnants à l'extrémité des rameaux.
      function bouquet(c,d,q,scale,index){
        const a=Math.atan2(d[2],d[0]), n=L===0?5:L===1?2:1;
        for(let k=0;k<n;k++){
          const t=a+(k-(n-1)/2)*(L===2?.90:L===1?.92:.57)+(q()-.5)*.24;
          const dd=dir(t), start=add(c,add(mul(dd,-.095*scale),[0,(q()-.5)*.24*scale,0]));
          const len=scale*(.32+.46*q()), lift=scale*(-.23+.61*q());
          const end=add(start,add(mul(dd,len),[0,lift+vent*.035*scale,0]));
          const w=scale*(L===0?.108:L===1?.185:.37)*( .78+.44*q());
          fuseau(vert[(index+k)%3],start,end,w,w*(L===2?.32:L===1?.49:.66),L===2?(q()-.5)*.6:q()*TAU,3);
        }
      }
      for(let i=0;i<20;i++){
        if(L===2&&(i%2===1||i===2))continue;
        const q=r(4,i),y=9.7+Math.floor(i/4)*1.70+(.25+.62*q())+(i%4)*.16,a=az+i*2.399963+(q()-.5)*.72,d=dir(a),side=dir(a+Math.PI/2);
        const crown=Math.sin(Math.PI*(i+2)/25),len=(.76+2.95*crown)*(.63+.45*q());
        const b=axe(y),m=add(b,add(mul(d,len*.50),[0,-.30+.54*q(),0]));
        const end=add(b,add(mul(d,len),[0,.04+.72*q(),0]));
        const rb=(.09+.025*q())*(1-i*.026);
        if(L===2)tube([b,end],[rb,.009],3,()=>bois,a);
        else tube([b,m,end],[rb,rb*.66,.009],L===0?5:3,()=>bois,a);
        const count=L===0?5:L===1?3:2;
        for(let j=0;j<count;j++){
          const f=L===0?j:L===1?j*2:j*4, z=r(5,i*6+f),t=.22+f*.17;
          const start=L===2?mix(b,end,t):t<.5?mix(b,m,t*2):mix(m,end,(t-.5)*2);
          const lateral=(f%2?1:-1)*(.63+.88*z())*(1-.45*t), out=.25+.64*z();
          const v=unit(add(mul(d,out),mul(side,lateral*1.6)));
          const tip=add(start,add(add(mul(d,out),mul(side,lateral)),[0,.13+.29*z(),0]));
          if(L<2)tube([start,tip],[.022*(1-.45*t),.004],L===0?4:3,()=>bois,a);
          else fuseau(bois,start,tip,.024,.021,a);
          const m2=mix(start,tip,.72),scale=(.92+.36*z())*(1-.20*i/20)*(L===0?1.16:L===1?1.62:2.08);
          bouquet(tip,v,z,scale,i+f);
          if(L===0){bouquet(m2,unit(add(v,mul(side,.72))),z,scale*.79,i+f+1);bouquet(mix(start,tip,.46),unit(sub(v,mul(side,.82))),z,scale*.71,i+f+2);}
          if(L===1&&f!==2)bouquet(m2,unit(sub(v,mul(side,.5))),z,scale*.90,i+f+1);
          if(cone&&((i+f)%5===0)){const p=add(tip,[0,-.035,0]);fuseau(cone,p,add(p,[.022,-.095,.015]),.031,.024,a,4);}
        }
        bouquet(end,d,r(6,i),L===0?.91:L===1?1.14:1.45,i);
        if(L===0){const z=r(8,i);for(let j=0;j<2;j++){
          const base=add(end,mul(d,.04*j)),tip=add(base,add(mul(dir(a+(j-.5)*.68),.075+.03*z()),[0,.045,0]));
          fuseau(vert[(i+j)%3],base,tip,.0035,.002,a);
        }}
      }
      // Flèche courte et bouquets apicaux, sans dépasser les 18 m du fût.
      for(let i=0;i<(L===2?1:4);i++){
        const q=r(7,i),a=az+i*2.4,d=dir(a),p=add(axe(17.25+i*.12),mul(d,.16));
        bouquet(p,d,q,L===2?.80:.57,i);
      }
      // Hauteur exacte ; mise à l'échelle affine et normales inverse-transposées.
      let ymax=18;for(const p of pieces)for(const t of p.tri)for(let k=0;k<3;k++)ymax=Math.max(ymax,t[k][1]);
      const sy=18/ymax, positions=new Map(), normales=new Map();
      for(const p of pieces)for(const t of p.tri)for(let k=0;k<6;k++){
        const v=t[k], map=k<3?positions:normales;
        if(!map.has(v))map.set(v,k<3?[v[0],v[1]*sy,v[2]]:unit([v[0],v[1]/sy,v[2]]));
        t[k]=map.get(v);
      }
      for(const p of pieces)for(const t of p.tri){
        const n=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));
        for(let k=3;k<6;k++)if(dot(n,t[k])<=.025)t[k]=unit(add(t[k],mul(n,.08-dot(n,t[k]))));
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
