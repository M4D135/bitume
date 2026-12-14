(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI, Y = [0, 1, 0];
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,s) => a.map(v=>v*s);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const mix = (a,b,t) => add(a,mul(sub(b,a),t));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g === 'string') { let h=2166136261; for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619); return h>>>0; }
    return 72;
  }
  function rng(s) {
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Surfaces closes, normales pondérées par angle, pli préservé aux sommets aigus.
  function mesh(p, v, f) {
    const ns=v.map(()=>[0,0,0]), normals=[];
    for(const t of f){
      const n=unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]])));normals.push(n);
      for(let j=0;j<3;j++){const i=t[j],a=sub(v[t[(j+1)%3]],v[i]),b=sub(v[t[(j+2)%3]],v[i]);ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}
    }
    const smooth=ns.map(unit);
    f.forEach((t,i)=>{const n=normals[i];p.tri.push([...t.map(j=>v[j]),...t.map(j=>dot(smooth[j],n)>1e-6?smooth[j]:n)]);});
  }
  function frame(n) {const u=unit(cross(Math.abs(n[1])>.9?[0,0,1]:Y,n));return [u,cross(n,u)];}
  function radial(u,v,a){return add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));}
  // Deux anneaux triangulaires et pointe : brin courbe, tige ou feuille pliée.
  function blade(p,a,m,b,w,th,az,far){
    const u=[Math.cos(az),0,Math.sin(az)], v=cross(Y,u),pts=[],f=[];
    for(let i=0;i<3;i++){const t=TAU*i/3;pts.push(add(a,add(mul(u,w*.58*Math.cos(t)),mul(v,th*.75*Math.sin(t)))));}
    f.push([0,2,1]);
    if(far){pts.push(b);for(let i=0;i<3;i++)f.push([i,(i+1)%3,3]);}
    else{
      const n=unit(sub(b,a)),side=unit(sub(u,mul(n,dot(u,n)))),back=cross(n,side);
      for(let i=0;i<3;i++){const t=TAU*i/3;pts.push(add(m,add(mul(side,w*Math.cos(t)),mul(back,th*Math.sin(t)))));}
      pts.push(b);
      for(let i=0;i<3;i++){const j=(i+1)%3;f.push([i,j,j+3],[i,j+3,i+3],[i+3,j+3,6]);}
    }
    mesh(p,pts,f);
  }
  // Pétale plein à contour botanique, axes locaux orientés par la corolle.
  function petal(p,c,n,d,l,w,cup,shape,far){
    const s=cross(n,d), P=(x,z,y)=>add(c,add(mul(d,l*x),add(mul(s,w*z),mul(n,y))));
    if(far){const v=[P(.08,0,0),P(.65,-1,cup*.55),P(1,0,cup),P(.65,1,cup*.55+.0035)];mesh(p,v,[[0,2,1],[0,3,2],[0,1,3],[1,2,3]]);return;}
    // Contours sens trigonométrique dans (d,s) : marguerite étroite,
    // pavot plissé et bleuet à trois dents. Le bombé donne des reflets rasants.
    let contour;
    if(shape===0) contour=[[.04,0],[.45,-.91],[.91,-.83],[1.04,.10],[.88,.89],[.40,1]];
    else if(shape===2) contour=[[.08,0],[.68,-.58],[1,-.95],[.81,-.15],[1.06,.23],[.88,1]];
    else contour=[[.08,0],[.67,-1],[1.05,0],[.67,1]];
    const v=contour.map(([x,z])=>P(x,z,cup*x*x+.002*Math.abs(z)));
    const mid=shape===0?.55:.64, h=cup*mid*mid;
    v.push(P(mid,0,h+.0035),P(mid,0,h-.0012));
    const k=contour.length,f=[];
    for(let i=0;i<k;i++){const j=(i+1)%k;f.push([k,i,j],[k+1,j,i]);}
    mesh(p,v,f);
  }
  function head(p,c,n,r,h,k,az){
    const [u,v]=frame(n),pts=[add(c,mul(n,h)),add(c,mul(n,-h*.55))],f=[];
    for(let i=0;i<k;i++)pts.push(add(c,mul(radial(u,v,az+TAU*i/k),r)));
    for(let i=0;i<k;i++){const a=i+2,b=(i+1)%k+2;f.push([0,a,b],[1,b,a]);}mesh(p,pts,f);
  }
  B.poste['fleurs-pre'] = {
    placement:{recul:[.8,4.2],pas:2.35,souplesse:.72,rayon:Math.SQRT2,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},g=seed(o.graine),far=o.niveau===1;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const q=['printemps','ete','automne','hiver'].indexOf(saison);
      const wind=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const couleurs={sol:[[.066,.105,.032],[.058,.09,.024],[.072,.075,.028],[.064,.051,.028]][q],
        herbe:[[.085,.23,.043],[.075,.19,.032],[.139,.148,.037],[.115,.101,.042]][q],
        ombre:[[.035,.10,.018],[.03,.095,.016],[.055,.084,.023],[.064,.061,.029]][q],
        paille:[[.14,.13,.043],[.17,.145,.038],[.23,.17,.052],[.19,.137,.055]][q],
        feuilles:[[.041,.14,.026],[.037,.12,.021],[.068,.09,.024],[.095,.071,.032]][q],
        sec:[.16,.093,.036],rouge:[.60,.022,.010],vermillon:[.44,.012,.008],noir:[.021,.014,.013],
        blanc:[.86,.82,.71],bleu:[.055,.125,.57],jaune:[.85,.52,.027],coeur:[.65,.37,.025],capsule:q<2?[.13,.19,.052]:[.17,.15,.074]};
      const pieces=[],by=Object.create(null),piece=k=>by[k]||(pieces.push(by[k]={nom:'poste-fleurs-pre-'+k,tri:[],mat:k==='sol'?7:27,couleur:couleurs[k].slice(),groupe:'fleurs-pre'}),by[k]);
      const random=(fam,i)=>rng(g^Math.imul(fam,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      // Plaque irrégulière quasi affleurante, bornes exactes de 2 m x 2 m.
      const contour=[[-1,-.72],[-.72,-1],[.72,-1],[1,-.72],[1,.72],[.72,1],[-.72,1],[-1,.72]].reverse();
      const v=[[0,.014,0],[0,0,0]],f=[];
      const terrain=random(9,0);
      contour.forEach(([x,z])=>{v.push([x*.994,.003+.006*terrain(),z*.994],[x,0,z]);});
      for(let i=0;i<8;i++){const a=2+i*2,b=2+((i+1)%8)*2;f.push([0,a,b],[a,a+1,b+1],[a,b+1,b],[1,b+1,a+1]);}
      mesh(piece('sol'),v,f);
      // Deux étages : lames arquées et tapis de brins plus courts entrelacés.
      for(let i=0;i<400;i++){
        const bas=i>=100;
        if(far&&(bas?i>=200||(i-100)%15!==0:i%3!==0))continue;
        const r=random(1,i),j=i%100,rx=(j%10-4.5)*.172,rz=(Math.floor(j/10)-4.5)*.172;
        const a=[rx+(r()-.5)*.135,.001,rz+(r()-.5)*.135],az=r()*TAU;
        const h=(bas?.095+.15*r():.20+.194*r())*[.88,1,.92,.62][q],lean=bas?.055+.125*r():.055+.112*r(),width=bas?.016+.016*r():.009+.009*r();
        const d=[Math.cos(az),0,Math.sin(az)],bend=add(mul(d,lean),[wind*.035,0,0]);
        const m=add(a,add(mul(bend,.25),[0,h*.64,0])),b=add(a,add(bend,[0,h,0]));
        for(const k of [0,2])b[k]=Math.max(-.97,Math.min(.97,b[k]));
        const k=r()<[.025,.075,.34,.62][q]?'paille':i%3?'herbe':'ombre';
        blade(piece(k),a,m,b,width*(far?2.1:1),bas?.0027:.0018,az+Math.PI/2,far||bas);
      }
      // Cinq positions par espèce, conservées entre saisons et niveaux.
      const counts=[[3,5,3,5],[5,5,5,5],[2,3,2,2],[0,0,0,0]][q];
      const names=['rouge','blanc','bleu','jaune'];
      const ordre=Array.from({length:20},(_,i)=>i),shuffle=random(8,0);
      for(let j=19;j>0;j--){const k=Math.floor(shuffle()*(j+1));[ordre[j],ordre[k]]=[ordre[k],ordre[j]];}
      for(let sp=0;sp<4;sp++)for(let i=0;i<5;i++){
        if(far&&i!==0&&i!==3)continue;
        const r=random(2+sp,i),j=ordre[i*4+sp];
        const a=[(j%5-2)*.34+(r()-.5)*.17,.007,(Math.floor(j/5)-1.5)*.43+(r()-.5)*.18];
        const az=r()*TAU,alive=i<counts[sp];
        if(!alive&&q===0)continue;
        const h=([.39,.33,.36,.25][sp]+.095*r())*(q===3?.77:1);
        const lean=.025+.052*r(),d=[Math.cos(az),0,Math.sin(az)],bend=add(mul(d,lean),[wind*.055,0,0]);
        const c=add(a,add(bend,[0,h,0])),mid=add(a,add(mul(bend,.32),[0,h*.52,0]));
        const stem=piece(alive?'feuilles':'sec');
        blade(stem,a,mid,c,far?.0045:.0028,far?.0035:.0022,az,far);
        if(!far&&q!==3)for(let k=0;k<2;k++){
          const base=k?mix(mid,c,.27):mix(a,mid,.61),aa=az+k*2.7+.9,dir=[Math.cos(aa),0,Math.sin(aa)];
          const tip=add(base,add(mul(dir,.065+.035*r()),[0,.045-.012*k,0]));
          petal(stem,base,unit(add(Y,mul(dir,-.48))),unit(sub(tip,base)),Math.hypot(...sub(tip,base)),sp===0?.017:.009,.004,1,false);
        }
        const n=unit([.16*Math.cos(az)+wind*.19,1,.16*Math.sin(az)]),[u,vv]=frame(n);
        const size=.82+.29*r();
        if(!alive){head(piece('capsule'),c,n,(sp===0?.009:.006)*size,(sp===0?.013:.007)*size,far?4:6,az);continue;}
        const length=[.035,.033,.025,.018][sp]*size,width=[.021,.0065,.0085,.008][sp]*size,cup=[.013,.002,.006,.007][sp]*size;
        const petals=far?[3,5,4,4][sp]:[4,9,6,5][sp];
        for(let k=0;k<petals;k++){
          const theta=az+k*TAU/petals+(r()-.5)*.12,dir=radial(u,vv,theta);
          const color=sp===0&&k%3===0?'vermillon':names[sp];
          petal(piece(color),c,n,dir,length*(.91+.18*r()),width*(.9+.2*r()),cup,sp,far);
        }
        head(piece(sp===0?'noir':sp===2?'bleu':'coeur'),add(c,mul(n,.002)),n,[.011,.010,.006,.006][sp]*size,.0048*size,far?4:6,az);
        if(sp===0&&!far)head(piece('capsule'),add(c,mul(n,.006)),n,.0045*size,.0045*size,4,az);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
