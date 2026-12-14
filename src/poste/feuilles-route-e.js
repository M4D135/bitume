(function(B){'use strict';B.poste=B.poste||{};
  const NOM='feuilles-route-e';
  // Limbe palmé à cinq lobes, deux peaux réunies sur un bord sans épaisseur.
  const CONTOUR=[[0,-.40],[-.15,-.31],[-.39,-.29],[-.20,-.075],[-.53,.14],[-.31,.18],[-.13,.20],[0,.55],[.14,.20],[.31,.18],[.52,.11],[.20,-.075],[.39,-.29],[.15,-.31]];
  const CENTRES=[[-.83,-.27],[-.73,.11],[-.46,-.08],[-.38,.42],[-.25,-.46],[-.19,.08],[.04,-.23],[.13,.40],[.42,-.42],[.32,.08],[.60,.19],[.71,-.18],[.88,.42],[.94,-.01]];
  const PALETTES={
    automne:[[.150,.096,.016],[.235,.105,.023],[.115,.053,.019],[.39,.23,.039],[.095,.055,.025]],
    printemps:[[.065,.105,.022],[.093,.138,.035],[.048,.081,.017],[.11,.16,.041],[.12,.081,.032]],
    ete:[[.051,.083,.013],[.076,.103,.018],[.038,.059,.011],[.14,.115,.025],[.12,.071,.024]],
    hiver:[[.085,.049,.027],[.12,.067,.032],[.065,.039,.023],[.15,.09,.047],[.055,.035,.021]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales lissées par peau (la ligne de découpe ne moyenne pas les deux faces).
  function peau(piece,p,f){const n=p.map(()=>[0,0,0]);
    for(const [a,b,c] of f){const v=cross(sub(p[b],p[a]),sub(p[c],p[a]));for(const i of [a,b,c])for(let k=0;k<3;k++)n[i][k]+=v[k];}
    const u=n.map(unit);for(const [a,b,c] of f)piece.tri.push([p[a],p[b],p[c],u[a],u[b],u[c]]);
  }
  function petiole(piece,p){const centre=p[0].map((_,k)=>p.reduce((s,v)=>s+v[k],0)/4);
    for(const face of [[0,1,2],[0,3,1],[0,2,3],[1,3,2]]){let [a,b,c]=face.map(i=>p[i]);let n=cross(sub(b,a),sub(c,a));if(dot(n,sub(a,centre))<0){[b,c]=[c,b];n=n.map(v=>-v);}n=unit(n);piece.tri.push([a,b,c,n,n,n]);}
  }
  B.poste[NOM]={placement:{recul:[-.75,-.30],pas:2.5,souplesse:0,rayon:1.2,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.hasOwn(PALETTES,o.saison)?o.saison:'automne';
      const palette=PALETTES[saison],pieces=[],parTeinte=Object.create(null),g=seed(o.graine);
      function piece(i){if(!parTeinte[i]){const p={nom:'poste-'+NOM+'-'+(i===5?'petioles':'limbe-'+i),tri:[],mat:i===5?26:27,couleur:(i===5?[.083,.044,.018]:palette[i]).slice(),groupe:NOM};parTeinte[i]=p;pieces.push(p);}return parTeinte[i];}
      CENTRES.forEach(([cx,cz],i)=>{const r=rng(g^Math.imul(i+1,0x9e3779b1));
        cx+=.06*(r()-.5);cz+=.06*(r()-.5);
        const a=r()*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a),s=.086+.027*r(),largeur=.92+.12*r();
        const curl=.035+.21*r(),torsion=.17*(r()-.5),teinte=Math.floor(r()*5),forme=CONTOUR.map(([x,z])=>[x*largeur*(.87+.25*r()),z*(.90+.20*r())]);
        const local=forme.map(([x,z],j)=>[x,curl*(2.5*x*x+1.6*z*z)+torsion*x*z+(j%3===1?.026:0)+.034*r(),z]);
        local.push([.018*(r()-.5),.016+.015*r(),.015]); // nervure centrale
        const bas=Math.min(...local.map(p=>p[1]))-.003;
        const monde=([x,y,z])=>[cx+s*(ca*x-sa*z),.0012+s*(y-bas),cz+s*(sa*x+ca*z)];
        const p=local.map(monde),limbe=piece(teinte);
        if(loin){ // 14 feuilles, cinq ou six triangles visibles du dessus chacune ; pas de dessous ni pétiole.
          const ids=i%3===0?[0,2,4,6,7,8,10,12]:i%2?[0,2,4,6,7,8,10]:[0,4,6,7,8,10,12];
          const q=ids.map(j=>p[j]),f=[];for(let j=1;j<q.length-1;j++)f.push([0,j,j+1]);peau(limbe,q,f);
        }else{
          const f=[],dos=[];for(let j=0;j<14;j++){f.push([14,j,(j+1)%14]);dos.push([14,(j+1)%14,j]);}
          peau(limbe,p,f);const dessous=p.slice();dessous[14]=monde([local[14][0],local[14][1]-.004,local[14][2]]);peau(limbe,dessous,dos);
          const [x,y,z]=local[0],fin=z-.16-.035*r(),m=(z+fin)*.5;
          petiole(piece(5),[[x,y-.002,z+.012],[x+.024,bas+.008,fin],[x-.009,(y+bas)*.5,m],[x+.009,(y+bas)*.5+.013,m]].map(monde));
        }
      });return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
