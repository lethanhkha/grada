"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ClipboardCheck,
  FileText,
  PenLine,
  RefreshCw,
  ShieldCheck,
  Shuffle,
} from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { GradaWordmark } from "@/components/ui/GradaWordmark";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Button } from "@/components/ui/Button";
import { PAPER_TRANSITION, TAB_SPRING } from "@/lib/motion";

type OmrState = "unanswered" | "answered" | "flagged";
type ShowcaseTab = "omr" | "essay";

const PRIMARY_LINK_CLASSES =
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded border border-accent-teal bg-accent-teal font-medium text-on-accent transition-[background-color,border-color,color,transform] duration-150 hover:bg-accent-teal-hover active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-teal focus-visible:ring-offset-1 focus-visible:ring-offset-paper-canvas";

const SECONDARY_LINK_CLASSES =
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded border border-paper-rule bg-paper-sheet font-medium text-ink-primary transition-[background-color,border-color,color,transform] duration-150 hover:border-paper-strong hover:bg-paper-stone/60 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-teal focus-visible:ring-offset-1 focus-visible:ring-offset-paper-canvas";

const INITIAL_OMR: OmrState[] = [
  "answered",
  "answered",
  "answered",
  "answered",
  "answered",
  "answered",
  "flagged",
  "answered",
  "answered",
  "answered",
  "answered",
  "flagged",
  "answered",
  "unanswered",
  "unanswered",
];

const OMR_STATE_LABEL: Record<OmrState, string> = {
  unanswered: "chưa tô",
  answered: "đã tô",
  flagged: "đánh dấu xem lại",
};

const OMR_STATE_CLASSES: Record<OmrState, string> = {
  unanswered:
    "border-paper-rule bg-paper-stone text-ink-secondary hover:border-paper-strong",
  answered: "border-accent-teal bg-accent-teal text-on-accent",
  flagged: "border-status-warn bg-status-warn-tint text-status-warn",
};

const NEXT_OMR_STATE: Record<OmrState, OmrState> = {
  unanswered: "answered",
  answered: "flagged",
  flagged: "unanswered",
};

const SHOWCASE_TABS: Array<{ id: ShowcaseTab; label: string }> = [
  { id: "omr", label: "Phiếu tô OMR" },
  { id: "essay", label: "Chấm tự luận bút đỏ" },
];

const TRUST_ITEMS = [
  { label: "Trộn đề tự động", icon: Shuffle },
  { label: "Phiếu tô OMR", icon: ClipboardCheck },
  { label: "Chấm tự luận bút đỏ", icon: PenLine },
];

const WORKFLOW_STEPS = [
  {
    code: "01",
    icon: FileText,
    title: "Soạn & nhập đề từ Word/KaTeX",
    description:
      "Dán hoặc tải file Word, chuẩn hóa công thức KaTeX, phân loại câu hỏi và trộn mã đề theo từng lượt làm bài.",
  },
  {
    code: "02",
    icon: ShieldCheck,
    title: "Phòng thi OMR tập trung & bảo mật",
    description:
      "Giấy thi tập trung, đồng hồ đếm ngược và phiếu tô OMR tự lưu; đáp án đúng không bao giờ rời khỏi máy chủ.",
  },
  {
    code: "03",
    icon: PenLine,
    title: "Chấm bút đỏ & thống kê CSV",
    description:
      "Chấm tự luận trực tiếp trên bài làm, ghi lời phê bút đỏ và xuất bảng điểm, phân bố điểm ra CSV.",
  },
];

