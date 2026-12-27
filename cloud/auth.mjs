import {createRemoteJWKSet, jwtVerify, importPKCS8, SignJWT} from 'jose';
import {Problem} from './sheets.mjs';
const verifiers=new Map();
export async function identity(request,env){
  const domain=(env.TEAM_DOMAIN||'').trim().toLowerCase();
  if(!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(domain)||!env.ACCESS_AUD||!env.OWNER_EMAIL)
    throw new Problem(503,'Set up Cloudflare Access before opening Karani.');
  const token=request.headers.get('Cf-Access-Jwt-Assertion');
  if(!token)throw new Problem(401,'Sign in with Cloudflare Access.');
  const issuer='https://'+domain;
  if(!verifiers.has(issuer))verifiers.set(issuer,createRemoteJWKSet(new URL(issuer+'/cdn-cgi/access/certs')));
  try{
    const {payload}=await jwtVerify(token,verifiers.get(issuer),{
      issuer,audience:env.ACCESS_AUD,algorithms:['RS256'],requiredClaims:['exp','email','sub']
    });
    if(typeof payload.email!=='string'||!payload.email.trim()||typeof payload.sub!=='string'||!payload.sub)throw Error();
    return {user:payload.sub,owner:payload.email.trim().toLowerCase()===env.OWNER_EMAIL.trim().toLowerCase()};
  }catch{throw new Problem(401,'Your sign-in could not be verified. Sign in again.')}
}
const endpoint='https://oauth2.googleapis.com/token';
let cached;
export async function googleToken(raw,write=false){
  if(!raw)throw new Problem(503,'Configure the Google service account in Worker secrets.');
  const acct=JSON.parse(raw);
  if(acct.type!=='service_account'||!acct.client_email||!acct.private_key||!acct.private_key_id)throw new Problem(503,'Check the Google service account configuration.');
  const key=acct.client_email+'/'+acct.private_key_id+'/'+write;
  if(cached?.key===key&&Date.now()<cached.until)return cached.token;
  const pk=await importPKCS8(acct.private_key,'RS256');
  const scope='https://www.googleapis.com/auth/spreadsheets'+(write?'':'.readonly');
  const assertion=await new SignJWT({scope}).setProtectedHeader({alg:'RS256',typ:'JWT',kid:acct.private_key_id})
    .setIssuer(acct.client_email).setAudience(endpoint).setIssuedAt().setExpirationTime('55m').sign(pk);
  const response=await fetch(endpoint,{method:'POST',redirect:'error',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion})});
  if(!response.ok)throw new Problem(502,'Google could not verify the service account.');
  const {access_token,expires_in}=await response.json();
  if(!access_token)throw new Problem(502,'Google authentication failed.');
  cached={key,token:access_token,until:Date.now()+1000*(Number(expires_in)-90)};
  return access_token;
}
