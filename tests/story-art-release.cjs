'use strict';
// Strict, separate release gate. Unlike beta smoke checks, missing required
// story images are failures, not warnings. Run before declaring release ready.
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'docs/story-asset-manifest.json'),'utf8'));
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const failures=[];
const required=[
 ...manifest.scenes.map(x=>({id:x.scene,asset:x.asset,state:x.state})),
 ...manifest.intro.assets.map((asset,i)=>({id:'intro-'+(i+1),asset,state:manifest.intro.state})),
 ...manifest.extraPages.map(x=>({id:x.scene+' extra page',asset:x.asset,state:x.state}))
];
for(const {id,asset,state} of required){
 if(state!=='mapped-in-repo')failures.push(id+': manifest status '+state);
 if(!fs.existsSync(path.join(root,asset))){failures.push(id+': absent file '+asset);continue;}
 const bytes=fs.readFileSync(path.join(root,asset));
 const ext=path.extname(asset).toLowerCase();
 const valid=ext==='.webp'?bytes.length>=12&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP':
 ext==='.jpg'||ext==='.jpeg'?bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255:
 ext==='.png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):false;
 if(!valid)failures.push(id+': invalid image signature '+asset);
}
for(const id of manifest.unillustratedSceneIds||[])failures.push(id+': required story illustration not yet mapped');
if(!html.includes("assets/story/victory-anniversary-dinner.jpg"))failures.push('Anniversary finale must reference its approved final illustration');
if(failures.length){console.error('STORY ART RELEASE BLOCKED:\n'+failures.join('\n'));process.exitCode=1;}
else console.log('PASS: '+required.length+' required story image files present and recorded as integrated. Live browser visual and deployment verification still required.');
