import {useCallback,useEffect,useState} from 'react';
import {api} from '../api';
import {useStudentRevision} from '../student-sync';
export {api};
export function useRecords<T=any>(path:string|null){
 const studentRevision=useStudentRevision();
 const [data,setData]=useState<T|null>(null),[loading,setLoading]=useState(!!path),[error,setError]=useState(''),[revision,setRevision]=useState(0);
 const retry=useCallback(()=>setRevision(v=>v+1),[]);
 useEffect(()=>{let current=true;setData(null);setError('');setLoading(!!path);if(path)api(path).then(value=>{if(current)setData(value);}).catch(e=>{if(current)setError(e.message);}).finally(()=>{if(current)setLoading(false);});return()=>{current=false;};},[path,revision,studentRevision]);
 return {data,loading,error,retry};
}
export function installApkNetworkHandling(){
 const original=window.fetch.bind(window);
 window.fetch=async(input,init)=>{
  const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url,location.href);
  if(url.origin!==location.origin||!url.pathname.startsWith('/api/'))return original(input,init);
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),30000);
  const abort=()=>controller.abort();init?.signal?.addEventListener('abort',abort,{once:true});
  try{
   const response=await original(input,{...init,signal:controller.signal});
   if(response.status===401&&!url.pathname.startsWith('/api/auth/login'))window.dispatchEvent(new Event('apk-session-expired'));
   return response;
  }catch(error){
   throw new Error(init?.method&&init.method!=='GET'?'Connection interrupted. Check your connection and the saved records before trying again.':'Cannot reach the school server. Check your internet connection and try again.');
  }finally{clearTimeout(timeout);init?.signal?.removeEventListener('abort',abort);}
 };
}
