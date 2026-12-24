import { createPublicClient, createWalletClient, http, parseAbi, encodeFunctionData, recoverMessageAddress, isAddress, getAddress } from "npm:viem@2.21.54";
import { privateKeyToAccount } from "npm:viem@2.21.54/accounts";

const CONTRACT = "0x4a32897c744BfB676F691eBA747df50817Cfb739";
const RPC = Deno.env.get("ROBINHOOD_RPC_URL") || "https://rpc.mainnet.chain.robinhood.com";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ABI = parseAbi([
  "function owner() view returns (address)",
  "function ownerOf(uint256 tokenId) view returns (address)",
  "function tokenLevel(uint256 tokenId) view returns (uint8)",
  "function setTokenLevel(uint256 tokenId, uint8 newLevel)"
]);
const publicClient = createPublicClient({ transport: http(RPC) });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Content-Type": "application/json" };
const reply = (data: unknown, status=200) => new Response(JSON.stringify(data), { status, headers: cors });
const canonical = (v: any): string => Array.isArray(v) ? "["+v.map(canonical).join(",")+"]" : v && typeof v==="object" ? "{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+canonical(v[k])).join(",")+"}" : JSON.stringify(v);
async function db(path: string, init: RequestInit = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type":"application/json", ...(init.headers||{}) } });
  const txt = await res.text();
  if (!res.ok) throw new Error(`database ${res.status}: ${txt.slice(0,400)}`);
  return txt ? JSON.parse(txt) : null;
}
async function rpc(to: string, data: string) {
  const res=await fetch(RPC,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"eth_call",params:[{to,data},"latest"]})});
  const j=await res.json(); if(j.error) throw new Error(j.error.message||"RPC error"); return j.result as string;
}
async function currentOwner(tokenId:number) {
  const data="0x6352211e"+BigInt(tokenId).toString(16).padStart(64,"0");
  const result=await rpc(CONTRACT,data);
  return getAddress("0x"+result.slice(-40));
}
async function contractOwner() {
  const result=await rpc(CONTRACT,"0x8da5cb5b");
  return getAddress("0x"+result.slice(-40));
}
async function authChallenge(body:any, action:"submit"|"review") {
  const wallet=String(body.wallet||"");
  if(!isAddress(wallet)) throw new Error("Invalid wallet address");
  const payload=body.payload||{};
  const nonce=crypto.randomUUID().replaceAll("-","");
  const message=["NEXXORA GENESIS HUB","Sign this message to authorize one action. No transaction or token transfer is requested.",`Action: ${action}`,`Wallet: ${getAddress(wallet)}`,`Payload: ${canonical(payload)}`,`Nonce: ${nonce}`,`Expires: ${new Date(Date.now()+5*60*1000).toISOString()}`].join("\n");
  await db("nexxora_wallet_challenges",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({wallet_address:getAddress(wallet),action,payload,message,expires_at:new Date(Date.now()+5*60*1000).toISOString()})});
  return {message,expiresInSeconds:300};
}
async function consumeAuth(body:any, action:"submit"|"review") {
  const message=String(body.message||""); const signature=String(body.signature||""); const payload=body.payload||{};
  if(!message||!signature) throw new Error("A wallet signature is required");
  const rows=await db("nexxora_wallet_challenges?message=eq."+encodeURIComponent(message)+"&select=id,wallet_address,action,payload,expires_at,consumed_at");
  const c=rows?.[0]; if(!c||c.action!==action||c.consumed_at||new Date(c.expires_at).getTime()<Date.now()||canonical(c.payload)!==canonical(payload)) throw new Error("Challenge is invalid, expired, or already used");
  const recovered=getAddress(await recoverMessageAddress({message,signature}));
  if(recovered!==getAddress(c.wallet_address)) throw new Error("Signature does not match the challenge wallet");
  const consumed=await db("nexxora_wallet_challenges?id=eq."+c.id+"&consumed_at=is.null",{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({consumed_at:new Date().toISOString()})});
  if(!consumed?.length) throw new Error("Challenge has already been used");
  return recovered;
}
Deno.serve(async (req:Request)=>{
  if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
  try {
    if(req.method==="GET") {
      const rows=await db("nexxora_missions?is_active=eq.true&select=id,slug,title,description,category,verification_type,required_count,sort_order&order=sort_order.asc");
      return reply({missions:rows,contract:CONTRACT,chainId:4663});
    }
    if(req.method!=="POST") return reply({error:"Method not allowed"},405);
    const body=await req.json();
    if(body.action==="challenge") {
      if(body.intent!=="submit"&&body.intent!=="review") return reply({error:"Invalid challenge intent"},400);
      return reply(await authChallenge(body,body.intent));
    }
    if(body.action==="submit") {
      const wallet=await consumeAuth(body,"submit");
      const p=body.payload||{}; const tokenId=Number(p.tokenId); const missionId=String(p.missionId||"");
      if(!Number.isInteger(tokenId)||tokenId<1||tokenId>333||!missionId) return reply({error:"Valid token and mission are required"},400);
      const owner=await currentOwner(tokenId);
      if(owner!==wallet) return reply({error:"Connected wallet does not own this Genesis NFT"},403);
      const mission=await db("nexxora_missions?id=eq."+encodeURIComponent(missionId)+"&is_active=eq.true&select=id,verification_type");
      if(!mission?.length) return reply({error:"Mission is not active"},404);
      const created=await db("nexxora_mission_submissions?select=id,status,created_at",{method:"POST",headers:{Prefer:"return=representation"},body:JSON.stringify({user_id:null,mission_id:missionId,wallet_address:wallet,token_id:tokenId,evidence_url:p.evidenceUrl||null,evidence:p.evidence||{},status:"pending"})});
      return reply({submission:created?.[0],message:"Submission received. It remains pending until verified."},201);
    }
    if(body.action==="sync_evolution") {
      const wallet=await consumeAuth(body,"review");
      const owner=await contractOwner();
      if(wallet!==owner) return reply({error:"Only the NEXXORA contract owner can sync evolution"},403);
      const tokenId=Number(body.payload?.tokenId);
      if(!Number.isInteger(tokenId)||tokenId<1||tokenId>333) return reply({error:"Invalid token ID"},400);
      const holder=await currentOwner(tokenId);
      const verified=await db("nexxora_mission_submissions?wallet_address=eq."+encodeURIComponent(holder)+"&token_id=eq."+tokenId+"&status=eq.verified&select=mission_id");
      const uniqueCount=new Set((verified||[]).map((x:any)=>x.mission_id)).size;
      const target=uniqueCount>=50?5:uniqueCount>=30?4:uniqueCount>=15?3:uniqueCount>=5?2:1;
      const raw=Number(await publicClient.readContract({address:CONTRACT,abi:ABI,functionName:"tokenLevel",args:[BigInt(tokenId)]}));
      const level=raw===0?1:raw;
      if(target<=level) return reply({verifiedMissions:uniqueCount,currentLevel:level,targetLevel:target,evolution:"not_due"});
      if(target!==level+1) return reply({verifiedMissions:uniqueCount,currentLevel:level,targetLevel:target,evolution:"next_level_only"});
      const privateKey=Deno.env.get("NEXXORA_SIGNER_PRIVATE_KEY");
      if(!privateKey) return reply({error:"NEXXORA_SIGNER_PRIVATE_KEY secret is not configured"},503);
      const account=privateKeyToAccount(privateKey as `0x${string}`);
      if(getAddress(account.address)!==owner) return reply({error:"Evolution signer is not the contract owner"},500);
      const walletClient=createWalletClient({account,transport:http(RPC)});
      const hash=await walletClient.writeContract({address:CONTRACT,abi:ABI,functionName:"setTokenLevel",args:[BigInt(tokenId),target]});
      const receipt=await publicClient.waitForTransactionReceipt({hash});
      if(receipt.status!=="success") throw new Error("Evolution transaction reverted");
      await db("nexxora_evolution_events",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({token_id:tokenId,wallet_address:holder,previous_level:level,new_level:target,verified_mission_count:uniqueCount,transaction_hash:hash})});
      return reply({verifiedMissions:uniqueCount,previousLevel:level,newLevel:target,transactionHash:hash});
    }
    if(body.action==="review") {
      const wallet=await consumeAuth(body,"review");
      const owner=await contractOwner();
      if(wallet!==owner) return reply({error:"Only the NEXXORA contract owner can review missions"},403);
      const p=body.payload||{};
      if(p.listPending===true) {
        const pending=await db("nexxora_mission_submissions?status=eq.pending&select=id,wallet_address,token_id,mission_id,evidence_url,evidence,created_at,mission:nexxora_missions(title,slug)&order=created_at.asc");
        return reply({pending});
      }
      const id=String(p.submissionId||""); const status=p.status;
      if(!id||!["verified","rejected"].includes(status)) return reply({error:"Invalid review request"},400);
      const rows=await db("nexxora_mission_submissions?id=eq."+encodeURIComponent(id)+"&status=eq.pending&select=id,wallet_address,token_id,mission_id");
      const sub=rows?.[0]; if(!sub) return reply({error:"Pending submission not found"},404);
      if(status==="verified" && await currentOwner(Number(sub.token_id))!==getAddress(sub.wallet_address)) return reply({error:"Wallet no longer owns this NFT"},409);
      const reviewed=await db("nexxora_mission_submissions?id=eq."+encodeURIComponent(id)+"&status=eq.pending",{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({status,reviewer_note:String(p.note||"").slice(0,500),reviewed_at:new Date().toISOString()})});
      if(!reviewed?.length) return reply({error:"Submission was already reviewed"},409);
      if(status==="rejected") return reply({status:"rejected"});
      const verified=await db("nexxora_mission_submissions?wallet_address=eq."+encodeURIComponent(sub.wallet_address)+"&token_id=eq."+sub.token_id+"&status=eq.verified&select=mission_id");
      const uniqueCount=new Set((verified||[]).map((x:any)=>x.mission_id)).size;
      const target=uniqueCount>=50?5:uniqueCount>=30?4:uniqueCount>=15?3:uniqueCount>=5?2:1;
      const current=Number(await publicClient.readContract({address:CONTRACT,abi:ABI,functionName:"tokenLevel",args:[BigInt(sub.token_id)]}))+0;
      const level=current===0?1:current;
      if(target<=level) return reply({status:"verified",verifiedMissions:uniqueCount,currentLevel:level,targetLevel:target,evolution:"not_due"});
      if(target!==level+1) return reply({status:"verified",verifiedMissions:uniqueCount,currentLevel:level,targetLevel:target,evolution:"next_level_only"});
      const privateKey=Deno.env.get("NEXXORA_SIGNER_PRIVATE_KEY");
      if(!privateKey) return reply({status:"verified",verifiedMissions:uniqueCount,currentLevel:level,targetLevel:target,evolution:"signer_secret_required"});
      const account=privateKeyToAccount(privateKey as `0x${string}`);
      if(getAddress(account.address)!==owner) return reply({error:"Evolution signer is not the contract owner"},500);
      const walletClient=createWalletClient({account,transport:http(RPC)});
      const hash=await walletClient.writeContract({address:CONTRACT,abi:ABI,functionName:"setTokenLevel",args:[BigInt(sub.token_id),target]});
      const receipt=await publicClient.waitForTransactionReceipt({hash});
      if(receipt.status!=="success") throw new Error("Evolution transaction reverted");
      await db("nexxora_evolution_events",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({token_id:sub.token_id,wallet_address:sub.wallet_address,previous_level:level,new_level:target,verified_mission_count:uniqueCount,transaction_hash:hash})});
      return reply({status:"verified",verifiedMissions:uniqueCount,previousLevel:level,newLevel:target,transactionHash:hash});
    }
    return reply({error:"Unknown action"},400);
  } catch(e) { return reply({error:e instanceof Error?e.message:"Unexpected error"},400); }
});