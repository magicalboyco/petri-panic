'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
assert(scripts.length > 0, 'Game must include its playable script');
for (const js of scripts) new vm.Script(js, { filename: 'index.html' });
for (const id of ['game','overlay','play','chooseRegular','guardianPicker','guardianOptions','shopToggle','helpOverlay','storyScreen','runCheck']) {
 assert(new RegExp('id=["\\\']' + id + '["\\\']').test(html), 'Missing UI element: ' + id);
}
for (const pathName of ['victorian','atomic','space','biotech','tomorrow']) {
 assert(fs.existsSync(path.join(root,'assets/environments/masters',pathName+'.svg')), 'Missing era art '+pathName);
}
const roster = html.match(/guardianCatalog\.push\(([\s\S]*?)\);/);
assert(roster, '24-Keeper roster block missing');
assert.equal((html.match(/\{id:'(?:scuttle|bouncer|nurse|feeder|spark|nursery|comfort|moldguard|magnet|growth|purify|ward|shield|savings|beacon|forecast|ray|float|nectar|twirl|cookie|breeze|wish|mimic)'/g)||[]).length,24,'Unexpected Keeper roster count');
assert(html.includes('drawKeeperAbilityFeedback(guard)'), 'Keeper effects must be connected to gameplay');
assert(html.includes('prefers-reduced-motion: reduce'), 'Respect reduced-motion preference');
assert(html.includes('saveCheckpoint()'), 'Autosave checkpoint required');
for(const file of ['glob-motion.js','experiment-reveal.js']){
 const source=fs.readFileSync(path.join(root,'assets/js',file),'utf8');
 new vm.Script(source,{filename:file});
 assert(html.includes('<script src="assets/js/'+file+'"></script>'),file+' must load in the live game');
}
assert(html.includes('motion?.pose(g,elapsed,still)'),'Glob personality rig must be connected to game render');
assert(html.includes('motion?.details(ctx,g,r,elapsed,pose,still)'),'Glob status artwork must render in game');
assert(html.includes('window.PetriPanicExperimentReveal?.show(activeLevel,mode)'),'Chapter animation must run on entering an experiment');
assert(html.includes('window.PetriPanicExperimentReveal?.clear()'),'Chapter animation must clear on menu changes');

const juiceSource=fs.readFileSync(path.join(root,'assets/js/petri-juice.js'),'utf8');
new vm.Script(juiceSource,{filename:'assets/js/petri-juice.js'});
assert(html.includes('<script src="assets/js/petri-juice.js"></script>'),'Live dish polish module missing');
assert(html.includes('window.PetriPanicJuice?.feed(g.x,g.y)'),'Feeding response must be tied to a real Glob reaching water');
assert(html.includes('window.PetriPanicJuice?.collect(b.x,b.y'),'BioBit collection must trigger the visual reward');
assert(html.includes('window.PetriPanicJuice?.grow(g.x,g.y)'),'Glob growth must animate');
assert(html.includes('window.PetriPanicJuice?.drawWater(ctx,w,elapsed)'),'Water illustration must be used in live gameplay');
assert(html.includes('window.PetriPanicJuice?.drawBioBit(ctx,b,elapsed)'),'BioBit illustration must be used in live gameplay');
assert(html.includes('window.PetriPanicJuice?.ambient(ctx,era,elapsed)'),'Era-specific dish ambience missing');
assert(html.includes('shelf-purchase'),'Supply shelf tactile purchase animation missing');

const scenes=['level2-st-lawrence-cake','level3-market-raccoon','level4-jim-carrey-photobomb','level5-keanu-film-roadblock','level6-distillery-roses','level8-church-shane-ilya','level10-mountie-gordon','level11-eaton-escalator','level12-cobalt-temptation','level13-dundas-umbrella','level14-carly-yonge-timhortons','level15-olivia-chow-city-hall','level15-drake-breaker-high','level16-kensington-moira-david','level19-union-station'];
for(const name of scenes){
 const file=path.join(root,'assets/story',name+'.jpg');
 assert(fs.existsSync(file),'Missing Toronto illustration: '+name);
 const header=fs.readFileSync(file).subarray(0,3);
 assert.deepEqual([...header],[255,216,255],'Invalid JPEG file for '+name);
 const currentAsset=({'level3-market-raccoon':'level3-market-pamela-raccoon.webp','level8-church-shane-ilya':'level8-church-shane-ilya.webp'})[name]||name+'.jpg';
 assert(html.includes("assets/story/"+currentAsset),'Story art not mapped to scene: '+currentAsset);
 assert(fs.existsSync(path.join(root,'assets/story',currentAsset)),'Current Toronto illustration missing: '+currentAsset);
}
// Every story mapping must have a readable art file. The two newly approved
// images are intentionally staged until their source binaries are uploaded;
// keep those pending visibly reported without breaking otherwise playable CI.
const storyManifest = JSON.parse(fs.readFileSync(path.join(root, 'docs/story-asset-manifest.json'), 'utf8'));
assert.equal(storyManifest.version, 1, 'Story art manifest version mismatch');
assert.equal(storyManifest.scenes.length, 25, 'Story art manifest must cover numbered scenes, boss calls and finale');
const mappedArtBlock = html.match(/const storyArt=\{([^}]+)\};/);
assert(mappedArtBlock, 'Story illustration mapping missing');
const mappedArt = [...mappedArtBlock[1].matchAll(/((?:level|boss)\d+|victory):'([^']+)'/g)];
assert(mappedArt.length >= 17, 'Unexpectedly small story illustration mapping');
assert.equal(mappedArt.length, storyManifest.scenes.length, 'Every mapped level must have one manifest entry');
for (const [scene, asset] of mappedArt.map(([, k, v]) => [k, v])) {
 const entry = storyManifest.scenes.find(x => x.scene === scene);
 assert(entry, 'Missing scene in story manifest: '+scene);
 assert.equal(entry.asset, asset, 'Outdated manifest asset path: '+scene);
 assert(['mapped-in-repo','approved-awaiting-upload','planned-awaiting-art'].includes(entry.state), 'Invalid art state: '+scene);
 if (entry.state === 'mapped-in-repo') assert(fs.existsSync(path.join(root, entry.asset)), 'Manifest incorrectly claims image committed: '+scene);
}

