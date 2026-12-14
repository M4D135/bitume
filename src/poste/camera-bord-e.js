(function(B){'use strict';B.poste=B.poste||{};
  const NOM='camera-bord-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const palette={
    alu:[1.125,[.18,.165,.145]], carbone:[7.125,[.041,.044,.047]],
    gomme:[7.25,[.056,.060,.068]], corps:[7.375,[.048,.053,.058]],
    optique:[1.25,[.025,.060,.071]], pareSoleil:[7,[.022,.025,.027]],
    housse:[29.125,[.067,.073,.043]], couture:[29.125,[.105,.105,.068]],
    cable:[7.25,[.025,.027,.030]], commandes:[17,[.082,.088,.083]],
    voyant:[16,[.42,.022,.016]]
  };
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  // Un volume fermé par profil; les arêtes vives ne contaminent pas les normales.
  function loft(p,rings,ferme=false,lisse=true,seuil=.67){
    const n=rings[0].length, m=rings.length, v=rings.flat(), f=[];
    for(let k=0;k<(ferme?m:m-1);k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,a=k*n+i,b=k*n+j,c=((k+1)%m)*n+j,d=((k+1)%m)*n+i;
      f.push([a,b,c],[a,c,d]);
    }
    if(!ferme)for(let i=1;i<n-1;i++)f.push([0,i+1,i],[(m-1)*n,(m-1)*n+i,(m-1)*n+i+1]);
    const normals=f.map(([a,b,c])=>unit(cross(sub(v[b],v[a]),sub(v[c],v[a]))));
    const adj=v.map(()=>[]);f.forEach((face,i)=>face.forEach(j=>adj[j].push(i)));
    f.forEach((face,i)=>{
      const fn=normals[i];
      const ns=face.map(j=>{
        if(!lisse)return fn;
        let s=[0,0,0];for(const k of adj[j])if(dot(fn,normals[k])>seuil)s=add(s,normals[k]);
        const nn=unit(s);return dot(fn,nn)>.05?nn:fn;
      });p.tri.push([...face.map(j=>v[j]),...ns]);
    });
  }
  function cadre(a,b){const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])>.9?[0,0,1]:[0,1,0],w));return [u,cross(w,u)];}
  function cyl(p,a,b,profil,n){const [u,v]=cadre(a,b);loft(p,profil.map(([t,r])=>{
    const c=mix(a,b,t);return Array.from({length:n},(_,i)=>add(c,add(mul(u,r*Math.cos(i*TAU/n)),mul(v,r*Math.sin(i*TAU/n)))));
  }),false,true,.48);}
  function section(h,w,b){return b>0?[[h-b,w],[ -h+b,w],[-h,w-b],[-h,-w+b],[-h+b,-w],[h-b,-w],[h,-w+b],[h,w-b]]:[[h,w],[-h,w],[-h,-w],[h,-w]];}
  // section dans le plan yz, parcourue positivement autour de x.
  function rect(p,profils,ferme=false,lisse=true){loft(p,profils.map(([x,y,z,h,w,b])=>section(h,w,b).map(([dy,dz])=>[x,y+dy,z+dz])),ferme,lisse);}
  function bloc(p,x,y,z,l,h,w,b=0){rect(p,[[x-l/2,y,z,h/2,w/2,b],[x+l/2,y,z,h/2,w/2,b]],false,b>0);}
  function tubeCourbe(p,centres,r,n){const rings=centres.map((c,k)=>{const a=centres[Math.max(0,k-1)],b=centres[Math.min(centres.length-1,k+1)];
    const [u,v]=cadre(a,b);return Array.from({length:n},(_,i)=>add(c,add(mul(u,r*Math.cos(i*TAU/n)),mul(v,r*Math.sin(i*TAU/n)))));});loft(p,rings);}
  B.poste[NOM]={placement:{recul:[1.1,3.8],pas:65,souplesse:0,rayon:.72,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
    let g=seed(o.graine);const r=()=>{g=(Math.imul(g,1664525)+1013904223)>>>0;return g/4294967296;};
    const phase=.12*(r()-.5), pli=.006*(r()-.5), pieces=[], index={};
    const P=k=>{if(!index[k]){const [mat,couleur]=palette[k];index[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(index[k]);}return index[k];};
    const R=(p,a,b,r1,r2,n)=>cyl(P(p),a,b,[[0,r1],[1,r2]],n);
    // Trépied: trois jambes télescopiques, verrou et patin. Écartement asymétrique discret.
    for(let i=0;i<3;i++){
      const a=phase+i*TAU/3, d=[Math.cos(a),0,Math.sin(a)];
      const haut=add([0,1.255,0],mul(d,.078)), bas=add([0,.034,0],mul(d,.54));
      const joint=mix(haut,bas,.58), milieu=mix(haut,bas,.65);
      if(loin){R('carbone',haut,bas,.029,.017,4);R('gomme',[bas[0],0,bas[2]],[bas[0],.036,bas[2]],.036,.025,3);}
      else{
        cyl(P('carbone'),haut,joint,[[0,.025],[.04,.031],[.91,.027],[1,.025]],7);
        R('alu',milieu,bas,.018,.014,7);
        cyl(P('corps'),mix(haut,bas,.55),mix(haut,bas,.68),[[0,.030],[.13,.034],[.86,.034],[1,.029]],6);
        bloc(P('gomme'),bas[0],.019,bas[2],.080,.038,.065,.010);
        const liaison=add([0,.65,0],mul(d,.026));R('alu',liaison,mix(haut,bas,.51),.010,.010,5);
      }
    }
    if(!loin)R('carbone',[0,.60,0],[0,1.22,0],.014,.016,7);
    if(loin)R('alu',[0,1.22,0],[0,1.32,0],.081,.069,4);
    else {cyl(P('alu'),[0,1.22,0],[0,1.32,0],[[0,.079],[.20,.083],[.45,.063],[1,.071]],10);
      R('corps',[0,1.285,.059],[0,1.285,.107],.025,.022,6);}
    bloc(P('corps'),-.035,1.335,0,.24,.055,.15,loin?0:.012);
    // Châssis anguleux et surhousse textile légèrement froncée.
    if(!loin)bloc(P('corps'),-.145,1.466,0,.36,.225,.205,.022);
    const b=loin?0:.018;
    const plis=[[-.336,1.474,0,.109,.105,b],[-.278,1.486,0,.128,.120,b],
      ...(loin?[]:[[-.170,1.484,.006,.132+pli,.123,b],[-.065,1.482,-.003,.121,.113-pli,b]]),
      [.016,1.478,0,.112,.104,b]];
    if(loin)rect(P('housse'),plis,false,false);
    else loft(P('housse'),plis.map(([x,y,z,h,w,b],k)=>{
      const a=section(h,w,b), bomb=.0035+.006*Math.sin(k*1.6)**2;
      a.splice(7,0,[h+bomb*.5,0]);a.splice(5,0,[.016,-w-bomb]);
      a.splice(3,0,[-h-bomb*.7,0]);a.splice(1,0,[-.027,w+bomb]);
      return a.map(([dy,dz])=>[x,y+dy,z+dz]);
    }),false,true,.52);
    if(!loin){
      // Coutures et sangle basse, profilées au lieu de multiplier les plis.
      rect(P('couture'),[[-.288,1.486,0,.129,.121,.018],[-.278,1.486,0,.130,.122,.018]],false);
      bloc(P('couture'),-.12,1.365,.108,.19,.016,.016,.002);
      bloc(P('commandes'),-.18,1.468,.125,.11,.075,.014,.009);
      for(let j=0;j<3;j++)R('corps',[-.213+j*.034,1.479,.131],[-.213+j*.034,1.479,.143],.009,.009,6);
    }
    // Optique: barillet, bague et pare-soleil évasé creux; lentille en retrait.
    if(loin)R('corps',[.012,1.488,0],[.245,1.488,0],.083,.076,8);
    else{
      cyl(P('corps'),[.01,1.488,0],[.252,1.488,0],[[0,.087],[.15,.089],[.19,.075],[.68,.075],[.73,.086],[1,.084]],10);
      for(const x of [.082,.148])cyl(P('gomme'),[x,1.488,0],[x+.038,1.488,0],[[0,.079],[.10,.084],[.90,.084],[1,.079]],10);
    }
    const ch=loin?0:.012;
    rect(P('pareSoleil'),[[.216,1.488,0,.092,.102,ch],[.385,1.488,0,.108,.142,ch],
      [.385,1.488,0,.094,.128,ch],[.239,1.488,0,.072,.076,ch]],true,!loin);
    cyl(P('optique'),[.244,1.488,0],[.280,1.488,0],loin?[[0,.070],[1,.058]]:[[0,.070],[.72,.067],[1,.015]],loin?6:16);
    // Poignée, viseur latéral et bras de panoramique.
    if(loin){bloc(P('corps'),-.13,1.682,0,.19,.036,.048);for(const x of [-.21,-.055])R('corps',[x,1.592,0],[x,1.67,0],.023,.020,3);R('carbone',[-.09,1.31,0],[-.45,1.12,-.10],.014,.014,4);}
    else{
      for(const x of [-.25,-.045])bloc(P('corps'),x,1.621,0,.033,.107,.041,.006);
      bloc(P('gomme'),-.1475,1.682,0,.245,.036,.054,.008);
      R('alu',[-.09,1.315,0],[-.36,1.17,-.075],.011,.011,7);
      R('gomme',[-.34,1.18,-.07],[-.48,1.105,-.11],.020,.018,8);
      R('alu',[-.11,1.57,-.09],[-.11,1.57,-.179],.012,.012,6);
      bloc(P('corps'),-.14,1.582,-.185,.14,.088,.062,.010);
      bloc(P('optique'),-.212,1.582,-.185,.010,.051,.035,.005);
      rect(P('gomme'),[[-.205,1.582,-.185,.034,.027,0],[-.238,1.582,-.185,.038,.030,0],
        [-.238,1.582,-.185,.028,.021,0],[-.212,1.582,-.185,.025,.018,0]].reverse(),true,false);
      bloc(P('voyant'),-.323,1.537,0,.012,.028,.045,.004);
    }
    // Câble de régie descendant sous son propre poids, jusqu'au sol.
    const z=.106+pli;
    const cable=[[-.325,1.40,z],[-.405,1.25,z+.02],[-.345,.94,z+.045],[-.315,.48,z+.06],[-.42,.13,z+.09],[-.47,.011,z+.19],[-.57,.011,z+.27]];
    const courbe=[];for(let i=0;i<cable.length-1;i++){const a=cable[Math.max(0,i-1)],b=cable[i],c=cable[i+1],d=cable[Math.min(i+2,cable.length-1)];courbe.push(b, b.map((v,j)=>Math.max(j===1?.011:-Infinity,(-a[j]+9*v+9*c[j]-d[j])/16)));}courbe.push(cable[cable.length-1]);
    tubeCourbe(P('cable'),loin?[cable[0],cable[2],cable[4],cable[5],cable[6]]:courbe,loin?.007:.008,loin?3:5);
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
