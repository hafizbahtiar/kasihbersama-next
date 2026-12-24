/**
 * Public holidays, typed by hand from the Cabinet Division's own PDFs, never
 * from blogs or calendar sites: https://www.kabinet.gov.my/hari-kelepasan-am/
 *
 * 2026: https://www.kabinet.gov.my/storage/2025/08/HKA-2026.pdf
 * 2027: https://www.kabinet.gov.my/storage/2026/08/HKA_2027.pdf
 *
 * They are published as PDFs alone, about August for the next year: add it then.
 * Neither says which days are replaced when one falls on a weekend.
 */
export type PublicHoliday = {
  date: string
  name: string
  /** Only in these states. Without either, everywhere. */
  only?: string[]
  except?: string[]
  /** "Tertakluk kepada perubahan" in the PDF. */
  tentative?: true
}

const NO_NEW_YEAR: string[] = [
  "Johor",
  "Kedah",
  "Kelantan",
  "Perlis",
  "Terengganu",
]
const WP: string[] = ["W.P. Kuala Lumpur", "W.P. Labuan", "W.P. Putrajaya"]
const ISRAK: string[] = ["Kedah", "Negeri Sembilan", "Perlis", "Terengganu"]
const THAIPUSAM: string[] = [
  "W.P. Kuala Lumpur",
  "W.P. Putrajaya",
  "Johor",
  "Negeri Sembilan",
  "Perak",
  "Pulau Pinang",
  "Selangor",
]
const NUZUL: string[] = [
  "W.P. Kuala Lumpur",
  "W.P. Labuan",
  "W.P. Putrajaya",
  "Kelantan",
  "Pahang",
  "Perak",
  "Perlis",
  "Pulau Pinang",
  "Selangor",
  "Terengganu",
]
const QURBAN_2: string[] = ["Kedah", "Kelantan", "Perlis", "Terengganu"]

