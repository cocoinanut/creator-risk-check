import type {Workspace} from "./engine";
let db:Promise<IDBDatabase> | undefined;
export async function access(workspace?:Workspace):Promise<Workspace|undefined>{
 db??=new Promise((resolve,reject)=>{
  const req=indexedDB.open("creator-review-workbench",1);
  req.onupgradeneeded=()=>req.result.createObjectStore("workspaces");
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
 const conn=await db;
 return new Promise((resolve,reject)=>{
  const tx=conn.transaction("workspaces",workspace?"readwrite":"readonly");
  const store=tx.objectStore("workspaces");
  const req=workspace?store.put(workspace,"current"):store.get("current");
  tx.oncomplete=()=>resolve(workspace?undefined:req.result as Workspace|undefined);
  tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
 });
}
