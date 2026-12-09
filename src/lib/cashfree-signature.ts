import { createHmac,timingSafeEqual } from "node:crypto";
export function verifyCashfreeSignature(secret:string,timestamp:string,rawBody:string,signature:string){
  if(!secret||!timestamp||!signature)return false;
  const expected=createHmac("sha256",secret).update(timestamp+rawBody).digest();
  if(!/^[A-Za-z0-9+/]{43}=$/.test(signature))return false;
  const received=Buffer.from(signature,"base64");
  return received.length===expected.length && timingSafeEqual(received,expected);
}
