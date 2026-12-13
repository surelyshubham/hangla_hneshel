export function mayCreateSession(emailVerified:boolean,linkedStaff:boolean){return emailVerified||linkedStaff;}

export const registrationEmailKey = "hangla-registration-email";

export function checkoutReturnPath(value: unknown): string | undefined {
  if (value === "/account/library") return value;
  if (typeof value === "string" && /^\/checkout\/(issue|plan|popup)\/[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value)) {
    return value;
  }
}
