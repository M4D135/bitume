(function(B){'use strict';B.poste=B.poste||{};
  // Commissaires de circuit : volumes métriques, x avant, y haut, z droite.
  const TAU=2*Math.PI, palette={
    orange:[29.125,[.74,.133,.022]], orange2:[29.125,[.59,.092,.017]],
    plis:[29.125,[.43,.070,.016]], bande:[29.125,[.48,.47,.39]],
    peau1:[18.125,[.51,.30,.19]], peau2:[18.125,[.32,.17,.10]], peau3:[18.125,[.61,.39,.27]],
    noir:[7.25,[.034,.030,.026]], cheveux:[7,[.075,.046,.026]],
    ivoire:[7,[.64,.59,.51]], metal:[1.125,[.34,.32,.27]],
    rouge:[17,[.56,.027,.014]], drapeau:[29.125,[.78,.53,.027]], levres:[18.125,[.29,.108,.073]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 121;let s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619);return s>>>0;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const placement={recul:[2.8,5.5],pas:18,souplesse:0,rayon:2.45,raccord:0};
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, r=rng(seed(o.graine));
    const hiver=o.saison==='hiver', ete=o.saison==='ete', pieces=[], par=Object.create(null);
    function piece(k){if(!par[k]){const [mat,couleur]=palette[k];par[k]={nom:'poste-commissaires-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'commissaires'};pieces.push(par[k]);}return par[k];}
    let T=p=>p;
    // Normales par sommet pondérées par angle, avec arêtes de fermeture franches.
    function mesh(k,p,f,dures=false){p=p.map(T);const n=p.map(()=>[0,0,0]), faces=[];
      for(const q of f){const a=p[q[0]],b=p[q[1]],c=p[q[2]], w=unit(cross(sub(b,a),sub(c,a)));faces.push(w);
        for(let j=0;j<3;j++){const i=q[j],u=sub(p[q[(j+1)%3]],p[i]),v=sub(p[q[(j+2)%3]],p[i]);n[i]=add(n[i],mul(w,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
      const ns=n.map(unit),tri=piece(k).tri;
      f.forEach((q,i)=>{const w=faces[i];tri.push([...q.map(j=>p[j]),...q.map(j=>dures||dot(ns[j],w)<=1e-5?w:ns[j])]);});
    }
    // Anneaux elliptiques sur un axe articulé. Rayons avant/arrière et latéraux.
    function loft(k,rs,n,ref=[1,0,0],tissu=false){const p=[],f=[], m=rs.length;
      for(let j=0;j<m;j++){const [c,rx,rz]=rs[j],w=unit(sub(rs[Math.min(j+1,m-1)][0],rs[Math.max(0,j-1)][0]));
        let u=sub(ref,mul(w,dot(ref,w)));if(Math.hypot(...u)<.15)u=sub([0,0,1],mul(w,w[2]));u=unit(u);const v=cross(w,u);
        for(let i=0;i<n;i++){const a=i*TAU/n;const dr=tissu?1+.023*Math.sin(3*a+j*1.65)+.016*Math.cos(5*a-j*2.2):1;p.push(add(c,add(mul(u,dr*rx*Math.cos(a)),mul(v,dr*rz*Math.sin(a)))));}}
      for(let j=0;j<m-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
      for(let i=1;i<n-1;i++)f.push([0,i+1,i],[(m-1)*n,(m-1)*n+i,(m-1)*n+i+1]);mesh(k,p,f);}
    const ring=(x,y,z,rx,rz)=>[[x,y,z],rx,rz];
    const n=(a,b=5)=>loin?b:a;
    function ovale(k,c,rx,ry,rz,detail=10){const rr=loin?[[-.88,.47],[0,1],[.88,.47]]:[[-.98,.20],[-.76,.65],[-.38,.925],[0,1],[.38,.925],[.76,.65],[.98,.20]];
      loft(k,rr.map(([h,s])=>ring(c[0],c[1]+h*ry,c[2],rx*s,rz*s)),n(detail,5));}
    function tube(k,a,b,ra,rb,nb=n(9,4)){loft(k,[[a,ra,ra],[b,rb,rb]],nb);}
    function plaque(k,c,h){const [x,y,z]=c,[a,b,d]=h;const p=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(v=>[x+v[0]*a,y+v[1]*b,z+v[2]*d]);mesh(k,p,[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[3,7,6],[3,6,2],[0,4,7],[0,7,3],[1,2,6],[1,6,5]],true);}
    function membre(k,a,b,c,rad,bas,bras=false){const mid=mix(a,b,.48), q=mix(b,c,.48);
      const debut=bras?[a[0]-.008,a[1]+.035,a[2]*.63]:[a[0],a[1]+.06,a[2]*.92];
      loft(k,loin?[[debut,rad*.72,rad*.72],[a,rad*.98,rad*.95],[b,rad*.85,rad*.80],[c,bas,bas]]:[[debut,rad*.76,rad*.76],[a,rad*.97,rad*.99],[mid,rad*.96,rad*.94],[mix(a,b,.87),rad*.82,rad*.88],[b,rad*.87,rad*.83],[q,rad*.71,rad*.75],[mix(b,c,.84),bas*1.08,bas*1.09],[c,bas,bas*.97]],n(10,5),bras?[0,0,1]:[1,0,0],!loin);}
    function visage(k,angle,forme,identite){const avant=T, h=1.585, ca=Math.cos(angle),sa=Math.sin(angle);T=p=>avant([.016+ca*p[0]-sa*p[2],p[1]+h,sa*p[0]+ca*p[2]]);
      const profil=loin?[[-.027,.049,.043],[.030,.076,.067],[.135,.071,.061],[.185,.033,.036]]:[[-.031,.030,.037],[-.013,.061,.047],[.018,.076,.062],[.053,.081,.070],[.091,.081,.070],[.128,.074,.066],[.160,.064,.057],[.185,.043,.039],[.196,.012,.014]];
      loft(k,profil.map(([y,x,z],i)=>ring(i<2?.013:-.004,y,0,x,z*forme)),n(16,6));
      if(!loin){for(const s of [-1,1]){
        ovale(k,[-.008,.068,s*.071*forme],.022,.032,.014,9);
        ovale('levres',[-.003,.067,s*.081*forme],.009,.016,.004,7);
        ovale('ivoire',[.069,.095,s*.032*forme],.0065,.0048,.012,8);
        ovale('noir',[.075,.095,s*.031*forme],.0038,.0045,.0055,7);
        tube('cheveux',[.070,.111,s*.017],[.063,.112,s*.046],.0034,.0025,6);
      }
      loft(k,[ring(.078,.050,0,.009,.014),ring(.091,.059,0,.019,.016),ring(.077,.082,0,.012,.009),ring(.072,.105,0,.005,.007)],9);
      ovale('levres',[.071,.024,0],.0045,.0035,.020,8);
      ovale(k,[.059,.005,0],.015,.010,.025,9);
      }
      const ch=loin?[ring(-.010,.143,0,.076,.069),ring(-.010,.181,0,.057,.052),ring(-.010,.205,0,.017,.018)]:[ring(-.025,.137,0,.076,.071),ring(-.014,.158,0,.074,.068),ring(-.010,.180,0,.062,.060),ring(-.010,.197,0,.044,.045),ring(-.012,.207,0,.012,.014)];
      if(identite===1)for(const rr of ch){rr[0][1]=.148+(rr[0][1]-.137)*.80;rr[1]*=1.01;}
      if(identite===2)for(const rr of ch){rr[0][2]+=.006*Math.max(0,(rr[0][1]-.137)/.07);}
      loft('cheveux',ch,n(16,6));
      if(!loin)ovale('cheveux',[-.056,.107,0],.030,.064,.061,10);
      T=avant;
    }
    function main(k,c,vers,ouverte){const a=add(c,mul(vers,.018)),b=add(c,mul(vers,.065));
      loft(k,[[a,.029,.035],[b,.022,.031]],n(9,4));
      if(!loin){const w=unit(vers),u=unit(cross(w,Math.abs(w[0])>.85?[0,1,0]:[1,0,0]));
        for(let j=0;j<4;j++){const p=add(b,mul(u,(j-1.5)*.014));const q=add(p,add(mul(w,.028-.004*Math.abs(j-1.5)),ouverte?[0,0,0]:[.016,-.010,0]));tube(k,p,q,.008,.006,6);}
        tube(k,add(c,mul(u,.028)),add(a,add(mul(u,.04),mul(w,.033))),.012,.009,7);
      }
    }
    const poses=[
      {x:.02,z:-1.04,a:-.13,s:1,k:'peau1',o:'orange',j:[[[.04,.89,-.105],[.095,.49,-.13],[.01,.17,-.18]],[[0,.89,.105],[-.075,.47,.16],[-.12,.17,.22]]],b:[[[.005,1.43,-.201],[.035,1.19,-.36],[.21,1.43,-.47]],[[.005,1.43,.201],[.055,1.19,.25],[.11,.96,.20]]]},
      {x:-.18,z:.12,a:.23,s:.96,k:'peau2',o:'orange2',j:[[[.015,.89,-.105],[.11,.47,-.15],[.07,.17,-.17]],[[0,.89,.105],[-.04,.46,.12],[-.16,.17,.15]]],b:[[[0,1.43,-.201],[.13,1.18,-.25],[.33,1.11,-.10]],[[0,1.43,.201],[.065,1.12,.26],[.22,.84,.27]]]},
      {x:.12,z:1.20,a:-.29,s:1.035,k:'peau3',o:'orange',j:[[[0,.89,-.105],[.13,.49,-.15],[.15,.17,-.20]],[[.01,.89,.105],[-.045,.47,.16],[-.07,.17,.20]]],b:[[[0,1.43,-.201],[-.10,1.20,-.34],[.055,1.045,-.20]],[[0,1.43,.201],[.09,1.17,.31],[.37,1.33,.27]]]}
    ];
    poses.forEach((p,i)=>{const taille=p.s*(.985+.03*r()), ca=Math.cos(p.a+.05*(r()-.5)),sa=Math.sqrt(1-ca*ca)*(p.a<0?-1:1);
      T=v=>[p.x+taille*(ca*v[0]-sa*v[2]),taille*v[1],p.z+taille*(sa*v[0]+ca*v[2])];
      const k=p.o, gros=i===1?1.09:i===2?.94:1, ep=(hiver?1.055:ete?.975:1)*gros;
      const tr=[ring(-.012,.84,0,.083*ep,.125*ep),ring(-.013,.91,0,.125*ep,.175*ep),ring(-.022,1.02,0,.123*ep,.153*ep),ring(-.016,1.13,0,.139*ep,.175*ep),ring(-.02,1.31,0,.147*ep,.198*ep),ring(-.019,1.43,0,.121*ep,.222*ep),ring(-.012,1.49,0,.083,.148),ring(0,1.52,0,.061,.078)];
      loft(k,loin?tr.filter((_,j)=>[0,2,5,7].includes(j)):tr,n(16,6),[1,0,0],!loin);
      for(const [a,b,c] of p.j){membre(k,a,b,c,.101*ep,.062);const x=c[0],z=c[2];
        loft('noir',loin?[ring(x+.065,0,z,.145,.066),ring(x+.065,.085,z,.145,.066),ring(x,.215,z,.079,.077)]:[ring(x+.065,0,z,.144,.069),ring(x+.065,.027,z,.152,.073),ring(x+.066,.056,z,.146,.069),ring(x+.055,.087,z,.119,.065),ring(x+.008,.12,z,.081,.060),ring(x,.215,z,.079,.077)],n(12,5));
        {const q=mix(b,c,.52);loft('bande',[[q,(loin?.096:.085)*ep,(loin?.092:.082)*ep],[mix(b,c,.63),(loin?.092:.082)*ep,(loin?.089:.079)*ep]],n(10,5));}
      }
      for(const [j,[a,b,c]] of p.b.entries()){membre(k,a,b,c,.074*ep,.039,true);const w=unit(sub(c,b));
        {const q=mix(b,c,.70);loft('bande',[[q,loin?.064:.056,loin?.063:.055],[mix(b,c,.84),loin?.060:.052,loin?.059:.052]],n(10,5),[0,0,1]);}
        main(p.k,c,w,i===2&&j===1);}
      tube(p.k,[0,1.49,0],[.012,1.59,0],.052,.044,n(11,5));visage(p.k,[.12,-.20,.32][i],i===1?1.04:i===2?.90:.98,i);
      if(!loin){
        // Fermeture, deux poches à rabat, col et plis de taille ; aucune inscription.
        for(const z of [-.092,.092]){plaque(k,[.121*ep,1.285,z],[.010,.062,.055]);plaque('plis',[.135*ep,1.33,z],[.006,.012,.058]);tube('plis',[.075,1.502,z*.63],[.119,1.43,z*.35],.009,.006,7);}
        for(let j=0;j<4;j++){const a=tr[j+2][0],b=tr[j+3][0];tube('plis',[a[0]+tr[j+2][1]+.007,a[1],0],[b[0]+tr[j+3][1]+.007,b[1],0],.004,.004,6);}
        for(const z of [-.10,.10])tube('plis',[.10,1.01,z],[.12,.995,z*.38],.008,.005,6);
      }
      if(i===0){const a=[.20,1.08,-.43],b=[.235,2.18,-.54];tube('metal',a,b,.012,.012,n(10,5));
        const cols=loin?2:10,rows=loin?2:6,vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
        const points=[],f=[],phase=r()*TAU;
        for(let side=0;side<2;side++)for(let j=0;j<=rows;j++)for(let l=0;l<=cols;l++){const u=l/cols,v=j/rows,y=2.14-.46*v-.085*u*u+.035*u*Math.sin(u*7+v*1.4+phase),z=-.536-.62*u+.047*v+.030*u*v*Math.sin(u*5+phase);
          points.push([.233-.015*v+u*(.13*Math.sin(u*7+v*2+phase)+.065*vent)+side*.004,y,z]);}
        const M=(cols+1)*(rows+1),id=(j,l)=>j*(cols+1)+l;
        for(let j=0;j<rows;j++)for(let l=0;l<cols;l++){const a=id(j,l),b=id(j+1,l),c=id(j+1,l+1),d=id(j,l+1);f.push([a,c,b],[a,d,c],[a+M,b+M,c+M],[a+M,c+M,d+M]);}
        const bord=[];for(let l=0;l<cols;l++)bord.push(id(0,l));for(let j=0;j<rows;j++)bord.push(id(j,cols));for(let l=cols;l>0;l--)bord.push(id(rows,l));for(let j=rows;j>0;j--)bord.push(id(j,0));
        bord.forEach((a,j)=>{const b=bord[(j+1)%bord.length];f.push([a,b+M,b],[a,a+M,b+M]);});mesh('drapeau',points,f);
      }
      if(i===1){const x=.25,z=.275;
        loft('rouge',loin?[ring(x,.19,z,.067,.067),ring(x,.30,z,.083,.083),ring(x,.66,z,.083,.083),ring(x,.72,z,.045,.045)]:[ring(x,.19,z,.055,.055),ring(x,.205,z,.073,.073),ring(x,.25,z,.086,.086),ring(x,.60,z,.086,.086),ring(x,.665,z,.077,.077),ring(x,.705,z,.048,.048),ring(x,.72,z,.023,.023)],n(14,6));
        tube('metal',[x,.72,z],[x,.775,z],.024,.023,n(9,4));plaque('noir',[x+.015,.79,z],[.064,.013,.023]);
        if(!loin){plaque('noir',[x+.012,.765,z],[.052,.008,.015]);ovale('ivoire',[x+.025,.752,z-.022],.015,.015,.006,8);
          const h=[[x-.025,.753,z+.014],[x-.10,.70,z+.07],[x-.11,.47,z+.094],[x-.056,.38,z+.086],[x+.009,.43,z+.075],[x+.020,.53,z+.082]];loft('noir',h.map(c=>[c,.009,.009]),7);tube('noir',h[5],add(h[5],[.025,.07,.004]),.015,.010,8);}
      }
    });return pieces;
  }
  B.poste['commissaires']={placement,creer};
})(globalThis.BITUME=globalThis.BITUME||{});
