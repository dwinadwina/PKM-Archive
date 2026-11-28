import { readFileSync } from "node:fs";

let catalog;

export function getCatalog() {
  if (catalog) return catalog;
  const read = (name) => JSON.parse(readFileSync(`data/${name}.json`, "utf8"));
  const universities = new Map(read("universitas").map(({ id, nama }) => [id, nama]));
  const { judul, metadata } = read("pkm_archive");
  const schemes = new Set();
  const stages = new Set();
  const years = {};
  const rows = judul.map((record) => {
    const { tahun, bidang, ketua, tahap_tertinggi, pendanaan, timeline } = record;
    const campus = universities.get(record.universitas_id) || "Kampus belum tercatat";
    const row = {
      title: record.judul, year: tahun, scheme: bidang, campus, leader: ketua,
      status: tahap_tertinggi, funding: pendanaan?.nominal_rp, timeline,
    };
    schemes.add(bidang);
    stages.add(tahap_tertinggi);
    const group = years[tahun] ??= { count: 0, preview: [] };
    group.count++;
    if (group.preview.length < 3) {
      group.preview.push({ title: row.title, scheme: bidang, campus });
    }
    return { row, search: `${row.title} ${campus} ${ketua || ""}`.toLowerCase() };
  }).sort((a, b) => b.row.year - a.row.year);
  const summary = {
    total: rows.length, years, schemes: [...schemes].sort(), stages: [...stages].sort(),
    coverage: metadata.cakupan_terbatas,
  };
  catalog = { rows, summary };
  return catalog;
}

export function searchArchive(params) {
  const { rows } = getCatalog();
  const query = (params.get("q") || "").trim().toLowerCase();
  const year = params.get("year");
  const scheme = params.get("scheme");
  const status = params.get("status");
  const matches = rows.filter(({ row, search }) =>
    (!year || String(row.year) === year) && (!scheme || row.scheme === scheme)
    && (!status || row.status === status) && (!query || search.includes(query)));
  const size = 12;
  const pages = Math.max(1, Math.ceil(matches.length / size));
  const page = Math.max(1, Math.min(pages, Math.floor(Number(params.get("page"))) || 1));
  const start = (page - 1) * size;
  return { items: matches.slice(start, start + size).map(({ row }) => row), page, pages, total: matches.length };
}
