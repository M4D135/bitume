(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const palettes={
    printemps:[[.100,.155,.095],[.145,.193,.126],[.078,.120,.084],[.27,.21,.115],[.25,.25,.135]],
    ete:[[.115,.159,.119],[.157,.196,.146],[.085,.127,.105],[.37,.29,.145],[.41,.335,.16]],
    automne:[[.13,.161,.125],[.177,.198,.151],[.086,.12,.099],[.34,.265,.14],[.41,.32,.16]],
    hiver:[[.15,.158,.125],[.19,.18,.135],[.105,.125,.095],[.30,.235,.133],[.29,.223,.126]]
  };
  function seed(v){if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}return 66;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Faces topologiques orientées, normales moyennées par angle aux sommets.
  // Aux plis très minces, limite le lissage à l'hémisphère de la face.
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]), fn=[];
    for(const t of f){const a=p[t[0]],b=p[t[1]],c=p[t[2]],v=unit(cross(sub(b,a),sub(c,a)));fn.push(v);
      for(let j=0;j<3;j++){const u=sub(p[t[(j+1)%3]],p[t[j]]),w=sub(p[t[(j+2)%3]],p[t[j]]);n[t[j]]=add(n[t[j]],mul(v,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}}
    const ns=n.map(unit);
    f.forEach((t,i)=>{const v=fn[i];piece.tri.push(t.map(j=>p[j]).concat(t.map(j=>{const d=dot(ns[j],v);return d>.03?ns[j]:unit(add(ns[j],mul(v,.06-d)));})));});
  }
  // Section en losange étroit : deux lèvres, dos arrondi et pli intérieur.
  // Les axes suivent la tangente de la lame, sans torsion discontinue.
  function tube(piece,centres,largeurs,cotes,az,ratio){
    const p=[],f=[],m=centres.length-1;
    for(let i=0;i<m;i++){
      const w=unit(sub(centres[i+1],centres[Math.max(0,i-1)]));
      const lateral=[-Math.sin(az),0,Math.cos(az)];
      const u=unit(sub(lateral,mul(w,dot(w,lateral)))),v=cross(w,u);
      for(let k=0;k<cotes;k++){
        const a=TAU*k/cotes,r=largeurs[i];
        p.push(add(centres[i],add(mul(u,r*Math.cos(a)),mul(v,r*ratio*Math.sin(a)))));
      }
    }
    const tip=p.length;p.push(centres[m]);
    for(let k=1;k<cotes-1;k++)f.push([0,k+1,k]);
    for(let i=0;i<m-1;i++)for(let k=0;k<cotes;k++){
      const a=i*cotes+k,b=i*cotes+(k+1)%cotes,c=a+cotes,d=b+cotes;f.push([a,b,d],[a,d,c]);}
    for(let k=0;k<cotes;k++)f.push([(m-1)*cotes+k,(m-1)*cotes+(k+1)%cotes,tip]);
    mesh(piece,p,f);
  }
  B.poste.oyat={placement:{recul:[.7,3.8],pas:1.55,souplesse:.88,rayon:.82,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), low=o.niveau===1;
    const saison=Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne';
    const vent=Number.isFinite(o.vent)?Math.max(0,Math.min(1,o.vent)):0;
    const r=(f,i)=>rng(s^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const pieces=[],by=Object.create(null),pal=palettes[saison];
    function piece(n,mat,couleur){if(!by[n]){by[n]={nom:'poste-oyat-'+n,mat,couleur:couleur.slice(),groupe:'oyat',tri:[]};pieces.push(by[n]);}return by[n];}
    const sable=piece('dune',23,[.48,.37,.24]);
    const rr=r(1,0),phase=rr()*TAU;
    function sol(x,z){const q=Math.min(1,Math.hypot(x/.74,z/.57)),h=1-q*q;
      return Math.max(0,.122*h*h+.014*h*Math.sin(26*z+5*x+phase));}
    // Dune basse, asymétrie de crête et rides transversales modelées dans le sable.
    const sectors=low?8:20,rings=low?2:7,p=[[0,sol(0,0),0]],f=[];
    for(let j=1;j<=rings;j++)for(let k=0;k<sectors;k++){
      const a=k*TAU/sectors,q=j/rings, contour=1-.045*(1-Math.cos(3*a+phase));
      const x=.74*q*contour*Math.cos(a),z=.57*q*contour*Math.sin(a);
      p.push([x,j===rings?0:sol(x,z),z]);}
    for(let k=0;k<sectors;k++)f.push([0,1+(k+1)%sectors,1+k]);
    for(let j=0;j<rings-1;j++)for(let k=0;k<sectors;k++){
      const a=1+j*sectors+k,b=1+j*sectors+(k+1)%sectors,c=a+sectors,d=b+sectors;f.push([a,b,d],[a,d,c]);}
    const floor=p.length;p.push([0,0,0]);
    for(let k=0;k<sectors;k++)p.push(p[1+(rings-1)*sectors+k].slice());
    for(let k=0;k<sectors;k++)f.push([floor,floor+1+k,floor+1+(k+1)%sectors]);
    mesh(sable,p,f);
    const feuilles=[0,1,2].map(i=>piece('lame-'+i,27,pal[i]));
    const sec=piece('paille',27,pal[3]),epi=piece('epis',27,pal[4]);
    const tige=piece('chaume',27,pal[2]);
    const racines=[[.01,-.02],[-.20,.07],[.21,-.06],[.09,.20],[-.10,-.18]];
    const saisonH={printemps:.91,ete:1,automne:1,hiver:.96}[saison];
    for(let i=0;i<5;i++){
      const q=r(2,i),x=racines[i][0]+.035*(q()-.5),z=racines[i][1]+.035*(q()-.5);
      const n=low?3:16,phase=q()*TAU;
      for(let j=0;j<n;j++){
        const a=r(3,i*16+j),ang=phase+j*2.39996323+.35*(a()-.5),dx=Math.cos(ang),dz=Math.sin(ang);
        const base=[x+.046*dx,Math.max(.006,sol(x+.046*dx,z+.046*dz)-.018),z+.046*dz];
        const externe=j%3===0, h=(externe?.24+.18*a():.30+.35*a())*saisonH;
        const portée=externe?.28+.15*a():.09+.24*a(), w=(.0044+.0027*a())*(low?1.55:1);
        const courbe=t=>add(base,[dx*portée*t*t+.115*vent*t*t,h*(1.8*t-.8*t*t)- (externe?.14:0)*t*t*t,dz*portée*t*t]);
        const centres=low?[courbe(0),courbe(.48),courbe(1)]:externe?[courbe(0),courbe(.23),courbe(.47),courbe(.74),courbe(1)]:[courbe(0),courbe(.32),courbe(.68),courbe(1)];
        const dry=j% (saison==='hiver'?3:saison==='printemps'?13:7)===0;
        tube(dry?sec:feuilles[(i+j)%3],centres,low?[w*.60,w]:externe?[w*.55,w,w*.85,w*.55]:[w*.55,w,w*.69],low||externe?3:4,ang,.68);
      }
      // Panicules cylindriques fuselées, chaumes plus droits que les feuilles.
      const ne=low?(i<3?1:0):2;
      for(let j=0;j<ne;j++){
        const a=r(4,i*2+j),ang=phase+j*2.5,base=[x,Math.max(.005,sol(x,z)-.02),z];
        const haut=(i===0&&j===0?.89:.75+.105*a())*(saison==='printemps'?.92:1);
        const len=(saison==='printemps'?.10:.135)+.025*a(), lean=.045+.07*a()+.10*vent;
        const pos=t=>[x+Math.cos(ang)*lean*t*t,base[1]+(haut-base[1])*t,z+Math.sin(ang)*lean*t*t];
        const t=1-len/(haut-base[1]),b=pos(t),top=pos(1);
        tube(tige,[base,pos(t*.52),b],[.0024,.0019],3,ang,1);
        tube(epi,low?[b,pos(t+(1-t)*.48),top]:[b,pos(t+(1-t)*.19),pos(t+(1-t)*.43),pos(t+(1-t)*.72),top],low?[.005,.014]:[.003,.009,.011,.007],low?3:4,ang,.86);
      }
    }
    if(!low){ // brins desséchés rabattus sur le sable
      for(let i=0;i<12;i++){
        const a=r(5,i),ang=a()*TAU,d=.28+.18*a(),x=d*Math.cos(ang),z=d*.72*Math.sin(ang);
        const dx=.10*Math.cos(ang+.5),dz=.10*Math.sin(ang+.5),b=[x,sol(x,z)+.008,z],end=[x+dx,sol(x+dx,z+dz)+.006,z+dz];
        tube(sec,[b,[(b[0]+end[0])*.5,Math.max(b[1],end[1])+.025,(b[2]+end[2])*.5],end],[.002,.003],3,ang,.54);
      }
    }
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
