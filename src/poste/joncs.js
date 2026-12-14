(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI, OR=[0,-1,0], HAUT=[0,1,0];
  const palettes={
    printemps:[[.038,.108,.029],[.052,.137,.037],[.026,.080,.025]],
    ete:[[.024,.071,.020],[.036,.094,.026],[.018,.052,.018]],
    automne:[[.028,.067,.020],[.045,.090,.027],[.017,.043,.015]],
    hiver:[[.038,.052,.023],[.055,.065,.028],[.026,.039,.020]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const croix=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  function entier(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let n=2166136261;for(let i=0;i<g.length;i++)n=Math.imul(n^g.charCodeAt(i),16777619);return n>>>0;}
    return 64;
  }
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Anneaux horizontaux : le pied ne traverse jamais y=0. Normales de flanc
  // moyennées entre triangles, bouchons plans avec un pli net et volume fermé.
  function tube(piece,centres,rayons,n,phase,bout){
    const p=[],f=[],acc=[];
    for(let k=0;k<centres.length;k++)for(let j=0;j<n;j++){
      const a=phase+j*TAU/n,c=centres[k],r=rayons[k];
      p.push([c[0]+r*Math.cos(a),c[1],c[2]+r*Math.sin(a)]);acc.push([0,0,0]);
    }
    for(let k=0;k<centres.length-1;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n;f.push([a,a+n,b],[b,a+n,b+n]);
    }
    const dernier=(centres.length-1)*n;
    if(bout){const t=p.length;p.push(bout);acc.push([0,0,0]);for(let j=0;j<n;j++)f.push([dernier+j,t,dernier+(j+1)%n]);}
    for(const [a,b,c] of f){const normal=unit(croix(sub(p[b],p[a]),sub(p[c],p[a])));for(const i of [a,b,c])for(let k=0;k<3;k++)acc[i][k]+=normal[k];}
    const ns=acc.map(unit);if(bout)ns[ns.length-1]=unit(sub(bout,centres[centres.length-1]));
    // Une pointe très oblique peut rendre la moyenne hors de son cône de
    // normales. Le radial du cercle horizontal reste du bon côté de ses faces.
    for(const [a,b,c] of f){const fn=unit(croix(sub(p[b],p[a]),sub(p[c],p[a])));
      for(const i of [a,b,c])if(i<centres.length*n&&fn.reduce((s,v,k)=>s+v*ns[i][k],0)<=1e-7){
        const t=phase+(i%n)*TAU/n;ns[i]=[Math.cos(t),0,Math.sin(t)];
      }
    }
    for(const [a,b,c] of f)piece.tri.push([p[a],p[b],p[c],ns[a],ns[b],ns[c]]);
    for(let j=1;j<n-1;j++){
      piece.tri.push([p[0],p[j],p[j+1],OR.slice(),OR.slice(),OR.slice()]);
      if(!bout)piece.tri.push([p[dernier],p[dernier+j+1],p[dernier+j],HAUT.slice(),HAUT.slice(),HAUT.slice()]);
    }
  }
  B.poste['joncs']={
    placement:{recul:[.4,2.4],pas:1.15,souplesse:.52,rayon:.66,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},g=entier(o.graine),loin=o.niveau===1;
      const saison=Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne';
      const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const couleurs={vert0:palettes[saison][0],vert1:palettes[saison][1],vert2:palettes[saison][2],
        sec0:[.18,.119,.047],sec1:[.111,.075,.031],paille:[.23,.155,.066],
        gaine:[.105,.060,.025],graine:[.092,.047,.021],mort0:[.101,.065,.028],mort1:[.145,.093,.037]};
      const pieces=[],parNom=Object.create(null);
      function piece(nom){if(!parNom[nom]){const p={nom:'poste-joncs-'+nom,tri:[],mat:27,couleur:couleurs[nom].slice(),groupe:'joncs'};parNom[nom]=p;pieces.push(p);}return parNom[nom];}
      // Trois noyaux serrés et décalés, ni grille ni hérisson radial parfait.
      const noyaux=[[-.105,-.069],[.106,-.044],[.008,.096]];
      for(let i=0;i<54;i++){
        const j=i%18,k=Math.floor(i/18),r=alea(g^Math.imul(i+1,0x85ebca6b));
        const az=j*2.39996323+k*1.63+(r()-.5)*.8,rad=.061*Math.sqrt((j+.4)/18);
        const x=noyaux[k][0]+rad*Math.cos(az),z=noyaux[k][1]+rad*Math.sin(az);
        const h=j===0&&k===0?.9:(.38+.50*Math.pow(r(),.65))*(1-.23*j/18);
        const a=az+(r()-.5)*1.15,ecart=.019+.28*Math.pow(j/17,.8)*(.5+.5*r());
        const dx=ecart*Math.cos(a),dz=ecart*Math.sin(a),ond=(r()-.5)*.070;
        const rayon=.0026+.0018*r(),phase=r()*TAU,choix=r();
        const sec=choix<(saison==='hiver'?.39:saison==='automne'?.12:saison==='ete'?.05:.025);
        const part=saison==='printemps'?.035:saison==='ete'?.065:saison==='hiver'?.19:.115;
        const limite=1-part*(.55+.9*r());
        const point=t=>[x+dx*t*t+ond*Math.sin(Math.PI*t)+.06*vent*t*t,h*t,z+dz*t*t];
        if(loin&&j%3!==0)continue;
        const vert=piece(sec?'mort'+i%2:'vert'+(j+k)%3),pointe=piece((j+k)%3?'sec0':'paille');
        const e=loin?1.7:1,n=loin?3:5;
        const base=point(0),haut=point(limite),milieu=point(limite*.51);
        if(!loin&&j%6===0)tube(vert,[base,point(limite*.30),point(limite*.65),haut],[rayon,rayon*.94,rayon*.79,rayon*.53],n,phase);
        else tube(vert,loin?[base,haut]:[base,milieu,haut],loin?[rayon*e,rayon*.53*e]:[rayon,rayon*.88,rayon*.53],n,phase);
        // Petit fuseau terminal sec, exactement dans l'axe du jonc, sans feuille plate.
        if(!loin&&j%6===3)tube(pointe,[haut,point(limite+.52*(1-limite))],[rayon*.53,rayon*.36],n,phase,point(1));
        else tube(pointe,[haut],[rayon*.53*e],n,phase,point(1));
        if(loin)continue;
        if(j%3===0){
          const l=.13+.12*r(), b=point(0),t=point(l);
          tube(piece('gaine'),[b],[rayon*1.9],4,phase+.3,t);
        }
        // Quelques épillets bruns discrets, latéraux (jamais de quenouille).
        if((saison==='ete'||saison==='automne')&&j%6===1){
          const p=point(.79),az2=phase+1.6;
          const q=[p[0]+.008*Math.cos(az2),p[1]+.007,p[2]+.008*Math.sin(az2)];
          tube(piece('graine'),[q],[.0042],3,phase,[q[0]+.003*Math.cos(az2),q[1]+.014,q[2]+.003*Math.sin(az2)]);
          tube(piece('graine'),[p],[.0035],3,phase,q);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
