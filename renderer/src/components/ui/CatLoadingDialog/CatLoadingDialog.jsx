import React,{useEffect,useRef,useId} from 'react';
import {createPortal} from 'react-dom';
import CatAnimation from './CatAnimation';
import './CatLoadingDialog.css';
export default function CatLoadingDialog({open=false,title='データを読み込んでいます',message='しばらくお待ちください',progress=null,showProgress=true,showStars=true,enableJump=true,speed=100,fps=9,width=400,children}){
 const ref=useRef(null), id=useId();
 useEffect(()=>{if(!open)return;const el=ref.current;if(!el)return;const previous=document.activeElement;el.showModal();return()=>{el.close();if(previous instanceof HTMLElement&&previous.isConnected)previous.focus();};},[open]);
 if(!open||typeof document==='undefined')return null;
 const value=typeof progress==='number'&&Number.isFinite(progress)?Math.max(0,Math.min(100,progress)):null;
 return createPortal(<dialog ref={ref} className="cld-dialog" style={{width}} aria-labelledby={`${id}-title`} aria-describedby={`${id}-message`} onCancel={e=>e.preventDefault()}><div className="cld-content"><h2 id={`${id}-title`}>{title}</h2><p id={`${id}-message`}>{message}</p><CatAnimation {...{speed,fps,enableJump,showStars}}/>{showProgress&&<><div className="cld-track" role="progressbar" aria-label="読み込み進捗" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value??undefined}><div className={value===null?'cld-bar cld-indeterminate':'cld-bar'} style={value===null?undefined:{width:`${value}%`}}/></div><div className="cld-status" role="status">{value===null?'処理中…':`${Math.round(value)}%`}</div></>}{children}</div></dialog>,document.body);
}
