(function(B){'use strict';B.poste=B.poste||{};
  // Famille au bord du circuit, tournée vers le bord de route (+z).
  // Mesures en mètres, volumes fermés, couleurs RGB linéaires.
  const T=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const palette={ocre:[29.125,[.32,.16,.047]],sapin:[29.125,[.046,.10,.079]],brique:[29.125,[.29,.061,.038]],bleu:[29.125,[.056,.13,.22]],jean:[29.125,[.044,.064,.089]],pantalon:[29.125,[.081,.067,.051]],cuir:[28,[.034,.025,.02]],peau:[18.125,[.58,.35,.24]],cheveux:[7,[.09,.042,.024]],ecru:[29.125,[.55,.47,.33]],chien:[29.125,[.39,.24,.125]],museau:[7,[.028,.021,.018]],couverture:[29.125,[.23,.093,.064]],thermos:[1.125,[.36,.40,.42]]};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 124;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  B.poste.famille={placement:{recul:[2.5,6],pas:9,souplesse:0,rayon:2.5,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},far=o.niveau===1,r=rng(seed(o.graine)), pieces=[], map=Object.create(null);
    function p(k){if(!map[k]){const [mat,couleur]=palette[k];map[k]={nom:'poste-famille-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'famille'};pieces.push(map[k]);}return map[k];}
    // Les anneaux sont ordonnés sur un axe local. Lissage angulaire, sans fusion
    // des normales entre les volumes qui constituent un vêtement ou un membre.
    function mesh(k,pts,faces){const ns=pts.map(()=>[0,0,0]);for(const f of faces){const n=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));for(let j=0;j<3;j++){const i=f[j],u=sub(pts[f[(j+1)%3]],pts[i]),v=sub(pts[f[(j+2)%3]],pts[i]);ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}const norm=ns.map(unit),tri=p(k).tri;for(const f of faces){const n=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));tri.push([...f.map(i=>pts[i]),...f.map(i=>dot(norm[i],n)>1e-6?norm[i]:n)]);}}
    // Profil [fraction axiale, demi-largeur, demi-profondeur, décalage latéral,
    // décalage profondeur]. Les pôles ferment les extrémités sans dégénérescence.
    function profil(k,a,b,rows,n,ref=[1,0,0],phase=0){const w=unit(sub(b,a));let u=sub(ref,mul(w,dot(ref,w)));if(Math.hypot(...u)<.01)u=cross(w,[0,0,1]);u=unit(u);const v=cross(w,u),pts=[a],f=[];for(const [t,rx,rz,dx=0,dz=0] of rows){const c=add(mix(a,b,t),add(mul(u,dx),mul(v,dz)));for(let j=0;j<n;j++){const q=j*T/n+phase;pts.push(add(c,add(mul(u,rx*Math.cos(q)),mul(v,rz*Math.sin(q)))));}}const top=pts.length;pts.push(b);for(let j=0;j<n;j++){const l=(j+1)%n;f.push([0,1+l,1+j]);for(let i=0;i<rows.length-1;i++){const a=1+i*n+j,b=1+i*n+l;f.push([a,b,b+n],[a,b+n,a+n]);}const e=1+(rows.length-1)*n;f.push([top,e+j,e+l]);}mesh(k,pts,f);}
    function ell(k,c,sz,n=far?5:12,lat=far?1:5){const a=add(c,[0,-sz[1],0]),b=add(c,[0,sz[1],0]);const rows=[];for(let i=1;i<=lat;i++){const q=Math.PI*i/(lat+1);rows.push([(1-Math.cos(q))/2,sz[0]*Math.sin(q),sz[2]*Math.sin(q)]);}profil(k,a,b,rows,n);}
    function membre(k,a,b,r1,r2,apl=1){const w=unit(sub(b,a));a=sub(a,mul(w,r1*.58));b=add(b,mul(w,r2*.58));profil(k,a,b,far?[[.17,r1,r1*apl],[.83,r2,r2*apl]]:[[.10,r1*.83,r1*.83*apl],[.27,r1,r1*apl],[.66,r2*1.08,r2*1.08*apl],[.88,r2*.87,r2*.87*apl]],far?4:9);}
    // Tube anatomique courbe : le genou/coude partage un anneau avec les
    // deux segments. Les extrémités s'enfoncent dans les volumes adjacents.
    function courbe(k,a,b,c,r1,r2,r3,apl=1){const w1=unit(sub(b,a)),w2=unit(sub(c,b)),w=unit(add(w1,w2));const pts=[sub(a,mul(w1,r1*.48))],f=[],n=far?5:10;
      const rows=far?[[a,w1,r1],[b,w,r2],[c,w2,r3]]:[[a,w1,r1*.85],[mix(a,b,.24),w1,r1],[mix(a,b,.65),w1,(r1+r2)*.52],[b,w,r2],[mix(b,c,.34),w2,(r2+r3)*.53],[mix(b,c,.73),w2,r3*1.12],[c,w2,r3]];
      let ref=cross(w1,w2);if(Math.hypot(...ref)<.02)ref=cross(w1,Math.abs(w1[0])<.9?[1,0,0]:[0,0,1]);ref=unit(ref);
      for(const [p,w,r] of rows){const u=unit(sub(ref,mul(w,dot(ref,w)))),v=cross(w,u);for(let j=0;j<n;j++){const q=j*T/n;pts.push(add(p,add(mul(u,r*Math.cos(q)),mul(v,r*apl*Math.sin(q)))));}}
      const top=pts.length;pts.push(add(c,mul(w2,r3*.48)));for(let j=0;j<n;j++){const l=(j+1)%n;f.push([0,1+l,1+j]);for(let i=0;i<rows.length-1;i++){const a=1+i*n+j,b=1+i*n+l;f.push([a,b,b+n],[a,b+n,a+n]);}const e=1+(rows.length-1)*n;f.push([top,e+j,e+l]);}mesh(k,pts,f);
    }
    // Parallélépipède textile fin. Chaque face a un pli franc et son propre lissage.
    function dalle(k,x0,x1,z0,z1,y0,y1){const vs=[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]];const q=[[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]];for(const [a,b,c,d]of q){const n=unit(cross(sub(vs[b],vs[a]),sub(vs[c],vs[a])));p(k).tri.push([vs[a],vs[b],vs[c],n,n,n],[vs[a],vs[c],vs[d],n,n,n]);}}
    // Chaque silhouette a ses repères anatomiques, indépendants du LOD.
    // Vêtements d'automne: parka, caban, blouson matelassé, anorak.
    function humain(cx,cz,s,angle,coat,legs,pose){const ca=Math.cos(angle),sa=Math.sin(angle);const tr=([x,y,z])=>[cx+s*(ca*x+sa*z),s*y+(pose===3?.027:0),cz+s*(-sa*x+ca*z)];const ref=[ca,0,-sa];const sit=pose===3, broad=pose===0?1.13:pose===1?.96:1.04;
      function e(k,c,sz,n=far?5:12,l=far?1:5){const a=tr([c[0],c[1]-sz[1],c[2]]),b=tr([c[0],c[1]+sz[1],c[2]]),rows=[];for(let i=1;i<=l;i++){const q=Math.PI*i/(l+1);rows.push([(1-Math.cos(q))/2,s*sz[0]*Math.sin(q),s*sz[2]*Math.sin(q)]);}profil(k,a,b,rows,n,ref);}
      function pr(k,a,b,rows,n){profil(k,tr(a),tr(b),rows.map(([t,x,z,dx=0,dz=0])=>[t,x*s,z*s,dx*s,dz*s]),n,ref);}
      function limb(k,a,b,r1,r2,apl=1){membre(k,tr(a),tr(b),r1*s,r2*s,apl);}
      function bend(k,a,b,c,r1,r2,r3,apl=1){courbe(k,tr(a),tr(b),tr(c),r1*s,r2*s,r3*s,apl);}
      const dy=sit?-.65:0,shoulder=[0,1.42+dy,.012], neck=[0,1.48+dy,.014],head=[.013,1.625+dy,.028];
      // Long torse avec ourlet, taille, poitrine et épaule arrondie.
      pr(coat,[0,(pose===1?.83:.76)+dy,0],[0,1.49+dy,.012],(far?[[.10,.202,.125],[.80,.224,.128]]:[[.035,.175,.112],[.10,.215,.132],[.27,.20,.129],[.47,.183,.118],[.64,.204,.137],[.78,.232,.141],[.88,.216,.118],[.96,.135,.085]]).map(([t,x,z])=>[t,x*broad,z]),far?7:16);
      if(sit)e(legs,[0,.14,.015],[.175,.14,.14],far?5:12,far?1:4);
      for(const q of [-1,1]){const h=[q*.105,.88+dy,.005],k=sit?[q*.145,.25,.26]:[q*.114,.47,q===1?.045:-.025],a=sit?[q*.17,.095,.47]:[q*.13,.09,q===1?.055:-.045];bend(legs,h,k,a,.103,.073,.052,.93);e('cuir',[a[0],.067,a[2]+.057],[.068,.067,.136],far?5:12,far?1:5);if(!far)e('cuir',[a[0],.023,a[2]+.057],[.07,.023,.139],10,2);}
      // Poses : thermos tenu à deux mains, poche et geste vers l'enfant,
      // enfant qui montre la piste, enfant assis avec les mains sur les genoux.
      const gestes=[[[.28,1.15,.095],[.09,1.22,.25],[-.27,1.13,.09],[-.065,1.17,.25]],[[.26,1.12,-.025],[.18,.88,.12],[-.29,1.13,.03],[-.38,1.05,.14]],[[.30,1.44,.095],[.39,1.69,.13],[-.25,1.10,.04],[-.18,.88,.07]],[[.26,.52,.10],[.15,.35,.27],[-.25,.52,.10],[-.14,.33,.25]]][pose];
      for(let j=0;j<2;j++){const q=j?-1:1,sh=[q*.199*broad,shoulder[1]-.02,shoulder[2]],el=gestes[j*2],wr=gestes[j*2+1];bend(coat,sh,el,wr,.088,.071,.048);const h=add(wr,mul(unit(sub(wr,el)),.036));e('peau',h,[.045,.066,.037],far?5:10,far?1:4);if(!far){e('peau',add(h,[-q*.032,-.005,.012]),[.019,.032,.020],8,3);if(pose===2&&j===0)limb('peau',add(h,[.012,.035,.012]),add(h,[.026,.082,.026]),.011,.008);}}
      // Visage non sphérique : mâchoire, joues, front, nez, oreilles, yeux.
      limb('peau',[neck[0],neck[1]-.045,neck[2]],[head[0],head[1]-.055,head[2]],.063,.052);
      const hf=pose>=2?1.12:pose===1?.96:1,hd=(x,y,z)=>[head[0]+x*hf,head[1]+y*hf,head[2]+z*hf];
      pr('peau',hd(0,-.116,.016),hd(0,.127,-.008),(far?[[.35,.083,.086],[.72,.091,.087]]:[[.06,.041,.045],[.20,.067,.069],[.36,.082,.083],[.50,.09,.089],[.66,.092,.091],[.80,.083,.081],[.93,.057,.058]]).map(([t,x,z])=>[t,x*hf,z*hf]),far?7:16);
      // Bonnet ajusté sur la calotte : bord au-dessus des sourcils.
      pr(pose===0?'cheveux':pose===1?'ecru':coat,hd(0,.027,-.008),hd(0,.151,-.015),(far?[[.28,.101,.102]]:[[.05,.095,.102],[.22,.101,.105],[.50,.094,.099],[.75,.075,.079],[.93,.044,.045]]).map(([t,x,z])=>[t,x*hf,z*hf]),far?7:16);
      if(far){e('peau',hd(0,-.016,.091),[.021,.028,.025],5,1);}else{for(const q of [-1,1]){e('peau',hd(q*.087,-.006,-.002),[.019,.034,.022],10,4);e('museau',hd(q*.035,.015,.082),[.014,.005,.006],8,3);e('cheveux',hd(q*.035,.03,.080),[.024,.004,.006],8,2);}e('peau',hd(0,-.016,.091),[.022,.029,.026],10,4);e('cheveux',hd(0,-.055,.078),[.022,.003,.006],8,2);if(pose===1){e('cheveux',hd(0,-.012,-.079),[.081,.072,.036],10,4);}}
      if(!far){ // Surpiqûres, fermeture, col et plis de tension, sans texte.
        const y=.86+dy;limb('cuir',[0,y,.131],[0,1.34+dy,.142],.004,.004);e('thermos',[0,1.22+dy,.151],[.008,.014,.006],8,3);
        for(const q of [-1,1]){limb('cuir',[q*.09,1.01+dy,.125],[q*.16,.96+dy,.11],.004,.004);for(let i=0;i<3;i++){const yy=.91+dy+i*.105;e(coat,[q*.154,yy,.081],[.034,.009,.028],8,2);}}
        pr('ecru',[0,1.40+dy,.009],[0,1.51+dy,.013],[[.16,.093,.083],[.50,.101,.088],[.85,.092,.079]],12);
        if(pose===1||pose===3){limb('ecru',[.067,1.46+dy,.09],[.091,1.24+dy,.145],.038,.033,.44);}
      }
      if(pose===0){ // Thermos cylindrique métallique, bouchon en matière sombre.
        pr('thermos',[.014,1.10,.249],[.014,1.35,.249],far?[[.06,.048,.048],[.9,.048,.048]]:[[.025,.036,.036],[.06,.048,.048],[.83,.048,.048],[.92,.041,.041],[.98,.034,.034]],far?6:14);
        pr('cuir',[.014,1.32,.249],[.014,1.375,.249],[[.2,.051,.051],[.8,.051,.051]],far?5:14);
      }
    }
    const j=()=>.045*(r()-.5);
    humain(-.87+j(),-.10+j(),1.04,.10+j(),'ocre','jean',0);
    humain(.02+j(),-.20+j(),.96,-.12+j(),'sapin','pantalon',1);
    humain(.72+j(),.32+j(),.72,-.16+j(),'brique','jean',2);
    humain(-.16+j(),.84+j(),.62,.24+j(),'bleu','pantalon',3);
    // Couverture au sol, drapée, avec motifs tissés géométriques sans inscription.
    dalle('couverture',-.66,.49,.45,1.56,0,.022);
    if(far){for(let i=0;i<2;i++){const x=-.38+i*.48;dalle('ecru',x,x+.034,.47,1.54,.022,.024);}for(let i=0;i<2;i++){const z=.72+i*.48;dalle('brique',-.64,.47,z,z+.034,.024,.026);}}else{for(let i=0;i<5;i++){const x=-.60+i*.24;dalle('ecru',x,x+.027,.47,1.54,.022,.024);}for(let i=0;i<5;i++){const z=.52+i*.23;dalle('brique',-.64,.47,z,z+.034,.024,.026);}for(let i=0;i<23;i++){const x=-.64+i*.049;dalle('ecru',x,x+.019,1.56,1.60,0,.012);}}
    // Chien type croisé, debout, tête tournée vers la piste. Pattes écartées,
    // cage thoracique profonde, ventre remonté, museau et oreilles tombantes.
    const c=[1.10+j(),0,-.50+j()],d=(x,y,z)=>add(c,[x,y,z]);
    profil('chien',d(0,.39,-.40),d(0,.45,.36),far?[[.22,.145,.16],[.73,.17,.19]]:[[.07,.10,.11],[.17,.15,.15],[.34,.14,.15],[.55,.18,.21],[.72,.18,.22],[.88,.13,.14],[.97,.07,.07]],far?6:14);
    membre('chien',d(0,.43,.23),d(0,.64,.40),.15,.11);
    ell('chien',d(0,.65,.42),[.118,.126,.135],far?6:12,far?2:5);
    ell('chien',d(0,.59,.56),[.076,.067,.115],far?5:10,far?1:4);
    ell('museau',d(0,.60,.65),[.053,.035,.038],far?5:10,far?1:3);
    for(const q of [-1,1]){membre('cheveux',d(q*.086,.68,.39),d(q*.132,.52,.39),.054,.031,.58);for(const back of [false,true]){const z=back?-.27:.23,x=q*.115;const a=d(x,.39,z),b=d(x+q*.015,.18,z+(back?-.065:.01)),f=d(x+q*.02,.055,z+(back?-.01:.025));courbe('chien',a,b,f,back?.079:.057,.037,.026);ell('chien',add(f,[0,0,.025]),[.043,.055,.064],far?5:9,far?1:3);}if(!far)ell('museau',d(q*.083,.673,.503),[.014,.015,.011],8,3);}
    const t0=d(0,.46,-.35),t1=d(-.08,.60,-.53),t2=d(-.17,.72,-.66);courbe('chien',t0,t1,t2,.053,.036,.009);if(!far)profil('brique',d(0,.515,.295),d(0,.558,.328),[[.10,.145,.143],[.90,.139,.137]],14);
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
