import {comparisonStats} from './research.js?v=analysis-1'
import {esc} from './diagrams.js'
const fmt=n=>n===0?'0':Math.abs(n)<.005?(n<0?'−<0.005':'<0.005'):Number(n.toFixed(2)).toLocaleString('en',{maximumFractionDigits:2})
const signed=n=>n>0?'+'+fmt(n):fmt(n)
const metric=(label,value,note)=>'<div class="research-metric"><span>'+label+'</span><strong>'+value+'</strong><small>'+note+'</small></div>'
export function renderAnalysis(a,b,primaryName,penalty=100){
 const s=comparisonStats(a,b,penalty),labels=[primaryName,b.name].map(esc);
 const axis=([0,1,2,3,4]).map(i=>'<span style="left:'+i*25+'%">'+fmt(s.extent*i/4)+'¢</span>').join('');
 const track=(p,i)=>'<div class="pitch-track-row"><strong>'+labels[i]+'</strong><div class="pitch-track '+(i?'secondary-track':'primary-track')+'">'+p.map((v,j)=>'<span class="pitch-point" style="left:'+(100*v/s.extent)+'%" title="Position '+(j+1)+': '+fmt(v)+'¢" aria-hidden="true"></span>').join('')+'</div><small>'+p.map(v=>fmt(v)+'¢').join(' · ')+'</small></div>';
 const plot='<div class="pitch-plot"><h3>Pitch positions</h3><p class="research-note">Shared linear cents axis, aligned at the first pitch.</p>'+track(s.x,0)+track(s.y,1)+'<div class="pitch-axis">'+axis+'</div></div>';
 if(!s.compatible)return '<div class="analysis-notice">These models use different span classifications. A shared-axis plot is available, but similarity and overlap metrics are not reported for mixed open/closed spans.</div>'+plot;
 const cards=metric('Alignment distance',fmt(s.distance)+'¢','Lower is closer · '+penalty+'¢ gap cost')+metric('Matching positions',s.shared+' / '+(s.x.length+s.y.length-s.shared),'Matched / union · ±0.01¢')+metric('Pitch overlap',fmt(s.overlap)+'%','Matched positions / union')+metric('Maximum degree deviation',s.max===null?'—':fmt(s.max)+'¢',s.max===null?'Unequal pitch counts':'Absolute · same-index positions');
 let deviations='<p class="analysis-notice">Pitch counts differ. Index-by-index degree deviations are not reported; use alignment distance and the pitch-position plot instead.</p>';
 if(s.deviations){
 const range=Math.max(1,s.max);deviations='<h3>Degree-by-degree deviation</h3><p class="research-note">Comparison minus primary · mean absolute deviation: <strong>'+fmt(s.mean)+'¢</strong>. Same-index positions are compared, not musical function.</p><div class="deviation-list">'+s.deviations.map((v,i)=>'<div class="deviation-row"><span>Degree '+(i+1)+'</span><div class="deviation-track" aria-hidden="true"><i class="'+(v<0?'negative':v>0?'positive':'zero')+'" style="left:'+ (v<0?50-50*Math.abs(v)/range:50)+'%;width:'+(v===0?0:50*Math.abs(v)/range)+'%"></i></div><strong>'+esc(signed(v))+'¢</strong></div>').join('')+'</div>'
 }
 return '<div class="research-metrics">'+cards+'</div>'+plot+deviations+'<p class="research-note">Numerical similarity is not cultural, melodic or perceptual equivalence. <a href="explore.html#methodology">Read the methodology</a>.</p>'
}
