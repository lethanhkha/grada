import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { GradaWordmark } from "@/components/ui/GradaWordmark";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { LEGAL_CONTACT_EMAIL, PRIVACY_POLICY_VERSION } from "@/lib/legal";

export const metadata = {
  title: "Chính sách Bảo mật — Grada",
  description: "Chính sách bảo mật và xử lý dữ liệu cá nhân của nền tảng thi trực tuyến Grada.",
};

export default function PrivacyPage() {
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
              <ShieldCheck className="h-3.5 w-3.5" />
              Phiên bản {PRIVACY_POLICY_VERSION}
            </div>
            <h1 className="mt-3 font-editorial text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
              Chính sách Bảo mật &amp; Xử lý Dữ liệu Cá nhân
            </h1>
            <p className="mt-2 text-xs text-ink-secondary">
              Áp dụng theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và Nghị định 356/2025/NĐ-CP
              của Việt Nam. Hệ thống phục vụ mục đích học tập, kiểm tra và đánh giá trực tuyến.
            </p>
          </header>

          <section className="space-y-2 text-sm leading-relaxed text-ink-secondary">
            <h2 className="font-editorial text-lg font-semibold text-ink-primary">
              1. Loại dữ liệu cá nhân thu thập
            </h2>
            <p>
              Grada chỉ thu thập <strong className="text-ink-primary">dữ liệu cá nhân cơ bản</strong>{" "}
              ở mức tối thiểu để vận hành tính năng lớp học và phòng thi:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Họ và tên hiển thị, địa chỉ email và vai trò tài khoản (Học sinh / Giảng viên).</li>
              <li>Thông tin lớp học, bài làm, lịch sử nộp bài, điểm số và nhận xét chấm bài.</li>
              <li>
                Thông tin kỹ thuật tối thiểu phục vụ bảo mật: địa chỉ IP (chống spam/DDoS), trình
                duyệt (User-Agent), thời điểm đồng ý chính sách và cookie phiên đăng nhập thiết yếu.
              </li>
            </ul>
            <p>
              Grada <strong className="text-ink-primary">không thu thập dữ liệu cá nhân nhạy cảm</strong>{" "}
              (như CCCD, dữ liệu sinh trắc học, thông tin sức khỏe, tài khoản ngân hàng hay định vị
              GPS).
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-ink-secondary">
            <h2 className="font-editorial text-lg font-semibold text-ink-primary">
              2. Mục đích xử lý dữ liệu
            </h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>Xác thực tài khoản, phân quyền truy cập và bảo vệ toàn vẹn kỳ thi.</li>
              <li>Lưu bài làm tự động (autosave), chấm điểm trắc nghiệm/tự luận và hiển thị kết quả.</li>
              <li>Gửi email xác minh tài khoản hoặc đặt lại mật khẩu khi người dùng yêu cầu.</li>
              <li>Phòng chống gian lận, lạm dụng và tấn công hệ thống (rate-limit, audit log).</li>
            </ul>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-ink-secondary">
            <h2 className="font-editorial text-lg font-semibold text-ink-primary">
              3. Cookie &amp; Lưu trữ cục bộ
            </h2>
            <p>
              Hệ thống chỉ sử dụng cookie thiết yếu để duy trì phiên đăng nhập (
              <code className="rounded bg-paper-canvas px-1 py-0.5 text-xs">better-auth</code>,{" "}
              <code className="rounded bg-paper-canvas px-1 py-0.5 text-xs">grada_guest_token</code>
              ) và <code className="rounded bg-paper-canvas px-1 py-0.5 text-xs">localStorage</code>{" "}
              để lưu giao diện Sáng/Tối cũng như bản nháp bài làm khi mất mạng tạm thời. Grada không
              sử dụng cookie quảng cáo hay theo dõi hành vi bên thứ ba.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-ink-secondary">
            <h2 className="font-editorial text-lg font-semibold text-ink-primary">
              4. Bảo mật &amp; Thời hạn lưu trữ
            </h2>
            <p>
              Mật khẩu được băm an toàn, kết nối mã hóa HTTPS, dữ liệu tách biệt theo quyền sở hữu.
              Dữ liệu tài khoản được lưu trữ trong thời gian người dùng sử dụng hệ thống cho đến khi
              người dùng chủ động xóa tài khoản hoặc gửi yêu cầu xóa. Phiên thi chế độ Khách có thể
              được dọn dẹp định kỳ sau khi kết thúc kỳ thi.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-ink-secondary">
            <h2 className="font-editorial text-lg font-semibold text-ink-primary">
              5. Quyền của chủ thể dữ liệu
            </h2>
            <p>Theo Điều 4 Luật 91/2025/QH15, bạn có đầy đủ 6 quyền đối với dữ liệu cá nhân:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Quyền được biết về hoạt động xử lý dữ liệu của mình.</li>
              <li>Quyền đồng ý, không đồng ý hoặc rút lại sự đồng ý bất cứ lúc nào.</li>
              <li>Quyền truy cập, xem và chỉnh sửa thông tin cá nhân trực tiếp trong mục Hồ sơ.</li>
              <li>
                Quyền yêu cầu xóa dữ liệu, hạn chế hoặc phản đối xử lý — bạn có thể{" "}
                <strong className="text-ink-primary">tự xóa tài khoản &amp; toàn bộ dữ liệu</strong>{" "}
                ngay trong cửa sổ Hồ sơ → Bảo mật.
              </li>
              <li>Quyền khiếu nại, khởi kiện và yêu cầu bảo vệ dữ liệu theo quy định pháp luật.</li>
            </ul>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-ink-secondary">
            <h2 className="font-editorial text-lg font-semibold text-ink-primary">
              6. Dữ liệu học sinh dưới 16 tuổi
            </h2>
            <p>
              Trường hợp người tham gia dưới 16 tuổi, việc đăng ký và cung cấp thông tin phải có sự
              đồng ý của cha, mẹ hoặc người giám hộ hợp pháp (và của cả người học từ đủ 7 tuổi trở
              lên) theo quy định pháp luật Việt Nam.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-ink-secondary">
            <h2 className="font-editorial text-lg font-semibold text-ink-primary">
              7. Liên hệ về dữ liệu cá nhân
            </h2>
            <p>
              Mọi câu hỏi, yêu cầu truy cập hoặc khiếu nại liên quan đến bảo vệ dữ liệu cá nhân vui
              lòng gửi về:{" "}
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
            <Link href="/terms" className="font-medium text-accent-teal hover:underline">
              Xem Điều khoản Sử dụng →
            </Link>
          </footer>
        </article>
      </div>
    </main>
  );
}
