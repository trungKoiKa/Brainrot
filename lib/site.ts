/** Địa chỉ thật của trang, cho link chia sẻ và máy tìm kiếm. Vercel tự đặt biến này, gồm cả khi đổi tên miền. */
export const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";
