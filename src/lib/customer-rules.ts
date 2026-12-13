export function mayCreateSession(emailVerified:boolean,linkedStaff:boolean){return emailVerified||linkedStaff;}

export function checkoutReturnPath(value: unknown): string | undefined {
  if (typeof value === "string" && /^\/checkout\/(issue|plan|popup)\/[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value)) {
    return value;
  }
}
