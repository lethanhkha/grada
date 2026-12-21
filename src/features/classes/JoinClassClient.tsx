import Link from "next/link";
import { CheckCircle2, Clock, AlertCircle } from "lucide-react";
import { GradaWordmark } from "@/components/ui/GradaWordmark";
import { Button } from "@/components/ui/Button";

export function JoinClassClient({
  code,
  joinedClassName,
  pendingApproval,
  error,
}: {
  code: string;
  joinedClassName: string | null;
  pendingApproval: boolean;
  error: string | null;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF7F2] px-4">
      <div className="w-full max-w-md rounded border border-[#E4DDD0] bg-[#FFFDF9] p-6 text-center sm:p-8">
        <div className="mb-5 flex justify-center">
          <GradaWordmark href="/student" />
        </div>
        {error ? (
          <>
            <AlertCircle className="mx-auto h-8 w-8 text-[#B9382C]" />
            <h1 className="mt-3 font-editorial text-xl font-semibold text-[#1A1918]">
              Không thể vào lớp
            </h1>
            <p className="mt-2 text-sm text-[#57534E]">{error}</p>
          </>
        ) : pendingApproval ? (
          <>
            <Clock className="mx-auto h-8 w-8 text-[#B45309]" />
            <h1 className="mt-3 font-editorial text-xl font-semibold text-[#1A1918]">
              Đã gửi yêu cầu tham gia
            </h1>
            <p className="mt-2 text-sm text-[#57534E]">
              Lớp <strong>{joinedClassName}</strong> ({code}) yêu cầu giảng viên duyệt trước khi
              vào.
            </p>
          </>
        ) : (
          <>
            <CheckCircle2 className="mx-auto h-8 w-8 text-[#2D6A4F]" />
            <h1 className="mt-3 font-editorial text-xl font-semibold text-[#1A1918]">
              Tham gia lớp thành công
            </h1>
            <p className="mt-2 text-sm text-[#57534E]">
              Bạn đã là thành viên của lớp <strong>{joinedClassName}</strong>.
            </p>
          </>
        )}
        <div className="mt-6">
          <Link href="/student">
            <Button className="w-full">Về trang học sinh</Button>
          </Link>
        </div>
      </div>
    </main>
  );
}
