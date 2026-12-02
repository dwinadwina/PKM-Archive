import { readFileSync } from "node:fs";

let catalog;

export function getCatalog() {
  if (catalog) return catalog;
  const read = (name) => JSON.parse(readFileSync(`data/${name}.json`, "utf8"));
  const universities = new Map(read("universitas").map(({ id, nama }) => [id, nama]));
  const { judul, metadata, perlu_verifikasi } = read("pkm_archive");
  const schemes = new Set();
  const stages = new Set();
  const years = {};
  const hasPimnasStage = (row) =>
    row.isPimnas;
  const rows = judul.map((record) => {
    const { tahun, bidang, ketua, tahap_tertinggi, pendanaan, timeline } = record;
    const campus = record.universitas || universities.get(record.universitas_id) || "Kampus belum tercatat";
    const supervisor = record.dosen_pembimbing || record.dospem || record.pembimbing;
    const row = {
      id: record.id, title: record.judul, year: tahun, scheme: bidang, campus, leader: ketua,
      supervisor, status: tahap_tertinggi, funding: record.pendanaan_rp ?? pendanaan?.nominal_rp,
      isPimnas: ["pimnas", "pemenang"].includes(tahap_tertinggi) || Boolean(timeline?.some(entry => entry.tahap === "pimnas")),
      teamAwards: record.hasil_pimnas || [],
      individualAwards: (record.penghargaan_individu || []).map(({ nama, penghargaan }) => ({ nama, penghargaan })),
    };
    schemes.add(bidang);
    stages.add(tahap_tertinggi);
    const group = years[tahun] ??= { count: 0, preview: [], pimnasPreview: [] };
    group.count++;
    if (group.preview.length < 3) {
      group.preview.push(row);
    }
    if (hasPimnasStage(row) && group.pimnasPreview.length < 3) {
      group.pimnasPreview.push(row);
    }
    return { row, search: `${row.title} ${campus} ${ketua || ""}`.toLowerCase() };
  }).sort((a, b) => b.row.year - a.row.year);
  const knownFunding = rows
    .map(({ row }) => row.funding)
    .filter((amount) => Number.isFinite(amount) && amount > 0);
  const fundingTotal = knownFunding.reduce((total, amount) => total + amount, 0);
  const yearsCovered = rows.map(({ row }) => row.year);
  const metrics = {
    titleCount: rows.length,
    pimnasCount: rows.filter(({ row }) => hasPimnasStage(row)).length,
    campusCount: new Set(rows.map(({ row }) => row.campus)
      .filter((campus) => campus !== "Kampus belum tercatat")).size,
    schemeCount: schemes.size,
    fundingCount: knownFunding.length,
    fundingTotal,
    fundingMissingCount: rows.length - knownFunding.length,
    verificationCount: perlu_verifikasi?.length ?? metadata?.jumlah_baris_perlu_verifikasi ?? 0,
    yearStart: Math.min(...yearsCovered),
    yearEnd: Math.max(...yearsCovered),
  };
  const summary = {
    total: rows.length, years, schemes: [...schemes].sort(), stages: [...stages].sort(),
    coverage: metadata?.cakupan_terbatas, metrics,
    landingPreview: Object.values(years).flatMap(({ preview }) => preview)
      .sort((a, b) => b.year - a.year),
    pimnasPreview: Object.values(years).flatMap(({ pimnasPreview }) => pimnasPreview)
      .sort((a, b) => b.year - a.year),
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
