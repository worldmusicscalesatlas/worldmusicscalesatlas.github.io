import {analyzeFrames,stableSegments} from './audio-analysis-core.js'
self.onmessage=e=>{try{const {samples,rate}=e.data,frames=analyzeFrames(samples,rate,{onProgress:p=>self.postMessage({progress:p})});self.postMessage({frames,segments:stableSegments(frames)})}catch(err){self.postMessage({error:err.message})}}
