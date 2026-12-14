(function(scope){
  'use strict';
  const VERSION=1,KEY='hh.all-game.library.v1',WIDTH=720,HEIGHT=480;
  const BASE_CATALOG=[
    ['snake','Neon Snake','arcade','Phản xạ','Lái rắn thu năng lượng, tránh tường và chính mình.','Mũi tên hoặc WASD để rẽ. Không thể quay ngược ngay lập tức.','#75f3bc','⌁','2–5 phút'],
    ['breakout','Prism Breaker','arcade','Phản xạ','Bật bóng phá các lớp gạch qua ba màn thử thách.','Trái/phải hoặc kéo trên sân để di chuyển. Space / Hành động để phóng bóng.','#67dcff','▰','3 màn'],
    ['star-guard','Star Guard','arcade','Hành động','Bảo vệ quỹ đạo trước các đợt tàu địch và trận cuối.','Mũi tên / WASD để di chuyển; giữ Space / Hành động để bắn.','#ff89ce','✦','4 đợt'],
    ['merge','Neon Merge','puzzles','Trí tuệ','Trượt các ô cùng giá trị, xây chuỗi ghép số tới 2048.','Mũi tên / WASD hoặc vuốt để trượt. Hoàn tác nước đi bằng nút ↶.','#ffc875','▦','Không giới hạn'],
    ['mines','Crystal Mines','puzzles','Trí tuệ','Suy luận từ các con số và đánh dấu vùng nguy hiểm.','Bấm ô để mở; chuột phải hoặc bật Cắm cờ để đánh dấu. Ô mở đầu luôn an toàn.','#ad9cff','✧','3 mức khó'],
    ['memory','Memory Constellation','puzzles','Thư giãn','Ghép các biểu tượng giống nhau bằng trí nhớ của bạn.','Bấm hai thẻ; thẻ chưa khớp tự úp sau một nhịp. Có thể dùng mũi tên và Enter.','#f4a6df','❖','3 mức khó'],
    ['block-drop','Block Drop','adventure','Trí tuệ','Xếp các khối rơi, hoàn thành hàng và tăng cấp độ.','Trái/phải để dịch; lên để xoay; xuống để hạ nhanh; Space / Hành động để thả.','#7ce5ed','▧','Theo cấp độ'],
    ['crate-lab','Crate Lab','adventure','Trí tuệ','Đẩy các khối năng lượng về đúng đích trong mê cung.','Mũi tên / WASD để đi. Chỉ đẩy, không kéo; dùng Hoàn tác khi bị kẹt.','#e3e986','▣','Nhiều màn'],
    ['orbit-runner','Orbit Runner','adventure','Hành động','Chạy, nhảy, thu vật phẩm và vượt các chặng không gian.','Trái/phải để chạy; lên / Space / Hành động để nhảy. Tới cổng để qua màn.','#95b4ff','↗','3 chặng']
  ].map(([id,title,bundle,category,description,controls,accent,icon,length])=>Object.freeze({id,title,bundle,category,description,controls,accent,icon,length,route:'/all-game/'+id}));
  const extra=scope.HHAllGameCatalog||(typeof require==='function'?require('./all-game-catalog.js'):[]);
  const atlas=scope.HHAllGameAtlasCatalog||(typeof require==='function'?require('./all-game-atlas-catalog.js'):[]);
  const CATALOG=Object.freeze([...BASE_CATALOG,...extra,...atlas]);
  const BUNDLES={arcade:{api:'HHAllGameArcade',url:'all-game-arcade.js?v=5'},puzzles:{api:'HHAllGamePuzzles',url:'all-game-puzzles.js?v=5'},adventure:{api:'HHAllGameAdventure',url:'all-game-adventure.js?v=5'},'pack-puzzles':{api:'HHAllGamePackPuzzles',url:'all-game-pack-puzzles.js?v=5'},'pack-arcade':{api:'HHAllGamePackArcade',url:'all-game-pack-arcade.js?v=5'},'pack-casual':{api:'HHAllGamePackCasual',url:'all-game-pack-casual.js?v=5'}};
  Object.assign(BUNDLES,Object.fromEntries(['strategy-fields','strategy-combat','strategy-board','strategy-table','action-combat','action-physics','action-world','action-motion','management-workshop','management-world'].map(name=>[name,{api:'HHAllGame'+name.split('-').map(w=>w[0].toUpperCase()+w.slice(1)).join(''),url:'all-game-'+name+'.js?v=2'}])));
  Object.assign(BUNDLES,Object.fromEntries(['sports','precision','vehicles','cards','board','music','logic','physics','services','production','narrative','rpg','action','coop','engineering','science','language','creative','classic','social'].map(group=>{const name='exp-'+group;return [name,{api:'HHAllGameExp'+group[0].toUpperCase()+group.slice(1),url:'all-game-'+name+'.js?v='+(['cards','social','action'].includes(group)?3:2)}];})));
  for(const pack of ['motion','strategy','play']){
    const bundle='atlas-'+pack;
    BUNDLES[bundle]={api:'HHAllGameAtlas'+pack[0].toUpperCase()+pack.slice(1),url:'all-game-'+bundle+'.js?v='+(pack==='strategy'?1:2)};
  }
  const ATLAS_CORE={api:'HHAllGameAtlasCore',url:'all-game-atlas-core.js?v=1'};
  const PAGE_SIZE=24;
  const sessions=new Map(),loads=new Map();let active=null,serial=0;
  let libraryReturn=null,resumeRequest=null;
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase();
  const gamesById=new Map(CATALOG.map(game=>[game.id,game]));
  const ids=new Set(gamesById.keys());
  const searchWords=new Map(CATALOG.map(g=>[g.id,norm([g.id,g.title,g.description,g.category,g.genre,g.mechanic,...(g.tags||[])].join(' ')).split(/[^a-z0-9]+/)]));
  const atlasGenres=[...new Set(atlas.map(game=>game.genre))];
  const atlasOrder=new Map(atlas.map((game,index)=>[game.id,index%16*25+game.genreNumber]));
  const isNewRelease=game=>game.release===(atlas.length?'atlas':'expansion');
  const releaseRank=game=>game.release==='atlas'?2:game.release==='expansion'?1:0;
  const CHECKPOINT_KEY='hh.all-game.checkpoints.v1',checkpointKey=owner=>CHECKPOINT_KEY+':'+encodeURIComponent(owner),recordKey=(id,difficulty)=>id+'|'+difficulty+'|1';
  function validSnapshot(state,id){
    if(!state||typeof state!=='object'||state.id!==id||state.status!=='playing')return false;
    const game=gamesById.get(id);
    if(game?.release==='atlas'&&(!Number.isInteger(state.atlasStage)||state.atlasStage<0||state.atlasStage>=game.journey.missions))return false;
    const queue=[[state,0]];let count=0;while(queue.length){const [value,depth]=queue.pop();if(++count>18000||depth>22)return false;if(typeof value==='number'&&!Number.isFinite(value)||typeof value==='string'&&value.length>4000)return false;if(value&&typeof value==='object'){const values=Object.values(value);if(values.length>2500)return false;for(const child of values)queue.push([child,depth+1]);}}return true;
  }
  function checkpointItems(storage,owner){try{const raw=storage?.getItem(checkpointKey(owner));if(!raw||raw.length>1500000)return[];const data=JSON.parse(raw);if(data?.version!==1||!Array.isArray(data.items))return[];return data.items.slice(-8).filter(item=>item&&ids.has(item.id)&&['easy','normal','hard'].includes(item.difficulty)&&item.rules===1&&validSnapshot(item.state,item.id));}catch{return[];}}
  function readCheckpoint(storage,owner,id,difficulty){const found=checkpointItems(storage,owner).find(item=>item.id===id&&item.difficulty===difficulty);return found?JSON.parse(JSON.stringify(found.state)):null;}
  function saveCheckpoint(storage,owner,id,difficulty,state){try{if(!storage?.setItem)throw Error('unavailable');let items=checkpointItems(storage,owner).filter(item=>item.id!==id||item.difficulty!==difficulty);if(state?.status==='playing'){if(!validSnapshot(state,id))throw Error('invalid');const snapshot=JSON.stringify(state);if(snapshot.length>160000)throw Error('large');items.push({id,difficulty,rules:1,savedAt:Date.now(),state:JSON.parse(snapshot)});}storage.setItem(checkpointKey(owner),JSON.stringify({version:1,items:items.slice(-8)}));return{ok:true};}catch{return{ok:false,error:'Chưa lưu được điểm tiếp tục. Phiên vẫn giữ tạm trong lần mở này.'};}}
  function account(options={}){return String(options.currentUser?.id||options.currentUser?._id||options.currentUser?.email||'guest').slice(0,300);}
  const keyFor=owner=>KEY+':'+encodeURIComponent(owner);
  function normalizeData(input){
    const raw=input&&typeof input==='object'?input:{},bests=Object.create(null);
    for(const id of ids){const item=raw.bests?.[id];if(!item||typeof item!=='object')continue;bests[id]={score:Math.max(0,Math.min(1e12,Number(item.score)||0)),plays:Math.max(0,Math.min(1e9,Math.floor(Number(item.plays)||0))),wins:Math.max(0,Math.min(1e9,Math.floor(Number(item.wins)||0)))};}
    const records=Object.create(null);for(const id of ids)for(const difficulty of ['easy','normal','hard']){const key=recordKey(id,difficulty),item=raw.records?.[key];if(item&&typeof item==='object')records[key]={score:Math.max(0,Math.min(1e12,Number(item.score)||0)),plays:Math.max(0,Math.min(1e9,Math.floor(Number(item.plays)||0))),wins:Math.max(0,Math.min(1e9,Math.floor(Number(item.wins)||0)))};}
    return{version:VERSION,favorites:[...new Set((Array.isArray(raw.favorites)?raw.favorites:[]).filter(id=>ids.has(id)))],recents:[...new Set((Array.isArray(raw.recents)?raw.recents:[]).filter(id=>ids.has(id)))].slice(0,9),bests,records,difficulty:['easy','normal','hard'].includes(raw.difficulty)?raw.difficulty:'normal',motion:raw.motion!==false};
  }
  function read(storage,owner){try{const raw=storage?.getItem(keyFor(owner));if(raw&&raw.length>350000)return normalizeData();const data=raw?JSON.parse(raw):null;return normalizeData(data?.version===VERSION?data:null);}catch{return normalizeData();}}
  function save(storage,owner,data){try{if(!storage?.setItem)throw Error('unavailable');storage.setItem(keyFor(owner),JSON.stringify(normalizeData(data)));return{ok:true};}catch{return{ok:false,error:'Chưa lưu được trên thiết bị. Dữ liệu hiện chỉ giữ trong lần mở này.'};}}
  function filter(query='',category='all',favoritesOnly=false,favorites=[],accepts=()=>true){
    const text=norm(query).trim().replace(/^#?\/?all-game\//,'');
    const terms=text.split(/[^a-z0-9]+/).filter(Boolean),words=g=>searchWords.get(g.id);
    const rows=CATALOG.filter(g=>(category==='all'||g.category===category)&&(!favoritesOnly||favorites.includes(g.id))&&accepts(g)&&terms.every(term=>words(g).some(word=>word.startsWith(term))));
    const direct=rows.find(g=>g.id===text);
    if(direct)return [direct];
    const exact=rows.filter(g=>terms.every(term=>words(g).includes(term)));return exact.length?exact:rows;
  }
  function poster(g,namespace='card'){
    if(g.release==='atlas')return `<img class="ag-atlas-poster" src="/assets/all-game/atlas/${esc(g.id)}.webp?v=2" width="480" height="320" alt="" loading="${namespace==='intro'?'eager':'lazy'}" decoding="async">`;
    if(scope.HHAllGameScenes)return scope.HHAllGameScenes.thumbnail(g.id,namespace);
    const forms={snake:'<path d="M65 85H95V55H130V80H165V45H190"/>',breakout:'<path d="M60 35H95M105 35H140M150 35H185M60 55H95M105 55H140M150 55H185M100 105H150"/><circle cx="130" cy="78" r="7"/>','star-guard':'<path d="M125 35L145 90L125 78L105 90Z M65 35h10m100 15h10M90 110h10"/>',merge:'<rect x="68" y="30" width="48" height="42" rx="9"/><rect x="125" y="30" width="48" height="42" rx="9"/><rect x="125" y="80" width="48" height="42" rx="9"/><text x="92" y="58">4</text><text x="149" y="58">8</text><text x="149" y="108">16</text>',mines:'<path d="M90 25V110M125 25V110M160 25V110M65 50H185M65 85H185"/><circle cx="143" cy="68" r="8"/>',memory:'<rect x="65" y="30" width="48" height="76" rx="9"/><rect x="138" y="30" width="48" height="76" rx="9"/><path d="M89 48L98 66L89 84L80 66ZM162 48L171 66L162 84L153 66Z"/>','block-drop':'<path d="M80 30h30v30h30v30H80ZM150 90h30v30h-90v-30"/>','crate-lab':'<path d="M65 30h120v90H65ZM95 55h35v35H95ZM95 55l35 35M130 55L95 90"/><circle cx="160" cy="75" r="9"/>','orbit-runner':'<path d="M55 110h55M140 85h55M110 55l20-25 15 22M120 45l-12 27 23 10M128 83l-10 20M132 83l18 10"/>'};
    return `<svg viewBox="0 0 250 145" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${forms[g.id]||`<path d="M65 40h120v70H65zM80 65h30m-15-15v30M145 62h1m20 18h1"/><text x="125" y="133">${esc(g.icon)}</text>`}</g></svg>`;
  }

  function icon(name){
    const paths={play:'M9 5l11 7-11 7V5Z',grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',search:'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15Zm5-2 5 5',heart:'M20.5 5.5c-2.4-2.5-5.7-1-8.5 1.5-2.8-2.5-6.1-4-8.5-1.5-4.5 5 3 11 8.5 15 5.5-4 13-10 8.5-15Z',trophy:'M7 3h10v7a5 5 0 0 1-10 0V3ZM7 5H3v3a4 4 0 0 0 4 4M17 5h4v3a4 4 0 0 1-4 4M12 15v5M8 21h8',pause:'M7 4h3v16H7zM14 4h3v16h-3z',restart:'M4 8a9 9 0 1 1-1 7M4 3v6h6',arrow:'M5 12h14M13 6l6 6-6 6',home:'m3 10 9-7 9 7M5 9v12h5v-7h4v7h5V9',spark:'m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z',clock:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7v5l4 2',shield:'m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3ZM8 12l3 3 5-6',motion:'M3 7h13M6 12h15M3 17h13',fullscreen:'M9 3H3v6M15 3h6v6M3 15v6h6M21 15v6h-6',gamepad:'M8 7h8c4 0 7 11 3 12-2 1-4-3-7-3s-5 4-7 3C1 18 4 7 8 7ZM7 10v5M4.5 12.5h5M16 11h.1M18 14h.1'};
    return '<svg class="ag-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="'+(paths[name]||paths.spark)+'"/></svg>';
  }
  function themeFor(g){return scope.HHAllGameScenes?.visual(g.id)||{primary:g.accent,secondary:'#a684ff',warm:'#ffd166'};}

  function loadBundle(config,doc){
    if(scope[config.api])return Promise.resolve(scope[config.api]);
    if(!loads.has(config.url))loads.set(config.url,new Promise((resolve,reject)=>{const script=doc.createElement('script');script.src=config.url;script.async=true;let timer;
      const finish=error=>{clearTimeout(timer);script.onload=script.onerror=null;if(error){loads.delete(config.url);script.remove();reject(error);}else resolve(scope[config.api]);};
      script.onload=()=>scope[config.api]?finish():finish(Error('Engine chưa cung cấp game.'));
      script.onerror=()=>finish(Error('Không tải được game. Hãy kiểm tra mạng rồi thử lại.'));
      timer=setTimeout(()=>finish(Error('Tải game quá lâu. Có thể thử lại.')),20000);doc.head.append(script);
    }));
    return loads.get(config.url);
  }
  async function ensure(entry,doc){
    if(entry.release==='atlas')await loadBundle(ATLAS_CORE,doc);
    const pack=await loadBundle(BUNDLES[entry.bundle],doc),game=pack.games?.[entry.id];
    if(!game?.create||!game.step||!game.draw)throw Error('Game chưa sẵn sàng.');
    return game;
  }
  function mount(root,options={}){
    if(!root?.ownerDocument)return null;unmount();const doc=root.ownerDocument,owner=account(options);let storage=options.storage;
    if(storage===undefined){try{storage=scope.localStorage;}catch{storage=null;}}
    const data=read(storage,owner),savedGames=checkpointItems(storage,owner),entry=gamesById.get(options.gameId);let disposed=false,engine=null,session=null,raf=0,last=0,lastHUD='',lastBoard='',boardNodes=[],frameCount=0,flagMode=false,faulted=false;
    let campaign=null,baseEngine=null,view3d=null;const campaignCatalog=scope.HHAllGameCampaignCatalog||{},campaignProgress=new Map(),campaignSnapshots=new Map();
    if(libraryReturn && libraryReturn.owner!==owner) libraryReturn=null;
    const returned=entry?null:libraryReturn;
    if(returned)libraryReturn=null;
    const resumed=entry&&resumeRequest?.owner===owner&&resumeRequest.id===entry.id?resumeRequest:null;
    resumeRequest=null;
    let gameDifficulty=entry?.difficultyModes?.length===1?'normal':resumed?.difficulty||data.difficulty;
    const off=[],held=Object.create(null),sessionKey=(difficulty=session?.difficulty||gameDifficulty)=>JSON.stringify([owner,entry?.id,difficulty]);let focusedCell=0;
    const listen=(target,name,fn,opts)=>{target.addEventListener(name,fn,opts);off.push(()=>target.removeEventListener(name,fn,opts));};
    root.className='all-game';root.dataset.allGameMounted='true';root.dataset.motion=String(data.motion);root.dataset.game=entry?.id||'library';root.dataset.visualVersion='5';root.dataset.result=entry?'loading':'library';if(!entry){root.style.removeProperty('--ag-accent');root.style.removeProperty('--ag-secondary');}
    if(entry&&scope.HHAllGameScenes){const profile=scope.HHAllGameScenes.profiles[entry.id];root.dataset.scene=profile?.theme||'space';root.style.setProperty('--ag-scene',`url("data:image/svg+xml,${encodeURIComponent((scope.HHAllGameScenes.backdrop||scope.HHAllGameScenes.thumbnail)(entry.id))}")`);root.style.setProperty('--ag-scene-light',profile?.palette[2]||entry.accent);}

    const categories=[...new Set(CATALOG.map(g=>g.category))],sceneAPI=scope.HHAllGameScenes;
    const journeyFor=game=>game?.journey||campaignCatalog[game?.id];
    const journeyAPI=scope.HHAllGameCampaignCore;
    const voyageCount=journeyAPI?.VOYAGE_MISSIONS||0;
    function storedJourneyMatches(id,version){
      const contentVersion=journeyFor(gamesById.get(id))?.contentVersion;
      return Number.isInteger(contentVersion)&&(version===contentVersion||version===journeyAPI?.voyageVersion(contentVersion));
    }
    const showcase=atlas.length?[atlas.find(game=>game.genreNumber===19),atlas.find(game=>game.genreNumber===13),atlas.find(game=>game.genreNumber===7)].filter(Boolean):['futsal-match','lens-bench','party-jrpg'].map(id=>CATALOG.find(game=>game.id===id));
    const hero=entry?`<header class="ag-hero"><div class="ag-entry-art" aria-hidden="true">${poster(entry,'intro')}</div><div class="ag-hero-copy"><span class="ag-eyebrow">${icon('gamepad')} ALL GAME</span><h1>${esc(entry.title)}</h1><p>${esc(entry.description)}</p></div><span class="ag-game-tag">${esc(entry.category)}</span></header>`:`<header class="ag-hero"><div class="ag-hero-copy"><span class="ag-eyebrow">${icon('gamepad')} GIẢI TRÍ & NỘI DUNG</span><h1>All Game<span>Chơi ngay trên trình duyệt</span></h1><p>Chơi nhanh, mở chương mới hoặc rủ bạn cùng chơi.</p><div class="ag-hero-actions"><a href="#${esc(showcase[0]?.route||'/all-game')}">${icon('play')} ${atlas.length?'Thử đường đua 2.5D':'Vào sân Futsal'}</a><button type="button" data-ag-browse>Khám phá thư viện ↓</button></div><div class="ag-stats"><span><strong>${CATALOG.length}</strong> game</span><span><strong>${atlasGenres.length||categories.length}</strong> ${atlasGenres.length?'nhóm game mới':'thể loại'}</span></div></div><div class="ag-hero-art"><i class="ag-hero-orbit" aria-hidden="true"></i>${showcase.map(g=>{return `<a class="ag-showcase-card" href="#${g.route}" aria-label="Chơi ${esc(g.title)}">${poster(g,'hero')}</a>`;}).join('')}<span class="ag-hero-spark" aria-hidden="true">✦</span></div></header>`;
    const common=hero+`<nav class="ag-topbar" aria-label="Điều hướng All Game"><a href="#/all-game">${icon('grid')} Tất cả game</a><a href="#/platform">${icon('home')} HH Platform</a><button type="button" data-ag-motion aria-pressed="${!data.motion}">${icon('motion')}<span>${data.motion?'Giảm hiệu ứng':'Bật hiệu ứng'}</span></button><span>Chơi trên thiết bị · Kỷ lục của riêng bạn</span></nav><output class="ag-status" data-ag-storage role="status"></output>`;
    const persist=()=>{const result=save(storage,owner,data);const status=root.querySelector('[data-ag-storage]');if(status)status.textContent=result.ok?'':result.error;return result.ok;};
    function cards(rows,continuing){return rows.map(g=>{
      const best=data.bests[g.id],colors=themeFor(g),favorite=data.favorites.includes(g.id),journey=journeyFor(g),progress=campaignProgress.get(g.id),completed=progress?Object.keys(progress.completed||{}).filter(id=>typeof progress.completed[id]==='object').length:0;
      return `<article class="ag-card" data-ag-card="${g.id}" style="--ag-accent:${colors.primary};--ag-secondary:${colors.secondary}"><a class="ag-poster" data-ag-open="${g.id}" href="#${g.route}" aria-label="Mở ${esc(g.title)}">${poster(g)}<span>${esc(g.category)}</span>${isNewRelease(g)?'<em class="ag-new-badge">✦ MỚI THÊM</em>':''}<b aria-hidden="true">▶</b></a><div class="ag-card-body"><div class="ag-card-title"><h2><a data-ag-open="${g.id}" href="#${g.route}">${esc(g.title)}</a></h2><button type="button" data-ag-favorite="${g.id}" aria-label="${favorite?'Bỏ yêu thích':'Yêu thích'} ${esc(g.title)}" aria-pressed="${favorite}">${icon('heart')}</button></div><p>${esc(g.description)}</p>${journey?`<div class="ag-card-journey"><span>${journey.missions} ${journey.modes?'chế độ':'màn'}${voyageCount?` + ${voyageCount} màn mới`:''}</span><span>${completed?`${completed}/${journey.missions+voyageCount} hoàn thành`:esc(g.genreNumber===19?'2.5D / 3D':journey.renderer)}</span></div>${journey.targetMinutes?`<p class="ag-card-estimate" title="${esc(journey.timing)}">Mục tiêu ${esc(journey.targetMinutes)} phút · chưa đo</p>`:''}`:''}<div class="ag-card-meta"><span>${esc(g.genre||g.length)}</span><span>${best?.plays?`Kỷ lục ${Math.round(best.score).toLocaleString('vi-VN')}`:'Sẵn sàng khám phá'}</span></div><a class="ag-play-link" data-ag-open="${g.id}" href="#${g.route}">${continuing?'Tiếp tục':'Vào chơi'} <span aria-hidden="true">↗</span></a></div></article>`;
    }).join('');}
    if(!entry){
      root.innerHTML=common+(options.gameId?'<p class="ag-notice" role="status">Không tìm thấy game này. Chọn một game trong thư viện.</p>':'')+`<section class="ag-library-heading"><h2>Thư viện game</h2><span data-ag-count aria-live="polite">${CATALOG.length} game</span></section><section class="ag-discovery" aria-label="Tìm game"><label>Tìm game<span class="ag-search-wrap">${icon('search')}<input type="search" data-ag-search placeholder="Thử: phòng thủ, cờ vua, mô tô…" autocomplete="off"></span></label><label>Thể loại<select data-ag-category><option value="all">Tất cả thể loại</option>${categories.map(s=>`<option>${esc(s)}</option>`).join('')}</select></label><button type="button" data-ag-only-favorites aria-pressed="false">${icon('heart')} Yêu thích</button></section><nav class="ag-filter-strip" aria-label="Chọn thể loại game">${['all',...categories].map((category,i)=>`<button type="button" data-ag-filter-category="${esc(category)}" aria-pressed="${i===0}">${icon(['grid','motion','spark','gamepad','heart','shield','trophy'][i%7])}${category==='all'?'Tất cả':esc(category)}<small>${category==='all'?CATALOG.length:CATALOG.filter(g=>g.category===category).length}</small></button>`).join('')}</nav><section class="ag-recent" aria-label="Chơi gần đây" ${data.recents.length?'':'hidden'}><h2>${icon('clock')} Chơi gần đây</h2><div>${data.recents.map(id=>{const g=CATALOG.find(g=>g.id===id);return `<a href="#${g.route}">${icon('play')} ${esc(g.title)}</a>`;}).join('')}</div></section><section class="ag-grid" data-ag-grid aria-label="Thư viện game"></section><nav class="ag-pagination" data-ag-pagination aria-label="Phân trang thư viện" hidden><button type="button" data-ag-page="-1">← Trang trước</button><span data-ag-page-label role="status"></span><button type="button" data-ag-page="1">Trang tiếp →</button></nav><section class="ag-library-note">${icon('shield')}<div><h2>Dữ liệu chơi</h2><p>Game chạy trực tiếp trên trình duyệt. Kỷ lục và yêu thích lưu trên thiết bị, theo tài khoản bạn đang dùng. Có thể chơi bằng bàn phím hoặc cảm ứng.</p><a href="docs/ALL_GAME_REFERENCES.md" target="_blank" rel="noopener">Nguồn cảm hứng & quyền sử dụng ↗</a></div></section>`;
      let favoritesOnly=returned?.favoritesOnly||false,collection=returned?.collection||'all',page=returned?.page||0;
      let loadingProgress=Boolean(scope.HHAllGameCampaignStore),returnFrame=0;
      const modes=doc.createElement('section');modes.className='ag-library-modes';modes.setAttribute('aria-label','Bộ sưu tập và sắp xếp');
      const resumable=new Set(savedGames.map(item=>item.id));
      modes.innerHTML='<div class="ag-collection-tabs"><button type="button" data-ag-collection="all" aria-pressed="true">Khám phá</button><button type="button" data-ag-collection="new" aria-pressed="false">Mới thêm <b>'+CATALOG.filter(isNewRelease).length+'</b></button><button type="button" data-ag-collection="recent" aria-pressed="false">Đã chơi</button><button type="button" data-ag-collection="resume" aria-pressed="false">Tiếp tục</button><button type="button" data-ag-collection="quick" aria-pressed="false">Chơi nhanh</button><button type="button" data-ag-collection="campaign" aria-pressed="false">Có chiến dịch</button><button type="button" data-ag-collection="story" aria-pressed="false">Cốt truyện</button><button type="button" data-ag-collection="season" aria-pressed="false">Giải đấu</button><button type="button" data-ag-collection="puzzle" aria-pressed="false">Giải đố</button><button type="button" data-ag-collection="creative" aria-pressed="false">Sáng tạo</button><button type="button" data-ag-collection="coop" aria-pressed="false">Cùng chơi</button></div><div class="ag-library-selects"><label>Kiểu chơi<select data-ag-input><option value="all">Mọi cách chơi</option><option value="board">Bảng & chọn ô</option><option value="hybrid">Di chuyển & ngắm</option><option value="keyboard">Phím & hành động</option><option value="pointer">Nút & quản lý</option><option value="text">Nhập chữ</option></select></label><label>Sắp xếp<select data-ag-sort><option value="featured">Khám phá mới</option><option value="name">Tên A–Z</option><option value="played">Lượt chơi của bạn</option><option value="score">Kỷ lục của bạn</option></select></label></div>';
      const extraFilters=doc.createElement('div');extraFilters.className='ag-extra-filters';extraFilters.innerHTML='<label>Số người<select data-ag-players><option value="all">Mọi số người</option><option value="solo">Một người</option><option value="local">Cùng chơi trên máy</option></select></label><label>Thời lượng dự kiến<select data-ag-duration><option value="all">Mọi thời lượng</option><option value="short">Tối đa 5 phút</option><option value="long">Lâu hơn / tự do</option></select></label>';
      if(atlasGenres.length)extraFilters.insertAdjacentHTML('beforeend','<label>Nhóm game mới<select data-ag-genre><option value="all">Mọi nhóm</option>'+atlasGenres.map(genre=>'<option>'+esc(genre)+'</option>').join('')+'</select></label>');
      modes.append(extraFilters);const advanced=doc.createElement('details');advanced.className='ag-advanced-filters';advanced.innerHTML='<summary>Bộ lọc nâng cao & sắp xếp</summary>';advanced.append(modes.querySelector('.ag-library-selects'),extraFilters);modes.append(advanced);const wide=scope.matchMedia?.('(min-width: 769px)');advanced.open=returned?.advancedOpen??!!wide?.matches;if(wide)listen(wide,'change',event=>{advanced.open=event.matches;});root.querySelector('.ag-filter-strip').after(modes);
      const fields=Object.fromEntries(['search','category','input','sort','players','duration','genre'].map(name=>[name,root.querySelector('[data-ag-'+name+']')]).filter(([,field])=>field));
      const grid=root.querySelector('[data-ag-grid]'),count=root.querySelector('[data-ag-count]'),pagination=root.querySelector('[data-ag-pagination]');
      const favoriteFilter=root.querySelector('[data-ag-only-favorites]');
      if(returned){
        for(const [name,value] of Object.entries(returned.filters))fields[name].value=value;
        favoriteFilter.setAttribute('aria-pressed',String(favoritesOnly));
      }
      const inputFor=g=>g.input||(g.bundle.includes('puzzles')||g.bundle==='pack-casual'?'board':['snake','star-guard','block-drop','orbit-runner'].includes(g.id)?'keyboard':'hybrid');
      const localPlayers=g=>/2|hai|cùng|local|coop/i.test(String(g.players||''));
      const shortGame=g=>{const value=String(g.duration||g.length||'');if(!/phút|minute/i.test(value))return false;const n=value.match(/\d+/g);return n&&Math.max(...n.map(Number))<=5;};
      const refresh=(resetPage=false)=>{
        if(resetPage)page=0;
        const {category,search,input,sort,players,duration,genre='all'}=Object.fromEntries(Object.entries(fields).map(([name,field])=>[name,field.value]));
        root.querySelectorAll('[data-ag-collection]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.agCollection===collection)));
        root.querySelectorAll('[data-ag-filter-category]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.agFilterCategory===category)));
        if(collection==='resume'&&loadingProgress){
          grid.innerHTML='<p class="ag-notice" role="status">Đang tìm ván đã lưu…</p>';
          count.textContent='Đang kiểm tra…';
          pagination.hidden=true;
          return;
        }
        const rows=filter(search,category,favoritesOnly,data.favorites,game=>{
          if(genre!=='all'&&game.genre!==genre||input!=='all'&&inputFor(game)!==input)return false;
          if(players!=='all'&&(players==='local')!==localPlayers(game)||duration!=='all'&&(duration==='short')!==!!shortGame(game))return false;
          switch(collection){
            case 'new': return isNewRelease(game);
            case 'recent': return data.bests[game.id]?.plays>0;
            case 'resume': return resumable.has(game.id);
            case 'quick': return !!shortGame(game);
            case 'campaign': {
              const journey=journeyFor(game);
              return !!journey&&!journey.modes;
            }
            case 'puzzle': return ['puzzle','learning','board'].includes(journeyFor(game)?.model);
            case 'story': case 'season': case 'creative': case 'coop': return journeyFor(game)?.model===collection;
            default: return true;
          }
        });
        rows.sort((a,b)=>sort==='name'?a.title.localeCompare(b.title,'vi'):sort==='played'?(data.bests[b.id]?.plays||0)-(data.bests[a.id]?.plays||0):sort==='score'?(data.bests[b.id]?.score||0)-(data.bests[a.id]?.score||0):releaseRank(b)-releaseRank(a)||(atlasOrder.get(a.id)??0)-(atlasOrder.get(b.id)??0));
        const pages=Math.max(1,Math.ceil(rows.length/PAGE_SIZE));
        page=Math.max(0,Math.min(page,pages-1));
        pagination.hidden=pages===1;
        pagination.querySelector('[data-ag-page-label]').textContent=`Trang ${page+1} / ${pages}`;
        pagination.querySelector('[data-ag-page="-1"]').disabled=page===0;
        pagination.querySelector('[data-ag-page="1"]').disabled=page>=pages-1;
        const noSaved=collection==='resume'&&!resumable.size,noRecent=collection==='recent'&&!Object.keys(data.bests).length;
        grid.innerHTML=cards(rows.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE),collection==='resume')||`<div class="ag-empty">${icon(favoritesOnly?'heart':'search')}<h3>${noSaved?'Chưa có ván đang lưu':noRecent?'Chưa có game đã chơi':favoritesOnly?'Góc yêu thích đang chờ bạn':'Chưa tìm thấy game phù hợp'}</h3><p>${noSaved?'Bắt đầu một game rồi tạm dừng để giữ lại ván trên thiết bị này.':noRecent?'Chọn một game và bắt đầu để xem lịch sử của bạn ở đây.':favoritesOnly?'Chạm trái tim trên một thẻ game để giữ lại thế giới bạn thích.':'Thử tên ngắn hơn hoặc khám phá một thể loại khác.'}</p><button type="button" data-ag-clear-filters>Khám phá tất cả game</button></div>`;
        count.textContent=rows.length+' game';
      };
      function focusReturnedGame(){
        if(!returned)return;
        // The shell resets its scroll on the first frame after mounting a route.
        returnFrame=scope.requestAnimationFrame(()=>{
          returnFrame=scope.requestAnimationFrame(()=>{
            if(disposed||root.contains(doc.activeElement))return;
            const card=grid.querySelector('[data-ag-card="'+returned.id+'"]');
            const link=card?.querySelector('.ag-play-link')||grid.querySelector('.ag-play-link')||fields.search;
            link.focus({preventScroll:true});
            (card||link).scrollIntoView({block:'center',behavior:'instant'});
          });
        });
      }
      off.push(()=>{if(returnFrame)scope.cancelAnimationFrame(returnFrame);});
      listen(root,'input',e=>{if(e.target===fields.search)refresh(true);});
      listen(root,'change',e=>{if(e.target.matches('[data-ag-category],[data-ag-input],[data-ag-sort],[data-ag-players],[data-ag-duration],[data-ag-genre]'))refresh(true);});
      listen(root,'click',e=>{
        const open=e.target.closest('[data-ag-open]');
        if(open&&e.button===0&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.defaultPrevented){
          const id=open.dataset.agOpen;
          libraryReturn={owner,id,page,collection,favoritesOnly,advancedOpen:advanced.open,
            filters:Object.fromEntries(Object.entries(fields).map(([name,field])=>[name,field.value]))};
          if(collection==='resume'){
            if(campaignSnapshots.has(id))scope.HHAllGameCampaignUI?.resumeOnOpen(owner,id);
            const saved=savedGames.findLast(item=>item.id===id);
            if(saved)resumeRequest={owner,id,difficulty:saved.difficulty};
          }
        }
        const chosen=e.target.closest('[data-ag-collection]');if(chosen){collection=chosen.dataset.agCollection;refresh(true);}
        const favorite=e.target.closest('[data-ag-favorite]');
        if(favorite){const id=favorite.dataset.agFavorite;data.favorites=data.favorites.includes(id)?data.favorites.filter(item=>item!==id):[...data.favorites,id];persist();refresh();(root.querySelector(`[data-ag-favorite="${id}"]`)||root.querySelector('[data-ag-only-favorites]')).focus();}
        if(e.target.closest('[data-ag-only-favorites]')){favoritesOnly=!favoritesOnly;e.target.closest('button').setAttribute('aria-pressed',String(favoritesOnly));refresh(true);}
        const paging=e.target.closest('[data-ag-page]');
        if(paging&&!paging.disabled){
          page+=Number(paging.dataset.agPage);
          refresh();
          root.querySelector('.ag-grid .ag-play-link')?.focus({preventScroll:true});
          root.querySelector('.ag-grid').scrollIntoView({block:'start',behavior:'auto'});
        }
        const category=e.target.closest('[data-ag-filter-category]');
        if(category){root.querySelector('[data-ag-category]').value=category.dataset.agFilterCategory;refresh(true);}
        if(e.target.closest('[data-ag-clear-filters]')){
          for(const [name,field] of Object.entries(fields)) field.value=name==='search'?'':name==='sort'?'featured':'all';
          collection='all';favoritesOnly=false;favoriteFilter.setAttribute('aria-pressed','false');refresh(true);fields.search.focus();
        }
        if(e.target.closest('[data-ag-browse]')){(root.querySelector('.ag-grid .ag-play-link')||root.querySelector('[data-ag-search]')).focus({preventScroll:true});root.querySelector('.ag-grid').scrollIntoView({block:'start',behavior:!data.motion||scope.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}
      });
      refresh();
      if(loadingProgress){
        const campaignStore=scope.HHAllGameCampaignStore.create();
        void Promise.all([campaignStore.list(owner),campaignStore.list(owner,'checkpoints')]).then(([saved,snapshots])=>{
          if(disposed)return;
          for(const row of saved.value||[])if(storedJourneyMatches(row.id,row.progress?.contentVersion))campaignProgress.set(row.id,row.progress);
          for(const row of snapshots.value||[])if(storedJourneyMatches(row.id,row.contentVersion)&&validSnapshot(row.state,row.id)){
            campaignSnapshots.set(row.id,row);resumable.add(row.id);
          }
          loadingProgress=false;refresh();focusReturnedGame();
        }).finally(()=>campaignStore.close());
      }else focusReturnedGame();
    }else{
      const colors=themeFor(entry);root.style.setProperty('--ag-accent',colors.primary);root.style.setProperty('--ag-secondary',colors.secondary);

      root.innerHTML=common+`<section class="ag-workspace"><div class="ag-stage-panel"><div class="ag-gamebar"><div><span class="ag-hud-label">${icon('spark')}<span data-ag-game-status>Đang tải game…</span></span><strong data-ag-score>0</strong></div><div><span class="ag-hud-label">${icon('grid')} Màn / cấp</span><strong data-ag-level>1</strong></div><div><span class="ag-hud-label">${icon('trophy')} Kỷ lục</span><strong data-ag-best>${Math.round(data.bests[entry.id]?.score||0)}</strong></div></div><div class="ag-stage" data-ag-stage><canvas data-ag-canvas width="720" height="480" tabindex="0" role="img" aria-label="Sân chơi ${esc(entry.title)}. ${esc(entry.controls)}"></canvas><div class="ag-board" data-ag-board hidden aria-label="Bàn chơi ${esc(entry.title)}"></div><div class="ag-curtain" data-ag-curtain><div class="ag-curtain-body"><span class="ag-curtain-badge" data-ag-curtain-icon aria-hidden="true">${icon('gamepad')}</span><span class="ag-curtain-kicker" data-ag-curtain-kicker>CHUẨN BỊ THẾ GIỚI CỦA BẠN</span><strong data-ag-curtain-title>Đang chuẩn bị…</strong><p data-ag-curtain-copy>Chỉ bắt đầu khi bạn sẵn sàng.</p><div class="ag-result-metrics" data-ag-result-metrics hidden><span>Điểm ván này<b data-ag-result-score>0</b></span><span>Kỷ lục trên máy<b data-ag-result-best>0</b></span></div><button type="button" data-ag-start disabled>Bắt đầu</button><button type="button" data-ag-retry hidden>Thử tải lại</button></div></div></div><div class="ag-controls"><button type="button" data-ag-pause disabled>Tạm dừng</button><button type="button" data-ag-restart disabled>Ván mới</button><button type="button" data-ag-undo ${['merge','crate-lab'].includes(entry.id)?'':'hidden'}>↶ Hoàn tác</button><button type="button" data-ag-reset-level ${entry.id==='crate-lab'?'':'hidden'}>Chơi lại màn</button><button type="button" data-ag-continue hidden>Tiếp tục ghép</button><button type="button" data-ag-flag ${entry.id==='mines'?'':'hidden'} aria-pressed="false">⚑ Cắm cờ: tắt</button><button type="button" data-ag-fullscreen>Toàn màn hình</button></div><div class="ag-touch" aria-label="Điều khiển cảm ứng"><div class="ag-dpad">${[['up','↑'],['left','←'],['down','↓'],['right','→']].map(([id,icon])=>`<button type="button" data-ag-control="${id}" aria-label="${{up:'Lên',left:'Trái',down:'Xuống',right:'Phải'}[id]}">${icon}</button>`).join('')}</div><button type="button" class="ag-action" data-ag-control="action">Hành động</button></div><output class="ag-summary" data-ag-summary aria-live="polite"></output></div><aside class="ag-help"><span class="ag-eyebrow">${icon('gamepad')} CHƠI THEO CÁCH CỦA BẠN</span><h2>Cách chơi</h2><p>${esc(entry.controls)}</p>${entry.rulesNotes?'<p class="ag-rules-note">'+esc(entry.rulesNotes)+'</p>':''}<div class="ag-keycaps" aria-label="Phím điều khiển"><kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd><kbd>WASD</kbd><kbd>Space / Enter</kbd><kbd>P</kbd></div><dl><dt>Tạm dừng</dt><dd>P hoặc Escape khi đang ở sân chơi.</dd><dt>Độ khó</dt><dd><select data-ag-difficulty aria-label="Độ khó"><option value="easy">Dễ</option><option value="normal">Tiêu chuẩn</option><option value="hard">Khó</option></select><small>Đổi độ khó chỉ áp dụng cho ván mới. ${esc(entry.difficultyNotes||'')}</small></dd><dt>Dữ liệu</dt><dd>Phiên đang mở được giữ khi đổi mục. Tạm dừng hoặc rời game để lưu điểm tiếp tục. Giữ tối đa 8 ván trên thiết bị theo tài khoản; kỷ lục và yêu thích vẫn được giữ.</dd></dl><a href="#/all-game">← Chọn game khác</a><p class="ag-note">Không thu mic/camera. Game âm nhạc chỉ phát âm khi bạn bật. Đối thủ máy chạy bằng luật cục bộ; điểm và kỷ lục đến từ ván của bạn.</p></aside></section>`;
      const qs=s=>root.querySelector(s),canvas=qs('[data-ag-canvas]'),context=canvas.getContext('2d'),board=qs('[data-ag-board]'),curtain=qs('[data-ag-curtain]');
      const viewport=doc.createElement('div');viewport.className='ag-stage-scroll';viewport.setAttribute('aria-label','Vùng chơi, có thể cuộn khi phóng bàn');qs('[data-ag-stage]').before(viewport);viewport.append(qs('[data-ag-stage]'));
      const zoomButton=doc.createElement('button');zoomButton.type='button';zoomButton.dataset.agBoardZoom='';zoomButton.textContent='Phóng bàn';zoomButton.setAttribute('aria-pressed','false');zoomButton.hidden=true;qs('[data-ag-fullscreen]').before(zoomButton);root.dataset.boardZoom='false';
      listen(zoomButton,'click',()=>{const zoom=root.dataset.boardZoom!=='true';root.dataset.boardZoom=String(zoom);zoomButton.setAttribute('aria-pressed',String(zoom));zoomButton.textContent=zoom?'Thu bàn':'Phóng bàn';});
      qs('[data-ag-summary]').setAttribute('aria-live','off');qs('[data-ag-game-status]').setAttribute('role','status');
      const clock=doc.createElement('div');clock.className='ag-clock';clock.hidden=true;clock.innerHTML='<span>Thời gian còn lại</span><strong data-ag-clock>0:00</strong>';qs('.ag-gamebar').append(clock);
      const cue=doc.createElement('div');cue.className='ag-visual-cue';cue.hidden=true;qs('[data-ag-stage]').prepend(cue);
      cue.setAttribute('role','img');
      const details=doc.createElement('div');details.className='ag-session-status';details.hidden=true;qs('.ag-gamebar').after(details);let lastDetails='';
      const commands=doc.createElement('section');commands.className='ag-engine-dock';commands.setAttribute('aria-label','Hành động trong game');commands.hidden=true;qs('.ag-touch').after(commands);
      const audio=scope.HHAllGameAudio?.create(scope.AudioContext||scope.webkitAudioContext);
      const volumeControl=doc.createElement('label');volumeControl.className='ag-audio-volume';volumeControl.hidden=true;volumeControl.innerHTML='Âm lượng <input type="range" min="0" max="100" value="50" aria-label="Âm lượng game">';qs('.ag-controls').append(volumeControl);
      listen(volumeControl.querySelector('input'),'input',e=>audio?.setVolume(Number(e.target.value)/100));
      const offsetControl=doc.createElement('label');offsetControl.className='ag-audio-volume';offsetControl.hidden=true;offsetControl.title='Âm nghe trễ? Tăng số để phát sớm hơn. Căn âm không đổi điểm hoặc tiến độ.';offsetControl.innerHTML='Căn âm <input type="range" min="-100" max="100" step="5" value="0" aria-label="Căn thời điểm âm thanh, mili giây"><output>0 ms</output>';qs('.ag-controls').append(offsetControl);
      listen(offsetControl.querySelector('input'),'input',e=>{const ms=Number(e.target.value);offsetControl.querySelector('output').textContent=ms+' ms';audio?.setOffset(ms/1000);draw();});
      const audioButton=doc.createElement('button');audioButton.type='button';audioButton.dataset.agAudio='';audioButton.hidden=true;audioButton.setAttribute('aria-pressed','false');audioButton.textContent='Bật âm thanh';qs('[data-ag-fullscreen]').before(audioButton);
      listen(audioButton,'click',async()=>{if(audio?.isEnabled()){audio.mute();audioButton.textContent='Bật âm thanh';audioButton.setAttribute('aria-pressed','false');}else{const ok=await audio?.enable();if(disposed)return;audioButton.textContent=ok?'Tắt âm thanh':'Âm thanh chưa khả dụng';audioButton.setAttribute('aria-pressed',String(!!ok));draw();}});
      const textForm=doc.createElement('form');textForm.className='ag-text-entry';textForm.hidden=true;textForm.innerHTML='<label><span data-ag-text-label></span><input data-ag-text autocomplete="off" autocapitalize="off" spellcheck="false"></label><button type="submit">Xác nhận</button>';commands.before(textForm);
      const textInput=textForm.querySelector('input');let composing=false;
      const sendText=()=>{if(!composing)apply({type:'text',value:textInput.value.slice(0,textInput.maxLength)});};
      listen(textInput,'compositionstart',()=>{composing=true;});listen(textInput,'compositionend',()=>{composing=false;sendText();});listen(textInput,'input',sendText);
      listen(textForm,'submit',e=>{e.preventDefault();if(composing)return;sendText();const d=engine?.describe(session.state);const submit=d?.textInput?.submit||'submit';apply({type:'command',id:submit});});
      view3d=scope.HHAllGameView3D?.mount({root,entry,canvas,onChange:()=>draw(),onPause:()=>pause()});
      const extraStats=doc.createElement('div');extraStats.className='ag-engine-stats';extraStats.hidden=true;details.after(extraStats);
      const program=doc.createElement('div');program.className='ag-program';program.setAttribute('aria-label','Chương trình drone');program.hidden=true;commands.after(program);
      let lastCommands='',lastStats='',lastProgram='',lastPersistAt=0,dirtyLibrary=false;
      if(entry.isNew&&entry.id!=='crater-command'&&(entry.bundle.startsWith('strategy-')||entry.bundle.startsWith('management-')))qs('.ag-touch').hidden=true;
      const directions={breakout:['left','right'],'paddle-duel':['up','down'],'sky-glider':[],'coin-catcher':['left','right'],'road-rush':['left','right'],'gravity-flip':[],'jump-tower':['left','right'],'shield-defense':['left','right']};
      if(directions[entry.id])root.querySelectorAll('[data-ag-control]').forEach(b=>{if(b.dataset.agControl!=='action')b.hidden=!directions[entry.id].includes(b.dataset.agControl);});
      if(['snake','merge','meteor-dodge','coin-catcher','river-cross','crate-lab'].includes(entry.id))qs('[data-ag-control="action"]').hidden=true;
      const actionLabels={'road-rush':'Phanh','ball-balance':'Hãm bi','laser-dash':'Lướt nhanh','orbit-collect':'Đảo chiều','shield-defense':'Xung khiên','pattern-recall':'Kiểm tra mẫu','pixel-painter':'Kiểm tra tranh','cafe-orders':'Giao món','garden-care':'Tiếp nước'};
      if(actionLabels[entry.id])qs('[data-ag-control="action"]').textContent=actionLabels[entry.id];
      if(directions[entry.id]?.length===0)qs('.ag-dpad').hidden=true;
      if(entry.id==='pixel-painter'){qs('[data-ag-difficulty]').closest('dd').hidden=true;qs('[data-ag-difficulty]').closest('dd').previousElementSibling.hidden=true;}
      qs('[data-ag-difficulty]').value=gameDifficulty;if(entry.difficultyModes?.length===1){qs('[data-ag-difficulty]').innerHTML='<option value="normal">Tiêu chuẩn · một mức</option>';qs('[data-ag-difficulty]').disabled=true;}
      qs('[data-ag-undo]').hidden=!(entry.undo||['merge','crate-lab'].includes(entry.id));qs('[data-ag-reset-level]').hidden=!(entry.reset||entry.id==='crate-lab');
      function newState(){return engine.create({seed:campaign?.isActive()?campaign.getSeed():(Date.now()^++serial)>>>0,difficulty:campaign?.isActive()?campaign.getDifficulty():gameDifficulty});}
      function restoreQuickSession(){
        const key=sessionKey(gameDifficulty);
        session=sessions.get(key);
        if(!session){
          const saved=readCheckpoint(storage,owner,entry.id,gameDifficulty);
          session={state:saved||newState(),difficulty:gameDifficulty,started:!!saved,paused:true,countedWin:false};
        }
        session.paused=true;lastBoard='';lastHUD='';
      }
      function storeSession(){if(!session||campaign?.isActive())return;sessions.delete(sessionKey());sessions.set(sessionKey(),session);while(sessions.size>48)sessions.delete(sessions.keys().next().value);}
      function checkpoint(){if(!session?.started)return;if(campaign?.isActive())return campaign.save(session);if(dirtyLibrary){persist();dirtyLibrary=false;lastPersistAt=Date.now();}const result=saveCheckpoint(storage,owner,entry.id,session.difficulty,session.state);if(!result.ok)qs('[data-ag-storage]').textContent=result.error;return result;}
      function record(force=false){if(campaign?.isActive()){campaign.record(session.state);campaign.maybeSave(session);qs('[data-ag-best]').textContent=Math.round(campaign.getBest()).toLocaleString('vi-VN');return;}const before=data.bests[entry.id]||{score:0,plays:0,wins:0},key=recordKey(entry.id,session.difficulty),specific=data.records[key]||{score:0,plays:0,wins:0},score=Math.max(0,Math.min(1e12,Number(session.state.score)||0));let changed=false;if(score>before.score){before.score=score;changed=true;}if(score>specific.score){specific.score=score;changed=true;}if(session.state.status==='won'&&session.state.result!=='draw'&&!session.countedWin){before.wins++;specific.wins++;session.countedWin=true;changed=true;}data.bests[entry.id]=before;data.records[key]=specific;if(changed)dirtyLibrary=true;if(dirtyLibrary&&(force||session.state.status!=='playing'||Date.now()-lastPersistAt>1200)){persist();dirtyLibrary=false;lastPersistAt=Date.now();}qs('[data-ag-best]').textContent=Math.round(specific.plays?specific.score:before.score).toLocaleString('vi-VN');qs('[data-ag-best]').title=specific.plays?'Kỷ lục theo độ khó '+session.difficulty:'Kỷ lục tổng đã lưu từ trước';if(session.state.status!=='playing'&&!session.savedEnd){checkpoint();session.savedEnd=true;}}
      function drawFrame(){
        if(!engine||!session||disposed)return;
        const description=engine.describe?.(session.state)||{summary:entry.controls},cells=Array.isArray(description.cells)?description.cells:null;campaign?.renderState(description,session);
        if(typeof description.touchControls==='boolean')qs('.ag-touch').hidden=!description.touchControls;
        audioButton.hidden=!description.audio;
        volumeControl.hidden=!description.audio;
        offsetControl.hidden=!description.audio;
        audio?.sync(description.audio,session.started&&!session.paused&&session.state.status==='playing');
        textForm.hidden=!description.textInput;
        if(description.textInput){const input=description.textInput;textForm.querySelector('[data-ag-text-label]').textContent=input.label||'Câu trả lời';textInput.placeholder=input.placeholder||'';textInput.maxLength=Math.max(1,Math.min(300,Number(input.maxLength)||120));textInput.disabled=!session.started||session.paused||session.state.status!=='playing';textForm.querySelector('button').disabled=textInput.disabled;if(!composing&&String(input.value??'')!==textInput.value)textInput.value=String(input.value??'').slice(0,textInput.maxLength);}
        const paintedBoard=description.paintedBoard===true||entry.bundle==='pack-puzzles'&&!['nonogram','towers-hanoi'].includes(entry.id),showCanvas=description.showCanvas||paintedBoard||entry.id==='towers-hanoi';
        canvas.hidden=!!cells&&!showCanvas;board.hidden=!cells;qs('[data-ag-stage]').dataset.mode=cells?(paintedBoard?'painted-board':showCanvas?'mixed':'board'):'canvas';
        zoomButton.hidden=!cells&&!description.zoomColumns;if(cells||description.zoomColumns)root.style.setProperty('--ag-zoom-width',Math.max(720,(Number(description.zoomColumns||description.columns)||4)*52)+'px');
        cue.hidden=!description.visualCue;if(description.visualCue){cue.textContent=description.visualCue.text;cue.setAttribute('aria-label',description.visualCue.label||description.visualCue.text);cue.style.color=/^#[a-f0-9]{6}$/i.test(description.visualCue.color||'')?description.visualCue.color:'';}
        clock.hidden=!Number.isFinite(session.state.timeLeft);if(!clock.hidden){const seconds=Math.max(0,Math.ceil(session.state.timeLeft)),text=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');if(qs('[data-ag-clock]').textContent!==text)qs('[data-ag-clock]').textContent=text;}
        const badges=[];
        if(Number.isFinite(session.state.lives))badges.push(icon('heart')+'Mạng: '+Math.max(0,session.state.lives));
        else if(Number.isFinite(session.state.health))badges.push(icon('shield')+esc(description.healthLabel||'Sức bền')+': '+Math.max(0,Math.round(session.state.health)));
        if(Number.isFinite(session.state.moves))badges.push('Lượt đi: '+Math.max(0,session.state.moves));
        if(Number.isFinite(session.state.progress)&&Number.isFinite(session.state.target)&&session.state.target>0)badges.push('Mục tiêu: '+Math.min(session.state.target,Math.max(0,Math.floor(session.state.progress)))+' / '+session.state.target);
        const badgeHTML=badges.map(text=>'<span>'+text+'</span>').join('');if(lastDetails!==badgeHTML){details.innerHTML=badgeHTML;lastDetails=badgeHTML;}details.hidden=!badges.length;
        const actionHTML=(description.actions||[]).map(a=>'<button type="button" data-ag-engine-action="'+esc(a.id)+'" '+(typeof a.pressed==='boolean'?'aria-pressed="'+a.pressed+'" ':'')+(a.key?'aria-keyshortcuts="'+esc(a.key.toUpperCase())+'" ':'')+(a.disabled||!session.started||session.paused||session.state.status!=='playing'?'disabled':'')+'><span>'+esc(a.label)+'</span>'+(a.key?'<kbd>'+esc(a.key.toUpperCase())+'</kbd>':'')+'</button>').join('');
        if(lastCommands!==actionHTML){const prior=doc.activeElement?.dataset.agEngineAction;commands.innerHTML=actionHTML;lastCommands=actionHTML;if(prior){const choices=Array.from(commands.querySelectorAll('button'));(choices.find(b=>b.dataset.agEngineAction===prior&&!b.disabled)||choices.find(b=>!b.disabled))?.focus({preventScroll:true});}}commands.hidden=!actionHTML;
        const statsHTML=(description.stats||[]).slice(0,8).map(([name,value])=>'<span><small>'+esc(name)+'</small><strong>'+esc(Array.isArray(value)?value.length+' ô':value)+'</strong></span>').join('');if(lastStats!==statsHTML){extraStats.innerHTML=statsHTML;lastStats=statsHTML;}extraStats.hidden=!statsHTML;
        const programHTML=(description.program||[]).map((p,i)=>'<span '+(p.active?'aria-current="step"':'')+'><small>'+(i+1)+'</small>'+esc(p.text)+'</span>').join('');if(lastProgram!==programHTML){program.innerHTML=programHTML;lastProgram=programHTML;}program.hidden=!programHTML;
        if(cells){
          const signature=cells.map(c=>[c.index,c.label,c.text,c.description,c.disabled,c.pressed,c.value,c.color,c.background,c.tone,c.className].join('|')).join(';');
          if(signature!==lastBoard){
            const columns=Math.max(1,Math.min(24,Number(description.columns)||4));board.style.setProperty('--ag-columns',columns);
            if(paintedBoard){const rows=Math.ceil(cells.length/columns),size=Math.min((WIDTH-20)/columns,(HEIGHT-20)/rows);qs('[data-ag-stage]').dataset.boardShape=columns===rows?'square':'wide';board.style.left='calc(var(--ag-board-scale,1) * '+((WIDTH-size*columns)/2/WIDTH*100)+'% - (var(--ag-board-scale,1) - 1) * 50%)';board.style.top=(HEIGHT-size*rows)/2/HEIGHT*100+'%';board.style.width='calc(var(--ag-board-scale,1) * '+(size*columns/WIDTH*100)+'%)';board.style.height=size*rows/HEIGHT*100+'%';}
            if(boardNodes.length!==cells.length){board.replaceChildren();boardNodes=cells.map((c,i)=>{const b=doc.createElement('button');b.type='button';b.dataset.agCell=String(c.index??i);board.append(b);return b;});}
            cells.forEach((c,i)=>{const b=boardNodes[i];b.dataset.agCell=String(c.index??i);b.textContent=String(c.text??c.value??c.label??'').slice(0,80);b.setAttribute('aria-label',String(c.description||c.label||c.value||'Ô '+(i+1)));b.setAttribute('aria-disabled',String(!!c.disabled));b.dataset.disabled=String(!!c.disabled);b.setAttribute('aria-pressed',String(!!c.pressed));b.dataset.tone=String(c.tone||'').replace(/[^a-z0-9-]/gi,'').slice(0,40);b.dataset.tile=String(c.value??c.label??'').slice(0,12);b.style.color=/^#[a-f0-9]{6}$/i.test(c.color||'')?c.color:'';b.style.background=/^#[a-f0-9]{6}$/i.test(c.background||'')?c.background:'';});lastBoard=signature;
            if(entry.id==='nonogram'){
              const focused=board.contains(doc.activeElement)?doc.activeElement:null;
              board.style.setProperty('--ag-columns',6);board.replaceChildren();
              const clue=(text,label)=>{const span=doc.createElement('span');span.className='ag-clue';span.textContent=text;span.setAttribute('aria-label',label);return span;};
              board.append(clue('↘','Gợi ý hàng và cột'));session.state.clues.columns.forEach((values,i)=>board.append(clue(values.join(' · '),'Cột '+(i+1)+': '+values.join(', '))));
              session.state.clues.rows.forEach((values,y)=>{board.append(clue(values.join(' · '),'Hàng '+(y+1)+': '+values.join(', ')));board.append(...boardNodes.slice(y*5,y*5+5));});
              focused?.focus({preventScroll:true});
            }
          }
          board.setAttribute('aria-label','Bàn chơi '+entry.title+'. '+description.summary);
        }
        const rendered3D=!canvas.hidden&&view3d?.render(session.state,description.view)===true;if(!canvas.hidden&&context&&!rendered3D){const dpr=Math.max(1,Math.min(2,scope.devicePixelRatio||1));if(canvas.width!==Math.round(WIDTH*dpr)){canvas.width=Math.round(WIDTH*dpr);canvas.height=Math.round(HEIGHT*dpr);}context.setTransform(dpr,0,0,dpr,0,0);context.clearRect(0,0,WIDTH,HEIGHT);engine.draw(context,session.state,{width:WIDTH,height:HEIGHT,reducedMotion:!data.motion||scope.matchMedia?.('(prefers-reduced-motion: reduce)').matches,paintScene:sceneAPI?((ctx,id)=>sceneAPI.paint(ctx,id,{theme:campaign?.getTheme()})):undefined});}else if(!canvas.hidden&&!rendered3D)throw Error('Trình duyệt chưa hỗ trợ Canvas 2D. Các game dạng bảng vẫn có thể sử dụng.');
        const hud=[session.state.score,session.state.level,session.state.status,session.paused,session.started].join('|');
        if(hud!==lastHUD){lastHUD=hud;qs('[data-ag-score]').textContent=Math.round(Number(session.state.score)||0).toLocaleString('vi-VN');qs('[data-ag-level]').textContent=String(session.state.level||1);qs('[data-ag-game-status]').textContent=!session.started?'Sẵn sàng':session.state.status==='won'?'Hoàn thành':session.state.status==='lost'?'Kết thúc':session.paused?'Tạm dừng':'Đang chơi';qs('[data-ag-pause]').textContent=session.paused?'Tiếp tục':'Tạm dừng';}
        if(qs('[data-ag-summary]').textContent!==description.summary)qs('[data-ag-summary]').textContent=description.summary;
        const ended=session.state.status!=='playing';curtain.hidden=session.started&&!session.paused&&!ended;
        qs('[data-ag-curtain-title]').textContent=ended?(session.state.result==='draw'?'Ván chơi hòa':session.state.status==='won'?'Thử thách hoàn thành!':'Hẹn bạn ở ván tiếp theo'):session.started?'Tạm nghỉ một chút':'Sẵn sàng khám phá?';
        qs('[data-ag-curtain-copy]').textContent=ended?description.summary:session.started?'Không có thời gian nào bị tính khi tạm dừng.':session.state.voyage?description.summary:entry.controls;
        const result=ended?session.state.result==='draw'?'draw':session.state.status:session.started?session.paused?'paused':'playing':'ready';
        if(root.dataset.result!==result){root.dataset.result=result;qs('[data-ag-curtain-icon]').innerHTML=icon(result==='won'?'trophy':result==='paused'?'pause':result==='lost'?'restart':'gamepad');qs('[data-ag-curtain-kicker]').textContent=({won:'MỘT THẾ GIỚI ĐÃ CHINH PHỤC',lost:'MỘT LẦN THỬ, MỘT CƠ HỘI MỚI',draw:'CÂN TÀI, CÂN SỨC',paused:'GIỮ LẠI NHỊP CHƠI',ready:entry.category})[result]||entry.category;}
        qs('[data-ag-result-metrics]').hidden=!ended;
        if(ended){qs('[data-ag-result-score]').textContent=Math.round(Number(session.state.score)||0).toLocaleString('vi-VN');qs('[data-ag-result-best]').textContent=qs('[data-ag-best]').textContent;}
        qs('[data-ag-start]').textContent=ended?'Chơi lại':session.started?'Tiếp tục':'Bắt đầu';qs('[data-ag-start]').disabled=false;
        qs('[data-ag-pause]').disabled=!session.started||ended;qs('[data-ag-restart]').disabled=false;qs('[data-ag-continue]').hidden=!(entry.id==='merge'&&session.state.status==='won');
      }
      function stop(){const pointer=canvasPointer;canvasPointer=null;boardSwipe=null;swipe=null;zoomTouch=null;if(pointer&&canvas.hasPointerCapture?.(pointer.id))canvas.releasePointerCapture(pointer.id);if(raf)scope.cancelAnimationFrame(raf);raf=0;last=0;audio?.stop();for(const key of Object.keys(held))delete held[key];}
      function fail(){root.dataset.result='error';qs('[data-ag-result-metrics]').hidden=true;qs('[data-ag-curtain-icon]').innerHTML=icon('restart');qs('[data-ag-curtain-kicker]').textContent='CÓ THỂ BẮT ĐẦU MỘT VÁN MỚI';faulted=true;if(session)session.paused=true;stop();storeSession();curtain.hidden=false;qs('[data-ag-curtain-title]').textContent='Game đã dừng an toàn';qs('[data-ag-curtain-copy]').textContent='Có lỗi khi xử lý ván chơi. Bạn có thể tạo ván mới hoặc chọn game khác.';qs('[data-ag-storage]').textContent='Game gặp lỗi; phiên đã dừng an toàn. Có thể tạo ván mới.';qs('[data-ag-start]').disabled=true;qs('[data-ag-pause]').disabled=true;qs('[data-ag-restart]').disabled=!engine;}
      function draw(){if(faulted||disposed)return;try{drawFrame();}catch{fail();}}
      function pause(render=true){if(!session?.started||session.state.status!=='playing')return;try{if(canvasPointer)session.state=engine.step(session.state,{type:'pointer',phase:'cancel',x:canvasPointer.x,y:canvasPointer.y},0);}catch{fail();return;}session.paused=true;stop();storeSession();checkpoint();if(render)draw();}
      function schedule(){if(faulted||disposed||!session||session.paused||!session.started||session.state.status!=='playing'||doc.hidden||raf)return;try{const description=engine?.describe?.(session.state);if((engine.realtime??entry.realtime)===false||['merge','mines','crate-lab'].includes(entry.id)||entry.id==='memory'&&!session.state.mismatchRemaining||description?.needsFrame===false&&(!Object.keys(held).length||description.story?.choices?.length)){last=0;return;}raf=scope.requestAnimationFrame(tick);}catch{fail();}}
      function apply(action,dt=0){const history=['undo','reset-level'].includes(action.type);if(faulted||!engine||!session?.started||!history&&(session.paused||session.state.status!=='playing'))return;try{const ended=session.state.status!=='playing';session.state=engine.step(session.state,action,dt);if(history&&ended&&session.state.status==='playing')session.paused=false;record(action.type!=='tick'&&!(action.type==='pointer'&&action.phase==='move'));storeSession();draw();if(session.state.status!=='playing')stop();else schedule();}catch{fail();}}
      function tick(now){raf=0;if(disposed||doc.hidden)return;const elapsed=last?Math.max(0,(now-last)/1000):0,dt=Math.min(.05,elapsed);last=now;apply({type:'tick',held:{...held},elapsed},dt);frameCount++;schedule();}
      function start(fresh=false){if(!engine||faulted&&!fresh)return;try{if(fresh||!session||session.state.status!=='playing'){faulted=false;session={state:newState(),difficulty:campaign?.isActive()?campaign.getDifficulty():gameDifficulty,started:false,paused:true,countedWin:false};lastBoard='';lastHUD='';}
        if(!session.started){const best=data.bests[entry.id]||{score:0,plays:0,wins:0};best.plays++;data.bests[entry.id]=best;const key=recordKey(entry.id,session.difficulty),specific=data.records[key]||{score:0,plays:0,wins:0};if(!campaign?.isActive()){specific.plays++;data.records[key]=specific;saveCheckpoint(storage,owner,entry.id,session.difficulty,null);}data.recents=[entry.id,...data.recents.filter(id=>id!==entry.id)].slice(0,9);persist();}
        session.started=true;session.paused=false;draw();storeSession();schedule();if(!faulted)(board.hidden?canvas:board.querySelector('button'))?.focus();}catch{fail();}}
      async function load(){root.dataset.result='loading';qs('[data-ag-retry]').hidden=true;try{const result=await ensure(entry,doc);if(disposed)return;engine=result;baseEngine=result;restoreQuickSession();storeSession();record();draw();if(!campaign&&scope.HHAllGameCampaignUI)campaign=scope.HHAllGameCampaignUI.mount({root,entry,baseEngine,owner,bridge:{pause:()=>pause(),getDifficulty:()=>gameDifficulty,send:action=>apply(action),activate(next,state,info){stop();faulted=false;engine=next;session={state,difficulty:state.difficulty||gameDifficulty,started:!!info.restored,paused:true,countedWin:false};lastBoard='';lastHUD='';root.dataset.playMode='campaign';record();draw();},classic(){stop();faulted=false;engine=baseEngine;const difficulty=qs('[data-ag-difficulty]');difficulty.disabled=entry.difficultyModes?.length===1;difficulty.value=gameDifficulty;difficulty.title='';restoreQuickSession();root.dataset.playMode='quick';record();draw();}}});}catch(error){if(disposed)return;root.dataset.result='error';qs('[data-ag-curtain-icon]').innerHTML=icon('restart');qs('[data-ag-curtain-kicker]').textContent='THỬ KẾT NỐI LẠI';qs('[data-ag-curtain-title]').textContent='Chưa tải được game';qs('[data-ag-curtain-copy]').textContent=error.message;qs('[data-ag-retry]').hidden=false;}}
      const keyAction=key=>({ArrowLeft:'left',a:'left',A:'left',ArrowRight:'right',d:'right',D:'right',ArrowUp:'up',w:'up',W:'up',ArrowDown:'down',s:'down',S:'down',' ':'action',Enter:'action',z:'undo',Z:'undo'}[key]);
      listen(root,'click',e=>{if(e.target.closest('[data-ag-start]'))start();if(e.target.closest('[data-ag-restart]')){stop();start(true);}if(e.target.closest('[data-ag-pause]')){if(session?.paused)start();else pause();}if(e.target.closest('[data-ag-retry]'))void load();if(e.target.closest('[data-ag-undo]'))apply({type:'undo'});if(e.target.closest('[data-ag-reset-level]'))apply({type:'reset-level'});if(e.target.closest('[data-ag-flag]')){flagMode=!flagMode;qs('[data-ag-flag]').textContent='⚑ Cắm cờ: '+(flagMode?'bật':'tắt');qs('[data-ag-flag]').setAttribute('aria-pressed',String(flagMode));}if(e.target.closest('[data-ag-continue]')&&session){session.state=engine.step(session.state,{type:'continue'},0);session.paused=false;draw();schedule();}const cell=e.target.closest('[data-ag-cell]');if(cell)apply({type:'cell',index:Number(cell.dataset.agCell),alternate:flagMode});if(e.target.closest('[data-ag-fullscreen]')){const target=qs('.ag-stage-panel');const request=doc.fullscreenElement?doc.exitFullscreen?.():target.requestFullscreen?.();if(!request)qs('[data-ag-storage]').textContent='Trình duyệt chưa hỗ trợ toàn màn hình.';else request.catch(()=>{if(!disposed)qs('[data-ag-storage]').textContent='Không thể mở toàn màn hình. Bạn vẫn có thể chơi trong trang.';});}});
      listen(board,'contextmenu',e=>{const cell=e.target.closest('[data-ag-cell]');if(cell){e.preventDefault();apply({type:'cell',index:Number(cell.dataset.agCell),alternate:true});}});
      listen(commands,'click',e=>{const button=e.target.closest('[data-ag-engine-action]');if(button&&!button.disabled)apply({type:'command',id:button.dataset.agEngineAction});});
      const hold=action=>{if(entry.id!=='block-drop'||!['up','action'].includes(action))held[action]=true;};
      const activateControl=action=>{
        if(action==='action'&&['pattern-recall','pixel-painter','cafe-orders','garden-care'].includes(entry.id)){apply({type:'action'});return;}
        if(!board.hidden&&(entry.boardNavigation||['memory','mines'].includes(entry.id))){
          if(action==='action'){apply({type:'cell',index:Number(boardNodes[focusedCell]?.dataset.agCell||0),alternate:flagMode});return;}
          const columns=engine?.describe(session.state).columns,delta={left:-1,right:1,up:-columns,down:columns}[action];if(delta!==undefined){focusedCell=Math.max(0,Math.min(boardNodes.length-1,focusedCell+delta));boardNodes[focusedCell]?.focus();return;}
        }hold(action);apply({type:action});
      };
      listen(root,'click',e=>{const button=e.target.closest('[data-ag-control]');if(button&&e.detail===0){const action=button.dataset.agControl;activateControl(action);delete held[action];}});
      listen(board,'focusin',e=>{const index=boardNodes.indexOf(e.target);if(index>=0)focusedCell=index;});
      listen(root,'keydown',e=>{
        if(e.target.closest('input,select,textarea,[contenteditable=true]'))return;
        const control=e.target.closest('[data-ag-control]'),cell=e.target.closest('[data-ag-cell]'),engineControl=e.target.closest('[data-ag-engine-action]'),playFocus=e.target===canvas||board.contains(e.target)||control||engineControl;
        if(!playFocus||faulted||!session?.started||session.paused||session.state.status!=='playing')return;
        if(engineControl&&['Enter',' '].includes(e.key))return;
        const shortcut=engine?.describe?.(session?.state)?.actions?.find(a=>a.key&&a.key.toLowerCase()===e.key.toLowerCase()&&!a.disabled);if(shortcut){e.preventDefault();if(!e.repeat)apply({type:'command',id:shortcut.id});return;}
        if(e.key==='Escape'||e.key.toLowerCase()==='p'){e.preventDefault();pause();return;}
        let action=keyAction(e.key);if(!action)return;
        if(cell&&['Enter',' '].includes(e.key))return;
        if(cell&&(['memory','mines'].includes(entry.id)||entry.boardNavigation)&&['left','right','up','down'].includes(action)){
          e.preventDefault();const columns=engine.describe(session.state).columns,index=boardNodes.indexOf(cell),delta={left:-1,right:1,up:-columns,down:columns}[action],next=Math.max(0,Math.min(boardNodes.length-1,index+delta));boardNodes[next]?.focus();return;
        }
        if(control&&['Enter',' '].includes(e.key))action=control.dataset.agControl;
        e.preventDefault();if(!e.repeat){if(control)activateControl(action);else{hold(action);apply({type:action});}}
      });
      listen(doc,'keyup',e=>{const action=e.target.closest?.('[data-ag-control]')&&['Enter',' '].includes(e.key)?e.target.closest('[data-ag-control]').dataset.agControl:keyAction(e.key);if(action)delete held[action];});
      listen(root,'focusout',e=>{if(!root.contains(e.relatedTarget))for(const key of Object.keys(held))delete held[key];});
      listen(root,'pointerdown',e=>{const button=e.target.closest('[data-ag-control]');if(!button)return;e.preventDefault();const action=button.dataset.agControl;button.setPointerCapture?.(e.pointerId);activateControl(action);});
      const release=e=>{const button=e.target.closest?.('[data-ag-control]');if(button)delete held[button.dataset.agControl];};listen(root,'pointerup',release);listen(root,'pointercancel',release);listen(root,'lostpointercapture',release);
      const pointFor=e=>view3d?.mapInput(e.clientX,e.clientY)||(()=>{const rect=canvas.getBoundingClientRect();return{x:(e.clientX-rect.left)*WIDTH/rect.width,y:(e.clientY-rect.top)*HEIGHT/rect.height};})();
      let swipe=null,zoomTouch=null,boardSwipe=null,canvasPointer=null;
      listen(canvas,'pointerdown',e=>{if(!session?.started||session.paused||session.state.status!=='playing'||e.isPrimary===false||e.button!==0)return;if(e.pointerType==='touch'&&root.dataset.boardZoom==='true'){zoomTouch={id:e.pointerId,x:e.clientX,y:e.clientY};return;}const rect=canvas.getBoundingClientRect();swipe={x:e.clientX,y:e.clientY};canvas.setPointerCapture?.(e.pointerId);canvas.focus();const point=pointFor(e);canvasPointer={id:e.pointerId,...point};apply({type:'pointer',phase:'down',...point});});
      listen(canvas,'pointermove',e=>{if(e.isPrimary===false||zoomTouch||e.pointerType==='touch'&&!canvasPointer||canvasPointer&&canvasPointer.id!==e.pointerId)return;const point=pointFor(e);if(canvasPointer)canvasPointer={id:e.pointerId,...point};apply({type:'pointer',phase:'move',...point});});
      listen(canvas,'pointerup',e=>{if(!canvasPointer&&!zoomTouch||canvasPointer&&canvasPointer.id!==e.pointerId||zoomTouch&&zoomTouch.id!==e.pointerId)return;canvasPointer=null;if(zoomTouch){const tap=Math.hypot(e.clientX-zoomTouch.x,e.clientY-zoomTouch.y)<12;zoomTouch=null;if(tap){const rect=canvas.getBoundingClientRect();canvas.focus({preventScroll:true});const point={...pointFor(e)};apply({type:'pointer',phase:'down',...point});apply({type:'pointer',phase:'up',...point});}return;}if(swipe&&entry.id==='merge'){const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;if(Math.max(Math.abs(dx),Math.abs(dy))>20)apply({type:Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up'});}swipe=null;const rect=canvas.getBoundingClientRect();apply({type:'pointer',phase:'up',...pointFor(e)});});
      const cancelCanvasPointer=e=>{if(zoomTouch?.id===e.pointerId)zoomTouch=null;if(canvasPointer?.id!==e.pointerId)return;swipe=null;const point=canvasPointer;canvasPointer=null;apply({type:'pointer',phase:'cancel',x:point.x,y:point.y});};listen(canvas,'pointercancel',cancelCanvasPointer);listen(canvas,'lostpointercapture',cancelCanvasPointer);
      listen(board,'pointerdown',e=>{if(entry.id!=='merge'||root.dataset.boardZoom==='true'||!session?.started||session.paused||session.state.status!=='playing'||e.isPrimary===false||e.button!==0)return;boardSwipe={id:e.pointerId,x:e.clientX,y:e.clientY};board.setPointerCapture?.(e.pointerId);});
      listen(board,'pointerup',e=>{if(!boardSwipe||boardSwipe.id!==e.pointerId)return;const dx=e.clientX-boardSwipe.x,dy=e.clientY-boardSwipe.y;boardSwipe=null;if(Math.max(Math.abs(dx),Math.abs(dy))>25)apply({type:Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up'});});
      const cancelBoardSwipe=e=>{if(boardSwipe?.id===e.pointerId)boardSwipe=null;};listen(board,'pointercancel',cancelBoardSwipe);listen(board,'lostpointercapture',cancelBoardSwipe);
      listen(root,'change',e=>{
        if(!e.target.matches('[data-ag-difficulty]'))return;
        pause();storeSession();
        data.difficulty=e.target.value;gameDifficulty=data.difficulty;
        const nextRound=Boolean(session?.started);
        if(engine&&!faulted&&!nextRound&&!campaign?.isActive()){
          try{restoreQuickSession();record();draw();}catch{fail();return;}
        }
        if(persist())qs('[data-ag-storage]').textContent=nextRound?'Đã chọn độ khó cho ván mới. Ván đang giữ chưa thay đổi.':'Đã áp dụng mức khó đã chọn.';
      });
      listen(doc,'visibilitychange',()=>{if(doc.hidden)pause();});listen(scope,'blur',pause);listen(scope,'pagehide',()=>pause(false));
      void load();
      options.onController?.({getState:()=>session?.state,getFrameCount:()=>frameCount,getViewInfo:()=>view3d?.getInfo(),pause,start});
      active={destroy(){if(disposed)return;try{pause(false);}finally{disposed=true;stop();campaign?.destroy();view3d?.destroy();audio?.destroy();off.splice(0).forEach(fn=>fn());if(doc.fullscreenElement&&root.contains(doc.fullscreenElement))doc.exitFullscreen?.().catch(()=>{});root.replaceChildren();root.removeAttribute('data-all-game-mounted');}},getState:()=>session?.state,getFrameCount:()=>frameCount,getViewInfo:()=>view3d?.getInfo(),pause,start};
    }
    listen(root,'click',e=>{if(e.target.closest('[data-ag-motion]')){data.motion=!data.motion;root.dataset.motion=String(data.motion);const button=root.querySelector('[data-ag-motion]');button.setAttribute('aria-pressed',String(!data.motion));button.innerHTML=icon('motion')+'<span>'+(data.motion?'Giảm hiệu ứng':'Bật hiệu ứng')+'</span>';persist();}});
    if(!entry)active={destroy(){disposed=true;off.splice(0).forEach(fn=>fn());root.replaceChildren();root.removeAttribute('data-all-game-mounted');}};
    return active;
  }
  function unmount(){active?.destroy();active=null;}
  const api=Object.freeze({VERSION,KEY,CATALOG,filter,normalizeData,keyFor,read,save,account,mount,unmount,CHECKPOINT_KEY,checkpointKey,recordKey,validSnapshot,readCheckpoint,saveCheckpoint});scope.HHAllGame=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
