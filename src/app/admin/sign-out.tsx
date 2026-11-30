"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { PendingLabel } from "@/app/components/loading-indicator";
export default function SignOut() { const router = useRouter(); const [pending,setPending]=useState(false); const [error,setError]=useState(""); return <div><button className="admin-signout" disabled={pending} onClick={async()=>{setPending(true);setError("");try{const result=await authClient.signOut();if(result.error){setError("লগআউট করা যায়নি। আবার চেষ্টা করুন।");setPending(false);return;}router.push("/login");router.refresh();}catch{setError("লগআউট করা যায়নি। আবার চেষ্টা করুন।");setPending(false);}}}><PendingLabel pending={pending} label="লগআউট হচ্ছে…">লগআউট</PendingLabel></button>{error && <p role="alert" className="form-error">{error}</p>}</div>; }
