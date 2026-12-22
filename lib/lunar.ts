// Âm lịch Việt Nam cho tờ lịch ở màn Hôm nay. Thuật toán thiên văn của Hồ Ngọc Đức (theo Meeus), tính theo giờ UTC+7 nên khác
// lịch Trung Quốc ở vài năm (2007, 2030). Không dùng Intl "chinese" vì nó tính theo giờ Bắc Kinh.

const TZ = 7;
const RAD = Math.PI / 180;
const INT = Math.floor;

/** Số ngày Julius của một ngày dương lịch. */
const julian = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000) + 2_440_588;

/** Ngày (Julius, giờ Việt Nam) của kỳ trăng mới thứ `k` kể từ 1/1/1900. */
function newMoon(k: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  let jd = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  jd += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * RAD);
  const M = (359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3) * RAD;
  const Mp = (306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3) * RAD;
  const F = (21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3) * RAD;
  let c = (0.1734 - 0.000393 * T) * Math.sin(M) + 0.0021 * Math.sin(2 * M);
  c += -0.4068 * Math.sin(Mp) + 0.0161 * Math.sin(2 * Mp) - 0.0004 * Math.sin(3 * Mp);
  c += 0.0104 * Math.sin(2 * F) - 0.0051 * Math.sin(M + Mp) - 0.0074 * Math.sin(M - Mp) + 0.0004 * Math.sin(2 * F + M);
  c += -0.0004 * Math.sin(2 * F - M) - 0.0006 * Math.sin(2 * F + Mp) + 0.001 * Math.sin(2 * F - Mp) + 0.0005 * Math.sin(2 * Mp + M);
  const dt = T < -11 ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3 : -0.000278 + 0.000265 * T + 0.000262 * T2;
  return INT(jd + c - dt + 0.5 + TZ / 24);
}

/** Mặt trời đang ở cung nào trong 12 cung (0 = từ xuân phân) lúc 0h giờ Việt Nam. */
function sunSector(jdn: number): number {
  const T = (jdn - 2451545.5 - TZ / 24) / 36525;
  const T2 = T * T;
  const M = (357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2) * RAD;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  const dl = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(M) + (0.019993 - 0.000101 * T) * Math.sin(2 * M) + 0.00029 * Math.sin(3 * M);
  const L = (L0 + dl) % 360;
  return INT((L < 0 ? L + 360 : L) / 30);
}

/** Ngày đầu tháng 11 âm (tháng chứa đông chí) của năm dương `year`. */
function month11(year: number): number {
  const k = INT((julian(`${year}-12-31`) - 2415021) / 29.530588853);
  const nm = newMoon(k);
  return sunSector(nm) >= 9 ? newMoon(k - 1) : nm;
}

/** Tháng nhuận đứng thứ mấy sau tháng 11: tháng đầu tiên không có trung khí. */
function leapOffset(a11: number): number {
  const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let i = 1;
  let last: number;
  let arc = sunSector(newMoon(k + i));
  do {
    last = arc;
    i++;
    arc = sunSector(newMoon(k + i));
  } while (arc !== last && i < 14);
  return i - 1;
}

export type LunarDay = { day: number; month: number; leap: boolean };

/** Ngày âm lịch của một ngày dương "YYYY-MM-DD". */
export function lunarOf(date: string): LunarDay {
  const year = Number(date.slice(0, 4));
  const jd = julian(date);
  const k = INT((jd - 2415021.076998695) / 29.530588853);
  let start = newMoon(k + 1);
  if (start > jd) start = newMoon(k);
  let a11 = month11(year);
  let b11: number;
  if (a11 >= start) {
    b11 = a11;
    a11 = month11(year - 1);
  } else {
    b11 = month11(year + 1);
  }
  const diff = INT((start - a11) / 29);
  let month = diff + 11;
  let leap = false;
  if (b11 - a11 > 365) {
    const at = leapOffset(a11);
    if (diff >= at) {
      month = diff + 10;
      leap = diff === at;
    }
  }
  return { day: jd - start + 1, month: month > 12 ? month - 12 : month, leap };
}

/** "14 tháng 11 âm lịch", "mùng 1 tháng Giêng âm lịch", "rằm tháng 7 âm lịch". */
export function lunarText(date: string): string {
  const { day, month, leap } = lunarOf(date);
  const d = day === 15 ? "Rằm" : day <= 10 ? `Mùng ${day}` : `${day}`;
  const m = month === 1 ? "Giêng" : month === 12 ? "Chạp" : `${month}`;
  return `${d} tháng ${m}${leap ? " nhuận" : ""} âm lịch`;
}
