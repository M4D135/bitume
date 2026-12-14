(function(B){'use strict';B.poste=B.poste||{};
  // Clématite des haies (Clematis vitalba). Clôture de 3 m suivant x,
  // face route vers +z, bois vieilli et akènes à styles plumeux.
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const tau=2*Math.PI;
  function seed(v){if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}return 57;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(d){const w=unit(d),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0]));return [u,cross(w,u)];}
  // Primitives convexes fermées. Normales pondérées par angle, pli franc
  // pour les planches et, si nécessaire, aux pointes extrêmement fines.
  function mesh(p,V,F,hard=false){const c=mul(V.reduce(add,[0,0,0]),1/V.length),N=V.map(()=>[0,0,0]);
    const faces=F.map(f=>{let [a,b,d]=f;let n=cross(sub(V[b],V[a]),sub(V[d],V[a]));
      if(dot(n,sub(V[a],c))<0){[b,d]=[d,b];n=mul(n,-1);}n=unit(n);const ids=[a,b,d];
      ids.forEach((j,k)=>{const u=sub(V[ids[(k+1)%3]],V[j]),v=sub(V[ids[(k+2)%3]],V[j]);N[j]=add(N[j],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));});return [ids,n];});
    const L=N.map(unit);for(const [f,n] of faces)p.tri.push([...f.map(i=>V[i]),...f.map(i=>!hard&&dot(L[i],n)>1e-7?L[i]:n)]);}
  function box(p,a,b){const [x,y,z]=a,[X,Y,Z]=b;mesh(p,[[x,y,z],[X,y,z],[X,Y,z],[x,Y,z],[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],
    [[0,1,2],[0,2,3],[4,6,5],[4,7,6],[0,4,5],[0,5,1],[3,2,6],[3,6,7],[0,3,7],[0,7,4],[1,5,6],[1,6,2]],true);}
  function stem(p,a,b,r){const [u,v]=frame(sub(b,a)),V=[],F=[[0,1,2],[3,5,4]];
    for(let k=0;k<2;k++)for(let j=0;j<3;j++){const t=j*tau/3;V.push(add(k?b:a,add(mul(u,r*(k?.56:1)*Math.cos(t)),mul(v,r*(k?.56:1)*Math.sin(t)))));}
    for(let j=0;j<3;j++){const k=(j+1)%3;F.push([j,k,k+3],[j,k+3,j+3]);}mesh(p,V,F);}
  // Limbe ovale acuminé, nervure bombée, deux faces réellement en volume.
  function leaf(p,a,b,width,roll,far,terminal){const d=sub(b,a),w=unit(d),u=unit(cross([0,0,1],w)),v=cross(w,u),s=add(mul(u,Math.cos(roll)),mul(v,Math.sin(roll))),n=unit(cross(d,s));
    if(far){const m=mix(a,b,.43);mesh(p,[a,b,add(m,mul(s,width)),add(m,add(mul(s,-width),mul(n,.002)))],[[0,1,2],[0,3,1],[0,2,3],[1,3,2]]);return;}
    const m=mix(a,b,.46),V=terminal?[a,add(mix(a,b,.31),mul(s,width*.87)),add(mix(a,b,.65),mul(s,width*.71)),b,add(mix(a,b,.51),mul(s,-width*.91))]:[a,add(mix(a,b,.44),mul(s,width)),b,add(mix(a,b,.51),mul(s,-width*.91))],F=[];
    const count=V.length;V.push(add(m,mul(n,width*.16)),add(m,mul(n,-width*.07)));
    for(let i=0;i<count;i++)F.push([count,i,(i+1)%count],[count+1,(i+1)%count,i]);mesh(p,V,F);}
  function dart(p,a,b,width,bend=0){const d=sub(b,a),[u,v]=frame(d),m=mix(a,b,.46);mesh(p,[a,b,add(m,add(mul(u,width),mul(v,width*.35))),add(m,add(mul(u,-width),mul(v,width*.35+bend)))],[[0,1,2],[0,3,1],[0,2,3],[1,3,2]]);}
  const palette={bois:[26,[.147,.124,.091]],boisGris:[26,[.213,.201,.166]],liane:[26,[.083,.057,.032]],
    vert0:[27,[.054,.103,.024]],vert1:[27,[.081,.148,.037]],vert2:[27,[.114,.176,.052]],
    or0:[27,[.195,.172,.051]],or1:[27,[.267,.209,.066]],roux:[27,[.186,.099,.034]],
    coeur:[18.125,[.19,.126,.055]],argent:[27,[.63,.65,.61]],blanc:[27,[.84,.85,.77]],fleur:[27,[.68,.67,.47]]};
  B.poste['clematite']={placement:{recul:[.65,2.2],pas:3.2,souplesse:.52,rayon:1.8,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),far=o.niveau===1;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const pieces=[],by=Object.create(null),P=k=>{if(!by[k]){const [mat,couleur]=palette[k];pieces.push(by[k]={nom:'poste-clematite-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'clematite'});}return by[k];};
    const R=(fam,i)=>rng(g^Math.imul(fam,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    // Montants et traverses rugueuses, visibles dans les trouées.
    for(let i=0;i<3;i++){const x=[-1.455,0,1.455][i],r=R(1,i);box(P(i===1?'bois':'boisGris'),[x-.045,0,-.055],[x+.045,1.43+.055*r(),.055]);}
    for(const y of [.56,1.19])box(P('bois'),[-1.5,y,-.035],[1.5,y+.071,.032]);
    // Souches ligneuses irrégulières accrochées aux traverses.
    for(let i=0;i<6;i++){const r=R(2,i),x=-1.24+i*.48+.10*(r()-.5),s=i%2?1:-1;
      const a=[x,.012,s*.062],b=[x+.10*(r()-.5),.44,s*.081],c=[x+.17*(r()-.5),.80,s*.076],d=[x+.20*(r()-.5),1.25,s*.079],e=[x+.11*s,1.37,s*.12];
      const path=far?[a,e]:[a,b,c,d,e];for(let j=0;j<path.length-1;j++){if(far)dart(P('liane'),path[j],path[j+1],.010);else stem(P('liane'),path[j],path[j+1],.012-j*.0014);}}
    if(!far)for(let i=0;i<3;i++){const x=-1.36+i*.91;stem(P('liane'),[x,1.27,.09],[x+.89,1.34,.10],.006);}
    // Une distribution inégale, indépendante de la saison. Les petites
    // feuilles composées se disposent par groupes de trois sur les lianes.
    const xs=[-1.27,-1.13,-.94,-.68,-.46,-.32,-.06,.11,.38,.55,.72,.92,1.10,1.27];
    const indices=far?[0,1,3,4,6,7,9,10,12,13]:xs.map((_,i)=>i);
    for(const i of indices){const r=R(3,i),x=xs[i]+.055*(r()-.5),s=i%5===3?-1:1;
      const h=.32+.64*r(),dx=.30*(r()-.5),z=s*(.11+.045*r());
      const a=[x,1.29,s*.07],b=[x+dx*.32+.065*(r()-.5),1.31+.15*r(),z],c=[x+dx*.67+.12*(r()-.5)+vent*.035,1.00+.19*r(),s*(Math.abs(z)+.09)],d=[x+dx+vent*.08,h,s*(Math.abs(z)+.10+.10*r())];
      const path=far?[a,d]:[a,b,c,d];for(let j=0;j<path.length-1;j++)stem(P('liane'),path[j],path[j+1],.006-j*.0011);
      const nodes=far?[mix(a,d,.12),mix(a,d,.38),mix(a,d,.64),...(i===13?[]:[mix(a,d,.85)])]:[mix(a,b,.67),mix(b,c,.23),mix(b,c,.65),mix(c,d,.23),mix(c,d,.72)];
      nodes.forEach((at,k)=>{const q=R(4,i*5+k),az=(k%2?Math.PI:0)+1.9*(q()-.5),dir=[Math.cos(az),-.27-.45*q(),s*(.22+.42*q())];
        if(saison==='hiver'||(saison==='automne'&&k===4&&i%4===0))return;
        const color=saison==='automne'?(i%4===0?'or0':i%4===1?'or1':i%4===2?'vert0':'roux'):'vert'+(i+k)%3;
        const base=far?at:add(at,mul(dir,.045));
        if(!far)dart(P('liane'),at,base,.0025);
        const count=far?1:3;for(let j=0;j<count;j++){const a2=az+(j===0?0:j===1?-1.03:1.03),len=(.116+.066*q())*(saison==='printemps'?.76:1)*(far?1.36:1);
          const to=[Math.cos(a2),-.20-.58*q()+.45*Math.sin(a2),s*(.25+.21*q())];const end=add(base,mul(to,len));
          leaf(P(color),base,end,len*(far?.34:.31),q()*.95-.40,far,j===0);}});
      // Styles plumeux persistants, non pas des sphères blanches. Chaque
      // akène comporte un coeur sombre et un éventail irrégulier de soies.
      if(saison==='printemps')continue;
      const heads=far?1:2;
      for(let j=0;j<heads;j++){if(saison==='hiver'&&(i+j)%3===0)continue;const q=R(5,i*2+j),at=far?mix(a,d,.32):j?mix(c,d,.77):mix(b,c,.34);
        const centre=add(at,[.095*(q()-.5),-.035-.055*q(),s*(.062+.038*q())]);
        const flower=saison==='ete',n=far?2:flower?4:8;
        if(!far)dart(P('coeur'),at,centre,.0055);
        for(let k=0;k<n;k++){const angle=k*(flower?tau/4:2.39996323)+q()*.38,yy=far?(k?-.45:.60):(-.42+.94*(k+.5)/n),rr=Math.sqrt(1-yy*yy);
          const dir=[Math.cos(angle)*rr,yy,Math.sin(angle)*rr+s*.45],len=flower?.024+.014*q():.028+.032*q();
          const origin=far&&k===0?at:flower||far?centre:add(centre,[.013*Math.cos(angle),.014*(q()-.5),.013*Math.sin(angle)]);
          const tip=far&&k===0?centre:add(centre,add(mul(dir,len*(far?1.36:1)),[.009,-.012,s*.007]));
          dart(P(far&&k===0?'coeur':flower?'fleur':k%3?'argent':'blanc'),origin,tip,far&&k===0?.004:flower?.010:far?.026:.012,.003);}
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
