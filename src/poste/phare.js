/* Phare de granit du Nord-Atlantique. Géométrie en mètres ; +x avant, +y haut,
 * +z droite. La pointe culmine à 28 m, le socle et la maison reposent à y=0.
 * Les couleurs sont linéaires. Les vitrages utilisent le poli 1.25 du contrat :
 * ils représentent le verre réfléchissant, sans ajouter de transparence au moteur.
 * Les embruns sont une pose fixe de gouttes et d'écume, sans horloge ni particules.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = Math.PI * 2;
  const add = (a, b) => a.map((v, k) => v + b[k]);
  const sub = (a, b) => a.map((v, k) => v - b[k]);
  const mul = (a, s) => a.map(v => v * s);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / Math.hypot(...a));
  // Variation spatiale fixe, indépendante de l'ordre des appels et du niveau.
  function bruit(i) {
    let h = Math.imul((i | 0) ^ 0x45d9f3b, 0x27d4eb2d);
    h ^= h >>> 15;
    h = Math.imul(h, 0x85ebca6b);
    return (h >>> 0) / 4294967296;
  }
  const rayon = y => 3.08 - (y - 1.18) * .0408;
  const radial = (a, pente = .0408) => unit([Math.cos(a), pente, Math.sin(a)]);
  const polaire = (r, y, a) => [r * Math.cos(a), y, r * Math.sin(a)];

  B.poste['phare'] = {
    creer(options) {
      const bas = !!options && options.niveau === 1;
      const pieces = [], sacs = Object.create(null);
      function piece(nom, mat, couleur) {
        if (!sacs[nom]) {
          sacs[nom] = { nom: 'poste-phare-' + nom, tri: [], mat, couleur: couleur.slice(), groupe: 'phare' };
          pieces.push(sacs[nom]);
        }
        return sacs[nom];
      }
      function triangle(p, a, b, c, na, nb, nc) {
        const face = cross(sub(b, a), sub(c, a));
        if (!na) na = nb = nc = unit(face);
        if (dot(face, add(add(na, nb), nc)) < 0) {
          [b, c] = [c, b]; [nb, nc] = [nc, nb];
        }
        // Chaque appel possède ses sommets ; les résultats restent librement éditables.
        p.tri.push([a.slice(), b.slice(), c.slice(), na.slice(), nb.slice(), nc.slice()]);
      }
      function quad(p, a, b, c, d, n) {
        n = n || unit(cross(sub(b, a), sub(c, a)));
        triangle(p, a, b, c, n, n, n); triangle(p, a, c, d, n, n, n);
      }
      function boite(p, centre, taille) {
        const [x, y, z] = centre, [a, b, c] = taille.map(v => v / 2);
        const v = [[x-a,y-b,z-c],[x+a,y-b,z-c],[x+a,y+b,z-c],[x-a,y+b,z-c],
          [x-a,y-b,z+c],[x+a,y-b,z+c],[x+a,y+b,z+c],[x-a,y+b,z+c]];
        for (const [i,j,k,l,n] of [[0,3,2,1,[0,0,-1]],[4,5,6,7,[0,0,1]],
          [0,4,7,3,[-1,0,0]],[1,2,6,5,[1,0,0]],[0,1,5,4,[0,-1,0]],[3,7,6,2,[0,1,0]]]) {
          quad(p,v[i],v[j],v[k],v[l],n);
        }
      }
      // Profil de révolution fermé. Les angles vifs des moulures restent marqués ;
      // les normales sont analytiques et lissées autour de chaque anneau.
      function tour(p, profil, n, centre = [0,0,0], fermer = true) {
        for (let j = 0; j < profil.length - 1; j++) {
          const [y0,r0] = profil[j], [y1,r1] = profil[j+1];
          const dy = y1-y0, dr = r1-r0;
          for (let i=0; i<n; i++) {
            const a = i*TAU/n, b = (i+1)*TAU/n;
            const A = add(centre,polaire(r0,y0,a)), C = add(centre,polaire(r1,y1,b));
            const D = add(centre,polaire(r1,y1,a)), E = add(centre,polaire(r0,y0,b));
            const na = dy === 0 ? [0,dr>0?-1:1,0] : radial(a,-dr/dy);
            const nb = dy === 0 ? na : radial(b,-dr/dy);
            if (r0 === 0) triangle(p,A,C,D,na,nb,na);
            else if (r1 === 0) triangle(p,A,E,D,na,nb,na);
            else {
              triangle(p,A,E,C,na,nb,nb); triangle(p,A,C,D,na,nb,na);
            }
          }
        }
        if (fermer) for (const [j,ny] of [[0,-1],[profil.length-1,1]]) {
          const [y,r] = profil[j]; if (r === 0) continue;
          for (let i=0; i<n; i++) triangle(p,add(centre,[0,y,0]),
            add(centre,polaire(r,y,i*TAU/n)),add(centre,polaire(r,y,(i+1)*TAU/n)),[0,ny,0],[0,ny,0],[0,ny,0]);
        }
      }
      function tige(p, a, b, r, n = 5) {
        const axe = unit(sub(b,a));
        const u = unit(cross(axe,Math.abs(axe[1])<.9?[0,1,0]:[1,0,0])), v = cross(axe,u);
        const ns = t => add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));
        for (let i=0;i<n;i++) {
          const na=ns(i*TAU/n), nb=ns((i+1)*TAU/n);
          const A=add(a,mul(na,r)), D=add(b,mul(na,r)), E=add(a,mul(nb,r)), C=add(b,mul(nb,r));
          triangle(p,A,E,C,na,nb,nb); triangle(p,A,C,D,na,nb,na);
          triangle(p,a,E,A,mul(axe,-1),mul(axe,-1),mul(axe,-1));
          triangle(p,b,D,C,axe,axe,axe);
        }
      }
      function cercle(p, r, y, ep, n, sections = 3) {
        for(let i=0;i<n;i++) for(let j=0;j<sections;j++) {
          const a=i*TAU/n, b=(i+1)*TAU/n, c=j*TAU/sections, d=(j+1)*TAU/sections;
          const pos=(t,s)=>polaire(r+ep*Math.cos(s),y+ep*Math.sin(s),t);
          const nor=(t,s)=>[Math.cos(t)*Math.cos(s),Math.sin(s),Math.sin(t)*Math.cos(s)];
          triangle(p,pos(a,c),pos(b,c),pos(b,d),nor(a,c),nor(b,c),nor(b,d));
          triangle(p,pos(a,c),pos(b,d),pos(a,d),nor(a,c),nor(b,d),nor(a,d));
        }
      }
      function goutte(p, centre, taille, n = 5) {
        const [rx,ry,rz]=taille;
        const haut=add(centre,[0,ry,0]), basG=add(centre,[0,-ry,0]);
        for(let i=0;i<n;i++) {
          const a=i*TAU/n,b=(i+1)*TAU/n;
          const A=add(centre,[rx*Math.cos(a),0,rz*Math.sin(a)]),C=add(centre,[rx*Math.cos(b),0,rz*Math.sin(b)]);
          const na=unit([Math.cos(a)/rx,0,Math.sin(a)/rz]),nb=unit([Math.cos(b)/rx,0,Math.sin(b)/rz]);
          triangle(p,A,C,haut,na,nb,[0,1,0]); triangle(p,A,basG,C,na,[0,-1,0],nb);
        }
      }

      const pierre = piece('socle-granit',23,[.27,.263,.237]);
      const joints = piece('tour-joints',23,[.145,.146,.131]);
      const corniche = piece('couronnement-granit',23,[.33,.326,.298]);
      const metal = piece('galerie-fer-patine',17,[.041,.052,.054]);
      const cuivre = piece('lanterne-cuivre-oxyde',17,[.067,.106,.096]);
      const granits = Array.from({length:7},(_,i)=>piece('tour-granit-'+i,23,
        [[.29,.286,.265],[.325,.319,.291],[.271,.279,.266],[.36,.349,.32],[.301,.294,.268],[.25,.257,.244],[.338,.333,.314]][i]));
      const ns = bas?12:32;
      tour(pierre,[[0,3.32],[.36,3.32],[.62,3.17],[1.18,3.10]],ns);
      tour(bas?granits[1]:joints,[[1.16,rayon(1.16)-(bas?0:.085)],[21.72,rayon(21.72)-(bas?0:.085)]],ns);

      if (!bas) {
        // Assises décalées, joints en creux, huit sommets ébréchés par pierre.
        // Le fond est le fût fermé : aucune répétition d'un pavé volumique caché.
        const rangees=32, colonnes=16, hauteur=(21.68-1.18)/rangees;
        for(let j=0;j<rangees;j++) for(let i=0;i<colonnes;i++) {
          const id=j*colonnes+i, decal=(j%2)*.5;
          const bord=k=>(k+decal+.10*(bruit(j*121+(k%colonnes))-.5))*TAU/colonnes;
          const a=bord(i)+.0045,b=bord(i+1)-.0045;
          const y0=1.18+j*hauteur+.015,y1=1.18+(j+1)*hauteur-.015;
          const cassure=.014+.018*bruit(id+871), ca=.013;
          const bordure=[[a+ca,y0],[b-ca,y0],[b,y0+cassure],[b,y1-cassure],
            [b-ca,y1],[a+ca,y1],[a,y1-cassure],[a,y0+cassure]];
          const am=(a+b)/2,ym=(y0+y1)/2;
          const bomb=.008+.014*bruit(id+211), centre=polaire(rayon(ym)+bomb,ym,am);
          const p=granits[Math.floor(bruit(id+919)*granits.length)];
          for(let k=0;k<8;k++) {
            const [aa,ya]=bordure[k], [ab,yb]=bordure[(k+1)%8];
            triangle(p,centre,polaire(rayon(ya)-.005,ya,aa),polaire(rayon(yb)-.005,yb,ab),radial(am),radial(aa),radial(ab));
          }
        }
      }
      // Galerie portée par une corniche de granit à doucine, à 23,16 m.
      const profil = bas ? [[21.62,2.25],[22.75,3.15],[23.16,3.24]] :
        [[21.62,2.25],[21.82,2.37],[22.00,2.48],[22.18,2.55],[22.43,2.85],[22.70,3.12],[22.91,3.12],[23.02,3.24],[23.16,3.24]];
      tour(corniche,profil,bas?12:24);
      if (!bas) {
        for(let i=0;i<12;i++) {
          const a=i*TAU/12;
          tige(corniche,polaire(2.28,21.64,a),polaire(2.92,22.72,a),.11,4);
        }
      }
      for (const y of [23.68,24.24]) cercle(metal,3.075,y,.034,bas?12:32);
      for(let i=0;i<(bas?6:16);i++) {
        const a=i*TAU/(bas?6:16);
        tige(metal,polaire(3.075,23.16,a),polaire(3.075,24.27,a),.034,bas?3:5);
      }

      // Lanterne polygonale : soubassement, allèges, montants et toit cuivre.
      const nlan = bas?8:12;
      tour(metal,[[23.16,1.79],[23.58,1.79]],nlan);
      const verres = [piece('lanterne-vitrage-ciel',1.25,[.13,.205,.226]),
        piece('lanterne-vitrage-gris',1.25,[.10,.146,.156]),piece('lanterne-vitrage-reflet',1.25,[.225,.279,.284])];
      for(let i=0;i<nlan;i++) {
        const a=i*TAU/nlan,b=(i+1)*TAU/nlan,am=(a+b)/2;
        const p=verres[i%3];
        quad(p,polaire(1.755,23.56,a),polaire(1.755,23.56,b),polaire(1.755,25.96,b),polaire(1.755,25.96,a),radial(am,0));
        tige(metal,polaire(1.78,23.53,a),polaire(1.78,26.01,a),.047,bas?3:4);
      }
      tour(metal,[[25.92,1.81],[26.04,1.81]],nlan);
      if(!bas) {
        cercle(metal,1.774,24.75,.026,24,3);
        const reflets=piece('lanterne-reflets-fins',1.25,[.31,.375,.385]);
        for(let i=0;i<nlan;i++) {
          const a=i*TAU/nlan+.048,b=a+.022,am=(a+b)/2;
          quad(reflets,polaire(1.766,23.66,a),polaire(1.766,23.66,b),polaire(1.766,25.81,b),polaire(1.766,25.81,a),radial(am,0));
        }
      }
      tour(cuivre,bas?[[26.03,2.05],[26.15,2.05],[27.2,.15]]:
        [[26.03,2.05],[26.14,2.05],[26.40,1.79],[26.73,1.24],[27.10,.34],[27.20,.15]],bas?12:32);
      tour(metal,[[27.2,.15],[27.47,.15],[27.55,.09]],bas?6:12);
      tige(metal,[0,27.47,0],[0,28,0],.022,bas?3:6);
      if(!bas) {
        const agrafes=piece('lanterne-joints-cuivre',17,[.043,.077,.068]);
        const toit=[[26.14,2.061],[26.40,1.801],[26.73,1.251],[27.10,.351],[27.20,.161]];
        for(let i=0;i<8;i++) for(let j=0;j<toit.length-1;j++) {
          const a=i*TAU/8-.006,b=a+.012,[ya,ra]=toit[j],[yb,rb]=toit[j+1];
          quad(agrafes,polaire(ra,ya,a),polaire(ra,ya,b),polaire(rb,yb,b),polaire(rb,yb,a),radial((a+b)/2,-(rb-ra)/(yb-ya)));
        }
      }

      // Maison attenante à l'arrière : pignon bas, ardoises et encadrements granit.
      const enduit=piece('maison-enduit-use',23,[.50,.487,.431]);
      const granitMaison=piece('maison-chainages',23,[.30,.302,.281]);
      const menuiserie=piece('maison-menuiserie',17,[.066,.091,.087]);
      const fenetre=piece('maison-vitrages',1.25,[.07,.116,.131]);
      const ardoise=piece('maison-toit-ardoise',23,[.067,.082,.093]);
      boite(granitMaison,[-6.02,.27,0],[7.56,.54,5.32]);
      boite(enduit,[-6.02,2.15,0],[7.44,3.76,5.18]);
      const x0=-9.93,x1=-2.11,yb=3.98,yt=6.01,z0=-2.86,z1=2.86;
      quad(ardoise,[x0,yb,z0],[x1,yb,z0],[x1,yt,0],[x0,yt,0],unit([0,2.86,-(yt-yb)]));
      quad(ardoise,[x0,yt,0],[x1,yt,0],[x1,yb,z1],[x0,yb,z1],unit([0,2.86,yt-yb]));
      quad(ardoise,[x0,yb,z1],[x1,yb,z1],[x1,yb,z0],[x0,yb,z0],[0,-1,0]);
      for(const [x,nx] of [[x0,-1],[x1,1]]) triangle(enduit,[x,yb,z0],[x,yb,z1],[x,yt,0],[nx,0,0],[nx,0,0],[nx,0,0]);
      boite(granitMaison,[-8.37,5.66,.25],[.64,2.22,.72]);
      boite(ardoise,[-8.37,6.81,.25],[.81,.16,.87]);
      // Façades latérales : vitrages en retrait des quatre montants.
      for (const s of [-1,1]) for(const x of [-7.86,-4.76]) {
        const z=s*2.604;
        quad(fenetre,[x-.51,1.48,z],[x+.51,1.48,z],[x+.51,2.94,z],[x-.51,2.94,z],[0,0,s]);
        if(!bas) {
          for(const dx of [-.61,.61]) boite(granitMaison,[x+dx,2.21,s*2.65],[.19,1.75,.22]);
          for(const y of [1.38,3.04]) boite(granitMaison,[x,y,s*2.66],[1.42,.19,.28]);
          boite(menuiserie,[x,2.21,s*2.625],[.045,1.46,.045]);
          boite(menuiserie,[x,2.18,s*2.625],[1.02,.043,.045]);
        }
      }
      boite(menuiserie,[-9.755,1.40,0],[.045,2.27,1.05]);
      boite(granitMaison,[-9.99,.16,0],[.60,.32,1.50]);
      if(!bas) {
        for(const z of [-.65,.65]) boite(granitMaison,[-9.79,1.50,z],[.18,2.48,.21]);
        boite(granitMaison,[-9.79,2.81,0],[.22,.20,1.51]);
        const ferrure=piece('maison-ferrures',1.125,[.18,.19,.18]);
        tige(ferrure,[-9.80,1.14,.33],[-9.80,1.37,.33],.025,5);
        for(let j=0;j<7;j++) for(const s of [-1,1]) {
          const longueur=j%2?.55:.32;
          boite(granitMaison,[-9.79+longueur/2,.70+j*.46,s*2.465],[longueur,.34,.31]);
        }
        const tuiles=Array.from({length:4},(_,i)=>piece('maison-ardoises-'+i,23,
          [[.060,.073,.085],[.069,.083,.096],[.054,.067,.078],[.075,.088,.100]][i]));
        const rangees=10, colonnes=18;
        for(const s of [-1,1]) for(let j=0;j<rangees;j++) for(let i=0;i<=colonnes;i++) {
          const decal=(j%2)*.5;
          const u0=Math.max(0,(i-decal)/colonnes),u1=Math.min(1,(i+1-decal)/colonnes);
          if(u1<=u0) continue;
          const v0=j/rangees,v1=(j+1)/rangees;
          const a=x0+.04+(x1-x0-.08)*u0,b=x0+.04+(x1-x0-.08)*u1-.007;
          const toit=(x,t)=>[x,yt-(yt-yb)*t+.016+(t-v0)*.14,s*2.86*t];
          quad(tuiles[Math.floor(bruit(i+j*71+(s+1)*101)*4)],toit(a,v0),toit(b,v0),toit(b,v1-.004),toit(a,v1-.004),unit([0,2.86,s*(yt-yb-.14)]));
        }
        tige(ardoise,[x0,yt+.025,0],[x1,yt+.025,0],.09,6);
        for(const s of [-1,1]) {
          tige(metal,[x0,3.94,s*2.88],[x1,3.94,s*2.88],.055,5);
          tige(metal,[-9.66,.30,s*2.72],[-9.66,3.94,s*2.72],.041,5);
        }
        const ruissellement=piece('maison-ruissellement',23,[.367,.365,.316]);
        for(const s of [-1,1]) for(const x of [-7.86,-4.76]) for(const dx of [-.53,.53]) {
          const z=s*2.593,xx=x+dx,fin=.82+.17*bruit(Math.round((x+10)*100)+s+dx*100);
          triangle(ruissellement,[xx-.028,1.38,z],[xx+.028,1.38,z],[xx+.012,fin,z],[0,0,s],[0,0,s],[0,0,s]);
        }
      }

      // Fenêtres étroites du fût : appuis et tableaux suivent son fruit.
      for(const [y,a] of [[4.8,0],[9.7,.32],[14.7,-.20],[19.4,.15]]) {
        const w=bas?.105:.115;
        const rb=rayon(y-.68)+.075,rh=rayon(y+.68)+.075;
        const n=radial(a,0),p=fenetre;
        quad(p,polaire(rb,y-.68,a-w),polaire(rb,y-.68,a+w),polaire(rh,y+.68,a+w),polaire(rh,y+.68,a-w),n);
        if(!bas) {
          const cadre=piece('tour-encadrements',23,[.38,.372,.344]);
          for(const aa of [a-w-.025,a+w+.025]) tige(cadre,polaire(rayon(y-.76)+.09,y-.76,aa),polaire(rayon(y+.76)+.09,y+.76,aa),.067,4);
          for(const yy of [y-.77,y+.77]) tige(cadre,polaire(rayon(yy)+.09,yy,a-w-.03),polaire(rayon(yy)+.09,yy,a+w+.03),.078,4);
        }
      }
      if(!bas) {
        const humide=piece('tour-humidite',23,[.146,.167,.139]);
        const lichen=piece('socle-lichen',23,[.32,.335,.207]);
        for(let i=0;i<48;i++) {
          const a=bruit(9000+i)*TAU, y=.63+bruit(8000+i)*3.2;
          // Des îlots discrets, non des bandes continues autour du fût.
          const r=y<1.18?3.13:rayon(y)+.028, w=.012+.015*bruit(i+712);
          const h=.025+.10*bruit(i+53),p=i%3?humide:lichen;
          triangle(p,polaire(r,y-h,a-w),polaire(r+.003,y-h*.25,a+w),polaire(r,y+h,a),radial(a-w),radial(a+w),radial(a));
        }
      }

      const ecume=piece('embruns-ecume',7,[.60,.665,.663]);
      const eau=piece('embruns-gouttes',1.25,[.295,.398,.424]);
      const rocher=piece('pied-roches-humides',23,[.093,.111,.108]);
      for(let i=0;i<(bas?3:7);i++) {
        const a=-.91+(i%3)*.74+.23*(bruit(i+424)-.5),r=3.36+.32*bruit(i+21);
        const c=polaire(r,.16,a);
        const largeur=.45+.23*bruit(843+i);
        goutte(rocher,c,[largeur,.16,.31+.09*bruit(517+i)],bas?4:6);
        goutte(ecume,add(c,[-.03,.15,.07]),[largeur*.75,.023,.16],bas?3:5);
      }
      // Gouttelettes séparées sur trois arcs rabattus par le vent, jamais une paroi.
      for(let i=0;i<(bas?3:26);i++) {
        const gerbe=i%3,t=bas?.44+.13*bruit(i+93):(Math.floor(i/3)+.2+.65*bruit(i+763))/9;
        const a=-.91+gerbe*.74+.12*(bruit(i+640)-.5)+.05*t;
        const r=3.47+.69*t,y=.28+(1.15-gerbe*.16)*4*t*(1-t)+.13*bruit(1500+i);
        const c=polaire(r,y,a),s=.035+.035*bruit(640+i);
        goutte(i%3?eau:ecume,c,[s,.10+bruit(923+i)*.10,s*.70],bas?3:4);
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
