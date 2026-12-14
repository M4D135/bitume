(function(B){'use strict';B.poste=B.poste||{};
  // Le bord de piste est à gauche (-z). Un arbre par exemplaire, pas une arche symétrique.
  const NOM='arbre-penche-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const palettes={automne:[[.150,.096,.016],[.30,.16,.022],[.62,.36,.06],[.022,.031,.007]],ete:[[.027,.058,.011],[.055,.10,.018],[.13,.19,.035],[.022,.031,.007]],printemps:[[.065,.11,.020],[.14,.20,.035],[.27,.34,.075],[.035,.069,.014]]};
  // Tubes continus : même anneau à chaque jonction interne ; fermeture des extrémités.
  function tube(p,pts,rs,n,phase,r){
    const rings=[], normals=[];
    for(let k=0;k<pts.length;k++){
      const a=pts[Math.max(0,k-1)], b=pts[Math.min(pts.length-1,k+1)], w=unit(sub(b,a));
      const u=unit(cross(w,Math.abs(w[0])<.9?[1,0,0]:[0,0,1])),v=cross(w,u);
      const ring=[],nn=[];
      for(let j=0;j<n;j++){
        const t=phase+j*TAU/n, radial=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));
        const f=1+.12*Math.sin(j*2.7+phase)+.045*(r()-.5);
        let q=add(pts[k],mul(radial,rs[k]*f)); if(k===0&&pts[k][1]===0)q[1]=0;
        ring.push(q);nn.push(radial);
      }rings.push(ring);normals.push(nn);
    }
    function face(a,b,c,na,nb,nc){const f=unit(cross(sub(b,a),sub(c,a)));if(dot(f,add(add(na,nb),nc))<0){[b,c]=[c,b];[nb,nc]=[nc,nb];}
      const out=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,...[na,nb,nc].map(v=>dot(out,v)>.025?v:unit(add(v,mul(out,.2-dot(out,v)))))]);}
    for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){
      const h=(j+1)%n,A=rings[k],B=rings[k+1],N=normals[k],M=normals[k+1];
      face(A[j],A[h],B[h],N[j],N[h],M[h]);face(A[j],B[h],B[j],N[j],M[h],M[j]);
    }
    for(const k of [0,rings.length-1])for(let j=0;j<n;j++){
      const a=pts[k],b=rings[k][j],c=rings[k][(j+1)%n];let w=unit(cross(sub(b,a),sub(c,a)));if(k===0)w=mul(w,-1);face(a,b,c,w,w,w);
    }
  }
  // Limbe losangé bombé, véritable volume mince. Pli net au bord, normales lissées par face du limbe.
  function leaf(p,c,dir,angle,l,w,h){
    const f=unit(dir), u=unit(cross(f,Math.abs(f[1])<.94?[0,1,0]:[1,0,0])),v=cross(f,u);
    const s=add(mul(u,Math.cos(angle)),mul(v,Math.sin(angle))), n=cross(f,s);
    const ring=[add(c,mul(f,-l*.47)),add(c,mul(s,-w*.86)),add(c,add(mul(f,l*.53),mul(n,-h*.5))),add(c,mul(s,w))];
    const top=add(c,mul(n,h)), bottom=add(c,mul(n,-h*.30));
    for(const [tip,sign] of [[top,1],[bottom,-1]]){
      const ns=[];for(let j=0;j<4;j++){
        const a=ring[j],b=ring[(j+1)%4];ns.push(unit(mul(cross(sub(a,tip),sub(b,tip)),sign)));
      }
      const mid=unit(ns.reduce(add,[0,0,0]));
      for(let j=0;j<4;j++){const k=(j+1)%4,na=unit(add(ns[(j+3)%4],ns[j])),nb=unit(add(ns[j],ns[k]));
        p.tri.push(sign===1?[tip,ring[j],ring[k],mid,na,nb]:[tip,ring[k],ring[j],mid,nb,na]);}
    }
  }
  B.poste[NOM]={placement:{recul:[2.8,4.2],pas:12,souplesse:.32,rayon:10.1,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine),lod=o.niveau===2?2:o.niveau===1?1:0;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const pieces=[],piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(p);return p;};
    const bois=piece('tronc',26,[.050,.036,.026]),ram=piece('charpente',26,[.038,.027,.019]);
    const feuilles=saison==='hiver'?[]:palettes[saison].map((c,i)=>piece('feuilles-'+i,27,c));
    const fruits=lod===0&&saison!=='hiver'?piece(saison==='printemps'?'fleurs':'samares',27,saison==='printemps'?[.34,.40,.10]:saison==='ete'?[.11,.18,.025]:[.22,.11,.027]):null;
    const g=rng(s^0x9e3779b9), incl=.85+.25*g(), dx=(g()-.5)*.8, dy=(g()-.5)*.22;
    const tronc=[[0,0,0],[.07,.7,-.06],[.24,2.1,-.37],[.3+dx,4,-1.08*incl],[.37+dx,6.1,-2.18*incl],[-.17+dx,8.15,-3.02*incl],[-.65+dx,10.05,-3.52*incl],[-.65+dx,11.83+dy,-3.65*incl]];
    const ray=[.49,.38,.32,.27,.20,.138,.075,.016];
    const ix=lod===0?[0,1,2,3,4,5,6,7]:lod===1?[0,2,3,5,7]:[0,4,7];
    tube(bois,ix.map(i=>tronc[i]),ix.map(i=>ray[i]),[10,5,4][lod],.15,rng(s^45));
    if(lod===0)for(let j=0;j<4;j++){const az=j*TAU/4+.25*g();const d=[Math.cos(az),0,Math.sin(az)];tube(bois,[[d[0]*.78,.04,d[2]*.78],[d[0]*.32,.19,d[2]*.32],[.04,.47,-.035]],[.035,.13,.115],4,az,g);}
    // Les bras les plus bas passent au-dessus de la chaussée, les autres ouvrent la couronne.
    const bras=[
      [3,[-2.8,5.35,-6.45],.135],[3,[2.65,5.72,-5.95],.13],
      [4,[-3.9,7.55,-4.65],.125],[4,[3.55,8.35,-4.1],.12],
      [4,[1.15,7.25,.45],.11],[5,[-3.65,9.05,-2.45],.09],
      [5,[3.1,10.15,-1.9],.10],[5,[-1.85,9.35,-6.35],.087],
      [6,[1.0,10.85,-5.55],.07],[6,[-2.1,11.10,-3.1],.06],
      [6,[.45,11.56,-2.25],.045]];
    for(let i=0;i<bras.length;i++){
      const [k,t0,rad]=bras[i],r=rng(s^Math.imul(i+1,0x85ebca6b));
      const a=tronc[k],t=[t0[0]+dx+(r()-.5)*.38,t0[1]+(r()-.5)*.16,t0[2]*incl+(r()-.5)*.26];
      const m=add(mix(a,t,.48),[(r()-.5)*.6,i<2?1.12:.45,(r()-.5)*.5]);
      const q=add(mix(m,t,.52),[(r()-.5)*.25,.25,(r()-.5)*.25]);
      {const pts=lod===0?[a,m,q,t]:lod===1?[a,m,t]:[a,t];tube(ram,pts,lod===0?[rad,rad*.66,rad*.34,.012]:lod===1?[rad,rad*.60,.012]:[rad,.012],[5,4,3][lod],.18,r);}
      if(lod===2){
        if(feuilles.length){const d=unit(sub(t,a)),len=1.65+.55*r(),c=add(t,mul(d,.13));c[1]=Math.min(11.45,Math.max(5.35,c[1]));leaf(feuilles[i%4],c,d,(r()-.5)*1.6,len,len*.49,len*.28);}
        continue;
      }
      for(let j=0;j<4;j++){
        const v=rng(s^Math.imul(i+1,0x27d4eb2d)^Math.imul(j+1,0x165667b1));
        const base=j===0?m:j===1?q:mix(q,t,j===2?.52:.94);
        const az=TAU*v(),side=(j%2?1:-1),span=.58+1.00*v();
        const end=add(base,[Math.cos(az)*span, (i<2&&j>=2?-.65:-.75)+1.7*v(), Math.sin(az)*span]);
        if(i<2&&j>=2)end[1]=Math.max(5.25,end[1]);
        end[1]=Math.min(11.28+.32*v(),end[1]);
        if(lod===0||lod===1&&j===0&&i<7)tube(ram,[base,add(mix(base,end,.55),[side*.10,.12,0]),end],[rad*.23,rad*.12,.005],lod===0?4:3,.2,v);
        if(lod===0){const fin=add(end,[.36*Math.cos(az),-.20,.36*Math.sin(az)]);tube(ram,[end,fin],[.009,.0025],3,.2,v);}
        if(fruits&&j===2){const c=add(end,[.035,-.09,.025]);leaf(fruits,c,[.45,-1,.3],az,saison==='printemps'?.075:.125,.027,.014);}
        if(!feuilles.length)continue;
        const count=[13,3][lod];
        for(let l=0;l<count;l++){
          const ang=l*2.39996323+.7*v()+az,rr=Math.sqrt((l+.5)/count);
          const c=add(end,[Math.cos(ang)*rr*.74,(v()-.48)*1.42,Math.sin(ang)*rr*.76]);
          c[1]=Math.max(i<2&&j>=2?5.25:0,Math.min(11.68+.12*v(),c[1]));
          const dir=unit([Math.cos(ang),-.15-1.25*v(),Math.sin(ang)]), tint=v();
          const seuil=tint+.06*(c[1]-9)/3;
          const col=seuil<.14?3:seuil<.39?0:seuil<.75?1:2;
          const len=lod===0?.24+.19*v():.54+.24*v();
          leaf(feuilles[col],c,dir,(v()-.5)*3.0,len,len*(.32+.09*tint),len*.12);
        }
      }
    }
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
