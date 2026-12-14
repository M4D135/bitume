/* BITUME — travée sidérurgique autonome. Repère : x avant, y haut, z droite.
 * Emprise 12 × 14 m, sol y=0, faîtage 9,55 m. Entrées ouvertes sur ±x.
 * Les couleurs sont linéaires. Les surfaces courbes portent des normales
 * analytiques lissées ; les arêtes de maçonnerie et de tôlerie restent franches.
 * Le contrat ne comporte pas de verre transmissif : les fragments de verrière
 * utilisent l'alu poli teinté (1.25), séparés par de véritables ouvertures.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / Math.hypot(...a));
  const mix = (a, b, t) => add(mul(a, 1 - t), mul(b, t));
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];

  B.poste['halle-forge'] = {
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const loin = Number.isFinite(o.niveau) && o.niveau >= 1;
      const graine = Number.isFinite(o.graine) ? Math.trunc(o.graine) >>> 0 : 47;
      const pieces = [], lots = Object.create(null);
      // Hachage par élément : les trous ne changent pas en changeant de LOD.
      function hasard(i, sel = 0) {
        let a = (graine ^ Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(sel + 7, 0x85ebca6b)) >>> 0;
        a = Math.imul(a ^ (a >>> 16), 0x7feb352d);
        a = Math.imul(a ^ (a >>> 15), 0x846ca68b);
        return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
      }
      function lot(nom, mat, couleur) {
        if (!lots[nom]) {
          lots[nom] = { nom: 'poste-halle-forge-' + nom, tri: [], mat, couleur: couleur.slice(), groupe: 'halle-forge' };
          pieces.push(lots[nom]);
        }
        return lots[nom];
      }
      const beton = lot('dalle-et-socles', 23, [0.105, 0.102, 0.089]);
      const mortier = lot('joints-noircis', 23, [0.041, 0.033, 0.026]);
      const acier = lot('poutrelles', 17, [0.042, 0.050, 0.048]);
      const rive = lot('ferrements', 1.125, [0.080, 0.071, 0.057]);
      const rouille = lot('oxydation', 18.125, [0.135, 0.048, 0.018]);
      const suie = lot('suie', 7, [0.016, 0.018, 0.016]);
      const verre = [
        lot('verriere-fumee', 1.25, [0.095, 0.140, 0.145]),
        lot('verriere-poussiere', 1.25, [0.150, 0.180, 0.166]),
        lot('verriere-ardoise', 1.25, [0.059, 0.092, 0.105])
      ];
      const brique = Array.from({ length: 7 }, (_, i) => {
        const k = 0.72 + i * 0.075;
        return lot('briques-' + i, 23, [0.110 * k, 0.046 * k, 0.026 * k]);
      });
      const tole = [
        lot('toiture-charbon', 17, [0.048, 0.058, 0.057]),
        lot('toiture-patinee', 17, [0.053, 0.059, 0.052]),
        lot('toiture-oxydee', 18.125, [0.063, 0.048, 0.035])
      ];

      function triangle(p, a, b, c, na, nb, nc) {
        const n = cross(sub(b, a), sub(c, a));
        if (!na) na = nb = nc = unit(n);
        if (dot(n, add(add(na, nb), nc)) < 0) {
          [b, c] = [c, b]; [nb, nc] = [nc, nb];
        }
        // Copies propres à chaque sommet : aucun état retourné n'est partagé.
        p.tri.push([a.slice(), b.slice(), c.slice(), na.slice(), nb.slice(), nc.slice()]);
      }
      function face(p, a, b, c, n) { triangle(p, a, b, c, n, n, n); }
      function quad(p, a, b, c, d, n) {
        face(p, a, b, c, n); face(p, a, c, d, n);
      }
      function boite(p, centre, taille, u = X, v = Y, w = Z, bouts = true) {
        const q = (i, j, k) => add(centre, add(add(mul(u, i * taille[0] / 2), mul(v, j * taille[1] / 2)), mul(w, k * taille[2] / 2)));
        for (const s of [-1, 1]) {
          if(bouts) quad(p, q(s,-1,-1), q(s,1,-1), q(s,1,1), q(s,-1,1), mul(u,s));
          quad(p, q(-1,s,-1), q(1,s,-1), q(1,s,1), q(-1,s,1), mul(v,s));
          quad(p, q(-1,-1,s), q(1,-1,s), q(1,1,s), q(-1,1,s), mul(w,s));
        }
      }
      function repere(a, b) {
        const t = unit(sub(b,a));
        const u = unit(cross(t, Math.abs(t[1]) > 0.9 ? Z : Y));
        return [t, u, unit(cross(t,u))];
      }
      function barre(p, a, b, largeur, epaisseur = largeur) {
        const [t,u,v] = repere(a,b);
        boite(p, mix(a,b,0.5), [Math.hypot(...sub(b,a)),largeur,epaisseur], t,u,v,!loin);
      }
      // Fer plat lointain : deux faces espacées, extrémités sous les assemblages.
      function plat(p, a, b, largeur, normal) {
        const u = mul(unit(cross(sub(b,a),normal)),largeur/2);
        for (const s of [-1,1]) {
          const d = mul(normal,s * 0.006);
          quad(p,add(sub(a,u),d),add(add(a,u),d),add(add(b,u),d),add(sub(b,u),d),mul(normal,s));
        }
      }
      function poutre(a,b,largeur,hauteur) {
        const [t,u,v] = repere(a,b), c = mix(a,b,0.5), l = Math.hypot(...sub(b,a));
        if (loin) { boite(acier,c,[l,largeur,hauteur],t,u,v,false); return; }
        const e = 0.035;
        boite(acier,c,[l,e,hauteur-2*e],t,u,v);
        for(const s of [-1,1]) boite(acier,add(c,mul(v,s*(hauteur-e)/2)),[l,largeur,e],t,u,v);
      }
      function plaque(p, polygone, normal, epaisseur = 0.018, bords = true) {
        const haut = polygone.map(a => add(a,mul(normal,epaisseur/2)));
        const bas = polygone.map(a => sub(a,mul(normal,epaisseur/2)));
        for(let i=1;i<polygone.length-1;i++) {
          face(p,haut[0],haut[i],haut[i+1],normal);
          face(p,bas[0],bas[i],bas[i+1],mul(normal,-1));
        }
        if (bords) {
          const c = mul(polygone.reduce(add,[0,0,0]),1/polygone.length);
          for(let i=0;i<polygone.length;i++) {
            const j=(i+1)%polygone.length;
            let n=unit(cross(sub(polygone[j],polygone[i]),normal));
            if(dot(n,sub(mix(polygone[i],polygone[j],0.5),c))<0) n=mul(n,-1);
            quad(p,haut[i],haut[j],bas[j],bas[i],n);
          }
        }
      }
      function tube(p, chemin, rayon, segments, ferme = true) {
        const dernier=chemin.length-1;
        const boucle=!ferme && Math.hypot(...sub(chemin[0],chemin[dernier]))<1e-8;
        const tangentes=chemin.map((a,i)=>boucle&&(i===0||i===dernier)
          ? unit(sub(chemin[1],chemin[dernier-1]))
          : unit(sub(chemin[Math.min(dernier,i+1)],chemin[Math.max(0,i-1)])));
        // Transport continu du repère : aucun changement d'axe dans un coude.
        const cadres=[];
        for(let i=0;i<chemin.length;i++) {
          const t=tangentes[i];
          if(boucle&&i===dernier) { cadres.push(cadres[0]); continue; }
          const precedent=i?cadres[i-1][1]:cross(t,Math.abs(dot(t,Z))>0.9?Y:Z);
          const u=unit(sub(precedent,mul(t,dot(precedent,t))));
          cadres.push([t,u,unit(cross(t,u))]);
        }
        const normales=cadres.map(([,u,v])=>Array.from({length:segments},(_,j)=>add(mul(u,Math.cos(j*2*Math.PI/segments)),mul(v,Math.sin(j*2*Math.PI/segments)))));
        const anneaux=chemin.map((a,i)=>normales[i].map(n=>add(a,mul(n,rayon))));
        for(let i=0;i<chemin.length-1;i++) for(let j=0;j<segments;j++) {
          const k=(j+1)%segments, a=anneaux[i][j], b=anneaux[i][k], c=anneaux[i+1][k], d=anneaux[i+1][j];
          triangle(p,a,b,c,normales[i][j],normales[i][k],normales[i+1][k]);
          triangle(p,a,c,d,normales[i][j],normales[i+1][k],normales[i+1][j]);
        }
        if(ferme) for(const i of [0,chemin.length-1]) for(let j=0;j<segments;j++) {
          face(p,chemin[i],anneaux[i][j],anneaux[i][(j+1)%segments],mul(cadres[i][0],i===0?-1:1));
        }
      }
      function rivet(c,n,r=0.040) {
        const u=unit(cross(n,Math.abs(n[1])>0.9?Z:Y)),v=unit(cross(n,u));
        const k=6, top=add(c,mul(n,r*0.48));
        for(let i=0;i<k;i++) {
          const a=i*2*Math.PI/k,b=(i+1)*2*Math.PI/k;
          const ra=add(mul(u,Math.cos(a)),mul(v,Math.sin(a))),rb=add(mul(u,Math.cos(b)),mul(v,Math.sin(b)));
          triangle(rive,add(c,mul(ra,r)),add(c,mul(rb,r)),top,unit(add(ra,n)),unit(add(rb,n)),n);
        }
      }

      boite(beton,[0,0.09,0],[12,0.18,14]);
      const portiques=[-5.55,0,5.55], aplomb=6.43, egout=6.55, toit=z=>9.45-Math.abs(z)*(2.90/6.98);
      // Murs latéraux : porteurs pleins derrière les parements et vrais jours.
      for(const s of [-1,1]) {
        boite(mortier,[0,1.43,s*6.60],[11.84,2.50,0.34]);
        boite(mortier,[0,6.17,s*6.60],[11.84,0.50,0.34]);
        for(const x of portiques) boite(brique[0],[x,3.30,s*6.60],[0.48,6.24,0.40]);
        if(!loin) {
          for(const [bas,rangees] of [[0.20,23],[5.94,4]]) for(let row=0;row<rangees;row++) {
            const y=bas+row*0.106+0.048;
            for(let col=0;col<39;col++) {
              const debut=-5.91+col*0.31-(row%2)*0.155;
              const a=Math.max(-5.91,debut+0.008),b=Math.min(5.91,debut+0.301);
              if(b-a<0.035) continue;
              // Les briques entièrement derrière les pilastres sont occultées.
              if(portiques.some(x=>a>=x-0.24&&b<=x+0.24)) continue;
              const id=(s+1)*4000+row*41+col+(bas>5?2000:0);
              const mat=brique[Math.floor(hasard(id)*brique.length)];
              const z=s*(6.774+hasard(id,1)*0.006);
              quad(mat,[a,y-0.045,z],[b,y-0.045,z],[b,y+0.045,z],[a,y+0.045,z],[0,0,s]);
            }
          }
          // Appuis saillants, coiffes et faces intérieures très enfumées.
          boite(beton,[0,2.725,s*6.60],[11.84,0.09,0.47]);
          for(let pi=0;pi<portiques.length;pi++) {
            const x=portiques[pi],z=s*6.803;
            const decalage=Math.floor(hasard(pi+(s+1)*3,81)*4);
            // Trois zones où la suie laisse lire l'appareil des briques.
            for(const rang of [4,5,6,7,26,27,28,29,48,49,50,51]) {
              const y=0.20+(rang+decalage)*0.106;
              quad(mortier,[x-0.232,y,z],[x+0.232,y,z],[x+0.232,y+0.010,z],[x-0.232,y+0.010,z],[0,0,s]);
            }
            for(const rang of [5,6,27,49,50]) {
              const y=0.211+(rang+decalage)*0.106,u=x+(rang%2?0.075:-0.075);
              quad(mortier,[u-0.006,y,z],[u+0.006,y,z],[u+0.006,y+0.094,z],[u-0.006,y+0.094,z],[0,0,s]);
            }
          }
          for(let row=0;row<23;row++) {
            const y=0.20+row*0.106;
            quad(suie,[-5.91,y,s*6.425],[5.91,y,s*6.425],[5.91,y+0.013,s*6.425],[-5.91,y+0.013,s*6.425],[0,0,-s]);
          }
        }
      }

      // Trois portiques, poutres en I, entrait, poinçon et contrefiches.
      for(let f=0;f<portiques.length;f++) {
        const x=portiques[f];
        for(const s of [-1,1]) {
          if(!loin) {
            boite(beton,[x,0.32,s*aplomb],[0.70,0.28,0.66]);
            boite(rive,[x,0.485,s*aplomb],[0.54,0.05,0.52]);
            for(const a of [-1,1]) for(const b of [-1,1]) rivet([x+a*0.19,0.514,s*aplomb+b*0.18],Y,0.045);
          }
          poutre([x,loin?0.18:0.48,s*aplomb],[x,egout,s*aplomb],0.31,0.37);
          poutre([x,egout,s*aplomb],[x,9.34,0],0.22,0.30);
          if(!loin) {
            barre(acier,[x,5.45,s*aplomb],[x,7.13,s*4.98],0.115);
            const n=X, poly=[[x+0.174,egout-0.42,s*aplomb],[x+0.174,egout+0.17,s*aplomb],[x+0.174,egout+0.45,s*(aplomb-0.72)]];
            plaque(rouille,poly,n,0.025);
            for(let j=0;j<3;j++) rivet([x+0.194,egout-0.23+j*0.18,s*(aplomb-0.10)],X,0.036);
          }
        }
        barre(acier,[x,6.37,-aplomb],[x,6.37,aplomb],0.16,0.18);
        if(loin) {
          plat(acier,[x,6.44,0],[x,9.30,0],0.10,X);
          for(const s of [-1,1]) plat(acier,[x,6.46,s*4.8],[x,9.17,0],0.08,X);
        } else {
          barre(acier,[x,6.46,0],[x,9.29,0],0.12);
          for(const s of [-1,1]) {
            barre(acier,[x,6.46,s*4.8],[x,9.17,0],0.085);
            barre(acier,[x,6.46,s*2.7],[x,8.05,s*2.7],0.075);
          }
          plaque(rive,[[x+0.10,6.29,-0.32],[x+0.10,6.29,0.32],[x+0.10,6.80,0]],X,0.022);
          for(let j=0;j<3;j++) rivet([x+0.121,6.42+j*0.10,(j===0?-0.15:j===1?0.15:0)],X,0.034);
        }
      }
      if(!loin) {
        for(const z of [-6.43,-4.35,-1.28,0,1.28,4.35,6.43]) barre(acier,[-5.87,toit(z)-0.23,z],[5.87,toit(z)-0.23,z],0.095,0.13);
        for(const s of [-1,1]) for(const f of [-1,1]) barre(rive,[f*5.45,3.0,s*6.32],[0,5.85,s*6.32],0.036);
      }

      function carreau(id, a,b,c,d, normal) {
        // Deux jours ouverts par groupe de quatre. Cette répartition garantit
        // au plus 48 carreaux : 768 triangles proches, 240 au loin, toute graine.
        const classe=(id+Math.floor(hasard(Math.floor(id/4),31)*4))%4;
        if(classe<2) return;
        const coins=[a,b,c,d], depart=Math.floor(hasard(id,35)*4);
        [a,b,c,d]=coins.map((_,i)=>coins[(i+depart)%4]);
        const p=verre[Math.floor(hasard(id,33)*3)];
        if(classe===2) {
          // Un éclat attaché au dormant : bord libre cassé, ouverture béante.
          const t=0.29+hasard(id,32)*0.31;
          plaque(p,[a,mix(a,b,t),mix(a,c,t*0.71),mix(a,d,0.65+0.16*hasard(id,34))],normal,0.014,!loin);
          plaque(p,[c,mix(c,d,0.14+hasard(id,36)*0.22),mix(c,b,0.18+hasard(id,37)*0.31)],normal,0.014,!loin);
        } else plaque(p,[a,b,c,d],normal,0.014,!loin);
      }
      // Baies hautes, barreaux fins et vitres réellement morcelées.
      for(const s of [-1,1]) {
        const z=s*6.59;
        if(loin) {
          for(let c=0;c<=10;c++) plat(acier,[-5.70+c*1.14,2.79,z],[-5.70+c*1.14,5.91,z],0.055,[0,0,s]);
          for(let r=0;r<=3;r++) plat(acier,[-5.73,2.80+r*1.03,z],[5.73,2.80+r*1.03,z],0.055,[0,0,s]);
        } else {
          for(let c=0;c<=10;c++) barre(acier,[-5.70+c*1.14,2.79,z],[-5.70+c*1.14,5.91,z],0.055,0.065);
          for(let r=0;r<=3;r++) barre(acier,[-5.73,2.80+r*1.03,z],[5.73,2.80+r*1.03,z],0.055,0.065);
        }
        for(let c=0;c<10;c++) for(let r=0;r<3;r++) {
          const a=-5.70+c*1.14+0.04,b=a+1.06,lo=2.84+r*1.03,hi=lo+0.94;
          carreau(10000+(s+1)*100+c*3+r,[a,lo,z],[b,lo,z],[b,hi,z],[a,hi,z],[0,0,s]);
        }
      }
      // Toiture à joints debout : bande basse et capot supérieur opaques,
      // deux bandes centrales de verrière, avec la même casse à tous les LOD.
      for(const s of [-1,1]) {
        const n=unit([0,1,s*2.90/6.98]);
        const pos=(x,z)=>[x,toit(z),z];
        for(const [a,b] of [[0.06,1.27],[4.36,6.96]]) {
          if(loin) plaque(tole[0],[pos(-5.96,s*a),pos(5.96,s*a),pos(5.96,s*b),pos(-5.96,s*b)],n,0.035,false);
          else for(let c=0;c<8;c++) {
            const x=-5.95+c*1.4875;
            plaque(tole[Math.floor(hasard(c+(s+1)*10,44)*3)],[pos(x,s*a),pos(x+1.4725,s*a),pos(x+1.4725,s*b),pos(x,s*b)],n,0.035);
            barre(rive,add(pos(x,s*a),mul(n,0.028)),add(pos(x,s*b),mul(n,0.028)),0.028,0.050);
            if(c%4!==0) {
              // Oxydation au pied du joint : taches étroites, pas un damier de tôles.
              const id=c+(s+1)*12+Math.floor(a)*47;
              const u=x+0.07+hasard(id,45)*0.12,w=0.15+hasard(id,46)*0.37;
              const z=b-0.035,h=0.16+hasard(id,47)*0.65;
              const p=(xx,zz)=>add(pos(xx,s*zz),mul(n,0.021));
              quad(rouille,p(u,z),p(u+w,z),p(u+w*0.68,z-h*0.74),p(u+w*0.18,z-h),n);
            }
          }
        }
        for(let c=0;c<8;c++) for(let r=0;r<2;r++) {
          const x=-5.90+c*1.475,a=1.33+r*1.51,b=a+1.43;
          carreau(12000+(s+1)*100+c*2+r,pos(x,s*a),pos(x+1.395,s*a),pos(x+1.395,s*b),pos(x,s*b),n);
        }
        for(const z of [1.29,2.84,4.34]) {
          if(loin) plat(acier,pos(-5.95,s*z),pos(5.95,s*z),0.065,n);
          else barre(acier,pos(-5.95,s*z),pos(5.95,s*z),0.065,0.065);
        }
        for(let c=0;c<=8;c++) {
          const x=-5.94+c*1.475;
          if(loin) plat(acier,pos(x,s*1.30),pos(x,s*4.35),0.06,n);
          else barre(acier,pos(x,s*1.30),pos(x,s*4.35),0.06,0.065);
        }
        if(!loin) barre(rouille,[-5.92,6.50,s*6.88],[5.92,6.50,s*6.88],0.11,0.10);
      }
      // Faîtière pliée, cote supérieure identique dans les deux niveaux.
      plaque(rive,[[-5.97,9.54,0],[5.97,9.54,0],[5.97,9.40,0.22],[-5.97,9.40,0.22]],unit([0,0.22,0.14]),0.016,!loin);
      plaque(rive,[[-5.97,9.54,0],[5.97,9.54,0],[5.97,9.40,-0.22],[-5.97,9.40,-0.22]],unit([0,0.22,-0.14]),0.016,!loin);

      // Collecteur intérieur : courbes continues, colliers, brides et robinet.
      const conduite=[[-5.5,0.40,-5.80],[-5.5,4.60,-5.80]];
      for(let i=1;i<=4;i++) {
        const a=i*Math.PI/8;
        conduite.push([-4.90-0.60*Math.cos(a),4.60+0.60*Math.sin(a),-5.80]);
      }
      conduite.push([5.40,5.20,-5.80]);
      tube(rouille,loin?[conduite[0],conduite[1],conduite[3],conduite[5],conduite[6]]:conduite,0.19,loin?6:10);
      if(!loin) {
        for(const x of [-4.6,-1.6,1.4,4.4]) {
          tube(rive,[[x-0.05,5.20,-5.80],[x+0.05,5.20,-5.80]],0.255,10);
          for(let j=0;j<6;j++) {
            const a=j*Math.PI/3;
            rivet([x+0.056,5.20+Math.cos(a)*0.22,-5.80+Math.sin(a)*0.22],X,0.028);
          }
          barre(acier,[x,5.20,-5.80],[x,5.20,-6.39],0.055);
        }
        const retour=[[5.25,0.30,5.92],[5.25,3.60,5.92],[5.10,4.00,5.92],[4.70,4.16,5.92],[-5.40,4.16,5.92]];
        tube(tole[1],retour,0.095,8);
        tube(rive,[[-5.50,1.90,-5.80],[-5.50,1.90,-5.32]],0.052,8);
        const volant=[];
        for(let i=0;i<=16;i++) { const a=i*Math.PI/8; volant.push([-5.50+Math.cos(a)*0.28,1.90+Math.sin(a)*0.28,-5.30]); }
        tube(rouille,volant,0.024,6,false);
        for(let i=0;i<3;i++) {
          const a=i*2*Math.PI/3;
          barre(rive,[-5.5,1.9,-5.30],[-5.5+Math.cos(a)*0.26,1.9+Math.sin(a)*0.26,-5.30],0.024);
        }
        // Coulures irrégulières qui suivent les supports, sans texture importée.
        for(const s of [-1,1]) for(let i=0;i<22;i++) {
          const x=-5.7+hasard(i+(s+1)*25,71)*11.4;
          const h=0.14+hasard(i,72)*0.76,w=0.025+hasard(i,73)*0.10,z=s*6.787;
          triangle(i%3===0?rouille:suie,[x-w,2.64,z],[x+w,2.64,z],[x+w*0.10,2.64-h,z],[0,0,s],[0,0,s],[0,0,s]);
        }
        // Dépôts au pied des conduites : la dalle n'est pas uniformément neuve.
        for(let i=0;i<2;i++) {
          const c=i===0?[-4.92,0.1814,-5.62]:[4.95,0.1814,5.75];
          const contour=Array.from({length:6},(_,j)=>{
            const a=j*Math.PI/3+0.17,r=0.72+hasard(i*6+j,82)*0.28;
            return add(c,[Math.cos(a)*r*0.63,0,Math.sin(a)*r*0.36]);
          });
          for(let j=0;j<6;j++) face(suie,c,contour[j],contour[(j+1)%6],Y);
        }
      }
      // Bornes de construction, toute graine : 8 994 / 828 triangles (L0 / L1).
      // Les lots absents au LOD lointain ne coûtent aucun appel de dessin.
      return pieces.filter(p => p.tri.length > 0);
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
