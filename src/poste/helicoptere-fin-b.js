(function(B){'use strict';B.poste=B.poste||{};
  const NOM='helicoptere-fin-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 428;let s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619);return s>>>0;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Surfaces fermees. Orientation globale par volume signe, puis lissage pondere
  // par angle avec rupture aux arêtes vives (pas de moyenne entre deux volumes).
  function mesh(piece,p,f){
    let volume=0;const origin=p[0];for(const [a,b,c] of f)volume+=dot(sub(p[a],origin),cross(sub(p[b],origin),sub(p[c],origin)));
    if(volume<0)f=f.map(([a,b,c])=>[a,c,b]);
    const adjacent=p.map(()=>[]), ns=f.map(([a,b,c])=>unit(cross(sub(p[b],p[a]),sub(p[c],p[a]))));
    f.forEach((face,i)=>face.forEach((k,j)=>{const a=sub(p[face[(j+1)%3]],p[k]),b=sub(p[face[(j+2)%3]],p[k]);adjacent[k].push([ns[i],Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);}));
    f.forEach((face,i)=>{const n=ns[i], normals=face.map(k=>{
      let v=[0,0,0];for(const [m,w] of adjacent[k])if(dot(n,m)>.46)v=add(v,mul(m,w));
      v=unit(v);return dot(n,v)>1e-5?v:n;
    });piece.tri.push([...face.map(k=>p[k]),...normals]);});
  }
  function loft(piece,rings){const n=rings[0].length,p=rings.flat(),f=[];
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){let a=k*n+i,b=k*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
    const end=(rings.length-1)*n;
    // Centre de cap : evite les triangles colineaires des profils a bord plat.
    for(const [off,reverse] of [[0,true],[end,false]]){if(n<=4){for(let i=1;i<n-1;i++)f.push(reverse?[off,off+i+1,off+i]:[off,off+i,off+i+1]);continue;}let c=p.length;p.push(mul(p.slice(off,off+n).reduce(add,[0,0,0]),1/n));for(let i=0;i<n;i++){let a=off+i,b=off+(i+1)%n;f.push(reverse?[c,b,a]:[c,a,b]);}}
    mesh(piece,p,f);
  }
  function tube(piece,path,radii,n){loft(piece,path.map((p,i)=>{const w=unit(sub(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]));
    const u=unit(cross(w,Math.abs(w[2])<.94?[0,0,1]:[0,1,0])),v=cross(w,u),r=Array.isArray(radii)?radii[i]:radii;
    return Array.from({length:n},(_,j)=>add(p,add(mul(u,r*Math.cos(TAU*j/n)),mul(v,r*Math.sin(TAU*j/n)))));
  }));}
  function oval(piece,c,r,n,m){const rings=[];for(let i=0;i<m;i++){let a=-Math.PI/2+.03+(Math.PI-.06)*i/(m-1),x=c[0]+r[0]*Math.sin(a),s=Math.cos(a);
    rings.push(Array.from({length:n},(_,j)=>[x,c[1]+r[1]*s*Math.sin(TAU*j/n),c[2]+r[2]*s*Math.cos(TAU*j/n)]));}loft(piece,rings);}
  function prism(piece,outline,z0,z1,fin){const c=mul(outline.reduce(add,[0,0]),1/outline.length);
    const sections=fin?[[z0,.91],[z0+.018,1],[z1-.018,1],[z1,.91]]:[[z0,1],[z1,1]];
    loft(piece,sections.map(([z,s])=>outline.map(v=>{const [x,y]=mix(c,v,s);return [x,y,z];})));}
  function aile(piece,origin,d,c,sections,fin,angle){const up=unit(cross(d,c));
    const profil=fin?[[.50,0],[.39,.38],[-.04,.52],[-.49,.12],[-.52,-.10],[-.20,-.35],[.25,-.28]]:[[.5,0],[0,.5],[-.5,0],[0,-.5]];
    loft(piece,sections.map(([r,w,h,sweep,twist])=>profil.map(([q,t])=>{let a=angle+twist,cc=q*w,tt=t*h;
      return add(origin,add(mul(d,r),add(mul(c,sweep+cc*Math.cos(a)-tt*Math.sin(a)),mul(up,cc*Math.sin(a)+tt*Math.cos(a)))));
    })));
  }
  B.poste[NOM]={placement:{recul:[8,18],pas:35,souplesse:0,rayon:6.5,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1, r=rng(seed(o.graine));
      const pieces=[], p=(nom,mat,couleur,groupe=NOM)=>{const a={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe};pieces.push(a);return a;};
      const rouge=p('laque-rouge',16,[.42,.022,.016]), blanc=p('laque-ivoire',16,[.72,.62,.50]);
      // Pas de verre transmissif dans la palette : reflet sombre poli, bulle independante.
      const verre=p('bulle-vitree',1.25,[.055,.084,.103]), joint=p('joints',7.25,[.032,.036,.041]);
      const treillis=p('treillis',17,[.31,.026,.019]), acier=p('mecanique',1.125,[.26,.24,.22]);
      const moteur=p('moteur',7,[.043,.046,.048]), patins=p('patins',17,[.13,.14,.145]);
      const rotor=p('rotor-principal',7.125,[.060,.064,.069],NOM+'-rotor');
      const bouts=p('rotor-principal-bouts',17,[.69,.61,.49],NOM+'-rotor');
      const anticouple=p('rotor-anticouple',7.125,[.048,.052,.059],NOM+'-anticouple');
      const boutsQueue=p('rotor-anticouple-bouts',17,[.55,.055,.033],NOM+'-anticouple');
      const feu=p('feu-rouge',16,[.57,.026,.012]);
      const feuVert=p('feu-vert',16,[.027,.28,.10]);
      const n=loin?4:10, petit=loin?3:7, phase=Math.PI+.075+(r()-.5)*.065;
      const dz=(r()-.5)*.025, asym=.03+(r()-.5)*.02;
      // Le nez arrondi monte vers la bulle ; stations non equidistantes et
      // section transversale legerement ovoide, sans symetrie de profil avant/arriere.
      const stations=[[-.68,1.28,.19,.28,.31],[-.52,1.30,.58,.63,.54],[-.20,1.34,.83,.88,.68],[.25,1.36,.91,.98,.71],[.82,1.37,.88,1.02,.68],[1.35,1.33,.79,.96,.58],[1.83,1.31,.68,.85,.48],[2.22,1.29,.49,.65,.34],[2.47,1.27,.28,.40,.22],[2.57,1.26,.12,.19,.095],[2.60,1.26,.025,.035,.025]];
      const ss=loin?stations.filter((_,i)=>[0,2,4,6,8,10].includes(i)):stations;
      const point=(s,a,e=0)=>{const [x,y,z,haut,bas]=s;const si=Math.sin(a),co=Math.cos(a);return [x,y+si*((si>=0?haut:bas)+e),dz+co*(z+e)*(1+asym*si*co)];};
      const sector=(piece,a,b,count)=>loft(piece,ss.map(s=>Array.from({length:count+1},(_,i)=>point(s,a+(b-a)*i/count))));
      sector(verre,0,Math.PI,loin?6:24);sector(rouge,Math.PI+.32,TAU-.32,loin?6:18);
      sector(blanc,Math.PI,Math.PI+.32,loin?2:4);sector(blanc,TAU-.32,TAU,loin?2:4);
      // Ceinture de caisse ivoire et joint fin suivent le contour exact de la bulle.
      for(const a of [0,Math.PI]){
        const sign=a===0?1:-1;
        const strip=(piece,start,end,offset)=>loft(piece,ss.map(s=>[point(s,a+sign*start,offset),point(s,a+sign*end,offset),point(s,a+sign*end,-.005),point(s,a+sign*start,-.005)]));
        if(!loin)strip(joint,-.025,.035,.019);
      }
      // Arceaux de cabine et montants decales, cadre central plus fin.
      const arc=(k,rayon,tilt)=>tube(joint,Array.from({length:loin?7:17},(_,i)=>{const a=Math.PI*i/(loin?6:16);return point(mix(stations[k],stations[k-1],loin?0:tilt*Math.sin(a)),a,.014);}),rayon,petit);
      arc(2,.032,.18);arc(loin?4:5,.027,.75);
      if(!loin){const chemin=stations.slice(3,-1).map(s=>point(s,Math.PI/2,.016));tube(joint,chemin,.018,petit);
        tube(joint,[point(stations[8],.18,.026),point(stations[7],.34,.025),point(stations[6],.55,.025)],.011,5);
        for(const z of [-1,1]){const a=z>0?0:Math.PI;const q=point(stations[3],a,.028);tube(rouge,[add(q,[-.17,-.12,0]),add(q,[.09,-.12,0])],.021,petit);}}
      // Berceau moteur, capot de reservoir ivoire et transmission apparente.
      oval(rouge,[-.92,.94,dz],[.82,.33,.62],loin?6:18,loin?3:9);
      oval(blanc,[-.98,1.74,dz],[.71,.25,.54],loin?6:18,loin?3:9);
      oval(moteur,[-1.11,1.36,dz],[.64,.25,.41],loin?6:14,loin?3:7);
      tube(acier,[[-1.43,1.59,0],[-.50,1.59,0]],.12,n);
      if(!loin){for(const z of [-1,1])for(let i=0;i<3;i++){const x=-1.48+.23*i+(z>0?.025:0),y=1.34+.023*i;
          tube(moteur,[[x,y,z*.29],[x-.025,y+.035,z*.55]],.095,7);
          for(let j=0;j<2;j++){const v=.39+.095*j;tube(acier,[[x-.01,y+.015,z*v],[x-.013,y+.018,z*(v+.028)]],.112-.009*j,7);}}
        tube(acier,[[-1.0,1.41,-.43],[-1.28,1.59,-.60],[-1.69,1.62,-.60],[-1.83,1.70,-.57]],[.082,.081,.075,.075],n);
        tube(moteur,[[-1.1,1.46,.42],[-1.40,1.60,.53],[-1.57,1.60,.53]],.055,petit);
        for(let i=0;i<4;i++){const x=-1.32+i*.19;tube(joint,[[x,1.85,-.56],[x+.075,1.85,-.56]],.018,petit);}}
      // Poutre triangulaire ouverte, trois longerons et diagonales alternees.
      const ts=[0,.18,.39,.61,.82,1], section=t=>{let x=-1.47-4.45*t,y=1.30+.47*t, w=.49*(1-t)+.115*t,h=.45*(1-t)+.135*t;return [[x,y+h,dz],[x,y-h*.60,dz-w],[x,y-h*.60,dz+w]];};
      const sl=loin?[0,.34,.69,1]:ts;
      const barre=(a,b,rad)=>{const d=unit(sub(b,a));tube(treillis,[add(a,mul(d,.006)),add(b,mul(d,-.006))],rad,petit);};
      for(let j=0;j<3;j++)tube(treillis,sl.map(t=>section(t)[j]),sl.map(t=>.043-.021*t),petit);
      for(let i=0;i<sl.length;i++){const a=section(sl[i]);
        if(!loin||i===0||i===sl.length-1)for(let j=0;j<3;j++)barre(a[j],a[(j+1)%3],.026-.012*sl[i]);
        if(i+1<sl.length){const b=section(sl[i+1]);for(let j=0;j<3;j++){const k=(j+1)%3;const rev=(i+j)%2===0;barre(rev?a[j]:a[k],rev?b[k]:b[j],.023-.011*sl[i]);}}
      }
      tube(acier,[[-1.54,1.68,dz],[-5.98,1.91,dz]],.025,petit);
      if(!loin)tube(joint,[[-1.50,1.23,.24],[-3.19,1.36,.20],[-4.63,1.50,.13],[-5.94,1.74,.07]],.014,petit);
      // Empennage effile, demi-stabilisateur dissymetrique et boite anticouple.
      prism(blanc,[[-5.68,1.77],[-5.84,2.38],[-6.13,2.58],[-6.40,2.31],[-6.26,1.76]],-.055,.055,!loin);
      prism(rouge,[[-5.85,1.78],[-6.27,1.77],[-6.40,1.40],[-6.15,1.34]],-.065,.065,!loin);
      for(const s of [-1,1])aile(blanc,[-4.86,1.72,0],[0,0,s],[-1,0,0],[[.02,.56,.11,0,0],[s>0?.69:.64,.30,.065,.09,0]],!loin,0);
      oval(acier,[-5.96,1.87,.08],[.23,.14,.19],loin?5:12,loin?3:6);
      tube(acier,[[-5.96,1.87,.04],[-5.96,1.87,.29]],.064,petit);
      // Deux patins ronds, nez releves et traverse avant/arriere a jambes obliques.
      for(const s of [-1,1]){const z=s*(.87+(s>0?dz:0));const path=loin?[[-1.73,.11,z],[-1.40,.065,z],[-1.10,.065,z],[1.50,.065,z],[1.67,.065,z],[2.12,.34,z]]:[[-1.78,.14,z],[-1.70,.086,z],[-1.48,.065,z],[-1.20,.065,z],[1.46,.065,z],[1.69,.065,z],[1.88,.12,z],[2.08,.29,z],[2.13,.37,z]];
        if(!loin&&s>0)path.splice(path.length-2,0,[1.99,.19,z]);
        tube(patins,path,.065,loin?4:12);
        for(const x of [-1.12,1.00]){tube(patins,[[x,.12,z],[x+.08,.40,s*.74],[x+.13,.83,s*.41]],.055,petit);if(!loin)tube(acier,[[x-.08,.15,z],[x+.10,.15,z]],.075,petit);}
      }
      if(!loin){for(const x of [-1.04,1.10])tube(acier,[[x,.45,-.73],[x,.45,.73]],.048,n);tube(rouge,[[1.08,.40,.73],[1.08,.40,.90]],.026,5);tube(rouge,[[.88,.40,.90],[1.32,.40,.90]],.025,5);}
      // Moyeu et plateau fixes ; pales et manchons dans un groupe independant.
      tube(acier,[[-.65,1.91,0],[-.65,2.18,0],[-.65,2.62,0]],[.115,.115,.058],n);
      tube(moteur,[[-.65,2.13,0],[-.65,2.23,0]],.22,n);
      const centre=[-.65,2.68,0];tube(rotor,[[-.65,2.57,0],[-.65,2.77,0]],.145,n);
      for(let i=0;i<3;i++){const a=phase+i*TAU/3,d=[Math.cos(a),0,Math.sin(a)],c=[-Math.sin(a),0,Math.cos(a)];
        const span=4.18,angle=.065;
        const sections=loin?[[.16,.18,.075,0,0],[.70,.29,.045,.02,0],[3.86,.24,.032,-.10,-.04]]:[[.16,.18,.075,0,0],[.37,.19,.068,0,0],[.72,.30,.052,.02,0],[1.70,.29,.047,0,-.015],[2.95,.265,.039,-.05,-.03],[3.86,.24,.032,-.10,-.04]];
        aile(rotor,centre,d,c,sections,!loin,angle);aile(bouts,centre,d,c,[sections[sections.length-1],[span,.19,.025,-.15,-.05]],!loin,angle);
        if(!loin){tube(rotor,[add(centre,mul(d,.12)),add(centre,mul(d,.43))],.056,petit);tube(acier,[add(centre,add(mul(d,.13),[0,-.14,0])),add(centre,add(mul(d,.41),[0,-.035,0]))],.025,petit);}
      }
      const tc=[-5.96,1.87,.31];tube(anticouple,[[-5.96,1.87,.24],[-5.96,1.87,.38]],.093,petit);
      for(let i=0;i<2;i++){let a=1.37+i*Math.PI+(r()-.5)*.035,d=[Math.cos(a),Math.sin(a),0],c=[-Math.sin(a),Math.cos(a),0];const s=[[.08,.11,.04,0,0],[.44,.15,.027,.02,0]];
        aile(anticouple,tc,d,c,s,!loin,.12);aile(boutsQueue,tc,d,c,[s[1],[.61,.12,.02,.025,0]],!loin,.12);}
      oval(feu,[-.48,1.47,-.60],[.055,.036,.037],loin?4:8,3);
      oval(feuVert,[-.48,1.47,.60],[.055,.036,.037],loin?4:8,3);
      if(!loin)oval(feu,[-.85,2.09,.10],[.045,.04,.045],8,4);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
