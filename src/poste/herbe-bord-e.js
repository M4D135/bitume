(function(B){
  'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  function seed(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 648;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // RGB linéaire : ombres vert olive, limbes vivants, sénescence irrégulière.
  const PALETTES={
    printemps:[[.030,.068,.017],[.055,.111,.025],[.078,.139,.034],[.15,.20,.052],[.32,.29,.105],[.40,.33,.13]],
    ete:[[.028,.051,.011],[.045,.079,.016],[.071,.100,.022],[.14,.16,.036],[.35,.27,.078],[.49,.38,.12]],
    automne:[[.022,.031,.007],[.048,.074,.019],[.077,.098,.029],[.145,.147,.045],[.30,.204,.059],[.43,.30,.103]],
    hiver:[[.035,.037,.018],[.060,.064,.027],[.091,.085,.037],[.16,.128,.050],[.29,.214,.087],[.40,.31,.145]]
  };
  const placement=Object.freeze({recul:Object.freeze([.18,1.2]),pas:.25,souplesse:.86,rayon:.30,raccord:0});
  B.poste['herbe-bord-e']={placement,creer(options){
    const o=options&&typeof options==='object'?options:{};
    const saison=typeof o.saison==='string'&&Object.prototype.hasOwnProperty.call(PALETTES,o.saison)?o.saison:'automne';
    const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):.30;
    const graine=seed(o.graine), loin=o.niveau===1, palette=PALETTES[saison];
    const pieces=[], map=new Map();
    function piece(k){if(!map.has(k)){const p={nom:'poste-herbe-bord-e-'+k,tri:[],mat:27,couleur:palette[k].slice(),groupe:'herbe-bord-e'};map.set(k,p);pieces.push(p);}return map.get(k);}
    // Sections triangulaires très aplaties, arête centrale au revers.
    // Chaque face longitudinale est lissée séparément ; les arêtes vives
    // restent nettes, et les couleurs ne cassent pas la normale du limbe.
    function blade(i){
      const r=rng(graine^Math.imul(i+1,0x9e3779b1));
      const a=i*2.39996323+(r()-.5)*.8, rad=Math.sqrt((i+.5)/90);
      const rootR=.078*rad*(.45+.55*r());
      const x=Math.cos(a)*rootR*(1+.18*Math.cos(3*a)),z=Math.sin(a)*rootR*.82;
      const h=i===0?.30:(.105+.185*r())*(1-.23*rad);
      const droop=i===0?0:(.025+.15*r())*rad;
      const az=a+(r()-.5)*1.6, dx=Math.cos(az),dz=Math.sin(az);
      const lean=(.024+.122*r())*(.35+.65*rad), twist=(r()-.5)*.78;
      const width=(.0016+.0025*r())*(loin?1.65:1), ph=r()*TAU;
      const k=Math.floor(r()*3), dry=4+(i%2);
      const seuil=.48+.27*r();
      const sections=loin?(i%18===0?[0,seuil]:[0]):(i%3===0?[0,.23+.12*r(),.65+.12*r()]:[0,seuil]);
      const rings=sections.map(t=>{
        const bx=x+dx*lean*t*(.24+.76*t)+.052*vent*t*t;
        const bz=z+dz*lean*t*(.24+.76*t)+.012*Math.sin(ph)*t*t;
        const by=h*(t+.56*t*(1-t)-droop*t*t*t);
        const angle=az+Math.PI/2+twist*t+.12*Math.sin(ph)*t*t;
        const w=width*(1-.65*t), ux=Math.cos(angle),uz=Math.sin(angle);
        const depth=w*.115;
        // L'ordre autour de l'axe vertical est antihoraire vu du dessous.
        return [[bx-ux*w,by,bz-uz*w],[bx+ux*w,by,bz+uz*w],[bx-uz*depth,by,bz+ux*depth]];
      });
      const tip=[x+dx*lean+.052*vent,h*(1-droop),z+dz*lean+.012*Math.sin(ph)];
      const faces=[];
      function face(a,b,c,side,k){const n=unit(cross(sub(b,a),sub(c,a)));faces.push({p:[a,b,c],side,k,n});}
      // Contour de base : normale -Y, surfaces latérales vers l'extérieur.
      face(rings[0][0],rings[0][1],rings[0][2],3,k);
      for(let j=0;j<rings.length;j++){
        const lo=rings[j],hi=rings[j+1];
        const color=hi?(j===0?k:3):(loin&&rings.length===1?(i%9===0?dry:i%9===3?3:k):dry);
        for(let s=0;s<3;s++){
          const q=(s+1)%3;
          if(hi){face(lo[s],hi[s],lo[q],s,color);face(lo[q],hi[s],hi[q],s,color);}
          else face(lo[s],tip,lo[q],s,color);
        }
      }
      const normals=new Map();
      for(const f of faces)for(const p of f.p){let m=normals.get(p);if(!m){m=new Map();normals.set(p,m);}const n=m.get(f.side)||[0,0,0];m.set(f.side,n.map((v,i)=>v+f.n[i]));}
      for(const f of faces){const ns=f.p.map(p=>{const n=unit(normals.get(p).get(f.side));return dot(n,f.n)>.05?n:f.n.slice();});piece(f.k).tri.push([...f.p,...ns]);}
    }
    for(let i=0;i<90;i++)if(!loin||i%3===0)blade(i);
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
