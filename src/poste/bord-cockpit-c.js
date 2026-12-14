(function(B){'use strict';B.poste=B.poste||{};
  // Lèvre emboutie de monoplace, ouverture arrière. x avant, y haut, z droite.
  const NOM='bord-cockpit-c', T=2.4, TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function tirage(s){s=Math.imul(s^(s>>>16),0x7feb352d);s=Math.imul(s^(s>>>15),0x846ca68b);return ((s^(s>>>16))>>>0)/4294967296;}
  // Normales par angle, indépendantes de la diagonale. Les coupes aux extrémités
  // et les flancs très aigus ne contaminent pas les reflets du panneau.
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]), fn=[];
    for(const t of f){
      const a=p[t[0]],b=p[t[1]],c=p[t[2]],w=unit(cross(sub(b,a),sub(c,a)));fn.push(w);
      for(let j=0;j<3;j++){
        const i=t[j],u=sub(p[t[(j+1)%3]],p[i]),v=sub(p[t[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(w,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const ns=n.map(unit);
    f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(ns[j],fn[i])>.015?ns[j]:fn[i])]));
  }
  // Profil horaire en (dehors, hauteur). Les deux demi-profils sont appariés
  // pour refermer exactement la tôle à ses coupes, sans éventail concave.
  function sweep(piece,rows,paire){
    const m=rows[0].length,k=rows.length,p=rows.flat(),f=[];
    for(let i=0;i<k-1;i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=(i+1)*m+j,c=(i+1)*m+(j+1)%m,d=i*m+(j+1)%m;
      f.push([a,b,c],[a,c,d]);
    }
    for(const end of [0,k-1]){
      const start=p.length;p.push(...rows[end]);
      const cap=[];
      if(paire){for(let j=0;j<m/2-1;j++)cap.push([j,j+1,m-2-j],[j,m-2-j,m-1-j]);}
      else for(let j=1;j<m-1;j++)cap.push([0,j,j+1]);
      for(const q of cap)f.push((end?q.slice().reverse():q).map(j=>start+j));
    }
    mesh(piece,p,f);
  }
  const HAUT=[[0,-.018],[-.003,-.008],[0,.003],[.009,.010],[.024,.011],[.050,.008],[.085,.001],[.120,-.014],[.145,-.034],[.150,-.060]];
  const BAS=[[.005,-.024],[.004,-.009],[.007,-.001],[.014,.002],[.028,.002],[.052,-.001],[.085,-.009],[.116,-.024],[.138,-.043],[.145,-.067]];
  const HAUT1=[[0,-.018],[.024,.011],[.085,.001],[.150,-.058]], BAS1=[[.005,-.024],[.028,.002],[.085,-.009],[.143,-.067]];
  function repere(t){
    const c=Math.cos(t),s=Math.sin(t),n=unit([c/.54,0,s/.34]);
    const h=.067+.170*(c-Math.cos(T))/(1-Math.cos(T));
    return {p:[-.04+.54*c,h,.34*s],n,w:.90+.10*(1+c)/2+.34*Math.max(0,c)**4, couronne:Math.max(0,c)**4};
  }
  function pos(r,d,y){
    const bossage=.055*r.couronne*Math.sin(Math.PI*Math.max(0,d)/.18);
    return add(r.p,add(mul(r.n,d*r.w),[0,y+bossage,0]));
  }
  // Rivets à tête fraisée : disque légèrement bombé, chant immergé, pas de
  // tiges flottantes. Les centres suivent les vrais triangles du panneau.
  function rivet(piece,p,n,r,loin){
    const u=unit(cross([0,0,1],n)),v=cross(n,u),m=loin?5:9;
    const pts=[add(p,mul(n,.00085)),add(p,mul(n,-.0022))],f=[];
    const anneaux=loin?[[1,.00020]]:[[.70,.00072],[1,.00015],[.78,-.0020]];
    for(const [rr,h] of anneaux)for(let i=0;i<m;i++){
      const t=TAU*i/m,d=add(mul(u,r*rr*Math.cos(t)),mul(v,r*rr*Math.sin(t)));
      pts.push(add(p,add(d,mul(n,h))));
    }
    for(let i=0;i<m;i++){
      const a=2+i,b=2+(i+1)%m;
      f.push([0,a,b]);
      for(let j=0;j<anneaux.length-1;j++){
        const x=a+j*m,y=b+j*m;
        f.push([x,x+m,y+m],[x,y+m,y]);
      }
      const k=(anneaux.length-1)*m;f.push([1,b+k,a+k]);
    }
    mesh(piece,pts,f);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1.35,souplesse:0,rayon:.75,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
    const N=loin?18:48,haut=loin?HAUT1:HAUT,bas=loin?BAS1:BAS;
    const pieces=[],piece=(suffix,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+suffix,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const rouge=piece('coque',16,[.42,.022,.016]);
    const rs=Array.from({length:N+1},(_,i)=>repere(T*(2*i/N-1)));
    const rows=rs.map(r=>haut.concat(bas.slice().reverse()).map(q=>pos(r,...q)));
    sweep(rouge,rows,true);
    const creme=piece('bande-creme',16,[.72,.62,.50]);
    function surface(i,d){let j=loin?1:4;while(j<haut.length-2&&d>haut[j+1][0])j++;return mix(rows[i][j],rows[i][j+1],(d-haut[j][0])/(haut[j+1][0]-haut[j][0]));}
    // Les deux bandes latérales suivent les plis réels de la coque et laissent
    // la calotte centrale rouge. Film peint de 1,4 mm de relief aux chants.
    const deb=loin?2:5,fin=loin?7:18;
    for(const [a,b] of [[deb,fin],[N-fin,N-deb]]){
      const bandes=[];
      for(let i=a;i<=b;i++){
        const ds=loin?[.043,.085,.126]:[.050,.052,.085,.118,.120];
        const sup=ds.map((d,j)=>add(surface(i,d),[0,loin?.0024:(j===0||j===ds.length-1?.0007:.0014),0]));
        const inf=ds.map(d=>add(surface(i,d),[0,-.0012,0])).reverse();
        bandes.push(sup.concat(inf));
      }
      sweep(creme,bandes,true);
    }
    const rivets=piece('rivets-affleurants',1.125,[.115,.098,.082]);
    // D=33 mm sur le rebord, avant la peinture crème. Échantillonnage de la
    // facette porteuse, y compris au niveau 1, pour garantir l'affleurement.
    const d=.033,j=loin?1:4,v=(d-haut[j][0])/(haut[j+1][0]-haut[j][0]);
    for(let k=0;k<24;k++){
      const q=.65+(N-1.30)*(k+.5)/24,i=Math.floor(q),u=q-i;
      const a=rows[i][j],b=rows[i+1][j],c=rows[i+1][j+1],e=rows[i][j+1];
      const p=u>=v?add(add(mul(a,1-u),mul(b,u-v)),mul(c,v)):add(add(mul(a,1-v),mul(c,u)),mul(e,v-u));
      const n=unit(u>=v?cross(sub(b,a),sub(c,a)):cross(sub(c,a),sub(e,a)));
      rivet(rivets,p,n,.0050+.00025*tirage(g^Math.imul(k+1,0x9e3779b1)),loin);
    }
    if(!loin){
      // Joint étroit sous le retour roulé, pas un gros boudin de protection.
      const joint=piece('joint-interieur',7.25,[.025,.023,.021]);
      sweep(joint,rs.map(r=>Array.from({length:6},(_,j)=>{const a=TAU*j/6;return pos(r,.004+.0055*Math.cos(a),-.021-.0045*Math.sin(a));})),false);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
