import { createClient } from "@supabase/supabase-js";

export default async function handler(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return response.status(405).json({ error: "Method tidak diizinkan" });
  }

  const allowedBuckets = [
    "bucket-akademik",
    "bucket-dosen",
    "bucket-materi",
    "bucket-administrasi",
    "bucket-arsip"
  ];
  const { bucketName } = request.body || {};
  if (!allowedBuckets.includes(bucketName)) {
    return response.status(400).json({ error: "Nama bucket tidak valid" });
  }

  const authorization = request.headers.authorization || "";
  const accessToken = authorization.replace(/^Bearer\s+/i, "");
  if (!accessToken) {
    return response.status(401).json({ error: "Login administrator diperlukan" });
  }

  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    return response.status(500).json({ error: "Konfigurasi server Supabase belum lengkap" });
  }

  const admin = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const { data: userData, error: userError } = await admin.auth.getUser(accessToken);
  if (userError || !userData?.user) {
    return response.status(401).json({ error: "Sesi tidak valid" });
  }
  if (userData.user.app_metadata?.role !== "admin") {
    return response.status(403).json({ error: "Akun bukan administrator" });
  }

  const { data: objects, error: listError } = await admin.storage
    .from(bucketName)
    .list("", { limit: 1000, sortBy: { column: "name", order: "asc" } });
  if (listError) {
    return response.status(500).json({ error: listError.message });
  }

  async function removeRecursive(prefix) {
    const { data, error } = await admin.storage
      .from(bucketName)
      .list(prefix, { limit: 1000 });
    if (error) throw error;

    const files = [];
    for (const item of data || []) {
      const path = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id) files.push(path);
      else await removeRecursive(path);
    }
    if (files.length) {
      const { error: removeError } = await admin.storage
        .from(bucketName)
        .remove(files);
      if (removeError) throw removeError;
    }
  }

  try {
    await removeRecursive("");
    const { error: deleteError } = await admin.storage.deleteBucket(bucketName);
    if (deleteError) throw deleteError;
    return response.status(200).json({ success: true });
  } catch (error) {
    return response.status(500).json({ error: error.message });
  }
}
