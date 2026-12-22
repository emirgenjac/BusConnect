import { createHash } from "node:crypto";

export function hashDeviceToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
