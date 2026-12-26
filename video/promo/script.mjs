// What the five videos show. Only what the app does today: the same rule
// as for the website. `title` is what is read on screen, for `seconds`.
// `shots` are pictures from capture.mjs, in turn; `|` breaks a title.
/**
 * Where the camera looks in each picture: across, down, and how close. At 1.25
 * from the right, the menu is just out of sight and no word is cut. A phone is
 * always shown whole.
 */
const page = (down) => [1, down, 1.25]
export const VIEWS = {
  wide: {
    bell: [1, 0, 1.65],
    members: page(0.3),
    circle: page(0.5),
    free: page(0.7),
    taken: page(1),
    unpaid: page(0.3),
    pay: [0.5, 0.5, 1.6],
    paid: page(1),
    month: page(0.5),
    january: page(0.5),
    week: page(0.4),
    event: [1, 1, 1.6],
    vehicles: page(0.2),
    services: page(0.3),
    sharing: page(0.2),
    photo: [1, 0, 1.6],
    scan: [0.5, 0.5, 1.4],
    read: [1, 0.5, 1.6],
    spent: page(0.2),
  },
  tall: {},
}

export const VIDEOS = [
  {
    id: "1-keluarga",
    music: { bpm: 96, key: 0, chords: [0, 5, 3, 4], seed: 3 },
    scenes: [
      {
        seconds: 4.41,
        lines: ["Siapa bayar bil?", "Siapa ambil anak?", "Bila kenduri?"],
      },
      {
        seconds: 4.81,
        title: "Semua hal keluarga,|satu tempat.",
        shots: ["home"],
      },
      {
        seconds: 6.53,
        title: "Hanya yang anda jemput|boleh melihatnya.",
        shots: ["members"],
      },
      {
        seconds: 4.92,
        title: "Semua tahu|siapa buat apa.",
        shots: ["circle"],
      },
    ],
  },
  {
    id: "2-bil-dan-tugasan",
    music: { bpm: 104, key: 2, chords: [0, 3, 5, 4], seed: 8 },
    scenes: [
      {
        seconds: 4.67,
        lines: ["“Eh, ingatkan", "kau dah bayar?”"],
      },
      {
        seconds: 4.35,
        title: "Diingatkan|seminggu lebih awal.",
        shots: ["home", "bell"],
      },
      {
        seconds: 5.0,
        title: "Tekan “Saya buat”.|Semua tahu.",
        shots: ["free", "taken"],
      },
      {
        seconds: 6.46,
        title: "Sudah bayar?|Rekod sekali.",
        shots: ["unpaid", "pay", "paid"],
      },
    ],
  },
  {
    id: "3-kalendar",
    music: { bpm: 92, key: 5, chords: [0, 4, 5, 3], seed: 5 },
    scenes: [
      {
        seconds: 5.49,
        lines: ["Kenduri.", "Buka sekolah.", "Percutian."],
      },
      {
        seconds: 6.12,
        title: "Semua circle anda,|satu kalendar.",
        shots: ["month", "january"],
      },
      {
        seconds: 6.01,
        title: "Cuti umum|sudah ada.",
        shots: ["january", "week"],
      },
      {
        seconds: 5.65,
        title: "Tambah sekali,|pilih siapa nampak.",
        shots: ["week", "event"],
      },
    ],
  },
  {
    id: "4-resit",
    music: { bpm: 108, key: 7, chords: [5, 3, 0, 4], seed: 13 },
    scenes: [
      {
        seconds: 3.08,
        lines: ["Hujung bulan.", "Duit habis", "ke mana?"],
      },
      {
        seconds: 4.01,
        title: "Ambil gambar resit.|AI isikan borang.",
        shots: ["photo", "scan"],
      },
      {
        seconds: 6.46,
        title: "Anda semak,|kemudian simpan.",
        shots: ["read"],
      },
      {
        seconds: 4.18,
        title: "Jumlah setiap bulan,|mengikut jenis.",
        shots: ["spent"],
      },
    ],
  },
  {
    id: "5-kenderaan",
    music: { bpm: 100, key: 9, chords: [0, 5, 1, 4], seed: 21 },
    scenes: [
      {
        seconds: 3.73,
        lines: ["Cukai jalan", "tamat bila?", "Servis terakhir?"],
      },
      {
        seconds: 4.99,
        title: "Semua tarikh penting|kenderaan anda.",
        shots: ["vehicles"],
      },
      {
        seconds: 5.55,
        title: "Bengkel, kos, meter.|Semua direkod.",
        shots: ["services"],
      },
      {
        seconds: 5.31,
        title: "Anda pilih|siapa boleh nampak.",
        shots: ["sharing"],
      },
      {
        seconds: 4.88,
        title: "Diingatkan|30 hari lebih awal.",
        shots: ["bell"],
      },
    ],
  },
]
