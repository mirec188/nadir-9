// One bit per explored square. Keep reading the original JSON number arrays
// so an older browser save can migrate during the next autosave.
export function packExploration(cells){
  let bytes='';
  for(let i=0;i<cells.length;i+=8){
    const bits=cells[i]|cells[i+1]<<1|cells[i+2]<<2|cells[i+3]<<3|
      cells[i+4]<<4|cells[i+5]<<5|cells[i+6]<<6|cells[i+7]<<7;
    bytes+=String.fromCharCode(bits);
  }
  return btoa(bytes);
}
export function unpackExploration(value,length) {
  const cells=new Uint8Array(length);
  if(Array.isArray(value)&&value.length===length)cells.set(value);
  else if(typeof value==='string') {
    let bytes;
    try{bytes=atob(value)}catch{return cells}
    if(bytes.length===Math.ceil(length/8)){
      for(let i=0;i<length;i++)cells[i]=(bytes.charCodeAt(i>>3)>>(i%8))&1;
    }
  }
  return cells;
}
