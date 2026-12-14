(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Ulex europaeus : coussin persistant, x avant, y haut, z droite.
  // Couleurs linéaires ; toutes les primitives sont des volumes fermés.
  const TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,k) => a.map(v=>v*k);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const mix = (a,b,t) => add(a,mul(sub(b,a),t));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g === 'string') {
      let h=2166136261;
      for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 42;
  }
  function alea(g) {
    let s=g>>>0;
    return () => { s=(s+0x6d2b79f5)>>>0; let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t); return ((t^(t>>>14))>>>0)/4294967296; };
  }
  function repere(a,b,az) {
    const w=unit(sub(b,a)), u=unit(cross(w,Math.abs(w[1])<.92?[0,1,0]:[1,0,0])), v=cross(w,u);
    return [add(mul(u,Math.cos(az)),mul(v,Math.sin(az))),add(mul(v,Math.cos(az)),mul(u,-Math.sin(az)))];
  }
  // Normales pondérées par angle, indépendantes entre rameaux. En cas de
  // pli aigu, la direction depuis le centre garantit l'hémisphère extérieur.
  function volume(piece,p,f) {
    const centre=mul(p.reduce(add,[0,0,0]),1/p.length);
    const ns=p.map(()=>[0,0,0]), adj=p.map(()=>[]);
    for(const t of f) {
      let n=cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));
      if(dot(n,sub(p[t[0]],centre))<0) { [t[1],t[2]]=[t[2],t[1]]; n=mul(n,-1); }
      n=unit(n);
      for(let j=0;j<3;j++) {
        const i=t[j], a=sub(p[t[(j+1)%3]],p[i]), b=sub(p[t[(j+2)%3]],p[i]);
        ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b)))); adj[i].push(n);
      }
    }
    const l=ns.map((n,i)=>{const u=unit(n);return adj[i].every(v=>dot(v,u)>1e-8)?u:unit(sub(p[i],centre));});
    for(const [a,b,c] of f) piece.tri.push([p[a],p[b],p[c],l[a],l[b],l[c]]);
  }
  function fuseau(piece,a,b,l,h,az,t=.42) {
    const [u,v]=repere(a,b,az), m=mix(a,b,t), p=[a,b],f=[];
    for(let j=0;j<3;j++){const q=j*TAU/3;p.push(add(m,add(mul(u,l*Math.cos(q)),mul(v,h*Math.sin(q)))));}
    for(let j=0;j<3;j++){const k=2+(j+1)%3;f.push([0,2+j,k],[1,k,2+j]);}
    volume(piece,p,f);
  }
  function pointe(piece,a,b,l,h,az,sol=false) {
    const [u,v]=sol?[[Math.cos(az),0,Math.sin(az)],[-Math.sin(az),0,Math.cos(az)]]:repere(a,b,az);
    const p=[b];for(let j=0;j<3;j++){const t=TAU*j/3;p.push(add(a,add(mul(u,l*Math.cos(t)),mul(v,h*Math.sin(t)))));}
    volume(piece,p,[[1,2,3],[0,2,1],[0,3,2],[0,1,3]]);
  }
  const saisons={
    printemps:{f:156,p:0,vert:1.13}, ete:{f:32,p:46,vert:.94},
    automne:{f:108,p:24,vert:1}, hiver:{f:66,p:0,vert:.80}
  };
  const palette={
    bois:[26,[.071,.041,.018]],
    ombre:[27,[.028,.067,.018]], vert:[27,[.047,.115,.029]],
    pousse:[27,[.086,.17,.047]], olive:[27,[.088,.126,.032]],
    or0:[27,[.72,.43,.017]], or1:[27,[.91,.65,.025]],
    or2:[27,[.62,.32,.012]], gorge:[27,[.43,.22,.009]],
    gousse:[18.125,[.075,.046,.026]]
  };
  B.poste['ajonc']={
    placement:{recul:[1.6,3.8],pas:2.5,souplesse:.23,rayon:1.6,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, g=seed(o.graine), loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.prototype.hasOwnProperty.call(saisons,o.saison)?o.saison:'automne';
      const meteo=saisons[saison], pieces=[], index=Object.create(null);
      const piece=nom=>{
        if(!index[nom]){const [mat,c]=palette[nom], v=mat===27&&['ombre','vert','pousse','olive'].includes(nom)?meteo.vert:1;
          index[nom]={nom:'poste-ajonc-'+nom,tri:[],mat,couleur:c.map((x,i)=>x*(i===1?v:1)),groupe:'ajonc'};pieces.push(index[nom]);}
        return index[nom];
      };
      const tirage=(f,i)=>alea(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const phase=tirage(1,0)()*TAU;
      const sites=[];
      // Une masse basse, faite de bouquets imbriqués. Le port est irrégulier
      // et le feuillage persistant descend presque jusqu'au sol.
      const couronnes=loin?[[8,.74,.25],[8,.61,.60],[6,.38,.94],[2,.10,1.23]]:
        [[16,.74,.24],[16,.66,.58],[10,.43,.91],[6,.17,1.23]];
      let i=0;
      for(const [nb,rayon,y] of couronnes) for(let j=0;j<nb;j++,i++){
        const r=tirage(2,i), az=phase+TAU*j/nb+y*3.1+.44*(r()-.5);
        const lobes=1+.09*Math.sin(3*az+.6)+.06*Math.sin(5*az-1.7);
        const c=[rayon*lobes*Math.cos(az),y+.20*(r()-.5),.88*rayon*lobes*Math.sin(az)];
        const rx=(loin?.28:.18)+.05*r(), ry=Math.min(c[1],(loin?.27:.14)+.05*r());
        const teinte=['vert','pousse','ombre','olive'][i%4];
        const racine=[c[0]*.63,0,c[2]*.63];
        if(!loin) pointe(piece('bois'),racine,c,.012,.009,az,true);
        const bas=add(c,[-.12*rx*Math.cos(az),-ry, -.12*rx*Math.sin(az)]);
        if(loin&&y<.4)bas[1]=0;
        const haut=add(c,[.66*rx*Math.cos(az),ry,.66*rx*Math.sin(az)]);
        haut[1]=Math.min(haut[1],1.53);
        if(loin) { if(y<.4){bas[0]=haut[0]=c[0];bas[2]=haut[2]=c[2];} fuseau(piece(teinte),bas,haut,rx,rx*.83,az,.42); }
        else fuseau(piece('ombre'),bas,haut,rx*.64,rx*.51,az,.46);
        const nombre=loin?2:6;
        for(let k=0;k<nombre;k++){
          const s=tirage(3,i*8+k), a=az+(k-(nombre-1)/2)*(loin?1.45:.82)+.57*(s()-.5);
          const base=add(c,[.13*rx*Math.cos(a),ry*(-.50+.78*s()),.13*rx*Math.sin(a)]);
          const lev=.075+.34*s(), l=rx+.15+.09*s();
          if(loin) base[1]=Math.max(.115,base[1]);
          const fin=add(c,[l*Math.cos(a),lev,l*Math.sin(a)]);
          fin[1]=Math.min(fin[1],1.57-.025*s());
          const couleur=k%4===0?'olive':k%3===0?'pousse':teinte;
          pointe(piece(couleur),base,fin,loin?.092:.034+.023*s(),loin?.048:.014+.010*s(),a);
          if(!loin && (k===1||k===4)){
            const p=mix(base,fin,.62), theta=a+.95*(k%4===0?1:-1), len=.11+.06*s();
            const b=add(p,[len*Math.cos(theta),.035+.08*s(),len*Math.sin(theta)]);
            b[1]=Math.min(b[1],1.59);
            pointe(piece('pousse'),p,b,.005+.004*s(),.004+.003*s(),theta);
          }
          if(loin||k!==5){
            const p=mix(base,fin,.67+.24*s());
            sites.push({a:base,b:p,angle:a+.45*(s()-.5),i,j:k,priorite:s()+.42*Math.sin(3*az+1.6*y)+.18*Math.cos(2*k+az)});
          }
        }
      }
      // Les fleurs papilionacées ont un étendard ouvert et une carène saillante.
      // Le tirage des sites ne dépend pas de la saison : mêmes rameaux persistants.
      sites.sort((a,b)=>a.priorite-b.priorite);
      const nf=loin?Math.round(meteo.f*16/156):meteo.f;
      for(let i=0;i<nf;i++){
        const site=sites[i%sites.length], r=tirage(4,i), {a,b,angle}=site;
        const p=mix(a,b,.94+.06*r());
        const az=angle+(r()-.5)*1.8, h=loin?.155:.076+.028*r();
        const d=unit([Math.cos(az),.25+.60*r(),Math.sin(az)]), f=add(p,mul(d,h));
        const or=piece('or'+i%3);
        if(loin) pointe(or,p,f,h*.65,h*.44,az);
        else {
          fuseau(or,p,f,h*.70,h*.26,az,.64);
          pointe(piece('gorge'),p,add(p,add(mul(d,h*.84),[0,-h*.32,0])),h*.34,h*.19,az+.65);
        }
      }
      // Gousses velues brun-noir en été puis résiduelles en automne.
      const np=loin?Math.round(meteo.p/8):meteo.p;
      for(let i=0;i<np;i++){
        const {a,b,angle}=sites[(sites.length-1-i+sites.length)%sites.length],r=tirage(5,i);
        const p=mix(a,b,.34+.21*r()), l=loin?.08:.027+.012*r();
        const fin=add(p,[l*Math.cos(angle),-.38*l,l*Math.sin(angle)]);
        if(loin) pointe(piece('gousse'),p,fin,l*.23,l*.15,angle);
        else fuseau(piece('gousse'),p,fin,l*.23,l*.13,angle,.52);
      }
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
