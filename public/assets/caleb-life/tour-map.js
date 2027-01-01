// Campus World Specification v1.0. Relative design units, not GPS or survey data.
// -Z is forward from the gate. After the junction the main road runs along +X.
// Stops belong to the road, not to the centre of a building.
export const junctions={
 start:[0,46],gate:[0,38],bank:[0,25],medical:[0,15],nursing:[0,8],
 south:[0,6],sw:[-4.24,4.24],west:[-6,0],nw:[-4.24,-4.24],north:[0,-6],
 ne:[4.24,-4.24],east:[6,0],se:[4.24,4.24],
 side:[11,0],fork:[21,0],admin:[25,0],foundation:[36,0],jupeb:[36,34],
 hall:[46,0],cafe:[64,0],joshua:[79,0],joseph:[95,0],chapel:[105,0],
 david:[110,0],elisha:[116,0],integrity:[123,0],levi:[141,0],turn:[150,0],
 mascom:[21,-30],auditorium:[6,-30],rebecca:[-9,-30],mary:[-24,-30],third:[-39,-30],
 field:[21,-46],library:[21,-55],copas:[21,-68],rear:[21,-76],esme:[7,-76],other:[-9,-76]
}
const roads=[
 'start gate bank medical nursing south',
 'south sw west nw north ne east se south',
 'east side fork admin foundation hall cafe joshua joseph chapel david elisha integrity levi turn',
 'foundation jupeb','fork mascom field library copas rear','mascom auditorium rebecca mary third','rear esme other'
]
export const edges=roads.flatMap(line=>{
 const nodes=line.split(' ')
 return nodes.slice(1).map((b,i)=>[nodes[i],b])
})
const distance=(a,b)=>Math.hypot(junctions[a][0]-junctions[b][0],junctions[a][1]-junctions[b][1])
export function directions(from,to){
 if(!junctions[from]||!junctions[to])return []
 const pending=new Set(Object.keys(junctions)),cost={[from]:0},previous={}
 while(pending.size){
  const a=[...pending].sort((a,b)=>(cost[a]??Infinity)-(cost[b]??Infinity))[0]
  if(cost[a]===undefined)return []
  if(a===to){
   const path=[to]
   while(path[0]!==from)path.unshift(previous[path[0]])
   return path
  }
  pending.delete(a)
  for(const [u,v] of edges){
   const b=u===a?v:v===a?u:null
   if(!b||!pending.has(b))continue
   const d=cost[a]+distance(a,b)
   if(d<(cost[b]??Infinity)){cost[b]=d;previous[b]=a}
  }
 }
 return []
}
// Facade centre and outward rotation in quarter turns. The two cafeterias
// share CL023. Sports are sublocations within the unverified field layout.
const residence='Residence',study='Academic'
const sites=[
 [1,'Main Gate','Entrance','start','Walk through the gate. Sterling Bank is on your left and Susanna Hall on your right.',[0,38,0],'gate'],
 [2,'Susanna Hall',residence,'bank','The first hostel on the right, opposite the bank.',[11,25,-1]],
 [3,'Sterling Bank','Banking','bank','Opposite Susanna Hall, just inside the entrance.',[-11,25,1],'bank'],
 [4,'Sterling Bank ATM','Banking','bank','Find the ATM at Sterling Bank.',[-10.6,27,1],'atm'],
 [5,'Medical Centre','Health','medical','On the right before the roundabout.',[11,15,-1]],
 [32,'Nursing Building',study,'nursing','A separate academic building beside the Medical Centre.',[11,5,-1]],
 [6,'Main Roundabout','Junction','south','Follow the bend to see the front of Administration.',[0,0,0],'circle'],
 [7,'Administration Building','Administration','admin','The left turn just before the end of this building leads to Mascom.',[24,10,2],'admin'],
 [8,'Mascom Auditorium','Auditorium','auditorium','Turn left at Mascom for the first group of three hostels.',[6,-37,0],'hall'],
 [9,'Rebecca Hall',residence,'rebecca','On the left branch from Mascom. Building order is provisional.',[-9,-21,2]],
 [10,'Mary Hall',residence,'mary','Part of the first hostel group near Mascom.',[-24,-21,2]],
 [11,'Hostel A',residence,'third','Third building in the Mascom group. Name unconfirmed.',[-39,-21,2]],
 [13,'University Field','Recreation','field','Continue straight past Mascom. The field faces the library.',[37,-47,-1],'field'],
 ...['Basketball Court','Football Area','Volleyball Court','Track and Field Area'].map((name,i)=>
  [14+i,name,'Sport','field','Part of University Field. Sports layout is illustrative.',[...[[55,-40],[37,-47],[55,-54],[26,-47]][i],-1],'sport']),
 [12,'University Library',study,'library','Behind Mascom, across from the field.',[9,-55,1],'library'],
 [18,'COPAS Building',study,'copas','On the right immediately after the field.',[32,-68,-1]],
 [19,'Esme Hall',residence,'esme','Separate turn behind the library. Name and position unconfirmed.',[7,-85,0]],
 [20,'Hostel B',residence,'other','Library hostel group. Name and final building count pending.',[-9,-85,0]],
 [22,'JUPEB Building',study,'jupeb','School of Foundation Studies, at the end of the right branch.',[36,38,2]],
 [21,'Multipurpose Hall','Events','hall','On the left beyond Administration. Former chapel venue.',[46,-11,0],'hall'],
 [23,'University Cafeteria','Dining','cafe','Old and New Cafeterias are on the right before the male hostels.',[64,10,2],'food'],
 [24,'Joshua Hall',residence,'joshua','First male hostel after the cafeterias.',[79,11,2]],
 [25,'Joseph Hall',residence,'joseph','Second on the outward route.',[95,11,2]],
 [26,'Elisha Hall',residence,'elisha','Between Joseph and Levi halls.',[116,11,2]],
 [27,'Levi Hall',residence,'levi','Last outward hostel. Turn back for Integrity and David.',[141,11,2]],
 [28,'Integrity Hall',residence,'integrity','First stop on the return from Levi. Road side is provisional.',[123,-11,0]],
 [29,'David Hall',residence,'david','On the return after Integrity Hall. Look across for the chapel site.',[110,-11,0],'david'],
 [31,'New University Chapel','Chapel','chapel','Indicative site opposite David Hall. Construction status unverified.',[105,18,2],'site'],
 [30,'Praise Hall',residence,null,'Location awaiting confirmation. No pin has been placed.',null,'pending']
]
export const locations=sites.map(([number,name,category,stop,note,front,asset='block'])=>({
 id:'CL'+String(number).padStart(3,'0'),name,category,stop,note,front,asset
}))

