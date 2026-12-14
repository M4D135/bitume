(function(B){'use strict';B.poste=B.poste||{};
  // Tribune rurale de 8 m, orientée vers la piste (-z), quatre gradins.
  const NOM='tribune-bois-e';
  const palette={ossature:[26,[.083,.065,.047]],bois0:[26,[.154,.145,.127]],bois1:[26,[.201,.190,.167]],bois2:[26,[.122,.115,.103]],bois3:[26,[.174,.158,.136]],acier:[1.125,[.105,.096,.083]],pierre:[23,[.116,.110,.096]],toile:[29.125,[.415,.350,.257]],ourlet:[29.125,[.313,.262,.185]],fentes:[26,[.068,.057,.044]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),s|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
  function tri(p,a,b,c,na,nb,nc){const n=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,na||n,nb||n,nc||n]);}
  function quad(p,a,b,c,d,na,nb,nc,nd){tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);}
  // Section chanfreinée suivant le fil. Les bouts et les grandes faces restent nets.
  function poutre(p,a,b,du,dv,bevel=0){
    const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])>.98?[0,0,1]:[0,1,0],w)),v=cross(w,u);
    const U=du/2,V=dv/2,c=Math.min(bevel,U*.4,V*.4);
    const q=c?[[U-c,V],[-U+c,V],[-U,V-c],[-U,-V+c],[-U+c,-V],[U-c,-V],[U,-V+c],[U,V-c]]:[[U,V],[-U,V],[-U,-V],[U,-V]];
    const ring=o=>q.map(([x,y])=>add(o,add(mul(u,x),mul(v,y))));
    const A=ring(a),B=ring(b),n=q.length;
    for(let i=0;i<n;i++){const j=(i+1)%n;quad(p,A[i],A[j],B[j],B[i]);}
    for(let i=1;i<n-1;i++){tri(p,A[0],A[i+1],A[i]);tri(p,B[0],B[i],B[i+1]);}
  }
  function boite(p,x,y,z,l,h,d,b=0){poutre(p,[x-l/2,y,z],[x+l/2,y,z],d,h,b);}
  B.poste[NOM]={placement:{recul:[2.5,8],pas:12,souplesse:.04,rayon:4.5,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
    const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const pieces=[],map=Object.create(null);
    function p(k){if(!map[k]){const [mat,couleur]=palette[k];map[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(map[k]);}return map[k];}
    const planche=()=>p('bois'+Math.floor(r()*4));
    const xcols=loin?[-3.70,3.70]:[-3.70,0,3.70],rowZ=i=>-1.42+.81*i,rowY=i=>.30+.38*i;
    // Longrines et étais : pas de massif plein sous la tribune.
    for(const x of xcols){
      poutre(p('ossature'),[x,.10,-1.05],[x,1.23,1.50],.19,.14);
      boite(p('pierre'),x,.055,1.23,.32,.11,.34);
      poutre(p('ossature'),[x,0,-1.53],[x,.23,-1.53],.16,.16);
      poutre(p('ossature'),[x,.11,1.23],[x,1.14,1.23],.16,.16);
      if(!loin){boite(p('pierre'),x,.055,-.30,.30,.11,.32);poutre(p('ossature'),[x,.11,-.30],[x,.46,-.30],.14,.14);
        poutre(p('ossature'),[x,.17,1.23],[x,.45,-.30],.09,.12);}
    }
    for(let i=0;i<4;i++){
      const z=rowZ(i),y=rowY(i);
      if(loin)boite(planche(),0,y-.045,z,7.66,.09,.79);
      else{
        boite(p('ossature'),0,y-.115,z,7.66,.15,.13);
        // Trois lames par marche, joints de 7 mm et fil longitudinal.
        for(let j=0;j<3;j++)for(const s of [-1,1])boite(planche(),s*2.15,y-.036,z+(j-1)*.265,3.35,.072,.258);
        boite(p('bois2'),0,y-.038,z,.92,.076,.79);
      }
      // Assises séparées par une allée de 94 cm ; deux lames chanfreinées.
      for(const s of [-1,1]){
        if(loin)boite(planche(),s*2.15,y+.19,z+.22,3.35,.38,.32);
        else{
          for(const d of [-.083,.083])boite(planche(),s*2.15,y+.37,z+.22+d,3.35,.068,.158,.004);
          for(const x of [s*.70,s*3.47])poutre(p('ossature'),[x,y,z+.23],[x,y+.336,z+.23],.105,.105);
          boite(p('ossature'),s*2.15,y+.30,z+.22,3.32,.08,.105);
        }
      }
      if(i<3)boite(p('bois1'),0,y+.095,z+.21,.91,.19,.36);
      if(!loin&&i>0)for(const x of xcols)poutre(p('ossature'),[x,.10+(z+1.05)*1.13/2.55,z],[x,y-.065,z],.13,.14);
    }
    // Contreventement transversal visible en trois quarts.
    if(!loin)for(const s of [-1,1]){
      poutre(p('ossature'),[s*3.62,.17,1.17],[s*.12,1.23,1.17],.09,.12);
      poutre(p('ossature'),[s*3.62,1.23,1.19],[s*.12,.17,1.19],.09,.12);
    }
    // Garde-corps à l'arrière et sur les côtés, l'avant et l'allée restent ouverts.
    for(const s of [-1,1]){
      const x=s*(loin?3.76:3.84);
      const debut=loin?-1.87:-1.72,fin=1.37,rail=z=>1.34+(2.48-1.34)*(z-debut)/(fin-debut);
      for(const i of loin?[]:[0,1,2,3])poutre(p('ossature'),[x,rowY(i)-.065,rowZ(i)],[x,rail(rowZ(i)),rowZ(i)],.10,.10);
      poutre(p('bois1'),[x,1.34,debut],[x,2.48,fin],.105,.11,loin?0:.006);
      if(!loin)poutre(p('bois2'),[x,.86,debut],[x,2,fin],.07,.08);
    }
    const back=1.37;
    for(const x of loin?[-3.76,3.76]:[-3.84,-1.94,0,1.94,3.84])poutre(p('ossature'),[x,1.35,back],[x,2.48,back],.10,.10);
    boite(p('bois1'),0,2.48,back,loin?7.62:7.78,.11,.10,loin?0:.006);
    if(!loin)boite(p('bois2'),0,2.01,back,7.78,.075,.075);
    // Auvent incliné, charpente à poteaux latéraux et arrière, sans poteau dans l'allée.
    const front=-1.87,rear=1.91,Y=t=>3.99-.46*t;
    for(const x of [-3.76,3.76])for(const t of [0,1]){
      const z=front+(rear-front)*t;
      poutre(p('ossature'),[x,0,z],[x,Y(t)-.10,z],.145,.145);
      if(!loin){boite(p('acier'),x,.10,z,.17,.20,.17);poutre(p('ossature'),[x,Y(t)-.78,z],[x-Math.sign(x)*.64,Y(t)-.14,z],.09,.09);}
    }
    if(!loin)poutre(p('ossature'),[0,0,rear],[0,Y(1)-.10,rear],.14,.14);
    for(const t of [0,1])boite(p('ossature'),0,Y(t)-.105,front+(rear-front)*t,7.84,.13,.115);
    if(!loin)for(const x of [-3.76,-1.88,0,1.88,3.76])poutre(p('ossature'),[x,Y(0)-.135,front],[x,Y(1)-.135,rear],.08,.12);
    // Une membrane fermée, de faibles creux entre cinq arceaux, normales analytiques.
    const nx=loin?4:20,nz=loin?1:6;
    function surface(x,t){const a=Math.PI*(x+3.76)/1.88,ss=Math.sin(a),s=Math.sin(Math.PI*t),w=.10+.025*vent;
      return Y(t)-w*ss*ss*s+.013*vent*Math.sin(Math.PI*x/4)*s;}
    function normale(x,t){const e=.0001,dx=(surface(x+e,t)-surface(x-e,t))/(2*e),dz=(surface(x,t+e)-surface(x,t-e))/(2*e*(rear-front));return unit([-dx,1,-dz]);}
    const grille=(bas)=>Array.from({length:nx+1},(_,i)=>Array.from({length:nz+1},(_,j)=>{const x=-4+8*i/nx,t=j/nz;return [x,surface(x,t)-(bas?.018:0),front+(rear-front)*t];}));
    const haut=grille(false),bas=grille(true),toile=p('toile');
    const N=haut.map(col=>col.map(v=>normale(v[0],(v[2]-front)/(rear-front))));
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
      const a=N[i][j],b=N[i][j+1],c=N[i+1][j+1],d=N[i+1][j];
      quad(toile,haut[i][j],haut[i][j+1],haut[i+1][j+1],haut[i+1][j],a,b,c,d);
      quad(toile,bas[i][j],bas[i+1][j],bas[i+1][j+1],bas[i][j+1],mul(a,-1),mul(d,-1),mul(c,-1),mul(b,-1));
    }
    for(let i=0;i<nx;i++){quad(toile,haut[i][0],haut[i+1][0],bas[i+1][0],bas[i][0]);quad(toile,haut[i][nz],bas[i][nz],bas[i+1][nz],haut[i+1][nz]);}
    for(let j=0;j<nz;j++){quad(toile,haut[0][j],bas[0][j],bas[0][j+1],haut[0][j+1]);quad(toile,haut[nx][j],haut[nx][j+1],bas[nx][j+1],bas[nx][j]);}
    if(!loin){
      for(const t of [0,1])boite(p('ourlet'),0,Y(t)-.041,front+(rear-front)*t,7.98,.045,.032);
      for(const x of [-1.88,0,1.88])poutre(p('ourlet'),[x,Y(0)-.008,front+.018],[x,Y(1)-.008,rear-.018],.014,.016);
      // Quelques fentes en bout des lames, géométrie discrète plutôt qu'une texture répétée.
      for(let i=0;i<4;i++)for(const s of [-1,1])for(let k=0;k<2;k++){
        const x=s*(.8+2.55*r()),z=rowZ(i)+.22+(.23*r()-.115),y=rowY(i)+.405;
        boite(p('fentes'),x,y,z,.045+.13*r(),.002,.003+.002*r());
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
