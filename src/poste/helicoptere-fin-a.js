(function(B){'use strict';B.poste=B.poste||{};
  // Hélicoptère léger à bulle et poutre ouverte. x avant, y haut, z droite.
  const N='helicoptere-fin-a', T=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  // Normales par sommet, moyennées en angle. Les bouchons et arêtes franches
  // gardent leur normale de face sans casser la fermeture géométrique.
  function mesh(p,v,f,smooth=true){
    const n=v.map(()=>[0,0,0]);
    const fn=f.map(t=>unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]]))));
    if(smooth)f.forEach((t,k)=>{if(t[3])return;for(let j=0;j<3;j++){
      const a=sub(v[t[(j+1)%3]],v[t[j]]),b=sub(v[t[(j+2)%3]],v[t[j]]);
      n[t[j]]=add(n[t[j]],mul(fn[k],Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}});
    f.forEach((t,k)=>{const a=t.slice(0,3);p.tri.push([...a.map(i=>v[i]),...a.map(i=>{
      if(!smooth||t[3]||Math.hypot(...n[i])<1e-10)return fn[k];
      const w=unit(n[i]);return dot(w,fn[k])>1e-7?w:fn[k];})]);});
  }
  // Anneaux positifs autour de l'axe ; capuchons non lissés, points terminaux.
  function rings(p,sections,n,sharp=-1){const v=[],f=[],ids=[];
    for(const s of sections){const a=[];for(const q of s){a.push(v.length);v.push(q);}ids.push(a);}
    for(let k=0;k<ids.length-1;k++){const a=ids[k],b=ids[k+1];for(let i=0;i<n;i++){
      const j=(i+1)%n,hard=i===sharp?1:0;if(a.length===1)f.push([a[0],b[j],b[i],hard]);
      else if(b.length===1)f.push([a[i],a[j],b[0],hard]);
      else f.push([a[i],a[j],b[j],hard],[a[i],b[j],b[i],hard]);}}
    for(const k of [0,ids.length-1]){const a=ids[k];if(a.length===1)continue;
      const c=v.length;v.push(mul(a.reduce((s,i)=>add(s,v[i]),[0,0,0]),1/n));
      for(let i=0;i<n;i++){const j=(i+1)%n;f.push(k===0?[c,a[j],a[i],1]:[c,a[i],a[j],1]);}}
    mesh(p,v,f);
  }
  function loft(p,profil,n,z0=0){rings(p,profil.map(([x,y,u,d,z])=>z===0?[[x,y,z0]]:
    Array.from({length:n},(_,i)=>{const a=T*i/n,c=Math.cos(a);return [x,y+c*(c>=0?u:d),z0+z*Math.sin(a)];})),n);}
  // Deux demi-coques partageant exactement leur ligne de peinture, sans
  // volumes de décoration superposés à la surface extérieure.
  function coque(p,profil,n,haut){const a=.39, count=haut?2*n+2:n+1;
    rings(p,profil.map(([x,y,u,d,z])=>{if(z===0)return [[x,y,0]];
      const at=t=>[x,y-d*Math.sin(t),z*Math.cos(t)];
      if(!haut)return Array.from({length:n+1},(_,i)=>at(a+(Math.PI-2*a)*i/n));
      const q=Array.from({length:n+1},(_,i)=>at(a*i/n));
      for(let i=0;i<=n;i++)q.push(at(Math.PI-a+a*i/n));return q;
    }),count);}
  function affiner(profil){const out=[];for(let i=0;i<profil.length-1;i++){
    const a=profil[i],b=profil[i+1],u=profil[Math.max(0,i-1)],v=profil[Math.min(profil.length-1,i+2)];
    out.push(a,a.map((x,j)=>j===0?(x+b[j])*.5:Math.max(j===1?0:1e-5,(-u[j]+9*x+9*b[j]-v[j])/16)));}
    out.push(profil.at(-1));return out;}
  function tube(p,pts,r,n,ref){const w=unit(sub(pts.at(-1),pts[0]));
    const q=ref|| (Math.abs(w[1])<.87?[0,1,0]:[1,0,0]);
    rings(p,pts.map((a,k)=>{const d=unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(k-1,0)]));
      const u=unit(cross(q,d)),v=cross(d,u),s=Array.isArray(r)?r[k]:r;
      return Array.from({length:n},(_,i)=>add(a,add(mul(u,s*Math.cos(T*i/n)),mul(v,s*Math.sin(T*i/n)))));}),n);}
  function rod(p,a,b,r,n){tube(p,[a,b],r,n);}
  // Prisme à profil polygonal convexe, ordonné suivant une normale positive.
  function prism(p,profile,d){const n=profile.length,v=profile.map(a=>sub(a,mul(d,.5))).concat(profile.map(a=>add(a,mul(d,.5))));
    const f=[];if(dot(cross(sub(profile[1],profile[0]),sub(profile[2],profile[0])),d)<0)return prism(p,profile.slice().reverse(),d);
    for(let i=1;i<n-1;i++)f.push([0,i+1,i],[n,n+i,n+i+1]);
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,n+j],[i,n+j,n+i]);}mesh(p,v,f,false);}
  function box(p,c,s){const [x,y,z]=c,[a,b,d]=mul(s,.5);prism(p,[[x-a,y-b,z],[x+a,y-b,z],[x+a,y+b,z],[x-a,y+b,z]],[0,0,d*2]);}
  B.poste[N]={placement:{recul:[8,24],pas:120,souplesse:0,rayon:5,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},L=o.niveau===1,h=seed(o.graine),pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+N+'-'+nom,tri:[],mat,couleur,groupe:N};pieces.push(p);return p;};
    const rouge=piece('coque-rouge',16,[.42,.022,.016]),blanc=piece('carrosserie-ivoire',17,[.72,.62,.50]);
    // La palette commune n'a pas de verre transparent : laque froide réfléchissante.
    const bulle=piece('bulle-vitree',16,[.105,.195,.235]),joint=piece('joints-vitrage',7.375,[.018,.021,.024]);
    const treillis=piece('poutre-treillis',17,[.32,.027,.02]),patins=piece('patins',1.125,[.37,.38,.38]);
    const moteur=piece('moteur',7,[.041,.039,.037]),metal=piece('mecanique',1.125,[.32,.31,.29]);
    const rotor=piece('rotor-principal',7.125,[.046,.050,.054]),bout=piece('rotor-principal-bouts',17,[.72,.62,.50]);
    const anti=piece('rotor-anticouple',17,[.52,.51,.47]),bouts=piece('rotor-anticouple-bouts',16,[.42,.022,.016]);
    const s=L?3:8;
    const cabin=[[.66,1.58,0,0,0],[.81,1.59,.43,.27,.54],[1.13,1.61,.78,.45,.87],[1.60,1.63,.93,.58,1.00],[2.18,1.62,.94,.62,1.04],[2.76,1.60,.79,.55,.91],[3.29,1.57,.61,.42,.71],[3.59,1.54,.38,.26,.45],[3.75,1.52,0,0,0]];
    const profil=L?cabin.filter((_,i)=>[0,1,2,4,6,7,8].includes(i)):affiner(cabin);
    // Bulle en dôme : normales continues sur le vitrage, pli franc dessous.
    const demi=L?10:28;
    rings(bulle,profil.map(([x,y,u,d,z])=>z===0?[[x,y,0]]:
      Array.from({length:demi+1},(_,i)=>{const a=Math.PI*(i/demi-.5);return [x,y+u*Math.cos(a),z*Math.sin(a)];})),demi+1,demi);
    coque(rouge,profil,L?5:12,false);
    coque(blanc,profil,L?2:4,true);
    for(const side of [-1,1]){
      const edge=profil.map(([x,y,u,d,z])=>[x,y,side*z]);
      // Les deux demi-joints ne partagent pas exactement leur volume aux pointes.
      tube(joint,edge,.019,L?3:5,[0,1,0]);
    }
    if(!L){for(const i of [2,5]){const [x,y,u,d,z]=cabin[i],a=[];
      for(let j=0;j<=16;j++){const t=Math.PI*j/16;a.push([x,y+(u+.008)*Math.sin(t),(z+.008)*Math.cos(t)]);}
      tube(joint,a,.014,5,[1,0,0]);}}
    // Châssis moteur : réservoirs latéraux, boîte, six cylindres refroidis à air.
    loft(rouge,[[-.56,1.25,0,0,0],[-.35,1.25,.25,.27,.50],[.56,1.28,.35,.30,.68],[.96,1.37,.27,.22,.59],[1.19,1.38,0,0,0]],L?6:16);
    box(moteur,[.32,1.73,0],[.80,.61,.77]);
    for(const z of [-1,1]){
      loft(blanc,L?[[.04,1.94,0,0,0],[.24,1.94,.23,.23,.22],[.67,1.94,.23,.23,.22],[.88,1.94,0,0,0]]:[[.04,1.94,0,0,0],[.14,1.94,.19,.19,.18],[.25,1.94,.23,.23,.22],[.67,1.94,.23,.23,.22],[.81,1.94,.17,.17,.17],[.88,1.94,0,0,0]],L?6:14,z*.43);
      if(!L){for(let j=0;j<3;j++){const x=.04+j*.27;rod(metal,[x,1.61,z*.33],[x,1.61,z*.67],.115,8);
        for(let k=0;k<4;k++)rod(moteur,[x,1.61,z*(.43+.048*k)],[x,1.61,z*(.45+.048*k)],.14,8);}
        tube(metal,[[.83,1.72,z*.63],[.91,1.36,z*.72],[.48,1.06,z*.77],[-.08,1.06,z*.76]],.044,8,[0,0,1]);}
    }
    // Trois longerons et triangulation ouverte ; conicité vers l'anticouple.
    const stations=L?4:8, node=(i,j)=>{const t=i/(stations-1),x=.13-4.97*t;
      return j===0?[x,2.25-.27*t,0]:[x,1.12+.72*t,(j===1?-1:1)*(.60-.48*t)];};
    const barre=(a,b,r)=>{const u=mul(unit(sub(b,a)),.003);rod(treillis,add(a,u),sub(b,u),r,s);};
    for(let j=0;j<3;j++)barre(node(0,j),node(stations-1,j),L?.047:.043);
    for(let i=0;i<stations;i++)for(let j=0;j<3;j++){
      const k=(j+1)%3;barre(node(i,j),node(i,k),L?.039:.032);
      if(i+1<stations){const a=i%2?node(i,k):node(i,j),b=i%2?node(i+1,j):node(i+1,k);barre(a,b,L?.031:.024);}}
    // Patins tubulaires : au sol, relevés seulement aux extrémités.
    for(const z of [-1.03,1.03]){
      const skid=L?[[-.85,.075,z],[2.73,.075,z],[3.13,.37,z]]:[[-1.00,.20,z],[-.83,.085,z],[-.63,.075,z],[2.47,.075,z],[2.76,.10,z],[2.99,.23,z],[3.13,.39,z]];
      tube(patins,skid,.075,L?4:12,[0,0,1]);
      for(const x of [-.30,1.92])rod(patins,[x,.15,z],[x+.07,1.13,z*.48],.057,L?4:10);
      if(!L){for(const x of [-.38,1.88])rod(joint,[x-.10,.081,z],[x+.10,.081,z],.081,10);}
    }
    // Tubes de traverse et attaches de train ; mécaniques sous la cabine.
    for(const x of [-.23,1.99])rod(patins,[x,1.13,-.54],[x,1.13,.54],.057,L?4:10);
    if(!L){for(const z of [-1,1]){
      rod(metal,[.43,2.14,z*.43],[.43,2.20,z*.43],.052,8);
      tube(metal,[[-.12,1.36,z*.52],[-.44,1.33,z*.43],[-.68,1.43,z*.39]],.040,6,[0,0,1]);
    }}
    // Mât, plateau cyclique et biellettes. Le rotor principal est isolé.
    rod(metal,[.80,2.05,0],[.80,3.04,0],.073,L?5:14);
    rod(metal,[.80,2.64,0],[.80,2.73,0],.26,L?5:16);
    rod(rotor,[.80,2.96,0],[.80,3.16,0],.18,L?6:18);
    if(!L)for(const z of [-1,1]){rod(metal,[.66,2.26,z*.23],[.80,2.91,z*.15],.024,6);rod(metal,[.56,2.68,z*.14],[.80,3.03,z*.29],.026,6);}
    const a=.06+((h&255)/255-.5)*.045, axis=[Math.sin(a),0,Math.cos(a)],ch=[Math.cos(a),0,-Math.sin(a)];
    const blade=(p,r0,r1,side,w0,w1,y)=>{const q=(r,w)=>add([.80,y,0],add(mul(axis,side*r),mul(ch,w)));
      prism(p,[q(r0,-w0*.46),q(r1,-w1*.46),q(r1,w1*.54),q(r0,w0*.54)],[0,.027,0]);};
    for(const sign of [-1,1]){blade(rotor,.15,4.23,sign,.31,.28,3.10);blade(bout,4.23,4.47,sign,.28,.19,3.10);}
    if(!L){rod(metal,[.8,2.77,-.18],[.8,3.10,-.39],.022,6);rod(metal,[.8,2.77,.18],[.8,3.10,.39],.022,6);rod(rotor,[.80-.68,3.20,0],[.80+.68,3.20,0],.020,8);for(const x of [.12,1.48])box(rotor,[x,3.20,0],[.17,.055,.17]);}
    // Renvoi et rotor anticouple vertical, pales équilibrées et extrémités rouges.
    rod(metal,[-4.84,1.97,-.04],[-4.84,1.97,.30],.135,L?5:12);
    rod(anti,[-4.84,1.97,.29],[-4.84,1.97,.43],.10,L?5:10);
    for(const sign of [-1,1]){const q=(r,w)=>[-4.84+sign*.17*r+w,1.97+sign*r,.38];
      prism(anti,[q(.08,-.075),q(.65,-.073),q(.65,.073),q(.08,.075)],[0,0,.032]);
      prism(bouts,[q(.65,-.073),q(.82,-.065),q(.82,.065),q(.65,.073)],[0,0,.032]);}
    // Petit sabot de protection de queue, extrémité longitudinale à -5,25 m.
    tube(rouge,[[-4.68,1.88,0],[-5.02,1.56,0],[-5.20,1.51,0]],.05,L?3:8,[0,0,1]);
    // Petit empennage horizontal et poignées de bulle, sans marquage.
    for(const z of [-1,1]){
      prism(blanc,[[-3.34,1.91,z*.08],[-2.90,1.91,z*.08],[-3.02,1.91,z*.55],[-3.29,1.91,z*.55]],[0,.035,0]);
      if(!L)rod(metal,[1.72,1.56,z*1.017],[1.91,1.56,z*1.042],.018,6);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