const ROLE_CARDS = [
  {
    title: "Dành cho Giảng viên",
    description:
      "Gọn gàng từ khâu soạn đề đến khi trả kết quả, mọi thao tác đều nằm trên một mặt giấy.",
    points: [
      "Ngân hàng câu hỏi dùng chung và soạn đề có công thức KaTeX",
      "Trộn đề, giao bài theo lớp và theo dõi lượt làm bài",
      "Chấm tự luận bút đỏ, lưu lịch sử điểm và xuất CSV",
    ],
    ctaLabel: "Tạo tài khoản giảng viên",
    ctaVariant: "primary" as const,
  },
  {
    title: "Dành cho Học sinh",
    description:
      "Làm bài trên giao diện giấy thi tập trung, ít xao nhãng và luôn biết mình còn bao nhiêu thời gian.",
    points: [
      "Nhập mã lớp để nhận bài thi, làm bài trên giấy thi tập trung",
      "Phiếu tô OMR thân thiện, tự lưu khi mất mạng",
      "Xem điểm, nhận xét bút đỏ và tiến độ học tập của mình",
    ],
    ctaLabel: "Bắt đầu miễn phí",
    ctaVariant: "secondary" as const,
  },
];

export function LandingPageClient() {
  const [activeTab, setActiveTab] = React.useState<ShowcaseTab>("omr");
  const [omr, setOmr] = React.useState<OmrState[]>(INITIAL_OMR);

  const answeredCount = React.useMemo(
    () => omr.filter((state) => state === "answered").length,
    [omr]
  );
  const flaggedCount = React.useMemo(
    () => omr.filter((state) => state === "flagged").length,
    [omr]
  );

  const cycleOmr = (index: number) => {
    setOmr((prev) =>
      prev.map((state, i) => (i === index ? NEXT_OMR_STATE[state] : state))
    );
  };

  return (
    <div className="min-h-screen bg-paper-canvas text-ink-primary">
      <header className="sticky top-0 z-40 border-b border-paper-rule bg-paper-canvas">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <GradaWordmark href="/" />

          <nav
            aria-label="Điều hướng trang chủ"
            className="hidden items-center gap-7 text-sm text-ink-secondary md:flex"
          >
            <a href="#trai-nghiem" className="transition-colors hover:text-ink-primary">
              Trải nghiệm
            </a>
            <a href="#quy-trinh" className="transition-colors hover:text-ink-primary">
              Quy trình
            </a>
            <a href="#vai-tro" className="transition-colors hover:text-ink-primary">
              Vai trò
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle variant="icon" />
            <Link
              href="/login"
              className="hidden px-2 py-2 text-sm font-medium text-ink-secondary transition-colors hover:text-accent-teal sm:inline-flex"
            >
              Đăng nhập
            </Link>
            <Link
              href="/register"
              className={`${PRIMARY_LINK_CLASSES} min-h-9 px-3 py-1.5 text-xs sm:min-h-10 sm:px-4 sm:py-2 sm:text-sm`}
            >
              Bắt đầu miễn phí
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="paper-ruled-surface border-b border-paper-rule">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-12 lg:py-24">
            <m.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={PAPER_TRANSITION}
              className="lg:col-span-6"
            >
              <h1 className="font-editorial text-balance text-4xl font-semibold leading-[1.12] tracking-[-0.025em] text-ink-primary sm:text-5xl">
                Không gian thi cử &amp; chấm bài chuẩn mực như trang giấy thật.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-secondary">
                Grada gom soạn đề, trộn mã đề, phòng thi phiếu tô OMR và chấm tự
                luận bút đỏ vào một không gian học thuật liền mạch — dễ dùng cho
                giảng viên, yên tâm cho học sinh.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/register"
                  className={`${PRIMARY_LINK_CLASSES} min-h-11 px-5 py-2.5 text-sm`}
                >
                  Tạo tài khoản giảng viên
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </Link>
                <Link
                  href="/login"
                  className={`${SECONDARY_LINK_CLASSES} min-h-11 px-5 py-2.5 text-sm`}
                >
                  Tham gia bằng mã lớp
                </Link>
              </div>

              <ul className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-secondary sm:text-sm">
                {TRUST_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.label} className="inline-flex items-center gap-1.5">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          item.label === "Chấm tự luận bút đỏ"
                            ? "text-accent-red"
                            : "text-accent-teal"
                        }`}
                        strokeWidth={1.75}
                      />
                      <span>{item.label}</span>
                    </li>
                  );
                })}
              </ul>
            </m.div>

            <m.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...PAPER_TRANSITION, delay: 0.06 }}
              className="lg:col-span-6"
            >
              <div className="paper-plate relative p-3">
                <img
                  src="/brand/hero-editorial-desk.webp"
                  alt="Bàn thi học thuật Grada với phiếu tô OMR và bút máy chấm đỏ"
                  className="editorial-illustration aspect-[4/3] w-full rounded object-cover"
                />
                <div className="absolute bottom-5 right-5 max-w-[calc(100%-2.5rem)] rounded border border-paper-strong bg-paper-sheet px-3 py-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-mono-num text-sm font-medium text-accent-red sm:text-base">
                      9.25 / 10
                    </span>
                    <span
                      aria-hidden="true"
                      className="hidden h-4 w-px bg-paper-rule sm:block"
                    />
                    <span className="text-xs text-status-save sm:text-sm">
                      Đã lưu <span className="font-mono-num">40/40</span> câu
                    </span>
                  </div>
                </div>
              </div>
            </m.div>
          </div>
        </section>

        {/* Interactive Showcase */}
        <section
          id="trai-nghiem"
          className="scroll-mt-20 border-b border-paper-rule"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <h2 className="font-editorial text-3xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-4xl">
              Trải nghiệm chất giấy thi thật
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-secondary sm:text-base">
              Thử tô phiếu OMR và xem cách giảng viên chấm tự luận bằng bút đỏ
              ngay trên tờ bài làm.
            </p>

            <div
              role="tablist"
              aria-label="Trải nghiệm tương tác"
              className="mt-8 flex gap-6 border-b border-paper-rule"
            >
              {SHOWCASE_TABS.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`showcase-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls={`showcase-panel-${tab.id}`}
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative pb-3 text-sm font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-teal ${
                      active
                        ? "text-accent-teal"
                        : "text-ink-secondary hover:text-ink-primary"
                    }`}
                  >
                    {tab.label}
                    {active ? (
                      <m.span
                        layoutId="landing-showcase-tab-underline"
                        transition={TAB_SPRING}
                        className="absolute inset-x-0 bottom-0 h-0.5 bg-accent-teal"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <m.div
                key={activeTab}
                id={`showcase-panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`showcase-tab-${activeTab}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={PAPER_TRANSITION}
                className="mt-6 rounded border border-paper-rule bg-paper-canvas p-4 sm:p-6 md:p-8"
              >
                {activeTab === "omr" ? (
                  <div className="mx-auto w-full max-w-xl">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm font-medium text-ink-primary">
                        Phiếu trả lời trắc nghiệm
                      </p>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setOmr(INITIAL_OMR)}
                      >
                        <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                        Đặt lại phiếu
                      </Button>
                    </div>

                    <div
                      className="mt-6 grid w-fit grid-cols-5 gap-2 sm:gap-2.5 mx-auto"
                      aria-label="Lưới phiếu tô OMR 15 câu"
                    >
                      {omr.map((state, index) => (
                        <button
                          key={index}
                          type="button"
                          onClick={() => cycleOmr(index)}
                          title={`Câu ${index + 1}: ${OMR_STATE_LABEL[state]}`}
                          aria-label={`Câu ${index + 1}: ${OMR_STATE_LABEL[state]}`}
                          className={`inline-flex h-10 w-10 items-center justify-center rounded border font-mono-num text-sm font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-teal focus-visible:ring-offset-1 focus-visible:ring-offset-paper-canvas ${
                            OMR_STATE_CLASSES[state]
                          }`}
                        >
                          {index + 1}
                        </button>
                      ))}
                    </div>

                    <p className="mt-4 text-center text-xs text-ink-secondary">
                      Bấm vào từng ô để chuyển trạng thái: chưa tô → đã tô →
                      xem lại.
                    </p>

                    <div className="mt-5">
                      <div className="flex gap-1" aria-hidden="true">
                        {omr.map((state, index) => (
                          <span
                            key={index}
                            className={`h-1.5 flex-1 rounded-sm ${
                              state === "answered"
                                ? "bg-accent-teal"
                                : state === "flagged"
                                ? "bg-status-warn"
                                : "bg-paper-rule"
                            }`}
                          />
                        ))}
                      </div>
                      <div
                        className="mt-1 flex h-3 items-end justify-between border-b border-paper-strong"
                        aria-hidden="true"
                      >
                        {Array.from({ length: 16 }).map((_, index) => (
                          <span
                            key={index}
                            className={`w-px bg-paper-strong ${
                              index % 5 === 0 ? "h-3" : "h-1.5"
                            }`}
                          />
                        ))}
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
                        <p>
                          Đã tô{" "}
                          <span className="font-mono-num font-medium text-ink-primary">
                            {answeredCount}/15
                          </span>{" "}
                          câu · Xem lại{" "}
                          <span className="font-mono-num font-medium text-status-warn">
                            {flaggedCount}
                          </span>{" "}
                          câu
                        </p>
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 rounded-sm bg-status-save"
                          />
                          Tự động lưu
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-ink-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className="h-3 w-3 rounded-sm border border-paper-rule bg-paper-stone"
                        />
                        Chưa tô
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className="h-3 w-3 rounded-sm border border-accent-teal bg-accent-teal"
                        />
                        Đã tô
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className="h-3 w-3 rounded-sm border border-status-warn bg-status-warn-tint"
                        />
                        Xem lại
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div className="paper-margin-line rounded border border-paper-rule bg-paper-sheet p-5">
                      <div className="flex items-center justify-between gap-3 border-b border-paper-rule pb-3">
                        <span className="text-sm font-semibold text-ink-primary">
                          Câu 4 · Tự luận
                        </span>
                        <span className="font-mono-num text-xs text-ink-secondary">
                          2,00 điểm
                        </span>
                      </div>
                      <p className="mt-4 text-sm leading-[1.65] text-ink-primary">
                        Một vật khối lượng 2 kg chịu lực kéo 10 N theo phương
                        ngang. Bỏ qua ma sát. Tính gia tốc và quãng đường vật đi
                        được sau 3 s kể từ lúc bắt đầu chuyển động.
                      </p>
                      <div className="mt-4 border-t border-paper-rule pt-3">
                        <p className="text-xs font-medium text-ink-secondary">
                          Bài làm
                        </p>
                        <p className="mt-2 text-sm leading-[1.75] text-ink-primary">
                          Gia tốc của vật: a = F / m = 10 / 2 = 5 m/s².
                        </p>
                        <p className="mt-2 text-sm leading-[1.75] text-ink-primary">
                          Quãng đường sau 3 s: s = ½ · a · t² = ½ · 5 · 3² =
                          22,5 m.
                        </p>
                        <p className="mt-2 text-sm leading-[1.75] text-ink-primary">
                          Vậy sau 3 s vật đi được 22,5 m.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-4 rounded border border-paper-rule bg-paper-sheet p-5">
                      <div className="flex items-center gap-2 text-accent-red">
                        <PenLine className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                        <span className="text-sm font-semibold">
                          Chấm tự luận bút đỏ
                        </span>
                      </div>

                      <div>
                        <p className="text-xs font-medium text-ink-secondary">
                          Điểm câu 4
                        </p>
                        <div className="mt-1.5 flex items-center justify-between gap-3 rounded border border-paper-strong bg-paper-canvas px-3.5 py-2.5">
                          <span className="font-mono-num text-2xl font-medium text-accent-red">
                            1.75 / 2.00
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs text-status-save">
                            <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                            Đã lưu
                          </span>
                        </div>
                      </div>

                      <div className="rounded border border-accent-red/30 bg-accent-red-tint p-4">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-accent-red">
                          <PenLine className="h-3.5 w-3.5" strokeWidth={1.75} />
                          Lời phê trên bài
                        </p>
                        <p className="mt-2 text-sm leading-relaxed text-ink-primary">
                          Trình bày công thức rõ ràng, thay số chính xác. Em chú
                          ý ghi đơn vị ở kết quả cuối cùng.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </m.div>
            </AnimatePresence>
          </div>
        </section>

        {/* 3-Step Workflow */}
        <section id="quy-trinh" className="scroll-mt-20 border-b border-paper-rule">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <h2 className="font-editorial text-3xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-4xl">
              Ba bước từ đề bài đến bảng điểm
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-secondary sm:text-base">
              Một quy trình liền mạch, mỗi bước đều để lại dấu vết rõ ràng trên
              giấy thi.
            </p>

            <div className="mt-10 grid grid-cols-1 divide-y divide-paper-rule border-y border-paper-rule md:grid-cols-3 md:divide-x md:divide-y-0">
              {WORKFLOW_STEPS.map((step) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.code}
                    className="py-6 md:px-6 md:py-8 md:first:pl-0 md:last:pr-0"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono-num text-sm font-medium text-accent-teal">
                        {step.code}
                      </span>
                      <Icon
                        className="h-4 w-4 text-ink-muted"
                        strokeWidth={1.75}
                      />
                    </div>
                    <h3 className="mt-3 font-editorial text-xl font-semibold leading-snug tracking-[-0.015em] text-ink-primary">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                      {step.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Dual-Role Section */}
        <section id="vai-tro" className="scroll-mt-20 border-b border-paper-rule">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <h2 className="font-editorial text-3xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-4xl">
              Một nền tảng, hai vai trò rõ ràng
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-secondary sm:text-base">
              Giảng viên giữ quyền kiểm soát đề thi và chấm bài; học sinh tập
              trung trọn vẹn vào bài làm của mình.
            </p>

            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
              {ROLE_CARDS.map((card) => (
                <div
                  key={card.title}
                  className="editorial-accent-top flex flex-col rounded border border-paper-rule bg-paper-sheet p-6 sm:p-8"
                >
                  <h3 className="font-editorial text-2xl font-semibold tracking-[-0.015em] text-ink-primary">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                    {card.description}
                  </p>
                  <ul className="mt-5 flex-1 space-y-3 text-sm text-ink-primary">
                    {card.points.map((point) => (
                      <li key={point} className="flex items-start gap-2.5">
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0 text-accent-teal"
                          strokeWidth={1.75}
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-7">
                    <Link
                      href="/register"
                      className={`${
                        card.ctaVariant === "primary"
                          ? PRIMARY_LINK_CLASSES
                          : SECONDARY_LINK_CLASSES
                      } min-h-10 px-4 py-2 text-sm`}
                    >
                      {card.ctaLabel}
                      <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-paper-canvas">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between">
          <div>
            <GradaWordmark href="/" />
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-secondary">
              Không gian thi cử học thuật chỉn chu cho giảng viên và học sinh.
            </p>
          </div>
          <nav
            aria-label="Liên kết chân trang"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-secondary"
          >
            <Link href="/privacy" className="transition-colors hover:text-ink-primary">
              Chính sách Bảo mật
            </Link>
            <Link href="/terms" className="transition-colors hover:text-ink-primary">
              Điều khoản Sử dụng
            </Link>
            <Link href="/login" className="transition-colors hover:text-ink-primary">
              Đăng nhập
            </Link>
            <Link href="/register" className="transition-colors hover:text-ink-primary">
              Đăng ký
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
