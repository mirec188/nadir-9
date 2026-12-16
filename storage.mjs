import {revision} from './rules.mjs';
const prefix='nadir9-v'+revision;
export const slots=[1,2,3];
// The automatic save is independent of every manual checkpoint. A failed
// write must never remove a previous snapshot or another game's keys.
export function read(key) {
  try{return JSON.parse(localStorage.getItem(prefix+key))}
  catch{return null}
}
export function store(key,obj){
  try{
    if(obj===null)localStorage.removeItem(prefix+key);
    else localStorage.setItem(prefix+key,JSON.stringify(obj));
    return true;
  }
  catch{return false}
}
export function savedBattle(key='save'){
  const data=read(key);
  return data?.base?.version===revision&&data.base.winner===null&&
    data.base.team?.length===2&&Array.isArray(data.plan)&&Array.isArray(data.groups)?data:null;
}
export function hasSlots(){
  try{return slots.some(n=>!!localStorage.getItem(prefix+'slot'+n))}
  catch{return false}
}
