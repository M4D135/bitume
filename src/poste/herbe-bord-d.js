(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'herbe-bord-d', TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,s) => a.map(v => v*s);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 555;
    let h = 2166136261;
    for (let i=0;i<g.length;i++) h = Math.imul(h^g.charCodeAt(i),16777619);
    return h >>> 0;
  }
  function rng(s) {
    return () => {
      s = (s+0x6d2b79f5)>>>0;
      let t = Math.imul(s^(s>>>15),s|1);
      t ^= t+Math.imul(t^(t>>>7),t|61);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // RGB linéaires : base chlorophyllienne, transition terreuse, pointe desséchée.
  // Les nuances de chaque étage varient avec les saisons, sans texture.
  const palettes = {
    automne: [[.039,.056,.016],[.061,.079,.023],[.080,.100,.029],
      [.093,.100,.028],[.131,.116,.039],[.174,.143,.053],
      [.186,.135,.048],[.272,.199,.078],[.352,.265,.112],[.142,.092,.034]],
    printemps: [[.032,.082,.016],[.055,.124,.026],[.081,.169,.034],
      [.069,.125,.024],[.102,.157,.038],[.131,.176,.049],
      [.126,.163,.048],[.178,.207,.064],[.253,.253,.090],[.118,.086,.029]],
    ete: [[.046,.078,.016],[.073,.107,.026],[.098,.131,.038],
      [.104,.113,.029],[.147,.139,.040],[.190,.159,.055],
      [.220,.171,.057],[.320,.246,.100],[.396,.309,.139],[.165,.110,.037]],
    hiver: [[.035,.039,.015],[.054,.058,.022],[.073,.070,.029],
      [.080,.065,.028],[.114,.089,.037],[.146,.116,.048],
      [.168,.123,.050],[.234,.169,.073],[.288,.216,.110],[.118,.074,.028]]
  };
  const noms = ['base-sombre','base-olive','base-verte','transition-olive','transition-ocre',
    'transition-poussiere','paille-brune','paille-miel','paille-claire','pointe-usee'];
  function ventDe(v) {
    const n = x => typeof x === 'number' && Number.isFinite(x) ? x : 0;
    if (Array.isArray(v)) {
      const x=n(v[0]), z=n(v.length===2?v[1]:v[2]), l=Math.hypot(x,z);
      return l ? [x/l*clamp(l,0,1),z/l*clamp(l,0,1)] : [0,0];
    }
    if (v && typeof v === 'object') return ventDe([v.x,v.z]);
    return [typeof v === 'number' && Number.isFinite(v) ? clamp(v,-1,1) : .35,0];
  }
  // Une lame lenticulaire fermée (nervure bombée, dos plus plat). Le maillage
  // traverse les bandes pigmentaires sans ouvrir de fente ni doubler de face.
  function lame(pieces, points, faces) {
    const ns = points.map(() => [0,0,0]);
    const fn = faces.map(([a,b,c,teinte,dur]) => {
      const f=unit(cross(sub(points[b],points[a]),sub(points[c],points[a])));
      if (!dur) {
        const ids=[a,b,c];
        for (let j=0;j<3;j++) {
          const i=ids[j],u=sub(points[ids[(j+1)%3]],points[i]),v=sub(points[ids[(j+2)%3]],points[i]);
          ns[i]=add(ns[i],mul(f,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
        }
      }
      return f;
    });
    const ls=ns.map(n => Math.hypot(...n)>1e-12 ? unit(n) : [0,-1,0]);
    faces.forEach(([a,b,c,teinte,dur],i) => {
      const f=fn[i];
      // Aux plis aigus de la nervure, conserver une normale dans l'hémisphère
      // de la face. Le raccord des couleurs conserve les mêmes normales.
      const normale=j => dur || dot(ls[j],f)<.035 ? f : ls[j];
      pieces(teinte).tri.push([points[a],points[b],points[c],normale(a),normale(b),normale(c)]);
    });
  }
  const placement = { recul:[.08,.65], pas:.21, souplesse:.86, rayon:.34, raccord:0 };
  B.poste[NOM] = { placement, creer(options) {
    const o=options && typeof options==='object' ? options : {};
    const s=seed(o.graine), loin=o.niveau===1, wind=ventDe(o.vent);
    const palette=Object.prototype.hasOwnProperty.call(palettes,o.saison)?palettes[o.saison]:palettes.automne;
    const out=[], index=[];
    const piece=i => {
      if (!index[i]) {
        index[i]={nom:'poste-'+NOM+'-'+noms[i],tri:[],mat:27,couleur:palette[i].slice(),groupe:NOM};
        out.push(index[i]);
      }
      return index[i];
    };
    const gr=rng(s^0x7d962cfb), phase=TAU*gr();
    // Petits points de tallage disjoints : quelques lacunes au coeur et une
    // couronne dissymétrique, plutôt qu'une sphère de brins identiques.
    const talles=Array.from({length:7},(_,i)=>{
      const a=phase+i*2.39996323+.35*(gr()-.5), r=i===0?.013:.028+.045*gr();
      return [r*Math.cos(a),r*Math.sin(a),a];
    });
    for (let i=0;i<90;i++) {
      if (loin && i%3!==0) continue;
      const r=rng(s^Math.imul(i+1,0x9e3779b1));
      const [tx,tz,ta]=talles[i%7], angle=ta+(r()-.5)*3.15;
      const az=angle+(r()-.5)*.8, dx=Math.cos(az),dz=Math.sin(az);
      const x=tx+(r()-.5)*.029, z=tz+(r()-.5)*.029;
      const vieux=r()<.17, casse=vieux&&r()<.32;
      const h=i===0?.30:(casse?.065+.070*r():.085+.205*Math.pow(r(),1.18));
      const penche=casse?.068+.05*r():.035+.120*r()+.036*(1-h/.30);
      const chute=i===0?0:(vieux?.025+.030*r():.007+.025*r());
      const largeur=(.00135+.0031*r())*(loin?1.38:1);
      const torsion=(r()-.5)*1.1, vrille=angle+Math.PI*.5+(r()-.5)*1.0;
      const arch=i===0?0:.014+.027*r();
      const usure=r(), base=Math.floor(r()*3), milieu=3+Math.floor(r()*3);
      const pointe=vieux?9:6+Math.floor(r()*3);
      const ts=loin?[0,.56]:[0,.16+.08*r(),.42+.13*r(),.70+.12*r()];
      const cotes=loin||i%4!==0?3:4;
      const courbe=t => [x+dx*penche*(.36*t+.64*t*t)+.060*wind[0]*t*t*t,
        h*t+arch*Math.sin(Math.PI*t)-chute*Math.pow(t,5),z+dz*penche*(.36*t+.64*t*t)+.060*wind[1]*t*t*t];
      const points=[], faces=[];
      for (const t of ts) {
        const c=courbe(t), fin=courbe(1);
        const a=loin?Math.atan2(fin[2]-z,fin[0]-x)+Math.PI*.5:vrille+torsion*t;
        const tangent=t===0?[0,1,0]:loin?unit(sub(fin,[x,0,z])):unit([dx*penche*(.36+1.28*t)+.18*wind[0]*t*t,h+arch*Math.PI*Math.cos(Math.PI*t)-5*chute*Math.pow(t,4),dz*penche*(.36+1.28*t)+.18*wind[1]*t*t]);
        const axe=[Math.cos(a),0,Math.sin(a)];
        const w=unit(sub(axe,mul(tangent,dot(axe,tangent)))), d=cross(tangent,w);
        const l=largeur*(1-.75*t);
        const e=l*(.16+.04*usure);
        if (cotes===3) points.push(add(c,mul(w,l)),add(c,mul(d,e)),add(c,mul(w,-l)));
        else points.push(add(c,mul(w,l)),add(c,mul(d,e)),add(c,mul(w,-l)),add(c,mul(d,-.52*e)));
        // La section triangulaire reste bombée ; le dos est plat.
      }
      const tip=points.push(courbe(1))-1;
      for (let j=1;j<cotes-1;j++) faces.push([0,j+1,j,base,true]);
      for (let k=0;k<ts.length-1;k++) for (let j=0;j<cotes;j++) {
        const a=k*cotes+j,b=k*cotes+(j+1)%cotes,c=b+cotes,d=a+cotes;
        const t=k===0?base:k===1&&usure<.56?base:milieu;
        faces.push([a,b,c,t,false],[a,c,d,t,false]);
      }
      for (let j=0;j<cotes;j++) {
        const a=(ts.length-1)*cotes+j,b=(ts.length-1)*cotes+(j+1)%cotes;
        faces.push([a,b,tip,pointe,false]);
      }
      lame(piece,points,faces);
    }
    return out;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
