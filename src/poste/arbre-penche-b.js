(function(B){'use strict';
  B.poste=B.poste||{};
  // x avant, y haut, z droite. Le surplomb de la chaussée est vers -z.
  const NOM='arbre-penche-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 359;let h=2166136261;
    for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(w){const u=unit(cross(w,Math.abs(w[1])>.88?[1,0,0]:[0,1,0]));return [u,cross(w,u)];}
  function face(p,a,b,c,na,nb,nc){const f=unit(cross(sub(b,a),sub(c,a)));
    // Aux raccords très courbes, conserve le lissage tant que son hémisphère est correct.
    const n=v=>dot(v,f)>1e-5?v:unit(add(v,mul(f,1.05-dot(v,f))));p.tri.push([a,b,c,n(na),n(nb),n(nc)]);}
  function tube(p,pts,radii,sides,phase,sol=false){const rings=[],norms=[];let u;
    for(let k=0;k<pts.length;k++){
      const w=unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(k-1,0)]));
      const t=sol&&k===0?[0,1,0]:w;
      u=u?unit(sub(u,mul(t,dot(u,t)))):frame(t)[0];const v=cross(t,u);
      const ring=[],ns=[];
      for(let j=0;j<sides;j++){const a=j*TAU/sides+phase,rad=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
        const ond=1+.09*Math.sin(3*a+phase+k*.48)+.055*Math.cos(5*a-k*.41);
        ring.push(add(pts[k],mul(rad,radii[k]*ond)));ns.push(rad);}
      rings.push(ring);norms.push(ns);
    }
    for(let k=0;k<rings.length-1;k++)for(let j=0;j<sides;j++){const h=(j+1)%sides,A=rings[k],D=rings[k+1],n=norms[k],m=norms[k+1];
      face(p,A[j],A[h],D[h],n[j],n[h],m[h]);face(p,A[j],D[h],D[j],n[j],m[h],m[j]);}
    for(let j=0;j<sides;j++){const h=(j+1)%sides,k=rings.length-1;
      let a=rings[0][h],b=rings[0][j],c=pts[0],n=unit(cross(sub(a,c),sub(b,c)));face(p,c,a,b,n,n,n);
      a=rings[k][j];b=rings[k][h];c=pts[k];n=unit(cross(sub(a,c),sub(b,c)));face(p,c,a,b,n,n,n);}
  }
  // Limbe en fuseau bombé, deux surfaces jointes, jamais une carte plane.
  function leaf(p,c,out,len,width,twist,hang){const w=unit(add(out,[0,-hang,0]));let [u,v]=frame(w);
    const a=add(mul(u,Math.cos(twist)),mul(v,Math.sin(twist)));v=unit(cross(w,a));u=a;
    const pts=[add(c,mul(w,-len*.46)),add(c,mul(w,len*.54)),add(c,add(mul(u,width*.51),mul(w,-len*.08))),add(c,add(mul(v,width*.11),mul(w,-len*.06))),add(c,add(mul(u,-width*.49),mul(w,len*.09))),add(c,mul(v,-width*.045))];
    const ns=[mul(w,-1),w,u,v,mul(u,-1),mul(v,-1)];
    for(let j=2;j<6;j++){const k=j===5?2:j+1;
      face(p,pts[0],pts[k],pts[j],ns[0],ns[k],ns[j]);face(p,pts[1],pts[j],pts[k],ns[1],ns[j],ns[k]);}
  }
  const couleurs={automne:[[.15,.096,.016],[.40,.21,.029],[.62,.36,.06],[.022,.031,.007]],ete:[[.027,.058,.011],[.055,.105,.018],[.12,.19,.031],[.022,.031,.007]],printemps:[[.10,.17,.025],[.17,.25,.043],[.26,.34,.075],[.055,.09,.014]],hiver:[[.105,.056,.022],[.17,.085,.029],[.23,.12,.038],[.05,.036,.018]]};
  // Courbe maîtresse puis charpentières dessinées indépendamment. Les trois
  // dernières coordonnées d'une branche décrivent son extrémité et sa retombée.
  const axe=[[0,0,0],[.12,1.15,-.15],[.29,2.7,-.65],[.40,4.2,-1.47],[.21,6,-2.61],[-.12,7.8,-3.65],[-.57,9.5,-4.18],[-.45,11.36,-4.02]];
  const charpente=[
    [3,[.68,6.35,-3.5],[1.16,6.38,-5.27],[1.62,5.48,-6.8]],
    [4,[-1.2,7.55,-4.12],[-2.35,7.10,-5.54],[-3.15,6.02,-6.04]],
    [4,[1.72,7.21,-2.7],[3.22,7.72,-2.93],[4.02,6.88,-3.35]],
    [4,[-1.29,6.94,-1.65],[-2.62,7.25,-.68],[-3.24,6.58,-.32]],
    [5,[.66,9.12,-4.94],[1.4,8.79,-6.17],[2.5,7.58,-7.08]],
    [5,[-1.72,9.52,-4.67],[-3.26,9.1,-5.05],[-4.12,8.32,-5.52]],
    [5,[.85,9.35,-2.56],[2.33,9.92,-1.64],[3.28,9.35,-1.06]],
    [6,[-1.42,10.45,-3.02],[-2.53,10.65,-2.4],[-3.12,9.65,-1.52]],
    [6,[.34,10.73,-4.91],[1.48,11.02,-5.58],[2.03,10.36,-6.13]],
    [6,[-1.28,10.69,-5.28],[-2.35,11.04,-6.02],[-2.97,10.48,-6.71]],
    [7,[.12,11.42,-3.58],[.75,11.56,-2.98],[1.21,11.28,-2.46]]
  ];
  B.poste[NOM]={placement:{recul:[2.7,4.1],pas:15,souplesse:.24,rayon:10.1,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine),lod=o.niveau===2?2:o.niveau===1?1:0;
    const saison=typeof o.saison==='string'&&Object.hasOwn(couleurs,o.saison)?o.saison:'automne', hiver=saison==='hiver';
    const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
    const pieces=[],table=Object.create(null),piece=(nom,mat,couleur)=>table[nom]||(pieces.push(table[nom]={nom:'poste-'+NOM+'-'+nom,mat,couleur:couleur.slice(),groupe:NOM,tri:[]}),table[nom]);
    const tronc=piece('tronc',26,[.050,.036,.026]), bois=piece('charpente',26,[.058,.040,.026]);
    const tir=(i,j=0)=>rng(s^Math.imul(i+1,0x9e3779b1)^Math.imul(j+1,0x85ebca6b));
    const r=tir(0), dx=.28*(r()-.5), dz=.34*(r()-.5), hauteur=1+.015*(r()-.5);
    const trans=p=>[p[0]+dx*p[1]/12,p[1]*hauteur,p[2]+dz*p[1]/12];
    const t=axe.map(trans), tr=lod===2?[0,2,4,6,7]:lod===1?[0,1,3,5,7]:[0,1,2,3,4,5,6,7];
    const ray=[.56,.36,.30,.245,.19,.13,.083,.026];
    tube(tronc,tr.map(i=>t[i]),tr.map(i=>ray[i]),[12,8,5][lod],r()*TAU,true);
    if(lod===0)for(let i=0;i<5;i++){const rr=tir(20,i),a=i*TAU/5+.45*rr(),d=.69+.39*rr();
      tube(tronc,[[.09*Math.cos(a),.31,.09*Math.sin(a)],[.49*Math.cos(a),.17,.49*Math.sin(a)],[d*Math.cos(a),.035,d*Math.sin(a)]],[.23,.14,.018],6,a);}
    // Fentes de l'écorce : minces crêtes longitudinales irrégulières, fondues dans le fût.
    if(lod===0){const ecorce=piece('ecorce',26,[.083,.059,.038]);
      for(let j=0;j<7;j++){const rr=tir(21,j),a=j*TAU/7+.4*rr(),q=[];
        for(let k=0;k<4;k++){const h=.16+.72*k,bas=h<1.15?0:1,top=bas+1,f=(h-axe[bas][1])/(axe[top][1]-axe[bas][1]);
          const c=mix(t[bas],t[top],f),w=unit(sub(t[top],t[bas])),[u,v]=frame(w),az=a+.10*k;
          q.push(add(c,mul(add(mul(u,Math.cos(az)),mul(v,Math.sin(az))),((1-f)*ray[bas]+f*ray[top])*.88)));}
        tube(ecorce,q,[.009,.032,.024,.004],4,a);
      }
    }
    const bouquets=[];
    function bouquet(c,d,id){bouquets.push({c,d,id});}
    charpente.forEach((spec,i)=>{const rr=tir(1,i),base=mix(t[spec[0]],t[spec[0]-1],.10+.15*rr());
      let start=base,nearest=Infinity;for(let k=0;k<tr.length-1;k++){const a=t[tr[k]],edge=sub(t[tr[k+1]],a),q=add(a,mul(edge,clamp(dot(sub(base,a),edge)/dot(edge,edge),0,1)));const dd=dot(sub(q,base),sub(q,base));if(dd<nearest){start=q;nearest=dd;}}
      const pts=[start,...spec.slice(1).map(p=>trans(add(p,[.32*(rr()-.5),.17*(rr()-.5),.34*(rr()-.5)])))];
      const rad=(.15-.007*i)*(.85+.3*rr()),phase=rr()*TAU;
      let courbe=pts;
      if(lod===0){courbe=[pts[0],mix(pts[0],pts[1],.76),mix(pts[1],pts[2],.24),mix(pts[1],pts[2],.76),mix(pts[2],pts[3],.24),pts[3]];
        tube(bois,courbe,[rad,rad*.80,rad*.66,rad*.46,rad*.30,.009],6,phase);
      }else if(lod===1||i%2===0)tube(bois,lod===2?[pts[0],pts[2],pts[3]]:pts,lod===2?[rad,rad*.48,.009]:[rad,rad*.74,rad*.38,.009],[6,5,4][lod],phase);
      const outward=unit(sub(pts[3],pts[0]));bouquet(pts[3],outward,i*12);
      for(let j=0;j<4;j++){
        const seg=j<2?1:2, initial=mix(pts[seg],pts[seg+1],.18+.61*(j%2)+.08*rr()),d=unit(sub(pts[seg+1],pts[seg]));
        let a=initial,dist=Infinity;
        for(let k=0;k<courbe.length-1;k++){const edge=sub(courbe[k+1],courbe[k]);
          const x=mix(courbe[k],courbe[k+1],clamp(dot(sub(initial,courbe[k]),edge)/dot(edge,edge),0,1));
          const dd=dot(sub(x,initial),sub(x,initial));if(dd<dist){a=x;dist=dd;}}
        const h=unit(cross(d,[0,1,0])),side=j%2?1:-1;
        const b=add(a,add(mul(d,.58+.50*rr()),add(mul(h,side*(.42+.52*rr())),[0,.21+.37*rr(),0])));
        const c=add(b,add(mul(d,.30+.32*rr()),add(mul(h,side*(.22+.25*rr())),[0,-.28-.35*rr(),0])));
        c[1]=clamp(c[1],5.42,11.57);b[1]=Math.min(b[1],11.66);
        if(lod===0||lod===1&&j%2===0)tube(bois,[a,b,c],[rad*.29,rad*.13,.0045],[4,4][lod],rr()*TAU);
        else rr();
        bouquet(c,unit(sub(c,a)),i*12+j+1);if(lod===0)bouquet(b,unit(sub(b,a)),i*12+j+5);
      }
    });
    // Rejet terminal : 12 m visés, même port général aux trois distances.
    bouquet(trans([-.45,11.57,-4.02]),unit([.08,1,-.13]),999);
    const nb=[14,4,1][lod];
    for(let i=0;i<bouquets.length;i++){const {c,d,id}=bouquets[i], rr=tir(6,id),[u,v]=frame(d);
      if(lod===2&&id!==999&&id%12!==0&&id%12!==1&&id%12!==2&&!(id%12===3&&Math.floor(id/12)%3===0))continue;
      for(let j=0;j<nb;j++){
        const az=rr()*TAU, rradius=Math.sqrt(rr()), z=.10+.58*rr();
        const tangent=add(mul(u,Math.cos(az)),mul(v,Math.sin(az)));
        const radial=unit(add(mul(d,.36+.65*rr()),mul(tangent,.42+.80*rr())));
        const radius=[.65,.80,.97][lod]*(.65+.65*rr());
        const centre=add(c,add(mul(d,z*.65),mul(tangent,radius*rradius)));
        const len=([.43,.74,1.12][lod])*(.75+.55*rr()),width=len*(.59+.22*rr()),tw=rr()*TAU,hang=.20+.66*rr();
        const chance=rr(), teinte=rr();
        if(hiver&&chance>.075)continue;
        if(saison==='printemps'&&chance>.86)continue;
        centre[1]=clamp(centre[1],5+len*.6,12-len*.6);
        centre[0]+=vent*.09*(centre[1]/12);centre[2]+=vent*.12*(centre[1]/12);
        const k=teinte<.24?0:teinte<.58?1:teinte<.94?2:3;
        leaf(piece('feuilles-'+k,27,couleurs[saison][k]),centre,radial,len,width,tw,hang);
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
