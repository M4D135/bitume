(function(B){'use strict';B.poste=B.poste||{};
  // Fourgon de secours de circuit fictif, 1974. X avant, Y haut, Z droite.
  const TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
  const palette={ivoire:[16,[.77,.755,.68]],rouge:[16,[.53,.022,.018]],chrome:[1.25,[.61,.62,.62]],pneu:[7.25,[.025,.024,.021]],jante:[17,[.29,.30,.29]],vitre:[17,[.041,.079,.102]],joint:[7.375,[.018,.021,.022]],phare:[17,[.84,.82,.69]],ambre:[17,[.73,.23,.023]],bleu:[16,[.023,.15,.65]],feu:[17,[.66,.018,.012]],chassis:[7,[.047,.048,.045]],poussiere:[18.125,[.36,.29,.21]]};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 125;}
  B.poste.ambulance={placement:{recul:[4,13],pas:35,souplesse:0,rayon:2.9,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
    let s=seed(o.graine);const r=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
    const pieces=[],dict={};
    function piece(k){if(!dict[k]){const [mat,couleur]=palette[k];dict[k]={nom:'poste-ambulance-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'ambulance'};pieces.push(dict[k]);}return dict[k];}
    // Les volumes sont orientés par leur volume signé. Lissage limité aux
    // facettes compatibles : aucune normale ne traverse sa propre face.
    function mesh(k,p,f,smooth=true){
      const origin=p[0];let volume=0;
      for(const [a,b,c] of f)volume+=dot(sub(p[a],origin),cross(sub(p[b],origin),sub(p[c],origin)));
      if(volume<0)f=f.map(([a,b,c])=>[a,c,b]);
      const normals=f.map(([a,b,c])=>unit(cross(sub(p[b],p[a]),sub(p[c],p[a]))));
      const adj=p.map(()=>[]);f.forEach((face,i)=>face.forEach(j=>adj[j].push(i)));
      const out=piece(k).tri;
      f.forEach((face,i)=>{const n=normals[i];const ns=face.map(j=>{if(!smooth)return n.slice();const a=[0,0,0];for(const m of adj[j])if(dot(n,normals[m])>.45){for(let q=0;q<3;q++)a[q]+=normals[m][q];}const u=unit(a);return dot(n,u)>.05?u:n.slice();});out.push([...face.map(j=>p[j]),...ns]);});
    }
    function loft(k,rings,ferme=false,smooth=true){
      const n=rings[0].length,p=rings.flat(),f=[],m=rings.length;
      for(let i=0;i<(ferme?m:m-1);i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n,c=((i+1)%m)*n+(j+1)%n,d=((i+1)%m)*n+j;f.push([a,b,c],[a,c,d]);}
      if(!ferme){for(let j=1;j<n-1;j++){f.push([0,j+1,j],[(m-1)*n,(m-1)*n+j,(m-1)*n+j+1]);}}
      mesh(k,p,f,smooth);
    }
    function prism(k,p,d,smooth=false){loft(k,[p,p.map(a=>a.map((v,i)=>v+d[i]))],false,smooth);}
    function box(k,x,y,z,dx,dy,dz){prism(k,[[x-dx/2,y-dy/2,z-dz/2],[x-dx/2,y+dy/2,z-dz/2],[x-dx/2,y+dy/2,z+dz/2],[x-dx/2,y-dy/2,z+dz/2]],[dx,0,0]);}
    function revol(k,c,axe,prof,n,ferme=false){const rings=prof.map(([h,r])=>Array.from({length:n},(_,i)=>{const a=i*TAU/n,p=c.slice();p[axe]+=h;p[(axe+1)%3]+=r*Math.cos(a);p[(axe+2)%3]+=r*Math.sin(a);return p;}));loft(k,rings,ferme);}
    function cyl(k,c,axe,h,rad,n){revol(k,c,axe,[[-h/2,rad],[h/2,rad]],n);}
    // Bas de caisse embouti, avec quatre passages de roues découpés dans
    // le profil inférieur. Le fond se resserre entre les pneus.
    const axes=[-1.55,1.53],xs=loin?[-2.46,-.65,.58,2.46]:[-2.46,-2.36,-.65,.58,2.33,2.46];
    for(const x of axes)for(const d of (loin?[-.46,-.28,0,.28,.46]:[-.48,-.41,-.29,-.15,0,.15,.29,.41,.48]))xs.push(x+d);
    xs.sort((a,b)=>a-b);
    function section(x){const d=Math.min(...axes.map(a=>Math.abs(x-a))),arch=d<.445?.41+Math.sqrt(.445*.445-d*d):.46;
      const w=.938-.065*Math.max(0,(Math.abs(x)-2.15)/.31),top=1.27-.13*Math.max(0,(x-1.88)/.58);
      return {x,arch,w,top};}
    const sections=xs.map(section);
    loft('ivoire',sections.map(({x,arch,w,top})=>loin?[[x,.45,-.49],[x,.45,.49],[x,arch,w-.045],[x,.91,w],[x,top,w],[x,top,-w],[x,.91,-w],[x,arch,-w+.045]]:[[x,.45,-.49],[x,.45,.49],[x,arch,w-.045],[x,.91,w],[x,top-.10,w],[x,top,w-.08],[x,top,-w+.08],[x,top-.10,-w],[x,.91,-w],[x,arch,-w+.045]]));
    // Bande rouge continue sur les flancs, sous la ligne de ceinture.
    for(const z of [-1,1])loft('rouge',(loin?[-2.46,-2.01,1.99,2.46].map(section):sections).map(({x,w,top})=>{const y=Math.min(1.075,top-.11);return [[x,.928,z*(w-.005)],[x,.928,z*(w+.006)],[x,y,z*(w+.006)],[x,y,z*(w-.005)]];}),false,false);
    // Cellule sanitaire haute, pavillon cintré et pare-brise incliné.
    const roof=[[-2.43,1.99,.84],[-2.31,2.24,.88],[-2.08,2.33,.89],[-.65,2.33,.89],[.72,2.29,.89],[1.10,2.20,.88],[1.73,1.31,.82]];
    const toit=loin?roof.filter((_,i)=>i!==1&&i!==3):roof;
    loft('ivoire',toit.map(([x,h,w])=>{const d=Math.min(.14,(h-1.245)*.44);return [[x,1.245,-w],[x,1.245,w],[x,h-d,w],[x,h-d*.25,w*.86],[x,h,w*.66],[x,h,-w*.66],[x,h-d*.25,-w*.86],[x,h-d,-w]];}));
    // Joints épais, vitres d'un seul tenant, panneaux de custode opaques.
    function window(k,p,d){if(!loin&&p.length===4)p=p.flatMap((v,i)=>{const a=p[(i+3)%4],b=p[(i+1)%4];return [v.map((q,j)=>q+.055*(a[j]-q)),v.map((q,j)=>q+.055*(b[j]-q))];});prism('joint',p,d);const c=p[0].map((_,i)=>p.reduce((v,a)=>v+a[i],0)/p.length);const q=p.map(a=>a.map((v,i)=>c[i]+(v-c[i])*.89+d[i]*1.15));prism(k,q,d.map(v=>v*.6));}
    for(const z of [-1,1]){
      const side=(a)=>a.map(([x,y])=>[x,y,z*.895]);
      if(loin)window('vitre',side([[.19,1.41],[1.54,1.41],[1.08,2.105],[.19,2.105]]),[0,0,z*.008]);
      else{window('vitre',side([[.19,1.41],[1.025,1.41],[1.025,2.105],[.19,2.105]]),[0,0,z*.008]);
        const v=(x,y)=>[x,y,z*(.889-(x-1.10)*.095)];window('vitre',[v(1.075,1.41),v(1.54,1.41),v(1.075,2.105)],[0,0,z*.008]);}
      window('vitre',side([[-2.10,1.54],[loin?-.39:-1.28,1.54],[loin?-.39:-1.28,2.035],[-2.10,2.035]]),[0,0,z*.008]);
      if(!loin){window('vitre',side([[-1.17,1.54],[-.39,1.54],[-.39,2.035],[-1.17,2.035]]),[0,0,z*.008]);
        for(const x of [-2.20,-.26,.11])box('joint',x,1.38,z*.897,.008,.25,.006);
        box('joint',.115,1.77,z*.895,.008,.61,.006);box('joint',.58,1.155,z*.941,.93,.007,.006);
        box('joint',-1.25,1.155,z*.941,1.90,.007,.006);
        for(const x of [-.35,.35])box('chrome',x,1.30,z*.913,.16,.029,.035);
        box('chrome',1.33,1.53,z*.972,.20,.035,.15);box('joint',1.33,1.60,z*1.028,.105,.15,.045);
        box('chrome',1.37,1.60,z*1.028,.014,.12,.038);
        box('chrome',-.2,1.20,z*.942,3.83,.026,.016);
      }
    }
    window('vitre',[[1.65,1.422,-.715],[1.65,1.422,.715],[1.17,2.097,.665],[1.17,2.097,-.665]],[.009,.008,0]);
    // Deux portes arrière, vitrages et ligne de séparation.
    if(loin)window('vitre',[[-2.439,1.42,-.69],[-2.439,1.42,.69],[-2.439,1.88,.69],[-2.439,1.88,-.69]],[-.009,0,0]);
    else for(const z of [-1,1])window('vitre',[[-2.439,1.42,z*.09],[-2.439,1.42,z*.69],[-2.439,1.88,z*.69],[-2.439,1.88,z*.09]],[-.009,0,0]);
    box('rouge',-2.465,1.002,0,.018,.145,1.65);
    box('joint',-2.482,1.30,0,.012,.67,.017);
    // Roues à carcasse arrondie, flancs, moyeux, écrous et sculpture.
    for(const x of axes)for(const z of [-1,1]){
      const c=[x,.39,z*.823],n=loin?12:32;
      revol('pneu',c,2,loin?[[-.127,.34],[0,.39],[.127,.34]]:[[-.128,.265],[-.136,.325],[-.105,.377],[-.071,.39],[.071,.39],[.105,.377],[.136,.325],[.128,.265]],n,!loin);
      const h=[x,.39,z*.949];cyl('jante',h,2,.075,.258,loin?8:28);
      if(!loin){revol('chrome',[x,.39,z*.988],2,[[-.018,.246],[.008,.246],[.018,.222],[-.012,.222]],28,true);cyl('chrome',[x,.39,z*1.006],2,.055,.098,20);
        for(let i=0;i<5;i++){const a=i*TAU/5;cyl('joint',[x+.156*Math.cos(a),.39+.156*Math.sin(a),z*.994],2,.014,.035,8);}
        for(let i=0;i<24;i++){const a=(i+.5)*TAU/24,ca=Math.cos(a),sa=Math.sin(a),rr=.383;const p=[[-.044,-.035],[.044,-.025],[.04,.035],[-.04,.025]].map(([u,v])=>[x+rr*ca-u*sa,.39+rr*sa+u*ca,z*.823+v]);prism('pneu',p,[.002*ca,.002*sa,0]);}
      }
    }
    // Pare-chocs chromés massifs, calandre horizontale et phares ronds.
    box('chassis',0,.49,0,3.8,.14,1.02);
    if(!loin){for(const x of axes)for(const z of [-1,1])loft('chrome',[-.41,-.29,-.15,0,.15,.29,.41].map(d=>{const a=section(x+d),y=a.arch+.025,w=a.w-.032;return [[a.x,y,z*(w-.009)],[a.x,y,z*(w+.010)],[a.x,y+.018,z*(w+.010)],[a.x,y+.018,z*(w-.009)]];}),false);
      box('joint',2.24,1.151,0,.008,.009,1.47);
    }
    box('chrome',2.49,.62,0,.17,.15,1.81);box('chrome',-2.49,.62,0,.17,.15,1.81);
    box('joint',2.465,.946,0,.04,.235,1.10);
    if(!loin)for(let i=0;i<7;i++)box('chrome',2.493,.85+i*.032,0,.025,.013,1.06);
    for(const z of [-1,1]){
      cyl('chrome',[2.48,1.003,z*.727],0,.055,.157,loin?8:24);
      if(loin)cyl('phare',[2.514,1.003,z*.727],0,.029,.130,8);else revol('phare',[2.514,1.003,z*.727],0,[[-.015,.13],[.015,.126],[.028,.105],[.034,.055]],24);
      box('ambre',2.483,.81,z*.73,.036,.079,.21);
      box('feu',-2.48,.93,z*.76,.043,.19,.15);
      if(!loin){box('ambre',-2.506,1.002,z*.76,.018,.055,.13);box('joint',-2.584,.65,z*.58,.026,.13,.10);box('joint',2.584,.65,z*.58,.026,.13,.10);}
    }
    // Gyrophare bleu à dôme arrondi et embase métallique sur pavillon.
    const bx=.45+(r()-.5)*.045;
    cyl('chrome',[bx,2.32,0],1,.085,.142,loin?8:24);
    revol('bleu',[bx,2.36,0],1,loin?[[0,.127],[.17,.105],[.21,.055]]:[[0,.127],[.025,.132],[.145,.128],[.185,.106],[.207,.069],[.214,.025]],loin?8:24);
    if(!loin){cyl('joint',[bx,2.355,0],1,.022,.143,24);
      for(const z of [-1,1]){box('chrome',-2.49,1.27,z*.16,.038,.03,.13);const a=[1.60,1.514,z*.29],b=[1.38,1.823,z*.51];const d=sub(b,a),w=unit(cross(d,[.81,.58,0])).map(v=>v*.010);prism('joint',[a.map((v,i)=>v-w[i]),a.map((v,i)=>v+w[i]),b.map((v,i)=>v+w[i]),b.map((v,i)=>v-w[i])],[.008,.006,0]);}
      // Traces de poussière sur bas de caisse, irrégulières et sans texture.
      for(const z of [-1,1])for(let i=0;i<17;i++){const x=-1.04+i*.12+(r()-.5)*.09,y=.52+r()*.065,w=section(x).w;const pts=[[x-.05,y,z*(w-.014)],[x+.07,y-.008,z*(w-.014)],[x+.025,y+.026*r(),z*(w-.012)]];prism('poussiere',pts,[0,0,z*.008]);}
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
