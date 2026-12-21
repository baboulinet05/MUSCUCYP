// Copie l'appli web (dossier parent) dans www/ pour Capacitor
const fs=require('fs'),path=require('path');
const src=path.join(__dirname,'..'),dst=path.join(__dirname,'www');
fs.rmSync(dst,{recursive:true,force:true});fs.mkdirSync(dst,{recursive:true});
for(const f of ['index.html','manifest.webmanifest','apple-touch-icon.png','icon-192.png','icon-512.png'])fs.copyFileSync(path.join(src,f),path.join(dst,f));
fs.cpSync(path.join(src,'media'),path.join(dst,'media'),{recursive:true});
for(const d of ['lib','css','js'])fs.cpSync(path.join(src,d),path.join(dst,d),{recursive:true});
// Minifie app.js et data.js pour alléger le chargement (si esbuild est installé : npm install).
try{
  const {transformSync}=require('esbuild');let avant=0,apres=0;
  for(const f of fs.readdirSync(path.join(dst,'js')).filter(f=>f.endsWith('.js')&&f!=='i18n-en.js')){const p=path.join(dst,'js',f),t=fs.readFileSync(p,'utf8');
    const m=transformSync(t,{minify:true,target:'es2019',legalComments:'none',charset:'utf8'}).code;avant+=t.length;apres+=m.length;fs.writeFileSync(p,m)}
  console.log('minifié : '+Math.round(avant/1024)+' Ko -> '+Math.round(apres/1024)+' Ko')
}catch(e){console.log('esbuild absent : fichiers copiés sans minification ('+e.message.split('\n')[0]+')')}
console.log('www/ prêt');
