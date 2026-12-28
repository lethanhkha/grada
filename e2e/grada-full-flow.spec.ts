import {
  expect,
  test,
  type BrowserContext,
  type Page,
} from "@playwright/test";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const PASSWORD = "GradaE2E!2026";

const MCQ_PROMPT = "Câu hỏi trắc nghiệm E2E: chọn phương án đúng.";
const MCQ_CORRECT_TEXT = "Phương án đúng E2E";
const MCQ_WRONG_A = "Phương án nhiễu A";
const MCQ_WRONG_B = "Phương án nhiễu B";
const ESSAY_PROMPT = "Câu hỏi tự luận E2E: trình bày ngắn gọn.";
const ESSAY_ANSWER = "Bài làm tự luận E2E: nêu luận điểm và kết luận rõ ràng.";
const FEEDBACK_TEXT = "Lời phê E2E: trình bày tốt, lập luận mạch lạc.";

type AccountRole = "Giảng viên" | "Học sinh";

type StudentExamDto = {
  attemptId: string;
  isPreview?: boolean;
  questions: Array<{
    id: string;
    type: string;
    contentHtml: string;
    points: number;
    choices: Array<{ id: string; content: string }>;
    savedAnswer: {
      selectedChoiceIds: string[];
      essayText: string | null;
      flagged: boolean;
    };
  }>;
};

type SubmissionsResponse = {
  assignment: {
    id: string;
    title: string;
    attempts: Array<{
      id: string;
      status: string;
      autoScore: number | null;
      manualScore: number | null;
      totalScore: number | null;
      student: { id: string; name: string; email: string };
    }>;
    revision: { questions: Array<{ id: string; type: string }> };
  };
};

type StatisticsResponse = {
  statistics: {
    totalAttempts: number;
    submittedCount: number;
    uniqueSubmittedCount: number;
    totalStudents: number;
  };
};

type StudentResultResponse = {
  result: {
    status: string;
    autoScore: number;
    manualScore: number | null;
    totalScore: number;
    canViewCorrectAnswers: boolean;
  };
};

function watchConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  return errors;
}

function isExpectedOfflineNetworkNoise(text: string): boolean {
  return /net::ERR_|Failed to fetch/i.test(text);
}

function collectObjectKeys(value: unknown, acc = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) collectObjectKeys(item, acc);
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      acc.add(key);
      collectObjectKeys(child, acc);
    }
  }
  return acc;
}

async function getJson<T>(page: Page, url: string): Promise<T> {
  const res = await page.request.get(url);
  expect(res.status(), `GET ${url} phải trả 200`).toBe(200);
  return (await res.json()) as T;
}

async function registerAccount(
  page: Page,
  role: AccountRole,
  name: string,
  email: string,
  expectedPath: RegExp
): Promise<void> {
  await page.goto("/register");
  await expect(page.getByRole("button", { name: "Tạo tài khoản", exact: true })).toBeVisible();

  await page.getByRole("button", { name: role, exact: true }).click();
  await page.getByLabel("Họ và tên").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill(PASSWORD);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Tạo tài khoản", exact: true }).click();

  await expect(page).toHaveURL(expectedPath);
}

async function waitForExamRoom(page: Page): Promise<void> {
  await expect(page.locator("#exam-q-0")).toBeVisible();
  await expect(page.locator("#exam-q-1")).toBeVisible();
}