const pendingArt = new Set(storyManifest.scenes.filter(x=>x.state==='approved-awaiting-upload'||x.state==='planned-awaiting-art').map(x=>x.asset));
const missingApprovedArt = [];
for (const [, scene, asset] of mappedArt) {
 const file = path.join(root, asset);
 if (!fs.existsSync(file)) {
  if (pendingArt.has(asset)) { missingApprovedArt.push(scene + ' -> ' + asset); continue; }
  assert.fail('Missing mapped story art: ' + scene + ' -> ' + asset);
 }
 const header = fs.readFileSync(file).subarray(0, 4);
 const isWebp = asset.endsWith('.webp');
 if (isWebp) assert.equal(header.toString('ascii'), 'RIFF', 'Invalid WebP file: '+asset);
 else assert.deepEqual([...header.subarray(0,3)], [255,216,255], 'Invalid JPEG file: '+asset);
}
if (missingApprovedArt.length) {
 console.warn('MISSING STORY ART (approved upload or planned drawing) — fallback will be used:\\n' + missingApprovedArt.join('\\n'));
}
for (const scene of ['level7','level17','level18','level20','level21','boss4','boss9','boss15','boss21','victory']) {
 assert(html.includes(scene+":'assets/story/"), 'Missing approved art path for '+scene);
 assert(storyManifest.scenes.some(x=>x.scene===scene && ['approved-awaiting-upload','mapped-in-repo','planned-awaiting-art'].includes(x.state)), 'Missing art must remain explicitly tracked: '+scene);
}
assert(html.includes('storyArtAlt[storyCurrent.id]'),'Scene-specific accessible image descriptions required');
assert(html.includes('Trung and Drake laugh about a vintage Breaker High shirt'),'The Drake page needs accurate image alternative text');
assert(html.includes("pic.replaceChildren();pic.hidden=true"),'Missing art must collapse the image frame');
assert(!html.includes("img.src='professor-trung.svg'"),'Missing scenes must not substitute unrelated portrait art');
assert(html.includes('.story-note:empty{display:none}'),'Empty story notes must not reserve layout space');

