(function(B){'use strict';B.poste=B.poste||{};
  const NOM='souche-moussue-e', T=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/(Math.hypot(...a)||1));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 653;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const placement=Object.freeze({recul:[.8,4.2],pas:5,souplesse:0,rayon:.46,raccord:0});
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, r=rng(seed(o.graine));
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const mousses={printemps:[[.032,.071,.014],[.078,.124,.025]],ete:[[.027,.050,.010],[.065,.090,.018]],automne:[[.028,.047,.010],[.068,.086,.019]],hiver:[[.019,.032,.009],[.046,.058,.014]]}[saison];
    const palette={ecorce:[26,[.050,.036,.026]],ombre:[26,[.032,.023,.016]],plaque:[26,[.064,.045,.031]],aubier:[26,[.225,.153,.083]],coeur:[26,[.192,.124,.064]],cerne:[26,[.133,.079,.035]],fente:[26,[.034,.020,.011]],decollee:[26,[.107,.070,.041]],mousse:[27,mousses[0]],pousse:[27,mousses[1]]};
    const pieces=[], registre=Object.create(null);
    function piece(k){if(!registre[k]){const [mat,couleur]=palette[k];registre[k]={nom:'poste-'+NOM+'-'+k,mat,couleur:couleur.slice(),groupe:NOM,tri:[]};pieces.push(registre[k]);}return registre[k];}
    // Normales par sommet et famille de surface. Un pli prononcé garde sa normale de face.
    function mesh(p,f){const normals=new Map();const key=(i,g)=>i+':'+g;
      const nf=f.map(([a,b,c,k,g])=>{const n=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));const ids=[a,b,c];
        ids.forEach((v,j)=>{const u=sub(p[ids[(j+1)%3]],p[v]),w=sub(p[ids[(j+2)%3]],p[v]);const ang=Math.atan2(Math.hypot(...cross(u,w)),dot(u,w));const q=key(v,g);normals.set(q,add(normals.get(q)||[0,0,0],mul(n,ang)));});return n;});
      f.forEach(([a,b,c,k,g],i)=>{const ids=[a,b,c],n=nf[i];piece(k).tri.push([...ids.map(j=>p[j]),...ids.map(j=>{const v=unit(normals.get(key(j,g)));return dot(v,n)>.06?v:n;})]);});
    }
    const n=loin?10:28, phase=T*r(), rot=.08*(r()-.5), roots=Array.from({length:5},(_,i)=>phase+i*T/5+.25*(r()-.5));
    const ang=Array.from({length:n},(_,i)=>{let a=i*T/n;if(i===1)a=loin?.15:.045;if(i===n-1)a=T-(loin?.17:.058);if(!loin&&i===n/2-1)a=Math.PI-.06;if(!loin&&i===n/2+1)a=Math.PI+.072;return phase+a;});
    const uneven=ang.map(a=>.013*Math.sin(5*a+rot)+.016*(r()-.5));
    const top=ang.map((a,i)=>.575+.018*Math.sin(3*a+rot)+.011*(r()-.5)-(i===0?.025:0));
    const flare=a=>roots.reduce((m,b)=>Math.max(m,Math.pow(Math.max(0,Math.cos(a-b)),25)),0);
    const p=[],f=[], rows=loin?[0,.22,1]:[0,.13,.43,.74,1];
    const addFace=(a,b,c,k,g)=>f.push([a,b,c,k,g]);
    const ring=(q,y)=>q.map((rad,i)=>[rad*Math.cos(ang[i])+rot*y[i],y[i],rad*Math.sin(ang[i])]);
    const levels=rows.map(t=>ring(ang.map((a,i)=>.245+uneven[i]+(1-t)**3*(.025+.105*flare(a))+.012*Math.sin(i*2.7+t*6)*(1-.4*t)),top.map(h=>h*t)));
    for(const row of levels)p.push(...row);
    const bark=ang.map((a,i)=>i%5===2?'ombre':i%4===0?'plaque':'ecorce');
    for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){const k=(i+1)%n,a=j*n+i,b=j*n+k,c=(j+1)*n+i,d=(j+1)*n+k;addFace(a,c,d,bark[i],'flanc');addFace(a,d,b,bark[i],'flanc');}
    const bottom=p.push([0,0,0])-1;
    for(let i=0;i<n;i++)addFace(bottom,i,(i+1)%n,'ombre','sol');
    const fractions=loin?[.38,.73,.92]:[.23,.27,.46,.50,.70,.74,.91];
    const centre=p.push([rot*.58,.573-.026,0])-1;
    const wood=[];
    // Les cernes sont excentrés, ondulés et légèrement en creux. Les deux gerces
    // suivent des colonnes angulaires étroites et déforment réellement la coupe.
    for(let j=0;j<fractions.length;j++){const t=fractions[j];wood.push(p.length);
      for(let i=0;i<n;i++){const a=ang[i],deep=i===0?(.026+.048*t):(!loin&&i===n/2&&t>.43?.032*(t-.35)/.56:0);
        const rad=(.235+uneven[i]*.5)*t*(1+.047*Math.sin(3*a+.8*t));
        p.push([rad*Math.cos(a)+rot*.58+.014*(1-t),.577+(top[i]-.575)*t+.003*Math.sin(a*4+j)-(j%2?.0035:0)-deep,rad*Math.sin(a)-.009*(1-t)]);}}
    const outer=(rows.length-1)*n;
    const fissure=(i,j)=>i===0||i===n-1||(!loin&&j>3&&(i===n/2||i===n/2-1));
    const col=(i,j)=>fissure(i,j)?'fente':j===fractions.length?'ecorce':j%2===1?'cerne':j>fractions.length*.55?'aubier':'coeur';
    for(let i=0;i<n;i++)addFace(centre,wood[0]+(i+1)%n,wood[0]+i,col(i,0),'coupe');
    for(let j=0;j<wood.length;j++){const a=wood[j],b=j===wood.length-1?outer:wood[j+1];for(let i=0;i<n;i++){const k=(i+1)%n,m=col(i,j+1);addFace(a+i,a+k,b+k,m,'coupe');addFace(a+i,b+k,b+i,m,'coupe');}}
    mesh(p,f);
    // Petits volumes lenticulaires fermés, placés sur le bois : une plaque décollée
    // ou un coussinet de mousse. La partie arrière pénètre légèrement le support.
    function lentille(c,u,v,w,rx,ry,h,k,sides){const pts=[add(c,mul(w,h)),add(c,mul(w,-h*.70))],fs=[];
      for(let j=0;j<sides;j++){const a=T*j/sides,rr=.78+.22*r();pts.push(add(c,add(mul(u,rx*Math.cos(a)*rr),mul(v,ry*Math.sin(a)*rr))));}
      for(let j=0;j<sides;j++){const a=j+2,b=(j+1)%sides+2;fs.push([0,a,b,k,'lobe'],[1,b,a,k,'lobe']);}mesh(pts,fs);
    }
    function surface(i,t){let j=0;while(j<rows.length-2&&t>rows[j+1])j++;return mix(levels[j][i],levels[j+1][i],(t-rows[j])/(rows[j+1]-rows[j]));}
    function patch(i,t,rx,ry,h,k,sides){const a=ang[i],w=[Math.cos(a),0,Math.sin(a)],u=[-Math.sin(a),0,Math.cos(a)],v=[0,-1,0];
      lentille(add(surface(i,t),mul(w,.007)),u,v,w,rx,ry,h,k,sides);}
    // Plaques fines, irrégulièrement réparties, pas une seconde écorce uniforme.
    for(let j=0;j<(loin?2:12);j++){const i=Math.floor(r()*n),t=.26+.43*r();patch(i,t,.013+.012*r(),.090+.045*r(),.008+.014*r(),j%3?'plaque':'decollee',loin?4:6);}
    // Mousse en nappes discontinues, plus dense au pied et sur le rebord humide.
    for(let j=0;j<(loin?4:22);j++){const i=Math.floor((j*.48+n*.12+r()*2.2)%n),k=j%4?'mousse':'pousse';
      if(j%6===0){const c=mix(p[wood[wood.length-1]+i],p[outer+i],.63),a=ang[i];
        lentille(add(c,[0,.003,0]),[-Math.sin(a),0,Math.cos(a)],[Math.cos(a),0,Math.sin(a)],[0,1,0],.024+.013*r(),.015+.009*r(),.006+.005*r(),k,loin?4:6);
      }else{const t=.105+.17*r();patch(i,t,.050+.026*r(),.024+.016*r(),.012+.009*r(),k,loin?4:6);}}

    return pieces;
  }
  B.poste[NOM]={placement,creer};
})(globalThis.BITUME=globalThis.BITUME||{});
