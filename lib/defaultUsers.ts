export type RoleType = "specialist" | "management" | "support";

export interface SeedUser {
  username: string;
  displayUsername: string;
  aliases: string[];
  fullName: string;
  role: RoleType;
  title: string;
  avatarInitial: string;
  canChangePassword: boolean;
  mustChangePassword: boolean;
}

// Canonical staff directory seeded into SQLite `users` and `user_aliases` tables
export const SEED_USERS: SeedUser[] = [
  // 1. کارشناس حقوقی (Legal Specialists)
  {
    username: "a.sedigh",
    displayUsername: "a.sedigh",
    aliases: [],
    fullName: "آیگین صدیق",
    role: "specialist",
    title: "کارشناس حقوقی",
    avatarInitial: "ص",
    canChangePassword: true,
    mustChangePassword: true,
  },
  {
    username: "q.khodaei",
    displayUsername: "Q.Khodaei",
    aliases: ["q.khodayi", "Q.Khodayi"],
    fullName: "غزل خدائی",
    role: "specialist",
    title: "کارشناس حقوقی",
    avatarInitial: "خ",
    canChangePassword: true,
    mustChangePassword: true,
  },
  {
    username: "a.fazeli",
    displayUsername: "a.fazeli",
    aliases: [],
    fullName: "اسما فاضلی",
    role: "specialist",
    title: "کارشناس حقوقی",
    avatarInitial: "ف",
    canChangePassword: true,
    mustChangePassword: true,
  },
  {
    username: "a.haghighat",
    displayUsername: "A.Haghighat",
    aliases: ["a. haghighat", "A. Haghighat", "a_haghighat", "ahaghighat"],
    fullName: "امیرعلی حقیقت",
    role: "specialist",
    title: "کارشناس حقوقی",
    avatarInitial: "ح",
    canChangePassword: true,
    mustChangePassword: true,
  },

  // 2. بررسی و نظارت مدیریت (Management & Oversight)
  {
    username: "h.jaliliani",
    displayUsername: "H.Jaliliani",
    aliases: [],
    fullName: "حامد جلیلیانی",
    role: "management",
    title: "بررسی و نظارت مدیریت",
    avatarInitial: "ج",
    canChangePassword: true,
    mustChangePassword: true,
  },
  {
    username: "m.jafari",
    displayUsername: "M.Jafari",
    aliases: [],
    fullName: "مهدیه جعفری",
    role: "management",
    title: "بررسی و نظارت مدیریت",
    avatarInitial: "ج",
    canChangePassword: true,
    mustChangePassword: true,
  },
  {
    username: "h.ebadi",
    displayUsername: "H.Ebadi",
    aliases: [],
    fullName: "حامد عبادی",
    role: "management",
    title: "بررسی و نظارت مدیریت",
    avatarInitial: "ع",
    canChangePassword: true,
    mustChangePassword: true,
  },
  {
    username: "d.eskandari",
    displayUsername: "D.Eskandari",
    aliases: ["d. eskandari", "D. Eskandari"],
    fullName: "دریا اسکندری",
    role: "management",
    title: "بررسی و نظارت مدیریت",
    avatarInitial: "ا",
    canChangePassword: true,
    mustChangePassword: true,
  },
  {
    username: "s.maleki",
    displayUsername: "S.Maleki",
    aliases: [],
    fullName: "سعید ملکی",
    role: "management",
    title: "بررسی و نظارت مدیریت",
    avatarInitial: "م",
    canChangePassword: true,
    mustChangePassword: true,
  },
  {
    username: "r.yousefi",
    displayUsername: "R.Yousefi",
    aliases: [],
    fullName: "رضا یوسفی",
    role: "management",
    title: "بررسی و نظارت مدیریت",
    avatarInitial: "ی",
    canChangePassword: true,
    mustChangePassword: true,
  },
  {
    username: "s.rouzbehi",
    displayUsername: "S.Rouzbehi",
    aliases: [],
    fullName: "سبحان روزبهی",
    role: "management",
    title: "بررسی و نظارت مدیریت",
    avatarInitial: "ر",
    canChangePassword: true,
    mustChangePassword: true,
  },
  {
    username: "e.ghafarallahi",
    displayUsername: "E.Ghafarallahi",
    aliases: ["e. ghafarallahi", "E. Ghafarallahi", "e_ghafarallahi", "eghafarallahi"],
    fullName: "احسان غفراللهی",
    role: "management",
    title: "بررسی و نظارت مدیریت",
    avatarInitial: "غ",
    canChangePassword: true,
    mustChangePassword: true,
  },

  // 3. کارشناس پشتیبانی مشتریان (Support Agent)
  {
    username: "support agent",
    displayUsername: "support agent",
    aliases: ["support.agent", "support_agent", "supportagent", "Support Agent"],
    fullName: "کارشناس پشتیبانی مشتریان",
    role: "support",
    title: "کارشناس پشتیبانی (استعلام با شناسه ملی)",
    avatarInitial: "پ",
    canChangePassword: false,
    mustChangePassword: false,
  },
];
