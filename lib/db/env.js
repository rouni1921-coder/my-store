// الوصول إلى D1 داخل Cloudflare فقط
import { getCloudflareContext } from "@opennextjs/cloudflare";

export const useD1 = process.env.NEXT_PUBLIC_DB === "d1";
export const getDB = async () => (await getCloudflareContext({ async: true })).env.DB;
