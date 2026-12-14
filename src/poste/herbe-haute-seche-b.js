(function(B){'use strict';B.poste=B.poste||{};
  const NOM='herbe-haute-seche-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const dir=a=>[Math.cos(a),0,Math.sin(a)];
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 370;
  }
  function rng(g){let s=g>>>0;return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Primitives fermées, normales pondérées par angle, pli dur seulement si
  // la normale moyenne franchit le plan tangent (caps et nervures fines).
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]), faces=[];
    for(const t of f){
      const a=p[t[0]],b=p[t[1]],c=p[t[2]],v=unit(cross(sub(b,a),sub(c,a)));
      faces.push(v);
      for(let j=0;j<3;j++){
        const i=t[j],u=sub(p[t[(j+1)%3]],p[i]),w=sub(p[t[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(v,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));
      }
    }
    const smooth=n.map(unit);
    f.forEach((t,j)=>{const v=faces[j];piece.tri.push([...t.map(i=>p[i]),...t.map(i=>dot(v,smooth[i])>.015?smooth[i]:v)]);});
  }
  function frame(w,az){
    const d=dir(az),u=unit(sub(d,mul(w,dot(w,d)))),v=cross(w,u);
    return [u,v];
  }
  // Anneaux triangulaires autour d'une ligne courbe. L'orientation des faces
  // reste cohérente au fil de la courbe, sans triangulation en éventail visible.
  function tube(piece,c,large,epais,az,bout){
    const p=[],f=[],m=c.length;
    for(let i=0;i<m;i++){
      const w=i===0&&c[0][1]===0?[0,1,0]:unit(sub(c[Math.min(i+1,m-1)],c[Math.max(0,i-1)]));
      const [u,v]=frame(w,az);
      for(let j=0;j<3;j++){
        const a=j*TAU/3;
        p.push(add(c[i],add(mul(u,Math.cos(a)*large[i]),mul(v,Math.sin(a)*epais[i]))));
      }
    }
    f.push([0,2,1]);
    for(let i=0;i<m-1;i++)for(let j=0;j<3;j++){
      const a=i*3+j,b=i*3+(j+1)%3;
      f.push([a,b,b+3],[a,b+3,a+3]);
    }
    const k=3*(m-1);
    if(bout){p.push(bout);for(let j=0;j<3;j++)f.push([k+j,k+(j+1)%3,k+3]);}
    else f.push([k,k+1,k+2]);
    mesh(piece,p,f);
  }
  function grain(piece,a,b,rayon,epaisseur,az,t){
    const w=unit(sub(b,a)),[u,v]=frame(w,az),c=mix(a,b,t),p=[a,b],f=[];
    for(let j=0;j<3;j++){
      const a=j*TAU/3;
      p.push(add(c,add(mul(u,Math.cos(a)*rayon),mul(v,Math.sin(a)*epaisseur))));
    }
    for(let j=0;j<3;j++){const k=2+j,l=2+(j+1)%3;f.push([0,l,k],[1,k,l]);}
    mesh(piece,p,f);
  }
  function pointe(piece,a,b,r,e,az){
    const w=unit(sub(b,a)),[u,v]=frame(w,az),p=[],f=[[0,2,1]];
    for(let j=0;j<3;j++){const t=j*TAU/3;p.push(add(a,add(mul(u,r*Math.cos(t)),mul(v,e*Math.sin(t)))));}
    p.push(b);for(let j=0;j<3;j++)f.push([j,(j+1)%3,3]);mesh(piece,p,f);
  }
  const PALETTES={
    printemps:[[.125,.129,.038],[.210,.192,.075],[.185,.198,.060],[.280,.259,.097],[.105,.125,.032],[.207,.197,.070]],
    ete:[[.192,.150,.053],[.324,.257,.107],[.320,.246,.090],[.490,.378,.170],[.146,.130,.042],[.315,.256,.108]],
    automne:[[.185,.127,.046],[.345,.263,.124],[.330,.224,.088],[.545,.421,.223],[.151,.092,.032],[.328,.231,.102]],
    hiver:[[.130,.092,.041],[.224,.168,.085],[.235,.183,.089],[.345,.277,.146],[.102,.071,.032],[.191,.137,.063]]
  };
  const noms=['tiges-ombre','tiges-paille','epis-fauves','epis-clairs','limbes-bruns','limbes-paille'];
  B.poste[NOM]={
    placement:{recul:[.25,2.1],pas:.68,souplesse:.82,rayon:.96,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
      const pal=Object.hasOwn(PALETTES,o.saison)?PALETTES[o.saison]:PALETTES.automne;
      const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
      const pieces=noms.map((nom,i)=>({nom:'poste-'+NOM+'-'+nom,tri:[],mat:27,couleur:pal[i].slice(),groupe:NOM}));
      const tirage=(i,j)=>rng(g^Math.imul(i+1,0x9e3779b1)^Math.imul(j+1,0x85ebca6b));
      const r0=tirage(80,0),rotation=r0()*TAU;
      // Une touffe principale, une dissidente et des tiges esseulées ; aucune
      // couronne régulière. Les tiges mortes restent debout sous la litière.
      const centres=[[.015,-.035],[-.20,.095],[.17,.145],[-.29,-.17]];
      for(let i=0;i<30;i++){
        if(loin&&i%2)continue;
        const r=tirage(i,0),a=r()*TAU,cl=i<14?0:i<21?1:i<27?2:3;
        const rr=Math.sqrt(r())*(cl===0?.125:cl===3?.055:.085),[x,z]=centres[cl];
        const px=x+rr*Math.cos(a),pz=z+rr*Math.sin(a);
        const rac=[px*Math.cos(rotation)-pz*Math.sin(rotation),0,px*Math.sin(rotation)+pz*Math.cos(rotation)];
        const fertile=i<22, casse=!fertile&&i<28;
        const h=i===0?.9:fertile?.49+.39*r():casse?.20+.30*r():.31+.22*r();
        const az=rotation+Math.atan2(pz,px)+(r()-.5)*2.5,d=dir(az),side=dir(az+Math.PI/2);
        const bend=(fertile?.045+.16*r():.10+.16*r()),sway=(r()-.5)*.11;
        const head=fertile?.095+.040*r():0,top=h-head;
        const kink=casse?.08+.09*r():0;
        const pos=t=>add(rac,add(mul(d,bend*t*t),add(mul(side,sway*Math.sin(Math.PI*t)*t+kink*Math.max(0,t-.65)/.35),[vent*.105*t*t,top*t-(casse?.045*Math.max(0,t-.70)/.30:0),0])));
        const phase=r()*TAU,rad=.0015+.0014*r(),stem=pieces[r()<.54?1:0];
        const end=pos(1),axis=unit(sub(end,pos(.84)));
        // LOD réduit les brins mais conserve exactement leur ancrage et axe.
        const debut=pos(0);debut[1]=0;
        const t1=.30+r()*.08,t2=.67+r()*.06,mid1=pos(t1),mid2=pos(t2);
        if(loin){
          tube(stem,[debut,end],[rad*1.35,rad*.66],[rad*1.35,rad*.66],phase);
        }else{
          const c=[debut,mid1,mid2,end],rs=[rad,rad*.91,rad*.72,casse?rad*.8:rad*.48];
          if(fertile){c.push(add(end,mul(axis,head*.83)));rs.push(rad*.23);}
          tube(stem,c,rs,rs,phase);
        }
        // Les limbes bas sont froissés et retombants ; variation indépendante
        // des épis, avec nervure en volume et une extrémité très mince.
        const rl=tirage(i,1),t=.09+.28*rl();
        const p=loin?mix(debut,end,t):t<=t1?mix(debut,mid1,t/t1):mix(mid1,mid2,(t-t1)/(t2-t1));
        const la=az+(rl()<.5?-1:1)*(.5+1.25*rl()),ld=dir(la);
        const L=.11+.18*rl(),rise=.025+.09*rl(),drop=.035+.09*rl(),w=.0045+.006*rl();
        const q=add(p,add(mul(ld,L*.38),[0,rise,0])),m=add(p,add(mul(dir(la+.22*(rl()-.5)),L*.73),[0,rise*.89,0]));
        const tip=add(p,add(mul(dir(la+.48*(rl()-.5)),L),[0,Math.max(.012-p[1],rise-drop),0])),leaf=pieces[rl()<.45?4:5];
        if(loin)pointe(leaf,p,tip,w*1.3,.0012,la+Math.PI/2);
        else if(i%5!==4)tube(leaf,[p,q,m],[w*.32,w,w*.64],[.0007,.0010,.00065],la+Math.PI/2,tip);
        if(!fertile)continue;
        // Deux graminées mêlées : panicules lacunaires et épis étroits.
        // Chaque épillet a une orientation, un pied et une longueur propres.
        const rh=tirage(i,2),ouvert=rh()<.43,ha=phase+rh()*TAU;
        const fin=add(end,mul(axis,head*.83));
        const spike=pieces[rh()<.52?3:2];
        if(loin){grain(spike,end,fin,.006+rh()*.004,.0045,ha,.43);pointe(spike,mix(end,fin,.62),add(fin,[.003,.009,.002]),.0015,.001,ha);continue;}
        const n=4+2*((i%2)^(tirage(Math.floor(i/2),3)()<.5?1:0));
        for(let j=0;j<n;j++){
          const f=(j+.20+.56*rh())/n,ang=ha+j*2.399963+(rh()-.5)*1.8;
          const dd=dir(ang),point=add(end,mul(axis,head*(.11+.69*f)));
          const ram=(ouvert?.024:.006)*(.70+.65*rh())*(1-.55*f);
          const base=add(point,add(mul(dd,ram),mul(axis,.002+.006*rh())));
          const bout=add(base,add(mul(axis,(.016+.015*rh())*(1-.28*f)),mul(dd,.003+.009*rh())));
          const largeur=(ouvert?.0027:.0044)*(.65+.60*rh());
          grain(j===0||j===4?pieces[2]:spike,base,bout,largeur,largeur*.68,ang,.38+.16*rh());
          pointe(stem,point,base,.00085,.00075,ang);
          if(j===1||j===3){const awn=add(bout,add(mul(axis,.012+.020*rh()),mul(dd,.007+.015*rh())));pointe(spike,bout,awn,.00052,.00043,ang);}
        }
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