export const PUBLIC_HOLIDAYS: Record<number, PublicHoliday[]> = {
  2026: [
    { date: "2026-01-01", name: "Tahun Baharu", except: NO_NEW_YEAR },
    {
      date: "2026-01-14",
      name: "Hari Keputeraan Yang di-Pertuan Besar Negeri Sembilan",
      only: ["Negeri Sembilan"],
    },
    { date: "2026-01-17", name: "Israk dan Mikraj", only: ISRAK },
    { date: "2026-02-01", name: "Hari Wilayah Persekutuan", only: WP },
    { date: "2026-02-01", name: "Hari Thaipusam", only: THAIPUSAM },
    { date: "2026-02-17", name: "Tahun Baharu Cina" },
    { date: "2026-02-18", name: "Tahun Baharu Cina (Hari Kedua)" },
    {
      date: "2026-02-19",
      name: "Awal Ramadan",
      only: ["Johor", "Kedah"],
      tentative: true,
    },
    {
      date: "2026-02-20",
      name: "Hari Pengisytiharan Tarikh Kemerdekaan",
      only: ["Melaka"],
    },
    {
      date: "2026-03-04",
      name: "Hari Ulang Tahun Pertabalan Sultan Terengganu",
      only: ["Terengganu"],
    },
    { date: "2026-03-07", name: "Hari Nuzul Al-Quran", only: NUZUL },
    { date: "2026-03-21", name: "Hari Raya Puasa", tentative: true },
    {
      date: "2026-03-22",
      name: "Hari Raya Puasa (Hari Kedua)",
      tentative: true,
    },
    {
      date: "2026-03-23",
      name: "Hari Keputeraan Sultan Johor",
      only: ["Johor"],
    },
    {
      date: "2026-03-23",
      name: "Hari Raya Puasa (Hari Ketiga)",
      only: ["Melaka"],
    },
    {
      date: "2026-03-30",
      name: "Hari Jadi Yang di-Pertua Negeri Sabah",
      only: ["Sabah"],
    },
    { date: "2026-04-03", name: "Good Friday", only: ["Sabah", "Sarawak"] },
    {
      date: "2026-04-26",
      name: "Hari Keputeraan Sultan Terengganu",
      only: ["Terengganu"],
    },
    { date: "2026-05-01", name: "Hari Pekerja" },
    {
      date: "2026-05-17",
      name: "Hari Ulang Tahun Keputeraan Raja Perlis",
      only: ["Perlis"],
    },
    {
      date: "2026-05-22",
      name: "Hari Hol Almarhum Sultan Ahmad Shah Al-Musta'in Billah ibni Almarhum Sultan Abu Bakar",
      only: ["Pahang"],
    },
    {
      date: "2026-05-26",
      name: "Hari Arafah",
      only: ["Kelantan", "Terengganu"],
    },
    { date: "2026-05-27", name: "Hari Raya Qurban", tentative: true },
    {
      date: "2026-05-28",
      name: "Hari Raya Qurban (Hari Kedua)",
      only: QURBAN_2,
      tentative: true,
    },
    {
      date: "2026-05-30",
      name: "Pesta Kaamatan (Pesta Menuai)",
      only: ["W.P. Labuan", "Sabah"],
    },
    { date: "2026-05-31", name: "Hari Wesak" },
    {
      date: "2026-05-31",
      name: "Pesta Kaamatan (Pesta Menuai)",
      only: ["W.P. Labuan", "Sabah"],
    },
    {
      date: "2026-06-01",
      name: "Hari Keputeraan Rasmi Seri Paduka Baginda Yang di-Pertuan Agong",
    },
    {
      date: "2026-06-01",
      name: "Perayaan Hari Gawai Dayak",
      only: ["Sarawak"],
    },
    {
      date: "2026-06-02",
      name: "Perayaan Hari Gawai Dayak",
      only: ["Sarawak"],
    },
    { date: "2026-06-17", name: "Awal Muharam (Maal Hijrah)" },
    {
      date: "2026-06-21",
      name: "Hari Keputeraan Sultan Kedah",
      only: ["Kedah"],
    },
    {
      date: "2026-07-07",
      name: "Hari Ulang Tahun Perisytiharan Tapak Warisan Dunia",
      only: ["Pulau Pinang"],
    },
    {
      date: "2026-07-11",
      name: "Hari Jadi Yang di-Pertua Negeri Pulau Pinang",
      only: ["Pulau Pinang"],
    },
    {
      date: "2026-07-21",
      name: "Hari Hol Almarhum Sultan Iskandar",
      only: ["Johor"],
    },
    { date: "2026-07-22", name: "Hari Kemerdekaan Sarawak", only: ["Sarawak"] },
    {
      date: "2026-07-31",
      name: "Hari Keputeraan Sultan Pahang",
      only: ["Pahang"],
    },
    {
      date: "2026-08-24",
      name: "Hari Jadi Yang di-Pertua Negeri Melaka",
      only: ["Melaka"],
    },
    {
      date: "2026-08-25",
      name: "Hari Keputeraan Nabi Muhammad S.A.W. (Maulidur Rasul)",
    },
    { date: "2026-08-31", name: "Hari Kebangsaan" },
    { date: "2026-09-16", name: "Hari Malaysia" },
    {
      date: "2026-09-29",
      name: "Hari Keputeraan Sultan Kelantan",
      only: ["Kelantan"],
    },
    {
      date: "2026-09-30",
      name: "Hari Keputeraan Sultan Kelantan",
      only: ["Kelantan"],
    },
    {
      date: "2026-10-10",
      name: "Hari Jadi Yang di-Pertua Negeri Sarawak",
      only: ["Sarawak"],
    },
    {
      date: "2026-11-06",
      name: "Hari Keputeraan Sultan Perak",
      only: ["Perak"],
    },
    {
      date: "2026-11-08",
      name: "Hari Deepavali",
      except: ["Sarawak"],
      tentative: true,
    },
    {
      date: "2026-12-11",
      name: "Hari Keputeraan Sultan Selangor",
      only: ["Selangor"],
    },
    { date: "2026-12-24", name: "Christmas Eve", only: ["Sabah"] },
    { date: "2026-12-25", name: "Hari Krismas" },
  ],
  2027: [
    { date: "2027-01-01", name: "Tahun Baharu", except: NO_NEW_YEAR },
    { date: "2027-01-06", name: "Israk dan Mikraj", only: ISRAK },
    {
      date: "2027-01-14",
      name: "Hari Keputeraan Yang di-Pertuan Besar Negeri Sembilan",
      only: ["Negeri Sembilan"],
    },
    { date: "2027-01-22", name: "Hari Thaipusam", only: THAIPUSAM },
    { date: "2027-02-01", name: "Hari Wilayah Persekutuan", only: WP },
    { date: "2027-02-06", name: "Tahun Baharu Cina" },
    { date: "2027-02-07", name: "Tahun Baharu Cina (Hari Kedua)" },
    {
      date: "2027-02-08",
      name: "Awal Ramadan",
      only: ["Johor", "Kedah"],
      tentative: true,
    },
    {
      date: "2027-02-20",
      name: "Hari Pengisytiharan Tarikh Kemerdekaan",
      only: ["Melaka"],
    },
    { date: "2027-02-24", name: "Hari Nuzul Al-Quran", only: NUZUL },
    {
      date: "2027-03-04",
      name: "Hari Ulang Tahun Pertabalan Sultan Terengganu",
      only: ["Terengganu"],
    },
    { date: "2027-03-10", name: "Hari Raya Puasa", tentative: true },
    {
      date: "2027-03-11",
      name: "Hari Raya Puasa (Hari Kedua)",
      tentative: true,
    },
    {
      date: "2027-03-12",
      name: "Hari Raya Puasa (Hari Ketiga)",
      only: ["Melaka"],
    },
    {
      date: "2027-03-23",
      name: "Hari Keputeraan Sultan Johor",
      only: ["Johor"],
    },
    { date: "2027-03-26", name: "Good Friday", only: ["Sabah", "Sarawak"] },
    {
      date: "2027-03-30",
      name: "Hari Jadi Yang di-Pertua Negeri Sabah",
      only: ["Sabah"],
    },
    {
      date: "2027-04-26",
      name: "Hari Keputeraan Sultan Terengganu",
      only: ["Terengganu"],
    },
    { date: "2027-05-01", name: "Hari Pekerja" },
    {
      date: "2027-05-16",
      name: "Hari Arafah",
      only: ["Kelantan", "Terengganu"],
    },
    { date: "2027-05-17", name: "Hari Raya Qurban", tentative: true },
    {
      date: "2027-05-17",
      name: "Hari Ulang Tahun Keputeraan Raja Perlis",
      only: ["Perlis"],
    },
    {
      date: "2027-05-18",
      name: "Hari Raya Qurban (Hari Kedua)",
      only: QURBAN_2,
      tentative: true,
    },
    { date: "2027-05-20", name: "Hari Wesak" },
    {
      date: "2027-05-22",
      name: "Hari Hol Almarhum Sultan Ahmad Shah Al-Musta'in Billah ibni Almarhum Sultan Abu Bakar",
      only: ["Pahang"],
    },
    {
      date: "2027-05-30",
      name: "Pesta Kaamatan (Pesta Menuai)",
      only: ["W.P. Labuan", "Sabah"],
    },
    {
      date: "2027-05-31",
      name: "Pesta Kaamatan (Pesta Menuai)",
      only: ["W.P. Labuan", "Sabah"],
    },
    {
      date: "2027-06-01",
      name: "Perayaan Hari Gawai Dayak",
      only: ["Sarawak"],
    },
    {
      date: "2027-06-02",
      name: "Perayaan Hari Gawai Dayak",
      only: ["Sarawak"],
    },
    { date: "2027-06-06", name: "Awal Muharam (Maal Hijrah)" },
    {
      date: "2027-06-07",
      name: "Hari Keputeraan Rasmi Seri Paduka Baginda Yang di-Pertuan Agong",
    },
    {
      date: "2027-06-20",
      name: "Hari Keputeraan Sultan Kedah",
      only: ["Kedah"],
    },
    {
      date: "2027-07-07",
      name: "Hari Ulang Tahun Perisytiharan Tapak Warisan Dunia",
      only: ["Pulau Pinang"],
    },
    {
      date: "2027-07-10",
      name: "Hari Jadi Yang di-Pertua Negeri Pulau Pinang",
      only: ["Pulau Pinang"],
    },
    {
      date: "2027-07-11",
      name: "Hari Hol Almarhum Sultan Iskandar",
      only: ["Johor"],
    },
    { date: "2027-07-22", name: "Hari Kemerdekaan Sarawak", only: ["Sarawak"] },
    {
      date: "2027-07-30",
      name: "Hari Keputeraan Sultan Pahang",
      only: ["Pahang"],
    },
    {
      date: "2027-08-15",
      name: "Hari Keputeraan Nabi Muhammad S.A.W. (Maulidur Rasul)",
    },
    {
      date: "2027-08-24",
      name: "Hari Jadi Yang di-Pertua Negeri Melaka",
      only: ["Melaka"],
    },
    { date: "2027-08-31", name: "Hari Kebangsaan" },
    { date: "2027-09-16", name: "Hari Malaysia" },
    {
      date: "2027-09-29",
      name: "Hari Keputeraan Sultan Kelantan",
      only: ["Kelantan"],
    },
    {
      date: "2027-09-30",
      name: "Hari Keputeraan Sultan Kelantan",
      only: ["Kelantan"],
    },
    {
      date: "2027-10-09",
      name: "Hari Jadi Yang di-Pertua Negeri Sarawak",
      only: ["Sarawak"],
    },
    {
      date: "2027-10-28",
      name: "Hari Deepavali",
      except: ["Sarawak"],
      tentative: true,
    },
    {
      date: "2027-11-05",
      name: "Hari Keputeraan Sultan Perak",
      only: ["Perak"],
    },
    {
      date: "2027-12-11",
      name: "Hari Keputeraan Sultan Selangor",
      only: ["Selangor"],
    },
    { date: "2027-12-24", name: "Christmas Eve", only: ["Sabah"] },
    { date: "2027-12-25", name: "Hari Krismas" },
    { date: "2027-12-26", name: "Israk dan Mikraj", only: ISRAK },
  ],
}
