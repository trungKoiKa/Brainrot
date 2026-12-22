import { CircleAlertIcon, XIcon } from "lucide-react";
import { Alert, AlertAction, AlertDescription } from "@/components/reui/alert";
import { Button } from "@/components/ui/button";

/** Hộp báo một thao tác chưa làm được (dùng chung mọi màn), có nút đóng. Câu lỗi tự nói đủ nên không cần tiêu đề. */
export function ErrorNotice({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <Alert variant="destructive" className="mb-4">
      <CircleAlertIcon aria-hidden="true" />
      <AlertDescription className="text-[0.9375rem] text-foreground">{message}</AlertDescription>
      <AlertAction>
        <Button variant="ghost" size="icon" onClick={onDismiss} aria-label="Đóng thông báo" className="size-10 max-md:size-11">
          <XIcon aria-hidden="true" />
        </Button>
      </AlertAction>
    </Alert>
  );
}
