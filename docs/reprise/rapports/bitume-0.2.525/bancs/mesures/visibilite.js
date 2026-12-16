// Instrumentation hors jeu. Une requête matérielle par appel de dessin.
// Un zéro signifie qu'aucun échantillon de ce dessin n'a passé les tests.
// Un non-zéro n'est pas une mesure de surface ou de visibilité finale.
(() => {
  const enregistrer = GPUDevice.prototype.createCommandEncoder;
  const donnees = new WeakMap(), limite = 2048;
  window.collect = false;
  window.lines = [];
  let compteur = 0;
  GPUDevice.prototype.createCommandEncoder = function(...args) {
    const enc = enregistrer.apply(this, args);
    if (!window.collect || args[0]?.label !== 'FERRO frame') return enc;
    let ctx = donnees.get(this);
    if (!ctx) {
      ctx = { index: compteur++, actif: false, jeux: [] };
      donnees.set(this, ctx);
    }
    if (ctx.actif) return enc;
    const ouvrir = enc.beginRenderPass, finir = enc.finish, appareil = this, lots = [];
    enc.beginRenderPass = function(d) {
      if (d.occlusionQuerySet || !['FERRO scene', 'FERRO shadow atlas', 'FERRO vehicle shadow detail'].includes(d.label)) return ouvrir.call(this, d);
      const q = ctx.jeux[lots.length] ??= {
        test: appareil.createQuerySet({type:'occlusion',count:limite}),
        temp: appareil.createBuffer({size:limite*8,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}),
        retour: appareil.createBuffer({size:limite*8,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST})
      };
      const pass = ouvrir.call(this,{...d,occlusionQuerySet:q.test});
      const dessins = [], info = {q, passe:d.label, dessins, depasse:0};
      lots.push(info);
      const pipe = pass.setPipeline;
      let nom = '';
      pass.setPipeline = function(p) { nom = p.label;return pipe.call(this,p); };
      for (const methode of ['draw','drawIndexed','drawIndirect','drawIndexedIndirect']) {
        const f = pass[methode];
        pass[methode] = function(...params) {
          if (dessins.length >= limite) {info.depasse++; return f.apply(this,params);}
          const triangles = typeof params[0] === 'number' ? params[0]*(params[1]??1)/3 : null;
          this.beginOcclusionQuery(dessins.length);
          dessins.push([nom, triangles]);
          const r = f.apply(this,params);
          this.endOcclusionQuery();
          return r;
        };
      }
      return pass;
    };
    enc.finish = function(...params) {
      const nonVides = lots.filter(l=>l.dessins.length);
      for (const {q,dessins} of nonVides) {
        this.resolveQuerySet(q.test,0,dessins.length,q.temp,0);
        this.copyBufferToBuffer(q.temp,0,q.retour,0,dessins.length*8);
      }
      const fini = finir.apply(this,params);
      if (nonVides.length) {
        ctx.actif=true;
        setTimeout(async()=>{
          await Promise.all(nonVides.map(l=>l.q.retour.mapAsync(GPUMapMode.READ)));
          for(const {q,passe,dessins,depasse} of nonVides) {
            const resultat=new BigUint64Array(q.retour.getMappedRange());
            const groupes={};
            dessins.forEach(([nom,tri],i)=>{
              const g=groupes[nom]??={appels:0,nuls:0,triangles:0,trianglesNuls:0,indirects:0};
              g.appels++;
              if (tri===null) g.indirects++;
              else g.triangles+=tri;
              if(!resultat[i]) {g.nuls++;g.trianglesNuls+=(tri??0);}
            });
            window.lines.push({dev:ctx.index,passe,groupes,depasse});
            q.retour.unmap();
          }
          ctx.actif=false;
        },0);
      }
      return fini;
    };
    return enc;
  };
})();
