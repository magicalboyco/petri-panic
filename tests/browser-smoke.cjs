'use strict';
const { chromium } = require('playwright');
const { createServer } = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const storyManifest = require('../docs/story-asset-manifest.json');
const types = { '.html':'text/html', '.svg':'image/svg+xml', '.webp':'image/webp', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.png':'image/png', '.css':'text/css', '.js':'text/javascript' };
const server=createServer(async(req,res)=>{
 try {
  const pathname=decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const name=pathname==='/'?'index.html':pathname.replace(/^\//,'');
  const file=path.resolve(root,name);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  let body=await fs.readFile(file);
  // Only the local test server exposes a narrow narrative driver. Production stays private.
  if(name==='index.html'){
   const html=body.toString('utf8'),anchor='function startStory(){';
   assert(html.split(anchor).length===2,'Narrative driver injection anchor changed');
   body=Buffer.from(html.replace(anchor,`window.__petriStoryTest=Object.freeze({scenes:()=>Object.fromEntries(Object.entries(STORY_SCENES).map(([id,s])=>[id,s.lines.length])),open:id=>{if(storyCurrent)throw Error('Close prior scene first');delete storySeen[id];queueStory(id,'win')}});\n${anchor}`));
  }
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(body);
 }catch(e){res.writeHead(404).end();}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true});
 try {
  for(const viewport of [{width:901,height:528},{width:390,height:844},{width:844,height:390},{width:1280,height:720}]){
   const page=await browser.newPage({viewport, reducedMotion:'reduce'});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'load'});
   await page.waitForTimeout(450);
   assert.equal(await page.locator('#runCheck').evaluate(el=>getComputedStyle(el).display),'none','Game initialization failed');
   assert.equal(await page.evaluate(()=>window.PetriPanicArtPreview.roster().length),24);
   await page.locator('#play').click();
   assert(await page.locator('#difficultyPicker').isVisible(),'Difficulty selection missing');
   const verifyDifficulty=async()=>{
    const geometry=await page.evaluate(()=>{
     const clip=document.querySelector('#prepContent').getBoundingClientRect();
     const modal=document.querySelector('#overlay .modal').getBoundingClientRect();
     const footer=document.querySelector('#launchFooter').getBoundingClientRect();
     const scroller=document.querySelector('#prepContent');
     return {height:scroller.clientHeight,scrollTop:scroller.scrollTop,modalTop:modal.top,modalBottom:modal.bottom,controls:['chooseRegular','chooseHard','guardianBack'].map(id=>{
      const el=document.getElementById(id),r=el.getBoundingClientRect();
      const hit=[.15,.5,.85].every(y=>el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height*y)));
      return {id,top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height,hit,inside:id==='guardianBack'?r.top>=footer.top-1&&r.bottom<=footer.bottom+1:r.top>=clip.top-1&&r.bottom<=clip.bottom+1&&r.bottom<=footer.top+1};
     })};
    });
    assert(geometry.modalTop>=0&&geometry.modalBottom<=viewport.height+1,'Difficulty modal outside viewport: '+JSON.stringify(geometry));
    assert(geometry.scrollTop===0,'Difficulty should not require scrolling to see choices');
    for(const b of geometry.controls)assert(b.hit&&b.inside&&b.height>=44&&b.left>=0&&b.right<=viewport.width+1,'Difficulty control clipped or covered at '+viewport.width+'x'+viewport.height+': '+JSON.stringify(geometry));
   };
   await verifyDifficulty();
   await fs.mkdir(path.join(root,'art-test-shots'),{recursive:true});
   await page.screenshot({path:path.join(root,'art-test-shots','difficulty-'+viewport.width+'x'+viewport.height+'.png')});
   await page.locator('#chooseHard').click();
   assert.match(await page.locator('#modalTitle').innerText(),/Hard Mode/);
   await page.locator('#guardianBack').click();
   await verifyDifficulty();
   await page.locator('#chooseRegular').click();
   assert(await page.locator('#guardianPicker').isVisible(),'Guardian preparation missing');
   const experiment=page.locator('#levelOptions .level-choice:not(:disabled)').first();
   await experiment.focus();
   await page.keyboard.press('Space');
   assert.equal(await experiment.getAttribute('aria-pressed'),'true','Space must activate the focused experiment');
   assert(await experiment.evaluate(el=>el===document.activeElement),'Experiment selection must preserve keyboard focus');
   const guardian=page.locator('#guardianOptions .guardian-choice:not(:disabled)').first();
   if(await guardian.count()){
    const before=await guardian.getAttribute('aria-pressed');
    await guardian.focus();
    await page.keyboard.press('Space');
    assert.notEqual(await guardian.getAttribute('aria-pressed'),before,'Space must toggle the focused Guardian');
    assert(await guardian.evaluate(el=>el===document.activeElement),'Guardian selection must preserve keyboard focus');
    await page.keyboard.press('Space');
    assert.equal(await guardian.getAttribute('aria-pressed'),before,'Second Space restores initial Guardian choice');
   }
   await page.locator('#play').click();
   await page.waitForTimeout(350);
   const story=page.locator('#storyScreen');
   if(await story.isVisible()){
    const photo=page.locator('#storyPicture img');
    await photo.waitFor({state:'visible'});
    await page.waitForFunction(()=>document.querySelector('#storyPicture img')?.complete);
    const image=await photo.evaluate(el=>({src:el.getAttribute('src'),naturalWidth:el.naturalWidth,naturalHeight:el.naturalHeight}));
    assert(image.src.endsWith('assets/story/intro-1.jpg'),'Approved introduction panel must load; generic fallback is a regression');
    assert(image.naturalWidth>0&&image.naturalHeight>0,'Story image failed to load');
    const framing=await photo.evaluate(el=>{
      const r=el.getBoundingClientRect(),p=el.parentElement.getBoundingClientRect(),style=getComputedStyle(el);
      const w=r.width-parseFloat(style.borderLeftWidth)-parseFloat(style.borderRightWidth);
      const h=r.height-parseFloat(style.borderTopWidth)-parseFloat(style.borderBottomWidth);
      return {ratioError:Math.abs(w/h-el.naturalWidth/el.naturalHeight),gap:Math.abs(p.width-r.width)+Math.abs(p.height-r.height),emptyNote:getComputedStyle(document.querySelector('#storyNote')).display};
    });
    assert(framing.ratioError<.04&&framing.gap<3,'Story frame must fit actual art without letterboxing: '+JSON.stringify(framing));
    assert.equal(framing.emptyNote,'none','Empty story notes must not occupy space');
    if(viewport.width!==844){
     await fs.mkdir(path.join(root,'art-test-shots'),{recursive:true});
     await page.screenshot({path:path.join(root,'art-test-shots','story-intro-'+viewport.width+'.png')});
    }
    // Simulate unavailable artwork without relying on a permanently missing file.
    await page.route('**/assets/story/intro-2.jpg',route=>route.abort());
    await page.locator('#storyNext').click();
    await page.waitForFunction(()=>document.querySelector('#storyPicture').hidden);
    assert.equal(await page.locator('#storyPicture img').count(),0,'Missing story art must not display an unrelated low-res portrait');
    assert.equal(await page.locator('#storyPicture').getAttribute('data-art-status'),'Illustration awaiting upload');
    await page.locator('#storyNext').click();
    await page.waitForFunction(()=>{const i=document.querySelector('#storyPicture img');return i?.complete&&i.naturalWidth>0});
    assert(await page.locator('#storyPicture').isVisible(),'Next illustrated page must restore the image frame');
    await page.locator('#storySkip').click();
   }
   await page.waitForTimeout(250);
   assert(await page.locator('#overlay').isHidden(),'Experiment did not start');
   // The real gameplay page must load the three bespoke Glob rigs and legible status marks.
   const personality=await page.evaluate(()=>{
    const rig=window.PetriPanicGlobMotion;
    if(!rig)return null;
    const samples=[0,1,2].map(personality=>rig.pose({
      personality,face:1,vx:34,vy:17,hunger:8,hurtTimer:0,hp:1,maxHp:1,poison:0
    },1.65,true));
    const canvas=document.createElement('canvas');canvas.width=200;canvas.height=160;
    const context=canvas.getContext('2d');
    for(let i=0;i<3;i++){
      const g={personality:i,x:42+i*52,y:80,face:1,vx:20,vy:0,
       hunger:i===0?42:8,hurtTimer:i===1?1:0,poison:i===2?1:0};
      rig.details(context,g,18,0,rig.pose(g,0,true),true);
    }
    const data=context.getImageData(0,0,200,160).data;
    let ink=0;for(let i=3;i<data.length;i+=4)if(data[i]>0)ink++;
    return {names:rig.names,poses:samples.map(x=>x.kind),distinct:new Set(samples.map(x=>x.kind)).size,ink};
   });
   assert.deepEqual(personality?.poses,['shy','sweet','busy'],'All three animation personalities should differ');
   assert.equal(personality.distinct,3);
   assert(personality.ink>150,'Hunger, injury and poisoning decorations should draw visible pixels');
   const transition=await page.evaluate(()=>{
     const reveal=window.PetriPanicExperimentReveal;
     if(!reveal)return null;
     reveal.show(9,'adventure');
     const card=document.querySelector('#experiment-reveal');
     const active=card.classList.contains('is-visible');
     const nonblocking=getComputedStyle(card).pointerEvents==='none';
     const chapter=card.querySelector('.experiment-reveal__era').textContent;
     reveal.clear();
     return {active,nonblocking,chapter,cleared:!card.classList.contains('is-visible')};
   });
   assert(transition?.active&&transition.nonblocking&&transition.cleared,'Chapter overlay must show/clear without blocking taps');
   assert.equal(transition.chapter,'Atomic Age','Experiment nine must belong to the Atomic Age');

   await page.locator('#game').click({position:{x:170,y:160},force:true});

   // Confirm that the *live* game has the new watercolor feedback runtime, not a separate mockup.
   const feedback=await page.evaluate(()=>{
    const fx=window.PetriPanicJuice;
    if(!fx)return null;
    fx.water(390,280);fx.feed(310,290);fx.collect(475,310,true);fx.grow(550,350);
    const c=document.getElementById('game').getContext('2d');
    fx.draw(c);
    const data=c.getImageData(0,0,900,620).data;
    let pixels=0;for(let i=3;i<data.length;i+=4)if(data[i]>0)pixels++;
    return {functions:['draw','drawWater','drawBioBit','ambient','changeEra','underGlob','overGlob'].every(x=>typeof fx[x]==='function'),pixels};
   });
   assert(feedback?.functions,'Live dish/Glob effects must be available');
   assert(feedback.pixels>100000,'Game canvas is unexpectedly blank');
   await fs.mkdir(path.join(root,'art-test-shots'),{recursive:true});
   if(viewport.width!==844)await page.screenshot({path:path.join(root,'art-test-shots','gameplay-'+viewport.width+'.png'),fullPage:true});
   await page.locator('#shopToggle').click();
   if(viewport.width<=880){
    const dialog=await page.locator('#supplyPanel').evaluate(el=>{
      const rect=el.getBoundingClientRect(),css=getComputedStyle(el);
      return {position:css.position,top:rect.top,bottom:rect.bottom,visible:getComputedStyle(el).display!=='none'};
    });
    assert.equal(dialog.position,'fixed','Mobile shop must float above the dish, not push below it');
    assert(dialog.top>=0&&dialog.top<viewport.height*.30,'Mobile shop top must be within the visible viewport');
    assert(dialog.bottom<=viewport.height+4,'Mobile shop must fit the available viewport height');
    assert.equal(await page.locator('#shopToggle').getAttribute('aria-expanded'),'true');
    assert.equal(await page.locator('#shopClose').isVisible(),true,'Back to dish must be accessible');
   }

   assert(await page.locator('#supplyPanel').evaluate(el=>el.classList.contains('shopping')),'Shop did not open');
   assert(await page.locator('#supplyPanel .buy').count()>=8,'Polished shop items missing');
   const shopColors=await page.locator('#supplyPanel .buy').first().evaluate(el=>({
    radius:getComputedStyle(el).borderRadius,
    background:getComputedStyle(el).backgroundImage
   }));
   assert(shopColors.radius!=='0px' && shopColors.background.includes('gradient'),'Shop must have rounded, illustrated supply cards');
   if(viewport.width!==844)await page.screenshot({path:path.join(root,'art-test-shots','shop-'+viewport.width+'.png'),fullPage:true});

   if(await page.locator('#shopClose').isVisible()) await page.locator('#shopClose').click();
   else await page.locator('#shopClose').evaluate(el=>el.click()); // Desktop renders the Shop beside the dish; its close control is mobile-only.
   await page.locator('#guardianToggle').click();
   assert(await page.locator('#guardianCollection').isVisible(),'Guardian collection did not open');
   await page.locator('#closeCollection').click();
   await page.locator('#pause').click();
   assert(await page.locator('#overlay').isVisible(),'Pause UI did not open');
   assert(await page.locator('#play').isVisible(),'Resume button missing');
   assert.equal(await page.locator('#play').isEnabled(),true,'Resume button disabled');
   assert.equal(await page.locator('#continueRun').isVisible(),false,'Paused screen must not display redundant Continue button');
   await page.locator('#play').click();
   assert(await page.locator('#overlay').isHidden(),'Resume did not close pause overlay');
   await page.locator('#game').click({position:{x:180,y:180},force:true});
   await page.locator('#pause').click();
   assert(await page.locator('#overlay').isVisible(),'Second pause did not open');
   await page.locator('#play').click();
   assert(await page.locator('#overlay').isHidden(),'Repeated Resume failed to close the pause overlay');
   // Safari-style tab reload should recover from checkpoint, not strand the player.
   await page.locator('#pause').click();
   await page.reload({waitUntil:'load'});
   await page.waitForTimeout(350);
   assert(await page.locator('#continueRun').isVisible(),'Saved session continuation missing after reload');
   await page.locator('#continueRun').click();
   assert(await page.locator('#overlay').isHidden(),'Continue saved experiment did not restore gameplay');
   assert.equal(errors.length,0,'Browser exceptions: '+errors.join(' | '));
   console.log('PASS: '+viewport.width+'x'+viewport.height+' menu, Keeper selection, level, tap, shop, collection, pause');
   await page.close();
  }
 
  // Test the actual Experiment 20 → 21 unlock and launcher without a long run.
  // Seed a legitimate prior-progress fixture; use the existing DNA test shortcut.
  for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:844,height:390}]){
   const page=await browser.newPage({viewport,reducedMotion:'reduce'});
   await page.addInitScript(()=>localStorage.setItem('petri-panic-pink-v2',JSON.stringify({level:20,lab:19,hardWins:[],selectedGuardians:['scuttle','feeder','growth']})));
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'load'});
   await page.locator('#play').click();await page.locator('#chooseRegular').click();
   assert.match(await page.locator('#play').innerText(),/Start Experiment 20/);
   const visibleFooter=async()=>{
    const r=await page.locator('#play').boundingBox();
    assert(r&&r.y>=0&&r.y+r.height<=viewport.height,'Launch control clipped at '+viewport.width+'x'+viewport.height);
    assert(await page.locator('#play').evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));}),'Launch control covered or unreachable');
   };
   await visibleFooter();
   await page.locator('#eraNext').click();
   assert.equal(await page.locator('#play').isEnabled(),false,'Experiment 21 must remain locked until 20 is cleared');
   await page.locator('#eraPrev').click();
   assert.equal(await page.locator('#play').isEnabled(),true);
   await page.locator('#play').click();
   if(await page.locator('#storyScreen').isVisible())await page.locator('#storySkip').click();
   assert(await page.locator('#overlay').isHidden());
   for(let n=0;n<3;n++)await page.locator('#dnaCheat').click();
   await page.locator('#overlay').waitFor({state:'visible'});
   const progress=await page.evaluate(()=>JSON.parse(localStorage.getItem('petri-panic-pink-v2')));
   assert.equal(progress.level,21,'Clearing Experiment 20 must unlock 21');
   await page.locator('#play').click();
   assert.match(await page.locator('#eraName').innerText(),/Tomorrow Lab/);
   assert.match(await page.locator('#play').innerText(),/Start Experiment 21/);
   assert.equal(await page.locator('#play').isEnabled(),true);
   await visibleFooter();
   await page.locator('#play').click();
   if(await page.locator('#storyScreen').isVisible())await page.locator('#storySkip').click();
   assert(await page.locator('#overlay').isHidden(),'Tomorrow Lab did not launch');
   assert.match(await page.locator('#levelNum').innerText(),/21\s*\/\s*21/);
   assert.equal(errors.length,0,errors.join(' | '));
   console.log('PASS: Experiment 20 unlocks 21; visible launch and playable finale at '+viewport.width+'x'+viewport.height);
   await page.close();
  }

  // Reproduce the user's actual story-card screenshots, including portrait and landscape art.
  for(const viewport of [{width:1140,height:895},{width:425,height:686}]){
   for(const level of [4,5,6,7,8]){
    const page=await browser.newPage({viewport,reducedMotion:'reduce'});
    await page.addInitScript(n=>localStorage.setItem('petri-panic-pink-v2',JSON.stringify({level:n,lab:n-1,hardWins:[],selectedGuardians:[]})),level);
    await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'load'});
    await page.locator('#play').click();
    await page.locator('#chooseRegular').click();
    assert.match(await page.locator('#play').innerText(),new RegExp('Start Experiment 0'+level));
    await page.locator('#play').click();
    await page.locator('#storyScreen').waitFor({state:'visible'});
    await page.waitForFunction(()=>{const p=document.querySelector('#storyPicture');const i=p.querySelector('img');return p.hidden||(i?.complete&&i.naturalWidth>0)});
    const layout=await page.evaluate(()=>{
     const p=document.querySelector('#storyPicture'),i=p.querySelector('img');
     if(p.hidden)return {missing:true,placeholder:!!i,display:getComputedStyle(p).display};
     const a=p.getBoundingClientRect(),b=i.getBoundingClientRect(),s=getComputedStyle(i);
     const w=b.width-parseFloat(s.borderLeftWidth)-parseFloat(s.borderRightWidth),h=b.height-parseFloat(s.borderTopWidth)-parseFloat(s.borderBottomWidth);
     return {missing:false,source:i.getAttribute('src'),gap:Math.abs(a.width-b.width)+Math.abs(a.height-b.height),ratioError:Math.abs(w/h-i.naturalWidth/i.naturalHeight),left:b.left,right:b.right,viewport:innerWidth};
    });
    assert(!layout.missing,'A numbered experiment must never silently lose its artwork: '+level);
    {
     assert(layout.source.includes('level'+level+'-'),'Wrong story scene: '+layout.source);
     assert(layout.gap<3&&layout.ratioError<.04&&layout.left>=0&&layout.right<=layout.viewport+1,'Clipped or letterboxed story art: '+JSON.stringify(layout));
    }
    await page.screenshot({path:path.join(root,'art-test-shots','story-level'+level+'-'+viewport.width+'.png')});
    await page.locator('#storySkip').click();
    assert(await page.locator('#storyScreen').isHidden(),'Story must still dismiss');
    console.log('PASS: story level '+level+' art layout '+viewport.width+'x'+viewport.height);
    await page.close();
   }
  }

  // Approved art: actual image, correct page, native framing, navigation.
  for(const viewport of [{width:390,height:844},{width:1280,height:720},{width:844,height:390}]){
   const page=await browser.newPage({viewport,reducedMotion:'reduce'});
   await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'load'});
   const scenes=await page.evaluate(()=>window.__petriStoryTest.scenes());
   const entries=new Map(storyManifest.scenes.map(e=>[e.scene,e]));
   const extras=new Map(storyManifest.extraPages.map(e=>[e.scene+':'+e.lineIndex,e]));
   const unillustrated=new Set(storyManifest.unillustratedSceneIds);
   const covered=new Set();
   for(const [scene,count] of Object.entries(scenes)){
    await page.evaluate(id=>window.__petriStoryTest.open(id),scene);
    for(let i=0;i<count;i++){
     const label=scene+' page '+(i+1)+'/'+count+' at '+viewport.width+'x'+viewport.height;
     assert.equal(await page.locator('#storyPage').innerText(),(i+1)+' / '+count,label+' page counter');
     const entry=scene==='intro'?{asset:storyManifest.intro.assets[i],state:'mapped-in-repo'}:extras.get(scene+':'+i)||entries.get(scene);
     const picture=page.locator('#storyPicture');
     if(unillustrated.has(scene)){
      assert(!entry,label+' unexpectedly has artwork but remains on the exception list');
      assert(await picture.isHidden(),label+' should disclose missing art rather than show unrelated art');
     }else if(entry?.state==='planned-awaiting-art'&&scene.startsWith('boss')){
      await page.waitForFunction(()=>document.querySelector('#storyPicture canvas')?.width>0);
      assert(await picture.isVisible(),label+' boss fallback must render');
     }else{
      assert(entry?.state==='mapped-in-repo',label+' missing required asset in manifest');
      await page.waitForFunction(src=>{const i=document.querySelector('#storyPicture img');return i?.getAttribute('src')===src&&i.complete&&i.naturalWidth>0},entry.asset);
      const framing=await page.locator('#storyPicture img').evaluate(el=>{const r=el.getBoundingClientRect(),p=el.parentElement.getBoundingClientRect(),s=getComputedStyle(el);const w=r.width-parseFloat(s.borderLeftWidth)-parseFloat(s.borderRightWidth),h=r.height-parseFloat(s.borderTopWidth)-parseFloat(s.borderBottomWidth);return {error:Math.abs(w/h-el.naturalWidth/el.naturalHeight),gap:Math.abs(p.width-r.width)+Math.abs(p.height-r.height),width:el.naturalWidth,left:r.left,right:r.right,viewport:innerWidth}});
      assert(framing.error<.06&&framing.gap<4&&framing.left>=-1&&framing.right<=framing.viewport+1&&(!entry.sha||framing.width>=1400),label+' image framing failed '+JSON.stringify(framing));
     }
     if(scene==='victory'&&i===count-1){
      assert(await page.locator('#storyCredits').isVisible(),'Credits roll must be visible on finale page six');
      const roll=page.locator('#creditsViewport'),creditText=await roll.innerText();
      assert(creditText.includes('Creative Direction & Game Design')&&creditText.includes('Story, Art Direction & Character Design')&&creditText.includes('Beta Testing')&&creditText.includes('Trung Ho')&&creditText.includes('Jonathan Joyner')&&creditText.includes('Scott Shannon'),'Approved credit names and roles missing');
      assert(await page.locator('#creditsPause').isHidden(),'Reduced motion must disable autoplay');
      const scroll=await roll.evaluate(el=>{el.scrollTop=el.scrollHeight;return el.scrollTop});
      assert(scroll>0,'Reduced-motion credits must remain manually scrollable');
      await page.locator('#creditsReplay').click();
      assert.equal(await roll.evaluate(el=>el.scrollTop),0,'Replay must reset credits');
     }
     covered.add(scene+':'+i);
     await page.locator('#storyNext').click();
    }
    assert(await page.locator('#storyScreen').isHidden(),'Story must close after completion: '+scene);
   }
   assert.equal(covered.size,Object.values(scenes).reduce((sum,n)=>sum+n,0),'Every story page must be exercised');
   console.log('PASS: '+covered.size+' story pages at '+viewport.width+'x'+viewport.height+'; explicitly tracked exceptions only');
   await page.close();
  }
  // Normal-motion credits must auto-scroll and provide pause/replay.
  {
   const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'no-preference'});
   await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'load'});
   await page.evaluate(()=>window.__petriStoryTest.open('victory'));
   for(let i=0;i<5;i++)await page.locator('#storyNext').click();
   await page.waitForFunction(()=>document.querySelector('#creditsViewport').scrollTop>10);
   await page.locator('#creditsPause').click();
   const paused=await page.locator('#creditsViewport').evaluate(el=>el.scrollTop);
   await page.waitForTimeout(300);
   assert.equal(await page.locator('#creditsViewport').evaluate(el=>el.scrollTop),paused,'Credits must pause');
   await page.locator('#creditsReplay').click();
   await page.waitForFunction(()=>document.querySelector('#creditsViewport').scrollTop>10);
   await page.locator('#storyNext').click();
   assert(await page.locator('#storyScreen').isHidden(),'Credits exit must dismiss finale');
   await page.close();
  }
  // Shared Keeper vector art and phone-size signature samples.
  for(const viewport of [{width:390,height:844},{width:1280,height:800}]){
   const page=await browser.newPage({viewport,reducedMotion:'reduce'});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:'+server.address().port+'/keeper-review.html',{waitUntil:'load'});
   await page.waitForFunction(()=>document.querySelector('#count')?.textContent?.includes('24 of 24'),{timeout:20000});
   assert.equal(await page.locator('.card').count(),24,'Missing Keeper character cards');
   assert.equal(await page.locator('.gameplay-size').count(),24,'Missing phone-size samples');
   assert(await page.locator('.gameplay-size canvas').count()>=23,'Playable small-scale Keeper canvases missing');
   const alpha=await page.locator('.gameplay-size canvas').evaluateAll(canvases=>canvases.map(c=>{
     const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
     let count=0;for(let i=3;i<d.length;i+=4)if(d[i]>0)count++;
     return count;
   }));
   assert(alpha.every(count=>count>4000),'Some small-sized Keeper renders are blank');
   await page.locator('#action').click();
   assert.equal(await page.locator('#action').getAttribute('aria-pressed'),'true');
   await page.locator('#motion').click();
   assert.equal(await page.locator('#motion').getAttribute('aria-pressed'),'true');
   await page.screenshot({path:path.join(root,'art-test-shots','keepers-'+viewport.width+'.png'),fullPage:true});
   assert.equal(errors.length,0,'Keeper gallery browser error: '+errors.join(' | '));
   console.log('PASS: '+viewport.width+'x'+viewport.height+' 24 Keeper gallery cards, phone-scale art, ability reaction and motion toggle');
   await page.close();
  }
  // Validate the actual shared six-creature art renderer at phone and desktop widths.
  for(const viewport of [{width:390,height:844},{width:1280,height:800}]){
   const page=await browser.newPage({viewport,reducedMotion:'reduce'});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:'+server.address().port+'/creature-review.html',{waitUntil:'load'});
   await page.waitForTimeout(500);
   assert.equal(await page.locator('.card').count(),6,'All six character cards must render');
   assert(await page.evaluate(()=>!!window.PetriPanicCreatureArt?.preview),'Shared renderer is unavailable');
   const hashes=await page.locator('canvas').evaluateAll(canvases=>canvases.map(c=>{
    const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    let visible=0;for(let i=3;i<data.length;i+=4)if(data[i]>0)visible++;
    return visible;
   }));
   assert(hashes.every(v=>v>500),'One or more creature drawings are blank: '+JSON.stringify(hashes));
   await page.locator('[data-stage="ability"]').click();
   assert.equal(await page.locator('[data-stage="ability"]').getAttribute('aria-pressed'),'true');
   await page.locator('[data-stage="hurt"]').click();
   await page.locator('#motion').click();
   assert.equal(await page.locator('#motion').getAttribute('aria-pressed'),'true');
   await fs.mkdir(path.join(root,'art-test-shots'),{recursive:true});
   await page.screenshot({path:path.join(root,'art-test-shots','creatures-'+viewport.width+'.png'),fullPage:true});
   assert.equal(errors.length,0,'Creature gallery exceptions: '+errors.join(' | '));
   console.log('PASS: '+viewport.width+'x'+viewport.height+' all six creature artworks, ability/hurt modes, pause motion');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
