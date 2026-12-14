(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='herbe-haute-seche-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function rng(g,i){
    let s=typeof g==='number'&&Number.isFinite(g)?g>>>0:463;
    if(typeof g==='string'){s=2166136261;for(let j=0;j<g.length;j++)s=Math.imul(s^g.charCodeAt(j),16777619);}
    s=(s^Math.imul(i+1,0x9e3779b1))>>>0;
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  function frame(w,a,ref){
    const u=unit(cross(ref||(Math.abs(w[1])>.9?[0,0,1]:[0,1,0]),w)),v=cross(w,u);
    return [add(mul(u,Math.cos(a)),mul(v,Math.sin(a))),add(mul(v,Math.cos(a)),mul(u,-Math.sin(a)))];
  }
  function face(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));
    // Les normales des flancs sont lissées, celles des coupes sont planes.
    p.tri.push([a,b,c,...[na,nb,nc].map(v=>dot(n,v)>1e-8?v:n)]);
  }
  // Section elliptique fermée, orientée par la tangente locale ; côtes modelées.
  function tube(p,pts,largeurs,epaisseurs,n,az,sol){
    const rings=[],norms=[],axes=[],ref=sol?[0,0,1]:[0,1,0];
    for(let k=0;k<pts.length;k++){
      const w=k===0&&sol?[0,1,0]:unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(0,k-1)]));
      const [u,v]=frame(w,az,ref),row=[],nr=[];axes.push(w);
      for(let j=0;j<n;j++){
        const a=j*TAU/n,c=Math.cos(a),s=Math.sin(a);
        row.push(add(pts[k],add(mul(u,c*largeurs[k]),mul(v,s*epaisseurs[k]))));
        nr.push(unit(add(mul(u,c/largeurs[k]),mul(v,s/epaisseurs[k]))));
      }
      rings.push(row);norms.push(nr);
    }
    for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){
      const l=(j+1)%n,a=rings[k],b=rings[k+1],u=norms[k],v=norms[k+1];
      face(p,a[j],a[l],b[l],u[j],u[l],v[l]);face(p,a[j],b[l],b[j],u[j],v[l],v[j]);
    }
    const last=rings.length-1;
    for(let j=1;j<n-1;j++){
      const a=rings[0],b=rings[last],d=mul(axes[0],-1),e=axes[last];
      face(p,a[0],a[j+1],a[j],d,d,d);face(p,b[0],b[j],b[j+1],e,e,e);
    }
  }
  // Glume ou lame sèche : deux pointes, ventre elliptique réellement volumique.
  function fuseau(p,a,b,rx,rz,az,n=4,t=.42){
    const w=unit(sub(b,a)),[u,v]=frame(w,az),m=mix(a,b,t),ring=[],ns=[];
    for(let j=0;j<n;j++){
      const q=j*TAU/n,c=Math.cos(q),s=Math.sin(q);
      ring.push(add(m,add(mul(u,rx*c),mul(v,rz*s))));
      ns.push(unit(add(mul(u,c/rx),mul(v,s/rz))));
    }
    for(let j=0;j<n;j++){
      const k=(j+1)%n;face(p,a,ring[k],ring[j],mul(w,-1),ns[k],ns[j]);
      face(p,b,ring[j],ring[k],w,ns[j],ns[k]);
    }
  }
  const teintes={
    printemps:[[.18,.19,.055],[.25,.245,.09],[.39,.32,.13],[.49,.39,.17],[.12,.135,.034],[.24,.24,.065],[.34,.27,.12]],
    ete:[[.27,.20,.074],[.40,.31,.12],[.57,.44,.19],[.65,.53,.27],[.18,.175,.05],[.37,.29,.12],[.34,.23,.09]],
    automne:[[.32,.23,.095],[.47,.36,.158],[.58,.42,.18],[.67,.51,.255],[.22,.15,.043],[.40,.26,.092],[.30,.19,.065]],
    hiver:[[.22,.16,.075],[.35,.27,.13],[.44,.36,.19],[.54,.46,.27],[.17,.125,.061],[.31,.24,.123],[.25,.175,.08]]
  };
  const noms=['chaumes-ombres','chaumes-clairs','glumes-or','glumes-claires','lames-ombres','lames-paille','cassures'];
  B.poste[NOM]={placement:{recul:[.45,2.1],pas:.68,souplesse:.86,rayon:.58,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const palette=Object.prototype.hasOwnProperty.call(teintes,o.saison)?teintes[o.saison]:teintes.automne;
      const saison=palette===teintes.hiver?.78:palette===teintes.printemps?.88:1;
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=noms.map((nom,i)=>({nom:'poste-'+NOM+'-'+nom,tri:[],mat:27,couleur:palette[i].slice(),groupe:NOM}));
      const ids=loin?[0,2,4,5,7,8,10,12,13,16,18,21]:Array.from({length:22},(_,i)=>i);
      for(const i of ids){
        const r=rng(o.graine,i),az=i*2.39996323+.48*(r()-.5),dist=i===0?0:Math.sqrt(i/22)*(.17+.07*r());
        const x=dist*Math.cos(az),z=dist*Math.sin(az),casse=i%5===4||i===21;
        const h=i===0?.81:casse?.27+.29*r():.52+.25*r();
        const incl=.045+.115*r(),vx=Math.cos(az)*incl+.07*vent,vz=Math.sin(az)*incl;
        const ond=.009+.012*r();
        const courbe=t=>[x+vx*t*t+ond*Math.sin(t*TAU)*Math.sin(az),h*t,z+vz*t*t-ond*Math.sin(t*TAU)*Math.cos(az)];
        const radius=.0018+.0012*r(),rot=r()*TAU;
        const ts=loin?[0,.52,1]:[0,.25,.5,.75,1];
        const rr=ts.map(t=>radius*(1-.59*t)*(1+.12*Math.sin(t*TAU*2.1)));
        const pts=ts.map(courbe),f=pieces[casse?6:i%2];
        tube(f,pts,rr,rr,loin?3:4,rot,true);
        const b=courbe(1),w=unit(sub(b,courbe(.9)));
        if(casse&&!loin){
          const [u]=frame(w,rot);
          fuseau(f,add(b,mul(w,-.009)),add(b,add(mul(w,.014),mul(u,.002))),radius*.47,radius*.26,rot,3);
        }
        if(!casse){
          const len=i===0?.09:(.075+.039*r())*saison,tip=add(b,mul(w,len));
          if(loin){fuseau(pieces[2+i%2],b,tip,.008,.005,rot,4,.48);}
          else{
            // Six glumes alternées, proches du rachis, avec écartement irrégulier.
            const [u,v]=frame(w,rot);
            for(let j=0;j<6;j++){
              const t=j/6,ang=j*2.39996323+.38*r(),d=add(mul(u,Math.cos(ang)),mul(v,Math.sin(ang)));
              const a=add(b,mul(w,len*t*.84));
              const e=add(a,add(mul(w,len*(.30+.09*r()-.13*t)),mul(d,(.009+.005*r())*(1-.65*t))));
              fuseau(pieces[2+(i+j)%2],a,e,.0032*(1-.42*t),.0018*(1-.42*t),ang,4,.44);
            }
            // Rachis continu : volume triangulaire très effilé.
            fuseau(pieces[3],b,tip,.0007,.00045,rot,3,.4);
          }
        }
        if((!loin&&i<18)||(loin&&[0,5,10,16].includes(i))){
          const t=.14+.26*r(),a=courbe(t),ang=az+1.1*(r()-.5),d=[Math.cos(ang),0,Math.sin(ang)];
          const l=.15+.17*r(),lift=(.045+.095*r())*saison;
          const q=add(a,add(mul(d,l*.30),[0,lift*.8,0]));
          const mid=add(a,add(mul(d,l*.65),[0,lift,0]));
          const tip=add(a,add(mul(d,l),[0,lift*.3,0])),width=.005+.004*r();
          if(loin)fuseau(pieces[5],a,tip,width,.0012,ang);
          else tube(pieces[4+i%2],[a,q,mid,tip],[width*.26,width,width*.63,width*.08],[.0007,.0011,.0007,.00023],4,.13*Math.sin(ang),false);
        }
      }
      // Litière de lames encore attachées aux pieds, en quatre directions.
      if(!loin)for(let i=0;i<4;i++){
        const r=rng(o.graine,30+i),az=i*TAU/4+.5*r(),d=[Math.cos(az),0,Math.sin(az)];
        const a=mul(d,.06+.05*r());a[1]=.004;
        const b=add(a,add(mul(d,.055),[0,.09*saison,0]));
        const c=add(a,add(mul(d,.14),[0,.13*saison,0]));
        const e=add(a,add(mul(d,.24+.06*r()),[0,.075*saison,0]));
        tube(pieces[4+i%2],[a,b,c,e],[.002,.007,.004,.0005],[.0006,.001,.0008,.0002],4,.15,false);
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
