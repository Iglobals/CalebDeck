import {savedProfile} from '../profile.js'
import {recordVisit} from '../visits.js'
import {currentPilot} from '../access.js'

// The caller supplies only a Firebase ID token and (on save) game preferences.
// User identity, revocation, pilot access and expiry are checked on every call.
export async function pilotProfile(auth,db,token,body){
 let claims
 try{claims=await auth.verifyIdToken(token,true)}catch{return {status:403}}
 if(!await currentPilot(auth,claims))return {status:403}
 const ref=db.collection('calebLifeProfiles').doc(claims.uid)
 let profile
 if(body?.profile!==undefined){
   profile=savedProfile(body.profile)
   if(!profile)return {status:400}
   await ref.set(profile)
 }else {
   const snapshot=await ref.get()
   profile=savedProfile(snapshot.data())
   // Analytics are best effort. Leave the room's login deadline available
   // for authentication even if the activity collection is slow.
   let timer
   try{
     await Promise.race([
       recordVisit(db,claims.uid),
       new Promise(resolve=>{timer=setTimeout(resolve,750)})
     ])
   }finally{clearTimeout(timer)}
 }
 return {status:200,data:{uid:claims.uid,exp:claims.exp,profile}}
}
