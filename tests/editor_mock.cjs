const Module=require("node:module");
const original=Module._load;
const commands={};
let done=false;
Module._load=function(request,...args){
  if(request!=="vscode")return original.call(this,request,...args);
  return {
    commands:{registerCommand:(id,fn)=>{commands[id]=fn}},
    ProgressLocation:{Notification:1},
    window:{
      showQuickPick:async items=>items[0],showInputBox:async()=>"test",
      withProgress:async(_,action)=>action(),showTextDocument:async doc=>{done=Boolean(doc.content)},
      showErrorMessage:()=>{throw Error("Request failed")}
    },
    workspace:{openTextDocument:async doc=>doc}
  }
};
require("../editors/vscode/extension.js").activate({subscriptions:[],secrets:{get:async()=>process.env.QUOTAPILOT_KEY}});
commands["quotapilot.ask"]().then(()=>{if(!done)process.exitCode=1});
