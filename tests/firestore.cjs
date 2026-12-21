// Usage documenté dans tests/README.md. Hôte local et projet fictif imposés.
const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
const {doc,setDoc,getDoc,getDocs,collection,deleteDoc,writeBatch,getDocFromServer}=require('firebase/firestore');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
async function run(){
  const env=await initializeTestEnvironment({projectId:'demo-fonte',firestore:{
    host:'127.0.0.1',port:8181,rules:readFileSync(join(__dirname,'../firestore.rules'),'utf8')
  }});
  try{
    await env.clearFirestore();
    const [a,b,c]=['alice','bob','charlie'].map(id=>env.authenticatedContext(id).firestore());
    const anon=env.unauthenticatedContext().firestore();
    const stats={n:1,vol:250,kcal:50,min:10,sets:5};
    const profile={app:'carnet-fonte-profil',v:1,name:'Alice',updated:1,week:0,w:stats,m:stats,streak:1,total:1,best:{Squat:42}};
    const path='profiles/alice',ab='grants/alice/friends/bob',ba='grants/bob/friends/alice',inv='invites/bob/from/alice';
    const allow=assertSucceeds,deny=assertFails;
    await allow(setDoc(doc(a,path),profile));
    await allow(getDoc(doc(a,path)));
    await deny(getDoc(doc(anon,path)));
    await deny(getDoc(doc(b,path)));
    await deny(getDocs(collection(a,'profiles')));
    await deny(setDoc(doc(b,path),profile));
    await deny(setDoc(doc(a,path),{...profile,w:{...stats,note:'non'}}));
    await deny(setDoc(doc(a,path),{...profile,best:{Squat:'non'}}));
    await deny(setDoc(doc(a,path),{...profile,email:'non'}));
    await deny(setDoc(doc(a,inv),{name:'Alice',t:'non'}));
    await allow(setDoc(doc(a,inv),{name:'Alice',t:1}));
    await allow(getDoc(doc(b,inv)));
    await deny(getDoc(doc(c,inv)));
    await allow(setDoc(doc(a,ab),{accepted:true}));
    await deny(setDoc(doc(a,ba),{accepted:true}));
    await deny(getDoc(doc(b,path)));
    await allow(setDoc(doc(b,ba),{accepted:true}));
    await allow(getDoc(doc(b,path)));
    await deny(getDoc(doc(c,path)));
    await deny(getDocs(collection(b,'profiles')));
    await deny(deleteDoc(doc(c,ab)));
    await allow(deleteDoc(doc(b,ab)));
    await deny(getDoc(doc(b,path)));
    // Limites de taille : un morceau trop gros, un champ en trop ou un nom inattendu sont refusés.
    await deny(setDoc(doc(a,'users/alice/chunks/0'),{d:'x'.repeat(350001)}));
    await deny(setDoc(doc(a,'users/alice/chunks/0'),{d:'x',extra:'non'}));
    await deny(setDoc(doc(a,'users/alice/chunks/abc'),{d:'x'}));
    await deny(setDoc(doc(a,'users/alice/autre/0'),{d:'x'}));
    await allow(setDoc(doc(a,'users/alice/chunks/1'),{d:'x'.repeat(300000)}));
    for(const p of ['users/alice','users/alice/chunks/0','users/alice/days/2026-01-01/chunks/0']){
      await allow(setDoc(doc(a,p),{d:'fictif'}));
      await allow(getDoc(doc(a,p)));
      await deny(getDoc(doc(b,p)));
      await deny(setDoc(doc(b,p),{d:'non'}))
    }
    await allow(setDoc(doc(a,'users/alice'),{schema:2,n:1}));
    await deny(setDoc(doc(a,'users/alice'),{n:1}));
    await allow(setDoc(doc(a,'users/alice'),{schema:2,n:2}));
    // Le client 6.4 écrit les fragments et le manifeste dans le même lot.
    const ref=doc(b,'users/bob'),chunk=doc(b,'users/bob/chunks/0');
    function upload(meta,d){
      const batch=writeBatch(b);
      batch.set(chunk,{d});batch.set(ref,{n:1,...meta});
      return batch.commit()
    }
    await allow(upload({ver:'6.4'},'ancien'));
    await allow(upload({ver:'6.4'},'ancien modifié'));
    await allow(upload({ver:'6.5',schema:2},'fusion'));
    await deny(upload({ver:'6.4'},'obsolète'));
    assert.equal((await getDocFromServer(chunk)).data().d,'fusion');
    assert.equal((await getDocFromServer(ref)).data().schema,2);
    console.log('OK : 44 contrôles Firestore')
  }finally{await env.cleanup()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
