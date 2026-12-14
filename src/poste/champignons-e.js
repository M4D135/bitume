(function(B){'use strict';B.poste=B.poste||{};
  const NOM='champignons-e', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  function rng(g){
    let s=46;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Surfaces fermées, normales pondérées par angle, y vertical. Les bandes
  // colorées partagent les mêmes sommets et normales à leur raccord.
  function mesh(p,f,piece){
    const n=p.map(()=>[0,0,0]);
    for(const [a,b,c,k] of f){
      const ids=[a,b,c], normal=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
      for(let j=0;j<3;j++){
        const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let l=0;l<3;l++)n[i][l]+=normal[l]*w;
      }
    }
    const ns=n.map(unit);
    for(const [a,b,c,k] of f)piece(k).tri.push([p[a],p[b],p[c],ns[a],ns[b],ns[c]]);
  }
  function bandes(p,f,n,anneaux,teintes){
    // Anneaux du haut vers le bas. Le premier et dernier sommet sont les pôles.
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      f.push([0,1+j,1+i,teintes[0]]);
      for(let l=0;l<anneaux-1;l++){
        const a=1+l*n+i,b=1+l*n+j,c=a+n,d=b+n;
        f.push([a,b,c,teintes[l+1]],[b,d,c,teintes[l+1]]);
      }
      const a=1+(anneaux-1)*n;
      f.push([p.length-1,a+i,a+j,teintes[anneaux]]);
    }
  }
  const teinteSaison={printemps:1.10,ete:.94,automne:1,hiver:.81};
  const couleurs={
    chapeau0:[7,[.125,.058,.024]],chapeau1:[7,[.187,.087,.033]],chapeau2:[7,[.088,.038,.016]],
    couronne0:[7,[.121,.056,.023]],couronne1:[7,[.181,.083,.031]],couronne2:[7,[.084,.036,.015]],
    marge:[7,[.230,.120,.052]],lamelles:[7,[.175,.113,.063]],
    pied0:[7,[.45,.32,.19]],pied1:[7,[.31,.21,.115]],
    feuille0:[27,[.150,.096,.016]],feuille1:[27,[.095,.043,.018]],feuille2:[27,[.21,.105,.032]]
  };
  const litiere={printemps:[[.10,.075,.025],[.055,.046,.017],[.12,.09,.04]],ete:[[.13,.087,.028],[.075,.045,.02],[.16,.11,.04]],
    automne:[couleurs.feuille0[1],couleurs.feuille1[1],couleurs.feuille2[1]],hiver:[[.075,.049,.024],[.041,.029,.016],[.108,.069,.038]]};
  const places=[[-.085,-.055,.095,.095],[.005,-.075,.073,.080],[.095,-.040,.085,.076],[-.115,.030,.057,.060],[-.024,.020,.10,.10],[.075,.052,.065,.060],[-.065,.105,.050,.049],[.025,.115,.040,.040],[.143,.087,.055,.052]];
  B.poste[NOM]={placement:{recul:[.4,4],pas:.9,souplesse:0,rayon:.28,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine);
      const saison=Object.hasOwn(litiere,o.saison)?o.saison:'automne';
      const pieces=[],reg=Object.create(null);
      const piece=k=>{if(!reg[k]){const [mat,col]=couleurs[k];const c=k.startsWith('feuille')?litiere[saison][+k.slice(-1)]:col;
        reg[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:c.map(v=>k.startsWith('chapeau')||k.startsWith('couronne')||k==='marge'?v*teinteSaison[saison]:v),groupe:NOM};pieces.push(reg[k]);}return reg[k];};
      const rot=TAU*r(),cs=Math.cos(rot),sn=Math.sin(rot);
      const tourner=(x,z)=>[x*cs-z*sn,x*sn+z*cs];
      for(let i=0;i<places.length;i++){
        const [px,pz,d,h0]=places[i];const [x,z]=tourner(px+(r()-.5)*.009,pz+(r()-.5)*.009);
        const h=Math.min(.10,Math.max(.04,h0*(.97+.06*r()))),rad=d*.5,phase=TAU*r();
        const lx=(r()-.5)*.024,lz=(r()-.5)*.024,ex=1-.09*r(),ez=1-.09*r();
        const bomb=.24+.36*r(),irreg=.035+.04*r(),ond=TAU*r();
        const cap='chapeau'+i%3,pied='pied'+i%2;
        const n=loin?6:11, c=[],f=[];
        const cx=x+lx,cz=z+lz;
        const yr=h-rad*bomb;
        c.push([cx,h,cz]);
        const profils=loin?[[1,yr]]:[[.60,h-rad*bomb*.28],[1,yr],[.73,yr-rad*.14]];
        for(let j=0;j<profils.length;j++)for(let k=0;k<n;k++){
          const a=phase+TAU*k/n,rr=rad*profils[j][0]*(1+irreg*Math.sin(3*a+ond)+.02*Math.cos(5*a+ond));
          const vague=rad*(.045*Math.sin(2*a+ond)+.025*Math.cos(3*a+phase))*profils[j][0];
          const plis=(!loin&&j===2?rad*.025*(k%2?1:-1):0);
          c.push([cx+rr*ex*Math.cos(a),profils[j][1]+vague+plis,cz+rr*ez*Math.sin(a)]);
        }
        const attache=yr-rad*.045;
        c.push([cx,attache,cz]);
        bandes(c,f,n,profils.length,loin?[cap,'lamelles']:['couronne'+i%3,cap,'marge','lamelles']);mesh(c,f,piece);
        // Le pied légèrement courbé et évasé à la base pénètre le chapeau.
        const s=[],sf=[],m=loin?3:5,haut=attache+rad*.012;
        const ep=rad*(.17+.085*r());
        if(loin){
          s.push([cx,haut,cz]);for(let k=0;k<m;k++){const a=phase+TAU*k/m;s.push([x+ep*Math.cos(a),0,z+ep*Math.sin(a)]);}
          sf.push([0,2,1,pied],[0,3,2,pied],[0,1,3,pied],[1,2,3,pied]);
        }else{
          s.push([cx,haut,cz]);
          const profil=[[cx,haut*.94,cz,.80],[x+lx*.36-lz*.28,haut*.48,z+lz*.36+lx*.28,.71],[x,0,z,1.08]];
          for(const [sx,sy,sz,e] of profil)for(let k=0;k<m;k++){
            const a=phase+TAU*k/m,rr=ep*e;
            s.push([sx+rr*Math.cos(a),sy,sz+rr*Math.sin(a)]);
          }
          s.push([x,0,z]);bandes(s,sf,m,3,[pied,pied,pied,pied]);
        }
        mesh(s,sf,piece);
      }
      // Feuilles isolées, recourbées, sans socle ni disque de terre.
      const nb=loin?0:10;
      for(let i=0;i<nb;i++){
        const a=TAU*r(),q=.11+.11*r(),[x,z]=tourner(q*Math.cos(i*2.39996323),q*Math.sin(i*2.39996323));
        const l=.020+.024*r(),w=l*(.37+.13*r()),u=[Math.cos(a),Math.sin(a)],v=[-u[1],u[0]];
        const p=[[x,.004+.002*r(),z]];
        const contour=[[1,0,.003+.003*r()],[.35,.85,.0017],[-.42,1,.0024],[-.88,0,.001],[-.42,-.9,.0022],[.35,-1,.0031]];
        for(const [t,b,y] of contour)p.push([x+l*t*u[0]+w*b*v[0],y,z+l*t*u[1]+w*b*v[1]]);
        p.push([x,.0006,z]);const f=[];for(let j=0;j<6;j++){const k=1+j,b=1+(j+1)%6,col='feuille'+i%3;f.push([0,b,k,col],[7,k,b,col]);}mesh(p,f,piece);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
