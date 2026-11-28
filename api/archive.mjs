import { createRemoteJWKSet, jwtVerify } from "jose";
import { searchArchive } from "../server/archive.mjs";

const keys = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

export default async function archive(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  const reply = (status, body) => {
    res.statusCode = status;
    res.end(JSON.stringify(body));
  };
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return reply(405, { error: "Metode tidak tersedia." });
  }
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return reply(401, { error: "Masuk untuk melihat arsip." });
  const project = process.env.VITE_FIREBASE_PROJECT_ID;
  if (!project) return reply(503, { error: "Login kampus belum dikonfigurasi." });
  try {
    const { payload } = await jwtVerify(token, keys, {
      algorithms: ["RS256"], issuer: `https://securetoken.google.com/${project}`, audience: project,
      requiredClaims: ["exp", "iat", "auth_time", "sub"],
    });
    const now = Math.floor(Date.now() / 1000);
    if (!payload.sub || typeof payload.iat !== "number" || payload.iat > now ||
        typeof payload.auth_time !== "number" || payload.auth_time > now) {
      return reply(401, { error: "Sesi tidak valid. Silakan masuk kembali." });
    }
    if (payload.email_verified !== true || payload.firebase?.sign_in_provider !== "google.com" ||
        !/^[^@\s]+@apps\.ipb\.ac\.id$/i.test(payload.email || "")) {
      return reply(403, { error: "Gunakan akun Google @apps.ipb.ac.id yang terverifikasi." });
    }
  } catch {
    return reply(401, { error: "Verifikasi sesi gagal. Silakan coba kembali." });
  }
  return reply(200, searchArchive(new URL(req.url, "http://localhost").searchParams));
}