assert(html.includes('PetriPanicCreatureArt.preview(ctx,variant,0,true'), 'Missing boss art must use the original live creature renderer, not unrelated Trung portrait');
assert(html.includes("boss21:'omega'"), 'Omega Bloom story call must show correct original boss design');
assert(html.includes('Illustration awaiting upload'), 'Missing story images must be explicitly disclosed');
assert(html.includes('object-fit:contain;object-position:center'), 'Portrait story art must not crop character faces or story props');
assert(html.includes('has-scene-art'),'Portrait layout missing');
assert(html.includes('Cake secured!'),'Cake dialogue must remain coherent');
const storyJSON=html.match(/const STORY_SCENES=([\s\S]*?);\nconst STORY_KEY=/);
assert(storyJSON,'Story scenes JSON must be present');
const storyScript=JSON.parse(storyJSON[1]);
assert.equal(storyScript.level8.place,'Church-Wellesley Village','Helpful-stranger cameo belongs in Church-Wellesley');
assert(storyScript.level12.lines.some(line=>line.includes('cobalt suit')&&line.includes('burgundy')),'Cobalt fitting must explicitly return Trung to burgundy');
assert(storyScript.level15.lines[3].includes('Breaker High'),'Drake/Jurassic Park page must retain Canadian TV homage');
assert(storyScript.level16.lines[3].includes('Quebec Brie'),'Kensington cheese scene must retain Quebec Brie');
assert(html.includes("level15:{3:'Maple Leaf Square"),'Arena cameo must use correct Scotiabank-area location');
assert(html.includes("level16:{3:'Kensington Market"),'Kensington cameo must remain in Kensington');

assert(html.includes("level19:'assets/story/level19-union-station.jpg'"),'Approved Toronto scenes must be mapped');
for(let n=1;n<=5;n++) assert(fs.existsSync(path.join(root,'assets/story/intro-'+n+'.jpg')),'Missing intro art panel '+n);
assert(html.includes("storyCurrent.id==='intro'?"),'Intro art must change with each dialogue page');
assert(html.includes('defeatBoss('), 'Boss completion required');
const keeperFx=fs.readFileSync(path.join(root,'assets/js/keeper-signature-fx.js'),'utf8');
new vm.Script(keeperFx,{filename:'assets/js/keeper-signature-fx.js'});
assert(html.includes('<script src="assets/js/keeper-signature-fx.js"></script>'),'Keeper accents must load in gameplay');
assert(html.includes('signature?.after(ctx,guard,elapsed,reduced)'),'Keeper reaction accents must render in the dish');
const keeperReview=fs.readFileSync(path.join(root,'keeper-review.html'),'utf8');
assert(keeperReview.includes('drawKeeperSignature'),'Keeper review must use the shared gameplay art');
assert(keeperReview.includes('gameplay-size'),'Keeper review must show phone-size examples');

const creatureSource=fs.readFileSync(path.join(root,'assets/js/creature-art.js'),'utf8');
new vm.Script(creatureSource,{filename:'assets/js/creature-art.js'});
assert(html.includes('<script src="assets/js/creature-art.js"></script>'),'Live creature artwork loader missing');
assert(html.includes('PetriPanicCreatureArt?.draw('),'Live invader renderer is not wired to gameplay');
const review=fs.readFileSync(path.join(root,'creature-review.html'),'utf8');
assert(review.includes('assets/js/creature-art.js'),'Creature review must use the live renderer');
assert(review.includes('prefers-reduced-motion: reduce'),'Creature preview must support reduced motion');

console.log('PASS: JavaScript parses, required UI elements and era art exist, all 24 Keepers present, checkpoint/boss/feedback contracts intact.');

assert.equal(storyScript.victory.lines.length,6,'Finale must have six distinct pages');
assert.equal(storyScript.victory.lines[5],'Trung Ho\\nJonathan Joyner\\nScott Shannon'.replace(/\\n/g,'\n'));
for(const entry of [...storyManifest.scenes,...storyManifest.extraPages].filter(e=>e.sha)){const bytes=fs.readFileSync(path.join(root,entry.asset));assert.equal(bytes.subarray(0,4).toString('ascii'),'RIFF');assert.equal(require('node:crypto').createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),entry.sha,'Approved image bytes changed: '+entry.asset);}
assert.equal(new Set(storyManifest.extraPages.filter(e=>e.scene==='victory').map(e=>e.asset)).size,6);
