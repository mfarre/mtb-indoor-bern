// Appearance widths are map estimates, not surveyed step changes in the road.
// Eiger's short 50 m classifications need a transition in the rendered width.
// Keep the original surface/forest labels and all riding coordinates untouched.
export const EIGER_WIDTH_TRANSITION_METRES=20;
const transitionsBySegments=new WeakMap();
const edgeVariation=s=>s.surface==='earth'?0:s.forest?.07:.015;

function widthTransitions(segments){
 let transitions=transitionsBySegments.get(segments);if(transitions)return transitions;
 transitions=[];
 for(let i=1;i<segments.length;i++){
  const a=segments[i-1],b=segments[i];
  if(Math.abs(a.to-b.from)>.001||!Number.isFinite(a.width)||!Number.isFinite(b.width))continue;
  const before=edgeVariation(a),after=edgeVariation(b);
  if(a.width===b.width&&before===after)continue;
  // Half the neighbouring segment length prevents overlapping transitions,
  // including on future imports with less than 40 m between boundaries.
  const half=Math.min(EIGER_WIDTH_TRANSITION_METRES,(a.to-a.from)/2,(b.to-b.from)/2);
  if(half<=0)continue;
  transitions.push({from:b.from-half,to:b.from+half,beforeWidth:a.width,afterWidth:b.width,beforeEdge:before,afterEdge:after});
 }
 transitionsBySegments.set(segments,transitions);return transitions;
}

export function surveySurfaceAt(renderer,d){
 const segments=renderer.survey?.segments;
 const surface=segments?.find(s=>d>=s.from&&d<s.to)??segments?.at(-1)??{surface:'gravel',width:2.8,forest:false};
 // Preserve every other course, including the independently reviewed pilots.
 if(renderer.info?.id!=='eiger-20'||!segments?.length)return surface;
 const transition=widthTransitions(segments).find(t=>d>=t.from&&d<=t.to);
 if(!transition)return surface;
 const t=(d-transition.from)/(transition.to-transition.from),weight=t*t*(3-2*t);
 return {...surface,
  width:transition.beforeWidth+(transition.afterWidth-transition.beforeWidth)*weight,
  roadEdgeVariation:transition.beforeEdge+(transition.afterEdge-transition.beforeEdge)*weight};
}
