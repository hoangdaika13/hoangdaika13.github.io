(function(scope){'use strict';
  const profiles=Object.freeze({'tenpin-bowling':{kind:'bowling',title:'Sàn bowling 3D'},'eight-ball':{kind:'pool',title:'Bàn bi-a 3D'},'pottery-wheel':{kind:'pottery',title:'Bàn xoay gốm 3D'}});
  const race = Object.freeze({ kind: 'race', title: 'Đường đua 3D' });
  const profileFor = id => profiles[id] || (id?.startsWith?.('atlas-race-') ? race : null);

  function createRaceView(T, scene) {
    const geometry = new T.BoxGeometry(1, 1, 1);
    const material = (color, roughness = .65) => new T.MeshStandardMaterial({ color, roughness });
    const colors = {
      dry: material('#2d395c'), wet: material('#315c7d', .25), good: material('#38aa96', .39),
      rim: material('#805f9e'), ivory: material('#f2ebd5'),
      fuel: material('#ffcc71'), car: material('#6ce9cd', .32), glass: material('#1e3254', .24),
      wheel: material('#18243c'), rear: material('#ff8299', .4)
    };
    function part(parent, mat, width, height, length, x, y, z) {
      const mesh = new T.Mesh(geometry, mat);
      mesh.scale.set(width, height, length);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    }
    const sections = Array.from({ length: 5 }, () => {
      const group = new T.Group();
      scene.add(group);
      const base = part(group, colors.rim, 5.5, .19, 2.8, 0, 0, 0);
      base.receiveShadow = true;
      const lanes = [-1.65, 0, 1.65].map(x => {
        const lane = part(group, colors.dry, 1.61, .055, 2.78, x, .115, 0);
        lane.receiveShadow = true;
        return lane;
      });
      for (const x of [-2.6, -.83, .83, 2.6]) {
        const edge = Math.abs(x) > 1;
        part(group, colors.ivory, .035, .012, edge ? 2.76 : 1.16, x, .149, 0);
      }
      const station = new T.Group();
      group.add(station);
      part(station, colors.glass, .48, .82, .33, 0, .60, -.69);
      part(station, colors.fuel, .51, .23, .36, 0, .91, -.68);
      part(station, colors.fuel, .74, .02, 1.36, 0, .15, -.30);
      return { group, lanes, station };
    });
    const vehicle = new T.Group();
    scene.add(vehicle);
    const body = part(vehicle, colors.car, 1.06, .29, 1.62, 0, .35, 0);
    body.castShadow = true;
    part(vehicle, colors.glass, .77, .29, .86, 0, .61, -.16);
    const tireGeometry = new T.CylinderGeometry(.20, .20, .12, 16);
    for (const x of [-.54, .54]) for (const z of [-.49, .48]) {
      const tire = new T.Mesh(tireGeometry, colors.wheel);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(x, .255, z);
      tire.castShadow = true;
      vehicle.add(tire);
      part(vehicle, colors.ivory, .045, .13, .13, x + Math.sign(x) * .062, .255, z);
    }
    for (const x of [-.36, .36]) part(vehicle, colors.rear, .17, .07, .04, x, .42, .82);
    part(vehicle, colors.glass, .86, .09, .08, 0, .24, .86);
    part(vehicle, colors.ivory, .34, .034, .047, 0, .31, .836);
    const mountain = new T.ConeGeometry(1, 1, 4);
    const rock = material('#374d75');
    const distantRock = material('#5b6489');
    const ridges = [[-9.8, -.4, -7.2, 5], [9.8, -.4, -8.6, 5], [-10, .4, -17, 6],
      [7, .5, -21, 7], [-3.4, -.2, -22, 7], [2.9, -.8, -27, 6], [13, .4, -24, 7]];
    for (const [index, [x, y, z, size]] of ridges.entries()) {
      const mesh = new T.Mesh(mountain, index < 2 ? rock : distantRock);
      mesh.scale.set(size, size * (index % 2 ? .96 : 1.2), size);
      mesh.position.set(x, y, z);
      mesh.rotation.y = Math.PI / 4;
      scene.add(mesh);
    }
    return {
      vehicle, materials: Object.values(colors),
      update(data) {
        let offset = 0, elevation = 0;
        const index = Math.min(data.leg, data.track.length - 1);
        for (const [depth, section] of sections.entries()) {
          const segment = data.track[index + depth];
          section.group.visible = Boolean(segment);
          if (!segment) continue;
          const nextOffset = offset + Math.sign(segment.good - 1) * Math.max(0, segment.curve) * .10;
          const nextElevation = elevation + segment.grade * .09;
          section.group.position.set((offset + nextOffset) / 2, (elevation + nextElevation) / 2, 1.6 - 2.8 * depth);
          section.group.rotation.set(Math.atan2(nextElevation - elevation, 2.8), -Math.atan2(nextOffset - offset, 2.8), 0);
          section.station.visible = segment.station;
          section.station.position.x = (segment.good - 1) * 1.65;
          for (const [lane, surface] of section.lanes.entries()) {
            surface.material = lane === segment.good ? colors.good : data.water || segment.wet ? colors.wet : colors.dry;
          }
          offset = nextOffset;
          elevation = nextElevation;
        }
        vehicle.position.set((data.lane - 1) * 1.65, 0, 1.93);
        body.scale.x = data.water ? 1.21 : data.rail ? .90 : 1.06;
        colors.car.color.set(data.water ? '#73d8ff' : data.rail ? '#b5b1ff' : '#6ce9cd');
      }
    };
  }
  let library=null;
  function load(doc){library=library||import(new URL('vendor/three.module.min.js',doc.baseURI).href).catch(error=>{library=null;throw error;});return library;}
  const finite=(n,fallback=0)=>Number.isFinite(Number(n))?Number(n):fallback;
  function snapshot(id,state,view){const profile=profileFor(id);if(!profile)return null;
    if(profile.kind==='race')return view?.kind==='race'&&view.track?.length
      ?{...view,leg:Math.max(0,Math.floor(finite(state.leg))),lane:Math.max(0,Math.min(2,finite(state.lane,1)))}
      :null;
    if(profile.kind==='bowling')return{kind:'bowling',pins:(state.pins||[]).slice(0,10).map((p,i)=>({id:i,x:finite(p.x),y:finite(p.y),down:!!p.down})),ball:state.ball?{x:finite(state.ball.x),y:finite(state.ball.y)}:{x:360,y:415},angle:finite(state.angle),aiming:state.status==='playing'&&state.phase==='aim'};
    if(profile.kind==='pool')return{kind:'pool',balls:(state.balls||[]).slice(0,16).map(b=>({id:finite(b.id),x:finite(b.x),y:finite(b.y),sunk:!!b.sunk})),aim:state.aim&&typeof state.aim==='object'?{x:finite(state.aim.x,360),y:finite(state.aim.y,240)}:null,turn:state.turn,aiming:state.status==='playing'&&state.phase==='aim'&&state.turn===0};
    return{kind:'pottery',radii:(state.radii||Array(8).fill(40)).slice(0,8).map(v=>Math.max(1,finite(v,40))),thickness:(state.thickness||Array(8).fill(6)).slice(0,8).map(v=>Math.max(1,finite(v,6))),target:(state.content?.potteryOrder||[[30,38,46,52,52,46,36,28],[44,44,46,50,50,46,44,44],[26,30,38,48,54,54,44,32]][Math.min(2,Math.max(0,(state.level||1)-1))]).slice(0,8),selected:Math.max(0,Math.min(7,finite(state.selected)))};
  }
  function mount({root,entry,canvas,onChange,onPause}){
    const profile=profileFor(entry.id);
    if(!profile)return null;
    const doc=root.ownerDocument,stage=canvas.parentElement,isRace=profile.kind==='race',flatMode=isRace?'2.5D':'2D';
    const controls=doc.createElement('div');controls.className='ag-view-controls';controls.innerHTML='<label>Hình ảnh <select aria-label="Chế độ hình ảnh"><option value="2d">'+flatMode+'</option><option value="3d">3D</option></select></label><label>Chất lượng <select aria-label="Chất lượng 3D"><option value="low">Tiết kiệm</option><option value="medium" selected>Cân bằng</option><option value="high">Chi tiết</option></select></label><button type="button" data-ag-view-turn="-1" aria-label="Xoay góc nhìn sang trái">↶ Góc nhìn</button><button type="button" data-ag-view-turn="1" aria-label="Xoay góc nhìn sang phải">Góc nhìn ↷</button><output role="status">'+profile.title+' có thể bật trong mục Hình ảnh.</output>';
    root.querySelector('.ag-controls').after(controls);const mode=controls.querySelector('[aria-label="Chế độ hình ảnh"]'),quality=controls.querySelector('[aria-label="Chất lượng 3D"]'),notice=controls.querySelector('output');
    const surface=doc.createElement('canvas');surface.className='ag-canvas-3d';surface.setAttribute('aria-hidden','true');surface.hidden=true;stage.append(surface);
    let disposed=false,loading=false,enabled=false,T=null,renderer=null,scene=null,camera=null,raycaster=null,lastState=null,lastView=null,raceView=null,yaw=0,lastPottery='',vase=null,selectedRing=null,targetGhost=null,lastTarget='',lastSize='',aimGuide=null,aimMarker=null;
    const actors=new Map(),ground={normal:null,plane:null};const resize=()=>{if(!renderer||!camera)return;const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight),ratio=quality.value==='low'?1:quality.value==='high'?2:1.5;const pixelRatio=Math.min(ratio,scope.devicePixelRatio||1),size=w+':'+h+':'+pixelRatio;renderer.shadowMap.enabled=quality.value!=='low';if(size===lastSize)return;lastSize=size;renderer.setPixelRatio(pixelRatio);renderer.setSize(w,h,false);surface.style.width=w+'px';surface.style.height=h+'px';surface.style.left=canvas.offsetLeft+'px';surface.style.top=canvas.offsetTop+'px';if(isRace)camera.aspect=w/h;else{const half=profile.kind==='pottery'?3.7:profile.kind==='bowling'?4.1:4.9;camera.left=-half*w/h;camera.right=half*w/h;camera.top=half;camera.bottom=-half;}camera.updateProjectionMatrix();renderer.shadowMap.enabled=quality.value!=='low';};
    const material=(color,roughness=.55,metalness=.05)=>new T.MeshStandardMaterial({color,roughness,metalness});
    function add(geometry,mat,x=0,y=0,z=0){const mesh=new T.Mesh(geometry,mat);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);return mesh;}
    function box(w,h,d,color,x=0,y=0,z=0){return add(new T.BoxGeometry(w,h,d),material(color),x,y,z);}
    function circle(r,color,x,y,z){return add(new T.SphereGeometry(r,24,16),material(color,.28,.12),x,y,z);}
    function locate(mesh,x,y,height=.2){mesh.position.set((x-360)/60,height,(y-240)/60);}
    function aiming(data){
      if(!aimGuide)return;const cue=data.kind==='pool'?data.balls.find(b=>b.id===0&&!b.sunk):data.ball;
      const visible=!!(data.aiming&&cue&&(data.kind!=='pool'||data.aim));aimGuide.visible=visible;aimMarker.visible=visible;surface.dataset.aimVisible=String(visible);if(!visible)return;
      const target=data.kind==='bowling'?{x:360+Math.sin(data.angle)*180,y:400-Math.cos(data.angle)*180}:data.aim,height=data.kind==='pool'?.25:.12;
      const positions=aimGuide.geometry.attributes.position;positions.setXYZ(0,(cue.x-360)/60,height,(cue.y-240)/60);positions.setXYZ(1,(target.x-360)/60,height,(target.y-240)/60);positions.needsUpdate=true;aimGuide.geometry.computeBoundingSphere();aimGuide.computeLineDistances();locate(aimMarker,target.x,target.y,height);surface.dataset.aimTarget=JSON.stringify(target);
    }
    function aimingTools(){const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(6),3));aimGuide=new T.Line(geometry,new T.LineDashedMaterial({color:'#204473',dashSize:.12,gapSize:.065}));aimGuide.name='player-aim-guide';scene.add(aimGuide);aimMarker=new T.Group();for(const [inner,outer,color] of [[.19,.26,'#102844'],[.145,.19,'#fff2bc']]){const ring=new T.Mesh(new T.RingGeometry(inner,outer,32),new T.MeshBasicMaterial({color,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;aimMarker.add(ring);}aimMarker.name='player-aim-target';scene.add(aimMarker);}
    function ballLabels(){const atlas=doc.createElement('canvas');atlas.width=atlas.height=256;const ctx=atlas.getContext('2d');if(!ctx)return;for(let id=1;id<=15;id++){const x=(id%4)*64+32,y=Math.floor(id/4)*64+32;ctx.fillStyle='#fff8e3';ctx.beginPath();ctx.arc(x,y,27,0,Math.PI*2);ctx.fill();ctx.fillStyle='#10223d';ctx.font='bold 34px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(id),x,y+1);}const texture=new T.CanvasTexture(atlas);texture.colorSpace=T.SRGBColorSpace;const mat=new T.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.1,depthWrite:false,side:T.DoubleSide});for(let id=1;id<=15;id++){const geo=new T.PlaneGeometry(.19,.19),uv=geo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,(id%4+uv.getX(i))/4,1-(Math.floor(id/4)+1-uv.getY(i))/4);const label=new T.Mesh(geo,mat);label.name='ball-number-'+id;actors.get('ball'+id).add(label);actors.set('label'+id,label);}}
    function setCamera(){
      if(!camera)return;
      const pottery=profile.kind==='pottery',distance=isRace?10.9:pottery?9:11,targetZ=isRace?-2.55:0;
      const angle=isRace?yaw-.17:yaw;
      camera.position.set(Math.sin(angle)*distance,isRace?4.4:pottery?5.8:11,targetZ+Math.cos(angle)*distance);
      camera.lookAt(0, pottery ? 2.1 : 0, targetZ);camera.updateMatrixWorld();
    }
    function environment(){scene=new T.Scene();scene.background=new T.Color('#111c3b');scene.fog=new T.Fog('#111c3b',25,60);scene.add(new T.HemisphereLight('#d8eeff','#514774',2.25));const sun=new T.DirectionalLight('#fff1d2',3.2);sun.position.set(-4,10,5);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-10;sun.shadow.camera.right=10;sun.shadow.camera.top=10;sun.shadow.camera.bottom=-10;scene.add(sun);const rim=new T.PointLight('#9378ff',16,20);rim.position.set(5,4,-5);scene.add(rim);box(24,.2,22,'#172d4d',0,-.5,0);camera=isRace?new T.PerspectiveCamera(44,1,.13,80):new T.OrthographicCamera(-7,7,4.9,-4.9,.1,80);raycaster=new T.Raycaster();ground.normal=new T.Vector3(0,1,0);ground.plane=new T.Plane(ground.normal,profile.kind==='pool'?-.25:-.12);setCamera();
      const kind=profile.kind;
      if(isRace){
        scene.background.set('#514e82');
        scene.fog.color.copy(scene.background);
        scene.fog.near=13;scene.fog.far=39;
        raceView=createRaceView(T,scene);
      }else if(kind==='bowling'){
        box(5.1,.24,8.1,'#85503a',0,-.12,0);box(4.5,.12,7.5,'#e2b97b',0,.02,-.05);for(let x=-2.05;x<2.2;x+=.35)box(.018,.008,7.5,'#bc8b55',x,.085,-.05);box(4.5,.015,.035,'#6c4d3c',0,.1,2.5);box(.25,.13,7.9,'#253e60',-2.5,.04,0);box(.25,.13,7.9,'#253e60',2.5,.04,0);
        const points=[[0,0],[.13,.015],[.15,.12],[.19,.27],[.15,.42],[.08,.54],[.075,.68],[.12,.76],[.10,.87],[0,.9]].map(p=>new T.Vector2(...p));for(let i=0;i<10;i++){const group=new T.Group(),pin=new T.Mesh(new T.LatheGeometry(points,24),material('#fff5e6',.23));pin.castShadow=true;group.add(pin);const band=new T.Mesh(new T.CylinderGeometry(.085,.09,.07,20),material('#f15c83',.3));band.position.y=.64;group.add(band);scene.add(group);actors.set('pin'+i,group);}const ball=circle(.25,'#4776ff',0,.26,2.9);for(const [x,z] of [[-.06,-.07],[.06,-.07],[0,.06]]){const hole=new T.Mesh(new T.SphereGeometry(.035,10,8),material('#122045'));hole.position.set(x,.225,z);ball.add(hole);}actors.set('ball',ball);aimingTools();
      }else if(kind==='pool'){
        box(10.7,.45,6.6,'#9a5d3e',0,-.08,0);box(9.6,.08,5.4,'#1b987f',0,.19,0);for(const x of [-5,5])box(.35,.18,6,'#2c5d58',x,.25,0);for(const z of [-2.93,2.93])box(10.5,.18,.32,'#2c5d58',0,.25,z);for(const [x,y] of [[65,70],[360,65],[655,70],[65,410],[360,415],[655,410]]){const pocket=add(new T.CylinderGeometry(.32,.25,.1,24),material('#061324'),(x-360)/60,.33,(y-240)/60);pocket.castShadow=false;}
        const colors=['#fff4d7','#ffc548','#4776ff','#f96b89','#9361ff','#ff8066','#52c89d','#9b507c','#101c37'];for(let i=0;i<16;i++){const ball=circle(.15,colors[i<=8?i:i-8],0,.43,0);if(i>8){const stripe=new T.Mesh(new T.TorusGeometry(.148,.038,8,24),material('#fff9df'));stripe.rotation.x=Math.PI/2;ball.add(stripe);}actors.set('ball'+i,ball);}ballLabels();aimingTools();
      }else{box(5.3,.35,5.3,'#4a6388',0,-.05,0);add(new T.CylinderGeometry(1.9,2.2,.25,48),material('#9cb5d3',.3,.4),0,.2,0);selectedRing=add(new T.TorusGeometry(1.34,.025,8,64),material('#ffe8a3'),0,2,0);selectedRing.rotation.x=Math.PI/2;}
    }
    function release(){if(scene){const geometries=new Set(),materials=new Set(raceView?.materials||[]);scene.traverse(object=>{if(object.geometry)geometries.add(object.geometry);for(const mat of Array.isArray(object.material)?object.material:object.material?[object.material]:[])materials.add(mat);});for(const geometry of geometries)geometry.dispose();for(const mat of materials){for(const value of Object.values(mat))if(value?.isTexture)value.dispose();mat.dispose();}scene.clear();}renderer?.dispose();renderer?.forceContextLoss();renderer=null;scene=null;camera=null;actors.clear();raceView=null;vase=null;targetGhost=null;aimGuide=null;aimMarker=null;lastTarget='';lastPottery='';lastSize='';}
    function show(value){enabled=value&&!!renderer;surface.hidden=!enabled;canvas.style.opacity=enabled?'0':'';root.dataset.renderer=enabled?'3d':isRace?'2.5d':'2d';controls.querySelectorAll('[data-ag-view-turn]').forEach(b=>b.disabled=!enabled);quality.disabled=!enabled;}
    const lost=event=>{event.preventDefault();show(false);onPause?.();notice.textContent='Hình ảnh 3D bị gián đoạn. Ván đã tạm dừng; có thể tiếp tục bằng '+flatMode+'.';onChange?.();};
    const restored=()=>{if(disposed||mode.value!=='3d')return;show(true);notice.textContent='3D đã phục hồi. Nhấn Tiếp tục khi bạn sẵn sàng.';onChange?.();};
    async function enable(){if(disposed||loading)return;loading=true;mode.disabled=true;notice.textContent='Đang chuẩn bị góc nhìn 3D…';try{T=await load(doc);if(disposed||mode.value!=='3d')return;if(!renderer){renderer=new T.WebGLRenderer({canvas:surface,antialias:true,powerPreference:'high-performance'});renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;renderer.shadowMap.type=T.PCFSoftShadowMap;environment();}resize();show(true);notice.textContent=isRace?'Đường đua 3D · Làn bám tốt sáng xanh. Điểm tiếp nhiên liệu có màu vàng.':'Góc nhìn 3D đang hoạt động.';onChange?.();}catch(error){show(false);release();mode.value='2d';notice.textContent='Thiết bị chưa mở được 3D. Bạn vẫn có thể chơi bằng '+flatMode+'.';onChange?.();}finally{loading=false;if(!disposed)mode.disabled=false;}}
    function render(state,view){lastState=state;lastView=view;if(!enabled||!renderer)return false;try{resize();const data=snapshot(entry.id,state,view);if(!data)return false;aiming(data);if(data.kind==='race'){raceView.update(data);}else if(data.kind==='bowling'){for(const p of data.pins){const mesh=actors.get('pin'+p.id);locate(mesh,p.x,p.y,p.down?.08:.1);mesh.rotation.z=p.down?1.3:0;mesh.rotation.y=p.id*.55;}locate(actors.get('ball'),data.ball.x,data.ball.y,.35);}else if(data.kind==='pool'){for(const b of data.balls){const mesh=actors.get('ball'+b.id);if(!mesh)continue;mesh.visible=!b.sunk;locate(mesh,b.x,b.y,.43);const label=actors.get('label'+b.id);if(label){label.quaternion.copy(camera.quaternion);label.position.copy(camera.position).sub(mesh.position).normalize().multiplyScalar(.155);}}}else{const targetKey=JSON.stringify(data.target);if(targetKey!==lastTarget){lastTarget=targetKey;if(targetGhost){scene.remove(targetGhost);targetGhost.geometry.dispose();targetGhost.material.dispose();}targetGhost=new T.Mesh(new T.LatheGeometry(data.target.map((r,i)=>new T.Vector2(r/30+.025,(420-(60+i*45))/80)).reverse(),24),new T.MeshBasicMaterial({color:'#a8f5ff',wireframe:true,transparent:true,opacity:.22,depthWrite:false}));scene.add(targetGhost);}const signature=JSON.stringify([data.radii,data.thickness]);if(signature!==lastPottery){lastPottery=signature;if(vase){scene.remove(vase);vase.geometry.dispose();vase.material.dispose();}const points=data.radii.map((r,i)=>new T.Vector2(r/30,(420-(60+i*45))/80)).reverse();vase=add(new T.LatheGeometry(points,64),material('#c27b60',.35,.08));vase.material.side=T.DoubleSide;}selectedRing.position.y=(420-(60+data.selected*45))/80;const scale=data.radii[data.selected]/30/1.34;selectedRing.scale.set(scale,scale,1);}renderer.render(scene,camera);return true;}catch(error){show(false);notice.textContent='Đã chuyển về '+flatMode+' sau lỗi dựng hình.';onChange?.();return false;}}
    function mapInput(clientX,clientY){if(isRace||!enabled||!camera||!raycaster)return null;const rect=surface.getBoundingClientRect();raycaster.setFromCamera(new T.Vector2((clientX-rect.left)/rect.width*2-1,-(clientY-rect.top)/rect.height*2+1),camera);const target=new T.Vector3();if(profile.kind==='pottery'){const normal=camera.getWorldDirection(new T.Vector3());normal.y=0;normal.normalize();const plane=new T.Plane(normal,0);if(!raycaster.ray.intersectPlane(plane,target))return null;return{x:360+Math.hypot(target.x,target.z)*60,y:420-target.y*80};}if(!raycaster.ray.intersectPlane(ground.plane,target))return null;return{x:target.x*60+360,y:target.z*60+240};}
    const change=event=>{if(event.target===mode){if(mode.value==='3d')void enable();else{show(false);notice.textContent='Đang hiển thị '+flatMode+'.';onChange?.();}}else if(event.target===quality){resize();if(lastState)render(lastState,lastView);}};
    const turn=event=>{const button=event.target.closest('[data-ag-view-turn]');if(!button||!enabled)return;const limit=isRace?Math.PI*.20:Math.PI*.4;yaw=Math.max(-limit,Math.min(limit,yaw+Number(button.dataset.agViewTurn)*Math.PI/12));setCamera();onChange?.();};
    const resized=()=>{if(enabled)onChange?.();},observer=typeof scope.ResizeObserver==='function'?new scope.ResizeObserver(resized):null;observer?.observe(canvas);scope.addEventListener?.('resize',resized);
    controls.addEventListener('change',change);controls.addEventListener('click',turn);surface.addEventListener('webglcontextlost',lost);surface.addEventListener('webglcontextrestored',restored);show(false);
    return Object.freeze({isActive:()=>enabled,render,mapInput,getInfo:()=>renderer?{revision:T.REVISION,drawCalls:renderer.info.render.calls,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,...(raceView?{vehicleX:raceView.vehicle.position.x}:{})}:null,destroy(){if(disposed)return;disposed=true;enabled=false;observer?.disconnect();scope.removeEventListener?.('resize',resized);controls.removeEventListener('change',change);controls.removeEventListener('click',turn);surface.removeEventListener('webglcontextlost',lost);surface.removeEventListener('webglcontextrestored',restored);release();canvas.style.opacity='';controls.remove();surface.remove();}});
  }
  const api=Object.freeze({profiles,snapshot,mount});scope.HHAllGameView3D=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
