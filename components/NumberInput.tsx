'use client';
import {useEffect, useLayoutEffect, useRef, useState, type InputHTMLAttributes} from 'react';
import {formatNumberInput, numberInputError, parseNumberInput} from '../lib/number-input';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'|'value'|'defaultValue'|'onChange'|'maxLength'> & {
  value?: string; defaultValue?: string | number; onValueChange?: (raw: string) => void;
  decimals?: number; maxDigits?: number;
};
/** The named hidden input submits raw digits; the visible field remains accessible. */
export default function NumberInput({name,value,defaultValue='',onValueChange,decimals=0,maxDigits=19,min,max,step,disabled,...props}:Props) {
  const [local,setLocal]=useState(String(defaultValue));
  const raw=value ?? local, display=formatNumberInput(raw), input=useRef<HTMLInputElement>(null);
  const caret=useRef<number|null>(null);
  useLayoutEffect(()=>{if(caret.current!==null&&input.current){input.current.setSelectionRange(caret.current,caret.current);caret.current=null;}},[display]);
  useEffect(()=>{input.current?.setCustomValidity(numberInputError(raw,min,max,step==='any'?undefined:step));},[raw,min,max,step]);
  useEffect(()=>{const form=input.current?.form;if(!form||value!==undefined)return;const reset=()=>{setLocal(String(defaultValue));onValueChange?.(String(defaultValue));};form.addEventListener('reset',reset);return()=>form.removeEventListener('reset',reset);},[defaultValue,onValueChange,value]);
  return <><input {...props} ref={input} type="text" inputMode={decimals?'decimal':'numeric'} disabled={disabled} value={display}
    data-number-input={name || ''} onChange={event=>{
      const element=event.currentTarget, next=parseNumberInput(element.value,decimals,maxDigits);
      if(next===null)return;
      const before=element.value.slice(0,element.selectionStart??element.value.length).replace(/,/g,'').length;
      const formatted=formatNumberInput(next);let position=0,count=0;
      while(position<formatted.length&&count<before){if(formatted[position]!==',')count++;position++;}
      caret.current=position;setLocal(next);onValueChange?.(next);
    }}/>{name&&<input type="hidden" name={name} value={raw} disabled={disabled}/>}</>;
}
