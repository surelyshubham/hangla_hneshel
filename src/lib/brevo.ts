import "server-only";
export function emailConfigured(){return process.env.ENABLE_CUSTOMER_REGISTRATION==="true" && Boolean(process.env.BREVO_API_KEY && process.env.BREVO_SENDER_EMAIL);}
export async function sendVerification(email:string,url:string){
  if(!emailConfigured())throw new Error("Email service is not configured");
  const result=await fetch("https://api.brevo.com/v3/smtp/email",{method:"POST",headers:{"api-key":process.env.BREVO_API_KEY!,"content-type":"application/json"},body:JSON.stringify({sender:{email:process.env.BREVO_SENDER_EMAIL!,name:"হ্যাংলা হেঁশেল"},to:[{email}],subject:"আপনার ইমেল যাচাই করুন",textContent:`আপনার ইমেল যাচাই করতে এই লিংক খুলুন: ${url}`})});
  if(!result.ok)throw new Error("Verification email could not be sent");
}

function bookingEmailSettings() {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const sender = process.env.BREVO_SENDER_EMAIL?.trim();
  return apiKey && sender ? { apiKey, sender } : null;
}

export function bookingEmailConfigured() {
  return bookingEmailSettings() !== null;
}

export function bookingAlertRecipient() {
  const email = process.env.BOOKING_ALERT_ADMIN_EMAIL?.trim() ?? "";
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
}

export async function sendBookingEmail(email: string, subject: string, textContent: string, sandbox: boolean) {
  const settings = bookingEmailSettings();
  if (!settings) {
    throw new Error("Booking email is unavailable");
  }
  const result = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST", signal: AbortSignal.timeout(7000),
    headers: { "api-key": settings.apiKey, "content-type": "application/json" },
    body: JSON.stringify({
      sender: { email: settings.sender, name: "হ্যাংলা হেঁশেল" },
      to: [{ email }], subject, textContent, ...(sandbox ? { headers: { "X-Sib-Sandbox": "drop" } } : {}),
    }),
  });
  if (!result.ok) throw new Error(`Booking email request failed (${result.status})`);
  const data = await result.json() as { messageId?: string };
  if (!data.messageId) throw new Error("Brevo did not return a message ID");
  return data.messageId;
}

export async function sendIssueReceiptEmail(orderId: string, email: string, subject: string, textContent: string, sandbox = process.env.ISSUE_RECEIPT_EMAIL_SANDBOX === "true") {
  const apiKey = process.env.BREVO_API_KEY;
  const sender = process.env.BREVO_SENDER_EMAIL;
  if (!apiKey || !sender) throw new Error("Receipt email is unavailable");
  const result = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST", signal: AbortSignal.timeout(7000),
    headers: { "api-key": apiKey, "content-type": "application/json" },
    body: JSON.stringify({
      sender: { email: sender, name: "হ্যাংলা হেঁশেল" },
      to: [{ email }], subject, textContent,
      headers: { idempotencyKey: orderId, ...(sandbox ? { "X-Sib-Sandbox": "drop" } : {}) },
    }),
  });
  const payload = await result.json();
  if (result.status === 400 && payload?.code === "duplicate_parameter") return null;
  if (!result.ok || typeof payload?.messageId !== "string") throw new Error(`Receipt email failed (${result.status})`);
  return payload.messageId;
}
