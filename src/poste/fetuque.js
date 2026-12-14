(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Fétuque fine et brome à panicule, en mètres, sans socle ni texture.
  const TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,s) => a.map(v => v*s);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const mix = (a,b,t) => add(mul(a,1-t),mul(b,t));
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  const dirs = a => [Math.cos(a),0,Math.sin(a)];
  const palette = {
    printemps: [[.074,.133,.043],[.112,.190,.063],[.045,.087,.033],[.094,.171,.040],[.143,.223,.060],[.068,.119,.030],[.185,.144,.069],[.114,.083,.037],[.156,.216,.071],[.205,.239,.088]],
    ete: [[.149,.175,.064],[.229,.229,.090],[.080,.112,.040],[.159,.194,.058],[.261,.243,.094],[.104,.137,.045],[.242,.171,.081],[.141,.099,.042],[.266,.220,.098],[.355,.291,.133]],
    automne: [[.145,.128,.045],[.236,.176,.065],[.071,.090,.037],[.169,.145,.048],[.272,.183,.068],[.102,.112,.040],[.213,.130,.056],[.108,.066,.029],[.251,.178,.068],[.390,.283,.132]],
    hiver: [[.127,.106,.065],[.193,.167,.112],[.061,.075,.042],[.152,.125,.076],[.242,.204,.128],[.087,.092,.047],[.166,.120,.070],[.090,.065,.037],[.175,.134,.077],[.245,.200,.126]]
  };
  const noms = ['fetuque-ombre','fetuque-claire','fetuque-verte','brome-ombre','brome-clair','brome-vert','brins-couches','litiere','chaumes','epillets'];
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g === 'string') {
      let s=2166136261;
      for(let i=0;i<g.length;i++) s=Math.imul(s^g.charCodeAt(i),16777619);
      return s>>>0;
    }
    return 59;
  }
  function rng(s) {
    return () => {
      s=(s+0x6d2b79f5)>>>0;
      let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // Anneaux triangulaires fermés, nervure en V. Normales pondérées par angle,
  // avec pli conservé si la moyenne franchit le plan tangent d'une face.
  function mesh(piece,p,f) {
    const n=p.map(()=>[0,0,0]), faces=[];
    for(const ids of f) {
      const a=p[ids[0]], b=p[ids[1]], c=p[ids[2]], v=unit(cross(sub(b,a),sub(c,a)));
      faces.push(v);
      for(let j=0;j<3;j++) {
        const i=ids[j], u=sub(p[ids[(j+1)%3]],p[i]), w=sub(p[ids[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(v,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));
      }
    }
    const smooth=n.map(unit);
    f.forEach((ids,k)=>piece.tri.push([...ids.map(i=>p[i]),...ids.map(i=>dot(smooth[i],faces[k])>1e-5?smooth[i]:faces[k])]));
  }
  function bez(p,t) {
    const q=p.slice();
    for(let i=3;i>0;i--) for(let j=0;j<i;j++) q[j]=mix(q[j],q[j+1],t);
    return q[0];
  }
  function tangent(p,t) {
    return unit(add(add(mul(sub(p[1],p[0]),(1-t)*(1-t)),mul(sub(p[2],p[1]),2*t*(1-t))),mul(sub(p[3],p[2]),t*t)));
  }
  function blade(piece,p,az,width,thick,detail) {
    const ts=detail===3?[.20,.50,.79]:detail===2?[.27,.68]:[.40];
    const points=[p[0]], f=[], cote=[-Math.sin(az),0,Math.cos(az)];
    for(const t of ts) {
      const c=bez(p,t), v=tangent(p,t);
      const s=unit(sub(cote,mul(v,dot(cote,v)))), n=cross(v,s);
      const w=width*(1-.83*t), d=thick*(1-.68*t);
      points.push(add(c,mul(s,-w)),add(c,mul(s,w)),add(c,mul(n,d)));
    }
    const end=points.push(p[3])-1;
    for(let i=0;i<3;i++) {
      const j=(i+1)%3;
      f.push([0,1+j,1+i]);
      for(let k=0;k<ts.length-1;k++) {
        const a=1+k*3,b=a+3;
        f.push([a+i,a+j,b+j],[a+i,b+j,b+i]);
      }
      const a=1+(ts.length-1)*3;
      f.push([a+i,a+j,end]);
    }
    mesh(piece,points,f);
  }
  function fuseau(piece,a,b,w,d,az) {
    blade(piece,[a,mix(a,b,.33),mix(a,b,.67),b],az,w,d,1);
  }
  // Limite à la parcelle, sans écraser ses côtés en un rectangle de végétation.
  function portee(p,d,r) {
    for(const [i,l] of [[0,.988],[2,.488]]) {
      if(Math.abs(d[i])>1e-8) r=Math.min(r,(Math.sign(d[i])*l-p[i])/d[i]);
    }
    return Math.max(.014,r);
  }
  function arc(p,d,r,h,tip) {
    const q=(t,y)=>[p[0]+d[0]*r*t,y,p[2]+d[2]*r*t];
    return [p,q(.09,h),q(.57,Math.min(.695,h*1.12)),q(1,tip)];
  }
  const clumps = [[-.73,-.19,28],[-.50,.19,18],[-.32,-.27,24],[-.10,.14,16],[.12,-.11,30],[.32,.27,20],[.49,-.24,24],[.73,.14,14],[-.62,.02,20],[.66,-.02,14]];
  B.poste.fetuque = {
    placement:{recul:[.18,2.4],pas:1.75,souplesse:.88,rayon:1.12,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{};
      const g=seed(o.graine), loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.prototype.hasOwnProperty.call(palette,o.saison)?o.saison:'automne';
      const hiver=saison==='hiver', printemps=saison==='printemps';
      const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
      const pieces=[], index=[];
      const piece=i=>{
        if(!index[i]) {
          index[i]={nom:'poste-fetuque-'+noms[i],tri:[],mat:27,couleur:palette[saison][i].slice(),groupe:'fetuque'};
          pieces.push(index[i]);
        }
        return index[i];
      };
      const tirage=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const racines=clumps.map(([x,z],i)=>{const r=tirage(1,i);return [x+.075*(r()-.5),0,z+.065*(r()-.5)];});
      // Des éventails inégaux, certains presque à plat ; pas de couronne régulière.
      clumps.forEach(([, ,n],i)=>{
        const r=tirage(2,i), phase=r()*TAU, base=racines[i];
        const brome=i===1||i===3||i===5||i===7||i===9;
        for(let j=0;j<(loin?3:n);j++) {
          const k=loin?j*4:j, t=tirage(3,i*32+k);
          const az=phase+k*2.39996323+.65*(t()-.5)+vent*.28, d=dirs(az);
          const root=add(base,[.095*(t()-.5),0,.075*(t()-.5)]);
          const couche=(k+i*3)%7===0||(hiver&&(k+i)%4===0);
          const court=!loin&&k>=11;
          const rayon=portee(root,d,couche?.22+.23*t():court?.10+.15*t():.12+.27*t());
          const h=(couche?.055+.065*t():court?.13+.15*t():.23+.28*t())*(hiver?.73:1);
          const tip=couche?.012+.045*t():h*(court?.75+.29*t():.40+.55*t());
          const largeur=(brome?.010+.007*t():.004+.004*t())*(loin?1.9:court?1.28:1);
          const teinte=couche?(k%3?6:7):(brome?3:0)+((k+i)%3);
          blade(piece(teinte),arc(root,d,rayon,h,tip),az,largeur,largeur*(brome?.16:.33),loin?1:k<3?3:k<11?2:1);
        }
      });
      // Quatre feuilles couchées prolongent les touffes jusqu'au bord nominal.
      [[0,[-1,0,0]],[7,[1,0,0]],[2,[0,0,-1]],[5,[0,0,1]]].forEach(([i,d],j)=>{
        const root=racines[i],r=tirage(4,j), az=Math.atan2(d[2],d[0]);
        const p=arc(root,d,portee(root,d,.9),.065+.035*r(),.016+.015*r());
        p[3][d[0]===0?2:0]=d[0]===0?d[2]*.5:d[0];
        blade(piece(j%2?7:6),p,az,loin?.013:.008,.002,loin?1:2);
      });
      // Chaumes hauts, panicules lâches : les épillets ont leurs pédicelles,
      // leur axe légèrement retombant et des glumes effilées en volume.
      const nh=loin?6:hiver?9:13;
      for(let i=0;i<nh;i++) {
        const r=tirage(5,i), k=loin?i*2:i, base=racines[(k*7+1)%10];
        const p=add(base,[.05*(r()-.5),0,.035*(r()-.5)]);
        const az=r()*TAU+vent*.35,d=dirs(az), reach=portee(p,d,.065+.12*r());
        const h=i===0?.688:(hiver?.43:.50)+(hiver?.12:.16)*r();
        const q=arc(p,d,reach,h,h*(.95+.045*r()));
        if(i===0) q[3][1]=.7;
        blade(piece(8),q,az,loin?.006:.0028,.0015,loin?1:2);
        const count=loin?1:4;
        for(let j=0;j<count;j++) {
          const u=loin?.86:.68+j*.078, a=bez(q,u), ang=az+j*2.39996323+r()*.7;
          const e=dirs(ang), len=(loin?.035:.035+.035*r())*(printemps?.80:1);
          const b=add(a,add(mul(e,portee(a,e,len)),[0,.012+.020*r(),0]));
          b[1]=Math.min(b[1],.681);
          const c=add(b,add(mul(e,portee(b,e,loin?.029:.024+.019*r())),[0,-.018-.016*r(),0]));
          if(!loin) fuseau(piece(8),a,b,.0016,.0012,ang);
          // Au LOD éloigné, l'épillet couvre aussi le pédicelle.
          fuseau(piece(9),loin?a:b,c,loin?.014:printemps?.0065:.009,.0045,ang);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
