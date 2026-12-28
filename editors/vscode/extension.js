const vscode = require('vscode');
function activate(context) {
  const window = vscode.window;
  const name = "quotapilot.credential";
  function command(id,action) {
    context.subscriptions.push(vscode.commands.registerCommand("quotapilot."+id,async ()=>{
      try {await action()}catch{window.showErrorMessage("Could not reach QuotaPilot. Check that the desktop app is open and the gateway key matches this session.")}
    }));
  }
  async function key(){
    const value = await window.showInputBox({title:"Paste your QuotaPilot gateway key",password:true,validateInput:v=>/^qp_[a-zA-Z0-9_-]+$/.test(v.trim())?null:"Create a gateway key in Setup."});
    if(value) {await context.secrets.store(name,value.trim());window.showInformationMessage("QuotaPilot gateway key saved in editor secret storage.")}
    return value?.trim();
  }
  command("key",key);
  command("clear",async()=>{await context.secrets.delete(name);window.showInformationMessage("QuotaPilot key removed from this editor.")});
  command("ask",async()=>{
    const token=await context.secrets.get(name)||await key();
    if(!token)return;
    const call=async(path,body)=>{
      const response=await fetch("http://127.0.0.1:8000/v1/"+path,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(50000),redirect:"error"});
      if(!response.ok)throw Error();
      return response.json();
    };
    const models=await call("models");
    const model=await window.showQuickPick(models.data.map(m=>m.id),{title:"Select a QuotaPilot route"});
    if(!model)return;
    const input=await window.showInputBox({title:"Ask QuotaPilot",prompt:"Only your typed text will be sent. Live providers can charge for this request.",validateInput:v=>v.length>12000?"Keep the question below 12,000 characters.":null});
    if(!input?.trim())return;
    const reply=await window.withProgress({location:vscode.ProgressLocation.Notification,title:"Routing via QuotaPilot"},()=>call("chat/completions",{model,messages:[{role:"user",content:input}],max_tokens:1024}));
    const doc=await vscode.workspace.openTextDocument({language:"plaintext",content:reply.choices[0].message.content});
    await window.showTextDocument(doc,{preview:true});
  });
}
module.exports={activate};
