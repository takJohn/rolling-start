// Exercise the production camera without a canvas or a saved race record.
module.exports=function cameraChecks({track,physics,FinishSequence,T,ts,assert}){
  const file=require('node:fs').readFileSync('src/main.ts','utf8');
  const methods=file.slice(file.indexOf('  private get gridFlyover'),file.indexOf('  private loop ='));
  const code=ts.transpileModule('class Rig {'+methods+'}',{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
  const Rig=new Function('THREE','layout','ROLLING_START_SECONDS',code+';return Rig;')(T,{back:'Space'},physics.ROLLING_START_SECONDS);
  const dt=1/60;
  const aspects=track.canyon||track.coast||track.harbour?[16/9,9/19.5]:[16/9];
  for(const aspect of aspects)for(const mirror of [false,true])for(const mode of [0,1,2,3]){
    track.setMirror(mirror);
    const p=new physics.PlayerCarPhysics(),camera=new T.PerspectiveCamera(58,aspect,.3,1800);
    const finish=new FinishSequence();
    const rig=Object.assign(new Rig(),{player:p,camera,track,finish,phase:'countdown',cameraMode:mode,
      keys:new Set(),pad:{held:()=>false},touch:{lookingBack:false},pause:{shakeScale:1},reducedMotion:{matches:false},aiPack:{cars:[]},
      flightView:0,flightSide:0,incidentView:0,travelYaw:0,slideView:0,exitYaw:0,exitTime:0,roll:0,rollSpeed:0,
      pitch:0,pitchSpeed:0,bump:new T.Vector3(),bumpVelocity:new T.Vector3()});
    if((track.canyon||track.coast||track.harbour)&&aspect===16/9)require('./ridge-camera.cjs')(rig,T,physics,assert);
    p.resetForRollingStart(track,'AT',physics.GRID_DISTANCE);
    for(let i=0;i<=300;i++){
      rig.countdownTimer=5-i*dt;
      const before=camera.quaternion.clone();
      rig.updateCamera(dt);
      if(i)assert(before.angleTo(camera.quaternion)<.085,'Intro turn '+i+' mode '+mode);
      if(mode===2 && rig.gridFlyover<.16){
        const f=track.sampleAt(p.s);
        assert(camera.position.clone().sub(p.worldPos).dot(f.tangent)>2,'Bumper crossed bonnet');
      }
      if(mode<2&&i>=105){
        camera.updateMatrixWorld();
        const centre=p.worldPos.clone().addScaledVector(track.sampleAt(p.s).up,.7).project(camera);
        assert(Math.abs(centre.x)<.9&&Math.abs(centre.y)<.94,'Grid lost car '+i);
      }
      for(let j=0;j<2;j++)p.update(dt/2,{throttle:true},track,true,0);
    }
    rig.phase='racing';
    // Identical road geometry must give identical framing at any race distance.
    if(track.technical){
      const road=Object.create(track);
      road.sampleAt=(s,...args)=>({...track.sampleAt(s-p.s+480,...args),s});
      road.wallAt=s=>track.wallAt(s-p.s+480);
      rig.track=road;
      let orientation;
      for(const s of track.canyon?[0,940,1180,1520,1690,1995,2550,3500]:[100,250,480,720,830,950,1400]){
        p.resetForRollingStart(track,'AT',480);
        p.s=s;
        p.speed=80;
        rig.updateCamera(dt);
        orientation ??= camera.quaternion.clone();
        assert(orientation.angleTo(camera.quaternion)<1e-5,'Landmark changed camera aim at '+s);
      }
      rig.track=track;
    }
    // At constant speed the dam and tunnel approach must preserve chase distance.
    if(track.canyon && mode<2){
      let distance;
      for(let s=900*track.course.metresPerUnit;s<=1450*track.course.metresPerUnit;s+=10){
        p.resetForRollingStart(track,'AT',s);
        p.speed=80;
        rig.updateCamera(dt);
        const gap=p.worldPos.clone().sub(camera.position).dot(track.sampleAt(p.s).tangent);
        distance ??= gap;
        assert(Math.abs(gap-distance)<.05,'Scripted chase pullback at '+p.s);
      }
    }
    for(const s of track.harbour?[1520,4590,6462,8100,9361,9679,13559]:track.canyon?[500,1430,2345,3010,3420,4030].map(s=>s*track.course.metresPerUnit):track.coast?[460,620,952,1370,2095,4650,4890]:[460,952,1370,2095]){
      p.resetForRollingStart(track,'AT',s);
      Object.assign(p,{speed:6,maneuvering:true,reversing:true});
      for(let i=0;i<=360;i++){
        p.heading=i*Math.PI/180;
        p.lateral=(track.wallAt(p.s)-3.1)*track.direction;p.syncTransform(track);
        const before=camera.quaternion.clone();
        rig.updateCamera(dt);
        if(i)assert(before.angleTo(camera.quaternion)<.09,'Reverse snap '+[mode,i,s]);
        if(mode<2){
          const dz=camera.position.clone().sub(p.worldPos).dot(track.sampleAt(s).tangent);
          let f=track.sampleAt(s+dz);
          // On hairpins the eye can be several metres around the arc from
          // the projection on the player's tangent. Measure the actual wall.
          if(track.harbour)for(let k=0;k<8;k++){
            const offset=camera.position.clone().sub(f.pos);
            f=track.sampleAt(f.s+offset.dot(f.tangent)/Math.max(.4,1-f.curvature*offset.dot(f.right)));
          }
          assert(Math.abs(camera.position.clone().sub(f.pos).dot(f.right))<track.wallAt(f.s)-.25,'Barrier clipping '+[mode,s,i,f.s]);
        }
      }
      const eye=camera.position.clone();
      rig.keys.add('Space');rig.updateCamera(0);rig.keys.clear();rig.updateCamera(0);
      assert(eye.distanceTo(camera.position)<1e-6);
    }
    p.resetForRollingStart(track,'AT',1400);p.syncTransform(track);
    rig.updateCamera(dt);
    assert(p.crash.launch(85,39,track.direction));
    for(let i=0;i<190;i++){
      p.crash.step(dt);
      const before=camera.position.clone(),q=camera.quaternion.clone();
      rig.updateCamera(dt);
      assert(before.distanceTo(camera.position)<1.45&&q.angleTo(camera.quaternion)<.09,'Crash jump '+[mode,i]);
      if(mode<2&&i>83)assert(camera.position.distanceTo(p.worldPos)<=before.distanceTo(p.worldPos)+.12);
    }
    assert.equal(rig.flightView,0);
    if(track.harbour){
      const [station,,centre]=track.course.hall.rows[0];
      p.resetForRollingStart(track,'AT',station-4);
      Object.assign(p,{speed:83,gear:4,lateral:centre*track.direction});
      let landed=false;
      for(let i=0;i<150;i++){
        for(let j=0;j<2;j++){
          p.update(dt/2,{throttle:true},track,false,0);
          landed ||= p.crash.landed;
        }
        rig.updateCamera(dt);
        const eye=camera.position;
        const dz=eye.clone().sub(p.worldPos).dot(track.sampleAt(p.s).tangent);
        const f=track.sampleAt(p.s+dz);
        assert(eye.clone().sub(f.pos).dot(f.up)<5.25,'Toll canopy clipping '+[mode,i]);
      }
      assert(landed&&!p.crash.active);
    }
    for(const victory of [false,true]){
      rig.phase='runout';rig.completedRace=true;
      p.resetForRollingStart(track,'AT',0);p.speed=85;p.lateral=-3*track.direction;
      finish.start(p,victory?'1ST':'2ND',false,false,victory);
      const other={s:0,lateral:0};rig.aiPack.cars=[other];
      for(let i=0;i<(track.harbour?18000:track.coast?5500:track.canyon?4000:2100)&&!finish.complete;i++){
        const before=camera.position.clone().sub(p.worldPos),q=camera.quaternion.clone();
        finish.advance(dt,p,track);
        other.s=track.wrapS(p.s+12*Math.sin(finish.time*1.9));
        other.lateral=p.lateral+3.8*track.direction;
        if(finish.complete)finish.hide();
        rig.updateCamera(dt);
        if((track.canyon||track.coast||track.harbour)&&finish.blend===1){
          camera.updateMatrixWorld();
          for(const x of [-1,1])for(const z of [-2.34,2.34]){
            const v=new T.Vector3(x,.5,z).applyQuaternion(p.worldQuat).add(p.worldPos).project(camera);
            assert(Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z<1,'Finish lost car '+[aspect,mode,i]);
          }
        }
        if(i)assert(before.distanceTo(camera.position.clone().sub(p.worldPos))<1.1&&q.angleTo(camera.quaternion)<.09,'Finish snap '+[mode,i,victory]);
      }
      assert(finish.complete);
    }
  }
  console.log(track.course.name+' intro, reverse, rear view, crash and traffic finish passed in four views on both layouts.');
};
