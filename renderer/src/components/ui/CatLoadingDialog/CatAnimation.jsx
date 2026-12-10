import React, {useRef} from 'react';
import useCatAnimation from './useCatAnimation';
export default function CatAnimation(props){const ref=useRef(null);useCatAnimation(ref,props);return <canvas ref={ref} width={360} height={140} className="cld-canvas" aria-hidden="true"/>;}
