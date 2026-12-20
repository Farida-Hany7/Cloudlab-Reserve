import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
const tokenA='a'.repeat(40),tokenB='b'.repeat(40);
test('MCP authentication, discovery, scope, real API call boundary and read-only permission',async()=>{
  const records=[{id:1,equipment_id:1,requester_name:'Other synthetic student',status:'Approved',start_time:'2020-01-01T10:00:00Z',end_time:'2020-01-01T11:00:00Z'}];
  const fixture=http.createServer(async(req,res)=>{
    const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))};
    if(req.url==='/api/health')return send(200,{status:'ok'});
    if(req.url==='/api/equipment')return send(200,[{id:1,name:'Digital Oscilloscope',category:'Electronics',status:'Available'}]);
    if(req.url==='/api/reservations'&&req.method==='GET')return send(200,records);
    if(req.url==='/api/reservations'&&req.method==='POST'){let body='';for await(const c of req)body+=c;const r={...JSON.parse(body),id:records.length+1,status:'Pending Approval'};records.push(r);return send(201,r)}
    send(404,{error:'not found'});
  });
  await new Promise(r=>fixture.listen(0,'127.0.0.1',r));
  const port=18979,url='http://127.0.0.1:'+port;
  const child=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:String(port),BACKEND_URL:'http://127.0.0.1:'+fixture.address().port,MCP_TOKEN:tokenA,MCP_READ_TOKEN:tokenB},stdio:'inherit'});
  const clients=[];
  try{
    for(let i=0;i<50;i++){try{if((await fetch(url+'/api/health')).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
    assert.equal((await fetch(url+'/mcp',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,401);
    assert.equal((await fetch(url+'/mcp',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer wrong'},body:'{}'})).status,401);
    async function connect(token){const c=new Client({name:'test',version:'1'});clients.push(c);await c.connect(new StreamableHTTPClientTransport(new URL(url+'/mcp'),{requestInit:{headers:{Authorization:'Bearer '+token}}}));return c}
    const a=await connect(tokenA), b=await connect(tokenB);
    assert.equal((await a.listTools()).tools.length,4);
    const parsed=r=>JSON.parse(r.content[0].text);
    assert.equal(parsed(await a.callTool({name:'search_equipment',arguments:{query:'oscilloscope'}}))[0].id,1);
    const start_time=new Date(Date.now()+86400000).toISOString(),end_time=new Date(Date.now()+90000000).toISOString(),args={equipment_id:1,start_time,end_time};
    assert.equal(parsed(await a.callTool({name:'check_availability',arguments:args})).available,true);
    assert.equal((await b.callTool({name:'reserve_equipment',arguments:args})).isError,true);
    assert.equal(parsed(await a.callTool({name:'reserve_equipment',arguments:args})).status,'Pending Approval');
    assert.equal(records[1].requester_name,'Demo Student A');
    assert.equal(parsed(await a.callTool({name:'my_reservations',arguments:{}})).length,1);
    assert.equal(parsed(await b.callTool({name:'my_reservations',arguments:{}})).length,0);
    assert.equal((await a.callTool({name:'reserve_equipment',arguments:{...args,end_time:start_time}})).isError,true);
    assert.equal((await fetch(url+'/api/reservations')).status,404);
  }finally{for(const c of clients)await c.close();child.kill();await new Promise(r=>fixture.close(r))}
});