async function submitExam(page: Page, attemptId: string): Promise<void> {
  await page.getByRole("button", { name: "Nộp bài", exact: true }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Xác nhận nộp bài" })).toBeVisible();
  await dialog.getByRole("button", { name: "Xác nhận nộp bài", exact: true }).click();

  await expect(page).toHaveURL(new RegExp(`/student/results/${attemptId}$`));
}

test("luồng đầy đủ Giảng viên → Học sinh → Khách → Chấm tự luận → Thống kê & CSV (TC-26/28/41)", async ({
  page,
  browser,
  request,
}, testInfo) => {
  test.setTimeout(120_000);

  let healthOk = false;
  try {
    const healthRes = await request.get("/api/v1/health");
    if (healthRes.ok()) {
      const health = (await healthRes.json()) as { status?: string; db?: string };
      healthOk = health.status === "ok" && health.db === "ok";
    }
  } catch {
    healthOk = false;
  }
  test.skip(
    !healthOk,
    "Máy chủ Grada hoặc PostgreSQL/Redis chưa sẵn sàng — bỏ qua luồng E2E đầy đủ."
  );
  if (!healthOk) return;

  const stamp = `${Date.now()}-${testInfo.project.name}`;
  const teacherName = `Giảng viên E2E ${stamp}`;
  const teacherEmail = `e2e-teacher-${stamp}@grada.test`;
  const studentName = `Học sinh E2E ${stamp}`;
  const studentEmail = `e2e-student-${stamp}@grada.test`;
  const guestName = `Khách E2E ${stamp}`;

  const className = `Lớp E2E ${stamp}`;
  const examTitle = `Đề E2E ${stamp}`;
  const assignmentTitle = `Bài giao E2E ${stamp}`;
  const secretExplanation = `GIẢI_THÍCH_BÍ_MẬT_E2E_${stamp}`;

  const viewport = page.viewportSize() ?? { width: 1280, height: 800 };
  let studentContext: BrowserContext | undefined;
  let guestContext: BrowserContext | undefined;

  const teacherConsoleErrors = watchConsoleErrors(page);

  try {
    // 1. Giảng viên đăng ký tài khoản mới
    await registerAccount(page, "Giảng viên", teacherName, teacherEmail, /\/teacher\/?$/);
    await expect(
      page.getByRole("heading", { name: "Tổng quan học vụ", exact: true })
    ).toBeVisible();

    // 2. Tạo lớp học qua UI
    await page.getByRole("button", { name: "Tạo lớp học", exact: true }).click();
    const classDialog = page.getByRole("dialog");
    await expect(classDialog.getByRole("heading", { name: "Tạo lớp học mới" })).toBeVisible();
    await classDialog.getByLabel("Tên lớp học").fill(className);

    const [createClassRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().endsWith("/api/v1/classes") && res.request().method() === "POST"
      ),
      classDialog.getByRole("button", { name: "Tạo lớp", exact: true }).click(),
    ]);
    expect(createClassRes.status()).toBe(201);
    await expect(classDialog).toBeHidden();

    const classesData = await getJson<{
      classes: Array<{ id: string; name: string; joinCode: string }>;
    }>(page, "/api/v1/classes");
    const createdClass = classesData.classes.find((cls) => cls.name === className);
    if (!createdClass) throw new Error("Không tìm thấy lớp học E2E vừa tạo.");
    const { id: classId, joinCode } = createdClass;

    await expect(
      page.locator("code", { hasText: joinCode }).filter({ visible: true }).first()
    ).toBeVisible();

    // 3. Soạn & xuất bản đề thi gồm 1 trắc nghiệm + 1 tự luận
    const composeRes = await page.request.post("/api/v1/exams/compose", {
      data: {
        title: examTitle,
        description: "Đề thi E2E kiểm thử luồng đầy đủ Grada.",
        shuffleQuestions: false,
        shuffleChoices: false,
        publishNow: true,
        questions: [
          {
            type: "SINGLE_CHOICE",
            topic: "E2E",
            difficulty: "EASY",
            contentHtml: `<p>${MCQ_PROMPT}</p>`,
            explanation: `<p>${secretExplanation}</p>`,
            points: 5,
            choices: [
              { content: MCQ_WRONG_A, isCorrect: false },
              { content: MCQ_CORRECT_TEXT, isCorrect: true },
              { content: MCQ_WRONG_B, isCorrect: false },
            ],
          },
          {
            type: "ESSAY",
            topic: "E2E",
            difficulty: "MEDIUM",
            contentHtml: `<p>${ESSAY_PROMPT}</p>`,
            points: 5,
            choices: [],
          },
        ],
      },
    });
    expect(composeRes.status()).toBe(201);
    const composed = (await composeRes.json()) as {
      exam: { id: string; title: string };
      revision: { id: string } | null;
    };
    if (!composed.revision) throw new Error("Đề thi E2E chưa được xuất bản phiên bản.");
    const revisionId = composed.revision.id;

    // 4. Giao bài cho lớp kèm link công khai cho khách
    await page.goto("/teacher/exams");
    await expect(
      page.getByText(examTitle, { exact: true }).filter({ visible: true }).first()
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Giao lớp", exact: true })
      .filter({ visible: true })
      .click();

    const assignDialog = page.getByRole("dialog");
    await expect(
      assignDialog.getByRole("heading", { name: "Giao bài kiểm tra cho lớp" })
    ).toBeVisible();

    await assignDialog.locator("select").nth(0).selectOption(classId);
    await assignDialog.getByLabel("Tên bài thi hiển thị").fill(assignmentTitle);
    await assignDialog.getByLabel("Thời lượng (phút)").fill("45");
    await assignDialog.getByLabel("Số lượt làm tối đa").fill("0");
    await assignDialog.locator("select").nth(1).selectOption("IMMEDIATE");

    const allowGuestCheckbox = assignDialog.getByRole("checkbox");
    await expect(allowGuestCheckbox).not.toBeChecked();
    await allowGuestCheckbox.check();

    const [assignRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().endsWith("/api/v1/assignments") && res.request().method() === "POST"
      ),
      assignDialog.getByRole("button", { name: "Xác nhận giao bài", exact: true }).click(),
    ]);
    expect(assignRes.status()).toBe(201);
    const assigned = (await assignRes.json()) as {
      assignment: {
        id: string;
        shareCode: string;
        allowGuest: boolean;
        maxAttempts: number;
        resultVisibility: string;
        revisionId: string;
      };
    };
    const assignment = assigned.assignment;
    expect(assignment.revisionId).toBe(revisionId);
    expect(assignment.allowGuest).toBe(true);
    expect(assignment.maxAttempts).toBe(0);
    expect(assignment.resultVisibility).toBe("IMMEDIATE");
    expect(assignment.shareCode).toMatch(/^EXM-/);

    await expect(
      assignDialog.getByText("Link làm bài đã sẵn sàng để gửi cho học sinh:", { exact: true })
    ).toBeVisible();
    await expect(
      assignDialog.locator("code", { hasText: `/exam/${assignment.shareCode}` })
    ).toBeVisible();

    await assignDialog.getByRole("button", { name: "Đóng", exact: true }).click();
    await expect(assignDialog).toBeHidden();

    // 5. Học sinh đăng ký, tham gia lớp, vào làm bài
    studentContext = await browser.newContext({ baseURL: BASE_URL, viewport });
    const studentPage = await studentContext.newPage();
    const studentConsoleErrors = watchConsoleErrors(studentPage);

    await registerAccount(studentPage, "Học sinh", studentName, studentEmail, /\/student\/?$/);

    await studentPage.getByLabel("Tham gia lớp học bằng mã").fill(joinCode);
    const [joinRes] = await Promise.all([
      studentPage.waitForResponse(
        (res) =>
          res.url().endsWith("/api/v1/class-joins") && res.request().method() === "POST"
      ),
      studentPage.getByRole("button", { name: "Tham gia lớp", exact: true }).click(),
    ]);
    expect(joinRes.status()).toBe(200);
    await expect(
      studentPage.getByText(`Đã tham gia lớp "${className}".`, { exact: true })
    ).toBeVisible();

    const studentStartButton = studentPage
      .getByRole("button", { name: "Bắt đầu làm bài", exact: true })
      .filter({ visible: true });
    await expect(studentStartButton).toBeVisible();
    await studentStartButton.click();
    await expect(studentPage).toHaveURL(
      new RegExp(`/exam/${assignment.shareCode}$`)
    );

    await expect(studentPage.getByText("Đang đăng nhập với tên:")).toBeVisible();
    await expect(studentPage.locator("strong", { hasText: studentName })).toBeVisible();

    const [studentStartRes] = await Promise.all([
      studentPage.waitForResponse(
        (res) =>
          res.url().endsWith(`/api/v1/public/exams/${assignment.shareCode}/start`) &&
          res.request().method() === "POST"
      ),
      studentPage
        .getByRole("button", { name: "Bắt đầu làm bài ngay", exact: true })
        .click(),
    ]);
    expect(studentStartRes.status()).toBe(201);
    const { attemptId: studentAttemptId } = (await studentStartRes.json()) as {
      attemptId: string;
    };

    await expect(studentPage).toHaveURL(
      new RegExp(`/student/exam/${studentAttemptId}$`)
    );
    await waitForExamRoom(studentPage);

    // TC-26: API đề đang làm tuyệt đối không lộ đáp án đúng / giải thích
    const examRes = await studentPage.request.get(
      `/api/v1/attempts/${studentAttemptId}/exam`
    );
    expect(examRes.status()).toBe(200);
    const initialExam = (await examRes.json()) as StudentExamDto;
    const forbiddenFieldNames = ["isCorrect", "correctChoiceIds", "explanation"];
    const leakedFieldNames = Array.from(collectObjectKeys(initialExam)).filter((key) =>
      forbiddenFieldNames.includes(key)
    );
    expect(leakedFieldNames).toEqual([]);
    expect(JSON.stringify(initialExam)).not.toContain(secretExplanation);

    const firstQuestion = initialExam.questions[0];
    const secondQuestion = initialExam.questions[1];
    if (!firstQuestion || !secondQuestion) {
      throw new Error("Đề E2E phải có đủ 2 câu hỏi.");
    }
    expect(firstQuestion.type).toBe("SINGLE_CHOICE");
    expect(secondQuestion.type).toBe("ESSAY");
    const correctChoice = firstQuestion.choices.find((choice) =>
      choice.content.includes(MCQ_CORRECT_TEXT)
    );
    if (!correctChoice) throw new Error("Không tìm thấy phương án đúng E2E trong đề.");
    const correctChoiceId = correctChoice.id;

    const examPageHtml = await studentPage.content();
    expect(examPageHtml).not.toContain(secretExplanation);

    // TC-28: Ngắt mạng khi chọn đáp án → cảnh báo vàng + lưu nháp localStorage
    const offlineTitle = "Mất mạng — đã lưu tạm trên máy";
    await studentContext.setOffline(true);
    await expect
      .poll(() => studentPage.evaluate(() => navigator.onLine))
      .toBe(false);

    await studentPage
      .locator("#exam-q-0 button", { hasText: MCQ_CORRECT_TEXT })
      .click();

    await expect(studentPage.locator(`[title="${offlineTitle}"]`)).toBeAttached();
    await expect(
      studentPage
        .locator(`header [title="${offlineTitle}"], header .text-status-warn`)
        .filter({ visible: true })
        .first()
    ).toBeVisible();

    const draftRaw = await studentPage.evaluate(
      (key) => window.localStorage.getItem(key),
      `grada:draft:${studentAttemptId}`
    );
    expect(draftRaw).not.toBeNull();
    const localDraft = JSON.parse(draftRaw ?? "{}") as Record<
      string,
      { selectedChoiceIds?: string[] }
    >;
    expect(localDraft[firstQuestion.id]?.selectedChoiceIds).toContain(correctChoiceId);

    // Có mạng trở lại → tự đồng bộ đáp án đã chọn lên máy chủ
    await studentContext.setOffline(false);
    await expect
      .poll(
        async () => {
          const res = await studentPage.request.get(
            `/api/v1/attempts/${studentAttemptId}/exam`
          );
          if (!res.ok()) return false;
          const data = (await res.json()) as StudentExamDto;
          return (
            data.questions[0]?.savedAnswer.selectedChoiceIds.includes(correctChoiceId) ??
            false
          );
        },
        { timeout: 15_000 }
      )
      .toBe(true);
    await expect(studentPage.locator(`header [title="${offlineTitle}"]`)).toHaveCount(0);

    // Trả lời tự luận và nộp bài
    const studentEssayText = `${ESSAY_ANSWER} (${stamp})`;
    await studentPage.locator("#exam-q-1 textarea").fill(studentEssayText);
    await expect
      .poll(
        async () => {
          const res = await studentPage.request.get(
            `/api/v1/attempts/${studentAttemptId}/exam`
          );
          if (!res.ok()) return false;
          const data = (await res.json()) as StudentExamDto;
          return data.questions[1]?.savedAnswer.essayText === studentEssayText;
        },
        { timeout: 10_000 }
      )
      .toBe(true);

    await submitExam(studentPage, studentAttemptId);
    await expect(studentPage.getByText("Đang chờ chấm tự luận")).toBeVisible();

    // 6. Khách làm bài qua link công khai (không cần tài khoản)
    guestContext = await browser.newContext({ baseURL: BASE_URL, viewport });
    const guestPage = await guestContext.newPage();
    const guestConsoleErrors = watchConsoleErrors(guestPage);

    await guestPage.goto(`/exam/${assignment.shareCode}`);
    await expect(
      guestPage.getByRole("heading", { name: assignmentTitle, exact: true })
    ).toBeVisible();
    await guestPage.getByLabel("Họ và tên của bạn").fill(guestName);
    await guestPage.getByRole("checkbox").check();

    const [guestStartRes] = await Promise.all([
      guestPage.waitForResponse(
        (res) =>
          res.url().endsWith(`/api/v1/public/exams/${assignment.shareCode}/start`) &&
          res.request().method() === "POST"
      ),
      guestPage
        .getByRole("button", {
          name: "Vào làm bài ngay (không cần tài khoản)",
          exact: true,
        })
        .click(),
    ]);
    expect(guestStartRes.status()).toBe(201);
    const { attemptId: guestAttemptId } = (await guestStartRes.json()) as {
      attemptId: string;
    };

    await expect(guestPage).toHaveURL(
      new RegExp(`/student/exam/${guestAttemptId}$`)
    );
    await waitForExamRoom(guestPage);
    await guestPage.locator("#exam-q-0 button", { hasText: MCQ_CORRECT_TEXT }).click();
    await guestPage
      .locator("#exam-q-1 textarea")
      .fill(`${ESSAY_ANSWER} (Khách ${stamp})`);
    await submitExam(guestPage, guestAttemptId);
    await expect(guestPage.getByText("Đang chờ chấm tự luận")).toBeVisible();

    // 7. Giảng viên thi thử (preview) — phải bị loại khỏi thống kê, bài nộp & CSV
    await page.goto(`/teacher/assignments/${assignment.id}`);
    await expect(
      page.getByRole("heading", { name: assignmentTitle, exact: true })
    ).toBeVisible();

    const [previewRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().endsWith(`/api/v1/assignments/${assignment.id}/attempts`) &&
          res.request().method() === "POST"
      ),
      page.getByRole("button", { name: "Thi thử", exact: true }).click(),
    ]);
    expect(previewRes.status()).toBe(201);
    const previewAttemptId = (
      (await previewRes.json()) as { attempt: { id: string } }
    ).attempt.id;

    await expect(page).toHaveURL(
      new RegExp(`/student/exam/${previewAttemptId}$`)
    );
    await waitForExamRoom(page);
    await expect(
      page.getByText(/Chế độ Thi thử \(Giảng viên\):/)
    ).toBeVisible();

    await page.locator("#exam-q-0 button", { hasText: MCQ_CORRECT_TEXT }).click();
    await page
      .locator("#exam-q-1 textarea")
      .fill(`${ESSAY_ANSWER} (Thi thử ${stamp})`);
    await submitExam(page, previewAttemptId);

    // 8. Giảng viên chấm điểm tự luận bài của học sinh
    await page.goto(`/teacher/assignments/${assignment.id}`);
    await expect(
      page.getByRole("heading", { name: "Chấm bút đỏ", exact: true })
    ).toBeVisible();

    const attemptSelect = page
      .locator("select")
      .filter({ has: page.locator("option", { hasText: studentName }) });
    await expect(attemptSelect).toBeVisible();
    const studentOption = attemptSelect.locator("option", { hasText: studentName });
    const studentOptionValue = await studentOption.getAttribute("value");
    if (studentOptionValue === null) throw new Error("Không đọc được giá trị lượt làm của học sinh.");
    await attemptSelect.selectOption(studentOptionValue);
    await expect(attemptSelect).toHaveValue(studentOptionValue);

    const gradeForm = page
      .locator("form")
      .filter({
        has: page.getByRole("button", {
          name: "Lưu điểm & Chuyển bài tiếp theo",
          exact: true,
        }),
      });
    await expect(gradeForm).toBeVisible();
    await gradeForm.locator('input[type="number"]').fill("4");
    await gradeForm
      .locator('textarea[placeholder="Ghi nhận xét chi tiết cho bài làm..."]')
      .fill(FEEDBACK_TEXT);

    const [gradeRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/v1/attempts/${studentAttemptId}/grades/`) &&
          res.request().method() === "PUT"
      ),
      gradeForm
        .getByRole("button", { name: "Lưu điểm & Chuyển bài tiếp theo", exact: true })
        .click(),
    ]);
    expect(gradeRes.status()).toBe(200);
    await expect(attemptSelect.locator("option", { hasText: studentName })).toHaveText(
      /\(9đ\)/
    );
    await expect(attemptSelect).toHaveValue(studentOptionValue);

    // 9. Học sinh xem kết quả đã chấm, mở đáp án chi tiết thấy lời phê
    const studentResultRes = await studentPage.request.get(
      `/api/v1/attempts/${studentAttemptId}/result`
    );
    expect(studentResultRes.status()).toBe(200);
    const { result: studentResult } = (await studentResultRes.json()) as StudentResultResponse;
    expect(studentResult.status).toBe("GRADED");
    expect(studentResult.autoScore).toBe(5);
    expect(studentResult.manualScore).toBe(4);
    expect(studentResult.totalScore).toBe(9);
    expect(studentResult.canViewCorrectAnswers).toBe(true);

    await studentPage.goto(`/student/results/${studentAttemptId}`);
    await expect(studentPage.getByText("Đã hoàn tất chấm điểm")).toBeVisible();
    await expect(studentPage.getByText("Tổng điểm", { exact: true })).toBeVisible();
    await expect(studentPage.getByText(/9\.00\s*\/\s*10\.00/)).toBeVisible();

    await studentPage
      .getByRole("button", { name: "Xem đáp án chi tiết", exact: true })
      .click();
    await expect(
      studentPage.getByText(`Lời phê: ${FEEDBACK_TEXT}`, { exact: true })
    ).toBeVisible();
    await expect(studentPage.getByText("Điểm tự luận: 4/5", { exact: true })).toBeVisible();

    // 10. Thống kê & danh sách bài nộp: 2 lượt thật, tuyệt đối không có lượt thi thử
    const submissionsRes = await getJson<SubmissionsResponse>(
      page,
      `/api/v1/assignments/${assignment.id}/submissions`
    );
    const attempts = submissionsRes.assignment.attempts;
    expect(attempts).toHaveLength(2);
    expect(attempts.some((attempt) => attempt.id === previewAttemptId)).toBe(false);

    const gradedStudentAttempt = attempts.find(
      (attempt) => attempt.id === studentAttemptId
    );
    expect(gradedStudentAttempt).toBeTruthy();
    expect(gradedStudentAttempt?.status).toBe("GRADED");
    expect(gradedStudentAttempt?.autoScore).toBe(5);
    expect(gradedStudentAttempt?.manualScore).toBe(4);
    expect(gradedStudentAttempt?.totalScore).toBe(9);
    expect(gradedStudentAttempt?.student.name).toBe(studentName);

    const guestAttempt = attempts.find((attempt) => attempt.id === guestAttemptId);
    expect(guestAttempt).toBeTruthy();
    expect(guestAttempt?.student.name).toBe(guestName);

    const statsRes = await getJson<StatisticsResponse>(
      page,
      `/api/v1/assignments/${assignment.id}/statistics`
    );
    const stats = statsRes.statistics;
    expect(stats.totalAttempts).toBe(2);
    expect(stats.submittedCount).toBe(2);
    expect(stats.uniqueSubmittedCount).toBe(2);
    expect(stats.totalStudents).toBe(1);

    // 11. UI Thống kê & tải CSV: đúng 2 dòng dữ liệu, có học sinh + khách, không lẫn giảng viên
    await page
      .getByRole("button", { name: "Thống kê & Kết quả", exact: true })
      .click();
    await expect(page.getByText("Thí sinh đã nộp", { exact: true })).toBeVisible();

    const exportLink = page.locator(
      `a[href="/api/v1/assignments/${assignment.id}/export.csv"]`
    );
    await expect(exportLink).toBeVisible();
    await expect(exportLink).toContainText("Xuất CSV");

    const csvRes = await page.request.get(
      `/api/v1/assignments/${assignment.id}/export.csv`
    );
    expect(csvRes.status()).toBe(200);
    expect(csvRes.headers()["content-type"] ?? "").toContain("text/csv");
    const csvText = await csvRes.text();
    expect(csvText).toContain('"Học sinh","Email"');
    expect(csvText).toContain(studentName);
    expect(csvText).toContain(studentEmail);
    expect(csvText).toContain(guestName);
    expect(csvText).not.toContain(teacherName);
    expect(csvText).not.toContain(teacherEmail);
    expect(csvText).not.toContain("Thi thử");

    const csvRows = csvText.replace(/^\uFEFF/, "").trim().split(/\r?\n/);
    expect(csvRows).toHaveLength(3);

    // 12. Không có lỗi console ngoài nhiễu mạng dự kiến khi mô phỏng offline
    expect(
      teacherConsoleErrors.filter((text) => !isExpectedOfflineNetworkNoise(text))
    ).toEqual([]);
    expect(
      studentConsoleErrors.filter((text) => !isExpectedOfflineNetworkNoise(text))
    ).toEqual([]);
    expect(
      guestConsoleErrors.filter((text) => !isExpectedOfflineNetworkNoise(text))
    ).toEqual([]);
  } finally {
    await guestContext?.close();
    await studentContext?.close();
  }
});
