(function(scope){'use strict';
  const resumes=new Set(),resumeKey=(owner,id)=>JSON.stringify([owner,id]);
  const loads=new Map(),pascal=value=>value.split('-').map(v=>v[0].toUpperCase()+v.slice(1)).join('');
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function script(doc,file,global){if(scope[global])return Promise.resolve(scope[global]);if(!loads.has(file))loads.set(file,new Promise((resolve,reject)=>{const node=doc.createElement('script');node.src=file+'?v=1';node.async=true;let timer;const finish=error=>{clearTimeout(timer);node.onload=node.onerror=null;if(error){loads.delete(file);node.remove();reject(error);}else resolve(scope[global]);};node.onload=()=>scope[global]?finish():finish(Error('Gói hành trình chưa sẵn sàng.'));node.onerror=()=>finish(Error('Không tải được gói hành trình; ván cũ được giữ.'));timer=setTimeout(()=>finish(Error('Gói hành trình tải quá lâu. Bạn có thể thử lại.')),20000);doc.head.append(node);}));return loads.get(file);}
  async function ensure(entry,doc){
    if(entry.bundle.startsWith('exp-')&&!['sports','precision','vehicles','cards','board','classic','social'].includes(entry.bundle.slice(4)))await script(doc,'all-game-campaign-exp-common.js','HHAllGameCampaignExpCommon');
    else if(!['arcade','puzzles','adventure','pack-puzzles','pack-arcade','pack-casual'].includes(entry.bundle))await script(doc,'all-game-campaign-studio-runtime.js','HHAllGameCampaignStudioRuntime');
    const pack=await script(doc,'all-game-campaign-'+entry.bundle+'.js','HHAllGameCampaign'+pascal(entry.bundle)),spec=pack?.games?.[entry.id];if(!spec)throw Error('Chưa có hành trình cho game này.');const check=scope.HHAllGameCampaignCore.validateSpec(spec);if(!check.ok)throw Error('Gói nội dung chưa hoàn chỉnh: '+check.errors[0]);return spec;
  }

  function artworkPreview(value,mission){
    let art;try{art=JSON.parse(value);}catch{return '';}if(art?.version!==1||!Array.isArray(art.params)||!['pottery-wheel','stained-glass','bonsai-topiary','perspective-camera','print-register'].includes(art.kind))return '';
    const params=art.params,n=(v,min=-1000,max=1000)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Number(v))):0,colors=['#ff997a','#7fe6ed','#d9a3f5','#ffe09a'];let body='';
    if(art.kind==='pottery-wheel'&&params[0]?.length===8){const points=params[0].map((r,i)=>[80-n(r,20,64)*.7,12+i*12]).concat(params[0].map((r,i)=>[80+n(r,20,64)*.7,12+i*12]).reverse());body='<polygon points="'+points.map(p=>p.join(',')).join(' ')+'" fill="#d79573" stroke="#ffddae" stroke-width="2"/>';}
    else if(art.kind==='stained-glass')body=params.slice(0,8).map(p=>Array.isArray(p)?'<rect x="'+(n(p[0])/5-12)+'" y="'+(n(p[1])/5-12)+'" width="32" height="32" rx="3" fill="'+colors[Math.abs(Math.round(n(p[3])))%4]+'" fill-opacity="'+n(p[4],.15,1)+'" transform="rotate('+n(p[2])+' '+n(p[0])/5+' '+n(p[1])/5+')" stroke="#f8e8cb"/>':'').join('');
    else if(art.kind==='bonsai-topiary'){const points=[];body='<path d="M49 106h62l-8 12H57Z" fill="#bf8c75"/>';for(const p of params.slice(0,20)){if(!Array.isArray(p))continue;const start=points[Math.round(n(p[0]))]||[80,107],angle=n(p[2])*Math.PI/180,end=[start[0]+Math.cos(angle)*n(p[1],0,100)*.55,start[1]+Math.sin(angle)*n(p[1],0,100)*.55];points.push(end);if(p[4])body+='<path d="M'+start.join(' ')+'L'+end.join(' ')+'" stroke="#bda380" stroke-width="4"/><ellipse cx="'+end[0]+'" cy="'+end[1]+'" rx="17" ry="10" fill="#86d9ab"/>';}}
    else if(art.kind==='perspective-camera'){const objects=mission?.setup?.content?.sceneObjects||[],[x,z,yaw,focal]=params,c=Math.cos(n(yaw)),si=Math.sin(n(yaw)),f=90+n(focal)*3;body='<rect x="5" y="5" width="150" height="110" fill="#c3d6d5"/><rect x="5" y="84" width="150" height="31" fill="#77917e"/>';const projections=objects.map(o=>{const dx=o.x-n(x),dz=o.z-n(z),depth=dx*si+dz*c;return{obj:o,depth,x:80+(dx*c-dz*si)/depth*f/4.5,y:90-o.h/depth*f/4.5,w:o.w/depth*f/4.5,h:o.h/depth*f/4.5};}).filter(p=>p.depth>.2).sort((a,b)=>b.depth-a.depth);for(const p of projections){const color=/^#[a-f0-9]{6}$/i.test(p.obj.color)?p.obj.color:'#47775c';body+=p.obj.subject?'<circle cx="'+p.x+'" cy="'+(p.y+p.h*.15)+'" r="'+p.w*.35+'" fill="'+color+'"/><rect x="'+(p.x-p.w/2)+'" y="'+(p.y+p.h*.3)+'" width="'+p.w+'" height="'+p.h*.7+'" fill="#a97784"/>':'<path d="M'+(p.x-p.w/2)+' 90L'+p.x+' '+p.y+'L'+(p.x+p.w/2)+' 90Z" fill="'+color+'"/>';}body+='<path d="M54 7V112M106 7V112M7 42H153M7 79H153" stroke="#ffffff66"/>';}
    else if(art.kind==='print-register')body=params.slice(0,4).map((p,i)=>{if(!Array.isArray(p))return '';const x=80+n(p[0])/5,y=62+n(p[1])/5,scale=n(p[4],.5,1.5),width=60*scale;return'<rect x="'+(x-width/2)+'" y="'+(y-width/2)+'" width="'+width+'" height="'+width+'" rx="8" fill="'+['#25d9f8','#ff66b3','#ffd166','#19293b'][i]+'" fill-opacity="'+n(p[3],.1,1)+'" transform="rotate('+n(p[2])+' '+x+' '+y+')"/>';}).join('');
    return body?'<svg viewBox="0 0 160 124" aria-hidden="true"><rect width="160" height="124" rx="12" fill="#213a58"/>'+body+'</svg>':'';
  }
  function mount(config){
    const {root,entry,baseEngine,owner,bridge}=config,doc=root.ownerDocument,C=scope.HHAllGameCampaignCore,store=config.store||scope.HHAllGameCampaignStore.create();
    let spec=null,progress=null,checkpoint=null,mission=null,active=false,disposed=false,preparing=null,terminalRecorded=false,writeQueue=Promise.resolve(),lastSave=0,lastCheckpoint='',hintIndex=0,lastStory='',readOnly=false,storyCollapsed=false;
    const panel=doc.createElement('section');panel.className='ag-journey';panel.innerHTML='<nav class="ag-mode-tabs" aria-label="Chế độ chơi"><button type="button" data-ag-quick aria-pressed="true">Chơi nhanh</button><button type="button" data-ag-journey aria-pressed="false">Hành trình</button><button type="button" data-ag-voyage aria-pressed="false">Chương mới</button></nav><div data-ag-map hidden><div class="ag-journey-heading"><div><h2>Bản đồ hành trình</h2><p data-ag-campaign-copy></p></div><button type="button" data-ag-campaign-resume hidden>Tiếp tục ván đang lưu</button></div><output data-ag-campaign-notice role="status"></output><div class="ag-chapter-list" data-ag-chapters></div><p class="ag-save-note">Tiến trình lưu theo tài khoản trên thiết bị này. Giữ tối đa 32 ván campaign đang chơi; kết quả các màn vẫn được giữ.</p></div><div class="ag-mission-heading" data-ag-mission hidden></div>';
    root.querySelector('.ag-workspace').before(panel);
    const map=panel.querySelector('[data-ag-map]'),chapters=panel.querySelector('[data-ag-chapters]'),notice=panel.querySelector('[data-ag-campaign-notice]'),missionHeading=panel.querySelector('[data-ag-mission]');
    const savedIndicator=doc.createElement('output');savedIndicator.className='ag-campaign-storage';savedIndicator.setAttribute('role','status');panel.append(savedIndicator);
    const story=doc.createElement('section');story.className='ag-story';story.hidden=true;story.setAttribute('aria-label','Câu chuyện và lựa chọn');root.querySelector('.ag-stage-scroll').before(story);
    const footer=doc.createElement('div');footer.className='ag-campaign-controls';footer.hidden=true;footer.innerHTML='<button type="button" data-ag-campaign-map>Bản đồ chương</button><button type="button" data-ag-campaign-hint>Gợi ý từng bước</button><button type="button" data-ag-campaign-next hidden>Màn tiếp theo →</button><output data-ag-campaign-hint-text></output>';root.querySelector('.ag-summary').after(footer);
    const report=result=>{if(disposed)return;if(result?.ok===false){notice.textContent=result.error;const output=root.querySelector('[data-ag-storage]');if(output)output.textContent=result.error;}};
    const enqueue=work=>{if(readOnly)return Promise.resolve({ok:false,error:'Phiên này chỉ giữ tạm; save chưa tương thích được bảo toàn.'});if(!disposed)savedIndicator.textContent='Đang lưu trên thiết bị…';writeQueue=writeQueue.then(work).then(result=>{report(result);if(!disposed)savedIndicator.textContent=result?.ok?'Đã lưu cập nhật trên thiết bị.':result?.error||'Chưa xác nhận được lần lưu.';return result;}).catch(error=>report({ok:false,error:error.message}));return writeQueue;};
    const voyageButton=panel.querySelector('[data-ag-voyage]');
    const isVoyage=m=>Boolean(m&&m.chapter===scope.HHAllGameVoyage?.CHAPTER);
    function resumeTarget(){
      if(!spec||!checkpoint)return null;
      const next=spec.missions.find(m=>m.id===checkpoint.missionId);
      if(!next)return null;
      if(isVoyage(next))return checkpoint.contentVersion===spec.contentVersion&&scope.HHAllGameVoyage.stateValid(checkpoint.state,next.id)?next:null;
      return [spec.contentVersion||1,spec.previousContentVersion].includes(checkpoint.contentVersion)?next:null;
    }
    function drawMap(){if(!spec||disposed)return;const completed=Object.keys(progress.completed).length;panel.querySelector('[data-ag-campaign-copy]').textContent=completed+' / '+spec.missions.length+' màn đã hoàn thành · '+spec.chapters.length+' chương';
      chapters.innerHTML=spec.chapters.map(chapter=>'<section class="ag-chapter"'+(chapter.id===scope.HHAllGameVoyage?.CHAPTER?' data-voyage-chapter':'')+'><header><span>'+esc(chapter.title)+'</span><p>'+esc(chapter.summary||'')+'</p></header><div>'+spec.missions.filter(m=>m.chapter===chapter.id).map(m=>{const done=progress.completed[m.id],unlocked=C.available(spec,m,progress);return'<button type="button" data-ag-mission-id="'+esc(m.id)+'" '+(!unlocked?'disabled':'')+(mission?.id===m.id?' aria-current="step"':'')+'><span class="ag-mission-number">'+(done?'✓':spec.missions.indexOf(m)+1)+'</span><span><strong>'+esc(m.title)+'</strong><small>'+esc(m.objective)+'</small></span><em>'+(!unlocked?'Chưa mở':done?'Chơi lại':'Khám phá')+'</em></button>';}).join('')+'</div></section>').join('');
      const oldGallery=map.querySelector('.ag-artwork-gallery');oldGallery?.remove();const galleryItems=Object.entries(progress.flags).filter(([key])=>key.startsWith('art-')).map(([key,value])=>{const m=spec.missions.find(m=>m.id===key.slice(4)),preview=typeof value==='string'?artworkPreview(value,m):'';return m&&preview?'<figure>'+preview+'<figcaption>'+esc(m.title)+'</figcaption></figure>':'';}).filter(Boolean);if(galleryItems.length){const gallery=doc.createElement('section');gallery.className='ag-artwork-gallery';gallery.innerHTML='<h3>Bộ sưu tập của bạn · '+galleryItems.length+' tác phẩm</h3><div>'+galleryItems.join('')+'</div>';chapters.after(gallery);}
      panel.querySelector('[data-ag-campaign-resume]').hidden=!resumeTarget();
    }
    function prepare(){
      if(spec)return Promise.resolve(spec);
      if(preparing)return preparing;
      notice.textContent='Đang tải nội dung hành trình…';
      preparing=(async()=>{
        const [original,voyage,saved,snapshot]=await Promise.all([
          baseEngine.campaign||ensure(entry,doc),
          script(doc,'all-game-voyage.js','HHAllGameVoyage').catch(()=>null),
          store.read(owner,entry.id),store.read(owner,entry.id,'checkpoints')
        ]);
        if(disposed)return null;
        const validation=C.validateSpec(original);
        if(!validation.ok)throw Error('Gói nội dung chưa hoàn chỉnh: '+validation.errors[0]);
        spec=voyage?voyage.extend(entry,original):original;
        report(saved);report(snapshot);
        const missingVoyage=!voyage&&(Object.keys(saved.value?.progress?.completed||{}).some(id=>id.startsWith('voyage-'))||snapshot.value?.missionId?.startsWith('voyage-'));
        readOnly=missingVoyage||!saved.ok||!snapshot.ok||saved.value?.progress?.contentVersion>(spec.contentVersion||1)||snapshot.value?.contentVersion>(spec.contentVersion||1);
        progress=C.normalizeProgress(spec,saved.ok?saved.value?.progress:null);
        checkpoint=snapshot.ok?snapshot.value:null;
        if(missingVoyage)notice.textContent='Chương đã lưu cần được tải lại. Bấm Chương mới để thử lại.';
        else if(readOnly)notice.textContent='Save chưa tương thích hoặc chưa đọc được. Bạn có thể chơi tạm; dữ liệu gốc được bảo toàn.';
        else if(!voyage)notice.textContent='Chương mới chưa tải được. Bấm Chương mới để thử lại.';
        else if(checkpoint&&!resumeTarget())notice.textContent='Ván đã lưu chưa mở được. Bạn có thể chọn một màn trên bản đồ.';
        else notice.textContent='';
        drawMap();return spec;
      })().catch(error=>{if(!disposed)notice.textContent=error.message;return null;}).finally(()=>{preparing=null;});
      return preparing;
    }
    function select(m,snapshot){if(!spec||!C.available(spec,m,progress))return;bridge.pause();active=true;mission=m;terminalRecorded=false;hintIndex=0;lastStory='';progress.activeMission=m.id;const engine=C.createEngine(spec,baseEngine,m.id,{progress:C.clone(progress)}),state=snapshot||engine.create({difficulty:'normal',seed:C.hash(entry.id+':'+m.id)});if(snapshot)state.campaign={version:C.VERSION,gameId:spec.id,mission:m.id,chapter:m.chapter,contentVersion:spec.contentVersion||1};panel.querySelector('[data-ag-quick]').setAttribute('aria-pressed','false');panel.querySelector('[data-ag-journey]').setAttribute('aria-pressed',String(!isVoyage(m)));voyageButton.setAttribute('aria-pressed',String(isVoyage(m)));map.hidden=true;missionHeading.hidden=false;missionHeading.innerHTML='<span>'+esc(spec.chapters.find(c=>c.id===m.chapter)?.title||'Hành trình')+'</span><h2>'+esc(m.title)+'</h2><p>'+esc(m.objective)+'</p>';footer.hidden=false;footer.querySelector('[data-ag-campaign-next]').hidden=true;footer.querySelector('[data-ag-campaign-hint-text]').textContent='';story.hidden=true;bridge.activate(engine,state,{restored:!!snapshot,mission:m});const difficulty=root.querySelector('[data-ag-difficulty]');if(difficulty){difficulty.value='normal';difficulty.disabled=true;difficulty.title='Hành trình dùng thử thách biên soạn tiêu chuẩn; độ khó Chơi nhanh được giữ riêng.';}enqueue(()=>store.saveProgress(owner,entry.id,C.clone(progress)));}
    async function showMap(){
      bridge.pause();map.hidden=false;
      await prepare();
      if(disposed)return;
      drawMap();panel.scrollIntoView({block:'start',behavior:'auto'});
    }
    async function openVoyage(){
      bridge.pause();
      if(spec&&!scope.HHAllGameVoyage)spec=null;
      map.hidden=false;
      if(!await prepare()||disposed)return;
      const available=spec.missions.filter(m=>isVoyage(m)&&C.available(spec,m,progress));
      const saved=available.find(m=>m===resumeTarget());
      const next=saved||available.find(m=>!progress.completed[m.id]);
      if(next){
        select(next,saved?C.clone(checkpoint.state):null);
        const start=root.querySelector('[data-ag-start]');
        start?.focus({preventScroll:true});
        root.querySelector('.ag-stage-panel')?.scrollIntoView({block:'start',behavior:'auto'});
      }else{
        map.querySelector('[data-voyage-chapter]')?.scrollIntoView({block:'start',behavior:'auto'});
      }
    }
    function checkpointMarker(session){
      const voyage=session?.state?.voyage;
      return voyage?[voyage.id,voyage.round,voyage.phase,voyage.reserves].join(':'):'';
    }
    function save(session){if(!active||!spec||!mission||!session?.started)return Promise.resolve({ok:true});lastSave=Date.now();lastCheckpoint=checkpointMarker(session);const state=session.state.status==='playing'?C.clone(session.state):null,currentProgress=C.clone(progress),selected=mission;return enqueue(async()=>{const a=await store.saveProgress(owner,entry.id,currentProgress);if(!a.ok)return a;const result=await store.saveCheckpoint(owner,entry.id,selected.id,spec.contentVersion||1,state);if(result.ok)checkpoint=state?{missionId:selected.id,contentVersion:spec.contentVersion||1,state}:null;return result;});}
    function record(state){if(!active||!spec||!mission)return;if(state.status==='playing'){terminalRecorded=false;return;}if(terminalRecorded)return;terminalRecorded=true;const result=C.outcome(spec,state,mission);if(result.complete){progress=C.applyCompletion(spec,mission,progress,result);checkpoint=null;const snapshot=C.clone(progress),finishedId=mission.id;enqueue(async()=>{const saved=await store.saveProgress(owner,entry.id,snapshot);if(!saved.ok)return saved;return store.saveCheckpoint(owner,entry.id,finishedId,spec.contentVersion||1,null);});drawMap();}const next=nextMission();footer.querySelector('[data-ag-campaign-next]').hidden=!result.complete||!next;}
    function nextMission(){
      return spec?.missions.find(m=>isVoyage(m)===isVoyage(mission)&&!progress.completed[m.id]&&C.available(spec,m,progress));
    }
    function renderState(description,session){if(session.state.voyage)root.dataset.voyagePhase=session.state.voyage.phase;else root.removeAttribute('data-voyage-phase');if(!active){story.hidden=true;return;}if(session.state.status==='playing')terminalRecorded=false;const s=description.story;const signature=JSON.stringify([s,session.started,session.paused,session.state.status]);if(lastStory===signature)return;lastStory=signature;const focused=story.contains(doc.activeElement)?doc.activeElement:null,choiceId=focused?.dataset.agStoryChoice;story.hidden=!s;if(s){story.innerHTML='<div class="ag-story-heading"><span>'+esc(s.speaker||'Nhật ký hành trình')+'</span><button type="button" data-ag-story-toggle aria-expanded="'+!storyCollapsed+'">'+(storyCollapsed?'Đọc lại lời dẫn':'Thu lời dẫn')+'</button></div><p data-ag-story-text '+(storyCollapsed?'hidden':'')+'>'+esc(s.text||'')+'</p>'+(s.summary?'<p class="ag-story-recap">'+esc(s.summary)+'</p>':'')+'<div>'+(s.choices||[]).map(choice=>'<button type="button" data-ag-story-choice="'+esc(choice.id)+'" '+(choice.disabled||!session.started||session.paused||session.state.status!=='playing'?'disabled':'')+'>'+esc(choice.label)+'</button>').join('')+'</div>';if(focused){const next=[...story.querySelectorAll('[data-ag-story-choice]:not([disabled])')].find(button=>button.dataset.agStoryChoice===choiceId)||story.querySelector('[data-ag-story-choice]:not([disabled]),[data-ag-story-toggle]');next?.focus({preventScroll:true});}}else if(focused)root.querySelector('[data-ag-canvas]')?.focus({preventScroll:true});}
    const click=async event=>{const button=event.target.closest('button');if(!button)return;if(button.matches('[data-ag-journey],[data-ag-campaign-map]'))void showMap();if(button===voyageButton)void openVoyage();if(button.matches('[data-ag-quick]')){bridge.pause();active=false;mission=null;map.hidden=true;missionHeading.hidden=true;footer.hidden=true;story.hidden=true;panel.querySelector('[data-ag-quick]').setAttribute('aria-pressed','true');panel.querySelector('[data-ag-journey]').setAttribute('aria-pressed','false');voyageButton.setAttribute('aria-pressed','false');bridge.classic();}if(button.dataset.agMissionId){const selected=spec?.missions.find(m=>m.id===button.dataset.agMissionId);if(selected)select(selected);}if(button.matches('[data-ag-campaign-resume]')){const selected=resumeTarget();if(selected)select(selected,C.clone(checkpoint.state));}if(button.matches('[data-ag-campaign-next]')){const next=nextMission();if(next)select(next);}if(button.matches('[data-ag-campaign-hint]')&&mission){const steps=mission.hintSteps||[];footer.querySelector('[data-ag-campaign-hint-text]').textContent=steps[Math.min(hintIndex++,steps.length-1)]||'Đọc mục tiêu và phản hồi của sân chơi.';}};
    const choose=event=>{const toggle=event.target.closest('[data-ag-story-toggle]');if(toggle){storyCollapsed=!storyCollapsed;toggle.setAttribute('aria-expanded',String(!storyCollapsed));toggle.textContent=storyCollapsed?'Đọc lại lời dẫn':'Thu lời dẫn';story.querySelector('[data-ag-story-text]').hidden=storyCollapsed;}const choice=event.target.closest('[data-ag-story-choice]');if(choice&&!choice.disabled)bridge.send({type:'command',id:choice.dataset.agStoryChoice.startsWith('story-')?choice.dataset.agStoryChoice:'story-'+choice.dataset.agStoryChoice});};
    panel.addEventListener('click',click);footer.addEventListener('click',click);story.addEventListener('click',choose);
    if(resumes.delete(resumeKey(owner,entry.id)))void showMap().then(()=>{const selected=resumeTarget();if(selected&&!disposed)select(selected,C.clone(checkpoint.state));});
    return Object.freeze({isActive:()=>active,getTheme:()=>{if(!active||!mission||!spec)return null;if(isVoyage(mission))return spec.chapters.find(c=>c.id===mission.chapter)?.theme;if(entry.release==='atlas')return null;const chapter=Math.max(0,spec.chapters.findIndex(c=>c.id===mission.chapter)),worlds=['action','story','coop'].includes(spec.model)?['forest','alpine','temple','solar','sea']:['workshop','city','garden','space','cafe'];return worlds[chapter%worlds.length];},getDifficulty:()=>active?'normal':bridge.getDifficulty(),getSeed:()=>mission?C.hash(entry.id+':'+mission.id):null,getMission:()=>mission,getProgress:()=>progress,getBest:()=>progress?.completed[mission?.id]?.score||0,save,record,renderState,maybeSave(session){if(active&&session.state.status==='playing'&&(checkpointMarker(session)!==lastCheckpoint||Date.now()-lastSave>5000))void save(session);},destroy(){disposed=true;panel.removeEventListener('click',click);footer.removeEventListener('click',click);story.removeEventListener('click',choose);panel.remove();footer.remove();story.remove();void writeQueue.finally(()=>store.close?.());}});
  }
  const api=Object.freeze({ensure,mount,resumeOnOpen:(owner,id)=>resumes.add(resumeKey(owner,id))});scope.HHAllGameCampaignUI=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
