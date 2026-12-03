import 'server-only';
import {processProgressReminders} from './project-progress';
let started=false;
export function startProjectProgressReminders(){
  if(started)return;started=true;
  let cursor:string|null=null;
  async function tick(){
    try{const result=await processProgressReminders(cursor);cursor=result.cursor;if(result.sent)console.info('[project-progress] REMINDERS',{sent:result.sent});}
    catch{console.error('[project-progress] REMINDERS_FAILED');}
    finally{setTimeout(()=>{void tick();},cursor?60_000:60*60_000).unref();}
  }
  void tick();
}
