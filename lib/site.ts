/** Địa chỉ thật của trang, cho link chia sẻ và máy tìm kiếm. Vercel tự đặt biến này, gồm cả khi đổi tên miền. */
export const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";

/** Email cho người dùng cần giúp, hiện công khai ở Quên mật khẩu, Đăng nhập, Quyền riêng tư. Để trống thì các chỗ đó không nhắc tới liên hệ. */
export const CONTACT_EMAIL: string = "ht.anh00411@gmail.com";
