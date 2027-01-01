const fee=20;
const fieldFee=16;
const coastal=['ray','silver','whale'];
const field=['jelly','swordfish'];
const subjects={
  ray:{ label:'ray', target:'surveyRay', range:11, cosine:.949 },
  silver:{ label:'silver shoal', target:'surveySchool', range:13, cosine:.945 },
  whale:{ label:'whale', target:'surveyWhale', range:33, cosine:.935 },
  jelly:{ label:'moon jelly', target:'surveyJellies', range:8.5, cosine:.957 },
  swordfish:{ label:'swordfish', target:'surveySwordfish', range:23, cosine:.941 },
};

export function newSurvey() {
  return { accepted:false, paid:false, fieldAccepted:false, fieldPaid:false, observed:{}, focus:'' };
}

export function surveyOptions(s) {
  if (s.phase!=='farm' || s.wet || !s.dock.sales) return [];
  if (s.survey.paid) {
    if (!s.fieldCamp.built || s.survey.fieldPaid) return [];
    if (!s.survey.fieldAccepted) return [{ id:'fieldNotes', label:'Accept the outer-water survey' }];
    return fieldCount(s.survey)===field.length ? [{ id:'fieldNotes', label:'Turn in outer-water notes · 16 coins' }] : [];
  }
  if (!s.survey.accepted) return [{ id:'surveyBoard', label:'Accept the coastal wildlife survey' }];
  if (surveyCount(s.survey)===3) return [{ id:'surveyBoard', label:'Turn in wildlife notes · 20 coins' }];
  return [];
}

export function surveyCount(survey) {
  return coastal.filter(id=>survey.observed[id]).length;
}

export function fieldCount(survey) {
  return field.filter(id=>survey.observed[id]).length;
}

function activeList(s) {
  if (s.trackedJob==='fieldStudy' && s.survey.fieldAccepted && !s.survey.fieldPaid) return field;
  if (s.trackedJob==='survey' && s.survey.accepted && !s.survey.paid) return coastal;
  return [];
}

export function surveyRecordOption(s) {
  const { focus,observed }=s.survey;
  if (!s.wet || s.y>-.45 || observed[focus] || !activeList(s).includes(focus)) return null;
  return { id:'surveyRecord', label:'Record '+subjects[focus].label, angle:0, range:0 };
}

export function surveyJob(s) {
  const survey=s.survey;
  if (survey.paid) return ['Survey completed','surveyBoard'];
  if (!survey.accepted) return ['Read the wildlife survey at camp','surveyBoard'];
  for (const id of coastal) {
    const subject=subjects[id];
    if (!survey.observed[id]) return ['Find the '+subject.label,subject.target];
  }
  return ['Turn in your wildlife notes','surveyBoard'];
}

export function fieldJob(s) {
  const survey=s.survey;
  if (survey.fieldPaid) return ['Outer-water survey completed','fieldNotes'];
  if (!survey.fieldAccepted) return ['Read the outer-water survey at the shelter','fieldNotes'];
  for (const id of field) {
    const subject=subjects[id];
    if (!survey.observed[id]) return ['Find a '+subject.label,subject.target];
  }
  return ['Deliver the outer-water notes to the shelter','fieldNotes'];
}

export function surveyHint(s,target) {
  if (target==='surveyBoard') return s.survey.paid ? 'The survey is finished.'
    : 'Record a ray, a silver shoal and the offshore whale for the coastal survey.';
  if (target==='surveyRay') return 'The ray glides close to the sand. Face it until Record appears.';
  if (target==='surveySchool') return 'Look into the space above the kelp shelf for the silver shoal.';
  if (target==='surveyWhale') return 'Look up into the blue water for the passing whale.';
  if (target==='fieldNotes') return 'Record moon jellies below the cay and a swordfish offshore.';
  if (target==='surveyJellies') return 'Look for the translucent bells in the sheltered water beside the cay.';
  if (target==='surveySwordfish') return 'The swordfish cruises on the east edge of the offshore shelf.';
  return '';
}

export function useSurvey(s,id) {
  const survey=s.survey;
  if (id==='surveyRecord') {
    const focus=survey.focus;
    survey.observed[focus]=true;
    const label=subjects[focus].label;
    survey.focus='';
    const count=field.includes(focus) ? fieldCount(survey)+' of 2' : surveyCount(survey)+' of 3';
    return 'Recorded '+label+' · '+count;
  }
  if (id==='fieldNotes') {
    if (!survey.fieldAccepted) {
      survey.fieldAccepted=true;
      s.trackedJob='fieldStudy';
      s.chart.waypoint='';
      return 'Outer-water survey started';
    }
    survey.fieldPaid=true;
    s.farm.coins+=fieldFee;
    return 'Outer-water notes delivered · 16 coins';
  }
  if (!survey.accepted) {
    survey.accepted=true;
    s.trackedJob='survey';
    s.chart.waypoint='';
    return 'Coastal survey started';
  }
  survey.paid=true;
  s.farm.coins+=fee;
  return 'Wildlife notes delivered · 20 coins';
}

export function createSightTracking(ground) {
  let state, roster, forwardX, forwardY, forwardZ, candidate='', best;
  return {
    begin(s) {
      roster=activeList(s);
      state=roster.length && s.wet && s.y<-.45 ? s : null;
      candidate='';
      best=0;
      if (!state) return;
      const horizontal=Math.cos(s.pitch);
      forwardX=-Math.sin(s.yaw)*horizontal;
      forwardY=Math.sin(s.pitch);
      forwardZ=-Math.cos(s.yaw)*horizontal;
    },
    consider(id,x,y,z) {
      if (!state || !roster.includes(id) || state.survey.observed[id]) return;
      const subject=subjects[id];
      if (!subject) return;
      const dx=x-state.x, dy=y-state.y, dz=z-state.z;
      const distance=Math.hypot(dx,dy,dz);
      if (distance<.10 || distance>subject.range) return;
      const alignment=(dx*forwardX+dy*forwardY+dz*forwardZ)/distance;
      const rating=alignment-distance*.001;
      if (alignment>subject.cosine && rating>best) {
        for (const t of [.22,.44,.66,.85]) {
          if (ground(state.x+dx*t,state.z+dz*t)>state.y+dy*t-.12) return;
        }
        candidate=id;
        best=rating;
      }
    },
    target() { return candidate; },
  };
}
