import "server-only";
export function emailConfigured(){return process.env.ENABLE_CUSTOMER_REGISTRATION==="true" && Boolean(process.env.BREVO_API_KEY && process.env.BREVO_SENDER_EMAIL);}
export async function sendVerification(email:string,url:string){
  if(!emailConfigured())throw new Error("Email service is not configured");
  const result=await fetch("https://api.brevo.com/v3/smtp/email",{method:"POST",headers:{"api-key":process.env.BREVO_API_KEY!,"content-type":"application/json"},body:JSON.stringify({sender:{email:process.env.BREVO_SENDER_EMAIL!,name:"হ্যাংলা হেঁশেল"},to:[{email}],subject:"আপনার ইমেল যাচাই করুন",textContent:`আপনার ইমেল যাচাই করতে এই লিংক খুলুন: ${url}`})});
  if(!result.ok)throw new Error("Verification email could not be sent");
}
