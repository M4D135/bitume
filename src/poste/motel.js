(function(B){'use strict';B.poste=B.poste||{};
  // Motel désertique fictif, 1964. Façade +x, largeur z, mètres.
  const P={crepi:[18.125,[.62,.45,.29]],soubassement:[23,[.22,.15,.105]],
    turquoise:[17,[.075,.29,.26]],ivoire:[17,[.78,.70,.51]],
    verre:[16,[.036,.073,.080]],corail:[17,[.43,.135,.087]],
    toiture:[7,[.16,.124,.092]],beton:[23,[.40,.33,.24]],
    rideau:[29.125,[.37,.32,.23]],rouille:[18.125,[.22,.065,.026]],
    metal:[1.125,[.50,.47,.39]],sombre:[7.375,[.048,.038,.029]],
    neon:[16,[1,.12,.34]],neonClair:[16,[1,.71,.24]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]), add=(a,b)=>a.map((v,i)=>v+b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 146;}
  function rng(g){let s=seed(g);return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  // Les angles de maçonnerie restent francs, les tubes sont lissés.
  function poly(piece,v,faces){const centre=mul(v.reduce(add,[0,0,0]),1/v.length);
    for(const f of faces){let a=v[f[0]],b=v[f[1]],c=v[f[2]],n=unit(cross(sub(b,a),sub(c,a)));
      if(dot(n,sub(a,centre))<0){[b,c]=[c,b];n=mul(n,-1);}piece.tri.push([a,b,c,n,n,n]);}}
  function prisme(p,a,b){const n=a.length,v=a.concat(b),f=[];
    for(let i=1;i<n-1;i++)f.push([0,i,i+1],[n,n+i,n+i+1]);
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,n+j],[i,n+j,n+i]);}poly(p,v,f);}
  function box(p,x,y,z,dx,dy,dz){const a=[[x-dx/2,y-dy/2,z-dz/2],[x-dx/2,y+dy/2,z-dz/2],[x-dx/2,y+dy/2,z+dz/2],[x-dx/2,y-dy/2,z+dz/2]];
    prisme(p,a,a.map(q=>add(q,[dx,0,0])));}
  function plaque(p,x,ep,contour){prisme(p,contour.map(([y,z])=>[x-ep/2,y,z]),contour.map(([y,z])=>[x+ep/2,y,z]));}
  // Tube à section circulaire, tangentes moyennées, bouts fermés à normales planes.
  function tube(p,points,r,n){const anneaux=[],norm=[];
    const ext=[0,1,2].map(i=>Math.max(...points.map(q=>q[i]))-Math.min(...points.map(q=>q[i])));
    const ref=[0,0,0];ref[ext.indexOf(Math.min(...ext))]=1;
    for(let k=0;k<points.length;k++){const a=points[k],w=unit(sub(points[Math.min(k+1,points.length-1)],points[Math.max(0,k-1)]));
      const u=unit(cross(w,ref)),v=cross(w,u),ring=[],ns=[];
      for(let j=0;j<n;j++){const t=2*Math.PI*j/n,d=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));ns.push(d);ring.push(add(a,mul(d,r)));}anneaux.push(ring);norm.push(ns);}
    for(let k=0;k<anneaux.length-1;k++)for(let j=0;j<n;j++){const l=(j+1)%n,a=anneaux[k],b=anneaux[k+1],u=norm[k],v=norm[k+1];
      p.tri.push([a[j],a[l],b[l],u[j],u[l],v[l]],[a[j],b[l],b[j],u[j],v[l],v[j]]);}
    const fin=points.length-1;
    for(const k of [0,fin]){const a=anneaux[k],w=unit(sub(points[k],points[k===0?1:fin-1]));
      for(let j=1;j<n-1;j++)p.tri.push(k===0?[a[0],a[j+1],a[j],w,w,w]:[a[0],a[j],a[j+1],w,w,w]);}}
  B.poste['motel']={placement:{recul:[6,19],pas:32,souplesse:0,rayon:9.1,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine),pieces=[],map={};
      const p=nom=>{if(!map[nom]){const [mat,couleur]=P[nom];map[nom]={nom:'poste-motel-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'motel'};pieces.push(map[nom]);}return map[nom];};
      const b=(m,...a)=>box(p(m),...a),t=(m,a,r,n)=>tube(p(m),a,r,n),pl=(m,...a)=>plaque(p(m),...a);
      // Socle, volume arrière plein et façade sculptée devant les retraits.
      b('beton',-.05,.075,0,6.6,.15,16);
      b('crepi',-1.10,1.69,0,4.76,3.08,15.92);
      b('soubassement',1.33,.26,0,.24,.22,15.94);
      b('crepi',1.43,2.77,0,.30,.71,15.98);
      for(const z of [-7.86,-4,-.01,4.01,7.86])b('crepi',1.43,1.38,z,.30,2.1,.20);
      // Toit terrasse, acrotère crème, auvent en aile avec nez turquoise.
      b('toiture',-1.05,3.28,0,5.0,.22,15.96);
      b('ivoire',-.98,3.43,0,5.16,.12,15.98);
      b('toiture',-.98,3.50,0,4.90,.032,15.68);
      for(const z of [-7.87,7.87])b('ivoire',-.98,3.57,z,5.12,.15,.16);
      for(const x of [-3.49,1.51])b('ivoire',x,3.57,0,.15,.15,15.61);
      for(const z of [-4.3,3.5]){b('sombre',-1.10,3.60,z,.86,.18,.65);b('metal',-1.10,3.76,z,.98,.14,.77);}
      if(!loin)for(const z of [-7.925,7.925]){
        b('soubassement',-1.06,.36,Math.sign(z)*7.968,4.70,.41,.035);
        for(let i=0;i<5;i++)for(let j=0;j<12;j++){
          const x=-3.27+j*.397+(i%2?.13:0),y=.205+i*.080;
          b(i%3?'beton':'crepi',x,y,Math.sign(z)*7.979,.31+.045*r(),.052,.032);
        }
        b('sombre',-.48,1.93,z*1.001,.70,.38,.032);
        b('metal',-.48,1.93,z*1.003,.80,.46,.035);
        for(let i=0;i<8;i++)b('sombre',-.48,1.75+i*.051,z*1.006,.67,.023,.022);
      }
      const a=[[1.24,2.91,-7.98],[3.17,2.79,-7.98],[3.17,3.01,-7.98],[1.24,3.10,-7.98]];
      prisme(p('turquoise'),a,a.map(q=>[q[0],q[1],7.98]));
      b('ivoire',3.19,2.90,0,.09,.075,15.97);
      for(const z of [-7.74,-4.01,.07,4.07,7.74]){b('turquoise',2.92,1.47,z,.11,2.64,.11);if(!loin)b('soubassement',2.92,.22,z,.23,.14,.23);}
      // Quatre travées : cadres aluminium, portes corail, baies fumées et stores.
      for(let i=0;i<4;i++){const z=-6+4*i,d=z-1.19,w=z+.56,ww=i===3?2.45:2.13;
        const porte=i===3?'turquoise':'corail';
        b(porte,1.51,1.35,d,.15,2.34,.88);
        b('metal',1.60,1.38,d+.43,.06,2.42,.065);
        b('metal',1.60,2.52,d,.065,.075,.96);
        b('verre',1.58,1.57,w,.12,1.42,ww);
        b('ivoire',1.66,.84,w,.19,.085,ww+.12);
        b('metal',1.65,2.30,w,.10,.075,ww+.08);
        for(const s of [-1,1])b('metal',1.65,1.57,w+s*ww/2,.10,1.43,.06);
        b('metal',1.66,1.57,w,.055,1.41,.055);
        if(i===3){b('verre',1.653,1.83,d,.025,.78,.62);b('ivoire',1.67,1.44,d,.045,.055,.67);}
        if(!loin){
          for(const s of [-1,1])b('sombre',1.659,1.57,w+s*ww*.25,.014,1.30,.017);
          b('soubassement',2.24,.151,z-1.95,2.0,.003,.017);
          // Une assise en pierre irrégulière par travée, sous les baies.
          for(let j=0;j<10;j++){const zz=z-1.80+j*.38;if(Math.abs(zz-d)>.58){
            b(j%3?'beton':'soubassement',1.475,.365,zz,.13,.10,.27+.06*r());}}
        }
        if(loin){b('rideau',1.651,1.57,w-.65+.12*(r()-.5),.024,1.28,.49);continue;}
        b('sombre',1.596,1.35,d,.035,2.18,.74);
        b(porte,1.625,1.35,d,.035,2.12,.70);
        t('metal',[[1.65,1.19,d+.31],[1.71,1.19,d+.31],[1.71,1.19,d+.20]],.023,8);
        b('metal',1.66,.54,d,.075,.13,.77);
        b('ivoire',1.71,.26,d,.18,.18,1.01);
        for(const s of [-1,1])for(let j=0;j<7;j++){const zz=w+s*(ww/2-.055-j*.055);
          b('rideau',1.649+.005*(j%2),1.57,zz,.026,1.28,.046);}
        // Climatiseurs de fenêtre, ailettes, joints et lampes de coursive.
        b('ivoire',1.71,.60,w+.35,.36,.33,.68);
        b('sombre',1.90,.60,w+.35,.035,.23,.55);
        for(let j=0;j<7;j++)b('metal',1.926,.60,w+.35+(j-3)*.075,.023,.20,.021);
        b('metal',1.53,2.68,d,.24,.09,.12);
        b('neonClair',1.68,2.65,d,.19,.12,.16);
        for(let j=0;j<12;j++){const zz=z-1.88+r()*3.76,h=.035+.06*r();b('rouille',1.589,.40+r()*.15,zz,.014,h,.018+.08*r());}
      }
      // Enseigne rétro : panneau oblique en tôle, étoile et trait de néon non textuel.
      b('sombre',.72,3.85,-5.75,.15,1.04,.15);
      b('turquoise',.72,4.27,-5.75,.25,.30,.25);
      if(!loin){for(const z of [-6.65,-4.85])t('metal',[[.20,3.53,z],[.67,4.36,z]],.038,8);}
      pl('turquoise',.72,.23,[[4.08,-7.50],[4.25,-3.95],[5.35,-4.17],[5.12,-7.26]]);
      pl('ivoire',.853,.028,[[4.18,-7.36],[4.33,-4.12],[5.23,-4.30],[5.03,-7.13]]);
      const x=.90;
      const star=[[x,5.72,-6.84],[x,4.96,-6.65],[x,4.79,-5.93],[x,4.59,-6.65],[x,4.02,-6.84],[x,4.59,-7.02],[x,4.79,-7.70],[x,4.96,-7.02],[x,5.59,-6.87]];
      if(loin){t('neon',star,.041,4);t('neonClair',[[x,4.51,-6.25],[x,4.57,-5.05],[x,4.89,-4.66]],.038,4);}
      else{t('neon',star,.041,8);t('neonClair',[[x,4.51,-6.25],[x,4.57,-5.05],[x,4.89,-4.66],[x,5.10,-5.05]],.038,10);}
      if(!loin){
        // Patine localisée : fissures irrégulières, rivets, tôle et drains.
        for(let i=0;i<36;i++){const z=-7.65+r()*15.3,y=2.57+r()*.44;
          b('rouille',3.241,2.94,z,.012,.014+r()*.045,.012+r()*.055);
          b('soubassement',1.587,y,z,.012,.012+r()*.026,.025+r()*.095);}
        for(let i=0;i<32;i++){
          const z=-7.65+i*.49;
          const q=[[1.29,3.099,z-.013],[3.16,3.013,z-.013],[3.16,3.039,z-.013],[1.29,3.125,z-.013]];
          prisme(p('turquoise'),q,q.map(a=>[a[0],a[1],z+.013]));
        }
        for(const z of [-7.65,7.65]){t('metal',[[1.50,3.22,z],[1.62,3.09,z],[1.62,.23,z],[1.81,.16,z]],.039,8);}
        for(let i=0;i<5;i++){const z=-6.2+i*3.1;b('toiture',2.14,2.915,z,.92,.035,.045);}
        for(let i=0;i<25;i++){const z=-7.82+r()*15.64,x=2.02+r()*1.20;
          b('soubassement',x,.151,z,.026+r()*.10,.003,.014+r()*.04);}
      }
      // Le LOD distant conserve une petite variation de teinte, sans détail flottant.
      const f=.95+.10*rng(o.graine)();p('corail').couleur=p('corail').couleur.map(c=>c*f);
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
