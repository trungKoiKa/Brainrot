import { CONTACT_EMAIL } from "@/lib/site";

/** Email liên hệ, bấm là mở ứng dụng thư. Chưa đặt địa chỉ thì không hiện gì, kể cả `before`. */
export const Contact = ({ before }: { before: string }) =>
  CONTACT_EMAIL ? (
    <>
      {" "}
      {before}{" "}
      <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold break-words text-primary underline underline-offset-4">
        {CONTACT_EMAIL}
      </a>
      .
    </>
  ) : null;
