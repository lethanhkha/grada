import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { GradaWordmark } from "@/components/ui/GradaWordmark";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { LEGAL_CONTACT_EMAIL, TERMS_VERSION } from "@/lib/legal";

export const metadata = {
  title: "Điều khoản Sử dụng — Grada",
  description: "Điều khoản sử dụng dịch vụ nền tảng thi trực tuyến Grada.",
};

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-paper-canvas px-4 py-10 text-ink-primary">
      <ThemeToggle variant="icon" className="fixed right-4 top-4 z-30" />

      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <GradaWordmark href="/" />
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-accent-teal hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Quay lại
          </Link>
        </div>

        <article className="rounded border border-paper-rule border-t-2 border-t-accent-teal bg-paper-sheet p-6 sm:p-10 space-y-6">
          <header className="border-b border-paper-rule pb-5">
            <div className="inline-flex items-center gap-1.5 rounded bg-accent-teal-tint px-2.5 py-1 text-xs font-medium text-accent-teal">
              <FileText className="h-3.5 w-3.5" />
              Phiên bản {TERMS_VERSION}
            </div>
            <h1 className="mt-3 font-editorial text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
              Điều khoản Sử dụng Dịch vụ
            </h1>
            <p className="mt-2 text-xs text-ink-secondary">
              Khi đăng ký tài khoản hoặc tham gia làm bài trên Grada, bạn xác nhận đã đọc, hiểu và
              đồng ý tuân thủ các điều khoản dưới đây.
            </p>
          </header>

          <section className="space-y-2 text-sm leading-relaxed text-ink-secondary">
            <h2 className="font-editorial text-lg font-semibold text-ink-primary">
              1. Phạm vi dịch vụ
            </h2>
            <p>
              Grada là nền tảng hỗ trợ giảng viên tạo ngân hàng câu hỏi, soạn đề, giao bài kiểm tra
              và chấm điểm; đồng thời hỗ trợ học sinh/sinh viên tham gia làm bài trực tuyến phục vụ
              mục đích học tập và đánh giá kiến thức.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-ink-secondary">
            <h2 className="font-editorial text-lg font-semibold text-ink-primary">
              2. Tài khoản &amp; Bảo mật đăng nhập
            </h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>Bạn chịu trách nhiệm bảo mật thông tin đăng nhập và mọi hoạt động phát sinh từ tài khoản của mình.</li>
              <li>Không chia sẻ tài khoản hoặc mạo danh giảng viên, học sinh khác.</li>
              <li>Vui lòng thông báo ngay cho quản trị viên nếu nghi ngờ tài khoản bị truy cập trái phép.</li>
            </ul>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-ink-secondary">
            <h2 className="font-editorial text-lg font-semibold text-ink-primary">
              3. Các hành vi bị nghiêm cấm
            </h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>Gian lận trong quá trình làm bài hoặc cố tình khai thác lỗi kỹ thuật để xem trước đáp án.</li>
              <li>Gửi yêu cầu tự động (bot/spam), tấn công từ chối dịch vụ (DDoS) hoặc quét lỗ hổng trái phép.</li>
              <li>Tải lên tệp độc hại, mã độc hoặc nội dung vi phạm pháp luật, thuần phong mỹ tục, bản quyền.</li>
            </ul>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-ink-secondary">
            <h2 className="font-editorial text-lg font-semibold text-ink-primary">
              4. Quyền sở hữu nội dung
            </h2>
            <p>
              Giảng viên giữ quyền sở hữu đối với ngân hàng câu hỏi và đề thi do mình tạo ra. Người
              dùng không được tự ý sao chép, phát tán đề thi ra ngoài phạm vi lớp học khi chưa có sự
              cho phép của giảng viên.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-ink-secondary">
            <h2 className="font-editorial text-lg font-semibold text-ink-primary">
              5. Tạm khóa &amp; Chấm dứt tài khoản
            </h2>
            <p>
              Quản trị viên có quyền tạm khóa hoặc vô hiệu hóa tài khoản vi phạm nghiêm trọng điều
              khoản sử dụng. Người dùng có quyền chủ động xóa tài khoản bất cứ lúc nào trong phần cài
              đặt Hồ sơ.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-ink-secondary">
            <h2 className="font-editorial text-lg font-semibold text-ink-primary">
              6. Luật áp dụng &amp; Liên hệ
            </h2>
            <p>
              Điều khoản này được điều chỉnh bởi pháp luật nước Cộng hòa Xã hội Chủ nghĩa Việt Nam.
              Mọi phản hồi xin liên hệ{" "}
              <a
                href={`mailto:${LEGAL_CONTACT_EMAIL}`}
                className="font-medium text-accent-teal hover:underline"
              >
                {LEGAL_CONTACT_EMAIL}
              </a>
              .
            </p>
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-paper-rule pt-4 text-xs text-ink-muted">
            <span>Grada — Nền tảng thi trực tuyến</span>
            <Link href="/privacy" className="font-medium text-accent-teal hover:underline">
              Xem Chính sách Bảo mật →
            </Link>
          </footer>
        </article>
      </div>
    </main>
  );
}
