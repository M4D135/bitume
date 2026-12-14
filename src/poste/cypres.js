(function(B){'use strict';
  B.poste=B.poste||{};
  // Cupressus sempervirens, port fastigié. Mètres, couleurs linéaires.
  const TAU=2*Math.PI, OR=2.399963229728653;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 85;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales moyennées par angle, séparées uniquement aux plis aigus.
  // Les indices décrivent des enveloppes fermées et orientées.
  function mesh(p,v,f){
    const n=v.map(()=>[0,0,0]), normals=[];
    for(const t of f){
      const d=unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]])));
      normals.push(d);
      for(let j=0;j<3;j++){
        const i=t[j],a=sub(v[t[(j+1)%3]],v[i]),b=sub(v[t[(j+2)%3]],v[i]);
        n[i]=add(n[i],mul(d,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
    }
    const smooth=n.map(unit);
    f.forEach((t,i)=>{const d=normals[i];p.tri.push(t.map(j=>v[j]).concat(t.map(j=>dot(smooth[j],d)>1e-5?smooth[j]:d)));});
  }
  // Petit bouquet charnu à écailles imbriquées : volume, pas un billboard.
  function spray(p,a,b,w,h,k,roll){
    const d=unit(sub(b,a)),u=unit(cross(d,Math.abs(d[1])>.94?[1,0,0]:[0,1,0])),v=cross(d,u);
    const U=add(mul(u,Math.cos(roll)),mul(v,Math.sin(roll))),V=cross(d,U);
    const c=mix(a,b,.49),pts=[a,b],f=[];
    for(let i=0;i<k;i++){const t=TAU*i/k;pts.push(add(c,add(mul(U,w*Math.cos(t)),mul(V,h*Math.sin(t)))));}
    for(let i=0;i<k;i++){const j=2+i,l=2+(i+1)%k;f.push([0,l,j],[1,j,l]);}
    mesh(p,pts,f);
  }
  // Anneaux en xz, y croissant, caps non dégénérés et creux longitudinaux.
  function column(p,rings,k,point,apex){
    const v=[],f=[];
    rings.forEach((y,j)=>{for(let i=0;i<k;i++)v.push(point(y,i*TAU/k,i,j));});
    for(let j=0;j<rings.length-1;j++)for(let i=0;i<k;i++){
      const a=j*k+i,b=j*k+(i+1)%k,c=b+k,d=a+k;f.push([a,d,b],[b,d,c]);
    }
    const bot=v.length;v.push(mul(v.slice(0,k).reduce(add,[0,0,0]),1/k));
    const top=v.length;v.push(apex);
    for(let i=0;i<k;i++){const j=(i+1)%k,off=(rings.length-1)*k;f.push([bot,i,j],[top,off+j,off+i]);}
    mesh(p,v,f);
  }
  const PROFILE=[[.65,.18],[1.35,.67],[2.6,.98],[4.4,1.04],[6.3,.96],[8.2,.77],[9.6,.57],[10.7,.35],[11.5,.15],[12,0]];
  function radius(y){
    if(y<=PROFILE[0][0])return PROFILE[0][1];
    for(let i=1;i<PROFILE.length;i++)if(y<=PROFILE[i][0]){const [a,b]=PROFILE[i-1],[c,d]=PROFILE[i];return b+(d-b)*(y-a)/(c-a);}
    return 0;
  }
  const PALETTES={
    printemps:[[.018,.044,.024],[.032,.080,.036],[.051,.119,.052],[.079,.163,.068],[.123,.207,.081]],
    ete:[[.018,.038,.020],[.026,.061,.027],[.038,.088,.035],[.056,.117,.046],[.083,.143,.055]],
    automne:[[.024,.048,.024],[.032,.061,.028],[.043,.076,.033],[.057,.091,.040],[.077,.113,.048]],
    hiver:[[.018,.031,.019],[.027,.049,.026],[.036,.068,.035],[.054,.088,.044],[.076,.105,.054]]
  };
  B.poste['cypres']={
    placement:{recul:[2,8],pas:3.5,souplesse:.20,rayon:1.55,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine);
      const lod=o.niveau===1?1:o.niveau===2?2:0;
      const saison=Object.prototype.hasOwnProperty.call(PALETTES,o.saison)?o.saison:'automne';
      const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
      const palette=PALETTES[saison], pieces=[], map=Object.create(null);
      const piece=(nom,mat,couleur)=>map[nom]||(pieces.push(map[nom]={nom:'poste-cypres-'+nom,mat,couleur:couleur.slice(),groupe:'cypres',tri:[]}),map[nom]);
      const tirage=(fam,i)=>rng(s^Math.imul(fam,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const r=tirage(1,0),phase=r()*TAU,lean=(r()-.5)*.24,scale=.91+.16*r();
      function centre(y){const t=y/12;return [lean*t+.10*Math.sin(5*t+phase)*t+.19*vent*t*t,y,.11*Math.sin(7*t+phase)*t];}
      function contour(y,a){return radius(y)*scale*(1+.10*Math.sin(3*a+phase+1.1*y)+.06*Math.sin(5*a-.8*y+phase));}
      function pos(y,a,fac){const d=contour(y,a)*fac;return add(centre(y),[Math.cos(a)*d,0,Math.sin(a)*d]);}
      const bois=piece('tronc',26,[.071,.041,.025]);
      const tr=lod===0?[0,.15,.65,1.35,2.6,4.4,6.6,8.9,10.6]:lod===1?[0,.25,1.3,3.8,7.2,10.5]:[0,.45,2,7.5,10.6];
      column(bois,tr,lod===0?12:lod===1?7:4,(y,a,i)=>{
        const rad=(.235*Math.pow(1-y/12,1.12)+.075*Math.exp(-y*7))*(1+.11*Math.cos(5*a+phase)+.055*Math.cos(3*a+y*.9));
        return add(centre(y),[rad*Math.cos(a),0,rad*Math.sin(a)]);
      },centre(11.45));
      // Masse interne sombre et continue : aucune disparition des rameaux au LOD.
      const inner=piece('coeur',27,palette[0]);
      const ys=lod===0?[.68,1.2,1.8,2.6,3.3,4.4,5.4,6.3,7.3,8.2,9,9.6,10.2,10.7,11.2,11.6]:lod===1?[.68,1.35,2.6,4.4,6.3,8.2,9.6,10.7,11.5]:[.68,1.35,2.6,4.4,6.3,8.2,10.2,11.45];
      column(inner,ys,lod===0?14:lod===1?9:10,(y,a)=>pos(y,a,(lod===2?.83:.77)+.08*Math.sin(7*a+phase+y)),centre(12));
      const verts=palette.slice(1).map((c,i)=>piece('ecaille-'+i,27,c));
      const rameau=lod<2?piece('rameaux',26,[.043,.033,.020]):null;
      const n=144, count=lod===2?37:n;
      const fruit=lod<2?piece(saison==='printemps'?'pollen':'galbules',27,saison==='printemps'?[.22,.16,.045]:saison==='ete'?[.077,.106,.043]:[.108,.071,.040]):null;
      for(let j=0;j<count;j++){
        const i=lod===2?Math.floor(j*n/count):j, q=tirage(2,i);
        const y=.93+10.55*(i+.48)/n+.16*(q()-.5),az=phase+j*OR+.85*(q()-.5);
        const rr=contour(y,az), centreBouquet=pos(y,az,(lod===2?.84:.77)+.08*q());
        const dir=[Math.cos(az),0,Math.sin(az)], side=[-dir[2],0,dir[0]];
        const long=(.30+.42*q())*(.58+.42*rr)*(lod===2?1.55:lod===1?1.17:1), largeur=(.20+.20*q())*(.45+.55*rr);
        if(rameau&&(lod===0||i%4===0)){
          const a=centre(Math.max(.45,y-long*.73)),b=add(centreBouquet,[0,long*.26,0]);
          spray(rameau,a,b,.018+.022*rr,.016+.015*rr,3,az);
        }
        const nb=lod===0?7:lod===1?2:1;
        for(let k=0;k<nb;k++){
          const f=tirage(3,i*13+k),t=nb===1?0:(k/(nb-1)-.5)*2;
          const outward=.025+(lod===2?.06:.11)*f(), offset=t*largeur*1.35;
          const h=long*(.70+.55*f()), dy=(f()-.5)*long*.80, bY=Math.min(11.98,y+dy+h*(.35+.24*f()));
          const a=add(centreBouquet,add(mul(dir,-.15*rr),add(mul(side,offset*.50),[0,dy-h*.60+.10*(f()-.5),0])));
          const b=add(centreBouquet,add(mul(dir,outward*rr),add(mul(side,offset),[0,bY-y,0])));
          const broad=largeur*(lod===0?.48:lod===1?.89:1.04)*(.76+.42*f());
          const depth=broad*(lod===0?.32+.27*f():.62+.23*f());
          const c=Math.min(3,Math.floor(Math.pow(f(),2)*4));
          spray(verts[c],a,b,broad,depth,lod===0?5:4,az+1.9*(f()-.5));
          // Ramule terminale divergente : le contour du bouquet se divise
          // en deux petites flammes plutôt qu'en un seul volume sphérique.
          if(lod===0&&(k===0||(k===4&&i%3!==0))){
            const base=mix(a,b,.40),sign=k===0?-1:1;
            const tip=add(mix(a,b,.89),add(mul(side,sign*broad*1.25),mul(dir,depth*.8)));
            spray(verts[Math.min(3,c+1)],base,tip,broad*.46,depth*.54,4,az+sign*.8);
          }
          // Galbules fixés aux ramules, vert tendre en été, boisés à maturité.
          if(fruit&&k===0&&i%(lod===0?8:24)===0){
            const base=add(mix(a,b,.52),mul(dir,depth*.64)),h=saison==='printemps'?.028:.047;
            spray(fruit,add(base,[0,-h*.5,0]),add(base,[0,h*.5,0]),h*.41,h*.36,4,az);
          }
        }
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
