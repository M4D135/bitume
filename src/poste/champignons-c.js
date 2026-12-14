(function(B){'use strict';B.poste=B.poste||{};
  const N='champignons-c', T=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 469;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),s|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Surfaces jointives : normales pondérées par angle, même au changement de matière.
  function mesh(p,f){const ns=p.map(()=>[0,0,0]);const fn=[];
    for(const [a,b,c,q] of f){const ids=[a,b,c], n=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));fn.push(n);
      for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const normals=ns.map(unit);
    f.forEach(([a,b,c,q],i)=>{const ids=[a,b,c];q.tri.push([...ids.map(j=>p[j]),...ids.map(j=>dot(normals[j],fn[i])>.08?normals[j]:fn[i])]);});
  }
  // Profil de révolution orienté du sommet au dessous, sans triangles dégénérés.
  function profil(n,top,rings,bottom,mat){const p=[top,...rings.flat(),bottom],f=[];
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([0,1+j,1+i,mat(0)]);
      for(let k=0;k<rings.length-1;k++){const a=1+k*n+i,b=1+k*n+j;f.push([a,b,b+n,mat(k+1)],[a,b+n,a+n,mat(k+1)]);}
      f.push([1+(rings.length-1)*n+i,1+(rings.length-1)*n+j,p.length-1,mat(rings.length)]);}
    mesh(p,f);
  }
  function tetra(piece,p){const c=mul(p.reduce(add),.25);const f=[[0,1,2],[0,3,1],[0,2,3],[1,3,2]].map(([a,b,d])=>dot(cross(sub(p[b],p[a]),sub(p[d],p[a])),sub(p[a],c))>0?[a,b,d,piece]:[a,d,b,piece]);mesh(p,f);}
  const palette={
    chataigne:[18.125,[.195,.089,.030]], noisette:[18.125,[.275,.137,.053]], brun:[18.125,[.107,.046,.020]],
    dessous:[7,[.35,.245,.144]], lamelles:[7,[.175,.105,.052]], pied:[7,[.48,.354,.218]], piedBrun:[7,[.31,.207,.119]]
  };
  const lit={printemps:[[.10,.052,.022],[.13,.14,.035],[.045,.061,.012]],ete:[[.13,.071,.023],[.16,.19,.042],[.054,.077,.016]],automne:[[.15,.067,.024],[.27,.14,.036],[.087,.039,.015]],hiver:[[.086,.041,.018],[.15,.083,.033],[.049,.029,.016]]};
  const sites=[[-.055,-.042,.098,.034],[.013,-.064,.085,.029],[.067,-.023,.077,.028],[-.080,.015,.063,.026],[-.036,.040,.050,.020],[.021,.001,.042,.016],[.066,.048,.071,.029],[.004,.073,.056,.022],[-.029,-.112,.092,.032]];
  B.poste[N]={placement:{recul:[.45,3.8],pas:2.4,souplesse:0,rayon:.20,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const saison=Object.hasOwn(lit,o.saison)?o.saison:'automne', pieces=[], par=Object.create(null);
    const piece=k=>{if(!par[k]){const [mat,couleur]=palette[k]||[27,lit[saison][Number(k.slice(-1))]];par[k]={nom:'poste-'+N+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:N};pieces.push(par[k]);}return par[k];};
    for(let i=0;i<9;i++){
      const r=rng(s^Math.imul(i+1,0x9e3779b1)),[sx,sz,sh,sr]=sites[i];
      const x=sx+(r()-.5)*.006,z=sz+(r()-.5)*.006,h=sh*(.96+.04*r()),R=sr*(.92+.11*r());
      const phase=r()*T, l=(r()-.5)*.16,m=(r()-.5)*.16,dx=(r()-.5)*.012,dz=(r()-.5)*.012;
      const oval=.88+.16*r(), jeunesse=i===5||i===4, chute=jeunesse?.85:.40+.24*r();
      const cx=x+dx,cz=z+dz, n=loin?4:(i===0||i===1||i===8?14:12);
      const cap=piece(['chataigne','noisette','brun'][i%3]), bas=piece('dessous');
      // Chapeau bombé, marge roulée, dessous légèrement rentrant, ondulations en mm.
      const at=(a,rr,y)=>{const vague=1+(.042+.024*(i===0))*Math.sin(3*a+phase)+.033*Math.cos(5*a-phase);
        const u=R*rr*vague*Math.cos(a),v=R*rr*oval*vague*Math.sin(a);
        return [cx+u,h+R*y+(l*u+m*v)+R*(.040*rr*Math.sin(5*a+phase)+.023*rr*Math.cos(2*a-phase)),cz+v];};
      const pr=loin?[[.76,-.24*chute],[1,-chute]]:[[.38,-(i%3===0?.19:.075)*chute],[.72,-(i%3===0?.40:.29)*chute],[.95,-.72*chute],[1,-chute],[.81,-chute-.055]];
      const rings=pr.map(([rr,y])=>Array.from({length:n},(_,j)=>at(phase+j*T/n,rr,y)));
      const dessous=-chute+.115;
      profil(n,[cx,h,cz],rings,[cx,h+R*dessous,cz],k=>k>=(loin?2:4)?bas:cap);
      const st=piece(i%3===2?'piedBrun':'pied'), sn=loin?3:6, w=R*(jeunesse?.28:.21+.055*r());
      const ht=h+R*(dessous+.02), srings=(loin?[[.98,.94],[.06,1.14]]:[[.98,.80],[.43,.78],[.045,1.20]]).map(([t,rr])=>Array.from({length:sn},(_,j)=>{const a=phase+j*T/sn;return [x+dx*t*t+.004*Math.sin(Math.PI*t)*Math.cos(phase)+w*rr*(1+.07*Math.sin(a+phase))*Math.cos(a),ht*t,z+dz*t*t+.004*Math.sin(Math.PI*t)*Math.sin(phase)+w*rr*(1+.07*Math.sin(a+phase))*Math.sin(a)];}));
      profil(sn,[cx,ht,cz],srings,[x,0,z],()=>st);
      if(!loin){const g=piece('lamelles');
        for(let j=0;j<10;j++){const a=phase+(j+.50)*T/10, A=at(a,.30,dessous-.045),B=at(a,.79,-chute-.065),C=at(a,.62,-chute-.115),D=at(a+.037,.65,-chute-.075);tetra(g,[A,B,C,D]);}
      }
    }
    // Litière individualisée, mince et plissée, pas de socle artificiel.
    const r=rng(s^0x75b1a34f), count=loin?6:14;
    for(let i=0;i<count;i++){
      const a=i*2.39996323+.48*r(),d=.026+.126*Math.sqrt((i+.5)/14),x=d*Math.cos(a),z=d*Math.sin(a)-.018;
      const az=r()*T,u=[Math.cos(az),0,Math.sin(az)],v=[-u[2],0,u[0]],L=.019+.019*r(),W=L*(.38+.23*r());
      const y=.001+.0015*r(),pt=(a,b,c)=>add([x,y+c,z],add(mul(u,L*a),mul(v,W*b)));
      const bord=loin?[pt(-1,0,.001),pt(-.12,1,0),pt(1,0,.004*r()),pt(.20,-1,.0006)]:[pt(-1,0,.001),pt(-.53,.66,0),pt(.24,1,.0004),pt(1,0,.004*r()),pt(.35,-.84,.0018),pt(-.38,-.72,.0004)];
      const nb=bord.length,p=[...bord,pt(.03,0,.0029),pt(.03,0,-.0005)];
      const f=[], q=piece('litiere'+i%3);for(let j=0;j<nb;j++){const k=(j+1)%nb;f.push([nb,j,k,q],[nb+1,k,j,q]);}mesh(p,f);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