// Stable gameplay slots for the five furnished rooms. The other POIs
// have exterior approaches. Never infer an interior from a directory index.
export const roomIDs=['CL001','CL012','CL029','CL023','CL021','CL022']
export const sitesBySlot=[...roomIDs.map(id=>locations.find(p=>p.id===id)),
 ...locations.filter(p=>p.stop&&!roomIDs.includes(p.id))]
export const blocks=[]
for(const [i,p] of sitesBySlot.entries()){
 if(['field','sport','gate','circle','atm','site'].includes(p.asset))continue
 const [x,z,q]=p.front
 if(i===3)blocks.push({site:p,front:[x-11,z,q],name:'Old Cafeteria',width:9})
 blocks.push({site:p,front:i===3?[x+2,z,q]:p.front,name:i===3?'New Cafeteria':p.name,
  width:i<=5?14:({admin:15,hall:15})[p.asset]||9,room:i<=5?i:0})
}
export const trees=[]
for(const side of [-1,1]){
 for(const z of [33,20,10])trees.push([side*6,z])
 for(let x=8;x<151;x+=6){
  if([21,36,64].every(v=>Math.abs(x-v)>4)&&!blocks.some(p=>Math.abs(x-p.front[0])<3&&p.front[1]*side>0))
   trees.push([x,side*6])
 }
 for(let z=-9;z>-76;z-=8)if([30,46,55,68,76].every(v=>Math.abs(z+v)>4))trees.push([21+side*5,z])
}
