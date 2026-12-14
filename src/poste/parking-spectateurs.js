(function(B){'use strict';B.poste=B.poste||{};
  // Parking champêtre : trois silhouettes civiles fictives, années 1965-1980.
  const TAU=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function rng(g){let s=46;if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Anneaux CCW vus depuis la fin de leur axe. Normales pondérées par angle,
  // avec rupture locale aux plis rentrants (passages de roues, bas de caisse).
  function loft(p,rings,transform){const n=rings[0].length, v=rings.flat(), f=[];
    for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
    const last=v.length-n;for(let j=1;j<n-1;j++){f.push([0,j+1,j],[last,last+j,last+j+1]);}
    const normals=v.map(()=>[0,0,0]);const fn=f.map(t=>{const a=v[t[0]],b=v[t[1]],c=v[t[2]],d=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){const u=sub(v[t[(j+1)%3]],v[t[j]]),w=sub(v[t[(j+2)%3]],v[t[j]]);normals[t[j]]=add(normals[t[j]],mul(d,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}return d;});
    const q=v.map(a=>transform(a,1)), ns=normals.map(unit);
    f.forEach((t,i)=>{const a=t.map(j=>q[j]), b=t.map(j=>transform(dot(fn[i],ns[j])>.04?ns[j]:fn[i],0));p.tri.push([...a,...b]);});}
  function ring(x,lo,hi,w,roof,low){const d=Math.min(.09,(hi-lo)*.24),b=w*.87,t=roof*.87;
    if(low)return [[x,lo,-w],[x,hi,-roof],[x,hi,roof],[x,lo,w]];
    return [[x,lo,-b],[x,lo+d,-w],[x,hi-d,-roof],[x,hi,-t],[x,hi,t],[x,hi-d,roof],[x,lo+d,w],[x,lo,b]];}
  function shell(p,rows,T,low){loft(p,rows.map(r=>ring(...r,low)),T);}
  function box(p,x,y,z,dx,dy,dz,T){shell(p,[[x-dx/2,y-dy/2,y+dy/2,dz/2,dz/2],[x+dx/2,y-dy/2,y+dy/2,dz/2,dz/2]],(a,w)=>T(add(a,[0,0,w*z]),w),true);}
  function beam(p,a,b,wide,deep,T){const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[1,0,0],w)),v=cross(w,u);
    loft(p,[a,b].map(q=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>add(q,add(mul(u,i*wide/2),mul(v,j*deep/2))))),T);}
  function wheel(p,x,y,rows,n,T){loft(p,rows.map(([z,r])=>Array.from({length:n},(_,i)=>{const a=i*TAU/n;return [x+r*Math.sin(a),y-r*Math.cos(a),z];})),T);}
  function phare(p,x,y,z,r,T){loft(p,[x-.025,x+.017].map(u=>Array.from({length:14},(_,i)=>{const a=i*TAU/14;return [u,y+r*Math.cos(a),z+r*Math.sin(a)];})),T);}
  const MODELES=[
    // longueur, largeur, rayon roue, empattement, hauteur de caisse, couleur
    {nom:'berline',l:4.42,w:1.72,r:.33,emp:2.62,h:.91,c:[.105,.163,.072],cab:[[-1.42,.94],[-.80,1.44],[.48,1.45],[1.22,.96]]},
    {nom:'compacte',l:3.74,w:1.58,r:.30,emp:2.35,h:.87,c:[.44,.218,.048],cab:[[-1.69,.89],[-1.32,1.36],[.35,1.37],[1.02,.92]]},
    {nom:'camionnette',l:4.78,w:1.88,r:.36,emp:2.93,h:1.00,c:[.61,.56,.43],cab:[[.18,1.01],[.22,1.93],[.87,1.92],[1.65,1.05]]}
  ];
  const placement={recul:[8,24],pas:18,souplesse:0,rayon:6.7,raccord:0};
  function creer(options){const o=options&&typeof options==='object'?options:{},low=o.niveau===1,seed=rng(o.graine),pieces=[];
    function piece(nom,mat,couleur,groupe){const p={nom:'poste-parking-spectateurs-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'parking-spectateurs-'+groupe};pieces.push(p);return p;}
    const rouge=piece('feux',17,[.29,.025,.014],'detail');
    const saisons={printemps:[.095,.19,.039],ete:[.12,.15,.035],automne:[.16,.135,.043],hiver:[.105,.10,.045]};
    const herbe=piece('herbe',27,Object.prototype.hasOwnProperty.call(saisons,o.saison)?saisons[o.saison]:saisons.automne,'sol');
    MODELES.forEach((m,i)=>{const r=rng(Math.floor(seed()*4294967296));const l=m.l/2,w=m.w/2,R=m.r,ax=m.emp/2,h=m.h,van=i===2;
      const cx=[-.20,.58,-.52][i]+(r()-.5)*.24,cz=[-2.95,0,3.10][i]+(r()-.5)*.18;
      const a=[.075,-.12,.13][i]+(r()-.5)*.09,c=Math.cos(a),s=Math.sin(a);
      const T=(p,t)=>[c*p[0]-s*p[2]+t*cx,p[1],s*p[0]+c*p[2]+t*cz];
      const tone=.94+.12*r(), body=piece(m.nom+'-carrosserie',16,m.c.map(v=>v*tone),m.nom);
      const glass=piece(m.nom+'-vitrage',17,[.027,.049,.058],m.nom);
      const rubber=piece(m.nom+'-pneus-joints',7.25,[.015,.017,.016],m.nom);
      const metal=piece(m.nom+'-metal',1.125,[.44,.45,.43],m.nom);
      // Coque profilée. Les anneaux remontent sur les arches aux deux essieux.
      const edge=R+.045, xs=[-l,-l+.09,-l+.21,l-.21,l-.09,l];
      if(!low)for(const x of [-ax,ax])for(let j=0;j<=8;j++)xs.push(x+edge*(-1+j/4));
      xs.sort((a,b)=>a-b);
      const rows=xs.filter((x,j)=>j===0||x-xs[j-1]>1e-5).map(x=>{
        const d=Math.min(Math.abs(x+ax),Math.abs(x-ax)),arch=R+Math.sqrt(Math.max(0,edge*edge-d*d));
        const lo=low?.36:Math.max(.35,arch),e=Math.min(1,(l-Math.abs(x))/.22);
        const hi=h-.075*(1-e)+.022*Math.cos(x/l*Math.PI/2);
        return [x,Math.min(lo,hi-.11),hi,w*(.91+.09*e),w*(.91+.09*e)*.98];});
      shell(body,rows,T,low);
      // Pavillon trapézoïdal vitré, montants et toit peints ; utilitaire tôlé à l'arrière.
      const [rear,rr,fr,front]=m.cab, cw=w*(van?.95:.90),tw=cw*(van?.94:.82);
      const cabRows=[[rear[0],h-.015,rear[1],cw,cw*.94],[rr[0],h-.015,rr[1],cw,tw],
        [fr[0],h-.015,fr[1],cw,tw],[front[0],h-.015,front[1],cw,cw*.94]];
      // Aux extrémités, garder une épaisseur non nulle pour les faces fermées.
      cabRows[0][2]=Math.max(cabRows[0][2],h+.035);cabRows[3][2]=Math.max(cabRows[3][2],h+.035);
      shell(glass,cabRows,T,low);
      const top=Math.max(rr[1],fr[1]),roofRows=[[rr[0]-.065,rr[1]-.015,rr[1]+.052,tw*1.08,tw*1.01],
        [rr[0]+.10,rr[1]-.009,top+.070,tw*1.08,tw*1.02],
        [fr[0]-.09,fr[1]-.009,top+.068,tw*1.08,tw*1.02],
        [fr[0]+.065,fr[1]-.015,fr[1]+.052,tw*1.08,tw*1.01]];
      shell(body,low?[roofRows[0],roofRows[3]]:roofRows,T,low);
      if(van){shell(body,[[-l+.09,h-.025,1.96,w*.96,w*.89],[-l+.20,h-.025,2.04,w*.98,w*.93],[.10,h-.025,2.04,w*.98,w*.93],[.25,h-.025,2.005,w*.95,w*.90]],T,low);
        if(!low){for(const z of [-1,1]){const side=z*w*.981;
          beam(rubber,[-1.28,1.045,side],[-1.28,1.87,z*w*.944],.009,.008,T);
          box(metal,-1.15,1.14,side+z*.013,.14,.026,.023,T);}
          box(rubber,-l+.080,1.49,0,.012,.87,.009,T);
          for(const z of [-1,1])box(metal,-l+.075,1.27,z*.09,.03,.095,.026,T);
        }}
      if(!low)for(const z of [-1,1]){
        beam(body,[rear[0]+.016,h+.035,z*cw*.97],[rr[0],rr[1]-.025,z*tw*.98],.055,.046,T);
        beam(body,[front[0]-.018,h+.035,z*cw*.97],[fr[0],fr[1]-.025,z*tw*.98],.055,.046,T);
        const bx=van?.42:(i===0?-.15:-.36),by=van?1.98:1.42;
        beam(body,[bx,h+.02,z*cw],[bx-.045,by-.025,z*tw*.99],.059,.039,T);
        // Baguettes, joints de portes, poignées et rétroviseurs sans inscription.
        const side=z*(w+.006);
        box(metal,0,h-.19,side,l*1.65,.022,.018,T);
        for(const x of (van?[-1.58,.51]:i===0?[-.88,.43]:[.22])){
          beam(rubber,[x,.42,side],[x,h-.035,side],.008,.008,T);
          box(metal,x-.16,h-.095,side+z*.015,.13,.025,.027,T);
        }
        beam(metal,[front[0]-.10,h+.02,z*cw],[front[0]-.10,h+.11,z*(w+.12)],.032,.028,T);
        box(metal,front[0]-.10,h+.13,z*(w+.13),.125,.083,.15,T);
      }
      // Pneus à épaulements arrondis, enjoliveurs emboutis et trous de ventilation.
      for(const x of [-ax,ax])for(const z of [-1,1]){
        const mid=z*(w-.019), half=van?.105:.087;
        const tire=low?[[mid-half,R],[mid+half,R]]:[[mid-half,R*.80],[mid-half+.023,R],[mid+half-.023,R],[mid+half,R*.80]];
        wheel(rubber,x,R,tire,low?6:24,T);
        const outside=mid+z*(half+.004),rrad=R*.55;
        const rim=[[outside-.009,rrad],[outside+.009,rrad]].sort((a,b)=>a[0]-b[0]);
        wheel(metal,x,R,rim,low?4:20,T);
        if(!low){wheel(metal,x,R,[[outside+z*.011,rrad*.46],[outside+z*.029,rrad*.37]].sort((a,b)=>a[0]-b[0]),12,T);
          for(let j=0;j<5;j++){const t=j*TAU/5;box(rubber,x+Math.cos(t)*rrad*.71,R+Math.sin(t)*rrad*.71,outside+z*.011,.045,.040,.009,T);}}
      }
      // Pare-chocs, calandre horizontale, optiques rondes ou rectangulaires.
      for(const sgn of [-1,1])box(metal,sgn*(l+.024),.49,0,.09,.095,w*1.79,T);
      if(!low){const grille=van?.99:i===0?.81:.91;
        box(rubber,l-.015,h-.18,0,.047,.16,w*grille,T);
        for(let j=0;j<(van?3:4);j++)box(metal,l+.014,h-.235+j*.038,0,.026,.008,w*(grille-.05),T);
        for(const sig of [-1,1])box(rubber,sig*(l+.077),.49,0,.009,.056,.27,T);
        const essuie=(t,z)=>[front[0]+(fr[0]-front[0])*t+.027,h+.035+(fr[1]-h-.035)*t,z];
        for(const z of [-1,1])beam(rubber,essuie(.11,z*cw*.50),essuie(.23,z*cw*.50-.20),.014,.011,T);
      }
      for(const z of [-1,1]){
        if(i===0&&!low)phare(metal,l+.012,h-.15,z*w*.69,.086,T);
        else box(metal,l-.015,h-.145,z*w*.68,.075,van?.17:.13,van?.21:.19,T);
        box(rouge,-l+.012,h-.15,z*w*.71,.055,.12,.17,T);
        if(!low){box(rubber,-l+.034,.65,z*w*.68,.022,.025,.14,T);}
      }
      // Brins courts autour des pneus, sans dalle et sans herbe à travers la caisse.
      for(let j=0;j<(low?3:25);j++){const xx=(r()-.5)*(m.l+.75),zz=(j%2?1:-1)*(w+.13+r()*.32),height=.045+.11*r();
        beam(herbe,[xx,.005,zz],[xx+(r()-.5)*.09,height,zz+(r()-.5)*.08],.013,.009,T);}
    });
    return pieces;
  }
  B.poste['parking-spectateurs']={placement,creer};
})(globalThis.BITUME=globalThis.BITUME||{});
