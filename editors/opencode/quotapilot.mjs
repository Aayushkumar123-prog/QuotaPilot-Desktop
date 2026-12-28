// Dependency-free MCP stdio bridge for OpenCode. No prompt or key logging.
import {createInterface} from "node:readline";
const tool={name:"quotapilot",description:"Ask a text question through a local QuotaPilot gateway. May send text to a paid external provider. Only use on explicit request.",inputSchema:{type:"object",properties:{question:{type:"string",maxLength:12000,minLength:1},model:{type:"string",default:"pilot-text"}},required:["question"],additionalProperties:false}};
const line=createInterface({input:process.stdin,crlfDelay:Infinity});
function reply(id,body){process.stdout.write(JSON.stringify({jsonrpc:"2.0",id,...body})+"\n")}
for await(const text of line){
  let id=null;
  try{
    const message=JSON.parse(text);
    if(message.id===undefined)continue;
    id=message.id;
    if(message.method==="initialize"){
      const version=message.params?.protocolVersion;
      reply(id,{result:{protocolVersion:["2024-11-05","2025-03-26","2025-06-18","2025-11-25"].includes(version)?version:"2025-11-25",capabilities:{tools:{}},serverInfo:{name:"quotapilot",version:"1.1.0"}}});
    }else if(message.method==="ping")reply(id,{result:{}});
    else if(message.method==="tools/list")reply(id,{result:{tools:[tool]}});
    else if(message.method==="tools/call"&&message.params?.name===tool.name){
      const {question,model="pilot-text"}=message.params.arguments;
      const key=process.env.QUOTAPILOT_KEY;
      if(!key?.startsWith("qp_")||typeof question!=="string"||!question.trim()||question.length>12000)throw Error();
      const result=await fetch("http://127.0.0.1:8000/v1/chat/completions",{method:"POST",body:JSON.stringify({model,messages:[{role:"user",content:question}],max_tokens:1024}),headers:{"Content-Type":"application/json",Authorization:"Bearer "+key},redirect:"error",signal:AbortSignal.timeout(50000)});
      if(!result.ok)throw Error();
      reply(id,{result:{content:[{type:"text",text:(await result.json()).choices[0].message.content}]}});
    }else reply(id,{error:{code:-32601,message:"Method not found"}});
  }catch{reply(id,{error:{code:-32000,message:"Check your question, QUOTAPILOT_KEY and the desktop gateway."}})}
}
